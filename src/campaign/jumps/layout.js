import { curve, along } from '../geo.js';
import { noteSpot } from '../build/land/people.js';
import { compile, walkOf } from './shape.js';
import { PLACES } from './places.js';

// Adds the jump obstacles of places.js to the raw area definitions, before registry.js normalizes them.

/** Compiled sites per area id. */
export const JUMPS = {};

function place(D, j) {
  if (!j.on) return j;
  const [id, t, off = 0] = j.on, tr = (D.trails || []).find((q) => q.id === id);
  if (!tr) throw new Error('jumps: no trail ' + id);
  const p = along(tr.sharp ? tr.pts : curve(tr.pts, tr.w ?? 3.2), t, off);
  return { ...j, at: [p.x, p.z], yaw: p.fwd + (j.flip ? Math.PI : 0) };
}

function mapFor(list, prev) {
  return (g, ctx) => {
    prev?.(g, ctx);
    for (const S of list) {
      if (S.pool) {
        g.save(); g.translate(S.x, S.z); g.rotate(-S.yaw); g.fillStyle = 'rgba(60,150,210,.85)';
        g.fillRect(-S.pool.w, S.pool.v - S.pool.d, S.pool.w * 2, S.pool.d * 2); g.restore();
      }
      for (const b of S.blocks) {
        g.save(); g.translate(b.x, b.z); g.rotate(-b.yaw);
        g.fillStyle = b.wall ? 'rgba(90,70,55,.85)' : 'rgba(170,135,95,.9)';
        if (b.r) { g.beginPath(); g.arc(0, 0, b.r, 0, 7); g.fill(); } else g.fillRect(-b.hw, -b.hd, b.w, b.d);
        g.restore();
      }
    }
  };
}

export function installJumps(DEFS) {
  for (const [id, D] of Object.entries(DEFS)) {
    const P = PLACES[id] || {}, own = Array.isArray(D.jumps) ? D.jumps : [];
    if (!P.jumps && !own.length) continue;
    const trails = (P.trails || []).map((t) => ({ w: 3, kind: 'spur', ...t }));
    if (trails.length) D.trails = [...(D.trails || []), ...trails];
    const walk = walkOf(D), list = (JUMPS[id] = [...own, ...(P.jumps || [])].map((j) => compile(place(D, j), id, walk)));
    D.jumps = list;
    D.jumpTrails = trails;
    const finds = list.filter((S) => S.prize).map((S) => S.prize);
    if (finds.length) D.finds = [...(D.finds || []), ...finds];

    const keep = [];
    for (const S of list) {
      const [u0, v0, u1, v1] = S.box;
      for (let u = u0; u <= u1 + 1.9; u += 2) for (let v = v0 - 2; v <= v1 + 3.9; v += 2) keep.push([S.wx(Math.min(u, u1), Math.min(v, v1 + 2)), S.wz(Math.min(u, u1), Math.min(v, v1 + 2)), 2]);
    }
    D.keep = [...(Array.isArray(D.keep) ? D.keep : []), ...keep];
    for (const [x, z] of keep) noteSpot(id, x, z);
    D.mapPaint = mapFor(list, D.mapPaint);
  }
}
