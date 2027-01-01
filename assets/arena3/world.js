import { AVATAR_CATALOG } from '../arena-access.js';
import * as T from './three.js';

export const PI = Math.PI,
    tau = PI * 2,
    clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function group(parent, x = 0, y = 0, z = 0) {
    const node = new T.Group();
    node.position.set(x, y, z);
    parent?.add(node);
    return node;
}
function add(parent, shape, color, x, y, z, w, h, d) {
    const node = group(parent, x, y, z);
    node.scale.set(w, h, d);
    node.shape = shape;
    node.tint = new T.Color(color);
    return node;
}
export const ball = (p, c, x, y, z, w, h = w, d = w) => add(p, 'ball', c, x, y, z, w, h, d);
export const box = (p, c, x, y, z, w, h, d) => add(p, 'box', c, x, y, z, w, h, d);
export const drum = (p, c, x, y, z, r, h) => add(p, 'drum', c, x, y, z, r, h, r);
export const ring = (p, c, x, y, z, r) => add(p, 'ring', c, x, y, z, r, r, r);
export const star = (p, c, x, y, z, r) => add(p, 'star', c, x, y, z, r, r, r);

export function palette() {
    const path = new T.Shape();
    for (let i = 0; i < 10; i++) {
        const a = (i * PI) / 5,
            r = i % 2 ? 0.55 : 1;
        path[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r);
    }
    path.closePath();
    const shapes = {
        ball: new T.SphereGeometry(1, 14, 10),
        box: new T.RoundedBoxGeometry(1, 1, 1, 1, 0.075),
        drum: new T.CylinderGeometry(1, 1, 1, 36),
        ring: new T.TorusGeometry(1, 0.08, 6, 32),
        star: new T.ExtrudeGeometry(path, {
            depth: 0.18,
            bevelSegments: 2,
            bevelSize: 0.085,
            bevelThickness: 0.08,
        }).center(),
    };
    const matte = new T.MeshLambertMaterial();
    const stamp = document.createElement('canvas');
    stamp.width = stamp.height = 64;
    const ctx = stamp.getContext('2d'),
        fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, '#110b4fd1');
    fade.addColorStop(0.59, '#230d658a');
    fade.addColorStop(1, '#130e4d00');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 64, 64);
    const dark = new T.MeshBasicMaterial({ map: new T.CanvasTexture(stamp), transparent: true, depthWrite: false });
    const disc = new T.PlaneGeometry(2.75, 2.75).rotateX(-PI / 2);
    return {
        shapes,
        matte,
        dark,
        disc,
        dispose() {
            [...Object.values(shapes), matte, dark.map, dark, disc].forEach((v) => v.dispose());
        },
    };
}

// Transform the rig hierarchy on the CPU, then submit one draw call per shape.
export class World {
    constructor(kit) {
        this.kit = kit;
        this.scene = new T.Scene();
        this.scene.fog = new T.Fog(0xb4edff, 33, 84);
        this.root = group();
        this.batches = [];
        const sun = new T.DirectionalLight(0xfff0cd, 2.12);
        sun.position.set(-6, 10, 5);
        const rim = new T.DirectionalLight(0xb7eaff, 1.3);
        rim.position.set(2, 3, -7);
        this.scene.add(sun, rim, new T.HemisphereLight(0xfffcff, 0xd2b5ff, 1.82));
    }
    shadow(r) {
        const shadow = new T.Mesh(this.kit.disc, this.kit.dark);
        shadow.scale.set(r, 1, r * 0.8);
        this.scene.add(shadow);
        return shadow;
    }
    build() {
        const parts = {};
        this.root.traverse((node) => {
            if (node.shape) (parts[node.shape] ??= []).push(node);
        });
        for (const [kind, nodes] of Object.entries(parts)) {
            const mesh = new T.InstancedMesh(this.kit.shapes[kind], this.kit.matte, nodes.length);
            mesh.frustumCulled = false;
            mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
            nodes.forEach((n, i) => mesh.setColorAt(i, n.tint));
            this.scene.add(mesh);
            this.batches.push({ nodes, mesh });
        }
    }
    sync() {
        this.root.updateMatrixWorld();
        for (const { nodes, mesh } of this.batches) {
            nodes.forEach((n, i) => mesh.setMatrixAt(i, n.matrixWorld));
            mesh.instanceMatrix.needsUpdate = true;
        }
    }
    dispose() {
        this.batches.forEach(({ mesh }) => mesh.dispose());
    }
}
const white = 0xfff8e3,
    ink = 0x211737;
