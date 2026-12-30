import { mul, curve, sag } from '../../../../../hd/town/kit.js';
import { tuft, flower, leaf } from '../../../../../hd/town/parts.js';
import { hring, disc, rock } from '../../../../../hd/world/civic/common.js';
import { cushion, vase, teapot, wicker, candle } from '../../../../../hd/rooms/cozy/furn.js';
import { FX, C, HP, TAU, seg, count, timber, gold, iron, lacquer, cloth, stand } from './kit.js';
import * as art from './art.js';

// Training gear and furnishings. Each piece stands at the origin facing +Z.
export { candle, cushion };

// ---------- hanging things ----------
/** Hanging scroll centered at (x, y) on a wall at z. */
export function kakejiku(D, key, paint, x, y, z, w, h, o = {}) {
  const K = o.kit || D.S;
  D.art(key, paint, x, y, z + 0.03, w, h, { px: o.px ?? 320, fx: o.fx ?? 9 });
  lacquer(K, C.beamD);
  K.rod([x - w / 2 - 0.06, y - h / 2, z + 0.04], [x + w / 2 + 0.06, y - h / 2, z + 0.04], 0.035 * (o.s || 1), undefined, 8);
  K.box(x, y + h / 2, z + 0.03, w + 0.02, 0.04, 0.04, { b: 0 });
  K.mat(0xe8dcc0, 'plain', FX.gloss);
  for (const s of [-1, 1]) K.rod([x + s * (w / 2 + 0.05), y - h / 2, z + 0.04], [x + s * (w / 2 + 0.13), y - h / 2, z + 0.04], 0.045 * (o.s || 1), undefined, 8);
  K.mat(0x5a3a50, 'plain');
  for (const s of [-1, 1]) K.rod([x + s * w * 0.35, y + h / 2, z + 0.03], [x, y + h / 2 + 0.3, z + 0.02], 0.01, 0.01, 3, { top: false });
}

const BANNERS = {
  red: art.banner('#9a3428', '#ecd8b0', ['bu', 'michi']),
  indigo: art.banner('#34406a', '#e6dcc4', ['kara', 'te']),
  ochre: art.banner('#a8742e', '#3a2418', ['chikara', 'ten'], 'tomoe'),
  black: art.banner('#3a3034', '#d8b060', ['shinobu', 'shu']),
  green: art.banner('#4a5e44', '#e8dcc0', ['wa', 'shi'], 'tomoe'),
  lee: art.banner('#7a4e2a', '#f0cc84', ['chikara'], 'foot'),
  chan: art.banner('#8e2c2c', '#f4dcc0', ['hi'], 'fist'),
};

/** Cloth banner hanging from a rod at (x, top, z), with a swallowtail hem. */
export function banner(D, kind, x, top, z, w, h, o = {}) {
  const K = o.kit || D.S, amp = o.amp ?? 0.12, ph = K.R(), notch = o.notch ?? 0.12;
  D.cloth('ban-' + kind, BANNERS[kind], w / h, seg(6, 4), seg(12, 6), (u, v) => {
    const d = 1 - v, cut = notch * (1 - Math.abs(u * 2 - 1)) * Math.max(0, 1 - v * 4);
    const f = Math.sin(u * 9 + ph * 6) * 0.025 * (0.3 + d);
    return [x + (u - 0.5) * w, top - d * h + cut * h, z + f, 0.9 + f * 4];
  }, { px: o.px ?? 384, fx: o.fade ? 10 : 4, sway: (a, b) => Math.pow(Math.max(0, (top - b) / h), 1.6) * amp, phase: ph });
  timber(K, C.beamD); K.rod([x - w / 2 - 0.12, top, z], [x + w / 2 + 0.12, top, z], 0.035, 0.035, 6, { bottom: true });
  gold(K); for (const s of [-1, 1]) K.ball(x + s * (w / 2 + 0.14), top, z, 0.06, 0.06, 0.06, 6, 4);
  if (o.hang) { K.mat(C.rope, 'rope'); for (const s of [-1, 1]) K.rod([x + s * w * 0.35, top, z], [x + s * w * 0.35, top + o.hang, z], 0.015, 0.015, 4, { top: false }); }
}

/** Round paper lantern centered at (x, y, z). */
export function chochin(D, x, y, z, s = 1, col = 0xffa860, o = {}) {
  const K = o.kit || D.S, n = seg(12, 8), prof = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10, r = 0.13 + 0.17 * Math.sin(t * Math.PI) ** 0.7; prof.push([r * s * (i % 2 ? 1.03 : 0.98), (t - 0.5) * 0.62 * s, 0.75 + 0.35 * Math.sin(t * Math.PI)]); }
  K.mat(mul(col, 0.85), 'plain', FX.lamp); K.lathe(x, y, z, prof, n, { crease: 0 });
  lacquer(K); K.cyl(x, y + 0.29 * s, z, 0.15 * s, 0.14 * s, 0.07 * s, n); K.cyl(x, y - 0.36 * s, z, 0.14 * s, 0.15 * s, 0.07 * s, n, { bottom: true });
  if (o.cord) { K.mat(0x2a2020); K.rod([x, y + 0.35 * s, z], [x, y + 0.35 * s + o.cord, z], 0.012, 0.012, 3, { top: false }); }
  D.glow(x, y, z, col, 1.1 * s, o.k ?? 0.3);
}

/** Square floor lantern. */
export function andon(D, h = 1.1, o = {}) {
  const { K } = D, w = 0.36;
  timber(K, C.beamD);
  for (const a of [-1, 1]) for (const b of [-1, 1]) stand(K, a * w / 2, 0, b * w / 2, 0.04, h + 0.05, 0.04, { b: 0.008 });
  const y0 = h * 0.3;
  K.box(0, y0, 0, w + 0.04, 0.04, w + 0.04, { b: 0.01 }); K.box(0, h, 0, w + 0.04, 0.04, w + 0.04, { b: 0.01 });
  for (let i = 1; i < 3; i++) K.box(0, y0 + ((h - y0) * i) / 3, 0, w + 0.01, 0.018, w + 0.01, { b: 0 });
  K.mat(mul(0xffb868, 0.9), 'plain', FX.lamp); K.box(0, (y0 + h) / 2, 0, w - 0.02, h - y0, w - 0.02, { b: 0 });
  D.glow(0, (y0 + h) / 2, 0, 0xffa850, 1.0, 0.32);
  if (o.light) D.lamp(0, h * 0.8, 0.3, 0xffa050, o.light, o.k ?? 0.7);
}

