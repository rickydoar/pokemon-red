// Shared helpers for Gastly, Haunter and Gengar: slanted ghost eyes, wide grins, spikes,
// a retractable tongue, spectral wisps and a small rig toolkit with ground contact.
import * as THREE from 'three';
import { ranges, diffuse } from './diffuse.js';
import { creature, clip as kitClip } from '../kit/index.js';
import { BATTLE, WINDUP, STRIKE } from '../kit/clips.js';
import { shader, QUALITY } from '../../shared.js';
import { rng } from '../../../core.js';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const V = (a) => (a?.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
export const arr = (v) => [v.x, v.y, v.z];
export const TAU = Math.PI * 2;
export const envelope = (k, a = 0.15, b = 0.85) => smooth(0, a, k) * (1 - smooth(b, 1, k));
export const SIDES = [['L', 1], ['R', -1]];

// ---------- clips ----------
// Named channels stored in kit channels these rigs leave unused.
const ALIAS = { lick: 'jaw', fx: 'aux', grow: 'aux2', grip: 'fold', free: 'beat', wink: 'bz', glare: 'by', flare: 'tCurl', whirl: 'flap', toe: 'blush' };
const pose = (o) => { const r = {}; for (const k in o) r[ALIAS[k] || k] = o[k]; return r; };
export const ch = (o, n) => o[ALIAS[n]];
export const clip = (dur, keys, extra) => kitClip(dur, keys.map(([t, o, e]) => [t, pose(o), e]), extra);
/** Bake fn(k) -> pose into dense linear keys. */
export function gen(dur, n, fn, extra) {
  const keys = []; for (let i = 0; i <= n; i++) keys.push([i / n, i === n && !extra?.hold ? {} : fn(i / n), 'lin']);
  return clip(dur, keys, extra);
}
const over = (base) => (o) => ({ ...Object.fromEntries(Object.keys(base).map((k) => [k, 0])), ...pose(o) });
export const battle = over(BATTLE), windup = over(WINDUP), strike = over(STRIKE);
export const scalePose = (o, k) => { const r = {}; for (const c in o) r[c] = o[c] * k; return r; };
/** Attack and shoot clips with matching wind-up-free variants. */
export function moves({ wind, hit, follow = hit, inhale, blow, after = blow }) {
  return {
    clips: {
      attack: clip(0.75, [[0, {}], [0.3, wind, 'out'], [0.46, hit, 'snap'], [0.68, follow], [1, {}]]),
      shoot: clip(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, blow, 'snap'], [0.78, after], [1, {}]]),
    },
    fast: {
      attack: clip(0.55, [[0, wind], [0.25, hit, 'snap'], [0.55, follow], [1, {}]]),
      shoot: clip(0.8, [[0, inhale], [0.15, blow, 'snap'], [0.72, after], [1, {}]]),
    },
  };
}

// ---------- GLSL ----------
export const f = (v) => (+v).toFixed(5);
export const v2 = (a, b) => (Array.isArray(a) ? `vec2(${f(a[0])},${f(a[1])})` : `vec2(${f(a)},${f(b)})`);
export const v3 = (a) => `vec3(${f(a[0] ?? a.x)},${f(a[1] ?? a.y)},${f(a[2] ?? a.z)})`;

const HEAD = /* glsl */`
uniform vec4 uFx;   // wink, glare, fx, down
uniform vec3 uInk;  // stroke color for closed eyes
uniform vec3 uAura;
vec3 gEmit = vec3(0.);
float gRim = 1.;
float gCap(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-8),0.,1.); return length(pa-ba*h)-mix(ra,rb,h); }
float gBow(vec2 p, float w, float h, float th){
  float x = clamp(p.x/w, -1., 1.); float y = h*(1.-x*x); float sl = -2.*h*x/w;
  float d = abs(p.y-y)/sqrt(1.+sl*sl) - th*(.35+.65*sqrt(max(1.-x*x,0.)));
  return max(d, abs(p.x)-w);
}
float gChevron(vec2 p, float r, float th){
  return min(gCap(p, vec2(r*.8,r*.7), vec2(-r*.7,0.), th*.8, th*1.05), gCap(p, vec2(r*.8,-r*.7), vec2(-r*.7,0.), th*.8, th*1.05));
}
// Triangle wave 0..1..0 with period 1.
float gTri(float x){ return 1.-abs(fract(x)*2.-1.); }
`;

/** Declares `vec2 name`: face coordinates wrapped around a vertical axis at z = cz. */
export const wrap = (name, cz, cy, r, src = 'p') => `vec2 ${name} = vec2(atan(${src}.x, ${src}.z-(${f(cz)})+1e-6)*${f(r)}, ${src}.y-${f(cy)});`;

/**
 * Slanted ghost eye. Needs `vec2 e` with +x outward.
 * a, b: inner and outer corners. dep: depth of the lower lid below the brow.
 * skew < 1 moves the fullest part inward; full < 1 squares the lid off.
 * pup: [x, y, rx, ry]. fill: GLSL writing `ec` from `gy` (0 brow..1 lid) and `d` (distance inside).
 */
