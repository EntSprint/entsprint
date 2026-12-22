// Local-only visual review. Install playwright/sharp outside the repository and set NODE_PATH.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const cp = require('node:child_process');
const { chromium } = require('playwright');
const sharp = require('sharp');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const phase = process.argv[2] || 'after';
if (!['before', 'after'].includes(phase)) throw Error('Expected before or after');
const source = phase === 'before' ? cp.execFileSync('git', ['show', '404585e:index.html'], {cwd:root,maxBuffer:8e6}) : fs.readFileSync(path.join(root,'index.html'));
const output = path.join(root,'docs','mobile-review');
const raw = path.join(require('node:os').tmpdir(),'gradeup-review',phase);
fs.mkdirSync(output,{recursive:true}); fs.mkdirSync(raw,{recursive:true});
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.mp3':'audio/mpeg'};
const server = http.createServer((req,res)=>{
  const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if (pathname === '/' || pathname === '/index.html') {res.setHeader('Content-Type',mime['.html']);return res.end(source);}
  if (pathname === '/config.js') {res.setHeader('Content-Type',mime['.js']);return res.end('window.ENTSPRINT_CONFIG={cloudEnabled:false};');}
  const file = path.resolve(root,'.'+pathname);
  if (!file.startsWith(root+path.sep) || (!pathname.startsWith('/assets/') && !/^\/(?:questions(?:-history-nct)?\.json|(?:correct|wrong)-answer\.mp3|manifest\.json)$/.test(pathname)) || !fs.existsSync(file)) {res.statusCode=404;return res.end();}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
const widths = [320,360,375,390,412,430,768,1440];
const results = [];
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  try {
    for (const width of widths) {
      const context = await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:width<900});
      const page = await context.newPage(); const errors=[]; const external=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*', route=>{
        const url = new URL(route.request().url());
        if (url.origin === origin || ['data:','blob:'].includes(url.protocol)) return route.continue();
        external.push(url.hostname);
        return route.fulfill({status:200,contentType:url.pathname.endsWith('.js')?'text/javascript':'text/css',body:''});
      });
      await page.addInitScript(()=>{
        localStorage.setItem('ent_global_reset','fresh-start-2026-11-19');localStorage.setItem('ent_reset_welcome_v2','done');
        const profile={fullName:'Тестовый ученик',branch:'Тестовый филиал'};
        const account={...profile,coins:50,coinPurchases:{},coinClaims:{},learned:[],streaks:{},errors:0,timeSeconds:0,lessonStats:{},examResults:[],avatarConfig:{animal:'monkey',outfit:'hoodie_blue',pants:'jeans_blue',shoes:'sneakers_white',accessory:'none',bg:'navy'}};
        localStorage.setItem('ent_profile_v2',JSON.stringify(profile));localStorage.setItem('ent_session_v2',JSON.stringify(profile.fullName));localStorage.setItem('ent_accounts_v2',JSON.stringify([account]));
      });
      await page.goto(origin,{waitUntil:'networkidle'});
      await page.waitForFunction(()=>document.querySelectorAll('#optionsList .option').length === 4);
      if (phase === 'after') await page.click('#studyChoice [data-pace=fast]');
      // Fixed real question and ordering for comparable screenshots. No fixture reaches Firebase.
      await page.evaluate(()=>{shuffled = items => [...items]; displayedQuestions.clear(); renderQuestion({...questions.find(q=>q.id==='u1-01')});});
      await page.evaluate(()=>document.getAnimations().forEach(a=>a.pause()));
      const measure = async label=>page.evaluate(label=>{
        const rect = el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,right:r.right};};
        const visible=el=>!!(el.getClientRects().length && getComputedStyle(el).visibility!=='hidden');
        const small=[...document.querySelectorAll('button,input:not([type=checkbox]),select,textarea')].filter(el=>visible(el)&&!el.disabled).map(el=>({id:el.id,text:el.textContent.trim().slice(0,45),...rect(el)})).filter(r=>r.width<43.9||r.height<43.9);
        const overflow=[...document.querySelectorAll('main *')].filter(visible).filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&(r.right>innerWidth+1||r.left < -1);}).map(el=>el.id||el.className).slice(0,12);
        return {label,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow,smallTargets:small,fontFamily:getComputedStyle(document.body).fontFamily,question:rect(document.querySelector('#questionText')),card:rect(document.querySelector('#card')),nav:rect(document.querySelector('.bottom-nav')),visibleBalances:[...document.querySelectorAll('.coin-balance')].filter(visible).map(el=>el.id)};
      },label);
      const practice=await measure('practice');
      await page.screenshot({path:path.join(raw,`practice-${width}.png`),fullPage:true});
      if(width===390) await page.screenshot({path:path.join(output,`${phase}-practice-390.png`),fullPage:true});
      await page.click('#avatarNav');
      await page.waitForFunction(()=>document.body.dataset.tab==='avatar'&&document.querySelector('#avatarItems .mascot-rig image')?.getAttribute('href'));
      await page.evaluate(()=>{document.getAnimations().forEach(a=>a.pause());scrollTo(0,0);});
      const avatar=await measure('avatar');
      await page.screenshot({path:path.join(raw,`avatar-${width}.png`),fullPage:true});
      if(width===390) await page.screenshot({path:path.join(output,`${phase}-avatar-390.png`),fullPage:true});
      // The final content must be scrollable clear of fixed navigation.
      await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
      const bottom=await page.evaluate(()=>({status:document.querySelector('#questStatus').getBoundingClientRect().bottom,nav:document.querySelector('.bottom-nav').getBoundingClientRect().top}));
      await page.click('#practiceNav');await page.click('#progressMode');
      const progress=await measure('progress');
      await page.click('#leadersNav');const leaders=await measure('leaders');
      await page.click('#menuNav');const profile=await measure('profile');
      await page.click('#creatorNav');const creator=await measure('creator');
      let interactions=null;
      if(phase==='after'&&width===390){
        const cdp = await context.newCDPSession(page);
        let safeArea;
        try {
          await cdp.send('Emulation.setSafeAreaInsets',{insets:{top:0,left:0,right:0,bottom:34}});
          safeArea=await page.evaluate(()=>({navHeight:document.querySelector('.bottom-nav').getBoundingClientRect().height,padding:parseFloat(getComputedStyle(document.querySelector('.app')).paddingBottom)}));
          safeArea.method='Chromium safe area emulation';
          assert.equal(safeArea.navHeight,102);assert.equal(safeArea.padding,118);
          await cdp.send('Emulation.setSafeAreaInsets',{insets:{top:0,left:0,right:0,bottom:0}});
        } catch(error) {
          if(!error.message.includes("wasn't found"))throw error;
          safeArea={method:'Static CSS review only; browser safe-area emulation unavailable',testedBottomInset:0,expectedAt34:{navHeight:102,padding:118}};
        }
        await page.click('#practiceNav');
        const trackSizes=[];
        for(const track of [1,2,3,0]){
          await page.click(`[data-history-track="${track}"]`);
          trackSizes.push(await page.evaluate(()=>baseQuestions.length));
        }
        assert.deepEqual(trackSizes,[500,2000,4000,50]);
        await page.evaluate(()=>{renderQuestion({...questions.find(q=>q.id==='nct-altyn-01-23')});});
        assert.ok((await page.locator('#optionsList').innerText()).includes('Бегазы'));
        const correct=await page.evaluate(()=>currentQuestion.answer);
        await page.locator('#optionsList .option').nth(correct).click();
        assert.equal(await page.locator('#optionsList .correct').count(),1);
        await page.click('#avatarNav');
        await page.click('[data-category="outfit"]');
        await page.locator('[data-item="tshirt_white"] button').click();
        await page.click('#saveAvatarBtn');
        assert.equal(await page.evaluate(()=>getCurrentAccount().avatarConfig.outfit),'tshirt_white');
        // Load every character/outfit combination through the real rendering function.
        const rigs=await page.evaluate(async()=>{
          const root=document.createElement('div');document.body.appendChild(root);
          const stages=[];
          for(const animal of Object.keys(AVATAR_CATALOG.animal))for(const outfit of Object.keys(AVATAR_CATALOG.outfit)){
            const stage=document.createElement('div');stage.className='mascot-stage mascot-room mascot-thumbnail-stage';
            stage.innerHTML='<span class="mascot-figure"></span>';root.appendChild(stage);
            renderMascotScene(stage,{...DEFAULT_AVATAR,animal,outfit});stages.push(stage);
          }
          await Promise.all([...mascotPortraitCache.values()]);
          await new Promise(requestAnimationFrame);
          const count=stages.filter(stage=>stage.querySelector('.mascot-rig image')?.getAttribute('href')).length;
          root.remove();return count;
        });
        assert.equal(rigs,25);
        interactions={safeArea,trackSizes,expandedAnswerClicked:true,outfitSaved:true,rigs};
      }
      if(phase==='after'){
        for(const sample of [practice,avatar,progress,leaders,profile,creator]){
          assert.equal(sample.scrollWidth<=width,true,`${width} ${sample.label} document overflow`);
          assert.deepEqual(sample.overflow,[],`${width} ${sample.label} child overflow`);
          assert.deepEqual(sample.smallTargets,[],`${width} ${sample.label} small targets`);
        }
        assert.equal(avatar.visibleBalances.length,1);
        if(width<900)assert.ok(bottom.status<bottom.nav,'Final content clears navigation');
        assert.deepEqual(errors,[]);
      }
      results.push({width,practice,avatar,bottom,progress,leaders,profile,creator,interactions,errors,externalHostsBlocked:[...new Set(external)]});
      await context.close();
    }
    for (const surface of ['practice','avatar']) {
      const tiles=[]; const tileWidth=240; const tileHeight=760;
      for(const [i,width] of widths.entries()){
        const screenshot=await sharp(path.join(raw,`${surface}-${width}.png`)).resize({width:tileWidth}).toBuffer();
        const m=await sharp(screenshot).metadata();
        const crop=await sharp(screenshot).extract({left:0,top:0,width:tileWidth,height:Math.min(tileHeight-30,m.height)}).toBuffer();
        const label=Buffer.from(`<svg width="240" height="30"><rect width="240" height="30" fill="#111827"/><text x="12" y="21" font-size="16" fill="#F8FAFC">${phase} ${width}px</text></svg>`);
        tiles.push({input:label,left:(i%4)*tileWidth,top:Math.floor(i/4)*tileHeight},{input:crop,left:(i%4)*tileWidth,top:Math.floor(i/4)*tileHeight+30});
      }
      await sharp({create:{width:tileWidth*4,height:tileHeight*2,channels:4,background:'#0B0F19'}}).composite(tiles).png().toFile(path.join(output,`${phase}-${surface}-all-widths.png`));
    }
    fs.writeFileSync(path.join(output,`${phase}-measurements.json`),JSON.stringify(results,null,2)+'\n');
    console.log(JSON.stringify(results.map(r=>({width:r.width,errors:r.errors,overflow:r.practice.overflow,smallTargets:r.practice.smallTargets.map(t=>t.id||t.text),balances:r.avatar.visibleBalances,bottom:r.bottom})),null,2));
  } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
