import { V, seg, rdir, ease, clamp, rand } from '../../stage.js';
import { snd, faceCam, groundRing, star, flare, cracks, groundPatch, sparks, dust } from '../../kit.js';
import { MP, scr, camRight, camBack, tint } from './core.js';
import { G, spr } from './sprites.js';
import { E, emblem, place, wave, arcs, seal, glintLine, veil, burst } from './cards.js';
import { R, ribbon, bez, line } from './ribbons.js';
import { skyDome } from './solids.js';
import { maw } from './shapes.js';
import { blaze, hullOf, reachOf, headOf, behind, strike, emote, mouthOf, sizeOf, scaleOf, radOf, bodyH, baseOf, flash, expr, frame, two, surgeOn, impact, buff, debuff, shards, puffs, spiral } from './common.js';

const foot = (s) => s.home.clone().setY(baseOf(s));

// ---------- Nasty Plot: a grinning scheme hatches overhead ----------
export async function nastyplot(C) {
  const S = C.S, A = C.A, Sg = C.surge, pal = MP.plot, bp = MP.hex, ka = scaleOf(A), sz = sizeOf(A);
  surgeOn(C, bp, 0.55);
  const cs = clamp(sz * 0.72, 1.1, 2.3) * (Sg ? 1.35 : 1);
  const F = frame(C, A, { ang: 0.6, top: cs * 1.6, wide: cs * (Sg ? 1.4 : 0.6), pad: 0.25, push: 0.08 });
  const flip = F.r.dot(C.dir) >= 0 ? 1 : -1; // cloud sits on the side toward the foe
  const life = 1.75;
  const at = scr(S, headOf(A).add(V(0, cs * 0.7, 0)), flip * cs * 0.7, 0, 0.3);
  veil(S, scr(S, C.mid(), 0, cs * 0.5, -radOf(A) - 1.5), sz * 3, life, { pal, alpha: 0.6, pull: behind(F, A) });
  groundPatch(S, C.home, radOf(A) + 1.6 * C.K, [0x1a0a2a, 0x3a1858, 0, 0], { a: 0.7, life: life + 0.6 });
  blaze(S, A, radOf(A) + 0.4, bodyH(A) * 1.5, life, { pal: MP.dark });
  puffs(S, foot(A).add(V(0, 0.3, 0)), 8, { r: radOf(A), s: 0.7 * ka, c: 0x3a2060, over: 0.8, a: 0.5 });
  C.play('charge', 0.9); expr(C, A, 'determined'); snd('pop');
  const cloud = (pos, s, fl, d, L) => emblem(S, E.plot, { pal, life: L, delay: d, z: fl, order: 26, depthTest: false, glow: 1, fn: (f, k) => {
    const t = k * L, g = Math.max(0, ease.back(seg(t, 0.03, 0.38))) * (1 - ease.in(seg(k, 0.86, 1)));
    f.mesh.position.copy(pos); f.mesh.position.y += Math.sin(t * 6) * 0.05 * s;
    faceCam(S, f.mesh, Math.sin(t * 5) * 0.05);
    const ch = 1 + Math.abs(Math.sin(t * 16)) * 0.05 * seg(t, 0.8, 0.9);
    f.mesh.scale.set(s * g * ch + 0.001, (s * g) / ch + 0.001, 1);
    f.A.y = ease.out(seg(t, 0.28, 0.6));
  } });
  cloud(at, cs, flip, 0, life);
  if (Sg) cloud(scr(S, headOf(A).add(V(0, cs * 0.45, 0)), -flip * cs * 1.25, 0, 0.3), cs * 0.6, -flip, 0.2, life - 0.2);
  await C.tw(0.6, (k) => { C.lunge(-0.6 * k); tint(C, 0xd8c0f0, k * 0.6); flash(A, pal[2], 0.1 * k); }, ease.out);
  snd('psychic');
  flare(S, scr(S, at, flip * cs * 0.3, cs * 0.27), cs * 0.6, { pal: [0, 0xffb040, 0xffe090, 0xffffff], life: 0.35 });
  for (let i = 0; i < (Sg ? 8 : 4); i++) { const m = at.clone().lerp(C.mid(), 0.5); ribbon(S, bez(at, scr(S, m, (i % 2 ? 1 : -1) * cs * 1.4, rand(-0.3, 0.6)), C.mid()), { st: R.smoke, pal, w: 0.2 * ka, life: 0.6, delay: i * 0.06, win: 0.7, ease: ease.in }); }
  await C.wait(0.3);
  buff(C, bp); emote(C, A, 'determined', 'taunt', 0.75);
  arcs(S, C.mid(), sz * 1.2 * C.K, { pal: bp, spin: -5 });
  if (Sg) { seal(S, C.home, radOf(A) + 3, 1.2, { pal: bp, n: 5, spin: -3 }); S.post({ ab: 0.5, shock: 0.6, at: C.mid() }); blaze(S, A, radOf(A) + 1.4, bodyH(A) * 2.1, 1.0, { pal: MP.hex, dark: 0.3, back: radOf(A) + 0.6, speed: 1.5 }); spiral(S, foot(A), radOf(A) + 0.8, bodyH(A) + 1.5, 0.9, { n: 3, pal: bp, st: R.line, w: 0.16 }); }
  await C.tw(0.75, (k, t) => { // snickering bob
    const b = Math.abs(Math.sin(t * Math.PI * 4)) * (1 - t);
    C.o.position.y = b * 0.1 * ka; C.lunge(-0.6 * (1 - t)); flash(A, pal[2], 0.28 * Math.sin(Math.PI * t)); tint(C, 0xd8c0f0, 0.6 * (1 - t));
  }, ease.lin);
}

