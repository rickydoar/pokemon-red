import { circlePts, mix, mul } from '../../../../../hd/town/kit.js';
import { stoneWall, bush } from '../../../../../hd/town/parts.js';
import * as c from '../../../../../hd/world/civic/common.js';
import { FX, CFX, HP, TAU, LOW, MID, lerp, clamp01, blk, soft, pane, uvPane, quad3, frustum, prism, sides, fan, halo, lettering } from './kit.js';

// The Fighting Dojo: a timber hall under a heavy curved tile roof.

const TILE = 0x4a5670, TILE2 = 0x5c6a86, RIDGE = 0x39425a, WOOD = 0x4e2c20, WOOD2 = 0x6a3e2a, DARK = 0x3a2218, RED = 0xc03a28;
const PLASTER = 0xf4ead4, STONE = 0x9c968c, GOLD = 0xe8b448, PAPER = 0xffd9a0;
const wood = (K, col = WOOD) => K.mat(col, 'wood');
const gold = (K) => K.mat(GOLD, 'plain', FX.gloss);

/** Fist crest: a ring around a stylised fist. */
function fistArt(g, x, y, r, fg, bg) {
  g.save(); g.translate(x, y); g.scale(r, r);
  g.fillStyle = fg; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill();
  g.fillStyle = bg; g.beginPath(); g.arc(0, 0, 0.84, 0, 7); g.fill();
  g.fillStyle = fg;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(-0.5 + i * 0.255, -0.52 + Math.abs(i - 1.3) * 0.05, 0.22, 0.5, 0.1); g.fill(); }
  g.beginPath(); g.roundRect(-0.5, -0.12, 1.0, 0.55, 0.18); g.fill();
  g.fillRect(-0.3, 0.3, 0.6, 0.32);
  g.strokeStyle = bg; g.lineWidth = 0.07; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-0.52, 0.02); g.lineTo(0.12, 0.02); g.quadraticCurveTo(0.26, 0.12, 0.12, 0.24); g.lineTo(-0.2, 0.24); g.stroke();
  g.restore();
}
function signArt(g, w, h, font) {
  g.fillStyle = '#1e1410'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(120,70,40,0.25)'; g.lineWidth = 2;
  for (let i = 0; i < 14; i++) { const y = (i / 14) * h + 4; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 6, w * 0.6, y - 6, w, y + 2); g.stroke(); }
  g.strokeStyle = '#e8b448'; g.lineWidth = h * 0.05; g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
  g.fillStyle = '#c03a28'; for (const s of [0, 1]) g.fillRect(s ? w - h * 0.3 : h * 0.16, h * 0.18, h * 0.14, h * 0.64);
  lettering(g, font, 'FIGHTING DOJO', w / 2, h / 2, w - h * 0.8, h * 0.78, { style: 'round', track: 0.02, grad: ['#fff6c8', '#ffd860', '#f0a030'], outline: '#8a1c10', lw: 0.14, shadow: 'rgba(0,0,0,0.8)' });
}
const SIGN = { id: 'saff-dojo', bg: '#1e1410', art: signArt };
function crestArt(g, w, h) {
  g.fillStyle = '#1e1410'; g.fillRect(0, 0, w, h);
  fistArt(g, w / 2, h / 2, w * 0.44, '#ffd860', '#b8322a');
}
const CREST = { id: 'saff-dojo-crest', bg: '#1e1410', art: crestArt };

// ---------------- roof ----------------
/**
 * One slope of kawara tiles. S(u, t) maps metres across and t in [0,1] (eave to top) to a point;
 * span(t) gives the half width at t. Rolls run straight down the slope.
 */
