// Victreebel: a spotted pitcher plant with a fanged, gaping mouth under a lobed leaf lid,
// two great side leaves and a long vine ending in a bud.
import * as THREE from 'three';
import { mon, K, V, A, add, mix3, path, on, chain, skin, toward, tube, taper, bell, leafDef, leafMesh, fanMesh, plantColors, plantCode, spots, eyeCode, HEAD, LeafRig, Sway, body, gape, rot, turn, AX, AY, AZ, ground, plantAnim, strikeClips, clip, clamp, lerp, smooth, curve, f, v3 } from '../families/victreebel.js';

const BELL = bell({
  spine: [[0, 0.0, -0.01], [0, 0.15, -0.015], [0, 0.32, -0.03], [0, 0.48, -0.04], [0, 0.6, -0.02], [0, 0.7, 0.04]],
  prof: [[0, 0], [0.015, 0.075], [0.05, 0.145], [0.11, 0.2], [0.2, 0.236], [0.3, 0.248], [0.42, 0.234], [0.55, 0.2], [0.68, 0.168], [0.8, 0.152], [0.9, 0.15], [1, 0.162]],
  sx: 1.02, sy: 0.98,
  mouth: (a) => [Math.sin(a) * 1.06, Math.cos(a) * 1.04], reach: 0.25,
  // The back of the rim rises so the mouth faces forward while the front wall stays upright.
  slant: (a) => 0.07 * (Math.cos(a) * 0.5 + 0.5) - 0.01, slantReach: 0.45,
  lip: { tube: 0.032, out: 0.006, fwd: 0.012, flat: 0.95 },
  depth: 0.28, wall: 0.8,
});
const TILT = Math.atan2(0.035, BELL.R1 * 1.04), MDIR = V(BELL.dir).applyAxisAngle(AX, TILT), MUP = V(BELL.up).applyAxisAngle(AX, TILT);
const MOUTH = add(BELL.mouth, BELL.dir, 0.025);
const inMouth = (x, y, z) => A(V(MOUTH).addScaledVector(AX, x).addScaledVector(MUP, y).addScaledVector(MDIR, z));

// ---------- lid ----------
// Local lid frame: x across, y forward over the mouth, z away from the mouth.
const HINGE = inMouth(0, 0.17, 0.06);
const LID_OPEN = 0.42;
const LF = MUP.clone().negate().applyAxisAngle(AX, -LID_OPEN), LN = MDIR.clone().applyAxisAngle(AX, -LID_OPEN);
const lidPt = (x, y, z) => A(V(HINGE).addScaledVector(AX, x).addScaledVector(LF, y).addScaledVector(LN, z));
// Half outline from the hinge around the right side to the front tip: [x, y].
const OUT = [[0.0, -0.04], [0.06, -0.07], [0.14, -0.075], [0.23, -0.05], [0.31, 0.0], [0.37, 0.08], [0.31, 0.065], [0.25, 0.075], [0.2, 0.11], [0.195, 0.15], [0.19, 0.2], [0.165, 0.25], [0.115, 0.285], [0.055, 0.32], [0.0, 0.385]];
const lidC = [0, 0.09];
const RIM = new THREE.CatmullRomCurve3(OUT.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'catmullrom', 0.3).getSpacedPoints(240);
function rimAt(u) {
  const s = u < 0.5 ? -1 : 1, k = u < 0.5 ? u * 2 : (1 - u) * 2, p = RIM[Math.round(k * 240)];
  return [p.x * s, p.y];
}
const lidH = (x, y) => {
  const ax = Math.abs(x);
  // Two plump lobes either side of a central crease, with drooping tips.
  const lobe = Math.exp(-(((ax - 0.095) / 0.11) ** 2) - (((y - 0.13) / 0.16) ** 2));
  return 0.08 * lobe + 0.02 * Math.exp(-((x / 0.25) ** 2) - (((y - 0.1) / 0.2) ** 2)) - 0.015 * Math.exp(-((x / 0.022) ** 2))
    - 1.1 * Math.max(0, y - 0.2) ** 2 - 1.3 * Math.max(0, ax - 0.16) ** 2;
};
const lidW = (x, y) => {
  const w = toward([['lid', 1]], 'lidF', smooth(0.12, 0.32, y));
  return w;
};

