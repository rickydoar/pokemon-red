import { Kit, archPts, chamferRect, curve } from '../../../town/kit.js';
import { QUALITY, U } from '../../../shared.js';
import { lerp } from '../../../../core.js';
import { M, C } from '../../../arenas/river/mats.js';
import { gold, lacquer, stone, finial, spire, nugget, gem, paperLantern, hipRoof, hanger, BANNERS } from '../../../arenas/river/parts.js';
import { Cloth } from '../../../arenas/river/cloth.js';
import { DECK, bridgeMesh } from './bridge-mat.js';

// Nugget Bridge, built from the same parts and palette as the bridge in the river arena.
// Local +X runs north along the deck and local +Z faces east, as in the arena's frame.

const HP = Math.PI / 2, TAU = Math.PI * 2;
const T1 = 10, T2 = 18, GATE = 25.6;
// One colour per challenger, in the order they are met walking north.
const CHALLENGER = { [-T2]: 0, [-T1]: 1, 0: 2, [T1]: 3, [T2]: 4 };
const EMBLEM = [0, 2, 1, 0, 2];
const TOP = 5.3; // height of the tower beams above the deck

/** Disc facing +Z. */
function disc(K, r, z0, d, n = 20) { K.push(0, 0, 0, 0, HP); K.cyl(0, z0, 0, r, r, d, n, { b: 0, bottom: true }); K.pop(); }
function medallion(K, r, col = C.redDark, n = 20) {
  lacquer(K, col); disc(K, r, -0.2, 0.3, n);
  gold(K); K.torus(0, 0, 0.12, r, r * 0.15, n + 4, 5); gem(K, 0, 0, 0.1, r * 0.7);
}

const banner = (H, ch, x, y, z, ry, w, h, amp = 0.25) => H.banner(x, y, z, ry, w, h, BANNERS[ch], EMBLEM[ch], amp);

/**
 * Gilded arm reaching out over the water with a challenger's banner, so that it faces
 * whoever walks the deck. lean turns the arm along the deck.
 */
function arm(K, H, ch, a, y, z, sz, lean, w = 1.5, h = 2.9) {
  const L = w + 0.6;
  // local +X points along the arm
  const ry = Math.atan2(-sz * Math.cos(lean), Math.sin(lean));
  K.push(a, y, z, ry);
  gold(K); K.rod([0, 0, 0], [L, 0, 0], 0.07, 0.06, 6);
  K.ball(L + 0.05, 0, 0, 0.13, 0.13, 0.13, 8, 5, { ao: 0 });
  banner(H, ch, 0.4 + w / 2, -0.05, 0, 0, w, h);
  K.pop();
}

export function buildBridge(B) {
  const { G } = B, N = G.NUGGET, cz = (N.z0 + N.z1) / 2, hl = (N.z0 - N.z1) / 2, wy = B.wy;
  const deckY = (a) => G.nuggetY(cz - a);
  const W = (a, y, c) => [N.x + c, y, cz - a];
  const rect = (a, c, ha, hc, tall = 0) => B.rect(N.x + c, cz - a, hc, ha, 0, tall);
  const S = { B, hl, hw: N.hw, bw: N.hw + 0.45, wy, foot: wy - 3, deckY, W, rect };
  const K = new Kit(24), cloth = new Cloth();
  K.push(N.x, 0, cz, HP);
  const H = hanger(K, cloth);
  // flags stream downwind
  const d = U.uWind.value; S.wind = Math.atan2(-d.y, d.x) - HP;

  body(K, S); rails(K, S);
  for (const s of [-1, 1]) { tower(K, H, S, s * T1); masts(K, H, S, s); gateway(K, H, S, s); }
  crest(K, S); crown(K, H, S);
  K.pop();
  B.object(bridgeMesh(K), 600);
  const cm = cloth.build(); cm.name = 'cape-bridge-banners'; cm.matrixAutoUpdate = false;
  B.object(cm, 450);

  B.mow(N.x, cz, 5.4, hl);
  for (let a = -hl; a <= hl; a += 4) B.take(N.x, cz - a, 7);
}

