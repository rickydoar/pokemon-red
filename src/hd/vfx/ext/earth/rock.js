import * as THREE from 'three';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL } from '../../stage.js';
import { snd, ring, star, flare, glowAt, sparks, gather, chevrons, pillar } from '../../kit.js';
import { vortex } from '../../water.js';
import { solid, setGlow, EP, SOIL } from './core.js';
import { crater, shadow, seal } from './cards.js';
import { bolt } from './bolt.js';
import { sizeOf, radOf, around, camAngle, angDiff, lean, bez, accel, hull, body, shoot, shotA, dolly, surgeOn, surgeHit, hitPost, stomp, toss, puff, cloud, debris, grit, shatter, crack, slam, erupt, spireRing, trail, levitate } from './common.js';

const _q = new THREE.Quaternion();
const spin = (it, ax, a) => it.quat.premultiply(_q.setFromAxisAngle(ax, a));

// A boulder that tears out of the ground, hovers, winds back, then flies along an arc.
function hurled(C, o) {
  const S = C.S, { from, hover, to, r, lift = 0.35, wait = 0.1, fly = 0.35, arc = 1.5, glow = 0 } = o;
  const t1 = lift + wait, ax = rdir(1).normalize(), e = o.ease || accel;
  const start = hover.clone().addScaledVector(C.dir, -r * 0.8), ctl = start.clone().lerp(to, 0.5).add(V(0, arc * 2, 0));
  let launched = false, acc = 0;
  return solid(S, o.kind || 'rock', { pos: from, s: r, glow, delay: o.delay || 0, life: t1 + fly, col: o.col, fn: (it, k, dt) => {
    const t = it.t;
    if (t < t1) {
      it.pos.lerpVectors(from, hover, ease.back(seg(t, 0, lift)));
      it.pos.lerp(start, ease.io(seg(t, t1 - 0.16, t1)));
      it.pos.y += Math.sin(t * 9 + it.seed * 6) * 0.08 * r;
      it.scale.setScalar(r * (0.7 + 0.3 * seg(t, 0, lift * 0.6)));
    } else {
      if (!launched) {
        launched = true; it.scale.setScalar(r);
        trail(S, start, ctl, to, r * 0.9, fly, { ease: e, pal: glow ? EP.geo : undefined, glow: 0.9 });
        for (const s of [-1, 1]) { const off = V(0, s * r * 0.8, 0); trail(S, start.clone().add(off), ctl.clone().add(off), to.clone().add(off), r * 0.18, fly, { ease: e, len: 0.35, pal: glow ? EP.geo : undefined }); }
        o.launch?.();
      }
      bez(start, ctl, to, e(seg(t, t1, t1 + fly)), it.pos);
      acc += dt * 24; while (acc > 1) { acc--; if (glow) sparks(S, it.pos.clone().add(rdir(r * 0.7)), 1.5, 3, { pal: EP.geo, g: 0, s: 0.07 }); else S.P.add(SH.puff, it.pos, rdir(0.5), { c: 0xf0e2c8, s: r * 0.35, s1: r * 0.65, grow: 1, life: 0.35, a: 0.3 }); }
    }
    spin(it, ax, dt * (t < t1 ? 2.5 : 12));
  }, end: () => o.land(to) });
}
function tearOut(S, p, r) { puff(S, p, 4, { r: r * 0.7, s: 0.3 + r * 0.4, sp: 2.5 }); debris(S, p.clone().setY(0.2), 4, 3, { s: 0.06 + r * 0.1, cols: SOIL }); crater(S, p, r * 2, { life: 2.2 }); }

