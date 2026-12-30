import * as THREE from 'three';
import { FX, curve, mix, mul } from '../../../../../hd/town/kit.js';
import { crate } from '../../../../../hd/town/props.js';
import { CFX } from '../../../../../hd/cave/mats.js';
import { crystal, boulder, shard, crag } from '../../../../../hd/cave/forms.js';
import { lamp, RK, IRON, STEEL, WOOD } from '../../../../../hd/cave/props.js';

// Hand-placed props of Cerulean Cave. Each faces local +Z.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
const STONE = 0x9a98c4, STONE_D = 0x6a6898;

function page(K, x, y, z, ry, w = 0.3, d = 0.4, tilt = 0) {
  K.push(x, y, z, ry, tilt);
  K.mat(0xf0e6cc, 'plain'); K.box(0, 0, 0, w, 0.012, d, { b: 0 });
  K.mat(0x5a5470, 'plain');
  for (let i = 0; i < 5; i++) K.box(-w * 0.05 * (i % 2), 0.008, -d * 0.32 + i * d * 0.15, w * (0.7 - (i % 3) * 0.12), 0.004, 0.018, { b: 0 });
  K.pop();
}

/** Abandoned field notes: an open journal on a supply case, loose pages and a dying lantern. */
export function notes(C, x, z, ry) {
  const K = C.K; K.push(x, 0, z, ry);
  K.mat(0x4e5a78, 'plain', FX.gloss); K.box(0, 0.36, 0, 1.2, 0.72, 0.8, { b: 0.06, ao: 0.3 });
  K.mat(STEEL, 'plain', FX.gloss); for (const s of [-1, 1]) K.box(s * 0.4, 0.36, 0, 0.08, 0.74, 0.82, { b: 0.02 });
  K.mat(0xe8b040); K.box(0, 0.45, 0.405, 0.4, 0.12, 0.01, { b: 0 });
  // open journal
  K.push(-0.1, 0.73, 0.05, 0.15, 0, 0, 1.25);
  K.mat(0x7a3a4a, 'cloth'); K.box(0, 0.01, 0, 0.62, 0.03, 0.44, { b: 0.01 });
  for (const s of [-1, 1]) {
    K.mat(0xf4ead0); K.grid(5, 1, (u, v) => [s * u * 0.29, 0.04 + Math.sin(u * PI * 0.85) * 0.04, (v - 0.5) * 0.4], { flip: s > 0 });
    K.mat(0x4a4460); for (let i = 0; i < 6; i++) K.box(s * 0.15, 0.083, -0.14 + i * 0.055, 0.18 - (i % 3) * 0.03, 0.004, 0.014, { b: 0 });
  }
  K.mat(0xc060ff, 'plain', CFX.soft); K.push(0.15, 0.086, 0.02, 0, PI / 2); K.torus(0, 0, 0, 0.07, 0.008, 12, 3); K.pop();
  K.pop();
  lamp(C, 0.42, 0.95, -0.2, 1.0, { power: 1.6, reach: 6.5 });
  // scattered pages, a satchel, sample jars
  for (let i = 0; i < 7; i++) { const a = 0.3 + i * 0.75, d = 0.9 + (i % 3) * 0.35; page(K, Math.cos(a) * d, 0.015 + i * 0.002, Math.sin(a) * d * 0.8 + 0.3, i * 1.3); }
  K.push(-0.95, 0, 0.1, 0.5);
  K.mat(0x8a6a4a, 'cloth'); K.box(0, 0.25, 0, 0.6, 0.5, 0.36, { b: 0.1, ao: 0.3 });
  K.mat(0x6e5238, 'cloth'); K.box(0, 0.38, 0.17, 0.62, 0.28, 0.08, { b: 0.04 });
  K.mat(0xd8b060, 'plain', FX.gloss); K.box(0, 0.3, 0.22, 0.08, 0.08, 0.03, { b: 0 });
  K.pop();
  const jars = [];
  for (let i = 0; i < 3; i++) {
    const jx = 0.85 + (i % 2) * 0.28, jz = -0.2 + i * 0.25;
    K.mat(STEEL, 'plain', FX.gloss); K.cyl(jx, 0, jz, 0.11, 0.11, 0.05, 8); K.cyl(jx, 0.36, jz, 0.11, 0.1, 0.05, 8);
    jars.push(K.world(jx, 0.05, jz));
  }
  // clipboard leaning on the case
  K.push(0.25, 0.25, 0.5, 0.2, -0.35); K.mat(WOOD, 'wood'); K.box(0, 0, 0, 0.36, 0.48, 0.02, { b: 0 }); page(K, 0, -0.02, 0.016, 0, 0.3, 0.38, PI / 2); K.pop();
  K.pop();
  jars.forEach((p, i) => crystal(C.gems, C.R, p, V(0.1, 1, 0), 0.28, 0.06, i % 2 ? 0xa05cff : 0x4a8cff));
  C.halo(x, 1.1, z, 1.4, 0xc8a0ff, 0.15);
}

