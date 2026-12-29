import { towardCam, ring, groundRing, star, flare, glowAt, cracks, sparks, dust, gather, leaves, slash, streak, pillar } from '../../kit.js';
import { tube, band, strands, props, sprites } from './core.js';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, SP, NC, orient, snd, NP, LEAVES, Q, bez, qbez, env, outBack, toCam, wide, two, close, surgeOn, surgeHit, hitPost, scatter, flowers, burst, motes, helix, decal, rays, heal } from './common.js';

const _p = V(), _t = V(), _n = V(), _q = Q();

// Leaves sprouting along a set of strands.
function vineLeaves(S, f, nV, per, life, o = {}) {
  const s = o.s || 0.45, L = [];
  for (let i = 0; i < nV; i++) for (let j = 0; j < per; j++) L.push({ i, u: 0.15 + (j / per) * 0.8 + rand(-0.03, 0.03), side: j % 2 ? 1 : -1, c: LEAVES[(i + j) % 3], s: s * rand(0.8, 1.2), ph: rand(6) });
  const d = V();
  props(S, o.geo || 'leaf', o.style || 'leaf', L.length, { life, fn: (P, t) => {
    if (f.dead) return;
    for (const l of L) {
      const g = o.grow ? o.grow(l.i, t, l.u) : 1; if (g <= 0.01) continue;
      f.B.at(l.i, l.u, _p, _t);
      _n.crossVectors(_t, UP); if (_n.lengthSq() < 1e-4) _n.set(1, 0, 0); _n.normalize();
      d.copy(_t).multiplyScalar(0.6).addScaledVector(_n, l.side).addScaledVector(UP, 0.5 + Math.sin(t * 14 + l.ph) * 0.25);
      orient(_q, d, toCam(S, _p, _n), l.side * 0.5);
      const c = o.cols || l.c;
      P.put(_p, _q, l.s * g, c[0], c[1], o.glow || 0.1, 0, l.ph);
    }
  } });
}

