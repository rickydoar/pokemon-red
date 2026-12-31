// Effects for the moves that arrive with the rare Pokémon. An extension pack for src/hd/vfx/run.js.
import * as THREE from 'three';
import { GEO } from '../hd/vfx/geo.js';
import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL } from '../hd/vfx/stage.js';
import { snd, faceCam, towardCam, ring, groundRing, star, flare, glowAt, scorch, cracks, groundPatch, sparks, glints, dust, gather, smoke, leaves, slash, streak, pillar, chevrons, hitBurst } from '../hd/vfx/kit.js';
import { sigil, helices, aura, bolt, sweep, implode, camRight, camUp } from '../hd/battle/fx.js';
import { solids } from '../hd/battle/glyphs.js';
import { spirit, cutGeo, sprite, rays } from './vfx-props.js';

const DRAGON = [0x24108c, 0x6a44ff, 0x58d8ff, 0xf4f4ff];
const JADE = [0x0c5a6a, 0x20c8b0, 0x90ffe0, 0xf0fffa];
const EMBER = [0x5a0c6a, 0xc040e0, 0xff90e0, 0xfff0fa];
const PSY = [0x8a1070, 0xff48a8, 0xffa8e4, 0xfff0fa];
const VIOLET = [0x3a1890, 0x9a58ff, 0xd8b0ff, 0xffffff];
const STEEL = [0x3a4a80, 0x90b0f0, 0xe0ecff, 0xffffff];
const BUG = [0x4a6a08, 0xa8d820, 0xe8ff80, 0xfcffe8];
const RUSH = [0xa02a10, 0xff6a2a, 0xffc060, 0xfff6e0];
const HYPER = [0xc03a08, 0xff8a1a, 0xffd860, 0xffffff];

const _v = V();
const bodyK = (s) => clamp(s.h / 1.8, 0.9, 1.5);
const radOf = (s) => clamp(s.r, 0.7, 2);

// ---------- shared ----------
function open(C, pal, dim = 0.35) {
  const S = C.S; S.setDim(C.surge ? 0.7 : dim);
  if (!C.surge) return;
  S.setVig(0.45); gather(S, C.mid(), 40, 3.5, { pal, over: 0.3, s: 0.06 }); groundRing(S, C.home, 6, { pal, life: 0.6 });
}
function land(C, pal, p = C.target(), k = 1) {
  const S = C.S, hit = C.hit();
  S.post({ ab: 0.3 * k, blur: 0.25 * k, shock: 0.45 * k, at: p }); S.grassWave(p, 6 * k, 0.7); S.light(p, pal[1], 140);
  if (C.surge) {
    S.post({ impact: 0.6, flash: 0.35, col: pal[2], blur: 0.7, ab: 0.8, shock: 1, at: p }); S.shake(1.3);
    for (let i = 0; i < 3; i++) S.after(i * 0.08, () => { groundRing(S, p, 6 + i * 3, { pal, life: 0.7 }); ring(S, p, 4 + i * 1.5, { pal, face: 'cam', life: 0.45 }); });
    cracks(S, p, 4.5, { pal, glow: 2.5 }); S.grassWave(p, 16, 1.1); sparks(S, p, 50, 24, { pal, s: 0.07, l: 1.5 });
  }
  return hit;
}
const close = (C) => C.S.setDim(0, 3);
const motes = (S, p, n, sp, pal, o = {}) => { for (let i = 0; i < cnt(n); i++) S.P.add(SH.spark, p.clone().add(rdir(o.r || 0.3)), rdir(sp * rand(0.3, 1)).add(_v.set(0, sp * 0.4, 0)), { c: pal[2], c2: pal[1], s: rand(0.03, 0.06) * (o.s || 1), s1: 0.01, life: rand(0.5, 1.2) * (o.l || 1), drag: 2, g: -2.5, wob: 8, str: 0.03, I: 2.6, delay: rand(0, o.over || 0) }); };
const licks = (S, p, n, sp, pal, o = {}) => { for (let i = 0; i < cnt(n); i++) { const s = (o.s || 0.4) * rand(0.6, 1.3), v = rdir(sp * rand(0.3, 1)); v.y = Math.abs(v.y) + 1.2; if (o.dir) v.addScaledVector(o.dir, sp); S.P.add(SH.flame, p.clone().add(rdir(o.r || 0.3)), v, { c: pal[1], c2: pal[0], s, s1: s * 0.7, life: rand(0.35, 0.65), drag: 3, g: -4, str: 0.06, I: 1 }); } };
function bloom(S, p, r, pal, life = 0.6) {
  for (let i = 0; i < 2; i++) S.shape('fire', GEO.orb(), { pal, life: life * (1 - i * 0.25), flow: [2, 1.2, 0.2, -1.2], mask: [0, 0, 0, 0], ext: [i ? 0.35 : -0.05, 0, 0, 0], wob: [0, 1, 10, 0.9], lobe: [0, 0, 0, 1], order: 10 + i, fn: (f, k) => { f.mesh.position.copy(p); f.mesh.position.y += k * r * 0.6; f.mesh.rotation.x = -Math.PI / 2; f.mesh.scale.setScalar(r * (i ? 0.75 : 1) * (0.4 + 0.8 * ease.out(k))); f.ero = 0.05 + k * 0.9; } });
}
function column(S, p, r, h, dur, pal) {
  for (let i = 0; i < 2; i++) S.tube('fire', { a: V(p.x, 0, p.z), b: V(p.x, h * (1 - i * 0.3), p.z), pal, life: dur, r0: r * (1 + i * 0.4), r1: r * 0.7, wob: [r * 0.3, 1.5, 10, 0.8], lobe: [6, 0.3, r, i], flow: [2, 0.16, 0.5, -2], mask: [0, 0, 0.7, 0], ext: [0.3 - i * 0.4, 0.5, 0, 0], glow: 1.1, fn: (f, k) => { f.win(0, ease.out(seg(k, 0, 0.25))); f.ero = i * 0.25 + seg(k, 0.45, 1); } });
  glowAt(S, p, r * 6, { pal, ground: true, life: dur, glow: 0.8 });
}
// A hoop of energy that swells and fades.
function hoop(S, p, r0, r1, pal, life = 0.45, o = {}) {
  return S.shape('energy', GEO.torus(o.th || 0.04), { pal, life: life + (o.delay || 0), glow: 1, flow: [1, 4, 0, -1.5], mask: [0, 0, 0, 0.7], ext: [0, 0.85, 0, 0], order: 15, fn: (f) => {
    const d = o.delay || 0, k = seg(f.t, d, d + life); f.mesh.visible = k > 0; f.mesh.position.copy(p);
    if (o.face) f.mesh.lookAt(_v.copy(p).add(o.face)); else if (o.rot) f.mesh.rotation.set(o.rot[0] + f.t * (o.spin || 0), o.rot[1] + f.t * (o.spin || 0) * 0.7, o.rot[2]); else faceCam(S, f.mesh);
    f.mesh.scale.setScalar(Math.max(0.01, lerp(r0, r1, (o.ease || ease.out)(k)))); f.ero = seg(k, 0.4, 1) * 0.9;
  } });
}
// Where a gathered charge hangs: just ahead of the face, kept inside the frame.
function muzzle(C, ahead) {
  const p = C.face().addScaledVector(C.dir, ahead), along = (p.x - C.o.position.x) * C.dir.x + (p.z - C.o.position.z) * C.dir.z, min = Math.min(C.A.r, 1.5) * 0.6 + ahead;
  if (along < min) p.addScaledVector(C.dir, min - along);
  p.y = clamp(p.y, C.o.position.y + 0.5, C.o.position.y + Math.max(1, C.A.h * 0.8));
  return p;
}
// A glowing charge held at a moving point.
function charge(S, at, r, pal, life) {
  const g = sprite(S, 'orb', at(), { c: pal[1], life, I: 1.3, fn: (it, k) => { it.p.copy(at()); it.size = r * (0.3 + ease.out(k)) * (1 + Math.sin(it.t * 40) * 0.1); } });
  gather(S, at, 30, r * 3, { pal, over: life * 0.7, s: 0.05 });
  return g;
}
function dolly(C, dur, o = {}) {
  const S = C.S, z = (0.55 + C.sz * 0.35) * (C.surge ? 1.3 : 1) * (o.d || 1), c0 = C.at(-2.5, 8 * z, 2.0), c1 = C.at(C.dist * 0.3, 10.5 * z, 2.5);
  S.B.shift = 0; C.camOn = true;
  S.task(dur, (k) => { if (C.camOn) S.camLock(c0.clone().lerp(c1, ease.io(k)), C.at(C.dist * 0.55, 0, 1.4 + (o.ly || 0) + (C.surge ? 1.5 : 0)), 50); });
}
async function dash(C, spot, { w = 0.25, d = 0.22, hop = 0.4, pal, clip = d + 0.35 }) {
  const S = C.S; C.shot('chase');
  await C.windup(w, 0.6, (k) => C.A.c.flash(pal[1], k * 0.15)); C.A.c.flash();
  dust(S, C.o.position, 6, { r: 0.5, sp: 3, dir: C.dir.clone().negate() });
  snd('whoosh'); C.play('attack', clip); C.A.c.move = 1;
  const a = C.mid(), b = spot.clone().setY(C.A.cy + spot.y);
  for (let i = 0; i < 5; i++) { const o = V(rand(-0.8, 0.8), rand(-0.5, 0.7), 0); streak(S, a.clone().add(o), b.clone().add(o), { c1: a.clone().lerp(b, 0.5).add(o).add(V(0, hop * 2, 0)), pal, r: 0.1 * C.K, life: d + 0.25, len: 0.7, ease: ease.in }); }
  await C.moveTo(spot, d, { hop, e: ease.in, l1: 1.4 }); C.A.c.move = 0;
}
// Straight cut marks in the picture plane.
function gash(S, p, roll, len, w, pal, o = {}) {
  const d = o.delay || 0, life = o.life || 0.5;
  return S.shape('energy', o.straight ? cutGeo() : GEO.claw(), { pal, life: life + d, glow: 1.3, order: 27, depthTest: false, flow: [0.4, 0.7, 0, -1], mask: [1, 0.6, 0.1, 0.5], ext: [0, 0.95, 0, 0], fn: (f) => {
    const k = seg(f.t, d, d + life); f.mesh.visible = k > 0; f.mesh.position.copy(p); faceCam(S, f.mesh, roll);
    f.mesh.scale.set(len * w * (1.3 - k * 0.6), len * (0.2 + 0.8 * ease.out(seg(k, 0, 0.2))), 1); f.u.uMask.value.y = 0.3 + k * 0.7; f.ero = ease.in(seg(k, 0.3, 1));
  } });
}
function rakes(S, p, roll, K, pal, n = 3) {
  const q = towardCam(S, p, 0.8), R = camRight(S), U = camUp(S), ax = R.clone().multiplyScalar(Math.cos(roll)).addScaledVector(U, Math.sin(roll));
  for (let i = 0; i < n; i++) { const o = i - (n - 1) / 2; gash(S, q.clone().addScaledVector(ax, o * 0.5 * K), roll, (1.7 - Math.abs(o) * 0.3) * K, 1.5, pal, { delay: i * 0.03 }); }
  sparks(S, q, 20, 14, { pal, dir: R.multiplyScalar(Math.sin(roll)).addScaledVector(U, -Math.cos(roll)), spread: 0.5 });
}

