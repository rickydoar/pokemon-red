import { GEO as SG } from '../../../geo.js';
import { tube as ntube, shape as nshape, SP, NC } from '../../nature/core.js';
import { goo, fumes, decal, burst as nburst } from '../../nature/common.js';
import { V, UP, TAU, PI, seg, rdir, ease, clamp, lerp, rand, SH, PAL, snd, ring, groundRing, flare, sparks, dust, gather, leaves, fissure, thrust, smear, pierce, crater,
  debris, dustWave, shockSkirt, spikes, aura, surgeHit, orient, topOf, baseOf, bodyH, sizeOf, reachOf, flash, expr, R, line, glintLine, GEO, FEATHER, acc2, accel, pop,
  mk, over, plane, aimY, size, camA, cam2, camD, spot, lift, pose, midOf, trails, dash, home, knock, charge, hitFx, land, rush, vortex, trail, coil, lance, hullOf } from './common.js';

const VENOM = [0x4a1488, 0xa040e0, 0xe090ff, 0xfbe8ff];
const VENOM_G = [0x5a0a70, 0xd040e0, 0xc8ff60, 0xffffff];
const GOO = [0x3a0c70, 0x8a30d0, 0xd080ff, 0xfbe8ff];
const DRILL = [0x2a58c0, 0x68a8ff, 0xc8e4ff, 0xffffff];
const DRILL_G = [0xb05008, 0xffa020, 0xffe080, 0xffffff];
const HORN = [0x1c2c58, 0x3c6aa8, 0x90c8e8, 0xffffff];
const HORN_FX = [0x3a7a10, 0x98d020, 0xe4ff70, 0xffffff];
const HORN_G = [0x6a3a08, 0xd89a20, 0xfff090, 0xffffff];

function bubbles(C, n, pal, o = {}) {
  const over = o.over ?? 0.9, r = C.rd, h = bodyH(C.D);
  nburst(C.S, n, over + 1, (B, i) => { const a = rand(0, TAU), d = r * rand(0.4, 1.2); B.add(SP.bubble, V(C.dh.x + Math.cos(a) * d, 0.2 + rand(0, h * 0.8), C.dh.z + Math.sin(a) * d), V(0, rand(0.8, 1.8), 0), { c: pal[1 + (i % 2)], s: 0.06, s1: rand(0.14, 0.28) * (o.k || 1), life: rand(0.6, 1), delay: rand(0, over), wob: 2, fade: 0.08, I: 0.6 }); });
}
function gooSplash(S, p, dir, r, pal) {
  nshape(S, 'goo', SG.crown(Math.floor(rand(0, 3))), { pal, life: 0.55, flow: [2, 0.6, 0, -0.8], mask: [0, 0, 0.1, 0], ext: [0.05, 0.5, 1, 0], wob: [0, 1, 5, 0.25], glow: 0.5, fn: (f, k) => {
    const m = f.mesh; if (f.t === 0) { m.position.copy(p); m.quaternion.setFromUnitVectors(UP, dir); m.rotateY(rand(0, 6)); }
    const e = ease.out(seg(k, 0, 0.6)), rr = r * (0.35 + 0.75 * e);
    m.scale.set(rr, Math.max(0.01, r * (0.2 + 0.8 * ease.out(seg(k, 0, 0.35))) * (1 - seg(k, 0.4, 1) * 0.6)), rr); f.u.uHel.value.x = 0.5 * k; f.ero = ease.in(seg(k, 0.3, 1)) * 0.8 + k * 0.2;
  } });
}
function gooArms(S, p, n, len, r, pal, dir) {
  for (let i = 0; i < n; i++) {
    const d = rdir().addScaledVector(dir, 0.8); d.y = Math.abs(d.y) * 0.8 + 0.2; d.normalize();
    const L = len * rand(0.7, 1.2), b = p.clone().addScaledVector(d, L); b.y = Math.max(0.05, b.y - L * 0.5);
    const c = p.clone().addScaledVector(d, L * 0.6); c.y += L * 0.4;
    ntube(S, 'goo', { lo: true, a: p, b, c1: c, pal, life: rand(0.45, 0.65), r0: r * 0.8, r1: r * 1.3, taper: 0.6, cap: 0.35, wob: [r * 0.3, 1, 6, 0.3], mask: [0, 0.2, 0, 0], flow: [1, 0.4, 0, -1], fn: (f, k) => { f.win(ease.in(k), ease.out(seg(k, 0, 0.5))); f.ero = seg(k, 0.5, 1) * 0.8; } });
  }
}

