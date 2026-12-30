import { add, mul, norm, smooth, rng, field, clip, prof, track, chainW, solid, body, earFrame, earBones, earMesh, earGLSL, tuft, lock, ring, seams, eye, muzzle, skin, anims, rig, evo, withMotes, PART } from '../families/eevee.js';

// Flareon: a sturdy orange fox wrapped in a huge cream mane, with a curled forelock and a flame-shaped tail.

const HC = [0, 0.63, 0.21];
const B = {
  hip: { c: [0, 0.33, -0.17], r: [0.14, 0.14, 0.165] },
  chest: { c: [0, 0.35, 0.09], r: [0.14, 0.15, 0.15] },
  waist: [0.125, 0.122, 0.15, 0.01],
  neck: [[0, 0.41, 0.13], [0, 0.55, 0.19], 0.1, 0.09],
  head: {
    c: HC, r: [0.155, 0.135, 0.145], pivot: [0, 0.54, 0.19],
    cheek: [[0.075, -0.045, 0.02], [0.1, 0.088, 0.112], 0.05],
    snout: [[0, -0.045, 0.06], [0, -0.05, 0.175], 0.072, 0.032, 0.05],
    chin: [[0, -0.088, 0.08], [0.085, 0.045, 0.09]],
  },
  fore: { j: [[0.088, 0.31, 0.11], [0.09, 0.185, 0.095], [0.09, 0.058, 0.125]], r: [0.066, 0.055, 0.05], paw: [0.056, 0.042, 0.064] },
  hind: { j: [[0.098, 0.32, -0.18], [0.11, 0.19, -0.125], [0.11, 0.058, -0.195]], r: [0.085, 0.062, 0.05], paw: [0.055, 0.04, 0.068], haunch: [[0.092, 0.285, -0.175], [0.085, 0.13, 0.13], [0.3, 0, 0]] },
};

const notch = (g, at, d) => (t) => g(t) * (t > at && t < at + 0.12 ? 1 - d * (1 - (t - at) / 0.12) : 1);
const EAR = earFrame({
  a: [0.085, 0.69, 0.17], b: [0.37, 0.93, -0.02], face: [0.6, 0.2, 1], bend: [0, 0.012, 0],
  up: notch(prof([[0, 0.035], [0.15, 0.062], [0.42, 0.088], [0.7, 0.062], [1, 0]]), 0.6, 0.22),
  lo: prof([[0, 0.035], [0.15, 0.068], [0.4, 0.092], [0.7, 0.058], [1, 0]]),
  thick: 0.032, cup: 0.03, nu: 20, nv: 26,
});

const TAIL = [[0, 0.35, -0.27], [0, 0.37, -0.38], [0, 0.44, -0.5], [0, 0.56, -0.58], [0, 0.7, -0.6], [0, 0.82, -0.57], [0, 0.9, -0.51]];
const TT = track(TAIL);
const TR = prof([[0, 0.05], [0.12, 0.12], [0.3, 0.2], [0.45, 0.205], [0.62, 0.16], [0.8, 0.085], [1, 0]]);
const TB = ['tail0', 'tail1', 'tail2', 'tail3'];
const TJ = [0, 0.2, 0.42, 0.66];

const RC = [0, 0.455, 0.16];
const R = ring([0, 1, 0.4]);
const LOBES = [
  [0, 0.12, -0.07, [0.13, 0.12, 0.105], 0.15],
  [0.85, 0.15, -0.045, [0.115, 0.11, 0.1], 0.13],
  [1.6, 0.17, -0.01, [0.11, 0.105, 0.095], 0.115],
  [2.35, 0.16, 0.015, [0.105, 0.095, 0.09], 0.1],
  [Math.PI, 0.15, 0.025, [0.105, 0.09, 0.085], 0.095],
];

