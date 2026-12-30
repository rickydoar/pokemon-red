// Rapidash: a tall cream unicorn trailing long streamers of fire from mane, tail and fetlocks.
import * as THREE from 'three';
import { mon, V, arr, curve, chainW, hoof, ear, HORSE_PARTS, horseFace, horseRig, horseAnim, FIRE, FIRE_SILVER } from '../families/rapidash.js';

const HIP = [0, 0.5, -0.15], CHEST = [0, 0.5, 0.03], N0 = [0, 0.54, 0.14], N1 = [0, 0.68, 0.2], HEAD = [0, 0.81, 0.24];
const FL = [[0.06, 0.47, 0.15], [0.062, 0.25, 0.16], [0.062, 0.065, 0.15]];
const HL = [[0.064, 0.5, -0.18], [0.066, 0.27, -0.25], [0.064, 0.065, -0.21]];
const TAIL = [[0, 0.55, -0.27], [0, 0.6, -0.38], [0, 0.6, -0.5], [0, 0.57, -0.62]];

function build(S) {
  S.bone('hips', 'root', HIP);
  S.ball([0, 0.51, -0.17], [0.108, 0.108, 0.125]);
  S.ball([0, 0.5, -0.03], [0.104, 0.1, 0.17], { k: 0.06 });
  S.bone('chest', 'hips', CHEST);
  S.ball([0, 0.495, 0.12], [0.104, 0.12, 0.12], { k: 0.06 });
  S.ball([0, 0.48, 0.185], [0.082, 0.09, 0.07], { k: 0.05 });
  S.ball([0, 0.58, 0.1], [0.06, 0.05, 0.08], { k: 0.05 });
  S.bone('neck0', 'chest', N0);
  S.limb([0, 0.52, 0.14], [0, 0.68, 0.21], 0.1, 0.066, { k: 0.07, flat: 0.78, up: [1, 0, 0] });
  S.bone('neck1', 'neck0', N1);
  S.limb([0, 0.68, 0.21], [0, 0.82, 0.245], 0.066, 0.05, { k: 0.03, flat: 0.8, up: [1, 0, 0] });
  S.ball([0, 0.73, 0.195], [0.042, 0.1, 0.05], { k: 0.05, rot: [0.25, 0, 0] });
  S.bone('head', 'neck1', HEAD);
  S.ball([0, 0.85, 0.27], [0.056, 0.06, 0.07], { k: 0.03 });
  S.ball([0, 0.815, 0.275], [0.05, 0.052, 0.058], { k: 0.03 });
  S.limb([0, 0.855, 0.3], [0, 0.785, 0.42], 0.048, 0.032, { k: 0.035, flat: 0.88, up: [1, 0, 0] });
  S.ball([0, 0.78, 0.43], [0.033, 0.033, 0.036], { k: 0.02 });
  S.limb([0, 0.79, 0.3], [0, 0.762, 0.41], 0.03, 0.02, { k: 0.03 });

  S.both(() => {
    S.bone('earL', 'head', [0.032, 0.89, 0.245]);
    S.bone('fUpL', 'chest', FL[0]); S.bone('fLoL', 'fUpL', FL[1]); S.bone('fHoofL', 'fLoL', FL[2]);
    S.with({ group: 'leg' }, () => {
      S.ball([0.058, 0.48, 0.15], [0.045, 0.08, 0.06], { bone: 'fUpL', k: 0.04 });
      S.limb([0.058, 0.47, 0.15], FL[1], 0.046, 0.024, { bone: 'fUpL', k: 0.04 });
      S.ball(FL[1], 0.026, { bone: 'fLoL', k: 0.015 });
      S.limb(FL[1], [0.062, 0.085, 0.148], 0.021, 0.019, { bone: 'fLoL', k: 0.015 });
      S.ball([0.062, 0.08, 0.145], 0.024, { bone: 'fLoL', k: 0.015 });
      S.limb([0.062, 0.08, 0.148], [0.062, 0.04, 0.156], 0.022, 0.026, { bone: 'fHoofL', k: 0.012 });

      S.bone('hUpL', 'hips', HL[0]); S.bone('hLoL', 'hUpL', HL[1]); S.bone('hHoofL', 'hLoL', HL[2]);
      S.ball([0.06, 0.46, -0.18], [0.055, 0.105, 0.09], { bone: 'hUpL', k: 0.04, rot: [0.25, 0, 0] });
      S.limb([0.064, 0.43, -0.17], HL[1], 0.058, 0.025, { bone: 'hUpL', k: 0.04 });
      S.ball([0.066, 0.27, -0.258], 0.026, { bone: 'hLoL', k: 0.015 });
      S.limb(HL[1], [0.064, 0.085, -0.212], 0.022, 0.019, { bone: 'hLoL', k: 0.015 });
      S.ball([0.064, 0.08, -0.215], 0.024, { bone: 'hLoL', k: 0.015 });
      S.limb([0.064, 0.08, -0.212], [0.064, 0.04, -0.204], 0.022, 0.026, { bone: 'hHoofL', k: 0.012 });
    });
  });
  for (let i = 0; i < 3; i++) S.bone('tail' + i, i ? 'tail' + (i - 1) : 'hips', TAIL[i]);
  S.bone('mane0', 'neck1', [0, 0.8, 0.19]); S.bone('mane1', 'mane0', [0, 0.8, 0.02]);

  const at = S.surf([0, 0.85, 0.295], [0.75, 0.1, 0.66]);
  const n = V(S.normal(at)).lerp(new THREE.Vector3(0.3, 0, 1), 0.2).normalize();
  S.E = { at, n: arr(n), w: 0.028, h: 0.017, tilt: 0.2, kind: 'fierce' };
  S.M = { nose: S.surf([0, 0.79, 0.42], [0.55, 0.25, 1]), nr: 0.0065, c: [0, 0.765, 0.405], r: 0.04, w: 0.048, open: 0.02, smile: 0.004, pitch: -0.3, teeth: 0.25 };
  S.mouth({ at: [0, 0.765, 0.45], none: true, inside: 0x9a3038, tongue: 0xf08a88 });
}