// ---------- Poison Jab: a flurry of venom-tipped stabs ----------
function jab(C, F, at, s, a, pal, o = {}) {
  const S = C.S, wind = o.wind || 0, go = o.go || 0.07, hold = o.hold || 0.12, T = wind + go, life = T + hold, d = F.dir(a);
  mk(C, GEO.spear(), { pal, acc: o.acc ?? 0xe8b0ff, glow: 1.1, charge: 0.6, order: 27, over: over(C), life, alpha: o.alpha ?? 0.95, fn: (f) => {
    const w = wind ? seg(f.t, 0, wind) : 1, k = seg(f.t, wind, T), out = seg(f.t, T, life);
    const x = -2.2 - 0.5 * ease.out(w) + 1.8 * k * k + 0.2 * ease.out(out);
    f.mesh.position.copy(at).addScaledVector(d, x * s);
    orient(S, f.mesh, a, s * (wind ? pop(w * 1.6) : 1), { flip: F.sd < 0, pitch: 0.3 });
    f.mesh.scale.x *= 1.25 - 0.25 * k; f.fade(out, 0.4);
  } });
  S.after(wind, () => trail(S, line(at.clone().addScaledVector(d, -3.6 * s), at.clone().addScaledVector(d, -0.6 * s)), go, { st: R.line, pal, w: 0.25 * s, len: 0.9, tail: 0.12, n: 6 }));
  return T;
}
export async function poisonjab(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, pal = sg ? VENOM_G : VENOM, s = clamp(sizeOf(D) * 0.55, 0.9, 1.7) * (sg ? 1.35 : 1.05), acc = sg ? 0xc8ff60 : 0xe8b0ff;
  charge(C, pal, 0.25);
  const to = spot(C, 1.6 * s, 1.0).setY(lift(C, 0.7));
  fumes(S, C.mid(), 4, pal[1], { r: C.ra, s: 0.5 * C.ka, life: 0.6 });
  await dash(C, to, { w: 0.2, d: 0.22, hop: 0.4, pal });
  const p = C.target().setY(Math.max(D.cy, 1.0 * s));
  camD(C, { at: p, r: 1.8 * s, lead: 2.6 * s, with: to, yaw: 1.25 });
  const F = plane(C, p);
  const n = sg ? 8 : 4, gap = sg ? 0.06 : 0.085;
  for (let i = 0; i < n; i++) {
    const q = F.at(rand(-0.3, 0.2) * s, ((i % 2 ? -1 : 1) * rand(0.3, 0.8)) * s), a = rand(-0.25, 0.25);
    const T = jab(C, F, q, s * 0.8, a, pal, { acc, alpha: 0.8 });
    if (i % 2 === 0) snd('whoosh');
    S.after(T, () => {
      pierce(S, q, 0.9 * s, { pal, life: 0.2 }); thrust(S, q, 1.3 * s, F.ang(a), { pal, n: 4, spread: 0.3, life: 0.2 });
      goo(S, q, 6, 5, GOO, { s: 0.08 * s, dir: C.dir, life: 0.7 }); knock(C, 0.5); if (i % 2 === 0) snd('weak');
    });
    await C.tw(gap, (k, t) => pose(C, to.clone().addScaledVector(C.dir, Math.sin(t * PI) * 0.35), 0.3, (i % 2 ? 1 : -1) * 0.15), ease.lin);
  }
  const wind = sg ? 0.28 : 0.2, T = jab(C, F, p, s * 1.3, 0.05, pal, { wind, hold: 0.35, acc });
  const tip = F.at(-1.3 * s, 0);
  gather(S, tip, 20, 2 * s, { pal, life: wind });
  coil(S, F.at(-3.6 * s, -0.1), F.at(-0.8 * s), 0.7 * s, 0.2 * s, T + 0.2, { pal, n: 2, w: 0.12 * s, st: R.line });
  await C.tw(wind, (k) => pose(C, to.clone().addScaledVector(C.dir, -0.4 * k), -0.25 * k), ease.out);
  snd('whoosh');
  await C.tw(T - wind, (k) => pose(C, to.clone().addScaledVector(C.dir, lerp(-0.4, 0.7, k)), lerp(-0.25, 0.45, k)), acc2);

  land(C); snd('water');
  hitFx(C, p, 1.1 * s, pal, { post: 1.4, n: 10, inner: 0.28 });
  pierce(S, p, 1.6 * s, { pal, life: 0.3 });
  thrust(S, p, 2.8 * s, F.ang(0.05), { pal, n: 7, spread: 0.4, life: 0.4 });
  gooSplash(S, p, C.dir, 0.9 * s, GOO);
  gooArms(S, p, sg ? 8 : 5, 1.7 * s, 0.12 * s, GOO, C.dir);
  goo(S, p, sg ? 60 : 30, 8, GOO, { s: 0.1 * Math.sqrt(s), dir: C.dir, up: 4 });
  decal(S, NC.splat, C.dh, (C.rd + 1.3) * (sg ? 1.8 : 1), GOO, { life: 2.8, glow: 0.7 });
  fumes(S, p, sg ? 8 : 4, pal[1], { r: C.rd + 0.4, s: 0.5 * s, life: 1.0, sp: 2, a: 0.35 });
  bubbles(C, sg ? 24 : 12, pal, { k: Math.sqrt(s) });
  S.shake(0.7);
  surgeHit(C, pal, p, { dust: false });
  if (sg) {
    lance(S, p, p.clone().addScaledVector(C.dir, 12), 1.2, 0.3, pal);
    gooSplash(S, C.dh.clone().setY(0.05), UP, 4, GOO);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU, q = C.dh.clone().add(V(Math.cos(a) * (C.rd + 1.2), -0.2, Math.sin(a) * (C.rd + 1.2)));
      ntube(S, 'goo', { lo: true, a: q, b: q.clone().setY(5 + (i % 2) * 2), pal: GOO, life: 0.8, r0: 0.6, r1: 0.4, cap: 0.15, wob: [0.12, 1, 7, 0.5], mask: [0, 0, 0.15, 0], flow: [1, 0.1, 0.2, -1], fn: (f, k) => { f.win(0, ease.out(seg(k, 0, 0.3))); f.ero = seg(k, 0.45, 1); } });
    }
  }
  S.setDim(0, 3);
  await C.tw(sg ? 0.55 : 0.32, (k) => pose(C, to.clone().addScaledVector(C.dir, 0.7 * (1 - k)), 0.45 * (1 - k)), ease.io);
  await home(C, 0.34, 0.4);
}

