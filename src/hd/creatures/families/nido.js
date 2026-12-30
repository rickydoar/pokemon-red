import * as THREE from 'three';
import { ranges, diffuse } from './diffuse.js';
import { add, sub, mul, mix, norm, cross, dot, len, clamp, lerp, smooth, pulse, f, v2, v3, eyes, clipSet, clip, rot, Spring, pivotAbout, Limb, stepCycle, bez, make } from './sandshrew.js';

// Shared helpers for Nidorina, Nidoqueen and Nidoking, layered on the helpers Nidoran♀ uses:
// a hinged jaw cut into the baked head, dish ears with tufts, heavy claws and a stocky biped rig.
//
// Palette order is fixed: 1 limb (mask), 2 tail (mask), 3 belly, 4 seam, 5 earDeep, 6 earLite, 7 claw, 8 extra.
// Part ids in vExt.w: 1 claw or tooth, 3 ear, 5 mouth lining, 6 throat, 7 tongue.

export { add, mix, norm, f, v2, v3, field } from './sandshrew.js';

const PART = { claw: 1, ear: 3 };

/** Palette in the fixed order the shared shading expects. */
export function palette({ belly, seam, deep, lite, claw = { c: 0xfffcf4, c2: 0xd8d4e0 }, extra = 0x808080 }) {
  return { limb: 0x808080, tail: 0x808080, belly, seam, deep, lite, claw, extra };
}

// ---------------------------------------------------------------- mouth

/**
 * A hinged mouth cut into the head. The lip line runs around a vertical axis at z = cz.
 * o: { hinge:[y,z], cz, sx, y, end, smile, hook, bumps:[[t, width, amp]], open, rest, tilt,
 *      low:[y0,y1], chinZ:[z0,z1], hold, fade, depth, palate, floor, cheek, tongueW, tongueT, teeth:[[t, len, r, up?]] }
 */
export function maw(o) {
  const M = { sx: 1, end: 1.4, smile: 0, hook: 0, bumps: [], open: 0.5, rest: 0, hold: 0.8, fade: 1.35, soft: 0.03, line: 0.003, depth: 0.03, palate: 0.018, floor: 0.008, cheek: 0.72, teeth: [], ...o };
  M.sang = (x, z) => Math.atan2(x * M.sx, z - M.cz + 1e-6);
  M.ang = (x, z) => Math.abs(M.sang(x, z));
  M.yAt = (a) => {
    const t = clamp(Math.abs(a) / M.end, 0, 1.3);
    let y = M.y + M.smile * t * t + M.hook * smooth(0.7, 1, t);
    for (const [c, w, amp] of M.bumps) { const k = Math.max(0, 1 - Math.abs(t - c) / w); y += amp * k * k * (3 - 2 * k) * 0.5 + amp * k * 0.5; }
    return y;
  };
  M.s = (x, y, z) => y - M.yAt(M.ang(x, z));
  M.gate = (y, z) => Math.max(smooth(M.low[0], M.low[1], y), M.chinZ ? smooth(M.chinZ[0], M.chinZ[1], z) : 0) * smooth(M.low[0] - 0.05, M.low[0], y);
  M.front = (a) => 1 - smooth(M.end * M.hold, M.end * M.fade, Math.abs(a));
  /** How much a point below the lip follows the jaw. Under the chin the falloff runs along z, clear of the axis. */
  M.share = (x, y, z) => {
    const a = M.ang(x, z), deep = smooth(0.03, 0.1, M.yAt(a) - y);
    const zc = M.cz + Math.cos(Math.min(M.end, 3)) * 0.15;
    return M.gate(y, z) * lerp(M.front(a), smooth(zc - 0.1, zc + 0.04, z), deep);
  };
  /** Point on the lip line at fraction t, found by marching out of the head. */
  M.lip = (F, t, dy = 0, off = 0) => {
    const a = t * M.end, y = M.yAt(a) + dy;
    return F.out([0, y, M.cz], [Math.sin(a) / M.sx, 0, Math.cos(a)], off);
  };
  M.glsl = /* glsl */`
const float MCZ=${f(M.cz)}, MY0=${f(M.y)}, MEND=${f(M.end)}, MSX=${f(M.sx)};
float mAng(vec3 p){ return atan(abs(p.x)*MSX, p.z-MCZ+1e-6); }
float mBump(float t, float c, float w){ float k=max(0.,1.-abs(t-c)/w); return .5*k+.5*k*k*(3.-2.*k); }
float mY(float a){ float t=clamp(a/MEND,0.,1.3); return MY0+${f(M.smile)}*t*t+${f(M.hook)}*smoothstep(.7,1.,t)${M.bumps.map(([c, w, amp]) => `+${f(amp)}*mBump(t,${f(c)},${f(w)})`).join('')}; }
`;
  return M;
}

const mawCode = (M) => /* glsl */`{
    float mt = mAng(p)/MEND, s = (vAux.z - .5) * .08;
    if (mt < 1.1 && abs(s) < .039 && abs(p.y - mY(mt * MEND)) < .05 && p.z > MCZ - .05) {
      float taper = 1.-smoothstep(.7,1.04,mt);
      float lineD = max(abs(s)-${f(M.line)}*(.3+.7*taper), (mt-1.03)*.12);
      col = mix(col, uLine, cFill(lineD)*.9);
      gBump *= smoothstep(.004, .02, abs(s));
    }
  }`;

const mawGLSL = (lip) => /* glsl */`
  if (vExt.w < 5.5 && vExt.x < .07) { // lip rim
    col = (vExt.z > .5 ? hide : ${lip || 'hide'}) * .8; gSheen = 0.;
  } else { // inside of the mouth
    float r = vExt.x, t = vExt.y, k = vExt.z;
    if (vExt.w > 6.5) { col = mix(uTongue * .78, uTongue * 1.08, smoothstep(.1, .8, t)) * mix(1., .88, smoothstep(.6, 1., abs(r))); col *= 1. - .1 * (1. - smoothstep(0., .1, abs(r))) * (1. - smoothstep(.5, .8, t)); }
    else if (vExt.w > 5.5) col = mix(uMouth * 1.05, uMouth * .75, sin(r * 3.1416));
    else col = mix(uMouth * 1.5, uMouth * .8, smoothstep(.1, .9, r)) * (k > .5 ? .85 : 1.05);
    gIn = 1.; gSheen = 0.; gSpec = 0.; gBump = 0.;
  }`;

