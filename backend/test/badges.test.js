const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key';
process.env.JWT_SECRET ||= 'test-jwt-secret-that-is-long-enough-for-tests';
const jwt=require('jsonwebtoken');
const db=require('../src/db');
const {createApp}=require('../src/app');
const {readSheet,validate,plan}=require('../src/participantImport');
const {createToken}=require('../src/nfc');

const HEADER='Team Name,Track,Role,Member Name,Email,Mobile,Gender,Location,College';
const cookie=(role,userId='00000000-0000-4000-8000-0000000000aa')=>`token=${jwt.sign({userId,role,email:'x@example.com'},process.env.JWT_SECRET)}`;

// Minimal stand-in for the Supabase query builder: every table returns `rows`.
function stubDb(rowsFor){
  const previous=db.from;const calls=[];
  db.from=table=>{
    calls.push(table);
    const rows=rowsFor(table)||[];
    const query={select:()=>query,eq:()=>query,in:()=>query,order:()=>query,limit:()=>query,not:()=>query,
      maybeSingle:async()=>({data:rows[0]||null,error:null}),single:async()=>({data:rows[0]||null,error:null}),
      then:(resolve,reject)=>Promise.resolve({data:rows,error:null}).then(resolve,reject)};
    return query;
  };
  return {calls,restore:()=>{db.from=previous;}};
}
async function withServer(fn){const server=createApp().listen(0);try{const {port}=server.address();await fn(`http://127.0.0.1:${port}`);}finally{await new Promise(r=>server.close(r));}}

function sheet(lines){return [HEADER,...lines].join('\n');}
const team=(name,size,prefix=name.toLowerCase())=>Array.from({length:size},(_,i)=>`${name},CR,${i===0?'Team Leader':'Member'},${prefix} member ${i+1},${prefix}${i+1}@example.com,98450000${i},F,Bengaluru,RVCE`);

test('sheet import reads the Google Sheet columns and normalises values',()=>{
  const {rows,errors}=readSheet(sheet(['"Byte, Club",CR,Leader,"  Asha   Rao ",ASHA@Example.com ,9845000000,F,Bengaluru,"RV College"']));
  assert.deepEqual(errors,[]);
  assert.equal(rows[0].team_id,'Byte, Club');
  assert.equal(rows[0].name,'Asha Rao');
  assert.equal(rows[0].email,'asha@example.com');
  assert.equal(rows[0].team_role,'leader');
  assert.equal(rows[0].college,'RV College');
});

test('sheet import reports missing columns',()=>{
  const {errors}=readSheet('Team Name,Member Name\nA,B');
  assert.ok(errors.some(e=>e.includes('"email"')));
});

test('validation rejects bad team sizes, leaders, duplicate emails and near-duplicate team names',()=>{
  const lines=[...team('Alpha',3),...team('Beta',2),'Beta,CR,Member,Extra,alpha1@example.com,1,M,X,Y','ALPHA ,CR,Leader,Dup,dup@example.com,1,M,X,Y','Gamma,CR,Member,G1,g1@example.com,1,M,X,Y','Gamma,CR,Member,G2,g2@example.com,1,M,X,Y','Gamma,CR,Member,G3,not-an-email,1,M,X,Y'];
  const {rows}=readSheet(sheet(lines));
  const {errors,warnings}=validate(rows,{expectedTeams:60});
  assert.ok(errors.some(e=>e.includes('alpha1@example.com already appears')));
  assert.ok(errors.some(e=>e.includes('Team "Gamma" has 0 leaders')));
  assert.ok(errors.some(e=>e.includes('not a valid email')));
  assert.ok(errors.some(e=>e.includes('Probable duplicate teams')));
  assert.ok(warnings.some(w=>w.includes('expected 60')));
});

test('first import numbers participants CR-001 upward, team by team, leader first',()=>{
  const lines=[...team('Alpha',3),...team('Beta',4)];
  lines.push(lines.splice(3,1)[0]);
  const {rows}=readSheet(sheet(lines));
  assert.deepEqual(validate(rows,{expectedTeams:2}).errors,[]);
  const result=plan(rows,[]);
  assert.deepEqual(result.inserts.map(r=>r.participant_id),['CR-001','CR-002','CR-003','CR-004','CR-005','CR-006','CR-007']);
  assert.equal(result.inserts[3].team_role,'leader');
  assert.equal(result.inserts[3].team_id,'Beta');
  assert.equal(result.inserts[0].qr_code,'CR-001');
});