// ---------- dragon ----------
function funnel(S, follow, r, h, dur, pal, pal2, n = 7) {
  for (let i = 0; i < n; i++) {
    const y0 = (i / n) * 0.5, ph = i * 2.4, rr = r * rand(0.85, 1.15);
    S.band('energy', { face: false, a: V(), b: V(0, 1, 0), pal: i % 3 ? pal : pal2, life: dur, r: 0.3 * rand(0.7, 1.3) * (r / 1.1), taper: 0.5, cap: 0.4, round: 0, hel: [rr * 0.5, rr * 1.7, 1.2, ph], flow: [0.4, 0.12, 0, -2.5], mask: [1, 0.6, 0.3, 0.7], ext: [0, 0.8, 0, 0], glow: 1,
      fn: (f, k) => { const q = follow(), g = ease.out(seg(k, 0, 0.3)); f.path(V(q.x, h * y0 * 0.4, q.z), V(q.x + Math.sin(f.t * 5 + i) * 0.35, h * (0.7 + y0 * 0.7), q.z)); f.u.uHel.value.w = ph + f.t * 14; f.u.uHel.value.x = rr * 0.5 * (0.4 + g * 0.6); f.u.uHel.value.y = rr * 1.7 * (0.4 + g * 0.6 + k * 0.3); f.win(seg(k, 0.7, 1), g); f.ero = seg(k, 0.6, 1) * 0.8; } });
  }
  S.shape('energy', GEO.cyl(2.2), { pal, life: dur, glow: 0.7, flow: [1, 1.5, 2.5, -0.8], mask: [0, 0.15, 0.5, 1.3], ext: [0, 0.45, 2, 0], fn: (f, k) => { const q = follow(), g = ease.out(seg(k, 0, 0.3)) + 0.01; f.mesh.position.set(q.x, 0, q.z); f.mesh.scale.set(r * 0.6 * g, h * g, r * 0.6 * g); f.ero = 0.15 + seg(k, 0.6, 1); } });
  const st = { x: follow().x, z: follow().z }; S.task(dur, () => { const q = follow(); st.x = q.x; st.z = q.z; });
  for (let i = 0; i < cnt(30); i++) S.P.add(i % 3 ? SH.shard : SH.glint, V(st.x, rand(0.1, h * 0.4), st.z), V(0, rand(1.5, 4) * (h / 4), 0), { orb: { get x() { return st.x; }, get z() { return st.z; }, r: r * 0.6, r1: r * 1.8, a: rand(0, TAU), w: -rand(8, 12) }, c: i % 2 ? pal[2] : pal2[1], s: rand(0.1, 0.2), s1: 0.08, life: dur * rand(0.6, 1), spin: 10, I: 1.2 });
  S.emit(dur * 0.8, 12, () => dust(S, follow(), 1.4, { r: r * 0.8, sp: 3, s: 0.5, a: 0.45, life: 0.7 }));
}
async function twister(C) {
  const S = C.S, G = C.surge, K = G ? 1.8 : 1, pal = DRAGON;
  open(C, pal, 0.3); C.camA({ d: 1.15 });
  C.play('shoot', 0.9, C.A, { windup: true });
  helices(S, C.home, radOf(C.A) + 0.5, C.A.h + 1, 0.6, pal, 3, 0.14, { spin: 12 });
  await C.windup(0.3, 0.3);
  snd('whoosh'); snd('dragon'); C.lunge(1);
  C.camTwo({ d: G ? 1.35 : 1, bias: 0.55, ly: G ? 2.5 : 0.8 });
  const a = C.at(1.3), pos = a.clone(), r = Math.max(1, Math.min(C.D.r, 1.8)) * K, h = Math.max(4.5, C.D.h * 2.4) * (G ? 1.8 : 1);
  funnel(S, () => pos, r, h, 1.6, pal, JADE, G ? 11 : 8);
  await C.tw(0.45, (k) => { pos.lerpVectors(a, C.dh, k); pos.x += Math.sin(k * 6) * 0.7 * (1 - k); }, ease.io);
  const p = C.target(), ok = land(C, pal, p);
  ring(S, p, 3 * K, { pal, face: 'cam' });
  if (G) for (const s of [-1, 1]) { const q = C.at(C.dist, s * 3.5); funnel(S, () => q, r * 0.55, h * 0.7, 1, pal, EMBER, 5); }
  for (let i = 0; i < 3; i++) S.after(0.1 + i * 0.2, () => bolt(S, p.clone().add(V(rand(-1, 1) * r, h * 0.6, 0)), p.clone().add(rdir(0.5)), { pal, r: 0.08, life: 0.15 }));
  const r0 = C.drot0.y;
  await C.tw(0.7, (k, t) => { if (ok) { C.D.c.obj.position.y = Math.sin(Math.PI * t) * (G ? 2.6 : 0.9); C.D.c.obj.rotation.y = r0 + ease.io(t) * TAU * (G ? 3 : 1); C.D.c.wobble = 0.6; } C.lunge(0); }, ease.lin);
  motes(S, p, 24, 6, pal, { r: 1 }); close(C);
  await C.back(0.2);
}

