// Grimer: a heap of living sludge with a gaping mouth and stubby, grasping arms.
import { mon, HEAD, SLUDGE, SLUDGE_LOOK, field, collect, hit, cavity, decalAt, gooArm, armGLSL, sludgeSkin, sludgeAnim, sludgeRig, dotEye, smooth, TAU, fold } from '../families/weezing.js';

const CAV = cavity([
  { c: [0, 0.585, 0.29], r: [0.145, 0.15, 0.2] },
  { c: [0, 0.665, 0.29], r: [0.15, 0.07, 0.2] },
  { a: [0, 0.63, 0.26], b: [0, 0.545, 0.3], r0: 0.14, r1: 0.12 },
], 0.022);
let body, arms = [];

function build(S, def) {
  S.bone('hips', 'root', [0, 0.05, 0]);
  S.bone('mid', 'hips', [0, 0.25, -0.02]);
  S.bone('top', 'mid', [0, 0.5, 0.02]);
  S.bone('maw', 'top', [0, 0.6, 0.05]);
  S.on('mid');
  body = field(collect(S, () => {
    // puddle
    S.ball([0, 0.02, -0.08], [0.5, 0.08, 0.48]);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU + 0.2, d = 0.42 + 0.05 * Math.sin(i * 2.3) + (Math.cos(a) < 0 ? 0.06 : 0), r = 0.14 + 0.03 * Math.sin(i * 1.3);
      S.ball([Math.sin(a) * d, 0.015, Math.cos(a) * d - 0.08], [r, 0.055, r], { k: 0.08 });
    }
    // stacked body leaning forward
    S.limb([0, 0.1, -0.1], [0, 0.7, 0.06], 0.32, 0.2, { k: 0.1 });
    S.ball([0, 0.12, -0.1], [0.4, 0.13, 0.38], { k: 0.08 });
    fold(S, { y: 0.12, rx: 0.35, rz: 0.33, th: 0.09, z: -0.1, ph: 0.5, amp: 0.025 });
    fold(S, { y: 0.26, rx: 0.29, rz: 0.27, th: 0.085, z: -0.07, ph: 2.0, amp: 0.03, tilt: -0.02 });
    fold(S, { y: 0.4, rx: 0.235, rz: 0.22, th: 0.08, z: -0.04, ph: 4.0, amp: 0.03, tilt: -0.04 });
    fold(S, { y: 0.54, rx: 0.19, rz: 0.18, th: 0.07, z: -0.01, ph: 1.0, amp: 0.025, from: 1.3, to: 5.0, tilt: 0.03 });
    // head
    S.ball([0, 0.785, 0.11], [0.27, 0.17, 0.25], { k: 0.12 });
    S.ball([0, 0.765, 0.24], [0.23, 0.075, 0.16], { k: 0.07 }); // overhanging lip
    // chin
    S.ball([0, 0.58, 0.17], [0.215, 0.2, 0.18], { k: 0.1 });
    S.ball([0, 0.53, 0.22], [0.195, 0.15, 0.14], { k: 0.06 });
    S.limb([0.01, 0.45, 0.28], [0.015, 0.36, 0.31], 0.06, 0.036, { k: 0.05 }); // drip
  }));
  CAV.carve(S);
  const eye = hit(S, [0.36, 0.95, 0.8], [-0.23, -0.12, -0.52]);

  arms = [1, -1].map((sg) => {
    const m = (p) => [p[0] * sg, p[1], p[2]];
    return gooArm(S, sg > 0 ? 'L' : 'R', 'mid', [[0.21, 0.47, 0.04], [0.36, 0.38, 0.13], [0.41, 0.37, 0.28], [0.43, 0.4, 0.36]].map(m), {
      r: [0.12, 0.11, 0.1, 0.1], rolls: [0.35, 0.72], palm: [0.13, 0.08, 0.09], fr: 0.048, up: [-0.7 * sg, 0.6, -0.4],
      fingers: [[-0.1, 0.1, -0.04], [0, 0.13, -0.05], [0.1, 0.1, -0.04]],
    });
  });

  S.mouth({ at: [0, 0.6, 0.3], n: [0, 0, 1], none: true, inside: 0x2e2238, tongue: 0xb4a4d4 });
  def.glslHead += CAV.glsl;
  def.glsl = /* glsl */`
  float armK = step(vP0.y, .5);
  float ang = atan(p.x, p.z+1e-5);
  float hb = p.y*6.5 + wWave(ang, p.y, 1.3) + length(p.xz)*1.2;
  float bd = wBands(hb, ang, .13, 3., 2.)/6.5;
  ${armGLSL(arms[0], 'sa', 'q')}
  float aa = atan(q.y-.42, q.x-.4+1e-5);
  float ad = max(wBands(sa*8., aa, .14, 7., 1.)/8., sa-.4);
  float seam = 1.-abs(vP0.y*2.-1.);
  float band = cFill(mix(bd, ad, armK) + smoothstep(.6,1.,seam)*.03);
  col = mix(fPal(0, p.y), fPal(1, p.y), band*.8);
  gSpec = uMat[0].x;
  float cd = wCav(p);
  float inM = cFill(cd-.006)*step(.0, p.z);
  vec3 inner = mix(uMouth, uMouth*1.8, smoothstep(.05,.3,p.z));
  float tg = p.y - (.545 - (p.z-.22)*.3 + .01*sin(p.x*45.));
  inner = mix(inner, mix(uTongue*.7, uTongue, smoothstep(.1,.3,p.z)), cFill(tg));
  col = mix(col, inner, inM); gIn = inM; gSpec *= 1.-inM;`;
  def.glslFace = /* glsl */`{
    ${decalAt(eye, 0.25, 'q')}
    float sd = side;
    if (abs(eD) < .08 && length(e) < .16) {
      e = cRot(.25)*e;
      vec2 er = vec2(.062, .07)*(1.+uEye2.z*.1);
      float shape = cEll(e, er);
      ${dotEye({ pupil: [-0.1, 0.15], pr: 0.0085, line: 0.0035, lineTop: 0.005, angryK: 0.7, exprR: 0.05, lookK: 0.3 })}
    }
  }`;
}

function skin(sk) {
  sludgeSkin(sk, {
    body, arms, chain: ['hips', 'mid', 'top'], y: [[0.08, 0.3], [0.42, 0.62]],
    jaw: (p) => smooth(0.05, 0.24, p.z) * (1 - smooth(0.5, 0.7, p.y)) * smooth(0.28, 0.42, p.y) * (1 - smooth(0.16, 0.3, Math.abs(p.x))),
  });
  sk.ao((a, p) => Math.max(a, 0.55));
}

export default mon({
  id: 'grimer', size: 1.15, height: 0.98, radius: 0.58, center: 0.48,
  res: 0.006, tris: 14000, floor: 0, aoReach: 0.14, blend: 0.05,
  ...SLUDGE_LOOK,
  mouthAt: [0, 0.6, 0.32], mouthBone: 'top',
  glslHead: HEAD + SLUDGE, build, skin,
  rig: (ctx) => sludgeRig(ctx, { arms, gape: [0.3, 0.2] }),
  anim: sludgeAnim(),
});
