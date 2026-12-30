import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { V, UP, TAU, rand } from '../../../stage.js';
import { defMat, MFx, spawn, layer } from '../../mind/core.js';

// Palettes: deep, body, light, core.
export const FP = {
  ice: [0x1638a8, 0x2a8cf0, 0x8ce0ff, 0xf0fcff],
  glacier: [0x1a2298, 0x2a68f0, 0x70d8ff, 0xf0fcff],
  frost: [0x4a78d8, 0x90d4f8, 0xdcf6ff, 0xffffff],
  storm: [0x1a2c58, 0x4a6c9c, 0x9cbcdc, 0xe8f4ff],
  aurora: [0x1a6a8a, 0x30e8a0, 0xa0ffd8, 0xf0fff8],
  aurora3: [0x1c50c0, 0x40b8ff, 0xa8e8ff, 0xffffff],
  dusk: [0x060a2a, 0x14245a, 0x2c6a8a, 0xc0fff0],
  ghost: [0x140828, 0x4a2490, 0xa868ff, 0xf0dcff],
  hex: [0x3c1888, 0x9a50ff, 0xd8b0ff, 0xffffff],
  void: [0x0a0418, 0x2e1468, 0x8a48f0, 0xe8c8ff],
  shade: [0x05030c, 0x1c1038, 0x6a50c8, 0xd8d0ff],
  shade2: [0x2a1c70, 0x6c5cff, 0xb8b0ff, 0xffffff],
  claw: [0x12061e, 0x5a1c98, 0xd060ff, 0xffe8ff],
  claw2: [0x50108c, 0xb848ff, 0xf0a0ff, 0xffffff],
  tongue: [0x9a2a58, 0xf0608c, 0xffa0bc, 0xfff0f6],
  drool: [0x6a70c8, 0xb8c8ff, 0xe8f0ff, 0xffffff],
  zap: [0xd88a00, 0xffd020, 0xfff080, 0xffffff],
  ray: [0x7a2a90, 0xffa830, 0xffe070, 0xfffff0],
  ray2: [0x4a1a90, 0xb050f0, 0xf0a0ff, 0xffffff],
  wisp: [0x3a1ca8, 0x3c6cff, 0x70d8ff, 0xeafcff],
  wisp2: [0x4a1490, 0x8a48ff, 0xc0a0ff, 0xf4ecff],
};
export const AURORA = [0x40f0a0, 0x40d8f0, 0x6090ff, 0xb070ff, 0xff70c8];
export const aurPal = (i) => { const c = AURORA[((i % 5) + 5) % 5]; return [new THREE.Color(c).multiplyScalar(0.45).getHex(), c, new THREE.Color(c).lerp(new THREE.Color(1, 1, 1), 0.5).getHex(), 0xffffff]; };

export const FLIB = /* glsl */`
// Northern lights: green, teal, blue, violet, rose.
vec3 aur(float t){
  t = fract(t)*5.;
  vec3 a=vec3(.08,.95,.42), b=vec3(.06,.72,1.), c=vec3(.22,.32,1.), d=vec3(.62,.2,1.), e=vec3(1.,.25,.6);
  float f=smoothstep(.15,.85,fract(t));
  if(t<1.) return mix(a,b,f); if(t<2.) return mix(b,c,f); if(t<3.) return mix(c,d,f); if(t<4.) return mix(d,e,f); return mix(e,a,f);
}
// Fold into one sixth of a turn, mirrored, with the arm along +x.
vec2 hex6(vec2 p){
  float an = atan(p.y, p.x+1e-6); float sec = TAU/6.;
  an = mod(an+sec*.5, sec)-sec*.5;
  return vec2(cos(an), abs(sin(an)))*length(p);
}
// Branched snowflake of radius 1.
float flakeD(vec2 p, float w){
  vec2 q = hex6(p);
  float d = sdSeg(q, vec2(0.), vec2(.9,0.)) - w*(1.2-.6*q.x);
  d = min(d, sdSeg(q, vec2(.36,0.), vec2(.56,.3)) - w*.85);
  d = min(d, sdSeg(q, vec2(.62,0.), vec2(.78,.2)) - w*.7);
  d = min(d, abs(q.x+q.y*.577-.24)-w*.7);
  return d;
}
float taper(vec2 p, vec2 a, vec2 b, float ra, float rb){
  vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.);
  return length(pa-ba*h)-mix(ra,rb,h);
}
`;

