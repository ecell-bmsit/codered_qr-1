// Seeds demo Radio announcements and help-desk requests.
//   node scripts/seed_radio_help.js           add or refresh
//   node scripts/seed_radio_help.js --remove  delete the seeded rows
const db=require('../src/db');

const ANNOUNCEMENT_IDS=[1,2,3,4,5,6].map(n=>'c0261000-0000-4000-8000-00000000000'+n);
const HELP_IDS=[1,2,3,4,5,6].map(n=>'c0262000-0000-4000-8000-00000000000'+n);
const hoursAgo=hours=>new Date(Date.now()-hours*60*60*1000).toISOString();

const announcements=[
  {id:ANNOUNCEMENT_IDS[0],title:'Dinner is served in Hall A',message:'Collect your meal with your NFC badge before 9 pm. Vegetarian and vegan trays are on the left counter.',priority:'high',audience:'all',created_at:hoursAgo(0.2)},
  {id:ANNOUNCEMENT_IDS[1],title:'Winter challenges are live',message:'Open Winter Village from home and submit proof for each challenge. Rankings stay open until the event clock ends.',priority:'medium',audience:'participants',created_at:hoursAgo(0.7)},
  {id:ANNOUNCEMENT_IDS[2],title:'Help desk evening shift',message:'Volunteers on the evening desk: keep pending requests moving and mark resolved items as soon as the participant is helped.',priority:'high',audience:'volunteers',created_at:hoursAgo(1.4)},
  {id:ANNOUNCEMENT_IDS[3],title:'Gaming Corner is open',message:'Arcade games are up between sessions. Scores count on the Gaming Corner board.',priority:'low',audience:'all',created_at:hoursAgo(2.5)},
  {id:ANNOUNCEMENT_IDS[4],title:'Wi-Fi and badge scans',message:'Connect to the event Wi-Fi from the menu. If your badge does not scan, come to the badge desk with your participant ID.',priority:'medium',audience:'all',created_at:hoursAgo(4)},
  {id:ANNOUNCEMENT_IDS[5],title:'Quiet hours after midnight',message:'Keep voices down in the halls after midnight so teams can keep building. Use the chill room for louder conversations.',priority:'low',audience:'participants',created_at:hoursAgo(8)},
];

const helpDrafts=[
  {id:HELP_IDS[0],participant_id:'SEED-GAME-P01',description:'The projector in Hall B keeps disconnecting during our demo run.',category:'technical',priority:'urgent',status:'pending',hours:0.3},
  {id:HELP_IDS[1],participant_id:'SEED-GAME-P02',description:'Our team missed dinner service. Can we still collect meals from Hall A?',category:'food',priority:'high',status:'pending',hours:0.8},
  {id:HELP_IDS[2],participant_id:'SEED-GAME-P03',description:'Sleeping bag for our team has not been issued yet at the resource desk.',category:'accommodation',priority:'medium',status:'pending',hours:1.6},
  {id:HELP_IDS[3],participant_id:'SEED-GAME-P04',description:'A teammate needs the first-aid kit. We are seated near the stage in Hall A.',category:'medical',priority:'high',status:'pending',hours:2.1},
  {id:HELP_IDS[4],participant_id:'SEED-GAME-P05',description:'Cannot submit the project repository link from the event menu.',category:'technical',priority:'medium',status:'pending',hours:3.4},
  {id:HELP_IDS[5],participant_id:'SEED-GAME-P06',description:'Where can we pick up a printed campus map for the seating halls?',category:'general',priority:'low',status:'resolved',hours:6},
];

async function removeSeeded(){
  const help=await db.from('help_requests').delete().in('id',HELP_IDS).select('id');
  if(help.error)throw help.error;
  const radio=await db.from('announcements').delete().in('id',ANNOUNCEMENT_IDS).select('id');
  if(radio.error)throw radio.error;
  return {help:help.data.length,announcements:radio.data.length};
}

(async()=>{
  if(process.argv.includes('--remove')){
    const gone=await removeSeeded();
    return console.log(`Removed ${gone.announcements} announcements and ${gone.help} help requests`);
  }

  const ids=helpDrafts.map(item=>item.participant_id);
  const people=await db.from('participants').select('id,participant_id').in('participant_id',ids);
  if(people.error)throw people.error;
  const byCode=new Map((people.data||[]).map(row=>[row.participant_id,row.id]));
  const missing=ids.filter(code=>!byCode.has(code));
  if(missing.length)throw new Error(`Seed the game leaderboard first. Missing participants: ${missing.join(', ')}`);

  const helpRows=helpDrafts.map(item=>{
    const created_at=hoursAgo(item.hours);
    const row={id:item.id,user_id:byCode.get(item.participant_id),description:item.description,category:item.category,priority:item.priority,status:item.status,created_at,updated_at:created_at,resolved_by:null,resolved_at:null};
    if(item.status==='resolved'){
      // resolved_by still references the legacy users table, which is empty.
      row.resolved_at=hoursAgo(item.hours-0.4);
      row.updated_at=row.resolved_at;
    }
    return row;
  });

  const radio=await db.from('announcements').upsert(announcements,{onConflict:'id'});
  if(radio.error)throw radio.error;
  const help=await db.from('help_requests').upsert(helpRows,{onConflict:'id'});
  if(help.error)throw help.error;
  console.log(`Seeded ${announcements.length} announcements and ${helpRows.length} help requests`);
})().catch(error=>{console.error('Seeding failed:',error.message);process.exit(1);});