// ---------- Rock Throw ----------
async function rockthrow(C) {
  const S = C.S, A = C.A, D = C.D, G = C.surge, pal = G ? EP.geo : EP.rock, za = sizeOf(A), zd = sizeOf(D), ra = radOf(A);
  setGlow('rock0', pal[1]); surgeOn(C, pal);
  if (G) {
    // fragments spiral up and fuse into one colossal, seam-lit boulder that falls like a meteor
    const R = 1.6 + za * 0.4, top = A.h + R + 1.3, hover = C.at(0.4, 0, top), to = C.target().setY(Math.max(D.cy, R * 0.8));
    shotA(C, { pts: hull(hover, R * 1.8, top - R, top + R * 1.3), pitch: -0.05, fov: 48 });
    C.play('charge', 0.75); snd('rock');
    const lift = 0.55, wait = 0.2, fly = 0.5;
    seal(S, C.home, ra + 3, 1.1, { pal });
    slam(S, C.home, 1.3, { pal, glow: 1.2 });
    gather(S, hover, 40, 4.5, { pal, over: 0.4, s: 0.07 });
    const big = hurled(C, { from: C.at(-ra - 0.5, -1, -R), hover, to, r: R, lift, wait, fly, arc: 2.2, glow: 1, kind: 'rock2', ease: (t) => t * 0.3 + t * t * 0.7, land: (p) => {
      C.hit(); snd('bighit'); shatter(S, p, R, { pal, glow: 0.8 }); surgeHit(C, pal, p);
      slam(S, C.dh, 2.4, { pal, crater: false }); crater(S, C.dh, 6.5, { pal, glow: 1.5, hold: 0.6, life: 4 });
      spireRing(S, C.dh, radOf(D) + 1.8, 9, { s: 1.05, glow: 1, hold: 0.6 });
      ring(S, p, 6, { pal, face: 'cam', life: 0.5, w: 0.18 }); pillar(S, C.dh, 1.8, 12, { pal, life: 0.8 });
      glowAt(S, C.dh, 8, { pal, ground: true, glow: 0.8, life: 1 });
    } });
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * TAU, rr = R * rand(1.5, 1.9), s = rand(0.3, 0.5), g0 = around(C.home, a0, ra + 2.5, -0.3), ax = rdir(1).normalize();
      solid(S, 'rock', { s, glow: 0.7, life: lift + wait + fly, fn: (it, k, dt) => { const a = a0 + it.t * 5, g = ease.out(seg(it.t, 0, lift)); it.pos.copy(big.pos).add(V(Math.cos(a) * rr, Math.sin(a * 0.7 + i) * R * 0.6, Math.sin(a) * rr)).lerp(g0, 1 - g); spin(it, ax, dt * 5); } });
    }
    await C.tw(lift + wait, (k) => { C.lunge(-k); S.shake(0.15); }, ease.out);
    C.play('attack', 0.6); C.lunge(1.2); snd('whoosh');
    dolly(C, [...body(A), ...body(D), ...hull(hover, R, top, top + R + 1.5), ...hull(C.dh, 4, 0, 5)], { yaw: 0.8, pitch: 0.05 }, { yaw: 1.2, pitch: 0.1 }, 1.3);
    shadow(S, fly, (k) => [C.dh, R * (0.6 + k), k]);
    await C.wait(fly + 0.02);
    await toss(C, 0.75, 1.6, (t) => C.lunge(1 - t));
    return;
  }
  const r0 = 0.6 * Math.sqrt(za * zd), lift = 0.3, fly = 0.32, gap = 0.12, hold = 0.14;
  // an arc of stones fanned behind and above the thrower
  const sp = Math.min(ra, 1.8), spots = [[-0.2, -0.3, A.h + r0 * 1.5], [sp + 0.9, -sp * 0.6, A.h * 0.8 + r0 * 0.7], [-sp - 0.8, -sp * 0.4, A.h * 0.75 + r0 * 0.9]];
  const hovers = spots.map(([f, x, y]) => C.at(f, x, y));
  shotA(C, { pts: hovers.flatMap((h) => hull(h, r0, h.y - r0, h.y + r0 * 1.2)), yaw: Math.PI - 1.15 });
  C.play('attack', 0.5, A, { windup: true });
  await stomp(C, 0.45 * za, 0.15, 0.08);
  snd('rock'); S.shake(0.35); slam(S, C.home, 0.8 * za, { pal, crater: false });
  hovers.forEach((hover, i) => {
    const r = r0 * (i ? 0.85 : 1.1), base = hover.clone().setY(0);
    const to = C.front(0.45).add(i ? V(0, (i === 1 ? 0.3 : -0.25) * zd, 0).addScaledVector(V(-C.dir.z, 0, C.dir.x), (i === 1 ? 0.4 : -0.4) * zd) : V());
    S.after(i * 0.04, () => tearOut(S, base, r));
    hurled(C, { from: base.clone().setY(-r), hover, to, r, delay: i * 0.04, lift, wait: hold + i * (gap - 0.04), fly, arc: 0.5 + i * 0.3, kind: 'rock' + i,
      launch: () => { snd('whoosh'); C.lunge(1.2); },
      land: (p) => {
        shatter(S, p, r, { dir: C.dir.clone().multiplyScalar(0.4), star: false });
        crack(S, p, (i ? 0.8 : 1.25) * Math.sqrt(zd), pal, C.dir);
        if (i === 0) { C.hit(); hitPost(C, p, 1.2); S.shake(0.6); ring(S, p, 2.4 * zd, { pal, face: 'cam', life: 0.32, w: 0.22 }); slam(S, C.dh, 0.9 * zd, { pal }); }
        else { D.c.wobble = 1; S.shake(0.45); snd('hit'); if (i === 2) ring(S, p, 1.8 * zd, { pal, face: 'cam', life: 0.28, w: 0.16 }); }
      } });
  });
  await C.tw(lift + hold, (k) => C.lunge(lerp(1, -0.8, k)), ease.out);
  C.play('attack', 0.6);
  // follow the stones in and close on the target as they land
  const close = [...hull(C.dh, radOf(D) + 1.8 * zd, 0, Math.max(D.h, 1.5) + 1.2 * zd), C.at(C.dist * 0.4, 0, Math.max(A.h, D.h) + 1)];
  dolly(C, [...body(A, 0.6), ...body(D, 0.8), ...hovers.flatMap((h) => hull(h, r0, h.y, h.y + r0 + 0.3))], { yaw: 0.95, pitch: 0.1, fov: 44, fill: 0.92 }, { pts: close, yaw: 1.15, pitch: 0.1, fov: 44, fill: 0.92 }, fly + gap * 2 + 0.35);
  C.recoil(-0.4, 0.4);
  await C.wait(fly + gap * 2 + 0.03);
  await C.wait(0.4); C.o.position.copy(C.home); C.lunge(0);
}

