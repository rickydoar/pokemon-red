import { flatShiny } from '../../../shiny/palette.js';
// Shared construction, shading, effects and motion for Staryu and Starmie.
// Their crisp ridged stars, ribbed gold settings and cut gems are generated here as one
// skinned mesh; the kit supplies the skeleton, clip playback and the public creature API.
import * as THREE from 'three';
import { clamp, damp, lerp, smooth, rng } from '../../../core.js';
import { toon, shader, QUALITY } from '../../shared.js';
import { creature, clip } from '../kit/index.js';

const TAU = Math.PI * 2, SEG = TAU / 5, HALF = SEG / 2;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const BODY = 0, GOLD = 1, GEM = 2, REAR = 3;

// ---------- mesh assembly ----------
class Mesh {
  constructor() { this.p = []; this.n = []; this.d = []; this.si = []; this.sw = []; this.idx = []; this.bone = 0; this.off = V3(); }
  get count() { return this.p.length / 3; }
  v(p, n, d, w) {
    this.p.push(p.x + this.off.x, p.y + this.off.y, p.z + this.off.z); this.n.push(n.x, n.y, n.z); this.d.push(d[0], d[1], d[2], d[3]);
    if (!w) { this.si.push(this.bone, 0, 0, 0); this.sw.push(1, 0, 0, 0); }
    else for (let k = 0; k < 4; k++) { this.si.push(w[k] ? w[k][0] : 0); this.sw.push(w[k] ? w[k][1] : 0); }
    return this.count - 1;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }
  /** Grid of vertices. f(i, j) -> { p, d, w }. Faces point along (du x dv) unless flip. */
  grid(nu, nv, f, { wrap = false, flip = false, closedV = false } = {}) {
    const G = [];
    for (let j = 0; j <= nv; j++) { const row = []; for (let i = 0; i <= nu; i++) row.push(f(i, j)); G.push(row); }
    const at = (i, j) => {
      if (wrap) i = ((i % nu) + nu) % nu; else i = clamp(i, 0, nu);
      if (closedV) j = ((j % nv) + nv) % nv; else j = clamp(j, 0, nv);
      return G[j][i].p;
    };
    const acc = G.map((r) => r.map(() => V3())), e1 = V3(), e2 = V3(), fn = V3();
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
      fn.crossVectors(e1.subVectors(c, a), e2.subVectors(d, b)); if (flip) fn.negate();
      acc[j][i].add(fn); acc[j][i + 1].add(fn); acc[j + 1][i + 1].add(fn); acc[j + 1][i].add(fn);
    }
    if (wrap) for (let j = 0; j <= nv; j++) { acc[j][0].add(acc[j][nu]); acc[j][nu].copy(acc[j][0]); }
    if (closedV) for (let i = 0; i <= nu; i++) { acc[0][i].add(acc[nv][i]); acc[nv][i].copy(acc[0][i]); }
    const base = this.count;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const g = G[j][i], n = g.n || acc[j][i];
      if (n.lengthSq() < 1e-16) n.set(0, 0, 1); else n.normalize();
      this.v(g.p, n, g.d, g.w);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = a + nu + 1;
      if (flip) { this.tri(a, c, b); this.tri(a, d, c); } else { this.tri(a, b, c); this.tri(a, c, d); }
    }
  }
  /** Flat-shaded polygon, wound to face away from `inside`. */
  face(pts, inside, d) {
    const n = V3();
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); }
    n.normalize();
    const c = pts.reduce((s, p) => s.add(p), V3()).multiplyScalar(1 / pts.length);
    if (n.dot(c.sub(inside)) < 0) { pts = [...pts].reverse(); n.negate(); }
    const base = this.count; for (const p of pts) this.v(p, n, d);
    for (let i = 1; i < pts.length - 1; i++) this.tri(base, base + i, base + i + 1);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aStar', new THREE.Float32BufferAttribute(this.d, 4));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx); g.computeBoundingBox(); g.computeBoundingSphere();
    // Welded normals keep the outline hull closed across hard edges.
    const key = (i) => `${Math.round(this.p[i * 3] * 2000)},${Math.round(this.p[i * 3 + 1] * 2000)},${Math.round(this.p[i * 3 + 2] * 2000)}`;
    const sum = new Map(), keys = [];
    for (let i = 0; i < this.count; i++) { const k = (keys[i] = key(i)); let s = sum.get(k); if (!s) sum.set(k, (s = V3())); s.x += this.n[i * 3]; s.y += this.n[i * 3 + 1]; s.z += this.n[i * 3 + 2]; }
    const sn = new Float32Array(this.count * 3);
    for (const s of sum.values()) s.normalize();
    for (let i = 0; i < this.count; i++) sum.get(keys[i]).toArray(sn, i * 3);
    const hull = new THREE.BufferGeometry();
    for (const a of ['position', 'aStar', 'skinIndex', 'skinWeight']) hull.setAttribute(a, g.attributes[a]);
    hull.setAttribute('normal', new THREE.BufferAttribute(sn, 3)); hull.setIndex(g.index); hull.boundingBox = g.boundingBox; hull.boundingSphere = g.boundingSphere;
    return { geo: g, hull };
  }
}

// ---------- star body ----------
/** Five-armed ridged star in the XY plane. Arm 0 points along `rot`; later arms follow clockwise. */
export function starShape(o) {
  const { R = 0.5, r = 0.24, h = 0.1, hb = h, rim = 0.012, tip = 0.03, bow = 0.06, bulge = 0.25, z = 0, rot = Math.PI / 2, dish = 0, crown = 0 } = o;
  const an = r * Math.cos(HALF), wn = r * Math.sin(HALF), tn = Math.tan(HALF);
  // outer edge: tangent from the notch to a small circle at the tip
  const ca = R - tip, dx = ca - an, dy = -wn, L = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) + Math.asin(tip / L);
  const ta = ca - Math.sin(ang) * tip, tw = Math.cos(ang) * tip;
  const slope = (wn - tw) / (ta - an), aEnd = ta + tw / slope, w0 = wn + an * slope;
  const width = (a) => {
    if (a <= an) return Math.max(0, a) * tn;
    if (a >= ta) return Math.sqrt(Math.max(0, tip * tip - (a - ca) ** 2));
    const s = (a - an) / (ta - an);
    return lerp(wn, tw, s) + bow * wn * Math.sin(Math.PI * s) * (1 - s * 0.5);
  };
  // Each half of an arm is close to one plane through the centre, tip and notch.
  const field = (a, w) => {
    const W = width(a), lim = w0 * (1 - a / aEnd);
    // follow the bowed outline outside the notch
    const ww = a > an ? (w / Math.max(W, 1e-5)) * Math.max(lim, 0) : w;
    // round the ridge off over the tip so the faces meet the rim
    const cap0 = ta - tip * 1.5, capK = a > cap0 ? Math.sqrt(Math.max(0, 1 - ((a - cap0) / (R - cap0)) ** 2)) : 1;
    const f = Math.max(0, 1 - a / aEnd - ww / w0) * capK;
    const v = clamp(w / Math.max(W, 1e-5), 0, 1);
    const inner = smooth(0, an * 1.3, a);
    return f + bulge * f * Math.sin(Math.PI * v) * inner * 1.2 + crown * Math.exp(-(a * a + w * w) / 0.02);
  };
  const edge = (a) => rim * (1 - 0.5 * smooth(an, R, a));
  const mid = (a) => z + dish * (a / R) ** 2;
  const surfW = (a, w, side) => mid(a) + side * (edge(a) + (side > 0 ? h : hb) * field(a, Math.abs(w)));
  const surf = (a, v, side) => surfW(a, v * width(a), side);
  const dir = (k) => { const t = rot - k * SEG; return [Math.cos(t), Math.sin(t)]; };
  const at = (k, a, w, zz) => { const [x, y] = dir(k); return V3(x * a - y * w, y * a + x * w, zz); };
  return { ...o, R, r, an, wn, ta, ca, z, rot, width, surf, surfW, mid, edge, dir, at };
}

function armWeights(S, rig, k, a) {
  const [b0, b1] = rig.arms[k], s = rig.soft;
  const w0 = smooth(rig.a0 - s, rig.a0 + s, a), w1 = smooth(rig.a1 - s, rig.a1 + s, a);
  return [[rig.hub, 1 - w0], [b0, w0 * (1 - w1)], [b1, w0 * w1]];
}

