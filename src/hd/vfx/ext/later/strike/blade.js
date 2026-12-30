import { V, TAU, PI, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL, snd, ring, groundRing, star, flare, sparks, glints, dust, gather, leaves, pillar, fissure, squash,
  spring, lines, thrust, smear, shockSkirt, aura, surgeHit, flanks, orient, topOf, bodyH, sizeOf, hullOf, flash, expr, spiral, R, ribbon, bez, bez3, line, SPR, spr, arcs,
  glintLine, rays, shoot, GEO, FEATHER, acc2, pop, mk, over, ghosts, hide, show, plane, aimY, size, camA, cam2, camD, spot, past, lift, pose, midOf, trails, dash, home,
  knock, charge, hitFx, land, cut, cross, rush, split, rune, trail, chips, hull } from './common.js';

const SLASH = [0x8a1030, 0xf03a48, 0xffb0a0, 0xffffff];
const SLASH_G = [0x9a3a08, 0xff8a1a, 0xffe080, 0xffffff];
const SPEED = [0x0c6a8a, 0x30d0e0, 0xb0fff4, 0xffffff];
const SPEED_G = [0xc06a08, 0xffc020, 0xfff4a0, 0xffffff];
const ACE = [0x2a50c8, 0x5aa8ff, 0xc4e8ff, 0xffffff];
const ACE_G = [0x5a30c8, 0x9a80ff, 0xdcd4ff, 0xffffff];
const BUG = [0x2c6a10, 0x8cc81c, 0xdcf860, 0xfbffe0];
const BUG_G = [0x0a6a50, 0x30d880, 0xc8ff70, 0xffffff];
const DANCE = [0x8a1a2a, 0xf04a3a, 0xffa880, 0xfff4e8];
const STEEL = [0x34466e, 0x8aa8d0, 0xd8e8ff, 0xffffff];

// Three claws rake across p along screen angle `a` (in plane F).
function rake(C, F, a, L, pal, o = {}) {
  const S = C.S, n = o.n || 3, gap = L * 0.3, d = F.dir(a), nrm = F.dir(a + PI / 2), sweep = o.sweep || 0.09;
  for (let i = 0; i < n; i++) {
    const j = i - (n - 1) / 2, c = F.o.clone().addScaledVector(nrm, j * gap).addScaledVector(d, -Math.abs(j) * L * 0.12);
    cut(S, c, L * (1 - Math.abs(j) * 0.18), L * 0.1, F.ang(a), { pal, hang: o.hang || 0, life: o.life || 0.45, delay: i * 0.02, bend: L * 0.12, grow: sweep, rag: 0.35 });
  }
  if (o.claws !== false) mk(C, GEO.claws(), { pal, acc: 0xfff0e8, skin: 'gloss', life: sweep + 0.12, over: over(C), order: 29, glow: 1, charge: 0.6, fn: (f) => {
    const u = ease.out(seg(f.t, 0, sweep));
    f.mesh.position.copy(F.o).addScaledVector(d, lerp(-L * 0.9, L * 0.8, u));
    orient(S, f.mesh, a, (gap / 0.36) * 1.05, { flip: F.sd < 0 });
    f.fade(seg(f.t, sweep * 0.5, sweep + 0.06), 0);
  } });
  return d;
}

