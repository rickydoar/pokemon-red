import { add, norm, lerp, smooth, field, aim, ramp, path, chain, loft, nose, tuft, lock, ear, legs, partsGLSL, canineEyes, canineMouth, quadAnim, quadRig, canine, clip } from '../families/arcanine.js';

// Ninetales: a slender golden fox with a flowing crest and nine long, ember-tipped tails.

const HC = [0, 0.75, 0.26];
const HS = 1.18;
const H = (x, y, z) => add(HC, [x * HS, y * HS, z * HS]);
const hr = (r) => (Array.isArray(r) ? r.map((v) => v * HS) : r * HS);
const FRONT = { j: [[0.068, 0.41, 0.13], [0.07, 0.22, 0.11], [0.07, 0.05, 0.14]], r: [0.056, 0.04, 0.035], paw: [0.041, 0.03, 0.052], toes: 3 };
const HIND = { j: [[0.072, 0.42, -0.19], [0.08, 0.18, -0.29], [0.08, 0.05, -0.25]], r: [0.064, 0.037, 0.034], paw: [0.04, 0.029, 0.052], toes: 3,
  thigh: [[0.075, 0.36, -0.18], [0.064, 0.11, 0.095], [-0.35, 0, 0]], via: [[0.08, 0.3, -0.15], 0.052] };
const EAR_A = H(0.045, 0.05, 0.0), EAR_B = H(0.085, 0.19, -0.02);
const ROOT = [0, 0.47, -0.27];

// Nine tails in a lush fan. i = -4..4. The outer pair sweeps low and forward.
const TAILS = [];
for (let i = -4; i <= 4; i++) {
  const a = Math.abs(i), s = Math.sign(i) || 1;
  const P0 = add(ROOT, [s * 0.012 * a, 0, 0]);
  let pts;
  if (a < 4) {
    // Each tail rises in its own plane, swells into a round lobe, then curls its tip over and down.
    const yaw = [0, 0.5, 0.95, 1.35][a], el = [1.3, 1.15, 0.85, 0.42][a], L = [0.62, 0.61, 0.58, 0.55][a], deep = [0.16, 0.02, 0.1, 0.02][a];
    const hz = [s * Math.sin(yaw) * 0.85, 0, -Math.cos(yaw) - 0.25];
    const at = (r, y) => [P0[0] + hz[0] * r * L, P0[1] + y * L, P0[2] + hz[2] * r * L - deep * Math.min(1, (r + y) * 1.2)];
    const c = Math.cos(el), u = Math.sin(el);
    // (along, across) in the tail's plane; across > 0 is the upper side
    const Q = (al, ac) => at(al * c - ac * u, al * u + ac * c);
    pts = [P0, Q(0.25, -0.03), Q(0.55, 0.0), Q(0.8, 0.04), Q(0.98, -0.02), Q(1.08, -0.14), Q(1.1, -0.28), Q(1.14, -0.4)];
  } else {
    pts = [P0, [s * 0.1, 0.42, -0.4], [s * 0.24, 0.34, -0.47], [s * 0.34, 0.23, -0.42], [s * 0.36, 0.16, -0.28], [s * 0.34, 0.13, -0.12], [s * 0.3, 0.14, 0.02], [s * 0.26, 0.18, 0.12]];
  }
  TAILS.push({ at: path(pts), i, a, s, th: a === 4 ? 0.115 : 0.135 });
}
const tailR = (th, low) => low
  ? ramp([[0, 0.022], [0.15, th * 0.55], [0.36, th], [0.5, th * 0.92], [0.7, th * 0.52], [0.88, th * 0.2], [1, 0.004]])
  : ramp([[0, 0.022], [0.18, th * 0.45], [0.4, th * 0.95], [0.56, th], [0.74, th * 0.72], [0.9, th * 0.32], [1, 0.004]]);

const CREST = path([H(0, 0.06, 0.04), H(0, 0.11, -0.06), H(0, 0.11, -0.18), H(0, 0.08, -0.34)]);

