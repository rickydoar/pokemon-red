// Bellsprout: a yellow bell head on a whippy stem, with two broad leaves and splayed root feet.
import * as THREE from 'three';
import { mon, V, A, add, path, on, chain, skin, toward, tube, taper, bell, leafDef, leafMesh, plantColors, plantCode, eyeCode, HEAD, LeafRig, Sway, Limb, body, gape, rot, AX, ground, plantAnim, clip, clamp, smooth } from '../families/victreebel.js';

const BACK = [0, 0.9, -0.25], DIR = V([0, -0.4, 0.916]).normalize(), LEN = 0.46;
const along = (s) => add(BACK, A(DIR), s);
const BELL = bell({
  spine: [along(0), along(LEN * 0.5), along(LEN)],
  prof: [[0, 0], [0.02, 0.052], [0.06, 0.098], [0.12, 0.138], [0.2, 0.168], [0.3, 0.186], [0.4, 0.188], [0.5, 0.178], [0.62, 0.156], [0.75, 0.13], [0.88, 0.11], [1, 0.1]],
  sx: 1.0, sy: 0.98,
  mouth: (a) => [Math.sin(a) * 1.08, Math.cos(a) * 0.96], reach: 0.3,
  lip: { tube: 0.026, out: 0.0, fwd: 0.012, flat: 0.9 }, depth: 0.16, wall: 0.7,
});
const NECK = BELL.at(0.3, Math.PI, -0.05), UNDER = BELL.at(0.3, Math.PI, 0.0);
const FORK = [0, 0.16, 0.0];
const STEM = path([FORK, [0.012, 0.25, 0.06], [0.01, 0.37, 0.07], [-0.004, 0.47, 0.02], [-0.006, 0.55, -0.07], add(UNDER, [0, -0.05, 0.03]), NECK]);
const stem = chain('st', STEM, [0.08, 0.3, 0.52, 0.74], 0.11);
const NODE = on(STEM, 0.4); NODE[0] = 0;

const LEAF = leafDef({
  name: 'lfL', mirror: true, w: 0.16, thick: 0.016, fold: 0.18, curl: 0.06, seg: 26, nu: 7,
  pts: [add(NODE, [-0.005, 0, 0]), add(NODE, [0.1, 0.05, 0.0]), add(NODE, [0.23, 0.08, 0.02]), add(NODE, [0.36, 0.065, 0.05]), add(NODE, [0.47, 0.0, 0.08])],
  up: [0, 0.85, 0.55], twist: 0.35,
  prof: (t) => Math.max(0.08 * (1 - t), Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.85)),
});

const HIP = [0.0, 0.16, 0.0], KNEE = [0.13, 0.17, 0.02], ANKLE = [0.24, 0.06, 0.05];
const LEG = path([[0, 0.19, 0.015], [0.015, 0.16, 0.0], [0.07, 0.168, 0.01], KNEE, [0.2, 0.125, 0.035], ANKLE, [0.265, 0.02, 0.06]]);
const TOES = [
  [[0.225, 0.085, 0.045], [0.29, 0.075, 0.06], [0.345, 0.04, 0.075], [0.375, 0.008, 0.085]],
  [[0.23, 0.075, 0.047], [0.265, 0.05, 0.11], [0.285, 0.022, 0.16], [0.29, 0.007, 0.19]],
  [[0.23, 0.075, 0.047], [0.27, 0.055, -0.01], [0.3, 0.022, -0.06], [0.315, 0.007, -0.09]],
  [[0.29, 0.075, 0.06], [0.325, 0.1, 0.05], [0.36, 0.115, 0.04]],
];

const EYE_T = 0.58, EYE_A = 0.9;
const EYE = BELL.at(EYE_T, EYE_A), EYE_N = BELL.normal(EYE_T, EYE_A);