// ---------- Slash: blitz through, let the cuts hang, then tear them open ----------
export async function slash(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, pal = sg ? SLASH_G : SLASH, L = Math.max(1.5, sizeOf(D) * 0.95) * (sg ? 1.4 : 1);
  charge(C, pal, 0.35); S.setVig(0.4);
  const cs = C.ka * (sg ? 1.3 : 1);
  camA(C, { lead: C.ra * 0.3 + 1.6 * cs, yaw: PI - 1.15, pad: 0.6 });
  expr(C, A, 'determined');
  const F0 = plane(C, C.mid());
  const w = sg ? 0.4 : 0.3;
  const clawAt = F0.at(C.ra * 0.8 + 0.7 * cs, 0.1 * cs, 0.5);
  const held = mk(C, GEO.claws(), { pal, acc: 0xfff0e8, skin: 'gloss', life: w + 0.05, over: over(C), order: 26, glow: 1, charge: 0.5, fn: (f) => {
    f.mesh.position.copy(clawAt); orient(S, f.mesh, 0.9 + 0.2 * ease.out(seg(f.t, 0, w)), 1.3 * cs * pop(seg(f.t, 0, 0.15)), { flip: F0.sd < 0, yaw: -0.3 });
    f.sheen = lerp(-0.2, 1.3, seg(f.t, 0.08, w));
  } });
  S.after(w * 0.6, () => flare(S, clawAt.clone().addScaledVector(F0.dir(1.0), 0.7 * cs), 0.8 * cs, { pal, life: 0.22 }));
  snd('grass'); C.play('charge', w);
  await C.tw(w, (k) => { pose(C, C.at(-0.6 * k), 0.25 * k); if (!A.c.hd) squash(A, 0.12 * k); flash(A, pal[1], k * 0.15); }, ease.out);
  held.kill(); flash(A); C.o.scale.setScalar(A.s);

  const end = past(C, 0.8 + L * 0.3, 0.6), p = C.target().setY(Math.max(D.cy, L * 0.75));
  const g = ghosts(C);
  camD(C, { at: p, r: L * 1.15, rx: L * 1.4, with: end, yaw: 1.25, push: 0.04 });
  const F = plane(C, p);
  const from = C.o.position.clone();
  g.spawn(S, pal, 0.35, (f, k) => { f.op = 0.8 * (1 - k); });
  snd('whoosh'); C.play('attack', 0.5);
  const a0 = C.mid(), b0 = midOf(A, end);
  trail(S, line(a0, b0), 0.1, { st: R.air, pal, w: bodyH(A) * 0.45, len: 1, tail: 0.3, n: 8 });
  trails(C, a0, b0, pal, 0.12, { n: 6, e: ease.lin });
  rush(C, pal, 0.35, { a: 0.5 });
  await C.tw(0.1, (k) => pose(C, from.clone().lerp(end, k), 0.4), ease.lin);

  // the cuts hang as hairlines
  const hang = sg ? 0.5 : 0.26, a = -0.75;
  snd('grass');
  const d = rake(C, F, a, L, pal, { hang });
  if (sg) {
    for (let i = 1; i < 5; i++) S.after(i * 0.08, () => {
      const an = a + i * 1.25, G = plane(C, F.at(rand(-0.3, 0.3) * L, rand(-0.2, 0.3) * L));
      rake(C, G, an, L * 0.9, i % 2 ? SLASH : pal, { hang: hang - i * 0.08, claws: i % 2 === 1, life: 0.5 });
      snd('grass'); S.shake(0.2);
    });
  }
  await C.tw(hang, (k) => { pose(C, end.clone().addScaledVector(C.dir, 0.5 * k), 0.4 * (1 - k * 0.5)); }, ease.out);

  // release
  land(C);
  split(S, p, L * 1.5, F.ang(a), { pal, life: 0.5 });
  hitFx(C, p, 0.8 * L * 0.75, pal, { post: 1.4, n: 12, inner: 0.25, life: 0.22, order: 24 });
  cut(S, p, L * 2.1, L * 0.05, F.ang(a), { pal, life: 0.4, glow: 1.3 });
  sparks(S, p, 24, 18, { pal, dir: d, spread: 0.35 });
  chips(S, p, 14, 9, 0.12 * C.kd, [pal[1], pal[2], 0xffffff]);
  const rt = F.v.r.clone().setY(0).normalize().multiplyScalar(F.sd);
  fissure(S, C.dh.clone().addScaledVector(rt, -L), C.dh.clone().addScaledVector(rt, L * 1.4), 0.45 * C.kd, { pal, heat: 1 });
  dust(S, C.dh, 8, { dir: C.dir, sp: 5, s: 0.5 * C.kd });
  S.shake(0.7);
  surgeHit(C, pal, p, { crater: false });
  if (sg) {
    cross(S, p, L * 2, { pal, life: 0.7, w: 0.1 });
    for (let i = 0; i < 6; i++) S.after(0.05 + i * 0.05, () => { const an = rand(0, TAU); cut(S, F.at(rand(-0.5, 0.5) * L, rand(-0.4, 0.6) * L), L * rand(1.2, 2), L * 0.07, an, { pal: i % 2 ? SLASH : pal, life: 0.35 }); });
    for (let i = 0; i < 4; i++) fissure(S, C.dh, C.dh.clone().add(V(Math.cos(i * 1.6) * 6, 0, Math.sin(i * 1.6) * 6)), 0.7, { pal, heat: 1.3 });
  }
  S.setDim(0, 4);
  const stop = end.clone().addScaledVector(C.dir, 0.5);
  await C.tw(sg ? 0.6 : 0.36, (k, t) => { pose(C, stop, 0.2 * (1 - k), 0, PI * ease.io(seg(t, 0.5, 1))); }, ease.lin);
  await home(C, 0.38, 0.8);
}

