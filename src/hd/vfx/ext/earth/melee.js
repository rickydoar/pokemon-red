import * as THREE from 'three';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL } from '../../stage.js';
import { snd, towardCam, ring, groundRing, star, flare, glowAt, scorch, sparks, glints, dust, gather, embers, flames, smoke, fireBurst, fireBloom, burn, slash, streak, pillar, tendrils } from '../../kit.js';
import { solid, setGlow, EP } from './core.js';
import { gash, crater } from './cards.js';
import { sizeOf, radOf, frame, surgeOn, surgeHit, hitPost, aFlash } from './common.js';

const F = PAL.fire;
const camBasis = (S) => { const q = S.cam.quaternion.clone(); return { q, r: V(1, 0, 0).applyQuaternion(q), u: V(0, 1, 0).applyQuaternion(q), f: V(0, 0, 1).applyQuaternion(q) }; };

async function dash(C, spot, o) {
  const S = C.S, d = o.d || 0.26;
  C.shot('chase'); snd('whoosh'); C.play('attack', d + 0.4); C.A.c.move = 1;
  dust(S, C.o.position, 6, { dir: C.dir.clone().negate() });
  const a = C.mid(), b = spot.clone().setY(C.A.cy), hop = o.hop ?? 0.5;
  for (let i = 0; i < 3; i++) { const off = V(rand(-0.6, 0.6), rand(-0.4, 0.5), 0); streak(S, a.clone().add(off), b.clone().add(off), { c1: a.clone().lerp(b, 0.5).add(off).add(V(0, hop * 2, 0)), kind: o.kind, pal: o.pal, r: (o.kind ? 0.25 : 0.1) * C.K, life: d + 0.25, len: 0.7, ease: ease.in }); }
  await C.moveTo(spot, d, { hop, e: ease.in, l1: 1.4 });
  C.A.c.move = 0;
}

// ---------- Fire Fang ----------
// Two arcs of burning fangs in a plane facing the camera. Returns nothing; bites at `open + snap`.
function jaws(S, c, R, o = {}) {
  const { open = 0.22, snap = 0.08, hold = 0.3, roll = 0 } = o, life = open + snap + hold;
  const B = camBasis(S), q = B.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), roll));
  const W = (x, y, z = 0) => V(x * R, y * R, z * R).applyQuaternion(q).add(c);
  // gap between the jaws over time
  const gapAt = (t) => (t < open ? lerp(0.5, 1.05, ease.out(t / open)) : lerp(1.05, -0.12, ease.in(seg(t, open, open + snap)))) + (t > open + snap ? Math.sin((t - open - snap) * 70) * 0.03 : 0);
  const gum = (s, x) => s * (0.55 - 0.45 * x * x); // arch
  for (const s of [1, -1]) {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const x = ((i + (s > 0 ? 0 : 0.5)) / (n - 0.5)) * 2 - 1, big = i === 1 || i === (s > 0 ? 5 : 4);
      const len = (big ? 0.95 : 0.55 - Math.abs(x) * 0.15) * R;
      // fang points toward the bite line, curving inward
      const dir = V(-x * 0.35, -s, 0.15).normalize().applyQuaternion(q);
      const fq = new THREE.Quaternion().setFromUnitVectors(UP, dir);
      // roll so the curl faces the middle
      const curl = V(1, 0, 0).applyQuaternion(fq), want = V(x > 0 ? -1 : 1, 0, 0).applyQuaternion(q); want.addScaledVector(dir, -want.dot(dir)).normalize();
      fq.premultiply(new THREE.Quaternion().setFromUnitVectors(curl, want));
      solid(S, 'fang', { quat: fq, life, glow: 0.5, fn: (it) => {
        const g = ease.back(seg(it.t, Math.abs(x) * 0.06, 0.14 + Math.abs(x) * 0.06)), out = seg(it.t, open + snap + hold * 0.4, life);
        it.pos.copy(W(x, gum(s, x) + s * gapAt(it.t), 0.25 * (1 - x * x)));
        it.scale.set(len * g * (big ? 1.25 : 1.15), Math.max(0.001, len * g), len * g); it.dis = out; it.glow = it.t > open + snap ? 1.5 : 0.4;
      } });
    }
    // burning gum line and flames streaming off it
    for (let j = 0; j < 2; j++) S.tube('fire', { a: c, b: c.clone().add(UP), life, r: R * (j ? 0.3 : 0.2), taper: 0.3, cap: 0.3, wob: [R * 0.05, 2, 14, 0.6], flow: [1, 0.5, 0.2, -2.5], mask: [0, 0.2, 0.2, 0], ext: [j ? -0.1 : 0.35, 0, 0, 0], glow: 1, order: 14 + j, depthTest: false,
      fn: (f) => { const g = s * gapAt(f.t); f.path(W(-1.25, gum(s, 1.2) + g), W(1.25, gum(s, 1.2) + g), W(0, s * 1.25 + g, 0.4)); f.win(0, ease.out(seg(f.t, 0, 0.15))); f.ero = j * 0.25 + seg(f.t, open + snap + hold * 0.3, life); } });
    S.emit(life * 0.8, 40, () => { const x = rand(-1, 1); const p = W(x, gum(s, x) + s * gapAt(Math.min(life, 0)) * 0.5); flames(S, p, 1.4, 2, { s: R * 0.3, r: 0.1 }); });
  }
  return open + snap;
}

