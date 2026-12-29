import * as THREE from 'three';
import { GEO } from './geo.js';
import { V, TAU, cnt, seg, rdir, ease, clamp, rand, SH, PAL, CARD } from './stage.js';
import { snd, faceCam, towardCam, ring, groundRing, star, flare, glowAt, scorch, cracks, groundPatch, sparks, glints, dust, gather, embers, flames, smoke, leaves, fireBurst, fireBloom, burn, slash, streak, pillar, chevrons, hitBurst } from './kit.js';


const F = PAL.fire;

// Shared Surge dressing for the non-water moves.
function surgeOn(C, pal) { if (!C.surge) return; C.S.setDim(0.65); C.S.setVig(0.45); gather(C.S, C.mid(), 40, 3.5, { pal, over: 0.3, s: 0.06 }); groundRing(C.S, C.home, 6, { pal, life: 0.6 }); }
function surgeHit(C, pal, p = C.target(), beam = true) {
  if (!C.surge) return; const S = C.S;
  S.post({ impact: 0.6, flash: 0.35, col: pal[2], blur: 0.7, ab: 0.8, shock: 1, at: p }); S.shake(1.3);
  for (let i = 0; i < 3; i++) S.after(i * 0.08, () => { groundRing(S, p, 6 + i * 3, { pal, life: 0.7 }); ring(S, p, 4 + i * 1.5, { pal, face: 'cam', life: 0.45 }); });
  cracks(S, p, 4.5, { pal, glow: 2.5 });
  if (beam) { pillar(S, p, 1.8, 12, { pal, life: 0.9, glow: 1.3 }); dust(S, V(p.x, 0, p.z), 14, { r: 1.5, sp: 8, s: 1, life: 1.2 }); } S.grassWave(p, 16, 1.1);
  sparks(S, p, 50, 24, { pal, s: 0.07, l: 1.5 });
  S.setDim(0, 2.5);
}
function hitPost(C, p, k = 1) { C.S.post({ ab: 0.3 * k, blur: 0.25 * k, shock: 0.4 * k, at: p }); C.S.grassWave(p, 5 * k, 0.6); }

