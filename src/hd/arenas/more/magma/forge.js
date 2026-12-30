import { fbm, lerp, smooth } from '../../../../core.js';
import { K8, TAU, seg, surf, metal, glow, prism, horn, facets } from './kit.js';
import { makeDome } from './fx.js';

// Pieces of the Cinnabar caldera.

export const VC = { basalt: 0x5c5260, dark: 0x403846, light: 0x7c6c78, obsidian: 0x2a2030, iron: 0x3a3640, bronze: 0xc07a3a, gold: 0xf0b048, ember: 0xff7a28 };

export const volcanoDome = (glowDir) => makeDome({
  low: [0.75, 0.2, 0.07], mid: [0.26, 0.07, 0.12], high: [0.05, 0.03, 0.1],
  cloud: [0.09, 0.05, 0.09], cloudLit: [0.75, 0.24, 0.08], glowDir, glowCol: [0.6, 0.2, 0.04], cover: 0.55, stars: 0.25,
});

/** Claw-footed iron brazier. Returns the flame anchor in world space. */
export function brazier(K, x, y, z, s = 1, h = 1.2, { tall = 1.15 } = {}) {
  K.push(x, y, z, 0.3, 0, 0, s);
  surf(K, VC.dark, K8.cut); prism(K, 0, 0, 0, 0.62, 0.22, { b: 0.06 });
  surf(K, VC.iron, K8.metal); prism(K, 0, 0.2, 0, 0.3, h - 0.1, { top: 0.75, b: 0.03, cap: false });
  metal(K, VC.bronze); prism(K, 0, h * 0.55, 0, 0.33, 0.12, { b: 0.03 });
  const n = seg(12, 8);
  metal(K, VC.iron); K.lathe(0, h, 0, [[0.2, -0.05, 0.7], [0.5, 0.08], [0.72, 0.3], [0.78, 0.5], [0.68, 0.52], [0.58, 0.36, 0.6]], n);
  metal(K, VC.bronze); K.lathe(0, h, 0, [[0.76, 0.42], [0.83, 0.46], [0.83, 0.55], [0.74, 0.56]], n);
  glow(K, 0xff6a20, 0.8); K.lathe(0, h, 0, [[0.6, 0.17], [0.69, 0.27]], n);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU, c = Math.cos(a), d = Math.sin(a);
    metal(K, VC.iron); horn(K, [[c * 0.3, h - 0.2, d * 0.3], [c * 0.78, h + 0.2, d * 0.78], [c * 0.95, h + 0.62, d * 0.95], [c * 0.86, h + 1.0, d * 0.86]], 0.13, { n: 6, sides: 5, r1: 0.015 });
  }
  surf(K, VC.ember, K8.lava); K.lathe(0, h, 0, [[0.66, 0.4], [0.4, 0.55], [0, 0.6]], n);
  const w = K.world(0, h + 0.5, 0);
  K.pop();
  return { x: w.x, y: w.y, z: w.z, s, tall };
}

/** Ridged volcanic cone. Returns its crater height and a surface sampler (t: 0 rim .. 1 foot). */
export function cone(K, x, y, z, R, H, { seed = 1, col = 0x4a3c4c } = {}) {
  const rim = R * 0.13;
  const shape = (a, t) => {
    const ca = Math.cos(a), sa = Math.sin(a);
    const ridge = fbm(ca * 3 + seed + t * 0.8, sa * 3 + t * 0.8, 3) - 0.5;
    const r = lerp(rim, R, t ** 1.7) * (1 + ridge * 0.35 * smooth(0, 0.3, t));
    const jag = (fbm(ca * 4 + seed * 3, sa * 4, 2) - 0.5) * H * 0.12 * (1 - t);
    return [r, H * (1 - t) ** 1.25 + jag];
  };
  const P = (a, t, lift = 0) => { const [r, h] = shape(a, t); return [x + Math.cos(a) * (r + lift), y + h + lift * 0.5, z + Math.sin(a) * (r + lift)]; };
  const nu = seg(72, 40), nv = seg(14, 8), G = [];
  for (let j = 0; j <= nv; j++) { const t = 1 - j / nv; G.push(Array.from({ length: nu + 1 }, (_, i) => [...P((i / nu) * TAU, t), lerp(0.75, 1.1, 1 - t)])); }
  surf(K, col, K8.rock, 1); facets(K, G, (p) => [x, p[1] - 5, z], 0.8);
  surf(K, VC.ember, K8.lava); K.lathe(x, y + H - 3, z, [[rim * 1.05, 0], [0, 0]], 16);
  return { top: y + H, surf: P };
}
