const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key';
process.env.JWT_SECRET ||= 'test-jwt-secret-that-is-long-enough-for-tests';
const db=require('../src/db');
const otpEmail=require('../src/otpEmail');
otpEmail.hasSmtp=()=>false;
const {createApp}=require('../src/app');

function withServer(fn){
  const server=createApp().listen(0);
  return Promise.resolve().then(()=>fn(`http://127.0.0.1:${server.address().port}`)).finally(()=>new Promise(resolve=>server.close(resolve)));
}

function stubParticipants(participant){
  const original=db.from;
  let inserts=0;
  db.from=table=>{
    const query={
      select:()=>query,
      eq:()=>query,
      ilike:()=>query,
      insert:()=>{inserts+=1;return query;},
      maybeSingle:async()=>({data:table==='events'?{id:'cr',event_key:'codered26',status:'open'}:table==='participants'?participant:null,error:null}),
      single:async()=>({data:participant,error:null})
    };
    return query;
  };
  return {inserts:()=>inserts,restore:()=>{db.from=original;}};
}

test('OTP generate rejects an unregistered email',async()=>{
  const stub=stubParticipants(null);
  let sent=0;
  db.createOtpAuth=()=>({signInWithOtp:async()=>{sent+=1;return {error:null};}});
  try{await withServer(async base=>{
    const response=await fetch(base+'/api/auth/otp/generate',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({email:'walkin@example.com'})
    });
    assert.equal(response.status,403);
    assert.deepEqual(await response.json(),{message:'This email is not registered for CodeRed 26'});
    assert.equal(sent,0);
  });}finally{stub.restore();}
});

test('OTP verify does not create a participant for a new email',async()=>{
  const stub=stubParticipants(null);
  db.createOtpAuth=()=>({verifyOtp:async()=>({error:null})});
  try{await withServer(async base=>{
    const response=await fetch(base+'/api/auth/otp/verify',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({email:'WalkIn@example.com',otp:'123456'})
    });
    assert.equal(response.status,403);
    assert.deepEqual(await response.json(),{message:'This email is not registered for CodeRed 26'});
    assert.equal(stub.inserts(),0);
  });}finally{stub.restore();}
});

test('OTP verify rejects a walk-in participant who is not on the roster',async()=>{
  const stub=stubParticipants({id:'walkin',name:'Walk In',email:'walkin@example.com',participant_id:'OPEN-ABC',event_id:'cr',onboarding_completed:false});
  db.createOtpAuth=()=>({verifyOtp:async()=>({error:null})});
  try{await withServer(async base=>{
    const response=await fetch(base+'/api/auth/otp/verify',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({email:'walkin@example.com',otp:'123456'})
    });
    assert.equal(response.status,403);
    assert.equal(stub.inserts(),0);
  });}finally{stub.restore();}
});

test('OTP verify allows a roster participant',async()=>{
  const participant={id:'known',name:'Known Player',email:'known@example.com',participant_id:'CR-001',event_id:'cr',onboarding_completed:true};
  const stub=stubParticipants(participant);
  db.createOtpAuth=()=>({verifyOtp:async()=>({error:null})});
  try{await withServer(async base=>{
    const response=await fetch(base+'/api/auth/otp/verify',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({email:'known@example.com',otp:'123456'})
    });
    const body=await response.json();
    assert.equal(response.status,200,JSON.stringify(body));
    assert.equal(body.user.userId,'known');
    assert.equal(stub.inserts(),0);
  });}finally{stub.restore();}
});

test('OTP verify allows a seeded testing account',async()=>{
  const participant={id:'tester',name:'Archit K',email:'architk760@gmail.com',participant_id:'CR4-ARCHIT-001',event_id:'cr',onboarding_completed:false};
  const stub=stubParticipants(participant);
  db.createOtpAuth=()=>({signInWithOtp:async()=>({error:null}),verifyOtp:async()=>({error:null})});
  try{await withServer(async base=>{
    const generate=await fetch(base+'/api/auth/otp/generate',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({email:'architk760@gmail.com'})
    });
    assert.equal(generate.status,200);
    const response=await fetch(base+'/api/auth/otp/verify',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({email:'architk760@gmail.com',otp:'123456'})
    });
    const body=await response.json();
    assert.equal(response.status,200,JSON.stringify(body));
    assert.equal(body.user.email,'architk760@gmail.com');
  });}finally{stub.restore();}
});
