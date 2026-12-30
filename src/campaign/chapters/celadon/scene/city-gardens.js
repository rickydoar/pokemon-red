import { crate, barrel, wateringCan, cart } from '../../../../hd/town/props.js';
import { festoon, flowerCart, produceStack } from '../../../../hd/world/regions/viridian/props.js';
import { MARK } from '../layout/city.js';
import { COL, SCHEMES, WILD, TAU, HP, face, arc, iron, gold, stone, glaze, finial } from './city-kit.js';
import { COURT } from './city-paving.js';
import { lamp, bench, urn, planter, trough, roundBed, topiary, hedge, pier, arch, pergola, bannerPole, pennants, sundial, armillary, birdBath, bikeRack, steps, menuBoard, exedra } from './city-props.js';

// Streets, squares and gardens of Celadon City.

const [PX, PZ] = MARK.plaza;
const polar = (cx, cz, r, a) => [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
const toward = (x, z, tx, tz) => face(x, z, tx, tz);

/** Formal parterre: four low box-edged quarters of flowers around a centre. */
function parterre(X, cx, cz, hw, hd, a, b, mid) {
  const g = 1.3, F = X.flora;
  X.paint('sand', cx - hw - 2, cz - hd - 2, cx + hw + 2, cz + hd + 2, (x, z) => Math.max(Math.abs(x - cx) - hw, Math.abs(z - cz) - hd), 1, 0.5);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x0 = cx + sx * g, x1 = cx + sx * hw, z0 = cz + sz * g, z1 = cz + sz * hd, cut = Math.min(1.4, (Math.min(hw, hd) - g) * 0.6), rc = g + cut;
    const a0 = Math.asin(g / rc), inner = [];
    for (let i = 0; i <= 6; i++) { const a = HP - a0 - ((HP - 2 * a0) * i) / 6; inner.push([cx + sx * Math.cos(a) * rc, cz + sz * Math.sin(a) * rc]); }
    const outline = [[x1, z0], [x1, z1], [x0, z1], ...inner, [x1, z0]];
    F.hedge(outline, { h: 0.42, w: 0.2, pal: 2, size: 0.3 });
    const s = sx * sz > 0 ? a : b;
    for (let u = g + 0.6; u < hw - 0.4; u += 0.75) for (let v = g + 0.6; v < hd - 0.4; v += 0.75) {
      if (Math.hypot(u, v) < g + cut + 0.6) continue;
      const x = cx + sx * u + X.rnd(-0.1, 0.1), z = cz + sz * v + X.rnd(-0.1, 0.1);
      F.mound(x, X.h(x, z) + 0.12, z, 0.48, 0.32, 0.48, s, { fill: 1.2 });
    }
    topiary(X, cx + sx * (hw - 0.1), cz + sz * (hd - 0.1), 'cone', 0.75, true);
  }
  mid?.(cx, cz);
  for (let u = -hw; u <= hw; u += 2) for (let v = -hd; v <= hd; v += 2) X.take(cx + u, cz + v, 1.8);
  X.life.push([cx, cz, Math.max(hw, hd)]);
}

/** Loose grove of trees with shrubs and wildflowers. */
function grove(X, cx, cz, r, n, kinds = ['tree', 'blossom', 'birch'], fl = 2) {
  let made = 0;
  for (let i = 0; i < n * 6 && made < n; i++) {
    const [x, z] = polar(cx, cz, r * Math.sqrt(X.R()), X.R() * TAU);
    if (!X.occ.free(x, z, 2.2)) continue;
    if (X.tree(kinds[made % kinds.length], x, z, X.rnd(0.75, 1.05))) {
      made++;
      for (let k = 0; k < 2; k++) { const [bx, bz] = polar(x, z, 1.8, X.R() * TAU); if (X.ok(bx, bz, 0.6)) { X.plant('bush', bx, bz, X.rnd(0.6, 0.9)); X.take(bx, bz, 0.6); } }
    }
  }
  meadow(X, cx, cz, r + 2, Math.round(n * 3), fl);
}
function meadow(X, cx, cz, r, n, fl = 2) {
  X.deco(n, (i) => {
    const [x, z] = polar(cx, cz, r * Math.sqrt(X.R()), X.R() * TAU);
    if (X.ok(x, z, 0.4)) X.plant('flowers', x, z, X.rnd(0.8, 1.2), { tint: i % 3 ? fl : 0 });
  });
}