async function dragonbreath(C) {
  const S = C.S, G = C.surge, K = G ? 1.6 : 1, pal = DRAGON;
  open(C, pal, 0.45); C.camA({ d: 1.1 });
  C.play('charge', 0.45); charge(S, () => muzzle(C, 0.2), 0.8 * K, pal, 0.45);
  await C.windup(0.45, 0.45, (k) => { C.A.c.flash(pal[1], k * 0.15); S.light(C.mid(), pal[1], 100 * k); });
  C.A.c.flash(); C.play('shoot', 1.2); C.lunge(1.2); snd('dragon');
  const dur = G ? 1.2 : 0.95, total = dur + 0.35, travel = 0.2, b = C.front(0.1).addScaledVector(C.dir, 0.8), R = 1.15 * K;
  dolly(C, total);
  const env = (t) => [ease.in(seg(t, dur - 0.05, total)), ease.out(seg(t, 0, travel * 1.4))];
  let core;
  [[1.3, -0.3, 0.3, pal], [0.95, 0, 0.08, pal], [0.5, 0.35, 0, JADE]].forEach(([s, heat, e0, P], i) => {
    const f = S.tube('fire', { a: C.face(), b, pal: P, life: total, r0: 0.15 * K, r1: R * s, curve: 0.8, cap: 0.12, wob: [0.22 * K, 2.5, 16, 0.9], lobe: [5, 0.3, 0.8, i], flow: [i ? 1 : 2, 0.2, 0.3 * (i - 1), -3 - i * 0.5], mask: [0, 0.05, 0.4, 0], ext: [heat, 0.45, 0, 0], glow: 1, order: 9 + i,
      fn: (f) => { const [t0, t1] = env(f.t); f.path(C.face(), i === 2 ? C.face().lerp(b, 0.8) : b); f.win(t0, t1); f.ero = e0 + seg(f.t, dur, total) * 0.8; f.u.uLobe.value.w = f.t * 6; } });
    core ||= f;
  });
  for (let i = 0; i < 2; i++) S.band('energy', { a: C.face(), b, pal: i ? EMBER : JADE, life: total, r: 0.22 * K, taper: 0.4, cap: 0.2, round: 0, hel: [0.3, R * 1.5, 1.6, 0], flow: [0.5, 0.1, 0, -3], mask: [1, 0.5, 0.3, 0.8], ext: [0, 0.8, 0, 0], glow: 1.2, order: 13,
    fn: (f) => { const [t0, t1] = env(f.t); f.path(C.face(), b); f.win(t0, t1); f.u.uHel.value.w = i * 3.14 - f.t * 12; f.ero = seg(f.t, dur, total); } });
  S.emit(dur, 36 * K, () => { const q = core.at(rand(0.3, 1) * core.u.uWin.value.y); licks(S, q, 1.4, 5, pal, { dir: C.dir, s: 0.42 * K, r: R * 0.5 }); motes(S, q, 1.4, 4, JADE, { r: R * 0.6 }); });
  for (let i = 0; i < 5; i++) S.after(0.15 + i * 0.16, () => bolt(S, core.at(rand(0.3, 0.6)), core.at(rand(0.8, 1)).add(rdir(R)), { pal: JADE, r: 0.07, life: 0.14 }));
  glowAt(S, C.at(C.dist * 0.5), 7 * K, { pal, ground: true, life: total, glow: 0.4 });
  await C.wait(travel);
  land(C, pal, b, 1.4); bloom(S, C.front(), 1.6 * K, pal); star(S, b, 1.5 * K, { pal, glow: 0.7 }); S.shake(0.6);
  for (let i = 0; i < 3; i++) S.after(0.2 + i * 0.22, () => bloom(S, b.clone().add(rdir(0.5)), 1.2 * K, i % 2 ? JADE : pal, 0.5));
  if (G) column(S, C.dh, 1.6, 11, 1.4, pal);
  scorch(S, C.dh, 2.6 * K, 4, { pal });
  await C.tw(dur - travel, () => { S.shake(0.2 * K); if (C.landed) C.D.c.wobble = 0.9; S.light(b, pal[1], 150); }, ease.lin);
  motes(S, C.dh.clone().setY(0.4), 20, 2, pal, { r: 1.5, over: 1.2 });
  close(C); C.camOn = false; await C.back(0.3);
}