function kawara(K, S, len, span, o = {}) {
  const pitch = (o.pitch ?? 0.46) * (LOW ? 1.5 : MID ? 1.2 : 1), rows = Math.max(2, Math.round(len / 1.1));
  const nrm = (u, t) => {
    const e = 0.02, a = S(u - 0.1, t), b = S(u + 0.1, t), p = S(u, Math.max(0, t - e)), q = S(u, Math.min(1, t + e));
    const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], tx = q[0] - p[0], ty = q[1] - p[1], tz = q[2] - p[2];
    let nx = ay * tz - az * ty, ny = az * tx - ax * tz, nz = ax * ty - ay * tx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const al = Math.hypot(ax, ay, az) || 1;
    return [nx, ny, nz, ax / al, ay / al, az / al];
  };
  const w0 = span(0), nu = Math.max(2, Math.round(w0 / 1.2)), nv = Math.max(3, Math.round(len / 0.9));
  // bed
  K.mat(mul(TILE, 0.72), 'shingle');
  K.grid(nu, nv, (u, v) => { const w = Math.max(0.01, span(v)); return [...S((u * 2 - 1) * w, v), 0.9 + v * 0.15]; }, { su: w0 * 2, sv: len, n: (p, n) => (n[1] < 0 ? [-n[0], -n[1], -n[2]] : n) });
  // rolls
  const count = Math.floor((w0 * 2) / pitch), rr = pitch * 0.24;
  const sec = LOW ? [[-1, 0], [0, 1], [1, 0]] : [[-1, 0], [-0.55, 0.85], [0.55, 0.85], [1, 0]];
  K.mat(TILE, 'plain', CFX.enamel);
  for (let i = 0; i < count; i++) {
    const u = (i - (count - 1) / 2) * pitch;
    let tMax = 1;
    if (Math.abs(u) + rr > span(1)) { let lo = 0, hi = 1; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (Math.abs(u) + rr * 0.5 < span(m)) lo = m; else hi = m; } tMax = lo; }
    if (tMax * len < 0.3) continue;
    K.col(K.vary(mix(TILE, TILE2, K.R()), 0.06, 0.02));
    const n = Math.max(1, Math.ceil(rows * tMax));
    let prev = null;
    for (let j = 0; j <= n; j++) {
      const t = (j / n) * tMax, p = S(u, t), [nx, ny, nz, ax, ay, az] = nrm(u, t), k = 0.92 + t * 0.2;
      const cur = sec.map(([s, h]) => K.v(p[0] + ax * s * rr + nx * h * rr, p[1] + ay * s * rr + ny * h * rr, p[2] + az * s * rr + nz * h * rr, nx + ax * s * 1.1, ny + ay * s * 1.1, nz + az * s * 1.1, u, t * len, k * (h ? 1.12 : 0.7)));
      if (prev) for (let q = 0; q < sec.length - 1; q++) K.quad(prev[q], prev[q + 1], cur[q + 1], cur[q]);
      else if (!LOW) {
        const q = S(u, Math.min(1, 0.05)), d = [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
        const cap = sec.map(([s, h]) => K.v(p[0] + ax * s * rr * 1.15 + nx * (h * 1.1 - 0.1) * rr, p[1] + ay * s * rr * 1.15 + ny * (h * 1.1 - 0.1) * rr, p[2] + az * s * rr * 1.15 + nz * (h * 1.1 - 0.1) * rr, ...d, 0, 0, 1.5));
        for (let m = 1; m < cap.length - 1; m++) K.otri(cap[0], cap[m], cap[m + 1]);
      }
      prev = cur;
    }
  }
  // course lines
  if (!LOW) {
    K.mat(mul(TILE, 0.5));
    const m = Math.round(len / 0.55);
    for (let j = 1; j < m; j++) {
      const t = j / m, t2 = Math.min(1, t + 0.07 / len), w = span(t), segs = Math.max(1, Math.round(w / 1.5));
      for (let s = 0; s < segs; s++) {
        const a = -w + (2 * w * s) / segs, b = -w + (2 * w * (s + 1)) / segs, N = nrm((a + b) / 2, t);
        const L = (u, tt) => { const p = S(u, tt); return [p[0] + N[0] * 0.015, p[1] + N[1] * 0.015, p[2] + N[2] * 0.015]; };
        K.face([L(a, t), L(b, t), L(b, t2), L(a, t2)], [N[0], N[1], N[2]]);
      }
    }
  }
}

/** Upright strip hanging `h` below a path, `d` thick, built from loose quads. */
function strip(K, path, h, d) {
  const off = path.map((p, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], tx = b[0] - a[0], tz = b[2] - a[2], l = Math.hypot(tx, tz) || 1;
    return [(-tz / l) * d / 2, (tx / l) * d / 2];
  });
  const P = (i, s, v) => [path[i][0] + off[i][0] * s, path[i][1] - v * h, path[i][2] + off[i][1] * s];
  for (let i = 0; i < path.length - 1; i++) {
    quad3(K, P(i, 1, 1), P(i + 1, 1, 1), P(i + 1, 1, 0), P(i, 1, 0), 0.85, 1);
    quad3(K, P(i + 1, -1, 1), P(i, -1, 1), P(i, -1, 0), P(i + 1, -1, 0), 0.8, 0.9);
    quad3(K, P(i, -1, 1), P(i + 1, -1, 1), P(i + 1, 1, 1), P(i, 1, 1), 0.7);
  }
}
/** Stacked ridge along a path. */
function ridge(K, path, w = 0.4, h = 0.4) {
  K.mat(RIDGE, 'plain', CFX.enamel);
  K.sweep(path, [[-w / 2, -0.1, 0.8], [w / 2, -0.1, 0.8], [w / 2, h * 0.7], [w * 0.3, h, 1.15], [-w * 0.3, h, 1.15], [-w / 2, h * 0.7]], { smooth: 0.3 });
  K.mat(0xd8d4cc, 'plaster');
  K.sweep(path, [[-w / 2 - 0.015, h * 0.3], [w / 2 + 0.015, h * 0.3], [w / 2 + 0.015, h * 0.45], [-w / 2 - 0.015, h * 0.45]], { cap: false });
}
/** Curled ridge-end ornament, facing along +X of the pushed frame. */
function onigawara(K, x, y, z, ry, s = 1) {
  K.push(x, y, z, ry, 0, 0, s);
  K.mat(RIDGE, 'plain', CFX.enamel);
  K.extrude([[-0.5, -0.2], [0.35, -0.2], [0.45, 0.3], [0.3, 0.75], [0.45, 1.15], [0.1, 1.05], [-0.15, 0.7], [-0.5, 0.55]], -0.24, 0.24, { b: 0.05 });
  gold(K);
  for (const q of [-1, 1]) { K.push(0, 0.3, q * 0.24, q < 0 ? Math.PI : 0); c.disc(K, 0, 0, 0, 0.2, 0.05, 10, 0); K.pop(); }
  K.pop();
}

