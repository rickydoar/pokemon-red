import * as THREE from 'three';
import { G } from '../../state.js';
import { clamp, lerp, noise } from '../../core.js';
import { shader } from '../../hd/shared.js';
import { sag } from '../../hd/town/kit.js';
import { bush, flower, leaf, lantern, FLOWERS, PAL } from '../../hd/town/parts.js';
import { crate, barrel, hayBale } from '../../hd/town/props.js';
import { Kit, FX, CFX, TAU, HP, seg, count, mix, curve, solid, boulder, limb } from '../build/traversal/kit.js';
import { PREMULT } from '../build/traversal/fx.js';
import { pitD, crackHalf } from './shape.js';

// Models for jump crossings. Each look builds in the crossing's frame: x across, z along, y in world height.

const GOLD = 0xffc83a;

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
const MFS = `varying vec2 vU; varying vec3 vW; uniform vec3 uC; uniform float uA;
void main(){ float n = texture2D(uNoise, vU*vec2(.08,.2)+vec2(uTime*.02,0.)).r;
  float a = smoothstep(1.,.2,abs(vU.y))*(.35+.65*n)*uA; gl_FragColor = vec4(hdDim(uC)*a, a); }`;

/** Half depth of the pit at lateral offset u. */
function halfAt(S, u, sg) {
  if (S.dry) return crackHalf(S, u, sg);
  let lo = 0, hi = S.hd + 1.5;
  if (pitD(S, u, 0) >= 0) return 0;
  for (let i = 0; i < 10; i++) { const m = (lo + hi) / 2; if (pitD(S, u, sg * m) < 0) lo = m; else hi = m; }
  return lo;
}
function sheet(S, y, grow, mat) {
  const pos = [], uv = [], idx = [], u0 = -S.pl - S.tail, u1 = S.pr + S.tail, n = Math.ceil((u1 - u0) / 0.8);
  for (let i = 0; i <= n; i++) {
    const u = lerp(u0, u1, i / n);
    for (const sg of [-1, 1]) { const v = sg * (halfAt(S, u, sg) + grow); pos.push(S.wx(u, v), y, S.wz(u, v)); uv.push(u, sg); }
    if (i) { const b = i * 2; idx.push(b - 2, b - 1, b + 1, b - 2, b + 1, b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, mat); m.userData.noReflect = true;
  return m;
}
const water = (S, shallow, deep, flow = 0.8) => sheet(S, S.floor, 1.3, shader({ vertexShader: WVS, fragmentShader: WFS, side: THREE.DoubleSide,
  uniforms: { uShallow: { value: new THREE.Color(shallow) }, uDeep: { value: new THREE.Color(deep) }, uFlow: { value: flow } } }));
const mist = (S, y, col, a) => { const m = sheet(S, y, 0.3, shader({ ...PREMULT, vertexShader: WVS, fragmentShader: MFS, uniforms: { uC: { value: new THREE.Color(col) }, uA: { value: a } } })); m.renderOrder = 3; return m; };

// ---------- shared pieces ----------
/** A post with a pennant, marking the corner of a takeoff. */
function marker(K, x, y, z, { wood = PAL.timber, flag = GOLD, h = 1.5, lamp = false } = {}) {
  K.mat(wood, 'wood'); K.cyl(x, y - 0.4, z, 0.1, 0.08, h + 0.4, seg(8, 5));
  K.mat(PAL.rope, 'rope'); K.cyl(x, y + h - 0.45, z, 0.105, 0.105, 0.12, 6, { b: 0 });
  if (lamp) { lantern(K, x, y + h + 0.25, z, 1.3); return; }
  K.mat(flag, 'plain', CFX.enamel); K.ball(x, y + h + 0.05, z, 0.11, 0.11, 0.11, 8, 5);
  K.mat(flag, 'cloth', FX.cloth);
  const prev = K.swayFn; K.swayFn = (a) => Math.max(0, a - x) * 0.12;
  K.grid(4, 1, (s, t) => [x + s * 0.7, y + h - 0.05 - t * 0.4 * (1 - s) - s * 0.2, z + Math.sin(s * 4) * 0.05], { two: true });
  K.swayFn = prev;
}
function corners(C, o) {
  const { K, S, g } = C;
  for (const sg of [-1, 1]) for (const sd of [-1, 1]) { const x = sd * (S.w + 0.35), z = sg * (S.hd + 0.9); marker(K, x, Math.max(g(x, z), S.over ? S.floor : -1e9), z, o); }
}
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
/** Calls fn(x, z, sg) along both lips of a pit. */
function lips(S, step, fn, { skip = 0, out = 0.2 } = {}) {
  for (const sg of [-1, 1]) for (let u = -S.pl - S.tail * 0.8; u <= S.pr + S.tail * 0.8; u += step) {
    if (Math.abs(u) < skip) continue;
    fn(u, sg * (halfAt(S, u, sg) + out), sg);
  }
}
/** Calls fn(x0, x1, sd) for each flank beside the lane. */
function flanks(S, fn, extra = 0.6) {
  if (S.left > S.w + 0.3) fn(-S.left - extra, -S.w, -1);
  if (S.right > S.w + 0.3) fn(S.w, S.right + extra, 1);
}
/** Calls fn(x, sd, z) along any stretch of barrier beyond the ends of a pit. */
function wings(S, step, fn) {
  for (const [ax, az, bx, bz] of S.walls || []) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / step);
    for (let i = 0; i <= n; i++) { const x = lerp(ax, bx, i / n), z = lerp(az, bz, i / n); fn(S.u(x, z), 0, S.v(x, z)); }
  }
  for (const [sd, a, b] of [[-1, S.pl, S.left], [1, S.pr, S.right]]) if (b > a + 0.5) for (let q = a + S.tail * 0.5; q <= b + 1; q += step) fn(sd * q, sd, 0);
}
/** The two broken ends of a footbridge. */
function stubs(C, { wood = [0xc89460, 0xb07c4c, 0xd2a06c], beam = 0x7e5c40, rail = 'rope', paint = 0xc8553a, hw = 1.6, reach = 0.9 } = {}) {
  const { K, S, g } = C;
  for (const sg of [-1, 1]) {
    const y = Math.max(g(0, sg * (S.hd + 2.2)), S.bank(0, sg)) + 0.08, z0 = sg * (S.hd + 2.0), z1 = sg * (S.hd - reach);
    const n = Math.round(Math.abs(z1 - z0) / 0.36);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), z = lerp(z0, z1, t), broken = t > 0.6;
      if (broken && i % 2 && t > 0.8) continue;
      const w = hw * 2 * (broken ? K.rnd(0.55, 0.95) : 1), off = broken ? K.rnd(-0.5, 0.5) : 0;
      K.mat(K.vary(K.pick(wood), 0.07), 'wood');
      K.rbox(off, y - (broken ? (t - 0.6) * 0.5 : 0) - (t < 0.2 ? 0.06 : 0), z, w, 0.1, 0.32, 0, K.rnd(-0.03, 0.03) * (broken ? 5 : 1), broken ? K.rnd(-0.08, 0.08) : 0, { b: 0.02 });
    }
    for (const sd of [-1, 1]) {
      const x = sd * (hw + 0.05), len = reach * K.rnd(0.6, 1.3);
      K.mat(beam, 'wood'); K.beam([x * 0.8, y - 0.16, z0], [x * 0.8, y - 0.2, sg * (S.hd - len)], 0.18, 0.22);
      K.beam([x * 0.8, y - 0.2, sg * (S.hd - len * 0.7)], [x * 0.8, y - 1.4, sg * (S.hd + 0.4)], 0.14, 0.14);
      const pz = sg * (S.hd + 0.35);
      K.mat(beam, 'wood'); K.box(x, y + 0.1, pz, 0.22, 2.2, 0.22); K.box(x, y + 0.4, z0, 0.2, 1.3, 0.2);
      K.mat(paint, 'plain', CFX.enamel); K.box(x, y + 1.25, pz, 0.3, 0.12, 0.3); K.box(x, y + 1.08, z0, 0.26, 0.1, 0.26);
      if (rail === 'rope') {
        K.mat(PAL.rope, 'rope'); K.tube(sag([x, y + 1.0, z0], [x, y + 1.05, pz], 0.18, 6), 0.035, 5);
        K.tube(curve([[x, y + 1.05, pz], [x, y + 0.7, pz - sg * 0.5], [x * 0.95, y - 0.4, pz - sg * 0.8], [x * 0.9, y - 1.5, pz - sg * 0.75]], 8), 0.035, 5);
      } else {
        K.mat(paint, 'plain', CFX.enamel); K.beam([x, y + 0.95, z0], [x, y + 1.05, pz], 0.1, 0.1);
        K.beam([x, y + 1.05, pz], [x, y + 0.6, pz - sg * 0.8], 0.1, 0.1);
        K.mat(0xf4f0e6, 'plain', CFX.enamel); K.beam([x, y + 0.5, z0], [x, y + 0.55, pz], 0.07, 0.07);
      }
    }
    // a plank left hanging
    K.mat(wood[0], 'wood'); K.rbox(K.rnd(-0.6, 0.6), y - 0.7, z1 - sg * 0.1, 1.6, 0.08, 0.3, 0.3, 0.2, 1.1 * sg, { b: 0.02 });
  }
}
/** One flat facet turned toward `to`. */
function facet(K, a, b, c, to, k) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz); if (l < 1e-6) return;
  const f = ((nx * to[0] + ny * to[1] + nz * to[2]) < 0 ? -1 : 1) / l;
  K.face([a, b, c], [nx * f, ny * f, nz * f], k);
}
/** Chiselled strata lining both walls of a chasm, falling away into the dark. */
function lining(C, cols, { lip = cols[0], turf = null } = {}) {
  const { K, S, g } = C, u0 = -S.pl - S.tail, u1 = S.pr + S.tail, n = Math.ceil((u1 - u0) / (seg(10) < 8 ? 1.3 : 0.85));
  // [depth fraction, inset, shade]
  const prof = [[0, 0, 1.08], [0.14, 0.16, 0.95], [0.2, 0.06, 0.72], [0.4, 0.34, 0.6], [0.46, 0.26, 0.42], [0.7, 0.6, 0.3], [1, 0.95, 0.12]];
  const R = prof.length - 1, floor = S.floor + 0.05;
  for (const sg of [-1, 1]) {
    const to = [0, 0.15, -sg];
    const M = [];
    for (let i = 0; i <= n; i++) {
      const u = lerp(u0, u1, i / n), h = crackHalf(S, u, sg), top = g(u, sg * h) + 0.04, col = [];
      const end = Math.min(1, h / S.hd), lane = Math.abs(u) < S.w ? 0.5 : 1;
      for (let r = 0; r <= R; r++) {
        const [t, ins] = prof[r], mid = r > 0 && r < R;
        const du = mid && i > 0 && i < n ? K.rnd(-0.25, 0.25) : 0, dt = mid ? K.rnd(-0.035, 0.035) : 0;
        const push = r ? (ins + K.rnd(-0.1, 0.28) * lane) * end : 0;
        col.push([u + du, lerp(top, floor, t + dt), sg * Math.max(0, h - push)]);
      }
      M.push(col);
    }
    for (let i = 0; i < n; i++) {
      const A = M[i], B = M[i + 1];
      for (let r = 0; r < R; r++) {
        const k0 = prof[r][2], k1 = prof[r + 1][2], j = K.rnd(0.9, 1.08);
        K.mat(K.vary(cols[Math.floor(r / 2) % cols.length], 0.08), 'stone');
        facet(K, A[r], B[r], B[r + 1], to, [k0 * j, k0 * j, k1 * j]);
        facet(K, A[r], B[r + 1], A[r + 1], to, [k0 * j, k1 * j, k1 * j]);
      }
      // a ragged rim hides the seam with the ground
      const back = (p, d) => { const v = p[2] + sg * d; return [p[0], g(p[0], v) + (d > 0.4 ? 0.0 : 0.05), v]; };
      const d0 = 0.45 + noise(A[0][0] * 1.3, sg * 4) * 0.7, d1 = 0.45 + noise(B[0][0] * 1.3, sg * 4) * 0.7;
      const a1 = back(A[0], d0), b1 = back(B[0], d1), up = [0, 1, 0];
      const green = turf && C.green(A[0][0], a1[2] + sg * 1.5);
      K.mat(K.vary(green ? turf : lip, 0.06), green ? 'plain' : 'stone');
      facet(K, A[0], B[0], b1, up, [1.05, 1.05, 0.95]); facet(K, A[0], b1, a1, up, [1.05, 0.95, 0.95]);
      const a2 = [a1[0], a1[1] - 0.4, a1[2] + sg * 0.3], b2 = [b1[0], b1[1] - 0.4, b1[2] + sg * 0.3];
      facet(K, a1, b1, b2, [0, 0.5, sg], 0.9); facet(K, a1, b2, a2, [0, 0.5, sg], 0.9);
    }
    // blocks jutting from the wall
    for (let u = -S.pl; u < S.pr; u += K.rnd(1.6, 3) / (seg(10) < 8 ? 0.6 : 1)) {
      const h = crackHalf(S, u, sg), t = K.rnd(0.2, 0.6), r = K.rnd(0.5, 0.9);
      boulder(K, u, lerp(g(u, sg * h), floor, t), sg * (h - 0.25 - t * 0.6), r * 1.3, r * 0.7, r * 0.6, K.pick(cols), { ry: K.rnd(-0.3, 0.3), dark: lerp(0.95, 0.4, t) });
    }
  }
  K.mat(cols[cols.length - 1], 'plain');
  K.grid(n, 1, (s, t) => { const u = lerp(u0 - 1, u1 + 1, s), sg = t ? 1 : -1; return [u, floor, sg * (crackHalf(S, u, sg) + 1.2), 0.12]; });
}
function rubble(C, col, n = 14) {
  const { K, S, g } = C;
  for (let i = 0, m = count(n, 5); i < m; i++) {
    const u = K.rnd(-S.pl, S.pr), v = K.rnd(-0.4, 0.4) * S.hd, r = K.rnd(0.3, 0.8);
    boulder(K, u, S.floor + r * 0.3, v, r, r * 0.7, r, col, { dark: 0.25 });
  }
}
function log(K, x0, x1, y, z, r, bark = 0x7a5a40, { g, moss = 0 } = {}) {
  const n = Math.max(3, Math.ceil((x1 - x0) / 1.2)), pts = [];
  for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); pts.push([x, (g ? g(x, z) : y) + r * 0.85, z + Math.sin(i * 1.3) * 0.06]); }
  K.mat(bark, 'wood'); K.tube(pts, (t) => r * (1.05 - t * 0.15), seg(12, 7));
  for (const [p, s, rr] of [[pts[0], -1, r * 1.05], [pts[n], 1, r * 0.9]]) {
    K.push(p[0], p[1], p[2], 0, 0, -s * HP); K.mat(0xd8b080, 'endgrain'); K.lathe(0, -0.02, 0, [[rr, 0], [rr * 0.9, 0.03], [0, 0.03]], seg(12, 7)); K.pop();
  }
  if (moss) for (let i = 1; i < n; i += 2) { K.mat(0x6a9a40, 'leaf'); K.ball(pts[i][0], pts[i][1] + r * 0.85, pts[i][2], 0.5 * moss, 0.1, r * 0.6, 7, 4); }
  return pts;
}

