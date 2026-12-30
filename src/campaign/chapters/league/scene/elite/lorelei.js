import * as THREE from 'three';
import { lerp, smooth, ease, clamp } from '../../../../../core.js';
import { hall, pulse } from './hall.js';
import { M, PI, TAU, SIDES, seg, count, Q, mix, rim, makeDeck, hallField, gothic, archPath, wallWith, moulding, gem, shard, spire, loft, ngon, facets, diamond, curve } from './kit.js';
import { gl, f } from './mat.js';
import { SP, dome, sigil, runeCircle, setA } from './fx.js';
import { flake } from './emblems.js';

// Lorelei's hall: a palace of ice spires on a frozen lake, under an aurora.

const ICE = 0x58b4f0, ICE2 = 0x3478dc, DEEP = 0x1c3c98, PALE = 0xb4e2ff, SNOW = 0xf2f8ff, SILVER = 0xc8dcf4, GLOW = 0x50d0ff, VIOLET = 0x9a90ff;
const LAKE = -0.45;

function snowflake3d(K, r, th = r * 0.08) {
  for (let i = 0; i < 6; i++) K.in(0, 0, 0, 0, () => {
    K.extrude([[-r * 0.06, 0], [r * 0.06, 0], [r * 0.05, r * 0.85], [0, r], [-r * 0.05, r * 0.85]], -th, th, { b: th * 0.4 });
    for (const [y, l] of [[0.42, 0.34], [0.66, 0.22]]) for (const s of SIDES) K.in(0, r * y, 0, 0, () => K.extrude([[-r * 0.04, 0], [r * 0.04, 0], [0, r * l]], -th * 0.8, th * 0.8, { b: 0 }), 1, 0, -s * 0.9);
  }, 1, 0, (i / 6) * TAU);
  gem(K, 0, 0, th, r * 0.2, 6, r * 0.14);
}

/** Cluster of leaning ice spires. */
function cluster(H, K, x, y, z, s, n = 5) {
  K.s(K.vary(ICE, 0.1), M.ice); spire(K, x, y, z, s * 0.32, s * 2.2, { lean: 0.08, dir: H.rnd(0, 6), tip: 0.4 });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + H.rnd(0, 1), h = s * H.rnd(0.7, 1.5);
    K.s(K.vary(i % 3 ? ICE2 : i % 2 ? VIOLET : PALE, 0.1), i % 4 === 3 ? M.crystal : M.ice);
    spire(K, x + Math.cos(a) * s * 0.3, y, z + Math.sin(a) * s * 0.3, h * 0.2, h, { lean: H.rnd(0.3, 0.7), dir: -a, tip: 0.4 });
  }
  K.s(SNOW, M.snow); K.ball(x, y, z, s * 0.9, s * 0.28, s * 0.8, seg(10, 7), 5, { wob: 0.15 });
}

/** Palace tower: stacked hexagonal drums ending in a needle. */
function tower(K, x, y, z, r, h) {
  const tiers = 3; let yy = y, rr = r;
  for (let i = 0; i < tiers; i++) {
    const th = h * [0.36, 0.24, 0.16][i];
    K.s(i % 2 ? ICE : mix(ICE, PALE, 0.4), M.ice);
    K.push(x, yy, z); loft(K, ngon(6), [{ y: 0, s: rr * 1.08, k: 0.7 }, { y: th * 0.1, s: rr, k: 0.85 }, { y: th, s: rr * 0.9, k: 1.05 }], { fold: 0.99, chamfer: 0.1 }); K.pop();
    K.s(SILVER, M.metal); K.prism(x, yy + th - 0.1, z, rr * 1.02, rr * 1.12, r * 0.25, 6, { a0: 0 });
    // lancet windows and corner pinnacles
    for (let j = 0; j < 6; j++) {
      const a = (j / 6) * TAU, m = a + PI / 6;
      K.s(PALE, M.ice); spire(K, x + Math.cos(a) * rr * 0.95, yy + th, z + Math.sin(a) * rr * 0.95, rr * 0.16, rr * 1.3, { tip: 0.7 });
      if (Math.sin(m) > -0.2) K.in(x + Math.cos(m) * rr * 0.86, yy + th * 0.2, z + Math.sin(m) * rr * 0.86, PI / 2 - m, () => {
        K.glow(GLOW, 0.75); K.extrude(gothic(rr * 0.4, th * 0.62, rr * 0.4, 4), -0.1, 0.06, { b: 0, back: false });
      });
    }
    yy += th; rr *= 0.72;
  }
  K.s(PALE, M.ice); spire(K, x, yy, z, rr * 1.25, h * 0.34, { tip: 0.9, k0: 0.9, k1: 1.4 });
  K.s(GLOW, M.crystal); shard(K, x, yy + h * 0.36, z, r * 0.16, r * 0.5);
}