export function avatar(world, config) {
    const id = config.animal,
        monkey = id === 'monkey',
        owl = id === 'owl',
        cat = id === 'leopard',
        fox = id === 'fox';
    const fur = { fox: 0xff6720, monkey: 0x8e4529, wolf: 0x607093, owl: 0xbb6223, leopard: 0xe3ecff }[id];
    const face = monkey ? 0xffbf85 : white;
    const top = AVATAR_CATALOG.outfit[config.outfit]?.fabric || 0x1751c7;
    const pants = AVATAR_CATALOG.pants[config.pants]?.fabric || 0x233772;
    const shoe = AVATAR_CATALOG.shoes[config.shoes]?.fabric || white;
    const root = group(world.root),
        body = group(root, 0, 0.65),
        head = group(body, 0, 0.86);
    const limbs = [],
        eyes = [];
    ball(body, top, 0, 0.07, 0, 0.365, 0.41, 0.3);
    ball(body, pants, 0, -0.2, 0, 0.29, 0.15, 0.236);
    const hoodie = config.outfit === 'hoodie_blue',
        jacket = config.outfit === 'jacket_sport',
        robe = config.outfit === 'mantle_gold',
        tshirt = config.outfit === 'tshirt_white';
    const trim = AVATAR_CATALOG.shoes[config.shoes].trim;
    const boots = config.shoes === 'boots_umber';
    const cape = group(body, 0, 0.24, -0.2);
    if (hoodie) {
        ball(body, top, 0, 0.29, -0.21, 0.41, 0.212, 0.237);
        for (const s of [-1, 1]) {
            ball(body, white, s * 0.105, 0.239, 0.26, 0.015, 0.09, 0.014);
            ball(body, white, s * 0.105, 0.151, 0.28, 0.019);
        }
    } else if (robe) {
        ball(cape, top, 0, -0.32, 0, 0.355, 0.405, 0.119);
        ball(cape, 0xffdc54, 0, -0.605, 0, 0.27, 0.067, 0.09);
        star(cape, 0xfff0ab, 0, -0.33, -0.121, 0.14);
        for (const s of [-1, 1])
            box(body, 0xfff0ab, s * 0.06, 0.12, 0.294, 0.042, 0.36, 0.04).rotation.z = -s * 0.35;
        ball(body, 0xe93255, 0, 0.15, 0.305, 0.063);
    } else if (jacket) {
        box(body, 0xa5f3fc, 0, 0.1, 0.288, 0.023, 0.37, 0.031);
        box(body, 0xa5f3fc, 0.151, 0.165, 0.265, 0.066, 0.066, 0.028).rotation.z = PI / 4;
        ball(body, 0x0c3554, 0, -0.097, 0, 0.344, 0.063, 0.286);
    } else {
        ball(body, tshirt ? 0xa8beda : 0x52617a, 0, 0.358, 0, 0.307, 0.064, 0.231);
    }
    ball(head, fur, 0, 0, 0, 0.59, 0.513, 0.496);
    for (const s of [-1, 1]) {
        if (monkey || cat) {
            ball(head, fur, s * 0.52, 0.14, 0, 0.204, 0.222, 0.136);
            ball(head, monkey ? face : 0xfd9396, s * 0.54, 0.15, 0.068, 0.14, 0.155, 0.088);
        } else {
            const ear = group(head, 0.376 * s, 0.38);
            ear.rotation.z = -s * 0.43;
            ball(ear, fur, 0, 0, 0, 0.169, 0.29, 0.143);
            ball(ear, owl ? ink : 0xffaba3, 0, 0.024, 0.073, 0.105, 0.182, 0.08);
            ball(head, fur, 0.438 * s, -0.1, 0.012, 0.21, 0.182, 0.23).rotation.z = s * 0.32;
        }
        if (monkey || owl) ball(head, face, s * 0.189, 0.028, 0.333, 0.26, 0.29, 0.151);
        if (cat)
            for (let k = 0; k < 4; k++)
                ball(
                    head,
                    0x59648b,
                    s * (0.12 + 0.096 * k),
                    0.315 - 0.054 * (k % 2),
                    0.328 - k * 0.032,
                    0.045,
                    0.048,
                    0.04,
                );
        const eye = group(head, 0.208 * s, 0.034, 0.463);
        eyes.push(eye);
        if (owl) ball(eye, 0xffae18, 0, 0, -0.016, 0.164, 0.18, 0.066);
        ball(eye, ink, 0, 0, 0, 0.092, 0.125, 0.05);
        ball(eye, 0x735151, 0, -0.07, 0.033, 0.065, 0.047, 0.012);
        ball(eye, 0xffffff, 0.027, -0.049, 0.045, 0.013);
        ball(eye, 0xffffff, -0.027, 0.056, 0.045, 0.027);
        ball(head, monkey ? 0xff905c : 0xffb5b0, s * 0.336, -0.097, 0.42, 0.055, 0.025, 0.028);
        if (!owl) ball(head, face, s * 0.122, -0.15, 0.395, 0.205, 0.165, 0.129);
        const arm = group(body, 0.315 * s, 0.215);
        arm.rotation.z = 0.285 * s;
        ball(arm, tshirt ? fur : top, 0, -0.159, 0, 0.119, 0.228, 0.133);
        if (tshirt) ball(arm, top, 0, -0.046, 0, 0.143, 0.15, 0.15);
        if (jacket || robe) {
            ball(arm, robe ? 0xfff292 : 0xa5f3fc, 0, -0.102, 0, 0.127, 0.05, 0.139);
            ball(arm, robe ? 0xfff292 : 0x0c3554, 0, -0.287, 0, 0.126, 0.061, 0.135);
        }
        ball(arm, fur, 0, -0.375, 0.032, 0.128, 0.134, 0.131);
        const leg = group(body, 0.155 * s, -0.147);
        if (config.pants === 'shorts_charcoal') {
            ball(leg, fur, 0, -0.21, 0, 0.11, 0.16, 0.113);
            ball(leg, pants, 0, -0.076, 0, 0.15, 0.159, 0.157);
        } else {
            ball(leg, pants, 0, -0.157, 0, 0.137, 0.21, 0.137);
            if (config.pants === 'cargo_olive') box(leg, 0x69734b, 0.11 * s, -0.14, 0, 0.096, 0.154, 0.212);
        }
        if (boots) ball(leg, shoe, 0, -0.3, 0, 0.144, 0.14, 0.155);
        box(leg, trim, 0, -0.356, -0.128, 0.17, 0.046, 0.021);
        for (let j = 0; j < 2; j++) box(leg, trim, 0, -0.271, 0.09 + 0.065 * j, 0.15, 0.023, 0.025);
        box(leg, shoe, 0, -0.371, 0.059, 0.27, 0.193, 0.376);
        box(leg, boots ? 0x372231 : 0xededff, 0, -0.452, 0.06, 0.284, 0.064, 0.386);
        limbs.push({ arm, leg, s });
    }
    if (owl) ball(head, 0xff9720, 0, -0.096, 0.49, 0.085, 0.114, 0.089);
    else if (monkey) {
        for (const s of [-1, 1]) ball(head, 0x813728, 0.046 * s, -0.098, 0.521, 0.014, 0.02, 0.012);
        const smile = new Array(15).fill(0);
        smile.forEach((_, n) =>
            ball(head, 0x5d2825, (n - 7) * 0.015, -0.212 + 0.00093 * (n - 7) ** 2, 0.521, 0.016, 0.011, 0.011),
        );
        for (let i = -1; i < 2; i++)
            ball(head, fur, i * 0.11, 0.445, 0.022, 0.128, 0.164, 0.142).rotation.z = -0.62;
    } else ball(head, ink, 0, -0.096, 0.508, 0.095, 0.072, 0.059);
    const tail = group(body, 0, -0.205);
    if (monkey) {
        for (let n = 0; n < 18; n++)
            ball(
                tail,
                fur,
                0.2 + 0.279 * Math.sin(n * 0.282),
                0.025 - 0.26 * Math.cos(n * 0.282),
                -0.188 - 0.021 * n,
                0.085,
            );
    } else if (!owl) {
        ball(tail, fur, 0, 0.011, -0.331, 0.165, 0.181, 0.39);
        ball(tail, white, 0, 0.045, -0.637, 0.12, 0.135, 0.185);
    }
    const item = config.accessory;
    if (item === 'cap') {
        ball(head, 0x122776, 0, 0.59, 0, 0.064);
        ball(head, 0x163dbb, 0, 0.38, -0.403, 0.168, 0.058, 0.042);
        ball(head, 0x225aec, 0, 0.346, 0, 0.536, 0.241, 0.447);
        ball(head, 0x163dbb, 0, 0.318, 0.372, 0.43, 0.052, 0.316);
    } else if (item === 'crown') {
        drum(head, 0xffac11, 0, 0.49, 0, 0.348, 0.145);
        for (let i = 0; i < 6; i++)
            star(
                head,
                0xffcf20,
                Math.sin((i * PI) / 3) * 0.29,
                0.6,
                Math.cos((i * PI) / 3) * 0.29,
                0.125,
            ).rotation.y = (i * PI) / 3;
    } else if (item === 'headphones') {
        ring(head, ink, 0, 0.03, 0, 0.577);
        for (const s of [-1, 1]) ball(head, 0x00bceb, 0.568 * s, 0, 0, 0.134, 0.23, 0.2);
    } else if (item === 'sunglasses' || item === 'glasses') {
        for (const s of [-1, 1]) {
            ring(head, ink, 0.211 * s, 0.026, 0.52, 0.168);
            if (item === 'sunglasses') ball(head, ink, 0.211 * s, 0.026, 0.52, 0.17, 0.17, 0.052);
        }
        box(head, ink, 0, 0.046, 0.52, 0.12, 0.04, 0.04);
    }
    const shadow = world.shadow(0.47);
    function pose(time, speed = 0, air = false, cheer = false) {
        const phase = time * 14;
        body.position.y = 0.65 + Math.abs(Math.sin(phase)) * 0.068 * speed + Math.sin(time * 3) * 0.016;
        cape.rotation.x = 0.35 + speed * 0.47 + Math.sin(time * 7) * 0.08;
        body.rotation.x = 0.14 * speed;
        body.rotation.y = 0.08 * speed * Math.sin(phase);
        head.rotation.x = air ? -0.15 : -0.06 * speed;
        head.rotation.z = 0.038 * Math.sin(time * 3);
        tail.rotation.y = 0.36 * Math.sin(time * 5);
        eyes.forEach((e) => (e.scale.y = Math.sin(time * 2) > 0.996 ? 0.12 : 1));
        for (const { arm, leg, s } of limbs) {
            leg.rotation.x = air ? 0.58 * s : s * Math.sin(phase) * speed * 0.89;
            arm.rotation.x = -s * Math.sin(phase) * speed * 0.8;
            arm.rotation.z =
                s * (cheer ? 2.45 + 0.3 * Math.sin(time * 10) : air ? 1.4 : 0.3 + 0.06 * Math.sin(time * 3));
        }
    }
    return { root, shadow, pose, body };
}
export function scenery(world, depth = 0) {
    const root = world.root,
        floats = [];
    for (let n = 0; n < 22; n++) {
        const s = n % 2 ? 1 : -1,
            z = 7 - (n * (depth + 46)) / 22;
        const cloud = group(root, s * (16 + Math.sin(n * 17) * 4), -4 + Math.cos(n * 7) * 3, z);
        for (let i = -1; i <= 1; i++)
            ball(cloud, 0xffffff, 2 * i, -Math.abs(i) * 0.75, 0, 2.6, 2.34 - Math.abs(i), 2);
        if (n % 3 !== 0) continue;
        const a = group(root, s * (11 + (n % 5)), 3 + (n % 4), z - 7);
        const c = [0xff326f, 0xffae05, 0x5855ed][(n / 3) % 3];
        ball(a, c, 0, 0, 0, 1.33, 1.57, 1.33);
        drum(a, white, 0, 0.17, 0, 1.35, 0.32);
        drum(a, c, 0, -1.4, 0, 0.61, 0.35);
        for (const sign of [-1, 1]) drum(a, ink, 0.31 * sign, -1.82, 0, 0.035, 0.58);
        box(a, 0x914423, 0, -2.225, 0, 0.93, 0.56, 0.86);
        floats.push([a, a.position.y]);
    }
    return (t) => floats.forEach(([a, y], i) => (a.position.y = y + 0.44 * Math.sin(t + i)));
}
