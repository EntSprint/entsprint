const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
process.env.PLAYWRIGHT_BROWSERS_PATH ||= path.resolve(__dirname,'../.tools/pw-browsers');
const {chromium,firefox,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'.private/readiness-ui');
(async()=>{
 const presentation=process.argv.includes('--presentation');
 fs.mkdirSync(out,{recursive:true});const {createDemo}=await import('./serve-demo.mjs');const demo=await createDemo({presentation});
 await new Promise(resolve=>demo.server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+demo.server.address().port;
 const report={syntheticOnly:true,presentation,checks:[],errors:[],browsers:{}};
 const login = async (page, profile = 'free') => {
  await page.locator('#welcomeContinueBtn').click();
  await page.locator('#demoProfileSelect').selectOption(profile);
  await page.locator('#loginBtn').click();
  await page.waitForFunction(() => GradeUpSecurity.state?.uid);
  await page.locator('#welcomeOverlay').waitFor({state:'hidden'});
 };
 async function exerciseDemo(browser) {
  const page = await browser.newPage({viewport:{width:390,height:900}});
  page.on('pageerror',error=>report.errors.push({name:'chromium-flows',error:error.message}));
  const request = (action,payload) => page.evaluate(([name,params])=>GradeUpSecurity.request(name,params),[action,payload]);
  const openProfile = () => page.locator('#menuNav').click();
  const signOut = async () => { await openProfile(); await page.locator('#logoutAccountBtnMenu').click(); };
  try {
   await page.goto(origin);
   await login(page);
   await page.locator('#questionText').getByText(/Синтетическое задание/).waitFor();
   const mobile = await page.evaluate(async () => {
    const question = document.getElementById('questionText'), original = question.textContent;
    const stage = document.querySelector('#questionMascotRail .mascot-stage');
    question.textContent = (original + ' Удлинённый синтетический текст для мобильной проверки.').repeat(25);
    window.scrollBy(0, question.getBoundingClientRect().top + 200);
    await new Promise(requestAnimationFrame);
    const mascot = stage.getBoundingClientRect();
    const visible = mascot.top >= 0 && mascot.bottom < innerHeight && window.scrollY > 200;
    const separate = question.getBoundingClientRect().right < mascot.left &&
     document.getElementById('optionsList').getBoundingClientRect().right < mascot.left;
    question.textContent = original;
    window.scrollTo(0, 0);
    return {visible,separate};
   });
   assert.deepEqual(mobile,{visible:true,separate:true});
   await page.locator('#optionsList button').first().click();
   await page.locator('[data-history-track="1"]').click();
   await page.locator('#optionsList button').getByText('Красный').waitFor();
   await page.locator('button[data-subject="Мат. грамотность"]').click();
   await page.locator('#optionsList button').getByText('1',{exact:true}).first().waitFor();
   await page.locator('#examMode').click();
   await page.locator('#optionsList button').first().click();
   await page.locator('#finishTestBtn').click();
   await page.locator('#confirmFinishBtn').click();
   await page.locator('#results').waitFor();
   await page.locator('#progressMode').click();
   await page.locator('#progressPage').waitFor();
   await page.locator('#avatarNav').click();
   await page.locator('#avatarItems button').first().waitFor();
   if (presentation) {
    await page.locator('#avatarItems .demo-emblem').first().waitFor();
    const legacyAsset = await fetch(origin+'/assets/mascots-hd/monkey.webp');
    assert.equal(legacyAsset.headers.get('content-type'),'image/svg+xml');
    assert.equal((await fetch(origin+'/correct-answer.mp3')).status,404);
   }
   await page.locator('#leadersNav').click();
   await page.locator('#leaderboardListNew').getByText('Демо-ученик ULTRA').waitFor();
   const ranks = await page.locator('#leaderboardListNew .leaderboard-name-row strong').allTextContents();
   assert.match(ranks[0],/Демо-ученик ULTRA/);
   assert.match(ranks[1],/Демо-владелец/);
   assert.match(ranks[2],/Демо-ученик PRO/);
   assert.match((await request('getState',{})).profile.fullName,/FREE/);
   await assert.rejects(request('admin',{command:'list'}),/Demo operation failed/);
   const reviews = await page.evaluate(()=>GradeUpSecurity.reviews());
   assert.equal(reviews.length,1);
   assert.match(reviews[0].text,/синтетических/);
   await signOut();
   for (const [profile, tiers] of [['pro',['pro']],['ultra',['pro','ultra']]]) {
    await login(page,profile);
    assert.deepEqual((await request('getState',{})).paidBanks,tiers);
    await openProfile();
    await page.getByRole('button',{name:'Демо-тест PRO'}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Демо-тест ULTRA'}).isVisible(),profile==='ultra');
    await signOut();
   }
   await login(page,'owner');
   await openProfile();
   await page.getByRole('button',{name:'Управление учениками'}).click();
   const table = page.locator('#adminTableBody');
   await table.getByText('Демо-ученик FREE',{exact:true}).waitFor();
   await page.locator('#adminStudentFilter').fill('demo-free');
   await page.getByRole('button',{name:'Найти',exact:true}).click();
   await page.waitForFunction(()=>document.querySelectorAll('#adminTableBody tr').length===1);
   assert.equal(await table.locator('tr').count(),1);
   page.on('dialog',dialog=>dialog.accept(dialog.type()==='prompt'?'Проверка синтетического профиля':undefined));
   await table.getByRole('button',{name:'Профиль',exact:true}).click();
   await page.locator('#adminStudentDetails').waitFor();
   await table.getByRole('checkbox').check();
   await page.locator('#adminSubscriptionReason').fill('Проверка демонстрационного подарка');
   await page.locator('#adminSubscriptionForm button[type=submit]').click();
   await table.getByText(/Подарок PRO/).waitFor();
   await page.locator('#adminAuditPanel summary').click();
   await page.locator('#adminAuditEntries li').first().waitFor();
   assert.equal((await request('getState',{})).access.allAccess,true);
   report.flows={practice:true,program:true,math:true,exam:true,mobileMascot:true,progress:true,avatarShop:true,reviews:true,ownerTieBreak:true,tiers:true,adminSearch:true,profile:true,gift:true,audit:true};
  } finally { await page.close(); }
 }
 try{
 for(const [name,type]of Object.entries({chromium,firefox,webkit})){
  let browser;try{browser=await type.launch({headless:true,...(name==='chromium'?{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}:{})});}catch(e){report.browsers[name]='unavailable';continue;}
  report.browsers[name]='tested';
  try{for(const width of (name==='chromium'?[320,390,430,768,1024,1440]:[390,1440])){
   const page=await browser.newPage({viewport:{width,height:900}});page.on('pageerror',e=>report.errors.push({name,width,error:e.message}));
   const external = [];
   await page.route('**/*',route=>{
    if(new URL(route.request().url()).origin===origin||/^(data:|blob:)/.test(route.request().url())) return route.continue();
    external.push(new URL(route.request().url()).hostname); return route.abort();
   });
   await page.goto(origin);
   assert.equal(await page.evaluate(()=>GradeUpSecurity.state),null);
   await login(page);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await page.locator('#leadersNav').click();await page.locator('[data-filter="time"]').click();
   await page.evaluate(()=>startMode('learn'));await page.evaluate(()=>startMode('leaderboard'));
   assert.equal(await page.locator('[data-filter="time"]').getAttribute('aria-selected'),'true');
   await page.reload();await page.waitForFunction(()=>GradeUpSecurity.state?.uid);
   assert.equal(await page.locator('[data-filter="time"]').getAttribute('aria-selected'),'true');
   await page.locator('#menuNav').click();
   assert.equal(await page.getByRole('button',{name:'Управление учениками'}).isVisible(),false);
   await page.locator('#logoutAccountBtnMenu').click();
   await page.locator('#welcomeContinueBtn').click();
   assert.equal(await page.locator('#registerTab').isVisible(),false);
   const widths=await page.locator('#loginForm').evaluate(el=>({container:el.clientWidth,button:el.querySelector('#loginBtn').getBoundingClientRect().width}));assert.ok(widths.button>widths.container-12,'Login button occupies the form width');
   assert.equal(await page.locator('#loginPasswordInput').isVisible(),false);
   assert.equal(await page.locator('#securePasswordReset').isVisible(),false);
   assert.deepEqual(external,[]);
   if(name==='chromium'&&[390,1440].includes(width))await page.screenshot({path:path.join(out,(presentation?'presentation-':'')+'login-'+width+'.png')});
   report.checks.push({name,width,noOverflow:true,filterPreserved:true,closedRegistration:true,fullWidthLogin:true,noExternalRequests:true});await page.close();
  }
  if (name==='chromium') await exerciseDemo(browser);
  }finally{await browser.close();}
 }
 fs.writeFileSync(path.join(out,presentation?'presentation-results.json':'results.json'),JSON.stringify(report,null,2));assert.deepEqual(report.errors,[]);console.log(JSON.stringify(report));
 }finally{await demo.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
