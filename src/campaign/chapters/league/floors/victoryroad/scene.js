import * as THREE from 'three';
import { G } from '../../../../../state.js';
import { smooth } from '../../../../../core.js';
import { makeEnv, mixEnv } from '../../../../../hd/light.js';
import { has } from '../../shared.js';
import { World } from '../../scene/victory/world.js';
import { buildFloor, buildWalls } from '../../scene/victory/shell.js';
import { buildEmber } from '../../scene/victory/ember.js';
import { VR1, VR2, VR3, FLOORS3 } from './layout.js';
import { HOIST } from './index.js';
import { floorPlan } from './scene/plan.js';
import { dress, reserved, HOIST_CH } from './scene/dress.js';
import { hoist, passage } from './scene/props.js';

// Scenery of the added floors of Victory Road, built with the kit of the first floor.

const BASE = { sunDir: [0.4, 0.88, 0.35], cloudShadow: 0, wind: 0.3, shafts: 0, grade: 0.8, bloom: 1.1, vignette: 0.14, fogDensity: 0.012 };
const MOODS = {
  '2F': [
    { sunColor: 0xffe4d0, sunPower: 2.3, ambSky: [0.5, 0.44, 0.6], ambGround: [0.4, 0.26, 0.24], fog: 0x22141a, zenith: 0x442c38, horizon: 0x7a5048, charFill: [0.26, 0.2, 0.2] },
    { sunColor: 0xffe8dc, sunPower: 2.3, ambSky: [0.48, 0.44, 0.62], ambGround: [0.34, 0.26, 0.28], fog: 0x1e1620, zenith: 0x3c3048, horizon: 0x6c5468, charFill: [0.24, 0.21, 0.22] },
  ],
  '3F': [
    { sunColor: 0xeef4ff, sunPower: 2.4, ambSky: [0.46, 0.52, 0.68], ambGround: [0.26, 0.28, 0.36], fog: 0x141c2c, zenith: 0x2c3c5c, horizon: 0x56708e, charFill: [0.22, 0.24, 0.28], wind: 0.8 },
    { sunColor: 0xfff4e4, sunPower: 2.6, ambSky: [0.52, 0.56, 0.7], ambGround: [0.3, 0.3, 0.36], fog: 0x1c2434, zenith: 0x3a4c6c, horizon: 0x7a88a0, charFill: [0.24, 0.24, 0.26], wind: 0.8 },
  ],
};
const EMBER = { sunColor: 0xffd0b8, sunPower: 2.3, ambSky: [0.55, 0.44, 0.62], ambGround: [0.5, 0.28, 0.24], fog: 0x24101a, zenith: 0x4a2838, horizon: 0x8a4a40, charFill: [0.3, 0.22, 0.2] };

const hoistOpen = () => (has(HOIST) && has('lg_vr2') ? 1 : 0);

function build(ctx) {
  const { A, D } = ctx, F = FLOORS3[D.id];
  const P = floorPlan(D, F), W = new World(ctx, P);
  A.cam = { pitch: 0.8, dist: 16, maxDist: 22, minPitch: 0.55, ...D.cam };
  const [m0, m1] = MOODS[F.floor].map((m) => makeEnv({ ...BASE, ...m, ...D.env }));
  const hot = makeEnv({ ...BASE, ...EMBER }), tmp = makeEnv({ ...BASE, ...MOODS[F.floor][0] });
  A.scene.fog = new THREE.FogExp2(m0.fog, m0.fogDensity);
  A.light.sun.shadow.camera.far = 50;
  A.scene.add(new THREE.HemisphereLight(0xfff0e0, 0x605868, 1.4));

  W.reseed(F === VR2 ? 2201 : 2301);
  buildFloor(W);
  buildWalls(W, reserved(P));
  W.reseed(202); const ember = F.ember ? buildEmber(W) : null;
  W.reseed(203); dress(W);

  W.finish();

  const cam = W.U.uVrCam.value, fol = W.U.uCvFollow.value;
  A.updaters.push((dt, t, camera) => {
    const pl = G.player; if (!pl || G.area !== A) return;
    const L = G.cam?.look || pl;
    fol.set(pl.x, 4, pl.z, 12);
    if (camera) {
      const dx = camera.position.x - L.x, dz = camera.position.z - L.z, l = Math.hypot(dx, dz);
      if (l > 0.5) cam.set(L.x, L.z, dx / l, dz / l);
    }
    W.U.uVrCut.value = G.freeCam ? 0 : 1;
    W.U.uVrCh.value[HOIST_CH] = 1;
    mixEnv(tmp, m0, m1, smooth(0.2, 0.9, P.along(pl.z)));
    mixEnv(A.light.env, tmp, hot, P.roostHeat(pl.x, pl.z) * (1 - 0.6 * (ember?.cooled || 0)));
    A.scene.background.copy(A.light.env.fog);
  });
  A.arrive = () => ember?.reset();
  A.onEvent = (name) => (name === 'moltres' ? ember?.stir() : name === 'moltres_gone' ? ember?.leave() : undefined);
}

/** Additions to the first floor: the foot of the hoist and a passage where daylight used to show. */
export const lower = {
  indoors: (W) => (e, d, y, w, h) => W.extra.push(passage(e, d, y, w, h, 0xff8a40)),
  dress(W) {
    hoist(W, VR1.hoist, HOIST_CH);
    W.ups.push(() => { W.U.uVrCh.value[HOIST_CH] = hoistOpen(); });
  },
};

export default {
  [VR2.id]: { shell: false, doors: false, build },
  [VR3.id]: { shell: false, doors: false, build },
};
