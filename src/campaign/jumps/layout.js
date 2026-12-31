import { curve, along } from '../geo.js';
import { noteSpot } from '../build/land/people.js';
import { compile, walkOf } from './shape.js';
import { PLACES } from './places.js';

// Adds the jump crossings of places.js to the raw area definitions, before registry.js normalizes them.

/** Compiled crossings per area id. */
export const JUMPS = {};

const trailLine = (D, id) => {
  const t = (D.trails || []).find((q) => q.id === id);
  if (!t) throw new Error('jumps: no trail ' + id);
  return t.sharp ? t.pts : curve(t.pts, t.w ?? 3.2);
};

/** Resolves `on: [trailId | points, t]` into a position and heading. */
function place(D, j) {
  if (!j.on) return j;
  const [line, t, off = 0] = j.on, pts = typeof line === 'string' ? trailLine(D, line) : curve(line, 4);
  const p = along(pts, t, off);
  return { ...j, at: [p.x, p.z], yaw: p.fwd + (j.flip ? Math.PI : 0) };
}

function mapFor(list, prev) {
  return (g, ctx) => {
    prev?.(g, ctx);
    for (const J of list) {
      if (J.map === false) continue;
      g.save(); g.translate(J.x, J.z); g.rotate(-J.yaw);
      const half = Math.max(J.hd, 0.6);
      g.fillStyle = J.kind === 'hurdle' ? 'rgba(120,80,45,.9)' : J.kind === 'stones' || J.wet ? 'rgba(60,150,210,.9)' : 'rgba(60,40,35,.9)';
      if (!J.over) g.fillRect(-J.left, -half, J.left + J.right, half * 2);
      g.fillStyle = '#ffd45a';
      for (const p of J.perches) { g.beginPath(); g.arc(p.u, p.v, 0.8, 0, 7); g.fill(); }
      g.strokeStyle = '#ffd45a'; g.lineWidth = 0.7; g.lineCap = 'round'; g.lineJoin = 'round';
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-1.1, s * (half + 1.8)); g.lineTo(0, s * (half + 0.7)); g.lineTo(1.1, s * (half + 1.8)); g.stroke(); }
      g.restore();
    }
  };
}

export function installJumps(DEFS) {
  for (const [id, P] of Object.entries(PLACES)) {
    const D = DEFS[id]; if (!D) continue;
    const trails = (P.trails || []).map((t) => ({ w: 2.8, kind: 'spur', ...t }));
    if (trails.length) D.trails = [...(D.trails || []), ...trails];
    if (P.decks) D.decks = [...(D.decks || []), ...P.decks.map((d) => ({ bare: true, map: false, ...d }))];
    if (P.finds) D.finds = [...(D.finds || []), ...P.finds];
    const walk = walkOf({ ...D, ground: [...(D.ground || []), ...(P.decks || [])] });
    const list = (JUMPS[id] = [...(D.jumps || []), ...P.jumps].map((j) => compile(place(D, j), id, walk)));
    D.jumps = list;

    const keep = [];
    for (const J of list) for (let u = -J.left; u <= J.right + 0.01; u += 2.5) for (let v = -J.hd - 2; v <= J.hd + 2.01; v += Math.max(1.5, (J.hd * 2 + 4) / Math.ceil((J.hd * 2 + 4) / 3))) {
      if (Math.abs(u) > J.w + 1 && Math.abs(v) > J.hd + 0.5) continue;
      keep.push([J.wx(u, v), J.wz(u, v), 2.2]);
    }
    D.keep = [...(Array.isArray(D.keep) ? D.keep : []), ...keep];
    if (P.noteSpots) for (const [x, z] of keep) noteSpot(id, x, z);

    D.jumpTrails = trails;
    D.mapPaint = mapFor(list, D.mapPaint);
  }
  // crossings an area declares itself
  for (const [id, D] of Object.entries(DEFS)) {
    if (JUMPS[id] || !Array.isArray(D.jumps) || !D.jumps.length) continue;
    const walk = walkOf(D), list = (JUMPS[id] = D.jumps.map((j) => compile(place(D, j), id, walk)));
    D.jumps = list;
    D.mapPaint = mapFor(list, D.mapPaint);
  }
}
