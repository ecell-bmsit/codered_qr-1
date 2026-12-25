const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key';
process.env.JWT_SECRET ||= 'test-jwt-secret-that-is-long-enough-for-tests';
const db=require('../src/db');
const limit=require('../src/rateLimit');
const otpEmail=require('../src/otpEmail');
otpEmail.hasSmtp=()=>false;
const {createApp}=require('../src/app');

function stubDb({participant=null}={}){
  db.from=table=>{
    const query={
      select:()=>query,
      eq:()=>query,
      ilike:()=>query,
      maybeSingle:async()=>({data:table==='events'?{id:'cr',event_key:'codered26',status:'open'}:table==='participants'?participant:null,error:null}),
      single:async()=>({data:null,error:{message:'x'}})
    };
    return query;
  };
  db.createOtpAuth=()=>({signInWithOtp:async()=>({error:null}),verifyOtp:async()=>({error:{message:'bad'}})});
}
async function withServer(fn){
  const server=createApp().listen(0);
  try{await fn(`http://127.0.0.1:${server.address().port}`);}finally{await new Promise(r=>server.close(r));}
}
const post=(base,path,body)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});

test('staff login: 5 failures per email+IP then 429 with Retry-After; other emails unaffected',async()=>{
  limit.reset();stubDb();
  await withServer(async base=>{
    for(let i=0;i<5;i++)assert.equal((await post(base,'/api/auth/staff/login',{email:'a@x.in',password:'bad',role:'admin'})).status,401);
    const blocked=await post(base,'/api/auth/staff/login',{email:'a@x.in',password:'bad',role:'admin'});
    assert.equal(blocked.status,429);
    assert.ok(Number(blocked.headers.get('retry-after'))>0);
    assert.equal((await post(base,'/api/auth/staff/login',{email:'b@x.in',password:'bad',role:'admin'})).status,401);
  });
});

test('OTP verify: failures are limited per email+IP',async()=>{
  limit.reset();stubDb();
  await withServer(async base=>{
    for(let i=0;i<5;i++)assert.equal((await post(base,'/api/auth/otp/verify',{email:'a@x.in',otp:'123456'})).status,401);
    assert.equal((await post(base,'/api/auth/otp/verify',{email:'a@x.in',otp:'123456'})).status,429);
  });
});

test('OTP generate accepts a registered roster email and rejects others',async()=>{
  limit.reset();
  stubDb();
  await withServer(async base=>{
    const unknown=await post(base,'/api/auth/otp/generate',{email:'nobody@x.in'});
    const invalid=await post(base,'/api/auth/otp/generate',{email:'not-an-email'});
    assert.equal(unknown.status,403);
    assert.equal(invalid.status,400);
  });
  stubDb({participant:{id:'known',email:'someone@x.in',participant_id:'CR-001',event_id:'cr'}});
  await withServer(async base=>{
    const known=await post(base,'/api/auth/otp/generate',{email:'someone@x.in'});
    assert.equal(known.status,200);
    assert.deepEqual(await known.json(),{message:'A login code has been sent'});
  });
});

test('crowd-safe: many different users behind one IP are not blocked by the per-email limit',async()=>{
  limit.reset();stubDb();
  await withServer(async base=>{
    for(let i=0;i<60;i++)assert.equal((await post(base,'/api/auth/staff/login',{email:`u${i}@x.in`,password:'bad',role:'admin'})).status,401);
  });
});
