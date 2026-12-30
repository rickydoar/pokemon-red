import * as THREE from 'three';
import { rng, clamp, lerp, smooth } from '../../../../../core.js';
import { tube, V, lin } from '../../../../../hd/nature/geo.js';
import { LeafGeo2, WoodGeo, STYLE, TAU, dirA, grid, fin, lathe, mixc } from '../../../../../hd/nature/geo2.js';
import { TILE2 as T } from '../../../../../hd/nature/atlas2.js';
import { fillCanopy, hangStrip } from '../../../../../hd/nature/trees2.js';

// The Elder tree of the hidden grove and the root arch over its path.

const HP = Math.PI / 2;
// palettes of the shared nature materials
const P = { elder: 6, warm: 18, lush: 20, deep: 15, moss: 19 };
const out = (W, L) => ({ wood: W.build(), leaf: L.build() });
const lobe = (c, rx, ry, pal, o = {}) => ({ c, r: V(rx, ry, rx), pal, ...o });
const leaves = (lod) => ({ lod, tiles: [T.broad, T.broad, T.broadDense], dense: lod === 2 ? T.far : T.broadDense, sprig: T.tuft });
const hang = (L, top, a, len, w, tile, o) => hangStrip(L, top, dirA(a + HP), len, w, dirA(a).setY(0.5).normalize(), tile, o);
const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

function trunk(W, { H, r, col, lod, flutes = 7, ph = 0, moss = 0 }) {
  const segs = [18, 8, 4][lod], sides = [32, 14, 7][lod], rows = [], cs = [];
  const rad = (t) => r * (1.2 - 0.22 * smooth(0.05, 0.25, t) + 0.14 * Math.sin(Math.PI * clamp((t - 0.15) * 1.5, 0, 1)) - 0.3 * smooth(0.5, 0.9, t) - 0.6 * smooth(0.9, 1, t));
  const c0 = mixc(col, lin(0x7a6450), 0.5), c1 = mixc(col, lin(0xb4a490), 0.35);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, y = lerp(-1.2, H + 0.6, t), c = V(0, y, 0), row = [];
    cs.push(c);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU, f = Math.sin(a * flutes + ph + t * 1.5) * 0.6 + Math.sin(a * 3 + ph) * 0.4;
      const fold = Math.sin(t * 26 + Math.sin(a * 2 + ph) * 2) * smooth(0.2, 0.4, t) * smooth(0.95, 0.7, t);
      const m = 1 + (0.07 + 0.14 * smooth(0.35, 0.05, t)) * f + 0.025 * fold + 0.05 * Math.sin(a + t * 4 + ph);
      const d = dirA(a), p = c.clone().addScaledVector(d, Math.max(0.05, rad(t)) * m);
      row.push({ p, c: mixc(c0, c1, smooth(0.1, 0.7, t) * (0.8 + 0.2 * f)), w: [0, clamp(0.72 + 0.28 * smooth(0.1, 0.3, t) + f * 0.16 + fold * 0.06, 0.45, 1.05) * lerp(1, 0.8, smooth(0.8, 1, t)), moss * smooth(0.5, 0.1, t) * (0.6 + 0.4 * Math.sin(a)), 0.5], uv: [(j / sides) * 6, y / 2.5] });
    }
    rows.push(row);
  }
  grid(W, rows, (i) => cs[i]);
  return rad;
}

