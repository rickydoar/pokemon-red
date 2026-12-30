// Shared helpers for Voltorb, Electrode, Magnemite and Magneton.
// These are hard-shelled, machined bodies, so their surfaces are parametric meshes generated once
// at load time and installed into the skinned geometry. tools/bake/kit.mjs still bakes the skeleton.
import * as THREE from 'three';
import { creature, clip as kitClip } from '../kit/index.js';
import { BATTLE, WINDUP, STRIKE } from '../kit/clips.js';
import { shader, QUALITY } from '../../shared.js';
import { clamp, lerp, smooth, damp, rng } from '../../../core.js';

export { smooth };
export const TAU = Math.PI * 2;
const f = (v) => (+v).toFixed(5);
const V = (a) => (a?.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
/** Unit direction from yaw (toward +X) and pitch (up). */
export const aim = (yaw, pitch) => new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

// ---------------------------------------------------------------- clips
const zero = (o) => Object.fromEntries(Object.keys(o).map((k) => [k, 0]));
/** Map friendly channel names onto kit channels the custom rigs leave unused. */
function channels(map) {
  const conv = (o) => { const r = {}; for (const k in o) r[map[k] || k] = o[k]; return r; };
  const clip = (dur, keys, extra) => kitClip(dur, keys.map(([t, o, e]) => [t, conv(o), e]), extra);
  const K = {
    clip,
    get: (o, n) => o[map[n]],
    /** Dense linear keys sampled from fn(k). */
    gen(dur, n, fn) { const keys = []; for (let i = 0; i <= n; i++) keys.push([i / n, i === n ? {} : fn(i / n), 'lin']); return clip(dur, keys); },
    battle: (o) => ({ ...zero(BATTLE), ...conv(o) }),
    windup: (o) => ({ ...zero(WINDUP), ...conv(o) }),
    strike: (o) => ({ ...zero(STRIKE), ...conv(o) }),
  };
  return K;
}
export const envelope = (k, a = 0.15, b = 0.85) => smooth(0, a, k) * (1 - smooth(b, 1, k));
export const scalePose = (o, k) => { const r = {}; for (const c in o) r[c] = o[c] * k; return r; };

/** Assemble clips plus the wind-up-free attack and shoot that moves play. */
export function clipSet(K, clips, attack, shoot) {
  const pair = ({ dur, fast, t0, wind, keys }) => ({
    full: K.clip(dur, [[0, {}], [t0, wind, 'out'], ...keys, [1, {}]]),
    fast: K.clip(fast, [[0, wind], ...keys.map(([t, p, e]) => [((t - t0) / (1 - t0)) * 0.92, p, e]), [1, {}]]),
  });
  const a = pair(attack), s = pair(shoot);
  return { clips: { ...clips, attack: a.full, shoot: s.full }, fast: { attack: a.fast, shoot: s.fast } };
}

// ---------------------------------------------------------------- motion helpers
class Spring {
  constructor(k = 120, c = 10, lim = 1) { this.x = 0; this.v = 0; this.k = k; this.c = c; this.lim = lim; }
  step(t, dt) {
    const n = Math.ceil(dt / 0.012), h = dt / Math.max(n, 1);
    for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    if (Math.abs(this.x) > this.lim) { this.x = clamp(this.x, -this.lim, this.lim); this.v *= 0.3; }
    return this.x;
  }
}
/** Spins while driven and settles on a whole turn when released. */
class Spinner {
  constructor(period = TAU) { this.a = 0; this.v = 0; this.goal = 0; this.period = period; }
  step(target, dt) {
    if (dt <= 0) return this.a;
    if (Math.abs(target) > 0.5) { this.goal = null; this.v = damp(this.v, target, 10, dt); this.a += this.v * dt; return this.a; }
    const P = this.period;
    if (this.goal === null) {
      const ahead = this.a + this.v * 0.18;
      this.goal = Math.abs(this.v) > 3 ? (this.v > 0 ? Math.ceil(ahead / P - 0.2) : Math.floor(ahead / P + 0.2)) * P : Math.round(ahead / P) * P;
    }
    const n = Math.ceil(dt / 0.01), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += ((this.goal - this.a) * 70 - this.v * 12) * h; this.a += this.v * h; }
    if (Math.abs(this.goal) > TAU * 4 && Math.abs(this.goal - this.a) < 0.01) { const s = Math.round(this.goal / TAU) * TAU; this.a -= s; this.goal -= s; }
    return this.a;
  }
}
/** Randomly timed pulses, 0..1..0. */
class Twitch {
  constructor(gap = [2, 5], dur = 0.35) { this.gap = gap; this.dur = dur; this.wait = lerp(gap[0], gap[1], Math.random()); this.t = -1; this.n = 0; }
  step(dt) {
    if (this.t < 0) { if ((this.wait -= dt) < 0) { this.t = 0; this.n++; } return 0; }
    this.t += dt / this.dur;
    if (this.t >= 1) { this.t = -1; this.wait = lerp(this.gap[0], this.gap[1], Math.random()); return 0; }
    return Math.sin(this.t * Math.PI);
  }
}

const _m = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
/** Matrix of a bone in model space (the pivot's parent). */
function modelMat(b, out = _m) {
  b.updateMatrix(); out.copy(b.matrix);
  for (let p = b.parent; p && (p.isBone || p.userData.isPivot); p = p.parent) { p.updateMatrix(); out.premultiply(p.matrix); }
  return out;
}
/** Bind-space point carried by bone b, in model space. */
const carried = (b, p, out = new THREE.Vector3()) => out.copy(p).sub(b.userData.bind).applyMatrix4(modelMat(b));

