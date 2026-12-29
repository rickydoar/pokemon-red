import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, PAL } from '../../stage.js';
import { snd, ring, groundRing, star, glowAt, sparks, chevrons, pillar, embers, streak, glints } from '../../kit.js';
import { vortex } from '../../water.js';
import { solid, setGlow, EP, SOIL } from './core.js';
import { crater, fissure, furrow, splat } from './cards.js';
import { mudTube, mudStreak, mudTendrils, mudCrown, earthWave, waveBack, waveEnv } from './shapes.js';
import { sizeOf, radOf, side, around, camAngle, angDiff, lean, heave, bez, accel, hull, body, shotA, shot2, shotD, dolly, surgeOn, surgeHit, hitPost, toss, puff, cloud, debris, slam, erupt, spireRing, pick } from './common.js';

const MUD = [0xa86c46, 0x9a6242, 0xb4764c];
const Z = V(0, 0, 1), _d = V();

function globs(S, p, n, sp, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) {
    const v = rdir(sp * rand(0.4, 1)); if (o.dir) v.multiplyScalar(0.7).addScaledVector(o.dir, sp * rand(0.4, 1)); v.y = Math.abs(v.y) * 0.6 + (o.up ?? 4) * rand(0.5, 1.2);
    const s = (o.s || 0.08) * rand(0.6, 1.5), mark = o.mark && i % 4 === 0;
    solid(S, 'mudLo', { pos: p.clone().add(rdir(o.r || 0.1)), vel: v, s, col: pick(MUD), g: 18, spin: 0, life: 1.3, glow: o.glow || 0,
      fn: (it) => { const L = it.vel.length(); if (L > 0.1) { it.quat.setFromUnitVectors(Z, _d.copy(it.vel).divideScalar(L)); it.scale.set(s, s, s * (1 + Math.min(1.3, L * 0.09))); } },
      land: (it) => { it.kill(); if (mark) splat(S, it.pos, s * 4.5, { life: 2.5 }); } });
  }
}
// A glob of mud dragging a viscous tail along an arc.
function lob(S, a, c, b, r, fly, o = {}) {
  mudStreak(S, a, c, b, r * 0.8, fly, { delay: o.delay, glow: o.glow, len: o.len ?? 0.35 });
  let acc = 0;
  return solid(S, 'mud', { pos: a, s: r, col: pick(MUD), delay: o.delay || 0, life: fly, glow: o.glow || 0, fn: (it, k, dt) => {
    bez(a, c, b, k, it.pos); bez(a, c, b, Math.min(1, k + 0.02), _d).sub(bez(a, c, b, Math.max(0, k - 0.02))).normalize();
    it.quat.setFromUnitVectors(Z, _d); const g = r * (0.5 + 0.5 * seg(k, 0, 0.2)), w = Math.sin(k * 22) * 0.1;
    it.scale.set(g * (0.95 + w), g * (0.95 - w), g * 1.25);
    acc += dt * (o.rate ?? 22); while (acc > 1) { acc--; solid(S, 'mudLo', { pos: it.pos.clone().add(rdir(r * 0.6)), vel: _d.clone().multiplyScalar(rand(2, 6)).add(rdir(1.8)), s: r * rand(0.15, 0.3), col: pick(MUD), g: 12, spin: 0, life: 0.4 }); }
  }, end: () => o.land?.(b) });
}
function mudGeyser(S, p, r, h, dur) {
  const a = V(p.x, -0.3, p.z), b = V(p.x, h, p.z), c = V(p.x + 0.4, h * 0.5, p.z);
  mudTube(S, a, c, b, { r0: r * 1.3, r1: r * 0.6, life: dur, taper: 0.01, cap: 0.2, lump: 0.5, glow: 0.4 }, (f, k) => { f.win(0, ease.out(seg(k, 0, 0.25)) * (1 - 0.6 * ease.in(seg(k, 0.5, 1)))); f.ero = seg(k, 0.55, 1) * 0.9; f.U.uW.value.z = r * 1.3 * (1 - k * 0.4); });
  // side jets fan out around the column
  for (let i = 0; i < 5; i++) {
    const an = (i / 5) * TAU + rand(0.4), L = h * rand(0.35, 0.55), o0 = around(p, an, r * 0.6, -0.2), o1 = around(p, an, r * 1.6, L * 1.3), o2 = around(p, an, r * 4, L * 0.5);
    mudTube(S, o0, o1, o2, { r0: r * 0.32, r1: r * 0.22, life: dur * 0.8, taper: 0.3, cap: 0.3, lump: 0.5, glow: 0.4, lo: true }, (f, k) => { f.win(ease.in(seg(k, 0.4, 1)), ease.out(seg(k, 0, 0.4))); f.ero = seg(k, 0.5, 1) * 0.8; });
  }
  vortex(S, p, r * 2.2, h, dur, { energy: true, pal: EP.geo, n: 3, w: 0.22, r1: r * 1.3, glow: 1, spin: 10 });
  mudCrown(S, V(p.x, 0, p.z), r * 3, r * 2, { life: dur, glow: 0.4 });
  S.after(dur * 0.2, () => { const t = V(p.x, h * 0.9, p.z); globs(S, t, 28, 8, { s: 0.16, up: 5, mark: true, r }); mudTendrils(S, t, 8, r * 3.5, { r: r * 0.35, life: 0.8, up: 0.4, glow: 0.4 }); });
  S.emit(dur * 0.6, 30, () => globs(S, V(p.x, rand(1, h), p.z), 1.4, 6, { s: 0.12, r }));
}

