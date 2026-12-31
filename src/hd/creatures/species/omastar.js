import * as THREE from 'three';
import { fossil, channels, Spring, Limb, turn, probes, ground, modelMatrix, chainW, Field, gauss, clamp, lerp, smooth, TAU, f5, v3 } from '../families/fossils.js';
import { horn, fastOf } from '../families/kabutops.js';

// Omastar: Omanyte's coiled shell grown heavy and spiked, over a body with a cross-split beak
// and ten tentacles. Baked by tools/bake/kabutops.mjs.

// ---------------------------------------------------------------- shell spiral
// t counts turns from the reference angle A0, going from +Z up over the top.
const C = [0, 0.575, -0.10];
const A0 = -1.0;
const R0 = 0.45;
const ang = (t) => A0 + t * TAU;
const SA = 0.262, SG = 0.55, SH = 0.12;
const seam = (s) => SA * Math.exp(-SG * s - SH * s * s);
const rout = (t) => R0 * (1 - 0.22 * t);
const SEG = 12, SEG0 = 0.165, NSEG = 8, SEG1 = SEG0 + NSEG / SEG;
const TEND = 1.1;
const XS = (s) => 0.158 - 0.010 * (s < 1.5 ? s : 1.5 + 0.5 * (1 - Math.exp(-(s - 1.5) * 2)));
const HW = 0.262;

// ---------------------------------------------------------------- body layout
const EYE = [0.122, 0.372, 0.338], EYER = [0.080, 0.084, 0.064];
const EYEN = new THREE.Vector3(0.28, 0.08, 1).normalize();
const EYEX = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), EYEN).normalize();
const EYEY = new THREE.Vector3().crossVectors(EYEN, EYEX);
const BEAK = [0, 0.215, 0.335], BEAKR = [0.142, 0.122, 0.105];
const BODY = [0, 0.235, 0.12], BODYR = [0.23, 0.155, 0.23];

// One band of the inner coil; s is the seam on its outer edge, f runs from inner to outer edge.
function coil(s, f) {
  const ro = seam(s), ri = seam(s + 1), th = ro - ri;
  const amp = 0.026 * smooth(0.035, 0.095, th);
  return [ri + th * f, lerp(XS(s + 1), XS(s), f) + amp * Math.sin(Math.PI * f) ** 0.7, amp];
}
const coilAO = (f, amp) => 1 - 0.38 * (1 - smooth(0, 0.3, Math.min(f, 1 - f))) * (amp / 0.026);
const tailK = (t) => smooth(0.80, 1.0, t);

function outerProf(t, f) {
  const ri = seam(t), ro = rout(t);
  const th = ro - ri, xi = XS(t) - 0.004;
  const hw = HW - 0.045 * Math.max(t - 0.1, 0);
  const fs = 0.24, rs = 0.22;
  let r, x;
  if (f < fs) { const k = f / fs; r = ri + th * rs * k; x = xi + (hw - xi) * Math.sin(k * Math.PI / 2) ** 0.75; }
  else { const b = ((f - fs) / (1 - fs)) * Math.PI / 2; r = ri + th * (rs + (1 - rs) * Math.sin(b) ** 0.9); x = hw * Math.max(0, Math.cos(b)) ** 0.8; }
  // the last stretch of the whorl flows into the inner coil, keeping a narrow rim that tucks under the aperture
  const k = tailK(t);
  if (k > 0) {
    let cr, cx; const fc = 0.6;
    if (f <= fc) [cr, cx] = coil(t - 1, f / fc);
    else {
      const g = (f - fc) / (1 - fc), r0 = seam(t - 1), r1 = lerp(ro, r0 + 0.03, smooth(1.0, 1.1, t));
      const b = g * Math.PI / 2;
      cr = r0 + (r1 - r0) * Math.sin(b); cx = XS(t - 1) * Math.max(0, Math.cos(b)) ** 0.8;
    }
    r = lerp(r, cr, k); x = lerp(x, cx, k);
  }
  return [r, x];
}
const segAmt = (t) => smooth(SEG0 - 0.04, SEG0 - 0.01, t) * (1 - smooth(SEG1, SEG1 + 0.03, t));
const P3 = (x, r, a) => [x, C[1] + Math.sin(a) * r, C[2] + Math.cos(a) * r];

