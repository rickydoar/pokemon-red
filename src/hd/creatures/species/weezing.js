// Weezing: two scowling gas bags fused together, with a third, faceless one dangling below.
import * as THREE from 'three';
import { mon, HEAD, GK, ballFrame, vent, craterGLSL, dotEye, gasAnim, gasRig, add, mix3, norm, V, clamp, smooth, envelope, TAU } from '../families/weezing.js';

const HOVER = 0.2;
const R1 = 0.36, C1 = [-0.17, 0.46, 0.02];
const R2 = 0.235, C2 = [0.36, 0.62, -0.06];
const R3 = 0.11, C3 = [0.33, 0.24, -0.1];
const CY = 0.48;
const F1 = ballFrame(C1, R1, -0.1, 0.16, 0.1);
const F2 = ballFrame(C2, R2, 0.22, 0.08, -0.18);

const V1 = [[0.5, 1.3, 1.2], [-0.6, 1.3, 0.9], [-1.2, 0.75, 1.1], [-1.5, 0.1, 1.15], [-1.1, -0.55, 1], [-0.6, -1.25, 0.9], [0.6, -1.25, 1], [1.05, -0.5, 0.9],
  [-2.2, 0.6, 1.1], [-2.3, -0.3, 1.1], [3.1, 0.9, 1], [3.0, 0.1, 1.2], [3.1, -0.7, 1], [2.3, 0.5, 1], [2.4, -0.4, 1], [-1.9, -0.95, 0.9], [1.8, 1.0, 0.9]];
const V2 = [[0.2, 1.35, 1.2], [1.1, 0.8, 1.15], [1.45, 0.05, 1.2], [1.1, -0.7, 1], [-0.6, 1.15, 0.9], [2.3, 0.6, 1.1], [2.4, -0.4, 1.1], [3.1, 0.2, 1.2], [3.0, -0.9, 1], [-2.6, 0.8, 1]];
const V3 = [[1.4, -0.2, 1.1], [0.2, -0.9, 1.0], [2.8, -0.3, 1.1], [-0.9, -0.6, 0.9]];

const JOIN = mix3(C1, C2, 0.62);
const NECK = add(C2, norm([C3[0] - C2[0], C3[1] - C2[1], C3[2] - C2[2]]), R2 * 0.9);

function brow(S, F, x, y, w, tilt, th) {
  // heavy lid ridge over one eye
  const sg = Math.sign(x), pts = [];
  for (let i = -1; i <= 1; i++) pts.push(F.at(x + i * w * sg, y + i * tilt + (i ? 0 : 0.02), 0.96));
  S.tube(pts, [th * 0.8, th, th * 0.7], { k: F.r * 0.12, inner: th * 0.6, sub: 4 });
}

