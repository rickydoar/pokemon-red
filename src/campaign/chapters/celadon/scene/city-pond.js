import { fbm } from '../../../../core.js';
import { rock } from '../../../../hd/world/civic/common.js';
import { rowboat } from '../../../../hd/world/regions/viridian/props.js';
import { castRod, bucket, stool, lifeRing } from '../../../../hd/world/trails/cerulean/props.js';
import { MARK, AT } from '../layout/city.js';
import { FX, COL, TAU, HP, qn, face, iron, glaze, stone, bx, finial, sag, solo } from './city-kit.js';
import { lamp, bench, globe, railing, pier, dove, roundBed } from './city-props.js';

// The lily pond: a dressed stone edge, willows, lilies and a railed dock.

const [CX, CZ, RX, RZ] = MARK.pond, [IX, IZ, IR] = MARK.isle;

function lotus(K, x, y, z, s, col) {
  for (let ringI = 0; ringI < 2; ringI++) {
    const n = ringI ? 6 : 8, L = (ringI ? 0.2 : 0.28) * s, up = ringI ? 1.1 : 0.5;
    K.mat(ringI ? col : 0xfff0f4, 'plain', FX.leaf);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + ringI * 0.4, c = Math.cos(a), d = Math.sin(a), w = 0.09 * s;
      const b = K.v(x, y, z, 0, 1, 0, 0, 0, 0.8), l = K.v(x + c * L * 0.5 - d * w, y + L * up * 0.6, z + d * L * 0.5 + c * w, c * 0.4, 1, d * 0.4);
      const r = K.v(x + c * L * 0.5 + d * w, y + L * up * 0.6, z + d * L * 0.5 - c * w, c * 0.4, 1, d * 0.4), t = K.v(x + c * L * (ringI ? 0.6 : 1), y + L * up, z + d * L * (ringI ? 0.6 : 1), c * 0.4, 1, d * 0.4, 0, 0, 1.1);
      K.otri(b, l, t); K.otri(b, t, r);
      const b2 = K.v(x, y, z, 0, -1, 0), l2 = K.v(x + c * L * 0.5 - d * w, y + L * up * 0.6, z + d * L * 0.5 + c * w, c, -0.3, d), r2 = K.v(x + c * L * 0.5 + d * w, y + L * up * 0.6, z + d * L * 0.5 - c * w, c, -0.3, d), t2 = K.v(x + c * L * (ringI ? 0.6 : 1), y + L * up, z + d * L * (ringI ? 0.6 : 1), c, -0.3, d);
      K.otri(b2, l2, t2); K.otri(b2, t2, r2);
    }
  }
  K.mat(0xffc830); K.ball(x, y + 0.08 * s, z, 0.06 * s, 0.05 * s, 0.06 * s, 6, 3);
}
function pad(K, x, y, z, r) {
  K.mat(K.vary(0x4f9a48, 0.15), 'plain', FX.leaf);
  const n = 10, a0 = K.R() * TAU, c = K.v(x, y, z, 0, 1, 0, 0, 0, 0.8);
  for (let i = 0; i <= n; i++) {
    const a = a0 + 0.25 + (i / n) * (TAU - 0.5);
    K.v(x + Math.cos(a) * r, y + 0.02, z + Math.sin(a) * r, Math.cos(a) * 0.2, 1, Math.sin(a) * 0.2, 0, 0, 1.1);
    if (i) K.otri(c, c + i, c + i + 1);
  }
}