async function dragonclaw(C) {
  const S = C.S, G = C.surge, K = (G ? 1.6 : 1.1) * bodyK(C.D), pal = DRAGON;
  open(C, pal, 0.4);
  helices(S, C.home, radOf(C.A) + 0.4, C.A.h + 0.6, 0.5, pal, 3, 0.15, { spin: 12 });
  await dash(C, C.meleeSpot(0.6, 1.2), { w: 0.3, d: 0.24, hop: 1.0, pal });
  C.camD({ d: G ? 1.5 : 1.25 }); await C.wait(0.04);
  const p = C.target();
  // A spectral talon rakes down with each swipe.
  const swipe = (side, P) => {
    const R = camRight(S), U = camUp(S), q = towardCam(S, p, 1.0), from = q.clone().addScaledVector(R, side * 1.6 * K).addScaledVector(U, 1.6 * K), to = q.clone().addScaledVector(R, -side * 1.4 * K).addScaledVector(U, -1.3 * K);
    for (let i = -1; i <= 1; i++) spirit(S, 'talon', P, 0.32, (t, k) => {
      t.obj.position.lerpVectors(from, to, ease.out(k)).addScaledVector(R, i * 0.5 * K).addScaledVector(U, Math.abs(i) * 0.2 * K);
      faceCam(S, t.obj, -side * 0.8); t.obj.rotateY(side * 1.2); t.obj.scale.setScalar(1.3 * K); t.a = 1 - seg(k, 0.5, 1); t.ero = seg(k, 0.4, 1) * 0.8;
    });
    rakes(S, p, -side * 0.75, K, P); snd('blade');
  };
  swipe(1, pal); await C.wait(0.07);
  land(C, pal, p, 1.3); star(S, p, 1.3 * K, { pal, life: 0.2, glow: 0.7 }); licks(S, p, 8, 5, pal, { s: 0.4 * K });
  await C.wait(0.18);
  swipe(-1, JADE); if (C.landed) C.D.c.wobble = 1; S.shake(0.6); ring(S, p, 3 * K, { pal: JADE, face: 'cam', life: 0.35 });
  if (G) { for (let i = 0; i < 3; i++) { await C.wait(0.12); swipe(i % 2 ? -1 : 1, i % 2 ? EMBER : pal); S.shake(0.7); } column(S, C.dh, 1.5, 10, 1.1, pal); }
  motes(S, p, 24, 7, pal); dust(S, C.dh, 6, { s: 0.5 });
  close(C); await C.wait(G ? 0.5 : 0.35); await C.back(0.38, 0.7);
}

// A serpent of light with a dragon's head flies along a curve.
function serpent(C, cu, r, fly, pal, o = {}) {
  const S = C.S, life = fly + 0.25, len = o.len || 0.6, pts = [0, 0.33, 0.66, 1].map((t) => cu.getPoint(t));
  const c1 = cu.v1 || pts[1], c2 = cu.v2 || pts[2], head = (t) => clamp(t / fly, 0, 1);
  const body = S.tube('fire', { a: pts[0], b: pts[3], c1, c2, pal, life, r0: r * 0.2, r1: r * 0.7, curve: 0.6, taper: 0.3, cap: 0.05, wob: [r * 0.12, 2, 14, 0.35], flow: [1, 0.3, 0.2, 2.5], mask: [0, 0.4, 0, 0], ext: [-0.1, -0.3, 0, 0], glow: 1.1,
    fn: (f) => { const h = head(f.t); f.win(Math.max(0, h - len) + seg(f.t, fly, life) * len * 0.9, h); f.ero = seg(f.t, fly, life) * 0.8; } });
  for (let i = 0; i < 2; i++) S.band('energy', { a: pts[0], b: pts[3], c1, c2, pal: i ? JADE : EMBER, life, r: r * 0.3, taper: 0.6, cap: 0.2, round: 0, hel: [r * 1.6, r * 0.9, 2, i * 3.14], flow: [0.5, 0.1, 0, -3], mask: [1, 0.6, 0.2, 0.7], ext: [0, 0.8, 0, 0], glow: 1.2, order: 13,
    fn: (f) => { const h = head(f.t); f.win(Math.max(0, h - len * 1.1), h); f.u.uHel.value.w = i * 3.14 + f.t * 14; f.ero = seg(f.t, fly * 0.9, life); } });
  spirit(S, 'dragon', pal, fly + 0.12, (p) => {
    const h = head(p.t), at = cu.getPoint(h), d = cu.getTangent(Math.min(h, 0.98));
    p.obj.position.copy(at); p.obj.lookAt(_v.copy(at).add(d));
    p.obj.scale.setScalar(Math.max(0.01, r * 1.5 * ease.back(seg(p.t, 0, 0.15))));
    p.jaw = 0.25 + 0.45 * seg(h, 0.4, 0.85) - 0.6 * seg(p.t, fly - 0.03, fly + 0.05); p.ero = seg(p.t, fly, fly + 0.12);
  });
  S.emit(fly, 60, (k) => motes(S, cu.getPoint(k), 1.4, 2.5, pal, { r: r * 0.6, l: 0.6 }));
  return body;
}
async function dragonpulse(C) {
  const S = C.S, G = C.surge, K = G ? 1.6 : 1, pal = DRAGON;
  open(C, pal, 0.55); C.camA({ d: 1.15 });
  const ch = G ? 0.7 : 0.55, src = () => muzzle(C, 0.6);
  C.play('charge', ch); snd('surge');
  charge(S, src, 1.1 * K, pal, ch);
  sigil(S, C.home, radOf(C.A) + 1.6, pal, ch + 0.6, 3);
  helices(S, C.home, radOf(C.A) + 0.6, C.A.h + 1.5, ch + 0.3, pal, 3, 0.16 * K);
  for (let i = 0; i < 3; i++) S.after(i * 0.15, () => implode(S, src(), 2.4 * K, pal, 0.3));
  await C.windup(ch, 0.5, (k) => { C.A.c.flash(pal[1], k * 0.2); S.shake(0.1); S.light(C.mid(), pal[1], 130 * k); });
  C.A.c.flash(); C.play('shoot', 1.0); C.lunge(1.2); snd('dragon');
  const fly = 0.65, a = src(), b = C.front(0.2);
  dolly(C, fly + 0.9, { ly: 0.6, d: 1.05 });
  flare(S, a, 2 * K, { pal, life: 0.3, sx: 1.5 }); hoop(S, a, 0.4, 2.4 * K, pal, 0.4, { face: C.dir });
  S.post({ blur: 0.4, flash: 0.12, col: pal[2], at: a });
  const curve = (x, y) => new THREE.CubicBezierCurve3(a.clone(), a.clone().lerp(b, 0.3).add(V(x, y, 0)), a.clone().lerp(b, 0.7).add(V(-x * 0.8, y * 0.6, 0)), b.clone());
  serpent(C, curve(1.4, 2.4), 1.05 * K, fly, pal);
  if (G) for (const s of [-1, 1]) serpent(C, curve(s * 5, 4.5), 0.9, fly + 0.08, s > 0 ? JADE : EMBER);
  for (let i = 1; i < 4; i++) hoop(S, a.clone().lerp(b, i / 4), 0.5, 2 * K, pal, 0.4, { face: C.dir, delay: (fly * i) / 4 });
  C.recoil(0.5, 0.5);
  await C.wait(fly);
  land(C, pal, b, 1.8); snd('bighit'); S.shake(1);
  bloom(S, b, 2 * K, pal, 0.7); bloom(S, b, 1.4 * K, JADE, 0.5);
  star(S, b, 2 * K, { pal, glow: 0.8 }); sparks(S, b, 40, 18, { pal }); motes(S, b, 40, 9, pal, { r: 0.6 });
  for (let i = 0; i < 4; i++) S.after(i * 0.09, () => { ring(S, b, (2.6 + i * 0.8) * K, { pal: i % 2 ? JADE : pal, face: 'cam', life: 0.5, w: 0.16 }); if (!(i % 2)) groundRing(S, b, (4 + i) * K, { pal, life: 0.6 }); });
  hoop(S, b, 0.8, 3.5 * K, pal, 0.6, { rot: [1.2, 0.4, 0], spin: 3 }); hoop(S, b, 0.8, 3.5 * K, JADE, 0.6, { rot: [-1.0, 0.8, 0], spin: -3, delay: 0.08 });
  column(S, C.dh, 1.2 * K, G ? 12 : 6, 1.0, pal); scorch(S, C.dh, 2.8 * K, 4, { pal });
  await C.wait(G ? 0.8 : 0.6); close(C); C.camOn = false; await C.back(0.2);
}

