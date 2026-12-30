const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SUPABASE_URL='https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY='test-service-role-key';
process.env.JWT_SECRET='test-jwt-secret-that-is-long-enough';
const jwt=require('jsonwebtoken');
const db=require('../src/db');
const {createApp}=require('../src/app');
async function request(fn){const server=createApp().listen(0);try{await fn(`http://127.0.0.1:${server.address().port}`);}finally{await new Promise(resolve=>server.close(resolve));}}
function stub(rows){
  const original=db.from;
  db.from=table=>{
    const filters=[];
    const q={select:()=>q,eq:(key,value)=>{filters.push([key,value]);return q;},ilike:(key,value)=>{filters.push([key,value]);return q;},maybeSingle:async()=>({data:(rows[table]||[]).find(row=>filters.every(([key,value])=>row[key]===value))||null,error:null})};
    return q;
  };
  return()=>{db.from=original;};
}
test('VentureX badge validation rejects other event IDs',async()=>request(async base=>{
  for(const code of ['CR26001','VX26000','VX26131','VX26999'])assert.equal((await fetch(`${base}/api/venturex/qr/${code}`)).status,400);
}));
test('unassigned VentureX badge reveals no participant',async()=>{
  const restore=stub({events:[{id:'vx',event_key:'venturex26'}],qr_badges:[{badge_number:'VX26001',event_id:'vx',tag_id:null}]});
  try{await request(async base=>assert.deepEqual(await (await fetch(`${base}/api/venturex/qr/VX26001`)).json(),{status:'unassigned',badgeId:'VX26001'}));}finally{restore();}
});
test('assigned VentureX badge requires login and rejects a CodeRed session',async()=>{
  const rows={events:[{id:'vx',event_key:'venturex26'}],qr_badges:[{badge_number:'VX26001',event_id:'vx',tag_id:'tag'}],participants:[{id:'cr-person',event_id:'cr'}]};
  const restore=stub(rows);
  try{await request(async base=>{
    assert.deepEqual(await (await fetch(`${base}/api/venturex/qr/VX26001`)).json(),{status:'login_required',badgeId:'VX26001'});
    const cookie=`token=${jwt.sign({role:'participant',userId:'cr-person'},process.env.JWT_SECRET)}`;
    assert.equal((await fetch(`${base}/api/venturex/qr/VX26001`,{headers:{cookie}})).status,403);
  });}finally{restore();}
});
test('VentureX OTP stays closed while event is preparing',async()=>{
  const restore=stub({events:[{id:'vx',event_key:'venturex26',status:'preparing'}]});
  try{await request(async base=>{
    const status=await fetch(`${base}/api/venturex/status`);
    assert.equal(status.status,200);
    assert.deepEqual(await status.json(),{eventKey:'venturex26',status:'preparing',registrationOpen:false});
    const response=await fetch(`${base}/api/venturex/auth/otp/generate`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'player@example.com'})});
    assert.equal(response.status,423);
  });}finally{restore();}
});
test('VentureX OTP does not create a participant when registration is open',async()=>{
  const restore=stub({events:[{id:'vx',event_key:'venturex26',status:'open'}],participants:[]});
  try{await request(async base=>{
    const response=await fetch(`${base}/api/venturex/auth/otp/generate`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'player@example.com'})});
    assert.equal(response.status,403);
    assert.deepEqual(await response.json(),{message:'This email is not registered for VentureX 26'});
  });}finally{restore();}
});
test('VentureX participant session cannot use CodeRed participant APIs',async()=>{
  const restore=stub({participants:[{id:'vx-person',event_id:'vx'}]});
  const cookie=`token=${jwt.sign({role:'participant',userId:'vx-person',eventId:'vx',eventKey:'venturex26'},process.env.JWT_SECRET)}`;
  try{await request(async base=>{
    assert.equal((await fetch(`${base}/api/participants/me`,{headers:{cookie}})).status,403);
    assert.equal((await fetch(`${base}/api/participants/repository`,{headers:{cookie}})).status,403);
  });}finally{restore();}
});
test('VentureX resource actions require staff authentication and a valid event badge',async()=>request(async base=>{
  assert.equal((await fetch(`${base}/api/venturex/resources`)).status,401);
  assert.equal((await fetch(`${base}/api/venturex/resources/invalid/action`,{method:'POST'})).status,401);
}));
test('VentureX wifi and challenges stay unavailable until the event exists',async()=>{
  const restore=stub({participants:[{id:'vx-person',event_id:'vx'}]});
  const cookie=`token=${jwt.sign({role:'participant',userId:'vx-person',eventId:'vx',eventKey:'venturex26'},process.env.JWT_SECRET)}`;
  try{await request(async base=>{
    assert.equal((await fetch(`${base}/api/venturex/wifi`,{headers:{cookie}})).status,503);
    assert.equal((await fetch(`${base}/api/venturex/challenges`,{headers:{cookie}})).status,503);
  });}finally{restore();}
});
test('VentureX friend request replies require a VentureX participant session',async()=>{
  const restore=stub({events:[{id:'vx',event_key:'venturex26'}],participants:[{id:'vx-person',event_id:'vx'}]});
  const codered=`token=${jwt.sign({role:'participant',userId:'cr-person'},process.env.JWT_SECRET)}`;
  try{await request(async base=>{
    assert.equal((await fetch(`${base}/api/venturex/network/requests/00000000-0000-4000-8000-000000000001/accept`,{method:'POST'})).status,401);
    assert.equal((await fetch(`${base}/api/venturex/network/requests/00000000-0000-4000-8000-000000000001/accept`,{method:'POST',headers:{cookie:codered}})).status,403);
  });}finally{restore();}
});
test('VentureX lost-badge revoke requires a VentureX administrator',async()=>request(async base=>{
  assert.equal((await fetch(`${base}/api/venturex/qr/VX26001/revoke`,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({status:'lost'})})).status,401);
}));
test('volunteer cards reject invalid IDs and never act as login credentials',async()=>request(async base=>{
  assert.equal((await fetch(`${base}/api/volunteer/qr/vol000`)).status,400);
  assert.equal((await fetch(`${base}/api/volunteer/qr/CR26001`)).status,400);
  assert.equal((await fetch(`${base}/api/volunteer/qr`)).status,401);
  assert.equal((await fetch(`${base}/api/volunteer/qr/vol001/unassign`,{method:'PATCH'})).status,401);
}));
test('volunteer card unassign requires administrator access',async()=>{
  const cookie=`token=${jwt.sign({role:'volunteer',userId:'vol-1',eventKey:'codered26'},process.env.JWT_SECRET)}`;
  await request(async base=>{
    const response=await fetch(`${base}/api/volunteer/qr/vol001/unassign`,{method:'PATCH',headers:{cookie}});
    assert.equal(response.status,403);
  });
});
test('VentureX admin cannot unassign a card held only by CodeRed staff',async()=>{
  const original=db.from;
  db.from=table=>{
    const filters=[];
    const q={select:()=>q,eq:(key,value)=>{filters.push([key,value]);return q;},maybeSingle:async()=>{
      if(table==='events')return {data:{id:'vx',event_key:'venturex26'},error:null};
      if(table==='volunteer_qr_cards')return {data:{staff_id:'vol-cr',staff_role:'volunteer'},error:null};
      if(table==='staff_event_access')return {data:filters.some(([key,value])=>key==='staff_id'&&value==='admin-vx')?{staff_id:'admin-vx'}:null,error:null};
      return {data:null,error:null};
    }};
    return q;
  };
  const cookie=`token=${jwt.sign({role:'admin',userId:'admin-vx',eventKey:'venturex26'},process.env.JWT_SECRET)}`;
  try{await request(async base=>{
    const response=await fetch(`${base}/api/volunteer/qr/vol001/unassign`,{method:'PATCH',headers:{cookie}});
    assert.equal(response.status,403);
    assert.deepEqual(await response.json(),{message:'Card holder is not assigned to your event'});
  });}finally{db.from=original;}
});
test('volunteer card assignment requires staff event access',async()=>{
  const original=db.from;
  db.from=table=>{
    const filters=[];
    const q={
      select:()=>q,
      eq:(key,value)=>{filters.push([key,value]);return q;},
      is:()=>q,
      limit:async()=>({data:[],error:null}),
      maybeSingle:async()=>{
        if(table==='events')return {data:filters.some(([key,value])=>key==='event_key'&&value==='codered26')?{id:'cr',event_key:'codered26'}:null,error:null};
        if(table==='staff_event_access')return {data:filters.some(([key,value])=>key==='staff_id'&&value==='admin-1')?{staff_id:'admin-1'}:null,error:null};
        if(table==='volunteers')return {data:{id:'vol-1'},error:null};
        return {data:null,error:null};
      }
    };
    return q;
  };
  const cookie=`token=${jwt.sign({role:'admin',userId:'admin-1',eventKey:'codered26'},process.env.JWT_SECRET)}`;
  try{await request(async base=>{
    const response=await fetch(`${base}/api/volunteer/qr/vol001/assignment`,{method:'PUT',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({staffId:'11111111-1111-4111-8111-111111111111',role:'volunteer'})});
    assert.equal(response.status,409);
    assert.deepEqual(await response.json(),{message:'Assign event access before issuing a volunteer card'});
  });}finally{db.from=original;}
});
test('VentureX administrator session can reach volunteer card APIs',async()=>{
  const original=db.from;
  db.from=table=>{
    const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:table==='events'?{id:'vx',event_key:'venturex26'}:table==='staff_event_access'?{staff_id:'admin-1'}:null,error:null}),order:async()=>({data:table==='volunteer_qr_cards'?[{card_code:'vol001',staff_id:null,staff_role:null,assigned_at:null}]:[],error:null})};
    return q;
  };
  const cookie=`token=${jwt.sign({role:'admin',userId:'admin-1',eventKey:'venturex26'},process.env.JWT_SECRET)}`;
  try{await request(async base=>{
    const response=await fetch(`${base}/api/volunteer/qr`,{headers:{cookie}});
    assert.equal(response.status,200);
    assert.equal((await response.json()).cards[0].card_code,'vol001');
  });}finally{db.from=original;}
});
test('VentureX participant session cannot use CodeRed repository or network APIs',async()=>{
  const restore=stub({participants:[{id:'vx-person',event_id:'vx'}]});
  const cookie=`token=${jwt.sign({role:'participant',userId:'vx-person',eventId:'vx',eventKey:'venturex26'},process.env.JWT_SECRET)}`;
  try{await request(async base=>{
    assert.equal((await fetch(`${base}/api/participants/repository`,{headers:{cookie}})).status,403);
    assert.equal((await fetch(`${base}/api/network/stats`,{headers:{cookie}})).status,403);
    assert.equal((await fetch(`${base}/api/games/snake/leaderboard`,{headers:{cookie}})).status,403);
  });}finally{restore();}
});
test('VentureX sessions are denied remaining CodeRed APIs and CodeRed sessions are denied VentureX venue APIs',async()=>{
  const restore=stub({events:[{id:'vx',event_key:'venturex26'}],participants:[{id:'vx-person',event_id:'vx'},{id:'cr-person',event_id:'cr'}]});
  const venturex=`token=${jwt.sign({role:'participant',userId:'vx-person',eventId:'vx',eventKey:'venturex26'},process.env.JWT_SECRET)}`;
  const codered=`token=${jwt.sign({role:'participant',userId:'cr-person'},process.env.JWT_SECRET)}`;
  try{await request(async base=>{
    for(const path of ['/api/operations/wifi','/api/winter','/api/nfc/my-tag','/api/admin/roster','/api/operations/resources'])assert.equal((await fetch(base+path,{headers:{cookie:venturex}})).status,403);
    assert.equal((await fetch(base+'/api/nfc/volunteer-action',{method:'POST',headers:{cookie:venturex,'content-type':'application/json'},body:'{}'})).status,403);
    for(const path of ['/api/venturex/wifi','/api/venturex/challenges','/api/venturex/pass','/api/venturex/event'])assert.equal((await fetch(base+path,{headers:{cookie:codered}})).status,403);
  });}finally{restore();}
});
test('VentureX participants cannot reach challenges or games',async()=>{
  const restore=stub({events:[{id:'vx',event_key:'venturex26',status:'open'}],participants:[{id:'vx-person',event_id:'vx'}]});
  const cookie=`token=${jwt.sign({role:'participant',userId:'vx-person',eventId:'vx',eventKey:'venturex26'},process.env.JWT_SECRET)}`;
  try{await request(async base=>{
    const event=await fetch(`${base}/api/venturex/event`,{headers:{cookie}});
    assert.equal(event.status,200);
    assert.deepEqual((await event.json()).schedule[0].events.map(item=>item.title),['Inauguration Ceremony','Pitching Session 1','Networking Lunch','Pitching Session 2']);
    assert.equal((await fetch(`${base}/api/venturex/challenges`,{headers:{cookie}})).status,403);
    assert.equal((await fetch(`${base}/api/venturex/challenges/submit`,{method:'POST',headers:{cookie}})).status,404);
    assert.equal((await fetch(`${base}/api/venturex/games/snake/leaderboard`,{headers:{cookie}})).status,404);
    assert.equal((await fetch(`${base}/api/venturex/games/snake/score`,{method:'POST',headers:{cookie}})).status,404);
  });}finally{restore();}
});
test('CodeRed staff session cannot use VentureX administration APIs',async()=>{
  const restore=stub({events:[{id:'vx',event_key:'venturex26'}]});
  const cookie=`token=${jwt.sign({role:'admin',userId:'admin-1',eventKey:'codered26'},process.env.JWT_SECRET)}`;
  try{await request(async base=>{
    assert.equal((await fetch(`${base}/api/venturex/admin/roster`,{headers:{cookie}})).status,403);
    assert.equal((await fetch(`${base}/api/venturex/staff/access`,{headers:{cookie}})).status,403);
  });}finally{restore();}
});
test('CodeRed staff list stays limited to CodeRed event access',async()=>{
  const original=db.from;
  db.from=table=>{
    const filters=[];
    const q={
      select:()=>q,
      eq:(key,value)=>{filters.push([key,value]);return q;},
      order:async()=>({data:table==='admins'?[{id:'admin-cr',name:'CodeRed Admin',email:'cr@example.com',created_at:'2026-01-02'},{id:'admin-vx',name:'VentureX Admin',email:'vx@example.com',created_at:'2026-01-01'}]:table==='volunteers'?[]:[],error:null}),
      maybeSingle:async()=>{
        if(table==='events')return {data:{id:'cr',event_key:'codered26',name:'CodeRed 26',status:'open'},error:null};
        if(table==='staff_event_access')return {data:filters.some(([key,value])=>key==='staff_id'&&value==='admin-1')?{staff_id:'admin-1'}:null,error:null};
        return {data:null,error:null};
      }
    };
    if(table==='staff_event_access'){
      q.eq=(key,value)=>{filters.push([key,value]);return q;};
      q.then=undefined;
      const accessQuery={
        select:()=>accessQuery,
        eq:()=>accessQuery,
        maybeSingle:async()=>({data:{staff_id:'admin-1'},error:null}),
        then:(resolve,reject)=>Promise.resolve({data:[{staff_id:'admin-cr',staff_role:'admin'}],error:null}).then(resolve,reject)
      };
      return accessQuery;
    }
    return q;
  };
  const cookie=`token=${jwt.sign({role:'admin',userId:'admin-1',eventKey:'codered26'},process.env.JWT_SECRET)}`;
  try{await request(async base=>{
    const response=await fetch(`${base}/api/admin/staff`,{headers:{cookie}});
    assert.equal(response.status,200);
    assert.deepEqual((await response.json()).staff.map(person=>person.id),['admin-cr']);
  });}finally{db.from=original;}
});

