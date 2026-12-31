import * as furn from '../../../hd/rooms/cozy/furn.js';
import { lifeRing } from '../../../hd/rooms/cozy/nautical.js';
import { emblem as rocketR } from '../../../hd/cave/props.js';
import { F, mix, mul, archPts, roundRect, circlePts, curve, sag, seg, PI, TAU } from './kit.js';
import * as art from './art.js';

// Architecture and wall dressing of each style. Everything is built in a wall frame:
// x runs along the wall, +z points into the room, the origin sits on the floor at the wall face.

const BRASS = 0xe0aa48, IRON = 0x3d4350, STEEL = 0x9aa2b4, WHITE = 0xf8f4ec;
const shift = (pts, x, y) => pts.map(([a, b]) => [a + x, b + y]);
const gothic = (w, h, n = 8) => {
  const r = w * 0.8, s = h - Math.sqrt(r * r - (r - w / 2) ** 2), out = [[-w / 2, 0], [w / 2, 0]], top = Math.acos((r - w / 2) / r);
  for (let i = 0; i <= n; i++) { const a = (i / n) * top; out.push([w / 2 - r + Math.cos(a) * r, s + Math.sin(a) * r]); }
  for (let i = n - 1; i >= 0; i--) { const a = (i / n) * top; out.push([-(w / 2 - r + Math.cos(a) * r), s + Math.sin(a) * r]); }
  return out;
};
export { gothic };

function picture(B, key, paint, x, y, w, h, frame, { t = 0.09, fx = 0, z = 0, px = 256, mode = 0 } = {}) {
  const K = B.K;
  K.m(frame, fx, fx ? 'plain' : 'wood');
  for (const s of [-1, 1]) { K.box(x, y + s * (h / 2 + t / 2), z + 0.05, w + t * 2, t, 0.1, { b: 0.02, skip: 'z' }); K.box(x + s * (w / 2 + t / 2), y, z + 0.05, t, h, 0.098, { b: 0.02, skip: 'z' }); }
  const r = B.art(key, w >= h ? px : Math.round((px * w) / h), w >= h ? Math.round((px * h) / w) : px, paint);
  B.decal(r, x, y, z + 0.04, w, h, mode);
}

function curtains(K, x, y0, w, h, col, tie = BRASS, drop = 0.4) {
  K.m(tie, F.metal); K.rod([x - w / 2 - 0.55, y0 + h + 0.22, 0.26], [x + w / 2 + 0.55, y0 + h + 0.22, 0.26], 0.03, 0.03, 6, { bottom: true });
  for (const s of [-1, 1]) K.ball(x + s * (w / 2 + 0.57), y0 + h + 0.22, 0.26, 0.06);
  for (const s of [-1, 1]) {
    K.m(col, F.velvet, 'cloth'); K.swayFn = (a, b) => Math.max(0, (y0 + h - b) / h) * 0.012;
    K.grid(8, 8, (u, v) => {
      const pinch = 1 - 0.55 * Math.exp(-(((v - 0.38) / 0.18) ** 2)), ww = 0.6 * pinch, cx = x + s * (w / 2 + 0.45 - ww / 2);
      const fold = Math.sin(u * TAU * 2.5);
      return [cx + (u - 0.5) * ww, y0 - drop + v * (h + drop + 0.22), 0.26 + fold * 0.05, 0.82 + fold * 0.18];
    }, { su: 0.6, sv: h });
    K.swayFn = null;
    K.m(tie, F.metal); K.box(x + s * (w / 2 + 0.32), y0 - drop + 0.38 * (h + drop + 0.22), 0.28, 0.32, 0.06, 0.14, { b: 0.01 });
  }
}

function view(B, kind, w, h, i = 0) {
  const k = Math.min(1, 320 / Math.max(w, h) / 100);
  return B.art(`view-${kind}-${i % 2}`, Math.round(w * 100 * k), Math.round(h * 100 * k), art.VIEW[kind] || art.VIEW.meadow);
}

/** Rectangular or arched window. */
function windowAt(B, S, x, y0, w, h, { frame = WHITE, shape = 'rect', bars = [2, 2], kind = 'view', gain = 1.15, curtain, i = 0, sill = true, sunK = 0.2, len = 3.4 } = {}) {
  const K = B.K, out = (ww, hh, dy = 0) => shift(shape === 'arch' ? archPts(ww, hh, ww / 2, 10) : shape === 'gothic' ? gothic(ww, hh) : [[-ww / 2, 0], [ww / 2, 0], [ww / 2, hh], [-ww / 2, hh]], x, y0 + dy);
  K.m(frame, 0, 'wood'); K.extrude(out(w + 0.28, h + 0.28, -0.14), 0, 0.08, { back: false, b: 0.03 });
  const r = kind === 'stained' ? B.art('stained', 160, 320, art.stained(S.accent, S.accent2)) : view(B, S.view || kind, w, h, i);
  B.decalPoly(r, out(w, h), 0.09, 2, gain);
  K.m(frame, 0, 'wood');
  const top = shape === 'rect' ? h : h - 0.05;
  for (let b = 1; b < bars[0]; b++) { const bx = -w / 2 + (w * b) / bars[0]; const bh = shape === 'rect' ? top : h - Math.abs(bx) * (shape === 'gothic' ? 1.1 : 0.6) - 0.05; K.box(x + bx, y0 + bh / 2, 0.12, 0.06, bh, 0.05, { b: 0, skip: 'z' }); }
  for (let b = 1; b < bars[1]; b++) K.box(x, y0 + ((shape === 'rect' ? h : h - w * 0.4) * b) / (shape === 'rect' ? bars[1] : bars[1] - 0.5), 0.12, w, 0.06, 0.05, { b: 0, skip: 'z' });
  if (sill) K.box(x, y0 - 0.16, 0.13, w + 0.5, 0.1, 0.26, { b: 0.03 });
  if (curtain) curtains(K, x, y0, w, h, curtain);
  if (sunK) { B.sun(x, y0, w, h, S.sun, sunK, { len }); B.light(x, y0 + h * 0.5, 1.2, S.sun, 0.5 * B.lampK + 0.15, 5); }
}

function lampLight(B, S, x, y, z, k = 1, r = 6.5, col = S.lamp) {
  B.halo(x, y, z, 0.9 * k, col, 0.32);
  B.wash(x, y, Math.max(0.03, z - 0.28), 1.3 * k, 1.6 * k, col, 0.22);
  B.light(x, y, z + 0.6, col, B.lampK * k, r);
}

function sconce(B, S, x, y, z = 0) {
  const K = B.K;
  K.m(BRASS, F.metal); K.ball(x, y, z + 0.02, 0.09, 0.17, 0.05, 8, 6);
  K.tube(curve([[x, y - 0.05, z + 0.04], [x, y - 0.13, z + 0.2], [x, y + 0.02, z + 0.3]], 5), 0.022, 5);
  K.e(S.lamp, 0.8, F.lamp); K.lathe(x, y, z + 0.3, [[0.05, 0, 0.8], [0.1, 0.1], [0.16, 0.26, 1.1], [0, 0.24]], 10);
  lampLight(B, S, x, y + 0.15, z + 0.32);
}

function candle(B, x, y, z, h = 0.22, col = 0xffa040, fx = F.flame) {
  const K = B.K;
  K.m(0xf4ead4); K.cyl(x, y, z, 0.035, 0.035, h, 6, { b: 0 });
  K.e(col, 1, fx); K.ball(x, y + h + 0.06, z, 0.025, 0.055, 0.025, 6, 4, { ao: 0 });
}

