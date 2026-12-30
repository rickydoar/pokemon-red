import * as THREE from 'three';

import { clamp, lerp, smooth, damp, angDiff, rand, clock } from '../../../core.js';
import { shader } from '../../../hd/shared.js';
import { COMMON } from '../../../hd/water/surface-glsl.js';
import { TAU, FX, mix, geo, loft, skinMesh, seg, count } from './kit.js';
import { fxOf, splash, PREMULT } from './fx.js';

// The surf mount: a gentle, long-necked sea creature with a knobbed shell, and the wake it leaves.

const BLUE = 0x5aa8e8, BLUE2 = 0x4a92dc, CREAM = 0xf8e8bc, CREAM2 = 0xe6cc9c, SHELL = 0xc8c4cc, SHELL2 = 0xaaa6b4, KNOB = 0xd0ccd6;
/** Waterline sits this far above the mount's origin. */
export const WATERLINE = 0.15;
/** Where the rider sits. */
export const SEAT = { y: 1.12, z: 0.12 };
const NECK = [0, 0.42, 1.0], HEAD = [0, 1.12, 0.62];

function body(K) {
  K.mat(BLUE, 'plain', FX.gloss);
  // hull: tail to chest. a = 0 on top
  loft(K, [[0, 0.2, -1.95, 0.02, 0.02], [0, 0.2, -1.7, 0.3, 0.2], [0, 0.22, -1.1, 0.78, 0.42], [0, 0.25, -0.2, 1.0, 0.52], [0, 0.28, 0.6, 0.95, 0.52], [0, 0.34, 1.12, 0.64, 0.46], [0, 0.42, 1.42, 0.28, 0.26], [0, 0.44, 1.5, 0.02, 0.02]], {
    n: seg(26, 14), m: seg(28, 16),
    col: (t, a) => { const d = Math.abs(a - Math.PI) / Math.PI, edge = lerp(0.3, 0.6, smooth(0.55, 0.95, t)); const k = 1 - smooth(edge - 0.04, edge + 0.04, d); return mix(mix(BLUE2, BLUE, smooth(0.3, 0.9, d)), CREAM, k); },
  });
  // shell: a broad dome whose crown narrows into a saddle the rider can straddle
  K.mat(SHELL, 'plain');
  const sx = 1.04, sz = 1.2, y0 = 0.44, z0 = -0.22;
  const H = (x, z) => {
    const r2 = (x / sx) ** 2 + ((z - z0) / sz) ** 2, dome = 0.46 * Math.pow(Math.max(0, 1 - r2), 0.55);
    const ridge = 0.2 * Math.exp(-((x / 0.36) ** 2) - (((z - SEAT.z + 0.1) / 0.7) ** 2));
    return y0 + dome + ridge * smooth(1, 0.6, r2);
  };
  K.grid(seg(36, 18), seg(14, 8), (u, v) => {
    const a = u * TAU, r = 1 - v * 0.995, sc = 1 + 0.03 * Math.cos(a * 10) * r * r * r;
    const x = Math.cos(a) * r * sx, z = z0 + Math.sin(a) * r * sz;
    return [x * sc, H(x, z), z0 + (z - z0) * sc, 0.85 + 0.2 * v];
  }, { col: (u, v) => mix(SHELL2, SHELL, smooth(0, 0.5, v)), n: (p, n) => (n[1] < 0 ? [-n[0], -n[1], -n[2]] : n) });
  const rim = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; rim.push([Math.cos(a) * sx, y0 + 0.02, z0 + Math.sin(a) * sz]); }
  K.mat(SHELL2, 'plain'); K.tube(rim, 0.08, seg(8, 5));
  // knobs ring the saddle, leaving the flanks beside the rider clear
  const knob = (a, r, h, w) => {
    const x = Math.cos(a) * r * sx, z = z0 + Math.sin(a) * r * sz;
    K.push(x, H(x, z) - 0.05, z, Math.atan2(Math.cos(a), Math.sin(a)), r * 0.85);
    K.mat(KNOB, 'plain'); K.lathe(0, 0, 0, [[w, -0.05, 0.8], [w * 0.9, h * 0.35, 0.95], [w * 0.58, h * 0.78], [w * 0.28, h * 0.97, 1.06], [0, h, 1.08]], seg(10, 6), { crease: 0 });
    K.pop();
  };
  for (let i = 0; i < 7; i++) knob(Math.PI + 0.15 + (i / 6) * (Math.PI - 0.3), 0.8, 0.24 + (i % 2) * 0.05, 0.15);
  for (const a of [-Math.PI / 2, -Math.PI / 2 - 0.75, -Math.PI / 2 + 0.75]) knob(a, 0.52, 0.26, 0.16);
  // a grip knob in front of the rider
  knob(Math.PI / 2, 0.66, 0.16, 0.11);
}