// ---------------------------------------------------------------- mesh refinement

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
  write(geo) {
    const n = this.n, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const e = [...this.w[i]].filter((x) => x[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
      let tot = 0; for (const [, v] of e) tot += v;
      let acc = 0;
      e.forEach(([b, v], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = Math.round((v / tot) * 255); acc += sw[i * 4 + k]; });
      sw[i * 4] = clamp(sw[i * 4] + 255 - acc, 0, 255);
    }
    const nor = new Float32Array(this.nor);
    for (let i = 0; i < n * 3; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
    const set = (k, A, T, s, nm = false) => geo.setAttribute(k, new THREE.BufferAttribute(new T(A), s, nm));
    set('position', this.pos, Float32Array, 3); set('normal', nor, Float32Array, 3);
    set('aAux', this.aux, Uint8Array, 4, true); set('aP0', this.p0, Uint8Array, 4, true); set('aP1', this.p1, Uint8Array, 4, true);
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    geo.computeBoundingBox(); geo.computeBoundingSphere();
  }
}

/** Cuts every triangle edge that crosses the zero of `fn` inside `region`. */
function splitIso(m, fn, region) {
  const P = m.pos, val = new Float32Array(m.n).fill(NaN), I = m.idx;
  const at = (i) => { let v = val[i]; if (v !== v) { v = fn(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); if (Math.abs(v) < 2e-4) v = v < 0 ? -2e-4 : 2e-4; val[i] = v; } return v; };
  const key = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a);
  const want = new Set(), cut = new Map();
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i], b = I[i + 1], c = I[i + 2];
    if (!region((P[a * 3] + P[b * 3] + P[c * 3]) / 3, (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3, (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3, a)) continue;
    for (let k = 0; k < 3; k++) { const u = I[i + k], v = I[i + (k + 1) % 3]; if ((at(u) < 0) !== (at(v) < 0)) want.add(key(u, v)); }
  }
  const mid = (a, b) => {
    const k = key(a, b); let r = cut.get(k);
    if (r === undefined) {
      // bisect so curved lip lines stay true
      let lo = 0, hi = 1; const sa = at(a) < 0;
      for (let it = 0; it < 8; it++) { const t = (lo + hi) / 2, v = fn(lerp(P[a * 3], P[b * 3], t), lerp(P[a * 3 + 1], P[b * 3 + 1], t), lerp(P[a * 3 + 2], P[b * 3 + 2], t)); if ((v < 0) === sa) lo = t; else hi = t; }
      r = m.mid(a, b, clamp((lo + hi) / 2, 0.02, 0.98)); cut.set(k, r);
    }
    return r;
  };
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

function relax(m, nb, iters) {
  const n = m.n, I = m.idx, deg = new Int32Array(n + 1), adj = new Int32Array(I.length * 2);
  let W = new Float32Array(n * nb), T = new Float32Array(n * nb);
  for (let v = 0; v < n; v++) for (const [b, x] of m.w[v]) W[v * nb + b] = x;
  for (let i = 0; i < I.length; i++) deg[I[i] + 1] += 2;
  for (let v = 0; v < n; v++) deg[v + 1] += deg[v];
  const fill = deg.slice(0, n);
  for (let i = 0; i < I.length; i += 3) for (let e = 0; e < 3; e++) { const a = I[i + e], b = I[i + ((e + 1) % 3)]; adj[fill[a]++] = b; adj[fill[b]++] = a; }
  let R = ranges(W, n, nb), Q = new Int32Array(n * 2);
  for (let it = 0; it < iters; it++) { diffuse(W, T, R, Q, n, nb, deg, adj, 0.4, 0.6); [W, T] = [T, W]; [R, Q] = [Q, R]; }
  for (let v = 0; v < n; v++) { const w = new Map(); for (let j = 0; j < nb; j++) if (W[v * nb + j] > 0.005) w.set(j, W[v * nb + j]); m.w[v] = w; }
}

const give = (w, from, to, k) => { const a = w.get(from); if (a && k > 0) { w.set(from, a * (1 - k)); w.set(to, (w.get(to) || 0) + a * k); } };

function refine(geo, S, def) {
  const m = new Mesh(geo), M = def.maw, hb = S.bi.head, jb = S.bi.jaw, hp = S.bi.hips;
  const P = (i) => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]];

  // spread tail weight evenly along its path and hand the root back to the hips
  const tb = S.bones.map((b, i) => (/^tail\d/.test(b.name) ? i : -1)).filter((i) => i >= 0);
  if (tb.length && def.tail) {
    const T = tailSamples(def.tail, 16), nt = tb.length;
    for (let i = 0; i < m.n; i++) {
      const w = m.w[i]; let tw = 0;
      for (const b of tb) if (w.has(b)) { tw += w.get(b); w.delete(b); }
      if (tw <= 0) continue;
      const c = tailU(T, P(i)) * nt - 0.5 - 0.2, i0 = Math.floor(c), fr = c - i0;
      const put = (j, v) => { const b = j < 0 ? hp : tb[Math.min(j, nt - 1)]; w.set(b, (w.get(b) || 0) + v * tw); };
      put(i0, 1 - fr); put(i0 + 1, fr);
    }
  }
  // fade the top and inner side of each thigh into the hips
  for (const sd of ['L', 'R']) {
    const th = S.bi['thigh' + sd], sn = S.bi['calf' + sd];
    if (th === undefined) continue;
    const [hx0, hy] = S.bones[th].pos, hx = Math.abs(hx0);
    for (let i = 0; i < m.n; i++) {
      const w = m.w[i]; if (!w.has(th) && !w.has(sn)) continue;
      const x = Math.abs(m.pos[i * 3]), y = m.pos[i * 3 + 1];
      const inner = (1 - smooth(hx * 0.45, hx * 1.05, x)) * smooth(0.08, 0.16, y);
      give(w, th, hp, Math.max(smooth(hy, hy + 0.12, y) * 0.6, inner * 0.6));
      give(w, sn, hp, inner * 0.5);
    }
  }
  relax(m, S.bones.length, def.relax ?? 8);

  if (M) cutJaw(m, M, hb, jb);
  m.write(geo);
}

