import * as THREE from 'three';
import { GEO } from '../../geo.js';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, CARD } from '../../stage.js';
import { snd, faceCam, ring, groundRing, star, flare, glowAt, scorch, sparks, gather, glints, dust, smoke, streak, pillar } from '../../kit.js';
import { EP } from './core.js';
import { bolt, arcPath, loop, crackle } from './bolt.js';
import { voltWeb, voltRing, crater } from './cards.js';
import { sizeOf, radOf, side, around, frame, twoShot, surgeOn, surgeHit, hitPost, dFlash, aFlash, zaps, voltHit, shockHold, debris } from './common.js';

const bodyR = (s) => Math.max(Math.min(radOf(s), 2.4), s.h * 0.5);

// Glowing orb of charge that follows `at`. Returns a handle with .r and .kill().
function chargeOrb(S, at, life, pal, o = {}) {
  const h = { r: 0.01, pos: at.clone() };
  const g = S.card(CARD.glow, { pal, life, glow: 1.1, order: 22, fn: (f) => { f.mesh.position.copy(h.pos); faceCam(S, f.mesh); f.mesh.scale.setScalar(h.r * 4); } });
  const c = S.shape('energy', GEO.orb(), { pal, life, glow: 1.4, order: 23, flow: [2, 1, 1, -2], mask: [0, 0, 0, 0.8], ext: [0, 0.9, 0, 0], fn: (f, k, dt) => { f.mesh.position.copy(h.pos); f.mesh.scale.setScalar(Math.max(0.01, h.r * (0.9 + Math.sin(f.t * 60) * 0.1))); f.mesh.rotation.y += dt * 8; f.ero = -0.3; } });
  const ls = Array.from({ length: o.loops ?? 2 }, (_, i) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(i * 1.3 + 0.4, i * 0.9, 0.3)); const b = loop(S, h.pos, 1, { quat: q, life, pal, w: o.w || 0.035, n: 16, jag: 0.1 }); b.q = q; return b; });
  const t = S.task(life, (k, dt, tt) => ls.forEach((b, i) => { b.st.r = h.r * (1.5 + i * 0.35); b.q.setFromEuler(_e.set(tt * 4 + i * 1.3, tt * 3 + i, 0.3)); }));
  h.kill = () => { g.kill(); c.kill(); ls.forEach((b) => b.kill()); t.t = 1e9; };
  return h;
}
const _e = new THREE.Euler();

