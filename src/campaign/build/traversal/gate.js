import { chamferRect, curve, sag, mul, mix, FX } from '../../../hd/town/kit.js';
import { gableRoof, gableFill, lantern, bush, FLOWERS, stoneWall } from '../../../hd/town/parts.js';
import { AREAS } from '../../registry.js';
import { TAU, HP } from './kit.js';

// The default gateway between outdoor areas. Drawn only with the town kit's own effects,
// because land.js merges it into the shared scenery mesh.

/** The outdoor portal whose gateway is being drawn at the kit's origin. */
function portalHere(K) {
  const o = K.world(0, 0, 0);
  for (const id in AREAS) {
    const D = AREAS[id]; if (!D.land) continue;
    for (const k in D.portals) { const p = D.portals[k]; if (Math.abs(p.x - Math.sin(p.yaw) * 1.5 - o.x) < 0.01 && Math.abs(p.z - Math.cos(p.yaw) * 1.5 - o.z) < 0.01) return { D, p }; }
  }
  return null;
}
const afloat = ({ D, p }) => !D.surfSet.empty && D.surfSet.d(p.x, p.z) < -0.5 && D.deckSet.d(p.x, p.z) >= 0 && (D.waterSet.d(p.x, p.z) < 0.3 || D.walk.d(p.x, p.z, 4) >= 0);

/** Over open water the way is marked by a pair of tall channel buoys. */
function seaGate(K, w) {
  for (const s of [-1, 1]) {
    const x = s * (w + 1), c = s < 0 ? 0xe8503a : 0x3aa860;
    K.mat(c, 'plain', FX.gloss); K.lathe(x, -0.6, 0, [[0.6, 0], [1.0, 0.7], [0.95, 1.3]], 16);
    K.col(0xfff6ea); K.lathe(x, 0.7, 0, [[0.95, 0], [0.75, 0.5]], 16);
    K.col(c); K.lathe(x, 1.2, 0, [[0.75, 0], [0.55, 0.3], [0, 0.32]], 16);
    K.mat(0x3d4350, 'plain', FX.gloss);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; K.rod([x + Math.cos(a) * 0.5, 1.4, Math.sin(a) * 0.5], [x + Math.cos(a) * 0.15, 3.4, Math.sin(a) * 0.15], 0.05, 0.04, 5); }
    K.cyl(x, 2.3, 0, 0.36, 0.34, 0.06, 8, { bottom: true }); K.cyl(x, 3.35, 0, 0.28, 0.28, 0.1, 8, { bottom: true });
    K.mat(s < 0 ? 0xff6040 : 0x60ff90, 'plain', FX.glow); K.ball(x, 3.7, 0, 0.24, 0.28, 0.24, 10, 7);
    K.mat(c, 'plain', FX.gloss); K.lathe(x, 3.95, 0, [[0.32, 0], [0, 0.4]], 8);
    K.cyl(x, 4.2, 0, 0.03, 0.03, 1.2, 4);
    const f = [[x, 5.35, 0], [x + 1.1, 5.05, 0.1], [x, 4.75, 0]];
    K.mat(c, 'cloth'); K.face(f, [0, 0, 1]); K.face(f, [0, 0, -1]);
  }
}

