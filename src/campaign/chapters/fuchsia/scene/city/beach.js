import * as THREE from 'three';
import { Kit } from '../../../../../hd/town/kit.js';
import { mesh, clothMat } from '../../../../../hd/town/mat.js';
import { rowboat, sailboat, trawler, buoy } from '../../../../../hd/world/regions/cape/boats.js';
import { gulls, wake, Foam } from '../../../../../hd/world/regions/cape/fx.js';
import { beachSet, lifeRing, gull, gullPost, bucket } from '../../../../../hd/world/trails/cerulean/props.js';
import { driftwood, sandcastle, starfish, fishRack } from '../../../../../hd/world/trails/pallet/props.js';
import { kiteShape, ropeCoil, lobsterPot } from '../../../../../hd/world/trails/cape/props.js';
import { flagPole, sign } from '../../../../../hd/world/civic/common.js';
import { crate, barrel } from '../../../../../hd/town/props.js';
import { coast } from './ground.js';
import { P, FX, CFX, HP, Q, qn, NB, curve, sag, thatch, palm, grassTuft, broadleaf, lash } from './kit.js';
import { torch, bench } from './props.js';

// Fuchsia Beach: palms, parasols, the lifeguard tower, boats and the launch for Route 19.

const at = (K, x, y, z, ry, fn, s = 1) => { K.push(x, y, z, ry, 0, 0, s); fn(); K.pop(); };
const BRIGHT = [0xf05a8a, 0x2fa8b8, 0xf6b83a, 0xf07a4a, 0x8a6ad8];
const WHITE = 0xfbf6ec, CORAL = 0xf0605a, TEAL = 0x2f9aa8;

function lifeguard(C) {
  const { K } = C, y = 2.8, w = 1.4;
  K.mat(WHITE, 'wood');
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.beam([a * (w + 0.5), -0.6, b * (w + 0.5)], [a * w, y, b * w], 0.2, 0.2);
  for (const s of [-1, 1]) { K.beam([s * (w + 0.4), 0.2, -w - 0.4], [s * (w + 0.05), y - 0.3, w], 0.1, 0.12, NB); K.beam([s * (w + 0.4), 0.2, w + 0.4], [s * (w + 0.05), y - 0.3, -w], 0.1, 0.12, NB); K.beam([-w - 0.4, 0.2, s * (w + 0.4)], [w, y - 0.3, s * (w + 0.05)], 0.1, 0.12, NB); }
  K.mat(P.deck, 'planks'); K.box(0, y, 0.3, 3.8, 0.18, 4.2, { b: 0.03 });
  // hut
  K.mat(0x8ad0d8, 'boards'); K.box(0, y + 1.2, -0.5, 2.8, 2.3, 2.2, { b: 0.03 });
  K.mat(0x2a4a6a, 'plain', FX.gloss); K.box(0, y + 1.55, 0.61, 2.2, 0.9, 0.04, NB); K.box(0, y + 1.55, -0.5, 2.84, 0.8, 1.5, NB); K.box(0, y + 1.55, -1.61, 2.0, 0.8, 0.04, NB);
  K.mat(WHITE, 'wood'); for (const a of [-1, 1]) for (const b of [-1.6, 0.6]) K.box(a * 1.4, y + 1.2, b, 0.16, 2.3, 0.16, NB);
  K.box(0, y + 1.05, 0.75, 2.4, 0.08, 0.35, NB);
  // striped roof
  K.mat(CORAL, 'wood');
  for (let f = 0; f < 4; f++) { K.push(0, y + 2.35, -0.3, f * HP); K.cells(6, 1, (u, v) => [(u * 2 - 1) * 2.1 * (1 - v * 0.98), v * 1.2, 2.1 * (1 - v * 0.98)], (i) => (i % 2 ? WHITE : CORAL), { two: true }); K.pop(); }
  // deck rail
  K.mat(WHITE, 'wood');
  for (const s of [-1, 1]) { K.box(s * 1.85, y + 1.0, 1.5, 0.08, 0.08, 1.8, NB); for (const z of [0.7, 1.5, 2.35]) K.box(s * 1.85, y + 0.5, z, 0.08, 1.0, 0.08, NB); }
  K.box(0, y + 1.0, 2.35, 3.8, 0.08, 0.08, NB); K.box(0, y + 0.55, 2.35, 3.8, 0.06, 0.06, NB);
  lifeRing(K, 0, y + 0.6, 2.45, 0.36);
  K.push(0, 0, 2.42); sign(C, 'LIFEGUARD', 0, y - 0.3, 0, 2.6, 0.5, { bg: '#f0605a', fg: '#ffffff', frame: WHITE, f: 0.06, size: 0.8 }); K.pop();
  // ladder down the back
  K.mat(WHITE, 'wood');
  for (const s of [-0.45, 0.45]) K.beam([s, -0.3, -4.2], [s, y, -1.8], 0.1, 0.14);
  for (let i = 1; i < 9; i++) { const t = i / 9; K.box(0, -0.3 + (y + 0.3) * t, -4.2 + 2.4 * t, 0.9, 0.06, 0.2, NB); }
  flagPole(C, 0, y + 3.4, -0.3, 2.0, 1.4, 0.8, [CORAL, 0xf6c83a]);
  // rescue board and can
  K.push(-2.3, 0, 0.8, 0.3, 0, -0.2); surfboard(K, 0xf6c83a, CORAL); K.pop();
  K.mat(CORAL, 'plain', FX.gloss); K.ball(2.2, 0.9, 1.9, 0.16, 0.45, 0.16, 8, 6);
}

