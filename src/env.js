import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, fbm, noise, smooth, glowTex, surface, clamp, prep } from './core.js';

let renderer;
const envCache = {};
export const setRenderer = (r) => (renderer = r);
export const wind = { value: 0 };

export const LOOKS_ENV = {
  day: [34, 125, 0xffe2b8, 4.2, 0xa9c0d8, 0.0016, 0.38, 0.55, 1],
  golden: [16, 120, 0xffc48a, 4.2, 0xc8b4a0, 0.0022, 0.35, 0.6, 1],
  misty: [40, 135, 0xfff0d8, 3.6, 0x8fae9c, 0.006, 0.5, 0.7, 1],
  dusk: [9, 35, 0xffa060, 4, 0xb88a88, 0.0025, 0.4, 0.7, 1],
};
export function daylight(scene, name = 'day', far = 160) {
  const [up, side, col, pow, haze, thick, clouds, shade, bright] = LOOKS_ENV[name];
  const dir = (e) => new THREE.Vector3().setFromSphericalCoords(1, ((90 - e) * Math.PI) / 180, ((180 - side) * Math.PI) / 180);
  let env = envCache[name];
  const sky = new Sky(), u = sky.material.uniforms;
  sky.scale.setScalar(4000); u.sunPosition.value.copy(dir(up)); u.cloudCoverage.value = clouds;
  sky.material.fragmentShader = sky.material.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );', `gl_FragColor = vec4( min( texColor * ${bright.toFixed(2)}, vec3( 3.0 ) ), 1.0 );`);
  sky.frustumCulled = false;
  if (!env) {
    const es = new THREE.Scene(); es.add(sky); u.showSunDisc.value = 0;
    // ground bounce
    const gb = new THREE.Mesh(new THREE.CircleGeometry(3000, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4a4a30, side: THREE.DoubleSide })); gb.position.y = -50; es.add(gb);
    const pm = new THREE.PMREMGenerator(renderer); env = envCache[name] = pm.fromScene(es, 0.02, 0.1, 9000).texture; pm.dispose(); u.showSunDisc.value = 1;
  }
  scene.environment = env; scene.environmentIntensity = shade; scene.add(sky);
  const sun = new SunLight(col, pow);
  sun.position.copy(dir(Math.max(up, 8))); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.far = far; sun.shadow.normalBias = 0.04; scene.add(sun);
  scene.fog = new THREE.FogExp2(haze, thick);
  return { sky, sun, dir: dir(up) };
}
export function indoorLight(scene, top, bottom, intensity = 1, bg = 0x120e0c) {
  const key = 'i' + top + bottom;
  if (!envCache[key]) {
    const es = new THREE.Scene();
    const g = new THREE.SphereGeometry(20, 16, 12); const p = g.attributes.position, c = [];
    const a = new THREE.Color(top), b = new THREE.Color(bottom);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 20; const col = b.clone().lerp(a, smooth(-0.4, 0.8, y)).multiplyScalar(y > 0.85 ? 3 : 1); c.push(col.r, col.g, col.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    es.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const pm = new THREE.PMREMGenerator(renderer); envCache[key] = pm.fromScene(es, 0.04).texture; pm.dispose();
  }
  scene.environment = envCache[key]; scene.environmentIntensity = intensity; scene.background = new THREE.Color(bg);
  const L = new THREE.DirectionalLight(top, 2.2); L.position.set(6, 14, 8); L.castShadow = true; L.shadow.mapSize.set(2048, 2048);
  Object.assign(L.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 }); L.shadow.bias = -0.0005; L.shadow.normalBias = 0.03;
  scene.add(L); return L;
}
export function pointLight(scene, col, i, d, x, y, z) { const l = new THREE.PointLight(col, i, d, 1.6); l.position.set(x, y, z); scene.add(l); return l; }

