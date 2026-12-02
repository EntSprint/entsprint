// Isolated Chromium review. Never connects to the production backend or user storage.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const cp = require('node:child_process');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const sharp = require('sharp');
const root = path.resolve(__dirname, '..');
const phase = process.argv[2] || 'after';
assert.ok(['before', 'after', 'security'].includes(phase));
const source = phase === 'before' ? cp.execFileSync('git', ['show', '25ba680:index.html'], {cwd: root, maxBuffer: 8e6}) : fs.readFileSync(path.join(root, 'index.html'));
const out = path.join(root, 'docs', 'design-review', phase);
fs.mkdirSync(out, {recursive: true});
const widths = [320,360,375,390,412,430,768,1024,1440,1920];
const animals = ['monkey','fox','wolf','leopard','owl'];
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.mp3':'audio/mpeg'};
const server = http.createServer((req,res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/' || url.pathname === '/index.html') {res.setHeader('Content-Type', mime['.html']); return res.end(source);}
  if (url.pathname === '/config.js') {res.setHeader('Content-Type',mime['.js']); return res.end('window.ENTSPRINT_CONFIG={cloudEnabled:false};');}
  const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
  if (!file.startsWith(root + path.sep) || !/^(?:\/assets\/|\/(?:questions(?:-history-nct)?\.json|manifest\.json|(?:correct|wrong)-answer\.mp3)$)/.test(url.pathname) || !fs.existsSync(file)) {res.statusCode=404;return res.end();}
  res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream'); fs.createReadStream(file).pipe(res);
});
const summary = {phase,baseline:'25ba680',engine:'Local Chrome via Playwright',widths,network:'All nonlocal requests intercepted; cloudEnabled false; synthetic accounts only',screens:[],checks:[],flows:{},limitations:['No physical iOS/Android device, Safari or Firefox','No live Firebase Authentication, Firestore rules or production requests']};
async function measure(page,label,width) {
  console.log(`${phase}: ${width}px ${label}`);
  const sample = await page.evaluate(label => {
    const visible = el => !!el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[inert]');
    const overlays = [...document.querySelectorAll('dialog[open],.welcome-overlay.visible,.admin-overlay.visible,.public-profile-overlay.visible')];
    const scope = overlays.at(-1) || document;
    const targets = [...scope.querySelectorAll('button,input:not([type=hidden]):not([type=checkbox]),select,textarea,a[href],[role=button]')].filter(el => visible(el) && !el.disabled);
    const smallTargets = targets.filter(el => {const r=el.getBoundingClientRect();return r.width<43.9||r.height<43.9;}).map(el => ({id:el.id,cls:el.className,text:el.textContent.trim().slice(0,35),width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height}));
    const overflow = [...scope.querySelectorAll('main *,dialog[open] *,.welcome-overlay.visible *,.admin-overlay.visible *,.public-profile-overlay.visible *')].filter(visible).filter(el => {const r=el.getBoundingClientRect();return r.width>0&&(r.left < -1 || r.right > innerWidth+1) && !el.closest('.admin-table-wrap');}).map(el => el.id || String(el.className)).slice(0,12);
    return {label,width:innerWidth,scrollWidth:document.documentElement.scrollWidth,smallTargets,overflow};
  }, label);
  summary.screens.push(sample);
  if ([390,1440].includes(width)) {
    await page.evaluate(() => scrollTo(0,0));
    await sharp(await page.screenshot({fullPage:true,animations:'disabled'})).webp({quality:86}).toFile(path.join(out,`${label}-${width}.webp`));
    if(label.startsWith('character-'))await sharp(await page.locator('#avatarPage .mascot-preview-stage').screenshot({animations:'disabled'})).webp({quality:93}).toFile(path.join(out,`${label}-preview-${width}.webp`));
  }
  return sample;
}
async function ready(page) {
  await page.evaluate(async () => {
    await Promise.all([...mascotPortraitCache.values()]);
    await Promise.all([...document.images].filter(i=>i.src && i.loading !== 'lazy').map(i=>i.decode().catch(()=>{})));
    await new Promise(requestAnimationFrame);
  });
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin=`http://127.0.0.1:${server.address().port}`;
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try {
  for (const width of widths) {
   console.log(`${phase}: opening ${width}px`);
   const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:width<900});
   const page=await context.newPage(); const errors=[]; const requests=[];
   page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR: '+e.message);});
   await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin===origin || ['blob:','data:'].includes(url.protocol))return route.continue();
    requests.push(url.hostname);return route.fulfill({status:200,body:'',contentType:url.pathname.endsWith('.js')?'text/javascript':'text/css'});
   });
   await page.addInitScript(()=>{
    if(localStorage.getItem('gradeup_qa_seeded'))return;
    localStorage.setItem('ent_global_reset','fresh-start-2026-11-19');localStorage.setItem('ent_reset_welcome_v2','done');
    const profile={fullName:'Тестовый ученик',branch:'Тестовый филиал'};
    const account={...profile,coins:50,coinPurchases:{},coinClaims:{},avatarGrants:['wolf','leopard','owl'],learned:[],streaks:{},errors:0,timeSeconds:0,lessonStats:{},examResults:[],avatarConfig:{animal:'monkey',outfit:'hoodie_blue',pants:'jeans_blue',shoes:'sneakers_white',accessory:'none',bg:'navy'},bio:'Готовлюсь к ЕНТ. Повторяю материал каждый день.',combination:'Математика - Физика'};
    localStorage.setItem('ent_profile_v2',JSON.stringify(profile));localStorage.setItem('ent_session_v2',JSON.stringify(profile.fullName));localStorage.setItem('ent_accounts_v2',JSON.stringify([account]));
    localStorage.setItem('gradeup_qa_seeded','true');
   });
   await page.goto(origin,{waitUntil:'networkidle'});
   console.log(`${phase}: loaded ${width}px`);
   console.log(await page.evaluate(()=>({options:document.querySelectorAll('#optionsList .option').length,question:document.getElementById('questionText').textContent,body:document.body.dataset,auth:document.getElementById('welcomeOverlay').className})));
   await page.waitForFunction(()=>document.querySelectorAll('#optionsList .option').length>=4,null,{timeout:15000});
   await page.evaluate(()=>{shuffled=items=>[...items];displayedQuestions.clear();renderQuestion({...questions.find(q=>q.id==='u1-01')});});
   await ready(page); await measure(page,'practice',width);
   await page.evaluate(()=>renderQuestion({id:'visual-long',q:'Какое из перечисленных событий повлияло на формирование и дальнейшее развитие государственности на территории Казахстана? Объясните выбор, опираясь на содержание исторического источника.',options:['Образование Казахского ханства и объединение племён под властью Керея и Жанибека','Развитие торговых связей по маршрутам Великого шёлкового пути','Изменение административно-территориального устройства региона','Установление дипломатических отношений с соседними государствами'],answer:0,topic:'Длинный вопрос'}));
   await measure(page,'long-question',width);
   await page.click('#progressMode'); await measure(page,'progress',width);
   await page.click('#leadersNav'); await ready(page);await measure(page,'leaders',width);
   await page.click('#menuNav'); await ready(page);await measure(page,'profile',width);
   await page.click('#editProfileBtnMenu');await measure(page,'profile-editor',width);
   await page.click('#creatorNav');await measure(page,'reviews-empty',width);
   await page.evaluate(()=>{document.getElementById('reviewsList').innerHTML='<article class="review-card"><div class="review-header"><div class="review-name-row"><strong>Тестовый отзыв ученика</strong></div></div><p class="review-text">Удобно повторять даты и проверять себя перед тестом. Этот отзыв используется только для проверки локального интерфейса.</p><div class="review-rating">★★★★★</div></article>';});
   await measure(page,'reviews-filled',width);
   await page.click('#avatarNav');await ready(page);await measure(page,'avatar',width);
   for (const category of ['outfit','pants','shoes','accessory','bg']) {await page.click(`[data-category="${category}"]`);await ready(page);await measure(page,`shop-${category}`,width);}
   await page.evaluate(()=>showPublicProfile(null,getCurrentAccount()));await ready(page);await measure(page,'public-profile',width);
   await page.evaluate(()=>document.getElementById('publicProfileOverlay').classList.remove('visible'));
   await page.evaluate(()=>document.getElementById('finishConfirmDialog').showModal());await measure(page,'confirm',width);await page.evaluate(()=>document.getElementById('finishConfirmDialog').close());
   await page.evaluate(()=>{document.getElementById('adminOverlay').classList.add('visible');});await measure(page,'admin-signin',width);
   await page.evaluate(()=>{document.getElementById('adminPrompt').style.display='none';document.getElementById('adminPanel').style.display='block';document.getElementById('adminTableBody').innerHTML='<tr><td>Тестовый ученик с длинным именем</td><td>Тестовый филиал</td><td>24</td><td><div class="admin-actions"><button class="admin-action-btn change" type="button">Пароль</button><button class="admin-action-btn delete" type="button">Удалить</button></div></td></tr>';});await measure(page,'admin-table',width);
   await page.evaluate(()=>{document.getElementById('adminOverlay').classList.remove('visible');document.getElementById('adminPrompt').style.display='';document.getElementById('adminPanel').style.display='none';});
   await page.evaluate(()=>{document.getElementById('welcomeOverlay').classList.add('visible');document.getElementById('welcomeStep').style.display='';document.getElementById('registrationStep').style.display='none';});await measure(page,'welcome',width);
   await page.click('#welcomeContinueBtn');await page.click('#registerTab');await measure(page,'register',width);await page.click('#loginTab');await measure(page,'login',width);
   await page.evaluate(()=>document.getElementById('welcomeOverlay').classList.remove('visible'));
   await page.click('#practiceNav');await page.click('#examMode');await measure(page,'exam',width);
   await page.evaluate(()=>finishExam());await ready(page);await measure(page,'results',width);
   if ([390,1440].includes(width)) {
    await page.click('#avatarNav');
    for(const animal of animals) {
     await page.evaluate(animal=>{avatarDraft={...DEFAULT_AVATAR,animal};avatarCategory='animal';renderAvatarEditor();},animal);
     await ready(page);await measure(page,`character-${animal}`,width);
    }
   }
   if(phase==='after'&&width===390){
    await page.click('#practiceNav');await page.click('#learnMode');
    await page.evaluate(()=>{displayedQuestions.clear();renderQuestion({...questions.find(q=>q.id==='u1-01')});});
    const answer=await page.evaluate(()=>currentQuestion.answer);
    await page.locator('#optionsList .option').nth(answer).tap();
    assert.equal(await page.locator('#optionsList .correct').count(),1);summary.flows.touchAnswer=true;
    await page.click('#avatarNav');await page.click('[data-category="pants"]');
    const beforeCoins=await page.evaluate(()=>gradeWallet(getCurrentAccount()).coins);
    await page.locator('[data-item="shorts_charcoal"] button').tap();
    assert.equal(await page.evaluate(()=>gradeWallet(getCurrentAccount()).coins),beforeCoins-40);
    assert.ok(await page.evaluate(()=>getCurrentAccount().ownedItems.includes('shorts_charcoal')));
    await page.locator('[data-item="shorts_charcoal"] button').tap();await page.click('#saveAvatarBtn');
    assert.equal(await page.evaluate(()=>getCurrentAccount().avatarConfig.pants),'shorts_charcoal');summary.flows.purchaseAndSave={price:40,beforeCoins,afterCoins:beforeCoins-40};
    await page.click('[data-category="accessory"]');await page.locator('[data-item="crown"] button').tap();
    assert.ok((await page.locator('#avatarStatus').innerText()).includes('Не хватает'));assert.equal(await page.evaluate(()=>gradeWallet(getCurrentAccount()).coins),beforeCoins-40);summary.flows.insufficientFunds=true;
    await page.reload({waitUntil:'networkidle'});assert.equal(await page.evaluate(()=>getCurrentAccount().avatarConfig.pants),'shorts_charcoal');summary.flows.reloadPersistsInventory=true;
    await page.click('#menuNav');await page.click('#editProfileBtnMenu');await page.fill('#profileBioInputMenu','Синтетический профиль для локальной проверки');await page.click('#saveProfileBtnMenu');
    assert.equal(await page.evaluate(()=>getCurrentAccount().bio),'Синтетический профиль для локальной проверки');summary.flows.profileSaved=true;
    await page.evaluate(()=>showPublicProfile(null,getCurrentAccount()));await page.locator('#publicProfileCloseBtn').focus();await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(()=>document.getElementById('publicProfileOverlay').contains(document.activeElement)));await page.keyboard.press('Escape');
    assert.ok(!(await page.locator('#publicProfileOverlay').getAttribute('class')).includes('visible'));summary.flows.keyboardDialog=true;
    await page.click('#avatarNav');
    const session=await context.newCDPSession(page);const base=await page.evaluate(()=>({padding:parseFloat(getComputedStyle(document.querySelector('.app')).paddingBottom),nav:document.querySelector('.bottom-nav').getBoundingClientRect().height}));
    try{await session.send('Emulation.setSafeAreaInsets',{insets:{top:0,right:0,bottom:34,left:0}});const inset=await page.evaluate(()=>({padding:parseFloat(getComputedStyle(document.querySelector('.app')).paddingBottom),nav:document.querySelector('.bottom-nav').getBoundingClientRect().height}));assert.equal(inset.padding-base.padding,34);assert.equal(inset.nav-base.nav,34);summary.flows.safeArea={method:'Chromium CDP bottom inset',base,inset};await session.send('Emulation.setSafeAreaInsets',{insets:{top:0,right:0,bottom:0,left:0}});}catch(e){if(!e.message.includes("wasn't found"))throw e;summary.flows.safeArea={method:'Static CSS only; CDP unavailable'};}
    await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
    assert.ok(await page.evaluate(()=>document.querySelector('#avatarQuests').getBoundingClientRect().bottom<=document.querySelector('.bottom-nav').getBoundingClientRect().top));summary.flows.lastContentClearsNav=true;
    await session.send('Emulation.setPageScaleFactor',{pageScaleFactor:3});assert.equal(await page.evaluate(()=>visualViewport.scale),3);summary.flows.pinchZoom=300;await session.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});
    await page.click('#practiceNav');const trackSizes=[];for(const track of [1,2,3,0]){await page.click(`[data-history-track="${track}"]`);trackSizes.push(await page.evaluate(()=>baseQuestions.length));}assert.deepEqual(trackSizes,[500,2000,4000,50]);summary.flows.tracks=trackSizes;
    await page.route('**/questions.json',route=>route.fulfill({status:503,body:'Unavailable'}));await page.reload({waitUntil:'networkidle'});
    assert.ok((await page.locator('#questionText').innerText()).includes('Не удалось загрузить'));await measure(page,'load-error',width);
    await page.unroute('**/questions.json');await page.click('.question-retry');await page.waitForFunction(()=>document.querySelectorAll('#optionsList .option').length===4,null,{timeout:10000});assert.equal(await page.locator('#quiz').getAttribute('aria-busy'),'false');summary.flows.retryAfterFailure=true;
    let release;const delayed=new Promise(resolve=>{release=resolve;});await page.route('**/questions.json',async route=>{await delayed;await route.continue();});await page.reload({waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('#quiz').getAttribute('aria-busy'),'true');await measure(page,'loading',width);release();await page.waitForFunction(()=>document.querySelectorAll('#optionsList .option').length===4,null,{timeout:10000});await page.unroute('**/questions.json');summary.flows.loadingState=true;
    await page.click('#menuNav');await page.click('#resetProgressBtnMenu');await page.click('#genericCancelBtn');assert.equal(await page.evaluate(()=>getCurrentAccount().avatarConfig.pants),'shorts_charcoal');summary.flows.cancelReset=true;
    const soundBefore=await page.locator('#soundBtn').getAttribute('aria-label');await page.click('#soundBtn');assert.notEqual(await page.locator('#soundBtn').getAttribute('aria-label'),soundBefore);summary.flows.soundToggle=true;
    await page.click('#logoutAccountBtnMenu');await page.click('#welcomeContinueBtn');await page.click('#registerTab');await page.fill('#fullNameInput','Локальная Проверка');await page.fill('#registerPasswordInput','GradeUp-test-123');await page.selectOption('#branchSelect',{index:1});await page.click('#startLearningBtn');await page.waitForFunction(()=>getCurrentAccount()?.fullName==='Локальная Проверка',null,{timeout:10000});summary.flows.localRegistration=true;
    await page.click('#menuNav');await page.click('#logoutAccountBtnMenu');await page.click('#welcomeContinueBtn');await page.click('#loginTab');await page.fill('#loginNameInput','Локальная Проверка');await page.fill('#loginPasswordInput','GradeUp-test-123');await page.click('#loginBtn');await page.waitForFunction(()=>getCurrentAccount()?.fullName==='Локальная Проверка',null,{timeout:10000});summary.flows.localLogin=true;
    assert.ok(await page.evaluate(()=>loadJson(ACCOUNTS_STORAGE_KEY,[]).some(a=>a.fullName==='Тестовый ученик'&&a.avatarConfig.pants==='shorts_charcoal'&&gradeWallet(a).coins===10)));summary.flows.otherLocalAccountPreserved=true;
   }
   summary.checks.push({width,errors,externalHostsBlocked:[...new Set(requests)]});
   await context.close();
  }
 } finally {await browser.close();server.close();}
 fs.writeFileSync(path.join(out,'measurements.json'),JSON.stringify(summary,null,2)+'\n');
 const failures=summary.screens.filter(s=>s.scrollWidth>s.width||s.overflow.length||s.smallTargets.length);
 console.log(JSON.stringify({phase,screens:summary.screens.length,layoutFindings:failures.map(s=>({width:s.width,label:s.label,overflow:s.overflow,small:s.smallTargets})),errors:summary.checks.filter(c=>c.errors.length)},null,2));
 if(phase!=='before') {assert.equal(failures.length,0,'See measurements for layout or target failures');assert.ok(summary.checks.every(c=>c.errors.length===0),'Browser errors');}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
