import * as THREE from 'three';
import { mon, controls, ungait, Lag, ball, tube, sample, path, chainW, add, sub, mul, mix, norm, cross, dot, len, clamp, lerp, smooth, rng, f, pivotAbout, stepCycle } from '../families/kangaskhan.js';

// Tangela: a tangle of blue vines with two wide eyes and red feet.

const CEN = [0, 0.46, 0], R = 0.33;
const FY = CEN[1] + 0.04; // eye height
const FOOT = [0.2, 0.1, 0.07];
const O = (x, y, z) => [x, y + CEN[1] - 0.52, z]; // layout authored around y = .52

// Clusters of vines that shift as a group.
const CL = [[0, 1, 0.1], [0.9, 0.4, 0.1], [-0.9, 0.4, 0.1], [0.8, -0.5, 0.2], [-0.8, -0.5, 0.2], [0.4, 0.4, -1], [-0.4, 0.3, -1], [0, -0.6, -0.8]].map(norm);
const clusterOf = (d) => { let b = 0, m = -9; CL.forEach((c, i) => { const k = dot(c, d); if (k > m) { m = k; b = i; } }); return 'cl' + b; };

const onBall = (d, r) => add(CEN, [d[0] * 1.08, d[1] * 0.95, d[2]], r);
const inFace = (p, pad = 0) => p[2] > 0.05 && Math.hypot(p[0] / (0.19 + pad), (p[1] - FY) / (0.11 + pad)) < 1;

// Hand-placed vines framing the face: [x, y, lift].
const front = (x, y0, lift = 0) => {
  const y = y0 + CEN[1] - 0.52, dx = x / 1.08, dy = (y - CEN[1]) / 0.95, z = Math.sqrt(Math.max(0.004, R * R - dx * dx - dy * dy));
  return [x, y, z + lift];
};
const FRAME = [
  // brow arch on the viewer's left, curling into a loop
  { r: 0.037, pts: [front(-0.31, 0.58, -0.06), front(-0.28, 0.7, 0.02), front(-0.19, 0.79, 0.05), front(-0.08, 0.8, 0.06), front(-0.03, 0.73, 0.07), front(-0.08, 0.675, 0.075), front(-0.16, 0.69, 0.06), front(-0.17, 0.76, 0.02), front(-0.11, 0.84, -0.05)] },
  // right brow loop
  { r: 0.036, pts: [front(0.0, 0.85, -0.06), front(0.03, 0.77, 0.03), front(0.06, 0.7, 0.065), front(0.13, 0.685, 0.075), front(0.2, 0.73, 0.065), front(0.17, 0.8, 0.04), front(0.1, 0.79, 0.02), front(0.11, 0.72, 0.0), front(0.2, 0.68, -0.06)] },
  { r: 0.032, pts: [front(-0.08, 0.86, -0.05), front(-0.02, 0.8, 0.02), front(0.01, 0.72, 0.03), front(-0.03, 0.69, 0.02), front(-0.1, 0.72, -0.05)] },
  // cheeks
  { r: 0.036, pts: [front(-0.1, 0.71, -0.02), front(-0.18, 0.665, 0.04), front(-0.225, 0.58, 0.055), front(-0.21, 0.49, 0.055), front(-0.15, 0.435, 0.045), front(-0.11, 0.36, 0.03), front(-0.17, 0.3, 0.0), front(-0.25, 0.33, -0.07)] },
  { r: 0.036, pts: [front(0.17, 0.72, -0.03), front(0.205, 0.65, 0.04), front(0.215, 0.56, 0.055), front(0.2, 0.48, 0.06), front(0.26, 0.43, 0.06), front(0.32, 0.48, 0.04), front(0.3, 0.56, 0.01), front(0.26, 0.52, -0.07)] },
  // chin knot
  { r: 0.038, pts: [front(-0.22, 0.4, -0.05), front(-0.14, 0.445, 0.04), front(-0.06, 0.45, 0.065), front(0.0, 0.405, 0.075), front(-0.02, 0.335, 0.065), front(-0.09, 0.33, 0.045), front(-0.1, 0.4, 0.02), front(-0.03, 0.43, 0.0), front(0.05, 0.38, -0.06)] },
  { r: 0.038, pts: [front(-0.06, 0.36, -0.05), front(-0.01, 0.43, 0.03), front(0.07, 0.455, 0.065), front(0.14, 0.425, 0.075), front(0.15, 0.35, 0.065), front(0.08, 0.31, 0.05), front(0.03, 0.37, 0.03), front(0.08, 0.42, 0.0), front(0.16, 0.4, -0.06)] },
  { r: 0.035, pts: [front(0.1, 0.48, -0.04), front(0.16, 0.465, 0.04), front(0.21, 0.41, 0.05), front(0.2, 0.33, 0.05), front(0.12, 0.27, 0.04), front(0.03, 0.27, 0.03), front(-0.04, 0.29, -0.06)] },
  { r: 0.034, pts: [front(-0.3, 0.52, -0.06), front(-0.3, 0.45, 0.03), front(-0.25, 0.4, 0.06), front(-0.2, 0.44, 0.075), front(-0.22, 0.51, 0.08), front(-0.28, 0.54, 0.06), front(-0.32, 0.6, 0.02), front(-0.3, 0.67, -0.06)] },
];

