import * as THREE from 'three';
import { smooth } from '../../../../../core.js';
import { FX, mul, mix, sag, archPts, chamferRect } from '../../../../../hd/town/kit.js';
import { PAL, FLOWERS, bush, windowUnit, roundWindow, archWindow, gableRoof, gableFill, wallLantern, tiles } from '../../../../../hd/town/parts.js';
import { barrel, crate } from '../../../../../hd/town/props.js';
import { rotor } from '../../../../../hd/town/buildings.js';
import { CFX, gold, ashlar, finial, ring, prism, capeMesh } from '../../../../../hd/world/regions/cape/kit.js';
import { beacon } from '../../../../../hd/world/regions/cape/fx.js';
import { lifeRing, gull, bucket } from '../../../../../hd/world/trails/cerulean/props.js';
import { sacks } from '../../../../../hd/world/trails/pallet/props.js';
import { Q, HP, TAU, seg, face, frame, sphere } from './ctx.js';
import { WOOD, PAINT, BRIGHTS, pile, fish, net, rod, crabPot } from './props.js';

// The larger set pieces: the Fishing Guru's stilt shack, the lighthouse and the windmills.

/** The Fishing Guru's shack on stilts. Footprint w x d, door toward +Z. */
export function shack(B, h) {
  const { x, z, ry } = h, hw = h.w / 2, hd = h.d / 2, W = frame(x, z, ry);
  let g0 = -1e9, g1 = 1e9;
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const g = B.h(...W(a * hw, b * hd)); g0 = Math.max(g0, g); g1 = Math.min(g1, g); }
  const y0 = g0, K = B.K(x, z), fl = 1.35, H = 2.35, wallC = 0x7fb0b8, trim = 0xf2e6cc;
  const porch = 0.95, bz = -hd + 0.1, fz = hd - porch, cd = (fz - bz) / 2, cz = (fz + bz) / 2, cw = hw - 0.12;
  B.mow(x, z, hw, hd, ry, 0.3); B.take(x, z, 3.2);
  K.push(x, y0, z, ry);
  const low = g1 - g0 - 0.8;

  // stilts and bracing
  const legs = [];
  for (const a of [-1, 0, 1]) for (const b of [-1, 1]) legs.push([a * (hw - 0.15), b * (hd - 0.15)]);
  legs.push([-hw + 0.15, 0], [hw - 0.15, 0]);
  for (const [a, b] of legs) pile(K, a, b, low, fl + (b > 0 && a ? 2.15 : -0.1), 0.13, 0.1, WOOD.post);
  K.mat(WOOD.beam, 'wood');
  for (const b of [-1, 1]) { K.beam([-hw + 0.15, 0.1, b * (hd - 0.15)], [0, fl - 0.25, b * (hd - 0.15)], 0.08, 0.12, { b: 0 }); K.beam([hw - 0.15, 0.1, b * (hd - 0.15)], [0, fl - 0.25, b * (hd - 0.15)], 0.08, 0.12, { b: 0 }); }
  for (const a of [-1, 1]) K.beam([a * (hw - 0.15), 0.1, -hd + 0.15], [a * (hw - 0.15), fl - 0.25, hd - 0.15], 0.08, 0.12, { b: 0 });
  // gear stowed underneath
  K.push(0.9, -0.05, 0.6, 0.3); crabPot(K); K.pop();
  K.push(-1.0, -0.05, 0.4); barrel(K, 0.8, 0x8a6a50); K.pop();

  // floor
  K.mat(WOOD.dark, 'wood'); K.box(0, fl - 0.16, 0, hw * 2, 0.22, hd * 2, { b: 0.02 });
  const nb = 10;
  for (let i = 0; i < nb; i++) { K.mat(K.vary(0xb8946c, 0.1), 'wood'); K.box(-hw + ((i + 0.5) * hw * 2) / nb, fl - 0.03, 0, (hw * 2) / nb - 0.02, 0.06, hd * 2 + 0.04, { b: 0.01, grain: 2 }); }

  // cabin of mismatched boards
  K.mat(mul(wallC, 0.7), 'boards'); K.box(0, fl + H / 2, cz, cw * 2 - 0.06, H, cd * 2 - 0.06, { b: 0 });
  const side = (i, fn) => { K.push(0, fl, cz, i * HP); K.push(0, 0, i % 2 ? cw : cd); fn(i % 2 ? cd : cw, i); K.pop(); K.pop(); };
  for (let i = 0; i < 4; i++) side(i, (w) => {
    const n = Math.round((w * 2) / 0.3);
    for (let k = 0; k < n; k++) {
      const c = K.R() < 0.15 ? 0xb8a080 : mix(wallC, K.pick([0x9cc4c0, 0x6a98a8, 0xa8b8b0]), K.R() * 0.6);
      K.mat(K.vary(c, 0.06), 'wood'); K.box(-w + ((k + 0.5) * w * 2) / n, H / 2, 0, (w * 2) / n - 0.015, H, 0.06, { b: 0.012, grain: 1, ao: 0.25, skip: 'z' });
    }
    K.mat(trim, 'wood'); K.box(0, 0.1, 0.04, w * 2 + 0.1, 0.16, 0.08, { b: 0.02 }); K.box(0, H - 0.08, 0.04, w * 2 + 0.1, 0.16, 0.08, { b: 0.02 });
    for (const s of [-1, 1]) K.box(s * (w - 0.06), H / 2, 0.04, 0.16, H, 0.1, { b: 0.02 });
  });
  K.push(0, 0, cz, HP);
  const R = gableRoof(K, { hl: cd, hd: cw, y: fl + H, rise: 1.35, over: 0.4, gover: 0.45, thick: 0.16, flare: 0.3, sagY: 0.12, col: 0xc8583a, alt: 0xd87a48, trim, under: WOOD.beam, barge: trim, tw: 0.45, step: 0.34, lite: Q < 1 });
  K.pop();
  for (const s of [1, -1]) {
    K.push(0, 0, cz + s * cd, s > 0 ? 0 : Math.PI);
    K.mat(0xe8d8b8, 'boards'); gableFill(K, R, cw, fl + H, s * cd);
    if (s > 0) { K.mat(PAINT.navy, 'wood'); K.box(0, fl + H + 0.42, 0.04, 1.5, 0.5, 0.06, { b: 0.02 }); fish(K, 0.08, fl + H + 0.42, 0.12, 1.5, 0xf0a040); }
    else roundWindow(K, 0, fl + H + 0.45, 0.26, { lit: true, frame: trim });
    K.pop();
  }
  side(0, () => {
    K.mat(trim, 'wood'); K.box(-0.75, 1.0, 0.05, 1.2, 2.0, 0.08, { b: 0.02 });
    K.mat(PAINT.red, 'planks'); K.box(-0.75, 0.95, 0.1, 0.95, 1.9, 0.06, { b: 0.01, grain: 1 });
    K.mat(mul(PAINT.red, 0.75), 'wood'); for (const y of [0.4, 1.5]) K.box(-0.75, y, 0.14, 0.85, 0.12, 0.03, { b: 0 });
    gold(K); K.ball(-0.42, 0.95, 0.18, 0.05, 0.05, 0.05, 6, 4);
    K.push(0, 0, 0.03); windowUnit(K, 0.85, 1.35, 0.95, 0.85, { flat: true, lit: true, trim, shutter: PAINT.navy, sw: 0.3, curtain: 0xe8c080 }); K.pop();
    wallLantern(K, 0.02, 1.95);
  });
  side(1, () => { K.push(0, 0, 0.03); windowUnit(K, 0, 1.35, 0.9, 0.8, { flat: true, lit: true, trim, shutter: PAINT.navy, sw: 0.3 }); K.pop(); });
  side(2, () => { K.push(0, 0, 0.03); windowUnit(K, -0.6, 1.35, 0.9, 0.8, { flat: true, trim, shutter: PAINT.navy, sw: 0.3 }); K.pop(); lifeRing(K, 0.95, 1.3, 0.12, 0.34); });
  side(3, () => {
    net(K, [-cd + 0.2, 2.1, 0.1], [cd - 0.2, 2.0, 0.1], (u) => 1.0 + 0.5 * Math.sin(u * 3.1), { out: [0, 0.12], cell: 0.26 });
    for (let i = 0; i < 3; i++) { K.mat(BRIGHTS[i * 2], 'plain', FX.gloss); K.ball(-0.6 + i * 0.6, 1.95 - (i % 2) * 0.1, 0.2, 0.13, 0.17, 0.13, 8, 5); }
  });

  // porch rail, awning and steps
  const rz = hd - 0.12;
  K.mat(trim, 'wood');
  for (const [a, b] of [[-hw + 0.15, -1.3], [-0.2, hw - 0.15]]) {
    K.box((a + b) / 2, fl + 0.85, rz, b - a, 0.08, 0.1, { b: 0.02 }); K.box((a + b) / 2, fl + 0.2, rz, b - a, 0.06, 0.06, { b: 0 });
    for (let u = a + 0.25; u < b - 0.1; u += 0.28) K.box(u, fl + 0.52, rz, 0.05, 0.65, 0.05, { b: 0 });
  }
  for (const s of [-1, 1]) { K.box(s * (hw - 0.15), fl + 0.85, (fz + rz) / 2, 0.1, 0.08, rz - fz, { b: 0.02 }); K.box(s * (hw - 0.15), fl + 0.5, (fz + rz) / 2, 0.05, 0.7, 0.05, { b: 0 }); }
  K.mat(PAINT.white, 'cloth');
  K.cells(8, 2, (u, v) => [(u * 2 - 1) * (hw + 0.05), fl + H - 0.05 - v * 0.25 - Math.sin(v * Math.PI) * 0.06, fz + v * (porch + 0.2)], (i) => (i % 2 ? PAINT.white : PAINT.teal), { two: true });
  K.cells(8, 1, (u, v) => [(u * 2 - 1) * (hw + 0.05), fl + H - 0.3 - v * 0.2, fz + porch + 0.2], (i) => (i % 2 ? PAINT.white : PAINT.teal), { two: true });
  for (let i = 0; i < 5; i++) {
    const t = fl - (i + 1) * (fl / 5.5);
    K.mat(K.vary(0xb08a62, 0.08), 'wood'); K.box(-0.75, t, hd + 0.12 + i * 0.24, 1.05, 0.07, 0.3, { b: 0.015 });
  }
  K.mat(WOOD.dark, 'wood'); for (const s of [-1, 1]) K.beam([-0.75 + s * 0.5, fl - 0.1, hd - 0.05], [-0.75 + s * 0.5, -0.1, hd + 1.25], 0.08, 0.16, { b: 0.01 });
  K.push(1.3, fl, fz + 0.4, 0.2); crate(K, 0.5); K.pop();
  K.push(0.5, fl, fz + 0.45); bucket(K, PAINT.yellow); K.pop();
  for (let i = 0; i < 3; i++) rod(K, [hw + 0.05, fl, fz + 0.2 + i * 0.2], [hw + 0.25, fl + 1.2, fz + 0.1 + i * 0.3], null, 2.8, i % 2 ? 0x8a5a3a : 0xc8a060);
  // sign hung from the porch
  K.mat(WOOD.dark, 'wood'); K.box(0.85, fl + 0.55, rz + 0.08, 1.7, 0.46, 0.06, { b: 0.02 });
  B.label(K, 'GONE FISHING', 0.85, fl + 0.55, rz + 0.115, 1.6, 0.38, { bg: '#2c4a78', fg: '#fff4dc', edge: '#e8b44c', size: 0.66 }, 96);

  // stovepipe, mast and a gull on the ridge
  K.mat(0x4a4e58, 'plain', FX.gloss); K.cyl(1.0, fl + H + 0.3, cz - 0.5, 0.12, 0.12, 1.6, 8); K.lathe(1.0, fl + H + 1.95, cz - 0.5, [[0.25, 0], [0, 0.2]], 8);
  const sm = K.world(1.0, fl + H + 2.2, cz - 0.5); B.smoke(sm.x, sm.y, sm.z);
  K.mat(WOOD.dark, 'wood'); K.rod([0, R.top - 0.2, fz + 0.2], [0, R.top + 1.6, fz + 0.2], 0.04, 0.03, 5);
  fish(K, 0.1, R.top + 0.55, fz + 0.2, 1.1, 0xe0aa48);
  B.banners.pennant('f1', K.world(0, R.top + 1.35, fz + 0.2).toArray(), 1.6, 0.5, 0.3);
  gull(K, 0, R.top + 0.05, cz - 0.6, 1.2, 1.3);
  const lp = K.world(0.02, fl + 1.85, fz + 0.4); B.glow(lp.x, lp.y, lp.z, 1.2, [0.16, 0.09, 0.03]);
  // string of floats under the eave
  for (let i = 0; i < 5; i++) { K.mat(i % 2 ? PAINT.white : PAINT.orange, 'plain', FX.gloss); K.ball(-1.6 + i * 0.8, fl - 0.38, hd + 0.05, 0.1, 0.12, 0.1, 7, 4); }
  K.mat(PAL.rope, 'rope'); K.tube(sag([-hw, fl - 0.25, hd + 0.05], [hw, fl - 0.25, hd + 0.05], 0.08, 6), 0.015, 3);
  K.pop();
}