// ---------- Drill Peck: corkscrew in behind a spinning drill ----------
export async function drillpeck(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, pal = sg ? DRILL_G : DRILL, ka = C.ka, K = C.kd * (sg ? 1.5 : 1.1);
  const s = clamp(0.5 + 0.45 * ka, 0.85, 1.4) * (sg ? 1.45 : 1), nose = Math.min(reachOf(A, C.dir), 2.2);
  const hover = C.at(-0.4, 0, Math.max(0.15, D.cy - A.cy + 0.1));
  camA(C, { yaw: PI - 1.25, pad: 0.7, lead: 2.6 * s, top: 0.8 });
  charge(C, pal, 0.25); expr(C, A, 'determined');
  const st = { g: 0, spin: 0, w: 8, push: 0 }, tip = V(), root = V();
  const place = () => { root.copy(C.mid()).addScaledVector(C.dir, nose * 0.85 + st.push); tip.copy(root).addScaledVector(C.dir, 2.1 * s); };
  const drill = mk(C, GEO.drill(), { pal, acc: sg ? 0xfff0b0 : 0xffc83a, skin: 'gloss', glow: 1, charge: 0.5, order: 22, over: 1.5, ink: 0.022, fn: (f, k, dt) => {
    st.spin += st.w * dt; place(); f.mesh.position.copy(tip); aimY(f.mesh, C.dir, UP, st.spin);
    const g = Math.max(0.001, s * st.g); f.mesh.scale.setScalar(g);
  } });
  const w = sg ? 0.45 : 0.35;
  C.play('charge', w); snd('whoosh');
  dust(S, C.home, 6, { sp: 4 });
  gather(S, () => tip, 16, 2 * s, { pal, life: 0.25, over: 0.1 });
  await C.tw(w, (k, t) => { st.g = pop(seg(t, 0.1, 0.6)); st.w = lerp(8, 40, t); pose(C, C.home.clone().lerp(hover, k), 0.3 * k); }, ease.out);
  place(); flare(S, tip.clone(), 1 * s, { pal, life: 0.2 });

  const fly = 0.26, grind = sg ? 0.5 : 0.32;
  const to = C.at(Math.max(1.5, C.dist - nose * 0.85 - 2.1 * s - Math.min(reachOf(D, C.back3), 2.2) * 0.3), 0, hover.y);
  cam2(C, { yaw: 1.2, push: 0.08, k: 5, fill: 1.02, top: sg ? 2 : 0.6 });
  coil(S, () => root.clone().addScaledVector(C.dir, -0.6 * s), () => tip, 0.95 * s, 0.1 * s, fly + grind + 0.15, { pal, n: 2, w: 0.1 * s, turns: 1.5, spin: -25, st: R.line });
  snd('whoosh'); C.play('attack', 0.7);
  const a0 = midOf(A, hover), b0 = midOf(A, to);
  coil(S, a0, b0, 0.7 * s, 0.7 * s, fly + 0.2, { pal, n: 2, w: 0.1 * s, turns: 2, st: R.air });
  trails(C, a0, b0, pal, fly, { n: 5, e: accel });
  const roll = sizeOf(A) < 2.6 ? TAU * 2 : 0;
  await C.tw(fly, (k) => pose(C, hover.clone().lerp(to, k), 0.3, roll * k), accel);

  place();
  camD(C, { at: tip.clone().lerp(C.target(), 0.5), r: 2.0 * K, with: to, yaw: 1.35 });
  const p = tip.clone(), F = plane(C, p);
  land(C);
  hitFx(C, p, 0.9 * K, pal, { post: 1.2, n: 10 });
  vortex(S, p.clone().addScaledVector(C.dir, 0.8 * K), 1.4 * K, { pal, life: grind + 0.3, hold: 0.6, spin: 4, order: 19 });
  // grind
  let tick = 0;
  await C.tw(grind, (k, t) => {
    st.push = 0.35 * s * t + Math.sin(t * 60) * 0.05; pose(C, to.clone().addScaledVector(C.dir, 0.3 * t), 0.3, roll * t * 0.5);
    sparks(S, p, 4, 14, { pal: Math.random() < 0.5 ? PAL.gold : pal, dir: C.back3, spread: 1.2 });
    if (t * grind >= tick) { tick += 0.09; ring(S, p.clone().addScaledVector(C.dir, -0.3), 1.8 * K, { pal, face: C.dir, life: 0.25, w: 0.2, depthTest: false, order: 24 }); snd('weak'); }
    if (C.landed) D.c.wobble = 1; S.shake(0.35);
  }, ease.lin);
  // break through
  snd('bighit');
  drill.held = false; const fn = drill.fn;
  drill.release(0.3, (f, k, dt) => { st.push = 0.35 * s + k * 1.2 * s; fn(f, k, dt); f.flash = 0.5 * (1 - k); f.fade(k, 0.2); });
  hitFx(C, p, 1.15 * K, pal, { post: 1.5, n: 12 });
  const end = p.clone().addScaledVector(C.dir, (sg ? 12 : 4.5) * (sg ? 1 : K));
  lance(S, p, end, 0.7 * K, 0.1, pal, { twist: 2, life: 0.5 });
  coil(S, p, end, 1.2 * K, 0.2, 0.5, { pal, n: 3, w: 0.15 * K, turns: 2.5, st: R.line });
  thrust(S, p, 2.8 * K, F.ang(0), { pal, n: 7, spread: 0.4 });
  leaves(S, p, sg ? 26 : 12, 6, { sh: SH.feather, cols: FEATHER, s: 0.24 * Math.sqrt(K) });
  S.shake(0.8);
  surgeHit(C, pal, p, { crater: false });
  if (sg) for (let i = 0; i < 5; i++) S.after(i * 0.05, () => vortex(S, p.clone().addScaledVector(C.dir, i * 1.8), 3 - i * 0.3, { pal, face: C.dir, depthTest: true, life: 0.5 }));
  S.setDim(0, 3);
  const from = to.clone().addScaledVector(C.dir, 0.3);
  await C.tw(sg ? 0.5 : 0.28, (k) => pose(C, from.clone().addScaledVector(C.dir, -0.8 * k), 0.3 * (1 - k)), ease.out);
  await home(C, 0.36, 0.8);
}

