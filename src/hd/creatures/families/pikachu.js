// Shared helpers for Pikachu, Clefairy and Jigglypuff: hand-drawn faces, extra skinned
// geometry, weight smoothing, a small rig toolkit, ground contact and sparkle effects.
import * as THREE from 'three';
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

// ---------- clips with named aliases for spare kit channels ----------
const SPARE = ['jaw', 'flap', 'fold', 'beat', 'bz', 'by', 'aux', 'aux2', 'tCurl'];
/** Returns { clip, pose, ch } where each alias name maps onto an unused kit channel. */
export function channels(names) {
  const ch = {}; names.forEach((n, i) => { ch[n] = SPARE[i]; });
  const pose = (o) => { const r = {}; for (const k in o) r[ch[k] || k] = o[k]; return r; };
  const clip = (dur, keys, extra) => kitClip(dur, keys.map(([t, o, e]) => [t, pose(o), e]), extra);
  /** Bake fn(k) -> pose into dense linear keys. */
  const gen = (dur, n, fn, extra) => {
    const keys = []; for (let i = 0; i <= n; i++) keys.push([i / n, i === n && !extra?.hold ? {} : fn(i / n), 'lin']);
    return clip(dur, keys, extra);
  };
  /** A full replacement for one of the kit's additive poses. */
  const over = (base) => (o) => ({ ...Object.fromEntries(Object.keys(base).map((k) => [k, 0])), ...pose(o) });
  const K = { clip, gen, get: (o, n) => o[ch[n]], battle: over(BATTLE), windup: over(WINDUP), strike: over(STRIKE) };
  K.K = K; return K;
}
/** Scale every channel of a pose. */
export const mixPose = (o, k) => { const r = {}; for (const c in o) r[c] = o[c] * k; return r; };

// ---------- GLSL ----------
export const f = (v) => (+v).toFixed(5);
const v2 = (a, b) => (Array.isArray(a) ? `vec2(${f(a[0])},${f(a[1])})` : `vec2(${f(a)},${f(b)})`);
export const v3 = (a) => `vec3(${f(a[0] ?? a.x)},${f(a[1] ?? a.y)},${f(a[2] ?? a.z)})`;

function frame(n) {
  const N = V(n).normalize();
  const up = Math.abs(N.y) > 0.98 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
  const R = new THREE.Vector3().crossVectors(up, N).normalize();
  return { N, R, U: new THREE.Vector3().crossVectors(N, R) };
}

/** Surface point and decal frame. `front` pulls the normal toward +Z. */
export function spot(S, from, dir, front = 0) {
  const at = S.surf(from, dir);
  const n = V(S.normal(at)).lerp(new THREE.Vector3(0, 0, 1), front).normalize();
  return { at, n: arr(n), ...frame(n) };
}
/** Direction from yaw (toward +X) and pitch (up). */
export const aim = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];

/** Declares `vec2 name` and `float nameD` for a planar decal. */
export const decal = (name, s, src = 'q') => `vec3 ${name}_ = ${src} - ${v3(s.at)}; vec2 ${name} = vec2(dot(${name}_, ${v3(s.R)}), dot(${name}_, ${v3(s.U)})); float ${name}D = dot(${name}_, ${v3(s.N)});`;
/** Same, wrapped around a sphere of radius r so large decals keep their shape. */
export const sphereDecal = (name, s, c, r, src = 'q') => `vec3 ${name}_ = normalize(${src} - ${v3(c)}); float ${name}D = dot(${name}_, ${v3(s.N)}); vec2 ${name} = vec2(atan(dot(${name}_, ${v3(s.R)}), ${name}D+1e-5), asin(clamp(dot(${name}_, ${v3(s.U)}),-1.,1.)))*${f(r)};`;

const HEAD = /* glsl */`
uniform vec4 uFx;
float fCap(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-8),0.,1.); return length(pa-ba*h)-mix(ra,rb,h); }
// Tapered stroke along a parabola of half width w and rise h.
float fBow(vec2 p, float w, float h, float th){
  float x = clamp(p.x/w, -1., 1.); float y = h*(1.-x*x); float sl = -2.*h*x/w;
  float d = abs(p.y-y)/sqrt(1.+sl*sl) - th*(.35+.65*sqrt(max(1.-x*x,0.)));
  return max(d, abs(p.x)-w);
}
float fChevron(vec2 p, float r, float th){
  return min(fCap(p, vec2(r*.8,r*.7), vec2(-r*.7,0.), th*.8, th*1.05), fCap(p, vec2(r*.8,-r*.7), vec2(-r*.7,0.), th*.8, th*1.05));
}
vec3 fPal(int i, float y){ return mix(uPal2[i], uPal[i], smoothstep(uMat[i].z, uMat[i].w, y)); }
// Distance to an Archimedean seam. s = (r0, pitch per turn, a0, sign); lim = turn range.
float fSeam(vec3 d, vec3 X, vec3 Y, vec4 s, vec2 lim){
  vec2 q = vec2(dot(d,X), dot(d,Y)); float r = length(q);
  float a = fract((atan(q.y,q.x+1e-6)-s.z)*s.w/6.28318);
  float k = floor((s.x-r)/s.y - a + .5); float tt = a+k;
  float tc = clamp(tt, lim.x, lim.y);
  float ang = s.z + tc*6.28318*s.w; float rr = s.x - tc*s.y;
  return length(q - rr*vec2(cos(ang),sin(ang)));
}
`;

/**
 * Eye expression rig. Needs `vec2 e`, `vec2 er`, `float shape` in scope.
 * `inner` fills `vec3 ec` and `gGlint`; it may read ip, angry, top, bot.
 */
