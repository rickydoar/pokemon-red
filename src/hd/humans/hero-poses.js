import { K, TAU, lerp, spline } from './geo.js';
import { STANCES, GRIPS } from './clips.js';

const IN = [-1, 0, 0], UP = [-0.3, 1, 0.2], BACK = [0, 0, -1];
const onHip = (P, S, w) => P.ik(S, 0.05, -0.25, -0.01, [1, 0.2, -0.5], [-1, -0.3, 0.2], 0.8, w);
const spread = (P, w, d) => { for (const S of P.sides) S.foot3.x += S.s * d * w; };

// Idle stances for the later-campaign heroes, registered beside the shared ones.
const POSES = {
  // Fists low and wide, chest out.
  heroBrawl(P, w, t) {
    const br = Math.sin(t * 1.9) * 0.006;
    for (const S of P.sides) P.ik(S, 0.13, -0.36 + br, 0.08, [0.8, 0, -0.6], IN, 1, w);
    spread(P, w, 0.06); P.hy -= 0.015 * w; P.chPitch -= 0.05 * w; P.hdPitch += 0.06 * w;
  },
  // One fist raised in a guard, the other on the hip.
  heroDrill(P, w, t) {
    onHip(P, P.L, w);
    P.ik(P.R, 0.1, -0.12 + 0.008 * Math.sin(t * 2.4), 0.2, [0.6, -1, -0.3], [-0.6, 0, -0.8], 1, w);
    spread(P, w, 0.05); P.chPitch -= 0.05 * w; P.chYaw += 0.12 * w; P.hdYaw -= 0.1 * w;
  },
  // Low guarded crouch with a hand sign before the chest.
  heroNinja(P, w, t) {
    P.ik(P.R, -0.12, -0.1, 0.2, [0.5, -1, 0], IN, 0.9, w);
    P.ik(P.L, 0.14, -0.3, 0.12, [0.6, -0.5, -0.8], [0, -1, 0.3], 0.5, w);
    spread(P, w, 0.07); P.L.foot3.z += 0.08 * w; P.R.foot3.z -= 0.07 * w;
    P.hy -= (0.04 + 0.006 * Math.sin(t * 2)) * w; P.chYaw += 0.25 * w; P.hdYaw -= 0.25 * w; P.chPitch += 0.08 * w; P.hdPitch -= 0.04 * w;
  },
  // Fingertips near the temple, the other palm turned up.
  heroPsychic(P, w, t) {
    const f = Math.sin(t * 1.6) * 0.01;
    P.ik(P.R, 0.07, 0.17, 0.15, [0.8, -0.7, 0.2], [-0.8, 0, -0.5], 0.3, w);
    P.ik(P.L, 0.1, -0.24 + f, 0.2, [0.5, -1, -0.4], UP, 0.25, w);
    P.hdPitch += 0.06 * w; P.hdRoll -= 0.05 * w; P.chYaw += 0.1 * w; P.hdYaw -= 0.1 * w;
  },
  // Weight on one leg, a hand resting at the belt.
  heroBoss(P, w) {
    P.ik(P.R, -0.06, -0.3, 0.16, [1, -0.3, -0.4], BACK, 0.6, w);
    P.ik(P.L, 0.09, -0.4, 0.02, [0.5, 0, -1], IN, 0.6, w);
    spread(P, w, 0.04); P.chPitch -= 0.07 * w; P.hdPitch -= 0.03 * w; P.hipYaw -= 0.12 * w; P.hdYaw += 0.1 * w;
  },
  // One fist on the hip, the other arm hanging wide of the cape.
  heroChamp(P, w) {
    onHip(P, P.L, w);
    P.ik(P.R, 0.1, -0.39, 0.05, [0.5, 0, -1], IN, 0.9, w);
    spread(P, w, 0.06); P.chPitch -= 0.07 * w; P.hdPitch -= 0.05 * w; P.hipYaw += 0.15 * w; P.hdYaw -= 0.13 * w;
  },
  // Hands folded in the sleeves.
  heroGrace(P, w, t) {
    for (const S of P.sides) P.ik(S, -0.11, -0.3, 0.15, [0.8, -0.6, -0.3], [-0.6, 0.2, -0.8], 0.4, w);
    for (const S of P.sides) S.foot3.x -= S.s * 0.012 * w;
    P.hdRoll += 0.06 * w + 0.02 * Math.sin(t * 0.8) * w; P.hdPitch += 0.04 * w;
  },
  // Slight stoop, free hand resting at the sash.
  heroElder(P, w) {
    P.chPitch += 0.12 * w; P.hdPitch -= 0.1 * w;
    P.ik(P.R, -0.1, -0.3, 0.15, [0.8, -0.5, -0.4], BACK, 0.5, w);
    P.ik(P.L, -0.1, -0.32, 0.14, [0.8, -0.5, -0.4], BACK, 0.5, w);
  },
  // Hands resting on the belly.
  heroBelly(P, w) {
    for (const S of P.sides) P.ik(S, -0.1, -0.27, 0.2, [1, -0.4, -0.3], BACK, 0.4, w);
    P.chPitch -= 0.07 * w; P.hdPitch += 0.03 * w; spread(P, w, 0.02);
  },
  // Stooped over a cane, free fist on the hip.
  heroCrone(P, w) {
    P.chPitch += 0.16 * w; P.hdPitch -= 0.14 * w; onHip(P, P.R, w);
  },
};
Object.assign(STANCES, POSES);
Object.assign(GRIPS, { heroCane: { at: [0.16, -0.36, 0.16], palm: IN, up: [0, 1, -0.05] } });

export const PROPS = {
  // Gnarled walking stick crowned with a violet orb.
  heroCane(P) {
    const wood = 0x6a4430;
    P.b.sweep(spline([[0, -0.74, 0], [0.008, -0.5, 0.006], [-0.006, -0.25, -0.004], [0, 0.0, 0], [0.004, 0.1, 0]].map((p) => P.at(...p))), (t) => { const r = lerp(0.012, 0.018, t) * (1 + 0.15 * Math.sin(t * 30)); return [r, r]; }, { nu: 8, nv: 16, c: wood, k: K.leather, w: P.w, line: 0.7 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU, x = Math.cos(a), z = Math.sin(a);
      P.path([[0, 0.08, 0], [x * 0.04, 0.12, z * 0.04], [x * 0.042, 0.17, z * 0.042], [x * 0.02, 0.2, z * 0.02]], 0.008, wood, { k: K.leather });
    }
    P.ball(0, 0.155, 0, 0.036, 0x9a50e0, { k: K.glow, nu: 14, nv: 10 });
    P.rod(-0.75, -0.7, 0.016, 0.016, 0xc8a050, K.metal);
  },
};
