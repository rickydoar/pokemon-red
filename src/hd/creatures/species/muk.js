// Muk: a sprawling mound of toxic sludge with a cavernous mouth and one long, reaching arm.
import { mon, HEAD, SLUDGE, SLUDGE_LOOK, field, collect, hit, cavity, decalAt, gooArm, armGLSL, sludgeSkin, sludgeAnim, sludgeRig, dotEye, fold, smooth, TAU } from '../families/weezing.js';

const CAV = cavity([
  { c: [0, 0.45, 0.36], r: [0.28, 0.16, 0.28] },
  { c: [0, 0.49, 0.38], r: [0.3, 0.11, 0.28] },
  { a: [-0.1, 0.44, 0.36], b: [0.1, 0.44, 0.36], r0: 0.16, r1: 0.16 },
], 0.03);
let body, arms = [];
const STRAND = [[-0.12, 0.64, 0.36], [-0.12, 0.54, 0.37], [-0.125, 0.42, 0.375], [-0.13, 0.26, 0.38]];

function build(S, def) {
  S.bone('hips', 'root', [0, 0.05, 0]);
  S.bone('mid', 'hips', [0, 0.18, -0.05]);
  S.bone('top', 'mid', [0, 0.38, 0]);
  S.bone('maw', 'top', [0, 0.46, 0.04]);
  S.on('mid');
  body = field(collect(S, () => {
    // spreading puddle
    S.ball([0, 0.02, -0.1], [0.64, 0.09, 0.6]);
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * TAU + 0.4, d = 0.54 + 0.07 * Math.sin(i * 2.3), r = 0.17 + 0.04 * Math.sin(i * 1.3);
      S.ball([Math.sin(a) * d * 1.08, 0.015, Math.cos(a) * d - 0.1], [r, 0.06, r], { k: 0.1 });
    }
    // mound flowing up into the head
    S.ball([0, 0.13, -0.12], [0.52, 0.17, 0.5], { k: 0.1 });
    S.limb([0, 0.1, -0.22], [0, 0.56, 0.06], 0.38, 0.24, { k: 0.14 });
    fold(S, { y: 0.11, rx: 0.47, rz: 0.45, th: 0.1, z: -0.12, ph: 0.5, amp: 0.03, n: 16 });
    fold(S, { y: 0.24, rx: 0.37, rz: 0.35, th: 0.1, z: -0.1, ph: 2.2, amp: 0.035, tilt: -0.03 });
    fold(S, { y: 0.37, rx: 0.28, rz: 0.27, th: 0.09, z: -0.08, ph: 4.0, amp: 0.03, from: 1.2, to: 5.1, tilt: 0.06 });
    fold(S, { y: 0.5, rx: 0.21, rz: 0.2, th: 0.075, z: -0.02, ph: 1.0, amp: 0.025, from: 1.6, to: 4.7, tilt: 0.08 });
    // hood projecting forward
    S.ball([0, 0.62, 0.12], [0.31, 0.18, 0.32], { k: 0.14 });
    S.ball([0, 0.64, 0.3], [0.27, 0.1, 0.21], { k: 0.1, rot: [0.15, 0, 0] });
    // lower jaw
    S.ball([0, 0.4, 0.14], [0.33, 0.2, 0.3], { k: 0.12 });
    S.ball([0, 0.28, 0.27], [0.3, 0.11, 0.24], { k: 0.1 });
    S.ball([0, 0.18, 0.24], [0.32, 0.14, 0.24], { k: 0.1 });
    for (const [x, l] of [[-0.17, 0.1], [0.05, 0.13], [0.2, 0.09]]) S.limb([x, 0.27, 0.43 - Math.abs(x) * 0.4], [x * 1.1, 0.27 - l, 0.47 - Math.abs(x) * 0.4], 0.07, 0.05, { k: 0.06 });
  }));
  CAV.carve(S);
  // goo drooping from the upper lip
  S.limb([-0.12, 0.66, 0.36], [-0.12, 0.55, 0.368], 0.065, 0.022, { k: 0.04 });
  S.limb([-0.13, 0.26, 0.38], [-0.127, 0.35, 0.378], 0.055, 0.022, { k: 0.04 });
  const eye = hit(S, [0.34, 0.95, 1.0], [-0.19, -0.26, -0.66]);

  const big = gooArm(S, 'L', 'mid', [[0.3, 0.32, 0.02], [0.5, 0.35, 0.12], [0.62, 0.3, 0.28], [0.66, 0.27, 0.38]], {
    r: [0.15, 0.125, 0.11, 0.12], rolls: [0.3, 0.65], palm: [0.16, 0.085, 0.12], fr: 0.058, up: [0.2, 1, -0.2], root: 0.12, k: 0.1,
    fingers: [[-0.13, 0.13, -0.08], [0, 0.17, -0.1], [0.13, 0.13, -0.08]],
  });
  const small = gooArm(S, 'R', 'mid', [[-0.36, 0.24, 0.12], [-0.5, 0.19, 0.22], [-0.56, 0.15, 0.34], [-0.58, 0.13, 0.41]], {
    r: [0.12, 0.1, 0.09, 0.09], rolls: [0.5], palm: [0.11, 0.065, 0.08], fr: 0.045, up: [0, 1, 0], root: 0.1, k: 0.1,
    fingers: [[-0.07, 0.07, -0.02], [0.07, 0.08, -0.02]],
  });
  small.k = 0.4; small.drop = 0; big.drop = 0.1;
  arms = [big, small];

  S.spike(STRAND[0], STRAND[3], 0.02, { pts: STRAND, radii: [0.03, 0.026, 0.018, 0.016, 0.018, 0.026, 0.03], bones: ['top', 'maw'], nu: 8, seg: 10, ao: 0.85, color: 'goo' });

  S.mouth({ at: [0, 0.47, 0.4], n: [0, 0, 1], none: true, inside: 0x2e2238, tongue: 0xb4a4d4 });
  def.glslHead += CAV.glsl;
  def.glsl = /* glsl */`
  float armK = step(vP0.y, .5);
  float ang = atan(p.x, p.z+1e-5);
  float hb = p.y*7.5 + wWave(ang, p.y, 2.1) + length(p.xz)*1.4;
  float bd = wBands(hb, ang, .14, 5., 2.)/7.5;
  ${armGLSL(big, 'sa')}
  ${armGLSL(small, 'sb')}
  float s_ = p.x > 0. ? sa : sb;
  float ad = max(wBands(s_*7., atan(p.y-.3, p.z-.15+1e-5), .14, 9., 1.)/7., s_-(p.x > 0. ? .46 : .3));
  float seam = 1.-abs(vP0.y*2.-1.);
  float band = cFill(mix(bd, ad, armK) + smoothstep(.6,1.,seam)*.03);
  col = mix(fPal(0, p.y), fPal(1, p.y), band*.8);
  gSpec = uMat[0].x;
  float cd = wCav(p);
  float strand = min(wCone3(p, vec3(-.12,.66,.36), vec3(-.12,.55,.368), .07, .026), wCone3(p, vec3(-.13,.26,.38), vec3(-.127,.35,.378), .06, .026));
  float inM = cFill(max(cd-.007, -strand))*step(.0, p.z)*(1.-cLayer(vP0.z));
  vec3 inner = mix(uMouth, uMouth*1.8, smoothstep(.08,.4,p.z));
  float tg = p.y - (.4 - (p.z-.3)*.3 + .012*sin(p.x*30.));
  inner = mix(inner, mix(uTongue*.7, uTongue, smoothstep(.1,.35,p.z)), cFill(tg));
  col = mix(col, inner, inM); gIn = inM; gSpec *= 1.-inM;`;
  def.glslFace = /* glsl */`{
    ${decalAt(eye, 0.45, 'q')}
    float sd = side;
    if (abs(eD) < .08 && length(e) < .16) {
      e = cRot(-.3)*e;
      vec2 er = vec2(.075, .046)*(1.+uEye2.z*.25);
      float shape = wSmax(cEll(e, er*vec2(1.,1.1)), e.y-er.y*.6, .012);
      ${dotEye({ pupil: [-0.25, -0.1], pr: 0.011, line: 0.0045, lineTop: 0.008, angryK: 0.5, exprR: 0.058, lookK: 0.25 })}
    }
  }`;
}