/** Lines both sides of a straight street with trees, lamps and benches. */
function avenue(X, a, b, w, { every = 9, kinds = ['tree'], s = 0.8, start = 3, sides = [-1, 1], fl = 'rose', off = 1.6, benches = true, variant = 2 } = {}) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
  let i = 0;
  for (let d = start; d < len - 1; d += every, i++) for (const k of sides) {
    const nx = -dz * k, nz = dx * k, at = (t, o) => [a[0] + dx * t + nx * (w + o), a[1] + dz * t + nz * (w + o)];
    const [tx, tz] = at(d, off), kind = kinds[i % kinds.length];
    if (X.tree(kind, tx, tz, s, { variant: kind === 'tree' ? variant : 1, fit: 0.6, ok: { house: 2.2, pave: 0.6 } })) {
      X.world(tx, tz, (K) => { stone(K, COL.stone); K.lathe(tx, X.h(tx, tz) - 0.2, tz, [[1.0, 0, 0.8], [1.0, 0.38], [0.82, 0.4], [0.8, 0.3, 0.7]], 14); });
      for (let j = 0; j < 6; j++) { const [fx, fz] = polar(tx, tz, 0.62, (j / 6) * TAU); X.flora.mound(fx, X.h(fx, fz) + 0.22, fz, 0.32, 0.24, 0.32, fl); }
    }
    const m = d + every / 2; if (m > len - 1) continue;
    const ry = face(0, 0, -nx, -nz);
    if ((i + (k > 0 ? 1 : 0)) % 2 === 0) lamp(X, ...at(m, 0.7), ry + HP, 1, fl);
    else if (benches) bench(X, ...at(m, 1.0), ry);
  }
}

function plaza(X) {
  X.paving.round(PX, PZ, 14.2, COURT.plaza, 5.2);
  // four quarters of the rim, between the boulevard and the mansion axis
  for (let q = 0; q < 4; q++) {
    const a0 = q * HP, south = q < 2, mid = a0 + HP / 2;
    const from = a0 + (q % 2 ? 0.36 : 0.4), to = a0 + HP - (q % 2 ? 0.4 : 0.36);
    // curved flower border hugging the rim
    const fl = ['rose', 'lilac', 'blush', 'sky'][q];
    const rim = arc(PX, PZ, 15.3, from, to, 0.8).filter(([x, z]) => X.kept.free(x, z, 0.6) && X.pave(x, z) > 0.7);
    for (const [x, z] of rim) X.flora.mound(x, X.h(x, z) + 0.15, z, 0.6, 0.42, 0.6, fl);
    const back = arc(PX, PZ, 16.4, from + 0.04, to - 0.04, 1).filter(([x, z]) => X.kept.free(x, z, 0.8) && X.pave(x, z) > 1);
    if (back.length > 3) hedge(X, back, { h: 0.9, w: 0.35, bloom: 'ivory', nb: 0.06 });
    // lamps and urns at the mouths
    for (const a of [from - 0.06, to + 0.06]) { const [x, z] = polar(PX, PZ, 15.2, a); if (X.kept.free(x, z, 0.3)) lamp(X, x, z, toward(x, z, PX, PZ) + HP, 2, fl, true); }
    for (const a of [mid - 0.2, mid + 0.2]) { const [x, z] = polar(PX, PZ, 13.2, a); if (X.kept.free(x, z, 0.2)) bench(X, x, z, toward(x, z, PX, PZ), true); }
    const [ux, uz] = polar(PX, PZ, 13.3, mid);
    if (X.kept.free(ux, uz, 0.3)) urn(X, ux, uz, south ? 'spiral' : 'flowers', fl, 1.3, true);
    // a blossom tree in each corner behind
    const [tx, tz] = polar(PX, PZ, 20.5, mid);
    X.tree('blossom', tx, tz, 0.95, { variant: 1 });
    for (const o of [-0.28, 0.28]) { const [cx, cz] = polar(PX, PZ, 19, mid + o); topiary(X, cx, cz, 'cypress', 0.9); }
    for (const o of [-0.14, 0.14]) { const [fx, fz] = polar(PX, PZ, 18.2, mid + o); if (X.ok(fx, fz, 1)) X.flora.bed(fx, fz, 1.3, 1.3, fl, { inner: 'ivory' }); }
  }
  // banners on the diagonals
  [0, 1, 2, 3].forEach((q) => {
    const [x, z] = polar(PX, PZ, 17.6, q * HP + HP / 2);
    bannerPole(X, x, z, toward(x, z, PX, PZ), [COL.jadeDeep, 0xd8608a, 0x7a68c8, 0x4a88c8][q], 7);
  });
  // pennants across the boulevard
  for (const [x, w] of [[13, 3.6], [27, 3.6], [-50, 3.2]]) {
    const a = [x, -10 - w - 0.6], b = [x, -10 + w + 0.6];
    if (!X.ok(...a, 0.4, { pave: -0.2 }) || !X.ok(...b, 0.4, { pave: -0.2 })) continue;
    bannerPole(X, ...a, 0, COL.jadeDeep, 6.5, true); bannerPole(X, ...b, Math.PI, 0xd8608a, 6.5, true);
    pennants(X, [a[0], X.h(...a) + 6.4, a[1]], [b[0], X.h(...b) + 6.4, b[1]], 0.9);
  }
  X.life.push([PX, PZ, 16]);
}