function build(S, def) {
  body(S, B);
  earBones(S, EAR);
  TB.forEach((n, i) => S.bone(n, i ? TB[i - 1] : 'hips', TT.p(TJ[i])));
  S.bone('ruff', 'chest', RC);
  S.bone('crest', 'head', add(HC, [0, 0.08, 0.12]));
  S.shell({ tris: 2600, res: 0.006, color: 'fluff', group: 'fluff' }, () => {
    S.on('ruff');
    S.ball(add(RC, [0, -0.01, -0.02]), [0.175, 0.1, 0.155]);
    for (const [a, out, y, r, tip] of LOBES) for (const sg of a === 0 || a > 3 ? [1] : [1, -1]) {
      const d = R(a * sg), c = add(add(RC, d, out), [0, y, 0]);
      S.ball(c, r, { k: 0.012, dir: d });
      S.limb(add(c, [0, -r[1] * 0.35, 0]), add(add(c, d, r[2] * 0.75), [0, -tip, 0]), r[2] * 0.95, 0.02, { k: 0.04 });
    }
    S.R = field(S);
  });
  S.shell({ tris: 1400, res: 0.005, color: 'fluff', group: 'fluff' }, () => {
    S.on('crest');
    const h = (x, y, z) => add(HC, [x, y, z]);
    S.ball(h(-0.015, 0.095, 0.11), [0.09, 0.068, 0.068], { rot: [0, 0, 0.35] });
    S.tube([h(-0.03, 0.085, 0.12), h(0.025, 0.14, 0.125), h(0.065, 0.19, 0.105), h(0.08, 0.235, 0.07), h(0.075, 0.265, 0.04)], [0.066, 0.056, 0.036, 0.018, 0.007], { k: 0.03, sub: 4 });
    S.tube([h(-0.045, 0.1, 0.1), h(-0.04, 0.155, 0.1), h(-0.015, 0.2, 0.075)], [0.048, 0.032, 0.008], { k: 0.025, sub: 4 });
    S.ball(h(-0.02, 0.1, 0.06), [0.08, 0.05, 0.07], { k: 0.03 });
  });
  const E = eye(S, { from: add(HC, [0, -0.018, 0]), dir: [0.62, 0.0, 1], w: 0.043, h: 0.034, tilt: -0.32, almond: 0.7, cut: 0.2, cutAt: 0.78, color: 0x1c2440, color2: 0x3a5080, color3: 0x0e1018, glint: 0.42, glintAt: [0.3, 0.28], glint2: false });
  const M = muzzle(S, { from: add(HC, [0, -0.05, 0.06]), nose: [0, 0.16, 1], mouth: [0, -0.26, 1], w: 0.05, open: 0.034, cat: 0.007, smile: 0.01, nw: 0.012, nh: 0.009 });
  def.glslFace = M + E;
}

function parts(P, S) {
  earMesh(P, EAR);
  const rnd = rng(136);
  // mane flicks
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10) * Math.PI * 2, d = R(a), front = Math.cos(a);
    const q = S.R.out(RC, add(d, [0, (i % 2 ? 0.15 : -0.25) - 0.3 * Math.max(front, 0), 0])), n = S.R.n(q);
    const L = 0.045 + rnd() * 0.02;
    const dir = norm(add(d, [0, front > 0.5 ? -1.4 : -0.7, -0.3]));
    tuft(P, add(q, n, -0.08), add(q, dir, L), { r: 0.07, flat: 0.65, sharp: 0.25, w: 'ruff', part: PART.fluff, up: n, bend: mul(n, 0.025), n, nb: 0.65, ao: 0.92 });
  }
  // tail: a plump plume with a few licks along its outer edge
  const w = (t) => chainW(TB, TJ, t);
  solid(P, TT, (t, a) => { const r = TR(t) * (1 + 0.03 * Math.sin(a * 6 + t * 4) * smooth(0.15, 0.5, t)); return [r * 0.9, r * 1.05]; }, { nu: 24, nv: 26, w, part: PART.extra, ao: (t) => 0.7 + 0.3 * smooth(0, 0.2, t) });
  for (const [t, a, L] of [[0.3, 0, 0.07], [0.46, 0.25, 0.08], [0.6, -0.25, 0.07], [0.4, 1.0, 0.06], [0.4, -1.0, 0.06], [0.56, 1.4, 0.055], [0.56, -1.4, 0.055]]) {
    const ang = -Math.PI / 2 + a;
    const dir = (u) => add(mul(TT.x(u), Math.cos(ang)), TT.y(u), Math.sin(ang));
    const at = (u, k, o = 0) => add(TT.p(u), dir(u), TR(u) * k + o);
    lock(P, [at(t - 0.12, 0.5), at(t + 0.02, 0.78), at(t + 0.12, 0.95, L * 0.35), add(at(t + 0.2, 1.0, L), TT.t(t + 0.2), 0.05)], TR(t) * 0.5, { up: dir(t), n: dir(t + 0.05), nb: 0.6, w: (u) => w(t + u * 0.15), part: PART.extra, flat: 0.6, peak: 0.3, tip: 1.3, nu: 10, nv: 8, ao: () => 1 });
  }
}

