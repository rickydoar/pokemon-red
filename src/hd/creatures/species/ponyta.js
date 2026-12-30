// Ponyta: a cream foal with a swept crest, a burning mane and a plume of a tail.
import * as THREE from 'three';
import { mon, V, arr, scaled, chainW, hoof, ear, HORSE_PARTS, horseFace, horseRig, horseAnim, FIRE, FIRE_BLUE } from '../families/rapidash.js';

const HIP = [0, 0.43, -0.13], CHEST = [0, 0.43, 0.02], N0 = [0, 0.47, 0.12], N1 = [0, 0.6, 0.165], HEAD = [0, 0.72, 0.2];
const HC = [0, 0.76, 0.23];
const FL = [[0.064, 0.4, 0.13], [0.066, 0.215, 0.14], [0.066, 0.06, 0.13]];
const HL = [[0.068, 0.42, -0.16], [0.07, 0.22, -0.215], [0.068, 0.06, -0.18]];
const HK = 1.15, hp = (p) => scaled(null, HEAD, HK).P(p);
const TAIL = [[0, 0.47, -0.25], [0, 0.55, -0.33], [0, 0.64, -0.4], [0, 0.74, -0.5]];

function build(S) {
  S.bone('hips', 'root', HIP);
  S.ball([0, 0.435, -0.15], [0.108, 0.11, 0.12]);
  S.ball([0, 0.42, -0.03], [0.106, 0.108, 0.16], { k: 0.06 });
  S.bone('chest', 'hips', CHEST);
  S.ball([0, 0.43, 0.1], [0.102, 0.12, 0.115], { k: 0.06 });
  S.ball([0, 0.41, 0.16], [0.08, 0.095, 0.075], { k: 0.05 });
  S.bone('neck0', 'chest', N0);
  S.limb([0, 0.45, 0.12], [0, 0.6, 0.17], 0.1, 0.07, { k: 0.07, flat: 0.8, up: [1, 0, 0] });
  S.bone('neck1', 'neck0', N1);
  S.limb([0, 0.6, 0.17], [0, 0.73, 0.205], 0.07, 0.056, { k: 0.03, flat: 0.82, up: [1, 0, 0] });
  S.bone('head', 'neck1', HEAD);
  const H = scaled(S, HEAD, HK);
  H.ball(HC, [0.07, 0.072, 0.08], { k: 0.03 });
  H.ball([0, 0.725, 0.235], [0.062, 0.058, 0.062], { k: 0.03 });
  H.limb([0, 0.765, 0.265], [0, 0.7, 0.355], 0.058, 0.041, { k: 0.04, flat: 0.92, up: [1, 0, 0] });
  H.ball([0, 0.695, 0.362], [0.042, 0.04, 0.04], { k: 0.02 });
  H.ball([0, 0.682, 0.32], [0.032, 0.024, 0.048], { k: 0.03, rot: [0.4, 0, 0] });

  S.both(() => {
    S.bone('earL', 'head', hp([0.045, 0.8, 0.2]));
    S.bone('fUpL', 'chest', FL[0]); S.bone('fLoL', 'fUpL', FL[1]); S.bone('fHoofL', 'fLoL', FL[2]);
    S.with({ group: 'leg' }, () => {
      S.limb([0.06, 0.42, 0.13], FL[1], 0.052, 0.028, { bone: 'fUpL', k: 0.04 });
      S.ball(FL[1], 0.029, { bone: 'fLoL', k: 0.015 });
      S.limb(FL[1], [0.066, 0.08, 0.128], 0.025, 0.022, { bone: 'fLoL', k: 0.015 });
      S.ball([0.066, 0.075, 0.126], 0.027, { bone: 'fLoL', k: 0.015 });
      S.limb([0.066, 0.075, 0.128], [0.066, 0.04, 0.134], 0.025, 0.028, { bone: 'fHoofL', k: 0.012 });

      S.bone('hUpL', 'hips', HL[0]); S.bone('hLoL', 'hUpL', HL[1]); S.bone('hHoofL', 'hLoL', HL[2]);
      S.ball([0.064, 0.39, -0.16], [0.058, 0.1, 0.088], { bone: 'hUpL', k: 0.04, rot: [0.2, 0, 0] });
      S.limb([0.068, 0.36, -0.15], HL[1], 0.06, 0.028, { bone: 'hUpL', k: 0.04 });
      S.ball([0.07, 0.22, -0.222], 0.029, { bone: 'hLoL', k: 0.015 });
      S.limb(HL[1], [0.068, 0.08, -0.182], 0.025, 0.022, { bone: 'hLoL', k: 0.015 });
      S.ball([0.068, 0.075, -0.184], 0.027, { bone: 'hLoL', k: 0.015 });
      S.limb([0.068, 0.075, -0.182], [0.068, 0.04, -0.176], 0.025, 0.028, { bone: 'hHoofL', k: 0.012 });
    });
  });
  for (let i = 0; i < 3; i++) S.bone('tail' + i, i ? 'tail' + (i - 1) : 'hips', TAIL[i]);

  const at = S.surf(hp([0, 0.762, 0.255]), [0.72, 0.08, 0.7]);
  const n = V(S.normal(at)).lerp(new THREE.Vector3(0.3, 0, 1), 0.2).normalize();
  S.E = { at, n: arr(n), w: 0.031, h: 0.023, tilt: 0.15 };
  S.M = { nose: S.surf(hp([0, 0.705, 0.35]), [0.55, 0.2, 1]), nr: 0.0065, c: hp([0, 0.677, 0.34]), r: 0.05, w: 0.055, open: 0.022, smile: 0.007, pitch: -0.3 };
  S.mouth({ at: hp([0, 0.675, 0.39]), none: true, inside: 0x9a3038, tongue: 0xf08a88 });
}

