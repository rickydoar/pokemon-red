import * as THREE from 'three';
import { V, UP, cnt, seg, rdir, ease, lerp, rand, SH, PAL } from '../../stage.js';
import { snd, towardCam, ring, star, flare, glowAt, scorch, sparks, glints, dust, gather, embers, flames, fireBurst, fireBloom, burn, slash, streak, tendrils } from '../../kit.js';
import { solid, setGlow, EP } from './core.js';
import { gash, crater } from './cards.js';
import { sizeOf, radOf, hull, body, shotA, shotD, surgeOn, surgeHit, hitPost, aFlash } from './common.js';

const F = PAL.fire, Z = V(0, 0, 1);
const camBasis = (S) => { const q = S.cam.quaternion.clone(); return { q, r: V(1, 0, 0).applyQuaternion(q), u: V(0, 1, 0).applyQuaternion(q), f: V(0, 0, 1).applyQuaternion(q) }; };
// +1 when the attack travels left to right on screen.
const screenDir = (C) => (C.dir.clone().transformDirection(C.S.cam.matrixWorldInverse).x >= 0 ? 1 : -1);

async function dash(C, spot, o) {
  const S = C.S, d = o.d || 0.26, hop = o.hop ?? 0.5;
  C.shot('chase'); snd('whoosh'); C.play('attack', d + 0.4); C.A.c.move = 1;
  dust(S, C.o.position, 5, { dir: C.dir.clone().negate(), s: 0.45, a: 0.45 });
  const a = C.mid(), b = spot.clone().setY(C.A.cy);
  const lines = [];
  for (let i = 0; i < 3; i++) { const off = V((i - 1) * 0.5, rand(-0.3, 0.4), 0); lines.push(streak(S, a.clone().add(off), b.clone().add(off), { c1: a.clone().lerp(b, 0.5).add(off).add(V(0, hop * 2, 0)), kind: o.kind, pal: o.pal, r: (o.kind ? 0.22 : 0.1) * C.K, life: d + 0.25, len: 0.7, ease: ease.in })); }
  await C.moveTo(spot, d, { hop, e: ease.in, l1: 1.4 });
  C.A.c.move = 0; lines.forEach((l) => l.kill());
}

