import * as THREE from 'three';
import { GEO } from './geo.js';
import { V, TAU, seg, rdir, ease, clamp, lerp, rand, SH, PAL } from './stage.js';
import { snd, ring, groundRing, star, flare, puddle, glints, drops, mist, gather, crown, tendrils, splash, streak, faceCam } from './kit.js';

const W = PAL.water, SW = PAL.surgewater;

// ---------- building blocks ----------
function orb(S, r, o = {}) {
  const f = S.shape('water', GEO.orb(), { pal: o.pal || W, life: o.life || 6, flow: [2, 1, 0.5, -0.8], mask: [0, 0, 0, o.foam ?? 0.2], ext: [0.1, 0.88, 0, 0], wob: [0, 1, 8, 0.15], lobe: [0, 0, 0, 1], glow: o.glow ?? 0.5 });
  f.r = r; f.mesh.scale.setScalar(0.01); return f;
}
function halo(S, o = {}) {
  return S.shape('water', GEO.torus(o.th || 0.12), { pal: o.pal || W, life: o.life || 6, flow: [1, 3, 0.2, -1.5], mask: [0, 0, 0, 0.35], ext: [0.2, 0.85, 1, 0], glow: o.glow ?? 0.6 });
}
// Spiralling strands that feed into a point.
function feed(S, c, n, rad, dur, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(0.4), from = o.from ? o.from(i) : c.clone().add(V(Math.cos(a) * rad, rand(-0.6, 0.8) * rad * 0.6, Math.sin(a) * rad));
    from.y = Math.max(0.05, from.y);
    const mid = from.clone().lerp(c, 0.5).add(V(-Math.sin(a) * rad * 0.6, rad * 0.3, Math.cos(a) * rad * 0.6));
    streak(S, from, c, { kind: 'water', c1: mid, r: o.r || 0.1, life: dur, delay: (i / n) * dur * 0.35, len: 0.7, ease: ease.in, pal: o.pal || W, glow: o.glow });
  }
}
// Rising helix ribbons around a point.
function vortex(S, p, r, h, dur, o = {}) {
  const n = o.n || 3, out = [];
  for (let i = 0; i < n; i++) {
    const a = V(p.x, 0.05, p.z), b = V(p.x, h, p.z), ph = (i / n) * TAU;
    const water = !o.energy;
    const f = (water ? S.tube.bind(S, 'water') : S.band.bind(S, 'energy'))({ lo: false, a, b, pal: o.pal || W, life: dur, r: (o.w || 0.16) * (water ? 1 : 1.1), taper: 0.6, cap: 0.3, round: water ? 1 : 0, face: false,
      hel: [r, o.r1 ?? r * 0.8, o.turns || 1.3, ph], glow: o.glow ?? 0.5, mask: water ? [0, 0.4, 0, 0.4] : [1, 0.6, 0.3, 0.7], flow: water ? [1, 0.25, 0, -1.6] : [0.5, 0.15, 0, -2],
      fn: (f, k) => { f.u.uHel.value.w = ph + f.t * (o.spin || 7); f.win(ease.in(seg(k, 0.55, 1)), ease.out(seg(k, 0, 0.4))); f.ero = seg(k, 0.6, 1) * 0.8; if (o.follow) { const q = o.follow(); f.path(V(q.x, q.y, q.z), V(q.x, q.y + h, q.z)); } } });
    out.push(f);
  }
  return out;
}
function geyser(S, p, r, h, dur = 1.1, pal = W) {
  const a = V(p.x, -0.2, p.z), b = V(p.x, h, p.z);
  S.tube('water', { a, b, pal, life: dur, r0: r * 1.25, r1: r * 0.8, cap: 0.12, wob: [r * 0.2, 1.2, 10, 0.6], lobe: [7, 0.3, r * 1.5, 0], flow: [2, 0.07, 0.3, -1.6], mask: [0, 0, 0.3, 0.2], ext: [-0.05, 0.95, 0, 0], glow: 0.6,
    fn: (f, k) => { f.win(0, ease.out(seg(k, 0, 0.25)) * (1 - 0.5 * ease.in(seg(k, 0.5, 1)))); f.rad(r * 1.25 * (1 - k * 0.5), r * (0.8 + k * 0.5)); f.ero = seg(k, 0.5, 1) * 0.95; f.u.uLobe.value.w = f.t * 5; } });
  vortex(S, p, r * 1.5, h * 0.85, dur, { n: 2, w: r * 0.25, pal, r1: r * 2.2, turns: 0.8, glow: 0.7 });
  crown(S, V(p.x, 0, p.z), r * 2.8, r * 1.6, { pal, life: dur });
  S.after(dur * 0.15, () => { crown(S, V(p.x, h * 0.8, p.z), r * 2.6, r * 1.8, { pal, life: 0.8, dir: V(0, -1, 0) }); tendrils(S, V(p.x, h * 0.85, p.z), 6, r * 3, { pal, r: r * 0.32, life: 0.8, up: 0.5 }); });
  S.emit(dur * 0.6, 90, () => drops(S, V(p.x + rand(-r, r), rand(h * 0.3, h), p.z + rand(-r, r)), 1 / 0.9, 9, { up: 7, s: 0.12, life: 1.6 }));
  mist(S, V(p.x, 0.8, p.z), 7, { s: r * 1.2, r: r * 2, sp: 6, l: 1.3, a: 0.4 });
  groundRing(S, p, r * 6, { pal, life: 0.8, w: 0.15 });
  S.grassWave(p, 16, 1.1);
}
function drips(C, n = 10, dur = 1.4) {
  const D = C.D; C.S.emit(dur, n / dur, () => { const a = rand(0, TAU), r = Math.min(D.r, 1.5) * 0.7; C.S.P.add(SH.drop, V(D.home.x + Math.cos(a) * r, D.h * rand(0.4, 0.9), D.home.z + Math.sin(a) * r), V(0, -0.5, 0), { c: 0x6cc4ff, s: 0.045, life: 1, g: 12, floor: 2, str: 0.02, I: 0.5 }); });
}
function wetAfter(C, r = 2.2, p = C.dh) { puddle(C.S, p, r); drips(C); }
function waterHit(C, K = 1, pal = W) {
  const S = C.S, p = C.front(0.4);
  C.hit();
  splash(S, p, K, { dir: C.dir, pal });
  ring(S, p, 2.4 * K, { pal, face: 'cam', life: 0.35, glow: 0.8 });
  flare(S, p, 1.2 * Math.sqrt(K), { pal, life: 0.22, glow: 1 });
  S.post({ ab: 0.25 * K, wet: Math.min(1, 0.25 * K), shock: 0.4 * K, at: p });
  S.light(p, 0x40a0ff, 80 * K); S.grassWave(p, 5 * K, 0.7);
}

