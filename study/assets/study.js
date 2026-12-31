function storageForStudy(storage){
   const key=k=>'gu_study_v1:'+k;
   return {getItem:k=>storage.getItem(key(k)),setItem:(k,v)=>storage.setItem(key(k),v),removeItem:k=>storage.removeItem(key(k))};
}
const isolatedlocalStorage=storageForStudy(window.localStorage);
const isolatedsessionStorage=storageForStudy(window.sessionStorage);
const gu=id=>document.getElementById(id);
function syncStudy(q){
 const kk=!!q.kz;
 gu('switchLang').hidden=!q.kk||mode!=='learn';
 gu('switchLang').textContent=kk?'Русский':'Қазақша';
 gu('switchLang').disabled=false;
 gu('nctSourceCaption').textContent=kk?'✓ Дұрыс жауап':'✓ Правильный ответ';
 gu('answerReview').querySelector('.reason-title').textContent=kk?'Шешуі':'Почему это верно';
 gu('recallPrompt').querySelector('h2').textContent=kk?'Еске түсір':'Попробуй вспомнить';
 gu('nextPractice').textContent=kk?'Келесі →':'Дальше →';
 gu('quiz').lang=kk?'kk':'ru';
 gu('recallToggle').textContent=kk?'Көмексіз жауап бер':'Проверить себя без подсказок';
}

// Only the IDs of questions still needing practice are kept on this device.
function retryIds() {
    const profile = getProfileKey(getProfile());
    if (!profile) return new Set();
    const ids = loadJson('gu-retry:' + profile, null);
    // Keep saved history mistakes when a subject is withdrawn.
    const active = id => !id.startsWith('gu-math-');
    if (Array.isArray(ids)) return new Set(ids.filter(active));
    const oldKey = 'gu-week-v1:' + profile;
    const legacy = loadJson(oldKey, null);
    const pending = new Set(Object.keys(legacy?.miss || {}).filter(active));
    if (legacy) {
        saveJson('gu-retry:' + profile, [...pending]);
        isolatedlocalStorage.removeItem(oldKey);
    }
    return pending;
}

function showRetryCount(ids) {
    gu('retryCount').textContent = ids.size || '';
}

function saveRetries(ids) {
    saveJson('gu-retry:' + getProfileKey(getProfile()), [...ids]);
    showRetryCount(ids);
}

function trackAnswer(q, index) {
    gu('switchLang').disabled = true;
    if (!getProfile()) return;
    const ids = retryIds();
    if (index !== q.answer) ids.add(q.id);
    else if (!ids.delete(q.id)) return;
    saveRetries(ids);
}

function recordExamMistakes(selections, displayed) {
    if (!getProfile()) return;
    const ids = retryIds();
    for (const [id, choice] of selections) {
        const q = displayed.get(id);
        if (!q) continue;
        if (choice === q.answer) ids.delete(id);
        else ids.add(id);
    }
    saveRetries(ids);
}

function animateQuestion() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const elements = [gu('questionText'), ...gu('optionsList').children];
    elements.forEach((el, i) => el.animate?.([
        {opacity: 0.25, transform: 'translateY(6px)'},
        {opacity: 1, transform: 'translateY(0)'}
    ], {duration: 185, delay: i * 22, easing: 'ease-out', fill: 'backwards'}));
}

