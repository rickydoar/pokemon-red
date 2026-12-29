import { Kit, archPts } from '../../town/kit.js';
import { lerp } from '../../../core.js';
import { QUALITY } from '../../shared.js';
import { BRIDGE, WATER_Y, deckY } from './layout.js';
import { M, C, solid } from './mats.js';
import { gold, lacquer, stone, finial, spire, nugget, gem, paperLantern, hipRoof, hanger, BANNERS, chamferRect, curve } from './parts.js';

const { hl, hw } = BRIDGE;
const FOOT = WATER_Y - 2.5;
// arches: [centre, half span]
const T1 = 14, T2 = 28.5;
const ARCHES = [[0, 12.3], [-21.6, 5.6], [21.6, 5.6], [-33.4, 3.4], [33.4, 3.4]];
export const PIERS = [-T1, T1, -T2, T2];

const springY = (c) => WATER_Y + (c === 0 ? 0.6 : 0.4);
const crownY = (c) => deckY(c) - (c === 0 ? 1.6 : 1.3);
const archY = (c, s, a) => { const t = Math.min(1, Math.abs(a - c) / s); return lerp(springY(c), crownY(c), Math.sqrt(1 - t * t) * 0.75 + (1 - t * t) * 0.25); };

function along(a0, a1, n, dy, z, f = deckY) { return Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [a, f(a) + dy, z]; }); }

function body(K) {
  // spandrel outline: top edge left to right, then back along the underside
  const out = [], n = 48;
  for (let i = 0; i <= n; i++) { const a = lerp(-hl, hl, i / n); out.push([a, deckY(a) - 0.3]); }
  out.push([hl, FOOT]);
  const arches = [...ARCHES].sort((p, q) => q[0] - p[0]);
  for (const [c, s] of arches) {
    out.push([c + s, FOOT]);
    const m = c === 0 ? 28 : 16;
    for (let i = 0; i <= m; i++) { const t = Math.cos((i / m) * Math.PI); const a = c + t * s; out.push([a, archY(c, s, a)]); }
    out.push([c - s, FOOT]);
  }
  out.push([-hl, FOOT]);
  stone(K, C.stone, 'masonry'); K.us *= 0.6;
  K.extrude(out, -hw, hw, { b: 0.08, ks: 0.72 });

  for (const [c, s] of arches) {
    const m = c === 0 ? 28 : 16, ring = c === 0 ? 0.9 : 0.6;
    for (const sz of [-1, 1]) {
      const path = (off, z) => Array.from({ length: m + 1 }, (_, i) => {
        const t = (i / m) * Math.PI, a = c + Math.cos(t) * s, y = archY(c, s, a);
        // offset outward from the opening
        const ox = Math.cos(t), oy = Math.sin(t) * 1.2, l = Math.hypot(ox, oy);
        return [a + (ox / l) * off, y + (oy / l) * off, z];
      });
      stone(K, C.ivory); K.sweep(path(ring * 0.5, sz * (hw + 0.08)), chamferRect(0.4, ring, 0.08));
      gold(K); K.sweep(path(ring + 0.15, sz * (hw + 0.14)), chamferRect(0.36, c === 0 ? 0.42 : 0.28, 0.08));
      K.sweep(path(0.1, sz * (hw + 0.28)), chamferRect(0.2, c === 0 ? 0.24 : 0.16, 0.05));
      if (sz > 0 && !QUALITY.low) {
        // gilded studs along the archivolt
        const mid = path(ring * 0.5, hw + 0.3), every = c === 0 ? 2 : 3;
        for (let i = every; i < m; i += every) if (Math.abs(i - m / 2) > 1) K.ball(mid[i][0], mid[i][1], mid[i][2], 0.17, 0.17, 0.1, 8, 4, { ao: 0 });
      }
      // keystone
      if (c === 0) continue;
      const y = crownY(c);
      gold(K); K.push(c, y - 0.15, sz * (hw + 0.1), sz > 0 ? 0 : Math.PI);
      const k = 0.8;
      K.extrude([[-0.4 * k, 0], [0.4 * k, 0], [0.65 * k, 1.25 * k], [-0.65 * k, 1.25 * k]], 0, 0.45, { b: 0.08 });
      K.pop();
    }
  }

  // deck slab, cornice and gilded string course
  stone(K, C.ivory); K.sweep(along(-hl, hl, 48, -0.25, 0), chamferRect(hw * 2 + 0.9, 0.5, 0.1));
  K.mat(C.deck, 'planks'); K.grid(1, 40, (u, v) => { const a = lerp(-hl, hl, v); return [a, deckY(a) + 0.02, (u * 2 - 1) * (hw - 0.2)]; }, { su: 6, sv: 70, n: () => [0, 1, 0] });
  for (const sz of [-1, 1]) {
    gold(K); K.sweep(along(-hl, hl, 48, -0.62, sz * (hw + 0.12)), chamferRect(0.4, 0.34, 0.08));
    lacquer(K, C.red); K.sweep(along(-hl, hl, 48, -1.0, sz * (hw + 0.05)), chamferRect(0.22, 0.44, 0.04));
    if (sz > 0) {
      // roundels in the spandrels
      for (const a of [-9.6, 9.6, -17.6, 17.6, -25.6, 25.6]) {
        const big = Math.abs(a) < 12, r = big ? 0.75 : 0.45, y = deckY(a) - (big ? 2.3 : 1.85);
        K.push(a, y, hw, 0);
        lacquer(K, C.redDark); K.push(0, 0, 0, 0, Math.PI / 2); K.cyl(0, -0.05, 0, r, r, 0.12, 16, { b: 0 }); K.pop();
        gold(K); K.torus(0, 0, 0.1, r, r * 0.16, 20, 5); gem(K, 0, 0, 0.05, r * 0.6);
        K.pop();
      }
    }
  }

  // cutwaters
  for (const a of PIERS) for (const sz of [-1, 1]) {
    const r = Math.abs(a) < 20 ? 1.9 : 1.4;
    stone(K, C.stoneDark, 'masonry'); K.us *= 0.6;
    K.cyl(a, FOOT, sz * hw, r * 1.15, r, 4.2, 12, { k0: 0.7 });
    stone(K, C.ivory); K.lathe(a, FOOT + 4.2, sz * hw, [[r + 0.15, 0], [r + 0.15, 0.3], [r * 0.6, 0.9], [0, 1.2]], 12);
    gold(K); K.cyl(a, FOOT + 3.9, sz * hw, r + 0.08, r + 0.08, 0.25, 12, { b: 0, top: false });
  }
}

