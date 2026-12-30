import { smooth, noise, clamp } from '../../../core.js';
import { ANCHORS, GYM } from '../../anchors.js';

// Makes room for the portal structures while the overworld is built. Heights are never touched.

const SITES = Object.entries(ANCHORS).filter(([, a]) => a.clear).map(([id, a]) => ({ id, a, x: a.at[0], z: a.at[1], c: Math.cos(a.yaw), s: Math.sin(a.yaw) }));
const local = (S, x, z) => { const dx = x - S.x, dz = z - S.z; return [dx * S.c - dz * S.s, dx * S.s + dz * S.c]; };
const world = (S, u, v) => [S.x + u * S.c + v * S.s, S.z - u * S.s + v * S.c];
const boxD = ([hw, v0, v1], u, v) => Math.max(Math.abs(u) - hw, v0 - v, v - v1);
const TALL = /tree|autumn|maple|ginkgo|great|ancient|canopy|willow|birch|pine|blossom|cliff|spire/;

/** Before the regions are dressed: keeps Viridian's garden props off the Gym plot and its forecourt. */
export function reserveAnchors(take) {
  const S = SITES.find((q) => q.id === 'vir_gym'); if (!S) return;
  for (let v = -GYM.d - 1; v <= 1; v += 2.5) for (let u = -GYM.w / 2; u <= GYM.w / 2; u += 2.5) take(...world(S, u, v), 2.2);
  for (let v = 1; v <= 9; v += 2) for (const u of [-2, 0, 2]) take(...world(S, u, v), 1.8);
}

function paint(F, S, R, fn) {
  const i0 = clamp(Math.floor((S.x - R - F.x0) / F.step), 0, F.nx - 1), i1 = clamp(Math.ceil((S.x + R - F.x0) / F.step), 0, F.nx - 1);
  const j0 = clamp(Math.floor((S.z - R - F.z0) / F.step), 0, F.nz - 1), j1 = clamp(Math.ceil((S.z + R - F.z0) / F.step), 0, F.nz - 1);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = F.x0 + i * F.step, z = F.z0 + j * F.step; fn(x, z, (j * F.nx + i) * 4, ...local(S, x, z)); }
}

/** After the regions are dressed and before terrain, grass and plants are made. */
export function clearAnchors(area, F, items) {
  let n = 0;
  const gone = [];
  for (const it of items) {
    let hit = false;
    for (const S of SITES) {
      if (Math.abs(it.x - S.x) > 30 || Math.abs(it.z - S.z) > 30) continue;
      const [u, v] = local(S, it.x, it.z), tall = TALL.test(it.kind);
      // trees need more room so crowns stay off the structures; low plants only leave the footprint
      const d = tall ? boxD(S.a.clear, u, v) - 1.5 * (it.s || 1) : boxD([S.a.clear[0] - 1.5, S.a.clear[1] + (S.a.path?.[1] ? 0 : 1), S.a.path?.[0] ?? 3], u, v);
      if (d < 0 && (tall || Math.abs(u) < (v > 0 ? 2.6 : S.a.clear[0]))) { hit = true; break; }
    }
    if (hit) gone.push(it); else items[n++] = it;
  }
  items.length = n;
  for (const it of gone) for (const c of area.near(it.x, it.z)) if (c.r && Math.abs(c.x - it.x) < 0.01 && Math.abs(c.z - it.z) < 0.01) c.off = true;

  for (const S of SITES) {
    const [fwd, back] = S.a.path || [0, 0], gym = S.id === 'vir_gym', cave = !back;
    paint(F, S, 24, (x, z, k, u, v) => {
      const wob = (noise(x * 0.4, z * 0.4) - 0.5) * 1.2;
      // the road bends away behind a gate
      const bend = v < 0 ? Math.sin(-v * 0.18) * 1.5 : 0;
      const hw = gym ? 2.0 + smooth(5, 1, v) * 1.2 : 1.7;
      let d = Math.max(Math.abs(u - bend) - hw, v - fwd, (cave ? -2.5 : -back) - v);
      if (cave && !gym) d = Math.min(d, Math.hypot(u, v - 0.5) - 2.8);
      const w = smooth(0.7, -0.6, d + wob) * (back ? smooth(-back, -back + 5, v) : 1);
      if (w > 0 && F.B[k + 1] < 60) { F.A[k] = Math.max(F.A[k], Math.round(w * 255)); F.B[k] = Math.round(F.B[k] * (1 - smooth(0.1, 0.5, w))); }
      const foot = gym ? boxD([GYM.w / 2 + 0.5, -GYM.d - 1.7, -1], u, v) : cave ? boxD([S.a.clear[0] - 2, S.a.clear[1] + 3, -1.5], u, v) : 9;
      if (foot < 3) { F.B[k] = Math.min(F.B[k], Math.round(255 * smooth(0, 1, foot))); F.A[k + 3] = Math.min(F.A[k + 3], Math.round(255 * (0.6 + 0.4 * smooth(-0.5, 3, foot)))); }
    });
  }
  for (const k of ['uFieldA', 'uFieldB']) if (F.uniforms?.[k]) F.uniforms[k].value.needsUpdate = true;
}
