import * as THREE from 'three';
import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH } from '../../stage.js';
import { snd, faceCam, ring, groundRing, star, flare, cracks, groundPatch, sparks, dust, slash } from '../../kit.js';
import { MP, scr, camRight, camUp, scrAng, flatToCam, driver, tint } from './core.js';
import { G, spr } from './sprites.js';
import { K, card, wave, seal, glintLine, veil, burst, crackGlass } from './cards.js';
import { R, PROF, ribbon, bez, bez3, line } from './ribbons.js';
import { M, solid, gumGeo, teethGeo } from './solids.js';
import { sizeOf, scaleOf, radOf, flash, expr, frame, surgeOn, impact, buff, debuff, scatter, wisps, spiral, feed } from './common.js';

// ---------- Nasty Plot ----------
export async function nastyplot(C) {
  const S = C.S, A = C.A, Sg = C.surge, pal = MP.plot, ka = scaleOf(A), sz = sizeOf(A);
  surgeOn(C, [pal[0], pal[2], pal[3], 0xffffff]); if (!Sg) S.setDim(0.5);
  const cs = clamp(sz * 0.62, 0.95, 2.2) * (Sg ? 1.4 : 1);
  frame(C, A, { room: 2.6, min: A.h + cs * 2.4, ang: 0.6, up: cs * 0.5, push: 0.1 });
  const flip = C.dir.z < 0 ? 1 : -1; // cloud sits on the side toward the foe
  const life = 1.75;
  const at = scr(S, C.home.clone().setY(A.h + cs * 0.75), flip * cs * 0.75, 0, 0.3);
  veil(S, scr(S, C.mid(), 0, cs * 0.5, -radOf(A) - 1), sz * 2.6, life, { pal, alpha: 0.55 });
  groundPatch(S, C.home, radOf(A) + 1.6 * C.K, [0x1a0a2a, 0x3a1858, 0, 0], { a: 0.7, life: life + 0.6 });
  wisps(S, C.home.clone().setY(0.3), 14 * C.K, { r: radOf(A) + 0.2, s: 0.5 * ka, over: 1.1, c: pal[2] });
  spiral(S, C.home, radOf(A) + 0.4, A.h + 0.6, 1.5, { n: Sg ? 5 : 3, pal: MP.dark, st: R.smoke, w: 0.3 * ka, spin: 3, turns: 0.7 });
  C.play('taunt', 1.4); expr(C, A, 'determined'); snd('pop');
  card(S, K.plot, { pal, life, z: flip, order: 26, depthTest: false, glow: 1, fn: (f, k) => {
    const g = ease.back(seg(f.t, 0.05, 0.4)) * (1 - ease.in(seg(k, 0.85, 1)));
    f.mesh.position.copy(at); f.mesh.position.y += Math.sin(f.t * 6) * 0.06 * cs;
    faceCam(S, f.mesh, Math.sin(f.t * 5) * 0.05);
    const ch = 1 + Math.sin(f.t * 30) * 0.03 * seg(f.t, 0.6, 0.7);
    f.mesh.scale.set(cs * g * ch + 0.001, (cs * g) / ch + 0.001, 1);
    f.A.y = ease.out(seg(f.t, 0.3, 0.65));
  } });
  await C.tw(0.6, (k, t) => { C.lunge(-0.6 * k); tint(C, 0xd8c0f0, k * 0.6); flash(A, pal[2], 0.12 * k); }, ease.out);
  snd('psychic');
  glintLine(S, scr(S, at, flip * cs * 0.25, cs * 0.25), cs * 1.1, { pal: [pal[0], pal[2], pal[3], 0xffffff], life: 0.35 });
  // mischief flows back into the schemer
  for (let i = 0; i < (Sg ? 8 : 4); i++) { const m = at.clone().lerp(C.mid(), 0.5); ribbon(S, bez(at, scr(S, m, (i % 2 ? 1 : -1) * cs * 1.3, rand(-0.3, 0.6)), C.mid()), { st: R.smoke, pal: [pal[0], pal[1], pal[2]], w: 0.22 * ka, life: 0.6, delay: i * 0.06, win: 0.7, ease: ease.in }); }
  await C.wait(0.3);
  const bp = [pal[1], pal[2], pal[3], 0xffffff];
  buff(C, bp);
  wave(S, C.mid(), sz * 1.2 * C.K, { pal: bp, wob: 0.06, lobes: 7, w: 0.04 });
  if (Sg) { seal(S, C.home, radOf(A) + 3, 1.2, { pal: bp, n: 5, spin: -3 }); S.post({ ab: 0.5, shock: 0.6, at: C.mid() }); wisps(S, C.home.clone().setY(0.5), 20, { r: radOf(A) + 1.2, s: 0.9 * ka, over: 0.4, c: pal[2] }); }
  await C.tw(0.7, (k, t) => { // snickering bob
    const b = Math.abs(Math.sin(t * Math.PI * 4)) * (1 - t);
    C.o.position.y = b * 0.12 * ka; C.lunge(-0.6 * (1 - t)); flash(A, pal[2], 0.3 * Math.sin(Math.PI * t)); tint(C, 0xd8c0f0, 0.6 * (1 - t));
  }, ease.lin);
}

