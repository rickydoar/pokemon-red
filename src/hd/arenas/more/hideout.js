import * as THREE from 'three';
import { rng } from '../../../core.js';
import { createIndoorLight } from '../../light.js';
import { QUALITY } from '../../shared.js';
import { createReflection } from '../../water/reflect.js';
import { Kit, S, PAT, FIN, frame, deckMat, lightField, mesh, instances, paint, matte, fin, Signs, excitement, count, TAU } from './deck/kit.js';
import { Effects } from './deck/fx.js';
import { Cloth } from './deck/cloth.js';
import { crowd } from './deck/crowd.js';
import { steelFloor } from './deck/floors.js';
import { C, crateModel, woodCrateModel, drumModel, fanModel, truss } from './deck/hideout-props.js';
import { buildHall, GATE, ROOF } from './deck/hideout-hall.js';

// Team Rocket's underground base: a steel-floored hall beneath a giant red R. See ../index.js for the contract.
export const meta = { dust: 0x9a98a8 };

/** Gantry crane shuttling a container across the hall, high above the cameras. */
function crane(F, mat) {
  const K = new Kit(8);
  paint(K, C.haz); K.box(0, 0, 0, 3, 1.2, 3.4, { b: 0.1 });
  S(K, C.haz, PAT.hazard); K.box(0, -0.7, 0, 3.1, 0.3, 3.5, { b: 0 });
  fin(K, C.amber, FIN.blink, 1, 0.3); K.ball(0, -0.2, 1.8, 0.25, 0.25, 0.25, 8, 6); K.phase = 0;
  matte(K, C.black); for (const x of [-1.8, 1.8]) for (const z of [-0.8, 0.8]) K.rod([x * 0.5, -0.8, z * 0.5], [x, -4, z], 0.04, 0.04, 4, { top: false });
  paint(K, C.dark); K.box(0, -4.1, 0, 5.4, 0.3, 2.4, { b: 0.05 });
  const load = crateModel(5, 2.4, 2.2, 0x8a90a8);
  const g = new THREE.Group(); g.name = 'deck-crane';
  const body = mesh(K, mat, { cast: false, receive: false }), box = mesh(load, mat, { cast: false, receive: false, still: false });
  box.position.y = -6.65; g.add(body, box); g.rotation.y = F.ry;
  return { g, update(t) { const s = Math.sin(t * 0.12) * 16; g.position.set(...F.w(s, ROOF - 3.2, 22)); g.rotation.z = Math.cos(t * 0.12) * 0.02; } };
}

