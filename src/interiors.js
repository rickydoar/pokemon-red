import * as THREE from 'three';
import { Batch, worldMats, G, rng, clamp, smooth, fbm, surface } from './core.js';
import { Area, textPlane, particles, BUILDINGS } from './world.js';
import { buildRoom } from './hd/rooms/index.js';
import { indoorLight, pointLight, waterMat, vegLib, inst, crystalMat } from './env.js';

function room(id, name, w, d, { wall = 0xd8c4a8, floor = 0x9a6a44, floorMat = 'wood', trim = 0x6a4630, light = 0xffe8cc } = {}) {
  const a = new Area(id), B = new Batch(); a.indoor = true; a.name = name; a.sub = '';
  a.inside = (x, z) => Math.abs(x) < w / 2 - 0.5 && Math.abs(z) < d / 2 - 0.5;
  const L = indoorLight(a.scene, light, 0x5a4a40, 0.8, 0x1a1c26); a.light = L; Object.assign(L.shadow.camera, { left: -w, right: w, top: d, bottom: -d, far: 60 }); L.shadow.camera.updateProjectionMatrix();
  pointLight(a.scene, 0xffc890, 18, 22, 0, 4.5, 0);
  B.box(floorMat, floor, 0, -0.2, 0, w, 0.4, d);
  const h = 4.6;
  B.box('plaster', wall, 0, h / 2, -d / 2 - 0.2, w + 0.8, h, 0.4, { ao: 2 });
  B.box('wood', trim, 0, 0.5, -d / 2 + 0.02, w, 1, 0.08, { ao: 1.5 }); B.box('wood', trim, 0, 1.02, -d / 2 + 0.05, w, 0.1, 0.15);
  for (const s of [-1, 1]) { B.box('plaster', wall, s * (w / 2 + 0.2), h / 2, 0, 0.4, h, d, { ao: 2 }); B.box('wood', trim, s * (w / 2 - 0.02), 0.5, 0, 0.08, 1, d); }
  B.box('wood', trim, 0, 0.15, d / 2 + 0.15, w + 0.8, 0.3, 0.3);
  B.box('plaster', 0xa03030, 0, 0.01, d / 2 - 0.8, 2.6, 0.03, 1.2);
  a.spawn = { x: 0, z: d / 2 - 1.6 }; a.exit = { x: 0, z: d / 2 - 0.6, w: 1.5 };
  a.hw = w / 2; a.hd = d / 2; a.B = B; a.R = rng(id.length * 77);
  a.solid = (mat, c, x, y, z, bw, bh, bd) => { B.box(mat, c, x, y, z, bw, bh, bd, { ao: 1 }); a.rect(x, z, bw / 2, bd / 2); };
  a.win = (x) => { B.box('wood', 0xf0e8d8, x, 2.6, -d / 2 + 0.05, 2.2, 1.8, 0.12); B.box('glow', 0x3c4c60, x, 2.6, -d / 2 + 0.1, 1.9, 1.5, 0.06); B.box('wood', 0xf0e8d8, x, 2.6, -d / 2 + 0.15, 0.08, 1.5, 0.05); B.box('wood', 0xf0e8d8, x, 2.6, -d / 2 + 0.15, 1.9, 0.08, 0.05); for (const s of [-1, 1]) B.box('plaster', 0xc86a50, x + s * 1.25, 2.5, -d / 2 + 0.25, 0.45, 2.2, 0.12); };
  a.shelf = (x, z, ry = 0, goods) => { B.at(x, 0, z, ry, () => { B.box('wood', 0x6a4430, 0, 1.3, -0.25, 2.6, 2.6, 0.1, { ao: 1 }); for (const s of [-1, 1]) B.box('wood', 0x6a4430, s * 1.3, 1.3, 0, 0.1, 2.6, 0.6); for (let i = 0; i < 5; i++) { B.box('wood', 0x7a5038, 0, i * 0.62 + 0.08, 0, 2.6, 0.08, 0.6); if (i < 4) for (let k = 0; k < 10; k++) { const c = new THREE.Color().setHSL(a.R(), 0.5, 0.4).getHex(), bx = -1.1 + k * 0.245; if (goods) { if (k % 2) continue; B.sph('plain', c, bx + 0.1, i * 0.62 + 0.28, 0, 0.16); if (a.R() < 0.5) B.box('plain', c, bx + 0.2, i * 0.62 + 0.3, -0.1, 0.25, 0.35, 0.25); } else if (a.R() < 0.9) { const bh = 0.35 + a.R() * 0.15; B.box('plain', c, bx, i * 0.62 + 0.12 + bh / 2, 0, 0.18, bh, 0.4); } } } }); a.rect(x, z, 1.35, 0.3, ry); };
  a.plant = (x, z) => { B.cyl('plain', 0xb06a48, x, 0.3, z, 0.35, 0.6); for (let i = 0; i < 9; i++) { const an = i * 0.7; B.add('plain', G.sph, 0x3a7a30, x + Math.cos(an) * 0.3, 1.0 + (i % 3) * 0.2, z + Math.sin(an) * 0.3, 0.25, 0.06, 0.8, { ry: -an + 1.57, rx: -0.6 }); } a.circ(x, z, 0.45); };
  a.table = (x, z, tw = 2.4, td = 1.4, c = 0x8a5a38) => { B.box('wood', c, x, 0.9, z, tw, 0.12, td); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box('wood', c, x + sx * (tw / 2 - 0.15), 0.45, z + sz * (td / 2 - 0.15), 0.14, 0.9, 0.14); a.rect(x, z, tw / 2, td / 2); };
  a.chair = (x, z, ry) => B.at(x, 0, z, ry, () => { B.box('wood', 0x7a4a30, 0, 0.5, 0, 0.6, 0.08, 0.6); B.box('wood', 0x7a4a30, 0, 0.85, -0.28, 0.6, 0.7, 0.08); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box('wood', 0x5a3a28, sx * 0.25, 0.25, sz * 0.25, 0.07, 0.5, 0.07); });
  a.rug = (x, z, rw, rd, c) => { B.box('plaster', c, x, 0.01, z, rw, 0.02, rd); B.box('plaster', 0xe8dcc0, x, 0.015, z, rw - 0.5, 0.02, rd - 0.5); B.box('plaster', c, x, 0.02, z, rw - 0.8, 0.02, rd - 0.8); };
  a.frame = (x, y, c) => { B.box('wood', 0x8a6a30, x, y, -d / 2 + 0.05, 1.4, 1.0, 0.1); B.box('plain', c, x, y, -d / 2 + 0.11, 1.2, 0.8, 0.02); B.sph('plain', 0x4a7a40, x, y - 0.25, -d / 2 + 0.12, 0.4, 0.3); B.sph('plain', 0xffd060, x + 0.3, y + 0.2, -d / 2 + 0.12, 0.08); };
  a.sign = (t, x, y, bg) => { const s = textPlane(t, 4, 0.9, { bg }); s.position.set(x, y, -d / 2 + 0.05); a.scene.add(s); };
  a.machine = (x, z, c = 0x40c0ff) => { a.solid('plain', 0x70788a, x, 0.7, z, 1.6, 1.4, 0.9); B.box('plain', 0x2a2e38, x, 1.8, z - 0.1, 1.3, 0.8, 0.2); B.box('glow', c, x, 1.8, z + 0.01, 1.1, 0.6, 0.03); for (let i = 0; i < 4; i++) B.sph('glow', [0x803020, 0x308040, 0x806020, 0x304080][i], x - 0.5 + i * 0.33, 1.1, z + 0.46, 0.07); };
  a.done = () => { B.build(a.scene, worldMats()); return a; };
  return a;
}