function buildStar(M, S, rig, part, { na = 18, nw = 7, shade = () => 1 } = {}) {
  // stations along the arm, denser toward the tip, one exactly on the notch
  const st = [];
  const inner = 7;
  for (let i = 0; i <= inner; i++) st.push(0.004 + (S.an - 0.004) * (i / inner));
  for (let i = 1; i <= na; i++) { const t = i / na; st.push(lerp(S.an, S.ta, 1 - (1 - t) ** 1.25)); }
  for (let i = 1; i <= 5; i++) st.push(lerp(S.ta, S.R, Math.sin((i / 5) * Math.PI / 2)));
  const cols = [0]; for (let i = 1; i <= nw; i++) cols.push(i / nw);
  for (let k = 0; k < 5; k++) {
    for (const side of [1, -1]) for (const sg of [1, -1]) {
      M.grid(nw, st.length - 1, (i, j) => {
        const a = st[j], v = cols[i], w = S.width(a) * v * sg, p = S.at(k, a, w, S.surf(a, v, side));
        return { p, d: [part, shade(p, side, a / S.R, v), a / S.R, v], w: armWeights(S, rig, k, a) };
      }, { flip: side * sg > 0 });
    }
    // rounded rim around the outer edge
    const outer = st.slice(inner);
    const loop = [...outer.map((a) => [a, 1]), ...outer.slice(0, -1).reverse().map((a) => [a, -1])];
    const nr = 4;
    M.grid(nr, loop.length - 1, (i, j) => {
      const [a, sg] = loop[j], w = S.width(a) * sg, e = S.edge(a), th = (i / nr) * Math.PI;
      // outward direction in plan
      const da = 0.004, sl = (S.width(Math.min(S.R, a + da)) - S.width(Math.max(S.an, a - da))) / (Math.min(S.R, a + da) - Math.max(S.an, a - da));
      let oa = -sl, ow = sg; const l = Math.hypot(oa, ow); oa /= l; ow /= l;
      if (a >= S.ta - 1e-6) { const l2 = Math.hypot(a - S.ca, w) || 1; oa = (a - S.ca) / l2; ow = w / l2; }
      const fade = smooth(S.an, S.an + 0.03, a), bulgeOut = Math.sin(th) * e * 0.9 * fade;
      const p = S.at(k, a + oa * bulgeOut, w + ow * bulgeOut, S.mid(a) + Math.cos(th) * e);
      return { p, d: [part, shade(p, 0, a / S.R, 1), a / S.R, 1], w: armWeights(S, rig, k, a) };
    }, { flip: true });
  }
}

// ---------- gold ----------
/** Surface of revolution about Z. prof: [[r, z, ao?], ...] from the axis outward. */
export function lathe(M, prof, { n = 48, part = GOLD, sy = 1, flip = false, sides = 0, rot = 0 } = {}) {
  M.grid(n, prof.length - 1, (i, j) => {
    const t = rot + (i / n) * TAU, [r, z, ao = 1] = prof[j];
    let rr = r;
    if (sides) { const s = TAU / sides, f = ((((i / n) * TAU) % s) + s) % s - s / 2; rr = (r * Math.cos(s / 2)) / Math.cos(f); }
    return { p: V3(Math.cos(t) * rr, Math.sin(t) * rr * sy, z), d: [part, ao, j / (prof.length - 1), i / n] };
  }, { wrap: true, flip: !flip });
}

/** Beveled strap swept along points. up(i, p, T) gives the outward normal hint. */
export function strap(M, pts, { w = 0.03, t = 0.014, n = 24, up = () => V3(0, 0, 1), part = GOLD, weight, ao = () => 1, bev = 0.45, even = false } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V3(...p))), false, 'centripetal');
  const W = typeof w === 'function' ? w : () => w, T = typeof t === 'function' ? t : () => t;
  // rounded-rectangle section
  const sec = [];
  const corners = [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]];
  for (const [cx, cy, q] of corners) for (let s = 0; s <= 2; s++) { const a = (q + s / 2) * Math.PI / 2; sec.push([cx, cy, Math.cos(a), Math.sin(a)]); }
  const frames = [];
  for (let j = 0; j <= n; j++) {
    const u = j / n, p = even ? c.getPoint(u) : c.getPointAt(u), tg = even ? c.getTangent(u) : c.getTangentAt(u), hint = up(u, p, tg);
    const X = V3().crossVectors(hint, tg).normalize(), Y = V3().crossVectors(tg, X);
    frames.push({ u, p, X, Y });
  }
  M.grid(sec.length, n, (i, j) => {
    const { u, p, X, Y } = frames[j], [cx, cy, ox, oy] = sec[i % sec.length];
    const hw = W(u), ht = T(u), b = Math.min(hw, ht) * bev * 1.6;
    const x = cx * (hw - b) + ox * b, y = cy * (ht - b) + oy * b;
    const q = p.clone().addScaledVector(X, x).addScaledVector(Y, y);
    return { p: q, d: [part, ao(u) * (cy < 0 ? 0.7 : 1), u, 1], w: weight?.(q, u) };
  }, { wrap: true });
}

/**
 * Band around arm k. Two straight flanges leave the setting toward the notches beside the arm,
 * curl over its edges and join across the back. `flanges` gives each flange's angle off the arm axis.
 */
export function armBand(M, S, k, { a0, a1, w = 0.026, t = 0.012, flanges, weight }) {
  const [dx, dy] = S.dir(k);
  const D = (a, ww, z) => V3(dx * a - dy * ww, dy * a + dx * ww, z);
  const A = (q) => lerp(a0, a1, q), lift = t * 0.6;
  const back = (q) => {
    const a = A(q), W = S.width(a), ww = (q * 2 - 1) * W, e = 0.015;
    const dz = (S.surfW(a, ww + e, -1) - S.surfW(a, ww - e, -1)) / (2 * e);
    const n = D(0.15, dz * 0.6, -1).normalize();
    return [S.at(k, a, ww, S.surfW(a, ww, -1)).addScaledVector(n, lift + (Math.abs(q - 0.5) < 0.01 ? 0.004 : 0)), n, 1];
  };
  // from inside the setting out along the flange and around the edge to the back
  const side = (q) => {
    const a = A(q), sg = q ? 1 : -1, W = S.width(a), e = S.edge(a), sl = (S.width(a + 0.01) - S.width(a - 0.01)) / 0.02;
    const ang = S.rot - k * SEG + flanges[q], rad = V3(Math.cos(ang), Math.sin(ang), 0), out = D(-sl, sg, 0).normalize();
    const edge = S.at(k, a, sg * W, S.mid(a)), r = [];
    const rE = Math.hypot(edge.x, edge.y);
    const p0 = rad.clone().multiplyScalar(0.14).setZ(0.07), p1 = rad.clone().multiplyScalar(0.2).setZ(0.068);
    const p2 = rad.clone().multiplyScalar(rE - 0.03).setZ(0.05), p3 = edge.clone().addScaledVector(out, e + lift);
    const cv = new THREE.CatmullRomCurve3([p0, p1, p2, p3], false, 'centripetal');
    for (let i = 0; i < 14; i++) {
      const u = i / 14, n = V3(0, 0, 1).lerp(out, smooth(0.55, 1, u)).normalize();
      r.push([cv.getPointAt(u), n, lerp(1.9, 1, smooth(0.25, 0.75, u))]);
    }
    for (let i = 0; i < 4; i++) { const th = (i / 4) * Math.PI / 2, n = out.clone().multiplyScalar(Math.cos(th)).setZ(-Math.sin(th)); r.push([edge.clone().addScaledVector(out, (e + lift) * Math.cos(th)).setZ(edge.z - (e + lift) * Math.sin(th)), n, 1]); }
    return r;
  };
  const path = side(0);
  for (let i = 1; i < 16; i++) path.push(back(i / 16));
  path.push(...side(1).reverse());
  const sec = [[-1, -0.8], [-1, 0.3], [-0.9, 0.85], [-0.75, 1], [0.75, 1], [0.9, 0.85], [1, 0.3], [1, -0.8]];
  const L = path.length - 1;
  const fr = path.map(([p, n, s], j) => {
    const tg = path[Math.min(L, j + 1)][0].clone().sub(path[Math.max(0, j - 1)][0]).normalize();
    const X = V3().crossVectors(n, tg).normalize();
    return { p, s, X, Y: V3().crossVectors(tg, X) };
  });
  M.grid(sec.length, L, (i, j) => {
    const { p, X, Y, s } = fr[j], [sx, sy] = sec[i % sec.length];
    const pos = p.clone().addScaledVector(X, sx * w * s).addScaledVector(Y, sy * t);
    return { p: pos, d: [GOLD, sy < 0 ? 0.7 : 1, j / L, 1], w: weight(pos) };
  }, { wrap: true, flip: true });
}

