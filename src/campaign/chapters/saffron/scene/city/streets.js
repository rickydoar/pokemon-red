import { rng } from '../../../../../core.js';
import { sign } from '../../../../../hd/world/civic/common.js';
import { AT, FOUNTAIN } from '../../layout/city.js';
import { ST } from './facade.js';
import { FESTIVE_BANNERS } from './banners.js';
import { C, FX, CFX, HP, PI, TAU, HI, blk, soft, face, BLOOMS, FESTIVE } from './util.js';
import { streetLamp, bench, planter, planterFlowers, treeBed, grate, bollard, postBox, vending, awning, mast, cafeTable, litter, bunting, balloons, hangingBanner, blooms, rocketCrate, clockFace, shrub } from './props.js';

// Lamps, trees, benches and shopfronts along the avenues and around the plaza.

/** Placement helpers that add the prop, its collider and its festival dressing together. */
export function dresser(X) {
  const B = X.base, F = X.free, H = X.held;
  let n = 0;
  const ok = (x, z, r) => X.clear(x, z, r);
  const D = {
    lamp(x, z, ry = 0, o = {}) {
      if (!o.force && !ok(x, z, 0.6)) return false;
      B.at(x, z, ry, (K) => streetLamp(K, o)); X.circ(x, z, 0.25); X.take(x, z, 1);
      const i = n++;
      const h = o.h ?? 4.4, y = h - 0.9;
      X.anchors.lamps.push([x, z, o.single ? h + 0.5 : h]);
      // pennants hang from the lamps in both states
      F.at(x, z, ry + HP, (K, L) => { K.mat(C.brass, 'plain', FX.gloss); K.rod([0, y, 0], [0, y, 0.75], 0.025, 0.025, 4); K.push(0, 0, 0.42, HP); hangingBanner(L, 0, y, 0, 0.55, 1.4, FESTIVE_BANNERS[i % 4]); K.pop(); });
      if (i % 2 === 0) H.at(x, z, ry + HP, (K, L) => { K.mat(0x2a2a30); K.rod([0, y, 0], [0, y, 0.75], 0.025, 0.025, 4); K.push(0, 0, 0.42, HP); hangingBanner(L, 0, y, 0, 0.55, 1.4, 'rocket'); K.pop(); });
      return true;
    },
    tree(x, z, s = 0.72, o = {}) {
      if (!o.force && !ok(x, z, 1.3)) return false;
      const kind = o.kind || 'ginkgo';
      if (o.bed) {
        const r = o.bed;
        B.at(x, z, 0, (K) => treeBed(K, r)); X.circ(x, z, r); X.tree(kind, x, z, s, { y: 0.5 });
        const cols = BLOOMS[n++ % 4];
        for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; blooms(F.K, x + Math.cos(a) * (r - 0.5), 0.62, z + Math.sin(a) * (r - 0.5), 0.35, 0.12, 0.35, 5, cols, 0.13); }
        X.take(x, z, r + 0.8);
      } else {
        B.at(x, z, 0, (K) => grate(K)); X.circ(x, z, 0.4); X.tree(kind, x, z, s); X.take(x, z, 1.6);
      }
      litter(X.near.K, x, z, 3.2, 40);
      return true;
    },
    bench(x, z, ry, o = {}) {
      if (!o.force && !ok(x, z, 1.1)) return false;
      B.at(x, z, ry, (K) => bench(K)); X.rect(x, z, 1.0, 0.35, ry); X.take(x, z, 1.3);
      if (o.mow) X.mow(x, z, 1, 0.4, ry);
      return true;
    },
    planter(x, z, ry, w = 2.4, d = 1, o = {}) {
      if (!o.force && !ok(x, z, Math.max(w, d) / 2)) return false;
      B.at(x, z, ry, (K) => planter(K, w, d, o)); X.rect(x, z, w / 2, d / 2, ry); X.take(x, z, w / 2 + 0.3);
      const cols = BLOOMS[n++ % 4];
      F.at(x, z, ry, (K) => planterFlowers(K, w, d, o.h ?? 0.55, cols));
      return true;
    },
    prop(x, z, ry, r, fn, o = {}) {
      if (!o.force && !ok(x, z, r + 0.3)) return false;
      B.at(x, z, ry, fn);
      if (o.box) X.rect(x, z, o.box[0], o.box[1], ry); else if (r > 0) X.circ(x, z, r);
      X.take(x, z, r + 0.5); return true;
    },
    /** Shared footprint: crates under occupation, a flower cart afterward. */
    cache(x, z, ry = 0) {
      if (!ok(x, z, 1.2)) return false;
      X.rect(x, z, 1.1, 0.6, ry); X.take(x, z, 1.6);
      const i = n++;
      H.at(x, z, ry, (K) => { rocketCrate(K, -0.5, 0, 0, 1.0, 0.1); rocketCrate(K, 0.55, 0, 0.05, 0.9, -0.15); rocketCrate(K, -0.4, 0.85, 0, 0.75, 0.5); });
      F.at(x, z, ry, (K, L) => {
        K.mat(0x6a9a8a, 'planks'); soft(K, 0, 0.3, 0, 2.1, 0.5, 1.0, 0.03);
        K.mat(C.woodDark, 'wood'); for (const s of [-1, 1]) { K.push(s * 0.7, 0.3, 0.55); K.torus(0, 0, 0, 0.26, 0.04, 10, 4); K.pop(); blk(K, s * 0.9, 0, -0.4, 0.08, 0.3, 0.08); }
        for (let k = 0; k < 3; k++) { shrub(K, -0.65 + k * 0.65, 0.95, 0, 0.4); blooms(K, -0.65 + k * 0.65, 0.98, 0, 0.42, 0.34, 0.42, 10, BLOOMS[(i + k) % 4], 0.14); }
        if (i % 2) balloons(L, 1.0, 0.8, -0.4, 4, 2.0);
      });
      return true;
    },
  };
  return D;
}