function streets(X) {
  const P = X.paving;
  P.inlay([42, -10], [-5, -10]); P.inlay([-35, -10], [-84, -10]); P.inlay([-20, -25], [-20, -36]); P.inlay([-64, -14], [-64, -32]);
  P.inlay([-42, 32], [30, 32]); P.inlay([-42, -6], [-42, 28]); P.inlay([0, -6], [0, 28]); P.inlay([-82, -28], [30, -28]);

  avenue(X, [12, -10], [40, -10], 3.6, { every: 8.5, start: 5, kinds: ['tree', 'blossom'], fl: 'rose' });
  avenue(X, [-36, -10], [-84, -10], 3.2, { every: 8.5, start: 10.5, kinds: ['blossom', 'tree'], fl: 'blush' });
  avenue(X, [-42, -6], [-42, 28], 2.6, { every: 8, start: 3, kinds: ['tree'], sides: [-1], fl: 'lilac', s: 0.75 });
  avenue(X, [0, -6], [0, 28], 2.6, { every: 8, start: 3, kinds: ['tree'], fl: 'sun', s: 0.75 });
  avenue(X, [32, -6], [32, 28], 2.2, { every: 8, start: 2, kinds: ['birch', 'tree'], sides: [-1], fl: 'sky', s: 0.8, benches: false });
  avenue(X, [-42, 32], [4, 32], 3, { every: 9, start: 2, kinds: ['tree', 'blossom'], sides: [1], fl: 'coral', s: 0.75 });
  avenue(X, [-82, -28], [30, -28], 2.6, { every: 10, start: 2, kinds: ['tree'], sides: [-1], fl: 'ivory', s: 0.75, off: 1.8 });
  // mansion approach
  for (const k of [-1, 1]) {
    bannerPole(X, PX + k * 4.2, -33.2, 0, COL.jadeDeep, 6, true);
    urn(X, PX + k * 4, -24.2, 'tier', 'rose', 1.1);
  }
  // department store approach
  for (const k of [-1, 1]) { bannerPole(X, -64 + k * 4.6, -23.8, 0, 0x3a8a78, 6.5, true); planter(X, -64 + k * 4.6, -15, 'standard', 'rose', 1.1, true); }
}

function fountainCourt(X, s, fl, fl2) {
  const { x, z } = s;
  X.paving.round(x, z, 5.2, COURT.round, s.r);
  for (let q = 0; q < 4; q++) {
    const a = q * HP + HP / 2;
    const [bx, bz] = polar(x, z, 4.5, a);
    bench(X, bx, bz, toward(bx, bz, x, z), true);
    const pts = arc(x, z, 6.0, a - 0.5, a + 0.5, 0.8).filter(([px, pz]) => X.ok(px, pz, 0.3, { pave: 0.3 }));
    if (pts.length > 2) { X.flora.border(pts, q % 2 ? fl : fl2, { w: 0.55, h: 0.45 }); X.reserve(...polar(x, z, 6, a), 1); }
    const [tx, tz] = polar(x, z, 7.6, a);
    topiary(X, tx, tz, q % 2 ? 'cone' : 'tier', 0.9);
  }
  X.take(x, z, 5);
  X.life.push([x, z, 7]);
}

