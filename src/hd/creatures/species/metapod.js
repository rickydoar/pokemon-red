import * as THREE from 'three';
import { creature, clip } from '../kit/index.js';
import { clamp, lerp, smooth } from '../../../core.js';
import { f, v2, norm, project, LIB, Spring, strikeClips, clipSet, ground, turnAbout, once, Geo, extendSkin, curve, polyD, polyG, BUMP } from '../families/caterpie.js';

// Silhouette rails in (z, y), from the crest tip to the tail tip. Pairs share a parameter.
const FRONT = [[0.09, 1.0], [0.15, 0.955], [0.188, 0.89], [0.225, 0.815], [0.275, 0.745], [0.33, 0.68], [0.368, 0.605], [0.38, 0.525], [0.36, 0.455], [0.3, 0.41], [0.255, 0.35], [0.21, 0.27], [0.15, 0.185], [0.07, 0.105], [-0.03, 0.042], [-0.15, 0.008], [-0.29, 0.0], [-0.43, 0.018], [-0.55, 0.06], [-0.65, 0.12]];
const BACK = [[0.08, 1.0], [0.062, 0.945], [0.042, 0.89], [0.018, 0.835], [-0.012, 0.78], [-0.048, 0.728], [-0.085, 0.675], [-0.118, 0.62], [-0.145, 0.565], [-0.168, 0.51], [-0.19, 0.455], [-0.218, 0.4], [-0.252, 0.345], [-0.292, 0.295], [-0.338, 0.25], [-0.395, 0.21], [-0.455, 0.18], [-0.52, 0.155], [-0.585, 0.136], [-0.65, 0.12]];
const rail = (pts) => new THREE.CatmullRomCurve3(pts.map(([z, y]) => new THREE.Vector3(0, y, z)), false, 'centripetal');
const RF = rail(FRONT), RB = rail(BACK);
const W = curve([[0, 0.008], [0.05, 0.052], [0.11, 0.1], [0.18, 0.158], [0.26, 0.202], [0.36, 0.222], [0.46, 0.216], [0.56, 0.198], [0.66, 0.172], [0.76, 0.14], [0.85, 0.108], [0.93, 0.07], [0.98, 0.03], [1, 0.005]]);
const KEEL = curve([[0, 0.6], [0.15, 0.45], [0.3, 0.55], [0.42, 0.55], [0.56, 0.4], [0.7, 0.2], [1, 0.1]]);
const BOX = curve([[0, 0.8], [0.12, 0.8], [0.2, 0.65], [0.28, 1], [0.48, 1], [0.6, 0.75], [0.72, 0.45], [0.86, 0.1], [1, 0]]);
const TS = 0.39;
const THORN = (s) => (s < TS ? Math.pow(clamp((s - 0.06) / (TS - 0.06), 0, 1), 1.5) : Math.pow(1 - clamp((s - TS) / 0.12, 0, 1), 1.8));

// Faceted half-section [c, x]: a prow, a broad cheek and a tapering back.
const FACET = [[0, 0], [0.14, 0.6], [0.36, 0.96], [0.55, 1], [0.78, 0.68], [1, 0]];
const facet = (c) => { for (let i = 1; i < FACET.length; i++) if (c <= FACET[i][0]) { const [c0, x0] = FACET[i - 1], [c1, x1] = FACET[i]; return lerp(x0, x1, (c - c0) / (c1 - c0)); } return 0; };

function section(ay, az, by, bz, w, keel, box, thorn, c) {
  const sn = Math.sqrt(Math.max(0, 1 - (2 * c - 1) ** 2));
  let x = lerp(sn, facet(c), box * 0.8 * (1 - smooth(0.4, 0.85, c)));
  x *= 1 - keel * 0.55 * smooth(0.5, 1.0, c);
  const q = clamp((c - 0.45) / 0.55, 0, 1), t = thorn * Math.pow(q, 1.7);
  x *= 1 - 0.25 * thorn * q;
  return [x * w, lerp(ay, by, c) + t * 0.05, lerp(az, bz, c) - t * 0.21];
}