// ---------------------------------------------------------------- parametric meshes
class Geo {
  constructor(S) { this.S = S; this.pos = []; this.nor = []; this.aux = []; this.k = []; this.si = []; this.idx = []; }
  get n() { return this.si.length; }
  /** o: { bone, part, ao, line, k:[x,y,z,w] } */
  v(p, n, o) {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z);
    this.aux.push(Math.round(clamp(o.ao ?? 1, 0, 1) * 255), 0, o.part || 0, Math.round(clamp(o.line ?? 1, 0, 1) * 255));
    const k = o.k || [0, 0, 0, 0]; this.k.push(k[0], k[1], k[2], k[3]);
    this.si.push(this.S.idx(o.bone));
    return this.n - 1;
  }
  /**
   * Grid of (nu+1) x (nv+1) vertices from fn(i, j) -> { p, n, ...o }. Closed in u.
   * Winding follows the supplied normals.
   */
  grid(nu, nv, fn) {
    const base = this.n, cols = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const r = fn(i, j); this.v(r.p, r.n, r); }
    const P = this.pos, N = this.nor;
    let s = 0;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = (base + j * cols + i) * 3, b = a + 3, c = a + cols * 3 + 3, d = a + cols * 3;
      _a.set(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]); _b.set(P[d] - P[b], P[d + 1] - P[b + 1], P[d + 2] - P[b + 2]);
      s += _a.cross(_b).dot(_c.set(N[a] + N[c], N[a + 1] + N[c + 1], N[a + 2] + N[c + 2]));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * cols + i, b = a + 1, c = a + cols + 1, d = a + cols;
      if (s >= 0) this.idx.push(a, b, c, a, c, d); else this.idx.push(a, c, b, a, d, c);
    }
    return this;
  }
  /**
   * Sphere with poles on the local Y axis of frame F. o.lats: optional list of latitudes.
   * o.bump(d) -> radial offset in units of r. o.ao(d, worldDir) -> occlusion.
   */
  sphere(c, r, o = {}) {
    const C = V(c), nu = o.nu || 64, F = o.F || frame([0, 0, 1]);
    let lats = o.lats;
    if (!lats) { const nv = o.nv || nu / 2; lats = []; for (let j = 0; j <= nv; j++) lats.push(-Math.PI / 2 + (j / nv) * Math.PI); }
    const dir = (lon, lat) => new THREE.Vector3(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat));
    const at = (d) => d.clone().multiplyScalar(1 + (o.bump ? o.bump(d) : 0));
    const W = (d) => new THREE.Vector3().addScaledVector(F.X, d.x).addScaledVector(F.Y, d.y).addScaledVector(F.Z, d.z);
    return this.grid(nu, lats.length - 1, (i, j) => {
      const lon = (i / nu) * TAU - Math.PI, lat = lats[j], d = dir(lon, lat), p = at(d);
      let n = d.clone();
      if (o.bump && Math.abs(lat) < 1.5) {
        const e = 0.006, t1 = at(dir(lon + e, lat)).sub(at(dir(lon - e, lat))), t2 = at(dir(lon, lat + e)).sub(at(dir(lon, lat - e)));
        n = t1.cross(t2).normalize();
      }
      return { p: W(p).multiplyScalar(r).add(C), n: W(n).normalize(), bone: o.bone, part: o.part || 0, ao: o.ao ? o.ao(d, W(d)) : 1, k: [d.x, d.y, d.z, 0] };
    });
  }
  /**
   * Surface of revolution about F.Y through origin C. prof: [[radius, height, ao?], ...] from bottom to top.
   * o.warp(r, h, a) may return [r, h] for threads. Local coords go to k.
   */
  lathe(C, F, prof, o = {}) {
    const nu = o.nu || 24, nv = prof.length - 1, P = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = (i / nu) * TAU; let [r, h] = prof[j];
      if (o.warp) [r, h] = o.warp(r, h, a, j);
      P.push([Math.cos(a) * r, h, Math.sin(a) * r]);
    }
    const cols = nu + 1, N = P.map(() => [0, 0, 0]);
    const acc = (a, b, c) => {
      const A = P[a], B = P[b], D = P[c];
      _a.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]); _b.set(D[0] - A[0], D[1] - A[1], D[2] - A[2]); _a.cross(_b);
      for (const k of [a, b, c]) { N[k][0] += _a.x; N[k][1] += _a.y; N[k][2] += _a.z; }
    };
    // angle runs from +X to +Z and j runs up, so (a, d, c) faces outward
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * cols + i; acc(a, a + cols, a + cols + 1); acc(a, a + cols + 1, a + 1); }
    for (let j = 0; j <= nv; j++) {
      const a = N[j * cols], b = N[j * cols + nu];
      if (prof[j][0] < 1e-6) { const s = [0, 0, 0]; for (let i = 0; i < nu; i++) for (let k = 0; k < 3; k++) s[k] += N[j * cols + i][k]; for (let i = 0; i <= nu; i++) N[j * cols + i] = s.slice(); }
      else for (let k = 0; k < 3; k++) a[k] = b[k] = a[k] + b[k];
    }
    const W = (q) => new THREE.Vector3().addScaledVector(F.X, q[0]).addScaledVector(F.Y, q[1]).addScaledVector(F.Z, q[2]);
    return this.grid(nu, nv, (i, j) => {
      const q = P[j * cols + i], n = W(N[j * cols + i]); if (n.lengthSq() < 1e-20) n.copy(F.Y);
      return { p: W(q).add(C), n: n.normalize(), bone: o.bone, part: o.part, ao: prof[j][2] ?? 1, line: o.line, k: [q[0], q[1], q[2], o.tag || 0] };
    });
  }
  install(g) {
    const n = this.n, SI = new Uint8Array(n * 4), SW = new Uint8Array(n * 4), P = new Uint8Array(n * 4).fill(255);
    for (let i = 0; i < n; i++) { SI[i * 4] = this.si[i]; SW[i * 4] = 255; }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('aAux', new THREE.BufferAttribute(new Uint8Array(this.aux), 4, true));
    g.setAttribute('aP0', new THREE.BufferAttribute(P, 4, true));
    g.setAttribute('aP1', new THREE.BufferAttribute(P, 4, true));
    g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(this.k), 4));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
  }
}

/** Right-handed frame with Z along `z` and Y toward `up`. */
function frame(z, up = [0, 1, 0]) {
  const Z = V(z).normalize(); let U = V(up);
  if (Math.abs(U.clone().normalize().dot(Z)) > 0.99) U = new THREE.Vector3(0, 0, Z.y > 0 ? -1 : 1);
  const X = new THREE.Vector3().crossVectors(U, Z).normalize();
  return { X, Y: new THREE.Vector3().crossVectors(Z, X), Z };
}
/** Frame with Y along `axis`. */
function axisFrame(axis, ref = [0, 0, 1], twist = 0) {
  const Y = V(axis).normalize(); let R = V(ref);
  if (Math.abs(R.clone().normalize().dot(Y)) > 0.99) R = new THREE.Vector3(1, 0, 0);
  const X = new THREE.Vector3().crossVectors(Y, R).normalize(), Z = new THREE.Vector3().crossVectors(X, Y);
  if (twist) { X.applyAxisAngle(Y, twist); Z.applyAxisAngle(Y, twist); }
  return { X, Y, Z };
}

// ---------------------------------------------------------------- shading
const HEAD = /* glsl */`
varying vec4 vK;
uniform vec4 uFx;  // charge, sheen sweep, dizzy, brow
uniform vec4 uFx2; // look x, look y, gritted teeth, wink
uniform vec3 uBlink3; // per-unit blinks
float gPx, gGloss = 0., gMetal = 0., gBroad = 0., gKeep = 1.;
vec3 gEmit = vec3(0.);
float gPart(){ return floor(vAux.z*255.+.5); }
float gFill(float d){ return 1.-smoothstep(-gPx, gPx, d); }
float gSmax(float a, float b, float k){ return -cSmin(-a, -b, k); }
float gCap(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-8),0.,1.); return length(pa-ba*h)-mix(ra,rb,h); }
// Tapered stroke along a quadratic curve: widths at a, the middle and c.
float gStroke(vec2 p, vec2 a, vec2 b, vec2 c, vec3 w){
  float d = 1e3; vec2 q0 = a;
  for (int i = 1; i <= 10; i++) {
    float t = float(i)/10., s = 1.-t;
    vec2 q1 = s*s*a + 2.*s*t*b + t*t*c;
    vec2 pa = p-q0, ba = q1-q0; float h = clamp(dot(pa,ba)/max(dot(ba,ba),1e-8),0.,1.);
    float u = (float(i-1)+h)/10.;
    float r = u < .5 ? mix(w.x, w.y, u*2.) : mix(w.y, w.z, u*2.-1.);
    d = min(d, length(pa-ba*h)-r);
    q0 = q1;
  }
  return d;
}
float gBow(vec2 p, float w, float h, float th){
  float x = clamp(p.x/w, -1., 1.); float y = h*(1.-x*x); float sl = -2.*h*x/w;
  return max(abs(p.y-y)/sqrt(1.+sl*sl) - th*(.4+.6*sqrt(max(1.-x*x,0.))), abs(p.x)-w);
}
float gChevron(vec2 p, float r, float th){
  return min(gCap(p, vec2(r*.8,r*.7), vec2(-r*.7,0.), th*.7, th*1.1), gCap(p, vec2(r*.8,-r*.7), vec2(-r*.7,0.), th*.7, th*1.1));
}
// Dizzy spiral for knocked-out eyes.
float gSpiral(vec2 p, float r, float th){
  float l = length(p)/r, a = atan(p.y, p.x+1e-6)/6.28318;
  float s = l*2.6 - a; float d = abs(fract(s)-.5)/2.6*r - th;
  return max(d, (l-1.)*r);
}
// Face coordinates on a sphere, in radians of arc.
vec2 gFace(vec3 d){ float lat = asin(clamp(d.y,-1.,1.)); return vec2(atan(d.x, d.z+1e-6)*mix(1., cos(lat), .55), lat); }
`;

