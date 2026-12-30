import * as THREE from 'three';
import { lerp, smooth, clamp } from '../../../../../core.js';
import { shader } from '../../../../../hd/shared.js';
import { hall, pulse } from './hall.js';
import { M, PI, TAU, SIDES, seg, count, Q, rim, makeDeck, hallField, gothic, archPts, archPath, wallWith, moulding, spire, brazier, proto, curve, circlePts, rng } from './kit.js';
import { gl, f } from './mat.js';
import { SP, sigil, runeCircle, setA, quads, fxMesh, PREMUL } from './fx.js';
import { ghost, moon, onBg } from './emblems.js';

// Agatha's hall: a moonlit crypt crowded with leaning graves, ghost fire and low mist.

const STONE = 0x8a84a4, STONE2 = 0x6a6488, DARK = 0x3e3858, PALE = 0xb4aecb, IRON = 0x2a2638, EARTH = 0x3a3448, BARK = 0x4a4058, VIOLET = 0xa070ff, TEAL = 0x50e0c8, WAX = 0xe8e0d0, OLD = 0x9a8a70;

function grave(K, kind) {
  const c = [STONE, PALE, STONE2, 0x9a90a8][kind % 4];
  K.s(STONE2); K.blk(0, -0.1, 0, 1.3, 0.35, 0.7, { b: 0.06, ao: 0.3 });
  K.s(c);
  if (kind === 0) { K.extrude(archPts(1.0, 1.5, 0.5, 8).map(([x, y]) => [x, y + 0.2]), -0.16, 0.16, { b: 0.06 }); K.s(DARK); K.disc(0, 1.2, 0.16, 0.2, 0.02, 14); K.box(0, 1.2, 0.185, 0.42, 0.05, 0.02, { b: 0 }); K.s(c); K.disc(0, 1.2, 0.17, 0.07, 0.03, 8); K.s(DARK); for (let i = 0; i < 2; i++) K.box(0, 0.8 - i * 0.18, 0.165, 0.55 - i * 0.15, 0.05, 0.02, { b: 0 }); }
  else if (kind === 1) { K.blk(0, 0.2, 0, 0.6, 0.5, 0.5, { b: 0.05 }); K.blk(0, 0.7, 0, 0.42, 1.5, 0.42, { b: 0.05 }); K.prism(0, 2.2, 0, 0.3, 0.02, 0.4, 4); K.s(DARK); for (let i = 0; i < 4; i++) K.box(0, 1.9 - i * 0.28, 0.215, 0.06, 0.18, 0.02, { b: 0 }); }
  else if (kind === 2) { K.extrude(gothic(1.0, 1.7, 0.7, 5).map(([x, y]) => [x, y + 0.2]), -0.16, 0.16, { b: 0.06 }); K.s(DARK); K.extrude(gothic(0.7, 1.3, 0.5, 5).map(([x, y]) => [x, y + 0.4]), 0.15, 0.17, { b: 0, back: false }); K.glow(VIOLET, 0.7); K.extrude([[0, 1.35], [0.14, 1.1], [0, 0.85], [-0.14, 1.1]], 0.17, 0.19, { b: 0, back: false }); }
  else if (kind === 3) { K.blk(0, 0.2, 0, 0.9, 0.3, 0.6, { b: 0.05 }); K.blk(0, 0.5, 0, 0.5, 0.7, 0.4, { b: 0.05 }); K.blk(0, 1.2, 0, 0.8, 0.15, 0.6, { b: 0.04 }); K.ball(0, 1.6, 0, 0.3, 0.3, 0.3, 10, 8); K.lathe(0, 1.85, 0, [[0.12, 0], [0.02, 0.35]], 8); }
  else { K.extrude([[-0.55, 0.2], [0.55, 0.2], [0.55, 1.0], [0.2, 1.25], [0.05, 1.05], [-0.25, 1.45], [-0.55, 1.3]], -0.16, 0.16, { b: 0.05 }); K.rbox(0.5, 0.12, 0.7, 0.5, 0.25, 0.4, 0.1, 0.6, 0.1, { b: 0.05 }); }
}

function candles(H, K, x, y, z, n = 4, pal = 'ghost') {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, d = i ? 0.18 + (i % 3) * 0.08 : 0, h = 0.25 + ((i * 7) % 5) * 0.1, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    K.s(WAX, M.plain); K.cyl(px, y, pz, 0.07, 0.065, h, 7, { k0: 0.7 });
    H.fires.push({ x: px, y: y + h, z: pz, s: 0.11, tall: 1.3, pal });
  }
  K.s(WAX, M.plain); K.ball(x, y, z, 0.4, 0.06, 0.4, 8, 4);
  H.halo(x, y + 0.6, z, 1.4, pal === 'ghost' ? VIOLET : TEAL, 0.4);
  H.light(x, y + 0.5, z, 3.5, pal === 'ghost' ? VIOLET : TEAL, 0.6);
}

