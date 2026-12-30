import { rng } from '../../../../../core.js';
import { ST, cellOf, rectPlan, chamferPlan, roundPlan, ngonPlan, notchPlan, grow, scalePlan } from './facade.js';
import { C, HI, LO, HP, TAU, seg, mix, mul } from './util.js';

// Tower archetypes of Saffron: stepped deco spires, glass slabs, rounded moderne corners,
// Tokyo pencil blocks and domed banks. Each is built in a frame whose front faces +Z.

const STONES = [0xf4e8d0, 0xeed6aa, 0xe6c088, 0xf8f0e0, 0xdcb48a, 0xe8cbb4, 0xd8a868, 0xe4dccb, 0xc8a088, 0xf0dcb8, 0xd6c4a4];
const GLASS = [0xc8a878, 0x78a8b0, 0x8098c0, 0xb89880, 0x90b0a0, 0xd0b890];
const ROOF = 0x9a9088;

/** Frame on one side of a rectangle: 0 front, 1 right, 2 back, 3 left. */
export function side(K, i, hw, hd, fn) {
  K.push(0, 0, 0, i * HP); K.push(0, 0, i % 2 ? hw : hd); fn(i % 2 ? hd : hw); K.pop(); K.pop();
}

/**
 * t: { x, z, hw, hd, h, ry, kind, seed, open: [front, right, back, left], lod: 0 near | 1 mid | 2 far }
 */
export function tower(X, K, t) {
  const R = rng(t.seed * 7919 + 13), r = (a, b) => a + (b - a) * R(), pick = (l) => l[Math.floor(R() * l.length)];
  const { hw, hd, h } = t, far = t.lod === 2, mid = t.lod === 1;
  const stone = t.stone ?? pick(STONES), trim = mix(stone, 0xfff6e4, 0.45), dark = mix(stone, 0x6a5040, 0.45);
  const acc = t.acc ?? pick([0, 0, 1, 2, 3, 5, 5, 4]);
  const metal = [C.gilt, C.copper, 0x9a6a40, 0xc87048, 0x6a80a8, C.gilt][acc];
  const crown = acc === 1 || acc === 4 ? metal : pick([C.gilt, C.brass, C.copper, 0x8a9aa8, 0xb87a48]);
  K.seed = r(0.05, 0.95);
  const kind = t.kind || pick(KINDS);
  const open = t.open || [1, 1, 1, 1];
  const G = far ? 0 : 4.8; // ground floor
  const B = { K, R, r, pick, hw, hd, h, stone, trim, dark, acc, metal, crown, far, mid, G, open, X, t };

  K.push(t.x, 0, t.z, t.ry || 0);
  if (!far) podium(B);
  (BUILD[kind] || BUILD.deco)(B);
  K.pop();
}
export const KINDS = ['deco', 'deco', 'glass', 'glass', 'moderne', 'tokyo', 'bank', 'stack', 'slab'];

// ---------------- shared pieces ----------------
function mass(B, P, y0, y1, style, col = B.stone, o = {}) {
  const { K } = B;
  K.s(style, col, B.acc);
  K.walls(P, y0, y1, { k0: o.k0 ?? (y0 < 8 ? 0.82 : 0.92), k1: o.k1 ?? 1.06, top: o.top, bay: o.bay });
  if (o.cap !== false) { K.s(ST.roof, ROOF); K.lid(o.top || P, y1); }
}
function cornice(B, P, y, out = 0.45, h = 0.7, col = B.trim, style = ST.flat) {
  B.K.s(style, col, B.acc); B.K.ledge(P, y - h * 0.4, h, out);
}
function parapet(B, P, y, h = 0.9) {
  const { K } = B;
  K.s(ST.flat, B.trim); K.ledge(P, y - 0.2, h + 0.2, 0.18, { inner: grow(P, -0.35) });
  if (!B.far) { K.s(ST.flat, B.dark); K.walls(grow(P, -0.35), y, y + h, { k0: 0.6, k1: 0.8, inward: true }); }
}

