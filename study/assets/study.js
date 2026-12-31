function storageForStudy(storage){
   const key=k=>'gu_study_v1:'+k;
   return {getItem:k=>storage.getItem(key(k)),setItem:(k,v)=>storage.setItem(key(k),v),removeItem:k=>storage.removeItem(key(k)),get guNotify(){return this.getItem('notify')},set guNotify(v){this.setItem('notify',v)}};
}
const isolatedlocalStorage=storageForStudy(window.localStorage);
const isolatedsessionStorage=storageForStudy(window.sessionStorage);
const gu=id=>document.getElementById(id);
const dayIndex=()=>Math.floor((Date.now()+18000000)/86400000);
const weekStart=()=>dayIndex()-(dayIndex()+3)%7;
const pointsKey=()=> 'gu-week-v1:'+getProfileKey(getProfile());
function points(){
 const s=loadJson(pointsKey(),{wins:{},miss:{},attempts:0,days:{}});
 return s;
}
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
function trackAnswer(q,index){
 if(!q||!getProfile())return;
 gu('switchLang').disabled=true;
 const s=points(),day=dayIndex(),correct=q.answer===index;
 s.attempts++;
 if(!correct)s.miss[q.id]=1;
 else {
  delete s.miss[q.id];
  if(!s.wins[q.id]){
   s.wins[q.id]=day;
   s.days[day]=(s.days[day]||0)+1;
   if(s.days[day]===10 && isolatedlocalStorage.guNotify==='1' && window.Notification?.permission==='granted')
    navigator.serviceWorker?.getRegistration().then(reg=>reg?.showNotification('GradeUp',{body:'Цель дня выполнена! 10 новых верных ответов.'})).catch(()=>{});
  }
 }
 saveJson(pointsKey(),s);
 if(mode==="learn")paintWeek();

}
function paintWeek(){
 const s=points(),week=weekStart(),today=dayIndex(),n=s.days[today]||0;
 gu('xpTitle').textContent='Моя неделя · сегодня '+n+(n<10?' из 10':' ✓');
 gu('xpFill').style.width=Math.min(100,n*10)+'%';
 gu('league').textContent='Новые вопросы, решённые с первой попытки';
 gu('week').replaceChildren(...['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map((name,i)=>{
  const day=week+i,b=document.createElement('div');b.textContent=name;let count=document.createElement('b');count.textContent=day>today?'·':s.days[day]||0;b.append(count);b.className=day===today?'today':'';return b;
 }));
 gu('goals').textContent='Вопросов для повторения - '+Object.keys(s.miss).length;

}
function launchStudy(){
 const logged=()=>!!getProfile()&&!!isolatedlocalStorage.getItem(SESSION_STORAGE_KEY);
 const update=()=>{gu('journey').hidden=!logged();if(logged())paintWeek()};
 new MutationObserver(update).observe(gu('welcomeOverlay'),{attributes:true,attributeFilter:['class']});update();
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
 gu('achievements').onclick=()=>{paintWeek();missedQuestions();gu('journeyBox').showModal()};
 
 const notify=()=>gu('remind').textContent=isolatedlocalStorage.guNotify==='1'?'Отключить уведомления':'Уведомлять о выполнении цели';
 notify();gu('remind').hidden=!window.Notification||!navigator.serviceWorker;
 gu('remind').onclick=async()=>{if(isolatedlocalStorage.guNotify==='1')isolatedlocalStorage.guNotify='0';else if(await Notification.requestPermission()==='granted')isolatedlocalStorage.guNotify='1';else{gu('remind').textContent='Уведомления запрещены браузером';return}notify()};
 let saved=false;
 const connection=()=>gu('connection').textContent=navigator.onLine?(saved?'Скачано':'Онлайн'):'Офлайн';
 addEventListener('online',connection);addEventListener('offline',connection);connection();
 if('serviceWorker' in navigator && !window.Capacitor?.isNativePlatform?.())navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{saved=true;connection()}).catch(()=>{gu('connection').textContent='Без кэша'});
}

function missedQuestions(){
 const list=gu('retryList');
 list.replaceChildren();
 const pointsCache=points().miss; const items=questions.filter(q=>pointsCache[q.id]);
 if(!items.length)list.textContent='Здесь появятся вопросы, в которых ты ошибся.';
 for(const raw of items){
  const q=raw.kk&&isolatedlocalStorage.getItem('gu-math-lang')==='kk'?{...raw,...raw.kk}:raw;
  const card=document.createElement('section'),title=document.createElement('p'),note=document.createElement('p');
  title.textContent=[q.context,q.q].filter(Boolean).join('\n');card.append(title);
  for(const index of shuffled([0,1,2,3])){
   const btn=document.createElement('button');btn.textContent=q.options[index];
   btn.onclick=()=>{
    btn.disabled=true;
    if(index!==q.answer){btn.className='missed';note.textContent='Попробуй ещё раз.';return}
    btn.className='solved';note.style.whiteSpace='pre-line';
    note.textContent=q.nctLevel ? reviewFor({...questionPresentation(q),fullPrompt:q.q}).why : q.explanation;
    for(const b of card.querySelectorAll('button'))b.disabled=true;
    const s=points();delete s.miss[q.id];saveJson(pointsKey(),s);paintWeek();
   };
   card.append(btn);
  }
  card.append(note);list.append(card);
 }
}
