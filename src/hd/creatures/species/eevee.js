import { add, norm, field, clip, smooth, prof, track, chainW, body, earFrame, earBones, earMesh, earGLSL, tuft, ring, seams, solid, eye, muzzle, skin, anims, rig, evo, PART } from '../families/eevee.js';

// Eevee: a small brown fox-like creature with long ears, a cream ruff and a bushy cream-tipped tail.

const HC = [0, 0.55, 0.14];
const B = {
  hip: { c: [0, 0.255, -0.13], r: [0.125, 0.12, 0.135] },
  chest: { c: [0, 0.27, 0.07], r: [0.12, 0.125, 0.125] },
  waist: [0.11, 0.105, 0.12, 0.005],
  neck: [[0, 0.33, 0.09], [0, 0.46, 0.13], 0.09, 0.085],
  head: {
    c: HC, r: [0.178, 0.145, 0.15], pivot: [0, 0.45, 0.13],
    cheek: [[0.085, -0.05, 0.02], [0.112, 0.092, 0.118], 0.06],
    snout: [[0, -0.05, 0.07], [0, -0.052, 0.165], 0.075, 0.033, 0.05],
    chin: [[0, -0.092, 0.07], [0.1, 0.05, 0.09]],
  },
  fore: { j: [[0.066, 0.24, 0.09], [0.068, 0.14, 0.075], [0.068, 0.05, 0.1]], r: [0.056, 0.045, 0.041], paw: [0.047, 0.036, 0.055] },
  hind: { j: [[0.08, 0.25, -0.14], [0.09, 0.15, -0.09], [0.09, 0.05, -0.15]], r: [0.065, 0.046, 0.04], paw: [0.046, 0.035, 0.06], haunch: [[0.075, 0.225, -0.14], [0.07, 0.1, 0.105]] },
};

const EAR = earFrame({
  a: [0.09, 0.62, 0.11], b: [0.39, 0.95, 0.04], face: [0.4, 0.1, 1], bend: [-0.01, 0.015, -0.01],
  up: prof([[0, 0.035], [0.15, 0.058], [0.4, 0.08], [0.65, 0.068], [0.85, 0.036], [1, 0]]),
  lo: prof([[0, 0.035], [0.15, 0.062], [0.42, 0.085], [0.65, 0.068], [0.85, 0.034], [1, 0]]),
  thick: 0.032, cup: 0.03,
});

const TAIL = [[0, 0.27, -0.2], [0, 0.28, -0.3], [0, 0.33, -0.41], [0, 0.43, -0.49], [0, 0.55, -0.52], [0, 0.65, -0.5]];
const TT = track(TAIL);
const TR = prof([[0, 0.045], [0.15, 0.095], [0.35, 0.152], [0.52, 0.158], [0.7, 0.122], [0.86, 0.065], [1, 0]]);
const TB = ['tail0', 'tail1', 'tail2', 'tail3'];
const TJ = [0, 0.2, 0.42, 0.66];

const RC = [0, 0.365, 0.12];
const R = ring([0, 1, 0.25]);
const LOBES = [
  [0, 0.12, -0.055, [0.115, 0.1, 0.088], 0.12],
  [0.95, 0.145, -0.032, [0.092, 0.088, 0.082], 0.1],
  [1.8, 0.155, -0.01, [0.086, 0.08, 0.078], 0.09],
  [2.5, 0.14, 0.0, [0.08, 0.072, 0.072], 0.078],
  [Math.PI, 0.13, 0.005, [0.082, 0.068, 0.068], 0.072],
];

function build(S, def) {
  body(S, B);
  earBones(S, EAR);
  TB.forEach((n, i) => S.bone(n, i ? TB[i - 1] : 'hips', TT.p(TJ[i])));
  S.bone('ruff', 'chest', RC);
  S.shell({ tris: 2800, res: 0.0055, color: 'fluff', group: 'fluff' }, () => {
    S.on('ruff');
    S.ball(add(RC, [0, -0.005, -0.015]), [0.155, 0.075, 0.135]);
    // [angle, out, drop, radii, tip drop]
    for (const [a, out, y, r, tip] of LOBES) for (const sg of a === 0 || a > 3 ? [1] : [1, -1]) {
      const d = R(a * sg), c = add(add(RC, d, out), [0, y, 0]);
      S.ball(c, r, { k: 0.006, dir: d });
      S.limb(add(c, [0, -r[1] * 0.35, 0]), add(add(c, d, r[2] * 0.7), [0, -tip, 0]), r[2] * 0.95, 0.016, { k: 0.035 });
    }
    S.R = field(S);
  });

  const E = eye(S, { from: add(HC, [0, -0.012, 0]), dir: [0.6, 0.0, 1], w: 0.04, h: 0.057, tilt: -0.08, egg: 0.1, color: 0x5a3020, color2: 0xb87a48, color3: 0x1c0e0a, glint: 0.38, glintAt: [0.25, 0.45] });
  const M = muzzle(S, { from: add(HC, [0, -0.055, 0.04]), nose: [0, 0.14, 1], mouth: [0, -0.3, 1], w: 0.055, open: 0.036, cat: 0.009, smile: 0.014, nw: 0.012, nh: 0.009 });
  def.glslFace = M + E;
}