/** Splits the head along the lip line and fills the opening with a palate, a floor and a throat. */
function cutJaw(m, M, hb, jb) {
  const P = (i) => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]];
  const top = M.y + Math.max(0, M.smile) + Math.max(0, M.hook) + 0.08;
  const isBody = (i) => m.p0[i * 4] > 127 && m.p0[i * 4 + 1] > 127;
  const inZone = (y, z) => y > M.low[0] - 0.05 && y < top + 0.1 && z > M.cz - 0.2;
  // the chin belongs wholly to the head so that it swings clear of the throat
  for (let i = 0; i < m.n; i++) {
    const [x, y, z] = P(i), w = m.w[i];
    if (!isBody(i) || !inZone(y, z)) continue;
    const k = M.share(x, y, z);
    if (k > 0) for (const b of [...w.keys()]) if (b !== hb) give(w, b, hb, k);
  }
  const region = (x, y, z, i) => y > M.low[0] && y < top && z > M.cz - 0.15 && M.ang(x, z) < M.end * 1.25 && isBody(i) && (m.w[i].get(hb) || 0) > 0.05;
  const n0 = m.n;
  splitIso(m, M.s, region);
  const onCut = (i) => i >= n0;
  const side = new Map(); // cut vertex -> its twin on the lower jaw
  const opens = (i) => { const [x, , z] = P(i); return onCut(i) && M.ang(x, z) < M.end; };
  const I = m.idx, edges = [];
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]];
    if (!v.some(onCut)) continue;
    const c = [0, 1, 2].map((k) => (m.pos[v[0] * 3 + k] + m.pos[v[1] * 3 + k] + m.pos[v[2] * 3 + k]) / 3);
    const other = v.find((i) => !onCut(i));
    const below = other !== undefined ? M.s(...P(other)) < 0 : M.s(...c) < 0;
    if (!below) {
      const e = v.filter(onCut);
      if (e.length === 2 && (opens(e[0]) || opens(e[1]))) edges.push(e);
      continue;
    }
    for (let k = 0; k < 3; k++) if (opens(v[k])) {
      if (!side.has(v[k])) side.set(v[k], m.mid(v[k], v[k], 0));
      I[t + k] = side.get(v[k]);
    }
  }
  const twins = new Set(side.values());
  // skin along the opening goes without an outline, which would otherwise poke into the mouth
  const keep = []; M.lipTris = [];
  for (let t = 0; t < I.length; t += 3) {
    const tri = [I[t], I[t + 1], I[t + 2]];
    const near = tri.some((i) => side.has(i) || twins.has(i)) || tri.every((i) => { const [x, y, z] = P(i); return inZone(y, z) && isBody(i) && M.ang(x, z) < M.end * 1.05 && Math.abs(M.s(x, y, z)) < 0.035 && z > M.cz - 0.05; });
    (near ? M.lipTris : keep).push(...tri);
  }
  m.idx = keep;
  for (let i = 0; i < m.n; i++) {
    const [x, y, z] = P(i), a = M.ang(x, z), s = y - M.yAt(a);
    m.aux[i * 4 + 2] = Math.round(255 * clamp(0.5 + (side.has(i) || twins.has(i) ? 0 : s) / 0.08, 0, 1));
    const w = m.w[i], hw = w.get(hb) || 0; if (hw <= 0 || !inZone(y, z)) continue;
    let below;
    if (side.has(i)) below = 0; else if (twins.has(i)) below = 1;
    else if (a < M.end) below = s < 0 ? 1 : 0;
    else { const b = lerp(0.002, M.soft, smooth(M.end, M.end * 1.2, a)); below = clamp(0.5 - s / (2 * b), 0, 1); }
    const jw = below * M.share(x, y, z);
    if (jw > 0.001) { w.set(jb, hw * jw); w.set(hb, hw * (1 - jw)); }
  }

  // order the lip loop from one corner to the other
  const loop = [...new Set(edges.flat())].sort((i, j) => { const a = P(i), b = P(j); return M.sang(a[0], a[2]) - M.sang(b[0], b[2]); });
  const jwOf = (i) => m.w[i].get(jb) || 0;
  const L = loop.map((i) => { const p = P(i), lo = side.get(i) ?? i; return { p, a: M.sang(p[0], p[2]), up: jwOf(i), lo: jwOf(lo) }; });
  M.loop = L;

  const G = { pos: [], nor: [], ext: [], w: [], idx: [] };
  const vert = (p, n, ext, w) => { G.pos.push(p); G.nor.push(n); G.ext.push(ext); G.w.push(w); return G.pos.length - 1; };
  const grid = (nu, nv, fn, face) => {
    const base = G.pos.length, pts = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(fn(i, j));
    const at = (i, j) => pts[clamp(j, 0, nv) * (nu + 1) + clamp(i, 0, nu)].p;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const g = pts[j * (nu + 1) + i];
      let n = cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1)));
      n = len(n) < 1e-10 ? face(g.p) : norm(n);
      if (dot(n, face(g.p)) < 0) n = mul(n, -1);
      vert(g.p, n, g.ext, g.w);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1;
      const n = cross(sub(G.pos[c], G.pos[a]), sub(G.pos[d], G.pos[b]));
      const tri = dot(n, face(G.pos[a])) >= 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
      G.idx.push(...tri);
      // the lining is two-sided so folds in the stretched corners never open holes
      if (G.ext[a][3] !== 7) G.idx.push(tri[0], tri[2], tri[1], tri[3], tri[5], tri[4]);
    }
  };
  const mid = L[Math.floor(L.length / 2)].p, c0 = L[0].p, c1 = L[L.length - 1].p;
  const back = [0, (c0[1] + c1[1]) / 2 - M.smile * 0.6, Math.min(c0[2], M.cz) - M.depth];
  const halfW = Math.max(...L.map((l) => Math.abs(l.p[0])));
  const lipW = 0.07;
  const rows = [0, lipW, 0.3, 0.6, 1];
  const capAt = (l, r, up) => {
    const q = mix(l.p, [l.p[0] * 0.6, back[1], back[2]], r);
    q[1] += (up ? M.palate : -M.floor) * Math.sin(clamp((r - lipW) / 0.5, 0, 1) * Math.PI * 0.5);
    return q;
  };
  const capW = (l, r, up) => (up ? l.up * (1 - r) : lerp(l.lo, 1, smooth(0, 0.5, r)));
  const tOf = (l) => Math.abs(l.a) / M.end;
  for (const up of [true, false]) {
    grid(L.length - 1, rows.length - 1, (i, j) => ({ p: capAt(L[i], rows[j], up), ext: [rows[j], tOf(L[i]), up ? 1 : 0, 5], w: capW(L[i], rows[j], up) }), () => [0, up ? -1 : 1, 0.3]);
  }
  // close the bag along both rear edges and across the back
  const wall = [];
  const A = L[0], B = L[L.length - 1];
  for (const r of rows) wall.push({ l: A, r });
  for (let k = 1; k < 6; k++) wall.push({ k: k / 6 });
  for (const r of [...rows].reverse()) wall.push({ l: B, r });
  const wallAt = (c, up) => {
    if (c.l) return { p: capAt(c.l, c.r, up), w: capW(c.l, c.r, up) };
    return { p: mix(capAt(A, 1, up), capAt(B, 1, up), c.k), w: lerp(capW(A, 1, up), capW(B, 1, up), c.k) };
  };
  const inward = (p) => norm([-p[0], 0, mid[2] - p[2] + 0.01]);
  grid(wall.length - 1, 3, (i, j) => {
    const U = wallAt(wall[i], true), D = wallAt(wall[i], false), v = j / 3;
    return { p: mix(U.p, D.p, v), ext: [v, 0, 0, 6], w: lerp(U.w, D.w, v) };
  }, inward);
  // cheek webs soften the corners
  const near = (t) => L.reduce((b, q) => (Math.abs(q.a / M.end - t) < Math.abs(b.a / M.end - t) ? q : b));
  for (const sg of [-1, 1]) {
    grid(5, 3, (i, j) => {
      const l = near(sg * lerp(M.cheek, 1, i / 5)), r = lerp(0.14, 0.3, i / 5), v = j / 3;
      const p = mix(capAt(l, r, true), capAt(l, r, false), v);
      p[0] *= 1 - 0.12 * Math.sin(v * Math.PI);
      return { p, ext: [v, 0, 0, 6], w: lerp(capW(l, r, true), capW(l, r, false), v) };
    }, (p) => norm([-p[0], 0, 0.05]));
  }

  // tongue: a low dome resting on the floor
  const floorPts = [];
  for (const l of L) for (const r of [0.1, 0.2, 0.3, 0.45, 0.6, 0.8, 1]) floorPts.push(capAt(l, r, false));
  const floorY = (x, z) => {
    let acc = 0, tot = 0;
    for (const q of floorPts) { const w = 1 / ((q[0] - x) ** 2 + (q[2] - z) ** 2 + 2e-4) ** 2; acc += q[1] * w; tot += w; }
    return acc / tot;
  };
  const z0 = lerp(back[2], mid[2], 0.08), z1 = lerp(back[2], mid[2], M.tongueLen ?? 0.8), tw = (M.tongueW ?? 0.6) * halfW, tt = M.tongueT ?? 0.016;
  grid(12, 10, (i, j) => {
    const u = (i / 12) * 2 - 1, v = j / 10, tip = Math.max(0, (v - 0.45) / 0.55);
    const prof = Math.sqrt(Math.max(0, 1 - tip * tip)) * (0.8 + 0.2 * smooth(0, 0.35, v));
    const x = u * tw * Math.max(prof, 0.02), z = lerp(z0, z1, v);
    const dome = Math.sqrt(Math.max(0, 1 - u * u)) * Math.sqrt(Math.max(0, 1 - tip * tip * 0.98));
    return { p: [x, floorY(x, z) + tt * dome - 0.006 * (1 - dome) + 0.002, z], ext: [u, v, 0, 7], w: 1 };
  }, () => [0, 1, 0]);
  M.inner = G;
}

