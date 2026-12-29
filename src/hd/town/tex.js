import * as THREE from 'three';
import { rng, noise } from '../../core.js';

// Hand-painted tileable surface layers, stored in one texture array.
// Values are multipliers around 0.8 (the shader scales them back up by 1.25).

export const L = { plain: 0, wood: 1, planks: 2, plaster: 3, stone: 4, masonry: 5, clay: 6, leaf: 7, cloth: 8, rope: 9, soil: 10, endgrain: 11, boards: 12, shingle: 13, thatch: 14, gingham: 15 };
const N = 512;

function canvas(w = N, h = N) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// Draw a stroke at every wrapped offset that touches the tile.
function wrap(g, x, y, r, fn) {
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const X = x + i * N, Y = y + j * N;
    if (X + r < 0 || X - r > N || Y + r < 0 || Y - r > N) continue;
    g.save(); g.translate(X, Y); fn(g); g.restore();
  }
}
const col = (v, a = 1, warm = 0) => { const c = (k) => Math.max(0, Math.min(255, Math.round(k * 255))); return `rgba(${c(v + warm)},${c(v)},${c(v - warm)},${a})`; };
const fill = (g, v = 0.8) => { g.fillStyle = col(v); g.fillRect(0, 0, N, N); };

// Soft tapered brush dab.
function dab(g, x, y, len, wid, ang, v, a, warm = 0) {
  wrap(g, x, y, len, (g) => {
    g.rotate(ang); g.fillStyle = col(v, a, warm); g.beginPath();
    g.moveTo(-len / 2, 0); g.quadraticCurveTo(-len * 0.2, -wid, len / 2, -wid * 0.15); g.quadraticCurveTo(len * 0.55, wid * 0.3, len * 0.3, wid * 0.5); g.quadraticCurveTo(-len * 0.2, wid, -len / 2, 0); g.fill();
  });
}
function blot(g, x, y, r, v, a, warm = 0) {
  wrap(g, x, y, r, (g) => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, col(v, a, warm)); gr.addColorStop(1, col(v, 0, warm)); g.fillStyle = gr; g.fillRect(-r, -r, r * 2, r * 2); });
}
// A wavy grain line running the full width, periodic in x.
function grain(g, R, y, amp, w, v, a, warm = 0) {
  const f1 = 1 + Math.floor(R() * 2), f2 = 3 + Math.floor(R() * 3), p1 = R() * 6.28, p2 = R() * 6.28;
  g.strokeStyle = col(v, a, warm); g.lineWidth = w; g.lineCap = 'round';
  for (const o of [-N, 0, N]) {
    if (y + o < -amp - 10 || y + o > N + amp + 10) continue;
    g.beginPath();
    for (let x = -8; x <= N + 8; x += 16) { const t = (x / N) * 6.2832; const yy = y + o + Math.sin(t * f1 + p1) * amp + Math.sin(t * f2 + p2) * amp * 0.3; x === -8 ? g.moveTo(x, yy) : g.lineTo(x, yy); }
    g.stroke();
  }
}
function woodBase(g, R, k = 1) {
  fill(g);
  for (let i = 0; i < 14; i++) grain(g, R, R() * N, 6 + R() * 8, 18 + R() * 30, R() < 0.5 ? 0.68 : 0.92, 0.22 * k, 0.02);
  for (let i = 0; i < 70; i++) dab(g, R() * N, R() * N, 80 + R() * 200, 2 + R() * 6, (R() - 0.5) * 0.05, R() < 0.55 ? 0.6 : 0.98, (0.18 + R() * 0.2) * k, 0.02);
  for (let i = 0; i < 26; i++) grain(g, R, R() * N, 4 + R() * 10, 1.5 + R() * 2.5, 0.52, 0.22 * k, 0.02);
  for (let i = 0; i < 3; i++) {
    const x = R() * N, y = R() * N;
    wrap(g, x, y, 70, (g) => { for (let r = 4; r > 0; r--) { g.strokeStyle = col(0.55, 0.25 * k); g.lineWidth = 2.5; g.beginPath(); g.ellipse(0, 0, r * 13, r * 4.5, 0, 0, 6.3); g.stroke(); } g.fillStyle = col(0.5, 0.4 * k); g.beginPath(); g.ellipse(0, 0, 9, 4, 0, 0, 6.3); g.fill(); });
  }
}
function rrect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