async function chargeUp(C, dur, pal, K = 1) {
  const S = C.S, A = C.A, R = bodyR(A);
  C.play('charge', dur); snd('electric');
  crackle(S, () => C.mid(), R, dur, { pal, rate: 30 * K, w: 0.035 * K, out: true });
  gather(S, () => C.mid(), 20 * K, R * 2.4, { pal, over: dur * 0.6 });
  glowAt(S, C.home, R * 4, { pal, ground: true, life: dur + 0.3, glow: 0.7 });
  await C.windup(dur, 0.35, (k, t) => { aFlash(C, pal[1], (Math.floor(t * dur * 20) % 2 ? 0.35 : 0.1) * k); S.light(C.mid(), pal[1], 100 * k); S.shake(0.06 * K); });
  aFlash(C);
}
// A sustained beam of intertwined bolts.
function beam(S, a, b, w, life, pal, o = {}) {
  const L = (typeof a === 'function' ? a() : a).distanceTo(b), n = o.n || 3, grow = o.grow ?? 0.06;
  const wk = (k, t) => 1 + 0.8 * Math.exp(-t * 12);
  bolt(S, a, b, { w, life, pal, grow, branches: o.branches ?? 5, brLen: 0.7, jag: o.jag ?? Math.min(0.7, L * 0.08), levels: 4, rough: 0.62, every: 0.05, ends: false, glow: 1.3, wk, ctl: o.ctl });
  for (let i = 0; i < n; i++) bolt(S, a, b, { w: w * 0.4, life, pal, grow: grow * 1.3, jag: (o.jag ?? Math.min(0.7, L * 0.08)) * 2, levels: 4, every: 0.04, branches: 1, ctl: o.ctl, glow: 1 });
  if (o.helix) for (let i = 0; i < o.helix; i++) {
    const hr = w * 5, ph = (i / o.helix) * TAU;
    const bb = arcPath(S, (u, out) => { const s = typeof a === 'function' ? a() : a; out.lerpVectors(s, b, u); const an = ph + u * 12 - bb.t * 25, r = hr * Math.sin(Math.PI * u) ** 0.5; out.x += Math.cos(an) * r; out.y += Math.sin(an) * r; return out; }, { n: 40, jag: w * 0.8, w: w * 0.3, life, pal, grow: grow * 1.5 });
  }
}
function skyStrike(S, p, w, pal, o = {}) {
  const top = V(p.x + rand(-2, 2), o.h || 16, p.z + rand(-2, 2)), g = V(p.x, 0.05, p.z);
  bolt(S, top, g, { w, life: o.life || 0.28, pal, grow: 0.05, branches: o.branches ?? 4, brLen: 0.6, jag: 1.6, levels: 5, rough: 0.55, every: 0.07, ends: false, glow: 1.4, wk: (k, t) => 1 + Math.exp(-t * 10) });
  voltWeb(S, g, 2 + w * 10, { pal, life: 0.6 }); voltRing(S, g, 2.5 + w * 10, { pal, ground: true });
  sparks(S, g.clone().setY(0.3), 16, 12, { pal, up: 5 });
  glowAt(S, g, 5, { pal, ground: true, glow: 0.9, life: 0.4 });
}
function stormCloud(S, c, r, dur) {
  for (let i = 0, N = cnt(22); i < N; i++) { const a = rand(0, TAU), d = r * Math.sqrt(rand()), s = rand(1.6, 2.6) * (r / 5); S.P.add(SH.puff, around(c, a, d, c.y + rand(-0.5, 0.8)), V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(1.2), { c: i % 3 ? 0x4a4a6a : 0x6a6488, s: s * 0.4, s1: s * 1.2, grow: 1, life: dur * rand(0.85, 1.1), a: 0.85, spin: 0.4 }); }
  for (let i = 0; i < 10; i++) S.after(rand(0.1, dur * 0.8), () => { const a = around(c, rand(0, TAU), r * 0.8, c.y - 0.6), b = around(c, rand(0, TAU), r * 0.8, c.y - 0.6); bolt(S, a, b, { w: 0.06, life: 0.15, branches: 2 }); glowAt(S, a, 3, { pal: EP.volt, life: 0.2, glow: 0.8 }); });
}
function voltPillar(S, p, r, h, dur, pal) {
  pillar(S, p, r, h, { pal, life: dur, glow: 1.3 });
  for (let i = 0; i < 4; i++) { const ph = (i / 4) * TAU; const b = arcPath(S, (u, out) => { const a = ph + u * 7 + b.t * 14, rr = r * (1.3 - u * 0.5); return out.set(p.x + Math.cos(a) * rr, u * h, p.z + Math.sin(a) * rr); }, { n: 28, jag: 0.18, w: 0.07, life: dur, pal, grow: 0.15, recede: 0.4 }); }
  beam(S, V(p.x, h + 6, p.z), V(p.x, 0, p.z), 0.3, dur * 0.6, pal, { n: 3, branches: 6, jag: 0.8 });
}