// ---------- Leer: menacing eyes open in the dark ----------
function eyes(S, c, s, life, o = {}) {
  const pal = o.pal || MP.leer, roll = o.roll || 0;
  for (const sd of [-1, 1]) emblem(S, E.eye, { pal, life, delay: o.delay || 0, z: sd, order: 7, glow: 1.1, pull: o.pull, fn: (f, k) => {
    const off = s * 0.88;
    place(S, f.mesh, scr(S, c, sd * off * Math.cos(roll), sd * off * Math.sin(roll)), 'cam', roll);
    f.mesh.scale.setScalar(s * (0.92 + 0.12 * k));
    f.A.y = ease.out(seg(k, 0, 0.22)) * (1 - 0.3 * ease.out(seg(k, 0.4, 0.55))) * (1 - ease.in(seg(k, 0.85, 1)));
    f.A.w = Math.sin(Math.PI * seg(k, 0.35, 0.8));
  } });
}
// Push a point deeper into the shot while keeping it at the same place on screen.
const loom = (F, p, d) => { const v = p.clone().sub(F.pos); return p.clone().addScaledVector(v, d / Math.max(1, v.length())); };
export async function leer(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.leer, ka = scaleOf(A), kd = scaleOf(D), sz = sizeOf(A);
  surgeOn(C, pal, 0); S.setDim(Sg ? 0.9 : 0.75, 10); S.setVig(0.6);
  const es = clamp(sz * 0.6, 0.95, 2.1) * (Sg ? 1.25 : 1), hold = Sg ? 1.1 : 0.9;
  const F = frame(C, A, { ang: 0.4, pitch: 0, top: es * (Sg ? 2.8 : 1.3), wide: es * (Sg ? 2.6 : 1.2), pad: 0.2, push: 0.14 });
  expr(C, A, 'determined'); C.play('charge', hold); snd('psychic');
  const pull = behind(F, A);
  const dome = skyDome(S, hold + 1.0, { pal: [0x080208, 0x2a0614, 0x5a0c20, 0xff4020], alpha: 0.85, inn: 0.25, out: 0.5, pull, fade: 0.25, floor: 1 });
  const back = loom(F, headOf(A).add(V(0, es * 0.6, 0)), radOf(A) + 1.2);
  veil(S, scr(S, back, 0, -es * 0.5, -1), es * 5, hold + 0.1, { pal, alpha: 0.75, glow: 0.7, out: 0.9, pull });
  eyes(S, back, es, hold, { pull });
  if (Sg) [[-2.9, -0.9], [2.9, -0.9], [-2.3, 1.1], [2.3, 1.1], [0, 1.6]].forEach(([x, y], i) => eyes(S, scr(S, back, x * es, y * es, -1), es * 0.48, hold - 0.3, { delay: 0.1 + i * 0.05, roll: -x * 0.06, pull }));
  blaze(S, A, radOf(A) + 0.5, bodyH(A) * 1.2, hold + 0.1, { pal: [0x2a0612, 0xc01838, 0xff5040, 0], op: 0.8, dark: 0.4 });
  S.after(hold * 0.42, () => { glintLine(S, mouthOf(C).add(V(0, bodyH(A) * 0.16, 0)), 1.3 * ka, { pal, life: 0.3 }); S.post({ ab: 0.4, at: back }); });
  await C.tw(hold, (k, t) => { C.lunge(0.5 * k); flash(A, pal[1], 0.12 * Math.sin(Math.PI * t)); }, ease.out);
  flash(A); C.lunge(0); expr(C, A, null);

  const ds = clamp(sizeOf(D) * 0.5, 0.8, 1.8) * (Sg ? 1.3 : 1);
  const F2 = frame(C, D, { ang: 0.8, pad: 0.45, top: ds * 1.4, wide: ds * 0.8, roll: 0.05, push: 0.1 });
  const p = C.target();
  const pull2 = (dome.pull = behind(F2, D));
  const over = loom(F2, headOf(D).add(V(0, ds * 0.6, 0)), radOf(D) + 0.6);
  veil(S, scr(S, over, 0, -ds * 0.6, -1), ds * 5, 1.0, { pal, alpha: 0.7, glow: 0.6, inn: 0.1, pull: pull2 });
  eyes(S, over, ds, 0.95, { pull: pull2 });
  for (const s of [-1, 1]) ribbon(S, line(scr(S, over, s * ds * 0.8, 0), p), { st: R.line, pal, w: 0.14 * kd * C.K, life: 0.4, delay: 0.1, win: 0.8, n: 8 });
  await C.wait(0.18);
  if (!strike(C)) { S.setDim(0, 4); return C.wait(0.4); }
  wave(S, p, sizeOf(D) * 0.6, { pal, r0: 2.4, ease: ease.in, life: 0.3, w: 0.05 });
  for (const s of [-1, 1]) { const q = scr(S, headOf(D), s * radOf(D) * 0.6, -bodyH(D) * 0.1, 0.4); spr(S, G.drop, q, { v: camRight(S).multiplyScalar(s * 1.5).setY(2.5), c: 0x70c8ff, s: 0.26 * kd, g: 7, drag: 1, life: 0.7, rot: -s * 0.5, delay: 0.1 }); }
  if (Sg) { S.post({ shock: 0.8, ab: 0.7, at: p }); S.shake(0.6); }
  S.setDim(0.3, 4);
  await debuff(C, MP.down, 0.75);
}