// Stylized gloss and metal, applied to the lit color before the kit's own finishing.
const PRE = /* glsl */`
{
  vec3 gV = normalize(vViewPosition), gN = normal;
  #if NUM_SUN_LIGHTS > 0
  vec3 gL = sunLights[0].direction; vec3 gC = sunLights[0].color*RECIPROCAL_PI;
  #elif NUM_DIR_LIGHTS > 0
  vec3 gL = directionalLights[0].direction; vec3 gC = min(directionalLights[0].color*RECIPROCAL_PI, vec3(1.2));
  #else
  vec3 gL = normalize(vec3(.4,.7,.5)); vec3 gC = vec3(.6);
  #endif
  float keep = (1.-gEye)*(1.-gIn)*gKeep, ao = smoothstep(.1,.95,vAux.x);
  float lum = clamp(dot(outgoingLight, vec3(.333)), .25, 1.2);
  vec3 tint = mix(vec3(1.), gC/max(max(gC.r,gC.g),max(gC.b,.01)), .5);
  // A key that leans toward the real light but stays upper left of the viewer, as in painted art.
  vec3 key = normalize(vec3(clamp(gL.x, -.6, .6)*.25 - .55, .68, .48));
  vec3 H = key;
  float nh = max(dot(gN, H), 0.);
  vec3 add = vec3(0.);
  if (gMetal > 0.) {
    vec3 R = reflect(-gV, gN);
    vec3 wr = inverseTransformDirection(R, viewMatrix);
    float band = smoothstep(-.25, .05, wr.y)*.75 + smoothstep(.35, .6, wr.y)*.35 + (1.-smoothstep(-.75,-.45,wr.y))*.25;
    vec3 m = outgoingLight*mix(.66, 1.12, band);
    m += diffuseColor.rgb*tint*smoothstep(.55,.75,R.y)*.10;
    outgoingLight = mix(outgoingLight, m, gMetal*keep);
  }
  if (gBroad > 0.) {
    float b = smoothstep(.72, .9, nh);
    add += tint*mix(diffuseColor.rgb, vec3(1.), .55)*b*gBroad*.22;
    // bounce crescent low on the far side
    float cr = smoothstep(.86, .95, dot(gN, normalize(vec3(-key.x*1.3, -.75, .25))));
    add += mix(diffuseColor.rgb, vec3(.8,.9,1.), .5)*cr*gBroad*.10;
  }
  if (gGloss > 0.) {
    // oval highlight, stretched across the sphere
    vec3 T = normalize(cross(H, vec3(0.,1.,0.))+1e-4), B = cross(T, H);
    vec2 o = vec2(dot(gN,T)/1.45, dot(gN,B));
    float dd = length(o) + (nh < 0. ? 9. : 0.);
    float w = fwidth(dd)+.004;
    float s1 = 1.-smoothstep(.085-w, .085+w, dd);
    float d2 = length(o-vec2(.19,-.12));
    float s2 = 1.-smoothstep(.028-w, .028+w, d2);
    add += tint*max(s1, s2*.8)*gGloss*.75;
  }
  float lit = .55 + .45*clamp(lum, 0., 1.);
  outgoingLight += add*keep*ao*lit;
  // sweeping sheen for guards
  if (uFx.y > 0.) {
    float sw = dot(gN, normalize(vec3(.7,.7,0.))) - mix(-1.4, 1.4, uFx.y);
    outgoingLight += vec3(.9,.95,1.)*(1.-smoothstep(.05,.22,abs(sw)))*.55*keep;
  }
}
`;