/** Relic: a broken containment pod, overgrown with crystal. */
export function relic(C, x, z, ry) {
  const K = C.K; K.push(x, 0, z, ry);
  K.mat(RK.dark, 'plain', FX.gloss); K.lathe(0, -0.05, 0, [[1.25, 0, 0.7], [1.25, 0.25], [1.05, 0.4], [0.95, 0.6], [0, 0.6]], 16);
  K.mat(mul(RK.red, 0.6), 'plain', FX.gloss); K.cyl(0, 0.08, 0, 1.27, 1.27, 0.1, 16, { top: false });
  K.mat(0xb070ff, 'plain', CFX.soft); K.lathe(0, 0.55, 0, [[0.8, 0.01], [0, 0.01]], 16);
  // bent struts
  K.mat(STEEL, 'plain', FX.gloss);
  for (let i = 0; i < 4; i++) {
    const a = i * PI / 2 + PI / 4, c = Math.cos(a) * 0.95, s = Math.sin(a) * 0.95;
    if (i === 1) K.tube(curve([[c, 0.5, s], [c, 1.3, s], [c * 1.5, 1.7, s * 1.5]], 5), 0.06, 6);
    else K.tube(curve([[c, 0.5, s], [c * 1.02, 1.6, s], [c * 0.9 + 0.15, 2.7, s * 0.9]], 5), 0.06, 6);
  }
  // tilted cap
  K.push(0.15, 2.7, 0, 0, 0.12, -0.2);
  K.mat(RK.dark, 'plain', FX.gloss); K.lathe(0, 0, 0, [[0, 0], [1.0, 0], [1.1, 0.12], [1.1, 0.35], [0.6, 0.65], [0, 0.7]], 16);
  K.mat(mul(RK.red, 0.6), 'plain', FX.gloss); K.cyl(0, 0.18, 0, 1.12, 1.12, 0.1, 16, { top: false });
  K.pop();
  // jagged remains of the glass
  K.mat(0x8a90e0, 'plain', CFX.soft); K.k = 0.35;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2, b = a + 0.42, h = 0.2 + ((i * 7) % 5) * 0.16 + (Math.cos(a - 2) > 0.3 ? 0.6 : 0);
    const p0 = [Math.cos(a) * 0.9, 0.55, Math.sin(a) * 0.9], p1 = [Math.cos(b) * 0.9, 0.55, Math.sin(b) * 0.9], p2 = [Math.cos(a + 0.2) * 0.92, 0.55 + h, Math.sin(a + 0.2) * 0.92];
    const n = [Math.cos(a + 0.2), 0, Math.sin(a + 0.2)];
    K.face([p0, p1, p2], n); K.face([p0, p1, p2], [-n[0], 0, -n[2]]);
  }
  K.k = 1;
  // severed cables and a dead panel
  K.mat(0x2c2c38, 'plain', FX.gloss);
  for (let i = 0; i < 3; i++) { const a = 2.4 + i * 0.7; K.tube(curve([[Math.cos(a) * 1.1, 0.3, Math.sin(a) * 1.1], [Math.cos(a) * 1.8, 0.06, Math.sin(a) * 1.8], [Math.cos(a + 0.3) * 2.8, 0.06, Math.sin(a + 0.3) * 2.8]], 8), 0.06, 5); }
  K.tube(curve([[0.2, 3.3, 0], [0.5, 3.9, -0.3], [1.6, 3.2, -1.2], [2.2, 0.05, -1.8]], 10), 0.07, 5);
  K.push(0, 0.32, 1.15, 0, -0.5); K.mat(IRON, 'plain', FX.gloss); K.box(0, 0, 0, 0.7, 0.3, 0.15);
  K.phase = 0.3; K.mat(RK.glow, 'plain', CFX.blink); K.box(0.2, 0, 0.08, 0.12, 0.08, 0.02, { b: 0 }); K.phase = 0;
  K.mat(0x60c0ff, 'plain', CFX.soft); K.box(-0.1, 0, 0.08, 0.3, 0.14, 0.02, { b: 0 }); K.pop();
  const core = K.world(0, 1.65, 0), back = [-1, 1].map((s) => K.world(s * 1.2, 0, -0.9));
  K.pop();
  crystal(C.gems, C.R, core, V(0.1, 1, 0.05), 1.3, 0.3, 0xc080ff, 1.3, { both: true });
  for (let i = 0; i < 5; i++) { const a = i * 1.26; shard(C.gems, C.R, V(core.x + Math.cos(a) * 0.55, core.y + Math.sin(i * 2.1) * 0.4, core.z + Math.sin(a) * 0.55), 0.3, 0x9080ff); }
  for (const b of back) C.gemsAt(b.x, 0, b.z, 1.5, 0x8060ff, [(b.x - x) * 0.4, 1, (b.z - z) * 0.4], { n: 5, power: 0.8 });
  C.lightAt(core.x, core.y, core.z, 0xb070ff, 1.8, 8);
  C.halo(core.x, core.y, core.z, 2.4, 0xb070ff, 0.25);
  for (let i = 0; i < 14; i++) C.mote(core.x + C.r(-1, 1), core.y + C.r(-1, 1.2), core.z + C.r(-1, 1), 0xc8a0ff, { rise: 1.2, drift: 0.4 });
}

