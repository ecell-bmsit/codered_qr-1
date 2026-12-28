const db=require('./db');

const TESTING_EMAILS=new Set([
  'ansukumar2111@gmail.com',
  '24ug1bycs383@bmsit.in',
  'vanshbaranwal2@gmail.com',
  'ecell@bmsit.in',
  'architk760@gmail.com',
  'architkumar2928@gmail.com',
  '25ug1bycs0016@bmsit.in'
]);
const ROSTER_ID=/^CR-\d+$/;
const closedLoginMessage='This email is not registered for CodeRed 26';

function emailOf(value){
  return String(value||'').trim().toLowerCase();
}
function exactIlike(value){
  return String(value).replace(/\\/g,'\\\\').replace(/%/g,'\\%').replace(/_/g,'\\_');
}
function isTestingEmail(email){
  return TESTING_EMAILS.has(emailOf(email));
}
function isRosterParticipantId(participantId){
  return ROSTER_ID.test(String(participantId||''));
}
function isAllowedCoderedParticipant(participant){
  if(!participant)return false;
  return isRosterParticipantId(participant.participant_id)||isTestingEmail(participant.email);
}

async function findCoderedParticipant(email,eventId){
  const normalized=emailOf(email);
  let query=db.from('participants').select('*').eq('email',normalized);
  if(eventId)query=query.eq('event_id',eventId);
  const exact=await query.maybeSingle();
  if(exact.error||exact.data)return exact;
  let fallback=db.from('participants').select('*').ilike('email',exactIlike(normalized));
  if(eventId)fallback=fallback.eq('event_id',eventId);
  return fallback.maybeSingle();
}

async function findAllowedCoderedParticipant(email){
  const {coderedEvent}=require('./event');
  const event=await coderedEvent();
  const found=await findCoderedParticipant(email,event?.id||null);
  if(found.error)throw found.error;
  if(!isAllowedCoderedParticipant(found.data))return {data:null,error:null,event};
  if(event?.id&&found.data.event_id&&found.data.event_id!==event.id)return {data:null,error:null,event};
  return {data:found.data,error:null,event};
}

module.exports={
  TESTING_EMAILS,
  closedLoginMessage,
  emailOf,
  isTestingEmail,
  isRosterParticipantId,
  isAllowedCoderedParticipant,
  findCoderedParticipant,
  findAllowedCoderedParticipant
};