function build(S) {
  S.bone('hips', 'root', FORK);
  stem.bones(S, 'hips');
  S.bone('head', stem.names[3], NECK);
  S.bone('lip', 'head', along(LEN * 0.9));
  S.bone('gape', 'lip', along(LEN * 0.9));
  S.both(() => {
    LEAF.ch.bones(S, stem.names[1]);
    S.bone('thL', 'hips', HIP); S.bone('shL', 'thL', KNEE); S.bone('ftL', 'shL', ANKLE);
  });
}

function mesh(G) {
  BELL.mesh(G, (t, a, rim, d) => {
    const k = rim ? 1 - smooth(0.2, 0.9, d) : smooth(0.75, 0.97, t);
    const g = clamp(0.5 - Math.cos(a) * 0.7, 0, 1) * k;
    return toward(toward([['head', 1]], 'lip', k), 'gape', g);
  }, { nu: 48, seg: 34, lipSeg: 12, ao: (t, a) => 1 - 0.3 * Math.exp(-(((t - 0.3) / 0.08) ** 2)) * smooth(0.6, 1, -Math.cos(a)) });
  tube(G, STEM, taper([[0, 0.03], [0.3, 0.03], [0.55, 0.024], [0.8, 0.016], [1, 0.014]], 0, 0), (t) => toward(toward(stem.w(t), 'hips', 1 - smooth(0.02, 0.14, t)), 'head', smooth(0.86, 1, t)), { seg: 28, nu: 10, ao: (t) => 1 - 0.4 * smooth(0.8, 1, t) });
  leafMesh(G, LEAF);
  const lw = (t) => toward(skin(['thL', 'shL', 'ftL'], [0, 0.47, 0.85], t, 0.12), 'hips', 1 - smooth(0.05, 0.3, t));
  tube(G, LEG, taper([[0, 0.028], [0.2, 0.024], [0.5, 0.017], [0.85, 0.014], [1, 0.01]], 0, 0.08), lw, { seg: 20, nu: 10, mirror: true, up: [0, 0, 1] });
  TOES.forEach((pts, i) => tube(G, path(pts), taper([[0, i < 3 ? 0.014 : 0.01], [1, 0.006]], 0, 0.15), 'ftL', { seg: 10, nu: 7, mirror: true }));
}

function rig(ctx) {
  const { B } = ctx;
  const leaves = [1, -1].map((s) => new LeafRig(B, LEAF, s, { raise: 0.45, max: 0.5, swing: 0.75, fold: 1.2, foldUp: 0.1, foldCurl: 0.35, down: 0.0, droop: -0.05 }));
  const sway = new Sway(B, stem.names, { amp: 0.7 });
  const legs = ['L', 'R'].map((s, i) => ({ s, sg: i ? -1 : 1, L: new Limb(B['th' + s], B['sh' + s], B['ft' + s], [0.3 * (i ? -1 : 1), 1, 0.2]) }));
  const tgt = new THREE.Vector3(), rest = new THREE.Vector3(), q = new THREE.Quaternion(), up = V(BELL.up);
  return (c) => {
    const { o, t, mv, gait, bat } = c, dn = clamp(o.down, 0, 1), live = 1 - dn;
    const s = Math.sin(gait), co = Math.cos(gait), hop = Math.abs(co);
    body(c, [0, 0.45, 0], { y: hop * 0.03 * mv, rx: -dn * 1.35, rz: dn * 0.3, ry: dn * 0.5, k: 0.6 });
    const h = B.hips;
    h.position.x += o.hx + s * 0.015 * mv; h.position.y += o.hy * 0.8 - 0.01 * mv; h.position.z += o.hz;
    rot(h, o.lean * 0.3, o.twist * 0.3, o.side * 0.3 + s * 0.08 * mv);
    const idle = Math.sin(t * 1.6) * 0.06 * live;
    sway.pose(c, o.lean * 0.9 + mv * 0.25 + Math.sin(t * 2.1) * 0.03 * live, o.twist * 0.7 + o.hyaw * 0.2, o.side * 0.8 + idle - s * 0.1 * mv);
    rot(B.head, clamp(o.hp, -0.6, 0.6) - o.lean * 0.35 - mv * 0.15 + Math.sin(gait * 2 - 1) * 0.06 * mv, clamp(o.hyaw, -0.9, 0.9) * 0.7, o.hr - idle);
    B.head.scale.setScalar(1 + o.puff * 0.06);
    const g = gape(o);
    B.lip.scale.setScalar(1 + g * 0.12);
    B.gape.position.addScaledVector(up, -g * 0.022);
    for (const L of leaves) L.pose(c);
    for (const { s: n, sg, L } of legs) {
      const ph = sg * s, lift = Math.max(0, sg * co);
      tgt.copy(L.rest);
      tgt.x += sg * (o.fx + 0.01 * bat); tgt.z += o['fz' + n] + o.hz * 0.5 + ph * 0.09 * mv; tgt.y += Math.max(0, o['fy' + n]) + lift * 0.07 * mv;
      if (dn > 0) tgt.lerp(rest.set(sg * 0.2, 0.06, 0.1), dn);
      q.setFromAxisAngle(AX, -lift * 0.3 * mv);
      L.solve(tgt, q);
    }
    ground(c, smooth(0.3, 1, dn), 0.004);
  };
}