/** The researcher's survey post: a folding table, an instrument on a tripod and supplies. */
export function surveyPost(C, x, z, ry) {
  const K = C.K; K.push(x, 0, z, ry);
  K.mat(0xc8ccd8, 'plain', FX.gloss); K.box(0, 0.9, 0, 1.8, 0.06, 0.9, { b: 0.02 });
  K.mat(IRON, 'plain', FX.gloss); for (const s of [-1, 1]) for (const q of [-1, 1]) K.rod([s * 0.8, 0, q * 0.38], [s * 0.8, 0.9, q * 0.38], 0.03, 0.03, 5);
  K.mat(0x3a4058, 'plain', FX.gloss); K.box(-0.4, 1.08, -0.1, 0.6, 0.3, 0.4, { b: 0.03 });
  K.mat(0x50e0c0, 'plain', CFX.screen);
  const ids = K.face([[-0.65, 1.0, 0.105], [-0.15, 1.0, 0.105], [-0.15, 1.2, 0.105], [-0.65, 1.2, 0.105]], [0, 0, 1]);
  [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => K.rawUV(ids[i], u, v));
  page(K, 0.3, 0.94, 0.1, 0.3); page(K, 0.5, 0.955, -0.1, -0.4);
  lamp(C, 0.75, 1.15, -0.25, 1.0, { power: 1.8, reach: 7 });
  K.at(1.6, 0, -0.1, 0.3, () => crate(K, 0.8, 0xb07a4a));
  K.at(1.55, 0.8, -0.1, -0.2, () => crate(K, 0.55, 0xc08a55));
  // seismograph on a tripod
  K.push(-1.7, 0, 0.2);
  K.mat(IRON, 'plain', FX.gloss); for (let i = 0; i < 3; i++) { const a = i * 2.09; K.rod([0, 1.3, 0], [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], 0.03, 0.025, 5); }
  K.mat(0xe8a040, 'plain', FX.gloss); K.box(0, 1.45, 0, 0.4, 0.3, 0.5, { b: 0.04 });
  K.mat(STEEL, 'plain', FX.gloss); K.rod([0, 1.6, 0], [0, 2.3, 0], 0.015, 0.01, 4);
  K.phase = 0.6; K.mat(0xff5040, 'plain', CFX.blink); K.ball(0, 2.33, 0, 0.06); K.phase = 0;
  K.mat(0x60c0ff, 'plain', CFX.soft); K.ball(0, 1.45, 0.26, 0.09, 0.09, 0.03);
  K.pop();
  const s = K.world(0.0, 0.93, -0.25);
  K.pop();
  crystal(C.gems, C.R, s, V(0.2, 1, 0), 0.35, 0.08, 0x6a8cff);
}

