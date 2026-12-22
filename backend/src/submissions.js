const db=require('./db');
const config=require('./config');

async function getSubmissionsOpen(){
  const {data,error}=await db.from('event_settings').select('submissions_open').eq('id',1).maybeSingle();
  if(error){if(error.code==='42P01'||error.code==='PGRST205')return config.submissionsOpen;throw error;}
  return data?Boolean(data.submissions_open):config.submissionsOpen;
}
async function setSubmissionsOpen(open){
  const {error}=await db.from('event_settings').upsert({id:1,submissions_open:Boolean(open),updated_at:new Date().toISOString()});
  if(error)throw error;
  return Boolean(open);
}
function parseGithubRepository(value){try{const url=new URL(String(value||'').trim());if(url.protocol!=='https:'||!['github.com','www.github.com'].includes(url.hostname))return null;const parts=url.pathname.split('/').filter(Boolean);if(parts.length!==2)return null;return{owner:parts[0],repo:parts[1].replace(/\.git$/,'')};}catch{return null;}}
// Returns {ok:true,canonical,metadata} or {ok:false,status,message}.
async function checkRepository(value){
  const parsed=parseGithubRepository(value);
  if(!parsed)return{ok:false,status:400,message:'Enter a GitHub repository URL such as https://github.com/owner/repository'};
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),5000);
  let response;
  try{response=await fetch(`https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`,{headers:{'user-agent':'CodeRed-Portal','accept':'application/vnd.github+json'},signal:controller.signal});}
  catch(error){if(error.name==='AbortError')return{ok:false,status:503,message:'GitHub verification timed out. Try again'};throw error;}
  finally{clearTimeout(timeout);}
  if(response.status===404)return{ok:false,status:400,message:'Repository is private or does not exist. Only public repositories are accepted'};
  if(!response.ok)return{ok:false,status:503,message:'GitHub could not verify this repository. Try again shortly'};
  const metadata=await response.json();
  if(metadata.private)return{ok:false,status:400,message:'Only public repositories are accepted'};
  return{ok:true,canonical:metadata.html_url,metadata:{fullName:metadata.full_name,description:metadata.description||null,pushedAt:metadata.pushed_at,stars:metadata.stargazers_count,archived:Boolean(metadata.archived),defaultBranch:metadata.default_branch}};
}
module.exports={getSubmissionsOpen,setSubmissionsOpen,parseGithubRepository,checkRepository};
