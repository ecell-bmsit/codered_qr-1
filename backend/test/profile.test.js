const test=require('node:test');
const assert=require('node:assert/strict');
const jwt=require('jsonwebtoken');
process.env.SUPABASE_URL='https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY='test-only';
process.env.JWT_SECRET='test-secret-for-profile';
const {createApp}=require('../src/app');

test('player card saves and missing participant records',async t=>{
  const server=createApp().listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const request=global.fetch;
  let results=[];
  t.mock.method(global,'fetch',async (url,options)=>{
    if(String(url).includes('/rest/v1/events'))return Response.json({code:'PGRST205',message:'Events migration not applied in this test'},{status:404});
    assert.match(String(url),/^https:\/\/example\.supabase\.co\/rest\/v1\/participants\?/);
    const select=new URL(url).searchParams.get('select')||'';
    if(select==='id,event_id,email,participant_id')return Response.json({id:'demo',email:'demo@example.com',participant_id:'CR-001'});
    if(select==='id'&&results.length===0)return Response.json({id:'demo'});
    const result=results.shift();
    if(result===null)return Response.json({code:'PGRST116',details:'The result contains 0 rows'},{status:406});
    return Response.json(result);
  });
  const form={name:'Demo Player',github_profile:'https://github.com/example'};
  async function save(userId,responses,status,body=form){
    results=responses;
    const token=jwt.sign({role:'participant',userId},process.env.JWT_SECRET);
    const res=await request('http://127.0.0.1:'+server.address().port+'/api/participants/me',{
      method:'PATCH',headers:{cookie:'token='+token,'Content-Type':'application/json'},body:JSON.stringify(body)
    });
    const data=await res.json();
    assert.equal(res.status,status,JSON.stringify(data));
    assert.equal(results.length,0);
    if(status===401)assert.match(res.headers.get('set-cookie'),/token=;/);
    return data;
  }
  const row=[{id:'demo',name:'Demo Player',email:'demo@example.com',participant_id:'CR-001'}];
  await save('demo',[row],400,{...form,village_theme:'other'});
  await save('demo',[[{id:'demo',name:'Demo Player',email:'demo@example.com',participant_id:'CR-001',onboarding_completed:true}]],409,{...form,village_theme:'doom'});
  const saved=await save('demo',[row,{...form,username:'demo_player',onboarding_completed:true}],200);
  assert.equal(saved.participant.onboarding_completed,true);
  assert.equal(saved.participant.username,'demo_player');
  await save('demo',[row,{...form,username:'demo_player',onboarding_completed:true}],200,{...form,username:'chosen-handle'});
  await save('demo',[],400,{...form,bio:'x'.repeat(181)});
  await save('demo',[row,null,row],409);
  await save('demo',[row,null,[]],401);
  await save('demo',[row,[]],401);
});
test('OTP login keeps participant sessions off the shared database client',async t=>{
  const request=global.fetch;
  const server=createApp().listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port;
  const participant={id:'demo-login',name:'Login Player',email:'login@example.com',participant_id:'CR-001',onboarding_completed:false};
  const authHeaders=[];
  t.mock.method(global,'fetch',async (url,options)=>{
    const path=new URL(url).pathname;
    if(path==='/auth/v1/verify')return Response.json({
      access_token:'fake-user-session',refresh_token:'fake-refresh',expires_in:3600,
      token_type:'bearer',user:{id:'auth-user',email:participant.email}
    });
    if(path==='/rest/v1/events')return Response.json({code:'PGRST205',message:'Events migration not applied in this test'},{status:404});
    assert.equal(path,'/rest/v1/participants');
    const select=new URL(url).searchParams.get('select')||'';
    if(select==='id,event_id,email,participant_id')return Response.json({...participant});
    const headers=new Headers(options.headers);
    authHeaders.push(headers.get('authorization'));
    if(options.method==='PATCH'){
      if(headers.get('authorization')!=='Bearer test-only')return Response.json({
        code:'PGRST116',details:'The result contains 0 rows'
      },{status:406});
      const body=JSON.parse(options.body);
      assert.equal(body.username,'login_player');
      assert.equal('name' in body,false,'a typed name must never be saved');
      return Response.json({...participant,...body});
    }
    return Response.json(headers.get('accept')?.includes('object')?participant:[participant]);
  });
  const login=await request(base+'/api/auth/otp/verify',{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({email:participant.email,otp:'123456'})
  });
  assert.equal(login.status,200);
  const profile=await request(base+'/api/participants/me',{
    method:'PATCH',headers:{'content-type':'application/json',cookie:login.headers.get('set-cookie').split(';')[0]},
    body:JSON.stringify({name:'Someone Else',username:'chosen-login',village_theme:'dune',github_profile:'https://github.com/example'})
  });
  assert.equal(profile.status,200);
  const saved=(await profile.json()).participant;
  assert.equal(saved.onboarding_completed,true);
  assert.equal(saved.village_theme,'dune');
  assert.equal(saved.username,'login_player');
  assert.ok(authHeaders.length>=4&&authHeaders.every(value=>value==='Bearer test-only'));
});