// ---------- Extreme Speed: gone in a flash, the blow lands after the attacker has passed ----------
export async function extremespeed(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, pal = sg ? SPEED_G : SPEED, K = C.kd * (sg ? 1.5 : 1.1), ka = C.ka;
  charge(C, pal, 0.3);
  const g = ghosts(C);
  camA(C, { yaw: PI - 1.2, pad: 0.8 });
  expr(C, A, 'determined'); C.play('charge', 0.25);
  const w = sg ? 0.35 : 0.22;
  gather(S, C.mid(), 20, 2 * ka, { pal, life: 0.2, over: 0.05 });
  arcs(S, C.mid(), sizeOf(A) * 0.7, { pal, r0: 1.8, ease: ease.in, life: w, spin: 12, w: 0.04 });
  await C.tw(w, (k, t) => { pose(C, C.at(-0.3 * k).add(V(Math.sin(t * 90) * 0.04 * k, 0, 0)), 0.3 * k); if (!A.c.hd) squash(A, 0.15 * k); flash(A, pal[2], k * 0.4); }, ease.out);
  C.o.scale.setScalar(A.s); flash(A);

  const start = C.at(-0.3), end = past(C, sg ? 1.8 : 1.0, 0.4);
  cam2(C, { yaw: 1.15, pts: hullOf(A, 0.2, 0, end), top: sg ? 2.5 : 0.3, push: 0.05, orbit: 0.05, fill: 1.02 });
  const F = plane(C, C.target());
  // vanish
  snd('whoosh'); snd('electric');
  glintLine(S, C.mid(), 3 * ka, { pal, life: 0.25, h: 0.12 });
  flare(S, C.mid(), 1.4 * ka, { pal, life: 0.2 });
  dust(S, start, 10, { dir: C.back3, sp: 7, s: 0.55 * ka });
  groundRing(S, start, 3 * ka, { pal, life: 0.4 });
  rush(C, pal, sg ? 0.8 : 0.5, { a: 0.8, n: 30 });
  S.post({ blur: 0.5, ab: 0.3, at: C.target() });

  const streakThrough = (a, b, dur, pp, n = 3) => {
    const A0 = midOf(A, a), B0 = midOf(A, b), dd = B0.clone().sub(A0).normalize();
    trail(S, line(A0, B0), dur, { st: R.beam, pal: pp, w: bodyH(A) * 0.45, len: 1, tail: 0.35, n: 10 });
    trail(S, line(A0, B0), dur, { st: R.air, pal: pp, w: bodyH(A) * 0.6, len: 1, tail: 0.4, n: 10, op: 0.8 });
    trails(C, A0, B0, pp, dur + 0.08, { n: 7, e: ease.lin, w: 0.06 });
    for (let i = 0; i < n; i++) S.after((i / n) * dur, () => ring(S, A0.clone().lerp(B0, 0.1 + (i / n) * 0.8), sizeOf(A) * 0.9, { pal: pp, face: dd, life: 0.3, w: 0.18 }));
    const ng = g.heavy ? 2 : 4;
    for (let i = 0; i < ng; i++) {
      const q = a.clone().lerp(b, i / ng), yaw = Math.atan2(dd.x, dd.z);
      S.after((i / ng) * dur, () => g.spawn(S, pp, 0.4 + i * 0.04, (f, k) => { f.obj.position.copy(q).lerp(b, k * 0.06); f.obj.rotation.set(0, yaw, 0); f.op = 0.85 * (1 - k * k); }));
    }
  };
  hide(C);
  const p = C.target();
  if (sg) {
    // a storm of passes from every side
    const pts = [start, C.at(C.dist + 3, -3, 2.5), C.at(C.dist - 3.5, -2, 0), C.at(C.dist + 3, -1, 0.5), C.at(C.dist - 2, -4, 3), end];
    for (let i = 0; i < pts.length - 1; i++) {
      streakThrough(pts[i], pts[i + 1], 0.07, i % 2 ? SPEED : pal, 1);
      await C.wait(0.05);
      const dd = pts[i + 1].clone().sub(pts[i]).transformDirection(S.cam.matrixWorldInverse);
      cut(S, p, 3.2, 0.12, Math.atan2(dd.y, dd.x), { pal: i % 2 ? SPEED : pal, hang: 0.62 - i * 0.1, life: 0.45 });
      star(S, p, 1.2, { pal, life: 0.15 }); knock(C, 0.6); snd('weak');
      await C.wait(0.05);
    }
  } else {
    streakThrough(start, end, 0.1, pal, 4);
    await C.wait(0.06);
    cut(S, p, 3.4 * C.kd, 0.2 * C.kd, F.ang(0.06), { pal, hang: 0.26, life: 0.45 });
    await C.wait(0.04);
  }
  // reappear beyond the target
  show(C); pose(C, end, 0.35);
  camD(C, { at: p, r: 2.3 * K, lead: 3.2 * K, with: end.clone().addScaledVector(C.dir, 0.7), yaw: 1.3, push: 0.05 });
  Object.assign(F, plane(C, p));
  flare(S, C.mid(), 1.2 * ka, { pal, life: 0.2 });
  dust(S, end, 8, { dir: C.dir, sp: 5, s: 0.5 * ka });
  const slide = end.clone().addScaledVector(C.dir, 0.7);
  await C.tw(sg ? 0.17 : 0.22, (k) => pose(C, end.clone().lerp(slide, k), lerp(0.35, -0.15, k)), ease.out);

  land(C);
  hitFx(C, p, 1.15 * K, pal, { post: 1.5, n: 14, sx: 1.4, sy: 0.85, roll: 0 });
  thrust(S, p, 2.8 * K, F.ang(0), { pal, n: 9, spread: 0.45, life: 0.4 });
  for (let i = 0; i < 3; i++) S.after(i * 0.05, () => ring(S, p.clone().addScaledVector(C.dir, i * 0.9 * K), (2 + i * 0.6) * K, { pal, face: C.dir, life: 0.35, w: 0.2 }));
  glintLine(S, p, 5 * K, { pal, life: 0.3, h: 0.1 });
  dust(S, C.dh, 10, { dir: C.dir, sp: 7, s: 0.55 * Math.min(K, 1.6) });
  glints(S, C.at(C.dist * 0.6, 0, 1.2), 14, 3.5, { pal, over: 0.5 });
  S.shake(0.8);
  surgeHit(C, pal, p, { beam: true });
  if (sg) {
    for (let i = 0; i < 8; i++) S.after(i * 0.04, () => { const an = (i / 8) * PI; cut(S, p, 5, 0.14, an + 0.2, { pal: i % 2 ? SPEED : pal, life: 0.4 }); });
    lines(S, p, 10, { pal, life: 0.5 });
  }
  S.setDim(0, 4);
  await C.tw(sg ? 0.55 : 0.35, (k, t) => { pose(C, slide, -0.15 * (1 - k)); if (C.landed) D.c.obj.position.y = Math.sin(PI * t) * (sg ? 1.8 : 0.4); }, ease.lin);
  D.c.obj.position.y = 0;
  // blink home
  g.spawn(S, pal, 0.3, (f, k) => { f.op = 0.8 * (1 - k); });
  trail(S, line(C.mid(), midOf(A, C.home)), 0.14, { st: R.air, pal, w: bodyH(A) * 0.35, len: 0.8, tail: 0.2, n: 8 });
  hide(C); snd('whoosh');
  await C.wait(0.12);
  C.o.position.copy(C.home); C.o.rotation.copy(C.rot0); show(C);
  flare(S, C.mid(), 1 * ka, { pal, life: 0.2 });
  await C.wait(0.12);
}

