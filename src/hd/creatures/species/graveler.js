import { clamp } from '../../../core.js';
import { V, A3, f, rockTone, rockEyes, frame } from '../families/onix.js';
import { rockWalker, rockClips, handFrame } from '../families/golem.js';

// Graveler: a craggy boulder on stubby legs, with two long grasping arms and a second pair
// folded over its belly. Geometry is sculpted offline by tools/bake/golem.mjs.

const C = [0, 0.46, 0], R = [0.42, 0.39, 0.37];
const SH = [0.32, 0.62, -0.02], EL = [0.58, 0.6, 0.03], WR = [0.68, 0.43, 0.2];
const SH2 = [0.3, 0.36, 0.1], EL2 = [0.37, 0.27, 0.25], WR2 = [0.21, 0.27, 0.385];
const HIP = [0.21, 0.24, 0.0], KNEE = [0.24, 0.15, 0.06], ANK = [0.24, 0.065, 0.03];

const EYE_N = [0.36, 0.08, 1], EYE_S = 0.078;
const EYE_Q = [[-0.95, -0.05], [1.0, 0.85], [0.85, -0.42], [-0.75, -0.42]];
const EYE = [0.125, 0.56, 0.345];
const MY = 0.435, MW = 0.15, MR = 0.37, LIFT = 0.028;
const mouthY = (t) => MY + LIFT * t * t;

const HAND = handFrame(EL, WR, [-0.25, -0.35, 1], 1.25, [0.4, -0.75, 0.5]);
const HAND2 = handFrame(EL2, WR2, [0.3, 0, -1], 1.0, [-1, 0.05, 0.3]);

function build(S) {
  S.bone('hips', 'root', C);
  S.bone('chin', 'hips', [0, 0.42, 0.08]);
  const F = frame(EYE_N);
  const E = (x, y, z = 0) => A3(V(EYE).addScaledVector(F.R, x * EYE_S).addScaledVector(F.U, y * EYE_S).addScaledVector(F.N, z));
  S.both(() => {
    S.bone('browL', 'hips', E(0.1, 1.1, -0.05));
    S.bone('upperL', 'hips', SH); S.bone('lowerL', 'upperL', EL); S.bone('fistL', 'lowerL', WR);
    S.bone('upper2L', 'hips', SH2); S.bone('lower2L', 'upper2L', EL2); S.bone('fist2L', 'lower2L', WR2);
    S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('pawL', 'calfL', ANK);
  });
  // The kit's own eyes are parked out of sight; glslFace draws the angular ones with these colors.
  S.eyes({ at: [0, -50, 0], n: [0, 0, 1], w: 0.01, color: 0x1a1414, color2: 0x4e3a30, white: 0xfffaf2 });
  S.mouth({ at: [0, MY, 0.38], n: [0, 0, 1], none: true, inside: 0xa84a4c, tongue: 0xe0847c });
}

const face = rockEyes({ at: EYE, n: EYE_N, s: EYE_S, depth: 0.8, mood: -0.2, quad: EYE_Q, pupil: [-0.3, -0.08], pr: [0.16, 0.3], round: 0.16, line: 0.08, lift: 0.7 }) + /* glsl */`
if (p.z > .1) {
  vec2 m = vec2(atan(p.x, p.z)*${f(MR)}, p.y-${f(MY)});
  const float MW=${f(MW)};
  float joy = uEye.z, ang = uEye.y, hurt = uEye.w, op = uFace.x;
  float t = clamp(abs(m.x)/(MW*(1.-.1*min(op,1.)-.15*hurt)), 0., 1.3), t2 = t*t;
  float curve = mix(${f(LIFT)}*t2, .07*t2-.015, joy) - hurt*.03*t2 + hurt*.003*sin(m.x*40.);
  float s = m.y-curve;
  float open = max(.36 - .3*uEye.x, op);
  float prof = pow(max(1.-pow(t, 2.6), 0.), .7);
  float lo = -.1*open*prof, hi = .035*open*prof;
  float inD = max(max(lo-s, s-hi), (t-1.)*MW);
  float ok = smoothstep(.02,.15,open);
  float lineD = max(abs(s)-.0065*(1.-.55*smoothstep(.7,1.,t)), (t-1.)*MW);
  float v = clamp((s-lo)/max(hi-lo,1e-4),0.,1.);
  vec3 inner = mix(uMouth*1.25, uMouth*.55, v);
  inner = mix(inner, uTongue, cFill(length(vec2(m.x/MW*1.2, (v+.1)*1.5))-.8));
  col = mix(col, uLine, max(cFill(lineD), cFill(inD-.007)*ok)*.95);
  float inM = cFill(inD)*ok; col = mix(col, inner, inM); gIn = inM;
}`;

