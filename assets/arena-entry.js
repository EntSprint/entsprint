// Only a shortcut. The pilot checks the authenticated owner separately.
(() => {
    const entry = document.getElementById('arenaNav');
    const creator = document.getElementById('creatorNav');
    const page = document.getElementById('creatorPage');
    const portal = document.currentScript.hasAttribute('data-owner-portal');
    function tabs(visible) {
        entry.hidden = creator.hidden = page.hidden = page.inert = !visible;
        if (!visible && document.body.dataset.tab === 'creator') {
            document.getElementById('practiceNav').click();
        }
    }
    let revision = 0;
    async function show() {
        const token = ++revision;
        if (portal) {
            const auth = window.GradeUpSecurity;
            const state = auth?.state;
            tabs(Boolean(auth?.user?.uid && state?.uid === auth.user.uid && !state.offlineCache &&
                state.status === 'active' && state.access?.allAccess === true));
            return;
        }
        const name = getCurrentAccount()?.fullName;
        const session = loadJson(SESSION_STORAGE_KEY, '');
        const invalid =
            typeof name !== 'string' ||
            typeof session !== 'string' ||
            accountNameKey(session) !== accountNameKey(name);
        if (invalid || !crypto.subtle) {
            tabs(false);
            return;
        }
        const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(accountNameKey(name)));
        if (token === revision)
            tabs(
                Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('') ===
                '807b680a6d007e75684fb6124c477c8ddf709a14810727a5500f93ba966ff9a7');
    }
    entry.onclick = async () => {
        await show();
        if (entry.hidden) return;
        if (mode === 'exam' && timerId && !examTerminated) {
            await showGenericConfirm(
                'Сначала заверши тест',
                'Таймер продолжает идти.',
                'Закрыть',
                'К тесту',
                false,
            );
            return;
        }
        const avatar = normalizeAvatar(getCurrentAccount()?.avatarConfig);
        sessionStorage.setItem('gu-arena-appearance', JSON.stringify({ avatar, portal, at: Date.now() }));
        location.assign('./arena.html');
    };
    for (const name of ['gradeup-auth-changed', 'gradeup-profile-render', 'storage', 'pageshow', 'focus'])
        window.addEventListener(name, show);
    document
        .querySelectorAll('#logoutAccountBtn,#logoutAccountBtnMenu')
        .forEach((b) => b.addEventListener('click', show));
    show();
})();
