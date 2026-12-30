// Perceptual color helpers (Oklab) shared by the generated shiny palettes and the dev check.

const toLin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
export const LIN = Float32Array.from({ length: 256 }, (_, i) => toLin(i / 255));

/** Linear RGB -> Oklab [L, a, b]. */
export function labOf(r, g, b, out = [0, 0, 0]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  out[0] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  out[1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  out[2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return out;
}
/** Oklab -> linear RGB, unclamped. */
export function linOf(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
export const hexLab = (h) => labOf(LIN[(h >> 16) & 255], LIN[(h >> 8) & 255], LIN[h & 255]);
export function labHex(L, a, b) {
  const [r, g, bl] = linOf(L, a, b).map((v) => Math.round(Math.min(1, Math.max(0, toSrgb(Math.min(1, Math.max(0, v))))) * 255));
  return (r << 16) | (g << 8) | bl;
}
/** Hex -> [L, chroma, hue in radians]. */
export function hexLch(h) { const [L, a, b] = hexLab(h); return [L, Math.hypot(a, b), Math.atan2(b, a)]; }
/** [L, chroma, hue] -> hex, easing chroma down until the color fits in sRGB. */
export function lchHex(L, C, H) {
  L = Math.min(0.99, Math.max(0.05, L));
  const ca = Math.cos(H), sa = Math.sin(H);
  for (let i = 0; i < 40; i++) {
    if (linOf(L, C * ca, C * sa).every((v) => v > -0.002 && v < 1.002)) break;
    C *= 0.94;
  }
  return labHex(L, C * ca, C * sa);
}
/** Distance between two hex colors in Oklab, scaled by 100. About 10 is clearly visible. */
export function colorDist(x, y) { const p = hexLab(x), q = hexLab(y); return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