// ---------- fire ----------
function fireball(S, r, life) {
  // comet: head leads, tail streams behind. Caller sets head and dir.
  const f = S.tube('fire', { a: V(), b: V(0, 0, 1), life, r0: r * 0.2, r1: r, curve: 0.8, taper: 0.3, cap: 0.3, wob: [r * 0.2, 1.5, 14, 0.6], flow: [1, 0.45, 0.2, 2.4], mask: [0, 0.85, 0, 0], ext: [-0.35, -0.6, 0, 0], glow: 1 });
  f.place = (h, d, L = r * 5) => f.path(h.clone().addScaledVector(d, -L), h.clone().addScaledVector(d, r));
  f.mesh.visible = false; return f;
}
function firePillar(S, p, r, h, dur) {
  for (let i = 0; i < 2; i++) S.tube('fire', { a: V(p.x, 0, p.z), b: V(p.x, h * (1 - i * 0.3), p.z), life: dur, r0: r * (1 + i * 0.4), r1: r * 0.7, wob: [r * 0.3, 1.5, 10, 0.8], lobe: [6, 0.3, r, i], flow: [2, 0.16, 0.5, -2], mask: [0, 0, 0.7, 0], ext: [0.3 - i * 0.4, 0.5, 0, 0], glow: 1.1, fn: (f, k) => { f.win(0, ease.out(seg(k, 0, 0.25))); f.ero = i * 0.25 + seg(k, 0.45, 1); } });
  for (let i = 0; i < 2; i++) S.tube('fire', { lo: true, a: V(p.x, 0, p.z), b: V(p.x, h * 0.8, p.z), life: dur, r: r * 0.35, taper: 0.5, cap: 0.5, hel: [r * 1.3, r * 1.8, 0.8, 0], mask: [0, 0.5, 0.6, 0], ext: [0.1, 0.3, 0, 0], flow: [1, 0.3, 0, -2], fn: (f, k) => { f.u.uHel.value.w = i * 3.14 + f.t * 8; f.win(seg(k, 0.5, 1), ease.out(seg(k, 0, 0.4))); } });
  glowAt(S, p, r * 6, { pal: F, ground: true, life: dur, glow: 1 });
}
async function ember(C) {
  const S = C.S, G = C.surge;
  surgeOn(C, F); C.camA({ d: G ? 1.4 : 1 });
  const ch = G ? 0.55 : 0.3; C.play('charge', ch);
  gather(S, () => C.face(), 16, 1.3, { pal: F, over: ch * 0.5 });
  S.emit(ch, 30, () => embers(S, C.face(), 1.4, 2, { l: 0.5 }));
  await C.windup(ch, 0.35, (k) => { C.A.c.flash(0xff6020, k * 0.12); S.light(C.face(), 0xff7020, 60 * k); });
  C.A.c.flash(); C.play('shoot', 0.8); C.lunge(1); snd('fire');
  const { p, look } = C.camTwo({ d: G ? 1.2 : 0.95, bias: 0.45, ly: G ? 1.5 : 0 }); C.cam(p.clone().addScaledVector(C.dir, 1.5), look, 46, false, 2);
  const n = G ? 9 : 4, fly = G ? 0.55 : 0.38, gap = G ? 0.07 : 0.11, r = G ? 0.6 : 0.38;
  const a = C.face();
  flare(S, a, 1, { pal: F, life: 0.2 });
  for (let i = 0; i < n; i++) {
    const b = C.front(0.3).add(i ? rdir(0.6 * (G ? 2 : 1)) : V());
    const c = a.clone().lerp(b, 0.5).add(V(rand(-1.5, 1.5) * (G ? 4 : 1), (G ? rand(3, 7) : rand(0.6, 2)), 0));
    const cu = new THREE.QuadraticBezierCurve3(a.clone(), c, b);
    const f = fireball(S, r * (i ? 0.85 : 1.1), fly + i * gap); let acc = 0;
    f.fn = (f, k, dt) => {
      const t = seg(f.t, i * gap, i * gap + fly); f.mesh.visible = t > 0; if (t <= 0) return;
      const h = cu.getPoint(t), d = cu.getTangent(Math.min(t, 0.99)); f.place(h, d, Math.min(r * 6, 0.3 + t * 8));
      acc += dt * 40; while (acc > 1) { acc--; embers(S, h, 1.4, 1.5, { l: 0.5, r: r * 0.5 }); }
      if (k >= 1) {
        if (i === 0) { C.hit(); fireBurst(S, b, G ? 1.8 : 1); hitPost(C, b); if (G) { surgeHit(C, F, b, false); firePillar(S, C.dh, 1.4, 9, 1.2); } }
        else { flames(S, b, 6, 4, { s: 0.4 * (G ? 1.8 : 1) }); embers(S, b, 8, 5); star(S, b, 0.9 * (G ? 1.8 : 1), { pal: F, life: 0.2 }); C.D.c.wobble = 0.8; if (G) fireBurst(S, b, 0.8); }
      }
    };
  }
  C.recoil(0.3, 0.5);
  await C.wait(fly + (n - 1) * gap);
  scorch(S, C.dh, G ? 4 : 1.8); burn(S, C.dh, G ? 2.5 : 1.1, 2.2, G ? 8 : 4);
  await C.wait(G ? 0.6 : 0.25); await C.back(0.2);
}
async function flamethrower(C) {
  const S = C.S, G = C.surge, K = G ? 1.7 : 1;
  S.setDim(G ? 0.7 : 0.45); surgeOn(C, F);
  C.camA({ d: 1.15, h: -0.3, fov: 44 }); C.play('charge', 0.55);
  gather(S, () => C.face(), 36, 2.6, { pal: F, over: 0.3 });
  S.emit(0.55, 40, () => flames(S, C.home.clone().add(V(rand(-1, 1) * C.A.r, 0.2, rand(-1, 1) * C.A.r)), 1.4, 2, { s: 0.35 }));
  glowAt(S, C.home, 4, { pal: F, ground: true, life: 0.8 });
  await C.windup(0.55, 0.5, (k) => { C.A.c.flash(0xff6020, k * 0.15); S.shake(0.08); S.light(C.mid(), 0xff7020, 120 * k); });
  C.A.c.flash(); C.play('shoot', 1.3); C.lunge(1.2); snd('fire');
  const c0 = C.at(-3, 8 * C.sz * (G ? 1.4 : 1), 2.2), c1 = C.at(C.dist * 0.3, 12 * C.sz * (G ? 1.35 : 1), 2.8); let on = true; S.B.shift = 0;
  const dur = G ? 1.3 : 1.1, total = dur + 0.35, travel = 0.2;
  S.task(total, (k) => { if (on) S.camLock(c0.clone().lerp(c1, ease.io(k)), C.at(C.dist * 0.55, 0, 1.4 + (G ? 2.2 : 0)), 50); });
  const b = C.front(0.1).addScaledVector(C.dir, 0.8), R = 1.25 * K;
  const env = (t) => [ease.in(seg(t, dur - 0.05, total)), ease.out(seg(t, 0, travel * 1.4))];
  let core;
  [[1.35, -0.3, 0.3, 9], [1, 0.0, 0.08, 10], [0.55, 0.4, 0, 11]].forEach(([s, heat, e0, order], i) => {
    const f = S.tube('fire', { a: C.face(), b, life: total, r0: 0.15 * K, r1: R * s, curve: 0.8, cap: 0.12, wob: [0.25 * K, 2.5, 16, 1.0], lobe: [5, 0.3, 0.8, i], flow: [i ? 1 : 2, 0.2, 0.3 * (i - 1), -3 - i * 0.5], mask: [0, 0.05, 0.4, 0], ext: [heat, 0.45, 0, 0], glow: 1, order,
      fn: (f) => { const [t0, t1] = env(f.t); const m0 = C.face(), e = i === 2 ? m0.clone().lerp(b, 0.75) : b.clone().add(V(0, 0.6 * K, 0)); f.path(m0, e, m0.clone().lerp(e, 0.6).add(V(0, -0.3, 0))); f.win(t0, t1); f.ero = e0 + seg(f.t, dur, total) * 0.8; f.u.uLobe.value.w = f.t * 6; } });
    core ||= f;
  });
  // tongues peeling upward off the stream
  for (let i = 0; i < 14 * K; i++) S.after(0.1 + (i / (14 * K)) * (dur - 0.2), () => { const q = core.at(rand(0.35, 0.95)); const e = q.clone().addScaledVector(C.dir, rand(1.5, 3)).add(V(rand(-1, 1) * R, rand(1, 2.2) * K, 0)); streak(S, q, e, { kind: 'fire', c1: q.clone().lerp(e, 0.5).add(V(0, -0.4, 0)), r: 0.4 * K, life: 0.4, len: 0.9, flow: [1, 0.4, 0, -2] }); });
  for (let i = 0; i < 4; i++) S.after(travel + 0.2 + i * 0.22, () => fireBloom(S, b.clone().add(rdir(0.5)), 1.3 * K, 0.55));
  S.emit(dur, 30 * K, () => { const q = core.at(rand(0.3, 1) * core.u.uWin.value.y); flames(S, q, 1.4, 5, { dir: C.dir, s: 0.45 * K, r: R * 0.5 }); embers(S, q, 1.4, 4, { r: R * 0.6 }); });
  S.post({ blur: 0.4, flash: 0.12, col: 0xffb060, at: C.face() });
  glowAt(S, C.at(C.dist * 0.5), 7 * K, { pal: F, ground: true, life: total, glow: 0.4 });
  await C.wait(travel);
  C.hit(); fireBurst(S, C.front(), 1.5 * K); hitPost(C, b, 1.6); S.shake(0.7); surgeHit(C, F, b, false);
  if (G) { S.setDim(0.6); firePillar(S, C.dh, 1.6, 11, 1.5); }
  scorch(S, C.dh, 2.8 * K); scorch(S, C.at(C.dist * 0.7), 1.6 * K);
  await C.tw(dur - travel, (k, t) => { S.shake(0.22 * K); C.D.c.wobble = 0.9; S.light(b, 0xff7020, 160); C.o.position.copy(C.home).addScaledVector(C.dir, -0.6); }, ease.lin);
  burn(S, C.dh, 1.8 * K, 2.6, G ? 9 : 6); smoke(S, C.target(), 5, { s: 0.9, over: 0.8 });
  S.setDim(0, 4); on = false;
  await C.back(0.35);
}

