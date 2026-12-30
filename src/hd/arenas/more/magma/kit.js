import * as THREE from 'three';
import { clamp, lerp, damp } from '../../../../core.js';
import { U, POST, QUALITY, toon } from '../../../shared.js';
import { curve, circlePts } from '../../../town/kit.js';
import { Kit, rgb, archPts, Q, seg, KIND, surf, addMesh, boulder, column, crag, cliff, rockTube, crystals, ngon, facets, archRing, archWall } from '../../rock/geo.js';

// Shared layout and geometry helpers for the Cinnabar and Viridian gym arenas.

export { Kit, rgb, curve, circlePts, archPts, Q, seg, surf, addMesh, boulder, column, crag, cliff, rockTube, crystals, facets, archRing, archWall };
export const K8 = { ...KIND, glass: 8, earth: 9 };
export const TAU = Math.PI * 2;
export const count = (n, min = 1) => Math.max(min, Math.round(n * QUALITY.k));

// Azimuth 0 is +Z; the landmark sits behind the foe as the idle camera sees it.
export const HERO = Math.PI + 0.28;
export const at = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
export const at3 = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
/** Push a frame at azimuth `a`, radius `r`, whose +Z faces the arena center. */
export function place(K, a, r, y = 0) { const [x, z] = at(a, r); K.push(x, y, z, a + Math.PI); return [x, z]; }
/** World position of a point in the frame that place() would push. */
export function local(a, r, x, y, z) { const s = Math.sin(a), c = Math.cos(a); return [s * (r - z) - c * x, y, c * (r - z) + s * x]; }
export const yawOf = (K) => Math.atan2(K.M.elements[8], K.M.elements[10]);
/** Revolve a profile [[r,y,k]] listed from the inner foot upward and outward. */
export function revolve(K, prof, a0 = 0, a1 = TAU, n = 64, crease = 0.7) { K.lathe(0, 0, 0, prof.slice().reverse(), n, { a0: Math.PI / 2 - a1, arc: a1 - a0, crease }); }

export function glow(K, col, k = 1) { surf(K, col, KIND.glow); K.k = k; return K; }
export function metal(K, col) { return surf(K, col, KIND.metal); }

/** Chamfered prism with n flat sides, standing on y. */
export function prism(K, x, y, z, r, h, { n = 6, top = 1, b = 0.08, rot = 0, k0 = 0.6, k1 = 1, tilt = 0, cap = true, lean = [0, 0] } = {}) {
  const P = ngon(n, rot), bb = Math.min(b, h * 0.3, r * 0.3), rt = r * top;
  const pt = (i, rr, yy, t) => { const [px, pz] = P[i % n]; return [x + px * rr + lean[0] * t, y + yy + px * tilt * t, z + pz * rr + lean[1] * t]; };
  for (let i = 0; i < n; i++) {
    const m = rot + ((i + 0.5) / n) * TAU, nx = Math.cos(m), nz = Math.sin(m), f = 0.9 + ((i * 0.618 + rot) % 1) * 0.16;
    const slope = (r - rt) / h;
    K.face([pt(i, r, 0, 0), pt(i + 1, r, 0, 0), pt(i + 1, rt, h - bb, 1), pt(i, rt, h - bb, 1)], [nx, slope, nz], [k0 * f, k0 * f, k1 * f, k1 * f]);
    if (bb > 0) {
      const s0 = K.sway; K.sway = 1;
      K.face([pt(i, rt, h - bb, 1), pt(i + 1, rt, h - bb, 1), pt(i + 1, rt - bb, h, 1), pt(i, rt - bb, h, 1)], [nx, 1.1, nz], k1 * 1.08);
      K.sway = s0;
    }
  }
  if (cap) K.face(P.map((_, i) => pt(i, rt - bb, h, 1)), [-tilt / rt, 1, 0], k1 * 1.1);
}

/** A cluster of hexagonal basalt columns. */
export function basalt(K, x, y, z, R, H, col, { cell = 0.8, lean = 0, dir = 0, kind = KIND.rock, detail = 0.5, sparse = 1 } = {}) {
  const step = cell * 1.78, n = Math.ceil(R / step) + 1, ca = Math.cos(dir), sa = Math.sin(dir);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const lx = (i + j * 0.5) * step, lz = j * step * 0.866, d = Math.hypot(lx, lz) / R;
    if (d > 1 || (d > 0.5 && K.R() > sparse)) continue;
    const h = H * (1 - d * d * 0.75) * K.rnd(0.72, 1.12);
    if (h < cell * 0.6) continue;
    surf(K, K.vary(col, 0.12, 0.05), kind, detail);
    const l = h * lean;
    prism(K, x + lx * ca - lz * sa, y, z + lx * sa + lz * ca, cell * K.rnd(0.95, 1.03), h, { rot: dir + Math.PI / 6, b: cell * 0.16, tilt: K.rnd(-0.25, 0.25) * cell, lean: [ca * l, sa * l], k0: 0.7 });
  }
}

