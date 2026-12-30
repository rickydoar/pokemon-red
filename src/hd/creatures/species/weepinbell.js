// Weepinbell: a hovering bell with a gaping mouth, wide round eyes, leaf wings and a hooked stem.
import * as THREE from 'three';
import { mon, K, V, A, add, path, chain, toward, tube, taper, bell, leafDef, leafMesh, plantColors, plantCode, spots, eyeCode, HEAD, LeafRig, Sway, body, gape, rot, ground, plantAnim, clip, clamp, smooth } from '../families/victreebel.js';

const HOVER = 0.14;
const TOP = [0, 0.76, -0.27];
const BELL = bell({
  spine: [TOP, [0, 0.65, -0.15], [0, 0.52, -0.02], [0, 0.41, 0.12], [0, 0.35, 0.27]],
  prof: [[0, 0], [0.02, 0.055], [0.07, 0.12], [0.15, 0.18], [0.27, 0.225], [0.42, 0.248], [0.58, 0.245], [0.74, 0.225], [0.88, 0.2], [1, 0.185]],
  sx: 0.97, sy: 1.03,
  // Tall mouth, a little narrower at the chin and pinched at the cheeks.
  mouth: (a) => { const c = Math.cos(a), s = Math.sin(a); return [s * (0.92 + 0.08 * c - 0.1 * Math.exp(-(((c + 0.2) / 0.4) ** 2))), c * 1.15]; },
  reach: 0.4,
  slant: (a) => 0.02 * Math.cos(a) + 0.012 * Math.cos(2 * a),
  lip: { tube: 0.042, out: 0.004, fwd: 0.015, flat: 0.9 },
  lipSize: (a) => 1 + 0.18 * Math.cos(a),
  depth: 0.3, wall: 0.82,
});

const back = A(BELL.frame(0).T.clone().negate());
const topAt = (s) => add(TOP, back, s);
const COLLAR = path([topAt(-0.05), topAt(-0.02), topAt(0.005), topAt(0.025)]);
const H0 = topAt(0.02);
const HOOK = path([H0, add(H0, [0, 0.08, -0.06]), add(H0, [0, 0.13, -0.15]), add(H0, [0, 0.125, -0.25]), add(H0, [0, 0.07, -0.31]), add(H0, [0, 0.0, -0.315])]);
const hook = chain('hk', HOOK, [0.05, 0.4, 0.7], 0.15);

const ROOT = BELL.at(0.58, 1.7, -0.05);
const LEAF = leafDef({
  name: 'lfL', mirror: true, w: 0.21, thick: 0.022, fold: 0.16, curl: 0.12, seg: 28, nu: 8,
  pts: [ROOT, add(ROOT, [0.11, -0.02, 0.03]), add(ROOT, [0.25, 0.03, 0.0]), add(ROOT, [0.36, 0.12, -0.07]), add(ROOT, [0.45, 0.21, -0.14]), add(ROOT, [0.54, 0.25, -0.21])],
  up: [-0.45, 0.55, 1], twist: 0.5,
  prof: (t) => Math.max(0.15 * (1 - t), Math.pow(Math.sin(Math.PI * Math.pow(t, 0.55)), 0.8) * (1 - 0.35 * smooth(0.4, 1, t))),
  prof2: (t) => Math.max(0.15 * (1 - t), 1.05 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.52)), 0.75) * (1 - 0.45 * smooth(0.35, 1, t))),
});

const EYE_T = 0.68, EYE_A = 0.66;
const EYE = BELL.at(EYE_T, EYE_A), EYE_N = A(V(BELL.normal(EYE_T, EYE_A)).lerp(new THREE.Vector3(0.3, 0.2, 1).normalize(), 0.2).normalize());
const MID = BELL.axis(0.5);

function build(S) {
  S.bone('hips', 'root', MID);
  S.bone('head', 'hips', BELL.axis(0.55));
  S.bone('lip', 'head', BELL.axis(0.85));
  S.bone('gape', 'lip', BELL.axis(0.8));
  hook.bones(S, 'hips');
  S.both(() => LEAF.ch.bones(S, 'hips'));
}

function mesh(G) {
  BELL.mesh(G, (t, a, rim, d) => {
    const base = toward([['hips', 1]], 'head', smooth(0.45, 0.65, t));
    const k = rim ? 1 - smooth(0.3, 1, d) : smooth(0.78, 0.97, t);
    const g = clamp(0.45 - Math.cos(a) * 0.75, 0, 1) * k;
    return toward(toward(base, 'lip', k), 'gape', g);
  }, { nu: 48, seg: 34, lipSeg: 12, inSeg: 10, tuck: 0.8, ao: (t, a) => 1 - 0.3 * Math.exp(-(((t - 0.52) / 0.1) ** 2)) * Math.exp(-(((Math.abs(Math.sin(a)) - 1) / 0.15) ** 2)) });
  tube(G, COLLAR, taper([[0, 0.105], [0.45, 0.1], [0.75, 0.085], [1, 0.055]], 0, 0.2), 'hips', { seg: 12, nu: 28, kind: K.BUD, ao: (t) => 0.6 + 0.4 * smooth(0.2, 0.6, t) });
  tube(G, HOOK, taper([[0, 0.05], [0.3, 0.046], [0.6, 0.036], [0.85, 0.02], [1, 0.008]], 0, 0.05), (t) => toward(hook.w(t), 'hips', 1 - smooth(0, 0.15, t)), { seg: 24, nu: 12 });
  leafMesh(G, LEAF);
}