const along = (S, a0, a1, n, dy, z) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [a, S.deckY(a) + dy, z]; });
const ARCHES = [[-14.6, 3.0], [0, 8.4], [14.6, 3.0]];
const springY = (S) => S.wy - 0.25;
const crownY = (S, c) => S.deckY(c) - (c === 0 ? 1.05 : 0.95);
const archY = (S, c, s, a) => { const t = Math.min(1, Math.abs(a - c) / s); return lerp(springY(S), crownY(S, c), Math.sqrt(1 - t * t) * 0.75 + (1 - t * t) * 0.25); };

function body(K, S) {
  const { hl, hw, bw, foot, deckY } = S;
  // walking surface: every vertex on nuggetY
  K.mat(0xffffff, 'plain', DECK);
  const nd = 108;
  for (let i = 0; i <= nd; i++) {
    const a = -hl + (2 * hl * i) / nd, y = deckY(a), sl = (deckY(a + 0.05) - deckY(a - 0.05)) / 0.1;
    const p = K.v(a, y, -hw, -sl, 1, 0), q = K.v(a, y, hw, -sl, 1, 0);
    if (i) K.quad(p - 2, q - 2, q, p);
  }
  const out = [];
  for (let i = 0; i <= 36; i++) { const a = lerp(-hl, hl, i / 36); out.push([a, deckY(a) - 0.2]); }
  out.push([hl, foot]);
  for (const [c, s] of [...ARCHES].reverse()) {
    out.push([c + s, foot]);
    const m = c === 0 ? 24 : 14;
    for (let i = 0; i <= m; i++) { const a = c + Math.cos((i / m) * Math.PI) * s; out.push([a, archY(S, c, s, a)]); }
    out.push([c - s, foot]);
  }
  out.push([-hl, foot]);
  stone(K, C.stone, 'masonry'); K.us *= 0.7;
  K.extrude(out, -bw, bw, { b: 0.06, ks: 0.72 });

  for (const [c, s] of ARCHES) {
    const big = c === 0, m = big ? 24 : 14, ring = big ? 0.5 : 0.36;
    for (const sz of [-1, 1]) {
      const path = (off, z) => Array.from({ length: m + 1 }, (_, i) => {
        const t = (i / m) * Math.PI, a = c + Math.cos(t) * s, ox = Math.cos(t), oy = Math.sin(t) * 1.2, l = Math.hypot(ox, oy);
        return [a + (ox / l) * off, archY(S, c, s, a) + (oy / l) * off, z];
      });
      stone(K, C.ivory); K.sweep(path(ring * 0.5, sz * (bw + 0.06)), chamferRect(0.3, ring, 0.06));
      gold(K); K.sweep(path(ring + 0.08, sz * (bw + 0.1)), chamferRect(0.28, big ? 0.26 : 0.18, 0.06));
      K.sweep(path(0.06, sz * (bw + 0.2)), chamferRect(0.14, big ? 0.16 : 0.12, 0.04));
      if (!QUALITY.low) {
        const mid = path(ring * 0.5, sz * (bw + 0.22)), every = big ? 2 : 3;
        for (let i = every; i < m; i += every) if (Math.abs(i - m / 2) > 1) K.ball(mid[i][0], mid[i][1], mid[i][2], 0.11, 0.11, 0.07, 6, 4, { ao: 0 });
      }
      if (big) continue;
      gold(K); K.push(c, crownY(S, c) - 0.12, sz * (bw + 0.08), sz > 0 ? 0 : Math.PI);
      K.extrude([[-0.24, 0], [0.24, 0], [0.4, 0.75], [-0.4, 0.75]], 0, 0.32, { b: 0.06 });
      K.pop();
    }
  }
  for (const sz of [-1, 1]) {
    // cornice, gilded string course and lacquer band
    stone(K, C.ivory); K.sweep(along(S, -hl, hl, 32, -0.1, sz * (bw - 0.05)), chamferRect(0.9, 0.36, 0.08));
    gold(K); K.sweep(along(S, -hl, hl, 32, -0.38, sz * (bw + 0.08)), chamferRect(0.3, 0.22, 0.06));
    lacquer(K); K.sweep(along(S, -hl, hl, 32, -0.62, sz * (bw + 0.04)), chamferRect(0.16, 0.28, 0.03));
    for (const a of [-7.4, 7.4]) { K.push(a, deckY(a) - 1.3, sz * bw, sz > 0 ? 0 : Math.PI); medallion(K, 0.4, C.redDark, 14); K.pop(); }
    // cutwaters
    for (const a of [-T1, T1, -T2, T2]) {
      const main = Math.abs(a) === T1, r = main ? 1.6 : 1.0, top = S.wy + (main ? 0.4 : 0.45);
      stone(K, C.stoneDark, 'masonry'); K.us *= 0.7; K.cyl(a, foot, sz * bw, r * 1.12, r, top - foot, 12, { k0: 0.7, top: false });
      stone(K, C.ivory); K.lathe(a, top, sz * bw, [[r + 0.1, 0], [r + 0.1, 0.14], [r * 0.7, 0.36], [0, 0.45]], 12);
      gold(K); K.cyl(a, top - 0.2, sz * bw, r + 0.06, r + 0.06, 0.16, 12, { b: 0, top: false });
      const [x, , z] = S.W(a, 0, sz * bw); S.B.foam.ellipse(x, z, r * 1.05, r * 1.05, 1.2);
    }
  }
  // paved aprons easing down to the bank
  for (const s of [-1, 1]) {
    const y0 = deckY(hl), len = 2.6, at = (t) => [s * (hl + len * t), lerp(y0, -0.04, t * t * (3 - 2 * t))];
    K.mat(0xffffff, 'plain', DECK);
    K.grid(6, 1, (u, v) => [...at(u), (v * 2 - 1) * hw], { n: () => [0, 1, 0] });
    stone(K, C.stone);
    for (const sz of [-1, 1]) K.sweep(Array.from({ length: 7 }, (_, i) => { const [a, y] = at(i / 6); return [a, y - 0.12 - (i / 6) * 0.1, sz * (hw + 0.4)]; }), chamferRect(0.9, 0.36, 0.08));
    const [x, , z] = S.W(s * (hl + 1.3), 0, 0); S.B.mow(x, z, 5.4, 1.4);
  }
}