function addInner(P, M) {
  const start = P.idx.length;
  const G = M.inner, base = P.n;
  G.pos.forEach((p, i) => P.v(p, G.nor[i], [['head', 1 - G.w[i]], ['jaw', G.w[i]]], G.ext[i], 1));
  for (let i = 0; i < G.idx.length; i += 3) P.tri(base + G.idx[i], base + G.idx[i + 1], base + G.idx[i + 2]);
  P.both(() => {
    for (const [t, L, r, up] of M.teeth) {
      const l = M.loop.reduce((b, q) => (Math.abs(q.a / M.end - t) < Math.abs(b.a / M.end - t) ? q : b));
      const out = norm([l.p[0] * M.sx, 0, l.p[2] - M.cz]);
      const at = add(add(l.p, out, -(r + 0.016)), [0, up ? -M.floor * 0.5 : M.palate * 0.5, 0]);
      const w = up ? l.lo : l.up;
      thorn(P, at, add([0, up ? 1 : -1, 0], out, -0.1), L + (up ? M.floor : M.palate) * 0.5, r, { w: [['head', 1 - w], ['jaw', w]], up: out, flat: 0.7, sink: 0.008, nu: 6, nv: 3, ao: 0.9, pow: 0.8 });
    }
  });
  M.bare = P.idx.length - start;
}

// ---------------------------------------------------------------- tail

export function tailSamples(T, n = 10) {
  const c = new THREE.CatmullRomCurve3(T.pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), out = [];
  let acc = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n, k = Math.min(T.pts.length - 1.0001, t * (T.pts.length - 1)), j = Math.floor(k), p = c.getPoint(t).toArray();
    if (i) acc += len(sub(p, out[i - 1].p));
    out.push({ p, r: lerp(T.r[j], T.r[j + 1], k - j), u: t, s: acc });
  }
  return out;
}
function tailU(T, p) {
  let best = 1e9, u = 0;
  for (let k = 0; k < T.length - 1; k++) {
    const a = T[k], b = T[k + 1], ba = sub(b.p, a.p), h = clamp(dot(sub(p, a.p), ba) / dot(ba, ba), 0, 1);
    const d = len(sub(p, add(a.p, ba, h))) - lerp(a.r, b.r, h);
    if (d < best) { best = d; u = lerp(a.u, b.u, h); }
  }
  return u;
}
/** GLSL: vec3 tailAt(vec3 p) -> (arc length, angle around with 0 on top, distance to the tail surface). */
function tailGLSL(T, n = 8) {
  const S = tailSamples(T, n); let g = '';
  for (let i = 0; i < n; i++) {
    const a = S[i], b = S[i + 1];
    g += `{ vec3 ta=${v3(a.p)}, ba=${v3(sub(b.p, a.p))}; float h=dot(p-ta,ba)/dot(ba,ba); float hc=clamp(h,0.,1.); vec3 r=p-(ta+ba*hc); float dl=length(r)-mix(${f(a.r)},${f(b.r)},hc);
      if(dl<best){best=dl; vec3 ax=normalize(ba); vec3 up=normalize(cross(vec3(1.,0.,0.),ax)); res=vec3(${f(a.s)}+${i === 0 ? 'h' : 'hc'}*${f(b.s - a.s)}, atan(r.x, dot(r,up)+1e-6), dl);} }\n`;
  }
  return `vec3 tailAt(vec3 p){ float best=9.; vec3 res=vec3(0.);\n${g}return res; }\n`;
}

export function tail(S, T, o = {}) {
  S.with({ group: 'tail', color: 'tail' }, () => {
    const names = S.chain('tail', 'hips', T.pts, T.r, { kind: 'none', bare: true });
    S.tube(T.pts, T.r, { bones: names, k: o.k ?? 0.08, sub: 3, inner: 0.01 });
  });
}

// ---------------------------------------------------------------- sculpt helpers

/** A spike growing out of the surface. Returns the tip. */
export function horn(S, base, dir, L, r, o = {}) {
  const d = norm(dir), tip = o.tip ?? 0.012, k = o.k ?? r * 0.45;
  const opt = { k, bone: o.bone };
  if (o.flat !== undefined) { opt.flat = o.flat; opt.up = o.up; }
  const bend = o.bend || [0, 0, 0];
  const a = add(base, d, -r * (o.sink ?? 0.5)), b = add(add(base, d, L), bend);
  if (o.bend) {
    const m = add(add(base, d, L * 0.5), bend, 0.2);
    S.limb(a, m, r * 1.15, r * 0.55, opt);
    S.limb(m, b, r * 0.55, tip, { ...opt, k: 0.015 });
  } else S.limb(a, b, r * 1.2, tip, opt);
  return b;
}

/** Frame: F forward, X across, U up. */
export function frame(o, fwd, up = [0, 1, 0]) {
  const F = norm(fwd), X = norm(cross(up, F)), U = cross(F, X);
  return { o, F, X, U, at: (x, u, w) => add(add(add(o, X, x), U, u), F, w), dir: (x, u, w) => norm(add(add(mul(X, x), U, u), F, w)) };
}

/** A club-shaped arm in its own shell: round shoulder, narrow elbow, heavy mitt. Call inside S.both. */
export function clubArm(S, { sh, el, wr, H, r = 0.09, neck = 0.052, mitt = 0.085, len: L = 0.06 }) {
  S.bone('armL', 'chest', sh); S.bone('foreL', 'armL', el); S.bone('handL', 'foreL', wr);
  S.limb(add(sh, [-0.08, 0, -0.01]), sh, r * 0.7, r * 0.9, { bone: 'armL' });
  S.ball(mix(sh, el, 0.3), [r, r, r * 1.12], { bone: 'armL', dir: sub(el, sh), k: 0.02 });
  S.limb(mix(sh, el, 0.5), el, r * 0.8, neck, { bone: 'armL', k: 0.02 });
  S.limb(el, mix(el, wr, 0.3), neck, neck * 1.05, { bone: 'foreL', k: 0.015 });
  S.limb(mix(el, wr, 0.35), wr, neck * 1.2, mitt * 0.95, { bone: 'foreL', k: 0.02 });
  S.ball(H.at(0, 0, L * 0.4), [mitt * 1.05, mitt * 0.85, mitt * 0.6 + L * 0.5], { bone: 'handL', dir: H.F, up: H.U, k: 0.03 });
}

/** Three claws fanned around the end of a mitt. */
export function mittClaws(P, H, { reach, spread, len: L, r, fan = 0.5, lift = 0.35, curl = 0.2, bone = 'handL', back = 0.25 }) {
  for (const [a, b] of [[-1, -0.15], [0, 1], [1, -0.15]]) {
    const off = [a * spread, b * spread * lift + (a ? -spread * 0.1 : 0)];
    const at = H.at(off[0], off[1], reach - (a ? spread * back : 0));
    P.claw(at, H.dir(a * fan, b * fan * 0.5, 1), L, r, { hook: H.dir(0, -1, 0), w: bone, curl, nu: 8, nv: 4, part: PART.claw });
  }
}

