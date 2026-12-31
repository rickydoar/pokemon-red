import * as THREE from 'three';
import { G } from '../../../../state.js';
import { smooth } from '../../../../core.js';
import { makeEnv, mixEnv } from '../../../../hd/light.js';
import { LOOKS } from '../shared.js';
import { makePlan } from './victory/plan.js';
import { World } from './victory/world.js';
import { buildFloor, buildWalls } from './victory/shell.js';
import { buildPuzzles } from './victory/puzzle.js';
import { buildEmber } from './victory/ember.js';
import { dress, reserved } from './victory/dress.js';
import { lower } from '../floors/victoryroad/scene.js';

// Victory Road: an ancient trial carved through the mountain beneath the League.

const BASE = { sunDir: [0.4, 0.88, 0.35], cloudShadow: 0, wind: 0.3, shafts: 0, grade: 0.8, bloom: 1.1, vignette: 0.14, fogDensity: 0.012 };
const MOODS = {
  low: { sunColor: 0xfff0e0, sunPower: 2.3, ambSky: [0.44, 0.46, 0.64], ambGround: [0.3, 0.25, 0.26], fog: 0x1c1820, zenith: 0x3a3448, horizon: 0x6a5868, charFill: [0.22, 0.2, 0.22] },
  deep: { sunColor: 0xf0ecff, sunPower: 2.3, ambSky: [0.44, 0.44, 0.64], ambGround: [0.26, 0.24, 0.34], fog: 0x16142a, zenith: 0x2c2c58, horizon: 0x56508a, charFill: [0.22, 0.22, 0.28] },
  ember: { sunColor: 0xffd0b8, sunPower: 2.3, ambSky: [0.55, 0.44, 0.62], ambGround: [0.5, 0.28, 0.24], fog: 0x24101a, zenith: 0x4a2838, horizon: 0x8a4a40, charFill: [0.3, 0.22, 0.2], bloom: 1.1 },
};

// The visible barrier belongs to the scene, which sinks it when the puzzle is solved.
// This stand-in keeps the framework from drawing its default gate.
LOOKS.stonegate = () => new THREE.Group();

function build(ctx) {
  const { A, D } = ctx, t0 = performance.now();
  const P = makePlan(D), W = new World(ctx, P);
  A.cam = { pitch: 0.8, dist: 16, maxDist: 22, minPitch: 0.55, ...D.cam };

  const env = Object.fromEntries(Object.entries(MOODS).map(([k, m]) => [k, makeEnv({ ...BASE, ...m, ...D.env })]));
  const tmp = makeEnv({ ...BASE, ...MOODS.low });
  A.scene.fog = new THREE.FogExp2(env.low.fog, env.low.fogDensity);
  A.light.sun.shadow.camera.far = 50;
  // keeps standard-material pickups from going black
  A.scene.add(new THREE.HemisphereLight(0xfff0e0, 0x605868, 1.4));

  buildFloor(W);
  buildWalls(W, reserved(P));
  W.reseed(101); const puzzles = buildPuzzles(W);
  W.reseed(102); const ember = buildEmber(W);
  W.indoors = lower.indoors(W);
  W.reseed(103); dress(W);
  lower.dress(W);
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
    mixEnv(tmp, env.low, env.deep, smooth(0.3, 0.8, P.depth(pl.z)));
    mixEnv(A.light.env, tmp, env.ember, P.heat(pl.x, pl.z));
    A.scene.background.copy(A.light.env.fog);
  });

  const sync = () => { puzzles.sync(); ember.reset(); };
  A.arrive = sync;
  A.onEvent = (name, arg) => {
    switch (name) {
      case 'push': return puzzles.push(arg);
      case 'nudge': return puzzles.nudge(arg);
      case 'solved': return puzzles.solve(arg);
      case 'moltres': return ember.stir();
      default: return undefined;
    }
  };
  A.victoryMs = performance.now() - t0;
}

export default { victoryroad: { shell: false, doors: false, build } };
