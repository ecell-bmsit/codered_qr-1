const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SUPABASE_URL='https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY='test-service-role-key';
process.env.JWT_SECRET='test-jwt-secret-that-is-long-enough';
const jwt=require('jsonwebtoken');
const db=require('../src/db');
const {createApp}=require('../src/app');
const {mealBlock,ALLOWED_IDS,BLOCKED_MESSAGE}=require('../src/mealAccess');
const RESOURCE='00000000-0000-4000-8000-000000000001';
const REQUEST='00000000-0000-4000-8000-000000000002';
const breakfast={name:'Day 1 Breakfast'};

test('only listed participants can take Day 1 Breakfast',()=>{
  assert.equal(ALLOWED_IDS.size,25);
  assert.equal(mealBlock(breakfast,{participant_id:'CR-016'}),null);
  assert.equal(mealBlock(breakfast,{participant_id:'CR-031',team_id:'Naanga Naalu Per',name:'Akash'}),BLOCKED_MESSAGE);
  assert.equal(mealBlock(breakfast,{participant_id:'NEW',team_id:'Naanga Naalu Per',name:'Vedikka K'}),null);
  assert.equal(mealBlock(breakfast,{participant_id:'CR-001'}),BLOCKED_MESSAGE);
  assert.equal(mealBlock(breakfast,null),BLOCKED_MESSAGE);
});
test('other items stay open to everyone',()=>{
  for(const name of ['Day 1 Lunch','Day 2 Breakfast','Day 11 Breakfast','Coffee','Sleeping bag'])assert.equal(mealBlock({name},{participant_id:'CR-001'}),null);
});

// Pass logs to let the scenario save volunteer claims; every other write still fails the test.
async function scenario(participantId,name,fn,logs=null){
  const original={from:db.from,rpc:db.rpc};let issued=0;
  const rows={
    events:{id:'cr',event_key:'codered26',status:'open'},staff_event_access:{staff_id:'staff'},
    qr_badges:{badge_number:'CR26001',tag_id:'tag',event_id:'cr'},
    participant_tags:{id:'tag',status:'active',participant_id:'p',public_token_hash:'h'},
    participants:{id:'p',name:'Ada',participant_id:participantId,team_id:'T',event_id:'cr'},
    resources:{id:RESOURCE,name,category:'food',total_quantity:10,distributed_quantity:0},
    volunteers:{id:'staff'},
    volunteer_qr_cards:{card_code:'vol001',staff_id:null,staff_role:null}
  };
  db.from=table=>{const q={maybeSingle:async()=>({data:rows[table]||null,error:null}),then:(a,b)=>Promise.resolve({data:table==='volunteer_resource_logs'&&logs?logs:[],error:null}).then(a,b)};
    for(const k of ['select','eq','in','order','limit','is'])q[k]=()=>q;
    for(const k of ['insert','update','upsert'])q[k]=()=>{throw new Error('unexpected write to '+table);};
    if(logs&&table==='resources')q.update=()=>q;
    if(logs&&table==='volunteer_resource_logs')q.insert=async row=>{logs.push(row);return {error:null};};
    return q;};
  db.rpc=async()=>{issued++;return {data:{participantName:'Ada',resourceName:name},error:null};};
  const server=createApp().listen(0);
  const headers={cookie:`token=${jwt.sign({role:'volunteer',userId:'staff',eventKey:'codered26'},process.env.JWT_SECRET)}`,'content-type':'application/json'};
  const call=async(path,body)=>{const r=await fetch(`http://127.0.0.1:${server.address().port}/api${path}`,{headers,...(body?{method:'POST',body:JSON.stringify({resourceId:RESOURCE,action:'claim',requestId:REQUEST,...body})}:{})});return {status:r.status,body:await r.json()};};
  try{await fn(call,()=>issued);}finally{Object.assign(db,original);await new Promise(r=>server.close(r));}
}
const token='a'.repeat(32);
test('unlisted badges, and NFC tags are refused before anything is saved',()=>scenario('CR-001','Day 1 Breakfast',async(call,issued)=>{
  for(const path of ['/qr/CR26001',`/nfc/tags/${token}`]){
    const check=await call(`${path}/check?resourceId=${RESOURCE}`);
    assert.equal(check.status,200);
    assert.equal(check.body.resource.can_issue,false);
    assert.equal(check.body.resource.blocked_reason,BLOCKED_MESSAGE);
  }
  for(const [path,body] of [['/qr/CR26001/action',{}],['/nfc/volunteer-action',{token}]]){
    const result=await call(path,body);
    assert.equal(result.status,403,path);
    assert.equal(result.body.message,BLOCKED_MESSAGE);
  }
  assert.equal(issued(),0);
}));
test('volunteer cards can take Day 1 Breakfast once',async()=>{
  const logs=[];
  await scenario('CR-001','Day 1 Breakfast',async call=>{
    const check=await call(`/volunteer/qr/vol001/check?resourceId=${RESOURCE}`);
    assert.equal(check.status,200);
    assert.equal(check.body.resource.can_issue,true);
    assert.equal(check.body.resource.blocked_reason,undefined);
    assert.equal((await call('/volunteer/qr/vol001/action',{})).status,200);
    assert.equal(logs.length,1);
    assert.equal((await call('/volunteer/qr/vol001/action',{})).status,409);
    assert.equal(logs.length,1);
  },logs);
});
test('listed badges and NFC tags are issued',()=>scenario('CR-016','Day 1 Breakfast',async(call,issued)=>{
  assert.equal((await call(`/qr/CR26001/check?resourceId=${RESOURCE}`)).body.resource.can_issue,true);
  assert.equal((await call('/qr/CR26001/action',{})).status,200);
  assert.equal((await call('/nfc/volunteer-action',{token})).status,200);
  assert.equal(issued(),2);
}));
test('unlisted badges can still take other meals',()=>scenario('CR-001','Day 1 Lunch',async(call,issued)=>{
  assert.equal((await call('/qr/CR26001/action',{})).status,200);
  assert.equal(issued(),1);
}));
