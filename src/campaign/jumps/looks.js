import * as THREE from 'three';
import { G } from '../../state.js';
import { lerp } from '../../core.js';
import { shader } from '../../hd/shared.js';
import { bush, flower, leaf, stoneWall, FLOWERS, PAL } from '../../hd/town/parts.js';
import { Kit, FX, CFX, TAU, HP, seg, count, mix, mul, solid, boulder, limb } from '../build/traversal/kit.js';
import { poolHalf } from './shape.js';

// Models for jump obstacles. Each block is drawn in its own frame: x across, z along, y = 0 on its top
// and `H` metres of body below, down into the ground.

// ---------- water ----------
const WVS = 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';
const WFS = `varying vec2 vU; varying vec3 vW; uniform vec3 uShallow; uniform vec3 uDeep; uniform float uFlow;
void main(){
  vec2 p = vec2(vU.x - uTime*uFlow, vU.y*3.);
  float n1 = texture2D(uNoise, p*vec2(.09,.16)).r, n2 = texture2D(uNoise, p*vec2(.21,.3)+vec2(-uTime*.03,uTime*.02)).g;
  float e = abs(vU.y);
  vec3 c = mix(uDeep, uShallow, smoothstep(.1,.95,e) * .8 + n1*.25);
  vec3 V = normalize(cameraPosition - vW);
  float fr = pow(1.-max(V.y,0.), 3.);
  vec3 R = reflect(-V, normalize(vec3((n1-.5)*.25,1.,(n2-.5)*.25)));
  c = mix(c, hdSky(R), .08 + fr*.4);
  float n3 = texture2D(uNoise, p*vec2(.16,.7)+vec2(0.,uTime*.01)).b;
  float streak = smoothstep(.64,.68,n3*.7+n2*.4);
  c += vec3(.9,1.,1.)*streak*.08;
  float foam = smoothstep(.6,.7,e + (n2-.5)*.3)*smoothstep(1.,.8,e);
  c = mix(c, vec3(.95,.98,1.), foam*.5);
  float sp = pow(max(dot(R,uSunDir),0.),60.);
  c += uSunCol*sp*.5 + uSunCol*step(.93, hdHash(floor(p*5.)+floor(uTime*3.)))*.25*streak;
  c *= .55 + .45*clamp(dot(uSunCol, vec3(.33))*.45 + .3, 0., 1.);
  gl_FragColor = vec4(hdFog(hdDim(c), vW), 1.);
}`;