// ---------- Thunder Shock ----------
async function thundershock(C) {
  const S = C.S, G = C.surge, pal = G ? EP.voltS : EP.volt, K = G ? 1.8 : 1, z = Math.sqrt(sizeOf(C.A) * sizeOf(C.D)), sd = side(C);
  surgeOn(C, pal); C.camA({ d: G ? 1.4 : 1 });
  await chargeUp(C, G ? 0.5 : 0.32, pal, K);
  C.play('shoot', 0.6); C.lunge(1.1); snd('electric');
  if (G) twoShot(C, { top: 7, bias: 0.55 }); else C.camTwo({ d: 0.95, bias: 0.5 });
  const src = () => C.mid().addScaledVector(C.dir, radOf(C.A) * 0.7), to = C.front(0.3);
  flare(S, src(), 1.3 * K, { pal, life: 0.25 });
  const zap = (w, life) => bolt(S, src, to.clone().add(rdir(0.2)), { w: w * z, life, pal, zig: true, n: 7, jag: 0.55 * K, every: 0.07, grow: 0.05, branches: 2, brLen: 0.6, glow: 1.2 });
  zap(0.09 * K, 0.4);
  if (G) {
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, ctl = C.at(C.dist * 0.5, 0, 3).addScaledVector(sd, Math.cos(a) * 6).add(V(0, Math.sin(a) * 3.5 + 1, 0)); bolt(S, src, to, { ctl, w: 0.1, life: 0.7, delay: i * 0.03, pal, grow: 0.1, branches: 3, jag: 0.6, glow: 1.2 }); }
    beam(S, src, to, 0.16, 0.7, pal, { n: 2 });
  }
  C.recoil(0.3, 0.4);
  await C.wait(0.06);
  C.hit(); voltHit(C, to, K * Math.sqrt(sizeOf(C.D)), pal); hitPost(C, to, 0.8); surgeHit(C, pal, to);
  S.post({ flash: 0.08, col: pal[2] });
  if (G) { voltPillar(S, C.dh, 1.5, 10, 0.9, pal); scorch(S, C.dh, 3.5); }
  else { S.after(0.18, () => { zap(0.07, 0.22); star(S, to, 1, { pal, life: 0.15 }); }); scorch(S, C.dh, 1.4, 2.5); }
  await shockHold(C, G ? 0.75 : 0.42, pal, 0.12 * K);
  await C.back(0.2);
}

