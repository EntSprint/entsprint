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
   if(s.days[day]===10 && localStorage.guNotify==='1' && window.Notification?.permission==='granted')
    navigator.serviceWorker?.getRegistration().then(reg=>reg?.showNotification('GradeUp',{body:'Цель дня выполнена! 10 новых верных ответов.'})).catch(()=>{});
  }
 }
 saveJson(pointsKey(),s);
 if(mode==="learn")paintXP();

}
function paintXP(){
 const s=points(),week=weekStart(),today=dayIndex(),n=s.days[today]||0;
 const total=Object.keys(s.wins).length,weekly=Object.values(s.wins).filter(v=>v>=week&&v<week+7).length;
 const league=weekly>=50?'Золотая':weekly>=20?'Серебряная':'Бронзовая';
 gu('xpTitle').textContent=weekly*10+' XP · '+Math.min(n,10)+' из 10 сегодня';
 gu('xpFill').style.width=Math.min(100,n*10)+'%';
 gu('league').textContent=league+' лига · '+weekly*10+' XP за неделю. '+(weekly<50?'До следующей лиги '+((weekly<20?20:50)-weekly)*10+' XP.':'Высшая лига!');
 gu('week').replaceChildren(...['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map((name,i)=>{
  const day=week+i,b=document.createElement('div');b.textContent=name;let count=document.createElement('b');count.textContent=day>today?'·':s.days[day]||0;b.append(count);b.className=day===today?'today':'';return b;
 }));
 const rows=[['Первый шаг',1],['Знаток',25],['Эксперт',100],['Мастер',500]];
 gu('goals').replaceChildren(...rows.map(([name,goal])=>{
  const b=document.createElement('div');b.textContent=(total>=goal?'✓  ':'◇  ')+name+' · '+Math.min(total,goal)+' из '+goal;b.classList.toggle('won',total>=goal);return b;
 }));
 const p=document.createElement('p');p.textContent='За каждый новый вопрос, решённый с первой попытки в раунде, начисляется 10 XP один раз. Всего '+total*10+' XP. Повторить вопросов после ошибок - '+Object.keys(s.miss).length+'.';gu('goals').append(p);
}
function launchStudy(){
 const logged=()=>!!getProfile()&&!!localStorage.getItem(SESSION_STORAGE_KEY);
 const update=()=>{gu('journey').hidden=!logged();if(logged())paintXP()};
 new MutationObserver(update).observe(gu('welcomeOverlay'),{attributes:true,attributeFilter:['class']});update();
 gu('quickStart').onclick=()=>location.assign('./study/');
 gu('switchLang').onclick=()=>{
  if(!currentQuestion?.kk||mode!=='learn'||!review.hidden||wrongInAttempt)return;
  localStorage.setItem('gu-math-lang',currentQuestion.kz?'ru':'kk');
  const raw=questions.find(x=>x.id===currentQuestion.id);
  const keep=currentQuestion;renderQuestion(raw);
  currentQuestion.order=keep.order;currentQuestion.options=keep.options;currentQuestion.answer=keep.answer;
  [...gu('optionsList').children].forEach((el,i)=>{el.children[1].textContent=keep.options[i]});
 };
 gu('achievements').onclick=()=>{paintXP();missedQuestions();gu('journeyBox').showModal()};
 
 gu('remind').hidden=true;
 gu('connection').outerHTML='<a style="color:#90c2ff;font-size:13px" href="./study/">Офлайн</a>';

}

function missedQuestions(){
 const list=gu('retryList');
 list.replaceChildren();
 const pointsCache=points().miss; const items=questions.filter(q=>pointsCache[q.id]);
 if(!items.length)list.textContent='Здесь появятся вопросы, в которых ты ошибся.';
 for(const raw of items){
  const q=raw.kk&&localStorage.getItem('gu-math-lang')==='kk'?{...raw,...raw.kk}:raw;
  const card=document.createElement('section'),title=document.createElement('p'),note=document.createElement('p');
  title.textContent=[q.context,q.q].filter(Boolean).join('\n');card.append(title);
  for(const index of shuffled([0,1,2,3])){
   const btn=document.createElement('button');btn.textContent=q.options[index];
   btn.onclick=()=>{
    btn.disabled=true;
    if(index!==q.answer){btn.className='missed';note.textContent='Попробуй ещё раз.';return}
    btn.className='solved';note.textContent=q.explanation;
    for(const b of card.querySelectorAll('button'))b.disabled=true;
    const s=points();delete s.miss[q.id];saveJson(pointsKey(),s);paintXP();
   };
   card.append(btn);
  }
  card.append(note);list.append(card);
 }
}
