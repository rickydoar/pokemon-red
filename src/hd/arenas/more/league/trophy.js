import { lerp } from '../../../../core.js';
import { S, K_, PAL, gold, glow, gem, seg } from './mat.js';
import { feather, star, curve } from './parts.js';

/** The championship cup, standing on the origin, about h tall. */
export function trophy(K, h) {
  K.push(0, 0, 0, 0, 0, 0, h / 10);
  const sg = seg(28, 16);
  S(K, PAL.night); K.lathe(0, 0, 0, [[2.6, 0, 0.7], [2.6, 0.8], [2.3, 1.0], [2.1, 1.0], [2.1, 1.8], [1.9, 2.0], [0, 2.0]], 8, { crease: 0.9, a0: Math.PI / 8 });
  gold(K); K.lathe(0, 0, 0, [[2.14, 1.25], [2.14, 1.55]], 8, { crease: 0.9, a0: Math.PI / 8 });
  K.lathe(0, 0, 0, [[2.64, 0.3], [2.64, 0.5]], 8, { crease: 0.9, a0: Math.PI / 8 });
  K.lathe(0, 2, 0, [[1.6, 0], [1.5, 0.3], [0.8, 0.7], [0.5, 1.3], [0.85, 1.7], [0.5, 2.1], [0.6, 2.6], [1.5, 3.2], [2.3, 4.2], [2.6, 5.4], [2.9, 6.0], [2.7, 6.05], [2.3, 5.2, 0.6], [0, 4.6, 0.5]], sg);
  gold(K, PAL.goldDeep); K.lathe(0, 2, 0, [[2.25, 4.0], [2.42, 4.2], [2.5, 4.6], [2.45, 4.7]], sg);
  for (const s of [-1, 1]) {
    gold(K);
    K.tube(curve([[s * 2.5, 7.4, 0], [s * 3.8, 8.0, 0], [s * 4.0, 6.6, 0], [s * 2.8, 5.4, 0], [s * 1.3, 5.0, 0]], 14), (t) => 0.26 - t * 0.1, 6);
  }
  // the ball rising from the cup
  const by = 8.6, br = 1.7;
  S(K, 0xd82838, K_.gem); K.lathe(0, by, 0, [[br, 0.12], [br * 0.92, br * 0.4], [br * 0.7, br * 0.72], [br * 0.38, br * 0.93], [0, br]], sg);
  S(K, PAL.ivory); K.lathe(0, by, 0, [[0, -br], [br * 0.38, -br * 0.93], [br * 0.7, -br * 0.72], [br * 0.92, -br * 0.4], [br, -0.12]], sg);
  S(K, 0x201c30, K_.plain); K.lathe(0, by, 0, [[br * 0.97, -0.14], [br * 0.97, 0.14]], sg);
  K.push(0, by, br * 0.92, 0, Math.PI / 2);
  gold(K); K.cyl(0, -0.2, 0, 0.6, 0.6, 0.4, 16);
  glow(K, 0xfff0d0, 1); K.lathe(0, 0.2, 0, [[0.4, 0], [0.3, 0.12], [0, 0.16]], 12);
  K.pop();
  gold(K, 0xfff0b0); star(K, 0, 7.2, 2.5, 0.7, 5, 0.45);
  K.pop();
}

/** A colossal upswept wing, rooted at the origin and reaching toward +X*sd. */
export function greatWing(K, sd, L, { n = 8, col = PAL.ivory } = {}) {
  const arm = (t) => [sd * L * (0.05 + 0.5 * t), L * (0.75 * Math.sin(t * 1.9) + 0.1 * t)];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), a = arm(1 - t * 0.9), an = lerp(1.05, -0.55, Math.pow(t, 0.8)), len = L * lerp(0.62, 0.34, t);
    const tip = [a[0] + sd * Math.cos(an) * len, a[1] + Math.sin(an) * len];
    gold(K); feather(K, a, tip, L * 0.06, -i * L * 0.008 - L * 0.02, L * 0.016, sd * 0.06);
    S(K, col); feather(K, [lerp(a[0], tip[0], 0.1), lerp(a[1], tip[1], 0.1)], [lerp(a[0], tip[0], 0.85), lerp(a[1], tip[1], 0.85)], L * 0.035, -i * L * 0.008 - L * 0.004, L * 0.006, sd * 0.06);
  }
  for (let i = 0; i < 6; i++) {
    const t = i / 5, a = arm(0.95 - t * 0.85), an = lerp(0.7, -0.8, t), len = L * 0.24;
    gold(K, PAL.goldDeep); feather(K, a, [a[0] + sd * Math.cos(an) * len, a[1] + Math.sin(an) * len], L * 0.05, L * 0.005 + i * 0.002 * L, L * 0.014, sd * 0.05);
  }
  gold(K);
  K.tube(Array.from({ length: 12 }, (_, i) => [...arm(i / 11), L * 0.035]), (t) => L * (0.04 - t * 0.025), 6);
  K.ball(...arm(1), L * 0.035, L * 0.03, L * 0.03, L * 0.03, 8, 6);
}

/** Floodlight mast. Returns the lamp centre. */
export function mast(K, h, lean = 0) {
  S(K, 0xd8d0dc, K_.plain);
  K.lathe(0, 0, 0, [[1.1, 0, 0.7], [0.5, h]], 6);
  gold(K); for (const t of [0.3, 0.6, 0.9]) K.lathe(0, h * t, 0, [[1.15 - t * 0.6, 0], [1.15 - t * 0.6, 0.5]], 6);
  K.push(0, h, 0, 0, 0.45 + lean);
  S(K, PAL.night, K_.metal); K.box(0, 1.5, 0, 7, 3.6, 0.8, { b: 0.15 });
  gold(K); K.box(0, 3.4, 0, 7.4, 0.3, 1, { b: 0 });
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { glow(K, 0xfff0d8, 1.6); K.box((i - 2) * 1.3, 0.75 + j * 1.5, 0.42, 1.0, 1.1, 0.1, { b: 0 }); }
  const c = K.world(0, 1.5, 1).toArray();
  K.pop();
  return c;
}