// ---------- gems ----------
export function cabochon(M, r, h, z) {
  const n = 32, m = 10;
  M.grid(n, m, (i, j) => {
    const t = (i / n) * TAU, ph = (j / m) * Math.PI * 0.56, s = Math.sin(ph), c = Math.cos(ph);
    const p = V3(Math.cos(t) * s * r, Math.sin(t) * s * r, z + c * h);
    const nn = V3((Math.cos(t) * s) / r, (Math.sin(t) * s) / r, c / h).normalize();
    return { p, n: nn, d: [GEM, 1, 0, 0] };
  }, { wrap: true, flip: true });
}

/** Octagonal cut stone with a broad table and a two-step crown. */
export function cutGem(M, r, h, z, sy = 1.08) {
  const R = rng(11), inside = V3(0, 0, z - h * 0.3);
  const ring = (rad, zz, off = 0) => Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5 + off) * (TAU / 8); return V3(Math.cos(a) * rad * r, Math.sin(a) * rad * r * sy, z + zz * h); });
  const tab = ring(0.6, 1), mid = ring(0.86, 0.62, 0.5), top = ring(1, 0.1), bot = ring(1, -0.3);
  const F = (pts, id) => M.face(pts, inside, [GEM, 1, id, R()]);
  F(tab, 0);
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    F([tab[i], tab[j], mid[i]], 0.3);
    F([tab[j], mid[i], top[j], mid[j]], 0.6);
    F([mid[i], top[i], top[j]], 0.9);
    F([top[i], top[j], bot[j], bot[i]], 1);
  }
}

// ---------- shading ----------
const f5 = (v) => (+v).toFixed(5);

