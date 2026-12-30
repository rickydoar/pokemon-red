import { GEO } from '../../../geo.js';
import { ring, groundRing, star, flare, puddle, glints, drops, mist, gather, crown, tendrils, splash, streak } from '../../../kit.js';
import { vortex, orb, feed } from '../../../water.js';
import { prop, view, orient, scaleOf, tilt, spot, reach, dash, retreat, smear, burst, squash, spring } from '../../brawl/kit.js';
import { crater } from '../../earth/cards.js';
import { V, TAU, cnt, seg, ease, clamp, lerp, rand, SH, snd, SPAL, hull, body, shoot, bez, around, zk, flashA, charge, strike, camAngle, _p } from './common.js';
import { SK, SV, scard, vol } from './mats.js';
import { SG, HINGE } from './geo.js';

function geyser(S, p, r, h, dur, pal) {
  S.tube('water', { a: V(p.x, -0.2, p.z), b: V(p.x, h, p.z), pal, life: dur, r0: r * 1.25, r1: r * 0.8, cap: 0.12, wob: [r * 0.2, 1.2, 10, 0.6], lobe: [7, 0.3, r * 1.5, 0], flow: [2, 0.07, 0.3, -1.6], mask: [0, 0, 0.3, 0.2], ext: [-0.05, 0.95, 0, 0], glow: 0.6,
    fn: (f, k) => { f.win(0, ease.out(seg(k, 0, 0.25)) * (1 - 0.5 * ease.in(seg(k, 0.5, 1)))); f.rad(r * 1.25 * (1 - k * 0.5), r * (0.8 + k * 0.5)); f.ero = seg(k, 0.5, 1) * 0.95; f.u.uLobe.value.w = f.t * 5; } });
  vortex(S, p, r * 1.5, h * 0.85, dur, { n: 2, w: r * 0.25, pal, r1: r * 2.2, turns: 0.8, glow: 0.7 });
  crown(S, V(p.x, 0, p.z), r * 2.8, r * 1.6, { pal, life: dur });
  S.after(dur * 0.15, () => tendrils(S, V(p.x, h * 0.85, p.z), 3, r * 3, { pal, r: r * 0.32, life: 0.8, up: 0.5 }));
  S.emit(dur * 0.6, 70, () => drops(S, V(p.x + rand(-r, r), rand(h * 0.3, h), p.z + rand(-r, r)), 1.2, 9, { up: 7, s: 0.11, life: 1.5 }));
}

function wetHit(C, p, K, pal) {
  const S = C.S;
  strike(C, p, pal, 1.2 * K);
  splash(S, p, K, { pal });
  star(S, p, 1.3 * Math.sqrt(K), { pal, life: 0.2, glow: 0.7 });
  ring(S, p, 2.6 * K, { pal, face: 'cam', life: 0.35, glow: 0.8 });
  S.post({ wet: Math.min(1, 0.35 * K), at: p });
  puddle(S, C.dh, 2.4 * K);
  S.emit(1.4, 8, () => S.P.add(SH.drop, around(C.dh, rand(TAU), C.d.r * 0.7, C.d.h * rand(0.4, 0.9)), _p.set(0, -0.5, 0), { c: 0x6cc4ff, s: 0.045, life: 1, g: 12, floor: 2, str: 0.02, I: 0.5 }));
}