export function ghostEye({ a, b, dep, skew = 0.8, full = 0.6, sag = 0, pup, line = 0.004, brow = 0.008, ext = 0.012, extIn = 0.006, fill, angryK = 1, expr, exprAt, exprW = 1, look = 0.012, ink = 'uLine', glare = 'uIris' }) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
  const R = expr || L * 0.36;
  const at = exprAt || [(a[0] + b[0]) / 2 + dy * dep * 0.4, (a[1] + b[1]) / 2 - dx * dep * 0.4];
  return /* glsl */`{
    float blink = uEye.x, angry = uEye.y*${f(angryK)}, happy = uEye.z, hurt = uEye.w, wide = uEye2.z;
    if (side > 0.) happy = max(happy, uFx.x);
    vec2 A = ${v2(a)}, D = ${v2(dx, dy)}, N = vec2(D.y, -D.x);
    const float L = ${f(L)}, DEP = ${f(dep)};
    vec2 rel = e - A; float s = dot(rel, D)/L, h = dot(rel, N);
    float sc = clamp(s, 0., 1.);
    float w_ = pow(max(sc, 1e-4), ${f(skew)});
    float pr = pow(max(sin(w_*3.14159), 0.), ${f(full)});
    float low = DEP*pr*(1.+wide*.06-angry*.12);
    float shutY = DEP*.55*pr;
    float lid = ${f(sag)}*4.*sc*(1.-sc) - wide*DEP*.18*pr + angry*DEP*(.22-.18*sc)*min(1., pr*1.6);
    lid = mix(lid, shutY, blink);
    float ends = max(-s, s-1.)*L;
    // slope correction keeps the outline even near the corners
    float sl = min(DEP/L*3.*(1.-pr)*(1.-pr), 3.);
    float dL = (h-low)/sqrt(1.+sl*sl);
    float shape = max(max(lid-h, dL), ends);
    float shut = smoothstep(.35,.6,max(happy,hurt));
    float vis = (1.-shut)*(1.-smoothstep(.85,1.,blink));
    float inside = cFill(shape)*vis;
    float gy = clamp(h/max(DEP*pr, 1e-3), 0., 1.), d = -shape;
    vec3 ec = uWhite;
    ${fill}
    vec2 ip = e - ${v2(pup[0], pup[1])} - vec2(uEye2.x*side, uEye2.y)*${f(look)} - N*angry*DEP*.12;
    float pd = cEll(ip, ${v2(pup[2], pup[3])}*uEye2.w*(1.-wide*.2));
    ec = mix(ec, vec3(.012,.008,.02), cFill(pd));
    float ow = mix(${f(line)}, ${f(brow)}, 1.-smoothstep(0., DEP*.4, h-lid));
    float ol = cFill(shape-ow);
    vec2 lb = vec2(s*L, h-lid);
    float tick = gCap(lb, vec2(L*.85, ${f(-brow * 0.3)}), vec2(L+${f(ext)}, ${f(-brow * 0.4)}), ${f(brow * 0.8)}, ${f(brow * 0.2)});
    tick = min(tick, gCap(lb, vec2(L*.12, ${f(-brow * 0.3)}), vec2(${f(-extIn)}, ${f(-brow * 0.2)}), ${f(brow * 0.7)}, ${f(brow * 0.25)}));
    col = mix(col, ${ink}, max(ol, cFill(tick))*vis);
    col = mix(col, ec, inside); gEye = inside;
    gEmit += ${glare}*uFx.y*inside*(1.-cFill(pd))*.8;
    float T = ${f(R * 0.15 * exprW)};
    vec2 x = e - ${v2(at)};
    float cl = gBow(vec2(s*L-L*.5, h-DEP*.15), L*.46, DEP*.35, T*.85);
    col = mix(col, uInk, cFill(cl)*smoothstep(.8,.95,blink)*(1.-shut));
    col = mix(col, uInk, cFill(gBow(x+vec2(0.,${f(R * 0.3)}), ${f(R)}, ${f(R * 0.65)}, T))*smoothstep(.35,.6,happy));
    col = mix(col, uInk, cFill(gChevron(x, ${f(R * 0.95)}, T))*smoothstep(.35,.6,hurt));
  }`;
}

/**
 * Crescent mouth. Needs `vec2 m`. Sets up the frame and calls `body` with:
 * t (0..1 across), top, bot (edge heights), d (signed distance), v (0 bottom..1 top), op, H (local height).
 * `body` writes `vec3 mc`.
 */
export function grin({ w, rise, depth, open, p = 2, q = 2.4, rr = 0.7, lift = 0.15, line = 0.004, tick = 0.02, body, after = '', fangAt = 0.6, ink = 'uLine', hurtK = 0.6, narrow = 0.06 }) {
  return /* glsl */`{
    const float MW = ${f(w)}, MR = ${f(rise)}, MD = ${f(depth)}, MO = ${f(open)};
    float op = clamp(uFace.x, 0., 1.3), hurt = uEye.w, joy = uEye.z;
    float mw = MW*(1.-${f(narrow)}*min(op,1.)-.12*hurt);
    float t = abs(m.x)/mw, tc = min(t, 1.);
    float rs = MR*(1.-hurt*${f(hurtK)}+joy*.15);
    float top = rs*pow(tc, ${f(p)});
    float dtop = rs*${f(p)}*pow(max(tc,1e-3), ${f(p - 1)})/mw;
    float prof = pow(max(1.-pow(tc, ${f(q)}), 0.), ${f(rr)});
    float H = (MD + MO*op)*prof;
    top += MO*op*${f(lift)}*prof;
    float bot = top - H;
    float slope = clamp((MD+MO*op)/mw*tc*tc*2.2, 0., 2.5);
    float dT = (m.y-top)/sqrt(1.+dtop*dtop), dB = (bot-m.y)/sqrt(1.+slope*slope);
    float d = max(max(dT, dB), (t-1.)*mw);
    float v = clamp((m.y-bot)/max(H,1e-4), 0., 1.);
    vec3 mc = uMouth;
    ${body}
    float tk = gCap(vec2(abs(m.x), m.y), vec2(mw*.97, rs*.95), vec2(mw+${f(tick)}, rs+${f(tick * 0.8)}), ${f(line * 1.1)}, ${f(line * 0.3)});
    col = mix(col, ${ink}, cFill(min(d-${f(line)}, tk)));
    float inM = cFill(d); col = mix(col, mc, inM); gIn = inM;
    ${after ? `float fangX = mw*${f(fangAt)}, fangY = rs*${f(fangAt ** p)} + MO*op*${f(lift * (1 - fangAt ** q) ** rr)};` : ''}
    ${after}
  }`;
}

