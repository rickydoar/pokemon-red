import * as THREE from 'three';
import { toon, QUALITY } from '../../../shared.js';
import { rng, lerp, smooth, clamp, noise } from '../../../../core.js';

// Chiseled, stratified rock for outcrops, the cave mouth and Mt. Moon.

export const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const glc = (hex) => `vec3(${lin(hex).map((v) => v.toFixed(3)).join(',')})`;

// Tileable chiseled-slab map: RG tilt, B value, A crevice.
let facetTex;
function facets() {
  if (facetTex) return facetTex;
  const n = 256, R = rng(616), TX = new Float32Array(n * n), TY = new Float32Array(n * n), V = new Float32Array(n * n).fill(0.45), K = new Float32Array(n * n).fill(0.2);
  const slab = (cx, cy, hw, hh, st) => {
    const ridge = (R() - 0.5) * 0.8, skew = (R() - 0.5) * 0.5, bias = (R() - 0.5) * 0.6, open = (0.3 + R() * 0.3) * st, ty0 = (R() - 0.4) * 0.4, v0 = 0.5 + (R() - 0.5) * 0.2;
    const tl = 0.7 + R() * 0.3, tr = 0.7 + R() * 0.3, crown = 0.12 + R() * 0.15, bl = -0.6 - R() * 0.4, br = -0.6 - R() * 0.4, taper = 0.1 + R() * 0.3, lean = (R() - 0.5) * 0.5;
    const ext = Math.ceil(hw * 1.6), m = st < 1 ? 0.5 : 1;
    for (let y = -Math.ceil(hh) - 6; y <= hh * 1.05; y++) for (let x = -ext; x <= ext; x++) {
      const fy = y / hh, fx = x / hw - lean * fy, w = 1 - taper * Math.max(0, fy) - 0.15 * Math.max(0, -fy), r = ridge + skew * fy;
      const top = fx < r ? tl + ((1 - tl) * (fx + 1)) / (r + 1) : 1 + ((tr - 1) * (fx - r)) / (1 - r);
      const bot = fx < r ? bl + ((-1 - bl) * (fx + 1)) / (r + 1) : -1 + ((br + 1) * (fx - r)) / (1 - r);
      const i = ((cy + y) & (n - 1)) * n + ((cx + x) & (n - 1)), de = Math.min((w - Math.abs(fx)) * hw, (top - fy) * hh, (fy - bot) * hh);
      if (de < 0) { const sh = (1 - smooth(0, 4, -de)) * 0.6 * st; K[i] = Math.max(K[i], sh); continue; }
      const sd = smooth(-1, 1, (fx - r) * hw), cr = smooth(-1, 1, (fy - (top - crown)) * hh), un = 1 - smooth(-1, 1, (fy - (bot + 0.18)) * hh);
      const tx = (bias + (sd * 2 - 1) * open) * (1 - 0.4 * cr) + Math.sign(fx) * (1 - smooth(0, 2.5, (w - Math.abs(fx)) * hw)) * 0.3, ty = ty0 + cr * 0.6 * st - un * 0.45 * st;
      TX[i] += (tx - TX[i]) * m; TY[i] += (ty - TY[i]) * m; V[i] += (v0 + fy * 0.12 + cr * 0.08 - un * 0.08 - V[i]) * m; K[i] *= 1 - m;
    }
  };
  const list = [];
  for (let l = 0; l < 2; l++) for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) list.push([Math.round(((i + l * 0.5 + R() * 0.6) / 6) * n), Math.round(((j + l * 0.5 + R() * 0.6) / 3) * n), 24 + R() * 15, 55 + R() * 35, R()]);
  list.sort((a, b) => a[4] - b[4]);
  for (const [x, y, w, h] of list) slab(x, y, w, h, 1);
  for (let i = 0; i < 24; i++) slab(Math.round(R() * n), Math.round(R() * n), 11 + R() * 11, 18 + R() * 18, 0.6);
  const data = new Uint8Array(n * n * 4), q8 = (v) => Math.round(clamp(v, 0, 1) * 255);
  for (let i = 0; i < n * n; i++) { data[i * 4] = q8(TX[i] * 0.5 + 0.5); data[i * 4 + 1] = q8(TY[i] * 0.5 + 0.5); data[i * 4 + 2] = q8(V[i]); data[i * 4 + 3] = q8(K[i]); }
  facetTex = new THREE.DataTexture(data, n, n);
  facetTex.wrapS = facetTex.wrapT = THREE.RepeatWrapping; facetTex.magFilter = THREE.LinearFilter; facetTex.minFilter = THREE.LinearMipmapLinearFilter; facetTex.generateMipmaps = true; facetTex.needsUpdate = true;
  return facetTex;
}

