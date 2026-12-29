import * as THREE from 'three';
import { creature, clip } from '../kit/index.js';
import { clamp, lerp, smooth } from '../../../core.js';
import { f, v2, norm, project, LIB, Spring, strikeClips, clipSet, ground, turnAbout, once, Geo, extendSkin, curve, polyD, polyG, BUMP } from '../families/caterpie.js';

// Silhouette rails in (z, y), from the crest tip to the tail tip. Pairs share a parameter.
const FRONT = [[0.07, 1.0], [0.15, 0.93], [0.19, 0.855], [0.24, 0.775], [0.31, 0.7], [0.37, 0.615], [0.385, 0.52], [0.345, 0.44], [0.3, 0.34], [0.235, 0.235], [0.14, 0.14], [0.02, 0.06], [-0.12, 0.014], [-0.26, 0.0], [-0.39, 0.012], [-0.5, 0.045], [-0.58, 0.1]];
const BACK = [[0.07, 1.0], [0.05, 0.94], [0.025, 0.88], [-0.01, 0.82], [-0.06, 0.765], [-0.115, 0.71], [-0.16, 0.65], [-0.19, 0.585], [-0.205, 0.515], [-0.23, 0.44], [-0.27, 0.365], [-0.325, 0.295], [-0.39, 0.235], [-0.45, 0.19], [-0.505, 0.155], [-0.55, 0.125], [-0.58, 0.1]];
const rail = (pts) => new THREE.CatmullRomCurve3(pts.map(([z, y]) => new THREE.Vector3(0, y, z)), false, 'centripetal');
const RF = rail(FRONT), RB = rail(BACK);
const W = curve([[0, 0.008], [0.06, 0.048], [0.12, 0.09], [0.19, 0.15], [0.27, 0.198], [0.38, 0.22], [0.52, 0.215], [0.63, 0.19], [0.73, 0.155], [0.83, 0.118], [0.92, 0.075], [0.97, 0.042], [1, 0.008]]);
const KEEL = curve([[0, 0.8], [0.18, 0.45], [0.3, 0.65], [0.38, 0.8], [0.5, 0.45], [0.65, 0.3], [1, 0.25]]);
const BOX = curve([[0, 0.8], [0.15, 0.7], [0.24, 0.5], [0.32, 1], [0.46, 1], [0.6, 0.5], [0.8, 0.2], [1, 0.1]]);
// Dorsal thorn: a long ramp above, a short drop below.
const THORN = (s) => { const up = Math.pow(clamp((s - 0.12) / 0.26, 0, 1), 1.7), dn = 1 - smooth(0.375, 0.52, s); return s < 0.38 ? up : dn * dn; };
// Angular half-section: [c, x] from front to back.
const FACET = [[0, 0], [0.06, 0.55], [0.2, 0.9], [0.42, 1], [0.7, 0.72], [1, 0]];
const facet = (c) => { for (let i = 1; i < FACET.length; i++) if (c <= FACET[i][0]) { const [c0, x0] = FACET[i - 1], [c1, x1] = FACET[i]; return lerp(x0, x1, (c - c0) / (c1 - c0)); } return 0; };