function candelabra(H, K, x, y, z, ry = 0, pal = 'ghost', delay = 0) {
  K.in(x, y, z, ry, () => {
    K.s(IRON, M.metal); K.lathe(0, 0, 0, [[0.35, 0], [0.3, 0.1], [0.08, 0.3], [0.05, 1.0], [0.12, 1.1], [0.05, 1.2], [0.05, 2.3]], 8);
    for (const s of [-1, 0, 1]) {
      const ax = s * 0.5, ay = s ? 2.0 : 2.3;
      if (s) { K.s(IRON, M.metal); K.tube(curve([[0, 1.6, 0], [s * 0.3, 1.6, 0], [ax, 1.8, 0], [ax, ay, 0]], 6), 0.035, 5); }
      K.s(OLD, M.metal); K.lathe(ax, ay, 0, [[0.04, 0], [0.14, 0.08], [0.12, 0.1]], 8);
      K.s(WAX, M.plain); K.cyl(ax, ay + 0.08, 0, 0.06, 0.06, 0.3, 7);
      const w = K.world(ax, ay + 0.38, 0); H.fires.push({ x: w.x, y: w.y, z: w.z, s: 0.17, tall: 1.3, pal, delay });
    }
  });
  const c = pal === 'ghost' ? VIOLET : TEAL;
  H.halo(x, y + 2.6, z, 2.0, c, 0.4); H.light(x, y + 2.2, z, 6, c, 0.65);
}

function deadTree(K, x, y, z, h, seed) {
  const R = rng(seed);
  K.s(BARK, M.wood);
  const limb = (p, dir, len, r, depth) => {
    const mid = [p[0] + dir[0] * len * 0.5 + (R() - 0.5) * len * 0.3, p[1] + dir[1] * len * 0.5, p[2] + dir[2] * len * 0.5 + (R() - 0.5) * len * 0.3];
    const e = [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len];
    K.tube(curve([p, mid, e], 5), (t) => r * (1 - t * 0.45), depth > 1 ? 7 : 4);
    if (!depth) return;
    const n = depth > 1 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, d = [dir[0] + Math.cos(a) * 0.9, dir[1] * 0.8 + (R() - 0.3) * 0.5, dir[2] + Math.sin(a) * 0.9], l = Math.hypot(...d);
      limb(e, d.map((v) => v / l), len * 0.65, r * 0.55, depth - 1);
    }
  };
  limb([x, y - 0.3, z], [(R() - 0.5) * 0.3, 1, (R() - 0.5) * 0.3], h * 0.45, h * 0.07, Q < 0.6 ? 2 : 3);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + R(); K.horn([[x, y + 0.6, z], [x + Math.cos(a) * 0.8, y + 0.15, z + Math.sin(a) * 0.8], [x + Math.cos(a) * 1.6, y - 0.1, z + Math.sin(a) * 1.6]], h * 0.04, 0.03, 5, 5); }
}

/** Hooded mourner holding a lantern. */
function mourner(K, s = 1) {
  K.in(0, 0, 0, 0, () => {
    K.s(DARK); K.blk(0, 0, 0, 1.8, 0.8, 1.8, { b: 0.08 }); K.s(STONE2); K.blk(0, 0.8, 0, 2.0, 0.2, 2.0, { b: 0.05 });
    K.s(STONE);
    K.grid(seg(32, 16), 8, (u, v) => { const a = u * TAU, r = lerp(0.85, 0.42, Math.pow(v, 0.8)) * (1 + 0.08 * Math.sin(a * 9) * (1 - v)); return [Math.cos(a) * r, 1 + v * 2.6, -Math.sin(a) * r * 0.85, lerp(0.65, 1, v)]; });
    K.ball(0, 3.6, 0, 0.62, 0.35, 0.45, 12, 8);
    K.lathe(0, 3.7, 0.02, [[0.45, 0], [0.46, 0.4], [0.36, 0.8], [0.15, 1.1], [0, 1.3]], 12);
    K.s(0x0c0a14, M.plain); K.ball(0, 4.15, 0.3, 0.27, 0.34, 0.2, 10, 8);
    K.glow(TEAL, 1); for (const e of SIDES) K.ball(e * 0.1, 4.18, 0.49, 0.04, 0.03, 0.02, 6, 4);
    K.s(STONE);
    for (const e of SIDES) K.tube(curve([[e * 0.5, 3.5, 0], [e * 0.6, 2.9, 0.3], [e * 0.15, 2.9, 0.7]], 6), (t) => lerp(0.16, 0.24, t), 8, { cap: true });
    K.s(IRON, M.metal); K.rod([0, 2.9, 0.8], [0, 2.5, 0.85], 0.02, 0.02, 4); K.prism(0, 2.4, 0.85, 0.2, 0.05, 0.15, 6); K.prism(0, 1.95, 0.85, 0.16, 0.16, 0.06, 6);
    K.glow(TEAL, 1.1); K.prism(0, 2.0, 0.85, 0.13, 0.15, 0.4, 6);
  }, s);
}

