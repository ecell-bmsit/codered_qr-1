// Builds one tracking record per person who received an item.
// A team shares one sleeping bag, so any teammate's return clears whoever took it.
const related=value=>Array.isArray(value)?value[0]:value;

function buildHolders(transactions,teamScoped=false){
  const people=new Map();
  const ordered=[...(transactions||[])].sort((a,b)=>String(a.timestamp).localeCompare(String(b.timestamp)));
  for(const item of ordered){
    const participant=related(item.participants);
    if(!participant)continue;
    const volunteer=related(item.volunteers)?.name||null;
    let record=people.get(item.user_id);
    if(item.action==='return'&&teamScoped&&participant.team_id&&!(record&&record.claims>record.returns)){
      record=[...people.values()].find(other=>other.participant.team_id===participant.team_id&&other.claims>other.returns)||record;
    }
    if(!record){
      record={participant,claims:0,returns:0,issuedAt:null,issuedBy:null,returnedAt:null,returnedBy:null,returnedByTeammate:null,lastActivity:item.timestamp,lastVolunteer:null,events:[]};
      people.set(item.user_id,record);
    }
    const teammate=record.participant.id!==participant.id?participant.name:null;
    record.events.unshift({id:item.id,action:item.action,timestamp:item.timestamp,volunteer});
    if(item.action==='claim'){record.claims+=1;record.issuedAt=item.timestamp;record.issuedBy=volunteer;}
    if(item.action==='return'){record.returns+=1;record.returnedAt=item.timestamp;record.returnedBy=volunteer;record.returnedByTeammate=teammate;}
    record.lastActivity=item.timestamp;
    record.lastVolunteer=volunteer;
  }
  return [...people.values()].map(record=>({...record,outstanding:Math.max(0,record.claims-record.returns)}))
    .sort((a,b)=>b.outstanding-a.outstanding||String(b.issuedAt||b.lastActivity).localeCompare(String(a.issuedAt||a.lastActivity)));
}
module.exports={buildHolders};