// ---------- drums ----------
function drumBody(D, r, len, col = C.wood) {
  const { K } = D, n = seg(24, 14), prof = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; prof.push([r * (1 + 0.16 * Math.sin(t * Math.PI)), (t - 0.5) * len, 0.85 + 0.2 * Math.sin(t * Math.PI)]); }
  K.mat(col, 'wood', FX.lacquer); K.lathe(0, 0, 0, prof, n, { crease: 0 });
  for (const s of [-1, 1]) {
    D.at(0, (s * len) / 2, 0, 0, () => {
    K.mat(0xc8a878, 'plain'); K.lathe(0, -0.1 * r - 0.03, 0, [[r * 1.07, 0], [r * 1.06, 0.1 * r + 0.02], [r * 1.0, 0.1 * r + 0.04]], n);
    D.at(0, 0.012, 0, 0, () => D.art('drum', art.drumHead, 0, 0, 0, r * 2.02, r * 2.02, { round: true, px: 256, fx: 9 }), -HP);
    K.mat(0x2a2428, 'plain', FX.metal);
    const m = count(22);
    for (let i = 0; i < m; i++) { const a = (i / m) * TAU; K.ball(Math.cos(a) * r * 1.07, -0.06 * r - 0.02, Math.sin(a) * r * 1.07, 0.025 + r * 0.02, 0.025 + r * 0.02, 0.025 + r * 0.02, 5, 3); }
    }, s > 0 ? 0 : Math.PI);
  }
  gold(K);
  for (const s of [-1, 1]) { K.push(s * r * 1.16, 0, 0, HP); K.torus(0, 0, 0.03, r * 0.16, r * 0.035, 10, 4); disc(K, 0, 0, -0.02, r * 0.12, 0.04, 8); K.pop(); }
}

/** Great taiko on a crossed stand, head toward +Z and tilted up. */
export function taiko(D, r = 0.7) {
  const { K } = D, y = r * 1.75, len = r * 1.5, tilt = 0.35;
  timber(K, C.beamD);
  for (const s of [-1, 1]) {
    const x = s * r * 0.75;
    K.beam([x, 0, -r * 0.9], [x, y * 0.95, r * 0.75], 0.12, 0.14);
    K.beam([x, 0, r * 0.9], [x, y * 1.05, -r * 0.8], 0.12, 0.14);
    stand(K, x, 0, 0, 0.16, 0.1, r * 2.1);
  }
  K.box(0, y * 0.5, 0, r * 1.7, 0.12, 0.12); K.box(0, 0.12, -r * 0.8, r * 1.7, 0.1, 0.1); K.box(0, 0.12, r * 0.8, r * 1.7, 0.1, 0.1);
  D.at(0, y, 0, 0, () => drumBody(D, r, len, 0x8a4a2a), HP - tilt);
  // sticks resting on the stand
  K.mat(C.woodP, 'wood');
  for (const s of [-1, 1]) K.rod([s * r * 0.85 + 0.02, 0.05, r * 0.95], [s * r * 0.95, 0.75, r * 0.55], 0.03, 0.025, 6);
  cloth(K, C.red); K.tube(sag([-r * 0.75, y * 0.5, 0.08], [r * 0.75, y * 0.5, 0.08], 0.18, 8), 0.03, 5);
}

/** Smaller drum lying face up on four legs. */
export function smallTaiko(D, r = 0.38) {
  const { K } = D, y = 0.75;
  timber(K, C.beamD);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; K.beam([Math.cos(a) * r * 1.2, 0, Math.sin(a) * r * 1.2], [Math.cos(a) * r * 0.7, y, Math.sin(a) * r * 0.7], 0.07); }
  hring(K, 0, y - 0.2, 0, r * 0.85, 0.04, 12, 4);
  D.at(0, y, 0, 0, () => drumBody(D, r, r * 1.3, 0x9a3a28), 0.3);
  K.mat(C.woodP, 'wood'); K.rod([-0.2, y + r * 0.75, 0.05], [0.25, y + r * 0.72, 0.12], 0.022, 0.02, 5); K.rod([-0.15, y + r * 0.78, -0.05], [0.28, y + r * 0.76, 0.0], 0.022, 0.02, 5);
}

// ---------- weapons ----------
function bo(K, h = 2.1, col = C.woodL) { K.mat(K.vary(col, 0.1), 'wood', FX.gloss); K.cyl(0, 0, 0, 0.028, 0.024, h, 6, { b: 0 }); }
function bokken(K, h = 1.3) {
  K.mat(0x6a3a28, 'wood', FX.gloss); K.tube(curve([[0, 0, 0], [0.01, h * 0.5, 0], [0.06, h, 0]], 5), (t) => 0.026 - t * 0.008, 5, { cap: true });
  lacquer(K); K.cyl(0.005, h * 0.26, 0, 0.06, 0.06, 0.02, 8, { bottom: true });
  cloth(K, 0x3a3040); K.cyl(0, 0.02, 0, 0.03, 0.03, h * 0.22, 6, { b: 0 });
}
function spear(K, h = 2.5) {
  lacquer(K, 0x6a2420); K.cyl(0, 0, 0, 0.026, 0.022, h - 0.4, 6, { b: 0 });
  K.mat(0xc8ccd4, 'plain', FX.metal); K.push(0, h - 0.4, 0); K.extrude([[-0.03, 0], [0.03, 0], [0.05, 0.15], [0, 0.42], [-0.05, 0.15]], -0.01, 0.01, { b: 0.008 }); K.pop();
  cloth(K, 0xc83a2a); K.lathe(0, h - 0.62, 0, [[0.07, 0], [0.05, 0.12], [0.03, 0.2]], 7);
}
function naginata(K, h = 2.5) {
  lacquer(K); K.cyl(0, 0, 0, 0.028, 0.025, h - 0.6, 6, { b: 0 });
  gold(K); K.cyl(0, h - 0.66, 0, 0.04, 0.04, 0.08, 6);
  K.mat(0xc8ccd4, 'plain', FX.metal); K.push(0, h - 0.6, 0); K.extrude([[-0.03, 0], [0.03, 0], [0.07, 0.3], [0.16, 0.62], [0.04, 0.45], [-0.02, 0.2]], -0.01, 0.01, { b: 0.008 }); K.pop();
}
function tonfa(K) { K.mat(0x7a4a2c, 'wood', FX.gloss); K.box(0, 0, 0, 0.05, 0.6, 0.05, { b: 0.015 }); K.rod([0, 0.15, 0], [0, 0.15, 0.14], 0.022, 0.022, 5); }

