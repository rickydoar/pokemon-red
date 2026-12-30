import { ring, groundRing, star, flare, glowAt, scorch, sparks, glints, gather, dust, streak, pillar } from '../../../kit.js';
import { tube, band, strands, props, sprites, orient, SP, NC } from '../../nature/core.js';
import { NP, LEAVES, scatter, flowers, burst, motes, helix, decal, heal } from '../../nature/common.js';
import { ribbon, R as RB, PROF, helix as rhelix, line, basis } from '../../mind/ribbons.js';
import { orb, lotus, lightColumn } from '../../mind/solids.js';
import { wave, rays, glow, glintLine, burst as jag } from '../../mind/cards.js';
import { fissure } from '../../earth/cards.js';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, snd, SPAL, hull, body, shoot, shotA, shot2, dolly, env, outBack, Q, bez, around, zk, flashA, flashD, hold, charge, strike, toss, toCam, camAngle, _p, _d, _n, _q } from './common.js';
import { SK, SV, scard, vol, shaft } from './mats.js';

// ---------- Giga Drain: roots seize the target and a great bloom drinks it dry ----------
async function gigadrain(C) {
  const S = C.S, G = C.G, pal = SPAL.giga, A = C.a, D = C.d, z = zk(C), K = G ? 1.45 : 1;
  charge(C, pal, 0.4);
  const ch = 0.3, grip = 0.22, dur = G ? 1.0 : 0.9, travel = 0.3, arc = (G ? 4.2 : 3) * z;
  shot2(C, { pts: [C.at(C.dist / 2, 0, arc + 2.5), ...hull(C.dh, D.r + 1.5 * K, 0, D.h + 1.5), ...hull(C.home, A.r + 1.2, 0, A.h + 1.5 * K)], yaw: 1.15, pitch: 0.12, fov: 44 });
  C.play('charge', ch); snd('rustle');
  decal(S, NC.bloom, C.dh, (D.r + 1.8) * K, pal, { life: ch + grip + dur + 0.3, glow: 1 });
  decal(S, NC.bloom, C.home, (A.r + 1.4) * K, pal, { life: ch + grip + dur + 0.5, glow: 0.8 });
  await C.windup(ch, 0.35, (k) => flashA(C, pal[1], 0.15 * k));
  flashA(C); C.play('shoot', 1.2); C.lunge(0.8); snd('grass');

  // thorny roots coil up around the target
  const nv = G ? 7 : 5, vl = grip + dur + 0.3, R = Math.min(D.r, 2) + 0.3;
  const vines = strands(S, 'vine', nv, { segs: 32, pal: NP.vine, life: vl, glow: 0.35, fn: (B, t) => {
    for (let i = 0; i < nv; i++) {
      const g = ease.out(seg(t, i * 0.02, grip + i * 0.02)) * (1 - ease.in(seg(t, vl - 0.3, vl))), a0 = (i / nv) * TAU, squeeze = 1 - 0.12 * Math.sin(t * 14) * seg(t, grip, grip + 0.2);
      B.set(i, (s, out) => {
        const u = s * Math.max(g, 0.01), a = a0 + u * 3.6, rr = lerp(R + 1.3 * K, R * 0.85, ease.out(seg(u, 0, 0.4))) * squeeze * (1 - 0.35 * seg(u, 0.6, 1));
        out.set(C.dh.x + Math.cos(a) * rr, -0.1 + u * (D.h * 0.95 + 0.2), C.dh.z + Math.sin(a) * rr);
        return 0.17 * z * K * (1 - s * 0.8) * Math.min(1, g * 5);
      }, (s) => Math.max(0, 1 - Math.abs(((t * 1.8 + i * 0.3) % 1.3) - s) * 5) * 0.8);
    }
  } });
  props(S, 'leaf', 'leaf', nv * 4, { life: vl, fn: (P, t) => {
    const g = outBack(seg(t, 0.1, 0.35)) * (1 - seg(t, vl - 0.35, vl - 0.1));
    for (let i = 0; i < nv * 4; i++) { vines.B.at(i % nv, 0.2 + Math.floor(i / nv) * 0.2, _p, _d); _n.set(_p.x - C.dh.x, 0.8, _p.z - C.dh.z); orient(_q, _n, UP, i); const c = LEAVES[i % 3]; P.put(_p, _q, 0.5 * z * K * g, c[0], c[1], 0.3); }
  } });
  dust(S, C.dh, 8, { r: R + 1, sp: 3 });
  await C.wait(grip);
  const from = C.target(), to = C.home.clone().setY(A.cy + (G ? 0.6 : 0));
  const landed = strike(C, from, pal, 1.2);
  star(S, from, 1.4 * K, { pal, life: 0.22, glow: 0.8 }); ring(S, from, 2.8 * K, { pal, face: 'cam' });
  if (!landed) { motes(S, from, 16, pal); S.setDim(0); await C.back(0.4); return; }
  snd('psychic');

  // life is drawn up out of the target in a fountain, then pours home
  const total = dur + 0.3, W = 0.36 * z * K;
  const c1 = from.clone().addScaledVector(C.dir, -0.5).setY(from.y + arc * 1.3), c2 = to.clone().addScaledVector(C.dir, 1.5).setY(to.y + arc * 1.1);
  const win = (f, dl = 0) => { f.win(ease.in(seg(f.t, dur, total)), ease.out(seg(f.t, dl, dl + travel))); f.ero = seg(f.t, dur, total) * 0.8; };
  tube(S, 'life', { a: from, b: to, c1, c2, pal, life: total, r0: W * 1.5, r1: W * 0.7, bulge: W * 0.3, taper: 0.1, cap: 0.15, wob: [0.12, 2, 12, 0.4], flow: [1, 0.18, 0.6, -2.5], mask: [0, 0.12, 0.1, 0.7], ext: [0.85, 4, 2.6, 0.8], glow: 0.9, fn: (f) => { win(f); const pu = 1 + 0.2 * Math.sin(f.t * 20); f.rad(W * 1.5 * pu, W * 0.7 * pu); } });
  const ns = G ? 6 : 4;
  for (let i = 0; i < ns; i++) {
    const a = (i / ns) * TAU, o = V(Math.cos(a), 0, Math.sin(a));
    band(S, 'life', { a: from.clone().addScaledVector(o, D.r * 0.6), b: to, c1: c1.clone().addScaledVector(o, 3 * K), c2: c2.clone().addScaledVector(o, -2 * K), pal, life: total, r: W * 0.55, taper: 0.3, cap: 0.2, round: 0, flow: [0.5, 0.15, 0, -2.5], mask: [1, 0.3, 0.2, 0.6], ext: [0.8, 3, 2.2, 0.7], glow: 0.8, fn: (f) => win(f, 0.04 * i) });
  }
  // a river of big life orbs spiralling along the stream
  const N = cnt(G ? 40 : 24), { X, Y } = basis(from, to), prev = V();
  const M = Array.from({ length: N }, (_, i) => ({ d: (i / N) * (dur - 0.25), ph: rand(TAU), r: rand(0.6, 1.6) * K, s: rand(0.35, 0.6) * z * K, c: pal[1 + (i % 2)], fly: rand(0.4, 0.55) }));
  const at = (m, u, out) => { bez(from, c1, c2, to, u, out); const a = m.ph + u * 9, r = m.r * Math.sin(Math.PI * u) + D.r * 0.5 * (1 - u); return out.addScaledVector(X, Math.cos(a) * r).addScaledVector(Y, Math.sin(a) * r); };
  sprites(S, N * 2, { life: total + 0.3, fn: (B, t) => {
    for (const m of M) {
      const u = (t - m.d) / m.fly; if (u <= 0 || u >= 1) continue;
      const e = u * u * (1.5 - 0.5 * u); at(m, e, _p); at(m, Math.max(0, e - 0.05), prev);
      const g = outBack(seg(u, 0, 0.2)) * (1 - 0.6 * seg(u, 0.85, 1));
      _d.subVectors(_p, prev); const L = _d.length();
      if (L > 0.01) B.trail(SP.streak, _p, _d.divideScalar(L), Math.min(1.6, L * 2), m.s * 0.35 * g, m.c, 0.8, 1);
      B.put(SP.orb, _p, m.s * g, m.c, 1, 1.1);
    }
  } });
  helix(S, C.dh, R + 0.6, D.h + arc * 0.7, dur + 0.2, pal, { n: 3, w: 0.2 * K, r1: 0.4, spin: -11, turns: 1.4 });
  for (let i = 0; i < 3; i++) wave(S, from, 0.6 * Math.min(D.k, 1.3), { pal, r0: 3.5, ease: ease.in, life: 0.3, delay: i * 0.2, w: 0.04 });
  glowAt(S, C.at(C.dist / 2), 7 * K, { pal, ground: true, life: total, glow: 0.4 });
  await C.tw(travel, (k) => { C.D.c.wobble = 0.8; flashD(C, pal[1], 0.3 * k); }, ease.lin);

  // the drinker blooms
  heal(C, pal, G ? 1.8 : 1.3);
  lotus(S, C.home, (A.r + 1.3) * K, (A.h * 0.9 + 0.6) * K, 1.4, { pal, glow: 1 });
  rays(S, to, 4.5 * K, 1.1, { pal, glow: 0.6 });
  flowers(S, C.home, G ? 14 : 8, A.r + 1.8 * K, { s: 0.5 * z, life: 2.6, over: 0.5, inner: 0.6 });
  if (G) { lightColumn(S, C.home, A.r + 1, 12, 1.3, { pal }); helix(S, C.home, A.r + 1, 8, 1.2, pal, { n: 4, w: 0.28, r1: A.r + 2.5 }); }
  await C.tw(dur - travel, (k, t) => { C.D.c.wobble = 0.7; flashD(C, pal[1], 0.3 * (1 - t)); C.lunge(-0.5 + Math.sin(t * 20) * 0.1); C.o.position.y = (G ? 0.6 : 0.2) * ease.out(t); S.light(to, pal[1], 100); }, ease.lin);
  flashD(C, pal[1], 0);
  scatter(S, to, 14 * K, { geo: 'petal', sp: 5 * K, s: 0.35 * K, glow: 0.3 });
  scatter(S, from, 8, { sp: 3, s: 0.3, cols: [[0x8a7a30, 0xc0a050]] });
  S.setDim(0, 3);
  await C.back(0.35);
}