function neck(K) {
  K.mat(BLUE, 'plain', FX.gloss);
  loft(K, [[0, -0.25, -0.25, 0.5, 0.45], [0, 0.05, 0.14, 0.42, 0.4], [0, 0.42, 0.44, 0.31, 0.31], [0, 0.8, 0.58, 0.25, 0.26], [0, HEAD[1], HEAD[2], 0.23, 0.24], [0, HEAD[1] + 0.15, HEAD[2] + 0.02, 0.1, 0.1]], {
    n: seg(24, 12), m: seg(22, 12),
    col: (t, a) => { const d = Math.abs(a - Math.PI) / Math.PI, k = 1 - smooth(0.3, 0.36, d); return mix(BLUE, mix(CREAM, CREAM2, (t * 7) % 1 < 0.18 ? 0.8 : 0), k); },
  });
}

function head(K) {
  K.mat(BLUE, 'plain', FX.gloss);
  loft(K, [[0, 0.02, -0.38, 0.02, 0.02], [0, 0.04, -0.3, 0.25, 0.25], [0, 0.07, -0.06, 0.38, 0.36], [0, 0.04, 0.18, 0.37, 0.33], [0, -0.03, 0.38, 0.31, 0.25], [0, -0.07, 0.52, 0.24, 0.18], [0, -0.08, 0.61, 0.12, 0.09], [0, -0.08, 0.63, 0.01, 0.01]], {
    n: seg(20, 12), m: seg(26, 14),
    col: (t, a) => { const d = Math.abs(a - Math.PI) / Math.PI, edge = lerp(0.3, 0.36, smooth(0.3, 0.7, t)); return mix(BLUE, CREAM, 1 - smooth(edge - 0.03, edge + 0.03, d)); },
  });
  K.mat(BLUE, 'plain', FX.gloss); K.push(0, 0.36, 0.14, 0, 0.3); K.lathe(0, 0, 0, [[0.1, -0.06], [0.075, 0.08], [0.035, 0.18], [0, 0.21]], 10, { crease: 0 }); K.pop();
  for (const s of [-1, 1]) {
    // curled ear
    K.mat(BLUE2, 'plain', FX.gloss);
    const pts = [[s * 0.2, 0.12, -0.1]];
    for (let i = 0; i <= 16; i++) { const t = i / 16, a = 2.2 - t * 5.4, r = 0.16 * (1 - t * 0.65); pts.push([s * (0.3 + t * 0.14), 0.24 + Math.sin(a) * r, -0.16 + Math.cos(a) * r]); }
    K.tube(pts, (t) => 0.085 * (1 - t * 0.55), 8, { cap: true });
    // eye
    K.push(s * 0.285, 0.1, 0.27, s * 0.85, -0.12, 0);
    K.mat(0x1e1a2c, 'plain', FX.gloss); K.ball(0, 0, 0.0, 0.095, 0.13, 0.06, 14, 10, { ao: 0 });
    K.mat(0x6a4048, 'plain'); K.ball(0, -0.05, 0.035, 0.06, 0.055, 0.03, 10, 6, { ao: 0 });
    K.mat(0xffffff, 'plain', FX.glow); K.ball(0.025, 0.05, 0.055, 0.034, 0.04, 0.015, 8, 6, { ao: 0 }); K.ball(-0.03, -0.045, 0.062, 0.016, 0.016, 0.01, 6, 4, { ao: 0 });
    K.pop();
    K.mat(0x2a4a80, 'plain'); K.ball(s * 0.075, 0.04, 0.575, 0.016, 0.012, 0.016, 6, 4);
  }
  K.mat(0x5a3a48, 'plain');
  K.tube([[-0.285, -0.1, 0.36], [-0.24, -0.15, 0.47], [-0.12, -0.17, 0.585], [0, -0.172, 0.612], [0.12, -0.17, 0.585], [0.24, -0.15, 0.47], [0.285, -0.1, 0.36]], 0.013, 5);
}

