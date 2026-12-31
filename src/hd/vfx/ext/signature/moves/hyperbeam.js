// Hyper Beam: the world goes dark as its power is torn into one core, then a colossal beam is driven
// through a row of focusing rings, ploughs a molten trench and ends in a dome blast and a sky pillar.
import { sparks, gather, dust, embers, smoke } from '../../../kit.js';
import { R, PROF, ribbon, line, helix, basis, bez3 } from '../../mind/ribbons.js';
import { glintLine } from '../../mind/cards.js';
import { bolt, crackle } from '../../earth/bolt.js';
import * as K from '../common.js';
import { blackout, ground, core, drain, shardsOut, boulders, focusRings, beam, skyPillar, blastDome, warmHyperbeam, dolly } from '../hyperbeam-fx.js';

const { V, lerp, clamp, TAU, seg, rdir, ease, rand, SH, lod, rich, cine, sound, hold, later, during } = K;

const SOLAR = [0x9a0a24, 0xff3c0c, 0xffa818, 0xfff4d0];
const EMBER = [0x4a0628, 0xd81c34, 0xff7a1c, 0xffe0a0];
const VOID = [0x050309, 0x2c0a1e, 0xff5a20, 0xffd890];
const NOVA = [0x6a0cb0, 0xe0208c, 0xff7a50, 0xfff0f0];
const VOLT = [0x10208c, 0x1890ff, 0x50e8ff, 0xf0ffff];
const VOID2 = [0x04030c, 0x1e0a40, 0xc040c0, 0x90e8ff];

export function warm(S) { warmHyperbeam(S); bolt(S, V(), V(0, 1, 0)); }

K.defineSound('sig-hyperbeam-charge', (v) => {
  v.tone(40, 1.3, { to: 70, vol: 0.5, att: 0.3, hold: 1.0 });
  v.rise(1.15, 70, { up: 6, vol: 0.14 });
  v.tone(220, 1.15, { type: 'square', to: 1320, vol: 0.05, att: 1.0, lp: 2500, am: 18 });
  v.tone(330, 1.15, { type: 'sawtooth', to: 1980, vol: 0.05, att: 1.0, lp: 3000, detune: -15 });
  v.noise(1.2, { lp: 150, fto: 900, vol: 0.7, att: 0.6, am: 13 });
  for (let i = 0; i < 8; i++) v.noise(0.08, { bp: 1800 + i * 300, q: 3, vol: 0.25, at: 0.2 + i * 0.11 });
});
K.defineSound('sig-hyperbeam-lock', (v) => {
  v.tone(1800, 0.25, { type: 'square', to: 900, vol: 0.06, lp: 4000 });
  v.tone(140, 0.18, { to: 60, vol: 0.35 });
  v.noise(0.06, { hp: 3000, vol: 0.2 });
});
K.defineSound('sig-hyperbeam-fire', (v) => {
  v.boom(1, 0, 1.2);
  v.tone(55, 1.7, { type: 'sawtooth', to: 46, vol: 0.35, hold: 1.3, lp: 700, drive: true, am: 27 });
  v.tone(110, 1.7, { type: 'sawtooth', to: 98, vol: 0.16, hold: 1.3, lp: 1600, detune: 18, drive: true });
  v.tone(165, 1.6, { type: 'square', to: 150, vol: 0.07, hold: 1.2, lp: 1200, am: 9 });
  v.tone(1400, 0.6, { type: 'sawtooth', to: 120, vol: 0.12, lp: 4000 });
  v.noise(1.7, { lp: 4000, fto: 700, vol: 0.7, att: 0.02, hold: 1.3, am: 31 });
  v.noise(1.6, { bp: 2600, fto: 1800, q: 2, vol: 0.25, att: 0.1, hold: 1.2, am: 17 });
});
K.defineSound('sig-hyperbeam-end', (v) => {
  v.boom(1.2, 0, 2.2);
  v.boom(0.7, 0.12, 1.6);
  v.noise(2.0, { lp: 900, fto: 60, vol: 0.9, hold: 0.4 });
  v.tone(80, 1.2, { type: 'sawtooth', to: 900, glide: 0.5, vol: 0.12, at: 0.08, lp: 2500, drive: true });
  v.tone(1200, 1.4, { to: 2400, vol: 0.05, at: 0.1, att: 0.1 });
  for (let i = 0; i < 10; i++) v.noise(0.1, { bp: 600 + Math.random() * 2500, q: 2, vol: 0.2, at: 0.3 + i * 0.09 });
});

