const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SUPABASE_URL='https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY='test-service-role-key';
process.env.JWT_SECRET='test-jwt-secret-that-is-long-enough';
const jwt=require('jsonwebtoken');
const db=require('../src/db');
const {createApp}=require('../src/app');
const {encryptToken}=require('../src/nfc');
async function request(fn){const server=createApp().listen(0);try{await fn(`http://127.0.0.1:${server.address().port}`);}finally{await new Promise(resolve=>server.close(resolve));}}
function stub(rows){const original=db.from;db.from=table=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:rows[table]||null,error:null})};return q;};return()=>{db.from=original;};}
test('numbered QR rejects invalid and out-of-range numbers',async()=>request(async base=>{
  for(const number of ['000','256','1','abc'])assert.equal((await fetch(`${base}/api/qr/${number}`)).status,400);
}));
test('unassigned badges expose no participant identity',async()=>{
  const restore=stub({qr_badges:{badge_number:'001',tag_id:null}});
  try{await request(async base=>assert.deepEqual(await (await fetch(`${base}/api/qr/001`)).json(),{status:'unassigned'}));}finally{restore();}
});
test('assigned badges require login before returning a destination',async()=>{
  const restore=stub({qr_badges:{badge_number:'001',tag_id:'tag'}});
  try{await request(async base=>assert.deepEqual(await (await fetch(`${base}/api/qr/001`)).json(),{status:'login_required'}));}finally{restore();}
});
test('volunteer QR scans resolve to the existing resource desk; revoked badges are blocked',async()=>{
  const token='a'.repeat(32);
  const tag={status:'active',public_token_ciphertext:encryptToken(token)};
  const restore=stub({qr_badges:{badge_number:'255',tag_id:'tag'},participant_tags:tag});
  const headers={cookie:`token=${jwt.sign({role:'volunteer',userId:'staff'},process.env.JWT_SECRET)}`};
  try{await request(async base=>{
    assert.deepEqual(await (await fetch(`${base}/api/qr/255`,{headers})).json(),{status:'assigned',path:`/volunteer/nfc/${token}`});
    tag.status='lost';assert.equal((await fetch(`${base}/api/qr/255`,{headers})).status,410);
  });}finally{restore();}
});
test('assignment requires administrator access',async()=>request(async base=>{
  assert.equal((await fetch(`${base}/api/qr/001/assignment`,{method:'PUT'})).status,401);
  const cookie=`token=${jwt.sign({role:'volunteer',userId:'staff'},process.env.JWT_SECRET)}`;
  assert.equal((await fetch(`${base}/api/qr/001/assignment`,{method:'PUT',headers:{cookie}})).status,403);
}));