const ROOMS = {
  home() { const a = room('home', 'Your House', 12, 10); const B = a.B; a.rug(0, 0.3, 5, 4, 0xa84838); a.table(0, 0.3, 2.6, 1.6, 0xd8c0a0); a.chair(-1.8, 0.3, 1.57); a.chair(1.8, 0.3, -1.57); B.cyl('plain', 0xffffff, 0.6, 0.98, 0.4, 0.25, 0.03); B.cyl('plain', 0x4a80c0, -0.4, 1.1, 0.2, 0.12, 0.3); B.sph('plain', 0xff5070, -0.4, 1.4, 0.2, 0.18);
    a.solid('wood', 0x6a4430, 0, 0.4, -4.5, 2.4, 0.8, 0.8); B.box('plain', 0x222222, 0, 1.35, -4.5, 1.6, 1.1, 0.6); B.box('glow', 0x3a6a8a, 0, 1.35, -4.19, 1.3, 0.8, 0.02);
    a.solid('plain', 0xe0d8c8, -4.3, 0.5, -4.4, 3, 1, 1); B.box('metal', 0xaaaaaa, -4.8, 1.02, -4.4, 1, 0.05, 0.6); B.box('plain', 0x222222, -3.6, 1.02, -4.4, 0.9, 0.05, 0.7); a.solid('plain', 0xe8e8e0, -5.4, 1.1, -2.8, 1, 2.2, 1);
    a.win(3); a.frame(-1.8, 2.6, 0x8ab0d0); a.shelf(5.6, -1, -1.57); a.plant(5.2, 4); a.plant(-5.2, 4);
    a.solid('plaster', 0x4a6a9a, -5, 0.4, 0.5, 1.2, 0.8, 3); B.box('plaster', 0x3a5a8a, -5.6, 0.9, 0.5, 0.4, 0.8, 3); return a.done(); },
  lab() { const a = room('lab', "Professor Oak's Lab", 16, 14, { wall: 0xe0d8c4, floor: 0xa89a88, floorMat: 'paving' }); const B = a.B; a.win(-4); a.win(0); a.win(4);
    for (const z of [3, -0.5]) { a.shelf(-7.5, z, 1.57); a.shelf(7.5, z, -1.57); }
    a.table(4, -1.5, 4, 1.4, 0x707888); B.box('plain', 0xe0e0e8, 4, 0.98, -1.5, 3.8, 0.04, 1.2);
    a.machine(-5.5, -6.2); a.machine(-3.5, -6.2, 0x308040); a.rug(0, 1.5, 3, 8, 0x6a5a8a); a.plant(-7, 6); a.plant(7, 6);
    a.table(-4.5, 2.5, 2, 1.2); B.box('plain', 0xffffff, -4.5, 1.0, 2.5, 0.6, 0.08, 0.4); B.cyl('glow', 0x308060, -3.9, 1.15, 2.4, 0.1, 0.35); return a.done(); },
  center(id) { const a = room(id, 'Pokémon Center', 16, 12, { wall: 0xf0d8cc, floor: 0xe0c8a8, floorMat: 'paving', trim: 0xc04838 }); const B = a.B;
    a.solid('plain', 0xd85848, 0, 0.55, -3, 7, 1.1, 1); B.box('plain', 0xffffff, 0, 1.14, -3, 7.2, 0.1, 1.2); for (const s of [-1, 1]) a.solid('plain', 0xd85848, s * 3.2, 0.55, -4.6, 0.8, 1.1, 3);
    a.sign('POKÉMON CENTER', 0, 3.6, '#a02a20'); a.solid('plain', 0xc0c8d0, -1.8, 0.8, -5.3, 2, 1.6, 1); for (let i = 0; i < 6; i++) B.sph('glow', 0x904050, -2.4 + (i % 3) * 0.6, 1.7, -5.5 + Math.floor(i / 3) * 0.45, 0.17);
    B.cyl('plaster', 0xe8a0a0, 0, 0.01, 1.2, 2.6, 0.02); B.cyl('plaster', 0xf8f0e8, 0, 0.015, 1.2, 2.1, 0.02);
    a.machine(6, -5.2); a.pcSpot = { x: 6, z: -4 }; for (const s of [-1, 1]) { a.plant(s * 7.2, 5); a.plant(s * 7.2, -3.2); for (let i = 0; i < 2; i++) { a.solid('plain', 0xe8a040, s * 6.5, 0.3, 0.5 + i * 1, 1, 0.6, 0.9); B.box('plain', 0xe8a040, s * 7, 0.7, 0.5 + i * 1, 0.2, 1, 0.9); } } return a.done(); },
  mart(id) { const a = room(id, 'Poké Mart', 14, 11, { wall: 0xd8e4f0, floor: 0xc8c8c0, floorMat: 'paving', trim: 0x2a68b0 }); a.sign('POKÉ MART', 0, 3.7, '#1a4a88');
    for (const x of [-3, 0, 3]) a.shelf(x, -5.1, 0, true); a.shelf(6.5, -1, -1.57, true); a.shelf(6.5, 2, -1.57, true);
    a.solid('plain', 0x3a78c0, -4.6, 0.55, -1.5, 1.2, 1.1, 4); a.B.box('plain', 0xffffff, -4.6, 1.14, -1.5, 1.3, 0.1, 4.1); a.B.box('plain', 0x333344, -4.6, 1.4, -1.5, 0.5, 0.4, 0.6); a.rect(-6, -1.5, 1, 2);
    a.shelf(1.5, 0.5, 0, true); a.plant(-6.3, 4.6); return a.done(); },
  museum() { const a = room('museum', 'Pewter Museum of Science', 18, 12, { wall: 0xb8b0a0, floor: 0x8a8078, floorMat: 'paving', trim: 0x4a4440 }); const B = a.B; a.rug(0, 0, 3, 10, 0x702830); a.sign('MUSEUM OF SCIENCE', 0, 3.6, '#333');
    a.solid('rock', 0x6a645c, -5, 0.3, -1, 3.5, 0.6, 4); for (let i = 0; i < 9; i++) { B.sph('plain', 0xe8dcc0, -5, 2 + Math.sin(i * 0.5) * 0.4 + i * 0.08, 0.6 - i * 0.4, 0.16); if (i > 1 && i < 7) for (const s of [-1, 1]) B.add('plain', G.cyl, 0xe8dcc0, -5 + s * 0.45, 1.9, 0.6 - i * 0.4, 0.08, 1, 0.08, { rz: -s * 0.8 }); } B.box('plain', 0xe8dcc0, -5, 3.1, -3, 0.6, 0.5, 1); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) B.add('plain', G.cyl, 0xe8dcc0, -5 + s * 1.1, 2.8 + i * 0.1, -1.5 + i * 0.5, 0.07, 2.2, 0.07, { rz: s * 1.3 });
    a.solid('plain', 0x404048, 5, 0.5, -2, 3, 1, 2); B.add('plain', G.sph, 0xf0f0f0, 5, 1.6, -2, 0.7, 0.7, 2.6, { ry: 1.57 }); B.box('plain', 0x333333, 5, 1.45, -2, 1, 0.08, 1.8); B.box('plain', 0xc03030, 4, 2.1, -2, 0.5, 0.7, 0.08);
    a.solid('plain', 0x404048, 5, 0.5, 2.5, 1.2, 1, 1.2); B.add('rock', vegLib().rock, 0x403848, 5, 1.4, 2.5, 0.5, 0.6, 0.5); a.solid('plain', 0x404048, -5, 0.5, 3.5, 1.2, 1, 1.2); B.add('glow', G.cyl, 0x805020, -5, 1.4, 3.5, 0.4, 0.6, 0.3); return a.done(); },
  p_gym() { const a = room('p_gym', 'Pewter Gym', 18, 26, { wall: 0x8a7a68, floor: 0xa08868, floorMat: 'rock', trim: 0x4a3a2a, light: 0xffd8a8 }); const B = a.B, R = a.R; a.biome = 'rock'; a.sign('PEWTER GYM', 0, 3.5, '#4a3a28');
    B.box('paving', 0x7a6a5a, 0, 0.01, 0, 5, 0.03, 24); const rocks = [];
    for (let i = 0; i < 60; i++) { const s = i % 2 ? 1 : -1, z = -12 + R() * 23, x = s * (5 + R() * 4); rocks.push({ x, z, y: 0.3, s: 1 + R() * 1.6, sy: 1.5 + R(), r: R() * 6, c: 0x8a7c6c }); }
    for (const [z, s] of [[5, -1], [0, 1], [-4, -1]]) for (let i = 0; i < 4; i++) { rocks.push({ x: s * (1.5 + i * 1.1), z, y: 0.3, s: 1.1, sy: 1.8, r: i, c: 0x7a6c5c }); }
    for (const [z, s] of [[5, -1], [0, 1], [-4, -1]]) a.rect(s * 3.2, z, 2.2, 0.8);
    for (const s of [-1, 1]) a.rect(s * 7, 0, 2.2, 13);
    inst(a.scene, vegLib().rock, vegLib().rockMat, rocks, true);
    for (let z = -10; z <= 10; z += 5) for (const s of [-1, 1]) { B.cyl('rock', 0x6a5a4a, s * 4.3, 0.7, z, 0.3, 1.4); B.sph('glow', 0xff8020, s * 4.3, 1.6, z, 0.2, 1.4); }
    pointLight(a.scene, 0xff9040, 20, 20, 0, 4, -8); B.cyl('paving', 0x5a4c40, 0, 0.05, -9, 3, 0.1); return a.done(); },
  c_gym() { const a = room('c_gym', 'Cerulean Gym', 18, 26, { wall: 0x9ac8e0, floor: 0x0a4a70, floorMat: 'plain', trim: 0x2a78b0, light: 0xd8f0ff }); const B = a.B; a.biome = 'water'; a.sign('CERULEAN GYM', 0, 3.6, '#1a5a90');
    const wm = waterMat(0x0a5a8a, 0x40c0d8); const wp = new THREE.Mesh(new THREE.PlaneGeometry(18, 26).rotateX(-Math.PI / 2), wm); wp.position.y = 0.02; a.scene.add(wp); a.updaters.push((dt, t) => (wm.uniforms.time.value = t));
    const plats = [[0, 10, 8, 6], [-3, 5, 3, 4], [-1, 2, 8, 3], [2, -1.5, 3, 4], [0, -4.5, 8, 3], [0, -9.3, 8, 7]];
    for (const [x, z, w, d] of plats) { B.box('paving', 0xd8e0e0, x, 0.15, z, w, 0.3, d); B.box('plain', 0x2a88c8, x, 0.31, z, w - 0.6, 0.02, d - 0.6); B.box('paving', 0xe8ecee, x, 0.32, z, w - 0.9, 0.02, d - 0.9); }
    a.ground = () => 0.32; const on = (x, z) => plats.some(([px, pz, w, d]) => Math.abs(x - px) < w / 2 && Math.abs(z - pz) < d / 2); a.inside = (x, z) => on(x + 0.4, z) && on(x - 0.4, z) && on(x, z + 0.4) && on(x, z - 0.4);
    for (let z = -11; z < 12; z += 4) for (const s of [-1, 1]) { B.cyl('plain', 0xffffff, s * 8.5, 2.3, z, 0.3, 4.6); B.sph('glow', 0x40a0d0, s * 8.1, 3, z, 0.2); }
    for (let i = 0; i < 8; i++) { const x = (i % 2 ? 1 : -1) * 6.3, z = -10 + i * 2.8; B.add('plain', new THREE.TorusGeometry(0.5, 0.15, 8, 20).rotateX(1.57), i % 3 ? 0xffffff : 0xff5040, x, 0.08, z, 1, 1, 1); }
    pointLight(a.scene, 0x60c8ff, 20, 20, 0, 4, -8); return a.done(); },
  cottage() { const a = room('cottage', "Bill's Sea Cottage", 13, 11, { wall: 0xc8d8d0, floor: 0x8a6a50 }); const B = a.B; a.win(-3.5); a.win(3.5); a.rug(0, 1, 4, 4, 0x2a7a8a);
    for (const s of [-1, 1]) { const x = s * 4.5; B.cyl('metal', 0x8a90a0, x, 0.2, -3.5, 1.2, 0.4); B.cyl('metal', 0x8a90a0, x, 3.1, -3.5, 1.2, 0.5); B.cyl('glow', 0x208060, x, 0.45, -3.5, 0.9, 0.1); a.circ(x, -3.5, 1.3); const gl = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 2.5, 24, 1, true), new THREE.MeshPhysicalMaterial({ color: 0x88ffdd, transparent: true, opacity: 0.25, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false })); gl.position.set(x, 1.65, -3.5); a.scene.add(gl); B.box('metal', 0x555566, s * 2.3, 3.2, -3.5, 2.4, 0.2, 0.2); }
    a.machine(0, -4.8, 0x208060); a.shelf(-6, 1.5, 1.57); a.table(3.5, 1.5, 1.8, 1.8); B.box('plaster', 0xd8c098, 3.5, 0.97, 1.5, 1.2, 0.02, 1); a.plant(5.8, 4.6); return a.done(); },
};