async function firefang(C) {
  const S = C.S, D = C.D, G = C.surge, zd = sizeOf(D), R = (0.75 + zd * 0.75) * (G ? 1.9 : 1);
  surgeOn(C, F); if (!G) S.setDim(0.3);
  C.camA({ d: G ? 1.4 : 1 });
  S.emit(0.3, 40, () => { flames(S, C.mouth(), 1.4, 2, { s: 0.3 * C.K, r: 0.2 }); embers(S, C.mouth(), 1.4, 3, { l: 0.6 }); });
  gather(S, () => C.mouth(), 14, 1.4, { pal: F, over: 0.15 });
  snd('fire');
  await C.windup(G ? 0.4 : 0.26, 0.6, (k) => aFlash(C, 0xff6020, k * 0.15));
  aFlash(C);
  S.emit(0.26, 50, () => flames(S, C.mid(), 1.4, 2, { s: 0.4 * C.K, r: 0.4 }));
  await dash(C, C.meleeSpot(0.7, 1.3), { kind: 'fire', pal: F, hop: G ? 1.5 : 0.5 });
  frame(C, C.target(), R * 4.6 + 0.5, { ang: 0.9, h: 0.2, fov: 44, push: 0.12, k: 4 });
  const c = towardCam(S, C.target(), Math.min(radOf(D), 1.5) + 0.6);
  const t = jaws(S, c, R, { open: G ? 0.3 : 0.2, hold: G ? 0.45 : 0.32, roll: C.dir.z < 0 ? -0.18 : 0.18 });
  glowAt(S, c, R * 3, { pal: F, life: t + 0.4, glow: 0.6 });
  await C.wait(t);
  const p = C.target(); C.hit(); snd('fire'); snd('bighit');
  fireBurst(S, p, (G ? 1.8 : 1.05) * Math.sqrt(zd)); hitPost(C, p, 1.2); S.shake(0.7); surgeHit(C, F, p);
  tendrils(S, p, G ? 8 : 5, R * 1.8, { kind: 'fire', r: R * 0.2, life: 0.5, up: 0.3 });
  scorch(S, C.dh, R * 1.5); burn(S, C.dh, R, 2.2, G ? 8 : 4);
  if (G) {
    for (let i = 0; i < 2; i++) S.tube('fire', { a: C.dh.clone(), b: C.dh.clone().setY(11 - i * 3), life: 1.1, r0: 1.6 + i * 0.6, r1: 1.1, wob: [0.4, 1.5, 10, 0.8], lobe: [6, 0.3, 1.5, i], flow: [2, 0.16, 0.5, -2], mask: [0, 0, 0.7, 0], ext: [0.3 - i * 0.4, 0.5, 0, 0], glow: 1.1, fn: (f, k) => { f.win(0, ease.out(seg(k, 0, 0.25))); f.ero = i * 0.25 + seg(k, 0.45, 1); } });
    for (let i = 0; i < 3; i++) S.after(0.1 + i * 0.12, () => fireBloom(S, p.clone().add(rdir(1.5)), 1.8));
  }
  await C.wait(G ? 0.7 : 0.38);
  S.setDim(0, 4);
  await C.back(0.36, 0.5);
}

// ---------- Metal Claw ----------
// Three steel talons rake across `c` in the camera plane, leaving polished gashes.
function rake(S, c, L, roll, o = {}) {
  const B = camBasis(S), { sweep = 0.13, n = 3, pal = EP.steel, flip = false } = o;
  const q = B.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), roll));
  const ax = V(1, 0, 0).applyQuaternion(q), dn = V(0, -1, 0).applyQuaternion(q), sx = flip ? -1 : 1;
  // talon tip leads downward, curling along the cut
  const tq = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI + sx * 0.5));
  for (let i = 0; i < n; i++) {
    const off = i - (n - 1) / 2, len = L * (1 - Math.abs(off) * 0.18), mid = c.clone().addScaledVector(ax, off * L * 0.36), d = i * 0.025;
    gash(S, mid, len, roll, { pal, delay: d + 0.02, flip, life: o.life || 0.6 });
    if (o.talons !== false) solid(S, 'talon', { quat: tq, life: sweep + 0.16, delay: d, col: 0xdfe8ff, fn: (it) => {
      const u = ease.out(seg(it.t, 0, sweep)), s = L * 0.85;
      it.pos.copy(mid).addScaledVector(dn, lerp(-len * 1.5, len * 0.6, u)).addScaledVector(ax, sx * -0.2 * s).addScaledVector(B.f, 0.2);
      it.scale.set(s * sx, s, s * 1.5); it.glow = u; it.dis = seg(it.t, sweep * 0.8, sweep + 0.16);
    } });
  }
  // hot grinding sparks
  for (let i = 0; i < 4; i++) S.after((i / 4) * sweep, () => { const p = c.clone().addScaledVector(dn, lerp(-L * 0.7, L * 0.7, i / 3)); sparks(S, p, 10, 14, { pal: PAL.hit, dir: dn, spread: 0.7, g: 14, l: 1.4, s: 0.04 }); });
  for (let i = 0, N = cnt(10); i < N; i++) S.P.add(SH.shard, c.clone().addScaledVector(dn, rand(-L, L) * 0.7), rdir(6), { c: pal[1 + (i % 2)], s: rand(0.06, 0.12), s1: 0.03, life: rand(0.4, 0.7), g: 12, drag: 2, spin: 14, I: 0.8 });
  flare(S, c.clone().addScaledVector(dn, -L * 0.5), L * 0.8, { pal, life: 0.3, sx: 1.6 });
}