// ---------- Leer ----------
function eyes(S, c, s, life, o = {}) {
  const pal = o.pal || MP.leer, d = o.delay || 0, roll = o.roll || 0;
  for (const sd of [-1, 1]) card(S, K.eye, { pal, life, delay: d, z: sd, w: 0, order: o.order ?? 7, glow: 1.1, depthTest: o.depthTest, fn: (f, k) => {
    const off = s * 0.85;
    f.mesh.position.copy(scr(S, c, sd * off * Math.cos(roll), sd * off * Math.sin(roll)));
    faceCam(S, f.mesh, roll); f.mesh.scale.setScalar(s * (0.9 + 0.15 * k));
    f.A.y = ease.out(seg(k, 0, 0.25)) * (1 - 0.35 * ease.out(seg(k, 0.4, 0.55))) * (1 - ease.in(seg(k, 0.85, 1)));
    f.A.w = Math.sin(Math.PI * seg(k, 0.35, 0.8));
  } });
}
export async function leer(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.leer, ka = scaleOf(A), kd = scaleOf(D), sz = sizeOf(A);
  surgeOn(C, pal); S.setDim(Sg ? 0.85 : 0.7, 10); S.setVig(0.6);
  frame(C, A, { room: Sg ? 3.4 : 2.6, ang: 0.4, up: sz * 0.3, h: -0.2, push: 0.15 });
  expr(C, A, 'determined'); C.play('charge', 0.8); snd('psychic');
  const hold = Sg ? 1.1 : 0.85, es = clamp(sz * 0.55, 0.85, 2) * (Sg ? 1.3 : 1);
  const back = scr(S, C.home.clone().setY(A.h + es * 0.15), 0, 0, -radOf(A) - 0.6);
  veil(S, scr(S, back, 0, 0, -0.5), es * 4.5, hold + 0.1, { pal, alpha: 0.8, glow: 0.6, out: 0.85 });
  eyes(S, back, es, hold);
  if (Sg) for (let i = 0; i < 6; i++) { const an = (i / 5) * Math.PI; eyes(S, scr(S, back, Math.cos(an) * es * 3.4, Math.sin(an) * es * 1.8 - es * 0.6, -1), es * 0.5, hold - 0.3, { delay: 0.1 + i * 0.05, roll: rand(-0.3, 0.3) }); }
  wisps(S, C.home.clone().setY(0.3), 10 * C.K, { r: radOf(A), s: 0.45 * ka, c: pal[1], over: 0.5 });
  S.after(hold * 0.4, () => { flare(S, C.mouth().add(V(0, A.h * 0.18, 0)), 0.9 * ka, { pal, life: 0.3 }); S.post({ ab: 0.4, at: back }); });
  await C.tw(hold, (k, t) => { C.lunge(0.5 * k); flash(A, pal[1], 0.15 * Math.sin(Math.PI * t)); }, ease.out);
  flash(A); C.lunge(0); expr(C, A, null);

  // the glare lands
  frame(C, D, { room: Sg ? 3 : 2.4, ang: 0.8, up: 0.3 * kd, lead: 0.3, roll: 0.05 });
  const p = C.target(), from = C.mid();
  for (const s of [-1, 1]) ribbon(S, line(scr(S, from, 0, s * 0.3), scr(S, p, 0, s * 0.2 * kd)), { st: R.neon, pal, w: 0.25 * kd * C.K, life: 0.4, win: 1, n: 8 });
  const ds = clamp(sizeOf(D) * 0.45, 0.7, 1.7) * (Sg ? 1.4 : 1);
  const over = scr(S, C.dh.clone().setY(D.h + ds * 0.5), 0, 0, -radOf(D) - 0.4);
  veil(S, scr(S, over, 0, 0, -0.4), ds * 4, 0.9, { pal, alpha: 0.7, glow: 0.5 });
  eyes(S, over, ds, 0.85);
  await C.wait(0.1);
  wave(S, p, sizeOf(D) * 0.5, { pal, r0: 3, ease: ease.in, life: 0.3, wob: 0.02, w: 0.05 });
  scatter(S, G.drop, scr(S, C.dh.clone().setY(D.h * 0.85), 0, 0), 2, 2.5, { exact: true, c: 0x70c8ff, s: 0.25 * kd, up: 2.5, g: 8, drag: 1, life: 0.7, r: 0.4 * kd });
  if (Sg) { S.post({ shock: 0.8, ab: 0.7, at: p }); S.shake(0.6); }
  S.setDim(0.3, 4);
  await debuff(C, MP.down, 0.7);
}