let mat;
// aR: x ambient occlusion, y turf, z edge light, w scale (0 = boulder, 1 = mountain). Negative w darkens tunnel interiors.
export function rockMat() {
  return (mat ||= toon({
    vertexColors: true, key: 'pewter-rock2', ramp: 0.02, soft: 0.22, rim: 0.06, shade: 0xf4f0fa, amb: 1.1,
    uniforms: { uFacet: { value: facets() } },
    vhead: 'attribute vec4 aR; varying vec4 vR; varying vec3 vRN;',
    vert: 'vR = aR; vRN = normalize(mat3(modelMatrix) * objectNormal);',
    fhead: 'uniform sampler2D uFacet; varying vec4 vR; varying vec3 vRN; vec3 rN;',
    frag: /* glsl */`
      vec3 N = normalize(vRN);
      vec3 P = vHdW;
      float big = max(vR.w, 0.);
      float inner = clamp(-vR.w, 0., 1.);
      float S = mix(1./14., 1./40., big);
      float topw = smoothstep(.6, .8, N.y);
      // two vertical projections with a narrow handoff, plus the ground plane
      float kx = smoothstep(.42, .58, abs(N.x)/(abs(N.x)+abs(N.z)+1e-4));
      vec4 fx = texture2D(uFacet, vec2(P.z, P.y) * S);
      vec4 fz = texture2D(uFacet, vec2(P.x, P.y) * S + .37);
      vec4 fy = texture2D(uFacet, P.xz * S * 1.3 + .71);
      vec4 F = mix(mix(fz, fx, kx), fy, topw);
      vec2 tl = F.rg*2. - 1.;
      vec3 tilt = mix(mix(vec3(tl.x, tl.y, 0.), vec3(0., tl.y, tl.x), kx), vec3(tl.x, 0., tl.y), topw);
      float hz = P.x*.7 + P.z*.7;
      vec4 t0 = texture2D(uNoise, P.xz*.011 + P.y*.004);
      vec4 t1 = texture2D(uNoise, vec2(hz, P.y + P.x*.3) * S * 1.3);
      float side = 1. - topw;
      float fs = tl.x*.8 + tl.y*.9;
      float rF = mix(smoothstep(-.45, -.2, fs)*.5 + smoothstep(.1, .35, fs)*.5, clamp(fs+.5, 0., 1.), .35);
      float amt = mix(.4, .9, big);
      vec3 rc = diffuseColor.rgb * mix(1., .8 + .42*F.b, amt) * (.94 + .12*t0.g) * (.95 + .1*t1.r);
      rc *= mix(vec3(1.), mix(vec3(.78, .77, .88), vec3(1.1, 1.07, 1.02), rF), amt);
      float sy = P.y*mix(.3, .09, big) + t0.r*.9 + P.z*.01;
      float band = texture2D(uNoise, vec2(.21, sy*.3)).r;
      rc *= mix(vec3(1.), mix(vec3(.93, .93, 1.02), vec3(1.08, 1.01, .92), smoothstep(.42, .55, band)), side*.8);
      rc = mix(rc, rc*vec3(.64, .6, .7), F.a*.6*amt);
      rc *= mix(vec3(.94, .95, 1.04), vec3(1.05, 1.02, .97), smoothstep(-.3, .8, N.y));
      rc *= 1. + vR.z*.14;
      // turf on ledges
      float tv = (N.y - .72)*5. + (vR.y - .5)*2. + (t1.g - .5)*1.2;
      float on = smoothstep(.05, .15, vR.y);
      float turf = smoothstep(0., .15, tv) * on;
      rc *= 1. - .25*smoothstep(-.6, 0., tv)*(1.-turf)*on;
      float gk = clamp(t1.r*.9 + rF*.25, 0., 1.);
      vec3 gc = mix(${glc(0x467c36)}, ${glc(0x8cb043)}, gk);
      gc = mix(gc, mix(${glc(0x9a8a34)}, ${glc(0xc8b04a)}, gk), smoothstep(.55, .75, t0.r)*.45);
      // pale moonstone on the summit
      float snow = smoothstep(0., .1, (P.y - 158.)*.05 + (N.y - .5)*1.6 + (t1.g-.5)*1.3 + (F.b-.5)*1.5) * step(.5, big);
      rc = mix(rc, mix(${glc(0xc4cce2)}, ${glc(0xf0eeec)}, rF), snow);
      diffuseColor.rgb = mix(rc, gc, turf) * mix(.55, 1., vR.x);
      rN = normalize(mix(N + tilt*mix(.2, .5, big), N + vec3(0., .6, 0.), turf*.6));
    `,
    fnorm: 'normal = normalize((viewMatrix*vec4(rN, 0.)).xyz);',
    outc: /* glsl */`
      {
        // art-directed fill from the south-west so shaded faces keep their form
        float big = max(vR.w, 0.), inner = clamp(-vR.w, 0., 1.);
        float f = smoothstep(-.2, .7, dot(rN, normalize(vec3(-.6, .6, .55))));
        vec3 fill = diffuseColor.rgb * (uAmbSky*.35 + uSunCol*.12) * f * mix(.8, 1.4, big) * (1.-hdLit) * (1.-inner);
        outgoingLight += fill;
        outgoingLight *= mix(.6, 1., vR.x);
        outgoingLight *= 1. - inner*.85;
      }
    `,
  }));
}