// Loose tendrils with their own bones.
const TENDRILS = [
  { r: 0.03, pts: [[-0.15, 0.78, 0.06], [-0.21, 0.86, 0.09], [-0.22, 0.93, 0.11], [-0.19, 0.97, 0.13]] },
  { r: 0.03, pts: [[0.2, 0.76, -0.04], [0.28, 0.83, -0.02], [0.34, 0.84, 0.02], [0.37, 0.8, 0.05]] },
  { r: 0.03, pts: [[0.28, 0.42, 0.06], [0.37, 0.41, 0.11], [0.42, 0.44, 0.15], [0.43, 0.49, 0.17]] },
  { r: 0.03, pts: [[-0.28, 0.44, -0.05], [-0.37, 0.41, -0.05], [-0.43, 0.43, -0.03], [-0.45, 0.48, -0.01]] },
  { r: 0.03, pts: [[0.05, 0.8, -0.15], [0.07, 0.89, -0.21], [0.12, 0.93, -0.25], [0.17, 0.92, -0.26]] },
  { r: 0.03, pts: [[-0.1, 0.55, -0.28], [-0.14, 0.58, -0.38], [-0.2, 0.57, -0.43], [-0.24, 0.52, -0.44]] },
  { r: 0.03, pts: [[0.15, 0.42, -0.25], [0.21, 0.39, -0.34], [0.28, 0.4, -0.38], [0.31, 0.45, -0.38]] },
].map((T, i) => { const pts = T.pts.map((p) => O(...p)); return { ...T, pts, i, c: path(pts), bones: [0, 1, 2].map((j) => `td${i}_${j}`) }; });
const TJ = [0, 0.3, 0.62];

// Whips are built straight, pointing forward, and curled at runtime.
const WJ = [0, 0.25, 0.5, 0.75], WL = 0.42;
const WHIPS = [1, -1].map((sg, i) => {
  const a = [sg * 0.23, FY + 0.06, 0.17], b = [sg * 0.23, FY + 0.06, 0.17 + WL];
  return { sg, i, c: (t) => mix(a, b, t), bones: WJ.map((_, j) => `wh${i}_${j}`) };
});

