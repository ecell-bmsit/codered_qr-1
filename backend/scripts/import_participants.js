#!/usr/bin/env node
// Imports the participant sheet (CSV export of the Google Sheet).
//
//   node scripts/import_participants.js <sheet.csv>                     dry run (default)
//   node scripts/import_participants.js <sheet.csv> --apply             insert/update by email
//   node scripts/import_participants.js <sheet.csv> --apply --wipe-existing
//        first import: back up, delete CodeRed participants and their data, then insert
//   node scripts/import_participants.js <sheet.csv> --apply --prune     also remove people not in the sheet
//
// Options: --expected-teams=60
const fs=require('node:fs');
const path=require('node:path');
const readline=require('node:readline/promises');
const db=require('../src/db');
const {readSheet,validate,plan}=require('../src/participantImport');
const {coderedEvent}=require('../src/event');

const BACKUP_TABLES=['participants','participant_tags','participant_connections','profile_scans','nfc_events','transactions','help_requests','submissions','winter_submissions','resources'];

function parseArgs(argv){
  const flags=new Set(argv.filter(a=>a.startsWith('--')&&!a.includes('=')));
  const options=Object.fromEntries(argv.filter(a=>a.startsWith('--')&&a.includes('=')).map(a=>a.slice(2).split('=')));
  const file=argv.find(a=>!a.startsWith('--'));
  return {file,apply:flags.has('--apply'),wipe:flags.has('--wipe-existing'),prune:flags.has('--prune'),expectedTeams:Number(options['expected-teams']||60)};
}

async function fetchAll(table,columns='*',eventId=null){
  const rows=[];
  for(let from=0;;from+=1000){
    let query=db.from(table).select(columns).range(from,from+999);
    if(eventId)query=query.eq('event_id',eventId);
    const {data,error}=await query;
    if(error){
      if(eventId&&error.code==='42703')return fetchAll(table,columns,null);
      if(error.code==='42P01'||/does not exist|schema cache/i.test(error.message))return null;
      throw error;
    }
    rows.push(...data);
    if(data.length<1000)return rows;
  }
}

async function backup(){
  const dir=path.resolve(__dirname,'..','backups');
  fs.mkdirSync(dir,{recursive:true});
  const file=path.join(dir,`participants-${new Date().toISOString().replace(/[:.]/g,'-')}.json`);
  const snapshot={};
  for(const table of BACKUP_TABLES)snapshot[table]=await fetchAll(table);
  fs.writeFileSync(file,JSON.stringify(snapshot,null,1));
  return file;
}

async function confirm(phrase){
  const rl=readline.createInterface({input:process.stdin,output:process.stdout});
  try{return (await rl.question(`Type "${phrase}" to continue: `)).trim()===phrase;}finally{rl.close();}
}

async function emailsStillRegistered(emails){
  const remaining=new Set();
  for(const email of emails){
    const {data,error}=await db.from('participants').select('id').ilike('email',email).limit(1);
    if(error)throw error;
    if(data?.length)remaining.add(email);
  }
  return remaining;
}

async function deleteAuthUsers(emails){
  if(!emails.size)return 0;
  const keep=await emailsStillRegistered(emails);
  const removable=new Set([...emails].filter(email=>!keep.has(email)));
  if(!removable.size)return 0;
  let deleted=0;
  for(let page=1;;page++){
    const {data,error}=await db.auth.admin.listUsers({page,perPage:1000});
    if(error)throw error;
    for(const user of data.users){
      if(user.email&&removable.has(user.email.toLowerCase())){
        const result=await db.auth.admin.deleteUser(user.id);
        if(result.error)throw result.error;
        deleted++;
      }
    }
    if(data.users.length<1000)return deleted;
  }
}

function printPlan(result,{wipe,prune}){
  console.log(`\nInsert: ${result.inserts.length}  Update: ${result.updates.length}  Unchanged: ${result.unchanged.length}  Not in sheet: ${result.missing.length}`);
  for(const row of result.inserts)console.log(`  + ${row.participant_id}  ${row.name} <${row.email}>  ${row.team_id} (${row.team_role})`);
  for(const row of result.updates)console.log(`  ~ ${row.participant_id}  ${row.email}: ${Object.entries(row.changes).map(([k,v])=>`${k}=${JSON.stringify(v)}`).join(', ')}`);
  if(result.missing.length&&!wipe){
    console.log(prune?'\nWill be removed (--prune):':'\nIn the database but not in the sheet (left untouched; use --prune to remove):');
    for(const p of result.missing)console.log(`  - ${p.participant_id}  ${p.name} <${p.email}>`);
  }
}

async function main(){
  const args=parseArgs(process.argv.slice(2));
  if(!args.file){console.error('Usage: node scripts/import_participants.js <sheet.csv> [--apply] [--wipe-existing] [--prune] [--expected-teams=60]');process.exit(1);}
  const {rows,errors:readErrors}=readSheet(fs.readFileSync(args.file,'utf8'));
  if(readErrors.length){readErrors.forEach(e=>console.error(`ERROR ${e}`));process.exit(1);}
  const {errors,warnings,teamCount}=validate(rows,{expectedTeams:args.expectedTeams});
  console.log(`Sheet: ${rows.length} members in ${teamCount} teams`);
  warnings.forEach(w=>console.warn(`WARNING ${w}`));
  if(errors.length){errors.forEach(e=>console.error(`ERROR ${e}`));console.error(`\n${errors.length} error(s). Fix the sheet and run again.`);process.exit(1);}

  const event=await coderedEvent();
  const existing=await fetchAll('participants','id,name,email,participant_id,team_id,track,team_role,mobile,gender,location,college,event_id',event?.id||null);
  if(args.wipe)console.log(`\n--wipe-existing: all ${existing.length} current CodeRed participants and their tags, connections, transactions, help requests and submissions will be deleted. VentureX participants and staff accounts are kept.`);
  const result=plan(rows,args.wipe?[]:existing);
  printPlan(result,args);

  if(!args.apply){console.log('\nDry run only. Re-run with --apply to write these changes.');return;}

  const removing=args.wipe?existing:args.prune?result.missing:[];
  if(removing.length||args.wipe){
    if(!(await confirm(`DELETE ${removing.length} PARTICIPANTS`))){console.log('Cancelled. Nothing was changed.');return;}
    console.log(`Backup written to ${await backup()}`);
    const {data,error}=await db.rpc('remove_participants',{p_ids:removing.map(p=>p.id),p_all:false});
    if(error)throw error;
    console.log(`Removed ${data.removed} participants; resource counts recalculated.`);
    console.log(`Deleted ${await deleteAuthUsers(new Set(removing.map(p=>String(p.email).toLowerCase())))} login accounts for removed emails.`);
  }

  for(const row of result.updates){
    let update=db.from('participants').update(row.changes).eq('id',row.id);
    if(event?.id)update=update.eq('event_id',event.id);
    const {error}=await update;
    if(error)throw error;
  }
  const inserts=result.inserts.map(row=>event?.id?{...row,event_id:event.id}:row);
  for(let i=0;i<inserts.length;i+=100){
    const {error}=await db.from('participants').insert(inserts.slice(i,i+100));
    if(error)throw error;
  }
  console.log(`\nDone: ${result.inserts.length} inserted, ${result.updates.length} updated.`);
}

main().catch(error=>{console.error(error.message||error);process.exit(1);});
