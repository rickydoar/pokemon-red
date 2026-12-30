import { G as BG } from '../../brawl/geo.js';
import { prop, view, orient, scaleOf, tilt, spot, reach, dash, retreat, jolt, burst, thrust } from '../../brawl/kit.js';
import { V, seg, ease, lerp, snd, shot2, shoot, hull } from './common.js';

const _v = V();

/**
 * A spectral fist driven through `p` in the view plane. `ang` tilts the punch upward.
 * st.x is the fist's offset along the punch in fist lengths; 0 puts the knuckles on `p`.
 */
export function fist(C, p, size, pal, o = {}) {
  const S = C.S, v = view(S), sd = o.sd ?? (C.dir.dot(v.r) >= 0 ? 1 : -1), ang = o.ang || 0;
  const fwd = v.r.clone().multiplyScalar(sd * Math.cos(ang)).addScaledVector(v.u, Math.sin(ang)).addScaledVector(v.f, -0.25).normalize();
  const f = prop(S, BG.fist(), { pal, acc: o.acc ?? 0xfff4e0, glow: o.glow ?? 1, order: 26, over: 3 + Math.min(C.D.r, 3) });
  const st = { x: -2, g: 0, lift: 0 };
  const place = () => {
    f.mesh.position.copy(p).addScaledVector(fwd, (st.x - 0.5) * size).addScaledVector(v.u, st.lift * size);
    orient(S, f.mesh, ang, size * st.g, { flip: sd < 0, yaw: o.yaw ?? 0.35, pitch: 0.15 });
  };
  f.fn = place; place();
  return {
    f, st, fwd, size, p, roll: sd > 0 ? ang : Math.PI - ang, at: () => f.mesh.position,
    async wind(d, back = 1.3, fn) { await C.tw(d, (k, t) => { st.g = Math.max(0, ease.back(seg(t, 0, 0.6))); st.x = lerp(-back * 0.6, -back, k); place(); fn?.(k, t); }, ease.out); },
    async drive(d = 0.08, fn) { const x0 = st.x; snd('whoosh'); await C.tw(d, (k) => { st.x = lerp(x0, 0.15, k); place(); fn?.(k); }, (t) => t * t); },
    done(d = 0.35, through = 0.5) { const x0 = st.x; f.release(d, (f, k) => { st.x = x0 + through * ease.out(seg(k, 0, 0.5)); f.flash = 0.4 * (1 - seg(f.t, 0, 0.12)); place(); f.fade(k, 0.35); }); },
  };
}

/**
 * Shared choreography of the elemental punches.
 * o: pal, fistPal, acc, ang, windup(C, dur), dress(F, dur) while the fist is out, launch(F), hit(F, p, K), jab(F, p), after(C, K)
 */
export async function punch(C, o) {
  const S = C.S, A = C.A, D = C.D, G = C.G, pal = o.pal, kd = scaleOf(D), K = Math.min(kd, 1.6) * (G ? 1.5 : 1.1);
  const wind = G ? 0.4 : 0.3;
  shot2(C, { yaw: 1.2, pts: hull(C.at(-0.8), C.a.r + (G ? 1.6 : 0.8), 0, C.a.h + (G ? 1.5 : 0.6)) });
  C.play('charge', wind);
  o.windup(C, wind, K);
  await C.windup(wind, 0.6, (k, t) => { C.A.c.flash?.(pal[1], 0.22 * k); S.light(C.mid(), pal[1], 90 * k); });
  C.A.c.flash?.();
  const to = spot(C, 2.3 * kd, 1.0).setY(reach(C, 0.6));
  o.trail?.(C, to, 0.24, K);
  await dash(C, to, { w: 0, d: 0.24, hop: 0.4, pal, cam: false });
  shoot(C, [...hull(to, C.a.r + 0.6, to.y, to.y + C.a.h + 0.3), ...hull(C.dh, C.d.r + 1.3 * K, 0, Math.max(C.d.h, 1.6) + (G ? 4 : 1.1 * K)), C.at(C.dist + 2.2 * K, 0, C.d.cy)], { yaw: 1.25, pitch: 0.08, fov: 42, fill: 0.95, push: 0.06, k: 3 });
  const p = C.front(0.35).setY(Math.max(D.cy, 0.95 * K));

  if (G) for (let i = 0; i < 2; i++) {
    const q = p.clone().add(_v.set(0, [0.5, -0.35, 0.9][i] * kd, 0));
    const j = fist(C, q, 0.8 * kd * 1.2, o.fistPal || pal, { acc: o.acc, ang: [0.25, -0.2, 0.5][i] });
    await j.wind(0.05, 1.6); await j.drive(0.06);
    j.done(0.14, 0.4); snd('hit'); jolt(C, 1);
    burst(S, q, 1.2 * kd, { pal, life: 0.2 }); o.jab?.(j, q, K);
  }

  const F = fist(C, p, 1.05 * K, o.fistPal || pal, { acc: o.acc, ang: o.ang || 0 });
  const w = G ? 0.26 : 0.24;
  o.dress(F, w + 0.3, K);
  await F.wind(w, 0.9, (k) => { C.o.position.copy(to).addScaledVector(C.dir, -0.4 * k); tilt(C, A, -0.22 * k); });
  o.launch?.(F, K);
  await F.drive(0.08, (k) => { C.o.position.copy(to).addScaledVector(C.dir, lerp(-0.4, 0.6, k)); tilt(C, A, lerp(-0.22, 0.35, k)); });
  F.done(0.36, 0.45);
  thrust(S, p, 2.3 * K, F.roll, { pal, n: 7, spread: 0.5, life: 0.35 });
  o.hit(F, p, K);
  const from = C.o.position.clone().setY(to.y);
  const back = C.tw(0.3, (k) => { C.o.position.copy(from).addScaledVector(C.dir, -0.5 * k); tilt(C, A, 0.35 * (1 - k)); }, ease.out);
  await o.after(C, G ? 0.65 : 0.38, K);
  await back;
  await retreat(C, 0.34, 0.5);
}