function build(S, def) {
  S.bone('hips', 'root', [0, CEN[1] - 0.08, 0]);
  S.ball(CEN, [R * 1.08 * 0.95, R * 0.95 * 0.95, R * 0.95]);
  S.ball([0, FY, 0.12], [0.2, 0.14, 0.195], { k: 0.05 });
  CL.forEach((c, i) => S.bone('cl' + i, 'hips', onBall(c, R * 0.5)));
  for (const T of TENDRILS) T.bones.forEach((b, j) => S.bone(b, j ? T.bones[j - 1] : 'hips', T.c(TJ[j])));
  for (const W of WHIPS) W.bones.forEach((b, j) => S.bone(b, j ? W.bones[j - 1] : 'hips', W.c(WJ[j])));
  S.both(() => S.bone('pawL', 'hips', [FOOT[0], 0.2, FOOT[2] - 0.02]));
  S.mouth({ at: [0, FY - 0.06, 0.38], n: [0, 0, 1], none: true });
  S.eyes({ at: [0, -50, 0], n: [0, 0, 1], w: 0.01, h: 0.01, color: 0x14141c });
  def.glslFace = `{
    vec2 e = vec2(q.x - .088, p.y - ${f(FY)});
    if (p.z > .15 && length(e) < .14) {
      float blink = uEye.x, angry = uEye.y, happy = uEye.z, hurt = uEye.w;
      vec2 er = vec2(.058, .066) * (1. + uEye2.z * .12);
      e = cRot(-.08) * e;
      float ux = clamp(e.x / er.x, -1.3, 1.3), bow = max(1. - ux * ux, 0.), ob = 1. - blink, cy = -er.y * .2;
      float top = mix(er.y * 1.2, cy, blink) - angry * (er.y * .75 - er.y * .55 * ux) * ob;
      float bot = mix(-er.y * 1.2, cy, blink) + angry * er.y * .15 * ob - bow * er.y * .1;
      float ap = max(cEll(e, er), max(e.y - top, bot - e.y));
      float emo = smoothstep(.35, .6, max(happy, hurt));
      float vis = (1. - emo) * (1. - smoothstep(.88, 1., blink));
      vec3 ec = mix(uWhite, uWhite * vec3(.72, .74, .82), smoothstep(.05, .3, e.y / er.y + angry * .5) * .8);
      vec2 ip = e - vec2(-er.x * .08, er.y * (.3 - angry * .35)) - vec2(uEye2.x * side, uEye2.y) * er * .3;
      ec = mix(ec, uIris, cFill(cEll(ip, vec2(.009, .011) * (1. - uEye2.z * .2))));
      float inside = cFill(ap) * vis;
      col = mix(col, ec, inside); gEye = inside;
      float cw = .045, cx = clamp(e.x / cw, -1., 1.);
      float closed = cFill(max(abs(e.y - cy + (1. - cx * cx) * .01) - .006, abs(e.x) - cw)) * smoothstep(.8, .95, blink) * (1. - emo);
      float hap = cFill(max(abs(e.y - ((1. - cx * cx) * .035 - .015)) - .008 * (1. - .4 * cx * cx), abs(e.x) - cw)) * smoothstep(.35, .6, happy);
      float hd = cFill(min(fStroke(e, vec2(.032, .032), vec2(-.03, 0.), .006, .009), fStroke(e, vec2(.032, -.032), vec2(-.03, 0.), .006, .009))) * smoothstep(.35, .6, hurt);
      float st = max(closed, max(hap, hd));
      col = mix(col, uWhite, st); gEye = max(gEye, st);
    }
  }`;
}