/**
 * Hip-and-gable roof over half extents (hw, hd) at eave height y. `gable` is the fraction of the
 * run where the hips stop; 1 gives a plain hip, and `end` stops early for a skirt roof.
 */
function roof(C, hw, hd, y, rise, o = {}) {
  const { K } = C, run = o.run ?? hd, lift = o.lift ?? 0.9, thick = o.thick ?? 0.32, g = o.gable ?? 0.55, end = o.end ?? 1;
  const prof = (t) => rise * (0.35 * t + 0.65 * t * t) ;
  const corner = (u, w, t, reach) => { const e = clamp01(1 - (w - Math.abs(u)) / reach); return lift * e * e * Math.max(0, 1 - t / Math.min(1, g + 0.25)) ** 1.6; };
  const len = Math.hypot(run, rise) * end;
  for (let i = 0; i < 4; i++) {
    const side = i % 2 === 1, a = side ? hd : hw, b = side ? hw : hd, tEnd = side ? Math.min(g, end) : end;
    K.push(0, 0, 0, i * HP);
    const span = (t) => Math.max(0.02, a - run * Math.min(t, g));
    const reach = Math.min(3.2, a * 0.6), S = (u, t) => [u, y + prof(t) + corner(u, a - run * Math.min(t, g), t, reach), b - run * t];
    const St = (u, t) => S(u, t * tEnd);
    kawara(K, St, len * (tEnd / end), (t) => span(t * tEnd), o);
    // soffit and fascia
    const nu = 10;
    K.mat(WOOD2, 'planks');
    K.grid(nu, 3, (u, v) => { const t = v * Math.min(tEnd, 0.5), p = S((u * 2 - 1) * span(t), t); return [p[0], p[1] - thick, p[2], 0.75]; }, { su: a * 2, sv: 3, n: (p, n) => (n[1] > 0 ? [-n[0], -n[1], -n[2]] : n) });
    const edge = Array.from({ length: 13 }, (_, k) => S(((k / 12) * 2 - 1) * a, 0));
    wood(K, DARK); strip(K, edge.map(([px, py, pz]) => [px, py, pz - 0.08]), thick, 0.16);
    K.mat(PLASTER, 'plaster'); strip(K, edge.map(([px, py, pz]) => [px * 0.99, py - thick, pz - 0.14]), 0.1, 0.1);
    // rafters
    if (!LOW) {
      wood(K, WOOD);
      const n = Math.floor((a * 2 - 2) / (MID ? 1.0 : 0.6)), t1 = Math.min(tEnd, (o.over ?? 1.4) / run + 0.05);
      for (let k = 0; k <= n; k++) {
        const u = -a + 1 + ((a * 2 - 2) * k) / n, te = Math.min(t1, (a - Math.abs(u)) / run);
        if (te < 0.05) continue;
        const p = S(u, 0.02), q = S(u, te);
        K.beam([u, p[1] - thick - 0.07, p[2]], [u, q[1] - thick - 0.07, q[2]], 0.13, 0.14, { b: 0, skip: 'Y' });
      }
    }
    // hip ridge with an upturned tip
    const hipEnd = Math.min(g, end), hp = [];
    const p0 = S(a, 0); hp.push([p0[0] + 0.25, p0[1] + 0.35, p0[2] + 0.25]);
    for (let k = 0; k <= 5; k++) { const t = (k / 5) * hipEnd; hp.push(S(a - run * t, t)); }
    ridge(K, hp, 0.36, 0.36);
    // gable
    if (side && g < end) {
      const gw = a - run * g, gz = b - run * g, gy = y + prof(g);
      const top = (u) => y + prof(Math.min(1, (a - Math.abs(u)) / run));
      const pts = [[-gw - 0.3, gy - 0.8]];
      for (let k = 0; k <= 10; k++) { const u = -gw + (2 * gw * k) / 10; pts.push([u, top(u) + 0.02]); }
      pts.push([gw + 0.3, gy - 0.8]);
      K.push(0, 0, gz - 0.45);
      K.mat(WOOD2, 'planks'); K.extrude(pts, -0.1, 0, { b: 0, back: false });
      wood(K, DARK);
      for (let u = -gw + 0.4; u < gw - 0.3; u += 0.45) { const h = top(u) - gy; if (h > 0.2) blk(K, u, gy, 0.04, 0.1, h, 0.08, 'zyY'); }
      blk(K, 0, gy - 0.5, 0.2, gw * 2 + 0.4, 0.7, 0.5, 'z');
      gold(K); K.push(0, gy + (top(0) - gy) * 0.42, 0.1); c.disc(K, 0, 0, 0, 0.4, 0.06, 14, 0); K.mat(RED, 'plain'); c.disc(K, 0, 0, 0.06, 0.26, 0.04, 12, 0); K.pop();
      K.pop();
      // barge boards and the underside of the overhang
      for (const s of [-1, 1]) {
        const path = []; for (let k = 0; k <= 6; k++) { const u = s * (gw + 0.1) * (1 - k / 6); path.push([u, top(u) - 0.12, gz + 0.02]); }
        wood(K, DARK); K.sweep(path, [[-0.2, -0.1], [0.2, -0.1], [0.2, 0.1], [-0.2, 0.1]], { up: [0, 0, 1] });
        wood(K, WOOD2);
        for (let k = 0; k < 6; k++) { const [u0, y0] = path[k], [u1, y1] = path[k + 1]; K.face([[u0, y0, gz], [u1, y1, gz], [u1, y1, gz - 0.5], [u0, y0, gz - 0.5]], [0, -1, 0], 0.7); }
        ridge(K, path.map(([u, yy]) => [u, yy + 0.12, gz - 0.2]), 0.32, 0.3);
      }
      gold(K); K.extrude([[0, top(0) - 0.1], [0.45, top(0) - 0.6], [0, top(0) - 1.0], [-0.45, top(0) - 0.6]], gz, gz + 0.14, { b: 0.02 });
    }
    K.pop();
  }
  if (end >= 1) {
    const rw = hw - run * g, ry = y + prof(1);
    const path = []; for (let k = 0; k <= 8; k++) { const u = (k / 8) * 2 - 1; path.push([u * (rw + 0.15), ry - 0.05 + 0.3 * Math.abs(u) ** 3, 0]); }
    ridge(K, path, 0.6, 0.7);
    for (const s of [-1, 1]) onigawara(K, s * (rw + 0.1), ry + 0.2, 0, s > 0 ? 0 : Math.PI, 1.15);
    gold(K); for (const q of [-1, 1]) for (const u of [-0.5, 0, 0.5]) { K.push(u * rw, ry + 0.3, q * 0.31, q < 0 ? Math.PI : 0); fan(K, circlePts(0.17, 10), 0, 0, 0.02); K.pop(); }
  }
  return { Y: (t) => y + prof(t), top: y + prof(end) };
}