function water(S, shallow, deep, flow) {
  const P = S.pool, pos = [], uv = [], idx = [], u1 = P.w + P.tail, n = Math.ceil((u1 * 2) / 0.8);
  for (let i = 0; i <= n; i++) {
    const u = lerp(-u1, u1, i / n), h = poolHalf(P, u) + 1.0;
    for (const sg of [-1, 1]) { const v = P.v + sg * h; pos.push(S.wx(u, v), S.water, S.wz(u, v)); uv.push(u, sg); }
    if (i) { const b = i * 2; idx.push(b - 2, b - 1, b + 1, b - 2, b + 1, b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader({ vertexShader: WVS, fragmentShader: WFS, side: THREE.DoubleSide,
    uniforms: { uShallow: { value: new THREE.Color(shallow) }, uDeep: { value: new THREE.Color(deep) }, uFlow: { value: flow } } }));
  m.userData.noReflect = true;
  return m;
}

// ---------- shared pieces ----------
function reeds(K, x, y, z, n = 7, h = 1.4, col = 0x6a9a40) {
  for (let i = 0, m = count(n, 3); i < m; i++) {
    const a = K.R() * TAU, d = K.rnd(0, 0.4), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, hh = h * K.rnd(0.6, 1.1);
    leaf(K, px, y - 0.1, pz, a, hh, 0.12, 1.6, 0.5, col, 0.08);
    if (i % 3 === 0) { K.mat(0x6a8a3a); K.rod([px, y, pz], [px, y + hh, pz], 0.015, 0.012, 3, { top: false }); K.mat(0x6a4028); K.cyl(px, y + hh - 0.3, pz, 0.045, 0.045, 0.26, 6); }
  }
}
function pad(K, x, y, z, r, col = 0x4f9a48, bloom) {
  const n = seg(14, 8), a0 = K.R() * TAU;
  K.mat(K.vary(col, 0.1), 'plain', FX.gloss);
  const c = K.v(x, y, z, 0, 1, 0, 0, 0, 0.8); let prev = -1;
  for (let i = 0; i <= n; i++) {
    const a = a0 + 0.2 + (i / n) * (TAU - 0.4), v = K.v(x + Math.cos(a) * r, y + 0.03, z + Math.sin(a) * r, Math.cos(a) * 0.2, 1, Math.sin(a) * 0.2, 0, 0, 1.15);
    if (prev >= 0) K.otri(c, prev, v); prev = v;
  }
  if (bloom) lotus(K, x, y + 0.03, z, r * 0.55, bloom);
}
function lotus(K, x, y, z, r, col) {
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 8; i++) {
    const a = ((i + ring * 0.5) / 8) * TAU, ca = Math.cos(a), sa = Math.sin(a), L = r * (ring ? 0.65 : 1), h = r * (ring ? 0.9 : 0.45), w = r * 0.3;
    K.mat(ring ? mix(col, 0xffffff, 0.4) : col, 'plain', FX.leaf);
    const b = K.v(x, y, z, ca * 0.3, 1, sa * 0.3, 0, 0, 0.8), l = K.v(x + ca * L * 0.55 - sa * w, y + h * 0.6, z + sa * L * 0.55 + ca * w, ca * 0.5, 1, sa * 0.5, 0, 0, 1);
    const t = K.v(x + ca * L, y + h, z + sa * L, ca * 0.5, 1, sa * 0.5, 0, 0, 1.2), q = K.v(x + ca * L * 0.55 + sa * w, y + h * 0.6, z + sa * L * 0.55 - ca * w, ca * 0.5, 1, sa * 0.5, 0, 0, 1);
    K.quad(b, l, t, q);
  }
  K.mat(0xffc83a, 'plain', CFX.lamp); K.ball(x, y + r * 0.35, z, r * 0.2, r * 0.15, r * 0.2, 6, 4);
}
/** Flat-topped stepping stone whose top is at y. */
function slab(K, x, y, z, r, col, { depth = 2.5, moss = 0, mossCol = 0x6a9a40, n = 9 } = {}) {
  const m = seg(n, 7), ph = K.R() * 6, rad = (a) => r * (1 + 0.08 * Math.sin(a * 3 + ph) + 0.05 * Math.sin(a * 5 + ph * 2));
  K.mat(K.vary(col, 0.06), 'stone');
  const rows = [[0, 0.02, 1.08], [0.7, 0.01, 1.05], [0.93, -0.03, 1], [1.02, -0.14, 0.9], [1.0, -0.5, 0.7], [1.15, -depth, 0.5]];
  K.grid(m, rows.length - 1, (s, t) => { const q = rows[Math.round(t * (rows.length - 1))], a = s * TAU, rr = rad(a) * q[0]; return [x + Math.cos(a) * rr, y + q[1], z + Math.sin(a) * rr, q[2]]; }, { su: 3, sv: 2 });
  if (moss) { K.mat(mossCol, 'leaf'); for (let i = 0; i < 3; i++) { const a = ph + i * 0.7; K.ball(x + Math.cos(a) * r * 0.8, y - 0.02, z + Math.sin(a) * r * 0.8, r * 0.3 * moss, 0.06, r * 0.25 * moss, 7, 4); } }
}

/** Runs fn(length) in the frame of each side of a box, with +z pointing out of that side. */
function sides(K, w, d, fn) {
  for (let i = 0; i < 4; i++) {
    const L = i % 2 ? d : w, o = (i % 2 ? w : d) / 2;
    K.push(0, 0, 0, i * HP); K.push(0, 0, o); fn(L, i); K.pop(); K.pop();
  }
}
/** Splits a length into about `size` pieces: fn(centre, width, i). */
function tiles(L, size, fn) { const n = Math.max(1, Math.round(L / size)), s = L / n; for (let i = 0; i < n; i++) fn(-L / 2 + (i + 0.5) * s, s, i); }
/** A solid body filling the block below its top. */
const body = (K, b, H, col, tex, inset = 0, drop = 0) => { K.mat(col, tex); K.box(0, -(H + drop) / 2, 0, b.w - inset * 2, H - drop, b.d - inset * 2, { ao: 0.35, skip: 'y' }); };

function crateBox(K, x, y, z, w, h, d, col) {
  K.mat(K.vary(col, 0.08), 'planks'); K.box(x, y + h / 2, z, w - 0.05, h - 0.03, d - 0.05, { b: 0.01, grain: 0 });
  K.mat(mul(col, 0.8), 'wood'); const e = 0.1, ox = w / 2 - e / 2, oz = d / 2 - e / 2;
  for (const a of [-1, 1]) for (const c of [-1, 1]) {
    K.box(x + a * ox, y + h / 2, z + c * oz, e, h, e, { b: 0.012 });
    K.box(x, y + h / 2 + a * (h / 2 - e / 2), z + c * oz, w - e, e * 0.98, e * 0.98, { b: 0.012 });
    K.box(x + a * ox, y + h / 2 + c * (h / 2 - e / 2), z, e * 0.98, e * 0.98, d - e, { b: 0.012 });
  }
  for (const c of [-1, 1]) K.beam([x - ox, y + e, z + c * (d / 2 - 0.03)], [x + ox, y + h - e, z + c * (d / 2 - 0.03)], 0.08, 0.04, { up: [0, 0, 1], b: 0 });
}

// ---------- blocks ----------
const LOOKS = {
  // a grassy bank held up by timber edging
  timber(K, b, H) {
    body(K, b, H, 0x7a5a40, 'soil', 0.08, 0.1);
    K.mat(0x6a9a44, 'leaf'); K.box(0, -0.08, 0, b.w - 0.3, 0.16, b.d - 0.3, { b: 0.05 });
    tiles(b.w, 2, (x, s) => {
      for (const sg of [-1, 1]) {
        K.mat(K.vary(0xa87450, 0.1), 'wood'); K.rod([x - s / 2, -0.14, sg * (b.hd - 0.14)], [x + s / 2, -0.14, sg * (b.hd - 0.14)], 0.15, 0.15, seg(10, 6));
        K.mat(K.vary(0x8a5c3c, 0.1), 'wood'); K.rod([x - s / 2, -0.4, sg * (b.hd - 0.12)], [x + s / 2, -0.4, sg * (b.hd - 0.12)], 0.15, 0.15, seg(10, 6));
        K.mat(0x6e4a32, 'wood'); K.cyl(x - s / 2, -H, sg * (b.hd - 0.1), 0.12, 0.11, H + 0.04, 8);
      }
    });
    for (const sg of [-1, 1]) { K.mat(0x8a5c3c, 'wood'); K.box(sg * (b.hw - 0.1), -H / 2, 0, 0.2, H, b.d); }
    tiles(b.w - 1, 1.3, (x, s, i) => { K.mat(K.vary(0xc8bca8, 0.08), 'stone'); K.cyl(x, -0.02, (i % 2 ? 0.3 : -0.3), 0.5, 0.46, 0.05, 9); });
  },
  thicket(K, b) {
    const y = -b.h;
    tiles(b.w, 1.4, (x, s, i) => {
      bush(K, x, y + 0.9, K.rnd(-0.2, 0.2), 1.2, { n: 3, sy: 1.1, flowers: FLOWERS[i % 2], nf: 6, fs: 0.13 });
      if (i % 2) boulder(K, x, y + 0.3, (i % 4 > 1 ? 1 : -1) * 0.9, 0.7, 0.55, 0.6, 0xb0a898, { moss: 0.6 });
    });
  },
  fence(K, b, H) {
    const y = -b.h;
    tiles(b.w, 1.8, (x, s, i) => {
      K.mat(0xfbf3e0, 'wood');
      for (const px of i ? [x + s / 2] : [x - s / 2, x + s / 2]) { K.box(px, y + (b.h - 0.4) / 2 + 0.03, 0, 0.16, b.h + 0.46, 0.16); K.ball(px, 0.08, 0, 0.1, 0.08, 0.1); }
      K.mat(0xfbf3e0, 'wood'); K.box(x, -0.08, 0, s, 0.14, 0.08); K.box(x, -b.h * 0.62, 0, s, 0.12, 0.07);
      K.beam([x - s / 2, -b.h * 0.62, 0.02], [x + s / 2, -0.08, 0.02], 0.06, 0.09);
    });
  },
  rails(K, b, H) {
    const y = -b.h;
    tiles(b.w, 1.8, (x, s, i) => {
      K.mat(0x8a5c3c, 'wood'); for (const px of i ? [x + s / 2] : [x - s / 2, x + s / 2]) K.box(px, -H / 2, 0, 0.22, H, 0.22);
      for (const h of [0.45, 0.95, 1.45, 1.9]) { K.mat(K.vary(0xb8845a, 0.1), 'wood'); K.box(x, y + h, 0, s, 0.16, 0.08); }
    });
    const inner = b.u < 0 ? 1 : -1, x = inner * (b.hw - 0.9);
    for (const sg of [-1, 1]) {
      K.mat(K.vary(0xe6c060, 0.06), 'thatch'); K.box(x, y + 0.35, sg * 0.75, 1.3, 0.75, 0.8, { b: 0.08 });
      K.mat(0xa8503a, 'rope'); for (const o of [-0.35, 0.35]) K.box(x + o, y + 0.35, sg * 0.75, 0.05, 0.77, 0.82, { b: 0 });
    }
    for (let q = 2.4; q < b.w; q += 1.6) bush(K, inner * (b.hw - q), y + 0.5, K.pick([-0.6, 0.6]), 0.8, { flowers: FLOWERS[1] });
  },
  stone(K, b, H) {
    slab(K, 0, 0, 0, b.r, 0xb4ac9c, { depth: H + 0.5, moss: 1, n: 12 });
  },
  lily(K, b, H) {
    const r = b.r;
    K.mat(0x3f7a40); K.cyl(0, -H - 0.5, 0, 0.3, 0.5, H + 0.4, 8);
    K.mat(0x3f8a48, 'plain', FX.gloss); K.lathe(0, -0.14, 0, [[0.6, 0], [r - 0.15, 0.04], [r + 0.02, 0.24], [r - 0.06, 0.26], [r - 0.14, 0.14], [0, 0.14]], seg(20, 12));
    K.mat(0x8ac860, 'plain'); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; K.beam([0, 0.01, 0], [Math.cos(a) * (r - 0.2), 0.01, Math.sin(a) * (r - 0.2)], 0.05, 0.015, { b: 0 }); }
    lotus(K, Math.sign(b.u || 1) * (r - 0.25), 0.04, 0.3, 0.4, 0xff90b8);
  },
  crate(K, b, H) {
    const rows = Math.max(1, Math.round(b.h / 0.6)), rh = b.h / rows;
    if (H > b.h + 0.05) body(K, b, H, 0x7a5a40, 'wood', 0.1, b.h);
    for (let r = 0; r < rows; r++) tiles(b.w, 1.2, (x, w, i) => tiles(b.d, 1.2, (z, d, j) => {
      crateBox(K, x, -b.h + r * rh, z, w, rh, d, [0xc08a55, 0xb07c4c, 0x5a8ab0, 0xc89a64][(i + j * 2 + r + b.i) % 4]);
    }));
  },
  barrier(K, b) {
    const y = -b.h;
    tiles(b.w, 1.9, (x, s, i) => {
      for (const o of [-1, 1]) for (const sg of [-1, 1]) { K.mat(0x3d4350, 'plain', FX.gloss); K.beam([x + o * (s / 2 - 0.3), 0, 0], [x + o * (s / 2 - 0.3), y - 0.1, sg * 0.25], 0.07, 0.07); }
      tiles(s - 0.15, 0.3, (q, l, k) => { K.mat(k % 2 ? 0x2a2c32 : 0xf6b81c, 'plain', CFX.enamel); K.box(x + q, -0.14, 0, l, 0.26, 0.1, { b: 0 }); });
      K.mat(0xffa030, 'plain', CFX.pulse); K.phase = i * 0.3; K.ball(x, 0.06, 0, 0.08, 0.08, 0.08);
    });
  },
  drums(K, b) {
    const y = -b.h;
    tiles(b.w, 1.9, (x, s, i) => {
      const r = Math.min(1.1, s / 2 + 0.1);
      K.push(x, y + r - 0.05, 0, 0.15 * (i % 2 ? 1 : -1), HP);
      K.mat(0xb88a58, 'planks'); for (const e of [-0.55, 0.47]) K.cyl(0, e, 0, r, r, 0.08, seg(16, 10), { bottom: true });
      K.mat(i % 2 ? 0xd8603a : 0x30343c, 'rope'); K.cyl(0, -0.47, 0, r * 0.7, r * 0.7, 0.94, seg(14, 8));
      K.mat(0x3d4350); K.cyl(0, -0.58, 0, 0.15, 0.15, 1.16, 8, { bottom: true });
      K.pop();
    });
  },
  // flat-topped sandstone ledges in layers
  mesa(K, b, H) {
    const cols = [0xd09a70, 0xc08860, 0xc8926a, 0xb47a56], n = seg(14, 10), ph = K.R() * 6;
    const rad = (a) => b.r * (1 + 0.07 * Math.sin(a * 3 + ph) + 0.04 * Math.sin(a * 5 + ph * 2));
    const ring = (prof, col) => {
      K.mat(K.vary(col, 0.05), 'stone');
      K.grid(n, prof.length - 1, (s, t) => { const q = prof[Math.round(t * (prof.length - 1))], a = s * TAU, rr = rad(a) * q[0]; return [Math.cos(a) * rr, q[1], Math.sin(a) * rr, q[2]]; }, { su: 4, sv: 1 });
    };
    ring([[0, 0.01, 1.05], [0.6, 0.01, 1.03], [0.9, 0, 1.02], [0.98, -0.06, 1], [1.01, -0.3, 0.95]], 0xdcae84);
    for (let y = -0.3, r = 0; y > -H; y -= 0.8, r++) {
      const g = 1.01 + r * 0.03;
      ring([[g, y, 0.95], [g + 0.01, y - 0.4, 0.9], [g + 0.03, y - 0.8, 0.82]], cols[(r + b.i) % 4]);
    }
    for (let i = 0; i < count(7, 4); i++) { const a = (i / 7) * TAU + ph, s = K.rnd(0.4, 0.6), y = -K.rnd(0.55, Math.max(0.6, b.h)); boulder(K, Math.cos(a) * b.r * 0.93, y, Math.sin(a) * b.r * 0.93, s * 1.3, s, 0.3, K.pick(cols), { ry: HP - a }); }
    for (let i = 0; i < count(5, 2); i++) { const a = K.R() * TAU, s = K.rnd(0.25, 0.45); boulder(K, Math.cos(a) * b.r, -b.h + 0.1, Math.sin(a) * b.r, s * 1.2, s * 0.7, s, K.pick(cols)); }
  },
  log(K, b) {
    const r = b.h / 2 + 0.02, y = -r, n = 6, pts = [];
    for (let i = 0; i <= n; i++) pts.push([lerp(-b.hw - 0.3, b.hw + 0.3, i / n), y, Math.sin(i * 1.3) * 0.04]);
    K.mat(0x7a5440, 'wood'); K.tube(pts, r, seg(12, 8));
    K.mat(0x6a9a40, 'leaf'); for (let i = 1; i < n; i += 2) K.ball(pts[i][0], -0.04, 0, 0.45, 0.08, r * 0.6, 7, 4);
    for (let i = 0; i < 5; i++) { K.mat(0xe8a050); K.ball(K.rnd(-b.hw, b.hw), y, -r, 0.14, 0.05, 0.1, 7, 4); }
  },
  boughs(K, b) {
    const y = -b.h, out = b.u < 0 ? -1 : 1;
    K.mat(0x7a5440, 'wood'); K.rod([-out * (b.hw + 0.2), y + 0.3, 0], [out * b.hw, y + 0.5, 0], 0.34, 0.5, seg(10, 7));
    if (out < 0) {
      const x = -b.hw + 0.6;
      K.mat(0x6a4a34, 'soil'); K.ball(x, y + 1.1, 0, 0.5, 1.4, 1.4, 10, 7, { wob: 0.2 });
      K.mat(0x6a4a38, 'wood'); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; limb(K, [[x, y + 1.1, 0], [x - 0.4, y + 1.1 + Math.sin(a) * 1.4, Math.cos(a) * 1.4], [x - 0.7, y + 1.1 + Math.sin(a) * 1.8, Math.cos(a) * 1.8]], 0.16, 0.03); }
      for (let q = 0.8; q < b.w - 0.5; q += 1.3) boulder(K, b.hw - q, y + 0.7, K.rnd(-0.3, 0.3), 1.0, 1.1, 0.9, 0xc09070);
    } else for (let q = 0.7, i = 0; q < b.w; q += 1.1, i++) {
      const x = -b.hw + q, s = i % 2 ? 1 : -1;
      K.mat(0x6a4a38, 'wood'); limb(K, [[x, y + 0.4, 0], [x + 0.4, y + 1.2, s * 0.5], [x + 0.7, y + 1.8, s * 0.8]], 0.1, 0.03);
      bush(K, x + 0.3, y + 1.3 + (i % 2) * 0.4, s * 0.3, 1.05, { n: 3, col: 0x3f7a48, sy: 1 });
    }
  },
  hedge(K, b, H) {
    body(K, b, H, 0x3f8a44, 'leaf', 0.08, 0.1);
    tiles(b.w, 0.55, (x) => bush(K, x, -0.3, 0, 0.42, { n: 3, col: 0x4a9a48, sy: 0.75, flowers: [...FLOWERS[0], 0xff8ac0], nf: 5, fs: 0.1 }));
    K.mat(0xe8e0d0, 'stone'); for (const s of [-1, 1]) K.box(0, -b.h + 0.05, s * (b.hd + 0.02), b.w, 0.3, 0.14);
  },
  tallhedge(K, b, H) {
    const inner = b.u < 0 ? 1 : -1, x = inner * (b.hw - 0.35), y = -b.h;
    K.mat(0xe8e0d0, 'stone'); K.box(x, y + 0.6, 0, 0.7, 2.2, 0.7, { b: 0.05 }); K.box(x, y + 1.75, 0, 0.85, 0.14, 0.85);
    K.lathe(x, y + 1.82, 0, [[0.12, 0], [0.1, 0.15], [0.35, 0.4], [0.38, 0.5], [0, 0.5]], 10);
    bush(K, x, y + 2.5, 0, 0.38, { n: 3, flowers: FLOWERS[2], nf: 8 });
    K.mat(0x3a7a44, 'leaf'); K.box(-inner * 0.35, -H / 2 - 0.2, 0, Math.max(0.1, b.w - 0.8), H - 0.4, b.d - 0.2);
    for (let q = 1.2; q < b.w; q += 0.9) bush(K, inner * (b.hw - q), -0.7, 0, 0.95, { n: 3, sy: 1.1, col: 0x3f8a48, flowers: FLOWERS[2], nf: 5, fs: 0.12 });
  },
  // mossy masonry terraces
  terrace(K, b, H) {
    body(K, b, H, 0x6a6478, 'stone', 0.08, 0.1);
    sides(K, b.w - 0.16, b.d - 0.16, (L) => stoneWall(K, -L / 2, L / 2, -H, -0.14, { col: 0x9a94a8, row: 0.4 }));
    K.mat(0xb0aabc, 'stone'); K.box(0, -0.08, 0, b.w + 0.06, 0.16, b.d + 0.06, { b: 0.04 });
    tiles(b.w - 0.5, 0.9, (x, w) => tiles(b.d - 0.5, 0.9, (z, d) => { K.mat(K.vary(0xa29cb0, 0.08), 'stone'); K.box(x, 0.005, z, w - 0.06, 0.02, d - 0.06, { b: 0 }); }));
    K.mat(0x6a8a78, 'leaf'); for (let i = 0; i < 6; i++) K.ball(K.rnd(-b.hw + 0.3, b.hw - 0.3), 0, (i % 2 ? 1 : -1) * (b.hd - 0.12), K.rnd(0.2, 0.4), 0.05, 0.16, 7, 4);
    if (b.i === b.site.blocks.length - 1) for (const sg of [-1, 1]) {
      const x = sg * (b.hw - 0.4), z = b.hd - 0.4;
      K.mat(0xa8a2b4, 'stone'); K.cyl(x, 0, z, 0.2, 0.13, 0.7, 6); K.cyl(x, 0.7, z, 0.28, 0.28, 0.08, 6);
      K.mat(sg > 0 ? 0xffb868 : 0xd0b0ff, 'plain', CFX.lamp); K.cyl(x, 0.78, z, 0.16, 0.16, 0.3, 6);
      K.mat(0x8a8498, 'stone'); K.lathe(x, 1.08, z, [[0.2, 0], [0.42, 0.02], [0.2, 0.2], [0.06, 0.3], [0, 0.42]], 6);
    }
  },
  // painted boardwalk platforms
  deck(K, b, H) {
    const paint = b.i % 2 ? 0x1f9aa0 : 0xf5892e;
    tiles(b.d, 0.36, (z, s) => { K.mat(K.vary(K.pick([0xd0a878, 0xc09868, 0xdcb888]), 0.06), 'wood'); K.box(0, -0.05, z, b.w, 0.1, s - 0.02, { b: 0.015 }); });
    K.mat(paint, 'plain', CFX.enamel);
    for (const s of [-1, 1]) { K.box(0, -0.2, s * (b.hd - 0.06), b.w, 0.22, 0.12); K.box(s * (b.hw - 0.06), -0.2, 0, 0.12, 0.22, b.d - 0.2); }
    body(K, b, H, 0x8a6a50, 'boards', 0.15, 0.3);
    K.mat(0xf4f0e6, 'wood');
    for (const a of [-1, 1]) for (const c of [-1, 1]) K.box(a * (b.hw - 0.14), -H / 2 - 0.15, c * (b.hd - 0.14), 0.24, H - 0.3, 0.24);
  },
  planter(K, b, H) {
    const y = -b.h;
    K.mat(0xf4f0e6, 'plaster'); K.box(0, (y + 0.8 - H) / 2, 0, b.w, H + y + 0.8, b.d, { b: 0.06, ao: 0.3 });
    K.mat(0x1f9aa0, 'plain', CFX.enamel); K.box(0, y + 0.8, 0, b.w + 0.06, 0.12, b.d + 0.06);
    tiles(b.w, 1, (x) => bush(K, x, y + 1.3, 0, 0.85, { n: 3, sy: 1.1, flowers: FLOWERS[0], nf: 6, fs: 0.12 }));
  },
  piling(K, b, H) {
    const n = seg(18, 10), r = b.r;
    K.mat(K.vary(0x9a8470, 0.08), 'wood'); K.cyl(0, -H, 0, r * 1.03, r, H, n, { k0: 0.6, top: false });
    K.mat(0xd8c0a0, 'endgrain'); K.lathe(0, -0.01, 0, [[r, 0], [r * 0.96, 0.02], [0, 0.02]], n);
    K.mat([0xf5892e, 0x1f9aa0][b.i % 2], 'plain', CFX.enamel); K.cyl(0, -0.2, 0, r + 0.02, r + 0.02, 0.12, n, { b: 0, top: false });
    K.mat(PAL.rope, 'rope'); for (const y of [-0.36, -0.46]) K.cyl(0, y, 0, r + 0.04, r + 0.04, 0.08, n, { b: 0, top: false });
  },
};