// ---------- vine ----------
const V0 = lidPt(0, 0.02, 0.03);
const VINE = path([V0, lidPt(0.0, -0.02, 0.11), [0.05, 0.96, -0.18], [0.13, 0.9, -0.29], [0.2, 0.72, -0.35], [0.21, 0.5, -0.37], [0.15, 0.28, -0.38], [0.0, 0.12, -0.38], [-0.2, 0.06, -0.33], [-0.38, 0.05, -0.2], [-0.5, 0.07, -0.02], [-0.56, 0.12, 0.12]]);
const VJ = [0, 0.1, 0.22, 0.36, 0.5, 0.64, 0.78, 0.9];
const vine = chain('vn', VINE, VJ, 0.06);
const TIP = on(VINE, 1), TDIR = VINE.getTangentAt(0.999);
const BDIR = TDIR.clone().add(new THREE.Vector3(0, 0.5, 0)).normalize();
const budAt = (s, lift = 0) => A(V(TIP).addScaledVector(BDIR, s).add(new THREE.Vector3(-lift * 0.5, lift, 0)));
const BUD = path([budAt(-0.02), budAt(0.04), budAt(0.1, 0.005), budAt(0.16, 0.02), budAt(0.21, 0.05)]);

// ---------- side leaves ----------
const ROOT = BELL.at(0.3, 1.5, -0.05);
const LEAF = leafDef({
  name: 'lfL', mirror: true, w: 0.205, thick: 0.022, fold: 0.2, curl: 0.12, seg: 28, nu: 8,
  pts: [ROOT, add(ROOT, [0.1, -0.01, 0.01]), add(ROOT, [0.22, 0.05, 0.01]), add(ROOT, [0.3, 0.16, -0.01]), add(ROOT, [0.36, 0.27, -0.03]), add(ROOT, [0.44, 0.35, -0.05]), add(ROOT, [0.53, 0.38, -0.07])],
  up: [-0.35, 0.45, 1], twist: 0.3,
  prof: (t) => Math.max(0.15 * (1 - t), 0.9 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.58)), 0.8) * (1 - 0.35 * smooth(0.45, 1, t))),
  prof2: (t) => Math.max(0.15 * (1 - t), 1.05 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.52)), 0.72) * (1 - 0.5 * smooth(0.4, 1, t))),
});

const EYE_T = 0.915, EYE_A = Math.PI - 0.5;
const EYE = BELL.at(EYE_T, EYE_A), EYE_N = A(V(BELL.normal(EYE_T, EYE_A)).lerp(new THREE.Vector3(0.45, 0, 0.9).normalize(), 0.5).normalize());
const SPINE = ['hips', 'mid', 'head'], SJ = [0, 0.42, 0.68];

function build(S) {
  S.bone('hips', 'root', BELL.axis(0.2));
  S.bone('mid', 'hips', BELL.axis(SJ[1]));
  S.bone('head', 'mid', BELL.axis(SJ[2]));
  S.bone('lip', 'head', BELL.axis(0.9));
  S.bone('gape', 'lip', BELL.axis(0.85));
  S.bone('lid', 'head', HINGE);
  S.bone('lidF', 'lid', lidPt(0, 0.2, 0.03));
  vine.bones(S, 'lid');
  S.both(() => LEAF.ch.bones(S, 'hips'));
}

function mesh(G) {
  BELL.mesh(G, (t, a, rim, d) => {
    const base = rim ? [['head', 1]] : skin(SPINE, SJ, t, 0.12);
    const k = rim ? 1 - smooth(0.3, 1, d) : smooth(0.9, 1, t);
    const g = clamp(0.4 - Math.cos(a) * -0.8, 0, 1) * k;
    return toward(toward(base, 'lip', k), 'gape', g);
  }, { nu: 48, seg: 36, lipSeg: 12, inSeg: 10, tuck: 0.85, bias: 1.1, ao: (t, a) => (0.75 + 0.25 * smooth(0, 0.15, t)) * (1 - 0.3 * Math.exp(-(((t - 0.32) / 0.1) ** 2)) * Math.exp(-(((Math.abs(Math.sin(a)) - 1) / 0.12) ** 2))) });

  // fangs on the front inner lip
  for (const s of [1, -1]) {
    const a = Math.PI - 0.7 * s, b0 = BELL.lipAt(a, Math.PI + 0.4, 0.5);
    const inward = V(MOUTH).sub(V(b0)); inward.addScaledVector(MDIR, -inward.dot(MDIR)).normalize();
    const p1 = A(V(b0).addScaledVector(inward, 0.03).addScaledVector(MDIR, 0.035)), p2 = A(V(b0).addScaledVector(inward, 0.055).addScaledVector(MDIR, 0.07));
    tube(G, path([b0, p1, p2]), (t) => 0.025 * (1 - t) ** 0.8 + 0.001, [['gape', 0.8], ['lip', 0.2]], { seg: 6, nu: 10, kind: K.TOOTH });
  }

  // lid
  fanMesh(G, {
    nu: 72, seg: 10, flip: true,
    at: (u, v, sd) => {
      const [rx, ry] = rimAt(u), x = lerp(lidC[0], rx, v), y = lerp(lidC[1], ry, v);
      const th = 0.016 * Math.sqrt(Math.max(0, 1 - v ** 4));
      return lidPt(x, y, lidH(x, y) + sd * th * (sd > 0 ? 1 : 0.6));
    },
    attr: (u, v, sd) => { const [rx, ry] = rimAt(u), x = lerp(lidC[0], rx, v), y = lerp(lidC[1], ry, v); return { w: lidW(x, y), uv: [x, y, sd, K.LID] }; },
  });
  // knob where the vine meets the lid
  G.ball(lidPt(0, 0.0, 0.05), [0.05, 0.04, 0.05], () => ({ w: 'lid', uv: [0.1, 0.5, 0, K.STEM] }), { nu: 14, seg: 10 });

  tube(G, VINE, taper([[0, 0.03], [0.1, 0.024], [0.5, 0.018], [1, 0.015]], 0, 0), (t) => toward(vine.w(t), 'lid', 1 - smooth(0, 0.04, t)), { seg: 72, nu: 8, up: [0, 0, 1] });
  tube(G, BUD, taper([[0, 0.015], [0.15, 0.045], [0.35, 0.062], [0.55, 0.055], [0.8, 0.028], [1, 0.004]], 0.08, 0.05), vine.names[VJ.length - 1], { seg: 16, nu: 14, kind: K.BUD });
  leafMesh(G, LEAF);
}