// ---------- mountains ----------
export function mountains(scene, cx, cz, R = 700, H = 220, tint = 0x4a5a48, layers = 3, openSouth = false) {
  for (let L = 0; L < layers; L++) {
  // distant ranges get their own aerial haze instead of the scene's close fog
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, fog: false, emissive: scene.fog ? scene.fog.color.clone() : new THREE.Color(0x8899aa), emissiveIntensity: 0.25 + L * 0.15 });
  const haze = scene.fog ? scene.fog.color.clone() : new THREE.Color(0x8899aa);
    const seg = 480, rows = 14, pos = [], col = [], idx = [];
    const r0 = R * (1 + L * 0.37), h0 = H * (0.7 + L * 0.35);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const ridgeN = fbm(ca * 3 + L * 10, sa * 3 + L * 4, 5);
      const peak = Math.pow(clamp((ridgeN - 0.25) * 2, 0.05, 1.3), 1.3) * (openSouth ? 1 - smooth(0.3, 0.8, sa) * 1.2 : 1);
      for (let j = 0; j <= rows; j++) {
        const v = j / rows;
        const prof = Math.sin(Math.min(1, v * 0.85) * Math.PI * 0.75) ;
        const gully = 1 - Math.abs(noise(ca * 40 + L * 3 + v, sa * 40 + v * 1.5) * 2 - 1);
        const rough = fbm(ca * 18 + v * 2, sa * 18 + v * 3 + L, 3);
        const y = h0 * peak * prof * (0.75 + rough * 0.6) - gully * h0 * 0.12 * prof - 20 * (R / 700);
        const r = r0 + (v * 260 + (rough - 0.5) * 80) * (R / 700);
        pos.push(cx + ca * r, y, cz + sa * r);
        const snow = smooth(0.62, 0.8, y / h0 + (rough - 0.5) * 0.4);
        const c = new THREE.Color(tint).lerp(new THREE.Color(0x6e665e), smooth(0.15, 0.45, y / h0)).lerp(new THREE.Color(0x8a8fa0), L * 0.25).lerp(new THREE.Color(0xdfe6ee), snow * 0.9).multiplyScalar(0.75 + gully * 0.35).lerp(haze, 0.15 + L * 0.18 + (1 - smooth(0, 0.3, y / h0)) * 0.3);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rows; j++) { const a = i * (rows + 1) + j, b = a + rows + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(5) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
    const m = new THREE.Mesh(g, mat); scene.add(m);
  }
}

// ---------- water ----------
export function waterMat(deep = 0x0b4a6a, shallow = 0x2a9aa8) {
  return new THREE.ShaderMaterial({
    transparent: true, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 }, deep: { value: new THREE.Color(deep) }, shallow: { value: new THREE.Color(shallow) } }]),
    vertexShader: `varying vec3 vW;
    #include <fog_pars_vertex>
    void main(){ vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
    fragmentShader: `uniform float time; uniform vec3 deep; uniform vec3 shallow; varying vec3 vW;
    #include <common>
    #include <fog_pars_fragment>
    float hh(vec2 p){ return sin(p.x*1.7+time*1.1+sin(p.y*1.3))*.5+sin(p.y*2.3-time*1.3+p.x*.7)*.3+sin((p.x+p.y)*5.1+time*2.)*.12+sin((p.x-p.y*1.3)*8.3-time*2.4)*.08; }
    void main(){ vec2 p=vW.xz*1.3; float e=.08; float h=hh(p);
      vec3 n=normalize(vec3((h-hh(p+vec2(e,0.)))*.9,1.,(h-hh(p+vec2(0.,e)))*.9));
      vec3 v=normalize(cameraPosition-vW); float f=pow(1.-max(dot(n,v),0.),4.);
      vec3 c=mix(deep,shallow,.35+.3*h); c=mix(c,vec3(.55,.7,.9),f*.75+.05);
      vec3 L=normalize(vec3(.6,.5,.5)); float s=pow(max(dot(reflect(-v,n),L),0.),180.); c+=vec3(1.,.9,.7)*s*5.;
      gl_FragColor=vec4(c,.88+f*.12);
      #include <fog_fragment>
    }`,
  });
}

function sway(mat, amt, key) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uWind = wind;
    s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 wp = instanceMatrix[3].xyz;
      #else
      vec3 wp = vec3(0.);
      #endif
      float sw = max(position.y,0.)*${amt.toFixed(4)};
      float g = sin(uWind*1.8+wp.x*.35+wp.z*.27)+.4*sin(uWind*4.3+wp.x*1.3+position.x*3.);
      transformed.x += g*sw; transformed.z += g*sw*.5;`);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