// Generated vines wandering over the ball; some tie a loose loop.
function vines() {
  const rnd = rng(1140), out = [];
  // candidate spots, filled greedily from the emptiest
  const M = 160, spots = [], cover = new Float32Array(M);
  for (let i = 0; i < M; i++) { const y = 1 - (2 * (i + 0.5)) / M, rr = Math.sqrt(1 - y * y), a = i * 2.39996; spots.push([Math.cos(a) * rr, y, Math.sin(a) * rr]); }
  const mark = (p) => { const d = norm(sub(p, CEN)); for (let i = 0; i < M; i++) { const k = dot(d, spots[i]); if (k > 0.95) cover[i] += (k - 0.95) * 20; } };
  for (const v of FRAME) v.pts.forEach(mark);
  for (let i = 0; i < M; i++) { if (inFace(onBall(spots[i], R), 0.1)) cover[i] = 99; if (spots[i][1] < -0.8) cover[i] += 3; }
  for (let i = 0; i < 44; i++) {
    let best = 0; for (let k = 1; k < M; k++) if (cover[k] < cover[best]) best = k;
    const mid = spots[best];
    let t = norm(cross(mid, norm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5])));
    const layer = (i % 3) * 0.014, sg = rnd() < 0.5 ? -1 : 1, loopy = i % 3 === 1, ph = rnd() * 6, turnL = 0.7 + rnd() * 0.3;
    const n = loopy ? 10 : 7;
    let d = norm(add(mid, t, loopy ? -0.3 : -0.8));
    t = norm(add(t, d, -dot(t, d)));
    const pts = [];
    for (let k = 0; k <= n; k++) {
      const u = k / n, sink = Math.min(smooth(0, 0.2, u), smooth(1, 0.8, u));
      let lift = 0.012 + layer + 0.014 * Math.sin(u * 8 + ph) - (1 - sink) * 0.08;
      let turn = sg * 0.5 * Math.sin(u * 4.5 + ph), stp = 0.28;
      if (loopy && u > 0.15 && u < 0.85) { turn = sg * turnL; stp = 0.24; lift += 0.04 * Math.sin(((u - 0.15) / 0.7) * Math.PI); }
      const p = onBall(d, R + lift); pts.push(p); if (sink > 0.5) mark(p);
      t = norm(add(mul(t, Math.cos(turn)), cross(d, t), Math.sin(turn)));
      let nd = norm(add(d, t, stp));
      if (inFace(onBall(nd, R), 0.06)) { t = norm(add(mul(t, -0.5), [d[0], d[1] - 0.1, -0.6], 1.5)); nd = norm(add(d, t, 0.25)); }
      d = nd; t = norm(add(t, d, -dot(t, d)));
    }
    cover[best] += 2;
    out.push({ pts, r: 0.038 + rnd() * 0.008, tint: rnd() });
  }
  return out;
}

function vine(P, pts, r, w, tint, o = {}) {
  const c = o.c || path(pts), nv = o.nv || Math.max(8, Math.round(c.len / (o.step || 0.05)));
  tube(P, sample(c, nv), (a, t) => {
    const k = o.tip && t > 0.55 ? lerp(1, 0.4, ((t - 0.55) / 0.45) ** 1.4) : 1;
    return [Math.cos(a) * r * k, Math.sin(a) * r * k * 0.9];
  }, (t, a, x, y, p) => {
    const rel = sub(p, CEN), depth = len([rel[0] / 1.08, rel[1] / 0.95, rel[2]]) - R;
    return { w: typeof w === 'function' ? w(t) : w, ext: [t, tint, Math.sin(a), 1], ao: clamp(0.3 + ((depth + 0.05) / 0.12) * 0.7, 0.3, 1) };
  }, { nu: o.nu || 6, phase: 0.25, up: o.up || ((t, C) => norm(sub(C, CEN))), cap: !!o.tip });
}

function parts(P) {
  for (const v of vines()) vine(P, v.pts, v.r, clusterOf(norm(sub(v.pts[v.pts.length >> 1], CEN))), v.tint);
  FRAME.forEach((v, i) => vine(P, v.pts, v.r, 'hips', (i * 0.37) % 1, { nu: 8, step: 0.036 }));
  for (const T of TENDRILS) vine(P, T.pts, T.r, (t) => chainW(['hips', ...T.bones], [0, 0.08, 0.3, 0.62], t, 0.1), (T.i * 0.61) % 1, { c: T.c, tip: true, nv: 10, nu: 7 });
  for (const W of WHIPS) vine(P, null, 0.032, (t) => chainW(W.bones, WJ, t, 0.12), 0.4 + W.i * 0.3, { c: W.c, tip: true, nv: 20, nu: 8, up: [0, 1, 0] });

  P.both(() => {
    const yaw = 0.35, F = [Math.sin(yaw), 0, Math.cos(yaw)], X = [F[2], 0, -F[0]];
    ball(P, FOOT, 0.1, { w: 'pawL', ax: X, ay: [0, 1, 0], az: F, nu: 16, nv: 10,
      shape: (d) => {
        const toe = 1 + 0.12 * d[2];
        let y = d[1] * 0.105; if (y < -0.07) y = -0.07 + (y + 0.07) * 0.8;
        return [d[0] * 0.092 * toe, y, d[2] * 0.13 + 0.03];
      },
      ext: (d) => [d[1], d[2], 0, 2], ao: (d) => 0.7 + 0.3 * smooth(0.9, 0.3, d[1]) });
  });
}

