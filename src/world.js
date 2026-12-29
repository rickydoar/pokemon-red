import * as THREE from 'three';
import { Batch, worldMats, clamp, lerp, smooth, fbm, noise, rng, surface, signTex, G, glowTex } from './core.js';
import { Foliage, wind, vegLib } from './env.js';
import * as SL from './hd/layout.js';
import { createSky, createHorizon } from './hd/sky.js';
import { buildSlice } from './hd/overworld.js';
import { buildSign } from './hd/town.js';

// =====================================================================
// Layout
// =====================================================================
export const ZONES = [
  { id: 'pallet', name: 'Pallet Town', sub: 'A quiet start by the southern sea', pts: [[0, 150]], w: 27, town: 1, entry: 'route1' },
  { id: 'route1', name: 'Route 1', sub: 'Meadows north to Viridian', pts: [[0, 125], [8, 100], [-6, 72], [0, 45]], w: 14, biome: 'meadow', enc: [['pidgey', 2, 4, 5], ['rattata', 2, 4, 5]], grass: SL.GRASS },
  { id: 'viridian', name: 'Viridian City', sub: 'The ever-green city', pts: [[0, 15]], w: 32, town: 1, entry: 'route1' },
  { id: 'route22', name: 'Route 22', sub: 'The long road toward the League', pts: [[-30, 12], [-60, 18], [-95, 10]], w: 12, biome: 'meadow', enc: [['mankey', 3, 5, 4], ['spearow', 3, 5, 4], ['nidoran', 3, 5, 4], ['rattata', 3, 5, 2]], grass: [[-64, 22, 6], [-84, 7, 6]] },
  { id: 'route2', name: 'Route 2', sub: 'Toward the old forest', pts: [[0, -15], [0, -55]], w: 12, biome: 'meadow', enc: [['caterpie', 3, 5, 3], ['weedle', 3, 5, 3], ['pidgey', 3, 5, 3], ['nidoran', 4, 5, 2]], grass: [[-6, -34, 5], [6, -44, 5]] },
  { id: 'forest', name: 'Viridian Forest', sub: 'Sunlight lost in the canopy', pts: [[0, -55], [-28, -75], [-30, -108], [10, -104], [28, -118], [22, -142], [0, -155]], w: 11, biome: 'forest', enc: [['caterpie', 4, 6, 4], ['weedle', 4, 6, 4], ['metapod', 5, 7, 2], ['kakuna', 5, 7, 2], ['pikachu', 5, 7, 2.2]], grass: [[-26, -76, 7], [-30, -100, 7], [-4, -105, 7], [26, -128, 6]] },
  { id: 'pewter', name: 'Pewter City', sub: 'Stone-gray and stubborn', pts: [[0, -188]], w: 33, town: 1, entry: 'forest', autumn: 1 },
  { id: 'route3', name: 'Route 3', sub: 'Autumn hills below Mt. Moon', pts: [[30, -190], [65, -200], [100, -192], [138, -200]], w: 13, biome: 'autumn', autumn: 1, rocky: 1, enc: [['spearow', 7, 10, 3], ['jigglypuff', 8, 10, 2.5], ['sandshrew', 8, 10, 3], ['mankey', 8, 10, 3], ['nidoran', 8, 10, 2]], grass: [[62, -206, 6], [92, -188, 6]] },
  { id: 'moonfoot', name: 'Mt. Moon Foothills', sub: 'Base camp before the caves', pts: [[145, -202]], w: 15, autumn: 1, rocky: 1, entry: 'route3', flat: 1 },
  { id: 'route4', name: 'Route 4', sub: 'Downhill to the water capital', pts: [[218, -225], [245, -218], [265, -212]], w: 13, biome: 'meadow', enc: [['ekans', 10, 12, 4], ['sandshrew', 10, 12, 3], ['spearow', 10, 12, 3], ['jigglypuff', 10, 12, 2]], grass: [[240, -226, 6]] },
  { id: 'cerulean', name: 'Cerulean City', sub: 'City of canals and blossoms', pts: [[292, -210]], w: 33, town: 1, entry: 'route4', cherry: 1 },
  { id: 'route24', name: 'Nugget Bridge', sub: 'Five challengers guard the crossing', pts: [[292, -240], [292, -300]], w: 4.2, path: 0, bridge: 1 },
  { id: 'route25', name: 'Route 25', sub: 'The cape at the end of the line', pts: [[292, -302], [320, -310], [352, -308]], w: 13, biome: 'meadow', enc: [['oddish', 12, 14, 4], ['abra', 11, 13, 2], ['psyduck', 12, 14, 3], ['magikarp', 12, 14, 1.5], ['pidgey', 12, 14, 2]], grass: [[314, -316, 6], [334, -302, 5]] },
];
export const ZONE = Object.fromEntries(ZONES.map((z) => [z.id, z]));
ZONE.cave = { id: 'cave', name: 'Mt. Moon', sub: 'Where the moonlight crystals grow', biome: 'cave', enc: [['zubat', 8, 11, 4], ['geodude', 8, 11, 3], ['paras', 9, 11, 3], ['clefairy', 9, 11, 2.2]] };
ZONE.route24.entry = 'cerulean'; ZONE.route24.biome = 'water';

// buildings: door faces local +z rotated by ry
const F = Math.PI / 2;
export const BUILDINGS = [
  { id: 'home', kind: 'house', x: -13, z: 146, ry: 0, w: 9, d: 7, roof: 0xb8402e, label: null, to: 'home' },
  { id: 'rivalhome', kind: 'house', x: 13, z: 145, ry: 0, w: 9, d: 7, roof: 0x3a68a8, locked: "No one's home. The door is locked." },
  { id: 'lab', kind: 'lab', x: 12, z: 164, ry: -F, w: 13, d: 9, roof: 0x7a6a9a, label: 'OAK LAB', to: 'lab', wall: 0xe8dcc4 },
  { id: 'v_center', kind: 'center', x: -18, z: 26, ry: F, to: 'v_center' },
  { id: 'v_mart', kind: 'mart', x: 18, z: 8, ry: -F, to: 'v_mart' },
  { kind: 'house', x: -17, z: -1, ry: F, w: 8, d: 7, roof: 0x4a7a4a, locked: 'The Trainer School is closed for the weekend.' },
  { kind: 'house', x: 17, z: 27, ry: -F, w: 8, d: 7, roof: 0xc07a30, locked: 'You hear someone napping inside.' },
  { id: 'p_museum', kind: 'museum', x: -2, z: -208, ry: 0, w: 18, d: 9, roof: 0x6a6e78, label: 'MUSEUM', to: 'museum', wall: 0xd8d0c0 },
  { id: 'p_gym', kind: 'gym', x: -20, z: -186, ry: F, w: 13, d: 10, roof: 0x8a7048, label: 'PEWTER GYM', to: 'p_gym', wall: 0xc8b8a0 },
  { id: 'p_center', kind: 'center', x: 18, z: -172, ry: -F, to: 'p_center' },
  { id: 'p_mart', kind: 'mart', x: 19, z: -205, ry: -F * 0.6, to: 'p_mart' },
  { id: 'm_center', kind: 'center', x: 140, z: -210, ry: 0, to: 'm_center' },
  { id: 'c_gym', kind: 'gym', x: 274, z: -226, ry: 0.5, w: 13, d: 10, roof: 0x2a8ac8, label: 'CERULEAN GYM', to: 'c_gym', wall: 0xe8eef2 },
  { id: 'c_center', kind: 'center', x: 310, z: -222, ry: -0.6, to: 'c_center' },
  { id: 'c_mart', kind: 'mart', x: 313, z: -204, ry: -F, to: 'c_mart' },
  { kind: 'house', x: 300, z: -189, ry: Math.PI, w: 8, d: 7, roof: 0xd06a8a, locked: 'A note reads: "Gone fishing."' },
  { kind: 'house', x: 279, z: -192, ry: Math.PI - 0.4, w: 8, d: 7, roof: 0x3a9a98, locked: 'The bike shop is sold out. Again.' },
  { id: 'cottage', kind: 'house', x: 358, z: -308, ry: -F, w: 9, d: 7, roof: 0x2a7a8a, label: "BILL", to: 'cottage' },
];
for (const b of BUILDINGS) {
  if (b.kind === 'center') Object.assign(b, { w: 10, d: 8, roof: 0xd8402e, label: 'POKÉMON CENTER', wall: 0xf4eadc });
  if (b.kind === 'mart') Object.assign(b, { w: 8, d: 7, roof: 0x2a78c8, label: 'POKÉ MART', wall: 0xeef0f0 });
  b.fx = Math.sin(b.ry); b.fz = Math.cos(b.ry);
  b.door = { x: b.x + b.fx * (b.d / 2 + 1.2), z: b.z + b.fz * (b.d / 2 + 1.2) };
}
export const BUILDING = Object.fromEntries(BUILDINGS.filter((b) => b.id).map((b) => [b.id, b]));

