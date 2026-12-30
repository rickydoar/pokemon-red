import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { makeBuilder } from '../../../../../hd/world/regions/cape/kit.js';
import { Banners } from '../../../../../hd/world/regions/cape/cloth.js';
import { Foliage } from '../../../../../hd/world/regions/cape/foliage.js';
import { Rocks } from '../../../../../hd/world/regions/cape/rocks.js';
import { Foam } from '../../../../../hd/world/regions/cape/fx.js';
import { makeFleet } from '../../../../../hd/world/regions/cape/boats.js';
import { makeFire, makeSmoke, makeGlows } from '../../../../../hd/world/regions/pewter/fx.js';
import { shapeSet } from '../../../../geo.js';

// Shared build state for Route 12's scenery. Static geometry collects into a few wide spatial
// cells; boats, rocks, hedges and kites reuse the cape region's batches.

export const Q = QUALITY.k;
export const HP = Math.PI / 2, TAU = Math.PI * 2;
export const count = (n) => Math.max(1, Math.round(n * Math.min(1.2, Math.max(0.45, Q))));
export const seg = (n, min = 4) => Math.max(min, Math.round(n * Math.min(1.15, 0.55 + 0.45 * Q)));
export const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
/** Rotation that points local +X from (x, z) toward (tx, tz). */
export const armTo = (x, z, tx, tz) => Math.atan2(-(tz - z), tx - x);
export const frame = (x, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry); return (a, b = 0) => [x + a * c + b * s, z - a * s + b * c]; };
export const sphere = (x, y, z, r) => new THREE.Sphere(new THREE.Vector3(x, y, z), r);

const CELL = 64;

export function makeCtx(ctx) {
  const { A, D, F } = ctx;
  const B = makeBuilder({ ...ctx, area: A, G: { WATER_Y: ctx.WATER_Y, clear: () => true } });
  B.root.name = 'route12';
  let host; ctx.site.chunk(0, 0, 0, 0, (c) => { host = c; });

  const cells = new Map(), leaves = new Map(), fires = [], smoke = [], glows = [];
  const key = (x, z) => Math.floor((x + 20) / CELL) + ',' + Math.floor((z + 10) / CELL);
  const R = rng(1215);
  const land = shapeSet(D.ground.filter((g) => !D.decks.some((d) => (d.path && d.path === g.path) || (d.rect && d.rect === g.rect))), 20);

  Object.assign(B, {
    def: D, Y: D.plan.deckY, land,
    rnd: (a = 0, b = 1) => a + (b - a) * R(),
    pick: (l) => l[Math.floor(R() * l.length)],
    roll: R,
    banners: new Banners(), rocks: new Rocks(B.wy), foam: new Foam(B.wy),
    free: ctx.free,
    walk: (x, z) => D.walk.d(x, z, 30),
    wet: (x, z) => D.waterSet.d(x, z, 20),
    deck: (x, z) => D.deckSet.d(x, z, 12),
    /** Static kit for the cell around (x, z). */
    K(x, z) { const k = key(x, z); let K = cells.get(k); if (!K) cells.set(k, (K = B.kit())); return K; },
    /** Foliage batch for the cell around (x, z). */
    L(x, z) { const k = key(x, z); let L = leaves.get(k); if (!L) leaves.set(k, (L = new Foliage())); return L; },
    /**
     * Builds a prop in its own frame. o: { y, r (round collider), box [hw, hd], tall, space, s, mow }.
     * fn(K, C) gets an adapter for the town props.
     */
    put(x, z, ry, fn, o = {}) {
      const K = o.K || B.K(x, z), y = o.y ?? F.height(x, z), s = o.s || 1;
      K.push(x, y, z, ry, o.rx || 0, o.rz || 0, s);
      const C = B.town(K, x, y, z, ry);
      C.label = (...a) => B.label(K, ...a);
      C.W = B.cloth;
      B.cloth.push(x, y, z, ry, o.rx || 0, o.rz || 0, s);
      const out = fn(K, C);
      K.pop(); B.cloth.pop();
      if (o.r) A.circ(x, z, o.r, o.tall || 0);
      if (o.box) A.rect(x, z, o.box[0], o.box[1], ry, o.tall || 0);
      const sp = o.space ?? Math.max(o.r || 0, o.box ? Math.max(...o.box) : 0, 0.4);
      if (sp > 0) ctx.take(x, z, sp);
      if (o.mow ?? (sp > 0.7 && o.y === undefined)) B.mow(x, z, o.box ? o.box[0] : sp * 0.6, o.box ? o.box[1] : sp * 0.6, ry, 0.2);
      return out;
    },
    /** Lettering in K's current frame. */
    label(K, ...a) { host.K.M.copy(K.M); host.K.NM.copy(K.NM); host.label(...a); },
    plant(kind, x, z, s = 1, o = {}) { ctx.add(kind, x, z, s, o); },
    fire(x, y, z, s = 1) { fires.push({ x, y, z, s }); },
    smoke(x, y, z) { smoke.push({ x, y, z }); },
    glow(x, y, z, r, c, motes = 0) { glows.push({ x, y, z, r, c, motes }); },
    /** True when a point keeps clear of every anchor and find. */
    clear(x, z, m = 2) {
      for (const p of Object.values(D.at)) if (Math.hypot(p[0] - x, p[1] - z) < m) return false;
      for (const f of D.finds) if (Math.hypot(f.at[0] - x, f.at[1] - z) < m + 0.4) return false;
      return true;
    },
    done() {
      B.fleet.finish();
      for (const [k, K] of cells) { const [i, j] = k.split(',').map(Number); B.add(K, { far: 260, reflect: i >= 0 && j <= 0 }); }
      for (const L of leaves.values()) { const m = L.build(); if (m) B.object(m, 170); }
      for (const m of B.rocks.build()) B.object(m, 700);
      const bn = B.banners.build(); if (bn) B.object(bn, 350);
      if (B.foam.i.length) B.object(B.foam.build(), 400);
      if (fires.length) B.root.add(makeFire(fires));
      if (smoke.length) B.root.add(makeSmoke(smoke));
      if (glows.length) B.root.add(makeGlows(glows));
      const part = B.finish();
      ctx.part(part);
    },
  });
  B.fleet = makeFleet(B);
  return B;
}