function rails(K) {
  const gap = (a) => Math.abs(Math.abs(a) - T1) < 2.4;
  const step = 3;
  for (const sz of [-1, 1]) {
    const z = sz * (hw + 0.05);
    lacquer(K); K.sweep(along(-hl, hl, 48, 1.35, z), chamferRect(0.36, 0.26, 0.07));
    gold(K); K.sweep(along(-hl, hl, 48, 1.52, z), chamferRect(0.24, 0.12, 0.03));
    lacquer(K); K.sweep(along(-hl, hl, 48, 0.85, z), chamferRect(0.14, 0.16, 0.03));
    K.sweep(along(-hl, hl, 48, 0.25, z), chamferRect(0.2, 0.2, 0.04));
    for (let a = -hl + 3; a <= hl - 2.9; a += step) {
      if (gap(a)) continue;
      const y = deckY(a);
      lacquer(K); K.box(a, y + 0.85, z, 0.34, 1.7, 0.34, { b: 0.05, skip: 'y' });
      finial(K, a, y + 1.7, z, 0.24, 8);
      if (!QUALITY.low && a + step < hl && !gap(a + step)) {
        lacquer(K, C.redDark);
        for (const o of [1, 2]) K.box(a + o, deckY(a + o) + 0.55, z, 0.12, 0.6, 0.12, { b: 0, skip: 'yY' });
        gold(K); K.rbox(a + 1.5, deckY(a + 1.5) + 1.1, z, 0.3, 0.3, 0.14, 0, 0, Math.PI / 4, { b: 0.03 });
      }
    }
  }
}

