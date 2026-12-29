import * as THREE from 'three';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL } from '../../stage.js';
import { snd, ring, groundRing, star, glowAt, sparks, gather, chevrons, streak, pillar, embers } from '../../kit.js';
import { vortex } from '../../water.js';
import { solid, setGlow, EP, SOIL } from './core.js';
import { crater, fissure, furrow, splat, mudCrown } from './cards.js';
import { sizeOf, radOf, side, around, camAngle, angDiff, lean, bez, frame, twoShot, surgeOn, surgeHit, hitPost, stomp, puff, cloud, debris, grit, slam, erupt, spireRing, pick } from './common.js';

const MUD = [0x9a5a36, 0x8a4e32, 0xa8683e];
const Z = V(0, 0, 1);

function globs(S, p, n, sp, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) {
    const v = rdir(sp * rand(0.4, 1)); if (o.dir) v.multiplyScalar(0.7).addScaledVector(o.dir, sp * rand(0.4, 1)); v.y = Math.abs(v.y) * 0.6 + (o.up ?? 4) * rand(0.5, 1.2);
    const s = (o.s || 0.08) * rand(0.6, 1.5), mark = o.mark && i % 3 === 0;
    solid(S, 'mudLo', { pos: p.clone().add(rdir(o.r || 0.1)), vel: v, s, col: pick(MUD), g: 18, spin: 0, life: 1.2, glow: o.glow || 0,
      fn: (it) => { const L = it.vel.length(); if (L > 0.1) { it.quat.setFromUnitVectors(Z, it.vel.clone().divideScalar(L)); it.scale.set(s, s, s * (1 + Math.min(1.2, L * 0.08))); } },
      land: (it) => { it.kill(); if (mark) splat(S, it.pos, s * 4, { life: 2.5 }); } });
  }
}
// A stretched glob flying along an arc with a tail of droplets.
function lob(S, a, c, b, r, fly, o = {}) {
  const prev = a.clone(), d = V(); let acc = 0;
  return solid(S, 'mud', { pos: a, s: r, col: pick(MUD), delay: o.delay || 0, life: fly, glow: o.glow || 0, fn: (it, k, dt) => {
    bez(a, c, b, k, it.pos); bez(a, c, b, Math.min(1, k + 0.02), d).sub(bez(a, c, b, Math.max(0, k - 0.02), prev)).normalize();
    it.quat.setFromUnitVectors(Z, d); const g = r * (0.5 + 0.5 * seg(k, 0, 0.2)), st = 1.5 + Math.sin(k * 20) * 0.15;
    it.scale.set(g * 0.85, g * 0.85, g * st);
    acc += dt * (o.rate || 40); while (acc > 1) { acc--; solid(S, 'mudLo', { pos: it.pos.clone().add(rdir(r * 0.5)), vel: d.clone().multiplyScalar(rand(2, 6)).add(rdir(1.5)), s: r * rand(0.2, 0.4), col: pick(MUD), g: 10, spin: 0, life: 0.35 }); }
  }, end: () => o.land?.(b) });
}
function mudGeyser(S, p, r, h, dur) {
  const n = 16;
  for (let i = 0; i < n; i++) {
    const u = i / n, ph = rand(0, 6);
    solid(S, 'mud', { col: pick(MUD), life: dur, glow: 0.5, fn: (it, k) => {
      const top = ease.out(seg(k, 0, 0.25)) * (1 - ease.in(seg(k, 0.55, 1)));
      const y = ((u + it.t * 1.6) % 1) * h;
      const vis = y <= top * h + 0.01 ? 1 : 0; it.vis = !!vis;
      it.pos.set(p.x + Math.sin(y + ph) * r * 0.25, y, p.z + Math.cos(y * 1.3 + ph) * r * 0.25);
      const s = r * (1.15 - (y / h) * 0.45) * (1 - seg(k, 0.6, 1) * 0.6); it.scale.set(s, s * 1.5, s); it.quat.setFromAxisAngle(UP, ph + it.t * 5);
    } });
  }
  mudCrown(S, p, r * 3, r * 2, { life: dur });
  S.after(dur * 0.2, () => { globs(S, V(p.x, h * 0.85, p.z), 30, 8, { s: 0.16, up: 5, mark: true, r: r }); mudCrown(S, V(p.x, h * 0.8, p.z), r * 2.6, r * 1.8, { dir: V(0, -1, 0), life: 0.7 }); });
  S.emit(dur * 0.6, 40, () => globs(S, V(p.x, rand(1, h), p.z), 1.4, 6, { s: 0.12, r }));
}

