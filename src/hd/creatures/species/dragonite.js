// Dragonite: a big-hearted, round-bellied dragon that flies on improbably small wings.
import * as THREE from 'three';
import { dragon, mouth, eye, mark, spot, two, mixW, one, chainW, V, A3, f, clamp, lerp, smooth, damp, curve, channels, fastOf, Spring, Rig, Limb, Tail, aim, euler, burst, stepCycle, probes, lowest } from '../families/dratini.js';
import { Dangle, refresh } from '../families/gyarados.js';

// ---------- proportions ----------
const SH = [0.12, 0.6, 0.0], EL = [0.24, 0.555, 0.01], WR = [0.35, 0.51, 0.06];
const HIP = [0.125, 0.27, 0.0], KNEE = [0.19, 0.17, 0.07], ANK = [0.19, 0.065, 0.01];
const TAIL = [[0, 0.27, -0.1], [0, 0.215, -0.22], [0, 0.18, -0.33], [0, 0.165, -0.44], [0, 0.175, -0.54], [0, 0.21, -0.63], [0, 0.265, -0.7], [0, 0.33, -0.75]];
const TR = [0.165, 0.14, 0.115, 0.092, 0.07, 0.05, 0.032, 0.012];
const TN = TAIL.slice(0, -1).map((_, i) => 'tail' + i);
const ANT = [[0.03, 0.92, 0.105], [0.05, 0.965, 0.125], [0.1, 0.99, 0.12], [0.16, 0.98, 0.1], [0.215, 0.985, 0.08], [0.245, 1.02, 0.07], [0.248, 1.06, 0.07]];
const ANTC = curve(ANT), NA = 5, ANTB = Array.from({ length: NA }, (_, i) => `ant${i}L`), ANTJ = Array.from({ length: NA + 1 }, (_, i) => ANTC.getPointAt(i / NA));

const frame = (o, fwd, up = [0, 1, 0]) => {
  const O = V(o), F = V(fwd).normalize(), S = V().crossVectors(V(up), F).normalize(), U = V().crossVectors(F, S);
  return { O, F, S, U, at: (s, u, w) => O.clone().addScaledVector(S, s).addScaledVector(U, u).addScaledVector(F, w), dir: (s, u, w) => V().addScaledVector(S, s).addScaledVector(U, u).addScaledVector(F, w).normalize() };
};
const HAND = frame(WR, V(WR).sub(V(EL)), [0.3, 1, 0.2]);
const FOOT = frame([ANK[0], 0.04, 0.05], [0.3, 0, 1]);

const maw = mouth({ cz: 0.08, sx: 1.6, y: 0.775, end: 1.2, smile: 0.025, hook: 0.014, band: 0.004, soft: 0.02, hold: 0.4, low: [0.69, 0.735], chinZ: [0.12, 0.16], scale: 0.14, line: 0.0024, recess: 0.02, rest: 1, fangs: [[0.5, 0.008, 0.4]], tongue: [0.3, 1.8] });

// ---------- wings, drawn flat (u outward, v up) ----------
const W = { root: [0, 0], wrist: [0.17, 0.19], tip: [0.4, -0.06], mid: [0.25, -0.11], low: [0.02, -0.13] };
const WO = V(0.06, 0.63, -0.08), WU = V(1, 0.12, -0.4).normalize(), WV = V(0, 1, -0.15); WV.addScaledVector(WU, -WV.dot(WU)).normalize();
const WN = V().crossVectors(WU, WV);
const wp = (p, d = 0) => WO.clone().addScaledVector(WU, p[0]).addScaledVector(WV, p[1]).addScaledVector(WN, d);
const l2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const b2 = (a, c, b, t) => l2(l2(a, c, t), l2(c, b, t), t);
const armAt = (t) => b2(W.root, [0.12, 0.02], W.wrist, t);
const leadAt = (t) => b2(W.wrist, [0.37, 0.16], W.tip, t);
const ribAt = (t) => b2(W.wrist, [0.225, 0.05], W.mid, t);

function wing(m) {
  const armW = (t) => mixW(two('chest', 'wArmL', smooth(0, 0.2, t)), 1 - smooth(0.8, 1, t), one('wHandL'), smooth(0.8, 1, t));
  const leadW = (t) => two('wHandL', 'wTipL', smooth(0.35, 0.7, t));
  const ribW = (t) => two('wHandL', 'wRibL', smooth(0.2, 0.7, t));
  const NI = 10, NO = 10, NV = 8, cols = [];
  const inT = (u) => b2(W.low, [0.15, -0.02], W.mid, u), outT = (u) => b2(W.mid, [0.31, 0.0], W.tip, u);
  for (let i = 0; i < NI; i++) {
    const u = i / NI;
    cols.push((v) => {
      const k = smooth(0.3, 1, u), p = l2(l2(armAt(u), inT(u), v), ribAt(v), k);
      const tw = mixW(one('chest'), 1 - smooth(0, 0.5, u), one('wArmL'), smooth(0, 0.5, u) * (1 - smooth(0.4, 1, u)), ribW(1), smooth(0.4, 1, u));
      return { p, w: mixW(mixW(armW(u), 1 - v, tw, v), 1 - k, ribW(v), k), u: u * 0.5, d: -0.015 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v * 0.8) };
    });
  }
  for (let i = 0; i <= NO; i++) {
    const u = i / NO, o = outT(u), s = l2(W.mid, W.tip, u);
    cols.push((v) => { const p = l2(ribAt(v), leadAt(v), u); return { p: [p[0] + (o[0] - s[0]) * v * v, p[1] + (o[1] - s[1]) * v * v], w: mixW(ribW(v), 1 - u, leadW(v), u), u: 0.5 + u * 0.5, d: -0.018 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v * 0.8) }; });
  }
  const G = cols.map((c) => Array.from({ length: NV + 1 }, (_, j) => { const r = c(j / NV); return { ...r, v: j / NV, P: wp(r.p, r.d) }; }));
  const nrm = (i, j) => { const jj = Math.max(j, 1), n = V().subVectors(G[Math.min(G.length - 1, i + 1)][jj].P, G[Math.max(0, i - 1)][jj].P).cross(V().subVectors(G[i][Math.min(NV, jj + 1)].P, G[i][jj - 1].P)).normalize(); return n.dot(WN) < 0 ? n.negate() : n; };
  for (const s of [1, -1]) {
    const I = G.map((c, i) => c.map((r, j) => { const n = nrm(i, j).multiplyScalar(s); return m.vert(r.P.clone().addScaledVector(n, 0.0015), n, r.w, { id: 4, fx: [r.u, r.v, s], ao: 0.85 + 0.15 * smooth(0, 0.4, r.v) }); }));
    for (let i = 0; i < G.length - 1; i++) for (let j = 0; j < NV; j++) m.quad(I[i][j], I[i + 1][j], I[i + 1][j + 1], I[i][j + 1]);
  }
  const pts = [wp([-0.03, -0.02], 0.03)], ws = [one('chest')];
  for (let i = 0; i <= 8; i++) { pts.push(wp(armAt(i / 8))); ws.push(armW(i / 8)); }
  for (let i = 1; i <= 12; i++) { pts.push(wp(leadAt(i / 12))); ws.push(leadW(i / 12)); }
  const c = curve(pts), n = pts.length - 1;
  m.tube(c, (t) => (t < 0.4 ? lerp(0.02, 0.015, t / 0.4) : lerp(0.015, 0.003, ((t - 0.4) / 0.6) ** 1.2)), { id: 5, seg: 26, nu: 8, up: WN, w: (t) => ws[Math.round(c.getUtoTmapping(t) * n)] });
  m.tube([wp(l2(W.wrist, W.root, 0.08)), wp([0.172, 0.22]), wp([0.17, 0.245])], (t) => lerp(0.018, 0.006, t), { id: 5, seg: 5, nu: 8, w: 'wHandL', up: WN });
}

