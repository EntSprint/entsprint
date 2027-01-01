import { group, box, ball, drum, ring, star, PI, tau, clamp } from './world.js?v=4';
const pink = 0xff276d,
    blue = 0x1453d7,
    purple = 0x6830ce,
    foam = 0xfffaf0,
    yellow = 0xffbc00,
    cyan = 0x06cce9;
const tiles = [0x26adfa, 0xff568f, 0xffae08, 0x8e60ff];
const rand = (n) => Math.random() * n;

function platform(p, w, d, c) {
    box(p, purple, 0, -0.49, 0, w, 0.62, d);
    box(p, blue, 0, -0.26, 0, w + 0.08, 0.28, d + 0.05);
    box(p, c, 0, -0.114, 0, w, 0.235, d);
}
function gate(p, z, finish) {
    for (const s of [-1, 1]) {
        drum(p, blue, 4.35 * s, 1.99, z, 0.175, 4);
        drum(p, yellow, 4.35 * s, 0.6, z, 0.29, 1.25);
        ball(p, yellow, 4.35 * s, 4, z, 0.27);
    }
    box(p, finish ? pink : purple, 0, 3.9, z, 8.5, 0.93, 0.4);
    for (let i = 0; i < 16; i++)
        for (let j = 0; j < 2; j++) {
            const c = (i + j) % 2 === 0 ? foam : 0x182354;
            box(p, c, (i - 7.5) * 0.5, 0.014, z + j * 0.5, 0.505, 0.032, 0.5);
            box(p, c, (i - 7.5) * 0.5, 3.73 + j * 0.35, z + 0.21, 0.5, 0.35, 0.036);
        }
}
function spinner(root, x, z, r, speed) {
    const axle = group(root, x, 0, z);
    drum(axle, purple, 0, 0.535, 0, 0.51, 1.07);
    ball(axle, yellow, 0, 1.06, 0, 0.51, 0.28, 0.51);
    const arm = group(axle, 0, 0.445);
    box(arm, pink, 0, 0, 0, r * 2, 0.61, 0.63);
    for (const s of [-1, 1]) {
        ball(arm, pink, r * s, 0, 0, 0.385);
        for (const d of [0.37, 0.7, 0.87]) box(arm, foam, d * r * s, 0, 0, 0.224, 0.624, 0.648);
    }
    const phase = rand(PI);
    return {
        x,
        z,
        r,
        update(t) {
            arm.rotation.y = phase + t * speed;
        },
        hit(a) {
            const u = a.x - x,
                v = a.z - z,
                angle = arm.rotation.y,
                cs = Math.cos(angle),
                sn = Math.sin(angle);
            if (Math.hypot(u, v) < 0.8) return [u * 6, v * 6];
            const radial = u * cs - v * sn;
            if (Math.abs(radial) > r + 0.29 || Math.abs(u * sn + v * cs) > 0.6 || a.y > 0.75) return;
            const force = -Math.sign(speed * radial) * 9;
            return [sn * force, cs * force];
        },
    };
}
export function createRace(world) {
    const root = world.root;
    const slabs = [
        [4, -17],
        [-19, -36],
        [-38, -55],
        [-57, -79],
    ];
    for (const [start, end] of slabs) {
        const p = group(root, 0, 0, (start + end) / 2),
            d = start - end;
        platform(p, 10, d, 0x32c3fa);
        for (const s of [-1, 1]) {
            box(p, foam, 4.56 * s, 0.02, 0, 0.14, 0.035, d - 0.4);
            box(p, 0x1797ec, 3.77 * s, 0.012, 0, 1.13, 0.025, d - 0.4);
            for (let j = 0; j < 4; j++) {
                const z = ((j - 1.5) * d) / 4;
                box(p, j % 2 ? yellow : foam, 4.9 * s, 0.09, z, 0.32, 0.29, d / 4 - 0.06);
                if (j % 2 === 0) {
                    drum(p, blue, 5 * s, 1.04, z, 0.048, 2.12);
                    box(p, pink, 5.63 * s, 1.77, z, 1.22, 0.63, 0.09);
                    star(p, foam, 5.53 * s, 1.77, z + 0.06, 0.22);
                }
            }
        }
        if (end !== -79) box(p, yellow, 0, 0.032, -d / 2 + 0.24, 9.5, 0.065, 0.47);
        for (let j = -1; j < 2; j++)
            for (const s of [-1, 1]) {
                const a = box(p, 0x96eeff, s * 0.437, 0.025, j * 5, 0.35, 0.04, 1.2);
                a.rotation.y = s * 0.95;
            }
    }
    gate(root, -74, true);
    const direction = Math.random() < 0.5 ? 1 : -1;
    const fans = [
        spinner(root, 0, -10, 4.28, direction * 1.42),
        spinner(root, -direction, -45, 3.85, -direction * 1.76),
        spinner(root, direction, -64, 3.85, direction * 2),
    ];
    const hammers = [-24, -31, -51, -70].map((z, i) => {
        const node = group(root, 0, 0, z);
        drum(node, pink, 0, 0.89, 0, 1.19, 1.78);
        drum(node, foam, 0, 0.97, 0, 1.207, 0.33);
        drum(node, yellow, 0, 1.78, 0, 1.1, 0.2);
        const shadow = world.shadow(1.38);
        shadow.position.set(0, 0.052, z);
        return { node, z, shadow, phase: i * 1.96 + rand(1.25) };
    });
    const boosts = [
        [-2, -5],
        [2, -21],
        [-2, -40],
        [2, -60],
    ];
    for (const pad of boosts) if (Math.random() < 0.5) pad[0] *= -1;
    boosts.forEach(([x, z]) => {
        box(root, 0x12c782, x, 0.038, z, 2.35, 0.058, 2.8);
        for (let i = -1; i <= 1; i++)
            for (const s of [-1, 1])
                box(root, foam, x + s * 0.4, 0.08, z + i * 0.74, 0.98, 0.055, 0.236).rotation.y = -s * 0.48;
    });
    return {
        spawn(i) {
            return [[0, -1.66, 1.66, -0.89, 0.89][i], i < 3 ? 0 : 1.6];
        },
        floor(a) {
            return Math.abs(a.x) < 5.05 && slabs.some(([s, e]) => a.z <= s + 0.03 && a.z >= e - 0.03);
        },
        drive(a, t) {
            let x = 2.75 * Math.sin(t * 0.96 + a.id * 7);
            for (const h of hammers) if (a.z > h.z && a.z - h.z < 5) x = h.node.position.x > 0 ? -3.45 : 3.45;
            const gap = slabs.some(([, e]) => e > -74 && a.z - e > -0.18 && a.z - e < 0.62);
            if (slabs.some(([, e]) => e > -74 && a.z - e > -2.25 && a.z - e < 1.77))
                return { x: 0, z: -1, jump: gap };
            const danger = fans.some((f) => Math.abs(f.z - a.z - 1.72) < 0.52);
            return { x: clamp((x - a.x) * 0.25, -0.8, 0.8), z: -1, jump: gap || danger };
        },
        update(t) {
            fans.forEach((f) => f.update(t));
            hammers.forEach((h) => (h.shadow.position.x = h.node.position.x = Math.sin(t * 1.8 + h.phase) * 3.51));
        },
        contact(a) {
            for (const [x, z] of boosts)
                if (Math.abs(a.x - x) < 1.22 && Math.abs(a.z - z) < 1.4 && a.y < 0.14 && !a.boost) a.boost = 0.77;
            for (const f of fans) {
                const v = f.hit(a);
                if (v) return v;
            }
            for (const h of hammers) {
                const dx = a.x - h.node.position.x,
                    dz = a.z - h.z;
                if (Math.hypot(dx, dz) < 1.49 && a.y < 1.85) return [dx * 6, dz * 6];
            }
        },
        respawn(a) {
            return [0, slabs[a.check][0] - 2.3];
        },
        advance(a) {
            if (a.y === 0 && a.check < 3 && a.z < slabs[a.check + 1][0] - 1) a.check++;
            a.best = Math.max(a.best, -a.z);
        },
    };
}