// ---------- banks of a pool ----------
function banks(K, S, g) {
  const P = S.pool, lily = S.look === 'lily', wy = S.water;
  for (const sg of [-1, 1]) for (let u = -P.w - P.tail * 0.8; u <= P.w + P.tail * 0.8; u += 1.1) {
    if (Math.abs(u) < 2) continue;
    const v = P.v + sg * (poolHalf(P, u) - 0.1), r = K.rnd(0.25, 0.5);
    boulder(K, u, Math.max(g(u, v), wy), v, r * 1.3, r * 0.6, r, lily ? 0xc8c0b0 : 0xb0a898, { round: true, moss: 0.5 });
    if (K.R() < 0.45 && Math.abs(u) > 2.8) {
      const w = v - sg * 0.7;
      if (lily) for (let i = 0; i < 5; i++) { leaf(K, u, wy, w, i * 1.3, 1.1, 0.14, 1.7, 0.4, 0x5a9a48); flower(K, u + K.rnd(-0.3, 0.3), wy + K.rnd(0.8, 1.1), w + K.rnd(-0.3, 0.3), 0.14, K.pick([0x8a7aff, 0xffd84a, 0xb48cff])); }
      else reeds(K, u, wy, w, 8, 1.6);
    }
  }
  for (let i = 0; i < count(12, 5); i++) {
    const u = (i % 2 ? 1 : -1) * K.rnd(3.2, P.w + P.tail * 0.4), v = P.v + K.rnd(-0.6, 0.6) * poolHalf(P, u);
    if (lily || i % 3) pad(K, u, wy + 0.04, v, K.rnd(0.3, 0.5), 0x4f9a48, i % 2 ? K.pick([0xffa0c0, 0xffffff]) : 0);
    else boulder(K, u, wy, v, 0.5, 0.4, 0.45, 0xa8a498, { round: true, moss: 0.6 });
  }
}