async function metalclaw(C) {
  const S = C.S, A = C.A, D = C.D, G = C.surge, pal = G ? EP.steelS : EP.steel, L = (0.7 + sizeOf(D) * 0.75) * (G ? 1.6 : 1);
  setGlow('talon', pal[1]); surgeOn(C, pal);
  C.camA({ d: G ? 1.5 : 1.1 });
  // talons gleam into being beside the attacker
  const w = G ? 0.45 : 0.3, B = camBasis(S), base = towardCam(S, C.mid(), radOf(A) * 0.8 + 0.3), ts = (0.6 + sizeOf(A) * 0.5) * (G ? 1.6 : 1), mir = C.dir.z < 0 ? 1 : -1;
  for (let i = 0; i < 3; i++) {
    const q = B.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), mir * (0.5 - i * 0.35)));
    const p = base.clone().addScaledVector(B.r, mir * (i - 1) * ts * 0.35 + mir * ts * 0.5).addScaledVector(B.u, -ts * 0.4 + (i === 1 ? 0.1 : 0));
    solid(S, 'talon', { pos: p, quat: q, life: w + 0.02, col: 0xdfe8ff, fn: (it) => { const g = Math.max(0.001, ease.back(seg(it.t, i * 0.04, i * 0.04 + 0.15))) * ts; it.scale.set(g * mir, g, g * 1.5); it.glow = lerp(-0.2, 1.3, seg(it.t, 0.08, w)); } });
  }
  S.after(w * 0.6, () => flare(S, base.clone().addScaledVector(B.u, ts * 0.6).addScaledVector(B.r, mir * ts * 0.6), ts * 1.1, { pal, life: 0.3, sx: 1.8 }));
  snd('grass');
  await C.windup(w, 0.5, (k) => aFlash(C, 0xc0d8ff, Math.sin(k * Math.PI) * 0.3));
  aFlash(C);
  await dash(C, C.meleeSpot(0.6, 1.3), { pal, hop: 0.7, d: 0.24 });
  frame(C, C.target(), L * 3.6 + 0.8, { ang: 0.95, h: 0.15, fov: 42, push: 0.1, k: 4 });
  const c = towardCam(S, C.target(), Math.min(radOf(D), 1.5) + 0.5), m = C.dir.z < 0 ? 1 : -1;
  snd('whoosh'); rake(S, c, L, -0.6 * m, { pal, flip: m < 0 });
  await C.wait(0.07);
  const p = C.target(); C.hit();
  star(S, p, L * 0.8, { pal, life: 0.18, glow: 0.8 }); ring(S, p, L * 1.6, { pal, face: 'cam', life: 0.3, w: 0.18, depthTest: false, order: 28 });
  hitPost(C, p, 1.1); surgeHit(C, pal, p);
  if (G) {
    for (let i = 1; i < 5; i++) { await C.wait(0.11); snd('grass'); rake(S, c.clone().add(rdir(0.6)), L * 0.9, i * 1.3, { pal, flip: i % 2, talons: i % 2 === 0, life: 0.45 }); D.c.wobble = 1; S.shake(0.6); }
    await C.wait(0.12); snd('bighit');
    rake(S, c, L * 1.5, 0.75, { pal, life: 0.8 }); rake(S, c, L * 1.5, -0.75, { pal, flip: true, life: 0.8 });
    slash(S, c, L * 2.2, { pal, roll: 0.8, w: 0.25 }); slash(S, c, L * 2.2, { pal, roll: 2.3, w: 0.25, flip: true });
    flare(S, c, L * 2.5, { pal, life: 0.4, sx: 2 }); S.post({ flash: 0.25, col: pal[2], shock: 1, at: p });
    crater(S, C.dh, 5, { pal, glow: 1.2 }); sparks(S, p, 50, 22, { pal: PAL.hit, g: 12, l: 1.8 });
  } else {
    await C.wait(0.16); snd('whoosh'); rake(S, c, L * 0.95, 0.65 * m, { pal, flip: m > 0, life: 0.5 }); D.c.wobble = 1; S.shake(0.4);
  }
  glints(S, p, 10 * C.K, L * 1.2, { pal, over: 0.4 });
  dust(S, C.dh, 5, { s: 0.45 });
  await C.wait(G ? 0.55 : 0.35);
  await C.back(0.36, 0.5);
}

export const MELEE = { firefang, metalclaw };
