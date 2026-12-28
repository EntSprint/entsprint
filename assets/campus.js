const Campus = (() => {
    const byId = id => document.getElementById(id);
    const key = section => "gradeup_" + section + "_v1:" + getProfileKey(getProfile());
    const today = () => QUEST_DAY_FORMAT.format(new Date());
    const dayAt = (date, delta) => new Date(Date.parse(date) + delta * 86400000).toISOString().slice(0,10);
    const read = () => loadJson(key("practice"), { days:{}, topics:{}, misses:{} });
    const reset = () => localStorage.removeItem(key("practice"));

    function record(question, correct) {
        if (!getProfile()) return;
        const data = read();
        const day = data.days[today()] ??= { attempts:0, right:0 };
        const subject = subjectOf(question);
        const label = subject + " · " + (question.language ? question.lesson : question.topic || question.lesson);
        const stats = data.topics[label] ??= { attempts:0, right:0 };
        day.attempts++;
        stats.attempts++;
        if (correct) {
            day.right++;
            stats.right++;
        }
        saveJson(key("practice"), data);
    }

    function miss(question) {
        if (!getProfile()) return;
        const data = read();
        const subject = subjectOf(question);
        data.misses[subject] = (data.misses[subject] || 0) + 1;
        saveJson(key("practice"), data);
    }

    function progress() {
        const {days, topics, misses} = read();
        const date = today();
        const active = Object.keys(days);
        const week = dayAt(date, -((new Date(date).getUTCDay()+6)%7));
        const sum = from => active.filter(d => d >= from && d <= date).reduce((n,d) => n + days[d].right,0);
        const xp = 10 * learned.size + 2 * sum("");
        const league = ["Бронзовая","Серебряная","Золотая","Платиновая","Алмазная","Легендарная"]
            [[100,300,700,1500,3000].filter(min => xp >= min).length];
        let streak = 0;
        let cursor = days[date] ? date : dayAt(date, -1);
        while (days[cursor]) { streak++; cursor = dayAt(cursor,-1); }
        const mathLabels = Object.fromEntries(mathCourse().map(q=>[q.subject + " · " + q.lesson, q.topic]));
        const weak = Object.entries(topics).filter(([,t]) => t.attempts >= 3 && t.right/t.attempts < 0.75)
            .sort(([,a],[,b]) => a.right/a.attempts - b.right/b.attempts).slice(0,4);
        const badges = [
            [sum("") >= 1,"Первый верный ответ"], [streak >= 3,"Три дня подряд"],
            [learned.size >= 10,"Знаток"], [getProfileExamResults().some(r => r.score === 100),"Без ошибок"]
        ];
        const task = (label,count,goal) => `<div>${label} · ${Math.min(count,goal)} из ${goal}
            <progress max="${goal}" value="${Math.min(count,goal)}"></progress></div>`;
        byId("insights").innerHTML = `
            <div class="insight-head"><strong>Уровень ${Math.floor(xp/100)+1} · ${xp} XP</strong>
                <span>${league} лига</span></div>
            <progress max="100" value="${xp%100}"></progress>
            <small>За верный ответ с первой попытки даём 2 XP, за выученный вопрос ещё 10 XP.</small>
            <h3>Серия · ${streak} ${ruPlural(streak,["день","дня","дней"])}</h3>
            <div class="calendar" aria-label="Последние 35 дней">${Array.from({length:35},(_,i)=>{
                const d = dayAt(date,i-34), n = days[d]?.attempts || 0;
                return `<button type="button" data-day="${d}" data-heat="${n >= 20 ? 3 : n >= 5 ? 2 : n ? 1 : 0}" aria-label="${d}, ответов ${n}">${Number(d.slice(-2))}</button>`;
            }).join("")}</div>
            <p id="dayDetails" role="status"></p>
            <h3>Задания</h3>
            ${task("Верных ответов за неделю",sum(week),35)}
            ${task("Верных ответов за месяц",sum(date.slice(0,8)+"01"),150)}
            <h3>Достижения</h3><div class="badges">${badges.map(([won,label]) =>
                `<span class="${won?"earned":""}">${won?"✓ ":""}${label}</span>`).join("")}</div>
            <h3>Что повторить</h3>
            ${weak.map(([topic,t]) => `<p>${escapeHtml(mathLabels[topic] || topic)} · ${t.right} из ${t.attempts}</p>`).join("") ||
                "<p>Здесь появятся темы, в которых после трёх попыток верны менее 75% ответов.</p>"}
            <small>Учитываем первый выбор в каждом показе вопроса при заучивании. Календарь и точность хранятся на этом устройстве.
            Ошибок до начала учёта по предметам · ${Math.max(0,errorCount-Object.values(misses).reduce((a,b)=>a+b,0))}</small>`;
        const select = d => {
            byId("dayDetails").textContent = d.split("-").reverse().join(".") + " · " +
                (days[d] ? "Верно " + days[d].right + " из " + days[d].attempts : "Нет ответов");
            byId("insights").querySelectorAll("[data-day]").forEach(el =>
                el.setAttribute("aria-pressed", String(el.dataset.day === d)));
        };
        byId("insights").querySelector(".calendar").onclick = e => {
            if (e.target.dataset.day) select(e.target.dataset.day);
        };
        select(date);
    }

    function branches(entries) {
        const totals = new Map();
        for (const {branch,learned} of entries) {
            if (branch) totals.set(branch, (totals.get(branch) || 0) + (Number(learned)||0));
        }
        byId("branchList").replaceChildren(...[...totals].sort((a,b)=>b[1]-a[1]).map(([name,total])=>{
            const li = document.createElement("li");
            li.textContent = name + " · " + total;
            return li;
        }));
    }

    const pet = animal => loadJson(key("pet") + ":" + animal, {});
    const nickname = animal => pet(animal).name;
    function avatar(animal) {
        const choice = pet(animal);
        const name = byId("petName"), room = byId("petRoom");
        name.placeholder = AVATAR_CATALOG.animal[animal].name;
        name.value = choice.name || "";
        room.value = choice.room || "classic";
        const stage = byId("avatarPreview").closest(".mascot-stage");
        stage.dataset.room = room.value;
        const save = () => {
            stage.dataset.room = room.value;
            saveJson(key("pet") + ":" + animal, {name:name.value.trim(),room:room.value});
        };
        name.oninput = room.onchange = save;
    }

    function demo(i = 0) {
        const list = [questions.find(q=>q.id==="u1-01"), mathCourse("ru")[0], mathCourse("kk")[3]].filter(Boolean);
        const question = list[i];
        const sample = byId("sample");
        sample.lang = question.language || "ru";
        const kk = sample.lang === "kk";
        const text = document.createElement("p");
        text.textContent = question.q;
        sample.replaceChildren(text);
        question.options.forEach((option,index)=>{
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = option;
            button.onclick = () => {
                for (const el of sample.querySelectorAll("button")) el.disabled = true;
                sample.children[question.answer+1].classList.add("right");
                if (index !== question.answer) button.classList.add("wrong");
                const why = document.createElement("p");
                why.setAttribute("role","status");
                why.textContent = (index === question.answer ? (kk ? "Дұрыс! " : "Верно! ") :
                    (kk ? "Дұрыс жауап - " : "Правильный ответ - ") + question.options[question.answer] + ". ") + question.explanation;
                const next = document.createElement("button");
                next.textContent = kk ? "Келесі сұрақ" : "Ещё вопрос";
                next.onclick = () => demo((i+1)%list.length);
                sample.append(why,next);
                next.focus({preventScroll:true});
            };
            sample.append(button);
        });
    }

    // These schematics appear after answering so the diagram cannot reveal the solution.
    const diagrams = {
        "u1-06": ["Центральная Азия", "Казахстан · Кыргызстан · Таджикистан · Туркменистан · Узбекистан"],
        "u1-09": ["Жайык и Эмба", "Бассейн Каспия"],
        "u1-10": ["Сырдарья и Амударья", "Бассейн Арала"],
        "u1-11": ["Чёрный Иртыш", "Зайсан", "Иртыш", "Обь"],
        "u1-23": ["Древнетюркские знаки", "1893 год", "Вильгельм Томсен установил звуковые значения"],
        "u1-33": ["Северный Казахстан", "Поселение Ботай", "Исследования Виктора Зайберта"],
        "u1-37": ["Запад · Дунай", "Алтай", "Восток · Маньчжурия"],
        "hist_2_2": ["Юг · Шаш и Сырдарья", "Юго-восток · Жетысу"],
        "hist_2_6": ["Верховья Сырдарьи", "Ферганская долина", "Давань"],
        "hist_2_12": ["Север · Балхаш", "Жетысу", "Юг · Иссык-Куль"],
        "hist_2_13": ["Восточный Туркестан", "Оазисы", "Турфан · Кашгар · Яркенд"],
        "hist_2_30": ["Чирчик и Ахангаран", "Правобережье Сырдарьи", "Шаш"],
        "hist_2_35": ["С запада на восток · около 6 000 км", "С севера на юг · около 1 000 км"]
    };
    function visual(question) {
        const diagram = byId("reviewDiagram");
        const id = question.id;
        const match = /^nct-hist-date-(\d{3})$/.exec(id);
        const labels = diagrams[id] || [];
        diagram.replaceChildren();
        diagram.hidden = !labels.length && !match;
        for (const label of labels) {
            const part = document.createElement("span");
            part.textContent = label;
            diagram.append(part);
        }
        if (match) {
            const link = document.createElement("a");
            link.textContent = "Сверить дату с таблицей НЦТ · № " + Number(match[1]) + " (PDF)";
            link.href = "https://testcenter.kz/wp-content/uploads/2026/09/100-Дата_История-Казахстана_2027.pdf";
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            diagram.append(link);
        }
    }

    function report() {
        if (!currentQuestion || mode !== "learn") return;
        const dialog = byId("reportDialog");
        byId("reportBody").value = "GradeUp · " + currentQuestion.id + "\n" + currentQuestion.fullPrompt + "\n\nОшибка: ";
        byId("reportStatus").textContent = "";
        dialog.showModal();
        byId("reportBody").focus();
    }

    function settings() {
        const system = matchMedia("(prefers-color-scheme: light)");
        const theme = byId("themeChoice");
        theme.value = localStorage.getItem("gradeup_theme") || "auto";
        function apply() {
            const light = theme.value === "auto" ? system.matches : theme.value === "light";
            document.documentElement.dataset.theme = light ? "light" : "dark";
            byId("themeBtn").textContent = light ? "☾" : "☀";
            byId("themeBtn").ariaLabel = light ? "Включить тёмную тему" : "Включить светлую тему";
            document.querySelector('meta[name="theme-color"]').content = light ? "#f3f6fc" : "#0b0f19";
        }
        theme.onchange = () => { localStorage.setItem("gradeup_theme",theme.value); apply(); };
        byId("themeBtn").onclick = () => {
            theme.value = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
            theme.onchange();
        };
        system.addEventListener("change",apply);
        apply();
        const language = byId("mathLanguage");
        language.value = localStorage.getItem("gradeup_math_lang") || "ru";
        language.onchange = () => {
            localStorage.setItem("gradeup_math_lang", language.value);
            const course = new Map(mathCourse().map(q=>[q.id,q]));
            const translate = q => course.get(q.id) || q;
            questions = questions.map(translate);
            questionIndex = questionIndex.map(translate);
            baseQuestions = baseQuestions.map(translate);
            explainQuestion = null;
        };
    }

    async function offline() {
        const status = byId("offlineStatus");
        status.textContent = "Проверяем доступность занятий без сети…";
        if (!("serviceWorker" in navigator)) {
            byId("offlineSave").hidden = true;
            status.textContent = "Для занятий без сети нужен браузер с поддержкой Service Worker и HTTPS.";
            return;
        }
        try {
            await navigator.serviceWorker.register("./sw.js");
            const registration = await navigator.serviceWorker.ready;
            const send = action => new Promise((resolve,reject) => {
                const channel = new MessageChannel();
                const timer = setTimeout(()=>reject(Error("timeout")),90000);
                channel.port1.onmessage = e => { clearTimeout(timer); resolve(e.data); };
                registration.active.postMessage(action,[channel.port2]);
            });
            const show = ready => {
                status.textContent = ready ? "Уроки и банк ЕНТ доступны без сети на этом устройстве." : "Для загрузки нужен интернет.";
                byId("offlineSave").textContent = ready ? "Обновить сохранённые уроки" : "Скачать уроки для занятий без сети";
            };
            show(await send("status"));
            byId("offlineSave").disabled = false;
            byId("offlineSave").onclick = async () => {
                byId("offlineSave").disabled = true;
                status.textContent = "Загружаем материалы…";
                try {
                    if (!await send("download")) throw Error("download");
                    show(true);
                } catch { status.textContent = "Загрузка не завершена. Проверь сеть и повтори попытку."; }
                finally { byId("offlineSave").disabled = false; }
            };
        } catch {
            status.textContent = "Не удалось подключить автономный режим. Попробуй перезагрузить страницу.";
        }
    }

    // Merge only study fields into the latest cloud snapshot. Replaying a pending
    // snapshot must preserve other devices' answers, wallet and profile changes.
    function mergeProgress(target, local) {
        const ids = new Set([...(target.learned || []), ...(local.learned || [])]);
        target.learned = [...ids];
        const streaks = {...target.streaks, ...local.streaks};
        for (const id of ids) delete streaks[id];
        target.streaks = streaks;
        for (const field of ["errors","timeSeconds"]) {
            target[field] = Math.max(Number(target[field])||0, Number(local[field])||0);
        }
        target.lessonStats = {...target.lessonStats};
        for (const [lesson,n] of Object.entries(local.lessonStats || {})) {
            target.lessonStats[lesson] = Math.max(Number(target.lessonStats[lesson])||0, Number(n)||0);
        }
        const results = [...(target.examResults || [])];
        const seen = new Set(results.map(row=>JSON.stringify(row)));
        for (const row of local.examResults || []) {
            const fingerprint = JSON.stringify(row);
            if (!seen.has(fingerprint)) results.push(row);
            seen.add(fingerprint);
        }
        target.examResults = results;
    }

    function init() {
        byId("showProfile").onchange = async event => {
            const toggle = event.target;
            const account = editCurrentAccount(row => { row.showProfile = toggle.checked; });
            if (!account) return;
            toggle.disabled = true;
            const saved = await saveCloudAccounts([account], {extrasOnly:true, updateVisibility:true});
            toggle.disabled = false;
            byId("privacyStatus").textContent = saved ? "Настройка рейтинга сохранена." :
                "Изменение сохранено только на устройстве. Видимость для других учеников не подтверждена.";
            publishLeaderboard();
        };
        settings();
        offline();
        byId("returnLogin").onclick = () => { byId("welcomeContinueBtn").click(); showAuthForm("login"); };
        byId("backWelcome").onclick = () => {
            byId("registrationStep").style.display = "none";
            byId("welcomeStep").style.display = "block";
            byId("welcomeDialog").scrollTop = 0;
        };
        byId("reportBtn").onclick = report;
        byId("reportCopy").onclick = async () => {
            try {
                await navigator.clipboard.writeText(byId("reportBody").value);
                byId("reportStatus").textContent = "Скопировано. Отправь сообщение администратору GradeUp.";
            } catch {
                byId("reportBody").select();
                byId("reportStatus").textContent = "Скопируй выделенный текст вручную.";
            }
        };
        byId("reportSend").hidden = !navigator.share;
        byId("reportSend").onclick = async () => {
            try { await navigator.share({text:byId("reportBody").value}); byId("reportDialog").close(); }
            catch (error) { if (error.name !== "AbortError") byId("reportStatus").textContent = "Скопируй текст для отправки."; }
        };
    }
    return { init, demo, visual, mergeProgress, progress, record, today, reset, avatar, nickname, branches, miss,
        errors: subject => read().misses[subject] || 0 };
})();