// ---------- vegetation ----------
let VEG;
function veg() {
  if (VEG) return VEG;
  const R = rng(7);
  // grass tufts
  const tuft = (n, h, w, spread, dark, light) => {
    const pos = [], col = [], nor = [];
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28, d = R() * spread, x = Math.cos(a) * d, z = Math.sin(a) * d, hh = h * (0.6 + R() * 0.5), fa = R() * 6.28;
      const px = Math.cos(fa) * w, pz = Math.sin(fa) * w, lx = (x) * 0.6 + (R() - 0.5) * 0.2, lz = z * 0.6 + (R() - 0.5) * 0.2;
      const P = (t, s) => [x + px * s * (1 - t) + lx * t * t, hh * t, z + pz * s * (1 - t) + lz * t * t];
      const segs = [[0, -1], [0, 1], [0.55, -1], [0.55, 1], [1, 0]];
      for (const k of [0, 1, 2, 2, 1, 3, 2, 3, 4]) { const [t, s] = segs[k]; pos.push(...P(t, s)); const c = new THREE.Color(dark).lerp(new THREE.Color(light), t); col.push(c.r, c.g, c.b); nor.push(0, 1, 0); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return g;
  };
  const grassMat = sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 }), 0.16, 'grass');
  // keep up normals on back faces
  const prev = grassMat.onBeforeCompile;
  grassMat.onBeforeCompile = (s) => { prev(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); };

  // flower
  const fl = [prep(new THREE.CylinderGeometry(0.012, 0.012, 0.35, 3), 0x3a6a2a, 0, 0.17, 0)];
  for (let i = 0; i < 5; i++) fl.push(prep(new THREE.CircleGeometry(0.05, 5).rotateX(-Math.PI / 2), 0xffffff, Math.cos(i * 1.256) * 0.05, 0.36, Math.sin(i * 1.256) * 0.05));
  fl.push(prep(new THREE.OctahedronGeometry(0.03), 0xffc020, 0, 0.37, 0));
  const flower = mergeGeometries(fl); flower.attributes.normal.array.fill(0); for (let i = 1; i < flower.attributes.normal.array.length; i += 3) flower.attributes.normal.array[i] = 1;

  const rock = new THREE.IcosahedronGeometry(1, 2); const rp = rock.attributes.position;
  for (let i = 0; i < rp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(rp, i); const k = 0.75 + fbm(v.x * 1.8 + v.y, v.z * 1.8 + v.y * 0.7) * 0.6; v.multiplyScalar(k); v.y *= 0.65; rp.setXYZ(i, v.x, v.y, v.z); }
  rock.computeVertexNormals();

  // broadleaf tree
  const tree = (seed, pine) => {
    const r = rng(seed), trunk = [], leaves = [], cards = [];
    const branch = (a, b, r0, r1) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); const g = new THREE.CylinderGeometry(r1, r0, d.length(), 6, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); const m = A.lerp(B, 0.5); trunk.push(prep(g, 0x8a6a50, m.x, m.y, m.z, { uv: 1.5 })); };
    const clump = (c, s, top) => {
      const g = new THREE.IcosahedronGeometry(s * 0.8, 1); g.scale(1, 0.8, 1);
      const p = prep(g, 0xffffff, c.x, c.y, c.z); const ca = p.attributes.color, na = p.attributes.position;
      for (let i = 0; i < na.count; i++) { const k = 0.35 + 0.5 * clamp((na.getY(i) - c.y) / s * 0.5 + 0.5, 0, 1); ca.setXYZ(i, k * 0.8, k * 0.8, k * 0.8); }
      leaves.push(p);
      for (let i = 0; i < (pine ? 4 : 16); i++) {
        const d = new THREE.Vector3(r() - 0.5, r() - 0.4, r() - 0.5).normalize();
        const q = new THREE.PlaneGeometry(s * 1.5, s * 1.5); q.rotateZ(r() * 6); q.rotateX((r() - 0.5) * 2); q.rotateY(Math.atan2(d.x, d.z) + (r() - 0.5));
        q.translate(c.x + d.x * s * 0.6, c.y + d.y * s * 0.45, c.z + d.z * s * 0.6);
        const cc = [], k = 0.5 + 0.55 * clamp(d.y * 0.5 + 0.5, 0, 1) * (0.8 + top * 0.3) ;
        for (let j = 0; j < 4; j++) { const nn = new THREE.Vector3(d.x * 0.7, d.y * 0.5 + 0.6, d.z * 0.7).normalize(); q.attributes.normal.setXYZ(j, nn.x, nn.y, nn.z); cc.push(k, k, k * 0.95); }
        q.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); cards.push(q);
      }
    };
    if (pine) {
      branch([0, -0.5, 0], [0, 9, 0], 0.35, 0.05);
      for (let i = 0; i < 7; i++) { const y = 2.5 + i * 1.05, rad = 2.4 - i * 0.3; const n = i > 4 ? 3 : 4; for (let j = 0; j < n; j++) { const a = j / n * 6.28 + i; clump(new THREE.Vector3(Math.cos(a) * rad * 0.55, y - 0.2 + r() * 0.2, Math.sin(a) * rad * 0.55), rad * 0.55 + 0.25, i / 7); } }
      clump(new THREE.Vector3(0, 10, 0), 0.5, 1);
    } else {
      branch([0, -0.5, 0], [0.1, 3.2, 0], 0.4, 0.26);
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * 0.5, d = 1.4 + r() * 1.1, y = 4.2 + r() * 1.6; const e = [Math.cos(a) * d, y, Math.sin(a) * d]; branch([0.1, 2.6 + r() * 0.6, 0], e, 0.17, 0.07); clump(new THREE.Vector3(...e), 1.3 + r() * 0.5, 0.5); }
      clump(new THREE.Vector3(0, 6.2, 0), 1.7, 1);
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(); branch([0, 0.4, 0], [Math.cos(a) * 0.7, -0.2, Math.sin(a) * 0.7], 0.2, 0.08); }
    }
    const lg = mergeGeometries(leaves); lg.deleteAttribute('uv');
    // low-poly stand-in for distant trees
    const lod = [];
    const blob = (x, y, z, s, sy) => { const q = prep(new THREE.IcosahedronGeometry(1, pine ? 0 : 1), 0xffffff, x, y, z, { sx: s, sy, sz: s }); q.deleteAttribute('uv'); const a = q.attributes.position; for (let i = 0; i < a.count; i++) { const k = 0.45 + 0.6 * clamp((a.getY(i) - 2) / 7, 0, 1); q.attributes.color.setXYZ(i, k, k, k); } lod.push(q); };
    if (pine) { blob(0, 3.8, 0, 2.4, 1.8); blob(0, 6, 0, 1.8, 1.8); blob(0, 8.2, 0, 1.1, 2); } else { blob(0, 5.8, 0, 2.6, 2.1); blob(1.4, 4.8, 0.6, 1.8, 1.5); blob(-1.2, 4.8, -0.8, 1.8, 1.5); }
    return { trunk: mergeGeometries(trunk), core: lg, cards: mergeGeometries(cards), lod: mergeGeometries(lod) };
  };
  const cardMat = sway(new THREE.MeshStandardMaterial({ map: glowTex('foliage'), alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.85 }), 0.012, 'leafc');
  const p2 = cardMat.onBeforeCompile; cardMat.onBeforeCompile = (s) => { p2(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); };
  const bush = (() => { const arr = []; for (let i = 0; i < 6; i++) { const g = new THREE.IcosahedronGeometry(0.45, 1); const p = prep(g, 0xffffff, (R() - 0.5) * 0.9, 0.35 + R() * 0.2, (R() - 0.5) * 0.9); const a = p.attributes.position; for (let j = 0; j < a.count; j++) { const k = 0.4 + 0.7 * clamp(a.getY(j), 0, 1); p.attributes.color.setXYZ(j, k, k, k); } arr.push(p); } const bc = []; for (let i = 0; i < 12; i++) { const q = new THREE.PlaneGeometry(1.3, 1.1); q.rotateX((R() - 0.5) * 1.5); q.rotateY(R() * 6); q.translate((R() - 0.5) * 0.8, 0.5, (R() - 0.5) * 0.8); const c = []; for (let j = 0; j < 4; j++) { c.push(1, 1, 1); q.attributes.normal.setXYZ(j, 0, 1, 0); } q.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); bc.push(q); } return { core: mergeGeometries(arr), cards: mergeGeometries(bc) }; })();
  VEG = {
    grass: tuft(7, 0.45, 0.035, 0.35, 0x24401a, 0x8aa84a), tall: tuft(12, 1.05, 0.07, 0.4, 0x143418, 0x6fae3a), flower, rock, grassMat,
    flowerMat: sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), 0.15, 'flower'),
    rockMat: new THREE.MeshStandardMaterial({ ...surface('rock', 3), color: 0xffffff, roughness: 1, flatShading: true }),
    trunkMat: new THREE.MeshStandardMaterial({ ...surface('bark', 3), vertexColors: true, roughness: 1 }),
    coreMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }),
    cardMat, trees: [tree(1), tree(2), tree(3, true)], bush,
  };
  return VEG;
}