// ---------- physical ----------
async function approach(C, spot, { w = 0.25, d = 0.25, hop = 0.4, pal = PAL.hit, trail = true } = {}) {
  const S = C.S;
  C.shot('chase');
  await C.windup(w, 0.6);
  dust(S, C.o.position, 6, { r: 0.5, sp: 3, dir: C.dir.clone().negate() });
  snd('whoosh'); C.play('attack', d + 0.35); C.A.c.move = 1;
  const a = C.mid(), b = spot.clone().setY(C.A.cy);
  if (trail) for (let i = 0; i < 4; i++) { const o = V(rand(-0.7, 0.7), rand(-0.5, 0.6), 0); streak(S, a.clone().add(o), b.clone().add(o), { c1: a.clone().lerp(b, 0.5).add(o).add(V(0, hop * 2, 0)), pal, r: 0.08 * C.K, life: d + 0.25, len: 0.7, ease: ease.in, glow: 0.6 }); }
  await C.moveTo(spot, d, { hop, e: ease.in, l1: 1.4 });
  C.A.c.move = 0;
}
async function tackle(C) {
  const S = C.S, G = C.surge, pal = G ? PAL.gold : PAL.hit, K = C.K;
  surgeOn(C, pal);
  await approach(C, C.meleeSpot(0, 0.5), { w: G ? 0.45 : 0.28, d: 0.24, hop: G ? 2.5 : 0.35, pal });
  C.camD({ d: G ? 1.5 : 1 });
  const p = C.front(0.5); C.hit(); hitBurst(C.S, p, 1.1 * K, pal, C.dir); hitPost(C, p); surgeHit(C, pal);
    dust(S, C.dh, 10, { r: C.D.r * 0.7, sp: 4 * K, s: 0.55 * K });
  groundPatch(S, C.dh.clone().addScaledVector(C.dir, 0.6), 1.3 * K, [0x4a3a30, 0x7a6450, 0, 0], { a: 0.4, life: 2.5 });
  const q = C.o.position.clone().addScaledVector(C.dir, -0.9);
  await C.moveTo(q, 0.22, { hop: 0.3, e: ease.out, l1: -0.3 });
  await C.wait(G ? 0.4 : 0.12);
  await C.back(0.38, 0.5);
}
function claws(C, p, roll, K, pal, n = 3) {
  const S = C.S, q = towardCam(S, p, 0.8);
  const right = V(1, 0, 0).applyQuaternion(S.cam.quaternion), up = V(0, 1, 0).applyQuaternion(S.cam.quaternion);
  const ax = right.clone().multiplyScalar(Math.cos(roll)).addScaledVector(up, Math.sin(roll));
  for (let i = 0; i < n; i++) {
    const o = i - (n - 1) / 2, d = i * 0.035, pos = q.clone().addScaledVector(ax, o * 0.42 * K), len = (1.5 - Math.abs(o) * 0.3) * K;
    S.shape('energy', GEO.claw(), { pal, life: 0.5 + d, glow: 1.2, order: 27, depthTest: false, flow: [0.4, 0.7, 0, -1], mask: [1, 0.6, 0.1, 0.5], ext: [0, 0.95, 0, 0], fn: (f) => {
      const k = seg(f.t, d, d + 0.5); f.mesh.visible = k > 0; f.mesh.position.copy(pos); faceCam(S, f.mesh, roll);
      const g = ease.out(seg(k, 0, 0.2)); f.mesh.scale.set(len * (1.3 - k * 0.6), len * (0.2 + 0.8 * g), 1); f.u.uMask.value.y = 0.3 + k * 0.7; f.ero = ease.in(seg(k, 0.3, 1));
    } });
  }
  const dn = right.clone().multiplyScalar(Math.sin(roll)).addScaledVector(up, -Math.cos(roll));
  sparks(S, q, 18, 12, { pal, dir: dn, spread: 0.5 });
}
async function scratch(C) {
  const S = C.S, G = C.surge, pal = G ? PAL.red : PAL.claw, K = G ? 1.8 : 1.1 * clamp(C.D.h / 1.8, 0.9, 1.4);
  surgeOn(C, pal);
  await approach(C, C.meleeSpot(0.5, 1.1), { w: 0.22, d: 0.24, hop: 0.7, pal });
  C.camD({ d: G ? 1.4 : 0.95, x: 0.7, f: 0.85 });
  await C.wait(0.04); // let the camera settle on the cut
  const p = C.target();
  snd('grass'); claws(C, p, -0.6, K, pal);
  await C.wait(0.06); C.hit(); star(S, p, 0.9 * K, { pal, life: 0.18, glow: 0.6 }); hitPost(C, p);
  if (G) {
    surgeHit(C, pal);
    for (let i = 1; i < 4; i++) { await C.wait(0.13); snd('grass'); claws(C, p.clone().add(rdir(0.4)), i % 2 ? 0.7 : -0.9 + i * 0.2, K, pal); C.D.c.wobble = 1; S.shake(0.6); }
    slash(S, p, 4, { pal, roll: 0.8, w: 0.3 }); slash(S, p, 4, { pal, roll: 2.3, w: 0.3, flip: true });
  }
  if (!S.indoor) leaves(S, C.dh.clone().setY(0.3), 6, 3);
  dust(S, C.dh, 5, { s: 0.45 });
  await C.wait(G ? 0.5 : 0.35);
  await C.back(0.36, 0.5);
}
async function quickattack(C) {
  const S = C.S, G = C.surge, pal = PAL.quick, K = C.K;
  surgeOn(C, pal); C.camA({ d: 1.1 });
  await C.windup(0.2, 0.5, (k) => C.A.c.flash(0x9cc0ff, k * 0.2));
  flare(S, C.mid(), 1.6, { pal, life: 0.2 });
  C.camTwo({ d: 1.05, bias: 0.5, back: 0.15 });
  snd('whoosh'); C.play('attack', 0.5);
  const pts = G ? [C.at(2, -3), C.at(3.5, 3), C.at(5, -3), C.at(6.5, 2.5), C.at(C.dist + 2.5, 0)] : [C.at(C.dist * 0.35, -2.2), C.at(C.dist * 0.65, 1.2), C.meleeSpot(0, 0.3)];
  for (let i = 0; i < pts.length; i++) {
    const a = C.mid(), b = pts[i].clone().setY(C.A.cy), d = G ? 0.08 : 0.07;
    streak(S, a, b, { pal, r: C.A.h * 0.35 * K, life: 0.45, len: 1.2, glow: 1.2 });
    for (let j = 0; j < 3; j++) { const o = rdir(0.6); streak(S, a.clone().add(o), b.clone().add(o), { pal, r: 0.06, life: 0.5, len: 1 }); }
    dust(S, C.o.position, 3, { s: 0.4, r: 0.3 });
    ring(S, a, 1.3, { pal, face: b.clone().sub(a).normalize(), life: 0.25, w: 0.2 });
    await C.moveTo(pts[i], d, { e: ease.lin, l1: 1.4 });
  }
  C.A.c.flash();
  if (!G) C.camD();
  const p = C.target(); C.hit(); hitBurst(S, p, 1.1 * K, pal, C.dir); hitPost(C, p, 1.2); surgeHit(C, pal);
  slash(S, p, 2.2 * K, { pal, roll: 1.4, span: 1.6, w: 0.2, life: 0.35 });
  if (G) for (let i = 0; i < 6; i++) S.after(i * 0.06, () => { const d = rdir(5); streak(S, p.clone().sub(d), p.clone().add(d), { pal, r: 0.35, life: 0.35, len: 1 }); star(S, p.clone().add(rdir(0.8)), 1.5, { pal, life: 0.2 }); });
  dust(S, C.dh, 8, { dir: C.dir, sp: 5, s: 0.5 });
  glints(S, C.at(C.dist * 0.5, 0, 1), 10, 3, { pal, over: 0.6 });
  await C.wait(G ? 0.6 : 0.4);
  streak(S, C.mid(), C.home.clone().setY(C.A.cy), { pal, r: 0.3, life: 0.4, len: 0.8 });
  await C.back(0.3, 0.3);
  dust(S, C.home, 5, { s: 0.4 });
}
const FEATHER = [0xfff6e6, 0xe8c898, 0xc89868];
async function wingattack(C) {
  const S = C.S, G = C.surge, pal = PAL.wing, K = G ? 1.8 : 1.15;
  surgeOn(C, pal);
  C.camTwo({ d: 1.05, ly: 0.8, back: 0.4 });
  await C.windup(0.2, 0.4);
  snd('whoosh'); C.play('attack', 0.8); C.A.c.move = 1;
  dust(S, C.home, 8, { sp: 5 }); leaves(S, C.mid(), 6, 3, { sh: SH.feather, cols: FEATHER, s: 0.18 });
  const a = C.o.position.clone(), b = C.meleeSpot(0.2, 1.0).setY(0.6), c = a.clone().lerp(b, 0.5).add(V(-2.5, 5 * (G ? 1.5 : 1), 0));
  const cu = new THREE.QuadraticBezierCurve3(a, c, b), up = V(0, C.A.cy, 0);
  for (const s of [-1, 1]) streak(S, a.clone().add(up).add(V(s, 0, 0)), b.clone().add(up).add(V(s * 0.6, 0, 0)), { c1: c.clone().add(up).add(V(s * 1.5, 0, 0)), pal, r: 0.3 * K, life: 0.75, len: 0.8, ease: ease.io });
  await C.tw(0.4, (k) => { cu.getPoint(k, C.o.position); C.lunge(k); C.o.rotation.z = Math.sin(k * Math.PI) * 0.5; }, ease.io);
  C.o.rotation.z = 0; C.A.c.move = 0;
  C.camD({ d: G ? 1.5 : 1.1 }); await C.wait(0.04);
  const p = C.target();
  snd('whoosh'); slash(S, towardCam(S, p, 0.6), 2.4 * K, { pal, roll: 0.9, w: 0.45, span: 2.4 });
  C.hit(); star(S, p, 1.2 * K, { pal, life: 0.2, glow: 0.7 }); sparks(S, p, 24, 14, { pal }); hitPost(C, p, 1.2); surgeHit(C, pal);
  leaves(S, p, 14 * K, 6, { sh: SH.feather, cols: FEATHER, s: 0.2 });
  await C.wait(0.14);
  slash(S, towardCam(S, p, 0.6), 2.2 * K, { pal, roll: 2.3, w: 0.4, span: 2.4, flip: true }); C.D.c.wobble = 1;
  if (G) for (let i = 0; i < 4; i++) S.after(i * 0.1, () => slash(S, p, 4, { pal, roll: i * 1.7, w: 0.3, span: 3.4, flip: i % 2 }));
  dust(S, C.dh, 8, { sp: 5 });
  await C.wait(G ? 0.6 : 0.3);
  await C.back(0.42, 1.5);
}

