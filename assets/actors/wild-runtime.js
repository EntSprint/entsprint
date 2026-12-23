(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // avatar-studio/runtime.mjs
  var runtime_exports = {};
  __export(runtime_exports, {
    actors: () => actors,
    catalog: () => catalog,
    fit: () => fit,
    inspectMotion: () => inspectMotion,
    mount: () => mount,
    paint: () => paint,
    pose: () => pose,
    tracks: () => tracks
  });

  // avatar-studio/rig.mjs
  var motions = ["idle", "correct", "wrong", "finish", "wave", "think", "blink", "dance", "nod", "jump"];
  var loop = 4;
  function sample(edit, t) {
    if (!edit?.frames?.length) return Number(edit?.angle) || 0;
    const frames = [...edit.frames].sort((a2, b2) => a2.t - b2.t);
    const next = frames.findIndex((f) => f.t > t);
    const a = frames[next < 1 ? frames.length - 1 : next - 1], b = frames[next < 0 ? 0 : next];
    const u = (t - a.t + (next === 0 ? loop : 0)) / (b.t - a.t + (next < 1 ? loop : 0) || 1);
    return a.angle + (b.angle - a.angle) * u * u * (3 - 2 * u);
  }
  var radians = Math.PI / 180;
  function ramp(t, a, b) {
    const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return u * u * (3 - 2 * u);
  }
  function rotate(ctx, x, y, angle) {
    ctx.translate(x, y);
    ctx.rotate(angle * radians);
    ctx.translate(-x, -y);
  }
  function skin(ctx, img, { x, y, w, h }, { px, py, angle, radius }) {
    const map = (u, v) => {
      const a = angle * radians * ramp(v, py - radius, py + radius);
      return {
        u,
        v,
        x: px + (u - px) * Math.cos(a) - (v - py) * Math.sin(a),
        y: py + (u - px) * Math.sin(a) + (v - py) * Math.cos(a)
      };
    };
    function triangle(a, b, c) {
      ctx.save();
      ctx.transform(
        (b.x - a.x) / (b.u - a.u),
        (b.y - a.y) / (b.u - a.u),
        (c.x - a.x) / (c.v - a.v),
        (c.y - a.y) / (c.v - a.v),
        a.x,
        a.y
      );
      const dx = b.u - a.u, dy = c.v - a.v;
      const pad = Math.min(0.24, 2 / Math.min(Math.abs(dx), Math.abs(dy)));
      ctx.beginPath();
      ctx.moveTo(-dx * pad, -dy * pad);
      ctx.lineTo(dx * (1 + 2 * pad), -dy * pad);
      ctx.lineTo(-dx * pad, dy * (1 + 2 * pad));
      ctx.clip();
      ctx.drawImage(img, x - a.u, y - a.v, w, h);
      ctx.restore();
    }
    const rows = [y];
    for (let i = -4; i <= 4; i++) {
      const v = py + radius * i / 4;
      if (v > y && v < y + h) rows.push(v);
    }
    rows.push(y + h);
    for (let i = 1; i < rows.length; i++) {
      const top = rows[i - 1], bottom = rows[i];
      for (let col = 0; col < 3; col++) {
        const left = x + w * col / 3, right = x + w * (col + 1) / 3;
        const a = map(left, top), b = map(right, top), c = map(left, bottom), d = map(right, bottom);
        triangle(a, b, c);
        triangle(d, c, b);
      }
    }
  }
  var shoulders = /* @__PURE__ */ new WeakMap();
  function fullSleeve(img, w, h) {
    if (shoulders.has(img)) return shoulders.get(img);
    const canvas = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(w, h) : document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, w, h);
    const color = (x, y) => "rgb(" + g.getImageData(x, y, 1, 1).data.slice(0, 3).join(",") + ")";
    const shade = g.createLinearGradient(6, 56, 62, 30);
    shade.addColorStop(0, color(36, 104));
    shade.addColorStop(0.55, color(40, 46));
    shade.addColorStop(1, color(53, 48));
    g.clearRect(0, 0, w, 65);
    g.save();
    const fade = g.createLinearGradient(0, 65, 0, 95);
    fade.addColorStop(0, "#000");
    fade.addColorStop(1, "transparent");
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = fade;
    g.fillRect(0, 65, w, 30);
    g.restore();
    g.globalCompositeOperation = "destination-over";
    g.fillStyle = shade;
    g.beginPath();
    g.moveTo(23, 99);
    g.bezierCurveTo(18, 66, 0, 55, 2, 32);
    g.bezierCurveTo(3, -6, 47, -10, 60, 27);
    g.quadraticCurveTo(77, 70, 99, 97);
    g.strokeStyle = "#10152c";
    g.lineWidth = 4;
    g.stroke();
    g.fill();
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "rgba(10,20,48,.34)";
    g.beginPath();
    g.moveTo(9, 30);
    g.quadraticCurveTo(15, 61, 47, 64);
    g.quadraticCurveTo(28, 65, 34, 84);
    g.quadraticCurveTo(14, 58, 9, 30);
    g.fill();
    shoulders.set(img, canvas);
    return canvas;
  }
  function hippoLids(ctx, actor, { x, y, w, h }, blink) {
    const shade = ctx.createLinearGradient(0, y, 0, y + h);
    shade.addColorStop(0, actor.palette[3]);
    shade.addColorStop(0.48, actor.palette[2]);
    shade.addColorStop(1, actor.palette[0]);
    const radius = w * 0.19;
    const lid = y + h * (0.04 + 0.55 * blink);
    for (const cx of [x + radius, x + w - radius]) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - radius * 1.08, y + h * 0.11);
      ctx.quadraticCurveTo(cx, y - h * 0.27, cx + radius * 1.08, y + h * 0.11);
      ctx.bezierCurveTo(cx + radius, y + h * 1.4, cx - radius, y + h * 1.4, cx - radius * 1.08, y + h * 0.11);
      ctx.clip();
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.moveTo(cx - radius * 1.1, y - 6);
      ctx.lineTo(cx + radius * 1.1, y - 6);
      ctx.lineTo(cx + radius * 1.1, lid);
      ctx.quadraticCurveTo(cx, lid + 14, cx - radius * 1.1, lid);
      ctx.fill();
      ctx.fillRect(cx - radius * 1.1, y + h * (1.08 - 0.5 * blink), radius * 2.2, h);
      ctx.strokeStyle = "#251c30";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - radius * 0.82, lid);
      ctx.quadraticCurveTo(cx, lid + 14, cx + radius * 0.82, lid);
      ctx.stroke();
      ctx.restore();
    }
  }
  var surfaces = /* @__PURE__ */ new WeakMap();
  function sleeve(ctx, img, layer, joint) {
    const { x, y, w, h } = layer;
    if (!joint || Math.abs(joint.turn) < 0.025) return ctx.drawImage(img, x, y, w, h);
    const { ex, ey, axis, turn } = joint;
    const q = Math.abs(turn), sign = -Math.sign(turn);
    const r = Math.min(58, 42 / Math.tan(q / 2)), d = r * Math.tan(q / 2);
    const a = Math.cos(axis), b = Math.sin(axis), c = Math.cos(q), s = Math.sin(q);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(axis);
    const paint2 = (offset, angle) => {
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.rect(-2048, offset, 4096, 2048);
      ctx.clip();
      ctx.rotate(-axis);
      ctx.drawImage(img, x - ex, y - ey, w, h);
      ctx.restore();
    };
    paint2(-2048 - d, 0);
    paint2(d, turn);
    let cache = surfaces.get(img);
    if (!cache) {
      const create = (width, height) => {
        const el = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(width, height) : document.createElement("canvas");
        el.width = width;
        el.height = height;
        return el.getContext("2d", { willReadFrequently: true });
      };
      const source2 = create(w, h), target2 = create(192, 192);
      source2.drawImage(img, 0, 0, w, h);
      cache = { source: source2.getImageData(0, 0, w, h).data, target: target2, frame: target2.createImageData(192, 192) };
      surfaces.set(img, cache);
    }
    const { source, target, frame } = cache, dst = frame.data;
    dst.fill(0);
    const left = -96, right = 96;
    for (let j = Math.floor(-d) - 2; j < right; j++) for (let i = left; i < right; i++) {
      const u = i + 0.5, v = j + 0.5;
      if (v < -d - 1.5 || u * s + v * c > d + 1.5) continue;
      const beta = Math.atan2(v + d, r - u);
      const dx = sign * (r - Math.hypot(r - u, v + d)), dy = d * (2 * beta / q - 1);
      const sx = ex - x + a * dx - b * dy - 0.5, sy = ey - y + b * dx + a * dy - 0.5;
      if (sx < 0 || sy < 0 || sx >= w - 1 || sy >= h - 1) continue;
      const ix = sx | 0, iy = sy | 0, fx = sx - ix, fy = sy - iy;
      const k = (iy * w + ix) * 4, l = k + w * 4, p = ((j + 96) * 192 + i + 96) * 4;
      for (let n = 0; n < 4; n++) dst[p + n] = (1 - fy) * ((1 - fx) * source[k + n] + fx * source[k + 4 + n]) + fy * ((1 - fx) * source[l + n] + fx * source[l + 4 + n]);
    }
    target.putImageData(frame, 0, 0);
    ctx.scale(sign, 1);
    ctx.drawImage(target.canvas, -96, -96);
    ctx.restore();
  }
  var styles = {
    monkey: [80, 77, 17, 3, 1.12, 2.93, "#ffca87"],
    fox: [74, 73, 13, 3, 1.03, 2.48, "#f98731"],
    wolf: [78, 79, 12, 2, 0.72, 3.31, "#b4b1ae"],
    leopard: [81, 71, 15, 3, 1.2, 2.14, "#f6f0e9"],
    owl: [74, 77, 13, 2, 0.84, 3.07, "#b07445"]
  };
  function palm(ctx, bone, actor, amount) {
    ctx.translate(bone.px, bone.py);
    ctx.rotate(-0.23);
    ctx.scale(-amount, -1);
    ctx.lineWidth = 4;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#261c25";
    ctx.fillStyle = actor.palette?.[0] || styles[actor.species][6];
    const shape = new Path2D(actor.species === "owl" ? "M-29 5 Q-49 -54 -34 -87 Q-22 -84 -14 -57 Q-12 -102 0 -109 Q16 -96 13 -56 Q27 -88 38 -88 Q48 -38 26 5Z" : "M-27 6 Q-52 -13 -55 -41 Q-51 -55 -36 -43 L-31 -38 L-36 -72 C-36 -91 -18 -90 -16 -71 L-13 -57 L-12 -86 C-10 -103 9 -100 9 -86 L10 -59 L15 -79 C19 -94 36 -87 33 -69 L30 -49 C37 -66 52 -60 47 -43 Q43 -8 25 6Z");
    ctx.fill(shape);
    ctx.stroke(shape);
    if (actor.species !== "owl") {
      ctx.fillStyle = actor.palette ? "#db8a87" : actor.species === "monkey" ? "#df8f54" : "#6e4140";
      for (const [x, y, r] of [[0, -24, 17], [-23, -62, 5], [-2, -75, 6], [22, -68, 5], [37, -43, 4]]) {
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.84, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  var neutral = (motion) => ["idle", "blink", "breathe"].includes(motion);
  function choreography(actor, motion, t) {
    const phase = t * Math.PI / 2, sway = Math.sin(phase), beat = Math.sin(phase * 4);
    const hd = actor.style === "hd";
    const wave = motion === "wave", dance = motion === "dance", finish = motion === "finish";
    const support = motion === "wrong", think = motion === "think", correct = motion === "correct";
    const up = wave ? ramp(t, 0.14, 1.02) * (1 - ramp(t, 2.95, 3.86)) : 0;
    const bend = wave ? ramp(t, 0.35, 1.17) * (1 - ramp(t, 2.87, 3.64)) : 0;
    const hippo = actor.species === "hippo";
    const tempo = actor.tempo || 1;
    const flick = bend * Math.sin((t - 1) * Math.PI * (hippo ? 2 : 3) * tempo);
    const cheer = correct || finish ? ramp(t, 0.02, 0.84) * (1 - ramp(t, 2.9, 3.93)) : 0;
    const rise = finish || motion === "jump" ? Math.max(0, Math.sin(phase * 2)) ** 2 : 0;
    const pulse = 0.5 - 0.5 * Math.cos(phase * 2);
    const step = dance ? Math.sin(phase * 4) : 0;
    const tilt = think ? -8 * pulse : support ? 5 + 3 * Math.sin(phase * 2) : motion === "nod" ? 8 * beat : 0;
    const studio = actor.style === "studio";
    const right = -(hd ? 70 : studio ? 34 : 55) * up + flick * 3 - (hd ? finish ? 84 : 52 + 14 * beat : 63) * cheer - (support ? 24 * pulse : 0) - (dance ? 48 + 24 * step : 0) - (think ? 13 * pulse : 0) - rise * 12;
    const pose2 = {
      torso: dance ? 3 * step : up * -1.5 + tilt * 0.34,
      head: tilt + up * 1.8 + cheer * 2.7 * beat + sway * 1.6 - step * 6,
      tail: (hd ? 3 : 8) * Math.sin(phase * 2 - 0.6) + (step + cheer * beat) * 5,
      "arm-left": hd ? 0 : 61 * cheer + (support ? 28 * pulse : 0) + (dance ? 50 - step * 32 : 0) + rise * 19,
      "arm-right": right,
      "hand-right": bend * (studio ? 9 : -8) + flick * 14 - cheer * 8 - (support ? 22 * pulse : 0),
      "hand-left": hd ? 0 : cheer * 10 + (support ? 15 * pulse : 0),
      "leg-left": rise * 8 + step * 4,
      "leg-right": -rise * 8 + step * 4,
      "foot-right": -rise * 9 - step * 5,
      "foot-left": rise * 9 - step * 5
    };
    pose2["wing-left"] = pose2["arm-left"] + cheer * 3 * beat;
    pose2["wing-right"] = right + up * beat * 12;
    const bends = {
      "arm-right": -(hd ? 57 : 69) * bend + flick * 7 - cheer * (52 + 8 * beat) - (dance ? 32 - 14 * step : 0) - rise * 12,
      "arm-left": hd ? 0 : cheer * 52 + (dance ? 34 + 14 * step : 0),
      "wing-right": -42 * bend + flick * 12 - cheer * 33,
      "leg-right": rise * 15 - step * 6,
      "leg-left": -rise * 15 - step * 6
    };
    const ease = ramp(t, 0, 0.36) * (1 - ramp(t, 3.58, 4));
    if (dance || support) {
      for (const id of Object.keys(pose2)) if (id !== "tail") pose2[id] *= ease;
      for (const id of Object.keys(bends)) bends[id] *= ease;
    }
    const arm = wave && (actor.palette || actor.style === "reference") && actor.layers?.find((l) => l.id === "arm-right");
    const hand = arm && actor.layers.find((l) => l.id === "hand-right" && l.parent === arm.id);
    if (hand && hand.py > arm.py) {
      const rest = Math.atan2(hand.py - arm.py, hand.px - arm.px) / radians;
      pose2["arm-right"] = -(rest + 8) * up + 1.5 * flick;
      bends["arm-right"] = -47 * bend + 4 * flick;
      pose2["hand-right"] = (rest - 91) * bend + 14 * flick;
      pose2.head -= 5 * bend;
    }
    let bounce = 0;
    if (actor.tempo) {
      const accent = Math.sin(phase * 4 * tempo) * ease;
      if (hippo) {
        const flap = accent * (wave ? 19 : finish ? 26 : 8);
        pose2["ear-left"] = flap;
        pose2["ear-right"] = -flap;
        pose2.muzzle = (think ? 5 : 2) * accent;
        pose2.head += wave ? 4 * accent : 6 * pulse;
        pose2.torso += dance ? 4 * accent : 1.5 * accent;
        bounce = rise * 16;
      } else if (actor.species === "rabbit") {
        bounce = -6 * Math.abs(accent) * (wave || correct ? 1 : 0);
        pose2.head += 3 * accent;
      } else if (actor.species === "cat") {
        pose2.tail += 12 * accent;
        pose2.head -= think ? 7 * pulse : 2 * accent;
      } else if (actor.species === "bear") {
        pose2.torso += 3 * accent;
        bounce = rise * 12;
      } else if (actor.species === "raccoon") {
        pose2.tail -= 10 * accent;
        pose2.head += 5 * accent;
      } else pose2.head += 2 * accent;
    }
    const style = styles[actor.species];
    if (style && hd) {
      const [shoulder, elbow, swing, cycles, energy] = style;
      const limb = actor.species === "owl" ? "wing-right" : "arm-right";
      const sweep = Math.sin((t - 1) * Math.PI * cycles) * bend;
      if (wave) {
        pose2[limb] = -shoulder * up + 1.5 * sweep;
        bends[limb] = (11 - elbow) * bend + 4 * sweep;
        pose2["hand-right"] = -16 * bend + swing * sweep;
      }
      pose2.head = pose2.head * energy + energy * (think ? -3 : wave ? -2 : correct ? 3 : 0) * pulse;
      if (!wave) {
        pose2[limb] *= energy;
        bends[limb] *= energy;
      }
      pose2.tail *= energy;
      pose2.torso *= energy;
    }
    if (actor.id === "custom" && actor.palette && neutral(motion)) {
      pose2.head = pose2.torso = 0;
      if (hippo) pose2.muzzle = 0;
    }
    if (actor.id === "custom" && actor.palette && actor.variant) {
      const [left, right2] = [[-16, 12], [19, 9], [-9, -24], [8, -8], [33, 15], [-13, -34], [23, -20], [-18, 18]][actor.variant % 8];
      const rest = 1 - ease * (neutral(motion) ? 0 : 1);
      pose2["arm-left"] += left * rest + 2 * sway;
      pose2["arm-right"] += right2 * rest - 2 * sway;
      if (hd && actor.layers?.find((l) => l.id === "hand-left")?.parent === "arm-left") {
        pose2["arm-left"] += (finish ? 67 : 35) * cheer + 22 * rise + (dance ? 43 - 26 * step : 0) * ease + (support ? 17 * pulse : 0);
        bends["arm-left"] += 35 * cheer + (dance ? 24 + 12 * step : 0) * ease + (think ? 23 * pulse : 0);
        pose2["hand-left"] += cheer * 12 + step * 10;
      }
    }
    const blinkPeak = motion === "blink" ? Math.cos((t - 0.55) * Math.PI * 2) : Math.cos(phase - (style ? style[5] * Math.PI / 2 : 4.9));
    return {
      pose: pose2,
      bends,
      open: wave && (hd && style || hand && actor.palette) ? ramp(bend, 0.36, 0.87) : 0,
      dy: bounce - rise * (finish ? 30 : 39) * (style?.[4] || 1) - step * step * 12 * ease + (motion === "nod" ? 6 * beat : 0),
      breath: 1 + (motion === "breathe" ? 0.021 : 9e-3) * (style?.[4] || 1) * Math.sin(phase * 2),
      happy: correct || finish || dance ? ease : 0,
      support: support ? ease : 0,
      blink: ramp(blinkPeak, motion === "blink" ? 0.54 : 0.982, 0.999)
    };
  }
  function draw(ctx, actor, images, motion = "idle", t = 0, items = [], edits = {}, transition, portrait = false) {
    const { width, height } = ctx.canvas;
    const scale = Math.min(width / actor.width, height / actor.height);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.translate((width - actor.width * scale) / 2, (height - actor.height * scale) / 2);
    ctx.scale(scale, scale);
    if (actor.species === "hippo") {
      ctx.translate(512, 950);
      ctx.scale(1.065, 0.94);
      ctx.translate(-512, -950);
    }
    if (portrait) {
      ctx.scale(2, 2);
      ctx.translate(-265, -6);
    }
    t = (t % loop + loop) % loop;
    const frame = choreography(actor, motion, t);
    if (transition) {
      const u = ramp(transition.progress, 0, 1);
      for (const group of ["pose", "bends"]) for (const key of Object.keys(frame[group]))
        frame[group][key] = transition.from[group][key] * (1 - u) + frame[group][key] * u;
      for (const key of ["open", "dy", "breath", "happy", "support", "blink"])
        frame[key] = transition.from[key] * (1 - u) + frame[key] * u;
    }
    if (edits.emotion === "smile") frame.happy = 1;
    if (edits.emotion === "calm") frame.happy = frame.support = 0;
    if (edits.emotion === "eyes") frame.blink = 1;
    const { pose: pose2, bends, dy, breath, happy, support, blink } = frame;
    ctx.translate(0, dy);
    const byId = new Map(actor.layers.map((l) => [l.id, l]));
    const torso = byId.get("torso"), head = byId.get("head");
    const generated = actor.id === "custom" && actor.palette;
    const center = (l) => l.x + l.w / 2;
    const offset = generated && torso && head ? center(torso) - center(head) : 0;
    const arm = byId.get("arm-right");
    const donorSleeve = generated && actor.style === "hd" && arm?.w === 123 && arm.h === 224;
    const joints = /* @__PURE__ */ new Map();
    for (const [id, angle] of Object.entries(bends)) {
      const bone = byId.get(id);
      const tip = byId.get(id.replace(/arm|wing|leg/, id.startsWith("leg") ? "foot" : "hand"));
      if (!bone || !tip || tip.parent !== id || Math.abs(angle) < 0.1) continue;
      const dx = tip.px - bone.px, dy2 = tip.py - bone.py;
      if (dy2 <= 0) continue;
      const px = bone.px + dx * 0.53, py = bone.py + dy2 * 0.53;
      joints.set(id, { px, py, radius: dy2 * 0.44, angle, ex: px, ey: py, turn: angle * radians, axis: -Math.atan2(dx, dy2) });
    }
    function transform(id, depth = 0) {
      const bone = byId.get(id);
      if (!bone || depth > 12) return;
      if (bone.parent) transform(bone.parent, depth + 1);
      const edit = edits[id];
      const x = edit?.px ?? bone.px, y = edit?.py ?? bone.py;
      if (id === "head") ctx.translate(offset, 0);
      if (generated && id === "arm-right" && frame.open) {
        ctx.translate(x, 0);
        ctx.scale(1 + 0.15 * frame.open, 1);
        ctx.translate(-x, 0);
      }
      ctx.translate(edit?.dx || 0, edit?.dy || 0);
      rotate(ctx, x, y, (pose2[id] || 0) + sample(edit, t));
      if (id === "torso") {
        ctx.translate(x, y);
        ctx.scale(1, breath);
        ctx.translate(-x, -y);
      }
      const joint = joints.get(id);
      if (depth && joint) rotate(ctx, joint.px, joint.py, joint.angle);
    }
    const layers = actor.layers.map((layer) => ({ layer, bone: layer.id, z: layer.z }));
    for (const item of items) for (const layer of item.layers || []) {
      layers.push({ layer, bone: layer.parent, z: layer.z ?? (byId.get(layer.parent)?.z || 20) + 1 });
    }
    layers.sort((a, b) => a.z - b.z);
    for (const { layer, bone } of layers) {
      const { src, x, y, w, h, id } = layer;
      if (id === "face-blink" && !blink || id === "face-smile" && !(support || happy) || id === "face-laugh" && !happy) continue;
      let img = images[src];
      if (!img) continue;
      ctx.save();
      transform(bone);
      if (generated && neutral(motion) && (layer === head || layer === torso)) {
        const m = ctx.getTransform();
        frame[id + "Center"] = (m.a * center(layer) + m.c * head.py + m.e) / scale;
        if (layer === head) frame.headTilt = Math.atan2(m.b, m.a) / radians;
      }
      if (edits.clothing && /^(torso|arm|leg|wing|foot)/.test(bone)) {
        const { dx, dy: dy2, angle } = edits.clothing;
        ctx.translate(dx || 0, dy2 || 0);
        rotate(ctx, layer.px ?? 512, layer.py ?? 512, angle || 0);
      }
      if (donorSleeve) {
        if (bone === "arm-right" && w === arm.w && h === arm.h) img = fullSleeve(img, w, h);
        if (bone === "torso") {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(arm.px + 12, 0);
          ctx.lineTo(arm.px + 12, arm.py - 62);
          ctx.quadraticCurveTo(arm.px - 23, arm.py - 50, arm.px - 5, arm.py - 22);
          ctx.lineTo(arm.px, arm.py + 44);
          ctx.lineTo(actor.width, arm.py + 44);
          ctx.lineTo(actor.width, actor.height);
          ctx.lineTo(0, actor.height);
          ctx.clip();
        }
      }
      if (id === "face-blink") {
        if (generated) {
          if (actor.species === "hippo" && actor.style === "hd" && h < 70) {
            hippoLids(ctx, actor, layer, blink);
            ctx.restore();
            continue;
          }
          ctx.beginPath();
          ctx.rect(x - 1, y - 1, w + 2, (h + 3) * blink * 0.65);
          ctx.rect(x - 1, y + h + 1 - (h + 3) * blink * 0.35, w + 2, (h + 3) * blink * 0.35);
          ctx.clip();
        } else ctx.globalAlpha = blink;
      }
      if (id === "face-smile") ctx.globalAlpha = Math.max(happy, support);
      if (id === "face-laugh") ctx.globalAlpha = happy;
      if (id === "hand-right" && frame.open) {
        if (actor.palette) {
          const turn = ramp(frame.open, 0.32, 0.68);
          if (turn < 1) {
            ctx.save();
            ctx.globalAlpha = 1 - turn;
            ctx.translate(layer.px, 0);
            ctx.scale(1 - 0.72 * frame.open, 1);
            ctx.drawImage(img, x - layer.px, y, w, h);
            ctx.restore();
          }
          if (turn > 0) {
            ctx.globalAlpha = turn;
            palm(ctx, layer, actor, 0.28 + 0.72 * frame.open);
          }
        } else if (frame.open > 0.5) palm(ctx, layer, actor, 0.64 + 0.36 * (2 * frame.open - 1));
        else {
          ctx.translate(layer.px, 0);
          ctx.scale(1 - 0.72 * frame.open, 1);
          ctx.drawImage(img, x - layer.px, y, w, h);
        }
      } else if (joints.has(bone) && /^(arm|wing)-/.test(bone) && actor.style !== "reference") sleeve(ctx, img, layer, joints.get(bone));
      else if (joints.has(bone)) skin(ctx, img, layer, joints.get(bone));
      else ctx.drawImage(img, x, y, w, h);
      ctx.restore();
    }
    ctx.restore();
    if (actor.style === "hd" || actor.palette) {
      const image = ctx.getImageData(0, 0, width, height);
      const p = image.data, stride = width * 4;
      let dirty = false;
      for (let k = stride + 7; k < p.length - stride - 4; k += 4) {
        if (p[k] >= 80 || p[k - 4] <= 200 || p[k + 4] <= 200 || p[k - stride] <= 200 || p[k + stride] <= 200) continue;
        for (let c = k - 3; c <= k; c++) p[c] = (p[c - 4] + p[c + 4] + p[c - stride] + p[c + stride]) / 4;
        dirty = true;
      }
      if (dirty) ctx.putImageData(image, 0, 0);
    }
    return frame;
  }
  function inspectMotion(ctx, actor, images, outfits) {
    const sets = [[]];
    for (const item of actor.items) {
      let outfit = sets.slice(1).find((arr) => !arr.some((i) => i.category === item.category));
      if (!outfit) sets.push(outfit = []);
      outfit.push(item);
    }
    let total = 0, edge = 0, holes = 0, drift = 0, peak = 0, detached = 0;
    const mask = new Uint8Array(256 * 256), queue = new Uint32Array(mask.length);
    function separate(pixels, area) {
      for (let i = 0; i < mask.length; i++) mask[i] = pixels[4 * i + 3] >= 80;
      let max = 0;
      for (let i = 0; i < mask.length; i++) {
        if (!mask[i]) continue;
        let n = 1;
        queue[0] = i;
        mask[i] = 0;
        for (let j = 0; j < n; j++) {
          const k = queue[j];
          if (k % 256 && mask[k - 1]) {
            mask[k - 1] = 0;
            queue[n++] = k - 1;
          }
          if (k % 256 !== 255 && mask[k + 1]) {
            mask[k + 1] = 0;
            queue[n++] = k + 1;
          }
          if (mask[k - 256]) {
            mask[k - 256] = 0;
            queue[n++] = k - 256;
          }
          if (mask[k + 256]) {
            mask[k + 256] = 0;
            queue[n++] = k + 256;
          }
        }
        max = Math.max(max, n);
      }
      return area - max > Math.max(24, area * 8e-3);
    }
    const warnings = /* @__PURE__ */ new Set();
    const custom = actor.id === "custom" && actor.palette;
    if (custom) {
      const head = actor.layers.find((l) => l.id === "head");
      const eyes2 = actor.layers.find((l) => l.id === "face-blink");
      if (head?.parent !== "torso" || eyes2?.parent !== "head" || Math.abs(eyes2.x + eyes2.w / 2 - head.x - head.w / 2) > 2)
        throw Error("\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0446\u0435\u043D\u0442\u0440 \u043B\u0438\u0446\u0430 \u0438 \u043A\u0440\u0435\u043F\u043B\u0435\u043D\u0438\u0435 \u0433\u043E\u043B\u043E\u0432\u044B - " + actor.name);
      const arm = actor.layers.find((l) => l.id === "arm-right");
      const hand = actor.layers.find((l) => l.id === "hand-right");
      if (!arm || hand?.parent !== arm.id || !(hand.py > arm.py))
        throw Error("\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043A\u0440\u0435\u043F\u043B\u0435\u043D\u0438\u0435 \u043A\u0438\u0441\u0442\u0438 \u0438 \u043F\u043B\u0435\u0447\u0430 - " + actor.name);
    }
    function delta(a, b) {
      let changed = 0;
      for (let i = 0; i < a.length; i += 16) {
        if (Math.abs(a[i + 3] - b[i + 3]) > 45 || a[i + 3] > 128 && Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 85) changed++;
      }
      return changed;
    }
    for (const items of outfits || sets) {
      let base2;
      const seen = /* @__PURE__ */ new Map();
      for (const motion of motions) {
        if (motion === "blink" && !actor.layers.some((l) => l.id === "face-blink")) {
          warnings.add("\u043D\u0435\u0442 \u0441\u043B\u043E\u044F \u0432\u0435\u043A, \u043C\u043E\u0440\u0433\u0430\u043D\u0438\u0435 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E");
          continue;
        }
        let previous, first, excursion = 0;
        peak = 0;
        const signature = [];
        for (let index = 0; index < 80; index++) {
          const t = index / 20;
          const frame = draw(ctx, actor, images, motion, t, items, actor.edits);
          if (custom && actor.style === "hd" && motion === "wave" && index === 30) {
            const arm = actor.layers.find((l) => l.id === "arm-right");
            if (arm.w === 123 && arm.h === 224) {
              const layer = items.flatMap((i) => i.layers).find((l) => l.parent === arm.id && l.w === arm.w && l.h === arm.h) || arm;
              const sleeve2 = shoulders.get(images[layer.src]);
              const row = sleeve2?.getContext("2d").getImageData(0, 65, arm.w, 1).data;
              if (!row || row.filter((v, k) => k % 4 === 3 && v >= 128).length < 60)
                throw Error("\u0421\u0443\u0436\u0435\u043D\u0438\u0435 \u0440\u0443\u043A\u0430\u0432\u0430 \u0443 \u043F\u043B\u0435\u0447\u0430 - " + actor.name);
            }
          }
          if (custom && neutral(motion) && !(Math.abs(frame.headCenter - frame.torsoCenter) <= 1 && Math.abs(frame.headTilt) <= 0.1)) {
            if (!actor.edits?.head && !actor.edits?.torso) throw Error("\u0413\u043E\u043B\u043E\u0432\u0430 \u0441\u043C\u0435\u0449\u0435\u043D\u0430 \u0438\u043B\u0438 \u043D\u0430\u043A\u043B\u043E\u043D\u0435\u043D\u0430 \u0432 \u043F\u043E\u043A\u043E\u0435 - " + actor.name);
            warnings.add("\u043F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043F\u043E\u043B\u043E\u0436\u0435\u043D\u0438\u0435 \u0433\u043E\u043B\u043E\u0432\u044B \u043F\u043E\u0441\u043B\u0435 \u0440\u0443\u0447\u043D\u043E\u0439 \u043F\u0440\u0430\u0432\u043A\u0438");
          }
          if (custom && motion === "wave" && t >= 1.2 && t <= 2.8 && frame.open < 0.99)
            throw Error("\u041B\u0430\u0434\u043E\u043D\u044C \u043D\u0435 \u0440\u0430\u0441\u043A\u0440\u044B\u0432\u0430\u0435\u0442\u0441\u044F - " + actor.name);
          const pixels = ctx.getImageData(0, 0, 256, 256).data;
          first ??= pixels;
          if (previous) peak = Math.max(peak, delta(previous, pixels));
          previous = pixels;
          excursion = Math.max(excursion, delta(first, pixels));
          let area = 0;
          for (let k = 3; k < pixels.length; k += 4) {
            if (pixels[k] < 80) {
              if (pixels[k - 4] > 200 && pixels[k + 4] > 200 && pixels[k - 1024] > 200 && pixels[k + 1024] > 200) holes++;
              continue;
            }
            area++;
            if (k < 1024 || k >= pixels.length - 1024 || k % 1024 === 3 || k % 1024 === 1023) edge++;
          }
          if (area < 200 || area > 65e3) throw Error("\u041F\u0443\u0441\u0442\u043E\u0439 \u043A\u0430\u0434\u0440 \u0438\u043B\u0438 \u0441\u043F\u043B\u043E\u0448\u043D\u043E\u0439 \u0444\u043E\u043D - " + actor.id);
          if (separate(pixels, area)) {
            if (custom && motion === "wave" && !Object.keys(actor.edits || {}).length)
              throw Error("\u0420\u0430\u0437\u0440\u044B\u0432 \u0441\u0438\u043B\u0443\u044D\u0442\u0430 \u043F\u0440\u0438 \u043F\u0440\u0438\u0432\u0435\u0442\u0441\u0442\u0432\u0438\u0438 - " + actor.name);
            detached++;
            warnings.add("\u043E\u0442\u0434\u0435\u043B\u044C\u043D\u044B\u0435 \u043E\u0431\u043B\u0430\u0441\u0442\u0438 - " + motion);
          }
          base2 ??= area;
          drift = Math.max(drift, Math.abs(1 - area / base2));
          total++;
          signature.push(area, delta(first, pixels));
        }
        peak = Math.max(peak, delta(previous, first));
        if (!excursion) throw Error("\u041D\u0435\u0442 \u0434\u0432\u0438\u0436\u0435\u043D\u0438\u044F - " + actor.id + " / " + motion);
        const key = signature.join(",");
        if (seen.has(key)) throw Error("\u0421\u043E\u0432\u043F\u0430\u0434\u0430\u044E\u0442 \u0434\u0432\u0438\u0436\u0435\u043D\u0438\u044F - " + seen.get(key) + " / " + motion);
        seen.set(key, motion);
        if (motion === "wave" && excursion < base2 / 100) warnings.add("\u0441\u043B\u0430\u0431\u043E\u0435 \u043F\u0440\u0438\u0432\u0435\u0442\u0441\u0442\u0432\u0438\u0435");
        if (peak > base2 / 8) warnings.add("\u043F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0440\u0435\u0437\u043A\u0438\u0435 \u043F\u0435\u0440\u0435\u0445\u043E\u0434\u044B - " + motion);
      }
    }
    return { total, edge, holes, drift, detached, warnings: [...warnings] };
  }

  // avatar-studio/runtime.mjs
  var actors = window.wildActors;
  var catalog = window.GradeUpActors.catalog;
  var tracks = [...motions, "breathe"];
  var root = new URL(".", document.currentScript.src);
  var sources = /* @__PURE__ */ new Map();
  var variants = /* @__PURE__ */ new Map();
  var defaults = { outfit: "hoodie_blue", pants: "jeans_blue", shoes: "sneakers_white", accessory: "none" };
  function surface(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c.getContext("2d");
  }
  async function load(actor) {
    const sheet = new Image();
    sheet.src = new URL(actor.file, root);
    await sheet.decode();
    const images = {};
    for (const { src, w, h, left, top } of actor.layers) {
      const ctx = surface(w, h);
      ctx.drawImage(sheet, left, top, w, h, 0, 0, w, h);
      images[src] = ctx.canvas;
    }
    return images;
  }
  async function overlay(ctx, svg) {
    const image = new Image();
    image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 100 100">' + svg + "</svg>");
    await image.decode();
    ctx.drawImage(image, 0, 0);
  }
  async function fit(species, config = {}) {
    const actor = actors[species];
    if (actor.steps) return GradeUpClub.fit(actor, config);
    if (!sources.has(species)) sources.set(species, load(actor).catch((e) => {
      sources.delete(species);
      throw e;
    }));
    const images = { ...await sources.get(species) };
    for (const l of actor.layers) {
      const group = /^(arm|wing|torso)/.test(l.id) ? "outfit" : l.id.startsWith("leg") ? "pants" : l.id.startsWith("foot") ? "shoes" : null;
      if (!group || !config[group] || config[group] === defaults[group]) continue;
      const cacheKey = species + ":" + l.src + ":" + config[group];
      if (variants.has(cacheKey)) {
        images[l.src] = variants.get(cacheKey);
        continue;
      }
      const item = catalog[group][config[group]];
      const ctx = surface(l.w, l.h);
      ctx.drawImage(images[l.src], 0, 0);
      const bytes = ctx.getImageData(0, 0, l.w, l.h), p = bytes.data;
      const color = item.fabric.slice(1).match(/../g).map((v) => parseInt(v, 16));
      const mid = group === "shoes" ? 205 : 58;
      for (let k = 0; k < p.length; k += 4) {
        if (!p[k + 3] || p[k] > p[k + 2] + 12) continue;
        const lum = 0.25 * p[k] + 0.55 * p[k + 1] + 0.2 * p[k + 2];
        if (lum < 17) continue;
        const y = l.y + Math.floor(k / 4 / l.w);
        const short = config[group] === "shorts_charcoal" && y > 786 || config[group] === "tshirt_white" && l.id !== "torso" && y > 542;
        const tint = short ? fur[species] || actor.palette[2].slice(1).match(/../g).map((v) => parseInt(v, 16)) : color;
        for (let j = 0; j < 3; j++) p[k + j] = lum < mid ? tint[j] * lum / mid : tint[j] + (255 - tint[j]) * (lum - mid) / (255 - mid);
      }
      ctx.putImageData(bytes, 0, 0);
      if (l.id === "torso" && item.trim) {
        ctx.globalCompositeOperation = "source-atop";
        ctx.translate(-l.x, -l.y);
        ctx.translate(51, 51);
        ctx.scale(0.9, 0.9);
        await overlay(ctx, item.trim);
      }
      images[l.src] = ctx.canvas;
      variants.set(cacheKey, ctx.canvas);
    }
    const items = [];
    const acc = catalog.accessory[config.accessory];
    const accKey = species + ":" + config.accessory;
    if (acc?.overlay && !variants.has(accKey)) {
      const ctx = surface(512, 340);
      const [x, y] = eyes[species] || [512, 266];
      ctx.translate(x - 256, y - 40);
      ctx.scale(0.9, 0.9);
      ctx.translate(-533, -246);
      await overlay(ctx, acc.overlay);
      variants.set(accKey, ctx.canvas);
    }
    if (acc?.overlay) {
      images.accessory = variants.get(accKey);
      items.push({ layers: [{ src: "accessory", parent: "head", x: 256, y: 40, w: 512, h: 340, z: 99 }] });
    }
    return { actor, images, items };
  }
  var eyes = { monkey: [542, 257], fox: [522, 277], wolf: [523, 274], leopard: [514, 260], owl: [527, 269] };
  var fur = { monkey: [165, 84, 41], fox: [227, 108, 29], wolf: [156, 160, 169], leopard: [223, 222, 220], owl: [156, 91, 44] };
  function blend(actor, motion, t) {
    if (!/^wild\d+$/.test(actor.species) || !["dance", "finish"].includes(motion)) return null;
    return { from: choreography(actor, "idle", t), progress: motion === "dance" ? 0.46 : 0.77 };
  }
  function pose(actor, motion, t) {
    if (actor.steps) return GradeUpClub.pose(actor, motion, t);
    const frame = choreography(actor, motion, t);
    const mix = blend(actor, motion, t);
    if (mix) {
      const u = mix.progress ** 2 * (3 - 2 * mix.progress);
      for (const group of ["pose", "bends"]) for (const key in frame[group])
        frame[group][key] = mix.from[group][key] * (1 - u) + frame[group][key] * u;
    }
    return frame;
  }
  function paint(canvas, model, motion, t, edits = model.actor.edits, portrait = false) {
    if (model.actor.steps) return GradeUpClub.paint(canvas, model, motion, t, edits, portrait);
    const { actor, images, items } = model;
    draw(canvas.getContext("2d", { willReadFrequently: true }), actor, images, motion, t, items, edits, blend(actor, motion, t), portrait);
  }
  var views = /* @__PURE__ */ new WeakMap();
  var actions = { "hello": "wave", "result-win": "finish", "result-nod": "nod", "result-encourage": "wave", tap: "dance", bounce: "jump" };
  var visible = /* @__PURE__ */ new Set();
  var raf = 0;
  function tick(now) {
    raf = 0;
    for (const v of visible) {
      if (!v.stage.isConnected) {
        visible.delete(v);
        continue;
      }
      if (now - v.last < 40) continue;
      v.last = now;
      const { action, mood } = v.stage.dataset;
      if (action !== v.action || mood !== v.mood || v.replay !== v.stage.dataset.replay) {
        v.replay = v.stage.dataset.replay;
        v.action = action;
        const changed = mood !== v.mood;
        v.mood = mood;
        if (action || changed && mood && (mood !== "idle" || v.motion === "think")) {
          v.start = now;
          v.duration = action ? Math.max(500, parseFloat(getComputedStyle(v.stage).getPropertyValue("--reaction-duration")) || 1450) : 4e3;
          v.motion = actions[action] || (!action && mood === "scared" ? "think" : !action && mood === "idle" ? "idle" : null) || (mood === "sad" ? "wrong" : "correct");
        }
      }
      const t = 4 * (now - v.start) / (v.duration || 4e3);
      try {
        paint(v.canvas, v.model, t < 4 ? v.motion : mood === "scared" ? "think" : "idle", t);
      } catch {
        v.canvas.remove();
        visible.delete(v);
        v.stage.removeAttribute("data-animated");
      }
    }
    if (visible.size) raf = requestAnimationFrame(tick);
  }
  var observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const v = views.get(target);
      if (!v) continue;
      if (isIntersecting) visible.add(v);
      else visible.delete(v);
    }
    if (!raf && visible.size) raf = requestAnimationFrame(tick);
  });
  async function mount(stage, config, portrait = false) {
    const old = views.get(stage);
    visible.delete(old);
    observer.unobserve(stage);
    old?.canvas.remove();
    stage.removeAttribute("data-animated");
    if (!config) {
      views.delete(stage);
      return;
    }
    const canvas = document.createElement("canvas");
    const v = { stage, canvas, last: 0, start: performance.now(), motion: "idle" };
    views.set(stage, v);
    try {
      v.model = await fit(config.animal, config);
      if (views.get(stage) !== v) return;
      const still = portrait || stage.classList.contains("mascot-thumbnail-stage");
      canvas.width = canvas.height = still ? portrait ? 192 : 512 : Math.min(640, Math.max(256, Math.ceil((stage.clientHeight || 300) * 2)));
      canvas.className = "actor-canvas";
      canvas.setAttribute("aria-hidden", "true");
      paint(canvas, v.model, "idle", 0, void 0, portrait);
      (portrait ? stage : stage.querySelector(".mascot-figure")).append(canvas);
      stage.dataset.animated = config.animal;
      if (!still && !matchMedia("(prefers-reduced-motion: reduce)").matches) observer.observe(stage);
    } catch {
      canvas.remove();
    }
  }

  // avatar-studio/wild-runtime.mjs
  var base = window.GradeUpActors;
  var active = /* @__PURE__ */ new WeakMap();
  window.GradeUpActors = {
    ...base,
    actors: { ...base.actors, ...actors },
    fit: (id, config) => (actors[id] ? runtime_exports : base).fit(id, config),
    pose: (actor, ...args) => (actors[actor.species] ? pose : base.pose)(actor, ...args),
    paint: (canvas, model, ...args) => (actors[model.actor.species] ? runtime_exports : base).paint(canvas, model, ...args),
    mount(stage, config, portrait) {
      const api = actors[config.animal] ? runtime_exports : base;
      const previous = active.get(stage);
      if (previous && previous !== api) previous.mount(stage, null);
      active.set(stage, api);
      return api.mount(stage, config, portrait);
    }
  };
})();
