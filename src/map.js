import * as THREE from 'three';
import { clamp } from './core.js';
import * as SL from './hd/layout.js';
import { trailAt } from './explore/trails.js';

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
ZONE.route24.entry = 'cerulean'; ZONE.route24.biome = 'river';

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

export const CAVES = { west: { x: 158, z: -201, ry: -F }, east: { x: 207, z: -227, ry: 1.3 } };
for (const cv of Object.values(CAVES)) cv.door = { x: cv.x + Math.sin(cv.ry) * 1.5, z: cv.z + Math.cos(cv.ry) * 1.5 };
// NPC, pickup and sign spots kept clear of decoration
export const RESERVED = [];

function segDist(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz; const t = l ? clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l, 0, 1) : 0; return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); }
export function zoneDist(zn, x, z) { if (zn.pts.length === 1) return segDist(x, z, zn.pts[0], zn.pts[0]); let d = 1e9; for (let i = 0; i < zn.pts.length - 1; i++) d = Math.min(d, segDist(x, z, zn.pts[i], zn.pts[i + 1])); return d; }
export function zoneAt(x, z) { let best = 1e9, bz; for (const zn of ZONES) { const e = zoneDist(zn, x, z) - zn.w; if (e < best) { best = e; bz = zn; } } if (best > 0) { const t = trailAt(x, z); if (t.t && t.d < Math.min(best, 12)) return ZONE[t.t.zone]; } return bz; }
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
    if (c.off) return null;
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