// ---------- Vine Whip ----------
async function vinewhip(C) {
  const S = C.S, G = C.G, pal = NP.grass, A = C.a, D = C.d;
  const K = G ? 1.5 : 1, R = 0.15 * clamp(A.k, 0.85, 1.4) * K;
  surgeOn(C, pal);
  wide(C, G ? 7 : 3.6 * C.sz, { bias: G ? 0.58 : 0.5, back: 0.35, extra: G ? 7 : 1 });
  C.play('charge', 0.3);
  const wind = G ? 0.4 : 0.28, gap = G ? 0.1 : 0.2, lash = 0.16, hold = 0.12, ret = 0.3;
  const n = G ? 5 : 2, total = wind + (n - 1) * gap + lash + hold + ret;
  const tgt = C.front(0.3);
  const W = Array.from({ length: n }, (_, i) => {
    const s = i % 2 ? 1 : -1, tier = Math.floor(i / 2);
    return { s, t0: wind + i * gap, root: V(s * A.r * 0.55, A.cy + A.h * (0.05 + tier * 0.12), 0), lift: (i % 2 ? 0.8 : 2.6) * C.sz * (G ? 1.3 : 1) + tier * 1.2, out: (2.2 + tier * 0.8) * (G ? 1.4 : 1), hit: tgt.clone().add(V(s * 0.3 * D.k, (i % 2 ? -0.2 : 0.25) * D.k + tier * 0.2, 0)) };
  });
  const root = V(), c1 = V(), c2 = V(), tip = V(), coil = V(), k1 = V(), k2 = V();
  const ext = (w, t) => ease.out(seg(t, 0, wind)) * (1 - ease.in(seg(t, w.t0 + lash + hold, w.t0 + lash + hold + ret)));
  const f = strands(S, 'vine', n, { segs: 44, pal: NP.vine, life: total, glow: G ? 0.4 : 0.15, fn: (B, t) => W.forEach((w, i) => {
    root.copy(C.o.position).add(w.root);
    const e = ext(w, t), u = seg(t, w.t0, w.t0 + lash), back = seg(t, w.t0 + lash + hold, w.t0 + lash + hold + ret);
    // coiled pose: up and behind the shoulder
    if (G) coil.copy(root).addScaledVector(C.dir, (i - 2) * 1.3).add(V(w.s * 1.5, 2.2 + (1 - Math.abs(i - 2) / 2) * 1.8, 0));
    else coil.copy(root).addScaledVector(C.dir, w.s > 0 ? 1.0 : -0.8).add(V(w.s * 1.0, (w.s > 0 ? 1.1 : 1.6) * C.sz, 0));
    k1.copy(root).add(V(w.s * 1.6 * K, 0.2, 0)).addScaledVector(C.dir, 0.8);
    k2.copy(coil).add(V(w.s * 0.8, 1.2 * K, 0)).addScaledVector(C.dir, -1.0);
    const m = ease.out(u) * (1 - ease.io(back) * 0.6);
    tip.lerpVectors(coil, w.hit, m);
    const after = seg(t, w.t0 + lash, w.t0 + lash + hold + ret);
    c1.lerpVectors(k1, _p.copy(root).addScaledVector(C.dir, C.dist * 0.3).add(V(w.s * w.out, w.lift * 0.6, 0)), m);
    c2.lerpVectors(k2, _p.copy(w.hit).addScaledVector(C.dir, -C.dist * 0.35).add(V(w.s * w.out * 0.5, w.lift * (1.3 - after), 0)), m);
    const amp = (0.15 + 0.6 * Math.sin(Math.PI * u) + 0.25 * (u >= 1 ? 1 - after : 0)) * K;
    B.set(i, (s, out) => {
      const q = s * Math.max(e, 0.01);
      bez(root, c1, c2, tip, q, out);
      const wv = Math.sin(q * 9 - t * 30 + i) * amp * Math.sin(Math.PI * s);
      out.y += wv; out.x += Math.cos(q * 7 - t * 24 + i) * amp * 0.6 * Math.sin(Math.PI * s);
      // curl at the tip while coiled
      const cu = seg(s, 0.6, 1) * (1 - m); out.y -= cu * cu * 0.6; out.addScaledVector(C.dir, cu * 0.5);
      return R * (1.15 - 0.75 * s) * Math.min(1, e * 4) * (s > 0.9 ? (1 - s) * 10 : 1);
    }, G ? (s) => Math.max(0, 1 - Math.abs(s - u * 1.2) * 4) * 0.8 : 0);
  }) });
  vineLeaves(S, f, n, G ? 7 : 7, total, { s: 0.6 * K, grow: (i, t) => Math.min(1, ext(W[i], t) * 1.5), glow: G ? 0.25 : 0.1 });
  if (G) vineLeaves(S, f, n, 8, total, { geo: 'thorn', style: 'chitin', cols: [0xd8e8a0, 0xfff8d0], s: 0.4, grow: (i, t) => Math.min(1, ext(W[i], t) * 1.5) });
  leaves(S, C.mid(), 8, 3);
  await C.windup(wind, 0.4);
  C.play('attack', 0.6); C.lunge(1);

  W.forEach((w, i) => {
    S.after(w.t0 - wind, () => {
      snd('whoosh');
      const a = C.mid().add(V(w.s * w.out, w.lift, 0)).addScaledVector(C.dir, 1.5);
      streak(S, a, w.hit, { c1: a.clone().lerp(w.hit, 0.6).add(V(0, w.lift, 0)), pal, r: 0.22 * K, life: 0.35, len: 0.7, ease: ease.in });
    });
    S.after(w.t0 - wind + lash * 0.85, () => {
      snd('grass');
      const q = towardCam(S, w.hit, 0.5);
      slash(S, q, 1.9 * D.k * (G ? 1.5 : 1), { pal, roll: (w.s > 0 ? 0.8 : 2.3) + i * 0.3, flip: w.s < 0, w: 0.28, span: 2.2, life: 0.35 });
      star(S, q, 1.0 * K, { pal, life: 0.2, glow: 0.7 });
      sparks(S, q, 14 * K, 12, { pal });
      scatter(S, w.hit, 7 * K, { sp: 5, s: 0.32 * K, life: 1.3 });
      C.D.c.wobble = 1;
      if (i === 0) { C.hit(); hitPost(C, w.hit); }
    });
  });
  C.moveTo(C.home.clone().addScaledVector(C.dir, 0.4), 0.15, { e: ease.out, l1: 1 });
  await C.wait((n - 1) * gap + lash + hold);

  if (G) {
    // a thicket of giant brambles erupts and crushes inward
    const nb = 5, H = 4.2 + D.h * 0.6, life = 1.25;
    const roots = Array.from({ length: nb }, (_, i) => { const a = 1.1 + (i / (nb - 1)) * (TAU - 2.2); return { a, d: V(Math.cos(a), 0, Math.sin(a)), dl: i * 0.03 }; });
    const grow = (i, t) => ease.out(seg(t, roots[i].dl, roots[i].dl + 0.3)) * (1 - ease.in(seg(t, 0.9, life)));
    const b0 = V(), b1 = V(), b2 = V(), b3 = V();
    const bf = strands(S, 'vine', nb, { segs: 36, pal: [0x0a4a40, 0x2c9a44, 0x9ad848, 0xf0ffc0], life, glow: 0.4, fn: (B, t) => roots.forEach((r, i) => {
      const g = grow(i, t), slam = ease.in(seg(t, 0.25, 0.45)), rr = D.r + 2.6;
      b0.copy(C.dh).addScaledVector(r.d, rr).setY(-0.3);
      b1.copy(C.dh).addScaledVector(r.d, rr + 2.6).setY(H * 0.45);
      b2.copy(C.dh).addScaledVector(r.d, lerp(rr + 1.0, 1.5, slam)).setY(H * lerp(1.25, 1.15, slam));
      b3.copy(C.dh).addScaledVector(r.d, lerp(rr * 0.45, -0.4, slam)).setY(lerp(H * 0.85, D.cy * 0.8, slam));
      B.set(i, (s, out) => { bez(b0, b1, b2, b3, s * Math.max(g, 0.01), out); out.x += Math.sin(s * 8 + i) * 0.3; out.z += Math.cos(s * 7 + i) * 0.3; return 0.45 * (1 - s * 0.9) * Math.min(1, g * 5) * (s > 0.92 ? (1 - s) * 12 : 1); }, 0.15 * slam);
    }) });
    vineLeaves(S, bf, nb, 9, life, { geo: 'thorn', style: 'chitin', cols: [0xc8d890, 0xfff4c8], s: 0.75, grow: (i, t) => Math.min(1, grow(i, t) * 3) });
    vineLeaves(S, bf, nb, 5, life, { s: 1.1, glow: 0.2, grow: (i, t) => Math.min(1, grow(i, t) * 3) });
    roots.forEach((r) => dust(S, C.dh.clone().addScaledVector(r.d, D.r + 2.6), 3, { s: 0.8, sp: 4 }));
    cracks(S, C.dh, 5, { pal, glow: 2 }); snd('rock');
    await C.wait(0.45);
    snd('bighit'); surgeHit(C, pal);
    scatter(S, C.target().setY(2), 40, { sp: 10, s: 0.55, life: 1.8, r: 1.5, glow: 0.4 });
    slash(S, C.target(), 4.5, { pal, roll: 0.7, w: 0.3 }); slash(S, C.target(), 4.5, { pal, roll: 2.4, w: 0.3, flip: true });
    S.setDim(0, 2.5);
    await C.wait(0.6);
  } else await C.wait(0.12);
  await C.back(0.22);
}

