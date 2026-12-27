const ROSTER_COLUMNS='roster_volunteer_id,roster_assigned_at';
const MISSING_ROSTER=new Set(['42703','42P01','PGRST200','PGRST204','PGRST205']);
const validCoderedBadge=value=>/^CR26(?:00[1-9]|0[1-9]\d|1\d{2}|2[0-4]\d|250)$/.test(value);

async function readVolunteerCards(columns,build,{includeHolder=true}={}){
  const holderColumn=includeHolder?',holder:roster_volunteer_id(volunteer_id,name)':'';
  const result=await build(`${columns},${ROSTER_COLUMNS}${holderColumn}`);
  return MISSING_ROSTER.has(result.error?.code)?build(columns):result;
}

function rosterCardHolder(card){
  return Array.isArray(card?.holder)?card.holder[0]:card?.holder;
}

function sharedVolunteerIdentity(code,holder){
  return {cardId:code,assigned:true,name:holder.name,role:'volunteer',volunteerId:holder.volunteer_id};
}

module.exports={readVolunteerCards,rosterCardHolder,sharedVolunteerIdentity,validCoderedBadge,MISSING_ROSTER};