// ---------- Mud-Slap ----------
async function mudslap(C) {
  const S = C.S, A = C.A, D = C.D, G = C.surge, pal = G ? EP.geo : EP.mud, za = sizeOf(A), zd = sizeOf(D), sd = side(C);
  setGlow('mud', 0xffa040); surgeOn(C, pal);
  const src = C.at(radOf(A) * 0.8 + 0.5, 0, 0.15), face = C.front(0.7).setY(D.cy + D.h * 0.15);
  if (G) {
    frame(C, C.at(1, 0, A.h + 1), A.h + 7, { ang: 0.9, from: 1, fov: 48 });
    C.play('charge', 0.6); snd('water');
    const R = 1.5, c = C.at(1.2, 0, A.h + 2.2), ball = solid(S, 'mud', { pos: c, s: 0.01, col: MUD[0], life: 3, glow: 0.6 });
    for (let i = 0; i < 10; i++) { const g = around(C.home, (i / 10) * TAU, radOf(A) + 2, 0.1); lob(S, g, g.clone().lerp(c, 0.3).setY(c.y + 1), c, 0.35, 0.35, { delay: i * 0.025, rate: 10 }); }
    mudCrown(S, C.home, 3, 1.4); splat(S, C.home, 3.5);
    await C.tw(0.6, (k, t) => { ball.scale.setScalar(0.05 + R * k); ball.quat.setFromAxisAngle(UP, t * 5); C.lunge(-k); }, ease.out);
    ball.kill(); C.play('attack', 0.6); C.lunge(1.2); snd('whoosh');
    twoShot(C, { top: c.y + 3, bias: 0.55 });
    const to = C.target(), fly = 0.5;
    lob(S, c, c.clone().lerp(to, 0.5).add(V(0, 4, 0)), to, R, fly, { rate: 70, glow: 0.6 });
    for (let i = 0; i < 6; i++) lob(S, c, c.clone().lerp(to, 0.5).addScaledVector(sd, (i % 2 ? 1 : -1) * rand(3, 6)).add(V(0, rand(2, 6), 0)), to.clone().add(rdir(1)), 0.45, fly, { delay: 0.05 + i * 0.03, rate: 12, land: (p) => globs(S, p, 6, 7, { s: 0.12 }) });
    await C.wait(fly);
    C.hit(); snd('bighit'); surgeHit(C, pal, to);
    globs(S, to, 40, 11, { s: 0.17, up: 6, mark: true, r: 1 });
    mudCrown(S, to, 3, 2.5, { dir: C.dir.clone().negate() });
    splat(S, C.dh, 5.5, { life: 4.5 }); splat(S, to, 2.2 * zd, { face: true, life: 0.5 });
    ring(S, to, 5, { pal, face: 'cam', life: 0.45 });
    mudGeyser(S, C.dh, 1.1, 8, 1.1);
    await C.tw(0.8, (k, t) => { D.c.obj.position.y = Math.sin(Math.PI * t) * 1.8; C.lunge(1 - t); }, ease.lin);
    return;
  }
  twoShot(C, { top: C.big + 1.8, bias: 0.5, ang: 1.15 });
  C.play('attack', 0.7, A, { windup: true });
  await C.windup(0.24, 0.4);
  snd('water'); C.lunge(1.2);
  mudCrown(S, src.clone().setY(0), 1.3 * za, 1.0 * za, { life: 0.55 });
  globs(S, src.clone().setY(0.3), 10, 5, { dir: C.dir, s: 0.08 });
  splat(S, src, 1.3 * za);
  const n = 5, fly = 0.36, gap = 0.05, r = 0.3 * Math.sqrt(za * zd);
  for (let i = 0; i < n; i++) {
    const o = [0, -1, 1, -0.5, 0.5][i], b = face.clone().addScaledVector(sd, o * 0.5 * zd).add(V(0, i ? rand(-0.3, 0.3) * zd : 0, 0));
    const c = src.clone().lerp(b, 0.45).addScaledVector(sd, o * 1.6).add(V(0, 2.6 + Math.abs(o) * 0.8 + (i > 2 ? 1 : 0), 0));
    lob(S, src.clone().setY(0.4), c, b, r * (i ? 0.75 : 1.25), fly, { delay: i * gap, rate: i ? 25 : 45, land: (p) => {
      globs(S, p, i ? 5 : 14, 6, { s: 0.08 * zd, mark: !i });
      if (i === 0) {
        C.hit(); snd('hit'); hitPost(C, p, 0.7);
        mudCrown(S, p, 1.3 * zd, 1.0 * zd, { dir: C.dir.clone().negate(), life: 0.45 });
        splat(S, p, 1.25 * zd, { face: true, life: 0.55 });
        splat(S, C.dh, 2.3 * zd); mudCrown(S, C.dh, 1.5 * zd, 0.7 * zd, { life: 0.6 });
        ring(S, p, 2 * zd, { pal, face: 'cam', life: 0.3, glow: 0.2 });
      } else { D.c.wobble = 0.9; if (i < 3) splat(S, p, 0.7 * zd, { face: true, life: 0.45 }); }
    } });
  }
  C.recoil(-0.5, 0.4);
  await C.wait(fly + gap * n);
  // drips sliding off the target
  S.emit(1.0, 10, () => { const q = around(D.c.obj.position, rand(0, TAU), radOf(D) * 0.7, D.h * rand(0.4, 0.85)); solid(S, 'mudLo', { pos: q, vel: V(0, -0.5, 0), g: 9, s: 0.06, col: pick(MUD), spin: 0, life: 0.8, land: (it) => it.kill() }); });
  await C.wait(0.3); await C.back(0.2);
}