// ---------- sculpting ----------
/** A tapered spike blended into the SDF. */
export function horn(S, a, b, r, o = {}) {
  const A = V(a), B = V(b), bend = V(o.bend || [0, 0, 0]), n = o.n || 4, tip = o.tip ?? 0.008;
  const P = (t) => arr(A.clone().lerp(B, t).addScaledVector(bend, 4 * t * (1 - t)));
  const R = (t) => lerp(r, tip, Math.pow(t, o.pow || 1));
  const { bend: _b, n: _n, tip: _t, pow: _p, bones, ...rest } = o;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    S.limb(P(t0), P(t1), R(t0), R(t1), { ...rest, k: i ? 0.006 : (o.k ?? 0.04), ...(bones ? { bone: bones[Math.min(bones.length - 1, Math.floor(t0 * bones.length))] } : {}) });
  }
}

// ---------- extra skinned geometry ----------
function pack(S, w) {
  const W = (typeof w === 'string' ? [[w, 1]] : w).filter((x) => x[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const tot = W.reduce((a, x) => a + x[1], 0); let acc = 0; const q = [0, 0, 0, 0], ix = [0, 0, 0, 0];
  W.forEach(([b, x], i) => { ix[i] = typeof b === 'number' ? b : S.bi[b]; if (ix[i] === undefined) throw new Error('unknown bone ' + b); q[i] = Math.round((x / tot) * 255); acc += q[i]; });
  q[0] += 255 - acc; return [ix, q];
}
export const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal');
export function chainW(bones, t) {
  if (bones.length === 1) return bones[0];
  const x = clamp(t * bones.length - 0.5, 0, bones.length - 1.0001), i = Math.floor(x);
  return [[bones[i], 1 - (x - i)], [bones[i + 1], x - i]];
}

class Geo {
  constructor(S) { this.S = S; this.pos = []; this.nor = []; this.si = []; this.sw = []; this.aux = []; this.paint = []; this.idx = []; }
  get n() { return this.pos.length / 3; }
  /** Closed surface through rings of points. attr(i, j, p) -> { w, ao, face, paint: { layer: 0..1 } } */
  rings(rows, attr) {
    const nv = rows.length, nu = rows[0].length, base = this.n, tris = [], P = rows.flat();
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, b = j * nu + ((i + 1) % nu); tris.push([a, b, b + nu], [a, b + nu, a + nu]); }
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), e3 = new THREE.Vector3(); let vol = 0;
    for (const [a, b, c] of tris) vol += e1.subVectors(P[a], P[0]).dot(e3.crossVectors(e2.subVectors(P[b], P[0]), e3.subVectors(P[c], P[0])));
    const N = P.map(() => new THREE.Vector3());
    for (const t of tris) {
      if (vol < 0) t.reverse();
      e3.crossVectors(e1.subVectors(P[t[1]], P[t[0]]), e2.subVectors(P[t[2]], P[t[0]]));
      for (const i of t) N[i].add(e3);
    }
    for (let j = 0; j < nv; j++) if (rows[j][0].distanceToSquared(rows[j][nu >> 1]) < 1e-8) {
      const s = new THREE.Vector3(); for (let i = 0; i < nu; i++) s.add(N[j * nu + i]); for (let i = 0; i < nu; i++) N[j * nu + i].copy(s);
    }
    P.forEach((p, k) => {
      const a = attr(k % nu, Math.floor(k / nu), p); if (N[k].lengthSq() < 1e-24) N[k].set(0, 1, 0); N[k].normalize();
      this.pos.push(p.x, p.y, p.z); this.nor.push(N[k].x, N[k].y, N[k].z);
      const [ix, q] = pack(this.S, a.w); this.si.push(...ix); this.sw.push(...q);
      this.aux.push(Math.round(clamp(a.ao ?? 1) * 255), a.face ? 255 : 0, 0, 0);
      for (let l = 0; l < 8; l++) { const name = this.S.layers[l]; this.paint.push(name && a.paint?.[name] !== undefined ? Math.round(255 * (1 - clamp(a.paint[name]))) : 255); }
    });
    for (const t of tris) this.idx.push(base + t[0], base + t[1], base + t[2]);
  }
  /** sec(t, angle) -> [across, depth]; attr(t, angle, p). */
  sweep(cv, nu, nv, up, sec, attr) {
    let N = V(up); const rows = [];
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, T = cv.getTangent(clamp(t, 0.001, 0.999)), C = cv.getPoint(t);
      const X = new THREE.Vector3().crossVectors(N, T).normalize(); N = new THREE.Vector3().crossVectors(T, X);
      const r = []; for (let i = 0; i < nu; i++) { const [x, y] = sec(t, (i / nu) * TAU); r.push(C.clone().addScaledVector(X, x).addScaledVector(N, y)); }
      rows.push(r);
    }
    this.rings(rows, (i, j, p) => attr(j / nv, (i / nu) * TAU, p));
  }
}