function build(S, def) {
  S.bone('hips', 'root', [0, 0.44, -0.17]);
  S.ball([0, 0.44, -0.18], [0.1, 0.105, 0.125]);
  S.bone('spine', 'hips', [0, 0.44, -0.08]);
  S.ball([0, 0.445, -0.05], [0.09, 0.092, 0.14], { k: 0.07 });
  S.bone('chest', 'spine', [0, 0.44, 0.05]);
  S.ball([0, 0.45, 0.11], [0.105, 0.125, 0.125], { k: 0.07 });
  S.bone('neck', 'chest', [0, 0.52, 0.17]);
  S.limb([0, 0.49, 0.14], H(0, -0.04, -0.03), 0.085, 0.062, { k: 0.05 });
  S.bone('head', 'neck', H(0, -0.05, -0.03));
  S.with({ color: 'mHead' }, () => {
    S.ball(HC, hr([0.088, 0.08, 0.095]), { k: 0.04 });
    S.both(() => {
      S.ball(H(0.042, -0.025, 0.01), hr([0.056, 0.05, 0.065]), { k: 0.04 });
      S.limb(H(0.062, -0.03, 0.04), H(0.005, -0.035, 0.165), hr(0.03), hr(0.017), { k: 0.04 });
    });
    S.limb(H(0, 0.0, 0.05), H(0, -0.025, 0.18), hr(0.055), hr(0.021), { k: 0.04 });
    S.limb(H(0, -0.052, 0.04), H(0, -0.052, 0.14), hr(0.044), hr(0.022), { k: 0.03 });
  });
  const F = field(S);
  S.both(() => legs(S, FRONT, HIND));

  // chest ruff: a full bib tapering to soft points
  S.with({ color: 'fur', group: 'fur' }, () => {
    S.ball([0, 0.47, 0.19], [0.11, 0.14, 0.1], { bone: 'chest', k: 0.05 });
    S.limb([0, 0.5, 0.19], H(0, -0.07, -0.01), 0.1, 0.06, { bone: 'neck', k: 0.06 });
    lock(S, [0, 0.45, 0.22], [0, 0.35, 0.26], [0, 0.25, 0.22], 0.085, { bone: 'chest', k: 0.06, flat: 0.7, up: [0, 0, 1] });
    for (const s of [-1, 1]) {
      lock(S, [s * 0.04, 0.46, 0.21], [s * 0.065, 0.37, 0.25], [s * 0.06, 0.29, 0.21], 0.065, { bone: 'chest', k: 0.05, flat: 0.7, up: [s * 0.4, 0, 1] });
      lock(S, [s * 0.06, 0.49, 0.18], [s * 0.11, 0.42, 0.2], [s * 0.115, 0.35, 0.17], 0.055, { bone: 'chest', k: 0.05, flat: 0.7, up: [s, 0, 0.5] });
    }
  });
  S.ball(add(ROOT, [0, 0, -0.02]), 0.055, { bone: 'hips', k: 0.03 });

  S.both(() => S.bone('earL', 'head', EAR_A));
  S.crest = chain(S, 'crest', 'head', CREST, 2, { root: 0.5 });
  S.tails = TAILS.map((T, i) => chain(S, `tl${i}_`, 'hips', T.at, 4, { root: 0.5 }));

  const E = canineEyes(S, F, {
    from: H(0, 0.005, 0.02), dir: aim(0.75, 0.1), w: 0.04, h: 0.016, tilt: -0.32, kind: 'fox', front: 0.25,
    color: 0xe02a2a, color2: 0xff7a50, color3: 0x7a0c14, iris: [0.75, 1.4], look: [-0.12, 0], anger: 0.5, line: 0.0028, blushAt: [0.01, -0.035], closedW: 0.028,
  });
  const mAt = F.out(H(0, -0.045, 0.08), [0, -0.02, 1]);
  S.noseAt = F.out(H(0, -0.02, 0.12), [0, 0.05, 1]);
  const M = canineMouth(S, { at: mAt, axis: HC[2] + 0.09, w: 0.1, open: 0.04, smile: 0.013, line: 0.0025, fangs: 0.4 });
  def.glslFace = M + E;
}