/** Street level: shopfronts on open sides, plain stone elsewhere. */
function podium(B) {
  const { K, hw, hd, G, open, t } = B, P = rectPlan(hw, hd);
  const ground = t.ground ?? ST.shop;
  K.s(ground, mix(B.stone, 0xc8b090, 0.35), B.acc);
  // rectPlan edges: 0 front, 1 right, 2 back, 3 left
  K.walls(P, -0.2, G, { k0: 0.85, k1: 1, style: (i) => (open[i] ? ground : ST.alley) });
  K.s(ST.flat, B.trim); K.ledge(P, G - 0.1, 0.6, 0.4, { full: true });
  K.s(ST.metal, B.metal); K.walls(grow(P, 0.43), G + 0.05, G + 0.25);
  if (B.mid && LO) return;
  for (let i = 0; i < 4; i++) {
    if (!open[i]) continue;
    side(K, i, hw, hd, (w) => {
      const n = Math.max(1, Math.round((w * 2) / cellOf(ground)[0])), bw = (w * 2) / n;
      K.fine(() => {
        // piers between the bays
        K.s(ST.stone, B.dark);
        for (let k = 0; k <= n; k++) K.blk(-w + k * bw, -0.1, 0.12, 0.6, G, 0.36, { skip: 'zY' });
        K.s(ST.metal, C.brass);
        for (let k = 0; k <= n; k++) K.blk(-w + k * bw, G - 0.7, 0.16, 0.72, 0.3, 0.44, { skip: 'z', under: true });
      });
      const p = K.world(0, 0, 0), e = K.M.elements;
      B.X.anchors.fronts.push({ x: p.x, z: p.z, ry: Math.atan2(e[8], e[10]), w, n, bw, ground, seed: K.seed, i, lod: t.lod, tower: t });
    });
  }
}

/** Vertical piers along the four main faces of a rectangle. */
function piers(B, hw, hd, y0, y1, style, o = {}) {
  if (B.far || (B.mid && LO)) return;
  const { K } = B, out = o.out ?? 0.3, w = o.w ?? 0.5, every = (o.every || 1) * (LO ? 2 : 1);
  K.fine(() => {
    K.s(o.st ?? ST.flat, o.col ?? B.trim);
    for (let i = 0; i < 4; i++) side(K, i, hw, hd, (a) => {
      const n = Math.max(1, Math.round((a * 2) / cellOf(style)[0]));
      for (let k = 0; k <= n; k += every) K.blk(-a + (k * a * 2) / n, y0, out / 2 - 0.05, w, y1 - y0 + (o.rise || 0), out + 0.1, { skip: 'z', k0: 0.85, k1: 1.08 });
    });
  });
}
function bands(B, P, y0, y1, every, out = 0.2) {
  if (B.far) return;
  const step = every * (LO ? 2 : 1);
  B.K.fine(() => { B.K.s(ST.flat, B.trim); for (let y = y0 + step; y < y1 - 1; y += step) B.K.ledge(P, y - 0.15, 0.3, out); });
}
const floorH = (style, y0, y1) => (y1 - y0) / Math.max(1, Math.round((y1 - y0) / cellOf(style)[1]));

function rooftop(B, hw, hd, y) {
  if (B.far) return;
  const { K, r } = B;
  K.fine(() => {
    K.s(ST.flat, 0xb8b0a4);
    for (let i = 0; i < 3; i++) K.blk(r(-hw, hw) * 0.6, y, r(-hd, hd) * 0.6, r(1, 2.2), r(0.8, 1.6), r(1, 2));
    if (r(0, 1) < 0.4) { // water tank
      const x = hw * 0.4, z = -hd * 0.4;
      K.s(ST.flat, 0x6a5a50); K.post(x, y, z, 0.9, 0.9, 1.4, 6);
      K.s(ST.flat, 0xc8b8a0); K.post(x, y + 1.4, z, 1.3, 1.3, 2.2, 8); K.s(ST.metal, B.crown); K.post(x, y + 3.6, z, 1.4, 0, 1, 8);
    }
  });
}
function mast(B, x, y, z, h) {
  const { K } = B;
  K.s(ST.metal, C.gilt); K.post(x, y, z, 0.35, 0.08, h, 5);
  K.s(ST.glow, 0xff5040); K.blk(x, y + h, z, 0.4, 0.4, 0.4, { under: true });
}
function garden(B, hw, hd, y) {
  if (B.far || LO) return;
  const { K, r } = B;
  K.fine(() => {
    for (let i = 0; i < 4; i++) {
      const x = (i % 2 ? 1 : -1) * (hw - 1.2), z = (i < 2 ? 1 : -1) * (hd - 1.2);
      K.s(ST.leaf, i % 2 ? 0x6aa040 : 0xe8a830); K.ball(x, y + 0.9, z, 1.1, 1.0 + r(0, 0.5), 1.1, 6, 4, { ao: 0.4, wob: 0.15 });
    }
  });
}
/** Remembers a spot on the front for a hanging banner. */
function bannerSpot(B, hw, hd, y, maxH = 12) {
  if (B.far || B.mid) return;
  for (let i = 0; i < 4; i++) {
    if (!B.open[i]) continue;
    side(B.K, i, hw, hd, (w) => {
      if (w < 3) return;
      const p = B.K.world(0, y, 0), e = B.K.M.elements;
      B.X.anchors.banners.push({ x: p.x, y, z: p.z, ry: Math.atan2(e[8], e[10]), w, h: Math.min(maxH, y - 6.5), tower: B.t });
    });
  }
}

