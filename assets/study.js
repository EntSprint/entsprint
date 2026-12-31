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

function animateQuestion() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const elements = [gu('questionText'), ...gu('optionsList').children];
    elements.forEach((el, i) => el.animate?.([
        {opacity: 0.25, transform: 'translateY(6px)'},
        {opacity: 1, transform: 'translateY(0)'}
    ], {duration: 185, delay: i * 22, easing: 'ease-out', fill: 'backwards'}));
}

function launchStudy() {
 gu('switchLang').onclick=()=>{
  if(!currentQuestion?.kk||mode!=='learn'||!review.hidden||wrongInAttempt)return;
  localStorage.setItem('gu-math-lang',currentQuestion.kz?'ru':'kk');
  const raw=questions.find(x=>x.id===currentQuestion.id);
  const keep=currentQuestion;renderQuestion(raw);
  currentQuestion.order=keep.order;currentQuestion.options=keep.options;currentQuestion.answer=keep.answer;
  [...gu('optionsList').children].forEach((el,i)=>{el.children[1].textContent=keep.options[i]});
 };


}