function buildShell(G) {
  // ---- core coil
  const NB = [7, 5, 2];
  const cols = [[9, 0]];
  for (let k = NB.length - 1; k >= 0; k--) for (let i = 0; i < NB[k]; i++) cols.push([k, i / NB[k]]);
  cols.push([0, 1], [-1, 0.5], [-1, 1]);
  const nc = cols.length;
  G.grid(2 * (nc - 1), 36, (u, v, i) => {
    const t = v, side = i < nc ? 1 : -1, [k, f] = cols[i < nc ? i : 2 * (nc - 1) - i];
    let r, x, ao = 1;
    if (k === 9) { r = 0; x = XS(3); }
    else if (k < 0) { r = seam(t) + 0.03 * f; x = XS(t) * (f < 1 ? 0.75 : 0); ao = coilAO(1, 0.026); }
    else { let amp; [r, x, amp] = coil(t + k, f); ao = coilAO(f, amp); }
    return { p: P3(x * side, r, ang(t)), ao, ln: 0, d: [0, 1, 0, 0] };
  }, { w: 'shell', part: 0, flip: true });

  // ---- outer whorl with lip and cavity
  // section samples, spaced evenly around the whorl so the lip stays smooth
  const FS = [0, 0.07, 0.15, 0.24, 0.33, 0.42, 0.51, 0.60, 0.69, 0.77, 0.84, 0.90, 0.955, 1];
  const loop = [{ f: 0, side: 0, under: 1 }, { f: 0, side: 1, under: 0.5 }];
  for (const f of FS) loop.push({ f, side: 1, under: 0 });
  for (let i = FS.length - 2; i >= 0; i--) loop.push({ f: FS[i], side: -1, under: 0 });
  loop.push({ f: 0, side: -1, under: 0.5 });

  const rows = [];
  for (let i = 4; i >= 1; i--) rows.push({ kind: 2, k: i / 4 });
  for (let i = 5; i >= 1; i--) rows.push({ kind: 1, k: i / 5 });
  const TF = 0.30; // beyond this the whorl is undisturbed
  const ts = [];
  for (let t = 0; t < SEG0 - 0.02; t += 0.024) ts.push(t);
  for (let g = 0; g <= NSEG; g++) for (const o of [-0.13, 0, 0.13, 0.5]) { if (g === NSEG && o > 0.2) continue; ts.push(SEG0 + (g + o) / SEG); }
  for (let t = ts[ts.length - 1] + 0.022; t < TEND - 0.005; t += 0.022) ts.push(t);
  ts.push(TEND);
  for (const t of ts) rows.push({ kind: 0, t });
  for (let i = 1; i <= 3; i++) rows.push({ kind: 3, k: i / 3 });

  // Where the lip ends for each point around the section: high over the eyes, low on the flanks.
  const lipT = (L) => {
    const [, x] = outerProf(0.1, L.f), q = L.under ? 1.1 : 1 - L.f, ax = x / HW;
    const fr = 1 - smooth(0.45, 0.8, q);
    return 0.088 * (1 - smooth(0.3, 1.05, q) ** 1.1) + fr * (0.018 * gauss(ax - 0.46, 0.30) - 0.030 * gauss(ax, 0.24));
  };
  for (const L of loop) L.t0 = lipT(L);

  G.grid(loop.length, rows.length - 1, (u, v, i, j) => {
    const L = loop[i], R = rows[j];
    // rows near the lip are sheared to follow its outline; grooves keep their true angle
    const tn = R.kind === 3 ? TEND : R.kind ? 0 : R.t;
    const shear = L.t0 * (1 - smooth(0, TF, tn));
    let t = tn + shear;
    let [r, x] = outerProf(t, L.f);
    const ri = outerProf(t, 0)[0], ro = outerProf(t, 1)[0], th = ro - ri;
    const fl = 1 - smooth(0, 0.2, tn);
    if (L.under) { r = ri - 0.02 - 0.03 * L.under - 0.07 * fl * L.under; x = x * (1 - L.under) * (0.95 + 0.1 * fl); }
    const mid = ri + th * 0.3 - 0.03 * fl;
    x *= 1 + 0.12 * fl; if (!L.under) { r += 0.02 * fl * smooth(0.2, 1, L.f); x -= 0.01 * smooth(1.0, 1.05, t); }
    let nr = (r - mid) / Math.max(th * 0.7, 0.02), nx = x / HW; const nl = Math.hypot(nr, nx) || 1; nr /= nl; nx /= nl;
    let inside = 0, ao = 1;
    const g = (t - SEG0) * SEG;
    if (R.kind === 0) {
      const gd = Math.abs(g - Math.round(g)) / SEG * TAU * r;
      const on = segAmt(t) * smooth(0.0, 0.25, L.f) * (L.under ? 0 : 1);
      const dent = (0.005 * gauss(gd, 0.018) - 0.005 * Math.sin(Math.PI * (g - Math.floor(g))) * smooth(0.1, 0.45, L.f)) * on;
      r -= nr * dent; x -= nx * dent;
      ao = (0.6 + 0.4 * smooth(0, 0.22, L.f)) * (1 - 0.15 * gauss(gd, 0.02) * on);
      ao = lerp(ao, coilAO(Math.min(1, L.f / 0.6), 0.026), tailK(t));
    } else if (R.kind === 3) {
      const b = (R.k * Math.PI) / 2, sc = Math.cos(b);
      r = mid + (r - mid) * sc; x *= sc; t += (Math.sin(b) * 0.03) / (TAU * mid);
    } else {
      const wall = 0.036;
      if (R.kind === 1) {
        const b = R.k * Math.PI, inset = wall * 0.5 * (1 - Math.cos(b));
        r -= nr * inset; x -= nx * inset;
        t -= (Math.sin(b) * wall * 0.55) / (TAU * Math.max(r, 0.2));
        inside = smooth(0.5, 1, R.k);
      } else {
        const sc = 1 - 0.85 * R.k ** 1.6;
        r = mid + (r - nr * wall - mid) * sc; x = (x - nx * wall) * sc;
        t = lerp(t, TF, R.k * 0.9);
        inside = 1;
      }
    }
    const ln = R.kind === 0 || R.kind === 3 ? (L.under ? 0 : 1 - tailK(t) * (1 - smooth(0.55, 0.75, L.f))) : 1;
    return { p: P3(x * L.side, r, ang(t)), ao, ln, d: [inside, 0, L.under ? 0 : L.f, R.kind === 0 || R.kind === 3 ? tailK(t) : 0] };
  }, { wrap: true, w: 'shell', part: 0, flip: true });
}

// Conical spikes down the crest of the whorl, one per chamber, leaning toward the aperture.
const SPIKES = [[0.128, 0.075, 0.052], [SEG0 + 0.5 / SEG, 0.12, 0.068], [SEG0 + 1.5 / SEG, 0.135, 0.072], [SEG0 + 2.5 / SEG, 0.13, 0.070], [SEG0 + 3.5 / SEG, 0.115, 0.064], [SEG0 + 4.5 / SEG, 0.095, 0.056], [SEG0 + 5.5 / SEG, 0.07, 0.046]];
function buildSpikes(G) {
  for (const [t, len, r] of SPIKES) {
    const a = ang(t), ro = rout(t) + (t < SEG0 ? 0.012 : 0);
    const R = new THREE.Vector3(0, Math.sin(a), Math.cos(a)), T = new THREE.Vector3(0, Math.cos(a), -Math.sin(a));
    const base = new THREE.Vector3(...P3(0, ro - 0.035, a));
    const dir = R.clone().addScaledVector(T, -0.22).normalize();
    horn(G, base, dir, T.clone().negate(), len + 0.035, r, { w: 'shell', part: 0, nu: 14, nv: 7, hook: 0.08, flare: 0.3, pow: 1.25, d: (k) => [0, 0, 1, 0, 0.05 + 0.95 * k] });
  }
}