export function eyeRig({ line = 0.002, lineTop = 0.005, angryK = 1, inner, after = '', expr = 1, exprR, closeAt = -0.25, lookK = 0.12, ink = 'uLine*.35', pre = '' }) {
  return /* glsl */`
    float blink=uEye.x, angry=uEye.y*${f(angryK)}, happy=uEye.z, hurt=uEye.w;
    float ux = clamp(e.x/er.x,-1.2,1.2), bow = max(1.-ux*ux,0.), ob = 1.-blink, closeY = er.y*${f(closeAt)};
    float top = mix(er.y*1.3, closeY, blink) - angry*(er.y*.7 - er.y*.55*ux)*ob + bow*er.y*mix(.2,-.14,blink);
    float bot = mix(-er.y*1.3, closeY, blink) + bow*er.y*mix(-.2,-.14,blink) + (angry*.35+happy*.5)*er.y*ob;
    float ap = max(shape, max(e.y-top, bot-e.y));
    float shut = smoothstep(.35,.6,max(happy,hurt));
    float vis = (1.-shut)*(1.-smoothstep(.86,1.,blink));
    float inside = cFill(ap)*vis;
    vec2 ip = vec2(uEye2.x*side, uEye2.y)*er*${f(lookK)};
    vec3 ink = ${ink};
    ${pre}
    vec3 ec = uWhite; gGlint = 0.;
    ${inner}
    float ow = mix(${f(line)}, ${f(lineTop)}, smoothstep(-er.y*.4, er.y*.7, e.y));
    float ol = cFill(max(shape-ow, max(e.y-top-${f(lineTop * 1.15)}, bot-e.y-${f(line)})))*vis;
    col = mix(col, ink, ol);
    col = mix(col, ec, inside); gEye = inside; gGlint *= inside;
    ${after}
    float R_ = ${exprR ? f(exprR) : 'max(er.x, er.y*.8)'}, T_ = R_*.15*${f(expr)};
    col = mix(col, ink, cFill(fBow(e-vec2(0.,closeY), max(er.x*.95,R_*.8), -R_*.2, T_*.8))*smoothstep(.8,.95,blink)*(1.-shut));
    col = mix(col, ink, cFill(fBow(e+vec2(0.,R_*.25), R_*.95, R_*.62, T_))*smoothstep(.35,.6,happy));
    col = mix(col, ink, cFill(fChevron(e, R_*.95, T_))*smoothstep(.35,.6,hurt));
  `;
}

/** Mouth rig. Needs `vec2 m`. `curve` sets `curve` from t (0..1.2). */
export function mouthRig({ w, open, line = 0.0028, curve, rest = '0.', lift = 0.12, narrow = 0.85, extra = '', post = '', fang = null, round = 0.85, lineA = 0.95, lower = 'curve', hide = '0.' }) {
  return /* glsl */`{
    const float MW=${f(w)}, MO=${f(open)}, ML=${f(line)};
    float t = abs(m.x)/MW, tc = min(t, 1.2);
    float op = clamp(max(uFace.x, ${rest}), 0., 1.3)*(1.-${hide});
    float ok = smoothstep(.03,.2,op);
    float curve = 0., base_ = 0.;
    ${curve}
    float s = m.y-curve, sl_ = m.y-(${lower});
    float ow_ = MW*mix(.6, ${f(narrow)}, smoothstep(0.,.7,op));
    float u_ = abs(m.x)/ow_;
    float prof = sqrt(max(1.-u_*u_, 0.));
    float lo = min(-MO*op*pow(prof, ${f(round)}) + (s-sl_)*prof, 0.), hi = MO*op*${f(lift)}*prof;
    float slope = clamp(MO*op/ow_*u_/max(prof,.25), 0., 3.);
    float inD = max(max((lo-s)/sqrt(1.+slope*slope), s-hi), (u_-1.)*ow_);
    float lw_ = mix(MW, ow_, ok*.85)*(1.-.98*${hide});
    float lineD = max(abs(s)-ML*(1.-.6*smoothstep(.65,1.,abs(m.x)/lw_)), abs(m.x)-lw_);
    float v = clamp((s-lo)/max(hi-lo,1e-4),0.,1.);
    vec3 inner = mix(uMouth*1.3, uMouth*.55, smoothstep(.15,1.,v));
    float tg = cEll(vec2(m.x/ow_*MO, s-lo+MO*op*.02), vec2(MO*.72, max(MO*op*.55,1e-3)));
    inner = mix(inner, uTongue*mix(1.05,.85,clamp((s-lo)/max(MO*op*.55,1e-3),0.,1.)), cFill(tg));
    ${extra}
    col = mix(col, uLine, max(cFill(lineD), cFill(inD-ML)*ok)*${f(lineA)});
    float inM = cFill(inD)*ok; col = mix(col, inner, inM); gIn = inM;
    ${fang ? `vec2 fp = vec2(m.x-${f(fang[0])}, s-hi*ok); float fd = cTri(fp, vec2(${f(-fang[1])},.002), vec2(${f(fang[1])},.002), vec2(${f(fang[1] * 0.1)},${f(-fang[2])}))-.001;
    col = mix(col, uLine, cFill(max(fd-ML*.75, fp.y-.001))*.95); float fk = cFill(max(fd, fp.y-.0015)); col = mix(col, vec3(.97,.95,.9), fk); gIn = max(gIn, fk);` : ''}
    ${post}
  }`;
}

// ---------- extra skinned geometry ----------
/** Collects custom triangles that are merged into the baked mesh at load time. */
class Geo {
  constructor(S) { this.S = S; this.pos = []; this.nor = []; this.si = []; this.sw = []; this.ao = []; this.face = []; this.paint = []; this.idx = []; this.range = S.def.paintRange || 0.04; }
  get n() { return this.pos.length / 3; }
  /** w: bone name or [[name, weight],...]; paint: { layer: signedDistance } */
  vert(p, n, w, { ao = 1, face = 0, paint = null } = {}) {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.ao.push(ao); this.face.push(face);
    const [ix, q] = pack(this.S, w); this.si.push(...ix); this.sw.push(...q);
    for (const l of this.S.layers) this.paint.push(paint && l in paint ? paint[l] : 1);
    return this.n - 1;
  }
  /**
   * Closed tube from rows of points (each row a ring). attr(i, j, p) -> { w, ao, paint }.
   * Normals are accumulated from faces and winding is fixed from the enclosed volume.
   */
  rings(rows, attr) {
    const nv = rows.length, nu = rows[0].length, base = this.n, tris = [];
    const P = rows.flat();
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu; i++) {
      const a = j * nu + i, b = j * nu + ((i + 1) % nu), c = b + nu, d = a + nu; tris.push([a, b, c], [a, c, d]);
    }
    const o = P[0]; let vol = 0; const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), e3 = new THREE.Vector3();
    for (const [a, b, c] of tris) vol += e1.subVectors(P[a], o).dot(e3.crossVectors(e2.subVectors(P[b], o), new THREE.Vector3().subVectors(P[c], o)));
    const N = P.map(() => new THREE.Vector3());
    for (const t of tris) {
      if (vol < 0) t.reverse();
      e3.crossVectors(e1.subVectors(P[t[1]], P[t[0]]), e2.subVectors(P[t[2]], P[t[0]]));
      for (const i of t) N[i].add(e3);
    }
    // weld normals where a ring collapses to a point
    for (let j = 0; j < nv; j++) if (rows[j][0].distanceToSquared(rows[j][nu >> 1]) < 1e-8) {
      const s = new THREE.Vector3(); for (let i = 0; i < nu; i++) s.add(N[j * nu + i]); for (let i = 0; i < nu; i++) N[j * nu + i].copy(s);
    }
    P.forEach((p, k) => { const a = attr(k % nu, Math.floor(k / nu), p); if (N[k].lengthSq() < 1e-20) N[k].set(0, 1, 0); this.vert(p, N[k].normalize(), a.w, a); });
    for (const [a, b, c] of tris) this.idx.push(base + a, base + b, base + c);
    return this;
  }
  /** Sweep along a curve. sec(t, angle) -> [across, depth]. attr(t, angle, p). */
  sweep(curve, nu, nv, up, sec, attr) {
    let N = V(up); const rows = [];
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, T = curve.getTangent(clamp(t, 0.001, 0.999)), C = curve.getPoint(t);
      const X = new THREE.Vector3().crossVectors(N, T).normalize(); N = new THREE.Vector3().crossVectors(T, X);
      const r = []; for (let i = 0; i < nu; i++) { const [x, y] = sec(t, (i / nu) * TAU); r.push(C.clone().addScaledVector(X, x).addScaledVector(N, y)); }
      rows.push(r);
    }
    return this.rings(rows, (i, j, p) => attr(j / nv, (i / nu) * TAU, p));
  }
}

