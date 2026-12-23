const express=require('express');const cors=require('cors');const cookieParser=require('cookie-parser');const compression=require('compression');const helmet=require('helmet');const config=require('./config');
const LOOPBACK=new Set(['localhost','127.0.0.1','::1','[::1]']);
function originAllowed(origin,req){
  if(config.clientOrigins.includes(origin))return true;
  try{
    const parsed=new URL(origin);
    if(!['http:','https:'].includes(parsed.protocol))return false;
    if(parsed.host===req.get('host'))return true;
    // Local Vite may bind any free port, and the /api proxy rewrites Host to the API.
    if(config.nodeEnv!=='production'&&LOOPBACK.has(parsed.hostname))return true;
  }catch{}
  return false;
}
function createApp(){
  const app=express();app.disable('x-powered-by');app.set('trust proxy',1);app.use(helmet({contentSecurityPolicy:false,crossOriginResourcePolicy:false,strictTransportSecurity:config.nodeEnv==='production'?undefined:false}));app.use(compression());
  app.use(cors((req,cb)=>{
    const origin=req.get('origin');
    if(origin&&!originAllowed(origin,req))return cb(new Error('Origin not allowed'));
    cb(null,{credentials:true,origin:origin||false});
  }));
  app.use(express.json({limit:'1mb'}));app.use(cookieParser());
  app.get('/api/health',(_req,res)=>res.json({status:'ok',database:'supabase'}));
  app.use('/api',async(req,res,next)=>{try{const user=await require('./auth').optionalUser(req);if(user?.eventKey==='venturex26'&&!req.path.startsWith('/venturex/')&&!req.path.startsWith('/volunteer/')&&!['/auth/me','/auth/logout'].includes(req.path))return res.status(403).json({message:'This endpoint is not available for VentureX'});next();}catch(error){next(error);}});
  app.use('/api/venturex',require('./routes/venturex'));app.use('/api/volunteer',require('./routes/volunteerQr'));app.use('/api/qr',require('./routes/qr'));app.use('/api/games',require('./routes/games'));app.use('/api/winter',require('./routes/winter'));app.use('/api/auth',require('./routes/auth'));app.use('/api/participants',require('./routes/participants'));app.use('/api/nfc',require('./routes/nfc'));app.use('/api/badges',require('./routes/badges'));app.use('/api/network',require('./routes/network'));app.use('/api/admin',require('./routes/admin'));app.use('/api/operations',require('./routes/operations'));
  app.use((_req,res)=>res.status(404).json({message:'Endpoint not found'}));
  app.use((error,_req,res,_next)=>{const forbidden=error.message==='Origin not allowed';if(!forbidden)console.error(error);if(error.code==='LIMIT_FILE_SIZE')return res.status(400).json({message:'Proof image must be under 2 MB'});if(error.message==='UNSUPPORTED_IMAGE')return res.status(400).json({message:'Proof must be a JPG, PNG, or WebP image'});res.status(forbidden?403:500).json({message:forbidden?error.message:'Unexpected server error'});});
  return app;
}
module.exports={createApp};