/** Carved obelisk crowned with a crystal. */
export function obelisk(C, x, y, z, ry, h, col, s = 1) {
  const K = C.K; K.push(x, y, z, ry, 0, 0, s);
  const o = { a0: PI / 4, crease: 2 };
  K.mat(STONE_D, 'stone'); K.lathe(0, -1.5, 0, [[1.3, 0, 0.6], [1.3, 2.0], [1.05, 2.2], [1.05, 2.5], [0, 2.5]], 4, o);
  K.mat(K.vary(STONE, 0.06), 'stone'); K.lathe(0, 1.0, 0, [[0.85, 0, 0.75], [0.6, h * 0.8], [0.72, h * 0.84], [0.72, h * 0.9], [0.4, h], [0, h]], 4, o);
  K.phase = C.R(); K.mat(col, 'plain', CFX.soft);
  for (let f = 0; f < 4; f++) {
    K.push(0, 0, 0, f * PI / 2);
    const zf = (t) => (0.85 - 0.25 * (t / 0.8)) * 0.7071 + 0.015;
    K.beam([0, 1.0 + h * 0.1, zf(0.1)], [0, 1.0 + h * 0.7, zf(0.7)], 0.07, 0.03, { b: 0, up: [0, 0, 1] });
    for (const t of [0.25, 0.5]) K.rbox(0, 1 + h * t, zf(t) + 0.01, 0.24, 0.24, 0.04, -0.04, 0, PI / 4, { b: 0 });
    K.pop();
  }
  K.phase = 0;
  K.mat(0xc8c0e8, 'plain', FX.gloss); K.lathe(0, 1.0 + h * 0.84, 0, [[0.75, 0], [0.75, h * 0.06]], 4, o);
  const top = K.world(0, 1.0 + h + 0.9, 0); K.pop();
  crystal(C.gems, C.R, top, V(0, 1, 0), 1.5 * s, 0.34 * s, col, 1.05 + C.R() * 0.9, { both: true });
  C.halo(top.x, top.y, top.z, 1.8 * s, col, 0.25);
  C.lightAt(top.x, top.y - 0.5, top.z, col, 1.0, 7);
  return top;
}

/** Low carved kerb around a round platform, open toward `gap` (angle). */
export function kerb(C, x, z, r, gap, col) {
  const K = C.K, n = 40;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2, d = Math.abs(Math.atan2(Math.sin(a - gap), Math.cos(a - gap)));
    if (d < 0.36) continue;
    const len = (2 * PI * r) / n;
    K.push(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, -a + PI / 2);
    K.mat(K.vary(i % 2 ? STONE : mix(STONE, STONE_D, 0.5), 0.05), 'stone');
    K.box(0, -0.5, 0, len - 0.06, 1.5, 0.9, { b: 0.08, ao: 0.4, skip: 'y' });
    if (i % 2 === 0) { K.phase = i / n; K.mat(col, 'plain', CFX.soft); K.box(0, 0.26, 0, len * 0.5, 0.03, 0.12, { b: 0 }); K.phase = 0; }
    K.pop();
  }
}

/** Paved causeway with glowing edges. */
export function slabs(C, pts, w, col) {
  for (let i = 0; i < pts.length; i++) {
    const [x, z, ry] = pts[i];
    C.K.push(x, 0, z, ry);
    for (let j = -1; j <= 1; j++) { C.K.mat(C.K.vary(mix(STONE, STONE_D, j ? 0.8 : 0.5), 0.08), 'stone'); C.K.box(j * w / 3, 0.0, 0, w / 3 - 0.08, 0.07, 1.52, { b: 0.03, skip: 'y' }); }
    C.K.phase = i * 0.12; C.K.mat(col, 'plain', CFX.soft); C.K.k = 0.8;
    for (const s of [-1, 1]) C.K.box(s * (w / 2 + 0.15), 0.03, 0, 0.1, 0.03, 1.5, { b: 0 });
    if (i % 2 === 0) for (const s of [-1, 1]) C.K.rbox(s * 0.22, 0.045, 0, 0.6, 0.02, 0.1, 0, -s * 0.6, 0, { b: 0 });
    C.K.phase = 0;
    C.K.pop();
  }
}

/** Rock island for a crystal to stand on in the water. */
export function islet(C, x, z, r) {
  boulder(C.forms, C.R, x, -0.7, z, r, 1.3, r * 0.92, C.rock, { vein: 1, caus: 0.6 });
  for (let i = 0; i < 3; i++) { const a = C.r(0, 6.28); crag(C.decor, C.R, x + Math.cos(a) * r * 0.85, -1.6, z + Math.sin(a) * r * 0.85, r * 0.3, C.r(1.6, 2.6), r * 0.3, C.rock, { caus: 0.6 }); }
  return 0.3;
}