function flipper(K, len, w) {
  // extends along +X, sweeping back
  K.mat(BLUE, 'plain', FX.gloss);
  loft(K, [[-0.1, 0, 0, w * 0.6, 0.12], [len * 0.25, 0.02, -0.02, w, 0.11], [len * 0.6, 0, -0.15, w * 0.95, 0.08], [len * 0.9, -0.03, -0.32, w * 0.5, 0.05], [len, -0.04, -0.4, 0.02, 0.01]], {
    n: seg(12, 7), m: seg(12, 8), side: [0, 0, -1],
    col: (t, a) => mix(mix(BLUE, BLUE2, t * 0.6), 0x8cc4f0, smooth(0.2, -0.4, Math.cos(a))),
  });
}

// ---------- swell ----------
const WAVES = [[-0.287, -0.958, 23, 0.26], [0.371, -0.929, 14.3, 0.15], [-0.707, -0.707, 9.1, 0.08], [0.6, -0.8, 37, 0.16]];
const seas = new WeakMap();
/** Reads the open-sea swell of a water surface so riders and wakes follow it. */
export function seaOf(water) {
  if (!water?.object) return null;
  if (seas.has(water)) return seas.get(water);
  let S = null;
  const m = water.object.getObjectByName?.('water-surface'), mat = m?.material, u = mat?.userData?.u;
  if (u?.uWData?.value?.image?.data && u.uFieldRect && /W_OPEN/.test(mat.customProgramCacheKey?.() || '')) {
    const img = u.uWData.value.image, R = u.uFieldRect.value, wy = u.uWaterY.value, H = u.uFieldH.value.image, sw = u.uSeaward.value;
    const half = THREE.DataUtils.fromHalfFloat;
    const at = (im, x, z, c, n) => { const i = clamp(Math.round(((x - R.x) / R.z) * (im.width - 1)), 0, im.width - 1), j = clamp(Math.round(((z - R.y) / R.w) * (im.height - 1)), 0, im.height - 1); return half(im.data[(j * im.width + i) * n + c]); };
    S = {
      u,
      mask(x, z) {
        const out = Math.max(R.x - x, x - R.x - R.z, R.y - z, z - R.y - R.w, 0);
        let depth = wy - at(H, x, z, 0, 1);
        if (out > 0) depth = depth < 1 ? 9 : lerp(depth, 9, smooth(0, 30, out));
        let k = at(img, x, z, 1, 4) * smooth(2.6, 6.5, depth) * smooth(8, 30, at(img, x, z, 0, 4));
        if (out > 0) k = lerp(k, sw.x * sw.x + sw.y * sw.y > 0.5 ? smooth(sw.z + 25, sw.z + 70, sw.x * x + sw.y * z) : 1, smooth(0, 40, out));
        return k;
      },
      height(x, z) {
        const k = S.mask(x, z); if (k < 0.002) return 0;
        let y = 0; const t = u.uT.value;
        for (const [dx, dz, len, amp] of WAVES) { const q = 6.2832 / len; y += amp * Math.sin(q * (dx * x + dz * z - Math.sqrt(9.8 / q) * 0.8 * t)); }
        return y * k;
      },
    };
  }
  seas.set(water, S);
  return S;
}

const SWELL = `vec3 lift(vec3 w){
#ifdef W_OPEN
  float outD = wOutside(w.xz); float depth = uWaterY-fieldH(w.xz);
  if (outD > 0.) depth = depth < 1. ? 9. : mix(depth, 9., smoothstep(0.,30.,outD));
  float m = wSwellMask(w.xz, depth, wData(w.xz), outD)*(1.-smoothstep(60.,130.,length(w.xz-cameraPosition.xz)));
  vec3 d, n; wSwell(w.xz, m, d, n); w += d;
#endif
  return w; }`;
const seaHead = (S) => (S ? COMMON('#define W_OPEN') : '');
const seaU = (S) => { if (!S) return {}; const o = {}; for (const k of ['uT', 'uWData', 'uWTexel', 'uWaveTex', 'uStrokeTex', 'uFoamTex', 'uBounds', 'uSeaward', 'uFieldH', 'uFieldA', 'uFieldB', 'uFieldC', 'uFieldRect', 'uFieldTexel', 'uWaterY']) o[k] = S.u[k]; return o; };

