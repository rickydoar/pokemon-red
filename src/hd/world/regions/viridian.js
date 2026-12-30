import * as THREE from 'three';
import { makeCtx, QK } from './viridian/util.js';
import { Foliage } from './viridian/foliage.js';
import { flames } from './viridian/fx.js';
import { Paving } from './viridian/paving.js';
import { buildCity } from './viridian/city.js';
import { buildLeagueGate, buildRouteGate } from './viridian/gates.js';
import { buildRoutes } from './viridian/routes.js';
import { buildNature } from './viridian/nature.js';
import { dressTrails } from '../trails/viridian.js';

// Dressing for the viridian region: Viridian City, Route 22 and Route 2. See ../index.js for the context passed in.
export function build(ctx) {
  const V = makeCtx(ctx);
  V.fol = new Foliage(V.h);
  V.pave = new Paving(V.h);
  const fx = new THREE.Group(), culled = [], fires = [];
  fx.name = 'viridian-fx';
  V.fx = (o, x, z, far) => { fx.add(o); culled.push({ o, x, z, far: far * (0.7 + 0.3 * QK) }); };
  V.fire = (x, y, z, s) => fires.push([x, y, z, s]);

  buildLeagueGate(V);
  const gate = buildRouteGate(V);
  buildCity(V);
  buildRoutes(V, gate);
  dressTrails(V);
  buildNature(V);

  for (const k of ['uFieldA', 'uFieldB']) if (ctx.F.uniforms?.[k]) ctx.F.uniforms[k].value.needsUpdate = true;
  if (fires.length) fx.add(flames(fires));
  ctx.part(V.fol.build());
  ctx.part({ object: V.pave.build() });
  ctx.part({ object: fx, update(dt, t, cam) { if (cam) for (const c of culled) c.o.visible = Math.hypot(cam.position.x - c.x, cam.position.z - c.z) < c.far; } });
}