/** Standing rack of staves, spears and wooden swords. */
export function weaponRack(D, w = 2.6) {
  const { K } = D;
  timber(K, C.beamD);
  stand(K, 0, 0, 0, w + 0.2, 0.14, 0.5, { ao: 0.3 });
  for (const s of [-1, 1]) { stand(K, (s * w) / 2, 0, -0.1, 0.12, 1.9, 0.12); K.beam([(s * w) / 2, 0.1, 0.22], [(s * w) / 2, 0.7, -0.08], 0.07); }
  K.box(0, 1.5, -0.1, w + 0.4, 0.12, 0.1); K.box(0, 1.85, -0.1, w + 0.5, 0.1, 0.14); K.box(0, 0.7, -0.1, w, 0.08, 0.08);
  const kinds = [bo, spear, bo, naginata, bo, bokken, spear, bo, naginata, bo];
  const n = Math.floor(w / 0.26);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.2 + (i * (w - 0.4)) / (n - 1);
    timber(K, C.beam); K.box(x + 0.1, 1.5, 0, 0.04, 0.05, 0.2, { b: 0 });
    if (i === 4) continue; // one is out being used
    K.push(x, 0.14, 0.1, K.rnd(-0.5, 0.5), -0.08, K.rnd(-0.03, 0.03));
    const f = kinds[i % kinds.length];
    if (f === bokken) { bo(K, 1.7, 0x8a5a3a); } else f(K, f === bo ? K.rnd(2, 2.3) : 2.6);
    K.pop();
  }
  for (const s of [-1, 1]) { K.push(s * (w / 2 + 0.1), 1.2, 0.02, s * HP); tonfa(K); K.pop(); }
  // nunchaku over the end post
  K.mat(0x5a3020, 'wood', FX.gloss); K.rod([-w / 2 - 0.02, 1.75, 0.05], [-w / 2 + 0.05, 1.4, 0.12], 0.025, 0.025, 5); K.rod([-w / 2 + 0.2, 1.75, 0.05], [-w / 2 + 0.22, 1.4, 0.12], 0.025, 0.025, 5);
}

/** Wall-mounted horizontal rack of wooden swords. */
export function swordWall(D, x, y, z, w = 1.8) {
  const { S: K } = D;
  timber(K, C.beamD); K.box(x, y, z + 0.03, w, 1.3, 0.06);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) K.box(x + s * w * 0.32, y - 0.48 + i * 0.3, z + 0.12, 0.06, 0.05, 0.18, { b: 0.01 });
  for (let i = 0; i < 4; i++) { K.push(x - 0.7, y - 0.42 + i * 0.3, z + 0.14, 0, 0, -HP + (i % 2) * 0.02); bokken(K, 1.4); K.pop(); }
}

// ---------- striking gear ----------
function bag(K, drop, len, r, col, patch) {
  const n = seg(16, 10), y0 = -drop - len;
  iron(K);
  K.rod([0, 0, 0], [0, -drop + 0.35, 0], 0.018, 0.018, 4, { top: false });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; K.rod([0, -drop + 0.35, 0], [Math.cos(a) * r * 0.85, -drop - 0.02, Math.sin(a) * r * 0.85], 0.012, 0.012, 3, { top: false }); }
  K.mat(col, 'cloth', FX.gloss);
  K.lathe(0, y0, 0, [[0, 0, 0.7], [r * 0.7, 0.02, 0.75], [r * 0.97, 0.1, 0.85], [r * 1.03, len * 0.3], [r * 0.96, len * 0.55, 1.05], [r, len * 0.85], [r * 0.95, len - 0.04], [r * 0.7, len], [0, len]], n, { crease: 0.3 });
  K.mat(mul(col, 0.55), 'plain', FX.gloss);
  for (const t of [0.1, 0.86]) K.lathe(0, y0 + len * t, 0, [[r * 1.02, 0], [r * 1.05, 0.02], [r * 1.05, 0.1], [r * 1.0, 0.12]], n);
  // tape and a stitched patch over the worn middle
  K.mat(0xd8ccb0, 'cloth'); K.push(0, y0 + len * 0.5, 0, 0, 0.08); K.lathe(0, 0, 0, [[r * 1.0, 0], [r * 1.01, 0.07]], n); K.pop();
  K.mat(patch, 'cloth'); K.lathe(0, y0 + len * 0.28, 0, [[r * 1.045, 0], [r * 1.02, 0.22]], 4, { a0: 1.1, arc: 0.9 });
}

/** Timber gallows holding swinging heavy bags. */
export function bagFrame(D, n = 2, cols = [C.leather, 0x8a3a30, 0x6a5a48]) {
  const { K } = D, gap = 1.5, w = n * gap + 0.3, H = 3.1;
  timber(K, C.beam);
  for (const s of [-1, 1]) {
    stand(K, (s * w) / 2, 0, 0, 0.18, H, 0.18, { ao: 0.3 });
    stand(K, (s * w) / 2, 0, 0, 0.2, 0.14, 1.3);
    for (const d of [-1, 1]) K.beam([(s * w) / 2, 0.1, d * 0.55], [(s * w) / 2, 0.9, 0], 0.1);
    K.beam([(s * w) / 2, H - 0.6, 0], [s * (w / 2 - 0.5), H - 0.05, 0], 0.09);
  }
  K.box(0, H, 0, w + 0.6, 0.22, 0.2);
  iron(K); for (const s of [-1, 1]) K.box((s * w) / 2, H - 0.2, 0, 0.21, 0.08, 0.21, { b: 0.01 });
  for (let i = 0; i < n; i++) {
    K.push(-((n - 1) * gap) / 2 + i * gap, H - 0.1, 0, i * 1.3);
    D.swing(0, () => bag(K, 0.75 + (i % 2) * 0.1, 1.45, 0.3, cols[i % cols.length], i % 2 ? 0xb08a60 : 0x5a4030));
    K.pop();
  }
}

/** Wing-chun style wooden dummy. */
export function dummy(D, s = 1) {
  const { K } = D;
  K.push(0, 0, 0, 0, 0, 0, s);
  timber(K, C.beamD);
  stand(K, 0, 0, 0, 1.0, 0.1, 0.22); stand(K, 0, 0, 0, 0.22, 0.1, 1.0);
  for (let i = 0; i < 4; i++) { K.push(0, 0, 0, i * HP); K.beam([0.4, 0.08, 0], [0.1, 0.45, 0], 0.07); K.pop(); }
  K.mat(K.vary(0x8a5a38, 0.08), 'wood', FX.gloss);
  K.lathe(0, 0.1, 0, [[0.17, 0, 0.8], [0.18, 0.5], [0.17, 1.0, 1.1], [0.18, 1.75], [0.15, 1.85], [0, 1.88]], seg(14, 10));
  K.mat(0xd8a870, 'wood', FX.gloss);
  for (const d of [-1, 1]) { K.rod([d * 0.08, 1.48, 0.1], [d * 0.36, 1.56, 0.66], 0.06, 0.045, 7); K.ball(d * 0.36, 1.56, 0.66, 0.046, 0.046, 0.046, 6, 4); }
  K.rod([0, 1.22, 0.1], [0, 1.26, 0.72], 0.062, 0.046, 7); K.ball(0, 1.26, 0.72, 0.047, 0.047, 0.047, 6, 4);
  K.tube([[0.05, 0.85, 0.1], [0.25, 0.78, 0.42], [0.36, 0.6, 0.5], [0.42, 0.18, 0.52]], 0.065, 7, { cap: true });
  // rope wrapping and a headband
  K.mat(C.rope, 'rope'); for (const y of [1.02, 1.07, 1.62, 1.67]) K.lathe(0, y, 0, [[0.185, 0], [0.2, 0.025], [0.185, 0.05]], 12);
  cloth(K, C.red); K.lathe(0, 1.74, 0, [[0.19, 0], [0.19, 0.08]], 12);
  K.sway = 0.03; K.rbox(0.12, 1.66, -0.2, 0.05, 0.24, 0.015, 0.3, 0.5, 0.3, { b: 0 }); K.rbox(0.05, 1.64, -0.22, 0.05, 0.26, 0.015, 0.2, 0.2, 0.1, { b: 0 }); K.sway = 0;
  K.pop();
}

