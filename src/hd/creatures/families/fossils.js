import * as THREE from 'three';
import { creature, clip } from '../kit/index.js';
import { BATTLE, WINDUP, STRIKE } from '../kit/clips.js';
import { clamp, lerp, smooth } from '../../../core.js';

// Shared helpers for the fossil Pokémon (Omanyte, Kabuto).
// Their shells are parametric meshes rather than blended primitives, so each species builds its
// own mesh in def.mesh(G). Bake it with `node tools/bake/fossils.mjs [id...]`.

export { clamp, lerp, smooth };
export const TAU = Math.PI * 2;
export const f5 = (v) => (+v).toFixed(5);
export const v3 = (a) => `vec3(${a.map(f5).join(',')})`;
const V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
export const gauss = (x, w) => Math.exp(-(x / w) * (x / w));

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
  constructor(S) { this.S = S; this.pos = []; this.nor = []; this.ao = []; this.ln = []; this.dat = []; this.si = []; this.sw = []; this.idx = []; this.part = []; }
  get n() { return this.ao.length; }
  /**
   * Grid surface. fn(u, v, i, j) -> { p:[x,y,z], ao, ln (outline width), d:[8 values 0..1], w:[[bone, weight],...] | bone }.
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
    return { base, end: this.n };
  }
  push(r, o) {
    this.pos.push(r.p[0], r.p[1], r.p[2]); this.nor.push(0, 1, 0); this.ao.push(r.ao ?? 1); this.ln.push(r.ln ?? o.ln ?? 1);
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
      this.ao.push(this.ao[i]); this.ln.push(this.ln[i]); this.part.push(this.part[i]);
      for (let k = 0; k < 8; k++) this.dat.push(this.dat[i * 8 + k]);
      for (let k = 0; k < 4; k++) { const b = this.S.bones[this.si[i * 4 + k]].name; this.si.push(this.S.bi[b.replace(/L$/, 'R')] ?? this.si[i * 4 + k]); this.sw.push(this.sw[i * 4 + k]); }
    }
    const te = this.idx.length;
    for (let t = t0; t < te; t += 3) this.idx.push(this.idx[t] + off, this.idx[t + 2] + off, this.idx[t + 1] + off);
  }
  /** Mesh an implicit Field; needs the offline mesher. */
  field(F, o) { return this.mesher(this, F, o); }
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

