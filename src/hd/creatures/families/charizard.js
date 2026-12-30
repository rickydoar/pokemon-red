import * as THREE from 'three';
import { clamp, lerp, smooth, damp } from '../../../core.js';
import { creature, clip } from '../kit/index.js';
import { makeFlame } from '../charmander/flame.js';

// Shared sculpting, skinning, face shading and animation for Charmeleon and Charizard.
// The kit bakes the body; everything it cannot express (a hinged jaw, custom skin weights,
// membrane wings, the tail flame) is layered on in attach().

const V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const f = (v) => (+v).toFixed(5);
const g3 = (a) => `vec3(${f(a[0] ?? a.x)},${f(a[1] ?? a.y)},${f(a[2] ?? a.z)})`;
const g2 = (a, b) => `vec2(${f(a)},${f(b)})`;

// ---------------------------------------------------------------- sculpting

/** Frame for a hand or foot: F forward, S across, U up (back of the hand). */
export function frame(o, fwd, up = [0, 1, 0]) {
  const F = norm(fwd), S = norm(cross(up, F)), U = cross(F, S);
  return { o, F, S, U, at: (s, u, w) => add(add(add(o, S, s), U, u), F, w), dir: (s, u, w) => norm(add(add(mul(S, s), U, u), F, w)) };
}

/** Curved claw. `down` is the direction the tip hooks toward. */
export function claw(S, base, dir, down, len, r, bone, o = {}) {
  const d = norm(dir), dn = norm(add(down, d, -dot(down, d))), hook = o.hook ?? 0.3;
  const tip = add(add(base, d, len), dn, len * hook);
  S.spike(add(base, d, -r * 0.8), tip, r, { bone, bend: mul(dn, -len * hook * 0.35), color: 'claw', pow: 1.5, nu: o.nu || 8, seg: o.seg || 5, normal: mul(dn, -1), r1: 0.0008 });
}

/** Samples a tail spline in the YZ plane. */
function tailPath(pts, radii, n = 14) {
  const c = new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal'), out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, k = Math.min(pts.length - 1.0001, t * (pts.length - 1)), j = Math.floor(k);
    const p = c.getPoint(t), d = c.getTangent(Math.min(t, 0.999));
    out.push({ y: p.y, z: p.z, r: lerp(radii[j], radii[j + 1], k - j), u: t, ty: d.y, tz: d.z });
  }
  return out;
}

// ---------------------------------------------------------------- mouth geometry (shared by JS and GLSL)

// The mouth line runs around a vertical axis inside the head. `sx` stretches x so a long snout
// spreads evenly over the parameter.
function mouthModel(M) {
  const sx = M.sx ?? 1, end = M.end, band = M.band ?? 0.005;
  const ang = (x, z) => Math.atan2(Math.abs(x) * sx, z - M.cz + 1e-6);
  const yAt = (a) => { const t = clamp(a / end, 0, 1.3); return M.y + (M.smile || 0) * t * t + (M.hook || 0) * smooth(0.7, 1, t); };
  const jawW = (x, y, z) => {
    const a = ang(x, z), s = y - yAt(a);
    const open = 1 - smooth(end * 0.9, end * 1.1, a);
    const b = lerp(M.soft ?? 0.02, band, open);
    const below = clamp(0.5 - s / (2 * b), 0, 1);
    const front = 1 - smooth(end * (M.hold ?? 0.35), end * 0.95, a);
    const low = smooth(M.low[0], M.low[1], y);
    return below * front * Math.max(low, M.chinZ ? smooth(M.chinZ[0], M.chinZ[1], z) : 0);
  };
  return { ...M, sx, band, ang, yAt, jawW };
}

const mouthGLSL = (M) => /* glsl */`
const float MCZ=${f(M.cz)}, MY0=${f(M.y)}, MEND=${f(M.end)}, MB=${f(M.band)}, MSX=${f(M.sx)};
float zMouthA(vec3 p){ return atan(abs(p.x)*MSX, p.z-MCZ+1e-6); }
float zMouthY(float a){ float t = clamp(a/MEND,0.,1.3); return MY0+${f(M.smile || 0)}*t*t+${f(M.hook || 0)}*smoothstep(.7,1.,t); }
`;

// ---------------------------------------------------------------- geometry refinement

class Mesh {
  constructor(geo) {
    const g = geo.attributes, n = g.position.count;
    this.n = n;
    this.pos = Array.from(g.position.array); this.nor = Array.from(g.normal.array);
    this.aux = Array.from(g.aAux.array); this.p0 = Array.from(g.aP0.array); this.p1 = Array.from(g.aP1.array);
    this.w = new Array(n);
    for (let i = 0; i < n; i++) {
      const w = new Map();
      for (let k = 0; k < 4; k++) { const v = g.skinWeight.array[i * 4 + k]; if (v) { const b = g.skinIndex.array[i * 4 + k]; w.set(b, (w.get(b) || 0) + v / 255); } }
      this.w[i] = w;
    }
    this.idx = Array.from(geo.index.array);
  }
  mid(a, b, t) {
    const i = this.n++;
    for (let k = 0; k < 3; k++) { this.pos.push(lerp(this.pos[a * 3 + k], this.pos[b * 3 + k], t)); this.nor.push(lerp(this.nor[a * 3 + k], this.nor[b * 3 + k], t)); }
    for (const arr of [this.aux, this.p0, this.p1]) for (let k = 0; k < 4; k++) arr.push(Math.round(lerp(arr[a * 4 + k], arr[b * 4 + k], t)));
    const w = new Map();
    for (const [k, v] of this.w[a]) w.set(k, v * (1 - t));
    for (const [k, v] of this.w[b]) w.set(k, (w.get(k) || 0) + v * t);
    this.w.push(w);
    return i;
  }
  vert(p, n, w, { ao = 1, kind = 0, u = 0, v = 0, side = 0 } = {}) {
    const i = this.n++;
    this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]);
    this.aux.push(Math.round(clamp(ao, 0, 1) * 255), 0, kind, Math.round(clamp(side, 0, 1) * 255));
    this.p0.push(255, 255, 255, 255);
    this.p1.push(Math.round(clamp(u, 0, 1) * 255), Math.round(clamp(v, 0, 1) * 255), 255, 255);
    this.w.push(w);
    return i;
  }
  /** Adds a triangle wound to agree with its vertex normals. */
  tri(a, b, c) {
    const P = this.pos, N = this.nor;
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
    const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    const d = (uy * vz - uz * vy) * (N[a * 3] + N[b * 3] + N[c * 3]) + (uz * vx - ux * vz) * (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) + (ux * vy - uy * vx) * (N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]);
    if (d < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
}