function candelabra(B, S, x, y, z = 0, col = 0xffa040, fx = F.flame) {
  const K = B.K;
  K.m(BRASS, F.metal); K.ball(x, y, z + 0.02, 0.1, 0.2, 0.05, 8, 6);
  K.rod([x, y, z], [x, y, z + 0.3], 0.025, 0.025, 5);
  K.tube(curve([[x - 0.32, y + 0.12, z + 0.3], [x - 0.2, y - 0.05, z + 0.3], [x, y, z + 0.3], [x + 0.2, y - 0.05, z + 0.3], [x + 0.32, y + 0.12, z + 0.3]], 8), 0.02, 5);
  for (const o of [-0.32, 0, 0.32]) { const yy = y + (o ? 0.12 : 0.2); K.m(BRASS, F.metal); K.cyl(x + o, yy - 0.03, z + 0.3, 0.03, 0.07, 0.05, 8, { b: 0 }); if (!o) K.cyl(x, y, z + 0.3, 0.02, 0.02, 0.2, 5, { b: 0 }); candle(B, x + o, yy + 0.02, z + 0.3, 0.2, col, fx); }
  lampLight(B, S, x, y + 0.4, z + 0.35, 1.1, 7, S.lamp);
}

function plant(B, x, z, kind = 'monstera', s = 1, pot = 0xd2734a, pk = 0) { B.K.push(x, 0, z, B.r(0, 6)); furn.plant(B.K, kind, s, pot, pk); B.K.pop(); }

function bannerAt(B, S, x, y, w, h, kind, label, a = S.accent, b = S.accent2) {
  const K = B.K;
  K.m(BRASS, F.metal); K.rod([x - w / 2 - 0.15, y, 0.2], [x + w / 2 + 0.15, y, 0.2], 0.035, 0.035, 6, { bottom: true });
  for (const s of [-1, 1]) { K.ball(x + s * (w / 2 + 0.17), y, 0.2, 0.07); K.rod([x + s * w * 0.4, y, 0], [x + s * w * 0.4, y, 0.2], 0.025, 0.025, 4); }
  B.cloth(B.art(`banner-${kind}-${a}-${label || ''}`, 192, 384, art.banner(a, b, kind, label)), x, y - 0.03, 0.2, w, h, { tail: 0.35, sway: 0.04 });
}

function clockAt(B, x, y, r, col) {
  const K = B.K;
  K.m(col, F.gloss); K.disc(x, y, 0, r * 1.15, 0.1, 20);
  B.decalPoly(B.art('clock', 128, 128, art.ART.clock), shift(circlePts(r, 20), x, y), 0.105);
  K.m(0x3a2a30); K.rbox(x - r * 0.18, y + r * 0.1, 0.115, r * 0.5, 0.035, 0.01, 0, 0, -0.5, { b: 0 }); K.rbox(x + r * 0.2, y + r * 0.22, 0.12, r * 0.65, 0.025, 0.01, 0, 0, 0.85, { b: 0 });
}

function web(B, x, y, s, flip = 1) {
  const K = B.K; K.m(0xc8c8d0);
  const P = (a, r) => [x + flip * Math.cos(a) * r, y - Math.sin(a) * r, 0.06 + r * 0.05];
  for (let i = 1; i < 6; i++) { const a = (i / 6) * (PI / 2); K.tube([P(a, 0), P(a, s)], 0.008, 3); }
  for (let k = 1; k <= 4; k++) { const r = (k / 4.5) * s; K.tube(Array.from({ length: 7 }, (_, i) => P((i / 6) * (PI / 2), r * (i % 2 ? 0.93 : 1))), 0.007, 3); }
}

function shelfBooks(B, x, w, h, col, pal = furn.BOOKS) {
  if (!B.lite) { B.K.push(x, 0, 0.22); furn.bookshelf(B.K, w, h, 0.42, col, { pal, clutter: 0.3 }); B.K.pop(); return; }
  // cheaper shelves for long dungeons
  const K = B.K, rows = Math.round(h / 0.6), rh = (h - 0.2) / rows;
  K.m(mul(col, 0.5)); K.wb(x, 0, h, w, 0.05, { b: 0 });
  K.m(col, 0, 'wood'); for (const s of [-1, 1]) K.wb(x + s * (w / 2 - 0.05), 0, h, 0.1, 0.4, { b: 0 });
  K.wb(x, h - 0.05, h + 0.1, w + 0.14, 0.48, { b: 0.02 });
  for (let r = 0; r < rows; r++) {
    const y = 0.12 + r * rh; K.m(col, 0, 'wood'); K.wb(x, y - 0.06, y, w - 0.1, 0.38, { b: 0 });
    for (let bx = x - w / 2 + 0.12; bx < x + w / 2 - 0.3;) {
      const bw = Math.min(0.12 + K.R() * 0.3, x + w / 2 - 0.12 - bx), bh = rh * (0.6 + K.R() * 0.25);
      if (K.R() > 0.12) { K.m(K.vary(K.pick(pal), 0.15), 0, 'cloth'); K.wb(bx + bw / 2, y, y + bh, bw - 0.01, 0.26, { z: 0.06, b: 0, ao: 0.3 }); }
      bx += bw;
    }
  }
}