// ---------------------------------------------------------------- tentacles
// A thin trailing tentacle: out from the body, along the ground, then curling up at the tip.
function trail(a, len, sweep, w, lift) {
  const o = [Math.sin(a) * 0.12, 0.12 + Math.cos(a) * 0.10];
  const P = (k, y, s) => { const b = a + sweep * s; return [o[0] + Math.sin(b) * len * k, y, o[1] + Math.cos(b) * len * k]; };
  return { w, h: w * 0.8, pts: [P(-0.3, 0.24, 0), P(0.25, 0.18, 0), P(0.55, 0.10, 0.15), P(0.8, 0.045, 0.4), P(1.0, 0.04 + lift * 0.25, 0.7), P(1.12, 0.04 + lift, 1.0)] };
}
const TENTS = [
  { horn: true, w: 0.118, h: 0.088, pts: [[0.0, 0.25, 0.25], [0.13, 0.245, 0.265], [0.25, 0.27, 0.275], [0.33, 0.35, 0.27], [0.35, 0.46, 0.26], [0.335, 0.55, 0.255], [0.375, 0.62, 0.26]] },
  // stout front feet
  { foot: true, w: 0.12, h: 0.09, pts: [[0.02, 0.23, 0.21], [0.10, 0.175, 0.255], [0.165, 0.115, 0.295], [0.225, 0.072, 0.325], [0.275, 0.052, 0.345], [0.315, 0.045, 0.355]] },
  // raised rear pair
  { horn: true, thin: true, w: 0.052, h: 0.047, pts: [[0.08, 0.24, 0.06], [0.22, 0.23, 0.05], [0.36, 0.26, 0.03], [0.45, 0.36, 0.02], [0.465, 0.48, 0.04], [0.50, 0.57, 0.07], [0.555, 0.60, 0.09]] },
  trail(1.25, 0.35, 0.35, 0.054, 0.10),
  trail(1.95, 0.33, 0.3, 0.052, 0.07),
];
for (const T of TENTS) {
  T.c = new THREE.CatmullRomCurve3(T.pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  T.j = T.horn ? [0.34, 0.5, 0.66, 0.83] : [0.28, 0.46, 0.64, 0.82];
  T.jp = T.j.map((t) => T.c.getPointAt(t).toArray());
  T.tip = T.c.getPointAt(1).toArray();
}
const tname = (i, j) => `t${i}_${j}L`;

function buildBody(G) {
  const F = new Field({ between: 0.01, soft: 0.024 });
  const core = (p) => ({ w: 'head', d: [0, 0.5, 0, 0, smooth(0.38, 0.45, p[1]) * smooth(0.24, 0.14, p[2])], ao: 1 - 0.3 * smooth(0.05, -0.15, p[2]) });
  F.ball(BODY, BODYR, { at: (h, p) => core(p) });
  F.ball([0, 0.35, 0.05], [0.16, 0.13, 0.18], { at: (h, p) => core(p) });
  F.ball([0, 0.35, 0.275], [0.14, 0.10, 0.085], { at: (h, p) => core(p) });
  F.ball([0, 0.215, 0.265], [0.165, 0.13, 0.10], { at: (h, p) => core(p) });
  for (const [s, sg] of [['L', 1], ['R', -1]]) TENTS.forEach((T, i) => {
    const bones = ['head', ...T.j.map((_, j) => tname(i, j).replace(/L$/, s))];
    const pts = T.pts.map((p) => [p[0] * sg, p[1], p[2]]);
    const prof = T.thin ? (t) => 1.15 - 0.8 * clamp((t - 0.15) / 0.85, 0, 1) ** 1.2
      : T.horn ? (t) => 1 - 0.86 * clamp((t - 0.3) / 0.7, 0, 1) ** 1.1
      : T.foot ? (t) => (0.85 + 0.15 * smooth(0.1, 0.35, t)) * (1 - 0.62 * clamp((t - 0.4) / 0.6, 0, 1) ** 1.5)
      : (t) => 1.25 - 0.9 * clamp((t - 0.2) / 0.8, 0, 1) ** 1.1;
    const thick = (T.horn && !T.thin) || T.foot;
    F.tube(pts, {
      limb: !(T.horn && !T.thin), k: 0.05, kAt: (t) => 0.055 * (1 - smooth(0.35, 0.65, t)) + 0.008,
      up: T.horn ? [0, 0, 1] : [0, 1, 0],
      w: (t) => T.w * prof(t), h: (t) => T.h * (T.horn ? 0.06 + 0.94 * prof(t) ** 1.1 : 0.3 + 0.7 * prof(t)),
      at: ({ t, sv }) => ({
        w: chainW(bones, T.j, t, T.horn ? 0.08 : 0.11), ln: T.horn ? 1 : smooth(0.3, 0.55, t),
        d: [T.horn ? smooth(0.3, 1, t) : t, T.horn ? 0.5 : sv * 0.5 + 0.5, T.horn ? 1 : 0, i / 4],
        ao: thick ? 1 : 0.9 + 0.1 * smooth(0.2, 0.5, t),
      }),
    });
  });
  G.field(F, { lo: [-0.66, -0.03, -0.36], hi: [0.66, 0.70, 0.52], res: 0.006, tris: 5800, part: 0.5 });
  G.blob([0, 0.405, 0.232], [0.225, 0.11, 0.11], { nu: 16, nv: 10, w: 'head', part: 0.5, d: [0, 0.5, 0, 0, 1] });
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(EYEX, EYEY, EYEN));
  G.both(() => G.blob(EYE, EYER, { nu: 24, nv: 14, q, w: 'eyeL', part: 1 }));
  G.blob(BEAK, BEAKR, { nu: 28, nv: 18, w: 'beak', part: 1, d: [1] });
}