/** Straw-padded striking post. */
export function makiwara(D) {
  const { K } = D;
  timber(K, C.beamD); stand(K, 0, 0, 0, 0.5, 0.16, 0.6, { ao: 0.3 });
  K.mat(C.woodL, 'wood'); K.push(0, 0.1, 0, HP);
  K.extrude([[-0.08, 0], [0.08, 0], [0.03, 1.55], [-0.01, 1.55]], -0.08, 0.08, { b: 0.01 }); K.pop();
  K.mat(C.straw, 'rope'); K.us = 2;
  for (let i = 0; i < 7; i++) K.box(0, 1.3 + i * 0.045, 0.02, 0.24, 0.045, 0.14, { b: 0.02 });
  K.mat(0x6a4a30, 'rope'); for (const y of [1.34, 1.55]) K.box(0, y, 0.02, 0.26, 0.025, 0.16, { b: 0 });
}

/** Straw training man on a post. */
export function strawMan(D) {
  const { K } = D;
  timber(K, C.beamD);
  stand(K, 0, 0, 0, 1.0, 0.1, 0.2); stand(K, 0, 0, 0, 0.2, 0.1, 1.0);
  K.cyl(0, 0.1, 0, 0.07, 0.06, 1, 6);
  K.mat(C.straw, 'thatch');
  K.lathe(0, 0.75, 0, [[0.3, 0, 0.7], [0.24, 0.2], [0.22, 0.45], [0.28, 0.75], [0.27, 0.92], [0.12, 1.02]], 12, { crease: 0 });
  K.ball(0, 1.98, 0, 0.2, 0.23, 0.2, 10, 7);
  K.rod([-0.62, 1.58, 0], [0.62, 1.58, 0], 0.09, 0.09, 8, { bottom: true });
  K.mat(0xb89858, 'thatch');
  for (const s of [-1, 1]) K.rod([s * 0.6, 1.58, 0], [s * 0.78, 1.56, 0], 0.07, 0.13, 8);
  K.lathe(0, 0.62, 0, [[0.34, 0, 0.7], [0.26, 0.2]], 12);
  // a worn gi top and belt
  cloth(K, 0xd8ccb4); K.lathe(0, 1.05, 0, [[0.27, 0, 0.85], [0.245, 0.15], [0.3, 0.45], [0.29, 0.62], [0.14, 0.72]], 12, { crease: 0 });
  for (const s of [-1, 1]) K.rod([s * 0.2, 1.58, 0], [s * 0.45, 1.58, 0], 0.13, 0.14, 8);
  cloth(K, 0x6a4028); K.lathe(0, 1.17, 0, [[0.26, 0], [0.26, 0.08]], 12); K.box(0.05, 1.08, 0.26, 0.06, 0.25, 0.03, { b: 0 });
  K.mat(0x7a5a38, 'rope'); hring(K, 0, 1.78, 0, 0.13, 0.025, 10, 4);
  for (const s of [-1, 1]) { K.push(s * 0.6, 1.58, 0, HP); K.torus(0, 0, 0, 0.09, 0.022, 8, 4); K.pop(); }
  cloth(K, C.red); disc(K, 0, 1.45, 0.27, 0.1, 0.04, 12); cloth(K, C.linen); disc(K, 0, 1.45, 0.31, 0.05, 0.01, 10);
  cloth(K, C.indigo); K.lathe(0, 2.02, 0, [[0.21, 0], [0.2, 0.08]], 12);
}

// ---------- weights and clutter ----------
function stoneWeight(K, x, y, z, r) {
  K.mat(K.vary(0x8a8480, 0.1), 'stone'); K.lathe(x, y, z, [[r * 0.8, 0, 0.7], [r, r * 0.3], [r, r * 0.8], [r * 0.8, r * 1.05], [0, r * 1.1]], 10);
  K.mat(C.rope, 'rope'); K.torus(x, y + r * 1.1, z, r * 0.4, r * 0.1, 8, 4, Math.PI);
}
function kettle(K, x, y, z, r) {
  iron(K); K.ball(x, y + r * 0.9, z, r, r * 0.92, r, 10, 7); K.torus(x, y + r * 1.75, z, r * 0.55, r * 0.16, 10, 5, Math.PI);
}
/** Chi-ishi: a stone on a handle. */
function chiishi(K, x, z, lean) {
  K.push(x, 0, z, 0, lean);
  K.mat(0x8a8480, 'stone'); K.lathe(0, 0, 0, [[0.14, 0, 0.7], [0.17, 0.05], [0.16, 0.25], [0.12, 0.3], [0, 0.3]], 10);
  K.mat(C.woodL, 'wood'); K.cyl(0, 0.3, 0, 0.03, 0.025, 0.6, 6);
  K.pop();
}

export function weightRack(D, w = 2.2) {
  const { K } = D;
  timber(K, C.beam);
  for (const s of [-1, 1]) { stand(K, (s * w) / 2, 0, 0, 0.12, 0.95, 0.6, { ao: 0.3 }); }
  K.mat(C.wood, 'planks'); K.box(0, 0.25, 0.05, w, 0.08, 0.55); K.box(0, 0.75, -0.08, w, 0.08, 0.45);
  for (let i = 0; i < 5; i++) kettle(K, -w / 2 + 0.3 + (i * (w - 0.6)) / 4, 0.29, 0.08, 0.15 - i * 0.012);
  for (let i = 0; i < 4; i++) {
    const x = -w / 2 + 0.35 + (i * (w - 0.7)) / 3;
    K.push(x, 0.9, -0.08, 0.2 * (i - 1.5));
    K.mat(C.woodL, 'wood'); K.rod([-0.2, 0, 0], [0.2, 0, 0], 0.025, 0.025, 5);
    K.mat(0x7a7470, 'stone'); for (const s of [-1, 1]) K.rod([s * 0.1, 0, 0], [s * 0.2, 0, 0], 0.11, 0.11, 10, { bottom: true });
    K.pop();
  }
}

/** Loose weights gathered around the hidden find. */
export function weightPile(D) {
  const { K } = D;
  stoneWeight(K, 0, 0, 0, 0.32); stoneWeight(K, 0.6, 0, 0.15, 0.24); stoneWeight(K, 0.05, 0.36, 0, 0.2);
  kettle(K, -0.5, 0, 0.25, 0.17); kettle(K, 0.35, 0, 0.55, 0.13);
  chiishi(K, -0.45, -0.2, -0.25); chiishi(K, 0.95, -0.15, -0.2);
}

