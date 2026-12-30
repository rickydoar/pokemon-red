import { GYM } from '../../layout/gym.js';

// Geometry questions about the gym's floor plan, answered from GYM.rooms.

export const ROOMS = GYM.rooms;
export const LIST = Object.entries(ROOMS);
export const mid = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
export const inRoom = (r, x, z, m = 0) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
export const inside = (x, z) => LIST.some(([, r]) => inRoom(r, x, z));
export const roomAt = (x, z) => LIST.find(([, r]) => inRoom(r, x, z))?.[0];

/** Distance from (x,z) to the nearest floor. */
export function floorD(x, z) {
  let d = 1e9;
  for (const [, r] of LIST) { const q = Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3])); if (q < d) d = q; }
  return d;
}

export const BOUNDS = LIST.reduce((b, [, r]) => [Math.min(b[0], r[0]), Math.min(b[1], r[1]), Math.max(b[2], r[2]), Math.max(b[3], r[3])], [1e9, 1e9, -1e9, -1e9]);

/**
 * Tallest thing that may stand at (x,z) without hiding floor to its north from the fixed camera.
 * `spread` widens the test sideways for the camera's small yaw range.
 */
export function headroom(x, z, spread = 1.5) {
  let gap = 1e9;
  for (const [, r] of LIST) {
    if (x < r[0] - spread || x > r[2] + spread || r[1] > z) continue;
    const side = Math.max(r[0] - x, 0, x - r[2]);
    gap = Math.min(gap, Math.max(0, z - r[3]) + side * 1.5);
  }
  return gap > 1e8 ? 40 : 0.7 + gap * 0.62;
}

/** Solid stretches of each room's edge. n points out of the room. */
export function wallRuns() {
  const out = [];
  for (const [name, [x0, z0, x1, z1]] of LIST) {
    const sides = [[x0, z0, 1, 0, x1 - x0, 0, -1], [x0, z1, 1, 0, x1 - x0, 0, 1], [x0, z0, 0, 1, z1 - z0, -1, 0], [x1, z0, 0, 1, z1 - z0, 1, 0]];
    for (const [sx, sz, dx, dz, len, nx, nz] of sides) {
      const n = Math.ceil(len / 0.25), st = len / n; let run = -1;
      for (let i = 0; i <= n; i++) {
        const m = (i + 0.5) * st, solid = i < n && !inside(sx + dx * m + nx * 0.1, sz + dz * m + nz * 0.1);
        if (solid && run < 0) run = i;
        if (!solid && run >= 0) {
          const a = run * st, b = i * st;
          out.push({ room: name, ax: sx + dx * a, az: sz + dz * a, bx: sx + dx * b, bz: sz + dz * b, len: b - a, dx, dz, nx, nz,
            cx: sx + dx * (a + b) / 2, cz: sz + dz * (a + b) / 2, ry: Math.atan2(-nx, -nz) });
          run = -1;
        }
      }
    }
  }
  return out;
}

export const segD = (x, z, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};
export const ridePath = (a) => [a.at, ...a.path];
export function rideD(x, z) {
  let d = 1e9;
  for (const a of GYM.arrows) { const p = ridePath(a); for (let i = 0; i < p.length - 1; i++) d = Math.min(d, segD(x, z, p[i], p[i + 1])); }
  return d;
}
export const keepD = (x, z) => Math.min(...Object.values(GYM.spots).map((s) => Math.hypot(s[0] - x, s[1] - z)));

/** One switch per gate: where it lies and the groove that leads to its gate. */
export const SWITCHES = GYM.gates.map((g) => {
  const a = GYM.arrows.find((q) => q.opens === g.flag);
  if (!a) return { gate: g, flag: g.flag, at: null, groove: [], bonus: !!g.side };
  const at = a.path[a.press ?? 0], groove = [at];
  for (let i = (a.press ?? 0) + 1; i < a.path.length; i++) {
    const p = a.path[i - 1], q = a.path[i];
    if (segD(g.at[0], g.at[1], p, q) < 0.5) break;
    groove.push(q);
  }
  groove.push(g.at);
  return { gate: g, flag: g.flag, at, groove, bonus: !!(a.bonus || g.side), arrow: a };
});
