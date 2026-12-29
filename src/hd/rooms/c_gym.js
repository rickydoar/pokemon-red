import * as THREE from 'three';
import { createIndoorLight } from '../light.js';
import { createNature } from '../nature.js';
import { rng, smooth } from '../../core.js';
import { Kit, C, S, set, gold, glow, gloss, lamp, aquaMat, kitMesh, seg } from '../arenas/water/mat.js';
import { createPool, bakeField } from '../arenas/water/pool.js';
import { WaterFX, glassBuf, glassMesh, rose } from '../arenas/water/fx.js';
import { sdBox, sdSeg, smin, contours, rim, deckMesh } from '../arenas/water/deck.js';
import { column, shell, emblem, starGem, drum, palm, planter, lotus, lilyPad, ring, lampPost, Cloth, signMesh, archFrame, archPts } from '../arenas/water/props.js';

// Cerulean Gym: a sunlit bathhouse hall with a winding marble causeway over a turquoise pool.
const Y = 0.32, WY = 0;
const HX = 11.5, Z0 = -16.5, Z1 = 19, WH = 9;
const DEEP = 0x1c4a96, POOLC = 0x3fb8e4;

// Round landings joined by bridges, following the original route past the trainer to Misty.
const ISLES = [[0, 10.4, 3.6], [-2.6, 1.9, 2.7], [1.2, -4.4, 2.6], [0, -10, 4.1]];
const LINKS = [[-1.6, 8.2, -3.1, 5.4, 1.45], [-3.1, 5.4, -2.8, 3, 1.45], [-1.2, 1.6, 1.6, 0.6, 1.4], [1.6, 0.6, 1.7, -3, 1.4], [0.8, -5.5, 0.2, -7, 1.6]];
function deck(x, z) {
  let d = sdBox(x, z, 0, 15.5, 3.0, 5, 0.5);
  for (const [cx, cz, r] of ISLES) d = smin(d, Math.hypot(x - cx, z - cz) - r, 0.9);
  for (const l of LINKS) d = smin(d, sdSeg(x, z, ...l), 0.9);
  return d;
}