// ---------- belly ----------
// Stripes run across the front and fan around a pivot inside the hips, so they carry on under the tail.
const tailC = curve(TAIL);
const tailR = (t) => { const k = Math.min(TR.length - 1.0001, t * (TR.length - 1)), i = Math.floor(k); return lerp(TR[i], TR[i + 1], k - i); };
const bellyW = [[0.1, 0.1], [0.16, 0.125], [0.24, 0.16], [0.33, 0.172], [0.43, 0.155], [0.53, 0.118], [0.62, 0.085], [0.7, 0.066], [0.78, 0.06]];
function bellyGLSL() {
  let w = `float w = ${f(bellyW[0][1])};`;
  for (let i = 0; i < bellyW.length - 1; i++) w += ` w = mix(w, ${f(bellyW[i + 1][1])}, clamp((y-${f(bellyW[i][0])})/${f(bellyW[i + 1][0] - bellyW[i][0])},0.,1.));`;
  let tl = '';
  const N = 10, P = (i) => { const t = i / N, p = tailC.getPoint(t), d = tailC.getTangent(Math.min(t, 0.999)), r = tailR(t); return { y: p.y + d.z * r * 0.7, z: p.z - d.y * r * 0.7, r: r * (1.05 - 0.9 * smooth(0.55, 0.9, t)) }; };
  for (let i = 0; i < N; i++) { const a = P(i), b = P(i + 1); tl += `td = cSmin(td, dTailSeg(q, vec3(${f(a.y)},${f(a.z)},${f(a.r)}), vec3(${f(b.y)},${f(b.z)},${f(b.r)})), .01);\n`; }
  return `float dTailSeg(vec3 q, vec3 a, vec3 b){ vec2 ba=b.xy-a.xy; float h=clamp(dot(q.yz-a.xy,ba)/dot(ba,ba),0.,1.); return length(vec3(q.x*.95,q.yz-(a.xy+ba*h)))-mix(a.z,b.z,h); }
float dBelly(vec3 q){
  float y = q.y; ${w}
  float d = max(q.x-w, (y-.745)-q.x*.3);
  d = max(d, (q.z-.16)*smoothstep(.66,.72,y) - .1*(1.-smoothstep(.66,.72,y)));
  d = max(d, mix(-.12,.0,smoothstep(.2,.4,y)) - q.z);
  float td = 1.;
  if (q.z < .1 && y < .45) { ${tl} }
  return cSmin(d, td, .04);
}
float dStripe(vec3 q){
  // horizontal across the chest, fanning under the belly and running on beneath the tail
  vec2 r = q.yz - vec2(.36,-.06);
  if (r.x > 0.) return r.x;
  float a = atan(-r.x, r.y);
  return a < 1.5708 ? -a*.26 : -.4084 - max(-r.y,0.)*.9 - (a-1.5708)*.05;
}`;
}
const TS = tailC.getPoints(60);

