import * as THREE from 'three';
import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL } from '../../stage.js';
import { snd, faceCam, ring, groundRing, flare, sparks, glints, dust, gather, leaves, streak } from '../../kit.js';
import { ICON } from './mats.js';
import { G } from './geo.js';
import { P, prop, icon, view, side, lift, orient, bulk, scaleOf, frame, fit, bounds, closeUp, heroShot, twoShot, tilt, squash, spring, spot, reach, lean, trails, dash, retreat, jolt, burst, thrust, smear, bolt, popStars, sticker, crater, pool, debris, heave, dustWave, shockSkirt, spikes, impact, surgeOn, surgeHit } from './kit.js';

const PI = Math.PI;

// ---------- Struggle: a frantic, sweaty flail that hurts both sides ----------
export async function struggle(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.surge, pal = sg ? P.ki : P.scuffle, ka = scaleOf(A), K = scaleOf(D) * (sg ? 1.4 : 1);
  twoShot(C, { ang: 75, top: Math.max(bulk(A), bulk(D)) + 1 * ka, push: 0 });
  surgeOn(C, pal);
  const v0 = view(S);
  sticker(S, ICON.anger, () => C.o.position.clone().addScaledVector(v0.r, 0.5 * ka).setY(C.o.position.y + A.h + 0.35 * ka), 0.6 * ka * (sg ? 1.4 : 1), { pal: PAL.red, life: 0.7, pulse: 0.15 });
  const sweat = (n) => { for (let i = 0; i < n; i++) S.P.add(SH.drop, C.o.position.clone().setY(C.o.position.y + A.h * 0.85), V(rand(-2, 2), rand(3, 5), rand(-3, 3)), { c: 0x6cc4ff, s: 0.11 * ka, life: 0.6, g: 14, str: 0.02, I: 0.4 }); };
  sweat(5);
  // tremble with effort
  await C.tw(0.28, (k, t) => { C.o.position.copy(C.home); C.o.position.x += Math.sin(t * 60) * 0.06; tilt(C, A, -0.15 * k, Math.sin(t * 40) * 0.12); squash(A, 0.12 * k); A.c.flash(0xff4030, k * 0.25); }, ease.out);
  A.c.flash(); C.o.scale.setScalar(A.s);
  // stumbling lurch forward
  snd('whoosh'); C.play('attack', 0.7);
  const to = spot(C, 0.1, 0.6), hops = sg ? 4 : 3, run = sg ? 0.42 : 0.34; let last = 0;
  S.emit(run, 14, () => sweat(1));
  await C.tw(run, (k, t) => {
    const ph = t * hops, i = Math.floor(ph), u = ph - i;
    if (i > last) { last = i; dust(S, C.o.position.clone().setY(0), 4, { r: 0.3, s: 0.4 * ka }); }
    C.o.position.lerpVectors(C.home, to, t); C.o.position.x += Math.sin(ph * PI) * 0.5 * (1 - t);
    C.o.position.y = Math.sin(u * PI) * 0.45 * ka;
    tilt(C, A, 0.25, Math.sin(ph * PI) * 0.35);
  }, ease.lin);
  closeUp(C, { room: sg ? 3.8 : 2.8, up: sg ? 0.35 : 0.1 });
  const p = C.target(), [q] = lift(S, p, 0.6);
  // the scuffle cloud
  const brawl = sg ? 0.6 : 0.4, n = sg ? 8 : 5;
  const mid = q.clone().addScaledVector(C.dir, -0.4 * K); mid.y = Math.max(mid.y, 1.25 * K);
  icon(S, ICON.cloud, { pal, acc: 0x6ab0f0, life: brawl + 0.12, glow: 0.3, order: 25, fn: (f, k) => { f.mesh.position.copy(mid); faceCam(S, f.mesh, Math.sin(f.t * 30) * 0.06); const s = Math.max(0.001, 1.85 * K * ease.back(seg(f.t, 0, 0.1)) * (1 - ease.in(seg(k, 0.78, 1)))), w = Math.sin(f.t * 40) * 0.05; f.mesh.scale.set(s * (1 + w), s * (1 - w), 1); } });
  S.after(brawl, () => { for (let i = 0; i < cnt(9); i++) { const o = rdir(0.8 * K); S.P.add(SH.puff, p.clone().add(o), o.clone().multiplyScalar(3), { c: 0xf8f0e4, s: 0.4 * K, s1: 0.65 * K, grow: 1, life: rand(0.4, 0.6), drag: 4, a: 0.8, spin: 2 }); } });
  for (let i = 0; i < n; i++) S.after((i / n) * brawl, () => {
    const vv = view(S), an = 0.1 + ((i * 0.618 + 0.15) % 1) * (PI - 0.2), o = mid.clone().addScaledVector(vv.r, Math.cos(an) * 1.25 * K).addScaledVector(vv.u, Math.sin(an) * 1.05 * K);
    burst(S, o, 0.62 * K, { pal, life: 0.18, n: 8, order: i % 3 === 2 ? 27 : 24 });
    if (i) { jolt(C, 0.7); snd('weak'); }
    if (sg) smear(S, mid, 2.3 * K, an, 2.2, { pal, ccw: i % 2 === 0, w: 0.2, life: 0.25, order: 24 });
  });
  popStars(S, mid, sg ? 10 : 5, 1.3 * K, { r0: 1.1 * K, s: 0.24 * Math.sqrt(K), a0: 0, span: PI });
  C.hit(); sparks(S, p, 20, 12, { pal }); S.post({ ab: 0.3, shock: 0.3, at: p });
  if (sg) surgeHit(C, pal, p, { beam: true });
  await C.tw(brawl, (k, t) => { C.o.position.copy(to).addScaledVector(C.dir, Math.sin(t * 30) * 0.25); tilt(C, A, 0.3, Math.sin(t * 45) * 0.4); }, ease.lin);
  // recoil throws the attacker back
  const me = C.mid();
  burst(S, me, 0.9 * ka, { pal: PAL.red, life: 0.25, n: 9 }); sparks(S, me, 14, 10, { pal: PAL.red });
  for (let i = 0; i < 2; i++) bolt(S, me.clone().add(rdir(0.3)), 0.9 * ka, { pal: PAL.red, life: 0.3 });
  C.play('hit', 0.5, A, { power: 0.6 });
  const back = to.clone().addScaledVector(C.dir, -1.4);
  await C.tw(0.3, (k, t) => { C.o.position.lerpVectors(to, back, k); C.o.position.y = Math.sin(t * PI) * 0.6; tilt(C, A, -0.35 * Math.sin(t * PI * 0.8)); A.c.flash(0xff3020, (1 - t) * 0.35); }, ease.out);
  A.c.flash(); dust(S, back, 6, { s: 0.45 });
  const v1 = view(S);
  sticker(S, ICON.sweat, () => C.o.position.clone().addScaledVector(v1.r, 0.55 * ka).setY(C.o.position.y + A.h * 0.95), 0.38 * ka, { pal: P.sweat, life: 0.55, pulse: 0.03 });
  if (sg) await C.wait(0.2);
  await retreat(C, 0.32, 0.25);
}