// ---------- tongue ----------
/** Bones and path for a tongue that lolls out of the mouth. */
export function tongueBones(S, parent, at, len, w) {
  const [x, y, z] = at;
  const pts = [[x, y, z - len * 0.3], [x, y - len * 0.04, z + len * 0.25], [x, y - len * 0.28, z + len * 0.55], [x, y - len * 0.7, z + len * 0.62]];
  const cv = curve(pts), names = ['tongue0', 'tongue1', 'tongue2'];
  names.forEach((n, i) => S.bone(n, i ? names[i - 1] : parent, arr(cv.getPoint(i / 3))));
  return { cv, names, w, len };
}
export function tongueGeo(G, T) {
  G.sweep(T.cv, 14, 16, [0, 1, 0], (t, an) => {
    const end = t > 0.7 ? Math.sqrt(Math.max(0, 1 - ((t - 0.7) / 0.3) ** 2)) : 1;
    const w = T.w * (0.8 + 0.2 * smooth(0, 0.5, t)) * end, th = T.w * 0.36 * (0.35 + 0.65 * end) * (t >= 1 ? 0 : 1);
    const c = Math.cos(an), s = Math.sin(an);
    const groove = s > 0 ? -0.45 * Math.exp(-c * c * 30) * (1 - smooth(0.6, 0.9, t)) : 0;
    return [c * w, s * th * (1 + groove)];
  }, (t, an) => ({ w: chainW(T.names, t), ao: lerp(0.6, 1, smooth(0.1, 0.4, t)), paint: { tongue: 1, groove: Math.sin(an) > 0 ? clamp(1 - Math.abs(Math.cos(an)) * 3.5) * (1 - smooth(0.55, 0.85, t)) : 0 } }));
}
export function poseTongue(B, k, t, wag = 0) {
  const s = smooth(0, 1, k);
  B.tongue0.scale.setScalar(Math.max(0.001, s));
  B.tongue0.rotation.set(-0.5 * (1 - s) + Math.sin(t * 9) * 0.06 * s, Math.sin(t * 7) * 0.15 * wag, 0);
  B.tongue1.rotation.set(Math.sin(t * 9 - 1) * 0.12 * s - 0.1 * wag, Math.sin(t * 7 - 1) * 0.2 * wag, 0);
  B.tongue2.rotation.set(Math.sin(t * 9 - 2) * 0.16 * s - 0.15 * wag, 0, 0);
}

// ---------- skin editing ----------
class Skin {
  constructor(geo, S) {
    this.geo = geo; this.S = S; this.n = geo.attributes.position.count;
    const SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array;
    this.w = []; for (let i = 0; i < this.n; i++) { const m = new Map(); for (let k = 0; k < 4; k++) if (SW[i * 4 + k]) m.set(SI[i * 4 + k], SW[i * 4 + k] / 255); this.w.push(m); }
    const I = geo.index.array, nb = Array.from({ length: this.n }, () => new Set());
    for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = I[i + k], b = I[i + ((k + 1) % 3)]; nb[a].add(b); nb[b].add(a); }
    this.nb = nb.map((s) => [...s]);
  }
  blur(iters = 4, mask = null) {
    const n = this.n, K = this.S.bones.length, deg = new Int32Array(n + 1), on = new Uint8Array(n);
    let W = new Float32Array(n * K), T = new Float32Array(n * K);
    for (let i = 0; i < n; i++) { on[i] = !mask || mask(i) ? 1 : 0; deg[i + 1] = deg[i] + (on[i] ? this.nb[i].length : 0); for (const [b, x] of this.w[i]) W[i * K + b] = x; }
    const adj = new Int32Array(deg[n]); for (let i = 0; i < n; i++) if (on[i]) adj.set(this.nb[i], deg[i]);
    let R = ranges(W, n, K), Q = new Int32Array(n * 2);
    for (let it = 0; it < iters; it++) { diffuse(W, T, R, Q, n, K, deg, adj, 0.4, 0.6); [W, T] = [T, W]; [R, Q] = [Q, R]; }
    for (let i = 0; i < n; i++) {
      if (!on[i]) continue;
      const o = new Map(); for (const b of this.w[i].keys()) o.set(b, W[i * K + b]);
      for (let b = R[i * 2]; b < R[i * 2 + 1]; b++) if (W[i * K + b] > 0 && !o.has(b)) o.set(b, W[i * K + b]);
      this.w[i] = o;
    }
  }
  /** Keep each vertex on one lineage so sibling bones never share weight. */
  lineage() {
    const par = this.S.bones.map((b) => b.parent);
    const anc = (a, b) => { for (; b >= 0; b = par[b]) if (a === b) return true; return false; };
    const lca = (a, b) => { while (a >= 0 && !anc(a, b)) a = par[a]; return a; };
    this.w = this.w.map((m) => {
      const list = [...m].sort((x, y) => y[1] - x[1]), o = new Map(); let deep = list[0][0];
      for (const [b, x] of list) {
        if (anc(deep, b)) { deep = b; o.set(b, (o.get(b) || 0) + x); } else if (anc(b, deep)) o.set(b, (o.get(b) || 0) + x);
        else { const c = lca(deep, b); o.set(c, (o.get(c) || 0) + x); }
      }
      return o;
    });
  }
  soften(iters, k) {
    const N = this.geo.attributes.normal, P = this.geo.attributes.position, p = new THREE.Vector3();
    const K = new Float32Array(this.n); for (let i = 0; i < this.n; i++) K[i] = k(p.fromBufferAttribute(P, i), i);
    for (let it = 0; it < iters; it++) {
      const a = N.array, b = a.slice();
      for (let i = 0; i < this.n; i++) {
        if (K[i] <= 0) continue; let x = 0, y = 0, z = 0; const nb = this.nb[i];
        for (const j of nb) { x += a[j * 3]; y += a[j * 3 + 1]; z += a[j * 3 + 2]; }
        const w = K[i] * 0.6; x = lerp(a[i * 3], x / nb.length, w); y = lerp(a[i * 3 + 1], y / nb.length, w); z = lerp(a[i * 3 + 2], z / nb.length, w);
        const l = Math.hypot(x, y, z) || 1; b[i * 3] = x / l; b[i * 3 + 1] = y / l; b[i * 3 + 2] = z / l;
      }
      a.set(b);
    }
  }
  shells() {
    if (this.comp) return this.comp;
    const comp = new Int32Array(this.n).fill(-1); let k = 0;
    for (let i = 0; i < this.n; i++) { if (comp[i] >= 0) continue; const st = [i]; comp[i] = k; while (st.length) { const a = st.pop(); for (const b of this.nb[a]) if (comp[b] < 0) { comp[b] = k; st.push(b); } } k++; }
    return (this.comp = comp);
  }
  /** Bend shell normals toward the main body to hide a seam. */
  graft(k) {
    const N = this.geo.attributes.normal, P = this.geo.attributes.position, p = new THREE.Vector3(), n = new THREE.Vector3(), e = 0.006, S = this.S;
    const d = (x, y, z) => S.dist([p.x + x, p.y + y, p.z + z], 0);
    for (let i = 0; i < this.n; i++) {
      p.fromBufferAttribute(P, i); const w = k(p, i); if (w <= 0) continue;
      n.fromBufferAttribute(N, i).lerp(new THREE.Vector3(d(e, 0, 0) - d(-e, 0, 0), d(0, e, 0) - d(0, -e, 0), d(0, 0, e) - d(0, 0, -e)).normalize(), w).normalize(); N.setXYZ(i, n.x, n.y, n.z);
    }
  }
  ao(fn) { const A = this.geo.attributes.aAux, P = this.geo.attributes.position, p = new THREE.Vector3(); for (let i = 0; i < this.n; i++) A.setX(i, clamp(fn(A.getX(i), p.fromBufferAttribute(P, i), i))); }
  write() {
    const SI = this.geo.attributes.skinIndex.array, SW = this.geo.attributes.skinWeight.array;
    this.w.forEach((m, i) => { const [ix, q] = pack(this.S, [...m]); SI.set(ix, i * 4); SW.set(q, i * 4); });
  }
}