/** Lighthouse on a rock out at sea. */
export function lighthouse(B, x, z) {
  const R = B.rocks, wy = B.wy, top = wy + 6, ry = face(x, z, 100, -50), W = frame(x, z, ry);
  R.block(x, z, wy - 5, top, 12, { kind: 'table', tilt: 0, moss: 0.55, sx: 1.1, ry: 0.3 });
  for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU + R.rnd(-0.15, 0.15), d = R.rnd(10, 11.5); R.block(x + Math.cos(a) * d * 1.1, z + Math.sin(a) * d, wy - 4, wy + R.rnd(2, 5.2), R.rnd(3, 4.5), { moss: 0.45, tilt: 0.15 }); }
  for (let i = 0; i < 9; i++) { const a = R.R() * TAU, d = R.rnd(15, 18), q = R.rnd(1, 2.2); R.block(x + Math.cos(a) * d * 1.1, z + Math.sin(a) * d, wy - q, wy + q * R.rnd(0.7, 1.2), q, { moss: 0.35, tilt: 0.25 }); }
  { const [px, pz] = W(-6, -7); R.block(px, pz, wy - 4, top + 3.5, 4.5, { kind: 'round', moss: 0.5, tilt: 0.05 }); B.plant('pine', px, pz, 1.0, { y: top + 2.6 }); }
  B.foam.ellipse(x, z, 15, 13.5, 3.5, 0, 1.1);

  B.chunk((K) => {
    const [tx, tz] = W(-2, 0);
    K.push(tx, top - 0.3, tz, ry, 0, 0, 1.15);
    const H = 20, n = seg(24, 14), r = (h) => 3.3 - (h / H) * 1.25 + 0.6 * (1 - smooth(0, 7, h));
    ashlar(K, 0xb8aa96); prism(K, 0, 0, 0, [[r(0) + 1.1, -4, 0.7], [r(0) + 0.9, 1.4]], { n: 8, ch: 0.1, cap: false });
    K.mat(0xdccfb8, 'stone'); prism(K, 0, 1.4, 0, [[r(0) + 0.9, 0, 0.8], [r(0) + 1.1, 0.15], [r(0) + 1.1, 0.45], [r(0) + 0.95, 0.55]], { n: 8, ch: 0.1 });
    const bands = 5, y0 = 1.9, bh = (H - y0) / bands;
    for (let i = 0; i < bands; i++) {
      K.mat(i % 2 ? PAINT.red : PAINT.white, 'plaster');
      K.lathe(0, 0, 0, [0, 0.5, 1].map((t) => { const h = y0 + (i + t) * bh; return [r(h), h, i === bands - 1 && t === 1 ? 0.75 : 1]; }), n);
    }
    const on = (a, h, fn) => { K.push(0, h, 0, a); K.push(0, 0, r(h) - 0.15); fn(); K.pop(); K.pop(); };
    [[0.5, 8], [-0.7, 12], [0.8, 15.8], [2.6, 10], [-2.2, 9]].forEach(([a, h], i) => on(a, h, () => {
      K.mat(PAINT.white, 'stone'); K.extrude(archPts(1.5, 2.3, 0.75), -0.6, 0.25, { b: 0.05, back: false });
      K.push(0, 0, 0.25); archWindow(K, 0, 0.25, 0.9, 1.7, { trim: PAINT.navy, lit: i % 2 === 0, bars: 1 }); K.pop();
    }));
    on(0, 1.95, () => {
      K.mat(0xdccfb8, 'stone'); K.extrude(archPts(3, 3.8, 1.5), -1.2, 0.6, { b: 0.08, back: false });
      K.mat(PAINT.navy, 'planks'); K.extrude(archPts(2, 3.2, 1), 0.5, 0.7, { b: 0.04, swap: true, back: false });
    });
    const gr = r(H) + 1.4;
    K.mat(0xe8e0d0, 'stone'); K.lathe(0, H - 1.3, 0, [[r(H - 1.3) - 0.05, 0, 0.75], [r(H) + 0.4, 0.6, 0.85], [gr, 1.2], [gr, 1.6], [0, 1.6]], n);
    K.mat(0x34404e, 'plain', FX.gloss);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; K.box(Math.cos(a) * (gr - 0.15), H + 0.95, Math.sin(a) * (gr - 0.15), 0.12, 1.3, 0.12, { b: 0 }); }
    for (const h of [0.95, 1.6]) ring(K, 0, H + h, 0, gr - 0.22, gr - 0.08, 0.12, n);
    const lr = 1.9, ly = H + 0.3;
    K.mat(PAINT.red, 'plaster'); K.cyl(0, ly, 0, lr + 0.1, lr + 0.1, 1.2, 12);
    K.mat(0xffc870, 'plain', CFX.beacon); K.cyl(0, ly + 1.2, 0, lr - 0.15, lr - 0.15, 2.9, 12, { top: false });
    K.mat(0x34404e, 'plain', FX.gloss);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.box(Math.cos(a) * lr, ly + 2.65, Math.sin(a) * lr, 0.16, 3, 0.16, { b: 0 }); }
    K.mat(PAINT.red, 'clay', FX.gloss);
    K.lathe(0, ly + 4.2, 0, [[0, 0, 0.6], [lr + 0.7, 0], [lr + 0.7, 0.2], [lr + 0.15, 0.5], [lr * 0.9, 1.4], [lr * 0.55, 2.2], [0.35, 2.7], [0, 2.75]], n);
    finial(K, 0, ly + 6.8, 0, 2);
    const hub = K.world(0, ly + 2.6, 0);
    K.pop();

    // keeper's cottage
    const [hx, hz] = W(5.5, -1);
    K.push(hx, top - 0.2, hz, ry + 0.25);
    ashlar(K, 0xb8aa96); K.box(0, -1.2, 0, 6, 3.4, 4.8, { b: 0.05 });
    K.mat(PAINT.white, 'plaster'); K.box(0, 2.1, 0, 5.6, 3.4, 4.4, { b: 0.05, ao: 0.15 });
    const RF = gableRoof(K, { hl: 2.8, hd: 2.2, y: 3.8, rise: 2.3, over: 0.6, gover: 0.5, col: 0xc8483a, alt: 0xd8683e, trim: PAINT.white, barge: PAINT.white, lite: true, tw: 0.9, step: 0.6, rafters: false });
    for (const s of [-1, 1]) { K.push(s * 2.8, 0, 0, s * HP); K.mat(PAINT.white, 'plaster'); gableFill(K, RF, 2.2, 3.8, 2.8); K.pop(); }
    K.push(0, 0, 2.2); windowUnit(K, 1.3, 2.3, 1.1, 1.3, { flat: true, shutter: PAINT.navy, lit: true });
    K.mat(PAINT.navy, 'planks'); K.extrude(archPts(1.2, 2.3, 0.5).map(([u, v]) => [u - 1, v + 0.5]), 0, 0.1, { b: 0.03, back: false }); K.pop();
    K.mat(0xb87a60, 'masonry'); K.box(1.8, 5.4, -0.9, 0.9, 3.2, 0.9, { b: 0.05 });
    K.pop();

    const bc = beacon(hub);
    B.object(bc.object, 800, sphere(hub.x, hub.y, hub.z, 50));
    B.anim((dt, t) => bc.update(t));
  }, { far: 800 });
  for (const [a, b, k, s] of [[-7, 3, 'bush', 1.5], [2, 6, 'bush', 1.2], [3, -6.5, 'pine', 0.9], [-1, -7, 'bush', 1.6]]) { const [px, pz] = W(a, b); B.plant(k, px, pz, s, { y: top - 0.5 }); }
}