const NS = 400, TAB = [];
for (let i = 0; i <= NS; i++) { const s = i / NS, a = RF.getPoint(s), b = RB.getPoint(s); TAB.push([a.y, a.z, b.y, b.z, W(s), KEEL(s), BOX(s), THORN(s)]); }
const RW = new Float64Array(8);
function row(s) { const x = clamp(s, 0, 1) * NS, i = Math.min(NS - 1, Math.floor(x)), t = x - i, A = TAB[i], B = TAB[i + 1]; for (let k = 0; k < 8; k++) RW[k] = A[k] + (B[k] - A[k]) * t; return RW; }
const mid = (s) => { const r = row(s); return [0, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; };

// Unwrapped plate space: x runs around from the front midline, y along the body.
const KA = 0.65, KS = 1.4;
const U = (pts) => pts.map(([a, s]) => [a * KA, s * KS]);
const n0 = [0, 0.195], n1 = [0.13, 0.258], n2 = [0, 0.322];
const c1 = [0.2, 0.288], c2 = [0.42, 0.37], c3 = [0.37, 0.51], c4 = [0.21, 0.455], c5 = [0, 0.5];
const T0 = 0.75, TN = 0.062;
const k1 = [0.32, 0.63], k2 = [0.28, T0];
const arc = (pts) => new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(14).map((p) => [p.x, p.y]);
const PL = [
  { n: 'nose', p: U([[-0.1, n0[1]], n0, n1, n2, [-0.1, n2[1]]]), h: 0.018, b: 0.045, tint: 1.1 },
  { n: 'chest', p: U([[-0.1, n2[1]], n2, [0.065, 0.29], c1, c4, c5, [-0.1, c5[1]]]), h: 0.016, b: 0.03, tint: 1.06 },
  { n: 'cheek', p: U([c1, c2, c3, c4]), h: 0.026, b: 0.06, tint: 1.0 },
  { n: 'keel', p: U([[-0.1, c5[1]], c5, c4, c3, k1, k2, [-0.1, T0]]), h: 0.014, b: 0.04, tint: 0.97 },
  { n: 'wing', p: U([...arc([c2, [0.55, 0.415], [0.65, 0.5], [0.705, 0.6], [0.7, 0.69], [0.64, 0.738], [0.52, T0]]), k2, k1, c3]), h: 0.014, b: 0.05, tint: 0.95 },
];
const EYE_S = 0.212, EYE_A = 0.335;

function relief(a, s) {
  const x = a * KA, y = s * KS; let h = 0;
  for (const P of PL) { const d = polyD(x, y, P.p); if (d < 0.01) h = Math.max(h, P.h * smooth(0.006, -P.b, d) + P.h * 0.6 * smooth(-P.b, -0.13, d)); }
  if (s > T0 - 0.02) {
    const k = (s - T0) / TN, fr = k - Math.floor(k);
    h = Math.max(h, 0.009 * (0.4 + 0.6 * smooth(0, 0.7, fr)) * (1 - smooth(0.75, 1, fr)) * smooth(T0 - 0.005, T0 + 0.015, s) * (1 - smooth(T0 + TN * 2.8, T0 + TN * 3.2, s)));
  }
  // Brow over the eye.
  const bx = (a - EYE_A - 0.01) * KA, by = (s - EYE_S + 0.03) * KS;
  h += 0.016 * Math.exp(-(bx * bx) / 0.006 - (by * by) / 0.0012);
  return h;
}

/** Base surface. s along the body, a around it (0 front .. 1 back). */
function surf(s, a) {
  const r = row(s), th = a * Math.PI, c = (1 - Math.cos(th)) / 2, sn = Math.max(0, Math.sin(th));
  let x = lerp(Math.pow(sn, 0.9), facet(c), r[6] * 0.55 * (1 - smooth(0.35, 0.6, c)));
  x *= 1 - r[5] * 0.5 * smooth(0.35, 1.1, c);
  const q = clamp((c - 0.35) / 0.65, 0, 1), th2 = r[7] * q * q * (1.6 - 0.6 * q);
  return [x * r[4], lerp(r[0], r[2], c) + th2 * 0.06, lerp(r[1], r[3], c) - th2 * 0.17];
}
function nrm(s, a) {
  const e = 0.004, A = surf(s, Math.max(0, a - e)), B = surf(s, Math.min(1, a + e)), C = surf(Math.max(0, s - e), a), D = surf(Math.min(1, s + e), a);
  const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [D[0] - C[0], D[1] - C[1], D[2] - C[2]];
  return norm([v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]]);
}
const lift = (s, a, h) => { const p = surf(s, a), n = nrm(s, a); return [Math.max(0, p[0] + n[0] * h), p[1] + n[1] * h, p[2] + n[2] * h]; };
const EYE = surf(EYE_S, EYE_A), EYE_N = nrm(EYE_S, EYE_A);

// Rig: a stiff shell with a little give in the upper body and tail.
const RIG = [['top', 0.3], ['hips', 0.58], ['tail0', 0.76], ['tail1', 0.88]];
function weights(s) {
  if (s <= RIG[0][1]) return [['top', 1]];
  for (let i = 0; i < RIG.length - 1; i++) if (s < RIG[i + 1][1]) { const t = smooth(0.2, 0.8, (s - RIG[i][1]) / (RIG[i + 1][1] - RIG[i][1])); return [[RIG[i][0], 1 - t], [RIG[i + 1][0], t]]; }
  return [['tail1', 1]];
}