// ---------- Waterfall: ride a torrent up and bring the falls down ----------
function falls(S, at, dir, W, H, run, drop, dur, pal) {
  const total = drop + dur + 0.4, yaw = Math.atan2(dir.x, dir.z), lip = run / (run + H);
  const foot = at.clone().addScaledVector(dir, H * 0.2), across = V(dir.z, 0, -dir.x);
  for (let i = 0; i < 2; i++) vol(S, SV.fall, { pal, life: total, glow: 0.5, order: 9 + i, b: [W * (1 - i * 0.35), H, run, W * 0.3], c: [i ? 0.2 : -0.15, 0, 0, 0], fn: (f) => {
    f.mesh.position.copy(at).addScaledVector(dir, i * 0.25); f.mesh.position.y = -0.1 - i * 0.05; f.mesh.rotation.y = yaw;
    const h = lerp(lip * 0.6, 1, seg(f.t, 0, drop)), t0 = ease.in(seg(f.t, drop + dur, total));
    f.win(t0, Math.min(1, h)); f.ero = (i ? 0.35 : 0) + seg(f.t, drop + dur, total) * 0.6 + (1 - seg(f.t, 0, 0.08)) * 0.5;
  } });
  // a rounded mass along the brink hides the cut edge of the sheet
  const brink = orb(S, 1, { pal, life: total, foam: 0.45 });
  brink.fn = (f) => { f.mesh.position.copy(at).addScaledVector(dir, -run * 0.45).setY(H); f.mesh.rotation.set(0, yaw, 0); const g = ease.out(seg(f.t, 0, 0.15)); f.mesh.scale.set(W * 0.9 * g + 0.01, 0.35 * g + 0.01, run * 0.7 * g + 0.01); f.ero = seg(f.t, drop + dur * 0.8, drop + dur + 0.2); };
  S.emit(drop + dur, 110, () => { const x = rand(-1, 1) * W; drops(S, at.clone().addScaledVector(across, x).addScaledVector(dir, H * 0.2 - x * x / W * 0.4).setY(rand(0.5, H)), 1.3, 3, { up: 1, s: 0.07 }); });
  S.after(drop, () => {
    for (let i = 0; i < 3; i++) S.after(i * dur / 3, () => crown(S, foot.clone().addScaledVector(across, (i - 1) * W * 0.6), W * 0.7, 1.0 + W * 0.2, { pal, life: 0.6, foam: 0.6 }));
    S.emit(dur, 26, () => mist(S, foot.clone().addScaledVector(across, rand(-1, 1) * W).setY(0.5), 1.4, { s: 0.7 + W * 0.2, sp: 4, a: 0.5 }));
    S.emit(dur, 80, () => drops(S, foot.clone().addScaledVector(across, rand(-1, 1) * W).setY(0.4), 1.3, 7, { up: 6, s: 0.08 }));
  });
}