export function dress(A, sites, H) {
  if (G.noRender) return;
  const root = new THREE.Group(); root.name = 'jumps';
  const items = [];
  sites.forEach((S, i) => {
    const K = new Kit(101 + i * 17), grp = new THREE.Group();
    for (const b of S.blocks) {
      K.push(b.x, b.top, b.z, b.yaw);
      (LOOKS[b.look] || LOOKS.mesa)(K, b, Math.max(b.h, b.top - b.foot) + 0.4);
      K.pop();
    }
    if (S.pool) {
      K.push(S.x, 0, S.z, S.yaw); banks(K, S, (u, v) => H(S.wx(u, v), S.wz(u, v))); K.pop();
      grp.add(S.look === 'lily' ? water(S, 0x78d8c8, 0x3a90b8, 0.35) : water(S, 0x6ad0c0, 0x2a80b0, 0.9));
    }
    if (K.n) { const m = solid(K.geometry()); m.matrixAutoUpdate = false; grp.add(m); }
    K.release();
    root.add(grp); items.push({ grp, x: S.x, z: S.z });
  });
  A.scene.add(root);
  A.updaters.push((dt, t, cam) => { if (cam) for (const it of items) it.grp.visible = Math.hypot(cam.position.x - it.x, cam.position.z - it.z) < 150; });
}