/** Stack of boards for breaking, some already split. */
export function boards(D) {
  const { K } = D;
  for (const s of [-1, 1]) { K.mat(0x8a847c, 'stone'); stand(K, s * 0.4, 0, 0, 0.25, 0.5, 0.4, { ao: 0.3 }); }
  for (let i = 0; i < 3; i++) { K.mat(K.vary(C.woodP, 0.06), 'wood'); K.box(0, 0.53 + i * 0.07, 0, 1.0, 0.04, 0.36, { b: 0.008 }); for (const s of [-1, 1]) K.box(s * 0.4, 0.565 + i * 0.07, 0, 0.1, 0.03, 0.3, { b: 0 }); }
  for (let i = 0; i < count(7); i++) {
    K.mat(K.vary(C.woodP, 0.1), 'wood');
    K.push(0.95 + K.rnd(-0.2, 0.2), 0.03 + i * 0.035, K.rnd(-0.1, 0.3), K.rnd(0, 3), -HP);
    K.extrude([[-0.25, -0.17], [0.2, -0.17], [0.28, -0.05], [0.18, 0.04], [0.26, 0.17], [-0.25, 0.17]], 0, 0.035, { b: 0 });
    K.pop();
  }
}

export function rolledMats(D) {
  const { K } = D;
  [[0, 0.2, 0], [0.42, 0.2, 0.05], [0.2, 0.55, 0]].forEach(([x, y, z], i) => {
    K.mat(K.vary(0xb8a060, 0.08), 'thatch'); K.rod([x, y, z - 0.8], [x, y, z + 0.8], 0.2, 0.2, 12, { bottom: true, b: 0.03 });
    cloth(K, i === 1 ? C.redD : C.indigo); for (const d of [-0.5, 0.5]) K.rod([x, y, z + d], [x, y, z + d + 0.06], 0.21, 0.21, 12, { b: 0 });
  });
}

export function bench(D, w = 2.2) {
  const { K } = D;
  timber(K, C.wood); K.box(0, 0.46, 0, w, 0.08, 0.5, { b: 0.02 });
  timber(K, C.beam); for (const s of [-1, 1]) stand(K, s * (w / 2 - 0.25), 0, 0, 0.1, 0.44, 0.42, { ao: 0.3 });
  K.box(0, 0.18, 0, w - 0.5, 0.06, 0.06);
}
export function foldedGi(K, x, y, z, n = 3, ry = 0) {
  K.push(x, y, z, ry);
  for (let i = 0; i < n; i++) { K.mat(K.vary(C.linen, 0.05), 'cloth', FX.velvet); K.box(K.rnd(-0.02, 0.02), 0.05 + i * 0.1, 0, 0.42, 0.1, 0.34, { b: 0.04 }); }
  cloth(K, [0x2a2428, 0x7a4a2a, C.red][Math.floor(K.R() * 3)]); K.box(0, n * 0.1 + 0.015, 0, 0.3, 0.04, 0.12, { b: 0.015 });
  K.pop();
}
export function towel(K, x, y, z, col = C.linen) {
  cloth(K, col); K.box(x, y + 0.015, z, 0.36, 0.03, 0.52, { b: 0.01 }); K.box(x, y - 0.14, z + 0.265, 0.36, 0.32, 0.025, { b: 0.01 });
  cloth(K, C.indigo); K.box(x, y - 0.24, z + 0.28, 0.365, 0.03, 0.01, { b: 0 });
}

/** Water tub with a ladle. */
export function waterTub(D) {
  const { K } = D, n = seg(16, 10);
  timber(K, C.beamD); stand(K, 0, 0, 0, 0.9, 0.3, 0.9, { ao: 0.3 });
  K.mat(0xb08050, 'boards'); K.lathe(0, 0.3, 0, [[0.36, 0, 0.75], [0.42, 0.7], [0.38, 0.7], [0.36, 0.55, 0.6]], n);
  K.mat(0x8a6a40, 'rope'); for (const y of [0.45, 0.8]) K.lathe(0, y, 0, [[0.385 + (y - 0.3) * 0.085, 0], [0.39 + (y - 0.3) * 0.085, 0.07]], n);
  K.mat(0x4a6a78, 'plain', FX.gloss); K.lathe(0, 0.88, 0, [[0.37, 0], [0, 0]], n);
  K.mat(C.woodL, 'planks'); K.push(0, 1.0, 0, 0.4); K.lathe(0, 0, 0, [[0.44, 0], [0.44, 0.04], [0, 0.04]], 10, { a0: 0, arc: Math.PI }); K.pop();
  K.mat(0xb8a060, 'wood'); K.cyl(0.1, 1.04, 0.15, 0.07, 0.07, 0.1, 8); K.rod([0.1, 1.1, 0.15], [0.6, 1.15, 0.3], 0.015, 0.015, 4);
}

function geta(K, x, y, z, ry, col) {
  K.push(x, y, z, ry);
  for (const s of [-1, 1]) {
    K.mat(C.woodL, 'wood'); K.box(s * 0.08, 0.08, 0, 0.12, 0.03, 0.28, { b: 0.01 });
    for (const d of [-0.07, 0.07]) K.box(s * 0.08, 0.035, d, 0.11, 0.07, 0.03, { b: 0 });
    cloth(K, col); K.beam([s * 0.08, 0.1, 0.09], [s * 0.08 - 0.05, 0.1, -0.02], 0.025, 0.025, { b: 0 }); K.beam([s * 0.08, 0.1, 0.09], [s * 0.08 + 0.05, 0.1, -0.02], 0.025, 0.025, { b: 0 });
  }
  K.pop();
}
export { geta };

/** Shoe cubbies, mostly empty these days. */
export function getabako(D, w = 2.4) {
  const { K } = D, h = 1.2, d = 0.45, cols = Math.round(w / 0.4), rows = 3;
  timber(K, C.beam); stand(K, 0, 0, -d / 2 + 0.02, w, h, 0.04);
  K.box(0, h + 0.03, 0, w + 0.1, 0.06, d + 0.06);
  for (let i = 0; i <= cols; i++) stand(K, -w / 2 + (i * w) / cols, 0, 0, 0.04, h, d, { b: 0.008 });
  timber(K, C.wood); for (let j = 0; j < rows; j++) K.box(0, 0.1 + (j * (h - 0.1)) / rows, 0, w, 0.04, d, { b: 0.008 });
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    if (K.R() < 0.6) continue;
    const x = -w / 2 + ((i + 0.5) * w) / cols, y = 0.12 + (j * (h - 0.1)) / rows;
    if (K.R() < 0.5) geta(K, x, y, 0.02, K.rnd(-0.1, 0.1), K.pick([C.red, C.indigo, 0x3a3030]));
    else { K.mat(K.pick([0xc84a3a, 0x4a6a9a, 0xe8e0d0, 0x5a8a5a]), 'cloth'); for (const s of [-1, 1]) K.ball(x + s * 0.07, y + 0.05, 0.03, 0.055, 0.055, 0.13, 7, 5); }
  }
}

