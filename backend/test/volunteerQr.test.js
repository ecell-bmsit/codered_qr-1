const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SUPABASE_URL='https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY='test-service-role-key';
process.env.JWT_SECRET='test-jwt-secret-that-is-long-enough';
const jwt=require('jsonwebtoken');
const db=require('../src/db');
const {createApp}=require('../src/app');

async function request(fn){
  const server=createApp().listen(0);
  try{await fn(`http://127.0.0.1:${server.address().port}`);}
  finally{await new Promise(resolve=>server.close(resolve));}
}

function staffCookie(){
  return `token=${jwt.sign({role:'volunteer',userId:'staff',eventKey:'codered26'},process.env.JWT_SECRET)}`;
}

function chain(result){
  const q={
    select:()=>q,eq:()=>q,in:()=>q,order:()=>q,limit:()=>q,is:()=>q,
    maybeSingle:async()=>result,
    then:(resolve,reject)=>Promise.resolve(result).then(resolve,reject)
  };
  return q;
}

test('volunteer card resource checks require staff authentication',async()=>request(async base=>{
  assert.equal((await fetch(`${base}/api/volunteer/qr/vol001/check?resourceId=00000000-0000-4000-8000-000000000001`)).status,401);
}));

test('volunteer card resource checks reject invalid cards',async()=>{
  const headers={cookie:staffCookie()};
  await request(async base=>{
    assert.equal((await fetch(`${base}/api/volunteer/qr/vol000/check?resourceId=00000000-0000-4000-8000-000000000001`,{headers})).status,400);
    assert.equal((await fetch(`${base}/api/volunteer/qr/CR26001/check?resourceId=00000000-0000-4000-8000-000000000001`,{headers})).status,400);
  });
});

test('unassigned volunteer cards can be checked for a resource issue',async()=>{
  const original=db.from;
  db.from=table=>{
    if(table==='events')return chain({data:{id:'cr',event_key:'codered26',status:'open'},error:null});
    if(table==='staff_event_access')return chain({data:{staff_id:'staff'},error:null});
    if(table==='volunteer_qr_cards')return chain({data:{card_code:'vol001',staff_id:null,staff_role:null},error:null});
    if(table==='resources')return chain({data:{id:'00000000-0000-4000-8000-000000000001',name:'Lunch',category:'food',total_quantity:10,distributed_quantity:1},error:null});
    if(table==='volunteer_resource_logs')return chain({data:[],error:null});
    return chain({data:null,error:null});
  };
  try{
    await request(async base=>{
      const response=await fetch(`${base}/api/volunteer/qr/vol001/check?resourceId=00000000-0000-4000-8000-000000000001`,{headers:{cookie:staffCookie()}});
      assert.equal(response.status,200);
      const body=await response.json();
      assert.equal(body.kind,'volunteer');
      assert.equal(body.assigned,false);
      assert.equal(body.participant.name,'Unassigned volunteer');
      assert.equal(body.participant.participantId,'vol001');
      assert.equal(body.resource.can_issue,true);
    });
  }finally{db.from=original;}
});

test('assigned volunteer cards resolve the staff name on a resource check',async()=>{
  const original=db.from;
  db.from=table=>{
    if(table==='events')return chain({data:{id:'cr',event_key:'codered26',status:'open'},error:null});
    if(table==='staff_event_access')return chain({data:{staff_id:'staff'},error:null});
    if(table==='volunteer_qr_cards')return chain({data:{card_code:'vol002',staff_id:'vol-2',staff_role:'volunteer'},error:null});
    if(table==='volunteers')return chain({data:{id:'vol-2',name:'Riya'},error:null});
    if(table==='resources')return chain({data:{id:'00000000-0000-4000-8000-000000000001',name:'Lunch',category:'food',total_quantity:10,distributed_quantity:1},error:null});
    if(table==='volunteer_resource_logs')return chain({data:[],error:null});
    return chain({data:null,error:null});
  };
  try{
    await request(async base=>{
      const response=await fetch(`${base}/api/volunteer/qr/vol002/check?resourceId=00000000-0000-4000-8000-000000000001`,{headers:{cookie:staffCookie()}});
      assert.equal(response.status,200);
      const body=await response.json();
      assert.equal(body.assigned,true);
      assert.equal(body.participant.name,'Riya');
    });
  }finally{db.from=original;}
});

