import * as THREE from 'three';
import { mon, V, f, v2, v3, curve, gauss, clamp, lerp, smooth, TAU, frame, frameG, spline, chainW, JP, bell, crystal, tentacle, tentacleBones, tentacleMesh, JELLY_GLSL, jellyAnim, jellyRig, Chain, modelXf } from '../families/tentacruel.js';

// Tentacruel: a broad brimmed bell with two huge crystals, glaring eyes in a black body,
// a pair of long blue beaks and fourteen club-tipped tentacles.

const C = V(0, 0.79, 0), RX = 0.25, RY = 0.21, RZ = 0.24;
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function dome(a, th) {
  const s = Math.sin(th), c = Math.cos(th);
  return V(Math.sin(a) * s * RX, C.y + c * RY, Math.cos(a) * s * RZ);
}
function domeN(a, th) { const e = 0.01, P = dome(a, th); return dome(a, th + e).sub(P).cross(dome(a + e, th).sub(P)).normalize(); }

// Brim outline by |azimuth|.
const BRIM_R = curve([[0, 0.29], [0.15, 0.285], [0.4, 0.28], [0.7, 0.33], [1.1, 0.41], [1.5, 0.45], [2.0, 0.42], [2.6, 0.38], [Math.PI, 0.37]]);
const BRIM_Y = curve([[0, 0.69], [0.1, 0.715], [0.28, 0.765], [0.48, 0.772], [0.75, 0.735], [1.1, 0.735], [1.5, 0.715], [2.0, 0.705], [2.6, 0.7], [Math.PI, 0.695]]);
const T0 = 1.42, SPLIT = 0.55;
function surf(a, s) {
  if (s <= SPLIT) return dome(a, (s / SPLIT) * T0);
  const x = Math.abs(wrapA(a)), k = (s - SPLIT) / (1 - SPLIT), P = dome(a, T0), r0 = Math.hypot(P.x, P.z);
  const scallop = Math.sin(x * 8 + 0.5) * smooth(0.6, 1.1, x);
  const r1 = BRIM_R(x) + scallop * 0.01, y1 = BRIM_Y(x) + scallop * 0.012;
  // quadratic sweep that leaves the dome along its tangent
  const rc = r0 + 0.02, yc = lerp(P.y, y1, 0.85), u = 1 - k;
  const r = u * u * r0 + 2 * u * k * rc + k * k * r1, y = u * u * P.y + 2 * u * k * yc + k * k * y1;
  return V(Math.sin(a) * r, y, Math.cos(a) * r);
}
const onDome = (a0, th0, tilt = 0) => (x, y) => {
  const cx = x * Math.cos(tilt) - y * Math.sin(tilt), cy = x * Math.sin(tilt) + y * Math.cos(tilt);
  const th = th0 - cy / 0.22, P = dome(a0, th), r = Math.max(0.07, Math.hypot(P.x, P.z));
  const a = a0 + cx / r;
  return { p: dome(a, th), n: domeN(a, th) };
};
const BIG = { a: 1.0, th: 0.92, rx: 0.135, ry: 0.135 }, SMALL = { a: 0, th: 1.42, rx: 0.04, ry: 0.04 };
const gemF = (g) => frame(dome(g.a, g.th), domeN(g.a, g.th));
// The small crystal sits on a plane tangent to the brow.
const SF = (() => { const s = 0.62, p = surf(0, s), t = surf(0, s + 0.08).sub(surf(0, s - 0.08)); return frame(p, V(0, t.z, -t.y)); })();
const onBrow = (x, y) => ({ p: SF.p.clone().addScaledVector(SF.x, x).addScaledVector(SF.y, y).addScaledVector(SF.n, -x * x * 2), n: SF.n.clone() });

const BC = V(0, 0.715, 0.01), BR = V(0.215, 0.15, 0.215);
const core = (d) => V(d.x * BR.x, d.y * BR.y * (d.y < 0 ? 0.9 : 1), d.z * BR.z).add(BC);
const EYE = (() => { const d = V(0.45, 0.08, 1).normalize(); return frame(core(d), V(d.x / BR.x, 0.0, d.z / BR.z)); })();