function pack(S, w) {
  const W = (typeof w === 'string' ? [[w, 1]] : w).filter((x) => x[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const tot = W.reduce((a, x) => a + x[1], 0); let acc = 0; const q = [0, 0, 0, 0], ix = [0, 0, 0, 0];
  W.forEach(([b, x], i) => { ix[i] = typeof b === 'number' ? b : S.bi[b]; q[i] = Math.round((x / tot) * 255); acc += q[i]; }); q[0] += 255 - acc;
  return [ix, q];
}

/** Catmull-Rom curve through points. */
export const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal');
/** Piecewise-smooth lookup through [[t, v], ...]. */
export function ramp(keys) {
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i]; return lerp(x, y, (t - a) / (b - a)); }
    return keys[keys.length - 1][1];
  };
}
/** A tapered, round-capped tube. r(t) -> radius. */
export function tubeGeo(G, c, r, attr, { nu = 14, nv = 24, up = [0, 0, 1], flat = 1, cap0 = false, cap1 = true, shape = null } = {}) {
  const L = c.getLength(), r0 = r(0), r1 = r(1);
  const c0 = cap0 ? Math.min(0.3, r0 / L) : 0, c1 = cap1 ? Math.min(0.3, r1 / L) : 0;
  return G.sweep(c, nu, nv, up, (t, a) => {
    let k = r(t);
    if (c0 && t < c0) k *= Math.sqrt(Math.max(0, 1 - (1 - t / c0) ** 2));
    if (c1 && t > 1 - c1) k *= Math.sqrt(Math.max(0, 1 - (1 - (1 - t) / c1) ** 2));
    const fl = typeof flat === 'function' ? flat(t) : flat;
    return shape ? shape(t, a, k) : [Math.cos(a) * k, Math.sin(a) * k * fl];
  }, attr);
}
/** Ellipsoid in an arbitrary frame. */
function blob(G, c, r, attr, { X = [1, 0, 0], Y = [0, 1, 0], nu = 16, nv = 10 } = {}) {
  const C = V(c), x = V(X).normalize(), y = V(Y); y.addScaledVector(x, -y.dot(x)).normalize(); const z = new THREE.Vector3().crossVectors(x, y), rows = [];
  for (let j = 0; j <= nv; j++) { const th = (j / nv) * Math.PI, row = []; for (let i = 0; i < nu; i++) { const a = (i / nu) * TAU; row.push(C.clone().addScaledVector(x, Math.sin(th) * Math.cos(a) * r[0]).addScaledVector(y, Math.cos(th) * r[1]).addScaledVector(z, Math.sin(th) * Math.sin(a) * r[2])); } rows.push(row); }
  return G.rings(rows, (i, j, p) => attr(p));
}
/**
 * A rolled lock: `lead` points flow into a spiral around c in the plane (X, Y).
 * r: radius along the roll [[t, r]]. wide: axial stretch. attr(t, crease, p).
 */
export function roll(G, { c, X, Y, r0, r1, a0, turns, lead = [], r, wide = 1, push = 0, nu = 16, nv = 64, core = 0.8 }, attr) {
  const C = V(c), x = V(X).normalize(), y = V(Y); y.addScaledVector(x, -y.dot(x)).normalize(); const N = new THREE.Vector3().crossVectors(x, y);
  const n = Math.ceil(Math.abs(turns) * 16), sp = spiral(C, x, y, r0, r1, a0, turns, n);
  sp.forEach((p, i) => p.addScaledVector(N, push * (i / n)));
  const cv = curve([...lead.map(V), ...sp]), R = ramp(r);
  tubeGeo(G, cv, R, (t, a, p) => attr(t, clamp(1 - Math.abs(Math.sin(a)) * 1.6), p), { nu, nv, up: arr(N), flat: wide });
  if (core) blob(G, C.clone().addScaledVector(N, push * 0.3 - (push ? r1 * 0.4 : 0)), [r0 * core, r0 * core, R(0.5) * wide * 0.75], (p) => attr(0.6, 0.8, p), { X: x, Y: y });
}
/** Same roll, sculpted into the SDF so its root melts into the body. */
export function rollSdf(S, { c, X, Y, r0, r1, a0, turns, lead = [], r, push = 0, wide = 1 }, bones, { k = 0.04, inner = 0.006, group = 'tuft' } = {}) {
  const C = V(c), x = V(X).normalize(), y = V(Y); y.addScaledVector(x, -y.dot(x)).normalize(); const N = new THREE.Vector3().crossVectors(x, y);
  const n = Math.ceil(Math.abs(turns) * 14), sp = spiral(C, x, y, r0, r1, a0, turns, n);
  sp.forEach((p, i) => p.addScaledVector(N, push * (i / n)));
  const cv = curve([...lead.map(V), ...sp]), R = ramp(r), M = 40;
  S.with({ group }, () => {
    for (let i = 0; i < M; i++) {
      const t0 = i / M, t1 = (i + 1) / M, b = bones[Math.min(bones.length - 1, Math.floor(t0 * bones.length))];
      S.limb(arr(cv.getPoint(t0)), arr(cv.getPoint(t1)), R(t0), R(t1), { bone: b, k: i < 6 ? k : inner, ...(wide !== 1 ? { flat: wide, up: arr(N) } : {}) });
    }
  });
}
/** GLSL distance to the seam of a roll built with the same parameters. */
export function rollSeam({ c, X, Y, r0, r1, a0, turns }, from = 0.12, to = 1) {
  const x = V(X).normalize(), y = V(Y); y.addScaledVector(x, -y.dot(x)).normalize();
  const T = Math.abs(turns), sg = Math.sign(turns), pitch = (r0 - r1) / T;
  return `fSeam(p-${v3(c)}, ${v3(x)}, ${v3(y)}, vec4(${f(r0 - pitch / 2)},${f(pitch)},${f(a0)},${f(sg)}), ${v2(from, to * T - 0.5)})`;
}
/** Points of a spiral in the plane (X, Y) around c. */
function spiral(c, X, Y, r0, r1, a0, turns, n = 16) {
  const out = [], C = V(c), x = V(X), y = V(Y);
  for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + turns * TAU * t, r = lerp(r0, r1, t); out.push(C.clone().addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r)); }
  return out;
}