/** A gateway arch. Opening faces +Z; posts stand at x = ±w. */
export function gateway(K, w = 3, col = 0x8a5a38, roof = 0xb8402e) {
  const at = portalHere(K);
  if (at && afloat(at)) return seaGate(K, Math.max(w, at.p.r));
  const H = 4.0 + Math.max(0, w - 3) * 0.3, dark = mul(col, 0.72), light = mix(col, 0xe0b080, 0.3), d = 0.55;
  for (const s of [-1, 1]) {
    const x = s * w;
    // stone footing
    K.mat(0x9a9084, 'masonry'); K.box(x, 0.0, 0, 1.15, 2.0, 1.15 + d, { b: 0.06, ao: 0.3 });
    for (let i = 0; i < 4; i++) {
      const along = i % 2 ? (1.15 + d) / 2 : 0.575, off = i % 2 ? 0.575 : (1.15 + d) / 2;
      K.push(x, 0, 0, i * HP); K.push(0, 0, off - 0.02);
      stoneWall(K, -along, along, -0.1, 0.95, { row: 0.35, cols: [0xc4b6a0, 0xb4a898, 0xcfbfa4], mortar: false, d: 0.08 });
      K.pop(); K.pop();
    }
    K.mat(0xd8ccb6, 'stone'); K.box(x, 1.06, 0, 1.35, 0.18, 1.35 + d, { b: 0.05 });
    // paired posts
    for (const q of [-1, 1]) {
      K.mat(col, 'wood'); K.box(x, (1.1 + H) / 2, q * d * 0.6, 0.42, H - 1.1, 0.42, { b: 0.06, ao: 0.15 });
      K.mat(dark, 'wood'); for (const y of [1.3, H - 1.1]) K.box(x, y, q * d * 0.6, 0.52, 0.16, 0.52, { b: 0.03 });
      K.mat(dark, 'wood');
      K.sweep(curve([[x, H - 1.3, q * d * 0.6], [x - s * 0.3, H - 0.6, q * d * 0.6], [x - s * 0.8, H - 0.2, q * d * 0.6], [x - s * 1.4, H - 0.05, q * d * 0.6]], 7), chamferRect(0.22, 0.22, 0.04), { up: [0, 0, 1] });
    }
    K.mat(dark, 'wood'); K.beam([x, 1.5, -d * 0.6], [x, H - 1.3, d * 0.6], 0.14, 0.16); K.beam([x, 1.5, d * 0.6], [x, H - 1.3, -d * 0.6], 0.14, 0.16);
    K.mat(col, 'wood'); K.box(x, H, 0, 0.4, 0.4, d * 2 + 1.0, { b: 0.05 });
    // lanterns on both faces
    for (const q of [-1, 1]) {
      K.mat(0x3d4350, 'plain', FX.gloss);
      K.tube(curve([[x, 3.0, q * 0.5], [x - s * 0.15, 3.3, q * 0.9], [x - s * 0.35, 3.25, q * 1.15], [x - s * 0.4, 3.1, q * 1.2]], 6), 0.03, 5);
      lantern(K, x - s * 0.4, 2.8, q * 1.2, 1.4);
    }
    bush(K, x + s * 0.75, 0.35, 0.55, 0.55, { flowers: FLOWERS[s > 0 ? 0 : 1], nf: 7, n: 3, fs: 0.11 });
    bush(K, x + s * 0.7, 0.3, -0.6, 0.45, { n: 3 });
  }
  // lintel
  for (const q of [-1, 1]) { K.mat(col, 'wood'); K.box(0, H + 0.1, q * d * 0.6, w * 2 + 1.8, 0.46, 0.4, { b: 0.06 }); }
  K.mat(0xf3e2c0, 'plaster'); K.box(0, H + 0.6, 0, w * 2 + 0.4, 0.6, d * 1.2, { b: 0.02 });
  K.mat(dark, 'wood'); for (let x = -w + 0.6; x < w - 0.3; x += 0.9) K.box(x, H + 0.6, 0, 0.18, 0.64, d * 1.2 + 0.1, { b: 0.02 });
  K.box(0, H + 0.98, 0, w * 2 + 1.2, 0.22, d * 1.2 + 0.6);
  // roof
  const R = gableRoof(K, { hl: w + 0.4, hd: d + 0.35, y: H + 1.1, rise: 1.1, over: 0.7, gover: 0.7, thick: 0.2, flare: 0.5, sagY: 0.25, col: roof, alt: mix(roof, 0xffc080, 0.25), trim: dark, under: light, barge: 0xfff0d8, ridge: mul(roof, 0.75), arch: 0.07, tw: 0.55, step: 0.38, lite: true });
  for (const s of [-1, 1]) {
    K.push(s * (w + 0.3), 0, 0, s * HP); K.mat(0xf3e2c0, 'plaster'); gableFill(K, R, d + 0.35, H + 1.1, w + 0.3); K.pop();
    K.mat(0xe0aa48, 'plain', FX.gloss); K.lathe(s * (w + 1.0), H + 2.25, 0, [[0.12, 0], [0.16, 0.15], [0.06, 0.3], [0, 0.6]], 8);
  }
  // hanging crest
  const cy = H - 0.62;
  K.mat(0x3d4350, 'plain', FX.gloss); for (const s of [-1, 1]) K.rod([s * 0.3, H - 0.1, 0], [s * 0.3, cy + 0.3, 0], 0.025, 0.025, 4);
  K.push(0, cy, 0, 0, 0, 0, 0.8);
  const half = (sg) => Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [Math.cos(a) * 0.5, sg * (Math.sin(a) * 0.5 + 0.04)]; });
  K.mat(0x2c303c, 'plain', FX.gloss); K.extrude(Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * TAU) * 0.56, Math.sin((i / 24) * TAU) * 0.56]), -0.06, 0.06, { b: 0.02 });
  K.col(0xe0402f); K.extrude(half(1), -0.1, 0.1, { b: 0.02 });
  K.col(0xfbf6ee); K.extrude(half(-1), -0.1, 0.1, { b: 0.02 });
  K.col(0x2c303c); K.push(0, 0, 0, 0, HP); K.cyl(0, -0.13, 0, 0.18, 0.18, 0.26, 14, { bottom: true }); K.col(0xffffff); K.cyl(0, -0.16, 0, 0.11, 0.11, 0.32, 12, { bottom: true }); K.pop();
  K.mat(0xe0aa48, 'plain', FX.gloss); K.torus(0, 0, 0, 0.6, 0.05, 28, 6);
  K.pop();
  // pennants under the lintel
  for (const q of [-1, 1]) for (const s of [-1, 1]) {
    const pts = sag([s * (w - 0.3), H - 0.2, q * 0.62], [s * 0.8, H - 0.2, q * 0.62], 0.35, 6);
    K.mat(0xdcc08a, 'rope'); K.tube(pts, 0.015, 4);
    for (let i = 1; i < 6; i++) {
      const [x, y, z] = pts[i]; K.mat([0xe85a44, 0xf6c445, 0x4a90d8, 0x5ab070][i % 4], 'cloth');
      K.face([[x - 0.13, y, z], [x + 0.13, y, z], [x, y - 0.32, z]], [0, 0, 1]); K.face([[x - 0.13, y, z], [x + 0.13, y, z], [x, y - 0.32, z]], [0, 0, -1]);
    }
  }
}