export function dressStreets(X, D) {
  const B = X.base, F = X.free, H = X.held;
  const { x: fx, z: fz } = FOUNTAIN;

  // ---------- plaza ----------
  // four festival masts on the diagonals keep the approaches to the fountain open;
  // strings run from each out to the facades around the plaza
  for (const s of [-1, 1]) {
    const south = [s * 13, 26.8], north = [s * 13.5, 3.2];
    const strings = [
      [south, [s * 27, 23], [s * 22, 31]],
      [north, [s * 27, 2], [s * 27, -9]],
    ];
    strings.forEach(([[x, z], ...ends], j) => {
      const i = j + (s > 0 ? 2 : 0);
      B.at(x, z, 0, (K) => mast(K, 8)); X.circ(x, z, 0.4); X.take(x, z, 1);
      F.at(x, z, face(x, z, fx, fz), (K, L) => { hangingBanner(L, 0, 7.2, 0.3, 1.1, 3.0, FESTIVE_BANNERS[i]); balloons(L, 0.3, 0.6, 0.3, 5, 2.6); });
      H.at(x, z, face(x, z, fx, fz), (K, L) => hangingBanner(L, 0, 7.3, 0.3, 1.3, 3.6, 'rocket'));
      for (const [ex, ez] of ends) {
        bunting(F, [x, 7.8, z], [ex, 8.6, ez], 1.0, FESTIVE, 0.8);
        H.K.mat(0x2a2a30); H.K.rod([x, 7.6, z], [ex, 8.4, ez], 0.02, 0.02, 3, { top: false });
        for (let k = 1; k < 7; k++) { const t = k / 7; H.K.mat(0xff3020, 'plain', CFX.pulse); H.K.phase = k * 0.2; H.K.ball(x + (ex - x) * t, 7.45 + 0.8 * t, z + (ez - z) * t, 0.1, 0.12, 0.1, 6, 4); }
      }
    });
  }

  // ginkgo beds framing the plaza
  for (const s of [-1, 1]) {
    for (const [x, z] of [[18.5, 3.5], [17, -10], [17, -22], [22, -37.5]]) D.tree(s * x, z, 0.85, { bed: 1.5 });
    if (s > 0) { D.tree(23.5, 27.5, 0.85, { bed: 1.5 }); D.planter(25.2, 24, HP, 2.4); }
    D.bench(s * 18.5, 1.3, PI, { force: true });
    for (const z of [-10, -22]) { D.bench(s * 17, z + 2.2, 0, { force: true }); D.bench(s * 17, z - 2.2, PI, { force: true }); }
    for (const z of [-4, -16, -28]) D.lamp(s * 24.6, z, HP);
    D.lamp(s * 9, 29.2, 0); D.lamp(s * 12, -38.6, 0); D.lamp(s * 25, 21.2, HP);
    D.planter(s * 25.2, -10, HP, 3);
    D.planter(s * 16.5, -38.8, 0, 3.5); D.bench(s * 18, 29.2, PI); D.planter(s * 21.5, 29.3, 0, 2.6);
    D.cache(s * 24.8, -0.8, HP);
  }
  D.planter(-25.2, -25, HP, 3);
  // café corner on the east side
  for (const [x, z, c] of [[22.3, -27, 0xd8503a], [22.3, -13.5, 0x2f8a88], [-22.3, -13, 0xe0a020], [-22.3, -19, 0x2f8a88]]) D.prop(x, z, 0.4, 1.0, (K) => cafeTable(K, c));

  // ---------- avenues ----------
  // along: axis 'x' or 'z'; c: centre line; off: kerb offset; from..to
  const run = (axis, c, off, from, to, step, phase = 0) => {
    let k = phase;
    for (let u = from; u <= to; u += step, k++) for (const s of [-1, 1]) {
      const x = axis === 'x' ? u : c + s * off, z = axis === 'x' ? c + s * off : u;
      const inward = axis === 'x' ? (s > 0 ? PI : 0) : (s > 0 ? -HP : HP);
      const m = (k + (s > 0 ? 1 : 0)) % 4;
      if (m === 0) D.lamp(x, z, axis === 'x' ? 0 : HP);
      else if (m === 2) D.tree(x, z, 0.68 + ((k * 7) % 4) * 0.03);
      else if (m === 1 && k % 8 < 4) D.bench(x, z, inward);
      else if (m === 3 && k % 8 >= 4) D.planter(x, z, inward, 2.2, 0.9);
    }
  };
  // keep crossings and side streets open
  const keep = (x, z, r) => X.take(x, z, r);
  for (const s of [-1, 1]) {
    for (const u of [29.5, 47.5, 64.5, 86]) for (const q of [-1, 1]) keep(s * u, 13 + q * 4.6, 2.6);
    for (const z of [3.5, 22.5, -37.5, 41.5]) for (const q of [-1, 1]) keep(s * 56 + q * 4, z, 2.4);
    for (const z of [-46, 50]) for (const q of [-1, 1]) keep(s * 47.5, z + q * 4, 2.4);
    for (const q of [-1, 1]) { keep(s * 32, -46 + q * 4, 3); keep(s * 10, -46 + q * 4, 2.4); keep(s * 4.6, -55, 2.6); keep(s * 4.6, -84, 2.6); }
    for (const z of [6, 20, -40, -52, 44, 56]) keep(s * 56, z, 7);
  }
  for (const x of [43, 0, -40]) for (const q of [-1, 1]) keep(x, 50 + q * 4, x === 0 ? 6 : 3);
  keep(77, 18, 4); keep(-62, -21, 5); keep(38.5, -40, 4); keep(-38, 7, 5); keep(38, 7, 5); keep(0, -46, 8);
  keep(-56, 56, 8);
  // nothing in front of the signposts
  for (const [x, z] of [AT.signGym, AT.signDojo]) keep(x, z + 4, 3.5);
  for (const [x, z] of [AT.signN, AT.signW, AT.signE]) keep(x, z, 3);

  run('x', 13, 4.7, -92, -34, 6.5); run('x', 13, 4.7, 34, 92, 6.5, 1);
  run('z', 0, 4.7, -92, -58, 6.5);
  run('x', -46, 4.0, -45, 45, 7); run('x', 50, 4.0, -45, 45, 7, 2);
  run('z', -56, 4.0, -34, 38, 7, 1); run('z', 56, 4.0, -34, 38, 7, 3);

  // bunting across the avenues
  const across = (axis, c, u, w = 7.6, y = 7.5) => {
    const A = axis === 'x' ? [u, y, c - w] : [c - w, y, u], Bp = axis === 'x' ? [u, y, c + w] : [c + w, y, u];
    bunting(F, A, Bp, 1.4, FESTIVE, 0.9);
  };
  for (const u of [28.5, 36, 44, 70, 82]) { across('x', 13, u, u < 30 ? 8.5 : 7.6, u < 30 ? 9 : 7.5); across('x', 13, -u, u < 30 ? 8.5 : 7.6, u < 30 ? 9 : 7.5); }
  // one high string between the towers on either side of the plaza
  bunting(F, [-27, 13, 24], [27, 13, 24], 2.5, FESTIVE, 1.1);
  for (const u of [-60, -70, -80]) across('z', 0, u);
  across('z', 0, 37, 8, 7); across('z', 0, 33, 8, 8);
  for (const u of [-30, 30, -14, 14]) across('x', 50, u, 7, 7);
  for (const u of [-28, -10, 30]) { across('z', -56, u, 7, 7); across('z', 56, u, 7, 7); }

  // bollards flanking the mouths of the plaza
  for (const s of [-1, 1]) {
    for (const z of [8.2, 17.8]) D.prop(s * 26.4, z, 0, 0.15, bollard);
    D.prop(s * 4.6, -40.4, 0, 0.15, bollard); D.prop(s * 4.6, 30.4, 0, 0.15, bollard);
  }


  // small city fixtures
  D.prop(-45.5, 6.8, 0, 0.3, postBox); D.prop(45, 6.8, 0, 0.3, postBox); D.prop(-6.3, -62, HP, 0.3, postBox);
  D.prop(-50.6, -8, -HP, 0.5, (K) => vending(K, 0xd8483a), { box: [0.5, 0.35] });
  D.prop(50.6, 30, HP, 0.5, (K) => vending(K, 0x3a78c8), { box: [0.5, 0.35] });
  D.prop(20, 44.6, 0, 0.5, (K) => vending(K, 0xe8a020), { box: [0.5, 0.35] });
  D.prop(-25, -40.6, PI, 0.5, (K) => vending(K, 0x3a9a6a), { box: [0.5, 0.35] });
  for (const [x, z, r] of [[-40, 19.3, PI], [40, 19.3, PI], [-76, 19.3, PI], [70, 6.7, 0], [-6.3, -76, HP], [6.3, -62, -HP], [-61.3, 30, HP], [61.3, -20, -HP], [-20, 44.7, 0], [20, -40.7, PI]]) D.cache(x, z, r);

  // street clock at the mouth of the south link
  D.prop(6.2, 40, 0, 0.3, (K) => {
    K.mat(0x3e3a36, 'plain', FX.gloss); K.lathe(0, 0, 0, [[0.3, 0], [0.25, 0.4], [0.12, 0.6], [0.1, 3.4], [0.2, 3.6]], 8);
    K.mat(C.gilt, 'plain', FX.gloss); K.ball(0, 4.1, 0, 0.62, 0.62, 0.3, 14, 10); K.lathe(0, 4.65, 0, [[0.15, 0], [0, 0.5]], 6);
    clockFace(K, 0, 4.1, 0.18, 0.45); K.push(0, 0, 0, PI); clockFace(K, 0, 4.1, 0.18, 0.45); K.pop();
  });

  dressFronts(X);
}