// ---------- Fire Fang ----------
// A maw of burning fangs in the picture plane. Returns the time of the bite.
function jaws(S, c, R, o = {}) {
  const { open = 0.22, snap = 0.08, hold = 0.36, roll = 0 } = o, bite = open + snap, life = bite + hold;
  const q = S.cam.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z, roll));
  const W = (x, y, z = 0) => V(x * R, y * R, z * R).applyQuaternion(q).add(c);
  const gapAt = (t) => (t < open ? lerp(0.3, 0.62, ease.out(t / open)) : t < bite ? lerp(0.62, 0.12, ease.in(seg(t, open, bite))) : 0.12 + Math.sin((t - bite) * 60) * 0.025 * (1 - seg(t, bite, life)));
  // gum arch, a quadratic from corner to corner
  const arch = (s, x) => s * (0.55 - 0.42 * (x / 1.2) ** 2) * (s > 0 ? 1 : 0.7);
  const depth = (x) => 0.3 * (1 - (x / 1.2) ** 2);
  const clock = { t: 0 }; S.task(life, (k, dt, t) => { clock.t = t; });
  for (const s of [1, -1]) {
    // [x, length, width]
    const teeth = s > 0 ? [[-0.95, 0.4, 1], [-0.62, 0.95, 1.4], [-0.3, 0.52, 1.15], [0, 0.48, 1.15], [0.3, 0.52, 1.15], [0.62, 0.95, 1.4], [0.95, 0.4, 1]]
      : [[-0.85, 0.36, 1], [-0.45, 0.72, 1.25], [-0.15, 0.4, 1.05], [0.15, 0.4, 1.05], [0.45, 0.72, 1.25], [0.85, 0.36, 1]];
    for (const [x, L, w] of teeth) {
      const len = L * R, dir = V(-x * 0.12, -s, 0.1).normalize().applyQuaternion(q);
      const fq = new THREE.Quaternion().setFromUnitVectors(UP, dir);
      const curl = V(1, 0, 0).applyQuaternion(fq), want = V(x > 0 ? -1 : 1, 0, 0).applyQuaternion(q); want.addScaledVector(dir, -want.dot(dir)).normalize();
      fq.premultiply(new THREE.Quaternion().setFromUnitVectors(curl, want));
      const d0 = Math.abs(x) * 0.07;
      solid(S, 'fang', { quat: fq, life, fn: (it) => {
        const g = Math.max(0.001, ease.back(seg(it.t, d0, d0 + 0.13)));
        it.pos.copy(W(x, arch(s, x) + s * (gapAt(it.t) + 0.06), depth(x)));
        it.scale.set(len * g * w, len * g, len * g * w); it.dis = seg(it.t, bite + hold * 0.5, life); it.glow = it.t > bite ? 1 - seg(it.t, bite, life) : 0.2;
      } });
    }
    const gumPath = (f, lift, spread) => { const g = s * (gapAt(f.t) + lift), e = arch(s, spread); f.path(W(-spread, e + g), W(spread, e + g), W(0, 2 * arch(s, 0) - e + g, 0.6)); };
    for (let j = 0; j < 2; j++) S.tube('fire', { lo: !!j, a: c, b: c.clone().add(UP), life, r: R * (j ? 0.2 : 0.1), taper: 0.4, cap: 0.4, round: 0, wob: [R * 0.03, 2, 14, 0.6], flow: [1, 0.6, 0.2, -2.5], mask: [0, 0.25, 0.25, 0], ext: [j ? -0.3 : 0.05, 0, 0, 0], glow: 1, order: j ? 13 : 15,
      fn: (f) => { gumPath(f, j ? 0.1 : 0.03, j ? 1.4 : 1.25); f.win(0, ease.out(seg(f.t, 0, 0.14))); f.ero = j * 0.2 + seg(f.t, bite + hold * 0.4, life); } });
    // tongues of flame: rising off the upper jaw, curling up and out from the corners of the lower
    for (let i = 0; i < (s > 0 ? 5 : 4); i++) {
      const x = s > 0 ? (i - 2) * 0.45 : [-1.05, -0.7, 0.7, 1.05][i], L = rand(0.6, 1.0) * (s > 0 ? 1 - Math.abs(x) * 0.3 : 0.7), ph = rand(0, 6), sx = Math.sign(x);
      S.tube('fire', { lo: true, a: c, b: c.clone().add(UP), life, r0: R * 0.17, r1: R * 0.04, wob: [R * 0.06, 1.5, 12, 0.5], flow: [1, 0.8, 0.1, -2.4], mask: [0, 0, 0.8, 0], ext: [0.2, 0.6, 0, 0], order: 12,
        fn: (f) => {
          const y = arch(s, x) + s * gapAt(f.t), sw = Math.sin(f.t * 14 + ph) * 0.12, a = W(x, y, depth(x) - 0.1);
          if (s > 0) f.path(a, W(x * 1.35 + sw, y + L, -0.2), W(x * 1.05, y + L * 0.6, 0));
          else f.path(a, W(x + sx * L * 0.6 + sw, y + L * 0.7, -0.2), W(x + sx * L * 0.7, y - 0.1, 0));
          f.win(0, ease.out(seg(f.t, 0.04, 0.2))); f.ero = seg(f.t, bite + hold * 0.3, life);
        } });
    }
  }
  S.emit(life * 0.8, 30, () => { const x = rand(-1, 1), s = rand() < 0.5 ? 1 : -1; embers(S, W(x, arch(s, x) + s * gapAt(clock.t)), 1.4, 3, { l: 0.6, r: 0.1 }); });
  return bite;
}

