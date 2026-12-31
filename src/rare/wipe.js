// Star-iris transition into a rare encounter. Registered by src/hd/play/wipe.js.
import { isRare } from './data.js';

export const isRareWipe = (B) => !B.trainer && isRare(B.foes?.[0]?.id);

const TAU = Math.PI * 2;
const ease = (k) => k * k * (3 - 2 * k);

// A four-pointed sparkle with curved sides.
function starPath(g, x, y, r, rot) {
  const at = (a, d) => [x + Math.cos(a) * d, y + Math.sin(a) * d];
  g.beginPath(); g.moveTo(...at(rot, r));
  for (let i = 0; i < 4; i++) { const a = rot + (i * TAU) / 4; g.quadraticCurveTo(...at(a + TAU / 8, r * 0.28), ...at(a + TAU / 4, r)); }
  g.closePath();
}

export function addRareWipe(PAINT, STYLES) {
  PAINT.rarestar ||= (k, o, g, W, H) => {
    const R = Math.hypot(W, H) * 1.5, e = ease(k), r = R * (1 - e) ** 1.6, rot = 0.3 + e * 1.3;
    const cover = (rr, fill, turn) => {
      g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
      starPath(g, o.x, o.y, Math.max(0.01, rr), turn); g.rect(W, 0, -W, H);
      g.fillStyle = fill; g.fill('evenodd'); g.restore();
    };
    cover(r * 0.88, '#fff6dc', rot - 0.2);
    cover(r * 0.93, o.edge, rot - 0.1);
    cover(r, o.col, rot);
    g.fillStyle = '#fff3c8';
    for (let i = 0; i < 28; i++) {
      const a = i * 2.4, d = r * 1.0 + ((i * 97) % 300) * (H / 720) + 20, s = (3 + (i % 4) * 2.5) * (H / 720) * Math.min(1, k * 3);
      const x = o.x + Math.cos(a) * d, y = o.y + Math.sin(a) * d;
      g.beginPath(); g.moveTo(x, y - s * 2); g.lineTo(x + s * 0.5, y); g.lineTo(x, y + s * 2); g.lineTo(x - s * 0.5, y); g.fill();
      g.beginPath(); g.moveTo(x - s * 2, y); g.lineTo(x, y + s * 0.5); g.lineTo(x + s * 2, y); g.lineTo(x, y - s * 0.5); g.fill();
    }
  };
  STYLES.rare ||= { kind: 'rarestar', col: '#1c1240', edge: '#c8a0ff', in: 0.85, out: 0.6, reveal: 'rarestar', mark: '#ffe08a' };
}
