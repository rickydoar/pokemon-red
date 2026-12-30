import * as THREE from 'three';
import { toon } from '../../../../../hd/shared.js';
import { road, GATES, HANGOUTS } from '../../layout/cycling.js';
import { COL, BUNTING, CFX, HP, LOW, c, paint, gloss, lampOn, curve, chevron, circlePts, clamp, smooth, lerp } from './kit.js';

// The paved descent: asphalt with painted markings, kerbs, guard rails, lamps and signs.

export const LIFT = 0.05;
const glc = (hex) => { const k = new THREE.Color(hex); return `vec3(${k.r.toFixed(3)},${k.g.toFixed(3)},${k.b.toFixed(3)})`; };

// Stretches of centre line, chevrons and the like are laid out in metres along the road.
const ROAD_FRAG = /* glsl */`
float rLine(float d, float w, float px){ return 1. - smoothstep(w - px, w + px, abs(d)); }
float rBand(float v, float a, float b, float px){ return smoothstep(a - px, a + px, v) * (1. - smoothstep(b - px, b + px, v)); }
// bicycle pictogram in a 2 x 1.4 box
float rBike(vec2 p, float px){
  float w1 = rLine(length(p - vec2(-.55, -.25)) - .36, .06, px), w2 = rLine(length(p - vec2(.55, -.25)) - .36, .06, px);
  #define SG(a, b) rLine(length((p - a) - (b - a) * clamp(dot(p - a, b - a) / dot(b - a, b - a), 0., 1.)), .055, px)
  vec2 A = vec2(-.55, -.25), P = vec2(-.05, -.28), S = vec2(-.22, .3), H = vec2(.36, .3), F = vec2(.55, -.25);
  float f = max(max(SG(A, P), SG(A, S)), max(max(SG(P, S), SG(S, H)), max(SG(P, H), SG(H, F))));
  f = max(f, SG(vec2(-.36, .42), vec2(-.1, .42))); f = max(f, SG(H, vec2(.3, .5))); f = max(f, SG(vec2(.3, .5), vec2(.5, .5)));
  return max(max(w1, w2), f);
}
`;
const ROAD_BODY = /* glsl */`{
  float u = vR.x, s = vR.y, au = abs(u), hw = vR.z, bend = vR.w;
  float px = max(fwidth(u), fwidth(s) * .5) * .75 + .004;
  vec2 q = vec2(u, s);
  float n1 = texture2D(uNoise, q * vec2(.09, .05)).r, n2 = texture2D(uNoise, q * .6).a, n3 = texture2D(uNoise, q * 2.3).g;
  float near = 1. - smoothstep(.02, .12, px);
  vec3 col = mix(${glc(0x5d6474)}, ${glc(0x6e7484)}, smoothstep(.3, .7, n1));
  col *= 1. + (n2 - .5) * .10 + (n3 - .5) * .16 * near;
  // worn wheel tracks down each lane
  float lane = hw * .47;
  float track = rLine(abs(au - lane) - .55, .28, .25);
  col *= 1. - track * .07;
  // painted shoulder in coastal teal
  float edge = hw - .95;
  float shoulder = smoothstep(edge - px, edge + px, au);
  col = mix(col, mix(${glc(0x2f8f9a)}, ${glc(0x3aa3a8)}, n1) * (1. + (n3 - .5) * .1 * near), shoulder * .92);
  // dusty rim
  col = mix(col, ${glc(0xa89880)}, smoothstep(hw - .35, hw, au + (n2 - .5) * .3) * .35);

  float inside = rBand(s, uG.x + 1.5, uG.y - 1.5, .05);
  float wear = .82 + .18 * smoothstep(.3, .6, n2 + (n1 - .5) * .5);
  vec3 white = ${glc(0xf6f2e6)}, yellow = ${glc(0xf8c030)};

  // edge lines, dashed across junctions
  float gap = u < 0. ? vG.x : vG.y;
  float dashE = mix(1., step(.45, fract(s / 2.)), step(.5, gap));
  float m = rLine(au - edge, .11, px) * dashE * inside;
  // centre line: double yellow on bends, dashed elsewhere
  float dbl = step(.5, abs(bend));
  float dash = rBand(fract(s / 7.), .1, .6, px / 7.);
  float cl = mix(rLine(u, .1, px) * dash, rLine(au - .17, .08, px), dbl) * inside;

  // chevrons pointing downhill in the right-hand lane
  float grp = mod(s - 22., 44.);
  float cs = mod(grp, 3.2);
  float cu = u - lane;
  float chev = rLine(cs - 2.2 + abs(cu) * .85, .26, px) * step(abs(cu), 1.25) * step(grp, 9.6) * inside;
  // bicycle pictograms and arrows
  float g2 = mod(s - 44., 44.);
  vec2 bp = vec2(cu, (g2 - 3.) * .5) * .8;
  float bike = g2 < 6. ? rBike(bp, px * .8) : 0.;
  vec2 bq = vec2(-cu, (3. - g2) * .5) * .8;
  bike = max(bike, g2 < 6. ? rBike(bq, px * .8) : 0.) * inside;
  float ar = g2 - 8.;
  float arrow = (rLine(cu, .13, px) * rBand(ar, 0., 2.2, px) + step(abs(cu), (3.4 - ar) * .5) * step(2.1, ar)) * inside;
  m = max(m, max(bike, clamp(arrow, 0., 1.)));

  // rumble bars before the lower gate
  float rb = s - (uG.y - 26.);
  float bars = rBand(mod(rb, 2.4), 0., .45, px) * step(0., rb) * step(rb, 14.) * rBand(u, .5, edge - .3, px);
  m = max(m, bars);

  col = mix(col, white, clamp(m, 0., 1.) * wear);
  col = mix(col, yellow, clamp(max(cl, chev), 0., 1.) * wear);

  // chequered bands under both gates
  float gd = min(abs(s - uG.x), abs(s - uG.y));
  if (gd < 1.2) {
    vec2 cq = floor(vec2(u, s) / .6);
    float ck = mod(cq.x + cq.y, 2.);
    col = mix(col, mix(${glc(0x30343e)}, white, ck), (1. - smoothstep(1.15, 1.2, gd)) * .95);
  }
  diffuseColor.rgb = col;
}`;