// ---------- convex polytopes ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mixv = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function cube(x, y, z) {
  const c = (i, j, k) => [i * x, j * y, k * z];
  return [
    [c(1, -1, 1), c(1, -1, -1), c(1, 1, -1), c(1, 1, 1)], [c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1)],
    [c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1)], [c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1)],
    [c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)], [c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1)],
  ];
}
function clip(faces, n, d) {
  const out = [], cap = [];
  for (const f of faces) {
    const r = [];
    for (let i = 0; i < f.length; i++) {
      const a = f[i], b = f[(i + 1) % f.length], da = dot(a, n) - d, db = dot(b, n) - d;
      if (da <= 0) r.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const p = mixv(a, b, da / (da - db)); r.push(p); cap.push(p); }
    }
    if (r.length >= 3) out.push(r);
  }
  const u = [];
  for (const p of cap) if (!u.some((q) => Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) < 1e-4)) u.push(p);
  if (u.length >= 3) {
    const c = centroid(u), X = norm(sub(u[0], c)), Y = cross(n, X);
    const ang = u.map((p) => { const q = sub(p, c); return [Math.atan2(dot(q, Y), dot(q, X)), p]; });
    ang.sort((a, b) => a[0] - b[0]);
    out.push(ang.map((a) => a[1]));
  }
  return out;
}
function centroid(f) { const c = [0, 0, 0]; for (const p of f) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; } return [c[0] / f.length, c[1] / f.length, c[2] / f.length]; }
function fnorm(f) {
  const n = [0, 0, 0];
  for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }
  return norm(n);
}