export default mon({
  id: 'bellsprout', size: 1.1, height: 1.0, radius: 0.4, center: 0.5, core: [0, 0.8, 0],
  base: { c: 0xf6e04a, c2: 0xe8c83a },
  colors: plantColors({
    leaf: { c: 0x7cc860, c2: 0x3f9a4c }, sheen: { c: 0xc4ec8a, c2: 0xa8d890 }, rib: 0x2c7a40,
    lip: { c: 0xf6a0b0, c2: 0xe07c94 }, stem: { c: 0xa87a50, c2: 0x8a5e3c }, spot: 0x8a9a30,
    inner: 0x6a2a3a, deep: 0x1c1016,
  }),
  shiny: {
    base: { c: 0xf8ec78, c2: 0xecd060 },
    leaf: { c: 0xf0d83a, c2: 0xc8a020 }, sheen: { c: 0xfff4a0, c2: 0xf0dc90 }, rib: 0x9a7018,
    lip: { c: 0xd8a8f0, c2: 0xb080d8 }, stem: { c: 0xc0a888, c2: 0xa08868 }, inner: 0x4a2a5a,
  },
  line: 0x3a2a14, outline: 0x3a3018, ao: 0xc8b0a0, glow: 0xd8ff80,
  shade: { trans: 0.25, spec: 0.02 },
  mouthAt: add(BELL.mouth, BELL.dir, 0.04), mouthBone: 'head',
  build, mesh, rig,
  glslHead: HEAD,
  glsl: plantCode('', { grad: 'smoothstep(.9, .2, t)', dark: 0.3 }),
  glslFace: eyeCode({ at: EYE, n: EYE_N, w: 0.02, h: 0.024, bead: true, mark: 1.25, markW: 0.0055, depth: 0.05 }),
  anim: plantAnim({
    strike: { fzL: 0.08, fzR: -0.05 },
    exhale: { fx: 0.03 },
    cheer: { fy: 0.04, fw: -0.3 },
    hit: { fyL: 0.05, fzL: 0.05, up: 0.5, fw: 0.2 },
    charge: { up: 0.2, fw: -0.1 },
    pop: { fw: -0.4 },
    roar: { up: 0.6, fw: -0.5, bend: 0 },
  }, {
    fidgets: [clip(2.0, [[0, {}], [0.2, { side: 0.35, hr: 0.3, up: 0.4, happy: 1 }], [0.45, { side: -0.35, hr: -0.3, up: 0.4, happy: 1 }], [0.7, { side: 0.3, hr: 0.25, up: 0.3, happy: 1 }], [1, {}]])],
  }),
});