// ---------------- walls ----------------
function shoji(K, x, y0, w, h, lit = true) {
  wood(K, DARK); pane(K, x - w / 2 - 0.08, y0 - 0.08, x + w / 2 + 0.08, y0 + h + 0.08, 0.03);
  K.mat(lit ? PAPER : 0xd8ccb0, 'plain', lit ? CFX.room : 0); uvPane(K, x - w / 2, y0, x + w / 2, y0 + h, 0.05);
  wood(K, WOOD);
  const nx = Math.max(2, Math.round(w / (LOW ? 0.8 : 0.4))), ny = Math.max(2, Math.round(h / (LOW ? 0.9 : 0.45)));
  for (let i = 1; i < nx; i++) { const u = x - w / 2 + (i * w) / nx, t = i === nx / 2 ? 0.06 : 0.025; pane(K, u - t, y0, u + t, y0 + h, 0.08); }
  for (let j = 1; j < ny; j++) { const v = y0 + (j * h) / ny; pane(K, x - w / 2, v - 0.025, x + w / 2, v + 0.025, 0.085); }
  for (const s of [-1, 1]) blk(K, x + s * (w / 2 + 0.05), y0 - 0.1, 0.08, 0.12, h + 0.2, 0.14, 'z');
  blk(K, x, y0 + h, 0.08, w + 0.22, 0.12, 0.14, 'z'); blk(K, x, y0 - 0.14, 0.1, w + 0.3, 0.14, 0.2, 'z');
}
/** Vertical timber lattice over a lit opening. */
function koshi(K, x, y0, w, h) {
  K.mat(0xe8a860, 'plain', CFX.room); uvPane(K, x - w / 2, y0, x + w / 2, y0 + h, 0.04);
  wood(K, DARK);
  const n = Math.round(w / (LOW ? 0.4 : 0.22));
  for (let i = 0; i <= n; i++) blk(K, x - w / 2 + (i * w) / n, y0, 0.1, 0.09, h, 0.1, 'zyY');
  wood(K, WOOD); blk(K, x, y0 + h, 0.1, w + 0.3, 0.16, 0.2, 'z'); blk(K, x, y0 - 0.16, 0.1, w + 0.3, 0.16, 0.2, 'z');
  blk(K, x, y0 + h * 0.5, 0.16, w, 0.07, 0.06, 'zxX');
}
/** Bracket set under the eaves. */
function bracket(K, x, y) {
  wood(K, RED);
  blk(K, x, y, 0.2, 0.4, 0.25, 0.4, 'z');
  blk(K, x, y + 0.25, 0.3, 1.0, 0.2, 0.3, 'z'); blk(K, x, y + 0.25, 0.35, 0.28, 0.2, 0.7, 'z');
  wood(K, WOOD); blk(K, x, y + 0.45, 0.45, 1.3, 0.2, 0.3, ''); blk(K, x, y + 0.45, 0.45, 0.28, 0.2, 0.9, 'z');
  if (!LOW) { gold(K); pane(K, x - 0.1, y + 0.48, x + 0.1, y + 0.62, 0.91); }
}