const SHOPNAMES = ['CAFÉ AURUM', 'BOOKS', 'BAKERY', 'GINKGO TEA', 'RECORDS', 'TAILOR', 'OPTICS', 'GALLERY', 'DELI', 'SHOES', 'PATISSERIE', 'RADIO', 'JEWELLERS', 'BRASSERIE'];
const SHOPCOLS = [['#a8322a', 0xc8402e], ['#1f6a5c', 0x2f8a78], ['#2e4a8a', 0x3a5aa8], ['#c87a1a', 0xe09a2a], ['#6a3a7a', 0x8a4a9a], ['#4a3426', 0x7a5a3a]];
const BLADES = ['HOTEL', 'KARAOKE', 'CINEMA', 'SUSHI', 'ARCADE', 'JAZZ', 'SAUNA', 'DINER'];
const BOARDS = [
  ['SILPH SCOPE', 'See the unseen', '#1e2a4a', '#f6cf6a'], ['FRESH WATER', 'Pure Kanto spring', '#2a8ad0', '#ffffff'],
  ['GOLDEN RAIL', 'Saffron to Goldenrod', '#c8402e', '#fff4d8'], ['POKé FLUTE FM', 'Wake up, Saffron!', '#6a3a9a', '#ffe080'],
  ['LEMONADE', 'Sunshine in a can', '#f0c020', '#2a6a3a'], ['SAFFRON TIMES', 'All the news that shines', '#f4ecd8', '#2a2a34'],
];