function dock(X) {
  const d = X.D.decks[0], [x, z, hw, hd] = d.rect, y = d.y + 0.04, WY = X.ctx.WATER_Y;
  X.world(x, z, (K) => {
    // The new deck wraps the builder's plain one, so it looks the same with or without `bare`.
    const L = hw * 2 + 0.1, Wd = hd * 2 + 0.1, n = Math.round(L / 0.34);
    K.mat(COL.woodDark, 'wood'); bx(K, x, y - 0.22, z, L - 0.04, 0.36, Wd - 0.04);
    for (let i = 0; i < n; i++) { K.mat(K.vary(COL.woodLight, 0.1), 'wood'); K.box(x - L / 2 + ((i + 0.5) * L) / n, y - 0.03, z, L / n - 0.025, 0.07, Wd + K.rnd(-0.03, 0.03), { b: 0.012, grain: 2, skip: 'y' }); }
    K.mat(COL.white, 'wood');
    for (const s of [-1, 1]) K.box(x, y - 0.2, z + s * (Wd / 2), L + 0.1, 0.3, 0.1, { b: 0.02 });
    K.box(x - L / 2, y - 0.2, z, 0.1, 0.3, Wd + 0.1, { b: 0.02 });
    glaze(K, COL.jade); for (const s of [-1, 1]) bx(K, x, y - 0.2, z + s * (Wd / 2 + 0.055), L, 0.08, 0.01);
    // posts clad the old pilings
    const xs = [x - hw + 0.2, x - hw / 3, x + hw / 3, x + hw - 0.2];
    xs.forEach((px, i) => {
      for (const s of [-1, 1]) {
        const pz = z + s * (hd - 0.2), end = i === 0 || i === 3, w = end ? 0.5 : 0.3, h = end ? 1.25 : 1.0;
        K.mat(COL.woodDark, 'wood'); K.cyl(px, y - 4, pz, end ? 0.26 : 0.16, end ? 0.26 : 0.16, 3.8, 8, { top: false });
        K.mat(COL.white, 'wood'); K.box(px, y + h / 2 - 0.2, pz, w, h + 0.4, w, { b: 0.04, ao: 0.15 });
        glaze(K, COL.jade); K.box(px, y + h + 0.04, pz, w + 0.1, 0.1, w + 0.1, { b: 0.03 });
        if (end) { iron(K); K.cyl(px, y + h + 0.09, pz, 0.12, 0.05, 0.5, 8); globe(K, px, y + h + 0.85, pz, 0.22); }
        else finial(K, px, y + h + 0.09, pz, 0.7);
      }
    });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) railing(K, [xs[i] + 0.15, y, z + s * (hd - 0.2)], [xs[i + 1] - 0.15, y, z + s * (hd - 0.2)], 0.85, { scrolls: true });
    // the far end stays open for surfers
    K.push(xs[2], y + 0.55, z + hd - 0.1); lifeRing(K, 0, 0, 0.1, 0.3); K.pop();
    // flower boxes on the rails
    for (const s of [-1, 1]) for (const i of [0, 1]) {
      const mx = (xs[i] + xs[i + 1]) / 2, pz = z + s * (hd + 0.05);
      K.mat(COL.jadeDeep, 'wood'); K.box(mx, y + 0.7, pz, 1.6, 0.28, 0.32, { b: 0.02 });
      for (let k = -1; k <= 1; k++) X.flora.mound(mx + k * 0.52, y + 0.95, pz, 0.32, 0.24, 0.26, s > 0 ? 'blush' : 'sky');
    }
    // the angler's tackle
    const [ax, az] = AT.angler;
    K.push(ax + 0.6, y, az + 1.0); bucket(K, COL.jadeDeep); K.pop();
    K.push(ax + 1.3, y, az - 0.95); stool(K); K.pop();
    K.push(ax - 1.2, y, az - 0.9, -HP); castRod(K, 3); K.pop();
    dove(K, xs[1], y + 1.1, z + hd - 0.2, 2.2, 1.1);
    // stone landing
    stone(K, COL.stone, 'masonry'); K.box(x + hw + 0.3, y - 0.45, z, 0.8, 0.8, Wd + 1.6, { b: 0.04 });
    for (const s of [-1, 1]) { K.push(x + hw + 0.6, X.h(x + hw + 0.6, z + s * 2.6), z + s * 2.6); pier(K, 0, 0, 0.6, 1.0, 'ball'); K.pop(); }
  });
  for (const s of [-1, 1]) { X.A.rect(x, z + s * (hd - 0.15), hw, 0.15); X.circ(x + hw + 0.6, z + s * 2.6, 0.4); }
  X.paving.walk([[-44, 12], [-47.5, 12]], 1.6);

  // a moored rowboat
  const boat = solo((K) => rowboat(K, COL.jadeDeep), 5);
  const bxp = x - 1.5, bzp = z - hd - 1.3;
  boat.position.set(bxp, WY - 0.08, bzp); boat.rotation.y = HP + 0.15; boat.name = 'celadon-boat';
  X.ctx.part({ object: boat, update: (dt, t) => { boat.position.y = WY - 0.08 + Math.sin(t * 1.3) * 0.03; boat.rotation.z = Math.sin(t * 1.1) * 0.03; } });
  X.world(x, z, (K) => { K.mat(0xdcc08a, 'rope'); K.tube(sag([x + hw / 3, y + 0.3, z - hd + 0.2], [bxp + 1.5, WY + 0.45, bzp + 0.2], 0.2, 6), 0.02, 3); });
}