// A sustained jet with spiral strands.
function jet(C, o) {
  const S = C.S, { r, dur, travel = 0.16, arc = 0, pal = W, strands = 2, glow = 0.35 } = o;
  const src = () => (o.src ? o.src() : C.mouth());
  const a = src().clone(), b = o.to || C.front(0.3);
  const ctl = (a, b) => (o.ctl ? o.ctl(a, b) : [a.clone().lerp(b, 0.5).add(V(0, arc, 0))]);
  const total = dur + 0.3, L = a.distanceTo(b);
  const env = (t) => [ease.in(seg(t, dur - 0.05, total)), ease.out(seg(t, 0, travel * 1.3)) * 0.999 + 0.001];
  const parts = [];
  const mk = (fn, kind, opt) => { const [c1, c2] = ctl(a, b); const f = fn.call(S, kind, { a, b, c1, c2, pal, life: total, ...opt }); parts.push(f); return f; };
  const core = mk(S.tube, 'water', { r0: r * 0.55, r1: r, curve: 0.5, bulge: o.head ? r * 0.15 : 0, cap: clamp((r * 1.5) / L, 0.04, 0.2), wob: [r * 0.12, 2, 22, 0.45], lobe: [5, 0.12, 0, 0], flow: [r > 0.6 ? 2 : 1, r > 0.6 ? 0.07 : 0.11, 0.25, -2.2], mask: [0, 0.06, 0, o.foam ?? 0.3], ext: [0.05, 0.95, 0, 0], glow,
    fn: (f) => { const [t0, t1] = env(f.t); const s = src(); const [c1, c2] = ctl(s, b); f.path(s, b, c1, c2); f.win(t0, t1); const pulse = 1 + Math.sin(f.t * 40) * 0.06 + 0.5 * Math.exp(-f.t * 10); const th = 1 - seg(f.t, dur - 0.1, total) * 0.6; f.rad(r * 0.55 * th, r * pulse * th); f.u.uLobe.value.w = f.t * 9; f.ero = seg(f.t, dur, total) * 0.7; } });
  for (let i = 0; i < strands; i++) {
    const ph = (i / strands) * TAU;
    mk(S.tube, 'water', { lo: r < 0.6, r: r * 0.26, taper: 0.3, cap: 0.1, hel: [r * 0.7, r * (o.spread || 1.7) * (1 + i * 0.15), (o.turns || 1.4) * (1 + i * 0.2), ph], wob: [r * 0.25, 1.5, 12, 0.4], flow: [1, 0.2, 0, -2.5], mask: [0, 0.3, 0, 0.5], glow: glow * 1.5,
      fn: (f) => { const [t0, t1] = env(f.t - 0.03); const s = src(); const [c1, c2] = ctl(s, b); f.path(s, b, c1, c2); f.win(t0, Math.max(0, t1)); f.u.uHel.value.w = ph - f.t * (o.head ? 9 : 14); f.ero = 0.1 + seg(f.t, dur - 0.1, total) * 0.8; } });
  }
  if (o.sheath) for (let i = 0; i < 3; i++) mk(S.band, 'energy', { r: r * 0.3, taper: 0.4, cap: 0.2, round: 0, hel: [r * 1.2, r * 2.4, 0.9 + i * 0.25, i * 2.1], flow: [0.5, 0.08, 0, -3], mask: [1, 0.5, 0.3, 0.9], ext: [0, 0.6, 0, 0], glow: 1.2, order: 12,
    fn: (f) => { const [t0, t1] = env(f.t); const s = src(); const [c1, c2] = ctl(s, b); f.path(s, b, c1, c2); f.win(t0, t1); f.u.uHel.value.w = i * 2.1 - f.t * 8; f.ero = 0.15 + seg(f.t, dur - 0.1, total) * 0.8; } });
  // spray shed along the jet and thrown off the target
  S.emit(dur, 50 + r * 120, () => { const t = rand(0.15, 1) * core.u.uWin.value.y; const p = core.at(t); drops(S, p, 1.4, 3 + r * 4, { dir: C.dir, spread: 0.8, up: 2, s: 0.04 + r * 0.05, jit: r }); });
  S.after(travel, () => S.emit(dur - travel, 90 + r * 100, () => drops(S, b, 1.4, 8 + r * 6, { dir: C.dir.clone().multiplyScalar(-0.3), spread: 1.2, up: 4, s: 0.05 + r * 0.06 })));
  const nC = Math.floor((dur - travel) / 0.3);
  for (let i = 1; i <= nC; i++) S.after(travel + i * 0.3, () => { crown(S, b, 0.6 + r * 1.8, 0.5 + r * 1.3, { pal, dir: C.dir.clone().negate().add(rdir(0.3)).normalize(), life: 0.4 }); C.D.c.wobble = 0.8; });
  ring(S, a, 0.8 + r * 3, { pal, face: C.dir, life: 0.35 });
  flare(S, a, 0.6 + r * 1.5, { pal, life: 0.25, glow: 1 });
  return core;
}

