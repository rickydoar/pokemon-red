import * as THREE from 'three';
import { V, TAU, cnt, seg, ease, rand, SH, PAL, GEO, typePal, helices, aura, bolt, sweep, sigil, camRight, camUp } from '../../hd/battle/fx.js';
import { snd, ring, groundRing, glowAt, sparks, glints, dust, mist, embers, flames, smoke, leaves, gather, cracks, groundPatch, pillar, slash, fireBloom } from '../../hd/vfx/kit.js';
import { GL, glyph, rays, solids } from '../../hd/battle/glyphs.js';
import { RAINBOW } from './art.js';

// Signature entrances for the later leaders and the League. `p` is on the floor, `yaw` faces the camera side.

const SPECTRUM = RAINBOW.map((c) => new THREE.Color(c).getHex());
const around = (p, a, r, y = 0) => V(p.x + Math.sin(a) * r, y, p.z + Math.cos(a) * r);
// Angles spread over the half circle behind the subject.
const behind = (yaw, i, n, span = 2.6) => yaw + Math.PI + (n > 1 ? i / (n - 1) - 0.5 : 0) * span;
const pop = (k, a = 0.15, b = 0.8) => Math.max(0.001, ease.back(seg(k, 0, a)) * (1 - ease.in(seg(k, b, 1))));

function orbiters(S, p, n, sh, cols, { r = 1.6, y = 1, life = 2, s = 0.12, w = 3, rise = 0.6, I = 0.4 } = {}) {
  r *= 0.8;
  for (let i = 0, N = cnt(n); i < N; i++) S.P.add(sh, V(p.x, y * rand(0.2, 1.6), p.z), V(0, rise * rand(0.5, 1.5), 0), { orb: { x: p.x, z: p.z, r: r * rand(0.8, 1.15), r1: r * 1.1, a: rand(0, TAU), w }, c: cols[i % cols.length], s: s * rand(0.7, 1.3), s1: s * 0.8, life: life * rand(0.6, 1), delay: rand(0, 0.4), spin: rand(-6, 6), I });
}
function flameJet(S, q, h, life, delay = 0) {
  S.after(delay, () => {
    S.tube('fire', { lo: true, a: q, b: q.clone().setY(h), r0: h * 0.16, r1: h * 0.06, bulge: h * 0.06, life, wob: [0.12, 1, 9, 0.5], flow: [1, 0.7, 0.1, -2.2], mask: [0, 0, 0.9, 0], ext: [0.25, 0.6, 0, 0], fn: (f, k) => { f.ero = seg(k, 0.6, 1); f.win(0, ease.out(seg(k, 0, 0.15))); } });
    embers(S, q.clone().setY(0.4), 10, 3, { r: 0.3 });
  });
}
function spikes(S, p, yaw, n, r, h, col, { kind = 'spike', glow = 0, life = 2.4, span = 3.4, lean = 0.35 } = {}) {
  const seeds = Array.from({ length: n }, (_, i) => ({ a: behind(yaw, i, n, span) + rand(-0.1, 0.1), r: r * rand(0.85, 1.2), h: h * rand(0.6, 1.25), d: (i % 3) * 0.05 + rand(0, 0.05), tw: rand(0, 3) }));
  solids(S, n, life, (i, o, k) => {
    const s = seeds[i % n], g = pop(seg(k, s.d, 1), 0.14, 0.82);
    o.position.copy(around(p, s.a, s.r, s.h * 0.45 * g));
    o.rotation.set(Math.cos(s.a) * lean, 0, -Math.sin(s.a) * lean);
    if (kind === 'spike') o.scale.set(s.h * 0.9 * g, s.h * g, s.h * 0.9 * g); else o.scale.set(s.h * 0.4 * g, s.h * 0.6 * g, s.h * 0.4 * g);
  }, { kind, col, glow });
}
function floaters(S, p, n, r, y, s, col, { kind = 'rock', glow = 0, life = 2.4, w = 1.2 } = {}) {
  solids(S, n, life, (i, o, k, t, N) => {
    const a = (i / N) * TAU + t * w, g = pop(k, 0.2, 0.8), yy = y * (0.5 + ((i * 0.618) % 1)) * ease.out(seg(k, 0, 0.4)) + Math.sin(t * 3 + i) * 0.12;
    o.position.copy(around(p, a, r, yy)); o.rotation.set(t * 1.5 + i, t + i * 2, 0);
    o.scale.setScalar(Math.max(0.001, s * g * (0.7 + ((i * 0.37) % 0.6))));
  }, { kind, col, glow });
}
function halo(S, c, r, pal, life, tilt = 0, spin = 1) {
  return S.shape('energy', GEO.torus(0.03), { pal, life, glow: 0.9, flow: [1, 4, 0, -1], mask: [0, 0, 0, 0.8], ext: [0, 0.8, 2, 0], fn: (f, k) => {
    f.mesh.position.copy(c); f.mesh.rotation.set(Math.PI / 2 + tilt, f.t * spin, 0, 'YXZ'); f.mesh.scale.setScalar(Math.max(0.01, r * ease.back(seg(k, 0, 0.25)))); f.ero = seg(k, 0.65, 1) * 0.9;
  } });
}

