import { fighter, fighterAnim, skeleton, torso, armSpec, armBones, muscleArm, muscleLeg, gripBones, gripFingers, crest, belt, redEye, muscleGLSL, briefsGLSL, field, f, v2, add, sub, norm, cross, lerp, smooth, clamp, spline, PART } from '../families/machamp.js';

// Machamp: four arms, a crest of three blades and a champion's grin.

const LEG = [[0.09, 0.4, 0], [0.19, 0.25, 0.07], [0.21, 0.07, 0.0]];
const UPPER = armSpec('arm', [[0.2, 0.74, -0.03], [0.36, 0.76, -0.03], [0.4, 0.9, 0.02]], [0.6, -1, 0], [0, 0.2, -1], {
  walk: 0.5, swing: 0.4,
  poses: {
    rest: { t: [0.52, 0.55, 0.02], p: [1, -0.6, -0.1], back: [0, 0.2, -1] },
    guard: { t: [-0.12, 0.22, 0.68], p: [0.8, -0.6, 0.1], back: [0.5, 0.2, 1] },
    flex: { t: [0.45, 0.58, 0.08], p: [1, -0.55, 0], back: [0, 0.3, -1] },
    over: { t: [0.4, 0.9, 0.05], p: [1, -0.3, -0.2], back: [0.2, 0, -1] },
    wide: { t: [0.8, 0.4, 0.1], p: [0.3, -1, -0.5], back: [0, 1, -0.3] },
    low: { t: [0.5, 0.35, 0.35], p: [1, -0.7, -0.2], back: [0.3, 0.3, -1] },
    cock: { t: [0.45, 0.3, -0.35], p: [0.6, -0.6, -1], back: [0.5, 0.8, 0] },
    punch: { t: [-0.3, -0.05, 0.95], p: [0.8, -0.6, 0], back: [0, 1, 0], aim: 0.8, reach: 0.15 },
    push: { t: [-0.2, 0.05, 0.95], p: [0.9, -0.4, 0], back: [0.6, 0.8, 0], aim: 0.8, reach: 0.12 },
    ko: { t: [0.7, 0.6, -0.15], p: [0.6, -1, 0], back: [0, 0, -1] },
    walk: { t: [0.5, 0.5, 0.15], p: [1, -0.6, 0], back: [0, 0.2, -1] },
  },
});
const LOWER = armSpec('arm2', [[0.2, 0.625, 0.0], [0.34, 0.55, 0.0], [0.4, 0.47, 0.12]], [0.5, -0.2, -1], [0.6, 0.8, 0], {
  poses: {
    rest: { t: [0.5, -0.38, 0.6], p: [1, 0, -0.6], back: [0.3, 1, -0.2], bend: 0.25, open: 1 },
    guard: { t: [-0.3, 0.1, 0.65], p: [0.4, -1, 0], back: [0.4, 0, 1] },
    flex: { t: [0.2, -0.5, 0.5], p: [1, 0.2, -0.5], back: [0.7, 0.3, 0.6] },
    over: { t: [0.85, 0.25, 0.25], p: [0.5, -1, -0.2], back: [0, 0.3, -1], open: 1 },
    wide: { t: [0.85, -0.2, 0.3], p: [0.3, -1, -0.5], back: [0, 1, -0.3], open: 1 },
    low: { t: [0.1, -0.5, 0.5], p: [1, 0, -0.6], back: [0.6, 0.3, 0.8] },
    cock: { t: [0.35, -0.3, -0.2], p: [0.6, -0.4, -1], back: [0.6, -0.6, 0.2] },
    punch: { t: [-0.3, 0.15, 0.95], p: [0.8, -0.6, 0], back: [0, 1, 0], aim: 0.8, reach: 0.15 },
    push: { t: [-0.3, 0.0, 0.92], p: [0.8, -0.6, 0], back: [0.8, 0.4, 0], aim: 0.8, reach: 0.1 },
    ko: { t: [0.85, -0.3, -0.15], p: [0.3, -1, 0], back: [0, 0, -1], open: 1 },
    walk: { t: [0.4, -0.6, 0.35], p: [0.6, -0.3, -1], back: [1, 0.2, 0.2] },
  },
});
const BODY = { y0: 0.48, y1: 0.65, W: 0.185, D: 0.13, hipW: 0.115, hipY: 0.415, sh: UPPER.sh, mass: 1.12, trap: 0.9 };
const HC = [0, 0.835, 0.06];