/** A pointed tooth or thorn as a mesh part. */
export function thorn(P, at, dir, L, r, o = {}) {
  const d = norm(dir), bend = o.bend || [0, 0, 0];
  const a = add(at, d, -(o.sink ?? r * 0.8)), b = add(add(at, d, L), bend), m = add(mix(a, b, 0.55), bend, 0.2);
  const fl = o.flat ?? 1, pw = o.pow ?? 0.85;
  P.sweep(bez(a, m, b), (t) => { const R = r * Math.pow(1 - t, pw) * (1 + (o.flare || 0) * (1 - smooth(0, 0.4, t))); return [R, R * fl]; },
    { up: o.up || [0, 0, 1], nu: o.nu || 8, nv: o.nv || 5, w: o.w, part: o.part || PART.claw, ao: (t) => (o.ao ?? 0.8) + (1 - (o.ao ?? 0.8)) * smooth(0.1, 0.6, t) });
}

// ---------------------------------------------------------------- ears

function loop(pts, n) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal');
  const out = c.getSpacedPoints(n).slice(0, n).map((p) => [p.x, p.y]);
  let area = 0; out.forEach((p, i) => { const q = out[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; });
  if (area < 0) out.reverse();
  return out;
}

/**
 * A cupped ear in its own plane: x runs from the root outward, y up.
 * o: { at, x, n, outline, center, rim, depth, thick, bend, cup, scale, tufts: [{ a, len, w, w0, w1, skew }] }
 * Each tuft pulls the outline out around angle `a` (radians, seen from `center`).
 */
export function ear(o) {
  const k = o.scale ?? 1, X = norm(o.x), N = norm(add(o.n, X, -dot(o.n, X))), Y = cross(N, X);
  const C = [o.center[0] * k, o.center[1] * k];
  const base = loop(o.outline.map((p) => [p[0] * k, p[1] * k]), 180);
  const rim = (o.rim ?? 0.025) * k, depth = (o.depth ?? 0.05) * k, th = (o.thick ?? 0.016) * k;
  const tufts = (o.tufts || []).map((t) => ({ skew: 0, ...t, w0: t.w0 ?? t.w ?? 0.3, w1: t.w1 ?? t.w ?? 0.3, len: t.len * k }));
  // radius of the base outline along an angle
  const rad = (a) => {
    const dx = Math.cos(a), dy = Math.sin(a); let best = 0;
    for (let i = 0; i < base.length; i++) {
      const p = base[i], q = base[(i + 1) % base.length], ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) continue;
      const px = p[0] - C[0], py = p[1] - C[1], t = (px * ey - py * ex) / den, u = (px * dy - py * dx) / den;
      if (t > 0 && u >= 0 && u <= 1) best = Math.max(best, t);
    }
    return best;
  };
  const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const pull = (a) => {
    let e = 0, sk = 0;
    for (const t of tufts) {
      const d = wrapA(a - t.a), u = Math.max(0, 1 - Math.abs(d) / (d < 0 ? t.w0 : t.w1)), v = Math.pow(u, t.pow ?? 1.4) * t.len;
      if (v > e) { e = v; sk = t.skew * u * u; }
    }
    return [e, sk];
  };
  const nu = o.nu || 36, angs = [];
  for (let i = 0; i < nu; i++) { const a = (i / nu) * Math.PI * 2; if (!tufts.some((t) => { const d = wrapA(a - t.a); return d > -t.w0 - 0.04 && d < t.w1 + 0.04; })) angs.push(a); }
  for (const t of tufts) for (const u of [-1, -0.5, -0.2, -0.06, 0.06, 0.2, 0.5, 1]) angs.push((((t.a + u * (u < 0 ? t.w0 : t.w1)) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2));
  angs.sort((a, b) => a - b);
  const cols = angs.map((a) => { const R = rad(a), [e, sk] = pull(a); return { a, R, e, sk }; });
  const L = Math.max(...base.map((p) => p[0]));
  const warp = (x, y) => { const t = smooth(0.2 * L, L * 1.1, x); return -(o.bend ?? 0.05) * k * t * t + (o.cup ?? 0) * k * ((y - C[1]) / (0.4 * L)) ** 2; };
  const W = (x, y, z) => add(add(add(o.at, X, x), Y, y), N, z + warp(x, y));
  const wt = (x) => { const t = smooth(0.2 * L, 0.65 * L, x); return [['earL', 1 - t], ['earTipL', t]]; };
  return {
    bones(S) { S.bone('earL', 'head', o.at); S.bone('earTipL', 'earL', add(o.at, X, L * 0.4)); },
    build(P) {
      // rings: [fraction of the bowl radius, fraction across the rim and tuft, side]
      const rings = [[0, 0, 1], [0.4, 0, 1], [0.68, 0, 1], [0.86, 0, 1], [1, 0, 1], [1, 0.4, 1], [1, 0.8, 1], [1, 1, 0], [1, 0.6, -1], [0.95, 0, -1], [0.6, 0, -1], [0, 0, -1]];
      P.grid(cols.length, rings.length - 1, (u, v, i, j) => {
        const { a, R, e, sk } = cols[i], [rb, rr, side] = rings[j];
        const B = Math.max(R - rim, R * 0.3), r = B * rb + (R + e - B) * rr, aa = a + sk * rr;
        const x = C[0] + Math.cos(aa) * r, y = C[1] + Math.sin(aa) * r;
        const bd = r - B, edge = Math.sqrt(clamp(1 - rr, 0, 1)), thin = 1 - 0.6 * rr * clamp(e / (rim * 3), 0, 1);
        const deep = smooth(0, depth * 1.3, -bd);
        let z = 0;
        if (side > 0) z = th * edge * thin - depth * deep;
        if (side < 0) z = -th * 0.8 * edge * thin - depth * 0.9 * smooth(-rim, depth * 2.2, -bd);
        return { p: W(x, y, z), w: wt(x), ext: [x / k, y / k, side > 0 ? Math.min(bd, rim * 1.5) / k : 0.04, PART.ear], ao: side > 0 ? 1 - 0.2 * deep : 0.95 };
      }, { wrap: true, flip: true });
      for (const T of o.prongs || []) {
        const sc = (p) => [p[0] * k, p[1] * k], A = sc(T.from), B = sc(T.to), bend = sc(T.bend || [0, 0]), r = T.r * k;
        const mid = [(A[0] + B[0]) / 2 + bend[0], (A[1] + B[1]) / 2 + bend[1]];
        P.sweep(bez(W(A[0], A[1], 0.004), W(mid[0], mid[1], 0.004), W(B[0], B[1], 0)), (t) => { const R = r * Math.pow(1 - t, T.pow ?? 0.8); return [R, R * (T.flat ?? 0.8)]; },
          { up: N, nu: 10, nv: 6, w: (t) => wt(lerp(A[0], B[0], t)), ext: () => [0.2, 0.2, 0.04, PART.ear] });
      }
    },
  };
}

// ---------------------------------------------------------------- shading

