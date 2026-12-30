import { anim, ease, clamp, smooth } from '../../core.js';
import { addRareWipe } from '../../rare/wipe.js';
export { isRareWipe } from '../../rare/wipe.js';

// Screen transitions drawn on a 2D canvas and driven by the game clock.

let cv, g, W = 0, H = 0, cur = null;
const INK = '#0b1020';

function ensure() {
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'wipe'; document.getElementById('ui').append(cv); g = cv.getContext('2d'); }
  const s = Math.min(1, 1280 / Math.max(innerWidth, 1));
  W = Math.round(innerWidth * s); H = Math.round(innerHeight * s);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  cv.style.display = 'block'; document.getElementById('ui').classList.add('wiping');
}
export function clearWipe() { cur = null; if (cv) { cv.style.display = 'none'; cv.parentNode.classList.remove('wiping'); } }

function ballMark(x, y, r, rot, a, col) {
  g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = a;
  g.lineWidth = r * 0.16; g.strokeStyle = col; g.fillStyle = col;
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(0, 0, r, Math.PI, 0); g.fill();
  g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke();
  g.fillStyle = INK; g.beginPath(); g.arc(0, 0, r * 0.36, 0, 7); g.fill();
  g.fillStyle = col; g.beginPath(); g.arc(0, 0, r * 0.2, 0, 7); g.fill();
  g.restore();
}

// Each painter covers fraction k (0 clear .. 1 covered).
const PAINT = {
  // soft iris closing on the player
  iris(k, o) {
    const R = Math.hypot(Math.max(o.x, W - o.x), Math.max(o.y, H - o.y)) + 40, r = R * (1 - k), soft = 30 + r * 0.12;
    g.fillStyle = o.col;
    if (r < 1) { g.fillRect(0, 0, W, H); return; }
    const gr = g.createRadialGradient(o.x, o.y, Math.max(0, r - soft), o.x, o.y, r);
    gr.addColorStop(0, o.col + '00'); gr.addColorStop(1, o.col);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.35 * Math.sin(k * Math.PI); g.strokeStyle = o.edge; g.lineWidth = 3; g.beginPath(); g.arc(o.x, o.y, r, 0, 7); g.stroke(); g.globalAlpha = 1;
  },
  // swirling blades for wild encounters
  swirl(k, o) {
    const R = Math.hypot(W, H), n = 8, span = (Math.PI * 2) / n;
    for (const [lag, col] of [[0, o.edge], [1, o.col]]) {
      const q = clamp(k, 0, 1), trim = lag * Math.min(0.07, q * 0.5); if (q <= 0) continue;
      g.fillStyle = col; g.beginPath();
      for (let i = 0; i < n; i++) {
        const a0 = i * span + (1 - q) * -1.6;
        g.moveTo(o.x, o.y);
        for (let j = 0; j <= 12; j++) { const t = j / 12, a = a0 + t * 1.8; g.lineTo(o.x + Math.cos(a) * R * t, o.y + Math.sin(a) * R * t); }
        for (let j = 12; j >= 0; j--) { const t = j / 12, w = span * 1.02 * clamp(q * 1.5 - (1 - t) * 0.5, 0, 1), a = a0 + t * 1.8 + Math.max(0, w - trim * (1 - q)); g.lineTo(o.x + Math.cos(a) * R * t, o.y + Math.sin(a) * R * t); }
        g.closePath();
      }
      g.fill();
    }
  },
  // staggered diagonal slashes for trainer battles
  slash(k, o) {
    const n = 7, bh = H / n, sk = H * 0.35;
    for (const [lag, col] of [[0, '#fff4dc'], [0.012, o.edge], [0.07, o.col]]) {
      g.fillStyle = col;
      for (let i = 0; i < n; i++) {
        const q = ease.out(clamp(((k - lag) / (1 - lag)) * 1.6 - ((i * 3) % n) / n * 0.6, 0, 1)); if (q <= 0) continue;
        const y0 = i * bh - 1, y1 = y0 + bh + 2, len = (W + sk * 2) * q, dir = i % 2 ? -1 : 1;
        g.save(); if (dir < 0) { g.translate(W, 0); g.scale(-1, 1); }
        const x = -sk + len;
        g.beginPath(); g.moveTo(-sk, y0); g.lineTo(x + bh * 0.5, y0); g.lineTo(x, y1); g.lineTo(-sk, y1); g.closePath(); g.fill();
        g.restore();
      }
    }
  },
  // two halves of a giant ball closing for boss fights
  halves(k, o) {
    const e = k, off = (1 - e) * (H * 0.75 + 60);
    for (const s of [-1, 1]) {
      g.save(); g.translate(W / 2, H / 2 + s * off); g.rotate(-0.12 * (1 - e)); g.scale(1, s);
      g.fillStyle = INK; g.fillRect(-W, -1, W * 2, H);
      g.fillStyle = o.edge; g.fillRect(-W, 16, W * 2, 6);
      const gr = g.createLinearGradient(0, 22, 0, H * 0.5); gr.addColorStop(0, s < 0 ? o.top : o.col); gr.addColorStop(1, s < 0 ? '#5e1424' : INK);
      g.fillStyle = gr; g.fillRect(-W, 22, W * 2, H);
      g.restore();
    }
    if (k > 0.85) { const a = (k - 0.85) / 0.15; g.fillStyle = INK; g.beginPath(); g.arc(W / 2, H / 2, H * 0.16 * a, 0, 7); g.fill(); g.strokeStyle = o.edge; g.lineWidth = 8; g.stroke(); }
  },
  // reveal: the cover splits apart
  split(k, o) {
    const e = 1 - k;
    for (const s of [-1, 1]) {
      g.save(); g.translate(W / 2, H / 2); g.rotate(-0.25);
      g.beginPath(); g.rect(-W * 1.5, s < 0 ? -H * 2 : -1, W * 3, H * 2 + 1); g.clip();
      g.translate(s * e * W * 0.5, s * e * H * 0.9);
      g.fillStyle = o.col; g.fillRect(-W * 2, -H * 2, W * 4, H * 4);
      g.fillStyle = o.edge; g.fillRect(-W * 2, s < 0 ? -10 : 0, W * 4, 10);
      g.restore();
    }
  },
};