function splitIso(m, field, region, y0, y1) {
  const P = m.pos, val = new Float32Array(m.n);
  for (let i = 0; i < m.n; i++) {
    const y = P[i * 3 + 1];
    let v = y < y0 ? -1 : y > y1 ? 1 : field(P[i * 3], y, P[i * 3 + 2]); if (Math.abs(v) < 1e-5) v = 1e-5; val[i] = v;
  }
  const key = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a);
  const want = new Set(), cut = new Map(), I = m.idx;
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i], b = I[i + 1], c = I[i + 2];
    const s = (val[a] < 0) + (val[b] < 0) + (val[c] < 0); if (s === 0 || s === 3) continue;
    if (!region((P[a * 3] + P[b * 3] + P[c * 3]) / 3, (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3, (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3, a)) continue;
    for (let k = 0; k < 3; k++) { const u = I[i + k], v = I[i + (k + 1) % 3]; if ((val[u] < 0) !== (val[v] < 0)) want.add(key(u, v)); }
  }
  const mid = (a, b) => { const k = key(a, b); let r = cut.get(k); if (r === undefined) { r = m.mid(a, b, clamp(val[a] / (val[a] - val[b]), 0.04, 0.96)); cut.set(k, r); } return r; };
  const out = [];
  for (let i = 0; i < I.length; i += 3) {
    const t = [I[i], I[i + 1], I[i + 2]];
    const c = [want.has(key(t[0], t[1])), want.has(key(t[1], t[2])), want.has(key(t[2], t[0]))];
    const n = c[0] + c[1] + c[2];
    if (n === 0 || n === 3) { out.push(t[0], t[1], t[2]); continue; }
    if (n === 2) {
      let k = 0; while (!(c[k] && c[(k + 2) % 3])) k++;
      const a = t[k], b = t[(k + 1) % 3], d = t[(k + 2) % 3], ab = mid(a, b), ad = mid(a, d);
      out.push(a, ab, ad, ab, b, d, ab, d, ad);
    } else {
      let k = 0; while (!c[k]) k++;
      const a = t[k], b = t[(k + 1) % 3], d = t[(k + 2) % 3], ab = mid(a, b);
      out.push(a, ab, d, ab, b, d);
    }
  }
  m.idx = out;
}

// Laplacian smoothing of skin weights over the body, which removes the hard seams the
// per-primitive weights leave where unrelated bones meet.
function smoothWeights(m, nb, count, iters) {
  // compact to the bones that carry weight
  const map = new Int32Array(nb).fill(-1), used = [];
  for (let i = 0; i < count; i++) for (const b of m.w[i].keys()) if (map[b] < 0) { map[b] = used.length; used.push(b); }
  const K = used.length;
  let W = new Float32Array(count * K), T = new Float32Array(count * K);
  for (let i = 0; i < count; i++) for (const [b, v] of m.w[i]) W[i * K + map[b]] = v;
  const deg = new Int32Array(count + 1), I = m.idx;
  for (let i = 0; i < I.length; i++) if (I[i] < count) deg[I[i] + 1]++;
  for (let i = 0; i < count; i++) deg[i + 1] += deg[i];
  const fill = deg.slice(0, count), adj = new Int32Array(deg[count]);
  for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = I[i + k]; if (a < count) adj[fill[a]++] = I[i + (k + 1) % 3]; }
  // active bone range per vertex keeps the inner loop short
  const lo = new Int32Array(count).fill(K), hi = new Int32Array(count).fill(-1);
  for (let i = 0; i < count; i++) for (let b = 0; b < K; b++) if (W[i * K + b] > 0) { if (b < lo[i]) lo[i] = b; hi[i] = b; }
  const lo2 = new Int32Array(count), hi2 = new Int32Array(count);
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < count; i++) {
      const o = i * K, s = deg[i], e = deg[i + 1], d = e - s;
      let l = lo[i], h = hi[i];
      for (let j = s; j < e; j++) { const a = adj[j]; if (lo[a] < l) l = lo[a]; if (hi[a] > h) h = hi[a]; }
      lo2[i] = l; hi2[i] = h;
      const self = d ? 0.4 : 1, inv = d ? 0.6 / d : 0;
      for (let b = l; b <= h; b++) T[o + b] = W[o + b] * self;
      for (let j = s; j < e; j++) { const a = adj[j], q = a * K; for (let b = lo[a], z = hi[a]; b <= z; b++) T[o + b] += W[q + b] * inv; }
    }
    [W, T] = [T, W]; lo.set(lo2); hi.set(hi2);
  }
  for (let i = 0; i < count; i++) {
    const w = new Map();
    for (let b = lo[i]; b <= hi[i]; b++) { const v = W[i * K + b]; if (v > 0.004) w.set(used[b], v); }
    m.w[i] = w;
  }
}

function toGeometry(m, geo) {
  const n = m.n, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const e = [...m.w[i]].sort((a, b) => b[1] - a[1]).slice(0, 4);
    let tot = 0; for (const [, v] of e) tot += v;
    let acc = 0;
    e.forEach(([b, v], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = Math.round((v / tot) * 255); acc += sw[i * 4 + k]; });
    sw[i * 4] = clamp(sw[i * 4] + 255 - acc, 0, 255);
  }
  const nor = new Float32Array(m.nor);
  for (let i = 0; i < n * 3; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.pos), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('aAux', new THREE.BufferAttribute(new Uint8Array(m.aux), 4, true));
  geo.setAttribute('aP0', new THREE.BufferAttribute(new Uint8Array(m.p0), 4, true));
  geo.setAttribute('aP1', new THREE.BufferAttribute(new Uint8Array(m.p1), 4, true));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(m.idx), 1));
  geo.computeBoundingBox(); geo.computeBoundingSphere();
}

