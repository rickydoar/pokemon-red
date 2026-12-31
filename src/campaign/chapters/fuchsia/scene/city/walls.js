import { sign, flagPole, bunting, ballBadge, disc } from '../../../../../hd/world/civic/common.js';
import { P, FX, CFX, HP, Q, NB, mix, mul, curve, lacquer, gold, roof, gable, gableWall, thatchCone, spire, chochin, lanternLine, nobori, moonWindow, slats, logBeam, lash, blossomPts, starPts } from './kit.js';

// The city wall, its corner turrets and the four gateways.

const WALL_H = 3.3, TH = 1.0;
const SIGN = { bg: '#5a2444', fg: '#ffe6ee', edge: '#f0b860', frame: P.woodDark, tex: 'wood', r: 0.06, size: 0.7, style: 'serif', track: 0.06 };
const WOODSIGN = { bg: '#6a4026', fg: '#ffe9b8', edge: '#e0b060', frame: 0x5a3a24, tex: 'wood', r: 0.08, size: 0.74, shadow: 'rgba(30,12,0,0.6)' };

/** One straight run of wall. Local +Z faces into the city, inner face at z = 0, spanning x in [-len/2, len/2]. */
function run(C, len, o = {}) {
  const { K } = C, hl = len / 2, H = WALL_H, base = 1.0, zc = -TH / 2 - 0.25;
  // battered stone footing
  K.mat(P.stoneDark, 'masonry'); K.us *= 0.8;
  K.grid(1, 1, (u, v) => [-hl + len * u, -0.6 + v * (base + 0.6), 0.05 - v * 0.25, 0.75 + v * 0.25], { su: len, sv: base + 0.6 });
  K.grid(1, 1, (u, v) => [-hl + len * u, -1.5 + v * (base + 1.5), zc * 2 - 0.05 + v * 0.25, 0.75 + v * 0.25], { su: len, sv: base + 1.5, flip: true });
  K.mat(P.stoneLight, 'stone'); K.box(0, base + 0.05, zc, len, 0.16, TH + 0.24, { b: 0.04 });
  // plaster body
  const y0 = base + 0.1, y1 = H;
  K.mat(P.blush, 'plaster');
  for (const s of [1, -1]) {
    const z = zc + s * (TH / 2 - 0.1), n = [0, 0, s];
    const row = (a, b, ka, kb) => K.face([[-hl, a, z], [hl, a, z], [hl, b, z], [-hl, b, z]], n, [ka, ka, kb, kb]);
    row(y0, y0 + 0.8, 0.86, 1); row(y0 + 0.8, y1 - 0.6, 1, 1); row(y1 - 0.6, y1, 1, 0.72);
  }
  // timber framing
  const bays = Math.max(1, Math.round(len / 4)), bw = len / bays;
  K.mat(P.woodDark, 'wood');
  K.box(0, y1 - 0.12, zc, len, 0.26, TH - 0.06, NB);
  K.box(0, y0 + 0.55, zc, len, 0.1, TH - 0.12, NB);
  for (let i = 0; i <= bays; i++) K.box(-hl + i * bw, (y0 + y1) / 2, zc, 0.24, y1 - y0, TH - 0.04, { b: 0.03, ao: 0.2 });
  // white bands in the manner of a temple wall
  K.mat(P.white, 'plaster');
  for (const y of [y1 - 0.55, y1 - 0.8]) K.box(0, y, zc, len, 0.09, TH - 0.17, NB);
  // tiled coping
  const cw = TH / 2 + 0.45, rise = 0.55;
  for (const s of [1, -1]) {
    K.mat(P.rose, 'shingle', CFX.enamel);
    K.grid(1, 3, (u, v) => [-hl + len * u, y1 + rise * (0.3 * v + 0.7 * v * v) + 0.1, zc + s * cw * (1 - v), 0.85 + v * 0.2], { su: len, sv: 1.2, flip: s < 0 });
    K.mat(P.woodDark, 'planks'); K.face([[-hl, y1, zc + s * cw], [hl, y1, zc + s * cw], [hl, y1, zc], [-hl, y1, zc]], [0, -1, 0], 0.7);
    K.box(0, y1 + 0.05, zc + s * cw, len, 0.16, 0.08, NB);
    if (Q > 0.5) {
      K.mat(P.roseLight, 'clay', CFX.enamel);
      const n = Math.round(len / (s > 0 || o.outer ? 0.6 : 1.2));
      for (let i = 0; i < n; i++) {
        const x = -hl + ((i + 0.5) / n) * len, b = K.n;
        for (let k = 0; k <= 2; k++) {
          const v = k / 2, y = y1 + rise * (0.3 * v + 0.7 * v * v) + 0.1, z = zc + s * cw * (1 - v);
          K.v(x - 0.09, y, z, -1, 0.5, s * 0.5, 0, v, 0.7); K.v(x, y + 0.09, z, 0, 1, s * 0.5, 0.1, v, 1.1); K.v(x + 0.09, y, z, 1, 0.5, s * 0.5, 0.2, v, 0.7);
          if (k) { const a = b + (k - 1) * 3; K.quad(a, a + 1, a + 4, a + 3); K.quad(a + 1, a + 2, a + 5, a + 4); }
        }
      }
    }
  }
  K.mat(P.plum, 'clay', CFX.enamel); K.box(0, y1 + rise + 0.14, zc, len, 0.26, 0.3, { b: 0.06 });
  K.mat(P.white, 'plaster'); K.box(0, y1 + rise + 0.12, zc, len + 0.01, 0.06, 0.32, NB);

  // ornaments in some bays
  for (let i = 0; i < bays; i++) {
    const x = -hl + (i + 0.5) * bw, k = (i + (o.seed || 0)) % 4;
    for (const s of o.outer ? [1, -1] : [1]) {
      K.push(x, 0, zc + s * (TH / 2 - 0.1), s > 0 ? 0 : Math.PI);
      if (k === 1) {
        lacquer(K, P.rose); disc(K, 0, 2.05, 0, 0.42, 0.05, 16, 0);
        K.mat(P.white, 'plain', CFX.enamel); K.push(0, 2.05, 0.06); K.extrude(blossomPts(0.32), 0, 0.04, { b: 0, back: false }); K.pop();
      } else if (k === 3) {
        // climbing bougainvillea
        const ox = K.rnd(-0.8, 0.8), bl = K.pick([0xff4a90, 0xff70a8, 0xd84ac0]);
        for (let j = 0; j < 5; j++) {
          const t = j / 4, px = ox + Math.sin(t * 5) * 0.5 + t * 0.6, py = 0.5 + t * 2.6, r = 0.45 + t * 0.35;
          K.mat(P.leafDark, 'leaf', FX.leaf); K.ball(px, py, 0.12 + (t > 0.9 ? 0.4 : 0), r * 0.8, r * 0.7, 0.25, 6, 4, { ao: 0.4 });
          C.clump(px, py, 0.3 + (t > 0.9 ? 0.45 : 0), r * 1.3, r * 1.1, 0.45, { col: P.leaf, bloom: bl, n: 8, size: r * 1.7 });
        }
      }
      K.pop();
    }
  }
}