// ---------- Bite ----------
function jaws(S, p, s, o = {}) {
  const { open = 0.22, snap = 0.1, hold = 0.3, roll = 0, pal = MP.fang, onSnap } = o;
  const root = new THREE.Group(), life = open + snap + hold + 0.25;
  const halves = [1, -1].map((sd) => {
    const h = new THREE.Group(); root.add(h);
    const gum = solid(S, M.gum, gumGeo(), { pal, life: life + 1, glow: 1, order: 25, depthTest: false });
    const teeth = solid(S, M.fang, teethGeo(sd < 0), { pal: [0x3a1860, 0xa070e0, 0xe8dcff, 0xffffff], life: life + 1, glow: 0.8, order: 26, depthTest: false });
    h.add(gum.mesh, teeth.mesh); h.scale.y = sd;
    return { h, sd, parts: [gum, teeth] };
  });
  root.position.copy(p); faceCam(S, root, roll);
  let fired = false;
  return driver(S, root, life, (f, k) => {
    const t = f.t, g = ease.back(seg(t, 0, open)), c = ease.in(seg(t, open, open + snap)), out = seg(t, open + snap + hold, life);
    if (c >= 1 && !fired) { fired = true; onSnap?.(); }
    const gap = lerp(0.95, -0.02, c) * (0.6 + 0.4 * g);
    const shake = fired ? Math.exp(-(t - open - snap) * 12) * 0.08 : 0;
    root.scale.setScalar(Math.max(0.01, s * (0.5 + 0.5 * g) * (1 + shake)));
    for (const { h, sd, parts } of halves) {
      h.position.y = sd * gap + Math.sin(t * 90) * shake; h.rotation.x = -sd * 0.5 * (1 - c);
      for (const q of parts) { q.ero = out; q.op = Math.min(1, t / 0.08); }
    }
  }, () => halves.forEach((h) => h.parts.forEach((q) => q.kill())));
}

