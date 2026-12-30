import * as THREE from 'three';
import { noise, glowTex, signTex } from './core.js';
import { ZONES, BUILDINGS, Area } from './map.js';
import * as SL from './hd/layout.js';
import * as WG from './hd/world/geo.js';
import { createSky } from './hd/sky.js';
import { buildSlice } from './hd/overworld.js';
import { buildWorld } from './hd/world/index.js';
import { buildSign } from './hd/town.js';
import { guardArea } from './nav.js';
import { TRAIL_GRASS } from './explore/trails.js';

export * from './map.js';
export const WATER_Y = -0.9;
export const PONDS = WG.LAKES.map(([x, z, rx, rz]) => [x, z, Math.min(rx, rz), 0]);

let sliceF = null, worldF = null;
const inSouth = (x, z) => z > 52 && Math.abs(x) < 108;
export function groundY(x, z) {
  if (inSouth(x, z)) {
    const h = sliceF.height(x, z);
    if (SL.onBridge(x, z)) return Math.max(h, SL.bridgeY(x, z));
    if (SL.onDock(x, z)) return Math.max(h, SL.DOCK.y);
    return h;
  }
  const h = worldF.height(x, z);
  return WG.onNugget(x, z) ? Math.max(h, WG.nuggetY(z)) : h;
}

export function groundSign(area, x, z, ry, text) { buildSign(area, x, z, ry, text); }

export function inGrass(x, z, m = 0) { for (const zn of ZONES) if (zn.grass) for (const [gx, gz, r] of zn.grass) if (Math.hypot(x - gx, z - gz) < r + m + (noise(x * 0.3, z * 0.3) - 0.5) * 3) return true; for (const g of TRAIL_GRASS) if (Math.abs(x - g.x) < g.r + 2 + m && Math.hypot(x - g.x, z - g.z) < g.r + m + (noise(x * 0.3, z * 0.3) - 0.5) * 3) return true; return false; }

export function buildOverworld() {
  const area = new Area('world');
  worldF = WG.getWorldField();
  const outer = (x, z) => worldF.height(x, z);
  sliceF = SL.getSliceField(outer);
  area.ground = groundY;
  area.inside = (x, z) => (z > 60 && Math.abs(x) < 100 ? SL.walkable(x, z) : WG.walkable(x, z));
  // lets navigation skip empty blocks; decks that reach past the edge are always sampled
  area.farOutside = (x, z, m) => {
    if (x > 240 - m && x < 345 + m && z < -160 + m && z > -246 - m) return false;
    if (z > 60 - m && Math.abs(x) < 100 + m && (SL.edgeDist(x, z) < m + 2 || SL.onDock(x, z, m + 2) || SL.onBridge(x, z, m + 2))) return false;
    return WG.edgeDist(x, z) > m + 2;
  };
  area.light = createSky(area.scene, { far: 140 });
  buildSlice(area, { legacy: outer, buildings: BUILDINGS.filter((b) => SL.inSlice(b.x, b.z)) });
  buildWorld(area);
  // one handle for adaptive quality
  const waters = [area.slice.water, area.world.water];
  area.slice.water = { ...area.slice.water, setReflections: (on) => waters.forEach((w) => w.setReflections(on)) };
  // used when a saved position is no longer on walkable ground
  const home = BUILDINGS[0]; area.spawn = { x: home.door.x + home.fx * 1.2, z: home.door.z + home.fz * 1.2 };
  return guardArea(area);
}

export function particles(n, color, size, add = true) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex(), color, size, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); p.frustumCulled = false; return p;
}

// Helpers kept for the fallback interiors and arenas.
export function textPlane(text, w, h, o) { const t = signTex(text, o); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.6 })); }
export function fountain(area, x, y, z) {
  const p = particles(80, 0x88aabb, 0.25); area.scene.add(p); const a = p.geometry.attributes.position;
  area.updaters.push((dt, t) => { for (let i = 0; i < 80; i++) { const k = (t * 0.8 + i / 80) % 1, an = i * 2.4; a.setXYZ(i, x + Math.cos(an) * k * 1.6, y + k * 3 - k * k * 5.5, z + Math.sin(an) * k * 1.6); } a.needsUpdate = true; });
}