/** Peg rail with belts and a hanging gi. */
export function beltRail(D, x, y, z, w = 2) {
  const { S: K } = D;
  timber(K, C.beamD); K.box(x, y, z + 0.03, w, 0.14, 0.06);
  const cols = [0xeee6d4, 0xd8b040, 0xd87830, 0x4a7a48, 0x3a5088, 0x6a4028, 0x242024];
  const n = Math.min(7, Math.floor(w / 0.28));
  for (let i = 0; i < n; i++) {
    const px = x - w / 2 + ((i + 0.5) * w) / n;
    timber(K, C.woodL); K.rod([px, y, z], [px, y + 0.04, z + 0.16], 0.022, 0.022, 5);
    cloth(K, cols[i]); K.box(px, y + 0.04, z + 0.09, 0.13, 0.06, 0.05, { b: 0.01 }); K.phase = i * 0.13; K.swayFn = (a, b) => Math.max(0, y - b) * 0.05;
    for (const s of [-1, 1]) K.grid(1, 4, (u, v) => [px + s * (0.03 + v * 0.03) + (u - 0.5) * 0.07, y + 0.03 - v * (0.8 + s * 0.08), z + 0.09 + s * 0.012], { two: true });
    K.swayFn = null; K.phase = 0;
  }
}

/** Old trophies in an open cabinet. */
export function trophy(K, x, y, z, s = 1, col = C.gold) {
  K.push(x, y, z, 0, 0, 0, s);
  lacquer(K); stand(K, 0, 0, 0, 0.22, 0.1, 0.22, { b: 0.015 });
  K.mat(col, 'plain', FX.gold);
  K.lathe(0, 0.1, 0, [[0.08, 0], [0.03, 0.05], [0.025, 0.14], [0.06, 0.17], [0.12, 0.26], [0.13, 0.38], [0.11, 0.38], [0, 0.28, 0.5]], 12);
  for (const d of [-1, 1]) { K.push(d * 0.12, 0.39, 0, 0, 0, -d * HP); K.torus(0, 0, 0, 0.06, 0.014, 8, 4, Math.PI); K.pop(); }
  K.pop();
}
export function trophyCase(D, w = 2.4) {
  const { K } = D, h = 2.1, d = 0.55;
  timber(K, C.beamD);
  stand(K, 0, 0, 0, w, 0.7, d, { ao: 0.3 });
  stand(K, 0, 0.7, -d / 2 + 0.03, w, h - 0.7, 0.06);
  for (const s of [-1, 1]) stand(K, (s * w) / 2, 0.7, 0, 0.08, h - 0.7, d);
  K.box(0, h, 0, w + 0.2, 0.12, d + 0.1); K.box(0, 1.4, -0.02, w, 0.05, d - 0.06);
  cloth(K, C.redD); K.box(0, 1.4, -d / 2 + 0.07, w - 0.1, h - 0.75, 0.02, { b: 0 });
  timber(K, C.wood); for (let i = 0; i < 3; i++) K.box(-w / 3 + (i * w) / 3, 0.36, d / 2, w / 3 - 0.1, 0.5, 0.03, { b: 0.01 });
  gold(K); for (let i = 0; i < 3; i++) K.ball(-w / 3 + (i * w) / 3, 0.45, d / 2 + 0.03, 0.03, 0.03, 0.03, 6, 4);
  trophy(K, 0, 0.7, 0, 1.35); trophy(K, -0.7, 0.7, 0, 1.0, 0xb8b8c0); trophy(K, 0.7, 0.7, 0.02, 0.95, 0xb87a48);
  trophy(K, -0.45, 1.425, 0, 0.9); trophy(K, 0.5, 1.425, 0, 0.8, 0xb8b8c0);
  // a fallen cup nobody has stood back up
  K.push(0.05, 1.55, 0.05, 0.3, 0, -1.45); trophy(K, 0, -0.1, 0, 0.7, 0xb87a48); K.pop();
  daruma(K, -0.95, 1.425, 0.05, 0.8);
}

export function daruma(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(0xb8322a, 'plain', FX.lacquer); K.ball(0, 0.17, 0, 0.16, 0.18, 0.15, 12, 8);
  K.mat(0xf0dcc0, 'plain'); K.ball(0, 0.21, 0.1, 0.1, 0.08, 0.06, 10, 6);
  K.mat(0xffffff); for (const d of [-1, 1]) K.ball(d * 0.04, 0.22, 0.155, 0.025, 0.025, 0.01, 6, 4);
  K.mat(0x1a1414); K.ball(-0.04, 0.22, 0.165, 0.013, 0.013, 0.006, 5, 3);
  for (const d of [-1, 1]) K.rbox(d * 0.045, 0.26, 0.15, 0.05, 0.012, 0.01, 0, 0, d * 0.3, { b: 0 });
  gold(K); K.box(0, 0.08, 0.135, 0.1, 0.03, 0.02, { b: 0 });
  K.pop();
}

/** Suit of old armor on a stand. */
export function armor(D) {
  const { K } = D;
  lacquer(K); stand(K, 0, 0, 0, 0.8, 0.45, 0.6, { ao: 0.3 });
  gold(K); K.box(0, 0.25, 0.305, 0.2, 0.14, 0.02, { b: 0 });
  const lace = 0x8a2e26, plate = 0x2e2a34;
  // skirt plates
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    for (let j = 0; j < 4; j++) { K.mat(j % 2 ? lace : plate, 'plain', FX.lacquer); K.lathe(0, 0.5 + j * 0.09, 0, [[0.42 - j * 0.035, 0], [0.39 - j * 0.035, 0.1]], 3, { a0: a + 0.05, arc: TAU / 7 - 0.1 }); }
  }
  for (let j = 0; j < 6; j++) { const r = 0.27 + Math.sin((j / 5) * 2.4) * 0.05; K.mat(j % 2 ? lace : plate, 'plain', FX.lacquer); K.push(0, 0.86 + j * 0.09, 0, 0, 0, 0, [1, 1, 0.75]); K.lathe(0, 0, 0, [[r, 0], [r + 0.01, 0.1]], 14); K.pop(); }
  K.mat(plate, 'plain', FX.lacquer); K.ball(0, 1.4, 0, 0.3, 0.1, 0.22, 12, 6);
  for (const s of [-1, 1]) {
    K.push(s * 0.36, 1.42, 0, 0, 0, s * 0.3);
    for (let j = 0; j < 5; j++) { K.mat(j % 2 ? lace : plate, 'plain', FX.lacquer); K.box(s * 0.03, -0.05 - j * 0.085, 0, 0.05, 0.09, 0.4, { b: 0.01 }); }
    K.pop();
    cloth(K, 0x3a3a50); K.rod([s * 0.36, 1.2, 0.02], [s * 0.3, 0.9, 0.25], 0.07, 0.06, 7);
  }
  // helmet
  K.mat(0x1e1a1e, 'plain', FX.lacquer); K.ball(0, 1.6, 0.02, 0.13, 0.15, 0.13, 10, 7);
  K.mat(plate, 'plain', FX.metal); K.lathe(0, 1.66, 0, [[0.17, 0], [0.16, 0.08], [0.1, 0.16], [0, 0.19]], 14);
  for (let j = 0; j < 3; j++) { K.mat(j % 2 ? lace : plate, 'plain', FX.lacquer); K.lathe(0, 1.62 - j * 0.07, 0, [[0.24 + j * 0.04, -0.06], [0.18 + j * 0.04, 0.02]], 12, { a0: HP + 0.8, arc: TAU - 1.6 }); }
  gold(K);
  for (const s of [-1, 1]) K.extrude([[0, 1.7], [s * 0.06, 1.72], [s * 0.26, 2.08], [s * 0.2, 2.1], [s * 0.02, 1.8]], 0.16, 0.18, { b: 0.005 });
  disc(K, 0, 1.76, 0.17, 0.05, 0.03, 10);
}