// Tabulate each section by arc length so that `a` is even around the body.
const NS = 240, NA = 64, NC = 128;
let TAB, PL, EYE, EYE_N;
function tabulate() {
  TAB = new Float32Array((NS + 1) * (NA + 1) * 3);
  for (let i = 0; i <= NS; i++) {
    const s = i / NS, A = RF.getPoint(s), B = RB.getPoint(s), args = [A.y, A.z, B.y, B.z, W(s), KEEL(s), BOX(s), THORN(s)];
    const flat = [...args.slice(0, 7), 0], P = [], C = [], L = [0];
    for (let j = 0; j <= NC; j++) { C.push((1 - Math.cos((Math.PI * j) / NC)) / 2); P.push(section(...flat, C[j])); if (j) L.push(L[j - 1] + Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1], P[j][2] - P[j - 1][2])); }
    let j = 0;
    for (let k = 0; k <= NA; k++) {
      const l = (L[NC] * k) / NA; while (j < NC - 1 && L[j + 1] < l) j++;
      const t = clamp((l - L[j]) / Math.max(1e-9, L[j + 1] - L[j]), 0, 1);
      TAB.set(section(...args, lerp(C[j], C[j + 1], t)), (i * (NA + 1) + k) * 3);
    }
  }
}
function surf(s, a) {
  const x = clamp(s, 0, 1) * NS, y = clamp(a, 0, 1) * NA, i = Math.min(NS - 1, Math.floor(x)), j = Math.min(NA - 1, Math.floor(y)), u = x - i, v = y - j;
  const o = (i * (NA + 1) + j) * 3, o2 = o + (NA + 1) * 3, r = [0, 0, 0];
  for (let m = 0; m < 3; m++) r[m] = lerp(lerp(TAB[o + m], TAB[o + 3 + m], v), lerp(TAB[o2 + m], TAB[o2 + 3 + m], v), u);
  return r;
}
const mid = (s) => { const A = surf(s, 0), B = surf(s, 1); return [0, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2]; };
function nrm(s, a) {
  const e = 0.006, A = surf(s, Math.max(0, a - e)), B = surf(s, Math.min(1, a + e)), C = surf(Math.max(0, s - e), a), D = surf(Math.min(1, s + e), a);
  const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [D[0] - C[0], D[1] - C[1], D[2] - C[2]];
  const n = norm([v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]]);
  return a < 1e-4 || a > 1 - 1e-4 ? norm([0, n[1], n[2]]) : n;
}
const lift = (s, a, h) => { const p = surf(s, a), n = nrm(s, a); return [Math.max(0, p[0] + n[0] * h), p[1] + n[1] * h, p[2] + n[2] * h]; };

// Plate space: x around from the front midline, y along the body.
const KA = 0.8, KS = 1.5;
const U = (pts) => pts.map(([a, s]) => [a * KA, s * KS]);
const n0 = [0, 0.195], n1 = [0.095, 0.25], n2 = [0, 0.305];
const c1 = [0.2, 0.28], c2 = [0.44, 0.36], c3 = [0.42, 0.5], c4 = [0.2, 0.455], c5 = [0, 0.48];
const T0 = 0.73, TN = 0.065;
const k1 = [0.33, 0.63], k2 = [0.27, T0];
// Interior points that keep an edge straight when seen from the side.
function straight(p, q, n = 6) {
  const A = surf(p[1], p[0]), B = surf(q[1], q[0]), out = [];
  for (let i = 1; i < n; i++) {
    const s = lerp(p[1], q[1], i / n); let best = p[0], bd = 1e9;
    for (let a = Math.min(p[0], q[0]) - 0.1; a < Math.max(p[0], q[0]) + 0.1; a += 0.004) {
      const P = surf(s, a), d = Math.abs((P[2] - A[2]) * (B[1] - A[1]) - (P[1] - A[1]) * (B[2] - A[2]));
      if (d < bd) { bd = d; best = a; }
    }
    out.push([best, s]);
  }
  return out;
}
const arc = (pts) => new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(16).map((p) => [p.x, p.y]);
// h: height, b: bevel width, d: dome, r: reach of the dome.
const plates = () => [
  { n: 'nose', p: U([[-0.2, n0[1]], n0, n1, n2, [-0.2, n2[1]]]), h: 0.01, b: 0.03, d: 0.024, r: 0.06, tint: 1.08 },
  { n: 'chest', p: U([[-0.2, n2[1]], n2, [0.0475, 0.2775], c1, c4, c5, [-0.2, c5[1]]]), h: 0.014, b: 0.036, d: 0.02, r: 0.1, tint: 1.05 },
  { n: 'cheek', p: U([c1, c2, ...straight(c2, c3), c3, c4]), h: 0.018, b: 0.036, d: 0.03, r: 0.1, tint: 1.0 },
  { n: 'keel', p: U([[-0.2, c5[1]], c5, c4, c3, k1, k2, [-0.2, T0]]), h: 0.01, b: 0.04, d: 0.018, r: 0.12, tint: 0.97 },
  { n: 'wing', p: U([...arc([c2, [0.53, 0.41], [0.61, 0.5], [0.66, 0.6], [0.66, 0.67], [0.61, 0.718], [0.5, T0]]), k2, k1, c3, ...straight(c3, c2)]), h: 0.006, b: 0.06, d: 0.012, r: 0.12, tint: 0.96 },
];
const EYE_S = 0.212, EYE_A = 0.34;