// ---------- wind ----------
function tornado(S, follow, r, h, dur, o = {}) {
  const pal = o.pal || PAL.wind, n = o.n || 7;
  for (let i = 0; i < n; i++) {
    const y0 = (i / n) * 0.5, ph = i * 2.4, rr = r * rand(0.85, 1.15);
    S.band('energy', { face: false, a: V(), b: V(0, 1, 0), pal, life: dur, r: (o.w || 0.28) * rand(0.7, 1.3), taper: 0.5, cap: 0.4, round: 0, hel: [rr * 0.6, rr * 1.7, 1.1, ph], flow: [0.4, 0.12, 0, -2.5], mask: [1, 0.6, 0.3, 0.7], ext: [0, 0.7, 0, 0], glow: 0.6,
      fn: (f, k) => { const q = follow(); f.path(V(q.x, h * y0 * 0.5, q.z), V(q.x + Math.sin(f.t * 5 + i) * 0.3, h * (0.7 + y0 * 0.7), q.z)); f.u.uHel.value.w = ph + f.t * 13; const g = ease.out(seg(k, 0, 0.3)); f.u.uHel.value.x = rr * 0.6 * (0.4 + g * 0.6 + k * 0.3); f.u.uHel.value.y = rr * 1.7 * (0.4 + g * 0.6 + k * 0.4); f.win(seg(k, 0.7, 1), g); f.ero = seg(k, 0.6, 1) * 0.8; } });
  }
  S.shape('energy', GEO.cyl(2.2), { pal, life: dur, glow: 0.4, flow: [1, 1.5, 2.5, -0.8], mask: [0, 0.15, 0.5, 1.3], ext: [0, 0.35, 2, 0], fn: (f, k) => { const q = follow(); f.mesh.position.set(q.x, 0, q.z); const g = ease.out(seg(k, 0, 0.3)); f.mesh.scale.set(r * 0.6 * g + 0.01, h * g + 0.01, r * 0.6 * g + 0.01); f.ero = 0.2 + seg(k, 0.6, 1); } });
  const st = { x: 0, z: 0 }; S.task(dur, () => { const q = follow(); st.x = q.x; st.z = q.z; });
  for (let i = 0, N = cnt(o.leaves || 22); i < N; i++) {
    const orb = { get x() { return st.x; }, get z() { return st.z; }, r: r * 0.7, r1: r * 1.8, a: rand(0, TAU), w: -rand(8, 12) };
    S.P.add(i % 6 === 0 ? SH.feather : SH.leaf, V(st.x, rand(0.1, h * 0.4), st.z), V(0, rand(1.5, 4) * (h / 4), 0), { orb, c: i % 6 === 0 ? 0xfff6e6 : [0x7cc043, 0xa8d84a, 0x4f9a3a][i % 3], s: rand(0.12, 0.2), life: dur * rand(0.7, 1), spin: rand(-10, 10), I: 0.05 });
  }
  S.emit(dur * 0.8, 14, () => dust(S, follow(), 1.4, { r: r * 0.8, sp: 3, s: 0.5 * (r / 1.2), a: 0.5, life: 0.7 }));
}
async function gust(C) {
  const S = C.S, G = C.surge, pal = PAL.wind, K = G ? 2 : 1;
  surgeOn(C, pal); C.camA({ d: 1.15 });
  C.play('shoot', 0.8, C.A, { windup: true });
  await C.tw(0.3, (k, t) => { C.o.position.y = Math.sin(t * Math.PI * 0.5) * 0.6; C.lunge(Math.sin(t * 12) * 0.5); });
  dust(S, C.home, 6, { sp: 3 }); snd('whoosh');
  C.camTwo({ d: G ? 1.35 : 1, bias: 0.55, ly: G ? 2.5 : 0.8 });
  const pos = C.at(1.2), end = C.dh.clone(), r = Math.max(1.0, Math.min(C.D.r, 1.8)) * K, h = Math.max(4.5, C.D.h * 2.4) * (G ? 2 : 1);
  for (let i = 0; i < 6; i++) { const o = V(rand(-1, 1), rand(0.4, 2), 0); streak(S, C.at(0.5).add(o), end.clone().add(o), { c1: C.at(C.dist / 2).add(o).add(V(rand(-2, 2), 1, 0)), pal, r: 0.12 * K, life: 0.6, delay: i * 0.04, len: 0.6 }); }
  tornado(S, () => pos, r, h, 1.6, { n: G ? 11 : 7, w: 0.26 * K, leaves: 22 * K });
  await C.tw(0.45, (k) => { pos.lerpVectors(C.at(1.2), end, k); pos.x += Math.sin(k * 6) * 0.6 * (1 - k); C.o.position.y = 0.6 * (1 - k); }, ease.io);
  C.hit(); const p = C.target(); ring(S, p, 3 * K, { pal, face: 'cam' }); hitPost(C, p); S.grassWave(p, 8 * K, 1); surgeHit(C, pal);
  if (G) for (const s of [-1, 1]) { const q = C.at(C.dist, s * 3.5); tornado(S, () => q, r * 0.6, h * 0.7, 1, { n: 5 }); }
  const r0 = C.drot0.y;
  await C.tw(0.7, (k, t) => { C.D.c.obj.position.y = Math.sin(Math.PI * t) * (G ? 3 : 0.9); C.D.c.obj.rotation.y = r0 + ease.io(t) * TAU * (G ? 3 : 1); C.D.c.wobble = 0.6; C.lunge(0); }, ease.lin);
  leaves(S, p.clone().setY(2), 14 * K, 5, { r: 1.5 });
  await C.wait(0.15);
}