// ---------- Thunder Wave ----------
async function thunderwave(C) {
  const S = C.S, D = C.D, G = C.surge, pal = EP.wave, K = G ? 1.6 : 1, R = bodyR(D) + 0.35;
  surgeOn(C, pal); if (G) S.setDim(0.5);
  C.camTwo({ d: G ? 1.2 : 0.95, bias: 0.5 });
  C.play('shoot', 0.7, C.A, { windup: true }); snd('electric');
  crackle(S, () => C.mid(), bodyR(C.A), 0.3, { pal, rate: 25 });
  await C.windup(0.25, 0.3, (k) => aFlash(C, pal[1], k * 0.25));
  aFlash(C); C.lunge(1);
  const a = C.mid().addScaledVector(C.dir, radOf(C.A)), b = C.target(), fly = 0.45, n = G ? 6 : 4, gap = 0.08;
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), C.dir);
  for (let i = 0; i < n; i++) {
    const c = a.clone(), d = i * gap;
    const L = loop(S, c, 1, { quat: q, life: fly, delay: d, pal, w: 0.05 * K, n: 22, jag: 0.1 * K, wave: 6, fade: 0.15 });
    const L2 = loop(S, c, 1, { quat: q, life: fly, delay: d, pal, w: 0.025 * K, n: 18, jag: 0.14, fade: 0.15 });
    S.task(d + fly, (k, dt, t) => { const u = seg(t, d, d + fly); c.lerpVectors(a, b, u); L.st.r = lerp(0.35, R * 1.15, ease.out(u)) * (G ? 1.3 : 1); L2.st.r = L.st.r * 0.8; L.st.a = t * 8; });
  }
  C.recoil(0.2, 0.4);
  await C.wait(fly);
  frame(C, C.target(), Math.max(4.2, R * 4.2) * (G ? 1.3 : 1), { ang: 0.95, h: 0.45, orbit: 0.25 });
  C.o.position.copy(C.home); C.lunge(0);
  C.hit(); snd('electric');
  const hold = G ? 1.0 : 0.75, bands = G ? 5 : 3;
  voltRing(S, b, R * 2.4, { pal }); voltWeb(S, C.dh, R * 2, { pal, life: hold + 0.2, glow: 0.7 });
  for (let i = 0; i < bands; i++) {
    const y = lerp(0.3, Math.max(D.h, 1.2), (i + 0.5) / bands), c = C.dh.clone().setY(y);
    const tq = new THREE.Quaternion(), tilt = (i % 2 ? 1 : -1) * 0.22;
    const L = loop(S, c, R, { quat: tq, life: hold + 0.1, pal, w: 0.05, n: 26, jag: 0.09, grow: 0.15, delay: i * 0.05, wave: 5 });
    S.task(hold + 0.4, (k, dt, t) => { tq.setFromEuler(_e.set(-Math.PI / 2 + tilt, 0, t * 5 * (i % 2 ? 1 : -1) + i, 'YXZ')); tq.setFromEuler(_e.set(t * 0 + tilt, t * 4 * (i % 2 ? 1 : -1) + i * 2, 0, 'YXZ')).multiply(_flat); L.st.r = R * lerp(1.8, 0.95, ease.out(seg(t, i * 0.05, i * 0.05 + 0.3))) * (1 + Math.sin(t * 30 + i) * 0.04); });
  }
  if (G) {
    for (let i = 0; i < 6; i++) { const an = (i / 6) * TAU, g = around(C.dh, an, R * 2.2, 0.05), top = C.dh.clone().setY(D.h + 2); bolt(S, g, top, { ctl: around(C.dh, an, R * 2.4, D.h + 1.5), w: 0.06, life: hold, pal, grow: 0.2, jag: 0.25 }); }
    pillar(S, C.dh, R * 1.3, 8, { pal, life: 0.9 });
  }
  crackle(S, () => C.mid(D), bodyR(D), hold, { pal, rate: 20 });
  glints(S, b, 10, R * 1.2, { pal, over: hold });
  C.play('hit', 0.5, D, { power: 0.2 });
  const r0 = C.drot0.z;
  await C.tw(hold, (k, t) => { const on = Math.floor(t * hold * 14) % 3 === 0; dFlash(C, pal[1], on ? 0.4 : 0.12); D.c.obj.rotation.z = r0 + (on ? 0.05 : -0.02) * (1 - t); S.light(b, pal[1], 60); }, ease.lin);
  D.c.obj.rotation.z = r0; dFlash(C, pal[1], 0);
  crackle(S, C.target(), bodyR(D), 0.8, { pal, rate: 7, w: 0.03 });
}
const _flat = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2);