// ---------- looks ----------
const LOOKS = {
  // Route 6: a lively brook where the footbridge washed out
  brook(C) {
    const { K, S, g } = C;
    C.add(water(S, 0x6ad8d0, 0x2a88c0, 1.4));
    stubs(C, { hw: 1.9, reach: 0.3, paint: 0xd8503a });
    lips(S, 1.1, (u, v) => { const r = K.rnd(0.25, 0.5); boulder(K, u + K.rnd(-0.3, 0.3), Math.max(g(u, v), S.floor) + 0.02, v, r * 1.3, r * 0.6, r, K.pick([0xb8b0a0, 0xa8a498, 0xc4b8a4]), { round: true, moss: 0.5 }); }, { skip: 2.6, out: -0.3 });
    lips(S, 3.2, (u, v) => reeds(K, u + K.rnd(-1, 1), S.floor, v, 8, 1.5), { skip: 3.5, out: -0.9 });
    for (let i = 0; i < count(8, 4); i++) { const u = (i % 2 ? 1 : -1) * K.rnd(3.5, S.pl), v = K.rnd(-1, 1); boulder(K, u, S.floor, v, 0.5, 0.35, 0.45, 0xa8a498, { round: true, moss: 0.4 }); }
    for (const sd of [-1, 1]) { const u = sd * ((sd < 0 ? S.pl : S.pr) + S.tail * 0.7); for (let i = 0; i < 4; i++) boulder(K, u + K.rnd(-1, 1), Math.max(g(u, 0), S.floor) + 0.3, K.rnd(-1.2, 1.2), 1.1, 0.9, 1.0, 0xa8a498, { moss: 0.7 }); }
    wings(S, 1.5, (x, sd, z) => { const y = g(x, z); bush(K, x, y + 0.9, z + K.rnd(-0.3, 0.3), 1.25, { n: 3, sy: 1.1, flowers: FLOWERS[K.R() < 0.5 ? 0 : 1], nf: 6, fs: 0.13 }); if (K.R() < 0.4) boulder(K, x, y + 0.3, z + K.pick([-1.3, 1.3]), 0.8, 0.6, 0.7, 0xb0a898, { moss: 0.6 }); });
  },
  // Route 9: a fissure split through the canyon floor
  canyon(C) {
    const { K, S, g } = C, cols = [0xdcae84, 0xc48a62, 0xd09a70, 0xa86c50];
    lining(C, cols, { lip: 0xd8a87c });
    rubble(C, 0xb07850, 16);
    C.add(mist(S, S.floor + 1.4, 0x1a0e0a, 0.7));
    wings(S, 1.8, (x) => { const r = K.rnd(0.9, 1.3); boulder(K, x, g(x, 0) + r * 0.6, K.rnd(-0.5, 0.5), r * 1.2, r * 1.1, r, K.pick(cols)); });
    lips(S, 3.4, (u, v) => { const r = K.rnd(0.4, 0.8); boulder(K, u + K.rnd(-0.8, 0.8), g(u, v) + r * 0.3, v, r * 1.2, r * 0.9, r, K.pick(cols)); }, { skip: S.w + 1.5, out: 2.4 });
    // warning posts flying pennants
    for (const sg of [-1, 1]) {
      const z = sg * (S.hd + 1.3), tops = [];
      for (const sd of [-1, 1]) {
        const x = sd * (S.w + 0.4), y = g(x, z);
        K.mat(0x7e5638, 'wood'); K.cyl(x, y - 0.5, z, 0.14, 0.11, 4.8, 8);
        K.mat(0xd8503a, 'plain', CFX.enamel); K.cyl(x, y + 3.3, z, 0.135, 0.13, 0.3, 8); K.mat(0xf4f0e6, 'plain', CFX.enamel); K.cyl(x, y + 3.6, z, 0.13, 0.125, 0.3, 8);
        for (let i = 0; i < 4; i++) boulder(K, x + Math.cos(i * 1.6) * 0.3, y + 0.1, z + Math.sin(i * 1.6) * 0.3, 0.3, 0.22, 0.3, 0xb8a898);
        tops.push([x, y + 4.2, z]);
        // rope rail closing off the flank
        const end = sd * ((sd < 0 ? S.pl : S.pr) + 0.5);
        let prev = [x, y + 0.9, z];
        for (let q = Math.abs(x) + 2.5; q < Math.abs(end) + 1; q += 2.5) {
          const px = sd * q, py = g(px, z); K.mat(0x7e5638, 'wood'); K.cyl(px, py - 0.4, z, 0.08, 0.07, 1.4, 6);
          K.mat(PAL.rope, 'rope'); K.tube(sag(prev, [px, py + 0.9, z], 0.25, 6), 0.03, 4); prev = [px, py + 0.9, z];
        }
      }
      // pennants fly outward from each post, clear of the camera
      tops.forEach(([x, y, zz], k) => {
        const sd = k ? 1 : -1;
        K.mat(0xd8503a, 'plain', CFX.enamel); K.ball(x, y + 0.15, zz, 0.16, 0.16, 0.16);
        K.mat(k ? 0xf0c040 : 0xd8503a, 'cloth', FX.cloth);
        const prev = K.swayFn; K.swayFn = (a) => Math.abs(a - x) * 0.1;
        K.grid(5, 1, (s, t) => [x + sd * s * 1.3, y - 0.05 - t * 0.7 * (1 - s) - s * 0.35, zz + Math.sin(s * 5) * 0.06], { two: true });
        K.swayFn = prev;
      });
    }
  },
  // Cycling Road: a washed-out boardwalk over a gully
  bridge(C) {
    const { K, S, g } = C;
    lining(C, [0xb09a80, 0x94806a, 0x807060, 0x6a5e54], { lip: 0xa88c6c, turf: 0x5c8a3a });
    rubble(C, 0x988a78, 10);
    C.add(mist(S, S.floor + 1.8, 0x10141c, 0.6));
    stubs(C, { hw: 1.7, reach: 0.35, rail: 'bar', paint: 0xf5892e, wood: [0xd0a878, 0xc09868, 0xdcb888] });
    lips(S, 2.0, (u, v) => bush(K, u, g(u, v) + 0.3, v, K.rnd(0.6, 0.9), { flowers: FLOWERS[1], nf: 5 }), { skip: S.w + 0.8, out: 1.3 });
    wings(S, 1.6, (x) => bush(K, x, g(x, 0) + 0.8, 0, 1.2, { n: 3, sy: 1.1 }));
    for (const sg of [-1, 1]) for (const sd of [-1, 1]) {
      const x = sd * 2.4, z = sg * (S.hd + 2.6), y = g(x, z);
      // traffic cone
      K.mat(0x30343c); K.box(x, y + 0.03, z, 0.5, 0.06, 0.5);
      K.mat(0xf5702a, 'plain', CFX.enamel); K.cyl(x, y + 0.05, z, 0.2, 0.04, 0.7, 10);
      K.mat(0xffffff, 'plain', CFX.enamel); K.cyl(x, y + 0.35, z, 0.135, 0.105, 0.14, 10, { b: 0 });
    }
  },

  // ---------- stepping stones ----------
  river(C) {
    const { K, S, g } = C;
    C.add(water(S, 0x6ad0c0, 0x2a80b0, 0.9));
    for (const p of S.perches) {
      slab(K, p.u, S.stone, p.v, 1.05, 0xb4ac9c, { moss: 1 });
      boulder(K, p.u + Math.sign(p.u) * 1.1, S.floor, p.v + 0.5, 0.35, 0.3, 0.3, 0xa8a498, { round: true });
    }
    for (let i = 0; i < count(12, 5); i++) {
      const u = (i % 2 ? 1 : -1) * K.rnd(2.8, S.pl + S.tail * 0.4), v = K.rnd(-0.6, 0.6) * halfAt(S, u, 1);
      if (i % 3) pad(K, u, S.floor + 0.04, v, K.rnd(0.35, 0.55), 0x4f9a48, i % 2 ? 0xffa0c0 : 0);
      else boulder(K, u, S.floor, v, 0.6, 0.4, 0.5, 0xa8a498, { round: true, moss: 0.6 });
    }
    lips(S, 1.2, (u, v) => { const r = K.rnd(0.25, 0.5); boulder(K, u, Math.max(g(u, v), S.floor), v, r * 1.3, r * 0.6, r, 0xb0a898, { round: true, moss: 0.5 }); }, { skip: 1.6, out: -0.2 });
    lips(S, 2.4, (u, v) => reeds(K, u + K.rnd(-0.6, 0.6), S.floor, v, 8, 1.7), { skip: 2.8, out: -0.7 });
    banks(C, 0xb4ac9c);
    corners(C, { lamp: true, h: 1.3 });
  },
  lily(C) {
    const { K, S, g } = C;
    C.add(water(S, 0x78d8c8, 0x3a90b8, 0.35));
    for (const p of S.perches) {
      // a giant lily pad on a hidden root
      K.mat(0x3f7a40); K.cyl(p.u, S.floor - 1, p.v, 0.3, 0.5, S.stone - S.floor + 0.95, 8);
      K.mat(0x3f8a48, 'plain', FX.gloss); K.lathe(p.u, S.stone - 0.12, p.v, [[0.6, 0], [1.15, 0.04], [1.3, 0.2], [1.22, 0.22], [1.15, 0.12], [0, 0.12]], seg(18, 10));
      K.mat(0x8ac860, 'plain'); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; K.beam([p.u, S.stone + 0.01, p.v], [p.u + Math.cos(a) * 1.1, S.stone + 0.01, p.v + Math.sin(a) * 1.1], 0.04, 0.015, { b: 0 }); }
      lotus(K, p.u + Math.sign(p.u) * 1.0, S.stone + 0.05, p.v, 0.4, 0xff90b8);
    }
    for (let i = 0; i < count(16, 6); i++) {
      const u = (i % 2 ? 1 : -1) * K.rnd(2.6, S.pl + S.tail * 0.5), v = K.rnd(-0.7, 0.7) * halfAt(S, u, 1);
      pad(K, u, S.floor + 0.04, v, K.rnd(0.3, 0.6), 0x5aa850, i % 3 ? 0 : K.pick([0xffffff, 0xffb0d0, 0xc8b0ff]));
    }
    lips(S, 1.0, (u, v) => { const r = K.rnd(0.25, 0.5); boulder(K, u, Math.max(g(u, v), S.floor), v, r * 1.3, r * 0.6, r, 0xc8c0b0, { round: true, moss: 0.4 }); }, { skip: 1.6, out: -0.2 });
    lips(S, 2.6, (u, v) => { for (let i = 0; i < 5; i++) { leaf(K, u, S.floor, v, i * 1.3, 1.1, 0.14, 1.7, 0.4, 0x5a9a48); flower(K, u + K.rnd(-0.3, 0.3), S.floor + K.rnd(0.8, 1.1), v + K.rnd(-0.3, 0.3), 0.14, K.pick([0x8a7aff, 0xffd84a, 0xb48cff])); } }, { skip: 2.5, out: -0.8 });
    banks(C, 0xd0c8b8);
    corners(C, { wood: 0xf4f0e6, flag: 0xff8ab0, h: 1.2 });
  },
  lantern(C) {
    const { K, S } = C;
    for (const p of S.perches) {
      slab(K, p.u, S.stone, p.v, 1.0, 0x9a94a8, { moss: 0.8, mossCol: 0x6a8a78 });
      K.mat(0xb8a0ff, 'plain', CFX.pulse); K.phase = p.i * 0.2; K.push(p.u, S.stone + 0.03, p.v, 0, HP); K.torus(0, 0, 0, 0.55, 0.025, seg(20, 10), 4); K.pop();
      // a small stone lantern on its own rock beside the way
      const x = p.u - Math.sign(p.u) * 2.0, z = p.v + 0.6, y = S.floor + 0.25;
      boulder(K, x, y - 0.2, z, 0.5, 0.4, 0.5, 0x8a8498, { round: true });
      K.mat(0xa8a2b4, 'stone'); K.cyl(x, y, z, 0.22, 0.14, 0.5, 6); K.cyl(x, y + 0.5, z, 0.3, 0.3, 0.08, 6);
      K.mat(p.i % 2 ? 0xffb868 : 0xd0b0ff, 'plain', CFX.lamp); K.cyl(x, y + 0.58, z, 0.17, 0.17, 0.3, 6);
      K.mat(0x8a8498, 'stone'); K.lathe(x, y + 0.88, z, [[0.2, 0], [0.45, 0.02], [0.2, 0.2], [0.06, 0.3], [0, 0.42]], 6);
    }
    banks(C, 0x9a94a8);
    corners(C, { wood: 0x5a4a58, lamp: true, h: 1.4 });
  },
  posts(C) {
    const { K, S, g } = C;
    C.add(water(S, 0x70e0d0, 0x2890b8, 0.5));
    for (const p of S.perches) {
      // a cluster of weathered pilings
      for (const [dx, dz, r, dy] of [[0, 0, 0.62, 0], [0.75, 0.3, 0.3, -0.15], [-0.7, -0.35, 0.28, 0.1]]) {
        const x = p.u + dx, z = p.v + dz, y = S.stone + dy;
        K.mat(K.vary(0x9a8470, 0.1), 'wood'); K.cyl(x, y - 2.5, z, r * 1.05, r, 2.5, seg(12, 7), { k0: 0.5, top: false });
        K.mat(0xd8c0a0, 'endgrain'); K.lathe(x, y - 0.01, z, [[r, 0], [r * 0.95, 0.02], [0, 0.02]], seg(12, 7));
        K.mat(PAL.rope, 'rope'); K.cyl(x, y - 0.3, z, r + 0.03, r + 0.03, 0.14, seg(12, 7), { b: 0 });
      }
      K.mat([0xf5892e, 0x1f9aa0][p.i % 2], 'plain', CFX.enamel); K.cyl(p.u, S.stone - 0.12, p.v, 0.635, 0.635, 0.08, seg(12, 7), { b: 0, top: false });
    }
    lips(S, 1.6, (u, v) => { const r = K.rnd(0.3, 0.6); boulder(K, u, Math.max(g(u, v), S.floor), v, r * 1.2, r * 0.7, r, 0xb0a898, { round: true }); }, { skip: 1.8, out: -0.2 });
    for (let i = 0; i < 6; i++) { const u = (i % 2 ? 1 : -1) * K.rnd(3, S.pl + 3), v = K.rnd(-1.5, 1.5), h = K.rnd(0.5, 1.4); K.mat(0x8a7664, 'wood'); K.rod([u, S.floor - 1, v], [u + K.rnd(-0.2, 0.2), S.floor + h, v], 0.18, 0.15, 7); }
    for (const sd of [-1, 1]) { K.mat(sd > 0 ? 0xe8503a : 0xf8c63a, 'plain', CFX.enamel); K.ball(sd * 4, S.floor + 0.1, 1.2 * sd, 0.3, 0.3, 0.3, 10, 6); K.mat(0xffffff, 'plain', CFX.enamel); K.cyl(sd * 4, S.floor + 0.05, 1.2 * sd, 0.31, 0.31, 0.1, 10, { b: 0 }); }
    banks(C, 0xc8b8a0);
    corners(C, { wood: 0xf4f0e6, flag: 0x1f9aa0 });
  },

  // ---------- hurdles ----------
  fence(C) {
    const { K, S, g } = C, w = S.w;
    // a low white stile to hop, taller rails either side
    for (const x of [-w, 0, w]) { const y = g(x, 0); K.mat(0xfbf3e0, 'wood'); K.box(x, y + 0.3, 0, 0.18, 1.2, 0.18); K.mat(0xd8503a, 'plain', CFX.enamel); K.ball(x, y + 0.95, 0, 0.12, 0.1, 0.12); }
    for (const [a, b] of [[-w, 0], [0, w]]) for (const h of [0.35, 0.72]) { K.mat(h > 0.5 ? 0xe8604a : 0xfbf3e0, 'wood'); K.beam([a, g(a, 0) + h, 0], [b, g(b, 0) + h, 0], 0.08, 0.16); }
    for (const [a, b] of [[-w, 0], [0, w]]) { K.mat(0xfbf3e0, 'wood'); K.beam([a, g(a, 0) + 0.35, 0.02], [b, g(b, 0) + 0.72, 0.02], 0.06, 0.1); }
    flanks(S, (a, b, sd) => {
      const n = Math.max(1, Math.round((b - a) / 1.8));
      for (let i = 0; i <= n; i++) {
        const x = lerp(a, b, i / n), y = g(x, 0); K.mat(0xa8744a, 'wood'); K.box(x, y + 0.6, 0, 0.2, 1.8, 0.2);
        if (i) for (const h of [0.5, 0.95, 1.35]) { const px = lerp(a, b, (i - 1) / n); K.mat(K.vary(0xb8845a, 0.1), 'wood'); K.beam([px, g(px, 0) + h, 0], [x, y + h, 0], 0.08, 0.14); }
      }
      const x = sd * (w + 1.1); K.push(x, g(x, -0.9) - 0.05, -0.9, 0.3 * sd, 0, 0, 0.85); hayBale(K); K.pop();
      bush(K, x + sd * 0.3, g(x, 0.8) + 0.4, 0.8, 0.7, { flowers: FLOWERS[1] });
    }, 1.2);
  },
  crates(C) {
    const { K, S, g } = C;
    const n = Math.round((S.w * 2) / 0.85);
    for (let i = 0; i < n; i++) {
      const x = lerp(-S.w + 0.4, S.w - 0.4, i / (n - 1));
      K.push(x, g(x, 0) - 0.03, K.rnd(-0.08, 0.08), K.rnd(-0.15, 0.15)); crate(K, 0.78, K.pick([0xc08a55, 0xb07c4c, 0x5a8ab0])); K.pop();
    }
    K.mat(PAL.rope, 'rope'); K.tube([[-S.w, g(-S.w, 0) + 0.8, 0.1], [0, g(0, 0) + 0.82, -0.1], [S.w, g(S.w, 0) + 0.8, 0.1]], 0.04, 5);
    for (const sd of [-1, 1]) {
      const x0 = sd * (S.w + 0.6), x1 = sd * ((sd < 0 ? S.left : S.right) + 1);
      for (let x = x0, i = 0; Math.abs(x) <= Math.abs(x1) + 0.01; x += sd * 1.05, i++) {
        const y = g(x, 0) - 0.05;
        K.push(x, y, 0, K.rnd(-0.2, 0.2)); crate(K, 1.05, i % 2 ? 0xc08a55 : 0xa87848); K.pop();
        if (i % 2 === 0) { K.push(x, y + 1.05, 0, K.rnd(0, 1)); crate(K, 0.8, 0xd8a060); K.pop(); }
        else { K.push(x, y, 1.0); barrel(K, 1); K.pop(); }
      }
      // life ring on the stack
      K.push(x0, g(x0, 0) + 1.45, -0.45); K.mat(0xe8503a, 'plain', CFX.enamel); K.torus(0, 0, 0, 0.3, 0.09, 14, 6); K.pop();
    }
  },
  barrier(C) {
    const { K, S, g } = C;
    // striped roadworks barrier between cable drums
    const n = Math.max(2, Math.round(S.w));
    for (let i = 0; i < n; i++) {
      const a = lerp(-S.w, S.w, i / n) + 0.1, b = lerp(-S.w, S.w, (i + 1) / n) - 0.1, y = Math.max(g(a, 0), g(b, 0));
      for (const x of [a + 0.2, b - 0.2]) for (const s of [-1, 1]) { K.mat(0x3d4350, 'plain', FX.gloss); K.beam([x, y + 0.85, 0], [x, g(x, s * 0.35) - 0.1, s * 0.35], 0.07, 0.07); }
      const m = 6;
      for (let k = 0; k < m; k++) { K.mat(k % 2 ? 0x2a2c32 : 0xf6b81c, 'plain', CFX.enamel); K.box(lerp(a, b, (k + 0.5) / m), y + 0.72, 0, (b - a) / m, 0.28, 0.08, { b: 0 }); }
      K.mat(0xffa030, 'plain', CFX.pulse); K.phase = i * 0.3; K.ball((a + b) / 2, y + 0.98, 0, 0.1, 0.1, 0.1);
    }
    for (const sd of [-1, 1]) {
      const end = (sd < 0 ? S.left : S.right) + 1.2;
      for (let q = S.w + 1.0, i = 0; q < end + 0.5; q += 1.9, i++) {
        const x = sd * q, r = i % 2 ? 0.8 : 1.0, y = g(x, 0) + r - 0.05;
        K.push(x, y, 0, 0.2 * sd, HP);
        K.mat(0xb88a58, 'planks'); for (const e of [-0.5, 0.42]) K.cyl(0, e, 0, r, r, 0.08, seg(16, 10), { bottom: true });
        K.mat(i % 2 ? 0xd8603a : 0x30343c, 'rope'); K.cyl(0, -0.42, 0, r * 0.7, r * 0.7, 0.84, seg(14, 8));
        K.mat(0x3d4350); K.cyl(0, -0.53, 0, 0.15, 0.15, 1.06, 8, { bottom: true });
        K.pop();
      }
    }
  },
  pine(C) {
    const { K, S } = C, x0 = -S.left - 0.3, x1 = S.right + 0.8, y0 = C.g(0, 0), g = (x, z) => Math.min(C.g(x, z), y0 + 0.5) - 0.1;
    const pts = log(K, x0, x1, 0, 0, 0.48, 0x7a5440, { g, moss: 0.8 });
    // root plate at one end, boughs at the other
    const r = pts[0];
    K.mat(0x6a4a34, 'soil'); K.ball(r[0] - 0.2, r[1] + 0.5, 0, 0.45, 1.2, 1.2, 10, 7, { wob: 0.2 });
    K.mat(0x6a4a38, 'wood'); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; limb(K, [[r[0], r[1] + 0.6, 0], [r[0] - 0.5, r[1] + 0.6 + Math.sin(a) * 1.3, Math.cos(a) * 1.3], [r[0] - 0.8, r[1] + 0.6 + Math.sin(a) * 1.6, Math.cos(a) * 1.6]], 0.16, 0.03); }
    for (let i = 0; i < 8; i++) {
      const x = lerp(S.w + 0.6, x1, i / 7), y = g(x, 0) + 0.45, s = i % 2 ? 1 : -1;
      K.mat(0x6a4a38, 'wood'); limb(K, [[x, y, 0], [x + 0.6, y + 0.8, s * 0.7], [x + 1.1, y + 1.3, s * 1.2]], 0.1, 0.03);
      bush(K, x + 1.0, y + 1.2, s * 1.1, 0.75, { n: 3, col: 0x3f7a48, sy: 0.7 });
    }
    for (let x = -S.w - 1; x > x0 + 1; x -= 1.6) boulder(K, x, g(x, 0.9) + 0.3, (Math.round(x) % 2 ? 1 : -1) * 0.9, 0.8, 0.7, 0.7, 0xc09070);
    for (let i = 0; i < 5; i++) { const x = K.rnd(-S.w, S.w), y = g(x, 0) + 0.5; K.mat(0xe8a050); K.ball(x, y, -0.47, 0.16, 0.05, 0.12, 7, 4); }
    for (const sd of [-1, 1]) { K.mat(0xd8503a, 'cloth'); K.push(sd * S.w, g(sd * S.w, 0) + 0.41, 0, HP); K.torus(0, 0, 0, 0.47, 0.05, 12, 4); K.pop(); }
  },
  hedge(C) {
    const { K, S, g } = C;
    for (let x = -S.w + 0.3; x <= S.w - 0.2; x += 0.6) bush(K, x, g(x, 0) + 0.42, 0, 0.55, { n: 3, col: 0x4a9a48, flowers: [...FLOWERS[0], 0xff8ac0], nf: 6, fs: 0.12 });
    K.mat(0xe8e0d0, 'stone'); for (const s of [-1, 1]) K.beam([-S.w, g(-S.w, 0) + 0.08, s * 0.55], [S.w, g(S.w, 0) + 0.08, s * 0.55], 0.16, 0.3);
    for (const sd of [-1, 1]) {
      const x = sd * (S.w + 0.35), y = g(x, 0);
      K.mat(0xe8e0d0, 'stone'); K.box(x, y + 0.5, 0, 0.6, 1.6, 0.6, { b: 0.05 }); K.box(x, y + 1.35, 0, 0.75, 0.14, 0.75);
      K.lathe(x, y + 1.42, 0, [[0.12, 0], [0.1, 0.15], [0.35, 0.4], [0.38, 0.5], [0, 0.5]], 10);
      bush(K, x, y + 2.1, 0, 0.38, { n: 3, flowers: FLOWERS[2], nf: 8 });
      const end = (sd < 0 ? S.left : S.right) + 1.5;
      for (let q = S.w + 1.2; q < end; q += 0.9) bush(K, sd * q, g(sd * q, 0) + 0.9, 0, 0.95, { n: 3, sy: 1.2, col: 0x3f8a48, flowers: FLOWERS[2], nf: 5, fs: 0.12 });
    }
  },
};
const DEFAULT = { gap: 'canyon', stones: 'river', hurdle: 'fence' };