/** Tube along a polyline with one weight map per ring, for runtime parts. */
export function tubeMesh(m, pts, radii, weights, up, kind, nu = 8) {
  const rows = [], n = pts.length;
  for (let j = 0; j < n; j++) {
    const T = norm(sub(pts[Math.min(n - 1, j + 1)], pts[Math.max(0, j - 1)]));
    let S = cross(up, T); if (Math.hypot(...S) < 1e-5) S = cross([1, 0, 0], T); S = norm(S); up = cross(T, S);
    const row = [];
    for (let i = 0; i < nu; i++) {
      const a = (i / nu) * Math.PI * 2, d = add(mul(S, Math.cos(a)), up, Math.sin(a));
      row.push(m.vert(add(pts[j], d, radii[j]), d, weights[j] || weights, { kind }));
    }
    rows.push(row);
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < nu; i++) { const k = (i + 1) % nu; m.quad(rows[j][i], rows[j][k], rows[j + 1][k], rows[j + 1][i]); }
}

export const KIND = { claw: 60, spar: 120, wing: 180 };

// ---------------------------------------------------------------- shading

function eyeFrame(n) {
  const N = V(n).normalize(), R = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), N).normalize();
  return { N, R, U: new THREE.Vector3().crossVectors(N, R) };
}

// Angular, heavy-lidded eye. e.x points away from the nose.
function eyeGLSL(E) {
  const F = eyeFrame(E.n), w = E.w, h = E.h;
  return /* glsl */`{
    vec3 ed = q-${g3(E.at)}; vec2 e = vec2(dot(ed,${g3(F.R)}), dot(ed,${g3(F.U)}))/${f(w)};
    if (abs(dot(ed,${g3(F.N)}))<${f(E.depth || w * 1.6)} && length(e)<2.6) {
      const float H=${f(h / w)};
      float blink=uEye.x, angry=uEye.y, happy=uEye.z, hurt=uEye.w, wide=uEye2.z;
      float bl = 1.-smoothstep(0.,.8,length((e-vec2(.3,-H-0.55))*vec2(.7,1.5)));
      col = mix(col, vec3(1.,.18,.14), bl*.35*uFace.y);
      e /= 1.+wide*.08;
      float ux = clamp(e.x,-1.3,1.3), bow = max(1.-ux*ux,0.);
      // resting lids: a straight, slanted brow over a rounded lower lid
      float brow = H*(${f(E.brow ?? 0.35)} + ${f(E.slant ?? 0.55)}*ux) + H*${f(E.arch ?? 0.12)}*bow;
      brow += H*(wide*.45 - angry*(.42-.3*ux));
      float low = -H*(${f(E.low ?? 0.75)}) + H*${f(E.lowSlant ?? 0.15)}*ux + H*${f(E.lowBow ?? 0.55)}*ux*ux;
      low += H*(angry*.12+happy*.3);
      float outer = cEll(e-vec2(${f(E.ox ?? -0.1)},0.), vec2(${f(E.rx ?? 1.12)}, H*${f(E.ry ?? 1.5)}));
      float closeY = -H*.35 + H*.2*ux - H*.12*bow;
      float top = mix(brow, closeY, blink), bot = mix(low, closeY, blink);
      float lid = max(e.y-top, bot-e.y);
      float ap = -cSmin(-outer, -lid, .12);
      float vis = (1.-smoothstep(.35,.6,max(happy,hurt)))*(1.-smoothstep(.86,1.,blink));
      float inside = zFill(ap)*vis;
      vec3 ec = uWhite;
      ec = mix(ec, uWhite*vec3(.62,.64,.8), smoothstep(-.4,-.05,e.y-top)*.5);
      vec2 ir = ${g2(E.ir[0], E.ir[1])}*(1.-wide*.12);
      vec2 ip = e-${g2(E.look[0], E.look[1])}-vec2(uEye2.x*side*.2, uEye2.y*.1);
      float id = cEll(ip, ir), gy = ip.y/ir.y;
      vec3 ic = mix(uIris2, uIris, smoothstep(-.8,-.1,gy)); ic = mix(ic, uIris3, smoothstep(0.,.7,gy));
      ic = mix(ic, uIris3*.45, smoothstep(-.13,-.02,id));
      ec = mix(ec, ic, zFill(id));
      float pd = cEll(ip-vec2(0.,.03), ir*${g2(E.pupil[0], E.pupil[1])}*uEye2.w*(1.-wide*.2));
      ec = mix(ec, vec3(.008,.01,.025), zFill(pd));
      vec2 gp = vec2(ip.x*side, ip.y);
      float gl = max(zFill(cEll(gp-vec2(ir.x*.38, ir.y*.3-angry*.12), vec2(ir.x*.26, ir.y*.2))), zFill(length(gp-vec2(-ir.x*.4,-ir.y*.45))-ir.x*.12));
      ec = mix(ec, vec3(1.), gl); gGlint = gl*inside;
      float ow = mix(.035,${f(E.lash ?? 0.13)},smoothstep(-.1,.05,e.y-top));
      float outline = zFill(ap-ow)*vis;
      float closed = zFill(max(abs(e.y-closeY)-.075*(.35+.65*bow), abs(e.x)-.95))*smoothstep(.8,.95,blink)*(1.-smoothstep(.35,.6,max(happy,hurt)));
      col = mix(col, uLine*.35, max(outline,closed));
      col = mix(col, ec, inside); gEye = inside;
      vec2 hp = e-vec2(0.,-.75);
      col = mix(col, uLine*.35, zFill(max(abs(length(hp*vec2(1.,.9))-.8)-.11, -hp.y+.3))*smoothstep(.35,.6,happy));
      float hd = min(cSeg(e, vec2(.65,.5), vec2(-.6,0.)), cSeg(e, vec2(.65,-.5), vec2(-.6,0.)))-.12;
      col = mix(col, uLine*.35, zFill(hd)*smoothstep(.35,.6,hurt));
    }
  }`;
}

