import { add, mul, norm, cross, field, aim, chain, nose, ear, legs, curlPath, curl, partsGLSL, canineEyes, canineMouth, quadAnim, quadRig, canine, clip } from '../families/arcanine.js';

// Vulpix: a russet fox kit with six curled tails and a trio of curls on its head.

const HC = [0, 0.62, 0.24];
const H = (x, y, z) => add(HC, [x, y, z]);
const FRONT = { j: [[0.085, 0.36, 0.12], [0.09, 0.2, 0.1], [0.09, 0.06, 0.13]], r: [0.068, 0.052, 0.048], paw: [0.054, 0.036, 0.062], toes: 3 };
const HIND = { j: [[0.09, 0.36, -0.17], [0.1, 0.17, -0.25], [0.1, 0.06, -0.21]], r: [0.075, 0.048, 0.045], paw: [0.052, 0.035, 0.062], toes: 3,
  thigh: [[0.09, 0.31, -0.16], [0.068, 0.115, 0.105], [-0.3, 0, 0]], k: 0.05 };
const EAR_A = H(0.1, 0.06, -0.02), EAR_B = H(0.3, 0.25, -0.09);
const ROOT = [0, 0.42, -0.25];

// [yaw outward, pitch, reach, bulb radius, roll of the curl plane]
const FAN = [[0.3, 1.22, 0.36, 0.135, 0.4], [0.6, 0.82, 0.37, 0.138, 0.5], [0.85, 0.4, 0.33, 0.13, 0.6]];
const TAILS = [];
for (const s of [1, -1]) FAN.forEach(([yaw, pitch, L, R, roll], i) => {
  const d = [s * Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const out = mul(norm(cross([0, 1, 0], d)), -s), up = norm(cross(d, cross([0, 1, 0], d)));
  const toward = norm(add(mul(up, -Math.cos(roll)), out, Math.sin(roll)));
  TAILS.push({ K: curlPath(add(ROOT, [s * 0.02, 0, 0]), d, toward, L, R, { wide: 0.85 }), s, i });
});

const CREST = [
  curlPath(H(0, 0.1, 0.11), [0, 0.75, -0.65], [0.35, -0.65, -0.7], 0.13, 0.085, { wide: 0.8 }),
  ...[1, -1].map((s) => curlPath(H(s * 0.04, 0.09, 0.1), [s * 0.5, 0.6, -0.6], [s * 0.8, -0.55, -0.1], 0.1, 0.07, { wide: 0.8 })),
];

function build(S, def) {
  S.bone('hips', 'root', [0, 0.37, -0.16]);
  S.ball([0, 0.37, -0.17], [0.125, 0.125, 0.14]);
  S.bone('chest', 'hips', [0, 0.37, -0.02]);
  S.ball([0, 0.37, -0.03], [0.118, 0.12, 0.15], { k: 0.07 });
  S.ball([0, 0.385, 0.1], [0.125, 0.135, 0.135], { k: 0.07 });
  S.bone('neck', 'chest', [0, 0.46, 0.15]);
  S.limb([0, 0.42, 0.12], H(0, -0.06, -0.04), 0.1, 0.09, { k: 0.06 });
  S.bone('head', 'neck', H(0, -0.08, -0.04));
  S.with({ color: 'mHead' }, () => {
    S.ball(HC, [0.16, 0.135, 0.145], { k: 0.05 });
    S.both(() => {
      S.ball(H(0.085, -0.045, 0.02), [0.1, 0.08, 0.1], { k: 0.06 });
      S.limb(H(0.13, -0.05, 0.05), H(0.01, -0.05, 0.22), 0.05, 0.026, { k: 0.06 });
    });
    S.limb(H(0, -0.005, 0.08), H(0, -0.035, 0.235), 0.08, 0.032, { k: 0.05 });
    S.ball(H(0, -0.09, 0.12), [0.068, 0.048, 0.095], { k: 0.04 });
  });
  const F = field(S);
  S.both(() => legs(S, FRONT, HIND));
  S.ball(add(ROOT, [0, 0.02, -0.04]), [0.085, 0.085, 0.085], { bone: 'hips', color: 'fur', group: 'fur', k: 0.03 });
  S.ball(H(0, 0.125, 0.05), [0.085, 0.045, 0.07], { bone: 'head', color: 'fur', group: 'fur', k: 0.02 });
  S.both(() => S.bone('earL', 'head', EAR_A));
  S.bone('crest', 'head', H(0, 0.12, 0.04));
  S.tails = TAILS.map((T, i) => chain(S, `tl${i}_`, 'hips', T.K.at, 2, { root: 0 }));

  const E = canineEyes(S, F, {
    from: H(0, 0.0, 0.02), dir: aim(0.6, 0.1), w: 0.04, h: 0.048, tilt: -0.25, kind: 'bead', front: 0.2,
    color: 0x5a3028, color2: 0xa06a58, color3: 0x24100e, anger: 0.6, line: 0.004, blushAt: [0.02, -0.07],
  });
  const mAt = F.out(H(0, -0.075, 0.08), [0, -0.05, 1]);
  S.noseAt = F.out(H(0, -0.025, 0.12), [0, 0.05, 1]);
  const M = canineMouth(S, { at: mAt, axis: HC[2] + 0.13, w: 0.08, open: 0.048, smile: 0.014, cat: 0.006, line: 0.0028, fangs: 0.5 });
  def.glslFace = M + E;
}

function parts(P, S) {
  nose(P, S.noseAt, 0.019, { wide: 1.3, tall: 0.85, sink: 0.3 });
  TAILS.forEach((T, i) => curl(P, T.K, { w: S.tails[i].w, r0: T.K.R * 0.45, ao0: 0.75 }));
  CREST.forEach((K) => curl(P, K, { w: 'crest', r0: K.R * 0.55, r1: K.R * 0.9, ao0: 0.85, nv: 5, bu: 18, bv: 10 }));
  P.both(() => {
    ear(P, EAR_A, EAR_B, [0.35, 0.05, 1], { W: 0.105, T: 0.035, cup: 0.045, rim: 0.74, end: 0.86, w: 'earL',
      prof: (t) => Math.pow(1 - t, 0.85) * (0.85 + 0.45 * Math.sin(Math.min(1, t * 1.3 + 0.1) * Math.PI) * (1 - t * 0.5)) });
  });
}

const glsl = /* glsl */`{
  vec3 coat = fPal(0, p.y), fur = fPal(1, p.y);
  col = coat; gSheen = .2;
  ${partsGLSL({ fur: 'fur', coat: 'coat', tail: `float sd = aSpiral(vExt.xy); float face = smoothstep(.2, .45, abs(vExt.z));
      col = mix(uPal2[1], uPal[1], smoothstep(-1., .6, vExt.x - vExt.y * .5));
      col = mix(col, uPal2[1] * .72, (1. - smoothstep(.03, .16, sd)) * face * .7);
      col = mix(col, uPal2[1] * .4, cFill((sd - .035) * .1) * face * .85);`,
    extra: 'else { col = mix(uPal2[1] * .9, mix(uPal2[1], uPal[1], .3), smoothstep(0., 1., vExt.y)); }' })}
  else {
    float mFur = cLayer(vP0.x), mLeg = max(cLayer(vP1.y), cLayer(vP1.z)), mHead = cLayer(vP1.w);
    float belly = max(cEll(vec2(p.x, p.y - .365), vec2(.066, .1)), .1 - p.z);
    col = mix(col, uPal[4], fFill(belly) * (1. - mHead));
    float ang = atan(q.x - .095, q.z - (q.z > -.04 ? .12 : -.22) + 1e-6);
    float sock = q.y - (.13 + (aJagR(ang, 7., 2.) - .5) * .045);
    col = mix(col, uPal[2], fFill(sock) * mLeg);
    col = mix(col, mix(uPal2[1], uPal[1], .3), mFur);
  }
}`;

export default canine({
  id: 'vulpix', size: 1.1, height: 0.9, radius: 0.5, center: 0.45, tris: 7000, res: 0.0055,
  base: { c: 0xd08058, c2: 0xc07048, lo: 0.1, hi: 0.7 },
  colors: { fur: { c: 0xff9440, c2: 0xe8702a, lo: 0.3, hi: 0.9 }, mark: 0x9a5440, ear: { c: 0x8a4a38, c2: 0x5a2c24 }, pale: 0xfff0d8, nose: { c: 0x4a2a28, c2: 0x241414 } },
  shiny: { base: { c: 0xe8c050, c2: 0xd8a83c }, fur: { c: 0xffa860, c2: 0xf08a48 }, mark: 0x8a8a48, ear: { c: 0x6a6a30, c2: 0x44441e } },
  shinyEyes: { color: 0x4a6a30, color2: 0x90b060, color3: 0x1c2a10 },
  line: 0x4a2018, lineCol: [0x5a2a1c, 0x5a4810], ao: 0xd8a0a0,
  glsl, build, parts,
  embers: { at: [[0, 0.7, -0.45], [0.2, 0.6, -0.45], [-0.2, 0.6, -0.45], [0, 0.5, 0.3]], n: 16, size: 0.05, rise: 0.4 },
  anim: quadAnim({ cadence: 13, energy: 1.1, k: 0.9,
    clips: (P) => ({
      // bouncy side-to-side hops
      happy: [1.5, [[0, {}], [0.1, P.land, 'out'], [0.25, { ...P.cheer, x: 0.06, spin: 0.5, hr: 0.2 }, 'out'], [0.4, { ...P.land, x: 0.06, spin: 0.3 }, 'in'], [0.56, { ...P.cheer, x: -0.06, spin: -0.5, hr: -0.2 }, 'out'], [0.72, { ...P.land, x: -0.04, spin: -0.2 }, 'in'], [1, {}]]],
      guard: [1.0, [[0, {}], [0.2, { ...P.guard, twist: 0.3, hyaw: -0.3, glow: 0.4 }, 'back'], [0.78, { ...P.guard, twist: 0.3, hyaw: -0.3 }], [1, {}]]],
    }),
    fidgets: [
      // glance back at its tails
      clip(2.8, [[0, {}], [0.2, { hyaw: 0.9, twist: 0.4, tCurl: -0.6, wag: 0.8 }], [0.5, { hyaw: 0.9, twist: 0.4, tCurl: -0.6, wag: 1.2, happy: 1 }], [0.75, { hyaw: 0.8, twist: 0.35, tCurl: -0.5, wag: 1, happy: 1 }], [1, {}]]),
    ],
  }),
  rig: quadRig({ center: [0, 0.4, 0], stride: 0.09, lift: 0.06, gait: 'bound', mane: ['crest'], maneAmp: 0.5, wagRate: 3, wagAmp: 0.1, idleWag: 0.04,
    tails: TAILS.map((T, i) => ({ names: [`tl${i}_0`, `tl${i}_1`], tip: T.K.C, phase: T.i * 1.2 + (T.s > 0 ? 0 : 2), sway: 0.05, spread: -T.s * 0.15, flare: 0.08, fold: -0.6, rest: [0.7 + T.i * 0.2, 0.1 * (2 - T.i), -1 + T.i * 0.3] })) }),
});