/** Tapered curved horn through points. */
export function horn(K, pts, r0, { n = 14, sides = 8, r1 = 0.03, pow = 0.9, k0 = 0.7, k1 = 1.1 } = {}) {
  K.tube(curve(pts, n), (t) => lerp(r0, r1, t ** pow), sides, { k: (t) => lerp(k0, k1, t) });
}

/** Faceted gem from a star-shaped outline in XY, facing +Z. */
function gem(K, pts, cx, cy, depth, z = 0, inner = 0.55) {
  const n = pts.length, I = pts.map(([x, y]) => [cx + (x - cx) * inner, cy + (y - cy) * inner]);
  let area = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const sg = area < 0 ? -1 : 1;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = pts[i], b = pts[j], c = I[j], d = I[i];
    let nx = (b[1] - a[1]) * sg, ny = -(b[0] - a[0]) * sg; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const k = 0.72 + 0.4 * (ny * 0.7 - nx * 0.6) + (i % 2) * 0.08;
    K.face([[a[0], a[1], z], [b[0], b[1], z], [c[0], c[1], z + depth], [d[0], d[1], z + depth]], [nx * 0.7, ny * 0.7, 0.7], k);
    K.face([[c[0], c[1], z + depth], [d[0], d[1], z + depth], [cx, cy, z + depth * 1.25]], [nx * 0.25, ny * 0.25, 1], 1.05 + 0.15 * (ny - nx));
  }
}

// ---------- badge outlines in a unit box, y up ----------
// Volcano Badge: a flame with a hooked side tongue.
const FLAME = [[0, -1], [0.4, -0.92], [0.66, -0.66], [0.78, -0.3], [0.8, 0.05], [0.74, 0.42], [0.6, 0.24], [0.5, 0.26], [0.48, 0.55], [0.3, 0.85], [0.02, 1.15], [0.06, 0.8], [-0.12, 0.52], [-0.3, 0.3], [-0.4, 0.36], [-0.5, 0.72], [-0.7, 0.36], [-0.8, -0.05], [-0.76, -0.42], [-0.6, -0.72], [-0.36, -0.93]];
// Earth Badge: a slender sprout crest with swept barbs over a short stem.
const LEAF = [[0, 1.15], [0.22, 0.8], [0.36, 0.42], [0.4, 0.12], [0.7, 0.42], [0.66, -0.02], [0.46, -0.4], [0.16, -0.62], [0.13, -1], [-0.13, -1], [-0.16, -0.62], [-0.46, -0.4], [-0.66, -0.02], [-0.7, 0.42], [-0.4, 0.12], [-0.36, 0.42], [-0.22, 0.8]];
const scaled = (P, s, cx = 0, cy = 0, oy = 0) => P.map(([x, y]) => [cx + (x - cx) * s, cy + (y - cy) * s + oy]);
function soften(P, it = 1) {
  for (let k = 0; k < it; k++) P = P.flatMap((a, i) => { const b = P[(i + 1) % P.length]; return [[lerp(a[0], b[0], 0.2), lerp(a[1], b[1], 0.2)], [lerp(a[0], b[0], 0.8), lerp(a[1], b[1], 0.8)]]; });
  return P;
}

/** The Volcano Badge in the XY plane, about 2r tall. */
export function flameBadge(K, x, y, z, r, { rim = 0xe8b04a, face = 0xe8401c, core = 0xffb040, lit = 1 } = {}) {
  K.push(x, y, z, 0, 0, 0, r);
  const O = soften(FLAME);
  metal(K, rim); K.extrude(scaled(O, 1.14, 0, -0.2), -0.2, 0.06, { b: 0.06, back: false });
  surf(K, face, KIND.crystal); K.k = lit; gem(K, O, 0.02, -0.3, 0.22, 0.06, 0.6);
  surf(K, core, KIND.crystal); K.k = lit * 1.1; gem(K, scaled(O, 0.5, 0.02, -0.3, -0.14), 0.03, -0.46, 0.12, 0.26, 0.5);
  K.pop();
}