let EYE, NOSE;
function build(S) {
  S.bone('hips', 'root', [0, 0.27, 0]);
  S.bone('spine', 'hips', [0, 0.38, 0]);
  S.bone('chest', 'spine', [0, 0.52, 0]);
  S.bone('neck', 'chest', [0, 0.65, 0.01]);
  S.bone('head', 'neck', [0, 0.76, 0.03]);
  S.bone('maw', 'head', [0, 0.79, 0.06]);
  TN.forEach((n, i) => S.bone(n, i ? TN[i - 1] : 'hips', TAIL[i]));

  S.with({ group: 'torso' }, () => {
    S.ball([0, 0.31, 0.02], [0.21, 0.185, 0.205], { bone: 'hips' });
    S.ball([0, 0.36, 0.055], [0.205, 0.205, 0.2], { bone: 'spine', k: 0.08 });
    S.limb([0, 0.36, 0.02], [0, 0.6, 0.0], 0.175, 0.1, { bone: 'spine', bone2: 'chest', k: 0.08 });
    S.ball([0, 0.58, 0.0], [0.135, 0.09, 0.11], { bone: 'chest', k: 0.06 });
    S.limb([0, 0.6, 0.0], [0, 0.7, 0.015], 0.1, 0.085, { bone: 'chest', bone2: 'neck', k: 0.06 });
    S.limb([0, 0.7, 0.015], [0, 0.8, 0.03], 0.085, 0.082, { bone: 'neck', bone2: 'head', k: 0.03 });
    S.tube(TAIL, TR, { bones: TN, k: 0.08, inner: 0.01 });
  });
  S.with({ bone: 'head' }, () => {
    S.ball([0, 0.855, 0.05], [0.1, 0.102, 0.105], { k: 0.04 });
    S.limb([0, 0.85, 0.08], [0, 0.808, 0.175], 0.09, 0.072, { k: 0.04 });
    S.ball([0, 0.808, 0.18], [0.083, 0.064, 0.072], { k: 0.04 });
    S.limb([0, 0.778, 0.07], [0, 0.77, 0.175], 0.074, 0.058, { k: 0.03, flat: 0.8 });
    S.both(() => S.ball([0.042, 0.8, 0.1], [0.06, 0.06, 0.08], { k: 0.04 }));
    S.limb([0, 0.935, 0.055], [0, 0.985, 0.045], 0.032, 0.015, { k: 0.03 });
  });
  EYE = spot(S, [0, 0.868, 0.09], [0.62, 0.1, 0.78], [0.5, 0.1, 0.86], 0.4);
  NOSE = spot(S, [0, 0.812, 0.185], [0.38, 0.3, 1]);
  S.eyes({ at: [0, -9, 0], n: [0, 0, 1], depth: 0.01, color: 0x3a4a3a, color2: 0x7a9a70, color3: 0x141a14 });
  S.mouth({ at: [0, 0.77, 0.24], n: [0, 0, 1], none: true, inside: 0x9a3038, tongue: 0xf58a88 });

  S.both(() => {
    S.bone('armL', 'chest', SH); S.bone('foreL', 'armL', EL); S.bone('handL', 'foreL', WR);
    S.bone('thighL', 'hips', HIP); S.bone('shinL', 'thighL', KNEE); S.bone('footL', 'shinL', ANK);
    S.bone('wArmL', 'chest', A3(wp(W.root))); S.bone('wHandL', 'wArmL', A3(wp(W.wrist)));
    S.bone('wTipL', 'wHandL', A3(wp(leadAt(0.5)))); S.bone('wRibL', 'wHandL', A3(wp(W.wrist)));
    ANTB.forEach((n, i) => S.bone(n, i ? ANTB[i - 1] : 'head', A3(ANTJ[i])));
    S.with({ group: 'limb', color: 'limb' }, () => {
      S.limb([0.09, 0.605, 0], EL, 0.054, 0.052, { bone: 'armL', k: 0.03 });
      S.limb(EL, WR, 0.052, 0.06, { bone: 'foreL', k: 0.02 });
      S.ball(A3(HAND.at(0, 0, 0.025)), [0.068, 0.056, 0.062], { bone: 'handL', dir: A3(HAND.F), up: A3(HAND.U), k: 0.03 });
      S.ball([0.18, 0.24, 0.035], [0.1, 0.13, 0.13], { bone: 'thighL', rot: [-0.45, 0, 0.15], k: 0.03 });
      S.limb(KNEE, ANK, 0.072, 0.05, { bone: 'shinL', k: 0.04 });
      S.ball(A3(FOOT.at(0, 0.0, 0.0)), [0.064, 0.046, 0.085], { bone: 'footL', dir: A3(FOOT.F), k: 0.035 });
      S.ball(A3(FOOT.at(0, -0.008, 0.06)), [0.072, 0.037, 0.05], { bone: 'footL', dir: A3(FOOT.F), k: 0.03 });
    });
  });
}

function refine(m) {
  const p = V();
  for (let i = 0; i < m.count; i++) {
    m.at(i, p); const ax = Math.abs(p.x), sd = p.x < 0 ? 'R' : 'L';
    // re-spread tail weight along its length
    let tw = 0; for (const [b, v] of m.w[i]) if (b.startsWith('tail')) tw += v;
    if (tw > 0) {
      let best = 1e9, bi = 0; for (let k = 0; k < TS.length; k++) { const d = Math.hypot(TS[k].y - p.y, TS[k].z - p.z) - tailR(k / 60); if (d < best) { best = d; bi = k; } }
      m.w[i] = [...m.w[i].filter(([b]) => !b.startsWith('tail')), ...chainW(['hips', ...TN], (bi / 60) * TN.length + 0.6).map(([b, v]) => [b, v * tw])];
    }
    const inner = (1 - smooth(0.06, 0.15, ax)) * smooth(0.08, 0.14, p.y);
    m.shift(i, 'thigh' + sd, 'hips', Math.max(smooth(0.22, 0.36, p.y) * 0.7, inner * 0.7));
    m.shift(i, 'arm' + sd, 'chest', (1 - smooth(0.1, 0.17, ax)) * 0.8);
  }
  m.soften(14);
  maw.cut(m);
  m.both(() => {
    wing(m);
    m.tube(ANTC, (t) => lerp(0.0075, 0.0055, t), { id: 3, seg: 30, nu: 6, w: (t) => chainW(ANTB, t * NA), line: 0.6, cap1: 2 });
    for (const k of [-1, 0, 1]) {
      const d = HAND.dir(k * 0.55, 0.1, 1);
      m.claw(HAND.at(k * 0.038, 0.005, 0.072 - Math.abs(k) * 0.012), d, HAND.dir(0, -1, 0), 0.045, 0.019, { id: 2, w: 'handL', hook: 0.25, pow: 0.8 });
      m.claw(FOOT.at(k * 0.042, -0.012, 0.095 - Math.abs(k) * 0.012), FOOT.dir(k * 0.3, 0.05, 1), [0, -1, 0], 0.05, 0.021, { id: 2, w: 'footL', hook: 0.3, pow: 0.8 });
    }
  });
}