// ---------- faceted geometry ----------
// aE: distance to each edge of the triangle (large for edges inside a flat face). aF: per-face random, height along the piece.
class Facets {
  constructor(seed = 1) { this.P = []; this.N = []; this.E = []; this.F = []; this.R = rng(seed); this.lo = 0; this.hi = 1; }
  // Convex polygon, wound outward from `ctr`.
  face(pts, ctr, shade = this.R()) {
    const c = V(); for (const p of pts) c.add(p); c.divideScalar(pts.length);
    const n = V();
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); }
    if (n.lengthSq() < 1e-12) return;
    n.normalize();
    if (n.dot(c.clone().sub(ctr)) < 0) { pts = [...pts].reverse(); n.negate(); }
    const L = pts.length;
    for (let i = 1; i < L - 1; i++) {
      const t = [pts[0], pts[i], pts[i + 1]];
      // edge j is opposite vertex j
      const real = [true, i === L - 2, i === 1];
      const area = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])).length();
      const h = [0, 1, 2].map((j) => area / Math.max(1e-6, t[(j + 1) % 3].distanceTo(t[(j + 2) % 3])));
      for (let j = 0; j < 3; j++) {
        const p = t[j];
        this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z);
        for (let e = 0; e < 3; e++) this.E.push(real[e] ? (e === j ? h[e] : 0) : 9);
        this.F.push(shade, Math.min(1, Math.max(0, (p.y - this.lo) / (this.hi - this.lo))));
      }
    }
  }
  // Loft through rings of points. A ring of one point is a tip. Ends are capped when flat.
  loft(rings, ctr) {
    if (!ctr) { ctr = V(); let n = 0; for (const r of rings) for (const p of r) { ctr.add(p); n++; } ctr.divideScalar(n); }
    for (let i = 0; i < rings.length - 1; i++) {
      const A = rings[i], B = rings[i + 1], m = Math.max(A.length, B.length);
      for (let j = 0; j < m; j++) {
        const k = (j + 1) % m;
        if (A.length === 1) this.face([A[0], B[j], B[k]], ctr);
        else if (B.length === 1) this.face([A[j], A[k], B[0]], ctr);
        else this.face([A[j], A[k], B[k], B[j]], ctr);
      }
    }
    if (rings[0].length > 2) this.face(rings[0], ctr);
    if (rings[rings.length - 1].length > 2) this.face(rings[rings.length - 1], ctr);
    return this;
  }
  // Crystal from base along dir: profile [[t, r], ...].
  prism(base, dir, len, r, prof, n = 6, o = {}) {
    const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
    const tw = o.tw ?? this.R() * TAU, jit = o.jit ?? 0.15, sx = o.sx || 1, sz = o.sz || 1;
    const rad = Array.from({ length: n }, () => 1 + (this.R() - 0.5) * 2 * jit);
    const lean = V((this.R() - 0.5) * (o.skew || 0), 0, (this.R() - 0.5) * (o.skew || 0));
    const rings = prof.map(([t, k]) => {
      const off = lean.clone().multiplyScalar(t * len);
      const put = (x, z) => V(x * sx + off.x, t * len, z * sz + off.z).applyQuaternion(q).add(base);
      if (k <= 0) return [put(0, 0)];
      return rad.map((m, i) => { const a = tw + (i / n) * TAU; return put(Math.cos(a) * r * k * m, Math.sin(a) * r * k * m); });
    });
    return this.loft(rings, base.clone().addScaledVector(dir.clone().normalize(), len * 0.45));
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('aE', new THREE.Float32BufferAttribute(this.E, 3));
    g.setAttribute('aF', new THREE.Float32BufferAttribute(this.F, 2));
    g.setAttribute('aI', new THREE.Float32BufferAttribute(new Float32Array((this.P.length / 3) * 4), 4));
    return g;
  }
}
const cache = {};
const once = (k, f) => (cache[k] ||= f());
const SPIKE = [[0, 0.8], [0.25, 1], [0.62, 0.78], [1, 0]];

