import * as THREE from 'three';
import { V, TAU, seg, rdir, ease, lerp, rand, CARD } from '../../stage.js';
import { snd, faceCam, ring, star, flare, glowAt, scorch, sparks, gather, glints, dust, smoke, streak, pillar } from '../../kit.js';
import { EP } from './core.js';
import { bolt, arcPath, loop, crackle } from './bolt.js';
import { voltWeb, voltRing, crater } from './cards.js';
import { stormCloud, plasma } from './shapes.js';
import { sizeOf, radOf, bodyR, side, around, hull, body, shotA, shot2, shotD, dolly, surgeOn, surgeHit, hitPost, dFlash, aFlash, voltHit, shockHold, debris } from './common.js';

const _e = new THREE.Euler(), _v = V(), _flat = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2);

// Glowing orb of charge. Move h.pos, set h.r, call h.kill().
function chargeOrb(S, at, life, pal, o = {}) {
  const h = { r: 0.01, pos: at.clone() };
  const g = S.card(CARD.glow, { pal, life, glow: 0.9, order: 22, fn: (f) => { f.mesh.position.copy(h.pos); faceCam(S, f.mesh); f.mesh.scale.setScalar(h.r * 3.5); } });
  const ls = Array.from({ length: o.loops ?? 2 }, () => { const q = new THREE.Quaternion(); const b = loop(S, h.pos, 1, { quat: q, life, pal, w: o.w || 0.04, n: 18, jag: o.jag || 0.08 }); b.q = q; return b; });
  const c = plasma(S, life, pal, (f) => {
    f.mesh.position.copy(h.pos); f.mesh.scale.setScalar(Math.max(0.01, h.r * (1 + Math.sin(f.t * 50) * 0.06)));
    ls.forEach((b, i) => { b.st.r = h.r * (1.45 + i * 0.3); b.q.setFromEuler(_e.set(f.t * 4 + i * 1.3, f.t * 3 + i, 0.3)); });
  });
  h.kill = () => { g.kill(); c.kill(); ls.forEach((b) => b.kill()); };
  return h;
}
async function chargeUp(C, dur, pal, K = 1, lift = 0) {
  const S = C.S, R = bodyR(C.A);
  C.play('charge', dur); snd('electric');
  crackle(S, () => C.mid(), R * 1.1, dur, { pal, rate: 45 * K, w: 0.05 * K, out: true });
  gather(S, () => C.mid(), 18 * K, R * 2.4, { pal, over: dur * 0.6 });
  glowAt(S, C.home, R * 4, { pal, ground: true, life: dur + 0.3, glow: 0.6 });
  await C.windup(dur, 0.35, (k, t) => { C.o.position.y = lift * k; aFlash(C, pal[1], (Math.floor(t * dur * 18) % 2 ? 0.3 : 0.08) * k); S.light(C.mid(), pal[1], 100 * k); S.shake(0.06 * K); });
  aFlash(C);
}
const get = (x) => (typeof x === 'function' ? x() : x);
// Where current leaves the body: in front of the chest, or near the head of a tall creature.
const emitAt = (C, k = 0.8) => { const A = C.A, tall = seg(A.h, 2.4, 3.8); return C.mid().addScaledVector(C.dir, Math.min(radOf(A), 2) * k).add(_v.set(0, A.h * lerp(0.08, 0.3, tall), 0)); };
// A sustained torrent of intertwined bolts.
function beam(S, a, b, w, life, pal, o = {}) {
  const L = get(a).distanceTo(b), n = o.n || 3, grow = o.grow ?? 0.06, jag = o.jag ?? Math.min(0.8, L * 0.09);
  bolt(S, a, b, { w, life, pal, grow, branches: o.branches ?? 5, brLen: 0.7, jag, levels: 4, rough: 0.6, every: 0.055, ends: false, glow: 1.2, wk: (k, t) => 1 + 0.7 * Math.exp(-t * 12), ctl: o.ctl, prof: (u) => 0.6 + 0.4 * Math.min(1, u * 4) });
  for (let i = 0; i < n; i++) bolt(S, a, b, { w: w * 0.3, life, pal, grow: grow * 1.3, jag: jag * 1.7, levels: 4, every: 0.05, ctl: o.ctl });
  for (let i = 0; i < (o.helix || 0); i++) {
    const hr = w * 4.5, ph = (i / o.helix) * TAU;
    const bb = arcPath(S, (u, out) => { out.lerpVectors(get(a), b, u); const an = ph + u * 11 - bb.t * 22, r = hr * Math.sqrt(Math.max(0, Math.sin(Math.PI * u))); out.x += Math.cos(an) * r; out.y += Math.sin(an) * r; return out; }, { n: 36, jag: w * 0.7, w: w * 0.28, life, pal, grow: grow * 1.5 });
  }
}
function skyStrike(S, p, w, pal, o = {}) {
  const top = V(p.x + rand(-1.5, 1.5), o.h || 14, p.z + rand(-1.5, 1.5)), g = V(p.x, 0.05, p.z);
  bolt(S, top, g, { w, life: o.life || 0.3, pal, grow: 0.05, branches: o.branches ?? 4, brLen: 0.8, jag: 1.3, levels: 5, rough: 0.55, every: 0.08, ends: false, glow: 1.3, wk: (k, t) => 1 + 0.8 * Math.exp(-t * 10) });
  voltWeb(S, g, 1.6 + w * 6, { pal, life: 0.5, glow: 0.8 }); voltRing(S, g, 1.8 + w * 6, { pal, ground: true, life: 0.35 });
  sparks(S, g.clone().setY(0.3), 14, 12, { pal, up: 5 });
  glowAt(S, g, 4, { pal, ground: true, glow: 0.6, life: 0.4 });
  o.cloud?.flash();
}
function groundArcs(S, c, n, len, life, pal, w = 0.06) {
  for (let i = 0; i < n; i++) bolt(S, V(c.x, 0.1, c.z), around(c, (i / n) * TAU + rand(0.5), len * rand(0.7, 1.1), 0.1), { w, life, pal, ground: true, grow: 0.08, jag: len * 0.14, every: 0.07, prof: (u) => 1 - u * 0.85 });
}
function voltPillar(S, p, r, h, dur, pal) {
  pillar(S, p, r, h, { pal, life: dur, glow: 1.2 });
  for (let i = 0; i < 4; i++) { const ph = (i / 4) * TAU; const b = arcPath(S, (u, out) => { const a = ph + u * 7 + b.t * 14, rr = r * (1.3 - u * 0.5); return out.set(p.x + Math.cos(a) * rr, u * h, p.z + Math.sin(a) * rr); }, { n: 28, jag: 0.18, w: 0.08, life: dur, pal, grow: 0.15, recede: 0.4 }); }
  beam(S, V(p.x, h + 6, p.z), V(p.x, 0, p.z), 0.3, dur * 0.6, pal, { n: 3, branches: 6, jag: 0.9 });
}

