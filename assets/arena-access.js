// One identity provider for the owner portal and the private arena.
const AVATAR_CATALOG = {
    ...GradeUpActors.catalog,
    bg: {
        navy: { background: '#0B0F19' },
        electric: { background: '#173C92' },
        aurora: { background: '#164148' },
        sunset: { background: '#502B54' },
        observatory: { background: '#1A2149' },
    },
};
function normalizeAvatar(input) {
    const equipped = {
        animal: 'monkey',
        outfit: 'hoodie_blue',
        pants: 'jeans_blue',
        shoes: 'sneakers_white',
        accessory: 'none',
        bg: 'navy',
    };
    for (const key of Object.keys(equipped)) {
        const item = input?.[key];
        if (typeof item === 'string' && Object.hasOwn(AVATAR_CATALOG[key], item)) equipped[key] = item;
    }
    return equipped;
}
function shuffled(input) {
    const items = input.slice();
    for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
}
let questions = [];
let arenaAuthorized = () => false;
export { arenaAuthorized, AVATAR_CATALOG, normalizeAvatar, shuffled, questions };
(() => {
    const security = window.GradeUpSecurity;
    const node = (id) => document.getElementById(id);
    const dialog = node('arena'),
        start = node('gateStart'),
        logout = node('gateLogout'),
        form = node('gateLogin');
    const email = node('gateEmail'),
        password = node('gatePass'),
        status = node('gateStatus');
    const key = 'gu-arena-appearance';
    let current = '',
        epoch = 0,
        busy = false,
        auto = true,
        outfit;
    try {
        const ticket = JSON.parse(sessionStorage.getItem(key));
        sessionStorage.removeItem(key);
        if (ticket && Date.now() - ticket.at >= 0 && Date.now() - ticket.at < 120000) {
            outfit = normalizeAvatar(ticket.avatar);
            if (ticket.portal === true) document.querySelector('main a').href = './recovery.html';
        }
    } catch {}
    function lock() {
        epoch++;
        current = approved = '';
        start.hidden = true;
        if (dialog.open) dialog.close();
    }
    const owner = (state, uid) =>
        !!uid &&
        state?.uid === uid &&
        !state.offlineCache &&
        state.status === 'active' &&
        state.access?.allAccess === true &&
        security.user?.uid === uid;
    let approved = '';
    arenaAuthorized = () => !!current && current === approved && owner(security.state, current);
    async function verify(uid) {
        const live = await security.request('getState');
        if (!owner(live, uid)) throw Error('Owner unavailable');
        return live;
    }
    async function enter() {
        if (busy || !current || dialog.open) return;
        const uid = current,
            check = epoch;
        busy = true;
        start.disabled = true;
        status.textContent = 'Проверяем доступ...';
        try {
            const live = await verify(uid);
            if (epoch !== check) return;
            const [game, bank] = await Promise.all([
                import('./arena.js?v=4'),
                fetch('./questions.json').then((r) => {
                    if (!r.ok) throw Error('Bank unavailable');
                    return r.json();
                }),
            ]);
            if (epoch !== check || !owner(live, uid) || !owner(security.state, uid)) return;
            questions = bank.map((q) => ({ ...q, answer: q.correct ?? q.answer }));
            status.textContent = 'Закрытый тест владельца';
            approved = uid;
            await game.launch(outfit ?? normalizeAvatar(live.profile?.avatarConfig));
        } catch {
            if (epoch === check)
                status.textContent =
                    'Не удалось подтвердить доступ или загрузить арену. Проверь сеть и повтори вход.';
        } finally {
            busy = false;
            start.disabled = false;
        }
    }
    function changed() {
        const uid = security.user?.uid;
        logout.hidden = !uid;
        form.hidden = !!uid;
        if (!owner(security.state, uid)) {
            lock();
            status.textContent = uid
                ? 'Тест доступен только подтверждённому владельцу. Для повторной проверки выйди и войди снова.'
                : 'Закрытый тест. Войди по почте и паролю кабинета владельца GradeUp.';
            return;
        }
        if (current !== uid) {
            lock();
            current = uid;
        }
        start.hidden = false;
        if (auto) {
            auto = false;
            enter();
        }
    }
    if (!security?.enabled) {
        status.textContent = 'Сервис входа недоступен. Обнови страницу.';
        return;
    }
    window.addEventListener('gradeup-auth-changed', changed);
    dialog.addEventListener('close', () => {
        approved = '';
    });
    window.addEventListener('pagehide', () => {
        epoch++;
        approved = '';
        if (dialog.open) dialog.close();
    });
    window.addEventListener('offline', () => {
        epoch++;
        approved = '';
        if (dialog.open) dialog.close();
        if (current) status.textContent = 'Для закрытого теста нужен интернет. Подключись и открой арену снова.';
    });
    window.addEventListener('storage', (e) => {
        if (!e.key || e.key === 'ent_session_v2' || e.key === 'ent_profile_v2') {
            epoch++;
            approved = '';
            outfit = undefined;
            if (dialog.open) dialog.close();
        }
    });
    async function checkSession() {
        if (!dialog.open || !current || document.hidden) return;
        const token = epoch;
        try {
            await verify(current);
        } catch {
            if (token === epoch) {
                approved = '';
                dialog.close();
                status.textContent = 'Связь с сервером потеряна. Повтори проверку доступа.';
            }
        }
    }
    document.addEventListener('visibilitychange', checkSession);
    setInterval(checkSession, 120000);
    start.onclick = enter;
    logout.onclick = async () => {
        lock();
        auto = true;
        outfit = undefined;
        try {
            await security.logout();
        } catch {
            status.textContent = 'Не удалось выйти. Повтори попытку.';
        }
    };
    form.onsubmit = async (event) => {
        event.preventDefault();
        const submit = form.querySelector('[type=submit]');
        submit.disabled = true;
        auto = true;
        status.textContent = 'Проверяем вход...';
        try {
            await security.login(email.value, password.value);
        } catch (error) {
            status.textContent = security.errorMessage(error);
        } finally {
            password.value = '';
            submit.disabled = false;
        }
    };
    node('gateReset').onclick = async (event) => {
        if (!email.reportValidity()) return;
        const reset = event.currentTarget;
        reset.disabled = true;
        try {
            await security.reset(email.value);
            status.textContent = 'Если почта зарегистрирована, на неё придёт ссылка для смены пароля.';
        } catch (error) {
            status.textContent = security.errorMessage(error);
        } finally {
            reset.disabled = false;
        }
    };
    changed();
})();