export const PONDS = [[-16, 166, 3.5, 0], [-14, 36, 3, 1], [-13, -168, 3, 0], [292, -207, 5, 1]];
// open ground kept clear for the title shot
const CLEARING = [[0, 156], [1, 176]];
export const CAVES = { west: { x: 158, z: -201, ry: -F }, east: { x: 207, z: -227, ry: 1.3 } };

function segDist(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz; const t = l ? clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l, 0, 1) : 0; return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); }
export function zoneDist(zn, x, z) { if (zn.pts.length === 1) return segDist(x, z, zn.pts[0], zn.pts[0]); let d = 1e9; for (let i = 0; i < zn.pts.length - 1; i++) d = Math.min(d, segDist(x, z, zn.pts[i], zn.pts[i + 1])); return d; }
function field(x, z) {
  let best = 1e9, bz = null, cd = 1e9, town = 0, aut = 0, rok = 0, frs = 0, br = 1e9;
  for (const zn of ZONES) {
    const d = zoneDist(zn, x, z), e = d - zn.w;
    if (e < best) { best = e; bz = zn; }
    if (!zn.bridge && !zn.town) cd = Math.min(cd, d);
    const infl = smooth(30, -4, e);
    if (zn.town || zn.flat) town = Math.max(town, smooth(8, -2, e));
    if (zn.autumn) aut = Math.max(aut, infl);
    if (zn.rocky) rok = Math.max(rok, infl);
    if (zn.id === 'forest') frs = Math.max(frs, infl);
    if (zn.bridge) br = d;
  }
  return { e: best, zn: bz, cd, town, aut, rok, frs, br };
}
export function zoneAt(x, z) { let best = 1e9, bz; for (const zn of ZONES) { const e = zoneDist(zn, x, z) - zn.w; if (e < best) { best = e; bz = zn; } } return bz; }
// league-region water: sea in south, river under bridge
const waterK = (x, z) => {
  const sea = smooth(178, 196, z + Math.sin(x * 0.02) * 3 - Math.max(0, Math.abs(x) - 60) * 0.15);
  const river = (1 - smooth(14, 22, Math.abs(z + 270 + Math.sin(x * 0.05) * 2))) * smooth(170, 230, x);
  return Math.max(sea, river);
};
function heightRaw(x, z, f) {
  const roll = (fbm(x * 0.03, z * 0.03) - 0.5) * 1.6 * (1 - f.town) * smooth(1, 8, f.cd);
  let outside = Math.max(0, f.e - 1);
  let h = roll + outside * 0.25 + Math.min(outside, 60) * 0.25 * fbm(x * 0.02 + 5, z * 0.02) * 2 + (fbm(x * 0.08, z * 0.08) - 0.5) * Math.min(outside, 10) * 0.4;
  // Mt. Moon massif
  const mm = Math.hypot((x - 184) / 1.0, (z + 215) / 1.6);
  const mass = smooth(62, 10, mm) * smooth(2, 14, f.e);
  if (mass > 0) h += mass * (55 + fbm(x * 0.08, z * 0.08) * 40) ;
  // ease terrain down near the grid edge into the outer land
  for (const [px, pz, r] of PONDS) { const d = Math.hypot(x - px, z - pz); if (d < r + 3) h = lerp(h, -2.2, smooth(r + 2, r - 1.5, d)); }
  const wk = waterK(x, z);
  if (wk > 0) h = lerp(h, -6, wk);
  return h;
}
export const WATER_Y = -0.9;
const X0 = -230, Z0 = -440, S = 720, N = 360, ST = S / N;
let HG_ = null;
export function groundY(x, z) {
  if (sliceF && z > 46 && Math.abs(x) < 108) {
    const h = sliceF.height(x, z);
    if (SL.onBridge(x, z)) return Math.max(h, SL.bridgeY(x, z));
    if (SL.onDock(x, z)) return Math.max(h, SL.DOCK.y);
    return h;
  }
  return legacyY(x, z);
}
let sliceF = null;
function legacyY(x, z) {
  if (Math.abs(x - 292) < 4 && z < -244 && z > -296) return 0.05;
  const fx = clamp((x - X0) / ST, 0, N - 0.001), fz = clamp((z - Z0) / ST, 0, N - 0.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, W = N + 1;
  return lerp(lerp(HG_[j * W + i], HG_[j * W + i + 1], u), lerp(HG_[(j + 1) * W + i], HG_[(j + 1) * W + i + 1], u), v);
}

// =====================================================================
// Area: shared collision + entity container
// =====================================================================
export class Area {
  constructor(id) { this.id = id; this.scene = new THREE.Scene(); this.cols = []; this.grid = {}; this.anchors = {}; this.doors = {}; this.updaters = []; this.indoor = false; this.ground = () => 0; this.inside = () => true; }
  circ(x, z, r, tall = 0) { this.addCol({ x, z, r, tall }); }
  rect(x, z, hw, hd, ry = 0, tall = 0) { this.addCol({ x, z, hw, hd, c: Math.cos(ry), s: Math.sin(ry), tall, ry }); }
  addCol(c) { this.cols.push(c); const ext = c.r || Math.hypot(c.hw, c.hd); for (let i = Math.floor((c.x - ext) / 10); i <= Math.floor((c.x + ext) / 10); i++) for (let j = Math.floor((c.z - ext) / 10); j <= Math.floor((c.z + ext) / 10); j++) (this.grid[i + ',' + j] ||= []).push(c); }
  near(x, z) { return this.grid[Math.floor(x / 10) + ',' + Math.floor(z / 10)] || []; }
  hitTest(c, x, z, r) {
    if (c.r) { const d = Math.hypot(x - c.x, z - c.z); if (d < c.r + r) { const k = (c.r + r - d) / (d || 1); return [(x - c.x) * k, (z - c.z) * k]; } return null; }
    const dx = x - c.x, dz = z - c.z; const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
    const px = clamp(lx, -c.hw, c.hw), pz = clamp(lz, -c.hd, c.hd); let ox = lx - px, oz = lz - pz; const d = Math.hypot(ox, oz);
    if (d >= r) return null;
    if (d < 1e-5) { const a = c.hw - Math.abs(lx), b = c.hd - Math.abs(lz); if (a < b) { ox = Math.sign(lx || 1) * (a + r); oz = 0; } else { ox = 0; oz = Math.sign(lz || 1) * (b + r); } }
    else { ox *= (r - d) / d; oz *= (r - d) / d; }
    return [ox * c.c + oz * c.s, -ox * c.s + oz * c.c];
  }
  resolve(p, r) {
    for (let it = 0; it < 2; it++) {
      const seen = new Set();
      for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (const c of this.near(p.x + ox * r, p.z + oz * r)) { if (seen.has(c)) continue; seen.add(c); const push = this.hitTest(c, p.x, p.z, r); if (push) { p.x += push[0]; p.z += push[1]; } }
    }
    return p;
  }
  blocked(x, z, r, tallOnly = false) { for (const [ox, oz] of r ? [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]] : [[0, 0]]) for (const c of this.near(x + ox * r, z + oz * r)) if ((!tallOnly || c.tall) && this.hitTest(c, x, z, r)) return true; return false; }
  move(p, dx, dz, r) {
    const nx = p.x + dx, nz = p.z + dz;
    if (this.inside(nx, nz)) { p.x = nx; p.z = nz; } else if (this.inside(nx, p.z)) p.x = nx; else if (this.inside(p.x, nz)) p.z = nz;
    const q = this.resolve({ x: p.x, z: p.z }, r); if (this.inside(q.x, q.z)) { p.x = q.x; p.z = q.z; }
  }
  update(dt, t, cam) { for (const u of this.updaters) u(dt, t, cam); }
}
export const inBuilding = (b, x, z, m = 0) => { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.ry), s = Math.sin(b.ry); return Math.abs(dx * c - dz * s) < b.w / 2 + m && Math.abs(dx * s + dz * c) < b.d / 2 + m; };

