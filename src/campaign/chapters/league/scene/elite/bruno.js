import * as THREE from 'three';
import { lerp, smooth, ease, clamp } from '../../../../../core.js';
import { sculpt, smin, ell, cap } from '../../../../../hd/rooms/civic/sculpt.js';
import { hall, pulse } from './hall.js';
import { M, PI, TAU, SIDES, seg, count, Q, proto, rim, makeDeck, hallField, brazier, boulder, column, cluster, crag, cliff, rockTube, crystals, chain, sag, curve } from './kit.js';
import { gl, f } from './mat.js';
import { SP, dome, sigil, runeCircle, setA } from './fx.js';
import { fist, claws } from './emblems.js';

// Bruno's hall: a fighting pit hewn into a red canyon, ringed by training posts, boulders and fire.

const ROCK = [0x9a7462, 0x86665a, 0xae8a70, 0x6e5654], STONE = 0xa8a098, STONE2 = 0x746c70, DARK = 0x4a3c3c;
const WOOD = 0x8a5434, WOOD2 = 0x5e3624, STRAW = 0xd8b878, RED = 0xc03a28, IRON = 0x3a3840, BRONZE = 0xc88a40, EMBER = 0xff7a28;

/** Rope-wrapped striking post. */
function post(K, x, y, z, h = 2.4, ry = 0, arms = false) {
  K.in(x, y, z, ry, () => {
    K.s(STONE2); K.prism(0, -0.2, 0, 0.5, 0.42, 0.5, 7);
    K.s(K.vary(WOOD, 0.1), M.wood); K.cyl(0, 0.2, 0, 0.22, 0.2, h, 9, { k0: 0.7 });
    K.s(STRAW, M.rope); K.cyl(0, h * 0.55, 0, 0.27, 0.27, h * 0.32, 10);
    K.s(RED, M.cloth); K.cyl(0, h * 0.5, 0, 0.25, 0.25, 0.12, 9); K.cyl(0, h * 0.88, 0, 0.24, 0.24, 0.1, 9);
    if (arms) {
      K.s(WOOD2, M.wood);
      for (const s of SIDES) K.rod([0, h * 0.78, 0], [s * 0.35, h * 0.8, 0.7], 0.07, 0.06, 6);
      K.rod([0, h * 0.6, 0], [0, h * 0.6, 0.75], 0.07, 0.06, 6);
      K.rod([0, h * 0.3, 0], [0.1, 0.3, 0.6], 0.08, 0.07, 6);
    }
  });
}

/** Timber torch on a tripod foot. */
function torch(H, K, x, y, z, h = 2.2, s = 0.55, delay = 0) {
  K.in(x, y, z, 0, () => {
    K.s(WOOD2, M.wood); K.cyl(0, -0.2, 0, 0.13, 0.1, h + 0.2, 7, { k0: 0.7 });
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; K.rod([Math.cos(a) * 0.55, -0.1, Math.sin(a) * 0.55], [0, 0.9, 0], 0.07, 0.06, 5); }
    K.s(STRAW, M.rope); K.cyl(0, 0.8, 0, 0.17, 0.17, 0.25, 8);
    K.s(IRON, M.metal); K.lathe(0, h - 0.1, 0, [[0.12, 0], [0.3, 0.2], [0.42, 0.45], [0.36, 0.45]], 10);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.rod([Math.cos(a) * 0.38, h + 0.3, Math.sin(a) * 0.38], [Math.cos(a) * 0.46, h + 0.65, Math.sin(a) * 0.46], 0.035, 0.02, 4); }
    K.s(EMBER, M.flow); K.lathe(0, h + 0.3, 0, [[0.38, 0], [0, 0.12]], 8);
  });
  H.fire({ x, y: y + h + 0.3, z, s }, { delay, light: 0.55 });
}

/** Taiko drum on a stand, head facing +Z. */
function drum(K, r) {
  K.in(0, r + 0.5, 0, 0, () => {
    K.s(0x9a3a24, M.wood); K.lathe(0, 0, 0, [[r * 0.85, -r * 0.6], [r, -r * 0.2], [r, r * 0.2], [r * 0.85, r * 0.6]], seg(20, 12));
    for (const s of SIDES) {
      K.in(0, s * r * 0.6, 0, 0, () => { K.s(0xd8c098, M.plain); K.lathe(0, 0, 0, [[r * 0.88, 0], [0, 0.02]], seg(20, 12)); K.s(0x3a2a2c, M.plain); K.annulus(0, 0.03, 0, r * 0.74, r * 0.8, 20);
        for (let i = 0; i < 3; i++) K.in(0, 0.03, 0, (i / 3) * TAU, () => { K.cyl(r * 0.25, 0, 0, r * 0.16, r * 0.16, 0.01, 10, { b: 0 }); K.slab([[r * 0.3, r * 0.12], [r * 0.1, r * 0.45], [r * 0.4, r * 0.3]], 0, 0.01, { b: 0 }); }); }, 1, s < 0 ? PI : 0);
      K.gold(BRONZE); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; K.ball(Math.cos(a) * r * 0.9, s * r * 0.5, Math.sin(a) * r * 0.9, r * 0.05, r * 0.05, r * 0.05, 5, 3); }
    }
  }, 1, PI / 2 - 0.25);
  K.s(WOOD2, M.wood);
  for (const s of SIDES) { K.beam([s * r * 0.9, 0, -r * 0.5], [s * r * 0.7, r * 1.3, 0], 0.18); K.beam([s * r * 0.9, 0, r * 0.6], [s * r * 0.7, r * 1.3, 0], 0.18); }
  K.box(0, 0.3, 0, r * 2, 0.2, 0.25);
}