// ---------- psychic ----------
async function psychic(C) {
  const S = C.S, G = C.surge, K = G ? 1.5 : 1, pal = PSY, D = C.D, o = D.c.obj;
  open(C, pal, 0.55); C.camA({ d: 1.1 });
  const ch = 0.5; C.play('charge', ch); snd('psychic');
  sigil(S, C.home, radOf(C.A) + 1.5, pal, ch + 0.8, 3);
  for (let i = 0; i < 3; i++) S.after(i * 0.14, () => ring(S, C.face(), 2.2 * K, { pal: i % 2 ? VIOLET : pal, face: 'cam', life: 0.45, w: 0.12 }));
  await C.tw(ch, (k) => { C.o.position.y = 0.5 * k; C.A.c.flash(pal[1], 0.2 * k); S.post({ ab: 0.25 * k, at: C.mid() }); }, ease.out);
  C.A.c.flash(); C.play('shoot', 1.2); C.lunge(1); snd('psychic');
  const a = C.face(), b = C.target();
  for (let i = 0; i < 6; i++) { const d = i * 0.05; S.shape('energy', GEO.torus(0.03), { pal: i % 2 ? VIOLET : pal, life: 0.4 + d, glow: 1, flow: [1, 4, 0, -1], mask: [0, 0, 0, 0.8], ext: [0, 0.85, 0, 0], fn: (f) => { const k = seg(f.t, d, d + 0.4); f.mesh.visible = k > 0; f.mesh.position.lerpVectors(a, b, k); f.mesh.lookAt(_v.copy(b).addScaledVector(C.dir, 5)); f.mesh.scale.setScalar(0.4 + k * 1.8 * K); f.ero = k * 0.6; } }); }
  C.camTwo({ d: 1, bias: 0.6 });
  await C.wait(0.35);
  C.camD({ d: G ? 1.9 : 1.5 });
  const R = Math.max(radOf(D), D.h * 0.55) + 0.5, lift = (G ? 1.8 : 1.3) * clamp(2.4 / D.h, 0.6, 1.1), hold = G ? 0.9 : 0.7, ok = !C.missed && !C.immune;
  const c = b.clone();
  sigil(S, C.dh, R + 1.5, pal, hold + 0.8, -4);
  const shell = S.shape('bubble', GEO.sphere(), { pal, life: hold + 0.2, glow: 1, order: 16, fn: (f) => { f.mesh.position.copy(c); const g = ease.back(seg(f.t, 0, 0.25)), sq = 1 - 0.25 * ease.in(seg(f.t, hold * 0.6, hold)); const w = Math.sin(f.t * 25) * 0.04; f.mesh.scale.set(R * g * sq * (1 + w) + 0.01, R * g * sq * (1 - w) + 0.01, R * g * sq + 0.01); f.op = 0.8; } });
  const gyros = [0, 1, 2].map((i) => S.shape('energy', GEO.torus(0.03), { pal: i % 2 ? VIOLET : pal, life: hold + 0.2, glow: 1.1, flow: [1, 4, 0, -1.5], mask: [0, 0, 0, 0.7], ext: [0, 0.85, 0, 0], fn: (f) => { f.mesh.position.copy(c); f.mesh.rotation.set(1 + i + f.t * 3, f.t * (4 + i) + i, 0); f.mesh.scale.setScalar(Math.max(0.01, R * (1.15 + i * 0.15) * ease.out(seg(f.t, 0, 0.3)) * (1 - 0.3 * seg(f.t, hold * 0.6, hold)))); } }));
  solids(S, G ? 16 : 9, hold + 0.5, (i, ob, k, t, N) => {
    const an = (i / N) * TAU + t * 2.5, up = ease.out(seg(t, 0, hold * 0.7)), out = ease.out(seg(t, hold, hold + 0.5)), rr = R + 1.2 + (i % 3) * 0.4 + out * 5;
    ob.position.set(C.dh.x + Math.cos(an) * rr, Math.max(0, lerp(0, 0.8 + ((i * 0.618) % 1) * (lift + D.h), up) - out * 2), C.dh.z + Math.sin(an) * rr);
    ob.rotation.set(t * 2 + i, t * 3 + i, i); ob.scale.setScalar((0.16 + (i % 3) * 0.07) * K * (1 - seg(k, 0.8, 1)));
  }, { col: [0xd8a0e8, 0xb090e0], glow: 0.35 });
  C.dFlash = true;
  await C.tw(hold, (k, t) => {
    const y = lift * ease.out(seg(t, 0, 0.6)) + Math.sin(t * 20) * 0.05; c.copy(b).setY(b.y + y);
    if (ok) { o.position.y = y; o.rotation.z = Math.sin(t * 30) * 0.08 * t; o.rotation.y = C.drot0.y + ease.io(t) * (G ? TAU : 0.6); D.c.flash(pal[1], 0.25 + 0.2 * Math.sin(t * 25)); }
    S.post({ ab: 0.2 + 0.3 * t, at: c }); S.light(c, pal[1], 120);
  }, ease.lin);
  shell.kill(); gyros.forEach((g) => g.kill());
  land(C, pal, c, 1.8); snd('bighit'); S.shake(1);
  star(S, c, 2 * K, { pal, glow: 0.8 }); flare(S, c, 3 * K, { pal, sx: 2, life: 0.35 });
  for (let i = 0; i < 5; i++) S.after(i * 0.07, () => ring(S, c, (2.5 + i * 0.9) * K, { pal: i % 2 ? VIOLET : pal, face: 'cam', life: 0.5, w: 0.12 }));
  hoop(S, c, R, R * 3, pal, 0.5, { rot: [Math.PI / 2, 0, 0] }); hoop(S, c, R, R * 2.6, VIOLET, 0.5, { rot: [1, 0.6, 0], delay: 0.06 });
  sparks(S, c, 40, 16, { pal, g: 0, l: 1.4 }); glints(S, c, 24, R * 2, { pal, over: 0.6 });
  for (let i = 0; i < cnt(40); i++) S.P.add(SH.shard, c, rdir(rand(5, 12) * K), { c: i % 2 ? pal[2] : VIOLET[1], s: 0.14, s1: 0.04, life: rand(0.5, 0.9), drag: 3, spin: 10, I: 1.4 });
  if (G) { pillar(S, C.dh, 1.8, 12, { pal, life: 1 }); rays(S, c, 6, pal[1], 1.2, 0.8); }
  const y0 = o.position.y, r1 = o.rotation.y;
  await C.tw(0.22, (k) => { o.position.y = y0 * (1 - k); o.rotation.z *= 0.7; o.rotation.y = lerp(r1, G ? C.drot0.y + TAU : C.drot0.y, k); D.c.flash(pal[1], 0.4 * (1 - k)); C.o.position.y = 0.5 * (1 - k); }, ease.in);
  if (ok) { dust(S, C.dh, 12, { r: R * 0.6, sp: 5, s: 0.6 }); groundRing(S, C.dh, 5 * K, { pal, life: 0.6 }); if (G) cracks(S, C.dh, 4, { pal }); S.shake(0.5); }
  close(C); await C.wait(G ? 0.6 : 0.4);
}