// ---------- Pound: a springy hop and a cartoon mallet bonk ----------
function mallet(C, p, s, pal, o = {}) {
  const S = C.S, sd = o.sd ?? side(C), q = p, v = view(S);
  const size = s, L = 1.3 * size;
  // grip sits back toward the attacker so the head lands on p
  const hitA = -0.35, upA = 1.15, grip = q.clone().addScaledVector(v.r, -sd * Math.cos(hitA) * L).addScaledVector(v.u, -Math.sin(hitA) * L + 0.3 * size);
  const f = prop(S, G.mallet(), { pal, acc: 0xfff0c8, glow: 0.7, order: 26, over: 3 });
  const st = { a: upA, g: 0, sq: 0 };
  f.fn = () => { f.mesh.position.copy(grip); orient(S, f.mesh, st.a, size * st.g, { flip: sd < 0, yaw: -0.25 }); f.mesh.scale.y *= 1 - st.sq; f.mesh.scale.x *= 1 + st.sq * 0.4; };
  f.fn(f);
  f.swing = async (up, down) => {
    await C.tw(up, (k) => { st.g = ease.back(k); st.a = lerp(0.5, upA, k); }, ease.lin);
    snd('whoosh');
    const lead = hitA - 0.15; smear(S, grip, L + 0.45 * size, sd > 0 ? lead : PI - lead, upA - lead + 0.3, { pal, ccw: sd < 0, w: 0.4, grow: down, life: 0.22, order: 24 });
    await C.tw(down, (k) => { st.a = lerp(upA, hitA, k); }, (t) => t * t);
    st.sq = 0.25;
  };
  f.done = (d = 0.4) => f.release(d, (f, k) => { st.sq = 0.25 * spring(f.t, 35, 10); st.a = hitA + 0.35 * ease.out(k); f.fade(k, 0.4); f.mesh.position.copy(grip); orient(S, f.mesh, st.a, size, { flip: sd < 0, yaw: -0.25 }); f.mesh.scale.y *= 1 - st.sq; });
  return f;
}
export async function pound(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.surge, pal = sg ? [0x8a1a8a, 0xe84ad0, 0xffb0ec, 0xffffff] : P.bonk, K = scaleOf(D) * (sg ? 1.4 : 1.05);
  surgeOn(C, pal);
  const to = spot(C, 1.0 * scaleOf(D), 0.9);
  await dash(C, to, { w: 0.2, d: 0.26, hop: 1.1, pal });
  const p = C.target().setY(Math.max(D.cy, D.h * 0.7));
  fit(C, [...bounds(D, C.dh, 0.5 * K), ...bounds(A, to, 0.3), p.clone().add(V(0, 2.9 * K, 0)), p.clone().addScaledVector(C.dir, -2.6 * K), p.clone().addScaledVector(C.dir, 1.6 * K)], { ang: 62, fov: 42, h: 0, push: -0.05, fill: 0.9, min: 4.5 });
  if (sg) for (let i = 0; i < 2; i++) {
    const o = C.target().addScaledVector(view(S).r, (i ? 1 : -1) * 0.3);
    const m = mallet(C, o, 1.2 * scaleOf(D), pal, { sd: i ? -side(C) : side(C) }); await m.swing(0.1, 0.08); m.done(0.3);
    snd('hit'); jolt(C); burst(S, o, 1.4, { pal, life: 0.22 }); popStars(S, o, 4, 2);
  }
  const m = mallet(C, p, K, pal);
  const hop = C.tw(0.3, (k, t) => { C.o.position.copy(to); C.o.position.y = Math.sin(t * PI) * 0.7; tilt(C, A, lerp(-0.3, 0.35, t)); }, ease.lin);
  await m.swing(sg ? 0.3 : 0.2, 0.1); await hop;
  C.hit(); m.done(sg ? 0.6 : 0.42);
  const q = p;
  impact(C, q, K, pal, { sx: 1.35, sy: 0.8, roll: 0, n: 12 });
  popStars(S, q, sg ? 12 : 6, 2 * K, { s: 0.24 * Math.sqrt(K), a0: -0.3, span: PI + 0.6 });
  glints(S, q, 6, 1.4 * K, { pal });
  dust(S, C.dh, 8, { r: D.r * 0.7, sp: 4 * K, s: 0.5 * Math.min(K, 1.6) });
  surgeHit(C, pal, p, { beam: true });
  if (sg) { shockSkirt(S, C.dh, 7, 1.6, pal, 0.6); groundRing(S, C.dh, 8, { pal }); }
  const landed = C.landed;
  await C.tw(sg ? 0.6 : 0.36, (k, t) => {
    if (landed) squash(D, (sg ? 0.45 : 0.3) * spring(t * 0.4, 28, 7));
    C.o.position.copy(to); tilt(C, A, 0.35 * (1 - t));
  }, ease.lin);
  D.c.obj.scale.setScalar(D.s);
  await retreat(C, 0.36, 0.7);
}