function blocks(X) {
  const small = X.D.solids.filter((s) => s.kind === 'fountain_s');
  // A: the west fountain court, with the flower bed the coins lie beside
  fountainCourt(X, small[0], 'rose', 'ivory');
  X.flora.border([[-72.5, -22.2], [-71, -21.6], [-69.6, -21.4]], 'sun', { w: 0.5 });
  X.flora.border([[-81.5, -23], [-81.5, -17]], 'blush');
  X.tree('blossom', -81.8, -20.5, 0.8, { variant: 1 });

  // B: a knot garden south of the shopper
  parterre(X, -52.5, -18.2, 5.6, 3.4, 'coral', 'lilac', (x, z) => sundial(X, x, z));

  // E: the perfumer's herb garden
  X.paving.walk([[8, -13], [8, -18.5]], 1.6);
  for (let i = 0; i < 4; i++) {
    const z = -23.5 + i * 2.1;
    X.flora.border([[12.5, z], [17.5, z]], ['wisteria', 'sun', 'ivory', 'blush'][i], { w: 0.45, h: 0.4 });
    X.reserve(15, z, 0.5);
  }
  X.flora.border([[4, -23.8], [11, -23.8]], 'rose');
  topiary(X, 4.2, -21.5, 'tier', 0.9);
  X.put(11.6, -22.6, 0.5, (K) => wateringCan(K, COL.jadeDeep));
  X.life.push([14, -20, 6]);

  // F: the promenade garden by the gate
  X.paving.walk([[32, -28], [37, -24], [37, -19]], 1.2);
  roundBed(X, 29.5, -19, 2.2, 'sky', 'obelisk');
  bench(X, 39.6, -21.5, -HP);
  topiary(X, 40, -25, 'cypress', 1); topiary(X, 28, -23.5, 'cone', 0.9);
  X.flora.border([[25.8, -23], [25.8, -16]], 'sky', { alt: 'ivory' });

  // G: lawns behind the Game Corner
  X.flora.border([[-31, 9.2], [-9, 9.2]], 'red', { alt: 'ivory', w: 0.5 });
  roundBed(X, -12, 6.3, 1.8, 'lilac', 'flowers');
  roundBed(X, -34.5, 4, 1.8, 'sun', 'cone');
  X.tree('blossom', -7, 5, 0.8, { variant: 1 });
  // forecourt of the Game Corner
  X.flora.border([[-15.5, 23.2], [-10.5, 23.2]], 'red'); planter(X, -15.5, 27, 'ball', 'red'); planter(X, -10.5, 27, 'ball', 'red');
  X.flora.border([[-29.5, 23.2], [-24.5, 23.2]], 'red'); topiary(X, -34, 25, 'tier', 1);
  X.flora.border([[-37.5, 12], [-37.5, 26]], 'lilac', { alt: 'blush' });
  X.flora.border([[-4.6, 12], [-4.6, 25]], 'sun', { alt: 'coral' });
  bikeRack(X, -34.5, 16, HP, 3);
  X.put(-34.5, 20.5, 0.3, (K) => flowerCart(K), { box: [1.1, 0.7] });

  // H: the east fountain court and a wisteria walk
  fountainCourt(X, small[1], 'blush', 'sun');
  pergola(X, 20.5, 6.5, 0, 9, 3, 'wisteria');
  X.paving.walk([[15, -1], [16, 6.5], [26, 6.5], [30, 6.5]], 1.1);
  X.paving.walk([[11, -6.5], [11, -5]], 1.4);
  X.paving.walk([[2.5, -1], [6.5, -1]], 1.4);
  X.flora.border([[17, 9.4], [24, 9.4]], 'lilac');
  X.tree('tree', 21, -2.5, 0.85, { variant: 0 });
  X.flora.bed(23.5, 0.5, 1.6, 1.2, 'sun', { inner: 'coral' });

  // I: café terrace
  X.paving.rect(16, 25.3, 7.6, 3.9, COURT.terrace);
  for (const x of [7.6, 24.4]) { planter(X, x, 23, 'standard', 'coral', 1, true); planter(X, x, 27.6, 'standard', 'coral', 1, true); }
  X.world(16, 25, (K) => {
    const posts = [[8.6, 28.6], [23.4, 28.6], [8.6, 22.2], [23.4, 22.2]].map(([x, z]) => [x, X.h(x, z), z]);
    for (const [x, y, z] of posts) { iron(K); K.cyl(x, y - 0.2, z, 0.06, 0.045, 3.8, 6); finial(K, x, y + 3.6, z, 0.8); }
    const up = ([x, y, z]) => [x, y + 3.5, z];
    festoon(K, up(posts[0]), up(posts[1]), 0.7); festoon(K, up(posts[0]), up(posts[3]), 0.8); festoon(K, up(posts[1]), up(posts[2]), 0.8);
    festoon(K, up(posts[0]), up(posts[2]), 0.4); festoon(K, up(posts[1]), up(posts[3]), 0.4);
  });
  for (const [x, z] of [[8.6, 28.6], [23.4, 28.6], [8.6, 22.2], [23.4, 22.2]]) X.circ(x, z, 0.15);
  menuBoard(X, 18.5, 28.2, 0.2, 'CAFÉ');
  trough(X, 13, 22.3, 0, 2.2, 'coral', true); trough(X, 19.5, 22.3, 0, 2.2, 'sun', true);
  X.tree('tree', 27, 16, 0.85, { variant: 0 }); X.tree('blossom', 6, 16, 0.75, { variant: 1 });

  // J: the strip north of Erika's garden
  X.flora.border([[-30, 41.6], [-2, 41.6]], 'blush', { alt: 'lilac', w: 0.55 });
  for (let x = -28; x <= -4; x += 8) topiary(X, x, 40.2, 'ball', 0.8);
}

