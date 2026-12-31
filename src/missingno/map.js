import { G } from '../state.js';
import { clock } from '../core.js';
import { MISSINGNO } from './data.js';
import { AREA, SPOT, LEVEL, lurking, owed, beaten } from './rules.js';

// MissingNo. on the minimap and the atlas.

/** Encounter rows for the atlas's list of Pokémon on the water. */
export const missingnoOnMap = (area) => (area === AREA && (lurking() || (beaten() && G.S?.dex[MISSINGNO])) ? [[[MISSINGNO, LEVEL, LEVEL, 1]]] : []);

export function drawMissingnoMark(g, A, tx, ty, k, u) {
  if (A?.id !== AREA || !(lurking() || owed())) return;
  const x = tx(SPOT.x), y = ty(SPOT.z), s = Math.max(2.2 * u, 1.1 * k), tick = Math.floor(clock.t * 5);
  g.save();
  g.fillStyle = 'rgba(30,10,50,.55)'; g.beginPath(); g.arc(x, y, s * 3.4, 0, Math.PI * 2); g.fill();
  g.strokeStyle = tick % 2 ? '#ff5ad8' : '#5ae0ff'; g.lineWidth = 1.6 * u; g.setLineDash([s, s * 0.8]); g.stroke();
  const cols = ['#ff5ad8', '#5ae0ff', '#ffb050', '#f4f0ff'];
  const cells = [[0, -2], [1, -2], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  cells.forEach(([i, j], n) => {
    const jolt = (tick + j) % 7 === 0 ? s * 0.6 : 0;
    g.fillStyle = cols[(n + (tick % 5 === 0 ? 1 : 0)) % 4];
    g.fillRect(x + (i - 0.5) * s + jolt, y + j * s, s * 0.9, s * 0.9);
  });
  g.restore();
}