const glslHead = `
// Painted undergrowth so gaps between vines read as more vines.
float kUnder(vec3 d) {
  float a = sin(d.x * 13. + sin(d.y * 7.) * 2.2 + d.z * 5.);
  float b = sin(d.y * 12. + sin(d.z * 8.) * 2. + d.x * 6.);
  float c = sin(d.z * 11. + sin(d.x * 9.) * 2.4 + d.y * 4.);
  return max(max(a, b * .95), c * .9);
}`;
const glsl = `{
  if (vExt.w < .5) {
    vec3 d = normalize(p - vec3(0., ${f(CEN[1])}, 0.));
    float u = kUnder(d);
    float fd = length(vec2(p.x / .23, (p.y - ${f(FY)}) / .145));
    float dark = p.z > 0. ? 1. - smoothstep(.95, 1.35, fd) : 0.;
    col = mix(uPal2[1] * mix(.35, .8, smoothstep(.0, 1., u)), uPal[4], dark);
  } else if (vExt.w < 1.5) {
    col = mix(uPal2[1], uPal[1], smoothstep(.1, .85, p.y));
    col *= .92 + .14 * vExt.y;
    col = mix(col, uPal[2], smoothstep(.6, 1., vExt.z) * .15);
    gSheen = .8; gSpec = .05;
    gGlow = uFace.z * .12 * (.5 + .5 * sin(vExt.x * 8. - uFace.w * 10. + vExt.y * 6.));
  } else {
    col = mix(uPal2[3], uPal[3], smoothstep(-.6, .5, vExt.x));
    col = mix(col, uPal2[3] * .8, smoothstep(-.64, -.7, vExt.x));
    gSheen = .6;
  }
}`;

// ---------------------------------------------------------------- animation
// whip: lash forward (+) or draw back (-). spread: vines puff out. droop: tendrils sag. kick: feet paddle.
const C = controls({ whipL: 'aux', whipR: 'aux2', spread: 'flap', droop: 'fold', kick: 'beat', wig: 'ear' });

const wind = { hz: -0.06, hy: -0.03, lean: -0.3, twist: -0.25, sq: 0.1, angry: 1, whipL: -0.4, whipR: -1, spread: -0.3, fzL: 0.03 };
const lash = { hz: 0.1, hy: -0.01, lean: 0.25, twist: 0.25, sq: -0.08, angry: 1, whipR: 1, whipL: -0.6, spread: 0.4, fzL: 0.08, fzR: -0.04 };
const lash2 = { hz: 0.12, hy: -0.01, lean: 0.28, twist: -0.25, sq: -0.06, angry: 1, whipL: 1, whipR: 0.3, spread: 0.5, fzR: 0.08, fzL: 0.0 };
const inhale = { hz: -0.05, hy: -0.03, lean: -0.3, sq: 0.12, angry: 0.8, spread: -0.8, whip: -0.6, glow: 0.5, puff: 1 };
const exhale = { hz: 0.07, hy: -0.02, lean: 0.25, sq: -0.06, angry: 1, spread: 1, whip: 0.8, glow: 0.7, shake: 0.5, wig: 1, fx: 0.03 };
const hit = { z: -0.08, hz: -0.03, lean: -0.4, hr: 0.25, sq: 0.12, hurt: 1, spread: 1, whip: 0.3, wig: 1, fyL: 0.05, fzL: 0.06 };
const land = { hy: -0.03, sq: 0.14, happy: 1, spread: 0.5, droop: 0.3, wig: 1 };
const cheer = { y: 0.16, sq: -0.1, lean: -0.15, happy: 1, spread: 1, droop: -0.8, wig: 1.5, fy: 0.04, fx: 0.03, kick: 1, whip: 0.3 };
const ko = { down: 1, blink: 1, droop: 1, spread: 0.6, sq: 0.06 };
const crouch = { hy: -0.03, sq: 0.14, lean: 0.15, spread: -1, droop: 0.5 };
const guard = { hy: -0.04, sq: 0.12, lean: 0.2, spread: -1.2, droop: 0.6, whip: -0.2, blink: 0.5, angry: 0.8, fx: 0.02 };
const charge = { hy: -0.04, sq: 0.1, lean: 0.1, angry: 1, glow: 0.5, shake: 0.4, spread: -0.8, whip: -0.5, wig: 0.6, fx: 0.03 };
const taunt = (s) => ({ side: 0.3 * s, hx: -0.03 * s, hr: 0.2 * s, lean: -0.15, angry: 0.5, wig: 1.5, spread: 0.6, droop: -0.5, [s > 0 ? 'fyL' : 'fyR']: 0.05, [s > 0 ? 'whipL' : 'whipR']: 0.6, fx: 0.02 });