// ---------- the Elder: a colossal baobab wrapped in strangler roots ----------
export function makeElder(idx, lod) {
  const seed = 777, R = rng(seed), W = new WoodGeo(), L = new LeafGeo2(), col = lin(0x8e7662), col2 = lin(0x7a6452);
  const H = 9.5, r = 3.3;
  const sway = (p) => 0.15 * smooth(8, 20, p.y) + 0.01 * Math.hypot(p.x, p.z) * smooth(7, 12, p.y);
  const attr = (t, p, n) => [sway(p), lerp(0.75, 1, smooth(-0.5, 2, p.y)) * lerp(1, 0.75, smooth(10, 15, p.y)), 0.3 + 0.55 * smooth(5, 0, p.y) * smooth(-0.5, 0.8, n.x * 0.6 + n.z * 0.8), 0.8];
  const rad = trunk(W, { H, r, col, lod, flutes: 9, ph: 1, moss: 0.9 });
  const rAt = (y) => rad(clamp((y + 1.2) / (H + 1.8), 0, 1));
  const lobes = [], hangs = [], a0 = 0.4, nb = 8;
  for (let i = 0; i < nb; i++) {
    const a = a0 + (i / nb) * TAU + (R() - 0.5) * 0.3, Q = (d, y, da = 0) => dirA(a + da).multiplyScalar(d).setY(y);
    const e = 6.5 + R() * 2.5, wig = (R() - 0.5) * 0.4;
    fin(W, [Q(2.8, 5.5), Q(3.9, 3.0), Q(4.9, 1.2, wig * 0.3), Q(e, 0.5, wig), Q(e + 1.8, -0.5, wig * 1.2)], (t) => lerp(0.85, 0.35, t), { seg: [12, 6, 3][lod], sides: [8, 6, 4][lod], col: col2, attr, seed: R(), uvScale: 0.7, circ: 2, floor: -2, flare: 1.1 });
    // strands winding up the trunk and leaving as limbs
    const sp = 10 + R() * 3, y = 11.5 + R() * 3 + (i % 2) * 2.2, tw = 0.9;
    const pts = [];
    for (let k = 0; k <= 5; k++) { const yy = 1.5 + k * 1.5; pts.push(Q(rAt(yy) * 0.97, yy, (tw * k) / 5 + Math.sin(k * 1.7 + i) * 0.06)); }
    const b = a + tw, B = (d, yy, da = 0) => Q(d, yy, tw + da);
    const m1 = B(4.6, H + 0.6, 0.1), m2 = B(sp * 0.72, y - 1.2, -0.05), end = B(sp, y);
    tube(W, [...pts, m1, m2, end], (t) => (t < 0.45 ? lerp(0.45, 0.95, t / 0.45) : lerp(0.95, 0.28, (t - 0.45) / 0.55)), { seg: [22, 10, 5][lod], sides: [9, 6, 4][lod], col: col2, attr, seed: R(), uvScale: 0.7 });
    lobes.push(lobe(end.clone().add(V(0, 1, 0)), 4.4, 2.6, P.elder, { mix: P.lush }));
    lobes.push(lobe(m2.clone().add(V(0, 2, 0)), 3.6, 2.3, i % 2 ? P.deep : P.elder, { mix: P.elder }));
    const s = i % 2 ? 1 : -1, e2 = B(sp * 1.05, y - 2 + R() * 2, s * 0.42);
    if (lod < 2) tube(W, [m2, m2.clone().lerp(e2, 0.5).add(V(0, -0.6, 0)), e2], (t) => lerp(0.55, 0.15, t), { seg: lod ? 2 : 6, sides: lod ? 4 : 6, col: col2, attr });
    lobes.push(lobe(e2.clone().add(V(0, 0.8, 0)), 3.3, 2.1, i % 2 ? P.lush : P.elder, { mix: i % 2 ? 0 : 14 }));
    hangs.push([m1.clone().lerp(m2, 0.7), b], [m2.clone().lerp(end, 0.6), b + 0.2], [e2.clone().add(V(0, -0.8, 0)), b + s * 0.4]);
    if (i % 3 === 1 && lod < 2 && Math.cos(b - HP) < 0.6) {
      const f = m1.clone().lerp(m2, 0.8);
      tube(W, [f, f.clone().lerp(V(f.x, 0, f.z), 0.5).add(V(0.3, 0, 0.2)), V(f.x + 0.2, -1, f.z)], (t) => 0.18 + 0.25 * smooth(0.8, 1, t) + 0.15 * smooth(0.15, 0, t), { seg: lod ? 3 : 8, sides: lod ? 4 : 6, col: col2, attr });
    }
    // glowing seed pods
    if (lod < 2) for (let k = 0; k < 2; k++) {
      const f = m2.clone().lerp(k ? e2 : end, 0.4), drop = 2 + R() * 2.5, gc = lin(k ? 0xffc860 : 0xffe0a0);
      tube(W, [f, f.clone().add(V(0, -drop, 0))], () => 0.04, { seg: 1, sides: 3, col, attr });
      lathe(W, [[0, -0.5, gc, 1, 1.6], [0.25, -0.25, gc, 1, 1.8], [0.28, 0.05, gc, 1, 1.8], [0.12, 0.3, gc, 1, 1.4], [0, 0.4, gc, 1, 1]], 8, at(f.x, f.y - drop - 0.35, f.z));
    }
  }
  // a braided sacred rope around the trunk with hanging paper charms, and tiers of glowing fungi
  {
    const straw = lin(0xd8b870), paper = lin(0xfff6e0), y0 = 5.2, rr = rAt(y0) + 0.6, pts = [];
    const n = lod ? 16 : 32;
    for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; pts.push(dirA(a).multiplyScalar(rr).setY(y0 - 0.5 * Math.abs(Math.sin(a * 4)))); }
    tube(W, pts, (t) => 0.22 + 0.12 * Math.pow(Math.max(0, Math.sin(t * TAU)), 4), { seg: lod ? 24 : 64, sides: lod ? 5 : 8, col: straw, attr: () => [0, 1, 0, 0.6], shape: lod ? null : (t, a) => 1 + 0.15 * Math.sin(a * 3 + t * 300) });
    if (lod < 2) for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + 0.2, p = dirA(a).multiplyScalar(rr + 0.2).setY(y0 - 0.5 * Math.abs(Math.sin(a * 4)) - 0.1), sd = dirA(a + HP), nn = dirA(a);
      if (i % 2) { lathe(W, [[0, -1.3, straw, 0.9], [0.22, -1.25, straw, 1], [0.1, -0.4, straw, 1], [0.05, 0, straw, 1]], 6, at(p.x, p.y, p.z), { style: STYLE.gills }); continue; }
      W.style = STYLE.smooth; W.glow = 0.35;
      for (let k = 0; k < 4; k++) {
        const c = p.clone().add(V(0, -0.25 - k * 0.3, 0)).addScaledVector(sd, (k % 2 ? 0.1 : -0.1)), q = [c.clone().addScaledVector(sd, -0.16).add(V(0, 0.16, 0)), c.clone().addScaledVector(sd, 0.16).add(V(0, 0.16, 0)), c.clone().addScaledVector(sd, 0.16).add(V(0, -0.16, 0)), c.clone().addScaledVector(sd, -0.16).add(V(0, -0.16, 0))];
        for (const f of [1, -1]) { const id = q.map((v) => W.v(v, nn.clone().multiplyScalar(f), 0, 0, paper, [0, 1, 0, 0.5])); if (f > 0) W.i.push(id[0], id[1], id[2], id[0], id[2], id[3]); else W.i.push(id[0], id[2], id[1], id[0], id[3], id[2]); }
      }
      W.style = STYLE.bark; W.glow = 0;
    }
    if (lod < 2) for (let k = 0; k < 9; k++) {
      // bracket fungi in little tiers
      const a = HP + (k % 2 ? 1 : -1) * (0.55 + Math.floor(k / 2) * 0.45), y = 1.2 + (k % 3) * 0.9 + R() * 0.4;
      for (let j = 0; j < 3; j++) {
        const aa = a + (j - 1) * 0.09, yy = y + j * 0.28, p = dirA(aa).multiplyScalar(rAt(yy) + 0.15).setY(yy), sc = 0.42 - j * 0.09, c = lin(0xf0b060);
        lathe(W, [[0, -0.06, c, 1, 0.9], [sc, 0, c, 1, 1.0], [sc * 0.7, 0.1, lin(0xc87838), 1, 0.4], [0, 0.14, lin(0xa86030), 1, 0.3]], 8, at(p.x, p.y, p.z));
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = a0 + i * 1.6, end = dirA(a).multiplyScalar(5).setY(17.5 + R());
    tube(W, [V(0, H - 1, 0), dirA(a).multiplyScalar(2).setY(13), end], (t) => lerp(1.1, 0.3, t), { seg: [6, 3, 2][lod], sides: [8, 5, 3][lod], col, attr });
    lobes.push(lobe(end.clone().add(V(0, 0.6, 0)), 4.6, 2.8, P.elder, { mix: P.warm }));
  }
  lobes.push(lobe(V(0, 20, 0), 4.5, 2.6, P.elder));
  fillCanopy(L, lobes, rng(seed + 9 + lod), { ...leaves(lod), sway, size: 2.9, density: 1.05, global: 0.4, minY: -0.9, aoMin: 0.55 });
  if (lod < 2) for (const [p, a] of hangs) {
    const l = 3 + R() * 3.5, vine = R() < 0.6; L.pal = vine ? P.lush : P.moss;
    for (let k = 0; k < (lod ? 1 : 2); k++) hang(L, p.clone().add(V(0, -0.3, 0)), a + k * 1.3, l * (k ? 0.8 : 1), 1.2 + R() * 0.5, vine ? T.vine : T.moss, { segs: lod ? 1 : 3, sw0: sway(p), sw1: 0.45, ph: R(), ao: 0.95 });
  }
  return out(W, L);
}

