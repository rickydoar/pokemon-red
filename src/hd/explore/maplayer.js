import { G } from '../../state.js';
import { SECRETS, seen, placeInfo } from './progress.js';

// Discovered hidden trails drawn over the minimap and the full map.

const MINT = '#7ff0d0', DEEP = '#0f3a44';

function star(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 - Math.PI / 2, k = i % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
  g.closePath();
}

export function drawSecretMark(g, x, y, r) {
  g.save(); g.lineJoin = 'round';
  g.fillStyle = 'rgba(12,40,52,.88)'; g.strokeStyle = MINT; g.lineWidth = r * 0.22;
  g.beginPath(); g.arc(x, y, r * 1.25, 0, 7); g.fill(); g.stroke();
  star(g, x, y, r); g.fillStyle = MINT; g.fill();
  star(g, x, y, r * 0.45); g.fillStyle = '#f0fffa'; g.fill();
  g.restore();
}

const shown = (area) => (G.S ? SECRETS.filter((p) => (p.area || 'world') === area && p.map !== false && seen(p)) : []);

/**
 * Paths under the other markers. `k` is pixels per metre, `u` the interface scale.
 * `near` limits drawing to trails around { x, z, r }.
 */
export function drawSecretPaths(g, area, tx, ty, k, u, near) {
  const list = shown(area); if (!list.length) return;
  g.save(); g.lineCap = g.lineJoin = 'round';
  for (const p of list) {
    const o = placeInfo(p), b = o.box;
    if (near && (b[2] < near.x - near.r || b[0] > near.x + near.r || b[3] < near.z - near.r || b[1] > near.z + near.r)) continue;
    if (p.pts) {
      const line = () => { g.beginPath(); o.pts.forEach((q, i) => (i ? g.lineTo(tx(q[0]), ty(q[1])) : g.moveTo(tx(q[0]), ty(q[1])))); };
      // the clearing and the strip, opened up in the undergrowth
      const wide = Math.max(p.w * 1.7 * k, 4.5 * u);
      g.fillStyle = 'rgba(190,250,215,.34)'; g.strokeStyle = 'rgba(190,250,215,.34)';
      g.lineWidth = wide; line(); g.stroke();
      g.beginPath(); g.arc(tx(o.x), ty(o.z), Math.max(o.r * k, 5 * u), 0, 7); g.fill();
      const w = Math.max(1.5 * k, 2.2 * u);
      line(); g.strokeStyle = 'rgba(15,58,68,.75)'; g.lineWidth = w * 1.9; g.stroke();
      g.strokeStyle = '#e9fbe9'; g.lineWidth = w; g.stroke();
      g.setLineDash([w * 1.6, w * 2.2]); g.strokeStyle = '#2fb894'; g.lineWidth = w * 0.8; g.stroke(); g.setLineDash([]);
    } else {
      g.beginPath(); g.arc(tx(o.x), ty(o.z), Math.max(o.r * k, 5 * u), 0, 7);
      g.fillStyle = 'rgba(127,240,208,.18)'; g.fill();
      g.setLineDash([3 * u, 3 * u]); g.strokeStyle = MINT; g.lineWidth = 1.5 * u; g.stroke(); g.setLineDash([]);
    }
  }
  g.restore();
}

/** Markers over the paths; names appear once the full map is zoomed in. */
export function drawSecretMarks(g, area, tx, ty, r, u, names = 0, near) {
  const list = shown(area); if (!list.length) return;
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const p of list) {
    const o = placeInfo(p);
    if (near && (Math.abs(o.x - near.x) > near.r || Math.abs(o.z - near.z) > near.r)) continue;
    const x = tx(o.x), y = ty(o.z);
    drawSecretMark(g, x, y, r);
    if (names > 0.01 && p.name) {
      g.globalAlpha = Math.min(1, names);
      g.font = `italic 700 ${Math.round(13.5 * u)}px "HD Serif", Georgia, serif`;
      g.strokeStyle = DEEP; g.lineWidth = 4 * u; g.strokeText(p.name, x, y + r + 11 * u);
      g.fillStyle = '#c8fff0'; g.fillText(p.name, x, y + r + 11 * u);
      g.globalAlpha = 1;
    }
  }
  g.restore();
}