function parts(P, S) {
  nose(P, S.noseAt, 0.013, { wide: 1.2, tall: 0.85, sink: 0.4 });
  TAILS.forEach((T, i) => {
    const r = tailR(T.th, T.a === 4);
    loft(P, T.at, (t) => { const R = Math.max(0.002, r(t)); return [R, R * 0.92]; }, {
      up: T.a === 4 ? [0, 1, 0] : [T.s * 0.8 + 0.2, 0, 0.6], nu: 14, nv: 26, w: S.tails[i].w,
      ext: (u, t, c, s) => [c, t, s, 5], ao: (t) => lerp(0.55, 1, smooth(0.05, 0.45, t)),
    });
  });
  // flowing crest
  const W = S.crest.w;
  const lockC = (pts, R, n, fl = 0.5) => { const at = path(pts.map((p) => H(...p))); tuft(P, null, null, null, R, { at, w: W, n, flat: fl, full: 0.38, base: 0.7, nb: 0.5, sn: norm(add(n, [0, 0.8, 0])), nu: 10, nv: 12, ao0: 0.85, pow: 1.1, belly: 1 }); };
  lockC([[0, 0.02, 0.07], [0, 0.08, -0.02], [0, 0.1, -0.14], [0, 0.08, -0.28]], 0.1, [1, 0, 0], 0.8);
  lockC([[0, 0.04, 0.06], [0, 0.12, -0.02], [0, 0.16, -0.15], [0, 0.2, -0.33]], 0.08, [1, 0, 0], 0.7);
  lockC([[0, 0.03, 0.03], [0, 0.09, -0.1], [0, 0.09, -0.24], [0, 0.06, -0.4]], 0.085, [1, 0, 0], 0.7);
  lockC([[0, 0.02, -0.01], [0, 0.05, -0.12], [0, 0.0, -0.23], [0, -0.1, -0.32]], 0.08, [1, 0, 0], 0.7);
  for (const s of [-1, 1]) {
    lockC([[s * 0.015, 0.04, 0.05], [s * 0.04, 0.1, -0.06], [s * 0.06, 0.12, -0.19], [s * 0.09, 0.13, -0.36]], 0.075, [s, 0.5, 0.2], 0.6);
    lockC([[s * 0.02, 0.03, 0.02], [s * 0.05, 0.06, -0.1], [s * 0.075, 0.04, -0.22], [s * 0.1, -0.02, -0.35]], 0.07, [s, 0.3, 0.2], 0.6);
  }
  P.both(() => {
    ear(P, EAR_A, EAR_B, [0.4, 0, 1], { W: 0.05, T: 0.02, cup: 0.02, rim: 0.62, end: 0.8, w: 'earL', nu: 12, nv: 8,
      prof: (t) => Math.pow(1 - t, 0.9) * (0.9 + 0.3 * Math.sin(t * Math.PI)) });
  });
}

const glsl = /* glsl */`{
  vec3 coat = fPal(0, p.y), fur = fPal(1, p.y);
  col = coat; gSheen = .3;
  ${partsGLSL({ fur: 'fur', coat: 'coat', tail: `
      float ang = atan(vExt.z, vExt.x + 1e-6);
      col = mix(uPal2[0], uPal[0], smoothstep(.1, .6, vExt.y));
      float band = vExt.y - (.5 + (aJagR(ang, 11., 1.) - .5) * .12);
      col = mix(col, uPal[1], smoothstep(-.03, .05, band) * .75);
      float tip = vExt.y - (.86 + (aJagR(ang, 9., 4.) - .5) * .06);
      float tk = fFill(-tip * .6);
      col = mix(col, mix(uPal[2], uPal2[2], smoothstep(.85, 1., vExt.y)), tk);
      gGlow = tk * uFace.z * .5;` })}
  else {
    float mFur = cLayer(vP0.x);
    col = mix(col, fur, mFur);
  }
}`;