// ---------- Petal Dance: a whirling dance whips up a storm of blossoms ----------
const BLOOM = [[0xff3c78, 0xffa8c4], [0xff6a9a, 0xffe0ea], [0xe8285a, 0xff90a8], [0xffc0d8, 0xffffff]];

function blossom(S, st, life, o = {}) {
  const layers = o.layers || [[8, 1, 0], [6, 0.7, 0.5]], n = layers.reduce((s, l) => s + l[0], 0), base = Q(), d = V();
  return props(S, 'petal', 'petal', n, { life, fn: (P) => {
    if (st.r < 0.01) return;
    orient(base, st.n, Math.abs(st.n.y) > 0.9 ? _n.set(1, 0, 0) : UP);
    layers.forEach(([m, sc, off], li) => {
      for (let i = 0; i < m; i++) {
        const a = (i / m) * TAU + off + st.spin * (li % 2 ? -1 : 1);
        d.set(Math.cos(a) * (0.3 + st.open), lerp(1.6, 0.25 + li * 0.3, st.open), Math.sin(a) * (0.3 + st.open)).applyQuaternion(base);
        orient(_q, d, st.n); const c = BLOOM[(li * 2 + (i % 2)) % 4];
        P.put(st.p, _q, st.r * sc, c[0], c[1], 0.4, st.ero || 0, i * 0.1);
      }
    });
  } });
}