export class RockGeo {
  constructor(seed = 1, o = {}) {
    this.P = []; this.N = []; this.C = []; this.A = []; this.I = [];
    this.R = rng(seed); this.big = o.big || 0; this.ground = o.ground || null; this.xf = null; this.floor = o.floor ?? 0;
  }
  rnd(a, b) { return a + (b - a) * this.R(); }
  v(x, y, z, nx, ny, nz, c, ao = 1, turf = 0, edge = 0, w = this.big) {
    if (this.xf) { const { x: ox, y: oy, z: oz, c: cs, s: sn } = this.xf; const X = ox + x * cs + z * sn, Z = oz - x * sn + z * cs, NX = nx * cs + nz * sn, NZ = -nx * sn + nz * cs; x = X; y += oy; z = Z; nx = NX; nz = NZ; }
    const l = Math.hypot(nx, ny, nz) || 1;
    this.P.push(x, y, z); this.N.push(nx / l, ny / l, nz / l); this.C.push(c[0], c[1], c[2]); this.A.push(ao, turf, edge, w);
    return this.P.length / 3 - 1;
  }
  frame(x, y, z, ry) { this.xf = { x, y, z, c: Math.cos(ry), s: Math.sin(ry) }; }
  tri(a, b, c) {
    const P = this.P, N = this.N, A = a * 3, B = b * 3, C = c * 3;
    const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
    const d = (uy * vz - uz * vy) * (N[A] + N[B] + N[C]) + (uz * vx - ux * vz) * (N[A + 1] + N[B + 1] + N[C + 1]) + (ux * vy - uy * vx) * (N[A + 2] + N[B + 2] + N[C + 2]);
    if (d < 0) this.I.push(a, c, b); else this.I.push(a, b, c);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  groundAt(x, z) { return this.ground && !this.xf ? this.ground(x, z) : this.floor; }

  /**
   * One chiseled block centered at (x,y,z) with half extents rx, ry, rz.
   * o: { col, turf, taper, tilt, cuts, sides, ay, ax, az, bevel, ao, lod, aoH }
   */
  block(x, y, z, rx, ry, rz, o = {}) {
    const R = this.R, lod = o.lod ?? (QUALITY.low ? 1 : 0);
    const taper = o.taper ?? 0.15, tilt = o.tilt ?? 0.2, sides = o.sides || 6, cuts = o.cuts ?? (lod ? 2 : 4), boxy = o.boxy ?? 0.45;
    let f = cube(rx * 1.15, ry * 1.1, rz * 1.15);
    // Cut in unit space, then map the plane back, so tall blocks keep their proportions.
    const cut = (a, b, c, k = 1, bx = boxy) => {
      const n = norm([a, b, c]), s = Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]);
      const m = [n[0] / rx, n[1] / ry, n[2] / rz], l = Math.hypot(m[0], m[1], m[2]);
      f = clip(f, [m[0] / l, m[1] / l, m[2] / l], (lerp(1, s, bx) * k) / l);
    };
    cut(this.rnd(-tilt, tilt), 1, this.rnd(-tilt, tilt), 0.97, 0.3);
    cut(0, -1, 0, 1, 0);
    const a0 = R() * 6.283;
    for (let i = 0; i < sides; i++) { const a = a0 + (i / sides) * 6.283 + this.rnd(-0.25, 0.25); cut(Math.cos(a), taper + this.rnd(-0.15, 0.15), Math.sin(a), this.rnd(0.88, 1.02)); }
    for (let i = 0; i < cuts; i++) { const a = a0 + (i / cuts) * 6.283 + R(); cut(Math.cos(a), this.rnd(0.7, 1.5), Math.sin(a), this.rnd(0.82, 0.94), 0.4); }
    if (!lod) for (let i = 0; i < 2; i++) { const a = R() * 6.283; cut(Math.cos(a), -0.7, Math.sin(a), 0.97, 0.4); }

    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.ax || 0, o.ay ?? R() * 6.283, o.az || 0, 'YXZ')).elements;
    const rot = (p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]];
    const kv = this.rnd(0.93, 1.07), col = lin(o.col ?? 0xaea294).map((v) => v * kv);
    const turf = o.turf ?? 0.45, aoK = o.ao ?? 1, size = Math.min(rx, ry, rz), bev = o.bevel ?? clamp(size * 0.12, 0.04, 0.6);
    const aoH = o.aoH ?? clamp(ry * 1.2, 0.6, 8), g0 = o.g ?? this.groundAt(x, z), w = o.w ?? this.big;
    const verts = [], weld = (p) => { for (let i = 0; i < verts.length; i++) { const q = verts[i]; if (Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) < 2e-3) return i; } verts.push(p); return verts.length - 1; };
    const F = [];
    for (const face of f) {
      const ids = face.map(weld).filter((v, i, a) => v !== a[(i + 1) % a.length]);
      if (ids.length < 3) continue;
      const pts = ids.map((i) => { const r = rot(verts[i]); return [r[0] + x, r[1] + y, r[2] + z]; });
      F.push({ ids, pts, n: fnorm(pts), c: centroid(pts) });
    }
    let top = -1e9; for (const q of F) for (const p of q.pts) top = Math.max(top, p[1]);
    const put = (p, n, e, k) => {
      const ao = aoK * lerp(0.4, 1, smooth(g0 - 0.2, g0 + aoH, p[1])) * lerp(0.75, 1, smooth(-0.8, 0.1, n[1]));
      const tf = turf * lerp(0.3, 1, smooth(top - ry * 1.2, top - ry * 0.2, p[1]));
      return this.v(p[0], p[1], p[2], n[0], n[1], n[2], [col[0] * k, col[1] * k, col[2] * k], ao, tf, e, w);
    };
    const edges = new Map(), corners = new Map();
    F.forEach((q, fi) => {
      const k = q.pts.length, tint = 0.94 + ((fi * 0.618) % 1) * 0.12;
      let minD = 1e9;
      for (let i = 0; i < k; i++) { const a = q.pts[i], e = norm(sub(q.pts[(i + 1) % k], a)); minD = Math.min(minD, Math.hypot(...cross(sub(q.c, a), e))); }
      const s = lod ? 0 : Math.min(0.4, bev / Math.max(minD, 1e-3));
      const ins = q.pts.map((p) => mixv(p, q.c, s));
      const cc = [q.c[0] + q.n[0] * bev * 0.2, q.c[1] + q.n[1] * bev * 0.2, q.c[2] + q.n[2] * bev * 0.2];
      const ci = put(cc, q.n, 0, tint);
      const vi = ins.map((p) => put(p, norm(mixv(q.n, norm(sub(p, q.c)), 0.06)), 0, tint));
      for (let i = 0; i < k; i++) this.I.push(ci, vi[i], vi[(i + 1) % k]);
      if (lod) return;
      q.ins = ins; q.bi = ins.map((p) => put(p, q.n, 1, 1.02));
      for (let i = 0; i < k; i++) {
        const j = (i + 1) % k, a = q.ids[i], b = q.ids[j];
        const o2 = edges.get(b * 4096 + a);
        if (o2) { const [g, gi, gj] = o2; this.I.push(q.bi[j], q.bi[i], g.bi[gj], q.bi[j], g.bi[gj], g.bi[gi]); } else edges.set(a * 4096 + b, [q, i, j]);
        (corners.get(a) || corners.set(a, []).get(a)).push([q, i]);
      }
    });
    for (const list of corners.values()) {
      if (list.length < 3) continue;
      const n = norm(list.reduce((a, [q]) => [a[0] + q.n[0], a[1] + q.n[1], a[2] + q.n[2]], [0, 0, 0]));
      const c = centroid(list.map(([q, i]) => q.ins[i])), X = norm(sub(list[0][0].ins[list[0][1]], c)), Y = cross(n, X);
      const srt = list.map(([q, i]) => { const d = sub(q.ins[i], c); return [Math.atan2(dot(d, Y), dot(d, X)), q.bi[i]]; }).sort((a, b) => a[0] - b[0]);
      for (let i = 1; i < srt.length - 1; i++) this.I.push(srt[0][1], srt[i][1], srt[i + 1][1]);
    }
    return top;
  }

  /** Stacked column of beds standing on (x,y,z). Returns the top center. */
  crag(x, y, z, r, h, o = {}) {
    const R = this.R, beds = o.beds ?? clamp(Math.round(h / (r * 1.8)), 1, 4), taper = o.taper ?? 0.7, sx = o.sx || 1, sz = o.sz || 1;
    const lean = o.lean || [this.rnd(-0.1, 0.1) * h, this.rnd(-0.1, 0.1) * h], rot = o.ry ?? R() * 6.28, sink = o.sink ?? Math.min(r, 4) * 0.5;
    const hs = Array.from({ length: beds }, (_, i) => (i ? 0.7 + R() * 0.6 : 1.3)), sum = hs.reduce((a, b) => a + b);
    let yy = y - sink, top = y;
    for (let i = 0; i < beds; i++) {
      const t = beds > 1 ? i / (beds - 1) : 0, bh = (hs[i] / sum) * (h + sink), k = lerp(1, taper, t) * this.rnd(0.94, 1.05), last = i === beds - 1;
      const hy = bh / 2 + (last ? bh * 0.06 : bh * 0.15);
      const tp = this.block(x + lean[0] * t + this.rnd(-0.08, 0.08) * r, yy + bh / 2, z + lean[1] * t + this.rnd(-0.08, 0.08) * r, r * sx * k, hy, r * sz * k,
        { ...o, ay: rot + this.rnd(-0.3, 0.3), taper: last ? (o.crown ?? 0.28) : (o.slope ?? 0.12), tilt: last ? (o.tilt ?? 0.3) : 0.12, cuts: last ? (o.cuts ?? 4) : 2, turf: last ? (o.turf ?? 0.5) : (o.turf ?? 0.5) * 0.5, g: o.g ?? y });
      top = tp; yy += bh;
    }
    return [x + lean[0], Math.min(top, y + h), z + lean[1]];
  }

  /** Boulder resting at (x,y,z). */
  chunk(x, y, z, rx, ry, rz, o = {}) { return this.block(x, y, z, rx, ry, rz, { taper: 0.1, tilt: 0.3, cuts: 5, boxy: 0.35, ...o }); }

  /**
   * A whole peak: radial rings around an apex, cut by sharp aretes and gullies.
   * (x,z) apex; y0 base height; h height above y0; rx, rz base radii.
   */
  peak(x, y0, z, h, rx, rz, o = {}) {
    const R = this.R, seg = o.seg || (QUALITY.low ? 48 : 80), rows = o.rows || (QUALITY.low ? 14 : 24);
    const nA = o.aretes || 6, ar = [];
    for (let i = 0; i < nA; i++) ar.push({ a: ((i + this.rnd(-0.25, 0.25)) / nA) * 6.2832, k: this.rnd(0.95, 1.25), tw: this.rnd(-0.3, 0.3) });
    const seed = R() * 50, lean = o.lean || [0, 0], pw = o.pw ?? 1.35, col = lin(o.col ?? 0xaaa096), turf = o.turf ?? 0.4;
    const shape = (a, t) => {
      // distance-to-arete profile: 1 on an arete, lower in the gullies between
      let best = 0;
      for (const q of ar) { let d = Math.abs(((a - q.a - q.tw * t) % 6.2832 + 9.4248) % 6.2832 - 3.1416); const w = 3.1416 / nA * 1.5; best = Math.max(best, q.k * Math.max(0, 1 - d / w)); }
      const ca = Math.cos(a), sa = Math.sin(a);
      const g1 = 1 - Math.abs(noise(ca * 3 + seed, sa * 3 + t * 1.5) * 2 - 1), g2 = 1 - Math.abs(noise(ca * 8 + seed, sa * 8 + t * 4) * 2 - 1);
      return 0.58 + best * 0.5 + (g1 - 0.5) * 0.26 + (g2 - 0.5) * 0.12;
    };
    const grid = [];
    for (let j = 0; j <= rows; j++) {
      const t = j / rows, row = [];
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * 6.2832, s = shape(a, t);
        // concave profile with a few cliff steps
        let tt = t; const q = t * 5 + s, f = q - Math.floor(q); tt += (smooth(0.3, 0.8, f) - f) * 0.05 * (1 - t);
        const r = Math.pow(Math.max(0, 1 - tt), pw) * lerp(s, 1, smooth(0.8, 1, t)) * (1 + (o.blunt ?? 0.12) * smooth(0.6, 0.95, t) * (1 - smooth(0.96, 1, t))) + 0.002;
        const px = x + Math.cos(a) * r * rx + lean[0] * t, pz = z + Math.sin(a) * r * rz + lean[1] * t;
        row.push([px, y0 + h * t + (s - 0.9) * h * 0.08 * Math.sin(t * 3.14), pz, s]);
      }
      grid.push(row);
    }
    const base = this.P.length / 3;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < seg; i++) {
      const p = grid[j][i], u = sub(grid[j][(i + 1) % seg], grid[j][(i + seg - 1) % seg]), v = sub(grid[Math.min(rows, j + 1)][i], grid[Math.max(0, j - 1)][i]);
      let n = cross(v, u); if (n[1] < 0 && j > 0) n = [-n[0], -n[1], -n[2]];
      if (j === rows) n = [0, 1, 0];
      const t = j / rows, k = smooth(0.7, 1.05, p[3]);
      this.v(p[0], p[1], p[2], n[0], n[1], n[2], col, lerp(0.55, 1, k) * lerp(0.8, 1, smooth(0, 0.3, t)), turf * smooth(0.6, 0.2, t), k * 0.6, 1);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = base + j * seg + i, b = base + j * seg + ((i + 1) % seg); this.quad(a, b, b + seg, a + seg); }
  }

  /** Smooth grid surface. f(u,v,i,j) -> [x,y,z,ao,turf,col?,w?]. `out(p,u,v)` hints the outward side. */
  surface(nu, nv, f, col, out) {
    const c0 = lin(col), pts = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(f(i / nu, j / nv, i, j));
    const at = (i, j) => pts[clamp(j, 0, nv) * (nu + 1) + clamp(i, 0, nu)], base = this.P.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = at(i, j), u = sub(at(i + 1, j), at(i - 1, j)), v = sub(at(i, j + 1), at(i, j - 1));
      let n = cross(u, v); const h = out(p, i / nu, j / nv);
      if (dot(n, h) < 0) n = [-n[0], -n[1], -n[2]];
      if (Math.hypot(...n) < 1e-9) n = h;
      this.v(p[0], p[1], p[2], n[0], n[1], n[2], p[5] || c0, p[3] ?? 1, p[4] ?? 0, 0, p[6] ?? this.big);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; this.quad(a, a + 1, a + nu + 2, a + nu + 1); }
  }

  mesh({ cast = true, receive = true, name = 'pewter-rock' } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aR', new THREE.Float32BufferAttribute(this.A, 4));
    g.setIndex(this.I); g.computeBoundingSphere(); g.computeBoundingBox();
    const m = new THREE.Mesh(g, rockMat()); m.castShadow = cast; m.receiveShadow = receive; m.name = name; m.matrixAutoUpdate = false;
    return m;
  }
}