// ---------- the grand Surge torrent ----------
async function torrent(C, o = {}) {
  const S = C.S, A = C.A, R = (o.r || 1.15) * 0.85;
  S.setDim(0.75); S.setVig(0.5);
  // gather: water torn up from the ground into a hovering mass
  const lift = o.lift ?? 1.2;
  C.cam(C.at(5.5 * C.sz, 4.5 * C.sz, 0.6), C.at(0, 0, A.cy + 1), 50);
  C.play('charge', 0.7);
  const src = C.at(-1.5, 0, A.h + lift + 2.2);
  const ball = orb(S, 1.3, { pal: SW, glow: 0.9, life: 3 }); ball.mesh.position.copy(src);
  const rings = [0, 1].map((i) => halo(S, { pal: SW, life: 3, th: 0.06 }));
  vortex(S, C.at(-0.8), A.r + 1.3, src.y, 1.0, { n: 3, w: 0.22, pal: SW, r1: 0.8, turns: 0.9, glow: 0.8 });
  feed(S, src, 8, 5, 0.65, { r: 0.22, pal: SW, glow: 0.8, from: (i) => C.home.clone().add(V(Math.cos(i * 0.785) * 5, 0, Math.sin(i * 0.785) * 5)) });
  groundRing(S, C.home, 7, { pal: SW, life: 0.7 }); crown(S, C.home, 3, 1.6, { pal: SW });
  S.grassWave(C.home, 10); S.ripple(C.home, 2);
  gather(S, src, 50, 4, { pal: SW, over: 0.4, life: 0.3, s: 0.06 });
  snd('water');
  let br = 0;
  ball.fn = (f, k, dt) => { f.mesh.scale.setScalar(Math.max(0.01, br * (1 + Math.sin(f.t * 30) * 0.04))); f.mesh.rotation.y += dt * 6; };
  rings.forEach((h, i) => (h.fn = (f) => { f.mesh.position.copy(src); f.mesh.scale.setScalar(Math.max(0.01, br * (1.5 + i * 0.3))); f.mesh.rotation.set(f.t * (3 + i) + i, f.t * 2 + i * 2, i); }));
  await C.tw(0.7, (k, t) => { br = 1.25 * ease.back(t); C.o.position.y = lift * k; C.lunge(-k); A.c.flash(0x40b0ff, 0.25 * k); S.shake(0.12); S.camLock(C.at(lerp(7, 6.5, k) * C.sz, lerp(7, 9, k) * C.sz, lerp(0.8, 1.4, k)), C.at(-0.5, 0, lerp(A.cy + 1.5, src.y * 0.6, k)), 55); }, ease.out);
  // release
  A.c.flash(); C.play('shoot', 1.3); C.lunge(1.2); snd('water'); snd('bighit');
  const to = C.target();
  const camA = C.at(-7, 9, 1.4), camB = C.at(C.dist * 0.15, 15, 2.4);
  S.camLock(camA, C.at(C.dist * 0.45, 0, 4), 58); S.B.shift = 0;
  S.post({ flash: 0.35, col: 0x9fe0ff, blur: 0.7, ab: 0.6, at: src });
  const dur = 1.15, travel = 0.4;
  const ctl = (a, b) => [a.clone().addScaledVector(C.dir, 3).add(V(-2.5, 4.5, 0)), b.clone().addScaledVector(C.dir, -3.5).add(V(1.5, 5, 0))];
  const core = jet(C, { r: R, dur, travel, pal: SW, strands: 2, spread: 2.1, turns: 1.3, glow: 0.8, sheath: true, src: () => src, to, ctl, foam: 0.22, head: true });
  // outer braided serpents
  for (const s of [-1, 1]) {
    const g0 = C.at(-1, s * 4, 0), c1 = C.at(1, s * 8, 7), c2 = C.at(C.dist * 0.8, s * 5, 6);
    crown(S, g0, 2.2, 1.5, { pal: SW });
    streak(S, g0, to, { kind: 'water', c1, c2, r: 0.45, life: 0.9, len: 0.8, pal: SW, glow: 0.9, ease: ease.io, delay: 0.05 });
  }
  for (let i = 0; i < 4; i++) S.after(0.08 + i * 0.22, () => { const t = 0.2 + i * 0.17, p = core.at(t), d = core.at(t + 0.02).sub(p).normalize(); ring(S, p, R * 3.2, { pal: SW, face: d, life: 0.45, glow: 1.2, w: 0.25 }); });
  S.task(dur + 0.6, (k) => { const e = ease.io(k); if (C.camOn) S.camLock(camA.clone().lerp(camB, e), C.at(C.dist * lerp(0.45, 0.65, e), 0, lerp(4, 4.6, e)), lerp(58, 54, e)); });
  C.camOn = true;
  await C.tw(travel, (k) => { br = 1.25 - 0.3 * k; });
  waterHit(C, 1.8, SW);
  S.post({ impact: 0.6, flash: 0.4, col: 0xbfeaff, blur: 0.8, ab: 0.9, wet: 1, shock: 1, at: to }); S.shake(1.2);
  puddle(S, C.at(C.dist * 0.6), 3, 5, { sx: 1, rot: 0 });
  await C.tw(dur - travel, (k, t) => { br = 0.95 * (1 - ease.in(t)); S.shake(0.35); C.D.c.wobble = 1; S.light(to, 0x40b0ff, 160); }, ease.lin);
  ball.kill(); rings.forEach((h) => h.kill());
  geyser(S, C.dh, 1.5, 11, 1.3, SW); S.post({ shock: 1, ab: 0.6, flash: 0.2, col: 0xbfeaff, at: to }); S.shake(1); snd('bighit');
  drops(S, src, 30, 6, { s: 0.09 });
  wetAfter(C, 4.5); drips(C, 20, 2);
  glints(S, to.clone().setY(3), 30, 5, { pal: SW, over: 1.2, s: 0.4 });
  S.setDim(0, 3);
  await C.tw(0.6, (k, t) => { C.D.c.obj.position.y = Math.sin(Math.PI * t) * 2.5; C.o.position.y = lift * (1 - ease.io(t)); C.lunge(1 - t); }, ease.lin); C.camOn = false;
}