async function petaldance(C) {
  const S = C.S, G = C.G, pal = SPAL.petal, A = C.a, D = C.d, z = zk(C), K = G ? 1.45 : 1;
  charge(C, pal, 0.3);
  const dance = 0.6, fly = 0.45, over = 0.4, swirl = 0.5, total = dance + fly + over + swirl;
  const H = Math.max(3.6, D.h + 1.6) * K, R0 = A.r + 1.3, R1 = D.r + 0.5 * K;
  shotA(C, { pad: 1.8 * K, lift: 1.6 * K, orbit: -0.25, fov: 46 });
  snd('rustle'); snd('grass');
  decal(S, NC.bloom, C.home, (R0 + 1.2) * K, pal, { life: dance + 0.6, glow: 0.9 });
  flowers(S, C.home, G ? 12 : 7, R0 + 1.2, { s: 0.45 * z, life: 2.4, cols: BLOOM, inner: 0.7 });

  // one great flower opens behind the dancer
  const ca = camAngle(S, C.home);
  const fl = { p: around(C.home, ca + Math.PI, A.r + 0.6, A.cy + 0.5 * K), n: V(Math.cos(ca), 0.15, Math.sin(ca)).normalize(), r: 0, open: 0, spin: 0, ero: 0 };
  const FR = (Math.max(A.h, A.r * 1.6) * 0.9 + 0.8) * K;
  const flower = blossom(S, fl, dance + 0.1, { layers: G ? [[10, 1, 0], [8, 0.75, 0.4], [6, 0.5, 0.1]] : undefined });

  // every petal: orbit the dancer, stream across in a braid, then whirl around the target
  const N = cnt(G ? 170 : 120), a0 = C.home.clone().setY(A.cy), b0 = C.target();
  const { X, Y } = basis(a0, b0);
  const P0 = Array.from({ length: N }, (_, i) => ({ a: rand(TAU), y: rand(0, 1), r: rand(0.85, 1.25), t0: dance + (i / N) * over, lane: i % 3, s: rand(0.34, 0.56) * z * (G ? 1.2 : 1), c: BLOOM[i % 4], ph: rand(TAU), w: rand(6, 12) }));
  // petals gather in three rising strands so the dancer stays in view
  const orbitA = (q, t, out) => { const g = ease.out(seg(t, 0, dance)), a = q.lane * 2.09 + q.y * 4 + t * 8 + (q.a - 3.14) * 0.12, r = (R0 + q.y * 0.6) * q.r * (0.8 + 0.2 * K) * (0.7 + 0.3 * g); return out.set(C.home.x + Math.cos(a) * r, 0.15 + q.y * (A.h + 1.0 * K) * g, C.home.z + Math.sin(a) * r); };
  const orbitD = (q, t, out) => { const y = (q.y + t * 0.9) % 1, a = q.a + t * 11, r = R1 * q.r * (0.8 + y * 0.7); return out.set(C.dh.x + Math.cos(a) * r, 0.2 + y * H, C.dh.z + Math.sin(a) * r); };
  const braid = (lane, u, t, out, r = 1) => { out.lerpVectors(a0, b0, u); const e = Math.sin(Math.PI * u), a = lane * 2.09 + u * 7 - t * 6; out.y += e * 1.2 * K; return out.addScaledVector(X, Math.cos(a) * e * 1.0 * K * r).addScaledVector(Y, Math.sin(a) * e * 0.9 * K * r); };
  const tmp = V(), tmp2 = V();
  props(S, 'petal', 'petal', N, { life: total + 0.3, fn: (P, t) => {
    const out = seg(t, total - 0.15, total + 0.3);
    for (const q of P0) {
      const u = (t - q.t0) / fly;
      if (u < 0) orbitA(q, t, _p);
      else if (u < 1) { orbitA(q, q.t0, tmp); braid(q.lane, u, t, _p, q.r); _p.lerp(tmp, 1 - seg(u, 0, 0.25)); _p.lerp(orbitD(q, t, tmp2), seg(u, 0.75, 1)); }
      else { orbitD(q, t, _p); _p.x += (_p.x - C.dh.x) * out * 1.5; _p.z += (_p.z - C.dh.z) * out * 1.5; }
      const an = q.ph + t * q.w;
      orient(_q, _d.set(Math.cos(an), Math.sin(an * 0.7), Math.sin(an)), toCam(S, _p, _n), Math.sin(an) * 1.1);
      P.put(_p, _q, q.s * (u < 0 ? 0.75 : 1) * outBack(seg(t, q.y * 0.3, q.y * 0.3 + 0.2)) * (1 - out), q.c[0], q.c[1], 0.35, 0, q.ph, Math.sin(an) * 0.2);
    }
  } });
  helix(S, C.home, R0 * K, A.h + 1.5 * K, dance + 0.4, pal, { n: 3, w: 0.16 * K, r1: (R0 + 1) * K, spin: 11, glow: 0.7 });
  const r0 = C.rot0.y;
  await C.tw(dance, (k, t) => {
    fl.r = FR * ease.out(seg(t, 0, 0.5)); fl.open = ease.out(seg(t, 0.1, 0.8)); fl.spin = t * 2.5;
    C.o.rotation.y = r0 + ease.io(t) * TAU * 2; C.o.position.y = Math.abs(Math.sin(t * Math.PI * 3)) * 0.35;
  }, ease.lin);
  C.o.rotation.y = r0; flower.kill();
  scatter(S, fl.p, 10, { geo: 'petal', cols: BLOOM, sp: 5, s: 0.4 * z, r: FR * 0.6, glow: 0.3 });

  C.play('shoot', 0.9); C.lunge(1); snd('whoosh');
  shot2(C, { pts: [...hull(C.dh, R1 * 1.6, 0, H), C.at(C.dist / 2, 0, a0.y + 2.5 * K)], yaw: 1.1, pitch: 0.1, fov: 46 });
  for (let i = 0; i < (G ? 6 : 3); i++) ribbon(S, (u, out, r) => braid(i, u, r.t, out, i > 2 ? 1.5 : 1), { st: RB.silk, pal: i % 2 ? [0, 0xff90b8, 0xfff0f6] : pal, w: 0.45 * z * (G ? 1.2 : 1), life: fly + over + 0.3, delay: i * 0.04, n: 48, prof: PROF.leaf, twist: 1.5, I: 0.6, fn: (r, k, t) => { r.b = seg(t, 0, fly); r.a = seg(t, over, fly + over + 0.3); } });
  await C.wait(fly * 0.85);

  const p = C.target();
  strike(C, p, pal, 1.4); snd('grass');
  star(S, p, 1.6 * K, { pal, life: 0.25, glow: 0.7 }); ring(S, p, 3 * K, { pal, face: 'cam' });
  const rest = total - dance - fly * 0.85;
  helix(S, C.dh, R1, H, rest + 0.3, pal, { n: G ? 5 : 3, w: 0.18 * K, r1: R1 * 1.7, spin: 12, glow: 0.6 });
  decal(S, NC.bloom, C.dh, (R1 + 1.5) * K, pal, { life: rest + 0.6, glow: 0.9 });
  for (let i = 0; i < 4; i++) S.after(i * rest / 4, () => { wave(S, p.clone().setY(0.6 + i * H * 0.2), R1 * 1.8, { pal, face: UP, life: 0.4, w: 0.05 }); if (i % 2) snd('rustle'); });
  if (G) {
    const cb = camAngle(S, C.dh), big = { p: around(C.dh, cb + Math.PI, D.r + 1.5, 3), n: V(Math.cos(cb), 0.1, Math.sin(cb)).normalize(), r: 0, open: 0, spin: 0, ero: 0 };
    blossom(S, big, rest + 0.4, { layers: [[12, 1, 0], [9, 0.75, 0.3], [7, 0.5, 0.1]] });
    S.task(rest + 0.4, (k, dt, t) => { big.r = 3.6 * ease.out(seg(t, 0, 0.4)); big.open = ease.out(seg(t, 0.05, 0.5)); big.spin = t * 1.5; big.ero = seg(k, 0.7, 1); });
  }
  const d0 = C.drot0.y;
  await C.tw(rest, (k, t) => { C.lunge(1 - t); if (C.landed) { C.D.c.obj.position.y = Math.sin(Math.PI * t) * (G ? 2.2 : 1); C.D.c.obj.rotation.y = d0 + ease.io(t) * TAU * (G ? 2 : 1); C.D.c.wobble = 0.7; } }, ease.lin);
  scatter(S, p.clone().setY(H * 0.5), 40 * K, { geo: 'petal', cols: BLOOM, sp: 8 * K, s: 0.45 * z, r: 1.5, life: 2.2, glow: 0.3 });
  flowers(S, C.dh, G ? 12 : 6, R1 + 1.5, { s: 0.45 * z, life: 2.4, cols: BLOOM, inner: 0.7 });
  glints(S, p, 12, 2 * K, { pal, over: 0.5 });
  S.setDim(0, 3);
  await C.back(0.25);
}

