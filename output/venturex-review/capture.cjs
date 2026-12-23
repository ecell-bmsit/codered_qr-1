const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

const participant = {id:'demo',userId:'demo',role:'participant',eventKey:'venturex26',name:'Alex Rivera',participantId:'VX26001',onboardingCompleted:true};
const profile = {name:'Alex Rivera',username:'alex_rivera',participant_id:'VX26001',onboarding_completed:true,team_id:'Team Nova',track:'Open Innovation',hall:'North Hall',seat_number:'A-12'};
const data = {
  '/api/auth/me': {user:participant},
  '/api/venturex/me': {participant:profile},
  '/api/venturex/network/stats': {connectionsMade:2,profileViews:8},
  '/api/venturex/network/connections': {connections:[]},
  '/api/venturex/pass': {badge:{badgeId:'VX26001',path:'/venturex/qr/VX26001'}},
  '/api/venturex/event': {assignment:{participantId:'VX26001',teamId:'Team Nova',hall:'North Hall',seatNumber:'A-12'},schedule:[{label:'Event day',events:[{time:'09:00',title:'Check-in'},{time:'10:00',title:'Opening'}]}]},
  '/api/venturex/wifi': {ssid:'VENTUREX-26',password:'sample-password',demo:true},
  '/api/venturex/challenges': {tasks:[{id:'one',title:'Meet a founder',description:'Share what you learned.',points:20}],leaderboard:[],timer:null,pending:[]},
  '/api/venturex/help': {helpRequests:[]},
  '/api/venturex/resources': {resources:[]},
  '/api/venturex/admin/roster': {participants:[]},
  '/api/venturex/admin/resources': {resources:[]},
  '/api/venturex/admin/staff': {staff:[]},
  '/api/venturex/staff/access': {access:[]},
  '/api/venturex/admin/badges': {badges:[]},
  '/api/volunteer/qr': {cards:[]},
  '/api/venturex/status': {registrationOpen:true},
  '/api/venturex/qr/VX26001': {status:'assigned',badgeId:'VX26001',participant:profile,isSelf:true},
  '/api/venturex/network/profiles/alex_rivera': {profile:{name:'Alex Rivera',username:'alex_rivera',bio:'Building new ideas.',teamId:'Team Nova',scanCount:8}},
};
const routes = ['/login','/staff-login?role=volunteer&event=venturex','/venturex','/venturex/menu','/venturex/profile','/venturex/pass','/venturex/network','/venturex/scan','/venturex/p/alex_rivera','/venturex/qr/VX26001','/venturex/event','/venturex/wifi','/venturex/challenges','/venturex/seating','/venturex/map','/venturex/operations','/venturex/games','/venturex/volunteer','/venturex/admin'];

(async()=>{
  const browser = await puppeteer.launch({headless:true});
  const out = path.join(__dirname,'screens');fs.mkdirSync(out,{recursive:true});
  for(const width of [390,1280]){
    for(const route of (process.argv[2]?routes.filter(route=>route.startsWith(process.argv[2])):routes)){
      const page = await browser.newPage();
      await page.setViewport({width,height:width===390?844:800,deviceScaleFactor:1});
      await page.setRequestInterception(true);
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      page.on('request',req=>{
        const url=new URL(req.url());
        if(url.pathname.startsWith('/api/')){
          const key=url.pathname;
          const body=key==='/api/auth/me'?{user:route==='/login'||route.startsWith('/staff-login')?null:{...participant,role:route.endsWith('/admin')?'admin':route.endsWith('/volunteer')?'volunteer':'participant'}}:data[key]||{message:'No fixture'};
          return req.respond({status:data[key]||key==='/api/auth/me'?200:404,contentType:'application/json',body:JSON.stringify(body)});
        }
        req.continue();
      });
      await page.goto('http://localhost:5173'+route,{waitUntil:'networkidle2',timeout:20000}).catch(e=>errors.push(e.message));
      if(route==='/login')await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes('VentureX'))?.click());
      await new Promise(r=>setTimeout(r,450));
      const slug=route.slice(1).replace(/[^a-zA-Z0-9_-]/g,'-');
      await page.screenshot({path:path.join(out,`${width}-${slug}.png`)});
      if(route==='/venturex/menu'){
        await page.click('[role="tab"][data-tab="player-tools"]');
        await page.screenshot({path:path.join(out,`${width}-${slug}-player-tools.png`)});
      }
      const info=await page.evaluate(()=>({title:document.title,text:document.body.innerText.slice(0,160),scrollWidth:document.documentElement.scrollWidth,clientWidth:document.documentElement.clientWidth}));
      console.log(JSON.stringify({width,route,...info,errors}));
      await page.close();
    }
  }
  await browser.close();
})().catch(e=>{console.error(e);process.exitCode=1});