/** Frame for a pointed ear from a to b; returns GLSL declaring `vec3 ef` = (across, along 0..1, depth). */
export function earFrame(a, b, n = [0, 0, 1]) {
  const A = V(a), D = V(b).sub(A), L = D.length(); D.normalize();
  const X = new THREE.Vector3().crossVectors(D, V(n)).normalize(), N = new THREE.Vector3().crossVectors(X, D);
  return { A, D, X, N, L, glsl: `vec3 ef_ = q - ${v3(A)}; vec3 ef = vec3(dot(ef_, ${v3(X)}), dot(ef_, ${v3(D)})/${f(L)}, dot(ef_, ${v3(N)}));` };
}

/** Weights along a chain of bones for t in 0..1. */
export function chainW(bones, t) {
  if (bones.length === 1) return bones[0];
  const x = clamp(t * bones.length - 0.5, 0, bones.length - 1.0001), i = Math.floor(x);
  return [[bones[i], 1 - (x - i)], [bones[i + 1], x - i]];
}

/** Normal of the main shell only. */
function bodyNormal(S, p) {
  const e = 0.006, d = (x, y, z) => S.dist([p.x + x, p.y + y, p.z + z], 0);
  return new THREE.Vector3(d(e, 0, 0) - d(-e, 0, 0), d(0, e, 0) - d(0, -e, 0), d(0, 0, e) - d(0, 0, -e)).normalize();
}
/** Editable per-vertex weights of the baked mesh. */
class Skin {
  constructor(geo, S) {
    this.geo = geo; this.S = S; this.n = geo.attributes.position.count;
    const SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array;
    this.w = []; for (let i = 0; i < this.n; i++) { const m = new Map(); for (let k = 0; k < 4; k++) if (SW[i * 4 + k]) m.set(SI[i * 4 + k], SW[i * 4 + k] / 255); this.w.push(m); }
    const I = geo.index.array, nb = Array.from({ length: this.n }, () => new Set());
    for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = I[i + k], b = I[i + ((k + 1) % 3)]; nb[a].add(b); nb[b].add(a); }
    this.nb = nb.map((s) => [...s]);
  }
  each(fn) { const p = new THREE.Vector3(), P = this.geo.attributes.position; for (let i = 0; i < this.n; i++) { p.fromBufferAttribute(P, i); const r = fn(p, this.w[i], i); if (r) this.w[i] = new Map((typeof r === 'string' ? [[r, 1]] : r).map(([b, x]) => [typeof b === 'number' ? b : this.S.bi[b], x])); } }
  get(i, b) { return this.w[i].get(this.S.bi[b]) || 0; }
  blur(iters = 4, mask = null) {
    for (let it = 0; it < iters; it++) {
      this.w = this.w.map((m, i) => {
        if (mask && !mask(i)) return m; const o = new Map(); const nb = this.nb[i];
        for (const [b, x] of m) o.set(b, x * 0.4);
        for (const j of nb) for (const [b, x] of this.w[j]) o.set(b, (o.get(b) || 0) + (x * 0.6) / nb.length);
        return o;
      });
    }
  }
  /** Soften baked normals, e.g. across a face. k(p, i) -> 0..1. */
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
  /** Connected components of the baked mesh: returns a per-vertex shell index. */
  shells() {
    if (this.comp) return this.comp;
    const comp = new Int32Array(this.n).fill(-1); let k = 0;
    for (let i = 0; i < this.n; i++) { if (comp[i] >= 0) continue; const st = [i]; comp[i] = k; while (st.length) { const a = st.pop(); for (const b of this.nb[a]) if (comp[b] < 0) { comp[b] = k; st.push(b); } } k++; }
    return (this.comp = comp);
  }
  /** Bend normals of shell vertices toward the main body's normals to hide a seam. k(p, i) -> 0..1. */
  graft(k) {
    const N = this.geo.attributes.normal, P = this.geo.attributes.position, p = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < this.n; i++) {
      p.fromBufferAttribute(P, i); const w = k(p, i); if (w <= 0) continue;
      n.fromBufferAttribute(N, i).lerp(bodyNormal(this.S, p), w).normalize(); N.setXYZ(i, n.x, n.y, n.z);
    }
  }
  /** Lift baked occlusion. fn(ao, p, i) -> ao. */
  ao(fn) { const A = this.geo.attributes.aAux, P = this.geo.attributes.position, p = new THREE.Vector3(); for (let i = 0; i < this.n; i++) A.setX(i, clamp(fn(A.getX(i), p.fromBufferAttribute(P, i), i))); }
  write() {
    const SI = this.geo.attributes.skinIndex.array, SW = this.geo.attributes.skinWeight.array;
    this.w.forEach((m, i) => { const [ix, q] = pack(this.S, [...m]); SI.set(ix, i * 4); SW.set(q, i * 4); });
  }
}

