// Offline regression test of the real practice UI. No network or account required.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..','www');

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH});
  try {
    const page = await browser.newPage({viewport:{width:320,height:670}});
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'http://localhost') return route.fulfill({body:''});
      if (url.pathname === '/config.js') return route.fulfill({
        contentType:'text/javascript', body:'window.ENTSPRINT_CONFIG={cloudEnabled:false};'
      });
      const file = path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
      if (!file.startsWith(root+path.sep) || !fs.existsSync(file)) return route.abort();
      return route.fulfill({path:file});
    });
    await page.addInitScript(() => {
      const profile = {fullName:'Тестовый ученик',branch:'Тестовый филиал'};
      localStorage.setItem('ent_reset_welcome_v2','done');
      localStorage.setItem('ent_profile_v2',JSON.stringify(profile));
      localStorage.setItem('ent_session_v2',JSON.stringify(profile.fullName));
      localStorage.setItem('ent_accounts_v2',JSON.stringify([{...profile,learned:[],streaks:{},examResults:[]}]));
      window.tips=[];
      window.SpeechSynthesisUtterance=class {constructor(text){this.text=text}};
      Object.defineProperty(window,'speechSynthesis',{value:{speak:u=>tips.push(u.text),cancel:()=>{}}});
    });
    let releaseBank, attempts=0;
    const delay=new Promise(resolve=>{releaseBank=resolve;});
    await page.route('**/questions-history-nct.json*',async route=>{
      await delay;
      if (++attempts===1) return route.fulfill({status:503,body:"retry"});
      await route.fallback();
    });
    await page.goto('http://localhost/');
    await page.waitForFunction(()=>questions.length===160 && currentQuestion);
    assert.equal(await page.evaluate(()=>questionIndex.length),4160);
    await page.waitForSelector('#studyChoice[open]');
    assert.ok(await page.evaluate(()=>studyChoice.scrollWidth<=studyChoice.clientWidth));
    await page.click('[data-pace=detail]');
    assert.deepEqual(await page.evaluate(()=>tips), []);
    await page.click('[data-history-track="1"]');
    await page.waitForFunction(()=>document.querySelector('[data-history-track="1"] small').textContent.includes('Загрузка'));
    releaseBank();
    await page.waitForFunction(()=>document.querySelector('[data-history-track="1"] small').textContent.includes('Повторить'));
    assert.equal(await page.evaluate(()=>historyTrack),0);
    await page.click('[data-history-track="1"]');
    await page.waitForFunction(()=>historyTrack===1 && questions.length===4160);
    assert.equal(await page.evaluate(()=>baseQuestions.length),500);
    await page.reload();
    await page.waitForFunction(()=>questions.length===4160 && currentQuestion);
    assert.ok(await page.evaluate(()=>!studyChoice.open && studyPace==='detail'));
    await page.click('[data-history-track="0"]');
    await page.waitForFunction(()=>historyTrack===0);
    await page.click('#lessonSelectBtn');
    const locked = page.locator('#lessonSelectOptions .lesson-option.disabled').first();
    assert.match(await locked.textContent(), /25 вопросов/);
    assert.match(await locked.textContent(), /60%/);
    await page.keyboard.press('Escape');
    for (const misses of [3, 0]) {
      const answer = await page.evaluate(() => {
        wrongInAttempt = false;
        renderQuestion(questions.find(q => q.id === 'u1-27'));
        return currentQuestion.answer;
      });
      const options = page.locator('#optionsList .option');
      for (let i=1; i<=misses; i++) await options.nth((answer+i)%4).click();
      await options.nth(answer).click();
      assert.equal(await page.locator('#optionReasons .chosen').count(),misses ? 1 : 0);
      if (misses) assert.equal(await page.locator('#optionReasons .selected-answer').textContent(),
        await page.evaluate(() => currentQuestion.options[(currentQuestion.answer+1)%4]));
      assert.equal(await page.locator('#optionReasons h3').count(),3);
      await page.click('#optionReasons summary');
      assert.ok(await page.isVisible('#optionReasons details article'));
    }
    await page.click('#nextPractice');
    await page.click('#menuNav');
    await page.click('#editProfileBtnMenu');
    await page.click('.combo-trigger');
    await page.fill('.combo-dialog input', 'физика мат');
    await page.click('.combo-list button:not([hidden])');
    await page.waitForSelector('.combo-dialog', {state:'detached'});
    assert.equal(await page.inputValue('#profileSubjectInputMenu'), 'Математика + Физика');
    await page.click('.combo-trigger');
    await page.keyboard.press('Escape');
    assert.equal(await page.inputValue('#profileSubjectSelectMenu'), 'Математика + Физика');
    await page.click('#cancelProfileBtnMenu');
    await page.click('#practiceNav');
    for (const [width,track,id] of [[320,0,'u1-31'],[390,1,'nct-hist-date-001'],[1440,3,'nct-altyn-11-31']]) {
      await page.setViewportSize({width,height:720});
      await page.click('[data-history-track="'+track+'"]');
      const item = await page.evaluate(id => {
        const q=questions.find(q=>q.id===id);
        renderQuestion(q);
        return {prompt:q.q,answer:currentQuestion.answer,label:currentQuestion.options[currentQuestion.answer]};
      },id);
      assert.equal(await page.isVisible('#progressCard'),false);
      assert.equal(await page.isVisible('#topicTag'),false);
      if (width<900) {
        const avatar=await page.locator('#questionMascotRail .mascot-stage').boundingBox();
        assert.ok(avatar.width>=64);
        assert.ok((await page.locator('#optionsList').boundingBox()).width>width*.78);
      }
      const options=page.locator('#optionsList .option');
      await options.nth((item.answer+1)%4).click();
      assert.equal(await page.isVisible('#answerReview'),false);
      await options.nth(item.answer).click();
      await page.waitForTimeout(820);
      assert.ok(await page.isVisible('#answerReview'));
      assert.equal(await page.locator('#optionReasons h3').count(),3);
      assert.equal(await page.locator('#optionReasons .selected-answer').textContent(),
        await page.evaluate(()=>currentQuestion.options[(currentQuestion.answer+1)%4]));
      assert.ok(await page.evaluate(()=>questionText.getBoundingClientRect().bottom <=
        answerReview.getBoundingClientRect().top));
      assert.ok(await page.evaluate(()=>optionReasons.getBoundingClientRect().bottom <=
        nextPractice.getBoundingClientRect().top));
      assert.equal(await page.textContent('#rightAnswer'),item.label);
      assert.equal(await page.textContent('#questionText'),item.prompt);
      assert.ok(await page.isVisible('#answerReason .study-key'));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.doesNotMatch(await page.locator('body').innerText(),/учебник|§|печатные страницы/iu);
      await page.click('#recallToggle');
      assert.ok(await page.isVisible('#recallTask'));
      for(const selector of ['#topicTag','#rightAnswer','#optionReasons','#recallSolution','#recallNote'])
        assert.equal(await page.isVisible(selector),false);
      await page.focus('#recallToggle');
      await page.keyboard.press('Enter');
      assert.ok(await page.isVisible('#recallSolution'));
      assert.equal(await page.evaluate(()=>currentQuestion.id),id);
      await page.click('#recallToggle');
      assert.ok(await page.isVisible('#optionReasons'));
      await page.click('#nextPractice');
      assert.equal(await page.isVisible('#answerReview'),false);
      assert.notEqual(await page.evaluate(()=>currentQuestion.id),id);
    }
    await page.click('#paceButton');
    await page.click('[data-pace=fast]');
    const previous=await page.evaluate(()=>currentQuestion.id);
    await page.locator('#optionsList .option').nth(await page.evaluate(()=>currentQuestion.answer)).click();
    await page.waitForFunction(id=>currentQuestion.id!==id,previous);
    assert.equal(await page.isVisible('#answerReview'),false);
    await page.click('[data-history-track="0"]');
    await page.click('#soundBtn');
    await page.click('#paceButton');
    await page.click('[data-pace=detail]');
    assert.equal(await page.evaluate(()=>tips.length),0);
    await page.click('.subject-btn[data-subject="Мат. грамотность"]');
    await page.waitForFunction(()=>currentQuestion?.id.startsWith('gu-math-'));
    assert.equal(await page.evaluate(()=>baseQuestions.length),15);
    await page.click('.subject-btn[data-subject="История Казахстана"]');
    await page.waitForFunction(()=>currentQuestion?.id.startsWith('u1-'));
    await page.click('#examMode');
    await page.locator('#optionsList .option').first().click();
    assert.equal(await page.isVisible('#answerReview'),false);
    assert.equal(await page.isVisible('#paceButton'),false);
    assert.deepEqual(errors,[]);
    console.log('Practice modes, voice preference, review, persistence and exam passed');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