// ---------- Headbutt: lower the brow, ram through with a bow wave ----------
function dizzy(C, n, life, K) {
  const S = C.S, D = C.D, r = clamp(D.r * 0.8, 0.55, 1.6);
  for (let i = 0; i < n; i++) icon(S, ICON.star, { pal: PAL.gold, life, glow: 0.6, order: 30, fn: (f, k) => {
    const a = (i / n) * TAU + f.t * 8, o = D.c.obj.position;
    f.mesh.position.set(o.x + Math.cos(a) * r, o.y + Math.max(D.cy + 0.4, D.h * 0.92) + 0.1 + Math.sin(a * 2) * 0.05, o.z + Math.sin(a) * r);
    faceCam(S, f.mesh, f.t * 5); f.mesh.scale.setScalar(Math.max(0.001, 0.26 * Math.sqrt(K) * ease.back(seg(f.t, 0, 0.2)) * (1 - seg(k, 0.8, 1))));
  } });
}
export async function headbutt(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.surge, pal = sg ? P.fangG : P.ram, ka = scaleOf(A), K = scaleOf(D) * (sg ? 1.7 : 1.1);
  heroShot(C, { ang: 110, room: 2.2 });
  surgeOn(C, pal);
  const ch = sg ? 0.5 : 0.32; C.play('charge', ch);
  const R = clamp(Math.max(A.h * 0.5, Math.min(A.r, 1.8) * 0.9), 0.7, 1.8) * (sg ? 1.4 : 1);
  let bow = [];
  const nose = () => C.mid().addScaledVector(C.dir, Math.min(A.r, 2.2) * 1.0 + R * (0.35 + 0.4 * (bow[0]?.stretch || 0))).add(V(0, A.h * 0.05, 0));
  // paw the ground twice
  for (let i = 0; i < 2; i++) S.after(i * ch * 0.45, () => dust(S, C.o.position, 5, { r: 0.4, sp: 4, dir: C.dir.clone().negate(), s: 0.45 * ka }));
  gather(S, () => C.mid(), 18, 1.8 * ka, { pal, over: ch * 0.5 });
  flare(S, C.mid().addScaledVector(C.dir, Math.min(A.r, 2) * 0.8).add(V(0, A.h * 0.25, 0)), 0.6 * ka, { pal, life: ch, glow: 1 });
  let grow = 0;
  bow = [1, 0.7].map((m, i) => {
    const place = (f, g) => {
      const s = Math.max(0.01, R * 1.4 * m * g), sd = side(C);
      f.mesh.visible = g > 0.02; f.mesh.position.copy(nose()).addScaledVector(C.dir, i * 0.4 * R * g);
      faceCam(S, f.mesh, sd > 0 ? 0 : PI); f.mesh.translateX(-s * 0.75 * (1 + 0.3 * f.stretch)); f.mesh.scale.set(s * (1 + 0.3 * f.stretch), s, 1);
    };
    const b = icon(S, ICON.bow, { pal, life: 6, glow: 1, order: 14 + i, op: i ? 0.6 : 0.9 });
    b.stretch = 0; b.place = place; b.fn = (f) => place(f, grow); b.fn(b); return b;
  });
  await C.tw(ch, (k) => { C.o.position.copy(C.home).addScaledVector(C.dir, -0.7 * k); tilt(C, A, 0.4 * k); C.lunge(0.6 * k); if (!A.c.hd) squash(A, 0.1 * k); }, ease.out);
  flare(S, nose(), 0.9 * ka, { pal, life: 0.15 });
  // charge
  twoShot(C, { ang: 72, top: Math.max(bulk(A), bulk(D)) * (sg ? 2 : 1.3), push: 0.05, k: 6, back: 0.5, fill: 0.92, drift: 0.5 });
  snd('whoosh'); C.play('attack', 0.6); C.A.c.move = 1; C.o.scale.setScalar(A.s);
  const from = C.home.clone().addScaledVector(C.dir, -0.7), to = spot(C, -0.1, 0.35).setY(reach(C, 0.8)), fly = sg ? 0.3 : 0.24;
  trails(C, from.clone().setY(A.cy), to.clone().setY(to.y + A.cy), pal, fly, { n: 5, r: 0.08, e: ease.lin });
  if (sg) for (let i = 0; i < 3; i++) streak(S, from.clone().setY(A.cy), to.clone().setY(to.y + A.cy), { pal, r: 0.3, life: fly + 0.3, len: 0.9, hel: [R, R * 1.3, 1, i * 2.1], ease: ease.lin });
  for (let i = 0; i < (sg ? 4 : 2); i++) S.after((i / (sg ? 4 : 3)) * fly, () => ring(S, nose(), R * 2, { pal, face: C.dir, life: 0.3, w: 0.2 }));
  S.emit(fly, 40, () => dust(S, C.o.position.clone().setY(0), 1.5, { r: 0.4, s: 0.5 * ka, sp: 2 }));
  S.post({ blur: 0.25, at: C.target() });
  await C.tw(fly, (k) => { grow = 0.6 + 0.4 * Math.min(1, k * 3); C.o.position.lerpVectors(from, to, k); tilt(C, A, 0.45); bow.forEach((b) => (b.stretch = k)); }, (t) => t * (0.4 + 0.6 * t));
  C.A.c.move = 0;
  bow.forEach((b) => { const at = b.mesh.position.clone(), s0 = b.mesh.scale.clone(); b.release(0.25, (f, k) => { f.mesh.position.copy(at); f.mesh.scale.set(s0.x * (1 - k * 0.4), s0.y * (1 + k), 1); f.ero = k; }); });
  closeUp(C, { room: sg ? 3.6 : 2.7, ang: 72, lead: 0.3 });
  const p = C.front(0.4).setY(Math.min(D.cy, to.y + A.cy + 0.3 * ka)), sd = side(C), ang = sd > 0 ? 0 : PI;
  C.hit();
  impact(C, p, 0.95 * K, pal, { post: 1.3, n: 12, life: 0.26 });
  thrust(S, p, 2.4 * K, ang, { pal, n: 8, spread: 0.5, life: 0.38 });
  for (let i = 0; i < 2; i++) S.after(0.04 + i * 0.06, () => ring(S, p.clone().addScaledVector(C.dir, (0.8 + i * 0.9) * K), (1.5 + i * 0.5) * K, { pal, face: C.dir, life: 0.26, w: 0.3, depthTest: false, order: 25 }));
  sparks(S, p, 20, 20, { pal, dir: C.dir, spread: 0.4 });
  dust(S, C.dh, 10, { dir: C.dir, sp: 6 * K, s: 0.6 * Math.min(K, 1.6) });
  S.shake(0.7);
  surgeHit(C, pal, p);
  if (sg) {
    // the ram's force carries on as a battering beam
    const end = p.clone().addScaledVector(C.dir, 14);
    S.tube('energy', { a: p, b: end, pal, life: 0.7, r0: 0.8, r1: 3, flow: [3, 0.15, 0.3, -3], mask: [0, 0.1, 0.6, 0.7], ext: [0, 0.8, 1, 0], glow: 1.2, fn: (f, k) => { f.win(seg(k, 0.3, 1), ease.out(seg(k, 0, 0.3))); f.ero = seg(k, 0.3, 1); } });
    debris(S, C.dh.clone().setY(0.2), 16, { dir: C.dir, sp: 8, up: 8, s: 0.25 });
  }
  if (C.landed) dizzy(C, sg ? 5 : 3, 1.1, K);
  const back = to.clone().addScaledVector(C.dir, -1.1).setY(0);
  await C.tw(0.28, (k, t) => { C.o.position.lerpVectors(to, back, k); C.o.position.y += Math.sin(t * PI) * 0.35; tilt(C, A, lerp(0.45, -0.15, k)); C.lunge(0); }, ease.out);
  await C.wait(sg ? 0.45 : 0.12);
  await retreat(C, 0.36, 0.4);
}

