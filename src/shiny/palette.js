import { Color } from 'three';
import { hexLch, lchHex, colorDist } from './color.js';

// Resolves the shiny look of a creature. Authored palettes win; a creature without one gets a
// generated palette that moves its main color to a clearly different, harmonious hue.

const TAU = Math.PI * 2, rad = (d) => (d * Math.PI) / 180;
const turn = (a, b) => { const d = (((b - a) % TAU) + TAU) % TAU; return d > Math.PI ? d - TAU : d; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Curated targets: [hue in degrees, lightness, chroma].
const TARGETS = [
  [18, 0.62, 0.16], // crimson
  [60, 0.75, 0.14], // tangerine
  [88, 0.83, 0.14], // gold
  [155, 0.72, 0.13], // emerald
  [200, 0.74, 0.1], // teal
  [250, 0.7, 0.13], // azure
  [305, 0.64, 0.15], // violet
  [350, 0.74, 0.14], // rose
];
const GOLD = TARGETS[2], AZURE = TARGETS[5];
// Parts that should keep their color in a generated palette.
const KEEP = /eye|pupil|sclera|mouth|maw|tongue|tooth|teeth|fang|claw|nail|horn|sting|tusk|ink|along|^mask$|^dark$|^black$/i;
const SOFT = /line|outline|ink|shade|ao$/i;

const hash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
const hex = (v) => (typeof v === 'number' ? v : new Color(v).getHex());
const entry = (e) => (e && typeof e === 'object' && !e.isColor ? e : { c: e ?? 0x808080 });
const mainOf = (e) => hex(entry(e).c ?? entry(e).c2 ?? 0x808080);

/** Builds a recoloring function that carries `main` onto a distinct target hue. */
function recolorer(main, seed) {
  const [L0, C0, H0] = hexLch(main), grey = C0 < 0.045;
  let T;
  // Cream and ivory bodies would barely change under gold.
  if (grey) T = L0 > 0.8 && C0 > 0.015 && Math.abs(turn(H0, rad(GOLD[0]))) < rad(50) ? AZURE : GOLD;
  else {
    const far = TARGETS.filter(([h]) => Math.abs(turn(H0, rad(h))) > rad(95));
    T = far[hash(seed) % far.length];
  }
  const H1 = rad(T[0]), L1 = clamp(L0 + (T[1] - L0) * (grey ? 0.85 : 0.6), 0.42, L0 > 0.9 ? 0.8 : 0.86), C1 = grey ? 0.13 : clamp(Math.max(C0 * 0.9, T[2] * 0.8), 0.09, T[2]);
  const shift = turn(H0, H1), lift = L1 - L0;
  const map = (c) => {
    const [L, C, H] = hexLch(c);
    const near = grey ? C < 0.07 : C >= 0.03 && Math.abs(turn(H0, H)) < rad(50);
    if (near) {
      // the main color family keeps its internal light and dark steps
      const k = clamp(1 - Math.abs(L - L0) * 1.2, 0.4, 1);
      return lchHex(L + lift * k, grey ? C1 * clamp(1.3 - Math.abs(L - L0) * 2, 0.4, 1) : clamp(C * (C1 / C0), 0.04, 0.18), H1 + (grey ? 0 : turn(H0, H) * 0.6));
    }
    if (L < 0.28) return c; // near-black details
    // Pale regions (bellies, wings) take a pastel wash of a neighboring hue.
    if (L > 0.84 && C < 0.08) return lchHex(Math.min(L, 0.86), 0.085, H1 + rad(40));
    if (C < 0.035) return c;
    // Muted browns stay earthy; vivid accents rotate with the body.
    if (C < 0.12 && H > rad(30) && H < rad(100) && L < 0.75) return lchHex(L * 0.95, C * 0.8, H - rad(35));
    return lchHex(L, Math.min(C, 0.16), H + (grey ? rad(150) : shift));
  };
  return { map, hue: H1 };
}

const mapEntry = (e, f) => {
  const o = entry(e), out = { ...o, c: f(mainOf(o)) };
  if (o.c2 !== undefined) out.c2 = f(hex(o.c2));
  return out;
};

/** Generates a shiny palette for `{ key: color | { c, c2 } }`. `mainKey` names the dominant color. */
export function generatePalette(pal, seed, mainKey = Object.keys(pal)[0]) {
  const main = mainOf(pal[mainKey]), R = recolorer(main, seed), out = {};
  for (const [k, e] of Object.entries(pal)) {
    if (e === undefined || e === null || Array.isArray(e)) continue;
    const c = mainOf(e);
    if (k !== mainKey && KEEP.test(k) && colorDist(c, main) > 8) continue;
    out[k] = mapEntry(e, k !== mainKey && SOFT.test(k) ? (v) => follow(v, main, R.map(main)) : R.map);
  }
  return out;
}

/** The same for a flat `{ key: hex }` table, as the family builders use. */
export function generateFlat(pal, seed, mainKey) {
  const out = {};
  for (const [k, e] of Object.entries(generatePalette(pal, seed, mainKey))) out[k] = e.c;
  return out;
}
/** Authored flat shiny table, or a generated one when it is missing. */
export const flatShiny = (pal, shiny, seed, mainKey) => (shiny && Object.keys(shiny).length ? shiny : generateFlat(pal, seed, mainKey));

/** Moves a supporting tint (line, occlusion, shade) along with the change from `from` to `to`. */
export function follow(c, from, to) {
  const [L, C, H] = hexLch(c), [, C0, H0] = hexLch(from), [, C1, H1] = hexLch(to);
  if (C1 < 0.03) return lchHex(L, C * 0.35, H);
  if (C0 >= 0.03 && C >= 0.015) return lchHex(L, C, H + turn(H0, H1));
  return lchHex(L, Math.max(C, 0.03), H1);
}

const cache = new WeakMap();
/**
 * The shiny look of a kit definition: { pal, eyes, line, outline, ao, glow, shade, generated }.
 * `def.shinyLook` may set line, outline, ao, glow and shade; unset tints follow the new base color.
 */
export function shinyOf(def) {
  let r = cache.get(def); if (r) return r;
  const normal = { base: def.base, ...(def.colors || {}) }, from = mainOf(def.base);
  const authored = def.shiny && typeof def.shiny === 'object' ? def.shiny : {};
  const keys = Object.keys(authored).filter((k) => k in normal && authored[k] !== undefined && authored[k] !== null);
  const generated = !def.ownShiny && !keys.some((k) => colorDist(mainOf(normal[k]), mainOf(authored[k])) > 2);
  const pal = generated ? generatePalette(normal, def.id, 'base') : { ...authored };
  const to = pal.base !== undefined ? mainOf(pal.base) : from, moved = colorDist(from, to) > 8;
  // Unlisted slots that copy the base color (often masks for custom shading) travel with it.
  if (moved) for (const [k, e] of Object.entries(def.colors || {})) if (pal[k] === undefined && colorDist(mainOf(e), from) < 6) pal[k] = pal.base;
  const tint = (c) => (c === undefined || c === false || !moved ? c : follow(hex(c), from, to));
  const look = def.shinyLook || {};
  r = {
    pal, generated, eyes: def.shinyEyes || null,
    line: look.line ?? tint(def.line ?? 0x3a1c18), outline: look.outline ?? tint(def.outline),
    ao: look.ao ?? tint(def.ao ?? 0xc8a0b0), glow: look.glow ?? def.glow,
    shade: look.shade ?? (def.shade?.shade !== undefined ? tint(def.shade.shade) : undefined),
  };
  cache.set(def, r);
  return r;
}
/** Forgets a resolved look, for tools that edit a definition in place. */
export const resetShiny = (def) => cache.delete(def);

/** Eyes for a generated palette: colored irises turn with the body. */
export function generatedEyes(E, def) {
  if (!E || E.color === undefined) return null;
  const [, C] = hexLch(hex(E.color)); if (C < 0.06) return null;
  const R = recolorer(mainOf(def.base), def.id), out = {};
  for (const k of ['color', 'color2', 'color3']) if (E[k] !== undefined) { const [L, c, H] = hexLch(hex(E[k])); out[k] = lchHex(L, c, H + turn(R.hue, H) * 0.2 + rad(140)); }
  return out;
}
