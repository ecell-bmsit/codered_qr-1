// Seeds approved Winter challenge proofs so 15 demo participants appear on the Winter leaderboard.
//   node scripts/seed_winter_leaderboard.js           add or refresh
//   node scripts/seed_winter_leaderboard.js --remove  delete the seeded proofs
const db=require('../src/db');
const MARK='SEED WINTER';
const TASKS=[1,2,3,4].map(n=>'c0260000-0000-4000-8000-00000000000'+n);
const POINTS=[50,100,75,75];
const bugHunt={id:TASKS[3],title:'Hunt a bug',description:'Find and fix a bug in your project. Share how to reproduce it, what you changed, and how you verified the fix.',points:75,category:'technical',proof_type:'text',requires_proof:true,is_active:false};
const names=['Aarav Menon','Diya Shetty','Kabir Rao','Meera Iyer','Rohan Kulkarni','Ananya Hegde','Vikram Nair','Sneha Patil','Arjun Bhat','Ishita Gowda','Nikhil Joshi','Tanvi Desai','Karthik Reddy','Pooja Kamath','Siddharth Pai'];
// Task indexes completed by each player. Index 0 is the strongest.
const cleared=[
  [0,1,2,3],[1,2,3],[0,1,2],[0,1,3],[0,2,3],
  [1,2],[1,3],[0,1],[2,3],[0,2],
  [1],[2],[3],[0],[0],
];
const people=names.map((name,i)=>{
  const n=String(i+1).padStart(2,'0');
  return {name,username:name.split(' ')[0].toLowerCase()+n,email:`seed.player${n}@codered.local`,participant_id:`SEED-GAME-P${n}`,qr_code:`SEED-GAME-P${n}`,team_id:`SEED-TEAM-${String(Math.floor(i/3)+1).padStart(2,'0')}`,track:'CR',is_email_verified:true,onboarding_completed:true};
});

async function staffId(){
  const admin=await db.from('admins').select('id').limit(1).maybeSingle();
  if(admin.error)throw admin.error;
  if(admin.data?.id)return admin.data.id;
  const volunteer=await db.from('volunteers').select('id').limit(1).maybeSingle();
  if(volunteer.error)throw volunteer.error;
  if(!volunteer.data?.id)throw new Error('Need an admin or volunteer to approve seeded proofs');
  return volunteer.data.id;
}

async function withOpenEvent(work){
  const current=await db.from('winter_event').select('*').eq('id',1).single();
  if(current.error)throw current.error;
  const original=current.data;
  const closed=!original.started_at||original.finalized_at||Date.parse(original.ends_at)<=Date.now();
  if(closed){
    const opened=await db.from('winter_event').update({
      started_at:original.started_at||new Date().toISOString(),
      ends_at:new Date(Date.now()+60*60*1000).toISOString(),
      finalized_at:null,
    }).eq('id',1);
    if(opened.error)throw opened.error;
  }
  try{return await work();}
  finally{
    if(closed){
      const restored=await db.from('winter_event').update({
        started_at:original.started_at,ends_at:original.ends_at,finalized_at:original.finalized_at,
      }).eq('id',1);
      if(restored.error)throw restored.error;
    }
  }
}

(async()=>{
  const seeded=await db.from('winter_submissions').delete().like('proof_text',MARK+'%').select('id');
  if(seeded.error)throw seeded.error;
  if(process.argv.includes('--remove'))return console.log(`Removed ${seeded.data.length} seeded Winter proofs`);

  const saved=await db.from('participants').upsert(people,{onConflict:'participant_id'}).select('id,participant_id');
  if(saved.error)throw saved.error;
  const ids=new Map(saved.data.map(p=>[p.participant_id,p.id]));
  const actor=await staffId();
  const task=await db.from('tasks').upsert(bugHunt,{onConflict:'id',ignoreDuplicates:true});
  if(task.error)throw task.error;

  const count=await withOpenEvent(async()=>{
    let approved=0;
    for(const [i,person] of people.entries()){
      for(const taskIndex of cleared[i]){
        const inserted=await db.from('winter_submissions').insert({
          user_id:ids.get(person.participant_id),
          task_id:TASKS[taskIndex],
          proof_text:`${MARK}: ${person.name} completed house ${taskIndex+1} for ${POINTS[taskIndex]} points.`,
        }).select('id').single();
        if(inserted.error)throw inserted.error;
        const review=await db.rpc('winter_action',{action:'approved',actor,submission:inserted.data.id,note:null});
        if(review.error)throw review.error;
        approved++;
      }
    }
    return approved;
  });
  console.log(`Seeded ${saved.data.length} participants and ${count} approved Winter proofs`);
})().catch(error=>{console.error('Seeding failed:',error.message);process.exit(1);});
