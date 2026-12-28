#!/usr/bin/env node
const {randomUUID}=require('node:crypto');
const db=require('../src/db');
const {coderedEvent,venturexEvent}=require('../src/event');
const {TESTING_EMAILS,findCoderedParticipant}=require('../src/participantLogin');

const TESTERS=[
  {email:'ansukumar2111@gmail.com',name:'Ansu Kumar',participant_id:'TEST-ANSU'},
  {email:'24ug1bycs383@bmsit.in',name:'Testing Account 383',participant_id:'TEST-383'},
  {email:'vanshbaranwal2@gmail.com',name:'Vansh Baranwal',participant_id:'TEST-VANSH'},
  {email:'ecell@bmsit.in',name:'E-Cell BMSIT',participant_id:'TEST-ECELL'},
  {email:'architk760@gmail.com',name:'Archit K',participant_id:'TEST-ARCHIT'},
  {email:'architkumar2928@gmail.com',name:'Archit Kumar',participant_id:'TEST-ARCHIT-2'}
];

async function seedTester(eventId,tester){
  const existing=await findCoderedParticipant(tester.email,eventId);
  if(existing.error)throw existing.error;
  if(existing.data){
    const changes={};
    if(existing.data.name!==tester.name)changes.name=tester.name;
    if(!existing.data.qr_code)changes.qr_code=randomUUID();
    if(Object.keys(changes).length){
      const updated=await db.from('participants').update(changes).eq('id',existing.data.id).eq('event_id',eventId).select('id,email,participant_id,name').maybeSingle();
      if(updated.error)throw updated.error;
      return {action:'updated',participant:updated.data||existing.data};
    }
    return {action:'kept',participant:existing.data};
  }
  const inserted=await db.from('participants').insert({
    event_id:eventId,
    email:tester.email,
    name:tester.name,
    participant_id:tester.participant_id,
    qr_code:randomUUID(),
    team_id:'TESTING',
    track:'TEST',
    onboarding_completed:false
  }).select('id,email,participant_id,name').single();
  if(inserted.error)throw inserted.error;
  return {action:'inserted',participant:inserted.data};
}

async function main(){
  const missing=[...TESTING_EMAILS].filter(email=>!TESTERS.some(tester=>tester.email===email));
  if(missing.length)throw new Error(`Seed list is missing ${missing.join(', ')}`);
  const codered=await coderedEvent();
  if(!codered?.id)throw new Error('CodeRed event is not configured');
  const results=[];
  for(const tester of TESTERS)results.push({email:tester.email,...await seedTester(codered.id,tester)});
  const venturex=await venturexEvent();
  if(!venturex?.id)throw new Error('VentureX event is not configured');
  if(venturex.status==='open'){
    const closed=await db.from('events').update({status:'preparing'}).eq('id',venturex.id).select('event_key,status').maybeSingle();
    if(closed.error)throw closed.error;
    venturex.status=closed.data?.status||'preparing';
  }
  const roster=await db.from('participants').select('id',{count:'exact',head:true}).eq('event_id',codered.id).like('participant_id','CR-%');
  if(roster.error)throw roster.error;
  console.log(JSON.stringify({
    testers:results.map(row=>({email:row.email,action:row.action,participantId:row.participant.participant_id,name:row.participant.name})),
    coderedRoster:roster.count||0,
    venturex:{status:venturex.status,registrationOpen:venturex.status==='open'}
  },null,2));
}

main().catch(error=>{console.error(error.message||error);process.exit(1);});
