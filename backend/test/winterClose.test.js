const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SUPABASE_URL='https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY='test-service-role-key';
process.env.JWT_SECRET='test-jwt-secret-that-is-long-enough';
const jwt=require('jsonwebtoken');
const db=require('../src/db');
const {createApp}=require('../src/app');
const {WINTER_TASKS}=require('../src/winterTasks');

const cookie=role=>({cookie:`token=${jwt.sign({role,userId:'p4',eventKey:'codered26'},process.env.JWT_SECRET,{noTimestamp:true})}`});
const approved=[1,2,3,4].map(n=>({id:`s${n}`,user_id:`p${n}`,task_id:WINTER_TASKS[0].id,status:'approved',points:100-n,created_at:'2026-12-28T10:00:00Z',verified_at:'2026-12-28T11:00:00Z',participants:{name:`P${n}`,participant_id:`CR-00${n}`},tasks:{title:'T'}}));

// Runs against a fake database with the clock fixed at `at`.
async function run(at,fn){
  const original={from:db.from,now:Date.now};
  const inserts=[];
  db.from=table=>{
    const rows=table==='winter_submissions'?approved:[];
    const one=table==='events'?{id:'cr',event_key:'codered26',status:'open'}
      :table==='staff_event_access'?{staff_id:'p4'}
      :table==='winter_event'?{id:1,started_at:'2026-12-25T00:00:00Z',ends_at:'2026-12-29T07:08:29Z',finalized_at:null}:{id:'p4',event_id:'cr',participant_id:'CR-004'};
    let result={data:rows,error:null};
    const q={};
    for(const name of ['select','in','is','order','range','limit'])q[name]=()=>q;
    q.eq=(column)=>{if(column==='user_id')result={data:[],error:null};return q;};
    q.insert=row=>{inserts.push(row);result={data:null,error:null};return q;};
    q.upsert=()=>{result={data:null,error:null};return q;};
    q.single=q.maybeSingle=async()=>({data:one,error:null});
    q.then=(resolve,reject)=>Promise.resolve(result).then(resolve,reject);
    return q;
  };
  Date.now=()=>Date.parse(at);
  const server=createApp().listen(0);
  try{await fn(`http://127.0.0.1:${server.address().port}`,inserts);}
  finally{await new Promise(done=>server.close(done));db.from=original.from;Date.now=original.now;}
}
const submit=base=>fetch(`${base}/api/winter/submit`,{method:'POST',headers:{...cookie('participant'),'content-type':'application/json'},body:JSON.stringify({taskId:WINTER_TASKS[0].id,proof:'link'})});

test('proofs are accepted until 11:30 AM IST',()=>run('2026-12-29T11:29:59+05:30',async(base,inserts)=>{
  assert.equal((await submit(base)).status,201);
  assert.equal(inserts.length,1);
}));

test('proofs are refused from 11:30 AM IST and nothing is saved',()=>run('2026-12-29T11:30:00+05:30',async(base,inserts)=>{
  const response=await submit(base);
  assert.equal(response.status,403);
  assert.match((await response.json()).message,/closed at 11:30 AM/);
  assert.equal(inserts.length,0);
}));

test('participants receive only the top 3; staff receive everyone',()=>run('2026-12-29T09:00:00+05:30',async base=>{
  const mine=await (await fetch(`${base}/api/winter`,{headers:cookie('participant')})).json();
  assert.deepEqual(mine.leaderboard.map(p=>p.id),['p1','p2','p3']);
  const staff=await (await fetch(`${base}/api/winter`,{headers:cookie('volunteer')})).json();
  assert.equal(staff.leaderboard.length,4);
}));