// ---------- Water Gun ----------
async function watergun(C) {
  if (C.surge) return torrent(C, { r: 1.0 });
  const S = C.S; C.camA();
  C.play('charge', 0.3);
  const m = orb(S, 0.2); m.fn = (f) => f.mesh.position.copy(C.mouth());
  gather(S, () => C.mouth(), 18, 1.4, { sh: SH.drop, s: 0.06, over: 0.12, I: 0.6 });
  await C.windup(0.32, 0.4, (k) => m.mesh.scale.setScalar(0.02 + 0.2 * k));
  m.kill(); C.play('shoot', 0.8); snd('water');
  const { p, look } = C.camTwo({ bias: 0.45, d: 0.95 }); C.cam(p.clone().addScaledVector(C.dir, 1.5), look, 44, false, 2);
  C.lunge(1); C.o.position.copy(C.home);
  jet(C, { r: 0.3, dur: 0.75, travel: 0.18, arc: 0.9, strands: 2 });
  C.recoil(0.35, 0.8);
  await C.wait(0.17);
  waterHit(C, 1); wetAfter(C, 2.2);
  await C.wait(0.7);
  await C.back(0.2);
}

// ---------- Hydro Pump ----------
async function hydropump(C) {
  if (C.surge) return torrent(C, { r: 1.5, lift: 1.6 });
  const S = C.S, A = C.A; S.setDim(0.45); C.camA({ d: 1.3, h: -0.3, fov: 44, ly: 0.3 });
  C.play('charge', 0.6);
  const m = orb(S, 0.45, { glow: 0.8 }); m.fn = (f, k, dt) => { f.mesh.position.copy(C.mouth()).addScaledVector(C.dir, 0.3); f.mesh.rotation.y += dt * 8; };
  const hs = [0, 1].map((i) => { const h = halo(S, { th: 0.06 }); h.s = 0; h.fn = (f) => { f.mesh.position.copy(m.mesh.position); f.mesh.scale.setScalar(Math.max(0.01, f.s)); f.mesh.rotation.set(f.t * 6 + i * 1.5, f.t * 4 + i * 2, 0); }; return h; });
  vortex(S, C.home, A.r + 0.6, A.h + 0.4, 0.8, { w: 0.1, n: 2, turns: 0.8 });
  feed(S, C.mouth(), 4, 2.2, 0.6, { r: 0.1 });
  gather(S, () => C.mouth(), 30, 2.5, { over: 0.35 });
  puddle(S, C.home, 2.4, 3);
  await C.windup(0.6, 0.5, (k) => { m.mesh.scale.setScalar(0.02 + 0.42 * k); hs.forEach((h, i) => (h.s = (0.75 + i * 0.25) * k)); S.shake(0.08); });
  m.kill(); hs.forEach((h) => h.kill());
  C.play('shoot', 1.3); snd('water'); C.lunge(1.2);
  const c0 = C.at(-3.5, 7.5 * C.sz, 2.2 * C.sz), c1 = C.at(C.dist * 0.3, 12 * C.sz, 2.6 * C.sz);
  let on = true; S.B.shift = 0;
  S.task(1.5, (k) => { if (on) S.camLock(c0.clone().lerp(c1, ease.io(k)), C.at(C.dist * lerp(0.45, 0.55, k), 0, 1.3), 50); });
  S.post({ blur: 0.5, flash: 0.15, col: 0xaee4ff, at: C.mouth() });
  const core = jet(C, { r: 0.62, dur: 1.2, travel: 0.16, strands: 3, sheath: true, glow: 0.55, spread: 1.6 });
  for (let i = 0; i < 5; i++) S.after(i * 0.2, () => ring(S, core.at(0.1 + (i % 3) * 0.3), 2.3, { pal: W, face: C.dir, life: 0.4 }));
  crown(S, C.home, 2, 0.9);
  await C.tw(0.15, (k) => C.o.position.copy(C.home).addScaledVector(C.dir, -0.5 - 0.5 * k), ease.out);
  waterHit(C, 1.7); S.post({ blur: 0.5, wet: 0.7, at: C.target() }); S.shake(0.8);
  wetAfter(C, 3.4);
  await C.tw(1.0, (k, t) => { S.shake(0.25); C.o.position.copy(C.home).addScaledVector(C.dir, -1 + Math.sin(t * 80) * 0.03); }, ease.lin);
  S.setDim(0, 4); on = false;
  await C.back(0.35);
}

