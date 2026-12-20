// Checks that every menu program fits the glass without scrolling.
// node scripts/audit-fit.cjs [baseUrl]  -> screenshots in .impeccable/review/fit-*.png
const fs=require('fs');const path=require('path');const puppeteer=require('puppeteer');
const base=process.argv[2]||'http://localhost:5173';
const out=path.join(__dirname,'..','.impeccable','review');fs.mkdirSync(out,{recursive:true});
const user={userId:'1',role:'participant',name:'Aarav Sharma',email:'aarav@example.com',participantId:'CR4-0427',teamId:'TEAM-31',track:'Unisys',onboardingCompleted:true,username:'pixel-pirate'};
const many=(n,make)=>Array.from({length:n},(_,i)=>make(i));
const table={
  '/api/auth/me':{user},
  '/api/nfc/my-tag':{tag:{url:'https://codered.example/nfc/t/AbCdEfGhIjKlMnOpQrStUvWxYz012345'}},
  '/api/quests':{quests:many(8,i=>({id:i+1,title:`Quest ${i+1}: find the keeper`,description:'Visit the team desk and introduce yourself to the volunteer.',category:'Meet',proof_type:'text',points:50,submission:i<2?{status:'approved'}:null}))},
  '/api/winter':{event:{started_at:new Date().toISOString(),ends_at:new Date(Date.now()+3600000).toISOString()},tasks:many(3,i=>({id:i+1,title:['Snow selfie','Gift a commit','Carol the code'][i],description:'Share a public link or a detailed note that proves you completed the challenge with your team.',points:50+i*25}))},
  '/api/participants/event':{assignment:{participantId:'CR4-0427',teamId:'TEAM-31',track:'Unisys',hall:'Hall B',seatNumber:'B-114'},schedule:[{label:'Day 1',date:'23 December',events:many(12,i=>({time:`${String(9+i).padStart(2,'0')}:00`,title:`Session ${i+1}: workshop and check-in`,location:'Hall B'}))},{label:'Day 2',date:'24 December',events:many(5,i=>({time:`${String(8+i).padStart(2,'0')}:30`,title:`Judging round ${i+1}`,location:'Lab 306'}))}]},
  '/api/participants/repository':{githubLink:'https://github.com/pixel-pirate/codered-entry',submissionsOpen:true},
  '/api/participants/leaderboard':{leaderboard:many(24,i=>({teamId:`TEAM-${String(i+1).padStart(2,'0')}`,rank:i+1,points:400-i*12,completed:Math.max(0,6-Math.floor(i/4))}))},
  '/api/operations/announcements':{announcements:many(7,i=>({id:i+1,priority:i?'medium':'high',audience:'all',title:`Update ${i+1}: dinner is served in Hall A`,message:'Collect your meal with your NFC badge before 9 pm.',created_at:'2026-12-23T19:30:00Z'}))},
  '/api/operations/help':{helpRequests:many(4,i=>({id:i+1,priority:'medium',category:'technical',description:'The projector in Hall B keeps disconnecting.',status:'pending'}))},
  '/api/network/stats':{profileViews:12,connectionsMade:7}
};
const routes=[['/menu',['Event essentials','Player tools']],['/repository'],['/event',['Seat assignment','Schedule']],['/campus-map',['2nd floor','4th floor']],['/operations',['Announcements','Request help']],['/pass',['QR code','Badge link']],['/scan',['Camera','Upload image']],['/winter-challenges'],['/quests',['Town','Quest route']],['/leaderboard']];
const sizes=[['desk',1440,900],['phone',390,844],['small',360,640]];
(async()=>{
  const browser=await puppeteer.launch({headless:true});
  const failures=[];
  for(const [name,width,height] of sizes){
    const page=await browser.newPage();
    await page.setRequestInterception(true);
    page.on('request',r=>{const p=new URL(r.url()).pathname;const body=table[p];if(!body&&p.startsWith('/api/'))return r.respond({status:200,contentType:'application/json',body:'{}'});if(!body)return r.continue();r.respond({status:200,contentType:'application/json',body:JSON.stringify(body)});});
    page.on('pageerror',e=>failures.push(`${name} pageerror ${e.message}`));
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
    await page.setViewport({width,height,deviceScaleFactor:1,isMobile:width<height,hasTouch:width<height});
    for(const [route,tabs=[null]] of routes){
      await page.goto(base+route,{waitUntil:'networkidle0'});
      await page.evaluate(()=>document.fonts.ready);
      for(const tab of tabs){
        if(tab){
          const clicked=await page.evaluate(label=>{const b=[...document.querySelectorAll('[role=tab]')].find(x=>x.textContent.trim()===label&&x.offsetParent);if(b){b.click();return true;}return false;},tab);
          if(!clicked){
            const anyTabs=await page.evaluate(()=>[...document.querySelectorAll('[role=tab]')].some(x=>x.offsetParent));
            if(anyTabs){failures.push(`${name} ${route}: tab "${tab}" missing`);continue;}
            if(tab!==tabs[0])continue;
          }
        }
        await new Promise(r=>setTimeout(r,250));
        const report=await page.evaluate(()=>{
          const content=document.querySelector('.tv-content');const screen=document.querySelector('.tv-screen');
          if(!content||!screen)return {error:'no glass'};
          const box=screen.getBoundingClientRect();
          const scroll=content.scrollHeight-content.clientHeight;
          const clipped=[...content.querySelectorAll('button,a,input,select,textarea,h1,h2,h3,canvas,svg.campus-map')].filter(el=>{
            if(el.closest('.paged-measure,[hidden]'))return false;
            const r=el.getBoundingClientRect();if(!r.width||!r.height)return false;
            const s=getComputedStyle(el);if(s.visibility==='hidden'||s.display==='none')return false;
            return r.bottom>box.bottom+1||r.right>box.right+1||r.left<box.left-1||r.top<box.top-1;
          }).map(el=>`${el.tagName.toLowerCase()} "${(el.textContent||el.value||'').trim().slice(0,30)}"`);
          return {scroll,clipped};
        });
        const label=`${name} ${route}${tab?` [${tab}]`:''}`;
        const file=`fit-${name}${route.replace(/\//g,'-')}${tab?'-'+tab.replace(/\W+/g,'-').toLowerCase():''}.png`;
        await page.screenshot({path:path.join(out,file)});
        if(report.error||report.scroll>0||report.clipped.length)failures.push(`${label}: ${JSON.stringify(report)}`);
        else console.log('ok  ',label);
      }
    }
    await page.close();
  }
  await browser.close();
  console.log(failures.length?`\nFAILURES\n${failures.join('\n')}`:'\nAll programs fit.');
  process.exitCode=failures.length?1:0;
})();