const FX = {
  thunder(S, p, K, yaw, pal) {
    snd('electric');
    for (let i = 0; i < 7; i++) S.after(i * 0.25, () => {
      const q = around(p, yaw + Math.PI + (i % 2 ? 1 : -1) * rand(0.6, 1.3), 1.3 * K + 0.4);
      bolt(S, q.clone().add(V(rand(-0.6, 0.6), 6, rand(-0.6, 0.6))), q, { pal, n: 10, jit: 0.08, r: 0.14, life: 0.5 });
      bolt(S, q.clone().setY(5), q.clone().add(V(rand(-2, 2), 2, rand(-2, 2))), { pal, n: 4, r: 0.05, life: 0.22 });
      sparks(S, q.clone().setY(0.2), 16, 8, { pal, up: 3 }); groundRing(S, q, 1.6, { pal, life: 0.4 });
      if (i % 3 === 0) S.post({ flash: 0.1, col: 0xfff0a0 });
      glyph(S, GL.bolt, q.clone().setY(rand(0.6, 1.6)), { c: pal[1], s: 0.32, life: 0.7, v: V(0, 1, 0), rot: rand(-0.4, 0.4) });
    });
    S.emit(2, 14, () => { const a = yaw + Math.PI + rand(-1.6, 1.6), q = around(p, a, 0.8 * K + 0.3, rand(0.2, 1.8)); bolt(S, q, around(p, a + 0.8, 1 * K + 0.3, rand(0.2, 1.8)), { pal, n: 5, r: 0.04, life: 0.16 }); });
    for (const sd of [-1, 1]) for (let j = 0; j < 2; j++) { const q = around(p, yaw + Math.PI + sd * (1.2 - j * 0.5), 1.1 * K + 0.4, 1.7 - j * 0.9); glyph(S, GL.bolt, q, { c: pal[1], s: 0.4, life: 2.2, delay: j * 0.2, rot: sd * 0.3, I: 1.2, v: V(0, 0.15, 0) }); }
    glowAt(S, p, 3.5, { pal, ground: true, glow: 0.6, life: 2 });
  },
  rainbow(S, p, K, yaw, pal) {
    snd('grass'); snd('buff');
    // A rainbow arches up behind the subject.
    const back = around(p, yaw + Math.PI, 1.8 * Math.max(1, K)), side = V(Math.cos(yaw), 0, -Math.sin(yaw));
    SPECTRUM.slice(0, 7).forEach((c, i) => {
      const Z = Math.max(1, K * 1.3), r = (2.3 - i * 0.13) * Z, a = back.clone().addScaledVector(side, -r), b = back.clone().addScaledVector(side, r);
      const cc = new THREE.Color(c), band = [cc.clone().multiplyScalar(0.6).getHex(), c, cc.clone().lerp(new THREE.Color(1, 1, 1), 0.4).getHex(), 0xffffff];
      S.band('energy', { a, b, c1: a.clone().setY(r * 1.3), c2: b.clone().setY(r * 1.3), pal: band, life: 2.6, r: 0.11 * Z, round: 0, glow: 0.6, mask: [1, 0.06, 0.06, 0.15], ext: [0, 0.9, 0, 0], flow: [0.5, 0.1, 0, -0.5],
        fn: (f, k) => { f.win(0, ease.out(seg(f.t, i * 0.04, 0.8 + i * 0.04))); f.ero = seg(k, 0.7, 1); } });
    });
    orbiters(S, p, 70, SH.leaf, [...SPECTRUM, 0xffc0dc, 0xffffff], { r: 1.3 * K + 0.3, y: 1.2, life: 2.4, s: 0.1, w: 2.6, rise: 0.6 });
    leaves(S, p.clone().setY(0.6), 30, 5, { cols: [pal[1], pal[2], 0xffb0d0], s: 0.14, r: 0.8 });
    glints(S, p.clone().setY(1.2), 14, 1.6, { pal: PAL.cute, over: 1.6, s: 0.14 });
  },
  venom(S, p, K, yaw, pal) {
    snd('whoosh');
    for (let i = 0; i < 14; i++) { const a = behind(yaw, i, 14, 4), q = around(p, a, 1.1 * K + 0.4, 0.25); S.P.add(SH.puff, q, around(V(), a, 1.2, 0.4), { c: i % 2 ? 0x7a40b0 : 0xa060d0, s: 0.5, s1: 1.0, grow: 1, life: rand(1.4, 2.2), drag: 2.5, a: 0.45, spin: rand(-1, 1) }); }
    groundPatch(S, p, 3 * K, pal, { life: 2.6, a: 0.5 });
    for (const [d, roll] of [[0.5, 0.7], [0.75, 2.4]]) S.after(d, () => { const c = around(p, yaw + Math.PI, 0.9, 1.2); slash(S, c, 1.9, { pal, roll, life: 0.6, w: 0.22, depthTest: true }); snd('hit'); });
    orbiters(S, p, 36, SH.bubble, [pal[1], pal[2]], { r: 1.3 * K + 0.3, y: 1.0, life: 2.2, s: 0.09, w: 1.5, rise: 0.8, I: 0.8 });
    // Shuriken-like shards circling.
    floaters(S, p, 6, 1.2 * K + 0.4, 1.3, 0.14, 0xd8d0f0, { kind: 'spike', glow: 0.4, w: 3.5 });
  },
  mind(S, p, K, yaw, pal) {
    snd('psychic');
    const c = p.clone().setY(0.5 * Math.max(1, K));
    for (let i = 0; i < 4; i++) S.after(i * 0.3, () => ring(S, around(p, yaw + Math.PI, 0.8, 1.2), 2.2 + i * 0.4, { pal, face: 'cam', life: 0.9, w: 0.1, op: 0.7 }));
    halo(S, c, 1.0 * K + 0.3, pal, 2.4, 0.2, 2); halo(S, c, 1.25 * K + 0.3, pal, 2.4, -0.25, -1.6);
    floaters(S, p, 8, 1.3 * K + 0.3, 1.4, 0.14, [0xff8ad0, 0xc8a0ff], { kind: 'spike', glow: 0.8, w: 0.9 });
    gather(S, c, 30, 2.5, { pal, over: 1.2, life: 0.6 });
    glyph(S, GL.swirl, around(p, yaw + Math.PI, 1.2, 1.3), { back: true, c: pal[1], s: 1.8, life: 2.4, I: 0.6, fn: (it, k, dt) => { it.rot -= dt * 2; it.size = 1.8 * pop(k); it.a = 0.4 * Math.sin(k * Math.PI); } });
  },
  blaze(S, p, K, yaw, pal) {
    snd('fire');
    for (let i = 0; i < 7; i++) flameJet(S, around(p, behind(yaw, i, 7, 3.0), 1.6 * K + 0.6), (1.6 + (i % 2) * 0.9) * Math.max(1, K), 2.2, Math.abs(i - 3) * 0.1);
    S.after(0.1, () => { fireBloom(S, around(p, yaw + Math.PI, 2.2, 1), 1.3, 0.7); S.post({ flash: 0.15, col: 0xffa040 }); });
    glowAt(S, p, 4.5, { pal, ground: true, glow: 0.6, life: 2.2 });
    groundPatch(S, p, 3 * K, pal, { life: 2.6, a: 0.4 });
    embers(S, p.clone().setY(0.5), 60, 3, { r: 1.3, over: 1.8, l: 1.4 });
    flames(S, around(p, yaw + Math.PI, 1.2, 0.3), 10, 3, { s: 0.5, r: 1 });
    smoke(S, around(p, yaw + Math.PI, 2, 2.5), 4, { s: 0.9, over: 1 });
  },
  quake(S, p, K, yaw, pal) {
    snd('rock'); S.shake(0.7);
    cracks(S, p, 4 * K + 0.5, { pal: PAL.red, life: 2.8 });
    spikes(S, p, yaw, 9, 1.8 * K + 0.8, 1.1 * Math.max(1, K), [0x8a6a48, 0x6a5040, 0xa08058], { span: 2.8, lean: 0.3 });
    dust(S, p, 14, { r: 1.2, sp: 5, s: 0.6, life: 1.1 });
    S.after(0.5, () => { groundRing(S, p, 7, { pal, life: 0.8 }); S.shake(0.4); dust(S, p, 10, { r: 2, sp: 4, s: 0.7 }); });
    floaters(S, p, 10, 1.6 * K + 0.4, 1.3, 0.08, 0x8a7058, { w: 0.6 });
  },
  frost(S, p, K, yaw, pal) {
    snd('psychic'); snd('whoosh');
    groundPatch(S, p, 3.6 * K, pal, { life: 2.8, a: 0.55 });
    spikes(S, p, yaw, 11, 1.5 * K + 0.6, 1.0 * Math.max(1, K), [0x60b8f0, 0x3a90e0, 0x90d8ff], { glow: 0.25, span: 2.8, lean: 0.4 });
    for (let i = 0; i < 8; i++) mist(S, around(p, behind(yaw, i, 8, 4), 1.5, 0.1), 1, { s: 0.8, l: 2, a: 0.3, sp: 1 });
    orbiters(S, p, 50, SH.shard, [0xffffff, pal[2], pal[1]], { r: 1.4 * K + 0.4, y: 1.8, life: 2.4, s: 0.07, w: 2.2, rise: -0.5, I: 1 });
    glints(S, p.clone().setY(1.2), 20, 1.6, { pal, over: 1.8, s: 0.15 });
  },
  brawl(S, p, K, yaw, pal) {
    snd('bighit'); S.shake(0.8); S.post({ ab: 0.4, shock: 0.6, at: p.clone().setY(1) });
    aura(S, p, 0.9 * K + 0.2, 3, pal, 2.4, { a: 0.5, glow: 1.1 });
    cracks(S, p, 3.5 * K, { pal, life: 2.6 });
    for (let i = 0; i < 3; i++) S.after(i * 0.35, () => { groundRing(S, p, 5 + i * 2, { pal, life: 0.6 }); dust(S, p, 8, { r: 1.2, sp: 6, s: 0.6 }); });
    floaters(S, p, 12, 1.4 * K + 0.4, 1.4, 0.11, [0x9a8478, 0x7a6a60], { w: 0.5 });
    S.emit(2.2, 40, () => S.P.add(SH.spark, around(p, rand(0, TAU), 1.0 * K + 0.3, 0.1), V(0, rand(4, 8), 0), { c: pal[2], c2: pal[1], s: 0.04, life: 0.5, str: 0.06, I: 2 }));
  },
  haunt(S, p, K, yaw, pal) {
    snd('psychic'); S.setDim(0.25, 4); S.after(2.2, () => S.setDim(0, 3));
    // Will-o'-wisps circle and trail.
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * TAU, at = (t) => around(p, a0 + t * 1.8, 1.1 * K + 0.4, 0.8 + 0.35 * Math.sin(t * 3 + i * 2) + (i % 2) * 0.6);
      glyph(S, GL.orb, at(0), { c: i % 2 ? 0x70e0ff : pal[2], s: 0.2, life: 2.5, I: 1.2, fn: (it, k) => { it.p.copy(at(it.t)); it.size = 0.42 * pop(k); } });
      S.emit(2.4, 24, (k, t) => S.P.add(SH.glow, at(t), V(0, 0.5, 0), { c: i % 2 ? 0x60c8ff : pal[2], c2: pal[0], s: 0.3, s1: 0.04, life: 0.5, I: 1.6 }));
    }
    for (let i = 0; i < 12; i++) S.P.add(SH.puff, around(p, (i / 12) * TAU, 1.6, 0.3), V(0, 0.6, 0), { c: 0x3a2860, s: 0.7, s1: 1.5, grow: 1, life: 2, a: 0.5, spin: 0.5 });
    helices(S, p, 1.2 * K + 0.3, 3.2, 2.2, pal, 3, 0.08, { spin: -3 });
  },
  drake(S, p, K, yaw, pal) {
    snd('surge'); S.after(0.5, () => { snd('bighit'); S.shake(0.6); });
    helices(S, p, 1.2 * K + 0.4, 5, 2.4, pal, 3, 0.14, { spin: 6, turns: 1.8, r1: 2.2 });
    helices(S, p, 1.5 * K + 0.4, 4.5, 2.2, PAL.fire, 2, 0.08, { spin: -5, turns: 1.4 });
    S.after(0.5, () => {
      const c = around(p, yaw + Math.PI, 1, 1.6), R = camRight(S), U = camUp(S);
      for (let i = -1; i <= 1; i++) slash(S, c.clone().addScaledVector(R, i * 0.45).addScaledVector(U, i * 0.3), 2.3, { pal, roll: 0.8, life: 0.7, w: 0.2, depthTest: true });
      S.post({ flash: 0.18, col: pal[2], ab: 0.4 });
    });
    orbiters(S, p, 40, SH.spark, [pal[2], 0xffa040], { r: 1.6, y: 0.8, life: 2, s: 0.05, w: 5, rise: 2, I: 2 });
  },
  crown(S, p, K, yaw) {
    const pal = PAL.gold, red = PAL.red;
    snd('surge'); S.after(0.6, () => snd('badge'));
    sigil(S, p, 3.4, pal, 2.8, -1.2, { op: 0.8 });
    for (let i = 0; i < 6; i++) S.after(i * 0.08, () => pillar(S, around(p, behind(yaw, i, 6, 2.6), 2.2), 0.3, 9, { pal: i % 2 ? red : pal, life: 1.6 }));
    pillar(S, p, 1.4, 12, { pal, life: 1.4, glow: 0.7 });
    helices(S, p, 1.3, 4, 2.2, pal, 3, 0.1, { spin: 4, turns: 1.6 }); helices(S, p, 1.6, 3.6, 2.2, red, 2, 0.08, { spin: -3, turns: 1.3 });
    rays(S, around(p, yaw + Math.PI, 0.8, 1.4), 4.5, pal[1], 2.6, 0.8);
    halo(S, p.clone().setY(2.15), 0.45, pal, 2.6, 0.1, 2);
    S.after(0.6, () => {
      const c = p.clone().setY(1.3); groundRing(S, p, 6, { pal, life: 0.7 }); S.post({ flash: 0.25, col: 0xfff0c0, shock: 0.6, at: c }); S.shake(0.5);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; glyph(S, GL.star, c, { c: i % 2 ? 0xffd040 : 0xff7060, s: 0.16, v: camRight(S).multiplyScalar(Math.cos(a) * 6).addScaledVector(camUp(S), Math.sin(a) * 6), drag: 3, life: 1.2, spin: 5 }); }
      sparks(S, c, 50, 12, { pal, g: 2, l: 1.6 });
    });
    sweep(S, p, 1.2, 0.1, 3, pal, 0.9); sweep(S, p, 1.2, 0.1, 3, red, 1.2, { delay: 0.3 });
  },
};

// Entrances for an ace whose type has no flourish of its own.
const BY_TYPE = { electric: 'thunder', grass: 'rainbow', poison: 'venom', psychic: 'mind', fire: 'blaze', ice: 'frost', fighting: 'brawl', ghost: 'haunt', dragon: 'drake' };
export const flourishFor = (type) => BY_TYPE[type];

/** Plays a signature entrance. Returns false when `kind` is unknown. */
export function signature(S, kind, type, p, K = 1, yaw = 0) {
  const f = FX[kind]; if (!f) return false;
  const pal = kind === 'crown' ? PAL.gold : typePal(type);
  groundRing(S, p, 5 * K, { pal, life: 0.8 });
  try { f(S, p.clone().setY(0), K, yaw, pal); } catch (e) { console.error('flourish', kind, e); }
  return true;
}
