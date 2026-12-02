// Isolated visual and interruption checks. Uses synthetic local rendering only.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),sharp=require('sharp');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/character-motion');fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 if(name==='/config.js'){res.setHeader('Content-Type','text/javascript');return res.end('window.ENTSPRINT_CONFIG={cloudEnabled:false};');}
 const file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
 if(!file.startsWith(root+path.sep)||!/^\/(?:index.html|assets\/|questions(?:-history-nct)?\.json|manifest.json|(?:correct|wrong)-answer.mp3)/.test(name==='/'?'/index.html':name)||!fs.existsSync(file)){res.statusCode=404;return res.end();}
 res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
const report={network:'Loopback only. No production credentials or data.',errors:[],actions:[],limitations:['Raster joints do not reconstruct hidden anatomy','No physical mobile, Safari or Firefox measurements']};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const context=await browser.newContext({viewport:{width:1420,height:460},reducedMotion:'no-preference'}),page=await context.newPage();
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.fulfill({status:200,body:''}));
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.goto(origin,{waitUntil:'networkidle'});
  await page.evaluate(()=>{
   document.body.innerHTML='<main id="motionReview"></main>';
   const style=document.createElement('style');style.textContent='body{margin:0;padding:20px;display:block;background:#0B0F19;color:#F8FAFC}#motionReview{display:flex;gap:16px;width:1380px}figure{margin:0;width:263px}figcaption{font:600 18px/1.5 Inter,Arial,sans-serif;margin-bottom:12px}.mascot-room.mascot-preview-stage{width:263px;height:300px;--room-sprite:80%}';document.head.appendChild(style);
   const names=['Абу','Ник','Акела','Диего','Букля'];
   ['monkey','fox','wolf','leopard','owl'].forEach((animal,i)=>{const card=document.createElement('figure');card.innerHTML='<figcaption>'+names[i]+'</figcaption><div class="mascot-stage mascot-room mascot-preview-stage"><span class="mascot-figure"></span></div>';motionReview.appendChild(card);renderMascotScene(card.querySelector('.mascot-stage'),{...DEFAULT_AVATAR,animal});});
  });
  await page.evaluate(async()=>{await Promise.all([...mascotPortraitCache.values()]);await new Promise(requestAnimationFrame);});
  await page.waitForTimeout(100);
  const target=page.locator('#motionReview');
  await page.evaluate(()=>document.getAnimations().forEach(a=>{a.pause();a.currentTime=0;}));
  await target.screenshot({path:path.join(out,'poses.png')});
  for(const action of ['hello','cheer','result-encourage','streak','result-win','reward','shock','super']){
   const signatures=await page.evaluate(action=>[...motionReview.querySelectorAll('.mascot-stage')].map(stage=>{
    restartMascotAnimation(stage,action==='shock'||action==='result-encourage'?'sad':'happy',true,action);clearTimeout(mascotReactionTimers.get(stage));
    return stage.getAnimations({subtree:true}).filter(a=>!a.animationName).map(a=>a.effect.getKeyframes().map(f=>f.transform||f.opacity));
   }),action);
   assert.equal(new Set(signatures.map(s=>JSON.stringify(s))).size,5,action+' must have five distinct joint performances');
   const frames=[];
   for(let t=0;t<=1500;t+=100){await page.evaluate(t=>document.getAnimations().forEach(a=>{a.pause();a.currentTime=t;}),t);frames.push(await target.screenshot());}
   const dimensions=await sharp(frames[0]).metadata(),width=dimensions.width,height=dimensions.height;
   const raw=await sharp({create:{width,height:height*frames.length,channels:4,background:'#0B0F19'}}).composite(frames.map((input,i)=>({input,top:i*height,left:0}))).raw().toBuffer();
   const animated=sharp(raw,{raw:{width,height:height*frames.length,channels:4,pageHeight:height}});
   await animated.webp({quality:80,loop:0,delay:100}).toFile(path.join(out,action+'.webp'));
   if(action==='super'){
    const resized=await Promise.all(frames.map(frame=>sharp(frame).resize({width:1000}).png().toBuffer()));
    const small=await sharp(resized[0]).metadata(),w=small.width,h=small.height;
    const pixels=await sharp({create:{width:w,height:h*frames.length,channels:4,background:'#0B0F19'}}).composite(resized.map((input,i)=>({input,top:i*h,left:0}))).raw().toBuffer();
    await sharp(pixels,{raw:{width:w,height:h*frames.length,channels:4,pageHeight:h}}).gif({loop:0,delay:Array(frames.length).fill(100),colours:128,keepDuplicateFrames:true}).toFile(path.join(out,'five-characters.gif'));
    assert.equal((await sharp(path.join(out,'five-characters.gif'),{animated:true}).metadata()).pages,frames.length,'GIF must contain all animation frames');
   }
   const chosen=[0,2,5,9,15];
   const strip=await sharp({create:{width,height:height*chosen.length,channels:4,background:'#0B0F19'}}).composite(chosen.map((f,i)=>({input:frames[f],top:i*height,left:0}))).png().toBuffer();
   await sharp(strip).resize({width:1000}).webp({quality:88}).toFile(path.join(out,action+'-filmstrip.webp'));
   report.actions.push({action,distinctPerformances:5,frames:frames.length,durationMs:1500});
  }
  report.interruption=await page.evaluate(()=>{
   const stage=motionReview.querySelector('.mascot-stage');restartMascotAnimation(stage,'happy',true,'hello');const previous=stage.getAnimations({subtree:true}).filter(a=>!a.animationName);restartMascotAnimation(stage,'sad',true,'shock');clearTimeout(mascotReactionTimers.get(stage));return previous.every(a=>a.playState==='idle');
  });assert.equal(report.interruption,true,'Prior joint animations must be cancelled');
  report.idle=await page.evaluate(()=>[...motionReview.querySelectorAll('.mascot-stage')].map(stage=>{
   restartMascotAnimation(stage,'idle',true);
   return {animal:stage.dataset.animal,blink:getComputedStyle(stage.querySelector('.mascot-eyelids')).animationName,tracks:stage.getAnimations({subtree:true}).filter(a=>!a.animationName).map(a=>a.effect.getKeyframes().map(f=>f.transform))};
  }));assert.equal(new Set(report.idle.map(x=>JSON.stringify(x.tracks))).size,5);assert.equal(new Set(report.idle.map(x=>x.blink)).size,5);
  await page.evaluate(()=>{motionReview.querySelector('.mascot-stage').style.translate='0 2000px';});
  await page.waitForFunction(()=>motionReview.querySelector('.mascot-stage').dataset.motionPaused==='true');
  report.offscreenPaused=await page.evaluate(()=>motionReview.querySelector('.mascot-stage').getAnimations({subtree:true}).every(a=>a.playState!=='running'));assert.equal(report.offscreenPaused,true);
  await page.evaluate(()=>{motionReview.querySelector('.mascot-stage').style.translate='';});
  await page.waitForFunction(()=>motionReview.querySelector('.mascot-stage').dataset.motionPaused==='false');
  report.hiddenEventPaused=await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));const paused=document.getAnimations().every(a=>a.playState!=='running');delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));return paused;});assert.equal(report.hiddenEventPaused,true);
  await page.evaluate(()=>[...motionReview.querySelectorAll('.mascot-stage')].forEach(stage=>{
   renderMascotScene(stage,{...DEFAULT_AVATAR,animal:stage.dataset.animal,outfit:Object.keys(AVATAR_CATALOG.outfit)[2],pants:Object.keys(AVATAR_CATALOG.pants)[1],shoes:Object.keys(AVATAR_CATALOG.shoes)[1],accessory:Object.keys(AVATAR_CATALOG.accessory)[1]});restartMascotAnimation(stage,'idle',true,'hello');clearTimeout(mascotReactionTimers.get(stage));stage.getAnimations({subtree:true}).forEach(a=>{a.pause();a.currentTime=300;});
  }));await page.evaluate(async()=>Promise.all([...mascotPortraitCache.values()]));await target.screenshot({path:path.join(out,'wardrobe-motion.png')});
  await page.emulateMedia({reducedMotion:'reduce'});
  report.reducedMotion=await page.evaluate(()=>{motionReview.querySelectorAll('.mascot-stage').forEach(stage=>{restartMascotAnimation(stage,'happy',true,'super');clearTimeout(mascotReactionTimers.get(stage));});return {jointAnimations:document.getAnimations().filter(a=>!a.animationName).length,cssAnimations:document.getAnimations().map(a=>a.animationName)};});
  assert.equal(report.reducedMotion.jointAnimations,0);assert.ok(report.reducedMotion.cssAnimations.every(name=>name==='mascotReactionFade'),'Reduced motion may only hide finished feedback without movement');
  await target.screenshot({path:path.join(out,'reduced-motion.png')});
  report.switchCharacter=await page.evaluate(()=>{const stage=motionReview.querySelector('.mascot-stage');renderMascotScene(stage,{...DEFAULT_AVATAR,animal:'owl',outfit:'sweater_gray',accessory:'glasses'});return stage.dataset.choreography==='owl'&&stage.querySelectorAll('.mascot-rig').length===1;});assert.equal(report.switchCharacter,true);
  assert.deepEqual(report.errors,[]);
 }finally{await browser.close();server.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2)+'\n');}
 console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