function surfaces(X) {
  X.both(() => {
    hoof(X, [0.066, 0, 0.134], 0.035, 0.045, 'fHoofL');
    hoof(X, [0.068, 0, -0.176], 0.035, 0.045, 'hHoofL');
    ear(X, hp([0.04, 0.79, 0.205]), hp([0.095, 0.85, 0.115]), { width: 0.027, face: [0.7, 0.2, 0.7], bend: [0.005, 0.012, 0], bone: 'earL' });
  });
}

const tailW = (t) => chainW(['hips', 'tail0', 'tail1', 'tail2'], [0, 0.08, 0.38, 0.68], t, 0.1);
const maneW = (t) => chainW(['head', 'neck1', 'neck0', 'chest', 'hips'], [0, 0.1, 0.3, 0.55, 0.75], t, 0.08);
const plumes = [
  // crest sweeping up and back from the brow
  { pts: [[0, 0.8, 0.285], [0, 0.865, 0.3], [0, 0.93, 0.25], [0, 0.97, 0.17], [0, 0.99, 0.09], [0, 1.05, 0.05]], r: [0.04, 0.075, 0.082, 0.064, 0.036, 0.002], w: 'head', heat: 0.12, rough: 0.5, licks: 3, lickLen: 0.1, lickDir: [0, 0.5, -1], lickFrom: 0.45, spread: 0.45, amp: 0.7 },
  { pts: [[0, 0.84, 0.23], [0, 0.89, 0.16], [0, 0.91, 0.08], [0, 0.96, 0.02]], r: [0.04, 0.055, 0.035, 0.002], w: 'head', heat: -0.05, rough: 0.7, licks: 2, lickLen: 0.08, lickDir: [0, 0.3, -1] },
  // mane down the neck and along the back
  { pts: [[0, 0.8, 0.15], [0, 0.7, 0.135], [0, 0.6, 0.105], [0, 0.545, 0.05], [0, 0.525, -0.05], [0, 0.53, -0.16], [0, 0.53, -0.24]], r: [0.03, 0.035, 0.035, 0.032, 0.03, 0.03, 0.01], w: maneW, heat: 0.05, rough: 1.1, amp: 0.3, grow: 0.3, licks: 10, lickLen: 0.11, lickW: 1.5, lickFollow: 0.15, lickDir: [0, 1, -0.8], lickFrom: 0.05, lickTo: 0.9, spread: 0.35 },
  // tail plume
  { pts: [[0, 0.47, -0.24], [0, 0.52, -0.31], [0, 0.6, -0.38], [0, 0.69, -0.42], [0, 0.77, -0.47], [0, 0.85, -0.49]], r: [0.03, 0.07, 0.125, 0.12, 0.065, 0.002], w: tailW, heat: 0.1, licks: 7, lickLen: 0.13, lickDir: [0, 0.8, -0.6], lickAlt: [0, -0.3, -1], spread: 0.7, amp: 1 },
  { pts: [[0, 0.52, -0.3], [0.03, 0.62, -0.32], [0.04, 0.72, -0.35], [0.03, 0.8, -0.41]], r: [0.04, 0.075, 0.055, 0.002], w: (t) => tailW(0.2 + t * 0.6), heat: 0.15, licks: 2, lickLen: 0.09, root: [0, 0.47, -0.24], g0: 0.2 },
  { pts: [[0, 0.52, -0.31], [-0.03, 0.55, -0.43], [-0.04, 0.63, -0.52], [-0.03, 0.73, -0.56]], r: [0.04, 0.08, 0.06, 0.002], w: (t) => tailW(0.2 + t * 0.6), heat: 0, licks: 2, lickLen: 0.09, root: [0, 0.47, -0.24], g0: 0.2 },
];
for (const [s, g] of [['L', 1], ['R', -1]]) {
  plumes.push({ pts: [[g * 0.075, 0.26, 0.115], [g * 0.09, 0.31, 0.085], [g * 0.1, 0.37, 0.06], [g * 0.1, 0.43, 0.06]], r: [0.025, 0.04, 0.03, 0.002], w: 'fUp' + s, heat: 0.05, licks: 3, lickLen: 0.08, lickDir: [g * 0.4, 0.7, -0.7], spread: 0.2 });
  plumes.push({ pts: [[g * 0.08, 0.25, -0.225], [g * 0.095, 0.3, -0.26], [g * 0.105, 0.37, -0.285], [g * 0.105, 0.44, -0.285]], r: [0.025, 0.042, 0.032, 0.002], w: 'hUp' + s, heat: 0.05, licks: 3, lickLen: 0.08, lickDir: [g * 0.4, 0.7, -0.7], spread: 0.2 });
}