/** Frozen waterfall: a curtain of fused icicle columns. */
function falls(H, K, x, z, w, h, ry = 0) {
  K.in(x, LAKE, z, ry, () => {
    const n = count(Math.round(w * 2.2), 6);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1) - 0.5, px = u * w, r = (w / n) * H.rnd(0.7, 1.2), bulge = (1 - Math.abs(u) * 1.6) * 0.8;
      if (i % 3 === 1) K.s(0x60c8f0, M.crystal); else K.s(mix(0x80d0ff, 0xf0faff, H.rnd(0.2, 1)), M.ice);
      const top = h * H.rnd(0.92, 1.02), pts = [];
      for (let j = 0; j <= 8; j++) { const t = j / 8; pts.push([px + Math.sin(t * 5 + i) * 0.08, top * (1 - t), bulge + (1 - Math.exp(-t * 9)) * 1.1 + t * t * 1.2 - 0.8]); }
      const ph = H.rnd(0, 6);
      K.tube(pts, (t) => r * (0.8 + 0.35 * Math.sin(t * 14 + ph) + t * t * 0.9), 7, { k: (t) => lerp(1.25, 0.8, t) });
    }
    for (let i = 0; i < n; i++) { K.s(PALE, M.ice); const px = H.rnd(-0.55, 0.55) * w; K.rod([px, h, 0.3 + H.rnd(0, 0.4)], [px, h - H.rnd(1, 3.5), 0.5], 0.18, 0.01, 5, { crease: 2 }); }
    for (let i = 0; i < 7; i++) { K.s(i % 2 ? SNOW : PALE, i % 2 ? M.snow : M.ice); K.ball(H.rnd(-0.6, 0.6) * w, 0.1, H.rnd(1, 2.6), H.rnd(0.7, 1.4), H.rnd(0.4, 0.9), H.rnd(0.7, 1.2), 9, 6, { wob: 0.2 }); }
  });
}

function icicles(H, K, a, b, n, len) {
  K.s(PALE, M.ice);
  for (let i = 0; i < n; i++) { const t = (i + H.rnd(0.2, 0.8)) / n, x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t), z = lerp(a[2], b[2], t), l = len * H.rnd(0.4, 1.2); K.rod([x, y, z], [x, y - l, z], l * 0.13 + 0.03, 0.005, 5, { crease: 2 }); }
}