export function buildPond(X) {
  const WY = X.ctx.WATER_Y, F = X.F;
  // lawn right up to the stonework
  X.cells(CX - RX - 4, CZ - RZ - 4, CX + RX + 4, CZ + RZ + 4, (x, z, k) => { F.A[k + 1] = 0; F.A[k + 2] = 0; });

  const edge = (a, o = 0) => [CX + Math.cos(a) * (RX + o), CZ + Math.sin(a) * (RZ + o)];
  const atDock = (x, z) => x > -56 && Math.abs(z - 12) < 2.3;
  X.world(CX, CZ, (K) => {
    const N = 96;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU, [x, z] = edge(a, 0.35);
      if (atDock(x, z)) continue;
      const [x2, z2] = edge(a + TAU / N, 0.35), len = Math.hypot(x2 - x, z2 - z), ry = Math.atan2(-(z2 - z), x2 - x), mx = (x + x2) / 2, mz = (z + z2) / 2;
      K.push(mx, 0, mz, ry);
      K.mat(K.vary(COL.stoneDark, 0.06), 'masonry'); bx(K, 0, -1.1, 0, len + 0.06, 1.7, 0.7, { ao: 0.4, skip: 'yYxX' });
      K.mat(K.vary(COL.cream, 0.06), 'stone'); K.box(0, -0.2, 0, len - 0.03, 0.2, 0.95, { b: 0.04, skip: 'y' });
      K.pop();
    }
    // natural stones around the island
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU, r = IR - 0.1 + K.rnd(-0.2, 0.2);
      rock(K, IX + Math.cos(a) * r, -0.75, IZ + Math.sin(a) * r, K.rnd(0.7, 1.0), K.rnd(0.45, 0.65), K.rnd(0.6, 0.8), 0xb8b0a0, { ry: -a });
    }
    // lily beds
    const beds = [[-60, 4, 3.5], [-62, 20.5, 3.5], [-72, 20, 3], [-76, 6, 2.6], [-66, 1.5, 2.5], [-57, 17.5, 1.8]];
    for (const [bx2, bz, r] of beds) for (let i = 0; i < qn(r * 6); i++) {
      const a = K.R() * TAU, d = Math.sqrt(K.R()) * r, x = bx2 + Math.cos(a) * d, z = bz + Math.sin(a) * d;
      if (X.shore(x, z) > -0.8) continue;
      pad(K, x, WY + 0.03 + i * 0.001, z, K.rnd(0.3, 0.6));
      if (K.R() < 0.35) lotus(K, x, WY + 0.06, z, K.rnd(1.1, 1.6), K.pick([0xff8ab8, 0xffb0cc, 0xfff4f0, 0xc8a0ff]));
    }
  });
  X.deco(26, (i) => {
    const [x, z] = edge(X.R() * TAU, -X.rnd(1.5, 4));
    if (X.shore(x, z) < -1.2 && !(x > -60 && Math.abs(z - 12) < 5)) X.plant('lily', x, z, X.rnd(1.1, 1.7), { y: WY });
  });
  for (let i = 0; i < 7; i++) { const [x, z] = edge(0.6 + i * 0.85, -4.5); if (X.shore(x, z) < -2) X.water.koi(x, WY, z, i, 1.8, 1.0); }

  // island planting, clear of the stump
  X.tree('willow', IX - 2.4, IZ - 1.6, 0.7, { force: true, variant: 0 });
  for (const [a, k] of [[0.6, 'flowers'], [1.6, 'flowers'], [2.6, 'fern'], [4.6, 'flowers'], [5.6, 'fern']]) X.plant(k, IX + Math.cos(a) * 2.8, IZ + Math.sin(a) * 2.8, 1, { tint: 3 });
  for (let i = 0; i < 8; i++) { const a = i * 0.8; X.plant('reeds', IX + Math.cos(a) * (IR + 0.6), IZ + Math.sin(a) * (IR + 0.6), 1, { y: WY - 0.1 }); }

  dock(X);

  // willows around the bank
  for (const a of [0.95, 2.0, 2.45, 3.85, 4.5, 5.3]) {
    const [x, z] = edge(a, 3.6);
    if (X.tree('willow', x, z, X.rnd(0.85, 1.05), { variant: Math.round(a * 3) % 2, ok: { shore: 1.5, pave: 1, edge: -1 } })) {
      for (let k = 0; k < 3; k++) X.plant(k ? 'flowers' : 'fern', x + X.rnd(-2, 2), z + X.rnd(-2, 2), 1, { tint: 3 });
    }
  }
  // iris and reed clumps along the edge
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * TAU, [x, z] = edge(a, 1.7);
    if (fbm(x * 0.2, z * 0.2, 2) < 0.47 || atDock(x + 3, z) || !X.ok(x, z, 0.4, { shore: 0.5 })) continue;
    X.flora.mound(x, X.h(x, z) + 0.15, z, 0.6, 0.45, 0.6, i % 20 < 10 ? 'sky' : 'wisteria', { fill: 0.8 });
    const [rx, rz] = edge(a + 0.02, -0.6);
    if (i % 3 === 0) X.plant('reeds', rx, rz, 1.1, { y: WY - 0.1 });
  }
  // benches and lamps facing the water
  for (const a of [0.42, -0.42, 1.2, 2.25, 4.55]) { const [x, z] = edge(a, 2.8); bench(X, x, z, face(x, z, CX, CZ)); }
  for (const a of [0.28, -0.28, 1.35, 2.75, 4.0, 5.2]) { const [x, z] = edge(a, 2.0); lamp(X, x, z, 0, 0, null); }
  // a quiet nook for the Dewdrop Lily
  const [lx, lz] = AT.blooms[2];
  for (let i = 0; i < 7; i++) { const a = 2.2 + i * 0.32; X.plant('flowers', lx + Math.cos(a) * 2.6, lz + Math.sin(a) * 2.6, 1.1, { tint: 0 }); }
  X.reserve(lx, lz, 4);
  roundBed(X, -50, 2, 1.5, 'sky', 'flowers');
  X.life.push([CX, CZ, 16]);
}
