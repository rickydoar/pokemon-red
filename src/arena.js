import * as THREE from 'three';
import { Batch, worldMats, rng, fbm, smooth, surface, glowTex, G as GEO } from './core.js';
import { daylight, indoorLight, pointLight, mountains, waterMat, Foliage, wind, vegLib, inst, crystalMat } from './env.js';
import { particles, textPlane, Area, fountain } from './world.js';
import { addMat } from './fx.js';
import { buildArena, MORE_ARENAS, arenaReady, loadArena } from './hd/arenas/index.js';
import { reside } from './hd/gfx/residency.js';

// Arena layouts. Combatants stand on the Z axis: the player at +Z, the foe at -Z.
const BIOMES = {
  meadow: { look: 'day', g1: 0x3f6c22, g2: 0x6f8030, mid: 0x6a7a34, hill: 18, trees: ['tree', 'tree', 'pine'], n: 170, grass: 9000, flowers: 400, dust: 0x9a8a68 },
  forest: { look: 'misty', g1: 0x2c4a22, g2: 0x4a5a2a, mid: 0x56603a, hill: 8, trees: ['pine', 'tree', 'tree'], n: 220, r0: 21, big: 1.35, grass: 7000, flowers: 80, dust: 0x6a6048 },
  autumn: { look: 'golden', g1: 0x7a5a2a, g2: 0xa07a34, mid: 0x8a6e4c, hill: 26, trees: ['autumn', 'autumn', 'pine'], n: 130, grass: 6000, rocks: 30, dust: 0xa08060 },
  rock: { gym: 1, g1: 0x6e6050, floor: 'rock', dust: 0xa89478, light: 0xffd8b0, bg: 0x1a1410, accent: 0xff9030 },
  cave: { cave: 1, g1: 0x5e5660, g2: 0x7a6e70, mid: 0x746a70, hill: 30, dust: 0x807890 },
  river: { look: 'day', g1: 0x3f6c22, g2: 0x6f8030, mid: 0x6a7a34, hill: 18, trees: ['tree', 'cherry', 'pine'], n: 170, grass: 9000, flowers: 400, dust: 0xb8a888 },
  water: { gym: 1, g1: 0x0a4a70, floor: 'plain', dust: 0xc0e8ff, light: 0xd0ecff, bg: 0x08182a, accent: 0x40b0ff },
};
Object.assign(BIOMES, MORE_ARENAS);
const cache = {};
export { arenaReady, loadArena };
const evict = (A) => { delete cache[A.biome]; };
export function getArena(id) { id = BIOMES[id] ? id : 'meadow'; const A = (cache[id] ||= build(id, BIOMES[id])); reside(A, 'arena', evict); return A; }

function build(id, B) {
  const A = new Area('arena-' + id), S = A.scene, R = rng(id.length * 131), r = (a = 0, b = 1) => a + R() * (b - a);
  A.biome = id; A.dust = B.dust; A.gym = !!B.gym;
  const batch = new Batch();
  if (buildArena(A, id)) { /* built */ } else if (B.gym) buildGym(A, B, id, batch, r); else buildWild(A, B, id, batch, r);
  batch.build(S, worldMats());
  // transient light for attacks; always present so shaders never recompile
  A.fxLight = pointLight(S, 0xffffff, 0, 30, 0, 3, 0);
  // tint key so creatures read well
  const fill = new THREE.DirectionalLight(B.cave ? 0xc8d0ff : 0xfff0e0, B.cave ? 1.6 : B.gym ? 0.8 : id === 'meadow' ? 0.6 : 1.1); fill.position.set(-6, 8, 10); if (!A.hd) S.add(fill);
  if (!A.hd && !B.gym && !B.cave) A.updaters.push((dt, t) => (wind.value = t));
  return A;
}

