require('dotenv').config({path:'.env.local',override:true});
const {createClient}=require('@supabase/supabase-js');
const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});

(async()=>{
  const badge=await db.from('qr_badges').select('badge_number,tag_id,assigned_at,assigned_by').eq('badge_number','CR26111').maybeSingle();
  if(badge.error)throw badge.error;
  const cards=await db.from('volunteer_qr_cards').select('card_code,staff_id');
  if(cards.error)throw cards.error;
  const assignedCards=(cards.data||[]).filter(row=>row.staff_id).length;
  const demoAdmin=await db.from('admins').select('id,email').eq('email',process.env.DEMO_ADMIN_EMAIL||'').maybeSingle();
  if(demoAdmin.error)throw demoAdmin.error;
  const demoVolunteer=await db.from('volunteers').select('id,email').eq('email',process.env.DEMO_VOLUNTEER_EMAIL||'').maybeSingle();
  if(demoVolunteer.error)throw demoVolunteer.error;
  const admins=await db.from('admins').select('id,email');
  if(admins.error)throw admins.error;
  console.log(JSON.stringify({
    cr26111:badge.data,
    volunteerCards:(cards.data||[]).length,
    assignedCards,
    demoAdmin:Boolean(demoAdmin.data),
    demoVolunteer:Boolean(demoVolunteer.data),
    adminEmails:(admins.data||[]).map(row=>row.email)
  },null,2));
})().catch(error=>{console.error(error.message||error);process.exit(1);});