function build(g) {
  g.grid(76, 140, (u, v) => { const t = u * 2 - 1, a = Math.abs(t), p = lift(v, a, relief(a, v)); p[0] *= t < 0 ? -1 : 1; return p; },
    (u, v) => {
      const a = Math.abs(u * 2 - 1), h = relief(a, v);
      let ao = 1 - 0.25 * (1 - smooth(0, 0.012, h)) * smooth(0.25, 0.35, v) * (1 - smooth(0.7, 0.9, a));
      ao -= 0.12 * Math.exp(-(((v - 0.47) / 0.05) ** 2)) * smooth(0.75, 1, a);
      return { w: weights(v), face: true, ao, uv: [a * KA, v * KS, 0, 1] };
    }, { wrap: true, cap0: true, cap1: true, flip: true });
}

// ---------- animation ----------
// The shell moves as one rigid piece. aux: harden sheen, aux2: rattle, tLift/tCurl/wag: tail.
function pose(ctx) {
  const { B, o, t, dt, mv, bat, gait } = ctx;
  const st = ctx.st || (ctx.st = { r: new Spring(120, 7), p: new Spring(120, 7), py: 0, pz: 0, pr: 0 });
  const dn = clamp(o.down, 0, 1), live = 1 - dn;
  const hop = mv * live, hs = Math.sin(gait), air = Math.abs(hs);
  const idle = Math.sin(t * 1.4) * live, br = Math.sin(t * 2.2) * live;
  const rat = o.aux2 * Math.sin(t * 48);
  const sh = o.shake * 0.006;
  const sq = clamp(o.sq + (0.05 - air * 0.09) * hop, -0.2, 0.22) * 0.6;
  ctx.pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
  const pitch = o.tilt + o.lean * 0.6 + o.hp * 0.35 + br * 0.012 + hop * (0.12 + Math.cos(gait * 2) * 0.06) + Math.sin(t * 4) * 0.02 * bat * live;
  const roll = o.roll + o.side + o.hr * 0.4 + idle * 0.025 + hs * 0.1 * hop + rat * 0.05 + dn * 1.45;
  const yaw = o.spin + clamp(o.hyaw + o.twist, -1.2, 1.2) * 0.6 + hs * 0.06 * hop;
  turnAbout(ctx.pivot, [0, 0.32, -0.05], pitch, yaw, roll, o.x + o.hx + Math.sin(t * 71) * sh + dn * 0.2, Math.max(0, o.y) + air * 0.11 * hop + Math.abs(Math.sin(t * 4)) * 0.012 * bat * (1 - mv) * live, o.z + o.hz);

  if (dt > 0) { st.p.v += clamp(((o.y - st.py) + (o.z + o.hz - st.pz)) / dt, -3, 3) * dt * 10; st.r.v += clamp((roll + yaw - st.pr) / dt, -6, 6) * dt * 4; }
  st.py = o.y; st.pz = o.z + o.hz; st.pr = roll + yaw;
  const sp = clamp(st.p.step(0, dt), -0.4, 0.4), sr = clamp(st.r.step(0, dt), -0.4, 0.4);
  B.hips.position.copy(B.hips.userData.rest); B.hips.rotation.set(0, 0, 0);
  B.hips.scale.setScalar(1 + o.puff * 0.04);
  B.top.rotation.set(clamp(o.lean * 0.15 + o.hp * 0.1, -0.08, 0.08), 0, 0);
  const wg = Math.sin(t * 14) * 0.12 * o.wag;
  for (const [i, n] of ['tail0', 'tail1'].entries()) B[n].rotation.set(clamp(o.tLift * 0.14 + sp * 0.3 + air * 0.08 * hop + br * 0.01, -0.12, 0.22), clamp(o.tCurl * 0.15 + wg + sr * 0.3 - hs * 0.08 * hop, -0.2, 0.2) * (1 + i * 0.3), 0);
  ctx.sheen = clamp(o.aux, 0, 1);
  ground(ctx, 1 - smooth(0, 0.03, Math.max(0, o.y) + air * 0.11 * hop) , 0.006);
}