function rig(ctx) {
  const { B } = ctx;
  const leaves = [1, -1].map((s) => new LeafRig(B, LEAF, s, { raise: 0.45, max: 0.6, min: -0.5, swing: 0.7, fold: s > 0 ? 1.25 : 1.1, foldUp: 0.0, foldCurl: 0.35, reach: 0.08, idle: 0.05, down: -0.4, droop: -0.2 }));
  const sway = new Sway(B, vine.names.slice(1), { amp: 0.5, k: 60 });
  const q = new THREE.Quaternion(), I = new THREE.Quaternion();
  return (c) => {
    const { o, t, mv, gait } = c, dn = clamp(o.down, 0, 1), live = 1 - dn;
    const s = Math.sin(gait), hop = Math.abs(s);
    body(c, [0, 0.3, 0], { y: hop * 0.08 * mv, rx: -dn * 1.15, rz: dn * 0.35, ry: dn * 0.3, sq: (0.1 - hop * 0.18) * mv, k: 0.7 });
    const h = B.hips;
    h.position.x += o.hx; h.position.z += o.hz; h.position.y += Math.max(0, o.hy);
    const yaw = clamp(o.hyaw, -0.8, 0.8);
    rot(h, o.lean * 0.25, o.twist * 0.3, o.side * 0.3);
    rot(B.mid, o.lean * 0.45 + mv * 0.1, o.twist * 0.35 + yaw * 0.2, o.side * 0.4 + Math.sin(t * 1.5) * 0.02 * live);
    rot(B.head, o.lean * 0.3 + clamp(o.hp, -0.5, 0.5) * 0.6, o.twist * 0.3 + yaw * 0.5, o.hr * 0.7);
    const pf = 1 + o.puff * 0.05; h.scale.setScalar(pf);
    const g = Math.max(-0.7, gape(o));
    B.lip.scale.setScalar(1 + g * 0.08);
    B.gape.position.addScaledVector(MUP, -g * 0.035);
    // lid: opens with the mouth, shuts to guard
    const open = clamp(g * 0.4 + o.aux2 * 0.5 + Math.sin(t * 2.2) * 0.04 * live - dn * 0.4 - Math.sin(gait * 2 - 1) * 0.08 * mv, -0.4, 0.6);
    rot(B.lid, -open, 0, 0);
    rot(B.lidF, -open * 0.2 - o.ear * Math.sin(t * 30) * 0.06, 0, 0);
    for (const L of leaves) L.pose(c, { up: hop * 0.3 * mv });
    // The vine hangs from the lid but keeps its bearing as the lid moves.
    sway.pose(c, o.tLift * 0.15, o.tCurl * 0.2, 0);
    turn(B.vn2, AX, -dn * 0.35); turn(B.vn3, AX, -dn * 0.3);
    q.copy(B.mid.quaternion).multiply(B.head.quaternion).slerp(I, 0.5).multiply(B.lid.quaternion);
    B.vn0.quaternion.copy(q.invert());
    ground(c, smooth(0.4, 1, dn), 0.006);
  };
}