// ---------------------------------------------------------------- shading
const GLSL_HEAD = /* glsl */`
const vec3 SC = ${v3(C)}, BEAK = ${v3(BEAK)}, BEAKR = ${v3(BEAKR)};
const vec3 EYE = ${v3(EYE)}, EN = ${v3(EYEN.toArray())}, EX = ${v3(EYEX.toArray())}, EY = ${v3(EYEY.toArray())};
float seamR(float s){ return ${f5(SA)}*exp(-${f5(SG)}*s-${f5(SH)}*s*s); }
float eAA(float d){ float w = clamp(fwidth(d), .004, .2)*.8; return 1.-smoothstep(-w, w, d); }
`;
const GLSL = /* glsl */`
vec3 N0 = normalize(vBN);
if (vAux.z < .25) {
  vec2 d = vec2(p.z-SC.z, p.y-SC.y); float r = max(length(d), 1e-4);
  float t = fract((atan(d.y, d.x) - (${f5(A0)}))/6.2831853);
  col = mix(uPal[1], uPal[0], smoothstep(.15,.85,p.y));
  float spk = step(.02, vP1.x);
  float nz = texture2D(uNoise, d*1.1+vec2(p.x*.8, 0.)).r;
  col *= .965+.06*nz;
  float line = 0.;
  vec2 rad = d/r, tan2 = vec2(-rad.y, rad.x);
  if (vP0.y > .5 || vP0.w > .01) {
    float best = 1., sg = 1.;
    for (int k=-1;k<5;k++){
      float s=t+float(k); if (s<-.3) continue;
      float e=r-seamR(s), tp = smoothstep(2.75,2.35,s)*smoothstep(-.12,.0,s);
      float ee = abs(e)+(1.-tp)*.05;
      if (ee<best){ best=ee; sg=sign(e); }
    }
    col = mix(col, col*vec3(.86,.80,.80), 1.-smoothstep(0.,.035,best));
    line = fAA(best-.0040);
    float b = (1.-smoothstep(0.,.03,best))*sg*.5;
    gBump = vec3(0., rad.y, rad.x)*b;
  }
  if (vP0.y < .5 && spk < .5) {
    float gg = (t-${f5(SEG0)})*${f5(SEG)};
    float gi = clamp(floor(gg+.5), 0., ${f5(NSEG)});
    float g = gg-gi;
    float gd = abs(g)/${f5(SEG)}*6.2831853*r;
    float fade = smoothstep(.0,.10,vP0.z);
    col = mix(col, col*vec3(.88,.83,.82), (1.-smoothstep(0.,.04,gd))*fade);
    line = max(line, fAA(gd-.0036*fade)*step(.05,fade));
    float b = (1.-smoothstep(0.,.03,gd))*sign(g)*.35*fade;
    gBump += vec3(0., tan2.y, tan2.x)*b;
  }
  col = mix(col, mix(uPal[1]*.92, uPal[0]*1.04, smoothstep(.15,.7,vP1.x)), spk);
  col = mix(col, uPal[2], line*.88);
  gGloss = .4*(1.-line); gGlossP = 26.; gSheen = .8*(1.-line);
  // a band of light that sweeps the shell when guarding or charging
  if (uFx.x > 0.) {
    float w = mix(-.6,.7,fract(uFx.y));
    float s = d.x*.7+d.y*.7+p.x*.4;
    gEmit += uGlowC*(fG(s-w,.06)+.5*fG(s-w+.14,.02))*uFx.x*.7;
  }
  gEmit += uGlowC*line*uFace.z*.8;
  float ins = smoothstep(.3,.7,vP0.x);
  col = mix(col, uPal[3], ins); gGloss*=1.-ins; gSheen*=1.-ins; gIn = ins*.85; gEmit*=1.-ins; gBump*=1.-ins;
} else if (vAux.z < .75) {
  float tt = vP0.x, under = 1.-vP0.y;
  col = mix(uPal[4], uPal[5], .6*smoothstep(.35,-.9,N0.y));
  col = mix(col, uPal[5], .35*smoothstep(.55,.95,under)*step(.01,tt)*(1.-vP0.z));
  col = mix(col, uPal[6], .45*smoothstep(.45,1.,tt));
  // blush under the eyes
  vec2 bq = vec2(q.x-.20, q.y-.29);
  float bl = (1.-smoothstep(.0,.06,length(bq*vec2(.8,1.5))))*smoothstep(.2,.28,p.z);
  col = mix(col, vec3(1.,.35,.45), bl*.55*uFace.y);
  gGloss=.16; gGlossP=30.; gSheen=.45;
  float dk = smoothstep(.2,.8,vP1.x);
  col = mix(col, uPal[3], dk); gGloss*=1.-dk; gSheen*=1.-dk; gIn = dk*.85;
} else if (vP0.x > .5) {
  // four-part beak split by a cross
  vec3 bd = (p - BEAK)/BEAKR;
  vec2 b = bd.xy;
  float op = clamp(uFace.x, 0., 1.3);
  float r = length(b);
  float taper = 1.-.45*smoothstep(.4,1.1,r);
  float gx = (.12+.06*op)*taper, gy = (.11+.20*op)*taper;
  float gap = cSmin(abs(b.x)-gx, abs(b.y)-gy, .08);
  gap = max(gap, -.1-bd.z);
  float inM = eAA(gap);
  vec3 bc = mix(uPal[7]*.86, uPal[7], smoothstep(-.9,.5,b.y));
  bc = mix(bc, uPal[7]*vec3(.72,.64,.55), (1.-smoothstep(0.,.16,gap))*.6);
  vec3 mc = mix(vec3(.05,.012,.02), vec3(.42,.07,.09), smoothstep(.0,-.25,gap)*smoothstep(.1,.8,op)*smoothstep(.2,-.5,b.y));
  col = mix(bc, mc, inM);
  gIn = inM*.8; gGloss = .5*(1.-inM); gGlossP = 30.; gSheen = .6*(1.-inM);
} else {
  vec3 ed = q - EYE;
  vec2 e = vec2(dot(ed, EX)/${f5(EYER[0])}, dot(ed, EY)/${f5(EYER[1])});
  float fz = dot(ed, EN)/${f5(EYER[2])};
  float blink=uEye.x, angry=uEye.y, happy=uEye.z, hurt=uEye.w, wide=uEye2.z, dizzy=uFx.z;
  float shut = step(.5,max(happy,hurt));
  vec3 ec = mix(uPal[7], vec3(1.,1.,.92), .35);
  float er = length(e);
  ec = mix(ec, uPal[7]*vec3(.85,.75,.6), smoothstep(.45,1.05,er+.25*smoothstep(.2,1.,e.y))*.7);
  vec2 look = vec2(-.16,-.04) + vec2(uEye2.x*side*.22, uEye2.y*.12);
  vec2 pc = e - look;
  vec2 pr = vec2(.23,.72)*(1.-.25*wide)*(1.-.2*angry*vec2(1.,0.));
  // slit pupil, pointed at both ends
  float py = clamp(abs(pc.y)/pr.y, 0., 1.2);
  float pd = max(abs(pc.x) - pr.x*pow(max(1.-py*py,0.),.7), abs(pc.y)-pr.y)*1.6;
  vec2 gp = vec2(pc.x*side, pc.y);
  vec3 pcol = vec3(.012,.012,.018);
  float glint = eAA(length((gp-vec2(.07,.36))*vec2(1.,.8))-.075);
  if (dizzy > .01) {
    vec2 z = e; float zr = length(z), za = atan(z.y, z.x);
    float sp = (zr*3.2 - za/6.2831853 + uFace.w*.8);
    float sd = abs(fract(sp)-.5)/3.2;
    float ink = eAA(sd-.05)*eAA(zr-.85);
    ec = mix(mix(ec, pcol, eAA(pd)), mix(ec, vec3(.02,.02,.04), ink), dizzy);
    glint *= 1.-dizzy;
  } else ec = mix(ec, pcol, eAA(pd));
  ec = mix(ec, vec3(1.), glint);
  float ux = clamp(e.x,-1.2,1.2), bow = max(1.-ux*ux,0.);
  float closeY = -.25;
  float bk = clamp(blink/.8, 0., 1.);
  float top = mix(1.25, closeY, bk) + bow*mix(.25,-.15,bk)*(1.-angry*.8);
  top = min(top, mix(1.15+.35*ux, .38+.55*ux, angry));
  float bot = mix(-1.25, closeY, bk) - bow*mix(.25,.15,bk) + angry*.25*(1.-bk);
  float ap = max(e.y-top, bot-e.y);
  float shutB = step(.78, blink);
  float vis = (1.-shut)*(1.-shutB)*step(-.2, fz);
  float open = eAA(ap)*vis;
  float lidEdge = eAA(abs(ap)-.07)*vis*smoothstep(.0,.3,fz);
  float front = smoothstep(-.1,.3,fz);
  float cl = eAA(max(abs(e.y-(closeY-.15*bow))-.085*(.4+.6*bow), abs(e.x)-.85))*shutB*(1.-shut);
  vec2 hp = e-vec2(0.,-.45);
  float hurtOn = step(.5,hurt);
  float hl = eAA(max(abs(length(hp)-.68)-.11, -hp.y+.12))*shut*(1.-hurtOn);
  float hd = min(cSeg(e, vec2(.55,.5), vec2(-.5,0.)), cSeg(e, vec2(.55,-.5), vec2(-.5,0.)))-.11;
  float ink = max(max(cl, hl), eAA(hd)*hurtOn)*front;
  vec3 lid = mix(uPal[4], uPal[5], .25*smoothstep(.5,-1.,e.y));
  col = mix(lid, uPal[8], max(lidEdge, ink));
  col = mix(col, ec, open);
  gEye = max(open*.85, ink*.6); gGlint = glint*open;
  gGloss = .2*(1.-open); gGlossP = 46.;
}
`;

