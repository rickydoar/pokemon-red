// Cross Chop: a roaring fighting aura, a leap into the sky, and two colossal blades of ki that come
// down in an X, splitting the screen and carving the same X into the air and the ground.
import { sparks, dust, flare, glints, gather } from '../../../kit.js';
import { R, PROF, ribbon, bez } from '../../mind/ribbons.js';
import { glintLine, glow } from '../../mind/cards.js';
import { spiral } from '../../mind/common.js';
import { bolt, crackle } from '../../earth/bolt.js';
import { tilt } from '../../brawl/kit.js';
import { split, blade, cross, wall, aura, warmFx } from '../crosschop-fx.js';
import * as K from '../common.js';

const { V, TAU, SH, seg, lerp, clamp, ease, rand, rdir, cnt, lod, rich, cine, sound, hold, later, during } = K;
const KI = [0x6a0418, 0xe8200c, 0xff8a14, 0xfff0c0];
const KI_G = [0x3a0a8a, 0x8a2cff, 0xff4ab0, 0xfff0fa];
const GOLD = [0xa04a00, 0xffa010, 0xffe050, 0xfffff0];
const SKY = [0x0a0208, 0x3a0a14, 0xd83a14, 0xffb070];
const SKY_G = [0x0c0420, 0x4a1480, 0xff4ab0, 0xffe0a0];
const AN = 0.72;

export function warm(S) { warmFx(S); bolt(S, V(), V(0, 1, 0)); }

K.defineSound('sig-crosschop-charge', (v) => {
  v.rise(1.0, 60, { up: 3 });
  v.noise(1.1, { lp: 300, fto: 2200, vol: 0.6, att: 0.6, am: 17 });
  v.tone(55, 1.1, { type: 'square', to: 110, vol: 0.12, att: 0.5, lp: 400, am: 9, drive: true });
  for (let i = 0; i < 4; i++) v.tone(110 * (1 + i * 0.25), 0.25, { type: 'sawtooth', vol: 0.08, at: i * 0.22, lp: 1200 });
});
K.defineSound('sig-crosschop-leap', (v) => {
  v.boom(0.6, 0, 0.5);
  v.noise(0.5, { bp: 300, fto: 4000, q: 1.2, vol: 0.6, att: 0.08 });
  v.tone(150, 0.45, { type: 'sawtooth', to: 900, vol: 0.1, lp: 2500 });
});
K.defineSound('sig-crosschop-swing', (v) => {
  for (const at of [0, 0.09]) { v.noise(0.22, { bp: 5000, fto: 600, q: 1.5, vol: 0.7, at }); v.tone(1800, 0.2, { type: 'sawtooth', to: 200, vol: 0.1, at, lp: 4000 }); }
});
K.defineSound('sig-crosschop-hit', (v) => {
  v.boom(1.1, 0, 1.3);
  v.noise(0.15, { bp: 1800, vol: 0.8, drive: true });
  [523, 784, 1245, 1870].forEach((f, i) => v.tone(f, 1.0 - i * 0.15, { type: 'triangle', vol: 0.07, to: f * 0.97 }));
  v.noise(1.0, { lp: 1200, fto: 200, vol: 0.5, att: 0.1, hold: 0.5, am: 13 });
});
K.defineSound('sig-crosschop-burst', (v) => {
  v.boom(1.2, 0, 1.6); v.boom(0.7, 0.12, 1.0);
  v.noise(1.4, { lp: 4000, fto: 150, vol: 0.7, hold: 0.2, am: 21 });
  v.tone(98, 1.2, { type: 'sawtooth', to: 41, vol: 0.25, lp: 700, drive: true, hold: 0.3 });
  v.tone(147, 1.0, { type: 'sawtooth', to: 61, vol: 0.15, lp: 900, drive: true });
});

