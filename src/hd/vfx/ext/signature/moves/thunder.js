// Thunder: a supercell swallows the sky and lightning crawls through it. The attacker calls it down,
// strikes walk in across the field, and one godlike bolt leaves an electrified crater.
import * as THREE from 'three';
import { sparks, gather, glowAt, smoke, dust, flare } from '../../../kit.js';
import { glow, glintLine } from '../../mind/cards.js';
import { bolt, arcPath, loop, crackle } from '../../earth/bolt.js';
import { voltWeb } from '../../earth/cards.js';
import { plasma } from '../../earth/shapes.js';
import { solid } from '../../earth/core.js';
import { debris, zaps, levitate, around, camAngle } from '../../earth/common.js';
import { stormSky, supercell, cellUnder, thunderbolt, crater, shade, warmThunder } from '../thunder-fx.js';
import { depthBehind } from '../mats.js';
import * as K from '../common.js';

const { V, lerp, clamp, TAU, seg, rdir, ease, rand, SH, lod, rich, cine, sound, hold, later, during } = K;
const VOLT = [0xe86a00, 0xffc400, 0xfff060, 0xffffff];
const STORM = [0x070918, 0x232a54, 0x7080c0, 0xffd860];
const CLOUD = [0x0c0e22, 0x30365e, 0x6c78ac, 0xffc830];
const VOLT_G = [0x6a10e0, 0xc040ff, 0xff90f0, 0xffffff];
const CYAN = [0x1040d0, 0x20b0ff, 0x90f0ff, 0xffffff];
const STORM_G = [0x0c0618, 0x2e1a50, 0x8060b8, 0xd070ff];
const CLOUD_G = [0x120a22, 0x3a2a5c, 0x7c6aac, 0xc860ff];

export function warm(S) {
  warmThunder(S);
  bolt(S, V(), V(0, 1, 0)); voltWeb(S, V(), 1); plasma(S, 1, VOLT, () => {}); solid(S, 'chip');
}

// ---------- sound ----------
const zap = (v, at, n, vol = 0.08, span = 0.3) => { for (let i = 0; i < n; i++) v.tone(rand(600, 2600), 0.04, { type: 'square', to: rand(100, 500), vol, at: at + rand(0, span), lp: 5000 }); };
K.defineSound('sig-thunder-charge', (v) => {
  v.noise(1.3, { lp: 160, fto: 420, vol: 0.9, att: 0.5, hold: 0.9, am: 7 });
  v.tone(45, 1.2, { type: 'sawtooth', to: 90, vol: 0.18, att: 0.7, lp: 300, drive: true });
  v.tone(110, 1.05, { type: 'sawtooth', to: 880, vol: 0.08, att: 0.9, lp: 2500, am: 50 });
  v.noise(1.0, { hp: 4000, vol: 0.1, att: 0.8, am: 60 });
  zap(v, 0.2, 14, 0.05, 0.8);
});
K.defineSound('sig-thunder-call', (v) => {
  v.tone(200, 0.3, { type: 'sawtooth', to: 3000, vol: 0.14, drive: true });
  v.noise(0.35, { bp: 800, fto: 7000, q: 1.5, vol: 0.5 });
  zap(v, 0, 8, 0.08, 0.2);
});
K.defineSound('sig-thunder-strike', (v) => {
  v.noise(0.08, { hp: 2000, vol: 0.6 });
  v.boom(0.55, 0.01, 0.7);
  v.tone(1800, 0.18, { type: 'sawtooth', to: 80, vol: 0.12, drive: true });
  zap(v, 0.02, 5, 0.06, 0.15);
});
K.defineSound('sig-thunder-inhale', (v) => { v.rise(0.25, 120, { up: 8, vol: 0.1 }); });
K.defineSound('sig-thunder-god', (v) => {
  v.noise(0.12, { hp: 1200, vol: 0.9 });
  v.noise(0.1, { hp: 2500, vol: 0.6, at: 0.09 });
  v.boom(1.1, 0, 2.0);
  v.noise(2.2, { lp: 900, fto: 70, vol: 0.9, att: 0.05, hold: 0.6, am: 9 });
  v.tone(70, 0.9, { type: 'sawtooth', to: 50, vol: 0.3, hold: 0.7, lp: 900, am: 60, drive: true });
  v.tone(2400, 0.5, { type: 'sawtooth', to: 60, vol: 0.12, drive: true });
  zap(v, 0.1, 18, 0.06, 0.8);
});
K.defineSound('sig-thunder-clap', (v) => {
  v.noise(0.15, { hp: 1500, vol: 0.8 });
  v.boom(1, 0.02, 1.8);
  for (let i = 0; i < 4; i++) v.noise(0.8, { lp: 500 - i * 80, vol: 0.6 - i * 0.1, at: 0.15 + i * 0.22, att: 0.05 });
  zap(v, 0.3, 10, 0.04, 0.9);
});