function surfboard(K, a, b) {
  const f = (e) => (u, v) => { const w = 0.3 * Math.sin(Math.PI * Math.min(0.99, Math.max(0.01, v))) ** 0.6 + 0.02; return [(u - 0.5) * 2 * w, v * 2.3, e * Math.sin(u * Math.PI) * 0.05 + v * v * 0.08]; };
  K.mat(a, 'plain', FX.gloss);
  K.cells(4, 6, f(1), (i, j) => (j === 3 || j === 4 ? b : a));
  K.grid(2, 6, f(-1), { flip: true });
}

function towel(K, C, col) {
  K.mat(col, 'cloth');
  K.cells(1, 8, (u, v) => { const x = (u - 0.5) * 1.0, z = (0.5 - v) * 2; return [x, C.gy(x, z) + 0.05, z]; }, (i, j) => (j % 2 ? WHITE : col));
}

/** Thatched juice shack. */
function shack(C) {
  const { K } = C;
  K.mat(P.deck, 'planks'); K.box(0, 0, 0, 4.4, 0.5, 3.4, { b: 0.03 });
  K.mat(P.bambooDry, 'plain', CFX.enamel);
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.cyl(a * 1.9, 0, b * 1.4, 0.1, 0.09, 3.0, 6);
  for (let i = 0; i < 24; i++) { K.col(K.vary(0xc0a860, 0.1)); K.cyl(-1.8 + i * 0.157, 0.2, 1.3, 0.08, 0.08, 1.0, 5, { top: false }); }
  for (let i = 0; i < 24; i++) { K.col(K.vary(0xb09858, 0.1)); K.cyl(-1.8 + i * 0.157, 0.2, -1.4, 0.08, 0.08, 2.6, 5, { top: false }); }
  K.mat(P.wood, 'wood'); K.box(0, 1.25, 1.3, 4.2, 0.1, 0.7, { b: 0.03 }); K.box(0, 1.9, -1.2, 3.4, 0.06, 0.4, NB);
  for (let i = 0; i < 8; i++) { K.mat(BRIGHT[i % 5], 'plain', FX.gloss); K.lathe(-1.4 + i * 0.4, 1.93, -1.2, [[0.07, 0], [0.07, 0.2], [0.03, 0.28], [0.03, 0.36], [0, 0.36]], 6); }
  for (let i = 0; i < 4; i++) { const x = -1.2 + i * 0.8; K.mat(0x7a5a34, 'thatch'); K.ball(x, 1.42, 1.35, 0.13, 0.13, 0.13, 8, 6); K.mat(BRIGHT[i]); K.cyl(x + 0.04, 1.6, 1.35, 0.12, 0, 0.07, 6); }
  for (let i = 0; i < 3; i++) { K.mat(P.bambooDry); K.cyl(-1.2 + i * 1.2, -0.2, 2.3, 0.06, 0.06, 0.95, 5); K.mat(BRIGHT[i], 'cloth'); K.cyl(-1.2 + i * 1.2, 0.75, 2.3, 0.24, 0.24, 0.1, 10, { bottom: true }); }
  thatch(K, 0, 2.8, 0, 2.9, 2.4, 1.8, { layers: 3 });
  K.push(0, 0, 2.45); sign(C, 'COCO SHACK', 0, 2.45, 0, 2.8, 0.55, { bg: '#2f9aa8', fg: '#fff6e0', frame: 0x8a5a3c, tex: 'wood', f: 0.06, size: 0.78 }); K.pop();
  for (let i = 0; i < 3; i++) { K.push(2.6 + i * 0.1, -0.1, -0.8 + i * 0.75, HP, -0.2); surfboard(K, BRIGHT[i], BRIGHT[i + 2]); K.pop(); }
}