function starMaterial(cfg, shiny, ku) {
  const P = { ...cfg.pal, ...(shiny ? cfg.shinyPal : {}) }, C = (h) => ({ value: new THREE.Color(h) });
  const u = {
    uFlash: ku.uFlash, uB0: C(P.body), uB1: C(P.body2), uB2: C(P.body3), uG0: C(P.gold), uG1: C(P.gold2), uG2: C(P.gold3),
    uJ0: C(P.gem), uJ1: C(P.gem2), uJ2: C(P.gem3), uRear: C(P.rear || P.body),
    uCore: { value: new THREE.Vector4(1, 0, 0, 0) }, // power, flare, prism, time
    uCore2: { value: new THREE.Vector4(0, 0, 0, 0) }, // wave phase, wave strength, sheen, hurt
    uAxis: { value: new THREE.Vector3(0, 0, 1) }, uRight: { value: new THREE.Vector3(1, 0, 0) },
  };
  const g = cfg.gem;
  return toon({
    character: true, rim: 0.35, ramp: -0.08, soft: 0.14, spec: 0.04, gloss: 20, shade: P.shade || 0xfff0f4, amb: 1.3,
    key: 'staryu-' + cfg.id, uniforms: u,
    vhead: 'attribute vec4 aStar; varying vec4 vStar;', vert: 'vStar = aStar;',
    fhead: /* glsl */`
varying vec4 vStar;
uniform vec4 uFlash, uCore, uCore2; uniform vec3 uB0, uB1, uB2, uG0, uG1, uG2, uJ0, uJ1, uJ2, uRear, uAxis, uRight;
vec3 sHue(float h){ return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); }
float sFill(float d){ float w = clamp(fwidth(d), 1e-4, .2); return 1.-smoothstep(-w, w, d); }
vec3 gemTint(){ return mix(uJ1, sHue(uCore.w*.35)*.85+.05, uCore.z*.75); }
`,
    frag: /* glsl */`{
  float part = vStar.x, al = vStar.z, ac = vStar.w;
  if (part < .5 || part > 2.5) {
    vec3 c = mix(uB1, uB0, smoothstep(.25, .85, al));
    c = mix(c, uB2, smoothstep(.55, 1., ac)*.55);
    // fine lit crest along each ridge
    c = mix(c, uB0*1.12, (1.-smoothstep(0., .1, ac))*.6);
    float n = texture2D(uNoise, vHdL.xy*1.3+vHdL.z).r;
    c *= .96+.08*n;
    if (part > 2.5) c *= uRear/max(uB0, vec3(.02));
    diffuseColor.rgb = c;
  } else if (part < 1.5) diffuseColor.rgb = uG0;
  else diffuseColor.rgb = uJ1;
}`,
    outc: /* glsl */`{
  vec3 Vd = normalize(vViewPosition), N = normal;
  #if NUM_SUN_LIGHTS > 0
    vec3 L = sunLights[0].direction; vec3 LC = sunLights[0].color*RECIPROCAL_PI;
  #elif NUM_DIR_LIGHTS > 0
    vec3 L = directionalLights[0].direction; vec3 LC = directionalLights[0].color*RECIPROCAL_PI;
  #else
    vec3 L = normalize(vec3(.4,.7,.5)); vec3 LC = vec3(.8);
  #endif
  float part = vStar.x, ao = vStar.y, al = vStar.z, ac = vStar.w;
  vec3 p = vHdL - vec3(0., ${f5(cfg.cy)}, 0.);
  float rad = length(p.xy);
  float pw = uCore.x, fl = uCore.y, tm = uCore.w;
  vec3 tint = gemTint();
  vec3 R = reflect(-Vd, N);
  float nv = max(dot(N, Vd), 0.), fr = 1.-nv;
  vec3 base = outgoingLight;
  #if NUM_SUN_LIGHTS == 0
    float lum = max(max(base.r,base.g),base.b); base *= 1./(1.+max(lum-1.,0.)*.6);
  #endif
  float lit = clamp(dot(base, vec3(.333))/max(dot(diffuseColor.rgb, vec3(.333)), .05), 0., 1.6);
  vec3 H = normalize(L+Vd+vec3(0.,1e-4,0.));
  float nh = max(dot(N,H),0.);
  if (part < .5 || part > 2.5) {
    base *= mix(vec3(${(P.ao || [0.62, 0.5, 0.58]).map(f5).join(',')}), vec3(1.), smoothstep(.15, 1., ao));
    base *= .9+.2*smoothstep(-.7, 1., dot(N,L));
    base *= 1.-.12*smoothstep(.7, 1., ac);
    base += LC*uB0*pow(nh, 14.)*.10*hdShadow;
    // light thrown by the core
    float front = smoothstep(${f5(cfg.spillZ - 0.03)}, ${f5(cfg.spillZ + 0.03)}, p.z);
    float spill = exp(-max(rad-${f5(cfg.coreR * 0.8)}, 0.)*9.)*front;
    base += tint*spill*(.06*pw+.25*fl);
    // pulses running out along the arms
    float wv = fract(al*1.6-uCore2.x);
    float band = smoothstep(0., .12, wv)*(1.-smoothstep(.12, .5, wv));
    float crest = 1.-smoothstep(0., .7, ac);
    vec3 wc = mix(tint, sHue(al*.8-tm*.6)*.9+.1, uCore.z);
    base += wc*band*(.15+.85*crest*crest)*uCore2.y*smoothstep(.35, .55, al)*.9;
    base += wc*smoothstep(.5, .95, fr)*(.3*min(fl,1.)+.25*uCore2.y);
  } else if (part < 1.5) {
    // stylized polished gold: banded environment plus a crisp key highlight
    vec3 wr = transformDirectionByInverseViewMatrix(R, viewMatrix);
    float e = wr.y*.5+.5 + .08*sin(atan(wr.z, wr.x+1e-5)*2.+1.);
    float env = smoothstep(.3, .48, e)*.6 + smoothstep(.66, .74, e)*.4;
    float key = clamp(dot(N, L)*.5+.5, 0., 1.);
    float m = clamp(env*.5+key*.62-.05, 0., 1.2);
    vec3 gc = mix(uG2, uG1, smoothstep(.12, .45, m));
    gc = mix(gc, uG0, smoothstep(.45, .78, m));
    gc *= mix(.7, 1.05, clamp(lit*.9, 0., 1.2));
    gc *= mix(vec3(.62,.4,.22), vec3(1.), smoothstep(.1, 1., ao));
    float sp = smoothstep(.6, .8, pow(nh, 60.));
    gc += vec3(1., .95, .75)*sp*.7*mix(.4, 1., hdShadow);
    gc += uG0*smoothstep(.55, .9, fr)*.18;
    // travelling sheen
    float sh = (p.x*.8+p.y*.6)/${f5(cfg.coreR)} - uCore2.z;
    gc += vec3(1., .92, .65)*(1.-smoothstep(.05, .2, abs(sh)))*.6;
    float near = exp(-max(rad-${f5(g.r)}, 0.)*18.);
    gc = mix(gc, gc*.6+tint*.8, near*clamp(.08*pw+.3*fl, 0., .45));
    base = gc;
  } else {
    vec2 q = p.xy/vec2(${f5(g.r)}, ${f5(g.r * (g.sy || 1))});
    float rr = length(q);
    // view direction in the gem's own frame, for parallax inside the stone
    vec3 ax = normalize(uAxis), rt = normalize(uRight), upv = cross(ax, rt);
    vec3 Vw = transformDirectionByInverseViewMatrix(Vd, viewMatrix);
    vec3 vl = vec3(dot(Vw, rt), dot(Vw, upv), dot(Vw, ax));
    vec3 Nw = transformDirectionByInverseViewMatrix(N, viewMatrix);
    vec2 par = -vl.xy/max(abs(vl.z), .35);
    vec3 jc;
    float live = clamp(pw, 0., 1.5);
    ${g.cut ? /* glsl */`
    float fid = al, rnd = ac;
    vec2 ip = q + par*.35;
    float ia = atan(ip.y, ip.x+1e-5), ir = length(ip);
    // eight broad inner facets, split once, like looking through the table at the pavilion
    float k8 = 6.28318/8.;
    float sec = (ia+3.14159)/k8, cell = floor(sec), fa = fract(sec);
    float tri = step(fa*.9+.25, ir*1.6) ;
    float hsh = hdHash(vec2(cell, tri)+3.1);
    float shim = .5+.5*sin(tm*1.3+hsh*25.+vl.x*6.+vl.y*4.);
    vec3 deep = mix(uJ0, uJ1, .45+.55*hsh);
    deep = mix(deep, uJ2, smoothstep(.6, 1., hsh*shim*1.3)*.45);
    vec3 wr = transformDirectionByInverseViewMatrix(R, viewMatrix);
    float heart = exp(-dot(ip, ip)*6.);
    if (fid < .1) {
      jc = mix(uJ1, deep, .7);
      jc = mix(jc, uJ0, smoothstep(-.1, .6, q.y-q.x*.4)*.45);
      jc += mix(uJ1, uJ2, .55)*heart*.55*live;
      // polished streak across the table
      float gl = (q.x*.75+q.y*.66) - .2 - vl.x*.2;
      float streak = sFill(max(abs(gl)-.07, abs(q.x*.66-q.y*.75+.12)-.3));
      float streak2 = sFill(max(abs(gl+.17)-.022, abs(q.x*.66-q.y*.75+.05)-.2));
      jc = mix(jc, mix(uJ2, vec3(1.), .65)*1.2, max(streak*.8, streak2*.6));
    } else {
      // each crown facet catches a different part of a simple studio
      vec3 nl = vec3(dot(Nw, rt), dot(Nw, upv), dot(Nw, ax));
      float keyf = dot(normalize(nl.xy+1e-4), normalize(vec2(-.6,.8)));
      float envf = smoothstep(-.4, .9, wr.y);
      float fv = clamp(.5+keyf*.38+(envf-.5)*.35+(rnd-.5)*.3, 0., 1.2);
      jc = mix(uJ0, uJ1, smoothstep(.1, .55, fv));
      jc = mix(jc, uJ2, smoothstep(.62, 1., fv)*.75);
      jc = mix(jc, deep, .2);
      float spark = pow(max(sin(dot(wr, vec3(4., 6., 5.))+rnd*12.+tm*.9), 0.), 12.);
      jc += mix(uJ2, vec3(1.), .6)*spark*.8;
      // light passing through to the lower facets
      jc += uJ2*smoothstep(.2, .9, -keyf)*step(.8, fid)*.35*live;
      jc *= fid > .95 ? .55 : 1.;
    }
    vec3 hue = sHue(atan(q.y, q.x+1e-5)/6.28318*.8+rnd*.12+(fid<.1?cell/8.*.6:0.)+tm*.5);
    hue = hue*hue*.9+.08;
    jc = mix(jc, hue*(.35+1.5*clamp(dot(jc, vec3(.4)), 0., .8)), uCore.z*.75);
    jc += mix(mix(uJ1, uJ2, .5), hue, uCore.z*.8)*heart*1.1*fl + vec3(1.)*pow(heart, 6.)*.5*fl;
    ` : /* glsl */`
    vec2 ip = q + par*.3;
    float sw = texture2D(uNoise, ip*.3+vec2(tm*.05, -tm*.04)).r;
    float sw2 = texture2D(uNoise, ip*.55-vec2(tm*.07, tm*.03)).g;
    jc = mix(uJ1, uJ0, smoothstep(.1, 1.1, length(q-vec2(.2,-.3))));
    jc *= .9+.2*sw;
    // caustic crescent on the far side of the light
    vec2 cq = q-vec2(-.18,.24);
    float cres = smoothstep(.55, .95, length(cq))*(1.-smoothstep(.78, .98, rr));
    jc = mix(jc, uJ2, cres*.7);
    float heart = exp(-dot(ip-vec2(.05,-.08), ip-vec2(.05,-.08))*3.5);
    jc += mix(uJ1, uJ2, .5)*heart*(.25+.35*sw2)*live;
    jc = mix(jc, uJ1*1.5, clamp(fl,0.,1.)*.45*(.5+.5*heart));
    jc += mix(uJ1, uJ2, .4)*heart*heart*.6*fl + vec3(1.,.9,.9)*pow(heart, 9.)*1.4*fl;
    jc = mix(jc, sHue(sw+tm*.4)*.8+.1, uCore.z*.6);
    jc = mix(jc, uJ0*.55, smoothstep(.84, 1., rr)*.75);
    `}
    jc *= mix(.28, 1., clamp(live, 0., 1.)) * (1.+max(live-1., 0.)*.8);
    jc = mix(jc*vec3(.8,.7,.8), jc, clamp(live*1.5, 0., 1.));
    jc *= 1.+.12*min(fl,1.5);
    jc += mix(uJ2, vec3(1.), .3)*pow(fr, 3.)*.35;
    // fixed studio highlights, in view space so they hold from any angle
    vec3 hv = normalize(vec3(-.5, .5, .75));
    ${g.cut ? /* glsl */`
    jc += vec3(1.)*smoothstep(.5, .65, pow(nh, 40.))*1.2;
    ` : /* glsl */`
    vec3 hd = N - normalize(hv+Vd);
    vec3 tx = normalize(cross(vec3(0.,1.,0.), Vd)), ty = cross(Vd, tx);
    vec2 hq = vec2(dot(hd, tx), dot(hd, ty)); hq = mat2(.8,.6,-.6,.8)*hq;
    jc = mix(jc, vec3(1.5), sFill(length(hq*vec2(1.,1.6))-.17)*.95);
    float hl2 = dot(N, normalize(normalize(vec3(-.8,.1,.6))+Vd));
    jc = mix(jc, vec3(1.3), sFill(.995-hl2)*.8);
    jc += uJ2*smoothstep(.9, .97, dot(N, normalize(hv+Vd)))*.25;
    `}
    jc = mix(jc, vec3(1., .9, .9), uCore2.w*.5);
    base = jc;
  }
  outgoingLight = max(base, vec3(0.)) + uFlash.rgb*uFlash.a;
}`,
  });
}

function hullMaterial(cfg, shiny) {
  const P = { ...cfg.pal, ...(shiny ? cfg.shinyPal : {}) };
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide });
  const u = { uL0: { value: new THREE.Color(P.line) }, uL1: { value: new THREE.Color(P.goldLine || 0x6a3a08) } };
  m.customProgramCacheKey = () => 'staryu-outline';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aStar; varying float vGold;')
      .replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
vGold = step(.5, aStar.x)*step(aStar.x, 2.5);
float wpx = clamp(max(-mvPosition.z, .1)*.0022, .0012, .012)*mix(1., .6, vGold);
if (aStar.x > 1.5 && aStar.x < 2.5) wpx = 0.;
mvPosition.xyz += normalize(normalMatrix * objectNormal)*wpx; mvPosition.z -= wpx*1.5;
gl_Position = projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uL0, uL1; varying float vGold;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = mix(uL0, uL1, vGold);');
  };
  return m;
}

