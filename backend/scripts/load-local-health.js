// Local HTTP baseline: 500 simultaneous clients, no database or authentication.
process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key';
process.env.JWT_SECRET ||= 'test-jwt-secret-that-is-long-enough-for-tests';
const {createApp}=require('../src/app');
const http=require('node:http');
const COUNT=500;
const server=createApp().listen(0,'127.0.0.1',async()=>{
  const {port}=server.address();
  const started=performance.now();
  const results=await Promise.all(Array.from({length:COUNT},()=>new Promise(resolve=>{
    const begin=performance.now();
    http.get({hostname:'127.0.0.1',port,path:'/api/health',agent:false},res=>{
      res.resume();res.on('end',()=>resolve({status:res.statusCode,ms:performance.now()-begin}));
    }).on('error',error=>resolve({error:error.code||error.message,ms:performance.now()-begin}));
  })));
  const durations=results.map(r=>r.ms).sort((a,b)=>a-b);
  const percentile=p=>Math.round(durations[Math.ceil(p*COUNT)-1]);
  const errorTypes=results.filter(r=>r.status!==200).reduce((counts,r)=>{const key=r.error||`HTTP ${r.status}`;counts[key]=(counts[key]||0)+1;return counts;},{});
  console.log(JSON.stringify({requests:COUNT,successful:results.filter(r=>r.status===200).length,errors:results.filter(r=>r.status!==200).length,errorTypes,wallMs:Math.round(performance.now()-started),p50Ms:percentile(.5),p95Ms:percentile(.95),p99Ms:percentile(.99)},null,2));
  server.close();
});