const G = { leg: 0.36, pivot: [0, 0.42, -0.17], stride: 0.09, lift: 0.07, cadence: 12 };

export default mon({
  id: 'ponyta', size: 1.35, height: 1.05, radius: 0.45, center: 0.5, res: 0.005, tris: 10000, blend: 0.04, skinSoft: 0.025, aoReach: 0.1,
  base: { c: 0xf6ecc0, c2: 0xe6d6a4, lo: 0.05, hi: 0.6 },
  colors: { hoof: { c: 0x5a6488, c2: 0x343a58 }, ear: { c: 0xe88a8a, c2: 0xb85a68 }, warm: 0xff9a40 },
  shiny: { base: { c: 0xf4eed4, c2: 0xdcd6bc }, warm: 0x60b0ff },
  iris: { color: 0x2e2228, color2: 0x6a5058, color3: 0x100c10 }, shinyGlow: 0x60b0ff,
  line: 0x3a2a24, outline: 0x5a4630, ao: 0xd8b8a8, glow: 0xffa040,
  shade: { rim: 0.4, soft: 0.18 },
  build, surfaces,
  code: (S) => ({
    frag: HORSE_PARTS + `if (vAux.z < .1) {
      float wm = (1. - smoothstep(.03, .16, length(p - vec3(0., .86, .22)))) + (1. - smoothstep(.03, .14, length(p - vec3(0., .5, -.27))));
      col = mix(col, uPal[3], clamp(wm, 0., 1.) * .22 * (.85 + .15 * sin(uFace.w * 9.)));
    }`,
    face: horseFace(S.E, S.M),
  }),
  fire: { plumes, pal: FIRE, shinyPal: FIRE_BLUE, embers: 26, glows: [[[0, 0.92, 0.2], 'head', 0.3], [[0, 0.66, -0.42], 'tail1', 0.38]] },
  rig: (ctx) => horseRig(ctx, G),
  anim: horseAnim(G),
});
