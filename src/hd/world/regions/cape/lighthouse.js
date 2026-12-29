import * as THREE from 'three';
import { C, CFX, FX, HP, TAU, seg, gold, ashlar, archPts, finial, lamp, ring, prism, face } from './kit.js';
import { archWindow, roundWindow, gableRoof, gableFill, windowUnit, chimney } from '../../../town/parts.js';
import { smooth } from '../../../../core.js';
import { crag } from './river.js';
import { rowboat, jetty } from './boats.js';
import { beacon } from './fx.js';

export const LIGHT = { x: 418, z: -330 };
const RED = 0xd8443a, WHITE = 0xfbf6ec, TRIM = 0x2f6a8a;

function tower(K) {
  const H = 21, n = seg(28, 16), R = (h) => 3.4 - (h / H) * 1.3 + 0.6 * (1 - smooth(0, 7, h));
  ashlar(K, 0xb8aa96); prism(K, 0, 0, 0, [[R(0) + 1.1, -4, 0.7], [R(0) + 0.9, 1.4]], { n: 8, ch: 0.1, cap: false });
  K.mat(0xdccfb8, 'stone'); prism(K, 0, 1.4, 0, [[R(0) + 0.9, 0, 0.8], [R(0) + 1.1, 0.15], [R(0) + 1.1, 0.45], [R(0) + 0.95, 0.55]], { n: 8, ch: 0.1 });
  const bands = 5, y0 = 1.9, bh = (H - y0) / bands;
  for (let i = 0; i < bands; i++) {
    K.mat(i % 2 ? RED : WHITE, 'plaster');
    K.lathe(0, 0, 0, [0, 0.33, 0.66, 1].map((t) => { const h = y0 + (i + t) * bh; return [R(h), h, i === bands - 1 && t === 1 ? 0.75 : i === 0 && t === 0 ? 0.85 : 1]; }), n);
  }
  const on = (a, h, fn, inset = 0.15) => { K.push(0, h, 0, a); K.push(0, 0, R(h) - inset); fn(); K.pop(); K.pop(); };
  [[0.45, 8.6], [-0.7, 12.4], [0.8, 16.2], [2.4, 10], [3.6, 14], [-2.0, 9.5]].forEach(([a, h], i) => on(a, h, () => {
    K.mat(WHITE, 'stone'); K.extrude(archPts(1.6, 2.4, 0.8), -0.6, 0.25, { b: 0.06, back: false });
    K.push(0, 0, 0.25); archWindow(K, 0, 0.25, 0.95, 1.8, { trim: TRIM, lit: i % 2 === 0, bars: 1 }); K.pop();
  }));
  on(0, 1.95, () => {
    K.mat(0xdccfb8, 'stone'); K.extrude(archPts(3.0, 3.9, 1.5), -1.2, 0.6, { b: 0.08, back: false });
    K.mat(TRIM, 'planks'); K.extrude(archPts(2.1, 3.3, 1.05), 0.5, 0.7, { b: 0.04, swap: true, back: false });
    gold(K); K.ball(0.65, 1.5, 0.76, 0.1, 0.1, 0.1, 6, 4);
    K.box(0, 4.6, 0.4, 0.1, 0.1, 0.8, { b: 0 });
    lamp(K, 0, 4.2, 0.75, 1.5, { lite: true });
  });
  // gallery on corbels
  const gr = R(H) + 1.4;
  K.mat(0xe8e0d0, 'stone'); K.lathe(0, H - 1.3, 0, [[R(H - 1.3) - 0.05, 0, 0.75], [R(H) + 0.4, 0.6, 0.85], [gr, 1.2], [gr, 1.6], [0, 1.6]], n);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; K.rbox(Math.cos(a) * (R(H) + 0.45), H - 0.55, Math.sin(a) * (R(H) + 0.45), 1.0, 0.8, 0.32, 0, -a, 0.5, { b: 0 }); }
  K.mat(C.iron, 'plain', FX.gloss);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; K.box(Math.cos(a) * (gr - 0.15), H + 0.95, Math.sin(a) * (gr - 0.15), 0.1, 1.3, 0.1, { b: 0 }); }
  for (const h of [0.95, 1.6]) ring(K, 0, H + h, 0, gr - 0.22, gr - 0.08, 0.12, n);
  // lantern room
  const lr = 1.9, ly = H + 0.3;
  K.mat(RED, 'plaster'); K.cyl(0, ly, 0, lr + 0.1, lr + 0.1, 1.2, 12);
  K.mat(0xffc870, 'plain', CFX.beacon); K.cyl(0, ly + 1.2, 0, lr - 0.15, lr - 0.15, 2.9, 12, { top: false });
  K.mat(C.iron, 'plain', FX.gloss);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, b = ((i + 1) / 8) * TAU;
    K.box(Math.cos(a) * lr, ly + 2.65, Math.sin(a) * lr, 0.16, 3.0, 0.16, { b: 0 });
    K.tube([[Math.cos(a) * lr, ly + 1.3, Math.sin(a) * lr], [Math.cos(b) * lr, ly + 4.0, Math.sin(b) * lr]], 0.04, 3);
  }
  ring(K, 0, ly + 1.25, 0, lr - 0.3, lr + 0.15, 0.15, 12); ring(K, 0, ly + 4.1, 0, lr - 0.3, lr + 0.2, 0.2, 12);
  K.mat(RED, 'clay', FX.gloss);
  const cap = [[lr + 0.7, 0], [lr + 0.7, 0.2], [lr + 0.15, 0.5], [lr * 0.9, 1.4], [lr * 0.55, 2.2], [0.35, 2.7], [0, 2.75]];
  K.lathe(0, ly + 4.2, 0, [[0, 0, 0.6], ...cap], n);
  gold(K);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.tube(cap.slice(2, 6).map(([r, y]) => [Math.cos(a) * (r + 0.04), ly + 4.22 + y, Math.sin(a) * (r + 0.04)]), 0.07, 4); }
  finial(K, 0, ly + 6.8, 0, 2.0);
  return K.world(0, ly + 2.6, 0);
}