export async function bite(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.fang, bp = [0x2a1040, 0x9a40f0, 0xd8b0ff, 0xffffff], kd = scaleOf(D), ka = scaleOf(A);
  surgeOn(C, bp);
  C.shot('chase'); expr(C, A, 'determined');
  wisps(S, C.home.clone().setY(0.3), 8, { r: radOf(A), s: 0.4 * ka, over: 0.15 });
  await C.windup(Sg ? 0.35 : 0.22, 0.6);
  snd('whoosh'); C.play('attack', 0.6); A.c.move = 1;
  const spot = C.meleeSpot(0.6, 1.2), a = C.mid(), b = spot.clone().setY(A.cy);
  for (let i = 0; i < 3; i++) { const o = rdir(0.4 * ka); ribbon(S, bez(a.clone().add(o), a.clone().lerp(b, 0.5).add(o).add(V(0, 1.2, 0)), b.clone().add(o)), { st: R.smoke, pal: MP.dark, w: 0.35 * ka * C.K, life: 0.5, win: 0.8, ease: ease.in }); }
  await C.moveTo(spot, 0.24, { hop: 0.6, e: ease.in, l1: 1.4 }); A.c.move = 0;
  const s = clamp(sizeOf(D) * 0.62, 1.0, 2.4) * (Sg ? 1.7 : 1);
  frame(C, D, { room: 2.3, min: s * 4.2, ang: 0.9, lead: 0.4 * kd, push: 0.06 });
  if (Sg) S.setDim(0.75);
  const p = C.target().setY(Math.max(D.cy, s * 0.9));
  const q = scr(S, p, 0, 0, Math.min(D.r, 2.5) * 0.8);
  const chomp = (at, sc, roll, first, open) => jaws(S, at, sc, { roll, open, snap: 0.09, hold: Sg && !first ? 0.4 : 0.25, onSnap: () => {
    if (first) { C.hit(); impact(C, p, bp, 1.2); }
    else { snd('bighit'); S.shake(1); C.D.c.wobble = 1; }
    const rt = camRight(S).applyAxisAngle(V(0, 0, 1).applyQuaternion(S.cam.quaternion), roll);
    star(S, at, sc * 1.3, { pal: bp, life: 0.2, glow: 0.6, n: 9 });
    glintLine(S, at, sc * 2.2, { pal: bp, roll, life: 0.28, h: 0.12 });
    for (const sd of [-1, 1]) sparks(S, at, 14, 14 * Math.sqrt(sc), { pal: bp, dir: rt.clone().multiplyScalar(sd), spread: 0.35, g: 2 });
    wave(S, p, sc * 2, { pal: bp, wob: 0, w: 0.04, life: 0.35 });
    wisps(S, p.clone().add(V(0, -0.4 * sc, 0)), 8, { r: sc * 0.8, s: 0.5 * sc, h: 0.8 * sc, c: bp[1] });
  } });
  veil(S, scr(S, p, 0, 0, -radOf(D) - 0.5), s * 2.6, Sg ? 1.5 : 0.8, { pal: MP.dark, alpha: 0.6, glow: 0.5 });
  if (!Sg) {
    chomp(q, s, -0.15, true, 0.2);
    await C.wait(0.29); snd('hit');
    dust(S, C.dh, 6, { s: 0.45 * kd, r: radOf(D) * 0.7 });
    await C.moveTo(C.o.position.clone().addScaledVector(C.dir, -0.8), 0.25, { hop: 0.3, e: ease.out, l1: -0.3 });
    await C.wait(0.2);
  } else {
    chomp(q, s * 0.75, 0.5, true, 0.2);
    await C.wait(0.5);
    chomp(q, s * 0.8, -0.55, false, 0.12);
    await C.wait(0.4);
    chomp(q, s * 1.15, 0, false, 0.25);
    await C.wait(0.34);
    S.post({ impact: 0.4, flash: 0.25, col: bp[2], shock: 1, ab: 0.8, at: p });
    cracks(S, C.dh, 4.5, { pal: bp, glow: 2.5 }); groundRing(S, C.dh, 10, { pal: bp, life: 0.7 });
    burst(S, p, s * 2.2, { pal: bp, life: 0.45, n: 16, order: 24 });
    spiral(S, C.dh, radOf(D) + 1, 8, 1, { n: 5, pal: MP.dark, st: R.smoke, w: 0.7, spin: 8 });
    dust(S, C.dh, 12, { r: 1.5, sp: 7, s: 0.9 });
    S.setDim(0, 2.5);
    await C.wait(0.6);
  }
  await C.back(0.36, 0.5);
}
