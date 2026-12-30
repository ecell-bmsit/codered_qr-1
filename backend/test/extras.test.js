const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SUPABASE_URL='https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY='test-service-role-key';
process.env.JWT_SECRET='test-jwt-secret-that-is-long-enough';
const jwt=require('jsonwebtoken');
const db=require('../src/db');
const {createApp}=require('../src/app');

const resourceId='00000000-0000-4000-8000-000000000001';
const requestId='00000000-0000-4000-8000-000000000002';
const cookie=role=>`token=${jwt.sign({role,userId:'staff',eventKey:'codered26'},process.env.JWT_SECRET)}`;

function chain(result){
  const q={then:(resolve,reject)=>Promise.resolve(result).then(resolve,reject),maybeSingle:async()=>result};
  for(const name of ['select','eq','in','order','limit','is'])q[name]=()=>q;
  return q;
}

async function run({rpc,extras={data:[],count:0,error:null}},fn){
  const original={from:db.from,rpc:db.rpc};
  db.from=table=>{
    if(table==='events')return chain({data:{id:'cr',event_key:'codered26',status:'open'},error:null});
    if(table==='staff_event_access')return chain({data:{staff_id:'staff'},error:null});
    if(table==='participants')return chain({data:null,error:null});
    if(table==='resources')return chain({data:{id:resourceId,name:'Coffee',category:'coffee',total_quantity:10,distributed_quantity:4},error:null});
    if(table==='extra_resource_logs')return chain(extras);
    return chain({data:[],error:null});
  };
  db.rpc=rpc;
  const server=createApp().listen(0);
  try{await fn(`http://127.0.0.1:${server.address().port}/api/operations/resources/${resourceId}`);}
  finally{await new Promise(resolve=>server.close(resolve));Object.assign(db,original);}
}
const post=(base,role='volunteer',body={requestId})=>fetch(`${base}/extra`,{method:'POST',headers:{'content-type':'application/json',...(role?{cookie:cookie(role)}:{})},body:JSON.stringify(body)});

test('staff can issue an extra and the result is mapped from the database',async()=>{
  let args;
  let answer={data:{status:'issued',name:'Coffee'},error:null};
  await run({rpc:async(name,params)=>{args=[name,params];return answer;}},async base=>{
    const issued=await post(base);
    assert.equal(issued.status,200);
    assert.match((await issued.json()).message,/\+1 Coffee/);
    assert.deepEqual(args,['issue_extra_resource',{p_resource_id:resourceId,p_event_id:'cr',p_scanner_id:'staff',p_request_id:requestId}]);
    answer={data:{status:'duplicate',name:'Coffee'},error:null};
    assert.equal((await (await post(base)).json()).duplicate,true);
    answer={data:{status:'out_of_stock',name:'Coffee'},error:null};
    assert.equal((await post(base)).status,409);
    answer={data:{status:'not_found'},error:null};
    assert.equal((await post(base)).status,404);
    answer={data:null,error:{code:'PGRST202'}};
    assert.equal((await post(base)).status,503);
  });
});

test('extras reject signed-out users, participants and invalid requests',async()=>{
  let calls=0;
  await run({rpc:async()=>{calls++;}},async base=>{
    assert.equal((await post(base,null)).status,401);
    assert.ok([401,403].includes((await post(base,'participant')).status));
    assert.equal((await post(base,'volunteer',{requestId:'bad'})).status,400);
    assert.equal(calls,0);
  });
});

test('resource activity reports extras and still works before migration 031',async()=>{
  const headers={cookie:cookie('volunteer')};
  const extras={data:[{id:'x',created_at:'2026-12-28T08:00:00Z',volunteers:{id:'staff',name:'Riya'}}],count:7,error:null};
  await run({extras},async base=>{
    const body=await (await fetch(`${base}/activity`,{headers})).json();
    assert.equal(body.stats.extras,7);
    assert.equal(body.events[0].kind,'extra');
    assert.equal(body.events[0].volunteer,'Riya');
  });
  await run({extras:{data:null,count:null,error:{code:'PGRST205'}}},async base=>{
    const response=await fetch(`${base}/activity`,{headers});
    assert.equal(response.status,200);
    assert.equal((await response.json()).stats.extras,0);
  });
});

test('VentureX volunteers can issue an extra for VentureX only',async()=>{
  const calls=[];
  await run({rpc:async(name,params)=>{calls.push([name,params]);return {data:{status:'issued',name:'Lunch'},error:null};}},async base=>{
    const codered=db.from;
    db.from=table=>table==='events'?chain({data:{id:'vx',event_key:'venturex26',status:'open'},error:null}):table==='participants'?chain({data:{id:'staff',event_id:'vx'},error:null}):codered(table);
    const url=base.replace('/api/operations/','/api/venturex/')+'/extra';
    const send=(role,eventKey)=>fetch(url,{method:'POST',headers:{'content-type':'application/json',...(role?{cookie:`token=${jwt.sign({role,userId:'staff',eventKey},process.env.JWT_SECRET)}`}:{})},body:JSON.stringify({requestId})});
    assert.equal((await send()).status,401);
    assert.equal((await send('participant','venturex26')).status,403);
    assert.equal((await send('volunteer','codered26')).status,403);
    assert.equal(calls.length,0);
    const issued=await send('volunteer','venturex26');
    assert.equal(issued.status,200);assert.match((await issued.json()).message,/\+1 Lunch/);
    assert.deepEqual(calls,[['issue_extra_resource',{p_resource_id:resourceId,p_event_id:'vx',p_scanner_id:'staff',p_request_id:requestId}]]);
  });
});

test('VentureX staff can track who received an item, using VentureX records only',async()=>{
  const scoped={};
  await run({},async base=>{
    db.from=table=>{
      const rows={events:{id:'vx',event_key:'venturex26',status:'open'},staff_event_access:{staff_id:'staff'},participants:{id:'staff',event_id:'vx'},resources:{id:resourceId,name:'Lunch',category:'food',total_quantity:500,distributed_quantity:2}};
      const lists={transactions:[{id:'t',user_id:'p',action:'claim',timestamp:'2026-12-30T07:00:00Z',participants:{id:'p',name:'Asha',participant_id:'VX-001',team_id:'Nova'},volunteers:{id:'staff',name:'Riya'}}]};
      const q=chain(rows[table]?{data:rows[table],error:null}:{data:lists[table]||[],count:table==='extra_resource_logs'?1:0,error:null});
      q.eq=(key,value)=>{if(key==='event_id')scoped[table]=value;return q;};
      return q;
    };
    const url=base.replace('/api/operations/','/api/venturex/')+'/activity';
    const get=(role,eventKey)=>fetch(url,{headers:{cookie:`token=${jwt.sign({role,userId:'staff',eventKey},process.env.JWT_SECRET)}`}});
    assert.equal((await get('participant','venturex26')).status,403);
    assert.equal((await get('volunteer','codered26')).status,403);
    for(const role of ['volunteer','admin']){
      const response=await get(role,'venturex26');
      assert.equal(response.status,200);
      const body=await response.json();
      assert.equal(body.participants[0].participant.name,'Asha');assert.equal(body.participants[0].issuedBy,'Riya');
      assert.equal(body.stats.extras,1);assert.equal(body.stats.remaining,498);
    }
    for(const table of ['resources','transactions','volunteer_resource_logs','extra_resource_logs'])assert.equal(scoped[table],'vx');
  });
});