function mouthCode(M) {
  const fangs = (M.fangs || []).map(([t, wd, len, up]) => {
    const v = up ? '(1.-v01)' : 'v01';
    return `teeth = max(teeth, zFill(abs(mt-${f(t)})*${f(M.scale)} - ${f(wd)}*(1.-(${v})/${f(len)})));`;
  }).join('\n');
  return /* glsl */`{
    float s = p.y - zMouthY(ma), mt = ma/MEND;
    float open = uFace.x, ok = smoothstep(.03,.22,open);
    float taper = 1.-smoothstep(.72,1.02,mt);
    float lw = ${f(M.line || 0.0022)}*(.35+.65*taper);
    float lineD = max(abs(s)-lw, (mt-1.)*.12);
    float band = MB*.98*(1.-.85*smoothstep(.6,.95,mt));
    float inD = max(abs(s)-band, (mt-.95)*.12);
    float inM = cFill(inD)*ok;
    float v = clamp(s/MB,-1.,1.), v01 = .5-.5*v;
    vec3 inner = mix(vec3(.40,.05,.055), vec3(.13,.012,.02), smoothstep(-.8,.8,v));
    float tongue = zFill(length(vec2((mt-${f(M.tongueAt ?? 0.25)})*${f(M.tongueW ?? 1.8)}, (v+1.0)*1.15))-.6);
    inner = mix(inner, mix(vec3(.95,.33,.31), vec3(.68,.15,.18), smoothstep(-.9,-.1,v)), tongue);
    float fg = length(vec2((mt-${f(M.fireAt ?? 0.2)})*1.7, v*.5));
    float fire = clamp(uZ.x,0.,1.);
    inner = mix(inner, vec3(1.7,.38,.03), fire*(1.-smoothstep(.3,1.,fg))*.9);
    inner = mix(inner, vec3(2.7,1.6,.35), fire*(1.-smoothstep(.15,.55,fg)));
    float teeth = 0.;
    ${fangs}
    inner = mix(inner, mix(vec3(.98,.96,.9), vec3(.8,.76,.72), v01*.6), teeth);
    col = mix(col, uLine, max(cFill(lineD), cFill(max(abs(s)-band-.0008,(mt-.97)*.12))*ok)*.92);
    col = mix(col, inner, inM); gIn = inM;
  }`;
}

function tailGLSL(T) {
  const seg = [];
  for (let i = 0; i < T.length - 1; i++) {
    const a = T[i], b = T[i + 1], v4 = (t) => `vec4(${f(t.y)},${f(t.z)},${f(t.r)},${f(t.u)})`, v2 = (t) => g2(t.ty, t.tz);
    seg.push(`zTailSeg(q, ${v4(a)}, ${v4(b)}, ${v2(a)}, ${v2(b)}, acc);`);
  }
  return /* glsl */`
void zTailSeg(vec3 p, vec4 a, vec4 b, vec2 ta, vec2 tb, inout float acc){
  vec2 ca=a.xy+vec2(ta.y,-ta.x)*a.z*0.75, cb=b.xy+vec2(tb.y,-tb.x)*b.z*0.75;
  vec2 ba=cb-ca; float h=clamp(dot(p.yz-ca,ba)/dot(ba,ba),0.,1.);
  float u=mix(a.w,b.w,h);
  float r=mix(a.z,b.z,h)*(mix(1.12,1.0,u)-.95*smoothstep(0.6,0.9,u));
  acc=cSmin(acc, length(vec3(p.x*.92,p.yz-(ca+ba*h)))-r, .01);
}
float zTail(vec3 q){ float acc=1.; ${seg.join('\n')} return acc; }`;
}

// ---------------------------------------------------------------- animation channels

// Friendly names over the kit's channels, so custom controls crossfade with everything else.
const MAP = {
  elL: 'upL', elR: 'upR', azL: 'fwL', azR: 'fwR', bdL: 'bend', bdR: 'bz',
  cu: 'by', wr: 'ear', yaw: 'spin', fpL: 'aux2', fpR: 'jaw',
  fire: 'aux', flare: 'glow', heat: 'puff',
};
const ALIAS = { el: ['elL', 'elR'], az: ['azL', 'azR'], bd: ['bdL', 'bdR'], fp: ['fpL', 'fpR'] };
function ch(o) {
  const r = {};
  for (const k in o) {
    if (ALIAS[k]) for (const a of ALIAS[k]) r[MAP[a]] = o[k];
    else r[MAP[k] || k] = o[k];
  }
  return r;
}
/** Clip authored with the friendly channel names. */
export const zclip = (dur, keys, extra) => clip(dur, keys.map(([t, o, e]) => [t, ch(o), e]), extra);
export const retimed = (c, times, dur) => ({ ...c, dur, keys: c.keys.slice(1).map((k, i) => ({ ...k, t: times[i] })) });

// ---------------------------------------------------------------- rig

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _g = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
function frameQ(out, dir, pole) { Y.copy(dir).normalize(); X.crossVectors(Y, pole); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, Y); return out.setFromRotationMatrix(_m.makeBasis(X, Y, Z)); }
export class Spring {
  constructor(k = 120, c = 11) { this.x = 0; this.v = 0; this.k = k; this.c = c; }
  step(t, dt) { const n = Math.ceil(dt / 0.014), h = dt / Math.max(n, 1); for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; }
  follow(t, dt, lim = 3) { if (dt > 0) this.step(t, dt); else if (!this.init) this.x = t; this.init = true; this.x = clamp(this.x, -lim, lim); return this.x; }
}

const armDir = (out, sg, el, az) => { const c = Math.cos(el); return out.set(sg * c * Math.cos(az), Math.sin(el), c * Math.sin(az)); };

function makeRig(ctx, R) {
  const B = ctx.B;
  const sides = ['L', 'R'].map((s, i) => {
    const sg = i ? -1 : 1, up = B['thigh' + s], lo = B['shin' + s], ft = B['foot' + s];
    const h = up.userData.bind, k = lo.userData.bind, a = ft.userData.bind;
    const pole = new THREE.Vector3(sg * (R.pole ?? 0.3), 0, 1).normalize();
    const leg = { up, lo, ft, pole, l1: h.distanceTo(k), l2: k.distanceTo(a), i1: frameQ(new THREE.Quaternion(), _a.subVectors(k, h), pole).invert(), i2: frameQ(new THREE.Quaternion(), _a.subVectors(a, k), pole).invert() };
    const arm = B['arm' + s], fore = B['fore' + s], hand = B['hand' + s];
    const d1 = new THREE.Vector3().subVectors(fore.userData.bind, arm.userData.bind).normalize();
    const d2 = new THREE.Vector3().subVectors(hand.userData.bind, fore.userData.bind).normalize();
    const ap = new THREE.Vector3(0, 1, 0);
    return { s, sg, leg, arm, fore, hand, d2, i1: frameQ(new THREE.Quaternion(), d1, ap).invert(), i2: frameQ(new THREE.Quaternion(), d2, ap).invert() };
  });
  const tail = ctx.bones.filter((b) => b.name.startsWith('tail'));
  const neck = R.neck.map((n) => B[n]);
  return {
    B, sides, tail, neck,
    tailY: tail.map((_, i) => new Spring(150 - i * 12, 10 - i * 0.5)), tailP: tail.map((_, i) => new Spring(140 - i * 10, 10 - i * 0.5)),
    headS: new Spring(150, 11), armS: new Spring(140, 10), flareS: new Spring(60, 9), prev: new THREE.Vector3(), wag: Math.random() * 6, init: false,
    st: { flare: 0, fire: 0, down: 0 },
  };
}