function walls(C, hw, hd, y0, H) {
  const { K } = C;
  // stone base
  K.mat(mul(STONE, 0.6), 'stone'); blk(K, 0, -0.4, 0, hw * 2 + 0.5, y0 + 0.4, hd * 2 + 0.5);
  K.mat(PLASTER, 'plaster'); blk(K, 0, y0, 0, hw * 2, H - y0 + 0.8, hd * 2, 'yY');
  sides(K, hw, hd, (w, i) => {
    K.push(0, 0, 0.25);
    stoneWall(K, -w - 0.25, w + 0.25, -0.05, y0, { row: 0.36, col: STONE, cols: [STONE, 0xa8a296, 0x8e8a84], mortar: false, d: 0.1 });
    K.pop();
    wood(K, WOOD2); blk(K, 0, y0 - 0.05, 0.2, w * 2 + 0.7, 0.16, 0.5, 'z');
    const n = i % 2 ? 3 : 5, bw = (w * 2) / n;
    for (let j = 0; j < n; j++) {
      const x = -w + (j + 0.5) * bw;
      if (i === 0 && j === 2) continue;
      // wainscot
      K.mat(0x5c3626, 'planks'); K.push(x, y0 + 0.6, 0.04, 0, 0, HP); pane(K, -0.5, -bw / 2, 0.5, bw / 2, 0, 0.9, 0.9); K.pop();
      if (i === 0) shoji(K, x, y0 + 1.35, bw - 0.8, 2.0);
      else if ((i + j) % 2) koshi(K, x, y0 + 1.6, bw - 1.0, 1.5);
      else shoji(K, x, y0 + 1.5, bw - 1.0, 1.7, j % 2 === 0);
    }
    for (let j = 0; j <= n; j++) {
      const x = -w + j * bw;
      wood(K, WOOD);
      soft(K, x, y0, 0.1, 0.36, H - y0 + 0.3, 0.36, 0.04, { ao: 0.2, grain: 1 });
      if (!LOW || j % 2 === 0) bracket(K, x, H + 0.05);
    }
    wood(K, WOOD);
    const spans = i === 0 ? [[-w, -bw / 2], [bw / 2, w]] : [[-w, w]];
    for (const [a, b] of spans) blk(K, (a + b) / 2, y0 + 1.05, 0.08, b - a, 0.18, 0.18, 'z');
    blk(K, 0, y0 + 3.5, 0.1, w * 2 + 0.3, 0.24, 0.24, 'z');
    wood(K, RED); blk(K, 0, H - 0.15, 0.14, w * 2 + 0.6, 0.3, 0.3, 'z');
    wood(K, DARK); blk(K, 0, H + 0.68, 0.6, w * 2 + 1.4, 0.24, 0.26, '');
  });
}

