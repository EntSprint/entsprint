// Local cup plus a separately gated, server-scored online duel.
(() => {
    "use strict";
    const arena = document.getElementById("arena");
    const stage = arena.querySelector(".ga-scene");
    const games = [
        ["Пол - лава", "🌋", "Прыгни на платформу с правильным ответом. До конца отсчёта можно передумать. За каждый верный ответ получишь 2 очка."],
        ["Барьерный бег", "🏁", "Прыгай перед красным барьером. Каждый чистый прыжок приносит 1 очко."],
        ["Звездопад", "⭐", "Перемещайся между тремя дорожками. Звезда даёт 1 очко, бомба отнимает 1 очко этого раунда."]
    ];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let duo = false, labels, scores, order, round, deck, models;
    let frame, input, generation = 0;
    const element = (parent, tag, cls, text) => {
        const node = document.createElement(tag);
        if (cls) node.className = cls;
        if (text != null) node.textContent = text;
        parent.append(node);
        return node;
    };
    function button(parent, text, handler, cls, immediate = false) {
        const b = element(parent, "button", cls, text);
        b.type = "button";
        if (immediate) b.onpointerdown = e => {
            if (e.button === 0) { e.preventDefault(); handler(); }
        };
        b.onclick = e => { if (!immediate || !e.detail) handler(); };
        return b;
    }
    function clear(cls = "") {
        generation++;
        cancelAnimationFrame(frame);
        input = null;
        stage.replaceChildren();
        stage.className = "ga-scene " + cls;
        arena.scrollTop = 0;
    }
    // Game clock stops while hidden and tolerates slow frames on mobile.
    function animate(step) {
        const token = generation;
        let last = performance.now(), elapsed = 0;
        function tick(now) {
            if (token !== generation || !arena.open) return;
            if (!document.hidden) elapsed += Math.min(75, Math.max(0, now - last));
            last = now;
            if (step(elapsed) !== false && token === generation) frame = requestAnimationFrame(tick);
        }
        frame = requestAnimationFrame(tick);
    }
    function actor(parent, i, size = 224) {
        const canvas = element(parent, "canvas");
        canvas.width = canvas.height = size;
        canvas.setAttribute("aria-hidden","true");
        let last = -100;
        const draw = (time, motion = "idle") => {
            if (time - last < 50 || (reduced.matches && last >= 0)) return;
            last = time;
            GradeUpActors.paint(canvas, models[i], motion, time / 1000);
        };
        draw(0);
        return draw;
    }
    function notice(text) {
        clear();
        const panel = element(stage,"div","ga-panel");
        element(panel,"p","",text);
        button(panel,"Вернуться", () => arena.close());
    }
    document.getElementById("arenaNav").onclick = async () => {
        if (arena.open) return;
        closeLessonDropdown();
        arena.showModal();
        if (mode === "exam" && timerId && !examTerminated) {
            notice("Сначала заверши тест. Таймер продолжает идти.");
            return;
        }
        clear();
        const token = generation;
        element(stage,"h2","","Готовим арену...");
        const avatar = normalizeAvatar(getCurrentAccount()?.avatarConfig);
        const rival = normalizeAvatar({animal:avatar.animal === "fox" ? "monkey" : "fox"});
        try {
            const ready = await Promise.all([avatar,rival].map(a => GradeUpActors.fit(a.animal,a)));
            if (generation !== token || !arena.open) return;
            models = ready;
            lobby();
        } catch {
            if (generation === token) notice("Не удалось загрузить аватары. Проверь соединение и открой арену снова.");
        }
    };
    arena.querySelector(".ga-top button").onclick = () => arena.close();
    arena.onclose = () => { clear(); models = null; };
    arena.onkeydown = e => {
        if (!input || e.altKey || e.ctrlKey || e.metaKey) return;
        const index = ["KeyA","KeyS","KeyD","KeyF","KeyJ","KeyK","KeyL","Semicolon"].indexOf(e.code);
        if (index < 0) return;
        e.preventDefault();
        if (!e.repeat) input(index >> 2, index % 4);
    };
    function lobby() {
        clear();
        element(stage,"h2","","Кубок арены");
        element(stage,"p","","3 мини-игры · 2 игрока");
        const hero = element(stage,"div","ga-hero");
        const draw = actor(hero,0,512);
        animate(t => draw(t));
        const actions = element(stage,"div","ga-actions");
        const tabs = element(actions,"div","ga-tabs");
        const hint = element(actions,"p");
        function choose(local) {
            duo = local;
            [...tabs.children].forEach((b,i) => b.setAttribute("aria-pressed",String(duo === Boolean(i))));
            hint.textContent = duo ? "Два игрока на одном устройстве" : "Соперником управляет компьютер";
        }
        button(tabs,"С ботом",() => choose(false));
        button(tabs,"Вдвоём",() => choose(true));
        choose(duo);
        if (window.GradeUpSecurity?.state && window.ENTSPRINT_CONFIG?.arenaEnabled === true)
            button(actions,"Newton · Пол - лава онлайн",online);
        button(actions,"Крутить колесо",start,"ga-go");
    }
    // The authenticated server owns matchmaking, clocks, questions and scoring.
    // Never switch to a local opponent when an online call fails.
    function online() {
        clear();
        const session = {closed:false};
        const api = window.GradeUpSecurity;
        let view = "", state, pending, polling, left, netPlayers, redraw, wake;
        const localRival = models[1];
        const uid = api.user.uid;
        const request = payload => api.request("arena",payload);
        function stop() {
            if (session.closed) return;
            session.closed=true;
            clearTimeout(wake);
            if (models) models[1]=localRival;
            if (api.user?.uid===uid) request({command:"leave"}).catch(()=>{});
            arena.removeEventListener("close",stop,true);
        }
        arena.addEventListener("close",stop,true);
        function end(message) {
            stop();
            clear();
            const panel=element(stage,"div","ga-panel");
            element(panel,"h2","",message);
            if (state?.phase==="finished") element(panel,"div","ga-result",state.scores.join(" : "));
            button(panel,"В лобби",lobby,"ga-go");
        }
        function screen(title) {
            clear();
            const panel=element(stage,"div","ga-panel");
            element(panel,"h2","",title);
            left=element(panel,"p");
            button(panel,"Отменить",()=>{ stop(); lobby(); });
        }
        function showRound() {
            labels=["Ты","Соперник"];
            scores=state.scores;
            const game=field("ga-lava");
            netPlayers=game.players;
            const q=element(stage,"p","ga-question",state.text);
            game.area.before(q);
            const pads=state.options.map((option,n)=>{
                const pad=button(game.area,option,()=>{
                    if (pending!=null || state.phase!=="playing" || state.choice!=null) return;
                    pending=n;
                    redraw();
                    if (!polling) schedule(0);
                },"ga-island");
                pad.style.left=n%2*53+"%";
                pad.style.top=30+Math.floor(n/2)*44+"%";
                return pad;
            });
            const hint=element(stage,"p","ga-question");
            netPlayers.forEach(({el})=>{game.area.append(el);el.style.width="min(20%,9vh)";});
            redraw=()=>{
                const review=state.phase==="review";
                hint.textContent=review ? "Верно: "+state.options[state.correct] :
                    state.choice!=null ? "Ответ принят" : pending!=null ? "Отправляем..." : "Выбери платформу. Ответ изменить нельзя.";
                pads.forEach((pad,n)=>{
                    pad.disabled=review || pending!=null || state.choice!=null;
                    pad.classList.toggle("good",review && n===state.correct);
                    pad.classList.toggle("bad",review && n!==state.correct);
                });
            };
            animate(t=>{
                scores=state.scores;
                game.update((state.round+1)+" из 3 · "+Math.ceil(Math.max(0,state.until-performance.now())/1000)+" с");
                netPlayers.forEach(({move},i)=>{
                    const pos=i ? state.opponent : state.choice ?? pending;
                    move((pos==null ? 50 : 24+pos%2*52)+(i?8:-8),pos==null?24:31+Math.floor(pos/2)*44,t);
                });
            });
        }
        function schedule(delay) {
            clearTimeout(wake);
            wake=setTimeout(sync,delay);
        }
        async function sync() {
            if (session.closed || !arena.open) return;
            if (api.user?.uid!==uid) return end("Войди заново");
            polling=true;
            const sent=pending;
            try {
                const next=await request(!state ? {command:"join"} : sent!=null ?
                    {command:"answer",match:state.match,round:state.round,choice:sent} : {command:"poll"});
                if (session.closed || !arena.open) return;
                if (sent!=null || next.round!==state?.round || next.phase!=="playing") pending=null;
                state=next;
                state.until=performance.now()+state.remaining;
                if (state.phase==="closed") return end("Поиск или матч завершён");
                if (state.phase==="finished") return end(state.scores[0]===state.scores[1]?"Ничья!":state.scores[0]>state.scores[1]?"Победа!":"Соперник победил");
                const current=state.round ?? state.phase;
                if (view!==current) {
                    if (state.phase==="waiting") screen("Поиск соперника");
                    else {
                        if (!session.loaded) {
                            const rival=normalizeAvatar(state.avatar);
                            const model=await GradeUpActors.fit(rival.animal,rival);
                            if (session.closed || !arena.open) return;
                            models[1]=model;
                            session.loaded=true;
                        }
                        if (state.phase==="ready") screen("Соперник найден");
                        else showRound();
                    }
                    view=current;
                }
                if (state.round!=null) redraw();
                else left.textContent="Newton · Пол - лава · "+Math.ceil(state.remaining/1000)+" с";
                schedule(state.phase==="waiting"?1800:1100);
            } catch(error) {
                if (session.closed || !arena.open) return;
                if (sent!=null && error.code?.endsWith("failed-precondition")) { pending=null; schedule(600); }
                else if (error.code?.endsWith("resource-exhausted") && state) schedule(1400);
                else end(api.errorMessage(error));
            } finally { polling=false; }
        }
        screen("Поиск соперника");
        sync();
    }
    function start() {
        deck = shuffled(questions.filter(q => /^u\d+-/.test(q.id) && !q.image && q.q.length <= 88 &&
            q.options.length === 4 && q.options.every(a => a.length <= 24) && Number.isInteger(q.answer)));
        if (deck.length < 3) return notice("Вопросы ещё не загрузились. Открой арену через несколько секунд.");
        labels = duo ? ["Игрок 1","Игрок 2"] : ["Ты","Бот"];
        scores = [0,0];
        round = 0;
        order = shuffled([0,1,2]);
        spin();
    }
    function spin() {
        clear();
        const id = order[round];
        element(stage,"h2","","Раунд " + (round+1) + " из 3");
        const wheel = element(stage,"div","ga-wheel");
        const disc = element(wheel,"div","ga-disc");
        for (let n=0;n<6;n++) {
            element(disc,"span","",games[n%3][1]).style.transform = "rotate("+n*60+"deg)";
        }
        const title = element(stage,"h2","","Выбор игры");
        title.setAttribute("aria-live","polite");
        const go = button(stage,"Правила игры",brief,"ga-go");
        go.style.visibility = "hidden";
        disc.getBoundingClientRect();
        disc.style.transform = "rotate("+(1440-id*60)+"deg)";
        animate(t => {
            if (t < 2700 && !reduced.matches) return;
            title.textContent = games[id][0];
            go.style.visibility = "";
            return false;
        });
    }
    function brief() {
        clear();
        const id = order[round], game = games[id];
        const panel = element(stage,"div","ga-panel");
        element(panel,"h2","",game[1]+" "+game[0]);
        element(panel,"p","",game[2]);
        element(panel,"p","",[
            duo ? "Первый игрок выбирает ответ в синем ряду, второй в оранжевом." : "Нажми на нужную платформу.",
            duo ? "Синяя кнопка для верхней дорожки, оранжевая для нижней." : "Нажимай «Прыжок» или касайся трассы.",
            duo ? "Первый игрок слева, второй справа. Выбирайте дорожку кнопками под полем." : "Выбирай одну из трёх кнопок под полем. Твои дорожки слева."
        ][id]);
        if (matchMedia("(pointer:fine)").matches) {
            element(panel,"p","",["A S D F","A","A S D"][id]+(duo ? "    /    "+["J K L ;","J","J K L"][id] : ""));
        }
        button(panel,"Начать",() => [() => lava(0),race,stars][id](),"ga-go");
    }
    function field(cls) {
        clear(cls);
        const bar = element(stage,"div","ga-scores");
        const left = element(element(bar,"b","",labels[0]),"strong");
        const clock = element(bar,"span");
        const right = element(element(bar,"b","",labels[1]),"strong");
        function update(text) {
            if (left.textContent !== String(scores[0])) left.textContent = scores[0];
            if (right.textContent !== String(scores[1])) right.textContent = scores[1];
            if (clock.textContent !== text) clock.textContent = text;
        }
        update("Раунд "+(round+1));
        const area = element(stage,"div","ga-field");
        const players = labels.map((_,i) => {
            const el = element(area,"div","ga-player"+(i ? " second":""));
            const draw = actor(el,i);
            function move(x,y,t) {
                el.style.left = x+"%";
                el.style.top = y+"%";
                draw(t);
            }
            return {el,move};
        });
        return {area,players,update};
    }
    function controls(count, action) {
        input = (p,n) => { if ((duo || !p) && n<count) action(p,n); };
        let row;
        for (let p=0;p<(duo?2:1);p++) {
            if (!p || count===4) row = element(stage,"div","ga-pads"+(duo && count!==4?" dual":""));
            for (let n=0;n<count;n++) {
                const text = count===1 ? (duo?labels[p]+" ↑":"Прыжок ↑") : String(n+1);
                const b = button(row,text,() => action(p,n),"",true);
                b.setAttribute("aria-label",labels[p]+", "+text);
            }
        }
    }
    function lava(index) {
        const {area,players,update} = field("ga-lava");
        const q = deck[index];
        const question = element(stage,"p","ga-question",q.q);
        area.before(question);
        const choices = shuffled([0,1,2,3]), correct = choices.indexOf(q.answer);
        const picks = [-1,-1], jump = [-500,-500];
        const origin = [[42,24],[58,24]], current = origin.map(point => point.slice());
        let now = 0, done = false, end = 0;
        function pick(p,n) {
            if (done || picks[p] === n) return;
            origin[p]=current[p].slice();
            picks[p]=n;
            jump[p]=now;
        }
        const pads = choices.map((k,n) => {
            const pad = button(area,(n+1)+". "+q.options[k],() => { if (!duo) pick(0,n); },"ga-island");
            pad.style.left = n%2*53+"%";
            pad.style.top = (30+Math.floor(n/2)*44)+"%";
            if (duo) pad.disabled = true;
            return pad;
        });
        players.forEach(({el}) => {
            area.append(el);
            el.style.width = "min(20%,9vh)";
        });
        if (duo) controls(4,pick);
        else {
            input = (p,n) => { if (!p) pick(0,n); };
            element(stage,"p","ga-question","Прыгни на правильный ответ");
        }
        const botAnswer = Math.random()<.62 ? correct : (correct+1+Math.floor(Math.random()*3))%4;
        animate(t => {
            now=t;
            if (!duo && t>7100) pick(1,botAnswer);
            if (!done) update((index+1)+" из 3 · "+Math.max(0,Math.ceil((12000-t)/1000))+" с");
            if (!done && (t>=12000 || (picks.every(n=>n>=0) && t-Math.max(...jump)>1800))) {
                done=true;
                picks.forEach((n,p) => { if (n===correct) scores[p]+=2; });
                pads.forEach((pad,n) => pad.classList.add(n===correct?"good":"bad"));
                update("Ответ "+(correct+1));
                end=t;
                players.forEach(({el},i)=>el.classList.add(picks[i]===correct?"win":"hit"));
            }
            players.forEach(({move},i) => {
                const n=picks[i], x=n<0 ? 50 : 24+(n%2)*52;
                const y=n<0 ? 24 : 31+Math.floor(n/2)*44;
                const u=reduced.matches ? 1 : Math.min(1,(t-jump[i])/410);
                const [a,b]=origin[i];
                current[i]=[a+(x+(i?8:-8)-a)*u,b+(y-b)*u-44*u*(1-u)];
                move(...current[i],t);
            });
            if (done && t-end>1900) {
                if (index<2) lava(index+1); else finish();
            }
        });
    }
    function race() {
        const {area,players,update} = field("ga-track");
        const road = element(area,"div","ga-road");
        area.prepend(road);
        const rails = [];
        const blocks = players.map(({el},i) => {
            el.style.width="min(31%,17vh)";
            const base=43+i*46;
            const rail=element(road,"div","ga-rail");
            rail.style.top=base+"%";
            rails.push(rail);
            const block=element(area,"div","ga-block");
            block.style.top=base+"%";
            return block;
        });
        const jumps = [-1000,-1000];
        let now=0;
        function leap(i) { if (now-jumps[i]>=740) jumps[i]=now; }
        controls(1,leap);
        if (!duo) area.onpointerdown = () => leap(0);
        const hurdles = [2100];
        while (hurdles.length<6) hurdles.push(hurdles.at(-1)+1500+Math.random()*650);
        const bot = hurdles.map(t => t-(Math.random()<.7?350:680));
        let next=0;
        animate(t => {
            now=t;
            const delta=t-hurdles[next];
            if (!duo && t>=bot[next] && jumps[1]<bot[next]) leap(1);
            const height=jumps.map(start => Math.max(0,1-((t-start)/350-1)**2)*21);
            if (delta>=0 && next<hurdles.length) {
                height.forEach((h,i) => {
                    if(h>11) scores[i]++;
                    players[i].el.classList.add(h>11?"win":"hit");
                });
                next++;
            }
            update(next+" из 6");
            players.forEach(({move,el},i) => {
                if (next && t-hurdles[next-1]>460) el.classList.remove("win","hit");
                if (!reduced.matches) rails[i].style.backgroundPositionX=(-t*.23)%51.08+"px";
                move(21,43+i*46-height[i],t);
                const k=next && t-hurdles[next-1]<460 ? next-1 : next;
                blocks[i].style.left=k>=6?"-20%":(21+(hurdles[k]-t)*(.065+k*.005))+"%";
            });
            if (t>hurdles[5]+850) finish();
        });
    }
    function stars() {
        const {area,players,update} = field("ga-track");
        const lanes = element(area,"div","ga-lanes");
        area.prepend(lanes);
        for (let i=0;i<6;i++) element(lanes,"i");
        const base=scores.slice(), positions=[1,1];
        players.forEach(({el}) => el.style.width="21%");
        controls(3,(p,n) => positions[p]=n);
        const drops = players.map(() => ["⭐","💣"].map(symbol=>element(lanes,"span","ga-drop",symbol)));
        const x = (p,n) => (p*3+n+.5)*100/6;
        let botLane=0, wave=0, start=0, paths=shuffled([0,1,2]), caught=false;
        animate(t => {
            const travel=(t-start)/(1700-wave*120);
            if (travel>.52 && !duo) positions[1]=paths[botLane];
            if (travel>=1 && !caught) {
                caught=true;
                positions.forEach((pos,i) => {
                    if (pos===paths[0]) scores[i]++;
                    if (pos===paths[1]) scores[i]=Math.max(base[i],scores[i]-1);
                    if (pos!==paths[2]) players[i].el.classList.add(pos===paths[0]?"win":"hit");
                });
            }
            update((wave+1)+" из 6");
            players.forEach(({move},i) => {
                move(x(i,positions[i]),96,t);
                drops[i].forEach((d,n) => {
                    d.style.top=(travel*86)+"%";
                    d.style.left=x(i,paths[n])+"%";
                    d.hidden=caught;
                });
            });
            if (travel>1.32) {
                if (++wave===6) return finish();
                start=t;
                caught=false;
                players.forEach(({el})=>el.classList.remove("win","hit"));
                paths=shuffled([0,1,2]);
                botLane=Math.random()<.32 ? 2 : 0;
            }
        });
    }
    function finish() {
        clear();
        const final = ++round===3;
        const winner = scores[0]===scores[1] ? -1 : Number(scores[1]>scores[0]);
        const panel=element(stage,"div","ga-panel");
        element(panel,"h2","",!final?"Раунд завершён":winner<0?"Ничья!":!duo && !winner?"Победа!":labels[winner]+" побеждает!");
        const pair=element(panel,"div","ga-pair");
        const draws=labels.map((_,i)=>actor(pair,i,320));
        animate(t=>draws.forEach((draw,i)=>draw(t,final && winner===i?"finish":"idle")));
        element(panel,"p","",labels[0]+"  ·  Общий счёт  ·  "+labels[1]);
        element(panel,"div","ga-result",scores.join(" : "));
        button(panel,final?"Ещё матч":"Следующий раунд",final?start:spin,"ga-go");
        if (final) button(panel,"В лобби",lobby);
    }
})();