// ---------- Thunder Shock ----------
async function thundershock(C) {
  const S = C.S, G = C.surge, pal = G ? EP.voltS : EP.volt, K = G ? 1.7 : 1, z = Math.sqrt(sizeOf(C.A) * sizeOf(C.D)), sd = side(C);
  surgeOn(C, pal); if (G) shotA(C, { pad: 1.2 }); else C.camA();
  await chargeUp(C, G ? 0.5 : 0.32, pal, K);
  C.play('shoot', 0.6); C.lunge(1.1); snd('electric');
  shot2(C, { pts: G ? [...hull(C.dh, 3, 0, 8), C.at(C.dist / 2, 0, 6)] : [], yaw: 1.25, fov: G ? 48 : 40 });
  const src = () => emitAt(C, 0.75), to = C.front(0.4);
  flare(S, src(), 1.2 * K, { pal, life: 0.25 });
  // the classic bold zigzag
  const zap = (w, life, off = 0) => bolt(S, src, to.clone().add(V(0, off, 0)), { w: w * z, life, pal, zig: true, n: 7, jag: 0.55 * K * z, every: 0.09, grow: 0.06, branches: 2, brLen: 0.5, glow: 1.1, prof: (u) => 0.65 + 0.6 * u });
  zap(0.15 * K, 0.42);
  bolt(S, src, to, { w: 0.04 * K, life: 0.4, pal, jag: 0.7, levels: 4, every: 0.04 });
  if (G) {
    for (let i = 0; i < 5; i++) { const a = (i / 4) * Math.PI, ctl = C.at(C.dist * 0.5, 0, 2).addScaledVector(sd, Math.cos(a) * 7).add(V(0, Math.sin(a) * 7, 0)); bolt(S, src, to, { ctl, w: 0.13, life: 0.7, delay: i * 0.03, pal, grow: 0.1, branches: 2, jag: 0.6, glow: 1.1 }); }
    beam(S, src, to, 0.18, 0.7, pal, { n: 2 });
  }
  C.recoil(0.3, 0.4);
  await C.wait(0.07);
  C.hit(); voltHit(C, to, K * Math.sqrt(sizeOf(C.D)), pal); hitPost(C, to, 0.8); surgeHit(C, pal, to);
  S.post({ flash: 0.06, col: pal[2] });
  if (G) { voltPillar(S, C.dh, 1.5, 10, 0.9, pal); scorch(S, C.dh, 3.5); }
  else { S.after(0.2, () => { zap(0.1, 0.24, 0.3 * z); star(S, to, 1, { pal, life: 0.15 }); }); scorch(S, C.dh, 1.4, 2.5); }
  await shockHold(C, G ? 0.75 : 0.45, pal, 0.12 * K);
  await C.back(0.2);
}

