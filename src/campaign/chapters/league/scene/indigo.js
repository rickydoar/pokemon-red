import { fbm } from '../../../../core.js';
import { center } from '../../../../hd/world/civic/services.js';
import { flames } from '../../../../hd/world/regions/viridian/fx.js';
import { makeGlows } from '../../../../hd/world/regions/pewter/fx.js';
import { makeSite, qn, INDIGO, LAND } from './indigo/kit.js';
import { league, leagueFires } from './indigo/league.js';
import { pavePlan, buildPaving } from './indigo/paving.js';
import { buildRim, buildAvenue, buildPlaza } from './indigo/grounds.js';
import { buildStall, buildLookout, buildWalk } from './indigo/places.js';
import { buildCliffs, buildGate } from './indigo/rocks.js';
import { buildVista } from './indigo/vista.js';

// Scenery of Indigo Plateau.

/** The standard Center in its white, domed dress. */
const leagueCenter = (C, b) => center(C, b, 'cerulean');

function plant(S, plan) {
  const { R, D } = S, L = INDIGO.league;
  const inBuilding = (x, z, m) => D.buildings.some((b) => { const sw = Math.abs(Math.sin(b.ry)) > 0.5; return Math.abs(x - b.x) < (sw ? b.d : b.w) / 2 + m && Math.abs(z - b.z) < (sw ? b.w : b.d) / 2 + m; });
  const [lx, lz] = plan.look;
  const tree = (kind, x, z, s) => {
    if (!S.ok(x, z, 1.5) || plan.d(x, z) < 1.8 || LAND.table(x, z) > -2.5 || inBuilding(x, z, 4) || D.trailSet.d(x, z) < 1.5) return false;
    S.add(kind, x, z, s, { solid: S.edge(x, z) < 1 ? 0.5 : 0 }); S.take(x, z, 2.6);
    return true;
  };
  // composed groves in the pockets between the courts
  const groves = [
    ['blossom', -27, -19, 1.0], ['ginkgo', 27, -19.5, 0.95], ['blossom', -31, -17, 0.8], ['pine', 31, -18, 0.9],
    ['ginkgo', -26, 6.5, 0.9], ['blossom', 27, 6.5, 0.95], ['blossom', -31, 7.5, 0.75], ['ginkgo', 33, 7, 0.85],
    ['pine', 37, 3, 0.9], ['blossom', 39, 9, 0.8],
    ['blossom', -17, 37, 0.85], ['ginkgo', 18, 38.5, 0.9], ['blossom', 36, 37, 0.8], ['blossom', 20, 43, 0.75],
    ['pine', -28, -46, 1.2], ['pine', 28, -47, 1.2], ['ginkgo', -29, -42, 1.0], ['ginkgo', 29, -42, 1.0], ['pine', -30, -55, 1.3], ['pine', 30, -56, 1.3],
    ['blossom', -37, -14, 0.8], ['pine', -37.5, 1, 0.9],
    ['blossom', -36, 27, 0.8], ['ginkgo', 37, 27, 0.75], ['blossom', -37, 21, 0.7],
    ['ginkgo', 41, 16, 0.75], ['blossom', 42, 24, 0.7], ['tree', 33, 42, 0.7], ['ginkgo', -33, 32, 0.75], ['tree', 34, -12, 0.7],
    ['pine', -33, -30, 0.9], ['pine', 33, -28, 0.9], ['blossom', -34, -24, 0.7], ['ginkgo', 21, 34.5, 0.7], ['tree', -20, 33, 0.7],
    ['pine', -13.5, 66, 0.8], ['pine', 13.5, 66, 0.8], ['blossom', 36, 0, 0.7], ['ginkgo', -24, -21, 0.7],
  ];
  for (const g of groves) tree(...g);
  // fill the outer lawns, keeping the views from the walk and the lookout open
  const kindsT = ['blossom', 'ginkgo', 'pine', 'tree', 'blossom'];
  for (let i = 0, n = 0; i < 400 && n < 16; i++) {
    const x = (R() - 0.5) * 110, z = -70 + R() * 135;
    if (S.edge(x, z) < 2.5 || D.trailSet.d(x, z) < 6 || Math.hypot(x - lx, z - lz) < 14 || (Math.abs(x) < 24 && z > -40)) continue;
    if (tree(z < -40 ? 'pine' : kindsT[n % 5], x, z, 0.75 + R() * 0.35)) n++;
  }
  // clipped hedges edging the lawns beside the plaza
  for (const s of [-1, 1]) for (const [a0, a1] of [[0.7, 1.0], [2.3, 2.5]]) {
    const pts = []; for (let i = 0; i <= 6; i++) { const a = a0 + ((a1 - a0) * i) / 6, r = plan.plaza[2] + 2.6; pts.push([plan.plaza[0] + s * Math.sin(a) * r, plan.plaza[1] - Math.cos(a) * r]); }
    if (!pts.every(([x, z]) => S.ok(x, z, 0.6) && plan.d(x, z) > 1)) continue;
    S.fol.hedge(pts, { h: 0.9, w: 0.45, bloom: [0xb48cff, 0xffffff] });
    for (let i = 0; i < 6; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1]; if (S.edge(x0, z0) < 1) S.A.rect((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + 0.2, 0.45, Math.atan2(-(z1 - z0), x1 - x0)); S.take(x0, z0, 0.8); }
  }
  // cypress pairs framing the forecourt
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = s * (plan.fore[2] + 3.6), z = L.z + L.d / 2 + 2 + i * 4.5;
    if (S.free(x, z, 1) && LAND.table(x, z) < -1.5) { S.fol.cypress(x, S.h(x, z), z, 7 - i * 0.4, 0.9); S.circ(x, z, 0.7); }
  }
  // shrubs and flowers over the remaining lawn
  const kinds = [4, 3, 0, 1, 4, 7];
  for (let i = 0, n = qn(2600, 0.5); i < n; i++) {
    const x = (R() - 0.5) * 120, z = -60 + R() * 135;
    if (LAND.table(x, z) > -1.6 || plan.d(x, z) < 0.6 || inBuilding(x, z, 1.5) || !S.ok(x, z, 0.3)) continue;
    const f = fbm(x * 0.09 + 11, z * 0.09, 3), e = S.edge(x, z);
    if (e > 0.8 && R() < 0.4 && S.free(x, z, 1)) { S.add('bush', x, z, 0.8 + R() * 0.6); S.take(x, z, 1.1); }
    else if (f > 0.44 && Math.hypot(x - lx, z - lz) > 7) S.add('flowers', x, z, 0.9 + R() * 0.6, { tint: kinds[Math.floor(fbm(x * 0.05, z * 0.05 + 5, 2) * 20) % kinds.length] });
  }
}