// Gate tower straddling the deck above each main pier.
function tower(K, H, a) {
  const y = deckY(a), s = Math.sign(a);
  K.push(a, y, 0);
  const px = 1.9, pz = hw + 0.3, top = 4.6;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    stone(K, C.ivory); K.box(sx * px, -0.6, sz * pz, 1.1, 2.6, 1.1, { b: 0.08 });
    lacquer(K); K.cyl(sx * px, 0.7, sz * pz, 0.42, 0.36, top - 0.7, 12, { k0: 0.8 });
    gold(K); K.cyl(sx * px, 0.7, sz * pz, 0.5, 0.48, 0.35, 12); K.cyl(sx * px, top - 1.0, sz * pz, 0.45, 0.45, 0.25, 12, { b: 0 });
  }
  // buttress carrying the tower down the face of the pier
  for (const sz of [-1, 1]) {
    stone(K, C.stone, 'masonry'); K.us *= 0.6;
    K.box(0, -2.2, sz * (hw + 0.2), 3.0, 3.6, 1.0, { b: 0.1 });
    stone(K, C.ivory); K.box(0, -0.6, sz * (hw + 0.35), 5.0, 0.5, 1.6, { b: 0.1 });
    // medallion
    K.push(0, -2.3, sz * (hw + 0.72), sz > 0 ? 0 : Math.PI);
    lacquer(K, C.redDark); K.push(0, 0, 0, 0, Math.PI / 2); K.cyl(0, 0, 0, 1.05, 1.05, 0.1, 20); K.pop();
    gold(K); K.torus(0, 0, 0.12, 1.05, 0.14, 24, 6);
    gem(K, 0, 0, 0.1, 0.7);
    K.pop();
  }
  lacquer(K, C.redDark);
  for (const sz of [-1, 1]) K.box(0, top - 0.5, sz * pz, px * 2 + 1.4, 0.5, 0.5, { b: 0.06 });
  for (const sx of [-1, 1]) K.box(sx * px, top - 0.5, 0, 0.5, 0.5, pz * 2 + 1.4, { b: 0.06 });
  gold(K); K.box(0, top, 0, px * 2 + 1.0, 0.4, pz * 2 + 1.0, { b: 0.08 });
  // stepped brackets under the eaves
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lacquer(K, C.redDark); K.box(sx * px, top - 0.15, sz * pz, 1.5, 0.3, 1.5, { b: 0.05 });
    gold(K); K.box(sx * (px + 0.2), top + 0.1, sz * (pz + 0.2), 1.9, 0.22, 1.9, { b: 0.05 });
    K.tube(curve([[sx * px, top - 1.8, sz * pz], [sx * (px - 0.2), top - 1.1, sz * pz], [sx * (px - 0.9), top - 0.75, sz * pz]], 5), 0.1, 5);
  }
  // lower skirt roof
  K.push(0, top + 0.1, 0, Math.PI / 2); hipRoof(K, 0, 0, 0, pz + 1.6, px + 1.8, 1.3, { top: 2.6, ridge: 1.4, lift: 0.7, lanterns: true }); K.pop();
  // upper storey
  const y2 = top + 1.0;
  K.mat(C.cream, 'plaster'); K.box(0, y2 + 1.1, 0, 3.4, 2.4, 5.6, { b: 0.05 });
  lacquer(K);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * 1.7, y2 + 1.1, sz * 2.8, 0.4, 2.5, 0.4, { b: 0.05 });
  for (const sz of [-1, 1]) {
    K.push(0, y2 + 1.2, sz * 2.82, sz > 0 ? 0 : Math.PI);
    K.mat(0xffc070, 'plain', M.glow); K.extrude(archPts(1.6, 1.5).map(([p, q]) => [p, q - 0.75]), -0.05, 0.04, { b: 0 });
    lacquer(K, C.redDark); for (const o of [-0.4, 0, 0.4]) K.box(o, -0.1, 0.08, 0.08, 1.3, 0.06, { b: 0 });
    gold(K); K.box(0, -0.85, 0.1, 2.2, 0.18, 0.25, { b: 0.04 });
    K.pop();
    K.push(sz * 1.72, y2 + 1.2, 0, sz * Math.PI / 2);
    for (const o of [-1.3, 1.3]) { K.mat(0xffc070, 'plain', M.glow); K.box(o, 0, 0, 1.5, 1.2, 0.08, { b: 0 }); lacquer(K, C.redDark); K.box(o, 0, 0.06, 0.1, 1.2, 0.06, { b: 0 }); K.box(o, 0, 0.06, 1.5, 0.1, 0.06, { b: 0 }); }
    K.pop();
  }
  K.push(0, y2 + 2.3, 0, Math.PI / 2); hipRoof(K, 0, 0, 0, 4.6, 3.6, 2.3, { lift: 0.8 }); K.pop();
  spire(K, 0, y2 + 4.4, 0, 2.6);
  H.flag(0, y2 + 6.0, 0, -0.5, 3.6, 1.1, BANNERS[s > 0 ? 1 : 0]);
  // banners on the outward faces
  H.banner(0, top - 0.8, pz + 0.45, 0, 2.3, 4.1, BANNERS[s > 0 ? 1 : 0], s > 0 ? 2 : 0, 0.3);
  H.banner(0, top - 0.8, -pz - 0.45, Math.PI, 2.3, 4.1, BANNERS[s > 0 ? 1 : 0], 1, 0.3);
  K.pop();
}