function ground(S, B, fnH) {
  const g = new THREE.PlaneGeometry(360, 360, 140, 140).rotateX(-Math.PI / 2), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), a = new THREE.Color(B.g1), b = new THREE.Color(B.g2), m = new THREE.Color(B.mid);
  for (let i = 0; i < p.count; i++) {
    // concentrate vertices near the middle
    let x = p.getX(i), z = p.getZ(i); const w = (v) => Math.sign(v) * (Math.abs(v) / 180) ** 1.5 * 400; x = w(x); z = w(z);
    const d = Math.hypot(x, z), y = fnH(x, z, d); p.setXYZ(i, x, y, z); g.attributes.uv.setXY(i, x / 5, z / 5);
    const n = fbm(x * 0.12 + 4, z * 0.12);
    c.copy(a).lerp(b, smooth(0.35, 0.65, n)).lerp(m, smooth(13, 6, Math.hypot(x * 1.2, z * 0.85) + n * 7) * 0.8);
    c.multiplyScalar(0.8 + fbm(x * 0.5, z * 0.5, 2) * 0.4); col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, ...surface('soil', B.cave ? 4 : 2), roughness: 0.95 })); mesh.receiveShadow = true; S.add(mesh);
}
function drift(A, n, c, size, box, vel, add = true, tex = 'soft') {
  const p = particles(n, c, size, add); if (tex !== 'soft') { p.material.map = glowTex(tex); p.material.alphaTest = 0.4; } A.scene.add(p);
  const a = p.geometry.attributes.position, R = rng(n + 3), s = Array.from({ length: n }, () => [R() * box[0], R() * box[1], R() * box[2], R() * 9]);
  const w = (v, m) => ((v % m) + m) % m;
  A.updaters.push((dt, t) => { s.forEach((q, i) => a.setXYZ(i, w(q[0] + t * vel[0] + Math.sin(t + q[3]), box[0]) - box[0] / 2, w(q[1] + t * vel[1], box[1]), w(q[2] + t * vel[2] + Math.cos(t * 0.8 + q[3]), box[2]) - box[2] / 2)); a.needsUpdate = true; });
  return p;
}
function crystals(S, r, n, place, cols) {
  const l = []; for (let i = 0; i < n; i++) { const [x, y, z] = place(), c = cols[i % cols.length]; for (let k = 0; k < 5; k++) l.push({ x: x + r(-1, 1), y, z: z + r(-1, 1), s: r(0.7, 2.4), r: r(0, 6), rx: r(-0.6, 0.6), c }); }
  inst(S, new THREE.OctahedronGeometry(0.3).scale(1, 3, 1).translate(0, 0.5, 0), crystalMat(), l);
}