test('an original volunteer card links to one roster volunteer and tracks resources under that card',async()=>{
  const original=db.from;
  const originalRpc=db.rpc;
  const holder={volunteer_id:'VOL04',name:'Example volunteer'};
  const resourceId='00000000-0000-4000-8000-000000000001';
  let assigned=false;
  let cardTaken=true;
  let issue;
  let accountReads=0;
  db.rpc=(name,params)=>{
    assert.equal(name,'unlink_roster_volunteer_card');
    assert.deepEqual(params,{p_code:'vol008',p_volunteer_id:'VOL04',p_event_id:'cr'});
    const linked=assigned;
    assigned=false;
    return {data:linked,error:null};
  };
  db.from=table=>{
    if(table==='events')return chain({data:{id:'cr',event_key:'codered26',status:'open'},error:null});
    if(table==='staff_event_access')return chain({data:{staff_id:'staff'},error:null});
    if(table==='volunteer_checkin_roster'){
      const query=chain({data:holder,error:null});
      query.in=()=>chain({data:[holder],error:null});
      return query;
    }
    if(table==='qr_badges')return chain({data:null,error:null});
    if(table==='transactions')return chain({data:[],error:null});
    if(table==='volunteer_qr_cards'){
      const badge={card_code:'vol008',staff_id:cardTaken?'staff':null,...(assigned?{roster_volunteer_id:'VOL04',holder}:{})};
      const query=chain({data:badge,error:null});
      query.in=()=>chain({data:[badge],error:null});
      query.eq=(field)=>field==='roster_volunteer_id'&&!assigned?chain({data:null,error:null}):query;
      query.update=record=>{
        assert.equal(record.roster_volunteer_id,'VOL04');
        assert.ok(record.roster_assigned_at);
        assert.equal(record.staff_id,undefined);
        if(assigned||cardTaken)return chain({data:null,error:null});
        assigned=true;
        return chain({data:{card_code:'vol008'},error:null});
      };
      return query;
    }
    if(table==='resources'){
      const query=chain({data:{id:resourceId,name:'Lunch',category:'food',total_quantity:10,distributed_quantity:1},error:null});
      query.update=()=>query;
      return query;
    }
    if(table==='volunteer_resource_logs'){
      const query=chain({data:issue?[issue]:[],error:null});
      query.eq=field=>field==='request_id'?chain({data:null,error:null}):query;
      query.insert=record=>{issue=record;return chain({error:null});};
      return query;
    }
    if(table==='extra_resource_logs')return chain({data:[],count:0,error:null});
    if(table==='volunteers')accountReads++;
    throw Error('Unexpected table '+table);
  };
  try{
    await request(async base=>{
      const headers={cookie:staffCookie(),'content-type':'application/json'};
      const endpoint=base+'/api/volunteer/qr/vol008';
      const assignment=endpoint+'/checkin';
      const put={method:'PUT',headers,body:JSON.stringify({volunteerId:'VOL04'})};
      assert.equal((await fetch(assignment,put)).status,409);
      cardTaken=false;
      const first=await fetch(assignment,put);
      assert.equal(first.status,200);
      assert.deepEqual((await first.json()).volunteer,{id:'VOL04',name:holder.name,cardCode:'vol008'});
      assert.equal((await fetch(assignment,put)).status,200);
      assert.equal((await fetch(base+'/api/volunteer/qr/CR26008/checkin',put)).status,400);
      const publicInfo=await (await fetch(endpoint)).json();
      assert.deepEqual(publicInfo,{status:'staff_only',cardId:'vol008'});
      const scan=await fetch(endpoint+'/check?resourceId='+resourceId,{headers});
      assert.equal(scan.status,200);
      const result=await scan.json();
      assert.equal(result.assigned,true);
      assert.equal(result.kind,'volunteer');
      assert.equal(result.participant.participantId,'VOL04');
      assert.equal(result.participant.name,holder.name);
      const action=await fetch(endpoint+'/action',{method:'POST',headers,body:JSON.stringify({resourceId,action:'claim',requestId:'00000000-0000-4000-8000-000000000002'})});
      assert.equal(action.status,200);
      assert.equal(issue.card_code,'vol008');
      assert.equal(issue.shared_badge_number,undefined);
      assert.equal(issue.roster_volunteer_id,'VOL04');
      const unlink={method:'PATCH',headers,body:JSON.stringify({volunteerId:'VOL04'})};
      assert.equal((await fetch(assignment+'/unlink',unlink)).status,403);
      unlink.headers={...headers,cookie:`token=${jwt.sign({role:'admin',userId:'admin',eventKey:'codered26'},process.env.JWT_SECRET)}`};
      assert.equal((await fetch(assignment+'/unlink',unlink)).status,200);
      assert.equal((await fetch(assignment+'/unlink',unlink)).status,409);
      const history=await fetch(`${base}/api/operations/resources/${resourceId}/activity`,{headers});
      assert.equal(history.status,200);
      const {volunteers}=await history.json();
      assert.equal(volunteers[0].name,holder.name);
      assert.equal(volunteers[0].volunteerId,'VOL04');
      assert.equal(volunteers[0].cardCode,'vol008');
      assert.equal(volunteers[0].claims,1);
      assert.equal((await fetch(assignment,put)).status,200);
      assert.equal(accountReads,0);
    });
  }finally{db.from=original;db.rpc=originalRpc;}
});