// Mt. Moon cave: winding tunnel
export const CAVE_PATH = [[0, 40, 6], [0, 26, 6], [-14, 14, 9], [-6, 0, 6], [12, -8, 10], [10, -24, 6], [-4, -34, 9], [-4, -48, 5]];
function caveD(x, z) { let best = 1e9; for (let i = 0; i < CAVE_PATH.length - 1; i++) { const [ax, az, aw] = CAVE_PATH[i], [bx, bz, bw] = CAVE_PATH[i + 1]; const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - (aw + (bw - aw) * t)); } return best; }
function cave() {
  const a = new Area('cave'), S3 = a.scene, R = rng(21); a.indoor = true; a.cave = true; a.name = 'Mt. Moon'; a.biome = 'cave';
  a.inside = (x, z) => caveD(x, z) < -0.6; a.ends = { west: { x: 0, z: 44, spawn: { x: 0, z: 40 } }, east: { x: -4, z: -51, spawn: { x: -4, z: -47 } } }; a.caveD = caveD;
  const L = indoorLight(S3, 0x9098b8, 0x302a30, 0.9, 0x07060c); L.intensity = 1.5; Object.assign(L.shadow.camera, { left: -30, right: 30, top: 55, bottom: -55, far: 120 }); L.position.set(15, 50, 15); L.shadow.camera.updateProjectionMatrix();
  S3.fog = new THREE.FogExp2(0x0a0a18, 0.012);
  const W = 70, D = 130, g = new THREE.PlaneGeometry(W, D, 105, 195).rotateX(-Math.PI / 2), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = caveD(x, z), n = fbm(x * 0.2, z * 0.2); let h = d < 0 ? 0 : smooth(0, 4, d) * 3.6 * (0.7 + n * 0.8) + Math.max(0, d) * 0.06; p.setY(i, h); g.attributes.uv.setXY(i, (x + h * 0.7) / 4, (z + h * 0.7) / 4); c.set(d < -0.5 ? 0x7a6e6a : 0x645e68).multiplyScalar(0.65 + n * 0.6); if (d > 3) c.multiplyScalar(0.4); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, ...surface('soil', 4), roughness: 0.9 })); m.receiveShadow = true; S3.add(m);
  const rocks = [], crys = [], mush = [], rubble = [];
  for (let i = 0; i < 4000; i++) { const x = (R() - 0.5) * 60, z = (R() - 0.5) * 120, d = caveD(x, z); if (d > 0.5 && d < 3 && R() < 0.5) rocks.push({ x, z, y: 0.2 + R() * 1.2, s: 1 + R() * 1.3, sy: 1.6, r: R() * 6, c: 0x807888 }); if (d > -0.3 && d < 1 && R() < 0.14) { rubble.push({ x, z, y: 0.1, s: 1, r: R() * 6, c: 0x706878 }); for (let k = 0; k < 5; k++) crys.push({ x: x + (R() - 0.5), z: z + (R() - 0.5), y: 0, s: 0.5 + R() * 1.1, r: R() * 6, rx: (R() - 0.5) * 1.1, c: (Math.floor(z / 10) % 2) ? 0x60c8ff : 0xc080ff }); } if (d < -2 && R() < 0.12) rubble.push({ x, z, y: 0, s: 0.08 + R() * 0.22, r: R() * 6, c: 0x8a8080 }); if (d > -1.2 && d < -0.6 && R() < 0.3) mush.push({ x, z, y: 0.2, s: 0.15 + R() * 0.15, sy: 0.6, c: 0x50ffb0 }); }
  inst(S3, vegLib().rock, vegLib().rockMat, rocks.concat(rubble));
  inst(S3, new THREE.OctahedronGeometry(0.3).scale(1, 3, 1).translate(0, 0.6, 0), crystalMat(), crys);
  inst(S3, new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 2, 2) }), mush);
  CAVE_PATH.forEach(([x, z], i) => pointLight(S3, [0x6090ff, 0xffa860, 0x60d0c0, 0xb080ff][i % 4], 22, 24, x, 4, z));
  for (const [x, z] of [[-17, 12], [16, -9]]) { const wm = waterMat(0x102060, 0x3070c0); const wp = new THREE.Mesh(new THREE.CircleGeometry(3, 32).rotateX(-Math.PI / 2), wm); wp.position.set(x, 0.05, z); S3.add(wp); a.circ(x, z, 3); a.updaters.push((dt, t) => (wm.uniforms.time.value = t)); }
  const B = new Batch(); for (const e of Object.values(a.ends)) { if (e.z < 0) B.box('glow', 0x4a5a68, e.x, 1.8, e.z + Math.sign(e.z) * 1.4, 4.6, 3.6, 0.2); B.at(e.x, 0, e.z + Math.sign(e.z) * 1.2, 0, () => { const hh = e.z > 0 ? 1 : 3.8; for (const s of [-1, 1]) B.box('wood', 0x6a4a30, s * 2.4, hh / 2, 0, 0.4, hh, 0.4); if (e.z > 0) return B.box('glow', 0x4a5a68, 0, 0.03, 0, 4.6, 0.05, 1.5); B.box('wood', 0x6a4a30, 0, 3.7, 0, 5.4, 0.4, 0.4); }); }
  B.cyl('rock', 0x8a8098, -4, 0.4, -38, 1.6, 0.8); a.circ(-4, -38, 1.7); B.build(S3, worldMats());
  a.follow = pointLight(S3, 0xffc890, 16, 16, 0, 5, 0);
  // mining clutter: supports, rails and supply crates
  const K = new Batch();
  for (const [x, z, r] of [[-3, 3.5, 0.5], [12.5, -17, 0.1], [-3, -42.5, 0]]) K.at(x, 0, z, r, () => { K.box('wood', 0x7a5a3a, 0, 0.5, 0, 1, 1, 1); K.box('wood', 0x8a6a48, 1.1, 0.4, 0.3, 0.8, 0.8, 0.8, { ry: 0.4 }); K.box('wood', 0x6a4a30, 0.2, 1.35, 0, 0.7, 0.7, 0.7, { ry: 0.3 }); });
  for (let i = 0; i < 16; i++) K.box('wood', 0x4a3424, 2.8, 0.03, 42 - i * 1.1, 2.2, 0.06, 0.35); for (const s of [-1, 1]) K.box('metal', 0x777780, 2.8 + s * 0.8, 0.1, 33.7, 0.1, 0.12, 17);
  K.box('metal', 0x55504c, 2.8, 0.7, 27, 1.7, 1, 2.2); for (let i = 0; i < 5; i++) K.add('rock', vegLib().rock, 0x8a8078, 2.8 + (R() - 0.5) * 0.8, 1.25, 27 + (R() - 0.5), 0.4, 0.5, 0.4); a.rect(2.8, 27, 0.9, 1.1);
  for (const [x, z] of [[4.5, 34], [-4.3, 30], [-12, 20], [-9, 2], [14, -2], [13, -22], [-9, -30], [-1, -44]]) { K.cyl('wood', 0x5a3a24, x, 1, z, 0.1, 2); K.sph('glow', 0xff9040, x, 2.2, z, 0.2, 1.3); }
  for (const [x, z] of [[-3, 3.5], [12.5, -17], [-3, -42.5]]) a.circ(x + 0.5, z, 1.1);
  K.build(S3, worldMats());
  const sp = particles(200, 0x80a0ff, 0.15), pos = sp.geometry.attributes.position; S3.add(sp); const seeds = Array.from({ length: 200 }, () => { const q = CAVE_PATH[Math.floor(R() * 8)]; return [q[0] + (R() - 0.5) * 12, R() * 4, q[1] + (R() - 0.5) * 12]; });
  a.updaters.push((dt, t) => { seeds.forEach((s, i) => pos.setXYZ(i, s[0] + Math.sin(t * 0.5 + i) , (s[1] + t * 0.2) % 4, s[2])); pos.needsUpdate = true; });
  return a;
}