const FOAM_F = `varying vec2 vU; varying vec3 vW; varying float vA; uniform float uMode;
  vec3 foamLight(){ return clamp(uAmbSky*1.1 + uSunCol*.8, vec3(.5), vec3(1.3)); }
  void main(){
    float a;
    if (uMode < .5) {
      // wake: two spreading arms around a churned middle. vU.x across -1..1, vU.y metres along
      float x = abs(vU.x), age = 1.-vA;
      float n = texture2D(uNoise, vec2(vU.x*.35, vU.y*.07)).r, n2 = texture2D(uNoise, vec2(vU.x*.9+.3, vU.y*.22-uTime*.05)).b;
      float arm = smoothstep(.12, .0, abs(x - .78 + (n-.5)*.25));
      float arm2 = smoothstep(.08, .0, abs(x - .52 + (n-.5)*.3))*.5;
      float mid = smoothstep(.5, .05, x + (n-.5)*.3);
      float lace = smoothstep(.25+age*.5, .4+age*.5, (1.-n2)*.7 + n*.5);
      a = (max(arm, arm2)*(.3+.6*lace) + mid*lace*.7*smoothstep(.2,.7,vA)) * smoothstep(0., .5, vA) * smoothstep(1., .9, x);
    } else {
      // collar of foam around the hull
      vec2 p = vU; float r = length(p), an = atan(p.y, p.x);
      float n = texture2D(uNoise, vec2(an*.5, r*.6 - uTime*.12)).r, n2 = texture2D(uNoise, p*.9 + uTime*.04).b;
      float ring = smoothstep(.2, .0, abs(r - .66 + (n-.5)*.12));
      float wave = smoothstep(.06, .0, abs(r - (.62 + fract(uTime*.45)*.36))) * (1.-fract(uTime*.45));
      float bow = smoothstep(.3, 1., p.y) * smoothstep(.3, .0, abs(r-.7)) * vA;
      a = (ring*(.5+.5*smoothstep(.2,.6,1.-n2))*.75 + wave*.45 + bow*.8) * smoothstep(.5,.58,r) * smoothstep(1.,.9,r);
    }
    a = clamp(a, 0., 1.)*.75; if (a < .01) discard;
    vec3 c = hdDim(hdFog(vec3(.92,.98,1.)*foamLight(), vW));
    gl_FragColor = vec4(c*a, a);
  }`;

