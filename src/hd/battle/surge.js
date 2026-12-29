import { stageOf } from '../vfx/stage.js';
import { V, TAU, cnt, seg, rdir, anim, ease, clamp, lerp, rand, SH, PAL, CARD, GEO, TPAL, play, mid, size, rad, typePal, sigil, helices, aura, bolt, sweep, shield, implode, camRight, camUp, orbit, unpulse } from './fx.js';
import { snd, ring, groundRing, star, flare, glowAt, cracks, scorch, groundPatch, sparks, glints, dust, drops, mist, embers, flames, smoke, leaves, gather, crown, tendrils, fireBloom, burn, slash, streak, pillar, faceCam } from '../vfx/kit.js';
import { vortex, feed, halo } from '../vfx/water.js';
import { GL, glyph, rays, solids } from './glyphs.js';

// Surge charge-ups, one motif per type.

const around = (s, r, y = 0, a = rand(0, TAU)) => V(s.home.x + Math.cos(a) * r, y, s.home.z + Math.sin(a) * r);
function swirl(S, s, sh, n, r, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) {
    const cols = o.cols || [o.pal[1], o.pal[2]];
    S.P.add(sh, V(0, rand(o.y0 ?? 0.1, o.y1 ?? 1), 0), V(0, rand(o.v0 ?? 2, o.v1 ?? 5), 0), { orb: orbit(s, r * rand(0.8, 1.2), rand(0, TAU), (o.w ?? 6) * rand(0.8, 1.2), (o.r1 ?? r * 0.6)), c: cols[i % cols.length], c2: o.c2, s: (o.s || 0.1) * rand(0.7, 1.3), s1: o.s1, life: rand(0.6, 1.0), delay: rand(0, o.over ?? 0.6), str: 0.05, spin: rand(-8, 8), I: o.I ?? 1.5 });
  }
}
function gyro(S, c, r, pal, n, life, th = 0.04) {
  for (let i = 0; i < n; i++) S.shape('energy', GEO.torus(th), { pal, life, glow: 1.1, flow: [1, 4, 0, -1.5], mask: [0, 0, 0, 0.7], ext: [0, 0.85, 0, 0], fn: (f, k) => {
    f.mesh.position.copy(c); f.mesh.rotation.set(1.2 + i * 0.9 + f.t * 1.5, f.t * (2 + i) + i, 0); f.mesh.scale.setScalar(r * (1 + i * 0.15) * ease.back(seg(k, 0, 0.3)) * (1 - ease.in(seg(k, 0.75, 1)) * 0.6)); f.ero = seg(k, 0.8, 1);
  } });
}
function risers(S, s, r, n, h, pal, life = 1.2, o = {}) {
  solids(S, n, life, (i, ob, k, t, N) => {
    const a = (i / N) * TAU + t * (o.w ?? 2.5), rr = r * (0.9 + (i % 3) * 0.2) * (1 - ease.in(seg(k, 0.75, 1)) * 0.5), up = ease.out(seg(k, (i % 4) * 0.05, 0.5));
    ob.position.set(s.home.x + Math.cos(a) * rr, lerp(-0.3, h * (0.3 + ((i * 0.618) % 1) * 0.8), up) + Math.sin(t * 9 + i) * 0.05, s.home.z + Math.sin(a) * rr);
    ob.rotation.set(t * 2 + i, t * 1.5 + i * 2, i); ob.scale.setScalar((o.s || 0.25) * (0.6 + ((i * 0.37) % 0.8)) * (1 - seg(k, 0.85, 1)));
  }, o);
}
function spikes(S, s, r, n, h, o = {}) {
  solids(S, n, 1.5, (i, ob, k, t, N) => {
    const a = (i / N) * TAU + 0.3, u = ease.back(seg(t, i * 0.04, i * 0.04 + 0.25)) * (1 - seg(k, 0.8, 1)), L = h * (0.7 + ((i * 0.618) % 0.6));
    ob.position.set(s.home.x + Math.cos(a) * r, L * 0.4 * u, s.home.z + Math.sin(a) * r);
    ob.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); ob.scale.setScalar(Math.max(0, L * u * 0.7));
  }, { kind: 'spike', ...o });
}
function fireHelix(S, s, r, h, n, pal) {
  for (let i = 0; i < n; i++) S.tube('fire', { lo: true, a: V(s.home.x, 0, s.home.z), b: V(s.home.x, h, s.home.z), pal, life: 1.3, r: 0.36, taper: 0.5, cap: 0.5, hel: [r, r * 0.8, 1, 0], mask: [0, 0.5, 0.6, 0], ext: [0.1, 0.3, 0, 0], flow: [1, 0.3, 0, -2], fn: (f, k) => { f.u.uHel.value.w = (i / n) * TAU + f.t * 8; f.win(seg(k, 0.6, 1), ease.out(seg(k, 0, 0.35))); f.ero = seg(k, 0.6, 1) * 0.8; } });
}