// ---------- effects ----------
const fxGeos = new Map();
function fxGeo(cfg) {
  if (fxGeos.has(cfg.id)) return fxGeos.get(cfg.id);
  const corner = [], info = [], idx = [];
  let n = 0;
  const quad = (kind, a = 0, b = 0, c = 0) => {
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { corner.push(x, y); info.push(kind, a, b, c); }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
  };
  const arc = (kind, k, seg = 20) => {
    for (let i = 0; i <= seg; i++) for (const y of [-1, 1]) { corner.push(i / seg, y); info.push(kind, k, 0, 0); }
    for (let i = 0; i < seg; i++) { const a = n + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    n += (seg + 1) * 2;
  };
  quad(0); quad(1); quad(4); quad(4, 0.5);
  for (let k = 0; k < 5; k++) { arc(2, k); if (cfg.rear) arc(5, k); }
  const R = rng(5), cnt = Math.round(18 * QUALITY.k);
  for (let i = 0; i < cnt; i++) quad(3, R(), R(), (i + 0.5) / cnt);
  const g = new THREE.BufferGeometry();
  // Corners stay out of `position` so bounds and substituted materials ignore the effects.
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(corner, 2));
  g.setAttribute('aI', new THREE.Float32BufferAttribute(info, 4));
  g.setIndex(idx);
  g.boundingBox = new THREE.Box3(V3(-0.05, -0.05, -0.05), V3(0.05, 0.05, 0.05));
  fxGeos.set(cfg.id, g); return g;
}

function makeFx(cfg, shiny) {
  const P = { ...cfg.pal, ...(shiny ? cfg.shinyPal : {}) };
  const u = {
    uA: { value: new THREE.Vector4() }, // time, power, flare, prism
    uB: { value: new THREE.Vector4() }, // glint, sparkles, ring phase, ring strength
    uS: { value: new THREE.Vector4() }, // front angle, front trail, rear angle, rear trail
    uC1: { value: new THREE.Color(P.fx || P.gem2) }, uC2: { value: new THREE.Color(P.trail) },
  };
  const g = cfg.gem, S = cfg.front, Rr = cfg.rear || cfg.front;
  const mat = shader({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`
attribute vec2 aC; attribute vec4 aI; uniform vec4 uA, uB, uS;
varying vec2 vC; varying vec4 vI; varying float vK; varying vec3 vW;
const float GR = ${f5(g.r)}, GZ = ${f5(g.z + g.h)};
void main(){
  float kind = aI.x, t = uA.x; vC = aC; vI = aI; vK = 1.;
  float S = length(modelMatrix[0].xyz);
  vec3 o = modelMatrix[3].xyz;
  vec3 ax = normalize(modelMatrix[2].xyz);
  vec3 toCam = normalize(cameraPosition-o+vec3(0.,0.,1e-5));
  float facing = dot(ax, toCam);
  vec4 mv;
  if (kind < 1.5) {
    vec3 c = (modelMatrix*vec4(0.,0.,GZ,1.)).xyz;
    float sz;
    if (kind < .5) { sz = GR*(${g.cut ? '2.2+1.2' : '3.+1.8'}*min(uA.z,1.5)); vK = (.4*uA.y+.6*uA.z)*smoothstep(-.2, .45, facing); c += toCam*GR*.6*S; }
    else { sz = ${g.cut ? 'GR*(.7+.8*uB.x)' : 'GR*(.9+.8*uB.x)'}; vK = uB.x*smoothstep(-.1, .4, facing); c += toCam*GR*1.2*S; }
    mv = viewMatrix*vec4(c,1.);
    if (kind > .5) mv.xy += vec2(-.35,.4)*GR*S;
    mv.xy += aC*sz*S; vW = c;
  } else if (kind < 2.5 || kind > 4.5) {
    bool rear = kind > 4.5;
    float ang = rear ? uS.z : uS.x, tr = rear ? uS.w : uS.y;
    float a0 = (rear ? ${f5(Rr.rot)} : ${f5(S.rot)}) - aI.y*${f5(SEG)} + ang;
    float len = clamp(abs(tr)/14., 0., 1.3);
    float a = a0 - sign(tr)*aC.x*len*.95;
    float R = rear ? ${f5(Rr.R)} : ${f5(S.R)};
    float w = mix(.2, .015, pow(aC.x, .8))*R;
    float r = R*.97 - w + aC.y*w;
    vec3 lp = vec3(cos(a)*r, sin(a)*r, rear ? ${f5(Rr.z)} : ${f5(S.z)});
    vW = (modelMatrix*vec4(lp,1.)).xyz; mv = viewMatrix*vec4(vW,1.);
    vK = smoothstep(5., 13., abs(tr));
  } else if (kind < 3.5) {
    float sp = .35+aI.y*.4, ph = t*sp+aI.z*9., l = fract(ph), cyc = floor(ph);
    float a = aI.z*40.+cyc*2.4+l*.8;
    float r = ${f5(S.R)}*(.45+.75*fract(aI.y*7.3+cyc*.37))*(.8+.3*l);
    vec3 lp = vec3(cos(a)*r, sin(a)*r+l*.08, (fract(aI.y*3.1+cyc*.61)-.3)*.3);
    vW = (modelMatrix*vec4(lp,1.)).xyz; mv = viewMatrix*vec4(vW,1.);
    float on = smoothstep(aI.w-.05, aI.w+.05, uB.y);
    float tw = sin(l*3.14159); tw *= .6+.4*sin(t*9.+aI.y*30.);
    vK = on*tw;
    mv.xy += aC*(.035+.035*aI.y)*S*vK*(1.+uA.z*.4);
  } else {
    float ph = fract(uB.z+aI.y);
    float r = mix(GR, ${f5(S.R * 1.15)}, ph);
    vec3 lp = vec3(aC*r, GZ*.8+ph*.12);
    vW = (modelMatrix*vec4(lp,1.)).xyz; mv = viewMatrix*vec4(vW,1.);
    vK = uB.w*sin(ph*3.14159)*(1.-ph*.5);
  }
  gl_Position = projectionMatrix*mv;
}`,
    fragmentShader: /* glsl */`
uniform vec4 uA, uB; uniform vec3 uC1, uC2;
varying vec2 vC; varying vec4 vI; varying float vK; varying vec3 vW;
vec3 hue(float h){ return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); }
void main(){
  if (vK < .003) discard;
  float kind = vI.x, r = length(vC); vec3 c = mix(uC1, hue(uA.x*.35)*.9+.1, uA.w*.75); float a = 0., occ = 0.;
  if (kind < .5) {
    float f = max(1.-r, 0.); a = f*f*f*.8 + f*f*.15; a *= vK*mix(.15, 1., smoothstep(.25, .5, r)); occ = .2;
    c = mix(c, vec3(1.), f*f*.12*min(uA.z,1.))*1.3;
  } else if (kind < 1.5 || (kind > 2.5 && kind < 3.5)) {
    vec2 q = abs(vC);
    float s = max(0., 1.-(sqrt(q.x)+sqrt(q.y)));
    float core = max(1.-r*2.2, 0.);
    a = (smoothstep(0., .35, s)*1.2 + core*core*.8)*vK;
    if (kind > 2.5) c = mix(mix(uC2, uC1, step(.5, vI.y)), hue(vI.z+uA.x*.3), uA.w*.8);
    c = mix(c, vec3(1.), .55)*1.8; occ = .3;
  } else if (kind < 2.5 || kind > 4.5) {
    // bright leading rim fading inward, like a swept blade
    float y = vC.y*.5+.5, along = 1.-vC.x;
    float body = (y*y*.8 + (1.-smoothstep(0., .12, abs(y-.8)))*.6)*(1.-smoothstep(.85, 1., y));
    float streak = .8+.2*sin(vC.y*7.+vI.y*3.);
    a = body*along*along*streak*vK*.85*smoothstep(0., .12, vC.x);
    c = mix(uC2, hue(vC.x*.8+vI.y*.2+uA.x*.5), uA.w*.7)*1.5; occ = .35;
  } else {
    float d = abs(r-.86); a = (1.-smoothstep(0., .045, d))*.9 + (1.-smoothstep(0., .14, d))*.3;
    a *= vK*step(r, 1.); c = mix(c, hue(atan(vC.y, vC.x+1e-5)/6.28318+uA.x*.4), uA.w*.8)*1.6; occ = .3;
  }
  float fogK = 1.-exp(-length(vW-cameraPosition)*uFogDensity*1.1);
  a *= 1.-fogK;
  gl_FragColor = vec4(c*a, clamp(a*occ, 0., 1.));
}`,
  });
  const m = new THREE.Mesh(fxGeo(cfg), mat);
  m.frustumCulled = false; m.raycast = () => {}; m.renderOrder = 6;
  return { mesh: m, u };
}