// Lip outline on the right half, from the dip under the crest around to the chin.
const LIP = [[0, 0.808], [0.022, 0.82], [0.052, 0.836], [0.076, 0.846], [0.088, 0.836], [0.085, 0.812], [0.07, 0.786], [0.04, 0.764], [0, 0.756]];
const MID = 0.792;
// How much of the lower face follows the jaw.
const jawW = (x, y, z) => (1 - smooth(MID - 0.012, MID + 0.012, y)) * smooth(0.715, 0.75, y) * smooth(0.06, 0.11, z);
// Project the outline onto the face, fanning outward so it wraps the cheeks.
const onFace = (F, [x, y]) => F.out([x * 0.55, lerp(0.8, y, 0.8), 0.075], [x * 0.45, (y - 0.8) * 0.2, 0.09], 0.0);

function build(S, def) {
  skeleton(S, { hips: [0, 0.42, 0], spine: [0, 0.49, 0], chest: [0, 0.6, 0], head: [0, 0.77, 0.035], leg: LEG });
  S.bone('maw', 'head', [0, 0.8, 0.045]);
  torso(S, BODY);
  S.with({ bone: 'chest', group: 'torso' }, () => S.both(() => {
    S.ball([0.155, 0.635, -0.01], [0.07, 0.075, 0.08], { k: 0.04 });
    S.ball([0.15, 0.74, -0.04], [0.08, 0.06, 0.07], { k: 0.04 });
  }));
  S.T = field(S);
  S.with({ group: 'torso' }, () => S.limb([0, 0.72, 0.0], [0, 0.82, 0.035], 0.088, 0.075, { bone: 'chest', bone2: 'head', k: 0.04 }));
  S.with({ bone: 'head' }, () => {
    S.ball(HC, [0.1, 0.098, 0.104], { k: 0.03 });
    S.ball([0, 0.795, 0.105], [0.09, 0.066, 0.08], { k: 0.03 });
    S.both(() => S.limb([0.022, 0.876, 0.15], [0.07, 0.902, 0.108], 0.013, 0.018, { k: 0.02 }));
  });
  const F = (S.F = field(S));

  S.both(() => {
    armBones(S, UPPER); armBones(S, LOWER); gripBones(S, LOWER, 0.06);
    S.with({ group: 'leg', color: 'leg' }, () => muscleLeg(S, LEG, 0.09, { toes: 2, len: 0.155, wide: 0.062, yaw: 0.3 }));
  });
  S.shell({ res: 0.005, tris: 3000, group: 'arm', color: 'arm' }, () => S.both(() => muscleArm(S, UPPER, 0.062, { hand: 0.068, mass: 1.1 })));
  S.shell({ res: 0.005, tris: 2200, group: 'arm2', color: 'arm2' }, () => S.both(() => muscleArm(S, LOWER, 0.06, { mass: 1.05 })));

  const E = redEye(S, F, {
    from: [0, 0.864, 0.07], dir: [0.44, 0.08, 1], front: 0.3, w: 0.025, h: 0.019, tilt: -0.42, line: 0.0032, closedW: 0.02, closedT: 0.0036, blushAt: false,
    ir: [0.62, 1.1], look: [-0.3, -0.1], pup: [0.38, 0.7],
    shape: `float tri = cTri(e, vec2(-er.x, -er.y * .5), vec2(er.x, -er.y * .6), vec2(er.x * .85, er.y)) - er.y * .25;
      shape = fSmax(tri, cEll(e, er * vec2(1.15, 1.3)), er.y * .3);`,
  });
  S.mouth({ at: F.out([0, MID, 0.06], [0, 0, 1]), n: [0, 0, 1], none: true, inside: 0x8a3040, tongue: 0xf09aa4 });
  const L = (S.lip = LIP.map((p) => onFace(F, p)));
  let sd = '';
  for (let i = 0; i < L.length - 1; i++) sd += `mEdge(q.xy, ${v2(L[i][0], L[i][1])}, ${v2(L[i + 1][0], L[i + 1][1])}, dd, sg);\n`;
  const y0 = L[L.length - 1][1];
  def.glslFace = `{
    if (p.z > .09 && q.x < .11 && p.y > .73 && p.y < .87) {
      float dd = 1., sg = 1.;
      ${sd}
      float d = dd * sg;
      float yy = (p.y - ${f(y0)}) / .08;
      vec3 inner = mix(uMouth * 1.3, uMouth * .55, smoothstep(.1, .9, yy));
      inner = mix(inner, uTongue, cFill(cEll(q.xy - ${v2(0, y0 + 0.012)}, vec2(.05, .028))));
      float k = cFill(d - .004); col = mix(col, inner, k); gIn = k;
    }
  }` + E;
}