// ---------- Mud-Slap ----------
async function mudslap(C) {
  const S = C.S, A = C.A, D = C.D, G = C.surge, pal = G ? EP.geo : EP.mud, za = sizeOf(A), zd = sizeOf(D), sd = side(C);
  setGlow('mud', 0xffa040); surgeOn(C, pal);
  const src = C.at(Math.min(radOf(A), 2) * 0.8 + 0.5, 0, 0.1), face = C.front(0.75).setY(D.cy + D.h * 0.15);
  if (G) {
    const R = 1.5, c = C.at(1.0, 0, A.h + 2.2);
    shotA(C, { pts: hull(c, R * 1.6, c.y, c.y + R * 1.3), fov: 48 });
    C.play('charge', 0.6); snd('water');
    const ball = solid(S, 'mud', { pos: c, s: 0.01, col: MUD[0], life: 3, glow: 0.6 });
    for (let i = 0; i < 8; i++) { const g = around(C.home, (i / 8) * TAU, radOf(A) + 2.2, 0); mudStreak(S, g, g.clone().lerp(c, 0.2).setY(c.y + 0.5), c, 0.35, 0.35, { delay: i * 0.03, len: 0.7, glow: 0.5 }); }
    mudCrown(S, C.home, 3, 1.4); splat(S, C.home, 3.5);
    await C.tw(0.6, (k, t) => { ball.scale.setScalar(0.05 + R * k); ball.quat.setFromAxisAngle(UP, t * 5); C.lunge(-k); }, ease.out);
    ball.kill(); C.play('attack', 0.6); C.lunge(1.2); snd('whoosh');
    shot2(C, { pts: [...hull(c, R, c.y, c.y + R + 1.5), ...hull(C.dh, 3, 0, 8)], fov: 48 });
    const to = C.target(), fly = 0.5;
    const ctl = c.clone().lerp(to, 0.5).add(V(0, 4, 0));
    lob(S, c, ctl, to, R, fly, { rate: 60, glow: 0.6, len: 0.6 });
    for (let i = 0; i < 2; i++) S.band('energy', { a: c, b: to, c1: ctl, pal, life: fly + 0.2, r: 0.22, taper: 0.6, cap: 0.2, round: 0, hel: [R * 1.5, R * 1.2, 2, i * 3.14], glow: 1, mask: [1, 0.7, 0.2, 0.6], fn: (f) => { const h = f.t / fly; f.win(clamp(h - 0.6, 0, 1), clamp(h, 0, 1)); f.ero = seg(f.t, fly, fly + 0.2); } });
    glints(S, c, 10, 3, { pal });
    for (let i = 0; i < 6; i++) lob(S, c, c.clone().lerp(to, 0.5).addScaledVector(sd, (i % 2 ? 1 : -1) * rand(3, 6)).add(V(0, rand(2, 6), 0)), to.clone().add(rdir(1)), 0.45, fly, { delay: 0.05 + i * 0.03, rate: 8, glow: 0.5, land: (p) => globs(S, p, 6, 7, { s: 0.12 }) });
    await C.wait(fly);
    C.hit(); snd('bighit'); surgeHit(C, pal, to);
    globs(S, to, 36, 11, { s: 0.17, up: 6, mark: true, r: 1 });
    mudTendrils(S, to, 8, 4, { r: 0.35, life: 0.7, glow: 0.4 });
    splat(S, C.dh, 5.5, { life: 4.5 });
    ring(S, to, 5, { pal, face: 'cam', life: 0.45 });
    mudGeyser(S, C.dh, 1.1, 8, 1.1);
    await toss(C, 0.8, 1.8, (t) => C.lunge(1 - t));
    return;
  }
  const arcH = Math.max(A.h, D.h) + 0.8;
  shot2(C, { pts: [C.at(C.dist / 2, 0, arcH + 0.6)], yaw: 1.2 });
  C.play('attack', 0.7, A, { windup: true });
  await C.windup(0.22, 0.4);
  snd('water'); C.lunge(1.2);
  mudCrown(S, src.clone().setY(0), 1.1 * Math.sqrt(za), 0.9 * Math.sqrt(za), { life: 0.55 });
  globs(S, src.clone().setY(0.3), 10, 5, { dir: C.dir, s: 0.08 });
  splat(S, src, 1.3 * Math.sqrt(za));
  // one heavy slap flanked by a fan of smaller clods
  const n = 5, fly = 0.4, gap = 0.06, r = 0.38 * Math.sqrt(za * zd);
  for (let i = 0; i < n; i++) {
    const o = [0, -1, 1, -0.55, 0.55][i], b = face.clone().addScaledVector(sd, o * 0.45 * zd).add(V(0, i ? rand(-0.35, 0.25) * zd : 0, 0));
    const c = src.clone().lerp(b, 0.5).addScaledVector(sd, o * 1.8); c.y = arcH * 1.6 + [0, -0.8, 0.6, 1.4, -1.2][i];
    lob(S, src.clone().setY(0.3), c, b, r * (i ? 0.6 : 1.15), fly, { delay: i * gap, rate: i ? 10 : 30, len: i ? 0.28 : 0.45, land: (p) => {
      globs(S, p, i ? 4 : 14, 6, { s: 0.08 * zd, mark: !i });
      if (i === 0) {
        C.hit(); snd('hit'); hitPost(C, p, 0.7);
        mudTendrils(S, p, 6, 1.5 * zd, { r: 0.14 * zd, life: 0.45, dir: C.dir.clone().multiplyScalar(-0.4) });
        const toCam = S.cam.position.clone().sub(C.target()).setY(0).normalize();
        splat(S, C.target().addScaledVector(toCam, Math.min(radOf(D), 1.6) * 0.8).setY(face.y), Math.min(1.4, 0.95 * zd), { face: true, life: 0.5 });
        splat(S, C.dh, 2.4 * zd); mudCrown(S, C.dh, 1.5 * zd, 0.7 * zd, { life: 0.6 });
        ring(S, p, 1.9 * zd, { pal, face: 'cam', life: 0.3, glow: 0.15, w: 0.2 });
      } else D.c.wobble = 0.9;
    } });
  }
  C.recoil(-0.5, 0.4);
  await C.wait(fly + gap * n);
  if (C.landed) S.emit(1.0, 9, () => { const q = around(D.c.obj.position, rand(0, TAU), radOf(D) * 0.7, D.h * rand(0.4, 0.85)); solid(S, 'mudLo', { pos: q, vel: V(0, -0.5, 0), g: 9, s: 0.06, col: pick(MUD), spin: 0, life: 0.8, land: (it) => it.kill() }); });
  await C.wait(0.32); await C.back(0.2);
}

