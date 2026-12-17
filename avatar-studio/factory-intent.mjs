// Factory commands are local. No prompt text is evaluated as code or markup.
const people={abu:'абу',nick:'ник(?:а|у|ом)?',akela:'акел[ауеы]|акелой',diego:'диего',buklya:'букл[яюие]|буклей'};
const actions=[
    ['wave',/машет|привет|помах|машут|wave/i],
    ['wrong',/поддерж|ошиб|неверн|неправильн|wrong/i],
    ['correct',/верн.{1,5}ответ|правильн.{1,5}ответ|correct/i],
    ['finish',/финиш|побед|завершен|finish/i],
    ['jump',/прыг|прыж|jump/i],['dance',/танц|пляш|dance/i],
    ['think',/дума|размыш|задум|think/i],['blink',/морг|мига|blink/i],
    ['nod',/кив|nod/i],['idle',/поко[йея]|спокой|отдых|idle/i]
];
export function intent(text){
    const match=id=>new RegExp('(?:^|[^а-яё])(?:'+people[id]+')(?![а-яё])','i').test(text);
    const targets=/(?:^|[^а-яё])(?:всех|всем|все)(?![а-яё])/i.test(text)?
        Object.keys(people):Object.keys(people).filter(match);
    return {targets,motion:actions.find(([,pattern])=>pattern.test(text))?.[0]};
}