const crouch = { sq: 0.14, lean: 0.15, blink: 0.6 };
const proud = { lean: -0.25, sq: -0.1, angry: 0.8, tLift: 1, puff: 0.8, aux: 0.6 };
const wind = { z: -0.08, lean: -0.4, sq: 0.1, angry: 1, tLift: -0.5, twist: -0.3 };
const strike = { z: 0.2, y: 0.06, lean: 0.65, sq: -0.08, angry: 1, tLift: 1, twist: 0.2 };
const inhale = { z: -0.06, lean: -0.4, sq: 0.08, angry: 0.8, puff: 1, glow: 0.4, tLift: 0.5 };
const exhale = { z: 0.1, lean: 0.4, sq: -0.06, angry: 1, glow: 0.5, tLift: 1, shake: 0.5 };
const hit = { z: -0.1, lean: -0.5, roll: 0.18, sq: 0.1, hurt: 1, tLift: 1 };
const joy = { y: 0.2, sq: -0.1, lean: -0.15, happy: 1, blush: 1, wag: 1.5, tLift: 1 };
const land = { sq: 0.16, happy: 1, blush: 1, wag: 1.2 };
const ko = { down: 1, blink: 1, tLift: -0.3 };
const hard = { sq: 0.1, lean: 0.12, angry: 1, blink: 0.25, aux: 1, glow: 0.5, puff: 1 };
const charge = { sq: 0.12, lean: 0.2, angry: 1, glow: 0.5, shake: 0.4, aux: 0.5, tLift: 0.6 };

const seg = (A, B) => `cSeg(m, ${v2(A[0] * KA, A[1] * KS)}, ${v2(B[0] * KA, B[1] * KS)})`;

