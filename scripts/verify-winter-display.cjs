// Visual check for /timer. Serve the client on port 5175 first (npm --prefix client run dev -- --port 5175 --strictPort), or set TIMER_URL.
const assert=require('node:assert/strict');
const puppeteer=require('puppeteer');
const fs=require('node:fs');
const OUT='.impeccable/artwork';
(async()=>{
 fs.mkdirSync(OUT,{recursive:true});
 const browser=await puppeteer.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required']});
 try{
 const page=await browser.newPage();const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.setRequestInterception(true);
 // A running countdown with 12 minutes left.
 let event={started_at:new Date(Date.now()-1000).toISOString(),ends_at:new Date(Date.now()+720000).toISOString()};
 page.on('request',r=>{
  if(r.url().includes('/api/auth/me'))return r.respond({contentType:'application/json',body:JSON.stringify({user:{role:'participant',onboardingCompleted:true,name:'Visual test'}})});
  if(r.url().includes('/api/winter'))return r.respond({contentType:'application/json',body:JSON.stringify({event,serverNow:new Date().toISOString(),leaderboard:[],recent:[],pending:0})});
  r.continue();
 });
 await page.setViewport({width:1280,height:720,deviceScaleFactor:1});
 await page.goto(process.env.TIMER_URL||'http://127.0.0.1:5175/timer',{waitUntil:'networkidle0'});
 await page.waitForSelector('.winter-stage.is-ready');
 assert.match(await page.$eval('.winter-clock-text',e=>e.textContent),/^00:1[12]:\d{2}$/);
 assert.equal(await page.$eval('.winter-clock',e=>e.classList.contains('is-blinking')),false,'A running countdown stays lit');

 const playing=await page.$eval('video',async v=>{const a=v.currentTime;await new Promise(r=>setTimeout(r,600));return !v.paused&&v.currentTime>a;});
 assert.ok(playing,'The scene video should autoplay');
 assert.equal(await page.$eval('video',v=>v.loop&&v.muted),true);

 const rect=s=>page.$eval(s,e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(n=>Math.round(n*100)/100);});
 await page.screenshot({path:`${OUT}/timer-1280.png`});
 // The TV is drawn from code at 45x35 art pixels and enlarged without smoothing; the cabinet is gone and the glass is left dark for the countdown.
 const art=await page.$eval('.winter-set-art',c=>{
  const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,at=(x,y)=>Array.from(d.slice((y*c.width+x)*4,(y*c.width+x)*4+4)).join();
  const all=new Set();
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)all.add(at(x,y));
  return {size:[c.width,c.height],rendering:getComputedStyle(c).imageRendering,colours:all.size,glass:at(20,17),corner:at(0,0),led:at(38,32)};
 });
 assert.deepEqual(art.size,[45,35]);
 assert.equal(art.rendering,'pixelated');
 assert.ok(art.colours>30,'The traced TV should be painted');
 {const [r,g,b]=art.led.split(',').map(Number);assert.ok(g>180&&r<140&&b<160,`The power light should be green: ${art.led}`);}
 assert.ok(art.glass.split(',').slice(0,3).every(v=>v<40),`The TV glass should be dark behind the countdown: ${art.glass}`);
 assert.equal(art.corner,'0,0,0,0','The room should show around the TV');
 await page.screenshot({path:`${OUT}/timer-set-1280.png`,clip:{x:340,y:200,width:520,height:380}});
 // The digits must sit centred on the glass of the 2.5x TV, whose canvas is x 420-780, y 280-560 of the frame; frame rows 26.67-720 fill the stage.
 const digits=await rect('.winter-clock-lit svg'),stage=await rect('.winter-stage'),k=(stage[2]-stage[0])/1280;
 const want=[stage[0]+458.8*k,stage[1]+(399.333-26.667)*k,stage[0]+725.2*k,stage[1]+(448.667-26.667)*k];
 digits.forEach((v,i)=>assert.ok(Math.abs(v-want[i])<.6,`Digits should be centred on the TV glass: ${digits} vs ${want}`));

 // Waiting state blinks like the video's unset clock.
 event={started_at:null,ends_at:null};
 await page.waitForFunction(()=>document.querySelector('.winter-clock-text').textContent==='24:00:00',{timeout:8000});
 assert.equal(await page.$eval('.winter-clock',e=>e.classList.contains('is-blinking')),true);
 const seen=new Set();for(let i=0;i<12;i++){seen.add(await page.$eval('.winter-clock-lit',e=>getComputedStyle(e).opacity));await new Promise(r=>setTimeout(r,100));}
 assert.deepEqual([...seen].sort(),['0','1'],'Waiting readout should blink fully on and off');

 await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
 await new Promise(r=>setTimeout(r,200));
 assert.equal(await page.$eval('video',v=>v.paused),true,'Reduced motion should pause the scene');
 assert.equal(await page.$eval('.winter-clock-lit',e=>getComputedStyle(e).animationName),'none','Reduced motion should stop the blink');
 await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}]);

 for(const [w,h] of [[1920,1080],[1440,900],[390,844]]){
  await page.setViewport({width:w,height:h,deviceScaleFactor:1});
  await new Promise(r=>setTimeout(r,250));
  await page.screenshot({path:`${OUT}/timer-${w}.png`});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight),false,`No overflow at ${w}x${h}`);
  const [l,t,r,b]=await rect('.winter-clock');
  assert.ok(l>=0&&t>=0&&r<=w&&b<=h,`Countdown stays on screen at ${w}x${h}`);
  const stage=await rect('.winter-stage');
  assert.ok(stage[0]<=.5&&stage[1]<=.5&&stage[2]>=w-.5&&stage[3]>=h-.5,`Scene covers the viewport at ${w}x${h}`);
 }
 await page.click('.winter-fullscreen');
 assert.equal(await page.evaluate(()=>!!document.fullscreenElement),true);
 assert.deepEqual(errors,[]);
 console.log('PASS: video scene plays and loops, countdown sits on the TV glass, waiting blink, reduced motion, no overflow, fullscreen, no runtime errors.');
 }finally{await browser.close();}
})();