// =====================================================================
// Building kit
// =====================================================================
const gable = (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.lineTo(-0.5, 0); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(Math.PI / 2); })();
export function textPlane(text, w, h, o) { const t = signTex(text, o); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.6 })); }

function window_(b, x, y, z, ry, trim, lit, shut) {
  b.box('wood', trim, x, y, z, 1.4, 1.5, 0.2, { ry });
  const fx = Math.sin(ry), fz = Math.cos(ry), sx = Math.cos(ry), sz = -Math.sin(ry);
  const at = (u, f) => [x + sx * u + fx * f, z + sz * u + fz * f];
  let [px, pz] = at(0, 0.06);
  b.box(lit ? 'glow' : 'plain', lit ? 0x5a3c22 : 0x23384e, px, y, pz, 1.15, 1.25, 0.12, { ry });
  [px, pz] = at(0, 0.12); b.box('wood', trim, px, y, pz, 0.08, 1.3, 0.06, { ry }); b.box('wood', trim, px, y, pz, 1.2, 0.08, 0.06, { ry });
  [px, pz] = at(0, 0.2); b.box('wood', 0x6a4630, px, y - 0.9, pz, 1.5, 0.3, 0.4, { ry });
  for (let i = 0; i < 5; i++) { [px, pz] = at((i - 2) * 0.28, 0.25); b.sph('plain', i % 2 ? 0xff6a7a : 0xffd04a, px, y - 0.68, pz, 0.11); b.sph('plain', 0x3a7a2a, px, y - 0.75, pz, 0.14, 0.6); }
  if (shut) for (const s of [-1, 1]) { [px, pz] = at(s * 0.95, 0.08); b.box('wood', shut, px, y, pz, 0.45, 1.5, 0.08, { ry }); }
}
function buildHouse(area, B2, b, R) {
  const { w, d } = b, wall = b.wall || [0xe8d8b8, 0xd8c0a0, 0xd0d8c8][Math.floor(R() * 3)], trim = 0xf0e8d8, dark = 0x5a3a28;
  const h = { gym: 5.5, museum: 5.5, center: 4.2, lab: 4.4 }[b.kind] || 3.6;
  const front = new THREE.Group(); front.position.set(b.x, 0, b.z); front.rotation.y = b.ry; area.scene.add(front);
  const pub = ['gym', 'museum', 'center', 'mart'].includes(b.kind);
  B2.at(b.x, -0.05, b.z, b.ry, () => {
    B2.box('brick', 0x9a9088, 0, 0.3, 0, w + 0.3, 0.8, d + 0.3, { ao: 1 });
    B2.box(b.kind === 'museum' || b.id === 'p_gym' ? 'brick' : 'plaster', wall, 0, h / 2, 0, w, h, d, { ao: 3 });
    B2.box('wood', pub ? b.roof : dark, 0, h - 0.1, 0, w + 0.2, 0.25, d + 0.2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B2.box('wood', pub ? trim : dark, sx * w / 2, h / 2, sz * d / 2, 0.3, h, 0.3);
    const rh = d * (pub ? 0.25 : 0.4);
    B2.add('plaster', gable, wall, 0, h, 0, w, rh, d);
    const slope = Math.atan2(rh, d / 2), len = Math.hypot(rh, d / 2) + 0.9;
    for (const s of [-1, 1]) B2.box('tile', b.roof, 0, h + rh / 2 + 0.02, s * (d / 4 + 0.3), w + 1.4, 0.25, len, { rx: s * slope });
    B2.box('tile', new THREE.Color(b.roof).multiplyScalar(0.7).getHex(), 0, h + rh + 0.2, 0, w + 1.5, 0.35, 0.5);
    // door
    const dz = d / 2, dw = pub ? 2.4 : 1.5;
    B2.box('wood', pub ? trim : dark, 0, 1.35, dz, dw + 0.5, 2.8, 0.3);
    if (pub) for (const s of [-1, 1]) { B2.box('plain', 0x3a6a88, s * dw / 4, 1.3, dz + 0.12, dw / 2 - 0.08, 2.4, 0.12); B2.box('wood', trim, 0, 1.3, dz + 0.18, 0.1, 2.5, 0.06); }
    else { B2.box('wood', 0x8a5030, 0, 1.3, dz + 0.12, dw, 2.5, 0.12); B2.sph('metal', 0xd0a040, 0.5, 1.25, dz + 0.22, 0.07); }
    B2.box('paving', 0xb0a898, 0, 0.08, dz + 0.7, dw + 1.2, 0.2, 1.4);
    // awning
    if (b.kind !== 'museum') {
      B2.box(pub ? 'plain' : 'tile', b.roof, 0, pub ? 2.95 : 3.0, dz + 0.6, dw + 1.6, 0.18, 1.4, { rx: 0.12 });
      if (b.kind === 'gym' || !pub) for (const s of [-1, 1]) B2.cyl('plain', trim, s * (dw / 2 + 0.6), 1.45, dz + 1.1, 0.12, 2.9);
    }
    B2.sph('glow', 0xffb060, dw / 2 + 0.5, 2.3, dz + 0.25, 0.16);
    // windows
    const nW = w > 11 ? 2 : 1;
    for (const s of [-1, 1]) for (let i = 0; i < nW; i++) { const x = s * (dw / 2 + 1.3 + i * 2.6 + (w > 9 ? 0.4 : -0.2)); if (Math.abs(x) < w / 2 - 0.8) window_(B2, x, 1.9, dz, 0, trim, R() < 0.5, pub ? 0 : b.roof); }
    for (const s of [-1, 1]) window_(B2, s * w / 2, 1.9, s * 0.5, s * Math.PI / 2, trim, R() < 0.4, pub ? 0 : b.roof);
    window_(B2, -w / 4, 1.9, -dz, Math.PI, trim, false, 0); window_(B2, w / 4, 1.9, -dz, Math.PI, trim, true, 0);
    if (b.kind === 'house') {
      B2.box('brick', 0xa06048, w / 4, h + rh * 0.6, -d / 5, 1, rh + 1.2, 1); B2.box('brick', 0x807068, w / 4, h + rh * 1.1 + 0.6, -d / 5, 1.25, 0.25, 1.25);
      b.chimney = new THREE.Vector3(w / 4, h + rh * 1.1 + 0.9, -d / 5).applyAxisAngle(new THREE.Vector3(0, 1, 0), b.ry).add(new THREE.Vector3(b.x, 0, b.z));
    }
    if (b.kind === 'lab') { B2.cyl('wood', 0x8a6a50, -w / 3, h + rh + 1, 0, 0.15, 5); for (let i = 0; i < 3; i++) B2.box('metal', 0x8a9aa0, w / 5 + (i - 1) * 1.4, h + rh / 2 + 0.35, d / 4, 1.2, 0.1, 2.2, { rx: slope }); }
    if (b.kind === 'museum') { for (let i = -3; i <= 3; i++) if (i) B2.cyl('plain', trim, i * 2.5, h / 2, dz + 1.2, 0.3, h); B2.add('plaster', gable, trim, 0, h, dz + 0.8, 1.6, 2.2, w * 0.95, { ry: Math.PI / 2 }); }
    if (b.kind === 'gym') for (const s of [-1, 1]) { B2.box('plain', b.roof, s * (w / 2 - 1), 3, dz + 0.12, 1, 3.4, 0.1); B2.sph('metal', 0xe0b040, s * (w / 2 - 1), 3.6, dz + 0.2, 0.3); }
    if (b.kind === 'center' || b.kind === 'mart') {
      const by = h + rh + 1.0; B2.cyl('plain', trim, 0, h + rh, 0, 0.5, 1.6); B2.sph('plain', b.roof, 0, by, 0, 1.1); B2.add('plain', new THREE.SphereGeometry(1.12, 20, 8, 0, 6.2832, Math.PI / 2, Math.PI / 2), 0xffffff, 0, by, 0, 1, 1, 1);
      B2.cyl('plain', 0x111111, 0, by, 0, 1.14, 0.15); B2.sph('plain', 0x111111, 0, by, 1.05, 0.38); B2.sph('glow', 0x8899aa, 0, by, 1.25, 0.24);
    }
    for (const s of [-1, 1]) { B2.cyl('plain', 0xa05a3a, s * (w / 2 - 0.4), 0.35, dz + 0.7, 0.35, 0.7); for (let i = 0; i < 5; i++) B2.sph('plain', i % 2 ? 0x2f5a22 : 0x3c6c28, s * (w / 2 - 0.4) + Math.cos(i * 1.3) * 0.2, 0.95 + (i % 3) * 0.18, dz + 0.7 + Math.sin(i * 1.3) * 0.2, 0.3); }
  });
  if (b.label) { const sp = textPlane(b.label, 3.6, 0.75, { bg: '#' + new THREE.Color(b.roof).multiplyScalar(0.5).getHexString() }); sp.position.set(0, b.kind === 'museum' ? 4.3 : h > 4 ? 3.6 : 3.3, d / 2 + (h > 4 ? 0.12 : 1.36)); front.add(sp); if (b.kind === 'mart') sp.position.set(0, 3.45, d / 2 + 0.16); }
  if (b.kind === 'lab') {
    const mill = new THREE.Group(); mill.position.set(-w / 3, h + d * 0.4 + 3.4, 0.4); front.add(mill);
    const wm = new THREE.MeshStandardMaterial({ color: 0xe8e0d0 }); for (let i = 0; i < 8; i++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2, 0.05), wm); const a = i * Math.PI / 4; bl.position.set(Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0); bl.rotation.z = a - Math.PI / 2; bl.castShadow = true; mill.add(bl); }
    area.updaters.push((dt) => (mill.rotation.z += dt * 1.2));
  }
  area.rect(b.x, b.z, w / 2 + 0.2, d / 2 + 0.2, b.ry, h);
}