// ---------------------------------------------------------------- styles
// trim: [y0, y1, depth, color, fx, layer]; negative y counts down from the top.
export const DRESS = {
  room: {
    wains: 1.1,
    trim: (S) => [[0, 0.2, 0.1, S.trim, 0, 'wood'], [1.08, 1.18, 0.12, S.trim, 0, 'wood'], [-0.42, -0.3, 0.08, S.trim, 0, 'wood'], [-0.3, 0, 0.2, S.trim, 0, 'wood']],
    post(B, S, H) {
      const K = B.K; K.m(S.trim, 0, 'wood'); K.wb(0, 0, H, 0.26, 0.16, { ao: 0.2 });
      for (const s of [-1, 1]) K.beam([s * 0.1, H - 1.0, 0.08], [s * 0.7, H - 0.35, 0.08], 0.1, 0.12, { b: 0.01 });
    },
    lamp: (B, S, H) => sconce(B, S, 0, 2.3, 0.16),
    features: [
      { w: 2.8, top: 3.9, win: 1, fn: (B, S, c) => { windowAt(B, S, 0, 1.45, 1.9, 2.1, { kind: 'meadow', curtain: S.accent, i: c.i, bars: [3, 2], sunK: 0.26, len: 4 }); furn.smallPlant(B.K, -0.5, 1.34, 0.16, 0.8); furn.smallPlant(B.K, 0.55, 1.34, 0.16, 0.7, [0xff7a8a, 0xfff0e0]); } },
      { w: 2.6, top: 3.4, fn: (B, S, c) => { const k = ['meadow', 'sunset', 'mountain', 'map'][c.i % 4]; picture(B, k, art.ART[k], 0, 2.55, 2.1, 1.5, 0xc8963e, { fx: F.metal, t: 0.12, px: 320 }); } },
      { w: 2.4, top: 3.2, deep: 1, fn: (B, S) => { shelfBooks(B, 0, 2.2, 3.0, mul(S.trim, 1.15)); furn.smallPlant(B.K, 0.6, 3.1, 0.2, 0.8); } },
      { w: 2.8, top: 3.9, win: 1, fn: (B, S, c) => windowAt(B, S, 0, 1.45, 1.7, 2.25, { kind: 'meadow', shape: 'arch', curtain: S.accent2, i: c.i + 1, sunK: 0.26, len: 4 }) },
      { w: 2.4, top: 3.4, fn: (B, S) => {
        furn.wallShelf(B.K, 0, 2.0, 1.8, S.trim); furn.wallShelf(B.K, 0.2, 2.8, 1.3, S.trim);
        furn.bookRow(B.K, -0.8, -0.1, 2.03, 0.15, 0.34, 0.2); furn.vase(B.K, 0.3, 2.03, 0.15, 1, S.accent2); furn.pokeball(B.K, 0.65, 2.03, 0.16, 0.11);
        furn.smallPlant(B.K, -0.15, 2.83, 0.15, 0.8); furn.jar(B.K, 0.3, 2.83, 0.15, 1); furn.jar(B.K, 0.58, 2.83, 0.15, 0.8, S.accent);
        furn.vine(B.K, 0.75, 2.8, 0.25, 0.7, 2);
      } },
      { w: 2.4, top: 3.4, fn: (B, S) => { picture(B, 'family', art.ART.family, -0.55, 2.85, 1.1, 0.85, S.trim); picture(B, 'flowers', art.ART.flowers, 0.75, 2.5, 0.85, 1.15, 0xc8963e, { fx: F.metal }); picture(B, 'drawing', art.ART.drawing, -0.6, 1.9, 0.8, 0.6, S.trim, { t: 0.06 }); } },
      { w: 2.4, top: 3.4, deep: 1, fn: (B, S) => {
        B.K.push(0, 0, 0.24); furn.cabinet(B.K, 2.0, 0.95, 0.44, mul(S.wains, 0.9), { rows: 2, n: 3 }); B.K.pop();
        furn.bouquet(B.K, -0.6, 0.95, 0.24, 1.2, S.accent2); furn.bookStack(B.K, 0.55, 0.95, 0.24, 3); furn.teapot(B.K, 0, 0.95, 0.26, S.accent); clockAt(B, 0, 2.6, 0.45, S.trim);
        for (const s of [-1, 1]) picture(B, s < 0 ? 'poster' : 'calendar', s < 0 ? art.ART.poster : art.ART.calendar, s * 1.0, 2.4, 0.5, 0.7, S.trim, { t: 0.05 });
      } },
    ],
    corner: (B, S) => plant(B, 0, 0, B.pick(['monstera', 'ficus', 'palm']), 1.05, B.pick([0xd2734a, S.accent2]), 2),
  },

  gym: {
    wains: 1.2,
    trim: (S) => [[0, 0.25, 0.14, S.trim, 0, 'stone'], [1.18, 1.32, 0.16, mix(S.wall, 0xffffff, 0.3), F.marble], [-0.7, -0.55, 0.12, S.trim, 0], [-0.55, -0.2, 0.24, mix(S.wall, 0xffffff, 0.25), F.marble], [-0.2, 0, 0.34, S.trim, 0]],
    post(B, S, H) {
      const K = B.K, c = mix(S.wall, 0xffffff, 0.35);
      K.m(S.trim, 0, 'stone'); K.wb(0, 0, 0.5, 0.9, 0.42, { b: 0.04 });
      K.m(c, F.marble); K.push(0, 0, 0.05); K.lathe(0, 0.5, 0, [[0.4, 0], [0.4, 0.12], [0.33, 0.2], [0.3, H - 1.5], [0.36, H - 1.4], [0.42, H - 1.25]], seg(14, 8), { a0: 0, arc: PI }); K.pop();
      K.m(S.accent2, F.metal); K.lathe(0, 0.72, 0.05, [[0.345, 0], [0.345, 0.08]], 12, { arc: PI }); K.lathe(0, H - 1.12, 0.05, [[0.325, 0], [0.325, 0.1]], 12, { arc: PI });
      K.m(c, F.marble); K.wb(0, H - 0.78, H - 0.6, 0.95, 0.5);
      K.m(mul(c, 0.8)); for (const o of [-0.18, 0, 0.18]) K.box(o, (H - 0.5) / 2 + 0.1, 0.05 + Math.sqrt(0.31 * 0.31 - o * o), 0.04, H - 2.2, 0.03, { b: 0 });
    },
    lamp(B, S, H) {
      const K = B.K, y = 2.9;
      K.m(S.trim, F.metal); K.box(0, y, 0.45, 0.3, 0.7, 0.2, { b: 0.04 });
      K.e(S.lamp, 1.1); K.box(0, y, 0.56, 0.16, 0.52, 0.04, { b: 0 });
      B.halo(0, y, 0.7, 1.2, S.lamp, 0.3); B.light(0, y, 1.4, S.lamp, B.lampK * 1.2, 8);
      B.card([[-0.15, y + 0.3, 0.4], [0.15, y + 0.3, 0.4], [0.9, H - 0.6, 0.4], [-0.9, H - 0.6, 0.4]], S.lamp, 1, 0.12);
    },
    features: [
      { w: 2.4, top: 4.6, fn: (B, S, c) => bannerAt(B, S, 0, c.H - 1.0, 1.5, 2.8, S.emblem) },
      { w: 3.2, top: 4.6, win: 1, fn: (B, S, c) => {
        if (S.mood === 'dark' || S.windows === false) return DRESS.gym.brazier(B, S, c);
        if (S.emblem === 'fist' || (S.emblem === 'drop' && S.mood)) { shoji(B, S, c); return; }
        windowAt(B, S, 0, 1.9, 2.2, c.H - 3.0, { shape: 'arch', frame: S.trim, kind: 'meadow', bars: [3, 3], i: c.i, sunK: 0.16, len: 4.5 });
      } },
      { w: 2.4, top: 4.6, fn: (B, S, c) => {
        if (S.emblem === 'fist' || (S.emblem === 'drop' && S.mood)) { const r = B.art('scroll', 128, 320, art.scrollArt(S.accent)); B.cloth(r, 0, c.H - 1.3, 0.1, 1.1, 2.7, { sway: 0.01, wave: 0.01 }); B.K.m(0x3a2a24, 0, 'wood'); for (const y of [c.H - 1.3, c.H - 4.0]) B.K.rod([-0.65, y, 0.1], [0.65, y, 0.1], 0.05, 0.05, 6, { bottom: true }); return; }
        for (const s of [-1, 1]) bannerAt(B, S, s * 0.65, c.H - 1.2, 0.95, 2.2, 'ball', null, S.trim, S.accent);
      } },
      { w: 3, top: 4.2, fn: (B, S, c) => DRESS.gym.crest(B, S, 2.9, 0.95) },
    ],
    crest(B, S, y, r) {
      const K = B.K;
      K.m(S.trim, 0, 'stone'); K.disc(0, y, 0, r * 1.25, 0.12, 32);
      K.m(S.accent2, F.metal); K.torus(0, y, 0.14, r * 1.08, r * 0.08, 32, 6);
      const t = B.art('crest', 256, 256, (g, w) => { g.fillStyle = art.tone(S.accent, 0.72); g.fillRect(0, 0, w, w); g.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(w / 2, w / 2); g.arc(w / 2, w / 2, w, i * 0.3927, i * 0.3927 + 0.19); g.fill(); } art.emblem(g, S.emblem, w / 2, w / 2, w * 0.3, '#fff8e8', art.tone(S.accent, 0.72)); });
      B.decalPoly(t, shift(circlePts(r, 32), 0, y), 0.13, 1, 1.0);
      B.halo(0, y, 0.5, r * 1.8, S.accent, 0.15);
    },
    brazier(B, S, c) {
      const K = B.K, col = S.emblem === 'wisp' ? S.accent2 : S.emblem === 'flame' ? 0xff8030 : S.accent;
      K.m(mul(S.trim, 0.6), 0, 'stone'); K.extrude(shift(archPts(2.2, 3.2, 1.1, 10), 0, 0.6), 0, 0.06, { back: false });
      K.m(S.accent2, F.metal); K.tube(shift(archPts(2.2, 3.2, 1.1, 10), 0, 0.6).slice(1).concat([[-1.1, 0.6]]).map(([x, y]) => [x, y, 0.08]), 0.05, 5);
      K.m(IRON, F.metal); K.lathe(0, 1.3, 0.35, [[0.1, 0], [0.15, 0.2], [0.45, 0.45], [0.5, 0.55], [0.42, 0.55], [0, 0.45]], 12);
      K.rod([0, 1.3, 0.35], [0, 1.0, 0.05], 0.06, 0.06, 6);
      K.e(col, 1, S.emblem === 'flame' ? F.flame : F.wisp);
      K.lathe(0, 1.8, 0.35, [[0.3, 0], [0.32, 0.2], [0.18, 0.55], [0, 0.95]], 10, { crease: 0 });
      for (const s of [-1, 1]) K.lathe(s * 0.2, 1.8, 0.4, [[0.14, 0], [0.14, 0.15], [0, 0.5]], 6, { crease: 0 });
      B.halo(0, 2.2, 0.6, 1.8, col, 0.35, { flicker: 1 }); B.light(0, 2.3, 1.4, col, B.lampK * 1.6, 9);
      for (let i = 0; i < 6; i++) B.mote(B.r(-0.3, 0.3), 2.6 + B.r(0, 0.8), 0.5, col, { rise: 1.2, drift: 0.3, k: 2.5 });
    },
    hero(B, S, c) {
      const K = B.K, H = c.H, w = Math.min(c.w, 7);
      K.m(S.trim, 0, 'stone'); K.extrude(archPts(w, H - 0.5, 1.6, 14), 0, 0.14, { back: false, b: 0.05 });
      K.m(mix(S.trim, S.accent, 0.25), F.velvet, 'cloth'); K.extrude(archPts(w - 0.6, H - 0.8, 1.4, 14), 0.1, 0.18, { back: false });
      K.m(mix(S.trim, S.accent, 0.6), F.soft); for (let i = 0; i < 13; i++) { const a = (i / 12) * PI, cy = H * 0.5; K.push(0, cy, 0.185, 0, 0, a - PI / 2); const r0 = Math.min(1.15, H * 0.2) * 1.35, r1 = Math.min(r0 + 0.7, H * 0.5 - 0.95 + Math.abs(Math.cos(a)) * 0.8); if (r1 > r0 + 0.1) K.extrude([[-0.04, r0], [0.04, r0], [0.12, r1], [-0.12, r1]], 0, 0.01, { back: false, b: 0 }); K.pop(); }
      K.e(S.accent2, 0.9, F.flow); const o = archPts(w - 0.3, H - 0.65, 1.5, 14); K.tube([...o.slice(1), o[0]].map(([x, y]) => [x, y, 0.17]), 0.04, 5);
      B.at(0, 0, 0.16, 0, () => {
        DRESS.gym.crest(B, S, H * 0.5, Math.min(1.15, H * 0.2));
        if (c.label) { const r = B.art('label' + c.label, 768, 112, art.plaque(c.label.toUpperCase(), art.tone(S.trim, 0.8), '#ffe8b0')); K.m(S.accent2, F.metal); K.box(0, 1.0 + 0.0, 0.05, w - 1.3, 0.72, 0.1); B.decal(r, 0, 1.0, 0.105, w - 1.45, 0.6, 1, 0.9); }
      });
      B.light(0, 3, 2.5, S.lamp, B.lampK * 1.5, 10);
    },
    corner(B, S) {
      if (S.emblem === 'leaf') return plant(B, 0, 0, 'palm', 1.3, 0xf0e8d8, 2);
      const K = B.K; // gym statue plinth
      K.m(S.trim, 0, 'stone'); K.block(0, 0, 0, 0.8, 0.9, 0.8, 0.08);
      K.m(S.accent2, F.metal); K.block(0, 0.9, 0, 0.9, 0.1, 0.9, 0.08);
      K.e(mix(S.accent, 0xffffff, 0.3), 0.9, F.soft); K.lathe(0, 1.05, 0, [[0, 0], [0.28, 0.4], [0, 0.95]], 6, { crease: 1 });
      B.halo(0, 1.5, 0, 1.0, S.accent, 0.25);
    },
  },

  ship: {
    wains: 1.15,
    trim: (S) => [[0, 0.18, 0.08, mul(S.wains, 0.6), 0, 'wood'], [1.13, 1.22, 0.13, S.wains, F.gloss, 'wood'], [1.22, 1.26, 0.1, BRASS, F.metal], [-1.0, -0.8, 0.04, S.trim, F.gloss], [-0.76, -0.72, 0.04, S.accent, F.gloss], [-0.25, 0, 0.16, S.wains, 0, 'wood']],
    post(B, S, H) {
      const K = B.K; K.m(S.wains, F.gloss, 'wood'); K.wb(0, 0, H, 0.24, 0.14);
      K.m(BRASS, F.metal); K.wb(0, 1.1, 1.3, 0.28, 0.17, { b: 0.01 }); K.wb(0, H - 0.4, H - 0.25, 0.3, 0.2, { b: 0.01 });
      K.m(S.wains, 0, 'wood'); K.push(0, 0, 0, -PI / 2); K.extrude([[0, H - 0.2], [0.75, H - 0.2], [0.1, H - 0.95]], -0.06, 0.06); K.pop();
    },
    lamp(B, S) {
      const K = B.K, y = 2.4;
      K.m(BRASS, F.metal); K.disc(0, y, 0.14, 0.17, 0.05, 12);
      K.e(S.lamp, 0.85, F.lamp); K.ball(0, y, 0.28, 0.13, 0.18, 0.12, 10, 8, { ao: 0 });
      K.m(BRASS, F.metal); for (const o of [-0.08, 0.08]) K.ring(0, y + o, 0.28, 0.13, 0.012, 10, 3);
      K.cyl(0, y + 0.16, 0.28, 0.1, 0.05, 0.07, 8, { b: 0 });
      lampLight(B, S, 0, y, 0.4);
    },
    porthole(B, S, x, y, r, i) {
      const K = B.K;
      K.m(BRASS, F.metal); K.disc(x, y, 0, r + 0.14, 0.08, 24);
      B.decalPoly(B.art('port' + (i % 2), 192, 192, art.VIEW[S.view] || art.VIEW.sea), shift(circlePts(r, 24), x, y), 0.09, 2, 1.15);
      K.m(BRASS, F.metal); K.torus(x, y, 0.1, r + 0.05, 0.07, 24, 6);
      for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; K.ball(x + Math.cos(a) * (r + 0.05), y + Math.sin(a) * (r + 0.05), 0.17, 0.025, 0.025, 0.02, 5, 3); }
      B.sun(x, y - r, r * 2, r * 2, S.sun, 0.2, { round: true, len: 3 });
      B.light(x, y, 1.2, 0xc8e4ff, 0.45, 5);
    },
    features: [
      { w: 2.6, top: 3.2, win: 1, fn: (B, S, c) => { for (const s of [-1, 1]) DRESS.ship.porthole(B, S, s * 0.75, 2.35, 0.42, c.i + (s > 0 ? 1 : 0)); } },
      { w: 2.2, top: 3.3, fn: (B, S) => { picture(B, 'ship', art.ART.ship, 0, 2.4, 1.6, 1.1, BRASS, { fx: F.metal }); } },
      { w: 2.6, top: 3.3, win: 1, fn: (B, S, c) => windowAt(B, S, 0, 1.7, 1.9, 1.3, { frame: S.wains, kind: 'sea', bars: [3, 1], i: c.i }) },
      { w: 1.8, top: 3.2, fn: (B, S) => { B.K.push(0, 0, 0.12); lifeRing(B.K, 0, 2.35, 0, 0.42); B.K.pop(); B.K.m(BRASS, F.metal); B.K.box(0, 2.95, 0.1, 0.08, 0.1, 0.2); } },
      { w: 2, top: 3.3, fn: (B, S) => wheel(B.K, 0, 2.35, 0.14, 0.55) },
      { w: 2.4, top: 3.3, fn: (B, S) => picture(B, 'chartSea', art.ART.chartSea, 0, 2.4, 1.7, 1.2, S.wains) },
      { w: 2.8, top: 3.4, fn: (B, S) => {
        const r = B.art('flags', 256, 64, art.flags), pts = sag([-1.3, 3.2, 0.15], [1.3, 3.2, 0.15], 0.3, 10);
        B.K.m(0xdcc08a, 0, 'rope'); B.K.tube(pts, 0.015, 3);
        for (let i = 0; i < 6; i++) { const p = sag([-1.3, 3.2, 0.15], [1.3, 3.2, 0.15], 0.3, 12)[i * 2 + 1], k = i % 4, du = (r[2] - r[0]) / 4; B.cloth([r[0] + du * k, r[1], r[0] + du * (k + 1), r[3]], p[0], p[1], 0.15, 0.32, 0.36, { sway: 0.03, wave: 0.01 }); }
        picture(B, 'sunset', art.ART.sunset, 0, 1.95, 1.1, 0.7, S.wains);
      } },
    ],
    corner: (B, S) => plant(B, 0, 0, 'palm', 1.0, WHITE, 2),
  },

  hideout: {
    wains: 1.2,
    trim: (S) => [[0, 0.12, 0.1, 0x2a2c36, F.metal], [1.2, 1.34, 0.12, S.trim, F.gloss], [1.36, 1.4, 0.06, S.accent, F.flow], [-0.35, 0, 0.3, 0x3a3c48, F.metal], [-0.5, -0.42, 0.12, S.trim, F.gloss]],
    pipes: (S) => [[-0.75, 0.16, 0.1, 0x8a90a0], [-1.0, 0.12, 0.06, 0xb86a40]],
    post(B, S, H) {
      const K = B.K; K.m(0x44485a, F.metal);
      K.wb(0, 0, H, 0.16, 0.3); K.wb(0, 0, H, 0.46, 0.08, { z: 0.28 }); K.wb(0, 0, 0.3, 0.6, 0.45);
      K.m(S.accent2, F.hazard); K.wb(0, 0.3, 1.1, 0.47, 0.01, { z: 0.36, b: 0 });
      K.m(0x44485a, F.metal); K.beam([0, H - 1.3, 0.3], [0, H - 0.2, 1.1], 0.14, 0.14, { b: 0 });
    },
    lamp(B, S, H, i) {
      const K = B.K, y = 2.7, red = i % 3 === 2, col = red ? 0xff4030 : S.lamp;
      K.m(IRON, F.metal); K.box(0, y, 0.42, 0.26, 0.4, 0.12);
      if (red) { K.phase = B.R(); K.e(col, 1.2, F.pulse); } else K.e(col, 1.0);
      K.ball(0, y, 0.52, 0.11, 0.15, 0.1, 8, 6, { ao: 0 });
      if (red) { B.halo(0, y, 0.65, 1.3, col, 0.4, { blink: K.phase }); B.light(0, y, 1.3, col, B.lampK * 0.9, 7); K.phase = 0; }
      else { B.halo(0, y, 0.65, 1.2, col, 0.3); B.light(0, y, 1.4, col, B.lampK * 1.2, 8); }
      K.m(IRON, F.metal); for (const o of [-0.07, 0.07]) K.box(0, y + o, 0.62, 0.26, 0.02, 0.02, { b: 0 });
    },
    features: [
      { w: 3, top: 3.4, fn: (B, S, c) => {
        const K = B.K; K.m(0x2a2c36, F.metal); K.wb(0, 1.6, 3.2, 2.7, 0.12);
        for (let i = 0; i < 2; i++) { const k = (c.i + i) % 4; B.decal(B.art('mon' + k, 256, 160, art.monitor(k, i ? '#40d0ff' : '#ff5040')), (i - 0.5) * 1.3, 2.6, 0.125, 1.18, 0.74, 1, 1.3); }
        B.screen(0, 1.92, 0.125, 2.4, 0.4, 0x40e0a0, 0.8);
        B.light(0, 2.4, 1.0, 0x60a0ff, B.lampK * 0.8, 5);
      } },
      { w: 2.4, top: 3.4, fn: (B, S) => {
        const K = B.K; K.m(0x2a2c36, F.metal); K.disc(0, 2.45, 0, 0.95, 0.1, 6); K.m(0xd8dce4, F.gloss); K.disc(0, 2.45, 0.05, 0.82, 0.08, 6);
        rocketR(K, 0, 2.45, 0.13, 1.15, S.accent, F.soft);
        B.light(0, 2.4, 1.0, S.accent, B.lampK * 0.6, 5);
      } },
      { w: 2.4, top: 3.4, fn: (B, S) => {
        const K = B.K; K.m(0x50566a, F.metal); K.disc(0, 2.4, 0, 0.85, 0.14, 20); K.m(0x15161c); K.disc(0, 2.4, 0.1, 0.7, 0.05, 20, { b: 0 });
        K.m(0x7a8094, F.metal); for (let i = 0; i < 5; i++) { K.push(0, 2.4, 0.17, 0, 0, (i / 5) * TAU); K.rbox(0.35, 0, 0, 0.55, 0.24, 0.02, 0.5, 0, 0, { b: 0 }); K.pop(); }
        K.disc(0, 2.4, 0.15, 0.14, 0.08, 10);
        K.m(0x2a2c36, F.metal); for (let i = -2; i <= 2; i++) K.box(0, 2.4 + i * 0.26, 0.24, Math.sqrt(0.72 * 0.72 - (i * 0.26) ** 2) * 2, 0.03, 0.03, { b: 0 });
      } },
      { w: 2.8, top: 3.2, deep: 1, fn: (B, S) => {
        const K = B.K;
        for (let i = 0; i < 4; i++) {
          const x = (i - 1.5) * 0.62; K.m(i === 2 ? mul(S.trim, 0.9) : 0x6a7084, F.metal); K.wb(x, 0, 2.3, 0.6, 0.42, { ao: 0.25, b: 0.02 });
          K.m(0x22242c); for (let k = 0; k < 4; k++) K.box(x, 1.9 + k * 0.07, 0.425, 0.36, 0.03, 0.01, { b: 0 });
          K.m(STEEL, F.metal); K.box(x + 0.2, 1.2, 0.44, 0.04, 0.2, 0.04, { b: 0 });
        }
      } },
      { w: 2.4, top: 3.4, fn: (B, S) => {
        const K = B.K; K.m(0x5a6074, F.metal); K.wb(-0.4, 1.6, 2.8, 1.0, 0.25);
        K.m(S.accent2, F.hazard); K.wb(-0.4, 1.65, 1.8, 0.9, 0.01, { z: 0.25, b: 0 });
        furn.gauge(K, -0.62, 2.45, 0.25, 0.13); furn.gauge(K, -0.2, 2.45, 0.25, 0.13); furn.buttons(K, -0.4, 2.05, 0.26, 4, 0.18); K.phase = 0;
        for (let i = 0; i < 3; i++) { K.m([0x8a90a0, 0xb86a40, 0x8a90a0][i], F.metal); const x = 0.5 + i * 0.25; K.tube([[x, 0, 0.15], [x, 3.6, 0.15]], 0.07, 8); }
        K.m(S.accent, F.gloss); K.torus(0.75, 1.9, 0.3, 0.16, 0.03, 12, 4); K.box(0.75, 1.9, 0.3, 0.32, 0.03, 0.03, { b: 0 });
      } },
      { w: 2.6, top: 3.4, deep: 1, fn: (B, S) => {
        const K = B.K;
        for (const s of [-0.6, 0.6]) {
          K.m(0x3a3c48, F.metal); K.cyl(s, 0, 0.4, 0.42, 0.42, 0.5, 12); K.cyl(s, 2.5, 0.4, 0.42, 0.36, 0.35, 12);
          K.e(s < 0 ? 0x40e0c0 : 0xc060ff, 0.8, F.liquid); K.cyl(s, 0.5, 0.4, 0.34, 0.34, 2.0, 12, { top: false });
          K.m(0x3a3c48, F.metal); for (const a of [0.5, 2.6]) K.box(s + Math.cos(a) * 0.37, 1.5, 0.4 + Math.sin(a) * 0.37, 0.05, 2, 0.05, { b: 0 });
          B.light(s, 1.5, 1.3, s < 0 ? 0x40e0c0 : 0xc060ff, B.lampK * 0.7, 5); B.halo(s, 1.5, 0.8, 1.3, s < 0 ? 0x40e0c0 : 0xc060ff, 0.18);
        }
      } },
    ],
    hero(B, S, c) {
      const K = B.K; K.m(0x22242c, F.metal); K.panel(0, 2.4, 0, 5, 3.2, 0.15, 0.3);
      K.e(S.accent, 1, F.flow); K.tube([...roundRect(4.7, 2.9, 0.25, 3), roundRect(4.7, 2.9, 0.25, 3)[0]].map(([x, y]) => [x, y + 2.4, 0.17]), 0.035, 4);
      rocketR(K, 0, 2.4, 0.15, 2.1, S.accent, F.glow);
      B.halo(0, 2.4, 0.8, 3, S.accent, 0.2); B.light(0, 2.5, 2, S.accent, B.lampK * 1.4, 10);
    },
    corner(B, S) { const K = B.K; K.m(0x3a3c4c, F.metal); K.box(0, 0.45, 0, 0.9, 0.9, 0.9, { b: 0.05, ao: 0.25 }); K.m(S.trim, F.gloss); K.box(0, 0.905, 0, 0.6, 0.02, 0.15, { b: 0 }); K.m(0x5a5e74, F.metal); K.rbox(0.05, 1.2, 0, 0.6, 0.6, 0.6, 0, 0.4, 0, { b: 0.04 }); },
  },

  tower: {
    wains: 1.0,
    trim: (S) => [[0, 0.3, 0.16, mul(S.wains, 0.8), 0, 'stone'], [0.98, 1.14, 0.16, mix(S.wall, 0xffffff, 0.15), 0, 'stone'], [-0.6, -0.45, 0.14, S.trim, 0, 'stone'], [-0.45, 0, 0.26, mul(S.wall, 0.8), 0, 'stone']],
    post(B, S, H) {
      const K = B.K, c = mix(S.wall, 0xd8d0e8, 0.3);
      K.m(mul(S.wains, 0.9), 0, 'stone'); K.wb(0, 0, 0.6, 0.9, 0.45, { b: 0.05 });
      K.m(c, 0, 'stone');
      for (const [x, z, r] of [[0, 0.22, 0.2], [-0.27, 0.08, 0.13], [0.27, 0.08, 0.13]]) K.cyl(x, 0.6, z, r, r * 0.95, H - 1.5, 8, { top: false, k0: 0.75 });
      K.m(mix(c, 0xffffff, 0.2), 0, 'stone'); K.wb(0, H - 0.95, H - 0.6, 0.95, 0.5, { b: 0.06 }); K.wb(0, 0.6, 0.72, 0.8, 0.42);
    },
    lamp(B, S, H, i) {
      const K = B.K, y = 2.3, col = i % 2 ? S.accent2 : S.accent;
      K.m(IRON, F.metal); K.rod([0, y - 0.4, 0.4], [0, y, 0.7], 0.03, 0.04, 5); K.lathe(0, y - 0.05, 0.7, [[0.04, 0], [0.18, 0.12], [0.2, 0.16], [0, 0.12]], 8);
      K.e(col, 1.1, F.wisp); K.lathe(0, y + 0.08, 0.7, [[0.1, 0], [0.13, 0.12], [0.07, 0.3], [0, 0.5]], 8, { crease: 0 });
      B.halo(0, y + 0.3, 0.75, 1.6, col, 0.35, { flicker: 1 }); B.light(0, y + 0.3, 1.5, col, B.lampK * 1.3, 8.5);
      for (let k = 0; k < 3; k++) B.mote(B.r(-0.2, 0.2), y + 0.8, 0.8, col, { rise: 1, drift: 0.3 });
    },
    features: [
      { w: 2.4, top: 4.3, win: 1, fn: (B, S, c) => windowAt(B, S, 0, 1.5, 1.4, c.H - 2.4, { shape: 'gothic', frame: mix(S.wall, 0xffffff, 0.2), kind: 'stained', bars: [1, 1], gain: 1.3, sunK: 0.22, len: 4.5 }) },
      { w: 2.6, top: 3.8, fn: (B, S, c) => {
        const K = B.K;
        K.m(mix(S.wall, 0xffffff, 0.15), 0, 'stone'); K.extrude(shift(gothic(2.1, 3.0), 0, 0.5), 0, 0.1, { back: false, b: 0.04 });
        K.m(0x1c1628); K.extrude(shift(gothic(1.7, 2.7), 0, 0.6), 0.05, 0.11, { back: false, b: 0 });
        K.m(mul(S.wall, 0.9), 0, 'stone'); K.wb(0, 0.45, 0.65, 2.2, 0.45);
        // memorial tablet
        K.m(0xb8b0c8, 0, 'stone'); K.extrude(shift(archPts(0.7, 1.2, 0.35, 8), 0, 0.65), 0.14, 0.3, { b: 0.04 });
        K.m(0x5a5070); for (let i = 0; i < 4; i++) K.box(0, 1.5 - i * 0.16, 0.305, 0.4 - (i % 2) * 0.12, 0.04, 0.01, { b: 0 });
        for (let i = 0; i < 5; i++) candle(B, (i - 2) * 0.36, 0.65, 0.38, i === 2 ? 0.08 : 0.12 + ((i * 7) % 3) * 0.07);
        B.halo(0, 1.0, 0.5, 1.2, 0xffb060, 0.3, { flicker: 1 }); B.light(0, 1.3, 1.1, 0xffb070, B.lampK * 0.9, 6);
      } },
      { w: 2.4, top: 4.3, win: 1, fn: (B, S, c) => { for (const s of [-0.6, 0.6]) windowAt(B, S, s, 1.7, 0.75, c.H - 2.8, { shape: 'gothic', frame: mix(S.wall, 0xffffff, 0.2), kind: 'night', bars: [1, 2], gain: 1.5, sunK: 0.14, i: c.i, len: 4 }); } },
      { w: 2, top: 4.2, fn: (B, S, c) => bannerAt(B, S, 0, c.H - 1.0, 1.3, 2.6, 'wisp', null, S.trim, 0xb8a8e0) },
      { w: 2.6, top: 3.6, deep: 1, fn: (B, S) => {
        const K = B.K;
        for (let i = -1; i <= 1; i++) {
          const h = i ? 1.0 : 1.5; K.m(0x8a84a0, 0, 'stone'); K.wb(i * 0.8, 0, 0.2, 0.7, 0.45);
          K.m(K.vary(0xa8a0bc, 0.08), 0, 'stone'); K.extrude(shift(archPts(0.52, h, 0.26, 6), i * 0.8, 0.2), 0.1, 0.3, { b: 0.04 });
          K.m(0x4a4060); for (let k = 0; k < 3; k++) K.box(i * 0.8, 0.2 + h * 0.65 - k * 0.14, 0.305, 0.26, 0.035, 0.01, { b: 0 });
        }
        for (let i = 0; i < 7; i++) { K.m(i % 2 ? 0xe8e0ff : 0xb090f0, F.soft); K.ball(-0.4 + (i % 2) * 0.8 + B.r(-0.1, 0.1), 0.12 + B.r(0, 0.1), 0.5, 0.07, 0.06, 0.07, 6, 4); }
      } },
    ],
    hero(B, S, c) {
      const K = B.K, y = c.H * 0.56, r = Math.min(1.7, c.H * 0.3);
      K.m(mix(S.wall, 0xffffff, 0.2), 0, 'stone'); K.disc(0, y, 0, r + 0.3, 0.15, 32);
      const t = B.art('rose', 384, 384, (g, w) => {
        g.fillStyle = '#2a2440'; g.fillRect(0, 0, w, w); const m = w / 2;
        for (let i = 0; i < 12; i++) { g.save(); g.translate(m, m); g.rotate((i / 12) * TAU); g.fillStyle = i % 2 ? art.css(S.accent) : art.css(S.accent2); g.beginPath(); g.ellipse(0, -m * 0.62, m * 0.11, m * 0.28, 0, 0, 7); g.fill(); g.fillStyle = '#e8d8ff'; g.beginPath(); g.arc(0, -m * 0.62, m * 0.05, 0, 7); g.fill(); g.restore(); }
        g.fillStyle = '#f0e8ff'; g.beginPath(); g.arc(m, m, m * 0.28, 0, 7); g.fill(); g.fillStyle = art.css(S.accent); g.beginPath(); g.arc(m + m * 0.1, m - m * 0.06, m * 0.24, 0, 7); g.fill();
      });
      B.decalPoly(t, shift(circlePts(r, 32), 0, y), 0.16, 2, 1.4);
      B.halo(0, y, 0.8, r * 2.2, S.accent, 0.25); B.light(0, y, 2.5, S.accent, B.lampK * 1.6, 12);
      B.beam([0, y, 0.3], [0.5, 0, 6], r * 0.8, r * 1.4, S.accent, 0.12, 0.5);
    },
    corner(B, S) { const K = B.K; K.m(IRON, F.metal); K.lathe(0, 0, 0, [[0.25, 0], [0.2, 0.08], [0.04, 0.2], [0.04, 1.4], [0.3, 1.5], [0.32, 1.56], [0, 1.56]], 8); for (let i = 0; i < 5; i++) candle(B, Math.cos(i * 1.26) * 0.2, 1.56, Math.sin(i * 1.26) * 0.2, 0.15 + (i % 3) * 0.08, S.accent, F.wisp); B.halo(0, 1.9, 0, 1.2, S.accent, 0.3); B.light(0, 2, 0, S.accent, B.lampK * 0.8, 6); },
  },

  office: {
    wains: 0.9,
    trim: (S) => [[0, 0.14, 0.05, 0x3a4050, F.gloss], [0.9, 0.96, 0.07, 0xc8d0dc, F.metal], [-0.9, -0.6, 0.04, S.trim, F.gloss], [-0.98, -0.94, 0.05, S.accent2, F.metal], [-0.3, 0, 0.3, 0xe4e8ee, 0], [-0.34, -0.3, 0.24, 0xdfeaff, F.soft]],
    post(B, S, H) { const K = B.K; K.m(0xc8ced8, F.gloss); K.wb(0, 0, H, 0.6, 0.3, { b: 0.04 }); K.m(0xb8c0cc, F.metal); K.wb(0, 0, 0.2, 0.64, 0.33); K.m(S.trim, F.gloss); K.wb(0, 0.2, H - 0.3, 0.08, 0.01, { z: 0.3, b: 0 }); },
    lamp(B, S) {
      const K = B.K; K.m(0xb8c0cc, F.metal); K.box(0, 2.6, 0.34, 0.22, 1.3, 0.08);
      K.e(S.lamp, 1.0); K.box(0, 2.6, 0.39, 0.12, 1.15, 0.03, { b: 0 });
      B.halo(0, 2.6, 0.55, 1.1, S.lamp, 0.18); B.light(0, 2.6, 1.3, S.lamp, B.lampK, 7);
    },
    features: [
      { w: 3.4, top: 3.9, win: 1, fn: (B, S, c) => {
        const K = B.K, w = Math.min(3.4, c.w - 0.6), h = c.H - 2.65, y = 1.55;
        K.m(0x5a6478, F.metal); K.wb(0, y - 0.1, y + h + 0.1, w + 0.2, 0.08);
        B.decal(B.art('city' + (c.i % 2), 384, 224, art.VIEW[S.view] || art.VIEW.city), 0, y + h / 2, 0.085, w, h, 2, 1.1);
        K.m(0x5a6478, F.metal); for (const s of [-1, 1]) K.box((s * w) / 6, y + h / 2, 0.11, 0.06, h, 0.05, { b: 0 });
        K.m(0xe8ecf0); for (let i = 0; i < 5; i++) K.rbox(0, y + h - 0.06 - i * 0.09, 0.16, w, 0.07, 0.01, 0.6, 0, 0, { b: 0 });
        B.sun(0, y, w, h, S.sun, 0.12, { len: 4 }); B.light(0, y + 1, 1.5, 0xd0e4ff, 0.4, 6);
      } },
      { w: 2.8, top: 3.2, fn: (B) => { picture(B, 'wb', art.whiteboard, 0, 2.3, 2.3, 1.3, 0xb8c0cc, { fx: F.metal, t: 0.05, px: 384 }); B.K.m(0xb8c0cc, F.metal); B.K.box(0, 1.6, 0.1, 1.6, 0.04, 0.14); } },
      { w: 3.4, top: 3.9, win: 1, fn: (B, S, c) => DRESS.office.features[0].fn(B, S, c) },
      { w: 2.6, top: 3.2, fn: (B, S, c) => { B.K.m(0x22262e, F.gloss); B.K.wb(0, 1.7, 3.1, 2.4, 0.1); B.decal(B.art('omon' + (c.i % 2), 256, 144, art.monitor(c.i % 2 ? 1 : 0, '#50b8ff')), 0, 2.4, 0.105, 2.26, 1.27, 1, 1.2); B.light(0, 2.4, 1, 0x60b0ff, 0.4, 4); } },
      { w: 2.6, top: 3.4, deep: 1, fn: (B, S, c) => {
        const K = B.K;
        for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.75; K.m(0xa8b0c0, F.metal); K.wb(x, 0, 1.4, 0.72, 0.45, { ao: 0.2 }); for (let k = 0; k < 3; k++) { K.m(0xc0c8d4, F.gloss); K.wb(x, 0.1 + k * 0.43, 0.48 + k * 0.43, 0.64, 0.02, { z: 0.45, b: 0.005 }); K.m(0x404858); K.box(x, 0.36 + k * 0.43, 0.48, 0.2, 0.03, 0.03, { b: 0 }); } }
        furn.paperStack(K, -0.7, 1.4, 0.22, 5); furn.smallPlant(K, 0.7, 1.4, 0.22, 0.9, null, WHITE);
        picture(B, 'abs' + (c.i % 2), art.abstract(S.accent, S.accent2, c.i % 2), 0, 2.65, 1.6, 1.0, 0x30343c, { t: 0.05 });
      } },
      { w: 2.2, top: 3.4, fn: (B, S, c) => { picture(B, 'abs' + ((c.i + 1) % 2), art.abstract(S.accent, S.accent2, (c.i + 1) % 2), -0.3, 2.4, 1.1, 1.4, 0x30343c, { t: 0.05 }); clockAt(B, 0.85, 2.9, 0.25, 0x30343c); } },
    ],
    hero(B, S, c) {
      const K = B.K, w = Math.min(c.w, 6);
      K.m(0x8a6a50, F.wains, 'wood'); K.wb(0, 0, c.H - 0.3, w, 0.1);
      const r = B.art('logo' + c.label, 768, 192, art.logo(S.accent, S.accent2, (c.label || 'OFFICE').toUpperCase()));
      K.m(0xc8d0dc, F.metal); K.wb(0, 1.95, 3.25, 4.8, 0.08, { z: 0.1 }); B.decal(r, 0, 2.6, 0.185, 4.64, 1.16, 1, 1.0);
      B.light(0, 3, 2, S.lamp, 0.6, 8);
    },
    corner: (B) => plant(B, 0, 0, B.pick(['ficus', 'monstera']), 1.1, WHITE, 2),
  },

  mansion: {
    wains: 1.4,
    trim: (S) => [[0, 0.28, 0.12, S.trim, 0, 'wood'], [1.38, 1.5, 0.14, S.trim, F.gloss, 'wood'], [1.5, 1.53, 0.1, S.accent2, F.metal], [-0.75, -0.7, 0.06, S.accent2, F.metal], [-0.5, -0.35, 0.12, S.trim, 0, 'wood'], [-0.35, 0, 0.26, S.trim, 0, 'wood']],
    panels: (S) => [0.4, 1.25, 1.1, mul(S.wains, 1.25)],
    post(B, S, H) {
      const K = B.K; K.m(S.trim, 0, 'wood'); K.wb(0, 0, H, 0.42, 0.2, { ao: 0.2 }); K.wb(0, 0, 0.5, 0.54, 0.26); K.wb(0, H - 0.7, H - 0.35, 0.58, 0.3);
      K.m(S.accent2, F.metal); K.wb(0, H - 0.78, H - 0.72, 0.46, 0.22, { b: 0 }); for (const s of [-0.1, 0.1]) K.box(s, (H + 0.8) / 2, 0.205, 0.025, H - 2.6, 0.01, { b: 0 });
    },
    lamp: (B, S) => candelabra(B, S, 0, 2.4, 0.2),
    features: [
      { w: 3, top: 4.4, win: 1, fn: (B, S, c) => {
        windowAt(B, S, 0, 1.8, 1.6, c.H - 2.9, { shape: 'arch', frame: S.trim, kind: 'dusk', bars: [2, 3], gain: 1.35, sunK: 0.2, len: 4.5, i: c.i, curtain: S.accent });
        B.K.m(mul(S.accent, 0.8), F.velvet, 'cloth'); B.K.box(0, c.H - 0.85, 0.3, 2.9, 0.35, 0.16, { b: 0.05 });
        B.K.m(S.accent2, F.metal); B.K.box(0, c.H - 1.03, 0.38, 2.9, 0.04, 0.02, { b: 0 });
      } },
      { w: 2.2, top: 4, fn: (B, S, c) => { const k = c.i % 4; B.K.push(0, 2.9, 0, 0, 0, k === 3 ? 0.08 : 0); B.T.push(0, 2.9, 0, 0, 0, k === 3 ? 0.08 : 0); picture(B, 'portrait' + k, art.portrait(k), 0, 0, 1.2, 1.55, S.accent2, { fx: F.metal, t: 0.14 }); B.K.pop(); B.T.pop(); } },
      { w: 3, top: 3.8, deep: 1, fn: (B, S) => shelfBooks(B, 0, 2.6, 3.4, S.trim, [0x6a2a2a, 0x2a3a5a, 0x3a4a30, 0x5a4030, 0x4a3050, 0x7a6a50]) },
      { w: 2.8, top: 4.4, win: 1, fn: (B, S, c) => {
        windowAt(B, S, 0, 1.8, 1.6, c.H - 2.9, { shape: 'arch', frame: S.trim, kind: 'dusk', bars: [2, 3], gain: 1.2, sunK: 0.16, len: 4.5, i: c.i });
        B.K.m(0x6a5040, 0, 'planks'); B.K.rbox(0, 2.4, 0.18, 2.1, 0.24, 0.05, 0, 0, 0.25); B.K.rbox(0, 3.0, 0.22, 2.1, 0.22, 0.05, 0, 0, -0.3);
      } },
      { w: 2.2, top: 4.2, fn: (B, S, c) => { B.cloth(B.art('tap', 192, 320, art.tapestry(S.accent, S.accent2)), 0, c.H - 1.0, 0.12, 1.6, 2.7, { sway: 0.015, tail: 0.2 }); B.K.m(S.accent2, F.metal); B.K.rod([-0.95, c.H - 1.0, 0.12], [0.95, c.H - 1.0, 0.12], 0.04, 0.04, 6, { bottom: true }); } },
      { w: 2.4, top: 4, deep: 1, fn: (B, S) => {
        B.K.push(0, 0, 0.25); furn.cabinet(B.K, 2.0, 1.0, 0.46, S.wains, { n: 3 }); B.K.pop();
        for (const s of [-0.7, 0.7]) { B.K.m(BRASS, F.metal); B.K.cyl(s, 1.0, 0.25, 0.08, 0.03, 0.25, 8); candle(B, s, 1.25, 0.25, 0.25); B.halo(s, 1.6, 0.3, 0.6, 0xffa040, 0.35, { flicker: 1 }); }
        furn.vase(B.K, 0, 1.0, 0.25, 1.4, 0x6a7a90); B.light(0, 1.8, 1, S.lamp, B.lampK * 0.8, 6);
        clockAt(B, 0, 2.9, 0.42, S.trim);
      } },
    ],
    hero(B, S, c) {
      const K = B.K;
      K.m(mul(S.wall, 0.8), F.brick); K.wb(0, 0, c.H, 3.4, 0.3);
      K.m(0x8a8078, 0, 'stone'); K.wb(0, 0, 1.9, 3.6, 0.5, { b: 0.05 });
      K.m(0x120c0c); K.extrude(archPts(2.0, 1.5, 0.5, 8), 0.4, 0.51, { back: false, b: 0 });
      K.m(S.trim, F.gloss, 'wood'); K.wb(0, 1.9, 2.08, 4.0, 0.65);
      K.m(0x3a2418, 0, 'wood'); K.rod([-0.6, 0.15, 0.56], [0.6, 0.2, 0.6], 0.1, 0.1, 6, { bottom: true });
      K.e(0xff7020, 1, F.flame); for (let i = -2; i <= 2; i++) { K.push(i * 0.25, 0.15, 0.56, 0, 0, 0, [1, 1, 0.3]); K.lathe(0, 0, 0, [[0.2, 0], [0.2, 0.2], [0, 0.9 - Math.abs(i) * 0.2]], 6, { crease: 0 }); K.pop(); }
      B.halo(0, 0.7, 0.9, 2.2, 0xff8030, 0.4, { flicker: 1 }); B.light(0, 1.2, 1.8, 0xff9040, B.lampK * 2, 11);
      picture(B, 'portrait9', art.portrait(1), 0, 3.3, 1.5, 1.7, S.accent2, { fx: F.metal, t: 0.15, z: 0.3 });
      for (const s of [-1.6, 1.6]) candle(B, s, 2.08, 0.5, 0.3);
    },
    web: (B, S, H) => web(B, 0, H - 0.4, 1.3),
    corner(B, S) { const K = B.K; K.m(0x6a6470, F.marble); K.cyl(0, 0, 0, 0.3, 0.25, 1.1, 10); K.cyl(0, 1.1, 0, 0.34, 0.34, 0.1, 10); furn.vase(K, 0, 1.2, 0, 1.8, 0x8a6a50); },
  },
};