test('re-import keeps existing IDs, appends new ones and lists people missing from the sheet',()=>{
  const {rows}=readSheet(sheet([...team('Alpha',3),...team('Beta',3)]));
  const first=plan(rows,[]).inserts.map((r,i)=>({...r,id:`id-${i}`}));
  assert.equal(plan(rows,first).inserts.length,0);
  assert.equal(plan(rows,first).updates.length,0);
  const changed=readSheet(sheet([...team('Alpha',3).map(l=>l.replace('alpha member 2','Alpha Member Two')),...team('Gamma',3)])).rows;
  const second=plan(changed,first);
  assert.deepEqual(second.updates.map(u=>[u.participant_id,u.changes]),[['CR-002',{name:'Alpha Member Two'}]]);
  assert.deepEqual(second.inserts.map(r=>r.participant_id),['CR-007','CR-008','CR-009']);
  assert.deepEqual(second.missing.map(p=>p.participant_id),['CR-004','CR-005','CR-006']);
});

test('badge station requires a staff session',async()=>{
  await withServer(async base=>{
    const anonymous=await fetch(`${base}/api/badges/station`);
    assert.equal(anonymous.status,401);
    const stub=stubDb(()=>[{id:'00000000-0000-4000-8000-0000000000aa',email:'demo@example.com',participant_id:'CR-001'}]);
    try{
      const participant=await fetch(`${base}/api/badges/station`,{headers:{cookie:cookie('participant')}});
      assert.equal(participant.status,403);
      assert.deepEqual(await participant.json(),{message:'Volunteer access required'});
    }finally{stub.restore();}
  });
});

test('badge station lists teams for volunteers without private participant fields',async()=>{
  const people=[
    {id:'p2',name:'Bea',participant_id:'CR-002',team_id:'Alpha',team_role:'member',email:'bea@example.com',mobile:'1',college:'X'},
    {id:'p1',name:'Ann',participant_id:'CR-001',team_id:'Alpha',team_role:'leader',email:'ann@example.com',mobile:'2',college:'Y'},
    {id:'p3',name:'Cal',participant_id:'CR-003',team_id:'Beta',team_role:'leader'},
  ];
  const tags=[{id:'t1',participant_id:'p1',token_hint:'abcd',status:'active',written_at:'2026-12-23T10:00:00Z',write_count:1},{id:'t2',participant_id:'p2',token_hint:'efgh',status:'active',written_at:null,write_count:0}];
  const stub=stubDb(table=>table==='participants'?people:table==='participant_tags'?tags:[]);
  try{
    await withServer(async base=>{
      const response=await fetch(`${base}/api/badges/station`,{headers:{cookie:cookie('volunteer')}});
      assert.equal(response.status,200);
      const body=await response.json();
      assert.deepEqual(body.totals,{participants:3,issued:2,written:1});
      assert.deepEqual(body.teams.map(t=>[t.teamId,t.members.map(m=>`${m.participantId}:${m.tag?.state||'none'}`)]),[['Alpha',['CR-001:written','CR-002:issued']],['Beta',['CR-003:none']]]);
      const text=JSON.stringify(body);
      for(const field of ['email','mobile','college','gender','location','ciphertext'])assert.ok(!text.includes(field),`${field} leaked`);
    });
  }finally{stub.restore();}
});

test('resolve ignores links that are not CodeRed badges',async()=>{
  await withServer(async base=>{
    const stub=stubDb(()=>[]);
    try{
      const response=await fetch(`${base}/api/badges/resolve?url=${encodeURIComponent('https://example.com/hello')}`,{headers:{cookie:cookie('volunteer')}});
      assert.deepEqual(await response.json(),{match:false,message:'Not a CodeRed badge link'});
    }finally{stub.restore();}
  });
});

