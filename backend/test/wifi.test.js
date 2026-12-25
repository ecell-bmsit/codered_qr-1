const test=require('node:test');
const assert=require('node:assert/strict');
const jwt=require('jsonwebtoken');
process.env.SUPABASE_URL='https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY='test-only';
process.env.JWT_SECRET='wifi-test-only';
const db=require('../src/db');
const {createApp}=require('../src/app');

test('event Wi-Fi defaults, access, validation and updates',async t=>{
  let saved=null,missing=true;
  t.mock.method(db,'from',table=>{
    if(table==='participants')return {select:()=>({eq:()=>({maybeSingle:async()=>({data:{id:'test',email:'demo@example.com',participant_id:'CR-001'}})})})};
    if(table==='events')return {select:()=>({eq:()=>({maybeSingle:async()=>({data:null,error:{code:'PGRST205'}})})})};
    if(table==='staff_event_access')return {select:()=>({eq:()=>({eq:()=>({eq:()=>({maybeSingle:async()=>({data:{staff_id:'test'},error:null})})})})})};
    assert.equal(table,'event_wifi');
    const error=missing?{code:'PGRST205'}:null;
    return {
      select:()=>({eq:()=>({maybeSingle:async()=>({data:saved,error})})}),
      upsert:async ({id,...data})=>{
        assert.equal(id,1);
        if(!error)saved=data;
        return {error};
      }
    };
  });
  const server=createApp().listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const url='http://127.0.0.1:'+server.address().port+'/api/operations/wifi';
  function call(role,body){
    const headers={'content-type':'application/json'};
    if(role)headers.cookie='token='+jwt.sign({role,userId:'test'},process.env.JWT_SECRET);
    return fetch(url,{headers,method:body?'PUT':'GET',body:JSON.stringify(body)});
  }
  const credentials={ssid:'Guest Room',password:'  Demo&42  '};
  assert.equal((await call()).status,401);
  assert.equal((await call('volunteer')).status,403);
  assert.equal((await call('participant',credentials)).status,403);
  assert.equal((await call('volunteer',credentials)).status,403);
  assert.equal((await (await call('participant')).json()).demo,true);
  assert.equal((await call('admin',credentials)).status,503);
  missing=false;
  assert.equal((await (await call('admin')).json()).canSave,true);
  for(const data of [{ssid:' '},{ssid:'x'.repeat(33)},{password:''},{password:'x'.repeat(65)}]){
    assert.equal((await call('admin',{...credentials,...data})).status,400);
  }
  assert.equal(saved,null);
  assert.equal((await call('admin',credentials)).status,200);
  const result=await call('participant');
  assert.match(result.headers.get('cache-control'),/no-store/);
  assert.deepEqual(await result.json(),{...credentials,demo:false});
});