// Beaks: a keeled blade in front and a slimmer one behind.
function beak(name, pts, w) {
  const c = spline(pts), joints = [0.05, 0.35, 0.65];
  const W = (t) => w * (t < 0.14 ? lerp(0.55, 1.1, t / 0.14) : t < 0.22 ? lerp(1.1, 0.85, (t - 0.14) / 0.08) : t < 0.34 ? lerp(0.85, 1.0, (t - 0.22) / 0.12) : (1 - (t - 0.34) / 0.66) ** 0.8);
  return { c, joints, jp: joints.map((t) => c.getPointAt(t)), tip: c.getPointAt(1), W, bones: joints.map((_, i) => name + i) };
}
const BEAKS = [
  beak('bkF', [[0, 0.72, 0.2], [0, 0.64, 0.26], [0, 0.52, 0.3], [0, 0.38, 0.3], [0, 0.24, 0.26], [0, 0.1, 0.19]], 0.052),
  beak('bkB', [[0, 0.68, -0.14], [0, 0.58, -0.22], [0, 0.45, -0.26], [0, 0.32, -0.25], [0, 0.2, -0.2]], 0.04),
];
function beakMesh(M, B, sg) {
  M.tube(B.c, {
    nu: 12, nv: 22, up: [0, 0, sg], part: JP.beak, w: B.W, h: (t) => B.W(t) * 0.75,
    // diamond section with a keel on the outside
    sec: (cu, sv) => [Math.sign(cu) * Math.abs(cu) ** 1.2, sv > 0 ? sv ** 1.4 * 1.3 : -((-sv) ** 1.1) * 0.7],
    at: (t, cu, sv) => ({ w: chainW(B.bones, B.joints.slice(1), t, 0.12), d: [t, cu * 0.5 + 0.5, sv * 0.5 + 0.5], ao: lerp(0.7, 1, smooth(0, 0.25, t)) }),
  });
}

// Seven tentacles a side; the second is the long, heavy one.
const ARMS = [];
const SPEC = [
  // azimuth, reach, drop, sway
  [0.4, 0.27, 0.54, 0.04], [0.95, 0.52, 0.3, 0.0], [0.72, 0.38, 0.46, -0.04], [1.4, 0.4, 0.5, 0.05],
  [1.85, 0.32, 0.56, -0.05], [2.3, 0.38, 0.47, 0.05], [2.75, 0.3, 0.53, -0.04],
];
SPEC.forEach(([a, R, D, sw], i) => {
  const big = i === 1, O = V(Math.sin(a), 0, Math.cos(a)), T = V(O.z, 0, -O.x);
  const P = (r, y, s = 0) => V(0, y, 0.01).addScaledVector(O, r).addScaledVector(T, s).toArray();
  const y0 = 0.67;
  const pts = big
    ? [P(0.13, y0), P(0.22, y0 - 0.09), P(0.32, y0 - 0.15, 0.04), P(0.43, y0 - 0.14, 0.03), P(0.51, y0 - 0.19), P(0.54, y0 - D, -0.02)]
    : [P(0.12, y0), P(0.2, y0 - 0.1), P(lerp(0.2, R, 0.65), y0 - D * 0.45, sw), P(R, y0 - D * 0.78, sw * 0.4), P(R * 1.08, y0 - D, -sw * 0.5)];
  ARMS.push(tentacle(`t${i}_`, pts, { sided: true, n: big ? 5 : 4, r: big ? 0.016 : 0.012, club: big ? 0.042 : 0.028, clubAt: big ? 0.6 : 0.6, flat: 0.7, flare: 2.2, cap: 0.1, nu: big ? 10 : 8, nv: big ? 22 : 16, ln: 0.7, big }));
});

function mesh(M) {
  bell(M, { nu: 80, nOut: 22, nIn: 5, surf, wall: (a, s) => lerp(0.045, 0.028, smooth(0.5, 1, s)), inner: 0.42, len: () => 0.6,
    weight: (a, s) => { const k = smooth(0.62, 1, s) * smooth(0.5, 1.0, Math.abs(a)); return [['bell', 1 - k], ['brim', k]]; } });
  M.both(() => crystal(M, onDome(BIG.a, BIG.th, -0.2), BIG.rx, BIG.ry, 0.068, { nu: 30, nv: 10, egg: 0.1 }));
  crystal(M, onBrow, SMALL.rx, SMALL.ry, 0.024, { nu: 18, nv: 6, small: true });
  M.blob(null, null, { nu: 36, nv: 18, shape: core, part: JP.body, w: 'body' });
  beakMesh(M, BEAKS[0], 1); beakMesh(M, BEAKS[1], -1);
  M.both(() => ARMS.forEach((T) => tentacleMesh(M, T)));
}

