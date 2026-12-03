const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
process.env.PLAYWRIGHT_BROWSERS_PATH ||= path.resolve(__dirname,'../.tools/pw-browsers');
const {chromium,firefox,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'.private/readiness-ui');
(async()=>{
 fs.mkdirSync(out,{recursive:true});const {createDemo}=await import('./serve-demo.mjs');const demo=await createDemo();
 await new Promise(resolve=>demo.server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+demo.server.address().port;
 const report={syntheticOnly:true,checks:[],errors:[],browsers:{}};
 try{
 for(const [name,type]of Object.entries({chromium,firefox,webkit})){
  let browser;try{browser=await type.launch({headless:true,...(name==='chromium'?{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}:{})});}catch(e){report.browsers[name]='unavailable';continue;}
  report.browsers[name]='tested';
  try{for(const width of (name==='chromium'?[320,390,430,768,1024,1440]:[390,1440])){
   const page=await browser.newPage({viewport:{width,height:900}});page.on('pageerror',e=>report.errors.push({name,width,error:e.message}));
   await page.route('**/*',route=>route.request().url().startsWith(origin)||/^(data:|blob:)/.test(route.request().url())?route.continue():route.abort());
   await page.goto(origin);await page.waitForFunction(()=>GradeUpSecurity.state?.uid);
   await page.evaluate(()=>document.getElementById('welcomeOverlay').classList.remove('visible'));
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await page.locator('#leadersNav').click();await page.locator('[data-filter="time"]').click();
   await page.evaluate(()=>startMode('learn'));await page.evaluate(()=>startMode('leaderboard'));
   assert.equal(await page.locator('[data-filter="time"]').getAttribute('aria-selected'),'true');
   await page.reload();await page.waitForFunction(()=>GradeUpSecurity.state?.uid);
   assert.equal(await page.locator('[data-filter="time"]').getAttribute('aria-selected'),'true');
   await page.evaluate(()=>{GradeUpSecurity.user=null;Object.defineProperty(GradeUpSecurity,'state',{get:()=>null});document.getElementById('welcomeOverlay').classList.add('visible');document.getElementById('welcomeStep').style.display='none';document.getElementById('registrationStep').style.display='block';showAuthForm('login');});
   assert.equal(await page.locator('#registerTab').isVisible(),false);
   const widths=await page.locator('.auth-switch').evaluate(el=>({container:el.clientWidth,button:el.querySelector('#loginTab').getBoundingClientRect().width}));assert.ok(widths.button>widths.container-12,'Login occupies full switch');
   await page.locator('[data-password-target="loginPasswordInput"]').click();assert.equal(await page.locator('#loginPasswordInput').getAttribute('type'),'text');
   if(name==='chromium'&&[390,1440].includes(width))await page.screenshot({path:path.join(out,'login-'+width+'.png')});
   report.checks.push({name,width,noOverflow:true,filterPreserved:true,closedRegistration:true,fullWidthLogin:true});await page.close();
  }}finally{await browser.close();}
 }
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));assert.deepEqual(report.errors,[]);console.log(JSON.stringify(report));
 }finally{await demo.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
