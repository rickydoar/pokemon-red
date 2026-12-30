import { GEO } from '../../../geo.js';
import { ring, groundRing, star, flare, glowAt, scorch, sparks, gather, embers, flames, smoke, fireBurst, fireBloom, burn, streak } from '../../../kit.js';
import { aura } from '../../brawl/kit.js';
import { V, TAU, seg, ease, clamp, rand, snd, SPAL, hull, body, shotA, dolly, around, zk, flashA, charge, strike, toss, muzzle, toCam, camRight, camUp } from './common.js';
import { SK, scard, plume } from './mats.js';
import { punch } from './punch.js';

// Comet of flame. Place it with f.place(head, dir, len).
function comet(S, r, life, pal, o = {}) {
  const f = S.tube('fire', { lo: o.lo, a: V(), b: V(0, 0, 1), pal, life, r0: r * 0.2, r1: r, curve: 0.8, taper: 0.3, cap: 0.3, wob: [r * 0.2, 1.5, 14, 0.6], flow: [1, 0.4, 0.2, 2.4], mask: [0, 0.85, 0, 0], ext: [o.heat ?? -0.35, -0.6, 0, 0], glow: 1, order: o.order ?? 10 });
  const a = V(), b = V();
  f.place = (h, d, L = r * 5) => f.path(a.copy(h).addScaledVector(d, -L), b.copy(h).addScaledVector(d, r));
  return f;
}
function inferno(S, p, r, h, dur, pal) {
  for (let i = 0; i < 2; i++) S.tube('fire', { a: V(p.x, 0, p.z), b: V(p.x, h * (1 - i * 0.3), p.z), pal, life: dur, r0: r * (1 + i * 0.4), r1: r * 0.7, wob: [r * 0.3, 1.5, 10, 0.8], lobe: [6, 0.3, r, i], flow: [2, 0.16, 0.5, -2], mask: [0, 0, 0.7, 0], ext: [0.3 - i * 0.4, 0.5, 0, 0], glow: 1.1, fn: (f, k) => { f.win(0, ease.out(seg(k, 0, 0.25))); f.ero = i * 0.25 + seg(k, 0.45, 1); } });
  for (let i = 0; i < 2; i++) S.tube('fire', { lo: true, a: V(p.x, 0, p.z), b: V(p.x, h * 0.8, p.z), pal, life: dur, r: r * 0.3, taper: 0.5, cap: 0.5, hel: [r * 1.3, r * 1.8, 0.8, 0], mask: [0, 0.5, 0.6, 0], ext: [0.1, 0.3, 0, 0], flow: [1, 0.3, 0, -2], fn: (f, k) => { f.u.uHel.value.w = i * 3.14 + f.t * 8; f.win(seg(k, 0.5, 1), ease.out(seg(k, 0, 0.4))); } });
  glowAt(S, p, r * 6, { pal, ground: true, life: dur, glow: 1 });
}