// ---------- Solar Beam: drink in the sunlight, then loose it all ----------
async function solarbeam(C) {
  const S = C.S, G = C.G, pal = SPAL.sun, pal2 = SPAL.sunG, A = C.a, D = C.d, z = zk(C), K = G ? 1.45 : 1;
  charge(C, pal, 0.6); if (G) S.setDim(0.8);
  const ch = G ? 0.85 : 0.8, travel = 0.12, dur = G ? 1.0 : 0.9, R = 0.45 * z * K, lift = G ? 0.8 : 0;
  const src = C.at(Math.min(A.r, 1.8) * 0.7 + R, 0, Math.max(A.cy + A.h * 0.25, 1.3) + lift + 0.2);
  shotA(C, { pad: 1, lift: lift + 0.8, pts: hull(src, R * 3, src.y - R * 2, src.y + R * 3), pitch: -0.05, fov: 48, push: 0.12 });
  C.play('charge', ch); snd('heal');
  let g = 0.01, corona = 0;
  const life = ch + dur + 0.3;
  const core = hold(C, orb(S, { pal, life, glow: 1.2, order: 14, fn: (f, k, dt) => { f.mesh.position.copy(src); f.mesh.scale.setScalar(Math.max(0.01, g)); f.mesh.rotation.y += dt * 8; } }));
  hold(C, scard(S, SK.sun, src, () => (g / 0.3) * (0.55 + 0.3 * corona), { pal: [0xe8a010, 0xffd020, 0xfff080, 0xfffff4], life, glow: 0.9, order: 15, fn: (f) => { f.A.y = corona; f.op = Math.min(1, corona * 1.5); } }));
  hold(C, glow(S, src, () => g * 5 + 0.01, life, { pal, glow: 0.6, out: 0.9 }));
  // shafts of sunlight pour in from above
  for (let i = 0; i < (G ? 7 : 5); i++) {
    const a = (i / (G ? 7 : 5)) * TAU + 0.4, top = around(src, a, 4 + (i % 2) * 2, src.y + 11);
    shaft(S, top, src, 0.9 * K, ch + 0.15, { pal, spread: 0.35, glow: 0.9, alpha: 0.3, delay: i * 0.05 });
  }
  burst(S, 50 * K, ch + 0.1, (B, i) => {
    const d = rdir(1); d.y = Math.abs(d.y) * 0.9 - 0.2; const p0 = src.clone().addScaledVector(d, rand(3, 6) * K); p0.y = Math.max(0.2, p0.y); const T = rand(0.3, 0.45);
    B.add(SP.mote, p0, src.clone().sub(p0).divideScalar(T), { c: i % 3 ? pal[2] : pal2[1], s: 0.22 * K, s1: 0.08, life: T, delay: rand(0, ch - T) });
  });
  gather(S, src, 40 * K, 4 * K, { pal, over: ch * 0.7, s: 0.05 });
  decal(S, NC.bloom, C.home, (A.r + 1.8) * K, pal2, { life: life, glow: 0.9 });
  glowAt(S, C.home, 6 * K, { pal, ground: true, life, glow: 0.6 });
  for (let i = 0; i < 3; i++) wave(S, src, R * 1.2, { pal: i % 2 ? pal2 : pal, r0: 3.2, ease: ease.in, life: 0.3, delay: i * 0.2 });
  await C.windup(ch, 0.4, (k, t) => { g = R * ease.out(t); corona = ease.out(seg(t, 0.2, 1)); C.o.position.y = lift * k; flashA(C, pal[2], 0.25 * k); S.light(src, pal[2], 150 * k); S.shake(0.08 * t); });
  flashA(C);

  C.play('shoot', dur); C.lunge(1.2); snd('bighit'); snd('psychic');
  const b = C.front(0.2).addScaledVector(C.dir, 0.6), W = 0.85 * z * (G ? 1.3 : 1);
  dolly(C, [...body(C.A, 0.8, lift), ...hull(src, R * 2.5, src.y, src.y + R * 2.5), ...hull(C.dh, 2.4 * K, 0, Math.max(D.h + 1, 3) * (G ? 1.8 : 1))], { yaw: 1.15, pitch: 0.1, fov: 46, fill: 0.95 }, { yaw: 1.4, pitch: 0.12, fov: 44, fill: 0.98 }, dur + 0.4);
  const total = dur + 0.3;
  const envW = (t) => (1 + 0.6 * Math.exp(-t * 10)) * (1 - 0.8 * ease.in(seg(t, dur - 0.1, total)));
  [[1.35, pal2, -0.3, 0.55, 0.2], [1.0, pal, -0.3, 0.95, 0], [0.32, [pal[2], pal[3], 0xffffff, 0xffffff], 0.2, 0.9, 0]].forEach(([s, pl, heat, al, er], i) => {
    vol(S, SV.beam, { pal: pl, r: W * s, life: total, glow: 0.7, order: 11 + i, b: [1, 0.35, 0.08, 0.5], c: [heat, al, 0, 0], fn: (f) => { f.span(src, b); f.win(ease.in(seg(f.t, dur, total)), ease.out(seg(f.t, 0, travel * 1.3))); f.A.w = W * s * envW(f.t); f.ero = er + seg(f.t, dur, total) * 0.8; } });
  });
  const path = line(src, b);
  for (let i = 0; i < 2; i++) ribbon(S, rhelix(path, src, b, W * 1.0, W * 1.6, 1.4, i * 3.14, 12), { st: RB.line, pal: pal2, w: 0.1 * K, life: total, n: 56, prof: PROF.leaf, I: 1, fn: (r, k, t) => { r.b = ease.out(seg(t, 0, travel * 1.6)); r.a = seg(t, dur - 0.1, total); } });
  const T = b.clone().sub(src).normalize();
  for (let i = 0; i < 3; i++) wave(S, src.clone().lerp(b, 0.2 + i * 0.25), W * 1.7, { pal: i % 2 ? pal2 : pal, face: T, life: 0.35, delay: 0.05 + i * (dur / 4), w: 0.04 });
  glintLine(S, src, 5 * K, { pal, life: 0.4 });
  S.post({ flash: G ? 0.3 : 0.18, col: 0xfff8c0, blur: 0.5, at: src });
  glowAt(S, C.at(C.dist / 2), 8 * K, { pal, ground: true, life: total, glow: 0.6 });
  S.emit(dur, 60, () => S.P.add(SH.spark, _p.lerpVectors(src, b, rand(0.1, 0.8)).add(rdir(W * 1.5)), T.clone().multiplyScalar(18), { c: pal[2], c2: pal2[1], s: 0.05, life: 0.25, str: 0.05, I: 2 }));
  // leaves torn along in the wake
  const nl = cnt(16 * K), { X, Y } = basis(src, b);
  const riders = Array.from({ length: nl }, (_, i) => ({ o: i / nl, ph: rand(TAU), c: LEAVES[i % 3] }));
  props(S, 'leaf', 'leaf', nl, { life: total, fn: (P, t, k) => { for (const r of riders) { const u = (r.o + t * 1.6) % 1, an = r.ph + u * 6; _p.lerpVectors(src, b, u).addScaledVector(X, Math.cos(an) * W * 1.8).addScaledVector(Y, Math.sin(an) * W * 1.8); orient(_q, T, UP, an); P.put(_p, _q, 0.45 * z * Math.sin(Math.PI * u) * env(k, 0.2, 0.3), r.c[0], r.c[1], 0.6); } } });
  if (G) for (let i = 0; i < 4; i++) { // satellite lances
    const a = (i / 4) * TAU + 0.78, s0 = src.clone().add(V(Math.cos(a) * 3, Math.sin(a) * 2 + 1.5, 0)); s0.y = Math.max(1, s0.y);
    orb(S, { pal, life: dur, fn: (f, k) => { f.mesh.position.copy(s0); f.mesh.scale.setScalar(0.4 * env(k, 0.15, 0.2) + 0.01); } });
    streak(S, s0, b, { c1: s0.clone().lerp(b, 0.4).add(V(Math.cos(a) * 3, 1.5, 0)), pal, r: 0.35, life: dur, len: 1.2, delay: 0.05 * i, glow: 1.2 });
  }
  await C.wait(travel);

  strike(C, b, pal, 1.8); S.shake(1);
  if (G) S.setDim(0.7);
  const p = C.target(), E = K * clamp(D.k, 0.95, 1.4);
  jag(S, b, 2.0 * E, { pal, life: 0.25 });
  rays(S, p, 5 * E, dur + 0.3, { pal, glow: 0.5 });
  glow(S, p, 3 * E, dur, { pal, glow: 0.5, out: 0.7 });
  fissure(S, C.at(C.dist * 0.4), C.at(C.dist + 3), 1.2 * K, { pal, glow: 1.4, grow: 0.2, hold: dur, life: 3 });
  scorch(S, C.dh, 2.6 * E);
  for (let i = 0; i < 5; i++) S.after(i * (dur - travel) / 5, () => {
    wave(S, p, (2.2 + (i % 3) * 0.6) * E, { pal: i % 2 ? pal2 : pal, life: 0.4, w: 0.06 });
    sparks(S, b, 14, 16, { pal, dir: C.dir, spread: 1 });
    if (i % 2 === 0) { groundRing(S, C.dh, 5 * E, { pal, life: 0.5 }); dust(S, C.dh, 5, { dir: C.dir, sp: 6 }); }
  });
  if (G) lightColumn(S, C.dh, 2.2, 13, dur + 0.3, { pal });
  const from = C.o.position.clone();
  await C.tw(dur - travel, (k, t) => { g = R * (1.0 + Math.sin(t * 50) * 0.06); corona = 0.6; S.shake(0.25 * K); if (C.landed) C.D.c.wobble = 1; C.o.position.copy(from).addScaledVector(C.dir, -0.2); S.light(b, pal[2], 180); }, ease.lin);
  scatter(S, p, 16 * K, { sp: 8, s: 0.4, glow: 0.6 });
  motes(S, p, 24, pal, { r: 2.5 * E, sp: 3, s: 0.2, life: 1.4, over: 0.4 });
  if (G) { flare(S, p, 4, { pal, life: 0.4, sx: 1.8 }); pillar(S, C.dh, 2, 13, { pal: pal2, life: 0.8 }); }
  S.setDim(0, 3);
  const g0 = g, p0 = C.o.position.clone();
  await toss(C, 0.35, G ? 1.2 : 0, (t) => { g = g0 * (1 - t); corona = 1 - t; C.o.position.lerpVectors(p0, C.home, ease.io(t)); C.lunge(1 - t); });
  core.kill(); C.camOn = false;
}

export const GRASS = { gigadrain, petaldance, solarbeam };