function fence(area, B2, x0, z0, x1, z1, col = 0xeee6d4) {
  const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), n = Math.round(L / 0.8);
  for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n); B2.box('wood', col, x, groundY(x, z) + 0.5, z, 0.12, 1.1, 0.18, { ry: a }); }
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  for (const y of [0.35, 0.8]) B2.box('wood', col, mx, groundY(mx, mz) + y, mz, 0.08, 0.12, L, { ry: a });
  area.rect(mx, mz, 0.15, L / 2, a);
}
function lamp(area, B2, x, z) { const y = groundY(x, z); B2.cyl('metal', 0x2a3034, x, y + 1.8, z, 0.08, 3.6); B2.cyl('metal', 0x2a3034, x, y + 0.25, z, 0.2, 0.5); B2.sph('glow', 0xffc080, x, y + 3.75, z, 0.24, 1.2); B2.add('metal', G.cone, 0x2a3034, x, y + 4.1, z, 0.7, 0.35, 0.7); area.circ(x, z, 0.25); }
function bench(area, B2, x, z, ry) { B2.at(x, groundY(x, z), z, ry, () => { B2.box('wood', 0x9a6a40, 0, 0.5, 0, 2, 0.1, 0.55); B2.box('wood', 0x9a6a40, 0, 0.9, -0.28, 2, 0.4, 0.08); for (const s of [-1, 1]) B2.box('metal', 0x222222, s * 0.85, 0.25, 0, 0.08, 0.5, 0.5); }); area.rect(x, z, 1, 0.3, ry); }
function flowerbed(area, B2, x, z, r, R) { const y = groundY(x, z); B2.cyl('brick', 0xa89888, x, y + 0.2, z, r, 0.45); B2.cyl('plaster', 0x4a3020, x, y + 0.22, z, r - 0.15, 0.45); for (let i = 0; i < r * 14; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * (r - 0.3); B2.add('plain', G.blob, 0x3a6a24, x + Math.cos(a) * d, y + 0.5, z + Math.sin(a) * d, 0.5, 0.4, 0.5); B2.add('plain', G.blob, [0xff5070, 0xffcc30, 0xffffff, 0xc080ff][i % 7 % 4], x + Math.cos(a) * d, y + 0.72, z + Math.sin(a) * d, 0.24, 0.18, 0.24); } area.circ(x, z, r); }
export function groundSign(area, x, z, ry, text) {
  if (SL.inSlice(x, z) && buildSign(area, x, z, ry, text)) return;
  const B2 = new Batch(), y = area.ground(x, z); B2.at(x, y, z, ry, () => { for (const s of [-1, 1]) B2.box('wood', 0x6a4a30, s * 0.7, 0.7, 0, 0.14, 1.5, 0.14); B2.box('wood', 0x5a3a24, 0, 1.35, 0, 1.8, 0.8, 0.12); B2.box('tile', 0x8a4a30, 0, 1.8, 0, 2.1, 0.12, 0.4); }); B2.build(area.scene, worldMats());
  const sp = textPlane(text, 1.65, 0.62, { bg: '#3a2618' }); sp.position.set(x + Math.sin(ry) * 0.07, y + 1.35, z + Math.cos(ry) * 0.07); sp.rotation.y = ry; area.scene.add(sp); area.rect(x, z, 0.9, 0.15, ry);
}