/** True where the verge opens onto a side path or a pull-out. */
export function opening(B, s, side, off = 7.4) {
  for (const h of HANGOUTS) if (h.side === side && Math.abs(s - h.s) < h.half) return true;
  const p = road.at(s, side * (off + 1.2));
  return B.edge(p.x, p.z) < 0.2;
}

export function buildAsphalt(B, W) {
  const s0 = -6, s1 = road.len + 4, step = LOW ? 2 : 1.25, n = Math.ceil((s1 - s0) / step);
  const cols = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
  const pos = [], nor = [], R = [], G = [], idx = [];
  // smooth the bend and junction flags
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const s = lerp(s0, s1, i / n), f = road.at(s);
    rows.push({ s, f, bend: Math.abs(f.turn) > 0.022 ? Math.sign(f.turn) : 0, gl: opening(B, s, -1) ? 1 : 0, gr: opening(B, s, 1) ? 1 : 0 });
  }
  const widen = (k, r) => rows.map((_, i) => { let v = 0; for (let j = -r; j <= r; j++) { const q = rows[clamp(i + j, 0, n)][k]; if (q) v = q; } return v; });
  const wr = Math.round(4 / step), bend = widen('bend', wr), gl = widen('gl', 1), gr = widen('gr', 1);
  rows.forEach(({ s, f }, i) => {
    // round off both ends
    const capA = clamp((s - s0) / 5, 0, 1), capB = clamp((s1 - s) / 5, 0, 1), cap = Math.min(capA, capB);
    const hw = W * Math.max(0.35, Math.sqrt(1 - (1 - cap) ** 2 * 0.9));
    const a = road.at(s - 1), b = road.at(s + 1), g = (b.y - a.y) / 2, nl = Math.hypot(g, 1);
    for (const k of cols) {
      const u = k * hw, x = f.x - f.tz * u, z = f.z + f.tx * u;
      pos.push(x, B.h(x, z) + LIFT + (1 - k * k) * 0.02 - (cap < 0.3 ? (0.3 - cap) * 0.2 : 0), z);
      nor.push((-f.tx * g) / nl, 1 / nl, (-f.tz * g) / nl);
      R.push(u, s, hw, bend[i]); G.push(gl[i], gr[i]);
    }
    if (i) for (let j = 0; j < cols.length - 1; j++) { const p = (i - 1) * cols.length + j, q = p + cols.length; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  });
  // fix winding so faces point up
  const P = (i) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  if (P(idx[1]).sub(P(idx[0])).cross(P(idx[2]).sub(P(idx[0]))).y < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('aRoad', new THREE.Float32BufferAttribute(R, 4));
  geo.setAttribute('aGap', new THREE.Float32BufferAttribute(G, 2));
  geo.setIndex(idx); geo.computeBoundingSphere(); geo.computeBoundingBox();
  const mat = toon({
    key: 'cycling-asphalt', ramp: 0, soft: 0.3, shade: 0xf4f0ff,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    uniforms: { uG: { value: new THREE.Vector2(GATES[0], GATES[1]) } },
    vhead: 'attribute vec4 aRoad; attribute vec2 aGap; varying vec4 vR; varying vec2 vG;',
    vert: 'vR = aRoad; vG = aGap;',
    fhead: 'uniform vec2 uG; varying vec4 vR; varying vec2 vG;' + ROAD_FRAG,
    frag: ROAD_BODY,
  });
  const m = new THREE.Mesh(geo, mat); m.name = 'cycling-asphalt'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.noReflect = true;
  B.root.add(m);
  for (let s = s0; s <= s1; s += 3) { const f = road.at(s); B.mow(f.x, f.z, W + 0.2, 2, f.yaw); B.take(f.x, f.z, W + 0.5); }
  return { bend: (s) => bend[clamp(Math.round(((s - s0) / (s1 - s0)) * n), 0, n)] };
}

// ---------------------------------------------------------------- furniture

/** Runs of [s0, s1] along one side where the verge is closed. */
function runs(B, side, a, b, min = 5) {
  const out = []; let st = null;
  for (let s = a; s <= b + 1; s += 1) {
    const ok = s <= b && !opening(B, s, side);
    if (ok && st === null) st = s;
    if (!ok && st !== null) { if (s - 1 - st >= min) out.push([st, s - 1]); st = null; }
  }
  return out;
}

function rail(K, B, side, s0, s1, off) {
  const n = Math.max(2, Math.round((s1 - s0) / 2.5)), pts = [];
  for (let i = 0; i <= n; i++) {
    const s = lerp(s0, s1, i / n), end = Math.min(s - s0, s1 - s), flare = (1 - smooth(0, 3, end)) * 0.7;
    const f = road.at(s, side * (off + flare));
    pts.push([f.x, B.h(f.x, f.z) + 0.72 - flare * 0.3, f.z, f]);
  }
  // W-beam
  paint(K, 0xe8edf2);
  const prof = [[-0.05, -0.2], [0.06, -0.12], [0.0, 0], [0.06, 0.12], [-0.05, 0.2], [-0.1, 0.16], [-0.1, -0.16]].map(([a, b]) => [a * -side, b]);
  K.sweep(pts.map((p) => [p[0], p[1], p[2]]), prof, { smooth: 0.3 });
  for (let i = 0; i <= n; i++) {
    const [x, y, z, f] = pts[i], o = 0.16 * side, px = x - f.tz * o, pz = z + f.tx * o;
    paint(K, COL.navy); K.rbox(px, y - 0.45, pz, 0.14, 1.3, 0.16, 0, f.yaw, 0, { b: 0 });
    if (i % 2 === 0) { K.mat(COL.orange, 'plain', CFX.lamp); K.rbox(x + f.tz * 0.08 * side, y, z - f.tx * 0.08 * side, 0.04, 0.1, 0.16, 0, f.yaw, 0, { b: 0 }); }
    B.take(x, z, 1.2);
  }
}

/** Low stone parapet on the inland side. */
function parapet(K, B, side, s0, s1, off) {
  const n = Math.max(2, Math.round((s1 - s0) / 2.5)), pts = [];
  for (let i = 0; i <= n; i++) { const f = road.at(lerp(s0, s1, i / n), side * off); pts.push([f.x, B.h(f.x, f.z), f.z]); B.take(f.x, f.z, 1.2); }
  K.mat(0xb8ab98, 'masonry'); K.sweep(pts, [[-0.3, -0.6, 0.7], [0.3, -0.6, 0.7], [0.25, 0.6], [-0.25, 0.6]]);
  K.mat(0xd8ccb6, 'stone'); K.sweep(pts, [[-0.36, 0.58], [0.36, 0.58], [0.36, 0.72, 1.05], [0.3, 0.78, 1.1], [-0.3, 0.78, 1.1], [-0.36, 0.72, 1.05]]);
}

/** Red and white kerbs through the bends. */
function kerb(K, B, side, s0, s1, W) {
  const n = Math.round((s1 - s0) / 1.5);
  for (let i = 0; i < n; i++) {
    const a = lerp(s0, s1, i / n), b = lerp(s0, s1, (i + 1) / n);
    const P = (s, o, y) => { const f = road.at(s, side * (W + o)); return [f.x, B.h(f.x, f.z) + y, f.z]; };
    K.mat(i % 2 ? COL.white : COL.red);
    const f = road.at(a), inx = f.tz * side, inz = -f.tx * side;
    K.face([P(a, -0.25, 0.06), P(b, -0.25, 0.06), P(b, 0.15, 0.16), P(a, 0.15, 0.16)], [inx * 0.3, 1, inz * 0.3]);
    K.face([P(a, 0.15, 0.16), P(b, 0.15, 0.16), P(b, 0.4, 0.16), P(a, 0.4, 0.16)], [0, 1, 0]);
    K.face([P(a, 0.4, 0.16), P(b, 0.4, 0.16), P(b, 0.45, -0.2), P(a, 0.45, -0.2)], [-inx, 0, -inz], 0.8);
  }
}

/** Street lamp whose arm reaches along +Z over the road. */
export function streetLamp(C, { h = 5.6, banner = null, reach = 1.8 } = {}) {
  const { K } = C;
  K.mat(COL.stone, 'stone'); K.cyl(0, -0.6, 0, 0.3, 0.26, 0.9, 8);
  paint(K, COL.navy);
  K.lathe(0, 0.3, 0, [[0.17, 0], [0.15, 0.5], [0.1, 0.7], [0.07, h - 0.8]], 8);
  K.tube(curve([[0, h - 0.6, 0], [0, h, 0.15], [0, h + 0.3, 0.8], [0, h + 0.3, reach]], 6), 0.065, 6);
  paint(K, COL.yellow); K.cyl(0, 1.0, 0, 0.115, 0.11, 0.25, 8, { b: 0 });
  paint(K, COL.teal); K.ball(0, h + 0.32, reach + 0.2, 0.26, 0.14, 0.5, 10, 6);
  lampOn(K, 0xffe0a0); K.ball(0, h + 0.22, reach + 0.22, 0.19, 0.08, 0.38, 8, 4);
  if (banner) {
    // hung beside the pole, facing along the road
    K.push(0, 0, 0, -HP);
    gloss(K, COL.navy); K.rod([0, h - 1.2, 0], [1.25, h - 1.2, 0], 0.03, 0.03, 4); K.rod([0, h - 3.1, 0], [1.2, h - 3.1, 0], 0.025, 0.025, 4);
    c.banner(C, 0.68, h - 1.22, 0, 0.95, 1.8, banner[0], { trim: banner[1], mark: circlePts(1, 10), markCol: banner[1], amp: 0.05, tail: 0.2, rod: COL.navy });
    K.pop();
  }
}

/** Chevron board on the outside of a bend; dir +1 points along local +X. */
function chevronBoard(K, dir) {
  gloss(K, COL.steel); for (const s of [-0.5, 0.5]) K.cyl(s, -0.5, -0.08, 0.05, 0.05, 2.4, 6);
  paint(K, COL.yellow); K.box(0, 1.75, 0, 1.7, 1.1, 0.08, { b: 0.03 });
  K.mat(0x24262e);
  for (const x of [-0.38, 0.38]) K.extrude(chevron(0.62, 0.86, 0.3).map(([a, b]) => [x + a * dir, 1.75 + b]), 0.04, 0.06, { b: 0, back: false });
  // riders climbing back see the same warning
  K.push(0, 0, -0.1, Math.PI);
  paint(K, COL.yellow); K.box(0, 1.75, 0, 1.7, 1.1, 0.08, { b: 0.03 }); K.mat(0x24262e);
  for (const x of [-0.38, 0.38]) K.extrude(chevron(0.62, 0.86, 0.3).map(([a, b]) => [x + a * dir, 1.75 + b]), 0.04, 0.06, { b: 0, back: false });
  K.pop();
}

/** Kilometre marker. */
function marker(C, km) {
  const { K } = C;
  paint(K, COL.white); K.extrude([[-0.32, -0.4], [0.32, -0.4], [0.32, 1.0], [0.2, 1.2], [-0.2, 1.2], [-0.32, 1.0]], -0.14, 0.14, { b: 0.04 });
  paint(K, COL.red); K.extrude([[-0.34, 0.95], [0.34, 0.95], [0.34, 1.02], [0.21, 1.23], [-0.21, 1.23], [-0.34, 1.02]], -0.16, 0.16, { b: 0.03 });
  const o = { id: 'km' + km, bg: '#fbf6ec', art: (g, w, h, font) => {
    g.fillStyle = '#fbf6ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#27406e'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = font('round', h * 0.62); g.fillText(String(km), w / 2, h * 0.4); g.font = font('sans', h * 0.24); g.fillText('KM', w / 2, h * 0.84);
  } };
  for (const r of [0, Math.PI]) { K.push(0, 0, 0, r); C.text('km' + km, 0, 0.62, 0.15, 0.5, 0.56, o, 96); K.pop(); }
}

const slopeArt = (g, w, h, font) => {
  g.fillStyle = '#f8c63a'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#24262e'; g.lineWidth = w * 0.05; g.strokeRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88);
  g.fillStyle = '#24262e'; g.beginPath(); g.moveTo(w * 0.15, h * 0.4); g.lineTo(w * 0.85, h * 0.8); g.lineTo(w * 0.15, h * 0.8); g.fill();
  g.fillStyle = '#f8c63a'; g.font = font('round', h * 0.17); g.textAlign = 'left'; g.fillText('15%', w * 0.19, h * 0.76);
  g.strokeStyle = '#d83a2a'; g.lineWidth = w * 0.06; g.beginPath(); g.moveTo(w * 0.3, h * 0.24); g.lineTo(w * 0.72, h * 0.5); g.stroke();
  g.fillStyle = '#d83a2a'; g.beginPath(); g.moveTo(w * 0.82, h * 0.56); g.lineTo(w * 0.62, h * 0.55); g.lineTo(w * 0.72, h * 0.38); g.fill();
};
const turnArt = (dir) => (g, w, h) => {
  g.fillStyle = '#f8c63a'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#24262e'; g.lineWidth = w * 0.05; g.strokeRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88);
  g.save(); g.translate(w / 2, h / 2); g.scale(dir, 1); g.lineWidth = w * 0.11; g.lineCap = 'butt';
  g.beginPath(); g.moveTo(-w * 0.12, h * 0.32); g.lineTo(-w * 0.12, 0); g.quadraticCurveTo(-w * 0.12, -h * 0.16, w * 0.06, -h * 0.16); g.stroke();
  g.fillStyle = '#24262e'; g.beginPath(); g.moveTo(w * 0.3, -h * 0.16); g.lineTo(w * 0.04, -h * 0.33); g.lineTo(w * 0.04, h * 0.01); g.fill(); g.restore();
};
export const bikeArt = (g, w, h) => {
  g.fillStyle = '#2f78c8'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#fff'; g.lineWidth = w * 0.04; g.strokeRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88);
  g.lineWidth = w * 0.055; g.lineJoin = 'round'; g.lineCap = 'round';
  const P = (x, y) => [w * x, h * y];
  for (const x of [0.3, 0.7]) { g.beginPath(); g.arc(w * x, h * 0.6, w * 0.14, 0, 7); g.stroke(); }
  g.beginPath(); for (const [x, y] of [[0.3, 0.6], [0.48, 0.6], [0.42, 0.4], [0.62, 0.4], [0.48, 0.6]]) g.lineTo(...P(x, y)); g.moveTo(...P(0.3, 0.6)); g.lineTo(...P(0.42, 0.4));
  g.moveTo(...P(0.7, 0.6)); g.lineTo(...P(0.6, 0.32)); g.lineTo(...P(0.68, 0.32)); g.moveTo(...P(0.37, 0.35)); g.lineTo(...P(0.46, 0.35)); g.stroke();
};

/** Finds a clear spot on the verge near s, spaced from other furniture, and claims it. */
function spot(B, s, side, off, span = 8, gap = 5, late = false) {
  const used = (B.verge ||= []);
  for (let k = 0; k <= span; k++) for (const d of k ? [k, -k] : [0]) {
    const q = s + d;
    if (q < GATES[0] + 6 || q > GATES[1] - 6 || opening(B, q, side) || opening(B, q - 2, side) || opening(B, q + 2, side)) continue;
    if (used.some((u) => u[1] === side && Math.abs(u[0] - q) < gap)) continue;
    const f = road.at(q, side * off);
    if (B.h(f.x, f.z) > f.y - 1.2 && (late || B.free(f.x, f.z, 0.5))) { used.push([q, side]); return f; }
  }
  return null;
}

export function buildRoadside(B, W, info) {
  const RAIL = 7.5, [g0, g1] = GATES;
  const cuts = [g0 + 4, 80, 155, g1 - 4];
  const SCHEMES = [[COL.red, COL.white], [COL.teal, COL.yellow], [COL.blue, COL.white], [COL.orange, COL.white]];
  const lamps = [], marks = [], signs = [], spans = [];
  for (const s of [34, 112, 140, 196]) { const L = spot(B, s, -1, 8.4, 3), R = L && spot(B, L.s, 1, 8.4, 0); if (R) spans.push([L, R]); }
  for (const [s, side, kind] of [[g0 + 16, 1, 'slope'], [42, -1, 'left'], [102, 1, 'right'], [166, -1, 'left'], [76, 1, 'bike']]) { const f = spot(B, s, side, 8.3); if (f) signs.push({ f, side, kind }); }
  for (let s = g0 + 22, i = 0; s < g1 - 8; s += 26, i++) { const side = i % 2 ? 1 : -1; const f = spot(B, s, side, 8.3) || spot(B, s, -side, 8.3); if (f) lamps.push({ f, side: road.near(f.x, f.z).off > 0 ? 1 : -1, i }); }
  for (let k = 1; k <= 5; k++) { const f = spot(B, g0 + k * 38 - 6, 1, 6.4, 12, 3); if (f) marks.push({ f, k }); }

  for (let ci = 0; ci < cuts.length - 1; ci++) {
    const a = cuts[ci], b = cuts[ci + 1], inC = (s) => s >= a && s < b;
    B.chunk((C, K) => {
      for (const [s0, s1] of runs(B, 1, a, b)) rail(K, B, 1, s0, s1, RAIL);
      for (const [s0, s1] of runs(B, -1, a, b)) {
        // inland: guard rail on bends, stone parapet elsewhere
        if (info.bend((s0 + s1) / 2) || ci === 1) rail(K, B, -1, s0, s1, RAIL); else parapet(K, B, -1, s0, s1, RAIL + 0.2);
      }
      // kerbs and chevrons through bends
      let st = null;
      for (let s = a; s <= b; s += 1) {
        const t = s < b ? info.bend(s) : 0;
        if (t && st === null) st = s;
        if (!t && st !== null) {
          const dir = info.bend(st + 1), outer = dir > 0 ? 1 : -1;
          if (s - st > 8) {
            for (const side of [-1, 1]) for (const [k0, k1] of runs(B, side, st, s, 4)) kerb(K, B, side, k0, k1, W);
            for (let q = st + 6; q < s - 2; q += 11) {
              const f = spot(B, q, outer, 8.4, 2, 4, true); if (!f) continue;
              // face oncoming riders, angled toward the road
              const yaw = f.yaw + Math.PI - outer * 0.55;
              C.put(f.x, f.z, yaw, (P) => chevronBoard(P.K, dir > 0 ? -1 : 1));
            }
          }
          st = null;
        }
      }
      for (const { f, side, i } of lamps) if (inC(f.s)) {
        const yaw = f.yaw + (side > 0 ? HP : -HP);
        C.put(f.x, f.z, yaw, (P) => streetLamp(P, { banner: SCHEMES[i % 4] }));
        B.take(f.x, f.z, 1.5);
      }
      for (const { f, k } of marks) if (inC(f.s)) C.put(f.x, f.z, f.yaw + Math.PI - 0.5, (P) => { marker(P, k); P.circ(0, 0, 0.3); });
      for (const { f, side, kind } of signs) if (inC(f.s)) {
        const art = kind === 'slope' ? slopeArt : kind === 'bike' ? bikeArt : turnArt(kind === 'left' ? -1 : 1);
        C.put(f.x, f.z, f.yaw + Math.PI - side * 0.3, (P) => {
          gloss(P.K, COL.steel); P.K.cyl(0, -0.5, -0.1, 0.06, 0.06, 3.4, 6);
          c.sign(P, kind, 0, 2.7, -0.06, 1.3, 1.3, { id: 'rs-' + kind, art, bg: kind === 'bike' ? '#2f78c8' : '#f8c63a', frame: kind === 'bike' ? COL.white : 0x24262e, f: 0.06, d: 0.06, px: 160 });
          if (kind === 'slope') c.sign(P, 'STEEP HILL', 0, 1.7, -0.06, 1.6, 0.42, { bg: '#f8c63a', fg: '#24262e', shadow: null, frame: 0x24262e, f: 0.05, d: 0.06, px: 64 });
        });
      }
    });
  }

  // bunting strung across the road in a few places
  B.chunk((C, K) => {
    for (const [L, R] of spans) {
      const top = [];
      for (const f of [L, R]) {
        const y = B.h(f.x, f.z);
        for (let i = 0; i < 6; i++) { paint(K, i % 2 ? COL.red : COL.white); K.cyl(f.x, y - 0.3 + i * 1.25, f.z, 0.11, 0.11, 1.25, 8, { b: 0, top: i === 5 }); }
        gloss(K, COL.yellow); K.ball(f.x, y + 7.3, f.z, 0.18, 0.18, 0.18, 8, 6);
        top.push([f.x, y + 7.0, f.z]);
      }
      bunting(C, top[0], top[1], 0.9, 22, 0.62);
    }
  });
}

/** Larger pennants than the civic set, for spans over the road. */
export function bunting(C, A, Bp, drop, n, w = 0.5, cols = BUNTING) {
  const { K, F2 } = C;
  const at = (t) => [lerp(A[0], Bp[0], t), lerp(A[1], Bp[1], t) - drop * 4 * t * (1 - t), lerp(A[2], Bp[2], t)];
  K.mat(0xf0e6d0, 'rope'); K.tube(Array.from({ length: 13 }, (_, i) => at(i / 12)), 0.02, 3);
  const ang = Math.atan2(-(Bp[2] - A[2]), Bp[0] - A[0]);
  c.sync(K, F2, (W) => {
    for (let i = 0; i < n; i++) {
      const p = at((i + 0.5) / n);
      W.push(p[0], p[1], p[2], ang); W.mat(cols[i % cols.length], 'cloth'); W.phase = W.R();
      c.clothGrid(W, 1, 2, (u, v) => [(u - 0.5) * w * (1 - v * 0.97), -v * w * 1.3, 0], (u, v) => v * 0.12, (u, v) => v);
      W.pop();
    }
  });
}
