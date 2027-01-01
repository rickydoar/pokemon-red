import * as THREE from 'three';
import { FX, mul, mix } from '../../../../../../hd/town/kit.js';
import { Mesh3 } from '../../../../../../hd/cave/geo.js';
import { CFX, crystalMat } from '../../../../../../hd/cave/mats.js';
import { crystal } from '../../../../../../hd/cave/forms.js';
import { IRON, STEEL, WOOD, WOOD_D } from '../../../../../../hd/cave/props.js';
import { pillar, HUE } from '../../../scene/cerulean/terrain.js';
import { obelisk } from '../../../scene/cerulean/props.js';
import { makeHaloRing, makeAura } from '../../../scene/cerulean/fx.js';
import { lettering } from '../../victoryroad/scene/glyphs.js';

// Set pieces of the upper floors of Cerulean Cave.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PI = Math.PI, TAU = PI * 2;
const STONE = 0x9a98c4, STONE_D = 0x6a6898;

/** Steps of cut stone leading up or down out of the floor. `dir` is +1 when they run south. */
export function stairway(C, [x, z], dir, up, col) {
  const K = C.K, ry = dir > 0 ? 0 : PI, hw = 2.6, d0 = 3.4, n = 10, rise = up ? 0.34 : 0.24, run = 0.6;
  const at = (lx, d) => [x + lx * dir, z + d * dir];
  K.push(x, 0, z, ry);
  K.mat(STONE_D, 'stone'); K.box(0, -0.25, d0 - 0.4, hw * 2 + 0.4, 0.56, 0.9, { b: 0.05 });
  K.mat(col, 'plain', CFX.soft); K.box(0, 0.04, d0 - 0.4, hw * 2 - 0.4, 0.02, 0.1, { b: 0 });
  for (let i = 0; i < n; i++) {
    const y = (up ? 1 : -1) * (i + 1) * rise, d = d0 + i * run + run / 2, h = up ? y + 0.4 : 1.5;
    K.mat(K.vary(mul(mix(STONE, STONE_D, 0.4), up ? 1 : 1 - i * 0.04), 0.05), 'stone');
    K.box(0, y - h / 2, d, hw * 2 + 0.3, h, run + 0.02, { b: 0.04, skip: 'y' });
    K.phase = i * 0.1; K.mat(col, 'plain', CFX.soft); K.k = 0.8;
    for (const s of [-1, 1]) K.box(s * (hw - 0.2), y + 0.01, d, 0.1, 0.02, run - 0.1, { b: 0 });
    K.phase = 0; K.k = 1;
  }
  const end = d0 + n * run, top = (up ? 1 : -1) * n * rise;
  K.mat(up ? STONE_D : 0x3a3a64, 'stone'); K.box(0, top - (up ? top / 2 + 0.2 : 0.5), end + 1.5, hw * 2 + 0.6, up ? top + 0.4 : 1, 3, { b: 0.04 });
  if (!up) for (const s of [-1, 1]) { K.mat(STONE_D, 'stone'); K.box(s * (hw + 0.4), -2, d0 + 4, 0.7, 4.6, 9, { b: 0.05, ao: 0.5 }); }
  K.pop();
  // rock closes in around the stair
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const [px, pz] = at(s * (hw + 1.5), d0 + 0.5 + i * 1.8), h = up ? 2.5 + i * 0.9 : 1.6 + i * 0.5;
    pillar(C.forms, C.R, px, -1, pz, 1.2, h + 1, C.rock, { vein: 0.6 });
  }
  for (let i = -2; i <= 2; i++) { const [px, pz] = at(i * 1.8, end + 3.5); pillar(C.forms, C.R, px, up ? 0 : -3.5, pz, 1.5, up ? 9 : 7.5, C.rock, { vein: 0.7 }); }
  for (const s of [-1, 1]) { const [px, pz] = at(s * (hw + 1.3), 1.6); obelisk(C, px, 0, pz, ry, 1.8, col, 0.75); }
  const [lx, lz] = at(0, end + 1);
  C.lightAt(lx, Math.max(top + 2, -1.5), lz, col, 2.2, 12);
  C.halo(lx, top + 1.5, lz, 4.5, col, 0.22);
  C.gemsAt(lx, top, lz + dir * 1.2, up ? 3.2 : 2.6, col, [0, 1, -dir * 0.3], { n: 8, power: 1.2 });
  for (let i = 0; i < 20; i++) { const [px, pz] = at(C.r(-2, 2), C.r(d0, end)); C.mote(px, (up ? 1 : -0.7) * C.r(0, 3) + 0.5, pz, col, { rise: 2, drift: 0.5, s: 0.07 }); }
}