// ---------- Bubble ----------
function pop(S, p, r, pal = W) {
  ring(S, p, r * 2.2, { pal, face: 'cam', life: 0.22, w: 0.18, r0: 0.45, glow: 0.7 });
  drops(S, p, 8, 3 + r * 4, { up: 1.5, s: 0.035 + r * 0.05, life: 0.7 });
  S.P.add(SH.glint, p, null, { c: 0xbff0ff, s: r * 1.3, life: 0.2, I: 1.5, rot: 0.3 });
}
function bubble(S, a, b, r, life, o = {}) {
  const off = o.off || rdir(1.5), c1 = a.clone().lerp(b, 0.3).add(off), c2 = a.clone().lerp(b, 0.7).addScaledVector(off, -0.6).add(V(0, 0.5, 0));
  const cu = new THREE.CubicBezierCurve3(a.clone(), c1, c2, b.clone()), d = o.delay || 0, ph = rand(0, 6);
  return S.shape('bubble', GEO.sphere(), { pal: o.pal || [0x2a70e0, 0x3aa0ff, 0xa8ecff, 0xffffff], life: life + d, glow: o.glow ?? 0.35, order: 15, fn: (f, k) => {
    const t = seg(f.t, d, d + life); f.mesh.visible = t > 0;
    cu.getPoint(t * 0.6 + t * t * 0.4, f.mesh.position); f.mesh.position.y += Math.sin(t * 9 + ph) * 0.12 * r * 3 * (1 - t);
    const g = ease.back(seg(t, 0, 0.25)); f.mesh.scale.setScalar(Math.max(0.01, r * g * (1 + Math.sin(t * 20 + ph) * 0.05)));
    if (k >= 1) { if (o.end) o.end(f.mesh.position); else pop(S, f.mesh.position, r); }
  } });
}
async function bubbleMove(C) {
  const S = C.S;
  if (C.surge) {
    // a colossal prismatic bubble escorted by a swarm, bursting into a geyser
    S.setDim(0.7); S.setVig(0.5); C.camA({ d: 1.6, ly: 1.5, fov: 48 }); C.play('charge', 0.7); snd('water');
    const src = C.at(1.5, 0, C.A.h + 2.2), to = C.target().setY(Math.max(C.D.cy, 2.4));
    const big = S.shape('bubble', GEO.sphere(), { pal: [0x2a70e0, 0x58b8ff, 0xbff4ff, 0xffffff], life: 4, glow: 0.9, order: 16 }); big.mesh.position.copy(src);
    const inner = orb(S, 1, { pal: SW, glow: 1.2 });
    const hs = [0, 1].map(() => halo(S, { pal: SW, th: 0.06 }));
    let R = 0.01;
    inner.fn = (f, k, dt) => { f.mesh.position.copy(big.mesh.position); f.mesh.scale.setScalar(R * 0.45); f.mesh.rotation.y += dt * 5; };
    hs.forEach((h, i) => (h.fn = (f) => { f.mesh.position.copy(big.mesh.position); f.mesh.scale.setScalar(R * (1.25 + i * 0.2)); f.mesh.rotation.set(1.2 + i + f.t, f.t * 3 * (i ? -1 : 1), 0.4); }));
    vortex(S, C.home, C.A.r + 0.8, src.y, 1, { n: 4, pal: SW, w: 0.18 });
    S.emit(1.4, 60, () => S.P.add(SH.bubble, C.home.clone().add(V(rand(-4, 4), 0.2, rand(-4, 4))), V(0, rand(2, 5), 0), { c: 0x70c8ff, s: rand(0.08, 0.25), s1: 0.2, life: 1.2, wob: 3, I: 0.4 }));
    await C.tw(0.7, (k) => { R = 0.05 + 2.1 * k; big.mesh.scale.setScalar(R); C.lunge(-k); }, ease.out);
    C.play('shoot', 0.8); C.lunge(1); snd('whoosh');
    C.cam(C.at(C.dist * 0.3, 14, 2.5), C.at(C.dist * 0.55, 0, 3), 52); C.cam(C.at(C.dist * 0.5, 15, 3), C.at(C.dist * 0.75, 0, 3.6), 52, false, 2);
    for (let i = 0; i < 26; i++) bubble(S, C.mouth(), to.clone().add(rdir(2)), rand(0.25, 0.7), 0.7, { delay: i * 0.025, off: rdir(4), glow: 0.7 });
    await C.tw(0.75, (k, t) => { big.mesh.position.lerpVectors(src, to, k); big.mesh.position.y += Math.sin(Math.PI * t) * 1.2; }, ease.in);
    await C.tw(0.18, (k, t) => big.mesh.scale.set(R * (1 + 0.15 * Math.sin(t * 20)), R * (1 - 0.15 * Math.sin(t * 20)), R));
    [big, inner, ...hs].forEach((f) => f.kill());
    snd('bighit'); waterHit(C, 2.2, SW);
    S.post({ impact: 0.5, flash: 0.4, col: 0xcff4ff, blur: 0.6, wet: 1, shock: 1, at: to });
    for (let i = 0; i < 3; i++) S.after(i * 0.08, () => ring(S, to, 6 + i * 3, { pal: SW, face: 'cam', life: 0.6, w: 0.2, glow: 1.2 }));
    drops(S, to, 160, 16, { s: 0.12, up: 6, life: 1.6, jit: 2 });
    tendrils(S, to, 8, 4.5, { pal: SW, r: 0.35, life: 0.8 });
    geyser(S, C.dh, 1.3, 9, 1.2, SW);
    for (let i = 0; i < 14; i++) bubble(S, to, to.clone().add(rdir(5)).setY(rand(1, 6)), rand(0.2, 0.5), rand(0.6, 1.3), { off: rdir(1) });
    wetAfter(C, 4.5); S.setDim(0, 2.5);
    await C.wait(0.6); await C.back(0.3); return;
  }
  C.camA(); C.play('charge', 0.25);
  await C.windup(0.25, 0.3);
  C.play('shoot', 0.9); C.lunge(0.8); snd('water');
  const { p, look } = C.camTwo({ d: 0.85, bias: 0.55 }); C.cam(p.clone().addScaledVector(C.dir, 1.5), look, 44, false, 2);
  const n = 16, fly = 0.6;
  for (let i = 0; i < n; i++) {
    const r = i % 5 === 0 ? 0.55 : rand(0.2, 0.38), end = C.front(0.3).add(rdir(0.7));
    bubble(S, C.mouth(), end, r, fly, { delay: i * 0.035, off: V(rand(-2.5, 2.5), rand(-0.2, 2.4), 0), end: (q) => { pop(S, q, r); C.D.c.wobble = 0.6; if (i % 4 === 0) snd('pop'); } });
  }
  S.emit(0.55, 50, () => S.P.add(SH.bubble, C.mouth(), C.dir.clone().multiplyScalar(rand(6, 11)).add(rdir(2)), { c: 0x70c8ff, s: rand(0.05, 0.1), s1: 0.08, life: 0.6, wob: 10, I: 0.3 }));
  await C.wait(fly);
  C.hit(); const q = C.front(0.3);
  ring(S, q, 2.2, { pal: W, face: 'cam' }); drops(S, q, 30, 6); S.post({ ab: 0.2, shock: 0.35, at: q, wet: 0.15 });
  await C.wait(0.55);
  // a few stragglers drift and pop
  for (let i = 0; i < 5; i++) { const s0 = C.target().add(rdir(1.2)); s0.y = Math.max(0.5, s0.y); bubble(S, s0, s0.clone().add(V(rand(-1, 1), rand(0.8, 1.8), rand(-1, 1))), rand(0.1, 0.2), rand(0.7, 1.5), { off: rdir(0.4) }); }
  wetAfter(C, 1.6); S.ripple(C.dh, 0.6);
  await C.back(0.25);
}

