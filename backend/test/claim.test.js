const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SUPABASE_URL='https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY='test-service-role-key';
process.env.JWT_SECRET='test-jwt-secret-that-is-long-enough';
const jwt=require('jsonwebtoken');
const db=require('../src/db');
const {createApp}=require('../src/app');

// Small in-memory tables that enforce the same uniqueness the database does.
function store(){
  const tables={
    events:[{id:'cr',event_key:'codered26',status:'open'}],
    participants:['a','b','c'].map((id,i)=>({id,event_id:'cr',name:id,email:`${id}@x.in`,participant_id:`CR-00${i+1}`})),
    participant_tags:[{id:'tag-a',participant_id:'a',status:'active',event_id:'cr'},{id:'tag-b',participant_id:'b',status:'active',event_id:'cr'}],
    qr_badges:['CR26010','CR26011'].map(badge_number=>({badge_number,tag_id:null,assigned_at:null,event_id:'cr'})),
    staff_event_access:[{staff_id:'admin',staff_role:'admin',event_id:'cr'}]
  };
  const from=name=>{
    const filters=[];let change=null,insert=null;
    const run=()=>{
      if(insert){const row={id:`tag-${insert.participant_id}`,status:'active',...insert};tables[name].push(row);return {data:[row],error:null};}
      const rows=tables[name].filter(row=>filters.every(f=>f(row)));
      if(change){
        if(change.tag_id&&rows.length&&tables[name].some(row=>row.tag_id===change.tag_id))return {data:null,error:{code:'23505'}};
        rows.forEach(row=>Object.assign(row,change));
      }
      return {data:rows,error:null};
    };
    const one=async()=>{const r=run();return r.error?r:{data:r.data[0]?{...r.data[0]}:null,error:null};};
    const q={select:()=>q,order:()=>q,limit:()=>q,eq:(k,v)=>{filters.push(r=>r[k]===v);return q;},is:(k,v)=>{filters.push(r=>r[k]===v);return q;},update:v=>{change=v;return q;},insert:v=>{insert=v;return q;},maybeSingle:one,single:one};
    return q;
  };
  return {tables,from};
}
async function setup(fn){
  const original=db.from;const mock=store();db.from=mock.from;
  const server=createApp().listen(0);
  const call=async(userId,path,{role='participant',method='POST'}={})=>{
    const headers=userId?{cookie:`token=${jwt.sign({role,userId,eventKey:'codered26'},process.env.JWT_SECRET)}`}:{};
    const response=await fetch(`http://127.0.0.1:${server.address().port}/api/qr/${path}`,{method,headers});
    return {status:response.status,body:await response.json()};
  };
  const linked=number=>mock.tables.qr_badges.find(row=>row.badge_number===number).tag_id;
  try{await fn(call,linked,mock.tables);}finally{db.from=original;await new Promise(resolve=>server.close(resolve));}
}

test('a participant links any free badge, and scanning it again is safe',()=>setup(async(call,linked)=>{
  assert.equal((await call('a','CR26011/claim')).status,200);
  assert.equal(linked('CR26011'),'tag-a');
  assert.equal((await call('a','CR26011/claim')).status,200);
}));
test('a badge belongs to one person and a person has one badge',()=>setup(async(call,linked)=>{
  await call('a','CR26010/claim');
  const taken=await call('b','CR26010/claim');
  assert.equal(taken.status,409);assert.match(taken.body.message,/another QR/);
  const second=await call('a','CR26011/claim');
  assert.equal(second.status,409);assert.match(second.body.message,/already linked to CR26010/);
  assert.equal(linked('CR26010'),'tag-a');assert.equal(linked('CR26011'),null);
}));
test('simultaneous scans of one badge link only one person',()=>setup(async call=>{
  const results=await Promise.all([call('a','CR26010/claim'),call('b','CR26010/claim')]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
}));
test('a participant without a tag gets one while linking',()=>setup(async(call,linked)=>{
  assert.equal((await call('c','CR26010/claim')).status,200);
  assert.equal(linked('CR26010'),'tag-c');
}));
test('linking needs a signed-in participant',()=>setup(async(call,linked)=>{
  assert.equal((await call(null,'CR26010/claim')).status,401);
  assert.equal((await call('admin','CR26010/claim',{role:'admin'})).status,403);
  assert.equal(linked('CR26010'),null);
}));
test('only an admin can unlink, and lost badges stay bound',()=>setup(async(call,linked,tables)=>{
  await call('a','CR26010/claim');
  assert.equal((await call('a','CR26010/unlink',{method:'PATCH'})).status,403);
  const admin={role:'admin',method:'PATCH'};
  assert.equal((await call('admin','CR26010/unlink',admin)).status,200);
  assert.equal(linked('CR26010'),null);
  assert.equal((await call('b','CR26010/claim')).status,200);
  tables.participant_tags.find(tag=>tag.id==='tag-b').status='lost';
  assert.equal((await call('admin','CR26010/unlink',admin)).status,409);
}));