// ---------- Spark ----------
async function spark(C) {
  const S = C.S, A = C.A, G = C.surge, pal = G ? EP.voltS : EP.volt, K = G ? 1.7 : 1, R = bodyR(A) * (G ? 1.3 : 1), sd = side(C);
  surgeOn(C, pal); C.camA({ d: G ? 1.4 : 1 });
  await chargeUp(C, G ? 0.45 : 0.28, pal, K);
  C.play('attack', 0.6); snd('electric'); snd('whoosh');
  C.camTwo({ d: G ? 1.25 : 1, bias: 0.55 });
  const pts = G ? [C.at(C.dist * 0.3).addScaledVector(sd, -2.5), C.at(C.dist * 0.55).addScaledVector(sd, 2), C.at(C.dist * 0.75).addScaledVector(sd, -1.5), C.at(C.dist + 3.5)] : [C.meleeSpot(-0.1, 0.4)];
  const dur = G ? 0.4 : 0.26, life = dur + 0.15;
  const mid = () => C.mid();
  // charged shell around the runner
  const shell = S.tube('energy', { a: mid(), b: mid().add(C.dir), pal, life, r0: R * 0.2, r1: R * 1.15, cap: 0.35, flow: [2, 0.3, 0.5, 3], mask: [0, 0.8, 0, 1.0], ext: [0, 0.45, 1, 0], glow: 1, order: 12, fn: (f) => { const m = mid(); f.path(m.clone().addScaledVector(C.dir, -3 * K), m.clone().addScaledVector(C.dir, R * 1.1)); f.ero = seg(f.t, dur, life); } });
  for (let i = 0; i < 4; i++) { const ph = i * 1.57; const b = arcPath(S, (u, out) => { const an = ph + u * 5 + b.t * 30, r = R * (0.3 + u * 0.9); return out.copy(mid()).addScaledVector(C.dir, lerp(-3.2 * K, R * 0.8, u)).addScaledVector(sd, Math.cos(an) * r).add(_v.set(0, Math.sin(an) * r, 0)); }, { n: 16, jag: 0.12, w: 0.045 * K, life, pal }); }
  crackle(S, mid, R, dur, { pal, rate: 50, out: true, w: 0.045 });
  S.emit(dur, 80, () => sparks(S, mid().add(rdir(R * 0.6)), 1.4, 4, { pal, g: 2 }));
  S.post({ blur: 0.4, at: C.target() });
  let struck = false;
  const strike = () => {
    struck = true; shell.kill();
    if (!G) C.camD({ d: 1.25 });
    const p = C.front(0.4); C.hit(); voltHit(C, p, 1.25 * K * Math.sqrt(sizeOf(C.D)), pal); hitPost(C, p, 1.2); surgeHit(C, pal, p);
    S.post({ flash: 0.12, col: pal[2] });
    for (let i = 0; i < 6; i++) { const an = (i / 6) * TAU; bolt(S, C.dh.clone().setY(0.1), around(C.dh, an, 3 * K, 0.1), { w: 0.05, life: 0.35, pal, ground: true, grow: 0.08, jag: 0.4, prof: (u) => 1 - u * 0.8 }); }
    dust(S, C.dh, 6, { dir: C.dir, sp: 5 }); scorch(S, C.dh, 1.6 * K, 3);
    if (G) { voltPillar(S, C.dh, 1.6, 11, 0.9, pal); for (let i = 0; i < 4; i++) S.after(i * 0.1, () => skyStrike(S, around(C.dh, i * 1.7 + 2, 3), 0.14, pal)); }
  };
  for (let i = 0; i < pts.length; i++) {
    const a = mid(), b = pts[i].clone().setY(A.cy), d = G ? dur / pts.length : dur;
    bolt(S, a, b, { w: 0.12 * K, life: 0.45, pal, grow: d, branches: 3, jag: 0.35, glow: 1.2 });
    bolt(S, a.clone().setY(0.1), b.clone().setY(0.1), { w: 0.05, life: 0.6, pal, ground: true, grow: d, jag: 0.4 });
    streak(S, a, b, { pal, r: R * 0.6, life: d + 0.3, len: 0.9, glow: 0.8 });
    await C.moveTo(pts[i], d, { e: G ? ease.lin : (t) => t * t, l1: 1.4, fn: () => { aFlash(C, pal[1], 0.4); if (G && !struck && C.o.position.clone().sub(C.home).dot(C.dir) > C.dist - 0.8) strike(); } });
  }
  aFlash(C); if (!struck) strike();
  if (!G) C.moveTo(C.o.position.clone().addScaledVector(C.dir, -0.8), 0.2, { hop: 0.3, e: ease.out });
  await shockHold(C, G ? 0.65 : 0.35, pal, 0.15);
  if (G) bolt(S, mid(), C.home.clone().setY(A.cy), { w: 0.08, life: 0.35, pal, grow: 0.2 });
  await C.back(G ? 0.3 : 0.36, G ? 0 : 0.6);
}
const _v = V();

