// Fire Blast: an inferno is gathered into a miniature sun, hurled, and bursts into a towering 大 of
// flame that then tears loose as a firestorm.
import { sparks, gather, embers, smoke, scorch, glowAt, burn, flames as puffs } from '../../../kit.js';
import { glow } from '../../mind/cards.js';
import * as K from '../common.js';
import { DAI, daiAt, glyph, glyphEcho, sun, flames, comet, fireFunnel, fireSweep, warmFireblast } from '../fireblast-fx.js';

const { V, lerp, clamp, TAU, seg, ease, rand, SH, lod, rich, cine, sound, hold, later, during } = K;

const BLAZE = [0xc8140c, 0xff5a0a, 0xffb21c, 0xfff3c0];
const DEEP = [0x8a0c10, 0xe83a0c, 0xff8a14, 0xffd870];
const SKY = [0x0c0306, 0x360a0a, 0xe8401a, 0xffb060];
const AZURE = [0x1a1aa8, 0x1e6cff, 0x40c8ff, 0xe8fbff];
const ROYAL = [0xb00c3a, 0xff3a1c, 0xffa020, 0xfff6d8];
const SKY2 = [0x0a0618, 0x3a0c30, 0x3a80ff, 0xffb070];

export const warm = warmFireblast;

K.defineSound('sig-fireblast-charge', (v) => {
  v.noise(1.3, { lp: 250, fto: 1800, vol: 0.8, att: 0.5, hold: 0.9, am: 11 });
  v.noise(1.2, { bp: 500, fto: 2500, q: 1, vol: 0.35, att: 0.9 });
  v.tone(50, 1.2, { type: 'sawtooth', to: 110, vol: 0.2, att: 0.6, lp: 400, am: 8 });
  v.tone(110, 1.1, { type: 'triangle', to: 440, vol: 0.12, att: 0.9 });
  for (let i = 0; i < 18; i++) v.noise(0.03, { hp: 2500 + Math.random() * 3000, vol: 0.25, at: Math.random() * 1.1 });
});
K.defineSound('sig-fireblast-fire', (v) => {
  v.boom(0.6, 0, 0.6);
  v.noise(0.6, { bp: 300, fto: 3000, q: 0.9, vol: 0.9, att: 0.08, hold: 0.3 });
  v.tone(300, 0.45, { type: 'sawtooth', to: 70, vol: 0.18, lp: 1200, drive: true });
});
K.defineSound('sig-fireblast-burst', (v) => {
  v.boom(1.1, 0, 1.6);
  v.noise(1.4, { lp: 2400, fto: 500, vol: 0.8, att: 0.02, hold: 0.8, am: 14 });
  v.tone(65, 1.2, { type: 'sawtooth', to: 55, vol: 0.25, hold: 0.7, lp: 500, drive: true });
  v.tone(98, 1.0, { type: 'sawtooth', to: 98, vol: 0.1, hold: 0.5, lp: 900, detune: 10 });
  for (let i = 0; i < 5; i++) v.noise(0.25, { bp: 700 + i * 250, fto: 2500, vol: 0.3, at: 0.05 + i * 0.05 });
});
K.defineSound('sig-fireblast-storm', (v) => {
  v.boom(0.9, 0, 1.5);
  v.noise(1.6, { bp: 400, fto: 1600, sweep: 0.6, q: 0.8, vol: 0.9, att: 0.1, hold: 0.7, am: 7 });
  v.noise(1.6, { lp: 600, fto: 150, vol: 0.8, att: 0.05, hold: 0.6, am: 5 });
  v.tone(70, 1.3, { type: 'sawtooth', to: 140, vol: 0.18, att: 0.1, hold: 0.5, lp: 600, am: 9, drive: true });
  for (let i = 0; i < 16; i++) v.noise(0.04, { hp: 2000 + Math.random() * 3000, vol: 0.25, at: 0.2 + Math.random() * 1.2 });
});