// ---------- blades ----------
async function slashMove(C) {
  const S = C.S, G = C.surge, K = (G ? 1.6 : 1.15) * bodyK(C.D), pal = G ? PAL.gold : STEEL;
  open(C, pal, 0.3); C.camA({ d: 1.05 });
  C.play('charge', 0.3);
  flare(S, C.mid().addScaledVector(C.dir, 0.6), 1.4, { pal, life: 0.3, sx: 1.8 }); snd('blade');
  await C.windup(0.3, 0.5);
  C.camTwo({ d: 1.05, bias: 0.6, back: 0.15 });
  snd('whoosh'); C.play('attack', 0.4);
  const to = C.at(C.dist + 2.6 + Math.min(C.A.r, 1.5), -1.0), a = C.mid(), b = to.clone().setY(C.A.cy);
  streak(S, a, b, { pal, r: C.A.h * 0.3, life: 0.5, len: 1.3, glow: 1 });
  for (let i = 0; i < 5; i++) { const o = rdir(0.8); streak(S, a.clone().add(o), b.clone().add(o), { pal, r: 0.05, life: 0.55, len: 1 }); }
  await C.moveTo(to, 0.14, { e: ease.lin, l1: 1.4 });
  dust(S, to, 8, { dir: C.dir, sp: 4, s: 0.5 });
  // A held breath, then the cut opens.
  C.camD({ d: G ? 1.5 : 1.25 }); await C.wait(0.03);
  const p = C.target(), q = towardCam(S, p, 0.8);
  gash(S, q, 1.15, 3.2 * K, 0.3, pal, { life: 0.4, straight: true });
  await C.wait(0.28);
  snd('blade'); gash(S, q, 1.15, 3 * K, 1.6, pal, { life: 0.55, straight: true });
  slash(S, q, 3 * K, { pal, roll: 1.15 + Math.PI / 2, w: 0.3, span: 2.2, life: 0.4 });
  land(C, pal, p, 1.4); hitBurst(S, p, 1.1 * K, pal, C.dir); S.post({ flash: 0.15 });
  if (G) for (let i = 0; i < 5; i++) { await C.wait(0.08); snd('blade'); gash(S, q, i * 1.3, 3 * K, 1.2, pal, { straight: true }); C.D.c.wobble = 1; S.shake(0.6); }
  if (!S.indoor) leaves(S, p, 10, 5);
  close(C); await C.wait(G ? 0.5 : 0.4);
  await C.back(0.4, 1.2);
}

async function xscissor(C) {
  const S = C.S, G = C.surge, K = (G ? 1.6 : 1.15) * bodyK(C.D), pal = BUG;
  open(C, pal, 0.35);
  // Scyther's own clip crosses its blades late, after two single cuts.
  const blades = C.A.c.hd && C.A.b?.m?.id === 'scyther';
  await dash(C, C.meleeSpot(0.7, 1.2), { w: 0.25, d: 0.2, hop: 0.6, pal, clip: blades ? 0.7 : undefined });
  C.camD({ d: G ? 1.5 : 1.25 }); await C.wait(0.04);
  const p = C.target(), q = towardCam(S, p, 0.9);
  if (blades) for (const s of [1, -1]) { snd('blade'); gash(S, q, s * 0.5, 1.8 * K, 0.8, pal, { life: 0.3 }); C.D.c.wobble = 0.6; await C.wait(0.14); }
  const cross = (rot, k, P) => {
    snd('blade');
    for (const [i, s] of [1, -1].entries()) {
      gash(S, q, rot + s * 0.785, 2.1 * k, 1.8, P, { life: 0.75, delay: i * 0.07, straight: true });
      gash(S, q, rot + s * 0.785, 2.4 * k, 0.6, STEEL, { life: 0.5, delay: i * 0.07, straight: true });
    }
  };
  cross(0, K, pal); await C.wait(0.08);
  land(C, pal, p, 1.5); star(S, p, 1.1 * K, { pal, n: 8, glow: 0.6, life: 0.2 });
  ring(S, p, 3 * K, { pal, face: 'cam', life: 0.4, w: 0.18 });
  const R = camRight(S), U = camUp(S);
  for (let i = 0; i < 4; i++) { const an = 0.785 + (i * Math.PI) / 2; sparks(S, q, 10, 16, { pal, dir: R.clone().multiplyScalar(Math.cos(an)).addScaledVector(U, Math.sin(an)), spread: 0.25 }); }
  if (G) for (let i = 1; i < 4; i++) { await C.wait(0.13); cross(i * 0.4, K * (1 + i * 0.15), i % 2 ? PAL.gold : pal); C.D.c.wobble = 1; S.shake(0.7); }
  leaves(S, p, 16 * K, 6, { cols: [0xa8d820, 0xe0f070, 0x6aa020] });
  close(C); await C.wait(G ? 0.5 : 0.4); await C.back(0.36, 0.8);
}

