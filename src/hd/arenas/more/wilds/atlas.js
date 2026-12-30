import { rng } from '../../../../core.js';
import { atlasTexture } from '../../../nature/mips.js';
import { Leaves, leafMaterial } from '../../wild/kit.js';

// Foliage atlas for acacias, palms and dry-country plants. It keeps the 4x4 layout and channel
// layout of the shared wild atlas (R value, G variation, B accent, A coverage), with the solid
// tile in the same slot, so the shared leaf geometry and shading work unchanged.
export const TILE = {
  acacia: 0, acaciaDense: 1, acaciaSprig: 2, acaciaFar: 3,
  frond: 4, frondFar: 5, papyrus: 6, tussock: 7,
  bloom: 9, plume: 10,
  solid: 12, tropic: 13, tropicDense: 14, banana: 15,
};
const PX = 256, N = PX * 4;

const c8 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);
const col = (r, g, b = 0) => `rgb(${c8(r)},${c8(g)},${c8(b)})`;

function leaf(c, x, y, a, len, wid, val, g, b = 0, split = true) {
  c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.2, -wid * 1.25, len * 0.7, -wid * 0.95, len, 0); c.bezierCurveTo(len * 0.7, wid * 0.95, len * 0.2, wid * 1.25, 0, 0);
  const gr = c.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, col(val - 0.14, g, b)); gr.addColorStop(0.6, col(val, g, b)); gr.addColorStop(1, col(val + 0.1, g, b));
  c.fillStyle = gr; c.fill();
  if (split) { c.clip(); c.globalAlpha = 0.4; c.fillStyle = col(val - 0.1, g, b); c.fillRect(-2, 0, len + 4, wid * 2); }
  c.restore();
}
// A feathery compound leaf: pairs of small leaflets along a stem.
function pinna(c, R, x, y, a, len, val, n = 6, b = 0) {
  const g = R();
  c.save(); c.translate(x, y); c.rotate(a);
  c.strokeStyle = col(val - 0.15, g); c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(len, 0); c.stroke();
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, l = len * 0.3 * (1 - t * 0.45);
    for (const s of [-1, 1]) leaf(c, t * len, 0, s * 0.95, l, l * 0.36, val + t * 0.12, g, b, false);
  }
  leaf(c, len * 0.95, 0, 0, len * 0.2, len * 0.07, val + 0.14, g, b, false);
  c.restore();
}
function blob(c, x, y, rx, ry, val, g) { c.fillStyle = col(val, g); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 6.2832); c.fill(); }

