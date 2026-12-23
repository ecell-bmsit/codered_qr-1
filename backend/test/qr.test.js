const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SUPABASE_URL='https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY='test-service-role-key';
process.env.JWT_SECRET='test-jwt-secret-that-is-long-enough';
const jwt=require('jsonwebtoken');
const db=require('../src/db');
const {createApp}=require('../src/app');
async function request(fn){const server=createApp().listen(0);try{await fn(`http://127.0.0.1:${server.address().port}`);}finally{await new Promise(resolve=>server.close(resolve));}}
function stub(rows){const original=db.from;db.from=table=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:rows[table]||null,error:null})};return q;};return()=>{db.from=original;};}
test('numbered QR rejects invalid and out-of-range numbers',async()=>request(async base=>{
  for(const number of ['000','251','CR26000','CR26251','CR26255','1','abc'])assert.equal((await fetch(`${base}/api/qr/${number}`)).status,400);
}));
test('unassigned badges expose no participant identity',async()=>{
  const restore=stub({qr_badges:{badge_number:'CR26001',tag_id:null}});
  try{await request(async base=>assert.deepEqual(await (await fetch(`${base}/api/qr/CR26001`)).json(),{status:'unassigned'}));}finally{restore();}
});
test('assigned badges require login before returning a destination',async()=>{
  const restore=stub({qr_badges:{badge_number:'CR26001',tag_id:'tag'}});
  try{await request(async base=>assert.deepEqual(await (await fetch(`${base}/api/qr/CR26001`)).json(),{status:'login_required'}));}finally{restore();}
});
test('assigned CodeRed badges reject a VentureX participant identity',async()=>{
  const original=db.from;
  db.from=table=>{
    const q={select:()=>q,eq:()=>q,maybeSingle:async()=>{
      if(table==='events')return {data:{id:'cr',event_key:'codered26',status:'open'},error:null};
      if(table==='qr_badges')return {data:{badge_number:'CR26111',tag_id:'tag',event_id:'cr'},error:null};
      if(table==='participant_tags')return {data:{status:'active',public_token_ciphertext:'unused',participant_id:'vx-person'},error:null};
      if(table==='participants')return {data:null,error:null};
      if(table==='staff_event_access')return {data:{staff_id:'staff'},error:null};
      return {data:null,error:null};
    }};
    return q;
  };
  const headers={cookie:`token=${jwt.sign({role:'volunteer',userId:'staff',eventKey:'codered26'},process.env.JWT_SECRET)}`};
  try{await request(async base=>assert.equal((await fetch(`${base}/api/qr/CR26111`,{headers})).status,409));}finally{db.from=original;}
});
test('volunteer QR scans resolve to the printed badge desk; revoked badges are blocked',async()=>{
  const tag={status:'active',participant_id:'person'};
  const restore=stub({qr_badges:{badge_number:'CR26250',tag_id:'tag'},participant_tags:tag,participants:{id:'person',name:'Ada',participant_id:'CR-001',team_id:'T1'}});
  const headers={cookie:`token=${jwt.sign({role:'volunteer',userId:'staff'},process.env.JWT_SECRET)}`};
  try{await request(async base=>{
    assert.deepEqual(await (await fetch(`${base}/api/qr/CR26250`,{headers})).json(),{status:'assigned',badgeNumber:'CR26250',path:'/volunteer/badge/CR26250',participant:{name:'Ada',participantId:'CR-001',teamId:'T1'}});
    tag.status='lost';assert.equal((await fetch(`${base}/api/qr/CR26250`,{headers})).status,410);
  });}finally{restore();}
});
test('printed QR profile and desk stay closed until the badge is assigned',async()=>{
  const restore=stub({qr_badges:{badge_number:'CR26001',tag_id:null}});
  try{await request(async base=>{
    assert.equal((await fetch(`${base}/api/qr/CR26001/profile`)).status,401);
    const cookie=`token=${jwt.sign({role:'volunteer',userId:'staff'},process.env.JWT_SECRET)}`;
    const profile=await fetch(`${base}/api/qr/CR26001/profile`,{headers:{cookie}});
    assert.equal(profile.status,409);
    assert.deepEqual(await profile.json(),{message:'This QR badge is not assigned yet.'});
    assert.equal((await fetch(`${base}/api/qr/CR26001/desk`,{headers:{cookie}})).status,409);
  });}finally{restore();}
});
test('printed QR resource checks require staff and reject unassigned badges',async()=>{
  const restore=stub({qr_badges:{badge_number:'CR26001',tag_id:null}});
  try{await request(async base=>{
    assert.equal((await fetch(`${base}/api/qr/CR26001/check?resourceId=00000000-0000-4000-8000-000000000001`)).status,401);
    const cookie=`token=${jwt.sign({role:'volunteer',userId:'staff'},process.env.JWT_SECRET)}`;
    const response=await fetch(`${base}/api/qr/CR26001/check?resourceId=00000000-0000-4000-8000-000000000001`,{headers:{cookie}});
    assert.equal(response.status,409);
    assert.deepEqual(await response.json(),{message:'This QR badge is not assigned yet.'});
  });}finally{restore();}
});
test('printed CodeRed lost-badge revoke requires administrator access',async()=>request(async base=>{
  assert.equal((await fetch(`${base}/api/qr/CR26001/revoke`,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({status:'lost'})})).status,401);
  const cookie=`token=${jwt.sign({role:'volunteer',userId:'staff'},process.env.JWT_SECRET)}`;
  assert.equal((await fetch(`${base}/api/qr/CR26001/revoke`,{method:'PATCH',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({status:'lost'})})).status,403);
}));
test('assignment requires administrator access',async()=>request(async base=>{
  assert.equal((await fetch(`${base}/api/qr/CR26001/assignment`,{method:'PUT'})).status,401);
  const cookie=`token=${jwt.sign({role:'volunteer',userId:'staff'},process.env.JWT_SECRET)}`;
  assert.equal((await fetch(`${base}/api/qr/CR26001/assignment`,{method:'PUT',headers:{cookie}})).status,403);
}));
test('printed badge list requires administrator access',async()=>request(async base=>{
  assert.equal((await fetch(`${base}/api/qr`)).status,401);
  const cookie=`token=${jwt.sign({role:'volunteer',userId:'staff'},process.env.JWT_SECRET)}`;
  assert.equal((await fetch(`${base}/api/qr`,{headers:{cookie}})).status,403);
}));
test('administrator badge list maps live numeric numbers to CR26 IDs',async()=>{
  const original=db.from;
  db.from=table=>{
    const q={select:()=>q,eq:()=>q,order:async()=>({data:table==='qr_badges'?[{badge_number:'001',tag_id:null,assigned_at:null}]:[],error:null}),maybeSingle:async()=>({data:null,error:{code:'42P01'}})};
    return q;
  };
  const cookie=`token=${jwt.sign({role:'admin',userId:'admin-1'},process.env.JWT_SECRET)}`;
  try{await request(async base=>{
    const response=await fetch(`${base}/api/qr`,{headers:{cookie}});
    assert.equal(response.status,200);
    assert.deepEqual(await response.json(),{badges:[{badge_number:'CR26001',tag_id:null,assigned_at:null}]});
  });}finally{db.from=original;}
});
