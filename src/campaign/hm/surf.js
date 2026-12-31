import { G } from '../../state.js';
import { smooth, clamp } from '../../core.js';
import { sfx } from '../../audio.js';
import { quiet } from '../build/traversal/fx.js';
import { buildCurrents } from './view/surf.js';
import { has, dist, owns } from './common.js';
import { ensure } from './story.js';

// Runtime of one stretch of moving water.

/** Nearest point on a polyline: { d, i, t, ux, uz, s } with s the distance along it. */
export function nearest(pts, x, z) {
  let best = { d: 1e9, i: 0, t: 0, ux: 0, uz: 1, s: 0 }, acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az) || 1e-6, ux = (bx - ax) / l, uz = (bz - az) / l;
    const t = clamp((x - ax) * ux + (z - az) * uz, 0, l), d = Math.hypot(x - ax - ux * t, z - az - uz * t);
    if (d < best.d) best = { d, i, t: t / l, ux, uz, s: acc + t, raw: (x - ax) * ux + (z - az) * uz, l };
    acc += l;
  }
  best.len = acc;
  return best;
}

/** Water velocity at a point, written to out. Returns the whirlpool whose core holds the point, if any. */
export function current(f, x, z, out, k = 1) {
  out.x = out.z = 0;
  let calm = 1;
  for (const [cx, cz, r] of f.calm) calm = Math.min(calm, smooth(r * 0.6, r, Math.hypot(x - cx, z - cz)));
  if (f.ring) {
    const R = f.ring, dx = x - R.c[0], dz = z - R.c[1], d = Math.hypot(dx, dz) || 1;
    const m = smooth(R.r0 - 1.5, R.r0 + 1, d) * smooth(R.r1 + 1.5, R.r1 - 1, d) * smooth(R.safe, R.safe + 2, nearest(f.way, x, z).d);
    const v = R.speed * m * k * calm;
    out.x += ((dx / d) * 0.9 - (dz / d) * 0.45) * v; out.z += ((dz / d) * 0.9 + (dx / d) * 0.45) * v;
  } else {
    for (const l of f.lanes) {
      const n = nearest(l.pts, x, z); if (n.d > l.w) continue;
      const v = l.speed * smooth(l.w, l.w * 0.6, n.d) * k * calm;
      out.x += n.ux * v; out.z += n.uz * v;
    }
  }
  let core = null;
  for (const w of f.whirls) {
    const dx = w.at[0] - x, dz = w.at[1] - z, d = Math.hypot(dx, dz) || 1e-3;
    if (d > w.r * 1.5) continue;
    const m = smooth(w.r * 1.5, w.r * 0.3, d), v = (w.pull ?? 6) * m * Math.max(k, 0.5);
    out.x += ((dx / d) * 0.8 - (dz / d) * 0.7) * v; out.z += ((dz / d) * 0.8 + (dx / d) * 0.7) * v;
    if (d < Math.max(1.1, w.r * 0.35)) core = w;
  }
  return core;
}