function foamMat(S, mode) {
  return shader({ ...PREMULT, uniforms: { ...seaU(S), uMode: { value: mode }, uA: { value: 0 } },
    vertexShader: `${seaHead(S)}${SWELL}
      attribute float aA; uniform float uA; uniform float uMode; varying vec2 vU; varying vec3 vW; varying float vA;
      void main(){ vU = uv; vA = uMode < .5 ? aA : uA; vec3 w = lift((modelMatrix*vec4(position,1.)).xyz); w.y += .06; vW = w; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: FOAM_F });
}

const N = 36, LIFE = 2.2;
function makeWake() {
  const pos = new Float32Array(N * 2 * 3), uv = new Float32Array(N * 2 * 2), al = new Float32Array(N * 2), idx = [];
  for (let i = 0; i < N - 1; i++) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  const g = new THREE.BufferGeometry();
  const P = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), T = new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage), Aa = new THREE.BufferAttribute(al, 1).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', P); g.setAttribute('uv', T); g.setAttribute('aA', Aa); g.setIndex(idx);
  const mesh = new THREE.Mesh(g); mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.userData.noReflect = true; mesh.visible = false; mesh.name = 'wake';
  const pts = []; let run = 0;
  return {
    mesh, pts,
    clear() { pts.length = 0; mesh.visible = false; },
    update(dt, x, y, z, yaw, sp, emit) {
      for (const p of pts) p.age += dt;
      while (pts.length && pts[pts.length - 1].age > LIFE) pts.pop();
      if (pts.length < 2) pts.length = 0;
      const k = clamp(sp / 8, 0, 1);
      if (emit && sp > 1) {
        if (!pts.length) { pts.push({ x, y, z, yaw, age: 0, k, s: run }); pts.push({ x, y, z, yaw, age: 0, k, s: run }); }
        const h = pts[1];
        const d = Math.hypot(x - h.x, z - h.z);
        if (d > 12) { this.clear(); return; }
        Object.assign(pts[0], { x, y, z, yaw, age: 0, k, s: h.s + d });
        if (d > 0.7) { run = h.s + d; pts.unshift({ ...pts[0] }); if (pts.length > N) pts.pop(); }
      }
      const n = pts.length; mesh.visible = n > 2; if (!mesh.visible) return;
      for (let i = 0; i < n; i++) {
        const p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)];
        let dx = o.x - q.x, dz = o.z - q.z; const l = Math.hypot(dx, dz);
        if (l < 1e-3) { dx = Math.sin(p.yaw); dz = Math.cos(p.yaw); } else { dx /= l; dz /= l; }
        const t = p.age / LIFE, w = 1.0 + p.age * (0.8 + p.k * 0.7), a = (1 - t) * (0.35 + 0.65 * p.k) * Math.min(1, i / 1.5 + 0.3);
        for (let s = 0; s < 2; s++) {
          const e = s ? 1 : -1, j = i * 2 + s;
          pos[j * 3] = p.x + dz * w * e; pos[j * 3 + 1] = p.y; pos[j * 3 + 2] = p.z - dx * w * e;
          uv[j * 2] = e; uv[j * 2 + 1] = p.s; al[j] = Math.max(0, a) * (i === n - 1 ? 0 : 1);
        }
      }
      g.setDrawRange(0, (n - 1) * 6); P.needsUpdate = T.needsUpdate = Aa.needsUpdate = true;
    },
  };
}

function collarGeo() {
  const g = new THREE.PlaneGeometry(2, 2, 6, 6).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i));
  g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(p.count), 1));
  return g;
}

/** Builds the creature alone. Returns its parts for animation. */
export function buildCreature() {
  const root = new THREE.Group(), hull = new THREE.Group(); root.add(hull);
  hull.add(skinMesh(geo('mount-body', body)));
  const nk = new THREE.Group(); nk.position.set(...NECK); hull.add(nk);
  nk.add(skinMesh(geo('mount-neck', neck)));
  const hd = new THREE.Group(); hd.position.set(...HEAD); nk.add(hd);
  hd.add(skinMesh(geo('mount-head', head)));
  const fins = [];
  for (const [z, len, w, x, ph] of [[0.55, 1.25, 0.36, 0.8, 0], [-0.95, 0.95, 0.3, 0.65, 1.6]]) for (const s of [-1, 1]) {
    const piv = new THREE.Group(), m = skinMesh(geo('mount-fin' + len, (K) => flipper(K, len, w)));
    piv.position.set(s * x, 0.2, z); piv.scale.x = s; piv.add(m); hull.add(piv); fins.push({ m, ph, s });
  }
  const st = { ph: 0, t: rand(10), look: 0, lookT: 0, want: 0 };
  return {
    root, hull, neck: nk, head: hd,
    animate(dt, go, lean, nod = 0) {
      st.t += dt; st.ph += dt * (1.8 + go * 4.2);
      for (const f of fins) { const a = st.ph + f.ph; f.m.rotation.set(Math.sin(a) * 0.25, Math.sin(a + 1) * (0.2 + go * 0.25) + go * 0.2, Math.cos(a) * (0.12 + go * 0.16) - 0.05); }
      if ((st.lookT -= dt) < 0) { st.lookT = rand(2, 5); st.want = rand() < 0.4 ? 0 : rand(-0.6, 0.6); }
      st.look = damp(st.look, st.want * (1 - go), 2.5, dt);
      nk.rotation.set(go * 0.16 + Math.sin(st.t * 1.7) * 0.03 + nod, lean * 0.25 + st.look * 0.4, -lean * 0.12);
      hd.rotation.set(-go * 0.14 + Math.sin(st.t * 1.7 + 1) * 0.04 + nod * 0.6, lean * 0.3 + st.look * 0.6, Math.sin(st.t * 1.1) * 0.04);
    },
  };
}

export function createMount() {
  const obj = new THREE.Group(); obj.name = 'mount';
  const C = buildCreature(); obj.add(C.root);
  const wake = makeWake();
  const collar = new THREE.Mesh(collarGeo()); collar.scale.set(1.75, 1, 2.75); collar.position.set(0, WATERLINE, -0.15); collar.renderOrder = 2; collar.userData.noReflect = true;
  obj.add(collar);
  let area = null, sea = null, go = 0, lean = 0, lastYaw = 0, ripT = 0, sprayT = 0, dipV = 0, dip = 0, nod = 0, rise = 1;
  const mats = new Map();

  const M = {
    obj, seat: SEAT.y, creature: C,
    get go() { return go; }, get lean() { return lean; }, get dip() { return dip; },
    /** 0 hidden below the surface .. 1 afloat. */
    set rise(v) { rise = v; }, get rise() { return rise; },
    attach(A, water = A.water) {
      if (area !== A || !collar.material?.uniforms) {
        area = A; sea = seaOf(water);
        let m = mats.get(sea); if (!m) mats.set(sea, (m = [foamMat(sea, 0), foamMat(sea, 1)]));
        wake.mesh.material = m[0]; collar.material = m[1];
        if (!A.travWake) { A.travWake = true; A.updaters.push((dt) => { if (area === A && !obj.visible && wake.pts.length) wake.update(dt, 0, 0, 0, 0, 0, false); }); }
      }
      A.scene.add(obj, wake.mesh); wake.clear();
      go = lean = dip = dipV = nod = 0; lastYaw = obj.rotation.y; M.water = water;
    },
    swell(x, z) { return sea ? sea.height(x, z) : 0; },
    /** A push downward, as when the rider lands. */
    kick(v = 1.6) { dipV -= v; nod = 0.25; },
    splash(power = 1) {
      const p = obj.position, fx = area && fxOf(area);
      if (fx) splash(fx, p.x, p.y + WATERLINE, p.z, power, 1.1);
      M.water?.ripple?.(p.x, p.z, 1.5 * power);
    },
    /** World position of the seat. */
    seatAt(out) { C.hull.updateMatrixWorld(true); return C.hull.localToWorld(out.set(0, SEAT.y, SEAT.z)); },
    update(dt, sp, A) {
      if (A && A !== area) M.attach(A);
      const yaw = obj.rotation.y, p = obj.position;
      go = damp(go, clamp(sp / 10, 0, 1), 4, dt);
      if (dt > 0) lean = damp(lean, clamp(angDiff(lastYaw, yaw) / dt / 3, -1, 1) * clamp(sp / 4, 0.2, 1), 6, dt);
      lastYaw = yaw;
      dipV += (-dip * 60 - dipV * 7) * dt; dip = clamp(dip + dipV * dt, -0.5, 0.3);
      nod = damp(nod, 0, 3, dt);
      const t = clock.t, under = 1 - rise;
      C.hull.position.y = Math.sin(t * 2.1) * 0.05 + dip - under * 2.6 + go * 0.06;
      C.hull.rotation.set(-go * 0.05 + Math.sin(t * 1.6) * 0.02 + dip * 0.2, 0, -lean * 0.16 + Math.sin(t * 1.3) * 0.025, 'YXZ');
      C.root.scale.setScalar(lerp(0.6, 1, smooth(0, 0.7, rise)));
      C.animate(dt, go, lean, nod);
      collar.visible = rise > 0.3; collar.material.uniforms.uA.value = go; collar.position.y = WATERLINE;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      wake.update(dt, p.x - fx * 1.2, p.y + WATERLINE - M.swell(p.x, p.z), p.z - fz * 1.2, yaw, sp, rise > 0.8);
      if ((ripT -= dt) <= 0 && rise > 0.8) { ripT = sp > 1 ? 0.3 : 1.6; M.water?.ripple?.(p.x - fx, p.z - fz, sp > 1 ? 0.9 : 0.5); }
      // spray off the bow
      if (sp > 3 && (sprayT -= dt) <= 0) {
        sprayT = 0.05 / Math.max(0.4, count(10) / 10);
        const F = area && fxOf(area);
        if (F) for (const s of [-1, 1]) {
          const bx = p.x + fx * 1.0 + fz * s * 0.8, bz = p.z + fz * 1.0 - fx * s * 0.8, v = rand(1, 2.2) * (0.5 + go);
          F.spawn('dust', bx, p.y + WATERLINE + 0.1, bz, { vx: fz * s * v + fx * sp * 0.5, vy: rand(1.2, 2.6) * (0.5 + go), vz: -fx * s * v + fz * sp * 0.5, g: 9, c: 0xeaf8ff, I: 1.15, s: rand(0.06, 0.13), s1: 0.04, a: 0.9, life: rand(0.35, 0.55), fin: 0, fout: 0.4 });
          if (rand() < 0.35) F.spawn('dust', bx, p.y + WATERLINE + 0.1, bz, { vx: fz * s * 1.2, vy: 0.3, vz: -fx * s * 1.2, drag: 3, c: 0xf4fcff, I: 1.1, s: 0.18, s1: 0.45, a: 0.6, life: 0.5, fout: 0.6 });
        }
      }
    },
  };
  return M;
}