// ---------- Thunderbolt ----------
async function thunderbolt(C) {
  const S = C.S, A = C.A, D = C.D, G = C.surge, pal = G ? EP.voltS : EP.volt, K = G ? 1.6 : 1, zd = Math.sqrt(sizeOf(D)), R = bodyR(A), sd = side(C);
  S.setDim(G ? 0.8 : 0.6); S.setVig(G ? 0.5 : 0.38); surgeOn(C, pal);
  const ch = G ? 0.75 : 0.6, lift = G ? 1.5 : 0;
  frame(C, C.at(0.3, 0, A.cy + 0.4 + lift), (A.h * 1.9 + 2.5) * (G ? 1.5 : 1), { ang: 0.8, from: 1, h: -0.25, fov: 46, push: 0.15, orbit: 0.2 });
  const orbAt = G ? C.at(0.5, 0, A.h + lift + 1.8) : C.mid().addScaledVector(C.dir, radOf(A) + 0.5);
  const orb = chargeOrb(S, orbAt, 3, pal, { loops: G ? 3 : 2, w: 0.04 * K }), oR = (G ? 1.1 : 0.4) * Math.sqrt(sizeOf(A));
  voltWeb(S, C.home, R * 3 * K, { pal, life: ch + 0.4 });
  for (let i = 0; i < 6 * K; i++) S.after(rand(0, ch * 0.8), () => bolt(S, around(C.home, rand(0, TAU), R + rand(1.5, 3) * K, 0.05), G ? orbAt : C.mid(), { w: 0.05 * K, life: 0.15, pal, grow: 0.06, branches: 1 }));
  if (G) { gather(S, orbAt, 50, 5, { pal, over: 0.5, s: 0.07 }); for (let i = 0; i < 3; i++) bolt(S, () => C.mid(), orbAt, { w: 0.06, life: ch, pal, jag: 0.5 }); }
  S.task(ch, (k) => { orb.r = 0.05 + oR * ease.out(k); C.o.position.y = lift * ease.out(k); });
  await chargeUp(C, ch, pal, 1.4 * K);
  C.o.position.y = lift;

  // release
  C.play('shoot', 1.2); C.lunge(1.2); snd('electric'); snd('bighit');
  const c0 = C.at(-2.5, (8.5 + C.big) * (G ? 1.35 : 1), 1.6), c1 = C.at(C.dist * 0.35, (11.5 + C.big * 1.2) * (G ? 1.3 : 1), 2.6);
  const dur = G ? 1.15 : 1.0, travel = 0.1;
  C.camOn = true; S.B.shift = 0;
  const camAt = (k) => S.camLock(c0.clone().lerp(c1, ease.io(k)), C.at(C.dist * lerp(0.5, 0.62, k), 0, (G ? 3.6 : 2.2) + C.big * 0.3), G ? 56 : 50);
  C.cam(c0, C.at(C.dist * 0.5, 0, 2.5), 50); S.task(dur + 0.6, (k) => { if (C.camOn) camAt(k); });
  const to = C.front(0.2), src = G ? () => orbAt : () => C.mid().addScaledVector(C.dir, radOf(A) * 0.8);
  if (!G) orb.kill();
  const ctl = G ? C.at(C.dist * 0.5, 0, orbAt.y + 2) : undefined;
  S.post({ flash: 0.25, col: pal[2], blur: 0.5, ab: 0.5, at: src() });
  flare(S, src(), 2.2 * K, { pal, life: 0.35, sx: 1.6 });
  beam(S, src, to, 0.17 * K * zd, dur, pal, { n: G ? 5 : 3, branches: 6, helix: G ? 0 : 2, ctl, grow: travel });
  S.tube('energy', { a: src(), b: to, c1: ctl, pal, life: dur, r: 0.55 * K * zd, taper: 0.1, cap: 0.05, flow: [2, 0.15, 0.5, -4], mask: [0, 0.1, 0.1, 1.2], ext: [0, 0.35, 1, 0], glow: 1, order: 12, fn: (f, k) => { f.path(src(), to, ctl); f.win(0, seg(f.t, 0, travel)); f.ero = 0.25 + seg(k, 0.7, 1); } });
  for (let i = 0; i < 4; i++) S.after(0.05 + i * 0.2, () => ring(S, src().clone().lerp(to, 0.15 + (i % 3) * 0.28), 1.8 * K, { pal, face: C.dir, life: 0.3, w: 0.15 }));
  glowAt(S, C.at(C.dist / 2), 8 * K, { pal, ground: true, life: dur, glow: 0.6 });
  S.emit(dur, 60, () => sparks(S, src().clone().lerp(to, rand()), 1.4, 5, { pal, g: 3 }));
  if (G) stormCloud(S, C.dh.clone().setY(11), 6, dur + 0.9);
  else stormCloud(S, C.dh.clone().setY(9.5), 3.5, dur + 0.6);
  await C.wait(travel);

  C.hit(); voltHit(C, to, 1.6 * K * zd, pal); hitPost(C, to, 1.6); S.shake(0.9);
  S.post({ flash: 0.25, col: pal[2], impact: G ? 0.5 : 0.25, at: to });
  if (G) { surgeHit(C, pal, to); S.setDim(0.7); }
  skyStrike(S, C.dh, 0.2 * K, pal, { h: G ? 11 : 10, life: 0.35 });
  scorch(S, C.dh, 2.6 * K * zd); crater(S, C.dh, 3 * K, { pal, glow: 1.2, hold: dur * 0.8 });
  const strikes = G ? 7 : 4;
  for (let i = 1; i <= strikes; i++) S.after((i / (strikes + 1)) * (dur - travel), () => {
    const q = i % 2 ? C.dh.clone().add(rdir(0.4).setY(0)) : around(C.dh, rand(1.8, 4.5), (radOf(D) + rand(1, 2.5)) * K);
    skyStrike(S, q, 0.13 * K, pal, { h: G ? 11 : 10 }); voltRing(S, to, 2.6 * K, { pal, life: 0.3 }); star(S, to.clone().add(rdir(0.5)), 1.3 * K, { pal, life: 0.15 });
    if (i % 2) snd('electric'); S.light(to, pal[1], 160);
  });
  crackle(S, () => C.mid(D), bodyR(D) * 1.2, dur, { pal, rate: 40, out: true, w: 0.05 });
  for (let i = 0; i < 5; i++) bolt(S, C.dh.clone().setY(0.1), around(C.dh, (i / 5) * TAU + 0.3, 3.5 * K, 0.1), { w: 0.05, life: dur - travel, pal, ground: true, jag: 0.5, every: 0.07, prof: (u) => 1 - u * 0.8 });
  S.task(dur - travel, (k) => { if (G) orb.r = oR * (1 - ease.in(k) * 0.8); else C.o.position.copy(C.home).addScaledVector(C.dir, -0.7); });
  await shockHold(C, dur - travel, pal, 0.3 * K);
  orb.kill();
  // finishing thunderclap
  snd('bighit'); S.shake(1); S.post({ flash: 0.2, col: pal[2], shock: 0.8, at: to });
  voltHit(C, to, 1.3 * K * zd, pal);
  if (G) { voltPillar(S, C.dh, 2, 13, 1.0, pal); debris(S, C.dh.clone().setY(0.3), 14, 8, { s: 0.2, up: 9 }); }
  else skyStrike(S, C.dh, 0.28, pal, { h: 10, life: 0.35, branches: 6 });
  smoke(S, C.target(), 4, { s: 0.7 * K });
  S.setDim(0, 3);
  const y0 = C.o.position.y, p0 = C.o.position.clone();
  await C.tw(0.5, (k, t) => { C.o.position.lerpVectors(p0, C.home, k); C.o.position.y = y0 * (1 - k); C.lunge(1 - t); if (G) D.c.obj.position.y = Math.sin(Math.PI * t) * 1.8; }, ease.io);
  C.camOn = false;
}

export const VOLT = { thundershock, thunderwave, spark, thunderbolt };
