import { canvasTexture } from '../../../../../hd/town/tex.js';
import { rng } from '../../../../../core.js';

// Hand-brushed calligraphy and painted cloth for the dojo. Glyphs are stroke paths in a unit
// box (y down), so they never depend on an installed CJK font.

const SERIF = '"Rockwell", "Roboto Slab", "Georgia", "Noto Serif", "DejaVu Serif", serif';
const INK = '#1e1614';

// Each stroke: [kind, x0, y0, x1, y1, ...]. kind: h hold, t taper, s swell (right-falling), d dot.
const G = {
  chikara: [ // 力
    ['h', .14, .34, .5, .31, .84, .28, .82, .6, .74, .9, .6, .82],
    ['t', .5, .06, .48, .4, .38, .68, .12, .94],
  ],
  kokoro: [ // 心
    ['t', .2, .44, .16, .58, .08, .72],
    ['h', .34, .36, .35, .68, .42, .82, .62, .85, .8, .82, .82, .66],
    ['d', .44, .14, .56, .34],
    ['d', .74, .3, .9, .52],
  ],
  bu: [ // 武
    ['h', .22, .16, .44, .14],
    ['h', .08, .34, .5, .31, .92, .28],
    ['h', .34, .44, .34, .8],
    ['h', .35, .58, .5, .56],
    ['h', .18, .56, .19, .84],
    ['t', .08, .88, .32, .82, .56, .72],
    ['h', .56, .05, .6, .4, .7, .7, .9, .93, .94, .74],
    ['d', .72, .08, .84, .19],
  ],
  yama: [ // 山
    ['h', .5, .1, .5, .8],
    ['h', .16, .4, .17, .82, .84, .8],
    ['h', .84, .36, .84, .88],
  ],
  hi: [ // 火
    ['d', .2, .32, .28, .52],
    ['t', .8, .28, .72, .4, .62, .48],
    ['t', .5, .06, .49, .42, .38, .72, .1, .94],
    ['s', .52, .5, .68, .74, .94, .92],
  ],
  shinobu: [ // 忍
    ['h', .24, .12, .78, .1, .74, .44, .62, .4],
    ['t', .5, .12, .46, .32, .24, .5],
    ['d', .26, .22, .36, .32],
    ['d', .2, .66, .13, .86],
    ['h', .34, .6, .38, .82, .5, .9, .78, .88, .8, .74],
    ['d', .48, .56, .58, .7],
    ['d', .78, .58, .92, .74],
  ],
  wa: [ // 和
    ['t', .42, .08, .28, .16, .12, .2],
    ['h', .06, .38, .5, .35],
    ['h', .3, .16, .3, .94],
    ['t', .28, .4, .2, .58, .05, .74],
    ['d', .34, .48, .48, .62],
    ['h', .58, .36, .6, .82],
    ['h', .59, .38, .9, .36, .88, .78],
    ['h', .6, .76, .9, .75],
  ],
  te: [ // 手
    ['t', .72, .08, .48, .16, .22, .2],
    ['h', .22, .38, .78, .35],
    ['h', .08, .58, .92, .55],
    ['h', .5, .16, .52, .6, .5, .92, .36, .84],
  ],
  michi: [ // 道
    ['d', .42, .05, .5, .16],
    ['t', .76, .04, .68, .16],
    ['h', .36, .22, .92, .2],
    ['t', .62, .22, .56, .32],
    ['h', .46, .34, .46, .78],
    ['h', .47, .35, .8, .34, .8, .78],
    ['h', .47, .48, .79, .47],
    ['h', .47, .61, .79, .6],
    ['h', .47, .75, .8, .74],
    ['d', .12, .12, .24, .26],
    ['h', .06, .44, .24, .42, .18, .58, .24, .7, .2, .8],
    ['s', .08, .86, .22, .8, .5, .9, .96, .9],
  ],
  shi: [ // 志
    ['h', .14, .22, .86, .2],
    ['h', .5, .05, .5, .4],
    ['h', .26, .41, .74, .4],
    ['d', .2, .62, .13, .84],
    ['h', .34, .58, .38, .8, .5, .89, .78, .87, .8, .72],
    ['d', .48, .54, .58, .68],
    ['d', .78, .56, .92, .72],
  ],
  ten: [ // 天
    ['h', .22, .18, .78, .16],
    ['h', .1, .44, .9, .42],
    ['t', .5, .18, .48, .5, .36, .76, .1, .94],
    ['s', .52, .5, .7, .76, .94, .92],
  ],
  kara: [ // 空
    ['d', .46, .04, .54, .14],
    ['d', .16, .2, .12, .36],
    ['h', .17, .23, .86, .21, .8, .32],
    ['t', .4, .3, .34, .44, .2, .52],
    ['h', .58, .28, .6, .44, .82, .44],
    ['h', .28, .64, .72, .62],
    ['h', .5, .64, .5, .9],
    ['h', .12, .92, .88, .9],
  ],
  shu: [ // 守
    ['d', .46, .05, .54, .16],
    ['d', .16, .22, .12, .4],
    ['h', .17, .26, .86, .24, .8, .38],
    ['h', .12, .54, .88, .52],
    ['h', .6, .36, .6, .92, .46, .84],
    ['d', .3, .64, .4, .78],
  ],
};