// ---------- Bulldoze ----------
async function bulldoze(C) {
  const S = C.S, A = C.A, D = C.D, G = C.surge, pal = G ? EP.magma : EP.earth, za = sizeOf(A), K = G ? 1.6 : 1, sd = side(C);
  setGlow('slab', pal[1], 0xc4a27c); setGlow('rock0', pal[1]); surgeOn(C, pal);
  const W = Math.max(1.9, Math.min(radOf(A), 2) + 1.2) * (G ? 1.7 : 1), H = (0.8 + Math.min(za, 1.4) * 0.65) * (G ? 1.6 : 1);
  shot2(C, { pts: [C.at(C.dist / 2, W, H + 0.6), C.at(C.dist / 2, -W, 0), C.at(-1.5, 0, A.h)], yaw: 2.0, pitch: 0.24, orbit: -0.2, fill: 0.94 });
  C.play('charge', 0.35); snd('rock');
  const w = G ? 0.45 : 0.3;
  S.emit(w, 16, () => puff(S, C.o.position, 1.5, { dir: C.dir.clone().negate(), sp: 4, s: 0.5 }));
  S.emit(w, 20, () => debris(S, C.at(-radOf(A) * 0.5, 0, 0.2), 1.4, 4, { dir: C.dir.clone().negate(), s: 0.08, cols: SOIL, life: 0.6 }));
  await C.windup(w, 0.8, (k, t) => { S.shake(0.12); C.o.position.x += Math.sin(t * 50) * 0.03; });
  C.play('attack', 0.8); A.c.move = 1; snd('whoosh');
  // The crest stops at the target's feet; the charger stays behind it but always covers some ground.
  const run = G ? 0.6 : 0.55, lead = Math.min(radOf(A), 1.3) + H * 1.0, f1 = C.dist - Math.min(radOf(D), 1.6) * 0.8 - H * 0.5;
  const f0 = Math.min(-0.8 + lead, f1 - 3), stop = C.at(Math.max(2.5, f1 - lead), -0.2 * Math.min(A.r, 1.5)), bow = W * 0.5;
  const st = { f: f0, h: 0 };
  const trench = furrow(S, C.at(0), C.at(f1 + 0.5), W * 0.7, { life: 3.5, pal, glow: G ? 1 : 0 }); trench.manual = true;
  const wave = earthWave(S, C.dir, run + 0.4, { glow: G ? 1 : 0 }, (f, k, u) => { const out = seg(f.t, run, run + 0.4); f.mesh.position.copy(C.at(st.f + out * 1.5)); u.set(W, Math.max(0.02, H * st.h * (1 - out * 0.8)), bow, st.f); f.ero = out; });
  const crest = (x, out = V()) => out.copy(C.at(st.f - waveBack(x) * bow)).addScaledVector(sd, x * W).setY(H * waveEnv(x) * st.h);
  // broken crust plates ride the leading edge like the blade of a plow
  const n = G ? 7 : 5, plates = [];
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1) - 0.5) * 1.4, s = (W / n) * 1.05 * rand(0.92, 1.08) * (1 - Math.abs(x) * 0.25), ph = rand(0, 6), out = C.dir.clone().addScaledVector(sd, x * 0.9).normalize();
    plates.push(solid(S, 'shelf', { s: V(s, s * 0.8, s * 0.9), col: pick(SOIL), glow: G ? 1 : 0, life: run + 0.05, fn: (it) => {
      const roll = Math.sin(it.t * 22 + ph), g = Math.max(0.01, st.h);
      crest(x, it.pos); it.pos.addScaledVector(out, -0.35 * s); it.pos.y += -0.05 * s + roll * 0.05 * K;
      it.scale.set(s * g, s * 0.6 * g, s * 1.1 * g);
      it.quat.copy(heave(out, 0.6 + roll * 0.1, (ph - 3) * 0.05));
    } }));
  }
  // clods tumbling ahead of the toe
  for (let i = 0; i < n + 2; i++) {
    const x = rand(-0.7, 0.7), ph = rand(0, 6), r = rand(0.13, 0.22) * K * Math.sqrt(za);
    solid(S, 'rock', { s: r, col: pick(SOIL), life: run + 0.05, glow: G ? 0.8 : 0, fn: (it) => { const a = it.t * 14 + ph; it.pos.copy(C.at(st.f - waveBack(x) * bow + H * 0.85 + Math.cos(a) * 0.25 * K)).addScaledVector(sd, x * W); it.pos.y = (r * 0.6 + Math.abs(Math.sin(a)) * 0.45 * K) * st.h; it.quat.setFromAxisAngle(sd, a); } });
  }
  // berms left along both edges of the trench
  const steps = 5;
  for (let i = 0; i < steps; i++) for (const s of [-1, 1]) {
    const u = (i + 0.5) / steps, inward = sd.clone().multiplyScalar(-s), q = C.at(lerp(1, f1 - 0.5, u) + s * 0.2).addScaledVector(sd, s * W * 0.78), z = 0.36 * K * rand(0.8, 1.2);
    erupt(S, 'shelf', q.setY(0.2 * K), { s: V(z * 1.2, z, z), h: 2.4, delay: run * (0.15 + u * 0.8), hold: 0.7, sink: 0.4, quat: heave(inward, 0.45, rand(-0.3, 0.3)), col: pick(SOIL), glow: G ? 0.8 : 0 });
  }
  // speed lines skimming the ground beside the charge
  for (let i = 0; i < (G ? 8 : 5); i++) {
    const s = i % 2 ? 1 : -1, x = s * W * rand(0.9, 1.4), y = rand(0.2, 1.4) * K, a = C.at(rand(-1, 1), 0, y).addScaledVector(sd, x), b = C.at(f1 + rand(0, 1.5), 0, y).addScaledVector(sd, x);
    S.after(rand(0, 0.15), () => streak(S, a, b, { pal: G ? pal : [0xc8a880, 0xe8d0a8, 0xf8ecd8, 0xffffff], r: 0.06 * K, life: run, len: 0.5, glow: G ? 0.8 : 0.1 }));
  }
  S.emit(run, 40 * K, () => debris(S, crest(rand(-0.8, 0.8)), 1.4, 4, { dir: C.dir, s: 0.11 * K, cols: SOIL, up: 5 * K, life: 0.8 }));
  S.emit(run, 14, () => { const s = rand() < 0.5 ? -1 : 1; cloud(S, C.at(st.f - bow - 0.3).addScaledVector(sd, s * W).setY(0.3), 1.4, { s: 0.5 * K, v: sd.clone().multiplyScalar(s * 3.5), life: 0.6, a: 0.4 }); });
  if (G) S.emit(run, 40, () => embers(S, crest(rand(-0.8, 0.8)), 1.5, 4, { r: 0.3 }));
  await C.moveTo(stop, run, { e: accel, l1: 1.4, fn: (k, t) => { st.f = lerp(f0, f1, k); st.h = ease.out(seg(t, 0, 0.3)); trench.rev = clamp(st.f / (f1 + 0.5), 0, 1); S.shake(0.25 * K); } });
  trench.rev = 1.1; A.c.move = 0;
  if (!G) shotD(C, { pts: body({ ...A, home: stop }, 0.4), pad: 1.8, yaw: 1.6, pitch: 0.18 });
  const p = C.front(0.5), landed = C.hit();
  snd('bighit'); hitPost(C, p, 1.3); S.shake(0.8); surgeHit(C, pal, p);
  star(S, p, 1.3 * K * sizeOf(D), { pal, life: 0.2, glow: 0.6 });
  ring(S, p, 2.5 * K, { pal, face: 'cam', life: 0.35, w: 0.2 });
  for (const pl of plates) { const v = C.dir.clone().multiplyScalar(rand(3, 7) * K).addScaledVector(sd, rand(-4, 4)).setY(rand(6, 9) * Math.sqrt(K)); solid(S, 'rock', { pos: pl.pos, vel: v, s: pl.scale.x * 0.55, col: pick(SOIL), life: 0.9, glow: G ? 0.8 : 0 }); pl.kill(); }
  debris(S, p, 10 * K, 7, { dir: C.dir, s: 0.13 * K, cols: SOIL, up: 6 });
  slam(S, C.dh, 1.1 * K, { pal, glow: G ? 1.4 : 0 });
  // the plowed ground buckles up in a fan behind the target
  const fwd = Math.atan2(C.dir.z, C.dir.x), ca = camAngle(S, C.dh), fan = G ? 7 : 5, zd = Math.sqrt(sizeOf(D));
  for (let i = 0; i < fan; i++) {
    const a = fwd + (i / (fan - 1) - 0.5) * 3.2, near = 1 - seg(angDiff(a, ca), 0.5, 1.4), out = V(Math.cos(a), 0, Math.sin(a));
    const z = (0.62 + 0.2 * (1 - Math.abs(i / (fan - 1) - 0.5) * 2)) * K * zd * lerp(1, 0.6, near);
    erupt(S, 'shelf', around(C.dh, a, radOf(D) + 1.0 * K, 0.9 * z * lerp(1, 0.3, near)), { s: V(z, z * 1.4, z), h: 2.8, delay: Math.abs(i - (fan - 1) / 2) * 0.03, hold: 0.45, sink: 0.35, quat: heave(out.negate(), 0.95, rand(-0.2, 0.2)), col: pick(SOIL), glow: G ? 1 : 0 });
  }
  if (G) {
    spireRing(S, C.dh, radOf(D) + 3, 7, { s: 1.15 * zd, cols: SOIL, glow: 1, hold: 0.45, tilt: 0.45, delay: 0.05 });
    pillar(S, C.dh, 2, 11, { pal, life: 0.8 }); embers(S, C.target(), 40, 8, { r: 1.5 }); glowAt(S, C.dh, 8, { pal, ground: true, glow: 0.8, life: 1 });
  }
  if (landed) chevrons(S, D, false, PAL.down, 5);
  await toss(C, 0.45, G ? 2.2 : 0.9, (t) => C.lunge(1 - t));
  wave.kill();
  await C.back(0.4, 0.6);
}