async function waterfall(C) {
  const S = C.S, A = C.A, G = C.G, pal = G ? SPAL.tide : SPAL.water, z = zk(C), K = G ? 1.5 : 1;
  charge(C, pal, 0.25);
  const H = Math.max(4.6, C.d.h + 2.6) * (G ? 1.3 : 1), W = clamp(C.d.r + 1.3, 2.2, 3.2) * (G ? 1.3 : 1), R = clamp(C.a.r * 0.6, 0.5, 1.1) * K;
  const rise = G ? 0.6 : 0.5, drop = 0.2, dur = G ? 0.7 : 0.55;
  shoot(C, [...body(A, 0.3), ...hull(C.dh, W * 0.8, 0, H + C.a.h * 0.6)], { yaw: 1.2, pitch: 0.08, fov: 44, fill: 1.02, orbit: 0.08, push: 0.08 });
  // the falls face the camera so the whole curtain reads
  const fdir = S.cam.position.clone().sub(C.dh).setY(0).normalize().addScaledVector(C.dir, 0.35).normalize(), lipAt = C.dh.clone().addScaledVector(fdir, -H * 0.22 - C.d.r * 0.7);
  const top = lipAt.clone().addScaledVector(fdir, -0.3).setY(H + 0.2);
  C.play('charge', 0.25); snd('water');
  vortex(S, C.home, R * 1.4, C.a.h + 0.6, 0.5, { n: 3, w: 0.14 * K, pal, spin: 12 });
  crown(S, C.home, R * 2, 1.2 * K, { pal }); puddle(S, C.home, 2.2 * K, 3.5);
  if (G) feed(S, C.mid(), 6, 3.5, 0.3, { r: 0.16, pal });
  await C.windup(0.22, 0.4, (k) => flashA(C, 0x40b0ff, 0.2 * k));
  flashA(C);

  // climb the torrent
  C.play('attack', rise + drop + 0.2); snd('water'); snd('whoosh');
  const a0 = C.o.position.clone(), c1 = a0.clone().addScaledVector(C.dir, 0.8).setY(H * 0.75), c2 = top.clone().addScaledVector(C.dir, -C.dist * 0.45).setY(H + 1.2);
  const life = rise + drop + 0.3, lift = V(-0.5, -0.1, 0);
  const p0 = a0.clone().setY(-0.2), p1 = c1.clone().add(lift), p2 = c2.clone().add(lift), p3 = top.clone().add(lift);
  const climb = (t) => t * 0.5 + ease.out(t) * 0.5;
  S.tube('water', { a: p0, b: p3, c1: p1, c2: p2, pal, life, r0: R * 1.3, r1: R * 0.8, cap: 0.1, wob: [R * 0.15, 1.5, 12, 0.5], lobe: [6, 0.2, 0, 0], flow: [2, 0.1, 0.3, -2.2], mask: [0, 0, 0.05, 0.3], ext: [0, 0.92, 0, 0], glow: 0.5, fn: (f) => { f.win(ease.in(seg(f.t, rise, rise + drop + 0.25)), climb(seg(f.t, 0, rise))); f.ero = seg(f.t, rise, rise + drop + 0.25) * 0.8; } });
  for (let i = 0; i < 3; i++) S.tube('water', { lo: true, a: p0, b: p3, c1: p1, c2: p2, pal, life, r: R * 0.25, taper: 0.4, cap: 0.2, hel: [R * 1.8, R * 1.3, 1.6, 0], mask: [0, 0.3, 0, 0.5], glow: 0.7, fn: (f) => { f.u.uHel.value.w = i * 2.09 + f.t * 12; f.win(ease.in(seg(f.t, rise, rise + drop + 0.2)), climb(seg(f.t, 0, rise))); } });
  S.emit(rise, 90, () => drops(S, C.mid(), 1.4, 4, { up: 3, jit: R, s: 0.07 * K }));
  await C.tw(rise, (k, t) => { bez(a0, c1, c2, top, k, C.o.position); tilt(C, A, lerp(-0.5, 0.2, t)); C.lunge(1); }, climb);

  // plunge with the falls
  falls(S, lipAt, fdir, W, H, 1.8 * K, drop, dur, pal);
  if (G) for (const s of [-1, 1]) S.after(0.08, () => falls(S, lipAt.clone().addScaledVector(V(fdir.z, 0, -fdir.x), s * W * 1.6).addScaledVector(fdir, -1.2), fdir, W * 0.6, H * 0.8, 1.5, drop, dur, pal));
  flare(S, C.mid(), 1.4 * K, { pal, life: 0.2 });
  const land = C.meleeSpot(0.1, 0.9);
  streak(S, C.mid(), land.clone().setY(C.a.cy), { pal, r: R, life: drop + 0.3, len: 1, ease: ease.in });
  await C.tw(drop, (k) => { C.o.position.lerpVectors(top, land, k); tilt(C, A, lerp(0.2, 0.7, k)); }, (t) => t * t);

  const p = C.target();
  wetHit(C, p, 1.35 * K * z, pal); snd('water'); S.shake(0.9);
  crown(S, C.dh, (C.d.r + 1.6) * K, 1.8 * K, { pal, life: 0.8 });
  if (G) { S.after(dur * 0.7, () => geyser(S, C.dh, 1.4, 10, 1.1, pal)); }
  const from = land.clone();
  await C.tw(dur, (k, t) => {
    C.o.position.copy(from).addScaledVector(C.dir, -1.2 * ease.out(t)); tilt(C, A, 0.7 * (1 - ease.out(t)));
    S.shake(0.25 * K); if (C.landed) { C.D.c.wobble = 1; squash(C.D, 0.18 * (1 - t * 0.5)); }
  }, ease.lin);
  C.D.c.obj.scale.setScalar(C.D.s);
  // a rainbow hangs in the spray
  const ca = camAngle(S, C.dh), rb = around(C.dh, ca + Math.PI, C.d.r + 1.5, 2.2 * K + C.d.h * 0.4);
  scard(S, SK.rainbow, rb, 3.4 * K * z, { life: 1.8, order: 8, glow: 0.6, k: 0, fn: (f, k) => { f.A.y = ease.out(seg(k, 0, 0.4)) * 1.1; f.op = 1 - seg(k, 0.6, 1); } });
  glints(S, p.clone().setY(2), 12, 2.5 * K, { pal, over: 0.8 });
  S.setDim(0, 3);
  await retreat(C, 0.4, 1.0);
}

