import { createSite } from '../town.js';
import { Kit } from '../town/kit.js';
import { mesh } from '../town/mat.js';
import { label } from '../town/parts.js';
import { QUALITY } from '../shared.js';
import { KNOBS } from '../gfx/knobs.js';
import { record, simplify, coarse } from './civic/lod.js';
import { civicMat, RigidKit, waveMesh, Atlas } from './civic/mat.js';
import { center, mart, lodge } from './civic/services.js';
import { pewterGym, ceruleanGym } from './civic/gyms.js';
import { museum } from './civic/museum.js';
import { school, cottageHome } from './civic/viridian.js';
import { bikeShop, fisherHouse } from './civic/cerulean.js';
import { seaCottage } from './civic/cape.js';

const BY_ID = { p_gym: pewterGym, c_gym: ceruleanGym, p_museum: museum, m_center: lodge, cottage: seaCottage };

function builderFor(b, town) {
  if (b.build) return b.build;
  if (BY_ID[b.id]) return BY_ID[b.id];
  if (b.kind === 'center') return center;
  if (b.kind === 'mart') return mart;
  if (b.kind === 'museum') return museum;
  if (b.kind === 'gym') return town === 'cerulean' ? ceruleanGym : pewterGym;
  const note = b.locked || '';
  if (town === 'cerulean') return /bike/i.test(note) ? bikeShop : fisherHouse;
  return /school/i.test(note) ? school : cottageHome;
}

// Exteriors of every building outside Pallet Town. ctx: { area, F, buildings, G }.
// Returns { object, update(dt, t, camera), blocked }.
export function buildCivic({ area, F, buildings, G }) {
  const S = createSite({ area, F, layout: G, name: 'civic', seed: 100 });
  const atlas = new Atlas(), T = new Kit(5), groups = new Map(), recs = [];
  for (const b of buildings) {
    const town = G.zoneAt(b.x, b.z).id;
    // one merged set of moving parts per town
    let g = groups.get(town);
    if (!g) groups.set(town, (g = { rigid: new RigidKit(), cloth: new Kit(9), meshes: [] }));
    const y = Math.min(F.height(b.x, b.z), F.height(b.door.x, b.door.z));
    S.chunk(b.x, y, b.z, b.ry, (C) => {
      const K = C.K;
      C.F2 = g.cloth;
      C.spin = (x, yy, z, axis, speed, fn, swing = 0, ry = 0) => g.rigid.part(K, x, yy, z, axis, speed, fn, swing, ry);
      C.text = (text, x, yy, z, w, h, o, px) => { T.M.copy(K.M); T.NM.copy(K.NM); label(T, atlas.get(text, w / h, o, px), x, yy, z, w, h); };
      C.puff = (x, yy, z) => C.smoke.push(K.world(x, yy, z));
      // soft contact darkening near the ground
      K.shade = (X, Y) => 0.86 + 0.14 * Math.min(1, Math.max(0, (Y - y) / 1.2));
      const done = record(K);
      const h = builderFor(b, town)(C, b, town);
      recs.push(simplify(K, done()));
      K.shade = null;
      C.rect(0, 0, b.w / 2 + 0.15, b.d / 2 + 0.15, 0, h || 7);
      C.block(0, 0, Math.hypot(b.w, b.d) / 2 + 1.5);
      C.block(0, b.d / 2 + 2.5, 3);
      C.mow(0, b.d / 2 + 0.6, 1.8, 0.7);
    }, 320);
  }
  const site = S.finish(), mat = civicMat();
  const lods = [], near = 45 * (0.5 + 0.5 * QUALITY.k);
  site.object.children.filter((m) => m.isMesh && m.geometry.attributes.aS && !m.matrixAutoUpdate).forEach((m, i) => {
    m.material = mat;
    const l = { m, hi: m.geometry, lo: coarse(m.geometry, recs[i]), low: false };
    m.userData.lod = l; lods.push(l);
  });
  if (T.n) { const m = mesh(T, atlas.material(), { cast: false }); m.matrixAutoUpdate = false; site.object.add(m); }
  T.release();
  const moving = [], far = 180 * (0.6 + 0.4 * QUALITY.k);
  for (const g of groups.values()) for (const m of [g.rigid.build(), waveMesh(g.cloth)]) if (m) { m.matrixAutoUpdate = false; site.object.add(m); moving.push(m); }
  for (const g of groups.values()) { g.rigid.release(); g.cloth.release(); }
  const update = (dt, t, cam) => {
    site.update(dt, t, cam);
    if (!cam) return;
    const reach = far * (KNOBS.dist > 0 ? KNOBS.dist : 1);
    for (const m of moving) { const s = m.geometry.boundingSphere; m.visible = s.center.distanceTo(cam.position) - s.radius < reach; }
    for (const l of lods) {
      if (l.m.geometry !== l.hi && l.m.geometry !== l.lo) continue; // driven by the world culler
      const s = l.hi.boundingSphere, d = s.center.distanceTo(cam.position) - s.radius * 0.5, low = d > near + (l.low ? -3 : 3);
      if (low !== l.low) { l.low = low; l.m.geometry = low ? l.lo : l.hi; }
    }
  };
  return { object: site.object, update, blocked: site.blocked };
}
