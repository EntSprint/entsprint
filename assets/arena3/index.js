import { arenaAuthorized, AVATAR_CATALOG, normalizeAvatar, shuffled, questions } from '../arena-access.js';
import * as T from './three.js';
import {
    palette,
    World,
    group,
    ball,
    box,
    drum,
    ring,
    star,
    avatar,
    scenery,
    clamp,
    PI,
    tau,
} from './world.js?v=4';
import { createRace, createStars, createLava } from './levels.js?v=4';

const games = [
    [
        'Небесный спринт',
        'Обгони соперников. Перепрыгивай разрывы у жёлтых краёв трассы. Зелёные стрелки ускоряют.',
        '➤',
    ],
    [
        'Звёздный вихрь',
        'Собери больше звёзд за 30 секунд. Розовая звезда даёт 3 очка. Перепрыгивай вращающуюся балку и не дай соперникам вытолкнуть тебя.',
        '★',
    ],
    [
        'Пол - лава',
        'Беги на плиту с номером правильного ответа. Через 12 секунд остальные плиты упадут. Всего три вопроса.',
        '◆',
    ],
];
const icons = ['#0a95fc', '#893cea', '#fc4166'];
const light = ['#23dfff', '#ffcf36', '#ff6096', '#84f475', '#fb893b'];
const el = (p, tag, cls, text) => {
    const n = document.createElement(tag);
    n.className = cls;
    if (text != null) n.textContent = text;
    p.append(n);
    return n;
};
const div = (p, c, t) => el(p, 'div', c, t);
function btn(p, c, t, fn) {
    const b = el(p, 'button', c, t);
    b.type = 'button';
    b.onclick = fn;
    return b;
}
function set(node, value) {
    if (node.textContent !== String(value)) node.textContent = value;
}
function soundKit() {
    let ctx,
        enabled = true;
    function beep(hz, end, duration = 0.13, volume = 0.07) {
        if (!enabled || !window.AudioContext) return;
        try {
            ctx ??= new AudioContext();
            if (ctx.state === 'suspended') ctx.resume().catch(() => {});
            const tone = ctx.createOscillator(),
                gain = ctx.createGain(),
                t = ctx.currentTime;
            tone.type = 'sine';
            tone.frequency.value = hz;
            tone.frequency.exponentialRampToValueAtTime(end, t + duration);
            gain.gain.setValueAtTime(volume, t);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
            tone.connect(gain).connect(ctx.destination);
            tone.start(t);
            tone.stop(t + duration);
        } catch {}
    }
    return {
        beep,
        toggle() {
            enabled = !enabled;
            beep(410, 710);
            return enabled;
        },
        close() {
            ctx?.close();
        },
    };
}
export function open3D(dialog, config) {
    if (!arenaAuthorized() || !dialog.open) throw Error('Owner session required');
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    const canvas = renderer.domElement,
        kit = palette(),
        audio = soundKit();
    const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const panel = div(dialog, 'gp');
    dialog.classList.add('arena3');
    panel.append(canvas);
    const hud = div(panel, 'gp-hud'),
        controls = div(panel, 'gp-controls');
    const close = btn(controls, 'gp-icon', '×', () => dialog.close());
    close.setAttribute('aria-label', 'Закрыть арену');
    const mute = btn(controls, 'gp-icon', '', () => {
        mute.classList.toggle('off', !audio.toggle());
        mute.setAttribute('aria-pressed', mute.classList.contains('off'));
    });
    mute.setAttribute('aria-label', 'Выключить звук');
    mute.innerHTML =
        '<svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor"><path d="M3 8h4l6-5v18l-6-5H3z"/><path d="M16 7q5 5 0 10M19 4q8 8 0 16" stroke="currentColor" stroke-width="2" fill="none"/></svg>';
    const pause = btn(controls, 'gp-icon gp-pause', '', () => togglePause());
    pause.innerHTML =
        '<svg width="18" height="20" viewBox="0 0 18 20"><path stroke="white" stroke-width="5" d="M5 2v16M13 2v16"/></svg>';
    pause.setAttribute('aria-label', 'Пауза');
    let w = 0,
        h = 0,
        scale = Math.min(devicePixelRatio, 1.6),
        frames = 0,
        slow = 0;
    const camera = new T.PerspectiveCamera(50, 1, 0.08, 130);
    const names = [
        config.animal,
        ...['fox', 'monkey', 'wolf', 'leopard', 'owl'].filter((id) => id !== config.animal),
    ].slice(0, 5);
    const outfits = names.map((animal, i) =>
        !i
            ? config
            : normalizeAvatar({
                  animal,
                  outfit: ['', 'jacket_sport', 'mantle_gold', 'sweatshirt_black', 'tshirt_white'][i],
              }),
    );
    let world,
        fly,
        elapsed,
        step,
        render,
        disposeUI,
        raf,
        previous = 0,
        duo = false,
        selection = 0,
        round = 0,
        order,
        team,
        paused,
        playing = false;
    let deck = [],
        keys = new Set();
    const signal = new AbortController(),
        listen = (target, type, fn) => target.addEventListener(type, fn, { signal: signal.signal });
    function reset(cls) {
        disposeUI?.();
        disposeUI = null;
        playing = false;
        paused = null;
        pause.hidden = true;
        hud.replaceChildren();
        hud.className = 'gp-hud ' + cls;
        world?.dispose();
        world = new World(kit);
        panel.dataset.field = cls;
        elapsed = 0;
        step = null;
        render = null;
        keys.clear();
        canvas.style.opacity = '1';
    }
    function togglePause() {
        if (!playing) return;
        keys.clear();
        if (paused) {
            paused.remove();
            paused = null;
            previous = 0;
            return;
        }
        paused = div(hud, 'gp-cover');
        const card = div(paused, 'gp-card');
        div(card, 'gp-head', 'Пауза');
        btn(card, 'gp-primary', 'Продолжить', togglePause);
        btn(card, 'gp-sub', 'В лобби', lobby);
    }
    listen(document, 'visibilitychange', () => {
        if (document.hidden && playing && !paused) togglePause();
    });
    listen(window, 'blur', () => keys.clear());
    listen(window, 'keydown', (e) => {
        if (!playing) return;
        if (e.code === 'KeyP' && !e.repeat) togglePause();
        if (paused) return;
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'Enter'].includes(e.code))
            e.preventDefault();
        keys.add(e.code);
    });
    listen(window, 'keyup', (e) => keys.delete(e.code));
    function resize() {
        w = panel.clientWidth;
        h = panel.clientHeight;
        if (!w || !h) return;
        renderer.setPixelRatio(Math.min(scale, Math.sqrt(1550000 / (w * h))));
        renderer.setSize(w, h, false);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(panel);
    resize();
    function draw(x, y, z, tx, ty, tz, fov = 48, left = 0, top = 0, width = w, height = h) {
        camera.position.set(x, y, z);
        camera.lookAt(tx, ty, tz);
        camera.fov = fov;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setViewport(left, h - top - height, width, height);
        renderer.setScissor(left, h - top - height, width, height);
        renderer.render(world.scene, camera);
    }
    renderer.setScissorTest(true);
    const scene = (depth = 0) => {
        fly = scenery(world, depth);
        world.build();
    };
    function podium() {
        const root = world.root;
        for (const [i, x, z] of [
            [0, 0, 0],
            [1, -1.75, -1.3],
            [2, 1.75, -1.3],
        ]) {
            const r = i ? 1 : 1.39;
            drum(root, 0x3023a6, x, -0.47, z, r, 0.83);
            drum(root, 0x22defe, x, -0.12, z, r + 0.015, 0.11);
            drum(root, i ? 0x6667ff : 0x2175fa, x, -0.05, z, r, 0.1);
            drum(root, 0xffca0a, x, -0.58, z, r + 0.012, 0.087);
        }
        for (const s of [-1, 1]) {
            const pole = group(root, s * 3, 0, -3);
            drum(pole, 0x304bba, 0, 0.7, 0, 0.055, 6);
            ball(pole, 0xffb600, 0, 3.7, 0, 0.15);
            box(pole, 0xff2968, -s * 0.51, 3.02, 0, 1.09, 1.02, 0.07);
            star(pole, 0xffec4a, -s * 0.51, 3.02, 0.045, 0.323);
        }
        const ramp = group(root, 0, -0.61, -5);
        ring(ramp, 0x5940ff, 0, 0, 0, 4.58);
        ring(ramp, 0xffbf17, 0, 0, 0, 4.95);
        for (let i = 0; i < 17; i++)
            ball(ramp, 0xfffcba, 4.59 * Math.cos((i * PI) / 16), 4.59 * Math.sin((i * PI) / 16), 0.32, 0.108);
    }
    function lobby() {
        reset('lobby');
        podium();
        const heroes = outfits.slice(0, 3).map((o, i) => {
            const a = avatar(world, o);
            a.root.position.set([0, -1.75, 1.75][i], 0, i ? -1.3 : 0);
            a.shadow.position.set(a.root.position.x, 0.015, a.root.position.z);
            if (i) a.root.scale.setScalar(0.83);
            return a;
        });
        scene();
        const portraits = heroes.map((_, i) => {
            const view = div(hud, 'gp-avatar');
            view.style.zIndex = i ? '0' : '1';
            div(view, 'mascot-figure');
            GradeUpActors.mount(view, outfits[i]);
            return view;
        });
        const title = div(hud, 'gp-title', 'GRADE');
        el(title, 'span', '', 'ARENA');
        const mini = div(hud, 'gp-dock');
        const mode = div(mini, 'gp-mode');
        const tab = div(mini, 'gp-tabs');
        const go = btn(mini, 'gp-primary', 'Играть', begin);
        const hint = div(mini, 'gp-hint');
        btn(mode, 'gp-side', '‹', () => {
            selection = (selection + 3) % 4;
            refresh();
        }).setAttribute('aria-label', 'Предыдущая игра');
        const chip = div(mode, 'gp-chip'),
            subtitle = div(chip, 'gp-small'),
            titleText = div(chip, 'gp-name');
        btn(mode, 'gp-side', '›', () => {
            selection = (selection + 1) % 4;
            refresh();
        }).setAttribute('aria-label', 'Следующая игра');
        btn(tab, '', 'С ботами', () => {
            duo = false;
            refresh();
        });
        btn(tab, '', 'Вдвоём', () => {
            duo = true;
            refresh();
        });
        function refresh() {
            [...tab.children].forEach((b, i) => b.setAttribute('aria-pressed', duo === !!i));
            subtitle.textContent = selection ? 'БЫСТРАЯ ИГРА  /  0' + selection : 'ТУРНИР  /  3 РАУНДА';
            titleText.textContent = selection ? games[selection - 1][0] : 'Кубок арены';
            hint.textContent = duo ? 'Два игрока на одном экране + 3 бота' : 'Ты и ещё 4 бота';
            go.textContent = 'Найти игру';
        }
        refresh();
        let angle = 0,
            drag = null;
        hud.onpointerdown = (e) => {
            if (e.target.closest('button,.gp-dock')) return;
            hud.setPointerCapture(e.pointerId);
            drag = e.clientX;
        };
        hud.onpointermove = (e) => {
            if (drag != null) {
                angle += (e.clientX - drag) * 0.019;
                drag = e.clientX;
            }
        };
        hud.onpointerup = hud.onpointercancel = () => (drag = null);
        disposeUI = () => {
            portraits.forEach((view) => GradeUpActors.mount(view, null));
            hud.onpointermove = hud.onpointerdown = hud.onpointerup = hud.onpointercancel = null;
        };
        step = () => {
            const turning = drag != null || Math.abs(angle) > 0.02;
            if (drag == null) angle *= 0.84;
            heroes.forEach((a, i) => {
                const view = portraits[i];
                view.hidden = turning && !i;
                a.root.scale.setScalar(!view.hidden && view.dataset.animated ? 0.0001 : i ? 0.83 : 1);
                a.pose(motion ? elapsed + i : 0);
                a.root.rotation.y = i
                    ? i === 1
                        ? 0.52
                        : -0.52
                    : angle + (motion ? 0.18 * Math.sin(elapsed * 1.6) : 0);
            });
        };
        render = () => {
            const vh = Math.max(175, h - mini.offsetHeight);
            const wide = w > h && h <= 530;
            const height = wide ? h : vh + 24;
            const dist = Math.max(4.9, (5.88 * height) / w);
            const width = wide ? w * 0.59 : w;
            draw(0, 2.2, dist, 0, wide ? 1.25 : 1.46, 0, 41, 0, wide ? 0 : 13, width, height);
            portraits.forEach((view, i) => {
                const feet = heroes[i].root.position.clone().project(camera);
                view.style.left = ((feet.x + 1) * width) / 2 + 'px';
                view.style.top = ((1 - feet.y) * height) / 2 + (wide ? 0 : 13) + 'px';
                view.style.width = ((i ? 2.87 : 3.56) * height) / (dist + (i ? 1.3 : 0)) + 'px';
            });
        };
    }
    function begin() {
        audio.beep(330, 690);
        deck = shuffled(
            questions.filter(
                (q) =>
                    !q.image &&
                    !q.context &&
                    !q.contextId &&
                    q.q.length <= 84 &&
                    q.options.length === 4 &&
                    q.options.every((o) => o.length <= 24) &&
                    Number.isInteger(q.answer) &&
                    q.answer >= 0 &&
                    q.answer < 4 &&
                    /^u\d+-|^hist_2_/.test(q.id),
            ),
        ).slice(0, 3);
        order = selection ? [selection - 1] : shuffled([0, 1, 2]);
        round = 0;
        outfits.splice(1, 4, ...shuffled(outfits.slice(1)));
        team = outfits.map(({ animal: name }, i) => ({
            id: i,
            name:
                i === 0 ? (duo ? 'Игрок 1' : 'Ты') : i === 1 && duo ? 'Игрок 2' : AVATAR_CATALOG.animal[name].name,
            points: 0,
        }));
        if (order.includes(2) && deck.length < 3) {
            const c = div(hud, 'gp-cover');
            btn(c, 'gp-sub', 'Вопросы ещё загружаются. Назад', lobby);
            return;
        }
        findMatch();
    }
    function findMatch() {
        reset('search');
        const banner = div(hud, 'gp-match-heading');
        div(banner, 'gp-small', selection ? games[selection - 1][0] : 'КУБОК АРЕНЫ');
        const title = div(banner, 'gp-head', 'Поиск игры');
        div(banner, 'gp-match-note', duo ? 'Закрытый тест · 2 игрока и 3 бота' : 'Закрытый тест · 4 бота');
        const sky = div(hud, 'gp-sky');
        for (let i = 0; i < 19; i++) {
            const streak = div(sky, 'gp-streak');
            streak.style.left = ((i * 31) % 101) + '%';
            streak.style.animationDelay = -(i * 0.43) + 's';
            streak.style.animationDuration = 0.75 + (i % 5) * 0.28 + 's';
        }
        const hero = div(sky, 'gp-flying');
        div(hero, 'mascot-figure');
        GradeUpActors.mount(hero, config);
        const tray = div(hud, 'gp-party');
        const status = div(tray, 'gp-match-status');
        status.setAttribute('role', 'status');
        const count = div(status, '');
        const timer = div(status, '', '00:00');
        timer.setAttribute('aria-hidden', 'true');
        const group = div(tray, 'gp-lineup');
        const slots = team.map((p) => {
            const cell = div(group, 'gp-slot');
            const portrait = div(cell, 'gp-portrait');
            const name = div(cell, 'gp-nick', '···');
            return { portrait, name, cell };
        });
        btn(tray, 'gp-sub', 'Отменить', lobby);
        let filled = 0;
        function fill() {
            const i = filled++;
            const { portrait, name, cell } = slots[i];
            const item = outfits[i];
            portrait.style.background = AVATAR_CATALOG.bg[item.bg].background;
            GradeUpActors.mount(portrait, item, true);
            name.textContent = team[i].name;
            cell.classList.add('ready');
            count.textContent = 'В составе ' + filled + ' из ' + team.length;
            if (filled === team.length) title.textContent = 'Все готовы!';
            if (i) audio.beep(350 + i * 80, 510 + i * 100);
        }
        fill();
        if (duo) fill();
        disposeUI = () => {
            GradeUpActors.mount(hero, null);
            slots.forEach((s) => GradeUpActors.mount(s.portrait, null));
        };
        step = () => {
            set(timer, '00:0' + Math.floor(elapsed));
            if (filled < team.length && elapsed > 0.76 * filled) fill();
            if (elapsed > 4.2) selection ? brief() : spin();
        };
    }
    const caption = () => (order.length === 1 ? 'БЫСТРАЯ ИГРА' : 'РАУНД ' + (round + 1) + ' / 3');
    function spin() {
        reset('spin');
        const id = order[round];
        div(hud, 'gp-small', caption());
        const label = div(hud, 'gp-head', 'Выбор игры');
        const wheel = div(hud, 'gp-wheel'),
            disc = div(wheel, 'gp-disc');
        for (let i = 0; i < 6; i++) {
            const sector = div(disc, 'gp-piece', games[i % 3][2]);
            sector.style.transform = 'rotate(' + i * 60 + 'deg)';
        }
        div(wheel, 'gp-hub', 'G');
        const action = btn(hud, 'gp-primary', 'Начать', brief);
        action.style.visibility = 'hidden';
        disc.getBoundingClientRect();
        disc.style.transform = 'rotate(' + (1440 - id * 60) + 'deg)';
        let tick = -1;
        step = () => {
            if (motion && elapsed < 2.3) {
                const now = Math.floor(20 * (1 - (1 - elapsed / 2.3) ** 3));
                if (tick !== now) {
                    audio.beep(560, 380, 0.04);
                    tick = now;
                }
                return;
            }
            label.textContent = games[id][0];
            action.style.visibility = '';
            audio.beep(540, 980, 0.28);
            step = null;
        };
    }
    function brief() {
        reset('brief');
        const [title, help, symbol] = games[order[round]];
        const card = div(hud, 'gp-card');
        div(card, 'gp-small', caption());
        div(card, 'gp-medal', symbol).style.background = icons[order[round]];
        div(card, 'gp-head', title);
        div(card, 'gp-desc', help);
        div(
            card,
            'gp-tip',
            matchMedia('(pointer:fine)').matches
                ? duo
                    ? 'Игрок 1: WASD и пробел. Игрок 2: стрелки и Enter.'
                    : 'WASD или стрелки для движения. Пробел для прыжка.'
                : duo
                  ? 'У каждого свой джойстик и кнопка прыжка.'
                  : 'Слева джойстик, справа прыжок. Можно вести пальцем по полю.',
        );
        btn(card, 'gp-primary', 'Вперёд!', () => play(order[round]));
        btn(card, 'gp-sub', 'В лобби', lobby);
    }
    function controller(parent, i) {
        const pad = div(parent, 'gp-pad');
        pad.style.setProperty('--team', light[i]);
        const stick = div(pad, 'gp-stick'),
            thumb = div(stick, 'gp-thumb');
        const hop = btn(pad, 'gp-hop', '↑', () => {});
        hop.setAttribute('aria-label', 'Прыжок ' + (i + 1));
        const input = { x: 0, z: 0, jump: false };
        let pointer = null,
            down = false,
            cx,
            cy;
        const move = (e) => {
            if (e.pointerId !== pointer) return;
            const x = e.clientX - cx,
                z = e.clientY - cy,
                d = Math.max(32, Math.hypot(x, z));
            input.x = x / d;
            input.z = z / d;
            thumb.style.transform = 'translate(' + input.x * 27 + 'px,' + input.z * 27 + 'px)';
        };
        const grab = (e) => {
            if (pointer !== null || paused) return;
            const rect = stick.getBoundingClientRect();
            cx = e.target.closest('.gp-stick') ? rect.x + rect.width / 2 : e.clientX;
            cy = e.target.closest('.gp-stick') ? rect.y + rect.height / 2 : e.clientY;
            pointer = e.pointerId;
            stick.setPointerCapture(pointer);
            move(e);
        };
        if (!duo)
            parent.onpointerdown = (e) => {
                if (!e.target.closest('button,.gp-stick')) grab(e);
            };
        stick.onpointerdown = grab;
        stick.onpointermove = move;
        stick.onlostpointercapture = () => {
            pointer = null;
            input.x = input.z = 0;
            thumb.style.transform = '';
        };
        hop.onpointerdown = (e) => {
            e.preventDefault();
            input.jump = true;
        };
        const key = (a, b) => keys.has(a) || (!duo && keys.has(b));
        return () => {
            const k = i
                ? ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Enter']
                : ['KeyD', 'KeyA', 'KeyS', 'KeyW', 'Space'];
            const x = +key(k[0], 'ArrowRight') - key(k[1], 'ArrowLeft');
            const z = +key(k[2], 'ArrowDown') - key(k[3], 'ArrowUp');
            const tap = keys.has(k[4]),
                jump = input.jump || (tap && !down);
            down = tap;
            input.jump = false;
            return { x: x || z ? x : input.x, z: x || z ? z : input.z, jump };
        };
    }
    function play(id) {
        reset(['race', 'stars', 'lava'][id]);
        audio.beep(400, 200);
        playing = true;
        pause.hidden = false;
        const race = id === 0,
            stars = id === 1,
            lava = id === 2;
        const level = [createRace, createStars, createLava][id](world);
        const count = duo ? 2 : 1;
        const playUI = div(hud, 'gp-play' + (duo ? ' duo' : ''));
        const status = div(playUI, 'gp-status', games[id][0]);
        const score = div(playUI, 'gp-score');
        if (!duo) {
            const portrait = div(score, 'gp-player-face');
            GradeUpActors.mount(portrait, config, true);
            disposeUI = () => GradeUpActors.mount(portrait, null);
        }
        const hintLine = div(playUI, 'gp-prompt');
        const track = race ? div(playUI, 'gp-track') : null;
        const pins = race
            ? team.map(({ id }) => {
                  const pin = div(track, 'gp-pin');
                  pin.style.background = light[id];
                  pin.style.zIndex = 5 - id;
                  return pin;
              })
            : [];
        const message = div(playUI, 'gp-message');
        const entries = [],
            numbers = [];
        let question, answers;
        if (lava) {
            const quiz = div(playUI, 'gp-quiz');
            question = div(quiz, 'gp-question');
            answers = div(quiz, 'gp-answers');
            for (let j = 0; j < 4; j++) {
                const answer = div(answers, 'gp-answer');
                el(answer, 'b', '', j + 1);
                entries.push(el(answer, 'span', ''));
                numbers.push(div(playUI, 'gp-number', j + 1));
            }
        }
        if (race && duo) div(playUI, 'gp-split');
        const padBar = div(playUI, 'gp-bar');
        const racers = team.map(({ id: i }) => {
            const a = avatar(world, outfits[i]);
            a.id = i;
            a.human = i < count;
            if (a.human) {
                a.read = controller(padBar, i);
                a.stat = div(score, 'gp-stat');
                a.stat.style.color = light[i];
                a.arrow = div(playUI, 'gp-arrow', duo ? String(i + 1) : 'ТЫ');
                a.arrow.style.setProperty('--team', light[i]);
            }
            a.root.scale.setScalar(race ? 0.7 : 0.82);
            a.check = a.best = a.stars = a.lives = a.done = a.boost = 0;
            a.facing = race ? PI : 0;
            return a;
        });
        if (!duo) playUI.onpointerdown = padBar.onpointerdown;
        const bits = Array.from({ length: 38 }, () => ({
            node: box(world.root, light[Math.floor(Math.random() * 5)], 0, -50, 0, 0.115, 0.104, 0.091),
            life: 0,
        }));
        let b = 0;
        function emit(a) {
            for (let k = 0; k < 11; k++) {
                const part = bits[b++ % bits.length];
                part.node.position.set(a.x, a.y + 0.48, a.z);
                part.vx = Math.random() * 6 - 3;
                part.vz = Math.random() * 6 - 3;
                part.vy = 2 + Math.random() * 4;
                part.life = 0.52;
            }
        }
        function spawn(a, reset = false) {
            [a.x, a.z] = reset ? level.respawn(a) : level.spawn(a.id);
            a.y = a.vx = a.vz = a.vy = a.stun = a.boost = a.jumpBuffer = 0;
            a.coyote = 0.1;
            a.invincible = reset ? 0.65 : 0;
            a.cameraX = a.x;
            a.cameraZ = a.z;
        }
        let qIndex = 0,
            correct,
            review = false;
        function nextQuestion() {
            const q = deck[qIndex],
                order = shuffled([0, 1, 2, 3]);
            question.textContent = q.q;
            correct = order.indexOf(q.answer);
            for (let i = 0; i < 4; i++) {
                entries[i].textContent = q.options[order[i]];
                entries[i].parentNode.classList.remove('right', 'wrong');
                level.blocks[i].position.y = 0;
                numbers[i].hidden = false;
            }
            for (const a of racers) {
                spawn(a);
                a.goal = Math.random() < 0.58 ? correct : Math.floor(Math.random() * 4);
                a.think = 4 + Math.random() * 5.9;
            }
            review = false;
        }
        for (const a of racers) spawn(a);
        if (lava) nextQuestion();
        if (lava || stars) {
            fly = () => {};
            world.build();
        } else scene(race ? 74 : 0);
        const duration = race ? 55 : stars ? 30 : 12;
        let t = -2.65,
            countdown = 4,
            finishAt = duration,
            placed = 0,
            acc = 0;
        const rank = () =>
            [...racers].sort((a, b) =>
                race
                    ? (a.done || Infinity) - (b.done || Infinity) || b.best - a.best
                    : stars
                      ? b.stars - a.stars
                      : b.lives - a.lives,
            );
        let feedback = '',
            feedbackUntil = 0;
        function flash(text) {
            feedback = text;
            feedbackUntil = t + 0.92;
        }
        function update(a, dt) {
            if (a.done) return;
            const cmd = a.human ? a.read() : level.drive(a, t);
            const length = Math.max(1, Math.hypot(cmd.x, cmd.z));
            if (cmd.jump) a.jumpBuffer = 0.14;
            a.jumpBuffer -= dt;
            a.stun = Math.max(0, a.stun - dt);
            a.boost = Math.max(0, a.boost - dt);
            a.invincible = Math.max(0, a.invincible - dt);
            if (a.coyote > 0 && a.jumpBuffer > 0 && !a.stun) {
                a.vy = 8.25;
                a.jumpBuffer = 0;
                a.coyote = 0;
                if (a.human) audio.beep(230, 670, 0.19);
            }
            const speed = (a.human ? 7.15 : 4.05 + a.id * 0.28) * (a.boost ? 1.56 : 1);
            const accel = 1 - Math.exp(-dt * (a.stun ? 2 : a.y > 0 ? 6 : 15));
            if (!a.stun) {
                a.vx += ((speed * cmd.x) / length - a.vx) * accel;
                a.vz += ((speed * cmd.z) / length - a.vz) * accel;
                if (Math.hypot(a.vx, a.vz) > 0.38) {
                    const target = Math.atan2(a.vx, a.vz);
                    a.facing += Math.atan2(Math.sin(target - a.facing), Math.cos(target - a.facing)) * 0.22;
                }
            }
            a.x += a.vx * dt;
            a.z += a.vz * dt;
            if (race) a.z = Math.min(a.z, 3.2);
            if (a.boost && a.y >= 0 && motion) {
                const trail = bits[b++ % bits.length];
                trail.life = 0.23;
                trail.node.position.set(a.x + Math.random() * 0.43 - 0.21, a.y + 0.16, a.z + 0.16);
                trail.vx = -a.vx * 0.14;
                trail.vy = 2;
                trail.vz = -a.vz * 0.14;
            }
            a.vy -= 23 * dt;
            const prevY = a.y;
            a.y += a.vy * dt;
            a.coyote = Math.max(0, a.coyote - dt);
            if (level.floor(a) && a.y <= 0 && prevY >= 0) {
                a.vy = a.y = 0;
                a.coyote = 0.105;
            }
            if (a.y < -4.2) {
                spawn(a, true);
                if (stars) a.stars = Math.max(0, a.stars - 1);
                if (a.human) audio.beep(165, 46, 0.3);
            }
            const boost = a.boost;
            const hit = !a.invincible && a.y >= 0 && level.contact?.(a);
            if (a.human && a.boost > boost) audio.beep(280, 1100, 0.26);
            if (hit) {
                [a.vx, a.vz] = hit;
                a.vy = 5.2;
                a.coyote = 0;
                a.stun = 0.36;
                a.invincible = 0.8;
                emit(a);
                if (a.human) audio.beep(170, 50, 0.2, 0.11);
            }
            const score = a.stars,
                checkpoint = a.check;
            level.advance(a, emit);
            if (a.human && a.check > checkpoint) {
                flash('Этап ' + (a.check + 1) + ' из 4');
                audio.beep(620, 990, 0.18);
            }
            if (a.human && a.stars > score) {
                flash('+' + (a.stars - score) + ' ★');
                audio.beep(930, 1480, 0.17);
            }
            if (race && a.z <= -74 && Math.abs(a.x) < 5 && a.y >= 0) {
                a.done = t;
                a.place = ++placed;
                a.y = 0;
                a.vx = a.vz = 0;
                a.facing = 0;
                emit(a);
                if (a.human) audio.beep(440, 1170, 0.38);
                if (racers.slice(0, count).every((p) => p.done)) finishAt = t + 1.45;
            }
        }
        function physics(dt) {
            level.update(Math.max(0, t), dt);
            if (t < 0) return;
            if (lava && t >= duration) {
                if (!review) {
                    review = true;
                    for (const a of racers) {
                        a.safe = level.floor(a) && a.y >= 0 && correct === (a.x > 0 ? 1 : 0) + (a.z > 0 ? 2 : 0);
                        if (a.safe) {
                            a.lives++;
                            emit(a);
                        }
                    }
                    entries.forEach((n, i) => n.parentNode.classList.add(i === correct ? 'right' : 'wrong'));
                    audio.beep(390, racers[0].safe ? 1150 : 80, 0.35);
                }
                const dip = 9 * (t - duration) ** 2;
                level.blocks.forEach((tile, i) => {
                    if (i !== correct) {
                        tile.position.y = -dip;
                        numbers[i].hidden = true;
                    }
                });
                racers.forEach((a) => (a.y = a.safe ? 0 : -dip));
                if (t > duration + 2.2 && qIndex < 2) {
                    qIndex++;
                    nextQuestion();
                    t = 0;
                }
                return;
            }
            racers.forEach((a) => update(a, dt));
            for (const a of racers)
                for (const other of racers) {
                    if (other.id <= a.id || a.done || other.done || Math.abs(a.y - other.y) > 1) continue;
                    const dx = a.x - other.x,
                        dz = a.z - other.z,
                        d = Math.hypot(dx, dz);
                    if (d < 0.72 && d > 0.001) {
                        const k = ((0.72 - d) * 0.48) / d;
                        a.x += k * dx;
                        a.z += k * dz;
                        other.x -= k * dx;
                        other.z -= k * dz;
                    }
                }
        }
        step = (dt) => {
            acc += dt;
            while (acc >= 1 / 60) {
                acc -= 1 / 60;
                t += 1 / 60;
                physics(1 / 60);
            }
            if ((!lava && t >= finishAt) || (lava && review && qIndex === 2 && t > duration + 2.2)) {
                return result(rank(), id);
            }
            bits.forEach((p) => {
                if (p.life <= 0) return;
                p.life -= dt;
                p.vy -= 16 * dt;
                p.node.position.x += dt * p.vx;
                p.node.position.y += dt * p.vy;
                p.node.position.z += dt * p.vz;
                p.node.rotation.x += dt * 8;
                if (p.life <= 0) p.node.position.y = -50;
            });
            const ready = Math.max(0, Math.ceil(-t));
            if (ready !== countdown) {
                countdown = ready;
                audio.beep(ready ? 380 : 730, ready ? 350 : 880, 0.15);
            }
            set(message, t < 0 ? ready : t < 0.65 && qIndex === 0 ? 'Марш!' : '');
            const remaining = Math.max(0, Math.ceil(finishAt - Math.max(t, 0)));
            set(
                status,
                lava
                    ? 'Вопрос ' + (qIndex + 1) + '/3  ·  ' + (review ? 'Ответ' : remaining + ' с')
                    : t < 0
                      ? games[id][0]
                      : remaining + ' с',
            );
            const list = rank();
            if (race) {
                const near = racers
                    .slice(0, count)
                    .some((a) => [17, 36, 55].some((g) => g + a.z < 5 && g + a.z > 0) && a.y === 0);
                set(
                    hintLine,
                    near ? 'Прыгай!' : t > 0 && t < feedbackUntil ? feedback : racers[0].boost ? 'Ускорение!' : '',
                );
            }
            if (stars)
                set(
                    hintLine,
                    t > 0 && t < feedbackUntil
                        ? feedback
                        : 'Лидер  ·  ' + team[list[0].id].name + '  ★ ' + list[0].stars,
                );
            for (const a of racers) {
                if (race) pins[a.id].style.left = 100 * clamp(-a.z / 74, 0, 1) + '%';
                a.root.position.set(a.x, a.y, a.z);
                a.root.rotation.set(0, a.facing, a.stun ? Math.sin(a.stun * 11) * 1.21 : 0);
                a.pose(
                    elapsed + a.id,
                    review ? 0 : Math.min(1, Math.hypot(a.vx, a.vz) / 5),
                    a.y > 0.06,
                    !!a.done || (review && a.safe),
                );
                a.shadow.visible = a.y >= 0 && level.floor(a);
                a.shadow.position.set(a.x, race ? 0.091 : 0.049, a.z);
                if (a.human) {
                    a.cameraX += (a.x - a.cameraX) * (1 - Math.exp(-dt * 8));
                    a.cameraZ += (a.z - a.cameraZ) * (1 - Math.exp(-dt * 12));
                    const label = race
                        ? a.done
                            ? 'Финиш ' + a.place
                            : list.indexOf(a) + 1 + ' / 5'
                        : stars
                          ? '★ ' + a.stars
                          : '✓ ' + a.lives;
                    set(a.stat, (duo ? (a.id ? 'II  ' : 'I  ') : '') + label);
                }
            }
        };
        const pt = new T.Vector3();
        function marker(n, x, y, z, l = 0, top = 0, W = w, H = h) {
            pt.set(x, y, z).project(camera);
            n.style.left = l + ((pt.x + 1) * W) / 2 + 'px';
            n.style.top = top + ((1 - pt.y) * H) / 2 + 'px';
        }
        render = () => {
            if (race) {
                const wide = w > h;
                const W = duo && wide ? w / 2 : w,
                    H = duo && !wide ? h / 2 : h;
                for (const a of racers.slice(0, count)) {
                    const l = wide ? W * a.id : 0,
                        u = wide ? 0 : H * a.id;
                    const x = a.cameraX * 0.88,
                        z = a.cameraZ;
                    draw(x, 4.4, z + 5.5, x, 0.26, z - 3.3, W / H < 0.7 ? 73 : 62, l, u, W, H);
                    marker(a.arrow, a.x, a.y + 1.81, a.z, l, u, W, H);
                }
            } else {
                const top =
                    lava && !(w > h && h <= 530)
                        ? answers.getBoundingClientRect().bottom - panel.getBoundingClientRect().top
                        : 62;
                const bottom = padBar.offsetHeight + 15;
                const size = Math.max(135, h - top - bottom);

                const left = lava && w > h && h <= 530 ? w * 0.41 : 0;
                const width = w - left;
                const radius = (lava ? 24 : 24.4) * Math.max(1, size / width);
                draw(0, radius * 0.87, radius * 0.493, 0, 0, 0, 34, left, top, width, size);
                for (const a of racers.slice(0, count))
                    marker(a.arrow, a.x, a.y + 1.93, a.z, left, top, width, size);
                if (lava)
                    level.blocks.forEach((b, i) =>
                        marker(numbers[i], b.position.x, 0, b.position.z - 1.87, left, top, width, size),
                    );
            }
        };
    }
    function result(list, id) {
        reset('results');
        const credit = (a) => (id === 0 ? a.best : id === 1 ? a.stars : a.lives);
        const final = round + 1 === order.length;
        for (const a of list) {
            const rank = list.findIndex((b) =>
                id === 0 ? (a.done ? b.done === a.done : !b.done && b.best === a.best) : credit(a) === credit(b),
            );
            team[a.id].points += credit(a) > 0 ? 5 - rank : 0;
        }
        const standings =
            order.length > 1 ? [...team].sort((a, b) => b.points - a.points) : list.map((a) => team[a.id]);
        const champion = standings[0];
        const card = div(hud, 'gp-card');
        const tie = champion.points === standings[1].points;
        div(
            card,
            'gp-head',
            !final
                ? 'Итоги раунда'
                : tie
                  ? 'Ничья!'
                  : champion.id === 0 && !duo
                    ? 'Победа!'
                    : champion.name + ' побеждает!',
        );
        if (final && !tie) {
            const champ = avatar(world, outfits[champion.id]);
            drum(world.root, 0x482aa1, 0, -0.26, 0, 1, 0.46);
            drum(world.root, 0xffc410, 0, -0.09, 0, 1.02, 0.15);
            const confetti = Array.from({ length: 70 }, (_, i) =>
                box(world.root, light[i % 5], Math.random() * 11 - 5.5, 0, -Math.random() * 3, 0.085, 0.166, 0.026),
            );
            world.build();
            fly = () => {};
            step = () => {
                champ.pose(motion ? elapsed : 0, 0, false, true);
                champ.root.rotation.y = motion ? 0.27 * Math.sin(elapsed * 3) : 0;
                confetti.forEach((c, i) => {
                    c.position.y = 5 - (((motion ? elapsed * 2 : 0) + i * 0.442) % 7);
                    c.rotation.set(elapsed + i, i * 3, elapsed * 2 + i);
                });
            };
            render = () => {
                const space = h - card.offsetHeight - 32;
                if (space >= 160 && w >= 320) {
                    hud.classList.add('podium');
                    draw(0, 1.6, 3.58, 0, 1.08, 0, 42, 0, 10, w, space);
                } else {
                    hud.classList.remove('podium');
                    renderer.setScissorTest(false);
                    renderer.clear();
                    renderer.setScissorTest(true);
                }
            };
        }
        const rows = div(card, 'gp-board');
        const header = div(rows, 'gp-line');
        for (const name of ['Место', games[id][0], 'Очки']) el(header, 'span', '', name);
        standings.forEach((player, i) => {
            const a = list.find((entry) => entry.id === player.id);
            const row = div(rows, 'gp-line');
            const place = standings.findIndex((p) => p.points === player.points) + 1;
            const name = el(row, 'b', '', place + '. ' + player.name);
            name.style.color = light[player.id];
            el(
                row,
                'span',
                '',
                id === 0
                    ? a.done
                        ? a.done.toFixed(1) + ' с'
                        : Math.floor(a.best) + ' м'
                    : id === 1
                      ? '★ ' + a.stars
                      : a.lives + ' из 3',
            );
            el(row, 'b', '', player.points);
        });
        div(card, 'gp-tip', 'За место в раунде дают от 5 до 1 очка. За нулевой результат очков нет.');
        btn(card, 'gp-primary', final ? 'Ещё раз' : 'Следующий раунд', () => {
            if (final) begin();
            else {
                round++;
                spin();
            }
        });
        btn(card, 'gp-sub', 'В лобби', lobby);
        audio.beep(385, 1120, 0.39);
    }
    function frame(now) {
        if (!dialog.open) return;
        const raw = previous ? (now - previous) / 1000 : 0;
        const dt = Math.min(0.1, raw);
        previous = now;
        if (!paused && !document.hidden) {
            if (++frames > 30) {
                if (slow > 11 && scale > 0.8) {
                    scale *= 0.8;
                    resize();
                }
                frames = slow = 0;
            }
            if (raw > 0.034) slow++;
            elapsed += dt;
            step?.(dt);
            if (render) {
                if (motion) fly(elapsed);
                world.sync();
                renderer.setScissorTest(false);
                renderer.clear();
                renderer.setScissorTest(true);
                render();
            } else canvas.style.opacity = '0';
        }
        raf = requestAnimationFrame(frame);
    }
    function cleanup() {
        disposeUI?.();
        cancelAnimationFrame(raf);
        signal.abort();
        observer.disconnect();
        world?.dispose();
        kit.dispose();
        audio.close();
        renderer.dispose();
        renderer.forceContextLoss();
        panel.remove();
        dialog.classList.remove('arena3');
    }
    dialog.addEventListener('close', cleanup, { once: true });
    listen(canvas, 'webglcontextlost', () => {
        if (dialog.open) dialog.close();
    });
    lobby();
    raf = requestAnimationFrame(frame);
}