// ---------- root arch over the hidden path ----------
export function makeArch(idx, lod) {
  const R = rng(4242), W = new WoodGeo(), L = new LeafGeo2(), col = lin(0x7e6654);
  const attr = (t, p, n) => [0, lerp(0.7, 1, smooth(0, 1.5, p.y)), 0.5 + 0.5 * Math.max(0, n.y), 0.6];
  for (let k = 0; k < 3; k++) {
    const o = (k - 1) * 0.55, w = 2.9 + k * 0.15, h = 3.7 + (k % 2) * 0.5;
    const pts = [];
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; pts.push(V(-Math.cos(a) * w, Math.sin(a) * h - 0.5 + (i === 0 || i === 8 ? -0.5 : 0), o + Math.sin(i * 1.3 + k * 2) * 0.35)); }
    tube(W, pts, (t) => 0.3 + 0.25 * Math.pow(Math.abs(t - 0.5) * 2, 2) - k * 0.04, { seg: lod ? 10 : 20, sides: lod ? 5 : 8, col, attr, seed: k, twist: 1 });
  }
  const lobes = [];
  for (let i = 0; i < 7; i++) { const a = 0.25 + (i / 6) * (Math.PI - 0.5); lobes.push(lobe(V(-Math.cos(a) * 3.1, Math.sin(a) * 3.6 + 0.1, (R() - 0.5) * 0.8), 1.1, 0.8, i % 2 ? P.deep : P.lush)); }
  fillCanopy(L, lobes, R, { ...leaves(lod), sway: () => 0.04, size: 1.0, density: 1.1, aoMin: 0.5 });
  L.pal = P.lush;
  for (let i = 0; i < 9; i++) {
    const x = -2.4 + i * 0.6 + (R() - 0.5) * 0.3, y = Math.sqrt(Math.max(0, 1 - (x / 3.1) ** 2)) * 3.4 - 0.3;
    hang(L, V(x, y, (R() - 0.5) * 1.2), 1.57 + (R() - 0.5), 1.3 + R() * 1.2 + Math.abs(x) * 0.4, 0.6, i % 3 ? T.vine : T.moss, { sw0: 0.02, sw1: 0.15, ph: R() });
  }
  return out(W, L);
}

