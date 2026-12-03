const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
test('Current GradeUp frontend signs in via Keycloak PKCE and reads its own PostgreSQL-engine profile',async()=>{
 const {createLocal}=await import('../server-kz/local.mjs');const local=await createLocal();
 await new Promise(resolve=>local.server.listen(4190,'127.0.0.1',resolve));
 const c=JSON.parse(fs.readFileSync(path.join(__dirname,'../.private/kz-local/identity.json')));
 const b=await require('playwright').chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{const p=await b.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:4190/');await p.locator('#welcomeContinueBtn').click();await p.locator('#loginBtn').click();
 await p.locator('#username').fill(c.studentUsername);await p.locator('#password').fill(c.studentPassword);await p.locator('#kc-login').click();
 await p.waitForFunction(()=>window.GradeUpSecurity?.state?.uid==='synthetic-kz-student');
 assert.equal(await p.evaluate(()=>GradeUpSecurity.state.wallet.coins),50);
 assert.equal(await p.evaluate(()=>GradeUpSecurity.mayOpenAdmin()),false);
 assert.equal(await p.evaluate(()=>Object.values(localStorage).some(v=>/^eyJ/.test(v))),false);
 await p.locator('#menuNav').click();await p.getByText('Тест согласий и экспорт синтетических данных',{exact:true}).click();
 assert.equal(await p.locator('#legal-terms').isChecked(),false);assert.equal(await p.locator('#legal-personal-data').isChecked(),false);
 await p.getByRole('button',{name:'Сохранить тестовые согласия'}).click();await p.getByText('Отдельно отметьте условия и обработку данных.').waitFor();
 await p.locator('#legal-terms').check();await p.locator('#legal-personal-data').check();await p.getByRole('button',{name:'Сохранить тестовые согласия'}).click();
 await p.getByText('Тестовые согласия сохранены сервером.').waitFor();
 const exported=await p.evaluate(()=>GradeUpSecurity.request('exportData',{}));assert.equal(exported.consents.terms.accepted,true);assert.equal(exported.consents['personal-data'].accepted,true);assert.equal(exported.consents.leaderboard,undefined);
 await p.locator('#legal-leaderboard').check();await p.locator('#legalAlias').fill('Тестовый псевдоним');await p.getByRole('button',{name:'Сохранить тестовые согласия'}).click();
 await p.waitForFunction(async()=> (await GradeUpSecurity.publicProfiles()).some(r=>r.fullName==='Тестовый псевдоним'&&r.branch===''));
 await p.getByRole('button',{name:'Отозвать участие в рейтинге'}).click();await p.getByText('Участие в рейтинге отозвано.').waitFor();
 assert.equal((await p.evaluate(()=>GradeUpSecurity.publicProfiles())).length,0);
 assert.deepEqual(errors,[]);
 }finally{await b.close();await local.close();}
});
