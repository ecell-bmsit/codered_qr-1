// Run with VOLUNTEER_EMAIL and VOLUNTEER_PASSWORD set in the environment.
// One database account can issue independent sessions to multiple devices.
const bcrypt=require('../backend/node_modules/bcryptjs');
const db=require('../backend/src/db');

async function main(){
  const email=String(process.env.VOLUNTEER_EMAIL||'').trim().toLowerCase();
  const password=String(process.env.VOLUNTEER_PASSWORD||'');
  if(!/^\S+@\S+\.\S+$/.test(email)||password.length<10)throw new Error('Set VOLUNTEER_EMAIL and VOLUNTEER_PASSWORD (at least 10 characters)');
  const existing=await db.from('volunteers').select('id').eq('email',email).maybeSingle();
  if(existing.error)throw existing.error;
  if(existing.data)throw new Error('Volunteer email already exists; choose a new email');
  const result=await db.from('volunteers').insert({name:'Shared Volunteer',email,password:await bcrypt.hash(password,12),qr_code:require('node:crypto').randomUUID()}).select('id').single();
  if(result.error)throw result.error;
  console.log(`Created shared volunteer account: ${email}`);
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