function spin(B, hub, ry, mesh, speed, tilt = -0.08) {
  const piv = new THREE.Group(); piv.position.copy(hub); piv.rotation.order = 'YXZ'; piv.rotation.set(tilt, ry, 0); piv.add(mesh);
  B.object(piv, 450, sphere(hub.x, hub.y, hub.z, 10));
  const ph = hub.x;
  B.anim((dt, t) => { mesh.rotation.z = ph + t * speed; });
}

/** Stone and timber tower mill with turning sails. */
export function windmill(B, x, z, ry, { s = 1, cap = 0xc8503a, stripe = 0xd8503c, lite = false } = {}) {
  const y = B.h(x, z) - 0.3, K = B.kit(), H = 12, r = (h) => 3.6 - (h / H) * 1.4, n = lite ? 12 : seg(20, 12), wood = 0x8a5636;
  B.take(x, z, 7 * s);
  K.push(x, y, z, ry, 0, 0, s);
  ashlar(K, 0xc4b49c); K.lathe(0, 0, 0, [[r(0) + 0.4, -3, 0.7], [r(0) + 0.2, 0.6, 0.85], [r(4) + 0.1, 4], [r(4) - 0.1, 4.3]], n);
  K.mat(0xf6e8cc, 'plaster'); K.lathe(0, 0, 0, [4.2, 8, H].map((h) => [r(h), h, h === H ? 0.8 : 1]), n);
  K.mat(wood, 'wood');
  for (const h of [4.2, 8.2, H - 0.2]) K.lathe(0, h, 0, [[r(h) - 0.05, -0.18], [r(h) + 0.14, -0.12], [r(h) + 0.14, 0.12], [r(h) - 0.05, 0.18]], n);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.3; K.beam([Math.cos(a) * r(8.2), 8.2, Math.sin(a) * r(8.2)], [Math.cos(a) * r(H), H, Math.sin(a) * r(H)], 0.24, 0.22, { up: [Math.cos(a), 0, Math.sin(a)], b: 0 }); }
  // gallery
  const gy = 5, gr = r(gy) + 1.3;
  K.mat(0xb07a4c, 'planks'); K.lathe(0, gy, 0, [[r(gy) - 0.1, -0.25, 0.6], [gr, -0.25, 0.8], [gr, 0], [r(gy) - 0.1, 0]], n);
  K.mat(wood, 'wood');
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, px = Math.cos(a) * (gr - 0.12), pz = Math.sin(a) * (gr - 0.12);
    K.box(px, gy + 0.5, pz, 0.12, 1, 0.12, { b: 0 });
    if (i % 2 === 0) K.beam([Math.cos(a) * r(3.4), 3.4, Math.sin(a) * r(3.4)], [px, gy - 0.25, pz], 0.18, 0.18, { b: 0 });
  }
  K.mat(0xfff3dc, 'wood');
  for (const h of [0.5, 1]) K.sweep(Array.from({ length: 25 }, (_, i) => [Math.cos((i / 24) * TAU) * (gr - 0.12), gy + h, Math.sin((i / 24) * TAU) * (gr - 0.12)]), chamferRect(0.14, 0.1, 0.02), { cap: false });
  const on = (a, h, fn) => { K.push(0, h, 0, a); K.push(0, 0, r(h) - 0.05); fn(); K.pop(); K.pop(); };
  for (let i = 0; i < 4; i++) on(0.7 + i * 1.57, 6.8, () => windowUnit(K, 0, 0, 0.9, 1.2, { flat: true, trim: 0xfff3dc, shutter: 0x3f7f9a, lit: i % 2 === 0, flowers: lite ? null : FLOWERS[i] }));
  for (let i = 0; i < 3; i++) on(1.2 + i * 2.1, 10, () => roundWindow(K, 0, 0, 0.42, { frame: wood, lit: i === 0 }));
  on(0, 0.4, () => {
    K.mat(0xdccfb8, 'stone'); K.extrude(archPts(2.3, 3.1, 1.1), -0.6, 0.45, { b: 0.05 });
    K.mat(0x3f7f9a, 'planks'); K.extrude(archPts(1.6, 2.6, 0.8), 0.3, 0.55, { b: 0.03, swap: true });
    K.mat(0xcfc2aa, 'stone'); K.box(0, -0.3, 1.0, 2.8, 0.6, 1.2, { b: 0.05 });
  });
  // cap
  const cr = r(H) + 0.6, ch = 5, CR = (t) => cr * (1 - t) ** 0.9 * (1 + 0.6 * Math.sin(Math.min(1, t * 1.25) * Math.PI)) + 0.05;
  K.mat(lite ? cap : mul(cap, 0.45), lite ? 'shingle' : 'plain'); K.lathe(0, H, 0, Array.from({ length: 11 }, (_, i) => [CR(i / 10), (ch * i) / 10]), n);
  K.mat(wood, 'wood'); K.lathe(0, H, 0, [[r(H) - 0.2, -0.3, 0.6], [cr, -0.25, 0.8], [cr + 0.05, 0.05]], n);
  if (!lite) for (let i = 0; i < 10; i++) {
    const t0 = (i / 10) * 0.93, t1 = Math.min(0.97, ((i + 1.4) / 10) * 0.93), circ = TAU * CR(t0);
    tiles(K, (u, t) => { const tt = t0 + (t1 - t0) * t, a = (u / circ) * TAU + i * 0.4; return [Math.cos(a) * CR(tt), H + ch * tt, Math.sin(a) * CR(tt)]; }, 1, () => [0, circ], { rows: 1, col: i % 4 === 2 ? 0xe8a040 : cap, alt: mix(cap, 0xe89050, 0.4), tw: 0.8, lite: true });
  }
  finial(K, 0, H + ch * 0.92, 0, 1.3);
  K.mat(wood, 'wood'); K.box(0, H + 0.5, cr - 0.5, 1.6, 1.6, 2.2, { b: 0.2 });
  K.rod([0, H + 0.5, cr], [0, H + 0.5, cr + 2.2], 0.3, 0.26, 8);
  K.beam([0, H + 0.3, -cr + 0.4], [0, gy + 0.2, -gr + 0.2], 0.3, 0.3, { b: 0 });
  const hub = K.world(0, H + 0.5, cr + 2.3);
  if (!lite) {
    K.push(2.4, 0.25, 4.3, 0.4, 0, 0, 1.2); sacks(K); K.pop();
    K.push(-3.0, 0.25, 3.8); barrel(K, 1.1); K.pop();
    for (let i = 0; i < 6; i++) { const a = 1 + i * 0.85; bush(K, Math.sin(a) * 4.3, 0.6, Math.cos(a) * 4.3, 0.9, { flowers: FLOWERS[i % 4], nf: 7, fs: 0.15 }); }
  }
  K.pop();
  B.add(K, { far: 500, reflect: false });
  spin(B, hub, ry, rotor(7.2 * s, 4, { wood: 0x9a6440, sail: 0xfff4e0, stripe, w: 0.24, bars: lite ? 5 : 7 }), 0.55 + (x % 3) * 0.05);
}