function build(S, def) {
  S.bone('hips', 'root', C1);
  S.ball(C1, R1);
  const cr = V1.map(([y, p, s]) => vent(S, C1, R1, F1.dir(y, p), s));
  for (const sg of [-1, 1]) brow(S, F1, sg * 0.45, 0.56, 0.24, 0.08, 0.04);
  // jowly lower lip
  S.tube([-0.6, -0.3, 0, 0.3, 0.6].map((x) => F1.at(x, -0.2 - x * x * 0.3, 0.95)), [0.03, 0.04, 0.042, 0.04, 0.03], { k: 0.04, inner: 0.015 });

  S.limb(C1, C2, R1 * 0.5, R2 * 0.6, { k: 0.04 });
  S.bone('twin', 'hips', JOIN);
  S.cur.grp = S.group('twin');
  S.ball(C2, R2, { k: 0.04 });
  for (const [y, p, s] of V2) cr.push(vent(S, C2, R2, F2.dir(y, p), s));
  for (const sg of [-1, 1]) brow(S, F2, sg * 0.45, 0.5, 0.22, -0.06, 0.024);

  S.bone('bud', 'twin', NECK);
  S.limb(NECK, C3, 0.04, 0.036, { k: 0.025, bone: 'twin', bone2: 'bud' });
  S.ball(C3, R3, { k: 0.025 });
  for (const [y, p, s] of V3) cr.push(vent(S, C3, R3, ballFrame(C3, R3).dir(y, p), s, { h: 0.03 }));

  S.mouth({ at: F1.at(0, 0), n: [0, 0, 1], none: true, inside: 0x8e2c40, tongue: 0xe07a84 });

  def.glsl = craterGLSL(cr) + /* glsl */`
  float onTwin = cLayer(vP0.y);
  if (onTwin < .5) { ${F1.glsl}
    if (fz > .1 && fr_ < ${(R1 * 1.2).toFixed(3)}) {
      vec2 j = (fc - vec2(0., -.64))/vec2(.5,.4);
      float jd = wJolly(j)*.45;
      col = mix(col, col*.55, cFill(jd-.012)*.8);
      col = mix(col, uPal[1], cFill(jd));
    }
  } else { ${F2.glsl}
    if (fz > .3 && fr_ < ${(R2 * 1.2).toFixed(3)}) {
      vec2 j = fc - vec2(0., -.45);
      float jd = max(cEll(j, vec2(.3,.17)), -cEll(j, vec2(.17,.075)));
      col = mix(col, col*.55, cFill(jd-.014)*.8);
      col = mix(col, uPal[1], cFill(jd));
    }
  }`;
  def.glslFace = /* glsl */`
  if (cLayer(vP0.y) < .5) { ${F1.glsl}
    if (fz > .3 && fr_ < ${(R1 * 1.2).toFixed(3)}) {
      vec2 m = fc - vec2(0., .02);
      if (abs(m.x) < .95 && abs(m.y) < .7) {
        float op = clamp(uFace.x, 0., 1.3), cl = clamp(-uFx.z, 0., 1.);
        float W = .66*(1.-op*.1), t = clamp(m.x/W, -1., 1.), at = abs(t);
        float curve = (-.13 - uEye.y*.04 + uEye.z*.3 - uEye.w*.05)*t*t + .03;
        float s = m.y-curve, prof = pow(max(1.-t*t*t*t, 0.), .6);
        float hi = (.07*(1.-cl*.6) + .14*op)*prof, lo = -(.1*(1.-cl*.6) + .14*op)*prof;
        float d = max(max(lo-s, s-hi), abs(m.x)-W);
        float L = .014;
        col = mix(col, uLine*.6, cFill(d-L));
        float v = clamp((s-lo)/max(hi-lo,1e-3), 0., 1.);
        vec3 inner = mix(uMouth*1.2, uMouth*.55, smoothstep(.2,1.,v));
        inner = mix(inner, uTongue, cFill(cEll(vec2(m.x, s-lo), vec2(W*.55, max((hi-lo)*.4,.01))))*smoothstep(.2,.6,op));
        // upper teeth
        float td = max(wBox(vec2(abs(m.x)-W*.3, s-hi), vec2(.075,.075), .025), d);
        inner = mix(inner, vec3(.97,.95,.9), cFill(td));
        float inM = cFill(d); col = mix(col, inner, inM); gIn = inM;
        // lower tusks
        vec2 fp = vec2(abs(m.x)-W*.76, lo-s);
        fp.x -= -fp.y*.15;
        float f0 = wFang(fp, .08, .24), cut = lo-s-.004; float fd = max(f0, cut);
        col = mix(col, uLine*.6, cFill(max(f0-L*.85, cut)));
        float fk = cFill(fd); col = mix(col, mix(vec3(.97,.95,.9), vec3(.75,.72,.78), smoothstep(-.02,-.08,fp.x)*.6), fk); gIn = max(gIn, fk);
      }
      float sd = fc.x < 0. ? -1. : 1.;
      vec2 e = vec2(abs(fc.x), fc.y) - vec2(.45, .4);
      if (length(e) < .42) {
        e = cRot(-.3)*e;
        vec2 er = vec2(.22, .13)*(1.+uEye2.z*.12);
        float shape = wSmax(cEll(e-vec2(0.,er.y*.4), vec2(er.x, er.y*1.4)), e.y-er.y*.55, .03);
        ${dotEye({ pupil: [-0.15, 0.05], pr: 0.028, line: 0.012, lineTop: 0.022, angryK: 0.6, exprR: 0.16, closeAt: -0.2, lookK: 0.2, squash: 1.4 })}
      }
    }
  } else { ${F2.glsl}
    if (fz > .3 && fr_ < ${(R2 * 1.2).toFixed(3)}) {
      vec2 m = fc - vec2(0., .0);
      if (abs(m.x) < .9 && abs(m.y) < .6) {
        float op = clamp(max(uFace.x, uFx.w), 0., 1.3);
        float W = .6*(1.-op*.15), t = clamp(m.x/W, -1., 1.);
        float curve = (-.14 - uEye.y*.04 + uEye.z*.32)*t*t + .04;
        float s = m.y-curve, prof = sqrt(max(1.-t*t, 0.));
        float hi = .08*op*prof, lo = -.2*op*prof, L = .02;
        float ok = smoothstep(.03,.2,op);
        float d = max(max(lo-s, s-hi), abs(m.x)-W);
        float lineD = max(abs(s)-L*(1.-.5*smoothstep(.7,1.,abs(t))), abs(m.x)-W);
        col = mix(col, uLine*.6, max(cFill(lineD), cFill(d-L)*ok));
        vec3 inner = mix(uTongue, uMouth*.7, smoothstep(lo, hi+1e-3, s));
        float inM = cFill(d)*ok; col = mix(col, inner, inM); gIn = inM;
        vec2 fp = vec2(abs(m.x)-W*.72, s-hi+.01);
        float fd = max(wFang(fp, .07, .13), fp.y-.01);
        col = mix(col, uLine*.6, cFill(max(fd-L*.7, fp.y-.01)));
        float fk = cFill(fd); col = mix(col, vec3(.97,.95,.9), fk); gIn = max(gIn, fk);
      }
      float sd = fc.x < 0. ? -1. : 1.;
      vec2 e = vec2(abs(fc.x), fc.y) - vec2(.45, .34);
      if (length(e) < .42) {
        e = cRot(.2)*e;
        vec2 er = vec2(.22, .13)*(1.+uEye2.z*.12);
        float shape = wSmax(cEll(e-vec2(0.,er.y*.4), vec2(er.x, er.y*1.4)), e.y-er.y*.5, .03);
        ${dotEye({ pupil: [-0.2, 0.05], pr: 0.034, line: 0.016, lineTop: 0.026, angryK: 0.6, exprR: 0.17, closeAt: -0.2, lookK: 0.2, squash: 1.4 })}
      }
    }
  }`;
  S.paint('twin', () => S.ball(C2, 0.8), { only: ['twin'] });
}