export function createFlow(A, f, K) {
  const pl = K.P, v = { x: 0, z: 0 };
  for (const [x, z, r] of f.rocks) A.addCol({ x, z, r, tall: 0 });
  // routes keep clear of whirlpools
  const y = f.y ?? A.field?.waterY ?? -0.9;
  const V = G.noRender ? null : buildCurrents(A, { ...f, y, indoor: !!A.indoor });
  const S = { f, V, from: -1, told: false, cool: 0, caught: 0 };
  S.avoid = (x, z) => f.whirls.some((w) => Math.hypot(x - w.at[0], z - w.at[1]) < w.r);
  const ends = [f.way[0], f.way[f.way.length - 1]];
  // once mastered, a crossing on the main road runs gentler
  const power = () => (f.main && has(f.flag) ? 0.6 : 1);
  S.enter = () => { S.from = -1; S.told = false; S.caught = 0; V?.set?.(power()); };
  S.inside = (x, z) => f.inside(x, z) && (!f.zone || f.zone.d(x, z) < 0) && (!f.ring || Math.hypot(x - f.ring.c[0], z - f.ring.c[1]) < f.ring.r1 + 5);

  const endNear = () => (dist(pl, ends[0]) < dist(pl, ends[1]) ? 0 : 1);

  async function spit(w) {
    S.caught++;
    if (V) V.hit(w.at[0], w.at[1]); else sfx('splash');
    if (!quiet()) await K.api.fade(1, '#0a2a48', 220);
    const e = ends[S.from < 0 ? endNear() : S.from], o = ends[S.from === 1 ? 0 : 1];
    G.campaign.place(e[0], e[1], Math.atan2(o[0] - e[0], o[1] - e[1]));
    if (!quiet()) await K.api.fade(0, '#0a2a48', 260);
    K.api.toast(S.caught > 2 ? 'Swept back again. Hug the upstream side and sprint through the gaps.' : 'The whirlpool swept you back!');
    S.cool = 1;
  }

  S.move = (mx, mz, dt) => {
    S.cool -= dt;
    const inn = S.inside(pl.x, pl.z);
    if (!inn) {
      if (S.from >= 0) {
        const n = nearest(f.way, pl.x, pl.z), done = S.from === 0 ? n.s > n.len * 0.7 : n.s < n.len * 0.3;
        if (done) clear();
        S.from = -1;
      }
      return false;
    }
    if (!G.campaign.surfing) {
      if (f.ring && S.from === 0) { clear(); S.from = -1; }
      else if (f.main && S.from >= 0 && A.land(pl.x, pl.z)) {
        const n = nearest(f.way, pl.x, pl.z);
        if (S.from === 0 ? n.s > n.len * 0.7 : n.s < n.len * 0.3) { clear(); S.from = -1; }
      }
      // a lost HM is replaced at the shore of a required crossing
      if (f.main && (mx || mz) && S.cool <= 0 && !owns('surf') && A.onWater(pl.x + mx * 1.5, pl.z + mz * 1.5)) { S.cool = 3; K.script(() => ensure(K.api, 'surf', { need: true, look: 'Deep water stretches ahead.' })); return true; }
      return false;
    }
    if (S.from < 0) {
      S.from = f.ring ? (Math.hypot(pl.x - f.ring.c[0], pl.z - f.ring.c[1]) < f.ring.r0 ? 1 : 0) : endNear();
      if (!S.told && f.text && !G.autoDialog && !has(f.flag)) { S.told = true; K.api.toast(f.text); }
    }
    if (f.ring && S.from === 0 && Math.hypot(pl.x - f.ring.c[0], pl.z - f.ring.c[1]) < f.ring.r0 - 1) clear();
    // the autopilot reads the water perfectly; leaving a ring is always easy
    let k = G.steer || G.autoDialog ? 0.15 : power();
    if (f.ring && S.from === 1) k = 0.3;
    // repeated spills soften the water a little
    k *= Math.max(0.55, 1 - S.caught * 0.12);
    const core = current(f, pl.x, pl.z, v, k);
    if (core && S.cool <= 0 && !G.steer && !G.autoDialog) { K.script(() => spit(core)); return true; }
    if (v.x || v.z) {
      const nx = pl.x + v.x * dt, nz = pl.z + v.z * dt;
      if (A.onWater(nx, nz)) A.move(pl, v.x * dt, v.z * dt, 0.5);
    }
    return false;
  };

  function clear() {
    if (has(f.flag)) return;
    K.api.mark(f.flag);
    if (!G.autoDialog) { sfx('level'); K.api.toast(f.main ? 'You mastered the current! It will run gentler from now on.' : 'You made it through the current!'); }
    V?.set?.(power());
  }

  /** Next point along the safe way for a rider heading to `w`. */
  S.guide = (w, p) => {
    if (!f.main && !f.ring) return null;
    const a = nearest(f.way, p.x, p.z), b = nearest(f.way, w.x, w.z);
    if (f.ring) {
      const inR = (q) => Math.hypot(q.x - f.ring.c[0], q.z - f.ring.c[1]) < f.ring.r0;
      if (inR(p) === inR(w)) return null;
      if (inR(p)) return null;
    } else if (Math.abs(a.s - b.s) < 6) return null;
    const dir = b.s > a.s ? 1 : -1;
    if (a.d > 8 || (!S.inside(p.x, p.z) && a.d > 3)) { const e = ends[dir > 0 ? 0 : 1]; return a.d > 8 && S.inside(p.x, p.z) ? null : { x: e[0], z: e[1] }; }
    const i = dir > 0 ? Math.min(f.way.length - 1, a.i + (a.t > 0.7 ? 2 : 1)) : Math.max(0, a.i - (a.t < 0.3 ? 1 : 0));
    return { x: f.way[i][0], z: f.way[i][1] };
  };
  return S;
}