// ---------- Absorb ----------
// Discrete motes of life that float out of the target and curve home.
function lifeMotes(C, n, o) {
  const S = C.S, { fly = 0.6, over = 0.4, spread = 2, lift = 2, s = 0.3, pal = NP.life, hover = 0.15 } = o;
  const from = C.target(), to = C.home.clone().setY(C.a.cy);
  const N = cnt(n), M = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU + rand(0.5), out = V(Math.cos(a), Math.sin(a) * 0.7 + 0.4, Math.sin(a * 1.3) * 0.6);
    const p0 = from.clone().addScaledVector(out, C.d.r * 0.5), p1 = from.clone().addScaledVector(out, C.d.r + rand(0.4, 1.1) * (o.pop || 1)); p1.y = Math.max(0.3, p1.y);
    const side = Math.cos(a) * spread * rand(0.6, 1.2), up = lift * rand(0.4, 1.2);
    M.push({ p0, p1, c1: p1.clone().lerp(to, 0.25).add(V(side, up, 0)), c2: p1.clone().lerp(to, 0.7).add(V(-side * 0.4, up * 0.6, 0)), d: (i / N) * over, s: s * rand(0.75, 1.25), c: pal[1 + (i % 2)] });
  }
  const life = over + hover + fly;
  const pos = (m, t, out) => { const u = seg(t, m.d + hover, m.d + hover + fly); return u <= 0 ? out.lerpVectors(m.p0, m.p1, ease.out(seg(t, m.d, m.d + hover))) : bez(m.p1, m.c1, m.c2, to, u * u * (1.6 - 0.6 * u), out); };
  const prev = V(), dir = V();
  sprites(S, N * 3, { life, fn: (B, t) => {
    for (const m of M) {
      if (t < m.d || t > m.d + hover + fly) continue;
      pos(m, t, _p); pos(m, t - 0.05, prev); dir.subVectors(_p, prev); const L = dir.length();
      const g = outBack(seg(t, m.d, m.d + 0.12)) * (1 - 0.5 * seg(t, m.d + hover + fly * 0.85, m.d + hover + fly));
      if (L > 0.02) B.trail(SP.streak, _p, dir.divideScalar(L), Math.min(1.8, L * 1.8), m.s * 0.35 * g, m.c, 0.8, 1);
      B.put(SP.orb, _p, m.s * g, m.c, 1, 1.1);
      if (rand() < 0.12) S.P.add(SH.glint, _p, null, { c: pal[2], s: m.s * 0.5, life: 0.3, I: 1.2 });
    }
  } });
  return hover + fly;
}

async function absorb(C) {
  const S = C.S, G = C.G, pal = NP.life, D = C.d, K = G ? 1.8 : 1;
  surgeOn(C, pal);
  if (G) wide(C, 6.5, { extra: 2 }); else two(C, { d: 1, bias: 0.55 });
  C.play('shoot', 0.6, C.A, { windup: true });
  await C.windup(0.22, 0.3, (k) => C.A.c.flash?.(pal[1], k * 0.15));
  C.A.c.flash?.(); C.lunge(0.6); snd('psychic');
  const p = C.target();
  // an inward-collapsing ring marks the pull
  S.card(0, { pal, life: 0.25, glow: 0.8, ext: [0.2, 0.8, 0, 0], order: 26, depthTest: false, fn: (f, k) => { f.mesh.position.copy(p); f.mesh.quaternion.copy(S.cam.quaternion); f.mesh.scale.setScalar(lerp(2.4, 0.4, ease.in(k)) * D.k * K); f.k = 0.3; } });
  await C.wait(0.2);
  const landed = C.hit();
  ring(S, p, 2 * D.k * K, { pal, face: 'cam', life: 0.35 }); flare(S, p, 1.1 * K, { pal, life: 0.25 });
  hitPost(C, p, 0.6); surgeHit(C, pal);
  if (G) { helix(S, C.dh, D.r + 0.6, 5, 1.2, pal, { n: 3, w: 0.22, r1: 2.5, glow: 0.6 }); decal(S, NC.bloom, C.dh, 4.5, pal, { life: 1.4, glow: 1 }); }
  if (!landed) { motes(S, p, 10, pal); await C.back(0.35); return; }
  const over = G ? 0.6 : 0.35;
  const t1 = lifeMotes(C, G ? 36 : 12, { fly: G ? 0.7 : 0.6, over, spread: G ? 4.5 : 3, lift: G ? 4.5 : 2.2, s: 0.55 * clamp(C.sz, 0.9, 1.3), pop: G ? 2.5 : 1, hover: 0.18 });
  await C.tw(t1, (k, t) => { C.D.c.wobble = 0.5 * (1 - t); C.lunge(lerp(0.6, -0.4, t)); }, ease.lin);
  heal(C, pal, K);
  if (G) { flowers(S, C.home, 10, C.a.r + 2.2, { s: 0.5, life: 2.4, inner: 0.6 }); scatter(S, C.mid(), 20, { geo: 'petal', sp: 6, s: 0.4 }); S.setDim(0, 3); }
  else scatter(S, C.mid(), 6, { sp: 3, s: 0.28 });
  await C.back(G ? 0.7 : 0.4, 0.25);
}

