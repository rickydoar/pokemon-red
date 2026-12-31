import { add, norm, rng, linear, clip, body, earFrame, earBones, earMesh, earGLSL, tuft, ring, eye, muzzle, skin, anims, rig, evo, withMotes, PART } from '../families/eevee.js';

// Jolteon: a lean, long-legged yellow creature bristling with spikes and a jagged white ruff.

const HC = [0, 0.67, 0.2];
const B = {
  hip: { c: [0, 0.39, -0.17], r: [0.112, 0.115, 0.145] },
  chest: { c: [0, 0.41, 0.09], r: [0.112, 0.13, 0.14] },
  waist: [0.092, 0.096, 0.14, 0.015],
  neck: [[0, 0.47, 0.13], [0, 0.6, 0.18], 0.085, 0.075],
  head: {
    c: HC, r: [0.13, 0.118, 0.13], pivot: [0, 0.59, 0.18],
    cheek: [[0.06, -0.04, 0.01], [0.088, 0.078, 0.1], 0.05],
    snout: [[0, -0.035, 0.05], [0, -0.04, 0.165], 0.068, 0.028, 0.05],
    chin: [[0, -0.075, 0.075], [0.07, 0.042, 0.085]],
  },
  fore: { j: [[0.072, 0.38, 0.11], [0.074, 0.215, 0.092], [0.074, 0.052, 0.125]], r: [0.056, 0.041, 0.036], paw: [0.044, 0.035, 0.058] },
  hind: { j: [[0.082, 0.39, -0.18], [0.092, 0.235, -0.115], [0.092, 0.052, -0.205]], r: [0.07, 0.046, 0.035], paw: [0.043, 0.034, 0.06], haunch: [[0.074, 0.35, -0.175], [0.07, 0.115, 0.115], [0.35, 0, 0]] },
};

const UP = linear([[0, 0.03], [0.2, 0.058], [0.45, 0.072], [1, 0]]), LO = linear([[0, 0.03], [0.2, 0.062], [0.45, 0.078], [1, 0]]);
const EAR = earFrame({
  a: [0.065, 0.73, 0.16], b: [0.32, 0.99, -0.1], face: [0.7, 0.25, 1],
  up: UP,
  lo: linear([[0, 0.03], [0.2, 0.062], [0.45, 0.078], [0.66, 0.075], [0.68, 0.042], [1, 0]]),
  ref: (t, c) => (c > 0 ? UP : LO)(t),
  thick: 0.028, cup: 0.022, nu: 16, nv: 34,
});

const RC = [0, 0.52, 0.16];
const R = ring([0, 1, 0.45]);
const QC = [0, 0.41, -0.22];

function build(S, def) {
  body(S, B);
  earBones(S, EAR);
  S.bone('ruff', 'chest', RC);
  S.bone('quills', 'hips', QC);
  S.shell({ tris: 700, res: 0.008, color: 'fluff', group: 'fluff' }, () => {
    S.on('ruff');
    S.ball(RC, [0.13, 0.08, 0.12], { rot: [0.4, 0, 0] });
  });
  const E = eye(S, { from: add(HC, [0, -0.005, 0.01]), dir: [0.66, 0.02, 1], front: 0.2, w: 0.045, h: 0.031, tilt: -0.38, almond: 1.0, cut: 0.25, cutAt: 0.72, color: 0x3a1c58, color2: 0x8048b8, color3: 0x140c20, glint: 0.4, glintAt: [0.3, 0.22], glint2: false, anger: 0.5 });
  const M = muzzle(S, { from: add(HC, [0, -0.042, 0.06]), nose: [0, 0.14, 1], mouth: [0, -0.32, 1], w: 0.055, open: 0.035, cat: 0.003, smile: 0.012, nw: 0.011, nh: 0.008, fangs: 0.55 });
  def.glslFace = M + E;
}