/** Colossal clenched stone fist, knuckles up, about 7 units tall at scale 1. */
function greatFist(K, s) {
  const g = proto('fist', (P) => {
    const sdf = (x, y, z) => {
      let d = cap(x, y, z * 1.25, 0, -0.3, 0, 0, 0.9, 0, 0.5, 0.46);
      d = smin(d, ell(x, y, z, 0, 1.45, 0, 0.68, 0.62, 0.42), 0.15);
      for (let i = 0; i < 4; i++) {
        const fx = -0.48 + i * 0.32, l = [0, 0.08, 0.05, -0.07][i];
        let fd = cap(x, y, z, fx, 1.6, -0.15, fx, 2.12 + l, -0.1, 0.17);
        fd = Math.min(fd, cap(x, y, z, fx, 2.12 + l, -0.1, fx, 2.1 + l, 0.38, 0.17));
        fd = Math.min(fd, cap(x, y, z, fx, 2.1 + l, 0.38, fx, 1.62 + l * 0.5, 0.45, 0.165));
        d = smin(d, fd, 0.04);
      }
      const th = Math.min(cap(x, y, z, -0.62, 1.15, 0.1, -0.62, 1.5, 0.55, 0.24, 0.2), cap(x, y, z, -0.62, 1.5, 0.55, 0.1, 1.62, 0.68, 0.2, 0.16));
      return smin(d, th, 0.05);
    };
    P.s(0xb8ac9c, M.cut);
    sculpt(P, sdf, [-1, -0.2, -0.6], [0.9, 2.5, 1.0], Q < 0.6 ? 0.09 : 0.065, (x, y, z, ao) => 0.45 + 0.6 * ao);
  });
  K.in(0, 0, 0, 0, () => {
    K.in(0, 0, 0, 0, () => K.stamp(g), 3);
    for (let i = 0; i < 4; i++) { K.s(i === 3 ? RED : 0xe0d0b0, M.cloth); K.in(0, 0.6 + i * 0.55, 0, 0, () => K.cyl(0, 0, 0, 1.62, 1.6, 0.48, 14, { b: 0.1 }), [1, 1, 0.84], 0.05 * (i % 2 ? 1 : -1), 0.07 * (i % 2 ? -1 : 1)); }
  }, s);
}

