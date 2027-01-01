// Real browser + Auth/Firestore/Functions emulators. No production requests are allowed.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'.private/security-review');
const backendRequire=require('node:module').createRequire(path.join(root,'functions/package.json'));
const {getAuth}=backendRequire('firebase-admin/auth'),{getFirestore}=backendRequire('firebase-admin/firestore');
const {initializeApp}=backendRequire('firebase-admin/app');
module.exports=async function reviewSecurity(){
 if(!/^(127\.0\.0\.1|localhost):9099$/.test(process.env.FIREBASE_AUTH_EMULATOR_HOST||''))throw Error('Auth emulator required');
 try{initializeApp({projectId:'demo-gradeup-security'});}catch{}
 const auth=getAuth(),db=getFirestore();fs.mkdirSync(out,{recursive:true});
 const email='browser@gradeup.test',password='Synthetic-browser-password-123!';
 let user;try{user=await auth.getUserByEmail(email);}catch{user=await auth.createUser({uid:'synthetic-browser-owner',email,password,emailVerified:true});}
 await auth.setCustomUserClaims(user.uid,{admin:true});
 const report={environment:'demo-gradeup-security',checks:[],errors:[],cspViolations:[],externalRequestsBlocked:[]};
 const config={arenaEnabled:true,cloudEnabled:false,secureBackendEnabled:true,firebase:{apiKey:'demo-key',projectId:'demo-gradeup-security',authDomain:'demo-gradeup-security.firebaseapp.com'},region:'europe-west1',emulator:true};
 const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname==='/config.js'){res.setHeader('Content-Type','text/javascript');return res.end('window.ENTSPRINT_CONFIG='+JSON.stringify(config));}
  const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!/^\/(index\.html|assets\/|questions(?:-history-nct)?\.json|manifest\.json|(?:correct|wrong)-answer\.mp3)/.test(pathname==='/'?'/index.html':pathname)){res.statusCode=404;return res.end();}
  res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin=`http://127.0.0.1:${server.address().port}`;
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900}}),page=await context.newPage();
  await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname==='127.0.0.1'||['blob:','data:'].includes(url.protocol))return route.continue();report.externalRequestsBlocked.push(url.hostname);return route.fulfill({status:200,body:''});});
  page.on('pageerror',error=>report.errors.push(error.message));
  await page.exposeFunction('recordCspViolation',value=>report.cspViolations.push(value));
  await page.addInitScript(()=>{
   document.addEventListener('securitypolicyviolation',event=>window.recordCspViolation({directive:event.effectiveDirective,blocked:event.blockedURI}));
   localStorage.setItem('ent_reset_welcome_v2','done');localStorage.setItem('ent_global_reset','fresh-start-2026-11-19');
   // Malicious local session never grants Firebase identity or imports legacy ownership.
   localStorage.setItem('ent_profile_v2',JSON.stringify({fullName:'Forged local user',branch:'Test'}));localStorage.setItem('ent_session_v2','forged');
   localStorage.setItem('ent_accounts_v2',JSON.stringify([{fullName:'Forged local user',branch:'Test',coins:999999,avatarGrants:['owl'],learned:['legacy-must-stay'],examResults:[{score:99}]}]));
  });
  await page.goto(origin,{waitUntil:'networkidle'});await page.waitForFunction(()=>questions.length>0);
  assert.equal(await page.evaluate(()=>GradeUpSecurity.user),null);
  assert.equal(await page.evaluate(()=>GradeUpSecurity.request('getState').then(()=>false,()=>true)),true);report.checks.push('Forged localStorage cannot authenticate or call backend');
  // Use the rendered email login, not a mocked bridge.
  await page.evaluate(()=>{document.getElementById('welcomeOverlay').classList.add('visible');showAuthForm('login');document.getElementById('welcomeStep').style.display='none';document.getElementById('registrationStep').style.display='block';});
  await page.fill('#secureEmailInput',email);await page.fill('#loginPasswordInput',password);await page.click('#loginBtn');
  await page.waitForFunction(()=>GradeUpSecurity.state?.uid,null,{timeout:15000});
  assert.equal(await page.evaluate(()=>getProfile().uid),user.uid);assert.equal(await page.evaluate(()=>getCurrentAccount().coins),50);
  assert.ok(!(await page.evaluate(()=>getCurrentAccount().ownedItems)).includes('owl'));report.checks.push('Verified email login owns only its UID state; legacy grants never imported');
  assert.equal(await page.evaluate(()=>GradeUpSecurity.state.access.allAccess),true);
  // Two independent Firebase sessions against the real local callable.
  const peerEmail='arena-peer@gradeup.test';
  await auth.createUser({uid:'synthetic-arena-peer',email:peerEmail,password,emailVerified:true});
  const peerContext=await browser.newContext({viewport:{width:360,height:740}});
  try {
   await peerContext.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
   const peer=await peerContext.newPage();
   peer.on('pageerror',e=>report.errors.push(e.message));
   await peer.goto(origin,{waitUntil:'networkidle'});
   await peer.evaluate(()=>{document.getElementById('welcomeOverlay').classList.add('visible');showAuthForm('login');document.getElementById('welcomeStep').style.display='none';document.getElementById('registrationStep').style.display='block';});
   await peer.fill('#secureEmailInput',peerEmail);await peer.fill('#loginPasswordInput',password);await peer.click('#loginBtn');
   await peer.waitForFunction(()=>GradeUpSecurity.state?.uid);
   const both=fn=>Promise.all([page,peer].map(fn));
   await both(async p=>{await p.click('#arenaNav');await p.getByText('Newton · Пол - лава онлайн',{exact:true}).click()});
   for(let i=0;i<3;i++){
    await both(async(p,n)=>{
     await p.waitForFunction(i=>document.querySelector('.ga-scores span')?.textContent.startsWith(i+' из 3'),i+1,{timeout:22000});
     const q=await p.locator('.ga-question').first().innerText();
     const option='ABCD'[(Number(q.split(' ').at(-1))+n)%4];
     await p.getByRole('button',{name:option,exact:true}).click({timeout:5000});
     await p.getByText('Ответ принят',{exact:true}).waitFor({timeout:6500});
    });
   }
   await both(async(p,n)=>{
    await p.waitForSelector('.ga-result',{timeout:20000});
    assert.equal(await p.innerText('.ga-result'),n?'0 : 6':'6 : 0');
    await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(()=>GradeUpSecurity.state.wallet.coins),50);
   });
   report.checks.push('Two independent authenticated players share server-scored rounds without wallet changes');
  } finally {await peerContext.close();}
  await page.click('#menuNav');
  assert.equal(await page.locator('#menuProfileName .owner-tag').innerText(),'ADMIN');
  await page.getByRole('button',{name:'Управление учениками'}).click();
  await page.waitForFunction(()=>document.querySelectorAll('#adminTableBody tr').length>=2);
  await page.locator('#adminStudentFilter').fill('Проверка имени');
  assert.equal(await page.locator('#adminTableBody tr').count(),1);
  page.once('dialog', dialog=>dialog.accept('Синтетическая проверка просмотра'));
  await page.locator('#adminTableBody').getByRole('button',{name:'Профиль',exact:true}).click();
  await page.locator('#adminStudentDetails').getByText('Проверка имени',{exact:true}).waitFor();
  assert.match(await page.locator('#adminStudentDetails').innerText(),/GradeCoins/);
  await page.locator('#adminAuditPanel summary').click();
  await page.locator('#adminAuditEntries').getByText('Синтетическая проверка просмотра',{exact:false}).waitFor();
  assert.equal(await page.locator('#adminTableBody td:nth-child(2)').evaluate(cell=>{
    const status=document.createRange();status.selectNodeContents(cell);return status.getClientRects().length;
  }),1);
  await page.screenshot({path:path.join(out,'secure-admin-390.png'),fullPage:true});
  await page.setViewportSize({width:1440,height:900});
  assert.ok(await page.locator('#adminOverlay').isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:path.join(out,'secure-admin-1440.png'),fullPage:true});
  await page.locator('#adminCloseBtn').click();
  const ownerProjection = (await db.doc(`publicProfiles/${user.uid}`).get()).data();
  assert.equal(ownerProjection.owner, true);
  await Promise.all([
    db.doc(`publicProfiles/${user.uid}`).update({learned:20,timeSeconds:60,examResults:[{score:90}]}),
    db.doc('publicProfiles/regular-above').set({...ownerProjection,uid:'regular-above',owner:false,fullName:'Выше владельца',learned:21,timeSeconds:61,examResults:[{score:91}]}),
    db.doc('publicProfiles/regular-tie').set({...ownerProjection,uid:'regular-tie',owner:false,fullName:'Александр',learned:20,timeSeconds:60,examResults:[{score:90}]})
  ]);
  await page.click('#leadersNav');
  await page.waitForFunction(()=>window.__verifiedLeaders?.some(entry=>entry.key==='regular-tie'));
  const fixtures = ['regular-above',user.uid,'regular-tie'];
  for(const metric of ['learned','time','exam']){
    await page.locator(`[data-filter="${metric}"]`).click();
    const ranks=await page.locator('#leaderboardListNew [data-profile-key]').evaluateAll(rows=>rows.map(row=>row.dataset.profileKey));
    assert.deepEqual(ranks.filter(key=>fixtures.includes(key)),fixtures);
  }
  await page.locator('#leaderboardListNew .owner-tag').click();
  assert.equal(await page.locator('#publicProfileName .owner-tag').innerText(),'ADMIN');
  await page.locator('#publicProfileCloseBtn').click();
  report.checks.push('Server UID shows ADMIN in private and public views; exact ties only in all three boards; admin roster renders');
  await db.doc(`users/${user.uid}`).update({'wallet.coins':500,lastMutationAt:0});await page.evaluate(()=>GradeUpSecurity.refresh());
  await page.click('#avatarNav');await page.click('[data-category="pants"]');await page.locator('[data-item="shorts_charcoal"] [data-shop-action="buy"]').click();
  await page.waitForFunction(()=>GradeUpSecurity.state.wallet.coins===460);report.checks.push('UI purchase confirmed by emulator at server price');
  await page.locator('[data-item="shorts_charcoal"] [data-shop-action="wear"]').click();await db.doc(`users/${user.uid}`).update({lastMutationAt:0});await page.click('#saveAvatarBtn');
  await page.waitForFunction(()=>GradeUpSecurity.state.profile.avatarConfig.pants==='shorts_charcoal');
  await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>GradeUpSecurity.state?.profile.avatarConfig.pants==='shorts_charcoal');report.checks.push('UID inventory, outfit and session survive reload');
  await page.route('http://127.0.0.1:5001/**',route=>route.abort());
  assert.equal(await page.evaluate(()=>GradeUpSecurity.mutate('purchase',{item:'owl'}).then(()=>false,()=>true)),true);
  assert.equal(await page.evaluate(()=>GradeUpSecurity.state.wallet.coins),460);
  await page.evaluate(()=>{learned.add('offline-training-only');return saveAccountProgress(getProfile());});
  await page.unroute('http://127.0.0.1:5001/**');await page.evaluate(()=>GradeUpSecurity.refresh());
  assert.ok(await page.evaluate(()=>learned.has('offline-training-only')));assert.equal((await db.doc(`users/${user.uid}`).get()).data().wallet.coins,460);report.checks.push('Offline purchase stays unconfirmed; reconnect preserves local training without importing rewards');
  await page.click('#menuNav');await page.click('#editProfileBtnMenu');await page.fill('#profileBioInputMenu','<img src=x onerror=window.__xss=1>');await db.doc(`users/${user.uid}`).update({lastMutationAt:0});await page.click('#saveProfileBtnMenu');
  await page.waitForFunction(()=>GradeUpSecurity.state.profile.bio.includes('<img'));assert.equal(await page.locator('#menuProfileBio img').count(),0);assert.equal(await page.evaluate(()=>window.__xss),undefined);report.checks.push('Profile HTML payload remains inert text');
  // Feedback read normalization also handles malicious legacy ratings without String.repeat failures.
  const normalized=await page.evaluate(()=>[safeReview({rating:1e100}).rating,safeReview({rating:-5}).rating,safeSocialUrl('https://instagram.com.evil.test/test','instagram')]);assert.deepEqual(normalized,[0,0,'']);
  await page.evaluate(()=>{const node=document.createElement('script');node.textContent='window.__injectedScriptRan=true';document.body.append(node);});
  assert.equal(await page.evaluate(()=>window.__injectedScriptRan),undefined);report.checks.push('CSP blocks injected executable script; links and extreme review ratings normalized');
  for(const width of [390,1440]){await page.setViewportSize({width,height:900});await page.click('#menuNav');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:path.join(out,`secure-profile-${width}.png`),fullPage:true});}
  await db.doc(`users/${user.uid}`).update({lastMutationAt:0});await page.click('#verifiedExam');await page.waitForFunction(()=>verifiedAttempt?.questions?.length===10);
  const attempt=await page.evaluate(()=>({id:verifiedAttempt.attemptId,questions:verifiedAttempt.questions}));
  for(let index=0;index<10;index++){
   await page.evaluate(index=>{examIndex=index;showExamQuestion();const original=Number(currentQuestion.id.split('_')[1])%4;const displayed=displayedQuestions.get(currentQuestion.id);selectOption(displayed.originalIndexes.indexOf(original),document.querySelectorAll('#optionsList .option')[displayed.originalIndexes.indexOf(original)]);},index);
  }
  await db.doc(`privateAttempts/${user.uid}/items/${attempt.id}`).update({startedAt:Date.now()-20000});await page.evaluate(()=>finishExam(false));
  await page.waitForFunction(()=>document.getElementById('resultTitle').textContent==='Результат подтверждён сервером',null,{timeout:15000});assert.equal(await page.locator('#scoreText').innerText(),'100%');report.checks.push('Rendered verified test sends original answer indices; server returns score and progress');
  await page.click('#avatarNav');await db.doc(`users/${user.uid}`).update({lastMutationAt:0});await page.locator('[data-claim="dailyLearn"]').click();await page.waitForFunction(()=>GradeUpSecurity.state.wallet.coins===480);report.checks.push('UI quest reward uses server-graded progress');
  await page.click('#menuNav');
  assert.equal(await page.getByRole('button',{name:'Тест PRO',exact:true}).count(),0);
  assert.equal(await page.locator('#retryVerified').isVisible(),false);
  await page.evaluate(()=>{baseQuestions=[];});
  await db.doc(`users/${user.uid}`).update({lastMutationAt:0});
  await page.getByRole('button',{name:'Тест ULTRA',exact:true}).click();
  await page.waitForFunction(()=>verifiedAttempt?.questions?.length===10 && currentQuestion?.q?.includes('Synthetic private exercise'));
  const paidId=await page.evaluate(()=>verifiedAttempt.attemptId);
  for(let index=0;index<10;index++){
   await page.evaluate(index=>{examIndex=index;showExamQuestion();const original=Number(currentQuestion.q.split(' ').at(-1))%4;
    const selected=displayedQuestions.get(currentQuestion.id).originalIndexes.indexOf(original);selectOption(selected,document.querySelectorAll('#optionsList .option')[selected]);},index);
  }
  await db.doc(`privateAttempts/${user.uid}/items/${paidId}`).update({startedAt:Date.now()-20000});
  await page.evaluate(()=>finishExam(false));
  await page.waitForFunction(()=>document.getElementById('resultTitle').textContent==='Результат подтверждён сервером');
  assert.equal(await page.locator('#scoreText').innerText(),'100%');
  assert.equal(await page.locator('#reviewList').isVisible(),false);
  assert.equal(await page.evaluate(()=>baseQuestions.length),0);
  report.checks.push('Private ULTRA attempt runs with an empty free subject, is scored on the server and stays outside the free bank');
  await page.click('#menuNav');await page.click('#logoutAccountBtnMenu');await page.waitForFunction(()=>GradeUpSecurity.user===null);
  assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('ent_accounts_v2')).some(a=>a.learned.includes('legacy-must-stay'))));report.checks.push('Logout preserves original legacy account, progress and results');
  await page.evaluate(()=>{showAuthForm('register');document.getElementById('welcomeStep').style.display='none';document.getElementById('registrationStep').style.display='block';});
  await page.fill('#secureRegisterEmail','browser-new@gradeup.test');await page.fill('#fullNameInput','Новый тестовый ученик');await page.fill('#registerPasswordInput',password);await page.selectOption('#branchSelect',{index:1});await page.click('#startLearningBtn');
  await page.waitForFunction(()=>document.getElementById('secureRegisterStatus').textContent.includes('Подтвердите почту'));
  const created=await auth.getUserByEmail('browser-new@gradeup.test');assert.equal(created.emailVerified,false);assert.equal(await page.evaluate(()=>GradeUpSecurity.state),null);
  assert.equal(await page.evaluate(()=>GradeUpSecurity.user),null,'Unverified signup must leave no partial login session');
  await auth.updateUser(created.uid,{emailVerified:true});
  await page.evaluate(()=>showAuthForm('login'));await page.fill('#secureEmailInput','browser-new@gradeup.test');await page.fill('#loginPasswordInput',password);await page.click('#loginBtn');
  await page.waitForFunction(()=>GradeUpSecurity.state?.uid,null,{timeout:15000});assert.equal(await page.evaluate(()=>GradeUpSecurity.state.uid),created.uid);assert.equal(await page.evaluate(()=>GradeUpSecurity.state.wallet.coins),50);report.checks.push('New email signup requires verification, then logs in with its own fresh UID');
  await page.waitForFunction(()=>GradeUpSecurity.state?.profile.fullName==='Новый тестовый ученик');
  await page.evaluate(()=>GradeUpSecurity.logout());await page.waitForFunction(()=>GradeUpSecurity.user===null);
  await page.evaluate(()=>{document.getElementById('welcomeOverlay').classList.add('visible');document.getElementById('registrationStep').style.display='block';document.getElementById('welcomeStep').style.display='none';});
  await page.click('#securePasswordReset');await page.waitForFunction(()=>document.getElementById('authMessage').textContent.includes('Если адрес подходит'));
  const codes = await (await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-gradeup-security/oobCodes')).json();
  const resetCode = codes.oobCodes.find(code=>code.email==='browser-new@gradeup.test'&&code.requestType==='PASSWORD_RESET')?.oobCode;
  assert.ok(resetCode);
  const reset = newPassword=>fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=demo-key',
   {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({oobCode:resetCode,newPassword})});
  assert.equal((await reset('Synthetic-new-password-456!')).ok,true);
  assert.equal((await reset('Synthetic-replayed-password-456!')).ok,false);
  report.checks.push('Password reset code sets a new password only once in Auth emulator');
  assert.deepEqual(report.errors,[]);
  assert.ok(report.cspViolations.every(v=>v.directive==='script-src-elem'&&v.blocked==='inline'),'Only the deliberate XSS test may violate CSP');
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2)+'\n');
 }finally{await browser.close();server.close();}
 return report;
};