function merge(geo, G) {
  const n0 = geo.attributes.position.count, n1 = G.n, n = n0 + n1;
  const cat = (name, T, size, fill, norm) => { const a = new T(n * size); a.set(geo.attributes[name].array); fill(a.subarray(n0 * size)); geo.setAttribute(name, new THREE.BufferAttribute(a, size, norm)); };
  cat('position', Float32Array, 3, (a) => a.set(G.pos));
  cat('normal', Float32Array, 3, (a) => a.set(G.nor));
  cat('skinIndex', Uint8Array, 4, (a) => a.set(G.si));
  cat('skinWeight', Uint8Array, 4, (a) => a.set(G.sw), true);
  cat('aAux', Uint8Array, 4, (a) => a.set(G.aux), true);
  for (let k = 0; k < 2; k++) cat('aP' + k, Uint8Array, 4, (a) => { for (let i = 0; i < n1; i++) for (let c = 0; c < 4; c++) a[i * 4 + c] = G.paint[i * 8 + k * 4 + c]; }, true);
  const I = new Uint16Array(geo.index.count + G.idx.length); I.set(geo.index.array);
  for (let i = 0; i < G.idx.length; i++) I[geo.index.count + i] = G.idx[i] + n0;
  geo.setIndex(new THREE.BufferAttribute(I, 1));
  geo.computeBoundingBox(); geo.computeBoundingSphere();
}

