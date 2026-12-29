import * as THREE from 'three';
import { creature, clip } from '../kit/index.js';
import { BATTLE, WINDUP, STRIKE } from '../kit/clips.js';
import { clamp, damp, lerp, smooth } from '../../../core.js';

// Shared helpers for the fossil Pokémon (Omanyte, Kabuto).
// Their shells are parametric meshes rather than blended primitives, so they are built here and
// written in the kit's .bin layout. Rebake with:
//   node -e "import('./src/hd/creatures/families/fossils.js').then((m) => m.bake('omanyte', 'kabuto'))"

export { clamp, damp, lerp, smooth };
export const TAU = Math.PI * 2;
export const f5 = (v) => (+v).toFixed(5);
export const v3 = (a) => `vec3(${a.map(f5).join(',')})`;
export const v2 = (a, b) => `vec2(${f5(a)},${f5(b)})`;
const V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
export const gauss = (x, w) => Math.exp(-(x / w) * (x / w));
export const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };

/** Piecewise smooth interpolation through [[x, y], ...] sorted by x. */
export function keys(K, x) {
  if (x <= K[0][0]) return K[0][1];
  for (let i = 0; i < K.length - 1; i++) if (x <= K[i + 1][0]) {
    const p0 = K[Math.max(0, i - 1)], p1 = K[i], p2 = K[i + 1], p3 = K[Math.min(K.length - 1, i + 2)];
    const h = p2[0] - p1[0], t = (x - p1[0]) / h;
    const m1 = i ? (p2[1] - p0[1]) / (p2[0] - p0[0]) : 0, m2 = i + 2 < K.length ? (p3[1] - p1[1]) / (p3[0] - p1[0]) : 0;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * h * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * h * m2;
  }
  return K[K.length - 1][1];
}