function relief(a, s) {
  const x = a * KA, y = s * KS; let h = 0;
  if (s > 0.18 && s < T0 + 0.02) for (const P of PL) {
    const d = -polyD(x, y, P.p); if (d < -0.02) continue;
    const t = smooth(-0.02, P.b * 1.3, d), u = clamp(d / P.r, 0, 1);
    h = Math.max(h, P.h * t + P.d * u * (1.6 - 0.6 * u));
  }
  if (s > T0 - 0.02) {
    const k = (s - T0) / TN, fr = k - Math.floor(k);
    h = Math.max(h, 0.009 * smooth(0, 0.7, fr) * (1 - smooth(0.7, 1, fr)) * smooth(T0 - 0.005, T0 + 0.015, s) * (1 - smooth(T0 + TN * 2.9, T0 + TN * 3.3, s)));
  }
  const bx = (a - EYE_A - 0.005) * KA, by = (s - EYE_S + 0.026) * KS;
  h += 0.018 * Math.exp(-(bx * bx) / 0.008 - (by * by) / 0.0016);
  return h;
}
// Every species module loads at startup, so this work waits until Metapod is needed.
function init() {
  if (TAB) return;
  tabulate(); PL = plates(); EYE = surf(EYE_S, EYE_A); EYE_N = nrm(EYE_S, EYE_A);
}

// Rig: a stiff shell with a little give in the upper body and tail.
const RIG = [['top', 0.3], ['hips', 0.58], ['tail0', 0.77], ['tail1', 0.88]];
function weights(s) {
  if (s <= RIG[0][1]) return [['top', 1]];
  for (let i = 0; i < RIG.length - 1; i++) if (s < RIG[i + 1][1]) { const t = smooth(0.2, 0.8, (s - RIG[i][1]) / (RIG[i + 1][1] - RIG[i][1])); return [[RIG[i][0], 1 - t], [RIG[i + 1][0], t]]; }
  return [['tail1', 1]];
}

