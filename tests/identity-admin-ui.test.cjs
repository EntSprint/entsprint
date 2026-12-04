'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
process.env.PLAYWRIGHT_BROWSERS_PATH ||= path.resolve(__dirname,'../.tools/pw-browsers');

test('Keycloak identity mode exposes the audited login action in the synthetic admin panel',async()=>{
 const {chromium}=require('playwright');
 const {createDemo}=await import('../scripts/serve-demo.mjs');
 const demo=await createDemo();
 await new Promise(resolve=>demo.server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:390,height:900}});
  page.on('pageerror',error=>errors.push(error.message));
  let renameCalls=0;
  await page.route('**/api',async route=>{
   const request=route.request().postDataJSON();
   if(request.action!=='identityAdmin')return route.continue();
   renameCalls++;
   assert.equal(request.payload.targetUid,'synthetic-demo-student-1');
   assert.equal(request.payload.username,'synthetic-renamed');
   assert.equal(request.payload.reason,'Синтетическая проверка смены логина');
   assert.equal(typeof request.payload.operationId,'string');
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({result:{uid:request.payload.targetUid,username:request.payload.username}})});
  });
  await page.goto(`http://127.0.0.1:${demo.server.address().port}`);
  await page.evaluate(async()=>{
   const session=await fetch('/demo-session/owner',{method:'POST'}).then(response=>response.json());
   sessionStorage.setItem('gradeup_beta_demo_session_v1',JSON.stringify(session));
  });
  await page.reload();
  await page.waitForFunction(()=>GradeUpSecurity.state?.uid==='synthetic-demo-owner');
  await page.evaluate(()=>Object.assign(window.ENTSPRINT_CONFIG,{identityMode:'keycloak',identityAdminEnabled:true}));
  await page.evaluate(()=>window.dispatchEvent(new Event('gradeup-auth-changed')));
  await page.locator('#menuNav').click();
  await page.getByRole('button',{name:'Управление учениками'}).click();
  await page.locator('#adminStudentFilter').fill('synthetic-demo-student-1');
  await page.getByRole('button',{name:'Найти',exact:true}).click();
  const row=page.locator('#adminTableBody tr');
  await row.getByRole('button',{name:'Сменить логин'}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  fs.mkdirSync(path.resolve(__dirname,'../.private/readiness-ui'),{recursive:true});
  await page.screenshot({path:path.resolve(__dirname,'../.private/readiness-ui/admin-login-390.png')});
  page.on('dialog',async dialog=>{
   if(dialog.type()==='prompt')await dialog.accept(dialog.message().startsWith('Новый логин')?'synthetic-renamed':'Синтетическая проверка смены логина');
   else await dialog.accept();
  });
  await row.getByRole('button',{name:'Сменить логин'}).click();
  await page.getByText('Изменения сохранены.').waitFor();
  assert.match(await row.textContent(),/synthetic-renamed/);
  assert.equal(renameCalls,1);
  for(const width of [320,768,1440]){
   await page.setViewportSize({width,height:900});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`No page overflow at ${width}px`);
  }
  assert.deepEqual(errors,[]);
  await page.close();
 }finally{
  await browser.close();
  await new Promise((resolve,reject)=>demo.close().then(resolve,reject));
 }
});
