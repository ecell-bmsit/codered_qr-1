const test=require('node:test');
const assert=require('node:assert/strict');
const jwt=require('jsonwebtoken');
process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key';
process.env.JWT_SECRET ||= 'test-jwt-secret-that-is-long-enough-for-tests';
const db=require('../src/db');
const {createApp}=require('../src/app');

function withServer(fn){
  const server=createApp().listen(0);
  return Promise.resolve().then(()=>fn(`http://127.0.0.1:${server.address().port}`)).finally(()=>new Promise(resolve=>server.close(resolve)));
}

test('repository status loads when participants.github_link is missing',async()=>{
  const previous=db.from;
  const participantId='00000000-0000-4000-8000-000000000001';
  db.from=table=>{
    const query={columns:'',select(columns){query.columns=String(columns||'');return query;},eq(){return query;},maybeSingle:async()=>{
      if(table==='events')return{data:null,error:{code:'PGRST205',message:'missing events table'}};
      if(table==='event_settings')return{data:{submissions_open:false},error:null};
      if(table==='participants'&&query.columns.includes('github_link'))return{data:null,error:{code:'42703',message:'column participants.github_link does not exist'}};
      if(table==='participants'&&query.columns.includes('github_profile'))return{data:{id:participantId,name:'Ada',team_id:null,team_role:null,github_profile:'https://github.com/ada/project'},error:null};
      if(table==='participants')return{data:{id:participantId,event_id:null,email:'ada@example.com',participant_id:'CR-001'},error:null};
      return{data:null,error:null};
    }};
    return query;
  };
  try{
    await withServer(async base=>{
      const token=jwt.sign({userId:participantId,role:'participant',email:'ada@example.com'},process.env.JWT_SECRET);
      const response=await fetch(base+'/api/participants/repository',{headers:{cookie:`token=${token}`}});
      const body=await response.json();
      assert.equal(response.status,200,JSON.stringify(body));
      assert.equal(body.githubLink,'https://github.com/ada/project');
      assert.equal(body.submissionsOpen,false);
      assert.equal(body.isLeader,true);
    });
  }finally{db.from=previous;}
});

test('admin can open and lock submissions once the settings table is available',async()=>{
  const previous=db.from;
  const participantId='00000000-0000-4000-8000-000000000001';
  const savedLink='https://github.com/ada/project';
  const missing={code:'PGRST205',message:'missing table'};
  let tableReady=false;
  let open=false;
  db.from=table=>{
    if(table==='event_settings')return {
      select(){return this;},
      eq(){return this;},
      async maybeSingle(){return tableReady?{data:{submissions_open:open},error:null}:{data:null,error:missing};},
      async upsert(record){
        if(!tableReady)return {error:missing};
        assert.equal(record.id,1);
        open=record.submissions_open;
        return {error:null};
      }
    };
    return {
      columns:'',
      select(columns){this.columns=columns;return this;},
      eq(){return this;},
      async maybeSingle(){
        if(table==='events')return {error:missing};
        assert.equal(table,'participants');
        const row={id:participantId,name:'Ada',email:'ada@example.com',participant_id:'CR-001',team_id:null,team_role:null,github_link:savedLink};
        return {data:row,error:null};
      }
    };
  };
  try{
    await withServer(async base=>{
      function request(role,path,options={}){
        const token=jwt.sign({userId:participantId,role,email:'ada@example.com'},process.env.JWT_SECRET);
        return fetch(base+path,{...options,headers:{cookie:`token=${token}`,'content-type':'application/json'}});
      }
      const settings='/api/admin/settings/submissions';
      const update=value=>({method:'PUT',body:JSON.stringify({open:value})});
      const unavailable=await request('admin',settings);
      assert.equal(unavailable.status,200);
      assert.equal((await unavailable.json()).canEdit,false);
      const rejected=await request('admin',settings,update(true));
      assert.equal(rejected.status,503);
      assert.match((await rejected.json()).message,/submission-window migration/);
      assert.equal(open,false);

      tableReady=true;
      const forbidden=await request('volunteer',settings,update(true));
      assert.equal(forbidden.status,403);
      const opened=await request('admin',settings,update(true));
      assert.equal(opened.status,200);
      assert.deepEqual(await opened.json(),{submissionsOpen:true,canEdit:true});
      const locked=await request('admin',settings,update(false));
      assert.equal(locked.status,200);
      assert.deepEqual(await locked.json(),{submissionsOpen:false,canEdit:true});
      const repository='/api/participants/repository';
      const existing=await request('participant',repository);
      assert.equal(existing.status,200);
      const saved=await existing.json();
      assert.equal(saved.submissionsOpen,false);
      assert.equal(saved.githubLink,savedLink);
      const blocked=await request('participant',repository,{method:'PUT',body:JSON.stringify({githubLink:'https://github.com/ada/new-project'})});
      assert.equal(blocked.status,423);
    });
  }finally{db.from=previous;}
});

test('legacy repository audit keeps the team leader and ignores profile-only URLs',async()=>{
  const previous=db.from;
  const userId='00000000-0000-4000-8000-000000000001';
  db.from=table=>{
    if(table==='events')return {select(){return this;},eq(){return this;},async maybeSingle(){return {error:{code:'PGRST205'}};}};
    assert.equal(table,'participants');
    return {
      select(columns){this.columns=columns;return this;},
      order(){return this;},
      then(resolve){
        assert.match(this.columns,/team_role/);
        return resolve(this.columns.includes('github_link')?{error:{code:'42703'}}:{data:[
          {id:userId,name:'Ada',team_id:'Alpha',team_role:'leader',github_profile:'https://github.com/ada'},
          {id:'00000000-0000-4000-8000-000000000002',name:'Bea',team_id:'Beta',team_role:'leader',github_profile:'https://github.com/bea/project'},
        ]});
      },
    };
  };
  try{
    await withServer(async base=>{
      const token=jwt.sign({userId,role:'admin'},process.env.JWT_SECRET);
      const response=await fetch(base+'/api/admin/repositories',{headers:{cookie:`token=${token}`}});
      assert.equal(response.status,200);
      const body=await response.json();
      assert.deepEqual(body.teams.map(({teamId,leader,status})=>({teamId,leader,status})),[
        {teamId:'Alpha',leader:'Ada',status:'pending'},
        {teamId:'Beta',leader:'Bea',status:'submitted'},
      ]);
    });
  }finally{db.from=previous;}
});

test('GitHub errors are actionable and rate limiting pauses subsequent requests',async()=>{
  const {checkRepository}=require('../src/submissions');
  const original=global.fetch;
  const url='https://github.com/ada/project';
  let requests=0;
  try{
    global.fetch=async()=>{requests++;throw new TypeError('network failure');};
    const unavailable=await checkRepository(url);
    assert.equal(unavailable.status,503);
    assert.match(unavailable.message,/temporarily unavailable/);
    global.fetch=async()=>{
      requests++;
      return new Response(JSON.stringify({message:'rate limit exceeded'}),{status:403,headers:{'retry-after':'90'}});
    };
    const limit=await checkRepository(url);
    assert.equal(limit.status,429);
    assert.ok(limit.retryAfter>0);
    assert.equal((await checkRepository(url)).status,429);
    assert.equal(requests,2);
  }finally{global.fetch=original;}
});