function lips(P, pts) {
  const loop = [...pts, ...pts.slice(1, -1).reverse().map((p) => [-p[0], p[1], p[2]]), pts[0]];
  const path = spline(loop), N = 52, nu = 8, half = LIP.length - 1;
  const at = (t) => path(((t % 1) + 1) % 1);
  P.grid(nu, N, (u, t) => {
    const c = at(t), T = norm(sub(at(t + 0.006), at(t - 0.006)));
    const n = norm([c[0] * 7, (c[1] - 0.8) * 4, 1]);
    const X = norm(cross(n, T)), Y = cross(T, X);
    const s = (t < 0.5 ? t : 1 - t) * 2 * half; // index along the half outline
    const r = 0.0125 + 0.004 * smooth(3, 7, s) + 0.004 * (1 - smooth(0.5, 1.8, Math.abs(s - 3.4)));
    const jw = smooth(3.5, 5.5, s);
    const a = u * Math.PI * 2;
    return { p: add(add(c, X, Math.cos(a) * r), Y, Math.sin(a) * r * 0.7), w: [['head', 1 - jw], ['maw', jw]], ext: [u, t, Math.sin(a) * 0.6 + 0.4, PART.lips] };
  }, { wrap: true });
}

function parts(P, S) {
  lips(P, S.lip);
  const blade = (pk) => (t) => Math.max(0, t < pk ? Math.pow(Math.sin((t / pk) * 1.5708), 0.6) : Math.pow(Math.max(0, Math.cos(((t - pk) / (1 - pk)) * 1.5708)), 0.9));
  const rake = [0, 0.1, -0.55];
  crest(P, S.F, { c: HC, a0: -0.18, a1: 2.5, h: 0.09, w: 0.022, square: 0.6, prof: (t) => Math.max(0.22 * smooth(0, 0.12, t) * (1 - smooth(0.6, 1, t)), t < 0.25 ? 0 : blade(0.42)((t - 0.25) / 0.75)), nv: 24, rake, rakeAt: (t) => smooth(0.25, 0.5, t), wprof: (t) => 0.5 + 0.5 * Math.sin(Math.PI * t) });
  P.both(() => {
    crest(P, S.F, { c: HC, x: (t) => 0.036 + 0.01 * Math.sin(Math.PI * t), a0: 0.62, a1: 2.5, h: 0.068, w: 0.02, square: 0.6, splay: 0.08, radial: 0.8, prof: blade(0.35), nv: 18, rake });
    gripFingers(P, LOWER);
  });
  belt(P, S.T, { y: 0.478, h: 0.042, r: 0.044, thick: 0.011 });
}