async function firefang(C) {
  const S = C.S, D = C.D, G = C.surge, zd = sizeOf(D), R = (0.7 + zd * 0.7) * (G ? 1.8 : 1);
  surgeOn(C, F); if (!G) S.setDim(0.35);
  shotA(C, { pad: G ? 1.2 : 0.5, yaw: Math.PI - 1.1 });
  const w = G ? 0.4 : 0.26;
  S.emit(w, 30, () => { flames(S, C.mouth(), 1.4, 1.5, { s: 0.2 * C.K, r: 0.12, l: 0.7 }); embers(S, C.mouth(), 1.4, 3, { l: 0.6 }); });
  gather(S, () => C.mouth(), 14, 1.4, { pal: F, over: 0.15 });
  snd('fire');
  await C.windup(w, 0.6, (k) => aFlash(C, 0xff6020, k * 0.15));
  aFlash(C);
  S.emit(0.26, 30, () => embers(S, C.mid(), 2, 2, { r: 0.5, l: 0.6 }));
  const spot = C.meleeSpot(0.8, 1.4);
  await dash(C, spot, { kind: 'fire', pal: F, hop: G ? 1.5 : 0.5 });
  const cy = Math.max(D.cy, R * 1.1);
  shotD(C, { pts: hull(C.dh, R * 1.4, 0, cy + R * 1.8), yaw: 0.95, pitch: 0.06, fov: 44, push: 0.08, k: 4 });
  const c = towardCam(S, C.target().setY(cy), Math.min(radOf(D), 1.6) + 0.5);
  const t = jaws(S, c, R, { open: G ? 0.3 : 0.22, hold: G ? 0.5 : 0.38, roll: -0.15 * screenDir(C) });
  glowAt(S, c, R * 3, { pal: F, life: t + 0.4, glow: 0.5 });
  await C.wait(t);
  const p = C.target(); C.hit(); snd('fire'); snd('bighit');
  const K = (G ? 1.7 : 0.9) * Math.sqrt(zd);
  // burst behind the teeth so the bite stays readable
  const back = towardCam(S, p, -0.4);
  fireBloom(S, back, 1.2 * K); embers(S, p, 30 * K, 8 * K, { r: 0.4 }); sparks(S, p, 18 * K, 14 * K, { pal: F });
  ring(S, p, 2.6 * K, { pal: F, face: 'cam', life: 0.35, w: 0.2 }); glowAt(S, p, 4 * K, { pal: F, ground: true, glow: 0.5, life: 0.8 });
  S.light(p, 0xff7020, 140 * K);
  hitPost(C, p, 1.2); S.shake(0.7); surgeHit(C, F, p);
  tendrils(S, back, G ? 8 : 5, R * 1.9, { kind: 'fire', r: R * 0.18, life: 0.5, up: 0.3 });
  S.after(0.2, () => flames(S, p, 8 * K, 5 * K, { s: 0.45 * K, r: 0.5 }));
  scorch(S, C.dh, R * 1.5); burn(S, C.dh, R, 2.2, G ? 8 : 4);
  if (G) {
    for (let i = 0; i < 2; i++) S.tube('fire', { a: C.dh.clone(), b: C.dh.clone().setY(11 - i * 3), life: 1.1, r0: 1.6 + i * 0.6, r1: 1.1, wob: [0.4, 1.5, 10, 0.8], lobe: [6, 0.3, 1.5, i], flow: [2, 0.16, 0.5, -2], mask: [0, 0, 0.7, 0], ext: [0.3 - i * 0.4, 0.5, 0, 0], glow: 1.1, fn: (f, k) => { f.win(0, ease.out(seg(k, 0, 0.25))); f.ero = i * 0.25 + seg(k, 0.45, 1); } });
    S.after(0.3, () => fireBurst(S, p, 1.6));
    for (let i = 0; i < 3; i++) S.after(0.15 + i * 0.12, () => fireBloom(S, p.clone().add(rdir(1.8)), 1.6));
  }
  await C.wait(G ? 0.7 : 0.42);
  S.setDim(0, 4);
  await C.back(0.36, 0.5);
}