export const IG = {
  // Ground spike, base at the origin, tip at y=1, radius ~0.24.
  spike: () => once('spike', () => new Facets(11).prism(V(0, -0.1, 0), UP, 1.1, 0.24, SPIKE, 6, { skew: 0.12, jit: 0.25 }).done()),
  // Flying shard along +Y, centred, length 1.
  shard: () => once('shard', () => { const f = new Facets(5); f.lo = -0.5; f.hi = 0.5; return f.prism(V(0, -0.5, 0), UP, 1, 0.2, [[0, 0], [0.32, 1], [0.5, 0.92], [1, 0]], 5, { jit: 0.15, sz: 0.75 }).done(); }),
  // Broken chunk about 1 across.
  chunk: () => once('chunk', () => { const f = new Facets(8); f.lo = -0.5; f.hi = 0.5; return f.prism(V(0, -0.5, 0), UP, 1, 0.42, [[0, 0.3], [0.35, 1], [0.7, 0.8], [1, 0]], 5, { jit: 0.35, skew: 0.4, sz: 0.75 }).done(); }),
  // Cluster of spikes.
  cluster: () => once('cluster', () => {
    const f = new Facets(21);
    f.prism(V(0, -0.1, 0), V(0.05, 1, 0), 1.1, 0.2, SPIKE, 6, { skew: 0.08 });
    f.prism(V(0.1, -0.08, 0.05), V(0.7, 1, 0.25), 0.68, 0.15, SPIKE, 5);
    f.prism(V(-0.1, -0.08, -0.02), V(-0.65, 1, -0.2), 0.58, 0.14, SPIKE, 5);
    f.prism(V(0, -0.06, 0.1), V(0.1, 1, 0.8), 0.42, 0.12, SPIKE, 5);
    return f.done();
  }),
  // Faceted gem for charge cores.
  gem: () => once('gem', () => { const f = new Facets(3); f.lo = -1; f.hi = 1; return f.prism(V(0, -1, 0), UP, 2, 0.62, [[0, 0], [0.38, 1], [0.62, 1], [1, 0]], 6, { jit: 0 }).done(); }),
  // Block that encases a fighter: base at y=0, top at y=1, half width 0.5.
  tomb: () => once('tomb', () => {
    const f = new Facets(31), n = 7;
    const ring = (y, r, j) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + 0.2, m = r * (0.92 + f.R() * 0.16); return V(Math.cos(a) * m, y + (f.R() - 0.5) * j, Math.sin(a) * m); });
    f.loft([ring(0, 0.5, 0), ring(0.45, 0.53, 0.12), ring(0.82, 0.46, 0.14), ring(1, 0.28, 0.1)], V(0, 0.45, 0));
    return f.done();
  }),
};