// ---------- Rock Tomb ----------
async function rocktomb(C) {
  const S = C.S, D = C.D, G = C.surge, pal = EP.geo, zd = sizeOf(D);
  setGlow('tomb', 0xffa028); setGlow('rock0', pal[1]);
  surgeOn(C, pal); if (!G) S.setDim(0.25);
  shotA(C, { pad: G ? 1.5 : 0.7 });
  C.play('charge', 0.45); snd('rock');
  const ch = G ? 0.5 : 0.34, ra = radOf(C.A);
  levitate(S, C.home, ra, ch + 0.1, { n: G ? 18 : 10, glow: G ? 1 : 0.3, s: Math.sqrt(sizeOf(C.A)) });
  seal(S, C.home, ra + 1.3, 0.9, { pal, glow: 0.8 });
  await C.tw(ch, (k) => { C.lunge(-k); C.o.position.y = k * 0.45; S.shake(0.12); }, ease.out);
  await C.tw(0.08, (k) => { C.o.position.y = 0.45 * (1 - k); C.lunge(1); }, ease.in);
  slam(S, C.home, 1, { pal, crater: false }); S.shake(0.5);

  const R = radOf(D) * 0.95 + (G ? 2.1 : 1.55), H = clamp(D.h * 1.15 + 1.0, 3.0, 5.2) * (G ? 1.4 : 1);
  const sc = H / 3.4, wid = clamp(R * 0.42, 0.8, 1.8);
  shoot(C, [...hull(C.dh, R + 0.9 * wid + (G ? 1.5 : 0), 0, H * 1.08)], { yaw: 1.0, pitch: 0.26, fov: 44, fill: 0.86, orbit: 0.12, push: 0.05, k: 1.6 });
  const ca = camAngle(S, C.dh);
  const n = G ? 7 : 6, fall = 0.22, gap = G ? 0.055 : 0.075, pre = 0.1, squeezeAt = pre + fall + (n - 1) * gap + 0.1, hold = G ? 0.65 : 0.5, sink = 0.4;
  const total = squeezeAt + hold + sink;
  seal(S, C.dh, R * 1.2, total, { pal, glow: G ? 1.2 : 0.7 });
  crater(S, C.dh, R * 1.6, { pal, glow: G ? 1.2 : 0.5, grow: 0.6, hold: squeezeAt + 0.3, life: 3.6, op: 0.8 });

  // Stones ring the target with a window left open toward the camera; the far ones land first.
  const open = 0.95;
  const angs = Array.from({ length: n }, (_, i) => ca + open + (i / (n - 1)) * (TAU - open * 2));
  const order = angs.map((a, i) => ({ a, i })).sort((p, q) => angDiff(q.a, ca) - angDiff(p.a, ca));
  const tops = [];
  order.forEach(({ a, i: slot }, i) => {
    const near = 1 - seg(angDiff(a, ca), 0.6, 1.9), out = V(Math.cos(a), 0, Math.sin(a)), inward = out.clone().negate();
    const hs = sc * lerp(1.1, 0.7, near) * rand(0.95, 1.05), ws = wid * lerp(1.05, 0.8, near), d = pre + i * gap;
    const base = around(C.dh, a, R), drop = 10 + H;
    // carved faces turn inward, cheated toward the camera so the glyphs read
    const face = inward.clone().lerp(V(Math.cos(ca), 0, Math.sin(ca)), 0.45 * near + 0.15).normalize(), yaw = Math.atan2(face.x, face.z);
    shadow(S, d + fall, (k) => [base, ws * 1.5, k]);
    S.after(d, () => trail(S, base.clone().setY(drop + 2), null, base.clone().setY(1), ws * 0.9, fall, { ease: ease.in, pal: G ? pal : undefined }));
    const top = base.clone(); tops.push(top);
    solid(S, slot % 2 ? 'tomb2' : 'tomb', { pos: base, s: V(ws, hs, ws), delay: d, life: total - d, ao: 1, col: [0xb4a08c, 0xa69890, 0xbca488][slot % 3], fn: (it) => {
      const T = it.t + d, f = ease.in(seg(it.t, 0, fall)), sq = ease.back(seg(T, squeezeAt, squeezeAt + 0.16)), dn = ease.in(seg(T, squeezeAt + hold, total));
      const tt = it.t - fall, settle = tt > 0 ? Math.exp(-tt * 12) * Math.sin(tt * 55) : 0;
      const tilt = 0.05 + sq * 0.14 + settle * 0.04;
      it.pos.copy(base).addScaledVector(inward, sq * 0.25 * wid); it.pos.y = drop * (1 - f) - 0.1 - dn * 3.9 * hs + settle * 0.06;
      it.quat.copy(lean(inward, tilt, yaw));
      it.glow = (0.2 * seg(tt, 0, 0.2) + (G ? 0.9 : 0.6) * seg(T, squeezeAt - 0.02, squeezeAt + 0.12)) * (1 - dn);
      top.copy(it.pos).addScaledVector(inward, Math.sin(tilt) * 2.2 * hs); top.y += 2.2 * hs;
    } });
    S.after(d + fall, () => {
      puff(S, base, 6, { r: ws * 0.7, sp: 4, s: 0.5 * wid }); debris(S, base.clone().setY(0.3), 5, 4, { s: 0.12 * wid, cols: SOIL, r: ws * 0.6 });
      S.shake(0.5); if (i % 2 === 0) snd('hit'); D.c.wobble = 0.6;
    });
  });
  // low rubble closes the front without hiding the prisoner
  for (const s of [-1, 1]) { const a = ca + s * 0.5; erupt(S, 'rock', around(C.dh, a, R * 1.05, 0.0), { s: 0.3 * wid, h: 1.5, delay: squeezeAt - 0.1, hold: hold + 0.05, sink: 0.35 }); }
  if (G) spireRing(S, C.dh, R + 2.0, 10, { s: 0.85, glow: 0.8, delay: 0.2, hold: squeezeAt + hold - 0.5, tilt: 0.4 });
  await C.wait(squeezeAt);
  C.o.position.copy(C.home); C.lunge(0);
  const p = C.target(), landed = C.hit();
  snd('bighit'); hitPost(C, p, 1.3); S.shake(0.85); surgeHit(C, pal, p);
  if (G) S.setDim(0.45, 3);
  star(S, p, 1.3 * zd, { pal, life: 0.2, glow: 0.7 });
  sparks(S, p, 22, 12, { pal });
  slam(S, C.dh, 1.2 * zd * (G ? 1.5 : 1), { pal, crater: false });
  grit(S, p, 18, 8);
  // bands of earthen light cinch the cage shut
  const bands = G ? 3 : 2;
  for (let i = 0; i < bands; i++) {
    const y = H * (0.22 + i * 0.2);
    S.band('energy', { face: false, a: C.dh.clone().setY(y - 0.3), b: C.dh.clone().setY(y + 0.3), pal, life: hold + 0.15, r: 0.1 * wid, taper: 0.25, cap: 0.25, round: 0, hel: [R * 1.25, R * 1.2, 1.15, i * 2.6], glow: 1.1, mask: [1, 0.3, 0.3, 0.5], ext: [0, 0.85, 0, 0], order: 14,
      fn: (f, k) => { const rr = R * lerp(1.45, 1.08, ease.out(seg(k, 0, 0.3))); f.u.uHel.value.x = rr; f.u.uHel.value.y = rr * 0.97; f.win(seg(k, 0.65, 1), ease.out(seg(k, 0, 0.3))); f.u.uHel.value.w = i * 2.6 + f.t * (i % 2 ? -5 : 5); f.ero = seg(k, 0.6, 1); } });
  }
  if (G) {
    for (let i = 0; i < n; i++) bolt(S, tops[i], p, { pal, w: 0.07, life: hold, every: 0.08, jag: 0.3, grow: 0.1 });
    pillar(S, C.dh, R * 0.7, 13, { pal, life: 1, glow: 1.2 });
    vortex(S, C.dh, R + 0.6, H * 1.3, 1, { energy: true, pal, n: 2, w: 0.2, glow: 1 });
    glowAt(S, C.dh, R * 3, { pal, ground: true, glow: 0.8, life: 1 });
  }
  if (landed) chevrons(S, D, false, PAL.down, 5);
  await C.tw(hold, () => { if (landed) D.c.wobble = 0.5; S.shake(0.1); }, ease.lin);
  S.setDim(0, 4);
  for (let i = 0; i < n; i += 2) puff(S, around(C.dh, angs[i], R), 3, { s: 0.55 * wid, r: 0.5 });
  await C.wait(0.22);
}

