import { saur, curve, MAT, V } from '../families/bulbasaur.js';

// Bulbasaur: a squat, cheerful quadruped carrying a green seed bulb.

export default saur({
  id: 'bulbasaur', height: 0.95, modelH: 1.0, radius: 0.5, center: 0.46, tris: 13000, seed: 11,
  pal: {
    skin: 0x74d8c4, skin2: 0x4fb8b0, spot: 0x2f8f7c, spot2: 0x2f8f7c, ink: 0x16303a,
    iris: 0xd81e2c, iris2: 0xff5a48, iris3: 0x7a0c22, pupil: 0xffffff, mouth: 0x9a2438, tongue: 0xff8a8a,
    leaf: 0x4fb43c, leaf2: 0x237a3c, leaf3: 0x9ad84a, bloom: 0xff6a9a, bloom2: 0xc02a60, bloom3: 0xffa0b8,
    ear: 0x2f8f7c, trunk: 0x8a6a3a, crown: 0xffc830, claw: 0xfff8ec, glow: 0xc8ff80,
  },
  shiny: { skin: 0xaed47a, skin2: 0x84b862, spot: 0x5a9a3a, spot2: 0x5a9a3a, ear: 0x5a9a3a, ink: 0x24361a, leaf: 0x3aa848, leaf2: 0x1c7040, leaf3: 0x7ccc50 },
  outline: 0x1c4a4a,
  rig: { drop: 0.065, stride: 0.1, step: 0.07, cadence: 2.1, bob: 0.02, sway: 0.06, jaw: 0.12 },
  style: {
    hop: 1, rear: 1,
    custom({ clips, fidgets, c, land, cheer }) {
      // three quick, bouncy hops
      const up = (k) => ({ ...cheer, y: 0.13 + 0.03 * k, hr: k % 2 ? 0.18 : -0.15, twist: k % 2 ? 0.15 : -0.15 });
      clips.happy = c(1.5, [[0, {}], [0.1, land, 'out'], [0.24, up(0), 'out'], [0.36, land, 'in'], [0.5, up(1), 'out'], [0.62, land, 'in'], [0.76, up(2), 'out'], [0.88, land, 'in'], [1, {}]]);
      // playful bounce from paw to paw
      fidgets.push(c(1.8, [[0, {}], [0.15, { hy: -0.03, happy: 1, mouth: 0.6, side: 0.1 }], [0.3, { y: 0.06, side: -0.12, hr: -0.2, happy: 1, mouth: 0.8, fyR: 0.05, lift: 0.7, bloom: 0.5, ear: 0.6 }, 'out'],
        [0.45, { hy: -0.03, sq: 0.06, happy: 1, mouth: 0.6, side: -0.1 }, 'in'], [0.6, { y: 0.06, side: 0.12, hr: 0.2, happy: 1, mouth: 0.8, fyL: 0.05, lift: 0.7, bloom: 0.5, ear: 0.6 }, 'out'], [0.75, { hy: -0.03, sq: 0.06, happy: 1, mouth: 0.6 }, 'in'], [1, {}]]));
    },
  },
  build(K) {
    K.body({
      torso: [[0, 0.29, -0.15], [0.29, 0.215, 0.26]], chest: [[0, 0.29, 0.06], [0.285, 0.21, 0.22]], neck: [[0, 0.36, 0.13], [0.27, 0.17, 0.17]],
      head: {
        c: [0, 0.46, 0.19], r: [0.335, 0.215, 0.25], box: [[0, 0.0, 0.02], [0.305, 0.17, 0.2], 0.15],
        muzzle: [[0, -0.065, 0.11], [0.29, 0.11, 0.195]], jaw: [[0, -0.135, 0.1], [0.25, 0.095, 0.17], 0.05],
        cheek: [[0.19, -0.055, 0.06], [0.165, 0.13, 0.17]], brow: [[0.15, 0.05, 0.09], [0.14, 0.12, 0.12]],
      },
      ear: { a: [0.19, 0.1, 0.0], b: [0.29, 0.245, -0.03], r: [0.115, 0.036], flat: 0.85, k: 0.06, amp: 0.8 },
      front: { hip: [0.19, 0.27, 0.16], knee: [0.215, 0.175, 0.16], foot: [0.22, 0.08, 0.185], r: [0.125, 0.115, 0.102], paw: [0.11, 0.07, 0.115], claw: 0.022, pole: [0.5, 0, -1] },
      hind: { hip: [0.19, 0.27, -0.23], knee: [0.225, 0.175, -0.21], foot: [0.225, 0.08, -0.24], r: [0.13, 0.115, 0.102], thigh: [[0.2, 0.26, -0.24], [0.13, 0.15, 0.145]], paw: [0.11, 0.07, 0.115], claw: 0.022, pole: [0.5, 0, 1] },
    });
    K.eyes({
      from: [0, 0.04, 0.03], dir: [0.72, 0, 1], face: [0.6, 0.05, 1], w: 0.088, h: 0.082, whitePupil: true,
      shape: `vec2 a=e-vec2(.012,-.024); float shape=el(a, vec2(W*1.34,H*1.42)); shape=smx(shape, el(e-vec2(-.028,-.012), vec2(W*1.6,H*1.62)), .025); shape=smx(shape, -(e.y+H*.72)-e.x*.04-2.5*e.x*e.x, .012);`,
      lash: `outer=max(outer, fl(taper(e, vec2(.022,H*.86), vec2(W*1.08,H*.9), .004, .003))*show*(1.-smoothstep(.1,.4,max(angry,blink))));`,
      irisAt: [0.012, -0.006], irisR: [0.037, 0.06], pupilAt: [0.002, -0.004], pupilR: [0.008, 0.02], glintAt: [-0.014, 0.024], glintR: [0.005, 0.006], glint2: false,
      closeY: -0.4, lidTop: 1.15, angryAt: 0.35,
    });
    K.mouth({ y: -0.075, cz: 0.04, rx: 0.36, rz: 0.25, ang: 1.12, open: 0.08, rest: 0.5, smile: 0.03, curl: 0.012, beak: 0.006, prof: 0.45, teeth: [[0.6, 0.018, 0.028]], nose: [0.035, 0.045, 0.011, 0.0045, 0.5], tongueY: 1.0, tongueH: 0.85, tongueW: 0.85 });

    K.mark([0.03, 1.25, 1], [[-1, -0.3], [-0.6, -0.75], [0.8, -0.6], [1.05, 0.2], [0.4, 0.75], [-0.7, 0.6]], { r: 0.078, stretch: [1.3, 0.8], rot: 0.12, round: 0.3 });
    K.mark([0.16, 0.56, 1], [[-0.8, -0.7], [0.9, -0.5], [0, 1]], { r: 0.02, mirror: true, rot: 0.3 });
    K.stroke(K.H.c, [0.46, 0.8, 1], [-0.016, -0.014], [0.018, 0.02], 0.005, { kind: 1, bend: 0.004 });
    K.legMark('F', 1, 0.18, [0.35, 0, 1], [[-0.9, 0.6], [0.8, 0.8], [0.3, -1], [-0.5, -0.6]], { r: 0.055 });
    K.legMark('F', 1, 0.11, [1, 0, 0.3], 4, { r: 0.03 });
    K.legMark('F', -1, 0.16, [0.25, 0, 1], [[-0.8, 0.5], [0.2, 0.9], [0.9, 0.1], [0.1, -0.9], [-0.6, -0.4]], { r: 0.05 });
    K.legMark('B', 1, 0.19, [1, 0.1, 0.3], 5, { r: 0.065, mirror: true });
    K.spot([0, 0.3, -0.04], [1, 0.25, 0], 5, { r: 0.055, on: 'body', mirror: true });
    K.spot([0, 0.3, -0.2], [0.4, 0.2, -1], 5, { r: 0.06, on: 'body' });

    // bulb
    const base = [0, 0.37, -0.2], axis = V(0, 1, -0.42).normalize();
    K.sway('bulb', 'chest', base, { amp: 0.8, grow: 0.1, lift: 0.12 });
    K.sway('bulb2', 'bulb', V(base).addScaledVector(axis, 0.25), { amp: 0.6, grow: 0.05, lift: 0.08, stiff: 110 });
    const w = K.chainW(['bulb', 'bulb2'], [0.3, 0.8]);
    const pod = K.pod({
      base, axis, h: 0.61, r: 0.345, n: 5, mat: MAT.lobe, twist: 0.2, groove: 0.1, phase: 0.6, nu: 12, nv: 22, w,
      prof: curve([[0, 0.5], [0.12, 0.85], [0.36, 1], [0.58, 0.9], [0.75, 0.63], [0.88, 0.33], [0.96, 0.17], [1, 0.06]]),
    });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.8, L = [1.1, 1.07, 1.11, 1.06, 1.09][i], out = pod.P(a, 0, 1).sub(V(base));
      K.tip(pod.P(a, 0.88, 0.045), pod.P(a, L, 0.05), 0.045, { mat: MAT.lobe, w: () => w(1), flat: 0.6, bend: out.clone().multiplyScalar(-0.012), up: out });
    }
    K.occluders = [[0, 0.48, -0.23, 0.32, 0.6]];
  },
});