async function swordsdance(C) {
  const S = C.S, A = C.A, pal = [0x8a1c10, 0xff5a2a, 0xffb080, 0xfff0e8], R = radOf(A) + 1.0, n = 6, dur = 1.5, y = Math.max(A.cy, 0.9), sz = clamp(A.h / 1.8, 0.9, 1.4);
  S.setDim(0.35); C.camA({ d: 1.5, h: 0.6 });
  if (!C.play('taunt', 1.3)) C.play('charge', 1.2);
  snd('blade'); sigil(S, C.home, R + 0.8, pal, dur + 0.3, 4);
  for (let i = 0; i < n; i++) spirit(S, 'sword', i % 2 ? STEEL : pal, dur, (p, k) => {
    const t = p.t, inn = ease.back(seg(t, i * 0.05, i * 0.05 + 0.3)), pull = ease.in(seg(t, 1.05, 1.35)), an = (i / n) * TAU + t * 3 + t * t * 5, r = R * (1 - pull * 0.8);
    p.obj.position.set(C.home.x + Math.cos(an) * r, y - 0.6 * sz + Math.sin(t * 6 + i) * 0.15 + pull * 0.4, C.home.z + Math.sin(an) * r);
    p.obj.rotation.set(0, -an, 0); p.obj.rotateZ(0.5 * (1 - pull) + pull * 1.4);
    p.obj.scale.setScalar(Math.max(0.01, sz * inn * (1 - pull * 0.6))); p.ero = seg(t, 1.25, dur);
  });
  helices(S, C.home, R, A.h + 1, 1.3, pal, 3, 0.12, { spin: 10 });
  const r0 = C.rot0.y;
  await C.tw(1.25, (k, t) => { if (!A.c.hd) C.o.rotation.y = r0 + ease.io(t) * TAU * 2; A.c.flash(pal[1], t * 0.2); if (Math.random() < 0.3) glints(S, C.mid(), 2, R, { pal: STEEL }); }, ease.lin);
  C.o.rotation.y = r0; C.hit();
  if (C.connected) {
    snd('buff'); snd('blade'); const c = C.mid();
    flare(S, c, 1.8 * sz, { pal, sx: 1.8, glow: 0.8 }); ring(S, c, 3.5 * sz, { pal, face: 'cam' }); groundRing(S, C.home, 5, { pal, life: 0.6 });
    aura(S, C.home, radOf(A) + 0.4, A.h + 1.5, pal, 1.0, { a: 0.45 }); chevrons(S, A, true, pal, 8);
    sweep(S, C.home, radOf(A) + 0.4, 0.2, A.h + 0.5, pal, 0.6); sparks(S, c, 30, 12, { pal, g: -1 });
    S.post({ ab: 0.3, shock: 0.4, at: c });
  }
  close(C); await C.tw(0.5, (k) => A.c.flash(pal[1], 0.4 * (1 - k)));
}

// ---------- heavy hitters ----------
async function takedown(C) {
  const S = C.S, A = C.A, G = C.surge, K = G ? 1.7 : 1.2, pal = RUSH, R = clamp(Math.max(A.h * 0.55, Math.min(A.r, 1.6)), 0.8, 1.8) * (G ? 1.4 : 1);
  open(C, pal, 0.3); C.camA({ d: 1.15 });
  C.play('charge', 0.45);
  S.emit(0.45, 24, () => dust(S, C.o.position, 1.5, { r: 0.5, sp: 4, dir: C.dir.clone().negate(), s: 0.5 }));
  gather(S, C.mid(), 24, 2.5, { pal, over: 0.3 });
  await C.windup(0.45, 1.0, (k) => { A.c.flash(pal[1], k * 0.25); S.shake(0.12); });
  A.c.flash(); C.play('attack', 0.6); A.c.move = 1; snd('whoosh'); snd('rock');
  C.camTwo({ d: G ? 1.3 : 1, back: 0.25 });
  const fly = 0.28, to = C.meleeSpot(-0.1, 0.4), life = fly + 0.3;
  const tail = () => C.mid().addScaledVector(C.dir, -(3.5 * K + A.r)), nose = () => C.mid().addScaledVector(C.dir, R * 1.2);
  S.tube('energy', { a: tail(), b: nose(), pal, life, r0: R * 0.5, r1: R * 1.15, curve: 0.7, cap: 0.3, flow: [2, 0.25, 0.3, 3], mask: [0, 0.8, 0, 1.0], ext: [0, 0.4, 1, 0], glow: 0.8, order: 12, fn: (f) => { f.path(tail(), nose()); f.ero = 0.25 + seg(f.t, fly, life); } });
  for (let i = 0; i < 3; i++) S.band('energy', { a: tail(), b: nose(), pal, life, r: 0.18 * K, taper: 0.6, cap: 0.2, round: 0, hel: [R * 0.8, R * 1.2, 1.2, 0], glow: 1.1, fn: (f) => { f.path(tail(), nose()); f.u.uHel.value.w = i * 2.09 + f.t * 22; f.ero = seg(f.t, fly, life); } });
  S.emit(fly, 50, () => { dust(S, C.o.position, 1.5, { r: 0.6, sp: 3, s: 0.6 * K }); sparks(S, C.mid(), 2, 6, { pal }); });
  S.post({ blur: 0.5, at: C.target() });
  await C.moveTo(to, fly, { e: ease.in, l1: 1.4 }); A.c.move = 0;
  if (!G) C.camD({ d: 1.3 });
  const p = C.front(0.4); land(C, pal, p, 1.8); snd('bighit'); S.shake(1.1);
  hitBurst(S, p, 1.6 * K, pal, C.dir); hoop(S, p, 0.6, 4 * K, pal, 0.45, { face: C.dir, th: 0.06 });
  groundRing(S, C.dh, 6 * K, { pal, life: 0.6 }); cracks(S, C.dh, 2.8 * K, { pal, life: 3 });
  dust(S, C.dh, 16, { r: radOf(C.D) * 0.7, sp: 7 * K, s: 0.8 * K, life: 1.1 });
  solids(S, 10, 0.9, (i, ob, k, t) => { const an = i * 2.4, sp = 3 + (i % 4); ob.position.set(C.dh.x + Math.cos(an) * sp * t + C.dir.x * 3 * t, Math.max(0, (6 + (i % 3) * 2) * t - 12 * t * t), C.dh.z + Math.sin(an) * sp * t + C.dir.z * 3 * t); ob.rotation.set(t * 8 + i, t * 6, 0); ob.scale.setScalar(0.14 * K * (1 - seg(k, 0.7, 1))); });
  groundPatch(S, C.at(C.dist * 0.6), 1.6, [0x4a3a30, 0x7a6450, 0, 0], { a: 0.4, life: 2.5 });
  await C.moveTo(C.o.position.clone().addScaledVector(C.dir, -1.4), 0.3, { hop: 0.5, e: ease.out, l1: -0.4 });
  close(C); await C.wait(G ? 0.45 : 0.2); await C.back(0.4, 0.5);
}