// ---------- Aerial Ace: take wing and carve an unavoidable arc through the target ----------
function wings(C, s, pal, st) {
  const S = C.S;
  return [1, -1].map((sd) => mk(C, GEO.wing(), { pal, acc: 0xe8f6ff, glow: 1, alpha: 0.88, order: 18, ink: 0.015, over: sd > 0 ? 1.5 : 0, fn: (f) => {
    const F = plane(C, C.mid());
    // both wings sweep back from the shoulders in the picture plane, one above the other
    F.at(-C.ra * 0.15 + (sd < 0 ? 0.25 * s : 0), bodyH(C.A) * 0.12 + (sd < 0 ? 0.15 * s : 0), sd * 0.3, f.mesh.position);
    const flap = Math.sin(f.t * 20) * 0.3 * st.flap;
    orient(S, f.mesh, (sd > 0 ? 0.15 : 0.75) + flap - st.sweep * 0.9, s * st.g * (sd > 0 ? 1 : 0.85), { flip: F.sd > 0, yaw: 0.25 });
  } }));
}
export async function aerialace(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, pal = sg ? ACE_G : ACE, K = C.kd * (sg ? 1.45 : 1.1), ka = C.ka;
  charge(C, pal, 0.2);
  const H = (sg ? 4.2 : 2.6) + Math.min(C.big, 3) * 0.3;
  const apex = C.at(C.dist * 0.3, -2.2, H), end = past(C, 0.6, 0.8).setY(lift(C) + 0.8), hitAt = C.dh.clone().add(V(-0.4, 0, 0)).setY(Math.max(0.2, D.cy - A.cy));
  cam2(C, { yaw: 1.1, pts: [...hullOf(A, 0.8, 0.8, apex), ...hullOf(A, 0.3, 0.3, end)], push: 0.02, orbit: 0.08 });
  const st = { g: 0, flap: 1, sweep: 0 };
  const W = wings(C, 0.85 * Math.min(ka, 1.3) * (sg ? 1.3 : 1), pal, st);
  C.play('attack', 1.0); snd('whoosh');
  dust(S, C.home, 10, { sp: 5, s: 0.55 * ka }); groundRing(S, C.home, 3 * ka, { pal });
  leaves(S, C.mid(), 8, 4, { sh: SH.feather, cols: FEATHER, s: 0.2 });
  const up = V(0, A.cy, 0), c0 = C.at(-0.5, -1.5, H * 0.8);
  const rise = bez(C.home.clone(), c0, apex);
  trail(S, bez(C.home.clone().add(up), c0.clone().add(up), apex.clone().add(up)), 0.3, { st: R.silk, pal, w: 0.35 * ka, e: ease.out, len: 0.8 });
  await C.tw(0.3, (k) => { st.g = pop(k * 1.5); pose(C, rise(k, V()), -0.3 * k, 0.3 * k); }, ease.out);
  flare(S, C.mid(), 1.3 * ka, { pal, life: 0.22 });
  await C.tw(sg ? 0.2 : 0.1, (k) => { pose(C, apex, lerp(-0.3, 0.6, k), 0.3); st.flap = 1 - k; st.sweep = k * 0.6; });

  // the dive
  const g = ghosts(C);
  const passes = sg ? 3 : 1;
  let from = apex.clone();
  for (let i = 0; i < passes; i++) {
    const last = i === passes - 1, to = last ? end : (i % 2 ? C.at(C.dist - 3.5, -2.5, H * 0.8) : C.at(C.dist + 3.5, -1.5, H * 0.7));
    if (last) camD(C, { r: 2.4 * K, lead: 3 * K, with: end.clone().addScaledVector(C.dir, 0.8), pts: [...hullOf(A, 0.6, 0.5, from.clone().lerp(hitAt, 0.15)), ...hullOf(A, 0.8, 0.5, end.clone().addScaledVector(C.dir, 0.6))], yaw: 1.25, push: 0.03, fill: 0.94 });
    const c1 = from.clone().lerp(hitAt, 0.6).setY(hitAt.y), c2 = hitAt.clone().lerp(to, 0.4).setY(hitAt.y);
    const path = bez3(from.clone(), c1, c2, to), dur = last ? 0.28 : 0.18;
    const mp = (o) => (u, out) => path(u, out).add(up).add(o);
    trail(S, mp(V()), dur, { st: R.silk, pal, w: 0.5 * ka * (sg ? 1.3 : 1), len: 0.7, tail: 0.3, n: 40 });
    for (const s of [-1, 1]) trail(S, mp(V(s * 1.1 * ka, 0.3, 0)), dur, { st: R.line, pal, w: 0.1 * ka, len: 0.6, tail: 0.3, n: 40 });
    if (sg) trail(S, mp(V(0, 0.5, 0)), dur, { st: R.beam, pal, w: 0.3, len: 0.6, tail: 0.3 });
    snd('whoosh');
    const dirSign = to.clone().sub(from).dot(C.dir) >= 0 ? 1 : -1;
    let struck = false; const ng = g.heavy ? 1 : 2; let gi = 0;
    await C.tw(dur, (k) => {
      const q = path(k, V());
      pose(C, q, dirSign * lerp(0.6, -0.3, k), Math.sin(k * PI) * 0.5);
      if (gi < ng && k > 0.2 + gi * 0.2) { gi++; g.spawn(S, pal, 0.3, (f, kk) => { f.op = 0.7 * (1 - kk); }); }
      if (!struck && k >= 0.5) {
        struck = true; const p = C.target(), F = plane(C, p), an = F.ang(dirSign > 0 ? -0.35 : PI + 0.35);
        if (last) {
          land(C);
          cut(S, p, 3.2 * K, 0.26 * K, an, { pal, life: 0.5, bend: 0.3 * K });
          cut(S, p.clone().add(V(0, 0.35 * K, 0)), 2.4 * K, 0.07 * K, an + 0.05, { pal, life: 0.4, bend: 0.3 * K, delay: 0.03 });
          smear(S, F.at(0, 1.6 * K), 2.2 * K, F.ang(-0.6), 2.2, { pal, ccw: F.sd > 0, w: 0.25, life: 0.35 });
          hitFx(C, p, K, pal, { post: 1.3, n: 10, inner: 0.28 });
          leaves(S, p, 16 * (sg ? 2 : 1), 7, { sh: SH.feather, cols: FEATHER, s: 0.24 * Math.sqrt(K) });
          dust(S, C.dh, 10, { dir: C.dir, sp: 6, s: 0.5 * Math.min(K, 1.6) });
          surgeHit(C, pal, p, { crater: false });
          if (sg) {
            cross(S, p, 4.5, { pal, life: 0.6 });
            spiral(S, C.dh, C.rd + 0.8, 9, 0.9, { n: 5, pal, st: R.air, w: 0.5, r1: 3.5, turns: 1.3, spin: 10 });
            for (let j = 0; j < 4; j++) S.after(j * 0.06, () => smear(S, p, 3 + j * 0.5, j * 1.7, 2.6, { pal, ccw: j % 2 === 0, w: 0.2, life: 0.4 }));
          }
        } else { cut(S, p, 2.8 * K, 0.16, an, { pal, life: 0.35 }); star(S, p, 1.3, { pal, life: 0.16 }); knock(C); snd('hit'); }
      }
    }, ease.lin);
    from = to.clone();
  }
  S.setDim(0, 4);
  W.forEach((f) => { const fn = f.fn; f.held = false; f.release(0.5, (f, k) => { fn(f); f.fade(k, 0.3); }); });
  await C.tw(sg ? 0.45 : 0.28, (k) => { st.flap = k; st.sweep = 0.6 * (1 - k); pose(C, end.clone().addScaledVector(C.dir, 0.6 * k).add(V(0, 0.4 * k, 0)), -0.3 * (1 - k), 0, PI * k); }, ease.out);
  await home(C, 0.4, 1.4);
}