export default creature({
  id: 'metapod', size: 1, height: 1, radius: 0.42, center: 0.48, res: 0.05, tris: 200,
  base: { c: 0x98cf58, c2: 0x66a84a, lo: 0.0, hi: 0.85, spec: 0.1 },
  colors: { deep: 0x3c6e38, lite: 0xc4e488 },
  shiny: { base: { c: 0xf59a62, c2: 0xdc6e48 }, deep: 0x8a3a2c, lite: 0xffc890 },
  line: 0x2a3a20, ao: 0xa0b0b8, glow: 0xe0ffd0,
  shade: { spec: 0.06, gloss: 30, rim: 0.55 },
  mouthAt: [0, 0.6, 0.39], mouthBone: 'top',
  build(S) {
    S.bone('hips', 'root', mid(0.58));
    S.bone('top', 'hips', mid(0.45));
    S.bone('tail0', 'hips', mid(0.68));
    S.bone('tail1', 'tail0', mid(0.82));
    // Placeholder spanning the bounds; the shell itself is generated in attach().
    S.ball([0, 0.5, -0.09], [0.2, 0.45, 0.45], { bone: 'hips' });
  },
  attach(ctx) {
    once(ctx, (g, bi) => { const G = new Geo(bi); build(G); G.install(g, true); });
    const uS = { value: 0 }; ctx.mesh.material.userData.u.uSheen = uS;
    extendSkin(ctx, 'metapod', { fnorm: BUMP, outc: `{ float band = 1.-smoothstep(0., .12, abs(fract(vHdL.y*.8 + vHdL.z*.5 - uFace.w*1.4)-.5)); outgoingLight += vec3(.9,1.,.95)*band*uSheen*.55*(1.-gEye); }` });
    return { update: (dt, c) => { uS.value = c.sheen || 0; } };
  },
  glslHead: LIB + 'float gH = 0.; uniform float uSheen;\n' + PL.map((P) => polyG('pl_' + P.n, P.p)).join(''),
  glsl: /* glsl */`{
  vec2 m = vK.xy; float seam = 1., rim = 0.;
  ${PL.map((P) => `{ float d = pl_${P.n}(m); ${P.n === 'wing' ? `d += 0.; float sd = m.y < ${f(0.42 * KS)} && m.x > ${f(0.42 * KA)} ? abs(d) + (1.-smoothstep(${f(0.36 * KS)}, ${f(0.44 * KS)}, m.y))*.02 : abs(d);` : 'float sd = abs(d);'}
    seam = min(seam, sd); gH += ${f(P.h * 0.3)}*smoothstep(.004,-.025,d); rim = max(rim, smoothstep(-.03,-.006,d)*step(d,0.));
    col *= mix(1., ${f(P.tint)}, kFill(d)); }`).join('\n')}
  seam = min(seam, ${seg(c1, [0.27, 0.245])});
  seam = min(seam, ${seg([0, 0.33], [0, 0.5])} + .001);
  // tail segments, split by a lengthwise seam
  float tk = (m.y/${f(KS)} - ${f(T0)})/${f(TN)};
  float inT = smoothstep(-.05, .05, tk)*(1.-smoothstep(2.9, 3.1, tk));
  float fr = fract(tk);
  float ts = min(fr, 1.-fr)*${f(TN * KS)};
  ts = min(ts, abs(m.x - ${f(0.42 * KA)} - .02*sin(fr*3.14159)));
  seam = min(seam, ts + (1.-inT)*.05);
  gH += .008*smoothstep(0.,.8,fr)*(1.-smoothstep(.85,1.,fr))*inT;
  col *= 1. - .1*inT*(1.-smoothstep(0.,.5,fr));
  col = mix(col, uPal[2], rim*.18);
  col = mix(col, uPal[1], kFill(seam-.0032)*.8);
  gH -= .004*(1.-smoothstep(0.,.008,seam));
  }`,
  glslFace: /* glsl */`{
    ${project(EYE, EYE_N)}
    if (abs(ed) < .1 && length(e) < .16) {
      e = cRot(.28)*e;
      vec2 er = vec2(.07, .064)*(1.+uEye2.z*.08);
      float blink = uEye.x, angry = uEye.y, happy = smoothstep(.35,.6,uEye.z), hurt = smoothstep(.35,.6,uEye.w);
      float lid = clamp(max(blink, .46*(1.-uEye2.z*.9)), 0., 1.);
      float ux = clamp(e.x/er.x, -1.2, 1.2), bow = max(1.-ux*ux, 0.);
      float cy = -er.y*.45;
      float top = mix(er.y*1.05, cy, lid) + bow*er.y*mix(.12,-.1,smoothstep(.6,1.,lid)) - angry*er.y*(.25 - .45*ux)*(1.-blink);
      float bot = mix(-er.y*1.1, cy, smoothstep(.5,1.,lid)) - bow*er.y*.1*smoothstep(.5,1.,lid);
      float shape = cEll(e, er);
      // brow shadow above the lid
      float brow = max(cEll(e - vec2(0., .008), er*vec2(1.12, 1.15)), top - e.y);
      col = mix(col, col*.82, kFill(brow));
      col = mix(col, uPal[1], kFill(abs(cEll(e - vec2(0., .008), er*vec2(1.12, 1.15)))-.0025)*step(top, e.y)*.6);
      float vis = 1.-max(happy,hurt);
      float ap = max(shape, max(e.y-top, bot-e.y));
      float open = vis*(1.-smoothstep(.88,1.,lid));
      col = mix(col, vec3(.03,.04,.03), kFill(ap-.0045)*open);
      float inside = kFill(ap)*open;
      vec3 ec = mix(vec3(.97,.98,1.), vec3(.62,.66,.78), smoothstep(-.022,-.004,e.y-top)*.7);
      vec2 pp = e - vec2(.004 + uEye2.x*side*.016, min(top, er.y*.5) - .012 + uEye2.y*.006);
      float pr = .026*(1.-uEye2.z*.25);
      ec = mix(ec, vec3(.02,.02,.03), kFill(length(pp)-pr));
      float gl = kFill(length(vec2(pp.x*side, pp.y)-vec2(.008,-.006))-.006);
      ec = mix(ec, vec3(1.), gl);
      col = mix(col, ec, inside); gEye = inside; gGlint = gl*inside;
      float lidL = kFill(max(abs(e.y-top)-.006, max(abs(e.x)-er.x*.98, mix(shape-.008, -1., smoothstep(.8,1.,lid)))))*vis;
      col = mix(col, vec3(.03,.04,.03), max(lidL, max(kFill(kHappy(e, er.x*.8, .008))*happy, kFill(kHurt(e, er.x*.8, .008))*hurt)));
      gH *= 1.-max(inside, kFill(shape-.01));
    }
  }`,
  anim: {
    plan: 'hopper', cadence: 7, energy: 0.5, fall: 'none', pose,
    battle: { hy: 0, lean: 0.08, hp: 0, angry: 0.5, tLift: 0.3, wag: 0, fzL: 0, fzR: 0, up: 0, fw: 0, bend: 0 },
    windup: { ...wind, hy: 0, hz: 0, hp: 0, fw: 0, up: 0, bend: 0, flap: 0, ear: 0, aux: 0 },
    strike: { ...strike, hy: 0, hz: 0, hp: 0, fw: 0, up: 0, flap: 0, ear: 0, mouth: 0, aux: 0 },
    ...clipSet({
      intro: clip(1.3, [[0, { ...crouch, sq: 0.2, blink: 1 }], [0.15, { ...crouch, wide: 1, blink: 0 }], [0.3, { y: 0.14, sq: -0.1, lean: -0.2, wide: 0.6, tLift: 1 }, 'out'], [0.42, { ...crouch, angry: 0.8 }, 'in'], [0.58, { ...proud, aux2: 0.6 }, 'back'], [0.82, proud], [1, {}]]),
      charge: clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.8, { ...charge, glow: 1, shake: 1, aux: 1, aux2: 0.4 }], [1, {}]]),
      hit: clip(0.6, [[0, { ...hit, sq: 0.16 }], [0.2, hit, 'out'], [0.45, { z: -0.03, lean: 0.15, roll: -0.1, angry: 0.6, blink: 0.5 }], [0.7, { roll: 0.05, lean: -0.05 }], [1, {}]], { scaled: true }),
      faint: clip(1.1, [[0, hit], [0.22, { ...hit, hurt: 0.7, blink: 0.6, roll: 0.2 }, 'out'], [0.42, { ...ko, down: 0, roll: -0.18 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.05, down: 0.93 }, 'out'], [1, ko]], { hold: true }),
      guard: clip(1.0, [[0, {}], [0.12, { sq: -0.06, wide: 0.5 }, 'out'], [0.25, { ...hard, aux2: 0.8 }, 'snap'], [0.45, hard], [0.8, { ...hard, glow: 0.2 }], [1, {}]]),
      happy: clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, { ...joy, roll: 0.2, spin: 0.3 }, 'out'], [0.46, land, 'in'], [0.64, { ...joy, roll: -0.2, spin: -0.3 }, 'out'], [0.8, land, 'in'], [1, {}]]),
      taunt: clip(1.2, [[0, {}], [0.18, { lean: -0.3, roll: 0.15, angry: 0.6, blink: 0.55, wag: 1, tLift: 1 }, 'back'], [0.36, { lean: -0.25, roll: -0.15, angry: 0.6, blink: 0.55, wag: 1, tLift: 1, y: 0.04 }], [0.54, { lean: -0.3, roll: 0.15, angry: 0.6, blink: 0.55, wag: 1, tLift: 1 }], [0.72, { lean: -0.2, roll: -0.08, angry: 0.6, aux: 0.6 }], [1, {}]]),
    }, strikeClips('attack', 0.75, 0.55, [[0.3, wind, 'out']], [[0.46, strike, 'snap'], [0.66, { ...strike, z: 0.14, y: 0, lean: 0.5, sq: 0.06 }]]),
    strikeClips('shoot', 1.0, 0.8, [[0.28, inhale, 'out']], [[0.4, exhale, 'snap'], [0.78, { ...exhale, z: 0.07, shake: 0.3 }]])),
    fidgets: [
      clip(2.8, [[0, {}], [0.25, { hyaw: 0.7, hr: 0.15 }], [0.5, { hyaw: 0.7, hr: 0.15, blink: 0.6 }], [0.7, { hyaw: -0.6, hr: -0.1 }], [0.88, { hyaw: -0.6 }], [1, {}]]),
      clip(1.4, [[0, {}], [0.2, { aux2: 1, tLift: 1, wag: 1.5, wide: 0.7, sq: -0.05 }], [0.6, { aux2: 0.8, tLift: 1, wag: 1.5, wide: 0.7 }], [0.8, { sq: 0.06 }], [1, {}]]),
      clip(3.0, [[0, {}], [0.3, { lean: 0.35, blink: 1, roll: 0.08 }], [0.7, { lean: 0.45, blink: 1, roll: 0.1 }], [0.78, { lean: -0.2, wide: 1, y: 0.06 }, 'out'], [0.88, { wide: 0.6 }], [1, {}]]),
    ],
  },
});
