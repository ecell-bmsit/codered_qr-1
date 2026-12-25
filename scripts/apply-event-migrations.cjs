#!/usr/bin/env node
'use strict';

const {spawnSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');

const LIVE_HOST='dofjtbyervsmghnuxryk.supabase.co';
const files=[
  '014_limit_qr_badges_to_250.sql',
  '015_rename_qr_badges_cr26.sql',
  '016_event_foundation.sql',
  '017_event_resource_action.sql',
  '018_event_communications.sql',
  '019_event_record_isolation.sql',
  '020_venturex_venue_and_challenges.sql',
  '021_sleeping_bag_reissue_after_return.sql',
  '022_volunteer_resource_logs.sql'
];

function refuseLive(target){
  if(!target)return;
  if(String(target).includes(LIVE_HOST)&&process.env.ALLOW_PRODUCTION_MIGRATIONS!=='yes'){
    console.error('Refusing to apply event migrations to the live database. Review the SQL files in the Supabase SQL editor on a staging project first.');
    process.exit(2);
  }
}

const databaseUrl=process.env.DATABASE_URL||'';
refuseLive(databaseUrl);
refuseLive(process.env.SUPABASE_URL);

const root=path.join(__dirname,'..','migrations');
if(!databaseUrl){
  console.log('Apply these files in order in the Supabase SQL editor:');
  for(const file of files)console.log(`- migrations/${file}`);
  process.exit(0);
}

for(const file of files){
  const sql=fs.readFileSync(path.join(root,file),'utf8');
  console.log(`Applying ${file}`);
  const result=spawnSync('psql',[databaseUrl,'-v','ON_ERROR_STOP=1'],{input:sql,encoding:'utf8'});
  if(result.status!==0){
    process.stderr.write(result.stdout||'');
    process.stderr.write(result.stderr||'');
    process.exit(result.status||1);
  }
  if(result.stdout)process.stdout.write(result.stdout);
}
console.log('Event migrations 014-021 applied.');