function solveLeg(L, hips, target, footQ) {
  const { up, lo, ft, l1, l2 } = L;
  const H = _a.copy(up.position).applyQuaternion(hips.quaternion).add(hips.position);
  const D = _b.subVectors(target, H); let d = D.length();
  if (d < 1e-5) D.set(0, -1, 0); else D.divideScalar(d);
  d = clamp(d, Math.abs(l1 - l2) + 0.04, (l1 + l2) * 0.995);
  const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
  const pole = _e.copy(L.pole).applyQuaternion(footQ);
  const P = _c.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
  const K = _d.copy(H).addScaledVector(D, al).addScaledVector(P, hg);
  const A = _k.copy(H).addScaledVector(D, d);
  frameQ(_q, _g.subVectors(K, H), pole).multiply(L.i1);
  up.quaternion.copy(_q2.copy(hips.quaternion).invert()).multiply(_q);
  frameQ(_q3, _g.subVectors(A, K), pole).multiply(L.i2);
  lo.quaternion.copy(_q2.copy(_q).invert()).multiply(_q3);
  ft.quaternion.copy(_q2.copy(_q3).invert()).multiply(footQ);
}

const _k = new THREE.Vector3(), _t = new THREE.Vector3(), _fq = new THREE.Quaternion(), _wq = new THREE.Quaternion(), _wp = new THREE.Vector3(), _ax = new THREE.Vector3();

function poseRig(ctx, G, R) {
  const { o, dt, t, mv, gait, pivot } = ctx, B = G.B, st = G.st;
  const dn = clamp(o.down, 0, 1);
  const yaw = o.spin;
  const sh = o.shake * 0.005;
  // whole body: the fall is authored here so it can be fitted to each build
  const F = R.fall;
  pivot.position.set(Math.sin(t * 71) * sh, Math.max(o.y, 0) + Math.abs(Math.sin(t * 83)) * sh * 0.5 + dn * F.y + Math.sin(dn * Math.PI) * 0.04, o.z + dn * F.z);
  pivot.rotation.set(o.tilt + dn * F.tilt, 0, o.roll);

  // secondary motion
  _a.set(o.hx + yaw * 0.2 + o.twist * 0.1, o.y + o.hy - o.lean * 0.1, o.z + o.hz + o.lean * 0.1);
  if (dt > 0 && G.init) {
    _b.subVectors(_a, G.prev).divideScalar(dt).clampLength(0, 4);
    G.headS.v += (_b.y * 0.6 - _b.z * 0.5) * dt * 10; G.armS.v -= _b.y * dt * 22;
    for (let i = 0; i < G.tail.length; i++) { G.tailY[i].v -= _b.x * dt * (5 + i * 2); G.tailP[i].v -= _b.y * dt * (3 + i); }
    st.vy = _b.y; st.vz = _b.z;
  } else { st.vy = 0; st.vz = 0; }
  G.prev.copy(_a); G.init = true;
  const hs = clamp(G.headS.step(0, dt), -0.25, 0.25), as = clamp(G.armS.step(0, dt), -0.4, 0.4);

  const co = Math.cos(gait), s = Math.sin(gait);
  const hyaw = yaw - s * 0.12 * mv;
  B.hips.position.copy(B.hips.userData.rest);
  B.hips.position.x += o.hx - co * 0.01 * mv; B.hips.position.y += o.hy - 0.01; B.hips.position.z += o.hz;
  B.hips.rotation.set(o.lean * 0.12, hyaw, co * 0.05 * mv + o.side * 0.3);
  const lean = (o.lean < 0 ? o.lean * 0.7 : o.lean * 0.9) + (R.stoop || 0) * (1 - dn);
  B.spine.rotation.set(lean * 0.45, o.twist * 0.45, o.side * 0.35);
  B.chest.rotation.set(lean * 0.45, o.twist * 0.45, o.side * 0.35);
  const br = Math.sin(t * (R.breath || 2.6)) * 0.012 + clamp(o.puff, 0, 1.5) * 0.02;
  B.chest.scale.setScalar(1 + br); B.head.scale.setScalar(1);

  const mo = clamp(o.mouth, 0, 1.25);
  const hp = o.hp + hs - mo * 0.05 + (R.chin || 0) * (1 - dn), n = G.neck.length, share = R.neckShare ?? 0.4;
  for (let i = 0; i < n; i++) G.neck[i].rotation.set((hp * share) / n, (o.hyaw * share) / n, (o.hr * share) / n);
  B.head.rotation.set(hp * (1 - share), o.hyaw * (1 - share), o.hr * (1 - share));
  B.jaw.rotation.x = mo * R.jaw;

  // arms
  const A = R.arm;
  for (const S of G.sides) {
    const el = clamp(A.el + o['up' + S.s] + as + Math.max(0, lean) * 0.6 * (1 - dn), -1.35, 0.9);
    // the kit's gait swings both arms and bends only one of our channels; rebalance it
    const gm = ctx.clip && ctx.clip !== 'fidget' ? 0 : mv;
    let az = A.az + o['fw' + S.s] + s * S.sg * 0.7 * gm * 0.2;
    az = clamp(az, -0.9, 1.5);
    const bd = clamp(A.bd + (S.s === 'L' ? o.bend - 0.4 * gm : o.bz) + 0.3 * mv, -0.4, 1.8);
    const cu = A.cu + o.by;
    const d1 = armDir(_a, S.sg, el, az);
    const d2 = armDir(_b, S.sg, Math.min(1.45, el + bd), az + cu);
    const pole = _c.set(S.sg * 0.35, 1, -0.6).normalize();
    frameQ(_q, d1, pole).multiply(S.i1);
    S.arm.quaternion.copy(_q);
    frameQ(_q3, d2, pole).multiply(S.i2);
    S.fore.quaternion.copy(_q2.copy(_q).invert()).multiply(_q3);
    // wrist: flex toward the palm and twist
    _ax.crossVectors(S.d2, _d.set(0, 1, 0)).normalize();
    S.hand.quaternion.setFromAxisAngle(_ax, -((A.wr ?? 0) + o.ear));

    const fp = (S.s === 'L' ? o.aux2 : o.jaw) + (-co * S.sg * 0.25 + 0.08) * mv;
    const fy = Math.max(0, o['fy' + S.s]);
    _t.copy(S.leg.ft.userData.bind);
    _t.x += S.sg * o.fx; _t.z += o['fz' + S.s];
    // keep the toes above ground when the foot pitches
    const lift = fp > 0 ? Math.sin(Math.min(fp, 1.4)) * 0.17 : Math.sin(Math.min(-fp, 1.4)) * 0.08;
    _t.y += fy + lift * (1 - dn);
    _fq.setFromEuler(_eu.set(fp, hyaw * 0.5, 0));
    solveLeg(S.leg, B.hips, _t, _fq);
  }

  // tail
  G.wag += dt * (2.6 + o.wag * 3.5 + mv * 4);
  const T = R.tail, nt = G.tail.length;
  _wq.copy(pivot.quaternion).multiply(B.hips.quaternion);
  _wp.copy(B.hips.position).applyQuaternion(pivot.quaternion).add(pivot.position);
  for (let i = 0; i < nt; i++) {
    const fr = i / (nt - 1), b = G.tail[i];
    const base = (i === 0 ? T.sweep : T.sweep2 ?? 0.06);
    const wag = Math.sin(G.wag - i * 0.7) * ((T.wag ?? 0.06) + 0.08 * o.wag) * (0.5 + fr);
    let ty = lerp(base + o.tCurl * 0.16 + wag - (i === 0 ? hyaw * 0.6 : 0), T.downY[i], dn);
    let tp = lerp(o.tLift * (i < 3 ? 0.14 : 0.09) + Math.sin(G.wag * 0.5 - i * 0.6) * 0.02, T.downP[i], dn);
    ty = G.tailY[i].follow(ty, dt, 1.1); tp = G.tailP[i].follow(tp, dt, 1.1);
    b.rotation.set(tp, ty, 0);
    // ground guard: lift the segment if its end would sink below the floor
    _wp.add(_a.copy(b.position).applyQuaternion(_wq));
    const seg = i + 1 < nt ? G.tail[i + 1].position : _e.copy(G.tip);
    const floor = T.radii[i + 1] * 0.95 + 0.008;
    _q.copy(_wq).multiply(b.quaternion);
    _b.copy(seg).applyQuaternion(_q);
    const need = floor - (_wp.y + _b.y);
    if (need > 0) {
      const L = seg.length();
      const cur = _b.normalize();
      const ny = clamp(_b.y + need / L, -1, 0.95), hl = Math.hypot(cur.x, cur.z) || 1, k = Math.sqrt(1 - ny * ny) / hl;
      _c.set(cur.x * k, ny, cur.z * k);
      _q.premultiply(_q2.setFromUnitVectors(cur, _c));
      b.quaternion.copy(_q3.copy(_wq).invert()).multiply(_q);
    }
    _wq.copy(_q);
  }

  st.down = dn; st.fire = clamp(o.aux, 0, 1); st.heat = clamp(o.puff, 0, 1.5);
  st.flare = Math.max(0, G.flareS.follow(Math.max(0, o.glow) + o.puff * 0.3, dt, 2));
  st.mo = mo;
  R.pose?.(ctx, G, st);
}