/** Floor number glowing in the floor, readable from the south. */
export function floorInlay(C, x, z, text, col, h = 1.3) {
  const K = C.G, o = { a0: PI / 8, crease: 0.95 };
  K.mat(0x2c2c50, 'stone'); K.lathe(x, 0, z, [[h * 1.15, 0.03], [0, 0.03]], 8, o);
  K.mat(col, 'plain', CFX.soft); K.k = 0.6; K.lathe(x, 0, z, [[h * 1.15, 0.035], [h * 1.07, 0.04]], 8, o);
  K.k = 0.9; K.push(x, 0.04, z, 0, -PI / 2); lettering(K, text, h * 0.8, { d: 0.02 }); K.pop(); K.k = 1;
}

/** Standing tablet with the floor number. */
export function floorTablet(C, x, z, ry, text, col) {
  const K = C.K, w = text.length > 2 ? 2.3 : 1.8;
  K.push(x, 0, z, ry);
  K.mat(STONE_D, 'stone'); K.box(0, 0, 0, w + 0.5, 0.8, 1.1, { b: 0.08, ao: 0.3 });
  K.mat(STONE, 'stone'); K.extrude([[-w / 2, 0.3], [w / 2, 0.3], [w / 2, 2.4], [0, 3.1], [-w / 2, 2.4]], -0.25, 0.25, { b: 0.06 });
  K.mat(0x24244a, 'stone'); K.extrude([[-w / 2 + 0.18, 0.7], [w / 2 - 0.18, 0.7], [w / 2 - 0.18, 2.3], [0, 2.85], [-w / 2 + 0.18, 2.3]], 0.2, 0.28, { b: 0.02 });
  K.mat(mix(col, 0xffffff, 0.4), 'plain', CFX.soft); K.push(0, 1.6, 0.3); lettering(K, text, 0.8); K.pop();
  const f = K.world(0, 1.6, 1);
  K.pop();
  C.lightAt(f.x, 2, f.z, col, 0.9, 6); C.halo(f.x, 1.6, f.z, 1.8, col, 0.12);
}

/** A floating crystal that the camera cutaway leaves whole. */
function floater(C, x, y, z, fill) {
  const M = new Mesh3(512); fill(M);
  const m = new THREE.Mesh(M.geometry(), crystalMat({ ...C.U, uCvCut: { value: new THREE.Vector4(0, 0, 0, -1) } }));
  m.position.set(x, y, z);
  return m;
}

/** Warp crystal on a round dais. Returns a function that adds its moving parts once the cave is assembled. */
export function warpGate(C, [x, z], col = HUE.orchid) {
  const K = C.K;
  K.mat(STONE_D, 'stone'); K.lathe(x, -0.1, z, [[1.5, 0, 0.7], [1.5, 0.3], [1.35, 0.4], [1.0, 0.4], [0.9, 0.6], [0, 0.6]], 8, { a0: PI / 8, crease: 0.95 });
  K.mat(col, 'plain', CFX.soft); K.lathe(x, 0.31, z, [[1.25, 0], [1.12, 0]], 8, { a0: PI / 8 });
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; crystal(C.gems, C.R, V(x + Math.cos(a) * 1.1, 0.3, z + Math.sin(a) * 1.1), V(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4), 1.1, 0.2, HUE.indigo); }
  C.lightAt(x, 2.2, z, col, 1.8, 10); C.halo(x, 2.2, z, 3, col, 0.2);
  return (scene, U, awake) => {
    const core = floater(C, x, 2.2, z, (M) => {
      crystal(M, C.R, V(0, 0, 0), V(0, 1, 0), 2.6, 0.5, col, 0.4, { both: true });
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; crystal(M, C.R, V(Math.cos(a) * 1.1, Math.sin(i * 2) * 0.5, Math.sin(a) * 1.1), V(0, 1, 0), 0.6, 0.13, HUE.ice, i * 0.2, { both: true }); }
    });
    const ring = makeHaloRing(1.5, 0.25, col, 12, U); ring.rotation.x = -PI / 2; ring.position.set(x, 0.55, z);
    const aura = makeAura(1.0, 6, col, U); aura.position.set(x, 0.4, z);
    scene.add(core);
    return {
      add() { scene.add(ring, aura); },
      update(t) {
        const on = awake();
        core.rotation.y = t * (on ? 0.8 : 0.15); core.position.y = (on ? 2.3 : 1.7) + Math.sin(t * 1.5) * (on ? 0.15 : 0.04);
        core.scale.setScalar(on ? 1 : 0.75);
        ring.visible = aura.visible = on; ring.rotation.z = t * 0.8;
      },
    };
  };
}