// ---------------------------------------------------------------- mesh building
export class Geo {
  constructor(S) { this.S = S; this.pos = []; this.nor = []; this.ao = []; this.dat = []; this.si = []; this.sw = []; this.idx = []; this.part = []; }
  get n() { return this.ao.length; }
  /**
   * Grid surface. fn(i, j) -> { p:[x,y,z], ao, d:[8 values 0..1], w:[[bone, weight],...] | bone }.
   * Front faces point along cross(du, dv) unless o.flip.
   */
  grid(nu, nv, fn, o = {}) {
    const base = this.n, cu = o.wrap ? nu : nu + 1, P = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i < cu; i++) {
      const r = fn(i / nu, j / nv, i, j); P.push(r.p);
      this.push(r, o);
    }
    const id = (i, j) => base + j * cu + (o.wrap ? i % nu : i);
    const t0 = this.idx.length;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1);
      if (o.flip) this.idx.push(a, c, b, a, d, c); else this.idx.push(a, b, c, a, c, d);
    }
    this.normals(base, t0, o.weld ?? 1e-4);
    if (o.shade) for (let k = base; k < this.n; k++) o.shade(this, k);
    return { base, end: this.n };
  }
  push(r, o) {
    this.pos.push(r.p[0], r.p[1], r.p[2]); this.nor.push(0, 1, 0); this.ao.push(r.ao ?? 1);
    const d = r.d || o.d || []; for (let k = 0; k < 8; k++) this.dat.push(d[k] ?? 0);
    this.part.push(r.part ?? o.part ?? 0);
    let w = r.w ?? o.w ?? 'root'; if (typeof w === 'string') w = [[w, 1]];
    w = w.filter((e) => e[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const tot = w.reduce((s, e) => s + e[1], 0); let acc = 0; const q = [];
    for (let k = 0; k < 4; k++) { const e = w[k]; this.si.push(e ? this.S.idx(e[0]) : 0); const v = e ? Math.round((e[1] / tot) * 255) : 0; q.push(v); acc += v; }
    q[0] += 255 - acc; this.sw.push(...q);
  }
  normals(base, t0, weld) {
    const n = this.n - base, acc = new Float64Array(n * 3), p = this.pos, I = this.idx;
    for (let t = t0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const k of [a, b, c]) { const m = k - base * 3; acc[m] += nx; acc[m + 1] += ny; acc[m + 2] += nz; }
    }
    if (weld) {
      const map = new Map();
      for (let i = 0; i < n; i++) {
        const k = (base + i) * 3, key = `${Math.round(p[k] / weld)},${Math.round(p[k + 1] / weld)},${Math.round(p[k + 2] / weld)}`;
        let g = map.get(key); if (!g) map.set(key, (g = [])); g.push(i);
      }
      for (const g of map.values()) if (g.length > 1) {
        const s = [0, 0, 0]; for (const i of g) for (let c = 0; c < 3; c++) s[c] += acc[i * 3 + c];
        for (const i of g) for (let c = 0; c < 3; c++) acc[i * 3 + c] = s[c];
      }
    }
    for (let i = 0; i < n; i++) {
      const l = Math.hypot(acc[i * 3], acc[i * 3 + 1], acc[i * 3 + 2]) || 1;
      for (let c = 0; c < 3; c++) this.nor[(base + i) * 3 + c] = acc[i * 3 + c] / l;
    }
  }
  /** Ellipsoid with poles along local Y. */
  blob(c, r, o = {}) {
    const C = V(c), q = o.q || new THREE.Quaternion();
    return this.grid(o.nu || 24, o.nv || 16, (u, v) => {
      const a = u * TAU, b = (v - 0.5) * Math.PI, d = new THREE.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
      const l = new THREE.Vector3(d.x * r[0], d.y * r[1], d.z * r[2]); if (o.warp) o.warp(l, d);
      const p = l.applyQuaternion(q).add(C).toArray();
      return { p, ...(o.at ? o.at(p, d) : null) };
    }, { wrap: true, ...o });
  }
  /**
   * Closed tube along a curve. o.w(t), o.h(t): half width and half height. o.up: initial up vector.
   * o.at(t, cu, sv, p) adds per-vertex data. o.shape(cu, sv, t) may reshape the section.
   */
  tube(pts, o = {}) {
    const c = new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal'), nv = o.nv || 20, nu = o.nu || 12;
    const rows = []; let up = V(o.up || [0, 1, 0]).normalize();
    for (let j = 0; j <= nv; j++) {
      const t = o.ease ? o.ease(j / nv) : j / nv, C = c.getPointAt(t), T = c.getTangentAt(Math.min(0.9999, t));
      let S = new THREE.Vector3().crossVectors(up, T); if (S.lengthSq() < 1e-8) S.set(1, 0, 0).cross(T); S.normalize();
      const N = new THREE.Vector3().crossVectors(T, S); up = N.clone();
      rows.push({ t, C, T, S, N, w: o.w(t), h: (o.h || o.w)(t) });
    }
    return this.grid(nu, nv, (u, v, i, j) => {
      const R = rows[j], a = u * TAU; let cu = Math.cos(a), sv = Math.sin(a);
      const c0 = cu, s0 = sv; if (o.shape) [cu, sv] = o.shape(cu, sv, R.t);
      const p = R.C.clone().addScaledVector(R.S, cu * R.w).addScaledVector(R.N, sv * R.h).toArray();
      return { p, ...(o.at ? o.at(R.t, c0, s0, p) : null) };
    }, { wrap: true, ...o });
  }
  /** Append a mirrored copy of everything added since `from`. */
  mirror(from, t0) {
    const end = this.n, off = end - from;
    for (let i = from; i < end; i++) {
      this.pos.push(-this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]); this.nor.push(-this.nor[i * 3], this.nor[i * 3 + 1], this.nor[i * 3 + 2]);
      this.ao.push(this.ao[i]); this.part.push(this.part[i]);
      for (let k = 0; k < 8; k++) this.dat.push(this.dat[i * 8 + k]);
      for (let k = 0; k < 4; k++) { const b = this.S.bones[this.si[i * 4 + k]].name; this.si.push(this.S.bi[b.replace(/L$/, 'R')] ?? this.si[i * 4 + k]); this.sw.push(this.sw[i * 4 + k]); }
    }
    const te = this.idx.length;
    for (let t = t0; t < te; t += 3) this.idx.push(this.idx[t] + off, this.idx[t + 2] + off, this.idx[t + 1] + off);
  }
  both(fn) { const a = this.n, b = this.idx.length; fn(); this.mirror(a, b); }
}