const PAINT = {
  plain(g, R) { fill(g); for (let i = 0; i < 40; i++) blot(g, R() * N, R() * N, 40 + R() * 60, R() < 0.5 ? 0.74 : 0.86, 0.35); },
  wood(g, R) { woodBase(g, R); },
  planks(g, R) {
    woodBase(g, R, 0.9);
    const n = 6, h = N / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = col(R() < 0.5 ? 0.6 : 1, 0.12 + R() * 0.15, 0.02); g.fillRect(0, i * h, N, h);
      const gr = g.createLinearGradient(0, i * h, 0, i * h + h); gr.addColorStop(0, col(0.4, 0.35)); gr.addColorStop(0.25, col(0.8, 0)); gr.addColorStop(0.85, col(1, 0.1)); gr.addColorStop(1, col(1, 0.25));
      g.fillStyle = gr; g.fillRect(0, i * h, N, h);
      g.fillStyle = col(0.38, 0.8, 0.02); g.fillRect(0, i * h - 2, N, 4.5);
      const jx = R() * N; g.fillRect(jx, i * h, 3.5, h);
    }
    g.fillRect(0, N - 2, N, 2);
  },
  boards(g, R) { // clapboard siding
    fill(g); const n = 8, h = N / n;
    for (let i = 0; i < 30; i++) dab(g, R() * N, R() * N, 150 + R() * 150, 5 + R() * 8, 0, R() < 0.5 ? 0.7 : 0.92, 0.2);
    for (let i = 0; i < n; i++) {
      const gr = g.createLinearGradient(0, i * h, 0, i * h + h); gr.addColorStop(0, col(0.45, 0.75, -0.03)); gr.addColorStop(0.3, col(0.7, 0.15)); gr.addColorStop(0.9, col(1, 0.3)); gr.addColorStop(1, col(0.6, 0.6));
      g.fillStyle = gr; g.fillRect(0, i * h, N, h);
    }
  },
  plaster(g, R) {
    fill(g);
    for (let i = 0; i < 30; i++) blot(g, R() * N, R() * N, 60 + R() * 90, R() < 0.5 ? 0.68 : 0.92, 0.3, (R() - 0.4) * 0.06);
    for (let i = 0; i < 90; i++) dab(g, R() * N, R() * N, 40 + R() * 80, 10 + R() * 18, -0.6 + (R() - 0.5) * 0.8, R() < 0.5 ? 0.7 : 0.93, 0.13, 0.015);
    for (let i = 0; i < 18; i++) dab(g, R() * N, R() * N, 20 + R() * 30, 3, -0.5 + R(), 0.62, 0.2);
  },
  stone(g, R) {
    fill(g);
    for (let i = 0; i < 24; i++) blot(g, R() * N, R() * N, 40 + R() * 80, R() < 0.5 ? 0.66 : 0.95, 0.35, (R() - 0.5) * 0.08);
    for (let i = 0; i < 110; i++) dab(g, R() * N, R() * N, 20 + R() * 50, 6 + R() * 12, (R() - 0.5) * 1.2, R() < 0.5 ? 0.66 : 0.97, 0.22, 0.01);
    for (let i = 0; i < 40; i++) dab(g, R() * N, R() * N, 6 + R() * 10, 3 + R() * 3, R() * 3, 0.55, 0.3);
  },
  masonry(g, R) {
    fill(g, 0.5);
    const rows = 8, h = N / rows;
    for (let r = 0; r < rows; r++) {
      let x = R() * 60; const x0 = x;
      while (x < x0 + N - 1) {
        let w = 70 + R() * 70; if (x0 + N - (x + w) < 50) w = x0 + N - x;
        const v = 0.76 + R() * 0.16, warm = (R() - 0.5) * 0.07;
        for (const o of [0, -N]) {
          const X = x + o + 3, Y = r * h + 3, W = w - 6, H = h - 6;
          g.fillStyle = col(v - 0.1, 1, warm); rrect(g, X, Y, W, H, 12); g.fill();
          g.fillStyle = col(v, 1, warm); rrect(g, X + 2, Y + 1, W - 6, H - 8, 11); g.fill();
          g.fillStyle = col(v + 0.12, 0.6, warm); rrect(g, X + 6, Y + 3, W - 18, 8, 4); g.fill();
        }
        x += w;
      }
    }
    for (let i = 0; i < 80; i++) dab(g, R() * N, R() * N, 20 + R() * 30, 6, (R() - 0.5), R() < 0.5 ? 0.65 : 1, 0.15);
  },
  clay(g, R) {
    fill(g);
    for (let i = 0; i < 30; i++) blot(g, R() * N, R() * N, 40 + R() * 70, R() < 0.5 ? 0.68 : 0.93, 0.35, 0.02);
    for (let i = 0; i < 80; i++) dab(g, R() * N, R() * N, 30 + R() * 60, 6 + R() * 10, 1.57 + (R() - 0.5) * 0.3, R() < 0.5 ? 0.68 : 0.96, 0.18, 0.02);
  },
  leaf(g, R) {
    fill(g, 0.62);
    const pts = []; for (let i = 0; i < 260; i++) pts.push([R() * N, R() * N, R()]);
    pts.sort((a, b) => a[1] - b[1]);
    for (const [x, y, k] of pts) {
      const s = 16 + k * 16, a = (R() - 0.5) * 1.6, v = 0.72 + R() * 0.26;
      wrap(g, x, y, s * 1.5, (g) => {
        g.rotate(a);
        const leaf = (dy, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, -s + dy); g.quadraticCurveTo(s * 0.9, dy, 0, s + dy); g.quadraticCurveTo(-s * 0.9, dy, 0, -s + dy); g.fill(); };
        leaf(7, col(0.5, 0.6)); leaf(0, col(v, 1, 0.03));
        g.fillStyle = col(v + 0.1, 0.5, 0.05); g.beginPath(); g.ellipse(-s * 0.12, -s * 0.25, s * 0.18, s * 0.4, 0, 0, 6.3); g.fill();
      });
    }
  },
  cloth(g, R) {
    fill(g);
    for (let i = 0; i < 20; i++) blot(g, R() * N, R() * N, 60 + R() * 60, R() < 0.5 ? 0.72 : 0.88, 0.3);
    for (let i = 0; i < N; i += 8) { g.fillStyle = col(0.7, 0.08); g.fillRect(i, 0, 3, N); g.fillRect(0, i, N, 3); }
  },
  gingham(g, R) {
    fill(g, 0.95);
    for (let i = 0; i < N; i += 128) { g.fillStyle = col(0.35, 0.45); g.fillRect(i, 0, 64, N); g.fillRect(0, i, N, 64); }
  },
  rope(g, R) {
    fill(g, 0.55);
    for (let i = -N; i < N * 2; i += 64) {
      g.lineCap = 'butt';
      g.strokeStyle = col(0.85, 1); g.lineWidth = 34; g.beginPath(); g.moveTo(i, -10); g.lineTo(i + N + 20, N + 10); g.stroke();
      g.strokeStyle = col(1, 0.6); g.lineWidth = 12; g.beginPath(); g.moveTo(i - 6, -10); g.lineTo(i + N + 14, N + 10); g.stroke();
    }
  },
  soil(g, R) {
    fill(g, 0.72);
    for (let i = 0; i < 160; i++) { const x = R() * N, y = R() * N, s = 10 + R() * 22; wrap(g, x, y, s * 1.5, (g) => { g.fillStyle = col(0.55, 0.6); g.beginPath(); g.ellipse(0, 5, s, s * 0.6, 0, 0, 6.3); g.fill(); g.fillStyle = col(0.85 + (x % 7) / 50, 0.8); g.beginPath(); g.ellipse(0, 0, s * 0.9, s * 0.55, 0, 0, 6.3); g.fill(); }); }
  },
  endgrain(g, R) {
    fill(g, 0.85);
    for (let r = 250; r > 10; r -= 22 + R() * 14) { g.strokeStyle = col(0.6, 0.45); g.lineWidth = 5 + R() * 5; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.2) { const rr = r * (1 + 0.04 * Math.sin(a * 3 + r)); g.lineTo(N / 2 + Math.cos(a) * rr, N / 2 + Math.sin(a) * rr); } g.closePath(); g.stroke(); }
    g.strokeStyle = col(0.45, 0.6); g.lineWidth = 6; g.beginPath(); g.moveTo(N / 2 + 20, N / 2); g.lineTo(N / 2 + 120, N / 2 + 20); g.lineTo(N / 2 + 230, N / 2 + 10); g.stroke();
  },
  shingle(g, R) { // distant roof pattern
    fill(g, 0.5); const rows = 8, h = N / rows, w = N / 6;
    for (let r = -1; r < rows; r++) for (let i = -1; i < 7; i++) {
      const k = noise(((i + 6) % 6) * 3.1 + 0.5, ((r + 8) % 8) * 1.7 + 0.3), x = i * w + (((r + 8) % 2) * w) / 2, y = r * h;
      g.fillStyle = col(0.45, 1); rrect(g, x + 1, y - 10, w - 2, h + 18, 16); g.fill();
      const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, col(0.6 + k * 0.1)); gr.addColorStop(1, col(0.85 + k * 0.15));
      g.fillStyle = gr; rrect(g, x + 3, y - 10, w - 6, h + 12, 14); g.fill();
    }
  },
  thatch(g, R) {
    fill(g, 0.7);
    for (let i = 0; i < 260; i++) dab(g, R() * N, R() * N, 60 + R() * 100, 4 + R() * 5, 1.57 + (R() - 0.5) * 0.15, R() < 0.5 ? 0.6 : 0.98, 0.4, 0.02);
  },
};

