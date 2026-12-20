const {createClient}=require('@supabase/supabase-js');
const config=require('./config');

function createServerClient(){
  return createClient(config.supabaseUrl,config.supabaseServiceRoleKey,{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
  });
}

module.exports=createServerClient();
// verifyOtp stores a session in memory even with persistence disabled.
// Keep user sign-ins off the shared service client, including on warm Vercel instances.
module.exports.createOtpAuth=()=>createServerClient().auth;