// ---------- motion ----------
export class Spring {
  constructor(k = 120, c = 10, lim = 1) { this.x = 0; this.v = 0; this.k = k; this.c = c; this.lim = lim; }
  step(target, dt) {
    const n = Math.ceil(dt / 0.01), h = dt / Math.max(n, 1);
    for (let i = 0; i < n; i++) { this.v += ((target - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    if (Math.abs(this.x) > this.lim) { this.x = clamp(this.x, -this.lim, this.lim); this.v *= 0.3; }
    return this.x;
  }
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _s = new THREE.Vector3();
const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3();

export function boneMat(b, out = new THREE.Matrix4()) {
  b.updateMatrix(); out.copy(b.matrix);
  for (let p = b.parent; p && p.isBone; p = p.parent) { p.updateMatrix(); out.premultiply(p.matrix); }
  return out;
}
function basis(out, dir, pole) {
  _Y.copy(dir).normalize(); _X.crossVectors(_Y, pole); if (_X.lengthSq() < 1e-8) _X.set(1, 0, 0); _X.normalize(); _Z.crossVectors(_X, _Y);
  return out.setFromRotationMatrix(_m2.makeBasis(_X, _Y, _Z));
}

/** Two-bone leg IK for stubby legs. */
export class Leg {
  constructor(up, lo, ft, pole = [0.3, 0, 1]) {
    Object.assign(this, { up, lo, ft });
    const h = up.userData.bind, k = lo.userData.bind, a = ft.userData.bind; this.sg = Math.sign(h.x) || 1;
    this.pole = new THREE.Vector3(pole[0] * this.sg, pole[1], pole[2]).normalize();
    this.l1 = h.distanceTo(k); this.l2 = k.distanceTo(a);
    this.i1 = basis(new THREE.Quaternion(), _a.subVectors(k, h), this.pole).invert();
    this.i2 = basis(new THREE.Quaternion(), _a.subVectors(a, k), this.pole).invert();
    this.pq = new THREE.Quaternion(); this.q1 = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ');
    this.H = new THREE.Vector3(); this.T = new THREE.Vector3();
  }
  solve(x, y, z, pitch = 0, free = 0) {
    const { up, lo, ft } = this;
    boneMat(up.parent, _m).decompose(_a, this.pq, _s);
    const sc = _s.y, l1 = this.l1 * sc, l2 = this.l2 * sc;
    const H = this.H.copy(up.position).applyMatrix4(_m);
    const T = this.T.copy(ft.userData.bind); T.x += x * this.sg; T.y += Math.max(0, y); T.z += z;
    if (free > 0) { _e.copy(T).sub(up.parent.userData.bind).applyMatrix4(_m); T.lerp(_e, free); }
    const D = _b.subVectors(T, H); let d = D.length(); if (d < 1e-5) return; D.divideScalar(d);
    const dc = clamp(d, (l1 + l2) * 0.6, (l1 + l2) * 1.02);
    if (dc !== d) { H.addScaledVector(D, d - dc); up.position.copy(H).applyMatrix4(_m2.copy(_m).invert()); }
    d = Math.min(dc, (l1 + l2) * 0.995);
    const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    const P = _c.copy(this.pole).addScaledVector(D, -this.pole.dot(D)).normalize();
    const K = _d.copy(H).addScaledVector(D, al).addScaledVector(P, hg), A = _e.copy(H).addScaledVector(D, d);
    basis(this.q1, _a.subVectors(K, H), this.pole).multiply(this.i1);
    up.quaternion.copy(_q.copy(this.pq).invert()).multiply(this.q1);
    basis(this.q2, _a.subVectors(A, K), this.pole).multiply(this.i2);
    lo.quaternion.copy(_q.copy(this.q1).invert()).multiply(this.q2);
    _q2.setFromEuler(this.e.set(pitch, 0, 0));
    if (free > 0) _q2.premultiply(_q.identity().slerp(this.pq, free));
    ft.quaternion.copy(_q.copy(this.q2).invert()).multiply(_q2);
  }
}

/** Aims a limb by elevation and azimuth offsets from its bind direction. */
export class Arm {
  constructor(up, lo, tip) {
    this.up = up; this.lo = lo;
    const a = up.userData.bind, b = V(tip); this.sg = Math.sign(a.x) || 1;
    this.d0 = b.clone().sub(a).normalize();
    this.el0 = Math.asin(this.d0.y); this.az0 = Math.atan2(this.d0.z, this.d0.x * this.sg);
    this.d1 = lo ? b.clone().sub(lo.userData.bind).normalize() : null;
    this.ax = new THREE.Vector3(); this.dir = new THREE.Vector3();
  }
  pose(el, az, bend = 0) {
    const E = clamp(this.el0 + el, -1.4, 1.4), A = this.az0 + az;
    this.dir.set(Math.cos(E) * Math.cos(A) * this.sg, Math.sin(E), Math.cos(E) * Math.sin(A));
    this.up.quaternion.setFromUnitVectors(this.d0, this.dir);
    if (this.lo) { this.ax.crossVectors(this.d1, _a.set(-0.4 * this.sg, 0.7, 0.7)).normalize(); this.lo.quaternion.setFromAxisAngle(this.ax, bend); }
  }
}

/**
 * Shared per-frame body state. Places the pivot about height `cy` and returns a state object
 * that `step` refreshes.
 */
export function bodyRig(ctx, { cy, hover = 0, bob = 0.04, bobRate = 2.2, squash = 0.8 }) {
  const { o, pivot, u } = ctx;
  const st = { act: 0, mv: 0, dn: 0, live: 1, fx: 0, glare: 0, lick: 0, lift: 0, turn: 0, turning: false, fresh: false, clip: null, k: 0,
    lag: [new Spring(90, 8, 0.8), new Spring(100, 8, 0.8), new Spring(90, 8, 0.8)], jelly: new Spring(160, 9, 0.2) };
  const prev = new THREE.Vector3(), cur = new THREE.Vector3(), vel = new THREE.Vector3(); let init = false;
  st.step = (c) => {
    const { t, dt } = c;
    st.act = damp(st.act, c.clip && c.clip !== 'fidget' ? 1 : 0, 14, dt);
    st.mv = c.mv * (1 - st.act); st.dn = clamp(o.down); st.live = 1 - st.dn;
    cur.set(o.x + o.hx + o.twist * 0.12 + o.side * 0.1 + o.roll * 0.2 + o.hyaw * 0.06, o.y + o.hy - o.sq * 0.4, o.z + o.hz + o.lean * 0.12 + o.tilt * 0.2);
    if (!init) { prev.copy(cur); init = true; }
    if (dt > 0) { vel.subVectors(cur, prev).divideScalar(dt).clampLength(0, 3); prev.copy(cur); } else vel.set(0, 0, 0);
    st.lag.forEach((s, i) => { s.v -= vel.getComponent(i) * dt * 10; s.step(0, dt); });
    st.jelly.v += vel.y * dt * 4; st.jelly.step(0, dt);
    // `whirl` counts full turns; once one completes, hold it until the channel drains.
    const w = ch(o, 'whirl');
    if (c.clip && (c.clip !== st.clip || c.k < st.k)) { st.turning = false; st.fresh = w > 0.03; }
    st.clip = c.clip; st.k = c.k;
    if (st.fresh) { if (w < 0.03 || c.k > 0.12) st.fresh = false; }
    if (!st.fresh && w > 0.97) st.turning = true; else if (w < 0.03) st.turning = false;
    st.turn = st.turning || st.fresh ? 0 : clamp(w) * TAU;
    const tf = Math.max(0, ch(o, 'fx')) * st.live; st.fx = damp(st.fx, tf, tf > st.fx ? 10 : 6, dt);
    st.glare = damp(st.glare, clamp(ch(o, 'glare'), 0, 1.5), 12, dt);
    st.lick = clamp(ch(o, 'lick'));
    u.uFx.value.set(clamp(ch(o, 'wink')), st.glare, st.fx, st.dn);

    const sh = o.shake * 0.006, g = Math.max(0.05, 1 + ch(o, 'grow'));
    const sq = clamp(o.sq + st.jelly.x, -0.25, 0.3) * squash;
    pivot.scale.set((1 + sq * 0.5) * g, (1 - sq) * g, (1 + sq * 0.5) * g);
    const fl = hover ? (hover + Math.sin(t * bobRate) * bob * (1 - st.act * 0.6)) * (1 - smooth(0, 1, st.dn)) : 0;
    st.lift = hover ? fl + o.y : Math.max(0, o.y);
    pivot.rotation.set(o.tilt, o.spin + st.turn, o.roll + (hover ? Math.sin(t * 1.3) * 0.03 * st.live : 0));
    _a.set(0, cy, 0).multiply(pivot.scale).applyEuler(pivot.rotation);
    const base = hover ? cy : cy * pivot.scale.y;
    pivot.position.set(o.x + Math.sin(t * 71) * sh - _a.x, st.lift + Math.sin(t * 83) * sh * 0.5 + base - _a.y, o.z - _a.z);
    return st;
  };
  return st;
}

// ---------- ground contact ----------
const DIRS = [new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 1, 0)];
for (let i = 0; i < 32; i++) { const y = 1 - (2 * (i + 0.5)) / 32, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIRS.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
function probes(geo, bones, skip, loose) {
  const P = geo.attributes.position, SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight;
  const best = bones.map(() => DIRS.map(() => ({ d: -1e9, i: -1 }))), v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    if (SW.getX(i) < 0.45) continue; const b = SI.getX(i); if (skip(bones[b].name)) continue;
    const B = best[b]; v.fromBufferAttribute(P, i);
    for (let k = 0; k < DIRS.length; k++) { const d = v.dot(DIRS[k]); if (d > B[k].d) { B[k].d = d; B[k].i = i; } }
  }
  return best.map((list, b) => ({ b, loose: loose(bones[b].name), pts: [...new Set(list.map((x) => x.i))].filter((i) => i >= 0).map((i) => new THREE.Vector3().fromBufferAttribute(P, i).sub(bones[b].userData.bind)) })).filter((x) => x.pts.length);
}
export function lowest(ctx, pr, only) {
  const walk = (b, parent) => { b.updateMatrix(); b.userData.pm = (b.userData.pm || new THREE.Matrix4()).multiplyMatrices(parent, b.matrix); for (const c of b.children) if (c.isBone) walk(c, b.userData.pm); };
  ctx.pivot.updateMatrix(); walk(ctx.bones[0], ctx.pivot.matrix);
  let lo = 1e9;
  for (const { b, pts, loose } of pr) {
    if (only ? !only.has(b) : loose) continue;
    const e = ctx.bones[b].userData.pm.elements; for (const p of pts) { const y = e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]; if (y < lo) lo = y; }
  }
  return lo;
}

// ---------- effects ----------
export const FX_BLEND = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true };
export const FX_OUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
/** Scene light for unlit effect cards, so they sit in caves and rooms. */
export const FX_LIGHT = 'vec3 fxLight(){ return clamp(uAmbSky*1.25 + uSunCol*.55 + uCharFill, vec3(.35), vec3(1.15)); }';

/** Camera-facing quads. Corners live in a side attribute so substituted materials draw nothing. */
export function cards(n, seed = 5) {
  const R = rng(seed), corner = [], sd = [], idx = [];
  for (let i = 0; i < n; i++) {
    const s = [R(), R(), R(), (i + 0.5) / n];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { corner.push(x, y, i); sd.push(...s); }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(corner.length), 3));
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute(corner, 3));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(sd, 4));
  g.setIndex(idx); g.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3()); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.01);
  return g;
}