// ---------------------------------------------------------------- assembly

/**
 * Wraps a kit definition. On top of the kit fields it takes:
 *  pal, palShiny  belly, claw, eye, line and outline colors (x1..x3 reach GLSL as uZc[3..5])
 *  mouth, eye, nose  face layout
 *  tail  { pts, radii }  and  belly  GLSL returning the signed distance of the cream region
 *  rig  posing setup,  extra(mesh, S)  runtime geometry,  glslExtra, outc  extra shading
 */
export function fireCreature(def) {
  const M = mouthModel(def.mouth);
  const T = tailPath(def.tail.pts, def.tail.radii);
  const E = def.eye;
  let S = null, refined = false, cache = null;

  const N = () => eyeFrame(def.nose.n);
  const head = () => /* glsl */`
${mouthGLSL(M)}
uniform vec4 uZ;     // mouth fire, heat, flare, -
uniform vec4 uFire;  // flame world position, intensity
uniform float uFireR;
uniform vec3 uZc[6];
float gKind = 0.;
float zFill(float d){ float w = clamp(fwidth(d), 1e-4, .5)*.75; return 1.-smoothstep(-w, w, d); }
${tailGLSL(T)}
float zBelly(vec3 q){ ${def.belly} }
`;
  const frag = () => /* glsl */`
  gKind = vAux.z;
  float ma = zMouthA(p);
  if (gKind < .1) {
    col = mix(uPal2[0], uPal[0], smoothstep(uMat[0].z, uMat[0].w, p.y));
    col = mix(col, uPal2[0], smoothstep(-.15,-.6,p.z)*.6);
    gSpec = 0.; gGlow = 0.;
    float limb = (.5-vP0.y)*.08; // >0 on arms and legs
    float bd = zBelly(q);
    bd = -cSmin(-bd, -limb+.004, .02);
    col = mix(col, mix(uZc[1], uZc[0], smoothstep(.12,.45,p.y)), cFill(bd));
    ${def.glsl || ''}
    if (vAux.y > .5) {
      if (p.y > ${f(M.low[0])} && p.y < ${f(M.y + 0.12)}) ${mouthCode(M)}
      vec3 nd = q-${g3(def.nose.at)};
      if (abs(dot(nd,${g3(N().N)}))<.03) col = mix(col, uLine*1.6, cFill(cEll(cRot(${f(def.nose.rot || 0)})*vec2(dot(nd,${g3(N().R)}),dot(nd,${g3(N().U)})), ${g2(...def.nose.r)}))*.85);
      ${eyeGLSL(E)}
    }
  } else if (gKind < .35) {
    col = uZc[2]; gSpec = .12; gGlow = 0.;
  } else {
    col = mix(uPal2[0], uPal[0], smoothstep(uMat[0].z, uMat[0].w, p.y)); gSpec = 0.; gGlow = 0.;
    ${def.glslExtra || ''}
  }
`;

  const vert = /* glsl */`
float zIn = 0.;
#ifdef USE_SKINNING
if (aAux.y>.5 && aAux.z<.1 && uFace.x>0. && position.y>${f(M.y - 0.06)} && position.y<${f(M.y + 0.1)}) {
  float ma=zMouthA(position); float s=(position.y-zMouthY(ma))/MB;
  if (abs(s)<.95) {
    float k=(1.-s*s)*(1.-smoothstep(.25,.85,ma/MEND)); zIn = k*smoothstep(0.,.3,uFace.x);
    vec3 inward=normalize(vec3(-position.x*MSX, 0., MCZ-.05-position.z));
    mat4 sm=skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ+skinWeight.w*boneMatW;
    transformed += mat3(sm)*inward*(k*${f(M.recess ?? 0.025)}*min(uFace.x,1.2));
  }
}
#endif
`;
  const outc = /* glsl */`{
  vec3 wn = transformDirectionByInverseViewMatrix(normal, viewMatrix);
  vec3 L = uFire.xyz - vHdW; float d2 = dot(L,L);
  float fl = uFire.w / (1.+d2/max(uFireR*uFireR,1e-6));
  float ndl = clamp(dot(wn, L*inversesqrt(max(d2,1e-8)))*.6+.5,0.,1.);
  outgoingLight += (diffuseColor.rgb*.8+.1)*vec3(1.4,.6,.16)*fl*ndl;
  float fr2 = 1.-max(dot(normal,normalize(vViewPosition)),0.);
  outgoingLight += vec3(1.6,.55,.08)*uZ.y*smoothstep(.55,.95,fr2)*.8;
  ${def.outc || ''}
}`;

  function refine(geo) {
    const nb = S.bones.length, m = new Mesh(geo);
    // claws are the only baked parts; they follow the body shell
    const body = m.n - S.parts.reduce((a, p) => a + p.nu * (p.seg + 1), 0);
    for (let i = body; i < m.n; i++) { m.aux[i * 4 + 2] = KIND.claw; m.p0[i * 4] = 255; }
    const hb = S.bi.head, jb = S.bi.jaw;
    // fold the jaw back into the head, smooth, then cut the jaw cleanly
    for (let i = 0; i < body; i++) { const w = m.w[i]; if (w.has(jb)) { w.set(hb, (w.get(hb) || 0) + w.get(jb)); w.delete(jb); } }
    // Re-spread tail weight along the spline and hand the root back to the hips.
    const tb = S.bones.map((b, i) => (b.name.startsWith('tail') ? i : -1)).filter((i) => i >= 0), hp = S.bi.hips, nt = tb.length;
    const isTail = new Set(tb);
    for (let i = 0; i < body; i++) {
      const w = m.w[i]; let tw = 0;
      for (const [b, v] of w) if (isTail.has(b)) { tw += v; w.delete(b); }
      if (tw <= 0) continue;
      const y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2]; let best = 1e9, u = 0;
      for (let k = 0; k < T.length - 1; k++) {
        const a = T[k], b = T[k + 1], dy = b.y - a.y, dz = b.z - a.z, h = clamp(((y - a.y) * dy + (z - a.z) * dz) / (dy * dy + dz * dz), 0, 1);
        const d = Math.hypot(y - a.y - dy * h, z - a.z - dz * h) - lerp(a.r, b.r, h);
        if (d < best) { best = d; u = lerp(a.u, b.u, h); }
      }
      const c = u * nt - 0.5 - 0.3, i0 = Math.floor(c), fr = c - i0;
      const put = (j, v) => { const b = j < 0 ? hp : tb[Math.min(j, nt - 1)]; w.set(b, (w.get(b) || 0) + v * tw); };
      put(i0, 1 - fr); put(i0 + 1, fr);
    }
    // Fade the top of each thigh and the root of each arm into the torso.
    for (const sd of ['L', 'R']) {
      const th = S.bi['thigh' + sd], sn = S.bi['shin' + sd], ar = S.bi['arm' + sd], chs = S.bi.chest, hy = S.bones[th].pos[1], hx = Math.abs(S.bones[th].pos[0]), sx = Math.abs(S.bones[ar].pos[0]);
      for (let i = 0; i < body; i++) {
        const w = m.w[i], b = w.get(ar), x = Math.abs(m.pos[i * 3]), y = m.pos[i * 3 + 1];
        const inner = (1 - smooth(hx * 0.4, hx * 1.25, x)) * smooth(0.04, 0.1, y);
        for (const [lb, k] of [[th, Math.max(smooth(hy - 0.06, hy + 0.07, y) * 0.8, inner * 0.7)], [sn, inner * 0.6]]) {
          const a = w.get(lb); if (a && k > 0) { w.set(lb, a * (1 - k)); w.set(hp, (w.get(hp) || 0) + a * k); }
        }
        if (b) { const k = (1 - smooth(sx - 0.02, sx + 0.05, Math.abs(m.pos[i * 3]))) * 0.8; w.set(ar, b * (1 - k)); w.set(chs, (w.get(chs) || 0) + b * k); }
      }
    }
    smoothWeights(m, nb, body, 16);
    const inHead = (i) => (m.w[i].get(hb) || 0) > 0.05;
    const region = (x, y, z, i) => y > M.low[0] && y < M.y + 0.1 && M.ang(x, z) < M.end * 1.15 && z > M.cz - 0.08 && inHead(i);
    for (const k of [1, -1, -0.5, 0, 0.5]) splitIso(m, (x, y, z) => y - M.yAt(M.ang(x, z)) + M.band * k, region, M.low[0] - 0.1, M.y + 0.2);
    for (let i = 0; i < m.n; i++) {
      if (m.aux[i * 4 + 2]) continue;
      const w = m.w[i], hw = w.get(hb) || 0; if (hw <= 0) continue;
      const jw = M.jawW(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]);
      if (jw > 0.001) { w.set(jb, hw * jw); w.set(hb, hw * (1 - jw)); }
    }
    def.extra?.(m, S, M);
    toGeometry(m, geo);
  }

  function attach(ctx) {
    const geo = ctx.mesh.geometry;
    if (!refined) { refine(geo); refined = true; }
    ctx.mesh.boundingBox.copy(geo.boundingBox);
    ctx.mesh.boundingSphere.copy(geo.boundingSphere); ctx.mesh.boundingSphere.radius *= 1.6;
    const pal = ctx.shiny ? { ...def.pal, ...def.palShiny } : def.pal;
    const C = (h) => new THREE.Color(h);
    const u = ctx.u;
    u.uIris.value.set(pal.iris); u.uIris2.value.set(pal.iris2); u.uIris3.value.set(pal.iris3); u.uLine.value.set(pal.line);
    u.uAO.value.set(pal.ao);
    Object.assign(u, { uZ: { value: new THREE.Vector4() }, uFire: { value: new THREE.Vector4() }, uFireR: { value: 0.2 }, uZc: { value: [pal.belly, pal.belly2, pal.claw, pal.x1 ?? 0, pal.x2 ?? 0, pal.x3 ?? 0].map(C) } });
    const mat = ctx.mesh.material, prev = mat.onBeforeCompile;
    mat.customProgramCacheKey = () => 'charfam-' + def.id;
    mat.onBeforeCompile = (s, r) => {
      prev.call(mat, s, r);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec4 uFace;\n${mouthGLSL(M)}`).replace('vAux=aAux;', 'vAux=aAux;' + vert);
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', outc + '\n#include <opaque_fragment>');
    };
    const line = ctx.pivot.children.find((c) => c !== ctx.mesh && c.isSkinnedMesh);
    if (line) {
      const lm = line.material.clone(); lm.color.set(pal.outline);
      lm.customProgramCacheKey = () => 'charfam-line-' + def.id;
      lm.onBeforeCompile = (s) => {
        s.uniforms.uFace = u.uFace;
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aAux; uniform vec4 uFace;\n${mouthGLSL(M)}`)
          .replace('#include <project_vertex>', `${vert}
vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
float wpx = clamp(max(-mvPosition.z, .1)*.0022, .0012, .012) * (aAux.z>.1 && aAux.z<.35 ? .55 : 1.) * (1.-.8*min(zIn*2.,1.));
mvPosition.xyz += normalize(normalMatrix * objectNormal)*wpx; mvPosition.z -= wpx*1.5;
gl_Position = projectionMatrix*mvPosition;`);
      };
      line.material = lm;
    }

    const G = (ctx.G = makeRig(ctx, def.rig));
    const last = G.tail[G.tail.length - 1], tip = def.tail.pts[def.tail.pts.length - 1];
    G.tip = V(tip).sub(last.userData.bind);
    def.rig.init?.(ctx, G);
    const flame = makeFlame(ctx.shiny);
    flame.group.position.copy(G.tip);
    flame.group.scale.setScalar(def.flame.scale);
    last.add(flame.group);
    const prevP = new THREE.Vector3(), vel = new THREE.Vector3(), bend = new THREE.Vector3(), bendV = new THREE.Vector3(), w = new THREE.Vector3(), d = new THREE.Vector3(), tg = new THREE.Vector3();
    let have = false, life = 1;
    return {
      update(dt, c) {
        const st = G.st, t = c.t;
        // the kit's own rim glow is replaced by the heat glow above
        u.uFace.value.z = 0;
        u.uZ.value.set(st.fire, st.heat, st.flare, 0);
        const obj = c.c.obj; obj.updateMatrixWorld(true);
        flame.group.getWorldPosition(w);
        const scale = Math.max(obj.matrixWorld.getMaxScaleOnAxis(), 1e-3);
        if (dt > 0) {
          if (have) {
            d.subVectors(w, prevP);
            if (d.length() > 2.5 * scale) { d.set(0, 0, 0); vel.set(0, 0, 0); }
            d.divideScalar(dt); vel.lerp(d, 1 - Math.exp(-14 * dt));
          }
          prevP.copy(w); have = true;
          tg.copy(vel).multiplyScalar(-0.16 / Math.sqrt(scale)); tg.y *= 0.4; tg.clampLength(0, 0.75);
          tg.x += 0.08; tg.z += 0.06;
          const n = Math.ceil(dt / 0.012), h = dt / n;
          for (let i = 0; i < n; i++) { bendV.addScaledVector(d.subVectors(tg, bend), 90 * h).multiplyScalar(Math.exp(-7 * h)); bend.addScaledVector(bendV, h); }
        }
        life = dt > 0 ? damp(life, 1 - st.down * 0.62, 5, dt) : 1 - st.down * 0.62;
        const fl = st.flare, flick = 1 + Math.sin(t * 13) * 0.03 + Math.sin(t * 7.3) * 0.04;
        const size = life * (1 + fl * 0.3) * flick;
        flame.u.uF.value.set(t, size, fl, 1);
        flame.u.uBend.value.copy(bend);
        const fs = scale * def.flame.scale;
        u.uFire.value.set(w.x, w.y + 0.08 * fs * size, w.z, (0.9 + fl * 0.4) * Math.min(1.3, life) * (1 + Math.sin(t * 17) * 0.08));
        u.uFireR.value = 0.13 * fs * (0.7 + 0.3 * size) * (1 + fl * 0.35);
      },
      flash() { flame.u.uFlash.value.copy(u.uFlash.value); },
      dispose() { flame.dispose(); line?.material.dispose(); },
    };
  }

  const R = def.rig, an = def.anim;
  const zero = { hy: 0, lean: 0, hp: 0, up: 0, fw: 0, bend: 0, fzL: 0, fzR: 0, angry: 0, tLift: 0, wag: 0, hz: 0, sq: 0, mouth: 0, flap: 0, ear: 0, aux: 0 };
  const kdef = {
    ...def, get glslHead() { return (cache ||= { head: head(), frag: frag() }).head; }, get glsl() { return (cache ||= { head: head(), frag: frag() }).frag; }, glslFace: '',
    colors: { claw: 0xffffff, limb: 0x000000 },
    attach,
    build(s) { S = s; def.build(s, M); },
    anim: {
      ...an, plan: 'biped', fall: 'none',
      battle: ch({ ...zero, ...an.battle }), windup: ch({ ...zero, ...an.windup }), strike: ch({ ...zero, ...an.strike }),
      pose: (ctx) => poseRig(ctx, ctx.G, R),
    },
  };
  const mod = creature(kdef);
  // Refine the shared geometry while loading, so the first spawn does not hitch.
  const preload = mod.preload;
  mod.preload = () => preload().then(() => { if (!refined) mod.make(false)?.dispose(); });
  return mod;
}
