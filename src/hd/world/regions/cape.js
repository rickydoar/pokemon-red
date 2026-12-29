import * as THREE from 'three';
import { makeBuilder } from './cape/kit.js';
import { setDeck } from './cape/mat.js';
import { Banners } from './cape/cloth.js';
import { Foliage } from './cape/foliage.js';
import { Foam, gulls, breeze } from './cape/fx.js';
import { buildBridge } from './cape/bridge.js';
import { makeFleet } from './cape/boats.js';
import { buildRiver } from './cape/river.js';
import { buildCoast, buildWilds, LIGHT } from './cape/coast.js';
import { buildGarden } from './cape/garden.js';

// Dressing for the cape region: Nugget Bridge, the river below the falls and Route 25.
// See ../index.js for the context passed in.
export function build(ctx) {
  const N = ctx.G.NUGGET;
  setDeck(N.x, (N.z0 + N.z1) / 2, N.hw, (N.z0 - N.z1) / 2);
  const B = makeBuilder(ctx);
  B.banners = new Banners();
  B.leaves = new Foliage();
  B.foam = new Foam(B.wy);
  const fleet = makeFleet(B);

  buildBridge(B);
  buildGarden(B, fleet);
  buildCoast(B, fleet);
  buildRiver(B, fleet);
  buildWilds(B);
  fleet.finish();

  const cloth = B.banners.build(); if (cloth) B.object(cloth, 400);
  const leaves = B.leaves.build(); if (leaves) B.object(leaves, 180);
  B.object(B.foam.build(), 300);
  const sphere = (x, z, r) => new THREE.Sphere(new THREE.Vector3(x, 10, z), r);
  B.object(gulls([[LIGHT.x, 30, LIGHT.z, 16, 6], [345, 14, -335, 14, 4], [320, 12, -275, 14, 3], [240, 16, -272, 10, 3]]), 300, sphere(320, -300, 120));
  B.object(breeze(285, -325, 365, -292), 80, sphere(325, -308, 45));
  ctx.part(B.finish());
}