// ---------- Crabhammer: a giant crusher claw hammers down ----------
async function crabhammer(C) {
  const S = C.S, A = C.A, D = C.D, G = C.G, pal = G ? SPAL.tide : SPAL.water, kd = Math.min(scaleOf(D), 1.6), K = kd * (G ? 1.45 : 1.1);
  const shell = G ? [0x0a2a90, 0x1c78f0, 0x70dcff, 0xf0fcff] : [0x0c3a9a, 0x2a8ae8, 0x8ad8ff, 0xf4fcff];
  charge(C, pal, 0.2);
  const to = spot(C, 1.6 * kd, 1.1).setY(reach(C, 0.5));
  await dash(C, to, { w: G ? 0.32 : 0.22, d: 0.24, hop: 0.6, pal });
  const size = 0.95 * K, p = C.target().setY(Math.max(D.cy + D.h * 0.12, 0.9 * K));
  shoot(C, [...hull(to, C.a.r + 0.4, to.y, to.y + C.a.h + 0.8), ...hull(C.dh, C.d.r + 1.2 * K, 0, C.d.h + 0.5), p.clone().addScaledVector(C.dir, -2.4 * size).setY(p.y + 3.6 * size), p.clone().addScaledVector(C.dir, -3.6 * size).setY(p.y + 2.6 * size)], { yaw: 1.3, pitch: 0.06, fov: 44, fill: 0.95, push: 0.05, k: 3 });
  const v = view(S), sd = C.dir.dot(v.r) >= 0 ? 1 : -1;
  const along = (a, out = V()) => out.copy(v.r).multiplyScalar(sd * Math.cos(a)).addScaledVector(v.u, Math.sin(a));
  const end = -0.3, start = 1.05, reachL = 1.7 * size, arm = 0.4 * size;
  const pivot = p.clone().addScaledVector(along(end), -arm - reachL);
  const st = { a: start, g: 0, open: 0.6 };
  const o = { pal: shell, acc: 0xd8f6ff, glow: 0.9, order: 26, over: 3 + Math.min(D.r, 3), ink: 0.03 };
  const claw = prop(S, SG.claw(), o), finger = prop(S, SG.finger(), { ...o, order: 25.8 });
  const place = () => {
    claw.mesh.position.copy(pivot).addScaledVector(along(st.a, _p), arm);
    orient(S, claw.mesh, st.a, size * st.g, { flip: sd < 0, yaw: -0.2 });
    claw.mesh.updateMatrix();
    finger.mesh.position.set(HINGE[0], HINGE[1], 0).applyMatrix4(claw.mesh.matrix);
    finger.mesh.quaternion.copy(claw.mesh.quaternion); finger.mesh.rotateZ(-st.open);
    finger.mesh.scale.copy(claw.mesh.scale);
  };
  claw.fn = place; place();
  const head = () => pivot.clone().addScaledVector(along(st.a), arm + reachL);
  const wind = G ? 0.42 : 0.34, swing = 0.1;
  snd('water');
  feed(S, pivot.clone().addScaledVector(along(start), arm + reachL), 5, 2 * K, wind, { r: 0.12 * K, pal });
  gather(S, head, 16, 2 * K, { pal, sh: SH.drop, s: 0.06, over: wind * 0.5, I: 0.6 });
  S.emit(wind + swing, 50, () => drops(S, head(), 1.4, 2, { up: 1, jit: size * 0.6, s: 0.06 }));
  S.after(wind * 0.7, () => flare(S, head(), 1.1 * K, { pal, life: 0.22 }));
  // the claw gapes and snaps once before the blow
  await C.tw(wind, (k, t) => {
    st.g = Math.max(0, ease.back(seg(t, 0, 0.5))); st.a = lerp(start - 0.3, start + 0.2, ease.out(t));
    st.open = 0.65 * Math.abs(Math.cos(t * Math.PI * 1.5)) + 0.05 * t; if (t > 0.66) st.open = 0.7 * seg(t, 0.66, 0.9);
    C.o.position.copy(to); C.o.position.y += 0.7 * ease.out(t); tilt(C, A, -0.3 * k); place();
  }, ease.lin);
  snd('whoosh');
  const a0 = st.a, lead = end - 0.15;
  smear(S, pivot, arm + reachL + 1.0 * size, sd > 0 ? lead : Math.PI - lead, a0 - lead + 0.3, { pal, ccw: sd < 0, w: 0.36, grow: swing, life: 0.32 });
  await C.tw(swing, (k) => { st.a = lerp(a0, end, k); st.open = 0.7 * (1 - k); C.o.position.copy(to); C.o.position.y += 0.7 * (1 - k); tilt(C, A, lerp(-0.3, 0.45, k)); place(); }, (t) => t * t);

  const rel = (f, k) => { st.a = end - 0.12 * ease.out(k); f.flash = 0.4 * (1 - seg(f.t, 0, 0.12)); place(); f.fade(k, 0.4); };
  claw.release(0.42, rel); finger.release(0.42, rel);
  burst(S, p, 1.3 * K, { pal, life: 0.25, sx: 1.3, sy: 0.85, roll: 0, order: 24 });
  wetHit(C, p, 1.15 * K, pal); snd('water'); S.shake(1.1);
  // water is driven out sideways under the hammer
  const flat = v.r.clone().setY(0).normalize();
  for (const s of [-1, 1]) {
    const d = flat.clone().multiplyScalar(s);
    drops(S, p, 24 * K, 11, { dir: d, spread: 0.35, up: 4, s: 0.08 });
    tendrils(S, C.dh.clone().setY(0.3), 3, 2.6 * K, { pal, r: 0.22 * K, dir: d, spread: 0.4, up: 0.5, life: 0.6 });
  }
  crown(S, C.dh, (C.d.r + 1.5) * (G ? 1.5 : 1.1), 1.2 * K, { pal, life: 0.8 });
  crater(S, C.dh, 2.6 * K, { pal, glow: G ? 1.4 : 0.5 });
  groundRing(S, C.dh, 5 * K, { pal, life: 0.6 });
  for (let i = 0, N = cnt(G ? 7 : 5); i < N; i++) {
    const a = C.dh.clone().add(V(rand(-1.5, 1.5) * K, rand(0.4, 1.2), rand(-1.5, 1.5) * K)), r = rand(0.15, 0.32) * K, h = rand(1.2, 2.6) * K;
    S.shape('bubble', GEO.sphere(), { pal: [0x2a70e0, 0x3aa0ff, 0xa8ecff, 0xffffff], life: rand(0.6, 1.2), order: 15, fn: (f, k) => { f.mesh.position.copy(a); f.mesh.position.y += h * ease.out(k); f.mesh.scale.setScalar(r * Math.max(0.01, ease.back(seg(k, 0, 0.3)))); if (k >= 1) ring(S, f.mesh.position.clone(), r * 2.2, { pal, face: 'cam', life: 0.2, w: 0.18, r0: 0.45 }); } });
  }
  if (G) {
    const ca = camAngle(S, C.dh);
    for (let i = 0; i < 3; i++) S.after(0.08 + i * 0.08, () => geyser(S, around(C.dh, ca + Math.PI + (i - 1) * 1.2, C.d.r + 2), 0.8, 7 + (i % 2) * 2, 0.9, pal));
    S.setDim(0, 2.5);
  }
  await C.tw(G ? 0.65 : 0.38, (k, t) => {
    C.o.position.copy(to); tilt(C, A, 0.45 * (1 - k));
    if (C.landed) squash(C.D, 0.3 * Math.max(-0.3, spring(t * 0.5, 22, 6)) * (1 - t));
  }, ease.lin);
  C.D.c.obj.scale.setScalar(C.D.s);
  await retreat(C, 0.36, 0.6);
}

export const WATER = { waterfall, crabhammer };
