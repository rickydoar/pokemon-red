import * as THREE from 'three';
import { lerp, smooth, ease, clamp } from '../../../../../core.js';
import { shader } from '../../../../../hd/shared.js';
import { hall, pulse } from '../elite/hall.js';
import { M, PI, TAU, SIDES, count, rim, makeDeck, hallField, archPts, gothic, archPath, wallWith, moulding, gem, spire, pillar, brazier, crag, cliff, sag } from '../elite/kit.js';
import { gl, f } from '../elite/mat.js';
import { SP, dome, sigil, runeCircle, setA, ADD } from '../elite/fx.js';
import { dragon, claws } from '../elite/emblems.js';
import { PAL, dragonHead, serpent, guardian } from './dragon.js';

// Lance's hall: a crimson and gold sanctum on a causeway over a burning chasm, guarded by colossal dragons.

const OBS = 0x3a2c38, OBS2 = 0x56404c, STONE = 0x7a6070, CRIMSON = 0xb01e30, CRIMSON2 = 0x7a1424, GOLD = 0xe8b04a, GOLD2 = 0xb07a30, EMBER = 0xff5a28;
const DEEP = -34;
const STONEPAL = { ...PAL, body: 0x7a6a80, dark: 0x4a3a4c, belly: 0xd8a850, wing: 0xa02030 };
const GOLDPAL = { ...PAL, body: 0xc8903a, dark: 0x8a5a24, belly: 0xf0d080, gold: 0xf4cc60, horn: 0xfff0c8, eye: 0xff3020 };

/** Square obsidian pier rising out of the chasm. */
function pier(K, x, z, r, top) {
  K.s(OBS, M.brick); K.prism(x, DEEP, z, r * 1.5, r, top - DEEP, 8, { k0: 0.4 });
  K.s(OBS2); K.prism(x, top - 1.2, z, r, r * 1.2, 0.8, 8); K.prism(x, top - 0.4, z, r * 1.25, r * 1.25, 0.4, 8);
  K.gold(GOLD); K.prism(x, top - 1.5, z, r * 1.04, r * 1.06, 0.3, 8);
  K.s(CRIMSON, M.gloss); K.prism(x, top - 3.2, z, r * 1.07, r * 1.05, 1.2, 8);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + PI / 4; K.chase(EMBER, i / 8, 0.8); K.rbox(x + Math.cos(a) * r * 1.0, top - 6, z + Math.sin(a) * r * 1.0, 0.15, 4, 0.15, 0, -a, 0, { b: 0 }); }
}

/** Lacquered column with a golden dragon coiled around it. */
function coilPillar(K, x, y, z, r, h, ph = 0) {
  pillar(K, x, y, z, r, h, { col: CRIMSON, trim: GOLD, base: OBS, kind: M.gloss, flutes: 0 });
  const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24, a = ph + t * TAU * 1.6; pts.push([x + Math.cos(a) * r * 1.15, y + h * (0.15 + t * 0.6), z + Math.sin(a) * r * 1.15]); }
  const e = pts[24], a = ph + TAU * 1.6;
  pts.push([x + Math.cos(a + 0.3) * r * 1.8, e[1] + r * 0.8, z + Math.sin(a + 0.3) * r * 1.8]);
  serpent(K, pts, r * 0.32, { pal: GOLDPAL, n: 60, spines: 18, up: [0, 1, 0] });
  const hd = pts[25];
  dragonHead(K, hd[0], hd[1], hd[2], r * 0.75, Math.atan2(Math.cos(a + 0.3), Math.sin(a + 0.3)), 0.2, { pal: GOLDPAL, key: 'gold' });
}