function shade() {
  return {
    head: bellyGLSL(),
    body: `
vec3 skin = mix(uPal2[0], uPal[0], smoothstep(.1,.9,p.y));
if (part < .5) {
  col = skin; gGloss = .25;
  float limb = (.5-vP0.w)*.08;
  float bd = dSmax(dBelly(q), limb+.004, .015);
  float bm = cFill(bd);
  float sp = (dStripe(q) - q.x*q.x*.9)/.048;
  float fr = fract(sp), ln = min(fr,1.-fr)*.05;
  vec3 bc = mix(uPal2[1], uPal[1], .35+.65*smoothstep(.0,.6,fr));
  bc = mix(bc, uPal[5], cFill(ln-.0017)*.8);
  col = mix(col, bc, bm);
} else if (part < 2.5) { col = mix(uPal2[2], uPal[2], smoothstep(0.,.6,fx.x)); gGloss = 1.; gSoft = .3; }
else if (part < 3.5) { col = uPal[1]; gSoft = .3; }
else if (part < 4.5) {
  float u = fx.x, v = fx.y, pu = fract(u*2.), crease = abs(u-.5), mid = sin(pu*3.1416);
  if (fx.z > 0.) {
    vec3 mc = mix(uPal2[3], uPal[3], smoothstep(0.,.8,v)*(.6+.4*mid));
    mc *= 1.-.25*(1.-smoothstep(0.,.08,min(crease, min(1.-u,u)*1.5)));
    col = mc; gSoft = .5;
  } else { col = skin*(1.-.12*(1.-smoothstep(0.,.06,crease))); }
} else { col = skin; gGloss = .25; }`,
    face: mark(NOSE, [0.0035, 0.006], -0.5, 'uLine', 0.8) + eye({ at: EYE.at, n: EYE.n, w: 0.024, h: 0.036, tilt: 0.08, egg: 0.08, ir: [0.76, 1.3], look: [-0.22, -0.05], pupil: [0.6, 0.65], glint: [0.3, 0.4, 0.36, 0.26], lash: 0.16, rim: 0.06, depth: 0.05, blush: [0.3, -2.2], emote: 1.15 }),
  };
}

// ---------- animation ----------
const K = channels({
  elL: 'upL', elR: 'upR', azL: 'fwL', azR: 'fwR', bdL: 'bend', bdR: 'bz', cuL: 'by', cuR: 'ear',
  yaw: 'spin', toe: 'aux2', fire: 'aux', air: 'jaw', pat: 'tilt', wr: 'roll',
}, { el: ['elL', 'elR'], az: ['azL', 'azR'], bd: ['bdL', 'bdR'], cu: ['cuL', 'cuR'] });
const C = K.clip;
const crouch = { hy: -0.04, lean: 0.25, hp: 0.1, sq: 0.08, el: 0.1, az: 0.2, bd: 0.4, fold: 0.5 };
const proud = { lean: -0.2, hp: -0.3, sq: -0.05, el: 1.0, az: 0.1, bd: 0.5, cu: -0.2, wr: -0.3, mouth: 1.1, angry: 0.6, flap: 0.6, fold: -0.15, beat: 0.5, tLift: 0.5, wag: 1, puff: 0.6, fx: 0.02 };
const wind = { hz: -0.06, hy: -0.03, yaw: -0.25, twist: -0.55, lean: -0.1, hyaw: 0.6, sq: 0.06, elR: 1.0, azR: -0.6, bdR: 0.6, elL: 0.6, azL: 0.7, bdL: 0.3, cu: -0.2, wr: -0.4, angry: 1, mouth: 0.4, tCurl: -0.6, flap: 0.7 };
const punch = { hz: 0.09, hy: -0.03, yaw: 0.15, twist: 0.35, lean: 0.4, hyaw: -0.4, hp: -0.3, sq: -0.06, elR: 0.85, azR: 0.85, bdR: -0.3, cuR: -0.3, elL: 0.5, azL: -0.8, bdL: 0.5, angry: 1, mouth: 1.1, tCurl: 0.6, tLift: 0.4, fzL: 0.06, flap: -0.2, fold: 0.3 };
const punch2 = { ...punch, hz: 0.08, twist: 0.4, sq: 0.03, elR: 0.65, azR: 1.0, cuR: -0.1, mouth: 0.6, flap: 0.1 };
const inhale = { hz: -0.05, hy: -0.01, lean: -0.3, hp: -0.3, sq: -0.05, el: 0.8, az: -0.2, bd: 0.6, angry: 0.8, mouth: 0.3, fire: 1, puff: 1.2, glow: 0.3, tLift: 0.4, flap: 0.6 };
const exhale = { hz: 0.07, hy: -0.035, lean: 0.4, hp: -0.38, sq: -0.03, el: 0.6, az: -0.9, bd: 0.1, cu: -0.3, angry: 1, mouth: 1.25, fire: 1, glow: 0.4, tLift: 0.5, fzL: 0.07, fzR: -0.04, shake: 0.6, flap: 0.2, fold: 0.3, beat: 0.4 };
const gather = { hy: -0.045, lean: 0.25, hp: 0.25, sq: 0.08, el: 0.15, az: 0.6, bd: 0.7, cu: 0.4, fx: 0.03, blink: 0.5, angry: 1, glow: 0.3, puff: 0.6, shake: 0.4, fold: 0.7 };
const ouch = { hz: -0.08, hy: -0.02, lean: -0.35, hp: -0.35, hr: 0.25, twist: 0.2, sq: 0.1, el: 0.9, az: 0.3, bd: 0.4, cu: -0.3, hurt: 1, mouth: 0.9, fyL: 0.04, fzL: 0.05, flap: 0.5, fold: -0.3 };
const ko = { down: 1, lean: -0.05, hp: 0.25, hyaw: 0.4, hr: 0.2, el: 0.7, az: -0.2, bd: 0.2, cu: -0.2, fz: 0.04, fy: 0.05, fx: 0.04, toe: -0.3, blink: 1, mouth: 0.3, fold: -0.2, flap: 0.2 };
const guard = { hy: -0.04, hz: -0.03, lean: 0.2, hp: 0.2, sq: 0.05, el: 0.3, az: 0.85, bd: 0.6, cu: 0.5, wr: -0.3, fx: 0.03, fzL: 0.04, fzR: -0.04, angry: 1, blink: 0.3, tCurl: -0.8, tLift: 0.2, fold: -0.9, flap: 0.2 };
const hover = { y: 0.14, air: 1, sq: -0.05, lean: -0.1, hp: -0.2, el: 1.2, az: 0.1, bd: 0.35, cu: -0.3, wr: -0.3, happy: 1, mouth: 1, blush: 1, wag: 1.5, tLift: 0.3, beat: 1.2, flap: 0.2 };
const land = { ...crouch, fold: 0.1, flap: 0.3, el: 0.6, bd: 0.6, happy: 1, mouth: 0.7, blush: 1, wag: 1.5 };
const flex = { lean: -0.15, hp: -0.1, el: 0.8, az: 0.0, bd: 1.3, cu: -0.4, wr: 0.4, angry: 0.6, mouth: 0.6, puff: 1, flap: 0.6, fold: -0.15, wag: 1, tLift: 0.4, fx: 0.02 };
const wave = { elR: 1.0, azR: 0.1, bdR: 1.0, cuR: -0.4, pat: 1, hr: 0.15, happy: 1, mouth: 0.8, blush: 0.6, wag: 1.2, flap: 0.3 };