function rails(K, S) {
  const { deckY, bw } = S, end = GATE - 0.8;
  const runs = [[-end, -T2 - 0.5], [-T2 + 0.5, -T1 - 1.9], [-T1 + 1.9, T1 - 1.9], [T1 + 1.9, T2 - 0.5], [T2 + 0.5, end]];
  for (const sz of [-1, 1]) {
    const z = sz * (bw - 0.1);
    S.rect(0, z + sz * 0.1, S.hl, 0.3);
    for (const [a0, a1] of runs) {
      const n = Math.max(2, Math.round((a1 - a0) / 1.5)), L = (dy) => along(S, a0, a1, n, dy, z);
      lacquer(K); K.sweep(L(1.05), chamferRect(0.28, 0.2, 0.06));
      gold(K); K.sweep(L(1.18), chamferRect(0.18, 0.08, 0.025));
      lacquer(K); K.sweep(L(0.68), chamferRect(0.11, 0.12, 0.02));
      K.sweep(L(0.24), chamferRect(0.16, 0.14, 0.03));
      // an odd number of bays mid-span keeps posts out of the view of the falls
      const bays = a0 < 0 && a1 > 0 ? 7 : Math.max(1, Math.round((a1 - a0) / 2.6)), st = (a1 - a0) / bays;
      for (let i = 0; i < bays; i++) {
        const a = a0 + i * st, y = deckY(a);
        if (i) { lacquer(K); K.box(a, y + 0.7, z, 0.26, 1.3, 0.26, { b: 0.04, skip: 'y' }); finial(K, a, y + 1.35, z, 0.18, 8); }
        if (QUALITY.low) continue;
        lacquer(K, C.redDark);
        for (const o of [1, 2]) { const b = a + (st * o) / 3; K.box(b, deckY(b) + 0.46, z, 0.1, 0.44, 0.1, { b: 0, skip: 'yY' }); }
        gold(K); const b = a + st / 2; K.rbox(b, deckY(b) + 0.86, z, 0.22, 0.22, 0.1, 0, 0, Math.PI / 4, { b: 0.02 });
      }
    }
  }
}