// ---------------- props ----------------
function toro(C, x, z, s = 1) {
  const { K } = C;
  K.push(x, 0, z, 0, 0, 0, s);
  K.mat(STONE, 'stone');
  prism(K, 0, -0.1, 0, 0.5, 0.42, 0.3, 6); prism(K, 0, 0.2, 0, 0.36, 0.2, 0.2, 6);
  K.cyl(0, 0.4, 0, 0.16, 0.14, 0.8, 8, { top: false }); prism(K, 0, 0.75, 0, 0.2, 0.2, 0.1, 8, { bottom: true });
  prism(K, 0, 1.2, 0, 0.2, 0.42, 0.22, 6, { bottom: true });
  K.mat(0xffb050, 'plain', FX.glow); prism(K, 0, 1.42, 0, 0.24, 0.24, 0.42, 6, { top: false });
  K.mat(STONE, 'stone');
  for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i / 6) * TAU; blk(K, Math.sin(a) * 0.27, 1.42, Math.cos(a) * 0.27, 0.09, 0.42, 0.09, 'yY'); }
  K.mat(0x8a8a80, 'stone');
  K.lathe(0, 1.82, 0, [[0, 0], [0.6, 0.02], [0.66, 0.12], [0.4, 0.2], [0.15, 0.42], [0, 0.46]], 6, { crease: 0.5 });
  K.lathe(0, 2.25, 0, [[0.1, 0], [0.14, 0.1], [0.06, 0.22], [0, 0.3]], 8);
  K.pop();
  halo(C, x, 1.63 * s, z, 1.1 * s, 0xffa040, 0.4);
}
/** Rope-bound striking post. */
function makiwara(K, x, z, ry = 0) {
  K.push(x, 0, z, ry);
  K.mat(STONE, 'stone'); soft(K, 0, -0.1, 0, 0.6, 0.3, 0.6);
  wood(K, 0xa87a50); frustum(K, 0, 0, 0.2, 1.75, 0.09, 0.09, 0.08, 0.04, { dz: 0.12 });
  K.mat(0xd8c090, 'rope'); K.rbox(0, 1.45, 0.1, 0.24, 0.42, 0.2, 0.08, 0, 0, { b: 0.04 });
  K.mat(RED, 'cloth'); K.rbox(0, 1.2, 0.08, 0.2, 0.07, 0.16, 0.08, 0, 0, { b: 0 });
  K.pop();
}
/** Tall nobori banner on a pole. */
function nobori(C, x, z, h, col, mark, dir = 1) {
  const { K, F2 } = C, w = 0.85, bh = 3.2, top = h - 0.2;
  K.mat(STONE, 'stone'); soft(K, x, -0.1, z, 0.5, 0.45, 0.5);
  wood(K, DARK); K.cyl(x, 0.3, z, 0.06, 0.05, h - 0.3, 6);
  K.rod([x, top, z], [x + dir * (w + 0.1), top, z], 0.035, 0.035, 5);
  gold(K); K.ball(x, h + 0.08, z, 0.1, 0.12, 0.1, 6, 4);
  c.sync(K, F2, (W) => {
    W.mat(col, 'cloth'); W.phase = W.R();
    const P = (u, v, e = 0) => [x + dir * (0.08 + u * w), top - v * bh, z + e];
    const A = (u, v) => 0.1 * u * (0.4 + 0.6 * v), L = (u, v) => u * w + v * 1.5;
    c.clothGrid(W, 4, 10, (u, v) => P(u, v), A, L);
    const patch = (u0, v0, u1, v1) => { for (const e of [0.02, -0.02]) c.clothGrid(W, 3, 1, (u, v) => P(lerp(u0, u1, u), lerp(v0, v1, v), e), (u, v) => A(lerp(u0, u1, u), lerp(v0, v1, v)), (u, v) => L(lerp(u0, u1, u), lerp(v0, v1, v))); };
    W.col(mark);
    patch(0, 0.04, 1, 0.08); patch(0, 0.9, 1, 0.94);
    for (const e of [0.025, -0.025]) {
      const cv = 0.3, r = 0.3, V = (a, b) => { const u = 0.5 + a / w, v = cv - b / bh; W.sway = A(u, v); W.fx = L(u, v); return W.v(...P(u, v, e), 0, 0, 1); };
      const ci = V(0, 0), ids = circlePts(r, 14).map(([a, b]) => V(a, b));
      for (let i = 0; i < 14; i++) W.otri(ci, ids[i], ids[(i + 1) % 14]);
      W.col(col);
      W.sway = A(0.5, cv); W.fx = L(0.5, cv);
      const cj = W.v(...P(0.5, cv, e * 1.8), 0, 0, 1);
      const in2 = circlePts(r * 0.55, 10).map(([a, b]) => { const u = 0.5 + a / w, v = cv - b / bh; W.sway = A(u, v); W.fx = L(u, v); return W.v(...P(u, v, e * 1.8), 0, 0, 1); });
      for (let i = 0; i < 10; i++) W.otri(cj, in2[i], in2[(i + 1) % 10]);
      W.col(mark);
    }
    W.sway = 0;
    // rank stripes and a column of diamonds
    patch(0.2, 0.47, 0.8, 0.5); patch(0.3, 0.53, 0.7, 0.555);
    for (const cv of [0.65, 0.78]) for (const e of [0.025, -0.025]) {
      const ids = [[0, 0.17], [0.2, 0], [0, -0.17], [-0.2, 0]].map(([a, b]) => { const u = 0.5 + a / w, v = cv - b / bh; W.sway = A(u, v); W.fx = L(u, v); return W.v(...P(u, v, e), 0, 0, 1); });
      W.quad(...ids);
    }
    W.sway = 0;
  });
}
function chochin(C, x, y, z, s = 1) {
  const { K } = C;
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(0xff5a30, 'plain', CFX.lamp); K.lathe(0, 0, 0, [[0.16, -0.4], [0.3, -0.25], [0.34, 0], [0.3, 0.25], [0.16, 0.4]], 12, { crease: 0 });
  K.mat(0x201818, 'plain'); K.cyl(0, 0.38, 0, 0.18, 0.18, 0.1, 10); K.cyl(0, -0.48, 0, 0.18, 0.18, 0.1, 10, { bottom: true });
  if (!LOW) for (const v of [-0.2, 0, 0.2]) c.hring(K, 0, v, 0, v ? 0.315 : 0.345, 0.012, 12, 3);
  K.rod([0, 0.45, 0], [0, 1.3, 0], 0.02, 0.02, 4);
  K.pop();
  halo(C, x, y, z, 1.3 * s, 0xff6030, 0.35);
}