export default canine({
  id: 'ninetales', size: 1.5, height: 1.15, radius: 0.58, center: 0.5, tris: 6000, res: 0.005,
  base: { c: 0xf6e294, c2: 0xe6c878, lo: 0.0, hi: 0.8 },
  colors: { fur: { c: 0xfff8d8, c2: 0xf8eab4, lo: 0.3, hi: 0.9 }, mark: { c: 0xf8a040, c2: 0xf06a20 }, ear: { c: 0xe0c890, c2: 0xb89c68 }, nose: { c: 0x6a5040, c2: 0x3a2a20 } },
  shiny: { base: { c: 0xe4e6ee, c2: 0xc4c8d8 }, fur: { c: 0xffffff, c2: 0xe8eaf2 }, mark: { c: 0x8c9cff, c2: 0x5a68e0 }, ear: { c: 0xc0c4d4, c2: 0x9094a8 } },
  line: 0x5a4020, lineCol: [0x7a6030, 0x50546a], ao: 0xd8c0a8,
  glsl, build, parts,
  embers: { at: TAILS.filter((T) => T.a < 4).map((T) => T.at(0.9)), n: 22, size: 0.045, rise: 0.35, idle: 0.2, shiny: { c0: [0.3, 0.45, 1.6], c1: [1.2, 1.4, 2.2] } },
  anim: quadAnim({ cadence: 10, energy: 0.7, breath: 2.2, k: 0.75, hop: 0.7, wagK: 0.8,
    clips: (P) => {
      const fan = { aux: 0.15, lean: -0.15, hp: -0.3, mouth: 0.9, angry: 0.7, aux2: 1.3, tLift: 0.6, wag: 1, glow: 1, ear: 0.4 };
      const poise = { hp: -0.2, hr: 0.15, hyaw: 0.3, twist: -0.2, blink: 0.5, aux2: 0.8, tLift: 0.4, wag: 1, fyL: 0.08, fzL: 0.05 };
      return {
        intro: [1.7, [[0, { ...P.crouch, sq: 0.1, blink: 1, aux2: -1, fold: 1 }], [0.2, { ...P.crouch, aux2: -1, fold: 0.8, angry: 0.4 }], [0.42, fan, 'back'], [0.75, { ...fan, mouth: 0.7, glow: 0.7 }], [1, {}]]],
        taunt: [1.6, [[0, {}], [0.25, poise, 'out'], [0.5, { ...poise, tCurl: 0.5, hr: 0.2 }], [0.75, { ...poise, tCurl: -0.4, blink: 0, angry: 0.6 }], [1, {}]]],
        happy: [1.6, [[0, {}], [0.15, P.land, 'out'], [0.35, { ...P.cheer, y: 0.1, aux2: 1.3, glow: 0.6 }, 'out'], [0.55, P.land, 'in'], [0.75, { happy: 1, blush: 1, mouth: 0.5, hr: 0.25, hp: -0.2, aux2: 1, wag: 1.2 }], [1, {}]]],
        guard: [1.0, [[0, {}], [0.2, { ...P.guard, twist: 0.25, hyaw: -0.25, glow: 0.5 }, 'back'], [0.78, { ...P.guard, twist: 0.25, hyaw: -0.25 }], [1, {}]]],
      };
    },
    fidgets: [
      // fan the tails and preen
      clip(3.4, [[0, {}], [0.25, { aux2: 1.2, tLift: 0.4, wag: 1, hp: -0.2, blink: 1 }], [0.55, { aux2: 1.2, tLift: 0.4, wag: 1, hp: -0.15, hyaw: 0.5, blink: 1 }], [0.8, { aux2: 0.5, hyaw: 0.6, twist: 0.2 }], [1, {}]]),
    ],
  }),
  rig: quadRig({ center: [0, 0.44, 0], stride: 0.12, lift: 0.07, give: 0.5, reach: 1.2, mane: ['crest0', 'crest1'], maneAmp: 0.6,
    wagRate: 2, wagAmp: 0.08, idleWag: 0.03, swayRate: 1.4,
    tails: TAILS.map((T, i) => ({ names: [0, 1, 2, 3].map((j) => `tl${i}_${j}`), tip: T.at(0.6), phase: T.i * 0.7, sway: 0.06,
      spread: -T.s * 0.22 * (T.a / 4), flare: T.a === 4 ? 0.15 : 0.1, lift: T.a === 4 ? 0.5 : 0.8, trail: T.a === 4 ? 0 : 0.1,
      fold: T.a === 4 ? -T.s * 0.35 : -T.s * 0.12, foldLift: T.a === 4 ? 0.15 : 0.25, rest: [0.9 - T.i * 0.28, 0.12 + (T.a % 2) * 0.12, -1] })) }),
});