const _c1 = V(C1), _ax = V(C2).sub(_c1).normalize(), _c2 = V(C2), _c3 = V(C3);
function skin(sk) {
  const span = _c1.distanceTo(_c2), n3 = V(NECK), ax3 = _c3.clone().sub(n3), l3 = ax3.length(); ax3.normalize();
  const q = new THREE.Vector3();
  sk.each((p) => {
    const d2 = p.distanceTo(_c2) - R2, d1 = p.distanceTo(_c1) - R1, d3 = p.distanceTo(_c3) - R3;
    const along = q.subVectors(p, n3).dot(ax3) / l3;
    if (d3 < d2 && d3 < d1) { const w = smooth(0.1, 0.9, along); return [['twin', 1 - w], ['bud', w]]; }
    const w = smooth(-0.06, 0.06, d1 - d2) * smooth(0.3, 0.5, q.subVectors(p, _c1).dot(_ax) / span);
    return [['hips', 1 - w], ['twin', w]];
  });
  sk.blur(4);
  // keep the weights on one chain
  sk.each((p, w, i) => { const a = sk.get(i, 'hips'), b = sk.get(i, 'bud'); if (a > 0 && b > 0) return a > b ? [['hips', a], ['twin', 1 - a]] : [['bud', b], ['twin', 1 - b]]; });
}

function extra(c, st) {
  const { B, o, t } = c, live = st.live;
  const a = st.alt.x, ay = st.altY.x;
  B.twin.rotation.set(st.lz.x * 0.15 + Math.sin(t * 1.7) * 0.04 * live - o.lean * 0.2, -a * 0.25 + Math.sin(t * 0.9 + 1) * 0.08 * live + o.hyaw * 0.2, ay * 0.18 + st.ly.x * 0.2 + Math.sin(t * 2.1 - 1) * 0.06 * live + st.dn * 0.05);
  const sw = 1 + Math.sin(t * 2.1 + 1.5) * 0.02 * live + a * 0.06;
  B.twin.scale.setScalar(sw);
  st.chat = c.clip === 'fidget' || c.clip === 'taunt' ? clamp(a - 0.6, 0, 1) : 0;
  B.bud.rotation.set(st.lz.x * 0.5 + Math.sin(t * 2.3) * 0.08 * live, 0, st.lx.x * 0.5 + Math.sin(t * 1.9) * 0.12 * live + ay * 0.2 - st.dn * 0.2);
}

const bicker = GK.gen(3, 40, (k) => { const e = envelope(k, 0.12, 0.88), s = Math.sin(k * TAU * 3); return { spin: 0.35 * e, alt: (0.8 + 0.6 * s) * e, altY: s * e, angry: e, mouth: Math.max(0, -s) * 0.8 * e, gas: 0.3 * e, roll: s * 0.06 * e }; });

export default mon({
  id: 'weezing', size: 1.55, hover: HOVER, height: 0.92, radius: 0.6, center: CY,
  res: 0.005, tris: 15000, aoReach: 0.12, faceGroups: ['body', 'twin'],
  base: { c: 0xa08ac8, c2: 0x8670b4, lo: 0.1, hi: 0.85 },
  colors: { mark: 0xf2e8d6, twin: { c: 0xa08ac8, c2: 0x8670b4, lo: 0.1, hi: 0.85 } },
  shiny: { base: { c: 0x64c0b4, c2: 0x48a2a0 }, twin: { c: 0x64c0b4, c2: 0x48a2a0 } },
  line: 0x2a183e, ao: 0xa088c0, glow: 0xd8a0ff,
  shade: { rim: 0.45, soft: 0.2, ramp: -0.08 },
  mouthAt: F1.at(0, 0), mouthBone: 'hips',
  glslHead: HEAD, build, skin,
  rig: (ctx) => gasRig(ctx, {
    cy: CY, hover: HOVER, extra, twistK: 0.35,
    gas: { c: [0.02, CY, 0], r: 0.46, asp: [1.15, 0.95], seed: 11, clouds: [[150, 1.45, 0.36, 0.4], [100, 1.4, 0.3, 0.5], [35, 1.45, 0.32, 0.4], [195, 1.4, 0.26, 0.3], [345, 1.45, 0.26, 0.45], [222, 1.4, 0.28, 0.4], [318, 1.4, 0.26, 0.35], [125, 1.55, 0.12, 0.4], [60, 1.5, 0.12, 0.3]] },
  }),
  anim: gasAnim({ k: 0.8, koRoll: 0.3, fidgets: [bicker] }),
});
