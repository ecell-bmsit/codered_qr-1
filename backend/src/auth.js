const jwt = require('jsonwebtoken');
const config = require('./config');
const db = require('./db');
const ACTIVE_TTL_MS = 60000;
const activeParticipants = new Map();
function cookieOptions() { const production=config.nodeEnv==='production'; return { httpOnly:true, secure:production, sameSite:'lax', path:'/', maxAge:86400000 }; }
// Participant rows can be removed by a re-import while their 24-hour session is still valid.
async function participantExists(id) {
  const cached=activeParticipants.get(id);
  if(cached&&cached>Date.now())return true;
  const {data,error}=await db.from('participants').select('id').eq('id',id).maybeSingle();
  if(error)throw error;
  if(data)activeParticipants.set(id,Date.now()+ACTIVE_TTL_MS); else activeParticipants.delete(id);
  return Boolean(data);
}
async function sessionUser(req) {
  const token=req.cookies.token; if(!token)return {status:'missing'};
  let user; try{user=jwt.verify(token,config.jwtSecret);}catch{return {status:'invalid'};}
  if(user.role==='participant'&&!(await participantExists(user.userId)))return {status:'removed'};
  return {status:'ok',user};
}
async function requireAuth(req,res,next) {
  try{
    const session=await sessionUser(req);
    if(session.status==='ok'){req.user=session.user;return next();}
    if(session.status==='missing')return res.status(401).json({message:'Not authenticated'});
    res.clearCookie('token',cookieOptions());
    res.status(401).json({message:session.status==='removed'?'This account is no longer registered':'Session expired or invalid'});
  }catch(error){next(error);}
}
async function optionalUser(req) { try{const session=await sessionUser(req);return session.status==='ok'?session.user:null;}catch{return null;} }
function forgetParticipant(id) { activeParticipants.delete(id); }
function issueSession(res,user) { res.cookie('token',jwt.sign(user,config.jwtSecret,{expiresIn:'1d'}),cookieOptions()); }
module.exports={requireAuth,optionalUser,forgetParticipant,cookieOptions,issueSession};