// ---------- Megahorn: grow a colossal horn, gore, and heave the target skyward ----------
export async function megahorn(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, skin = sg ? HORN_G : HORN, pal = sg ? PAL.gold : HORN_FX, ka = C.ka, K = C.kd * (sg ? 1.55 : 1.15);
  const s = clamp(0.55 + 0.4 * ka, 0.85, 1.4) * (sg ? 1.4 : 1), nose = Math.min(reachOf(A, C.dir), 2.2);
  const L = 3.1 * s;
  camA(C, { yaw: PI - 1.3, pad: 0.8, lead: L + 0.3, top: 0.8, pts: [C.at(-1.2 - C.ra, 0, A.cy)] });
  charge(C, pal, 0.35); expr(C, A, 'determined');
  // hovering attackers bring the horn down to the target's height
  const st = { up: 0.25, g: 1, drop: 0 }, gapY = clamp(A.cy - D.cy - 0.2, 0, 2), sink = Math.min(gapY * 0.6, Math.max(0, baseOf(A) - 0.1)), drop = gapY - sink, dir = V(), root = V(), tip = V();
  const place = () => {
    const u = st.up - Math.asin(clamp((st.drop * 0.7) / L, 0, 0.6)); dir.copy(C.dir).multiplyScalar(Math.cos(u)).setY(Math.sin(u));
    root.copy(C.mid()).addScaledVector(C.dir, nose * 0.3).add(V(0, bodyH(A) * 0.1, 0)); root.y -= st.drop * 0.3;
    tip.copy(root).addScaledVector(dir, L);
  };
  // local +X of the horn (its prongs) points up
  const horn = mk(C, GEO.horn(), { pal: skin, acc: sg ? 0xfff6c0 : 0xd8f070, skin: 'gloss', glow: 1.1, charge: 0.6, order: 20, over: 1.0, ink: 0.025, fn: (f) => {
    place(); f.mesh.position.copy(tip); aimY(f.mesh, dir, V().crossVectors(UP, dir).normalize()); size(f.mesh, s * st.g);
  } });
  const w = sg ? 0.6 : 0.48;
  C.play('charge', w); snd('surge');
  aura(S, () => C.o.position, A, pal, w + 0.1, sg ? 1.3 : 0.9, { a: 0.6, front: false });
  gather(S, () => tip, 30, 3 * s, { pal, over: w * 0.6, life: 0.25 });
  groundRing(S, C.home, 4 * ka, { pal, life: 0.5 });
  S.after(w * 0.8, () => { flare(S, tip.clone(), 1.5 * s, { pal, life: 0.3, sx: 1.6 }); glintLine(S, tip.clone(), 3 * s, { pal }); });
  await C.tw(w, (k, t) => {
    horn.reveal = seg(t, 0, 0.7); st.up = lerp(0.6, 0.05, ease.io(t)); horn.sheen = lerp(-0.2, 1.3, seg(t, 0.5, 1));
    pose(C, C.at(-1.0 * k), 0.3 * k); flash(A, pal[1], 0.2 * k); S.shake(0.12);
  }, ease.out);
  horn.reveal = 1; horn.sheen = -9;

  const from = C.at(-1.0), fly = 0.24;
  const to = C.at(Math.max(1, C.dist - nose * 0.3 - L * 0.9 - Math.min(reachOf(D, C.back3), 2.2) * 0.3), -0.2, lift(C, 0.7) - sink);
  cam2(C, { yaw: 1.25, back: 1, push: 0.08, k: 5, fill: 1.02, top: sg ? 3 : 0.8 });
  rush(C, pal, fly, { a: 0.5 });
  snd('whoosh'); C.play('attack', 0.7); A.c.move = 1;
  dustWave(S, from, C.ra, { n: 8, s: 0.5 * ka, sp: 6, a: 0.5 });
  trails(C, midOf(A, from), midOf(A, to), pal, fly, { n: 7, e: accel, w: 0.1 });
  coil(S, () => root, () => tip, 1.0 * s, 0.2 * s, fly + 0.3, { pal, n: 3, w: 0.14 * s, turns: 2, spin: 20 });
  for (let i = 0; i < 3; i++) S.after((i / 3) * fly, () => ring(S, tip.clone(), 2 * s, { pal, face: C.dir, life: 0.3, w: 0.2 }));
  S.emit(fly, 40, () => dust(S, C.o.position.clone().setY(0), 1.5, { s: 0.55 * ka, sp: 2 }));
  await C.tw(fly, (k) => { st.drop = drop * k; pose(C, from.clone().lerp(to, k), 0.3); }, accel);
  A.c.move = 0; flash(A);

  const toss = sg ? 3 : 1.5;
  camD(C, { r: 2.4 * K, with: to, yaw: 1.25, pts: [C.dh.clone().setY(topOf(D) + toss), midOf(A, to).addScaledVector(C.dir, L * 0.85).add(V(0, L * 0.5, 0)), ...hullOf(A, 0.5, 0, to)], fill: 0.95, push: 0.03 });
  place();
  const p = C.front(0.2).setY(clamp(tip.y, D.cy, D.cy + 0.6)), F = plane(C, p);
  land(C);
  hitFx(C, p, 1.2 * K, pal, { post: 1.8, n: 14 });
  pierce(S, p, 2 * K, { pal, life: 0.3 });
  thrust(S, p, 3 * K, F.ang(0.3), { pal, n: 8, spread: 0.45, life: 0.4 });
  for (let i = 0; i < 3; i++) S.after(i * 0.05, () => ring(S, p.clone().addScaledVector(C.dir, i * K), (2 + i * 0.7) * K, { pal, face: C.dir, life: 0.35, w: 0.25, depthTest: false, order: 25 }));
  smear(S, F.at(-1.5 * K, 1.2 * K), 2.6 * K, F.ang(0.7), 1.8, { pal, ccw: F.sd > 0, w: 0.3, grow: 0.12, life: 0.35 });
  crater(S, C.dh, 2.8 * K, { pal, heat: 1.2 });
  fissure(S, C.dh, C.dh.clone().addScaledVector(C.dir, 4 * K), 0.7 * K, { pal, heat: 1.2 });
  debris(S, C.dh.clone().setY(0.3), 16, { dir: C.dir, sp: 5, up: 9, s: 0.18 * Math.sqrt(K) });
  dustWave(S, C.dh, C.rd + 0.4, { n: 10, s: 0.5 * Math.min(K, 1.6), sp: 7, a: 0.5 });
  S.shake(1.2);
  surgeHit(C, pal, p, { crater: false, beam: true });
  if (sg) {
    lance(S, p, p.clone().addScaledVector(C.dir, 14).add(V(0, 3, 0)), 1.4, 3, pal, { life: 0.7 });
    spikes(S, C.dh, 12, 4, { pal, r: C.rd + 1, w: 0.45, up: 2, life: 0.6 });
    shockSkirt(S, C.dh, 8, 1.6, pal, 0.6);
  }
  S.setDim(0, 3);
  const hold = sg ? 0.7 : 0.55, r0 = C.drot0.y;
  await C.tw(hold, (k, t) => {
    st.up = lerp(0.05, 0.4, ease.out(seg(t, 0, 0.3)));
    pose(C, to.clone().addScaledVector(C.dir, 0.6 * ease.out(seg(t, 0, 0.3))), lerp(0.3, -0.2, ease.out(seg(t, 0, 0.3))) * (1 - seg(t, 0.6, 1)));
    horn.flash = 0.6 * (1 - seg(t, 0, 0.2)); horn.fade(t, 0.5);
    if (C.landed) { D.c.obj.position.y = 4 * t * (1 - t) * toss; if (sg) D.c.obj.rotation.y = r0 + t * TAU * 2; }
  }, ease.lin);
  horn.kill(); D.c.obj.position.y = 0; D.c.obj.rotation.y = r0;
  if (C.landed) { dust(S, C.dh, 8, { sp: 4 }); S.shake(0.4); }
  await home(C, 0.34, 0.4);
}