const SPOTS = [[0.66, 2.75, 0.02, 0.028, 0.2], [0.52, 2.35, 0.028, 0.038, -0.4], [0.47, 3.45, 0.026, 0.036, 0.5], [0.34, 2.85, 0.032, 0.03, 1], [0.3, 3.85, 0.024, 0.03, 0.3], [0.2, 3.3, 0.02, 0.024, 2], [0.62, 4.0, 0.02, 0.026, 0.8],
  [0.22, 2.3, 0.02, 0.024, 0.6], [0.5, 0.4, 0.028, 0.036, 0.4], [0.35, -0.5, 0.03, 0.034, 1.2], [0.62, -0.6, 0.022, 0.028, 2.2], [0.25, 0.6, 0.024, 0.028, 0.1], [0.7, 0.9, 0.018, 0.022, 0.9]];

const lidCode = /* glsl */`else if (kind > 10.5) {
    vec2 l = vK.xy; float top = smoothstep(-.3,.3,vK.z), ax = abs(l.x);
    vec3 lc = pal(1, smoothstep(-.05, .4, length(l-vec2(0.,.02))));
    lc *= mix(.92, 1.05, smoothstep(-.02,.02,l.x));
    float rib = cSeg(l, vec2(0.,.02), vec2(0.,.34)) - mix(.009,.002,smoothstep(0.,.34,l.y));
    vec2 m = vec2(ax, l.y);
    float rib2 = min(cSeg(m, vec2(.04,.02), vec2(.18,.0)), cSeg(m, vec2(.18,.0), vec2(.31,.04))) - .004;
    lc = mix(lc, mix(uPal[2], uPal[3], top), cFill(rib)*.7);
    lc = mix(lc, uPal[3], cFill(rib2)*.3*top);
    lc = mix(lc, uPal[2], (1.-smoothstep(.03,.09,length(l-vec2(.1,.2))))*.3*top);
    lc = mix(mix(lc, uPal2[2], .5)*.85, lc, top);
    col = lc; gSpec = .04*top; gSoft = .25;
    gGlow = uFace.z*.25;
  }`;

export default mon({
  id: 'victreebel', size: 2.0, height: 1.02, radius: 0.5, center: 0.5, core: [0, 0.3, 0],
  base: { c: 0xf2e04a, c2: 0xd8c83a },
  colors: plantColors({
    leaf: { c: 0x7cc868, c2: 0x3e9a54 }, sheen: { c: 0xc4ec98, c2: 0xa4d8a0 }, rib: 0x2c7a44,
    lip: { c: 0xf49aac, c2: 0xdc7890 }, stem: { c: 0x9a7454, c2: 0x8a6448 }, spot: 0x8aa03a,
    inner: 0x5a4a50, deep: 0x18141a,
  }),
  shiny: {
    base: { c: 0xb8e070, c2: 0x98c858 },
    leaf: { c: 0xd8b888, c2: 0xa88458 }, sheen: { c: 0xf0dcb8, c2: 0xd8c0a0 }, rib: 0x7a5a38,
    lip: { c: 0x9cb0f8, c2: 0x7488e0 }, stem: { c: 0xa89880, c2: 0x908068 }, spot: 0xa08040, inner: 0x4a4c60,
  },
  line: 0x2e2614, outline: 0x34301a, ao: 0xc4b4a0, glow: 0xd8ff80,
  shade: { trans: 0.25, spec: 0.02 },
  mouthAt: inMouth(0, -0.05, 0.1), mouthBone: 'head',
  build, mesh, rig,
  glslHead: HEAD,
  glsl: plantCode(`{ float sd = 1.; ${spots(BELL, SPOTS)} col = mix(col, uPal[6], cFill(sd)); }`, { grad: 'smoothstep(.0, .6, t)', dark: 0.35, extra: lidCode }),
  glslFace: eyeCode({ at: EYE, n: EYE_N, w: 0.048, h: 0.05, pupil: 0.16, pupilY: 2.8, look: [-0.15, -0.2], lid: 0.25, slant: 0.15, anger: 0.5, glint: 0, line: 0.11, depth: 0.1, blush: false, mark: 0.8 }),
  anim: plantAnim({
    wind: { z: -0.04, twist: -0.3 },
    strike: { z: 0.12, y: 0.05, lean: 0.4, hp: 0.0, twist: 0.3, mouth: 1.3 },
    hold: { z: 0.1, y: 0, mouth: 0, jaw: -0.7 },
    inhale: { lean: -0.3 },
    exhale: { lean: 0.35, hp: 0.15 },
    guard: { jaw: -1, aux2: -0.3 },
    roar: { lean: -0.15 },
  }, {
    k: 0.8, hop: 0.7,
    fidgets: [clip(1.8, [[0, {}], [0.25, { mouth: 1.2, lean: -0.15, wide: 1 }], [0.4, { jaw: -1, lean: 0.25, sq: 0.1 }, 'snap'], [0.6, { jaw: -0.6, side: 0.1 }], [0.75, { jaw: -0.6, side: -0.1 }], [1, {}]])],
  }),
});