function keeperHouse(K) {
  ashlar(K, 0xb8aa96); K.box(0, -1.2, 0, 6.0, 3.4, 4.8, { b: 0.05 });
  K.mat(WHITE, 'plaster'); K.box(0, 2.1, 0, 5.6, 3.4, 4.4, { b: 0.05, ao: 0.15 });
  const RF = gableRoof(K, { hl: 2.8, hd: 2.2, y: 3.8, rise: 2.3, over: 0.6, gover: 0.5, col: 0xc8483a, alt: 0xd8683e, trim: WHITE, barge: WHITE, lite: true, tw: 0.8, step: 0.55, rafters: false });
  for (const s of [-1, 1]) { K.push(s * 2.8, 0, 0, s * HP); K.mat(WHITE, 'plaster'); gableFill(K, RF, 2.2, 3.8, 2.8); roundWindow(K, 0, 4.7, 0.4, { trim: TRIM }); K.pop(); }
  K.push(0, 0, 2.2);
  windowUnit(K, 1.3, 2.3, 1.1, 1.3, { flat: true, shutter: TRIM, lit: true });
  K.mat(TRIM, 'planks'); K.extrude(archPts(1.2, 2.3, 0.5).map(([u, v]) => [u - 1.0, v + 0.5]), 0, 0.1, { b: 0.03, swap: true, back: false });
  K.pop();
  K.push(0, 0, -2.2, Math.PI); for (const x of [-1.3, 1.3]) windowUnit(K, x, 2.3, 1.1, 1.3, { flat: true, shutter: TRIM }); K.pop();
  chimney(K, 1.8, -0.9, 3.8, 7.0, 0.9, 0.9, { row: 0.5 });
}