/** Corner turret. */
function turret(C) {
  const { K } = C, w = 2.6;
  K.mat(P.stoneDark, 'masonry'); K.us *= 0.7;
  K.lathe(0, -2, 0, [[(w + 0.9) * 1.414, 0, 0.7], [(w + 0.3) * 1.414, 3.5], [(w + 0.1) * 1.414, 5.6], [0, 5.6]], 4, { a0: Math.PI / 4, crease: 2 });
  K.mat(P.stoneLight, 'stone'); K.box(0, 3.65, 0, w * 2 + 0.5, 0.25, w * 2 + 0.5, { b: 0.05 });
  const storey = (hw, y, h) => {
    K.mat(P.blush, 'plaster'); K.box(0, y + h / 2, 0, hw * 2, h, hw * 2, { b: 0, ao: 0.15 });
    K.mat(P.woodDark, 'boards'); K.box(0, y + 0.4, 0, hw * 2 + 0.08, 0.8, hw * 2 + 0.08, NB);
    for (let i = 0; i < 4; i++) {
      K.push(0, y, 0, i * HP); K.push(0, 0, hw);
      K.mat(P.woodDark, 'wood'); K.box(hw, h / 2, 0, 0.26, h, 0.26, NB); K.box(0, h - 0.15, 0.04, hw * 2, 0.3, 0.14, NB);
      slats(K, 0, h * 0.62, hw * 1.1, h * 0.36, P.woodDark, 0xd8a060, 0.25, true);
      K.pop(); K.pop();
    }
  };
  storey(w - 0.2, 3.75, 2.6);
  roof(K, 0, 6.2, 0, w + 1.1, w + 1.1, 1.3, { top: [1.6, 1.6], lift: 0.6, hornCol: P.gold, gap: 0.7 });
  storey(1.6, 7.2, 2.0);
  roof(K, 0, 9.1, 0, 2.9, 2.9, 2.0, { ridge: 0, lift: 0.7, hornCol: P.gold, gap: 0.7 });
  spire(K, 0, 10.9, 0, 2.2);
}