function skin(sk) {
  const strand = (p) => Math.hypot(p.x + 0.125, p.z - 0.37) < 0.07 && CAV.dist(p.x, p.y, p.z) < -0.01;
  sludgeSkin(sk, {
    body, arms, chain: ['hips', 'mid', 'top'], y: [[0.05, 0.2], [0.26, 0.48]], armSoft: 0.09, joint: 0.09,
    jaw: (p) => strand(p) ? 1 - smooth(0.33, 0.58, p.y) : smooth(0.04, 0.28, p.z) * (1 - smooth(0.37, 0.56, p.y)) * smooth(0.12, 0.27, p.y) * (1 - smooth(0.3, 0.45, Math.abs(p.x))),
  });
  sk.ao((a) => Math.max(a, 0.55));
}

export default mon({
  id: 'muk', size: 1.75, height: 0.8, radius: 0.68, center: 0.4,
  res: 0.007, tris: 15500, floor: 0, aoReach: 0.16, blend: 0.05,
  ...SLUDGE_LOOK,
  colors: { ...SLUDGE_LOOK.colors, goo: 0xa48cc4 },
  base: { c: 0xa48cc4, c2: 0x8c72b0, lo: 0, hi: 0.8, spec: 0.06 },
  mouthAt: [0, 0.47, 0.45], mouthBone: 'top',
  glslHead: HEAD + SLUDGE, build, skin,
  rig: (ctx) => sludgeRig(ctx, { arms, gape: [0.2, 0.13], leanK: 0.7, armK: 0.9, reach: 0.08, melt: [1.15, 0.6] }),
  anim: sludgeAnim({
    k: 0.8, cadence: 5,
    wind: { twist: 0.5, upL: 0.7, fwL: -0.6, upR: 0.3, fwR: 0 },
    slam: { twist: -0.3, upL: 0.15, fwL: 0.45, upR: 0.2, fwR: 0.3 },
    slam2: { twist: -0.35, up: 0, fwL: 0.55, reach: 0.5 },
    brace: { up: 0.25, fw: 0.7, bend: 0.5 },
  }),
});
