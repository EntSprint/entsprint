let root;
const $=id=>root.getElementById(id);
if(location.pathname==='/factory-library.html') location.replace('/factory.html#/characters/abu');
const status=msg=>$('status').textContent=msg;
const options=(id,map)=>$(id).replaceChildren(...Object.entries(map).map(([key,value])=>new Option(value,key)));
let state,api,animal='monkey',all=false,compare=false,model=[],draft={},playing=true,tour=false,time=0,last=0,revision=0;
const looks=new Map();
const groups={outfit:'Верх',pants:'Низ',shoes:'Обувь',accessory:'Аксессуар'};
async function request(command,body){
    const response=await fetch('/library/'+command,body?{method:'POST',headers:{'Content-Type':'application/json','X-Factory':state.token},body:JSON.stringify(body)}:{});
    const data=await response.json();
    if(!response.ok)throw Error(data.error);
    return data;
}
function history(){
    const id=api.actors[animal].id;
    options('versions',Object.fromEntries(state.versions.map((v,i)=>[i,v]).filter(([,v])=>v.id===id).reverse().map(([i,v])=>['v'+i,v.at]).concat([['base','Исходный образ']])));
    options('releases',Object.fromEntries([...state.releases].reverse().map(r=>[r.sha,r.at+' - '+r.sha.slice(0,8)+' - '+r.status])));
    $('rollback').disabled=!state.releases.length;
    for(const option of $('releases').options)option.disabled=option.index!==0;
}
const labels={head:'Голова',torso:'Корпус',tail:'Хвост',arm:'Рука',wing:'Крыло',hand:'Кисть',leg:'Нога',foot:'Стопа',clothing:'Одежда'};
function axes(){
    $('axes').replaceChildren();
    for(const [key,name] of Object.entries({dx:'По горизонтали',dy:'По вертикали',angle:'Угол'})){
        const label=document.createElement('label'),input=document.createElement('input'),value=document.createElement('output');
        const part=$('part').value;
        Object.assign(input,{type:'range',min:-8,max:8,value:draft[part]?.[key]||0});
        value.value=input.value;
        input.oninput=()=>{(draft[part]??={})[key]=+input.value;value.value=input.value;};
        label.append(name+' ',value,input);$('axes').append(label);
    }
    $('emotion').value=draft.emotion||'auto';
}
async function refresh(){
    const version=++revision;
    const config=Object.fromEntries(Object.keys(groups).map(g=>[g,$(g).value]));
    looks.set(animal,config);
    const figures=[];
    const next=[];
    for(const key of all?Object.keys(api.actors):compare?[animal,animal]:[animal]){
        const m=await api.fit(key,looks.get(key)||{});
        const fig=document.createElement('figure'),c=document.createElement('canvas'),label=document.createElement('figcaption');
        c.width=c.height=all?320:640;
        const before=compare&&!next.length;
        label.textContent=(state.names?.[key]?.name||m.actor.name)+(compare?before?' - до':' - после':'');
        fig.append(c,label);figures.push(fig);
        next.push({m,c,before,key});
    }
    if(revision!==version)return;
    model=next;$('screen').classList.toggle('group',all);$('screen').replaceChildren(...figures);
    $('compare').setAttribute('aria-pressed',compare);
}
function select(key){
    animal=key;all=compare=false;
    for(const group of Object.keys(groups)){
        const picker=$(group);
        picker.value=looks.get(key)?.[group]||picker.options[0].value;
    }
    const a=api.actors[key];
    draft=structuredClone(state.saved[a.id]||{});
    $('emotion').value=draft.emotion||'auto';
    $('name').textContent=(state.names?.[key]?.name||a.name)+' · '+(state.prices[key]?state.prices[key]+' GC':'Бесплатно');
    options('part',Object.fromEntries(a.layers.filter(l=>!l.id.startsWith('face')).map(l=>{
        const [part,side]=l.id.split('-');
        return [l.id,labels[part]+(side?side==='left'?' слева':' справа':'')];
    }).concat([['clothing',labels.clothing]])));
    $('part').value='head';
    for(const button of $('tabs').children)button.setAttribute('aria-pressed',button.value===key);
    history();axes();refresh();
}
function play(value){playing=value;$('play').textContent=value?'Пауза':'Пуск';}
let frame;
function tick(now){
    if(root.host.parentElement.hidden){last=0;return;}
    if(last&&playing)time+=(now-last)/1000*Number($('speed').value);
    last=now;
    if(time>=4){
        time%=4;
        if(tour)$('motion').selectedIndex=($('motion').selectedIndex+1)%api.tracks.length;
    }
    $('frame').value=Math.floor(time*60);$('time').value=$('frame').value+' / 239';
    for(const {c,m,before,key} of model)api.paint(c,m,$('motion').value,time,!before&&key===animal?draft:state.saved[m.actor.id]||{});
    frame=requestAnimationFrame(tick);
}
async function init(){
    state=await request('state');
    const script=document.createElement('script');
    script.src='/library/'+state.script;
    await new Promise((resolve,reject)=>{script.onload=resolve;script.onerror=reject;document.head.append(script);});
    api=window.GradeUpActors;
    for(const [key,a] of Object.entries({...api.actors,all:{name:'Все пять'}})){
        const b=document.createElement('button');b.textContent=state.names?.[key]?.name || a.name;b.value=key;
        b.onclick=()=>{if(key==='all'){all=true;compare=false;refresh();}
            else if(key===animal||JSON.stringify(draft)===JSON.stringify(state.saved[api.actors[animal].id]||{})||confirm('Открыть другого персонажа без сохранения правок?')){
                if(key===animal){all=compare=false;refresh();}else select(key);
            }};
        $('tabs').append(b);
    }
    options('motion',{idle:'Ожидание',breathe:'Дыхание',wave:'Приветствие',correct:'Верный ответ',wrong:'Ошибка',finish:'Финиш',think:'Размышление',blink:'Моргание',dance:'Танец',nod:'Кивок',jump:'Прыжок'});
    $('motion').value='wave';
    for(const [g,name] of Object.entries(groups)){
        const label=document.createElement('label'),s=document.createElement('select');s.id=g;s.onchange=refresh;
        label.append(name,s);$('items').append(label);
        options(g,Object.fromEntries(Object.entries(api.catalog[g]).map(([key,v])=>[key,v.name+' · '+(state.prices[key]||0)+' GC'])));
    }
    $('part').onchange=axes;$('emotion').onchange=()=>draft.emotion=$('emotion').value;
    $('play').onclick=()=>play(!playing);
    $('tour').onclick=()=>{tour=!tour;$('tour').setAttribute('aria-pressed',tour);play(true);time=0;};
    $('frame').oninput=()=>{play(false);time=+$('frame').value/60;};
    $('motion').onchange=()=>{time=0;play(true);};
    $('compare').onclick=()=>{all=false;compare=!compare;refresh();};
    $('restore').onclick=()=>{draft=structuredClone(state.versions[$('versions').value.slice(1)]?.edits||{});axes();status('Версия в редакторе. Сохраните её для публикации.');};
    for(const cmd of ['save','publish','rollback'])$(cmd).onclick=async()=>{
        if(cmd==='rollback'&&!confirm('Отменить последнюю публикацию на gradeup-ent.me?'))return;
        $(cmd).disabled=true;status('Выполняется проверка...');$('status').scrollIntoView();
        try{
            if(cmd==='publish'&&JSON.stringify(draft)!==JSON.stringify(state.saved[api.actors[animal].id]||{})){
                state=await request('save',{id:api.actors[animal].id,edits:draft,version:state.versions.length});
                history();
            }
            state=await request(cmd,{id:api.actors[animal].id,edits:draft,sha:$('releases').value,version:state.versions.length});
            status(cmd==='save'?'Версия сохранена':'Проверено на сайте');history();
        }catch(e){
            status(e.message);
            const next=await request('state').catch(()=>null);
            if(next){state=next;history();}
        }
        finally{$(cmd).disabled=false;}
    };
    $('workspace').hidden=false;status('');select(animal);
    new IntersectionObserver(([entry])=>{
        cancelAnimationFrame(frame);
        last=0;
        if(entry.isIntersecting) frame=requestAnimationFrame(tick);
    }).observe(root.host);
}
let ready;
export async function openLibrary(host,id){
    if(!ready){
        root=host.shadowRoot||host.attachShadow({mode:'open'});
        root.textContent='Загружаю персонажей...';
        ready=(async()=>{
            const response=await fetch('/factory-library.html');
            if(!response.ok) throw Error('Не удалось открыть библиотеку');
            const doc=new DOMParser().parseFromString(await response.text(),'text/html');
            root.replaceChildren(doc.querySelector('link[rel=stylesheet]'),doc.querySelector('style'),doc.querySelector('article'));
            $('publish').closest('fieldset').hidden=true;
            await init();
        })().catch(error=>{ready=null;throw error;});
    }
    await ready;
    const key=Object.keys(api.actors).find(k=>api.actors[k].id===id);
    if(key) Array.from($('tabs').children).find(b=>b.value===key).click();
}