/** Roofed gateway. Local +Z faces the city; the opening spans ±g. */
function gateway(C, g, inner, outer, o = {}) {
  const { K } = C, px = g + 0.55, H = 5.6, D = 1.3, zc = -0.7;
  K.push(0, 0, zc);
  for (const s of [-1, 1]) {
    // flanking pier
    K.mat(P.stoneDark, 'masonry'); K.box(s * (px + 1.3), 0.6, 0, 2.6, 2.4, D * 2 + 0.2, { b: 0.08, ao: 0.3 });
    K.mat(P.stoneLight, 'stone'); K.box(s * (px + 1.3), 1.85, 0, 2.8, 0.2, D * 2 + 0.4, { b: 0.05 });
    K.mat(P.blush, 'plaster'); K.box(s * (px + 1.4), 3.7, 0, 2.2, 3.6, D * 2 - 0.4, { b: 0, ao: 0.2 });
    K.mat(P.woodDark, 'wood');
    for (const q of [-1, 1]) { K.box(s * (px + 2.5), 3.7, q * (D - 0.2), 0.3, 3.7, 0.3, NB); K.push(s * (px + 1.45), 0, q * (D - 0.2), q > 0 ? 0 : Math.PI); moonWindow(K, 0, 3.7, 0.6, { paper: 0xe0a0b0 }); K.pop(); K.mat(P.woodDark, 'wood'); }
    for (const q of [-1, 1]) {
      lacquer(K, o.col ?? P.lacquer); K.cyl(s * px, 0, q * D, 0.38, 0.33, H, 12, { k0: 0.8 });
      K.mat(P.ink, 'plain', CFX.enamel); K.cyl(s * px, -0.2, q * D, 0.5, 0.46, 0.9, 12);
      gold(K); for (const y of [0.7, H - 1.2]) K.cyl(s * px, y, q * D, 0.42 - y * 0.01, 0.42 - y * 0.01, 0.14, 12, { b: 0 });
    }
    K.mat(P.wood, 'planks'); K.box(s * (g + 0.12), 2.3, 0, 0.16, 4.4, D * 2 - 0.5, { b: 0.02, grain: 1 });
    gold(K); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) K.ball(s * (g + 0.03), 0.8 + i * 1.0, -0.6 + j * 0.6, 0.05, 0.07, 0.07, 5, 3);
    K.mat(P.woodDark, 'wood'); K.box(s * px, H - 0.3, 0, 0.4, 0.5, D * 2 + 1.2);
    // bracket arms
    for (const q of [-1, 1]) { lacquer(K, mul(o.col ?? P.lacquer, 0.85)); K.beam([s * px, H - 1.6, q * D], [s * (px - 1.2), H - 0.5, q * D], 0.22, 0.22); }
  }
  // lintels and frieze
  for (const q of [-1, 1]) {
    lacquer(K, o.col ?? P.lacquer); K.box(0, H - 0.4, q * D, px * 2 + 6.4, 0.55, 0.45, { b: 0.05 });
    K.mat(P.woodDark, 'wood'); K.box(0, H + 0.9, q * D, px * 2 + 6, 0.4, 0.5, { b: 0.04 });
    gold(K); for (const s of [-1, 1]) K.box(s * (px + 3.2), H - 0.4, q * D, 0.2, 0.6, 0.5, NB);
  }
  K.mat(P.cream, 'plaster'); K.box(0, H + 0.3, 0, px * 2 + 5, 1.2, D * 2 - 0.3, NB);
  K.mat(P.woodDark, 'planks'); K.box(0, H - 0.35, 0, px * 2, 0.1, D * 2, NB);
  for (const q of [1, -1]) {
    K.push(0, 0, q * (D + 0.05), q > 0 ? 0 : Math.PI);
    sign(C, q > 0 ? inner : outer, 0, H + 0.35, 0.05, 5.2, 1.05, { ...SIGN, px: 160 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) slats(K, s * (3.6 + i * 1.4), H + 0.3, 1.0, 0.7, o.col ?? P.lacquer, 0x4a2a3a, 0.2);
    K.pop();
  }
  // brackets under the eaves
  K.mat(P.woodDark, 'wood');
  for (let x = -px - 2.4; x <= px + 2.5; x += 1.2) for (const q of [-1, 1]) K.box(x, H + 1.15, q * (D + 0.4), 0.3, 0.3, 0.9, NB);
  K.mat(P.woodDark, 'planks'); K.box(0, H + 1.3, 0, px * 2 + 5.4, 0.9, D * 2 + 0.4, NB);
  roof(K, 0, H + 1.25, 0, px + 4.2, D + 1.9, 2.8, { col: o.roof ?? P.rose, rib: o.rib ?? P.roseLight, ridge: px + 1.2, lift: 1.0, th: 0.24, hornCol: P.gold, edge: P.woodDark });
  // hanging lanterns
  for (const s of [-1, 1]) for (const q of [-1, 1]) chochin(K, s * (g - 1.3), H - 1.45, q * (D + 0.1), 1.5, o.lamp ?? P.lampRed, { cord: 0.3, tall: 1.25, band: P.ink, tassel: P.gold });
  for (const s of [-1, 1]) { K.push(s * (px + 3.3), 0, D + 0.6, s > 0 ? 0 : Math.PI); nobori(C, 4.6, o.flag ?? P.rose); K.pop(); }
  K.pop();
}