function launchStudy() {
    gu('retryButton').onclick = startRetry;
 gu('quickStart').onclick=()=>{
  const accounts=loadJson(ACCOUNTS_STORAGE_KEY,[]);
  let account=accounts.find(x=>x.deviceGuest);
  if(!account){
   account={fullName:'Ученик '+crypto.getRandomValues(new Uint32Array(1))[0].toString().slice(-5),branch:'На устройстве',deviceGuest:true,learned:[],examResults:[],streaks:{},...gradeWallet()};
   saveJson(ACCOUNTS_STORAGE_KEY,[...accounts,account]);
  }
  saveJson(PROFILE_STORAGE_KEY,{fullName:account.fullName,branch:account.branch});saveJson(SESSION_STORAGE_KEY,account.fullName);applyAccountProgress(account);location.reload();
 };
 gu('switchLang').onclick=()=>{
  if(!currentQuestion?.kk||mode!=='learn'||!review.hidden||wrongInAttempt)return;
  isolatedlocalStorage.setItem('gu-math-lang',currentQuestion.kz?'ru':'kk');
  const raw=questions.find(x=>x.id===currentQuestion.id);
  const keep=currentQuestion;renderQuestion(raw);
  currentQuestion.order=keep.order;currentQuestion.options=keep.options;currentQuestion.answer=keep.answer;
  [...gu('optionsList').children].forEach((el,i)=>{el.children[1].textContent=keep.options[i]});
 };

 let saved=false;
 const connection=()=>gu('connection').textContent=navigator.onLine?(saved?'Скачано':'Онлайн'):'Офлайн';
 addEventListener('online',connection);addEventListener('offline',connection);connection();
 if('serviceWorker' in navigator && !window.Capacitor?.isNativePlatform?.())navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{saved=true;connection()}).catch(()=>{gu('connection').textContent='Без кэша'});
}

async function startRetry() {
    const dialog = gu('retryDialog');
    const list = gu('retryList');
    const ids = retryIds();
    showRetryCount(ids);
    list.textContent = 'Загрузка вопросов...';
    if (!dialog.open) dialog.showModal();
    if (!ids.size) {
        list.textContent = 'Пока нет ошибок. Здесь появятся вопросы, на которые ты ответишь неверно.';
        return;
    }
    if (!nctLoaded && [...ids].some(id => id.startsWith('nct-')) && !await loadNct()) {
        list.textContent = 'Не удалось загрузить задания ЕНТ.';
        const retry = document.createElement('button');
        retry.textContent = 'Повторить загрузку';
        retry.onclick = startRetry;
        list.append(retry);
        return;
    }
    if (!dialog.open) return;
    const queue = shuffled(questions.filter(q => ids.has(q.id)));
    if (!queue.length) {
        list.textContent = 'Сохранённые вопросы недоступны.';
        return;
    }
    let position = 0;
    function showNext() {
        const raw = queue[position++];
        const task = raw.kk && isolatedlocalStorage.getItem('gu-math-lang') === 'kk'
            ? {...raw, ...raw.kk, kz: true} : raw;
        const q = questionPresentation(task);
        list.replaceChildren();
        function append(tag, text) {
            const el = document.createElement(tag);
            el.textContent = text;
            list.append(el);
            return el;
        }
        append('small', 'Вопрос ' + position + ' из ' + queue.length);
        if (q.context) append('blockquote', q.context);
        const prompt = append('h3', q.q);
        prompt.tabIndex = -1;
        const choices = append('div', '');
        const note = append('p', '');
        note.setAttribute('role', 'status');
        const next = append('button', position < queue.length ? 'Пропустить' : 'Закрыть');
        next.onclick = () => position < queue.length ? showNext() : dialog.close();
        for (const index of shuffled([0,1,2,3])) {
            const btn = document.createElement('button');
            btn.textContent = q.options[index];
            btn.onclick = () => {
                btn.disabled = true;
                if (index !== q.answer) {
                    btn.className = 'missed';
                    note.textContent = q.kz ? 'Тағы бір рет көр.' : 'Попробуй ещё раз.';
                    return;
                }
                btn.className = 'solved';
                for (const option of choices.children) option.disabled = true;
                const pending = retryIds();
                pending.delete(q.id);
                saveRetries(pending);
                note.textContent = (q.kz ? 'Дұрыс! ' : 'Верно! ') + reviewFor({...q, fullPrompt: task.q}).why;
                next.textContent = position < queue.length ? 'Дальше' : 'Готово';
                next.className = 'primary';
                next.focus({preventScroll: true});
                const target = note.offsetHeight + next.offsetHeight < dialog.clientHeight - 130 ? next : note;
                target.scrollIntoView({block: 'nearest'});
            };
            choices.append(btn);
        }
        prompt.focus({preventScroll: true});
        dialog.scrollTop = 0;
    }
    showNext();
}