/** Small jetty running along +Z. */
function jetty(K, C, len, wy) {
  const hw = 1.1, n = Math.round(len / 0.4);
  for (let i = 0; i < n; i++) { K.mat(K.vary(K.pick([0xc4925e, 0xb07c4c, 0xc8a070]), 0.08), 'wood'); K.box(K.rnd(-0.03, 0.03), -0.06, ((i + 0.5) * len) / n, hw * 2 + K.rnd(0, 0.1), 0.12, len / n - 0.03, { b: 0.015, skip: 'y' }); }
  K.mat(P.woodDark, 'wood'); for (const a of [-0.9, 0.9]) K.box(a, -0.24, len / 2, 0.16, 0.24, len, NB);
  const bays = Math.round(len / 3);
  for (let i = 0; i <= bays; i++) for (const s of [-1, 1]) {
    const x = s * (hw + 0.1), z = (i / bays) * len, top = i === bays ? 2.2 : 0.8;
    K.mat(K.vary(0x8a6040, 0.08), 'wood'); K.lathe(x, 0, z, [[0.16, -4, 0.5], [0.15, wy, 0.65], [0.15, wy + 0.4], [0.14, top, 1.05], [0, top + 0.03, 1.2]], 8);
    lash(K, x, 0.6, z, 0.15, 2);
    if (i < bays) { K.mat(0xdcc08a, 'rope'); K.tube(sag([x, 0.7, z], [x, 0.7, z + len / bays], 0.25, 6), 0.03, 4); }
    if (i === bays) { K.mat(P.ink); K.tube(curve([[x, 2.0, z], [x - s * 0.25, 2.4, z], [x - s * 0.5, 2.3, z]], 4), 0.03, 4); K.mat(P.lamp, 'plain', FX.glow); K.ball(x - s * 0.5, 2.05, z, 0.14, 0.18, 0.14, 8, 6); }
  }
}

/** Tall channel marker buoy. */
function marker(K, col) {
  K.mat(col, 'plain', FX.gloss); K.lathe(0, -0.4, 0, [[0.5, 0], [0.9, 0.4], [0.9, 0.8], [0.7, 1.0]], 12);
  K.col(WHITE); K.lathe(0, 0.6, 0, [[0.7, 0], [0.5, 0.3], [0, 0.3]], 12);
  K.col(col); for (let i = 0; i < 4; i++) { const a = i * HP + 0.78; K.rod([Math.cos(a) * 0.5, 0.8, Math.sin(a) * 0.5], [Math.cos(a) * 0.15, 2.8, Math.sin(a) * 0.15], 0.05, 0.04, 4); }
  K.lathe(0, 1.7, 0, [[0.42, 0], [0.36, 0.4]], 10); K.lathe(0, 1.7, 0, [[0.36, 0.4], [0.42, 0]], 10);
  K.col(WHITE); K.lathe(0, 2.75, 0, [[0, 0], [0.25, 0], [0.25, 0.1], [0, 0.1]], 8);
  K.mat(col, 'plain', CFX.pulse); K.ball(0, 3.1, 0, 0.2, 0.24, 0.2, 8, 6);
}

