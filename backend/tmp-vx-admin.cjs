require('dotenv').config({path:'.env.local',override:true});
const {createClient}=require('@supabase/supabase-js');
const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
(async()=>{
  const admin=await db.from('admins').select('id,email').eq('email','demo.admin@codered.local').maybeSingle();
  if(admin.error)throw admin.error;
  const event=await db.from('events').select('id,event_key,status').eq('event_key','venturex26').maybeSingle();
  if(event.error)throw event.error;
  const access=await db.from('staff_event_access').select('staff_id,staff_role,event_id').eq('staff_id',admin.data.id).eq('staff_role','admin');
  if(access.error)throw access.error;
  const vx=(access.data||[]).some(row=>row.event_id===event.data.id);
  console.log(JSON.stringify({venturexStatus:event.data.status,demoAdminHasVenturex:vx,accessCount:(access.data||[]).length},null,2));
})().catch(error=>{console.error(error.message||error);process.exit(1);});