// Each motif: (S, s, { c, R, K, pal, H }) and optionally returns a finisher.
const MOTIF = {
  normal(S, s, { c, R, K, pal, H }) {
    helices(S, s.home, R + 0.7, H, 1.3, pal, 4, 0.2 * K);
    rays(S, c, 4.5 * K, pal[1], 1.4, 0.8);
    for (let i = 0; i < 3; i++) S.after(0.15 + i * 0.25, () => implode(S, c, 2.6 * K, pal, 0.35));
    return () => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; glyph(S, GL.star, c, { c: 0xffd040, s: 0.35 * K, v: camRight(S).multiplyScalar(Math.cos(a) * 10).addScaledVector(camUp(S), Math.sin(a) * 10), drag: 3, life: 0.7, spin: 6 }); } };
  },
  fire(S, s, { c, R, K, pal, H }) {
    snd('fire'); fireHelix(S, s, R + 0.8, H, 3, pal);
    scorch(S, s.home, R + 2.5, 2.5); burn(S, s.home, R + 1.2, 1.3, 8);
    S.emit(1, 40, () => flames(S, around(s, R + 0.4, 0.3), 1.4, 3, { s: 0.55 }));
    swirl(S, s, SH.spark, 60, R + 1.2, { cols: [0xffc040], c2: 0xff3010, s: 0.05, v1: 8, I: 3 });
    glowAt(S, s.home, R + 5, { pal, ground: true, glow: 0.7, life: 1.4 });
    return () => { fireBloom(S, c, 1.6 * K, 0.5); embers(S, c, 40, 10 * K); };
  },
  water(S, s, { c, R, K, pal, H }) {
    vortex(S, s.home, R + 0.7, H, 1.3, { n: 3, w: 0.18, pal, glow: 0.8 }); crown(S, s.home, R + 1.5, 1.2, { pal });
    S.emit(1, 50, () => drops(S, s.home.clone().add(V(rand(-2, 2), 0.2, rand(-2, 2))), 1.4, 0.5, { up: 4, g: -2, s: 0.05, life: 0.7 }));
    S.ripple(s.home, 1.5);
    return () => { crown(S, s.home, R + 2.5, 1.6, { pal }); drops(S, c, 40, 9, { up: 4 }); };
  },
  electric(S, s, { c, R, K, pal, H }) {
    snd('electric');
    for (let i = 0; i < 4; i++) S.after(0.1 + i * 0.22, () => { const a = around(s, R + 1.3, 0, i * 1.7 + 0.5); bolt(S, a.clone().add(V(rand(-2, 2), 14, rand(-2, 2))), a, { n: 7, r: 0.16, life: 0.2, jit: 0.08, depthTest: true }); star(S, a.clone().setY(0.4), 1.2, { pal }); sparks(S, a, 12, 10, { pal, up: 2 }); S.post({ flash: 0.08, col: 0xfff0a0 }); if (i === 2) snd('electric'); });
    S.emit(1, 22, () => bolt(S, around(s, R + 0.3, rand(0.3, s.h)), around(s, R + rand(1.2, 2.4), rand(0.1, s.h + 1)), { n: 4, r: 0.1, life: 0.18 }));
    swirl(S, s, SH.spark, 50, R + 1, { pal, s: 0.04, w: 12, I: 2.5 });
    cracks(S, s.home, R + 2.5, { pal, life: 1.8 });
    return () => { for (let i = 0; i < 6; i++) bolt(S, c, c.clone().add(rdir(4 * K).setY(rand(-0.5, 3))), { n: 4, r: 0.1, life: 0.25 }); };
  },
  grass(S, s, { c, R, K, pal, H }) {
    snd('grass');
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; S.tube('energy', { lo: true, a: around(s, R + 1.6, 0, a), b: around(s, R + 0.6, H * 0.7, a + 1.5), c1: around(s, R + 2.4, H * 0.3, a + 0.6), pal, life: 1.4, r0: 0.11, r1: 0.02, glow: 0.4, mask: [0, 0, 0.2, 0.4], ext: [0, 1, 0, 0], fn: (f, k) => { f.win(0, ease.out(seg(k, i * 0.05, 0.45))); f.ero = seg(k, 0.7, 1); } }); }
    swirl(S, s, SH.leaf, 60, R + 1.8, { cols: [0x7cc043, 0xa8d84a, 0x4f9a3a, 0xffa0c0], s: 0.18, s1: 0.16, I: 0.3, v1: 6 });
    swirl(S, s, SH.glow, 30, R + 1, { pal, s: 0.25, s1: 0.05 });
    helices(S, s.home, R + 0.8, H, 1.3, pal, 2, 0.12 * K);
    return () => leaves(S, c, 40, 10, { cols: [0x7cc043, 0xa8d84a, 0xffa0c0], s: 0.18 });
  },
  fighting(S, s, { c, R, K, pal, H }) {
    aura(S, s.home, R + 0.6, s.h + 2, pal, 1.3, { a: 0.7, glow: 1.2, top: 0.5 }); helices(S, s.home, R + 0.9, s.h + 2, 1.3, pal, 3, 0.22 * K, { spin: 10 });
    cracks(S, s.home, R + 3, { pal, life: 2 });
    risers(S, s, R + 1.3, 12, 2.2, pal, 1.2, { w: 0.6, s: 0.16 });
    for (let i = 0; i < 5; i++) S.after(0.1 + i * 0.17, () => { const p = c.clone().addScaledVector(camRight(S), (i % 2 ? 1 : -1) * (R + 0.6)).setY(c.y + rand(-0.4, 0.8)); star(S, p, 1.1 * K, { pal, life: 0.2 }); ring(S, p, 1.6 * K, { pal, face: 'cam', life: 0.3 }); S.shake(0.35); if (i % 2 === 0) snd('hit'); });
    S.emit(1, 50, () => S.P.add(SH.spark, around(s, R + 0.5, 0.1), V(0, rand(10, 16), 0), { c: pal[2], c2: pal[1], s: 0.06, life: 0.35, str: 0.08, I: 2 }));
    return () => { star(S, c, 3 * K, { pal, life: 0.3, n: 14 }); groundRing(S, s.home, 9, { pal, life: 0.5, w: 0.4 }); };
  },
  poison(S, s, { c, R, K, pal, H }) {
    groundPatch(S, s.home, R + 3, [0x3a1060, 0x9a30d0], { life: 2.2, a: 0.75 });
    helices(S, s.home, R + 0.8, H, 1.3, pal, 3, 0.28 * K, { spin: 4 });
    swirl(S, s, SH.bubble, 50, R + 1.5, { pal, s: 0.2, s1: 0.35, w: 3, v0: 1.5, v1: 4, I: 0.9 });
    S.emit(1, 14, () => S.P.add(SH.puff, around(s, R + 1, 0.3), V(0, 1.5, 0), { c: 0xa060d0, s: 0.4, s1: 0.9, grow: 1, life: 0.9, a: 0.55 }));
    for (let i = 0; i < 4; i++) glyph(S, GL.orb, c, { c: pal[1], life: 1.05, I: 1.2, fn: (it, k) => { const a = it.t * 5 + (i / 4) * TAU, r = (R + 1.6) * (1 - ease.in(k) * 0.7); it.p.set(c.x + Math.cos(a) * r, c.y + Math.sin(it.t * 6 + i) * 0.5, c.z + Math.sin(a) * r); it.size = 0.8 * Math.min(1, k * 4); } });
    return () => { for (let i = 0; i < 30; i++) S.P.add(SH.drop, c, rdir(9).setY(rand(2, 8)), { c: pal[1], s: 0.1, life: 0.9, g: 14, floor: 1, I: 0.8 }); };
  },
  ground(S, s, { c, R, K, pal, H }) {
    snd('rock'); cracks(S, s.home, R + 3.5, { pal, life: 2.2 });
    S.shape('energy', GEO.cyl(1.8), { pal, life: 1.3, glow: 0.2, flow: [1, 1.5, 2.5, -0.8], mask: [0, 0.15, 0.6, 1.3], ext: [0, 0.55, 2, 0], fn: (f, k) => { f.mesh.position.set(s.home.x, 0, s.home.z); const g = ease.out(seg(k, 0, 0.3)) + 0.01; f.mesh.scale.set((R + 0.8) * g, H * g, (R + 0.8) * g); f.ero = 0.2 + seg(k, 0.65, 1); } });
    risers(S, s, R + 1.4, 16, 3, pal, 1.25, { w: 4, s: 0.18, col: [0xb08858, 0x8a6848, 0xc8a070] });
    S.emit(1, 14, () => dust(S, s.home, 1.5, { r: R + 1.2, sp: 4, s: 0.7, c: 0xc89860, a: 0.45 }));
    S.emit(1, 8, () => S.shake(0.3));
    return () => { dust(S, s.home, 16, { r: R + 1, sp: 9, s: 1, c: 0xd8b080 }); S.shake(0.6); };
  },
  flying(S, s, { c, R, K, pal, H }) {
    snd('whoosh');
    helices(S, s.home, R + 0.5, H + 2, 1.3, pal, 5, 0.14 * K, { r1: R + 2.6, turns: 1.8, spin: 12, glow: 0.6 });
    swirl(S, s, SH.feather, 36, R + 1, { cols: [0xffffff, 0xd8e8ff, 0xf0e0c8], s: 0.28, s1: 0.25, r1: R + 3, v1: 7, w: 7, I: 0.3 });
    for (let i = 0; i < 3; i++) sweep(S, s.home, R + 0.8, 0.2, H, pal, 0.7 + i * 0.2, { delay: i * 0.2, grow: 2 });
    return () => { slash(S, c, 3 * K, { pal, roll: 0.4 }); slash(S, c, 3 * K, { pal, roll: 2.7, flip: true }); leaves(S, c, 24, 9, { sh: SH.feather, cols: [0xffffff, 0xd8e8ff], s: 0.25 }); };
  },
  psychic(S, s, { c, R, K, pal, H }) {
    snd('psychic'); gyro(S, c, R + 1.3, pal, 3, 1.15);
    for (let i = 0; i < 5; i++) S.after(i * 0.18, () => implode(S, c, 2.8 * K, i % 2 ? pal : TPAL.ghost, 0.4));
    risers(S, s, R + 1.8, 8, 2.5, pal, 1.2, { w: 1.5, s: 0.2, col: 0xb090c0, glow: 0.25 });
    glyph(S, GL.swirl, c, { c: pal[1], life: 1.1, I: 1, fn: (it, k) => { it.rot = -it.t * 6; it.size = 2.4 * K * ease.out(seg(k, 0, 0.4)); it.a = 0.35 * Math.sin(Math.PI * k); } });
    S.emit(1, 6, () => S.post({ ab: 0.35 }));
    return () => { for (let i = 0; i < 3; i++) S.after(i * 0.08, () => ring(S, c, (3 + i * 1.5) * K, { pal, face: 'cam', life: 0.45, w: 0.15 })); };
  },
  bug(S, s, { c, R, K, pal, H }) {
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; streak(S, around(s, R + 3, 0.05, a), around(s, R * 0.6, s.h + 1.5, a + 2), { c1: around(s, R + 2, 1, a + 1), pal: [0xa0b080, 0xe8f0d8, 0xffffff, 0xffffff], r: 0.04, life: 1.2, delay: i * 0.05, len: 1, glow: 0.6 }); }
    for (let i = 0; i < cnt(70); i++) S.P.add(SH.glow, V(0, rand(0.3, s.h + 1), 0), V(0, rand(-1, 2), 0), { orb: orbit(s, R + rand(1.5, 3), rand(0, TAU), rand(5, 10) * (i % 2 ? 1 : -1), R + 0.3), c: i % 3 ? pal[2] : 0xfff060, s: 0.16, s1: 0.1, life: 0.9, delay: rand(0, 0.3), I: 2.5 });
    shield(S, s.home, Math.max(R + 1, s.h + 0.3), pal, 1.1, 0.45);
    return () => { for (let i = 0; i < 3; i++) slash(S, c, 2.6 * K, { pal, roll: i * 1.1, w: 0.2, life: 0.3 + i * 0.05 }); };
  },
  rock(S, s, { c, R, K, pal, H }) {
    snd('rock'); cracks(S, s.home, R + 3, { pal, life: 2 });
    spikes(S, s, R + 1.8, 7, 1.3 * Math.sqrt(K), { col: [0x9a8a78, 0xb0a088, 0x80746a] });
    risers(S, s, R + 0.9, 8, s.h + 1, pal, 1.2, { w: 3, s: 0.28, col: [0xa89880, 0x887868] });
    dust(S, s.home, 12, { r: R + 1.5, sp: 4, s: 0.8 }); S.shake(0.5);
    return () => { snd('rock'); for (let i = 0; i < 30; i++) S.P.add(SH.shard, c, rdir(10).setY(rand(2, 9)), { c: 0xc8b090, s: 0.14, s1: 0.1, life: 0.9, g: 16, spin: 10, I: 0.1 }); };
  },
  dark(S, s, { c, R, K, pal, H }) {
    S.setDim(0.95, 6);
    groundPatch(S, s.home, R + 3.5, [0x08040f, 0x2a1048], { life: 2, a: 0.9 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; S.tube('energy', { lo: true, a: around(s, R + 2.2, 0, a), b: around(s, R * 0.5, H * 0.8, a + 1), c1: around(s, R + 3, H * 0.5, a), pal, life: 1.3, r0: 0.2, r1: 0.03, wob: [0.3, 1.5, 8, 0], glow: 0.3, mask: [0, 0, 0.4, 0.8], ext: [0, 0.9, 0, 0], fn: (f, k) => { f.win(0, ease.out(seg(k, 0, 0.5))); f.ero = seg(k, 0.7, 1); } }); }
    S.emit(1, 20, () => S.P.add(SH.puff, around(s, R + 0.8, 0.3), V(0, 2.5, 0), { c: 0x2a1840, s: 0.4, s1: 0.9, grow: 1, life: 0.8, a: 0.7 }));
    swirl(S, s, SH.spark, 40, R + 1.5, { cols: [0xff3050, pal[2]], s: 0.05, w: -6 });
    return () => { const red = [0x400010, 0xd01040, 0xff6080, 0xffe0e8]; slash(S, c, 3.2 * K, { pal: red, roll: 0.8, w: 0.25 }); slash(S, c, 3.2 * K, { pal: red, roll: 2.3, w: 0.25, flip: true }); };
  },
  steel(S, s, { c, R, K, pal, H }) {
    shield(S, s.home, Math.max(R + 1.1, s.h + 0.4), pal, 1.15);
    solids(S, 8, 1.15, (i, ob, k, t, N) => { const a = (i / N) * TAU + t * 4, r = (R + 2.2) * (1 - ease.in(seg(k, 0.6, 1)) * 0.6); ob.position.set(c.x + Math.cos(a) * r, c.y + 0.5 + Math.sin(i * 2 + t * 3) * 0.6, c.z + Math.sin(a) * r); ob.rotation.set(0, -a, 0.5); ob.scale.set(0.6, 0.8, 0.25).multiplyScalar(ease.back(seg(k, 0, 0.3))); }, { kind: 'spike', col: 0xc0d0e4, glow: 0.15 });
    for (let i = 0; i < 4; i++) S.after(0.15 + i * 0.2, () => { flare(S, around(s, R + 1, rand(0.5, s.h + 0.5)), 1.3, { pal, life: 0.3, sx: 2 }); });
    snd('buff');
    return () => { sparks(S, c, 50, 20, { pal: PAL.hit }); slash(S, c, 3 * K, { pal, roll: 0.3, w: 0.2 }); };
  },
  fairy(S, s, { c, R, K, pal, H }) {
    snd('heal'); const cols = [0xffa0e0, 0xfff0a0, 0xa0e8ff, 0xc8b0ff];
    rays(S, c, 4.5 * K, pal[1], 1.5, 0.8);
    for (let i = 0; i < 10; i++) glyph(S, i % 2 ? GL.heart : GL.star, c, { c: cols[i % 4], life: 1.1, delay: i * 0.03, I: 0.9, fn: (it, k) => { const a = it.t * 4 + i * 0.63, r = R + 1.3 - k * 0.6; it.p.set(c.x + Math.cos(a) * r, 0.3 + k * (s.h + 1.5) * (0.6 + (i % 3) * 0.2), c.z + Math.sin(a) * r); it.size = 0.3 * K * Math.sin(Math.PI * k); it.rot = Math.sin(it.t * 5) * 0.3; } });
    swirl(S, s, SH.glint, 50, R + 1.8, { cols, s: 0.3, w: 3, I: 2 });
    helices(S, s.home, R + 0.8, H, 1.3, pal, 2, 0.15 * K, { spin: 4 });
    return () => { for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; glyph(S, GL.star, c, { c: cols[i % 4], s: 0.3 * K, v: camRight(S).multiplyScalar(Math.cos(a) * 10).addScaledVector(camUp(S), Math.sin(a) * 10), drag: 3, life: 0.8, spin: 5 }); } };
  },
  ice(S, s, { c, R, K, pal }) { spikes(S, s, R + 1.3, 9, 2, { col: [0xa0e8ff, 0xd0f6ff], glow: 0.4 }); swirl(S, s, SH.shard, 40, R + 1.5, { pal, s: 0.12, s1: 0.08 }); mist(S, c, 6, { r: R + 1 }); },
  ghost(S, s, { c, R, K, pal, H }) { S.setDim(0.9, 6); helices(S, s.home, R + 0.8, H, 1.3, pal, 3, 0.25, { spin: -4 }); for (let i = 0; i < 6; i++) glyph(S, GL.orb, c, { c: pal[2], life: 1.1, I: 1.3, fn: (it, k) => { const a = it.t * 4 + i; it.p.set(c.x + Math.cos(a) * (R + 1.4), c.y + Math.sin(it.t * 5 + i * 2), c.z + Math.sin(a) * (R + 1.4)); it.size = 0.7 * Math.sin(Math.PI * k); } }); },
  dragon(S, s, { c, R, K, pal, H }) { fireHelix(S, s, R + 0.9, H + 1, 2, pal); helices(S, s.home, R + 1.2, H, 1.3, pal, 3, 0.2); return () => slash(S, c, 3.2 * K, { pal, roll: 1 }); },
};
const NO_DUST = new Set(['water', 'fire', 'poison', 'psychic', 'fairy', 'dark', 'ghost', 'ice', 'ground']);