function merge(geo, G, nl) {
  const n0 = geo.attributes.position.count, n1 = G.n, n = n0 + n1, L = G.S.layers.length;
  const cat = (name, T, size, fill, norm) => {
    const a = new T(n * size); a.set(geo.attributes[name].array); fill(a.subarray(n0 * size));
    geo.setAttribute(name, new THREE.BufferAttribute(a, size, norm));
  };
  cat('position', Float32Array, 3, (a) => a.set(G.pos));
  cat('normal', Float32Array, 3, (a) => a.set(G.nor));
  cat('skinIndex', Uint8Array, 4, (a) => a.set(G.si));
  cat('skinWeight', Uint8Array, 4, (a) => a.set(G.sw), true);
  cat('aAux', Uint8Array, 4, (a) => { for (let i = 0; i < n1; i++) { a[i * 4] = Math.round(clamp(G.ao[i]) * 255); a[i * 4 + 1] = G.face[i] ? 255 : 0; } }, true);
  for (let k = 0; k < 2; k++) cat('aP' + k, Uint8Array, 4, (a) => {
    a.fill(255);
    for (let i = 0; i < n1; i++) for (let c = 0; c < 4; c++) { const l = k * 4 + c; if (l < L && l < nl) a[i * 4 + c] = Math.round(127.5 + 127.5 * clamp(G.paint[i * L + l] / G.range, -1, 1)); }
  }, true);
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

/** Tracks the velocity of the body so springs can lag behind it. */
export class Inertia {
  constructor() { this.prev = new THREE.Vector3(); this.cur = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.init = false; }
  step(o, dt) {
    this.cur.set(o.x + o.hx + o.twist * 0.12 + o.spin * 0.15 + o.side * 0.1 + o.roll * 0.2 + o.hyaw * 0.06, o.y + o.hy - o.sq * 0.4, o.z + o.hz + o.lean * 0.12 + o.tilt * 0.2 + o.hp * 0.05);
    if (!this.init) { this.prev.copy(this.cur); this.init = true; }
    if (dt > 0) { this.vel.subVectors(this.cur, this.prev).divideScalar(dt).clampLength(0, 3); this.prev.copy(this.cur); } else this.vel.set(0, 0, 0);
    return this.vel;
  }
}

/** Randomly timed one-shot twitches. Returns 0..1..0 pulses. */
export class Twitch {
  constructor(gap = [2, 5], dur = 0.35) { this.gap = gap; this.dur = dur; this.wait = lerp(gap[0], gap[1], Math.random()) * 0.6; this.t = -1; this.n = 0; }
  step(dt) {
    if (this.t < 0) { if ((this.wait -= dt) < 0) { this.t = 0; this.n++; this.side = Math.random() < 0.5 ? 1 : -1; } return 0; }
    this.t += dt / this.dur; if (this.t >= 1) { this.t = -1; this.wait = lerp(this.gap[0], this.gap[1], Math.random()); return 0; }
    return Math.sin(this.t * Math.PI);
  }
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _s = new THREE.Vector3();
const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3();

/** Matrix of a bone in the space of the skeleton root's parent. */
function boneMat(b, out = _m) {
  b.updateMatrix(); out.copy(b.matrix);
  for (let p = b.parent; p && p.isBone; p = p.parent) { p.updateMatrix(); out.premultiply(p.matrix); }
  return out;
}

function basis(out, dir, pole) {
  _Y.copy(dir).normalize(); _X.crossVectors(_Y, pole); if (_X.lengthSq() < 1e-8) _X.set(1, 0, 0); _X.normalize(); _Z.crossVectors(_X, _Y);
  return out.setFromRotationMatrix(_m2.makeBasis(_X, _Y, _Z));
}

/** Two-bone IK that tolerates uniformly scaled parents. */
export class Leg {
  constructor(up, lo, ft, pole = [0.2, 0, 1]) {
    Object.assign(this, { up, lo, ft });
    const h = up.userData.bind, k = lo.userData.bind, a = ft.userData.bind, sg = Math.sign(h.x) || 1;
    this.sg = sg; this.pole = new THREE.Vector3(pole[0] * sg, pole[1], pole[2]).normalize();
    this.l1 = h.distanceTo(k); this.l2 = k.distanceTo(a);
    this.i1 = basis(new THREE.Quaternion(), _a.subVectors(k, h), this.pole).invert();
    this.i2 = basis(new THREE.Quaternion(), _a.subVectors(a, k), this.pole).invert();
    this.pq = new THREE.Quaternion(); this.q1 = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.H = new THREE.Vector3(); this.tgt = new THREE.Vector3(); this.e = new THREE.Euler(0, 0, 0, 'YXZ');
  }
  /** Offset from the bind foot position (x outward), plus foot pitch/yaw. */
  solve(x, y, z, pitch = 0, yaw = 0, free = 0) {
    const { up, lo, ft } = this;
    boneMat(up.parent).decompose(_a, this.pq, _s);
    const sc = _s.y, l1 = this.l1 * sc, l2 = this.l2 * sc;
    const H = this.H.copy(up.position).applyMatrix4(_m);
    const T = this.tgt.copy(ft.userData.bind); T.x += x * this.sg; T.y += Math.max(0, y); T.z += z;
    if (free > 0) { _e.copy(T).sub(up.parent.userData.bind).applyMatrix4(_m); T.lerp(_e, free); }
    const D = _b.subVectors(T, H); let d = D.length(); if (d < 1e-5) return; D.divideScalar(d);
    // Stubby legs: slide the hip a little rather than fold flat or leave the ground.
    const dc = clamp(d, (l1 + l2) * 0.5, (l1 + l2) * 1.04);
    if (dc !== d) { H.addScaledVector(D, d - dc); up.position.copy(H).applyMatrix4(_m2.copy(_m).invert()); }
    d = Math.min(dc, (l1 + l2) * 0.995);
    const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    const P = _c.copy(this.pole).addScaledVector(D, -this.pole.dot(D)).normalize();
    const K = _d.copy(H).addScaledVector(D, al).addScaledVector(P, hg), A = _e.copy(H).addScaledVector(D, d);
    basis(this.q1, _a.subVectors(K, H), this.pole).multiply(this.i1);
    up.quaternion.copy(_q.copy(this.pq).invert()).multiply(this.q1);
    basis(this.q2, _a.subVectors(A, K), this.pole).multiply(this.i2);
    lo.quaternion.copy(_q.copy(this.q1).invert()).multiply(this.q2);
    _q2.setFromEuler(this.e.set(pitch, yaw * this.sg, 0));
    if (free > 0) _q2.premultiply(_q.identity().slerp(this.pq, free));
    ft.quaternion.copy(_q.copy(this.q2).invert()).multiply(_q2);
  }
}

/**
 * Aims a limb by elevation and azimuth. el: radians above horizontal, az: 0 = outward, +PI/2 = forward.
 * Offsets passed to pose() are added to the bind direction.
 */
export class Arm {
  constructor(up, lo, tip, hand) {
    this.up = up; this.lo = lo; this.hand = hand;
    const a = up.userData.bind, b = V(tip); this.sg = Math.sign(a.x) || 1;
    this.d0 = b.clone().sub(a).normalize();
    this.el0 = Math.asin(this.d0.y); this.az0 = Math.atan2(this.d0.z, this.d0.x * this.sg);
    this.d1 = lo ? b.clone().sub(lo.userData.bind).normalize() : null;
    this.ax = new THREE.Vector3(); this.dir = new THREE.Vector3();
  }
  pose(el, az, bend = 0, twist = 0, wrist = 0) {
    const E = clamp(this.el0 + el, -1.45, 1.45), A = this.az0 + az;
    this.dir.set(Math.cos(E) * Math.cos(A) * this.sg, Math.sin(E), Math.cos(E) * Math.sin(A));
    this.up.quaternion.setFromUnitVectors(this.d0, this.dir);
    if (twist) this.up.quaternion.multiply(_q.setFromAxisAngle(this.d0, twist * this.sg));
    if (this.lo) {
      // bend the forearm toward forward/up in the upper arm's frame
      this.ax.crossVectors(this.d1, _a.set(-0.3 * this.sg, 0.8, 0.6)).normalize();
      this.lo.quaternion.setFromAxisAngle(this.ax, bend);
      if (this.hand) this.hand.quaternion.setFromAxisAngle(this.ax, wrist);
    }
  }
}

/** Rotate the whole body about a centre point instead of the origin. */
export function spinAbout(pivot, cy, x, y, z, tilt, spin, roll) {
  pivot.rotation.set(tilt, spin, roll);
  _a.set(0, cy, 0).multiply(pivot.scale).applyEuler(pivot.rotation);
  pivot.position.set(x - _a.x, y + cy * pivot.scale.y - _a.y, z - _a.z);
}

// ---------- rig for round, one-piece bodies ----------
export const PUFF_CH = ['puffK', 'toe', 'free', 'fxK', 'sing', 'wink', 'flut'];
/**
 * cfg: { cy, r, armTip, hop, stride, lift, earAmp, leanK, fx, extra(c, st) }
 * Bones: hips (centre of body), armL, ear0L.., pawL (child of root).
 */
export function puffRig(ctx, K, cfg) {
  const { B, o, pivot, u } = ctx, g = (n) => K.get(o, n);
  const sides = [['L', 1], ['R', -1]].map(([s, sg]) => ({
    s, sg, arm: new Arm(B['arm' + s], B['fore' + s] || null, [cfg.armTip[0] * sg, cfg.armTip[1], cfg.armTip[2]]),
    paw: B['paw' + s], ear: [0, 1, 2].map((i) => B[`ear${i}${s}`]).filter(Boolean),
  }));
  const st = { sides, act: 0, mv: 0, dn: 0, g, jelly: new Spring(170, 9, 0.25), lagX: new Spring(120, 8, 0.8), lagY: new Spring(130, 8, 0.8), lagZ: new Spring(120, 8, 0.8), air: 0, fx: 0 };
  const inertia = new Inertia(), twitch = new Twitch([3, 7], 0.4), hips = B.hips, rest = hips.userData.rest, tmp = new THREE.Vector3(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), qq = new THREE.Quaternion();
  const R = cfg.r;
  return {
    pose(c) {
      const { t, dt, gait } = c;
      st.act = damp(st.act, c.clip && c.clip !== 'fidget' ? 1 : 0, 14, dt);
      const mv = (st.mv = c.mv * (1 - st.act)), dn = (st.dn = clamp(o.down));
      const vel = inertia.step(o, dt);
      const s = Math.sin(gait), co = Math.cos(gait);
      const hop = cfg.hop ? Math.abs(s) : 0;
      const sh = o.shake * 0.005;
      pivot.scale.set(1, 1, 1);
      const lift = Math.max(o.y, 0) + hop * (cfg.hop || 0) * mv;
      st.air = smooth(0.01, 0.08, lift);
      spinAbout(pivot, cfg.cy, o.x + Math.sin(t * 71) * sh, lift + Math.sin(t * 83) * sh * 0.5, o.z, o.tilt, o.spin, o.roll);

      st.jelly.v += vel.y * dt * 5;
      const jel = st.jelly.step(0, dt) * (cfg.jelly ?? 1);
      st.lagX.v -= vel.x * dt * 10; st.lagY.v -= vel.y * dt * 10; st.lagZ.v -= vel.z * dt * 10;
      st.lagX.step(0, dt); st.lagY.step(0, dt); st.lagZ.step(0, dt);

      const sq = clamp(o.sq + jel + (cfg.hop ? (0.1 - hop * 0.2) * mv : 0), -0.22, 0.28) * (cfg.squash ?? 1);
      const inf = 1 + clamp(g('puffK'), -0.5, 1.5) * (cfg.inflate ?? 0.12);
      const sy = (1 - sq) * inf, sx = (1 + sq * 0.55) * inf;
      hips.scale.set(sx, sy, sx);
      const lk = cfg.leanK ?? 1, wad = cfg.hop ? 0 : co * (cfg.waddle ?? 0.12) * mv;
      const pitch = clamp((o.lean * 0.6 + o.hp * 0.5) * lk + mv * 0.12, -0.5, 0.6);
      const yaw = clamp((o.twist * 0.8 + o.hyaw * 0.6) * lk, -1, 1) + (cfg.hop ? 0 : s * 0.1 * mv);
      const roll = clamp((o.side * 0.8 + o.hr * 0.6) * lk, -0.5, 0.5) + wad + (cfg.hop ? s * 0.05 * mv : 0);
      hips.rotation.set(pitch, yaw, roll);
      const drop = clamp(o.hy, -0.05, 0.03) * 0.6 + (cfg.hop ? 0 : Math.abs(co) * 0.02 * mv);
      hips.position.set(rest.x + o.hx, rest.y + (sy - 1) * R * 0.9 + drop + Math.abs(Math.sin(pitch)) * R * 0.15, rest.z + clamp(o.hz, -0.1, 0.14));

      const tw = twitch.step(dt) * (1 - st.act) * (1 - dn), free = Math.max(clamp(g('free')), dn), toe = g('toe');
      for (const S of sides) {
        const { sg } = S;
        const flap = cfg.hop ? hop * 0.6 * mv : (0.25 + 0.1 * co * sg) * mv;
        const el = clamp(o['up' + S.s] + flap, -0.6, 1.2), az = clamp(o['fw' + S.s] - (cfg.hop ? 0 : s * sg * 0.4 * mv), -1.2, 1.4) * (cfg.reach ?? 0.75);
        S.arm.pose(el, az, clamp(o.bend, -0.5, 1) * 0.6);
        // slide the shoulder around the body so forward reaches stay outside it
        const ar = S.arm.up.userData.rest, sw_ = az * (cfg.slide ?? 0.35) * sg, lift_ = Math.max(0, el) * 0.03;
        S.arm.up.position.set(ar.x * Math.cos(sw_) - ar.z * Math.sin(sw_), ar.y + lift_, ar.z * Math.cos(sw_) + ar.x * Math.sin(sw_));
        // feet
        let fz = o['fz' + S.s], fy = o['fy' + S.s];
        if (!cfg.hop) { fz += s * sg * (cfg.stride ?? 0.07) * mv; fy += Math.max(0, co * sg) * (cfg.lift ?? 0.05) * mv; }
        const pr = S.paw.userData.rest;
        S.paw.position.set(pr.x + o.fx * sg, pr.y + Math.max(0, fy), pr.z + fz);
        const tuck = st.air * (1 - dn);
        eul.set(clamp(toe, -0.4, 0.4) * 0.6 + Math.max(0, fy) * 3 * mv + tuck * 0.15, 0, 0); S.paw.quaternion.setFromEuler(eul);
        // keep feet attached when the body travels far
        tmp.copy(pr); tmp.x += o.fx * sg; tmp.y += Math.max(0, fy) + tuck * (cfg.tuck ?? 0.03); tmp.z += fz;
        tmp.sub(hips.userData.bind).applyMatrix4(boneMat(hips));
        const att = Math.max(free, st.air * 0.7, clamp(Math.abs(o.hz) * 6) * 0.6);
        S.paw.position.lerp(tmp, att);
        if (att > 0) S.paw.quaternion.premultiply(qq.identity().slerp(hips.quaternion, att));
        // ears
        const perk = clamp(o.ear, -1.2, 1) - hop * 0.4 * mv, ea = cfg.earAmp ?? 1, one = twitch.side === sg ? tw : 0;
        S.ear.forEach((b, i) => {
          const w = (i ? 0.4 : 0.7) * ea;
          b.rotation.set((Math.min(perk, 0) * 0.5 + Math.max(perk, 0) * 0.15 - st.lagZ.x * 0.5 + st.lagY.x * 0.4) * w, 0, (sg * (perk * 0.3 - one * 0.35 + Math.sin(t * 2 + sg) * 0.02) + st.lagX.x * 0.5) * w);
        });
      }
      { const tf = Math.max(0, g('fxK')) * (1 - dn); st.fx = damp(st.fx, tf, tf > st.fx ? 10 : 7, dt); }
      u.uFx.value.set(clamp(g('sing')), clamp(g('wink')), 0, st.fx);
      cfg.extra?.(c, st);
    },
    flash: (col, v) => cfg.fx?.forEach((x) => x.flash(col, v)),
    dispose: () => cfg.fx?.forEach((x) => x.dispose()),
  };
}
export const envelope = (k, a = 0.15, b = 0.85) => smooth(0, a, k) * (1 - smooth(b, 1, k));

// ---------- ground contact ----------
const DIRS = [new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 1, 0)];
for (let i = 0; i < 40; i++) { const y = 1 - (2 * (i + 0.5)) / 40, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIRS.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
function probes(geo, bones) {
  const P = geo.attributes.position, SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight;
  const best = bones.map(() => DIRS.map(() => ({ d: -1e9, i: -1 }))), v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    if (SW.getX(i) < 0.45) continue; const B = best[SI.getX(i)]; v.fromBufferAttribute(P, i);
    for (let k = 0; k < DIRS.length; k++) { const d = v.dot(DIRS[k]); if (d > B[k].d) { B[k].d = d; B[k].i = i; } }
  }
  return best.map((list, b) => ({ b, pts: [...new Set(list.map((x) => x.i))].filter((i) => i >= 0).map((i) => new THREE.Vector3().fromBufferAttribute(P, i).sub(bones[b].userData.bind)) })).filter((x) => x.pts.length);
}
function lowest(ctx, pr) {
  const walk = (b, parent) => {
    b.updateMatrix(); b.userData.pm = (b.userData.pm || new THREE.Matrix4()).multiplyMatrices(parent, b.matrix);
    for (const c of b.children) if (c.isBone) walk(c, b.userData.pm);
  };
  ctx.pivot.updateMatrix(); walk(ctx.bones[0], ctx.pivot.matrix);
  let lo = 1e9;
  for (const { b, pts } of pr) { const e = ctx.bones[b].userData.pm.elements; for (const p of pts) { const y = e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]; if (y < lo) lo = y; } }
  return lo;
}