// ---------- X-Scissor: two scythes open wide and snip shut ----------
function scissors(C, F, s, pal, o = {}) {
  const S = C.S, roll = o.roll || 0, st = { open: 0.2, g: 0, x: 0 };
  // Both blades turn about F.o, like the pivot of a pair of shears.
  const arm = 0.95 * s, fwd = F.dir(roll);
  const parts = [1, -1].map((sd) => {
    const f = mk(C, GEO.scythe(), { pal, acc: 0xf4ffd0, skin: 'gloss', glow: 1, charge: 0.5, order: 27, over: over(C), ink: 0.025 });
    f.fn = () => {
      const a = roll + sd * st.open;
      f.mesh.position.copy(F.o).addScaledVector(fwd, st.x * s).addScaledVector(F.dir(a), -arm * st.g).addScaledVector(F.v.f, sd * 0.08 * s);
      // upper blade cuts downward; the lower one is turned over so its edge faces up
      orient(S, f.mesh, a, s * st.g, { flip: F.sd < 0 });
      if (sd < 0) f.mesh.rotateX(PI);
    };
    f.fn(); return f;
  });
  return {
    st,
    tip: (sd) => F.o.clone().addScaledVector(F.dir(roll + sd * st.open), 1.1 * s),
    async snip(wind, go) {
      await C.tw(wind, (k) => { st.g = pop(seg(k, 0, 0.6)); st.open = lerp(0.5, 1.25, ease.out(k)); st.x = -0.3 * k; }, ease.lin);
      snd('whoosh');
      for (const sd of [1, -1]) smear(S, F.o, 1.5 * s, F.ang(roll - sd * 0.8), 2.0, { pal, ccw: sd * F.sd < 0, w: 0.35, grow: go, life: 0.25 });
      await C.tw(go, (k) => { st.open = lerp(1.25, -0.785, k); st.x = lerp(-0.3, 0, k); }, acc2);
    },
    done(d = 0.4) { parts.forEach((f) => { const fn = f.fn; f.held = false; f.release(d, (f, k) => { st.open = -0.785 - 0.1 * ease.out(k); f.flash = 0.5 * (1 - seg(f.t, 0, 0.12)); fn(); f.fade(k, 0.2); }); }); },
  };
}
export async function xscissor(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, pal = sg ? BUG_G : BUG, s = clamp(sizeOf(D) * 0.62, 1.0, 2.0) * (sg ? 1.35 : 1);
  charge(C, pal, 0.25);
  const to = spot(C, 1.0 * s, 1.0).setY(lift(C, 0.7));
  await dash(C, to, { w: 0.2, d: 0.22, hop: 0.6, pal });
  const p = C.target().setY(Math.max(D.cy, 1.5 * s));
  camD(C, { at: p, r: 2.1 * s, rx: 2.3 * s, with: to, yaw: 1.2 });
  const F = plane(C, p);
  if (sg) for (let i = 0; i < 2; i++) {
    const sc = scissors(C, F, s * 0.75, BUG, { roll: i ? PI * 0.75 : PI * 0.5 });
    await sc.snip(0.1, 0.07); sc.done(0.18); snd('grass'); knock(C);
    cross(S, p, 2 * s, { pal: BUG, life: 0.35, roll: i ? 0.4 : 0.78 });
  }
  const sc = scissors(C, F, s * 1.15, pal);
  const wind = sg ? 0.3 : 0.24;
  S.after(wind * 0.7, () => { for (const sd of [1, -1]) flare(S, sc.tip(sd), 0.7 * s, { pal, life: 0.2 }); });
  gather(S, p, 14, 2.2 * s, { pal, life: 0.2 });
  const body = C.tw(wind + 0.08, (k, t) => pose(C, to.clone().addScaledVector(C.dir, lerp(-0.3, 0.6, ease.in(t))), lerp(-0.25, 0.4, ease.in(t))), ease.lin);
  await sc.snip(wind, 0.08); await body;
  land(C); sc.done(sg ? 0.5 : 0.38); snd('grass');
  cross(S, p, 2.6 * s, { pal, life: 0.6, w: 0.16, order: 26 });
  for (const a of [0.785, 2.356]) cut(S, p, 3.4 * s, 0.06 * s, a, { pal, life: 0.45 });
  hitFx(C, p, 1.0 * s, pal, { post: 1.4, n: 8, inner: 0.25, order: 24 });
  chips(S, p, 16, 10, 0.12 * s, [pal[1], pal[2]]);
  for (let i = 0; i < 4; i++) sparks(S, p, 8, 16, { pal, dir: F.dir(0.785 + i * PI / 2), spread: 0.2 });
  if (!S.indoor) leaves(S, C.dh.clone().setY(0.4), 8, 5);
  dust(S, C.dh, 6, { s: 0.5 * Math.min(s, 1.6) });
  S.shake(0.7);
  surgeHit(C, pal, p, { beam: true });
  if (sg) {
    cross(S, p, 4.5 * s, { pal: BUG, life: 0.7, w: 0.07, delay: 0.1 });
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.785; fissure(S, C.dh, C.dh.clone().add(V(Math.cos(a) * 6, 0, Math.sin(a) * 6)), 0.7, { pal, heat: 1.3 }); }
    scatterBugs(S, p, 14);
  } else scatterBugs(S, p, 5);
  S.setDim(0, 4);
  await C.tw(sg ? 0.55 : 0.34, (k) => pose(C, to.clone().addScaledVector(C.dir, 0.6 * (1 - k)), 0.4 * (1 - k)));
  await home(C, 0.34, 0.5);
}
function scatterBugs(S, p, n) {
  for (let i = 0, N = cnt(n); i < N; i++) spr(S, SPR.fly, p, { v: rdir(5).add(V(0, 1.5, 0)), c: i % 2 ? 0xdcf860 : 0x9ae040, s: 0.2, life: rand(0.6, 1), drag: 3, wob: 8, I: 0.8 });
}

