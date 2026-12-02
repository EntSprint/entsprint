// Actual rig render, every wardrobe combination, scale and animation review in isolated Chrome.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),sharp=require('sharp');
const root=path.resolve(__dirname,'..'),capture=process.env.GRADEUP_MASCOT_SCREENSHOTS!=='0';
const out=capture?path.join(root,'docs','design-review',process.env.GRADEUP_REVIEW_PHASE==='security'?'security-mascots':'mascots'):path.join(root,'.private','gradeup-mascot-verification');
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');const file=path.resolve(root,'.'+url.pathname);
 if(url.pathname==='/config.js'){res.setHeader('Content-Type','text/javascript');return res.end('window.ENTSPRINT_CONFIG={cloudEnabled:false};');}
 if(url.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(fs.readFileSync(path.join(root,'index.html')));}
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!/^\/(?:assets\/|questions(?:-history-nct)?\.json$|manifest\.json$|(?:correct|wrong)-answer\.mp3$)/.test(url.pathname)){res.statusCode=404;return res.end();}
 res.setHeader('Content-Type',({'.webp':'image/webp','.png':'image/png','.json':'application/json','.js':'text/javascript','.mp3':'audio/mpeg'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
const report={engine:'Local Chrome / Playwright',scales:[100,200,300],animals:[],combinations:0,reactions:[],devicePixelRatios:[],errors:[],network:'Production config replaced with cloudEnabled:false; all external requests blocked',limits:['1254px raster masters, not vectors','Hidden anatomy under source clothing is not reconstructed','No physical devices, Safari or Firefox']};
async function waitArt(page){await page.evaluate(async()=>{await Promise.all([...mascotPortraitCache.values()]);await new Promise(requestAnimationFrame);});}
async function shot(page,name){if(capture)await sharp(await page.screenshot({fullPage:true})).webp({quality:93}).toFile(path.join(out,name+'.webp'));}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const context=await browser.newContext({viewport:{width:1660,height:1000},reducedMotion:'reduce'}),page=await context.newPage();
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.fulfill({status:200,body:''}));
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('ent_global_reset','fresh-start-2026-11-19');localStorage.setItem('ent_reset_welcome_v2','done');});
  await page.goto(origin,{waitUntil:'networkidle'});
  report.welcomeReducedMotion=await page.evaluate(()=>getComputedStyle(document.querySelector('#welcomeCharacter img')).animationName);
  assert.equal(report.welcomeReducedMotion,'none');
  await page.evaluate(()=>{
   document.querySelectorAll('.welcome-overlay,.admin-overlay,.public-profile-overlay').forEach(el=>el.remove());
   document.body.innerHTML='<main id="artReview"></main>';
   const style=document.createElement('style');style.textContent='body{display:block;margin:0;padding:24px;font:14px/1.5 Inter,Arial,sans-serif}#artReview{display:flex;gap:24px;align-items:start;flex-wrap:wrap}.art-sample{flex:none}.art-label{margin-bottom:12px;color:#AAB8CD}.art-sample .mascot-room{--room-sprite:96%;max-width:none;aspect-ratio:1}.art-sample.light .mascot-room{background:#F3F6FC;box-shadow:none}.art-sample.light .mascot-room::before{background:none}';document.head.appendChild(style);
   window.artStage=(config,size,label,light=false)=>{const card=document.createElement('div');card.className='art-sample'+(light?' light':'');const caption=document.createElement('div');caption.className='art-label';caption.textContent=label;const stage=document.createElement('div');stage.className='mascot-stage mascot-room mascot-preview-stage';stage.style.width=size+'px';stage.style.height=size+'px';stage.innerHTML='<span class="mascot-figure"></span>';card.append(caption,stage);document.getElementById('artReview').appendChild(card);renderMascotScene(stage,config);return stage;};
  });
  for(const animal of ['monkey','fox','wolf','leopard','owl']){
   console.log('Reviewing '+animal);
   await page.evaluate(animal=>{artReview.replaceChildren();for(const scale of [1,2,3])artStage({...DEFAULT_AVATAR,animal},256*scale,`${animal} - ${scale*100}%`);},animal);
   await waitArt(page);await shot(page,animal+'-scales');
   await page.evaluate(animal=>{artReview.replaceChildren();artStage({...DEFAULT_AVATAR,animal},512,`${animal} - alpha on light`,true);},animal);
   await waitArt(page);await shot(page,animal+'-light');
   await page.evaluate(animal=>{
    artReview.replaceChildren();
    for(const category of ['outfit','pants','shoes','accessory','bg'])for(const [item,meta]of Object.entries(AVATAR_CATALOG[category]))artStage({...DEFAULT_AVATAR,animal,[category]:item},176,`${meta.name} (${item})`);
   },animal);await waitArt(page);await shot(page,animal+'-wardrobe');
   report.animals.push({animal,scalesCaptured:capture,lightBackgroundCaptured:capture,allItemsCaptured:capture});
  }
  report.combinations=await page.evaluate(async()=>{
   artReview.replaceChildren();let count=0;
   for(const animal of Object.keys(AVATAR_CATALOG.animal))for(const outfit of Object.keys(AVATAR_CATALOG.outfit))for(const pants of Object.keys(AVATAR_CATALOG.pants))for(const shoes of Object.keys(AVATAR_CATALOG.shoes))for(const accessory of Object.keys(AVATAR_CATALOG.accessory))for(const bg of Object.keys(AVATAR_CATALOG.bg)){
    const stage=artStage({animal,outfit,pants,shoes,accessory,bg},80,'');count++;
    if(!stage.querySelector('.mascot-rig .mascot-head')||!stage.querySelector('.mascot-rig .mascot-arm')||!stage.querySelector('.mascot-rig .mascot-pants')||!stage.querySelector('.mascot-rig .mascot-shoes'))throw Error('Missing layer');
    if(count%50===0){await Promise.all([...mascotPortraitCache.values()]);await new Promise(requestAnimationFrame);for(const image of artReview.querySelectorAll('.mascot-rig image'))if(!image.getAttribute('href')?.includes('/mascots-hd/'))throw Error('HD source missing');artReview.replaceChildren();}
   }
   artReview.replaceChildren();return count;
  });
  assert.equal(report.combinations,6750);
  await page.emulateMedia({reducedMotion:'no-preference'});
  for(const animal of ['monkey','fox','wolf','leopard','owl']){
   const states=await page.evaluate(animal=>{
    artReview.replaceChildren();const actions=['hello','tap','shock','cheer','bounce','result-win','result-nod','result-encourage',AVATAR_CATALOG.animal[animal].wrongAction,AVATAR_CATALOG.animal[animal].correctAction].filter(Boolean);
    const results=[];
    for(const action of actions){const stage=artStage({...DEFAULT_AVATAR,animal},256,action);stage.style.setProperty('--room-sprite','76%');const mood=['shock','howl','ice-recoil','scroll'].includes(action)?'sad':action==='hello'||action==='tap'?'idle':'happy';restartMascotAnimation(stage,mood,true,action);clearTimeout(mascotReactionTimers.get(stage));const animations=stage.getAnimations({subtree:true});for(const a of animations){a.pause();a.currentTime=350;}results.push({animal,action,animationNames:animations.map(a=>a.animationName),electric:!!stage.querySelector('.mascot-electric')});if(mood==='sad'&&!stage.querySelector('.mascot-electric'))throw Error('Lost electric reaction');}
    const stage=artStage({...DEFAULT_AVATAR,animal},256,'scared');restartMascotAnimation(stage,'scared',true);for(const a of stage.getAnimations({subtree:true})){a.pause();a.currentTime=350;}
    return results;
   },animal);
   await waitArt(page);await shot(page,animal+'-reactions');report.reactions.push(...states);
  }
  await page.evaluate(()=>{artReview.replaceChildren();artStage({...DEFAULT_AVATAR,animal:'monkey',outfit:'tshirt_white'},512,'hello - separate head and arm for an alternate outfit');restartMascotAnimation(artReview.querySelector('.mascot-stage'),'idle',true,'hello');clearTimeout(mascotReactionTimers.get(artReview.querySelector('.mascot-stage')));});
  const frameBuffers=[];
  for(const time of [0,350,700]){await page.evaluate(time=>document.getAnimations().forEach(a=>{a.pause();a.currentTime=time;}),time);const buffer=await page.locator('#artReview').screenshot();frameBuffers.push(buffer);await sharp(buffer).webp({quality:93}).toFile(path.join(out,`hello-frame-${time}.webp`));}
  assert.ok(!frameBuffers[0].equals(frameBuffers[1])&&!frameBuffers[1].equals(frameBuffers[2]),'Hello must move between captured keyframes');
  report.helloKeyframes=[0,350,700];
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{artReview.replaceChildren();const stage=artStage(DEFAULT_AVATAR,300,'reduced motion');restartMascotAnimation(stage,'sad',true,'shock');clearTimeout(mascotReactionTimers.get(stage));});
  report.reducedMotion=await page.evaluate(()=>({spatialAnimations:document.getAnimations().filter(a=>/Wave|Electric|Shock|Blink|Shiver|Read|Bounce|Cheer|Howl|Wing|Recoil/.test(a.animationName)).map(a=>a.animationName),mood:artReview.querySelector('.mascot-stage').dataset.mood}));
  assert.deepEqual(report.reducedMotion.spatialAnimations,[]);
  for(const dpr of [1,2,3]){
   const retina=await browser.newContext({viewport:{width:390,height:900},deviceScaleFactor:dpr,reducedMotion:'reduce'});
   await retina.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.fulfill({status:200,body:''}));
   const p=await retina.newPage();
   await p.addInitScript(()=>{localStorage.setItem('ent_global_reset','fresh-start-2026-11-19');localStorage.setItem('ent_reset_welcome_v2','done');});
   await p.goto(origin,{waitUntil:'networkidle'});
   await p.evaluate(()=>{document.getElementById('welcomeOverlay').classList.remove('visible');document.body.dataset.tab='avatar';avatarDraft={...DEFAULT_AVATAR};avatarCategory='animal';renderAvatarEditor();});
   await waitArt(p);
   const source=await p.locator('#avatarPage .mascot-preview-stage .mascot-rig image').getAttribute('href');
   assert.ok(source.includes('/mascots-hd/monkey.webp'));
   report.devicePixelRatios.push({dpr,source,visiblePreview:true});
   await sharp(await p.screenshot({animations:'disabled'})).webp({quality:90}).toFile(path.join(out,`dpr-${dpr}.webp`));
   await retina.close();
  }
  assert.deepEqual(report.errors,[]);
 }finally{await browser.close();server.close();fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(report,null,2)+'\n');}
 console.log(JSON.stringify({combinations:report.combinations,reactions:report.reactions.length,animals:report.animals.length,errors:report.errors}));
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