const G1 = gemF(BIG);
const glslHead = JELLY_GLSL + frameG('E', EYE) + frameG('G', G1) + frameG('S', SF) + /* glsl */`
float gemD(vec3 q, vec3 P, vec3 N, vec3 X, vec3 Y, vec2 r){ vec3 d = q-P; return (length(vec2(dot(d,X), dot(d,Y))/r)-1.)*r.x + max(-dot(d,N)-.12, 0.); }
`;
const glsl = /* glsl */`
if (part == ${JP.bell}) {
  float ins = vP0.x, edge = vP0.y*.25;
  col = jBell((p.y-.68)/.32);
  float gd = min(gemD(q, GP, GN, GX, GY, ${v2(BIG.rx, BIG.ry)}), gemD(q, SP, SN, SX, SY, ${v2(SMALL.rx, SMALL.ry)}));
  col = mix(col, uPal[8], (1.-smoothstep(0., .03, gd))*.35);
  // Y-shaped seam through the small crystal
  vec2 sp = vec2(q.x, q.y-${f(SF.p.y)});
  float seam = min(cSeg(sp, vec2(0.), vec2(0., -.2)), cSeg(sp, vec2(0.), vec2(.14, .1)));
  float sm = tAA(seam-.0028)*step(.1, p.z);
  col = mix(col, uPal[8]*.8, sm*.75);
  jSkin(col, ins, edge);
  gEmit += uGlowC*sm*uFx.x*.6*(1.-ins);
} else if (part == ${JP.beak}) {
  float t = vP0.x, cu = vP0.y*2.-1., sv = vP0.z*2.-1.;
  col = jBell(.75-t*.6);
  col = mix(col, col*1.12, smoothstep(.3, .9, sv)*.6);
  col *= mix(.8, 1., smoothstep(-.6, .2, sv));
  jSkin(col, 0., 1.);
} else if (part == ${JP.gem}) {
  col = jGem(vP0.xy*2.-1., vP0.z, side);
} else if (part == ${JP.body}) {
  col = mix(uPal[5], uPal[2]*.45, smoothstep(.68, .6, p.y)*.6);
  gFlat = .6;
  vec3 ed = q-EP; vec2 e = vec2(dot(ed, EX)/.064, dot(ed, EY)/.056);
  if (dot(ed, EN) > -.06 && length(e) < 1.6) {
    vec3 ec; float m = tEye(e, .45, .45, -1.2, vec2(-.2, -.3), vec2(.12, .32), 0., ec, side);
    col = mix(col, ec*(1.-uFx.y*.4), m); gEye = m; gFlat *= 1.-m;
  }
} else {
  col = jArm(vP0.x, vP0.y*2.-1., vP0.z*2.-1., 0.);
}
`;

function rig(ctx) {
  const beaks = BEAKS.map((B, i) => new Chain(B.bones.map((n) => ctx.B[n]), B.tip.toArray(), [0.04, 0.03, 0.012], [0, 0, i ? -1 : 1]));
  const root = V(), Q = new THREE.Quaternion(), arms = [];
  for (const side of [1, -1]) ARMS.forEach((T, i) => arms.push({ T, side, lead: T.big ? 1.15 : [0.9, 1, 0.95, 0.75, 0.55, 0.45, 0.4][i] }));
  return jellyRig(ctx, {
    hover: 0.12, center: [0, 0.75, 0], body: ['bell', 'body', 'brim'], drop: 0.6, arms, wave: 0.13, rate: 2.2, pulse: 0.025, converge: 1.3,
    brims: [{ bone: 'brim', out: [0, 0, -1], amp: 0.06, grow: 0.1 }],
    extra(cx, c, st) {
      beaks.forEach((B, i) => {
        modelXf(B.b[0], root, Q);
        const sg = i ? -1 : 1;
        for (let j = 0; j < B.n; j++) {
          const s = (j + 0.5) / B.n, D = B.dir[j].copy(B.rest[j]);
          const lash = i ? 0 : clamp((c.reach + c.reachR) * 0.6, 0, 1) * 0.7;
          D.applyAxisAngle(V(1, 0, 0), -sg * ((c.beak * 0.35 + lash) * (0.6 + s) + Math.sin(st.wph * 0.8 + i * 2 - j) * 0.05 * st.alive - st.pulse * 0.04));
          D.applyAxisAngle(V(0, 0, 1), Math.sin(st.wph * 0.6 + i - j * 0.7) * 0.05 * st.alive);
          D.applyQuaternion(Q);
          D.z -= cx.mv * 0.3 * s; D.normalize();
        }
        B.solve(root, Q, cx.dt, 260, 0.004, clamp(c.limp, 0, 1) * 0.5);
      });
    },
  });
}

export default mon({
  id: 'tentacruel', size: 1.8, height: 1.0, hover: 0.12, radius: 0.45, center: 0.58, replace: true,
  mouthAt: [0, 0.68, 0.3], mouthBone: 'body',
  pal: [0x7cd2f6, 0x48a4e2, 0x2a4478, 0xd8284a, 0xff8aa0, 0x16182a, 0xb0a6a2, 0x6e6466, 0x2a62a8],
  shinyPal: [0x8494f4, 0x5462d0, 0x262a70, 0x2cb860, 0xa8f0b0, null, 0xe8cc98, 0xa88458, 0x34409a],
  lines: [0x1a3a66, 0x1a3a66, 0x5a0c20, 0x0a0a14, 0x3a3230, 0x1a3a66],
  shinyLines: [0x1e2466, 0x1e2466, 0x0c4a24, 0x0a0a14, 0x5a4020, 0x1e2466],
  ao: 0x8890c8, glow: 0xff7090,
  build(S) {
    S.bone('hips', 'root', [0, 0.72, 0]); S.bone('body', 'hips', [0, 0.72, 0]); S.bone('bell', 'hips', [0, 0.76, 0]); S.bone('brim', 'bell', [0, 0.78, 0]);
    S.ball([0, 0.72, 0], 0.1);
    for (const B of BEAKS) tentacleBones(S, B);
    S.both(() => ARMS.forEach((T) => tentacleBones(S, T)));
  },
  mesh, glslHead, glsl, rig, anim: jellyAnim(0.9, { reach: 1, flare: 0.8, koRoll: 0.6, angry: 0.3 }),
});