// ---------- Mega Drain ----------
async function megadrain(C) {
  const S = C.S, G = C.G, pal = NP.mega, A = C.a, D = C.d, K = G ? 1.8 : 1;
  surgeOn(C, pal); if (!G) S.setDim(0.25);
  if (G) wide(C, 6.5, { extra: 2 }); else two(C, { d: 1, bias: 0.5 });
  const ch = G ? 0.4 : 0.25; C.play('charge', ch);
  decal(S, NC.bloom, C.dh, (D.r + 1.3) * K, pal, { life: 1.6, glow: 0.9 });
  await C.windup(ch, 0.35);
  C.play('shoot', 1); C.lunge(0.8); snd('grass');
  // grasping tendrils of light coil up the target
  const from = C.target(), to = C.home.clone().setY(A.cy);
  const dur = G ? 1.0 : 0.8, R = (G ? 0.38 : 0.26) * clamp(C.sz, 0.9, 1.3);
  helix(S, C.dh, D.r + 0.5 * K, D.h + 0.8 * K, dur + 0.4, pal, { n: G ? 5 : 3, w: 0.2 * K, r1: D.r * 0.5, spin: -10, turns: 1.3 });
  gather(S, from, 24 * K, 2.5 * K, { pal, life: 0.22, over: 0.1 });
  await C.wait(0.18);
  const landed = C.hit();
  star(S, from, 1.3 * K, { pal, life: 0.22, glow: 0.8 }); ring(S, from, 2.6 * K, { pal, face: 'cam' });
  hitPost(C, from, 1.1); surgeHit(C, pal);
  if (!landed) { motes(S, from, 14, pal); S.setDim(0); await C.back(0.35); return; }
  snd('psychic');
  // the torrent: a pulsing core braided with side streams
  const travel = 0.28, total = dur + 0.3, arc = (G ? 3.5 : 1.8) * C.sz;
  const c1 = from.clone().lerp(to, 0.3).add(V(0.8, arc, 0)), c2 = from.clone().lerp(to, 0.7).add(V(-0.8, arc * 0.8, 0));
  const win = (f, dl = 0) => { f.win(ease.in(seg(f.t, dur, total)), ease.out(seg(f.t, dl, dl + travel))); f.ero = seg(f.t, dur, total) * 0.8; };
  const core = tube(S, 'life', { a: from, b: to, c1, c2, pal, life: total, r0: R * 1.3, r1: R * 0.7, bulge: R * 0.3, taper: 0.1, cap: 0.15, wob: [0.12 * K, 2, 12, 0.4], flow: [1, 0.18, 0.6, -2.5], mask: [0, 0.12, 0.1, 0.7], ext: [0.85, 3, 2.6, 0.7], glow: G ? 0.7 : 0.9, fn: (f) => { win(f); const pu = 1 + 0.2 * Math.sin(f.t * 22); f.rad(R * 1.3 * pu, R * 0.7 * pu); } });
  const ns = G ? 4 : 3;
  for (let i = 0; i < ns; i++) {
    const a = (i / ns) * TAU, o1 = V(Math.cos(a) * 3.2 * K, 1 + Math.abs(Math.sin(a)) * 2.5 * K + arc * 0.5, Math.sin(a) * 1.5), o2 = V(-Math.cos(a) * 2 * K, arc * 0.6, 0);
    band(S, 'life', { a: from.clone().add(rdir(D.r * 0.6)), b: to, c1: from.clone().lerp(to, 0.25).add(o1), c2: from.clone().lerp(to, 0.75).add(o2), pal, life: total, r: R * 0.6, taper: 0.3, cap: 0.2, round: 0, flow: [0.5, 0.15, 0, -2.5], mask: [1, 0.3, 0.2, 0.6], ext: [0.8, 2, 2.2, 0.7], glow: 0.8, fn: (f) => win(f, 0.04 * i) });
  }
  for (let i = 0; i < 2; i++) band(S, 'life', { a: from, b: to, c1, c2, pal, life: total, r: R * 0.35, taper: 0.3, cap: 0.3, round: 0, hel: [R * 3, R * 1.5, 2, i * 3.14], fn: (f) => { win(f); f.u.uHel.value.w = i * 3.14 + f.t * 12; } });
  // leaves riding the current
  const nl = cnt(G ? 30 : 12), riders = Array.from({ length: nl }, (_, i) => ({ o: i / nl, ph: rand(6), c: LEAVES[i % 3] }));
  props(S, 'leaf', 'leaf', nl, { life: total, fn: (P, t) => {
    const h = core.u.uWin.value;
    for (const r of riders) { const u = (r.o + t * 1.3) % 1; if (u < h.x || u > h.y) continue; core.at(u, _p); core.at(Math.min(1, u + 0.02), _t).sub(_p); const an = r.ph + t * 10; _p.x += Math.cos(an) * R * 2.5; _p.y += Math.sin(an) * R * 2.5; orient(_q, _t, UP, an); P.put(_p, _q, 0.35 * K * Math.sin(Math.PI * u), r.c[0], r.c[1], 0.5); }
  } });
  S.emit(dur, 40 * K, () => { const q = core.at(rand(0, core.u.uWin.value.y)); S.P.add(SH.glint, q.add(rdir(R * 2)), null, { c: pal[2], s: 0.2 * K, life: 0.35, I: 1.3 }); });
  glowAt(S, C.at(C.dist / 2), 6 * K, { pal, ground: true, life: total, glow: 0.35 });
  for (let i = 0; i < 3; i++) S.after(i * dur / 3, () => ring(S, from, 2 * K * D.k, { pal, face: C.dir, life: 0.35, w: 0.2 }));
  await C.wait(travel);
  heal(C, pal, G ? 1.8 : 1.1);
  flowers(S, C.home, G ? 12 : 6, A.r + (G ? 2.6 : 1.1), { s: (G ? 0.55 : 0.42) * clamp(A.k, 0.9, 1.3), life: 2.4, over: 0.5, inner: 0.65 });
  if (G) { lifeMotes(C, 16, { fly: 0.6, over: 0.3, spread: 4, lift: 4, s: 0.45, pal }); rays(S, to, 5, pal, { life: 1, glow: 0.6 }); }
  await C.tw(dur - travel, (k, t) => { C.D.c.wobble = 0.7; C.lunge(-0.5 + Math.sin(t * 20) * 0.1); S.light(to, pal[1], 80); if (G) C.o.position.y = 0.8 * ease.out(t); }, ease.lin);
  scatter(S, to, 10 * K, { geo: 'petal', sp: 4 * K, s: 0.3 * K });
  S.setDim(0, 3);
  await C.back(G ? 0.5 : 0.3);
}