// Flattened cushion of fine foliage, lit from above.
function cushion(c, R, { n, fill, rx = 112, ry = 92, accent = 0.12 }) {
  const ph = R() * 6;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + ph;
    blob(c, 128 + Math.cos(a) * rx * 0.45 * fill, 132 + Math.sin(a) * ry * 0.4 * fill, rx * 0.42 * fill, ry * 0.42 * fill, 0.3 + (Math.sin(a) < 0 ? 0.08 : 0), R());
  }
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283, d = Math.sqrt(R());
    const wob = 1 + 0.1 * Math.sin(a * 4 + ph);
    pts.push([128 + Math.cos(a) * rx * 0.72 * d * wob, 130 + Math.sin(a) * ry * 0.68 * d * wob, a]);
  }
  pts.sort((p, q) => q[1] - p[1]);
  for (const [x, y, a] of pts) {
    const up = 1 - (y - 50) / 160, len = 40 + R() * 18;
    const dir = Math.atan2(Math.sin(a) * 0.7 - 0.25, Math.cos(a)) + (R() - 0.5) * 0.8;
    pinna(c, R, x - Math.cos(dir) * 14, y - Math.sin(dir) * 14, dir, len, 0.36 + up * 0.32 + (R() - 0.5) * 0.14, 5, R() < accent ? 1 : 0);
  }
}
function cluster(c, R, { n, len, wid, fill, accent = 0.15 }) {
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; leaf(c, 128, 128, a, 112 * fill, wid * 1.5, 0.32, R()); }
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * 2.4 + R() * 0.5, l = len * (0.75 + R() * 0.45), d = Math.max(0, 116 * (1 - t * 0.6) - l);
    leaf(c, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + (R() - 0.5) * 0.8, l, wid, 0.4 + t * 0.3 + (R() - 0.5) * 0.18, R(), R() < accent ? 1 : 0);
  }
}
// One side of a palm frond: the rib runs up the left edge (u = 0), leaflets reach toward u = 1.
function frond(c, R, n, wid) {
  c.fillStyle = col(0.62, 0.5); c.fillRect(0, 0, 12, 256);
  for (let i = 0; i < n; i++) {
    const t = i / n, y = 262 - t * 250, len = 250 * (0.8 + R() * 0.2) * (R() < 0.1 ? 0.7 : 1), g = R(), val = 0.42 + t * 0.2 + (R() - 0.5) * 0.16;
    c.save(); c.translate(4, y); c.rotate(-0.32 - R() * 0.12);
    c.beginPath(); c.moveTo(0, -wid * 0.6);
    c.quadraticCurveTo(len * 0.4, -wid * 1.5, len, wid * 0.6);
    c.quadraticCurveTo(len * 0.45, wid * 1.3, 0, wid * 0.7); c.closePath();
    const gr = c.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, col(val - 0.12, g)); gr.addColorStop(0.5, col(val, g)); gr.addColorStop(1, col(val + 0.14, g, 0.6));
    c.fillStyle = gr; c.fill();
    c.clip(); c.globalAlpha = 0.45; c.fillStyle = col(val - 0.14, g); c.fillRect(0, 0, len, wid * 2);
    c.restore();
  }
  c.fillStyle = col(0.7, 0.5, 0.5); c.fillRect(0, 0, 9, 256);
}
function papyrus(c, R) {
  for (let i = 0; i < 46; i++) {
    const a = -Math.PI * 1.12 + (i / 45) * Math.PI * 1.24 + (R() - 0.5) * 0.1, l = 105 + R() * 18, g = R(), val = 0.4 + R() * 0.3;
    const ex = 128 + Math.cos(a) * l, ey = 150 + Math.sin(a) * l * 1.1 + 30;
    c.strokeStyle = col(val, g); c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(128, 160);
    c.quadraticCurveTo(128 + Math.cos(a) * l * 0.6, 150 + Math.sin(a) * l * 0.75 - 10, ex, ey); c.stroke();
    leaf(c, ex, ey - 4, Math.atan2(ey - 140, ex - 128) + 0.2, 16, 5, val + 0.1, g, 0.8, false);
  }
}
function tussock(c, R) {
  for (let i = 0; i < 34; i++) {
    const x0 = 128 + (R() - 0.5) * 90, lean = (x0 - 128) * 1.1 + (R() - 0.5) * 70, h = 130 + R() * 110, g = R(), val = 0.35 + (i / 34) * 0.3;
    const ex = Math.max(8, Math.min(248, x0 + lean)), ey = 256 - h, w = 5 + R() * 4;
    const gr = c.createLinearGradient(0, 256, 0, ey); gr.addColorStop(0, col(val - 0.2, g)); gr.addColorStop(1, col(val + 0.25, g, 0.7));
    c.fillStyle = gr; c.beginPath(); c.moveTo(x0 - w, 256); c.quadraticCurveTo(x0, 256 - h * 0.7, ex, ey); c.quadraticCurveTo(x0 + w, 256 - h * 0.6, x0 + w, 256); c.fill();
  }
}
function bloom(c, R) {
  for (const [x, y, r] of [[128, 96, 62], [80, 160, 48], [176, 164, 50]]) {
    const a0 = R() * 6;
    for (let i = 0; i < 5; i++) leaf(c, x, y, a0 + (i / 5) * 6.283, r, r * 0.42, 0.6, R(), 0, true);
    blob(c, x, y, r * 0.2, r * 0.2, 0.3, 0.5);
  }
}
function plume(c, R) {
  const at = (t) => [112 + t * t * 60, 252 - t * 228];
  c.strokeStyle = col(0.4, 0.5); c.lineWidth = 5; c.beginPath(); c.moveTo(...at(0)); for (let t = 0; t <= 1; t += 0.05) c.lineTo(...at(t)); c.stroke();
  for (let i = 0; i < 60; i++) {
    const t = 0.15 + (i / 60) * 0.82, [x, y] = at(t), l = 54 * Math.sin(Math.PI * Math.min(1, (t - 0.05) * 1.02)) + 16;
    for (const s of [-1, 1]) leaf(c, x, y, -Math.PI / 2 + t * 0.5 + s * (0.3 + R() * 0.5), l * (0.6 + R() * 0.6), 5, 0.4 + t * 0.35 + (R() - 0.5) * 0.25, R(), 0, false);
  }
}
// Broad paddle leaf with a few wind tears.
function banana(c, R) {
  c.save(); c.translate(128, 252); c.rotate(-Math.PI / 2);
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(40, -120, 200, -110, 244, 0); c.bezierCurveTo(200, 110, 40, 120, 0, 0);
  const gr = c.createLinearGradient(0, 0, 244, 0); gr.addColorStop(0, col(0.4, 0.4)); gr.addColorStop(1, col(0.72, 0.6));
  c.fillStyle = gr; c.fill(); c.clip();
  c.globalAlpha = 0.4; c.fillStyle = col(0.4, 0.6); c.fillRect(0, 0, 250, 120); c.globalAlpha = 1;
  c.strokeStyle = col(0.75, 0.5); c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(240, 0); c.stroke();
  c.globalCompositeOperation = 'destination-out'; c.lineWidth = 5;
  for (let i = 0; i < 5; i++) { const x = 70 + R() * 130, s = i % 2 ? 1 : -1; c.beginPath(); c.moveTo(x + 20, s * 90); c.lineTo(x, s * 30); c.stroke(); }
  c.restore();
}