// ---------- ice material ----------
// aI per instance: flash, crack, seed, erosion. uA: edge width, depth pull toward the lens, flash, crack. uB: seed, alpha, erosion, 0.
const ICE_VS = /* glsl */`
attribute vec3 aE; attribute vec2 aF; attribute vec4 aI;
varying vec3 vE; varying vec2 vF; varying vec4 vI; varying float vS;
void main(){
  mat4 M = modelMatrix; vI = aI + vec4(uA.z, uA.w, uB.x, uB.z);
  #ifdef USE_INSTANCING
  M = modelMatrix*instanceMatrix;
  #endif
  vE = aE; vF = aF; vO = position; vUv = uv;
  vS = (length(M[0].xyz)+length(M[1].xyz)+length(M[2].xyz))/3.;
  vW = (M*vec4(position,1.)).xyz;
  mat3 m3 = mat3(M); vN = m3*(normal/vec3(dot(m3[0],m3[0]),dot(m3[1],m3[1]),dot(m3[2],m3[2])));
  vec4 mv = viewMatrix*vec4(vW,1.);
  gl_Position = projectionMatrix*mv;
  if (uA.y > 0.) { vec4 b = projectionMatrix*vec4(mv.xy, min(mv.z+uA.y, -.2), 1.); gl_Position.z = b.z/b.w*gl_Position.w; }
}`;
const ICE_FS = /* glsl */`
varying vec3 vE; varying vec2 vF; varying vec4 vI; varying float vS;
void main(){
  float T = uEro.z; float I = uEro.w; float seed = vI.z;
  vec2 nuv = vO.xy*.7 + vec2(vO.z*.43, vO.z*.29) + seed;
  vec4 nz = texture2D(uTex, nuv);
  float ero = max(uEro.x, vI.w); float burn = 0.;
  if (ero > 0.) { float f = 1.05 - ero*1.6 + (nz.r-.5)*1.1; if (f < 0.) discard; burn = 1.-smoothstep(0.,.14,f); }
  vec3 V = snorm(cameraPosition-vW); vec3 N = snorm(vN);
  vec3 vn = snorm((viewMatrix*vec4(N,0.)).xyz);
  float ndv = clamp(dot(N,V),0.,1.); float fr = 1.-ndv;
  float lit = dot(vn, normalize(vec3(-.5,.75,.45))) + (vF.x-.5)*.45;
  float h = vF.y;
  // distance to the nearest facet edge, in world units
  float ed = min(vE.x, min(vE.y, vE.z))*vS;
  float ew = uA.x*clamp(distance(cameraPosition,vW)*.09,.6,1.8);
  float edge = 1.-aa(ew, ed);
  // inner light: each facet shows a shifted slice of the interior
  vec2 inner = vO.xy*.9 + vn.xy*.35 + vF.x*3.1 + seed;
  vec4 iz = texture2D(uTex, inner);
  float k = lit*.6 + .36 + (h-.45)*.5 + (iz.r-.5)*.3;
  float streak = fract((vO.x*.8+vO.y*.55+vO.z*.3)*1.6 + vF.x*.7 + seed);
  float sheen = (aa(0., .07-abs(streak-.3)) + aa(0., .025-abs(streak-.46)))*step(.35, vF.x);
  float sweep = aa(0., .06-abs(fract((vW.x+vW.y+vW.z)*.18 - T*.5)-.5));
  float vein = aa(.62, iz.g*.8+iz.r*.3);
  vec3 c = mix(uC0, uC1, aa(.3, k));
  c = mix(c, mix(uC1,uC2,.55), aa(.55, k));
  c = mix(c, uC2, aa(.82, k));
  c = mix(c, uC3, aa(1.08, k));
  c = mix(c, uC2, vein*.35);
  c = mix(c, uC3, clamp(sheen,0.,1.)*.45);
  c = mix(c, uC3, sweep*.35);
  float cr = 0.;
  if (vI.y > 0.) {
    vec4 cz = texture2D(uTex, vO.xy*1.1+vO.z*.6+seed*1.7);
    cr = aa(.78-vI.y*.3, cz.g*.9+cz.r*.25)*step(cz.r*.6+h*.4, vI.y*1.1);
    c = mix(c, uC3, cr);
  }
  c = mix(c, mix(uC2,uC3,.7), edge*.85);
  c = mix(c, uC3, clamp(vI.x+burn*.8,0.,1.));
  vec3 g = (uC1*.05 + uC2*(edge*.25+sheen*.12+sweep*.3+vein*.06) + uC3*(cr*.8+vI.x*.5+burn))*I;
  float a = uB.y;
  #ifdef CLEAR
  // see-through shell: clear faces, frosted rims
  float rim = smoothstep(.35,.85,fr);
  a = clamp(a*(.5+.9*vF.x) + rim*.4 + edge*.6 + sheen*.25 + cr*.6 + vI.x*.4 + vein*.08, 0., 1.);
  c = mix(c, uC2, rim*.5);
  #endif
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y);
}`;
defMat('frost-ice', ICE_VS, ICE_FS, { depthWrite: true, side: THREE.FrontSide });
defMat('frost-clear', ICE_VS, '#define CLEAR\n' + ICE_FS, { depthWrite: false, side: THREE.FrontSide });