export default evo({
  id: 'flareon', size: 1.5, height: 0.95, radius: 0.45, center: 0.47, tris: 6000,
  base: { c: 0xf07a3a, c2: 0xdc5e2c, lo: 0.0, hi: 0.7 },
  colors: { fluff: { c: 0xfbeaa8, c2: 0xf0d088, lo: 0.2, hi: 0.7 }, ear: { c: 0x2a3a52, c2: 0x141824 } },
  shiny: { base: { c: 0xc8403c, c2: 0xa02c34 }, fluff: { c: 0xfff4dc, c2: 0xf2d8bc }, ear: { c: 0x4a2a40, c2: 0x241424 } },
  shinyEyes: { color: 0x5a2440, color2: 0xc06080, color3: 0x1c0c18 },
  line: 0x4a1c10, lineCol: [0x7a3018, 0x5a1424], ao: 0xe0a898, glow: 0xffa040,
  glsl: skin({
    b: B,
    body: `if (p.y < .58) { ${seams(RC, [0.45, 1.22, 1.98, 2.75], -0.18, 0.05, 0.55)} }`,
    ear: earGLSL('max((abs(x) - .76) * .08, max((t - .86) * .4, (.14 + eFur(x * .5 + .5, 4.) * .1 - t) * .4))'),
    fluff: 'col = fluff;',
    extra: 'col = fluff;',
    post: 'gGlow += uFace.z * .12 * (part > 1.5 && part != 3. ? 1. : (part < .5 ? cLayer(vP0.x) : 0.));',
  }),
  build, parts,
  anim: anims({
    cute: 0.3, k: 1.1, cadence: 11, fx: true,
    poses: { inhale: { aux: 0.35, flap: 1.3 }, exhale: { flap: 0.8, glow: 0.8, hp: -0.3, lean: 0.05, bend: 0.6 }, strike: { flap: 0.5, hp: -0.3 }, cry: { aux: 0.6 } },
    fidgets: [
      // puff up the mane and let off a few embers
      clip(2.2, [[0, {}], [0.25, { flap: 1.4, aux2: 0.8, glow: 0.3, hp: -0.2, tLift: 0.5, blink: 1 }, 'back'], [0.6, { flap: 1.2, aux2: 0.6, hp: -0.2, tLift: 0.5, happy: 1, mouth: 0.4 }], [1, {}]]),
    ],
  }),
  rig: rig({
    b: B, tail: TB, tailTip: TAIL[4], tailRest: [0.5, 0.1, -1], tailYaw: 0.1, chinUp: 0.02, flare: 0.06,
    extra: (ctx) => {
      const fx = withMotes('ember', 'chest', [[0.36, 0.4, 0.25], [-0.36, 0.4, 0.25], [0.3, 0.55, -0.5], [-0.3, 0.55, -0.5], [0.3, 0.4, -0.15], [-0.3, 0.4, -0.15]], { n: 20, size: 0.05, spread: 0.2, c0: [1.6, 0.3, 0.04], c1: [2.4, 1.5, 0.3] })(ctx);
      return (c, st) => { fx(c, st); ctx.B.crest.rotation.x = st.sy * 0.3 - st.sz * 0.2 + Math.sin(c.t * 2) * 0.02; };
    },
  }),
});