const outlines = new Map();
function outlineMat(def, shiny) {
  const key = def.id + (shiny ? 's' : ''); if (outlines.has(key)) return outlines.get(key);
  const L = (shiny && def.shinyLines) || def.lines;
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide });
  const u = { uL0: { value: new THREE.Color(L[0]) }, uL1: { value: new THREE.Color(L[1] ?? L[0]) } };
  m.customProgramCacheKey = () => 'magneton-outline';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aAux; varying float vPart;')
      .replace('#include <project_vertex>', `vPart = aAux.z*255.;
vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
float wpx = clamp(max(-mvPosition.z, .1)*.0022, .0012, .012)*aAux.w;
mvPosition.xyz += normalize(normalMatrix * objectNormal)*wpx; mvPosition.z -= wpx*1.5;
gl_Position = projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uL0, uL1; varying float vPart;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vPart < 3.5 ? uL0 : uL1;');
  };
  outlines.set(key, m); return m;
}

// ---------------------------------------------------------------- ground contact
const DIRS = [[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
for (let i = 0; i < 64; i++) { const y = 1 - (2 * (i + 0.5)) / 64, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIRS.push([r * Math.cos(a), y, r * Math.sin(a)]); }
function probes(geo, bones) {
  const P = geo.attributes.position.array, SI = geo.attributes.skinIndex.array, D = DIRS.length;
  const best = new Float32Array(bones.length * D).fill(-1e9), who = new Int32Array(bones.length * D).fill(-1);
  for (let i = 0; i < P.length / 3; i++) {
    const b = SI[i * 4], x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    for (let d = 0; d < D; d++) { const s = x * DIRS[d][0] + y * DIRS[d][1] + z * DIRS[d][2], k = b * D + d; if (s > best[k]) { best[k] = s; who[k] = i; } }
  }
  return bones.map((b, bi) => ({ bi, pts: [...new Set(who.subarray(bi * D, bi * D + D))].filter((i) => i >= 0).map((i) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(b.userData.bind)) })).filter((e) => e.pts.length);
}
/** Lowest point in model space of the parts carried by `bones` (all parts by default). */
function lowest(ctx, only) {
  let lo = 1e9;
  for (const { bi, pts } of ctx.mesh.geometry.userData.probes) {
    if (only && !only.includes(ctx.bones[bi])) continue;
    const e = modelMat(ctx.bones[bi]).elements;
    for (const p of pts) { const y = e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]; if (y < lo) lo = y; }
  }
  return lo;
}

// ---------------------------------------------------------------- electric arcs
const ARC_VS = /* glsl */`
attribute vec3 aP; attribute vec3 aT; attribute vec4 aS; // side, along, width, alpha
varying vec3 vS;
void main(){
  float S = length(modelMatrix[0].xyz);
  vec4 mv = modelViewMatrix*vec4(aP,1.);
  vec3 t = mat3(modelViewMatrix)*aT;
  vec2 n = normalize(vec2(-t.y, t.x)+vec2(1e-5,0.));
  mv.xy += n*aS.x*aS.z*S;
  mv.z += .03*S;
  vS = vec3(aS.x, aS.y, aS.w);
  gl_Position = projectionMatrix*mv;
}`;
const ARC_FS = /* glsl */`
uniform vec3 uC0, uC1; uniform float uFade;
varying vec3 vS;
void main(){
  float d = abs(vS.x);
  float core = 1.-smoothstep(.18,.34,d), halo = 1.-smoothstep(.45,.62,d), soft = (1.-smoothstep(.3,1.,d))*.35;
  float a = max(halo, soft)*vS.z*uFade;
  vec3 c = mix(uC0, uC1, core);
  gl_FragColor = vec4(c*a, a*.8);
}`;

/**
 * Crackling arcs in one draw call, in model space under `parent`.
 * Each arc: { gate, jag, w, at(A, B, out, rnd) }. `at` fills both endpoints and may set out.bow
 * (offset of the middle) and out.taper. `gate` is the charge at which the arc appears.
 */
function makeArcs(parent, arcs, { width = 0.03, jag = 0.18, seg = 7, c0 = [1.7, 1.05, 0.05], c1 = [3.2, 3.0, 1.8], seed = 7 }) {
  const list = QUALITY.low ? arcs.filter((_, i) => i % 2 === 0) : arcs;
  const per = (seg + 1) * 2, n = list.length * per;
  const P = new Float32Array(n * 3), T = new Float32Array(n * 3), S = new Float32Array(n * 4), idx = [];
  for (let a = 0; a < list.length; a++) for (let i = 0; i < seg; i++) { const k = a * per + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const aP = new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage), aT = new THREE.BufferAttribute(T, 3).setUsage(THREE.DynamicDrawUsage), aS = new THREE.BufferAttribute(S, 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aP', aP); g.setAttribute('aT', aT); g.setAttribute('aS', aS);
  g.setIndex(idx); g.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3()); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.01);
  const u = { uC0: { value: new THREE.Color().setRGB(...c0) }, uC1: { value: new THREE.Color().setRGB(...c1) }, uFade: { value: 1 } };
  const mat = shader({ uniforms: u, vertexShader: ARC_VS, fragmentShader: ARC_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 8; mesh.visible = false;
  parent.add(mesh);
  const R = rng(seed);
  const st = list.map((arc, i) => ({ arc, gate: arc.gate ?? (i / list.length) * 0.8, t: R() * 0.08, on: true, r: [R(), R(), R(), R()], j: Array.from({ length: seg + 1 }, () => [0, 0]), life: 0 }));
  const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), out = { bow: new THREE.Vector3(), w: 1, taper: 0 };
  const pts = Array.from({ length: seg + 1 }, () => new THREE.Vector3());
  return {
    mesh,
    update(dt, amt) {
      mesh.visible = amt > 0.03;
      if (!mesh.visible) return;
      st.forEach((s, a) => {
        s.t -= dt; s.life += dt;
        if (s.t <= 0) {
          s.t = 0.045 + R() * 0.06; s.life = 0; s.on = R() < 0.55 + amt * 0.4;
          for (let i = 0; i < 4; i++) s.r[i] = R();
          for (let i = 0; i <= seg; i++) { const sg = i % 2 ? 1 : -1; s.j[i][0] = sg * (0.3 + R() * 0.7); s.j[i][1] = (R() - 0.5) * 1.4; }
        }
        out.bow.set(0, 0, 0); out.w = 1; out.taper = 0;
        const vis = s.on && amt > s.gate;
        const base = a * per;
        if (!vis) { for (let i = 0; i < per; i++) S[(base + i) * 4 + 2] = S[(base + i) * 4 + 3] = 0; return; }
        s.arc.at(A, B, out, s.r);
        D.subVectors(B, A); const L = D.length() || 1e-3; D.divideScalar(L);
        X.set(0.3, 1, 0.2).cross(D); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize(); Y.crossVectors(D, X);
        const J = L * (s.arc.jag ?? jag);
        for (let i = 0; i <= seg; i++) {
          const t = i / seg, env = out.taper ? t : Math.sin(Math.PI * t);
          pts[i].lerpVectors(A, B, t).addScaledVector(out.bow, Math.sin(Math.PI * t)).addScaledVector(X, s.j[i][0] * J * env).addScaledVector(Y, s.j[i][1] * J * env);
        }
        const al = clamp((amt - s.gate) * 6, 0, 1) * (1 - s.life * 3);
        for (let i = 0; i <= seg; i++) {
          const t = i / seg; D.subVectors(pts[Math.min(seg, i + 1)], pts[Math.max(0, i - 1)]);
          const w = width * out.w * (s.arc.w || 1) * (out.taper ? 1 - t * 0.85 : 0.45 + 0.55 * Math.sin(Math.PI * t)) * (0.7 + 0.4 * Math.min(amt, 1.2));
          for (let k = 0; k < 2; k++) {
            const v = base + i * 2 + k;
            pts[i].toArray(P, v * 3); D.toArray(T, v * 3);
            S[v * 4] = k ? 1 : -1; S[v * 4 + 1] = t; S[v * 4 + 2] = w; S[v * 4 + 3] = al;
          }
        }
      });
      aP.needsUpdate = aT.needsUpdate = aS.needsUpdate = true;
    },
    flash(col, v) { u.uFade.value = v > 1 ? 0 : 1; },
    dispose() { g.dispose(); mat.dispose(); },
  };
}

/** Arcs crawling over and leaping off a sphere carried by `bone`. */
function shellArcs(bone, r, n = 10) {
  const arcs = [], C = new THREE.Vector3(), d = new THREE.Vector3(), e = new THREE.Vector3(), m = new THREE.Vector3();
  const pick = (q, i, out) => { const a = 0.9 + q[i] * (TAU - 1.8), y = q[(i + 1) % 4] * 1.4 - 0.5, s = Math.sqrt(1 - y * y); return out.set(Math.sin(a) * s, y, Math.cos(a) * s); };
  for (let i = 0; i < n; i++) {
    if (i % 2) arcs.push({ gate: (i / n) * 0.75, at(A, B, o, q) { // leap outward
      C.setFromMatrixPosition(modelMat(bone)); pick(q, 0, d);
      A.copy(C).addScaledVector(d, r * 0.98); B.copy(C).addScaledVector(d, r * (1.45 + q[2] * 0.4)); o.taper = 1; o.w = 1.1;
    } });
    else arcs.push({ gate: (i / n) * 0.75, jag: 0.12, at(A, B, o, q) { // crawl over the shell
      C.setFromMatrixPosition(modelMat(bone)); pick(q, 0, d);
      e.set(q[2] - 0.5, q[3] - 0.5, 0.3).cross(d).normalize();
      A.copy(C).addScaledVector(d, r * 1.02);
      m.copy(d).addScaledVector(e, 0.5).normalize();
      B.copy(C).addScaledVector(d.addScaledVector(e, 1.1).normalize(), r * 1.02);
      o.bow.copy(C).addScaledVector(m, r * 1.1).sub(d.lerpVectors(A, B, 0.5));
    } });
  }
  return arcs;
}

// ---------------------------------------------------------------- wrapper
/**
 * def: kit fields plus
 *  pal: { name: hex | {c,c2} } (first entry is the base; uPal[i] in order), shiny: same keys
 *  lines, shinyLines: outline colors for the body and for hardware
 *  bones(S), mesh(G), rig(ctx) -> { pose(ctx), fx }
 */
export function machine(def) {
  let S0 = null;
  const names = Object.keys(def.pal), colors = {};
  names.slice(1).forEach((k) => (colors[k] = def.pal[k]));
  const shiny = {}; for (const k in def.shiny || {}) shiny[k === names[0] ? 'base' : k] = def.shiny[k];
  const hover = def.hover || 0;
  const d = {
    ...def, base: def.pal[names[0]], colors, shiny, res: 0.05, tris: 100, faceGroups: [],
    shade: { rim: 0.4, soft: 0.18, ramp: -0.08, spec: 0, shade: 0xf4f4ff, amb: 1.3, ...(def.shade || {}) },
    glslHead: HEAD,
    glsl: `gPx = clamp(length(fwidth(vK.xyz))*.6, 1e-4, .05); gSpec = 0.; gGlow = 0.;\n${def.glsl}`,
    build(S) {
      S0 = S; def.bones(S);
      // Placeholder spanning the body; the real surfaces are installed in attach().
      S.ball([0, def.center, 0], [def.radius * 0.8, Math.min(def.center, def.height - def.center), def.radius * 0.5], { bone: S.bones[1].name });
    },
    attach(ctx) {
      const g = ctx.mesh.geometry;
      if (!g.userData.ready) {
        const G = new Geo(S0); def.mesh(G); G.install(g);
        g.userData.probes = probes(g, ctx.bones); g.userData.ready = true;
        // report the hovering extents to anything that measures the bind geometry
        g.boundingBox.min.y += hover; g.boundingBox.max.y += hover; g.boundingSphere.center.y += hover;
      }
      ctx.pivot.userData.isPivot = true;
      for (const c of ctx.pivot.children) if (c.isSkinnedMesh) {
        c.boundingBox = g.boundingBox.clone(); c.boundingSphere = g.boundingSphere.clone(); c.boundingSphere.radius *= 1.7;
        if (c !== ctx.mesh && def.lines) c.material = outlineMat(def, ctx.shiny);
      }
      const u = ctx.u, mat = ctx.mesh.material, prev = mat.onBeforeCompile;
      u.uFx = { value: new THREE.Vector4() }; u.uFx2 = { value: new THREE.Vector4() }; u.uBlink3 = { value: new THREE.Vector3() };
      if (ctx.shiny && def.shinyAO) u.uAO.value.set(def.shinyAO);
      mat.customProgramCacheKey = () => 'hd|magneton-' + def.id;
      mat.onBeforeCompile = (s, r) => {
        prev.call(mat, s, r);
        s.vertexShader = s.vertexShader.replace('attribute vec4 aAux;', 'attribute vec4 aAux; attribute vec4 aK; varying vec4 vK;')
          .replace('vAux=aAux;', 'vAux=aAux; vK=aK;');
        s.fragmentShader = s.fragmentShader
          .replace('vec3 Vd = normalize(vViewPosition);', `}\n${PRE}\n{\nvec3 Vd = normalize(vViewPosition);`)
          .replace('outgoingLight = base + totalEmissiveRadiance', 'outgoingLight = base + gEmit + totalEmissiveRadiance');
      };
      const rig = (ctx.rig = def.rig(ctx));
      return {
        update(dt, c) {
          const e = c.u.uEye.value; if (e.x > c.o.blink + 1e-3) e.x = Math.min(1, e.x * 1.8);
        },
        flash: (col, v) => rig.fx?.flash(col, v),
        dispose: () => rig.fx?.dispose(),
      };
    },
    anim: { plan: 'serpent', fall: 'none', squash: 0, energy: 0, ...def.anim, pose: (ctx) => ctx.rig.pose(ctx) },
  };
  return creature(d);
}

/** Reset the kit's pivot; rigs move the core bone instead. */
function clearPivot(ctx) { ctx.pivot.position.set(0, 0, 0); ctx.pivot.rotation.set(0, 0, 0); ctx.pivot.scale.set(1, 1, 1); }

// ---------------------------------------------------------------- ball creatures
export const BALL = channels({ puffK: 'aux', zap: 'aux2', whirl: 'flap', twirl: 'fold', sheen: 'beat', dizzy: 'bz', brow: 'by', look: 'tCurl', lookY: 'tLift', shut: 'jaw', rattle: 'wag', wink: 'ear' });

/** Latitudes for a ball with a fine groove at the equator. */
export function ballLats(n = 40) {
  const L = [];
  for (let j = 0; j <= n; j++) { const a = -Math.PI / 2 + (j / n) * Math.PI; if (Math.abs(a) > 0.05) L.push(a); }
  L.push(-0.04, -0.022, -0.012, 0, 0.012, 0.022, 0.04);
  return L.sort((a, b) => a - b);
}
export const groove = (d) => -0.012 * (1 - smooth(0.006, 0.026, Math.abs(Math.asin(d.y))));

/** Shared shell shading for the ball creatures. uPal[0] colored half, uPal[1] pale half, uPal[2] ink. */
export const ballShell = (top) => /* glsl */`
  vec3 d = normalize(vK.xyz);
  vec2 fc = gFace(d);
  float up = gFill(-d.y);
  float pale = ${top ? '1.-up' : 'up'};
  vec3 hue = mix(uPal2[0], uPal[0], smoothstep(-.9,.7,d.y));
  vec3 wht = mix(uPal2[1], uPal[1], smoothstep(-.9,.6,d.y));
  col = mix(hue, wht, pale);
  gGloss = mix(1., .7, pale); gBroad = mix(1., .8, pale);
  // seam
  float sm = abs(d.y);
  col *= 1. - .16*(1.-smoothstep(.008,.04,sm));
  float seam = gFill(sm-.009);
  col = mix(col, uPal[2], seam*.9);
  gKeep = 1.-seam;
  // charge crackles out of the seam
  float zap = uFx.x;
  float fl = .75+.25*sin(uFace.w*53.+d.x*9.);
  gEmit += uGlowC*zap*fl*(exp(-sm*70.)*1.1 + exp(-sm*12.)*.08);
  vec3 ink = uPal[2];
  float side_ = d.x < 0. ? -1. : 1.;
  vec2 m = vec2(abs(fc.x), fc.y);
  float blink = uEye.x, angry = uEye.y, happy = smoothstep(.35,.6,uEye.z), hurt = smoothstep(.35,.6,uEye.w), dizzy = smoothstep(.35,.6,uFx.z);
  float shut = max(max(happy, hurt), dizzy);
`;

/**
 * Rig for a single ball. cfg: { r, lift, squash }
 * The ball rests on the floor, bobs a little above it, and rolls when it travels.
 */
export function ballRig(ctx, cfg) {
  const { B, o, u } = ctx, core = B.core, g = (n) => BALL.get(o, n), R = cfg.r;
  const fx = makeArcs(ctx.pivot.parent, shellArcs(core, R, 12), { width: R * 0.065 });
  const st = { act: 0, zap: 0, sheen: 0, roll: new Spinner(), twirl: new Spinner(), jelly: new Spring(200, 10, 0.2), prev: new THREE.Vector3(), init: false, last: new THREE.Vector3(), hasLast: false, speed: 0, twitch: new Twitch([2.5, 6], 0.3) };
  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), XA = new THREE.Vector3(1, 0, 0), YA = new THREE.Vector3(0, 1, 0), wp = new THREE.Vector3();
  const lift = cfg.lift ?? 0.08;
  return {
    fx,
    pose(c) {
      clearPivot(c);
      const { t, dt } = c;
      st.act = damp(st.act, c.clip && c.clip !== 'fidget' ? 1 : 0, 14, dt);
      const dn = clamp(o.down, 0, 1), live = 1 - dn, mv = c.mv * (1 - st.act) * live, idle = (1 - mv) * live * (1 - st.act), bat = c.bat * idle;

      // rolling follows real travel, with a fallback when moved in place
      const obj = c.c?.obj; let sp = 0;
      if (obj && dt > 0) {
        obj.getWorldPosition(wp);
        if (st.hasLast) { const s = obj.getWorldScale(_a).y || 1; sp = Math.hypot(wp.x - st.last.x, wp.z - st.last.z) / dt / s; if (sp > 30) sp = 0; }
        st.last.copy(wp); st.hasLast = true;
        st.speed = damp(st.speed, sp, 12, dt);
      }
      const rollV = mv > 0.25 ? clamp(Math.max(st.speed / R, 5 * mv), 0, 16) : 0;
      const rollA = st.roll.step(g('whirl') * 14 * live + rollV, dt);
      const twirlA = st.twirl.step(g('twirl') * 14, dt);

      const bob = Math.sin(t * 2.6) * 0.025 + Math.abs(Math.sin(t * 5.5)) * 0.05 * bat;
      const sh = o.shake * 0.012, rat = g('rattle');
      const tw = st.twitch.step(dt) * idle;
      const x = o.x + o.hx + Math.sin(t * 71) * sh + Math.sin(t * 60) * 0.008 * (rat + tw * 0.6);
      const z = o.z + o.hz;
      const air = Math.max(0, o.y + o.hy) + (lift + bob) * idle;

      const pitch = o.tilt + o.lean * 0.8 + o.hp * 0.6 + Math.sin(t * 1.7) * 0.03 * idle + 0.08 * bat;
      const yaw = o.spin + clamp(o.twist + o.hyaw * 0.8, -1.4, 1.4) + Math.sin(t * 0.8) * 0.08 * idle * (1 - c.bat);
      const roll = o.roll + o.side + o.hr * 0.8 + Math.sin(t * 1.3) * 0.035 * idle + Math.sin(t * 5.5) * 0.05 * bat + Math.sin(t * 55) * 0.05 * (rat + tw * 0.5);

      if (!st.init) { st.prev.set(x, air, z); st.init = true; }
      if (dt > 0) { st.jelly.v += clamp((air - st.prev.y) / dt, -4, 4) * dt * 2.5; st.prev.set(x, air, z); }
      const sq = clamp(o.sq + st.jelly.step(0, dt) + Math.sin(t * 2.6 + 1) * 0.012 * idle, -0.3, 0.35) * (cfg.squash ?? 0.6);
      const inf = 1 + clamp(g('puffK'), -0.6, 1.6) * 0.1;
      const sy = (1 - sq) * inf, sx = (1 + sq * 0.55) * inf;
      // squash in world axes through the pivot so a rolled ball still flattens onto the floor
      c.pivot.scale.set(sx, sy, sx);
      core.position.set(x / sx, (R * sy + air + Math.sin(t * 83) * sh * 0.4) / sy, z / sx);
      core.quaternion.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ'));
      core.quaternion.premultiply(q1.setFromAxisAngle(YA, twirlA));
      core.quaternion.premultiply(q2.setFromAxisAngle(XA, rollA));

      const target = Math.max(0, g('zap') + tw * 0.25 * (c.bat > 0.5 ? 1.6 : 1)) * live;
      st.zap = damp(st.zap, target, target > st.zap ? 16 : 8, dt);
      const sheen = g('sheen');
      if (sheen > 0.3 && st.sheen <= 0) st.sheen = 0.001;
      if (st.sheen > 0) { st.sheen += dt * 2.2; if (st.sheen >= 1) st.sheen = sheen > 0.3 ? -1 : 0; }
      else if (st.sheen < 0 && sheen <= 0.3) st.sheen = 0;
      u.uFx.value.set(st.zap, Math.max(st.sheen, 0), clamp(g('dizzy'), 0, 1), g('brow'));
      u.uFx2.value.set(g('look'), g('lookY'), clamp(g('shut'), 0, 1), clamp(g('wink'), 0, 1));
      fx.update(dt, st.zap);
    },
  };
}

// ---------------------------------------------------------------- magnet creatures
export const MAG = channels({ zap: 'aux2', spread: 'aux', screw: 'flap', twirl: 'fold', sheen: 'beat', dizzy: 'bz', look: 'tCurl', lookY: 'tLift', rattle: 'wag', twistM: 'ear', whirl: 'jaw', orbit: 'fx' });

const MAGNET = { w: 0.215, h: 0.22, b: 0.41, L: 0.88, tip: 0.42 };

/** Horseshoe magnet. F.X runs out along the legs, F.Y crosses them, F.Z is the thickness. */
function magnetMesh(G, C, F, s, o) {
  const { w, h, b, L } = MAGNET, bev = 0.055, nb = o.nb || 3, na = o.na || 12;
  // section: [across, depth, nx, ny]
  const sec = [];
  for (let c = 0; c < 4; c++) {
    const cx = (c === 0 || c === 3 ? 1 : -1) * (w - bev), cy = (c < 2 ? 1 : -1) * (h - bev);
    for (let i = 0; i <= nb; i++) { const a = (c + i / nb) * (Math.PI / 2); sec.push([cx, cy, Math.cos(a), Math.sin(a)]); }
  }
  // stations: [x, y, tx, ty, inset, push, tilt]
  const st = [];
  const cap = (y) => [1, 0.7, 0.35, 0].map((k, i) => ({ x: L, y, ox: 0, oy: Math.sign(y), k, mid: i === 0 }));
  const leg = (x, y) => ({ x, y, ox: 0, oy: Math.sign(y), k: 0 });
  st.push(...cap(b), leg(L - 0.3, b), leg(L - 0.6, b));
  for (let i = 0; i <= na; i++) { const a = Math.PI / 2 + (i / na) * Math.PI; st.push({ x: Math.cos(a) * b, y: Math.sin(a) * b, ox: Math.cos(a), oy: Math.sin(a), k: 0, arc: Math.sin((i / na) * Math.PI) }); }
  st.push(leg(L - 0.6, -b), leg(L - 0.3, -b), ...cap(-b).reverse());
  const W = (x, y, z) => new THREE.Vector3().addScaledVector(F.X, x).addScaledVector(F.Y, y).addScaledVector(F.Z, z);
  G.grid(sec.length, st.length - 1, (i, j) => {
    const S = st[j], [cx, cy, nx, ny] = sec[i % sec.length];
    const ang = S.k * Math.PI / 2, rr = bev * Math.cos(ang);
    let u = cx + nx * rr, v = cy + ny * rr, nu = nx * Math.cos(ang), nv = ny * Math.cos(ang);
    const along = S.mid ? 0 : -bev * (1 - Math.sin(ang)), push = Math.sin(ang);
    if (S.mid) { u = v = nu = nv = 0; }
    const x = S.x + S.ox * u + along, y = S.y + S.oy * u, z = v;
    const ao = nx > -0.5 ? 1 : S.arc !== undefined ? 1 - 0.35 * S.arc : lerp(0.8, 1, clamp(S.x / L, 0, 1));
    return { p: W(x, y, z).multiplyScalar(s).add(C), n: W(S.ox * nu + push, S.oy * nu, nv).normalize(), bone: o.bone, part: 4, ao, line: 0.9, k: [x, y, z, o.flip ? -1 : 1] };
  });
}

/** Phillips screw standing on `base` along F.Y. hr: head radius. len: exposed shaft. */
function screwMesh(G, base, F, hr, len, o) {
  const big = o.big, sr = hr * (big ? 0.38 : 0.5), hh = hr * (big ? 0.42 : 0.62), nu = o.nu || 24;
  const pitch = hr * 0.34, prof = [];
  const start = -hr * 0.6, per = o.per || 4;
  const nT = Math.max(2, Math.round(((len - start) / pitch) * per));
  for (let i = 0; i <= nT; i++) prof.push([sr, lerp(start, len, i / nT), i === 0 ? 0.6 : 0.95]);
  const nShaft = prof.length;
  const thread = (r, y, a, j) => {
    if (j >= nShaft) return [r, y];
    const ph = (y / pitch - a / TAU) % 1, tri = 1 - Math.abs(((ph + 1) % 1) * 2 - 1);
    const fade = smooth(len, len - pitch * 0.6, y);
    return [r * (0.95 + 0.3 * tri * fade), y];
  };
  // underside, rim and dome
  prof.push([sr * 1.05, len, 0.55], [hr * 0.7, len + hh * 0.02, 0.7], [hr * 0.95, len + hh * 0.08, 0.85], [hr, len + hh * 0.22, 1], [hr * 0.985, len + hh * 0.36, 1]);
  const nd = o.nd || 5;
  for (let i = 1; i <= nd; i++) { const a = (i / nd) * (Math.PI / 2); prof.push([i === nd ? 0 : hr * 0.97 * Math.cos(a), len + hh * (0.4 + 0.6 * Math.sin(a)), 1]); }
  // local coords in head radii, with the dome base at y = 0
  const n0 = G.n;
  G.lathe(base, F, prof, { nu, bone: o.bone, part: 5, line: big ? 0.8 : 0.7, warp: thread, tag: big ? 1 : 0 });
  for (let i = n0; i < G.n; i++) { G.k[i * 4] /= hr; G.k[i * 4 + 1] = (G.k[i * 4 + 1] - len) / hr; G.k[i * 4 + 2] /= hr; }
}

/**
 * Lay out a magnet creature. Each unit: { c, r, face, up, eye, screw (dir), studs: [dir], mags: [{ at, dir, n, flip, amp, down }] }.
 * Directions are in model space. Magnet `at` is the bend centre relative to the unit centre, in unit radii.
 */
export function magnetLayout(units) {
  return units.map((U, i) => {
    const c = V(U.c), r = U.r, F = frame(U.face || [0, 0, 1], U.up || [0, 1, 0]);
    const sd = V(U.screw || F.Y).normalize();
    const screw = { bone: `screw${i}`, d: sd, base: c.clone().addScaledVector(sd, r * 0.96), F: axisFrame(sd, F.Z, 0.6) };
    const studs = (U.studs || []).map((d, k) => { const D = V(d).normalize(); return { d: D, base: c.clone().addScaledVector(D, r * 0.97), F: axisFrame(D, F.Y, 0.3 + k * 0.5 + i) }; });
    const mags = U.mags.map((M, k) => {
      const X = V(M.dir).normalize(), Z = V(M.n || [0, 0, 1]); Z.addScaledVector(X, -Z.dot(X)).normalize();
      const Y = new THREE.Vector3().crossVectors(Z, X), s = r, at = c.clone().addScaledVector(V(M.at), r);
      const tip = (sg) => at.clone().addScaledVector(X, MAGNET.L * s).addScaledVector(Y, sg * MAGNET.b * s);
      return { ...M, bone: `mag${i}_${k}`, c: at, F: { X, Y, Z }, s, tips: [tip(1), tip(-1)], sg: M.sg ?? (at.x >= c.x - 1e-3 ? 1 : -1) };
    });
    return { ...U, i, c, r, F, bone: `unit${i}`, screw, studs, mags, eye: U.eye || 0.5 };
  });
}

export function magnetBones(S, L, center) {
  S.bone('core', 'root', center);
  for (const U of L) {
    S.bone(U.bone, 'core', U.c.toArray());
    S.bone(U.screw.bone, U.bone, U.screw.base.toArray());
    for (const M of U.mags) S.bone(M.bone, U.bone, M.c.toArray());
  }
}

export function magnetMeshAll(G, L, q = 1) {
  for (const U of L) {
    const others = L.filter((o) => o !== U), roots = [U.screw.d, ...U.studs.map((s) => s.d)];
    const ea = U.eye;
    G.sphere(U.c, U.r, {
      bone: U.bone, part: U.i, nu: Math.round(64 * q), nv: Math.round(36 * q), F: U.F,
      bump: (d) => { const a = Math.acos(clamp(d.z, -1, 1)); return 0.035 * (1 - smooth(ea * 0.55, ea * 1.02, a)) * (1 - 0.3 * (a / ea) ** 2) - 0.008 * Math.exp(-(((a - ea * 1.06) / 0.04) ** 2)); },
      ao: (d, w) => {
        let ao = 1;
        for (const r of roots) ao = Math.min(ao, lerp(0.55, 1, smooth(0.1, 0.4, Math.acos(clamp(w.dot(r), -1, 1)))));
        for (const o of others) { const p = w.clone().multiplyScalar(U.r).add(U.c); ao = Math.min(ao, lerp(0.45, 1, smooth(0, U.r * 0.6, p.distanceTo(o.c) - o.r))); }
        return ao;
      },
    });
    screwMesh(G, U.screw.base, U.screw.F, U.r * 0.5, U.r * 0.44, { big: true, bone: U.screw.bone, nu: Math.round(28 * q), per: q < 1 ? 3 : 4 });
    for (const s of U.studs) screwMesh(G, s.base, s.F, U.r * 0.25, U.r * 0.1, { bone: U.bone, nu: Math.round(20 * q), per: 2, nd: 4 });
    for (const M of U.mags) magnetMesh(G, M.c, M.F, M.s, { bone: M.bone, flip: M.flip, nb: q < 1 ? 2 : 3, na: q < 1 ? 10 : 14 });
  }
}

/** uPal: 0 body, 1 magnet, 2 red tip, 3 blue tip, 4 screw, 5 recess, 6 eye rim. */
export function magnetGLSL(L) {
  const { L: len, tip } = MAGNET;
  const frames = L.map((U) => `if (part < ${f(U.i + 0.5)}) { ea = ${f(U.eye)}; bl = max(bl, uBlink3[${U.i}]); }`).join(' else ');
  return /* glsl */`
  float part = gPart(), zap = uFx.x;
  float fl = .8+.2*sin(uFace.w*47.+vK.x*7.);
  if (part < 3.5) {
    vec3 d = normalize(vK.xyz);
    float ea = .5, bl = uEye.x;
    ${frames}
    col = mix(uPal2[0], uPal[0], smoothstep(-.8,.8,d.y));
    gMetal = 1.; gGloss = 1.; gBroad = 1.1;
    float a = acos(clamp(d.z,-1.,1.));
    if (a < ea*1.5) {
      vec2 e = d.xy/max(length(d.xy),1e-5)*a/ea; // unit disc
      float px = gPx; gPx = max(gPx/ea, .004);
      float r = length(e);
      float angry = uEye.y, happy = smoothstep(.35,.6,uEye.z), hurt = smoothstep(.35,.6,uEye.w), dizzy = smoothstep(.35,.6,uFx.z);
      float shut = max(max(happy,hurt),dizzy);
      vec3 ink = vec3(.03,.035,.05);
      // socket
      col *= 1.-.25*(1.-smoothstep(1.,1.25,r));
      float rim = gFill(r-1.07);
      col = mix(col, uPal[6], rim);
      float disc = gFill(r-.97);
      gKeep = 1.-rim;
      // lids
      float bow = max(1.-e.x*e.x, 0.);
      float closeY = -.25 - .12*bow;
      float vee = .2 + .75*abs(e.x);
      float top = mix(mix(1.5, vee, angry), closeY, bl);
      float bot = mix(-1.3, closeY, bl) + angry*.45*(1.-bl)*(.6+.4*bow);
      float ap = max(max(e.y-top, bot-e.y), r-.97);
      float vis = (1.-shut)*(1.-smoothstep(.85,1.,bl));
      float open = gFill(ap)*vis;
      vec3 lidC = mix(mix(uPal2[0], uPal[0], .5)*.85, vec3(.93,.94,.97), shut);
      col = mix(col, lidC, disc);
      vec3 ec = mix(vec3(1.), vec3(.66,.70,.84), max(smoothstep(.55,1.,r)*.55, smoothstep(-.35,0.,e.y-top)*.6));
      ec = mix(ec, vec3(.7,.74,.88), smoothstep(.2,.95,e.y)*.4);
      vec2 look = clamp(vec2(uEye2.x, uEye2.y)*.8 + uFx2.xy, -1.2, 1.2)*.32;
      look.y -= angry*.15;
      float pr = .16*(1.-uEye2.z*.35)*(1.-angry*.1);
      vec2 pp = e-look;
      ec = mix(ec, ink, gFill(length(pp)-pr));
      float gl = gFill(length(pp-vec2(-.05,.055))-.04);
      ec = mix(ec, vec3(1.), gl*.9);
      col = mix(col, ink, gFill(max(ap-.07, r-.97))*vis*.9);
      col = mix(col, ec, open); gEye = open; gGlint = gl*open;
      gEmit += uGlowC*zap*open*.25;
      float ln = gFill(max(abs(e.y-closeY)-.07*(.4+.6*bow), abs(e.x)-.8))*smoothstep(.8,.95,bl)*(1.-shut);
      ln = max(ln, gFill(gBow(e+vec2(0.,.25), .62, .5, .1))*happy);
      ln = max(ln, gFill(gChevron(e, .6, .1))*hurt);
      ln = max(ln, gFill(gSpiral(cRot(uFace.w*3.)*e, .72, .06))*dizzy);
      col = mix(col, ink, ln);
      gPx = px;
    }
  } else if (part < 4.5) {
    gPx = max(gPx, .002);
    float x = vK.x - ${f(len - tip)};
    float t = gFill(-x);
    vec3 tc = vK.y*vK.w > 0. ? uPal[2] : uPal[3];
    col = mix(uPal[1], tc, t);
    col *= 1.-.3*(1.-smoothstep(0.,.025,abs(x)));
    gMetal = mix(.9, .25, t); gGloss = .6; gBroad = .5;
    gEmit += mix(tc, uGlowC, .3)*t*zap*fl*(.2+.5*smoothstep(0.,${f(tip)},x));
  } else {
    gPx = max(gPx, .004);
    vec2 s = vK.xz; float r = length(s);
    col = uPal[4]; gMetal = 1.; gGloss = .7; gBroad = .4;
    if (vK.y < .01) col *= .85;
    else {
      float big = vK.w;
      vec2 q2 = abs(s); if (q2.y > q2.x) q2 = q2.yx;
      float arm = mix(.62, .78, big), wd = mix(.17, .15, big);
      float cr = max(q2.x-arm, q2.y-wd*(1.-.35*smoothstep(.2,arm,q2.x)));
      cr = cSmin(cr, r-wd*1.3, .08);
      float on = smoothstep(.12, .2, vK.y);
      float k = gFill(cr)*on;
      col *= 1.-.25*(1.-smoothstep(0.,.08,cr))*on;
      col = mix(col, uPal[5]*(.8+.5*smoothstep(-.02,-.12,cr)), k);
      gKeep = 1.-k*.8;
    }
  }`;
}

/**
 * Rig for magnet creatures. cfg: { hover, restY, links: [[magA, magB]], linkUp }
 * M.amp scales a magnet's motion; `down` on units and magnets is where they land when knocked out.
 */
export function magnetRig(ctx, L, cfg) {
  const { B, o, u } = ctx, core = B.core, g = (n) => MAG.get(o, n), R = L[0].r;
  const units = L.map((U) => ({
    U, b: B[U.bone], sb: B[U.screw.bone], spin: new Spinner(Math.PI / 2), ph: U.i * 2.1,
    blink: new Twitch([2, 5], 0.16), lag: new Spring(90 + U.i * 25, 8, 0.5),
    mags: U.mags.map((M, k) => ({ M, b: B[M.bone], side: M.sg > 0 ? 'L' : 'R', ph: U.i * 1.7 + k * 2.6, tw: new Spinner(Math.PI), lag: new Spring(110 + k * 30 + U.i * 10, 8, 0.6), out: M.c.clone().sub(U.c).normalize() })),
  }));
  const arcs = [];
  const all = units.flatMap((un) => un.mags);
  all.forEach((m, i) => {
    const [t0, t1] = m.M.tips;
    arcs.push({ gate: 0.05 + (i % 3) * 0.08, at(A, Bp, out) { carried(m.b, t0, A); carried(m.b, t1, Bp); out.bow.copy(m.M.F.X).applyQuaternion(m.wq).multiplyScalar(m.M.s * 0.35); } });
    for (const t of [t0, t1]) arcs.push({ gate: 0.35 + ((i * 0.37) % 0.4), at(A, Bp, out, q) {
      carried(m.b, t, A); _c.copy(m.M.F.X).applyQuaternion(m.wq); _c.x += (q[0] - 0.5) * 1.2; _c.y += (q[1] - 0.5) * 1.2; _c.z += (q[2] - 0.5) * 1.2;
      Bp.copy(A).addScaledVector(_c.normalize(), m.M.s * (0.7 + q[3] * 0.6)); out.taper = 1;
    } });
  });
  for (const [a, b] of cfg.links || []) {
    const m0 = all[a], m1 = all[b];
    arcs.push({ gate: 0.5, jag: 0.1, at(A, Bp, out, q) { carried(m0.b, m0.M.tips[q[0] < 0.5 ? 0 : 1], A); carried(m1.b, m1.M.tips[q[1] < 0.5 ? 0 : 1], Bp); out.bow.set(0, R * (cfg.linkUp ?? 1.6), -R * 0.3); } });
  }
  for (const un of units) arcs.push(...shellArcs(un.b, R, L.length > 1 ? 3 : 6).map((a) => ({ ...a, gate: 0.55 + a.gate * 0.5 })));
  for (const m of all) { m.wq = new THREE.Quaternion(); m.only = [m.b]; }
  const bodies = units.flatMap((un) => [un.b, un.sb]);
  const fx = makeArcs(ctx.pivot.parent, arcs, { width: R * 0.11 });

  const st = { act: 0, zap: 0, sheen: 0, twirl: new Spinner(), whirl: new Spinner(), prev: new THREE.Vector3(), vel: new THREE.Vector3(), init: false, twitch: new Twitch([2, 5], 0.35), lift: 0, orbit: 0 };
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), ZA = new THREE.Vector3(0, 0, 1), YA = new THREE.Vector3(0, 1, 0);
  const off = new THREE.Vector3(), tgt = new THREE.Vector3(), inv = new THREE.Matrix4(), sc = new THREE.Vector3();
  const C0 = core.userData.rest.clone();

  return {
    fx,
    pose(c) {
      clearPivot(c);
      const { t, dt, gait } = c;
      st.act = damp(st.act, c.clip && c.clip !== 'fidget' ? 1 : 0, 14, dt);
      const dn = clamp(o.down, 0, 1), live = 1 - dn, mv = c.mv * (1 - st.act) * live, idle = (1 - mv) * live * (1 - st.act), bat = c.bat * idle;
      const fall = smooth(0, 1, dn), loose = fall;
      const sh = o.shake * 0.008, rat = g('rattle'), tw = st.twitch.step(dt) * idle;
      const bob = (Math.sin(t * 2.3) * 0.035 + Math.sin(t * 5) * 0.015 * bat) * live;
      const y = C0.y + lerp(cfg.hover + bob + o.y + o.hy, cfg.restY - C0.y + Math.max(0, o.y), fall);
      core.position.set(C0.x + o.x + o.hx + Math.sin(t * 71) * sh + Math.sin(t * 63) * 0.006 * rat, y + Math.sin(t * 83) * sh * 0.5, C0.z + o.z + o.hz);

      const pitch = o.tilt + (o.lean * 0.7 + o.hp * 0.5) * live + 0.22 * mv + Math.sin(t * 1.5) * 0.03 * idle;
      const yaw = o.spin + clamp(o.twist * 0.8 + o.hyaw * 0.7, -1.3, 1.3) * live + Math.sin(t * 0.7) * 0.1 * idle * (1 - c.bat);
      const roll = o.roll + (o.side + o.hr * 0.7) * live + Math.sin(t * 1.1) * 0.04 * idle + Math.sin(gait * 0.5) * 0.06 * mv + Math.sin(t * 57) * 0.03 * rat;
      core.quaternion.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ'));
      core.quaternion.premultiply(qa.setFromAxisAngle(YA, st.twirl.step(g('twirl') * 13 * live, dt)));
      core.quaternion.multiply(qa.setFromAxisAngle(ZA, st.whirl.step(g('whirl') * 13 * live, dt)));
      const sq = clamp(o.sq, -0.3, 0.3) * 0.4;
      core.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);

      if (!st.init) { st.prev.copy(core.position); st.init = true; }
      if (dt > 0) { st.vel.subVectors(core.position, st.prev).divideScalar(dt).clampLength(0, 4); st.prev.copy(core.position); } else st.vel.set(0, 0, 0);

      const spread = g('spread'), screwV = g('screw') * 16 * live + mv * 6;
      st.orbit += dt * (1 + Math.abs(g('orbit')) * 6);
      for (const un of units) {
        const { U, b } = un, rest = b.userData.rest;
        un.lag.v -= st.vel.y * dt * 3; const lg = un.lag.step(0, dt);
        if (L.length > 1) {
          off.copy(rest).multiplyScalar(spread * 0.35);
          off.y += (Math.sin(t * 2.7 + un.ph) * 0.012 + lg * 0.08) * live;
          off.z += Math.sin(t * 1.9 + un.ph) * 0.01 * live;
          const ob = g('orbit');
          off.x += Math.cos(st.orbit + un.ph) * 0.04 * ob; off.y += Math.sin(st.orbit + un.ph) * 0.04 * ob;
          b.position.copy(rest).add(off);
          const wob = (0.06 + bat * 0.04) * live;
          b.quaternion.setFromEuler(_e.set(Math.sin(t * 1.3 + un.ph) * wob + (U.i ? o.hp * 0.2 : 0), Math.sin(t * 1.1 + un.ph * 2) * wob * 1.5 + (U.i ? o.hyaw * 0.2 : 0), Math.sin(t * 1.7 + un.ph) * wob + lg * 0.3, 'YXZ'));
          if (U.down && fall > 0) {
            b.position.lerp(tgt.set(...U.down.p).sub(C0), fall);
            b.quaternion.slerp(qb.setFromEuler(_e.set(...U.down.r, 'YXZ')), fall);
          }
        }
        un.sb.quaternion.setFromAxisAngle(U.screw.d, un.spin.step(screwV + (tw > 0 && st.twitch.n % 3 === 0 ? 10 : 0), dt));
        un.sb.position.addScaledVector(U.screw.d, Math.max(0, g('screw')) * R * 0.12);

        for (const m of un.mags) {
          const { M } = m, amp = M.amp ?? 1, s = M.sg;
          m.lag.v -= (st.vel.y + st.vel.z * 0.6) * dt * 4; const ml = m.lag.step(0, dt);
          const up = clamp(o['up' + m.side], -1.2, 1.5) * amp, fw = clamp(o['fw' + m.side], -1.2, 1.6) * amp;
          const fl = (Math.sin(t * 2.6 + m.ph) * 0.07 + Math.sin(t * 6 + m.ph) * 0.06 * bat + Math.sin(gait + m.ph) * 0.12 * mv) * live;
          // raise about Z, swing forward about Y, twist about the magnet's own axis
          qa.setFromAxisAngle(ZA, s * (up * 0.5 + fl + ml * 0.5 * amp));
          qb.setFromAxisAngle(YA, -s * (fw * 0.6 + 0.2 * mv * amp));
          qc.setFromAxisAngle(M.F.X, s * g('twistM') * 1.2 + m.tw.step(g('whirl') * 20 * live, dt));
          m.b.quaternion.copy(qb).multiply(qa).multiply(qc);
          off.copy(m.out).multiplyScalar(R * (spread * 0.45 + Math.sin(t * 3.1 + m.ph) * 0.03 * live + (st.twitch.n % 3 === 1 ? tw * 0.12 : 0)));
          off.y += (up * 0.18 + ml * 0.15 + Math.sin(t * 2.3 + m.ph) * 0.04 * live) * R * amp;
          off.z += fw * 0.3 * R;
          // swing the anchor around the body with the magnet
          tgt.copy(m.b.userData.rest).add(off).applyQuaternion(qc.copy(qa).slerp(qa.identity(), 0.5));
          m.b.position.copy(tgt);
          if (rat) m.b.position.y += Math.sin(t * 70 + m.ph) * R * 0.04 * rat;
        }
      }

      // keep the bodies above the floor
      if (loose < 0.01) {
        const need = Math.max(0, 0.01 - lowest(c));
        st.lift = need > st.lift ? need : damp(st.lift, need, 10, dt);
        core.position.y += st.lift;
      } else {
        // bodies settle; magnets drop free and lie on the floor
        const body = lowest(c, bodies);
        core.position.y += Math.max(0, -body) - Math.max(0, body - Math.max(0, o.y)) * smooth(0.6, 1, fall);
        for (const un of units) {
          modelMat(un.b, inv); inv.decompose(off, qb, sc); qb.invert(); inv.invert();
          for (const m of un.mags) {
            const D = m.M.down;
            tgt.set(D.p[0] + core.position.x, MAGNET.h * m.M.s, D.p[1] + core.position.z).applyMatrix4(inv);
            m.b.position.lerp(tgt, loose);
            // lie flat with the thickness axis up
            qa.setFromAxisAngle(YA, D.a).multiply(qc.setFromUnitVectors(m.M.F.Z, YA));
            m.b.quaternion.slerp(qa.premultiply(qb), loose);
            const sink = -lowest(c, m.only);
            if (sink > 0) m.b.position.add(_c.set(0, sink, 0).applyQuaternion(qb));
          }
        }
      }
      for (const m of all) modelMat(m.b).decompose(off, m.wq, sc);

      const target = Math.max(0, g('zap') + (st.twitch.n % 3 === 2 ? tw * 0.4 : 0)) * live;
      st.zap = damp(st.zap, target, target > st.zap ? 16 : 8, dt);
      const sheen = g('sheen');
      if (sheen > 0.3 && st.sheen === 0) st.sheen = 0.001;
      if (st.sheen > 0) { st.sheen += dt * 2.2; if (st.sheen >= 1) st.sheen = sheen > 0.3 ? -1 : 0; }
      else if (st.sheen < 0 && sheen <= 0.3) st.sheen = 0;
      u.uFx.value.set(st.zap, Math.max(st.sheen, 0), clamp(g('dizzy'), 0, 1), 0);
      u.uFx2.value.set(g('look'), g('lookY'), 0, 0);
      if (L.length > 1) units.forEach((un, i) => u.uBlink3.value.setComponent(i, Math.min(1, un.blink.step(dt) * 1.8) * (1 - st.act)));
      fx.update(dt, st.zap);
    },
  };
}