// ---------- Bite: a spectral maw snaps shut ----------
export async function bite(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, bp = MP.hex, kd = scaleOf(D), ka = scaleOf(A);
  surgeOn(C, bp, 0.3);
  // The stock chase shot crowds large or mismatched pairs, so those get a fitted two-shot.
  const gap = sizeOf(A) - sizeOf(D), big = Math.max(sizeOf(A), sizeOf(D));
  if (Math.abs(gap) > 1.2 || big > 2.8) two(C, { ang: 0.4, drift: 0.8, recoil: 0.8, extra: 0.3 }); else C.shot('chase');
  expr(C, A, 'determined');
  blaze(S, A, radOf(A) + 0.3, bodyH(A) * 1.3, Sg ? 0.6 : 0.48, { follow: true, pal: MP.dark, speed: 1.6 });
  puffs(S, foot(A).add(V(0, 0.3, 0)), 6, { r: radOf(A), s: 0.6 * ka, c: 0x3a2060, a: 0.5, l: 0.7 });
  await C.windup(Sg ? 0.35 : 0.22, 0.6);
  snd('whoosh'); C.play('attack', 0.6); A.c.move = 1;
  const s = clamp(sizeOf(D) * 0.72, 1.1, 2.6) * (Sg ? 1.35 : 1);
  // Stop clear of the jaws, allowing for the lunge built into attack clips.
  const back = C.dir.clone().negate(), reachA = reachOf(A, C.dir), reachD = Math.max(reachOf(D, back), s * 0.8);
  const stop = Math.min(C.dist - 1, reachA + reachD + 0.3 + 0.2 * ka);
  const spot = C.at(C.dist - stop, -Math.min(A.r, 1.5) * 0.8), a = C.mid(), b = spot.clone().setY(A.cy);
  for (let i = 0; i < 3; i++) { const o = rdir(0.4 * ka); ribbon(S, bez(a.clone().add(o), a.clone().lerp(b, 0.5).add(o).add(V(0, 1.2, 0)), b.clone().add(o)), { st: R.smoke, pal: MP.dark, w: 0.3 * ka * C.K, life: 0.5, win: 0.8, ease: ease.in }); }
  await C.moveTo(spot, 0.24, { hop: 0.6, e: ease.in, l1: 1.4 }); A.c.move = 0;
  const p = C.target().setY(Math.max(D.cy, s * 0.7));
  const ext = s * (Sg ? 1.6 : 1.35);
  const retreat = spot.clone().addScaledVector(C.dir, Sg ? 0 : -0.5);
  // A towering attacker may spill a little out of frame so the target stays the subject.
  const held = hullOf(A, 0, 0.1, retreat).map((v) => (gap > 1 ? v.lerp(b, 0.15) : v));
  const side = ext * 1.3 + (Sg ? 0.6 : 0.3);
  const F = frame(C, D, { ang: 1.1 + clamp(gap * 0.12 + (sizeOf(A) - 2.2) * 0.15, -0.1, 0.3), pad: 0.25, push: 0.04, crowd: true, pts: [p.clone().setY(p.y + ext), p.clone().setY(Math.max(-0.5, p.y - ext)), p.clone().addScaledVector(C.dir, side), p.clone().addScaledVector(C.dir, side * 0.7).add(V(side * 0.7, 0, 0)), ...held] });
  const q = scr(S, p, 0, 0, Math.min(D.r, 2.5) * 0.4);
  const chomp = (sc, roll, first, open, hold = 0.28) => maw(S, q, sc, { roll, open, hold, pal: MP.fang, onSnap: () => {
    if (first) { C.hit(); impact(C, p, bp, 1.2); } else { snd('bighit'); S.shake(1); D.c.wobble = 1; }
    const rt = camRight(S).applyAxisAngle(camBack(S), roll);
    star(S, q, sc * 0.55, { pal: bp, life: 0.14, glow: 0.5, n: 9 });
    glintLine(S, q, sc * 1.8, { pal: bp, roll, life: 0.16, h: 0.07 });
    for (const sd of [-1, 1]) sparks(S, q, 14, 14 * Math.sqrt(sc), { pal: bp, dir: rt.clone().multiplyScalar(sd), spread: 0.3, g: 2 });
    wave(S, p, sc * 1.9, { pal: bp, w: 0.04, life: 0.35 });
    shards(S, p, 10, 8 * Math.sqrt(sc), bp, { s: 0.16 * sc });
    puffs(S, p.clone().add(V(0, -0.5 * sc, 0)), 6, { r: sc * 0.6, s: 0.7 * sc, h: sc, sp: 2.5, c: 0x3a2060, a: 0.55 });
  } });
  veil(S, scr(S, p, 0, 0, -radOf(D) - 1), s * 3, Sg ? 1.9 : 0.9, { pal: MP.dark, alpha: 0.65, glow: 0.6, inn: 0.12, pull: behind(F, D) + 1 });
  if (!Sg) {
    chomp(s, -0.12, true, 0.22);
    await C.wait(0.32);
    dust(S, C.dh, 6, { s: 0.45 * kd, r: radOf(D) * 0.7 });
    await C.moveTo(retreat, 0.25, { hop: 0.3, e: ease.out, l1: -0.3 });
    await C.wait(0.22);
  } else {
    chomp(s * 0.8, 0.5, true, 0.18, 0.12);
    await C.wait(0.45);
    chomp(s * 0.85, -0.55, false, 0.12, 0.12);
    await C.wait(0.4);
    chomp(s * 1.15, 0, false, 0.22, 0.35);
    await C.wait(0.32);
    S.post({ impact: 0.4, flash: 0.22, col: bp[2], shock: 1, ab: 0.8, at: p });
    cracks(S, C.dh, 4.5, { pal: bp, glow: 2.5 }); groundRing(S, C.dh, 10, { pal: bp, life: 0.7 });
    burst(S, p, s * 1.6, { pal: bp, life: 0.4, n: 16, order: 24 });
    blaze(S, D, radOf(D) + 1.5, bodyH(D) * 2.4, 0.9, { pal: MP.dark, speed: 1.8 });
    spiral(S, C.dh, radOf(D) + 1, 8, 1, { n: 4, pal: bp, st: R.line, w: 0.25, spin: 8 });
    dust(S, C.dh, 12, { r: 1.5, sp: 7, s: 0.9 });
    S.setDim(0, 2.5);
    await C.wait(0.55);
  }
  C.cam(F.pos.clone().addScaledVector(F.back, F.d * 0.35).addScaledVector(C.dir, -1), F.look.clone().addScaledVector(C.dir, -0.8), F.fov, false, 5);
  await C.back(0.36, 0.5);
}
