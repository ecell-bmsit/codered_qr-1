const path = require('node:path');
const fs = require('node:fs');
const dotenv = require('dotenv');
for (const filename of ['.env.local', '.env']) {
  const candidate = path.resolve(__dirname, '..', filename);
  if (fs.existsSync(candidate)) { dotenv.config({ path:candidate }); break; }
}
function required(name) { const value=process.env[name]?.trim(); if (!value) throw new Error(`${name} is required`); return value; }
function json(name,fallback){const raw=process.env[name]?.trim();if(!raw)return fallback;try{return JSON.parse(raw);}catch{throw new Error(`${name} must contain valid JSON`);}}
// Shown on the VentureX event page unless VENTUREX_SCHEDULE_JSON replaces it.
const VENTUREX_SCHEDULE=[{label:'Event day',events:[
  {time:'9:30 AM',title:'Inauguration Ceremony'},
  {time:'10:30 AM – 12:30 PM',title:'Pitching Session 1'},
  {time:'12:30 PM – 1:30 PM',title:'Networking Lunch'},
  {time:'1:30 PM – 3:30 PM',title:'Pitching Session 2'},
]}];
module.exports = {
  nodeEnv:process.env.NODE_ENV || 'development',
  clientOrigins:(process.env.CLIENT_ORIGINS || 'http://localhost:5173').split(',').map(v=>v.trim()).filter(Boolean),
  supabaseUrl:required('SUPABASE_URL'), supabaseServiceRoleKey:required('SUPABASE_SERVICE_ROLE_KEY'), jwtSecret:required('JWT_SECRET'),
  nfcEncryptionKey:process.env.NFC_TOKEN_ENCRYPTION_KEY?.trim() || required('JWT_SECRET'),
  publicAppUrl:(process.env.PUBLIC_APP_URL || 'https://ecell-bmsit-events.vercel.app').replace(/\/$/,''),
  smtpHost:process.env.SMTP_HOST?.trim(), smtpPort:Number(process.env.SMTP_PORT||587),
  smtpUser:process.env.SMTP_USER?.trim(), smtpPass:process.env.SMTP_PASS,
  smtpFrom:process.env.SMTP_FROM?.trim(),
  githubRepositoryToken:process.env.GITHUB_REPOSITORY_TOKEN?.trim(),
  submissionsOpen:process.env.SUBMISSIONS_OPEN==='true',
  eventSchedule:json('EVENT_SCHEDULE_JSON',[]),
  venturexSchedule:json('VENTUREX_SCHEDULE_JSON',VENTUREX_SCHEDULE),
};