export function buildBeach(X) {
  const { ctx, D, A, R } = X, WY = ctx.WATER_Y, put = X.put;
  const sea = D.portals.sea_e;

  // ---- launch for Route 19: a boardwalk on the sand, a jetty to one side and buoys marking the channel
  X.raw(0, 60, (K) => {
    for (let z = 44; z < sea.z + 1.5; z += 0.42) {
      const w = z > sea.z - 3 ? 3.8 : 2.4, y = Math.max(X.h(0, z), X.h(-1.2, z), X.h(1.2, z)) + 0.05;
      K.mat(K.vary(K.pick([0xc8a070, 0xb89068, 0xd0aa7a]), 0.06), 'wood'); K.box(K.rnd(-0.04, 0.04), y - 0.1, z, w, 0.2, 0.38, { b: 0, skip: 'y' });
    }
  }, true);
  for (let z = 44; z < 78; z += 3) X.take(0, z, 3.2);
  for (const z of [50, 57, 64]) for (const s of [-1, 1]) put(s * 2.1, z, 0, (K) => torch(K, 2.1), { r: 0.12 });

  const jx = -5.2, jz = 73.5, jy = -0.15, jl = 12;
  put(jx, jz, 0, (K, C) => {
    jetty(K, C, jl, WY - jy);
    at(K, -0.5, 0, jl - 1.2, 0, () => barrel(K, 0.8)); at(K, 0.5, 0, jl - 2.5, 0, () => ropeCoil(K)); at(K, -0.5, 0, jl - 4, 0.3, () => lobsterPot(K));
    gull(K, 1.2, 0.83, 6, 1.2, 1.3);
    flagPole(C, 1.2, 2.2, jl, 1.4, 1.3, 0.6, [TEAL, WHITE], { pennant: true, r: 0.04 });
  }, { y: jy });
  A.rect(jx, jz + jl / 2, 1.3, jl / 2);
  // ramp onto the jetty
  X.raw(jx, jz, (K) => { for (let i = 1; i <= 5; i++) { const z = jz - i * 0.42, g = X.h(jx, z), y = g + (jy - g) * (1 - i / 6); K.mat(K.vary(0xc4925e, 0.08), 'wood'); K.box(jx, y - 0.15, z + 0.2, 2.2, 0.3, 0.4, NB); } });
  X.take(jx, jz, 2.5);

  // signpost beside the launch
  put(3.6, sea.z - 1.5, Math.PI + 0.3, (K, C) => {
    K.mat(0x9a8470, 'wood'); for (const s of [-1, 1]) K.cyl(s * 1.0, -0.5, 0, 0.1, 0.09, 2.9, 6);
    sign(C, 'ROUTE 19', 0, 1.95, 0.08, 2.4, 0.65, { bg: '#2a6a90', fg: '#ffffff', edge: '#f6c83a', frame: 0x8a6a50, tex: 'wood', f: 0.07, size: 0.78 });
    K.push(0, 0, 0, Math.PI); sign(C, 'ROUTE 19', 0, 1.95, 0.08, 2.4, 0.65, { bg: '#2a6a90', fg: '#ffffff', edge: '#f6c83a', frame: 0x8a6a50, tex: 'wood', f: 0.07, size: 0.78 }); K.pop();
    lifeRing(K, 0, 1.05, 0.12, 0.36);
  }, { box: [1.1, 0.15], space: 1.5 });

  const foam = new Foam(WY);
  const bob = (x, z, ry, fn, o = {}) => {
    put(x, z, ry, (K, C) => C.spin(0, 0, 0, [0.6, 0, 0.8], o.speed ?? 1.3, (S) => { S.push(0, 0, 0, 0, 0, 0, o.s ?? 1); fn(S); S.pop(); }, o.amp ?? 0.07), { y: WY + (o.lift ?? 0.05) });
    if (o.foam) foam.ellipse(x, z, o.foam[0], o.foam[1], 1.0, ry, 0.7);
  };
  bob(5, 84, 0, (K) => marker(K, 0xe8402f), { foam: [0.9, 0.9] });
  bob(-7, 94, 0, (K) => marker(K, 0x3aa860), { foam: [0.9, 0.9] });
  bob(7, 96, 0, (K) => marker(K, 0xe8402f), { foam: [0.9, 0.9] });
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { if (s < 0 && i === 0) continue; bob(s * (14 + i * 7), 90 + (i % 2) * 3, i, (K) => buoy(K, i % 2 ? 0xf6b83a : 0xf05a8a), { amp: 0.12, speed: 1.6 + i * 0.1 }); }
  bob(jx - 2.6, jz + 8, 0.1, (K) => rowboat(K, 0xf05a8a), { foam: [0.8, 1.9], amp: 0.05 });
  bob(58, 100, 2.2, (K) => trawler(K, TEAL), { foam: [1.3, 3.2], amp: 0.04 });
  bob(-60, 104, -0.8, (K) => trawler(K, 0xe8704a), { foam: [1.3, 3.2], amp: 0.04 });
  X.obj(foam.build());

  // sailboats cruising beyond the surf
  [[0, 124, 34, 5, 2.2, 0.5, 0xf05a8a, 0x2c5c9a], [-20, 175, 60, 10, -2.6, 2.5, 0x2fa8b8, 0xc84a3a]].slice(0, Q < 0.6 ? 1 : 2).forEach(([cx, cz, rx, rz, sp, ph, a, b]) => {
    const k = new Kit(3); sailboat(k, k, a, b);
    const g = new THREE.Group(), hull = mesh(k, clothMat()); hull.rotation.order = 'YXZ'; hull.castShadow = false;
    const wk = wake(12, 1.3); wk.position.y = -0.04; g.add(hull, wk); g.scale.setScalar(1.3);
    const dir = Math.sign(sp), om = sp / ((rx + rz) / 2);
    X.anims.push((dt, t) => {
      const an = ph + t * om; g.position.set(cx + Math.cos(an) * rx, WY + 0.1, cz + Math.sin(an) * rz);
      g.rotation.y = Math.atan2(-Math.sin(an) * rx * dir, Math.cos(an) * rz * dir);
      hull.position.y = Math.sin(t * 0.9 + ph) * 0.08; hull.rotation.set(Math.sin(t * 0.7 + ph) * 0.02, 0, 0.06 * dir + Math.sin(t) * 0.03);
    });
    X.obj(g);
  });
  X.obj(gulls([[-20, 14, 78, 14, 5], [25, 16, 82, 16, 5], [0, 20, 60, 20, 3]]));

  // ---- lifeguard tower and shack
  put(12, 68.5, -0.25, (K, C) => lifeguard(C), { box: [1.9, 1.9], tall: 6, space: 4 });
  put(-12, 54, 0.25, (K, C) => shack(C), { box: [2.2, 1.7], tall: 4, space: 4 });
  put(14, 54.5, -0.3, (K) => {
    // surfboard rack
    K.mat(0x9a8470, 'wood'); for (const s of [-1, 1]) K.box(s * 1.8, 0.6, 0, 0.12, 1.6, 0.12, NB); K.box(0, 1.3, 0, 3.8, 0.1, 0.1, NB);
    for (let i = 0; i < 5; i++) { K.push(-1.4 + i * 0.7, -0.15, 0.45, 0, -0.25); surfboard(K, BRIGHT[i], i % 2 ? WHITE : BRIGHT[(i + 2) % 5]); K.pop(); }
  }, { box: [1.9, 0.5], space: 3 });

  // ---- parasols
  [[-24, 64], [-31, 68], [-8.5, 64], [27, 66], [34, 61], [40, 69], [-36, 59], [19, 58.5]].forEach(([x, z], i) => {
    const c = BRIGHT[i % 5], ry = X.rnd(-0.5, 0.5);
    put(x, z, ry, (K, C) => { beachSet(K, c); K.push(-1.6, 0, -0.6, 0.2); towel(K, { gy: (a, b) => C.gy(a - 1.6, b - 0.6) }, BRIGHT[(i + 2) % 5]); K.pop(); }, { r: 0.2, space: 2.6 });
  });
  put(-15.5, 63, 0.4, (K) => { sandcastle(K); at(K, 1.0, 0, 0.3, 0, () => bucket(K, 0xf6b83a)); }, { r: 0.6, space: 1.5 });
  put(-21, 57.5, 2, (K) => sandcastle(K), { r: 0.6 });
  // volleyball net
  put(28, 57, 0.2, (K) => {
    K.mat(WHITE, 'wood'); for (const s of [-1, 1]) K.cyl(s * 3.5, -0.4, 0, 0.07, 0.07, 2.9, 6);
    K.mat(0x3a3a48); for (let i = 0; i <= 4; i++) K.box(0, 1.5 + i * 0.22, 0, 7, i === 4 ? 0.08 : 0.015, 0.015, NB);
    for (let i = 0; i <= 28; i++) K.box(-3.5 + i * 0.25, 1.94, 0, 0.015, 0.88, 0.015, NB);
    K.mat(WHITE); K.box(0, 2.4, 0, 7, 0.08, 0.03, NB);
    K.mat(0xf6c83a, 'plain', FX.gloss); K.ball(1, 0.15, 1.5, 0.16, 0.16, 0.16, 8, 6);
  }, { box: [3.5, 0.1], space: 4 });

  // ---- beached boats
  [[-50, 70, 0.6, TEAL], [46, 72.5, -0.5, 0xf05a8a], [-27, 72.5, 1.2, 0xf6b83a], [54, 62, 2.2, 0x8a6ad8]].forEach(([x, z, ry, c]) => {
    put(x, z, ry, (K) => { K.push(0, 0.22, 0, 0, -0.04, 0.14); rowboat(K, c); K.pop(); }, { box: [0.75, 1.8], space: 2.6 });
  });
  put(-53, 60, 1.2, (K) => { fishRack(K); at(K, 1.8, 0, 0.3, 0.3, () => crate(K, 0.7)); at(K, -1.8, 0, 0.2, 0, () => lobsterPot(K)); }, { box: [1.3, 0.5], space: 2.5 });

  // kites over the beach
  [[-30, 60, 0xf05a8a, 0xf6c83a], [38, 56, 0x2fa8b8, WHITE]].forEach(([x, z, a, b], i) => put(x, z, 0, (K, C) => {
    K.mat(0x9a8470, 'wood'); K.cyl(0, -0.3, 0, 0.05, 0.05, 1.2, 5);
    C.spin(0, 0.9, 0, [0, 1, 0], 0.5 + i * 0.2, (S) => {
      const tip = [9, 13 + i * 3, 7];
      S.mat(0xf4f0e8); S.tube(sag([0, 0, 0], tip, 1.2, 8), 0.012, 3);
      S.push(...tip, -2.2, -0.5); kiteShape(S, 1.3, a, b, 1.4); S.pop();
    }, 0.12);
  }, { r: 0.1 }));

  // ---- palms
  const palms = [[-8, 49], [-19, 51], [-26, 53], [-33, 50], [-41, 53], [-47, 50], [-55, 54], [-60, 60], [8, 50], [21, 51], [36, 52], [43, 50], [49, 54], [58, 55], [62, 64], [-62, 68], [24, 60.5], [-40, 62], [44, 60]];
  palms.forEach(([x, z], i) => {
    const h = X.rnd(5.5, 8.5), a = HP + X.rnd(-1.2, 1.2);
    put(x, z, 0, (K) => { palm(K, h, a, 0.2); if (i % 4 === 0) at(K, 1.3, 0, -0.8, 0, () => palm(K, h * 0.7, a + 2, 0.25)); }, { r: 0.35, tall: 6, space: 2 });
  });
  for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1, x = s * X.rnd(10, 60), z = X.rnd(43.5, 47); if (X.clear(x, z, 1.5)) put(x, z, 0, (K) => palm(K, X.rnd(6, 9), HP + X.rnd(-1, 1)), { space: 3 }); }
  for (const s of [-1, 1]) put(s * 5.5, 45.5, 0, (K) => bench(K), { space: 1.5 });

  // ---- driftwood, shells, rocks, dune grass
  [[-38, 72, 0.3, 3.4], [-11, 71, -0.4, 2.6], [31, 73, 0.2, 3.6], [52, 70, 1, 3], [-47, 58, 0.8, 3], [8, 73.5, 0.1, 2], [-58, 66, 1.4, 4], [60, 70, -1, 4]].forEach(([x, z, ry, l]) => put(x, z, ry, (K) => driftwood(K, l, 0.14 + l * 0.04), { space: 1.5 }));
  for (const [x, z, s] of [[-57, 76, 1.6], [-60, 80, 2.2], [-54, 82, 1.2], [57, 77, 1.8], [61, 82, 2.4], [55, 84, 1.0], [-44, 80, 0.7], [36, 81, 0.8]]) ctx.add(s > 1.1 ? 'boulder' : 'rock', x, z, s);
  for (const [x, z] of [[-22, 77], [18, 78.5], [-40, 79]]) put(x, z, 0, (K) => gullPost(K, 1.6 + R(), true), { y: WY });
  for (let i = 0; i < qn(160, 50); i++) {
    const x = X.rnd(-64, 64), z = X.rnd(46, 56);
    if (Math.abs(x) < 4 || !X.clear(x, z, 0.3)) continue;
    X.raw(x, z, (K) => { const y = X.h(x, z); if (i % 9 === 0) broadleaf(K, x, y, z, 1.1); else for (let k = 0; k < 3; k++) grassTuft(K, x + K.rnd(-0.8, 0.8), X.h(x, z), z + K.rnd(-0.6, 0.6), K.rnd(0.8, 1.4), K.pick([0xa8b868, 0x90a858, 0xc0c078]), 6); }, true);
  }
  for (let i = 0; i < qn(60, 20); i++) {
    const x = X.rnd(-58, 58), z = coast(x) - X.rnd(1.5, 9);
    if (!X.clear(x, z, 0.3)) continue;
    if (i % 3 === 0) ctx.add('pebbles', x, z, X.rnd(0.8, 1.4));
    else X.raw(x, z, (K) => {
      const y = X.h(x, z);
      if (i % 3 === 1) starfish(K, x, y + 0.02, z, K.rnd(0.18, 0.28), K.pick([0xf07a4a, 0xf05a7a, 0xf0a040]));
      else for (let k = 0; k < 4; k++) { K.mat(K.pick([0xfff0e0, 0xffc0c8, 0xf0d0a0]), 'plain', FX.gloss); K.ball(x + K.rnd(-0.6, 0.6), y + 0.02, z + K.rnd(-0.5, 0.5), 0.09, 0.05, 0.08, 6, 3); }
    }, true);
  }
  // low dune fencing behind the beach
  for (const [a, b] of [[-50, -24], [22, 46]]) X.raw((a + b) / 2, 49, (K) => {
    let prev;
    for (let x = a; x <= b; x += 2.5) {
      const z = 48.5 + Math.sin(x * 0.2) * 0.8, y = X.h(x, z);
      K.mat(0x9a8470, 'wood'); K.cyl(x, y - 0.4, z, 0.08, 0.07, 1.3, 6);
      if (prev) { K.mat(0xdcc08a, 'rope'); K.tube(sag(prev, [x, y + 0.8, z], 0.25, 5), 0.025, 3); }
      prev = [x, y + 0.8, z];
    }
  });
}
