// Blizzard: night falls under the aurora and a colossal snowflake sigil opens. A cyclone of snow and
// ice lances swallows the field, entombs the target in a glacier, holds one frozen breath, then shatters.
import { glints, sparks, glowAt } from '../../../kit.js';
import { R, PROF, ribbon, line, helix, bez3 } from '../../mind/ribbons.js';
import { glow, glintLine, rays } from '../../mind/cards.js';
import { IG, AURORA, aurPal, crystals, aim } from '../../later/frost/core.js';
import { SP, sp } from '../../later/frost/sprites.js';
import { rime, rimeTrail, iceBurst } from '../../later/frost/cards.js';
import { flakes, chips, fog, debris, spikes, crown } from '../../later/frost/common.js';
import { depthBehind } from '../mats.js';
import { polarSky, sigil, cyclone, snowfall, glacier, frostLens, warmBlizzard } from '../blizzard-fx.js';
import * as K from '../common.js';

const { V, UP, lerp, clamp, TAU, seg, rdir, ease, rand, cnt, lod, rich, cine, sound, hold, later, during, pop } = K;
const ICE = [0x0c2a8c, 0x1c78e8, 0x7cd8ff, 0xf0fcff];
const SNOW = [0x2448b0, 0x5aa8f0, 0xb4e4ff, 0xf4fcff];
const GALE = [0x16308c, 0x3a80e8, 0x9cd4ff, 0xf0faff];
const NIGHT = [0x030820, 0x123c78, 0x20f0a0, 0x5060ff];
const ICE_G = [0x1c1478, 0x4a50f0, 0x60f0e0, 0xf4fffc];
const NIGHT_G = [0x0a0424, 0x3a1c80, 0x30ffb0, 0xff50c0];
const COLD = 0xbcd8ff;
const COLS = [0x8cd8ff, 0xc8f2ff, 0x5cb8f8];

export function warm(S) {
  warmBlizzard(S);
  sp(S, 0, V()); crystals(S, IG.shard(), 1); crystals(S, IG.chunk(), 1); IG.spike(); IG.cluster();
  rime(S, V(), 1, 0.1);
}

// ---------- sound ----------
const chime = (v, f, at, vol = 0.06, dur = 0.7) => { v.tone(f, dur, { vol, at }); v.tone(f * 2.76, dur * 0.5, { vol: vol * 0.4, at }); };
K.defineSound('sig-blizzard-charge', (v) => {
  v.noise(1.25, { bp: 300, fto: 1400, q: 3, vol: 0.5, att: 0.8, hold: 1.0 });
  v.tone(420, 1.2, { to: 760, vol: 0.05, att: 0.7, am: 6 });
  v.tone(65, 1.2, { type: 'sawtooth', to: 110, vol: 0.12, att: 0.8, lp: 400 });
  [1320, 1568, 1976, 2349, 2637, 3136].forEach((f, i) => chime(v, f, 0.1 + i * 0.13, 0.05));
});
K.defineSound('sig-blizzard-gale', (v) => {
  v.boom(0.5, 0, 0.6);
  v.noise(1.15, { bp: 500, fto: 1600, q: 1.2, vol: 0.7, att: 0.08, hold: 0.95 });
  v.noise(1.1, { bp: 1800, fto: 900, q: 6, vol: 0.5, att: 0.15, hold: 0.9, am: 9 });
  v.noise(1.1, { hp: 5000, vol: 0.14, att: 0.1, hold: 0.9 });
  v.tone(620, 1.1, { to: 980, vol: 0.06, att: 0.2, hold: 0.9, am: 7 });
  v.tone(930, 1.0, { to: 700, vol: 0.04, att: 0.3, hold: 0.8, am: 5 });
  v.tone(55, 1.1, { type: 'sawtooth', vol: 0.2, hold: 0.9, lp: 260, drive: true });
});
K.defineSound('sig-blizzard-freeze', (v) => {
  v.boom(0.7, 0, 0.45);
  for (let i = 0; i < 14; i++) v.noise(0.04, { bp: 2500 + Math.random() * 4000, q: 4, vol: 0.35, at: i * 0.018 });
  v.tone(180, 0.3, { type: 'square', to: 900, vol: 0.06, lp: 2000 });
  chime(v, 2093, 0.32, 0.07, 1.1); chime(v, 3136, 0.36, 0.04, 0.9);
});
K.defineSound('sig-blizzard-crack', (v) => {
  for (let i = 0; i < 6; i++) { v.noise(0.05, { bp: 1800 + Math.random() * 3500, q: 3, vol: 0.5, at: i * 0.04 }); v.tone(900 + i * 200, 0.05, { type: 'square', to: 300, vol: 0.05, at: i * 0.04 }); }
});
K.defineSound('sig-blizzard-shatter', (v) => {
  v.boom(1, 0, 1.4);
  v.noise(1.2, { hp: 3000, fto: 1500, vol: 0.5, hold: 0.1 });
  for (let i = 0; i < 22; i++) v.tone(1800 + Math.random() * 4500, 0.15 + Math.random() * 0.4, { type: i % 3 ? 'sine' : 'triangle', vol: 0.05, at: Math.random() ** 1.5 * 0.8 });
  for (let i = 0; i < 8; i++) v.noise(0.06, { bp: 3000 + Math.random() * 3000, q: 2, vol: 0.3, at: 0.05 + i * 0.07 });
});