function erikaGarden(X) {
  const F = X.flora;
  for (const s of X.D.solids) {
    if (s.kind !== 'hedge') continue;
    const long = s.hw > s.hd, a = long ? [s.x - s.hw + 0.5, s.z] : [s.x, s.z - s.hd + 0.5], b = long ? [s.x + s.hw - 0.5, s.z] : [s.x, s.z + s.hd - 0.5];
    hedge(X, [a, b], { h: 2.3, w: (long ? s.hd : s.hw) - 0.05, pal: 2, bloom: 'blush', nb: 0.07, solid: false, size: 0.6 });
    // stone footing and clipped finials along the top
    X.world(s.x, s.z, (K) => { stone(K, COL.stone, 'masonry'); K.box(s.x, X.h(s.x, s.z) + 0.05, s.z, s.hw * 2 + 0.1, 0.7, s.hd * 2 + 0.1, { b: 0.04, ao: 0.2, skip: 'y' }); });
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(len / 7);
    for (let i = 0; i <= n; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n;
      if (!long && i === 0) continue;
      F.ball(x, X.h(x, z) + 2.75, z, 0.62, { pal: 5, bias: 0.08 });
    }
  }
  // rose arches over the two entrances
  for (const x of [-41.3, 1.3]) arch(X, x, 68, HP, 2.9, x < 0 ? 'rose' : 'red', 2.6);
  // an arbour over the path to the gym door
  arch(X, -20, 64.6, 0, 3.0, 'blush', 2.7);

  // west: rose garden around the hidden bush
  for (let i = 0; i < 3; i++) {
    const a0 = i * (TAU / 3) + 0.3;
    F.border(arc(-36, 50, 3.2, a0, a0 + 1.5, 0.7), ['red', 'rose', 'blush'][i], { w: 0.5, h: 0.5 });
  }
  F.border([[-39.4, 55], [-39.4, 62.5]], 'sun', { alt: 'coral', w: 0.55, h: 0.5 });
  F.border([[-31, 49], [-31, 59]], 'lilac', { alt: 'ivory', w: 0.55, h: 0.5 });
  birdBath(X, -35, 57.5);
  X.tree('blossom', -36.5, 61.5, 0.75, { variant: 1, force: true });
  X.put(-33.2, 63.6, 0.8, (K) => wateringCan(K, 0xe87a8a));
  // east: a mirrored parterre
  parterre(X, -5, 54, 3.8, 6.5, 'sky', 'blush', (x, z) => armillary(X, x, z));
  // borders before the gym
  F.border([[-28.5, 61.6], [-24, 61.6]], 'red', { w: 0.5 });
  F.border([[-16, 61.6], [-11.5, 61.6]], 'red', { w: 0.5 });
  F.border([[-28, 46.2], [-12, 46.2]], 'wisteria', { w: 0.5 });
  urn(X, -25, 64, 'flowers', 'ivory', 1, true); urn(X, -15, 64, 'flowers', 'ivory', 1, true);
  // south border
  F.border([[-39, 71], [-1, 71]], 'rose', { alt: 'sun', w: 0.5, h: 0.45 });
  bench(X, -30, 64.6, 0, true); bench(X, -3, 64.6, 0, true);
  X.life.push([-35, 56, 8], [-5, 56, 8], [-20, 64, 8]);
}

