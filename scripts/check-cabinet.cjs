const puppeteer = require('puppeteer');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const out = '.impeccable/review';
fs.mkdirSync(out, {recursive:true});
const user = {role:'participant', onboardingCompleted:true, name:'Aarav Sharma', username:'pixel-pirate', participantId:'CR4-0427'};
const base = process.argv[2] || 'http://localhost:5173';

(async()=>{
  const browser = await puppeteer.launch();
  try {
    for(const [width,height] of [[1366,768],[390,844],[1440,900],[320,568],[1280,720],[1080,1920],[568,320],[360,460]]) {
      const page = await browser.newPage();
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      const phone=height>width;
      const native=width===1280||width===1080;
      await page.setViewport({width,height,hasTouch:phone,isMobile:phone});
      if(native)await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
      const press=selector=>phone?page.tap(selector):page.click(selector);
      let signedIn = true;
      await page.setRequestInterception(true);
      page.on('request',req=>{
        const path = new URL(req.url()).pathname;
        if(!path.startsWith('/api/')) return req.continue();
        if(path.endsWith('/verify')) signedIn=true;
        const body = {user:signedIn?user:null, tag:null, assignment:{teamId:'TEAM-31',track:'Unisys',hall:'Hall B',seatNumber:'B-114'},connectionsMade:7,profileViews:12};
        return req.respond({contentType:'application/json',body:JSON.stringify(body)});
      });
      const capture = async name=>{
        await page.evaluate(()=>document.fonts.ready);
        await page.screenshot({path:`${out}/tv-${width}-${name}.png`});
      };
      await page.goto(base,{waitUntil:'networkidle0'});
      await capture('home');
      const contained=async()=>assert(await page.evaluate(()=>{
        const screen=document.querySelector('.tv-screen');
        return !document.querySelector('.cab-deck,.cab-stick,.cab-hardware,#cab-key')&&
          [...document.querySelectorAll('a,button,input,select,textarea')].every(el=>screen.contains(el)||el.matches('.cab-instruments a,.matrix button'));
      }),`${width} control outside tube`);
      await contained();
      assert(await page.$('svg.cab-drawing #cab-face'));
      assert(!await page.$('.tv-shell :is(img,video,image:not(.cab-sprite))'));
      assert(await page.$('.cab-player .cab-costume'));
      assert(await page.$eval('.cab-sprite',el=>el.href.baseVal==='/sprout-village/assets/characters/player.png?v=7'
        &&performance.getEntriesByType('resource').some(r=>r.name.endsWith(el.href.baseVal))));
      assert(!await page.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/assets/portal'))));
      const position=()=>page.$eval('.cab-player',el=>getComputedStyle(el).transform);
      const blocks=()=>page.$eval('.cab-blocks',el=>el.innerHTML);
      const initial=await position();
      if(native){
        assert.equal(await page.$eval('.cab-player',el=>getComputedStyle(el).animationPlayState),'paused');
        const still=await blocks();
        await page.waitForNetworkIdle();
        assert.equal(await blocks(),still,'reduced motion holds the board');
      }else if(width===1366||width===390){
        await page.waitForFunction(start=>getComputedStyle(document.querySelector('.cab-player')).transform!==start,{},initial);
        await press('.cab-pause');
        // CSS pause commits on a rendering tick, after the button event.
        await page.waitForFunction(()=>document.querySelector('.cab-player').getAnimations()
          .some(animation=>!animation.pending&&animation.playState==='paused'));
        const paused=await position();
        const frozen=await blocks();
        await page.waitForNetworkIdle();
        assert.equal(await position(),paused,'pause animation');
        assert.equal(await blocks(),frozen,'pause holds the board');
        await press('.cab-pause');
        await page.waitForFunction(start=>getComputedStyle(document.querySelector('.cab-player')).transform!==start,{},paused);
        await page.waitForFunction(start=>document.querySelector('.cab-blocks').innerHTML!==start,{},frozen);
        await page.waitForSelector('.cab-clear',{timeout:20000});
        const full=await page.$$eval('.cab-stack use',cells=>cells.length);
        await page.waitForSelector('.cab-falling');
        assert(await page.$$eval('.cab-stack use',cells=>cells.length)<=full-6,'completed rows removed');
      }
      const visible = path=>page.evaluate(path=>[...document.querySelectorAll(`a[href="${path}"]`)].some(a=>{
        const r=a.getBoundingClientRect();
        return r.width && r.height && r.top>=0 && r.bottom<=innerHeight && a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }),path);
      for(const path of ['/profile','/game','/network','/menu','/pass','/operations',...(phone?['/']:['/scan','/campus-map'])])
        assert(await visible(path),`${width} ${path}`);
      assert.deepEqual(await page.$$eval('.matrix :is(a,button)',keys=>keys.map(el=>el.textContent)),
        phone?['Pass','Home','Back','Village']:['Pass','Scan','Map','Village']);
      if(phone)assert(await page.evaluate(()=>{
        const screen=document.querySelector('.tv-screen').getBoundingClientRect();
        const panel=document.querySelector('.cab-instruments').getBoundingClientRect();
        return screen.bottom<panel.top&&[...document.querySelectorAll('.cab-instruments :is(a,button)')].every(key=>{
          const r=key.getBoundingClientRect();
          return r.height>=44&&r.width>=44&&r.bottom<=innerHeight&&key.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        });
      }),`${width} phone control positions and touch targets`);
      assert(!await visible('/repository'));
      await page.evaluate(()=>{
        window.tube=document.querySelector('.tv-screen');
        window.face=document.querySelector('#cab-face');
        window.bounds=JSON.stringify(tube.getBoundingClientRect());
      });
      const sameTube=async()=>assert(await page.evaluate(()=>
        window.tube===document.querySelector('.tv-screen')&&window.face===document.querySelector('#cab-face')
        &&window.bounds===JSON.stringify(window.tube.getBoundingClientRect())
        &&!document.querySelector('.cab-player,.cab-blocks,.cab-falling')
      ),`${width} cabinet changed on navigation`);
      await press('a[href="/menu"]');
      await page.waitForSelector('a[href="/repository"]',{visible:true});
      await capture('menu');
      await contained();
      await sameTube();
      for(const path of ['/repository','/seating','/campus-map','/operations']) assert(await page.$(`a[href="${path}"]`),path);
      await press('.tv-options a[href="/campus-map"]');
      await page.waitForSelector('.tv-screen .campus-map');
      await capture('map');
      await contained();
      await sameTube();
      await press('.floor-switch button:nth-child(2)');
      await page.waitForSelector('.floor-switch button:nth-child(2)[aria-pressed=true]');
      await press(phone?'.matrix button':'.tv-toolbar button');
      await page.waitForSelector('.tv-options');
      assert(await page.evaluate(()=>document.activeElement.getAttribute('href')==='/campus-map'),`${width} focus restoration`);
      await press(phone?'.matrix a[href="/"]':'.tv-toolbar a[href="/"]');
      await page.waitForSelector('.cab-player .cab-sprite');
      assert(await page.$('.cab-blocks'));
      if([1366,390,1280,1080].includes(width)){
        await page.evaluate(()=>{
          window.trace=[];
          const animate=Element.prototype.animate;
          Element.prototype.animate=function(frames,timing){
            const animation=animate.call(this,frames,timing);
            if(this.matches('.portal-picture')){
              const phase=timing.direction==='normal'?'close':'open';
              // Inspect synchronously: MutationObserver runs after React's layout effects.
              trace.push(document.querySelector('.winter-game-page iframe')?'game':'portal');
              trace.push(phase+(frames.some(frame=>frame.transform)?'-scale':'-fade'));
              animation.addEventListener('finish',()=>{
                trace.push(phase+'-end');
                trace.push(document.querySelector('.winter-game-page iframe')?'game':'portal');
              });
            }
            return animation;
          };
        });
        await press('.matrix a[href="/game"]');
        await page.waitForFunction(()=>trace.includes('open-end'));
        assert(await page.$eval('.winter-game-page iframe',el=>{
          const r=el.getBoundingClientRect();
          return !document.querySelector('.tv-screen')&&r.width===innerWidth&&r.height===innerHeight;
        }));
        await press('.village-controls summary');
        await page.waitForSelector('.village-controls a[href="/quests"]',{visible:true});
        if(width===1366)await page.goBack();
        else await press('.village-controls button');
        await page.waitForFunction(()=>trace.filter(v=>v==='open-end').length===2);
        await page.waitForSelector('.tv-home');
        const effect=native?'fade':'scale';
        assert.deepEqual(await page.evaluate(()=>trace),[['portal','game'],['game','portal']].flatMap(([from,to])=>
          [from,`close-${effect}`,'close-end',from,to,`open-${effect}`,'open-end',to]));
        console.log(width,'Village round trip',effect,'OK');
      }
      signedIn=false;
      await page.goto(base+'/login',{waitUntil:'networkidle0'});
      await capture('login');
      await contained();
      await page.type('input[type=email]','player@example.org');
      await page.keyboard.press('Enter');
      await page.waitForSelector('.arc-code');
      await capture('otp');
      await contained();
      assert(await page.$eval('.change-email',el=>{
        const {x,y,width,height}=el.getBoundingClientRect();
        return el.scrollWidth<=el.clientWidth&&y+height<=el.closest('.tv-screen').getBoundingClientRect().bottom+1&&
          document.elementFromPoint(x+width/2,y+height/2)===el;
      }),`${width}: change email clipped`);
      await page.type('.arc-code','123456');
      await page.keyboard.press('Enter');
      await page.waitForSelector('.arc-profile');
      assert.deepEqual(errors,[]);
      console.log(width,'passed');
      await page.close();
    }
  } finally { await browser.close(); }
})();