export default hall('lance', {
  seed: 61, fire: 'crimson', half: 40,
  light: { wave: 0xffa040, lightH: 5, flicker: 0.1, deep: [-6, -34, 0.85], deepC: [0.75, 0.1, 0.03], haze: [26, 0.015, 0.5], hazeC: 0x3a1018, lift: [10, 30, 1, 0.6], rim: 0xff6040, rimK: 0.2, glass: [0xff4020, 0xffb030], flow: [[0.5, 0.04, 0.01], [2.0, 0.55, 0.08]] },
  mat: { brick: [2, 1], strata: 0.8, rockScale: 16 },
  mist: 0xc04030, mistOpts: { gain: 0.5 }, shaft: [0xffb070, 0.26],
  cloth: { paint: (g, i, R) => (i % 2 ? claws(g, R) : dragon(g, R)), trim: 0xf0b848, ink: 0xf4c860, tail: 0, lift: 0.12 },
}, (H) => {
  const { K, W, L, D, bx, bz } = H;
  const cw = L.ground[0].w, [cx, cz, rx, rz] = L.ground[1].oval;
  const dz = L.exit[1] - 2.2;
  const deck = makeDeck(hallField(D, L, { k: 1.5, grow: 0.35, south: cw + 0.35, north: 2.75, door: dz, run: 30 }), [-15, dz - 5, 15, L.entry[1] + 32]);

  // ---------- the chasm
  const abyss = new THREE.Mesh(new THREE.PlaneGeometry(260, 260).rotateX(-PI / 2).translate(0, DEEP, -20), shader({
    uniforms: { uExcite: H.U.uExcite },
    vertexShader: 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uExcite; varying vec3 vW; void main(){
      vec2 p = vW.xz*.012; float a = texture2D(uNoise, p+vec2(0.,uTime*.006)).r, b = texture2D(uNoise, p*2.1+a*.4-uTime*.008).g;
      float vein = 1.-smoothstep(0.,.12,abs(b-.5));
      float hot = max(vein, smoothstep(.55,.8,a));
      vec3 c = mix(vec3(.25,.03,.02), mix(vec3(1.4,.2,.03), vec3(2.6,1.,.2), smoothstep(.6,1.,hot)), hot)*(.8+.4*a)*(1.+uExcite*.6);
      gl_FragColor = vec4(mix(c, vec3(.75,.1,.03), .35+.65*smoothstep(40.,110.,length(vW-cameraPosition))),1.); }`,
  }));
  H.add(abyss);

  // ---------- causeway floor
  H.floor(deck, /* glsl */`
    vec2 q = p-vec2(${f(cx)},${f(cz)}); float r = length(q), an = atan(q.y,q.x);
    vec3 obs = ${gl(0x3c2e3c)}, obs2 = ${gl(0x5a4656)}, red = ${gl(0xa01a2c)}, red2 = ${gl(0x6a1020)}, gold = ${gl(0xe0a840)}, cream = ${gl(0xc8a890)};
    vec2 sl = slabs(p, vec2(2.,2.));
    c = mix(obs, obs2, sl.y)*(.92+.16*n1.r);
    c = mix(c, c*1.5, (1.-smoothstep(0.,.015,abs(texture2D(uNoise,p*.1).g-.5)))*.5);
    c = slabbed(c, sl.x, aa, .02);
    float ln = 0.;
    // crimson runner with scale pattern
    float ax = abs(p.x), run = fill(ax-1.8, aa);
    vec2 sc = p*vec2(2.2,2.6); float row = floor(sc.y); sc.x += mod(row,2.)*.5; vec2 sf = fract(sc)-vec2(.5,0.);
    float sd = length(sf*vec2(1.,.9));
    vec3 rc = mix(red2, red, smoothstep(.1,.7,sd))*(1.-.3*smoothstep(.6,.68,sd));
    rc = mix(rc, gold, band(ax-1.6,.06,aa)); rc = mix(rc, gold, band(ax-1.42,.02,aa));
    vec2 m = vec2(p.x, mod(p.y,4.)-2.);
    float dm = abs(m.x)+abs(m.y)*.7;
    rc = mix(rc, obs, fill(dm-.75,aa)); rc = mix(rc, gold, band(dm-.75,.05,aa));
    float chev = band(m.y-abs(m.x)*.8+.1,.07,aa)*step(abs(m.x),.4) + band(m.y-abs(m.x)*.8-.25,.07,aa)*step(abs(m.x),.3);
    rc = mix(rc, gold, clamp(chev,0.,1.));
    c = mix(c, rc, run); ln += clamp(chev,0.,1.)*run;
    // the court
    float e = length(q/vec2(${f(rx)},${f(rz)}));
    float court = fill((e-.97)*${f(rz)}, aa);
    vec2 rs = rings(q, 1.6, 2.2);
    vec3 cc = slabbed(mix(${gl(0x4a3848)}, ${gl(0x6a5262)}, rs.y)*(.92+.16*p1.r), rs.x, aa, .025);
    float spoke = abs(fract(an/6.2832*16.)-.5)*6.2832/16.*r;
    cc = mix(cc, red2, fill(spoke-(r-5.)*.12, aa)*step(5.,r)*.8);
    float rimE = (e-.86)*${f(rz)};
    cc = mix(cc, red2, band(rimE,.55,aa));
    cc = mix(cc, gold, band(abs(rimE)-.55,.06,aa));
    float tk = (fract(an/6.2832*56.)-.5)*1.0;
    float rune = fill(abs(tk)+abs(rimE)*.8-.3, aa);
    cc = mix(cc, gold, rune);
    float cl = 0.; cl += rune;
    // medallion: a dragon's eye in a sunburst
    float med = fill(r-5., aa);
    vec3 mc = mix(red, red2, smoothstep(0.,5.,r));
    vec2 fq = fold(q, 12.);
    float ray = fill(fq.y-(4.6-fq.x)*.16, aa)*step(2.,fq.x);
    mc = mix(mc, gold*.9, ray);
    vec2 eq = vec2(q.x, q.y);
    float eye = max(length(eq-vec2(0.,1.9))-3.1, length(eq+vec2(0.,1.9))-3.1);
    mc = mix(mc, obs*.6, fill(eye-.25,aa));
    mc = mix(mc, gold, band(eye-.2,.08,aa));
    float iris = length(eq);
    vec3 ic = mix(${gl(0xffd060)}, ${gl(0xe04a20)}, smoothstep(.3,1.6,iris))*(.9+.15*sin(atan(eq.y,eq.x)*24.));
    mc = mix(mc, ic, fill(eye,aa));
    float pup = max(length(eq-vec2(1.6,0.))-1.85, length(eq+vec2(1.6,0.))-1.85);
    mc = mix(mc, vec3(.02,.01,.01), fill(pup,aa)*fill(eye,aa));
    cc = mix(cc, mc, med); cc = mix(cc, gold, band(r-5.05,.14,aa)); cc = mix(cc, gold, band(r-5.4,.04,aa));
    cl = mix(cl, fill(eye,aa)*(1.-fill(pup,aa))*.5 + band(r-5.4,.04,aa), fill(r-5.5,aa));
    c = mix(c, cc, court); ln = mix(ln, cl, court);
    // border
    c = mix(c, obs*.8, fill(d-.7,aa)); c = mix(c, gold, band(d-.72,.06,aa)); c = mix(c, red, band(d-.4,.12,aa));
    sheen = 1.3*(1.-run*(1.-court)*.7);
    float chase = smoothstep(.6,1.,sin(p.y*.5+uTime*2.5));
    glow = ${gl(0xff8a30)}*(ln*(.2+chase*.5+uExcite*2.+uOpen*.4) + band(d-.4,.03,aa)*(.4+uExcite*1.5));
  `);
  for (const l of deck.loops) {
    W.s(OBS, M.brick); rim(W, deck.f, l, [[-3, DEEP, 0.4], [-1.5, -8, 0.6], [-0.2, -2.2, 0.8], [0.2, -1.4, 0.9], [0.2, -0.4]]);
    W.s(CRIMSON, M.gloss); rim(W, deck.f, l, [[0.22, -1.3], [0.22, -0.6]]);
    W.gold(GOLD); rim(W, deck.f, l, [[0.25, -1.45], [0.25, -1.3], [0.2, -1.28]]); rim(W, deck.f, l, [[0.25, -0.6], [0.25, -0.45]]);
    W.s(STONE); rim(W, deck.f, l, [[0.2, -0.45, 0.8], [0.3, -0.35], [0.3, -0.05], [0.25, 0.01], [-0.02, 0.01]]);
  }
  // gold studs and corbels along the rim
  for (const e of deck.along(2.2, 0.25)) {
    if (e.z < dz + 0.5) continue;
    W.in(e.x, -0.95, e.z, e.ry, () => { W.gold(GOLD); gem(W, 0, 0, 0, 0.25, 4, 0.15); });
  }

  // ---------- balustrade and braziers
  const rail = deck.along(1.0, 0.0);
  rail.forEach((e, i) => {
    const n = rail[(i + 1) % rail.length];
    if (e.z < dz + 0.8) return;
    const onCourt = e.z < cz + rz + 1;
    if (onCourt && e.z > cz + 3) return; // keep the near side of the court open
    K.s(OBS2); K.lathe(e.x, 0, e.z, [[0.16, 0], [0.1, 0.2], [0.13, 0.4], [0.08, 0.7]], 6, { crease: -1 });
    if (n.z > dz + 0.8 && !(n.z < cz + rz + 1 && n.z > cz + 3)) { K.gold(GOLD); K.beam([e.x, 0.78, e.z], [n.x, 0.78, n.z], 0.26, 0.14, { ext: 0.1, b: 0 }); K.s(CRIMSON2); K.beam([e.x, 0.06, e.z], [n.x, 0.06, n.z], 0.4, 0.14, { ext: 0.1, b: 0 }); }
  });
  const total = L.entry[1] - dz;
  for (let z = L.entry[1] + 12, i = 0; z > cz + rz + 1.5; z -= 6, i++) for (const s of SIDES) {
    const x = s * (cw + 1.25);
    W.s(OBS2); W.prism(x, -3, z, 0.5, 1.0, 3, 8); W.gold(GOLD); W.prism(x, -0.3, z, 1.05, 1.05, 0.3, 8);
    H.fire(brazier(K, x, 0, z, 0.7, 1.3, { col: OBS2, trim: GOLD, bowl: 0x2a2028 }), { pal: 'fire', delay: clamp((L.entry[1] - z) / total, 0, 1), light: 0.5 });
  }
  for (let i = 0; i < 10; i++) {
    const a = PI * 0.85 + (i / 9) * PI * 1.3, x = cx + Math.cos(a) * (rx + 1.3), z = cz + Math.sin(a) * (rz + 1.3);
    if (Math.abs(x) < 4.5) continue;
    W.s(OBS2); W.prism(x, -3, z, 0.6, 1.2, 3, 8); W.gold(GOLD); W.prism(x, -0.3, z, 1.25, 1.25, 0.3, 8);
    H.fire(brazier(K, x, 0, z, 1.0, 1.4, { col: OBS2, trim: GOLD, bowl: 0x2a2028 }), { pal: i % 2 ? 'gold' : 'fire', delay: clamp((L.entry[1] - z) / total, 0, 1) });
  }

  // colossal serpents rising from the chasm on either side of the causeway
  for (const s of SIDES) {
    const x = s * 13, z = 6.5;
    pier(W, x, z, 2.0, -1.0);
    const pts = [];
    for (let i = 0; i <= 30; i++) { const t = i / 30, a = (t * TAU * 2.0) * s + (s > 0 ? PI * 0.5 : PI * 0.5), r = lerp(4.6, 3.1, t); pts.push([x + Math.cos(a) * r, lerp(-24, -1, t), z + Math.sin(a) * r]); }
    pts.push([x + s * 1.2, 1.2, z + 2.4], [x + s * 2.0, 3.6, z], [x + s * 0.6, 5.0, z - 1.4], [x - s * 1.4, 4.7, z - 0.6]);
    serpent(K, pts, 1.1, { pal: PAL, n: count(130, 80), spines: 36 });
    const h = pts[pts.length - 1];
    dragonHead(K, h[0] - s * 0.4, h[1] + 0.1, h[2] + 0.2, 2.3, -s * 0.95, 0.3, { pal: PAL, key: 'a', whiskers: true });
    K.s(0xffc060, M.crystal); K.ball(x, 0.6, z, 0.8, 0.8, 0.8, 16, 12);
    K.gold(GOLD); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; K.horn([[x + Math.cos(a) * 0.7, -1, z + Math.sin(a) * 0.7], [x + Math.cos(a) * 1.1, 0.4, z + Math.sin(a) * 1.1], [x + Math.cos(a) * 0.6, 1.4, z + Math.sin(a) * 0.6]], 0.16, 0.03, 6, 8); }
    H.halo(x, 0.6, z, 4, 0xffa040, 0.6); H.light(x - s * 2, 3, z, 10, 0xff9040, 0.8);
    H.sp.many(SP.orbit, 14, [x, 0.6, z], 0xffb050, 0.15, { k: 2.5, a: 2, b: 1.6 });
  }

  // ---------- winged guardians flanking the court
  for (const s of SIDES) {
    const x = s * 15, z = cz - 13;
    pier(W, x, z, 3.8, -1.6);
    K.s(CRIMSON2); K.prism(x, -1.6, z, 4.0, 3.8, 0.6, 8);
    K.in(x, -1, z, -s * 0.5, () => guardian(K, { pal: STONEPAL, key: 'g', spread: 0.9 }), 1.2);
    H.light(x - s * 4, 5, z + 4, 12, 0xff7040, 0.9);
    H.shafts.push({ a: [x - s * 2, 26, z + 6], b: [x, 2, z], w0: 2.5, w1: 5, i: 0.8 });
  }

  // ---------- the sanctum gate
  const FZ = dz - 0.3, door = archPts(4.0, 5.4, 2.0, 14);
  W.s(OBS, M.brick); W.blk(0, DEEP, FZ - 5, 24, -DEEP - 0.02, 17, { b: 0 });
  W.gold(GOLD); W.blk(0, -0.5, FZ + 3.5, 24.2, 0.4, 0.3, { b: 0.05 }); W.s(CRIMSON, M.gloss); W.blk(0, -1.6, FZ + 3.5, 24.1, 0.9, 0.2, { b: 0 });
  W.in(0, 0, FZ, 0, () => {
    W.s(CRIMSON2, M.brick); wallWith(W, 14, 13, door, -4, 0, 0.08);
    W.gold(GOLD); moulding(W, archPts(4.5, 5.7, 2.25, 14), 0.2, 0.5, 0.6);
    W.s(OBS2); moulding(W, archPts(5.6, 6.3, 2.8, 14), 0.2, 0.7, 0.9);
    W.glow(0xffa040, 0.9); W.tube(archPath(archPts(4.1, 5.45, 2.05, 14), 0.55), 0.06, 4);
    for (let i = 0; i < 9; i++) { const a = (i / 8) * PI; W.s(i % 2 ? 0xff4020 : 0xffb040, M.crystal); gem(W, Math.cos(a) * 2.8, 3.5 + Math.sin(a) * 2.8, 0.66, 0.2, 6, 0.15); }
    // entablature and tiered roof
    W.s(OBS); W.box(0, 13.3, -1.5, 16, 0.8, 6, { b: 0.1 });
    W.gold(GOLD); W.box(0, 12.8, 0.1, 14.4, 0.3, 0.4);
    for (let t = 0; t < 3; t++) {
      const y = 13.7 + t * 3.2, w = 10 - t * 2.6;
      W.s(CRIMSON, M.gloss); W.blk(0, y, -2, w * 1.3, 2.2, 4, { b: 0.05 });
      W.s(OBS, M.gloss);
      W.grid(16, 4, (u, v) => { const px = (u - 0.5) * 2; return [px * w * (1 - v * 0.35), y + 1.8 + v * 1.6 + Math.pow(Math.abs(px), 3) * 1.4 * (1 - v), 2.2 - v * 3.5 - t * 0.3]; }, { two: true });
      W.gold(GOLD); W.tube(Array.from({ length: 17 }, (_, i) => { const px = (i / 16 - 0.5) * 2; return [px * w, y + 1.8 + Math.pow(Math.abs(px), 3) * 1.4, 2.2 - t * 0.3]; }), 0.15, 5);
    }
    // sun wheel behind the great head
    W.in(0, 9.4, 0.1, 0, () => {
      W.s(0x2a0c14, M.gloss); W.disc(0, 0, 0, 3.2, 0.1, 40);
      W.s(0xc08060, M.glass); W.disc(0, 0, 0.1, 2.9, 0.05, 40);
      W.gold(GOLD); W.torus(0, 0, 0.2, 3.2, 0.25, 48, 8);
      for (let i = 0; i < 20; i++) W.in(0, 0, 0.1, 0, () => { W.gold(i % 2 ? GOLD2 : GOLD); W.extrude([[-0.35, 3.3], [0.35, 3.3], [0, i % 2 ? 4.3 : 5.2]], 0, 0.2, { b: 0.04 }); }, 1, 0, (i / 20) * TAU);
    });
    for (const s of SIDES) {
      W.s(OBS); W.blk(s * 7.2, 0, 0, 2.2, 15, 2.6, { b: 0.1, ao: 0.3 });
      W.gold(GOLD); for (const y of [1, 7, 14.5]) W.blk(s * 7.2, y, 0, 2.5, 0.4, 2.9, { b: 0.06 });
      spire(W, s * 7.2, 15, 0, 1.0, 5, { n: 4, tip: 0.8, twist: PI / 4 });
      W.s(OBS2, M.brick); W.blk(s * 10, 0, -3, 4, 8, 5, { b: 0.1, ao: 0.3 });
      W.gold(GOLD); W.blk(s * 10, 8, -3, 4.5, 0.5, 5.5, { b: 0.08 });
      W.in(s * 10.1, 1.5, -0.48, 0, () => { W.s(0xa08070, M.glass); W.extrude(gothic(1.8, 5, 1.6, 6), 0, 0.06, { b: 0, back: false }); W.gold(GOLD); moulding(W, gothic(2.1, 5.3, 1.8, 6), 0.1, 0.25, 0.3); });
    }
  });
  // the great golden head looming over the gate
  serpent(K, [[0, 9, FZ - 3], [0, 10.5, FZ - 0.5], [0, 10.2, FZ + 1.0], [0, 9.5, FZ + 1.8]], 1.25, { pal: GOLDPAL, n: 16, spines: 5 });
  dragonHead(K, 0, 9.3, FZ + 2.2, 2.7, 0, 0.5, { pal: GOLDPAL, key: 'gold', whiskers: true });
  H.halo(0, 9.6, FZ + 1, 7, 0xff6020, 0.45);
  H.sp.add(SP.rays, [0, 9.6, FZ + 0.5], 0xff7030, 12, { k: 0.5, grp: 1 });
  H.light(0, 7, FZ + 5, 10, 0xffa050, 0.7);
  H.passage(0, FZ - 2.2, door, 0xffb050, 0xfff4d0, 4);

  for (const s of SIDES) {
    coilPillar(K, s * 5.2, 0, FZ + 2.2, 0.7, 7, s > 0 ? 0.5 : 2.2);
    H.fire(brazier(K, s * 5.2, 7, FZ + 2.2, 1.1, 0.4, { col: OBS2, trim: GOLD }), { pal: 'gold', delay: 1, r: 8 });
    H.cloth.hang(s * 7.2, 12.5, FZ + 1.5, 0, 2.0, 7, CRIMSON, 0, 0.5);
    H.fire(brazier(K, s * 10, 8.5, FZ - 2, 1.2, 0.5, { col: OBS2, trim: GOLD }), { pal: 'fire', delay: 1, light: 0 });
  }

  // ---------- outer colonnade and cavern
  for (const s of SIDES) {
    for (let i = 0; i < 5; i++) {
      const x = s * (27 + (i % 2) * 2), z = -24 + i * 12;
      pier(W, x, z, 1.8, 2);
      pillar(W, x, 2, z, 1.1, 16, { col: CRIMSON2, trim: GOLD, base: OBS, kind: M.gloss, flutes: 0 });
      H.fire({ x, y: 18.3, z, s: 1.8 }, { pal: 'fire', light: 0, embers: 6 });
      if (i < 4) { const x2 = s * (27 + ((i + 1) % 2) * 2); W.s(0x4a3a40, M.metal); W.tube(sag([x, 12, z], [x2, 12, z + 12], 2.5, 12), 0.12, 5); H.cloth.hang((x + x2) / 2, 9.6, z + 6, -s * 1.1, 2.4, 7, i % 2 ? 0x2a1a2a : CRIMSON, i % 2, 0.6); }
    }
    cliff(W, (u) => ({ x: s * (40 + Math.sin(u * 7) * 3), z: lerp(50, -60, u), nx: -s, nz: 0, h: 70 + 10 * Math.sin(u * 13) }), { len: 110, y0: DEEP, col: 0x4a2c34, col2: 0x2e2030, depth: 5, seed: 3 + s, cap: 8 });
    for (let i = 0; i < 10; i++) { const x = s * H.rnd(7, 32), z = H.rnd(-30, 36); if (deck.f(x, z) < 5 || Math.hypot(x - s * 13, z - 6.5) < 8 || Math.hypot(x - s * 15, z - cz + 13) < 8) continue; crag(W, x, DEEP, z, H.rnd(2, 3.5), H.rnd(16, 30), 0x4a2c34, { n: 2 }); }
  }
  cliff(W, (u) => ({ x: lerp(-45, 45, u), z: -48, nx: 0, nz: 1, h: 80 }), { len: 90, y0: DEEP, col: 0x4a2c34, col2: 0x2e2030, depth: 5, seed: 9, cap: 8 });
  // falls of fire pouring down the far wall
  const falls = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shader({
    ...ADD, uniforms: { uExcite: H.U.uExcite },
    vertexShader: 'varying vec2 vU; varying float vS; void main(){ vU = uv; vS = modelMatrix[3].x; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uExcite; varying vec2 vU; varying float vS; void main(){
      float n = texture2D(uNoise, vec2(vU.x*.8+vS, vU.y*2.+uTime*.25)).r, n2 = texture2D(uNoise, vec2(vU.x*2.+vS, vU.y*4.+uTime*.4)).g;
      float e = 1.-abs(vU.x-.5)*2.; float a = smoothstep(.1,.7,e+(n-.5)*.6)*smoothstep(1.,.7,vU.y);
      gl_FragColor = vec4(mix(vec3(1.2,.15,.02), vec3(2.2,.8,.15), smoothstep(.5,.8,n2*e+.2))*a*(.6+.6*n)*(1.+uExcite*.5), 1.); }`,
  }));
  for (const [x, w] of [[-26, 5], [-15, 3], [16, 3.5], [27, 5]]) { const m = falls.clone(); m.scale.set(w, 70, 1); H.add(m, x, 0, -40); }
  H.add(dome(H.U, `c = mix(${gl(0x601820)}, ${gl(0x12060c)}, smoothstep(-.1,.6,D.y));`));

  H.sp.box(SP.rise, 160, [-28, -18, -30, 28, -6, 30], [0xff6020, 0xffb040], 0.09, { k: 3, a: 22, b: 1 });
  H.sp.box(SP.mote, 60, [-14, 0.5, -16, 14, 8, 20], 0xffc070, 0.05, { k: 1.6, a: 1 });
  H.shaft(bx, bz, 3, 1.1, 22); H.shaft(0, 10, 2.2, 0.7, 22);

  // ---------- door
  const leaves = SIDES.map((s) => H.part((P) => {
    const pts = [[0, 0], ...door.slice(1).filter(([x]) => x >= -1e-6)].map(([x, y]) => [x * s - s * 2, y]);
    P.s(CRIMSON, M.gloss); P.extrude(pts, -0.2, 0.2, { b: 0.05 });
    P.gold(GOLD);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const x = 0.4 + i * 0.42, y = 0.6 + j * 0.6; if (y > 3.4 && Math.hypot(x, y - 3.4) > 1.7) continue; if (Math.hypot(x, y - 2.5) < 1.3) continue; P.ball(x * s - s * 2, y, 0.22, 0.08, 0.08, 0.06, 6, 4); }
    P.box(-s * 1.93, 2.6, 0.22, 0.14, 5.2, 0.1); P.box(-s * 1.0, 0.2, 0.22, 2, 0.3, 0.1);
    P.s(OBS, M.gloss); P.extrude(Array.from({ length: 13 }, (_, i) => { const a = -PI / 2 + (i / 12) * PI; return [-s * 2 + s * Math.cos(a) * 1.15, 2.5 + Math.sin(a) * 1.15]; }), 0.2, 0.28, { b: 0.02 });
  }, s * 2, 0, FZ - 0.4));
  const lock = H.part((P) => { P.gold(GOLD); P.torus(0, 0, 0, 1.2, 0.1, 32, 6); for (let i = 0; i < 8; i++) P.in(0, 0, 0, 0, () => P.extrude([[-0.12, 1.25], [0.12, 1.25], [0, 1.7]], -0.05, 0.05, { b: 0.02 }), 1, 0, (i / 8) * TAU); P.s(0xff3020, M.crystal); gem(P, 0, 0, 0, 0.4, 8, 0.3); }, 0, 2.5, FZ + 0.1);
  const seal = H.add(sigil((g, R) => runeCircle(g, R, 10, (g2, r) => dragon(g2, r * 0.8)), 0xff7030, 2), 0, 2.5, FZ + 0.8);
  H.pose((k) => {
    const a = smooth(0, 0.4, k), b = smooth(0.3, 1, k);
    lock.visible = a < 0.99; lock.rotation.z = a * 3; lock.scale.setScalar(Math.max(0.01, 1 - a * a));
    leaves.forEach((l, i) => { l.rotation.y = -SIDES[i] * b * 1.75; });
    seal.material.uniforms.uA.value = (1 - a) * (1 + Math.sin(a * PI) * 2); seal.scale.setScalar(1.7 + a); seal.visible = a < 0.99;
  });
  H.halo(0, 2.5, FZ + 1, 3.2, 0xff5020, 0.4, { grp: -1 });

  // ---------- events: fire breath from the great head
  const breath = H.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 2.4, 1, 24, 1, true).translate(0, -0.5, 0), shader({
    ...ADD, uniforms: { uA: { value: 0 } },
    vertexShader: 'varying vec2 vU; varying float vF; void main(){ vU = uv; vec4 mv = modelViewMatrix*vec4(position,1.); vF = abs(dot(normalize(normalMatrix*normal), normalize(-mv.xyz))); gl_Position = projectionMatrix*mv; }',
    fragmentShader: `uniform float uA; varying vec2 vU; varying float vF; void main(){
      float n = texture2D(uNoise, vec2(vU.x*3., vU.y*.8+uTime*2.5)).r, n2 = texture2D(uNoise, vec2(vU.x*5., vU.y*1.5+uTime*4.)).g;
      float a = pow(clamp(vF,0.,1.),1.5)*smoothstep(0.,.5,vU.y+ (n-.5)*.5)*smoothstep(.25,.7,n*.6+n2*.6+vF*.3);
      gl_FragColor = vec4(mix(vec3(1.6,.2,.03), vec3(2.4,1.1,.25), a*a)*a*uA*.6, 1.); }`,
  })));
  breath.renderOrder = 8; breath.visible = false;
  const mouth = new THREE.Vector3(0, 7.4, FZ + 5.0), aim = new THREE.Vector3(bx, 0, bz - 3);
  breath.position.copy(mouth); breath.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), aim.clone().sub(mouth).normalize());
  const blen = mouth.distanceTo(aim);
  const ring = H.ring(0xff6020, 0.8), ring2 = H.ring(0xffc050, 0.7);
  const sparks = H.burst({ n: 180, col: 0xff5020, col2: 0xffc050, r: 10, up: 5, grav: 5, size: 0.11, mode: 1, stretch: 3.5 });
  const gold = H.burst({ n: 160, col: 0xffc050, col2: 0xfff0b0, r: 8, up: 7, size: 0.12, mode: 1, stretch: 2, seed: 4 });
  const pop = H.burst({ n: 100, col: 0xff8030, col2: 0xffd060, r: 5, up: 1, grav: 3, size: 0.12, mode: 0, stretch: 3, seed: 6 });
  const ignite = (v) => { if (H.flames) H.flames.material.uniforms.uIgnite.value = v; };
  const breathe = (a, l = 1) => { breath.visible = a > 0.01; breath.material.uniforms.uA.value = a; breath.scale.set(1, blen * l, 1); };
  H.reset = () => { ignite(9); breathe(0); for (const b of [sparks, gold, pop]) b.set(1); setA(ring, 0); setA(ring2, 0); };
  let hit = false;
  H.on('intro', 1.5, (k) => {
    ignite(k >= 1 ? 9 : k * 1.8);
    breathe(pulse(clamp((k - 0.25) / 0.6, 0, 1), 0.2, 0.6), ease.out(clamp((k - 0.25) / 0.2, 0.05, 1)));
    if (!hit && k > 0.45) { hit = true; H.quake(0.5); H.flash(0xff8040, 0.18); }
    H.excite(pulse(k, 0.5, 0.75));
    const e = (k - 0.45) / 0.55;
    sparks.set(e, bx, 0.2, bz - 1); H.ripple(ring, e, bx, bz, 14); H.sweep(e, bx, bz, 20, 0.6);
  }, () => { hit = false; });
  H.on('defeat', 1.5, (k) => {
    H.excite(pulse(k, 0.2, 0.5) * 0.8);
    gold.set(k, cx, 0, cz); pop.set((k - 0.2) / 0.7, 0, 2.5, FZ + 1);
    H.ripple(ring2, k / 0.7, bx, bz, 15); H.ripple(ring, (k - 0.15) / 0.7, bx, bz, 11); H.sweep(k / 0.8, bx, bz, 20, 0.6);
    H.unseal(k, 0.15, 0.95);
  });
});
