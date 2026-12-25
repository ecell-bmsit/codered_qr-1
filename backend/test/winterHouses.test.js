const test=require('node:test');
const assert=require('node:assert/strict');
const jwt=require('jsonwebtoken');
process.env.SUPABASE_URL='https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY='test-only';
process.env.JWT_SECRET='winter-test-only';
const {createApp}=require('../src/app');

test('houses keep their tasks in any database order and accept distinct proofs',async t=>{
  const request=global.fetch;
  const server=createApp().listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const url='http://127.0.0.1:'+server.address().port+'/api/winter';
  const token=jwt.sign({role:'participant',userId:'demo'},process.env.JWT_SECRET);
  const headers={cookie:'token='+token,'content-type':'application/json'};
  const ids=[1,2,3,4].map(n=>'c0260000-0000-4000-8000-00000000000'+n);
  const tasks=ids.slice(0,3).reverse().map(id=>({id,title:id}));
  const submissions=[];
  t.mock.method(global,'fetch',async (input,options)=>{
    const endpoint=new URL(input);
    const table=endpoint.pathname.split('/').pop();
    if(options.method==='POST'){
      const row=JSON.parse(options.body);
      if(table==='tasks'){
        assert.match(new Headers(options.headers).get('Prefer'),/ignore-duplicates/);
        assert.equal(row.is_active,false);
        assert.equal(row.id,ids[3]);
        tasks.push(row);
      }else{
        assert.equal(table,'winter_submissions');
        assert.ok(tasks.some(task=>task.id===row.task_id));
        submissions.push({...row,status:'pending'});
      }
      return new Response(null,{status:201});
    }
    if(table==='participants')return Response.json([{id:'demo',email:'demo@example.com',participant_id:'CR-001'}]);
    if(table==='events')return Response.json({code:'PGRST205',message:'Events migration not applied in this test'},{status:404});
    if(table==='winter_event')return Response.json({id:1,notice_text:null,notice_until:null});
    if(table==='winter_submissions')return Response.json(submissions);
    assert.equal(table,'tasks');
    return Response.json(tasks);
  });
  const initial=await (await request(url,{headers})).json();
  assert.deepEqual(initial.tasks.map(t=>[t.house,t.id]),ids.map((id,i)=>[i+1,id]));
  assert.equal(initial.tasks[3].title,'Hunt a bug');
  for(const taskId of ids){
    const response=await request(url+'/submit',{headers,method:'POST',body:JSON.stringify({taskId,proof:'Demo proof'})});
    assert.equal(response.status,201);
  }
  const result=await (await request(url,{headers})).json();
  assert.deepEqual(result.tasks.map(t=>t.submission.task_id),ids);
});
test('timer notices save and clear in the database without touching the countdown or Storage',async t=>{
  const request=global.fetch;
  const server=createApp().listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const url='http://127.0.0.1:'+server.address().port+'/api/winter';
  const token=jwt.sign({role:'admin',userId:'organizer'},process.env.JWT_SECRET);
  const headers={cookie:'token='+token,'content-type':'application/json'};
  const countdown={started_at:new Date(Date.now()-1000).toISOString(),ends_at:new Date(Date.now()+86400000).toISOString(),finalized_at:null};
  const event={id:1,...countdown,notice_text:null,notice_until:null};
  t.mock.method(global,'fetch',async (input,options)=>{
    const endpoint=new URL(input);
    assert.ok(endpoint.pathname.startsWith('/rest/v1/'),'Storage should not be called');
    const table=endpoint.pathname.split('/').pop();
    if(table==='events')return Response.json({code:'PGRST205'},{status:404});
    if(table==='winter_submissions')return Response.json([]);
    assert.equal(table,'winter_event');
    if(options.method==='PATCH'){
      const patch=JSON.parse(options.body);
      assert.deepEqual(Object.keys(patch).sort(),['notice_text','notice_until']);
      Object.assign(event,patch);
      return Response.json([{id:1}]);
    }
    return Response.json(event);
  });
  const post=body=>request(url+'/action',{method:'POST',headers,body:JSON.stringify(body)});
  const read=async()=>{const r=await request(url+'/public');assert.equal(r.status,200);return r.json();};
  assert.equal((await post({action:'notice',message:'Dinner is ready',minutes:1,seconds:0})).status,200);
  const current=await read();
  assert.equal(current.notice.text,'Dinner is ready');
  assert.deepEqual(current.event,{id:1,...countdown});
  assert.equal((await post({action:'clear-notice'})).status,200);
  const cleared=await read();
  assert.equal(cleared.notice,null);
  assert.deepEqual(cleared.event,current.event);
});