// ---------- Bulldoze ----------
// A heaving ridge of earth plates that travels ahead of the charger.
async function bulldoze(C) {
  const S = C.S, A = C.A, D = C.D, G = C.surge, pal = G ? EP.magma : EP.earth, za = sizeOf(A), K = G ? 1.6 : 1, sd = side(C);
  setGlow('slab', pal[1], 0xc8a070); setGlow('rock0', pal[1]); surgeOn(C, pal);
  const W = (Math.max(1.3, radOf(A) + 0.5)) * (G ? 1.8 : 1), H = (0.9 + za * 0.4) * (G ? 2.2 : 1);
  twoShot(C, { top: C.big + H, bias: 0.5, ang: 1.0, h: 0.45 });
  C.play('charge', 0.35); snd('rock');
  S.emit(0.3, 20, () => puff(S, C.o.position, 1.5, { dir: C.dir.clone().negate(), sp: 4, s: 0.5 }));
  await C.windup(G ? 0.45 : 0.32, 0.8, (k, t) => { S.shake(0.12); C.o.position.x += Math.sin(t * 50) * 0.03; });
  C.play('attack', 0.8); A.c.move = 1; snd('whoosh');
  const stop = C.meleeSpot(0.6, 0.3), run = G ? 0.6 : 0.5, lead = radOf(A) * 0.8 + 0.6 * K;
  const f0 = -0.8 + lead, f1 = stop.clone().sub(C.home).dot(C.dir) + lead;
  const st = { f: f0, h: 0 };
  const trench = furrow(S, C.at(0), C.at(f1 + 1), W * 0.8, { life: 3.5, pal, glow: G ? 1 : 0 }); trench.manual = true;
  const n = G ? 11 : 7, plates = [];
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, prof = 1 - x * x * 0.65, s = (W / n) * 2.6 * rand(0.9, 1.15), ph = rand(0, 6), back = x * x * 0.9 * K;
    const out = C.dir.clone().addScaledVector(sd, x * 0.8).normalize();
    plates.push(solid(S, 'slab', { s: V(s, s * 1.6, s), col: pick(SOIL), ao: 1, glow: G ? 1 : 0, life: run + 0.05, fn: (it) => {
      const roll = Math.sin(it.t * 22 + ph);
      it.pos.copy(C.at(st.f - back + roll * 0.1)).addScaledVector(sd, x * W); it.pos.y = (H * prof + roll * 0.12) * st.h - 0.1 - (1 - st.h) * 0.5;
      it.quat.copy(lean(out, 0.75 + roll * 0.15, ph));
    } }));
  }
  // churning clods on the crest
  for (let i = 0; i < n; i++) {
    const x = rand(-0.8, 0.8), ph = rand(0, 6), r = rand(0.2, 0.35) * K * Math.sqrt(za), ax = sd.clone();
    solid(S, 'rock', { s: r, col: pick(SOIL), life: run + 0.05, glow: G ? 0.8 : 0, fn: (it) => { const a = it.t * 14 + ph; it.pos.copy(C.at(st.f - x * x * 0.9 * K + Math.cos(a) * 0.5 * K)).addScaledVector(sd, x * W); it.pos.y = Math.max(0, (H * (1 - x * x * 0.65) * 0.8 + Math.sin(a) * 0.4 * K) * st.h); it.quat.setFromAxisAngle(ax, -a); } });
  }
  // plates left heaved up along both edges of the trench
  const steps = 6;
  for (let i = 0; i < steps; i++) for (const s of [-1, 1]) {
    const u = (i + 0.5) / steps, q = C.at(lerp(f0, f1, u)).addScaledVector(sd, s * W * 0.95), z = 0.45 * K * rand(0.8, 1.2);
    erupt(S, 'slab', q.setY(0.25 * K), { s: V(z, z, z), h: 1.6, delay: run * Math.sqrt(u) * 0.95, hold: 0.7, sink: 0.4, quat: lean(sd.clone().multiplyScalar(s), 0.6), col: pick(SOIL), glow: G ? 0.8 : 0 });
  }
  S.emit(run, 45 * K, () => { const x = rand(-1, 1), q = C.at(st.f + 0.3).addScaledVector(sd, x * W); q.y = H * 0.6 * st.h; debris(S, q, 1.4, 4, { dir: C.dir, s: 0.12 * K, cols: SOIL, up: 5 * K, life: 0.8 }); });
  S.emit(run, 22, () => { const s = rand() < 0.5 ? -1 : 1; cloud(S, C.at(st.f - 0.5).addScaledVector(sd, s * W).setY(0.4), 1.4, { s: 0.6 * K, v: sd.clone().multiplyScalar(s * 3), life: 0.8 }); });
  if (G) for (let i = 0; i < 4; i++) { const o = sd.clone().multiplyScalar((i - 1.5) * W * 0.6).setY(H * rand(0.6, 1.3)); streak(S, C.at(0).add(o), C.at(f1).add(o), { pal, r: 0.25, life: run * 1.5, len: 0.5, ease: (t) => t * 0.5 + t * t * 0.5 }); }
  await C.moveTo(stop, run, { e: (t) => t * 0.5 + t * t * 0.5, l1: 1.4, fn: (k, t) => { st.f = lerp(f0, f1, k); st.h = ease.out(seg(t, 0, 0.3)); trench.rev = clamp(st.f / (f1 + 1), 0, 1); S.shake(0.25 * K); } });
  trench.rev = 1.02; A.c.move = 0;
  if (!G) frame(C, C.target().addScaledVector(C.dir, -0.6), 4 + C.big * 1.8, { ang: 1.1, h: 0.4 });
  const p = C.front(0.5), landed = C.hit();
  snd('bighit'); hitPost(C, p, 1.3); S.shake(0.8); surgeHit(C, pal, p);
  star(S, p, 1.4 * K * sizeOf(D), { pal, life: 0.22, glow: 0.7 });
  ring(S, p, 2.6 * K, { pal, face: 'cam', life: 0.35, w: 0.22 });
  // the ridge bursts forward and up
  for (const pl of plates) { const v = C.dir.clone().multiplyScalar(rand(3, 8) * K).addScaledVector(sd, rand(-4, 4)).setY(rand(7, 11) * Math.sqrt(K)); solid(S, 'slab', { pos: pl.pos, vel: v, s: pl.scale.x * 0.6, col: pick(SOIL), life: 1, glow: G ? 0.8 : 0 }); pl.kill(); }
  slam(S, C.dh, 1.3 * K, { pal, glow: G ? 1.4 : 0.5 });
  spireRing(S, C.dh, radOf(D) + 0.8 * K, G ? 9 : 5, { s: (G ? 1.1 : 0.55) * Math.sqrt(sizeOf(D)), cols: SOIL, glow: G ? 1 : 0, hold: 0.45, tilt: 0.5 });
  if (G) { pillar(S, C.dh, 2, 10, { pal, life: 0.8 }); embers(S, C.target(), 40, 8, { r: 1.5 }); }
  if (landed) chevrons(S, D, false, PAL.down, 5);
  await C.tw(0.45, (k, t) => { if (landed) D.c.obj.position.y = Math.sin(Math.PI * t) * (G ? 2.2 : 0.9); C.lunge(1 - t); }, ease.lin);
  await C.back(0.4, 0.6);
}