// ---------- Metal Claw ----------
// Three steel talons rake across `c` in the picture plane, leaving polished gashes.
function rake(S, c, L, roll, o = {}) {
  const B = camBasis(S), { sweep = 0.14, n = 3, pal = EP.steel, flip = false } = o;
  const q = B.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z, roll));
  const ax = V(1, 0, 0).applyQuaternion(q), dn = V(0, -1, 0).applyQuaternion(q), sx = flip ? -1 : 1;
  // Talon geometry rises along +y and hooks toward +x. Turn it to lead downward with its outer edge on the gash's bright side.
  const tq = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z, Math.PI + sx * 0.45)), s = L * 0.95, tip = V(0.57 * sx, 0.95, 0).multiplyScalar(s).applyQuaternion(tq);
  for (let i = 0; i < n; i++) {
    const off = i - (n - 1) / 2, len = L * (1 - Math.abs(off) * 0.2), mid = c.clone().addScaledVector(ax, off * L * 0.4).addScaledVector(dn, off * L * 0.08 * sx), d = i * 0.025;
    gash(S, mid, len, roll, { pal, delay: d + 0.03, flip, life: o.life || 0.6 });
    if (o.talons !== false) solid(S, 'talon', { quat: tq, life: sweep + 0.14, delay: d, col: 0xe4ecff, fn: (it) => {
      const u = ease.out(seg(it.t, 0, sweep));
      it.pos.copy(mid).addScaledVector(dn, lerp(-len * 0.8, len * 0.9, u)).addScaledVector(ax, sx * (Math.sin(Math.PI * u) * 0.17 - 0.08) * len).addScaledVector(B.f, 0.15).sub(tip);
      it.scale.set(s * sx, s, s * 1.6); it.glow = lerp(0.2, 1.2, u); it.dis = seg(it.t, sweep * 0.6, sweep + 0.1);
    } });
  }
  // hot grinding sparks
  for (let i = 0; i < 4; i++) S.after((i / 4) * sweep, () => sparks(S, c.clone().addScaledVector(dn, lerp(-L * 0.7, L * 0.7, i / 3)), 10, 14, { pal: PAL.hit, dir: dn, spread: 0.7, g: 14, l: 1.4, s: 0.04 }));
  for (let i = 0, N = cnt(10); i < N; i++) S.P.add(SH.shard, c.clone().addScaledVector(dn, rand(-L, L) * 0.7), rdir(6), { c: pal[1 + (i % 2)], s: rand(0.06, 0.11), s1: 0.03, life: rand(0.4, 0.7), g: 12, drag: 2, spin: 14, I: 0.8 });
  if (o.talons !== false) S.after(sweep, () => flare(S, c.clone().addScaledVector(dn, L * 0.6), Math.min(1.3, L * 0.5), { pal, life: 0.25, sx: 1.8, glow: 1 }));
}