// ---------------------------------------------------------------- animation
const K = channels({
  lift: 'y', fwd: 'z', shift: 'x', pitch: 'tilt', yaw: 'spin', crouch: 'hy',
  hide: 'aux', spread: 'aux2', curl: 'tCurl', reach: 'fold', trail: 'hz',
  horn: 'flap', hornF: 'bend', waveL: 'fyL', waveR: 'fyR',
  nod: 'ear', peek: 'bz', wiggle: 'fx', sheen: 'puff', dizzy: 'jaw', splay: 'by',
});
const hid = { hide: 1, crouch: 0.2, blink: 1 };
const wind = { mouth: 0.6, fwd: -0.08, crouch: 0.04, pitch: -0.22, nod: -0.1, spread: -0.3, curl: 0.6, horn: 0.5, hornF: -0.5, angry: 1, sq: 0.5 };
const strike = { mouth: 1.2, fwd: 0.18, lift: 0.04, pitch: 0.04, nod: 0.02, reach: 0.7, spread: 0.45, curl: -0.2, horn: -1.2, hornF: 0.2, angry: 1, sq: -0.4, peek: 0.8 };
const inhale = { mouth: 0.3, fwd: -0.06, crouch: 0.03, pitch: -0.25, nod: -0.12, spread: 0.5, curl: 0.5, horn: 0.6, hornF: -0.4, angry: 0.8, glow: 0.5, sq: 0.6, peek: -0.5 };
const exhale = { mouth: 1.3, fwd: 0.08, lift: 0.02, pitch: -0.12, nod: 0.05, spread: 0.9, trail: 0.6, curl: -0.2, horn: 0.3, hornF: -0.6, angry: 1, glow: 0.6, shake: 0.5, sq: -0.5, peek: 1, wiggle: 0.6 };
const hit = { mouth: 0.8, fwd: -0.1, pitch: -0.3, roll: 0.12, nod: -0.15, spread: 0.8, curl: -0.3, horn: -0.5, hornF: 0.4, hurt: 1, sq: 0.6, hide: 0.15 };
const cheer = { mouth: 0.6, lift: 0.16, pitch: -0.12, spread: 0.9, curl: 0.3, horn: 0.9, wiggle: 1.5, happy: 1, blush: 1, sq: -0.6 };
const land = { crouch: 0.03, spread: 0.1, splay: 0.5, horn: 0.2, wiggle: 1.2, happy: 1, blush: 1, sq: 0.8 };
const ko = { mouth: 0.4, down: 1, roll: 1.25, pitch: -0.25, yaw: 0.4, splay: 0.2, spread: 0.0, curl: 0.2, horn: -0.6, dizzy: 1, crouch: 0.25, hide: 0.3 };
const roar = { mouth: 1.2, lift: 0.03, pitch: -0.16, nod: -0.06, spread: 0.9, curl: 0.3, horn: 1, wiggle: 1.2, angry: 0.8, sq: -0.5, peek: 0.6 };

