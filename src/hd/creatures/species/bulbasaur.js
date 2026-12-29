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
  shiny: { skin: 0xb4e070, skin2: 0x86c45a, spot: 0x5a9a3a, spot2: 0x5a9a3a, ear: 0x5a9a3a, ink: 0x24361a, leaf: 0x3aa848, leaf2: 0x1c7040, leaf3: 0x7ccc50 },
  outline: 0x1c4a4a,
  rig: { drop: 0.1, stride: 0.085, step: 0.06, cadence: 2.1, bob: 0.02, sway: 0.06, jaw: 0.12 },
  style: { hop: 1, rear: 1 },
  build(K) {
    K.body({
      torso: [[0, 0.3, -0.15], [0.28, 0.21, 0.25]], chest: [[0, 0.3, 0.06], [0.275, 0.2, 0.22]], neck: [[0, 0.36, 0.14], [0.25, 0.16, 0.16]],
      head: {
        c: [0, 0.48, 0.2], r: [0.34, 0.205, 0.24], box: [[0, 0.005, 0.02], [0.315, 0.17, 0.2], 0.14],
        muzzle: [[0, -0.055, 0.09], [0.3, 0.115, 0.185]], jaw: [[0, -0.13, 0.08], [0.25, 0.09, 0.165], 0.05],
        cheek: [[0.19, -0.05, 0.05], [0.17, 0.125, 0.17]], brow: [[0.16, 0.055, 0.1], [0.14, 0.115, 0.12]],
      },
      ear: { a: [0.2, 0.1, -0.01], b: [0.285, 0.235, -0.03], r: [0.105, 0.032], flat: 0.85, k: 0.045, amp: 0.8 },
      front: { hip: [0.19, 0.28, 0.15], knee: [0.22, 0.18, 0.14], foot: [0.225, 0.08, 0.17], r: [0.125, 0.115, 0.105], paw: [0.112, 0.07, 0.122], claw: 0.023, pole: [0.5, 0, -1] },
      hind: { hip: [0.19, 0.28, -0.22], knee: [0.23, 0.18, -0.19], foot: [0.23, 0.08, -0.23], r: [0.13, 0.115, 0.105], thigh: [[0.2, 0.26, -0.23], [0.13, 0.15, 0.15]], paw: [0.112, 0.07, 0.122], claw: 0.023, pole: [0.5, 0, 1] },
    });
    K.eyes({
      from: [0, 0.04, 0.03], dir: [0.7, 0, 1], w: 0.084, h: 0.086, whitePupil: true,
      shape: `vec2 a=e-vec2(.014,-.026); float shape=el(a, vec2(W*1.36,H*1.42)); shape=smx(shape, el(e-vec2(-.03,-.012), vec2(W*1.62,H*1.6)), .025); shape=smx(shape, -(e.y+H*.72)-e.x*.04-2.5*e.x*e.x, .012);`,
      lash: `outer=max(outer, fl(taper(e, vec2(.012,H*.93), vec2(W*1.12,H*.86), .0045, .006))*show*(1.-smoothstep(.1,.4,max(angry,blink))));`,
      irisAt: [0.016, -0.006], irisR: [0.039, 0.062], pupilAt: [0.004, -0.004], pupilR: [0.0085, 0.021], glintAt: [-0.015, 0.025], glintR: [0.005, 0.006], glint2: false,
      closeY: -0.4, lidTop: 1.15, angryAt: 0.35,
    });
    K.mouth({ y: -0.075, cz: 0.04, rx: 0.36, rz: 0.24, ang: 1.05, open: 0.068, rest: 0.42, smile: 0.03, curl: 0.012, beak: 0.006, teeth: [[0.55, 0.014, 0.026]], nose: [0.035, 0.045, 0.011, 0.0045, 0.5], tongueY: 1.0, tongueH: 0.85, tongueW: 0.85 });

    K.mark([0.03, 1.0, 1], [[-1, -0.3], [-0.6, -0.75], [0.8, -0.6], [1.05, 0.2], [0.4, 0.75], [-0.7, 0.6]], { r: 0.08, stretch: [1.25, 0.85], rot: 0.12 });
    K.mark([0.2, 0.5, 1], [[-0.8, -0.7], [0.9, -0.5], [0, 1]], { r: 0.024, mirror: true, rot: 0.3 });
    K.stroke(K.H.c, [0.36, 0.6, 1], [-0.014, -0.02], [0.018, 0.024], 0.005, { kind: 1, bend: 0.004 });
    K.legMark('F', 1, 0.18, [0.35, 0, 1], [[-0.9, 0.6], [0.8, 0.8], [0.3, -1], [-0.5, -0.6]], { r: 0.055 });
    K.legMark('F', 1, 0.11, [1, 0, 0.3], 4, { r: 0.03 });
    K.legMark('F', -1, 0.16, [0.25, 0, 1], 4, { r: 0.055 });
    K.legMark('B', 1, 0.19, [1, 0.1, 0.3], 5, { r: 0.065, mirror: true });
    K.spot([0, 0.33, -0.03], [1, 0.5, 0.2], 5, { r: 0.065, on: 'body', mirror: true });
    K.spot([0, 0.3, -0.2], [0.4, 0.2, -1], 5, { r: 0.06, on: 'body' });

    // bulb
    const base = [0, 0.36, -0.18], axis = V(0, 1, -0.38).normalize();
    K.sway('bulb', 'chest', base, { amp: 0.8, grow: 0.1, lift: 0.12 });
    K.sway('bulb2', 'bulb', V(base).addScaledVector(axis, 0.25), { amp: 0.6, grow: 0.05, lift: 0.08, stiff: 110 });
    K.bulb({
      base, axis, h: 0.66, r: 0.32, n: 6, mat: MAT.lobe, twist: 0.3, overlap: 1.5, dome: 0.1, lap: 0.04, phase: 0.5, thick: 0.06, core: 0.95, nu: 10, nv: 18,
      prof: curve([[0, 0.5], [0.12, 0.84], [0.35, 1], [0.58, 0.92], [0.75, 0.68], [0.87, 0.36], [0.94, 0.2], [1, 0.13]]),
      shape: (t) => (t < 0.78 ? 1 : 0.2 + 0.8 * Math.pow(Math.max(0, 1 - (t - 0.78) / 0.22), 0.8)),
      flare: (t) => (t > 0.92 ? (t - 0.92) * 0.9 : 0), jitter: 0.04, coreTop: 0.97,
      w: K.chainW(['bulb', 'bulb2'], [0.3, 0.8]),
    });
    K.occluders = [[0, 0.48, -0.23, 0.32, 0.6]];
    for (const sg of [1, -1]) K.vine(sg, 'chest', [0.17 * sg, 0.42, -0.06], 0.85, 0.024, { wide: 0.45 });
  },
});
