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