// Gilded crest set into the face of the main arch, low enough to leave the falls clear.
function crest(K) {
  for (const sz of [1, -1]) {
    K.push(0, crownY(0) + 0.8, sz * (hw + 0.45), sz > 0 ? 0 : Math.PI);
    lacquer(K, C.red); K.push(0, 0, 0, 0, Math.PI / 2); K.cyl(0, -0.3, 0, 1.5, 1.5, 0.4, 28, { bottom: true }); K.pop();
    gold(K); K.torus(0, 0, 0.12, 1.5, 0.24, 32, 8);
    for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; K.ball(Math.cos(t) * 1.5, Math.sin(t) * 1.5, 0.3, 0.16, 0.16, 0.12, 6, 4, { ao: 0 }); }
    gem(K, 0, 0, 0.1, 1.1);
    // swept wings following the deck
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const y = 0.55 - i * 0.5, l = 6.4 - i * 1.4, drop = (x) => deckY(x) - deckY(0);
      K.tube(curve([[s * 1.5, y, 0], [s * (l * 0.55), y + 0.2 + drop(l * 0.55), -0.05], [s * l, y + drop(l) + (i ? -0.1 : 0.25), -0.1]], 10), (t) => 0.24 - t * 0.2, 6);
    }
    K.pop();
  }
}

// Twin gilded ribs springing between the towers and framing the falls.
function crown(K) {
  const x0 = T1 - 1.6, y0 = deckY(T1) + 3.0, rise = 7.2;
  const rib = (t, z, o = 0) => { const a = lerp(-x0, x0, t), k = Math.max(0, 1 - (a / x0) ** 2); return [a, y0 + rise * Math.pow(k, 0.75) - o * (0.25 + 0.75 * (1 - k)), z]; };
  for (const sz of [1, -1]) {
    const z = sz * (hw - 0.6), path = (o) => Array.from({ length: 37 }, (_, i) => rib(i / 36, z, o));
    gold(K); K.sweep(path(0), chamferRect(0.55, 0.7, 0.14));
    lacquer(K); K.sweep(path(2.2), chamferRect(0.4, 0.45, 0.1));
    gold(K);
    for (let i = 1; i < 18; i++) {
      const t = i / 18, m = Math.abs(t - 0.5);
      if (m > 0.2) K.rod(rib(t, z, 2.2), rib(t, z), 0.12, 0.12, 6, { top: false });
    }
  }
  // ties between the ribs and a crowning nugget
  lacquer(K, C.redDark);
  for (const t of [0.3, 0.4, 0.6, 0.7]) K.beam(rib(t, -hw + 0.6), rib(t, hw - 0.6), 0.3, 0.3, { b: 0.05 });
  const top = rib(0.5, 0);
  gold(K); K.beam([0, top[1], -hw + 0.6], [0, top[1], hw - 0.6], 0.8, 0.6, { b: 0.1 });
  for (const sz of [1, -1]) {
    K.push(0, top[1] - 0.2, sz * (hw - 0.3), sz > 0 ? 0 : Math.PI);
    lacquer(K, C.red); K.push(0, 0, 0, 0, Math.PI / 2); K.cyl(0, -0.2, 0, 1.15, 1.15, 0.4, 24, { bottom: true }); K.pop();
    gold(K); K.torus(0, 0, 0.22, 1.15, 0.2, 28, 6); gem(K, 0, 0, 0.2, 0.85);
    K.pop();
  }
  gold(K); K.lathe(0, top[1] + 0.2, 0, [[0.6, 0], [0.4, 0.4], [1.0, 0.8], [0, 0.8]], 12);
  nugget(K, 0, top[1] + 1.7, 0, 1.0);
}