/** Smooth skin weights along a chain. joints[i] is the t where bones[i+1] takes over from bones[i]. */
export function chainW(bones, joints, t, soft = 0.08) {
  const w = bones.map(() => 0); let rest = 1;
  for (let i = 0; i < joints.length; i++) {
    const k = smooth(joints[i] - soft, joints[i] + soft, t);
    w[i] = rest * (1 - k); rest *= k;
  }
  w[bones.length - 1] = rest;
  return bones.map((b, i) => [b, w[i]]);
}

/** Darken vertices by sampling a distance field around them. */
export function occlude(G, from, to, dist, reach = 0.1, amt = 1) {
  for (let i = from; i < to; i++) {
    const k = i * 3; let occ = 0, wt = 1, tot = 0;
    for (let s = 1; s <= 5; s++) {
      const h = (reach * s) / 5, d = dist(G.pos[k] + G.nor[k] * h, G.pos[k + 1] + G.nor[k + 1] * h, G.pos[k + 2] + G.nor[k + 2] * h);
      occ += clamp((h - d) / h, 0, 1) * wt; tot += wt; wt *= 0.8;
    }
    G.ao[i] *= 1 - (amt * occ) / tot;
  }
}
export const sdEll = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2]; return (Math.hypot(a, b, d) - 1) * Math.min(r[0], r[1], r[2]); };

// ---------------------------------------------------------------- baking (node only)
function encode(G, S) {
  const nv = G.n; let ext = 0; for (const v of G.pos) { if (!Number.isFinite(v)) throw new Error('NaN in mesh'); ext = Math.max(ext, Math.abs(v)); }
  const q = Math.ceil(ext * 10) / 10, u8 = (v) => Math.round(clamp(v, 0, 1) * 255);
  const Q = new Int16Array(nv * 3 + (nv & 1)), N = new Int8Array(nv * 4), X = new Uint8Array(nv * 4), C = new Uint8Array(nv * 8);
  for (let i = 0; i < nv * 3; i++) Q[i] = Math.round((G.pos[i] / q) * 32767);
  for (let i = 0; i < nv; i++) {
    for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(G.nor[i * 3 + k] * 127);
    X[i * 4] = u8(G.ao[i]); X[i * 4 + 1] = 0; X[i * 4 + 2] = u8(G.part[i]); X[i * 4 + 3] = 255;
    for (let k = 0; k < 8; k++) C[i * 8 + k] = u8(G.dat[i * 8 + k]);
  }
  let meta = JSON.stringify({ nv, ni: G.idx.length, q, nl: 8, bones: S.bones.map((b) => [b.name, b.parent, b.pos.map((v) => +v.toFixed(4))]) });
  while (meta.length % 4) meta += ' ';
  const head = new Uint32Array([meta.length]), parts = [head, new TextEncoder().encode(meta), Q, N, X, new Uint8Array(G.si), new Uint8Array(G.sw), C, new Uint16Array(G.idx)];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.byteLength, 0)); let o = 0;
  for (const p of parts) { out.set(new Uint8Array(p.buffer, p.byteOffset, p.byteLength), o); o += p.byteLength; }
  return out;
}
export async function bake(...ids) {
  const proc = globalThis.process, fs = proc.getBuiltinModule('node:fs'), zlib = proc.getBuiltinModule('node:zlib'), url = proc.getBuiltinModule('node:url');
  const dir = url.fileURLToPath(new URL('../../../../public/hd/creatures/', import.meta.url));
  fs.mkdirSync(dir, { recursive: true });
  for (const id of ids) {
    const mod = (await import(new URL(`../species/${id}.js`, import.meta.url).href)).default, S = mod.sculpt(), G = new Geo(S);
    mod.def.mesh(G);
    const file = zlib.gzipSync(encode(G, S), { level: 9 });
    fs.writeFileSync(dir + id + '.bin', file);
    console.log(`${id}: ${G.n} verts, ${G.idx.length / 3} tris, ${S.bones.length} bones, ${(file.length / 1024).toFixed(0)} KiB`);
  }
}