// ---------- Rock Slide ----------
async function rockslide(C) {
  const S = C.S, D = C.D, G = C.surge, pal = G ? EP.geo : EP.rock, zd = Math.sqrt(sizeOf(D)), K = G ? 1.5 : 1;
  setGlow('rock0', pal[1]); surgeOn(C, pal); S.setDim(G ? 0.65 : 0.3);
  shotA(C, { pad: 0.8 });
  C.play('charge', 0.45); snd('rock');
  levitate(S, C.home, radOf(C.A), 0.45, { n: 12, glow: G ? 1 : 0 });
  await C.tw(0.38, (k, t) => { C.lunge(-k); S.shake(0.1 + k * 0.3); C.o.position.x = C.home.x + Math.sin(t * 60) * 0.04; }, ease.out);
  C.o.position.copy(C.home);
  slam(S, C.home, 1.1, { pal });
  C.play('shoot', 0.8); C.lunge(1.2);

  // The avalanche sweeps down a diagonal chute from behind the attacker and the far side.
  const spread = (radOf(D) + 1.4) * (G ? 1.5 : 1), chute = C.dir.clone().multiplyScalar(-1).add(V(-0.4, 0.75, 0)).normalize();
  const across = chute.clone().cross(UP).normalize();
  const L = 11 * K;
  shoot(C, [...hull(C.dh, spread + 0.8, 0, D.h + 1), C.dh.clone().addScaledVector(chute, 7 * K), C.dh.clone().addScaledVector(chute, 4 * K).addScaledVector(across, spread), C.dh.clone().addScaledVector(chute, 4 * K).addScaledVector(across, -spread)], { yaw: 1.45, pitch: 0.14, fov: 46, orbit: -0.18, push: 0.08, k: 1.5 });
  const span = G ? 0.95 : 0.8, fall = 0.45;
  // dust and grit pouring down the chute
  S.emit(span + 0.2, 16 * K, () => { const q = C.dh.clone().addScaledVector(chute, rand(4, 9) * K).addScaledVector(across, rand(-1, 1) * spread); cloud(S, q, 1.4, { s: 1.0 * K, sp: 1, v: chute.clone().multiplyScalar(-9), life: 0.6, a: 0.25 }); });
  for (let i = 0, N = cnt(18 * K); i < N; i++) {
    const to = C.dh.clone().addScaledVector(across, rand(-1.2, 1.2) * spread).addScaledVector(C.dir, rand(-2, 2)).setY(0.2), from = to.clone().addScaledVector(chute, L), T = fall * rand(0.9, 1.2);
    const v = to.clone().sub(from).divideScalar(T); v.y += 0.5 * 20 * T;
    solid(S, 'chip', { pos: from, vel: v, g: 20, s: rand(0.1, 0.22) * K, life: T + 0.35, delay: rand(0, span) });
  }
  for (let i = 0; i < 5; i++) { const to = C.dh.clone().addScaledVector(across, rand(-1, 1) * spread).setY(0.5); S.after(i * span / 5, () => trail(S, to.clone().addScaledVector(chute, L), null, to, 0.7 * K, fall, { len: 0.7, pal: G ? pal : undefined, glow: 0.5 })); }

  const n = Math.round(clamp(cnt(18), 12, 22) * (G ? 1.4 : 1));
  let first = true;
  for (let i = 0; i < n; i++) {
    const last = i === n - 1, u = i / n, d = last ? span + 0.1 : u * span + rand(0, 0.04);
    const r = (last ? (G ? 2.0 : 1.15) : lerp(0.45, 0.75, u) * rand(0.8, 1.2) * (G ? 1.3 : 1)) * zd;
    const direct = last || i % 3 === 0;
    const to = direct ? C.target().add(last || i === 0 ? V() : rdir(0.5 * zd)) : C.dh.clone().addScaledVector(across, rand(-1, 1) * spread).addScaledVector(C.dir, rand(-1.6, 1.6)).setY(r * 0.6);
    if (!direct && to.x > C.dh.x + 0.3) to.x = C.dh.x - (to.x - C.dh.x) * 0.8; // keep the near side clearer
    const from = to.clone().addScaledVector(chute, L).addScaledVector(across, rand(-1, 1));
    const dir = to.clone().sub(from).normalize(), ax = rdir(1).normalize(), glow = G ? 0.7 : 0;
    if (direct || i % 4 === 1) S.after(d, () => shadow(S, fall, (k) => [to, r * 1.4, k]));
    if (direct || i % 4 === 1) S.after(d, () => trail(S, from, null, to, r * 0.8, fall, { ease: accel, pal: G ? pal : undefined, glow: 0.7 }));
    solid(S, 'rock', { pos: from, s: r, delay: d, life: fall, glow, fn: (it, k, dt) => { it.pos.lerpVectors(from, to, accel(k)); spin(it, ax, dt * 10); }, end: () => {
      if (direct) {
        shatter(S, to, r, { pal, glow: glow * 0.6, dir: C.dir.clone().multiplyScalar(0.6) });
        if (first) { first = false; C.hit(); hitPost(C, to, 1.3); ring(S, to, 2.6 * zd, { pal, face: 'cam', life: 0.35, w: 0.2 }); crater(S, C.dh, spread * 1.4, { pal, glow: G ? 1.3 : 0, hold: 0.9 }); }
        else { D.c.wobble = 1; S.shake(0.5); }
        if (last) {
          snd('bighit'); S.shake(1.1); hitPost(C, to, 1.8); slam(S, C.dh, 1.6 * K * zd, { pal, glow: G ? 1.5 : 0 });
          ring(S, to, 3 * K, { pal, face: 'cam', life: 0.35, w: 0.15 });
          if (G) { surgeHit(C, pal, to); spireRing(S, C.dh, spread + 0.6, 10, { s: 1.1, glow: 1, hold: 0.5 }); flare(S, to, 4, { pal, sx: 1.8 }); }
        }
      } else {
        // glance off and tumble on past the target
        const v = dir.clone().setY(0).normalize().multiplyScalar(rand(3, 6)).setY(rand(4, 6));
        solid(S, 'rock', { pos: to, vel: v, s: r, life: rand(0.5, 0.75), g: 24, bounce: 0.4, glow: glow * 0.5, spin: 10 });
        puff(S, to.clone().setY(0), 3, { r, sp: 3.5, s: 0.35 + r * 0.5 }); debris(S, to, 3, 4, { s: 0.1 });
        S.shake(0.35); if (i % 4 === 1) snd('hit');
      }
    } });
  }
  S.emit(span + fall, 8, () => cloud(S, C.dh.clone().add(V(rand(-2.5, 0), 0.5, rand(-2.5, 2.5) * K)), 1.5, { s: 0.8 * K, sp: 2, life: 0.9, a: 0.4, v: C.dir.clone().multiplyScalar(2) }));
  await C.tw(span + 0.1 + fall + 0.03, () => S.shake(0.2), ease.lin);
  S.setDim(0, 3);
  await C.wait(G ? 0.65 : 0.45);
  C.lunge(0);
}

export const ROCK = { rockthrow, rocktomb, rockslide };