// ---------- quiet corners ----------
export function bonsai(K, x, y, z, s = 1, col = 0x4a7a3a) {
  K.push(x, y, z, K.R() * 3, 0, 0, s);
  K.mat(0x3a4a6a, 'plain', FX.gloss); K.lathe(0, 0, 0, [[0.2, 0], [0.28, 0.12], [0.3, 0.14], [0.26, 0.14]], 8, { crease: 0.9 });
  K.mat(0x5a6a30, 'leaf'); K.lathe(0, 0.12, 0, [[0.27, 0], [0, 0.04]], 8);
  K.mat(0x6a4a38, 'wood');
  K.tube(curve([[0, 0.12, 0], [0.12, 0.3, 0], [-0.08, 0.48, 0.02], [0.05, 0.68, 0]], 8), (t) => 0.06 - t * 0.035, 6);
  K.tube([[0.05, 0.36, 0], [0.3, 0.45, 0.05]], 0.025, 4); K.tube([[-0.06, 0.5, 0], [-0.28, 0.56, -0.05]], 0.02, 4);
  K.mat(col, 'leaf', FX.leaf);
  for (const [a, b, c, r] of [[0.05, 0.74, 0, 0.2], [0.32, 0.5, 0.05, 0.16], [-0.3, 0.6, -0.05, 0.15]]) { K.col(K.vary(col, 0.1)); tuft(K, a, b, c, r, r * 0.55, r * 0.9, count(16)); }
  K.pop();
}

export function ikebana(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  vase(K, 0, 0, 0, 1.3, 0x4a5a58);
  const br = [[[0, 0.4, 0], [0.05, 0.8, 0], [0.25, 1.15, 0], [0.3, 1.4, 0]], [[0, 0.4, 0], [-0.15, 0.7, 0.05], [-0.4, 0.9, 0.05]], [[0.02, 0.4, 0], [0.2, 0.6, 0.1], [0.4, 0.68, 0.1]]];
  for (const b of br) {
    const pts = curve(b, 8); K.mat(0x4a3028, 'wood'); K.tube(pts, (t) => 0.018 - t * 0.01, 4);
    for (let i = 3; i <= 8; i++) flower(K, pts[i][0] + K.rnd(-0.05, 0.05), pts[i][1] + K.rnd(-0.03, 0.05), pts[i][2] + 0.03, 0.06, K.pick([0xf4b8c0, 0xfbe4e4, 0xe88a9a]), [0, 0.4, 1]);
  }
  for (let i = 0; i < 5; i++) leaf(K, 0, 0.42, 0, i * 1.3, 0.4, 0.08, 1.2, 0.5, 0x4a7a3a, 0.01);
  K.pop();
}

/** Potted bamboo. */
export function bambooPot(D, h = 2.6) {
  const { K } = D;
  K.mat(0x4a4448, 'plain', FX.gloss); K.lathe(0, 0, 0, [[0.26, 0, 0.7], [0.36, 0.2], [0.38, 0.5], [0.4, 0.55], [0.34, 0.55], [0.33, 0.48]], 14);
  K.mat(0x6a645c, 'stone'); K.lathe(0, 0.5, 0, [[0.34, 0], [0, 0.04]], 10);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26, r = i ? 0.16 : 0;
    bamboo(K, Math.cos(a) * r, 0.5, Math.sin(a) * r, h * K.rnd(0.7, 1.05), 0.035, [Math.cos(a) * 0.25 * (i ? 1 : 0), Math.sin(a) * 0.25 * (i ? 1 : 0)]);
  }
}
export function bamboo(K, x, y, z, h, r, lean = [0, 0], col = 0x6a8a40) {
  const n = Math.max(3, Math.round(h / 0.5)), at = (t) => [x + lean[0] * t * t, y + h * t, z + lean[1] * t * t];
  K.phase = K.R();
  const c = K.vary(col, 0.12);
  for (let i = 0; i < n; i++) {
    const a = at(i / n), b = at((i + 1) / n);
    K.sway = (i / n) * 0.06;
    K.mat(c, 'plain', FX.gloss); K.rod(a, b, r, r * 0.97, 6, { top: false });
    K.mat(mul(c, 1.25), 'plain'); K.rod(b, [b[0], b[1] + 0.03, b[2]], r * 1.2, r * 1.2, 6, { b: 0, top: false });
    if (i > n * 0.45) for (let k = 0; k < count(3); k++) leaf(K, b[0], b[1], b[2], K.R() * TAU, 0.45 + r * 3, 0.1 + r, 0.3, 0.8, K.pick([0x5a8a3a, 0x6a9a40, 0x4a7a38]), 0.08);
  }
  K.sway = 0; K.phase = 0;
}