/** Lattice farm windpump with a many-bladed wheel. */
export function windpump(B, x, z, ry, h = 10) {
  const y = B.h(x, z), K = B.K(x, z), w0 = 1.5, w1 = 0.35, wAt = (t) => w0 + (w1 - w0) * t;
  B.take(x, z, 3);
  K.push(x, y, z, ry);
  const C4 = [[1, 1], [-1, 1], [-1, -1], [1, -1]], P = (i, t) => [C4[i % 4][0] * wAt(t), t * h - 0.3, C4[i % 4][1] * wAt(t)];
  K.mat(0xe8e0d0, 'wood');
  for (let i = 0; i < 4; i++) {
    K.beam(P(i, 0), P(i, 1), 0.16, 0.16, { b: 0 });
    for (let k = 0; k < 5; k++) { const a = k / 5, b = (k + 1) / 5; K.beam(P(i, a), P(i + 1, b), 0.07, 0.07, { b: 0 }); K.beam(P(i + 1, a), P(i, b), 0.07, 0.07, { b: 0 }); K.beam(P(i, b), P(i + 1, b), 0.08, 0.08, { b: 0 }); }
  }
  K.mat(WOOD.rail, 'planks'); K.box(0, h - 1.2, 0, 2, 0.1, 2, { b: 0.02 });
  K.mat(0x5a6470, 'plain', FX.gloss); K.rod([0, h - 0.4, 0], [0, h + 0.3, 0], 0.1, 0.1, 6); K.box(0, h + 0.3, 0, 0.4, 0.45, 1.1, { b: 0.08 });
  K.rod([0, h + 0.3, -0.4], [0, h + 0.4, -2.6], 0.05, 0.05, 5);
  K.push(0, h + 0.45, -2.7, HP); K.mat(PAINT.red, 'wood'); K.extrude([[-0.6, -0.3], [0.8, -0.8], [0.8, 0.8], [-0.6, 0.3]], -0.03, 0.03, { b: 0.01 }); K.pop();
  K.mat(0x5a6470, 'plain', FX.gloss); K.rod([0, 0, 0], [0, h, 0], 0.04, 0.04, 4);
  // water trough
  K.mat(0x9a6a44, 'planks'); K.box(2.8, 0.35, 0, 1.2, 0.8, 2.6, { b: 0.04, ao: 0.3 });
  K.mat(0x4aa8d0, 'plain', FX.gloss); K.box(2.8, 0.76, 0, 1.0, 0.02, 2.4, { b: 0 });
  const hub = K.world(0, h + 0.3, 0.75);
  K.pop();
  const W = B.kit(), n = 14, R = 2.3;
  for (let i = 0; i < n; i++) {
    W.push(0, 0, 0, 0, 0, (i / n) * TAU); W.push(0, 0, 0, 0.35);
    W.mat(i % 2 ? PAINT.red : PAINT.white, 'wood'); W.extrude([[-0.12, 0.7], [0.12, 0.7], [0.36, R], [-0.36, R]], -0.02, 0.02, { b: 0 });
    W.pop(); W.pop();
  }
  W.mat(0x5a6470, 'plain', FX.gloss); W.torus(0, 0, -0.05, 1.5, 0.04, 20, 4); W.torus(0, 0, -0.05, 0.7, 0.04, 12, 4);
  for (let i = 0; i < 6; i++) W.rbox(0, 0, -0.08, 3, 0.05, 0.05, 0, 0, (i / 6) * Math.PI, { b: 0 });
  W.ball(0, 0, 0, 0.25, 0.25, 0.25, 8, 6);
  spin(B, hub, ry, capeMesh(W), 1.6, 0);
}