function rig(ctx) {
  const { B } = ctx;
  const leaves = [1, -1].map((s) => new LeafRig(B, LEAF, s, { raise: 0.45, max: 0.55, swing: 0.7, fold: s > 0 ? 1.2 : 1.1, foldUp: -0.15, foldCurl: 0.55, reach: s > 0 ? 0.16 : 0.12, out: 0.04, idle: 0.1, down: -0.35, droop: -0.2, ph: 0 }));
  leaves[1].ph = 0.3;
  const sway = new Sway(B, hook.names, { amp: 1.2 });
  const up = V(BELL.up);
  let fl = 0;
  return (c) => {
    const { o, t, dt, mv, bat } = c, dn = clamp(o.down, 0, 1), live = 1 - dn;
    fl += dt * (4 + mv * 4 + bat * 1.5 + o.wag * 4) * live;
    const beat = Math.sin(fl);
    body(c, MID, { x: o.hx, y: HOVER * live + o.hy + Math.sin(fl - 1) * 0.015 * live, z: o.hz, rx: o.lean * 0.8 + mv * 0.2 - dn * 0.55, ry: o.twist * 0.7 + clamp(o.hyaw, -0.8, 0.8) * 0.5, rz: o.side * 0.8 + o.hr * 0.5 + dn * 0.5, k: 0.7 });
    rot(B.head, clamp(o.hp, -0.5, 0.5) * 0.35, clamp(o.hyaw, -0.8, 0.8) * 0.15, o.hr * 0.2);
    B.hips.scale.setScalar(1 + o.puff * 0.05);
    const g = Math.max(-0.6, gape(o));
    B.lip.scale.setScalar(1 + g * 0.1);
    B.gape.position.addScaledVector(up, -g * (g > 0 ? 0.04 : 0.05));
    for (const L of leaves) L.pose(c, { up: beat * (0.3 + mv * 0.3) * live * (1 - clamp(o.fold, 0, 1)) });
    sway.pose(c, -o.tLift * 0.5 + dn * 0.3, 0, o.tCurl * 0.6);
    ground(c, smooth(0.5, 1, dn), 0.004);
  };
}

export default mon({
  id: 'weepinbell', size: 1.25, height: 0.95, hover: HOVER, radius: 0.5, center: 0.5, core: MID,
  base: { c: 0xe8e85a, c2: 0xc8d040 },
  colors: plantColors({
    leaf: { c: 0x78c868, c2: 0x3c9a58 }, sheen: { c: 0xc0ec98, c2: 0xa0d8a0 }, rib: 0x2a7a48,
    lip: { c: 0xf4a0b0, c2: 0xdc7a94 }, stem: { c: 0x9a7a60, c2: 0x7a5c48 }, spot: 0x8c9a34,
    inner: 0xa85a7c, deep: 0x1e1018,
  }),
  shiny: {
    base: { c: 0xa8e06a, c2: 0x80c454 },
    leaf: { c: 0xf4d440, c2: 0xcca424 }, sheen: { c: 0xfafaa0, c2: 0xe0e090 }, rib: 0x86901c,
    lip: { c: 0xe8b0f0, c2: 0xc088d8 }, stem: { c: 0xb0a090, c2: 0x908070 }, spot: 0x5a9a30, inner: 0x7a5090,
  },
  line: 0x2e2a14, outline: 0x34321a, ao: 0xc0b8a0, glow: 0xd8ff80,
  shade: { trans: 0.25, spec: 0.02 },
  mouthAt: add(BELL.mouth, BELL.dir, 0.05), mouthBone: 'head',
  build, mesh, rig,
  glslHead: HEAD,
  glsl: plantCode(`{ float sd = 1.; ${spots(BELL, [[0.45, 0.45, 0.034, 0.03, 0.3], [0.48, -0.42, 0.032, 0.03, 1.2], [0.31, 0.02, 0.026, 0.023, 2], [0.3, 2.5, 0.03, 0.026, 0.5], [0.42, -2.4, 0.024, 0.022, 1], [0.55, 2.9, 0.022, 0.02, 2.5]])} col = mix(col, uPal[6], cFill(sd)); }`, {
    grad: 'smoothstep(1., .3, t)', dark: 0.42,
  }),
  glslFace: eyeCode({ at: EYE, n: EYE_N, w: 0.076, h: 0.078, pupil: 0.52, look: [-0.2, -0.08], line: 0.08, depth: 0.09, blush: false }),
  anim: plantAnim({
    wind: { z: -0.1, y: 0.06, fwL: 0.2 },
    strike: { z: 0.16, y: -0.04, lean: 0.3, fwR: 0.75, upR: 0.6, bend: 0.1 },
    hold: { z: 0.1 },
    inhale: { y: 0.06 },
    exhale: { lean: 0.1, hp: -0.3 },
    roar: { lean: -0.15, hp: -0.1 },
    pop: { lean: -0.05 },
    hit: { lean: -0.25 },
    cheer: { y: 0.12, lean: -0.05 },
    guard: { lean: 0.0, hp: 0 },
  }, {
    k: 1.2,
    fidgets: [clip(1.6, [[0, {}], [0.2, { mouth: 1.1, lean: -0.2, wide: 0.6 }], [0.35, { jaw: -1, lean: 0.2, sq: 0.08 }, 'snap'], [0.5, { mouth: 1.1, lean: -0.15 }], [0.65, { jaw: -1, lean: 0.2, sq: 0.08 }, 'snap'], [1, {}]])],
  }),
});