const guard = { hide: 0.5, crouch: 0.16, pitch: 0.08, angry: 0.9, blink: 0.2, sheen: 1 };

const clips = {
  intro: K.clip(1.3, [
    [0, { ...hid, roll: 0.25 }], [0.12, { ...hid, roll: -0.18 }], [0.22, { ...hid, roll: 0.08, hide: 0.9 }],
    [0.36, { lift: 0.16, pitch: -0.15, spread: 1, horn: 1, wide: 1, sq: -0.7, curl: 0.3 }, 'out'],
    [0.48, { crouch: 0.05, splay: 0.7, sq: 0.8, angry: 0.6, horn: 0.2 }, 'in'],
    [0.62, { ...roar, shake: 0.5 }, 'back'], [0.82, { ...roar, shake: 0.2 }], [1, {}],
  ]),
  attack: K.clip(0.75, [[0, {}], [0.3, wind, 'out'], [0.46, strike, 'snap'], [0.56, strike], [0.64, { ...strike, mouth: 0, fwd: 0.16, pitch: 0.12 }, 'snap'], [0.76, { ...strike, mouth: 0, fwd: 0.13, pitch: 0.1, curl: 0.5 }], [1, {}]]),
  shoot: K.clip(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, fwd: 0.05, shake: 0.3 }], [1, {}]]),
  charge: K.clip(1.1, [
    [0, {}], [0.25, { crouch: 0.04, pitch: 0.1, hide: 0.25, curl: 0.6, horn: 0.4, hornF: 0.3, angry: 1, glow: 0.4, shake: 0.4, sheen: 0.6 }, 'out'],
    [0.8, { lift: 0.08, pitch: -0.1, spread: 0.7, curl: 0.7, horn: 0.8, wiggle: 1, angry: 1, glow: 1, shake: 1, sheen: 1 }], [1, {}],
  ]),
  hit: K.clip(0.6, [[0, { ...hit, sq: 1 }], [0.2, hit, 'out'], [0.55, { fwd: -0.03, pitch: 0.1, hide: 0.2, angry: 0.6, blink: 0.4, curl: 0.5 }], [1, {}]], { scaled: true }),
  faint: K.clip(1.1, [
    [0, hit], [0.22, { ...hit, hurt: 0, dizzy: 1, roll: -0.2, pitch: -0.15 }, 'out'], [0.42, { dizzy: 1, roll: 0.25, horn: -0.5, spread: 0.2, lift: 0.02 }],
    [0.72, ko, 'in'], [0.84, { ...ko, roll: 1.08, crouch: 0.0, lift: 0.0 }, 'out'], [1, ko],
  ], { hold: true }),
  guard: K.clip(0.9, [
    [0, {}], [0.08, { wide: 1, spread: 0.4, lift: 0.02 }],
    [0.24, { ...guard, glow: 0.4 }, 'out'], [0.34, { ...guard, roll: 0.06, pitch: 0.06 }], [0.46, { ...guard, roll: -0.04 }],
    [0.76, { ...guard, sheen: 0.6 }], [1, {}],
  ]),
  happy: K.clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, { ...cheer, roll: 0.12 }, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, roll: -0.12 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: K.clip(1.2, [
    [0, {}], [0.18, { pitch: -0.18, roll: 0.12, waveL: 1, horn: 0.3, spread: 0.4, wiggle: 0.8, angry: 0.5, blink: 0.25 }, 'back'],
    [0.36, { pitch: -0.14, roll: -0.1, waveL: 0.4, waveR: 1, spread: 0.5, wiggle: 1, angry: 0.5, blink: 0.25, lift: 0.03 }],
    [0.54, { pitch: -0.18, roll: 0.12, waveL: 1, waveR: 0.3, spread: 0.4, wiggle: 1, angry: 0.5, blink: 0.25 }],
    [0.72, { pitch: -0.14, roll: -0.08, waveR: 1, spread: 0.4, wiggle: 1, angry: 0.5, blink: 0.25, lift: 0.03 }], [1, {}],
  ]),
};
const fast = { attack: fastOf(clips.attack, 0.55, 0.3), shoot: fastOf(clips.shoot, 0.8, 0.15) };
const fidgets = [
  // look around curiously
  K.clip(2.6, [[0, {}], [0.2, { yaw: 0.5, roll: 0.08, waveL: 0.5 }], [0.42, { yaw: 0.55, roll: 0.1, waveL: 0.7, pitch: -0.08 }], [0.62, { yaw: -0.45, roll: -0.08, waveR: 0.6 }], [0.82, { yaw: -0.45, roll: -0.08, waveR: 0.4 }], [1, {}]]),
  // duck into the shell and peek back out
  K.clip(2.8, [[0, {}], [0.08, { wide: 1, lift: 0.03, spread: 0.5 }], [0.2, hid, 'out'], [0.45, { ...hid, roll: 0.05 }], [0.6, { hide: 0.55, crouch: 0.07, wide: 0.6, yaw: 0.2 }], [0.72, { hide: 0.55, crouch: 0.07, wide: 0.6, yaw: -0.2 }], [0.86, { lift: 0.04, spread: 0.5, sq: -0.4, happy: 1 }, 'out'], [1, {}]]),
  // a lazy stretch
  K.clip(2.2, [[0, {}], [0.35, { lift: 0.03, pitch: -0.15, spread: 0.8, horn: -0.8, hornF: -0.4, curl: 0.3, blink: 1, sq: -0.6 }], [0.65, { lift: 0.03, pitch: -0.17, spread: 0.9, horn: -0.9, hornF: -0.4, curl: 0.35, blink: 1, sq: -0.6, shake: 0.25 }], [1, {}]]),
  // ripple the skirt
  K.clip(1.8, [[0, {}], [0.25, { wiggle: 1.6, spread: 0.5, roll: 0.08, happy: 1 }], [0.5, { wiggle: 1.6, spread: 0.5, roll: -0.08, happy: 1 }], [0.75, { wiggle: 1.2, spread: 0.4, roll: 0.05, happy: 1 }], [1, {}]]),
];