export default {
  k_indigo: {
    buildings: { league, center: leagueCenter },
    gate() {}, // the mouth of Victory Road is built with the rest
    reserve(ctx) { for (const [x, z, r] of ctx.D.keep || []) ctx.take(x, z, r); },
    build(ctx) {
      const S = (ctx.indigo = makeSite(ctx));
      S.gate = Object.values(ctx.D.portals).find((p) => !p.door) || { x: 0, z: 69, yaw: Math.PI };
      const plan = pavePlan(ctx.D);
      buildPaving(S, plan);
      buildRim(S);
      buildGate(S);
      buildCliffs(S);
      buildStall(S);
      buildAvenue(S, plan);
      buildPlaza(S, plan);
      buildLookout(S, plan);
      buildWalk(S, plan);
      plant(S, plan);
      S.finish();
      S.root.add(S.water.build());
      S.fires.push(...leagueFires);
      if (S.fires.length) S.root.add(flames(S.fires));
      if (S.glows.length) S.root.add(makeGlows(S.glows));
      const fol = S.fol.build(); S.root.add(fol.object);
      ctx.part({ object: S.root, update: fol.update });
      buildVista(ctx.A);
    },
    after(ctx) {
      ctx.A.world.cull.add(ctx.indigo.solids, { lod: true, near: 50, far: 400 });
      ctx.indigo = null;
    },
  },
};