function buildWild(A, B, id, batch, r) {
  const S = A.scene;
  const H = (x, z, d = Math.hypot(x, z)) => B.cave ? smooth(24, 48, d + fbm(x * 0.1, z * 0.1) * 8) * 40 * (0.7 + fbm(x * 0.15, z * 0.15) * 0.6) : smooth(20, 70, d) * B.hill * (0.4 + fbm(x * 0.02, z * 0.02)) + smooth(14, 24, d) * (fbm(x * 0.1, z * 0.1) - 0.4) * 2 + smooth(90, 300, d) * 50;
  ground(S, B, H);
  const ring = (a, b) => { const an = r(0, 6.283), d = r(a, b), x = Math.cos(an) * d, z = Math.sin(an) * d; return [x, H(x, z), z]; };
  if (B.cave) {
    const L = indoorLight(S, 0x8a94b8, 0x302a30, 1.1, 0x06060c); L.intensity = 1.4; L.position.set(8, 30, 12); Object.assign(L.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, far: 80 }); L.shadow.camera.updateProjectionMatrix();
    S.fog = new THREE.FogExp2(0x0c0c20, 0.014);
    const V = vegLib(), rocks = [];
    for (let i = 0; i < 90; i++) { const [x, y, z] = ring(20, 34); rocks.push({ x, y, z, s: r(1.5, 5), sy: r(1.5, 4), r: r(0, 6), c: 0x6a6480 }); }
    for (let i = 0; i < 60; i++) { const [x, , z] = ring(8, 26); const s = r(1, 3); rocks.push({ x, y: 30 - s * 4, z, s, sy: r(3, 6), r: r(0, 6), c: 0x5a5470 }); }
    for (let i = 0; i < 8; i++) { const an = i * 0.785 + 0.3, x = Math.cos(an) * 22, z = Math.sin(an) * 22; rocks.push({ x, y: 8, z, s: 2.2, sy: 9, r: i, c: 0x6a6480 }); }
    for (let i = 0; i < 40; i++) { const [x, y, z] = ring(10, 20); rocks.push({ x, y, z, s: r(0.1, 0.35), r: r(0, 6), c: 0x6a6480 }); }
    inst(S, V.rock, V.rockMat, rocks, true);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(60, 24, 12, 0, 6.283, 0, 1.6), new THREE.MeshStandardMaterial({ color: 0x3a3448, side: THREE.BackSide, roughness: 1 })); dome.scale.y = 0.55; S.add(dome);
    for (let i = 0; i < 14; i++) { const [x, , z] = ring(20, 24); inst(S, V.rock, V.rockMat, [{ x, y: 0.1, z, s: 1.6, r: i, c: 0x6a6470 }], true); crystals(S, r, 2, () => [x, 0.4, z], [[0x50c0ff, 0xb070ff, 0x50ffc0][i % 3]]); }
    const wm = waterMat(0x0a1850, 0x2a60b0); for (const [x, z] of [[-20, -4], [-8, 19]]) { const w = new THREE.Mesh(new THREE.CircleGeometry(5, 32).rotateX(-Math.PI / 2), wm); w.position.set(x, 0.04, z); S.add(w); } A.updaters.push((dt, t) => (wm.uniforms.time.value = t));
    pointLight(S, 0x60a0ff, 90, 40, -12, 6, -10); pointLight(S, 0xc080ff, 90, 40, 12, 6, 8); pointLight(S, 0xffd0a0, 40, 30, 0, 10, 0);
    drift(A, 200, 0x80b0ff, 0.18, [40, 10, 40], [0.2, 0.4, 0.1]);
    return;
  }
  const dl = daylight(S, B.look, 90);
  if (id === 'forest') { S.fog.density = 0.004; S.fog.color.set(0x6a8a78); dl.sun.shadow.camera.far = 70; }
  if (id !== 'forest') mountains(S, 0, 0, 330, 260);
  const f = new Foliage(17), r0 = B.r0 || 26;
  for (let i = 0; i < B.n; i++) { const [x, y, z] = ring(r0, r0 + 60); const k = B.trees[i % B.trees.length]; f.add(k, x, y - 0.3, z, r(1, 1.7) * (B.big || 1), id === 'forest' && k === 'tree' ? 0x3c6a2a : undefined); }
  for (let i = 0; i < 70; i++) { const [x, y, z] = ring(r0 - 6, r0 + 6); f.add('bush', x, y - 0.1, z, r(1, 2), id === 'autumn' ? 0xa0602a : undefined); }
  for (let i = 0; i < B.grass; i++) { const [x, y, z] = ring(0, r0 + 8); const d = Math.hypot(x * 1.2, z * 0.8); if (d < 9 && r() < 0.8) continue; f.add('grass', x, y - 0.03, z, d < 12 ? r(0.5, 0.9) : r(1, 1.8), id === 'autumn' ? 0xffc880 : undefined); }
  for (let i = 0; i < 500; i++) { const [x, y, z] = ring(16, r0 + 4); if (fbm(x * 0.15, z * 0.15, 2) > 0.5) f.add('tall', x, y - 0.05, z, r(0.8, 1.3), id === 'autumn' ? 0xffd090 : undefined); }
  for (let i = 0; i < (B.flowers || 0); i++) { const [x, y, z] = ring(9, 24); f.add('flower', x, y, z, r(1.2, 1.8)); }
  for (let i = 0; i < (B.rocks || 10); i++) { const [x, y, z] = ring(17, r0 + 10); f.add('rock', x, y, z, r(0.8, B.rocks ? 4 : 2.2)); }
  for (let i = 0; i < 50; i++) { const [x, y, z] = ring(6, 18); f.add('rock', x, y, z, r(0.06, 0.16)); }
  f.build(S);
  if (id === 'forest') {
    for (let i = 0; i < 14; i++) { const [x, y, z] = ring(18, 23); for (let k = 0; k < 4; k++) { const mx = x + r(-1, 1), mz = z + r(-1, 1), s = r(0.8, 2.2); batch.cyl('plain', 0xd8ccb0, mx, y + 0.2 * s, mz, 0.06 * s, 0.4 * s); batch.sph(k % 2 ? 'glow' : 'plain', k % 2 ? 0x2a7060 : 0xb83a2a, mx, y + 0.42 * s, mz, 0.2 * s, 0.6); } }
    for (let i = 0; i < 6; i++) { const [x, y, z] = ring(20, 23); batch.cyl('bark', 0x7a5a40, x, y + 0.5, z, 0.7, r(5, 8), { rz: 1.57, ry: r(0, 3) }); }
    // god rays
    const ray = new THREE.MeshBasicMaterial({ map: glowTex(), color: new THREE.Color(0.16, 0.15, 0.08), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    for (let i = 0; i < 9; i++) { const [x, , z] = ring(19, 26); const m = new THREE.Mesh(new THREE.PlaneGeometry(r(4, 9), 50), ray); m.position.set(x, 12, z); m.rotation.set(0, r(0, 3), 0.45); S.add(m); }
    drift(A, 140, 0xd0ff90, 0.16, [36, 7, 36], [0.3, 0.1, 0.2]);
  } else if (id === 'autumn') {
    drift(A, 260, 0xd8742a, 0.3, [40, 12, 40], [1.6, -1.2, 0.6], false, 'leaf');
    for (let i = 0; i < 160; i++) { const [x, , z] = ring(0, 16); batch.box('plain', [0xc06020, 0xd09030, 0xa03a20][i % 3], x, 0.02, z, 0.22, 0.02, 0.12, { ry: r(0, 3) }); }
  } else drift(A, 100, 0xfff0c0, 0.12, [36, 6, 36], [0.5, 0.1, 0.2]);
}

function buildGym(A, B, id, batch, r) {
  const S = A.scene, water = id === 'water';
  const L = indoorLight(S, B.light, 0x3a3440, 1.0, B.bg); L.intensity = 2.4; L.position.set(10, 30, 14); Object.assign(L.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, far: 80 }); L.shadow.camera.updateProjectionMatrix();
  S.fog = new THREE.FogExp2(B.bg, 0.009);
  const disc = (rad, h) => new THREE.CylinderGeometry(rad, rad * 1.04, h, 48);
  if (water) {
    const wm = waterMat(0x06407a, 0x2ab0d8); const w = new THREE.Mesh(new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), wm); w.position.y = -0.5; S.add(w); A.updaters.push((dt, t) => (wm.uniforms.time.value = t));
    // broad court so the camera fight reads clearly
    batch.add('paving', disc(10, 2), 0x70808a, 0, -1, 0, 1, 1, 1.15);
    for (const [rad, c, y] of [[9.6, 0x1e5c98, 0.01], [9, 0x7f98a8, 0.02], [4.2, 0x1e5c98, 0.03], [3.9, 0x8aa4b0, 0.04]]) batch.add('paving', disc(rad, 0.02), c, 0, y, 0, 1, 1, 1.15);
    batch.box('paving', 0x1e5c98, 0, 0.03, 0, 17, 0.02, 0.4);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, x = Math.cos(a) * 24, z = Math.sin(a) * 24; batch.cyl('plain', 0xd8e0e8, x, 8, z, 1, 20); batch.cyl('glow', 0x2a70a0, x, 6, z, 1.05, 0.4); batch.add('plain', GEO.cyl, 0xd8e0e8, x, 0, z, 3, 1.4, 3); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.3, x = Math.cos(a) * 20, z = Math.sin(a) * 20; batch.cyl('plain', 0xc8d4dc, x, -0.3, z, 0.8, 1.2); fountain(A, x, 0.4, z); }
    const fallM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: wm.uniforms.time }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t; varying vec2 u; void main(){ float k=floor(u.x*40.), r=fract(sin(k*91.7)*437.5); float s=.5+.5*sin(u.y*(14.+r*10.)+t*(8.+r*6.)+r*30.); float e=smoothstep(0.,.15,u.x)*smoothstep(1.,.85,u.x); vec3 c=mix(vec3(.05,.3,.55),vec3(.6,.9,1.2),s*s*.6+(1.-smoothstep(0.,.15,u.y))); gl_FragColor=vec4(c,.85*e); }' });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.39, x = Math.cos(a) * 26, z = Math.sin(a) * 26; const fall = new THREE.Mesh(new THREE.PlaneGeometry(7, 16), fallM); fall.position.set(x, 7.5, z); fall.lookAt(0, 7.5, 0); S.add(fall); batch.box('paving', 0x3a5a78, Math.cos(a) * 27, 7, Math.sin(a) * 27, 9, 16, 1, { ry: -a + 1.5708 }); batch.box('plain', 0xa8b8c4, Math.cos(a) * 26.5, 15.5, Math.sin(a) * 26.5, 10, 1, 2.5, { ry: -a + 1.5708 }); }
    drift(A, 120, 0x90d8ff, 0.15, [40, 8, 40], [0.1, 0.6, 0.1]);
  } else {
    ground(S, { g1: 0x6a5a48, g2: 0x5a4c40, mid: 0x8a7458 }, () => 0);
    batch.box('plaster', 0x7a664e, 0, 0.01, 0, 14, 0.02, 22);
    for (const s of [-1, 1]) { batch.box('plain', 0xc8b898, s * 7, 0.03, 0, 0.35, 0.02, 22); batch.box('plain', 0xc8b898, 0, 0.03, s * 11, 14.3, 0.02, 0.35); }
    batch.box('plain', 0xc8b898, 0, 0.03, 0, 14, 0.02, 0.3); batch.add('plain', new THREE.RingGeometry(3, 3.35, 48).rotateX(-Math.PI / 2), 0xc8b898, 0, 0.045, 0, 1, 1, 1);
    const rocks = []; for (let i = 0; i < 55; i++) { const a = r(0, 6.283), d = r(24, 27), s = r(1.2, 2.6); rocks.push({ x: Math.cos(a) * d, y: s * 0.3, z: Math.sin(a) * d, s, sy: r(1, 2.2), r: r(0, 6), c: [0x8a7a68, 0x7a6c60, 0x9a8468][i % 3] }); }
    for (let i = 0; i < 40; i++) { const a = r(0, 6.283), d = r(12, 19); rocks.push({ x: Math.cos(a) * d, y: 0, z: Math.sin(a) * d, s: r(0.1, 0.4), r: r(0, 6), c: 0x8a7a68 }); }
    inst(S, vegLib().rock, vegLib().rockMat, rocks, true);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.5, x = Math.cos(a) * 20.5, z = Math.sin(a) * 20.5; batch.cyl('rock', 0x6a5a4a, x, 1.2, z, 0.6, 2.4); batch.cyl('metal', 0x333333, x, 2.5, z, 0.9, 0.3); batch.sph('glow', 0xff7020, x, 3.1, z, 0.55, 1.4); }
    drift(A, 140, 0xffa050, 0.16, [40, 10, 40], [0.3, 0.8, 0.1]);
  }
  // stadium bowl with tiered stands and a crowd
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(42, 42, 50, 48, 1, true), new THREE.MeshStandardMaterial({ color: water ? 0x1a3a5a : 0x3a2e26, side: THREE.BackSide, roughness: 0.9 })); bowl.position.y = 20; S.add(bowl);
  const prof = [new THREE.Vector2(28, -1)]; for (let row = 0; row < 7; row++) { prof.push(new THREE.Vector2(28 + row * 1.6, 4 + row * 1.3), new THREE.Vector2(29.6 + row * 1.6, 4 + row * 1.3)); }
  const stand = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), new THREE.MeshStandardMaterial({ color: water ? 0x243e58 : 0x3c3430, side: THREE.DoubleSide, flatShading: true })); S.add(stand);
  const bodies = [], heads = []; for (let i = 0; i < 900; i++) { const row = i % 6, a = r(0, 6.283), d = 28.8 + row * 1.6, x = Math.cos(a) * d, z = Math.sin(a) * d, y = 4 + row * 1.3; if (fbm(a * 6, row * 0.8, 2) < 0.5) continue; bodies.push({ x, y: y + 0.5, z, s: 1, r: -a, c: new THREE.Color().setHSL(r(), 0.55, 0.4).getHex() }); heads.push({ x, y: y + 1.2, z, s: 1, c: [0xc89878, 0x9a6a48, 0xd8b090][i % 3] }); }
  const crowd = new THREE.Group(); S.add(crowd); const cm = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  inst(crowd, new THREE.CylinderGeometry(0.25, 0.32, 1, 6).scale(1, 1, 0.7), cm, bodies); inst(crowd, new THREE.SphereGeometry(0.22, 6, 4), cm, heads);
  A.updaters.push((dt, t) => { crowd.position.y = Math.abs(Math.sin(t * 5)) * 0.08; });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283, x = Math.cos(a) * 24, z = Math.sin(a) * 24;
    batch.sph('glow', 0xffffff, x, 20, z, 0.8);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 7, 1, 24, 1, true).translate(0, -0.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(i % 2 ? B.accent : 0xfff0d8) } }, vertexShader: 'varying vec2 u; varying float f; void main(){u=uv; vec4 mv=modelViewMatrix*vec4(position,1.); f=abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz))); gl_Position=projectionMatrix*mv;}', fragmentShader: 'uniform vec3 c; varying vec2 u; varying float f; void main(){gl_FragColor=vec4(c*u.y*f*.16,1.);}' }));
    const p = new THREE.Vector3(x, 20, z), q = new THREE.Vector3(x * 0.2, 0, z * 0.2); cone.position.copy(p); cone.scale.y = p.distanceTo(q); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), q.sub(p).normalize()); S.add(cone);
  }
  for (const z of [-36, 36]) { const sp = textPlane(water ? 'CERULEAN GYM' : 'PEWTER GYM', 22, 4.5, { bg: water ? '#123e66' : '#3a2c20' }); sp.material.emissiveIntensity = 1.2; sp.material.fog = false; sp.position.set(0, 18, z); sp.lookAt(0, 17, 0); S.add(sp); }
  pointLight(S, B.accent, 50, 40, 10, 7, -8); pointLight(S, B.accent, 40, 40, -10, 7, 8);
}