export function build(A) {
  const Sc = A.scene, R = rng(404), rnd = (a, b) => a + R() * (b - a);
  const F = frame(0.3);
  A.light = createIndoorLight(Sc, {
    sunDir: [0.5, 0.85, 0.42], sunColor: 0xf0ecff, sunPower: 2.3, ambSky: [0.34, 0.37, 0.5], ambGround: [0.24, 0.22, 0.28],
    zenith: 0x1a1a30, horizon: 0x3a3050, fog: 0x1c1830, fogDensity: 0.008, background: 0x100e1c,
    charFill: [0.32, 0.31, 0.38], far: 60, bloom: 1.25, vignette: 0.15, grade: 0.7, wind: 0.3,
  });

  const lights = [], crates = [], woods = [], drums = [], seats = [];
  const yaw = (K) => Math.atan2(K.M.elements[8], K.M.elements[10]);
  const put = (list, K, x, y, z, ry, s, c) => { const p = K.world(x, y, z); list.push({ x: p.x, y: p.y, z: p.z, ry: yaw(K) + ry, s, c }); };
  const X = {
    F, R, fx: new Effects(11), cloth: new Cloth(8), signs: new Signs(1024, 512), fans: [], yaw,
    light: (p, c, r, i) => lights.push({ x: p[0], y: p[1], z: p[2], c, r, i }),
    seat: (K, x, y, z, turn = 0) => seats.push([...K.world(x, y, z).toArray(), yaw(K) + turn]),
    crate: (K, x, y, z, ry, s, steel) => (!steel && R() < 0.3 ? put(woods, K, x, y, z, ry, s * 1.05) : put(crates, K, x, y, z, ry, s, [0xffffff, 0xd8dcec, 0xc8d0c0, 0xe8d8d0][Math.floor(R() * 4)])),
    drum: (K, x, y, z) => put(drums, K, x, y, z, R() * 6, 1.1, [0xd83a40, 0x4a6ab0, 0x8a90a0, 0x4a8a6a][Math.floor(R() * 4)]),
  };
  const K = new Kit(21), T = new Kit(22);
  buildHall(X, K, T);
  for (const o of [-1.6, 1.6]) truss(T, F.w(-30, ROOF - 2.2, 22 + o), F.w(30, ROOF - 2.2, 22 + o), 1.0, C.haz);

  // drifting dust and embers
  for (let i = 0; i < count(260); i++) {
    const a = rnd(0, TAU), d = rnd(9, 30);
    X.fx.mote([Math.cos(a) * d, rnd(0, 10), Math.sin(a) * d], { vel: [rnd(-1, 1), rnd(2, 5), rnd(-1, 1)], size: 0.05, life: 9, c: i % 3 ? 0xa8b8ff : 0xff6040, k: 1.3, sway: 0.8 });
  }
  for (let i = 0; i < count(60); i++) X.fx.mote(F.w(rnd(-12, 12), rnd(1, 4), GATE - rnd(2, 8)), { vel: [rnd(-1, 1), rnd(6, 11), rnd(-1, 1)], size: 0.07, life: 5, c: 0xff5030, k: 2.2, sway: 0.7 });

  const field = lightField(lights, { half: 52, spot: [12, 30, 0.5], top: [10, 24, 0.6], gain: 1.0, spread: 8 });
  const excite = field.uExcite, tick = excitement(A, excite);
  const mat = deckMat('hideout', { field, env: [[0.03, 0.03, 0.06], [0.3, 0.32, 0.5]], amb: 1.0, rim: 0.15 });

  const refl = createReflection(0, () => true, QUALITY.k >= 1);
  const floor = steelFloor(60, F, field, refl.uniforms, excite);
  Sc.add(floor.mesh); refl.attach(floor.mesh);
  Sc.add(mesh(K, mat, { name: 'deck-hall' }), mesh(T, mat, { cast: false, receive: false, name: 'deck-roof' }));
  Sc.add(instances(crateModel(1.6, 1.4, 1.4, 0x7a8098), mat, crates, { name: 'deck-crates' }));
  Sc.add(instances(woodCrateModel(), mat, woods, { name: 'deck-woodcrates' }));
  Sc.add(instances(drumModel(), mat, drums, { name: 'deck-drums' }));
  Sc.add(X.signs.build(1.1), X.cloth.build({ lift: 0.12, trim: 0xc8ccd8 }));
  Sc.add(crowd(seats, excite, { kind: 'grunts', scale: 1.25, lift: 0.1 }));

  // spinning vent fans in one instanced draw
  const fans = instances(fanModel(), mat, X.fans.map((f) => ({ x: f.p[0], y: f.p[1], z: f.p[2], ry: f.ry, s: f.r * 0.98 })), { cast: false, receive: false, name: 'deck-fans' });
  Sc.add(fans);
  const o3 = new THREE.Object3D(); o3.rotation.order = 'YXZ';
  const hoist = crane(F, mat); Sc.add(hoist.g);
  Sc.add(X.fx.build(excite, { shade: [0.16, 0.15, 0.26], lit: [0.42, 0.38, 0.52] }));

  A.enclosed = true;
  A.vfxLook = { calm: 0.15, dimK: 0.7 };
  A.water = { ripple: (x, z, s) => { const pu = floor.u.uPulse.value; if (pu.z > 0.4) pu.set(x, z, 0, Math.min(1, s)); }, setReflections: (on) => { refl.enabled = !!on; } };
  A.waterCarry = false;
  A.camLimit = 20;
  A.floorAt = () => 0;
  A.focus = new THREE.Vector3(...F.w(0, 7, GATE - 2));
  A.intro = {
    pos: [F.w(-9, 5, 12), F.w(2, 8, 6), F.w(12, 6, -4), [8.5, 2.8, 11]],
    look: [F.w(0, 8, GATE), F.w(0, 7, GATE - 4), F.w(0, 2.5, 10), [-0.5, 1.3, -1.5]],
  };
  A.updaters.push((dt, t) => {
    dt = dt > 0 ? dt : 0;
    tick(dt); hoist.update(t);
    X.fans.forEach((f, i) => { o3.position.set(...f.p); o3.rotation.set(0, f.ry, t * (2.5 + i * 0.4)); o3.scale.setScalar(f.r * 0.98); o3.updateMatrix(); fans.setMatrixAt(i, o3.matrix); });
    fans.instanceMatrix.needsUpdate = true;
    floor.u.uPulse.value.z = Math.min(9, floor.u.uPulse.value.z + dt);
  });
  hoist.update(0);
  return true;
}
