import * as THREE from 'three';
import { smooth } from '../../../../core.js';
import { G } from '../../../../state.js';
import { makeEnv, mixEnv } from '../../../../hd/light.js';
import { civicMat } from '../../../../hd/world/civic/mat.js';
import { Water } from '../../../../hd/world/regions/cerulean/water.js';
import { portalOpen } from '../../../route.js';
import { F, has } from '../layout/common.js';
import { makeCity } from './city-kit.js';
import { Flora } from './city-flora.js';
import { Paving } from './city-paving.js';
import { grandFountain, smallFountain } from './city-fountain.js';
import { perfumeStall, cafeTable } from './city-props.js';
import { buildGardens } from './city-gardens.js';
import { buildPond } from './city-pond.js';
import { cityGate, gate } from './city-gates.js';
import { buildRoute } from './city-route.js';
import { buildTeaGarden } from './city-tea.js';
import { buildFx } from './city-fx.js';

// Outdoors of Celadon City and Route 7.

function build(ctx) {
  const { A, D } = ctx;
  // the exit gates were built before this hook, in the plain town material
  for (const m of ctx.site.object.children) if (m.isMesh && m.geometry.attributes.aS) m.material = civicMat();

  const X = (ctx.city = makeCity(ctx));
  Object.assign(X, { flora: new Flora(X.h), paving: new Paving(X), water: new Water(), fx: [], life: [], glows: [] });

  let small = 0, tables = 0;
  for (const s of D.solids) {
    if (s.kind === 'fountain') grandFountain(X, s);
    else if (s.kind === 'fountain_s') smallFountain(X, s, small++);
    else if (s.kind === 'stall') perfumeStall(X, s);
    else if (s.kind === 'cafe_table') cafeTable(X, s, tables++ % 2 ? 0xe8885a : 0x5aa890);
  }
  cityGate(X);
  // keep the ground behind each exit clear of woods
  for (const p of Object.values(D.portals)) {
    if (p.door) continue;
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    for (let d = 0; d < 36; d += 5) ctx.take(p.x - fx * d, p.z - fz * d, p.link === 'saffron_w' ? 11 : 6);
    X.paint('path', p.x - 40, p.z - 40, p.x + 40, p.z + 40, (x, z) => {
      const dx = x - p.x, dz = z - p.z, u = -(dx * fx + dz * fz), v = Math.abs(dx * fz - dz * fx);
      return Math.max(v - (p.link === 'route7' ? 2.6 : 4), -u - 6, u - 34);
    });
  }

  buildTeaGarden(X);
  buildPond(X);
  buildGardens(X);
  buildRoute(X);
  X.fillLawns();
  buildFx(X);
  X.flush();

  const group = new THREE.Group(); group.name = 'celadon-scenery';
  const water = X.water.build(); water.name = 'celadon-water';
  const koi = water.children.filter((m) => m.name === 'cerulean-koi');
  if (koi[1]) water.remove(koi[1]);
  group.add(X.paving.build(), water);
  const flora = X.flora.build(); for (const f of flora) group.add(f);
  X.floraMeshes = flora;
  for (const o of X.fx) group.add(o);
  ctx.part({ object: group });
  X.group = group;

  const bar = A.cityBarrier, p = D.portals.saffron_w;
  if (bar && p) {
    let k = -1;
    A.updaters.push((dt) => {
      const want = G.S && (portalOpen(p) || has(F.shared)) ? 1 : 0;
      k = k < 0 ? want : k + Math.sign(want - k) * Math.min(Math.abs(want - k), (dt || 0) * 0.8);
      bar.rotation.z = k * 1.35;
    });
  }
}

const DAY = { sunColor: 0xfff0dc, sunPower: 2.75, ambSky: [0.42, 0.5, 0.62], ambGround: [0.35, 0.37, 0.32], zenith: 0x2a7ad8, horizon: 0xd4eef0, fog: 0xc4e2e4, fogDensity: 0.0018, cloudShadow: 0.25, bloom: 1.1, tint: [1.01, 1.01, 1.0] };
const MOONLIT = { sunColor: 0xa8c0ff, sunPower: 1.1, ambSky: [0.26, 0.32, 0.55], ambGround: [0.16, 0.2, 0.3], charFill: [0.14, 0.16, 0.26], zenith: 0x1a2a5a, horizon: 0x5a6aa8, fog: 0x3a4a80, fogDensity: 0.012, cloudShadow: 0.1, wind: 0.5, bloom: 1.4, shafts: 0.6, vignette: 0.15, tint: [0.95, 0.98, 1.08] };

function after(ctx) {
  const { A, D } = ctx, X = ctx.city;
  const cull = A.world.cull;
  for (const o of X.group.children) {
    if (!X.floraMeshes.includes(o)) { cull.add(o, { far: 200 }); continue; }
    const P = o.geometry.attributes.position.array, low = !o.castShadow;
    cull.add(o, { far: low ? 90 : 170, each: low ? 1 : 4, group: () => (v) => Math.floor(P[v * 3] / 20) * 1000 + Math.floor(P[v * 3 + 2] / 20) });
  }
  // twilight settles over the hidden tea garden
  const day = makeEnv({ ...D.env, ...DAY }), night = makeEnv({ ...D.env, ...MOONLIT }), env = A.light.env;
  const [tx, tz] = D.trails.find((t) => t.id === 'cel_shrine').goal;
  let k = -1;
  const target = () => { const P = G.player; return P && G.area === A ? smooth(22, 10, Math.hypot(P.x - tx, P.z - tz)) : 0; };
  const apply = (v) => { k = v; mixEnv(env, day, night, v); };
  apply(0);
  A.arrive = () => apply(target());
  A.updaters.push((dt) => { const v = target(); if (v !== k) apply(Math.abs(v - k) < 0.002 ? v : k + (v - k) * (1 - Math.exp(-3 * (dt || 0)))); });
}

export default { build, after, gate };
