import { clamp } from '../../core.js';

// Walkable tunnel of Mt. Moon: [x, z, half width].
export const CAVE_PATH = [[0, 40, 6], [0, 26, 6], [-14, 14, 9], [-6, 0, 6], [12, -8, 10], [10, -24, 6], [-4, -34, 9], [-4, -48, 5]];
// Small walkable bays off the tunnel, so that pickups authored at its edge stay on the floor.
export const CAVE_NOOKS = [[-17.5, 4.5, 2.6]];

// Centres of the named side chambers: [x, z, radius].
export const CHAMBERS = { hollow: [29, 24, 8.5], dig: [62, 30, 7.8], basin: [-34, 40, 8], grotto: [-55, 4, 8.5] };

// Side tunnels. All of them open from the stretch before the first story gate (z > -8) and stay
// there, so the gates in src/story.js cannot be skipped or set off early.
// Points are [x, z, half width?]; corners are rounded.
export const CAVE_TUNNELS = [
  // Leaves the entrance mine, crosses Glowcap Hollow and rejoins the main tunnel below the Rocket dig.
  { id: 'drift', kind: 'loop', w: 3.8, pts: [[2, 39], [11, 39.2], [19, 37.5], [25, 32, 4.4], CHAMBERS.hollow, [28, 17, 5], [22.5, 12.5, 3.8], [16.5, 8.8, 3.6], [11.5, 5.6, 3.6], [6.8, 3.0, 3.7], [3.6, -1.2, 4]] },
  { id: 'dig', kind: 'spur', w: 3.4, pts: [[29, 24], [39, 27.5], [46, 30], [54, 30.5, 3.8], CHAMBERS.dig] },
  { id: 'basin', kind: 'spur', w: 3.6, pts: [[-3, 26.5], [-11, 32], [-19, 37], [-26, 39.5, 4], CHAMBERS.basin] },
  // A dogleg right behind the mouth hides the way in.
  { id: 'grotto', kind: 'hidden', w: 2.5, pts: [[-34, 40], [-35, 33], [-35.5, 28], [-37.5, 25], [-43, 24], [-49, 23.5], [-52.5, 20], [-53, 15], [-53.5, 11, 4], CHAMBERS.grotto] },
].map((t) => ({ ...t, pts: curve(t.pts, t.w) }));
export const TUNNEL = Object.fromEntries(CAVE_TUNNELS.map((t) => [t.id, t]));

// Catmull-Rom through the authored points.
function curve(pts, w) {
  const P = pts.map(([x, z, r = w]) => [x, z, r]), out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
    const n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 3));
    for (let k = 0; k < n; k++) {
      const t = k / n, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([f(0), f(1), b[2] + (c[2] - b[2]) * t * t * (3 - 2 * t)]);
    }
  }
  out.push(P[P.length - 1]); return out;
}

function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - (a[2] + (b[2] - a[2]) * t);
}

/** Signed distance to the edge of the main tunnel alone (negative inside). */
export function mainD(x, z) {
  let best = 1e9;
  for (let i = 0; i < CAVE_PATH.length - 1; i++) best = Math.min(best, segDist(x, z, CAVE_PATH[i], CAVE_PATH[i + 1]));
  for (const [nx, nz, r] of CAVE_NOOKS) best = Math.min(best, Math.hypot(x - nx, z - nz) - r);
  return best;
}

for (const t of CAVE_TUNNELS) {
  t.box = [1e9, 1e9, -1e9, -1e9];
  for (const [x, z, w] of t.pts) t.box = [Math.min(t.box[0], x - w), Math.min(t.box[1], z - w), Math.max(t.box[2], x + w), Math.max(t.box[3], z + w)];
}
const outside = (b, x, z) => Math.max(b[0] - x, x - b[2], b[1] - z, z - b[3], 0);

// Segments packed flat: [ax, az, dx, dz, 1/len², w0, dw, reach]
for (const t of CAVE_TUNNELS) {
  t.segs = new Float64Array((t.pts.length - 1) * 8);
  for (let i = 0; i < t.pts.length - 1; i++) {
    const [ax, az, aw] = t.pts[i], [bx, bz, bw] = t.pts[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    t.segs.set([ax, az, dx, dz, 1 / l2, aw, bw - aw, Math.sqrt(l2) + Math.max(aw, bw)], i * 8);
  }
}

/** Signed distance to the edge of one side tunnel, capped at `limit`. */
export function tunnelD(t, x, z, limit = 1e9) {
  const S = t.segs; let best = limit;
  for (let i = 0; i < S.length; i += 8) {
    const px = x - S[i], pz = z - S[i + 1], far = best + S[i + 7];
    if (px > far || px < -far || pz > far || pz < -far) continue;
    const dx = S[i + 2], dz = S[i + 3];
    let u = (px * dx + pz * dz) * S[i + 4]; u = u < 0 ? 0 : u > 1 ? 1 : u;
    const qx = px - dx * u, qz = pz - dz * u, d = Math.sqrt(qx * qx + qz * qz) - (S[i + 5] + S[i + 6] * u);
    if (d < best) best = d;
  }
  return best;
}
/** Signed distance to the edge of the nearest side tunnel, capped at `limit`. */
export function sideD(x, z, limit = 1e9) {
  let best = limit;
  for (const t of CAVE_TUNNELS) { const o = outside(t.box, x, z); if (o === 0 || o < best) best = tunnelD(t, x, z, best); }
  return best;
}
/** Signed distance to the edge of the walkable cave (negative inside). */
export function caveD(x, z) { return sideD(x, z, mainD(x, z)); }

/** Samples along a side tunnel every `step` metres: [{ x, z, w, dx, dz, u }]. (dx, dz) is the heading. */
export function alongTunnel(t, step = 3) {
  const P = t.pts, out = []; let total = 0;
  for (let i = 0; i < P.length - 1; i++) total += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
  let acc = 0, next = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, az, aw] = P[i], [bx, bz, bw] = P[i + 1], l = Math.hypot(bx - ax, bz - az) || 1e-6, dx = (bx - ax) / l, dz = (bz - az) / l;
    for (; next < acc + l; next += step) { const s = next - acc; out.push({ x: ax + dx * s, z: az + dz * s, w: aw + (bw - aw) * (s / l), dx, dz, u: (acc + s) / total }); }
    acc += l;
  }
  return out;
}

// Box [x0, z0, x1, z1] around the walkable cave.
export const CAVE_BOX = CAVE_TUNNELS.reduce((b, { box: [x0, z0, x1, z1] }) => [Math.min(b[0], Math.floor(x0 - 2)), Math.min(b[1], Math.floor(z0 - 2)), Math.max(b[2], Math.ceil(x1 + 2)), Math.max(b[3], Math.ceil(z1 + 2))], [-26, -56, 26, 48]);

/** caveD without the hidden tunnels, for the map before they are found. */
export function openCaveD(x, z) {
  let best = mainD(x, z);
  for (const t of CAVE_TUNNELS) if (t.kind !== 'hidden') best = tunnelD(t, x, z, best);
  return best;
}