/** Crystal basin of still water on 2F. */
export function well(C, [x, z]) {
  const K = C.K, col = HUE.cyan;
  K.mat(STONE, 'stone'); K.lathe(x, -0.1, z, [[1.7, 0, 0.7], [1.7, 0.55], [1.8, 0.65], [1.8, 0.8], [1.5, 0.8], [1.45, 0.5], [0, 0.5]], 20);
  K.mat(0x2a58a8, 'plain', CFX.soft); K.k = 0.6; K.lathe(x, 0.62, z, [[1.5, 0], [0, 0]], 20); K.k = 1;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; crystal(C.gems, C.R, V(x + Math.cos(a) * 1.75, 0.1, z + Math.sin(a) * 1.75), V(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5), i % 2 ? 0.7 : 1.2, 0.16, i % 2 ? HUE.ice : col); }
  C.lightAt(x, 2.4, z, col, 1.0, 9);
  C.mist(x, 0.9, z, 3, col, 0.08);
}

/** Surveyors' depth gauge. */
export function gauge(C, [x, z, ry]) {
  const K = C.K; K.push(x, 0, z, ry);
  K.mat(STONE_D, 'stone'); K.box(0, 0.1, 0, 0.9, 0.6, 0.9, { b: 0.08 });
  K.mat(0xe8e4f0, 'plain'); K.box(0, 2.0, 0, 0.4, 3.4, 0.12, { b: 0.02 });
  for (let i = 0; i < 8; i++) { K.mat(i % 2 ? 0xe04050 : 0x303048, 'plain'); K.box(i % 2 ? -0.05 : 0.05, 0.6 + i * 0.4, 0.065, 0.28, 0.18, 0.02, { b: 0 }); }
  K.mat(0x50e0ff, 'plain', CFX.soft); K.box(0, 2.9, 0.08, 0.6, 0.06, 0.04, { b: 0 });
  K.mat(0xf0e6cc, 'plain'); K.rbox(0.3, 1.3, 0.1, 0.3, 0.4, 0.02, 0, 0, -0.15, { b: 0 });
  K.mat(STEEL, 'plain', FX.gloss); K.rod([0, 3.7, 0], [0, 4.1, 0], 0.03, 0.03, 5);
  K.phase = 0.2; K.mat(0xffb040, 'plain', CFX.blink); K.ball(0, 4.15, 0, 0.1); K.phase = 0;
  K.pop();
  C.lightAt(x, 2.5, z + 1, 0xc0d8ff, 0.8, 6);
}

/** The angler's tackle: a stool, a bucket and a spare rod. */
export function tackle(C, x, z, ry) {
  const K = C.K; K.push(x, 0, z, ry);
  K.mat(0x4a7a8a, 'plain', FX.gloss); K.lathe(0, 0, 0, [[0.22, 0], [0.3, 0.5], [0.27, 0.5], [0.2, 0.05], [0, 0.05]], 10);
  K.mat(WOOD, 'wood'); K.cyl(0.9, 0.45, 0, 0.3, 0.3, 0.08, 10);
  K.mat(IRON, 'plain', FX.gloss); for (let i = 0; i < 3; i++) { const a = i * 2.09; K.rod([0.9 + Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], [0.9, 0.45, 0], 0.025, 0.025, 4); }
  K.mat(WOOD_D, 'wood'); K.rod([-0.6, 0, -0.2], [-0.9, 2.6, 1.2], 0.03, 0.01, 5);
  K.mat(0x6a8a50, 'plain', FX.gloss); K.box(0.3, 0.18, -0.7, 0.7, 0.36, 0.4, { b: 0.04 });
  K.pop();
}
