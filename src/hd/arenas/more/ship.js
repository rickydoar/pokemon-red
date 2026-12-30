import * as THREE from 'three';
import { rng } from '../../../core.js';
import { createSky } from '../../sky.js';
import { QUALITY } from '../../shared.js';
import { gulls } from '../../world/regions/cape/fx.js';
import { Kit, deckMat, mesh, paint, Signs, excitement, count, S, FIN } from './deck/kit.js';
import { Effects } from './deck/fx.js';
import { Cloth } from './deck/cloth.js';
import { crowd } from './deck/crowd.js';
import { teakDeck } from './deck/floors.js';
import { SHIP, MID, SEA, HOUSE, STERN, BOW, BEAM_GLSL, deckGeometry } from './deck/ship-layout.js';
import { buildShip } from './deck/ship-body.js';
import { openSea, wake, drift, islands, sailboats, dolphins } from './deck/sea.js';

// The teak sun deck of the S.S. Anne, under way on a bright summer sea. See ../index.js for the contract.
export const meta = { dust: 0xd8b890 };

export function build(A) {
  const Sc = A.scene, R = rng(1996), rnd = (a, b) => a + R() * (b - a), W = SHIP.w;
  const sky = (A.light = createSky(Sc, { far: 80, env: {
    sunDir: [0.78, 0.62, 0.32], sunColor: 0xffeccc, sunPower: 2.75, ambSky: [0.42, 0.5, 0.7], ambGround: [0.42, 0.36, 0.32],
    zenith: 0x1a68d8, horizon: 0xc4e8f8, fog: 0xb4d8f0, fogDensity: 0.0009, cloudShadow: 0.18, wind: 1.3,
    charFill: [0.1, 0.1, 0.12], bloom: 1.05,
  } }));
  const excite = { value: 0 }, tick = excitement(A, excite);

  const K = new Kit(11), D = new Kit(12), cloth = new Cloth(), signs = new Signs(1024, 256), fx = new Effects(5);
  const ship = buildShip(K, D, cloth, signs, fx);

  // funnel smoke trailing astern
  const aft = [-SHIP.fx * 0.2 + SHIP.rx, -SHIP.fz * 0.2 + SHIP.rz];
  for (const m of ship.mouths) fx.smoke([m[0], m[1] + 0.2, m[2]], { n: 22, vel: [aft[0] * 24, 4.5, aft[1] * 24], r0: 1.8, r1: 4.4, life: 8, c: 0xd8d4dc, a: 0.85, jitter: 0.7 });
  // glints on the water
  for (let i = 0; i < count(160); i++) {
    const a = rnd(0, 6.283), d = rnd(35, 220), x = Math.cos(a) * d, z = Math.sin(a) * d, [s, f] = SHIP.local(x, z);
    if (Math.abs(s - MID) < 24 && f > STERN - 5 && f < BOW) continue;
    fx.halo([x, SEA + 0.4, z], 0.4 + d * 0.008, 0xfff4e0, 1.6, { mode: 4, ph: R() * 10, push: 0 });
  }

  const sea = openSea();
  const floor = teakDeck(deckGeometry(), SHIP, { mid: MID, beamGlsl: BEAM_GLSL, house: HOUSE });
  const mat = deckMat('ship', { excite, env: [[0.04, 0.1, 0.24], [0.5, 0.72, 1.0]] });
  Sc.add(floor.mesh, mesh(K, mat, { name: 'deck-ship' }), mesh(D, mat, { cast: false, receive: false, name: 'deck-rigging' }), signs.build(0.75), cloth.build());
  Sc.add(crowd(ship.seats, excite, { kind: 'guests', scale: 1.2 }));

  // turning radar scanner
  const RK = new Kit(3); paint(RK, 0xf6f1e6); RK.box(0, 0, 0, 2.6, 0.22, 0.35, { b: 0.06 }); S(RK, 0x2a2e3c, 0, FIN.chrome); RK.box(0, 0, 0.18, 2.3, 0.1, 0.04, { b: 0 });
  const radar = mesh(RK, mat, { cast: false, still: false, name: 'deck-radar' }); radar.position.set(...ship.radar); Sc.add(radar);

  const at = (b, d) => [-Math.sin(b) * d, -Math.cos(b) * d];
  const boats = [[0.8, 170, 25, 1.3], [1.05, 240, 40, 1.8], [0.66, 280, 40, 2.0], [-0.15, 220, 35, 1.7], [-0.45, 160, 30, 1.3], [1.5, 170, 50, 1.3], [2.6, 200, 60, 1.5], [-1.3, 190, 50, 1.4], [-2.2, 240, 60, 1.6]]
    .slice(0, Math.max(5, count(9))).map(([b, d, r, s], i) => { const [x, z] = at(b, d); return { x, z, r, s, a: i * 2.1, speed: (i % 2 ? 1 : -1) * 3 }; });
  Sc.add(sea.object, wake(), islands(fx), sailboats(boats));
  if (!QUALITY.low) Sc.add(drift());
  const head = Math.atan2(SHIP.fz, SHIP.fx);
  Sc.add(dolphins([[-48, 40, 0], [-54, 46, 0.05], [-60, 36, 0.4], [-44, 62, 0.6], [52, 50, 0.2], [58, 56, 0.26], [-50, -10, 0.75], [50, -20, 0.5]].map(([s, f, ph]) => [SHIP.x(s, f), SHIP.z(s, f), head, ph])));
  Sc.add(gulls([[...W(-34, 11, 30), 10, 5], [...W(30, 13, 40), 12, 4], [...W(-30, 9, -10), 9, 3], [...W(10, 12, -60), 12, 4], [...W(0, 22, 55), 14, 4]]));
  Sc.add(fx.build(excite, { shade: [0.5, 0.54, 0.7], lit: [1.15, 1.1, 1.05] }));

  A.water = { ripple: (x, z, s) => { const pu = floor.u.uPulse.value; if (pu.z > 0.4) pu.set(x, z, 0, Math.min(1, s)); }, setReflections: (on) => sea.setReflections(on) };
  A.waterCarry = false;
  A.enclosed = true; // no leaves or turf on a ship's deck
  A.vfxLook = { body: 0.5, veil: 0.2 };
  A.camLimit = 18;
  A.floorAt = () => 0;
  A.focus = new THREE.Vector3(...W(MID, 7, HOUSE + 18));
  A.intro = {
    pos: [W(-13, 9, -6), W(-4, 8.5, -12), W(8, 6, -12), [8.5, 2.8, 11]],
    look: [W(-30, 6, 60), W(MID - 6, 8, HOUSE + 16), W(MID - 2, 4, 20), [-0.5, 1.3, -1.5]],
  };
  A.updaters.push((dt, t, cam) => {
    dt = dt > 0 ? dt : 0;
    sky.update(dt, t, cam); sea.update(dt, t, cam); tick(dt);
    radar.rotation.y = t * 1.8;
    floor.u.uPulse.value.z = Math.min(9, floor.u.uPulse.value.z + dt);
  });
  return true;
}
