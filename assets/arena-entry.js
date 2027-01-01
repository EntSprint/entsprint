// Only a shortcut. The pilot checks the authenticated owner separately.
(() => {
    const entry = document.getElementById('arenaNav');
    let revision = 0;
    async function show() {
        const token = ++revision;
        const name = getCurrentAccount()?.fullName;
        const session = loadJson(SESSION_STORAGE_KEY, '');
        const invalid =
            typeof name !== 'string' ||
            typeof session !== 'string' ||
            accountNameKey(session) !== accountNameKey(name);
        if (invalid || !crypto.subtle) {
            entry.hidden = true;
            return;
        }
        const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(accountNameKey(name)));
        if (token === revision)
            entry.hidden =
                Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('') !==
                '807b680a6d007e75684fb6124c477c8ddf709a14810727a5500f93ba966ff9a7';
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
        sessionStorage.setItem('gu-arena-appearance', JSON.stringify({ avatar, at: Date.now() }));
        location.assign('./arena.html');
    };
    for (const name of ['gradeup-profile-render', 'storage', 'pageshow', 'focus'])
        window.addEventListener(name, show);
    document
        .querySelectorAll('#logoutAccountBtn,#logoutAccountBtnMenu')
        .forEach((b) => b.addEventListener('click', show));
    show();
})();