// ---------- status ----------
async function withdraw(C) {
  const S = C.S, A = C.A, pal = PAL.guard;
  C.camA({ d: 1.25, h: 0.5 });
  const acted = C.play('guard', 1.45); snd('buff');
  const R = Math.max(A.h * 0.95, Math.min(A.r, 2.2) * 1.35) + 0.3;
  gather(S, C.mid(), 20, R * 1.8, { pal, over: 0.15 });
  await C.tw(0.3, (k) => { if (!acted) C.o.scale.set(A.s * (1 + 0.08 * k), A.s * (1 - 0.15 * k), A.s * (1 + 0.08 * k)); C.lunge(-0.5 * k); }, ease.out);
  S.shape('energy', GEO.dome(), { pal, life: 1.3, glow: 0.9, order: 14, flow: [2, 1, 0, 0], ext: [0, 0.5, 0, 0.01], fn: (f, k) => { f.mesh.position.copy(C.home); f.mesh.scale.setScalar(R * (0.8 + 0.2 * ease.back(seg(k, 0, 0.3)))); f.u.uExt.value.w = 0.01 + seg(k, 0, 0.45); f.ero = seg(k, 0.65, 1); } });
  groundRing(S, C.home, R * 2, { pal, life: 0.6 });
  S.card(CARD.sigil, { pal, life: 1.3, glow: 0.8, order: 3, ext: [1.5, 0, 0, 0], fn: (f, k) => { f.mesh.position.set(C.home.x, 0.1, C.home.z); f.mesh.rotation.x = -Math.PI / 2; f.mesh.scale.setScalar(R * 1.3); f.k = ease.out(seg(k, 0, 0.3)); f.op = 1 - seg(k, 0.7, 1); } });
  await C.wait(0.3);
  C.hit(); flare(S, C.home.clone().add(V(R * 0.5, R * 0.75, 0)), 1.3, { pal, life: 0.4 });
  chevrons(S, A, true, pal); glints(S, C.mid(), 14, R, { pal, over: 0.8, rise: 1 });
  await C.tw(0.6, (k, t) => A.c.flash(0x60c0ff, Math.sin(t * Math.PI) * 0.35));
  A.c.flash();
  await C.tw(0.25, (k) => { C.o.scale.set(A.s * (1 + 0.08 * (1 - k)), A.s * (1 - (acted ? 0 : 0.15) * (1 - k)), A.s * (1 + 0.08 * (1 - k))); if (acted) C.o.scale.setScalar(A.s); C.lunge(-0.5 * (1 - k)); });
}
async function debuff(C, pal = PAL.down) {
  const S = C.S, D = C.D; C.hit(); if (!C.connected) return C.wait(0.35); snd('debuff'); C.dFlash = true;
  chevrons(S, D, false, pal); groundRing(S, C.dh, 2.5, { pal, life: 0.6 });
  D.c.wobble = 0.7; C.play('hit', 0.5, D, { power: 0.2 });
  await C.tw(0.55, (k, t) => D.c.flash(pal[1], Math.sin(t * Math.PI) * 0.18));
  D.c.flash();
}
async function tailwhip(C) {
  const S = C.S, pal = PAL.cute, r0 = C.rot0.y;
  C.cam(C.at(1.2, 4.8 * C.sz, 1.5 * C.sz), C.at(0.4, 0, C.A.cy), 42);
  const acted = C.play('taunt', 1.1);
  const turn = acted ? 0 : Math.PI * 0.8;
  await C.tw(0.25, (k) => { C.o.rotation.y = r0 + turn * k; C.o.position.y = Math.sin(k * Math.PI) * 0.3; });
  snd('whoosh');
  for (let i = 0; i < 3; i++) S.after(i * 0.18, () => { slash(S, C.mid().addScaledVector(C.dir, 0.8), Math.max(1.3, C.A.r * 1.6), { pal, roll: C.dir.z < 0 ? 0.3 - i * 0.3 : Math.PI + 0.3 - i * 0.3, flip: !!(i % 2), w: 0.25, span: 2.2, life: 0.35, glow: 0.8 }); glints(S, C.mid(), 4, 1.2, { pal }); });
  for (let i = 0; i < 3; i++) streak(S, C.mid(), C.target(), { c1: C.at(C.dist * 0.5, (i - 1) * 2.5, 2.5), pal, r: 0.15, life: 0.75, delay: 0.15 + i * 0.1, len: 0.5 });
  await C.tw(0.6, (k, t) => { const w = Math.sin(t * Math.PI * 6) * Math.sin(t * Math.PI); C.o.rotation.y = r0 + turn + w * (acted ? 0.15 : 0.5); C.o.rotation.z = w * 0.12; }, ease.lin);
  C.o.rotation.z = 0;
  C.camD({ d: 1.05 });
  glints(S, C.target(), 10, 1.3, { pal });
  const back = C.tw(0.3, (k) => { C.o.rotation.y = r0 + turn * (1 - k); });
  await debuff(C); await back;
}
async function sandattack(C) {
  const S = C.S, pal = PAL.sand;
  C.camTwo({ d: 0.95, bias: 0.45 });
  C.play('attack', 0.7, C.A, { windup: true });
  await C.windup(0.25, 0.4);
  snd('rock');
  const a = C.at(0.8, 0, 0.3), b = C.target().setY(C.D.cy + C.D.h * 0.15);
  dust(S, a.clone().setY(0), 8, { c: pal[1], dir: C.dir, sp: 5 });
  for (let i = 0; i < 5; i++) {
    const c = a.clone().lerp(b, 0.5).add(V(rand(-1.5, 1.5), rand(1.5, 3), 0));
    S.band('energy', { a, b: b.clone().add(rdir(0.5)), c1: c, pal, life: 0.75, r0: 0.2, r1: 0.6, taper: 0.5, cap: 0.3, round: 0, flow: [0.6, 0.25, 0, -2], mask: [1, 0.7, 0.3, 1.0], ext: [0, 0.8, 0, 0], glow: 0.05, fn: (f) => { const t = seg(f.t, i * 0.04, 0.55 + i * 0.04); f.win(clamp(t * 1.6 - 0.7, 0, 1), clamp(t * 1.6, 0, 1)); f.ero = seg(t, 0.5, 1) * 0.9; } });
  }
  for (let i = 0, N = cnt(90); i < N; i++) { const T = rand(0.4, 0.55), g = 14, e = b.clone().add(rdir(0.8)); const v = e.sub(a).divideScalar(T); v.y += 0.5 * g * T; S.P.add(SH.shard, a, v, { c: pal[i % 3], s: rand(0.06, 0.12), s1: 0.05, life: T + 0.1, g, spin: 10, I: 0.1, delay: rand(0, 0.25) }); }
  await C.tw(0.42, (k, t) => { C.lunge(Math.sin(t * Math.PI * 3) * 0.8); C.o.position.y = Math.abs(Math.sin(t * Math.PI * 2)) * 0.25; }, ease.lin);
  C.camD({ d: 1.1 });
  for (let i = 0; i < 8; i++) S.P.add(SH.puff, b.clone().add(rdir(1)), rdir(2.5), { c: pal[1 + (i % 2)], s: 0.4, s1: rand(0.7, 1.0), grow: 1, life: rand(0.9, 1.5), drag: 2.5, a: 0.6, spin: 1, delay: i * 0.03 });
  for (let i = 0; i < cnt(40); i++) S.P.add(SH.shard, b.clone().add(rdir(1.2)), rdir(2), { c: pal[i % 3], s: 0.05, s1: 0.04, life: rand(1, 1.8), g: 3, drag: 2, spin: 6, I: 0.1, floor: 3 });
  groundPatch(S, C.dh, 2.2, pal, { a: 0.7, life: 3.5 });
  C.o.position.copy(C.home); C.lunge(0);
  await debuff(C);
}
async function growl(C) {
  const S = C.S, pal = PAL.roar, A = C.A;
  C.camA({ d: 1.05 });
  await C.tw(0.3, (k) => { C.lunge(-k); if (!A.c.hd) C.o.scale.setScalar(A.s * (1 + 0.08 * k)); }, ease.out);
  C.play('shoot', 0.7); snd('whoosh');
  C.camTwo({ d: 0.95, bias: 0.45, back: 0.5 });
  const a = C.face(), b = C.target();
  ring(S, a, 1.5, { pal, face: 'cam', life: 0.3 });
  for (let i = 0; i < 5; i++) {
    const d = i * 0.09;
    S.shape('energy', GEO.torus(0.03), { pal, life: 0.55 + d, glow: 0.8, flow: [1, 4, 0, -1], mask: [0, 0, 0, 0.8], ext: [0, 0.8, 2, 0], fn: (f) => { const k = seg(f.t, d, d + 0.55); f.mesh.visible = k > 0; f.mesh.position.lerpVectors(a, b, k); f.mesh.lookAt(_t.copy(b).addScaledVector(C.dir, 5)); f.mesh.scale.setScalar(0.3 + k * 1.8); f.ero = k * 0.7; } });
    S.card(CARD.arc, { pal, life: 0.55 + d, glow: 0.8, order: 20, fn: (f) => {
      const k = seg(f.t, d, d + 0.55); f.mesh.visible = k > 0; f.mesh.position.lerpVectors(a, b, k);
      const sd = _t.copy(C.dir).transformDirection(S.cam.matrixWorldInverse); const ang = Math.atan2(sd.y, sd.x);
      faceCam(S, f.mesh, ang); const s = 0.8 + k * 2.4; f.mesh.scale.setScalar(s); f.mesh.translateX(-s * 0.7); f.k = k * 0.8;
    } });
  }
  S.grassWave(C.home, 9, 0.8);
  await C.tw(0.5, (k, t) => { C.lunge(1); S.shake(0.12); if (!A.c.hd) C.o.scale.setScalar(A.s * (1.08 - 0.08 * t)); }, ease.lin);
  C.lunge(0); C.o.scale.setScalar(A.s);
  ring(S, b, 2.5, { pal, face: 'cam' });
  await debuff(C);
}
const _t = V();

export const OTHER_MOVES = { ember, flamethrower, scratch, gust, quickattack, wingattack, tackle, withdraw, tailwhip, sandattack, growl };