/** Pagoda gate tower straddling the deck above each main pier. */
function tower(K, H, S, a) {
  const y = S.deckY(a), px = 1.6, pz = S.bw + 0.15, top = TOP, ch = CHALLENGER[a], col = BANNERS[ch], s = Math.sign(a);
  K.push(a, y, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    stone(K, C.ivory); K.box(sx * px, -0.4, sz * pz, 0.95, 2.2, 0.95, { b: 0.07 });
    lacquer(K); K.cyl(sx * px, 0.7, sz * pz, 0.36, 0.31, top - 0.7, 12, { k0: 0.8, top: false });
    gold(K); K.cyl(sx * px, 0.7, sz * pz, 0.43, 0.41, 0.3, 12); K.cyl(sx * px, top - 1.0, sz * pz, 0.38, 0.38, 0.22, 12, { b: 0 });
    lacquer(K, C.redDark); K.box(sx * px, top - 0.15, sz * pz, 1.3, 0.28, 1.3, { b: 0.05 });
    gold(K); K.box(sx * (px + 0.15), top + 0.1, sz * (pz + 0.15), 1.6, 0.2, 1.6, { b: 0.05 });
    K.tube(curve([[sx * px, top - 1.7, sz * pz], [sx * (px - 0.2), top - 1.05, sz * pz], [sx * (px - 0.85), top - 0.75, sz * pz]], 5), 0.09, 5);
    K.tube(curve([[sx * px, top - 1.7, sz * pz], [sx * px, top - 1.05, sz * (pz - 0.2)], [sx * px, top - 0.75, sz * (pz - 0.9)]], 5), 0.09, 5);
  }
  for (const sz of [-1, 1]) {
    S.rect(a, sz * pz, px + 0.5, 0.5, 8);
    stone(K, C.stone, 'masonry'); K.us *= 0.7; K.box(0, -1.6, sz * pz, 2.6, 2.8, 0.9, { b: 0.08 });
    stone(K, C.ivory); K.box(0, -0.22, sz * (pz + 0.1), 4.3, 0.4, 1.4, { b: 0.08 });
    K.push(0, -1.12, sz * (pz + 0.5), sz > 0 ? 0 : Math.PI); medallion(K, 0.6); K.pop();
    lacquer(K, C.redDark); K.box(0, top - 0.5, sz * pz, px * 2 + 1.2, 0.45, 0.45, { b: 0.06 });
    K.box(sz * px, top - 0.5, 0, 0.45, 0.45, pz * 2 + 1.2, { b: 0.06 });
    banner(H, ch, 0, top - 0.78, sz * (pz + 0.42), sz > 0 ? 0 : Math.PI, 1.9, 3.9);
    arm(K, H, ch, s * px, top - 1.6, sz * pz, sz, s * 0.45);
  }
  gold(K); K.box(0, top, 0, px * 2 + 0.9, 0.36, pz * 2 + 0.9, { b: 0.08 });
  // paper lanterns under the beams, clear of head height
  for (const o of [-2.8, 2.8]) { K.mat(C.ink); K.rod([0, top - 0.1, o], [0, top - 0.4, o], 0.025, 0.025, 4, { top: false }); paperLantern(K, 0, top - 0.75, o, 1.0); }
  K.push(0, top + 0.1, 0, HP); hipRoof(K, 0, 0, 0, pz + 1.4, px + 1.6, 1.2, { top: 2.7, ridge: 0, lift: 0.65, lanterns: true }); K.pop();
  const y2 = top + 0.9;
  K.mat(C.cream, 'plaster'); K.box(0, y2 + 1.0, 0, 2.9, 2.2, 5.6, { b: 0.05 });
  lacquer(K);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * 1.45, y2 + 1.0, sz * 2.8, 0.36, 2.3, 0.36, { b: 0.05 });
  for (const sz of [-1, 1]) {
    K.push(0, y2 + 1.15, sz * 2.82, sz > 0 ? 0 : Math.PI);
    K.mat(0xffc070, 'plain', M.glow); K.extrude(archPts(1.4, 1.3).map(([p, q]) => [p, q - 0.65]), -0.05, 0.04, { b: 0 });
    lacquer(K, C.redDark); for (const o of [-0.35, 0, 0.35]) K.box(o, -0.1, 0.08, 0.07, 1.15, 0.06, { b: 0 });
    gold(K); K.box(0, -0.75, 0.1, 1.9, 0.16, 0.22, { b: 0.04 });
    K.pop();
    K.push(sz * 1.47, y2 + 1.15, 0, sz * HP);
    for (const o of [-1.3, 1.3]) { K.mat(0xffc070, 'plain', M.glow); K.box(o, 0, 0, 1.4, 1.05, 0.08, { b: 0 }); lacquer(K, C.redDark); K.box(o, 0, 0.06, 0.09, 1.05, 0.06, { b: 0 }); K.box(o, 0, 0.06, 1.4, 0.09, 0.06, { b: 0 }); }
    K.pop();
  }
  K.push(0, y2 + 2.1, 0, HP); hipRoof(K, 0, 0, 0, 4.4, 3.1, 2.1, { lift: 0.75 }); K.pop();
  spire(K, 0, y2 + 4.0, 0, 2.4);
  H.flag(0, y2 + 5.5, 0, S.wind, 3.2, 1.0, col);
  K.pop();
}