// keep NPC spots clear of decoration
export const RESERVED = [];
const MIST = new THREE.Color(0x6f8f78);
const reservedHit = (x, z, m) => RESERVED.some(([a, b]) => Math.hypot(a - x, b - z) < m);

function inGrass(x, z, m = 0) { for (const zn of ZONES) if (zn.grass) for (const [gx, gz, r] of zn.grass) if (Math.hypot(x - gx, (z - gz)) < r + m + (noise(x * 0.3, z * 0.3) - 0.5) * 3) return true; return false; }
export { inGrass };

export function buildOverworld() {
  const area = new Area('world'), S3 = area.scene, R = rng(11);
  area.ground = groundY;
  area.inside = (x, z) => { if (z > 60 && Math.abs(x) < 100) return SL.walkable(x, z); for (const zn of ZONES) if (zoneDist(zn, x, z) < zn.w) return true; return false; };
  area.light = createSky(S3, { far: 140 });
  // paths from doors to town centers
  const walks = BUILDINGS.map((b) => { const zn = zoneAt(b.x, b.z); return [[b.door.x, b.door.z], zn.pts[zn.pts.length - 1]]; });
  for (const zn of ZONES) if (zn.town) for (const o of ZONES) if (o.pts.length > 1) for (const e of [o.pts[0], o.pts[o.pts.length - 1]]) if (Math.hypot(e[0] - zn.pts[0][0], e[1] - zn.pts[0][1]) < zn.w + 8) walks.push([zn.pts[0], e]);
  walks.push([[145, -202], [158, -201]]);

  // terrain
  const W = N + 1; HG_ = new Float32Array(W * W);
  const geo = new THREE.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2).translate(X0 + S / 2, 0, Z0 + S / 2);
  const P = geo.attributes.position, col = new Float32Array(W * W * 3), UV = geo.attributes.uv;
  const cG1 = new THREE.Color(0x3a6420), cG2 = new THREE.Color(0x68802a), cFor = new THREE.Color(0x2a4520), cAut = new THREE.Color(0x8a6a30), cPath = new THREE.Color(0x9a7c58), cRock = new THREE.Color(0x7a7268), cSand = new THREE.Color(0xc0a878), c = new THREE.Color();
  for (let i = 0; i < W * W; i++) {
    const x = P.getX(i), z = P.getZ(i), f = field(x, z), h = heightRaw(x, z, f); HG_[i] = h; P.setY(i, h); UV.setXY(i, x / 6, z / 6);
    const n = fbm(x * 0.05 + 3, z * 0.05), n2 = noise(x * 0.4, z * 0.4);
    c.copy(cG1).lerp(cG2, smooth(0.35, 0.65, n)); c.lerp(cFor, f.frs * 0.8); c.lerp(cAut, f.aut * 0.55); c.lerp(cRock, f.rok * smooth(0.4, 0.6, n) * 0.7);
    let cd = f.cd; if (f.e < 20 || (x > 330)) for (const [a, b] of walks) if (Math.abs(a[0] - x) < 45 && Math.abs(a[1] - z) < 45) cd = Math.min(cd, segDist(x, z, a, b));
    if (f.zn.town) cd = Math.min(cd, zoneDist(f.zn, x, z) - 5);
    c.lerp(cPath, smooth(3.6, 1.8, cd + (n2 - 0.5) * 1.5));
    if (f.frs < 0.5) c.lerp(cRock, smooth(6, 22, h + n * 8));
    c.lerp(cSand, smooth(0, -0.8, h));
    if (inGrass(x, z, 1)) c.multiplyScalar(0.7);
    c.multiplyScalar(0.9 + n2 * 0.2); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  sliceF = SL.getSliceField(legacyY);
  // sink the coarse legacy mesh under the detailed slice terrain
  for (let i = 0; i < W * W; i++) { const x = P.getX(i), z = P.getZ(i); if (z > SL.BOUNDS.z0 + 1 && Math.abs(x) < 109) P.setY(i, Math.min(P.getY(i), sliceF.height(x, z)) - 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, ...surface('soil', 2), roughness: 0.95 })); ground.receiveShadow = true; S3.add(ground);
  // terrain fringe beyond the grid
  buildFringe(S3);
  createHorizon(S3, { x: 130, z: -80, radius: 600, height: 260, openSouth: true });
  area.updaters.push((dt, t, cam) => { wind.value = t; area.light.update(dt, t, cam); });

  // buildings batched by zone
  const batches = {}; const bz = (x, z) => (batches[zoneAt(x, z).id] ||= new Batch());
  for (const b of BUILDINGS) if (!SL.inSlice(b.x, b.z)) buildHouse(area, bz(b.x, b.z), b, R);
  const fol = new Foliage(5);
  const addFol = fol.add.bind(fol); fol.add = (k, x, y, z, s, c) => (SL.inSlice(x, z) ? {} : addFol(k, x, y, z, s, c));
  const circ = area.circ.bind(area); area.circ = (x, z, r, t) => { if (!SL.inSlice(x, z)) circ(x, z, r, t); };
  const clear = (x, z, m) => !BUILDINGS.some((b) => inBuilding(b, x, z, m) || Math.hypot(b.door.x - x, b.door.z - z) < m + 3) && !reservedHit(x, z, m + 2) && !walks.some(([a, b]) => segDist(x, z, a, b) < m + 3) && segDist(x, z, ...CLEARING) > 9 + m && !PONDS.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + m + 3);

  // town dressing
  // ease terrain down near the grid edge into the outer land
  for (const [px, pz, r, fnt] of PONDS) {
    if (SL.inSlice(px, pz)) continue;
    area.circ(px, pz, r + 1.2);
    if (fnt) { const pr = [[r + 0.2, -2], [r + 1.5, -0.2], [r + 1.5, 0.4], [r + 1.6, 0.45], [r + 1.6, 0.6], [r + 0.9, 0.6], [r + 0.9, -2]].map((q) => new THREE.Vector2(...q)); bz(px, pz).add('brick', new THREE.LatheGeometry(pr, 48), 0xa89c88, px, 0, pz, 1, 1, 1, { uv: 1.5 }); }
    else for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; const x = px + Math.cos(a) * (r + 0.9), z = pz + Math.sin(a) * (r + 0.9); fol.add('rock', x, groundY(x, z) - 0.1, z, 0.5 + R() * 0.5); }
    if (fnt) { const B2 = bz(px, pz); B2.cyl('plain', 0xc8c0b0, px, -0.3, pz, 0.35, 2.5); B2.cyl('plain', 0xc8c0b0, px, 0.8, pz, 1.3, 0.25); B2.cyl('plain', 0xc8c0b0, px, 1.4, pz, 0.18, 1.2); fountain(area, px, 2.0, pz); }
  }
  for (const zn of ZONES) if (zn.town && zn.id !== 'pallet') {
    const [cx, cz] = zn.pts[0];
    // paved plaza
    if (zn.id === 'cerulean') bz(cx, cz).add('paving', new THREE.RingGeometry(6.5, 10, 48).rotateX(-Math.PI / 2), 0xc8b8a0, cx, 0.04, cz + 3, 1, 1, 1);
    else if (zn.id !== 'pallet') bz(cx, cz).add('paving', new THREE.CylinderGeometry(7.5, 7.6, 0.2, 48), zn.id === 'pewter' ? 0x9a948c : 0xc8b8a0, cx, -0.06, cz, 1, 1, 1);
    let placed = 0;
    for (let i = 0; i < 400 && placed < 34; i++) {
      const a = R() * 6.28, d = 9 + R() * (zn.w - 6), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (!clear(x, z, 2.5) || z > 176 || area.blocked(x, z, 3) || ZONES.some((o) => o.pts.length > 1 && zoneDist(o, x, z) < 9)) continue;
      const B2 = bz(x, z), k = placed++ % 6;
      if (k === 0) lamp(area, B2, x, z); else if (k === 1) flowerbed(area, B2, x, z, 1.3, R); else if (k === 2) bench(area, B2, x, z, Math.atan2(cx - x, cz - z));
      else if (k === 3) { fol.add('bush', x, -0.1, z, 1.3); area.circ(x, z, 1); }
      else if (d > 14) { fol.add(zn.autumn ? 'autumn' : zn.cherry ? 'cherry' : 'tree', x, groundY(x, z), z, 0.8 + R() * 0.3); area.circ(x, z, 0.5, 6); }
      else { fol.add('bush', x, -0.1, z, 1); area.circ(x, z, 0.8); }
    }
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, rr = zn.id === 'cerulean' ? 11 : 8.6, x = cx + Math.cos(a) * rr, z = cz + (zn.id === 'cerulean' ? 3 : 0) + Math.sin(a) * rr; if (clear(x, z, -1.5) && !area.blocked(x, z, 1)) lamp(area, bz(cx, cz), x, z); }
  }
  let B2;
  // route gate arches
  for (const [x, z, ry, t] of [[0, -18, 0, 'ROUTE 2'], [-1, -55, 0.4, 'VIRIDIAN FOREST'], [34, -191, -1.4, 'ROUTE 3']]) {
    B2 = bz(x, z); B2.at(x, groundY(x, z), z, ry, () => { for (const s of [-1, 1]) { B2.box('brick', 0x9a9080, s * 4, 0.6, 0, 1.2, 1.4, 1.2); B2.box('wood', 0x7a5034, s * 4, 2.6, 0, 0.5, 5.4, 0.5); } B2.box('wood', 0x7a5034, 0, 5, 0, 10, 0.5, 0.6); B2.box('tile', 0x8a3a2a, 0, 5.4, 0, 11, 0.3, 1.4); for (let i = 0; i < 10; i++) B2.add('plain', G.cone, [0xe04a4a, 0xf0c040, 0x4a90e0, 0x60c060][i % 4], (i - 4.5) * 0.75, 4.45, 0.4, 0.4, 0.5, 0.05, { rx: Math.PI }); });
    for (const s of [-1, 1]) area.circ(x + Math.cos(ry) * s * 4, z - Math.sin(ry) * s * 4, 0.7);
    for (const s of [0, Math.PI]) { const sp = textPlane(t, 4.2, 0.9, { bg: '#2e3a22' }); sp.rotation.y = ry + s; sp.position.set(x + Math.sin(ry + s) * 0.45, groundY(x, z) + 5, z + Math.cos(ry + s) * 0.45); S3.add(sp); }
  }
  // caves
  for (const k of ['west', 'east']) { const cv = CAVES[k]; B2 = bz(cv.x, cv.z); const fx = Math.sin(cv.ry), fz = Math.cos(cv.ry);
    B2.at(cv.x, groundY(cv.x, cv.z) - 0.3, cv.z, cv.ry, () => { const rk = vegLib().rock; B2.add('rock', rk, 0x6a625c, 0, 3, -9, 14, 16, 7); B2.add('rock', rk, 0x6a625c, 0, 8, -7, 8, 10, 5, { ry: 2 }); for (let i = 0; i < 14; i++) { const a = i / 13 * Math.PI; B2.add('rock', rk, 0x8a8078, Math.cos(a) * 3.1, Math.sin(a) * 3.6, -0.9, 1.5, 2, 1.4, { ry: i }); } for (let i = 0; i < 40; i++) { const x = (R() - 0.5) * 26, y = Math.abs(x) < 5 ? 6.5 + R() * 8 : R() * 10; B2.add('rock', rk, [0x7a726a, 0x6c645e, 0x857a70][i % 3], x, y, -3.5 - y * 0.5 - R() * 3, 3 + R() * 2, 5 + R() * 4, 3, { ry: R() * 6 }); } B2.add('rock', rk, 0x6a625c, 0, 1.5, -3, 5, 6, 2); B2.box('plain', 0x050508, 0, 1.8, -0.95, 5, 4, 0.3); for (const s of [-1, 1]) { B2.box('wood', 0x6a4a30, s * 2.2, 1.8, -0.5, 0.4, 3.8, 0.4); B2.sph('glow', 0xffa040, s * 2.8, 2.6, 0.4, 0.25); } B2.box('wood', 0x6a4a30, 0, 3.7, -0.5, 5.4, 0.4, 0.4); });
    area.rect(cv.x - fx * 5, cv.z - fz * 5, 11, 5, cv.ry, 12); cv.door = { x: cv.x + fx * 1.5, z: cv.z + fz * 1.5 };
  }
  // sea wall / league gate
  B2 = bz(-95, 10); B2.at(-108, 0, 10, F, () => { B2.box('brick', 0x8a8090, 0, 4, 0, 16, 10, 5); B2.box('metal', 0x3a3040, 0, 2.5, 2.55, 5, 5, 0.2); for (const s of [-1, 1]) { B2.cyl('brick', 0x8a8090, s * 8, 6, 0, 2, 13); B2.add('tile', G.cone, 0x5a3a8a, s * 8, 14.5, 0, 5, 4, 5); } });
  // Nugget bridge
  B2 = bz(292, -270);
  B2.box('wood', 0xc89a50, 292, -0.2, -270, 9, 0.5, 54);
  for (const s of [-1, 1]) { B2.box('metal', 0xd8a840, 292 + s * 4.5, 1.1, -270, 0.25, 0.2, 54); B2.box('wood', 0x8a5a30, 292 + s * 4.5, 0.5, -270, 0.15, 0.15, 54); for (let i = 0; i <= 18; i++) { const z = -243 - i * 3; B2.box('wood', 0x7a4a28, 292 + s * 4.5, -2.5, z, 0.4, 7.6, 0.4); if (i % 3 === 0) { B2.cyl('metal', 0x333333, 292 + s * 4.5, 2.2, z, 0.08, 2); B2.sph('glow', 0xffc070, 292 + s * 4.5, 3.3, z, 0.25); } } }
  for (const z of [-244, -296]) B2.at(292, 0, z, 0, () => { for (const s of [-1, 1]) B2.box('plain', 0xc83020, s * 5, 3, 0, 0.7, 6, 0.7); B2.box('plain', 0xc83020, 0, 5.3, 0, 11, 0.4, 0.5); B2.box('plain', 0x2a2020, 0, 6.2, 0, 13, 0.5, 0.8); });

  // vegetation
  const scatter = (n, fn) => { for (let i = 0; i < n; i++) { const zn = ZONES[Math.floor(R() * ZONES.length)]; if (zn.bridge) continue; const j = Math.floor(R() * Math.max(1, zn.pts.length - 1)), a = zn.pts[j], b = zn.pts[j + 1] || a, t = R(), ang = R() * 6.283; fn(lerp(a[0], b[0], t), lerp(a[1], b[1], t), Math.cos(ang), Math.sin(ang), zn); } };
  const pathNear = (x, z) => walks.reduce((m, [a, b]) => Math.min(m, Math.abs(a[0] - x) < 40 && Math.abs(a[1] - z) < 40 ? segDist(x, z, a, b) : 99), 99);
  scatter(45000, (px, pz, cx, cz, zn) => { const d = Math.sqrt(R()) * (zn.w + 8), x = px + cx * d, z = pz + cz * d, y = groundY(x, z); if (y < -0.3 || waterK(x, z) > 0 || (PONDS.some(([a, b, r]) => Math.abs(a - x) < 8 && Math.hypot(a - x, b - z) < r + 1.8)) || noise(x * 0.15, z * 0.15) < 0.25) return; const f = zoneAt(x, z), cd = zoneDist(f, x, z); if ((f.town ? cd < 9 : cd < 2.8) || pathNear(x, z) < 2.8 || BUILDINGS.some((b) => inBuilding(b, x, z, 0.5))) return; fol.add('grass', x, y - 0.03, z, 0.8 + R() * 0.8, f.autumn ? 0xffe0b8 : undefined); if (R() < 0.04 && !f.autumn) fol.add('flower', x, y, z, 1 + R() * 0.5); });
  for (const zn of ZONES) for (const [gx, gz, r] of zn.grass || []) for (let i = 0; i < r * r * 7; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * (r + 2), x = gx + Math.cos(a) * d, z = gz + Math.sin(a) * d; if (inGrass(x, z)) fol.add('tall', x, groundY(x, z) - 0.05, z, 0.8 + R() * 0.4, zn.autumn ? 0xffe0b0 : zn.id === 'forest' ? 0xa8c8b0 : undefined); }
  const taken = new Set();
  scatter(6000, (px, pz, cx, cz, zn) => {
    const d = zn.w + 2 + Math.pow(R(), 1.6) * 45, x = px + cx * d, z = pz + cz * d, key = Math.round(x / 4.2) + ',' + Math.round(z / 4.2);
    if (taken.has(key) || waterK(x, z) > 0) return; taken.add(key);
    const q = zoneAt(x, z); if (zoneDist(q, x, z) - q.w < (q.town ? 1.5 : 3) || (z < -245 && z > -295 && x > 170)) return;
    if (Object.values(CAVES).some((cv) => Math.hypot(cv.x - x, cv.z - z) < 14) || BUILDINGS.some((b) => inBuilding(b, x, z, 3)) || Math.hypot(x + 108, z - 10) < 12) return;
    const y = groundY(x, z); if (Math.hypot(x - 184, (z + 215) / 1.6) < 40) { if (R() < 0.3) fol.add('rock', x, y, z, 1 + R() * 3); return; }
    const s = 0.9 + R() * 0.7, r = R();
    if (q.id === 'forest') fol.add(r < 0.45 ? 'pine' : 'tree', x, y - 0.2, z, s * 1.4, r < 0.45 ? undefined : 0x3a6a28);
    else if (q.autumn) fol.add(r < 0.35 ? 'pine' : r < 0.8 ? 'autumn' : 'tree', x, y - 0.2, z, s, r > 0.6 && r < 0.8 ? 0xd8a030 : undefined);
    else fol.add(r < 0.2 ? 'pine' : q.cherry && r < 0.5 ? 'cherry' : 'tree', x, y - 0.2, z, s);
    { const bx = px + cx * (zn.w + 1.5), bz2 = pz + cz * (zn.w + 1.5), qb = zoneAt(bx, bz2); if (d < zn.w + 6 && zoneDist(qb, bx, bz2) > qb.w + 1.2 && !BUILDINGS.some((b) => inBuilding(b, bx, bz2, 2))) fol.add(q.rocky || R() < 0.25 ? 'rock' : 'bush', bx, groundY(bx, bz2) - 0.1, bz2, 1 + R()); }
  });
  scatter(500, (px, pz, cx, cz, zn) => { if (zn.town || zn.flat) return; const d = 5 + R() * (zn.w - 5), x = px + cx * d, z = pz + cz * d; const q = zoneAt(x, z); if (q.town || q.flat || zoneDist(q, x, z) < 5 || inGrass(x, z, 1) || reservedHit(x, z, 4) || !clear(x, z, 1) || Object.values(CAVES).some((cv) => Math.hypot(cv.x - x, cv.z - z) < 10)) return; const y = groundY(x, z); const r = R();
    if (q.rocky || r < 0.3) { const s = 0.5 + R() * 0.9; fol.add('rock', x, y, z, s); area.circ(x, z, s * 0.95); }
    else if (r < 0.6) { fol.add('bush', x, y - 0.1, z, 1.2); area.circ(x, z, 0.9); }
    else if (r < 0.75 && d > 8) { fol.add(q.autumn ? 'autumn' : 'tree', x, y - 0.1, z, 0.9); area.circ(x, z, 0.45, 6); }
    else if (q.id === 'forest') { const B3 = bz(x, z); for (let i = 0; i < 3; i++) { B3.cyl('plain', 0xe8dcc0, x + i * 0.3, y + 0.15, z, 0.05, 0.35); B3.sph(i === 1 ? 'glow' : 'plain', i === 1 ? 0x3a8a70 : 0xc83020, x + i * 0.3, y + 0.33, z, 0.16 + i * 0.03, 0.6); } }
    else for (let i = 0; i < 25; i++) fol.add('flower', x + (R() - 0.5) * 4, y, z + (R() - 0.5) * 4, 1.3, [0xff6080, 0xffd040, 0xffffff][Math.floor(x) & 1]); });
    fol.build(S3); area.circ = circ;
  for (const b of Object.values(batches)) b.build(S3, worldMats());
  const legacyObjs = S3.children.filter((o) => o !== area.light.sky && o.name !== 'horizon' && o.name !== 'clouds' && !o.isLight);
  for (const o of legacyObjs) o.userData.noReflect = true;
  buildSlice(area, { legacy: legacyY, buildings: BUILDINGS.filter((b) => SL.inSlice(b.x, b.z)) });
  ambience(area);
  area.fol = fol; let ct = 0; area.updaters.push((dt, t, cam) => { if ((ct -= dt) < 0) { ct = 0.3; const deep = cam.position.z > 110 && Math.abs(cam.position.x) < 110; fol.cull(cam.position, deep ? 0.6 : 1); if (deep) for (const g of fol.far) if (g.userData.c.z < -120) g.userData.lo.visible = false; }
    // denser, greener air inside Viridian Forest
    area.mist = lerp(area.mist || 0, zoneAt(cam.position.x, cam.position.z).id === 'forest' ? 1 : 0, Math.min(1, dt * 1.5)); S3.fog.density = lerp(area.light.fog, 0.013, area.mist); if (!area.base) area.base = [S3.fog.color.clone(), area.light.sun.intensity]; S3.fog.color.copy(area.base[0]).lerp(MIST, area.mist); area.light.sun.intensity = area.base[1] * lerp(1, 0.75, area.mist); });
  return area;
}