// ---------- Earthquake ----------
async function earthquake(C) {
  const S = C.S, A = C.A, D = C.D, G = C.surge, pal = G ? EP.magma : EP.earth, zd = sizeOf(D), K = G ? 1.5 : 1, sd = side(C);
  setGlow('slab', pal[1], 0xc8a070); setGlow('rock0', pal[1]);
  S.setDim(G ? 0.7 : 0.35); surgeOn(C, pal);
  const hop = (G ? 3.2 : 2) * (A.h > 3 ? 0.6 : 1);
  frame(C, C.at(0.5, 0, A.cy + hop * 0.5), A.h * 1.8 + hop + 3, { ang: 0.9, from: 1, h: -0.1, fov: 46 });
  C.play('charge', 0.3);
  await C.windup(0.18, 0.2);
  puff(S, C.home, 8, { sp: 5 });
  await C.tw(0.32, (k) => { C.o.position.lerpVectors(C.o.position, C.home, k); C.o.position.y = hop * k; C.lunge(-0.8); }, ease.out);
  await C.tw(0.1, (k) => { C.o.position.y = hop * (1 - k); C.lunge(1.2); }, ease.in);
  snd('rock'); snd('bighit'); S.shake(1.1);
  // raised view so the fractures read
  const look = C.at(C.dist * 0.58, 0, 1.2 * K);
  frame(C, look, (C.dist * 0.95 + C.big * 1.2) * (G ? 1.2 : 1), { ang: 0.85, h: 1.25, fov: 48, orbit: 0.25, push: 0.1, k: 1.5 });
  S.post({ shock: 0.8, ab: 0.4, blur: 0.4, at: C.home });
  slam(S, C.home, 1.6 * K, { pal, glow: G ? 1.6 : 0.8 });
  for (let i = 0; i < 3; i++) S.after(i * 0.14, () => groundRing(S, C.home, (8 + i * 4) * K, { pal, life: 0.8, w: 0.12, glow: 0.5 }));
  S.grassWave(C.home, 18, 1.2);

  const run = 0.5, gl = G ? 1.5 : 0.7;
  const end = C.at(C.dist + 4 * K);
  fissure(S, C.at(0.5), end, 1.5 * K, { pal, glow: gl, grow: run * 1.35, hold: 1.4, life: 4 });
  for (const s of [-1, 1]) {
    S.after(0.12, () => fissure(S, C.at(C.dist * 0.3), C.at(C.dist * 0.85).addScaledVector(sd, s * 5 * K), 0.9 * K, { pal, glow: gl, grow: 0.4, hold: 1.2 }));
    if (G) S.after(0.25, () => fissure(S, C.at(C.dist * 0.6), C.at(C.dist + 3).addScaledVector(sd, s * 8), 1.1, { pal, glow: gl, grow: 0.4, hold: 1.2 }));
  }
  // fault lips heave up along the crack
  const m = 8;
  for (let i = 0; i < m; i++) {
    const u = (i + 0.5) / m, f = lerp(1.5, C.dist - radOf(D) - 0.5, u);
    for (const s of [-1, 1]) {
      const z = rand(0.55, 0.8) * K, q = C.at(f + rand(-0.2, 0.2)).addScaledVector(sd, s * (0.9 + z * 0.5) * K).setY(rand(0.3, 0.6) * K);
      erupt(S, 'slab', q, { s: V(z, z * 1.3, z), h: 1.8, delay: (f / (C.dist + 4 * K)) * run * 1.35, hold: 1.3 - u * 0.4, sink: 0.45, quat: lean(sd.clone().multiplyScalar(s), rand(0.35, 0.6)), col: pick(SOIL), glow: G ? 1 : 0.15, quake: 1 });
    }
    S.after(u * run, () => { const q = C.at(f, 0, 0.3); debris(S, q, 3, 3, { s: 0.13 * K, cols: SOIL, up: 7 }); cloud(S, q, 1.5, { s: 0.7 * K, up: 1.5 }); if (G) embers(S, q, 6, 4); });
  }
  // seismic ripples: rings of plates popping outward
  const ripple = (c, r0, r1, n, d0) => { for (let i = 0, N = cnt(n); i < N; i++) { const u = i / N, a = i * 2.4, r = lerp(r0, r1, u), z = rand(0.35, 0.55) * K; erupt(S, 'slab', around(c, a, r, 0.2 * K), { s: z, h: 1.6, delay: d0 + u * 0.35, rise: 0.1, hold: 0.12, sink: 0.25, quat: lean(V(Math.cos(a), 0, Math.sin(a)), 0.5), col: pick(SOIL), glow: G ? 0.8 : 0 }); } };
  ripple(C.home, radOf(A) + 1, 5 * K, 10, 0);
  await C.tw(run, (k, t) => { S.shake(0.5); C.lunge(1 - t); }, ease.lin);

  const p = C.target(), landed = C.hit();
  snd('bighit'); S.shake(1.4); S.post({ shock: 1, ab: 0.7, blur: 0.5, flash: G ? 0.3 : 0.1, col: pal[2], at: p }); surgeHit(C, pal, p);
  if (G) S.setDim(0.5, 2);
  const R = radOf(D) + 1.2 * K, ca = camAngle(S, C.dh);
  crater(S, C.dh, R * 2.4, { pal, glow: gl * 1.2, hold: 1, life: 4 });
  slam(S, C.dh, 1.8 * K, { pal, crater: false });
  ripple(C.dh, R + 1, R + 5 * K, 14, 0.05);
  // the ground under the target splits into tilted shelves
  for (let i = 0; i < 7; i++) {
    const a = ca + ((i + 0.5) / 7) * TAU, near = 1 - seg(angDiff(a, ca), 0.5, 1.4), z = (0.8 + zd * 0.3) * K;
    erupt(S, 'slab', around(C.dh, a, R, lerp(0.9, 0.25, near) * K), { s: V(z, z * 1.8, z), h: 2.2, delay: i * 0.02, hold: 0.85, sink: 0.45, quat: lean(V(Math.cos(a), 0, Math.sin(a)), 0.55), col: pick(SOIL), glow: G ? 1.1 : 0.2, quake: 1.5 });
  }
  spireRing(S, C.dh, R + 0.9 * K, G ? 11 : 7, { s: (G ? 1.5 : 0.95) * Math.sqrt(zd), cols: SOIL, glow: G ? 1.1 : 0.25, hold: 0.8, delay: 0.06, tilt: 0.4 });
  debris(S, C.dh.clone().setY(0.5), 16 * K, 7 * K, { s: 0.22 * K, up: 11, cols: SOIL, r: R * 0.7, kind: 'rock', life: 1.3 });
  star(S, p, 1.8 * zd, { pal, life: 0.25, glow: 0.7 });
  if (G) {
    glowAt(S, C.dh, 9, { pal, ground: true, glow: 1, life: 1.6 }); glowAt(S, C.at(C.dist / 2), 8, { pal, ground: true, glow: 0.7, life: 1.4 });
    pillar(S, C.dh, R * 0.8, 13, { pal, life: 1.1, glow: 1.3 });
    for (let i = 0; i < 5; i++) { const q = C.at(lerp(2, C.dist, i / 4)); S.after(i * 0.07, () => { pillar(S, q, 0.7, 6, { pal, life: 0.7, glow: 1.2 }); embers(S, q.setY(0.5), 14, 6); }); }
    sparks(S, p, 50, 20, { pal, up: 6, l: 1.6, s: 0.07 });
  }
  S.emit(0.8, 16, () => cloud(S, around(C.dh, rand(0, TAU), R + rand(0, 2), 0.5), 1.4, { s: 1 * K, up: 2, life: 1, a: 0.45 }));
  const r0 = C.drot0.z;
  await C.tw(0.85, (k, t) => {
    S.shake(0.7 * (1 - t * 0.6));
    if (landed) { D.c.obj.position.y = Math.max(0, Math.sin(Math.PI * seg(t, 0, 0.6)) * (G ? 3 : 1.8)) + Math.abs(Math.sin(seg(t, 0.6, 1) * Math.PI * 2)) * 0.3; D.c.obj.rotation.z = r0 + Math.sin(t * 40) * 0.08 * (1 - t); D.c.wobble = 1; }
  }, ease.lin);
  D.c.obj.rotation.z = r0; D.c.obj.position.y = 0;
  S.setDim(0, 3);
  await C.wait(0.2);
}

export const GROUND = { mudslap, bulldoze, earthquake };