async function hyperbeam(C) {
  const S = C.S, G = C.surge, K = G ? 1.5 : 1, pal = HYPER;
  S.setDim(0.7); S.setVig(0.45); open(C, pal, 0.7); C.camA({ d: 1.3 });
  const ch = 0.85, src = () => muzzle(C, 0.8 * K);
  C.play('charge', ch); snd('surge');
  charge(S, src, 1.5 * K, pal, ch);
  gather(S, src, 60, 5, { pal, over: ch * 0.8, life: 0.35, s: 0.06 });
  for (let i = 0; i < 5; i++) S.after(i * 0.15, () => implode(S, src(), 3.2 * K, pal, 0.3));
  for (let i = 0; i < 8; i++) { const an = (i / 8) * TAU, from = src().add(V(Math.cos(an) * 4, Math.sin(an) * 3, Math.sin(an * 2) * 2)); from.y = Math.max(0.2, from.y); streak(S, from, src(), { c1: from.clone().lerp(src(), 0.5).add(rdir(1.5)), pal, r: 0.12, life: ch, delay: i * 0.05, len: 0.6, ease: ease.in }); }
  sigil(S, C.home, radOf(C.A) + 2, pal, ch + 1.2, 4);
  S.emit(ch, 20, () => dust(S, C.home, 1.4, { r: radOf(C.A), sp: 4, s: 0.5 }));
  await C.windup(ch, 0.6, (k) => { C.A.c.flash(pal[1], k * 0.25); S.shake(0.1 + 0.15 * k); S.light(C.mid(), pal[1], 160 * k); });
  C.A.c.flash(); C.play('shoot', 1.5); C.lunge(1.3); snd('beam'); snd('bighit');
  const dur = 1.15, total = dur + 0.4, travel = 0.14, R = 1.3 * K, b = C.front(0).addScaledVector(C.dir, 1.5);
  dolly(C, total + 0.3, { d: 1.15, ly: 0.5 });
  S.post({ flash: 0.3, col: pal[2], blur: 0.7, ab: 0.6, at: src() });
  const env = (t) => [ease.in(seg(t, dur, total)), ease.out(seg(t, 0, travel * 1.3))];
  const th = (t) => (1 + Math.sin(t * 50) * 0.07 + 0.6 * Math.exp(-t * 9)) * (1 - 0.7 * seg(t, dur - 0.1, total));
  [[1.35, -0.45, 0.2], [1, -0.1, 0], [0.55, 0.4, 0]].forEach(([s, heat, e0], i) => S.tube('fire', { a: src(), b, pal, life: total, r0: R * 0.5 * s, r1: R * s, curve: 0.4, cap: 0.05, wob: [0.08, 3, 30, 0.35], flow: [2, 0.15, 0.4, -5], mask: [0, 0.03, 0.1, 0], ext: [heat, 0, 0, 0], glow: 1.3, order: 10 + i,
    fn: (f) => { const [t0, t1] = env(f.t), w = th(f.t); f.path(src(), b); f.win(t0, t1); f.rad(R * 0.5 * s * w, R * s * w); f.ero = e0 + seg(f.t, dur, total) * 0.8; } }));
  for (let i = 0; i < 3; i++) S.band('energy', { a: src(), b, pal: i === 1 ? VIOLET : pal, life: total, r: 0.25 * K, taper: 0.3, cap: 0.2, round: 0, hel: [R, R * 1.9, 1.5, 0], flow: [0.5, 0.1, 0, -4], mask: [1, 0.5, 0.3, 0.8], ext: [0, 0.8, 0, 0], glow: 1.3, order: 14,
    fn: (f) => { const [t0, t1] = env(f.t); f.path(src(), b); f.win(t0, t1); f.u.uHel.value.w = i * 2.09 - f.t * 16; f.ero = seg(f.t, dur, total); } });
  for (let i = 0; i < 8; i++) { const u = 0.08 + (i % 4) * 0.25; hoop(S, src().lerp(b, u), R, R * 3, pal, 0.4, { face: C.dir, delay: i * 0.12 }); }
  sprite(S, 'orb', src(), { c: pal[1], life: total, I: 1.3, fn: (it) => { it.p.copy(src()); it.size = 2 * K * th(it.t); } });
  glowAt(S, C.at(C.dist * 0.5), 9 * K, { pal, ground: true, life: total, glow: 0.6 });
  S.emit(dur, 80, () => { const q = src().lerp(b, rand(0.1, 1)); sparks(S, q, 1.5, 8, { pal, dir: C.dir, g: 0 }); });
  await C.wait(travel);
  land(C, pal, b, 2); S.post({ impact: G ? 0.5 : 0, flash: 0.3, col: pal[2], blur: 0.7, ab: 0.8, shock: 1, at: b }); S.shake(1.4);
  star(S, b, 3 * K, { pal, glow: 0.9 }); bloom(S, b, 2.4 * K, pal, 0.8);
  for (let i = 0; i < 5; i++) S.after(0.15 + i * 0.18, () => { bloom(S, b.clone().add(rdir(1.2)), 1.6 * K, pal, 0.5); ring(S, b, (3.5 + i * 0.6) * K, { pal, face: 'cam', life: 0.45, w: 0.18 }); sparks(S, b, 16, 18, { pal }); });
  cracks(S, C.dh, 4 * K, { pal, glow: 2.5 }); scorch(S, C.dh, 3.5 * K); scorch(S, C.at(C.dist * 0.6), 2 * K);
  await C.tw(dur - travel, (k, t) => { S.shake(0.45); if (C.landed) C.D.c.wobble = 1; S.light(b, pal[1], 160); C.o.position.copy(C.home).addScaledVector(C.dir, -0.6 - t * 0.6); }, ease.lin);
  column(S, C.dh, 1.8 * K, G ? 14 : 10, 1.2, pal); snd('bighit'); S.shake(1.2);
  for (let i = 0; i < 3; i++) S.after(i * 0.1, () => groundRing(S, C.dh, 6 + i * 3, { pal, life: 0.7 }));
  dust(S, C.dh, 16, { r: 1.5, sp: 9, s: 1, life: 1.3 }); smoke(S, C.target(), 8, { s: 1.1, r: 1.2, over: 0.6 }); motes(S, C.target(), 50, 10, pal, { r: 1 });
  S.grassWave(C.dh, 16, 1.1); close(C);
  await C.wait(0.6); C.camOn = false; await C.back(0.35);
}

export const MOVES = { twister, dragonbreath, dragonclaw, dragonpulse, psychic, slash: slashMove, xscissor, swordsdance, takedown, hyperbeam };
export function prewarm(S, ids) {
  sprite(S, 'orb', V(), { life: 0.1 }); sprite(S, 'rays', V(), { life: 0.1 });
  if (ids.some((i) => i === 'dragonpulse' || i === 'dragonclaw' || i === 'swordsdance')) { spirit(S, 'dragon', DRAGON, 1); spirit(S, 'talon', DRAGON, 1); spirit(S, 'sword', DRAGON, 1); }
}