function shoji(B, S, c) {
  const K = B.K, w = 2.6, h = 2.2, y = 1.7;
  K.m(0x4a3428, 0, 'wood'); K.wb(0, y - 0.12, y + h + 0.12, w + 0.24, 0.08);
  K.e(0xfff0d0, 0.85, F.soft); K.wb(0, y, y + h, w, 0.01, { z: 0.08, b: 0 });
  K.m(0x4a3428, 0, 'wood');
  for (let i = 1; i < 6; i++) K.box(-w / 2 + (i * w) / 6, y + h / 2, 0.11, i === 3 ? 0.08 : 0.035, h, 0.04, { b: 0 });
  for (let i = 1; i < 5; i++) K.box(0, y + (i * h) / 5, 0.11, w, 0.035, 0.04, { b: 0 });
  B.sun(0, y, w, h, S.sun, 0.12); B.light(0, y + 1, 1.3, 0xffe0b0, 0.5 * B.lampK + 0.2, 6);
}

function wheel(K, x, y, z, r) {
  K.m(0x8a5434, F.gloss, 'wood'); K.torus(x, y, z, r, r * 0.1, 24, 6);
  K.m(BRASS, F.metal); K.disc(x, y, 0, r * 0.25, z + 0.06, 12);
  K.m(0xa8703e, 0, 'wood');
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a); K.rod([x, y, z], [x + c * r * 1.35, y + s * r * 1.35, z], 0.035, 0.03, 5); K.ball(x + c * r * 1.38, y + s * r * 1.38, z, 0.05); }
}