const body = muscleGLSL({ ...BODY, leg: LEG }) + briefsGLSL(0.48, 0.35, 0.7);

export default fighter({
  id: 'machamp', size: 2.2, height: 1.05, radius: 0.42, center: 0.5, tris: 6600,
  base: { c: 0x90a2bc, c2: 0x7888a6 },
  skin: { crest: { c: 0xc8b49c, c2: 0x9a846e }, lips: { c: 0xf4dc8c, c2: 0xd8b060 }, dark: { c: 0x34323c, c2: 0x222028 } },
  shiny: { base: { c: 0x9cc47c, c2: 0x7ca862 } },
  lineCol: [0x2e3a52, 0x30482a],
  glslHead: `void mEdge(vec2 p, vec2 a, vec2 b, inout float d, inout float s){
    vec2 e = b - a, w = p - a; vec2 bb = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.); d = min(d, length(bb));
    bvec3 c = bvec3(p.y >= a.y, p.y < b.y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s = -s;
  }`,
  body, build, parts,
  skinFix(w, x, y, z, bi) {
    const h = w.get(bi.head); if (!h) return;
    const k = jawW(x, y, z); if (k > 0) { w.set(bi.head, h * (1 - k)); w.set(bi.maw, h * k); }
  },
  belt: {
    band: `col = uPal[6];
      float side = 1. - smoothstep(.62, .66, ang);
      col = mix(col, mix(uPal2[4], uPal[4], vv + .5), side * step(abs(vv), .36));
      float stud = length(vec2((fract(ang * 5.) - .5) * .2 * vExt.z, vv * .04)) - .008;
      col = mix(col, uPal[4], cFill(stud) * (1. - side)); gSpec = .2;`,
  },
  anim: fighterAnim({
    travel: 0.85, jump: 0.6, anim: { cadence: 8, stride: 0.1 },
    battle: { guard: 0, angry: 0.6, mouth: 0.2 },
    clips: (K) => ({
      intro: [1.6, [[0, { ...K.crouch, sq: 0.16, blink: 1 }], [0.12, K.crouch], [0.26, { ...K.crouch, hy: -0.09, shake: 0.6, angry: 1 }],
        [0.4, { ...K.flex, up: 0, h: 0, over: 1, lean: -0.2, hp: -0.2, shake: 0.8, glow: 0.5 }, 'back'], [0.58, { ...K.flex, up: 0, h: 0, over: 1, lean: -0.18, hp: -0.18, shake: 0.5, glow: 0.3 }],
        [0.7, { ...K.flex, twist: 0.25, hyaw: -0.2 }, 'back'], [0.86, { ...K.flex, twist: 0.2, hyaw: -0.15, mouth: 0.6 }], [1, {}]]],
      // a four-fist combination finished with every arm at once
      attack: [1.05, [[0, {}], [0.18, K.wind, 'out'], [0.3, K.jab, 'snap'], [0.4, { ...K.jab, gR: 0.8 }],
        [0.5, { ...K.jab2, gL: 0.8, gR: -0.6 }, 'snap'], [0.58, { ...K.jab2, gL: 0.8, gR: -0.6 }],
        [0.66, { ...K.gather, hz: 0.06, glow: 0, shake: 0, twist: 0, hyaw: 0 }], [0.75, { ...K.blast, hz: 0.12, shake: 0, glow: 0 }, 'snap'], [0.86, { ...K.blast, hz: 0.11, shake: 0, glow: 0, mouth: 0.6 }], [1, {}]]],
    }),
  }),
  rig: {
    arms: [UPPER, LOWER], fallY: 0.13, toe: 0.14, energy: 0.8, knee: [0.55, 0, 1], stoop: 0.08, chin: -0.08,
    pose: (c) => { c.B.maw.rotation.x = 0.02 + clamp(c.o.mouth, 0, 1.2) * 0.28 - clamp(c.o.down, 0, 1) * 0.1; },
  },
});