test('marking a tag written needs a request ID so retries stay idempotent',async()=>{
  await withServer(async base=>{
    const stub=stubDb(()=>[]);
    try{
      const response=await fetch(`${base}/api/badges/00000000-0000-4000-8000-000000000001/written`,{method:'POST',headers:{cookie:cookie('admin'),'content-type':'application/json'},body:'{}'});
      assert.equal(response.status,400);
    }finally{stub.restore();}
  });
});

test('volunteer badge check requires staff, a valid token, and a resource',async()=>{
  await withServer(async base=>{
    const token=createToken();
    const resourceId='00000000-0000-4000-8000-000000000001';
    const anonymous=await fetch(`${base}/api/nfc/tags/${token}/check?resourceId=${resourceId}`);
    assert.equal(anonymous.status,401);
    const stub=stubDb(table=>table==='participants'?[{id:'00000000-0000-4000-8000-0000000000cc',email:'demo@example.com',participant_id:'CR-001'}]:[]);
    try{
      const participant=await fetch(`${base}/api/nfc/tags/${token}/check?resourceId=${resourceId}`,{headers:{cookie:cookie('participant','00000000-0000-4000-8000-0000000000cc')}});
      assert.equal(participant.status,403);
    }finally{stub.restore();}
    const invalid=await fetch(`${base}/api/nfc/tags/not-a-token/check?resourceId=${resourceId}`,{headers:{cookie:cookie('volunteer')}});
    assert.equal(invalid.status,400);
    const missing=await fetch(`${base}/api/nfc/tags/${token}/check`,{headers:{cookie:cookie('volunteer')}});
    assert.equal(missing.status,400);
  });
});

test('logged-out visitors opening a tag link get no participant data',async()=>{
  const stub=stubDb(()=>{throw new Error('database should not be queried');});
  try{
    await withServer(async base=>{
      const response=await fetch(`${base}/api/nfc/tags/${createToken()}`);
      assert.equal(response.status,200);
      assert.deepEqual(await response.json(),{authenticated:false});
    });
  }finally{stub.restore();}
});

test('a participant removed by re-import is logged out on the next request',async()=>{
  const stub=stubDb(()=>[]);
  try{
    await withServer(async base=>{
      const response=await fetch(`${base}/api/participants/event`,{headers:{cookie:cookie('participant','00000000-0000-4000-8000-0000000000bb')}});
      assert.equal(response.status,401);
      assert.deepEqual(await response.json(),{message:'This account is no longer registered'});
      assert.match(response.headers.get('set-cookie')||'',/token=;/);
    });
  }finally{stub.restore();}
});

test('VentureX staff cannot use the CodeRed volunteer resource check',async()=>{
  const token=createToken();
  const resourceId='00000000-0000-4000-8000-000000000001';
  const cookie=`token=${jwt.sign({role:'volunteer',userId:'vx-staff',eventKey:'venturex26'},process.env.JWT_SECRET)}`;
  await withServer(async base=>{
    const response=await fetch(`${base}/api/nfc/tags/${token}/check?resourceId=${resourceId}`,{headers:{cookie}});
    assert.equal(response.status,403);
  });
});

test('stock quantity updates require administrator access',async()=>{
  await withServer(async base=>{
    const url=`${base}/api/admin/resources/00000000-0000-4000-8000-000000000001`;
    assert.equal((await fetch(url,{method:'PATCH',headers:{'content-type':'application/json'},body:'{"totalQuantity":10}'})).status,401);
    assert.equal((await fetch(url,{method:'PATCH',headers:{cookie:cookie('volunteer'),'content-type':'application/json'},body:'{"totalQuantity":10}'})).status,403);
  });
});

test('changing a participant email is admin-only',async()=>{
  await withServer(async base=>{
    const url=`${base}/api/admin/participants/00000000-0000-4000-8000-000000000001/email`;
    const anonymous=await fetch(url,{method:'PATCH',headers:{'content-type':'application/json'},body:'{"email":"a@b.co"}'});
    assert.equal(anonymous.status,401);
    const volunteer=await fetch(url,{method:'PATCH',headers:{cookie:cookie('volunteer'),'content-type':'application/json'},body:'{"email":"a@b.co"}'});
    assert.equal(volunteer.status,403);
  });
});