function hotelGrounds(X) {
  // north lawn: a formal garden with an exedra
  X.paving.walk([[8, 41], [16, 41]], 1.1);
  X.paving.round(20, 41, 3.6, COURT.round, 0.8);
  armillary(X, 20, 41);
  exedra(X, 20, 41, 3.9, -1.0, 1.0);
  X.flora.border(arc(20, 41, 4.8, -1.2, 1.2, 0.8), 'lilac', { w: 0.5 });
  X.flora.border(arc(20, 41, 4.6, 1.9, 2.7, 0.8), 'ivory'); X.flora.border(arc(20, 41, 4.6, 3.6, 4.4, 0.8), 'ivory');
  for (const [x, z] of [[11, 38.6], [11, 43.4]]) topiary(X, x, z, 'cone', 0.9);
  grove(X, 33, 44, 6, 4, ['tree', 'blossom', 'birch'], 4);
  for (const z of [48, 52, 56]) topiary(X, 30.2, z, 'cypress', 1);
  for (const z of [49, 55]) topiary(X, 10, z, 'spiral', 0.9);
  // forecourt
  for (const k of [-1, 1]) { urn(X, 20 + k * 3, 61, 'flowers', 'lilac', 1.2, true); lamp(X, 20 + k * 3, 65, 0, 1, 'lilac', true); }
  roundBed(X, 12, 63, 2, 'lilac', 'urn');
  roundBed(X, 28, 63, 2, 'blush', 'urn');
  grove(X, 34, 60, 4, 2, ['blossom', 'tree'], 7);
  X.flora.border([[9, 72], [26, 72]], 'lilac', { alt: 'ivory' });
}

function southWest(X) {
  // boutique garden
  for (const k of [-1, 1]) { planter(X, -64 + k * 3, 55.6, 'standard', 'blush', 1, true); }
  X.flora.border([[-60, 55.4], [-50, 55.4]], 'blush', { alt: 'ivory' });
  X.flora.border([[-60, 48.8], [-50, 48.8]], 'rose', { alt: 'blush' });
  lamp(X, -55, 49.2, 0, 1, 'blush');
  X.tree('blossom', -53, 61, 0.9, { variant: 1 });
  bench(X, -53, 64.5, -0.6);
  grove(X, -76, 66, 7, 5, ['tree', 'blossom', 'tree'], 2);
  grove(X, -56, 71.5, 5, 2, ['birch', 'blossom'], 7);
  X.flora.bed(-72.5, 58, 1.6, 2.4, 'blush', { inner: 'ivory' });
  meadow(X, -60, 42, 8, 14, 1);
  X.tree('tree', -62, 43, 0.9); X.tree('blossom', -52, 44, 0.8, { variant: 1 });
}

