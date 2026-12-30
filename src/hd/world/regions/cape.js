import * as THREE from 'three';
import { makeBuilder } from './cape/kit.js';
import { Banners } from './cape/cloth.js';
import { Foliage } from './cape/foliage.js';
import { Rocks } from './cape/rocks.js';
import { Foam, gulls, breeze } from './cape/fx.js';
import { buildBridge } from './cape/bridge.js';
import { makeWorks } from './cape/works.js';
import { makeFleet } from './cape/boats.js';
import { buildRiver } from './cape/river.js';
import { buildCoast, buildWilds } from './cape/coast.js';
import { buildLighthouse, LIGHT } from './cape/lighthouse.js';
import { buildGarden } from './cape/garden.js';
import { buildTrails } from '../trails/cape.js';

// Dressing for the cape region: Nugget Bridge, the river below the falls and Route 25.
// See ../index.js for the context passed in.
export function build(ctx) {
  const B = makeBuilder(ctx);
  B.banners = new Banners();
  B.leaves = new Foliage();
  B.rocks = new Rocks(B.wy);
  B.foam = new Foam(B.wy);
  B.works = makeWorks(B);
  const fleet = makeFleet(B);

  buildBridge(B);
  buildGarden(B, fleet);
  buildLighthouse(B, fleet);
  buildCoast(B, fleet);
  buildRiver(B, fleet);
  buildTrails(B, fleet);
  buildWilds(B);
  fleet.finish();
  B.works.finish();

  const put = (m, far) => { if (m) B.object(m, far); };
  for (const m of B.rocks.build()) put(m, 600);
  put(B.banners.build(), 400);
  put(B.leaves.build(), 160);
  put(B.foam.build(), 300);
  const sphere = (x, z, r) => new THREE.Sphere(new THREE.Vector3(x, 10, z), r);
  B.object(gulls([[LIGHT.x, 32, LIGHT.z, 16, 6], [350, 14, -338, 14, 4], [325, 13, -272, 14, 3], [240, 18, -272, 10, 3]]), 300, sphere(320, -300, 120));
  B.object(breeze(280, -328, 360, -292), 80, sphere(325, -308, 45));
  ctx.part(B.finish());
}