export default hall('lorelei', {
  seed: 21,
  light: { wave: 0x60c8ff, lightH: 5, flicker: 0.04, haze: [24, 0.018, 0.5], hazeC: 0x24489a, rim: 0x80c0ff, rimK: 0.15, glass: [0x2a80ff, 0x60e0ff] },
  mat: { shade: 0xc8dcff, iceGlow: 0.6, brick: [1.6, 0.8] },
  mist: 0xb0d4ff, mistOpts: { gain: 0.7 }, shaft: [0x80c0ff, 0.26],
  cloth: { paint: (g, i, R) => flake(g, R), trim: 0xe8f4ff, ink: 0xf4fbff, tail: 0, lift: 0.1 },
}, (H) => {
  const { K, W, L, D, bx, bz } = H;
  const [cx, cz, cr] = L.ground[0].disc, [ox, oz] = L.ground[1].oval;
  const dz = L.exit[1] - 2.0; // door plane
  const deck = makeDeck(hallField(D, L, { k: 1.6, south: 2.45, north: 2.45, door: dz }), [-13, dz - 5, 13, L.entry[1] + 26]);

  // ---------- frozen lake
  const lake = new THREE.PlaneGeometry(160, 160).rotateX(-PI / 2).translate(0, LAKE, -20);
  H.floor(deck, /* glsl */`
    vec2 q = p + (n1.rg-.5)*1.5;
    vec2 v1 = voro(q*.32), v2 = voro(q*.9+7.);
    float depth = smoothstep(0., 7., -d);
    c = mix(${gl(0x3a8ae0)}, ${gl(0x12307e)}, depth*.85 + n1.r*.3 - .1);
    c *= .9+.2*v1.y;
    float crack = (1.-smoothstep(0., .025+aa*.4, v1.x))*.8 + (1.-smoothstep(0., .03+aa, v2.x))*.35*smoothstep(.4,.6,n1.g);
    c = mix(c, ${gl(0xd8f4ff)}, crack*.7);
    float frost = smoothstep(.6,.75,n1.g*.8+p1.r*.25)*.6 + (1.-smoothstep(0.,1.4,-d+(n1.r-.5)*1.5));
    c = mix(c, ${gl(0xdceeff)}, clamp(frost,0.,1.)*.75);
    sheen = 1.6*(1.-clamp(frost,0.,1.));
    glow = ${gl(GLOW)}*crack*(.12+.25*(.5+.5*sin(uTime+v1.y*20.)))*(1.+uExcite*4.);
  `, { key: 'lake', geo: lake, out: /* glsl */`
    // aurora mirrored in the ice
    vec3 Rf = reflect(-Vw, normalize(vec3((n1.r-.5)*.08, 1., (n1.g-.5)*.08)));
    float au = texture2D(uNoise, vec2(Rf.x*.6+uTime*.01, Rf.z*.3)).r;
    outgoingLight += mix(vec3(.05,.5,.4), vec3(.3,.15,.6), n1.g)*smoothstep(.45,.75,au)*fr*sheen*.5;` });

  // ---------- causeway of frosted marble
  H.floor(deck, /* glsl */`
    vec2 q = p-vec2(${f(cx)},${f(cz)}); float r = length(q);
    vec2 g = rot(.7854)*p/1.3; vec2 id = floor(g), fr2 = fract(g);
    float e = min(min(fr2.x,1.-fr2.x),min(fr2.y,1.-fr2.y))*1.3, h = hdHash(id);
    c = mix(${gl(0xa8c8ee)}, ${gl(0xd8e8fa)}, h*.8);
    c = mix(c, c*vec3(.75,.85,1.), (1.-smoothstep(0.,.02,abs(n1.r-.5)))*.6);
    c *= .95+.1*p1.r;
    c = mix(c, ${gl(0x7aa0d8)}, (1.-smoothstep(.01,.03+aa,e))*.6);
    vec3 blue = ${gl(0x3a78d0)}, navy = ${gl(0x24489a)}, ice = ${gl(0x8cd8ff)}, white = ${gl(0xf4faff)};
    float ln = 0.;
    // processional runner
    float ax = abs(p.x);
    float run = fill(ax-1.5, aa);
    vec3 rc = mix(blue, navy, smoothstep(0.,1.5,ax));
    vec2 m = vec2(p.x, mod(p.y,2.4)-1.2);
    float dm = abs(m.x)+abs(m.y)*.8;
    rc = mix(rc, ice, fill(dm-.45,aa)*.8); rc = mix(rc, white, band(dm-.7,.03,aa));
    rc = mix(rc, white, band(ax-1.3,.04,aa));
    c = mix(c, rc, run); c = mix(c, white, band(ax-1.55,.06,aa));
    ln += fill(dm-.2,aa)*run;
    // great snowflake court
    float R0 = ${f(cr - 0.6)};
    float court = fill(r-R0, aa);
    vec2 sl = rings(q, 1.4, 1.8);
    vec3 cc = mix(${gl(0x7eaee8)}, ${gl(0xb0d0f4)}, sl.y);
    cc = mix(cc, ${gl(0x6a98dc)}, (1.-smoothstep(.01,.03+aa,sl.x))*.5);
    float an = atan(q.y,q.x);
    float pet = abs(fract(an/6.2832*12.)-.5)*2.;
    cc = mix(cc, ice, fill(pet - sin(clamp((r-4.6)/2.6,0.,1.)*3.14)*.7, aa*3.)*step(4.6,r)*.6);
    cc = mix(cc, navy, band(r-(R0-.55),.4,aa));
    float tk = (fract(an/6.2832*48.)-.5)*(6.2832*(R0-.55)/48.);
    float rune = fill(abs(tk)+abs(r-(R0-.55))-.24, aa);
    cc = mix(cc, white, rune); ln = mix(ln, rune, court);
    cc = mix(cc, white, band(abs(r-(R0-.55))-.42,.05,aa));
    // medallion
    float med = fill(r-4.4, aa);
    vec3 mc = mix(${gl(0x4a90e0)}, navy, smoothstep(0.,4.4,r));
    vec2 fq = fold(q, 6.);
    float fl = segd(fq, vec2(0.), vec2(3.7,0.))-.11;
    fl = min(fl, segd(fq, vec2(1.5,0.), vec2(2.4,.95))-.08);
    fl = min(fl, segd(fq, vec2(2.5,0.), vec2(3.1,.6))-.07);
    fl = min(fl, polyd(q, 6., .5236)-.7);
    float flm = fill(fl, aa);
    mc = mix(mc, ${gl(0x2c5cb8)}, fill(abs(fl)-.12,aa)*.5);
    mc = mix(mc, white, flm);
    mc = mix(mc, ice, fill(polyd(q,6.,.5236)-.4,aa));
    mc = mix(mc, white, band(r-4.1,.05,aa));
    cc = mix(cc, mc, med); cc = mix(cc, white, band(r-4.45,.1,aa));
    ln = mix(ln, flm*.6+band(r-4.7,.05,aa), fill(r-4.8,aa));
    c = mix(c, cc, court);
    // small medallion on the approach
    vec2 q2 = p-vec2(${f(ox)},${f(oz + 3.2)}); float r2 = length(q2);
    vec3 m2 = mix(navy, blue, r2/1.9); vec2 f2 = fold(q2, 8.);
    float st = fill(f2.y-(1.6-f2.x)*.22, aa);
    m2 = mix(m2, white, st);
    c = mix(c, m2, fill(r2-1.9,aa)); c = mix(c, white, band(r2-1.95,.07,aa)); ln = mix(ln, st*.5, fill(r2-2.,aa));
    // rim
    c = mix(c, white, fill(d-.75,aa)); c = mix(c, blue, band(d-.45,.14,aa));
    ln += band(d-.45,.03,aa)*.8;
    sheen = 1.;
    float chase = .5+.5*sin(r*1.2-uTime*2.+p.y*.3);
    glow = ${gl(GLOW)}*ln*(.25+.25*chase+uExcite*1.2+uOpen*.3);
  `);
  for (const l of deck.loops) {
    W.s(ICE2, M.ice); rim(W, deck.f, l, [[0.15, LAKE - 0.3, 0.7], [0.1, -0.15]]);
    W.glow(GLOW, 0.8); rim(W, deck.f, l, [[0.12, -0.3], [0.12, -0.22]]);
    W.s(SNOW, M.marble); rim(W, deck.f, l, [[0.1, -0.16, 0.8], [0.16, -0.12], [0.16, -0.03], [0.12, 0.005], [-0.02, 0.005]]);
  }

  // ---------- balustrade and lamp posts around the court
  const post = (x, z, s = 1) => {
    K.in(x, 0, z, 0, () => {
      K.s(PALE, M.marble); K.prism(0, -0.6, 0, 0.42, 0.36, 1.0, 6); K.prism(0, 0.4, 0, 0.24, 0.18, 1.3, 6);
      K.s(SILVER, M.metal); K.prism(0, 1.7, 0, 0.2, 0.36, 0.2, 6);
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; K.horn([[Math.cos(a) * 0.3, 1.85, Math.sin(a) * 0.3], [Math.cos(a) * 0.42, 2.2, Math.sin(a) * 0.42], [Math.cos(a) * 0.25, 2.6, Math.sin(a) * 0.25]], 0.05, 0.01, 5, 5); }
      K.s(GLOW, M.crystal); shard(K, 0, 2.3, 0, 0.2, 0.42);
    }, s);
    H.halo(x, 2.3 * s, z, 1.8 * s, GLOW, 0.5); H.light(x, 2, z, 5, 0x60b8ff, 0.55);
  };
  const edgePts = deck.along(0.9, 0.05);
  edgePts.forEach((e, i) => {
    if (e.z < dz + 1.5 || e.z > L.entry[1] + 1) return;
    const north = e.z < cz + 2;
    if (i % 7 === 0 && Math.abs(e.x) > 2.6) post(e.x + e.nx * 0.3, e.z + e.nz * 0.3, north ? 1.15 : 0.8);
    else if (north && Math.abs(e.x) > 3) { K.s(i % 2 ? ICE : PALE, M.ice); spire(K, e.x + e.nx * 0.2, -0.1, e.z + e.nz * 0.2, 0.16, i % 2 ? 0.8 : 1.15, { tip: 0.5 }); }
  });
  // entrance threshold
  for (const s of SIDES) post(s * 3.3, L.entry[1] + 0.8, 0.9);

  // ---------- the palace front
  const FZ = dz - 0.4, door = gothic(3.6, 4.6, 1.8, 8);
  W.in(0, 0, FZ, 0, () => {
    W.s(mix(ICE2, ICE, 0.6), M.brick); wallWith(W, 12, 14, door, -3, 0, 0.08);
    W.s(PALE, M.ice); W.extrude([[-6.2, 14], [6.2, 14], [0, 19.5]], -3, 0.1, { b: 0.1 });
    W.s(SILVER, M.metal); moulding(W, gothic(4.2, 5.0, 2.0, 8), 0.15, 0.5, 0.5);
    W.s(PALE, M.ice); moulding(W, gothic(5.0, 5.5, 2.3, 8), 0.2, 0.6, 0.8);
    W.glow(GLOW, 0.8); W.tube(archPath(gothic(3.75, 4.72, 1.9, 8), 0.42), 0.05, 4);
    // rose window
    W.in(0, 8.5, 0.05, 0, () => {
      W.s(0x6070c0, M.glass); W.disc(0, 0, 0, 2.6, 0.05, 32);
      W.s(SILVER, M.metal); W.torus(0, 0, 0.15, 2.7, 0.22, 40, 8);
      W.s(PALE, M.ice); W.torus(0, 0, 0.1, 3.1, 0.3, 40, 6);
    });
    for (const s of SIDES) {
      W.in(s * 4.4, 2.2, 0.02, 0, () => { W.s(0xffffff, M.glass); W.extrude(gothic(1.3, 4.5, 1.4, 5), 0, 0.06, { b: 0, back: false }); W.s(PALE, M.ice); moulding(W, gothic(1.5, 4.7, 1.5, 5), 0.1, 0.25, 0.3); });
      W.s(ICE, M.ice); W.blk(s * 6, -1, 0.3, 1.4, 15, 1.6, { b: 0.1, ao: 0.3 });
      spire(W, s * 6, 14, 0.3, 0.8, 5, { tip: 0.7 });
      W.s(SILVER, M.metal); W.beam([s * 6.3, 13.9, 0.2], [0, 19.6, 0.2], 0.4, 0.4);
    }
    W.s(PALE, M.ice); spire(W, 0, 19, -1, 0.7, 6, { tip: 0.8 });
    W.s(DEEP, M.plain); W.box(0, 3, -2.9, 4, 6, 0.2, { b: 0 });
  });
  H.passage(0, FZ - 1.6, door, 0x70c8ff, 0xf0faff);

  // towers and wings
  for (const s of SIDES) {
    tower(W, s * 8.6, LAKE - 0.5, FZ - 0.5, 2.3, 24);
    tower(W, s * 17, LAKE - 0.5, FZ + 1.5, 2.0, 19);
    tower(W, s * 13, LAKE, FZ - 12, 3, 34);
    tower(W, s * 25, LAKE, FZ - 4, 2.6, 26);
    // wing wall carrying a frozen fall
    W.in(s * 12.8, LAKE, FZ + 0.2, -s * 0.22, () => {
      W.s(mix(DEEP, ICE2, 0.6), M.brick); W.blk(0, -0.5, -1.5, 8, 10, 3, { b: 0.1, ao: 0.4 });
      W.s(SNOW, M.snow); W.blk(0, 9.4, -1.4, 8.3, 0.5, 3.4, { b: 0.2 });
      W.s(SILVER, M.metal); W.blk(0, 9.1, 0.05, 8, 0.25, 0.3);
      for (let i = -3; i <= 3; i++) { W.s(PALE, M.ice); spire(W, i * 1.1, 9.8, -0.4, 0.3, i % 2 ? 1.4 : 2.2, { tip: 0.7 }); }
      icicles(H, W, [-4, 9.1, 0.25], [4, 9.1, 0.25], count(16, 8), 1.3);
    });
    falls(H, W, s * 12.9, FZ + 1.2, 5.2, 9.8, -s * 0.3);
    H.light(s * 12.5, 3, FZ + 4, 8, 0x70c0ff, 0.6);
    H.mists.push({ x: s * 12.5, y: 0.6, z: FZ + 4, w: 5, h: 1.6, a: 0.5 });
    H.cloth.hang(s * 8.6, 8.2, FZ + 1.9, 0, 1.7, 4.6, 0x2c64c8, 0, 0.6);
    K.s(SILVER, M.metal); K.rod([s * 8.6 - 1.1, 8.25, FZ + 1.9], [s * 8.6 + 1.1, 8.25, FZ + 1.9], 0.07);
  }
  tower(W, 0, LAKE, FZ - 16, 4.2, 44);

  // ---------- colonnade of ice along both sides
  for (const s of SIDES) {
    for (let i = 0; i < 6; i++) {
      const z = FZ + 9 + i * 5.2, x = s * (15.5 + Math.sin(i * 0.8) * 0.8), h = 11 - i * 0.9;
      K.in(x, LAKE, z, 0, () => {
        K.s(PALE, M.marble); K.prism(0, -0.3, 0, 1.3, 1.1, 1.4, 6);
        K.s(ICE, M.ice); loft(K, ngon(6), [{ y: 1, s: 0.85, k: 0.7 }, { y: h * 0.5, s: 0.7, k: 0.95 }, { y: h, s: 0.6, k: 1.1 }, { y: h + 3.5, s: 0.02, k: 1.4 }], { fold: 0.99, chamfer: 0.1, cap: false });
        K.s(SILVER, M.metal); for (const y of [1.2, h * 0.62]) K.prism(0, y, 0, 0.95 - y * 0.02, 0.95 - y * 0.02, 0.3, 6, { a0: 0 });
        for (let j = 0; j < 4; j++) { const a = j * 1.7 + i; K.s(ICE2, M.ice); spire(K, Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1, 0.35, H.rnd(1.5, 3.2), { lean: 0.4, dir: -a }); }
      });
      if (i < 5) {
        const z2 = z + 5.2, x2 = s * (15.5 + Math.sin((i + 1) * 0.8) * 0.8), y = h * 0.62 + LAKE;
        const pts = []; for (let j = 0; j <= 10; j++) { const t = j / 10; pts.push([lerp(x, x2, t), y + Math.sin(t * PI) * 2.4 - t * 0.5 + (1 - Math.abs(t * 2 - 1)) * 0.6, lerp(z, z2, t)]); }
        K.s(PALE, M.ice); K.tube(pts, 0.28, 6);
        for (let j = 1; j < 10; j += Q < 0.6 ? 2 : 1) { const p = pts[j]; K.rod(p, [p[0], p[1] - H.rnd(0.5, 1.4), p[2]], 0.12, 0.005, 5, { crease: 2 }); }
      }
      if (i < 4) {
        H.cloth.hang(x - s * 1.0, h * 0.6, z + 0.6, -s * 0.7, 1.4, 3.6, i % 2 ? 0x5a58c8 : 0x2c64c8, 0, 0.7);
        K.s(SILVER, M.metal); K.rod([x, h * 0.6 + 0.05, z], [x - s * 1.0, h * 0.6 + 0.05, z + 0.6], 0.06);
      }
      H.light(x - s * 1.5, 2, z, 6, i % 2 ? 0x9080ff : 0x50c0ff, 0.5);
    }
    // glacier walls beyond
    for (let i = 0; i < 9; i++) {
      const z = -30 + i * 7, x = s * H.rnd(22, 27), h = H.rnd(12, 22);
      W.s(mix(DEEP, ICE2, H.rnd(0.3, 1)), M.ice);
      W.push(x, -1, z, H.rnd(0, 3)); loft(W, ngon(7), [{ y: 0, s: 6, k: 0.6 }, { y: h * 0.6, s: 4.5, k: 0.9 }, { y: h, s: H.rnd(0.5, 2.5), x: H.rnd(-1, 1), k: 1.2 }], { fold: 0.9 }); W.pop();
    }
  }
  for (let i = 0; i < 11; i++) {
    const x = -45 + i * 9, h = H.rnd(16, 30);
    W.s(mix(DEEP, ICE2, H.rnd(0.2, 0.8)), M.ice);
    W.push(x, -1, -48 - H.rnd(0, 8)); loft(W, ngon(7, i), [{ y: 0, s: 9, k: 0.6 }, { y: h * 0.5, s: 6, k: 0.9 }, { y: h, s: 0.3, x: H.rnd(-2, 2), k: 1.2 }], { fold: 0.9, cap: false }); W.pop();
  }

  // ---------- crystal gardens on the lake
  const garden = [[12.3, -1.5, 1.6], [11.8, -6.5, 2.3], [6.4, -12.6, 1.2], [12.5, 7, 1.2], [18, 4, 2.6], [18.5, -6, 3], [12, 15, 1.2]];
  for (const [x, z, s] of garden) for (const sd of SIDES) {
    const jx = sd * x + H.rnd(-0.4, 0.4), jz = z + H.rnd(-0.6, 0.6);
    if (H.edge(jx, jz) < s * 0.8) continue;
    cluster(H, K, jx, LAKE, jz, s, count(5, 3));
    H.light(jx, 1, jz, 3 + s * 2, GLOW, 0.45);
    H.sp.many(SP.glint, 5, (R) => [jx + (R() - 0.5) * s * 1.5, LAKE + R() * s * 2, jz + (R() - 0.5) * s], 0xc0f0ff, 0.22, { k: 2.5 });
  }
  // waves frozen mid-break, curling toward the causeway
  for (const s of SIDES) for (const [x, z, sc] of [[11.4, 3.5, 1], [10, 10.5, 0.6]]) {
    K.in(s * x, LAKE, z, s > 0 ? PI : 0, () => {
      const prof = curve([[-2.6, -0.3, 0], [-1.0, 1.0, 0], [-0.1, 2.6, 0], [0.9, 3.3, 0], [1.8, 2.9, 0], [2.0, 2.1, 0]], 12);
      const nu = seg(18, 10), at = (u, v, off = 0) => {
        const t = v * 12, i = Math.min(11, Math.floor(t)), a = prof[i], b = prof[i + 1], w = t - i;
        const env = Math.pow(Math.sin(u * PI), 0.7) * (0.85 + 0.15 * Math.sin(u * 17));
        const px = lerp(a[0], b[0], w), py = lerp(a[1], b[1], w), nx = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nx, ny) || 1;
        const th = off * (1 - v * 0.85) * env;
        return [lerp(-1.5, px, 0.35 + 0.65 * env) + (nx / l) * th + Math.sin(u * 9) * 0.15, py * env + (ny / l) * th - 0.1, (u - 0.5) * 6.5];
      };
      const G = [];
      for (let j = 0; j <= 24; j++) { const v = j <= 12 ? j / 12 : (24 - j) / 12, o = j <= 12 ? 0.5 : -0.5; G.push(Array.from({ length: nu + 1 }, (_, i) => [...at(i / nu, v, o), lerp(0.65, 1.35, v)])); }
      K.s(0x70c4f8, M.ice); facets(K, G, (p, i, j) => at((i + 0.5) / nu, j < 12 ? (j + 0.5) / 12 : (23.5 - j) / 12, 0), 0.8);
      for (let i = 2; i < nu - 1; i++) {
        const p = at(i / nu, 1), q = at(i / nu, 0.62, 0.5);
        K.s(SNOW, M.ice); K.rod(p, [p[0], p[1] - 0.4 - (i % 3) * 0.3, p[2]], 0.12, 0.01, 5, { crease: 2 });
        if (i % 2) { K.s(i % 4 === 1 ? GLOW : PALE, i % 4 === 1 ? M.crystal : M.ice); K.spike(q, [q[0] + 0.5, q[1] + 0.5 + (i % 3) * 0.2, q[2]], 0.14, 5); }
      }
      K.s(SNOW, M.snow); K.ball(-0.8, 0, 0, 2.0, 0.35, 3.4, 12, 5, { wob: 0.15 });
    }, sc);
    H.light(s * x, 2, z, 6, GLOW, 0.5);
  }
  // drifting floes
  for (let i = 0; i < count(40, 16); i++) {
    const x = H.rnd(-20, 20), z = H.rnd(-14, 22);
    if (deck.f(x, z) < 1.2) continue;
    W.s(mix(SNOW, PALE, H.R()), M.snow); W.ball(x, LAKE, z, H.rnd(0.4, 1.3), H.rnd(0.08, 0.2), H.rnd(0.4, 1.1), 8, 4, { wob: 0.25 });
  }

  // ---------- floating great snowflake and orbiting shards
  const floaters = [];
  for (let i = 0; i < 6; i++) {
    const a = PI + ((i + 0.5) / 6) * PI, x = cx + Math.cos(a) * (cr + 1.6), z = cz + Math.sin(a) * (cr + 1.6) + 1;
    if (Math.abs(x) < 3.5) continue;
    const m = H.part((P) => { P.s(i % 2 ? GLOW : 0x90b0ff, M.crystal); shard(P, 0, 0, 0, 0.45, 1.3, 6, { mid: 0.3 }); P.s(SILVER, M.metal); P.ring(0, 0, 0, 0.75, 0.05, 20, 4); }, x, 4.2, z, { cast: false });
    floaters.push({ m, y: 4 + (i % 3) * 0.8, ph: i * 1.3 });
    H.halo(x, 4.4, z, 2.4, GLOW, 0.35);
  }
  // a crown of shards circling high behind the boss
  const haloRing = new THREE.Group(); H.add(haloRing, 0, 8.5, FZ + 1.2);
  const crownM = H.part((P) => { for (let i = 0; i < 12; i++) P.in(0, 0, 0, 0, () => { P.s(i % 2 ? GLOW : 0xb0c8ff, M.crystal); shard(P, 0, 3.0, 0, i % 2 ? 0.16 : 0.24, i % 2 ? 0.4 : 0.65); }, 1, 0, (i / 12) * TAU); P.glow(0xd8f4ff, 0.8); snowflake3d(P, 2.2, 0.12); }, 0, 0, 0, { cast: false, parent: haloRing });
  H.sp.add(SP.rays, [0, 8.5, FZ + 1.5], 0x60b8ff, 9, { k: 0.5, grp: 1 });
  H.halo(0, 8.5, FZ + 2.2, 5, 0x60c0ff, 0.45);

  // ---------- door of ice
  const half = (s) => [[0, 0], ...door.slice(1).filter(([x]) => x >= -1e-6).map(([x, y]) => [x * s, y])];
  const leaves = SIDES.map((s) => H.part((P) => {
    const pts = half(s).map(([x, y]) => [x - s * 1.8, y]);
    P.s(DEEP, M.gloss); P.extrude(pts, -0.2, 0.2, { b: 0.06 });
    P.s(ICE, M.ice); for (let i = 0; i < 3; i++) P.extrude(diamond(0.3, 0.5).map(([x, y]) => [x - s * 0.9, y + 1.0 + i * 1.1]), 0.2, 0.3, { b: 0.03 });
    P.s(SILVER, M.metal); P.box(-s * 1.72, 2.1, 0.22, 0.12, 4.2, 0.1); P.box(-s * 0.9, 0.25, 0.22, 1.8, 0.3, 0.1);
  }, s * 1.8, 0, FZ - 0.3));
  const seal = H.add(sigil((g, R) => runeCircle(g, R, 12, (g2, r) => flake(g2, r * 0.85)), 0x70d8ff, 2.2), 0, 2.3, FZ + 1.1);
  const bars = H.part((P) => { for (let i = 0; i < 9; i++) { const x = -1.6 + i * 0.4; P.s(i % 2 ? PALE : ICE, M.ice); spire(P, x, 0, (i % 2) * 0.3, 0.3, 0.8 + ((i * 7) % 5) * 0.3 + Math.abs(x) * 1.3, { lean: -x * 0.15, tip: 0.5 }); } }, 0, 0, FZ + 0.3);
  H.pose((k) => {
    const a = smooth(0, 0.45, k), b = smooth(0.3, 1, k);
    bars.scale.set(1, Math.max(0.001, 1 - a), 1); bars.visible = a < 0.99; bars.position.y = -a * 0.5;
    leaves.forEach((l, i) => { l.rotation.y = -SIDES[i] * b * 1.75; });
    seal.material.uniforms.uA.value = (1 - a) * (1 + Math.sin(a * PI) * 2); seal.scale.setScalar(1.7 + a * 1.2); seal.visible = a < 0.99;
  });
  H.halo(0, 2.3, FZ + 1.2, 3, GLOW, 0.35, { grp: -1 });

  // ---------- sky, snow, mist, light
  H.add(dome(H.U, /* glsl */`
    float h = max(D.y, 0.);
    c = mix(${gl(0x2c5cb0)}, ${gl(0x081040)}, pow(h, .5));
    c += vec3(.8,.9,1.)*stars(D, 60.)*smoothstep(.05,.3,h);
    float az = atan(D.x, -D.z);
    for (int i = 0; i < 2; i++) {
      float fi = float(i);
      float base = .16 + fi*.12 + .06*sin(az*3.+fi*2.+uTime*.05) + .05*texture2D(uNoise, vec2(az*.5+fi, uTime*.005)).r;
      float y = D.y-base;
      float cur = texture2D(uNoise, vec2(az*2.5+uTime*.01+fi*.3, fi*.4)).g;
      float a = smoothstep(-.02,.03,y)*exp(-max(y,0.)*7.)*(.3+cur*1.4);
      c += mix(vec3(.1,1.,.7), vec3(.5,.3,1.), clamp(y*5.+fi*.4,0.,1.))*a*(.9+uExcite);
    }
    c = mix(c, ${gl(0x24489a)}, 1.-smoothstep(-.1,.05,D.y));`));
  H.sp.box(SP.flake, 900, [-24, 14, -24, 24, 16, 22], 0xf4faff, 0.07, { k: 1.3, a: 15, b: 3 });
  H.sp.box(SP.glint, 60, [-14, 0.3, -14, 14, 5, 14], 0xa0e0ff, 0.16, { k: 2.2 });
  for (let i = 0; i < count(16, 8); i++) { const s = i % 2 ? 1 : -1; H.mists.push({ x: s * H.rnd(9, 18), y: LAKE + 0.25 + (i % 3) * 0.2, z: H.rnd(-12, 16), w: H.rnd(4, 7), a: 0.35, flat: true }); }
  H.shaft(bx, bz, 2.6, 1); H.shaft(-3, 4, 2, 0.7); H.shaft(4, -9, 1.8, 0.7);

  // ---------- events
  let spin = 0;
  H.tick((dt, t) => {
    spin += dt * (0.15 + H.st.excite * 3);
    crownM.rotation.z = spin; haloRing.position.y = 8.5 + Math.sin(t * 0.8) * 0.15;
    for (const q of floaters) { q.m.position.y = q.y + Math.sin(t * 1.1 + q.ph) * 0.3 + H.st.excite * 0.8; q.m.rotation.y = t * 0.6 + q.ph + spin * 2; }
  });
  const ring = H.ring(0x60c8ff, 1.0), ring2 = H.ring(0xc0f0ff, 0.7);
  const swirl = H.burst({ n: 160, col: 0x80d8ff, col2: 0xffffff, r: 6, up: 3, size: 0.1, mode: 2, stretch: 3 });
  const nova = H.burst({ n: 140, col: 0x80d8ff, col2: 0xffffff, r: 9, up: 1.2, size: 0.12, mode: 3, stretch: 2 });
  const shatter = H.burst({ n: 140, col: 0xa0e0ff, col2: 0xffffff, r: 5, up: 1, grav: 4, size: 0.13, mode: 0, stretch: 2 });
  // ring of ice spikes that erupts around the court
  const spikes = H.part((P) => { for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, x = Math.cos(a) * (cr + 0.6), z = Math.sin(a) * (cr + 0.6); if (Math.abs(x) < 3.4) continue; P.s(i % 2 ? 0x90e0ff : PALE, M.crystal); spire(P, x, -0.2, z, 0.35, 1.6 + (i % 3) * 0.7, { lean: 0.35, dir: -a, tip: 0.6 }); } }, cx, 0, cz, { cast: false });
  const grow = (k) => { spikes.visible = k > 0.01; spikes.scale.set(1, Math.max(k, 0.01), 1); };
  grow(0);
  H.reset = () => { grow(0); for (const b of [swirl, nova, shatter]) b.set(1); setA(ring, 0); setA(ring2, 0); };
  H.on('intro', 1.4, (k) => {
    H.excite(pulse(k, 0.4, 0.7));
    swirl.set(k / 0.6, bx, 0, bz); nova.set((k - 0.4) / 0.6, bx, 0.1, bz);
    H.ripple(ring, (k - 0.4) / 0.6, bx, bz, 12); H.sweep((k - 0.4) / 0.6, bx, bz, 16, 0.5);
    grow(k < 0.4 ? 0 : k < 0.75 ? ease.back(clamp((k - 0.4) / 0.2, 0, 1)) : 1 - smooth(0.75, 1, k));
  });
  H.on('defeat', 1.5, (k) => {
    H.excite(pulse(k, 0.15, 0.5) * 0.8);
    H.ripple(ring, k / 0.7, bx, bz, 14); H.ripple(ring2, (k - 0.15) / 0.7, bx, bz, 10); H.sweep(k / 0.8, bx, bz, 18, 0.5);
    shatter.set((k - 0.2) / 0.75, 0, 2.4, FZ + 1);
    H.unseal(k, 0.2, 0.95);
  });
});