// ---------- effects: camera-facing cards in one draw call ----------
const FX_VS = /* glsl */`
attribute vec3 aCorner; attribute vec4 aSeed; attribute vec3 aAt;
uniform vec4 uF; // time, amount, size, spread
uniform float uKind;
varying vec2 vQ; varying float vL; varying vec4 vS; varying vec3 vW;
void main(){
  float S = length(modelMatrix[0].xyz);
  float t = uF.x, amt = uF.y;
  vec3 c = aAt; float sz = uF.z, life, rot = 0.;
  if (uKind < .5) { // crackling sparks around each anchor
    float ph = t*(7.+aSeed.x*6.)+aSeed.y*10.; life = fract(ph); float cyc = floor(ph);
    float h1 = hdHash(vec2(cyc, aSeed.z*91.)), h2 = hdHash(vec2(aSeed.w*57., cyc));
    float sg = sign(aAt.x+1e-4);
    vec3 d = normalize(vec3(sg, (h2-.4)*1.7, (aSeed.x-.75)*.8));
    sz *= (.7+.6*h1)*(.6+amt*.5);
    c += d*(sz*1.05+.02+.05*h1*uF.w*(.5+amt*.7));
    vec3 vd = mat3(viewMatrix)*mat3(modelMatrix)*d;
    rot = atan(vd.y, vd.x+1e-5)+ (h2-.5)*.5;
    vS = vec4(h1, h2, cyc, aSeed.w);
    sz *= step(aSeed.w, amt*1.1);
  } else { // rising motes
    float ph = t*(.55+aSeed.x*.35)+aSeed.y; life = fract(ph); float cyc = floor(ph);
    float h1 = hdHash(vec2(cyc,aSeed.x*31.));
    // keep motes to either side of the body as seen by the camera
    vec3 rt = normalize((inverse(modelMatrix)*vec4(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x, 0.)).xyz*vec3(1.,0.,1.)+vec3(1e-4,0.,0.));
    float sd = aSeed.z < .5 ? -1. : 1.;
    c += rt*sd*(uF.w*(.85+.4*h1) + sin(life*7.+aSeed.y*9.)*.04) + vec3(0., life*.6 + (aSeed.x-.5)*.2, 0.);
    rot = sin(life*5.+aSeed.z*6.)*.35;
    sz *= (.7+.6*aSeed.x)*smoothstep(0.,.15,life)*(1.-smoothstep(.7,1.,life));
    sz *= smoothstep(aSeed.w*.8, aSeed.w*.8+.2, amt);
    vS = vec4(aSeed.xyz, hdHash(vec2(cyc, aSeed.w*13.)));
  }
  vec4 w = modelMatrix*vec4(c,1.); vW = w.xyz;
  vec4 mv = viewMatrix*w;
  vec2 k = aCorner.xy; float cs = cos(rot), sn = sin(rot);
  mv.xy += vec2(k.x*cs-k.y*sn, k.x*sn+k.y*cs)*sz*S;
  mv.z += .06*S;
  vQ = aCorner.xy; vL = life;
  gl_Position = projectionMatrix*mv;
}`;
const FX_FS = /* glsl */`
uniform vec4 uF; uniform float uKind; uniform vec3 uC0, uC1; uniform float uFade;
varying vec2 vQ; varying float vL; varying vec4 vS; varying vec3 vW;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
void main(){
  vec2 p = vQ; vec3 c; float a;
  if (uKind < .5) {
    float j = (vS.x-.5)*.5, k = (vS.y-.5)*.5;
    vec2 a0=vec2(-.9,0.), a1=vec2(-.35,.35+j), a2=vec2(.05,-.3+k), a3=vec2(.45,.25-j), a4=vec2(.9,-.05);
    float d = min(min(seg(p,a0,a1),seg(p,a1,a2)),min(seg(p,a2,a3),seg(p,a3,a4)));
    float tp = 1.-.6*abs(p.x);
    float core = 1.-smoothstep(.06*tp,.11*tp,d), halo = 1.-smoothstep(.12*tp,.2*tp,d);
    float fl = 1.-vL*.6;
    a = halo*fl*uFade;
    c = mix(uC0, uC1, core);
    gl_FragColor = vec4(c*a, a*.85);
  } else if (uKind < 1.5) { // music note
    float d;
    if (vS.w < .5) {
      vec2 h = mat2(.94,-.34,.34,.94)*(p-vec2(-.2,-.45));
      d = (length(h/vec2(.32,.23))-1.)*.23;
      d = min(d, seg(p, vec2(.07,-.4), vec2(.07,.68))-.07);
      d = min(d, min(seg(p, vec2(.07,.68), vec2(.45,.42)), seg(p, vec2(.45,.42), vec2(.42,.12)))-.09);
    } else {
      vec2 h = mat2(.94,-.34,.34,.94)*(p-vec2(-.45,-.5)), h2 = mat2(.94,-.34,.34,.94)*(p-vec2(.3,-.38));
      d = min(length(h/vec2(.26,.19)), length(h2/vec2(.26,.19)))*.19-.19;
      d = min(d, min(seg(p, vec2(-.24,-.48), vec2(-.24,.52)), seg(p, vec2(.51,-.36), vec2(.51,.64)))-.065);
      d = min(d, seg(p, vec2(-.24,.52), vec2(.51,.64))-.11);
    }
    float aa = fwidth(d)+.01;
    float fill = 1.-smoothstep(-aa,aa,d), edge = 1.-smoothstep(-aa,aa,d-.09);
    c = mix(vec3(1.1), mix(uC0,uC1,vS.x), fill); a = edge*uFade;
    gl_FragColor = vec4(hdFog(c,vW)*a, a);
  } else { // four point glint
    vec2 q = abs(p); float d = sqrt(q.x)+sqrt(q.y);
    float tw = .65+.35*sin(vL*25.+vS.x*20.);
    float s = (1.-smoothstep(.7,1.,d))*tw + exp(-length(p)*5.)*.5*(1.-smoothstep(.6,1.,length(p)));
    c = mix(uC0,uC1,vS.y)*s;
    gl_FragColor = vec4(c*uFade, 0.);
  }
}`;