// ---------------------------------------------------------------- shading
const HEAD = /* glsl */`
varying vec3 vBN; varying vec3 vAX; varying vec3 vAY; varying vec3 vAZ;
uniform vec4 uFx; // x sheen, y sheen phase, z dizzy or dimmed eyes, w eye flare
float gGloss = 0., gGlossP = 30., gSheen = 0., gForm = 1.;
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
  outgoingLight += (fC*(spec+broad)*smoothstep(0.,.3,nl)*hdShadow + vec3(.8,.9,1.)*(env+fr*gSheen*.12))*keep*ao;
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
float wpx = clamp(max(-mvPosition.z, .1)*.0022, .0012, .012)*aAux.w;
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
const probeCache = new WeakMap();
/** Extreme bind-space points per bone, used to keep the posed body above the floor. */
export function probes(ctx, names, count = 160) {
  const g = ctx.mesh.geometry; let cache = probeCache.get(g); if (!cache) probeCache.set(g, (cache = {}));
  const key = names.join() + count;
  if (!cache[key]) {
    const P = g.attributes.position.array, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, n = P.length / 3;
    const dirs = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { const y = 1 - (2 * (i + 0.5)) / count, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); }
    cache[key] = names.map((nm) => {
      const bi = ctx.bones.indexOf(ctx.B[nm]), best = new Float32Array(count).fill(-1e9), at = new Int32Array(count).fill(-1);
      for (let i = 0; i < n; i++) {
        if (SI[i * 4] !== bi || SW[i * 4] < 128) continue;
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
        for (let k = 0; k < count; k++) { const d = x * dirs[k * 3] + y * dirs[k * 3 + 1] + z * dirs[k * 3 + 2]; if (d > best[k]) { best[k] = d; at[k] = i; } }
      }
      const bind = ctx.B[nm].userData.bind;
      return { nm, pts: [...new Set(at)].filter((i) => i >= 0).map((i) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(bind)) };
    });
  }
  return cache[key].map((e) => ({ b: ctx.B[e.nm], pts: e.pts }));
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
  constructor(bones, tip, rad, bulge = []) {
    this.b = bones; this.rad = rad; this.bulge = bulge;
    this.seg = bones.map((b, i) => (i < bones.length - 1 ? bones[i + 1].userData.rest.clone() : new THREE.Vector3(...tip).sub(b.userData.bind)));
    this.len = this.seg.map((s) => s.length());
    // never demand more clearance than the bind pose has
    this.rad = rad.map((r, i) => Math.min(r, Math.max(0.005, bones[i].userData.bind.y + this.seg[i].y - 0.006)));
  }
  /** M: model matrix of the parent. Bends joints up out of the floor; `limp` lets them sag under gravity. */
  solve(M, floor = 0, limp = 0) {
    M.decompose(_p, _pq, _sc); let s = _sc.y;
    _p.copy(this.b[0].position).applyMatrix4(M);
    for (let i = 0; i < this.b.length; i++) {
      const b = this.b[i]; s *= b.scale.y;
      _q.copy(_pq).multiply(b.quaternion);
      _v.copy(this.seg[i]).multiplyScalar(s).applyQuaternion(_q);
      const L = this.len[i] * s, minY = floor + this.rad[i] * s;
      _ax.copy(_v).normalize(); _w.copy(_ax);
      let fix = false;
      if (limp > 0) { _w.y -= limp; _w.normalize(); fix = true; }
      let need = minY - _p.y;
      if (this.bulge[i]) need = Math.max(need, (floor + this.bulge[i] * s - _p.y) * 2);
      if (_w.y * L < need && L > 1e-5) {
        const dy = clamp(need, -L, L), h = Math.sqrt(Math.max(0, L * L - dy * dy));
        let hx = _w.x, hz = _w.z, hl = Math.hypot(hx, hz);
        if (hl < 1e-4) { hx = 0; hz = 1; hl = 1; }
        _w.set((hx / hl) * h, dy, (hz / hl) * h).normalize(); fix = true;
      }
      if (fix) {
        _q.premultiply(_fx.setFromUnitVectors(_ax, _w));
        b.quaternion.copy(_pq).invert().multiply(_q);
        _v.copy(this.seg[i]).multiplyScalar(s).applyQuaternion(_q);
      }
      _p.add(_v); _pq.copy(_q);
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
  const { sculpt, ...mod } = creature({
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
  // `sculpt` is withheld so that tools/bake/kit.mjs --all skips these species.
  return { ...mod, skeleton: sculpt };
}

const _o1 = new THREE.Vector3(), _o2 = new THREE.Vector3();
/** Shift `bone` so its rotation happens about the bind-space point `at` (weight w). */
export function pivotAbout(bone, at, w = 1) {
  if (w <= 0) return;
  _o1.set(at[0], at[1], at[2]).sub(bone.userData.bind); _o2.copy(_o1).applyQuaternion(bone.quaternion);
  bone.position.addScaledVector(_o1.sub(_o2), w);
}

/** Soften the crease where separate soft parts meet by blending normals of nearby vertices. */
export function softenSeams(G, groups, radius = 0.04, amt = 0.8) {
  const cell = new Map(), key = (x, y, z) => `${x},${y},${z}`, P = G.pos, owner = new Int32Array(G.n).fill(-1);
  groups.forEach((g, gi) => { for (let i = g.base; i < g.end; i++) { owner[i] = gi; const k = key(Math.floor(P[i * 3] / radius), Math.floor(P[i * 3 + 1] / radius), Math.floor(P[i * 3 + 2] / radius)); let c = cell.get(k); if (!c) cell.set(k, (c = [])); c.push(i); } });
  const out = G.nor.slice();
  for (const g of groups) for (let i = g.base; i < g.end; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], cx = Math.floor(x / radius), cy = Math.floor(y / radius), cz = Math.floor(z / radius);
    let ax = 0, ay = 0, az = 0, wsum = 0, near = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const L = cell.get(key(cx + a, cy + b, cz + c)); if (!L) continue;
      for (const j of L) {
        if (owner[j] === owner[i]) continue;
        const d = Math.hypot(P[j * 3] - x, P[j * 3 + 1] - y, P[j * 3 + 2] - z); if (d >= radius) continue;
        const w = (1 - d / radius) ** 2; ax += G.nor[j * 3] * w; ay += G.nor[j * 3 + 1] * w; az += G.nor[j * 3 + 2] * w; wsum += w; near = Math.max(near, 1 - d / radius);
      }
    }
    if (wsum <= 0) continue;
    const l = Math.hypot(ax, ay, az) || 1, k = amt * near;
    const nx = G.nor[i * 3] + (ax / l) * k, ny = G.nor[i * 3 + 1] + (ay / l) * k, nz = G.nor[i * 3 + 2] + (az / l) * k, m = Math.hypot(nx, ny, nz) || 1;
    out[i * 3] = nx / m; out[i * 3 + 1] = ny / m; out[i * 3 + 2] = nz / m;
  }
  G.nor = out;
}
// ---------------------------------------------------------------- implicit bodies
const smin = (a, b, k) => { if (k <= 1e-5) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/**
 * A soft body described by blended implicit shapes, meshed offline by tools/bake/fossils-sdf.mjs.
 * Core shapes blend with each other. Limbs blend into the core but stay mostly separate from one another.
 * Each shape's `at(hit, p, n)` returns { w, d, ao, ln } for skinning and paint.
 */
export class Field {
  constructor(o = {}) { this.core = []; this.limbs = []; this.between = o.between ?? 0.012; this.soft = o.soft ?? 0.02; }
  add(s, o) { s.k = o.k ?? 0.05; s.kAt = o.kAt; s.at = o.at || (() => ({ w: o.w || 'head' })); (o.limb ? this.limbs : this.core).push(s); return this; }
  ball(c, r, o = {}) {
    const m = Math.min(...r);
    return this.add({ hit: { t: 0, sv: 0 }, d(x, y, z) {
      const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], e = (z - c[2]) / r[2];
      const k0 = Math.hypot(a, b, e), k1 = Math.hypot(a / r[0], b / r[1], e / r[2]);
      return k1 < 1e-6 ? -m : (k0 * (k0 - 1)) / k1;
    } }, o);
  }
  /** Swept tube with an elliptical section: w(t) across, h(t) along `up`. */
  tube(pts, o) {
    const c = new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal'), n = o.n || 32, S = [];
    let up = V(o.up || [0, 1, 0]).normalize(), R = 0;
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let j = 0; j <= n; j++) {
      const t = j / n, C = c.getPointAt(t), T = c.getTangentAt(Math.min(0.9999, t));
      const X = new THREE.Vector3().crossVectors(up, T).normalize(), N = new THREE.Vector3().crossVectors(T, X); up = N.clone();
      const w = o.w(t), h = (o.h || o.w)(t); R = Math.max(R, w, h);
      S.push({ t, C: C.toArray(), X: X.toArray(), N: N.toArray(), w, h });
      C.toArray().forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); });
    }
    const seg = [];
    for (let j = 0; j < n; j++) { const A = S[j], B = S[j + 1], e = [0, 1, 2].map((i) => B.C[i] - A.C[i]); seg.push({ A, B, e, l2: e[0] ** 2 + e[1] ** 2 + e[2] ** 2 }); }
    const hit = { t: 0, sv: 0, cu: 0 };
    return this.add({ hit, d(x, y, z) {
      const bx = Math.max(lo[0] - x, 0, x - hi[0]), by = Math.max(lo[1] - y, 0, y - hi[1]), bz = Math.max(lo[2] - z, 0, z - hi[2]);
      const far = Math.hypot(bx, by, bz) - R; if (far > 0.12) return far;
      let best = 1e9;
      for (const { A, B, e, l2 } of seg) {
        const px = x - A.C[0], py = y - A.C[1], pz = z - A.C[2];
        const u = clamp((px * e[0] + py * e[1] + pz * e[2]) / l2, 0, 1);
        const qx = px - e[0] * u, qy = py - e[1] * u, qz = pz - e[2] * u;
        const w = A.w + (B.w - A.w) * u, h = A.h + (B.h - A.h) * u, rmax = Math.max(w, h);
        const l = Math.sqrt(qx * qx + qy * qy + qz * qz); if (l - rmax > best) continue;
        // interpolate the frame so the field stays continuous across joints
        const X0 = A.X[0] + (B.X[0] - A.X[0]) * u, X1 = A.X[1] + (B.X[1] - A.X[1]) * u, X2 = A.X[2] + (B.X[2] - A.X[2]) * u;
        const N0 = A.N[0] + (B.N[0] - A.N[0]) * u, N1 = A.N[1] + (B.N[1] - A.N[1]) * u, N2 = A.N[2] + (B.N[2] - A.N[2]) * u;
        const a = qx * X0 + qy * X1 + qz * X2, b = qx * N0 + qy * N1 + qz * N2;
        const al2 = Math.max(0, l * l - a * a - b * b), ra = Math.min(w, h);
        const k0 = Math.sqrt((a / w) ** 2 + (b / h) ** 2 + al2 / (ra * ra)), k1 = Math.sqrt((a / (w * w)) ** 2 + (b / (h * h)) ** 2 + al2 / ra ** 4);
        const d = k1 < 1e-6 ? -ra : (k0 * (k0 - 1)) / k1;
        if (d < best) { best = d; hit.t = A.t + (B.t - A.t) * u; hit.sv = clamp(b / h, -1, 1); hit.cu = clamp(a / w, -1, 1); }
      }
      return best;
    } }, o);
  }
  dist(x, y, z) {
    let c = 1e9; for (const s of this.core) c = smin(c, s.d(x, y, z), s.k);
    let l = 1e9, out = c;
    for (const s of this.limbs) {
      const d = s.d(x, y, z); l = smin(l, d, this.between);
      out = Math.min(out, smin(c, d, s.kAt ? s.kAt(s.hit.t) : s.k));
    }
    return Math.min(out, l);
  }
  attr(p, n) {
    const all = [...this.core, ...this.limbs].map((s) => ({ s, d: s.d(...p), hit: { ...s.hit } }));
    const dm = Math.min(...all.map((e) => e.d));
    const W = new Map(), D = new Array(8).fill(0); let tot = 0, ao = 0, ln = 0;
    for (const e of all) {
      const k = Math.exp(-(e.d - dm) / this.soft); if (k < 0.02) continue;
      const r = e.s.at(e.hit, p, n); tot += k;
      for (const [b, w] of typeof r.w === 'string' ? [[r.w, 1]] : r.w) W.set(b, (W.get(b) || 0) + w * k);
      (r.d || []).forEach((v, i) => (D[i] += v * k)); ao += (r.ao ?? 1) * k; ln += (r.ln ?? 1) * k;
    }
    return { w: [...W], d: D.map((v) => v / tot), ao: ao / tot, ln: ln / tot };
  }
}