const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const HIPS = [0, 0.34, 0.05], NECK = [0, 0.40, 0.12];

function rig(ctx) {
  const { B, o, u } = ctx;
  const shellP = probes(ctx, ['shell']), bodyP = probes(ctx, ['head', 'beak', 'eyeL', 'eyeR', 't0_0L', 't0_0R'], 40);
  const limbs = [];
  for (const [s, sg] of [['L', 1], ['R', -1]]) TENTS.forEach((T, i) => {
    const bones = T.j.map((_, j) => B[tname(i, j).replace(/L$/, s)]);
    const tip = [T.tip[0] * sg, T.tip[1], T.tip[2]];
    const L = new Limb(bones, tip, T.thin ? [0.05, 0.045, 0.04, 0.025] : T.horn ? [0.09, 0.07, 0.05, 0.025] : T.foot ? [0.09, 0.08, 0.065, 0.05] : [0.05, 0.045, 0.04, 0.025], T.foot ? [0.08, 0.07, 0.06, 0.05] : [0.045, 0.045, 0.04, 0.03]);
    const d = new THREE.Vector3(tip[0] - bones[0].userData.bind.x, 0, tip[2] - bones[0].userData.bind.z).normalize();
    L.lift = new THREE.Vector3().crossVectors(d, AY).normalize(); // + raises the tip
    L.T = T; L.i = i; L.sg = sg; L.ph = i * 1.3 + (sg < 0 ? 2.1 : 0);
    // yaw that swings this tentacle toward +Z
    L.toF = Math.atan2(d.x, d.z);
    limbs.push(L);
  });
  const sN = new Spring(90, 7), sR = new Spring(80, 7), sT = new Spring(60, 6), sY = new Spring(70, 7);
  const M = new THREE.Matrix4();
  let ph = Math.random() * 10, gph = 0, sheenT = 0, prevF = 0, prevY = 0, prevYaw = 0;

  return {
    pose(c) {
      const { t, dt, mv, bat } = c;
      const hide = clamp(o.aux, 0, 1), down = clamp(o.down, 0, 1), alive = 1 - down;
      const wig = Math.max(0, o.fx);
      ph += dt * (2.2 + wig * 5 + bat * 1.5 + mv * 3);
      gph += dt * 11 * (mv > 0.01 ? 1 : 0);
      sheenT = o.puff > 0.02 ? sheenT + dt * 1.3 : 0;

      // reset what the kit did
      c.pivot.position.set(0, 0, 0); c.pivot.rotation.set(0, 0, 0); c.pivot.scale.set(1, 1, 1);
      for (const b of c.bones) { b.position.copy(b.userData.rest); b.quaternion.identity(); b.scale.set(1, 1, 1); }

      const br = Math.sin(t * 2.4) * alive;
      const gait = Math.sin(gph), hop = Math.abs(Math.sin(gph)) * mv;
      const bob = Math.abs(Math.sin(t * 4.2)) * bat * (1 - mv) * alive;
      const sh = o.shake * 0.006;
      const look = o.hyaw * alive;

      const y = Math.max(0, o.y) + hop * 0.02 - 0.035 * mv + bob * 0.012 - o.hy + br * 0.006;
      const z = o.z + Math.sin(gph * 2) * 0.008 * mv;
      const pitch = o.tilt + o.lean * 0.5 + clamp(o.hp, -0.4, 0.3) * 0.2 * alive + mv * 0.06 + br * 0.012 + bat * 0.03 * alive;
      const roll = o.roll + Math.sin(t * 1.3) * 0.025 * alive + gait * 0.07 * mv;
      const yaw = o.spin + look * 0.55 + gait * 0.05 * mv;

      if (dt > 0) {
        const vz = clamp((z - prevF) / dt, -4, 4), vy = clamp((y - prevY) / dt, -4, 4), vyaw = clamp((yaw - prevYaw) / dt, -8, 8);
        sN.v += (vz * 5 - vy * 3) * dt; sT.v += (vz * 6) * dt; sY.v += vy * 6 * dt; sR.v -= vyaw * 2 * dt;
      }
      prevF = z; prevY = y; prevYaw = yaw;
      const nS = clamp(sN.step(0, dt), -0.3, 0.3), rS = clamp(sR.step(0, dt), -0.3, 0.3), tS = clamp(sT.step(0, dt), -0.6, 0.6), yS = clamp(sY.step(0, dt), -0.6, 0.6);

      const H = B.hips;
      H.position.x += o.x + Math.sin(t * 71) * sh; H.position.y += y + Math.sin(t * 83) * sh * 0.5; H.position.z += z;
      H.rotation.set(pitch, yaw, roll);

      // shell lags a little behind the body
      B.shell.rotation.set(o.ear - nS * 0.5 + br * 0.01, 0, rS * 0.4);
      B.shell.position.y += -0.01 * hide;

      // soft body
      const hd = B.head, sq = clamp(o.sq, -1, 1.2) * 0.1;
      const deep = smooth(0.55, 1, hide), sc = 1 - 0.3 * hide - 0.3 * deep;
      hd.scale.set(sc * (1 + sq * 0.5), sc * (1 - sq), sc * (1 + sq * 0.5));
      hd.position.y += hide * 0.06 + deep * 0.04 - sq * 0.1; hd.position.z += -hide * 0.10 - deep * 0.04 + o.bz * 0.03;
      hd.rotation.set(-pitch * 0.12 * alive + o.ear * 0.5, look * 0.2, 0);
      const mo = clamp(o.mouth, 0, 1.3); B.beak.scale.set(1 + mo * 0.06, 1 + mo * 0.12, 1 + mo * 0.08); B.beak.position.z += mo * 0.02 + hide * 0.04;
      const pop = 1 + o.wide * 0.1 + hide * 0.2;
      for (const e of [B.eyeL, B.eyeR]) { e.scale.setScalar(pop); e.position.z += hide * 0.05; e.position.y -= hide * 0.03; }

      ground(c, H, shellP, 0.01);
      if (hide < 0.9) ground(c, H, bodyP, lerp(-0.03, 0.01, Math.max(smooth(0, 0.1, down), smooth(0.3, 0.5, hide))));

      modelMatrix(c, hd, M);
      const spread = o.aux2, curl = o.tCurl, reach = o.fold, trail = clamp(o.hz + mv * 0.25, -0.5, 1.2), splay = o.by;
      for (const L of limbs) {
        const { sg, i } = L, n = L.b.length;
        if (L.T.horn) {
          const wave = sg > 0 ? o.fyL : o.fyR;
          const idle = Math.sin(ph * 0.9 + L.ph) * 0.06 * alive;
          const flapW = Math.sin(ph * 2.2 + (sg > 0 ? 0 : 1.5)) * (0.05 + wig * 0.16 + wave * 0.3) * alive;
          const up = o.flap * (L.T.thin ? 0.2 : 0.1) + wave * 0.2 + idle - clamp(yS * 0.3, -0.08, 0.12) - down * (sg > 0 ? 0.7 : 0.2);
          const fw = clamp(o.bend * 0.3 - trail * 0.4 - tS * 0.3, -0.4, L.T.thin ? 0.5 : 0.12) + (L.T.thin ? reach * 0.5 : 0);
          for (let j = 0; j < n; j++) {
            const b = L.b[j], k = j === 0 ? 1 : 0.55;
            if (j === 0) b.scale.setScalar(1 - 0.5 * hide);
            const w2 = Math.sin(ph * 1.1 + L.ph - j * 0.8) * (0.05 + wig * 0.1) * alive;
            turn(b, AY, -sg * fw * k * 0.6);
            turn(b, AZ, sg * (up * k * 0.6 + (flapW * (j ? 0.8 : 0.5)) + (j ? (curl * 0.22 + w2 + hide * 0.3) : hide * 0.2)));
            turn(b, AX, Math.sin(gph + L.ph - j) * 0.1 * mv);
          }
        } else {
          const stiff = L.T.foot ? 0.45 : 1.3;
          const amp = (0.07 + wig * 0.16 + bat * 0.04) * alive * stiff;
          const crawl = Math.sin(gph - i * 1.4 + (sg > 0 ? 0 : Math.PI)) * mv;
          for (let j = 0; j < n; j++) {
            const b = L.b[j];
            const w = Math.sin(ph - j * 0.9 - i * 1.1 + (sg > 0 ? 0 : 0.8));
            let lift, yw = 0;
            if (j === 0) {
              lift = spread * 0.32 + splay * 0.15 - yS * 0.4 + w * amp * 0.6 + Math.max(0, crawl) * 0.35 - Math.max(0, -crawl) * 0.1 + trail * 0.08 - hide * 0.2;
              b.scale.setScalar(1 - 0.45 * hide);
              yw = -L.toF * reach * 0.35 + sg * trail * 0.35 * (0.4 + i * 0.2) + sg * Math.cos(gph - i * 1.4 + (sg > 0 ? 0 : Math.PI)) * mv * 0.25 + w * amp * 0.5;
            } else {
              lift = curl * 0.26 + spread * 0.1 + w * amp + trail * 0.1 - splay * 0.05 + hide * 0.25 + Math.max(0, -crawl) * 0.12;
              yw = Math.cos(ph * 0.8 - j + L.ph) * amp * 0.8 + sg * curl * 0.08;
            }
            turn(b, AY, yw * (L.T.foot ? 0.6 : 1)); turn(b, L.lift, lift * (L.T.foot ? 0.6 : 1));
          }
        }
        L.solve(M, 0.002 + 0.03 * smooth(0, 0.3, down), down * (L.T.horn ? 0.6 : 0.35));
      }
    },
    face() {
      u.uFx.value.set(clamp(o.puff, 0, 1), sheenT, clamp(o.jaw, 0, 1), 0);
      if (o.jaw > 0.5) u.uEye.value.x = 0;
    },
  };
}