// Land beyond the height grid, stitched to its edge so there is no shelf. South side stays open sea.
function buildFringe(S3) {
  const ring = [], M = 90;
  for (let i = 0; i < M; i++) ring.push([X0 + (i / M) * S, Z0, 0, -1]);
  for (let i = 0; i < M; i++) ring.push([X0 + S, Z0 + (i / M) * S, 1, 0]);
  for (let i = 0; i < M; i++) ring.push([X0 + S - (i / M) * S, Z0 + S, 0, 1]);
  for (let i = 0; i < M; i++) ring.push([X0, Z0 + S - (i / M) * S, -1, 0]);
  ring.push(ring[0]);
  const rows = [0, 20, 60, 140, 300, 1000], pos = [], col = [], idx = [], c = new THREE.Color();
  const cx = X0 + S / 2, cz = Z0 + S / 2;
  ring.forEach(([x, z]) => {
    const h0 = groundY(x - Math.sign(x - cx) * 0.01, z - Math.sign(z - cz) * 0.01), dx = (x - cx) / (S / 2), dz = (z - cz) / (S / 2);
    rows.forEach((r, j) => { const X = x + dx * r, Z = z + dz * r; const sea = smooth(150, 200, Z + (1 - smooth(150, 450, Math.abs(X))) * 120 * smooth(0, 60, r)); const tgt = lerp(25 + fbm(X * 0.006, Z * 0.006) * 70, -8, sea); const y = j ? lerp(h0, tgt, smooth(0, 140, r)) : h0 - 0.3; pos.push(X, y, Z); c.set(y < 1 ? 0x8a7a58 : 0x3f5a2c).multiplyScalar(0.8 + fbm(X * 0.02, Z * 0.02) * 0.5); col.push(c.r, c.g, c.b); });
  });
  const n = rows.length;
  for (let i = 0; i < ring.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(3) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
  S3.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
}

export function particles(n, color, size, add = true) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex(), color, size, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); p.frustumCulled = false; return p;
}
export function fountain(area, x, y, z) {
  const p = particles(80, 0x88aabb, 0.25); area.scene.add(p); const a = p.geometry.attributes.position;
  area.updaters.push((dt, t) => { for (let i = 0; i < 80; i++) { const k = (t * 0.8 + i / 80) % 1, an = i * 2.4; a.setXYZ(i, x + Math.cos(an) * k * 1.6, y + k * 3 - k * k * 5.5, z + Math.sin(an) * k * 1.6); } a.needsUpdate = true; });
}
function ambience(area) {
  // birds
  const R = rng(3), bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.2, 1, 0.2, 0, 0, 0, -0.2, 0, 0, 0.2, 0, 0, -0.2, -1, 0.2, 0], 3));
  const birds = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0x2a2a30, side: THREE.DoubleSide }), 24); birds.frustumCulled = false; area.scene.add(birds);
  const o = new THREE.Object3D();
  const motes = particles(160, 0xfff0b0, 0.12); area.scene.add(motes); const seeds = Array.from({ length: 160 }, () => [R() * 50, R() * 5, R() * 50, R() * 9]);
  const chim = BUILDINGS.filter((b) => b.chimney && !SL.inSlice(b.x, b.z)).map((b) => b.chimney);
  const smoke = particles(chim.length * 8, 0xcccccc, 2.2, false); smoke.material.map = glowTex('smoke'); smoke.material.opacity = 0.6; area.scene.add(smoke);
  // butterflies
  const bf = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: 0xffffff }), 14); bf.frustumCulled = false; for (let i = 0; i < 14; i++) bf.setColorAt(i, new THREE.Color([0xffa020, 0x60c0ff, 0xffffff][i % 3])); area.scene.add(bf);
  let anchor = new THREE.Vector3(0, 0, 150);
  area.updaters.push((dt, t, cam) => {
    const c = cam.position; birds.visible = motes.visible = bf.visible = !(c.z > 50 && Math.abs(c.x) < 110);
    if (Math.hypot(c.x - anchor.x, c.z - anchor.z) > 120) anchor.set(c.x, 0, c.z);
    for (let i = 0; i < 24; i++) { const fl = Math.floor(i / 8), a = t * 0.12 + fl * 2 + (i % 8) * 0.06, r = 40 + fl * 12 + (i % 3) * 2; o.position.set(anchor.x + Math.cos(a) * r, 22 + fl * 4 + Math.sin(i) * 2, anchor.z + Math.sin(a) * r); o.rotation.set(0, -a, 0); o.scale.set(1.1, Math.sin(t * 9 + i) * 2.5 + 0.01, 1.1); o.updateMatrix(); birds.setMatrixAt(i, o.matrix); }
    birds.instanceMatrix.needsUpdate = true;
    const wrap = (v, c0) => c0 + ((((v - c0) % 50) + 75) % 50) - 25;
    for (let i = 0; i < 14; i++) { const s = seeds[i]; const x = wrap(s[0] + Math.sin(t * 0.3 + i) * 4 + i, c.x), z = wrap(s[2] + Math.cos(t * 0.25 + i * 2) * 4, c.z); o.position.set(x, groundY(x, z) + 1 + Math.sin(t + i) * 0.4, z); o.rotation.y = t + i; o.scale.set(0.16, Math.sin(t * 16 + i) * 0.6 + 0.01, 0.16); o.updateMatrix(); bf.setMatrixAt(i, o.matrix); }
    bf.instanceMatrix.needsUpdate = true;
    const m = motes.geometry.attributes.position; seeds.forEach((s, i) => m.setXYZ(i, wrap(s[0] + t * 0.4 + Math.sin(t + s[3]), c.x), c.y - 4 + s[1] * 1.6 + Math.sin(t * 0.7 + s[3]), wrap(s[2], c.z))); m.needsUpdate = true;
    const sm = smoke.geometry.attributes.position; chim.forEach((ch, j) => { for (let i = 0; i < 8; i++) { const k = (t * 0.2 + i / 8) % 1; sm.setXYZ(j * 8 + i, ch.x + k * 2.5 + Math.sin(k * 6 + j) * 0.3, ch.y + k * 6, ch.z + Math.cos(k * 5) * 0.2); } }); sm.needsUpdate = true;
  });
}