/** Gilded crest on the face of the main arch. */
function crest(K, S) {
  const y = crownY(S, 0) + 0.45;
  for (const sz of [1, -1]) {
    K.push(0, y, sz * (S.bw + 0.35), sz > 0 ? 0 : Math.PI);
    const r = 0.95;
    medallion(K, r, C.red, 24);
    gold(K);
    for (let i = 0; i < 12; i++) { const t = (i / 12) * TAU; K.ball(Math.cos(t) * r, Math.sin(t) * r, 0.26, 0.11, 0.11, 0.09, 6, 4, { ao: 0 }); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const h = 0.35 - i * 0.3, l = 4.4 - i * 1.0, drop = (x) => S.deckY(x) - S.deckY(0);
      K.tube(curve([[s * r, h, 0], [s * l * 0.55, h + 0.12 + drop(l * 0.55), -0.05], [s * l, h + drop(l) + (i ? -0.08 : 0.18), -0.1]], 8), (t) => 0.16 - t * 0.13, 5);
    }
    K.pop();
  }
}

/** Twin gilded ribs springing between the towers. */
function crown(K, H, S) {
  const x0 = T1 - 1.4, y0 = S.deckY(T1) + TOP - 1.5, rise = 6.4, rz = S.bw - 0.1, gap = 2.0;
  const rib = (t, z, o = 0) => { const a = lerp(-x0, x0, t), k = Math.max(0, 1 - (a / x0) ** 2); return [a, y0 + rise * Math.pow(k, 0.75) - o * (0.4 + 0.6 * (1 - k)), z]; };
  for (const sz of [1, -1]) {
    const z = sz * rz, path = (o) => Array.from({ length: 33 }, (_, i) => rib(i / 32, z, o));
    gold(K); K.sweep(path(0), chamferRect(0.55, 0.68, 0.14));
    lacquer(K); K.sweep(path(gap), chamferRect(0.4, 0.44, 0.1));
    gold(K);
    for (let i = 1; i < 16; i++) { const t = i / 16; if (Math.abs(t - 0.5) > 0.18) K.rod(rib(t, z, gap), rib(t, z), 0.11, 0.11, 6, { top: false }); }
    // the middle challenger's banners hang from the haunches, framing the view of the falls
    for (const t of [0.17, 0.83]) {
      const [a, y] = rib(t, z, gap);
      gold(K); K.rod([a, y, z], [a, y - 0.7, z], 0.05, 0.05, 6);
      K.ball(a, y - 0.7, z, 0.16, 0.16, 0.16, 8, 5, { ao: 0 });
      arm(K, H, CHALLENGER[0], a, y - 0.7, z, sz, (t < 0.5 ? 1 : -1) * 0.55, 1.6, 3.1);
    }
  }
  lacquer(K, C.redDark);
  for (const t of [0.3, 0.4, 0.6, 0.7]) K.beam(rib(t, -rz), rib(t, rz), 0.3, 0.3, { b: 0.05 });
  for (const t of [0.3, 0.7]) for (const o of [-2.6, 2.6]) {
    const [a, y] = rib(t, 0);
    K.mat(C.ink); K.rod([a, y, o], [a, y - 0.6, o], 0.025, 0.025, 4, { top: false }); paperLantern(K, a, y - 1.0, o, 1.2);
  }
  const top = rib(0.5, 0)[1];
  gold(K); K.beam([0, top, -rz], [0, top, rz], 0.8, 0.6, { b: 0.1 });
  for (const sz of [1, -1]) {
    K.push(0, top - 0.3, sz * (rz + 0.35), sz > 0 ? 0 : Math.PI); medallion(K, 1.15, C.red, 24); K.pop();
    // the same crest turned toward the deck
    K.push(sz * 0.3, top - 0.5, 0, sz * HP); medallion(K, 1.0, C.red, 24); K.pop();
  }
  gold(K); K.lathe(0, top + 0.25, 0, [[0.65, 0], [0.42, 0.42], [1.05, 0.85], [0, 0.85]], 12);
  nugget(K, 0, top + 1.95, 0, 1.2);
}