/** Low tea table with cushions; the master's evening noodles wait in a bowl. */
export function teaCorner(D) {
  const { K } = D;
  lacquer(K, 0x4a2a20); K.box(0, 0.38, 0, 1.3, 0.07, 0.8, { b: 0.02 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) stand(K, a * 0.55, 0, b * 0.3, 0.08, 0.36, 0.08);
  teapot(K, -0.3, 0.415, -0.05, 0x3a3a40, 1.2, 0.4);
  D.many(1, 6, -0.05, 0.7, -0.12, 0xfff0e0, 0.12, { a: 0.7 });
  for (const [x, z] of [[0.05, 0.2], [-0.05, -0.2]]) { K.mat(0x8a9a78, 'plain', FX.gloss); K.lathe(x, 0.415, z, [[0.04, 0], [0.055, 0.1], [0.045, 0.1], [0, 0.08]], 8); }
  K.mat(0xa83a2c, 'plain', FX.lacquer); K.lathe(0.35, 0.415, 0.05, [[0.07, 0], [0.08, 0.03], [0.16, 0.1], [0.18, 0.17], [0.165, 0.17], [0.15, 0.13]], 14);
  K.mat(0xe8c070, 'rope'); K.lathe(0.35, 0.55, 0.05, [[0.155, 0], [0.08, 0.02], [0, 0.025]], 12);
  K.mat(0xf8f0e0); K.ball(0.4, 0.575, 0.02, 0.04, 0.015, 0.05, 6, 4); K.mat(0xf0a020); K.ball(0.4, 0.588, 0.02, 0.02, 0.008, 0.02, 6, 3);
  K.mat(C.woodL, 'wood'); for (const d of [0, 0.03]) K.rod([0.15, 0.6, 0.1 + d], [0.58, 0.6, 0.02 + d], 0.008, 0.006, 4);
  D.many(1, 6, 0.35, 0.62, 0.05, 0xfff0e0, 0.14, { a: 0.8 });
  cushion(K, 0, 0.06, 0.85, 0.7, 0.12, 0.65, 0x6a3a50); cushion(K, 0, 0.06, -0.85, 0.7, 0.12, 0.65, 0x3a4a6a);
}

export function zabuton(K, n = 4) {
  const cols = [0x6a3a50, 0x3a4a6a, 0x7a5a30, 0x4a5a40];
  for (let i = 0; i < n; i++) { K.push(K.rnd(-0.04, 0.04), 0, K.rnd(-0.04, 0.04), K.rnd(-0.15, 0.15)); cushion(K, 0, 0.07 + i * 0.13, 0, 0.75, 0.14, 0.7, cols[i % 4]); K.pop(); }
}

/** Framed picture on a wall. */
export function framed(D, key, paint, x, y, z, w, h, o = {}) {
  const K = o.kit || D.S, f = o.f ?? 0.08;
  D.at(x, y, z, 0, () => {
    timber(K, o.col ?? C.beamD); K.box(0, 0, 0.04, w + f * 2, h + f * 2, 0.08, { b: 0.02 });
    if (o.gilt) { gold(K); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * (w / 2 + f / 2), b * (h / 2 + f / 2), 0.085, f * 1.6, f * 1.6, 0.03, { b: 0.01 }); }
    D.art(key, paint, 0, 0, 0.088, w, h, { px: o.px ?? 256, fx: o.fx ?? 9 });
  }, o.tilt || 0, o.rz || 0);
}

/** Lifting stone wrapped in rope, from the master's mountain. */
export function chikaraishi(D) {
  const { K } = D;
  timber(K, C.beamD); stand(K, 0, 0, 0, 1.3, 0.15, 1.0, { ao: 0.3 });
  K.mat(0x8e8880, 'stone');
  const prof = (t) => 0.4 + 0.2 * Math.sin(Math.min(1, t * 1.25) * 2.6);
  const R = (a, t) => (t > 0.999 ? 0 : prof(t) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 3.2))) * (1 + 0.07 * Math.sin(a * 3 + t * 4) + 0.04 * Math.sin(a * 5 - t * 7)));
  K.grid(seg(18, 12), 10, (u, t) => { const a = u * TAU, r = R(a, t); return [Math.cos(a) * r, 0.12 + t * 1.3, -Math.sin(a) * r * 0.85, 0.7 + t * 0.4]; }, { su: 3, sv: 1.3 });
  K.mat(C.straw, 'rope'); K.us = 1.5;
  K.tube(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU, r = R(a, 0.62) + 0.03; return [Math.cos(a) * r, 0.12 + 0.62 * 1.3, -Math.sin(a) * r * 0.85]; }), 0.06, 6);
  for (const a of [-1.1, -1.57, -2.05]) { const r = R(a, 0.55) + 0.08; shide(K, Math.cos(a) * r, 0.9, -Math.sin(a) * r * 0.85); }
  rock(K, 0.55, 0.3, 0.4, 0.25, 0.2, 0.22, 0x7e7870); rock(K, -0.6, 0.28, 0.35, 0.2, 0.16, 0.2, 0x9a948a);
}

/** Zigzag paper streamer. */
function shide(K, x, y, z, s = 1) {
  K.mat(0xf8f4ea, 'plain', FX.cloth); K.phase = K.R();
  K.swayFn = (a, b) => Math.max(0, y - b) * 0.1;
  for (let i = 0; i < 4; i++) {
    const d = i % 2 ? 1 : -1, yy = y - i * 0.09 * s, w = 0.045 * s, o = d * 0.035 * s;
    const q = [[x - o - w, yy, z], [x - o + w, yy, z], [x + o + w, yy - 0.1 * s, z + 0.015], [x + o - w, yy - 0.1 * s, z + 0.015]];
    K.face(q, [0, 0.2, 1], i % 2 ? 0.85 : 1); K.face(q, [0, 0, -1], 0.8);
  }
  K.swayFn = null; K.phase = 0;
}

/** Twisted sacred rope with tassels and streamers. */
export function shimenawa(K, a, b, drop, r = 0.12) {
  const pts = sag(a, b, drop, 16), rad = (t) => r * (0.35 + 0.65 * Math.sin(t * Math.PI) ** 0.6);
  K.mat(C.straw, 'rope'); K.us = 1.2; K.tube(pts, rad, 8);
  K.mat(mul(C.straw, 0.85), 'rope'); K.us = 1.2;
  for (let k = 0; k < 2; k++) {
    const tw = sag(a, b, drop, 60).map((p, i) => { const t = i / 60, an = t * 50 + k * Math.PI, q = rad(t) * 0.75; return [p[0], p[1] + Math.cos(an) * q, p[2] + Math.sin(an) * q]; });
    K.tube(tw, (t) => rad(t) * 0.45, 5);
  }
  const n = Math.max(3, Math.round(Math.abs(b[0] - a[0]) / 0.9));
  for (let i = 1; i < n; i++) {
    const t = i / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    if (i % 2) shide(K, p[0], p[1] - rad(t) * 0.6, p[2] + rad(t) * 0.8, 1.3);
    else { K.mat(C.straw, 'thatch'); K.lathe(p[0], p[1] - 0.5, p[2], [[0, 0], [0.09, 0.02], [0.05, 0.3], [0.03, 0.45]], 7); }
  }
}

export function basket(K, x, z) { wicker(K, x, 0, z, 0.35, 0.4, [C.linen, 0xd8d0c0, C.linen, 0x8a9ab8]); }

export function gloves(K, x, y, z) {
  for (const s of [-1, 1]) {
    K.push(x + s * 0.13, y, z, s * 0.4);
    K.mat(0xb8322a, 'plain', FX.gloss); K.ball(0, 0.09, 0.04, 0.1, 0.09, 0.13, 8, 6); K.ball(s * 0.09, 0.08, 0.02, 0.04, 0.04, 0.07, 6, 4);
    cloth(K, C.linen); K.rod([0, 0.08, -0.06], [0, 0.08, -0.18], 0.07, 0.07, 8, { bottom: true });
    K.pop();
  }
}