/** Little drifting spirits. */
function spirits(list, U) {
  const R = rng(9);
  const g = quads(list.length, { aD: 4 }, (i) => ({ p: list[i].slice(0, 3), aD: [list[i][3] || 0.5, R() * 20, list[i][4] || 1.5, i % 2] }));
  const m = shader({
    ...PREMUL, uniforms: { uExcite: U.uExcite, uOpen: U.uOpen },
    vertexShader: `attribute vec2 aQ; attribute vec4 aD; uniform float uExcite, uOpen; varying vec2 vQ; varying vec2 vI;
      void main(){ float t = uTime*.4+aD.y;
        vec3 c = position + vec3(sin(t)*aD.z, sin(t*2.3)*.4 + uOpen*1.5, cos(t*.8)*aD.z*.6);
        vec4 mv = viewMatrix*vec4(c,1.); mv.xy += aQ*aD.x*vec2(1.,1.25)*(1.+uExcite*.4);
        vQ = aQ; vI = vec2(aD.y, (.4+.2*sin(t*3.)+uExcite*.6)*(1.-uOpen*.6)*smoothstep(3.,7.,-mv.z));
        gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vQ; varying vec2 vI;
      void main(){ vec2 p = vQ; p.x += sin(p.y*4.+uTime*3.+vI.x)*.08*(1.-p.y)*.5;
        float head = length(p-vec2(0.,.2))-.5;
        float tail = max(abs(p.x)-.5*smoothstep(-1.,.2,p.y), max(p.y-.2, -p.y-.95+ .1*sin(p.x*12.+uTime*4.)));
        float d = min(head, tail);
        float body = 1.-smoothstep(-.05,.12,d);
        float eye = 1.-smoothstep(.07,.1,length(vec2(abs(p.x)-.17, p.y-.25)*vec2(1.,.7)));
        float a = body*(1.-eye*.9)*smoothstep(-1.,.1,p.y)*vI.y;
        float halo = max(1.-length(vQ),0.)*.25*vI.y;
        vec3 c = mix(vec3(.5,.3,1.2), vec3(.5,1.2,1.3), smoothstep(-.6,.6,p.y));
        gl_FragColor = vec4(c*(a*.8+halo), a*.3); }`,
  });
  return fxMesh(g, m, 7);
}