// ---------- Water Pulse ----------
async function waterpulse(C) {
  const S = C.S, G = C.surge, K = G ? 2.3 : 1, pal = G ? SW : W;
  if (G) { S.setDim(0.7); S.setVig(0.5); }
  C.camA(G ? { d: 1.6, ly: 1.2, fov: 48 } : { d: 1.1 });
  const ch = G ? 0.7 : 0.42; C.play('charge', ch);
  const R = 0.5 * K, pos = G ? C.at(1, 0, C.A.h + 1.8) : C.mouth().addScaledVector(C.dir, 0.6);
  const o = orb(S, R, { pal, glow: G ? 1.1 : 0.7 }); let r = 0.01;
  o.fn = (f, k, dt) => { f.mesh.position.copy(pos); f.mesh.scale.setScalar(r * (1 + Math.sin(f.t * 35) * 0.06)); f.mesh.rotation.x += dt * 9; };
  const hs = (G ? [0, 1, 2] : [0, 1]).map((i) => { const h = halo(S, { pal, th: 0.06, glow: 0.9 }); h.fn = (f) => { f.mesh.position.copy(pos); f.mesh.scale.setScalar(r * (1.45 + i * 0.3)); f.mesh.rotation.set(f.t * 5 + i * 1.6, f.t * 3.5 * (i % 2 ? -1 : 1) + i, i); }; return h; });
  feed(S, pos, G ? 8 : 4, 2 * K, ch, { r: 0.1 * K, pal });
  gather(S, pos, 24 * K, 2 * K, { pal, over: ch * 0.5 });
  if (G) { vortex(S, C.home, C.A.r + 0.8, pos.y, 1, { n: 4, pal, w: 0.18 }); groundRing(S, C.home, 7, { pal }); }
  for (let i = 0; i < 2; i++) S.after(i * ch * 0.45, () => ring(S, pos, R * 3, { pal, face: 'cam', life: 0.3, w: 0.15 }));
  await C.windup(ch, 0.4, (k) => { r = 0.02 + R * k; });
  C.play('shoot', 0.6); C.lunge(1.1); snd('water'); snd('psychic');
  const { p, look } = C.camTwo({ d: G ? 1.4 : 0.9, bias: 0.55, ly: G ? 2.2 : 0 }); C.cam(p.clone().addScaledVector(C.dir, 2), look, 46, false, 2.5);
  const a = pos.clone(), b = C.front(0.2), fly = G ? 0.5 : 0.36;
  streak(S, a, b, { kind: 'water', r: R * 0.7, life: fly * 1.8, len: 0.8, pal, ease: ease.lin });
  for (let i = 0; i < 2; i++) streak(S, a, b, { r: R * 0.3, life: fly * 1.8, len: 0.8, pal, hel: [R * 0.8, R * 1.2, 1.2, i * 3.14], ease: ease.lin });
  let lastR = 0;
  S.emit(fly, 80, () => drops(S, pos, 1.4, 2, { up: 1, jit: R * 0.6, s: 0.05 * Math.sqrt(K) }));
  C.recoil(0.4, 0.4);
  await C.tw(fly, (k) => { pos.lerpVectors(a, b, k); if (k - lastR > 0.22) { lastR = k; ring(S, pos.clone(), R * 2.8, { pal, face: C.dir, life: 0.35, w: 0.2 }); } }, ease.lin);
  [o, ...hs].forEach((f) => f.kill());
  if (!G) C.camD({ d: 1.3 });
  waterHit(C, G ? 2.2 : 1.25, pal);
  const c = C.target();
  const RK = G ? 1.6 : 1;
  for (let i = 0; i < (G ? 5 : 4); i++) S.after(i * 0.1, () => {
    ring(S, c, (2.2 + i * 0.6) * RK, { pal, face: 'cam', life: 0.5, w: 0.16, glow: 1 });
    if (i % 2 === 0) groundRing(S, c, (3.5 + i) * RK, { pal, life: 0.6, w: 0.15 });
    if (i === 1) S.post({ shock: 0.7 * K, at: c });
    if (i % 2) return;
    const h = halo(S, { pal, life: 0.5, th: 0.03 }); h.mesh.position.copy(c); faceCam(S, h.mesh, 0); h.mesh.rotateX(rand(-0.8, 0.8)); h.mesh.rotateY(rand(-0.8, 0.8));
    h.fn = (f, k) => { f.mesh.scale.setScalar((0.6 + 2.4 * ease.out(k)) * RK); f.ero = 0.2 + k * 0.8; };
  });
  if (G) { S.post({ impact: 0.5, flash: 0.35, col: 0xbfeaff, blur: 0.7, wet: 1, at: c }); geyser(S, C.dh, 1.4, 10, 1.3, pal); S.setDim(0, 2.5); }
  wetAfter(C, 2.4 * (G ? 1.8 : 1));
  await C.wait(G ? 0.8 : 0.45); await C.back(0.2);
}