const SET = rockClips({
  battle: { dy: -0.03, pitch: 0.08, yaw: 0.12, look: -0.1, hy: 0.08, hz: 0.1, hx: -0.04, angry: 0.45, brow: 0.5 },
  wind: { dz: -0.1, dy: -0.03, yaw: -0.4, pitch: -0.12, roll: 0.08, look: 0.15, rx: 0.08, ry: 0.4, rz: -0.25, rtw: 0.5, rel: 0.4, lx: -0.1, ly: 0.1, lz: 0.3, angry: 1, mouth: 0.6, brow: 1, az: 0.04 },
  strike: { dz: 0.2, yaw: 0.35, pitch: 0.14, roll: -0.1, look: -0.12, rx: -0.25, ry: 0.22, rz: 0.6, rreach: 1, rtw: 0.3, rbend: 0.4, lx: 0.0, ly: 0.05, lz: -0.2, rfz: 0.1, angry: 1, mouth: 1.1, brow: 1, ax: 0.05, az: 0.06 },
  follow: { dz: 0.17, yaw: 0.4, mouth: 0.7, rx: -0.3, ry: 0.1 },
  inhale: { dy: 0.03, dz: -0.08, pitch: -0.3, hx: -0.2, hy: 0.6, hz: -0.12, el: 0.6, tw: 0.6, angry: 1, mouth: 0.6, glow: 0.4, brow: 0.6, ax: 0.08, ay: 0.03 },
  blast: { dy: -0.05, dz: 0.12, pitch: 0.16, hx: -0.12, hy: 0.12, hz: 0.5, reach: 0.8, tw: 0.3, bend: 0.2, angry: 1, mouth: 1.1, shake: 0.6, glow: 0.3, brow: 1, ax: 0.06, az: 0.08 },
  settle: { dz: 0.09, pitch: 0.13 },
  crouch: { dy: -0.07, pitch: 0.2, hx: -0.25, hy: 0.0, hz: 0.25, brow: 1 },
  roar: { dy: 0.03, pitch: -0.18, hx: 0.08, hy: 0.4, hz: 0.0, el: 0.3, angry: 1, mouth: 1.1, flex: 1, brow: 1, ax: 0.14, ay: 0.0, az: 0.06 },
  strain: { dy: -0.07, hx: -0.15, hy: 0.12, hz: 0.2, pitch: 0.14, el: 0.5, angry: 1, glow: 0.5, shake: 0.5, flex: 1, brow: 1 },
  hit: { dz: -0.14, dy: 0.02, pitch: -0.38, roll: 0.18, yaw: 0.22, hx: 0.08, hy: 0.25, hz: 0.15, hurt: 1, mouth: 0.9, brow: -1, ax: 0.14, ay: 0.0, az: 0.06 },
  recover: { dz: -0.03, pitch: 0.12, roll: -0.06, angry: 0.8, blink: 0.4, hy: -0.04, brow: 0.8 },
  stagger: { down: 0.15, dy: -0.05, roll: -0.2, blink: 0.6, pitch: 0.1, hx: 0.04, hy: -0.1, mouth: 0.5, brow: -0.5, ax: 0.1, ay: -0.05 },
  ko: { down: 1, pitch: -0.6, roll: 0.4, yaw: 0.2, blink: 1, mouth: 0.5, hx: 0.1, hy: 0.05, hz: -0.2, brow: -0.2, ax: 0.14, ay: -0.04, az: 0.04, fy: 0.03, fz: 0.08, fx: 0.05 },
  block: { dy: -0.07, pitch: 0.12, hx: -0.42, hy: 0.08, hz: 0.36, reach: 0.8, tw: 0.3, angry: 0.9, blink: 0.25, glow: 0.2, brow: 1, flex: 0.6 },
  cheer: { hop: 0.16, pitch: -0.18, hx: 0.06, hy: 0.52, hz: -0.05, el: 0.4, happy: 1, mouth: 1, blush: 1, brow: -1, ax: 0.14, ay: 0.0, az: 0.06, fy: 0.03 },
  dip: { dy: -0.07, pitch: 0.12, hx: -0.05, hy: 0.1, hz: 0.1, happy: 1, mouth: 0.7, blush: 1, brow: -0.6 },
  tauntA: { roll: -0.14, yaw: 0.22, ly: 0.5, lx: -0.1, lel: 0.8, ry: 0.0, rz: 0.15, rx: -0.1, angry: 0.5, mouth: 0.8, flex: 1, pitch: -0.12, brow: 0.3, ay: 0.05, ax: 0.06 },
  tauntB: { roll: 0.14, yaw: -0.22, ry: 0.5, rx: -0.1, rel: 0.8, ly: 0.0, lz: 0.15, lx: -0.1, angry: 0.5, mouth: 0.8, flex: 1, pitch: -0.12, brow: 0.3, ay: 0.05, ax: 0.06 },
  stretch: { hx: 0.06, hy: 0.6, hz: -0.12, pitch: -0.22, el: 0.8, ax: 0.1, ay: 0.05 },
  fidgets: [
    // pats its belly with the lower arms
    [2.4, [[0.2, { pitch: 0.12, ay: 0.05, az: 0.06 }], [0.3, { pitch: 0.12 }, 'in'], [0.42, { pitch: 0.12, ay: 0.05, az: 0.06 }], [0.52, { pitch: 0.12 }, 'in'], [0.75, { pitch: -0.05, happy: 1, mouth: 0.7 }]]],
    [2.0, [[0.2, { lfz: 0.05, lfy: 0.08, roll: 0.1, hy: 0.2 }], [0.32, { lfz: 0.05, dy: -0.04, shake: 0.8, hy: 0.1, angry: 0.6 }, 'in'], [0.5, { rfz: 0.05, rfy: 0.08, roll: -0.1, hy: 0.2 }], [0.62, { rfz: 0.05, dy: -0.04, shake: 0.8, hy: 0.1, angry: 0.6 }, 'in'], [0.8, { angry: 0.4 }]]],
  ],
});