const anim = {
  plan: 'biped', fall: 'none', cadence: 12, stride: 0, lift: 0, energy: 1.1,
  battle: C.stance({ hy: -0.015, lean: 0.1, angry: 0.55, spread: 0.3, wig: 0.3, whip: 0.15, fzL: 0.03, fzR: -0.03, fx: 0.01 }),
  windup: C.stance(wind), strike: C.stance({ ...lash, whipL: 0.8 }),
  ...C.set({
    intro: [1.3, [[0, { ...crouch, sq: 0.22, blink: 1, spread: -1.4 }], [0.14, { ...crouch, spread: -1.3 }], [0.3, { y: 0.16, sq: -0.12, spread: 1.3, droop: -0.8, wide: 1, fy: 0.04, fx: 0.03, wig: 1 }, 'out'],
      [0.44, { ...land, happy: 0, angry: 0.6 }, 'in'], [0.58, { lean: -0.2, sq: -0.06, spread: 1, droop: -0.6, whip: 0.5, angry: 0.9, wig: 1.5, shake: 0.4 }, 'back'], [0.82, { lean: -0.15, spread: 0.8, droop: -0.5, whip: 0.4, angry: 0.9, wig: 1.2 }], [1, {}]]],
    attack: [0.8, [[0, {}], [0.25, wind, 'out'], [0.4, lash, 'snap'], [0.6, lash2, 'snap'], [0.78, { ...lash2, hz: 0.08, whipL: 0.8 }], [1, {}]]],
    shoot: [1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, hz: 0.05, shake: 0.3 }], [1, {}]]],
    charge: [1.1, [[0, {}], [0.25, charge, 'out'], [0.85, { ...charge, hy: -0.05, glow: 1, shake: 1, wig: 1.5, spread: 0.2, droop: -0.6 }], [1, {}]]],
    hit: [0.6, [[0, { ...hit, sq: 0.18 }], [0.2, hit, 'out'], [0.55, { hz: -0.01, lean: 0.12, angry: 0.6, blink: 0.4, spread: -0.4 }], [1, {}]]],
    faint: [1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, side: 0.3, fyL: 0 }, 'out'], [0.45, { down: 0.25, blink: 0.8, side: -0.3, droop: 0.8 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.035, sq: 0.1 }, 'out'], [1, ko]]],
    guard: [0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.75, guard], [1, {}]]],
    happy: [1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.3, twist: 0.3 }, 'out'], [0.8, land, 'in'], [1, {}]]],
    taunt: [1.2, [[0, {}], [0.18, taunt(1), 'back'], [0.38, taunt(-1)], [0.58, taunt(1)], [0.78, taunt(-1)], [1, {}]]],
  }),
  fidgets: [
    C.clip(2.4, [[0, {}], [0.2, { hyaw: 0.9, hr: 0.25, wide: 0.6 }], [0.45, { hyaw: 0.9, hr: 0.25 }], [0.65, { hyaw: -0.8, hr: -0.2 }], [0.85, { hyaw: -0.8, hr: -0.2 }], [1, {}]]),
    C.clip(1.4, [[0, {}], [0.15, { side: 0.25, hr: 0.3, blink: 1, wig: 2, spread: 0.8 }], [0.3, { side: -0.25, hr: -0.3, blink: 1, wig: 2, spread: 0.8 }], [0.45, { side: 0.22, hr: 0.25, blink: 1, wig: 2, spread: 0.8 }], [0.6, { side: -0.18, hr: -0.2, blink: 1, wig: 1.5, spread: 0.5 }], [0.8, { happy: 1 }], [1, {}]]),
    C.clip(2.2, [[0, {}], [0.3, { whipR: 0.5, hyaw: -0.5, hr: -0.2, wide: 0.5, wig: 0.5 }], [0.5, { whipR: 0.7, whipL: 0.4, hyaw: -0.3, wig: 1 }], [0.75, { whipL: 0.6, hyaw: 0.5, hr: 0.2, wig: 0.6 }], [1, {}]]),
  ],
};