const clips = {
  // swoops down on buzzing wings, lands with a thump and throws its arms wide
  intro: C(1.6, [
    [0, { y: 0.26, z: -0.12, air: 1, beat: 1.3, flap: 0.6, lean: 0.2, hp: -0.1, el: 0.8, az: -0.5, wide: 0.5 }],
    [0.22, { y: 0.06, z: 0, air: 0.8, beat: 1.2, flap: -0.2, lean: -0.1, el: 1.0, az: 0.2, mouth: 0.4 }, 'in'],
    [0.32, { ...crouch, sq: 0.12, hy: -0.04, fold: 0.1, flap: -0.3, el: 0.5, blink: 0.6 }, 'out'],
    [0.5, { ...proud, shake: 0.6 }, 'back'],
    [0.66, { ...proud, shake: 0.5, hyaw: 0.25 }],
    [0.82, { ...proud, shake: 0.2, hyaw: -0.15, angry: 0.3, mouth: 0.8 }],
    [1, {}],
  ]),
  attack: C(0.8, [[0, {}], [0.3, wind, 'out'], [0.45, punch, 'snap'], [0.66, punch2, 'out'], [1, {}]]),
  shoot: C(1.1, [[0, {}], [0.3, inhale, 'out'], [0.42, exhale, 'snap'], [0.6, { ...exhale, hyaw: 0.1 }], [0.8, { ...exhale, hz: 0.05, hyaw: -0.08, fire: 0.8, shake: 0.4 }], [1, {}]]),
  charge: C(1.3, [
    [0, {}], [0.2, gather, 'out'],
    [0.55, { ...gather, hy: -0.05, sq: 0.12, blink: 0.8, glow: 0.6, puff: 1, shake: 1, fold: 0.9 }],
    [0.68, { ...proud, angry: 1, glow: 0.8, shake: 1, sq: -0.08, flap: 0.8, fire: 0.6, y: 0.05, air: 0.6, beat: 1.2 }, 'snap'],
    [0.86, { ...proud, angry: 1, glow: 0.6, shake: 0.6, y: 0.05, air: 0.6, beat: 1.2 }],
    [1, { glow: 0.3 }],
  ]),
  hit: C(0.65, [
    [0, { hz: -0.04, lean: -0.2, hp: -0.2, hurt: 1, mouth: 0.6, sq: 0.1 }],
    [0.15, ouch, 'snap'],
    [0.45, { hz: -0.05, hy: -0.035, lean: 0.2, hp: 0.2, hr: -0.1, sq: 0.05, el: 0.2, az: 0.7, bd: 0.4, cu: 0.5, hurt: 1, mouth: 0.4, fold: 0.4 }, 'out'],
    [0.72, { hz: -0.02, hy: -0.02, lean: 0.1, angry: 1, flap: 0.2 }],
    [1, {}],
  ], { scaled: true }),
  faint: C(1.5, [
    [0, { hz: -0.04, lean: -0.25, hp: -0.3, hurt: 1, mouth: 0.7 }],
    [0.14, { ...ouch, side: 0.12 }, 'out'],
    [0.32, { hy: -0.03, lean: 0.05, hp: 0.2, hr: -0.3, side: -0.15, el: 0.3, blink: 0.6, mouth: 0.4, flap: -0.3, fold: 0.3 }],
    [0.46, { hy: -0.05, lean: -0.1, hp: 0.1, side: 0.08, el: 0.4, az: 0.4, blink: 1, mouth: 0.3, down: 0.15 }],
    [0.7, { ...ko, sq: 0.1 }, 'in'],
    [0.8, { ...ko, y: 0.03, down: 0.95, fy: 0.08, el: 0.9 }, 'out'],
    [1, ko, 'in'],
  ], { hold: true }),
  guard: C(1.0, [[0, {}], [0.1, { lean: -0.1, sq: -0.03, el: 0.6, flap: 0.5, wide: 0.5 }, 'out'], [0.28, { ...guard, sq: 0.1, blink: 0.4, glow: 0.3 }, 'snap'], [0.42, guard, 'out'], [0.78, guard], [1, {}]]),
  happy: C(1.8, [
    [0, {}], [0.1, { ...land, flap: 0.7 }],
    [0.28, { ...hover, hr: 0.15, yaw: 0.3 }, 'out'],
    [0.46, { ...hover, y: 0.11, hr: -0.15, yaw: -0.3, pat: 1 }],
    [0.64, { ...hover, y: 0.16, hr: 0.1, pat: 1 }],
    [0.82, land, 'in'],
    [1, {}],
  ]),
  taunt: C(1.6, [
    [0, {}], [0.1, { hy: -0.03, sq: 0.06, lean: 0.15, angry: 0.5, fold: 0.4 }, 'out'],
    [0.28, { ...flex, sq: -0.05, twist: 0.3 }, 'back'],
    [0.45, { ...flex, twist: -0.3, flap: 0.2 }],
    [0.6, { ...flex, twist: 0.2, el: 0.9, bd: 1.4 }],
    [0.74, { lean: -0.15, hp: -0.15, el: 0.15, az: 0.8, bd: 0.3, cu: 0.6, pat: 1, happy: 1, mouth: 0.8, puff: 1, wag: 1.2 }],
    [0.88, { lean: -0.12, hp: -0.1, el: 0.15, az: 0.8, bd: 0.3, cu: 0.6, pat: 1, happy: 1, mouth: 0.6, puff: 0.8 }],
    [1, {}],
  ]),
};
const fast = { attack: fastOf(clips.attack, [0, 0.28, 0.58, 1], 0.6), shoot: fastOf(clips.shoot, [0, 0.12, 0.42, 0.74, 1], 0.9) };
const belly = { lean: -0.1, hp: 0.25, el: 0.1, az: 0.8, bd: 0.3, cu: 0.6, pat: 1, happy: 1, mouth: 0.4, puff: 0.5, wag: 0.8 };
const stretch = { lean: -0.2, hp: -0.4, sq: -0.05, el: 1.35, az: 0.0, bd: 0.2, cu: -0.2, blink: 1, mouth: 1.1, flap: 0.8, fold: -0.1, tLift: 0.4 };
const fidgets = [
  C(2.8, [[0, {}], [0.2, belly], [0.5, { ...belly, hr: 0.15, sq: 0.04 }], [0.8, { ...belly, hr: -0.1 }], [1, {}]]), // pats its belly
  C(2.6, [[0, {}], [0.2, wave, 'out'], [0.45, { ...wave, hr: -0.1, side: 0.08 }], [0.75, { ...wave, side: -0.05 }], [1, {}]]), // friendly wave
  C(2.8, [[0, {}], [0.25, stretch], [0.5, { ...stretch, hr: 0.12 }], [0.68, { beat: 1, mouth: 0.2, blink: 0.3, el: 0.4 }], [0.85, { beat: 0.5 }], [1, {}]]), // stretch and yawn
  C(3.0, [[0, {}], [0.12, crouch], [0.3, { y: 0.15, air: 1, beat: 1.2, el: 0.7, az: 0.3, yaw: 0.6, hyaw: 0.4, mouth: 0.4 }, 'out'], [0.6, { y: 0.18, air: 1, beat: 1.2, el: 0.7, az: 0.3, yaw: -0.6, hyaw: -0.4 }], [0.82, { ...crouch, fold: 0.2 }, 'in'], [1, {}]]), // hovers to look around
];