function spline(pts, n) {
  const P = [pts[0], ...pts, pts[pts.length - 1]], out = [];
  const segs = pts.length - 1;
  for (let i = 0; i < segs; i++) {
    const [a, b, c, d] = [P[i], P[i + 1], P[i + 2], P[i + 3]];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

const WIDTH = {
  h: (t) => 0.78 + 0.35 * Math.exp(-t * 9) + 0.3 * Math.exp((t - 1) * 10) - 0.12 * Math.sin(t * Math.PI),
  t: (t) => 1.15 * (1 - t * 0.92) + 0.04,
  s: (t) => (t < 0.75 ? 0.35 + (t / 0.75) : 0.05 + 1.3 * (1 - (t - 0.75) / 0.25)),
  d: (t) => 0.35 + Math.sin(Math.min(1, t * 0.8 + 0.1) * Math.PI * 0.85) * 0.85,
};

/** One brush stroke along pixel points. */
function brush(g, pts, w, kind = 'h', col = INK, R = Math.random, dry = 0.5) {
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const S = spline(pts, Math.max(6, Math.min(80, Math.ceil(len / (pts.length - 1) / Math.max(0.8, w * 0.15))))), f = WIDTH[kind] || WIDTH.h, n = S.length;
  g.fillStyle = col;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), r = Math.max(0.4, (w * f(t)) / 2);
    g.moveTo(S[i][0] + r, S[i][1]); g.arc(S[i][0], S[i][1], r, 0, 6.2832);
  }
  g.fill();
  // bristle streaks trailing off the end
  if (dry > 0 && w > 5) {
    g.save(); g.strokeStyle = col; g.lineCap = 'round'; g.globalAlpha *= 0.55;
    for (let b = 0; b < 5; b++) {
      const o = (R() - 0.5) * 1.1, from = Math.floor(n * (0.4 + R() * 0.4));
      g.lineWidth = Math.max(0.7, w * 0.09); g.beginPath();
      for (let i = from; i < n; i++) {
        const a = S[Math.max(0, i - 1)], c = S[Math.min(n - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1;
        const ww = w * Math.max(0.5, f(i / n)) * o * 1.15, ext = i === n - 1 ? w * dry * R() : 0;
        g.lineTo(S[i][0] - (dy / l) * ww + (dx / l) * ext, S[i][1] + (dx / l) * ww + (dy / l) * ext);
      }
      g.stroke();
    }
    g.restore();
  }
}

function glyph(g, name, cx, cy, size, col = INK, R = Math.random, weight = 1) {
  const st = G[name], w = size * (st.length > 6 ? 0.085 : st.length > 3 ? 0.1 : 0.125) * weight;
  for (const [k, ...v] of st) {
    const pts = [];
    for (let i = 0; i < v.length; i += 2) pts.push([cx + (v[i] - 0.5) * size + (R() - 0.5) * size * 0.012, cy + (v[i + 1] - 0.5) * size + (R() - 0.5) * size * 0.012]);
    // keep sharp corners crisp
    if (k === 'h' && pts.length > 2) {
      let run = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        run.push(pts[i]);
        if (i < pts.length - 1) {
          const a = pts[i - 1], b = pts[i], c = pts[i + 1];
          const u = [b[0] - a[0], b[1] - a[1]], q = [c[0] - b[0], c[1] - b[1]];
          if ((u[0] * q[0] + u[1] * q[1]) / (Math.hypot(...u) * Math.hypot(...q)) < 0.45) { brush(g, run, w, 'h', col, R, 0.2); run = [b]; }
        }
      }
      brush(g, run, w, 'h', col, R, 0.5);
    } else brush(g, pts, w, k, col, R);
  }
}

/** Open ink circle. */
function enso(g, cx, cy, r, w, col, R, a0 = -1.2, sweep = 5.5) {
  const n = Math.ceil((r * sweep) / Math.max(1, w * 0.08));
  g.fillStyle = col; g.beginPath();
  const at = (t, o = 0) => { const a = a0 + t * sweep, rr = r * (1 + 0.03 * Math.sin(t * 7)) + o; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; };
  for (let i = 0; i <= n; i++) {
    const t = i / n, ww = w * (t < 0.08 ? 0.8 + t * 4 : 1.12 - t * 0.95) * 0.5, [x, y] = at(t);
    g.moveTo(x + ww, y); g.arc(x, y, Math.max(0.5, ww), 0, 6.2832);
  }
  g.fill();
  g.save(); g.strokeStyle = col; g.lineCap = 'round';
  for (let b = 0; b < 9; b++) {
    const o = (R() - 0.5) * w * 0.9, t0 = 0.45 + R() * 0.3, t1 = 0.85 + R() * 0.2;
    g.globalAlpha = 0.5 + R() * 0.4; g.lineWidth = w * (0.05 + R() * 0.08); g.beginPath();
    for (let i = 0; i <= 30; i++) g.lineTo(...at(t0 + ((t1 - t0) * i) / 30, o));
    g.stroke();
  }
  g.restore();
}

const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const circ = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); };
const ring = (g, x, y, r, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.stroke(); };
const ell = (g, x, y, rx, ry, c, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 6.2832); g.fill(); };
const rr = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const vgrad = (g, x, y, w, h, stops) => { const gr = g.createLinearGradient(0, y, 0, y + h); stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s)); rect(g, x, y, w, h, gr); };