const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const _q = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _v = new THREE.Vector3();
const turn = (b, ax, a) => { if (a) b.quaternion.premultiply(_q.setFromAxisAngle(ax, a)); };

function rig(ctx) {
  const { B } = ctx, K = {};
  const lag = new Lag(100, 8);
  const cl = CL.map((c, i) => ({ b: B['cl' + i], d: new THREE.Vector3(...c), ax: new THREE.Vector3().crossVectors(new THREE.Vector3(...c), AY).normalize() }));
  const td = TENDRILS.map((T) => {
    const dir = new THREE.Vector3(...sub(T.pts[T.pts.length - 1], T.pts[0])).normalize();
    const lift = new THREE.Vector3().crossVectors(dir, AY).normalize();
    return { T, b: T.bones.map((n) => B[n]), lift };
  });
  const wh = WHIPS.map((W) => ({ ...W, b: W.bones.map((n) => B[n]) }));
  let wig = 0;
  return (c) => {
    ungait(c);
    const { o, t, dt, mv, gait, pivot } = c; C.read(o, K);
    const dn = clamp(o.down, 0, 1), live = 1 - dn;
    lag.step(o, dt, 10, 0.5);
    wig += dt * (2 + K.wig * 9 + mv * 5);
    const s = Math.sin(gait), co = Math.cos(gait), hop = Math.abs(co);

    pivot.position.set(o.x + Math.sin(t * 71) * o.shake * 0.006, Math.max(0, o.y) + hop * 0.03 * mv, o.z);
    pivot.rotation.set(o.tilt, o.spin, o.roll);
    const sq = clamp(o.sq + (0.03 - hop * 0.05) * mv, -0.25, 0.3) * 0.8;
    pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
    if (dn > 0) pivotAbout(c, CEN, -dn * 0.3, -dn * 0.2, -dn * 0.75);

    const h = B.hips;
    h.position.copy(h.userData.rest);
    h.position.x += o.hx + s * 0.012 * mv; h.position.y += o.hy; h.position.z += o.hz;
    h.rotation.set(clamp(o.lean * 0.7 + o.hp * 0.5, -0.5, 0.5) + 0.1 * mv, o.twist * 0.6 + clamp(o.hyaw * 0.45, -0.4, 0.4) + s * 0.1 * mv, o.side * 0.7 + o.hr * 0.6 + s * 0.12 * mv);
    h.scale.setScalar(1);

    const sp = clamp(K.spread, -1, 1.2) + o.puff * 0.4;
    cl.forEach(({ b, d, ax }, i) => {
      const br = Math.sin(t * 2.4 + i * 1.7) * 0.006 * live + Math.sin(wig * 1.3 + i * 2.1) * 0.012 * K.wig;
      b.position.addScaledVector(d, sp * 0.022 + br + (d.y < 0 ? 0 : -K.droop * 0.01));
      b.position.y -= Math.max(0, K.droop) * 0.012;
      b.quaternion.identity();
      if (ax.lengthSq() > 0.5) turn(b, ax, Math.sin(wig + i * 2.4) * (0.03 * live + 0.06 * K.wig));
      turn(b, AX, lag.z * 0.15); turn(b, AZ, -lag.x * 0.15);
    });

    for (const { T, b, lift } of td) {
      const ph = T.i * 1.9;
      for (let j = 0; j < 3; j++) {
        const bn = b[j]; bn.quaternion.identity();
        const k = j ? 0.8 : 0.6;
        const sway = Math.sin(t * 2.3 + ph - j * 0.8) * 0.1 * live + Math.sin(wig + ph - j) * (0.22 * K.wig + 0.1 * mv);
        turn(bn, lift, (Math.sin(t * 1.9 + ph * 1.3 - j) * 0.08 * live - K.droop * 0.3 + sp * 0.08 + lag.y * 0.6) * k);
        turn(bn, AY, sway * k);
        turn(bn, AX, lag.z * 0.5 * k); turn(bn, AZ, -lag.x * 0.5 * k);
      }
    }
    for (const W of wh) {
      const w = K[W.sg > 0 ? 'whipL' : 'whipR'], fw = clamp(w, 0, 1.2), bk = clamp(-w, 0, 1), f1 = Math.min(fw, 1);
      const ext = lerp(0.75, 1.3, f1);
      for (let j = 0; j < 4; j++) {
        const b = W.b[j], ph = W.i * 2.3 - j * 0.9;
        const sway = Math.sin(t * 2.3 + ph) * 0.08 * live + Math.sin(wig + ph) * (0.15 * K.wig + 0.08 * mv);
        // rest: arch out and curl down. lash: straight ahead. windup: raised and swept back.
        let pitch = lerp(j ? 0.6 : -0.6, j ? 0.06 : -0.15, f1), yaw = lerp(j ? -0.2 : 1.1, j ? -0.1 : 0.5, f1);
        pitch = lerp(pitch, j ? 0.45 : -1.1, bk); yaw = lerp(yaw, j ? 0.3 : 1.9, bk);
        pitch += K.droop * 0.15 + lag.y * 0.3 + Math.sin(t * 18 + ph) * 0.08 * f1;
        b.rotation.set(pitch + sway * 0.5, (yaw + sway) * W.sg, 0, 'YXZ');
        if (j) b.position.multiplyScalar(ext);
      }
    }

    _qi.copy(h.quaternion).invert();
    ['L', 'R'].forEach((n, i) => {
      const sg = i ? -1 : 1, b = B['paw' + n];
      const [st, lf] = stepCycle(gait + i * Math.PI);
      _v.copy(b.userData.bind);
      _v.x += sg * o.fx; _v.z += o['fz' + n] + o.hz * 0.5 + st * 0.08 * mv + Math.sin(t * 16 + sg * 1.5) * 0.04 * K.kick;
      _v.y += Math.max(0, o['fy' + n]) + lf * 0.06 * mv;
      // express the planted target in hip space
      const planted = _v.sub(h.position).applyQuaternion(_qi);
      b.position.copy(planted).lerp(b.userData.rest, dn);
      b.quaternion.copy(_qi).slerp(_q.identity(), dn);
      b.quaternion.multiply(_q.setFromAxisAngle(AX, -st * 0.25 * mv * lf - o['fy' + n] * 4 - dn * 0.3));
    });
  };
}

export default mon({
  id: 'tangela', size: 1.4, height: 0.9, radius: 0.45, center: 0.45,
  res: 0.012, tris: 1000, aoReach: 0.1,
  base: 0x1c2c44,
  colors: { vine: { c: 0x5c9cd6, c2: 0x3c6caa }, sheen: 0xa8d4f4, foot: { c: 0xe8604e, c2: 0xc04038 }, dark: 0x0c0c12 },
  shiny: { base: 0x1e3418, vine: { c: 0x7cc84a, c2: 0x4a9a34 }, sheen: 0xd0f0a0, foot: { c: 0xf08a68, c2: 0xd06a50 } },
  line: 0x101018, lineCol: [0x1a3050, 0x22401a], ao: 0x7888b8, shinyU: { uAO: 0x80a080 }, glow: 0x90ff90,
  build, parts, glsl, glslHead, mouthAt: [0, FY - 0.04, 0.4],
  anim, rig,
});