// ---------- Thunder Wave ----------
async function thunderwave(C) {
  const S = C.S, D = C.D, G = C.surge, pal = EP.wave, K = G ? 1.5 : 1, R = Math.min(bodyR(D), 2.2) + 0.4;
  surgeOn(C, pal); S.setDim(G ? 0.55 : 0.2);
  shot2(C, { pts: hull(C.dh, R * 1.3 * K, 0, D.h + 0.5), yaw: 0.8, pitch: 0.16 });
  C.play('shoot', 0.7, C.A, { windup: true }); snd('electric');
  crackle(S, () => C.mid(), bodyR(C.A), 0.3, { pal, rate: 30, w: 0.045 });
  await C.windup(0.25, 0.3, (k) => aFlash(C, pal[1], k * 0.22));
  aFlash(C); C.lunge(1);
  const a = emitAt(C, 1), b = C.target(), fly = 0.48, n = G ? 6 : 4, gap = 0.09;
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), C.dir);
  for (let i = 0; i < n; i++) {
    const c = a.clone(), d = i * gap;
    const L = loop(S, c, 1, { quat: q, life: fly, delay: d, pal, w: 0.065 * K, n: 40, jag: 0.045 * K, wave: 8, amp: 0.06, fade: 0.15, every: 0.05 });
    const L2 = loop(S, c, 1, { quat: q, life: fly, delay: d, pal, w: 0.03 * K, n: 20, jag: 0.12, fade: 0.15 });
    S.task(d + fly, (k, dt, t) => { const u = seg(t, d, d + fly); c.lerpVectors(a, b, u); L.st.r = lerp(0.3, R * 1.2, ease.out(u)) * (G ? 1.25 : 1); L2.st.r = L.st.r * 0.78; L.st.a = t * 6; });
  }
  C.recoil(0.2, 0.4);
  await C.wait(fly);
  shotD(C, { pts: hull(C.dh, R * 1.5 * (G ? 1.6 : 1), 0, D.h + (G ? 2.5 : 0.6)), pitch: 0.22, orbit: 0.25, k: 2 });
  C.o.position.copy(C.home); C.lunge(0);
  C.hit(); snd('electric');
  if (!C.connected) { voltRing(S, b, R * 1.6, { pal, life: 0.3 }); S.setDim(0, 4); await C.wait(0.4); return; }
  const hold = G ? 1.0 : 0.75, bands = G ? 5 : 3;
  voltRing(S, b, R * 1.6, { pal, life: 0.3 }); voltWeb(S, C.dh, R * 1.7, { pal, life: hold + 0.2, glow: 0.5 });
  for (let i = 0; i < bands; i++) {
    const y = lerp(Math.max(0.3, D.cy - D.h * 0.35), D.h * 0.95, (i + 0.5) / bands), c = C.dh.clone().setY(y), tq = new THREE.Quaternion(), dirn = i % 2 ? -1 : 1;
    const L = loop(S, c, R, { quat: tq, life: hold + 0.1, pal, w: 0.06, n: 40, jag: 0.05, grow: 0.15, delay: i * 0.05, wave: 8, amp: 0.06 });
    S.task(hold + 0.4, (k, dt, t) => { tq.setFromEuler(_e.set(0.2, t * 4 * dirn + i * 2, 0, 'YXZ')).multiply(_flat); L.st.r = R * lerp(1.7, 0.95, ease.out(seg(t, i * 0.05, i * 0.05 + 0.3))) * (1 + Math.sin(t * 25 + i) * 0.03); });
  }
  if (G) {
    for (let i = 0; i < 8; i++) { const an = (i / 8) * TAU, g = around(C.dh, an, R * 2.2, 0.05), top = C.dh.clone().setY(D.h + 2.2); bolt(S, g, top, { ctl: around(C.dh, an, R * 2.4, D.h + 1.8), w: 0.07, life: hold, pal, grow: 0.2, jag: 0.25 }); }
    pillar(S, C.dh, R * 1.3, 8, { pal, life: 0.9 });
  }
  crackle(S, () => C.mid(D), bodyR(D), hold, { pal, rate: 16, w: 0.04 });
  glints(S, b, 10, R * 1.2, { pal, over: hold });
  C.play('hit', 0.5, D, { power: 0.2 });
  const r0 = C.drot0.z;
  await C.tw(hold, (k, t) => { const on = Math.floor(t * hold * 14) % 3 === 0; dFlash(C, pal[1], on ? 0.4 : 0.1); D.c.obj.rotation.z = r0 + (on ? 0.05 : -0.02) * (1 - t); S.light(b, pal[1], 60); }, ease.lin);
  D.c.obj.rotation.z = r0; dFlash(C, pal[1], 0);
  crackle(S, C.target(), bodyR(D), 0.8, { pal, rate: 7, w: 0.035 });
}

