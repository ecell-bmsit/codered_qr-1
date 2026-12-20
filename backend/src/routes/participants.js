const express=require('express');
const db=require('../db');
const config=require('../config');
const {requireAuth,forgetParticipant,cookieOptions}=require('../auth');
const router=express.Router();
router.use(requireAuth,(req,res,next)=>req.user.role==='participant'?next():res.status(403).json({message:'Participant access required'}));
const fields='id,name,email,participant_id,team_id,track,hall,seat_number,username,bio,github_profile,linkedin_url,portfolio_url,avatar_key,onboarding_completed';
function expiredProfile(req,res){
  forgetParticipant(req.user.userId);
  res.clearCookie('token',cookieOptions());
  return res.status(401).json({message:'Participant record unavailable. Sign in again with a fresh code.'});
}
router.get('/me',async(req,res,next)=>{try{const {data,error}=await db.from('participants').select(fields).eq('id',req.user.userId).maybeSingle();if(error)throw error;if(!data)return expiredProfile(req,res);res.json({participant:data});}catch(error){next(error);}});
router.get('/event',async(req,res,next)=>{try{const {data,error}=await db.from('participants').select('participant_id,team_id,track,hall,seat_number').eq('id',req.user.userId).single();if(error)throw error;res.json({assignment:{participantId:data.participant_id,teamId:data.team_id,track:data.track,hall:data.hall,seatNumber:data.seat_number},schedule:config.eventSchedule});}catch(error){next(error);}});
router.get('/leaderboard',async(_req,res,next)=>{try{const {data,error}=await db.from('submissions').select('team_id,verified_at,tasks(points)').eq('status','approved');if(error)throw error;const teams=new Map();for(const row of data||[]){if(!row.team_id)continue;const current=teams.get(row.team_id)||{teamId:row.team_id,points:0,completed:0,last:row.verified_at||''};const joined=Array.isArray(row.tasks)?row.tasks[0]:row.tasks;current.points+=Number(joined?.points)||0;current.completed+=1;if((row.verified_at||'')>current.last)current.last=row.verified_at;teams.set(row.team_id,current);}const leaderboard=[...teams.values()].sort((a,b)=>b.points-a.points||a.last.localeCompare(b.last)||a.teamId.localeCompare(b.teamId)).slice(0,50).map((team,index)=>({...team,rank:index+1}));res.set('Cache-Control','private, max-age=15').json({leaderboard});}catch(error){next(error);}});
router.patch('/me',async(req,res,next)=>{try{const allowed=['username','bio','github_profile','linkedin_url','portfolio_url','avatar_key'];const changes=Object.fromEntries(allowed.filter(k=>Object.hasOwn(req.body,k)).map(k=>[k,typeof req.body[k]==='string'?req.body[k].trim()||null:req.body[k]]));if(!Object.keys(changes).length)return res.status(400).json({message:'No supported profile fields provided'});
  const limits={bio:180,github_profile:500,linkedin_url:500,portfolio_url:500,avatar_key:40};
  for(const [field,limit] of Object.entries(limits)){
    const value=changes[field];
    if(value!=null&&(typeof value!=='string'||[...value].length>limit)){
      return res.status(400).json({message:field.replaceAll('_',' ')+' must be at most '+limit+' characters'});
    }
  }
  if(changes.username&&!/^[a-z0-9-]{3,30}$/.test(changes.username))return res.status(400).json({message:'Username must be 3–30 lowercase letters, numbers, or hyphens'});for(const key of ['github_profile','linkedin_url','portfolio_url'])if(changes[key]&&!isUrl(changes[key]))return res.status(400).json({message:`${key} must be a valid http(s) URL`});const current=await db.from('participants').select('username,github_profile,linkedin_url,portfolio_url,onboarding_completed').eq('id',req.user.userId).maybeSingle();if(current.error)throw current.error;if(!current.data)return expiredProfile(req,res);const merged={...current.data,...changes};if(!current.data.onboarding_completed&&(!merged.username||![merged.github_profile,merged.linkedin_url,merged.portfolio_url].some(Boolean)))return res.status(400).json({message:'Choose a username and add at least one professional link to finish onboarding'});changes.onboarding_completed=true;const {data,error}=await db.from('participants').update(changes).eq('id',req.user.userId).select(fields).maybeSingle();if(error?.code==='23505')return res.status(409).json({message:'That username is already taken'});if(error)throw error;
  if(!data){
    const check=await db.from('participants').select('id').eq('id',req.user.userId).maybeSingle();
    if(check.error)throw check.error;
    if(!check.data)return expiredProfile(req,res);
    console.warn('Profile update returned no row for an existing participant');
    return res.status(409).json({message:'Your profile is visible but the update returned no record. Refresh and check your card. If unchanged, contact an admin.'});
  }
  res.json({participant:data});}catch(error){next(error);}});
function isUrl(value){try{return ['http:','https:'].includes(new URL(value).protocol);}catch{return false;}}
router.get('/repository',async(req,res,next)=>{try{let result=await db.from('participants').select('github_link').eq('id',req.user.userId).single();if(missingColumn(result.error,'github_link'))result=await db.from('participants').select('github_profile').eq('id',req.user.userId).single();if(result.error)throw result.error;res.json({githubLink:result.data.github_link||result.data.github_profile||null,submissionsOpen:config.submissionsOpen});}catch(error){next(error);}});
router.put('/repository',async(req,res,next)=>{try{if(!config.submissionsOpen)return res.status(423).json({message:'Project submissions are currently locked'});const parsed=parseGithubRepository(req.body.githubLink);if(!parsed)return res.status(400).json({message:'Enter a GitHub repository URL such as https://github.com/owner/repository'});const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),5000);let response;try{response=await fetch(`https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`,{headers:{'user-agent':'CodeRed-Portal','accept':'application/vnd.github+json'},signal:controller.signal});}finally{clearTimeout(timeout);}if(response.status===404)return res.status(400).json({message:'Repository is private or does not exist. Only public repositories are accepted'});if(!response.ok)return res.status(503).json({message:'GitHub could not verify this repository. Try again shortly'});const metadata=await response.json();if(metadata.private)return res.status(400).json({message:'Only public repositories are accepted'});const canonical=metadata.html_url;let result=await db.from('participants').update({github_link:canonical}).eq('id',req.user.userId).select('id').maybeSingle();if(missingColumn(result.error,'github_link'))result=await db.from('participants').update({github_profile:canonical}).eq('id',req.user.userId).select('id').maybeSingle();if(result.error)throw result.error;if(!result.data)return res.status(404).json({message:'Participant not found'});res.json({message:'Project repository saved',githubLink:canonical});}catch(error){if(error.name==='AbortError')return res.status(503).json({message:'GitHub verification timed out. Try again'});next(error);}});
function missingColumn(error,column){return error?.code==='42703'&&String(error.message||'').includes(column);}
function parseGithubRepository(value){try{const url=new URL(String(value||'').trim());if(url.protocol!=='https:'||!['github.com','www.github.com'].includes(url.hostname))return null;const parts=url.pathname.split('/').filter(Boolean);if(parts.length!==2)return null;return{owner:parts[0],repo:parts[1].replace(/\.git$/,'')};}catch{return null;}}
module.exports=router;
