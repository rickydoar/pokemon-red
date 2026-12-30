import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { civicMat, RigidKit, waveMesh, Atlas } from '../../../../../hd/world/civic/mat.js';
import { mesh, townMat } from '../../../../../hd/town/mat.js';
import { makeBuilder } from '../../../../../hd/world/regions/cape/kit.js';
import { Foam } from '../../../../../hd/world/regions/cape/fx.js';
import { spotsIn } from '../../../../build/land/people.js';
import { Kit, parts, makeFleet } from './lib.js';
import { AT } from '../../layout/vermilion.js';
import { WY, routes } from '../../look/vermilion-plan.js';

// Construction state for one build of the area. Chunks go through the shared site so the world
// culler handles them; they wear the civic material and carry the hooks its helpers expect.

const states = new WeakMap();

export function stateOf(area) {
  let S = states.get(area);
  if (S) return S;
  const F2 = new Kit(21), rigid = new RigidKit(), T = new Kit(22), atlas = new Atlas();
  S = {
    F2, rigid, T, atlas, root: new THREE.Group(), anims: [], skipped: [],
    /** Give a site context the civic extras. */
    dress(C) {
      const K = C.K;
      C.F2 = F2;
      C.spin = (x, y, z, axis, speed, fn, swing = 0, ry = 0) => rigid.part(K, x, y, z, axis, speed, fn, swing, ry);
      C.text = (text, x, y, z, w, h, o, px) => { T.M.copy(K.M); T.NM.copy(K.NM); parts.label(T, atlas.get(text, w / h, o, px), x, y, z, w, h); };
      C.puff = (x, y, z) => C.smoke.push(K.world(x, y, z));
      return C;
    },
  };
  S.root.name = 'vermilion';
  states.set(area, S);
  return S;
}

