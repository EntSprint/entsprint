// Authored joint animation. All coordinates use the portrait's 100 x 100 viewBox.
(() => {
    'use strict';
    const profiles = {
        monkey: { pose: [-4, -30, 5, 2], period: 5100, blink: 'abuBlink',
            idle: [[0, 3, -2, 0], [0, -3, 0], [0, -4, 3, 0], [0, 1, 0]],
            hello: [[0, -5, 4, 0], [0, -28, -14, -30, 0], [0, 6, -5, 0], [0, 5, 0]],
            correct: [[0, -4, 2, 0], [0, -20, -14, 0], [0, -8, 5, 0], [0, 4, 0]],
            wrong: [[0, 6, -3, 0], [0, -30, -24, 0], [0, -3, 0], [0, 0, 3, 0]],
            streak: [[0, -6, 4, -2, 0], [0, -25, -8, -27, 0], [0, -10, 7, -3, 0], [0, 8, 3, 0]],
            complete: [[0, -5, 3, 0], [0, -30, -20, -25, 0], [0, -12, 8, 0], [0, 12, 5, 0]],
            reward: [[0, 5, -4, 0], [0, -16, -22, 0], [0, 5, -6, 0], [0, 8, 0]],
            electric: [[0, 4, -4, 2, 0], [0, -12, 4, -8, 0], [0, -6, 5, 0], [0, 3, -2, 0]],
            super: [[0, -7, 5, -3, 0], [0, -32, -12, -30, 0], [0, -13, 9, -5, 0], [0, 15, 6, 0]] },
        fox: { pose: [2, 5, -2, -3], period: 7800, blink: 'nikBlink',
            idle: [[0, 0, -2, 0], [0, 1, 0], [0, 2, -1, 0], [0, -1, 0]],
            hello: [[0, 4, 4, 0], [0, -14, -14, 0], [0, -3, 0], [0, -2, 0]],
            correct: [[0, 2, -1, 0], [0, -8, -8, 0], [0, 3, 0], [0, -2, 0]],
            wrong: [[0, -4, 2, 0], [0, -5, 0], [0, -2, 0], [0, -3, -3, 0]],
            streak: [[0, 3, -2, 0], [0, -16, -16, 0], [0, 5, -1, 0], [0, -4, 0]],
            complete: [[0, 5, 1, 0], [0, -20, -20, -8, 0], [0, 4, -2, 0], [0, -5, 0]],
            reward: [[0, 4, 0], [0, -12, -18, 0], [0, 3, -1, 0], [0, -2, 0]],
            electric: [[0, -3, 1, 0], [0, 5, -4, 0], [0, -3, 0], [0, -1, 2, 0]],
            super: [[0, 5, 5, -2, 0], [0, -22, -22, -10, 0], [0, 7, -4, 0], [0, -6, 0]] },
        wolf: { pose: [-1, 18, 1, -2], period: 9000, blink: 'akelaBlink',
            idle: [[0, -1, -1, 0], [0, -1, 0], [0, -1, 1, 0], [0, 1, 0]],
            hello: [[0, 3, 3, -1, 0], [0, 28, 28, 0], [0, 1, 0], [0, 2, 0]],
            correct: [[0, -2, -2, 0], [0, 16, 16, 0], [0, 2, 0], [0, 1, 0]],
            wrong: [[0, 4, 4, 0], [0, -6, -6, 0], [0, -1, 0], [0, 3, 0]],
            streak: [[0, -3, -3, 0], [0, -20, -20, 0], [0, 3, 0], [0, 5, 5, 0]],
            complete: [[0, 4, -3, -3, 0], [0, -23, -23, 0], [0, 2, 0], [0, 6, 6, 0]],
            reward: [[0, 3, 0], [0, -15, -15, 0], [0, 1, 0], [0, 3, 0]],
            electric: [[0, 2, -1, 0], [0, -8, -8, 0], [0, -2, 0], [0, 4, 0]],
            super: [[0, -4, -4, 0], [0, 40, 40, 10, 0], [0, 4, 0], [0, 12, 12, 3, 0]] },
        leopard: { pose: [-2, -38, -3, 4], period: 6300, blink: 'diegoBlink',
            idle: [[0, 2, -1, 0], [0, -2, -2, 0], [0, 3, -2, 0], [0, 2, 0]],
            hello: [[0, -3, 1, 0], [0, -20, -12, 0], [0, 4, -3, 0], [0, 8, 0]],
            correct: [[0, 3, -3, 0], [0, 6, -24, -12, 0], [0, -5, 4, 0], [0, 8, -2, 0]],
            wrong: [[0, 5, 1, 0], [0, 6, -6, 0], [0, -4, 0], [0, 4, -1, 0]],
            streak: [[0, 2, -4, 0], [0, 9, -28, -15, 0], [0, -8, 5, 0], [0, 12, 2, 0]],
            complete: [[0, -4, -1, 0], [0, -27, -27, -10, 0], [0, -7, 5, 0], [0, 14, 14, 0]],
            reward: [[0, 4, -2, 0], [0, -12, -18, 0], [0, 6, -2, 0], [0, 6, 0]],
            electric: [[0, 3, -2, 0], [0, 8, -10, 0], [0, -6, 3, 0], [0, 5, -3, 0]],
            super: [[0, 3, -5, -1, 0], [0, 10, -30, -15, 0], [0, -10, 6, 0], [0, 15, -3, 0]] },
        owl: { pose: [7, -20, 0, 12], period: 8400, blink: 'buklyaBlink',
            idle: [[0, -6, -6, 3, 0], [0, -2, 0], [0, 1, 0], [0, 2, 0]],
            hello: [[0, -9, 3, 0], [0, -18, -8, 0], [0, 2, 0], [0, 12, 5, 0]],
            correct: [[0, -5, 3, 0], [0, -10, -3, 0], [0, 2, 0], [0, 8, 2, 0]],
            wrong: [[0, -11, -11, 0], [0, -4, -4, 0], [0, -1, 0], [0, 3, 3, 0]],
            streak: [[0, -7, 4, 0], [0, -22, -12, -20, 0], [0, 3, 0], [0, 15, 6, 13, 0]],
            complete: [[0, -8, 2, -3, 0], [0, -27, -18, -25, 0], [0, 3, 0], [0, 18, 10, 16, 0]],
            reward: [[0, -6, -2, 0], [0, -15, -15, 0], [0, 2, 0], [0, 10, 10, 0]],
            electric: [[0, -7, 3, 0], [0, -10, -4, 0], [0, -2, 0], [0, 9, 3, 0]],
            super: [[0, -10, 5, -3, 0], [0, -30, -18, -28, 0], [0, 4, 0], [0, 22, 12, 20, 0]] }
    };
    const parts = ['head', 'arm', 'tail', 'left-arm'];
    const state = new WeakMap(), observed = new Set();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const timing = { hello: 1120, correct: 680, wrong: 820, streak: 1050, complete: 1280, reward: 1020, electric: 720, super: 1480 };
    const actionState = { hello: 'hello', tap: 'hello', cheer: 'correct', bounce: 'streak', howl: 'wrong', 'ice-recoil': 'wrong', scroll: 'wrong', shock: 'electric', 'result-win': 'complete', 'result-nod': 'complete', 'result-encourage': 'wrong', reward: 'reward', streak: 'streak', super: 'super', 'wolf-aura': 'super', 'ice-stars': 'super', 'gold-feathers': 'super' };
    const transform = (angle, y = 0) => `translate(0px, ${y}px) rotate(${angle}deg)`;
    function cancel(stage) {
        const current = state.get(stage);
        current?.animations.forEach(a => a.cancel());
        if (current) current.animations = [];
    }
    function run(stage, name) {
        cancel(stage);
        const current = state.get(stage), profile = profiles[stage.dataset.animal];
        if (!current || !profile || reduced.matches || document.hidden || !current.visible) return;
        const curves = profile[name];
        if (!curves) return;
        parts.forEach((part, i) => {
            const node = stage.querySelector('.mascot-' + part);
            if (!node) return;
            const frames = curves[i].map((angle, index, values) => ({
                transform: transform(profile.pose[i] + angle, i === 0 && name === 'complete' && index === 1 ? -.7 : 0),
                offset: index / (values.length - 1)
            }));
            const animation = node.animate(frames, { duration: name === 'idle' ? profile.period : timing[name], iterations: name === 'idle' ? Infinity : 1, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'none' });
            current.animations.push(animation);
        });
        // Eye acting is deliberate and species specific; it never edits the source art.
        const eye = stage.querySelector('.mascot-eyelids');
        if (eye && name !== 'idle') {
            const wink = stage.dataset.animal === 'fox' && ['correct','super','hello'].includes(name);
            const eyes = wink ? [eye] : [...stage.querySelectorAll('.mascot-eyelids')];
            eyes.forEach((lid, i) => current.animations.push(lid.animate(
                [{opacity:0,offset:0},{opacity:0,offset:.25},{opacity:1,offset:.34},{opacity:1,offset:.42},{opacity:0,offset:.52},{opacity:0,offset:1}],
                {duration:timing[name],delay:stage.dataset.animal === 'owl' ? i * 85 : 0,fill:'none'}
            )));
        }
    }
    function resume(stage) {
        const current = state.get(stage);
        if (current) stage.dataset.motionPaused = String(reduced.matches || document.hidden || !current.visible);
        if (stage.dataset.action) return;
        run(stage, 'idle');
    }
    const visibility = new IntersectionObserver(entries => entries.forEach(entry => {
        const current = state.get(entry.target);
        if (!current) return;
        current.visible = entry.isIntersecting;
        if (!current.visible) cancel(entry.target);
        resume(entry.target);
    }));
    function prepare(stage) {
        cancel(stage);
        const profile = profiles[stage.dataset.animal];
        if (!profile) return;
        stage.dataset.choreography = stage.dataset.animal;
        stage.style.setProperty('--character-blink', profile.blink);
        stage.style.setProperty('--blink-period', `${profile.period / 1000}s`);
        parts.forEach((part, i) => {
            const node = stage.querySelector('.mascot-' + part);
            if (node) node.style.transform = transform(profile.pose[i]);
        });
        if (stage.classList.contains('mascot-thumbnail-stage')) return;
        const rect = stage.getBoundingClientRect();
        state.set(stage, { animations: [], visible: rect.bottom > 0 && rect.top < innerHeight && rect.width > 0 });
        observed.add(stage); visibility.observe(stage); resume(stage);
    }
    function play(stage, action, mood) {
        if (!state.has(stage)) prepare(stage);
        const name = actionState[action] || (mood === 'scared' ? 'electric' : 'idle');
        run(stage, name);
        return timing[name] || 950;
    }
    const refresh = () => observed.forEach(stage => { cancel(stage); resume(stage); });
    document.addEventListener('visibilitychange', refresh);
    reduced.addEventListener('change', refresh);
    new MutationObserver(() => observed.forEach(stage => {
        if (!stage.isConnected) { cancel(stage); visibility.unobserve(stage); observed.delete(stage); state.delete(stage); }
    })).observe(document.documentElement, {childList:true,subtree:true});
    window.GradeUpMotion = { prepare, play, profiles, actionState };
})();