// ---------- Aqua Jet ----------
async function aquajet(C) {
  const S = C.S, A = C.A, G = C.surge, K = G ? 1.9 : 1, pal = G ? SW : W;
  if (G) { S.setDim(0.7); S.setVig(0.5); }
  C.camA(G ? { d: 1.8, ly: 0.8 } : { d: 1.05 });
  const ch = G ? 0.6 : 0.28; C.play('charge', ch);
  const R = clamp(Math.max(A.h * 0.55, Math.min(A.r, 1.6)), 0.8, 1.8) * (G ? 1.5 : 1);
  vortex(S, C.home, R * 1.1, A.h + 0.3 * K, ch + 0.15, { n: 3, w: 0.14 * K, pal, spin: 12, turns: 0.8, r1: R * 0.7 });
  crown(S, C.home, R * 1.6, 1 * K, { pal, life: 0.5 });
  if (G) { feed(S, C.mid(), 6, 3.5, ch, { r: 0.16, pal, from: (i) => C.home.clone().add(V(Math.cos(i * 1.05) * 3.5, 0, Math.sin(i * 1.05) * 3.5)) }); gather(S, C.mid(), 40, 4, { pal, over: 0.3 }); }
  await C.windup(ch, 0.7);
  C.play('attack', 0.5); snd('water'); snd('whoosh');
  const from = C.o.position.clone(), to = G ? C.at(C.dist + 3.5, -0.5, 0) : C.meleeSpot(-0.2, 0.4), fly = G ? 0.36 : 0.22;
  const L = 3.2 * K + A.r;
  const tail = () => C.mid().addScaledVector(C.dir, -L), nose = () => C.mid().addScaledVector(C.dir, R * 1.1);
  const life = fly + 0.3;
  // torpedo shell: open enough at the tail to keep the silhouette readable
  S.tube('water', { a: tail(), b: nose(), pal, life, r0: R * 0.15, r1: R, curve: 0.7, cap: 0.35, wob: [0.05, 2, 20, 0.3], flow: [2, 0.2, 0.8, 2.5], mask: [0, 0.75, 0, 0.4], ext: [0.15, 0.75, 0, 0], glow: 0.6, order: 12,
    fn: (f, k) => { f.path(tail(), nose()); f.ero = 0.05 + seg(f.t, fly, life) * 0.95; } });
  for (let i = 0; i < 3; i++) S.tube('water', { lo: true, a: tail(), b: nose(), pal, life, r: 0.12 * K, taper: 0.6, cap: 0.2, hel: [R * 0.6, R * 1.15, 1.5, 0], mask: [0, 0.4, 0, 0.5], glow: 0.7, fn: (f) => { f.path(tail(), nose()); f.u.uHel.value.w = i * 2.09 + f.t * 25; f.ero = seg(f.t, fly, life); } });
  const a0 = from.clone().setY(A.cy), b0 = to.clone().setY(A.cy);
  for (let i = 0; i < (G ? 4 : 2); i++) streak(S, a0, b0, { kind: i % 2 ? 'energy' : 'water', pal, r: (i % 2 ? 0.3 : 0.2) * K, life: fly + 0.3, len: 0.8, hel: [R * 0.4, R * 0.7, 0.6, i * 2.1], ease: ease.in });
  if (G) { C.cam(C.at(C.dist * 0.3, 15, 2), C.at(C.dist * 0.7, 0, 3.5), 52); } else C.camTwo({ d: 1, back: 0.2 });
  S.post({ blur: 0.5, at: C.target() });
  S.emit(fly, 160, () => drops(S, C.mid(), 1.4, 4, { up: 2, jit: R * 0.7, s: 0.06 * K }));
  for (let i = 0; i < 2; i++) S.after((i / 3) * fly, () => { ring(S, C.mid(), R * 1.8, { pal, face: C.dir, life: 0.25, w: 0.2 }); });
  let done = false;
  const strike = () => {
    done = true; if (!G) C.camD({ d: 1.25 });
    waterHit(C, G ? 2.2 : 1.15, pal); star(S, C.front(), 1.3 * K, { pal, life: 0.2 });
    if (G) { S.post({ impact: 0.6, flash: 0.4, col: 0xbfeaff, blur: 0.8, wet: 1, at: C.target() }); geyser(S, C.dh, 1.4, 10, 1.3, pal); for (let i = 0; i < 2; i++) S.after(i * 0.1, () => ring(S, C.target(), 4 + i * 1.5, { pal, face: C.dir, life: 0.5 })); }
  };
  await C.moveTo(to, fly, { e: ease.in, l1: 1.4, fn: (k) => { if (G && !done && C.o.position.distanceTo(from) > C.dist - 1) strike(); } });
  if (!done) strike();
  puddle(S, C.at(C.dist * 0.5), 1.3 * K, 3.5, { sx: 1 });
  wetAfter(C, 2.3 * (G ? 1.8 : 1));
  if (G) { S.setDim(0, 2.5); await C.wait(0.7); vortex(S, C.o.position, R, 3, 0.4, { pal }); await C.moveTo(C.home, 0.4, { hop: 2.5 }); crown(S, C.home, 1.8, 0.8); }
  else { await C.wait(0.25); await C.back(0.4, 0.8); }
}