// Pylons and lamp masts toward both ends.
function ends(K, H) {
  for (const s of [-1, 1]) {
    for (const sz of [-1, 1]) {
      // lamp mast over the outer pier
      const a = s * T2, y = deckY(a), z = sz * (hw + 0.2);
      stone(K, C.ivory); K.box(a, y - 0.2, z, 1.3, 3.6, 1.3, { b: 0.08 });
      lacquer(K); K.cyl(a, y + 1.6, z, 0.22, 0.15, 5.4, 10);
      gold(K); K.rod([a - 1.3, y + 6.4, z + sz * 0.2], [a + 1.3, y + 6.4, z + sz * 0.2], 0.08, 0.08, 6);
      finial(K, a, y + 7, z, 0.3);
      H.banner(a, y + 6.3, z + sz * 0.3, sz > 0 ? 0 : Math.PI, 1.9, 3.8, BANNERS[s > 0 ? 2 : 3], 1, 0.3);

      // end pylon
      const e = s * (hl - 0.5), ey = deckY(e), ez = sz * (hw + 0.9);
      stone(K, C.stone, 'masonry'); K.box(e, ey + 0.5, ez, 2.2, 7, 2.2, { b: 0.1 });
      stone(K, C.ivory); K.box(e, ey + 4.1, ez, 2.7, 0.4, 2.7, { b: 0.08 });
      gold(K); K.box(e, ey + 3.4, ez, 2.35, 0.3, 2.35, { b: 0.05 });
      K.lathe(e, ey + 4.3, ez, [[0.9, 0], [0.5, 0.4], [0.8, 0.8], [0, 0.8]], 12);
      nugget(K, e, ey + 5.8, ez, 1.0);
      gold(K); K.box(e, ey + 0.6, ez, 2.5, 0.5, 2.5, { b: 0.08 });
    }
    // steps down to the bank
    stone(K, C.stone);
    for (let i = 0; i < 4; i++) K.box(s * (hl + 0.4 + i * 0.8), BRIDGE.low - 0.1 - i * 0.12 - 1, 0, 0.9, 2, hw * 2 + 0.4 + i * 0.3, { b: 0.04 });
    // festoon of pennants between tower and mast
    for (const sz of [1]) {
      const A = [s * (T1 + 2.2), deckY(T1) + 4.0, sz * (hw + 0.4)], B = [s * T2, deckY(T2) + 5.6, sz * (hw + 0.4)];
      const at = (t) => [lerp(A[0], B[0], t), lerp(A[1], B[1], t) - 1.4 * 4 * t * (1 - t), A[2]];
      K.mat(0xf0e0c0, 'rope'); K.tube(Array.from({ length: 13 }, (_, i) => at(i / 12)), 0.04, 4);
      for (let i = 1; i < 10; i++) { const p = at(i / 10); if (i % 3 === 0) paperLantern(K, p[0], p[1] - 0.45, p[2], 1.1); else H.pennant(p[0], p[1], p[2], 0, 0.8, BANNERS[i % 5]); }
    }
  }
}

export function buildBridge(cloth) {
  const K = new Kit(24);
  K.push(BRIDGE.x, 0, BRIDGE.z, BRIDGE.ry);
  const H = hanger(K, cloth);
  body(K); rails(K); tower(K, H, -T1); tower(K, H, T1); crest(K); crown(K); ends(K, H);
  K.pop();
  const m = solid(K); m.name = 'river-bridge';
  return m;
}