function embers(S, p, n, sp, pal, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) {
    const v = rdir(sp * rand(0.3, 1)); v.y = Math.abs(v.y) * 0.7 + (o.up ?? 2);
    S.P.add(SH.spark, p.clone().add(rdir((o.r || 0.3) * rand())), v, { c: pal[2], c2: pal[1], s: rand(0.03, 0.07) * (o.s || 1), s1: 0.01, life: rand(0.5, 1.2) * (o.l || 1), drag: 2.5, g: o.g ?? -3, wob: 6, str: 0.03, I: 2.5 });
  }
}
function rubble(S, p, n, sp, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) {
    const v = rdir(sp * rand(0.4, 1)); v.y = Math.abs(v.y) + (o.up ?? 5);
    S.P.add(SH.shard, p.clone().add(rdir(o.r || 0.4)), v, { c: i % 2 ? 0x5a4038 : 0x8a6a58, s: rand(0.08, 0.2) * (o.s || 1), s1: 0.05, life: rand(0.6, 1.1), g: 20, drag: 1, spin: rand(-12, 12), I: 0, floor: 1 });
  }
}

export default async function crosschop(C) {
  const S = C.S, A = C.A, D = C.D, G = C.G, M = C.M, pal = G ? KI_G : KI, acc = G ? GOLD : [0xa03a00, 0xff7a10, 0xffc840, 0xfff4d0];
  const Z = [pal[1], pal[2], pal[3], pal[3]];
  const ch = 0.9, leap = 0.4, br = 0.36, swing = 0.2, holdT = G ? 1.05 : 0.92, tail = G ? 0.95 : 0.85, total = ch + leap + br + swing + holdT + tail;
  const ra = K.radOf(A), rd = K.radOf(D), sa = K.sizeOf(A), sd = K.sizeOf(D), ha = K.bodyH(A);
  const pose = (p, pitch = 0) => { C.o.position.copy(p); tilt(C, A, pitch); };

  // ---- aura ----
  K.darken(C, 0.8);
  cine(C, { on: 'A', dur: ch, pad: 1.3 * M, top: 1.8 * M, e: ease.io, from: { ang: 1.5, pitch: 0.3, fov: 46, zoom: 0.85, roll: 0.06 }, to: { ang: 0.7, pitch: -0.15, fov: 44, zoom: 1.05, roll: -0.1 } });
  const dome = K.sky(C, total + 0.2, G ? SKY_G : SKY, { style: 'heat', spin: 1.5, src: V(-1, 0.2, 0), alpha: 0.92, glow: 0.6, srcI: 0.5 });
  sound('sig-crosschop-charge');
  const au = { k: 0, flare: 0, ero: 0 }, _b = V();
  const auraW = (Math.max(ra, K.spanOf(A) * 0.8) + 1.0) * 2.3 * M, auraH = (ha + 1.6) * 1.15 * M;
  const fire = aura(S, pal, (f) => {
    const c = C.mid(); K.camBack(S, _b).setY(0).normalize();
    f.mesh.position.copy(c).addScaledVector(_b, -(ra + 0.4)); f.mesh.position.y = c.y + auraH * 0.38;
    f.mesh.lookAt(f.mesh.position.x + _b.x, f.mesh.position.y, f.mesh.position.z + _b.z);
    const s = 1 + au.flare * 0.25; f.mesh.scale.set(auraW * s, auraH * s, 1);
    f.A.x = au.k; f.A.y = au.flare; f.ero = au.ero;
  });
  hold(C, fire);
  K.rupture(S, C.home, (ra + 2.5) * M, { pal, life: ch + leap + 0.8, grow: 0.6, hold: ch * 0.8, glow: 0.7 });
  dust(S, C.home, 12, { r: ra, sp: 6, s: 0.8 });
  S.shake(0.8); K.punch(C, 6);
  spiral(S, C.home, ra + 1.0, ha + 2.5, ch, { n: lod(3, 2), w: 0.08 * M, pal, r1: ra + 0.6, turns: 1.3, spin: 12, I: 1 });
  if (G) { K.grandSeal(S, C.home, (ra + 2.5) * M, ch + 0.4, { pal: GOLD, n: 8, spin: 1.5, op: 0.8 }); spiral(S, C.home, ra + 2, ha + 4, ch, { n: 2, w: 0.18, pal: GOLD, r1: ra + 1, turns: 1, spin: -10, st: R.line }); }
  crackle(S, () => C.mid(), Math.min(sa, 3) * 0.65, ch, { pal: [acc[1], acc[2]], rate: G ? 26 : 16, w: 0.05, out: true });
  S.emit(ch, 60, () => { const an = rand(0, TAU), d = ra + rand(0, 1.5); embers(S, V(C.home.x + Math.cos(an) * d, 0.2, C.home.z + Math.sin(an) * d), 1, 1.5, pal, { up: 6, g: -6 }); });
  S.emit(ch, 18, () => { const an = rand(0, TAU), d = ra + rand(0.3, 2.5); S.P.add(SH.shard, V(C.home.x + Math.cos(an) * d, 0.1, C.home.z + Math.sin(an) * d), V(0, rand(1.5, 4), 0), { c: 0x6a5048, s: rand(0.08, 0.18), life: 0.8, g: -2, spin: 4, I: 0 }); });
  K.screen(S, 'edge', ch + leap + br + swing, { pal: [0x100004, 0x500010, pal[1], pal[2]], op: 0.6, inner: 0.85, glow: 0.2 });
  later(C, 0.5, () => { au.flare = 1; K.punch(C, 5); S.shake(0.8); dome.C.x = 0.3; rubble(S, C.home.clone().setY(0.2), 14, 5, { r: ra + 0.5 }); });
  C.play('charge', ch); K.expr(C, A, 'determined');
  gather(S, () => C.mid(), 40, 3.5 + ra, { pal, over: ch * 0.7, s: 0.06 });
  await C.tw(ch, (k, t) => {
    au.k = ease.out(seg(t, 0, 0.35)); au.flare *= 0.9;
    pose(C.at(-0.3 * t, Math.sin(t * 70) * 0.035 * t), 0.15 * t);
    K.flash(A, pal[1], 0.3 * t); S.shake(0.2 + 0.3 * t); S.light(C.mid(), pal[1], 160 * t);
  }, ease.lin);

  // ---- leap ----
  const spot = K.meleeAt(C, 0.8, 1.2);
  const H = clamp(Math.max(K.topOf(D) + 1, 3.8) * (G ? 1.15 : 1), 3.5, Math.min(6, C.roof - 6));
  const apex = spot.clone().addScaledVector(C.dir, -1.2).setY(H);
  const from = C.o.position.clone().setY(0);
  cine(C, { on: 'both', dur: leap, pad: 0.8, pts: [apex.clone().setY(H + K.topOf(A) + 1)], from: { ang: 0.9, pitch: -0.1, fov: 54, zoom: 1.1, roll: -0.12 }, to: { ang: 0.5, pitch: 0.05, fov: 50, zoom: 1.05, roll: -0.05 } });
  sound('sig-crosschop-leap'); K.flash(A);
  S.post({ blur: 0.7, ab: 0.5, shock: 0.7, at: from }); S.shake(1); K.punch(C, 8); S.grassWave(from, 14, 1);
  K.shock(S, from, 9 * M, { pal, face: 'ground', life: 0.5 });
  dust(S, from, 10, { r: ra, sp: 9, s: 0.8, a: 0.45 }); rubble(S, from.clone().setY(0.3), 20, 7, { r: ra, up: 7 });
  const path = bez(from.clone().setY(A.cy), from.clone().lerp(apex, 0.4).setY(H + A.cy + 1.5), apex.clone().setY(A.cy));
  for (let i = 0; i < lod(4, 2); i++) {
    const o = V(rand(-0.6, 0.6), rand(-0.5, 0.5) * ha, rand(-0.6, 0.6));
    ribbon(S, (u, out) => path(u, out).add(o), { st: i ? R.line : R.silk, pal: i === 3 ? acc : pal, w: i ? 0.12 : ha * 0.4, life: leap + 0.3, n: 24, prof: PROF.comet, I: 1, fn: (r, k, t) => { r.b = ease.out(seg(t, 0, leap)); r.a = seg(t, 0.1, leap + 0.3); } });
  }
  const q = V();
  await C.tw(leap, (k, t) => { path(ease.out(t), q); q.y -= A.cy; pose(q, lerp(0.4, -0.3, t)); au.k = 1 - 0.3 * t; }, ease.lin);

  // ---- blades form overhead ----
  const X = clamp(sd * 1.1 + 2.6, 4.2, 7.5) * (G ? 1.2 : 1); // half size of the cross
  const p = C.target().setY(Math.max(D.cy, 1.8));
  const aim = C.missed ? p.clone().addScaledVector(C.dir, -rd - 1.5).add(V(-1.5, 0, 0)) : p;
  const room = [p.clone().addScaledVector(C.dir, X * 0.7), p.clone().addScaledVector(C.dir, -X * 0.7), p.clone().setY(p.y + X * 0.6), C.dh.clone().setY(-1.5)];
  cine(C, { on: 'D', withA: true, at: apex, dur: br + swing + 0.45, pad: 1, top: 1, pts: [...room, apex.clone().setY(H + K.topOf(A) + 1.5)], from: { ang: 1.25, pitch: -0.05, fov: 52, zoom: 0.95, roll: 0.08 }, to: { ang: 1.4, pitch: 0.12, fov: 50, zoom: 1.05, roll: 0.02 } });
  const bl = { g: 0, u: 0, heat: 0, ero: 0 };
  const rt = V(), up = V(), bk = V(), dd = V(), top = V();
  const arms = [[1, 0, pal], [-1, 0.45, pal]];
  if (G) arms.push([2, 0.6, GOLD], [3, 0.7, GOLD]);
  const blades = arms.map(([s, lag, pp]) => blade(S, pp, (f) => {
    K.camRight(S, rt); K.camUp(S, up); K.camBack(S, bk);
    const an = s === 2 ? 0 : s === 3 ? -Math.PI / 2 : s > 0 ? -AN : Math.PI + AN;
    dd.copy(rt).multiplyScalar(Math.cos(an)).addScaledVector(up, Math.sin(an));
    const u = ease.in(seg(bl.u, lag * 0.6, 0.7 + lag * 0.4));
    // raised high on either side of the attacker, then driven down through the cross
    const sd1 = s === 1 || s === 3 ? -1 : 1, L = X * (s > 1 ? 0.6 : 0.72);
    top.copy(apex).setY(H + A.cy).lerp(aim, 0.25).addScaledVector(rt, sd1 * (ra + L * (s > 1 ? 1.25 : 0.85))).addScaledVector(up, L * (s > 1 ? -0.5 : 0.1));
    f.mesh.position.lerpVectors(top, aim, u).addScaledVector(dd, 0.3 * X * seg(bl.u, 0.9, 1)).addScaledVector(bk, rd);
    // held point-up in a V, then whipped over into the cut
    const rest = sd1 * -(0.55 + (s > 1 ? 0.6 : 0)) + Math.PI, cutA = an + Math.PI / 2;
    let turn = cutA - rest; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    f.mesh.quaternion.copy(S.cam.quaternion); f.mesh.rotateZ(rest + turn * u);
    const g = Math.max(0.01, 0.4 + 0.6 * bl.g);
    f.mesh.scale.set(-sd1 * L * g * 1.15, L * g * (1 + 0.6 * u), L);
    f.A.x = bl.g; f.A.y = bl.heat; f.ero = bl.ero;
  }));
  hold(C, blades);
  sound('sig-glint');
  glintLine(S, C.mid(), 8, { pal: Z, life: br + 0.15, h: 0.1 });
  gather(S, C.mid(), 30, 5, { pal, life: br, s: 0.06 });
  K.punch(C, -5);
  au.k = 0.5;
  await C.tw(br, (k, t) => { bl.g = ease.out(seg(t, 0, 0.7)); bl.heat = 0.4 * seg(t, 0.7, 1); pose(apex.clone().setY(H + 0.3 * k), -0.3 - 0.15 * k); }, ease.out);

  // ---- the chop ----
  sound('sig-crosschop-swing'); C.play('attack', 0.7);
  const sp = split(S, aim, pal, { ang: AN }); hold(C, sp);
  const land = spot.clone();
  const a1 = apex.clone().setY(H + 0.3);
  await C.tw(swing, (k, t) => {
    bl.u = t; bl.heat = t * 0.5; pose(q.lerpVectors(a1, land, t * t), lerp(-0.45, 0.5, t));
    sp.st.r1 = seg(t, 0.45, 0.75); sp.st.r2 = seg(t, 0.7, 1); sp.st.w = 0.012; au.k = 0.5 * (1 - t);
  }, ease.lin);
  fire.kill(); sp.st.r1 = sp.st.r2 = 1;

  const hit = K.smash(C, p, pal, { sound: 'sig-crosschop-hit', burst: false, lines: false, pal2: GOLD, flash: 0.15, impact: 0.42, ground: false });
  if (!hit) {
    sp.kill();
    during(C, 0.25, (k) => { bl.ero = k; });
    dust(S, land, 10, { sp: 5 });
    dome.t = Math.max(dome.t, dome.life - 0.5);
    await C.tw(0.25, (k) => pose(land, 0.5 * (1 - k)));
    return K.finish(C, 0.45, { hop: 0.8 });
  }
  dome.C.x = 0.6;
  during(C, 0.3, (k) => { bl.ero = k; bl.heat = 0.5 * (1 - k); if (k >= 1) blades.forEach((b) => b.kill()); });

  // the X hangs in the air and burns in the ground
  const xs = { s: 1, w: 0.1, heat: 1, ero: 0, extra: 0, op: 1 };
  const air = cross(S, pal, { ang: AN, order: 25, fn: (f) => {
    f.mesh.position.copy(p); f.mesh.quaternion.copy(S.cam.quaternion); f.mesh.scale.setScalar(X * xs.s);
    f.A.set(1, 1, xs.w, xs.heat); f.B.w = xs.extra; f.ero = xs.ero; f.op = xs.op;
  } });
  hold(C, air);
  const GR = X * 1.7, gs = { heat: 1, extra: 0 };
  // lay the ground X square to the opening view
  const yaw = Math.atan2(S.cam.position.x - C.dh.x, S.cam.position.z - C.dh.z);
  cross(S, pal, { ground: true, ang: Math.PI / 4, w: 0.075, order: 3, depthTest: true, life: holdT + tail + 2.2, glow: 1.2, fn: (f, k) => {
    f.mesh.position.set(C.dh.x, 0.12, C.dh.z); f.mesh.rotation.set(-Math.PI / 2, 0, yaw);
    f.mesh.scale.setScalar(GR); const g = ease.out(seg(f.t, 0, 0.25));
    f.A.set(g, g, 0.075, gs.heat * (1 - 0.85 * seg(f.t, holdT + 0.4, holdT + 2))); f.B.w = gs.extra; f.op = 1 - seg(k, 0.75, 1);
  } });
  // walls follow the same diagonals as the decal
  const armYaw = (a) => yaw + a;
  const armDir = (a) => V(Math.cos(a), 0, -Math.sin(a));
  const walls = (h, life, pp = pal) => { for (const a of [Math.PI / 4, -Math.PI / 4]) wall(S, C.dh, armYaw(a), GR * 0.85, h, life, pp); };
  walls(1.6 * M, holdT + 0.1);
  for (let i = 0; i < 4; i++) {
    const d = armDir(yaw + Math.PI / 4 + (i * Math.PI) / 2);
    for (let j = 1; j <= 3; j++) later(C, j * 0.05, () => { const at = C.dh.clone().addScaledVector(d, (j / 3.4) * GR).setY(0.3); rubble(S, at, 5, 4, { up: 7 }); sparks(S, at, 6, 12, { pal, up: 8, s: 0.06 }); });
  }
  for (const s of [1, -1]) { const d = K.scr(S, V(), Math.cos(AN) * s, -Math.sin(AN)); sparks(S, p, 25, 30, { pal, dir: d, spread: 0.2, s: 0.08, l: 1.5 }); sparks(S, p, 15, 24, { pal, dir: d.negate(), spread: 0.2, s: 0.07 }); }
  flare(S, p, 3 * M, { pal: Z, life: 0.3, roll: 0 });
  dust(S, C.dh, 14, { r: rd, sp: 9, s: 1 });
  
  const first = 0.45;
  await C.tw(first, (k, t) => {
    const e = K.outExpo(seg(t, 0, 0.3)), close = ease.io(seg(t, 0.6, 1));
    sp.st.gap = 0.09 * M * e * (1 - close); sp.st.slide = 0.14 * e * (1 - close); sp.st.dark = 0.45 * (1 - close); sp.st.w = 0.022 * (1 - close * 0.7);
    sp.st.op = 1 - seg(t, 0.8, 1); if (G) sp.st.extra = seg(t, 0.1, 0.5) * (1 - close);
    xs.s = 0.95 - 0.2 * ease.out(t); xs.w = 0.12 - 0.04 * ease.out(t);
    pose(land, 0.5); S.shake(0.6);
  }, ease.lin);
  sp.kill();

  // ---- high angle over the burning trenches ----
  const second = holdT - first;
  const gRoom = [0, 1, 2, 3].map((i) => C.dh.clone().addScaledVector(armDir(yaw + Math.PI / 4 + (i * Math.PI) / 2), GR * 0.6));
  cine(C, { on: 'D', withA: true, at: land, dur: second, pad: 0.8, pts: gRoom, from: { ang: 0.9, pitch: 0.75, fov: 50, zoom: 1.1, roll: -0.1 }, to: { ang: 1.5, pitch: 0.55, fov: 50, zoom: 1.0, roll: -0.02 } });
  const pulses = G ? 4 : 3;
  for (let i = 0; i < pulses; i++) later(C, (i / pulses) * second * 0.85, () => {
    K.jolt(C, p, pal, 0.8); xs.pulse = 1; sound('sig-thud');
    const a = yaw + Math.PI / 4 + ((i * 3) % 4) * (Math.PI / 2), d = armDir(a);
    for (let j = 1; j <= lod(3, 2); j++) {
      const at = C.dh.clone().addScaledVector(d, (j / 3.5) * GR);
      later(C, j * 0.04, () => { K.tower(S, K.COL.fire, at, 0.7 * M, (3 + j) * M, 0.45, { pal: G && i % 2 ? GOLD : pal, r1: 0.3, rise: 2.5, density: 1.1 }); embers(S, at.clone().setY(0.5), 8, 5, pal, { up: 6 }); });
    }
    if (G) bolt(S, p.clone().add(V(rand(-3, 3), Math.min(9, C.roof - 3), rand(-3, 3))), p, { pal: [GOLD[1], GOLD[2]], w: 0.12, life: 0.25, branches: 3 });
  });
  S.emit(second, 50, () => { const d = armDir(yaw + Math.PI / 4 + Math.floor(rand(0, 4)) * (Math.PI / 2)); embers(S, C.dh.clone().addScaledVector(d, rand(0, GR * 0.8)).setY(0.3), 1, 2, pal, { up: 5 }); });
  xs.pulse = 0;
  await C.tw(second, (k, t) => {
    xs.pulse *= 0.85; const pre = ease.in(seg(t, 0.7, 1));
    xs.s = 0.6 + 0.1 * xs.pulse - 0.2 * pre; xs.w = 0.07 + 0.03 * xs.pulse; xs.op = 0.9;
    if (G) { xs.extra = ease.out(seg(t, 0, 0.4)); gs.extra = xs.extra; }
    pose(land, 0.5 - 0.3 * t); S.shake(0.35); S.light(p, pal[1], 160);
    D.c.wobble = 1; K.flash(D, pal[1], 0.2 + 0.3 * xs.pulse);
  }, ease.lin);
  K.flash(D);

  // ---- finisher: the cross blows apart ----
  cine(C, { on: 'D', withA: true, at: land, dur: tail + 0.2, pad: 1.5, top: 2, pts: room, from: { ang: 1.45, pitch: 0.0, fov: 54, zoom: 1.15, roll: 0.1 }, to: { ang: 1.2, pitch: 0.12, fov: 52, zoom: 0.95, roll: 0 } });
  sound('sig-crosschop-burst'); K.hitStop(0.08);
  S.post({ flash: 0.15, col: pal[1], shock: 1, ab: 1, blur: 0.8, at: p }); S.shake(1.8); K.punch(C, 11); dome.C.x = 0.7;
  const sp2 = split(S, p, pal, { ang: AN, order: 23 }); hold(C, sp2);
  Object.assign(sp2.st, { r1: 1, r2: 1, extra: G ? 1 : 0 });
  K.nova(S, p, 2.2 * C.kd * M, { pal, life: 0.25, n: 8 });
  K.screen(S, 'focus', 0.5, { pal, at: p, op: 0.7 });
  walls(G ? 3 : 3.2, 0.8, pal);
  if (G) for (const a of [0, Math.PI / 2]) wall(S, C.dh, armYaw(a), GR * 0.8, 3, 0.8, GOLD, { delay: 0.06 });
  if (rich() || G) K.tower(S, K.COL.fire, C.dh.clone().addScaledVector(K.camBack(S).setY(0).normalize(), -rd - 0.5), rd + 0.8, Math.min(C.roof, 10 * M), 0.8, { pal, r1: rd * 0.6, rise: 2.4, density: 0.9, order: 12 });
  K.shock(S, C.dh, 15 * M, { pal, face: 'ground', life: 0.7 });
    glow(S, p, X * 1.2, 0.5, { pal, glow: 0.4 });
  sparks(S, p, 60, 30, { pal, s: 0.08, l: 1.6 }); embers(S, p, 50, 12, G ? GOLD : pal, { r: 1.5, s: 1.4 });
  rubble(S, C.dh.clone().setY(0.4), 30, 10, { r: rd + 1, up: 9, s: 1.4 });
  glints(S, p, 16, X, { pal: acc, over: 0.6, s: 0.4 });
  gs.heat = 1.2;
  S.task(tail, (k, dt, t) => {
    if (!sp2.dead) { const e = Math.exp(-t * 7); Object.assign(sp2.st, { gap: 0.08 * e, slide: 0.1 * e, w: 0.03 * e + 0.004, heat: e, dark: 0.3 * e, op: 1 - seg(t, 0.2, 0.45), extra: G ? e : 0 }); if (t > 0.45) sp2.kill(); }
    if (!air.dead) { xs.op = 1; xs.s = lerp(0.7, G ? 1.05 : 1.2, K.outExpo(seg(t, 0, 0.4))); xs.w = lerp(0.1, 0.04, seg(t, 0, 0.6)); xs.ero = seg(t, 0.2, tail * 0.95); }
  });
  C.o.rotation.copy(C.rot0);
  await K.finish(C, tail, { toss: G ? 3 : 2.2, hop: 1.2 });
}