let arr;
export function surfaceArray() {
  if (arr) return arr;
  const names = Object.keys(L), data = new Uint8Array(N * N * 4 * names.length), c = canvas(), g = c.getContext('2d', { willReadFrequently: true });
  names.forEach((n, i) => { g.globalAlpha = 1; PAINT[n](g, rng(100 + i * 7)); data.set(g.getImageData(0, 0, N, N).data, i * N * N * 4); });
  arr = new THREE.DataArrayTexture(data, N, N, names.length);
  arr.wrapS = arr.wrapT = THREE.RepeatWrapping; arr.magFilter = THREE.LinearFilter; arr.minFilter = THREE.LinearMipmapLinearFilter; arr.generateMipmaps = true; arr.anisotropy = 4; arr.needsUpdate = true;
  return arr;
}

// ---------- lettering ----------
const FONT = '"Rockwell", "Roboto Slab", "Georgia", "Noto Serif", "DejaVu Serif", serif';

/** Paint a carved/painted sign face into a rect of a 2D context. */
export function paintSign(g, x, y, w, h, text, { bg = '#7a4a2c', fg = '#fff1cf', edge = '#e8b85a', seed = 3, icon = null, size = 0.62, shadow = 'rgba(35,14,4,0.65)' } = {}) {
  const R = rng(seed);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = R() < 0.5 ? 'rgba(40,15,5,0.10)' : 'rgba(255,230,190,0.07)';
    const yy = R() * h, xx = R() * w - 60, l = 80 + R() * w * 0.5; g.beginPath(); g.ellipse(xx + l / 2, yy, l / 2, 2 + R() * 7, 0, 0, 6.3); g.fill();
  }
  g.fillStyle = 'rgba(30,10,5,0.22)'; for (let i = 1; i < 3; i++) g.fillRect(0, (h * i) / 3, w, 2.5);
  const vg = g.createLinearGradient(0, 0, 0, h); vg.addColorStop(0, 'rgba(20,8,0,0.35)'); vg.addColorStop(0.18, 'rgba(0,0,0,0)'); vg.addColorStop(0.85, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,8,0,0.2)');
  g.fillStyle = vg; g.fillRect(0, 0, w, h);
  const m = h * 0.09;
  if (edge) { g.strokeStyle = edge; g.lineWidth = Math.max(3, h * 0.03); g.beginPath(); g.roundRect(m, m, w - 2 * m, h - 2 * m, h * 0.08); g.stroke(); }
  let cx = w / 2, maxW = w - m * 5;
  if (icon === 'ball') {
    const r = h * 0.27, bx = m * 2.6 + r, by = h / 2;
    g.fillStyle = 'rgba(30,10,0,0.5)'; g.beginPath(); g.arc(bx + 3, by + 4, r, 0, 6.3); g.fill();
    g.fillStyle = '#f6efe2'; g.beginPath(); g.arc(bx, by, r, 0, 6.3); g.fill();
    g.fillStyle = '#e2453a'; g.beginPath(); g.arc(bx, by, r, Math.PI, 0); g.fill();
    g.strokeStyle = '#2a2630'; g.lineWidth = r * 0.16; g.beginPath(); g.arc(bx, by, r, 0, 6.3); g.moveTo(bx - r, by); g.lineTo(bx + r, by); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, by, r * 0.3, 0, 6.3); g.fill(); g.stroke();
    cx = (bx + r + w - m) / 2; maxW = w - (bx + r) - m * 3.5;
  }
  let fs = h * size; g.font = `900 ${fs}px ${FONT}`;
  const tw = g.measureText(text).width; if (tw > maxW) { fs *= maxW / tw; g.font = `900 ${fs}px ${FONT}`; }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const ty = h / 2 + fs * 0.06;
  g.strokeStyle = shadow; g.fillStyle = shadow; g.lineWidth = fs * 0.14; g.strokeText(text, cx + fs * 0.04, ty + fs * 0.08); g.fillText(text, cx + fs * 0.04, ty + fs * 0.08);
  g.strokeStyle = fg; g.lineWidth = fs * 0.06; g.strokeText(text, cx, ty); g.fillStyle = fg; g.fillText(text, cx, ty);
  g.restore();
}

export function canvasTexture(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

/** Shelf-packed atlas of sign faces. */
export class SignAtlas {
  constructor(W = 2048, H = 1024) { this.c = canvas(W, H); this.g = this.c.getContext('2d'); this.W = W; this.H = H; this.x = 0; this.y = 0; this.row = 0; this.g.fillStyle = '#7a4a2c'; this.g.fillRect(0, 0, W, H); }
  add(text, aspect, o = {}, px = 160) {
    const h = px, w = Math.min(this.W - 8, Math.round(h * aspect));
    if (this.x + w + 8 > this.W) { this.x = 0; this.y += this.row + 8; this.row = 0; }
    const x = this.x + 4, y = this.y + 4; this.x += w + 8; this.row = Math.max(this.row, h);
    paintSign(this.g, x, y, w, h, text, o);
    return [x / this.W, 1 - (y + h) / this.H, (x + w) / this.W, 1 - y / this.H];
  }
  texture() { return (this.t ||= canvasTexture(this.c)); }
}
