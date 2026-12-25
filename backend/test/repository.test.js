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