function bladeArt(text, bg, fg) {
  return (g, w, h, font) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.lineWidth = w * 0.05; g.strokeRect(w * 0.08, w * 0.08, w * 0.84, h - w * 0.16);
    const n = text.length, cell = (h - w * 0.4) / n, fs = Math.min(w * 0.62, cell * 0.9);
    g.font = font('sans', fs); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < n; i++) g.fillText(text[i], w / 2, w * 0.2 + cell * (i + 0.5));
  };
}
function boardArt([t, sub, bg, fg], i) {
  return (g, w, h, font) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(w * (0.1 + k * 0.18), h * (k % 2 ? 0.2 : 0.85), h * 0.3, 0, 7); g.fill(); }
    const r = h * 0.3, cx = h * 0.5, cy = h / 2;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    g.fillStyle = ['#e8402f', '#3a6ad0', '#f0b020', '#8a4ac0', '#3aa05a', '#e8402f'][i]; g.beginPath(); g.arc(cx, cy, r, Math.PI, 0); g.fill();
    g.strokeStyle = '#222'; g.lineWidth = r * 0.16; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, r * 0.3, 0, 7); g.fill(); g.stroke();
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const mw = w - h * 1.1, mx = h + mw / 2;
    let fs = h * 0.36; g.font = font('round', fs); const tw = g.measureText(t).width; if (tw > mw) { fs *= mw / tw; g.font = font('round', fs); }
    g.fillText(t, mx, h * 0.42); g.font = font('sans', h * 0.15); g.fillText(sub, mx, h * 0.74);
  };
}