// ---------- Body Slam: leap, hang, and flatten ----------
export async function bodyslam(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.surge, pal = sg ? P.fangG : P.slam, ka = scaleOf(A);
  const K = Math.max(scaleOf(D), ka * 0.9) * (sg ? 1.7 : 1.15), ln = lean(A);
  surgeOn(C, pal); if (!sg) S.setDim(0.25);
  const H = (sg ? 5.5 : 2.9) + Math.min(C.big, 3) * 0.35;
  const land = C.dh.clone().addScaledVector(C.dir, -Math.min(D.r, 2) * 0.35).add(V(-Math.min(A.r, 1.8) * 0.45, 0, 0));
  const apex = land.clone().addScaledVector(C.dir, -0.8).setY(H);
  const leapShot = () => fit(C, [...bounds(A, C.home, 0.2), ...bounds(D, C.dh, 0.2), ...bounds(A, apex, 0.2, A.h + 0.5 + Math.min(A.r, 2.5) * 0.3)], { ang: 72, push: 0, fill: 0.92 });
  leapShot();
  const ctrl = C.home.clone().lerp(apex, 0.3).setY(H * 1.15);
  C.play('charge', 0.25);
  await C.tw(0.22, (k) => { squash(A, 0.22 * k); C.lunge(-k); }, ease.out);
  snd('whoosh'); C.play('attack', 0.9);
  dust(S, C.home, 10, { sp: 5, s: 0.6 * ka }); groundRing(S, C.home, 2.5 * ka, { pal, life: 0.4 });
  const cu = new THREE.QuadraticBezierCurve3(C.home.clone(), ctrl, apex);
  const up = V(0, A.cy, 0);
  streak(S, C.home.clone().add(up), apex.clone().add(up), { c1: ctrl.clone().add(up), pal, r: 0.4 * ka, life: 0.55, len: 0.6 });
  let sh = 0;
  const shadow = pool(S, C.dh, 1, { dark: 0.55, core: 0.5, fn: (f) => { f.mesh.scale.setScalar((Math.min(A.r, 2.5) + 0.8) * (0.5 + sh * 0.8) * (sg ? 1.5 : 1)); f.op = sh; } });
  await C.tw(0.36, (k, t) => { cu.getPoint(k, C.o.position); squash(A, -0.15 * (1 - t)); tilt(C, A, lerp(-0.3, -0.5, k) - (sg && ln === 1 ? TAU * k : 0)); sh = k * 0.6; }, ease.out);
  // hang at the top
  flare(S, C.mid(), 1.5 * ka, { pal, life: 0.3 });
  if (sg) { frame(C, C.mid(), bulk(A) * 3.4, { ang: 110, h: -2, push: 0.1 }); gather(S, C.mid(), 40, 4, { pal, over: 0.1 }); ring(S, C.mid(), 4, { pal, face: 'cam' }); }
  await C.tw(sg ? 0.3 : 0.14, (k, t) => { C.o.position.copy(apex); C.o.position.y += Math.sin(t * PI) * 0.15; tilt(C, A, lerp(-0.5, 1.1, k)); squash(A, -0.05); });
  // drop
  const top = land.clone().setY(Math.max(0, D.h * 0.45 - A.cy * 0.5));
  const fall = 0.13;
  if (sg) leapShot();
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, o = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(Math.min(A.r, 2) + 0.3); streak(S, apex.clone().add(o).add(V(0, 3, 0)), top.clone().add(o), { pal, r: 0.1 * ka, life: 0.35, len: 0.8, ease: ease.in }); }
  if (sg) S.tube('fire', { a: apex.clone().add(V(0, 6, 0)), b: top, pal, life: 0.4, r0: 0.5, r1: Math.min(A.r, 2) + 1, cap: 0.3, mask: [0, 0.8, 0, 0], ext: [-0.2, -0.5, 0, 0], flow: [2, 0.3, 0.2, 2.5], fn: (f, k) => { const h = C.mid(); f.path(h.clone().add(V(0, 8, 0)), h.clone().add(V(0, -1.2, 0))); f.ero = 0.15 + seg(f.t, fall, 0.4); } });
  await C.tw(fall, (k) => { C.o.position.lerpVectors(apex, top, k); tilt(C, A, 1.1); squash(A, -0.15); sh = 0.6 + k * 0.4; }, (t) => t * t);
  shadow.kill();
  closeUp(C, { room: sg ? 4.4 : 3.1, up: 0.2, lead: 0.1, h: 2.2, ang: 60 });
  const p = C.target();
  const landed = C.hit();
  impact(C, p, 1.25 * K, pal, { sx: 1.5, sy: 0.75, roll: 0, n: 14, post: 1.6 });
  S.shake(1.1); snd('rock');
  const R = (Math.max(Math.min(D.r, 2.5), Math.min(A.r, 2.5)) + 1.2) * (sg ? 1.5 : 1);
  crater(S, C.dh, R * 1.9, { pal, heat: sg ? 1.5 : 0.9, life: 3.5 });
  heave(S, C.dh, R * 1.1, { n: sg ? 14 : 10, s: Math.min(R * 0.34, 0.85) });
  debris(S, C.dh.clone().setY(0.3), sg ? 20 : 14, { r: R * 0.7, sp: 5 * K, up: 8 * Math.sqrt(K), s: 0.2 * Math.sqrt(K) });
  dustWave(S, C.dh, R * 1.1, { n: 12, s: 0.55 * Math.min(K, 1.7), sp: 7 * K, a: 0.5, l: 0.75 });
  shockSkirt(S, C.dh, R * 2.6, 1.1 * K, pal, 0.5);
  groundRing(S, C.dh, R * 3, { pal, life: 0.55, w: 0.3 });
  spikes(S, C.dh, sg ? 12 : 7, 2.2 * K, { pal, r: R * 0.8, w: 0.3 * K });
  if (!S.indoor) leaves(S, C.dh.clone().setY(0.4), 10, 6, { r: R });
  S.grassWave(C.dh, 10 * K, 0.9);
  surgeHit(C, pal, p, { crater: false, beam: true, dust: false });
  if (sg) for (let i = 1; i < 3; i++) S.after(i * 0.15, () => { shockSkirt(S, C.dh, R * (2.6 + i), 1.5, pal, 0.6); S.shake(0.8); });
  // static left by the crush
  if (landed) for (let i = 0; i < (sg ? 8 : 4); i++) S.after(0.15 + i * 0.09, () => bolt(S, C.mid(D).add(rdir(0.5 * scaleOf(D))), 0.8 * scaleOf(D), { life: 0.22 }));
  S.setDim(0, 3);
  const hold = sg ? 0.5 : 0.3;
  await C.tw(hold, (k, t) => {
    C.o.position.lerpVectors(top, land, Math.min(1, t * 3)); tilt(C, A, lerp(1.1, 0.2, ease.out(seg(t, 0.4, 1))));
    squash(A, 0.25 * spring(t * hold, 25, 8)); if (landed) squash(D, 0.5 * (1 - ease.in(seg(t, 0.5, 1))));
  }, ease.lin);
  D.c.obj.scale.setScalar(D.s);
  await retreat(C, 0.42, 1.2);
  dust(S, C.home, 6, { s: 0.5 });
}