// ---------------- entrance ----------------
function porch(C, zf) {
  const { K } = C;
  K.push(0, 0, zf);
  // sliding doors, the middle pair drawn open on a warm hall
  const dw = 2.8, dh = 3.0;
  wood(K, DARK); pane(K, -dw / 2 - 0.2, 0, dw / 2 + 0.2, dh + 0.3, 0.4);
  K.mat(0xf0b070, 'plain', CFX.room); uvPane(K, -0.75, 0.15, 0.75, dh - 0.1, 0.42);
  K.mat(0x8a5a38, 'planks'); pane(K, -0.75, 0.15, 0.75, 0.8, 0.43, 0.8, 0.6);
  K.push(0, 0, 0.42);
  for (const s of [-1, 1]) shoji(K, s * 1.08, 0.25, 0.62, dh - 0.4);
  K.pop();
  wood(K, WOOD); for (const s of [-1, 1]) soft(K, s * (dw / 2 + 0.15), 0, 0.3, 0.34, dh + 0.4, 0.7);
  soft(K, 0, dh + 0.05, 0.3, dw + 0.8, 0.35, 0.7, 0.04, { skip: '' });
  // noren
  c.sync(K, C.F2, (W) => {
    W.mat(0x2a3a78, 'cloth'); W.phase = 0.4;
    for (let i = 0; i < 4; i++) {
      const x0 = -dw / 2 + (i * dw) / 4 + 0.02, x1 = x0 + dw / 4 - 0.04;
      const P = (u, v, e = 0) => [lerp(x0, x1, u), dh - v * 0.75, 0.72 + e];
      W.col(0x2a3a78); c.clothGrid(W, 2, 3, (u, v) => P(u, v), (u, v) => v * 0.06, (u, v) => v);
      W.col(0xf4ead4); c.clothGrid(W, 2, 1, (u, v) => P(u, 0.78 + v * 0.1, 0.015), (u, v) => (0.78 + v * 0.1) * 0.06, (u, v) => 0.78 + v * 0.1);
    }
  });
  // steps
  K.mat(0xb0aa9e, 'stone');
  K.box(0, 0.0, 0.9, 3.6, 0.3, 1.2, { b: 0.03 }); K.box(0, -0.05, 1.6, 4.2, 0.24, 0.6, { b: 0.03 });

  // porch posts and beam
  const px = 2.5, pz = 1.55, py = 4.3;
  for (const s of [-1, 1]) {
    K.mat(STONE, 'stone'); prism(K, s * px, -0.1, pz, 0.36, 0.3, 0.5, 8);
    wood(K, RED); K.cyl(s * px, 0.4, pz, 0.2, 0.18, py - 0.4, 10, { top: false, k0: 0.85 });
    gold(K); K.cyl(s * px, 0.4, pz, 0.23, 0.22, 0.2, 10); K.cyl(s * px, py - 0.5, pz, 0.22, 0.22, 0.15, 10);
    wood(K, WOOD); K.box(s * px, py + 0.1, pz / 2, 0.28, 0.32, pz + 0.6, { b: 0.03 });
    wood(K, RED); blk(K, s * px, py + 0.25, pz, 0.5, 0.3, 0.5, ''); wood(K, WOOD); blk(K, s * px, py + 0.55, pz - 0.2, 0.9, 0.25, 0.5, '');
  }
  wood(K, RED); K.box(0, py - 0.15, pz, px * 2 + 1.2, 0.36, 0.3, { b: 0.04 });
  gold(K); for (const s of [-1, 1]) K.box(s * (px + 0.6), py - 0.15, pz, 0.12, 0.4, 0.34, { b: 0.02 });

  // gabled porch roof
  const gw = 3.5, gy = py + 0.85, rise = 2.3, z0 = -2.6, z1 = pz + 0.75;
  const prof = (t) => gy + rise * (0.3 * t + 0.7 * t * t) + 0.25 * (1 - t) ** 4;
  for (const s of [-1, 1]) {
    K.push(0, 0, (z0 + z1) / 2, s * HP);
    const hl = (z1 - z0) / 2, S = (u, t) => [u, prof(t), gw * (1 - t)];
    kawara(K, S, Math.hypot(gw, rise), () => hl, { pitch: 0.42 });
    K.mat(WOOD2, 'planks'); K.grid(1, 5, (u, v) => { const p = S((u * 2 - 1) * hl, v); return [p[0], p[1] - 0.25, p[2], 0.75]; }, { su: 4, sv: 4, n: (p, n) => (n[1] > 0 ? [-n[0], -n[1], -n[2]] : n) });
    wood(K, DARK); K.box(0, prof(0) - 0.14, gw - 0.05, hl * 2, 0.3, 0.16, { b: 0 });
    K.pop();
    const path = []; for (let k = 0; k <= 8; k++) { const t = k / 8; path.push([s * (gw + 0.05) * (1 - t), prof(t) - 0.12, z1]); }
    wood(K, RED); K.sweep(path, [[-0.22, -0.1], [0.22, -0.1], [0.22, 0.1], [-0.22, 0.1]], { up: [0, 0, 1] });
    gold(K); K.sweep(path.map(([a, b, d]) => [a, b - 0.02, d + 0.11]), [[-0.05, -0.02], [0.05, -0.02], [0.05, 0.02], [-0.05, 0.02]], { up: [0, 0, 1] });
  }
  ridge(K, [[0, prof(1) - 0.05, z0], [0, prof(1) - 0.05, z1 - 0.6], [0, prof(1) + 0.15, z1 + 0.15]], 0.5, 0.55);
  onigawara(K, 0, prof(1) + 0.1, z1 + 0.05, -HP, 0.9);
  // gable infill with the crest
  const iw = 2.9, pts = [[-iw, py + 0.3]];
  for (let k = 0; k <= 10; k++) { const u = -iw + (2 * iw * k) / 10; pts.push([u, prof(1 - Math.abs(u) / gw) - 0.15]); }
  pts.push([iw, py + 0.3]);
  K.mat(PLASTER, 'plaster'); K.extrude(pts, pz - 0.3, pz - 0.1, { b: 0 });
  wood(K, WOOD); K.box(0, py + 0.2, pz, px * 2 + 0.6, 0.4, 0.34, { b: 0.03 });
  for (const s of [-1, 1]) { K.box(s * 2.7, py + 0.6, pz - 0.1, 0.3, 0.9, 0.3, { b: 0 }); K.box(s * 1.25, py + 1.4, pz - 0.05, 0.18, 1.6, 0.14, { b: 0 }); }
  gold(K); K.box(0, py + 1.8, pz - 0.05, 1.2, 1.2, 0.12, { b: 0.03 });
  C.text('crest', 0, py + 1.8, pz + 0.03, 1.04, 1.04, CREST, 128);

  // the sign, hung proud of the beam and tilted to the street
  K.push(0, py + 0.2, pz + 0.5, 0, 0.1);
  wood(K, DARK); K.box(0, 0, 0, 6.6, 1.6, 0.24, { b: 0.05 });
  gold(K);
  for (const s of [-1, 1]) { K.box(0, s * 0.77, 0.1, 6.7, 0.12, 0.14, { b: 0.02 }); K.box(s * 3.3, 0, 0.1, 0.12, 1.66, 0.14, { b: 0.02 }); }
  C.text('FIGHTING DOJO', 0, 0, 0.14, 6.4, 1.4, SIGN, 160);
  K.pop();
  for (const s of [-1, 1]) chochin(C, s * 1.9, 2.95, pz + 0.1, 0.85);
  K.pop();
}

