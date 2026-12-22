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

test('OTP verify creates a participant for a new email',async()=>{
  const created={id:'new-player',name:'walk in',email:'walkin@example.com',participant_id:'OPEN-ABC',onboarding_completed:false};
  let inserted=null;
  db.from=()=>{
    const query={
      select:()=>query,
      eq:()=>query,
      insert:row=>{inserted=row;return query;},
      maybeSingle:async()=>({data:inserted?created:null,error:null}),
      single:async()=>({data:created,error:null})
    };
    return query;
  };
  db.createOtpAuth=()=>({verifyOtp:async()=>({error:null})});
  await withServer(async base=>{
    const response=await fetch(base+'/api/auth/otp/verify',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({email:'WalkIn@example.com',otp:'123456'})
    });
    const body=await response.json();
    assert.equal(response.status,200,JSON.stringify(body));
    assert.equal(body.user.email,'walkin@example.com');
    assert.equal(body.user.role,'participant');
    assert.equal(body.user.onboardingCompleted,false);
    assert.equal(inserted.email,'walkin@example.com');
    assert.match(inserted.participant_id,/^OPEN-[A-F0-9]{10}$/);
    assert.ok(inserted.qr_code);
  });
});

test('OTP verify reuses an existing participant',async()=>{
  const participant={id:'known',name:'Known Player',email:'known@example.com',participant_id:'CR-001',onboarding_completed:true};
  let inserts=0;
  db.from=()=>{
    const query={
      select:()=>query,
      eq:()=>query,
      insert:()=>{inserts+=1;return query;},
      maybeSingle:async()=>({data:participant,error:null}),
      single:async()=>({data:participant,error:null})
    };
    return query;
  };
  db.createOtpAuth=()=>({verifyOtp:async()=>({error:null})});
  await withServer(async base=>{
    const response=await fetch(base+'/api/auth/otp/verify',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({email:'known@example.com',otp:'123456'})
    });
    const body=await response.json();
    assert.equal(response.status,200,JSON.stringify(body));
    assert.equal(body.user.userId,'known');
    assert.equal(inserts,0);
  });
});