export function createStars(world) {
    const root = world.root;
    drum(root, purple, 0, -0.62, 0, 6.65, 1);
    drum(root, blue, 0, -0.18, 0, 6.73, 0.26);
    drum(root, 0x07bedd, 0, -0.06, 0, 6.67, 0.12);
    drum(root, 0x12a5de, 0, 0.007, 0, 5.1, 0.012);
    drum(root, 0x3695ef, 0, 0.016, 0, 3.65, 0.012);
    const fan = spinner(root, 0, 0, 5.68, 1.69);
    for (let i = 0; i < 58; i++) {
        const a = (i * tau) / 58,
            d = 10 + rand(9);
        const shape = star(
            root,
            i % 2 ? 0xffc102 : 0xfff5df,
            Math.sin(a) * d,
            -4,
            Math.cos(a) * d,
            0.06 + rand(0.21),
        );
        shape.rotation.x = -1.1;
    }
    for (let i = 0; i < 32; i++) {
        const a = (i * tau) / 32;
        box(
            root,
            i % 2 ? foam : yellow,
            6.46 * Math.sin(a),
            0.05,
            6.46 * Math.cos(a),
            1.24,
            0.14,
            0.25,
        ).rotation.y = a;
    }
    const gems = Array.from({ length: 9 }, (_, i) => {
        const node = group(root);
        star(node, i ? 0xffc100 : pink, 0, 0, 0, i ? 0.41 : 0.57);
        star(node, i ? 0xfff273 : 0xff94e6, 0, 0, 0.065, i ? 0.27 : 0.39);
        return { node, i, delay: 0 };
    });
    function place(gem) {
        for (let j = 0; j < 30; j++) {
            const a = rand(tau),
                d = 1.6 + rand(4.32);
            gem.x = Math.sin(a) * d;
            gem.z = Math.cos(a) * d;
            if (
                gems.every(
                    (other) =>
                        other === gem || other.x == null || Math.hypot(other.x - gem.x, other.z - gem.z) > 1.65,
                )
            )
                break;
        }
    }
    gems.forEach(place);
    const spawn = (i) => [Math.sin((i * tau) / 5) * 4.5, Math.cos((i * tau) / 5) * 4.5];
    return {
        spawn,
        respawn: (a) => spawn(a.id),
        floor: (a) => Math.hypot(a.x, a.z) < 6.77,
        drive(a, t) {
            if (!a.goal || a.goal.delay > 0 || a.goalUntil < t) {
                a.goal = gems
                    .filter((g) => !g.delay)
                    .sort((g, h) => Math.hypot(g.x - a.x, g.z - a.z) - Math.hypot(h.x - a.x, h.z - a.z))[a.id % 2];
                a.goalUntil = t + 1.6;
                a.react = t + 0.24 + rand(0.48);
            }
            if (t < a.react) return { x: 0, z: 0 };
            return { x: (a.goal?.x ?? 0) - a.x, z: (a.goal?.z ?? 0) - a.z, jump: Math.sin(t * 3 + a.id) > 0.985 };
        },
        contact: (a) => fan.hit(a),
        update(t, dt) {
            fan.update(t + 0.009 * t * t);
            gems.forEach((g) => {
                if (g.delay > 0) {
                    g.delay = Math.max(0, g.delay - dt);
                    if (!g.delay) place(g);
                }
                g.node.position.set(g.x, g.delay ? -3 : 0.71 + 0.12 * Math.sin(t * 4 + g.i), g.z);
                g.node.rotation.y = 0.85 * Math.sin(t * 3 + g.i);
                g.node.rotation.x = -0.68;
            });
        },
        advance(a, emit) {
            for (const g of gems)
                if (!g.delay && Math.hypot(a.x - g.x, a.z - g.z) < 0.78 && a.y < 1.2) {
                    g.delay = g.i ? 1.35 : 4;
                    a.stars += g.i ? 1 : 3;
                    emit(a, yellow);
                }
        },
    };
}
export function createLava(world) {
    const root = world.root;
    const blocks = tiles.map((c, i) => {
        const p = group(root, i % 2 ? 3 : -3, 0, i < 2 ? -3 : 3);
        platform(p, 5.76, 5.76, c);
        for (const s of [-1, 1]) {
            box(p, foam, s * 2.61, 0.02, 0, 0.06, 0.04, 5.24);
            box(p, foam, 0, 0.02, s * 2.61, 5.24, 0.04, 0.06);
        }
        for (let j = 0; j <= i; j++) drum(p, foam, (j - i / 2) * 0.65, 0.03, 0, 0.226, 0.04);
        return p;
    });
    const rocks = [];
    for (let i = 0; i < 76; i++) {
        const a = rand(tau),
            d = 10.8 + rand(9);
        const x = Math.sin(a) * d,
            z = Math.cos(a) * d;
        const k = rand(0.9);
        if (i % 3 === 0) {
            const rock = group(root, x, -1.86, z);
            rock.rotation.z = 0.27 * Math.sin(i);
            const height = 1.8 + k * 1.51;
            drum(rock, 0x421039, 0, 0, 0, 0.45 + k, height);
            drum(rock, 0xea4235, 0, height * 0.32, 0, 0.47 + k, 0.067);
            drum(rock, 0x752557, 0, height * 0.5, 0, 0.43 + k, 0.11);
        } else rocks.push(ball(root, i % 2 ? 0xffdf37 : 0xff7b06, x, -1, z, k * 0.52, 0.37, k * 0.52));
    }
    const spawn = (i) => [Math.sin((i * tau) / 5) * 2.4, Math.cos((i * tau) / 5) * 2.4];
    return {
        blocks,
        spawn,
        respawn: (a) => spawn(a.id),
        floor(a) {
            return Math.abs(a.x) < 5.96 && Math.abs(a.z) < 5.96;
        },
        drive(a, t) {
            const p = blocks[a.goal];
            if (t < a.think) return { x: Math.cos(t + a.id) * 0.22, z: Math.sin(t + a.id) * 0.24 };
            return {
                x: p.position.x - a.x + Math.sin(a.id * 7) * 1.4,
                z: p.position.z - a.z + Math.cos(a.id * 7) * 1.2,
            };
        },
        update(t) {
            rocks.forEach((r, i) => (r.position.y = -1.53 + 0.32 * Math.sin(i + t * 3)));
        },
        advance() {},
    };
}