export default async function fireblast(C) {
  const S = C.S, A = C.A, D = C.D, G = C.G, M = C.M;
  const pal = G ? ROYAL : BLAZE, acc = G ? AZURE : DEEP, hue = G ? 0xffd8e0 : 0xffd0b0;
  const ch = 1.0, br = 0.18, fly = 0.38, burnT = G ? 1.15 : 1.05, stormT = 0.4, tail = 0.72, total = ch + br + fly + burnT + stormT + tail;
  const ra = K.radOf(A), rd = K.radOf(D), topA = K.topOf(A), topD = K.topOf(D);
  const sr = (0.55 + 0.45 * C.ka) * M;

  // ---- windup: an inferno gathers into a sun ----
  K.darken(C, 0.85, 0.6);
  const sky = K.sky(C, total + 0.3, G ? SKY2 : SKY, { style: 'heat', spin: 2, src: V(-1, 0.2, 0), alpha: 0.93, glow: 0.8, floor: 0.5 });
  const ahead = Math.min(C.dist * 0.38, clamp(K.reachOf(A, C.dir), 0.5, 2) + sr + 0.5);
  const home = C.at(ahead, 0, Math.max(sr + 1.0, Math.min(topA * 0.85 + 0.5, 3.6) + (G ? 0.8 : 0)));
  const st = { at: home.clone(), r: 0, heat: 0 };
  const drop = hold(C, sun(S, st, pal, { pal2: G ? AZURE : pal }));
  cine(C, { on: 'A', dur: ch + br, pad: 1.2, top: 0.8, e: ease.io, pts: [home.clone().add(V(0, sr * 2.2, 0)), home.clone().addScaledVector(C.dir, sr * 2)],
    from: { ang: 1.6, pitch: 0.3, fov: 48, zoom: 0.85, roll: 0.07 }, to: { ang: 1.0, pitch: -0.08, fov: 44, zoom: 1.05, roll: -0.08 } });
  sound('sig-fireblast-charge');

  const ringR = ra + 1.6 * M, fh = 2.2 + topA * 0.6;
  const local = home.clone().sub(C.home);
  const inferno = (n, p2, o) => flames(S, 0, n, C.home, { pal: p2, r: ringR, h: fh, s: 1.5 * M, life: ch + 0.15, arc: Math.PI, width: 4.6, ...o, fn: (f, k) => {
    f.B.y = ease.out(seg(f.t, 0, 0.35)); f.B.z = ease.io(seg(f.t, 0.25, ch * 0.7)); f.C.set(local.x, local.y, local.z, f.C.w); f.ero = seg(k, 0.6, 0.9);
  } });
  inferno(lod(G ? 48 : 38, 20), pal, {});
  if (rich() || G) inferno(lod(24, 12), acc, { r: ringR * 1.35, h: fh * 0.8, order: 12 });
  // a low skirt of fire on the near side
  inferno(lod(16, 8), pal, { arc: 0, width: 1.8, h: 1.1, r: ringR * 1.1 });
  scorch(S, C.home, ringR + 1.5, 3, { pal, grow: 0.4 });
    glowAt(S, C.home, 9, { pal, ground: true, life: ch + 0.6, glow: 0.7 });
  gather(S, home, 50 * M, 5, { pal, over: ch * 0.8, s: 0.07, life: 0.35 });
  S.emit(ch, 60, () => { const an = rand(0, TAU); embers(S, V(C.home.x + Math.cos(an) * ringR, rand(0.2, 2), C.home.z + Math.sin(an) * ringR), 1.5, 3, { s: 1.5 }); });
  // five streams foreshadow the blast
  const rt0 = K.camRight(S), up0 = K.camUp(S);
  for (let i = 0; i < 5; i++) {
    const [x, y] = daiAt(i, 1), a = home.clone().addScaledVector(rt0, x * 5 * M).addScaledVector(up0, y * 4 * M); a.y = Math.max(0.3, a.y);
    const c = a.clone().lerp(home, 0.5).addScaledVector(rt0, -y * 2.5).addScaledVector(up0, x * 2.5);
    later(C, 0.3 + i * 0.07, () => S.tube('fire', { lo: true, a, b: home, c1: c, pal: G ? AZURE : pal, life: 0.5, r0: 0.12, r1: 0.4 * M, taper: 0.6, cap: 0.15, wob: [0.1, 1.5, 12, 0.5], flow: [1, 0.3, 0, -2.5], mask: [0, 0.6, 0, 0], ext: [0, -0.3, 0, 0],
      fn: (f, k) => { const h = ease.in(k) * 1.6 + k * 0.2; f.win(clamp(h - 0.8, 0, 1), clamp(h, 0, 1)); } }));
  }
  // Surge: lesser suns circle the main one.
  const moons = G ? [0, 1, 2].map((i) => { const m = { at: home.clone(), r: 0, heat: 0.3, i }; hold(C, sun(S, m, AZURE)); return m; }) : [];
  const orbit = (spread) => moons.forEach((m) => { const an = S.time * 7 + (m.i / 3) * TAU; m.at.copy(st.at).add(V(Math.cos(an) * spread, Math.sin(an) * spread, Math.sin(an * 0.5) * 0.4)); });

  await K.windup(C, ch, pal, { shake: 0.3, glow: 0.2, gather: 0, lift: G ? 0.6 : 0, fn: (e, t) => {
    st.r = sr * ease.out(seg(t, 0.1, 0.95)) + 0.08 * seg(t, 0.05, 0.2); st.heat = t * 0.5;
    moons.forEach((m) => { m.r = sr * 0.35 * K.pop(seg(t, 0.4 + m.i * 0.1, 0.7 + m.i * 0.1)); }); orbit(sr * 2.1);
    K.tint(C, hue, 0.35 * t); S.light(home, pal[1], 180 * t);
  } });
  during(C, br, (k) => { st.r = sr * (1.08 - 0.35 * ease.in(k)); st.heat = 0.5 + k; orbit(sr * (2.1 - 0.6 * k)); });
  await K.brace(C, home, pal, br, 2.5 * M);

  // ---- release ----
  C.play('shoot', 0.9); C.lunge(1.3); sound('sig-fireblast-fire');
  const GR = clamp(Math.max(topD, rd * 1.8) + 2.2, 4, 5.2) * (G ? 1.1 : 1);
  const gc = C.dh.clone().setY(Math.min(GR * 0.95 + 0.1, C.roof - GR));
  const heart = gc.clone().add(V(0, DAI.o[1] * GR, 0));
  const dst = C.missed ? K.aimAt(C).setY(heart.y) : C.immune ? C.front(0.8) : heart.clone().lerp(C.target(), 0.5);
  cine(C, { on: 'both', dur: fly + 0.1, pad: 0.8, topA: 1, topD: 1.5, pts: [home.clone().setY(home.y + 1.5)], from: { ang: 0.6, pitch: 0.12, fov: 52, zoom: 1.05, roll: -0.1 }, to: { ang: 0.3, pitch: 0.06, fov: 50, zoom: 1.15, lead: 1.2, roll: -0.04 } });
  K.release(C, home, pal, 1); sky.C.x = 0.35;
  const dir = dst.clone().sub(home).normalize();
  const trail = comet(S, st, dir, 8 * M, fly + 0.05, G ? AZURE : pal);
  hold(C, trail);
  K.screen(S, 'streak', fly + 0.15, { pal, dir: C.dir, op: 0.4, inner: 0.6 });
  S.emit(fly, 120, () => embers(S, st.at, 1.5, 4, { r: sr, l: 0.7, s: 1.6 }));
    const a0 = C.o.position.clone();
  await C.tw(fly, (k, t) => {
    st.at.lerpVectors(home, dst, k); st.at.y += Math.sin(Math.PI * k) * 0.6; st.r = sr * (0.8 + 0.2 * t);
    orbit(sr * 1.6);
    C.o.position.copy(a0).addScaledVector(C.dir, -0.7 * ease.out(t));
    S.light(st.at, pal[1], 180);
  }, (t) => t * 0.5 + t * t * 0.5);
  drop(); trail.kill();

  // ---- impact: the glyph ----
  const p = C.target();
  if (!C.missed && !C.immune && !C.failed) {
    // frame the glyph edge to edge
    const view = C.dir.clone().multiplyScalar(-Math.cos(0.85)).add(V(Math.sin(0.85), 0, 0)), across = V(view.z, 0, -view.x).normalize();
    const w = GR * (G ? 1.25 : 1.1);
    cine(C, { on: 'D', dur: burnT + 0.1, pad: 0, top: 0, margin: 1, e: ease.out,
      pts: [gc.clone().setY(gc.y + w * 1.12), gc.clone().setY(0), gc.clone().addScaledVector(across, w), gc.clone().addScaledVector(across, -w)],
      lift: GR * 0.05, from: { ang: 0.7, pitch: 0.03, fov: 46, zoom: 1.05, roll: 0.06 }, to: { ang: 0.95, pitch: 0.06, fov: 46, zoom: 0.98, roll: 0 } });
  }
  const hit = K.smash(C, p, pal, { k: 1.1, sound: 'sig-fireblast-burst', pal2: acc, burst: false, flash: 0.15, lines: false, impact: 0.3, ground: false });
  if (!hit) {
    const q = C.missed ? dst : C.front(0.8);
    puffs(S, q, 10, 5, { s: 0.6 }); smoke(S, q, 4, { s: 0.8 }); embers(S, q, 16, 6);
    sky.t = Math.max(sky.t, sky.life - 0.5);
    return K.finish(C, 0.5, { tint: hue, tintK: 0.35 });
  }
  sky.C.x = 0.5;
  // The glyph stands on the target but is drawn behind its body, so both read.
  const back = () => K.camBack(S).negate().setY(0).normalize();
  const gs = { at: gc.clone(), s: 0.6, g: 0.05, pulse: 1, ero: 0 };
  const deep = Math.max(rd, K.reachOf(D, back()), K.reachOf(D, C.dir)) + 1;
  const life = burnT + 0.45;
  const tick = (s, t) => {
    s.g = K.outExpo(seg(t, 0, 0.3)); s.s = lerp(0.55, 1, ease.back(seg(t, 0, 0.28))) * (1 + 0.04 * seg(t, 0.3, burnT)) + 0.25 * ease.out(seg(t, burnT, life));
    s.pulse = Math.max(Math.exp(-t * 5), s.kick || 0); s.ero = seg(t, burnT - 0.02, life);
  };
  const main = glyph(S, GR, gs, pal, { life, tick, weight: 1.2, reach: 0.28, behind: deep });
  hold(C, main);
  const at = (i, t) => { const [x, y] = daiAt(i, t); return K.scr(S, gs.at, x * GR * gs.s, y * GR * gs.s); };
  if (G) { // a greater azure glyph blazes behind the first
    const g2 = { at: gc.clone(), s: 0.5, g: 0.05, pulse: 1, ero: 0 };
    hold(C, glyph(S, GR * 1.22, g2, AZURE, { life, order: 11, weight: 1.9, reach: 0.3, glow: 1, behind: deep + 0.5, tick: (s, t) => {
      s.at.y = gc.y + GR * 0.05;
      s.g = K.outExpo(seg(t, 0.12, 0.5)); s.s = lerp(0.6, 1, ease.back(seg(t, 0.12, 0.45))); s.pulse = Math.exp(-Math.max(0, t - 0.12) * 4); s.ero = seg(t, burnT - 0.1, life - 0.05);
    } }));
  }
  const licks = flames(S, 2, lod(G ? 30 : 24, 12), gs.at, { pal: G ? AZURE : pal, r: GR, s: GR * 0.4, life, order: 11.5, fn: (f) => {
    f.mesh.quaternion.copy(S.cam.quaternion); f.C.x = deep + 0.3;
    f.A.y = GR * gs.s; f.B.y = gs.g; f.ero = gs.ero;
  } });
  hold(C, licks);
  glow(S, () => gs.at, GR * 1.8, life, { pal, glow: 0.35, out: 0.7 });
  glow(S, C.dh, GR * 2.4, life + 1, { pal, face: 'ground', glow: 0.6, out: 0.6 });
  K.shock(S, C.dh, 10 * M, { pal, face: 'ground', life: 0.6 });
  K.rupture(S, C.dh, GR * 1.3, { pal: DEEP, hold: burnT + 0.6, life: 4, glow: 0.6 });
  K.screen(S, 'edge', burnT + stormT + 0.4, { pal: [0x1a0404, pal[0], pal[1], pal[2]], op: 0.7, inner: 0.75 });
  embers(S, p, 60, 14, { r: 1.5, s: 1.6 });
  for (let i = 0; i < 5; i++) later(C, 0.12 + i * 0.03, () => { const q = at(i, 1); sparks(S, q, 14, 16, { pal, s: 0.08, l: 1.5 }); embers(S, q, 10, 8, { s: 1.5 }); });
  S.emit(burnT, 70, () => embers(S, at(Math.floor(rand(0, 5)), rand(0.2, 1)), 1.5, 4, { r: 0.4, s: 1.6 }));

  // beats: each arm flares in turn
  const beats = G ? 4 : 3;
  for (let i = 0; i < beats; i++) later(C, 0.3 + i * ((burnT - 0.35) / beats), () => {
    gs.kick = 0.8; S.shake(1); K.punch(C, 3); D.c.wobble = 1; sky.C.x = 0.2;
    if (i === 0 || (G && i === 2)) glyphEcho(S, gs.at.clone(), GR, i ? AZURE : pal, { weight: 1.2, behind: deep });
    for (let j = 0; j < 5; j++) sparks(S, at(j, 1), 6, 14, { pal: G && i % 2 ? AZURE : pal, s: 0.07, l: 1.3 });
    sound('sig-thud');
  });
  if (G) for (let i = 0; i < 4; i++) later(C, 0.3 + i * 0.1, () => { // azure pyres flank the glyph
    const b = back(), rgt = K.camRight(S).setY(0).normalize(), sd = i % 2 ? 1 : -1, far = i >> 1;
    const q = C.dh.clone().addScaledVector(rgt, sd * GR * (1.25 + far * 0.45)).addScaledVector(b, 2 + far * 3).setY(0);
    fireFunnel(S, q, 0.8, 1.6, Math.min(C.roof, 9 - far * 2), burnT + 0.3, AZURE, { density: 0.7, order: 10 });
  });
  await C.tw(burnT, (k, t) => {
    gs.kick = (gs.kick || 0) * 0.88;
    S.shake(0.35); D.c.wobble = Math.max(D.c.wobble || 0, 0.6); S.light(p, pal[1], 200);
    K.flash(D, pal[1], 0.12 + gs.kick * 0.3); C.lunge(1 - t);
  }, ease.lin);

  // ---- firestorm ----
  K.flash(D);
  const H = Math.min(C.roof, 14 * M), fr = clamp(rd, 1, 2) + 1.0;
  const centre = C.dh.clone();
  cine(C, { on: 'D', crowd: true, dur: stormT + tail + 0.2, pad: 1.5, margin: 0.95,
    pts: [C.dh.clone().setY(H * 0.85), C.dh.clone().addScaledVector(C.dir, fr * 2.6), C.dh.clone().addScaledVector(C.dir, -fr * 2.6)],
    from: { ang: 1.5, pitch: 0.0, fov: 56, zoom: 1.0, roll: -0.1 }, to: { ang: 1.25, pitch: 0.1, fov: 56, zoom: 0.9, roll: 0.03 } });
  sound('sig-fireblast-storm'); K.hitStop(0.08);
  S.post({ flash: 0.15, col: pal[1], shock: 0.8, ab: 0.5, blur: 0.4, at: p }); S.shake(1.8); K.punch(C, 10); sky.C.x = 0.6;
  S.grassWave(C.dh, 22, 1.2);
  const sl = stormT + tail + 0.5;
  const under = deep + fr * 2;
  if (rich() || G) fireFunnel(S, centre, fr * 1.3, fr * 3.4, H, sl * 0.95, G ? AZURE : DEEP, { half: 'far', order: 10, density: 0.5, spin: 1.2, behind: under });
  fireFunnel(S, centre, fr * 1.0, fr * 3.0, H, sl, acc, { half: 'near', order: 10.5, density: 0.9, spin: 1.4, fade: 0.55, behind: under });
  fireFunnel(S, centre, fr * 0.7, fr * 2.3, H * 0.95, sl, pal, { half: 'near', order: 11, density: 0.8, spin: 1.9, fade: 0.55, behind: under });
  // great sweeps of flame wind up around the target
  const nS = lod(G ? 4 : 3, 2);
  for (let i = 0; i < nS; i++) fireSweep(S, centre, fr * 1.5, fr * 3.4, H * (0.6 + 0.12 * (i % 3)), sl * 0.9, G && i % 2 ? AZURE : pal, { phase: (i / nS) * TAU, turns: 0.75, w: 3.4 * M, delay: i * 0.05, spin: 1.6 });
  const camA = Math.atan2(-back().z, -back().x);
  flames(S, 1, lod(G ? 44 : 36, 18), C.dh, { pal: G ? AZURE : pal, r: fr * 2.6, h: 3.2 * M, s: 1.6, spin: 0.8, arc: camA + Math.PI, width: 4.4, life: sl, order: 12,
    fn: (f, k) => { f.B.y = ease.out(seg(f.t, 0, 0.6)); f.ero = seg(k, 0.5, 1); } });
  K.shockWall(S, C.dh, 13 * M, 2.2 * M, { pal, life: 0.7 });
  K.shock(S, C.dh, 16 * M, { pal: G ? AZURE : pal, face: 'ground', life: 0.8 });
  for (let i = 0; i < 5; i++) { const q = at(i, 0.8); sparks(S, q, 16, 20, { pal, s: 0.08, l: 1.8, up: 5 }); }
  embers(S, p.clone().setY(2), 90, 16, { r: 3, l: 1.5, s: 1.8 });
  S.emit(sl * 0.7, 80, () => { const an = rand(0, TAU), d = rand(1, 6); S.P.add(SH.spark, V(C.dh.x + Math.cos(an) * d, rand(0.5, H * 0.7), C.dh.z + Math.sin(an) * d), V(-Math.sin(an) * 10, rand(4, 10), Math.cos(an) * 10), { c: G && rand() < 0.5 ? AZURE[2] : 0xffc040, c2: pal[1], s: rand(0.05, 0.1), life: rand(0.5, 1), drag: 1, str: 0.04, I: 2.5 }); });
  scorch(S, C.dh, GR * 1.2, 4.5, { pal });
  burn(S, C.dh, rd + 2.5, 2.4, lod(7, 3));
  S.after(0.7, () => smoke(S, C.dh.clone().setY(3), 8, { s: 1.8, r: 3, over: 0.6, c: 0x2e2428 }));

  const toss = G ? 3 : 2.2, air = stormT + tail, arc = (t) => Math.max(0, Math.sin(Math.PI * Math.min(1, t / air))) * toss;
  const d0 = D.c.obj.position.clone();
  await C.tw(stormT, (k, t) => { S.shake(1); D.c.obj.position.copy(d0).setY(arc(t * stormT)); D.c.wobble = 1; }, ease.lin);
  await K.finish(C, tail, { tint: hue, tintK: 0.35, fn: (t) => { D.c.obj.position.y = arc(stormT + t * tail); } });
}