function age(g, w, h, R, k = 1) {
  for (let i = 0; i < 14; i++) {
    const x = R() * w, y = R() * h, r = (0.1 + R() * 0.3) * Math.max(w, h), gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(120,70,20,${0.1 * k})`); gr.addColorStop(1, 'rgba(120,70,20,0)'); rect(g, x - r, y - r, r * 2, r * 2, gr);
  }
  const e = Math.min(w, h) * 0.18;
  for (const [x0, y0, x1, y1] of [[0, 0, e, 0], [w, 0, w - e, 0], [0, 0, 0, e], [0, h, 0, h - e]]) {
    const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, `rgba(90,50,15,${0.3 * k})`); gr.addColorStop(1, 'rgba(90,50,15,0)'); rect(g, 0, 0, w, h, gr);
  }
  for (let i = 0; i < 60; i++) circ(g, R() * w, R() * h, 0.6 + R() * 1.6, `rgba(110,60,20,${0.18 * k})`);
}
function weave(g, w, h, R, a = 0.06) {
  for (let y = 0; y < h; y += 3) rect(g, 0, y, w, 1, `rgba(0,0,0,${a * R() * 1.6})`);
  for (let x = 0; x < w; x += 4) rect(g, x, 0, 1, h, `rgba(255,255,255,${a * R()})`);
}
function label(g, s, x, y, size, c, max, weight = 900) {
  g.font = `${weight} ${size}px ${SERIF}`;
  const tw = g.measureText(s).width; if (tw > max) g.font = `${weight} ${(size * max) / tw}px ${SERIF}`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, x, y);
}
function seal(g, x, y, s, R) {
  g.save(); g.translate(x, y); g.rotate((R() - 0.5) * 0.1);
  rr(g, -s / 2, -s / 2, s, s, s * 0.12, '#b8322a');
  g.strokeStyle = '#f0dcc0'; g.lineWidth = s * 0.09;
  g.strokeRect(-s * 0.36, -s * 0.36, s * 0.72, s * 0.72);
  g.beginPath(); g.moveTo(0, -s * 0.36); g.lineTo(0, s * 0.36); g.moveTo(-s * 0.36, 0); g.lineTo(s * 0.2, 0); g.moveTo(s * 0.18, -s * 0.2); g.lineTo(s * 0.18, s * 0.25); g.stroke();
  g.restore();
}
/** Small unreadable column of brush marks, like a signature. */
function scribble(g, x, y, len, s, R, col = INK) {
  for (let v = 0; v < len; v += s * 1.15) {
    const n = 3 + Math.floor(R() * 3);
    for (let i = 0; i < n; i++) {
      const a = [x + (R() - 0.5) * s, y + v + R() * s], horiz = R() < 0.5, l = s * (0.4 + R() * 0.6);
      brush(g, [a, horiz ? [a[0] + l * 0.6, a[1] - s * 0.05] : [a[0] - s * 0.15, a[1] + l * 0.7]], s * 0.16, R() < 0.5 ? 't' : 'h', col, R, 0);
    }
  }
}

// ---------- emblems ----------
/** Clenched fist seen from the front. */
function fist(g, x, y, r, c, bg) {
  g.save(); g.translate(x, y); g.scale(r, r);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const shape = (fn) => { g.beginPath(); fn(); g.closePath(); g.fillStyle = c; g.fill(); };
  const cut = (fn, w = 0.075) => { g.beginPath(); fn(); g.strokeStyle = bg; g.lineWidth = w; g.stroke(); };
  // wrist and the mass of the hand
  shape(() => { g.moveTo(-0.42, 0.95); g.lineTo(-0.4, 0.5); g.bezierCurveTo(-0.7, 0.35, -0.78, 0.1, -0.76, -0.2); g.lineTo(0.7, -0.2); g.bezierCurveTo(0.72, 0.2, 0.6, 0.4, 0.42, 0.55); g.lineTo(0.42, 0.95); });
  // four knuckles
  const top = [-0.72, -0.9, -0.86, -0.68];
  for (let i = 0; i < 4; i++) shape(() => g.roundRect(-0.76 + i * 0.365, top[i], 0.365, 0.95, [0.18, 0.18, 0.05, 0.05]));
  for (let i = 1; i < 4; i++) cut(() => { const fx = -0.76 + i * 0.365; g.moveTo(fx, Math.max(top[i - 1], top[i]) - 0.1); g.lineTo(fx, i < 3 ? -0.12 : 0.02); });
  cut(() => { g.moveTo(0.3, 0.05); g.quadraticCurveTo(0.55, 0.08, 0.62, -0.05); });
  // thumb folded across
  cut(() => { g.moveTo(-0.74, -0.1); g.lineTo(0.12, -0.14); g.bezierCurveTo(0.42, -0.14, 0.42, 0.26, 0.12, 0.26); g.lineTo(-0.25, 0.26); g.quadraticCurveTo(-0.4, 0.3, -0.42, 0.45); }, 0.09);
  cut(() => { g.moveTo(0.02, -0.02); g.lineTo(0.16, -0.02); }, 0.05);
  // wrist wrap
  cut(() => { g.moveTo(-0.4, 0.66); g.lineTo(0.42, 0.61); }, 0.07);
  cut(() => { g.moveTo(-0.41, 0.82); g.lineTo(0.42, 0.77); }, 0.07);
  g.restore();
}
/** Bare footprint. */
function foot(g, x, y, r, c, a = 0, flip = 1) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(r * flip, r); g.fillStyle = c;
  g.beginPath();
  g.moveTo(-0.05, -0.5); g.bezierCurveTo(0.4, -0.55, 0.45, -0.2, 0.3, 0.1); g.bezierCurveTo(0.22, 0.35, 0.3, 0.6, 0.22, 0.78);
  g.bezierCurveTo(0.12, 1.02, -0.25, 1.0, -0.24, 0.72); g.bezierCurveTo(-0.22, 0.5, -0.05, 0.35, -0.2, 0.05); g.bezierCurveTo(-0.42, -0.25, -0.35, -0.48, -0.05, -0.5); g.fill();
  [[-0.2, -0.72, 0.15], [0.06, -0.74, 0.1], [0.22, -0.66, 0.09], [0.34, -0.55, 0.08], [0.42, -0.42, 0.07]].forEach(([a1, b, q]) => circ(g, a1, b, q, c));
  g.restore();
}
/** Three swirling commas. */
function tomoe(g, x, y, r, c) {
  g.fillStyle = c;
  for (let i = 0; i < 3; i++) {
    g.save(); g.translate(x, y); g.rotate((i * Math.PI * 2) / 3);
    const hr = r * 0.27, d = r * 0.4, n = 70;
    g.beginPath();
    for (let k = 0; k <= n; k++) {
      const t = k / n, a = -t * 2.7, w = hr * Math.pow(1 - t, 1.5), rad = d + (r - d) * Math.min(1, Math.pow(t * 1.5, 0.8)) - w * Math.min(1, t * 2);
      g.moveTo(Math.cos(a) * rad + w, Math.sin(a) * rad); g.arc(Math.cos(a) * rad, Math.sin(a) * rad, Math.max(0.3, w), 0, 6.2832);
    }
    g.fill(); g.restore();
  }
}
/** The dojo's crest: a fist inside a double ring. */
function crest(g, x, y, r, c, bg) {
  ring(g, x, y, r * 0.93, r * 0.1, c);
  ring(g, x, y, r * 0.79, r * 0.03, c);
  g.save(); g.beginPath(); g.arc(x, y, r * 0.74, 0, 6.2832); g.clip();
  fist(g, x, y + r * 0.08, r * 0.62, c, bg);
  g.restore();
}

// ---------- ink painting ----------
function mountains(g, x, y, w, h, R, ink = '40,36,40') {
  for (let l = 0; l < 3; l++) {
    const base = y + h * (0.55 + l * 0.2), a = 0.25 + l * 0.25, ph = R() * 9;
    const gr = g.createLinearGradient(0, base - h * 0.5, 0, base + h * 0.15);
    gr.addColorStop(0, `rgba(${ink},${a})`); gr.addColorStop(1, `rgba(${ink},0)`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(x, y + h);
    const peak = x + w * (0.25 + R() * 0.5);
    for (let i = 0; i <= 60; i++) {
      const u = x + (w * i) / 60, d = Math.abs(u - peak) / w;
      const pk = Math.max(0, 1 - d * 2.6) * h * (0.55 - l * 0.12);
      g.lineTo(u, base - pk - (Math.sin(u * 0.05 + ph) * 0.04 + Math.sin(u * 0.17 + ph) * 0.015) * h);
    }
    g.lineTo(x + w, y + h); g.fill();
  }
}
function pine(g, x, y, s, dir, R) {
  const pts = [[x, y], [x + dir * s * 0.3, y - s * 0.15], [x + dir * s * 0.55, y - s * 0.05], [x + dir * s * 0.9, y - s * 0.25]];
  brush(g, pts, s * 0.09, 't', '#3a2c24', R);
  brush(g, [pts[1], [x + dir * s * 0.45, y - s * 0.4]], s * 0.05, 't', '#3a2c24', R);
  for (const [px, py, k] of [[0.9, -0.28, 1], [0.6, -0.14, 0.8], [0.45, -0.44, 0.9], [0.25, -0.22, 0.7]]) {
    const cx = x + dir * s * px, cy = y + s * py;
    for (let i = 0; i < 7; i++) ell(g, cx + (R() - 0.5) * s * 0.3 * k, cy + (R() - 0.5) * s * 0.06, s * 0.11 * k, s * 0.05 * k, i % 2 ? '#3f5a3a' : '#2f4632');
    g.strokeStyle = 'rgba(150,170,110,.6)'; g.lineWidth = Math.max(1, s * 0.008);
    for (let i = 0; i < 10; i++) { const a = -Math.PI + (i / 9) * Math.PI, ox = cx + (R() - 0.5) * s * 0.25; g.beginPath(); g.moveTo(ox, cy); g.lineTo(ox + Math.cos(a) * s * 0.07, cy + Math.sin(a) * s * 0.07); g.stroke(); }
  }
}
function bambooInk(g, x, y0, y1, s, R) {
  const lean = (R() - 0.5) * s * 2;
  for (let y = y1; y > y0; y -= s * 2.2) {
    const t = (y1 - y) / (y1 - y0), cx = x + lean * t;
    brush(g, [[cx, y], [cx + lean * 0.1, y - s * 2.05]], s * 0.4, 'h', 'rgba(50,60,45,.8)', R, 0.3);
    if (R() < 0.6) for (let i = 0; i < 4; i++) {
      const a = (R() < 0.5 ? 0 : Math.PI) + (R() - 0.3) * 1.2 * 1, l = s * (1.4 + R());
      const dx = Math.cos(a) * l, dy = Math.abs(Math.sin(a)) * l * 0.8;
      brush(g, [[cx, y - s], [cx + dx * 0.5, y - s + dy * 0.3], [cx + dx, y - s + dy]], s * 0.38, 's', 'rgba(35,45,35,.85)', R, 0);
    }
  }
}

// ---------- tiles ----------
const PAPER = '#ecdcb8';

function mount(g, w, h, silk, R) {
  rect(g, -6, -6, w + 12, h + 12, silk);
  g.fillStyle = 'rgba(230,190,110,.22)';
  const s = w / 9;
  for (let y = 0; y < h + s; y += s) for (let x = (Math.round(y / s) % 2) * s * 0.5; x < w + s; x += s) { g.beginPath(); g.moveTo(x, y - s * 0.25); g.lineTo(x + s * 0.25, y); g.lineTo(x, y + s * 0.25); g.lineTo(x - s * 0.25, y); g.fill(); }
  const m = w * 0.1, top = h * 0.13, bot = h * 0.08;
  rect(g, w * 0.3, 0, w * 0.06, top, 'rgba(255,240,210,.25)'); rect(g, w * 0.64, 0, w * 0.06, top, 'rgba(255,240,210,.25)');
  rect(g, m, top - h * 0.02, w - m * 2, h * 0.02, '#b8955a'); rect(g, m, h - bot, w - m * 2, h * 0.015, '#b8955a');
  const box = [m, top, w - m * 2, h - top - bot];
  rect(g, ...box, PAPER);
  g.save(); g.beginPath(); g.rect(...box); g.clip(); g.translate(m, top);
  return { w: box[2], h: box[3], done: () => { age(g, box[2], box[3], R, 1.2); g.restore(); weave(g, w, h, R, 0.05); } };
}

export const scroll = (names, silk = '#4a5a48') => (g, w, h, R) => {
  const P = mount(g, w, h, silk, R), n = names.length;
  const s = Math.min(P.w * 0.78, (P.h * 0.78) / n), y0 = P.h * 0.08 + s / 2 + (P.h * 0.78 - s * n) / 2;
  names.forEach((k, i) => glyph(g, k, P.w / 2, y0 + i * s, s * 0.9, INK, R));
  scribble(g, P.w * 0.16, P.h * 0.72, P.h * 0.16, P.w * 0.08, R);
  seal(g, P.w * 0.17, P.h * 0.93, P.w * 0.13, R);
  P.done();
};

export const inkScroll = (kind, silk) => (g, w, h, R) => {
  const P = mount(g, w, h, silk, R);
  if (kind === 'enso') { enso(g, P.w / 2, P.h * 0.42, P.w * 0.34, P.w * 0.13, INK, R); circ(g, P.w / 2, P.h * 0.42, P.w * 0.1, '#b8402e'); }
  else if (kind === 'peak') { circ(g, P.w * 0.66, P.h * 0.3, P.w * 0.17, '#c04a32'); mountains(g, 0, P.h * 0.2, P.w, P.h * 0.7, R); pine(g, -5, P.h * 0.85, P.w * 0.8, 1, R); }
  else { bambooInk(g, P.w * 0.3, 0, P.h, P.w * 0.16, R); bambooInk(g, P.w * 0.62, P.h * 0.1, P.h, P.w * 0.12, R); }
  scribble(g, P.w * 0.84, P.h * 0.08, P.h * 0.2, P.w * 0.08, R);
  seal(g, P.w * 0.84, P.h * (kind === 'enso' ? 0.9 : 0.34), P.w * 0.12, R);
  P.done();
};

/** The great scroll in the alcove. */
export const greatScroll = (g, w, h, R) => {
  const P = mount(g, w, h, '#6a2a24', R);
  const u = Math.min(P.w, P.h), gr = g.createRadialGradient(P.w / 2, P.h * 0.46, 0, P.w / 2, P.h * 0.46, u * 0.4);
  gr.addColorStop(0, '#d2583a'); gr.addColorStop(0.92, '#c04a30'); gr.addColorStop(1, 'rgba(190,70,48,0)');
  circ(g, P.w / 2, P.h * 0.46, u * 0.4, gr);
  mountains(g, 0, P.h * 0.5, P.w, P.h * 0.5, R);
  glyph(g, 'bu', P.w / 2, P.h * 0.46, u * 0.78, INK, R, 1.15);
  scribble(g, P.w * 0.1, P.h * 0.1, P.h * 0.3, u * 0.06, R);
  seal(g, P.w * 0.11, P.h * 0.5, u * 0.1, R);
  P.done();
};

/** Hanging banner: crest above a column of glyphs. */
export const banner = (bg, fg, names = [], mark = 'crest') => (g, w, h, R) => {
  rect(g, -6, -6, w + 12, h + 12, bg);
  rect(g, 0, 0, w, h * 0.035, fg); rect(g, 0, h * 0.05, w, h * 0.01, fg);
  rect(g, w * 0.06, h * 0.07, w * 0.025, h, fg); rect(g, w * 0.915, h * 0.07, w * 0.025, h, fg);
  const cy = w * 0.62, r = w * 0.34;
  if (mark === 'crest') crest(g, w / 2, cy, r, fg, bg);
  else {
    ring(g, w / 2, cy, r * 0.95, r * 0.1, fg);
    if (mark === 'foot') { foot(g, w / 2 - r * 0.05, cy, r * 0.62, fg, 0.35); for (let i = 0; i < 3; i++) brush(g, [[w / 2 - r * 0.75, cy - r * 0.1 + i * r * 0.25], [w / 2 - r * 0.45, cy - r * 0.2 + i * r * 0.25]], r * 0.1, 't', fg, R, 0); }
    else if (mark === 'fist') fist(g, w / 2, cy + r * 0.02, r * 0.66, fg, bg);
    else tomoe(g, w / 2, cy, r * 0.8, fg);
  }
  const y0 = cy + r * 1.35, avail = h * 0.86 - y0, s = Math.min(w * 0.62, avail / Math.max(1, names.length));
  names.forEach((k, i) => glyph(g, k, w / 2, y0 + s / 2 + i * s, s * 0.88, fg, R));
  rect(g, w * 0.06, h * 0.88, w * 0.88, h * 0.012, fg);
  // sun fading and grime
  vgrad(g, 0, 0, w, h, ['rgba(255,235,200,.16)', 'rgba(255,235,200,.04)', 'rgba(40,20,10,.25)']);
  for (let i = 0; i < 160; i++) circ(g, R() * w, R() * h, 1 + R() * 4, bg + '55');
  weave(g, w, h, R, 0.09);
};

function wood(g, w, h, R, base = '#4a2c1c') {
  rect(g, -6, -6, w + 12, h + 12, base);
  for (let i = 0; i < 50; i++) ell(g, R() * w, R() * h, w * (0.1 + R() * 0.3), 1 + R() * 4, R() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,210,160,.06)');
}

/** Carved plaque over the alcove. */
export const plaque = (g, w, h, R) => {
  wood(g, w, h, R, '#3a2218');
  g.strokeStyle = '#c89a48'; g.lineWidth = h * 0.035; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h * 0.84);
  g.lineWidth = h * 0.012; g.strokeRect(h * 0.14, h * 0.14, w - h * 0.28, h * 0.72);
  label(g, 'FIGHTING DOJO', w / 2 + 3, h * 0.54 + 4, h * 0.6, 'rgba(0,0,0,.7)', w - h * 0.7);
  label(g, 'FIGHTING DOJO', w / 2, h * 0.54, h * 0.6, '#f0c870', w - h * 0.7);
  age(g, w, h, R, 0.8);
};

/** The retired sign from the days this hall was the city's official Gym. */
export const oldSign = (g, w, h, R) => {
  wood(g, w, h, R, '#7a5a3c');
  g.strokeStyle = 'rgba(240,220,170,.6)'; g.lineWidth = h * 0.04; g.strokeRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8);
  label(g, 'SAFFRON GYM', w / 2, h * 0.45, h * 0.42, 'rgba(245,228,190,.75)', w * 0.82);
  label(g, 'OFFICIAL POKÉMON LEAGUE', w / 2, h * 0.76, h * 0.13, 'rgba(245,228,190,.6)', w * 0.6, 700);
  for (let i = 0; i < 260; i++) ell(g, R() * w, R() * h, 2 + R() * 10, 1 + R() * 3, 'rgba(122,90,60,.55)');
  g.strokeStyle = 'rgba(30,15,5,.7)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(w * 0.7, 0); g.lineTo(w * 0.66, h * 0.3); g.lineTo(w * 0.71, h * 0.45); g.lineTo(w * 0.67, h * 0.7); g.stroke();
  age(g, w, h, R, 1.5);
};

/** Board of wooden name tags; many hooks stand empty now. */
export const roster = (g, w, h, R) => {
  wood(g, w, h, R, '#5a3a26');
  const cols = 12, rows = 2, cw = w / cols, rh = h / rows;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = i * cw + cw * 0.15, y = j * rh + rh * 0.12, tw = cw * 0.7, th = rh * 0.78;
    circ(g, x + tw / 2, y - 3, 3, '#1a1210');
    if (R() < (j ? 0.6 : 0.35) && i > 2) { rect(g, x, y, tw, th, 'rgba(255,220,170,.07)'); continue; }
    rect(g, x + 3, y + 4, tw, th, 'rgba(0,0,0,.35)');
    rect(g, x, y, tw, th, i < 2 && !j ? '#e8c890' : ['#d8b080', '#cfa070', '#e0bc8c'][i % 3]);
    if (!j && i < 4) rect(g, x, y, tw, th * 0.08, '#a8322a');
    scribble(g, x + tw / 2, y + th * 0.16, th * 0.7, tw * 0.55, R);
  }
};

/** Precepts board. */
export const precepts = (g, w, h, R) => {
  wood(g, w, h, R, '#c8a070');
  const names = ['kokoro', 'shinobu', 'wa', 'shi', 'chikara'];
  names.forEach((k, i) => {
    const x = w * (0.86 - i * 0.18);
    glyph(g, k, x, h * 0.2, w * 0.15, INK, R);
    scribble(g, x, h * 0.36, h * 0.55, w * 0.07, R);
  });
  age(g, w, h, R);
};

export const drumHead = (g, w, h, R) => {
  const c = w / 2, gr = g.createRadialGradient(c, c, 0, c, c, c);
  gr.addColorStop(0, '#e8d2a8'); gr.addColorStop(0.7, '#dcc090'); gr.addColorStop(1, '#a8845a');
  rect(g, -6, -6, w + 12, h + 12, gr);
  for (let i = 0; i < 30; i++) circ(g, c + (R() - 0.5) * w * 0.4, c + (R() - 0.5) * h * 0.4, w * (0.03 + R() * 0.08), 'rgba(120,80,40,.06)');
  ring(g, c, c, c * 0.8, c * 0.04, '#8a2a20');
  tomoe(g, c, c, c * 0.68, '#2a1c18');
};

/** Top of a prize mat. */
export const prizeMat = (kind) => (g, w, h, R) => {
  const c = w / 2, lee = kind === 'lee', bg = lee ? '#6a4426' : '#7a2a2a', fg = lee ? '#e8c27a' : '#f0d8b0';
  rect(g, -6, -6, w + 12, h + 12, bg);
  const gr = g.createRadialGradient(c, c, c * 0.2, c, c, c); gr.addColorStop(0, 'rgba(255,220,160,.18)'); gr.addColorStop(1, 'rgba(0,0,0,.3)'); rect(g, 0, 0, w, h, gr);
  ring(g, c, c, c * 0.86, c * 0.05, fg); ring(g, c, c, c * 0.76, c * 0.015, fg);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832; circ(g, c + Math.cos(a) * c * 0.81, c + Math.sin(a) * c * 0.81, c * 0.014, fg); }
  if (lee) { foot(g, c - c * 0.24, c + c * 0.08, c * 0.4, fg, -0.2, -1); foot(g, c + c * 0.24, c - c * 0.06, c * 0.4, fg, 0.2, 1); }
  else { fist(g, c, c, c * 0.5, fg, bg); }
  weave(g, w, h, R, 0.1);
};

/** Woven entrance mat. */
export const entryMat = (g, w, h, R) => {
  rect(g, -6, -6, w + 12, h + 12, '#2c3550');
  g.strokeStyle = '#d8c8a0'; g.lineWidth = h * 0.04; g.strokeRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8);
  // wave pattern along the sides
  g.save(); g.beginPath(); g.rect(h * 0.14, h * 0.14, w - h * 0.28, h * 0.72); g.clip();
  const s = h * 0.16;
  for (let j = 0; j < 16; j++) for (let i = -1; i < w / s + 1; i++) {
    const x = i * s + (j % 2) * s * 0.5, y = j * s * 0.25;
    circ(g, x, y, s * 0.5, '#2c3550');
    for (let k = 1; k < 4; k++) ring(g, x, y, s * 0.14 * k, 1.5, 'rgba(200,210,230,.22)');
  }
  g.restore();
  circ(g, w / 2, h / 2, h * 0.33, '#2c3550');
  crest(g, w / 2, h / 2, h * 0.3, '#d8c8a0', '#2c3550');
  for (const s2 of [-1, 1]) for (let i = 0; i < 2; i++) {
    const x = w / 2 + s2 * w * (0.24 + i * 0.1);
    g.strokeStyle = '#d8c8a0'; g.lineWidth = h * 0.05; g.beginPath(); g.moveTo(x - h * 0.1, h * 0.42); g.lineTo(x, h * 0.56); g.lineTo(x + h * 0.1, h * 0.42); g.stroke();
  }
  weave(g, w, h, R, 0.12); age(g, w, h, R, 0.6);
};

/** Gilded folding screen behind the alcove. */
export const goldScreen = (g, w, h, R) => {
  vgrad(g, -6, -6, w + 12, h + 12, ['#b88a3c', '#d8ac58', '#c09040']);
  const s = h / 8;
  for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) rect(g, x, y, s - 1, s - 1, `rgba(${R() < 0.5 ? '255,230,160' : '120,70,20'},${R() * 0.18})`);
  circ(g, w * 0.5, h * 0.36, h * 0.24, 'rgba(190,60,40,.85)');
  mountains(g, 0, h * 0.25, w, h * 0.75, R, '50,60,70');
  pine(g, -10, h * 0.62, h * 0.75, 1, R); pine(g, w + 10, h * 0.7, h * 0.7, -1, R);
  for (let i = 0; i < 6; i++) rr(g, R() * w - w * 0.1, h * (0.15 + R() * 0.8), w * (0.15 + R() * 0.2), h * 0.05, h * 0.025, 'rgba(235,200,120,.7)');
  for (let i = 1; i < 6; i++) rect(g, (w * i) / 6 - 1, 0, 2, h, 'rgba(60,30,10,.5)');
  age(g, w, h, R, 0.8);
};

/** Sepia photograph of a past champion team. */
export const photo = (n) => (g, w, h, R) => {
  rect(g, -6, -6, w + 12, h + 12, '#e8dcc0');
  const m = h * 0.1; vgrad(g, m, m, w - m * 2, h - m * 2, ['#b89a70', '#8a6a48']);
  rect(g, m, h * 0.68, w - m * 2, h * 0.22, '#7a5c40');
  for (let row = 0; row < 2; row++) for (let i = 0; i < n - row; i++) {
    const x = m + ((i + 0.5 + row * 0.5) / n) * (w - m * 2), y = h * (0.36 + row * 0.24), s = h * 0.07;
    rr(g, x - s * 1.3, y + s, s * 2.6, s * 3.4, s * 0.8, '#e6d6b8');
    rect(g, x - s * 1.3, y + s * 2.6, s * 2.6, s * 0.4, '#3a2a20');
    circ(g, x, y, s * 0.85, '#c8a880'); ell(g, x, y - s * 0.4, s * 0.9, s * 0.55, '#3a2a20');
  }
  age(g, w, h, R, 1.3);
};

/** Crest brushed onto the tatami. */
export function crestTexture() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), R = rng(12), m = S / 2;
  enso(g, m, m, S * 0.42, S * 0.07, '#2a1c18', R, -1.9, 5.7);
  ring(g, m, m, S * 0.345, S * 0.01, '#8a2a20');
  // fist with the gaps knocked out
  const t = document.createElement('canvas'); t.width = t.height = S; const q = t.getContext('2d');
  fist(q, m, m, S * 0.25, '#8a2a20', '#000');
  const d = q.getImageData(0, 0, S, S), a = d.data;
  for (let i = 0; i < a.length; i += 4) if (a[i + 3]) { a[i + 3] = Math.min(255, (a[i] / 138) * a[i + 3]); a[i] = 138; a[i + 1] = 42; a[i + 2] = 32; }
  q.putImageData(d, 0, 0); g.drawImage(t, 0, 0);
  return canvasTexture(c);
}

/** Shelf-packed texture atlas. Tiles are reserved while building and packed tallest first. */
export class Atlas {
  constructor() { this.tiles = new Map(); }
  /** Returns a mutable uv rect, filled in by texture(). */
  tile(key, aspect, paint, px) {
    let t = this.tiles.get(key);
    if (!t) {
      let seed = 7; for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
      t = { w: Math.round(aspect > 1 ? px : px * aspect), h: Math.round(aspect > 1 ? px / aspect : px), paint, seed, uv: [0, 0, 1, 1] };
      this.tiles.set(key, t);
    }
    return t.uv;
  }
  texture() {
    const W = 2048, pad = 6, list = [...this.tiles.values()].sort((a, b) => b.h - a.h);
    let x = 0, y = 0, row = 0;
    for (const t of list) {
      if (x + t.w + pad * 2 > W) { x = 0; y += row; row = 0; }
      t.x = x + pad; t.y = y + pad; x += t.w + pad * 2; row = Math.max(row, t.h + pad * 2);
    }
    const H = Math.ceil((y + row) / 256) * 256, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    for (const t of list) {
      g.save(); g.beginPath(); g.rect(t.x - pad + 1, t.y - pad + 1, t.w + pad * 2 - 2, t.h + pad * 2 - 2); g.clip(); g.translate(t.x, t.y);
      t.paint(g, t.w, t.h, rng(t.seed)); g.restore();
      t.uv.splice(0, 4, (t.x + 1.5) / W, 1 - (t.y + t.h - 1.5) / H, (t.x + t.w - 1.5) / W, 1 - (t.y + 1.5) / H);
    }
    return canvasTexture(c);
  }
}