// ---------- Spark ----------
async function spark(C) {
  const S = C.S, A = C.A, G = C.surge, pal = G ? EP.voltS : EP.volt, K = G ? 1.7 : 1, R = Math.min(bodyR(A), 1.8) * (G ? 1.3 : 1), sd = side(C);
  surgeOn(C, pal); if (G) shotA(C, { pad: 1.2 }); else C.camA();
  await chargeUp(C, G ? 0.45 : 0.28, pal, K);
  C.play('attack', 0.6); snd('electric'); snd('whoosh');
  shot2(C, { pts: G ? [C.at(C.dist + 4.5, 0, 1), ...hull(C.dh, 3, 0, 8)] : [], yaw: 1.2, fov: G ? 48 : 42 });
  const pts = G ? [C.at(C.dist * 0.3, -2.5), C.at(C.dist * 0.55, 2), C.at(C.dist * 0.75, -1.5), C.at(C.dist + 3.5)] : [C.meleeSpot(-0.1, 0.4)];
  const dur = G ? 0.4 : 0.28, life = dur + 0.12, mid = () => C.mid(), parts = [];
  // a comet of charge wrapped around the runner
  parts.push(S.tube('energy', { a: mid(), b: mid().add(C.dir), pal, life, r0: R * 0.15, r1: R * 1.15, cap: 0.3, flow: [2, 0.2, 0.3, 3], mask: [0, 0.8, 0, 1.0], ext: [0, 0.4, 1, 0], glow: 0.7, order: 12, fn: (f) => { const m = mid(); f.path(m.clone().addScaledVector(C.dir, -3.2 * K - R), m.clone().addScaledVector(C.dir, R * 1.15)); f.ero = 0.38 + seg(f.t, dur, life); } }));
  for (let i = 0; i < 4; i++) { const ph = i * 1.57; const b = arcPath(S, (u, out) => { const an = ph + u * 5 + b.t * 30, r = R * (0.25 + u * 0.95) * (u > 0.85 ? 1 - (u - 0.85) * 4 : 1); return out.copy(mid()).addScaledVector(C.dir, lerp(-3.4 * K, R, u)).addScaledVector(sd, Math.cos(an) * r).add(_v.set(0, Math.sin(an) * r, 0)); }, { n: 18, jag: 0.1, w: 0.055 * K, life, pal }); parts.push(b); }
  crackle(S, mid, R, dur, { pal, rate: 45, out: true, w: 0.05 });
  S.emit(dur, 80, () => sparks(S, mid().add(rdir(R * 0.6)), 1.4, 4, { pal, g: 2 }));
  S.post({ blur: 0.4, at: C.target() });
  let struck = false;
  const strike = () => {
    struck = true; if (!G) { parts.forEach((x) => x.kill()); shotD(C, { yaw: 1.1, pad: 1.6 }); }
    const p = C.front(0.4); C.hit(); voltHit(C, p, 1.25 * K * Math.sqrt(sizeOf(C.D)), pal); hitPost(C, p, 1.2); surgeHit(C, pal, p);
    S.post({ flash: 0.1, col: pal[2] });
    groundArcs(S, C.dh, 6, 2.8 * K, 0.4, pal);
    dust(S, C.dh, 6, { dir: C.dir, sp: 5 }); scorch(S, C.dh, 1.6 * K, 3);
    if (G) { voltPillar(S, C.dh, 1.6, 11, 0.9, pal); for (let i = 0; i < 4; i++) S.after(i * 0.1, () => skyStrike(S, around(C.dh, i * 0.8 + 2, 3.2), 0.16, pal)); }
  };
  for (let i = 0; i < pts.length; i++) {
    const a = mid(), b = pts[i].clone().setY(A.cy), d = G ? dur / pts.length : dur;
    bolt(S, a, b, { w: 0.13 * K, life: 0.45, pal, grow: d, branches: 3, jag: 0.4, glow: 1.1 });
    bolt(S, a.clone().setY(0.1), b.clone().setY(0.1), { w: 0.06, life: 0.6, pal, ground: true, grow: d, jag: 0.4 });
    const e = G ? ease.lin : (t) => t * 0.4 + t * t * 0.6;
    streak(S, a, b, { pal, r: R * 0.5, life: d * 1.9, len: 0.9, glow: 0.6, ease: (t) => (t * 1.9 < 1 ? e(t * 1.9) : t * 1.9) / 1.9 });
    await C.moveTo(pts[i], d, { e, l1: 1.4, fn: () => { aFlash(C, pal[1], 0.35); if (G && !struck && _v.subVectors(C.o.position, C.home).dot(C.dir) > C.dist - 0.8) strike(); } });
  }
  aFlash(C); if (!struck) strike();
  if (!G) C.moveTo(C.o.position.clone().addScaledVector(C.dir, -0.8), 0.2, { hop: 0.3, e: ease.out });
  await shockHold(C, G ? 0.65 : 0.35, pal, 0.15);
  if (G) bolt(S, mid(), C.home.clone().setY(A.cy), { w: 0.1, life: 0.35, pal, grow: 0.2 });
  await C.back(G ? 0.3 : 0.36, G ? 0 : 0.6);
}