export default async function hyperbeam(C) {
  const S = C.S, A = C.A, D = C.D, G = C.G, M = C.M;
  const pal = G ? NOVA : SOLAR, acc = G ? VOLT : EMBER, zap = [acc[1], acc[3]], zap2 = [pal[1], pal[3]];
  const hue = G ? 0xe0c8ff : 0xffd2b8;
  const ch = 0.95, br = 0.2, travel = 0.4, holdT = G ? 1.1 : 0.95, blastT = 0.45, tail = 0.85;
  const ra = K.radOf(A), rd = K.radOf(D), topA = K.topOf(A);
  const r = (0.75 + 0.55 * C.ka) * (G ? 1.2 : 1), lift = G ? 1.1 : 0.35;

  // The core hangs clear of the body and high enough for the beam to clear the ground.
  const mouth = K.mouthOf(C), ahead = clamp(mouth.clone().sub(C.home).dot(C.dir), 0.2, 2.2);
  const coreF = Math.min(ahead + 0.7 + r * 0.6, C.dist * 0.42), coreY = clamp(mouth.y, r * 1.05 + 0.3, 3.4);
  const src = () => C.o.position.clone().addScaledVector(C.dir, coreF).setY(C.o.position.y + coreY);

  // ---- windup: the world goes dark ----
  K.darken(C, 1, 0.7);
  const sky = { k: 0, pull: 0, flash: 0, swirl: 1 };
  const lightAt = src();
  const vd = blackout(C, G ? VOID2 : VOID, () => lightAt, sky);
  const gs = { fiss: 0, head: 0, w: 0, heat: 1, dark: 0, start: coreF, crater: 0, lr: 6, lz: coreF, li: 0 };
  const gnd = ground(C, pal, gs, 6.5);
  const cs = { r: 0.01, ch: 0, sq: 0, fl: 0.6 };
  const drop = hold(C, vd, core(S, src, cs, pal));
  K.onEnd(C, () => { const t0 = gnd.t, d0 = gs.dark, l0 = gs.li; gs.tick = (f) => { const k = seg(f.t - t0, 0, 0.4); gs.dark = d0 * (1 - k); gs.li = l0 * (1 - k); gs.heat = Math.min(gs.heat, 1 - seg(f.t - t0, 0, 1.8) * 0.85); }; });

  const goal = src().addScaledVector(C.dir, -0.6).setY(coreY + lift);
  cine(C, { on: 'A', dur: ch, pad: 1.3, top: 1.2 + lift, pts: [goal.clone().addScaledVector(C.dir, 1.5), goal.clone().setY(goal.y + 1.8)], e: ease.io,
    from: { ang: 1.75, pitch: 0.42, fov: 50, zoom: 0.8, roll: -0.08 }, to: { ang: 0.85, pitch: -0.1, fov: 44, zoom: 1.0, roll: 0.1 } });
  sound('sig-hyperbeam-charge');
  const rocks = boulders(S, C.home, lod(G ? 34 : 26, 12), pal, { dir: C.dir, r0: ra + 1.2, r1: ra + 4.2 * M, h: 2.4 + topA * 0.7, s: 0.36 * C.ka * M + 0.05, light: src });
  hold(C, rocks);
  drain(S, src, lod(G ? 30 : 22, 12), 7 * M, ch + 0.1, pal, { w: 0.13 * M, speed: 1.7 });
  if (rich() || G) drain(S, src, lod(12, 6), 9 * M, ch + 0.1, acc, { w: 0.09 * M, speed: 2.2, twist: 1.8 });
  gather(S, src, 70 * M, 6, { pal, over: ch * 0.8, s: 0.07, life: 0.3 });
  crackle(S, src, r * 1.5, ch, { pal: zap, rate: 18, w: 0.05, out: true });
  for (let i = 0; i < lod(6, 3); i++) later(C, 0.15 + i * 0.13, () => {
    const an = rand(0, TAU), q = C.at(Math.cos(an) * (ra + 3), Math.sin(an) * (ra + 3), 0.05);
    bolt(S, q, src, { pal: zap2, w: 0.06, life: 0.18, jag: 0.7, branches: 2 });
    sparks(S, q, 8, 8, { pal, up: 4 });
  });
  S.emit(ch, 40, () => { const an = rand(0, TAU), d = rand(ra, ra + 5); S.P.add(SH.spark, V(C.home.x + Math.cos(an) * d, 0.1, C.home.z + Math.sin(an) * d), V(0, rand(3, 8), 0), { c: pal[2], c2: pal[1], s: rand(0.04, 0.08), life: 0.7, str: 0.05, I: 2 }); });
  K.screen(S, 'focus', ch, { pal: acc, at: goal, inner: 1.1, level: (t, k) => 0.55 * k * k });

  // Surge: satellite cores gather around the attacker.
  const sats = G ? [0, 1, 2, 3].map((i) => {
    const an = [0.35, 1.2, 1.95, 2.8][i], R0 = ra + 1.8;
    const at = () => C.o.position.clone().add(V(Math.cos(an) * R0, coreY + 0.8 + Math.sin(an) * R0 * 0.8, 0)).addScaledVector(C.dir, -0.3);
    const s = { r: 0, ch: 1, fl: 0.7, at };
    hold(C, core(S, at, s, VOLT, { glow: 0.8 }));
    return s;
  }) : [];

  const cr = r * 0.55;
  await K.windup(C, ch, pal, { lift, shake: 0.4, glow: 0.25, gather: 0, fn: (e, t) => {
    lightAt.copy(src());
    sky.k = ease.out(seg(t, 0, 0.4)); sky.pull = 0.3 + 0.9 * t; gs.dark = 0.86 * sky.k;
    gs.fiss = ease.out(seg(t, 0.1, 0.9)); gs.li = 0.25 * t;
    cs.r = cr * (0.15 + 0.85 * ease.out(t)); cs.ch = t;
    sats.forEach((s, i) => { s.r = 0.45 * K.pop(seg(t, 0.2 + i * 0.12, 0.5 + i * 0.12)); });
    K.tint(C, hue, 0.35 * t);
  } });

  // ---- held beat: the focusing rings lock into place ----
  const end = C.missed ? K.aimAt(C) : C.front(0).addScaledVector(C.dir, 0.4);
  const endY = Math.max(end.y, r * 0.95); end.y = endY;
  const dst = () => end;
  const nR = G ? 4 : 3, span = { n: nR, from: 0.24, to: C.missed ? 0.42 : 0.76 };
  const rs = { r: r * 1.5, rev: 0, fire: -1, out: 0 };
  const a0 = src();
  cine(C, { on: 'both', dur: br + 0.1, pad: 0.6, topA: lift + 0.5, recoil: 1, from: { ang: 0.45, pitch: 0.2, fov: 50, zoom: 1.0, roll: -0.12 }, to: { ang: 0.38, pitch: 0.16, fov: 48, zoom: 1.08, roll: -0.1 } });
  hold(C, focusRings(S, src, dst, nR, rs, G ? VOLT : pal, { ...span, grow: 0.1 * M, th: 0.42 * M * (0.7 + 0.3 * C.ka), travel }));
  sound('sig-hyperbeam-lock'); later(C, 0.1, () => sound('sig-hyperbeam-lock'));
  during(C, br, (k) => { rs.rev = k * (nR + 0.2); cs.r = cr * (1 - 0.5 * ease.in(k)); cs.sq = k; cs.fl = 0.6 + 0.4 * k; sky.pull = 1.2 * (1 - k * 0.6); });
  await K.brace(C, a0, pal, br, 2.2 * M);
  rs.rev = nR + 1;

  // ---- release: ride alongside the beam ----
  C.play('shoot', travel + holdT + 0.2); C.lunge(1.4); sound('sig-hyperbeam-fire');
  const { X, Y, T } = basis(a0, end), L = a0.distanceTo(end), reach = Math.min(L, C.dist - coreF + 1);
  const side = r * 2 + 4;
  dolly(C, travel + 0.25, (k, pos, look) => {
    const f0 = coreF - 2.2, f1 = coreF + reach * 0.55;
    const f = lerp(f0, f1, k);
    pos.copy(C.at(f, lerp(side * 0.85, side * 1.15, k), lerp(coreY + lift + 0.9, Math.max(1.1, r * 1.1), k)));
    look.copy(C.at(f + lerp(4.5, 3.6, k), -0.3, lerp(coreY + lift * 0.5, end.y, k)));
    return { fov: lerp(62, 56, k), roll: lerp(-0.16, -0.06, k) };
  }, (t) => t * t * (3 - 2 * t) * 0.6 + t * 0.4);
  K.release(C, a0, pal, 1.2); sky.flash = 0.5; sky.pull = 0.35; sky.swirl = 0.3;
  rocks.release();
  const bs = { head: 0, tail: 0, r: 1, ero: 0, kick: 1 };
  const beams = [beam(S, src, dst, r, bs, pal, { rings: span, flare: 0.35 })];
  beams.push(beam(S, src, dst, r * 1.25, bs, acc, { layer: 1, rings: span, flare: 0.4, r0: 0.5 }));
  hold(C, beams);
  const live = V().copy(a0), dur = travel + holdT;
  const coils = [];
  for (let i = 0, n = G ? 3 : 2; i < n; i++) coils.push(ribbon(S, helix(line(live, end), a0, end, r * 1.1, r * 1.45, 1.8, (i / n) * TAU, -20), { st: R.line, pal: i % 2 ? acc : pal, c2: pal[3], w: r * 0.08, prof: PROF.leaf, n: 64, I: 1, life: dur + 0.4,
    fn: (rb) => { rb.b = bs.head; rb.a = bs.tail; rb.ero = bs.ero; } }));
  const bolts = [];
  for (let i = 0; i < (rich() ? 3 : 1); i++) bolts.push(bolt(S, src, end, { pal: i % 2 ? zap : zap2, w: 0.07 * M, life: dur, grow: travel, jag: r * 1.7, maxJag: r * 2, branches: 3 }));
  hold(C, coils, bolts);

  if (G) sats.forEach((s, i) => { // lances arc out from the satellites and converge
    const q = s.at(), sd = i < 2 ? 1 : -1;
    const c1 = q.clone().add(V(sd * 1.5, 3.5, 0)).addScaledVector(C.dir, 1.5), c2 = end.clone().add(V(sd * 1.5, 3 + (i % 2) * 1.5, 0)).addScaledVector(C.dir, -3);
    const pth = bez3(q, c1, c2, end);
    coils.push(ribbon(S, pth, { st: R.beam, pal: VOLT, c2: 0xffffff, w: 0.16, prof: PROF.soft, n: 40, I: 0.9, life: dur + 0.4, fn: (rb) => { rb.b = bs.head; rb.a = bs.tail; rb.ero = bs.ero; } }));
    bolts.push(bolt(S, null, null, { path: (u, o) => pth(u, o), n: 20, pal: zap, w: 0.06, life: dur, grow: travel, jag: 0.35 }));
  });
  hold(C, coils, bolts);

  gs.w = r * 1.5; gs.start = coreF - 0.6;
  const tlen = C.dist - gs.start;
  boulders(S, C.at(gs.start), lod(G ? 30 : 22, 10), pal, { mode: 2, dir: C.dir, len: tlen, travel, r0: r, r1: 6, h: 9, s: 0.3 * M, life: travel + 1.1, light: C.at(C.dist * 0.6, 0, 1) });
  const streaks = K.screen(S, 'streak', travel + 0.3, { pal, dir: C.dir, op: 0.6, inner: 0.45 });
  hold(C, streaks);
  K.shock(S, C.home, 10, { pal, face: 'ground', life: 0.6 });
  dust(S, C.home, 12, { r: ra, sp: 8, s: 0.9, c: 0x4a3a40 });
  const from = C.o.position.clone();
    const run = during(C, 6, (k, dt, t) => {
    rs.fire = t; live.copy(src());
    bs.kick = Math.max(bs.kick * Math.exp(-6 * dt), 0);
  });
  const spray = S.emit(dur, 70, () => {
    const u = rand(0.05, Math.max(0.06, bs.head)), an = rand(0, TAU);
    const q = live.clone().lerp(end, u).addScaledVector(X, Math.cos(an) * r * 1.1).addScaledVector(Y, Math.sin(an) * r * 1.1);
    S.P.add(SH.spark, q, T.clone().multiplyScalar(rand(15, 30)).add(rdir(5)), { c: pal[2], c2: pal[1], s: rand(0.04, 0.09), life: rand(0.2, 0.4), str: 0.06, I: 2.2 });
    const g = C.at(lerp(gs.start, Math.max(gs.start, gs.head), rand()), rand(-1, 1) * r, 0.2);
    S.P.add(SH.spark, g, V(rand(-6, 6), rand(5, 12), rand(-3, 3)), { c: pal[2], c2: pal[0], s: rand(0.05, 0.1), life: rand(0.4, 0.8), g: 18, str: 0.04, I: 2.5 });
  });
  await C.tw(travel, (k, t) => {
    bs.head = t; bs.r = 1 + 0.6 * Math.exp(-t * 5);
    gs.head = lerp(gs.start, C.dist, t) + 0.5;
    cs.r = cr * (0.5 + 0.3 * ease.out(t)); cs.sq = 1 - t; cs.fl = 1 - 0.5 * t;
    C.o.position.copy(from).addScaledVector(C.dir, -0.9 * ease.out(t));
    S.shake(0.7); S.light(live.clone().lerp(end, t), pal[1], 200);
    const h = live.clone().lerp(end, t * 0.9); if (rand() < 0.8) sparks(S, h.setY(0.3), 6, 14, { pal, up: 8, s: 0.08, l: 1.3 });
  }, ease.lin);

  // ---- impact ----
  const p = C.target();
  const hit = K.smash(C, p, pal, { k: 1.2, pal2: acc, flash: 0.2 });
  const stopBeam = (d = 0.3) => {
    spray.t = 1e9; spray.fn = null; bolts.forEach((b) => b.kill());
    const r0 = cs.r;
    S.task(d, (k) => { bs.tail = ease.in(k) * 0.98; bs.ero = k; bs.r = 1 - 0.6 * k; rs.out = k; cs.r = r0 * (1 - k); sats.forEach((s) => { s.r = 0.45 * (1 - k); }); },
      () => { beams.forEach((b) => b.kill()); coils.forEach((c) => (c.dead = true)); rs.out = 1; });
  };
  if (!hit) {
    stopBeam(0.35);
    sparks(S, C.missed ? C.target() : end, 14, 10, { pal });
    const k0 = sky.k, d0 = gs.dark;
    await K.finish(C, 0.55, { tint: hue, tintK: 0.35, fn: (t) => { sky.k = k0 * (1 - t); gs.dark = d0 * (1 - t); gs.li *= 0.9; gs.heat = 1 - t * 0.5; } });
    drop(); run.fn = null;
    return;
  }

  sky.flash = 0.6; lightAt.copy(p);
  const hs = { r: r, ch: 1, fl: 1 };
  const heart = core(S, () => end, hs, pal, { order: 20, glow: 0.8, life: holdT + 0.2, tick: (s, k, t) => { s.r = r * 0.95 * (1 + 0.5 * Math.exp(-t * 8)) * (1 - seg(k, 0.9, 1)); } });
  hold(C, heart);
  blastDome(S, C.dh, 3.2 * C.kd * M, 0.7, pal, { clear: 0.75, grow: 0.3, hold: 0.02, shell: false });
  boulders(S, C.dh, lod(16, 8), pal, { mode: 1, r0: rd, r1: 9, h: 11, s: 0.35 * M, life: 1.3, light: p });
  during(C, 0.4, (k) => { gs.crater = 0.6 * ease.out(k); gs.lz = C.dist; gs.lr = 9; gs.li = 0.25; });
  const back = C.dir.clone().negate();
  const n = Math.floor(holdT / 0.2);
  for (let i = 0; i < n; i++) later(C, 0.08 + i * 0.2, () => {
    sparks(S, end, 22, 24, { pal: i % 2 ? acc : pal, dir: back, spread: 1.4, g: 8, l: 1.5, s: 0.08 });
    if (i % 2 === 0) { S.shake(1.1); K.punch(C, 3); D.c.wobble = 1; bs.kick = 1; sky.flash = 0.25; shardsOut(S, p, 14, 6 * C.kd * M, 0.4, i % 4 ? acc : pal, { w: 0.22 }); }
    else bolt(S, p, C.dh.clone().add(V(rand(-5, 3), 0.05, rand(-5, 5))), { pal: zap, w: 0.08, life: 0.2, jag: 0.8, branches: 2 });
    K.flash(D, pal[1], i % 2 ? 0.15 : 0.4);
  });
  const cut = 0.25;
  await K.sustain(C, cut, pal, { shake: 0.8, slide: 0.3, fn: (t) => { bs.r = 1 + bs.kick * 0.15; } });

  // reverse angle, low behind the target, looking back up the beam
  const DR = (4.6 + Math.min(rd, 2.2)) * (G ? 1.2 : 1);
  cine(C, { on: 'both', dur: holdT - cut, pad: 0.8, topD: 2, recoil: 1.5, pts: [C.dh.clone().addScaledVector(C.dir, 2.5).setY(1)],
    from: { ang: -0.55, pitch: 0.22, fov: 54, zoom: 1.1, roll: 0.12 }, to: { ang: -0.25, pitch: 0.36, fov: 50, zoom: 1.0, roll: 0.05 } });
  K.jolt(C, p, pal, 0.7); bs.kick = 1;
  K.shockWall(S, C.dh, 11 * M, 2.2 * M, { pal, life: 0.7 });
  await K.sustain(C, holdT - cut, pal, { shake: 0.8, slide: 0.4, push: 1.2, now: true, fn: (t) => {
    bs.r = 1 + bs.kick * 0.15 + 0.25 * ease.in(seg(t, 0.6, 1));
    end.copy(C.D.c.obj.position).setY(endY).addScaledVector(C.dir, 0.4);
  } });

  // ---- cataclysm ----
  stopBeam(0.25); K.flash(D);
  const H = Math.min(C.roof, 17 * M);
  const deep = Math.max(rd, K.reachOf(D, C.dir), K.reachOf(D, V(-1, 0, 0)));
  const heartP = C.dh.clone().addScaledVector(C.dir, 0.5), pr = (1.5 + Math.min(rd, 2) * 0.4) * M;
  cine(C, { on: 'D', crowd: true, dur: blastT + tail + 0.2, pad: 1.5, top: 0, margin: 0.95,
    pts: [C.dh.clone().setY(Math.min(H, 12) * 0.9), C.dh.clone().addScaledVector(C.dir, DR * 1.1), C.dh.clone().addScaledVector(C.dir, -DR * 1.1)],
    from: { ang: 1.05, pitch: 0.0, fov: 58, zoom: 1.15, roll: -0.1 }, to: { ang: 1.35, pitch: 0.08, fov: 58, zoom: 0.92, roll: 0 } });
  sound('sig-hyperbeam-end'); K.hitStop(0.1);
  S.post({ flash: 0.18, col: pal[1], shock: 1, ab: 0.7, blur: 0.6, at: p }); S.shake(2); K.punch(C, 10); sky.flash = 0.6;
  S.grassWave(C.dh, 24, 1.2);
  blastDome(S, C.dh, DR, 1.6, pal, { pal2: acc, clear: 0.6 + clamp((rd - 1.4) * 0.15, 0, 0.15), grow: 0.55, hold: 0.15 });
  skyPillar(S, heartP, pr, H, 1.7, pal, { behind: deep + pr + 1, order: 9 });
  const shroud = K.tower(S, K.COL.energy, heartP, pr * 1.5, H, 1.5, { pal: acc, r1: 3.5 * M, spin: 1.4, rise: 2.6, density: 0.55, ero: 0.2, order: 9.5 });
  during(C, 1.5, () => { if (!shroud.dead) shroud.pull = S.cam.position.distanceTo(heartP) + deep; });
  shardsOut(S, p, lod(18, 10), 13 * M, 0.6, pal, { w: 0.22 });
  boulders(S, C.dh, lod(G ? 36 : 28, 12), pal, { mode: 1, r0: rd + 0.5, r1: 13, h: 15, s: 0.5 * M, life: 1.6, light: p.clone().setY(3) });
  K.shock(S, C.dh, 18 * M, { pal, face: 'ground', life: 0.9 });
  K.shockWall(S, C.dh, 15 * M, 3 * M, { pal: acc, life: 0.9 });
  K.screen(S, 'focus', 0.45, { pal, at: p, op: 0.5, inner: 1.1 });
  glintLine(S, p, 16, { pal, life: 0.45, h: 0.08 });
  sparks(S, p, 90, 32, { pal, s: 0.09, l: 2, up: 6 });
  for (let i = 0; i < lod(5, 2); i++) { const an = (i / 5) * TAU; bolt(S, heartP.clone().setY(rand(4, 9)), C.dh.clone().add(V(Math.cos(an) * DR * 1.3, 0, Math.sin(an) * DR * 1.3)), { pal: i % 2 ? zap : zap2, w: 0.12, life: 0.4, delay: 0.1 + i * 0.07, jag: 1.2, branches: 2 }); }
  if (G) { // a crown of lesser pillars behind the blast and an electric aftershock
    for (let i = 0; i < 4; i++) {
      const an = lerp(3.5, 5.9, i / 3), q = C.dh.clone().addScaledVector(C.dir, Math.cos(an) * DR * 1.2).add(V(Math.sin(an) * DR * 0.8 - 1.5, 0, 0));
      S.after(0.1 + i * 0.07, () => { skyPillar(S, q, 0.55, H * 0.75, 1.3, VOLT); K.shock(S, q, 4, { pal: VOLT, face: 'ground', life: 0.5 }); });
    }
    S.after(0.3, () => { K.shockWall(S, C.dh, 18, 3.5, { pal: VOLT, life: 0.8 }); K.shock(S, p, 12, { pal: VOLT, life: 0.6 }); });
  }
  S.after(0.5, () => {
    embers(S, p.clone().setY(2), 50, 10, { r: 3, l: 1.4, s: 1.6 });
    smoke(S, C.dh.clone().setY(1.5), 8, { s: 1.6, r: 3, over: 0.6, c: 0x3a3038 });
    dust(S, C.dh, 14, { r: DR * 0.7, sp: 7, s: 1.3, life: 1.3, c: 0x5a4a50, a: 0.45 });
  });
    const d0 = C.D.c.obj.position.clone(), toss = G ? 3.4 : 2.6, air = blastT + tail;
  const arc = (t) => Math.sin(Math.PI * Math.min(1, t / air)) ** 0.8 * toss;
  await C.tw(blastT, (k, t) => {
    gs.crater = 0.6 + 0.4 * k; S.shake(1.1 - t * 0.4); S.light(p, pal[1], 220);
    C.D.c.obj.position.copy(d0).setY(arc(t * blastT));
  }, ease.out);
  later(C, tail * 0.95, () => { dust(S, C.dh, 10, { r: rd, sp: 5 }); S.shake(0.5); });
  await K.finish(C, tail, { tint: hue, tintK: 0.35, fn: (t) => {
    C.D.c.obj.position.y = Math.max(0, arc(blastT + t * tail));
    const k = seg(t, 0.4, 1); sky.k = 1 - k; gs.dark = 0.86 * (1 - k); gs.li = 0.25 * (1 - t);
    if (t < 0.3) { S.setDim(1, 6); S.shake(0.6); } else S.setDim(0, 4);
  } });
  drop(); run.fn = null; run.t = 1e9;
}