async function metalclaw(C) {
  const S = C.S, A = C.A, D = C.D, G = C.surge, pal = G ? EP.steelS : EP.steel, L = (0.7 + sizeOf(D) * 0.8) * (G ? 1.6 : 1);
  setGlow('talon', pal[1]); surgeOn(C, pal); if (!G) S.setDim(0.2);
  const w = G ? 0.45 : 0.32, ts = (0.7 + sizeOf(A) * 0.6) * (G ? 1.5 : 1);
  shotA(C, { pad: 0.6, pts: [C.at(radOf(A) + ts * 1.6, 0, A.cy + ts * 0.8), C.at(radOf(A) + ts, ts * 0.8, A.cy)] });
  // talons gleam into being in front of the attacker
  const B = camBasis(S), mir = screenDir(C), base = towardCam(S, C.mid(), Math.min(radOf(A), 1.5) * 0.7 + 0.3).addScaledVector(B.r, mir * (Math.min(radOf(A), 1.5) * 0.6 + ts * 0.2)).addScaledVector(B.u, -ts * 0.45);
  for (let i = 0; i < 3; i++) {
    const q = B.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z, -mir * (0.1 + i * 0.3)));
    const p = base.clone().addScaledVector(B.r, mir * (i - 1) * ts * 0.3).addScaledVector(B.u, (1 - i) * ts * 0.12), len = ts * (i === 1 ? 1.15 : 1);
    solid(S, 'talon', { pos: p, quat: q, life: w + 0.02, col: 0xe4ecff, fn: (it) => { const g = Math.max(0.001, ease.back(seg(it.t, i * 0.04, i * 0.04 + 0.14))) * len; it.scale.set(g * mir, g, g * 1.6); it.glow = lerp(-0.2, 1.3, seg(it.t, 0.1 + i * 0.03, w)); } });
  }
  S.after(w * 0.7, () => flare(S, base.clone().addScaledVector(B.u, ts * 0.95).addScaledVector(B.r, mir * ts * 0.5), Math.min(1.2, ts * 0.7), { pal, life: 0.3, sx: 1.8, glow: 1 }));
  snd('grass');
  await C.windup(w, 0.5, (k) => aFlash(C, 0xc0d8ff, Math.sin(k * Math.PI) * 0.25));
  aFlash(C);
  const spot = C.meleeSpot(0.7, 1.4);
  await dash(C, spot, { pal, hop: 0.7, d: 0.24 });
  shotD(C, { pts: [...hull(C.dh, L * (G ? 1.9 : 1.3), 0, D.cy + L * (G ? 1.9 : 1.3)), ...body({ ...A, home: spot }, 0)], yaw: 1.0, pitch: 0.08, push: 0.1, k: 4 });
  const c = towardCam(S, C.target(), Math.min(radOf(D), 1.6) + 0.5), m = screenDir(C);
  snd('whoosh'); rake(S, c, L, 0.6 * m, { pal, flip: m < 0, life: 0.5 });
  await C.wait(0.08);
  const p = C.target(); C.hit();
  star(S, p, L * 0.7, { pal, life: 0.16, glow: 0.7 }); ring(S, p, L * 1.5, { pal, face: 'cam', life: 0.3, w: 0.14, depthTest: false, order: 27 });
  hitPost(C, p, 1.1); surgeHit(C, pal, p);
  if (G) {
    // a halo of giant blades gathers around the target and drives inward for the finisher
    const B2 = camBasis(S), nb = 7, tIn = 0.56, bs = L * 0.9;
    for (let i = 0; i < nb; i++) {
      const an = lerp(-0.15, Math.PI + 0.15, i / (nb - 1)), out = B2.r.clone().multiplyScalar(Math.cos(an)).addScaledVector(B2.u, Math.sin(an));
      const q = B2.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z, an + Math.PI / 2 + 0.5));
      solid(S, 'talon', { quat: q, life: tIn + 0.12, delay: i * 0.02, col: 0xe4ecff, fn: (it) => {
        const t = it.t + i * 0.02, g = Math.max(0.001, ease.back(seg(it.t, 0, 0.15))) * bs, drive = ease.in(seg(t, tIn - 0.12, tIn));
        it.pos.copy(c).addScaledVector(out, L * lerp(1.9, 0.7, drive)).addScaledVector(B2.f, -0.3);
        it.scale.set(g, g, g * 1.6); it.glow = lerp(-0.2, 1.2, seg(t, 0.1, tIn)); it.dis = seg(t, tIn, tIn + 0.12);
      } });
    }
    for (let i = 1; i < 5; i++) { await C.wait(0.11); snd('grass'); rake(S, c.clone().add(rdir(0.6)), L * 0.9, i * 1.3, { pal, flip: !!(i % 2), talons: i % 2 === 0, life: 0.45 }); D.c.wobble = 1; S.shake(0.6); }
    await C.wait(0.12); snd('bighit');
    rake(S, c, L * 1.4, 0.75, { pal, life: 0.8, talons: false }); rake(S, c, L * 1.4, -0.75, { pal, flip: true, life: 0.8, talons: false });
    slash(S, c, L * 2, { pal, roll: 0.8, w: 0.2, glow: 0.7 }); slash(S, c, L * 2, { pal, roll: 2.3, w: 0.2, flip: true, glow: 0.7 }); S.post({ flash: 0.25, col: pal[2], shock: 1, at: p });
    crater(S, C.dh, 5, { pal, glow: 1.2 }); sparks(S, p, 50, 22, { pal: PAL.hit, g: 12, l: 1.8 });
  } else {
    await C.wait(0.22); snd('whoosh'); rake(S, c, L * 0.95, -0.65 * m, { pal, flip: m > 0, life: 0.5 }); D.c.wobble = 1; S.shake(0.4);
  }
  glints(S, p, 10 * C.K, L * 1.2, { pal, over: 0.4 });
  dust(S, C.dh, 5, { s: 0.45 });
  await C.wait(G ? 0.55 : 0.36);
  S.setDim(0, 4);
  await C.back(0.36, 0.5);
}

export const MELEE = { firefang, metalclaw };
