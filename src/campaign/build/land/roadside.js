import { rng } from '../../../core.js';
import { railFence, routeLantern } from '../../../hd/town/props.js';
import { toro } from './gates.js';
import { spotsIn } from './people.js';

// Short runs of fence and the odd lantern just beyond the edge of walkable ground.

export function roadside(ctx, S, T) {
  const Dr = T.dress, { F, D } = ctx;
  if ((!Dr.fence && !Dr.lamps) || T.roadside === false) return;
  const R = rng(S.seed + 404), [x0, z0, x1, z1] = ctx.box, E = S.main;
  const grad = (x, z) => { const gx = E(x + 1, z) - E(x - 1, z), gz = E(x, z + 1) - E(x, z - 1), l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; };
  const snap = (x, z, w) => { for (let i = 0; i < 3; i++) { const [gx, gz] = grad(x, z), d = E(x, z) - w; x -= gx * d; z -= gz * d; } return [x, z]; };
  const people = [...spotsIn(D.id), ...(Array.isArray(D.keep) ? D.keep.filter(Array.isArray) : []), ...D.blocks.map((b) => [b.x, b.z])];
  const ok = (x, z, r) => !S.inHole(x, z, 3) && !ctx.A.blocked(x, z, 1.5) && people.every(([a, b]) => Math.hypot(a - x, b - z) > 5) && S.out(x, z) > 0.4 && S.shore(x, z) > 3 && S.slope(x, z) < 0.45 && ctx.free(x, z, r) && S.road(x, z) > 1 && (D.deckSet.empty || D.deckSet.d(x, z, 5) > 4) && S.gates.every((g) => Math.hypot(g.x - x, g.z - z) > 14);
  const placed = [], far = (x, z, d) => placed.every(([a, b]) => Math.hypot(a - x, b - z) > d);
  const jobs = [];
  const want = Dr.lamps ? 10 : Math.round(6 * Dr.fence);
  for (let i = 0; i < 1500 && placed.length < want; i++) {
    let x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0);
    const e = E(x, z); if (e < -2 || e > 6 || !far(x, z, Dr.lamps ? 28 : 45)) continue;
    [x, z] = snap(x, z, 1.1);
    if (!ok(x, z, 1)) continue;
    if (Dr.lamps) {
      const [gx, gz] = grad(x, z);
      jobs.push((C) => { C.K.push(x, F.height(x, z), z, Math.atan2(-gx, -gz)); if (T.name === 'dusk') toro(C.K, 0, 0, 0xffc890, 1); else routeLantern(C.K); C.K.pop(); });
      ctx.take(x, z, 1.2); placed.push([x, z]);
      continue;
    }
    const pts = [[x, z]], [gx, gz] = grad(x, z); let tx = -gz, tz = gx;
    for (let j = 0; j < 5; j++) {
      const [px, pz] = pts[pts.length - 1], [nx, nz] = snap(px + tx * 2.2, pz + tz * 2.2, 1.1);
      if (!ok(nx, nz, 0.6) || Math.abs(F.height(nx, nz) - F.height(px, pz)) > 0.8) break;
      const l = Math.hypot(nx - px, nz - pz) || 1; tx = (nx - px) / l; tz = (nz - pz) / l; pts.push([nx, nz]);
    }
    if (pts.length < 4) continue;
    for (const [px, pz] of pts) ctx.take(px, pz, 0.9);
    placed.push([x, z]);
    jobs.push((C) => railFence({ ...C, rect() {}, circ() {}, block() {} }, pts, T.name === 'autumn' ? 0x9a6a48 : 0xa8744a));
  }
  if (jobs.length) ctx.site.chunk(0, 0, 0, 0, (C) => { for (const j of jobs) j(C); }, 200);
}
