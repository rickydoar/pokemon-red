// Koffing: a grinning, cratered gas bag trailing clouds of smog.
import { mon, HEAD, ballFrame, vent, craterGLSL, dotEye, gasAnim, gasRig, aim } from '../families/weezing.js';

const R = 0.4, C = [0, 0.5, 0], HOVER = 0.22;
const F = ballFrame(C, R, 0, 0.08);

// [yaw, pitch, size]
const VENTS = [
  [0.1, 1.45, 1.15], [0.55, 1.12, 0.6], [-0.6, 1.15, 0.55],
  [1.15, 0.85, 1], [-1.2, 0.8, 1.05],
  [1.5, 0.2, 1.1], [-1.55, 0.25, 1],
  [1.05, -0.2, 0.8], [-1.05, -0.25, 0.8],
  [1.0, -0.8, 0.85], [-0.95, -0.85, 0.9],
  [1.75, -0.6, 1], [-1.8, -0.55, 1.05],
  [0.3, -1.4, 0.95],
  [2.4, 0.75, 1], [-2.5, 0.7, 0.95],
  [2.3, 0.05, 1.05], [-2.4, -0.05, 1],
  [3.1, 0.35, 1.1], [3.0, -0.45, 1], [2.5, -1.0, 0.8], [-2.6, -0.95, 0.85],
];

function build(S, def) {
  S.bone('hips', 'root', C);
  S.ball(C, R);
  const craters = VENTS.map(([y, p, s]) => vent(S, C, R, aim(y, p), s));
  S.mouth({ at: F.at(0, 0.2), n: [0, 0, 1], none: true, inside: 0xa83a50, tongue: 0xf08a90 });

  def.glsl = craterGLSL(craters) + /* glsl */`
  { ${F.glsl}
    if (fz > .1) {
      vec2 j = (fc - vec2(0., -.5))/vec2(.52,.46);
      float jd = wJolly(j)*.48;
      col = mix(col, col*.55, cFill(jd-.012)*.8);
      col = mix(col, uPal[1], cFill(jd));
    }
  }`;
  def.glslFace = /* glsl */`
  { ${F.glsl}
    if (fz > .3) {
      // grin
      vec2 m = fc - vec2(0., .24);
      if (abs(m.x) < .9 && abs(m.y) < .6) {
        float op = clamp(uFace.x, 0., 1.3), cl = clamp(-uFx.z, 0., 1.);
        float W = .68*(1.-op*.12), t = clamp(m.x/W, -1., 1.), at = abs(t);
        float curve = (.07 - uEye.y*.08 - uEye.w*.15 + uEye.z*.05)*t*t;
        float s = m.y-curve, prof = sqrt(max(1.-t*t, 0.));
        float hi = (.02 + .1*op)*prof;
        float lo = -(.21*(1.-cl*.8) + .13*op)*pow(prof, .8);
        float sl = clamp((hi-lo)/W*at/max(prof,.3), 0., 3.);
        float d = max(max((lo-s)/sqrt(1.+sl*sl), s-hi), abs(m.x)-W);
        float L = .013;
        float lineD = max(abs(s-hi*(1.-at)) - L*(1.-.5*smoothstep(.7,1.,abs(m.x)/(W*1.08))), abs(m.x)-W*1.08);
        col = mix(col, uLine*.6, max(cFill(d-L), cFill(lineD)));
        float v = clamp((s-lo)/max(hi-lo,1e-3), 0., 1.);
        vec3 inner = mix(uMouth*1.25, uMouth*.6, smoothstep(.2,1.,v));
        inner = mix(inner, uTongue, cFill(cEll(vec2(m.x, s-lo), vec2(W*.62, max((hi-lo)*.55,.01)))));
        float inM = cFill(d); col = mix(col, inner, inM); gIn = inM;
        vec2 fp = vec2(abs(m.x)-W*.74, s-hi+.005);
        float fd = max(wFang(fp, .065, .13), fp.y-.01);
        col = mix(col, uLine*.6, cFill(max(fd-L*.8, fp.y-.01)));
        float fk = cFill(fd); col = mix(col, vec3(.97,.95,.9), fk); gIn = max(gIn, fk);
      }
      // half-moon eyes
      float sd = fc.x < 0. ? -1. : 1.;
      vec2 e = vec2(abs(fc.x), fc.y) - vec2(.42, .56);
      if (length(e) < .4) {
        vec2 er = vec2(.23, .17)*(1.+uEye2.z*.12);
        float shape = wSmax(cEll(e-vec2(0.,-er.y*.55), vec2(er.x, er.y*1.45)), -(e.y+er.y*.55) + e.x*.06, .03);
        ${dotEye({ pupil: [0.05, 0.25], pr: 0.028, line: 0.011, lineTop: 0.016, angryK: 0.55, exprR: 0.17, closeAt: -0.4, lookK: 0.2, squash: 1.4 })}
      }
    }
  }`;
}

export default mon({
  id: 'koffing', size: 1.0, hover: HOVER, height: 0.98, radius: 0.48, center: C[1],
  res: 0.005, tris: 11000, aoReach: 0.1,
  base: { c: 0xa592d4, c2: 0x8c78c0, lo: 0.15, hi: 0.85 },
  colors: { mark: 0xf6eedc },
  shiny: { base: { c: 0x6cc8b8, c2: 0x4eaaa4 } },
  line: 0x2e1a44, ao: 0xa890c8, glow: 0xd8a0ff,
  shade: { rim: 0.45, soft: 0.2, ramp: -0.08 },
  mouthAt: F.at(0, 0.2), mouthBone: 'hips',
  glslHead: HEAD, build,
  rig: (ctx) => gasRig(ctx, {
    cy: C[1], hover: HOVER,
    gas: { c: C, r: R, clouds: [[140, 1.55, 0.55, 0.4], [40, 1.5, 0.5, 0.45], [215, 1.45, 0.42, 0.35], [325, 1.45, 0.38, 0.5], [72, 1.55, 0.2, 0.5], [180, 1.5, 0.18, 0.3], [250, 1.5, 0.12, 0.3]] },
  }),
  anim: gasAnim(),
});