// ---------- motion ----------
// Kit channels reused for star-specific motion.
const MAP = {
  whirl: 'aux',   // front star spin, rad/s
  prop: 'aux2',   // rear star spin, rad/s
  curl: 'flap',   // arms bend forward (+) or back
  sweep: 'fold',  // arms bend sideways in the star plane
  wave: 'ear',    // travelling wave through the arms
  reach: 'fzL',   // stretch the arms outward
  prism: 'fzR',   // rainbow shift in the core
  pulse: 'by',    // light running out along the arms
  rings: 'bz',    // rings emitted from the core
  sparks: 'fx',   // orbiting sparkles
  glint: 'tCurl', // star glint on the gem
  dim: 'fyL',     // darken the core
  beckon: 'fyR',  // one arm waves
  droop: 'jaw',   // arms sag
  flick: 'bend',  // core flickers
};
const mapPose = (o = {}) => { const r = {}; for (const k in o) r[MAP[k] || k] = o[k]; return r; };
const ZERO = { hy: 0, hz: 0, lean: 0, hp: 0, sq: 0, up: 0, fw: 0, bend: 0, angry: 0, mouth: 0, flap: 0, tLift: 0, tCurl: 0, ear: 0, aux: 0, fz: 0, wag: 0 };
const starClip = (dur, keys, extra) => clip(dur, keys.map(([t, o, e]) => [t, mapPose(o), e]), extra);

class Spinner {
  constructor(period) { this.a = 0; this.v = 0; this.goal = null; this.period = period; }
  step(target, dt) {
    if (dt <= 0) return;
    if (Math.abs(target) > 0.4) { this.goal = null; this.v = damp(this.v, target, 9, dt); this.a += this.v * dt; return; }
    const P = this.period;
    if (this.goal === null) {
      const ahead = this.a + this.v * 0.22;
      this.goal = Math.abs(this.v) > 3 ? (this.v > 0 ? Math.ceil(ahead / P - 0.15) : Math.floor(ahead / P + 0.15)) * P : Math.round(ahead / P) * P;
    }
    const n = Math.ceil(dt / 0.01), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += ((this.goal - this.a) * 60 - this.v * 11) * h; this.a += this.v * h; }
    if (Math.abs(this.goal) > TAU * 4 && Math.abs(this.goal - this.a) < 0.01) { const s = Math.round(this.goal / TAU) * TAU; this.a -= s; this.goal -= s; }
  }
}
class Spring { constructor(k, c) { this.x = 0; this.v = 0; this.k = k; this.c = c; } step(t, dt) { const n = Math.ceil(dt / 0.012), h = dt / Math.max(n, 1); for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } }

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = V3(), _w = V3(), _m = new THREE.Matrix4(), ZA = V3(0, 0, 1);

/** Default star choreography. `two` marks a body with an independent rear star. */
function starClips({ two = false, sp = 1 } = {}) {
  const W = (v) => (two ? { whirl: v * 0.75 * sp, prop: -v * 1.2 } : { whirl: v * sp });
  const PR = two ? 1 : 0;
  const wind = { z: -0.12, y: -0.03, tilt: -0.3, roll: 0.5, curl: 0.35, sq: 0.08, glow: 0.4, ...W(-5) };
  const hitS = { z: 0.2, y: 0.06, tilt: 0.4, roll: -0.2, curl: -0.15, sweep: -0.15, reach: 0.5, glow: 0.7, sparks: 0.6, ...W(26) };
  const inhale = { z: -0.1, y: 0.03, tilt: -0.3, curl: 0.5, reach: -0.6, glow: 0.7, pulse: 0.8, prism: PR * 0.6, sparks: 0.5, ...(two ? { prop: -14 } : {}) };
  const fire = { z: -0.02, y: 0.02, tilt: -0.12, curl: -0.45, reach: 1, glow: 1.6, rings: 1, pulse: 1, prism: PR, sparks: 1, glint: 1, shake: 0.4, ...(two ? { prop: -22 } : { whirl: 0 }) };
  const fire2 = { ...fire, z: 0.04, tilt: 0.08, curl: -0.3, glow: 0.9, glint: 0, shake: 0.25 };
  const hurt = { z: -0.16, y: 0.03, tilt: -0.5, roll: 0.4, spin: 0.35, curl: -0.6, sq: 0.12, flick: 1, hurt: 1, droop: 0.4 };
  const ko = { down: 1, dim: 1, droop: 1, roll: 0.4, curl: 0 };
  const guard = { z: -0.05, curl: 0.9, reach: -0.8, tilt: 0.12, glow: 0.35, pulse: 0.5, shake: 0.15 };
  const up = { y: 0.16, curl: -0.3, reach: 0.6, wave: 1, glow: 0.8, sparks: 1, glint: 0.8, prism: PR * 0.8, ...W(14) };
  const dn = { y: -0.03, curl: 0.3, sq: 0.1, glow: 0.5, sparks: 1, prism: PR * 0.6, ...W(6) };
  const clips = {
    intro: starClip(1.2, [
      [0, { y: 0.25, tilt: 0.9, curl: 0.6, reach: -1, dim: 0.8, ...W(30) }],
      [0.3, { y: 0.08, tilt: 0.3, curl: 0.2, glow: 0.5, sparks: 0.8, prism: PR, ...W(22) }, 'out'],
      [0.5, { y: 0.1, tilt: -0.15, curl: -0.45, reach: 1, glow: 1.5, glint: 1, rings: 1, pulse: 1, sparks: 1, prism: PR }, 'back'],
      [0.75, { y: 0.05, tilt: -0.08, curl: -0.2, reach: 0.4, glow: 0.7, pulse: 0.6, sparks: 0.6, prism: PR * 0.6, wave: 0.6 }],
      [1, {}]]),
    attack: starClip(0.8, [[0, {}], [0.25, wind, 'out'], [0.42, hitS, 'snap'], [0.68, { ...hitS, z: 0.14, glow: 0.6, ...W(18) }], [0.85, { z: 0.03, curl: 0.1 }], [1, {}]]),
    shoot: starClip(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, fire, 'snap'], [0.75, fire2], [1, {}]]),
    charge: starClip(1.1, [[0, {}], [0.25, { y: -0.04, curl: 0.45, reach: -0.5, glow: 0.5, pulse: 0.6, shake: 0.3, sparks: 0.5, prism: PR * 0.4, ...W(8) }, 'out'],
      [0.85, { y: 0.06, curl: 0.3, glow: 1.3, pulse: 1, rings: 0.8, shake: 0.8, sparks: 1, prism: PR, ...W(24) }], [1, { y: 0.04, glow: 1, prism: PR * 0.5, ...W(10) }]]),
    hit: starClip(0.6, [[0, { ...hurt, sq: 0.16 }], [0.2, hurt, 'out'], [0.5, { z: -0.04, tilt: 0.12, roll: -0.15, curl: 0.25, flick: 0.5 }], [0.75, { roll: 0.06, curl: -0.05 }], [1, {}]], { scaled: true }),
    faint: starClip(1.1, [[0, hurt], [0.2, { ...hurt, flick: 1, dim: 0.3 }, 'out'], [0.42, { y: 0.03, roll: -0.3, tilt: -0.2, droop: 0.7, dim: 0.6, flick: 1 }],
      [0.72, { ...ko, dim: 0.9 }, 'in'], [0.82, { ...ko, y: 0.05, down: 0.97, dim: 0.7 }, 'out'], [0.92, ko, 'in'], [1, ko]], { hold: true }),
    guard: starClip(0.9, [[0, {}], [0.2, { ...guard, glint: 1, glow: 1 }, 'back'], [0.75, guard], [1, {}]]),
    happy: starClip(1.5, [[0, {}], [0.1, { ...dn, ...W(0) }, 'out'], [0.28, up, 'out'], [0.45, dn, 'in'], [0.62, { ...up, tilt: -0.2 }, 'out'], [0.8, { ...dn, ...W(0), roll: 0.15 }], [1, {}]]),
    taunt: starClip(1.3, [[0, {}], [0.15, { x: 0.08, roll: -0.35, spin: 0.4, beckon: 1, glow: 0.6, glint: 1 }, 'back'], [0.35, { x: 0.08, roll: -0.3, spin: 0.3, beckon: 1, flick: 0.6, glow: 0.8 }],
      [0.55, { x: -0.08, roll: 0.35, spin: -0.4, wave: 1, glow: 0.6, ...(two ? { prop: 16 } : { whirl: -12 }) }, 'io'], [0.75, { x: -0.05, roll: 0.25, spin: -0.3, wave: 1, glow: 0.9, glint: 1, rings: 0.6, prism: PR }], [1, {}]]),
  };
  const fast = {
    attack: starClip(0.6, [[0, { ...wind, ...W(10) }], [0.25, hitS, 'snap'], [0.6, { ...hitS, z: 0.14, glow: 0.6, ...W(18) }], [0.85, { z: 0.03 }], [1, {}]]),
    shoot: starClip(0.8, [[0, inhale], [0.15, fire, 'snap'], [0.7, fire2], [1, {}]]),
  };
  const sky = { tilt: -0.75, y: 0.08, curl: -0.2 };
  const fidgets = [
    // signalling the night sky
    starClip(3.2, [[0, {}], [0.2, sky], [0.28, { ...sky, glow: 1.4, rings: 1, prism: PR }], [0.36, { ...sky, dim: 0.6 }], [0.44, { ...sky, glow: 1.4, rings: 1, prism: PR }], [0.52, { ...sky, dim: 0.6 }],
      [0.62, { ...sky, glow: 1.6, rings: 1, pulse: 1, glint: 1, sparks: 1, prism: PR, reach: 0.5 }], [0.78, { ...sky, glow: 0.5, sparks: 0.6 }], [1, {}]]),
    starClip(2.0, [[0, {}], [0.2, { roll: 0.3, curl: 0.3, y: -0.03 }], [0.4, { y: 0.12, curl: -0.3, glow: 0.8, sparks: 0.8, ...W(16) }, 'out'], [0.65, { y: 0.08, glow: 0.6, sparks: 0.6, ...W(12) }], [0.8, { glint: 1 }], [1, {}]]),
    starClip(2.4, [[0, {}], [0.2, { roll: 0.25, wave: 1.2, beckon: 1, glow: 0.4 }], [0.5, { roll: -0.25, wave: 1.2, beckon: 1, glow: 0.6, prism: PR * 0.7 }], [0.8, { roll: 0.1, wave: 0.8, glow: 0.3 }], [1, {}]]),
  ];
  return {
    clips, fast, fidgets,
    battle: mapPose({ ...ZERO, tilt: 0.06, curl: 0.08, glow: 0.25, pulse: 0.15, ...(two ? { prop: -1.6 } : {}) }),
    windup: mapPose({ ...ZERO, z: -0.1, tilt: -0.25, curl: 0.35, glow: 0.4, ...W(-6) }),
    strike: mapPose({ ...ZERO, z: 0.12, tilt: 0.35, curl: -0.2, glow: 0.8, ...W(20) }),
  };
}