// ---------------------------------------------------------------- shading
const HEAD = /* glsl */`
varying vec3 vBN; varying vec3 vAX; varying vec3 vAY; varying vec3 vAZ;
uniform vec4 uFx; // per-species: x sheen sweep, y extra, z eye dim, w extra
float gGloss = 0., gGlossP = 30., gSheen = 0., gRimK = 1., gForm = 1.;
vec3 gBump = vec3(0.), gEmit = vec3(0.);
float fPx;
float fAA(float d){ return 1.-smoothstep(-fPx, fPx, d); }
float fG(float x, float w){ x/=w; return exp(-x*x); }
`;
const FNORM = /* glsl */`
if (dot(gBump,gBump)>1e-8) normal = normalize(normal + mat3(normalize(vAX),normalize(vAY),normalize(vAZ))*gBump);
`;
const OUTC = /* glsl */`
{
  vec3 fV=normalize(vViewPosition); vec3 fN=normal;
  #if NUM_SUN_LIGHTS > 0
  vec3 fL=sunLights[0].direction; vec3 fC=sunLights[0].color*RECIPROCAL_PI;
  #elif NUM_DIR_LIGHTS > 0
  vec3 fL=directionalLights[0].direction; vec3 fC=min(directionalLights[0].color*RECIPROCAL_PI, vec3(1.));
  #else
  vec3 fL=normalize(vec3(.4,.7,.5)); vec3 fC=vec3(.5);
  #endif
  float nl=dot(fN,fL), keep=(1.-gEye)*(1.-gIn), ao=smoothstep(.1,.95,vAux.x);
  outgoingLight *= mix(1., .9+.16*smoothstep(-.6,1.,nl), gForm*keep);
  vec3 H=normalize(fL+fV+vec3(0.,1e-4,0.));
  float nh=max(dot(fN,H),0.), sp=pow(nh,gGlossP);
  float spec=(smoothstep(.45,.75,sp)*.6+sp*.4)*gGloss;
  float broad=pow(nh,6.)*gSheen*.08;
  vec3 wr=inverseTransformDirection(reflect(-fV,fN),viewMatrix);
  float env=smoothstep(.1,.9,wr.y)*gSheen*.07;
  float fr=pow(1.-max(dot(fN,fV),0.),3.);
  outgoingLight += (fC*(spec+broad)*smoothstep(0.,.3,nl)*hdShadow + vec3(.8,.9,1.)*(env+fr*gSheen*.12))*keep*ao*gRimK;
}
`;
const outlines = new Map();
function outlineMat(def, shiny) {
  const key = def.id + (shiny ? 's' : ''); if (outlines.has(key)) return outlines.get(key);
  const L = (shiny && def.shinyLines) || def.lines;
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide });
  const u = { uL0: { value: new THREE.Color(L[0]) }, uL1: { value: new THREE.Color(L[1]) }, uL2: { value: new THREE.Color(L[2] ?? L[1]) } };
  m.customProgramCacheKey = () => 'fossils-outline';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aAux; varying float vPart;')
      .replace('#include <project_vertex>', `vPart = aAux.z;
vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
float wpx = clamp(max(-mvPosition.z, .1)*.0022, .0012, .012);
mvPosition.xyz += normalize(normalMatrix * objectNormal)*wpx; mvPosition.z -= wpx*1.5;
gl_Position = projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uL0, uL1, uL2; varying float vPart;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vPart < .25 ? uL0 : vPart < .75 ? uL1 : uL2;');
  };
  outlines.set(key, m); return m;
}

// ---------------------------------------------------------------- rig helpers
export class Spring {
  constructor(k = 120, c = 10) { this.x = 0; this.v = 0; this.k = k; this.c = c; }
  step(t, dt) { const n = Math.ceil(dt / 0.012), h = dt / Math.max(n, 1); for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; }
}
const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _ax = new THREE.Vector3(), _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _sc = new THREE.Vector3(), _p = new THREE.Vector3(), _fx = new THREE.Quaternion();
/** Matrix of `bone` in creature model space. */
export function modelMatrix(ctx, bone, out = _m) {
  out.identity(); const top = ctx.pivot.parent;
  for (let b = bone; b && b !== top; b = b.parent) { b.updateMatrix(); out.premultiply(b.matrix); }
  return out;
}
/** Extreme bind-space points per bone, used to keep the posed body above the floor. */
export function probes(ctx, names, count = 40) {
  const g = ctx.mesh.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, out = [];
  const dirs = [[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
  for (let i = 0; i < count; i++) { const y = 1 - (2 * (i + 0.5)) / count, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  for (const n of names) {
    const bi = ctx.bones.indexOf(ctx.B[n]), best = dirs.map(() => -1e9), at = dirs.map(() => -1);
    for (let i = 0; i < P.count; i++) {
      if (SI.getX(i) !== bi || SW.getX(i) < 0.5) continue;
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      for (let k = 0; k < dirs.length; k++) { const d = dirs[k], s = x * d[0] + y * d[1] + z * d[2]; if (s > best[k]) { best[k] = s; at[k] = i; } }
    }
    const b = ctx.B[n]; out.push({ b, pts: [...new Set(at)].filter((i) => i >= 0).map((i) => new THREE.Vector3().fromBufferAttribute(P, i).sub(b.userData.bind)) });
  }
  return out;
}
export function lowest(ctx, pr) {
  let lo = 1e9;
  for (const { b, pts } of pr) { const m = modelMatrix(ctx, b); for (const p of pts) lo = Math.min(lo, _v.copy(p).applyMatrix4(m).y); }
  return lo;
}
/** Raise `bone` (a child of root) so that no probe sinks below `floor`. Returns the lift applied. */
export function ground(ctx, bone, pr, floor = 0.004) {
  const lo = lowest(ctx, pr);
  if (lo < floor) { bone.position.y += floor - lo; return floor - lo; }
  return 0;
}

/**
 * A chain of bones posed by forward kinematics, with each joint kept above the floor.
 * tip: bind-space end point. rad[i]: clearance radius at the end of segment i.
 */
export class Limb {
  constructor(bones, tip, rad) {
    this.b = bones; this.rad = rad;
    this.seg = bones.map((b, i) => (i < bones.length - 1 ? bones[i + 1].userData.rest.clone() : new THREE.Vector3(...tip).sub(b.userData.bind)));
    this.len = this.seg.map((s) => s.length());
    this.dir = this.seg.map((s) => s.clone().normalize());
    this.end = bones.map(() => new THREE.Vector3());
  }
  /** M: model matrix of the parent. Bends joints up out of the floor; `limp` lets them sag under gravity. */
  solve(M, floor = 0, limp = 0) {
    M.decompose(_p, _pq, _sc); const s = _sc.y;
    _p.copy(this.b[0].position).applyMatrix4(M);
    for (let i = 0; i < this.b.length; i++) {
      const b = this.b[i];
      _q.copy(_pq).multiply(b.quaternion);
      _v.copy(this.seg[i]).multiplyScalar(s).applyQuaternion(_q);
      const L = this.len[i] * s, minY = floor + this.rad[i] * s;
      _ax.copy(_v).normalize(); _w.copy(_ax);
      let fix = false;
      if (limp > 0) { _w.y -= limp; _w.normalize(); fix = true; }
      if (_p.y + _w.y * L < minY && L > 1e-5) {
        const dy = clamp(minY - _p.y, -L, L), h = Math.sqrt(Math.max(0, L * L - dy * dy));
        let hx = _w.x, hz = _w.z, hl = Math.hypot(hx, hz);
        if (hl < 1e-4) { hx = 0; hz = 1; hl = 1; }
        _w.set((hx / hl) * h, dy, (hz / hl) * h).normalize(); fix = true;
      }
      if (fix) {
        _q.premultiply(_fx.setFromUnitVectors(_ax, _w));
        b.quaternion.copy(_pq).invert().multiply(_q);
        _v.copy(this.seg[i]).multiplyScalar(s).applyQuaternion(_q);
      }
      _p.add(_v); this.end[i].copy(_p); _pq.copy(_q);
    }
  }
}
const _rq = new THREE.Quaternion();
/** Post-multiply a rotation about a bind-space axis onto a bone. */
export function turn(b, axis, a) { if (a) b.quaternion.multiply(_rq.setFromAxisAngle(axis, a)); }

// ---------------------------------------------------------------- clips
const zero = (o) => Object.fromEntries(Object.keys(o).map((k) => [k, 0]));
/** Map friendly channel names onto kit channels. */
export function channels(map) {
  const conv = (o) => { const r = {}; for (const k in o) r[map[k] || k] = o[k]; return r; };
  return {
    pose: conv,
    clip: (dur, K, extra) => clip(dur, K.map(([t, o, e]) => [t, conv(o), e]), extra),
    battle: (o) => ({ ...zero(BATTLE), ...conv(o) }),
    windup: (o) => ({ ...zero(WINDUP), ...conv(o) }),
    strike: (o) => ({ ...zero(STRIKE), ...conv(o) }),
  };
}

/**
 * A kit creature whose mesh comes from def.mesh(G) and whose rig is driven entirely by def.rig(ctx).
 * def.rig returns { pose(ctx), face(ctx) }.
 */
export function fossil(def) {
  // pal[i] is uPal[i] in the shader
  const colors = {}; for (let i = 1; i < 9; i++) colors['c' + i] = def.pal[i] ?? 0xffffff;
  const shiny = {}; (def.shinyPal || []).forEach((c, i) => { if (c !== undefined && c !== null) shiny[i ? 'c' + i : 'base'] = c; });
  return creature({
    ...def, colors, shiny, base: def.pal[0],
    shade: { rim: 0.3, soft: 0.24, ramp: -0.12, shade: 0xf0f2ff, amb: 1.4, spec: 0, ...(def.shade || {}) },
    glslHead: HEAD + (def.glslHead || ''),
    glsl: `fPx = max(length(fwidth(p))*.6, 2e-4); gSpec = 0.; gGlow = 0.;\n${def.glsl}`,
    build(S) { def.bones(S); },
    attach(ctx) {
      const mat = ctx.mesh.material, prev = mat.onBeforeCompile;
      ctx.u.uFx = { value: new THREE.Vector4() };
      mat.customProgramCacheKey = () => 'fossils-' + def.id;
      mat.onBeforeCompile = (s, r) => {
        prev.call(mat, s, r);
        s.vertexShader = s.vertexShader.replace('vAux=aAux;', `vAux=aAux; vBN=normal;
#ifdef USE_SKINNING
mat3 fM = mat3(modelViewMatrix) * mat3(skinMatrix);
#else
mat3 fM = mat3(modelViewMatrix);
#endif
vAX=fM[0]; vAY=fM[1]; vAZ=fM[2];`).replace('#include <common>', '#include <common>\nvarying vec3 vBN; varying vec3 vAX; varying vec3 vAY; varying vec3 vAZ;');
        s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FNORM)
          .replace('vec3 Vd = normalize(vViewPosition);', `}\n${OUTC}\n{\nvec3 Vd = normalize(vViewPosition);`)
          .replace('outgoingLight = base + totalEmissiveRadiance', 'outgoingLight = base + gEmit + totalEmissiveRadiance');
      };
      const line = ctx.pivot.children.find((m) => m !== ctx.mesh && m.isSkinnedMesh);
      if (line && def.lines) line.material = outlineMat(def, ctx.shiny);
      ctx.rig = def.rig(ctx);
      return { update(dt, c) { c.rig.face?.(c); } };
    },
    anim: { plan: 'serpent', fall: 'none', squash: 0, energy: 0, ...def.anim, pose(ctx) { ctx.rig.pose(ctx); } },
  });
}