function parts(P, S) {
  earMesh(P, EAR);
  // crown tufts
  for (const [x, z, L, dx, dz, r] of [[0, 0.3, 0.045, 0, 0.1, 0.05], [0.3, 0.12, 0.04, 0.5, -0.15, 0.045], [-0.3, 0.12, 0.04, -0.5, -0.15, 0.045], [0.12, -0.2, 0.048, 0.2, -0.55, 0.05], [-0.15, -0.22, 0.044, -0.25, -0.6, 0.048]]) {
    const s = S.F.out(HC, [x, 1, z]), n = S.F.n(s);
    tuft(P, add(s, n, -0.035), add(s, norm([dx, 1, dz]), L), { r, flat: 0.65, sharp: 0.45, w: 'head', n, nb: 0.65, up: [0, 0, 1], ao: 1 });
  }
  // small flicks on the ruff
  for (const s of [1, -1]) for (const [a, y, L] of [[1.4, 0.1, 0.05], [2.15, 0.05, 0.045]]) {
    const d = R(s * a), q = S.R.out(RC, add(d, [0, y, 0])), n = S.R.n(q);
    tuft(P, add(q, n, -0.05), add(add(q, d, L), [0, -0.05, 0]), { r: 0.042, flat: 0.6, sharp: 0.4, w: 'ruff', part: PART.fluff, up: [0, 1, 0], bend: [0, 0.012, 0], n, nb: 0.6, ao: 0.9 });
  }

  // tail
  const w = (t) => chainW(TB, TJ, t);
  solid(P, TT, (t, a) => { const r = TR(t) * (1 + 0.025 * Math.sin(a * 8) * smooth(0.3, 0.6, t)); return [r * 0.95, r * 1.05]; }, { nu: 24, nv: 24, w, part: PART.extra, ao: (t) => 0.7 + 0.3 * smooth(0, 0.25, t) });
}

export default evo({
  id: 'eevee', tris: 7500, size: 1.05, height: 0.95, radius: 0.4, center: 0.46,
  base: { c: 0xc48a56, c2: 0xae7446, lo: 0.0, hi: 0.7 },
  colors: { fluff: { c: 0xf8ecd0, c2: 0xe4cca4, lo: 0.2, hi: 0.45 }, ear: { c: 0x7c4c2c, c2: 0x3c2216 } },
  shiny: { base: { c: 0xc4c2c4, c2: 0xa4a2aa }, fluff: { c: 0xffffff, c2: 0xdce4f2 }, ear: { c: 0x6e6864, c2: 0x3a3634 } },
  line: 0x3a2014, lineCol: [0x5a3420, 0x5a5860], ao: 0xd0a8a0, glow: 0xfff0c8,
  glsl: skin({
    b: B,
    body: seams(RC, [0.52, 1.38, 2.15, 2.82], -0.14, 0.03, 0.6),
    ear: earGLSL('max((abs(x) - .74) * .07, max((t - .88) * .4, (.06 - t) * .4))', 'ic = mix(uPal2[2], uPal[2], cFill((.3 + eFur(x * .5 + .5, 5.) * .12 - t) * .4));'),
    fluff: 'col = fluff;',
    extra: `{ float ang = atan(vExt.x, vExt.z + 1e-5) / 6.2832 + .5; float z = eTri(ang * 8. + .5); float k = fFill((.73 + (z * z - .35) * .1 - vExt.y) * .5); col = mix(base, fluff, k); }`,
  }),
  build, parts,
  anim: anims({
    cute: 1, k: 0.8, cadence: 13, idle: { wag: 0.3 },
    poses: { taunt: { angry: 0, happy: 0.0, mouth: 0.6, ear: 0.6, hr: 0.2, blush: 0.6 } },
    fidgets: [
      // beg on the hind legs
      clip(2.4, [[0, {}], [0.2, { aux: 1, hp: -0.1, ear: 0.6, wag: 1.5, mouth: 0.5, wide: 1 }, 'back'], [0.4, { aux: 1, fyL: 0.06, hr: 0.2, ear: 0.6, wag: 1.5, mouth: 0.6, happy: 1 }], [0.6, { aux: 1, fyR: 0.06, hr: -0.2, ear: 0.6, wag: 1.5, mouth: 0.6, happy: 1 }], [0.8, { aux: 0.9, ear: 0.4, wag: 1, happy: 1 }], [1, {}]]),
    ],
  }),
  rig: rig({ b: B, tail: TB, tailTip: TAIL[4], tailRest: [0.5, 0.05, -1], tailYaw: 0.12 }),
});
