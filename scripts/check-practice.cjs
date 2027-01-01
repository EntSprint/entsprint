// Offline regression test of the real practice UI. No network or account required.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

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
    await page.waitForFunction(()=>questions.length===100 && currentQuestion);
    assert.equal(await page.evaluate(()=>questionIndex.length),4100);
    assert.equal(await page.locator('.nav-btn:visible').count(),5);
    assert.equal(await page.isVisible('#creatorNav'),false);
    assert.equal(await page.locator('[data-subject="Мат. грамотность"]:visible').count(),0);
    await page.waitForSelector('#studyChoice[open]');
    assert.ok(await page.evaluate(()=>studyChoice.scrollWidth<=studyChoice.clientWidth));
    await page.click('[data-pace=detail]');
    assert.equal(await page.evaluate(()=>studyPace),"detail");
    const accountBeforeArena = await page.evaluate(()=>localStorage.getItem('ent_accounts_v2'));
    await page.click('#arenaNav');
    await page.waitForSelector('.gp-tabs,.ga-tabs');
    if (await page.isVisible('.gp-tabs')) {
      await page.click('.gp-tabs button:last-child');
      await page.click('.gp-primary');
      await page.click('.gp-primary');
      await page.click('.gp-primary');
      await page.waitForSelector('.gp-play.duo');
      assert.equal(await page.locator('.gp-stick').count(),2);
      await page.click('.gp-pause');
      await page.click('.gp-cover .gp-primary');
    } else {
      await page.click('.ga-tabs button:last-child');
      for(let i=0;i<3;i++) await page.click('.ga-go');
      await page.waitForSelector('.ga-field .ga-player.second canvas');
    }
    assert.ok(await page.evaluate(()=>document.querySelector('#arena').scrollWidth<=document.querySelector('#arena').clientWidth));
    await page.keyboard.press('Escape');
    await page.waitForSelector('#arena',{state:'hidden'});
    assert.equal(await page.evaluate(()=>localStorage.getItem('ent_accounts_v2')),accountBeforeArena);

    assert.equal(await page.locator('#journey, #journeyBox, #week, #achievements').count(),0);
    assert.equal(await page.locator('#retryButton,#retryDialog').count(),0);
    await page.click('[data-history-track="1"]');
    await page.waitForFunction(()=>document.querySelector('[data-history-track="1"] small').textContent.includes('Загрузка'));
    releaseBank();
    await page.waitForFunction(()=>document.querySelector('[data-history-track="1"] small').textContent.includes('Повторить'));
    assert.equal(await page.evaluate(()=>historyTrack),0);
    await page.click('[data-history-track="1"]');
    await page.waitForFunction(()=>historyTrack===1 && questions.length===4100);
    assert.equal(await page.evaluate(()=>baseQuestions.length),500);
    await page.evaluate(()=>sessionStorage.setItem(NAV_STORAGE_KEY,'creator'));
    await page.reload();
    await page.waitForFunction(()=>questions.length===4100 && currentQuestion);
    assert.equal(await page.evaluate(()=>document.body.dataset.tab),'practice');
    assert.equal(await page.isVisible('#creatorPage'),false);
    assert.ok(await page.evaluate(()=>!studyChoice.open && studyPace==='detail'));
    for (const [width,track,id] of [[320,0,'u1-31'],[390,1,'nct-hist-date-001'],[1440,3,'nct-altyn-11-31']]) {
      await page.setViewportSize({width,height:720});
      await page.click('[data-history-track="'+track+'"]');
      const item = await page.evaluate(id => {
        const q=questions.find(q=>q.id===id);
        // Manually selecting a fixture must consume its slot, just like showLearningQuestion.
        learningQueue = learningQueue.filter(item => item.id !== id);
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
      assert.equal(await page.locator('#optionReasons').count(),0);
      assert.ok(await page.evaluate(()=>questionText.getBoundingClientRect().bottom <=
        answerReview.getBoundingClientRect().top));
      assert.ok(await page.evaluate(()=>answerReason.getBoundingClientRect().bottom <=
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
      assert.ok(await page.isVisible('#answerReason'));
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
    await page.click('#examMode');
    await page.locator('#optionsList .option').first().click();
    assert.equal(await page.isVisible('#answerReview'),false);
    assert.equal(await page.isVisible('#paceButton'),false);
    assert.equal(await page.isVisible('#retryButton'),false);
    await page.evaluate(()=>{
      const task=questions.find(q=>q.id==='nct-hist-context-07-05');
      const wrong=(task.answer+1)%4;
      baseQuestions=[task,questions.find(q=>q.id==='nct-hist-context-07-04'),...questions.filter(q=>/^Урок /.test(q.lesson))];
      displayedQuestions=new Map([[task.id,task]]);
      examSelections=new Map([[task.id,wrong]]);
      renderExamReview();
    });
    const details=await page.locator('.review-detail').allTextContents();
    assert.match(details[0],/сравнить статьи/s);
    assert.match(details[1],/Почему это верно/);
    assert.equal(details.length,102);
    for(const detail of details.slice(2)) assert.match(detail,/Почему это верно/);
    assert.match(details[20],/Сыма Цянь.*Чжан Цяня/);
    assert.match(details[74],/колёс со спицами/);
    assert.doesNotMatch(details.join(' '),/В чём ошибка/);
    await page.evaluate(()=>renderGradeQuests({questMilestones:{learned25:3,exam80:36}}));
    const counts=await page.locator('.quest-count').allTextContents();
    assert.ok(counts.includes('3 из 25') && counts.includes('Рекорд 36%'));
    assert.equal(await page.locator('.quest-meta .coin-amount').count(),counts.length);
    assert.deepEqual(errors,[]);
    console.log('Practice modes, review, persistence and exam passed');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