/** Shading for the shared mesh parts; `body` runs for baked skin and `inner` is a GLSL distance for the ear's inner patch. */
export function skinGLSL({ inner, body, sheen = 0.45, lip }) {
  return /* glsl */`{
  vec3 hide = fPal(0, p.y);
  col = hide; gSheen = ${f(sheen)};
  if (vExt.w > 4.5) { // mouth
  ${mawGLSL(lip)}
  } else if (vExt.w > 2.5) { // ear
    vec2 e = vExt.xy;
    float inner = fFill(vExt.z);
    float disc = ${inner};
    vec3 deep = mix(uPal2[5], uPal[5], smoothstep(-.12, .14, e.y));
    vec3 lite = mix(uPal2[6], uPal[6], smoothstep(-.1, .12, e.y));
    vec3 ic = mix(deep, lite, fFill(disc));
    ic *= mix(.8, 1., smoothstep(0., .03, -vExt.z));
    col = mix(hide, ic, inner);
    gSheen = .25;
  } else if (vExt.w > .5) { // claws and teeth
    col = mix(uPal2[7], uPal[7], smoothstep(.1, .6, vExt.y)); gSheen = 1.; gSpec = .15;
  } else {
    float mLimb = cLayer(vP0.x), mTail = cLayer(vP0.y);
    ${body}
  }
}`;
}

const GLSL_HEAD = /* glsl */`
float nBox(vec2 p, vec2 b, float r){ vec2 d = abs(p) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
`;

/** The family's angular eye. e.x points away from the nose. */
export function nidoEye(S, F, o) {
  const w = o.w, h = o.h;
  const ir = o.iris || [0.85, 1.15], look = o.look || [-0.15, -0.05], pup = o.pupil || [0.36, 0.55];
  const lw = o.line ?? h * 0.12;
  return eyes(S, F, {
    from: o.from, dir: o.dir, at: o.at, n: o.n, front: o.front ?? 0.2, w, h, tilt: o.tilt ?? -0.2, line: lw, lineLo: o.lineLo ?? 0.6,
    color: o.color, color2: o.color2, color3: o.color3, anger: o.anger ?? 0.55, closedW: w * 0.8, closedT: Math.max(h * 0.13, 0.0035),
    blushAt: o.blushAt ?? [w * 0.2, -h * 1.8], depth: o.depth,
    shape: o.shape || `float tri = cTri(e, vec2(-er.x, -er.y * .2), vec2(er.x * .85, -er.y * .75), vec2(er.x * .75, er.y * .9)) - er.y * ${f(o.round ?? 0.22)};
      shape = fSmax(tri, cEll(e - vec2(er.x * .1, 0.), er * vec2(1.25, 1.15)), er.y * .3);`,
    fill: `ec = mix(uWhite, uWhite * vec3(.7, .72, .85), smoothstep(-er.y * .5, 0., ap) * step(0., e.y) * .5);
      vec2 ic = ip - vec2(er.x * ${f(look[0])}, er.y * ${f(look[1])}); vec2 ir = vec2(er.y * ${f(ir[0])}, er.y * ${f(ir[1])});
      float id = cEll(ic, ir), gy = ic.y / ir.y;
      vec3 icol = mix(uIris2, uIris, smoothstep(-.8, -.1, gy)); icol = mix(icol, uIris3, smoothstep(0., .7, gy));
      icol = mix(icol, uIris3 * .5, smoothstep(${f(-h * 0.16)}, ${f(-h * 0.03)}, id));
      ec = mix(ec, icol, cFill(id));
      ec = mix(ec, uIris3 * .25, cFill(cEll(ic, ir * ${v2(pup[0], pup[1])} * uEye2.w)) * ${f(o.pupilA ?? 0.8)});
      vec2 gp = vec2(ic.x * side, ic.y);
      gl = max(cFill(length(gp - vec2(ir.x * .3, ir.y * .25)) - ir.x * .3), cFill(length(gp - vec2(-ir.x * .35, -ir.y * .4)) - ir.x * .14)) * ${f(o.glint ?? 1)};`,
    extra: `col = mix(col, ink, cFill(fStroke(e, vec2(-er.x * 1.15, -er.y * .1), vec2(er.x * 1.05, er.y * 1.1 - angry * er.y * .2), ${f(lw * 0.4)}, ${f(lw * 1.3)})) * vis * ${f(o.lash ?? 1)});
      ${o.crease === false ? '' : `vec2 cr = e - vec2(er.x * .2, -er.y * .1); float cd = abs(cEll(cr, er * vec2(1.75, 1.9))) - ${f(lw * 0.45)};
      cd = max(cd, max(cr.x + er.x * 1.25, abs(cr.y - er.y * .2) - er.y * .95));
      col = mix(col, uLine, cFill(cd) * .55 * (1. - emo));`}`,
  });
}

/** Nostrils drawn on the snout. */
export function nostrils(at, r = [0.004, 0.007], a = 0.5) {
  return `col = mix(col, uLine, cFill(cEll(cRot(${f(a)}) * (q.xy - ${v2(at[0], at[1])}), ${v2(r[0], r[1])})) * step(${f(at[2] - 0.05)}, p.z) * .8);\n`;
}

// ---------------------------------------------------------------- animation

// Extra channels: aux2 draws the arms inward, aux frees the legs from the floor.
const ZERO = { hy: 0, hz: 0, lean: 0, hp: 0, sq: 0, up: 0, fw: 0, bend: 0, fzL: 0, fzR: 0, angry: 0, tLift: 0, wag: 0, mouth: 0, flap: 0, ear: 0, aux: 0 };