export function buildLighthouse(B, fleet) {
  const { x, z } = LIGHT, ry = face(x, z, 330, -305), c = Math.cos(ry), s = Math.sin(ry);
  const W = (a, b) => [x + a * c + b * s, z - a * s + b * c];
  const R = B.rocks, wy = B.wy, top = wy + 6;
  // the rock: a broad table shouldered by broken stones
  R.block(x, z, wy - 5, top, 12, { kind: 'table', tilt: 0, moss: 0.55, sx: 1.1, ry: 0.3 });
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU + R.rnd(-0.15, 0.15), d = R.rnd(10, 11.5);
    R.block(x + Math.cos(a) * d * 1.1, z + Math.sin(a) * d, wy - 4, wy + R.rnd(2, 5.2), R.rnd(3, 4.5), { moss: 0.45, tilt: 0.15 });
  }
  for (let i = 0; i < 10; i++) {
    const a = R.R() * TAU, d = R.rnd(15, 18), q = R.rnd(1, 2.2);
    R.block(x + Math.cos(a) * d * 1.1, z + Math.sin(a) * d, wy - q, wy + q * R.rnd(0.7, 1.2), q, { moss: 0.35, tilt: 0.25 });
  }
  // a higher crag behind the tower
  { const [px, pz] = W(-5, -8); R.block(px, pz, wy - 4, top + 3.5, 4.5, { kind: 'round', moss: 0.5, tilt: 0.05 }); B.ctx.add('pine', px, pz, 0.9, { y: top + 2.6 }); }
  { const [px, pz] = W(-9, -4); R.block(px, pz, wy - 4, top + 1.5, 3.4, { moss: 0.5 }); }
  B.foam.ellipse(x, z, 15, 13.5, 3.5, 0, 1.1);
  B.take(x, z, 18);

  B.chunk((K) => {
    const [tx, tz] = W(-2, 0.5);
    K.push(tx, top - 0.3, tz, ry);
    const hub = tower(K);
    K.pop();
    const [hx, hz] = W(5.2, -1.5);
    K.push(hx, top - 0.2, hz, ry + 0.25); keeperHouse(K); K.pop();
    // parapet along the front of the table
    for (let i = 0; i < 9; i++) {
      if (i === 4) continue;
      const a = -1.3 + (i / 8) * 2.6, [px, pz] = W(Math.sin(a) * 8.2, Math.cos(a) * 8.2);
      K.mat(0xd8ccb8, 'stone'); K.rbox(px, top + 0.3, pz, 2.5, 1.0, 0.6, 0, ry + a, 0, { b: 0.08, ao: 0.2 });
    }
    // landing below
    const [jx, jz] = W(6, 14);
    const j = jetty(B, K, jx, jz, ry + 0.3, 9);
    const [bx, bz] = j(2.7, 6.5); fleet.moor(bx, bz, ry + 0.4, (k) => rowboat(k, RED));
    const bc = beacon(hub);
    B.object(bc.object, 700, new THREE.Sphere(hub.clone(), 50));
    B.anim((dt, t) => bc.update(t));
  }, { far: 700 });
  for (const [a, b, k, sc] of [[-7, 3, 'bush', 1.5], [-5, 6, 'bush', 1.2], [2, 6, 'bush', 1.2], [3, -6.5, 'pine', 0.8], [-1, -7, 'bush', 1.6], [5, 4.5, 'bush', 1.1]]) {
    const [px, pz] = W(a, b); B.ctx.add(k, px, pz, sc, { y: top - 0.5 });
  }

  // sea stacks scattered through the bay
  const st = crag(B, 440, -292, 7, 6.5, { n: 7, sx: 1.3, moss: 0.5 });
  st.put('pine', -1, 0, 1.1); st.put('tree', 1.5, 1, 0.8);
  crag(B, 424, -260, 4.5, 12, { n: 5, spread: 0.6 }).put('bush', 0, 0, 1.6);
  crag(B, 432, -267, 2.8, 5.5, { n: 3 });
  const far = crag(B, 450, -348, 7, 9, { n: 6, moss: 0.5 });
  far.put('pine', 0, 0, 1.3); far.put('pine', 2, 1.5, 1.0);
  crag(B, 382, -352, 4, 4, { n: 5, moss: 0.5 }).put('pine', 0, 0, 0.8);
  crag(B, 396, -302, 2.2, 2.4, { n: 3 });
}
