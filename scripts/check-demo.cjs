const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
(async()=>{
    const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
    try {
        const page=await browser.newPage({offline:true,viewport:{width:390,height:844}});
        const errors=[];
        page.setDefaultTimeout(8500);
        page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
        const url = 'http://localhost/demo.html';
        await page.route(url,route=>route.fulfill({contentType:'text/html',body:fs.readFileSync(process.argv[2])}));
        page.on('request',req=>{if (/^https?:/.test(req.url()) && req.url()!==url) errors.push(req.url())});
        await page.goto(url);
        await page.click('[data-pace=detail]');
        await page.waitForSelector('.actor-canvas');
        await page.locator('#optionsList .option').nth(await page.evaluate(()=>currentQuestion.answer)).click();
        assert.ok(await page.isVisible('#answerReason'));
        await page.click('[data-history-track="3"]');
        await page.waitForFunction(()=>baseQuestions.length===4000);
        assert.ok(await page.isDisabled('.subject-btn:nth-child(2)'));
        assert.equal(await page.evaluate(()=>questions.length),4100);
        assert.equal(await page.evaluate(()=>getSubjectLessons("Мат. грамотность").length),0);
        await page.click('#avatarNav');
        await page.waitForSelector('#avatarItems .avatar-item');
        assert.equal(await page.evaluate(()=>cloudIsConfigured()),false);
        assert.equal(await page.evaluate(()=>window.localStorage.length),0);
        await page.reload();
        await page.waitForSelector('#studyChoice[open]');
        assert.deepEqual(errors,[]);
        console.log("Standalone demo passed without network or persistent storage");
    } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