const STYLES = {
  door: { kind: 'iris', col: INK, edge: '#f6cf72', in: 0.34, out: 0.42 },
  outside: { kind: 'iris', col: '#fff6e0', edge: '#ffffff', in: 0.32, out: 0.5 },
  cave: { kind: 'iris', col: '#07060c', edge: '#8a90ff', in: 0.4, out: 0.5 },
  wild: { kind: 'swirl', col: INK, edge: '#f6cf72', in: 0.6, out: 0.45, reveal: 'split', mark: '#f6cf72' },
  trainer: { kind: 'slash', col: INK, edge: '#ef4b3f', in: 0.6, out: 0.45, reveal: 'split', mark: '#ffffff' },
  boss: { kind: 'halves', col: '#2a3560', top: '#c8323a', edge: '#f6cf72', in: 0.65, out: 0.5, reveal: 'split', mark: '#f6cf72' },
};
addRareWipe(PAINT, STYLES);

function paint(kind, k, o, markA = 0) {
  g.clearRect(0, 0, W, H);
  if (k >= 1) { g.fillStyle = o.col; g.fillRect(0, 0, W, H); if (kind === 'halves') PAINT.halves(1, o); }
  else if (k > 0) PAINT[kind](k, o, g, W, H);
  if (o.mark && markA > 0) ballMark(W / 2, H / 2, H * 0.07 * (0.7 + 0.3 * markA), (1 - markA) * -2, markA, o.mark);
}

/** Cover the screen. (x, y) is the focus in 0..1 screen space. */
export async function wipeIn(style, x = 0.5, y = 0.5, tick, pace = 1) {
  ensure();
  const S = STYLES[style], o = (cur = { ...S, in: S.in * pace, out: S.out * pace, x: clamp(x, 0.15, 0.85) * W, y: clamp(y, 0.15, 0.85) * H });
  await anim(o.in, (k) => { if (cur !== o) return; paint(o.kind, o.kind === 'iris' ? ease.io(k) : k, o, smooth(0.7, 1, k)); tick?.(k); }, ease.lin);
  if (cur === o) paint(o.kind, 1, o, 1);
}
export async function wipeOut(x = 0.5, y = 0.5) {
  const o = cur; if (!o) return;
  o.x = clamp(x, 0.15, 0.85) * W; o.y = clamp(y, 0.15, 0.85) * H;
  const kind = o.reveal || o.kind;
  if (o.kind === 'halves') o.col = INK;
  await anim(o.out, (k) => { if (cur !== o) return; paint(kind, 1 - (kind === 'split' ? ease.io(k) : ease.out(k) * 0.5 + k * 0.5), o, 1 - smooth(0, 0.3, k)); }, ease.lin);
  if (cur === o) clearWipe();
}