function northSide(X) {
  // mansion forecourt: mirrored parterres and an iron fence
  for (const k of [-1, 1]) {
    const cx = -20 + k * 7.5;
    X.flora.hedge([[cx - 2.6, -35.6], [cx + 2.6, -35.6], [cx + 2.6, -32.4], [cx - 2.6, -32.4], [cx - 2.6, -35.6]], { h: 0.45, w: 0.22, size: 0.3 });
    X.flora.bed(cx, -34, 2.1, 1.1, 'ivory', { inner: 'rose', h: 0.4 });
    X.rect(cx, -34, 2.7, 1.7);
    topiary(X, -20 + k * 12.5, -40, 'cypress', 1.1); topiary(X, -20 + k * 12.5, -46, 'cypress', 1.1);
  }
  // behind the mansion: an orchard-like screen that hides the tea garden
  for (const [x, z, k] of [[-28, -56, 'tree'], [-20, -58, 'tree'], [-12, -56, 'blossom'], [-6, -60, 'tree'], [-26, -62, 'birch'], [-14, -62.5, 'tree'], [-44, -58, 'tree'], [-46, -50, 'blossom']]) X.tree(k, x, z, X.rnd(0.95, 1.2));
  for (let x = -31; x <= -6; x += 2.2) X.plant('bush', x, -64.8 + X.rnd(-0.5, 0.5), X.rnd(1.5, 2.1), { variant: 1 });
  for (let x = -50; x <= -41; x += 2.2) X.plant('bush', x, -64.8 + X.rnd(-0.5, 0.5), X.rnd(1.5, 2.1), { variant: 1 });
  meadow(X, -20, -56, 10, 12, 3);

  // between the store and the mansion
  X.paving.round(-40.5, -42, 3.2, COURT.gravel);
  steps(X, [[-40.5, -31], [-40.5, -38.5]]);
  X.lane([[-40.5, -31], [-40.5, -40], [-38, -52], [-36, -62]], 1.5);
  birdBath(X, -40.5, -42);
  bench(X, -44.2, -42, HP, true); bench(X, -36.8, -42, -HP, true);
  X.flora.border(arc(-40.5, -42, 5.2, -2.9, -2.0, 0.8), 'sky'); X.flora.border(arc(-40.5, -42, 5.2, -1.1, -0.3, 0.8), 'sky');
  X.flora.border(arc(-40.5, -42, 5.2, 0.3, 1.2, 0.8), 'ivory'); X.flora.border(arc(-40.5, -42, 5.2, 1.95, 2.85, 0.8), 'ivory');

  // deliveries behind the store
  X.lane([[-84, -31], [-84, -56], [-68, -57]], 1.4);
  X.put(-60, -55, 0.3, (K) => produceStack(K), { r: 1 });
  X.put(-58, -57.5, 1.2, (K) => cart(K), { box: [1.2, 0.9] });
  X.put(-72, -54, 0.2, (K) => { crate(K, 1); K.push(1.1, 0, 0.2, 0.4); crate(K, 0.8); K.pop(); K.push(0.1, 1, 0, 0.3); crate(K, 0.7); K.pop(); }, { r: 1 });
  X.put(-74, -55.5, 0, (K) => { barrel(K); K.push(0.8, 0, 0.3); barrel(K, 0.9); K.pop(); }, { r: 0.8 });
  grove(X, -84, -44, 4, 3, ['tree', 'birch'], 1);
  grove(X, -66, -63, 8, 3, ['tree'], 0);

  // north-east villas
  for (const x of [10, 32]) for (const k of [-1, 1]) planter(X, x + k * 3.2, -54.6, 'ball', 'rose', 0.8, true);
  X.tree('blossom', 21, -60, 0.9, { variant: 1 });
  X.flora.border([[18, -56], [24, -56]], 'coral', { alt: 'sun' });
  parterre(X, 8.5, -41, 3.6, 5.5, 'sun', 'rose', (x, z) => { X.put(x, z, 0, (K) => { const y = pier(K, 0, 0, 0.8, 1.2, null); glaze(K, COL.jade); K.lathe(0, y, 0, [[0.3, 0], [0.15, 0.2], [0.12, 0.6], [0.3, 0.8], [0, 0.82]], 10); gold(K); K.ball(0, y + 1.1, 0, 0.3, 0.3, 0.3, 12, 8); }, { r: 0.6 }); });
  grove(X, 35, -40, 5, 3, ['tree', 'blossom'], 5);
  X.flora.border([[16, -44.5], [28, -44.5]], 'coral', { alt: 'ivory' });
}

/** Fills whatever lawn is left with small groups. */
function fill(X) {
  let n = 0;
  for (let i = 0; i < 900 && n < 26; i++) {
    const x = X.rnd(-88, 40), z = X.rnd(-64, 74);
    if (!X.ok(x, z, 3.2, { house: 3, pave: 1.5, shore: 4, road: 2 })) continue;
    const fl = SCHEMES[n % SCHEMES.length];
    if (n % 3 === 0) { X.flora.bed(x, z, 1.8, 1.4, fl, { inner: 'ivory' }); X.take(x, z, 2); }
    else if (n % 3 === 1) { X.tree(n % 2 ? 'blossom' : 'tree', x, z, X.rnd(0.75, 0.95)); meadow(X, x, z, 3, 5, WILD[fl]); }
    else { for (let k = 0; k < 3; k++) { const [bx, bz] = polar(x, z, 1, k * 2.1); X.flora.mound(bx, X.h(bx, bz) + 0.4, bz, 0.9, 0.75, 0.9, fl, { fill: 0.6 }); } X.circ(x, z, 1.3); }
    n++;
  }
}

export function buildGardens(X) {
  plaza(X);
  erikaGarden(X);
  blocks(X);
  northSide(X);
  hotelGrounds(X);
  southWest(X);
  streets(X);
  X.fillLawns = () => fill(X);
}