// ---------------- archetypes ----------------
const BUILD = {
  /** Stepped ziggurat with a gilded crown. */
  deco(B) {
    const { K, hw, hd, h, G, r, pick } = B, m = Math.min(hw, hd);
    const st = pick([ST.deco, ST.deco, ST.arch]);
    const s = Math.min(1.6, m * 0.16);
    const y1 = G + (h - G) * r(0.42, 0.55), y2 = G + (h - G) * r(0.72, 0.8);
    const P0 = rectPlan(hw, hd);
    mass(B, P0, G, y1, st);
    piers(B, hw, hd, G + 0.5, y1, st, { every: st === ST.deco ? 1 : 2, rise: 1.2, w: 0.6 });
    cornice(B, P0, y1, 0.35, 0.6);
    bannerSpot(B, hw, hd, Math.min(y1 - 1, 20));
    const a = hw - s * 1.2, b = hd - s * 1.2;
    const P1 = B.far ? rectPlan(a, b) : notchPlan(a, b, s * 0.6);
    mass(B, P1, y1, y2, ST.deco);
    cornice(B, P1, y2, 0.3, 0.6);
    const c = a - s * 1.3, d = b - s * 1.3, P2 = chamferPlan(c, d, Math.min(c, d) * 0.3);
    mass(B, P2, y2, h, ST.deco, mix(B.stone, 0xffffff, 0.15));
    cornice(B, P2, h, 0.3, 0.6, C.gilt, ST.metal);
    // crown
    const k = Math.min(c, d), style = Math.floor(r(0, 3));
    if (style === 0) { // tiered sunburst
      let y = h + 0.3, q = 0.85;
      for (let i = 0; i < 3; i++) {
        const P = scalePlan(P2, q); K.s(i % 2 ? ST.glow : ST.metal, i % 2 ? 0xffc860 : B.crown, i % 2 ? 1 : 0);
        K.prism(P, y, y + 2.2 - i * 0.4, { top: scalePlan(P2, q - 0.12) }); y += 2.2 - i * 0.4; q -= 0.22;
      }
      K.s(ST.metal, C.gilt); K.post(0, y, 0, k * 0.25, 0, 7, 6);
    } else if (style === 1) { // pyramid
      K.s(ST.metal, B.crown); K.spire(scalePlan(P2, 0.95), h + 0.3, k * 1.5);
      if (!B.far) { K.s(ST.flat, B.trim); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { K.blk(sx * (c - 0.5), h, sz * (d - 0.5), 0.9, 2.5, 0.9); } K.s(ST.metal, C.gilt); for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.post(sx * (c - 0.5), h + 2.5, sz * (d - 0.5), 0.5, 0, 1.8, 4); }
      K.s(ST.metal, C.gilt); K.post(0, h + k * 1.3, 0, 0.3, 0, 5, 5);
    } else { // lantern and needle
      const P = ngonPlan(k * 0.6, 8, TAU / 16);
      K.s(ST.glow, 0xffc070, 1); K.prism(P, h, h + 3.5);
      K.s(ST.metal, B.crown); K.ledge(P, h + 3.4, 0.5, 0.3, { full: true }); K.spire(P, h + 3.9, 6);
      K.post(0, h + 9, 0, 0.25, 0, 4, 4);
    }
  },

  /** Glass tower on a stone base, with a slanted or framed top. */
  glass(B) {
    const { K, hw, hd, h, G, r, pick } = B;
    const y1 = G + (B.far ? 0 : r(6.5, 10.5)), P0 = rectPlan(hw, hd);
    if (!B.far) { mass(B, P0, G, y1, ST.ribbon); parapet(B, P0, y1); bannerSpot(B, hw, hd, y1 - 0.4); }
    const inset = B.far ? 0 : Math.min(1.4, Math.min(hw, hd) * 0.15), a = hw - inset, b = hd - inset;
    const st = pick([ST.curtain, ST.curtain, ST.fin, ST.lattice]), col = st === ST.fin ? B.stone : pick(GLASS);
    const P = pick([0, 1, 2]) === 0 ? rectPlan(a, b) : chamferPlan(a, b, Math.min(a, b) * 0.35);
    mass(B, P, y1, h, st, col);
    if (!B.far) { K.s(ST.metal, C.brass); for (let y = y1 + 14; y < h - 4; y += 14) K.ledge(P, y, 0.5, 0.15); }
    K.s(ST.metal, B.crown === C.copper ? C.gilt : B.crown); K.ledge(P, h - 0.3, 1.0, 0.25, { full: true });
    const top = Math.floor(r(0, 3));
    if (top === 0) { // open frame crown
      K.s(ST.glow, 0xffd890, 1); K.prism(scalePlan(P, 0.7), h, h + 3);
      K.s(ST.metal, C.gilt); K.ledge(P, h + 4.5, 0.6, 0, { inner: grow(P, -0.5) });
      K.walls(grow(P, -0.5), h + 4.5, h + 5.1, { inward: true });
      if (!B.far) for (const [x, z] of scalePlan(P, 0.96)) K.blk(x, h, z, 0.4, 4.6, 0.4);
    } else if (top === 1) { // faceted glass peak
      K.s(ST.glass, col); K.spire(scalePlan(P, 0.92), h + 0.6, Math.min(a, b) * 1.1, 0.25);
      mast(B, 0, h + Math.min(a, b) * 1.1, 0, 6);
    } else {
      mass(B, scalePlan(P, 0.75), h, h + 5, ST.fin, B.stone);
      K.s(ST.metal, C.gilt); K.ledge(scalePlan(P, 0.75), h + 5, 0.5, 0.2, { full: true });
      mast(B, a * 0.3, h + 5, 0, 8);
    }
  },

  /** Rounded streamline block with ribbon windows. */
  moderne(B) {
    const { K, hw, hd, h, G, r } = B, rad = Math.min(hw, hd) * 0.55, n = B.far ? 2 : seg(5, 3);
    const y1 = G + (h - G) * r(0.55, 0.7), P0 = roundPlan(hw, hd, rad, n);
    mass(B, P0, G, y1, ST.ribbon);
    if (!B.far) bands(B, P0, G, y1, floorH(ST.ribbon, G, y1) * 2, 0.25);
    cornice(B, P0, y1, 0.5, 0.6);
    const a = hw * 0.72, b = hd * 0.72, P1 = roundPlan(a, b, Math.min(a, b) * 0.7, n);
    mass(B, P1, y1, h, ST.ribbon, mix(B.stone, 0xfff4e0, 0.3));
    if (!B.far) bands(B, P1, y1, h, floorH(ST.ribbon, y1, h) * 2, 0.2);
    // central fin
    K.s(ST.flat, B.trim); K.blk(0, G, hd - 0.2, Math.min(3, hw * 0.5), y1 - G + 4, 1.2);
    K.s(ST.metal, C.gilt); K.blk(0, G + 1, hd + 0.45, 0.5, y1 - G + 4.5, 0.3);
    
    K.s(ST.flat, B.trim); K.ledge(P1, h - 0.2, 0.7, 0.5, { full: true });
    K.s(ST.metal, B.crown); K.prism(scalePlan(P1, 0.7), h + 0.5, h + 2.5, { top: scalePlan(P1, 0.55) });
    K.prism(scalePlan(P1, 0.4), h + 2.5, h + 4.2, { top: scalePlan(P1, 0.3) });
    K.s(ST.metal, C.gilt); K.post(0, h + 4, 0, 0.5, 0, 6, 6);
  },

  /** Narrow Tokyo commercial block with a rooftop billboard. */
  tokyo(B) {
    const { K, hw, hd, h, G, r, pick } = B, P = rectPlan(hw, hd);
    const st = pick([ST.tokyo, ST.classic, ST.ribbon]);
    mass(B, P, G, h, st);
    parapet(B, P, h);
    bannerSpot(B, hw, hd, Math.min(h - 1.5, 18));
    if (!B.far) {
      // stair core up one side
      K.s(ST.tile, B.dark); K.blk(hw - 1.3, G, -hd + 1.5, 2.9, h - G + 3, 3.3);
      K.s(ST.flat, B.trim); K.blk(hw - 1.3, h + 3, -hd + 1.5, 3.2, 0.4, 3.6);
      if (st === ST.tokyo && HI) K.fine(() => {
        const fh = floorH(st, G, h); K.s(ST.flat, B.trim);
        for (let y = G + fh; y < h - 1; y += fh) for (let i = 0; i < 4; i++) if (B.open[i]) side(K, i, hw, hd, (w) => K.blk(0, y, 0.35, w * 2 - 0.6, 0.25, 0.8, { skip: 'z', under: true }));
      });
    }
    if (r(0, 1) < 0.6) {
      const w = Math.min(hw * 1.6, 12), z = hd - 1.2;
      K.s(ST.flat, 0x5a5460); for (const s of [-1, 1]) K.blk(s * w * 0.35, h, z - 0.4, 0.3, 2.5, 0.3);
      K.blk(0, h + 2, z - 0.2, w + 0.4, 4.4, 0.4, { under: true });
      if (B.far || B.mid) { K.s(ST.glow, pick([0xd89a50, 0x60a0b0, 0xd07060]), 1); K.panel(-w / 2, h + 2.2, w / 2, h + 6.2, z + 0.02); }
      else { const p = K.world(0, h + 4.2, z + 0.03), e = K.M.elements; B.X.anchors.roofs.push({ x: p.x, y: p.y, z: p.z, ry: Math.atan2(e[8], e[10]), w, h: 4 }); }
    } else { rooftop(B, hw, hd, h); mast(B, -hw * 0.5, h, -hd * 0.4, 7); }
    rooftop(B, hw * 0.7, hd * 0.5, h);
  },

  /** Classical block crowned by a dome. */
  bank(B) {
    const { K, hw, hd, h, G } = B, P0 = rectPlan(hw, hd), m = Math.min(hw, hd);
    const y1 = G + (h - G) * 0.62;
    mass(B, P0, G, y1, ST.arch);
    piers(B, hw, hd, G + 0.5, y1, ST.arch, { every: 2, w: 0.7, out: 0.35 });
    cornice(B, P0, y1, 0.7, 1.0);
    bannerSpot(B, hw, hd, Math.min(y1 - 1.2, 18));
    const a = hw * 0.78, b = hd * 0.78, P1 = rectPlan(a, b);
    mass(B, P1, y1, h, ST.classic);
    cornice(B, P1, h, 0.5, 0.8);
    const rad = Math.min(a, b) * 0.8, n = B.far ? 8 : seg(16, 10), D = ngonPlan(rad, n, 0, 0, 0, true);
    mass(B, D, h, h + 4, ST.arch, B.trim, { cap: false });
    K.s(ST.flat, B.trim); K.ledge(D, h + 3.8, 0.6, 0.35, { full: true });
    K.s(ST.metal, B.crown); K.dome(0, h + 4.4, 0, rad, rad * 1.05, n, B.far ? 3 : 6, 0.15);
    if (!B.far && HI) K.fine(() => { K.s(ST.metal, C.gilt); for (let i = 0; i < 8; i++) { const t = (i / 8) * TAU, pts = []; for (let j = 0; j <= 5; j++) { const u = (j / 5) * 0.9, an = u * HP, rr = rad * Math.cos(an) * (1 - 0.15 * u) + 0.05; pts.push([Math.cos(t) * rr, h + 4.4 + rad * 1.05 * (Math.sin(an) * 0.85 + u * 0.15), Math.sin(t) * rr]); } K.tube(pts, 0.12, 4); } });
    K.s(ST.glow, 0xffd080, 1); K.post(0, h + 4.2 + rad * 0.95, 0, rad * 0.16, rad * 0.16, 1.8, 8);
    K.s(ST.metal, C.gilt); K.post(0, h + 6 + rad * 0.95, 0, rad * 0.22, 0, 3 + m * 0.2, 8);
  },

  /** Offset stacked volumes with roof gardens. */
  stack(B) {
    const { K, hw, hd, h, G, r, pick } = B;
    const y1 = G + (h - G) * 0.35, y2 = G + (h - G) * 0.7;
    const P0 = rectPlan(hw, hd);
    mass(B, P0, G, y1, ST.classic); parapet(B, P0, y1, 0.7);
    bannerSpot(B, hw, hd, y1 - 0.8);
    const sx = r(0, 1) < 0.5 ? -1 : 1, a = hw * 0.75, b = hd * 0.8, ox = sx * (hw - a - 0.3);
    const P1 = rectPlan(a, b, ox, -0.2), col = pick(GLASS);
    mass(B, P1, y1, y2, ST.curtain, col);
    K.s(ST.flat, B.trim); K.ledge(P1, y2 - 0.3, 0.8, 0.3, { full: true });
    const c = hw * 0.55, d = hd * 0.62, ox2 = ox - sx * (a - c), P2 = rectPlan(c, d, ox2, 0);
    mass(B, P2, y2, h, ST.fin, B.stone);
    K.s(ST.metal, C.gilt); K.ledge(P2, h - 0.2, 0.9, 0.5, { full: true });
    K.push(ox2, 0, 0); rooftop(B, c, d, h + 0.7); mast(B, 0, h + 0.7, 0, 7); K.pop();
    garden(B, hw, hd, y1);
  },

  /** Broad slab with a hipped copper roof. */
  slab(B) {
    const { K, hw, hd, h, G, pick } = B, P0 = rectPlan(hw, hd), st = pick([ST.classic, ST.deco]);
    const y1 = h * 0.82;
    mass(B, P0, G, y1, st);
    piers(B, hw, hd, G + 0.5, y1, st, { every: 3, w: 0.8 });
    if (!B.far) bands(B, P0, G, y1, floorH(st, G, y1) * 4, 0.25);
    cornice(B, P0, y1, 0.6, 0.9);
    bannerSpot(B, hw, hd, Math.min(y1 - 1.2, 18));
    const P1 = grow(P0, -0.6);
    K.s(ST.metal, pick([C.copper, 0xa87050, 0x6a7488, 0x7a6a68])); K.spire(P1, y1 + 0.4, h - y1, 0.6);
    K.s(ST.metal, C.gilt); K.ledge(scalePlan(P1, 0.6), h + 0.3, 0.5, 0.15, { full: true });
    for (const s of [-1, 1]) K.post(s * hw * 0.4, h + 0.5, 0, 0.3, 0, 3.5, 4);
  },
};