export default rockWalker({
  bake: { C, R, SH, EL, WR, SH2, EL2, WR2, HIP, KNEE, ANK, EYE, EYE_N, EYE_S, EYE_Q, MW, MR, mouthY, HAND, HAND2 },
  id: 'graveler', size: 1.5, height: 0.9, center: 0.45, radius: 0.62,
  base: { c: 0xa6a294, c2: 0x847f79, lo: 0.05, hi: 0.95 },
  shiny: { base: { c: 0xb8824a, c2: 0x86582e } },
  glsl: rockTone(1.1, 0.7, 0.6), glslFace: face,
  build,
}, {
  set: SET,
  skin: { form: 0.55, shadow: 0.4, sky: 0.1, model: 0.12, sweep: [-0.5, 1.5] },
  body: { c: C, r: [0.44, 0.41, 0.4] },
  arm: { rest: WR, axis: HAND.L, palm: HAND.P, pole: [0.8, 0.1, -0.6], reach: [0.04, -0.02, 0.16], pad: 0.1, grip: 0.1, gap: 0.22 },
  arm2: { rest: WR2, axis: HAND2.L, pole: [1, -0.5, -0.2] },
  gait: { rate: 8, stride: 0.07, lift: 0.05, sway: 0.09 },
  face(ctx, st) {
    const o = st.o, br = clamp(o.brow, -1.2, 1.2);
    for (const [s, sg] of [['L', 1], ['R', -1]]) {
      const b = ctx.B['brow' + s];
      b.position.y -= br * (br < 0 ? 0.008 : 0.012); b.position.x -= sg * br * 0.005;
      b.rotation.z = sg * br * (br < 0 ? 0.08 : 0.12);
    }
    ctx.B.chin.rotation.x = clamp(o.mouth - 0.4, 0, 1) * 0.12;
  },
});