const _o = new THREE.Object3D(), _c = new THREE.Color();
export function inst(parent, geo, mat, list, shadow = false, cull = true) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((it, i) => { _o.position.set(it.x, it.y, it.z); _o.rotation.set(it.rx || 0, it.r || 0, 0); _o.scale.set(it.s || 1, (it.sy || 1) * (it.s || 1), it.s || 1); _o.updateMatrix(); m.setMatrixAt(i, _o.matrix); m.setColorAt(i, _c.set(it.c ?? 0xffffff)); });
  m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); m.frustumCulled = cull; parent.add(m); return m;
}
// chunk instancing so off-screen vegetation is culled
export function chunked(parent, list, size, fn) { const ch = {}; for (const it of list) (ch[Math.floor(it.x / size) + ',' + Math.floor(it.z / size)] ||= []).push(it); return Object.values(ch).map((l) => { const g = new THREE.Group(); parent.add(g); fn(g, l); const cx = l.reduce((s, i) => s + i.x, 0) / l.length, cz = l.reduce((s, i) => s + i.z, 0) / l.length; g.userData.c = new THREE.Vector3(cx, 0, cz); return g; }); }
const tint = (c, r, v = 0.04) => new THREE.Color(c).offsetHSL((r() - 0.5) * v, (r() - 0.5) * 0.1, (r() - 0.5) * 0.08).getHex();