// ---------- Thunderbolt ----------
async function thunderbolt(C) {
  const S = C.S, A = C.A, D = C.D, G = C.surge, pal = G ? EP.voltS : EP.volt, K = G ? 1.5 : 1, zd = Math.sqrt(sizeOf(D)), R = bodyR(A);
  S.setDim(G ? 0.85 : 0.7, 7); S.setVig(G ? 0.5 : 0.4); surgeOn(C, pal);
  const ch = G ? 0.75 : 0.6, lift = G ? 1.4 : 0, oR = (G ? 1.1 : 0.42) * Math.sqrt(sizeOf(A));
  const orbAt = G ? C.at(0.5, 0, A.h + lift + 1.8) : emitAt(C, 1).addScaledVector(C.dir, 0.5);
  shotA(C, { pad: 1.0, lift, pts: hull(orbAt, oR * 2, orbAt.y - oR, orbAt.y + oR * 2), pitch: -0.06, fov: 46, push: 0.15, orbit: -0.2 });
  const orb = chargeOrb(S, orbAt, 3, pal, { loops: G ? 3 : 2, w: 0.045 * K, jag: 0.08 * K });
  voltWeb(S, C.home, R * 3 * K, { pal, life: ch + 0.4 });
  for (let i = 0; i < 7 * K; i++) S.after(rand(0, ch * 0.8), () => bolt(S, around(C.home, rand(0, TAU), R + rand(1.5, 3) * K, 0.05), orbAt, { w: 0.06 * K, life: 0.15, pal, grow: 0.06, branches: 1 }));
  gather(S, orbAt, G ? 50 : 20, G ? 5 : 2.2, { pal, over: ch * 0.6, s: 0.06 });
  if (G) for (let i = 0; i < 3; i++) bolt(S, () => C.mid(), orbAt, { w: 0.07, life: ch, pal, jag: 0.5 });
  S.task(ch, (k) => { orb.r = 0.05 + oR * ease.out(k); });
  await chargeUp(C, ch, pal, 1.3 * K, lift);

  // release
  C.play('shoot', 1.2); C.lunge(1.2); snd('electric'); snd('bighit');
  const dur = G ? 1.15 : 1.0, travel = 0.1, skyY = (G ? 8.2 : 5.4) + D.h * 0.4, skyR = G ? 4.6 : 2.9;
  const pts = [...body(A, 0.5, lift), ...hull(C.dh, 2.2 * K, 0, skyY + skyR * 0.6), ...(G ? [...hull(orbAt, 2, orbAt.y, orbAt.y + 2), C.at(C.dist * 0.7, 0, skyY)] : [])];
  dolly(C, pts, { yaw: G ? 1.0 : 0.9, pitch: 0.04, fov: 48, fill: 0.94 }, { yaw: G ? 1.3 : 1.2, pitch: 0.06, fov: 48, fill: 0.96 }, dur + 0.6);
  const to = C.front(0.3), src = G ? () => orbAt : () => emitAt(C);
  if (!G) orb.kill();
  const ctl = G ? C.at(C.dist * 0.8, 0, Math.max(orbAt.y + 3, skyY)) : undefined;
  S.post({ flash: 0.2, col: pal[2], blur: 0.5, ab: 0.5, at: src() });
  flare(S, src(), 2 * K, { pal, life: 0.3, sx: 1.6 });
  const core = chargeOrb(S, src(), dur, pal, { loops: 1, w: 0.04 }); core.r = 0.35 * K;
  if (G) core.kill(); else S.task(dur, () => core.pos.copy(src()));
  beam(S, src, to, 0.26 * K * zd, dur, pal, { n: G ? 3 : 2, branches: 4, helix: G ? 0 : 1, ctl, grow: travel, jag: 0.6 * K });
  S.tube('energy', { a: src(), b: to, c1: ctl, pal: [pal[0], pal[0], pal[1], pal[2]], life: dur, r: 0.55 * K * zd, taper: 0.2, cap: 0.05, flow: [2, 0.12, 0.5, -4], mask: [0, 0.15, 0.1, 1.2], ext: [0, 0.3, 1, 0], glow: 0.5, order: 12, fn: (f, k) => { f.path(src(), to, ctl); f.win(0, seg(f.t, 0, travel)); f.ero = 0.42 + seg(k, 0.7, 1); } });
  if (!G) for (let i = 0; i < 3; i++) S.after(0.05 + i * 0.28, () => ring(S, src().clone().lerp(to, 0.2 + i * 0.25), 1.5, { pal, face: C.dir, life: 0.28, w: 0.12 }));
  glowAt(S, C.at(C.dist / 2), 7 * K, { pal, ground: true, life: dur, glow: 0.4 });
  if (!G) S.emit(dur, 50, () => sparks(S, src().clone().lerp(to, rand()), 1.4, 5, { pal, g: 3 }));
  const cl = stormCloud(S, C.dh.clone().setY(skyY), skyR, dur + 0.8, pal);
  for (let i = 0; i < 6; i++) S.after(0.2 + rand(0, dur), () => { cl.flash(0.5); bolt(S, around(C.dh, rand(0, TAU), skyR * 0.8, skyY - 0.8), around(C.dh, rand(0, TAU), skyR * 0.8, skyY - 0.8), { w: 0.06, life: 0.15, pal, branches: 2 }); });
  await C.wait(travel);

  C.hit(); voltHit(C, to, 1.5 * K * zd, pal); hitPost(C, to, 1.6); S.shake(0.9);
  S.post({ flash: 0.2, col: pal[2], impact: G ? 0.5 : 0, at: to });
  if (G) { surgeHit(C, pal, to); S.setDim(0.75); }
  const sky = { h: skyY, cloud: cl };
  scorch(S, C.dh, 2.6 * K * zd); crater(S, C.dh, 3 * K, { pal, glow: 1.2, hold: dur * 0.8 });
  const strikes = G ? 7 : 4;
  for (let i = 1; i <= strikes; i++) S.after((i / (strikes + 1)) * (dur - travel), () => {
    const q = i % 2 ? C.dh.clone().add(rdir(0.4).setY(0)) : around(C.dh, rand(2, 4.3), (radOf(D) + rand(0.8, 2)) * K);
    skyStrike(S, q, 0.17 * K, pal, sky); if (i % 2) voltRing(S, to, 2 * K, { pal, life: 0.25 }); star(S, to.clone().add(rdir(0.5)), 1.0 * K, { pal, life: 0.14, glow: 0.7 });
    if (i % 2) snd('electric'); S.light(to, pal[1], 160);
  });
  crackle(S, () => C.mid(D), bodyR(D) * 1.1, dur, { pal, rate: 22, out: true, w: 0.05 });
  groundArcs(S, C.dh, 5, 3 * K, dur - travel, pal);
  S.task(dur - travel, (k) => { if (G) orb.r = oR * (1 - ease.in(k) * 0.8); else C.o.position.copy(C.home).addScaledVector(C.dir, -0.7); });
  await shockHold(C, dur - travel, pal, 0.3 * K);
  orb.kill();
  // finishing thunderclap
  snd('bighit'); S.shake(1); S.post({ flash: 0.18, col: pal[2], shock: 0.8, at: to });
  voltHit(C, to, 1.3 * K * zd, pal);
  skyStrike(S, C.dh, 0.3 * K, pal, { ...sky, life: 0.4, branches: 6 });
  if (G) { voltPillar(S, C.dh, 2, 12, 1.0, pal); debris(S, C.dh.clone().setY(0.3), 14, 8, { s: 0.2, up: 9 }); }
  smoke(S, C.target(), 4, { s: 0.7 * K });
  S.setDim(0, 3);
  const y0 = C.o.position.y, p0 = C.o.position.clone();
  await C.tw(0.5, (k, t) => { C.o.position.lerpVectors(p0, C.home, k); C.o.position.y = y0 * (1 - k); C.lunge(1 - t); if (G && C.landed) D.c.obj.position.y = Math.max(0, Math.sin(Math.PI * t)) * 1.8; }, ease.io);
  C.camOn = false;
}

export const VOLT = { thundershock, thunderwave, spark, thunderbolt };
