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
    assert.match(String(url),/^https:\/\/example\.supabase\.co\/rest\/v1\/participants\?/);
    const result=results.shift();
    if(result===null)return Response.json({code:'PGRST116',details:'The result contains 0 rows'},{status:406});
    return Response.json(result);
  });
  const form={username:'demo-user',github_profile:'https://github.com/example'};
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
  const row=[{id:'demo'}];
  const saved=await save('demo',[row,row,{...form,onboarding_completed:true}],200);
  assert.equal(saved.participant.onboarding_completed,true);
  await save('demo',[],400,{...form,bio:'x'.repeat(181)});
  await save('demo',[row,null,row],409);
  await save('demo',[row,null,[]],401);
  await save('demo',[row,[]],401);
});