export default async function thunder(C) {
  const S = C.S, A = C.A, D = C.D, G = C.G, M = C.M;
  const pal = G ? [0xd85a00, 0xffb800, 0xfff070, 0xffffff] : VOLT, acc = G ? VOLT_G : VOLT;
  const ch = 0.95, call = 0.22, walk = G ? 0.72 : 0.62, br = 0.24, dur = G ? 0.85 : 0.75, tail = 0.85;
  const ra = K.radOf(A), rd = K.radOf(D), topA = K.topOf(A), topD = K.topOf(D);
  const ba = Math.max(ra, K.bodyH(A) * 0.55), bd = Math.max(rd, K.bodyH(D) * 0.55);
  const lift = G ? 1.2 : 0.6;
  const cellR = (S.indoor ? 7 : 10) * (G ? 1.15 : 1);
  const skyY = Math.min(C.roof - cellR * 0.65, Math.max(8, topD + 5) + (G ? 0.8 : 0));
  const cellY = skyY + cellR * 0.32;
  const goal = C.missed ? C.at(C.dist + 1.5, -(rd + 3)) : C.dh.clone();
  const doomed = !(C.missed || C.immune || C.failed);

  // ---- windup: the supercell gathers ----
  K.darken(C, 0.9, 0.6);
  cine(C, { on: 'A', dur: ch + call, pad: 0.6, pts: [C.at(1, -2, skyY + 1.5)], e: ease.io,
    from: { ang: 1.25, pitch: 0.12, fov: 54, zoom: 1.35, lift: -1.8, roll: 0.05 }, to: { ang: 0.85, pitch: -0.18, fov: 60, zoom: 1.0, lift: 0, roll: -0.1 } });
  const sky = stormSky(C, G ? STORM_G : STORM);
  const cell = supercell(C, C.at(C.dist * 0.4, -5, cellY), cellR, { pal: G ? CLOUD_G : CLOUD });
  const dark = shade(S, C.at(C.dist / 2), 22, [0x05060f, pal[1], 0, 0]);
  hold(C, sky, cell, dark);
  sky.st.face(0.15 * C.side);
  const flashSky = (p, k = 1) => { sky.st.flash(p, k); cell.st.flash(p, k); dark.st.lit = Math.max(dark.st.lit, k * 0.5); };
  sound('sig-thunder-charge');

  // crawlers racing through the cloud base
  const under = (an, r) => around(cell.st.at, an, r * cellR, cell.st.at.y + cellUnder(r) * cellR - 0.9);
  const crawl = (k = 1, cp = pal) => {
    const c = cell.st.at, a0 = camAngle(S, c) + rand(-1.6, 1.6), r0 = rand(0.15, 0.4), r1 = rand(0.9, 1.25);
    const p0 = under(a0, r0), p1 = under(a0 + rand(0.7, 1.5) * (rand() < 0.5 ? 1 : -1), r1);
    thunderbolt(S, p0, p1, { w: 0.13 * k * M, life: 0.32, grow: 0.14, forks: 5, pal: cp, taper: true, jag: 1.3, recede: true, order: 9 });
    flashSky(p0.clone().lerp(p1, 0.5), 1.1 * k);
  };
  // crawlers strung across the visible sky behind the attacker
  const skyCrawl = (k, cp) => {
    const cam = S.cam, d = cam.position.distanceTo(C.home) + 8, hh = Math.tan((cam.fov * Math.PI) / 360) * d, hw = hh * (cam.aspect || 1.78);
    const c = K.scr(S, cam.position, 0, 0, -d), sd = rand() < 0.5 ? 1 : -1;
    const p0 = K.scr(S, c, sd * hw * rand(0.5, 0.9), hh * rand(0.55, 0.85)), p1 = K.scr(S, c, -sd * hw * rand(0.1, 0.6), hh * rand(0.3, 0.7));
    p0.y = Math.min(p0.y, C.roof); p1.y = clamp(p1.y, 3, C.roof);
    thunderbolt(S, p0, p1, { w: 0.012 * d * k * M, life: 0.32, grow: 0.14, forks: 6, pal: cp, taper: true, jag: d * 0.08, recede: true, pull: depthBehind(C, 4), order: 8 });
    flashSky(p0.clone().lerp(p1, 0.5), 1.1 * k);
  };
  for (let i = 0, n = G ? 7 : 5; i < n; i++) later(C, 0.2 + (i / n) * (ch - 0.2), () => skyCrawl(0.8 + i * 0.1, G && i % 2 ? acc : pal));
  let raining = true;
  K.onEnd(C, () => (raining = false));
  S.emit(5, 160 * M, () => { if (!raining) return; const q = C.at(rand(-3, C.dist + 6), rand(-8, 5), skyY); S.P.add(SH.spark, q, V(2, -26, 0), { c: 0x8aa0d8, c2: 0x8aa0d8, s: 0.02, s1: 0.02, life: skyY / 26, str: 0.03, I: 0.4, a: 0.5 }); });

  const mid = () => C.mid();
  crackle(S, mid, ba * 1.15, ch + call, { pal, rate: 45 * M, w: 0.05, out: true });
  voltWeb(S, C.home, (ra + 2.5) * M, { pal, life: ch + call + 0.3, glow: 0.9 });
  levitate(S, C.home, ra + 0.4, ch + call, { n: 12, h: 1.4, s: 1.1, glow: 0.6 });
  for (let i = 0; i < lod(6, 3); i++) later(C, 0.15 + i * 0.12, () => { // charge drawn up out of the ground
    const g = around(C.home, rand(0, TAU), ra + rand(1.5, 3), 0.05);
    bolt(S, g, mid, { w: 0.06, life: 0.16, pal, grow: 0.06, ctl: g.clone().lerp(C.home, 0.3).setY(topA), jag: 0.3 });
  });
  const hoops = [];
  if (G) for (let i = 0; i < 3; i++) { // a cage of violet current
    const q = new THREE.Quaternion(), e = new THREE.Euler();
    const L = loop(S, mid, ba * 1.6, { quat: q, life: ch + call, pal: i % 2 ? CYAN : acc, w: 0.06, n: 28, jag: 0.12 });
    hoops.push(L);
    during(C, ch + call, (k, dt, t) => { L.st.r = ba * (2.6 - 1.1 * ease.out(k)) + i * 0.2; q.setFromEuler(e.set(t * (5 + i) + i, t * 4 + i * 2, 0.4 * i)); });
  }
  hold(C, hoops);
  await K.windup(C, ch, pal, { lift, back: 0.3, shake: 0.25, glow: 0.25, fn: (e, t) => {
    dark.st.op = t; sky.st.size = (G ? 1.25 : 1.05) * ease.out(seg(t, 0, 0.8)); sky.st.swirl = 1 + 2 * t; cell.st.grow = 1.15 * ease.out(seg(t, 0, 0.8)); cell.st.eye = 0.3 * t; cell.st.spin = 0.5 + t; cell.st.charge = t; sky.st.rain = t;
    K.flash(A, pal[1], (Math.floor(t * 14) % 2 ? 0.35 : 0.1) * t);
    K.tint(C, 0xc8c8ff, 0.35 * t);
  } });

  // ---- the call ----
  C.play('shoot', call + walk); C.lunge(-1); sound('sig-thunder-call');
  const src = K.headOf(A, C.o.position).add(V(0, -0.2, 0)), up = src.clone().addScaledVector(C.dir, 1.5).setY(skyY);
  K.release(C, src, pal, 0.8);
  thunderbolt(S, src, up, { w: 0.16 * M, life: 0.35, grow: 0.08, forks: 5, pal, jag: 0.9 });
  if (G) thunderbolt(S, src, up.clone().add(V(-3, 0, 0)), { w: 0.12, life: 0.35, grow: 0.1, forks: 4, pal: acc });
  later(C, 0.08, () => { flashSky(up, 1.6); cell.st.all = 0.4; sky.st.all = 0.25; crawl(1.4); crawl(1.4, acc); });
  await C.wait(call);

  // ---- strikes walk in, seen from high above ----
  const eye = goal.clone().setY(skyY - 0.3);
  cine(C, { on: 'both', dur: walk + 0.05, pad: 1.2, topA: lift, pts: [C.at(C.dist * 0.5, -3, 0), C.at(C.dist * 0.5, 3, 0)],
    from: { ang: 0.55, pitch: 0.62, fov: 54, zoom: 0.95, roll: 0.08 }, to: { ang: 0.1, pitch: 0.5, fov: 52, zoom: 1.02, roll: -0.04 } });
  sky.st.face();
  const nW = G ? 6 : 4, c0 = cell.st.at.clone(), c1 = goal.clone().setY(cellY);
  during(C, walk, (k) => { cell.st.at.lerpVectors(c0, c1, ease.io(k)); cell.st.eye = 0.3 + k * 0.5; cell.st.spin = 1.5 + k; });
  const start = Math.min(C.dist * 0.4, ra + 2.5), stop = C.dist - rd - 1.6;
  for (let i = 0; i < nW; i++) later(C, 0.04 + (i / nW) * (walk - 0.08), () => {
    const u = i / (nW - 1), sd = i % 2 ? 1 : -1, k = 0.8 + u * 0.5, cp = G && i % 2 ? acc : pal;
    const g = C.at(lerp(start, Math.max(start + 1, stop), u), sd * lerp(2.6, 1.4, u), 0.05);
    thunderbolt(S, g.clone().add(V(rand(-1.5, 1.5), 0, rand(-1.5, 1.5))).setY(skyY + 1), g, { w: 0.2 * k * M, life: 0.26, grow: 0.04, forks: 5, pal: cp, jag: 1.3, prof: (t) => 1.2 - t * 0.4 });
    sound('sig-thunder-strike');
    flashSky(g.clone().setY(skyY), 1.3); sky.st.all = 0.15;
    S.shake(0.7 + u * 0.5); K.punch(C, 3 + u * 2); S.post({ flash: 0.06, col: cp[2], ab: 0.4, at: g }); S.light(g, cp[1], 150);
    crater(S, g, 2.6 * k * M, { pal: cp, life: 2.6, hold: 0.2, cool: 0.8, glow: 0.8 });
    voltWeb(S, g, 2.6 * k, { pal: cp, life: 0.4 });
    K.nova(S, g.clone().setY(0.6), 1.5 * k, { pal: cp, life: 0.2 });
    sparks(S, g.clone().setY(0.3), 22, 16, { pal: cp, up: 8, s: 0.06, l: 1.3 });
    debris(S, g.clone().setY(0.3), 5, 5, { s: 0.12, up: 7, life: 0.7 });
    dust(S, g, 4, { sp: 4, s: 0.8, a: 0.35, c: 0x8a8498, life: 0.6 });
    if (doomed) { K.expr(C, D, 'surprised'); D.c.wobble = 0.5; }
  });
  voltWeb(S, goal, (rd + 2) * M, { pal: acc, life: walk + br, glow: 0.6 });
  const a0 = C.o.position.clone();
  await C.tw(walk, (k, t) => { C.o.position.copy(a0); C.o.position.y = a0.y + Math.sin(t * 6) * 0.1; C.lunge(0.6); }, ease.lin);

  // ---- held breath: a leader feels its way down ----
  const W = (0.36 + 0.1 * C.kd) * (G ? 1.2 : 1);
  const frameTop = goal.clone().setY(skyY + 2);
  const lowShot = { on: 'D', dur: br + dur * 0.6, pad: 1, pts: [frameTop, goal.clone().addScaledVector(C.dir, 6).setY(skyY * 0.6), goal.clone().addScaledVector(C.dir, -6).setY(skyY * 0.6)],
    from: { ang: 1.3, pitch: -0.22, fov: 60, zoom: 0.85, roll: -0.12 }, to: { ang: 1.05, pitch: -0.2, fov: 58, zoom: 0.92, roll: -0.06 } };
  cine(C, lowShot); sky.st.face();
  sound('sig-thunder-inhale');
  const orb = plasma(S, br + 0.05, pal, (f, k) => { f.mesh.position.copy(eye); f.mesh.scale.setScalar(0.1 + 0.9 * M * ease.out(k) * (1 + Math.sin(f.t * 60) * 0.12)); });
  hold(C, orb);
  glow(S, eye, 5 * M, br + 0.3, { pal, glow: 0.9, order: 22 });
  gather(S, eye, 40, 6, { pal, over: 0.1, s: 0.08, life: 0.18 });
  for (let i = 0; i < 4; i++) thunderbolt(S, under((i / 4) * TAU + rand(), 1), eye, { w: 0.1, life: br + 0.05, grow: br * 0.7, forks: 3, pal: G ? acc : pal, jag: 1.2 });
  thunderbolt(S, eye, goal.clone().setY(0.1), { w: 0.05, life: br, grow: br * 0.95, forks: 8, pal, jag: 1.2, swell: 0, fade: 0.05 });
  if (doomed) bolt(S, goal.clone().setY(topD), goal.clone().setY(topD + 2.5), { w: 0.04, life: br * 0.6, delay: br * 0.4, grow: br * 0.5, pal, branches: 2 });
  K.punch(C, -6);
  await C.tw(br, (k) => { cell.st.eye = 0.8 + k; sky.st.eye = k; S.setDim(1, 10); }, ease.lin);

  // ---- the godlike bolt ----
  const p = doomed ? C.target() : goal.clone().setY(1), g = goal.clone().setY(0.05), top = eye.clone().setY(skyY + 1.2);
  const hit = K.smash(C, p, pal, { sound: 'sig-thunder-god', pal2: acc, flash: 0.25, impact: 0.6, punch: 10, k: 0.9, ground: false });
  const clear = (d) => { const e0 = cell.st.ero; raining = false; during(C, d, (k) => { sky.st.out = ease.in(k); dark.st.op = 1 - k; cell.st.ero = lerp(e0, 1, k); cell.st.eye *= 0.9; sky.st.eye = 0; }); };
  if (!hit) {
    sound('sig-thunder-strike');
    thunderbolt(S, top, g, { w: W * 0.45, life: 0.3, forks: 5, pal, jag: 1.2 });
    crater(S, g, 3, { pal, life: 1.8, hold: 0.1, cool: 0.5 });
    sparks(S, g.clone().setY(0.3), 20, 12, { pal, up: 6 });
    flashSky(eye, 1); clear(0.55);
    return K.finish(C, 0.6, { tint: 0xc8c8ff, tintK: 0.35 });
  }
  K.expr(C, D, 'hurt');
  const main = thunderbolt(S, top, g, { w: W, life: dur + 0.1, grow: 0, forks: G ? 8 : 7, depth: rich() ? 3 : 2, reach: 0.6, spread: 1.4, span: 0.6, forkW: 0.32, zig: 4, jag: 1.3 * M, every: 0.18, pal, glow: 1, fade: 0.15, swell: 0.6, drop: 0.1,
    prof: (u) => 1.3 - u * 0.5 + 0.4 * seg(u, 0.88, 1) });
  for (let i = 0; i < 2; i++) thunderbolt(S, around(top, i * 3.1, 1.5, top.y), around(g, i * 3.1, rd * 0.6, 0.05), { w: W * 0.18, life: dur, forks: 2, depth: 1, jag: 1.8, every: 0.08, pal: G ? acc : pal, fade: 0.2 });
  // forks that reach the ground around the target
  const ca = camAngle(S, g);
  const groundFork = (i, n, cp) => {
    const an = ca + Math.PI + lerp(-1.9, 1.9, (i + rand(0.2, 0.8)) / n), e = around(g, an, rd + rand(2.5, 5) * M, 0.05);
    thunderbolt(S, g.clone().setY(skyY * rand(0.55, 0.85)), e, { w: W * 0.28, life: 0.3, grow: 0.05, forks: 3, depth: 1, pal: cp, jag: 1, prof: (u) => 1 - u * 0.6 });
    sparks(S, e.clone().setY(0.3), 10, 12, { pal: cp, up: 6 }); voltWeb(S, e, 1.8, { pal: cp, life: 0.5 });
  };
  for (let i = 0, n = lod(3, 2); i < n; i++) groundFork(i, n, pal);
  const R0 = (rd + 5) * M;
  crater(S, g, R0, { pal, life: dur + 2.6, hold: dur + 0.3, cool: 1.4, glow: 1.1 });
  glowAt(S, g, R0 * 1.2, { pal, ground: true, life: dur + 0.4, glow: 0.5 });
  debris(S, g.clone().setY(0.4), 14 * M, 9, { s: 0.16 * M, up: 11, r: rd, life: 1.2, glow: 0.8 });
  dust(S, g, 10, { r: rd + 1, sp: 9, s: 1.4, a: 0.45, c: 0x8a8498 });
  const groundArcs = (n, len, life, cp, w = 0.09) => { for (let i = 0; i < n; i++) bolt(S, around(g, (i / n) * TAU, rd * 0.7, 0.1), around(g, (i / n) * TAU + rand(-0.3, 0.3), len * rand(0.7, 1.1), 0.1), { w, life, pal: cp, ground: true, grow: 0.08, jag: len * 0.14, every: 0.07, branches: 2, prof: (u) => 1 - u * 0.85 }); };
  groundArcs(lod(6, 4), R0 * 0.85, dur, pal, 0.07);
  crackle(S, () => C.mid(D), bd * 1.2, dur, { pal, rate: 30, out: true, w: 0.07 });
  cell.st.all = 0.8; sky.st.all = 0.6; flashSky(eye, 1.6);

  if (G) { // a crown of violet bolts and a spiralling cage around the main channel
    for (let i = 0; i < 4; i++) later(C, 0.05 + i * 0.07, () => {
      const an = ca + Math.PI + lerp(-1.8, 1.8, i / 3), e = around(g, an, rd + 4.5, 0.05);
      thunderbolt(S, under(an, 0.7), e, { w: 0.2, life: dur - 0.1 - i * 0.07, forks: 4, depth: 1, zig: 4, jag: 1, every: 0.14, pal: i % 2 ? CYAN : acc, fade: 0.2 });
      crater(S, e, 2.5, { pal: acc, life: 2.4, hold: 0.5 });
    });
    for (let i = 0; i < 2; i++) {
      const b = arcPath(S, (u, out) => { const an = i * 3.14 + u * 12 + b.t * 16, r = lerp(2.6, 1.2, u) * C.kd; return out.set(g.x + Math.cos(an) * r, u * skyY, g.z + Math.sin(an) * r); }, { n: 40, jag: 0.25, w: 0.1, life: dur, pal: i % 2 ? CYAN : acc, grow: 0.12, recede: 0.3 });
    }
  }

  const beats = 3;
  for (let i = 1; i <= beats; i++) later(C, (i / (beats + 1)) * dur, () => {
    main.kick(1); K.jolt(C, p, pal, 0.9); cell.st.all = 0.5; sky.st.all = 0.3; flashSky(eye, 1.5);
    voltWeb(S, g, R0 * 0.6, { pal, life: 0.35 });
    sparks(S, p, 20, 20, { pal, s: 0.06, l: 1.2 });
    groundFork(i % 3, 3, G ? acc : pal);
    zaps(S, p, 3, 2.5 * C.kd, { pal, w: 0.07 });
  });
  const burn = (d, t0) => C.tw(d, (k, t) => {
    const tt = t0 + t * d;
    S.shake(0.7); D.c.wobble = 1; K.flash(D, pal[1], Math.floor(tt * 18) % 2 ? 0.6 : 0.12);
    D.c.obj.position.y = 0.3 * Math.abs(Math.sin(tt * 30)) + 0.2;
    cell.st.eye = 1.2; S.light(p, pal[1], 180);
    C.o.position.lerpVectors(a0, C.home, ease.io(clamp(tt / dur, 0, 1)));
  }, ease.lin);
  await burn(dur * 0.55, 0);
  // cut high and wide to show the bolt's full reach
  cine(C, { on: 'both', dur: dur * 0.45 + tail + 0.3, pad: 1, pts: [g.clone().setY(skyY + 1), g.clone().addScaledVector(C.dir, 4).setY(3)],
    from: { ang: -0.3, pitch: 0.24, fov: 60, zoom: 0.85, roll: 0.1 }, to: { ang: 0.3, pitch: 0.14, fov: 54, zoom: 1.1, lift: -1.2, roll: 0 } });
  sky.st.face(-0.2 * C.side);
  await burn(dur * 0.45, dur * 0.55);

  // ---- thunderclap ----
  sound('sig-thunder-clap'); K.hitStop(0.07);
  S.post({ flash: 0.22, col: pal[2], shock: 1, ab: 1, blur: 0.8, at: p }); S.shake(1.7); K.punch(C, 10);
  cell.st.all = 0.8; sky.st.all = 0.5; main.kill();
  K.nova(S, p, 2.8 * C.kd * M, { pal, life: 0.28, n: 17 });
  glintLine(S, p, 14 * M, { pal, life: 0.4, h: 0.08 });
  groundArcs(lod(10, 6), R0 * 1.3, 0.5, G ? acc : pal, 0.1);
  K.shock(S, g, 10 * M, { pal: G ? acc : pal, face: 'ground', life: 0.6, w: 0.1 });
  for (let i = 0, n = lod(G ? 10 : 7, 4); i < n; i++) { // the charge blows outward in a starburst
    const an = (i / n) * TAU, d = V(Math.cos(an), rand(0.1, 0.9), Math.sin(an)).normalize();
    thunderbolt(S, p, p.clone().addScaledVector(d, rand(5, 8) * M), { w: 0.16 * M, life: 0.35, grow: 0.06, forks: 3, depth: 1, taper: true, pal: G && i % 2 ? acc : pal, jag: 0.9, recede: true });
  }
  if (G) {
    K.tower(S, K.COL.energy, g, rd + 0.6, skyY + 1, 0.6, { pal: acc, r1: rd + 2, spin: 1.5, rise: 3, density: 0.7, ero: 0.35, op: 0.7 });
    flare(S, p, 5, { pal: CYAN, life: 0.4, sx: 2 });
  }
  sparks(S, p, 70 * M, 28, { pal, s: 0.07, l: 1.8, g: 10 });
  debris(S, g.clone().setY(0.4), 10, 10, { s: 0.15, up: 10, r: rd, glow: 0.6 });
  smoke(S, p, 6, { s: 1.2 * C.kd, r: rd, c: 0x4a4658 });

  // lingering arcs hop around the crater
  const nL = lod(G ? 16 : 12, 6);
  for (let i = 0; i < nL; i++) S.after(0.15 + (i / nL) * 1.5 + rand(0, 0.08), () => {
    const an = rand(0, TAU), r = rand(rd, R0 * 0.7), a = around(g, an, r, 0.1), b = around(g, an + rand(0.4, 1), r * rand(0.7, 1.2), 0.1);
    const fade = 1 - i / nL, cp = G && i % 2 ? acc : pal;
    bolt(S, a, b, { w: 0.04 + 0.04 * fade, life: rand(0.12, 0.22), pal: cp, ctl: a.clone().lerp(b, 0.5).setY(rand(0.6, 1.8) * (0.5 + fade)), jag: 0.25, branches: 1 });
    if (i % 3 === 0) sparks(S, b.clone().setY(0.2), 5, 6, { pal: cp, up: 4 });
  });
  crackle(S, () => C.mid(D), bd, 1.3, { pal, rate: 10, w: 0.045 });
  for (let i = 0, n = K.cnt(30); i < n; i++) S.P.add(SH.spark, around(g, rand(0, TAU), rand(0, R0 * 0.6), 0.2), rdir(1).setY(rand(1.5, 4)), { c: pal[2], c2: pal[0], s: 0.05, s1: 0.01, life: rand(0.8, 1.6), g: -1, wob: 6, str: 0.02, I: 2.5, delay: rand(0, 0.8) });
  clear(tail);
  await K.finish(C, tail, { toss: G ? 2.8 : 2, tint: 0xc8c8ff, tintK: 0.35, fn: (t) => K.flash(D, pal[1], (Math.floor(t * 12) % 2 ? 0.4 : 0.05) * (1 - t)) });
}