function surfaces(X) {
  X.both(() => {
    hoof(X, [0.062, 0, 0.156], 0.032, 0.045, 'fHoofL');
    hoof(X, [0.064, 0, -0.204], 0.032, 0.045, 'hHoofL');
    ear(X, [0.03, 0.88, 0.245], [0.06, 0.995, 0.22], { width: 0.025, face: [0.45, 0, 1], bend: [0.006, 0, 0], bone: 'earL', sharp: 1.1 });
  });
  // horn
  const c = curve([[0, 0.88, 0.3], [0, 0.95, 0.335], [0, 1.03, 0.37]]);
  X.sweep(c, 12, 14, [1, 0, 0], (a, t) => { const r = 0.019 * Math.pow(1 - t, 0.9) + 0.0008; const rr = r * (1 + 0.08 * Math.sin(a * 2 + t * 22)); return [Math.cos(a) * rr, Math.sin(a) * rr]; },
    (t, a) => ({ w: [['head', 1]], tag: 0.75, d: [Math.cos(a) * 0.5 + 0.5, t, Math.sin(a) * 0.5 + 0.5, 1] }));
}

const tailW = (t) => chainW(['hips', 'tail0', 'tail1', 'tail2'], [0, 0.06, 0.35, 0.65], t, 0.1);
const maneW = (t) => chainW(['neck1', 'mane0', 'mane1'], [0, 0.15, 0.55], t, 0.12);
const stream = { heat: 0.05, rough: 1.2, amp: 1.2, lickDir: [0, 1, -0.6], lickAlt: [0, -0.8, -0.8], spread: 0.65 };
const plumes = [
  // forelock
  { pts: [[0, 0.89, 0.27], [0, 0.94, 0.25], [0, 0.97, 0.2], [0, 1.0, 0.15]], r: [0.02, 0.035, 0.028, 0.002], w: 'head', heat: 0.1, licks: 2, lickLen: 0.06, lickDir: [0, 1, -0.6] },
  // mane billowing up behind the ears and streaming back
  { ...stream, pts: [[0, 0.87, 0.215], [0, 0.95, 0.18], [0, 1.02, 0.14], [0, 1.07, 0.08], [0, 1.1, 0.02]], r: [0.03, 0.055, 0.055, 0.035, 0.002], w: (t) => chainW(['head', 'neck1'], [0, 0.6], t, 0.3), licks: 5, lickLen: 0.09 },
  { ...stream, pts: [[0, 0.82, 0.2], [0, 0.87, 0.11], [0.015, 0.88, 0.0], [0.02, 0.92, -0.11], [0.015, 0.91, -0.22], [0.01, 0.96, -0.32]], r: [0.035, 0.06, 0.055, 0.05, 0.035, 0.002], w: maneW, licks: 8, lickLen: 0.1 },
  { ...stream, pts: [[0, 0.71, 0.16], [-0.015, 0.73, 0.07], [-0.025, 0.72, -0.04], [-0.025, 0.76, -0.15], [-0.015, 0.76, -0.26]], r: [0.035, 0.052, 0.048, 0.035, 0.002], w: (t) => chainW(['neck1', 'mane0', 'mane1'], [0, 0.25, 0.65], t, 0.12), licks: 6, lickLen: 0.09 },
  { ...stream, pts: [[0, 0.62, 0.12], [0.01, 0.635, 0.04], [0.02, 0.64, -0.05], [0.02, 0.67, -0.13]], r: [0.03, 0.04, 0.03, 0.002], w: 'neck0', licks: 3, lickLen: 0.07 },
  // tail
  { ...stream, pts: [[0, 0.55, -0.26], [0, 0.62, -0.34], [0, 0.65, -0.44], [0, 0.62, -0.54], [0, 0.62, -0.64], [0, 0.67, -0.72]], r: [0.03, 0.065, 0.085, 0.075, 0.048, 0.002], w: tailW, licks: 10, lickLen: 0.12, spread: 0.7 },
  { ...stream, pts: [[0, 0.58, -0.32], [0.04, 0.68, -0.39], [0.05, 0.74, -0.49], [0.04, 0.77, -0.6]], r: [0.04, 0.058, 0.042, 0.002], w: (t) => tailW(0.15 + t * 0.6), licks: 4, lickLen: 0.09, root: [0, 0.55, -0.26], g0: 0.15, heat: 0.12 },
  { ...stream, pts: [[0, 0.58, -0.33], [-0.04, 0.55, -0.43], [-0.05, 0.5, -0.54], [-0.04, 0.52, -0.66]], r: [0.04, 0.058, 0.042, 0.002], w: (t) => tailW(0.15 + t * 0.6), licks: 4, lickLen: 0.09, root: [0, 0.55, -0.26], g0: 0.15, heat: -0.05 },
];
for (const [s, g] of [['L', 1], ['R', -1]]) {
  plumes.push({ ...stream, pts: [[g * 0.064, 0.1, 0.135], [g * 0.08, 0.13, 0.07], [g * 0.1, 0.15, -0.01], [g * 0.115, 0.2, -0.09]], r: [0.022, 0.04, 0.035, 0.002], w: 'fLo' + s, licks: 4, lickLen: 0.07, spread: 0.3, amp: 0.9 });
  plumes.push({ ...stream, pts: [[g * 0.066, 0.1, -0.225], [g * 0.08, 0.13, -0.3], [g * 0.1, 0.16, -0.38], [g * 0.115, 0.21, -0.46]], r: [0.022, 0.042, 0.036, 0.002], w: 'hLo' + s, licks: 4, lickLen: 0.07, spread: 0.3, amp: 0.9 });
}