export function makeCtx(ctx) {
  const { A, D, F } = ctx, S = stateOf(A);
  const keep = []; // [x, z, r] spots that stay clear
  const lanes = []; // [x, z, dx, dz, len, hw]
  for (const [k, [x, z, yaw]] of Object.entries(AT)) {
    keep.push([x, z, 2.2]);
    if (/^t\d/.test(k)) lanes.push([x, z, Math.sin(yaw), Math.cos(yaw), 14, 2.2]);
  }
  for (const [x, z, r] of D.spots) keep.push([x, z, Math.max(2.2, r)]);
  for (const b of D.buildings) keep.push([b.door.x, b.door.z, 2.2]);
  for (const s of D.signs || []) keep.push([s.x, s.z, 2.2]);
  for (const [x, z] of spotsIn(D.id)) keep.push([x, z, 2.2]);

  let mow = () => {};
  ctx.site.chunk(0, 0, 0, 0, (C) => { mow = C.mow; });

  const cape = makeBuilder({ F, G: { WATER_Y: WY, clear: () => true }, area: A, site: ctx.site, take: ctx.take, free: ctx.free });

  const X = {
    ctx, A, D, F, S, R: rng(5150), h: F.height, take: ctx.take, free: ctx.free, edge: ctx.edge,
    add: ctx.add, mow, cape, fleet: makeFleet(cape), foam: new Foam(WY),
    /** True when a disc of radius r stays off people, finds, doors, trainer lanes and main routes. */
    clear(x, z, r = 0.5, o = {}) {
      for (const [a, b, q] of keep) if (Math.hypot(a - x, b - z) < q + r) return false;
      for (const [a, b, dx, dz, len, hw] of lanes) {
        const t = Math.max(0, Math.min(len, (x - a) * dx + (z - b) * dz));
        if (Math.hypot(a + dx * t - x, b + dz * t - z) < hw + r) return false;
      }
      if (!o.route && routes.d(x, z, 10) < r - (o.slack ?? 0.6)) return false;
      if (!o.grass) for (const g of D.patches) if (Math.hypot(g.x - x, g.z - z) < g.r + r) return false;
      return true;
    },
    keep: (x, z, r) => keep.push([x, z, r]),
    circ: (x, z, r, tall = 0) => A.circ(x, z, r, tall),
    rect: (x, z, hw, hd, ry = 0, tall = 0) => A.rect(x, z, hw, hd, ry, tall),
    /** One merged mesh in world space. */
    chunk(fn, o = {}) {
      const n0 = ctx.site.object.children.length;
      ctx.site.chunk(0, 0, 0, 0, (C) => { S.dress(C); fn(C, C.K); }, o.far || 320);
      const m = ctx.site.object.children[n0];
      if (m) {
        m.material = civicMat();
        if (o.cast === false) m.castShadow = false;
        if (o.reflect === false) m.userData.noReflect = true;
        if (o.name) m.name = o.name;
      }
      return m;
    },
    /**
     * Place a prop through C.put when its spot is clear. col: radius or [hw, hd] collider.
     * Returns whether it was placed.
     */
    put(C, x, z, ry, fn, col = 0, o = {}) {
      const r = o.r ?? (Array.isArray(col) ? Math.min(col[0], col[1]) + 0.2 : col || 0.4);
      if (!o.force && !X.clear(x, z, r, o)) { S.skipped.push([x, z]); return false; }
      C.put(x, z, ry, (P) => {
        fn(P.K, P);
        if (Array.isArray(col)) P.rect(0, 0, col[0], col[1], 0, o.tall || 0);
        else if (col) P.circ(0, 0, col, o.tall || 0);
        if (col) Array.isArray(col) ? P.mow(0, 0, col[0], col[1]) : P.mow(0, 0, col * 0.8, col * 0.8);
      }, o.y);
      ctx.take(x, z, o.space ?? (Array.isArray(col) ? Math.max(col[0], col[1]) : Math.max(0.5, col)));
      return true;
    },
    /** Palm from the shared flora, leaning toward angle `dir` (0 = +X). */
    palm(x, z, s = 0.8, dir = 0, o = {}) { ctx.add('palm', x, z, s, { r: -dir, variant: o.variant ?? 0, space: 1.5, ...(o.y !== undefined ? { y: o.y } : {}), ...(o.solid ? { solid: 0.4 } : {}) }); },
    /** Row of clipped hedge from the shared flora. */
    hedgeRow(x0, z0, x1, z1, s = 1, o = {}) {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / (2.6 * s))), r = Math.atan2(-(z1 - z0), x1 - x0);
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; ctx.add('hedge', x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, s, { r, variant: o.variant ?? 0, space: 1.2 * s }); }
      if (o.solid) A.rect((x0 + x1) / 2, (z0 + z1) / 2, len / 2, 0.5 * s, r);
    },
    /** Keep scattered growth out of a rectangle. */
    reserve(x0, z0, x1, z1, st = 6) { for (let x = x0; x <= x1; x += st) for (let z = z0; z <= z1; z += st) ctx.take(x, z, st * 0.75); },
    /** Build at a point without checks or colliders. */
    at(C, x, z, ry, fn, y) { C.put(x, z, ry, (P) => fn(P.K, P), y); },
    object(o, update) { S.root.add(o); if (update) S.anims.push(update); return o; },
    finish() {
      X.fleet.finish();
      const built = cape.finish();
      X.object(built.object, built.update);
      if (X.foam.i.length) S.root.add(X.foam.build());
      for (const m of ctx.site.object.children) if (m.isMesh && m.material === townMat()) m.material = civicMat();
      const r = S.rigid.build(), w = waveMesh(S.F2);
      for (const m of [r, w]) if (m) { m.matrixAutoUpdate = false; ctx.site.object.add(m); }
      if (S.T.n) { const m = mesh(S.T, S.atlas.material(), { cast: false }); m.matrixAutoUpdate = false; ctx.site.object.add(m); }
      S.rigid.release(); S.F2.release(); S.T.release();
      S.root.userData.skipped = S.skipped;
      ctx.part({ object: S.root, update: (dt, t, cam) => { for (const f of S.anims) f(dt, t || 0, cam); } });
      states.delete(A);
    },
  };
  return X;
}
