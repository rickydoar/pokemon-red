import * as THREE from 'three';
import { flare, glowAt, scorch, sparks, gather, smoke, groundRing, dust } from '../../../kit.js';
import { bolt, arcPath, loop, crackle } from '../../earth/bolt.js';
import { voltWeb, voltRing, crater } from '../../earth/cards.js';
import { stormCloud, plasma } from '../../earth/shapes.js';
import { voltHit, shockHold, zaps, bodyR, debris } from '../../earth/common.js';
import { bolt as zapIcon } from '../../brawl/kit.js';
import { V, TAU, rdir, ease, lerp, rand, SH, snd, SPAL, hull, body, shotA, dolly, around, zk, flashA, charge, strike, overcast, camAngle, _p } from './common.js';
import { plume } from './mats.js';
import { punch } from './punch.js';

const _e = new THREE.Euler();
function groundArcs(S, c, n, len, life, pal, w = 0.07) {
  for (let i = 0; i < n; i++) bolt(S, V(c.x, 0.1, c.z), around(c, (i / n) * TAU + rand(0.5), len * rand(0.7, 1.1), 0.1), { w, life, pal, ground: true, grow: 0.08, jag: len * 0.14, every: 0.07, prof: (u) => 1 - u * 0.85 });
}
function skyBolt(S, top, g, w, life, pal, o = {}) {
  return bolt(S, top, g, { w, life, pal, grow: o.grow ?? 0.05, branches: o.branches ?? 5, brLen: 0.9, jag: o.jag ?? 1.2, levels: 5, rough: 0.55, every: o.every ?? 0.07, ends: false, glow: 1.3, wk: (k, t) => 1 + 0.8 * Math.exp(-t * 10), ...o });
}

// ---------- Thunder Punch: a crackling straight that discharges through the target ----------
async function thunderpunch(C) {
  const S = C.S, G = C.G, pal = SPAL.volt;
  charge(C, pal, 0.25);
  await punch(C, {
    pal, fistPal: [0xc87800, 0xffcc10, 0xfff080, 0xffffff], acc: 0x3a3a60, ang: 0.05,
    windup(C, d, K) {
      snd('electric');
      crackle(S, () => C.mid(), bodyR(C.A) * 1.1, d, { pal, rate: 50 * K, w: 0.05, out: true });
      voltWeb(S, C.home, (C.a.r + 1.4) * K, { pal, life: d + 0.2 });
    },
    trail(C, to, d, K) {
      bolt(S, C.mid(), to.clone().setY(to.y + C.a.cy), { w: 0.1 * K, life: d + 0.2, pal, grow: d, branches: 3, jag: 0.4 });
      crackle(S, () => C.mid(), bodyR(C.A), d, { pal, rate: 40, w: 0.05, out: true });
    },
    dress(F, d, K) {
      crackle(S, F.at, F.size * 0.7, d, { pal, rate: 70, w: 0.05, out: true });
      for (let i = 0; i < 2; i++) {
        const q = new THREE.Quaternion(), L = loop(S, F.at(), 1, { quat: q, life: d, pal, w: 0.04, n: 18, jag: 0.08 });
        S.task(d, (k, dt, t) => { L.st.r = F.size * (0.85 + i * 0.2) * Math.max(0.1, F.st.g); q.setFromEuler(_e.set(t * 9 + i * 1.5, t * 7 + i, 0.3)); });
      }
      for (let i = 0; i < 3; i++) S.after(i * 0.07, () => bolt(S, around(F.at(), rand(TAU), 2 * K, 0.05), F.at, { w: 0.05, life: 0.12, pal, grow: 0.05 }));
    },
    launch(F, K) { snd('electric'); bolt(S, F.at().clone().addScaledVector(F.fwd, -2), F.p, { w: 0.14 * K, life: 0.3, pal, zig: true, n: 5, jag: 0.4, grow: 0.08 }); },
    jab(F, q) { zaps(S, q, 4, 1.6, { pal, w: 0.06 }); voltRing(S, q, 1.5, { pal, life: 0.25 }); },
    hit(F, p, K) {
      strike(C, p, pal, 1.3);
      voltHit(C, p, 1.15 * K, pal);
      S.post({ flash: 0.12, col: pal[2] });
      // the charge blows out the far side in a fan of zigzags
      for (let i = 0; i < (G ? 7 : 4); i++) {
        const n = G ? 7 : 4, a = (i / (n - 1) - 0.5) * 1.6, d = F.fwd.clone().add(_p.set(0, Math.sin(a), 0)).add(rdir(0.25)).normalize();
        const e = p.clone().addScaledVector(d, rand(2.6, 3.8) * K); e.y = Math.max(0.1, e.y);
        bolt(S, p, e, { w: 0.11 * K, life: 0.35, pal, zig: true, n: 5, jag: 0.35 * K, grow: 0.05, every: 0.08, prof: (u) => 1 - u * 0.8 });
      }
      for (let i = 0; i < 4; i++) zapIcon(S, p.clone().add(rdir(1.3 * K)), 0.6 * K, { life: 0.25 + i * 0.04 });
      groundArcs(S, C.dh, 6, 3 * K, 0.4, pal);
      scorch(S, C.dh, 1.6 * K, 3); dust(S, C.dh, 5, { dir: C.dir, sp: 5 });
      if (G) {
        for (let i = 0; i < 4; i++) S.after(i * 0.1, () => { const g = i ? around(C.dh, i * 2 + 2, C.d.r + 1.8) : C.dh.clone(); skyBolt(S, g.clone().setY(14), g, 0.2, 0.3, pal); voltWeb(S, g, 2.5, { pal, life: 0.5 }); });
        plume(S, C.dh, 1.5, 11, 0.8, { pal, alpha: 0.7 }); S.setDim(0, 2.5);
      }
    },
    after: (C, d) => shockHold(C, d, pal, 0.15),
  });
}

