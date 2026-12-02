const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium, firefox, webkit } = require('playwright');

const workspace = path.resolve(__dirname, '..');
const root = path.resolve(process.env.GRADEUP_REVIEW_SITE_ROOT || workspace);
const engine = process.env.GRADEUP_REVIEW_BROWSER || 'chromium';
const out = path.join(workspace, '.private', root === workspace ? 'gradeup-mobile' : 'gradeup-mobile-compatibility', engine);
const capture = process.env.GRADEUP_MOBILE_SCREENSHOTS !== '0';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const server = http.createServer((request, response) => {
  const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
  if (pathname === '/config.js') {
    response.setHeader('Content-Type', 'text/javascript; charset=utf-8');
    return response.end('window.ENTSPRINT_CONFIG={cloudEnabled:false};');
  }
  const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return response.writeHead(404).end();
  response.setHeader('Content-Type', (types[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8');
  fs.createReadStream(file).pipe(response);
});

(async () => {
  fs.mkdirSync(out, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    const browserType = { chromium, firefox, webkit }[engine];
    assert.ok(browserType, 'Unsupported browser');
    browser = await browserType.launch({ headless: true, ...(engine === 'chromium' ?
      { executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' } : {}) });
    for (const width of [320, 390, 430, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: width < 900 ? 640 : 900 }, hasTouch: width < 900 });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => route.request().url().startsWith(origin) || /^(data:|blob:)/.test(route.request().url())
        ? route.continue() : route.abort());
      await page.goto(origin);
      await page.locator('#welcomeContinueBtn').click();
      await page.locator('#loginTab').click();
      await page.locator('#loginNameInput').fill('Проверка входа');
      await page.locator('#loginPasswordInput').fill('test');
      await page.locator('[data-password-target="loginPasswordInput"]').click();
      assert.equal(await page.locator('#loginPasswordInput').getAttribute('type'), 'text');
      assert.equal(await page.locator('#loginPasswordInput').evaluate(input => getComputedStyle(input).webkitTextSecurity || 'none'), 'none');
      await page.locator('#loginPasswordInput').press('Enter');
      await page.waitForFunction(() => document.querySelector('#authMessage').textContent.includes('Не удалось войти.'));
      await page.locator('#registerTab').click();
      assert.equal(await page.locator('#loginPasswordInput').getAttribute('type'), 'password');
      assert.equal(await page.locator('#loginForm').isVisible(), false);
      if (width === 390 && capture) await page.screenshot({ path: path.join(out, 'registration-390.png') });
      await page.locator('#fullNameInput').fill('Тестовый ученик');
      await page.locator('#registerPasswordInput').fill('synthetic-password');
      await page.locator('#branchSelect').selectOption({ index: 1 });
      await page.locator('#startLearningBtn').click();
      await page.waitForFunction(() => getCurrentAccount()?.fullName === 'Тестовый ученик');

      for (const practice of ['learn', 'exam']) {
        await page.evaluate(async practice => {
          await startMode(practice);
          shuffled = items => [...items];
          displayedQuestions.clear();
          renderQuestion({
            id: 'qa-sticky-question',
            q: 'Длинный вопрос. '.repeat(45),
            context: 'Источник для чтения. '.repeat(60),
            options: ['Правильный вариант', 'Другой вариант', 'Третий вариант', 'Четвёртый вариант. '.repeat(7).trim()],
            answer: 0, topic: 'Проверка прокрутки'
          });
        }, practice);
        await page.locator('#optionsList .option').last().scrollIntoViewIfNeeded();
        const view = await page.evaluate(() => {
          const mascot = document.querySelector('#questionMascotLarge').closest('button');
          const avatar = mascot.getBoundingClientRect();
          const choices = document.querySelector('#optionsList').getBoundingClientRect();
          const overlap = avatar.left < choices.right && avatar.right > choices.left && avatar.top < choices.bottom && avatar.bottom > choices.top;
          const parents = [];
          for (let current = mascot.parentElement; current; current = current.parentElement) {
            const style = getComputedStyle(current);
            parents.push([current.id || current.className || current.tagName, style.overflow, current.getBoundingClientRect().height]);
          }
          const answersFit = [...document.querySelectorAll('#optionsList .option')].every(answer => answer.scrollWidth <= answer.clientWidth + 1);
          return { parent: mascot.parentElement.id, top: avatar.top, bottom: avatar.bottom, overlap, scroll: scrollY, height: innerHeight, answersFit, parents };
        });
        assert.ok(view.answersFit, JSON.stringify({ width, practice, ...view }));
        const mascot = page.locator('.mascot-question-stage');
        await mascot.locator('[data-pose="idle"]:not([hidden])').waitFor();
        if (width < 900) {
          assert.equal(view.parent, 'questionMascotRail');
          assert.ok(view.scroll > 100 && view.top >= 0 && view.bottom < view.height && !view.overlap, JSON.stringify({ width, practice, ...view }));
          if (practice === 'learn') {
            await page.locator('#optionsList .option').nth(1).click();
            assert.equal(await page.locator('.mascot-question-stage').getAttribute('data-mood'), 'sad');
            await mascot.locator('[data-pose="encourage"]:not([hidden])').waitFor();
            if ((width === 320 || width === 390) && capture) await page.screenshot({ path: path.join(out, `scrolled-wrong-${width}.png`) });
            await page.locator('#optionsList .option').first().click();
            assert.equal(await page.locator('.mascot-question-stage').getAttribute('data-mood'), 'happy');
            await mascot.locator('[data-pose="correct"]:not([hidden])').waitFor();
            if (width === 390 && capture) await page.screenshot({ path: path.join(out, 'scrolled-correct-390.png') });
          } else {
            await page.locator('#optionsList .option').nth(1).click();
            assert.equal(await page.locator('.mascot-question-stage').getAttribute('data-mood'), 'sad');
          }
        } else assert.equal(view.parent, practice === 'learn' ? 'practiceMascotSlot' : 'questionIntro');
      }
      if (width === 1440) {
        await page.locator('#avatarNav').click();
        if (await page.locator('#genericConfirmDialog').isVisible()) await page.locator('#genericConfirmBtn').click();
        const preview = page.locator('.mascot-preview-stage');
        await preview.locator('[data-pose="idle"]:not([hidden])').waitFor();
        await page.evaluate(() => {
          const preview = document.querySelector('.mascot-preview-stage');
          restartMascotAnimation(preview, 'happy', true, 'result-win');
        });
        await preview.locator('[data-pose="finish"]:not([hidden])').waitFor();
        if (capture) await preview.screenshot({ path: path.join(out, 'abu-completion-1440.png') });
        await page.evaluate(() => {
          const preview = document.querySelector('.mascot-preview-stage');
          renderMascotScene(preview, { ...DEFAULT_AVATAR, outfit:'tshirt_white' });
        });
        await preview.locator('.mascot-rig').waitFor();
        assert.equal(await preview.locator('.mascot-abu-poses').count(), 0);
      }
      if (width === 390) {
        for (const track of [1, 2, 3]) {
          await page.locator(`[data-history-track="${track}"]`).click();
          if (await page.locator('#genericConfirmDialog').isVisible()) await page.locator('#genericConfirmBtn').click();
          await page.waitForFunction(value => historyTrack === value && currentQuestion?.nctLevel > 0, track);
          assert.equal(await page.locator('#questionMascotRail .mascot-question-stage').isVisible(), true);
        }
        await page.locator('button[data-subject="Мат. грамотность"]').click();
        await page.locator('#empty').waitFor();
        assert.equal(await page.locator('#questionMascotRail .mascot-question-stage').isVisible(), false);
      }
      assert.deepEqual(errors, []);
      await page.close();
      console.log(`${engine} auth and mascot checks passed at ${width}px`);
    }
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