function makeRig(S, name, bones, a0, a1, soft) {
  const hub = bones.length; bones.push([name, 'core', [0, 0, S.z]]);
  const arms = [];
  for (let k = 0; k < 5; k++) {
    const p0 = S.at(k, a0, 0, S.mid(a0)), p1 = S.at(k, a1, 0, S.mid(a1)), i = bones.length;
    bones.push([`${name}${k}a`, name, p0.toArray()], [`${name}${k}b`, `${name}${k}a`, p1.toArray()]);
    arms.push([i, i + 1]);
  }
  return { S, hub, arms, a0, a1, soft };
}

/**
 * cfg: { id, size, hover, cy, front, rear?, gem:{r,h,z,sy,cut}, coreR, spillZ, pal, shinyPal,
 *        build(M, api), motion, anim }
 */
export function starCreature(cfg) {
  cfg.shinyPal = flatShiny(cfg.pal, cfg.shinyPal, cfg.id, 'body');
  const bones = [['root', null, [0, -cfg.cy, 0]], ['core', 'root', [0, 0, 0]]];
  const rigs = [makeRig(cfg.front, 'f', bones, ...(cfg.flex || [0.27, 0.37, 0.05]))];
  if (cfg.rear) rigs.push(makeRig(cfg.rear, 'b', bones, ...(cfg.flexRear || cfg.flex || [0.27, 0.37, 0.05])));
  let built = null;
  const geometry = () => {
    if (built) return built;
    const M = new Mesh(); M.off.set(0, cfg.cy, 0);
    const api = {
      rigs, BODY, GOLD, GEM, REAR,
      star: (i, o) => buildStar(M, rigs[i].S, rigs[i], i ? REAR : BODY, o),
      weight: (i, k, p) => { const [x, y] = rigs[i].S.dir(k); return armWeights(rigs[i].S, rigs[i], k, p.x * x + p.y * y); },
      bind: (i) => { M.bone = rigs[i].hub; },
    };
    api.bind(0); cfg.build(M, api);
    return (built = M.build());
  };
  const mo = { flex: 1, move: 14, idleWave: 0.06, ...cfg.motion };
  const A = cfg.anim || starClips({ two: !!cfg.rear });
  const top = cfg.cy + cfg.front.R;

  // Probe points used to keep the body above the floor.
  const probes = [];
  for (const r of rigs) for (let k = 0; k < 5; k++) probes.push([r.arms[k][1], r.S.at(k, r.S.R, 0, r.S.mid(r.S.R))]);
  probes.push([1, V3(0, 0, cfg.gem.z + cfg.gem.h)]);
  const last = rigs[rigs.length - 1].S; probes.push([1, V3(0, 0, last.surf(0, 0, -1))]);

  function attach(ctx) {
    const { geo, hull } = geometry(), mesh = ctx.mesh;
    mesh.material.dispose();
    const mat = starMaterial(cfg, ctx.shiny, ctx.u); mesh.material = mat; mesh.geometry = geo;
    mesh.boundingBox = geo.boundingBox.clone(); mesh.boundingSphere = new THREE.Sphere(V3(0, cfg.cy, 0), cfg.front.R * 1.8);
    const line = ctx.pivot.children.find((c) => c !== mesh && c.isSkinnedMesh);
    let lm = null;
    if (line) { lm = hullMaterial(cfg, ctx.shiny); line.material = lm; line.geometry = hull; line.boundingBox = mesh.boundingBox; line.boundingSphere = mesh.boundingSphere; }
    const fx = makeFx(cfg, ctx.shiny); ctx.B.core.add(fx.mesh);
    ctx.star = {
      mat, fx, f: new Spinner(cfg.rear ? SEG : TAU), b: new Spinner(SEG), wave: Math.random() * 6, ph: 0, ring: 0, glintT: 1 + Math.random() * 3, glint: 0, sheen: -3,
      lag: new Spring(90, 9), sway: new Spring(70, 8), prev: V3(), init: false, power: 1, flare: 0, prism: 0, sparks: 0, beat: Math.random() * 3, lift: 0,
      arms: rigs.map((r) => r.arms.map(([i, j], k) => { const [x, y] = r.S.dir(k); return { a: ctx.bones[i], b: ctx.bones[j], axis: V3(-y, x, 0), x, y, k }; })),
      probes: probes.map(([i, p]) => [ctx.bones[i], p.clone().add(V3(0, cfg.cy, 0)).sub(ctx.bones[i].userData.bind)]),
    };
    return {
      flash(col, v) { fx.mesh.visible = v < 1.5; },
      dispose() { mat.dispose(); lm?.dispose(); fx.mesh.material.dispose(); },
    };
  }

  function pose(ctx) {
    const st = ctx.star; if (!st) return;
    const { o, B, t, dt, mv, bat, pivot } = ctx, g = (k) => o[MAP[k]];
    const down = clamp(o.down, 0, 1), alive = 1 - down;
    const acting = ctx.clip && ctx.clip !== 'fidget' ? 1 : 0;

    // spin
    const mvS = smooth(0.15, 0.7, mv) * (1 - acting) * alive;
    let wf = g('whirl'), wb = g('prop');
    if (cfg.rear) wb += -mo.move * mvS; else wf += mo.move * mvS;
    if (ctx.clip === 'intro' && ctx.k === 0) { st.f.v = wf; st.b.v = wb; st.f.goal = st.b.goal = null; }
    st.f.step(wf * alive, dt); st.b.step(wb * alive, dt);

    // body placement, rotating about the core
    const sh = o.shake * 0.006;
    const idle = alive * (1 - mv);
    const pitch = o.tilt + o.lean * 0.5 + o.hp * 0.5 + Math.sin(t * 1.3) * 0.05 * idle + (mo.lean ?? 0.25) * mv * (1 - acting);
    const yaw = o.spin + o.hyaw * 0.6 + o.twist * 0.5 + Math.sin(t * 0.7) * 0.12 * idle * (1 - bat * 0.6);
    const roll = o.roll + o.side + o.hr + Math.sin(t * 0.9 + 1) * 0.06 * idle;
    const fall = smooth(0, 1, down);
    _e.set(lerp(pitch, -Math.PI / 2 + 0.06, fall), yaw * alive, roll, 'YXZ');
    _q.setFromEuler(_e);
    const core = B.core;
    core.quaternion.copy(_q);
    const sq = clamp(o.sq, -0.3, 0.3) * 0.6;
    pivot.rotation.set(0, 0, 0); pivot.scale.set(1, 1, 1); pivot.position.set(0, 0, 0);
    core.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
    const hoverY = cfg.hover + o.y * (1 - fall * 0.5);
    core.position.set(o.x + o.hx + Math.sin(t * 71) * sh, lerp(cfg.cy + hoverY, cfg.rest ?? 0.12, fall) + o.y * fall * 0.5 + Math.sin(t * 83) * sh * 0.5, o.z + o.hz);

    // follow-through from body motion
    if (!st.init) { st.prev.copy(core.position); st.init = true; }
    if (dt > 0) { _v.subVectors(core.position, st.prev).divideScalar(dt).clampLength(0, 5); st.lag.v -= _v.z * dt * 6; st.sway.v += _v.y * dt * 5; st.prev.copy(core.position); }
    const lag = clamp(st.lag.step(0, dt), -0.4, 0.4), sway = clamp(st.sway.step(0, dt), -0.4, 0.4);

    B.f.rotation.set(0, 0, st.f.a);
    if (B.b) B.b.rotation.set(0, 0, st.b.a);

    st.wave += dt * (2.2 + Math.abs(g('wave')) * 5 + bat);
    const waveA = (mo.idleWave + g('wave') * 0.22 + mv * 0.05) * alive;
    const reach = 1 + clamp(g('reach'), -1.5, 1.5) * 0.07;
    st.arms.forEach((arms, ri) => {
      const sp = ri ? st.b : st.f, lim = ri ? (mo.rearFlex ?? [-0.3, 0.05]) : (mo.frontFlex ?? [-0.6, 0.8]);
      const drag = clamp(-sp.v / 20, -1, 1) * 0.12;
      for (const A2 of arms) {
        const k = A2.k, stiff = (!ri && mo.stiff?.[k]) || 1;
        const wv = Math.sin(st.wave - k * SEG * 2 + ri * 1.3) * waveA;
        let c = g('curl') * 0.4 + wv + lag * 0.8 + (ri ? 0 : mv * -0.15 * (1 - acting));
        if (!ri && k === 4) c += g('beckon') * (0.35 + 0.4 * Math.sin(t * 11));
        // world-down sag expressed in the arm's frame
        const ang = sp.a + roll, wy = A2.x * Math.sin(ang) + A2.y * Math.cos(ang), wx = A2.x * Math.cos(ang) - A2.y * Math.sin(ang);
        let s = g('sweep') * 0.5 * (ri ? -1 : 1) + drag + Math.cos(st.wave * 0.8 - k * 1.9) * waveA * 0.5;
        s += (-g('droop') * 0.3 * (1 - fall) - sway * 0.5) * wx;
        if (!ri && k === 4) s += g('beckon') * 0.25 * Math.sin(t * 11 + 1);
        c += g('droop') * 0.25 * (1 - fall) * (0.5 + 0.5 * wy);
        c = clamp(c * mo.flex * stiff, lim[0], lim[1]); s = clamp(s * mo.flex * stiff, -0.35, 0.35);
        // rotating about `axis` by -c carries the tip toward +Z
        A2.a.quaternion.setFromAxisAngle(A2.axis, -c * 0.55).premultiply(_q2.setFromAxisAngle(ZA, s * 0.5));
        A2.b.quaternion.setFromAxisAngle(A2.axis, -c * 0.6).premultiply(_q2.setFromAxisAngle(ZA, s * 0.6));
        A2.a.scale.setScalar(lerp(1, reach, stiff));
      }
    });

    // keep every tip above the floor
    core.updateMatrixWorld(true);
    _m.copy(pivot.matrixWorld).invert();
    let low = 1e9;
    for (const [b, p] of st.probes) { _w.copy(p).applyMatrix4(b.matrixWorld).applyMatrix4(_m); low = Math.min(low, _w.y); }
    const need = Math.max(0, 0.025 - low);
    st.lift = need > st.lift ? need : damp(st.lift, need, 12, dt);
    core.position.y += st.lift;

    // core light
    st.beat += dt * (0.55 + bat * 0.5);
    const bp = st.beat % 1, beat = Math.exp(-((bp - 0.1) ** 2) / 0.004) + 0.6 * Math.exp(-((bp - 0.28) ** 2) / 0.005);
    const fl = clamp(g('flick'), 0, 1), flick = fl * (Math.sin(t * 47) * Math.sin(t * 29) > 0 ? 0.85 : -0.3);
    const pw = Math.max(0, (0.85 + beat * 0.3 + bat * 0.1) * (1 - clamp(g('dim'), 0, 1)) * (1 - flick));
    st.power = dt > 0 ? damp(st.power, pw, 30, dt) : pw;
    st.flare = damp(st.flare, Math.max(0, o.glow), 18, dt);
    st.prism = damp(st.prism, clamp(g('prism'), 0, 1), 6, dt);
    st.sparks = damp(st.sparks, clamp(g('sparks') + (mo.sparks ?? 0.12) + bat * 0.1, 0, 1.1) * alive, 5, dt);
    st.ph += dt * (0.8 + st.flare); st.ring += dt * 1.8;
    st.glintT -= dt;
    if (st.glintT < 0) { st.glintT = 2.5 + Math.random() * 3.5; st.glint = 1; st.sheen = -1.6; }
    st.glint = Math.max(0, st.glint - dt * 2.2); st.sheen = Math.min(3, st.sheen + dt * 5);
    const gl = Math.max(Math.sin(st.glint * Math.PI) * 0.8, g('glint')) * alive;

    const u = st.mat.userData.u;
    u.uCore.value.set(st.power, st.flare, st.prism, t);
    u.uCore2.value.set(st.ph, clamp(g('pulse'), 0, 1.5) * alive, st.sheen > 2.5 ? 9 : st.sheen, clamp(o.hurt, 0, 1) * (0.5 + 0.5 * Math.sin(t * 40)));
    B.f.updateMatrixWorld(true);
    u.uAxis.value.setFromMatrixColumn(B.f.matrixWorld, 2).normalize(); u.uRight.value.setFromMatrixColumn(B.f.matrixWorld, 0).normalize();
    const F = st.fx.u;
    F.uA.value.set(t, st.power * (0.6 + beat * 0.5), st.flare, st.prism);
    F.uB.value.set(gl, st.sparks, st.ring, clamp(g('rings'), 0, 1.5));
    F.uS.value.set(st.f.a, st.f.v, st.b.a, st.b.v);
  }

  const mod = creature({
    id: cfg.id, size: cfg.size, hover: cfg.hover, height: top, center: cfg.cy, radius: cfg.radius || cfg.front.R * 0.8,
    base: cfg.pal.body, ownShiny: true, res: 0.02, tris: 100, mouthBone: 'core', mouthAt: [0, cfg.cy, cfg.gem.z + cfg.gem.h + 0.04],
    build(S) {
      for (const [n, par, p] of bones.slice(1)) S.bone(n, par, [p[0], p[1] + cfg.cy, p[2]]);
      S.ball([0, cfg.cy, 0], 0.08, { bone: 'core' }); // placeholder; the real mesh is generated at load
    },
    attach,
    anim: { plan: 'float', fall: 'drop', fallRoll: 0, bob: 0.04, energy: 0, ...A, pose },
  });
  return { ...mod, preload: () => mod.preload().then(() => { geometry(); }) };
}