const _v = V(), _w = V();

export default async function blizzard(C) {
  const S = C.S, A = C.A, D = C.D, G = C.G, M = C.M, pal = G ? ICE_G : ICE, cols = G ? AURORA : COLS;
  const ch = 0.95, br = 0.16, blow = 0.3, rage = G ? 0.9 : 0.78, still = 0.65, tail = 0.9;
  const ra = K.radOf(A), rd = K.radOf(D), topA = K.topOf(A), topD = K.topOf(D), lift = G ? 0.9 : 0.5;
  const doomed = !(C.missed || C.immune || C.failed);
  const pull = () => depthBehind(C, 6);

  // ---- windup: night falls and the sigil opens ----
  K.darken(C, 0.85, 0.6);
  const sr = clamp(K.sizeOf(A) * 1.25 + 1.4, 3.2, 5.6) * (G ? 1.15 : 1);
  const sc = C.home.clone().setY(Math.max(sr * 0.85, topA * 0.8 + lift));
  const shot = cine(C, { on: 'A', dur: ch + br, pad: 0.6, pts: [sc.clone().setY(sc.y + sr * 0.8)], e: ease.io,
    from: { ang: 1.35, pitch: 0.22, fov: 48, zoom: 1.0, roll: -0.06 }, to: { ang: 0.8, pitch: -0.1, fov: 46, zoom: 1.1, roll: 0.08 } });
  const sky = polarSky(C, G ? NIGHT_G : NIGHT, G);
  const lens = frostLens(S, { pal: ICE });
  const snow = snowfall(S, C.at(C.dist / 2), C.dir, { pal: SNOW, r: 11, h: 10, n: G ? 900 : 700 });
  const back = V().subVectors(shot.pos, shot.look).setY(0).normalize();
  const sig = sigil(S, sc.clone().addScaledVector(back, -(ra + 1.2)), sr, { pal, surge: G, pull });
  const gsig = sigil(S, C.home, (ra + 2.6) * M, { pal, surge: G, face: 'ground', order: 3, glow: 0.7 });
  hold(C, sky, lens, snow, sig, gsig);
  sound('sig-blizzard-charge');
  rime(S, C.home, (ra + 3.5) * M, 3.6, { pal, grow: 0.8, op: 0.8 });
  spikes(S, crown(S, C.home, ra + 1.2 + topA * 0.2, lod(G ? 10 : 7, 4), (0.6 + topA * 0.55) * M, { over: 0.5, d: 0.15, clear: 1, lean: 0.7 }), ch + br + 0.5, { pal, geo: IG.cluster() });
  fog(S, C.home.clone().setY(0.3), 8, { r: ra + 1, s: 1.3, sp: 2.5, a: 0.35, over: 0.6, c: 0xa8d0ff });

  // lances crystallize around the sigil's rim
  const nl = lod(G ? 18 : 12, 6);
  const lances = Array.from({ length: nl }, (_, i) => ({ a: (i / nl) * TAU, y: (i * 0.618) % 1, r: rand(0.8, 1.25), s: rand(0.8, 1.25), d: (i / nl) * 0.5, from: V(), ph: rand(0, 6) }));
  const L = { mode: 0, t: 0, c: C.dh.clone(), r: 3, h: 6, spin: 0, plunge: 0 };
  const len = 2.4 * M, lenA = Math.min(len, sr * 0.45);
  const lanceFx = crystals(S, IG.shard(), nl, { pal, life: 8, glow: 0.9, fn: (items, f, k, dt) => {
    L.t += dt; if (L.mode === 1) L.spin += dt * 8;
    const rt = K.camRight(S, _v), up = K.camUp(S, _w);
    for (let i = 0; i < nl; i++) {
      const it = items[i], l = lances[i];
      let s = len * l.s;
      if (L.mode === 0) {
        const an = l.a + sig.st.ang * 0.6, g = pop((L.t - 0.25 - l.d) / 0.25);
        const dir = V().addScaledVector(rt, Math.cos(an)).addScaledVector(up, Math.sin(an));
        it.pos.copy(sig.st.at).addScaledVector(dir, sr * (0.95 + 0.08 * Math.sin(L.t * 5 + l.ph)) * sig.st.s).addScaledVector(back, 0.6);
        aim(dir.clone().lerp(C.dir, 0.35).normalize(), l.ph, it.quat); s = lenA * l.s * g; l.from.copy(it.pos);
        it.flash = 0.6 * (1 - seg(L.t - 0.25 - l.d, 0, 0.25));
      } else {
        const an = l.a + L.spin, u = ease.io(seg(L.t, l.d * 0.3, blow + l.d * 0.3));
        const rr = L.r * l.r * (0.7 + l.y * 0.7) * (1 - L.plunge * 0.85), y = lerp(0.8 + l.y * L.h * 0.75, D.cy + l.y, L.plunge);
        const o = V(L.c.x + Math.cos(an) * rr, y, L.c.z + Math.sin(an) * rr);
        const tan = V(-Math.sin(an), 0.25, Math.cos(an)).lerp(V(-Math.cos(an), -0.4, -Math.sin(an)), L.plunge).normalize();
        it.pos.lerpVectors(l.from, o, u); it.pos.y += Math.sin(Math.PI * u) * 1.5;
        aim(u < 1 ? V().subVectors(o, l.from).normalize().lerp(tan, u).normalize() : tan, l.ph + L.t * 6, it.quat);
        s = lerp(lenA, len, u) * l.s; it.flash = 0; it.on = L.plunge < 0.98; s *= 1 - seg(L.plunge, 0.7, 1) * 0.6;
      }
      it.scale.set(s * 0.55, Math.max(0, s), s * 0.55);
    }
  } });
  hold(C, lanceFx);

  if (G) for (let i = 0; i < 4; i++) { // aurora ribbons coil around the attacker
    const a = C.home.clone(), b = C.home.clone().setY(topA + 3);
    ribbon(S, helix(line(a, b), a, b, ra + 1.8, ra + 0.6, 1.2, i * 1.57, 7), { st: R.silk, pal: aurPal(i * 1.3 | 0), w: 0.28, life: ch + br, win: 0.8, prof: PROF.leaf, n: 48, I: 1 });
  }
  await K.windup(C, ch, pal, { lift, back: 0.3, shake: 0.2, gather: 40, fn: (e, t) => {
    sig.st.grow = ease.out(seg(t, 0, 0.75)); sig.st.s = 0.6 + 0.4 * ease.out(t); sig.st.spin = 0.6 + t * 1.2;
    gsig.st.grow = ease.out(seg(t, 0.1, 0.8));
    lens.st.amt = 0.45 * t; snow.st.op = t; snow.st.speed = 1 + 3 * t; snow.st.stretch = 0.2 + 0.5 * t;
    sky.st.wind = 1 + 2 * t; K.tint(C, COLD, 0.45 * t);
  } });
  during(C, br, (k) => { sig.st.spin = 1.8 * (1 - k); sig.st.s = 1 - 0.08 * ease.in(k); sig.st.flash = 0.4 * k; });
  await K.brace(C, K.mouthOf(C), SNOW, br, 3 * M);

  // ---- release: the gale crosses the field ----
  const H = Math.min(C.roof - 0.5, Math.max(10, topD + 7) * (G ? 1.15 : 1));
  const cr0 = rd + 0.9 * M, cr1 = cr0 + 4.5 * M;
  const goal = C.missed ? C.at(C.dist + 5, -3.5) : C.dh.clone();
  C.play('shoot', blow + rage); C.lunge(1.4); sound('sig-blizzard-gale');
  const room = [C.dh.clone().setY(H * 0.85), C.dh.clone().addScaledVector(C.dir, cr1 * 0.8).setY(H * 0.6)];
  cine(C, { on: 'both', dur: blow + rage + 0.1, pad: 0.8, topA: lift + 0.4, pts: room, from: { ang: 0.7, pitch: 0.2, fov: 56, zoom: 1.0, roll: -0.1 }, to: { ang: 0.2, pitch: 0.04, fov: 56, zoom: 0.95, roll: 0.07 } });
  const a0 = K.mouthOf(C), end = goal.clone().setY(D.cy);
  K.release(C, a0, SNOW, 0.9); sky.st.flash = 0.3;
  during(C, 0.3, (k) => { sig.st.burst = ease.out(k); sig.st.op = 1 - k; gsig.st.op = 1 - k; });
  L.mode = 1; L.t = 0; L.c.copy(goal); L.r = cr0 + 1.2; L.h = H;

  const nG = lod(G ? 8 : 6, 4);
  for (let i = 0; i < nG; i++) {
    const thin = i % 2, gp = G && i % 3 === 0 ? aurPal(i) : thin ? pal : SNOW;
    ribbon(S, helix(line(a0, end), a0, end, 0.4, cr0 * (1 + (i % 3) * 0.3), 1.1 + i * 0.1, i * 2.1, 14), { st: thin ? R.line : R.air, pal: gp, c2: 0xffffff, w: (thin ? 0.12 : 0.7) * M, op: thin ? 0.9 : 0.5, life: blow + rage * 0.8, n: 56, prof: PROF.leaf,
      fn: (r, k, t) => { r.b = ease.out(seg(t, 0, blow)); r.a = seg(k, 0.5, 1); r.ero = seg(k, 0.55, 1) * 0.8; } });
  }
  for (let i = 0, n = lod(10, 5); i < n; i++) { // gusts sweeping the whole field
    const y = rand(0.5, H * 0.8), x = rand(-7, 0), a = C.at(-6, x, y + 1), b = C.at(C.dist + 10, x + rand(-2, 2), y);
    ribbon(S, bez3(a, a.clone().lerp(b, 0.33).add(V(rand(-2, 2), rand(-0.5, 2), 0)), a.clone().lerp(b, 0.66).add(V(rand(-2, 2), rand(-0.5, 1), 0)), b),
      { st: i % 3 ? R.air : R.line, pal: SNOW, c2: 0xffffff, w: i % 3 ? 0.6 * M : 0.06, op: 0.4, life: 0.55, delay: (i / n) * (blow + rage * 0.6), win: 0.5, ease: ease.lin, n: 32, prof: PROF.leaf });
  }
  rimeTrail(S, C.home, goal, 2.2 * M, 3.2, { pal, grow: blow });
  rime(S, C.at(C.dist * 0.6), 9 * M, 3.6, { snow: 1, grow: 0.7, op: 0.3, pal: SNOW });
  lens.st.dir = C.dir.dot(K.camRight(S)) >= 0 ? 1 : -1;
  const storm = cyclone(S, C.at(1.5), cr0, cr1, H, { pal: GALE, surge: G });
  const inner = rich() || G ? cyclone(S, C.at(1.5), cr0 * 0.7, cr1 * 0.6, H * 0.85, { pal, surge: G, n: 10, body: false }) : null;
  const storms = [storm, inner].filter(Boolean);
  hold(C, storms);
  const each = (fn) => storms.forEach((s, i) => fn(s.st, i));
  const from = C.o.position.clone();
  await C.tw(blow, (k, t) => {
    each((s, i) => { s.at.lerpVectors(C.at(1.5), goal, k); s.open = 0.3 + 0.5 * k; s.op = seg(t, 0, 0.4); s.spin = 10 + i * 4; s.lean.copy(C.dir).multiplyScalar(-3 * (1 - k)); });
    snow.st.speed = 9; snow.st.stretch = 1.2; lens.st.gust = k; sky.st.haze = 0.3 + 0.6 * k; sky.st.wind = 4;
    C.o.position.copy(from).addScaledVector(C.dir, -0.5 * k); S.shake(0.4);
  }, ease.out);

  const fadeOut = (dur) => {
    const s0 = { ...snow.st }, l0 = lens.st.amt, g0 = lens.st.gust;
    during(C, dur, (k) => { sky.st.out = k; snow.st.op = s0.op * (1 - k); lens.st.amt = l0 * (1 - k); lens.st.gust = g0 * (1 - k); });
  };
  const fizzle = async () => {
    K.smash(C, C.target(), pal);
    iceBurst(S, end, 1.4, { pal, life: 0.25 }); chips(S, end, 14, 8);
    lanceFx.kill(); fadeOut(0.55);
    during(C, 0.45, (k) => each((s) => { s.ero = k; s.at.addScaledVector(C.dir, 0.1); }));
    await K.finish(C, 0.6, { tint: COLD, tintK: 0.45 });
  };
  if (!doomed) return fizzle();

  // ---- the cyclone rages ----
  const p = C.target();
  sound('sig-thud'); S.shake(1.1); K.punch(C, 6); S.post({ ab: 0.6, blur: 0.5, shock: 0.7, at: p });
  iceBurst(S, p, 2.4 * C.kd * M, { pal, life: 0.3, n: 14 });
  K.shockWall(S, C.dh, 9 * M, 1.6 * M, { pal: GALE, life: 0.6, op: 0.6 });
  rime(S, C.dh, (rd + 3.5) * M, 3.4, { pal, grow: 0.5, op: 0.7 });
  K.expr(C, D, 'hurt');
  const mid = C.at(C.dist / 2);
  const nb = 4;
  for (let i = 0; i < nb; i++) later(C, 0.12 + i * ((rage - 0.25) / nb), () => {
    const q = p.clone().add(rdir(0.6 * C.kd));
    iceBurst(S, q, 1.2 * C.kd, { pal: G ? aurPal(i) : pal, life: 0.2, n: 9 }); chips(S, q, 10, 10, { cols });
    S.shake(0.8); K.punch(C, 2.5); D.c.wobble = 1;
    if (i % 2 === 0) spikes(S, crown(S, C.dh, cr0 + 0.6 + i * 0.4, lod(6, 3), 1.6 * M, { clear: 0.95 }), rage - 0.1 - i * 0.15, { pal });
  });
  if (G) for (let i = 0; i < 5; i++) { // aurora veils wound through the storm
    const a = C.dh.clone(), b = C.dh.clone().setY(H);
    ribbon(S, helix(line(a, b), a, b, cr0 * 1.2, cr1 * 1.15, 1.3, i * 1.26, 9), { st: R.silk, pal: aurPal(i), w: 0.45, life: rage + 0.1, win: 0.8, prof: PROF.leaf, n: 56, I: 1.1, axis: UP });
  }
  const a1 = C.o.position.clone();
  await C.tw(rage, (k, t) => {
    const close = ease.in(seg(t, 0.7, 1));
    each((s, i) => { s.open = 0.8 + 0.2 * ease.out(seg(t, 0, 0.3)) - close * 0.5; s.spin = 10 + i * 4 + close * 10; s.ero = close * 0.5; s.lean.set(Math.sin(t * 9) * 0.8, 0, Math.cos(t * 7) * 0.8); });
    L.plunge = close;
    snow.st.at.lerpVectors(mid, C.dh, ease.out(t)); snow.st.swirl = ease.out(seg(t, 0, 0.6)); snow.st.r = lerp(11, 7 * M, t); snow.st.speed = 9 * (1 - close);
    lens.st.amt = 0.45 + 0.4 * t; lens.st.gust = 1 - close;
    S.shake(0.5); D.c.wobble = 1; K.flash(D, pal[1], 0.15 + 0.3 * t);
    D.c.obj.rotation.z = C.drot0.z + Math.sin(t * 70) * 0.05;
    C.o.position.copy(a1); C.o.position.x += Math.sin(t * 60) * 0.03;
    S.light(p, pal[1], 140);
  }, ease.lin);
  D.c.obj.rotation.z = C.drot0.z;
  lanceFx.kill();
  during(C, 0.2, (k) => { each((s) => { s.ero = 0.5 + k * 0.5; s.r1 *= 1.04; }); if (k >= 1) storms.forEach((s) => s.kill()); });

  // ---- entombed: one frozen breath ----
  const gr = clamp(Math.max(rd * 0.95, Math.min(K.spanOf(D), 2.6) * 0.75, Math.min(K.reachOf(D, C.dir), 2.6) * 0.75) + 0.45, 1.5, 3.1);
  const gh = Math.max(topD + 0.3, gr * 1.2), gtop = Math.min(C.roof - 0.5, Math.max(gh * 2.4, 9) * (G ? 1.12 : 1));
  cine(C, { on: 'D', dur: still, pad: 0.4, e: ease.lin, pts: [C.dh.clone().setY(gtop * 0.92), C.dh.clone().addScaledVector(C.dir, gr * 2.4).setY(1), C.dh.clone().addScaledVector(C.dir, -gr * 2.4).setY(1)],
    from: { ang: 1.2, pitch: -0.1, fov: 52, zoom: 0.92, roll: 0.08 }, to: { ang: 1.05, pitch: -0.05, fov: 50, zoom: 1.06, roll: 0.03 } });
  sound('sig-blizzard-freeze');
  const ice = glacier(S, C.dh, gr, gh, { pal, top: gtop, surge: G, power: G ? 1.25 : 1 });
  S.post({ flash: 0.18, col: 0xcff0ff, ab: 0.5, at: p }); S.shake(1.2); K.punch(C, 5);
  fog(S, C.dh.clone().setY(0.3), 10, { r: gr * 1.3, s: 1.6, sp: 6, a: 0.4, c: 0xb0d8ff });
  snow.st.speed = 0; snow.st.stretch = 0; snow.st.op = 0.7; snow.st.r = gr * 3.2; snow.st.h = gtop * 1.2; sky.st.wind = 0; sky.st.haze = 0.15;
  K.expr(C, D, 'closed');
  let halo = null;
  if (G) { // the sigil returns behind the glacier
    const bk = K.camBack(S).setY(0).normalize();
    halo = sigil(S, C.dh.clone().addScaledVector(bk, -gr * 2.5).setY(gtop * 0.55), gtop * 0.62, { pal, surge: true, pull });
    hold(C, halo);
  }
  later(C, 0.14, () => glintLine(S, K.scr(S, C.dh.clone().setY(gh * 0.8), gr * 0.5, 0, gr), gr * 2.2, { pal: SNOW, life: 0.35, h: 0.12 }));
  later(C, still * 0.55, () => { sound('sig-blizzard-crack'); S.shake(0.4); K.punch(C, -3); });
  await C.tw(still, (k, t) => {
    K.flash(D, pal[1], 0.4); D.c.wobble = 0;
    ice.st.crack = ease.in(seg(t, 0.55, 1)) * 0.8 + seg(t, 0.55, 0.65) * 0.2;
    lens.st.amt = 0.85 + 0.15 * t; sky.st.aur = 1 + 0.4 * t;
    if (halo) { halo.st.grow = ease.out(seg(t, 0, 0.5)); halo.st.spin = 0.3; }
  }, ease.lin);

  // ---- shatter ----
  cine(C, { on: 'both', dur: tail + 0.3, pad: 1, pts: [C.dh.clone().setY(gtop * 0.8), C.dh.clone().addScaledVector(C.dir, gr * 2.5).setY(2)],
    from: { ang: 0.1, pitch: 0.04, fov: 56, zoom: 1.15, roll: -0.1, lead: 1.5 }, to: { ang: 0.45, pitch: 0.14, fov: 52, zoom: 1.0, roll: 0, lead: 0.5 } });
  const hit = K.smash(C, p, G ? aurPal(4) : SNOW, { sound: 'sig-blizzard-shatter', burst: false, pal2: aurPal(4), punch: 11 });
  ice.st.shatter();
  if (!hit) { ice.kill(); fadeOut(0.4); K.flash(D); return K.finish(C, 0.45, { tint: COLD, tintK: 0.45 }); }
  K.expr(C, D, 'hurt'); sky.st.flash = 0.6; sky.st.wind = 2;
  const heart = C.dh.clone().setY(gh * 0.6);
  iceBurst(S, heart, gr * 1.8, { pal, life: 0.3, n: 16 });
  rays(S, heart, gr * 3.5, 0.6, { pal, glow: 0.5, op: 0.6 });
  glow(S, heart, gr * 2.5, 0.45, { pal, glow: 0.6 });
  glowAt(S, C.dh, 10 * M, { pal, ground: true, life: 0.8 });
  glintLine(S, heart, 14 * M, { pal: SNOW, life: 0.4, h: 0.08 });
  K.shockWall(S, C.dh, 12 * M, 2 * M, { pal: GALE, life: 0.7, op: 0.7 });
  debris(S, heart, 26 * M, { s: 0.6 * M, sp: 12, up: 8, r: gr, life: 1.4, pal });
  chips(S, heart, 60 * M, 18, { s: 0.26, r: gr, life: 1.1, cols, up: 4 });
  flakes(S, heart, 30 * M, 12, { s: 0.32, r: gr, life: 1.6, cols });
  sparks(S, heart, 40, 24, { pal: SNOW, s: 0.06, l: 1.6 });
  fog(S, C.dh.clone().setY(0.4), 12, { r: gr * 1.5, s: 2, sp: 9, a: 0.4, l: 1.3, c: 0xb0d8ff });
  glints(S, heart.clone().setY(3), 30, 6, { pal: SNOW, over: 1.1, s: 0.45 });
  if (G) {
    during(C, 0.4, (k) => { halo.st.burst = ease.out(k); halo.st.op = 1 - k; halo.st.s = 1 + k * 0.4; });
    for (let i = 0; i < 6; i++) { // aurora streamers flung out of the burst
      const an = (i / 6) * TAU, o = V(Math.cos(an), 0, Math.sin(an)), e = C.dh.clone().addScaledVector(o, 8).setY(rand(4, 8));
      ribbon(S, bez3(heart, heart.clone().addScaledVector(o, 2).setY(gh + 3), e.clone().add(V(-o.z * 3, 2, o.x * 3)), e), { st: R.silk, pal: aurPal(i), w: 0.5, life: 0.8, win: 0.6, prof: PROF.leaf, n: 40, I: 1.1 });
    }
    // a last crown of aurora spires bursts from the ground
    spikes(S, crown(S, C.dh, gr * 2.2, lod(10, 6), 3.2, { clear: 1, lean: 0.8, over: 0.15, d: 0.08 }).filter((q) => q.len > 1.5), 1.1, { pal: aurPal(1), geo: IG.cluster() });
  }
  for (let i = 0, N = cnt(30); i < N; i++) sp(S, i % 3 ? SP.snow : SP.flake, C.dh.clone().add(V(rand(-6, 6), rand(3, 7), rand(-6, 6))), { v: V(rand(-0.5, 0.5), -rand(1, 2.2), rand(-0.5, 0.5)), c: i % 3 ? 0xffffff : cols[i % cols.length], s: i % 3 ? 0.08 : 0.22, life: rand(1.3, 2.2), wob: 2, spin: 2, delay: rand(0.2, 0.7) });
  snow.st.speed = 1.5; snow.st.stretch = 0.4;
  await K.finish(C, tail, { toss: G ? 2.6 : 1.8, tint: COLD, tintK: 0.45, fn: (t) => {
    K.flash(D, pal[1], 0.4 * (1 - t));
    snow.st.burst = ease.out(t) * 1.2; snow.st.op = 0.7 * (1 - t); snow.st.stretch = 0.4 * (1 - t);
    lens.st.amt = 1 - ease.out(seg(t, 0, 0.6)); sky.st.out = ease.in(seg(t, 0.35, 1));
  } });
}