// ---------- Thunder: call the storm down in one colossal strike ----------
async function thunder(C) {
  const S = C.S, A = C.A, D = C.D, G = C.G, pal = SPAL.volt, z = zk(C), K = G ? 1.4 : 1;
  const skyY = (G ? 7.5 : 6) + C.d.h * 0.3, skyR = G ? 5.5 : 3.8;
  const ch = 0.4, gatherT = 0.5, dur = G ? 0.85 : 0.7, total = ch + gatherT + dur;
  S.setDim(G ? 0.9 : 0.8, 8); S.setVig(0.5); charge(C, pal, 0.8);
  overcast(C, total + 0.7, [0x0c0c24, 0x232848, 0x4a4c78, 0xfff0a0], { alpha: 0.85 });
  shotA(C, { pad: 1.1, lift: 1.5, pitch: -0.08, fov: 48 });
  C.play('charge', ch); snd('electric');
  const R = bodyR(A);
  crackle(S, () => C.mid(), R * 1.15, ch, { pal, rate: 55, w: 0.055, out: true });
  gather(S, () => C.mid(), 24, R * 2.6, { pal, over: ch * 0.6 });
  voltWeb(S, C.home, R * 3, { pal, life: ch + 0.3 });
  await C.windup(ch, 0.3, (k, t) => { flashA(C, pal[1], (Math.floor(t * 8) % 2 ? 0.35 : 0.1) * k); C.o.position.y = 0.4 * k; S.shake(0.08); });
  flashA(C);

  // hurl the charge into the sky
  C.play('shoot', 1.2); C.lunge(-0.8); snd('electric');
  dolly(C, [...body(A, 0.5), ...hull(C.dh, 3 * K, 0, skyY + skyR * 0.55)], { yaw: 1.0, pitch: 0.02, fov: 48, fill: 0.98 }, { yaw: 1.2, pitch: 0.03, fov: 48, fill: 1, pts: [...body(A, 0.3), ...hull(C.dh, 3 * K, 0, skyY + skyR * 0.5)] }, gatherT + dur + 0.3);
  const src = C.mid().setY(C.o.position.y + C.a.h * 0.8), sky = C.dh.clone().setY(skyY);
  flare(S, src, 1.8 * K, { pal, life: 0.3 });
  bolt(S, src, sky, { ctl: C.at(C.dist * 0.2, 0, skyY + 2), w: 0.16 * K, life: 0.35, pal, grow: 0.14, branches: 4, jag: 0.7, levels: 4, glow: 1.2 });
  const cl = stormCloud(S, sky.clone().setY(skyY + 0.3), skyR, gatherT + dur + 0.7, pal);
  const ca = camAngle(S, C.dh);
    // rain
  S.emit(gatherT + dur, 120 * K, () => S.P.add(SH.spark, around(C.dh, rand(TAU), rand(0, skyR * 1.3), skyY), _p.set(2, -24, 0), { c: 0x9ab8e8, c2: 0x9ab8e8, s: 0.018, s1: 0.018, life: skyY / 24, str: 0.03, I: 0.5, a: 0.6 }));
  for (let i = 0; i < 6; i++) S.after(0.1 + i * 0.06, () => { cl.flash(0.7); bolt(S, around(C.dh, rand(TAU), skyR * 0.8, skyY), around(C.dh, rand(TAU), skyR * 0.8, skyY - 0.3), { w: 0.07, life: 0.14, pal, branches: 2 }); });
  // the core of the storm swells under the cloud
  const eye = sky.clone().setY(skyY - 0.6);
  plasma(S, gatherT + 0.1, pal, (f, k) => { f.mesh.position.copy(eye); f.mesh.scale.setScalar(0.05 + 0.9 * K * ease.in(k) * (1 + Math.sin(f.t * 50) * 0.1)); });
  gather(S, eye, 30, 4, { pal, over: gatherT * 0.6, s: 0.06 });
  voltWeb(S, C.dh, (C.d.r + 1.5) * K, { pal, life: gatherT, glow: 0.5 });
  // a thin leader feels its way down
  S.after(gatherT - 0.14, () => skyBolt(S, eye, C.dh, 0.05, 0.16, pal, { grow: 0.13, branches: 6 }));
  await C.tw(gatherT, (k) => { C.o.position.y = 0.4 * (1 - k); C.o.position.lerp(C.home, k); S.shake(0.1); }, ease.lin);

  // the strike
  const p = C.target(), g = C.dh.clone().setY(0.05);
  strike(C, p, pal, 1.8); snd('bighit'); snd('electric');
  S.post({ flash: G ? 0.45 : 0.32, col: 0xfff4c0, impact: G ? 0.5 : 0, at: p }); S.shake(1.3);
  if (G) S.setDim(0.8);
  cl.flash(1.5);
  const W = 0.36 * K * z;
  bolt(S, eye.clone().setY(skyY + 0.5), g, { w: W, life: dur, pal, zig: true, n: 5, jag: 1.0 * K, every: 0.11, grow: 0.03, branches: 6, brLen: 1.1, glow: 1.3, fade: 0.3, ends: false, wk: (k, t) => 1 + 0.7 * Math.exp(-t * 10), prof: (u) => 1.15 - u * 0.4 });
  for (let i = 0; i < 2; i++) skyBolt(S, around(eye, i * 3.1, 1.2, skyY), g, W * 0.3, dur, pal, { jag: 1.6, branches: 3, every: 0.05 });
  voltHit(C, p, 1.6 * K * z, pal);
  groundArcs(S, C.dh, 8, 4.5 * K, dur, pal, 0.09);
  crater(S, C.dh, 3.4 * K, { pal, glow: 1.6, hold: dur }); scorch(S, C.dh, 3 * K);
  glowAt(S, C.dh, 8 * K, { pal, ground: true, life: dur + 0.3, glow: 0.9 });
  debris(S, C.dh.clone().setY(0.3), 10 * K, 7, { s: 0.16 * K, up: 9 });
  const n = G ? 7 : 3;
  for (let i = 0; i < n; i++) S.after(0.12 + (i / n) * (dur - 0.15), () => {
    const q = around(C.dh, ca + Math.PI + rand(-1.8, 1.8), (C.d.r + rand(1.5, 3)) * K);
    skyBolt(S, around(C.dh, rand(TAU), skyR * 0.6, skyY), q, 0.16 * K, 0.25, pal, { branches: 3 });
    voltWeb(S, q, 2.2, { pal, life: 0.45 }); voltRing(S, q, 2.4, { pal, ground: true, life: 0.35 });
    sparks(S, q.clone().setY(0.3), 12, 12, { pal, up: 5 }); cl.flash(1); if (i % 2 === 0) snd('electric');
  });
  crackle(S, () => C.mid(D), bodyR(D) * 1.2, dur, { pal, rate: 26, out: true, w: 0.06 });
  await shockHold(C, dur, pal, 0.35 * K);

  // thunderclap
  snd('bighit'); S.shake(1); S.post({ flash: 0.15, col: pal[2], shock: 0.9, at: p });
  voltRing(S, p, 4 * K, { pal, life: 0.4 }); groundRing(S, C.dh, 8 * K, { pal, life: 0.6, w: 0.12 });
  if (G) {
    for (let i = 0; i < 4; i++) { const b = arcPath(S, (u, out) => { const a = i * 1.57 + u * 8 + b.t * 14, r = lerp(2.6, 1.2, u); return out.set(C.dh.x + Math.cos(a) * r, u * 11, C.dh.z + Math.sin(a) * r); }, { n: 28, jag: 0.2, w: 0.09, life: 0.7, pal, grow: 0.12, recede: 0.4 }); }
    plume(S, C.dh, 2.2, 13, 0.8, { pal, alpha: 0.6 });
  }
  smoke(S, p, 5, { s: 0.8 * K });
  S.setDim(0, 3);
  await C.tw(0.35, (k, t) => { C.lunge(0); if (G && C.landed) D.c.obj.position.y = Math.sin(Math.PI * t) * 1.5; }, ease.lin);
  C.camOn = false;
}

export const VOLT = { thunderpunch, thunder };