const WISP_VS = /* glsl */`
attribute vec3 aCorner; attribute vec4 aSeed;
uniform vec4 uF; // time, amount, radius, size
varying vec2 vQ; varying float vL; varying float vS; varying vec3 vW;
void main(){
  float S = length(modelMatrix[0].xyz);
  float ph = uF.x*.8+aSeed.w*3.618; float l = fract(ph), cyc = floor(ph);
  // keep the flames to either side of the body as the camera sees it
  vec3 rt = normalize(vec3(viewMatrix[0].x, 0., viewMatrix[2].x)+vec3(1e-4,0.,0.)), bk = vec3(-rt.z, 0., rt.x);
  float sd = mod(aCorner.z, 2.) < .5 ? -1. : 1.;
  float rad = uF.z*(.9+.35*hdHash(vec2(cyc, aCorner.z*3.1)))*(1.-l*.2);
  vec3 c = rt*sd*(rad + sin(l*6.+aSeed.z*9.)*.05) + bk*(aSeed.z-.5)*uF.z + vec3(0., (aSeed.x-.7)*uF.z*.7 + l*uF.z*1.1, 0.);
  vec4 w = vec4(modelMatrix[3].xyz + c*S, 1.); vW = w.xyz;
  vec4 mv = viewMatrix*w;
  float sz = uF.w*(.7+.6*aSeed.y)*sin(l*3.14159)*smoothstep(fract(aSeed.w*5.3)*.8, fract(aSeed.w*5.3)*.8+.2, uF.y);
  mv.xy += aCorner.xy*vec2(sz, sz*1.5)*S;
  vQ = aCorner.xy; vL = l; vS = aSeed.z*20.;
  gl_Position = projectionMatrix*mv;
}`;
const WISP_FS = /* glsl */`
uniform vec3 uC0, uC1; uniform float uFade;
varying vec2 vQ; varying float vL; varying float vS; varying vec3 vW;
void main(){
  vec2 p = vQ; float h = clamp((p.y+.4)/1.3, 0., 1.);
  p.x -= sin(h*5.-vL*14.+vS)*.25*h;
  float r = mix(.55, .02, pow(h, .8));
  float d = length(vec2(p.x, p.y-mix(-.4,.9,h))) - r;
  float a = (1.-smoothstep(-.05,.12,d))*uFade;
  float core = 1.-smoothstep(-.3,-.12,d);
  vec3 c = mix(uC0, uC1, core)*(1.-vL*.3);
  if (a < .01) discard;
  gl_FragColor = vec4(c*a, a*.8);
}`;