// ---------- Fire Punch: a blazing fist and a corkscrew of flame ----------
async function firepunch(C) {
  const S = C.S, G = C.G, pal = G ? SPAL.blaze : SPAL.fire;
  charge(C, pal, 0.2);
  await punch(C, {
    pal, fistPal: [0xa81810, 0xff6a14, 0xffc040, 0xfff4c0], acc: 0xffd060, ang: 0.22,
    windup(C, d, K) {
      snd('fire');
      aura(S, () => C.o.position, C.A, pal, d + 0.25, G ? 1.3 : 0.9, { a: 0.75, front: false });
      S.emit(d, 40 * K, () => flames(S, around(C.o.position, rand(TAU), C.a.r * 0.9, rand(0.1, C.a.h * 0.6)), 1.4, 2, { s: 0.35 * K }));
      gather(S, () => C.mid(), 16, 2 * K, { pal, over: d * 0.5 });
    },
    trail(C, to, d, K) {
      const f = comet(S, Math.min(C.a.r, 1.4) * 0.9, d + 0.15, pal, { heat: -0.5 });
      f.fn = (f) => { f.place(C.mid().addScaledVector(C.dir, -C.a.r * 0.5), C.dir, 3.5 * K); f.ero = 0.25 + seg(f.t, d, d + 0.15); };
      S.emit(d, 60, () => embers(S, C.mid(), 1.5, 2, { r: C.a.r * 0.6, l: 0.6 }));
    },
    dress(F, d, K) {
      // flames stream back off the knuckles
      for (let i = 0; i < 2; i++) {
        const f = comet(S, F.size * (0.78 - i * 0.15), d, pal, { heat: -0.45 + i * 0.3, order: 24 + i * 0.5, lo: !!i });
        f.fn = (f, k) => { f.place(F.at().clone().addScaledVector(F.fwd, -0.1 * F.size), F.fwd, F.size * (2.6 - i * 0.7) * (0.3 + 0.7 * F.st.g)); f.rad(0.1, F.size * (0.78 - i * 0.15) * Math.max(0.05, F.st.g)); f.ero = 0.1 + i * 0.1 + seg(k, 0.75, 1); };
      }
      S.emit(d, 50, () => flames(S, F.at(), 1.4, 2.5, { s: 0.4 * F.size, r: F.size * 0.5, l: 0.6 }));
      gather(S, F.at, 14, 1.6 * K, { pal, over: 0.1, life: 0.2 });
    },
    launch(F, K) { snd('fire'); streak(S, F.at().clone().addScaledVector(F.fwd, -1.5), F.p, { kind: 'fire', r: 0.5 * F.size, life: 0.3, len: 1, ease: ease.in }); },
    jab(F, q) { flames(S, q, 6, 5, { s: 0.45 }); embers(S, q, 10, 6); },
    hit(F, p, K) {
      strike(C, p, pal, 1.3);
      fireBurst(S, p, 0.8 * Math.min(K, 1.8));
      // a corkscrew of fire bores on through the target
      const end = p.clone().addScaledVector(F.fwd, 3 * K), len = G ? 0.7 : 0.5;
      S.tube('fire', { a: p, b: end, pal, life: len, r0: 0.3 * K, r1: 0.95 * K, cap: 0.25, wob: [0.15, 2, 14, 0.8], lobe: [5, 0.3, 0.5, 0], flow: [2, 0.3, 0.6, -3], mask: [0, 0.15, 0.5, 0], ext: [0, 0.4, 0, 0], fn: (f, k) => { f.win(ease.in(seg(k, 0.2, 1)), ease.out(seg(k, 0, 0.3))); f.ero = 0.25 + seg(k, 0.2, 1) * 0.75; f.u.uLobe.value.w = f.t * 10; } });
      for (let i = 0; i < 2; i++) S.tube('fire', { lo: true, a: p, b: end, pal, life: len * 0.8, r: 0.13 * K, taper: 0.5, cap: 0.4, hel: [0.4 * K, 1.25 * K, 1.2, 0], mask: [0, 0.5, 0.4, 0], ext: [0.15, 0.3, 0, 0], flow: [1, 0.3, 0, -2], fn: (f, k) => { f.u.uHel.value.w = i * 3.14 + f.t * 16; f.win(seg(k, 0.4, 1), ease.out(seg(k, 0, 0.35))); } });
      ring(S, p, 2.4 * K, { pal, face: F.fwd, life: 0.35, w: 0.25 });
      scorch(S, C.dh, 1.8 * K); burn(S, C.dh, 1.1 * K, 2, G ? 8 : 4);
      if (G) { inferno(S, C.dh, 1.2, 8, 1.0, pal); S.setDim(0, 2.5); }
    },
    after: (C, d) => toss(C, d, G ? 1.8 : 0.5),
  });
}

// ---------- Fire Blast: a fireball that bursts into the five-armed blaze ----------
const ARMS = [[0, 0.62], [-0.78, 0.02], [0.78, 0.02], [-0.62, -0.8], [0.62, -0.8]];