// ---------- Razor Leaf ----------
async function razorleaf(C) {
  const S = C.S, G = C.G, pal = NP.grass, A = C.a, D = C.d, K = G ? 1.6 : 1;
  surgeOn(C, pal);
  close(C, C.A, G ? 5 : (A.r + 1.6) * 1.15, { lift: G ? 0.8 : 0.3, ang: 1.1 });
  const ch = G ? 0.6 : 0.4, fly = G ? 0.36 : 0.3, over = G ? 0.55 : 0.36, thru = 0.18;
  C.play('charge', ch); snd('rustle');
  const n = G ? cnt(54) : Math.max(8, cnt(14)), size = 0.95 * clamp(C.sz, 0.95, 1.3) * (G ? 1.3 : 1);
  const ctr = C.home.clone().setY(A.cy + (G ? 1.5 : 0.3));
  const L = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU * (G ? 3 : 1), fan = (i / (n - 1) - 0.5) * 2;
    // hovering fan above and around the attacker
    const hold = G ? ctr.clone().add(V(Math.cos(a) * (2 + (i / n) * 1.8), -1.5 + (i / n) * 4, Math.sin(a) * (2 + (i / n) * 1.8)))
      : ctr.clone().addScaledVector(C.dir, fan * (A.r + 1.0) - 0.2).add(V((i % 2 ? 0.5 : -0.5) + fan * 0.4, A.h * 0.45 + 0.9 - fan * fan * 0.9 + (i % 2) * 0.4, 0));
    const hit = C.target().add(V(rand(-0.6, 0.6) * D.r, rand(-0.3, 0.4) * D.h, 0));
    const ctl = hold.clone().lerp(hit, 0.5).add(V((i % 2 ? 1 : -1) * rand(1, 3) * K, rand(-0.3, 1.8) * K, 0));
    const end = hit.clone().add(hit.clone().sub(ctl).normalize().multiplyScalar(5)); end.y = Math.max(0.2, end.y);
    return { a, hold, hit, ctl, end, t0: ch + ((i * 7) % n) / n * over, c: LEAVES[i % 3], s: size * rand(0.85, 1.2), spin: rand(6), done: false };
  });
  L.sort((x, y) => x.t0 - y.t0);
  const total = ch + over + fly + thru;
  const pos = (l, t, out) => {
    if (t < l.t0) {
      const u = ease.out(seg(t, 0, ch)), an = l.a + (1 - u) * 7 + (G ? t * 6 : 0), rr = lerp(A.r * 0.6, A.r + 1.2, u);
      if (G) { const dx = l.hold.x - ctr.x, dz = l.hold.z - ctr.z, c = Math.cos(t * 5), s = Math.sin(t * 5); _n.set(ctr.x + dx * c - dz * s, l.hold.y, ctr.z + dx * s + dz * c); return out.set(ctr.x + Math.cos(an) * rr, 0.2, ctr.z + Math.sin(an) * rr).lerp(_n, u); }
      return out.set(ctr.x + Math.cos(an) * rr, lerp(0.2, l.hold.y, u), ctr.z + Math.sin(an) * rr).lerp(l.hold, seg(u, 0.5, 1));
    }
    const u = (t - l.t0) / fly;
    if (u <= 1) { if (!l.from) l.from = pos(l, l.t0 - 1e-4, V()); return qbez(l.from, l.ctl, l.hit, u, out); }
    return out.lerpVectors(l.hit, l.end, Math.min(1, ((u - 1) * fly) / thru));
  };
  const nxt = V(), dir = V();
  let hits = 0;
  props(S, 'blade', 'leaf', n, { life: total, fn: (P, t) => {
    for (const l of L) {
      const u = t - l.t0; if (u > fly + thru) continue;
      pos(l, t, _p);
      const g = outBack(seg(t, 0, 0.15)) * (1 - seg(u, fly + thru * 0.5, fly + thru));
      if (u < 0) { dir.set(Math.cos(l.spin + t * 3), 0.6, Math.sin(l.spin + t * 3)).lerp(_t.copy(C.dir).setY(0.3), seg(t, ch * 0.6, ch)); orient(_q, dir, toCam(S, _p, _n), Math.sin(t * 8 + l.spin) * 0.6); }
      else { pos(l, t + 0.01, nxt); dir.subVectors(nxt, _p); orient(_q, dir, toCam(S, _p, _n), Math.sin(t * 30 + l.spin) * 0.7); }
      P.put(_p, _q, l.s * g, l.c[0], l.c[1], u < 0 ? 0.3 : 0.6, 0, l.spin);
      if (u >= fly && !l.done) {
        l.done = true; hits++;
        if (hits === 1) { C.hit(); star(S, l.hit, 1.3 * K, { pal, life: 0.22, glow: 0.7 }); hitPost(C, l.hit); surgeHit(C, pal); }
        C.D.c.wobble = 0.9;
        if (hits % (G ? 4 : 2) === 1) { slash(S, towardCam(S, l.hit, 0.5), 1.3 * D.k * K, { pal, roll: rand(TAU), span: 1.6, w: 0.16, life: 0.28, flip: hits % 4 === 1 }); if (hits % 4 === 1) snd('grass'); }
        sparks(S, l.hit, 4, 10, { pal, dir: C.dir });
      }
    }
  } });
  sprites(S, n, { life: total, order: 5, fn: (B, t) => {
    for (const l of L) { const u = t - l.t0; if (u < 0.02 || u > fly + thru) continue; pos(l, t, _p); pos(l, t - 0.02, nxt); dir.subVectors(_p, nxt).normalize(); B.trail(SP.streak, _p, dir, 2.2 * K, 0.14 * K, pal[1], G ? 0.55 : 0.8, G ? 0.6 : 1); }
  } });
  helix(S, C.home, A.r + 0.6, A.h + (G ? 5 : 1), ch + 0.3, pal, { n: G ? 5 : 2, w: 0.12 * K, spin: 12, glow: 0.6 });
  await C.windup(ch, 0.35);
  C.play('shoot', 0.7); C.lunge(1); snd('whoosh');
  if (G) wide(C, 8, { bias: 0.55, extra: 4 }); else two(C, { d: 1, bias: 0.5 });
  for (let i = 0; i < (G ? 8 : 4); i++) { const l = L[Math.floor((i / (G ? 8 : 4)) * n)]; streak(S, l.hold, l.end, { c1: l.ctl, pal, r: 0.1 * K, life: l.t0 - ch + fly + 0.3, delay: l.t0 - ch, len: 0.5, ease: ease.lin, glow: 0.7 }); }
  await C.wait(fly + over);
  scatter(S, C.target(), 12 * K, { sp: 6, s: 0.3, dir: C.dir });
  if (G) {
    // the storm gathers into a cyclone of blades
    const H = 8, dur = 1.1, m = cnt(60);
    helix(S, C.dh, D.r + 0.8, H, dur, pal, { n: 5, w: 0.28, r1: 4, spin: 13, glow: 0.6 });
    const cy = Array.from({ length: m }, (_, i) => ({ a: rand(TAU), y: rand(0, 1), c: LEAVES[i % 3], s: rand(0.8, 1.6) }));
    props(S, 'blade', 'leaf', m, { life: dur, fn: (P, t, k) => { for (const c of cy) { const y = (c.y + t * 0.8) % 1, an = c.a + t * 11, rr = lerp(D.r + 0.6, 4.2, y) * (0.5 + 0.5 * ease.out(seg(k, 0, 0.3))); _p.set(C.dh.x + Math.cos(an) * rr, y * H, C.dh.z + Math.sin(an) * rr); orient(_q, dir.set(-Math.sin(an), 0.4, Math.cos(an)), _n.set(Math.cos(an), 0.3, Math.sin(an))); P.put(_p, _q, c.s * env(k, 0.15, 0.3), c.c[0], c.c[1], 0.45); } } });
    for (let i = 0; i < 5; i++) S.after(i * 0.1, () => { slash(S, C.target().add(rdir(1)), 3.5, { pal, roll: i * 1.3, w: 0.25, span: 3, flip: !!(i % 2) }); S.shake(0.5); });
    S.setDim(0, 2.5);
    const r0 = C.drot0.y;
    await C.tw(0.8, (k, t) => { if (C.landed) { C.D.c.obj.position.y = Math.sin(Math.PI * t) * 2; C.D.c.obj.rotation.y = r0 + ease.io(t) * TAU * 2; } }, ease.lin);
    scatter(S, C.target().setY(3), 30, { sp: 9, s: 0.5, r: 2, life: 1.8 });
  } else await C.wait(0.15);
  await C.back(0.25);
}

