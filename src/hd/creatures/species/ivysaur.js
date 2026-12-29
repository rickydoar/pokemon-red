import { saur, curve, MAT, V } from '../families/bulbasaur.js';

// Ivysaur: sturdier, with a pink bud cradled by four palm fronds.

export default saur({
  id: 'ivysaur', height: 1.4, modelH: 1.0, radius: 0.55, center: 0.48, tris: 12000, seed: 23,
  pal: {
    skin: 0x5cc4d4, skin2: 0x3c9cbc, spot: 0x1f6f9c, spot2: 0x1f6f9c, ink: 0x142a3c,
    iris: 0xd8283a, iris2: 0xff5c58, iris3: 0x7c1030, pupil: 0x1a0c14, mouth: 0x8e2236, tongue: 0xf48488,
    leaf: 0x3f9e3a, leaf2: 0x1d6a3a, leaf3: 0x86c848, bloom: 0xff4a86, bloom2: 0xb81e5c, bloom3: 0xff8aa8,
    ear: 0x34404a, trunk: 0x8a6a3a, crown: 0xffc830, claw: 0xfff8ec, glow: 0xffd0e0,
  },
  shiny: { skin: 0xa8d070, skin2: 0x80b45c, spot: 0x5c963a, spot2: 0x5c963a, ink: 0x24361a, leaf: 0x4aa83a, leaf2: 0x2a7034, leaf3: 0x9ccc48, bloom: 0xffb02a, bloom2: 0xd8601a, bloom3: 0xffe070, glow: 0xfff0a0 },
  outline: 0x1a3c50,
  rig: { drop: 0.105, koDrop: 0.04, stride: 0.1, step: 0.065, cadence: 1.8, bob: 0.018, sway: 0.05, jaw: 0.14 },
  style: {
    hop: 0.75, rear: 0.9, slow: 1.05,
    custom({ clips, fidgets, c }) {
      // paw the ground twice, then flare the fronds with a snort
      clips.taunt = c(1.4, [[0, {}], [0.12, { fyL: 0.06, fzL: 0.08, hp: 0.12, angry: 0.8, hy: -0.02, lift: -0.2 }, 'out'], [0.24, { fzL: -0.06, hp: 0.15, angry: 1, hy: -0.03 }, 'in'],
        [0.36, { fyL: 0.06, fzL: 0.08, hp: 0.12, angry: 1, hy: -0.02, lift: -0.3, spread: -0.4 }, 'out'], [0.48, { fzL: -0.06, hp: 0.15, angry: 1, hy: -0.04, sq: 0.06 }, 'in'],
        [0.62, { rear: 0.14, hp: -0.22, angry: 1, mouth: 1, lift: 1, spread: 1, bloom: 1.1, rustle: 1, shake: 0.4, ear: 0.5, glow: 0.3 }, 'back'],
        [0.82, { rear: 0.1, hp: -0.15, angry: 1, mouth: 0.8, lift: 0.8, spread: 0.9, bloom: 0.8, rustle: 0.6 }], [1, {}]]);
      // flex the fronds proudly
      fidgets.push(c(2.4, [[0, {}], [0.2, { rear: 0.08, hp: -0.15, lift: 1, spread: 1, bloom: 0.6, rustle: 0.5 }, 'back'], [0.4, { rear: 0.06, hp: -0.1, lift: 0.3, spread: 0.4, bloom: 0.3 }],
        [0.6, { rear: 0.08, hp: -0.15, hr: 0.1, lift: 1, spread: 1, bloom: 0.8, rustle: 0.6, blink: 0.3 }, 'back'], [0.8, { rear: 0.05, hp: -0.1, hr: 0.1, lift: 0.7, spread: 0.7, bloom: 0.5 }], [1, {}]]));
    },
  },
  build(K) {
    K.body({
      torso: [[0, 0.31, -0.16], [0.255, 0.195, 0.25]], chest: [[0, 0.31, 0.06], [0.255, 0.195, 0.22]], neck: [[0, 0.37, 0.15], [0.23, 0.16, 0.16]],
      head: {
        c: [0, 0.47, 0.22], r: [0.3, 0.17, 0.22], box: [[0, 0.005, 0.02], [0.28, 0.14, 0.185], 0.11],
        muzzle: [[0, -0.03, 0.09], [0.275, 0.09, 0.165], 0.05], snout: [[0, -0.03, 0.16], [0.13, 0.06, 0.1], 0.06],
        jaw: [[0, -0.125, 0.07], [0.235, 0.1, 0.165], 0.035],
        cheek: [[0.18, -0.04, 0.03], [0.14, 0.11, 0.155]], brow: [[0.145, 0.065, 0.09], [0.12, 0.085, 0.11], 0.05],
      },
      ear: { a: [0.17, 0.06, -0.03], b: [0.33, 0.235, -0.07], r: [0.115, 0.018], flat: 0.62, k: 0.035, n: [0.3, 0.15, 1], inner: { at: 0.62, w: 0.045, h: 0.48, depth: 0.022 } },
      front: { hip: [0.18, 0.3, 0.16], knee: [0.215, 0.19, 0.15], foot: [0.22, 0.08, 0.18], r: [0.118, 0.108, 0.098], paw: [0.105, 0.068, 0.118], claw: 0.024, pole: [0.5, 0, -1] },
      hind: { hip: [0.18, 0.3, -0.23], knee: [0.22, 0.19, -0.2], foot: [0.225, 0.08, -0.24], r: [0.125, 0.108, 0.098], thigh: [[0.19, 0.28, -0.24], [0.125, 0.145, 0.15]], paw: [0.105, 0.068, 0.118], claw: 0.024, pole: [0.5, 0, 1] },
    });
    K.eyes({
      from: [0, 0.045, 0.03], dir: [0.66, 0, 1], w: 0.074, h: 0.064,
      shape: `vec2 a=e-vec2(.014,-.022); float shape=el(a, vec2(W*1.38,H*1.58)); shape=smx(shape, el(e-vec2(-.035,-.01), vec2(W*1.72,H*1.8)), .015); shape=smx(shape, -(e.y+H*.62)-e.x*.1, .01); shape=smx(shape, (e.y-e.x*.5-H*.6)*.9, .02);`,
      irisAt: [-0.01, -0.004], irisR: [0.034, 0.05], pupilAt: [-0.003, 0.0], pupilR: [0.012, 0.021], glintAt: [0.012, 0.012], glintR: [0.0065, 0.0065],
      closeY: -0.35, lidTop: 1.1, angryAt: 0.25, angrySlope: 0.6,
    });
    K.mouth({ y: -0.058, cz: 0.04, rx: 0.32, rz: 0.23, ang: 1.08, open: 0.07, rest: 0, smile: 0.012, curl: 0.008, beak: 0.012, beakW: 0.35, teeth: [[0.7, 0.017, 0.04, true]], nose: [0.032, 0.04, 0.01, 0.004, 0.5] });

    K.mark([0.14, 1.45, 1], [[-1, -0.2], [-0.3, -0.8], [1, -0.3], [0.6, 0.7], [-0.5, 0.7]], { r: 0.066, stretch: [1.25, 0.85], rot: -0.2 });
    K.mark([-0.06, 0.56, 1], [[-0.9, -0.6], [0.9, -0.6], [0.1, 1]], { r: 0.028, rot: 0.4 });
    K.stroke(K.H.c, [0.32, 0.55, 1], [-0.012, -0.02], [0.014, 0.022], 0.0042, { bend: 0.004, alpha: 0.8 });
    K.legMark('F', 1, 0.2, [0.4, 0, 1], [[-0.9, 0.7], [0.9, 0.5], [0.6, -0.6], [-0.2, -1]], { r: 0.055 });
    K.legMark('F', 1, 0.12, [0.1, 0, 1], 3, { r: 0.026 });
    K.legMark('F', -1, 0.17, [0.3, 0, 1], 4, { r: 0.04 });
    K.legMark('B', 1, 0.24, [1, 0.2, 0.3], 5, { r: 0.06, mirror: true });
    K.spot([0, 0.34, -0.05], [1, 0.6, 0.1], 5, { r: 0.07, stretch: [1.4, 0.7], on: 'body', mirror: true });
    K.spot([0, 0.3, -0.05], [1, 0.1, -0.2], 4, { r: 0.03, on: 'body', mirror: true });
    K.spot([0, 0.3, -0.2], [-0.4, 0.3, -1], 5, { r: 0.06, on: 'body' });

    // plant
    const base = V(0, 0.45, -0.17);
    K.sway('plant', 'chest', base, { amp: 0.5, grow: 0.03, lift: 0.06 });
    const axis = V(0, 1, -0.18).normalize();
    K.sway('bud', 'plant', base, { amp: 0.8, grow: 0.12, lift: 0.1, wilt: 0.25 });
    const bb = base.clone().add(V(0, 0.02, 0)), prof = curve([[0, 0.4], [0.12, 0.8], [0.36, 1], [0.6, 0.91], [0.8, 0.62], [0.92, 0.3], [1, 0.03]]);
    const bw = K.rigid('bud');
    K.pod({ base: bb, axis, h: 0.54, r: 0.2, n: 3, mat: MAT.bud, inner: true, twist: 0.5, groove: 0.06, phase: 0.3, prof, w: bw, nu: 10, nv: 16 });
    K.bulb({ base: bb, axis, h: 0.54, r: 0.212, n: 3, mat: MAT.bud, twist: 0.3, overlap: 1.15, dome: 0.03, lapAt: (x) => 0.025 + 0.075 * (x * 0.5 + 0.5), thick: 0.12, phase: 1.35, prof,
      shape: curve([[0, 0.7], [0.3, 0.98], [0.5, 1], [0.7, 0.8], [0.86, 0.45], [0.97, 0.03], [1, 0.02]]), t1: 0.97, w: bw, nu: 14, nv: 18 });
    const L = [
      [1.45, 0.62, [[0, 0], [0.3, 0.26], [0.65, 0.5], [1, 0.62]], [0, 1, 0.7]],
      [2.25, 0.62, [[0, 0], [0.3, 0.12], [0.65, 0.1], [1, -0.06]], [0, 1, 0.55]],
    ];
    let i = 0;
    for (const [az, len, path, up] of L) for (const sg of [1, -1]) {
      K.leaf({ name: 'lf' + i, parent: 'plant', at: base.clone().add(V(Math.sin(az * sg) * 0.1, 0.03, Math.cos(az * sg) * 0.1)), az: az * sg, len, path, up, width: 0.22, n: 8, blunt: 0.5, phase: i * 1.7, droop: 0.15, lift: az < 2 ? 0.1 : 0.18, droopK: az < 2 ? 0.8 : 0.5, wilt: az < 2 ? 0.25 : 0.05 });
      i++;
    }
    K.occluders = [[0, 0.5, -0.17, 0.25, 0.6]];
  },
});