function blaze(S, c, R, life, pal) {
  const rt = camRight(S), up = camUp(S), o = c.clone().addScaledVector(up, 0.12 * R);
  const tip = ([x, y], s = 1) => o.clone().addScaledVector(rt, x * R * s).addScaledVector(up, y * R * s);
  scard(S, SK.dai, c, R, { pal, life, k: 0, glow: 1, order: 25, depthTest: false, fn: (f, k) => {
    f.A.y = ease.out(seg(f.t, 0, 0.16)); f.mesh.scale.setScalar(R * (0.7 + 0.3 * ease.back(seg(f.t, 0, 0.22)) + 0.08 * k));
    f.ero = ease.in(seg(k, 0.6, 1)); f.op = 1 - seg(k, 0.85, 1);
  } });
  // solid tongues of flame give the glyph depth
  ARMS.forEach((arm, i) => {
    const e = tip(arm, 1.25);
    S.tube('fire', { lo: true, a: o, b: e, pal, life, r0: R * 0.13, r1: R * 0.08, bulge: R * 0.03, cap: 0.4, wob: [R * 0.03, 1.5, 12, 0.7], flow: [1, 0.4, 0.2, -2.4], mask: [0, 0, 0.4, 0], ext: [-0.1, 0.4, 0, 0], order: 24, fn: (f, k) => { f.win(0, ease.out(seg(f.t, 0, 0.18))); f.ero = 0.1 + seg(k, 0.55, 1); } });
    S.after(0.12 + i * 0.02, () => { fireBloom(S, tip(arm, 1.05), R * 0.2, 0.45); embers(S, e, 8, 6); });
  });
  S.emit(life * 0.7, 50, () => { const arm = ARMS[Math.floor(rand(5))]; flames(S, tip(arm, rand(0.2, 1.1)), 1.4, 2, { s: R * 0.12, r: R * 0.06 }); });
  return ARMS.map((a) => tip(a, 1.2));
}