const G = { leg: 0.42, pivot: [0, 0.5, -0.19], stride: 0.12, lift: 0.09, cadence: 11, rear: 0.5 };

export default mon({
  id: 'rapidash', size: 2.1, height: 1.08, radius: 0.5, center: 0.54, res: 0.0045, tris: 12000, blend: 0.04, skinSoft: 0.025, aoReach: 0.1,
  base: { c: 0xf6ecc0, c2: 0xe6d6a4, lo: 0.05, hi: 0.7 },
  colors: { hoof: { c: 0x5a6488, c2: 0x343a58 }, ear: { c: 0xe0708a, c2: 0xa84468 }, warm: 0xff9a40, horn: { c: 0xfff8e0, c2: 0xd8c8a0 } },
  shiny: { base: { c: 0xf2eedc, c2: 0xd8d4c4 }, warm: 0xb0b0d0, ear: { c: 0x8a8aa8, c2: 0x5a5a78 }, horn: { c: 0xf0f0f8, c2: 0xb8b8cc } },
  iris: { color: 0xd8283a, color2: 0xff7a6a, color3: 0x6a0c20 }, shinyIris: { color: 0x6a78c8, color2: 0xa8b8f0, color3: 0x2a2a60 }, shinyGlow: 0xc8c8ff,
  line: 0x3a2a24, outline: 0x5a4630, ao: 0xd8b8a8, glow: 0xffa040,
  shade: { rim: 0.4, soft: 0.18 },
  build, surfaces,
  code: (S) => ({
    frag: HORSE_PARTS + `if (vAux.z > .7) {
      float sp = sin(atan(vP0.z * 2. - 1., vP0.x * 2. - 1.) * 2. + vP0.y * 22.);
      col = mix(uPal2[4], uPal[4], smoothstep(0., .8, vP0.y)) * (1. - .12 * smoothstep(.3, .8, sp)); gSpec = .2;
    } else if (vAux.z < .1) {
      float wm = (1. - smoothstep(.03, .16, length(p - vec3(0., .86, .16)))) + (1. - smoothstep(.03, .14, length(p - vec3(0., .57, -.3))));
      col = mix(col, uPal[3], clamp(wm, 0., 1.) * .2 * (.85 + .15 * sin(uFace.w * 9.)));
    }`,
    face: horseFace(S.E, S.M),
  }),
  fire: { plumes, pal: FIRE, shinyPal: FIRE_SILVER, embers: 36, seed: 11, glows: [[[0, 0.9, 0.05], 'mane0', 0.36], [[0, 0.62, -0.5], 'tail1', 0.4]] },
  rig: (ctx) => horseRig(ctx, G),
  anim: horseAnim(G, { charge: true, battle: { angry: 0.5 } }),
});