function build(g) {
  // Spend more of the grid on the plated front.
  const A = (u) => { const t = Math.abs(u * 2 - 1); return t * (0.7 + 0.3 * t); };
  g.grid(80, 140, (u, v) => { const a = A(u), s = v, p = lift(s, a, relief(a, s)); p[0] *= u < 0.5 ? -1 : 1; return p; },
    (u, v) => {
      const a = A(u), s = v, h = relief(a, s);
      let ao = 1 - 0.18 * (1 - smooth(0, 0.012, h)) * smooth(0.27, 0.32, s) * (1 - smooth(0.6, 0.72, a)) * (1 - smooth(T0, T0 + 0.02, s));
      if (s > T0) { const fr = ((s - T0) / TN) % 1; ao -= 0.14 * (1 - smooth(0, 0.35, fr)) * (1 - smooth(T0 + TN * 2.9, T0 + TN * 3.2, s)); }
      return { w: weights(s), face: true, ao, uv: [a * KA, s * KS, 0, 1] };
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
  const pitch = o.tilt + clamp(o.lean, -0.35, 0.7) * 0.55 + o.hp * 0.3 + br * 0.012 + hop * (0.12 + Math.cos(gait * 2) * 0.06) + Math.sin(t * 4) * 0.02 * bat * live;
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
  ground(ctx, 1 - smooth(0, 0.03, Math.max(0, o.y) + air * 0.11 * hop), -0.004);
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
  base: { c: 0x9ccf5c, c2: 0x6aaa4c, lo: 0.0, hi: 0.85 },
  colors: { deep: 0x3e7038, lite: 0xc8e68c },
  shiny: { base: { c: 0xf59a62, c2: 0xdc6e48 }, deep: 0x8a3a2c, lite: 0xffc890 },
  line: 0x2a3a20, ao: 0xa0b0b8, glow: 0xe0ffd0,
  shade: { spec: 0.03, gloss: 20, rim: 0.5 },
  mouthAt: [0, 0.6, 0.39], mouthBone: 'top',
  build(S) {
    init();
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
  get glslHead() { init(); return LIB + 'float gH = 0.; uniform float uSheen;\n' + PL.map((P) => polyG('pl_' + P.n, P.p)).join(''); },
  get glsl() { init(); return /* glsl */`{
  vec2 m = vK.xy; float seam = 1., rim = 0.;
  ${PL.map((P) => `{ float d = pl_${P.n}(m); float sd = abs(d)${P.n === 'wing' ? ` + .0012*(1.-smoothstep(${f(0.36 * KS)}, ${f(0.5 * KS)}, m.y))*step(${f(0.445 * KA)}, m.x)` : ''};
    seam = min(seam, sd); { float t = clamp(-d/.025, 0., 1.), u = clamp(-d/${f(P.r)}, 0., 1.); gH = max(gH, ${f(P.h * 0.5)}*t*(2.-t) + ${f(P.d * 0.6)}*u*(1.6-.6*u)); } rim = max(rim, (1.-smoothstep(.004,.022,-d))*step(d,0.));
    col *= mix(1., ${f(P.tint)}, kFill(d)); }`).join('\n  ')}
  seam = min(seam, ${seg(c1, [0.31, 0.228])});
  seam = min(seam, ${seg([0, 0.31], [0, 0.48])} + .001);
  // Diagonal ridge across the cheek plate.
  float rg = ${seg(c1, c3)};
  gH += .012*max(0., 1.-rg/.09)*smoothstep(0., .04, -pl_cheek(m));
  float tk = (m.y/${f(KS)} - ${f(T0)})/${f(TN)};
  float inT = step(0., tk)*step(tk, 3.);
  float fr = fract(tk);
  float ts = abs(tk - clamp(floor(tk+.5), 0., 3.))*${f(TN * KS)};
  ts = min(ts, max(abs(m.x - ${f(0.45 * KA)} - .025*sin(fr*3.14159)), max(-tk, tk-3.)*${f(TN * KS)}));
  seam = min(seam, ts);
  gH += .005*smoothstep(0.,.75,fr)*(1.-smoothstep(.75,1.,fr))*inT;
  col *= 1. - .1*inT*(1.-smoothstep(0.,.5,fr));
  col = mix(col, uPal[2], rim*.12);
  col = mix(col, uPal[1], kFill(seam-.004)*.75);
  gH -= .002*(1.-smoothstep(0.,.012,seam));
  }`; },
  get glslFace() { init(); return /* glsl */`{
    ${project(EYE, EYE_N)}
    if (abs(ed) < .1 && length(e) < .16) {
      vec2 er = vec2(.074, .07)*(1.+uEye2.z*.08);
      float blink = uEye.x, angry = uEye.y, happy = smoothstep(.35,.6,uEye.z), hurt = smoothstep(.35,.6,uEye.w);
      float lid = clamp(max(blink, .55*(1.-uEye2.z*.9)), 0., 1.);
      float ux = clamp(e.x/er.x, -1.2, 1.2), bow = max(1.-ux*ux, 0.);
      float cy = -er.y*.45;
      float top = mix(er.y*1.05, cy, lid) + bow*er.y*mix(.1,-.1,smoothstep(.6,1.,lid)) - angry*er.y*(.05 - .4*ux)*(1.-blink);
      float bot = mix(-er.y*1.3, cy, smoothstep(.7,1.,lid)) - bow*er.y*.1*smoothstep(.7,1.,lid);
      float shape = cEll(e, er);
      float vis = 1.-max(happy,hurt);
      float bd = cEll(e - vec2(0., .006), er*vec2(1.06, 1.08));
      float brow = max(bd, top - e.y);
      col = mix(col, col*.88, kFill(brow)*vis);
      col = mix(col, uPal[1], kFill(abs(bd)-.0026)*smoothstep(.005,.03,e.y-top)*.45*vis);
      float ap = max(shape, max(e.y-top, bot-e.y));
      float open = vis*(1.-smoothstep(.88,1.,lid));
      col = mix(col, vec3(.03,.04,.03), kFill(ap-.004)*open);
      float inside = kFill(ap)*open;
      vec3 ec = mix(vec3(.97,.98,1.), vec3(.62,.66,.78), smoothstep(-.022,-.004,e.y-top)*.7);
      vec2 pp = e - vec2(uEye2.x*side*.016, min(top, er.y*.5) - .014 + uEye2.y*.006);
      float pr = .028*(1.-uEye2.z*.25);
      ec = mix(ec, vec3(.02,.02,.03), kFill(length(pp)-pr));
      float gl = kFill(length(vec2(pp.x*side, pp.y)-vec2(.008,-.008))-.006);
      ec = mix(ec, vec3(1.), gl);
      col = mix(col, ec, inside); gEye = inside; gGlint = gl*inside;
      float lidL = kFill(max(abs(e.y-top)-.006, max(abs(e.x)-er.x*.98, mix(shape-.008, -1., smoothstep(.8,1.,lid)))))*vis;
      col = mix(col, vec3(.03,.04,.03), max(lidL, max(kFill(kHappy(e, er.x*.75, .009))*happy, kFill(kHurt(e, er.x*.7, .009))*hurt)));
      gH *= 1.-kFill(shape-.01);
    }
  }`; },
  anim: {
    plan: 'hopper', hop: 0.06, cadence: 7, energy: 0.5, fall: 'none', pose,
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
