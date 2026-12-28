const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const server = http.createServer((req,res)=>{
    const file = new URL(req.url,'http://localhost').pathname.slice(1) || 'index.html';
    const types = {js:'text/javascript',html:'text/html',css:'text/css',json:'application/json',mp3:'audio/mpeg',svg:'image/svg+xml',png:'image/png',webp:'image/webp'};
    const name = path.resolve(root,file);
    if(!name.startsWith(root+path.sep) || !fs.existsSync(name) || !fs.statSync(name).isFile()) {
        res.writeHead(404);res.end();return;
    }
    res.setHeader('Content-Type', types[file.split('.').pop()]||'text/plain');
    if(file==='config.js') return res.end('window.ENTSPRINT_CONFIG={cloudEnabled:false};');
    fs.createReadStream(name).pipe(res);
});
(async()=>{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+server.address().port;
    const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
    try {
        const page=await browser.newPage({viewport:{width:1440,height:900},colorScheme:'light'});
        page.setDefaultTimeout(6000);
        const errors=[];
        page.on('pageerror', e=>{errors.push(e.message);console.log(e.message)});
        await page.context().route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
        const snap = async name => {
            if(process.env.SHOTS) await page.screenshot({path:path.join(process.env.SHOTS,name+'.png')});
        };
        const widths = [320,360,390,430,768,900,1024,1440];
        async function widthsTest(state) {
            for(const width of widths) {
                await page.setViewportSize({width,height:width===320?630:840});
                await page.waitForTimeout(90);
                const overflow = await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('.app,#welcomeDialog,#quiz,.intro-layout,.insights,#historyTracks')]
                    .filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1).map(el=>[el.id||el.className,el.clientWidth,el.scrollWidth]));
                assert.deepEqual(overflow,[],state+' '+width+': '+JSON.stringify(overflow));
                if([320,390,1440].includes(width)) await snap(state+width);
            }
        }
        await page.goto(origin);
        await page.waitForSelector('#sample button');
        await widthsTest('intro');
        await page.click('#sample button');
        await page.waitForSelector('#sample .right');
        await page.click('#returnLogin');
        assert.ok(await page.isVisible('#loginForm'));
        await page.click('#backWelcome');
        await page.evaluate(()=>{
            const profile={fullName:'Тестовый ученик',branch:'Тестовый филиал'};
            localStorage.setItem('ent_profile_v2',JSON.stringify(profile));
            localStorage.setItem('ent_session_v2',JSON.stringify(profile.fullName));
            localStorage.setItem('ent_accounts_v2', JSON.stringify([{...profile,learned:[],streaks:{},examResults:[]}]));
            localStorage.removeItem('ent_reset_welcome_v2');
        });
        await page.reload();
        await page.click('[data-pace=detail]');
        await page.evaluate(()=>renderQuestion(questions.find(q=>q.id==='u1-06')));
        await widthsTest('history');
        await page.setViewportSize({width:320,height:680});
        assert.ok(await page.isVisible('#reportBtn'));
        await page.setViewportSize({width:1440,height:840});
        assert.equal(await page.evaluate(()=>getComputedStyle(questionText).color),'rgb(19, 36, 64)');
        assert.equal(await page.evaluate(()=>{
            const cloud={learned:['a'],streaks:{b:3},errors:3,gradeCoins:970,examResults:[{lesson:"Урок 1",score:64}]};
            const local={learned:['b'],streaks:{c:2},errors:1,gradeCoins:1000000,examResults:[{lesson:"Практикум 1",score:86}]};
            Campus.mergeProgress(cloud,local);
            Campus.mergeProgress(cloud,local);
            return cloud.learned.length===2 && cloud.streaks.c===2 && !cloud.streaks.b &&
                cloud.errors===3 && cloud.gradeCoins===970 && cloud.examResults.length===2;
        }),true);
        await page.click('#lessonSelectBtn');
        assert.equal(await page.locator('.lesson-option:disabled progress').count(),2);
        await page.waitForTimeout(260);
        await snap('gate');
        await page.keyboard.press('Escape');
        await page.evaluate(()=>renderQuestion(questions.find(q=>q.id==='u1-01')));
        const answer=await page.evaluate(()=>currentQuestion.answer);
        for (const i of [1,2,3,0]) await page.locator('#optionsList .option').nth((answer+i)%4).click();
        assert.equal(await page.locator('#optionReasons small').count(),1);
        await snap('review');
        await page.click('#reportBtn');
        assert.match(await page.inputValue('#reportBody'), /u1-01/);
        await page.keyboard.press('Escape');
        await page.click('.subject-btn:nth-child(2)');
        await page.waitForFunction(()=>currentQuestion.id.startsWith("math-"));
        assert.equal(await page.innerText('#lessonSelectLabel'),'Практикум 1');
        await page.locator('#optionsList .option').nth(await page.evaluate(()=>currentQuestion.answer)).click();
        assert.ok(await page.isVisible('#answerReason'));
        assert.equal(await page.isVisible('#optionReasons'),false);
        await page.click('#progressMode');
        await page.waitForSelector('.calendar');
        await widthsTest('stats');
        await page.click('#menuNav');
        assert.equal(await page.isChecked('#showProfile'),false);
        await page.check('#showProfile');
        assert.ok(await page.evaluate(()=>getCurrentAccount().showProfile));
        await page.click('#leadersNav');
        await page.waitForSelector('#leaderboardListNew .leaderboard-card[data-profile-key]');
        assert.equal(await page.locator('#branchList li').count(),1);
        await page.click('#menuNav');
        await page.uncheck('#showProfile');
        await page.click('#leadersNav');
        await page.waitForFunction(()=>branchList.children.length===0);
        await page.click('#menuNav');
        await page.click('#editProfileBtnMenu');
        await page.fill('#subjectCheckboxesMenu input[type=search]','матем');
        assert.ok(await page.locator('#profileSubjectSelectMenu option').count()>1);
        await page.selectOption('#profileSubjectSelectMenu',{index:1});
        assert.ok(await page.inputValue('#profileSubjectInputMenu'));
        await page.click('#cancelProfileBtnMenu');
        await page.selectOption('#mathLanguage','kk');
        await page.selectOption('#themeChoice','dark');
        await page.waitForFunction(()=>!offlineSave.disabled);
        await page.click('#offlineSave');
        await page.waitForFunction(()=>offlineStatus.textContent.includes('доступны без сети'));
        await page.click('#avatarNav');
        await page.fill('#petName','Тулпар');
        await page.selectOption('#petRoom','night');
        await snap('studio');
        await page.click('#practiceNav');
        await page.click('#learnMode');
        await page.waitForFunction(()=>currentQuestion.language==='kk');
        await snap('kk');
        await page.context().setOffline(true);
        await page.reload();
        await page.waitForFunction(()=>questions.length===124 && currentQuestion);
        await page.click('[data-history-track="3"]');
        await page.waitForFunction(()=>baseQuestions.length===4000);
        assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'dark');
        await page.context().setOffline(false);
        await page.evaluate(()=>{ learned.add('u1-01'); streaks['u1-02']=3; });
        await page.click('#menuNav');
        await page.click('#logoutAccountBtnMenu');
        await page.click('#welcomeContinueBtn');
        await page.click('#registerTab');
        await page.fill('#fullNameInput','Новый ученик');
        await page.fill('#registerPasswordInput','test-only-1221');
        await page.selectOption('#branchSelect',{index:1});
        await page.click('#startLearningBtn');
        await page.waitForSelector('#studyChoice[open]');
        assert.deepEqual(await page.evaluate(()=>[learned.size,Object.keys(streaks).length,errorCount,getCurrentAccount().learned.length]),[0,0,0,0]);
        assert.ok(await page.evaluate(()=>loadJson(ACCOUNTS_STORAGE_KEY,[])[0].learned.includes('u1-01')));
        // Only intercept a synthetic endpoint. Exercise a failed write, retry, and a
        // stale cloud precondition without any contact with the project database.
        const profile = await page.evaluate(()=>getProfile());
        let remote = [{...profile,learned:["u1-07"],unlockedTracks:["grant_2000"],bio:"other device"}];
        let reject = true, conflict = true;
        await page.route(origin+'/mock/**', async route=>{
            const req = route.request();
            if (req.method()==='PATCH') {
                if (reject) return route.fulfill({status:503,json:{}});
                if (conflict) {
                    conflict = false;
                    remote[0].learned.push('u1-08');
                    return route.fulfill({status:409,json:{error:{status:'ABORTED'}}});
                }
                remote = JSON.parse(req.postDataJSON().fields.accounts.stringValue);
                return route.fulfill({json:{}});
            }
            return route.fulfill({json:{fields:{accounts:{stringValue:JSON.stringify(remote)}},updateTime:'2026-01-01T00:00:00Z'}});
        });
        await page.evaluate(async()=>{
            ENTSPRINT_CONFIG={cloudEnabled:true,provider:'firebase_firestore',endpoint:location.origin+'/mock',apiKey:'demo'};
            learned.add("math-1");
            await saveAccountProgress(getProfile());
        });
        assert.ok(await page.evaluate(()=>localStorage.getItem(progressKey(getProfile()))));
        reject=false;
        await page.evaluate(async()=>{await syncLocalAccountsToCloud(); ENTSPRINT_CONFIG.cloudEnabled=false;});
        assert.deepEqual(remote[0].learned.sort(),['math-1','u1-07','u1-08']);
        assert.equal(remote[0].bio,'other device');
        assert.deepEqual(remote[0].unlockedTracks,["lessons","pass_500","grant_2000"]);
        assert.equal(await page.evaluate(()=>localStorage.getItem(progressKey(getProfile()))),null);
        assert.deepEqual(errors,[]);
        console.log("Landing, history, math, 8 widths, progress, profile, studio and offline reload passed");
    } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