/** The grand timber gate to the Safari Zone. */
function safariGate(C, g) {
  const { K } = C, px = g + 0.9, H = 6.4, D = 1.6, zc = -0.8, dark = 0x6e4630, log = P.log;
  K.push(0, 0, zc);
  for (const s of [-1, 1]) {
    // watchtower of lashed logs
    const cx = s * (px + 1.7), tw = 1.7;
    K.mat(P.stoneDark, 'masonry'); K.box(cx, 0.5, 0, tw * 2 + 0.8, 2.0, D * 2 + 0.8, { b: 0.1, ao: 0.3 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      K.mat(K.vary(log, 0.08), 'wood'); K.cyl(cx + a * tw, 1.0, b * D, 0.42, 0.34, 9.2, 10, { k0: 0.8 });
      for (const y of [2.2, H - 0.6, 9.4]) lash(K, cx + a * tw, y, b * D, 0.39, 3);
    }
    for (const b of [-1, 1]) {
      logBeam(K, [cx - tw, 2.0, b * D], [cx + tw, H - 0.4, b * D], 0.16, dark, 6); logBeam(K, [cx + tw, 2.0, b * D], [cx - tw, H - 0.4, b * D], 0.16, dark, 6);
      logBeam(K, [cx - tw - 0.5, H, b * D], [cx + tw + 0.5, H, b * D], 0.26, log);
      logBeam(K, [cx - tw, H + 1.2, b * D], [cx + tw, H + 1.2, b * D], 0.1, dark, 6);
    }
    for (const a of [-1, 1]) { logBeam(K, [cx + a * tw, 2.0, -D], [cx + a * tw, H - 0.4, D], 0.16, dark, 6); logBeam(K, [cx + a * tw, H, -D - 0.5], [cx + a * tw, H, D + 0.5], 0.26, log); logBeam(K, [cx + a * tw, H + 1.2, -D], [cx + a * tw, H + 1.2, D], 0.1, dark, 6); }
    K.mat(P.deck, 'planks'); K.box(cx, H + 0.3, 0, tw * 2 + 0.8, 0.2, D * 2 + 0.8, { b: 0.03 });
    // balusters
    K.mat(dark, 'wood'); for (let i = -3; i <= 3; i++) for (const b of [-1, 1]) K.box(cx + i * 0.45, H + 0.8, b * D, 0.08, 0.8, 0.08, NB);
    // woven screen in the lower bay
    K.mat(P.khaki, 'thatch'); K.box(cx, 3.9, 0, tw * 2 - 0.4, 4.6, D * 2 - 0.6, { b: 0, ao: 0.3 });
    thatchCone(K, cx, 10.0, 0, 3.6, 3.6, P.straw, 12);
    flagPole(C, cx, 14.4, 0, 1.6, 2.0, 0.9, [P.olive, 0xe8a040, P.olive], { pennant: true, pole: dark });
    chochin(K, cx, 8.6, 0, 1.6, P.lamp, { cord: 2.4, tall: 1.2 });
    // shield and crossed spears on the tower face
    for (const q of [1, -1]) {
      K.push(cx, 4.0, q * (D + 0.35), q > 0 ? 0 : Math.PI);
      K.mat(dark, 'wood'); for (const e of [-1, 1]) K.rod([-e * 1.3, -1.6, 0], [e * 1.3, 1.6, 0], 0.06, 0.06, 5);
      K.mat(0xc8ccd0, 'plain', FX.gloss); for (const e of [-1, 1]) K.rod([e * 1.3, 1.6, 0], [e * 1.65, 2.03, 0], 0.14, 0, 5);
      K.mat(0x8a5a34, 'wood'); K.push(0, 0, 0.1, 0, 0, 0, [0.8, 1.2, 1]); disc(K, 0, 0, 0, 1.1, 0.12, 20, 0.04); K.pop();
      ballBadge(K, 0, 0, 0.22, 0.62, { top: 0x6a8a3a, bottom: 0xe8d8a8, rim: 0xe0b060 });
      K.pop();
    }
    // palisade wing
    for (let i = 0; i < 9; i++) {
      const x = s * (px + 4.0 + i * 0.55), h = 5.2 - i * 0.22 + K.rnd(-0.15, 0.15);
      K.mat(K.vary(log, 0.1), 'wood'); K.lathe(x, -0.5, 0.6, [[0.28, 0, 0.7], [0.27, h, 1], [0, h + 0.6, 1.15]], 7);
    }
    logBeam(K, [s * (px + 3.7), 1.4, 0.95], [s * (px + 8.6), 1.4, 0.95], 0.14, dark, 6);
    logBeam(K, [s * (px + 3.7), 3.0, 0.95], [s * (px + 8.6), 3.0, 0.95], 0.14, dark, 6);
    // great tusk curving over the entrance
    K.mat(0xf4ead2, 'plain', CFX.enamel);
    K.tube(curve([[s * (px - 0.3), 0, D + 0.9], [s * (px - 0.2), 2.5, D + 1.2], [s * (px - 1.0), 4.8, D + 1.3], [s * (px - 2.6), 6.2, D + 1.3]], 10), (t) => 0.42 - t * 0.38, 10, { k: (t) => 0.8 + t * 0.25 });
    K.mat(P.stoneDark, 'stone'); K.cyl(s * (px - 0.3), -0.3, D + 0.9, 0.7, 0.6, 0.8, 10);
    gold(K); K.cyl(s * (px - 0.28), 1.2, D + 1.05, 0.44, 0.43, 0.2, 10);
    // knee braces
    for (const b of [-1, 1]) logBeam(K, [s * px, H - 2.0, b * D], [s * (px - 1.8), H - 0.2, b * D], 0.18, dark, 6);
  }
  // span
  for (const b of [-1, 1]) { logBeam(K, [-px - 0.6, H, b * D], [px + 0.6, H, b * D], 0.38, log, 10); logBeam(K, [-px - 0.6, H + 2.6, b * D], [px + 0.6, H + 2.6, b * D], 0.3, log, 10); }
  K.mat(P.deck, 'planks'); K.box(0, H + 0.3, 0, px * 2, 0.2, D * 2, { b: 0.03 });
  K.mat(0x9a6a44, 'boards'); K.box(0, H + 1.45, 0, px * 2, 2.2, D * 2 - 0.8, NB);
  for (const q of [1, -1]) {
    K.push(0, 0, q * (D - 0.35), q > 0 ? 0 : Math.PI);
    sign(C, q > 0 ? 'SAFARI ZONE' : 'FUCHSIA CITY', 0, H + 1.5, 0.3, 8.2, 1.5, { ...WOODSIGN, bg: '#4e5a2a', fg: '#fff0c0', px: 180, f: 0.16, d: 0.2 });
    K.mat(dark, 'wood'); K.box(0, H + 1.5, 0.15, 7, 1.0, 0.4, NB);
    K.pop();
  }
  // great gabled thatch over the span
  K.push(0, 0, 0, HP);
  const gw = px + 0.6, G = gable(K, D + 1.6, gw, H + 2.8, 4.2, { col: P.straw, tex: 'thatch', fx: 0, bend: 0.15, kick: 0.2, th: 0.5, simple: true, edge: dark, barge: dark, trim: P.strawDark, rw: 0.6, under: P.strawDark });
  // thatch courses
  for (const s of [1, -1]) for (let l = 0; l < 5; l++) {
    const d0 = gw * (1 - l / 5), d1 = gw * (1 - (l + 1.3) / 5);
    K.mat(mix(P.straw, P.strawDark, (l % 2) * 0.3), 'thatch');
    const n = Math.round(14 * Math.min(1, Q));
    K.grid(n, 2, (u, v) => { const d = d0 + (Math.max(0, d1) - d0) * v, j = v ? 0 : Math.sin(u * 50 + l) * 0.08; return [-(D + 1.7) + u * (D + 1.7) * 2, G.Y(d) + 0.55 + 0.2 * (1 - v) + j, s * (d + 0.15 * (1 - v)), 1.12 - v * 0.4]; }, { su: 6, sv: 1.5, flip: s < 0 });
    K.grid(n, 1, (u, v) => [-(D + 1.7) + u * (D + 1.7) * 2, G.Y(d0) + 0.75 + Math.sin(u * 50 + l) * 0.08 - v * 0.3, s * (d0 + 0.15)], { su: 6, sv: 0.3, n: () => [0, 0.2, s] });
  }
  K.pop();
  for (const q of [1, -1]) {
    K.push(0, 0, q * (D + 0.6), q > 0 ? 0 : Math.PI);
    K.mat(0xb08050, 'boards'); gableWall(K, G, gw - 0.3, H + 2.8);
    K.mat(dark, 'wood'); K.box(0, H + 2.95, 0.1, gw * 2, 0.35, 0.3);
    for (const s of [-1, 1]) { K.beam([s * 1.6, H + 3.0, 0.1], [s * 1.6, G.Y(1.6), 0.1], 0.25, 0.2, { up: [0, 0, 1] }); K.beam([s * 4.6, H + 3.0, 0.1], [s * 1.7, H + 4.8, 0.1], 0.22, 0.18, { up: [0, 0, 1] }); }
    ballBadge(K, 0, H + 4.4, 0.1, 1.05, { top: 0x6a8a3a, rim: 0xe0b060, glow: true });
    // crossed horns at the apex
    for (const s of [-1, 1]) logBeam(K, [-s * 1.0, H + 6.4, 1.15], [s * 1.1, H + 8.6, 1.15], 0.16, dark, 6);
    K.pop();
  }
  // bunting and lanterns across the opening
  lanternLine(K, [-px + 0.4, H - 0.4, D + 0.5], [px - 0.4, H - 0.4, D + 0.5], 0.5, 7, [P.lamp, 0xffa040], 1.0);
  for (const s of [-1, 1]) {
    K.push(s * (px + 5.5), 0, D + 2.6, s > 0 ? 0 : Math.PI); nobori(C, 5.2, P.olive, { trim: 0xf0c060, mark: starPts(0.3, 5, 0.45) }); K.pop();
    bunting(C, [s * (px + 5.5), 4.9, D + 2.6], [s * (px + 1.7), H + 0.2, D + 0.4], 0.4, 7, [P.olive, 0xe8a040, 0xfff0d0]);
  }
  K.pop();
}

/** A modest marker where the road leaves the map. */
export function exitMarker(K, C, p) {
  if (p.link === 'sea_e') return; // dressed with the beach
  const safari = p.link === 'safari', w = 5.2;
  const text = { route15: 'ROUTE 15', route18: 'ROUTE 18', safari: 'SAFARI ZONE' }[p.link] || 'EXIT';
  for (const s of [-1, 1]) {
    K.mat(K.vary(P.log, 0.08), 'wood'); K.cyl(s * w, -1, 0, 0.3, 0.26, 6.2, 8, { k0: 0.7 });
    K.mat(P.stoneDark, 'stone'); for (let i = 0; i < 5; i++) K.ball(s * w + Math.cos(i * 1.26) * 0.4, 0.1, Math.sin(i * 1.26) * 0.4, 0.35, 0.28, 0.3, 6, 4, { wob: 0.15 });
    lash(K, s * w, 4.3, 0, 0.27);
    chochin(K, s * (w - 0.9), 3.9, 0, 1.1, safari ? P.lamp : P.lampPink, { cord: 0.5 });
  }
  logBeam(K, [-w - 1, 4.8, 0], [w + 1, 4.8, 0], 0.24, P.log);
  logBeam(K, [-w - 0.5, 5.3, 0], [w + 0.5, 5.3, 0], 0.14, 0x6e4630, 6);
  K.mat(0x5a3a24, 'wood'); K.box(0, 5.9, 0, 4.6, 1.2, 0.16, { b: 0.03 });
  C.label(text, 0, 5.9, 0.09, 4.3, 0.95, { bg: safari ? '#4e5a2a' : '#6a4026', fg: '#fff0c8', edge: '#e0b060' }, 128);
}

export function buildWalls(X) {
  const { WALL, GATES, GATE_W: g } = X.D.plan;
  const { x0, x1, z0, z1 } = WALL;
  const side = (ax, az, bx, bz, gapAt, gap, o = {}) => {
    const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
    const ry = Math.atan2(-dz, dx); // local +X along the run, local +Z = (-dz, dx)
    for (const [a, b] of [[0, gapAt - gap], [gapAt + gap, len]]) {
      const n = Math.ceil((b - a) / 24), l = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const m = a + (i + 0.5) * l;
        X.put(ax + dx * m, az + dz * m, ry, (K, C) => run(C, l, { ...o, seed: i }), { y: 0 });
      }
      const m = (a + b) / 2, cx = ax + dx * m + dz * 0.75, cz = az + dz * m - dx * 0.75;
      X.A.rect(cx, cz, (b - a) / 2, 0.7, ry, 4);
    }
  };
  side(x0 - 1, z0, x1 + 1, z0, GATES.n[0] - x0 + 1, g + 3.5);
  side(x1 + 1, z1, x0 - 1, z1, x1 + 1 - GATES.s[0], g + 2.5, { outer: true }); // south
  side(x1, z0 - 1, x1, z1 + 1, GATES.e[1] - z0 + 1, g + 2.5);
  side(x0, z1 + 1, x0, z0 - 1, z1 + 1 - GATES.w[1], g + 2.5);

  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) X.put(x + Math.sign(x) * 0.3, z + (z < 0 ? -0.3 : 0.3), 0, (K, C) => turret(C), { y: 0 });

  const gate = (k, ry, inner, outer, o) => {
    const [x, z] = GATES[k];
    X.put(x, z, ry, (K, C) => {
      gateway(C, g, inner, outer, o);
      for (const s of [-1, 1]) { C.rect(s * (g + 1.6), -0.7, 1.6, 1.8, 0, 8); C.circ(s * (g + 3.85), 1.2, 0.2); }
    }, { y: 0 });
    X.take(x, z, 9);
  };
  gate('e', -HP, 'ROUTE 15', 'FUCHSIA CITY');
  gate('w', HP, 'ROUTE 18', 'FUCHSIA CITY');
  gate('s', Math.PI, 'FUCHSIA BEACH', 'FUCHSIA CITY', { col: 0x2f8a9a, roof: 0x3a8aa8, rib: 0x6ab4c8, lamp: P.lamp, flag: 0x2f8a9a });

  const [nx, nz] = GATES.n;
  X.put(nx, nz, 0, (K, C) => {
    safariGate(C, g);
    for (const s of [-1, 1]) {
      C.rect(s * (g + 2.6), -0.8, 2.3, 2.1, 0, 12); C.circ(s * (g + 0.6), 1.7, 0.7);
      C.rect(s * (g + 7.1), -0.1, 2.6, 0.5); C.circ(s * (g + 6.4), 3.4, 0.2);
    }
  }, { y: 0 });
  X.take(nx, nz, 9); for (const s of [-1, 1]) X.take(nx + s * 10, nz + 1, 4);
}
