// Read-only local demo: 500 simulated visitors across each mounted API module.
process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key';
process.env.JWT_SECRET ||= 'test-jwt-secret-that-is-long-enough-for-tests';
const http=require('node:http');
const {createApp}=require('../src/app');
const visitors=500;
const concurrency=40;
const scenarios=[
  ['health','/api/health',200],
  ['auth','/api/auth/me',401],
  ['participants','/api/participants/me',401],
  ['nfc','/api/nfc/my-tag',401],
  ['network','/api/network/stats',401],
  ['quests','/api/quests',401],
  ['admin','/api/admin/participants',401],
  ['operations','/api/operations/announcements',401],
];
const agent=new http.Agent({keepAlive:true,maxSockets:concurrency});
const server=createApp().listen(0,'127.0.0.1',async()=>{
  const port=server.address().port;
  const jobs=Array.from({length:visitors},(_,i)=>scenarios.map(s=>({visitor:i,scenario:s}))).flat();
  let next=0;
  const results=Object.fromEntries(scenarios.map(([name])=>[name,{ok:0,failed:0,latencies:[],errors:{}}]));
  const started=performance.now();
  async function worker(){while(next<jobs.length){const job=jobs[next++], [name,path,expected]=job.scenario;const begin=performance.now();const actual=await new Promise(resolve=>http.get({hostname:'127.0.0.1',port,path,agent},res=>{res.resume();res.on('end',()=>resolve(res.statusCode));}).on('error',e=>resolve(e.code||e.message)));const row=results[name];row.latencies.push(performance.now()-begin);if(actual===expected)row.ok++;else{row.failed++;row.errors[actual]=(row.errors[actual]||0)+1;}}}
  await Promise.all(Array.from({length:concurrency},worker));
  for(const row of Object.values(results)){row.latencies.sort((a,b)=>a-b);row.p95Ms=Math.round(row.latencies[Math.ceil(row.latencies.length*.95)-1]);delete row.latencies;}
  console.log(JSON.stringify({visitors,requests:jobs.length,concurrency,wallMs:Math.round(performance.now()-started),results},null,2));
  agent.destroy();server.close();
});
