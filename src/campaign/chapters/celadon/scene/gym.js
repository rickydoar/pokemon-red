import * as THREE from 'three';
import { G as game } from '../../../../state.js';
import { makeEnv, mixEnv } from '../../../../hd/light.js';
import { createNature } from '../../../../hd/nature.js';
import { WaterFX } from '../../../../hd/arenas/water/fx.js';
import { F, has } from '../layout/common.js';
import { blockModel, showWhen, prop } from './common.js';
import { workshop, kitMesh, surfMat, GU, BLOOMS } from './gym-kit.js';
import { AT, BEDS, LANTERNS, DAIS, POOLS, poolAt } from './gym-plan.js';
import { buildGround } from './gym-ground.js';
import { buildHedges } from './gym-hedge.js';
import { buildShell } from './gym-shell.js';
import { buildBower, BOWER_COLS, EMBLEM } from './gym-bower.js';
import { buildHall, HALL_COLS, cutTree, cutStump } from './gym-props.js';
import { buildLife } from './gym-fx.js';

// Celadon Gym: a Japanese garden and hedge maze inside a sunlit Victorian glasshouse.

const SUN = new THREE.Vector3(-0.5, 0.78, 0.42).normalize();
const SKY = 0xbfe0e8;
const won = () => has('erika') || !!game.S?.badges?.includes('rainbow');

export default {
  shell: false,
  doors: false,

  build(ctx) {
    const { A, D } = ctx;
    for (const [x0, z0, x1, z1] of BEDS) A.rect((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2);
    for (const [x, z] of LANTERNS) A.circ(x, z, 0.4);
    for (const [x, z, a, b] of [...BOWER_COLS, ...HALL_COLS]) if (b) A.rect(x, z, a, b); else A.circ(x, z, a);

    const G = workshop(29), fx = new WaterFX(8);
    const add = (o, update) => { if (o) ctx.part({ object: o, update }); };
    for (const m of buildGround(G)) add(m);
    add(buildShell(G, Object.values(D.portals)[0] || { x: 0, z: 21.4 }));
    buildHedges(G);
    const pool = buildBower(G, fx);
    add(buildHall(G));

    for (const [x, z, w] of [[0, -15.5, 2.6], [-7, -13, 1.6], [7, -14, 1.6], [-6, -4, 1.8], [6, 2, 1.8], [-11, 8, 1.5], [3, 12, 1.8], [0, 19, 2]]) {
      fx.shaft([x + SUN.x * 14, SUN.y * 14, z + SUN.z * 14], [x, 0, z], w * 0.6, w, 1);
    }

    add(kitMesh(G.K, { name: 'gym-solid' }));
    add(kitMesh(G.W, { cast: false, name: 'gym-shell' }));
    add(kitMesh(G.F, { cast: false, name: 'gym-flat', reflect: false }));
    add(G.L.mesh());
    const nature = createNature(G.plants, { batch: true });
    add(nature.object, (dt, t, cam) => nature.update(dt, t, cam));
    add(fx.build({ shaft: 0.13, shaftCol: [1.0, 0.92, 0.72], mist: 0.25 }));

    let idle = 1;
    add(pool.object, (dt, t) => {
      pool.update(dt, t);
      if ((idle -= dt) < 0) { idle = 1.2 + Math.random() * 2; const [x, z] = poolAt(POOLS[Math.random() < 0.5 ? 0 : 1], 2 + Math.random() * 2, 2 + Math.random() * 1.8); pool.ripple(x, z, 0.4); }
    });

    const life = buildLife({
      bower: [-13, -21, 11, -11], at: [DAIS.x, DAIS.z], emblem: EMBLEM,
      sources: [[-6.6, 3.8, -21, 40], [6.6, 3.8, -21, 40], [0, 4, -20.5, 40], [-13.5, 3, -17, 14, [0xe8603a, 0xf0a040]], [0, 3.8, 16, 12, BLOOMS.rose], [0, 3.6, 4, 8, BLOOMS.blush]],
      homes: [[-7, -18], [7, -18], [-11, -13], [11, -14], [-12, 13], [12, -5], [-6, 7], [6, 1], [-11, 20], [6, 20]],
    });
    add(life.object, (dt) => { life.update(dt); GU.uWon.value = won() ? 1 : 0; });
    A.onEvent = (name) => { if (name === 'badge') life.burst(); };
    A.arrive = () => { life.stop(); GU.uWon.value = won() ? 1 : 0; };

    blockModel(ctx, 'cel_cut', cutTree);
    const stump = prop(cutStump); stump.material = surfMat(); stump.castShadow = false;
    stump.position.set(AT.cut[0], 0, AT.cut[1]);
    showWhen(ctx, stump, () => has(F.cut));
  },

  after({ A }) {
    mixEnv(A.light.env, A.light.env, makeEnv({
      sunDir: SUN, sunColor: 0xfff0d4, sunPower: 2.6, ambSky: [0.46, 0.52, 0.68], ambGround: [0.36, 0.38, 0.28],
      zenith: 0x3a86dc, horizon: 0xd4ecf4, fog: SKY, fogDensity: 0.004, cloudShadow: 0, wind: 0.45,
      charFill: [0.06, 0.06, 0.05], exposure: 1.0, bloom: 1.1, shafts: 0, vignette: 0.04, grade: 0.95,
    }), 1);
    A.scene.background = new THREE.Color(SKY);
    A.scene.fog = new THREE.FogExp2(SKY, A.light.env.fogDensity);
  },
};