// ---------- Seed Flare ----------
// A blossom of petals around a centre. st: { p, n (facing), r, open, spin, a }
function blossom(S, st, life, o = {}) {
  const layers = o.layers || [[8, 1, 0], [6, 0.72, 0.4]], cols = o.cols || [[0xff6a9a, 0xffe0ea], [0xffb040, 0xfff6c0]];
  const n = layers.reduce((s, l) => s + l[0], 0), base = Q(), d = V();
  return props(S, 'petal', 'petal', n, { life, fn: (P) => {
    if (st.r < 0.01) return;
    orient(base, st.n, Math.abs(st.n.y) > 0.9 ? V(1, 0, 0) : UP);
    layers.forEach(([m, sc, off], li) => {
      for (let i = 0; i < m; i++) {
        const a = (i / m) * TAU + off + st.spin * (li % 2 ? -1 : 1), op = clamp(st.open - li * 0.1, 0, 1.3);
        d.set(Math.cos(a) * (0.35 + op), lerp(1.6, 0.35 + li * 0.3, Math.min(1, op)) - Math.max(0, op - 1), Math.sin(a) * (0.35 + op)).applyQuaternion(base);
        orient(_q, d, st.n);
        P.put(st.p, _q, st.r * sc, cols[li % cols.length][0], cols[li % cols.length][1], o.glow ?? 0.5, st.ero || 0, i * 0.1);
      }
    });
  } });
}

