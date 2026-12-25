const db=require('./db');
const config=require('./config');

const missingSettingsTable=error=>['42P01','PGRST205'].includes(error?.code);
const settingsUnavailable='The submission window cannot be changed until the submission-window migration is applied in Supabase.';

async function getSubmissionSettings(){
  const {data,error}=await db.from('event_settings').select('submissions_open').eq('id',1).maybeSingle();
  if(missingSettingsTable(error))return {submissionsOpen:config.submissionsOpen,canEdit:false,message:settingsUnavailable};
  if(error)throw error;
  return {submissionsOpen:data?.submissions_open??config.submissionsOpen,canEdit:true};
}
async function getSubmissionsOpen(){
  return (await getSubmissionSettings()).submissionsOpen;
}
async function setSubmissionsOpen(open){
  const {error}=await db.from('event_settings').upsert({id:1,submissions_open:open,updated_at:new Date().toISOString()});
  if(missingSettingsTable(error))throw Object.assign(new Error(settingsUnavailable),{code:'SUBMISSION_SETTINGS_MISSING'});
  if(error)throw error;
  return open;
}
const missingRepoColumn=error=>['42703','PGRST204'].includes(error?.code);
const reservedGithubPaths=new Set(['about','apps','collections','events','explore','features','issues','marketplace','orgs','pricing','pulls','search','settings','sponsors','topics','trending','users']);

function parseGithubRepository(value){
  try{
    const url=new URL(String(value||'').trim());
    if(url.protocol!=='https:'||!['github.com','www.github.com'].includes(url.hostname)||url.username||url.password||url.port)return null;
    const match=url.pathname.match(/^\/([a-z0-9][a-z0-9-]*)\/([a-z0-9_.-]+)\/?$/i);
    if(!match||reservedGithubPaths.has(match[1].toLowerCase()))return null;
    const repo=match[2].replace(/\.git$/i,'');
    if(!repo||repo==='.'||repo==='..')return null;
    return {owner:match[1],repo};
  }catch{return null;}
}

function repositoryLink(row){
  const parsed=parseGithubRepository(row?.github_link||row?.github_profile);
  return parsed?`https://github.com/${parsed.owner}/${parsed.repo}`.toLowerCase():null;
}

async function selectRepositoryRows(columns,build){
  const result=await build(`${columns},github_link`);
  return missingRepoColumn(result.error)?build(`${columns},github_profile`):result;
}

let githubLimitedUntil=0;

function rateLimitResult(until){
  const seconds=Math.max(1,Math.ceil((until-Date.now())/1000));
  return {ok:false,status:429,retryAfter:seconds,message:`GitHub is limiting repository checks. Try again in about ${Math.ceil(seconds/60)} min.`};
}

// Returns {ok:true,canonical,metadata} or {ok:false,status,message}.
async function checkRepository(value){
  const parsed=parseGithubRepository(value);
  if(!parsed)return {ok:false,status:400,message:'Enter a GitHub repository URL such as https://github.com/owner/repository'};
  if(githubLimitedUntil>Date.now())return rateLimitResult(githubLimitedUntil);

  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),5000);
  try{
    const headers={'user-agent':'CodeRed-Portal','accept':'application/vnd.github+json'};
    if(config.githubRepositoryToken)headers.authorization=`Bearer ${config.githubRepositoryToken}`;
    const response=await fetch(`https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`,{headers,signal:controller.signal});
    const retryAfter=response.headers.get('retry-after');
    const exhausted=response.headers.get('x-ratelimit-remaining')==='0';
    if(response.status===429||response.status===403){
      const body=await response.json().catch(()=>null);
      if(response.status===429||exhausted||retryAfter||/rate limit/i.test(body?.message||'')){
        const now=Date.now();
        const reset=exhausted?Number(response.headers.get('x-ratelimit-reset'))*1000:0;
        const retry=retryAfter?now+Number(retryAfter)*1000:0;
        const until=Math.max(reset||0,retry||0);
        githubLimitedUntil=until>now?until:now+60000;
        return rateLimitResult(githubLimitedUntil);
      }
    }
    if(response.status===404)return {ok:false,status:400,message:'Repository is private or does not exist. Only public repositories are accepted'};
    if(!response.ok)return {ok:false,status:503,message:'GitHub could not verify this repository. Try again shortly'};
    const metadata=await response.json();
    if(metadata.private)return {ok:false,status:400,message:'Only public repositories are accepted'};
    return {ok:true,canonical:metadata.html_url,metadata:{fullName:metadata.full_name,description:metadata.description||null,pushedAt:metadata.pushed_at,stars:metadata.stargazers_count,archived:Boolean(metadata.archived),defaultBranch:metadata.default_branch}};
  }catch(error){
    return {ok:false,status:503,message:error.name==='AbortError'?'GitHub verification timed out. Try again':'GitHub verification is temporarily unavailable. Try again shortly'};
  }finally{clearTimeout(timeout);}
}

module.exports={getSubmissionSettings,getSubmissionsOpen,setSubmissionsOpen,parseGithubRepository,repositoryLink,selectRepositoryRows,missingRepoColumn,checkRepository};