function dressFronts(X) {
  const R = rng(99);
  const { base: B, near: N, free: F, held: H } = X;
  let bi = 0;
  for (const f of X.anchors.fronts) {
    if (f.lod > 0) continue;
    const nx = Math.sin(f.ry), nz = Math.cos(f.ry);
    // how wide is the street in front?
    let room = 0; while (room < 14 && X.walk(f.x + nx * (room + 1.5), f.z + nz * (room + 1.5)) < 0) room += 1;
    if (room < 8) { // back alley
      B.at(f.x, f.z, f.ry, (K) => {
        K.mat(0x7a7a80, 'plain'); for (let k = 0; k < 2; k++) K.cyl(-f.w + 1 + k * (f.w * 2 - 2), 0, 0.15, 0.08, 0.08, 12, 6);
        K.mat(0xc8c4bc, 'plain'); for (let k = 0; k < f.n; k += 2) K.box(-f.w + (k + 0.5) * f.bw, 3.6, 0.25, 1.0, 0.7, 0.45, { b: 0.02 });
      });
      continue;
    }
    for (let k = 0; k < f.n; k++) {
      const x = -f.w + (k + 0.5) * f.bw, v = R(), si = Math.floor(R() * SHOPNAMES.length), name = SHOPNAMES[si], [bg, col] = SHOPCOLS[si % SHOPCOLS.length];
      if (f.ground !== ST.shop) continue;
      if (v < 0.45) N.at(f.x, f.z, f.ry, (K) => { K.push(0, 0, 0.05); awning(K, x, f.bw - 0.9, 3.55, 1.3, 0.55, col); K.pop(); });
      if (v > 0.2 && v < 0.85) B.at(f.x, f.z, f.ry, (K, L) => sign(L, name, x, 4.0, 0.06, 3.2, 0.64, { bg, fg: '#fff2d8', style: 'serif', track: 0.06, frame: C.brass, f: 0.05, d: 0.08, px: 64 }));
      // flower tubs by the door once free
      if (v > 0.6 && HI) F.at(f.x, f.z, f.ry, (K) => { for (const s of [-1, 1]) { const px = x + s * (f.bw / 2 - 0.6); K.mat(C.terra, 'clay'); K.lathe(px, 0, 0.45, [[0.2, 0], [0.28, 0.45]], 8); shrub(K, px, 0.6, 0.45, 0.3, C.leaf, { n: 5 }); blooms(K, px, 0.62, 0.45, 0.32, 0.26, 0.32, 5, BLOOMS[k % 4], 0.12); } });
    }
    // projecting blade signs, Tokyo style
    if (f.w > 4 && f.tower.h > 16 && !(Math.abs(f.x) < 9 && f.z > 30 && f.z < 44) && (f.tower.kind === 'tokyo' || R() < 0.3)) {
      const bi2 = bi++ % BLADES.length, t = BLADES[bi2], [bg] = SHOPCOLS[bi2 % SHOPCOLS.length], x = (R() < 0.5 ? -1 : 1) * (f.w - 1.2);
      B.at(f.x, f.z, f.ry, (K, L) => {
        K.mat(0x2e2a30, 'plain'); K.box(x, 10, 1.3, 0.3, 6.3, 1.5, { b: 0.03 });
        for (const y of [8, 12]) K.box(x, y, 0.4, 0.12, 0.12, 1.0, { b: 0 });
        for (const s of [-1, 1]) { K.push(x + s * 0.16, 10, 1.3, s * HP); L.text(t, 0, 0, 0.01, 1.3, 6, { id: 'blade' + t, bg, art: bladeArt(t, bg, '#fff0c0') }, 256); K.pop(); }
      });
    }
  }
  X.anchors.roofs.forEach((r, i) => {
    const b = BOARDS[i % BOARDS.length], w = Math.min(r.w, 10);
    B.at(r.x, r.z, r.ry, (K, L) => L.text(b[0], 0, r.y, 0.02, w, w / 2.5, { id: 'board' + (i % BOARDS.length), bg: b[2], art: boardArt(b, i % BOARDS.length) }, 160));
  });

  // great banners down the towers
  const used = [];
  for (const b of X.anchors.banners) {
    if (b.h < 5) continue;
    const nx = Math.sin(b.ry), nz = Math.cos(b.ry);
    if (X.walk(b.x + nx * 9, b.z + nz * 9) > 0) continue;
    if (used.some((u) => Math.hypot(u.x - b.x, u.z - b.z) < 16)) continue;
    used.push(b);
    const w = Math.min(4.2, b.w * 0.8), h = Math.min(b.h, w * 3), i = used.length;
    H.at(b.x, b.z, b.ry, (K, L) => hangingBanner(L, 0, b.y, 0.9, w, h, 'rocket'));
    F.at(b.x, b.z, b.ry, (K, L) => { for (const s of [-1, 1]) hangingBanner(L, s * w * 0.55, b.y, 0.9, w * 0.6, h * 0.85, FESTIVE_BANNERS[(i + (s > 0 ? 1 : 0)) % 4]); });
  }
}