const _a = V(), _b = V(), _c = V(), _d = V(), _t = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _fq = new THREE.Quaternion(), _tq = new THREE.Quaternion();
const AY = V(0, 1, 0), AZ = V(0, 0, 1);
// where each tail segment points once Dragonite has fallen on its back
const LIE = [[0.5, -0.3, 0.8], [0.9, -0.1, 0.4], [1, 0, 0], [0.9, 0, -0.4], [0.7, 0, -0.7], [0.5, 0, -0.85], [0.3, 0, -1]].map((d) => V(d).normalize());
const armDir = (out, sg, el, az) => out.set(sg * Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
const ARM = { el: -0.8, az: 0.3, bd: 0.4, cu: 0.4 };

function rig(ctx) {
  const R = new Rig(ctx), B = ctx.B;
  const sides = ['L', 'R'].map((s, i) => {
    const sg = i ? -1 : 1, M = (v) => V(v.x * sg, v.y, v.z);
    const arm = B['arm' + s], fore = B['fore' + s], hand = B['hand' + s];
    const d1 = V().subVectors(fore.userData.bind, arm.userData.bind).normalize(), d2 = V().subVectors(hand.userData.bind, fore.userData.bind).normalize();
    const back = M(HAND.U);
    return {
      s, sg, arm, fore, hand, d2, back, pole: V(sg * 0.8, 0.6, -0.2).normalize(),
      i1: aim(new THREE.Quaternion(), d1, back).invert(), i2: aim(new THREE.Quaternion(), d2, back).invert(),
      leg: new Limb(R, 'thigh' + s, 'shin' + s, 'foot' + s, [sg * 0.4, 0, 1]),
      w: { n: M(WN), arm: B['wArm' + s], hand: B['wHand' + s], tip: B['wTip' + s], rib: B['wRib' + s] },
      ant: new Dangle(ctx, ANTB.map((n) => n.replace(/L$/, s + '')), ANTJ.map(M), { k: 260, fall: 0.35, c: 9, floor: 0.01, bend: 0.5 }),
    };
  });
  return {
    R, sides, k: K.view(ctx.o), tail: new Tail(R, TN, TAIL[TAIL.length - 1], TR),
    headS: new Spring(150, 11), armS: new Spring(140, 10), belly: new Spring(160, 9), curl: new Spring(60, 8), lift: new Spring(70, 9),
    fold: new Spring(110, 13), flap: new Spring(100, 11), jaw: new Spring(260, 22),
    prev: V(), init: false, wag: Math.random() * 6, ph: Math.random() * 6, beat: 0, gait: 0, fly: 0, walk: 0, cyc: [0, 0], open: 0,
    probes: probes(ctx, 'body', (b) => !/^(tail|ant)/.test(b)),
  };
}
function wrot(b, W, sg, lift, sweep, stroke = 0) {
  b.quaternion.setFromAxisAngle(AY, sg * sweep);
  if (stroke) b.quaternion.multiply(_q.setFromAxisAngle(AZ, sg * stroke));
  b.quaternion.multiply(_q.setFromAxisAngle(W.n, sg * lift));
}

function pose(ctx, st) {
  const { B, o, t, dt, mv, bat, pivot } = ctx, { R, k } = st;
  const dn = clamp(o.down, 0, 1), live = 1 - dn;
  const act = ctx.clip && ctx.clip !== 'fidget' ? 1 : 0;
  // the kit layers its own gait on these channels; take it back out
  const gm = mv > 0.001 ? mv * (act ? 1 - smooth(0, 0.08, ctx.k) * (1 - smooth(0.85, 1, ctx.k)) : 1) : 0, gs = Math.sin(ctx.gait), gc = Math.cos(ctx.gait);
  const gHy = (-0.02 + Math.abs(gc) * 0.03) * gm;

  st.walk = damp(st.walk, mv * (1 - act), 8, dt);
  st.fly = damp(st.fly, smooth(0.6, 0.85, mv) * (1 - act), 4, dt);
  const walk = st.walk * (1 - st.fly) * live, fly = st.fly * live;
  st.gait += dt * 1.5 * (0.5 + walk * 0.5);
  const sw = Math.sin(st.gait * Math.PI * 2), cw = Math.cos(st.gait * Math.PI * 2);

  // secondary motion
  const hy = o.hy - gHy, lean0 = o.lean - 0.25 * gm;
  _a.set(o.hx + k.yaw * 0.2 + o.twist * 0.1, o.y + hy - lean0 * 0.1, o.z + o.hz + lean0 * 0.1);
  if (!st.init) { st.prev.copy(_a); st.init = true; }
  if (dt > 0) {
    _b.subVectors(_a, st.prev).divideScalar(dt).clampLength(0, 4);
    st.headS.v += (_b.y * 0.6 - _b.z * 0.5) * dt * 10; st.armS.v -= _b.y * dt * 20; st.belly.v -= _b.y * dt * 6;
  }
  st.prev.copy(_a);
  const hs = clamp(st.headS.step(0, dt), -0.25, 0.25), as = clamp(st.armS.step(0, dt), -0.4, 0.4), jig = clamp(st.belly.step(0, dt), -0.15, 0.15);

  // wings drive the hover bob
  const air = Math.max(clamp(k.air, 0, 1), fly);
  const want = Math.max(o.beat, air, walk * 0.15) * live;
  st.beat = dt > 0 ? damp(st.beat, want, 9, dt) : want;
  st.ph += dt * (6 + st.beat * 9);
  const A = Math.min(st.beat, 1.3) * 0.55, wv = (d) => Math.sin(st.ph - d + 0.3 * Math.sin(st.ph - d));

  // whole body; fainting sits it down and tips it onto its back
  const sh = o.shake * 0.005, fall = smooth(0.15, 1, dn);
  const hover = fly * 0.16 + wv(1.5) * 0.012 * air;
  pivot.rotation.set(-fall * 1.25 + fly * 0.35, 0, 0);
  _c.set(0, 0.3, 0).applyQuaternion(pivot.quaternion);
  pivot.position.set(o.x + Math.sin(t * 71) * sh - _c.x, Math.max(0, o.y) + hover + Math.abs(Math.sin(t * 83)) * sh * 0.5 + (0.3 - _c.y) - fall * 0.08, o.z - _c.z + fall * 0.1);
  const sq = clamp(o.sq, -0.2, 0.25) * 0.6; pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);

  R.fk(B.root);
  const yaw = k.yaw - sw * 0.1 * walk, twist = o.twist - gs * 0.25 * gm + sw * 0.12 * walk;
  const lean = lean0 + 0.12 * walk + 0.1 * fly;
  B.hips.position.x += o.hx + cw * 0.015 * walk; B.hips.position.y += hy - 0.008 + Math.abs(sw) * 0.012 * walk; B.hips.position.z += o.hz;
  R.rot(B.hips, lean * 0.15, yaw, o.side * 0.3 + cw * 0.08 * walk);
  R.rot(B.spine, lean * 0.4, twist * 0.5, o.side * 0.35);
  R.rot(B.chest, lean * 0.4, twist * 0.5, o.side * 0.35);
  const br = Math.sin(t * 2.2) * 0.01 * live + clamp(o.puff, 0, 1.5) * 0.05 + jig * 0.3;
  B.spine.scale.set(1 + br, 1, 1 + br); B.chest.scale.set(1 / (1 + br), 1, 1 / (1 + br));

  const open = (st.open = clamp(st.jaw.follow(clamp(o.mouth - 0.2 * gm, 0, 1.3), dt, 1.4), 0, 1.3));
  const hp = o.hp + 0.15 * gm + hs - open * 0.06 - fly * 0.4, hyaw = clamp(o.hyaw, -1.2, 1.2);
  R.rot(B.neck, hp * 0.4, hyaw * 0.4, o.hr * 0.4);
  R.rot(B.head, hp * 0.6, hyaw * 0.6, o.hr * 0.6);
  B.maw.rotation.x = open * 0.36;

  for (const S of st.sides) {
    const { s, sg } = S;
    const el = clamp(ARM.el + k['el' + s] + as + Math.max(0, lean) * 0.5 * live + 0.3 * fly, -1.4, 1.0);
    const az = clamp(ARM.az + k['az' + s] + gs * sg * 0.7 * gm - sw * sg * 0.45 * walk - 0.6 * fly, -0.8, 1.6);
    const bd = clamp(ARM.bd + k['bd' + s] - (s === 'L' ? 0.4 * gm : 0), -0.3, 1.8);
    const cu = ARM.cu + k['cu' + s];
    armDir(_a, sg, el, az); armDir(_b, sg, Math.min(1.45, el + bd + Math.sin(t * 16 + sg) * 0.12 * k.pat), az + cu + Math.cos(t * 16 + sg) * 0.15 * k.pat);
    aim(_q, _a, S.pole).multiply(S.i1); S.arm.quaternion.copy(_q);
    aim(_q2, _b, S.pole).multiply(S.i2); S.fore.quaternion.copy(_q).invert().multiply(_q2);
    _d.crossVectors(S.d2, S.back).normalize();
    S.hand.quaternion.setFromAxisAngle(_d, -k.wr - 0.1 - Math.sin(t * 16 + sg) * 0.4 * k.pat);

    // legs
    stepCycle(st.gait + (sg > 0 ? 0 : 0.5), st.cyc);
    const L = S.leg, toe = k.toe + air * 0.7 + st.cyc[1] * 0.3 * walk;
    _t.copy(L.rest); _t.x += sg * o.fx; _t.z += o['fz' + s] + st.cyc[0] * 0.07 * walk - 0.05 * air;
    _t.y += Math.max(0, o['fy' + s]) + st.cyc[1] * 0.05 * walk + 0.03 * air + Math.sin(clamp(toe, 0, 1.3)) * 0.14 * (1 - air) * live;
    euler(_fq, toe, yaw * 0.5, 0);
    L.solve(_t, L.pole, _fq);
  }

  // wings
  const fold = st.fold.follow(clamp(o.fold + 0.1 * (1 - bat) * (1 - air), -1, 1.2), dt, 1.5), flap = st.flap.follow(o.flap + Math.sin(t * 2.2) * 0.04, dt, 1.5);
  for (const S of st.sides) {
    const { w, sg } = S, f1 = Math.max(0, fold), g = Math.max(0, -fold);
    wrot(w.arm, w, sg, flap * 0.5 - f1 * 0.3 + st.beat * 0.25, f1 * 0.7 - g * 0.8 - wv(0) * A * 0.4, wv(0) * A);
    wrot(w.hand, w, sg, -f1 * 0.5 + flap * 0.2, f1 * 0.3 - g * 0.5, wv(0.8) * A * 0.35);
    wrot(w.tip, w, sg, -f1 * 0.2, 0, wv(1.5) * A * 0.4);
    wrot(w.rib, w, sg, f1 * 0.4, 0, wv(1.2) * A * 0.2);
  }

  R.all(); refresh(B.root);
  if (dn > 0 || o.y > 0 || fly > 0) {
    pivot.updateMatrix();
    const lo = lowest(st.probes, pivot.matrix);
    if (lo < 0) pivot.position.y -= lo;
  }

  // tail, laid out against the real ground whatever way the body is tipped
  const wag = Math.max(0, o.wag - 0.6 * gm) + walk * 0.6;
  st.wag += dt * (2.2 + wag * 4);
  const curl = st.curl.follow(o.tCurl, dt, 2), lift = st.lift.follow(o.tLift - 0.1 * gm, dt, 1.5);
  euler(_tq, 0, yaw * 0.6, 0);
  if (dn > 0) _tq.slerp(B.hips.userData.wq, dn);
  _q2.copy(pivot.quaternion).invert();
  const up = _c.set(0, 1, 0).applyQuaternion(_q2), floor = -pivot.position.y / pivot.scale.y;
  st.tail.pose(_tq, (i, fr, b) => {
    b.yaw = (i === 0 ? -0.35 : -0.12) * (1 - fly * 0.7) * live + curl * 0.18 + Math.sin(st.wag - i * 0.7) * (0.035 + 0.07 * wag) * (0.5 + fr) * live;
    b.pitch = lift * 0.1 + Math.sin(st.wag * 0.6 - i * 0.6) * 0.015 * live + (i < 2 ? -0.15 : -0.06) * fly + Math.sin(st.ph * 0.4 - i) * 0.04 * fly;
    if (dn > 0) { b.to = _d.copy(LIE[i]).applyQuaternion(_q2); b.mix = smooth(0, 0.8, dn); }
  }, floor, up);

  for (const S of st.sides) {
    const sg = S.sg, perk = clamp(o.angry, 0, 1) * 0.5 + clamp(o.wide, 0, 1);
    S.ant.update(dt, (j, p) => {
      p.y += Math.sin(t * 2.4 - j * 0.8 + sg) * 0.004 * live + perk * 0.006 - dn * 0.012;
      p.z += Math.sin(t * 1.9 - j * 0.7 + sg * 2) * 0.004 * live - (walk + fly * 2) * 0.006;
      p.y += burst(t, 5, 0.6, sg) * Math.sin(t * 25) * 0.006 * live;
    });
  }
}