const SHELLS = {
  home: ['Your House', 12, 10], lab: ["Professor Oak's Lab", 16, 14], center: ['Pokémon Center', 16, 12], mart: ['Poké Mart', 14, 11],
  museum: ['Pewter Museum of Science', 18, 12], p_gym: ['Pewter Gym', 18, 26, 'rock'], c_gym: ['Cerulean Gym', 18, 26, 'water'], cottage: ["Bill's Sea Cottage", 13, 11],
};
function hdRoom(id, kind) {
  const a = new Area(id); a.indoor = true;
  if (kind === 'cave') {
    Object.assign(a, { cave: true, name: 'Mt. Moon', biome: 'cave', caveD, inside: (x, z) => caveD(x, z) < -0.6, ends: { west: { x: 0, z: 44, spawn: { x: 0, z: 40 } }, east: { x: -4, z: -51, spawn: { x: -4, z: -47 } } } });
  } else {
    const [name, w, d, biome] = SHELLS[kind];
    Object.assign(a, { name, sub: '', hw: w / 2, hd: d / 2, spawn: { x: 0, z: d / 2 - 1.6 }, exit: { x: 0, z: d / 2 - 0.6, w: 1.5 }, inside: (x, z) => Math.abs(x) < w / 2 - 0.5 && Math.abs(z) < d / 2 - 0.5 });
    if (biome) a.biome = biome;
  }
  return buildRoom(a, kind) ? a : null;
}

export function buildInterior(id) {
  if (id === 'cave') return hdRoom(id, 'cave') || cave();
  const b = BUILDINGS.find((q) => q.to === id); const a = hdRoom(id, ROOMS[id] ? id : b.kind) || (ROOMS[id] || ROOMS[b.kind])(id); a.out = b; return a;
}