/** Flat stones set into both banks. */
function banks({ K, S, g }, col) {
  for (const sg of [-1, 1]) {
    for (const [u, d, r] of [[0, 1.1, 0.85], [0.45, 2.5, 0.5]]) {
      const v = sg * (S.hd + d), y = Math.max(g(u, v), S.over ? S.stone - 0.1 : -1e9);
      slab(K, u, y + 0.07, v, r, col, { depth: 1.2 });
    }
  }
}

export function dress(A, sites, ctx) {
  if (G.noRender) return;
  const H = ctx ? ctx.F.height : A.ground, root = new THREE.Group(); root.name = 'jumps';
  const items = [];
  const finish = (K, x, z, extra) => {
    const grp = new THREE.Group();
    if (K.n) { const m = solid(K.geometry()); m.matrixAutoUpdate = false; grp.add(m); }
    K.release();
    for (const e of extra) grp.add(e);
    root.add(grp); items.push({ grp, x, z });
  };
  sites.forEach((S, i) => {
    const K = new Kit(101 + i * 17), extra = [];
    K.push(S.x, 0, S.z, S.yaw);
    const look = LOOKS[S.look] || LOOKS[DEFAULT[S.kind]];
    look({ K, S, g: (u, v) => H(S.wx(u, v), S.wz(u, v)), add: (o) => extra.push(o),
      green: (u, v) => !ctx || ctx.F.mask('path', S.wx(u, v), S.wz(u, v)) < 0.4 });
    K.pop();
    finish(K, S.x, S.z, extra);
  });
  A.scene.add(root);
  A.updaters.push((dt, t, cam) => { if (cam) for (const it of items) it.grp.visible = Math.hypot(cam.position.x - it.x, cam.position.z - it.z) < 150; });
}