export default hall('agatha', {
  seed: 47, fire: 'ghost',
  light: { wave: 0xa070ff, lightH: 3.5, flicker: 0.08, haze: [16, 0.03, 0.6], hazeC: 0x2a2048, lift: [5, 16, 1, 0.5], rim: 0x9070ff, rimK: 0.18, flow: [[0.3, 0.1, 0.9], [0.9, 0.6, 2.2]], glass: [0x7040e0, 0x30b0b0] },
  mat: { brick: [1.3, 0.65], shade: 0xc8c0ff },
  mist: 0x8a78c8, mistOpts: { gain: 1, drift: 1.4 }, shaft: [0x9080ff, 0.32],
  cloth: { paint: (g, i, R) => (i % 2 ? moon(g, R) : ghost(g, R)), trim: 0x8a80b0, ink: 0xc8b8ff, tail: 2, lift: 0.12 },
  after: { sunPower: 1.9, fogDensity: 0.009 },
}, (H) => {
  const { K, W, L, D, bx, bz } = H;
  const [cx, cz, cr] = L.ground[0].disc;
  const dz = L.exit[1] - 2.2;
  const deck = makeDeck(hallField(D, L, { k: 1.4, grow: 0.3, south: 2.9, north: 2.5, door: dz }), [-13, dz - 5, 13, L.entry[1] + 26]);
  const GY = -0.25;

  // ---------- graveyard earth
  H.floor(deck, /* glsl */`
    c = mix(${gl(0x2e2a40)}, ${gl(0x4a4460)}, n1.r)*(.85+.3*p1.r);
    c = mix(c, ${gl(0x3a5a58)}, smoothstep(.55,.7,n1.g)*.5);
    sheen = 0.;
    vec2 v = voro(p*.4+n1.rg);
    glow = ${gl(VIOLET)}*(1.-smoothstep(0.,.04,v.x))*smoothstep(.55,.7,n1.g)*(.25+uExcite*2.);
  `, { key: 'earth', geo: new THREE.PlaneGeometry(90, 90).rotateX(-PI / 2).translate(0, GY, -5) });

  // ---------- flagstones
  H.floor(deck, /* glsl */`
    vec2 q = p-vec2(${f(cx)},${f(cz)}); float r = length(q), an = atan(q.y,q.x);
    vec2 v = voro(p*1.15+(n1.rg-.5)*.3);
    c = mix(${gl(0x5e5a78)}, ${gl(0x7e7898)}, v.y)*(.9+.2*n1.r)*(.93+.14*p1.r);
    c = slabbed(c, v.x*.4, aa, .03);
    vec3 dark = ${gl(0x2c2644)}, pale = ${gl(0xb8b0d8)}, vio = ${gl(0x7a58c8)}, teal = ${gl(0x50c8b8)};
    float ln = 0.;
    float R0 = ${f(cr - 0.3)};
    float court = fill(r-R0, aa);
    vec2 sl = rings(q, 1.3, 1.7);
    vec3 cc = slabbed(mix(${gl(0x5e5880)}, ${gl(0x7e78a0)}, sl.y)*(.92+.16*p1.r), sl.x, aa, .025);
    // rune band
    float rb = R0-.9;
    cc = mix(cc, dark, band(r-rb,.5,aa));
    float seg_ = an/6.2832*40.; float id = floor(seg_); vec2 rq = vec2((fract(seg_)-.5)*6.2832*rb/40., r-rb);
    float hh = hdHash(vec2(id,4.));
    float rune = min(segd(rq, vec2(0.,-.28), vec2(0.,.28)), segd(rq, vec2(-.2,.1*sign(hh-.5)), vec2(.2,.25*(hh-.5)*2.)));
    if (hh > .6) rune = min(rune, abs(length(rq)-.16));
    float rm = band(rune,.035,aa);
    cc = mix(cc, vio, rm); ln = rm;
    cc = mix(cc, pale*.8, band(abs(r-rb)-.52,.04,aa));
    // summoning circle
    float med = fill(r-4.6, aa);
    vec3 mc = mix(${gl(0x3a2e60)}, dark, r/4.6)*(.9+.2*n1.g);
    vec2 fq = fold(q, 8.);
    vec2 wq = fq-vec2(2.75,0.);
    float star_ = abs(length(wq)-.5);
    float wisp = fill(max(length(wq)-.34, -(length(wq-vec2(.16,.1))-.3)), aa);
    vec2 gq = fold(rot(.3927)*q, 8.);
    star_ = min(star_, segd(gq, vec2(1.5,0.), vec2(3.95,0.)));
    star_ = min(star_, abs(gq.x-2.75)+gq.y*1.6-.35);
    float circ = min(min(abs(r-3.95), abs(r-4.3)), abs(r-1.5));
    float sm = max(band(star_,.05,aa), band(circ,.05,aa));
    float moonm = max(fill(max(r-1.05, -(length(q-vec2(.45,-.25))-.9)), aa), wisp);
    mc = mix(mc, vio, sm); mc = mix(mc, pale, moonm);
    cc = mix(cc, mc, med); cc = mix(cc, pale*.8, band(r-4.65,.08,aa));
    ln = max(ln, sm+moonm*.5);
    c = mix(c, cc, court);
    c = mix(c, dark*1.4, fill(d-.55,aa));
    float edgeL = band(d-.62,.03,aa);
    c = mix(c, vio, edgeL);
    float chase = .5+.5*sin(an*3.-uTime*1.5+r);
    sheen = .6;
    glow = mix(${gl(VIOLET)}, ${gl(TEAL)}, uOpen*.6)*(ln*(.45+.4*chase+uExcite*2.) + edgeL*(.25+.3*sin(p.y*.8+uTime*2.)+uExcite));
  `);
  for (const l of deck.loops) { W.s(STONE2); rim(W, deck.f, l, [[0.2, GY - 0.2, 0.6], [0.2, -0.05], [0.15, 0.01], [-0.02, 0.01]]); }

  // ---------- crypt shell
  const WX = 16, NZ = dz - 3, WH = 16;
  const door = gothic(3.6, 5.2, 2.3, 8), FZ = dz - 0.2;
  W.s(DARK, M.brick);
  for (const s of SIDES) W.box(s * (WX + 0.5), WH / 2 + 4, 0, 1, WH + 10, 70, { b: 0, ao: 0.4 });
  W.box(0, WH / 2 + 4, NZ - 0.5, WX * 2 + 2, WH + 10, 1, { b: 0, ao: 0.4 });
  // side arcades with burial niches
  for (const s of SIDES) for (let i = 0; i < 7; i++) {
    const z = NZ + 4 + i * 6;
    W.in(s * WX, GY, z, -s * PI / 2, () => {
      const o = gothic(3.8, 8, 3, 6);
      W.s(STONE2, M.brick); wallWith(W, 6, 11, o, 0, 0.8, 0.05);
      W.s(0x1a1628, M.plain); W.extrude(o, 0, 0.05, { b: 0, back: false });
      W.s(STONE); moulding(W, gothic(4.1, 8.2, 3.1, 6), 0.85, 0.35, 0.3);
      for (let j = 0; j < 3; j++) {
        W.s(STONE2); W.box(0, 1.2 + j * 1.7, 0.4, 3.8, 0.2, 0.7);
        W.s(j % 2 ? 0x5a4a60 : STONE); W.puff((j - 1) * 0.3, 1.7 + j * 1.7, 0.4, 2.6, 0.8, 0.6, 0.3, 10);
        if ((i + j) % 2) { W.glow(j % 2 ? TEAL : VIOLET, 0.6); W.box((j - 1) * 0.3, 1.7 + j * 1.7, 0.71, 1.2, 0.06, 0.02, { b: 0 }); }
      }
      W.s(STONE2); W.box(0, 11.2, 0.6, 6, 0.5, 1.4, { b: 0.08 });
      W.in(0, 12, 0.05, 0, () => { W.s(0xa0a0c0, M.glass); W.extrude(gothic(1.6, 4, 1.4, 5), 0, 0.05, { b: 0, back: false }); W.s(STONE); moulding(W, gothic(1.8, 4.2, 1.5, 5), 0.1, 0.25, 0.3); });
      // clustered pier
      for (const [ox, oz, r] of [[3, 1.0, 0.5], [2.6, 1.4, 0.22], [3.4, 1.4, 0.22]]) { W.s(STONE); W.cyl(ox, 0, oz, r, r, 14, 10, { k0: 0.6, top: false }); }
      W.s(PALE); W.blk(3, 0, 1.1, 1.5, 0.8, 1.4, { b: 0.08 }); W.blk(3, 8, 1.1, 1.4, 0.5, 1.3, { b: 0.08 });
      // vault rib
      W.s(STONE2); W.tube(curve([[3, 12, 1], [3, 16, 4], [3, 19, 10], [3, 20, 16]], 10), 0.35, 6);
    });
    if (i < 5 && i % 2 === 0) {
      H.cloth.hang(s * (WX - 2.2), 10, z + 3, -s * 0.8, 1.8, 5.5, i % 4 ? 0x2e5a60 : 0x4a3478, i % 4 ? 1 : 0, 0.8);
      K.s(IRON, M.metal); K.rod([s * (WX - 1), 10.1, z + 3], [s * (WX - 2.2), 10.1, z + 3], 0.06);
    }
  }
  W.s(0x1a1628, M.plain); W.box(0, 21, 0, WX * 2, 1, 70, { b: 0 });

  // ---------- mausoleum front
  W.in(0, 0, FZ, 0, () => {
    W.s(STONE2, M.brick); wallWith(W, 11, 12, door, -3.2, 0, 0.06);
    for (let i = 0; i < 3; i++) { W.s(i % 2 ? STONE : PALE); moulding(W, gothic(4.0 + i * 0.9, 5.4 + i * 0.4, 2.5 + i * 0.3, 8), 0.15 + i * 0.12, 0.42, 0.5 + i * 0.2); }
    W.glow(VIOLET, 0.8); W.tube(archPath(gothic(3.7, 5.28, 2.35, 8), 0.45), 0.05, 4);
    W.s(STONE); W.extrude([[-6, 12], [6, 12], [0, 17]], -3.2, 0.3, { b: 0.1 });
    W.s(PALE); W.box(0, 12, 0.3, 12.4, 0.5, 0.8, { b: 0.08 });
    for (const s of SIDES) {
      W.s(STONE); W.blk(s * 5.6, -0.5, 0.2, 1.6, 14, 1.8, { b: 0.1, ao: 0.3 });
      W.s(STONE2); spire(W, s * 5.6, 13.5, 0.2, 1.0, 5, { n: 4, tip: 0.8, twist: PI / 4 });
      W.in(s * 4.0, 1.5, 0.02, 0, () => { W.s(0x15121f, M.plain); W.extrude(gothic(1.2, 3.6, 1, 5), 0, 0.05, { b: 0, back: false }); W.s(STONE); moulding(W, gothic(1.35, 3.75, 1.1, 5), 0.1, 0.2, 0.25); });
      // flanking chapels
      W.in(s * 10.5, GY, -1.5, -s * 0.25, () => {
        const o = gothic(4.4, 9, 3.4, 6);
        W.s(STONE2, M.brick); wallWith(W, 8, 13, o, -2, 0.5, 0.05);
        W.s(0x8080a0, M.glass); W.extrude(o, -0.3, -0.2, { b: 0, back: false });
        W.s(STONE); moulding(W, gothic(4.7, 9.3, 3.5, 6), 0.55, 0.4, 0.4);
        W.s(DARK); W.box(0, 4, -0.1, 0.2, 8, 0.2); W.box(0, 5.5, -0.1, 4.4, 0.2, 0.2); W.torus(0, 6.8, -0.1, 0.9, 0.1, 20, 5);
        W.s(STONE); W.extrude([[-4.2, 13], [4.2, 13], [0, 16.5]], -2, 0.6, { b: 0.1 });
      });
    }
    // great moon window
    W.in(0, 9.0, 0.05, 0, () => {
      W.s(0x15121f, M.plain); W.disc(0, 0, 0, 2.5, 0.05, 40);
      W.s(PALE); W.torus(0, 0, 0.15, 2.6, 0.25, 48, 8);
      W.s(STONE); W.torus(0, 0, 0.1, 3.0, 0.18, 48, 6);
      for (let i = 0; i < 12; i++) W.in(0, 0, 0.1, 0, () => { W.s(STONE); W.extrude([[-0.15, 3.1], [0.15, 3.1], [0, 3.7]], 0, 0.2, { b: 0.03 }); }, 1, 0, (i / 12) * TAU);
    });
  });
  const moonTex = H.paint(512, 512, (g, w) => {
    const R = rng(4), c = w / 2;
    const gr = g.createRadialGradient(c * 0.8, c * 0.8, 10, c, c, c); gr.addColorStop(0, '#f4f0ff'); gr.addColorStop(0.7, '#c8c0f0'); gr.addColorStop(1, '#8a80c8');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(110,100,170,${0.12 + R() * 0.2})`; g.beginPath(); g.arc(R() * w, R() * w, 10 + R() * 50, 0, 7); g.fill(); }
    g.strokeStyle = '#1c1830'; g.lineWidth = 9;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.beginPath(); g.moveTo(c + Math.cos(a) * c * 0.45, c + Math.sin(a) * c * 0.45); g.lineTo(c + Math.cos(a) * c, c + Math.sin(a) * c); g.stroke(); }
    g.beginPath(); g.arc(c, c, c * 0.45, 0, 7); g.stroke();
    g.fillStyle = '#1c1830'; g.save(); g.translate(c, c); onBg('#e8e4ff', () => ghost(g, c * 0.36)); g.restore();
  });
  H.art.polyUV(moonTex, circlePts(2.45, 40).map(([x, y]) => [x, y + 9.0]), FZ + 0.15, 1.5);
  H.halo(0, 9.0, FZ + 1, 6, 0x9080ff, 0.5);
  H.sp.add(SP.rays, [0, 9.0, FZ + 0.6], 0x8060ff, 10, { k: 0.5, grp: 1 });
  H.shafts.push({ a: [0, 9, FZ + 0.5], b: [bx, -0.3, bz + 1], w0: 1.8, w1: 3.2, i: 1.1 });
  for (const s of SIDES) { H.shafts.push({ a: [s * 10.5, 7, FZ - 1], b: [s * 6, -0.3, FZ + 9], w0: 1.5, w1: 2.6, i: 0.8 }); H.light(s * 10, 3, FZ + 2, 8, 0x8060ff, 0.7); }
  H.passage(0, FZ - 1.8, door, 0x60d8c8, 0xe0fff8);

  // steps and mourners
  for (const s of SIDES) {
    K.in(s * 4.6, GY, FZ + 2.6, -s * 0.35, () => mourner(K, 1.05));
    H.halo(s * 4.3, GY + 2.3, FZ + 3.4, 1.6, TEAL, 0.6); H.light(s * 4.3, 2, FZ + 3.6, 5, TEAL, 0.7);
    candles(H, K, s * 3.3, GY, FZ + 1.0, 6);
    candles(H, K, s * 6.4, GY, FZ + 3.4, 5, 'wisp');
  }

  // ---------- iron gate
  const gateHalf = (s) => (P) => {
    P.s(IRON, M.metal);
    for (let i = 0; i <= 6; i++) { const x = -s * (0.1 + i * 0.27), ax = Math.abs(1.8 - (0.1 + i * 0.27)), top = 2.9 + 2.2 * Math.sqrt(Math.max(0, 1 - ax / 1.8)); P.rod([x, 0, 0], [x, top, 0], 0.045, 0.045, 5); P.spike([x, top, 0], [x, top + 0.35, 0], 0.09, 4); }
    for (const y of [0.3, 1.4, 2.9]) P.box(-s * 0.9, y, 0, 1.8, 0.12, 0.1);
    for (let i = 0; i < 3; i++) P.torus(-s * (0.37 + i * 0.54), 2.15, 0, 0.25, 0.035, 12, 4);
    P.s(OLD, M.metal); P.torus(-s * 1.8, 2.3, 0.08, 0.7, 0.07, 16, 5);
  };
  const gates = SIDES.map((s) => H.part(gateHalf(s), s * 1.8, 0, FZ - 0.2));
  const veil = H.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(door.map(([x, y]) => new THREE.Vector2(x, y)))), shader({
    ...PREMUL, uniforms: { uOpen: H.U.uOpen },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uOpen; varying vec2 vP; void main(){ vec2 q = vP-vec2(0.,2.3); float r = length(q), an = atan(q.y,q.x);
      float n = texture2D(uNoise, vec2(an*.32+r*.25-uTime*.1, r*.3+uTime*.05)).r;
      float k = 1.-smoothstep(0.,.6,uOpen); float dis = smoothstep(uOpen*1.5-.2, uOpen*1.5, n*.6+r*.2);
      vec3 c = mix(vec3(.12,.04,.35), vec3(.7,.35,1.6), smoothstep(.4,.8,n))*(.5+.8*(1.-smoothstep(0.,3.,r)));
      float a = k*dis; gl_FragColor = vec4(c*a, a*.85); }`,
  })), 0, 0, FZ - 0.5);
  const seal = H.add(sigil((g, R) => runeCircle(g, R, 7, (g2, r) => ghost(g2, r * 0.75)), 0xb080ff, 2.2), 0, 2.4, FZ + 0.7);
  H.pose((k) => {
    const a = smooth(0, 0.4, k), b = smooth(0.3, 1, k);
    gates.forEach((g, i) => { g.rotation.y = -SIDES[i] * b * 1.7; });
    veil.visible = k < 0.7;
    seal.material.uniforms.uA.value = (1 - a) * (1 + Math.sin(a * PI) * 2); seal.scale.setScalar(1.5 + a * 1.2); seal.visible = a < 0.99;
    if (H.mist) H.mist.material.uniforms.uGain.value = 1 - k * 0.35;
  });
  H.halo(0, 2.4, FZ + 0.9, 3.2, VIOLET, 0.5, { grp: -1 });

  // ---------- graves
  const kinds = [0, 1, 2, 3, 4].map((i) => proto('grave' + i, (P) => grave(P, i)));
  const taken = [];
  const free = (x, z, r) => deck.f(x, z) > r && Math.abs(x) < WX - 2.2 && z > FZ + 1.5 && !taken.some(([a, b, c]) => Math.hypot(a - x, b - z) < c + r);
  const take = (x, z, r) => taken.push([x, z, r]);
  for (const s of SIDES) take(s * 4.6, FZ + 2.6, 1.6);
  // braziers ringing the court
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + PI / 8, x = cx + Math.cos(a) * (cr + 1.5), z = cz + Math.sin(a) * (cr + 1.5);
    if (!free(x, z, 0.8)) continue;
    take(x, z, 1);
    const pal = i % 2 ? 'wisp' : 'ghost';
    H.fire(brazier(K, x, GY, z, 0.85, 1.5, { col: STONE2, trim: OLD, bowl: IRON, ember: pal === 'wisp' ? TEAL : VIOLET, emberKind: M.glow }), { pal, delay: Math.abs(Math.sin(a / 2 - PI / 4)) * 0.8 + 0.2, tall: 1.2 });
  }
  // dead trees and sarcophagi
  for (const [x, z, h] of [[-12, 6, 7.5], [12.2, 3, 8], [-12.5, -6, 8], [12.5, -9, 7.5], [10, 15, 5.5], [-11, 16, 6]]) if (free(x, z, 1.5)) { take(x, z, 1.8); deadTree(K, x, GY, z, h, x * 31 + z); }
  for (const [x, z, ry] of [[-11.5, -1, 0.2], [11.5, -3.5, -0.2], [9.5, 9.5, 0.5]]) if (free(x, z, 1.6)) {
    take(x, z, 2);
    K.in(x, GY, z, ry, () => {
      K.s(DARK); K.blk(0, 0, 0, 1.9, 0.3, 3.2, { b: 0.06 }); K.s(STONE2); K.blk(0, 0.3, 0, 1.5, 0.8, 2.8, { b: 0.06, ao: 0.3 });
      K.glow(TEAL, 0.8); K.blk(0, 1.08, 0, 1.3, 0.06, 2.6, { b: 0 });
      K.s(STONE); K.rbox(0.15, 1.25, 0.1, 1.7, 0.25, 3.0, 0, 0.12, 0, { b: 0.08 });
      K.s(STONE); for (const e of SIDES) for (let j = -1; j <= 1; j++) K.box(e * 0.76, 0.7, j * 0.85, 0.06, 0.5, 0.6, { b: 0.02 });
    });
    H.light(x, 1, z, 4.5, TEAL, 0.7); H.sp.many(SP.rise, 10, [x, 1, z], TEAL, 0.06, { k: 2.5, a: 3, b: 0.8 });
  }
  // candelabras along the path
  deck.along(6.5, 1.1).forEach((e, i) => { if (e.z > cz + 6 && e.z < L.entry[1] + 1 && free(e.x, e.z, 0.5)) { take(e.x, e.z, 1.3); candelabra(H, K, e.x, GY, e.z, e.ry + PI / 2, i % 3 ? 'ghost' : 'wisp', clamp((L.entry[1] - e.z) / 14, 0, 1) * 0.5); } });
  let n = 0;
  for (let z = FZ + 4; z < 24; z += 2.3) for (let x = -13.5; x <= 13.5; x += 2.1) {
    const px = x + H.rnd(-0.5, 0.5) + (Math.round(z) % 2) * 0.6, pz = z + H.rnd(-0.4, 0.4), kind = Math.floor(H.R() * 5), sc = H.rnd(0.85, 1.25), tilt = H.rnd(-0.12, 0.12), ry = H.rnd(-0.35, 0.35) - px * 0.02, skip = H.R();
    if (!free(px, pz, 1.0) || skip < 0.15) continue;
    if (Q < 0.6 && n++ % 2) continue;
    take(px, pz, 0.9);
    K.in(px, GY, pz, ry, () => K.stamp(kinds[kind]), sc, tilt * 0.6, tilt);
    W.s(0x4a4260, M.plain); W.in(px, GY, pz, ry, () => W.ball(0, 0, 1.1, 0.55, 0.16, 0.85, 8, 4));
    if (skip > 0.86) candles(H, K, px + 0.6, GY, pz + 0.6, 3, skip > 0.94 ? 'wisp' : 'ghost');
  }
  // low iron fence along the path
  const fence = deck.along(0.5, 0.45);
  for (const e of fence) {
    if (e.z < cz + 6.5 || e.z > L.entry[1] + 8 || Math.floor(e.s / 4.5) % 2) continue;
    K.s(IRON, M.metal); K.rod([e.x, GY, e.z], [e.x, 0.75, e.z], 0.03, 0.03, 4); K.spike([e.x, 0.75, e.z], [e.x, 0.95, e.z], 0.06, 4);
    K.rbox(e.x, 0.55, e.z, 0.52, 0.05, 0.05, 0, e.ry, 0, { b: 0 }); K.rbox(e.x, 0.15, e.z, 0.52, 0.05, 0.05, 0, e.ry, 0, { b: 0 });
  }

  // ---------- floating wisps, spirits, mist
  const wisps = [];
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, r = cr + 2.5 + (i % 3); wisps.push([cx + Math.cos(a) * r, 2.2 + (i % 4) * 0.7, cz + Math.sin(a) * r]); }
  for (let i = 0; i < 8; i++) wisps.push([(i % 2 ? 1 : -1) * H.rnd(6, 12), H.rnd(1.5, 3.5), H.rnd(5, 16)]);
  wisps.forEach(([x, y, z], i) => { if (z < FZ + 1) return; H.fires.push({ x, y, z, s: 0.28, tall: 1.3, pal: i % 3 ? 'ghost' : 'wisp', bob: 1.5, delay: 0.3 + (i % 5) * 0.1 }); });
  const ghosts = [];
  for (let i = 0; i < count(8, 5); i++) { const s = i % 2 ? 1 : -1; ghosts.push([s * H.rnd(8, 13), H.rnd(2, 4.5), -13 + i * 3.2 + H.rnd(0, 1.5), H.rnd(0.5, 0.7), 1.2]); }
  H.add(spirits(ghosts, H.U));
  for (let i = 0; i < count(34, 14); i++) {
    const x = H.rnd(-14, 14), z = H.rnd(-15, 18), inside = deck.f(x, z) < 0;
    H.mists.push({ x, y: 0.25 + (i % 4) * 0.22, z, w: H.rnd(4, 7), a: inside ? 0.22 : 0.5, flat: true });
  }
  for (let i = 0; i < 10; i++) H.mists.push({ x: (i % 2 ? 1 : -1) * H.rnd(9, 13), y: 1.0, z: -14 + i * 3, w: 5, h: 1.6, a: 0.35 });
  H.sp.box(SP.wander, 40, [-13, 0.5, -14, 13, 5, 16], [VIOLET, TEAL], 0.14, { k: 1.8, a: 0.5, b: 1.2 });

  // orbiting spirit ring over the court
  const orbit = H.add(sigil((g, R) => runeCircle(g, R, 9, (g2, r) => moon(g2, r * 0.6)), VIOLET, 1.2), cx, 0.05, cz);
  orbit.rotation.x = -PI / 2; orbit.scale.setScalar(4.6); orbit.material.uniforms.uSpin.value = -0.5;
  H.tick(() => { orbit.material.uniforms.uA.value = H.st.excite; orbit.visible = H.st.excite > 0.01; });

  // ---------- events
  const ring = H.ring(VIOLET, 1.3), ring2 = H.ring(TEAL, 1.1);
  const swirl = H.burst({ n: 160, col: VIOLET, col2: TEAL, r: 7, up: 3, size: 0.14, mode: 2, stretch: 3 });
  const souls = H.burst({ n: 140, col: TEAL, col2: 0xd0c0ff, r: 7, up: 7, size: 0.16, mode: 1, stretch: 2.5 });
  const pop = H.burst({ n: 100, col: VIOLET, col2: TEAL, r: 5, up: 1.5, size: 0.14, mode: 0, stretch: 2 });
  const ignite = (v) => { if (H.flames) H.flames.material.uniforms.uIgnite.value = v; };
  const dim = (v) => { H.A.light.env.sunPower = H.envBase.sunPower * v; };
  H.reset = () => { ignite(9); dim(1); for (const b of [swirl, souls, pop]) b.set(1); setA(ring, 0); setA(ring2, 0); };
  H.on('intro', 1.4, (k) => {
    ignite(k >= 1 ? 9 : k * 1.6 - 0.1);
    dim(1 - 0.7 * pulse(k, 0.15, 0.6));
    H.excite(pulse(k, 0.5, 0.75));
    swirl.set(k / 0.75, bx, 0, bz); H.ripple(ring, (k - 0.5) / 0.5, bx, bz, 12); H.sweep((k - 0.5) / 0.5, bx, bz, 16);
  });
  H.on('defeat', 1.5, (k) => {
    H.excite(pulse(k, 0.2, 0.5) * 0.8);
    souls.set(k, cx, 0, cz); pop.set((k - 0.2) / 0.7, 0, 2.4, FZ + 1);
    H.ripple(ring2, k / 0.7, bx, bz, 14); H.ripple(ring, (k - 0.15) / 0.7, bx, bz, 10); H.sweep(k / 0.8, bx, bz, 18);
    H.unseal(k, 0.15, 0.95);
  });
});