test('a CodeRed volunteer card gets one VentureX meal, counted only in VentureX',async()=>{
  const lunch='00000000-0000-4000-8000-000000000001',codered='00000000-0000-4000-8000-000000000009';
  const tables={
    events:[{id:'cr',event_key:'codered26',status:'open'},{id:'vx',event_key:'venturex26',status:'open'}],
    participants:[{id:'staff',event_id:'vx'}],
    staff_event_access:[{staff_id:'staff',staff_role:'volunteer',event_id:'vx'}],
    volunteer_qr_cards:[{card_code:'vol008',staff_id:null,staff_role:null,holder:{volunteer_id:'VOL04',name:'Riya'}}],
    resources:[{id:lunch,event_id:'vx',name:'Lunch',category:'food',total_quantity:500,distributed_quantity:0},{id:codered,event_id:'cr',name:'Day 1 Lunch',category:'food',total_quantity:500,distributed_quantity:1}],
    volunteer_resource_logs:[{roster_volunteer_id:'VOL04',resource_id:codered,action:'claim',event_id:'cr',request_id:'old'}]
  };
  const original=db.from;
  db.from=name=>{
    const filters=[];let change=null;
    const run=()=>{const rows=tables[name].filter(row=>filters.every(f=>f(row)));if(change)rows.forEach(row=>Object.assign(row,change));return rows;};
    const q={select:()=>q,eq:(k,v)=>{filters.push(r=>r[k]===v);return q;},is:(k,v)=>{filters.push(r=>(r[k]??null)===v);return q;},in:(k,v)=>{filters.push(r=>v.includes(r[k]));return q;},
      update:v=>{change=v;return q;},insert:async row=>{tables[name].push(row);return {error:null};},
      maybeSingle:async()=>{const row=run()[0];return {data:row?{...row}:null,error:null};},then:(resolve,reject)=>Promise.resolve({data:run(),error:null}).then(resolve,reject)};
    return q;
  };
  const cookie=(role,eventKey)=>`token=${jwt.sign({role,userId:'staff',eventKey},process.env.JWT_SECRET)}`;
  try{await request(async base=>{
    const card=`${base}/api/venturex/volunteer-cards/vol008`;
    const headers={cookie:cookie('volunteer','venturex26'),'content-type':'application/json'};
    const act=(resourceId,requestId,extra=headers)=>fetch(`${card}/action`,{method:'POST',headers:extra,body:JSON.stringify({resourceId,action:'claim',requestId})});
    assert.equal((await fetch(`${card}/check?resourceId=${lunch}`)).status,401);
    assert.equal((await act(lunch,'00000000-0000-4000-8000-000000000002',{...headers,cookie:cookie('participant','venturex26')})).status,403);
    assert.equal((await act(lunch,'00000000-0000-4000-8000-000000000002',{...headers,cookie:cookie('volunteer','codered26')})).status,403);
    const checked=await (await fetch(`${card}/check?resourceId=${lunch}`,{headers})).json();
    assert.equal(checked.participant.name,'Riya');assert.equal(checked.resource.can_issue,true);
    assert.equal((await act(codered,'00000000-0000-4000-8000-000000000002')).status,404);
    assert.equal((await act(lunch,'00000000-0000-4000-8000-000000000002')).status,200);
    assert.equal((await act(lunch,'00000000-0000-4000-8000-000000000003')).status,409);
    assert.equal(tables.resources[0].distributed_quantity,1);assert.equal(tables.resources[1].distributed_quantity,1);
    assert.equal(tables.volunteer_resource_logs.at(-1).event_id,'vx');
  });}finally{db.from=original;}
});