function parts(P, S) {
  earMesh(P, EAR);
  const rnd = rng(135);
  const spike = (a, b, r, o) => tuft(P, a, b, { r, flat: 0.55, sharp: 1, nu: 6, nv: 3, ao: 0.85, ...o });
  // brow spikes
  for (const [x, z, L, dx, r] of [[0, 0.45, 0.1, 0, 0.045], [0.32, 0.3, 0.085, 0.4, 0.04], [-0.32, 0.3, 0.085, -0.4, 0.04], [0, -0.1, 0.1, 0, 0.045]]) {
    const s = S.F.out(HC, [x, 1, z]), n = S.F.n(s);
    spike(add(s, n, -0.035), add(s, norm([dx, 0.7, -1]), L), r, { w: 'head', up: [0, 0.5, 1], n, nb: 0.55, ao: 1 });
  }
  // cheek spikes
  P.both(() => {
    for (const [y, z, L, dy] of [[-0.05, -0.25, 0.085, 0.05], [-0.4, -0.15, 0.095, -0.35], [-0.75, -0.05, 0.08, -0.75], [-0.3, -0.65, 0.085, -0.2]]) {
      const s = S.F.out(HC, [1, y, z]), n = S.F.n(s);
      spike(add(s, n, -0.04), add(s, norm([1, dy, -0.8]), L), 0.045, { w: 'head', up: [0.3, 0, 1], n, nb: 0.55, ao: 1 });
    }
  });
  // white ruff
  for (const [cnt, off, L0, drop, r] of [[12, 0, 0.15, -0.45, 0.07], [11, 0.5, 0.13, -1.2, 0.07], [9, 0.5, 0.1, 0.05, 0.055]]) {
    for (let i = 0; i < cnt; i++) {
      const a = ((i + off) / cnt) * Math.PI * 2, d = R(a), front = Math.cos(a);
      if (drop > 0 && front > 0.3) continue;
      const L = L0 * (0.85 + rnd() * 0.3) * (1 + 0.1 * Math.max(front, 0));
      const dir = norm(add(d, [0, drop - 0.35 * Math.max(front, 0), -0.2]));
      const s = add(add(RC, d, 0.07), [0, drop * 0.04, 0]);
      spike(s, add(s, dir, L + 0.06), r, { w: 'ruff', part: PART.fluff, up: [0, 1, 0.3], n: norm(add(d, [0, 0.5, 0])), nb: 0.45, ao: 0.75, flat: 0.5 });
    }
  }
  // hind quills
  const quill = (from, d, dir, L, r, w = 'quills') => {
    const s = S.B.out(from, d), n = S.B.n(s);
    spike(add(add(s, n, -0.05), norm(dir), -0.03), add(s, norm(dir), L), r, { w, up: n, n, nb: 0.6, ao: 0.97, flat: 0.6, nu: 8 });
  };
  for (const [d, dir, L] of [[[0, 1, 0.2], [0, 0.8, -1], 0.14], [[0, 0.8, -0.6], [0, 0.6, -1], 0.2], [[0, 0.2, -1], [0, 0.15, -1], 0.23], [[0, -0.4, -1], [0, -0.3, -1], 0.16]]) quill(B.hip.c, d, dir, L, 0.075);
  P.both(() => {
    for (const [d, dir, L] of [[[0.55, 1, -0.1], [0.35, 0.7, -1], 0.16], [[0.6, 0.45, -1], [0.4, 0.35, -1], 0.2], [[0.6, -0.15, -1], [0.4, -0.15, -1], 0.17], [[1, 0.5, 0.1], [0.5, 0.35, -1], 0.13]]) quill(B.hip.c, d, dir, L, 0.07);
    // haunch spikes ride on the leg
    for (const [d, dir, L] of [[[1, 0.1, -0.3], [0.45, 0.05, -1], 0.13], [[0.7, -0.4, -0.7], [0.35, -0.35, -1], 0.12], [[0.3, -0.1, -1], [0.2, -0.1, -1], 0.14]]) quill(B.hind.haunch[0], d, dir, L, 0.06, 'hUpL');
  });
}

export default evo({
  id: 'jolteon', size: 1.42, height: 0.98, radius: 0.42, center: 0.5, tris: 7000,
  base: { c: 0xffd83a, c2: 0xf4bc2a, lo: 0.0, hi: 0.7 },
  colors: { fluff: { c: 0xffffff, c2: 0xdcdcec, lo: 0.3, hi: 0.6 }, ear: { c: 0x4a2a6a, c2: 0x1c1030 } },
  shiny: { base: { c: 0xa0e05c, c2: 0x7cc444 }, ear: { c: 0x5a2a80, c2: 0x24103a } },
  line: 0x4a3410, lineCol: [0x7a5a18, 0x3e5a18], ao: 0xe0b8a0, glow: 0xfff060,
  glsl: skin({
    b: B,
    ear: earGLSL('max((abs(x) - (x < 0. ? .62 : .74)) * .08, max((t - .84) * .4, (.14 + eFur(x * .5 + .5, 4.) * .12 - t) * .4))'),
    tuft: 'col = base;',
    fluff: 'col = mix(uPal2[1] * .92, uPal[1], smoothstep(.1, .7, vExt.y));',
  }),
  build, parts,
  anim: anims({
    cute: 0, k: 1.15, cadence: 14, fx: true, energy: 1.3, breath: 4,
    battle: { angry: 0.6, flap: 0.5 },
    poses: { strike: { hz: 0.13, y: 0.1, aux2: 1 }, exhale: { flap: 1.5, shake: 0.8 }, cry: { aux: 0.15, flap: 1.5 } },
    fidgets: [
      // crackle
      clip(1.6, [[0, {}], [0.2, { flap: 1.5, aux2: 1, shake: 0.6, ear: 0.6, wide: 1 }, 'snap'], [0.55, { flap: 1.3, aux2: 0.8, shake: 0.4, ear: 0.5 }], [1, {}]]),
    ],
  }),
  rig: rig({
    b: B, flare: 0.12, lieSquash: 0.5,
    extra: (ctx) => {
      const fx = withMotes('spark', 'chest', [[0.22, 0.55, 0.15], [-0.22, 0.55, 0.15], [0.15, 0.5, -0.3], [-0.15, 0.5, -0.3], [0.14, 0.4, -0.05], [-0.14, 0.4, -0.05]], { n: 14, size: 0.08, c0: [1.5, 0.7, 0.0], c1: [2.8, 2.6, 1.2], shiny: { c0: [0.8, 1.3, 0.1], c1: [2.2, 2.8, 1.4] } })(ctx);
      return (c, st) => {
        fx(c, st);
        const q = ctx.B.quills, z = c.o.aux2;
        q.scale.setScalar(1 + c.o.flap * 0.08 + z * 0.06); q.scale.x *= 1 - 0.3 * st.dn;
        q.rotation.x = st.sy * 0.3 + Math.sin(c.t * 60) * 0.02 * z;
        q.rotation.y = Math.sin(st.wag) * 0.04 * st.live;
      };
    },
  }),
});