export default dragon({
  id: 'dragonite', size: 2.3, height: 1.0, radius: 0.42, center: 0.5, bounds: [[-0.42, 0, -0.62], [0.42, 1.05, 0.27]],
  res: 0.0045, tris: 16000, floor: 0.002, blend: 0.04, skinSoft: 0.02,
  base: { c: 0xf8b04a, c2: 0xf09a38, lo: 0.1, hi: 0.9 },
  colors: { belly: { c: 0xfbf0c8, c2: 0xf0dca8 }, claw: { c: 0xffffff, c2: 0xd8d8e0 }, wing: { c: 0x40c0b8, c2: 0x1e8a98 }, limb: 0x000000, stripe: 0xa88a58 },
  shiny: { base: { c: 0x9aa860, c2: 0x7e8c48 }, belly: { c: 0xf6ecc8, c2: 0xe6d6a4 }, wing: { c: 0xf0603a, c2: 0xb02a24 }, stripe: 0x9a8458 },
  shinyEyes: { color: 0x5a3020, color2: 0xb07040, color3: 0x1e100a },
  line: 0x5a2c10, ao: 0xd8a8a0, glow: 0xffc060, outline: 0x8a4a18,
  shinyLook: { line: 0x2c3010, ao: 0xb0b0a0, glow: 0xff9060, outline: 0x3c4418 },
  maw, mouthAt: [0, 0.765, 0.27], mouthBone: 'head',
  build, refine, shade, rig, pose,
  post(ctx, st) { ctx.u.uFace.value.x = st.open; ctx.u.uD.value.set(0, clamp(st.k.fire, 0, 1), 0, 0); },
  anim: { plan: 'biped', stride: 1e-6, lift: 1e-6, waddle: 0, energy: 0.7, clips, fast, fidgets,
    battle: K.pose({ hy: -0.02, yaw: 0.12, twist: -0.05, lean: 0.12, hp: -0.08, hyaw: -0.08, el: 0.3, az: 0.45, bd: 0.55, cu: 0.1, fx: 0.02, fzL: 0.04, fzR: -0.04, angry: 0.5, tLift: 0.2, wag: 0.4, flap: 0.2, beat: 0.15 }),
    windup: K.pose(wind), strike: K.pose(punch) },
});