export default fossil({
  id: 'omastar', size: 1.3, height: 1.1, radius: 0.5, center: 0.53,
  mouthAt: [0, BEAK[1], BEAK[2] + 0.1], mouthBone: 'beak',
  //        shell     shell low  groove    hollow    skin      skin deep tip       beak/eye  lid line
  pal: [0xf2e2bc, 0xcfb48a, 0x7a5e40, 0x231b28, 0x4cbcf0, 0x2678cc, 0x9ee0fa, 0xf6eaa8, 0x1c2c50],
  shinyPal: [0xf0b050, 0xcc8230, 0x7a4420, null, 0xc088f0, 0x8448cc, 0xe0c0fa, 0xfaf0b8, 0x3a2058],
  lines: [0x6a5238, 0x1e4478, 0x4a4030], shinyLines: [0x6a3a18, 0x4a2a78, 0x4a4030],
  ao: 0xb4a0b8, glow: 0x8fd8ff,
  bones(S) {
    S.bone('hips', 'root', HIPS); S.bone('shell', 'hips', [0, 0.40, 0.0]); S.bone('head', 'hips', NECK); S.bone('beak', 'head', BEAK);
    S.both(() => { S.bone('eyeL', 'head', EYE); TENTS.forEach((T, i) => T.jp.forEach((p, j) => S.bone(tname(i, j), j ? tname(i, j - 1) : 'head', p))); });
  },
  mesh(G) { buildShell(G); buildSpikes(G); buildBody(G); },
  glslHead: GLSL_HEAD, glsl: GLSL, rig,
  anim: {
    clips, fast, fidgets,
    battle: K.battle({ angry: 0.55, horn: 0.25, spread: 0.15, curl: 0.25, wiggle: 0.3, crouch: 0.01 }),
    windup: K.windup(wind), strike: K.strike(strike),
  },
});