// ---------- Swords Dance: blades circle the user, then cross overhead ----------
export async function swordsdance(C) {
  const S = C.S, A = C.A, sg = C.sg, pal = sg ? SLASH_G : DANCE, ka = C.ka;
  const n = sg ? 8 : 6, s = clamp(0.8 + ka * 0.45, 1.05, 1.7) * (sg ? 1.2 : 1), Rr = C.ra + 0.9 * s;
  const top = topOf(A), crown = top + 1.3 * s;
  shoot(C, [...hull(C.home, Rr + 0.3, 0, Math.max(top, 1.5) + 0.5), C.home.clone().setY(crown + 1.3 * s)], { yaw: PI - 0.8, pitch: 0.12, fov: 42, orbit: -0.12, push: 0.05, k: 1.5, fill: 0.92 });
  charge(C, pal, 0.35);
  expr(C, A, 'determined'); C.play('charge', 1.0); snd('whoosh');
  const spinT = sg ? 1.0 : 0.85, gatherT = 0.2, T1 = spinT + gatherT;
  const st = { a: 0, w: 3 };
  S.task(T1, (k, dt) => { st.w = lerp(3, 13, ease.in(seg(k, 0, 0.8)) * 0.6 + k * 0.4); st.a += st.w * dt; });
  rune(S, C.home, Rr + 0.8, T1 + 0.9, { pal, spin: 2, glow: 0.8, op: 0.8 });
  const F = plane(C, C.home.clone().setY(crown));
  const y0 = Math.max(0.6 * s, A.cy - 0.5 * s);
  const swords = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, dl = i * 0.05, hero = i < 2;
    const pos = V(), dir = V(), from = V();
    const orbit = (out, d) => {
      const a = a0 + st.a, y = y0 + Math.sin(a * 2 + i) * 0.25 * s + (sg && i % 2 ? 0.8 : 0);
      out.set(C.home.x + Math.cos(a) * Rr, y, C.home.z + Math.sin(a) * Rr);
      // tips lead along the orbit, tilted up
      return d.set(-Math.sin(a) * 0.45, 1, Math.cos(a) * 0.45).normalize();
    };
    // final pose: two crossed blades overhead, the rest plunged in a ring
    let endP, endD;
    if (hero) {
      const sd = i ? 1 : -1; endD = F.dir(PI / 2 + sd * 0.7).normalize(); endP = F.o.clone().addScaledVector(endD, -0.75 * s * 1.3);
    } else {
      const ca = Math.atan2(F.v.f.z, F.v.f.x), m = n - 2, a = ca + 0.75 + ((i - 2) / (m - 1)) * (TAU - 1.5); endD = V(Math.cos(a) * 0.25, -1, Math.sin(a) * 0.25).normalize();
      endP = V(C.home.x + Math.cos(a) * (Rr + 0.2), 1.25 * s, C.home.z + Math.sin(a) * (Rr + 0.2));
    }
    const life = T1 + (hero ? 0.95 : 0.8);
    let locked = false;
    const f = mk(C, GEO.sword(), { pal: STEEL, acc: sg ? 0xffc040 : 0xf0b040, skin: 'chrome', glow: 1, charge: 0.4, life, ink: 0.018, fn: (f) => {
      const t = f.t, g = pop(seg(t, dl, dl + 0.2));
      if (t < spinT) orbit(pos, dir);
      else {
        if (!locked) { locked = true; from.copy(pos); }
        const k = ease.in(seg(t, spinT, T1));
        pos.lerpVectors(from, endP, k); pos.y += Math.sin(k * PI) * 1.2 * s; dir.lerp(endD, Math.min(1, k * 1.5 + 0.1)).normalize();
      }
      f.mesh.position.copy(pos);
      aimY(f.mesh, dir, hero && t > spinT ? F.v.f : _o.subVectors(S.cam.position, pos).setY(0.2));
      size(f.mesh, s * g * (hero ? 1 + 0.3 * seg(t, spinT, T1) : 1));
      f.flash = t > T1 ? 0.6 * (1 - seg(t, T1, T1 + 0.15)) : 0;
      f.sheen = t > T1 ? lerp(-0.2, 1.3, seg(t, T1 + 0.1 + i * 0.03, T1 + 0.45 + i * 0.03)) : -9;
      f.fade(seg(t, life - 0.3, life), 0);
    } });
    swords.push(f);
    // ribbon behind each blade
    ribbon(S, (u, out) => { const a = a0 + st.a - (1 - u) * 1.3; return out.set(C.home.x + Math.cos(a) * Rr, y0 + 0.5 * s + Math.sin(a * 2 + i) * 0.25 * s + (sg && i % 2 ? 0.8 : 0), C.home.z + Math.sin(a) * Rr); },
      { st: R.silk, pal, w: 0.22 * s, life: spinT - dl, delay: dl, n: 16, fn: (r, k) => { r.a = 0; r.b = 1; r.op = Math.min(1, k * 5) * (1 - seg(k, 0.85, 1)); } });
    S.after(dl, () => { glints(S, f.mesh.position, 3, 0.5, { pal: PAL.gold }); if (i % 2 === 0) snd('weak'); });
  }
  spiral(S, C.home, Rr * 0.85, top + 1.2, spinT + 0.1, { n: 2, pal, st: R.line, w: 0.08 * ka, turns: 1.2, spin: -8 });
  await C.tw(spinT, (k, t) => { C.o.rotation.y = C.rot0.y + (A.c.hd && sizeOf(A) > 2.6 ? 0 : ease.io(t) * TAU); C.o.position.y = Math.sin(t * PI) * 0.25 * ka; flash(A, pal[1], 0.12 * k); }, ease.lin);
  C.o.rotation.y = C.rot0.y; C.o.position.y = 0;
  snd('whoosh');
  await C.wait(gatherT);

  const ok = land(C);
  snd('coin'); snd('bighit');
  const c = F.o;
  flare(S, c, 1.6 * s, { pal: PAL.gold, life: 0.35, sx: 1.6 });
  glintLine(S, c, 3.5 * s, { pal, life: 0.35 });
  sparks(S, c, 26, 12, { pal: PAL.gold, g: 10 });
  ring(S, c, 2.4 * s, { pal, face: 'cam', life: 0.35, w: 0.18 });
  for (const f of swords.slice(2)) { const q = f.mesh.position.clone().setY(0); dust(S, q, 3, { r: 0.2, s: 0.35, sp: 2 }); groundRing(S, q, 1, { pal, life: 0.3 }); }
  S.shake(0.4); S.post({ flash: 0.1, col: pal[2], shock: 0.4, at: c });
  if (ok) {
    snd('buff');
    aura(S, () => C.home, A, pal, 1.0, sg ? 1.4 : 1.0, { a: 0.75, front: false });
    flanks(S, C.home, Rr + 0.7 * s, top, pal, sg ? 6 : 4, 0.45 * ka);
    groundRing(S, C.home, Rr * 2.2, { pal, life: 0.5 }); shockSkirt(S, C.home, Rr * 1.8, 0.8 * ka, pal, 0.45);
    S.emit(0.6, 40, () => { const a = rand(0, TAU), r = C.ra * rand(0.8, 1.4); S.P.add(SH.spark, V(C.home.x + Math.cos(a) * r, rand(0, top * 0.6), C.home.z + Math.sin(a) * r), V(0, rand(5, 8), 0), { c: pal[2], c2: pal[1], s: 0.045, life: 0.4, str: 0.05, I: 2 }); });
    if (sg) { pillar(S, C.home, C.ra + 0.5, 12, { pal, life: 0.9 }); rays(S, c, 6, 0.9, { pal }); cross(S, c, 4 * s, { pal, life: 0.5 }); }
  }
  C.play('taunt', 0.7);
  S.setDim(0, 3);
  await C.tw(0.7, (k, t) => { flash(A, pal[1], 0.35 * (1 - seg(t, 0, 0.3)) + 0.12 * Math.sin(t * PI)); if (!C.acted) squash(A, -0.08 * spring(t, 20, 5)); }, ease.lin);
  flash(A); C.o.scale.setScalar(A.s);
}
const _o = V();