// ---------- Surf ----------
async function surf(C) {
  const S = C.S, A = C.A, G = C.surge, pal = G ? SW : W;
  const H = G ? 10 : 5, Wd = G ? 18 : 11, rise = G ? 0.85 : 0.6, run = G ? 0.75 : 0.6;
  S.setDim(G ? 0.7 : 0.35); if (G) S.setVig(0.5);
  C.play('charge', rise); snd('water');
  const st = { f: -H * 1.3 - 1, h: 0.05, curl: 0, crash: 0 };
  const yaw = Math.atan2(C.dir.x, C.dir.z);
  const total = rise + run + 0.9;
  const wave = S.shape('wave', GEO.wave(), { pal, life: total, glow: G ? 0.6 : 0.3, flow: G ? [0.1, 0.07, 0.01, -0.6] : [0.18, 0.11, 0.01, -0.7], order: 8, fn: (f) => {
    f.mesh.position.copy(C.at(st.f)); f.mesh.rotation.y = yaw; f.u.uWaveP.value.set(Wd, Math.max(0.05, st.h), st.curl, st.crash);
  } });
  const crest = (x, up = 1, fw = 0.1) => { const e0 = clamp((Math.abs(x) - 0.5) / 0.5, 0, 1), env = 1 - e0 * e0 * (3 - 2 * e0), h = st.h * (0.04 + 0.96 * env); return C.at(st.f - x * x * Wd * 0.3 + h * fw, x * Wd, h * up); };
  // flood sheet under the wave
  puddle(S, C.at(0), 3, 4);
  S.emit(total - 0.4, G ? 200 : 120, () => { const q = crest(rand(-0.7, 0.7), 1, 0.1 + st.curl * 0.6); drops(S, q, 1.4, 4 + H * 0.8, { dir: C.dir.clone().add(V(0, 0.6, 0)), spread: 0.5, up: 2, s: 0.05 + H * 0.01, life: 1.3 }); });
  S.emit(total - 0.4, 14, () => mist(S, crest(rand(-0.7, 0.7), 0.05, 1.2), 1.4, { s: H * 0.16, a: 0.45, sp: 3 }));
  S.emit(total - 0.5, 8, () => mist(S, crest(rand(-0.6, 0.6), 1.02, 0.2), 1.4, { s: H * 0.1, a: 0.4, sp: 2 }));
  // foam streaks racing up the face
  

  const camR0 = C.at(C.dist + 5, 7, 1.5), camR1 = C.at(C.dist + (G ? 9 : 7), G ? 12 : 10, G ? 3 : 2);
  S.B.shift = 0;
  vortex(S, C.home, A.r + 0.5, A.h + 1, rise, { pal });
  groundRing(S, C.home, 8, { pal, life: 0.7 }); S.grassWave(C.home, 14, 1.2); S.ripple(C.home, 2);
  if (G) gather(S, C.mid(), 40, 4, { pal, over: 0.4 });
  await C.tw(rise, (k, t) => {
    st.h = H * k; st.curl = 0.5 * k; st.f += 0; C.o.position.y = (G ? 2.5 : 1.2) * k; C.lunge(-0.6 * k); S.shake(0.1 + 0.1 * k);
    S.camLock(camR0.clone().lerp(camR1, k), C.at(0, 0, lerp(1.5, H * 0.5, k)), G ? 58 : 52);
  }, ease.out);
  C.play('shoot', 0.8); C.lunge(1); snd('water'); if (G) { snd('rock'); S.post({ blur: 0.5, flash: 0.2, col: 0xaee4ff, at: crest(0) }); }
  const f0 = st.f, f1 = C.dist - H * 0.7;
  const y0 = C.o.position.y;
  await C.tw(run, (k, t) => {
    st.f = lerp(f0, f1, t * t * 0.6 + t * 0.4); st.curl = lerp(0.5, 1.05, t); S.shake(0.2);
    const m = ease.io(seg(t, 0, 0.5)); C.o.position.copy(C.at(lerp(0, st.f + H * 0.25, m), 0, lerp(y0, st.h * 1.05, ease.out(seg(t, 0, 0.45)))));
    S.camLock(camR1.clone().add(V(3 * t, 1.5 * t, 0)).addScaledVector(C.dir, t * 2), C.at(lerp(0, C.dist * 0.7, t), 0, H * 0.42), G ? 60 : 54);
  }, ease.lin);
  waterHit(C, G ? 2 : 1.5, pal);
  S.post({ impact: G ? 0.6 : 0, flash: G ? 0.4 : 0.15, col: 0xcff0ff, blur: 0.6, ab: 0.7, wet: 1, shock: 1, at: C.target() }); S.shake(G ? 1.5 : 1);
  S.grassWave(C.dh, 20, 1.3);
  for (let i = -2; i <= 2; i++) { const q = C.at(C.dist + rand(-0.5, 1.5), (i / 2) * Wd * 0.5, 0); S.after(Math.abs(i) * 0.05, () => { crown(S, q, H * 0.42, H * 0.4, { pal, life: 0.9 }); drops(S, q.clone().setY(1), 24, 10, { up: 7 + H * 0.5, s: 0.09, life: 1.5 }); mist(S, q.clone().setY(1), 2, { s: H * 0.22, sp: 5, l: 1.3, a: 0.4 }); }); }
  puddle(S, C.dh, Wd * 0.55, 5);
  if (G) geyser(S, C.dh, 1.6, 12, 1.3, pal);
  const back0 = C.o.position.clone();
  S.setDim(0, 2.5);
  await C.tw(0.9, (k, t) => {
    st.f = f1 + ease.out(t) * 4; st.crash = ease.out(seg(t, 0, 0.4)); st.h = H * (1 - 0.9 * ease.out(seg(t, 0, 0.7))); wave.ero = 0.1 + seg(t, 0, 0.6) * 0.9;
    C.o.position.lerpVectors(back0, C.home, ease.io(t)); C.lunge(1 - t);
    C.D.c.obj.position.y = Math.sin(Math.PI * t) * (G ? 1.5 : 0.7);
  }, ease.lin);
  wave.kill(); drips(C, 16, 1.8);
  glints(S, C.target().setY(2), 16, 4, { pal, over: 1 });
}

export const WATER_MOVES = { watergun, bubble: bubbleMove, waterpulse, aquajet, surf, hydropump };
export { vortex, orb, halo, feed };
