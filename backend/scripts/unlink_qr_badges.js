// Frees every linked CodeRed QR badge so participants can scan their own during onboarding.
// Participants, claim history and VentureX badges are not touched.
// Dry run: node scripts/unlink_qr_badges.js
// Apply:   node scripts/unlink_qr_badges.js --confirm
// Undo:    node scripts/unlink_qr_badges.js --restore <backup file>
const fs=require('node:fs');
const path=require('node:path');
const db=require('../src/db');
const read=result=>{if(result.error)throw result.error;return result.data;};

async function linkedBadges(eventId){
  return read(await db.from('qr_badges').select('badge_number,tag_id,assigned_at,assigned_by').eq('event_id',eventId).like('badge_number','CR26%').not('tag_id','is',null).order('badge_number').limit(1000));
}
async function restore(eventId,file){
  let restored=0;const skipped=[];
  for(const row of JSON.parse(fs.readFileSync(file,'utf8')).badges){
    const result=await db.from('qr_badges').update({tag_id:row.tag_id,assigned_at:row.assigned_at,assigned_by:row.assigned_by}).eq('event_id',eventId).eq('badge_number',row.badge_number).is('tag_id',null).select('badge_number');
    if(result.error?.code==='23505'||(!result.error&&!result.data.length)){skipped.push(row.badge_number);continue;}
    read(result);restored++;
  }
  console.log(`Restored ${restored}. Skipped ${skipped.length} already in use${skipped.length?`: ${skipped.join(', ')}`:''}.`);
}
async function main(){
  const args=process.argv.slice(2);
  const event=read(await db.from('events').select('id').eq('event_key','codered26').single());
  if(args[0]==='--restore'){
    if(!args[1])throw new Error('Give the backup file to restore');
    return restore(event.id,args[1]);
  }
  const badges=await linkedBadges(event.id);
  console.log(`${badges.length} CodeRed badges are linked.`);
  if(!args.includes('--confirm')){console.log('Dry run: nothing changed. Add --confirm to unlink them.');return;}
  if(!badges.length)return;
  const folder=path.join(__dirname,'..','backups');
  fs.mkdirSync(folder,{recursive:true});
  const file=path.join(folder,`qr-links-${new Date().toISOString().replace(/[:.]/g,'-')}.json`);
  fs.writeFileSync(file,JSON.stringify({event:'codered26',badges},null,2),{flag:'wx'});
  console.log(`Backup: ${file}`);
  // Only the links in the backup are cleared, so one made while this runs is kept.
  let unlinked=0;
  for(let i=0;i<badges.length;i+=50)unlinked+=read(await db.from('qr_badges').update({tag_id:null,assigned_at:null,assigned_by:null}).eq('event_id',event.id).in('tag_id',badges.slice(i,i+50).map(row=>row.tag_id)).select('badge_number')).length;
  console.log(`Unlinked ${unlinked}. Still linked: ${(await linkedBadges(event.id)).length}.`);
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