/** Clip set for a heavy biped. `o.poses` and `o.clips` replace whole poses or clips. */
export function bipedAnim(o = {}) {
  const hop = o.hop ?? 0.1, sp = o.speed ?? 1;
  const P = {
    crouch: { hy: -0.05, lean: 0.2, hp: 0.12, sq: 0.08, fw: 0.15, bend: 0.4, ear: -0.4 },
    roar: { lean: -0.18, hp: -0.25, sq: -0.05, up: 0.7, fw: 0.2, bend: 0.4, aux2: -0.2, mouth: 1.25, angry: 1, tLift: 0.5, wag: 1, ear: 0.5 },
    wind: { hz: -0.07, hy: -0.04, twist: -0.6, lean: -0.12, hyaw: 0.5, sq: 0.07, upR: 1.2, fwR: 0.1, fwL: 0.4, upL: 0.2, bend: 0.6, angry: 1, mouth: 0.4, tCurl: -0.6, ear: -0.5 },
    strike: { hz: 0.13, hy: -0.03, twist: 0.55, lean: 0.3, hyaw: -0.45, hp: -0.3, sq: -0.06, upR: 0.2, fwR: 0.7, aux2: 0.25, fwL: -0.6, upL: 0.4, angry: 1, mouth: 1.1, fzL: 0.08, tCurl: 0.7, tLift: 0.3, ear: -0.4 },
    inhale: { hz: -0.05, hy: -0.02, lean: -0.28, hp: -0.3, sq: 0.06, up: 0.4, fw: -0.2, bend: 0.5, angry: 0.8, mouth: 0.3, glow: 0.4, ear: -0.3, tLift: 0.3 },
    exhale: { hz: 0.07, hy: -0.035, lean: 0.28, hp: -0.4, sq: -0.04, up: 0.35, fw: -0.6, angry: 1, mouth: 1.25, glow: 0.5, tLift: 0.5, ear: -0.7, shake: 0.5, fzL: 0.06 },
    hit: { z: -0.07, hz: -0.05, lean: -0.3, hp: -0.25, hr: 0.18, sq: 0.09, up: 0.6, fw: 0.4, hurt: 1, mouth: 0.6, ear: -0.9, tLift: 0.3 },
    cheer: { y: hop, sq: -0.07, lean: -0.12, hp: -0.18, up: 1.1, fw: 0.4, bend: 0.3, happy: 1, mouth: 0.7, blush: 1, wag: 1.5, tLift: 0.6, fy: 0.03, ear: 0.6 },
    land: { hy: -0.05, sq: 0.1, up: 0.5, fw: 0.2, happy: 1, mouth: 0.6, blush: 1, wag: 1.5, ear: -0.3 },
    ko: { down: 1, blink: 1, mouth: 0.35, upL: 0.1, fwL: 0.9, upR: -0.3, fwR: 0.3, bend: 0.2, hp: -0.1, hr: -0.25, aux: 1, ear: -0.6, tCurl: -0.4 },
    guard: { hy: -0.05, hz: -0.02, lean: 0.15, hp: 0.2, sq: 0.06, up: 0.1, fw: 0.3, aux2: 0.6, bend: 0.6, angry: 0.9, blink: 0.3, ear: -1, tCurl: 0.6, fx: 0.02 },
    gather: { hy: -0.05, lean: 0.2, hp: 0.15, sq: 0.07, up: 0.3, fw: 0.3, bend: 1, aux2: 0.2, angry: 1, glow: 0.4, shake: 0.4, fx: 0.03, ear: -0.5, tLift: 0.3 },
    ...o.poses,
  };
  const { crouch, roar, wind, strike, inhale, exhale, hit, cheer, land, ko, guard, gather } = P;
  const after = P.after || { ...strike, hz: 0.1, mouth: 0.6, upR: -0.1, fwR: 0.5 };
  const clips = {
    intro: [1.5 * sp, [[0, { ...crouch, sq: 0.14, blink: 1 }], [0.14, { ...crouch, angry: 0.6 }], [0.28, { y: hop, sq: -0.08, lean: -0.1, hp: -0.2, up: 0.6, mouth: 0.8, angry: 0.8, fy: 0.03, ear: 0.4 }, 'out'], [0.38, { ...crouch, angry: 1, sq: 0.12 }, 'in'], [0.52, { ...roar, shake: 0.7 }, 'back'], [0.68, { ...roar, shake: 0.5, hyaw: 0.2 }], [0.82, { ...roar, shake: 0.3, hyaw: -0.15 }], [1, {}]]],
    attack: [0.8, [[0, {}], [0.3, wind, 'out'], [0.46, strike, 'snap'], [0.68, after], [1, {}]]],
    shoot: [1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, hz: 0.05, shake: 0.3 }], [1, {}]]],
    charge: [1.1, [[0, {}], [0.25, gather, 'out'], [0.8, { ...gather, hy: -0.065, mouth: 0.6, glow: 1, shake: 1, up: 0.45, tLift: 0.6, wag: 1 }], [1, {}]]],
    hit: [0.6, [[0, { ...hit, sq: 0.13 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.1, hp: 0.1, angry: 0.7, blink: 0.4 }], [1, {}]]],
    faint: [1.3, [[0, hit], [0.22, { ...hit, hurt: 0.6, blink: 0.5, roll: 0.07 }, 'out'], [0.42, { hy: -0.06, lean: 0.25, hp: 0.3, blink: 1, mouth: 0.3, roll: -0.05, ear: -0.6, up: 0.1 }], [0.72, { ...ko, sq: 0.06 }, 'in'], [0.82, { ...ko, y: 0.03 }, 'out'], [1, ko]]],
    guard: [1.0, [[0, {}], [0.2, { ...guard, glow: 0.4 }, 'back'], [0.78, guard], [1, {}]]],
    happy: [1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]],
    taunt: [1.4, [[0, {}], [0.15, { ...crouch, angry: 0.8 }, 'out'], [0.32, { ...roar, lean: 0.15, hp: -0.3, shake: 0.6 }, 'back'], [0.5, { ...roar, lean: 0.15, hp: -0.3, hr: 0.15, shake: 0.4 }], [0.68, { ...roar, lean: 0.15, hp: -0.3, hr: -0.15, shake: 0.4 }], [0.82, { ...roar, lean: 0.1, hp: -0.2, mouth: 0.7 }], [1, {}]]],
    ...o.clips,
  };
  return {
    plan: 'biped', fall: 'none', headAmp: o.headAmp ?? 0.75, stride: 0, lift: 0, cadence: o.cadence ?? 9, waddle: o.waddle ?? 0.08, squash: 0.6, energy: o.energy ?? 0.8, breath: 2.4,
    idle: o.idle || {},
    battle: { ...ZERO, hy: -0.02, lean: 0.08, hp: -0.06, up: 0.12, fw: 0.2, bend: 0.3, fzL: 0.04, fzR: -0.04, angry: 0.45, tLift: 0.15, wag: 0.3, mouth: 0.15, ...o.battle },
    windup: { ...ZERO, hz: -0.06, hy: -0.04, lean: -0.12, hp: 0.1, sq: 0.07, up: 0.3, fw: -0.4, bend: 0.4, angry: 1, tLift: 0.3, ear: -0.4 },
    strike: { ...ZERO, hz: 0.1, hy: -0.02, lean: 0.25, hp: -0.2, sq: -0.05, up: 0.3, fw: 0.8, angry: 1, mouth: 1, tLift: 0.2, ear: -0.3 },
    ...clipSet(clips),
    fidgets: o.fidgets || [
      clip(2.6, [[0, {}], [0.2, { hyaw: 0.6, hr: 0.12, twist: 0.2, ear: 0.5 }], [0.45, { hyaw: 0.6, hr: 0.12, twist: 0.2 }], [0.65, { hyaw: -0.5, hr: -0.1, twist: -0.15, ear: 0.5 }], [0.85, { hyaw: -0.5, hr: -0.1 }], [1, {}]]),
      clip(2.4, [[0, {}], [0.3, { lean: -0.18, hp: -0.35, up: 0.9, fw: 0.2, sq: -0.05, blink: 1, mouth: 1.1, tLift: 0.4 }], [0.6, { lean: -0.2, hp: -0.35, up: 1.0, fw: 0.2, sq: -0.05, blink: 1, mouth: 0.9, tLift: 0.4, shake: 0.2 }], [1, {}]]),
      clip(1.8, [[0, {}], [0.2, { tCurl: 0.8, tLift: 0.5, side: 0.06, hr: 0.15 }], [0.4, { tCurl: -0.8, tLift: 0.5, side: -0.06, hr: -0.15 }], [0.6, { tCurl: 0.7, tLift: 0.4, side: 0.05, hr: 0.1, happy: 1 }], [0.8, { tCurl: -0.4, happy: 1 }], [1, {}]]),
    ],
  };
}

/**
 * Drives a stocky biped. o: { fall:{tilt, roll, shift}, stride, lift, pole, arm:{fw, up, in, bend}, earAmp, tail:{wag, lift, curl, rest} }
 */
