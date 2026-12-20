// Visual check for the arcade participant portal. Run the client first (npm --prefix client run dev), then:
// node scripts/preview-arcade.cjs [baseUrl]   -> writes screenshots to .impeccable/review/
const fs=require('fs');const path=require('path');const puppeteer=require('puppeteer');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://localhost:5173';
const out=path.join(__dirname,'..','.impeccable','review');fs.mkdirSync(out,{recursive:true});
const participant={userId:'1',role:'participant',name:'Aarav Sharma',email:'aarav@example.com',participantId:'CR4-0427',teamId:'TEAM-31',track:'Unisys',onboardingCompleted:true,username:'pixel-pirate'};
const mocks=signedIn=>({
  '/api/auth/me':signedIn?{user:participant}:{status:401,message:'Not signed in'},
  '/api/nfc/my-tag':{tag:{url:'https://codered.example/nfc/t/AbCdEfGhIjKlMnOpQrStUvWxYz012345'}},
  '/api/nfc/tags/AbCdEfGhIjKlMnOpQrStUvWxYz012345':{authenticated:true,isSelf:true,participant},
  '/api/quests':{quests:[{id:1,title:'Find your team',description:'Visit the team desk.',category:'Meet',proof_type:'text',points:50}]},
  '/api/winter':{event:{started_at:new Date().toISOString(),ends_at:new Date(Date.now()+3600000).toISOString()},serverNow:new Date().toISOString(),recent:[],tasks:[{id:1,title:'Find your team',description:'Visit the team desk.',points:50}]},
  '/api/participants/event':{schedule:[{label:'Day 1',date:'23 December',events:[{time:'09:00',title:'Check-in and badges',location:'Lobby'},{time:'11:00',title:'Hacking begins',location:'Hall B'}]}],assignment:{participantId:'CR4-0427',teamId:'TEAM-31',track:'Unisys',hall:'Hall B',seatNumber:'B-114'}},
  '/api/network/stats':{profileViews:12,connectionsMade:7},
  '/api/auth/otp/generate':{ok:true},
  '/api/participants/repository':{githubLink:'https://github.com/pixel-pirate/codered-entry',submissionsOpen:true},
  '/api/participants/me':{participant:{username:'pixel-pirate',bio:'Builds tiny games and big spreadsheets.',github_profile:'https://github.com/pixel-pirate',linkedin_url:'',portfolio_url:''}},
  '/api/participants/leaderboard':{leaderboard:[{teamId:'TEAM-12',rank:1,points:240,completed:3},{teamId:'TEAM-31',rank:2,points:175,completed:2}]},
  '/api/network/connections':{connections:[{name:'Meera Iyer',username:'meera',mutual:true,teamId:'TEAM-12'},{name:'Kabir Rao',username:'kabir',mutual:false,teamId:'TEAM-08'}]},
  '/api/network/profiles/meera':{profile:{name:'Meera Iyer',username:'meera',bio:'Frontend tinkerer.',teamId:'TEAM-12',track:'Unisys',scanCount:9,github:'https://github.com/meera'}},
  '/api/operations/announcements':{announcements:[{id:1,priority:'high',audience:'all',title:'Dinner is served in Hall A',message:'Collect your meal with your NFC badge before 9 pm.',created_at:'2026-12-23T19:30:00Z'}]},
  '/api/operations/help':{helpRequests:[{id:1,priority:'medium',category:'technical',description:'The projector in Hall B keeps disconnecting.',status:'pending'}]}
});
async function open(browser,{signedIn,width,height,route}){
  const page=await browser.newPage();const table=mocks(signedIn);
  page.errors=[];
  page.on('pageerror',e=>page.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!/401/.test(m.text()))console.log('CONSOLE',m.text());});
  await page.setRequestInterception(true);
  page.on('request',r=>{const key=Object.keys(table).find(k=>new URL(r.url()).pathname===k);if(!key)return r.continue();const body=table[key];r.respond({status:body.status||200,contentType:'application/json',body:JSON.stringify(body)});});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.setViewport({width,height,deviceScaleFactor:1,isMobile:width<height,hasTouch:width<height});
  await page.goto(base+route,{waitUntil:'networkidle0'});
  await page.evaluate(()=>document.fonts.ready);
  return page;
}
(async()=>{
  const browser=await puppeteer.launch({headless:true});
  try{
  for(const [name,width,height] of [['desktop',1440,900],['mobile',390,844]]){
    let page=await open(browser,{signedIn:true,width,height,route:'/'});
    await page.waitForSelector('.arc-profile');
    await page.screenshot({path:path.join(out,`${name}.png`),fullPage:true});
    console.log(name,'dashboard overflow',await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),'fonts',await page.evaluate(()=>[document.fonts.check('20px "Bowlby One"'),document.fonts.check('16px "Rubik Variable"')].join()));
    if(name==='mobile')await page.screenshot({path:path.join(out,'mobile-viewport.png')});
    const press=selector=>width<height?page.tap(selector):page.click(selector);
    const navigation=name==='mobile'?'.matrix':'.tv-toolbar';
    await page.evaluate(()=>{
      window.glass=document.querySelector('#cab-face');
      window.screenRect=JSON.stringify(document.querySelector('.tv-screen').getBoundingClientRect());
    });
    const visit=async(route,ready,source=route==='menu'?'.piece':'.tv-screen')=>{
      const selector=`${source} a[href="/${route}"]`;
      await page.waitForSelector(selector,{visible:true});
      await press(selector);
      await page.waitForFunction(route=>location.pathname==='/'+route,{},route);
      await page.waitForSelector(`.tv-screen .tv-content ${ready}`,{visible:true});
      await page.evaluate(()=>document.fonts.ready);
      const issues=await page.evaluate(()=>{
        const screen=document.querySelector('.tv-screen'),body=document.querySelector('.tv-content');
        const errors=[];
        if(window.glass!==document.querySelector('#cab-face')||document.querySelector('.cab-deck,.cab-hardware')
          ||window.screenRect!==JSON.stringify(screen.getBoundingClientRect()))errors.push('cabinet moved');
        if(document.querySelector('.cab-player,.cab-blocks,.cab-falling'))errors.push('opening scene visible');
        if(body.scrollWidth>body.clientWidth+1||screen.scrollWidth>screen.clientWidth+1)errors.push('overflow');
        if(![...document.querySelectorAll('a,button,input,select,textarea,iframe')].every(el=>screen.contains(el)||el.matches('.cab-instruments a,.matrix button')))errors.push('outside screen');
        if(document.querySelector('.login-card[role=alert]'))errors.push('error boundary');
        const toolbar=document.querySelector('.tv-toolbar').offsetHeight?document.querySelector('.tv-toolbar'):document.querySelector('.cab-instruments');
        const top=toolbar.getBoundingClientRect().top;
        body.scrollTop=body.scrollHeight;
        const bounds=body.getBoundingClientRect();
        if(top!==toolbar.getBoundingClientRect().top||(bounds.top<toolbar.getBoundingClientRect().bottom-1&&bounds.bottom>top+1))errors.push('toolbar');
        body.scrollTop=0;
        return errors;
      });
      if(issues.length)page.errors.push(`${route}: ${issues.join(', ')}`);
      await page.screenshot({path:path.join(out,`page-${route.replaceAll('/','-')}-${name}.png`),fullPage:true});
      console.log(name,route,issues.length?issues:'OK');
    };
    const home=async()=>{
      await press(`${navigation} a[href="/"]`);
      await page.waitForSelector('.tv-home');
      assert(await page.$('.cab-sprite'));
    };
    await visit('profile','form');
    await home();
    await visit('network','.connection');
    await visit('p/meera','.profile-card');
    await home();
    await visit('menu','.tv-options');
    if(name==='mobile'){
      await press('.menu-jump');
      assert(await page.evaluate(()=>document.activeElement.pathname==='/scan'&&document.querySelector('.tv-content').scrollTop>0));
      await press('.piece a[href="/menu"]');
      await page.waitForFunction(()=>document.querySelector('.tv-content').scrollTop===0);
    }
    for(const [route,ready] of Object.entries({
      repository:'form',event:'.assignment','campus-map':'.campus-map',operations:'.review-list article',
      scan:'.scanner-panel',leaderboard:'.leaderboard li',pass:'.arc-pass-actions',
      'winter-challenges':'textarea',quests:'.quest-route button'
    })){
      await visit(route,ready);
      if(route==='pass'){
        await visit('nfc/t/AbCdEfGhIjKlMnOpQrStUvWxYz012345','.profile-card');
        await press(`${navigation} button`);
        await page.waitForSelector('.arc-pass-actions');
      }
      if(route==='quests'){
        await press('.quest-route button');
        await page.waitForSelector('.quest-step');
        await press('.quest-step button');
        await page.waitForSelector('.quest-step textarea');
        await page.type('.quest-step textarea','wasd enter');
        assert.equal(await page.$eval('.quest-step textarea',e=>e.value),'wasd enter');
        await press('.quest-step .secondary');
        await press('.quest-step .secondary');
        await page.waitForSelector('.quest-route button',{visible:true});
      }
      await press(`${navigation} button`);
      await page.waitForSelector('.tv-options');
    }
    await home();
    for(const [route,ready] of Object.entries({
      operations:'.review-list article',pass:'.arc-pass-actions',
      ...(name==='desktop'?{scan:'.scanner-panel','campus-map':'.campus-map'}:{})
    })){
      await visit(route,ready,route==='operations'?'.signal':'.matrix');
      assert(await page.$(`.cab-instruments [aria-current="page"][href="/${route}"]`));
      await home();
    }
    await press('.tv-screen a[href="/menu"], .piece a[href="/menu"]');
    await page.waitForSelector('.tv-options');
    await page.evaluate(()=>[...document.querySelectorAll('.tv-options [role="tab"]')].find(tab=>tab.textContent==='Player tools').click());
    await page.waitForSelector('.tv-screen a[href="/timer"]',{visible:true});
    await press('.tv-screen a[href="/timer"]');
    await page.waitForFunction(()=>location.pathname==='/timer');
    await page.waitForSelector('.winter-display .winter-clock',{visible:true});
    await page.screenshot({path:path.join(out,`page-timer-${name}.png`),fullPage:true});
    const timer=await page.evaluate(()=>{
      const stage=document.querySelector('.winter-stage')?.getBoundingClientRect();
      return !document.querySelector('.arc-world,.tv-toolbar')&&stage&&stage.left<=1&&stage.top<=1&&stage.right>=innerWidth-1&&stage.bottom>=innerHeight-1;
    });
    if(!timer)page.errors.push('timer: Christmas scene should fill the viewport without the cabinet');
    await page.goBack();
    await page.waitForSelector('.tv-options');
    await press(`${navigation} a[href="/"]`);
    await page.waitForSelector('.tv-home');
    await press('.village');
    await page.waitForSelector('.winter-game-page iframe');
    await page.waitForFunction(()=>document.querySelector('iframe').contentDocument?.querySelector('canvas'),{timeout:25000});
    const game=await (await page.$('iframe')).contentFrame();
    await game.waitForSelector('[role=dialog] button',{visible:true});
    await game.click('[role=dialog] button');
    await game.waitForSelector('[role=dialog]',{hidden:true});
    await game.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/sprout-village/assets/characters/player.png')));
    await page.screenshot({path:path.join(out,`page-game-${name}.png`),fullPage:true});
    await press('.village-controls button');
    await page.waitForSelector('.tv-home');
    assert.deepEqual(page.errors,[]);
    await page.close();
    page=await open(browser,{signedIn:false,width,height,route:'/login'});
    await page.waitForSelector('.tv-login');
    await page.screenshot({path:path.join(out,`login-${name}.png`),fullPage:true});
    await page.type('input[type=email]','aarav@example.com');await page.click('.tv-login button[type=submit]');await page.waitForSelector('.arc-code');
    await page.screenshot({path:path.join(out,`login-code-${name}.png`),fullPage:true});
    console.log(name,'login overflow',await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
    await page.close();
  }
  }finally{await browser.close();}
})();