/** The Earth Badge in the XY plane, about 2r tall. */
export function earthBadge(K, x, y, z, r, { rim = 0xe8b04a, face = 0x3aa860, lit = 0.8 } = {}) {
  K.push(x, y, z, 0, 0, 0, r);
  metal(K, rim); K.extrude(scaled(LEAF, 1.14, 0, 0.05), -0.2, 0.06, { b: 0.06, back: false, smooth: 1.1 });
  surf(K, face, KIND.crystal); K.k = lit; gem(K, LEAF, 0, 0.1, 0.26, 0.06, 0.55);
  metal(K, rim);
  K.extrude([[0, 0.8], [0.07, 0.2], [0.06, -0.62], [-0.06, -0.62], [-0.07, 0.2]], 0.2, 0.4, { b: 0.03, back: false });
  for (const s of [-1, 1]) for (const [yy, l] of [[-0.4, 0.4], [0.1, 0.22]]) K.beam([0, yy, 0.33], [s * l, yy + l * 1.1, 0.27], 0.1, 0.06, { b: 0.02 });
  K.pop();
}

/** GLSL signed distances for both badges, in the same unit box. */
export const BADGE_GLSL = /* glsl */`
float mgSmin(float a, float b, float k){ float h = clamp(.5+.5*(b-a)/k, 0., 1.); return mix(b,a,h)-k*h*(1.-h); }
float mgTongue(vec2 p, float r, float h, float bend){
  float t = clamp(p.y/h, 0., 1.);
  vec2 q = vec2(p.x - bend*t*t, p.y);
  if (q.y < 0.) return length(q)-r;
  float w = r*pow(max(1.-t,0.), 1.25)*(1.+.9*t);
  return max((abs(q.x)-w)*.7, q.y-h);
}
float mgFlame(vec2 p){
  float a = mgTongue(p-vec2(0.,-.35), .62, 1.5, .18);
  float b = mgTongue(p-vec2(-.3,-.35), .42, 1.1, -.32);
  float c = mgTongue(p-vec2(.32,-.38), .38, .9, .34);
  return mgSmin(mgSmin(a,b,.1),c,.1);
}
float mgVes(vec2 p, float h, float w){ float r = (h*h+w*w)/(2.*w); p.x = abs(p.x); return length(p+vec2(r-w,0.))-r; }
float mgLeaf(vec2 p){
  vec2 q = vec2(abs(p.x), p.y);
  float body = mgVes(q-vec2(0.,.25), .92, .4);
  vec2 w = q-vec2(.4,-.08); w = vec2(w.x*.87-w.y*.5, w.x*.5+w.y*.87);
  float wing = mgVes(w, .6, .2);
  float stem = max(q.x-.12, abs(q.y+.72)-.3);
  return min(min(body,wing),stem);
}
float mgBand(float d, float w, float aa){ return 1.-smoothstep(w-aa, w+aa, abs(d)); }
float mgFill(float d, float aa){ return 1.-smoothstep(-aa, aa, d); }
`;

/** Inscribed plaque. */
export function plaque(text, w, { bg = '#1c1618', fg0 = '#fff0b8', fg1 = '#e0a040', edge = '#d8a448', gain = 0.9 } = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 160);
  g.strokeStyle = edge; g.lineWidth = 8; g.strokeRect(10, 10, 1004, 140);
  g.lineWidth = 2; g.strokeRect(22, 22, 980, 116);
  const font = (s) => `900 ${s}px "Rockwell", "Roboto Slab", "Georgia", "Noto Serif", "DejaVu Serif", serif`;
  g.font = font(92); if ('letterSpacing' in g) g.letterSpacing = '10px';
  const tw = g.measureText(text).width; if (tw > 900) g.font = font(Math.floor((92 * 900) / tw));
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#000'; g.fillText(text, 518, 90);
  const gr = g.createLinearGradient(0, 44, 0, 122); gr.addColorStop(0, fg0); gr.addColorStop(1, fg1);
  g.fillStyle = gr; g.fillText(text, 514, 85);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, (w * 160) / 1024), toon({ map: t, key: 'mg-sign', uniforms: { uGain: { value: gain } }, fhead: 'uniform float uGain;', outc: 'outgoingLight = max(outgoingLight, diffuseColor.rgb*uGain);' }));
}

/** Wires A.cheer and big impacts into an excitement uniform. */
export function excitement(A, u, tick) {
  let ex = 0;
  A.cheer = (v = 1) => { ex = Math.max(ex, clamp(v, 0, 1.5) * 0.7); };
  A.updaters.push((dt, t, cam) => {
    dt = dt > 0 ? dt : 0;
    if (U.uWave.value.w > 0 || POST.impact > 0.2 || U.uDim.value > 0.3) ex = Math.max(ex, 0.5);
    ex = damp(ex, 0, 0.6, dt);
    u.value = damp(u.value, ex, 4, dt);
    tick?.(dt, t, cam, u.value);
  });
}