const iceOpts = (o) => ({ pal: FP.ice, glow: 0.7, order: 11, ...o, a: [o.edge ?? 0.012, o.over || 0, 0, 0], b: [rand(0, 5), o.alpha ?? (o.clear ? 0.32 : 0.96), 0, 0] });

// One ice object. Drive f.flash and f.crack.
export function ice(S, geo, o = {}) {
  const f = spawn(S, o.clear ? 'frost-clear' : 'frost-ice', geo, { ...iceOpts(o), fn: null });
  Object.defineProperties(f, { flash: { set(v) { f.A.z = v; } }, crack: { set(v) { f.A.w = v; } } });
  f.fn = o.fn; f.fn?.(f, 0, 0); return f;
}

const _m = new THREE.Matrix4(), _zero = new THREE.Matrix4().makeScale(0, 0, 0);
/**
 * A batch of ice pieces in one draw. Each item has pos, quat, scale, flash, crack, ero, on.
 * fn(items, f, k, dt) updates them.
 */
export function crystals(S, geo, n, o = {}) {
  const f = new MFx(S, 'frost-ice', geo, iceOpts(o));
  f.mesh.removeFromParent();
  const g = new THREE.BufferGeometry();
  const shared = ['position', 'normal', 'aE', 'aF'];
  for (const k of shared) g.setAttribute(k, geo.attributes[k]);
  const inst = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 4), 4); inst.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aI', inst);
  const mesh = new THREE.InstancedMesh(g, f.mat, Math.max(1, n));
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.renderOrder = layer(o.order ?? 11); mesh.userData.noReflect = true; mesh.count = n;
  f.mesh = mesh; S.root.add(mesh);
  const items = (f.items = Array.from({ length: n }, () => ({ pos: V(), quat: new THREE.Quaternion(), scale: V(1, 1, 1), flash: 0, crack: 0, ero: 0, seed: rand(0, 5), on: true })));
  f.fn = (f, k, dt) => {
    o.fn?.(items, f, k, dt);
    for (let i = 0; i < n; i++) {
      const it = items[i];
      mesh.setMatrixAt(i, it.on && it.scale.y > 1e-3 ? _m.compose(it.pos, it.quat, it.scale) : _zero);
      inst.setXYZW(i, it.flash, it.crack, it.seed, it.ero);
    }
    mesh.instanceMatrix.needsUpdate = true; inst.needsUpdate = true;
  };
  f.onKill = () => { mesh.dispose(); for (const k of shared) g.deleteAttribute(k); g.dispose(); };
  f.fn(f, 0, 0);
  return f;
}

const _q = new THREE.Quaternion();
// Quaternion turning +Y onto dir, with a twist about it.
export function aim(dir, twist = rand(0, TAU), out = new THREE.Quaternion()) {
  return out.setFromUnitVectors(UP, _d.copy(dir).normalize()).multiply(_q.setFromAxisAngle(UP, twist));
}
const _d = V();