async function fireblast(C) {
  const S = C.S, G = C.G, pal = G ? SPAL.blaze : SPAL.fire, z = zk(C), K = G ? 1.45 : 1;
  charge(C, pal, 0.5); if (G) S.setDim(0.75);
  const ch = G ? 0.65 : 0.55, R = 0.62 * z * K;
  const src = G ? C.at(0.8, 0, C.a.h + 1.6) : muzzle(C, 0.5 + R).setY(Math.max(C.face().y, R + 0.4));
  shotA(C, { pad: 0.9, pts: hull(src, R * 2.4, src.y - R, src.y + R * 2.2), fov: 44 });
  C.play('charge', ch); snd('fire');
  let r = 0.01; const pos = src.clone();
  const core = [0, 1].map((i) => S.shape('fire', GEO.orb(), { pal, life: 3, flow: [2, 1.2, 0.4, -1.6], mask: [0, 0, 0, 0], ext: [i ? 0.3 : -0.15, 0, 0, 0], wob: [0, 1, 12, 0.5], lobe: [0, 0, 0, 1], order: 10 + i, fn: (f) => { f.mesh.position.copy(pos); f.mesh.rotation.set(-Math.PI / 2, 0, f.t * 5); f.mesh.scale.setScalar(Math.max(0.01, r * (i ? 0.8 : 1.15))); f.ero = i ? 0 : 0.15; } }));
  // five streams of fire feed the ball, foreshadowing the blast
  const rt = camRight(S), up = camUp(S);
  for (const [x, y] of ARMS) {
    const a = src.clone().addScaledVector(rt, x * 3.4 * K).addScaledVector(up, y * 3.4 * K); a.y = Math.max(0.2, a.y);
    streak(S, a, src, { kind: 'fire', c1: a.clone().lerp(src, 0.5).addScaledVector(rt, -y * 1.2).addScaledVector(up, x * 1.2), r: 0.22 * K, life: ch, len: 0.8, ease: ease.in });
  }
  gather(S, src, 30 * K, 3 * K, { pal, over: ch * 0.6, s: 0.05 });
  glowAt(S, C.home, 5 * K, { pal, ground: true, life: ch + 0.3, glow: 0.7 });
  S.emit(ch, 30, () => embers(S, around(C.home, rand(TAU), C.a.r + 0.5, 0.2), 1.5, 2));
  await C.windup(ch, 0.5, (k) => { r = R * k; flashA(C, 0xff6020, k * 0.18); S.light(src, 0xff7020, 140 * k); S.shake(0.08 * k); });
  flashA(C); C.play('shoot', 0.8); C.lunge(1.2); snd('fire');

  const BR = clamp(Math.max(C.d.h, C.d.r * 1.6) * 1.4, 3, 4) * (G ? 1.4 : 1);
  const dst = C.target().setY(Math.max(C.d.cy + 0.3, BR * 0.72));
  const fly = 0.3, hold = G ? 1.0 : 0.85;
  dolly(C, [...body(C.A, 0.4), ...hull(C.dh, BR * 0.9, 0, dst.y + BR * 1.05)], { yaw: 0.95, pitch: 0.06, fov: 46, fill: 0.94 }, { yaw: 1.15, pitch: 0.08, fov: 46, fill: 0.95, pts: [...hull(C.dh, BR * 1.05, 0, dst.y + BR * 1.35), ...body(C.A, 0.2)] }, fly + 0.5);
  const dir = dst.clone().sub(src).normalize();
  flare(S, src, 1.6 * K, { pal, life: 0.25 }); ring(S, src, 2 * K, { pal, face: dir, life: 0.3 });
  S.post({ blur: 0.4, at: src });
  const tail = comet(S, R * 1.1, fly + 0.02, pal);
  tail.fn = (f) => f.place(pos, dir, Math.min(R * 8, 0.5 + f.t * 30));
  for (let i = 0; i < 2; i++) S.tube('fire', { lo: true, a: src, b: dst, pal, life: fly + 0.25, r: R * 0.3, taper: 0.6, cap: 0.2, hel: [R * 1.6, R * 1.1, 1.5, i * 3.14], mask: [0, 0.6, 0.1, 0], ext: [0, -0.3, 0, 0], flow: [1, 0.3, 0, -2], fn: (f) => { const h = f.t / fly; f.win(clamp(h - 0.7, 0, 1), clamp(h, 0, 1)); } });
  S.emit(fly, 90, () => embers(S, pos, 1.5, 2.5, { r: R * 0.7, l: 0.6 }));
  C.recoil(0.5, 0.5);
  await C.tw(fly, (k) => pos.lerpVectors(src, dst, k), (t) => t * 0.6 + t * t * 0.4);
  core.forEach((f) => f.kill());

  strike(C, dst, pal, 1.7); snd('bighit');
  S.post({ flash: G ? 0.35 : 0.18, col: 0xffb060, at: dst });
  star(S, dst, BR * 0.7, { pal, life: 0.2, glow: 0.7 });
  ring(S, dst, BR * 1.4, { pal, face: 'cam', life: 0.4, w: 0.2 });
  const tips = blaze(S, dst.clone().addScaledVector(toCam(S, dst), 0.4), BR, hold + 0.25, pal);
  
  embers(S, dst, 50 * K, 12, { r: 1 }); sparks(S, dst, 30, 20, { pal });
  glowAt(S, C.dh, BR * 2.5, { pal, ground: true, life: hold + 0.5, glow: 0.9 });
  groundRing(S, C.dh, BR * 2.2, { pal, life: 0.6 });
  scorch(S, C.dh, BR * 1.1, 4.5);
  if (G) {
    S.setDim(0.6);
    tips.forEach((t, i) => S.after(0.25 + i * 0.08, () => { const g = around(C.dh, (i / 5) * TAU + 0.6, C.d.r + 2.6); streak(S, t, g, { kind: 'fire', c1: t.clone().lerp(g, 0.5).add(V(0, 2, 0)), r: 0.4, life: 0.4, len: 0.8 }); S.after(0.15, () => { plume(S, g, 0.8, 6, 0.8, { pal }); fireBloom(S, g.clone().setY(0.8), 1.1); embers(S, g.clone().setY(1), 10, 6); }); }));
    plume(S, C.dh, 1.8, 12, 1.1, { pal, alpha: 0.6 });
  }
  await C.tw(hold * 0.75, (k, t) => { S.shake(0.25 * K); if (C.landed) C.D.c.wobble = 0.9; S.light(dst, 0xff7020, 180); C.lunge(1 - t); }, ease.lin);
  burn(S, C.dh, BR * 0.7, 2.6, G ? 9 : 6); smoke(S, dst, 5, { s: 0.9 * K, r: BR * 0.5, over: 0.5 });
  S.setDim(0, 3); C.camOn = false;
  await C.back(0.3);
}

export const FIRE = { firepunch, fireblast };
