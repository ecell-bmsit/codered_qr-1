require('dotenv').config({path:'.env.local',override:true});
const {createClient}=require('@supabase/supabase-js');
const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
(async()=>{
  const card=await db.from('volunteer_qr_cards').select('card_code,staff_id,staff_role,assigned_at').eq('card_code','vol070').maybeSingle();
  if(card.error)throw card.error;
  const assigned=await db.from('volunteer_qr_cards').select('card_code,staff_id').not('staff_id','is',null);
  if(assigned.error)throw assigned.error;
  console.log(JSON.stringify({vol070:card.data,assigned:assigned.data},null,2));
})().catch(error=>{console.error(error.message||error);process.exit(1);});