/** Banner masts over the outer piers, strung with pennants and lanterns. */
function masts(K, H, S, s) {
  const a = s * T2, y = S.deckY(a), ch = CHALLENGER[a];
  for (const sz of [-1, 1]) {
    const z = sz * (S.bw + 0.15);
    stone(K, C.stone, 'masonry'); K.us *= 0.7; K.box(a, y - 1.2, z, 1.15, 2.4, 1.15, { b: 0.07 });
    stone(K, C.ivory); K.box(a, y + 0.6, z, 1.0, 1.2, 1.0, { b: 0.07 });
    K.box(a, y + 1.28, z, 1.25, 0.22, 1.25, { b: 0.05 });
    gold(K); K.box(a, y + 0.02, z, 1.25, 0.18, 1.25, { b: 0.04 });
    K.push(a, y + 0.65, z + sz * 0.55, sz > 0 ? 0 : Math.PI); medallion(K, 0.3, C.redDark, 12); K.pop();
    lacquer(K); K.cyl(a, y + 1.3, z, 0.19, 0.13, 4.6, 10);
    gold(K); K.cyl(a, y + 1.35, z, 0.25, 0.24, 0.25, 10); K.cyl(a, y + 5.3, z, 0.18, 0.18, 0.2, 10, { b: 0 });
    finial(K, a, y + 5.9, z, 0.26);
    arm(K, H, ch, a, y + 5.4, z, sz, s * 0.75, 1.6, 3.2);
    S.rect(a, z, 0.55, 0.55, 6);
    festoon(K, H, [s * (T1 + 1.9), S.deckY(T1) + TOP - 0.7, z], [a, y + 4.9, z], 0.9, 7);
    festoon(K, H, [a, y + 4.9, z], [s * (GATE - 0.3), 6.2, sz * 5.9], 0.9, 7);
  }
}

function festoon(K, H, A, Bp, drop, n) {
  const at = (t) => [lerp(A[0], Bp[0], t), lerp(A[1], Bp[1], t) - drop * 4 * t * (1 - t), lerp(A[2], Bp[2], t)];
  K.mat(0xf0e0c0, 'rope'); K.tube(Array.from({ length: 11 }, (_, i) => at(i / 10)), 0.035, 4);
  for (let i = 1; i < n; i++) { const p = at(i / n); if (i % 3 === 0) paperLantern(K, p[0], p[1] - 0.4, p[2], 1.0); else H.pennant(p[0], p[1], p[2], 0, 0.65, BANNERS[i % 5]); }
}