/** Will-o'-wisp flames circling the body. */
export function wisps({ n = 12, r = 0.5, size = 0.07, c0 = [0.42, 0.1, 1.1], c1 = [1.0, 0.55, 1.7] } = {}) {
  const g = cards(Math.max(5, Math.round(n * Math.min(1, QUALITY.k))));
  const u = { uF: { value: new THREE.Vector4(0, 0, r, size) }, uC0: { value: new THREE.Color().setRGB(...c0) }, uC1: { value: new THREE.Color().setRGB(...c1) }, uFade: { value: 1 } };
  const mat = shader({ uniforms: u, vertexShader: WISP_VS, fragmentShader: WISP_FS, ...FX_BLEND,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 8; mesh.visible = false;
  return { mesh, set(t, amt) { u.uF.value.x = t; u.uF.value.y = amt; mesh.visible = amt > 0.02; }, flash(col, v) { u.uFade.value = v > 1 ? 0 : 1; }, dispose() { g.dispose(); mat.dispose(); } };
}

// ---------- wrapper ----------
/**
 * Wrap creature(). Extra fields:
 *  pal / palShiny: { eye:[c,c2,c3], white, mouth, tongue, ink, aura, line, outline }
 *  rim: strength of the spectral rim light
 *  build(S, def), skin(sk, S), extra(G, S), rig(ctx, S) -> { pose, after, flash, dispose }
 *  bounds(box): adjust the box others measure. loose(name): detached bones the rig grounds itself.
 */
export function ghost(def) {
  let G = null, S0 = null; const build = def.build;
  def.glslHead = HEAD + (def.glslHead || '');
  def.build = (S) => { S0 = S; build(S, def); if (def.extra) { G = new Geo(S); def.extra(G, S); } };
  def.anim = { plan: 'float', fall: 'none', bob: 0, ...(def.anim || {}), pose: (ctx) => ctx.rig?.pose?.(ctx) };
  def.attach = (ctx) => {
    const geo = ctx.mesh.geometry;
    if (!geo.userData.ready) {
      if (def.skin) { const sk = new Skin(geo, S0); def.skin(sk, S0); sk.write(); }
      if (G) merge(geo, G);
      geo.userData.probes = probes(geo, ctx.bones, (n) => n.startsWith('tongue'), def.loose || (() => false)); geo.userData.ready = true;
    }
    ctx.probes = geo.userData.probes;
    ctx.mesh.boundingBox.copy(geo.boundingBox); def.bounds?.(ctx.mesh.boundingBox);
    if (def.bounds) ctx.mesh.userData.aura = (ctx.mesh.boundingBox.max.x - ctx.mesh.boundingBox.min.x) * 0.62;
    ctx.mesh.boundingBox.getBoundingSphere(ctx.mesh.boundingSphere); ctx.mesh.boundingSphere.radius *= 1.8;
    const P = { ...def.pal, ...(ctx.shiny ? def.palShiny : null) }, u = ctx.u, C = (h) => ({ value: new THREE.Color(h) });
    u.uFx = { value: new THREE.Vector4() }; u.uInk = C(P.ink ?? P.line ?? def.line); u.uAura = C(P.aura ?? def.glow);
    if (P.eye) { u.uIris.value.set(P.eye[0]); u.uIris2.value.set(P.eye[1]); u.uIris3.value.set(P.eye[2]); }
    if (P.white !== undefined) u.uWhite.value.set(P.white);
    if (P.mouth !== undefined) u.uMouth.value.set(P.mouth);
    if (P.tongue !== undefined) u.uTongue.value.set(P.tongue);
    if (P.line !== undefined) u.uLine.value.set(P.line);
    if (P.aura !== undefined) u.uGlowC.value.set(P.aura);
    const mat = ctx.mesh.material, prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (s, r) => {
      prev(s, r);
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{
  float fr_ = 1.-max(dot(normal, normalize(vViewPosition)),0.);
  outgoingLight += uAura*smoothstep(.55,.95,fr_)*${f(def.rim ?? 0.25)}*gRim*(1.-max(gEye,gIn))*(1.-uFx.w*.7) + gEmit;
}
#include <opaque_fragment>`);
    };
    const rig = (ctx.rig = def.rig ? def.rig(ctx, S0) : {});
    return {
      update(dt, c) {
        const lo = lowest(c, c.probes), sink = 0.003, rest = smooth(0.25, 0.95, c.o.down);
        if (lo < -sink) c.pivot.position.y += -sink - lo;
        else if (rest > 0) c.pivot.position.y -= Math.max(0, lo + sink - Math.max(0, c.o.y)) * rest;
        rig.after?.(c);
      },
      flash: (col, v) => rig.flash?.(col, v),
      dispose: () => rig.dispose?.(),
    };
  };
  const m = creature(def), make = m.make;
  m.make = (shiny) => {
    const c = make(shiny), ol = shiny && def.palShiny?.outline;
    if (c && ol) c.obj.traverse((o) => { if (o.isSkinnedMesh && o.material.isMeshBasicMaterial) o.material.color.set(ol); });
    return c;
  };
  return m;
}
