// Seeds 15 demo participants with scores in every Gaming Corner game.
//   node scripts/seed_game_leaderboard.js           add or refresh
//   node scripts/seed_game_leaderboard.js --remove  delete them (scores cascade)
const db=require('../src/db');
const names=['Aarav Menon','Diya Shetty','Kabir Rao','Meera Iyer','Rohan Kulkarni','Ananya Hegde','Vikram Nair','Sneha Patil','Arjun Bhat','Ishita Gowda','Nikhil Joshi','Tanvi Desai','Karthik Reddy','Pooja Kamath','Siddharth Pai'];
// Index 0 is the strongest player. Memory counts turns, so lower is better.
const score={
  snake:i=>42-i*2-i%3,
  pong:i=>Math.max(0,5-Math.floor(i/3)),
  bricks:i=>32-i*2,
  dodge:i=>96-i*5-i%2,
  memory:i=>9+i+i%2,
};
const people=names.map((name,i)=>{
  const n=String(i+1).padStart(2,'0');
  return {name,username:name.split(' ')[0].toLowerCase()+n,email:`seed.player${n}@codered.local`,participant_id:`SEED-GAME-P${n}`,qr_code:`SEED-GAME-P${n}`,team_id:`SEED-TEAM-${String(Math.floor(i/3)+1).padStart(2,'0')}`,track:'CR',is_email_verified:true,onboarding_completed:true};
});
(async()=>{
  if(process.argv.includes('--remove')){
    const gone=await db.from('participants').delete().like('participant_id','SEED-GAME-P%').select('id');
    if(gone.error)throw gone.error;
    return console.log(`Removed ${gone.data.length} seeded participants`);
  }
  const saved=await db.from('participants').upsert(people,{onConflict:'participant_id'}).select('id,participant_id');
  if(saved.error)throw saved.error;
  const order=new Map(people.map((p,i)=>[p.participant_id,i]));
  const rows=saved.data.flatMap(p=>Object.keys(score).map(game_id=>({participant_id:p.id,game_id,score:score[game_id](order.get(p.participant_id))})));
  const scores=await db.from('game_scores').upsert(rows,{onConflict:'participant_id,game_id'});
  if(scores.error)throw scores.error;
  console.log(`Seeded ${saved.data.length} participants and ${rows.length} scores`);
})().catch(error=>{console.error('Seeding failed:',error.message);process.exit(1);});