test('sessions without a VentureX event key cannot use VentureX APIs',async()=>{
  const restore=stub({events:[{id:'vx',event_key:'venturex26'}],participants:[{id:'vx-person',event_id:'vx'}]});
  const cookie=`token=${jwt.sign({role:'admin',userId:'admin-1'},process.env.JWT_SECRET)}`;
  try{await request(async base=>{
    assert.equal((await fetch(`${base}/api/venturex/admin/roster`,{headers:{cookie}})).status,403);
    assert.equal((await fetch(`${base}/api/venturex/wifi`,{headers:{cookie}})).status,403);
  });}finally{restore();}
});
test('CodeRed participant cannot read or write VentureX profile and help',async()=>{
  const restore=stub({events:[{id:'vx',event_key:'venturex26'}],participants:[{id:'cr-person',event_id:'cr'}]});
  const cookie=`token=${jwt.sign({role:'participant',userId:'cr-person'},process.env.JWT_SECRET)}`;
  try{await request(async base=>{
    for(const path of ['/api/venturex/me','/api/venturex/help','/api/venturex/announcements'])assert.equal((await fetch(base+path,{headers:{cookie}})).status,403);
    assert.equal((await fetch(base+'/api/venturex/help',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({description:'Please help me find my team'})})).status,403);
  });}finally{restore();}
});
test('staff login stays on the assigned event',async()=>{
  const password='Staff-Test-Password-1';
  const hash='$2b$04$R3yOAghpWULZSXmQp8syVORymlK4qn6R1bWMbPW9AjG.o.1YaZkeG';
  const restore=stub({
    volunteers:[{id:'vol-cr',name:'CodeRed Volunteer',email:'one-event@example.com',password:hash}],
    admins:[{id:'admin-both',name:'Two Event Admin',email:'two-event@example.com',password:hash}],
    events:[{id:'cr',event_key:'codered26'},{id:'vx',event_key:'venturex26'}],
    staff_event_access:[
      {staff_id:'vol-cr',staff_role:'volunteer',event_id:'cr'},
      {staff_id:'admin-both',staff_role:'admin',event_id:'cr'},
      {staff_id:'admin-both',staff_role:'admin',event_id:'vx'}
    ]
  });
  try{await request(async base=>{
    const post=(body)=>fetch(`${base}/api/auth/staff/login`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
    const denied=await post({email:'one-event@example.com',password,role:'volunteer',eventKey:'venturex26'});
    assert.equal(denied.status,403);
    const allowed=await post({email:'one-event@example.com',password,role:'volunteer',eventKey:'codered26'});
    assert.equal(allowed.status,200);
    assert.equal((await allowed.json()).user.eventKey,'codered26');
    const venturex=await post({email:'two-event@example.com',password,role:'admin',eventKey:'venturex26'});
    assert.equal(venturex.status,200);
    assert.equal((await venturex.json()).user.eventKey,'venturex26');
    const codered=await post({email:'two-event@example.com',password,role:'admin',eventKey:'codered26'});
    assert.equal(codered.status,200);
    assert.equal((await codered.json()).user.eventKey,'codered26');
  });}finally{restore();}
});
test('VentureX onboarding keeps the registered name and ignores a typed one',async()=>{
  const original=db.from;
  const person={id:'vx-person',event_id:'vx',name:'Asha Rao',email:'asha@example.com',participant_id:'VX-001'};
  const saved=[];
  db.from=table=>{
    let changes=null;
    const row=table==='events'?{id:'vx',event_key:'venturex26',status:'open'}:table==='participants'?person:null;
    const q={select:()=>q,eq:()=>q,ilike:()=>q,update:value=>{changes=value;saved.push(value);return q;},maybeSingle:async()=>({data:row&&{...row,...changes},error:null})};
    return q;
  };
  const cookie=`token=${jwt.sign({role:'participant',userId:'vx-person',eventKey:'venturex26'},process.env.JWT_SECRET)}`;
  const save=(base,body)=>fetch(`${base}/api/venturex/me`,{method:'PATCH',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(body)});
  try{await request(async base=>{
    const response=await save(base,{name:'Someone Else',bio:'Hello'});
    assert.equal(response.status,200);
    assert.equal((await response.json()).participant.name,'Asha Rao');
    assert.deepEqual(saved,[{bio:'Hello',username:'asha_rao',onboarding_completed:true}]);
    assert.equal((await save(base,{name:'Someone Else'})).status,400);
    assert.equal(saved.length,1);
  });}finally{db.from=original;}
});