let cached;
function wildsAtlas() {
  if (cached) return cached;
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d', { willReadFrequently: true }), R = rng(7311);
  const draws = {
    acacia: () => cushion(c, R, { n: 46, fill: 0.8 }),
    acaciaDense: () => cushion(c, R, { n: 60, fill: 1.15 }),
    acaciaSprig: () => { for (let i = 0; i < 9; i++) pinna(c, R, 128 + (R() - 0.5) * 40, 150 + (R() - 0.5) * 30, -Math.PI / 2 + (i - 4) * 0.42, 80 + R() * 25, 0.5 + R() * 0.15, 6, i % 4 ? 0 : 1); },
    acaciaFar: () => {
      for (let i = 0; i < 40; i++) { const a = R() * 6.283, d = Math.sqrt(R()); blob(c, 128 + Math.cos(a) * 80 * d, 128 + Math.sin(a) * 70 * d, 34, 26, 0.4, R()); }
      for (let i = 0; i < 70; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * 100, y = 128 + Math.sin(a) * d * 0.85; leaf(c, 128 + Math.cos(a) * d, y, a, 34, 13, 0.72 - (y - 40) / 400, R(), 0, false); }
    },
    frond: () => frond(c, R, 16, 10.5),
    frondFar: () => frond(c, R, 10, 17),
    papyrus: () => papyrus(c, R),
    tussock: () => tussock(c, R),
    bloom: () => bloom(c, R),
    plume: () => plume(c, R),
    solid: () => { c.fillStyle = col(0.5, 0.5); c.fillRect(0, 0, PX, PX); },
    tropic: () => cluster(c, R, { n: 26, len: 80, wid: 24, fill: 0.6 }),
    tropicDense: () => cluster(c, R, { n: 36, len: 70, wid: 24, fill: 0.95 }),
    banana: () => banana(c, R),
  };
  for (const [k, i] of Object.entries(TILE)) { c.save(); c.translate((i % 4) * PX, ((i / 4) | 0) * PX); c.beginPath(); c.rect(0, 0, PX, PX); c.clip(); draws[k](); c.restore(); }
  return (cached = atlasTexture(cv, c, N));
}

export const ACACIA = { tiles: [TILE.acacia, TILE.acacia, TILE.acaciaDense], dense: TILE.acaciaDense, far: TILE.acaciaFar, sprig: TILE.acaciaSprig };
export const TROPIC = { tiles: [TILE.tropic, TILE.tropic, TILE.tropicDense], dense: TILE.tropicDense, far: TILE.tropicDense, sprig: TILE.tropic };

/** The shared arena leaf shading, sampling this atlas. */
export function foliage(pals, opts) { const m = leafMaterial(pals, opts); m.map = wildsAtlas(); return m; }
export { Leaves };