export class Foliage {
  constructor(seed = 1) { this.r = rng(seed); this.L = { grass: [], tall: [], flower: [], rock: [], bush: [], t0: [], t1: [], t2: [] }; }
  add(k, x, y, z, s = 1, c) {
    const r = this.r; const def = { grass: 0xffffff, tall: 0xffffff, flower: [0xffffff, 0xff5a6a, 0xffc830, 0xb080ff, 0xff8ac0][Math.floor(r() * 5)], rock: 0x9a9288, bush: 0x4a7a2a, tree: 0x5a8a30, pine: 0x2f5a34, autumn: 0xd07a28, cherry: 0xf0a0c0 }[k];
    const key = k === 'pine' ? 't2' : ['tree', 'autumn', 'cherry'].includes(k) ? (r() < 0.5 ? 't0' : 't1') : k;
    const col = c ?? def; const it = { x, y, z, s, r: r() * 6.28, c: col === 0xffffff ? _c.setScalar(0.8 + r() * 0.35).getHex() : tint(col, r) };
    if (k === 'rock') { it.rx = (r() - 0.5) * 0.6; }
    this.L[key].push(it); return it;
  }
  build(parent) {
    const V = veg(); this.near = []; this.mid = []; this.far = []; this.mid2 = [];
    this.near.push(...chunked(parent, this.L.grass, 40, (g, l) => inst(g, V.grass, V.grassMat, l)));
    this.near.push(...chunked(parent, this.L.flower, 40, (g, l) => inst(g, V.flower, V.flowerMat, l)));
    this.mid.push(...chunked(parent, this.L.tall, 40, (g, l) => inst(g, V.tall, V.grassMat, l)));
    this.mid.push(...chunked(parent, this.L.rock, 60, (g, l) => inst(g, V.rock, V.rockMat, l, true)));
    this.mid.push(...chunked(parent, this.L.bush, 60, (g, l) => { inst(g, V.bush.core, V.coreMat, l, true); inst(g, V.bush.cards, V.cardMat, l.map((i) => ({ ...i, c: _c.set(i.c).multiplyScalar(1.1).getHex() })), true); }));
    for (let i = 0; i < 3; i++) this.far.push(...chunked(parent, this.L['t' + i], 48, (g, l) => { const T = V.trees[i]; const hi = new THREE.Group(), lo = new THREE.Group(); g.add(hi, lo); g.userData.hi = hi; g.userData.lo = lo; inst(hi, T.trunk, V.trunkMat, l, true); inst(hi, T.core, V.coreMat, l, true); inst(hi, T.cards, V.cardMat, l.map((it) => ({ ...it, c: _c.set(it.c).multiplyScalar(1.25).getHex() })), true); inst(lo, T.lod, V.coreMat, l.map((it) => ({ ...it, c: _c.set(it.c).multiplyScalar(0.9).getHex() }))); lo.visible = false; }));
  }
  cull(p, k = 1) { const d = (g) => Math.hypot(g.userData.c.x - p.x, g.userData.c.z - p.z); for (const g of this.near) g.visible = d(g) < 75 * k; for (const g of this.mid) g.visible = d(g) < 120 * k; for (const g of this.far) { const v = d(g); g.userData.hi.visible = v < 85 * k; g.userData.lo.visible = v >= 85 * k && v < 420; } }
}
export const vegLib = veg;