/** kind: 'spark' | 'note' | 'glint'. anchors: list of [x,y,z] in the parent's space. */
export function makeFx(kind, anchors, { n = 12, size = 0.08, spread = 1, c0 = [2, 1.4, 0.2], c1 = [4, 3.6, 2], seed = 3 } = {}) {
  n = Math.max(4, Math.round(n * QUALITY.k));
  const R = rng(seed), corner = [], sd = [], at = [], idx = [];
  for (let i = 0; i < n; i++) {
    const s = [R(), R(), R(), (i + 0.5) / n], A = anchors[i % anchors.length];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { corner.push(x, y, 0); sd.push(...s); at.push(...A); }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new THREE.BufferGeometry();
  // Zeroed positions keep the cards invisible when another material is substituted.
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(corner.length), 3));
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute(corner, 3));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(sd, 4));
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(idx); g.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3()); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.01);
  const u = { uF: { value: new THREE.Vector4(0, 0, size, spread) }, uKind: { value: { spark: 0, note: 1, glint: 2 }[kind] }, uC0: { value: new THREE.Color().setRGB(...c0) }, uC1: { value: new THREE.Color().setRGB(...c1) }, uFade: { value: 1 } };
  const mat = shader({ uniforms: u, vertexShader: FX_VS, fragmentShader: FX_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: kind === 'glint' ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 8; mesh.visible = false;
  return {
    mesh,
    set(t, amt) { u.uF.value.x = t; u.uF.value.y = amt; mesh.visible = amt > 0.02; },
    flash(col, v) { u.uFade.value = v > 1 ? 0 : 1; },
    dispose() { g.dispose(); mat.dispose(); },
  };
}

/**
 * Wrap creature(). Extra def fields:
 *  face: { iris:[c,c2,c3], shinyIris, white }, outlineShiny
 *  skin(skin, S): edit baked weights
 *  extra(G, S): custom geometry
 *  rig(ctx, S): per-instance { pose(ctx), flash, dispose }
 *  build(S, def) may assign def.glsl / def.glslFace.
 */
export function mon(def) {
  let G = null, S0 = null;
  const build = def.build;
  def.glslHead = HEAD + (def.glslHead || '');
  def.build = (S) => { S0 = S; build(S, def); if (def.extra) { G = new Geo(S); def.extra(G, S); } };
  def.anim = { ...(def.anim || {}), pose: (ctx) => ctx.rig?.pose?.(ctx) };
  def.attach = (ctx) => {
    const geo = ctx.mesh.geometry, nl = S0.layers.length > 4 ? 8 : S0.layers.length ? 4 : 0;
    if (!geo.userData.ready) {
      if (def.skin) { const sk = new Skin(geo, S0); def.skin(sk, S0); sk.write(); }
      if (G) merge(geo, G, nl);
      geo.userData.probes = probes(geo, ctx.bones); geo.userData.ready = true;
    }
    ctx.mesh.boundingBox.copy(geo.boundingBox); ctx.mesh.boundingSphere.copy(geo.boundingSphere); ctx.mesh.boundingSphere.radius *= 1.8;
    const F = def.face || {}, u = ctx.u, iris = (ctx.shiny && F.shinyIris) || F.iris;
    u.uFx = { value: new THREE.Vector4() };
    if (iris) { u.uIris.value.set(iris[0]); u.uIris2.value.set(iris[1]); u.uIris3.value.set(iris[2]); }
    if (F.white) u.uWhite.value.set(F.white);
    const rig = (ctx.rig = def.rig ? def.rig(ctx, S0) : {});
    return {
      update(dt, c) {
        const lo = lowest(c, geo.userData.probes), sink = 0.003;
        const rest = smooth(0.25, 0.95, c.o.down);
        if (lo < -sink) c.pivot.position.y += -sink - lo;
        else if (rest > 0) c.pivot.position.y -= Math.max(0, lo + sink - Math.max(0, c.o.y)) * rest;
      },
      flash: (col, v) => rig.flash?.(col, v),
      dispose: () => rig.dispose?.(),
    };
  };
  const m = creature(def);
  if (def.outlineShiny !== undefined) {
    const make = m.make;
    m.make = (shiny) => { const c = make(shiny); if (c && shiny) c.obj.traverse((o) => { if (o.isSkinnedMesh && o.material.isMeshBasicMaterial) o.material.color.set(def.outlineShiny); }); return c; };
  }
  return m;
}