// ---------- Earthquake ----------
async function earthquake(C) {
  const S = C.S, A = C.A, D = C.D, G = C.surge, pal = G ? EP.magma : EP.earth, zd = Math.sqrt(sizeOf(D)), K = G ? 1.4 : 1, sd = side(C);
  setGlow('slab', pal[1], 0xc4a27c); setGlow('rock0', pal[1]);
  S.setDim(G ? 0.7 : 0.3); surgeOn(C, pal);
  const hop = (G ? 3 : 1.8) * (A.h > 3 ? 0.6 : 1);
  shotA(C, { lift: hop, pad: 0.8, pitch: -0.04, fov: 46 });
  C.play('charge', 0.3);
  await C.windup(0.16, 0.2);
  puff(S, C.home, 8, { sp: 5 });
  const p0 = C.o.position.clone();
  await C.tw(0.32, (k) => { C.o.position.lerpVectors(p0, C.home, k); C.o.position.y = hop * k; C.lunge(-0.8); }, ease.out);
  await C.tw(0.1, (k) => { C.o.position.y = hop * (1 - k); C.lunge(1.2); }, ease.in);
  C.o.position.copy(C.home);
  snd('rock'); snd('bighit'); S.shake(1.1);
  const R = radOf(D) + 1.2 * K;
  // raised view so the fractures read
  dolly(C, [...body(A, 1.2), C.at(-radOf(A) - 1.5, 1.5, 0), ...hull(C.dh, R + 1.8 * K * (G ? 1.3 : 1), 0, D.h + 2 * K * (G ? 1.5 : 1))], { yaw: 0.7, pitch: 0.48, fov: 46, fill: 0.95 }, { yaw: 1.0, pitch: 0.34, fov: 46, fill: 0.98 }, 2);
  S.post({ shock: 0.8, ab: 0.4, blur: 0.4, at: C.home });
  slam(S, C.home, 1.4 * K, { pal, crater: false }); crater(S, C.home, 3 * K, { pal, glow: G ? 1.5 : 0 });
  for (let i = 0; i < 3; i++) S.after(i * 0.16, () => { groundRing(S, C.home, (8 + i * 5) * K, { pal, life: 0.8, w: 0.08, glow: 0.3, op: 0.45 }); });
  S.grassWave(C.home, 18, 1.2);

  const run = 0.5, gl = G ? 1.2 : 0, L = C.dist + 4 * K;
  fissure(S, C.at(0.3), C.at(L), 2.6 * K, { pal, glow: gl, width: 1.25, grow: run * (L / C.dist) * 1.15, hold: 1.4, life: 4.2 });
  for (const s of [-1, 1]) {
    S.after(0.15, () => fissure(S, C.at(C.dist * 0.35), C.at(C.dist * 0.9).addScaledVector(sd, s * 5.5 * K), 1.1 * K, { pal, glow: gl, grow: 0.4, hold: 1.2 }));
    if (G) S.after(0.28, () => fissure(S, C.at(C.dist * 0.65), C.at(C.dist + 3).addScaledVector(sd, s * 8), 1.2, { pal, glow: gl, grow: 0.4, hold: 1.2 }));
  }
  // fault shelves heave up on both lips of the chasm
  const fA = Math.min(radOf(A), 2) + 1.3, fB = Math.max(C.dist - R - 0.2, fA + 1.5), m = clamp(Math.round((fB - fA) / (1.7 * K)), 2, 5), segL = (fB - fA) / m;
  for (let i = 0; i < m; i++) {
    const u = (i + 0.5) / m, f = lerp(fA, fB, u);
    for (const s of [-1, 1]) {
      const nearS = sd.x * s > 0 ? 0.6 : 1, z = (segL / 2.1) * rand(0.95, 1.1), inward = sd.clone().multiplyScalar(-s);
      const q = C.at(f + s * segL * 0.15).addScaledVector(sd, s * (0.75 * K + z * 0.75)).setY(rand(0.55, 0.85) * K * nearS);
      erupt(S, 'shelf', q, { s: V(z, z * 1.2, z * 1.15), h: 2.6, delay: (f / C.dist) * run, hold: 1.35 - u * 0.45, sink: 0.45, quat: heave(inward, rand(0.38, 0.55) * (0.6 + 0.4 * nearS), rand(-0.15, 0.15)), col: pick(SOIL), glow: G ? 1 : 0, quake: 1 });
    }
    S.after(u * run, () => { const q = C.at(f, 0, 0.3); debris(S, q, 4, 3, { s: 0.12 * K, cols: SOIL, up: 7 }); cloud(S, q, 1.5, { s: 0.6 * K, up: 1.5, a: 0.4 }); if (G) embers(S, q, 6, 4); });
  }
  // seismic ripple: plates pop outward in a travelling wave
  const ripple = (c, r0, r1, n, d0) => { for (let i = 0, N = cnt(n); i < N; i++) { const u = i / N, a = i * 2.4, r = lerp(r0, r1, u), z = rand(0.45, 0.65) * K; erupt(S, 'slab', around(c, a, r, 0.22 * K), { s: V(z, z * 0.8, z), h: 2, delay: d0 + u * 0.4, rise: 0.1, hold: 0.1, sink: 0.25, quat: lean(V(Math.cos(a), 0, Math.sin(a)), 0.4), col: pick(SOIL), glow: G ? 0.8 : 0 }); } };
  ripple(C.home, radOf(A) + 1.5, 5 * K, 6, 0);
  await C.tw(run, (k, t) => { S.shake(0.5); C.lunge(1 - t); }, ease.lin);

  const p = C.target(), landed = C.hit();
  snd('bighit'); S.shake(1.4); S.post({ shock: 1, ab: 0.7, blur: 0.5, flash: G ? 0.3 : 0.08, col: pal[2], at: p }); surgeHit(C, pal, p);
  if (G) S.setDim(0.55, 2);
  const ca = camAngle(S, C.dh);
  crater(S, C.dh, R * 2.3, { pal, glow: gl * 1.2, hold: 1, life: 4.2 });
  slam(S, C.dh, 1.8 * K, { pal, crater: false });
  ripple(C.dh, R + 2, R + 5.5 * K, 10, 0.05);
  // the ground under the target bursts into a crown of great tilted shelves
  const N = 7;
  for (let i = 0; i < N; i++) {
    const a = ca + ((i + 0.5) / N) * TAU, near = 1 - seg(angDiff(a, ca), 0.6, 1.6), z = ((TAU * R) / N / 2.2) * rand(0.95, 1.15);
    erupt(S, 'shelf', around(C.dh, a, R + 0.2, lerp(1.0, 0.1, near) * K), { s: V(z, z * 1.5, z * 1.2), h: 2.8, delay: i * 0.015, hold: 0.85, sink: 0.45, quat: heave(V(-Math.cos(a), 0, -Math.sin(a)), lerp(0.7, 0.3, near), rand(-0.15, 0.15)), col: pick(SOIL), glow: G ? 1.1 : 0, quake: 1.5 });
  }
  spireRing(S, C.dh, R + 1.5 * K, G ? 9 : 6, { s: (G ? 1.3 : 1.1) * zd, cols: SOIL, glow: G ? 0.9 : 0, hold: 0.8, delay: 0.06, tilt: 0.35 });
  debris(S, C.dh.clone().setY(0.5), 10 * K, 7 * K, { s: 0.22 * K, up: 11, cols: SOIL, r: R * 0.7, kind: 'rock', life: 1.3 });
  star(S, p, 1.7 * zd, { pal, life: 0.22, glow: 0.6 });
  if (G) {
    glowAt(S, C.dh, 8, { pal, ground: true, glow: 0.7, life: 1.6 }); glowAt(S, C.at(C.dist / 2), 7, { pal, ground: true, glow: 0.5, life: 1.4 });
    pillar(S, C.dh, R * 0.8, 14, { pal, life: 1.1, glow: 1.3 });
    for (let i = 0; i < 5; i++) { const q = C.at(lerp(2, C.dist, i / 4)); S.after(i * 0.07, () => { pillar(S, q, 0.7, 6, { pal, life: 0.7, glow: 1.2 }); embers(S, q.setY(0.5), 14, 6); }); }
    sparks(S, p, 50, 20, { pal, up: 6, l: 1.6, s: 0.07 });
  }
  S.emit(0.8, 12, () => cloud(S, around(C.dh, ca + Math.PI + rand(-1.6, 1.6), R + rand(0, 2), 0.5), 1.4, { s: 1 * K, up: 2, life: 1, a: 0.4 }));
  const r0 = C.drot0.z;
  await C.tw(0.85, (k, t) => {
    S.shake(0.7 * (1 - t * 0.6));
    if (landed) { D.c.obj.position.y = Math.max(0, Math.sin(Math.PI * seg(t, 0, 0.6))) * (G ? 3 : 1.8) + Math.abs(Math.sin(seg(t, 0.6, 1) * Math.PI * 2)) * 0.3; D.c.obj.rotation.z = r0 + Math.sin(t * 40) * 0.08 * (1 - t); D.c.wobble = 1; }
  }, ease.lin);
  D.c.obj.rotation.z = r0; D.c.obj.position.y = 0;
  S.setDim(0, 3);
  await C.wait(0.2);
}

export const GROUND = { mudslap, bulldoze, earthquake };