/** Distant filler: a couple of boxes and a hint of a crown. */
export function farTower(K, x, z, hw, hd, h, R, ry = 0) {
  const stone = STONES[Math.floor(R() * STONES.length)], acc = Math.floor(R() * 6), v = R();
  K.seed = R();
  K.push(x, 0, z, ry);
  const st = [ST.deco, ST.curtain, ST.classic, ST.ribbon, ST.tokyo, ST.fin][Math.floor(R() * 6)];
  const col = st === ST.curtain ? GLASS[Math.floor(R() * GLASS.length)] : stone;
  const P = rectPlan(hw, hd);
  K.s(st, col, acc); K.walls(P, -2, h, { k0: 0.75, k1: 1.08 });
  K.s(ST.roof, ROOF); K.lid(P, h);
  if (v < 0.35) {
    const Q2 = scalePlan(P, 0.65), h2 = h + 5 + R() * 8;
    K.s(st, col, acc); K.walls(Q2, h, h2); K.s(ST.metal, [C.brass, C.copper, 0x8a9aa8, C.gilt][acc % 4]); K.spire(Q2, h2, Math.min(hw, hd) * 1.2);
  } else if (v < 0.6) {
    K.s(ST.flat, mix(stone, 0x806858, 0.3)); K.spire(P, h, 4, 0.7); K.s(ST.metal, C.gilt); K.post(0, h + 4, 0, 0.6, 0, 9, 4);
  } else if (v < 0.75) {
    K.s(ST.metal, C.copper); K.dome(0, h, 0, Math.min(hw, hd) * 0.8, Math.min(hw, hd) * 0.8, 8, 3);
  } else { K.s(ST.flat, mix(stone, 0xffffff, 0.3)); K.prism(scalePlan(P, 0.5), h, h + 3); }
  K.pop();
}
