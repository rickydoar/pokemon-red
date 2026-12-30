import * as THREE from 'three';
import { Kit } from '../../../../hd/town/kit.js';
import { mesh } from '../../../../hd/town/mat.js';
import { civicMat, waveMesh } from '../../../../hd/world/civic/mat.js';
import { rng } from '../../../../core.js';
import { NPCS } from '../../../../story.js';
import { TOWN, townLand, townCoast } from '../layout/town.js';
import { occupancy } from '../../../build/util.js';
import { makeFx, makeBurst } from './town-fx.js';
import { leafMesh } from './town-kit.js';

// Shared build state for one Cinnabar scene. Buildings are raised before the scene, so they
// leave their fires, smoke and anchors in a per-area record.

const records = new WeakMap();
export function record(A) {
  let r = records.get(A);
  if (!r) records.set(A, (r = { fx: makeFx(), marks: {}, taken: [] }));
  return r;
}
/** Helpers handed to building builders: effects in the building's frame. */
export function hooks(C) {
  const r = record(C.area), K = C.K;
  return {
    r,
    fire(p, s = 1) { r.fx.fire(p.x, p.y, p.z, s); },
    smoke(x, y, z, o) { const p = K.world(x, y, z); r.fx.smoke(p.x, p.y, p.z, o); },
    glow(x, y, z, rad, col) { const p = K.world(x, y, z); r.fx.glow(p.x, p.y, p.z, rad, col); },
    embers(x, y, z, o) { const p = K.world(x, y, z); r.fx.embers(p.x, p.y, p.z, o); },
    mark(name, x, y, z, ry = 0) { const e = K.M.elements; r.marks[name] = { p: K.world(x, y, z), ry: Math.atan2(e[8], e[10]) + ry }; },
    take(x, z, rad) { const p = K.world(x, 0, z); r.taken.push([p.x, p.z, rad]); },
  };
}

const OWN = /^(volcano|plaza|lava|east|north|gym|mansion|lab|center|mart|springs|nilsCamp|stakes|amber|grove|vent)$/;
function anchors(o, out = [], top = true) {
  if (Array.isArray(o)) { if (typeof o[0] === 'number') { if (o.length <= 3) out.push(o); } else o.forEach((v) => anchors(v, out, false)); }
  else if (o && typeof o === 'object') for (const k in o) if (!(top && OWN.test(k)) && !/^(lane|loop|lava|rooms|pools|rocks|volcano|plaza|dais|pillar|torrent)$/.test(k)) anchors(o[k], out, false);
  return out;
}

export function makeWorld(ctx) {
  const { A, D, F } = ctx, rec = record(A);
  const R = rng(4242); // placement stream: never depends on quality
  const V = new Kit(31), cloth = new Kit(8);
  const group = new THREE.Group(); group.name = 'cin-town';
  const ups = [];
  const keep = anchors(TOWN).map(([x, z]) => [x, z, 2.2]);
  for (const [x, z] of TOWN.stakes) keep.push([x, z, 2.5]);
  keep.push([...TOWN.amber, 3], [...TOWN.grove, 2.5], [...TOWN.vent, 2]);
  for (const n of NPCS) if (n.area === A.id) keep.push([n.x, n.z, n.prop === 'find' ? 2.5 : 2.2]);
  for (const [x, z, r] of D.spots) keep.push([x, z, r]);
  for (const b of D.buildings) keep.push([b.door.x, b.door.z, 2.6]);
  const occ = occupancy();
  for (const t of rec.taken) occ.add(...t);
  for (const [x, z, a, b] of D.solids || []) occ.add(x, z, Math.max(a, b || 0) + 0.5);

  const inB = (x, z, m) => D.buildings.some((b) => { const dx = x - b.x, dz = z - b.z, cs = Math.cos(b.ry), sn = Math.sin(b.ry); return Math.abs(dx * cs - dz * sn) < b.w / 2 + m && Math.abs(dx * sn + dz * cs) < b.d / 2 + m; });
  const clearOf = (x, z, r) => !keep.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r);
  const inGrass = (x, z, r) => D.patches.some((g) => Math.hypot(g.x - x, g.z - z) < g.r + r);

  let C0 = null;
  const W = {
    mat: civicMat(), ctx, A, D, F, R, V, cloth, group, fx: rec.fx, marks: rec.marks, land: townLand, coast: townCoast,
    gy: (x, z) => F.height(x, z),
    edge: ctx.edge,
    road: (x, z) => Math.min(ctx.road(x, z), townLand.townRoads.d(x, z, 4)),
    clearOf, inB, inGrass,
    /** Whether a solid prop of radius r may stand at (x,z). */
    ok(x, z, r = 0.5, o = {}) {
      if (!clearOf(x, z, r) || inB(x, z, r + (o.wall ?? 0.8)) || !occ.free(x, z, r)) return false;
      if (W.road(x, z) < r + (o.road ?? 0.6)) return false;
      if (!o.grass && inGrass(x, z, r + 0.5)) return false;
      if (o.trail !== false && D.trailSet.d(x, z, 6) < r + (o.trail ?? 0) && D.main.d(x, z, 6) > -r) return false;
      return true;
    },
    take: (x, z, r) => { occ.add(x, z, r); ctx.take(x, z, r); },
    free: occ.free,
    circ(x, z, r, tall = 0) { if (ctx.edge(x, z) < r + 1.5 || D.surfSet.d(x, z, 4) < r + 1) A.circ(x, z, r, tall); },
    rect(x, z, hw, hd, ry = 0, tall = 0) { A.rect(x, z, hw, hd, ry, tall); },
    /** Builds into one merged chunk in world coordinates. */
    chunk(fn, far = 260) {
      ctx.site.chunk(0, 0, 0, 0, (C) => {
        C0 = C;
        fn(C.K, C);
      }, far);
      const m = ctx.site.object.children[ctx.site.object.children.length - 1];
      if (m?.isMesh && m.geometry.attributes.aS) m.material = civicMat();
      C0 = null;
    },
    /** Runs fn(K) in a frame on the ground at (x,z). */
    at(x, z, ry, fn, y) {
      const K = C0.K; K.push(x, y ?? F.height(x, z), z, ry); const out = fn(K); K.pop(); return out;
    },
    anim(f) { ups.push(f); },
    /** A standalone mesh that can be shown, hidden or moved. */
    model(fn, x, y, z, ry = 0, mat = civicMat()) {
      const K = new Kit(17); fn(K); const m = mesh(K, mat); K.release();
      m.position.set(x, y, z); m.rotation.y = ry; group.add(m); return m;
    },
    finish() {
      const leaves = leafMesh(V); V.release();
      if (leaves) { group.add(leaves); W.leaves = leaves; }
      const cl = waveMesh(cloth); cloth.release(); if (cl) { cl.matrixAutoUpdate = false; group.add(cl); }
      group.add(rec.fx.build());
      W.burst = makeBurst(); group.add(W.burst.object);
      ctx.part({ object: group, update: (dt, t, cam) => { W.burst.update(dt); for (const f of ups) f(dt, t, cam); } });
    },
  };
  return W;
}