export default hall('bruno', {
  seed: 33, fire: 'fire',
  light: { wave: 0xff8a30, lightH: 3.5, flicker: 0.14, haze: [20, 0.02, 0.55], hazeC: 0x3a2a34, lift: [5, 20, 1, 0.5] },
  mat: { strata: 1, rockScale: 12, brick: [1.8, 0.9] },
  mist: 0x7a6070, mistOpts: { gain: 0.6 }, shaft: [0xffb070, 0.3],
  cloth: { paint: (g, i, R) => (i % 2 ? claws(g, R) : fist(g, R)), trim: 0x2a2024, ink: 0x2a2024, tail: 1, lift: 0.08 },
}, (H) => {
  const { K, W, L, D, bx, bz } = H;
  const [cx, cz, hw, hd] = L.ground[0].rect, [, az, aw] = L.ground[1].rect;
  const dz = L.exit[1] - 2.0;
  const deck = makeDeck(hallField(D, L, { k: 0.8, grow: 0.3, south: aw + 0.3, north: 2.5, door: dz }), [-13, dz - 5, 13, L.entry[1] + 26]);
  const PIT = -1.6, RR = 6.6, rz = cz - 0.5;

  // ---------- canyon floor with glowing fissures
  H.floor(deck, /* glsl */`
    vec4 rk = texture2D(uRock, p*.07);
    c = mix(${gl(0x3e3034)}, ${gl(0x6a5048)}, rk.b)*(.85+.3*n1.r);
    c *= 1.-rk.a*.4;
    vec2 v = voro(p*.22+(n1.rg-.5)*1.2);
    float fis = (1.-smoothstep(0.,.07+aa*.3,v.x))*smoothstep(.35,.55,n1.g)*smoothstep(.5,2.5,-d);
    float hot = .7+.3*sin(uTime*1.5+v.y*30.);
    c = mix(c, vec3(.1,.03,.02), fis);
    glow = mix(vec3(1.6,.25,.02), vec3(2.6,1.,.15), smoothstep(.5,1.,fis))*fis*hot*(1.+uExcite*1.5);
    sheen = 0.;
  `, { key: 'pit', geo: new THREE.PlaneGeometry(120, 120).rotateX(-PI / 2).translate(0, PIT, -10) });

  // ---------- fighting floor
  H.floor(deck, /* glsl */`
    vec2 q = p-vec2(${f(cx)},${f(rz)}); float r = length(q), an = atan(q.y,q.x);
    vec2 sl = slabs(p, vec2(2.2,1.6));
    c = slabbed(mix(${gl(0x7a7274)}, ${gl(0x9a8c84)}, sl.y)*(.9+.2*n1.r)*(.93+.14*p1.r), sl.x, aa, .035);
    vec3 red = ${gl(0xb8342a)}, ink = ${gl(0x2e2428)}, sand = ${gl(0xc8ac88)}, cream = ${gl(0xf0e0c0)}, gold = ${gl(0xd89a40)};
    float ln = 0.;
    // timber walkway on the approach
    float walkm = fill(abs(p.x)-1.9, aa)*step(${f(rz)}, p.y);
    float pl = p.y/.6, pid = floor(pl), pe = min(fract(pl),1.-fract(pl))*.6;
    vec3 wc = ${gl(0x9a6440)}*(.85+.3*hdHash(vec2(pid,1.)))*(.9+.2*texture2D(uNoise, vec2(p.x*.2+pid, p.y*3.)).r);
    wc = slabbed(wc*.85, pe, aa, .02);
    c = mix(c, wc, walkm); c = mix(c, ink, band(abs(p.x)-1.95,.1,aa)*step(${f(rz)}, p.y));
    // chevrons pointing north
    vec2 ch = vec2(abs(p.x), mod(p.y, 2.4)-1.2);
    float chev = band(ch.y-ch.x*.7+.3, .1, aa)*step(ch.x,.9)*walkm*step(${f(rz + RR)}, p.y);
    c = mix(c, cream*.8, chev*.8); ln += chev*.4;
    // raked sand ring
    float ringm = fill(r-${f(RR)}, aa);
    float rake = sin(r*14.+n1.r*2.)*.5+.5;
    vec3 sc = sand*(.92+.1*rake*smoothstep(2.6,3.,r))*(.92+.16*p2.a)*(.94+.12*n1.g);
    // impact cracks
    vec2 v = voro(q*.8+3.);
    float cr = (1.-smoothstep(0.,.05,v.x))*smoothstep(.5,.7,texture2D(uNoise,q*.08+.3).g);
    sc *= 1.-cr*.35;
    // painted ring marks
    sc = mix(sc, red, band(r-${f(RR - 0.7)},.12,aa));
    float tick = step(.5, fract(an/6.2832*32.))*band(r-${f(RR - 1.05)},.12,aa);
    sc = mix(sc, ink, tick*.8);
    // centre stone with a fist
    float med = fill(r-2.7, aa);
    vec3 mc = mix(${gl(0x6a5a58)}, ${gl(0x4a3e42)}, r/2.7)*(.9+.2*p1.r);
    float rays = step(.5, fract(an/6.2832*16.));
    mc = mix(mc, red*.9, rays*fill(r-2.5,aa)*.7);
    vec2 fp = vec2(q.x, -q.y)/1.5;
    float fd = boxd(fp-vec2(0.,-.05), vec2(.55,.4))-.15;
    for (int i = 0; i < 4; i++) { float fi = float(i); fd = min(fd, boxd(fp-vec2(-.52+fi*.35, .5-((i==0||i==3)?.08:0.)), vec2(.06,.2))-.1); }
    fd = min(fd, boxd(fp-vec2(0.,-.7), vec2(.38,.25)));
    float fm = fill(fd*1.5, aa);
    float th = min(segd(fp, vec2(-.75,.1), vec2(.15,.1)), segd(fp, vec2(.15,-.25), vec2(-.3,-.25)));
    th = min(th, abs(length(fp-vec2(.15,-.075))-.175)+step(.15,fp.x)*0.+step(fp.x,.15)*9.);
    th = min(th, segd(fp, vec2(-.5,-.62), vec2(.5,-.62)));
    for (int i = 0; i < 3; i++) th = min(th, segd(fp, vec2(-.345+float(i)*.35,.75), vec2(-.345+float(i)*.35,.3)));
    mc = mix(mc, ink, fill(fd*1.5-.1,aa));
    mc = mix(mc, mix(cream, ink, band(th*1.5,.05,aa)), fm);
    sc = mix(sc, mc, med);
    sc = mix(sc, gold, band(r-2.75,.1,aa));
    ln = mix(ln, band(r-3.0,.05,aa)+cr*.5*uExcite, ringm);
    c = mix(c, sc, ringm);
    // border stones
    c = mix(c, ${gl(0x5a5258)}*(.9+.2*p1.r), fill(d-.8,aa));
    c = mix(c, red*.8, band(d-.95,.06,aa));
    sheen = .3*(1.-ringm);
    glow = ${gl(EMBER)}*ln*(.3+uExcite*2.2+uOpen*.4);
  `);
  for (const l of deck.loops) {
    W.s(STONE2, M.brick); rim(W, deck.f, l, [[0.5, PIT - 0.5, 0.5], [0.25, -0.3, 0.9]]);
    W.s(STONE); rim(W, deck.f, l, [[0.25, -0.3, 0.8], [0.3, -0.25], [0.3, -0.04], [0.25, 0.01], [-0.02, 0.01]]);
  }
  // straw bales edging the ring, flat enough to walk over
  const nb = 40;
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * TAU, a2 = a + (TAU / nb) * 0.86, P = (t) => [cx + Math.cos(t) * RR, 0.0, rz + Math.sin(t) * RR];
    K.s(K.vary(STRAW, 0.08), M.rope); K.tube([P(a), P((a + a2) / 2), P(a2)], 0.16, 7, { cap: true });
  }
  // rough kerb stones
  for (const e of deck.along(1.5, 0.35)) {
    if (e.z < dz + 1 || e.z > L.entry[1] + 6) continue;
    W.s(W.vary(e.i % 2 ? STONE : STONE2, 0.1)); W.rbox(e.x, 0.05, e.z, 1.35, 0.4 + (e.i % 3) * 0.08, 0.6, 0, e.ry + H.rnd(-0.06, 0.06), 0, { b: 0.08 });
  }

  // ---------- canyon walls
  const wallAt = (u) => { const a = lerp(-0.15 * PI, 1.15 * PI, u), R = 21; const x = Math.cos(a) * R * 1.05, z = -Math.sin(a) * R - 1; return { x, z, nx: -Math.cos(a), nz: Math.sin(a), h: 16 + 8 * Math.sin(u * 11) + 6 * Math.sin(a) }; };
  cliff(W, wallAt, { len: 85, y0: PIT - 1, col: ROCK[0], col2: ROCK[3], depth: 3.2, seed: 8, cap: 6, jag: 0.35 });
  for (const s of SIDES) {
    crag(W, s * 15, PIT, -14, 4, 16, ROCK[1], { n: 4 });
    crag(W, s * 17.5, PIT, -3, 3.2, 12, ROCK[2], { n: 3 });
    crag(W, s * 17, PIT, 8, 3, 9, ROCK[0], { n: 3 });
    crag(W, s * 15, PIT, 17, 3, 6, ROCK[3], { n: 3 });
  }
  // natural arch spanning the canyon
  rockTube(W, [[-20, 8, -20], [-10, 17, -24], [0, 19, -25], [10, 17, -24], [20, 8, -20]], (t) => 2.2 + Math.abs(t - 0.5) * 4, ROCK[1], { n: 9 });

  // ---------- gate hewn in the rock
  const FZ = dz - 0.3, open = [[-1.9, 0], [1.9, 0], [1.9, 4.4], [-1.9, 4.4]];
  for (const s of SIDES) {
    W.s(ROCK[3], M.rock, 1); W.blk(s * 7, PIT - 1, FZ - 3, 10, 16, 5, { b: 0.3 });
    for (let i = 0; i < 4; i++) { K.s(K.vary(i % 2 ? STONE : STONE2, 0.08)); K.blk(s * 2.75, i * 1.15, FZ, 1.7 - i * 0.05, 1.12, 1.8, { b: 0.12, ao: 0.2 }); }
    column(W, s * 4.6, PIT, FZ - 0.6, 1.6, 9, ROCK[0], { ry: 0.3 });
    column(W, s * 5.4, 5, FZ - 2.5, 1.5, 7, ROCK[1]);
  }
  W.s(ROCK[3], M.rock, 1); W.s(0x5a4650, M.rock, 1); W.blk(0, 4.4, FZ - 4.6, 6, 10, 4.8, { b: 0.2 }); W.blk(0, 4.4, FZ - 1.8, 4.4, 1.5, 1.4, { b: 0 });
  K.s(STONE); K.blk(0, 4.5, FZ, 8.4, 1.3, 2.2, { b: 0.15 });
  K.s(STONE2); K.blk(0, 5.8, FZ - 0.1, 7, 0.6, 1.8, { b: 0.1 });
  // sacred rope with paper streamers
  K.s(STRAW, M.rope); K.tube(sag([-4, 5.3, FZ + 1.3], [4, 5.3, FZ + 1.3], 0.7, 16), (t) => 0.18 + 0.2 * Math.sin(t * PI), 8);
  for (let i = -2; i <= 2; i++) {
    const x = i * 1.4, t = (x + 4) / 8, y = 5.3 - 0.7 * 4 * t * (1 - t) - 0.25;
    if (i % 2) { K.s(STRAW, M.rope); K.lathe(x, y - 0.9, FZ + 1.3, [[0.22, 0], [0.1, 0.7], [0.08, 0.95]], 7); }
    else { K.s(0xf8f4ec, M.plain); K.in(x, y, FZ + 1.45, 0, () => K.extrude([[-0.1, 0], [0.12, 0], [0.12, -0.3], [0.25, -0.3], [0.25, -0.6], [0.12, -0.6], [0.12, -0.9], [-0.1, -0.9], [-0.1, -0.7], [0.03, -0.7], [0.03, -0.4], [-0.1, -0.4]], 0, 0.02, { b: 0 })); }
  }
  H.passage(0, FZ - 1.1, open, 0xffa050, 0xfff0c0, 3.8);

  for (let i = 0; i < 7; i++) column(W, -7 + i * 2.3, 4, FZ - 3.4 - (i % 2), 1.8, 6 + ((i * 3) % 4) * 1.5 + Math.abs(i - 3) * 1.5, 0x5a4650);
  // twin fists flanking the gate, bursting from rubble
  for (const s of SIDES) {
    const x = s * 9.6, z = FZ + 1.6;
    W.s(STONE2); W.prism(x, PIT - 0.5, z, 3.4, 3.0, 2.0, 8);
    W.s(STONE); W.prism(x, PIT + 1.5, z, 3.1, 3.1, 0.4, 8);
    W.s(RED, M.plain); W.prism(x, PIT + 1.0, z, 3.2, 3.16, 0.25, 8);
    K.in(x, PIT + 1.2, z, -s * 0.55, () => greatFist(K, 1.0), 1, 0.12, s * 0.1);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; boulder(K, x + Math.cos(a) * 2.2, PIT + 1.8, z + Math.sin(a) * 2.2, H.rnd(0.5, 0.8), H.rnd(0.6, 1.0), ROCK[i % 4]); }
    H.light(x - s * 1.5, 4, z + 4, 9, 0xffa060, 0.6);
  }
  // a great war gong crowns the gate
  K.in(0, 6.4, FZ - 0.3, 0, () => {
    K.s(RED, M.wood); for (const s of SIDES) { K.cyl(s * 2.6, 0, 0, 0.28, 0.24, 4.6, 10); K.gold(BRONZE); K.cyl(s * 2.6, 0, 0, 0.4, 0.36, 0.4, 10); K.s(RED, M.wood); }
    K.s(0x2e2628, M.wood); K.sweep(curve([[-3.8, 5.0, 0], [-2, 4.6, 0], [2, 4.6, 0], [3.8, 5.0, 0]], 12), [[-0.35, -0.2], [0.35, -0.2], [0.35, 0.2], [-0.35, 0.2]]);
    K.s(RED, M.wood); K.box(0, 4.0, 0, 6.2, 0.3, 0.3);
    K.s(STRAW, M.rope); for (const s of SIDES) K.rod([s * 0.9, 3.9, 0], [s * 0.8, 3.3, 0], 0.05, 0.05, 4);
  });
  const gong = H.part((P) => {
    P.in(0, -2.0, 0, 0, () => {
      P.gold(0xd8a040); P.lathe(0, 0, 0, [[0, -0.15], [1.7, -0.15], [1.8, 0], [1.75, 0.12], [1.5, 0.15], [0.7, 0.18], [0.5, 0.35], [0, 0.42]], 40);
      P.s(0x6a4424, M.metal); P.annulus(0, 0.19, 0, 1.2, 1.3, 40); P.annulus(0, 0.2, 0, 0.9, 0.95, 40);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; P.ball(Math.cos(a) * 1.55, 0.17, Math.sin(a) * 1.55, 0.08, 0.06, 0.08, 6, 4); }
    }, 1, PI / 2);
  }, 0, 10.3, FZ - 0.3);
  let swing = 0;
  H.tick((dt, t) => { gong.rotation.x = Math.sin(t * 14) * 0.06 * swing; });
  H.halo(0, 8.3, FZ + 0.5, 4, EMBER, 0.35);
  H.sp.add(SP.rays, [0, 8.3, FZ - 1], 0xff7030, 10, { k: 0.5, grp: 1 });

  // ---------- door: a stone slab bound with chains
  const slab = H.part((P) => {
    P.s(0x8a7a70, M.cut); P.blk(0, 0, 0, 3.9, 4.5, 0.6, { b: 0.1 });
    P.s(STONE2); P.box(0, 2.2, 0.3, 3.2, 3.8, 0.1, { b: 0.05 });
    P.s(IRON, M.metal); for (const y of [0.7, 3.7]) { P.box(0, y, 0.36, 3.9, 0.35, 0.12); for (let i = -3; i <= 3; i++) P.ball(i * 0.55, y, 0.43, 0.07, 0.07, 0.05, 6, 4); }
    P.s(RED, M.plain); P.disc(0, 2.2, 0.34, 1.05, 0.05, 28);
    P.gold(BRONZE); P.torus(0, 2.2, 0.38, 1.08, 0.08, 28, 5);
  }, 0, 0, FZ - 0.2);
  const chains = H.part((P) => { P.s(0x5a5660, M.metal); chain(P, [-2.3, 4.3, 0], [2.3, 0.4, 0], 0.15, 0.42); chain(P, [2.3, 4.3, 0.05], [-2.3, 0.4, 0.05], 0.15, 0.42); P.gold(BRONZE); P.puff(0, 2.3, 0.2, 0.9, 0.8, 0.4, 0.4, 12); }, 0, 0, FZ + 0.55);
  const seal = H.add(sigil((g, R) => runeCircle(g, R, 8, (g2, r) => fist(g2, r * 0.8)), 0xff8030, 2), 0, 2.3, FZ + 1.1);
  H.pose((k) => {
    const a = smooth(0, 0.35, k), b = smooth(0.25, 1, k);
    chains.visible = a < 0.99; chains.position.y = -a * a * 3; chains.scale.setScalar(1 - a * 0.3); chains.rotation.z = a * 0.3;
    slab.position.set(Math.sin(k * 90) * 0.04 * (b > 0 && b < 1 ? 1 : 0), -b * 4.7, FZ - 0.2); slab.visible = b < 0.99;
    seal.material.uniforms.uA.value = (1 - a) * (1 + Math.sin(a * PI) * 2); seal.scale.setScalar(1.5 + a); seal.visible = a < 0.99;
  });

  // ---------- training terraces on both flanks
  for (const s of SIDES) {
    const tx = s * (hw + 3.6);
    W.s(STONE2, M.brick); W.blk(tx, PIT - 0.5, cz, 5, 2.3, hd * 2 + 1, { b: 0.1, ao: 0.4 });
    W.s(0x8a7a70, M.cut); W.blk(tx, 0.2, cz, 5.2, 0.2, hd * 2 + 1.2, { b: 0.05 });
    const ty = 0.4;
    // rope fence
    for (let i = 0; i <= 5; i++) {
      const z = cz - hd + i * (hd * 2 / 5), x = s * (hw + 1.4);
      K.s(WOOD2, M.wood); K.cyl(x, ty, z, 0.16, 0.14, 1.2, 8); K.s(RED, M.plain); K.cyl(x, ty + 1.2, z, 0.18, 0.12, 0.15, 8);
      if (i < 5) { K.s(STRAW, M.rope); K.tube(sag([x, ty + 1.0, z], [x, ty + 1.0, z + hd * 2 / 5], 0.3, 8), 0.06, 5); K.tube(sag([x, ty + 0.55, z], [x, ty + 0.55, z + hd * 2 / 5], 0.2, 8), 0.05, 5); }
    }
    // rows of posts
    for (let i = 0; i < 5; i++) post(K, tx - s * 0.6 + (i % 2) * s * 1.2, ty, cz - 6 + i * 2.6, 2.2 + (i % 3) * 0.3, -s * PI / 2, i % 2 === 0);
    // gallows with a heavy bag
    const gz = cz + 6.6;
    K.in(tx + s * 0.5, ty, gz, 0, () => {
      K.s(WOOD, M.wood); for (const e of SIDES) K.blk(e * 1.4, 0, 0, 0.3, 4, 0.3); K.box(0, 4, 0, 3.6, 0.35, 0.35);
      for (const e of SIDES) K.beam([e * 1.4, 3.1, 0], [e * 0.7, 3.9, 0], 0.15);
      K.s(IRON, M.metal); K.rod([0, 3.9, 0], [0, 3.2, 0], 0.03, 0.03, 4);
      K.s(s > 0 ? RED : 0x3a5a8a, M.gloss); K.lathe(0, 1.1, 0, [[0, 0], [0.4, 0.05], [0.48, 0.3], [0.48, 1.8], [0.4, 2.05], [0, 2.1]], 14);
      K.s(0x2a2428, M.plain); for (const y of [1.5, 2.7]) K.cyl(0, y, 0, 0.5, 0.5, 0.14, 14, { top: false });
    });
    // stone weights and a split boulder
    K.in(tx + s * 1.3, ty, cz - 7.2, 0.3, () => { K.s(IRON, M.metal); K.rod([-1.3, 0.6, 0], [1.3, 0.6, 0], 0.07); for (const e of SIDES) { K.s(STONE); K.rod([e * 0.8, 0.6, 0], [e * 1.2, 0.6, 0], 0.6, 0.6, 10, { bottom: true }); } });
    for (let i = 0; i < 3; i++) { K.s(K.vary(STONE, 0.1)); K.ball(tx + s * 1.6, ty + 0.35 + (i === 2 ? 0.5 : 0), cz + 3.6 + (i === 2 ? 0.4 : i * 0.8), 0.42, 0.4, 0.42, 10, 8); }
    // banner poles
    for (let i = 0; i < 3; i++) {
      const z = cz - 5 + i * 5.5, x = tx + s * 2.2;
      K.s(WOOD2, M.wood); K.cyl(x, ty, z, 0.14, 0.11, 7.5, 7); K.rod([x, ty + 7.2, z], [x - s * 1.9, ty + 7.2, z], 0.07);
      K.gold(BRONZE); K.ball(x, ty + 7.6, z, 0.2);
      H.cloth.hang(x - s * 1.0, ty + 7.15, z, -s * 0.35, 1.4, 4.2, i % 2 ? 0xe8dcc0 : 0xe07a30, i % 2, 0.8);
    }
    // torches along the terrace
    for (let i = 0; i < 3; i++) torch(H, K, s * (hw + 1.5), ty, cz + 6.4 - i * 6.4, 2.0, 0.6, 0.3 + i * 0.2);
    // drums beside the gate
    K.in(s * 5.6, 0, cz - hd - 1.3, -s * 0.75, () => drum(K, 0.95));
    W.s(STONE2, M.brick); W.blk(s * 5.6, PIT - 0.5, cz - hd - 2.5, 6, 2.1, 4.5, { b: 0.1 });
    // great braziers
    W.s(STONE2); W.prism(s * 3.6, PIT - 0.5, dz + 1.6, 1.2, 1.0, 2.1, 8);
    H.fire(brazier(K, s * 3.6, 0, dz + 1.6, 1.15, 1.1, { col: STONE, trim: BRONZE }), { delay: 0.9, r: 7 });
  }
  // fill between gate and pit
  W.s(STONE2, M.brick); W.blk(0, PIT - 0.5, (dz + cz - hd) / 2 - 1, 8, 2.05, 7, { b: 0 });

  // ---------- approach: torches, boulders, stepping posts
  for (const s of SIDES) {
    for (let i = 0; i < 3; i++) {
      const z = L.entry[1] + 1 - i * 3.6, x = s * (aw + 1.3);
      column(W, x, PIT - 0.5, z, 0.8, 2.1, ROCK[i % 4]);
      torch(H, K, x, 0, z, 1.6, 0.5, i * 0.12);
    }
    cluster(K, s * 9.5, PIT, 11.5, 1.5, 2.8, ROCK[0], 3);
    cluster(K, s * 13, PIT, 15, 2.0, 3.4, ROCK[2], 3);
    cluster(K, s * 8, PIT, 17, 1.1, 2.0, ROCK[1], 2);
    // balance posts rising from the pit
    for (let i = 0; i < 7; i++) { const x = s * (6.5 + (i % 3) * 1.3 + H.rnd(0, 0.4)), z = 7.6 + Math.floor(i / 3) * 1.3 + (i % 2) * 0.3; if (Math.hypot(x - s * 9.5, z - 11.5) < 2) continue; K.s(K.vary(WOOD, 0.12), M.wood); const h = H.rnd(1.6, 2.8); K.cyl(x, PIT, z, 0.32, 0.3, h, 9, { k0: 0.6 }); K.s(STRAW, M.rope); K.cyl(x, PIT + h - 0.4, z, 0.33, 0.33, 0.2, 9, { top: false }); }
    // a boulder split clean in two
    for (const e of SIDES) boulder(K, s * 12.5 + e * 0.9, PIT, 9.5, 1.5, 3.4, ROCK[2], { flat: 0.55, ry: PI / 2, rx: 0, rz: 0, tilt: 0 });
    crystals(K, s * 14, PIT, -10.5, 1.6, 0xffa040, 6);
    crystals(K, s * 10, PIT, 13.5, 1.0, 0xffa040, 5);
    H.light(s * 10, PIT, 12, 7, 0xff6020, 0.45); H.light(s * 16, PIT, 0, 8, 0xff6020, 0.5);
    H.sp.box(SP.rise, 30, [s > 0 ? 5 : -16, PIT, -12, s > 0 ? 16 : -5, PIT + 0.5, 16], 0xff8030, 0.06, { k: 3, a: 7, b: 0.4 });
  }
  for (let i = 0; i < count(50, 20); i++) { const x = H.rnd(-18, 18), z = H.rnd(-14, 20); if (deck.f(x, z) < 0.8 || (Math.abs(x) > hw && Math.abs(x) < hw + 6.5 && Math.abs(z - cz) < hd + 1)) continue; boulder(W, x, PIT, z, H.rnd(0.2, 0.7), H.rnd(0.3, 0.8), H.pick(ROCK)); }

  H.add(dome(H.U, `float h = max(D.y,0.); c = mix(${gl(0xa05a48)}, ${gl(0x1e1424)}, pow(h,.4)); c = mix(c, ${gl(0x3a2a34)}, 1.-smoothstep(-.1,.1,D.y));`));
  H.sp.box(SP.mote, 70, [-12, 0.5, -12, 12, 7, 14], 0xffc080, 0.05, { k: 1.5, a: 1 });
  H.shaft(bx, bz, 2.8, 1.1); H.shaft(1, 2, 2.4, 0.8); H.shaft(-1, 10, 1.8, 0.6);
  for (let i = 0; i < 8; i++) H.mists.push({ x: (i % 2 ? 1 : -1) * H.rnd(14, 18), y: 1, z: -14 + i * 4, w: 6, h: 2.5, a: 0.3 });

  // ---------- events
  const ring = H.ring(0xff8030, 0.9), ring2 = H.ring(0xffc060, 0.7);
  const dust = H.burst({ n: 50, col: 0xc8a080, col2: 0xa08068, k: 0.8, r: 8, up: 0.8, size: 0.9, mode: 3, solid: true });
  const dust2 = H.burst({ n: 40, col: 0xb09078, k: 0.8, r: 4, up: 1, size: 0.8, mode: 1, solid: true, seed: 8 });
  const sparks = H.burst({ n: 120, col: 0xff8030, col2: 0xffd060, r: 7, up: 4, grav: 5, size: 0.09, mode: 1, stretch: 3 });
  const sparks2 = H.burst({ n: 100, col: 0xff8030, col2: 0xffd060, r: 5, up: 1, grav: 4, size: 0.1, mode: 0, stretch: 3, seed: 5 });
  // rocks that leap from the ground around the ring
  const rocks = H.part((P) => { for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, x = Math.cos(a) * (RR + 1.1), z = Math.sin(a) * (RR + 1.1); if (Math.abs(x) < 2.5) continue; column(P, x, -0.3, z, 0.45, 1.2 + (i % 3) * 0.5, ROCK[i % 4], { ry: -a, rz: -0.3 }); } }, cx, 0, rz);
  const lift = (k) => { rocks.visible = k > 0.01; rocks.scale.y = Math.max(0.01, k); };
  const ignite = (v) => { if (H.flames) H.flames.material.uniforms.uIgnite.value = v; };
  lift(0);
  H.reset = () => { swing = 0; lift(0); ignite(9); for (const b of [dust, dust2, sparks, sparks2]) b.set(1); setA(ring, 0); setA(ring2, 0); };
  let hit = false;
  H.on('intro', 1.4, (k) => {
    ignite(k >= 1 ? 9 : k * 1.5);
    if (!hit && k > 0.55) { hit = true; H.quake(0.6); H.flash(0xffa060, 0.15); }
    H.excite(pulse(k, 0.6, 0.75)); swing = H.st.excite;
    const e = (k - 0.55) / 0.45;
    H.ripple(ring, e, bx, bz, 13); H.sweep(e, bx, bz, 16, 0.8);
    dust.set(e, bx, 0.3, bz); sparks.set(e, bx, 0.2, bz);
    lift(k < 0.55 ? 0 : k < 0.8 ? ease.out(clamp((k - 0.55) / 0.1, 0, 1)) : 1 - smooth(0.8, 1, k));
  }, () => { hit = false; });
  H.on('defeat', 1.5, (k) => {
    if (!hit && k > 0.2) { hit = true; H.quake(0.5); }
    H.excite(pulse(k, 0.2, 0.5) * 0.7); swing = H.st.excite;
    H.ripple(ring, k / 0.6, bx, bz, 13); H.ripple(ring2, (k - 0.12) / 0.6, bx, bz, 10); H.sweep(k / 0.7, bx, bz, 16, 0.7);
    sparks2.set((k - 0.2) / 0.6, 0, 2.3, FZ + 1.2); dust2.set((k - 0.3) / 0.7, 0, 0.2, FZ + 1);
    H.unseal(k, 0.15, 0.95);
  }, () => { hit = false; });
});