export function build(A) {
  const Sc = A.scene, R = rng(31), rnd = (a, b) => a + (b - a) * R();
  const sunDir = new THREE.Vector3(-0.55, 0.75, 0.38).normalize();
  A.light = createIndoorLight(Sc, {
    sunDir, sunColor: 0xffecd2, sunPower: 2.4, ambSky: [0.44, 0.52, 0.72], ambGround: [0.26, 0.42, 0.56],
    zenith: 0x2a7ae0, horizon: 0xc4e8fa, fog: 0xb0dcf4, fogDensity: 0.003, background: 0x8cc0e4, far: 50, wind: 0.4, grade: 0.95, bloom: 1.15,
  });
  const K = new Kit(21), fx = new WaterFX(4), cloth = new Cloth(), G = glassBuf();
  const plants = [], add = (kind, x, y, z, s, variant = 0, tint) => plants.push({ kind, x, y, z, s, r: R() * 6.28, variant, tint });
  const solids = [];

  // ---------- causeway ----------
  const loops = contours((x, z) => Math.max(deck(x, z), z - 20), -7, -15.5, 7, 21, 0.15);
  for (const l of loops) {
    set(K, C.blue, S.tile); rim(K, deck, l, [[0.1, -0.6, 0.7], [0.1, 0.16]]);
    lamp(K, 0x30b8f0); rim(K, deck, l, [[0.11, 0.05], [0.11, 0.1]]);
    set(K, C.pearl); rim(K, deck, l, [[0.1, 0.16, 0.8], [0.18, 0.2, 0.9], [0.18, Y - 0.05], [0.13, Y], [-0.05, Y]]);
  }

  // ---------- hall walls ----------
  const wall = (cx, cz, ry, len, bays, clear = 0) => {
    const c = Math.cos(ry), s = Math.sin(ry), W = (x, y, z) => [cx + c * x + s * z, y, cz - s * x + c * z];
    K.push(cx, 0, cz, ry);
    const bw = len / bays;
    set(K, 0x2a62b0, S.tile); K.box(0, 0.5, 0.1, len, 2.4, 0.3, { b: 0 });
    set(K, C.aqua); K.box(0, 0.35, 0.26, len, 0.3, 0.04, { b: 0 });
    set(K, C.pearl); K.box(0, 1.8, 0.2, len, 0.25, 0.5, { b: 0.06 });
    gold(K); K.box(0, 1.6, 0.27, len, 0.08, 0.06, { b: 0 });
    set(K, 0xc4d8e6, S.stone); K.box(0, (WH + 1.8) / 2, -0.3, len, WH - 1.8, 0.4, { b: 0 });
    set(K, C.pearl); K.box(0, WH, 0.2, len + 1, 0.7, 1.2, { b: 0.1 });
    set(K, DEEP); K.box(0, WH, 0.81, len + 1, 0.25, 0.04, { b: 0 });
    for (let i = 0; i <= bays; i++) {
      const x = -len / 2 + i * bw;
      if (Math.abs(x) < clear) continue;
      set(K, C.ivory); K.box(x, 0.7, 0.5, 1.1, 2.6, 1.1, { b: 0.06, ao: 0.3 });
      column(K, x, 2.0, 0.5, 0.36, WH - 2.3);
      if (i > 0 && i < bays) cloth.banner(...W(x, WH - 1.2, 1.0), ry, 1.1, 3.4, i % 2 ? C.blue : C.coral);
    }
    for (let i = 0; i < bays; i++) {
      const x = -len / 2 + (i + 0.5) * bw;
      if (Math.abs(x) < clear) continue;
      const w = bw - 2.0, h = 5.6, y0 = 2.4, pts = archPts(w, h, w / 2, 14), g = [1.1, 0.9, 1, 0.035];
      const ctr = G.v({ position: W(x, y0 + h * 0.4, -0.05), aUv: [x, h * 0.4], aG: g });
      const ids = pts.map(([px, py]) => G.v({ position: W(x + px, y0 + py, -0.05), aUv: [x + px, py], aG: g }));
      ids.forEach((id, k) => G.i.push(ctr, id, ids[(k + 1) % ids.length]));
      K.push(x, y0, 0);
      set(K, C.pearl); archFrame(K, w, h, 0.16, 0.02); K.box(0, -0.05, 0.15, w + 0.7, 0.22, 0.6, { b: 0.05 });
      K.push(0, h + 0.2, 0.2); starGem(K, 0.36); K.pop();
      K.pop();
      if (i % 2 === 0) {
        K.push(x, 1.0, 0.28); gold(K); K.torus(0, 0, 0, 0.24, 0.07, 14, 5); set(K, 0x10285a); K.ball(0, 0, 0, 0.2, 0.2, 0.06, 8, 4); K.pop();
        fx.jet(W(x, 1.0, 0.3), W(x, WY, 1.8), 0.4, 0.09, { drops: 8, churn: 1.1 });
      } else { K.push(x, 1.0, 0.38); ring(K, 0.36, 0.11); K.pop(); }
    }
    K.pop();
  };
  wall(0, Z0, 0, HX * 2, 5, 20);
  wall(-HX, (Z0 + Z1) / 2, Math.PI / 2, Z1 - Z0, 7);
  wall(HX, (Z0 + Z1) / 2, -Math.PI / 2, Z1 - Z0, 7);
  for (const sd of [-1, 1]) {
    const x = sd * 7.9, w = 4.6, h = 3.6, y0 = 5.0, pts = archPts(w, h, 2.0, 14), g = [1.3, 1.1, 1, 0.035];
    const ctr = G.v({ position: [x, y0 + 1, Z0 - 0.05], aUv: [x, 1], aG: g });
    const ids = pts.map(([px, py]) => G.v({ position: [x + px, y0 + py, Z0 - 0.05], aUv: [x + px, py], aG: g }));
    ids.forEach((id, k) => G.i.push(ctr, id, ids[(k + 1) % ids.length]));
    K.push(x, y0, Z0); set(K, C.pearl); archFrame(K, w, h, 0.16, 0.02); K.pop();
    cloth.banner(sd * 5.75, WH - 0.8, Z0 + 0.7, 0, 0.8, 3.6, C.coral);
  }
  // low south parapet keeps the camera's view open
  set(K, C.ivory, S.stone); K.box(0, 0.2, Z1 + 0.5, HX * 2 + 1, 1.6, 1, { b: 0.08 });
  set(K, C.pearl); K.box(0, 1.05, Z1 + 0.5, HX * 2 + 1.2, 0.2, 1.2, { b: 0.05 });
  for (const x of [-8, -5, 5, 8]) planter(K, x, 1.15, Z1 + 0.5, 0.5);
  // entrance runner
  set(K, 0x2c5aa8); K.box(0, Y + 0.012, 15.8, 2.4, 0.024, 6.6, { b: 0.01 });
  set(K, 0xe8b860); for (const s of [-1, 1]) K.box(s * 1.0, Y + 0.02, 15.8, 0.08, 0.03, 6.6, { b: 0 });
  K.box(0, Y + 0.02, 12.68, 2.08, 0.03, 0.08, { b: 0 });
  for (let i = 0; i < 5; i++) { set(K, 0x5aa8d8); K.rbox(0, Y + 0.02, 13.3 + i * 1.2, 0.3, 0.03, 0.3, 0, Math.PI / 4, 0, { b: 0 }); }

  // ---------- Misty's backdrop ----------
  const bz = Z0;
  K.push(0, 0, bz);
  set(K, C.ivory, S.stone); K.extrude(archPts(10.4, 10, 5.2, 24), -0.2, 0.3, { b: 0.1, back: false });
  set(K, DEEP, S.scale); K.extrude(archPts(9.2, 9.4, 4.6, 24), 0.3, 0.4, { b: 0.04, back: false });
  gold(K); archFrame(K, 9.2, 9.4, 0.14, 0.45); archFrame(K, 10.4, 10, 0.18, 0.35);
  K.torus(0, 5.4, 0.55, 3.3, 0.16, 48, 6);
  K.pop();
  rose(G, (x, y) => [x, 5.4 + y, bz + 0.48], 3.2, 1.3);
  // plinth carrying the sign, a great shell and the emblem
  set(K, C.ivory, S.stone); K.box(0, 0.5, bz + 1.2, 5.6, 2.2, 1.8, { b: 0.08, ao: 0.3 });
  set(K, C.pearl); K.box(0, 1.68, bz + 1.2, 5.9, 0.22, 2.0, { b: 0.06 });
  gold(K); K.box(0, 0.95, bz + 2.12, 4.7, 1.08, 0.06, { b: 0.02 });
  const sm = signMesh(4.4, 0.825); sm.position.set(0, 0.95, bz + 2.17); Sc.add(sm);
  K.push(0, 1.7, bz + 1.5, 0, -0.12); shell(K, 3.5, { ribs: 11, span: 3.3, depth: 0.5, c1: 0xffe2d0, c2: 0xee7f86 }); K.pop();
  set(K, C.pearl); K.lathe(0, 1.78, bz + 1.75, [[0.8, 0, 0.8], [0.6, 0.25], [0.45, 0.35], [0.75, 0.65], [0, 0.65]], 18);
  K.push(0, 3.55, bz + 1.9); emblem(K, 2.0); K.pop();
  fx.halo(0, 3.5, bz + 2.6, 2.6, 2, 0.45);
  for (const sd of [-1, 1]) {
    // tiered curved cascade
    const x = sd * 7.9, z = bz - 0.6;
    const tier = (r, y0, y1, o) => {
      set(K, C.ivory, S.stone); drum(K, x, y0 - 0.6, z, r, y1 - y0 + 0.6, { seg: 32, inner: r - 0.3 });
      set(K, DEEP, S.tile); K.lathe(x, y0 - 0.3, z, [[r + 0.03, 0, 0.7], [r + 0.03, y1 - y0 + 0.1]], 16, { a0: Math.PI / 2 - 0.85, arc: 1.7 });
      set(K, C.pearl); K.lathe(x, y1 - 0.2, z, [[r, 0, 0.8], [r + 0.14, 0.06], [r + 0.14, 0.2], [r + 0.05, 0.26], [r - 0.3, 0.26], [r - 0.32, 0.1, 0.7]], 32);
      gold(K); K.lathe(x, y1 - 0.32, z, [[r + 0.05, 0], [r + 0.05, 0.1]], 32);
      gloss(K, POOLC); K.lathe(x, y1 + 0.02, z, [[r - 0.3, 0], [0, 0]], 20);
      fx.arcFall(x, y1 + 0.08, z, r + 0.12, Math.PI / 2, 1.6, y0, o);
    };
    tier(3.3, WY, 1.6, { reach: 0.5, scale: 0.5, mist: 6, drops: 18, churn: 3.5 });
    tier(2.1, 1.6, 4.6, { reach: 0.6, scale: 0.5, mist: 4, drops: 14, churn: 0 });
    solids.push([x, z, 3.3]);
    K.push(x, 5.6, bz + 0.9); starGem(K, 0.95); K.pop();
    set(K, C.pearl); K.cyl(x, 4.6, bz + 0.8, 0.5, 0.3, 0.5, 12);
  }

  // ---------- fountains and islets ----------
  const fountain = (x, z, k = 1) => {
    solids.push([x, z, 1.3 * k]);
    K.push(x, 0, z, 0, 0, 0, k);
    set(K, C.ivory); K.lathe(0, -0.5, 0, [[1.3, 0, 0.7], [1.3, 0.85], [1.38, 0.92], [1.33, 1.02], [1.15, 1.02], [1.1, 0.85, 0.7]], seg(24, 16));
    set(K, C.blue, S.mosaic); K.lathe(0, -0.1, 0, [[1.315, 0], [1.315, 0.4]], seg(24, 16));
    gloss(K, POOLC); K.lathe(0, 0.42, 0, [[1.12, 0], [0, 0]], 16); K.lathe(0, 1.62, 0, [[0.8, 0], [0, 0]], 14);
    set(K, C.pearl); K.lathe(0, 0.4, 0, [[0.4, 0, 0.8], [0.22, 0.3], [0.2, 0.8], [0.5, 1.0, 0.85], [0.85, 1.2], [0.88, 1.28], [0.78, 1.28]], 18);
    gold(K); K.lathe(0, 1.52, 0, [[0.8, 0], [0.9, 0.08], [0.9, 0.13]], 18);
    K.lathe(0, 1.6, 0, [[0.15, 0], [0.08, 0.3], [0.14, 0.4]], 8);
    K.pop();
    fx.curtain(x, 1.68 * k, z, 0.88 * k, 0.42 * k, { reach: 0.15 * k, churn: 0, scale: 0.35, seg: 24 });
    fx.plume(x, 1.95 * k, z, 1.2 * k, 0.1 * k, { ph: x, amt: 0.5, churn: 0, drops: 18, mist: 0 });
    for (let j = 0; j < 6; j++) { const t = j * 1.047 + 0.3, c = Math.cos(t), s = Math.sin(t); fx.jet([x + c * 2.3 * k, WY, z + s * 2.3 * k], [x + c * 0.8 * k, 0.42 * k, z + s * 0.8 * k], 1.1 * k, 0.06, { ph: j, amt: 0.6, drops: 2, churn: 0.5, rows: 10 }); }
  };
  const islet = (x, z, r, tree) => {
    solids.push([x, z, r]);
    set(K, C.ivory); K.lathe(x, -0.5, z, [[r, 0, 0.7], [r, 0.95], [r + 0.08, 1.0], [r + 0.04, 1.12], [r - 0.2, 1.12], [r - 0.25, 1.0, 0.7]], seg(24, 16));
    set(K, C.blue, S.mosaic); K.lathe(x, -0.1, z, [[r + 0.015, 0], [r + 0.015, 0.45]], seg(24, 16));
    set(K, 0x5aa048); K.lathe(x, 0.5, z, [[r - 0.2, 0], [r * 0.5, 0.2], [0, 0.25]], 14);
    if (tree === 'palm') palm(K, x, 0.7, z, 4.0, 0.15); else add('blossom', x, 0.7, z, 0.62, 0);
    for (let j = 0; j < 4; j++) { const t = j * 1.57 + x; add(j % 2 ? 'bush' : 'flowers', x + Math.cos(t) * r * 0.55, 0.6, z + Math.sin(t) * r * 0.55, j % 2 ? 0.6 : 1.1, 0, j % 2 ? undefined : 2); }
    if (tree !== 'palm') for (let j = 0; j < fx.n(12); j++) fx.petal(x + rnd(-2, 2), rnd(3.5, 4.5), z + rnd(-2, 2), 0.06, 4);
  };
  islet(-8.4, -9.6, 1.6, 'tree'); islet(8.4, -9.6, 1.6, 'tree');
  fountain(7.8, -3.4, 1.05); fountain(-8, -3.8, 1.0);
  islet(8.3, 4.2, 1.5, 'palm'); islet(-8.5, 4.0, 1.4, 'palm');
  fountain(-7.6, 14.5, 0.9); fountain(7.6, 14.5, 0.9);
  fountain(3.0, 4.8, 0.75);
  for (let j = 0; j < 3; j++) fx.plume(-4.2 + j * 1.1, WY, -2.6 - j * 0.5, 1.2 + (j === 1 ? 0.6 : 0), 0.13, { ph: j * 0.8, amt: 1, drops: 12, mist: 1, churn: 0.8 });
  for (const sd of [-1, 1]) for (let j = 0; j < 3; j++) { const a = (sd > 0 ? -0.35 : Math.PI + 0.35) + sd * j * 0.3; fx.plume(Math.cos(a) * 5.2, WY, -10 + Math.sin(a) * 5.2, 1.6 - j * 0.3, 0.13, { ph: j, amt: 0.9, drops: 10, mist: 0, churn: 0.7 }); }

  // lamps and planters on little piers just off the causeway
  const pier = (cx, cz, r, a, kind) => {
    const x = cx + Math.cos(a) * (r + 0.75), z = cz + Math.sin(a) * (r + 0.75);
    solids.push([x, z, 0.5]);
    set(K, C.ivory); K.cyl(x, -0.5, z, 0.5, 0.5, 0.5 + Y + 0.1, 16, { b: 0.05, k0: 0.7 });
    if (kind) planter(K, x, Y + 0.1, z, 0.42);
    else { const p = lampPost(K, x, Y + 0.1, z, 1.5, 1); fx.halo(...p, 0.9, 1, 0.6); }
  };
  pier(...ISLES[0], -0.35, 0); pier(...ISLES[0], 3.25, 0); pier(...ISLES[0], 0.4, 1); pier(...ISLES[0], 2.75, 1);
  pier(...ISLES[1], 3.3, 0); pier(...ISLES[1], 0.75, 0);
  pier(...ISLES[2], -0.1, 0); pier(...ISLES[2], 3.3, 0);
  pier(...ISLES[3], -0.75, 1); pier(...ISLES[3], Math.PI + 0.75, 1);

  let placed = 0;
  for (let i = 0; i < 500 && placed < 36; i++) {
    const x = rnd(-10.5, 10.5), z = rnd(-13, 13.5), d = deck(x, z);
    if (d < 0.9 || d > 4.5 || fx.churnAt(x, z) > 0.02 || solids.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.6)) continue;
    if (Math.sin(x * 0.9 + z * 0.7) < 0.2) continue;
    lilyPad(K, x, WY + 0.03, z, rnd(0.25, 0.45)); if (placed % 3 === 0) lotus(K, x, WY + 0.06, z, 0.32); placed++;
  }

  for (let i = 0; i < 4; i++) { const x = -2 + (i % 2) * 5, z = -10 + i * 6; fx.shaft([x + sunDir.x * 16, sunDir.y * 16, z + sunDir.z * 16], [x, 0, z], 1.6, 2.8, 1); }
  for (let i = 0; i < fx.n(80); i++) { const x = rnd(-11, 11), z = rnd(-14, 13); if (deck(x, z) > 0.5) fx.star(x, 0.12, z, rnd(0.15, 0.3)); }
  for (let i = 0; i < fx.n(60); i++) fx.mote(rnd(-10, 10), rnd(0.3, 3), rnd(-13, 12), rnd(0.04, 0.08), 3);
  for (let i = 0; i < fx.n(20); i++) fx.mote((i % 2 ? 1 : -1) * rnd(6, 10), 0, rnd(-12, 10), rnd(0.08, 0.16), 5, 5);

  // ---------- pool ----------
  const field = bakeField(-12, -17, 24, 37, 256, (x, z, o) => {
    const dd = deck(x, z);
    let d = Math.min(dd - 0.1, HX - 0.25 - Math.abs(x), z - Z0 - 0.25, Z1 - z);
    for (const [a, b, r] of solids) d = Math.min(d, Math.hypot(x - a, z - b) - r);
    o[0] = d; o[1] = 0.5 + 1.9 * smooth(0, 3.2, d); o[2] = d > -0.5 ? fx.churnAt(x, z) : 0;
    o[3] = 0.35 * (1 - smooth(0, 0.9, Math.abs(dd - 0.6)));
  });
  const fish = [[7.5, 9, 1.5, 0.5], [7.6, 8.8, 1.0, 0.6], [-7.8, 9, 1.5, -0.5], [-7.5, 9.2, 1.0, -0.65], [5.4, 7.6, 1.0, 0.45], [-5.8, 7.2, 0.8, -0.5], [5.2, -0.2, 0.8, 0.7], [-4, -6.5, 0.8, 0.7], [6.2, -6.6, 0.9, -0.6], [-7.6, 0.6, 0.8, 0.6]];
  const pool = createPool({
    key: 'gym', y: WY, field, fish, scale: 0.7, reflMax: 0.5, reflMin: 0.05, sparkle: 0.06, absorb: 0.95, caustic: 1, wave: 0.12, ripScale: 0.6,
    geo: new THREE.PlaneGeometry(HX * 2, Z1 - Z0).rotateX(-Math.PI / 2).translate(0, 0, (Z0 + Z1) / 2),
    bed: `vec3 bedCol(vec2 p, float d, float px){
      vec3 c=vec3(.55,.82,.9);
      float wv=abs(fract(p.y/5.+sin(p.x*.7)*.12)-.5)*5.;
      c=mix(c,vec3(.1,.35,.75),(1.-smoothstep(.35,.4+px,wv))*.7);
      c=mix(c,vec3(.3,.65,.85),(1.-smoothstep(.08,.1+px,abs(wv-.7)))*.7);
      return c*(1.-.2*tileLine(p,.4,px))*(.95+.1*hdHash(mod(floor(p/.4),97.))); }`,
  });
  Sc.add(pool.object);
  const light = `{ vec2 lp=vHdW.xz; float g=min(abs(fract(lp.x/5.+lp.y*.08)-.5)*5., abs(fract(lp.y/5.)-.5)*5.); outgoingLight-=reflectedLight.directDiffuse*(1.-smoothstep(.1,.7,g))*.3; }`;
  for (const l of loops) Sc.add(deckMesh(l, Y, field, [[0, -10, 2.5, 1], [0, 10.4, 1.5, 0], [-2.6, 1.9, 1.2, 0], [1.2, -4.4, 1.15, 0]], light));

  Sc.add(kitMesh(K, aquaMat('gym', { caus: [WY, 4, 0.8, 3], amb: 1.05 }), { name: 'aqua-gym' }));
  Sc.add(glassMesh(G, { gain: 1.05, outside: 1 }));
  Sc.add(cloth.build(0.15));
  const nature = createNature(plants); Sc.add(nature.object);
  Sc.add(fx.build({ shaft: 0.16, mist: 0.28 }));

  // ---------- gameplay ----------
  A.ground = () => Y;
  A.inside = (x, z) => z < 12.75 && deck(x, z) < -0.35;
  A.cam = { pitch: 0.54, dist: 11.5, minPitch: 0.4, maxYaw: 0.45, maxDist: 15 };
  // src/nav.js sizes its grid from A.hd (half depth), which buildRoom() overwrites with `true`.
  // Keep the numeric half depth, which is still truthy, so pathfinding covers the whole causeway.
  const half = typeof A.hd === 'number' ? A.hd : 13;
  Object.defineProperty(A, 'hd', { configurable: true, enumerable: true, get: () => half, set: () => {} });
  A.water = pool;
  let idle = 2;
  A.updaters.push((dt, t, cam) => {
    pool.update(dt, t); nature.update(dt, t, cam);
    if ((idle -= dt > 0 ? dt : 0) < 0) { idle = rnd(1.5, 3.5); const x = rnd(-10, 10), z = rnd(-12, 12); if (deck(x, z) > 1) pool.ripple(x, z, 0.5); }
  });
  return true;
}