export async function surgeCharge(B, s, mv) {
  const S = stageOf(B), K = size(s), type = mv?.type || 'normal', pal = typePal(type), c = mid(s), R = rad(s);
  const fwd = s.mine ? -1 : 1, d = 4 + s.h * 1.8 + R;
  const camAt = (a, y, dd) => V(s.home.x + Math.sin(a) * dd, y, s.home.z + fwd * Math.cos(a) * dd);
  unpulse(s);
  S.camSet(camAt(1.0, 0.6, d), c, 46);
  play(s, 'charge', { dur: 1.1 });
  S.setDim(0.7, 5); S.setVig(0.5);
  try {
    sigil(S, s.home, (R + 1.8) * 1.1, pal, 1.4, 4);
    sigil(S, s.home, (R + 1.8) * 0.7, PAL.gold, 1.4, -5);
    pillar(S, s.home, R + 1.0, 14, { pal, life: 1.3, glow: 1 });
    const finish = (MOTIF[type] || MOTIF.normal)(S, s, { c, R, K, pal, H: s.h + 2.8 });
    gather(S, c, 60, 4.5 * K, { pal, over: 0.7, life: 0.3, s: 0.06 });
    S.emit(1, 36, () => S.P.add(SH.spark, around(s, R + 0.5, 0.1), V(0, rand(6, 12), 0), { c: PAL.gold[2], c2: pal[1], s: 0.05, life: 0.5, str: 0.06, I: 2.5 }));
    for (let i = 0; i < 3; i++) S.after(i * 0.3, () => { groundRing(S, s.home, 4.5 * K, { pal, life: 0.6 }); if (!NO_DUST.has(type)) dust(S, s.home, 6, { r: R + 0.5, sp: 5, s: 0.5 }); });
    S.grassWave(s.home, 12, 1);
    await anim(1.0, (k, t) => {
      s.c.flash(pal[1], 0.1 + 0.25 * t + Math.sin(t * 40) * 0.06); s.c.lunge = s.c.hd ? 0 : -0.6 * k;
      S.light(s.home, pal[1], 150); S.shake(0.08 + 0.12 * t);
      S.camLock(camAt(lerp(1.0, 0.55, k), lerp(0.6, s.cy * 0.8, k), d * lerp(1.1, 0.85, k)), c, lerp(48, 40, k));
    }, ease.io);
    flare(S, c, 3.5 * K, { pal, life: 0.35, sx: 1.8 });
    ring(S, c, 5 * K, { pal, face: 'cam', life: 0.4 });
    finish?.();
    S.post({ flash: 0.3, col: pal[2], blur: 0.5, ab: 0.5, shock: 0.8, at: c });
  } finally { s.c.flash(); s.c.lunge = 0; S.setDim(0, 2.5); S.setVig(S.vig0); }
}