export function bipedRig(o = {}) {
  const A = { fw: 0.8, up: 0.7, in: 0.6, bend: 0.7, ...o.arm }, T = { wag: 0.07, lift: 0.12, curl: 0.16, rest: 0, ...o.tail };
  const fall = { tilt: -0.2, roll: 1.4, at: [0, 0.4, 0], shift: [0.12, 0], ...o.fall };
  return (ctx) => {
    const { B } = ctx;
    const legs = ['L', 'R'].map((s) => new Limb(ctx, 'thigh' + s, 'calf' + s, 'paw' + s, o.pole || [0.3, 0, 1]));
    const tl = []; for (let i = 0; B['tail' + i]; i++) tl.push(B['tail' + i]);
    const ey = new Spring(140, 9), ez = new Spring(140, 9); let py = 0, pz = 0, wag = Math.random() * 6;
    return (c) => {
      const { o: k, t, dt, mv, gait } = c;
      const dn = clamp(k.down, 0, 1), free = clamp(k.aux, 0, 1), live = 1 - dn;
      const y = k.y + k.hy, z = k.z + k.hz + k.lean * 0.1;
      if (dt > 0) { ey.v += clamp((y - py) / dt, -3, 3) * dt * 30; ez.v += clamp((z - pz) / dt, -3, 3) * dt * 30; }
      py = y; pz = z;
      const sy = clamp(ey.step(0, dt), -0.5, 0.5), sz = clamp(ez.step(0, dt), -0.5, 0.5);
      wag += dt * (2.2 + k.wag * 4.5 + mv * 4);
      const g = Math.sin(gait);
      B.hips.position.x += g * 0.012 * mv;
      B.hips.rotation.x -= mv * 0.03;
      B.chest.rotation.x -= mv * 0.08;
      B.chest.rotation.y -= g * 0.12 * mv;

      ['L', 'R'].forEach((s, i) => {
        const sg = i ? -1 : 1, up = k['up' + s], fw = k['fw' + s] * (1 - 0.5 * mv);
        const idle = Math.sin(t * 2.4 + i) * 0.03 * live;
        rot(B['arm' + s], sg, -fw * A.fw + idle, -k.aux2 * A.in, up * A.up, 'YXZ');
        rot(B['fore' + s], sg, -k.bend * A.bend * 0.8, -k.aux2 * 0.35 - k.bend * A.bend * 0.3, 0);
        rot(B['hand' + s], sg, Math.sin(t * 2.1 + sg) * 0.05 * live, 0, 0);
        const tw = (pulse(t, 4.1 + i * 0.8, 0.22, i * 1.3) + 0.7 * pulse(t, 4.1 + i * 0.8, 0.2, i * 1.3 - 0.28)) * live;
        const ear = clamp(k.ear, -1.2, 1.2), ea = o.earAmp ?? 1;
        const back = (-ear * 0.3 + sz * 0.4 + mv * 0.12 + tw * 0.18) * ea + (i ? 0 : 0.7 * dn), lift = (ear * 0.18 - sy * 0.4 + Math.sin(t * 2 + i) * 0.02 * live) * ea;
        rot(B['ear' + s], sg, 0, back, lift, 'YZX');
        rot(B['earTip' + s], sg, 0, back * 0.4 + tw * 0.12, lift * 0.5 - sy * 0.25 * ea, 'YZX');

        const [st, lf] = stepCycle(gait + i * Math.PI);
        const L = legs[i], fy = k['fy' + s];
        const ko = o.koLeg || [-0.35, 0.25, 0.4];
        rot(L.up, sg, ko[0] * free * (i ? 1.3 : 0.8), 0, (i ? -0.05 : -0.1) * free); rot(L.lo, sg, ko[1] * free, 0, 0); rot(L.end, sg, ko[2] * free, 0, 0);
        L.place(k.fx, fy + lf * (o.lift ?? 0.05) * mv, k['fz' + s] + st * (o.stride ?? 0.07) * mv, lf * 0.25 * mv + fy * 4, 0, 0, free);
      });
      const n = tl.length;
      tl.forEach((b, i) => {
        const f1 = (i + 1) / n, sc = 4 / Math.max(n, 3);
        const w = Math.sin(wag - i * 0.7) * (T.wag + 0.12 * k.wag) * (0.6 + f1 * 0.6) * live * sc;
        const lift = (Math.max(k.tLift, -0.2) * T.lift * sc + Math.sin(wag * 0.5 - i) * 0.012) * live;
        b.rotation.set(lift + (i === 0 ? -B.hips.rotation.x * 0.8 : 0) + (T.down || 0) * dn, w + (k.tCurl * T.curl + T.rest) * sc, 0);
      });
      if (dn > 0) { pivotAbout(c, fall.at, dn * fall.tilt, 0, dn * fall.roll); c.pivot.position.x += dn * fall.shift[0]; c.pivot.position.z += dn * fall.shift[1]; }
    };
  };
}

// ---------------------------------------------------------------- assembly

/**
 * Wraps the shared creature maker. Extra fields: maw (from maw()), tail { pts, r }, relax.
 * build(S, def) sculpts; the jaw bone is added for you.
 */
export function nido(def) {
  const M = def.maw;
  const mod = make({
    ...def,
    glslHead: GLSL_HEAD + (M ? M.glsl : '') + (def.tail ? tailGLSL(def.tail) : '') + (def.glslHead || ''),
    parts(P, S) { def.parts?.(P, S); if (M) addInner(P, M); },
    build(S, full) {
      def.build(S, full);
      if (M) {
        S.bone('jaw', 'head', [0, M.hinge[0], M.hinge[1]]);
        S.mouth({ at: def.mouthAt || [0, M.y, M.cz + 0.2], n: [0, 0, 1], none: true, inside: M.inside ?? 0x8a2434, tongue: M.tongue ?? 0xf08a90 });
        full.glslFace = mawCode(M) + (full.glslFace || '');
      }
    },
    rig(ctx) {
      const drive = def.rig(ctx), jaw = ctx.B.jaw;
      return (c) => {
        drive(c);
        if (M) {
          const open = clamp(Math.max(c.o.mouth, M.rest * (1 - clamp(c.o.down, 0, 1))) + c.o.jaw, 0, 1.3);
          c.u.uFace.value.x = open;
          jaw.rotation.x = open * M.open;
          c.B.head.rotation.x -= Math.max(0, open - M.rest) * (M.tilt ?? 0.12);
        }
      };
    },
  });
  const full = mod.def, attach = full.attach;
  full.attach = (ctx) => {
    const geo = ctx.mesh.geometry;
    if (!geo.attributes.aExt) refine(geo, mod.sculpt(), def);
    const res = attach(ctx);
    if (M) {
      // no rim glow inside the mouth
      const mat = ctx.mesh.material, base = mat.onBeforeCompile;
      mat.onBeforeCompile = (sh, r) => {
        base(sh, r);
        sh.fragmentShader = sh.fragmentShader.replace('float fr = 1.-max(dot(normal,Vd),0.);', 'float fr = (1.-max(dot(normal,Vd),0.))*(1.-gIn);');
      };
    }
    const line = ctx.pivot.children.find((c) => c !== ctx.mesh && c.isSkinnedMesh);
    if (M && !geo.userData.lineGeo) {
      // the mouth and the skin around it get no outline
      const I = geo.index.array, lined = I.length - M.bare, all = new Uint16Array(I.length + M.lipTris.length);
      all.set(I); all.set(M.lipTris, I.length);
      geo.setIndex(new THREE.BufferAttribute(all, 1));
      const g = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) g.setAttribute(k, geo.attributes[k]);
      g.setIndex(geo.index); g.setDrawRange(0, lined); g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere;
      geo.userData.lineGeo = g;
    }
    if (line && M) line.geometry = geo.userData.lineGeo;
    return res;
  };
  return mod;
}
