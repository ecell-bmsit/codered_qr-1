const test=require('node:test');
const assert=require('node:assert/strict');
const {buildHolders}=require('../src/holders');
const people={ada:{id:'ada',name:'Ada',team_id:'Nova'},ben:{id:'ben',name:'Ben',team_id:'Nova'},cy:{id:'cy',name:'Cy',team_id:'Vortex'},solo:{id:'solo',name:'Solo',team_id:null}};
let n=0;
const row=(who,action,minute)=>({id:`t${++n}`,user_id:who,action,timestamp:`2026-12-27T10:${String(minute).padStart(2,'0')}:00Z`,participants:people[who],volunteers:{name:'Vol'}});
const out=list=>Object.fromEntries(list.map(item=>[item.participant.id,item.outstanding]));

test('a teammate returning the bag clears the person who took it',()=>{
  // Newest first, as the route reads them.
  const list=buildHolders([row('ben','return',5),row('ada','claim',1)],true);
  assert.deepEqual(out(list),{ada:0});
  assert.equal(list[0].returnedByTeammate,'Ben');
  assert.equal(list[0].events[0].action,'return');
});

test('a bag taken again after a return shows only the new holder as out',()=>{
  assert.deepEqual(out(buildHolders([row('ada','claim',1),row('ben','return',5),row('ben','claim',9)],true)),{ada:0,ben:1});
});

test('a return never clears another team',()=>{
  assert.deepEqual(out(buildHolders([row('ada','claim',1),row('cy','claim',2),row('ben','return',5)],true)),{ada:0,cy:1});
});

test('returning your own bag names no teammate',()=>{
  const list=buildHolders([row('solo','claim',1),row('solo','return',2)],true);
  assert.deepEqual(out(list),{solo:0});
  assert.equal(list[0].returnedByTeammate,null);
});

test('food stays tracked per person',()=>{
  assert.deepEqual(out(buildHolders([row('ada','claim',1),row('ben','claim',2)],false)),{ada:1,ben:1});
});