/** Ceremonial gateway at each end, after the gate on the arena's approach road. */
function gateway(K, H, S, s) {
  const { B } = S, a = s * GATE, w = 5.9, h = 7.6;
  // local X across the deck, local +Z away from the bridge
  K.push(a, 0, 0, s * HP);
  const toW = (x, z) => { const p = K.world(x, 0, z); return [p.x, p.z]; };
  for (const q of [-1, 1]) {
    const [wx, wz] = toW(q * w, 0);
    if (!B.G.clear(wx, wz, 1.0)) B.skipped.push([wx, wz]);
    B.rect(wx, wz, 0.95, 0.95, 0, 8); B.mow(wx, wz, 1.1, 1.1); B.take(wx, wz, 3);
    stone(K, C.stoneDark, 'masonry'); K.box(q * w, 0.1, 0, 1.8, 2.6, 1.8, { b: 0.1 });
    stone(K, C.ivory); K.box(q * w, 1.5, 0, 2.05, 0.3, 2.05, { b: 0.06 });
    gold(K); K.box(q * w, 0.5, 0, 1.95, 0.25, 1.95, { b: 0.05 });
    lacquer(K); K.cyl(q * w, 1.6, 0, 0.55, 0.46, h - 1.6, 14, { k0: 0.8, top: false });
    gold(K); K.cyl(q * w, 1.65, 0, 0.63, 0.61, 0.4, 14); K.cyl(q * w, h - 2.9, 0, 0.56, 0.56, 0.28, 14, { b: 0 });
    K.tube(curve([[q * w, h - 3.6, 0], [q * (w - 0.3), h - 2.8, 0], [q * (w - 1.3), h - 2.45, 0]], 6), 0.12, 6);
    // side wing carrying a banner
    const [ox, oz] = toW(q * (w + 3.4), 0);
    if (B.G.clear(ox, oz, 0.5)) {
      stone(K, C.stoneDark, 'masonry'); K.box(q * (w + 3.4), 0.1, 0, 1.1, 1.8, 1.1, { b: 0.08 });
      lacquer(K); K.cyl(q * (w + 3.4), 1.0, 0, 0.32, 0.28, 3.8, 10);
      K.box(q * (w + 1.8), 4.5, 0, 4.2, 0.38, 0.38, { b: 0.05 });
      gold(K); K.box(q * (w + 1.9), 4.85, 0, 4.4, 0.24, 0.85, { b: 0.06 });
      finial(K, q * (w + 3.4), 4.95, 0, 0.3);
      const ch = s < 0 ? (q < 0 ? 0 : 1) : (q < 0 ? 3 : 4);
      banner(H, ch, q * (w + 1.95), 4.28, 0.25, 0, 1.7, 3.1);
      const [mx, mz] = toW(q * (w + 1.9), 0); B.rect(mx, mz, 2.0, 0.4); B.take(mx, mz, 2.5);
    }
    // lanterns on both faces of the pillar
    for (const f of [-1, 1]) {
      gold(K); K.tube(curve([[q * w, 3.9, f * 0.4], [q * w, 4.3, f * 0.9], [q * w, 4.2, f * 1.3]], 5), 0.06, 5);
      paperLantern(K, q * w, 3.65, f * 1.3, 1.3);
    }
  }
  lacquer(K); K.box(0, h - 2.2, 0, w * 2 + 2.6, 0.55, 0.6, { b: 0.08 });
  lacquer(K, C.redDark); K.box(0, h - 0.2, 0, w * 2 + 2.2, 0.7, 1.0, { b: 0.08 });
  for (const x of [-4.2, 4.2]) { lacquer(K); K.box(x, h - 1.2, 0, 0.4, 1.6, 0.45, { b: 0.05 }); }
  // name board
  const sy = h - 1.25, sw = 6.4, sh = 1.25;
  K.mat(C.ink, 'plain'); K.box(0, sy, 0, sw + 0.2, sh + 0.15, 0.7, { b: 0.05 });
  gold(K); K.box(0, sy, 0, sw + 0.5, sh + 0.4, 0.6, { b: 0.06 });
  for (const f of [-1, 1]) B.banners.sign(K.world(0, sy, f * 0.36).toArray(), f * s > 0 ? Math.PI : 0, sw, sh);
  for (const q of [-1, 1]) { K.mat(C.ink); K.rod([q * 3.6, h - 2.4, 0], [q * 3.6, h - 2.7, 0], 0.03, 0.03, 4, { top: false }); paperLantern(K, q * 3.6, h - 3.1, 0, 1.2); }
  hipRoof(K, 0, h + 0.25, 0, w + 2.6, 2.2, 1.9, { lift: 0.8, lanterns: true });
  // nugget crest on the ridge
  gold(K); K.lathe(0, h + 2.2, 0, [[0.5, 0], [0.32, 0.3], [0.75, 0.6], [0, 0.6]], 12);
  nugget(K, 0, h + 3.4, 0, 0.75);
  K.pop();
}