async function seedflare(C) {
  const S = C.S, G = C.G, pal = NP.flare, A = C.a, D = C.d, K = G ? 1.6 : 1;
  S.setDim(G ? 0.75 : 0.5); if (G) S.setVig(0.5);
  const ch = G ? 0.85 : 0.7, fly = 0.4, fuse = 0.25;
  const R = 0.75 * K * clamp(C.sz, 1, 1.3);
  const src = C.at(0.6, 0, A.h + 1.3 * K + (G ? 1 : 0)), dst = C.target().setY(Math.max(D.cy + 0.4, 1.6 * K));
  close(C, C.A, (src.y + R * 2.5) * 0.62, { h: -0.2, fov: 46 });
  C.play('charge', ch); snd('grass');
  const st = { p: src.clone(), n: V(), r: 0, open: 0, spin: 0, seed: 0, glow: 0.3 };
  const life = ch + fly + fuse + 0.05;
  const bl = blossom(S, st, life, { layers: G ? [[10, 1, 0], [8, 0.75, 0.3], [6, 0.5, 0.1]] : undefined });
  const sd = props(S, 'seed', 'seed', 1, { life, fn: (P, t, k, dt) => {
    toCam(S, st.p, st.n); st.n.y = st.n.y * 0.5 + 0.2; st.n.normalize(); st.spin += dt * 2.5;
    orient(_q, UP, C.dir, t * 6); P.put(_p.copy(st.p).addScaledVector(st.n, R * 0.3), _q, st.seed, 0x3a8a40, 0xd8f060, st.glow);
  } });
  rays(S, () => st.p, R * 5, pal, { life, glow: 0.7 });
  decal(S, NC.bloom, C.home, (A.r + 1.8) * K, pal, { life: ch + 0.5, glow: 1 });
  helix(S, C.home, A.r + 0.7, src.y, ch + 0.2, pal, { n: 3, w: 0.16 * K, r1: 0.4 });
  gather(S, src, 40 * K, 3.5 * K, { pal, over: ch * 0.6, s: 0.05 });
  // motes drawn up out of the meadow
  burst(S, 30 * K, ch + 0.2, (B, i) => { const a = rand(TAU), d = rand(2, 5) * K, p0 = C.home.clone().add(V(Math.cos(a) * d, 0.2, Math.sin(a) * d)), T = 0.45; B.add(SP.mote, p0, src.clone().sub(p0).divideScalar(T), { c: i % 3 ? pal[2] : 0xffa0c0, s: 0.18 * K, s1: 0.08, life: T, delay: rand(0, ch - 0.3) }); });
  await C.tw(ch, (k, t) => { st.seed = R * 1.3 * outBack(seg(t, 0, 0.5)); st.r = R * 2.2 * ease.out(seg(t, 0.15, 0.8)); st.open = ease.out(seg(t, 0.3, 1)); st.glow = 0.3 + t; C.lunge(-k); C.o.position.y = (G ? 1 : 0.3) * k; C.A.c.flash?.(pal[1], 0.2 * k); S.light(src, pal[2], 120 * k); S.shake(0.06 * k); }, ease.out);
  C.A.c.flash?.(); C.play('shoot', 0.7); C.lunge(1.1); snd('whoosh');
  wide(C, G ? 9 : 6.5, { bias: 0.62, back: 0.3, extra: G ? 7 : 5 });
  const ctl = src.clone().lerp(dst, 0.5).add(V(0, 2.5 * K, 0));
  for (let i = 0; i < 3; i++) streak(S, src, dst, { c1: ctl, pal: i ? pal : [0xc03070, 0xff70a0, 0xffc0d8, 0xffffff], r: 0.25 * K, life: fly + 0.4, len: 0.7, hel: [R, R * 1.4, 1.2, i * 2.1], ease: ease.io });
  await C.tw(fly, (k) => { qbez(src, ctl, dst, k, st.p); st.open = 1 - k * 0.8; st.r = R * 2.2 * (1 - 0.4 * k); }, ease.io);
  // hush before the burst
  gather(S, dst, 30, 4 * K, { pal, life: fuse, s: 0.06 }); snd('psychic');
  await C.tw(fuse, (k, t) => { st.glow = 1.3 + k * 2; st.seed = R * 1.3 * (1 + 0.15 * Math.sin(t * 30)) * (1 - 0.3 * k); st.r = R * 1.3 * (1 - k); }, ease.in);
  bl.kill(); sd.kill();

  C.hit(); snd('bighit');
  const E = (G ? 1.4 : 1) * clamp(D.k, 1, 1.25);
  S.post({ impact: G ? 0.5 : 0, flash: G ? 0.4 : 0.25, col: 0xf4ffd0, blur: 0.8, ab: 0.7, shock: 1, at: dst }); S.shake(G ? 1.5 : 1);
  S.grassWave(C.dh, 18 * E, 1.2); S.light(dst, pal[2], 250);
  flare(S, dst, 3 * E, { pal, life: 0.3, sx: 2, glow: 1.0 });
  star(S, dst, 2.6 * E, { pal, life: 0.25, n: 14, glow: 0.9 });
  rays(S, dst, 9 * E, pal, { life: 1.2, glow: 0.6 });
  // arcs of light flung out in every direction
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, o = V(Math.cos(a), 0, Math.sin(a)), e = C.dh.clone().addScaledVector(o, 6 * E).setY(0.2); streak(S, dst, e, { c1: dst.clone().addScaledVector(o, 3 * E).add(V(0, 3.5 * E, 0)), pal, r: 0.3 * E, life: 0.7, len: 0.6, delay: (i % 2) * 0.05 }); }
  for (let i = 0; i < 3; i++) S.after(i * 0.1, () => { groundRing(S, C.dh, (6 + i * 3.5) * E, { pal, life: 0.8, w: 0.15, glow: 0.9 }); if (i < 2) ring(S, dst, (4 + i * 2.5) * E, { pal, face: 'cam', life: 0.5, w: 0.18, glow: 0.8 }); });
  pillar(S, C.dh, 1.3 * E, 10, { pal, life: 0.9, glow: 0.7 });
  // rings of giant petals thrown outward
  const face = toCam(S, dst), basis = orient(Q(), face, UP), rings3 = [[12, 1, 0xff5a90, 0xffd0e0], [9, 0.72, 0xffa830, 0xfff0b0], [12, 1.25, 0x40c060, 0xc8ff90]];
  const pd = V(), pn = V();
  props(S, 'petal', 'petal', 33, { life: 1.0, fn: (P, t, k) => rings3.forEach(([m, sc, c0, c1], li) => {
    const u = seg(t, li * 0.06, 0.85 + li * 0.07); if (u <= 0 || u >= 1) return;
    const e = ease.out(u);
    for (let i = 0; i < m; i++) {
      const a = (i / m) * TAU + li * 0.3 + e * (li % 2 ? -0.6 : 0.6);
      pd.set(Math.cos(a), Math.sin(a), 0.25 - li * 0.3).applyQuaternion(basis);
      _p.copy(dst).addScaledVector(pd, (0.6 + 3.2 * e) * sc * E).addScaledVector(face, -0.8 - li * 0.3);
      orient(_q, pd, pn.copy(face), Math.sin(i * 3 + t * 6) * 0.5);
      P.put(_p, _q, 2.0 * sc * E * outBack(seg(u, 0, 0.25)) * (1 - 0.5 * seg(u, 0.5, 1)), c0, c1, 0.35, seg(u, 0.6, 1), i * 0.13);
    }
  }) });
  decal(S, NC.bloom, C.dh, 6 * E, pal, { life: 1.6, glow: 0.9 });
  scatter(S, dst, 50 * E, { geo: 'petal', sp: 13 * E, s: 0.65 * E, life: 2.4, r: 1, glow: 0.4, up: 4 });
  scatter(S, dst, 16 * E, { sp: 10 * E, s: 0.45, life: 2 });
  sparks(S, dst, 60, 26, { pal, s: 0.07, l: 1.6 });
  motes(S, dst, 40, pal, { r: 4 * E, sp: 4, s: 0.25, life: 1.8, over: 0.6 });
  flowers(S, C.dh, G ? 16 : 10, 5.5 * E, { s: 0.5 * E, life: 3.2, over: 0.5, inner: 0.55 });
  if (G) helix(S, C.dh, 2.5, 10, 1.3, pal, { n: 4, w: 0.3, r1: 4.5, glow: 0.7 });
  S.setDim(0, 2);
  const y0 = C.o.position.y;
  await C.tw(G ? 1.1 : 0.85, (k, t) => { C.o.position.y = y0 * (1 - k); C.lunge(1 - k); if (C.landed) C.D.c.obj.position.y = Math.sin(Math.PI * seg(t, 0, 0.7)) * (G ? 2 : 0.8); }, ease.io);
}

export const GRASS = { vinewhip, absorb, megadrain, razorleaf, seedflare };