export function dojo(C, b) {
  const { K } = C;
  const sx = (b.w || 16) / 16, sz = (b.d || 12) / 12, scaled = Math.abs(sx - 1) + Math.abs(sz - 1) > 0.01;
  if (scaled) K.push(0, 0, 0, 0, 0, 0, [sx, 1, sz]);
  const hw = 6.6, hd = 4.2, y0 = 0.7, H = 5.0, cz = -0.6;
  K.push(0, 0, cz);
  walls(C, hw, hd, y0, H);
  // lower skirt roof
  roof(C, hw + 1.5, hd + 1.5, H + 0.75, 4.2, { run: 5.0, end: 0.5, gable: 1, lift: 0.7, over: 1.5 });
  // upper storey
  const uw = 4.9, ud = 2.5, uy = H + 0.75 + 4.2 * (0.35 * 0.5 + 0.65 * 0.25) - 0.6, uh = 2.3;
  K.mat(PLASTER, 'plaster'); blk(K, 0, uy, 0, uw * 2, uh, ud * 2, 'yY');
  sides(K, uw, ud, (w, i) => {
    const n = i % 2 ? 2 : 4, bw = (w * 2) / n;
    for (let j = 0; j < n; j++) koshi(K, -w + (j + 0.5) * bw, uy + 0.95, bw - 0.8, 0.85);
    wood(K, WOOD); for (let j = 0; j <= n; j++) blk(K, -w + j * bw, uy, 0.08, 0.3, uh, 0.26, 'zy');
    wood(K, RED); blk(K, 0, uy + uh - 0.3, 0.12, w * 2 + 0.5, 0.3, 0.3, 'z');
    wood(K, DARK); blk(K, 0, uy + uh, 0.3, w * 2 + 0.9, 0.35, 0.6, 'z');
  });
  wood(K, DARK); blk(K, 0, uy + uh, 0, uw * 2 + 0.2, 1.3, ud * 2 + 0.2, 'yY');
  const R = roof(C, uw + 1.6, ud + 1.6, uy + uh + 0.2, 4.6, { gable: 0.38, lift: 0.9, over: 1.6, thick: 0.42, pitch: 0.5 });
  K.pop();
  porch(C, cz + hd);
  for (const s of [-1, 1]) {
    toro(C, s * 3.7, 5.1, 1.05);
    nobori(C, s * 7.5, 5.5, 6.2, s < 0 ? RED : 0xf4ead4, s < 0 ? 0xf4ead4 : RED, -s);
    makiwara(K, s * 5.0, 4.9, -s * 0.3); makiwara(K, s * 6.1, 5.2, -s * 0.5);
    bush(K, s * 7.3, 0.4, 4.4, 0.55, { n: 3, col: 0x3f7a40 });
  }
  if (scaled) K.pop();
  return R.top + 1.5;
}
