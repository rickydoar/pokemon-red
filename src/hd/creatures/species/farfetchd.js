import * as THREE from 'three';
import { mon, controls, ungait, Lag, ball, tube, solid, sample, path, keys, chainW, surface, add, mix, norm, cross, clamp, lerp, smooth, f, eyes, rot, pivotAbout, Limb, stepCycle, TAU } from '../families/kangaskhan.js';

// Farfetch'd: a stern wild duck that never lets go of its leek.

const HEAD = [0, 0.64, 0.03], HR = [0.165, 0.155, 0.16];
const BY = 0.6, BZ0 = 0.11, BZ1 = 0.32;
const HIP = [0.09, 0.22, 0.0], KNEE = [0.095, 0.14, 0.03], ANK = [0.1, 0.05, 0.0];
const SH = [0.135, 0.44, 0.05];
// Wings are bound straight out along +X, chord vertical, inner side facing +Z.
const WSEG = [0, 0.19, 0.38, 0.56];
const wpt = (s, c = 0, n = 0) => [SH[0] + s, SH[1] + c, SH[2] + n];
const GRIP = 0.46, GOFF = 0.045;
const LAX = norm([0.25, 1, 0]);
const TOP = HEAD[1] + HR[1] - 0.02;

function build(S, def) {
  S.bone('hips', 'root', [0, 0.26, 0]);
  S.ball([0, 0.29, 0.0], [0.2, 0.165, 0.195]);
  S.ball([0, 0.28, 0.04], [0.165, 0.145, 0.165], { k: 0.06 });
  S.bone('chest', 'hips', [0, 0.36, 0.0]);
  S.limb([0, 0.32, 0.0], [0, 0.52, 0.02], 0.17, 0.12, { bone: 'hips', bone2: 'chest', k: 0.06 });
  S.bone('head', 'chest', [0, 0.52, 0.02]);
  S.limb([0, 0.48, 0.02], [0, 0.6, 0.03], 0.12, 0.135, { bone: 'chest', bone2: 'head', k: 0.06 });
  S.ball(HEAD, HR, { k: 0.06 });
  const F = surface(S);
  S.bone('jaw', 'head', [0, BY, 0.14]);
  S.bone('crest', 'head', [0, TOP, 0.02]);

  S.chain('tail', 'hips', [[0, 0.27, -0.1], [0, 0.3, -0.22], [0, 0.37, -0.32], [0, 0.44, -0.38]], [0.12, 0.08, 0.038, 0.008], { kind: 'none', k: 0.06, inner: 0.02, group: 'tail' });

  S.both(() => {
    S.bone('w0L', 'chest', wpt(WSEG[0])); S.bone('w1L', 'w0L', wpt(WSEG[1])); S.bone('w2L', 'w1L', wpt(WSEG[2]));
    S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('pawL', 'calfL', ANK);
    S.ball(add(HIP, [0, -0.06, 0]), [0.06, 0.055, 0.065], { bone: 'thighL', k: 0.03 });
  });
  S.bone('leek', 'w2L', wpt(GRIP, -0.02, GOFF));

  const at = F.out([0, HEAD[1] + 0.03, 0.05], [0.52, 0.0, 0.85]);
  S.mouth({ at: [0, BY, BZ1], n: [0, 0, 1], none: true, inside: 0x8a3a30, tongue: 0xe88a80 });
  def.glslFace = eyes(S, F, {
    at, front: 0.3, w: 0.038, h: 0.052, line: 0.0035, lineLo: 0.9, color: 0x1a1418, depth: 0.06, closedW: 0.034, closedT: 0.005, anger: 0.6, blushAt: [0.025, -0.06],
    shape: `vec2 ee = e; ee.x *= 1. + .25 * (e.y / er.y); shape = cEll(ee, er); shape = fSmax(shape, -e.y - er.y * .85, .01);`,
    fill: `ec = mix(uWhite, uWhite * vec3(.75, .75, .85), smoothstep(.3, 1., e.y / er.y) * .6);
      vec2 c = ip - vec2(er.x * .05, er.y * .02);
      ec = mix(ec, uIris, cFill(cEll(c, vec2(.0125, .031) * (1. - wide * .15))));
      gl = cFill(cEll(vec2(c.x * side, c.y) - vec2(.004, .014 - angry * .008), vec2(.0045, .007)));`,
  });
}

// parts: 1 bill, 2 crest, 3 wing, 4 leek, 5 leg, 6 leek leaf, 7 flight feather
const nose = (t, s) => (t < s ? 1 : Math.sqrt(Math.max(0, 1 - ((t - s) / (1 - s)) ** 2)));

function feather(P, a, b, w, n, o = {}) {
  const mid = add(mix(a, b, 0.5), o.bend || [0, 0, 0]);
  const c = path([a, mid, b]);
  const prof = o.prof;
  tube(P, sample(c, o.nv), (ang, t) => {
    const k = prof(t), cs = Math.cos(ang), sn = Math.sin(ang);
    return [cs * w * k, sn * o.th * (0.4 + 0.6 * k)];
  }, (t, ang) => ({ w: o.w, ext: [Math.cos(ang), t, Math.sin(ang), 2], ao: lerp(0.8, 1, smooth(0, 0.4, t)) }), { up: n, nu: o.nu });
}

function parts(P) {
  // upper bill
  const bw = (t) => keys([0.1, 0.1, 0.1, 0.1, 0.098], t) * nose(t, 0.55);
  const bh = (t) => keys([0.1, 0.075, 0.048, 0.036, 0.03], t) * (t < 0.75 ? 1 : 0.5 * nose(t, 0.75) + 0.5 * nose(t, 0.55));
  const by = (t) => BY - 0.015 * t * t;
  const bz = (t) => lerp(BZ0, BZ1, t);
  solid(P, 28, 14, (u, v) => {
    const t = 1 - (1 - v) ** 1.3, a = u * TAU, c = Math.cos(a), s = Math.sin(a);
    const W = v === 1 ? 0 : bw(t), H = v === 1 ? 0 : bh(t);
    let y;
    if (s >= 0) { const ac = Math.abs(c), ridge = lerp(0.35 + 0.65 * Math.exp(-(ac * ac) / 0.18), 1, smooth(0.3, 0.8, t)); y = H * Math.pow(s, 0.8) * ridge; }
    else y = 0.008 * s * (1 - t * 0.5);
    return { p: [c * W, by(t) + y, bz(t)], w: 'head', ext: [c, t, s, 1], ao: s < 0 ? 0.7 : 1 };
  });
  solid(P, 18, 9, (u, v) => {
    const t = (1 - (1 - v) ** 1.3) * 0.95, a = u * TAU, c = Math.cos(a), s = Math.sin(a);
    const W = v === 1 ? 0 : bw(t) * 0.9, H = v === 1 ? 0 : 0.032 * (1 - 0.4 * t) * nose(v, 0.7);
    const y = s < 0 ? s * H : s * 0.004;
    return { p: [c * W, by(t) - 0.006 + y, bz(t)], w: 'jaw', ext: [c, t, -s, 1], ao: 0.8 };
  });
  ball(P, [0, BY - 0.004, 0.2], [0.07, 0.006, 0.06], { nu: 10, nv: 4, w: (d) => (d[1] < 0 ? 'jaw' : 'head'), ext: () => [0, 0, -1, 1] });

  // crest: three blunt feathers
  const blunt = (t) => (t > 0.95 ? 0.8 : 0.7 + 0.3 * t);
  feather(P, [0, TOP - 0.01, 0.02], [0.0, TOP + 0.17, 0.0], 0.04, [0, 0, 1], { w: 'crest', prof: blunt, th: 0.018, bend: [0, 0, 0.01], nu: 10, nv: 10 });
  for (const s of [-1, 1]) feather(P, [s * 0.02, TOP - 0.015, 0.01], [s * 0.105, TOP + 0.11, -0.005], 0.034, [0, 0, 1], { w: 'crest', prof: blunt, th: 0.017, nu: 10, nv: 10 });

  P.both((sg) => {
    const hold = sg > 0;
    const W = (s) => chainW(['chest', 'w0L', 'w1L', 'w2L'], [-1, 0.0, WSEG[1], WSEG[2]], s, 0.06);
    const L = WSEG[2] + 0.05;
    solid(P, 16, 18, (u, v) => {
      const s = lerp(-0.07, L, v), a = u * TAU, c = Math.cos(a), sn = Math.sin(a);
      const e = v === 1 ? 0 : nose(v, 0.85);
      const ch = keys([0.05, 0.075, 0.09, 0.095, 0.09], v) * (v === 1 ? 0 : 0.7 + 0.3 * e);
      const th = keys([0.04, 0.034, 0.026, 0.022, 0.017], v) * e;
      return { p: wpt(s, c * ch - 0.02 * v, sn * th * (1 + 0.3 * c)), w: W(s), ext: [c, s / WSEG[3], sn, 3], ao: 0.85 + 0.15 * smooth(0, 0.2, v) };
    });
    const plume = (pts, w, th = 0.015, tip = 0.6) => {
      const c = path(pts);
      tube(P, sample(c, 10), (ang, t) => {
        const kk = t > tip ? Math.sqrt(Math.max(0, 1 - ((t - tip) / (1 - tip)) ** 2)) * 0.92 + 0.08 : 1;
        return [Math.cos(ang) * w * kk, Math.sin(ang) * th * (0.5 + 0.5 * kk)];
      }, (t, ang, x, y, p) => ({ w: W(Math.min(p[0] - SH[0], WSEG[2] + 0.1)), ext: [Math.cos(ang), 0.5 + t * 0.5, Math.sin(ang), 7], ao: 0.95 }), { up: [0, 0, 1], nu: 8 });
    };
    const s0 = WSEG[2] - 0.08;
    if (hold) for (const k of [-1, 0, 1]) {
      const c0 = k * 0.056 - 0.02, o = k === 0 ? 0.01 : 0;
      plume([wpt(s0, c0, 0), wpt(GRIP - 0.02, c0, -0.004), wpt(GRIP + 0.045 + o, c0, 0.012), wpt(GRIP + 0.07 + o, c0, 0.055), wpt(GRIP + 0.05 + o, c0, 0.095)], 0.038, 0.016);
    } else {
      [[0.05, 0.3, 0.03], [0.01, 0.29, -0.02], [-0.03, 0.26, -0.07], [-0.06, 0.22, -0.11], [-0.07, 0.17, -0.12]].forEach(([c0, l, dc], i) => {
        const st = s0 - i * 0.045, a = wpt(st, c0, 0.003 * (i % 2)), b = wpt(st + l, c0 + dc, 0.015);
        plume([a, add(mix(a, b, 0.5), [0, 0.012, 0]), b], 0.042, 0.014, 0.4);
      });
    }

    tube(P, sample((t) => mix(add(HIP, [0, -0.04, 0]), add(ANK, [0, -0.02, 0]), t), 6), (a, t) => { const r = lerp(0.028, 0.024, t); return [Math.cos(a) * r, Math.sin(a) * r]; },
      (t) => ({ w: chainW(['thighL', 'calfL', 'pawL'], [0, 0.3, 0.9], t, 0.12), ext: [0, t, 0, 5] }), { up: [0, 0, 1], nu: 8, cap: false });
    const yaw = 0.25, fd = [Math.sin(yaw), 0, Math.cos(yaw)], fx = [fd[2], 0, -fd[0]], o = [ANK[0], 0, ANK[2] - 0.01];
    solid(P, 36, 6, (u, v, i, j) => {
      const ang = u * TAU, ca = Math.cos(ang), sa = Math.sin(ang), fwd = Math.atan2(sa, ca), span = 0.7;
      const a = fwd / span, inF = Math.abs(a) <= 1.05, toe = Math.cos(clamp(a, -1, 1) * TAU);
      const Rf = 0.14 + 0.045 * Math.max(0, toe) ** 1.5 - 0.012 * Math.abs(a);
      const R = inF ? Rf : lerp(0.17, 0.04, smooth(span, span + 0.7, Math.abs(fwd)));
      const rr = [0, 0.6, 0.97, 1, 0.92, 0.45, 0][j], hh = [0.003, 0.003, 0.004, 0.009, 0.016, 0.03, 0.055][j];
      const ridge = inF && j > 3 ? Math.max(0, toe) ** 3 * 0.008 : 0;
      const p = add(add(o, fd, ca * R * rr), fx, sa * R * rr);
      return { p: [p[0], hh + ridge, p[2]], w: 'pawL', ext: [rr, v, 0, 5], ao: v < 0.4 ? 0.7 : 1 };
    });
  });

  // leek
  const g = wpt(GRIP, -0.02, GOFF), ax = LAX;
  const L0 = add(g, ax, -0.22), L1 = add(g, ax, 0.34);
  tube(P, sample((t) => mix(L0, L1, t), 14), (a, t) => {
    const r = keys([0.015, 0.036, 0.031, 0.028, 0.028, 0.029, 0.031, 0.031], t);
    return [Math.cos(a) * r, Math.sin(a) * r];
  }, (t, a) => ({ w: 'leek', ext: [Math.cos(a), t, Math.sin(a), 4] }), { up: [0, 0, 1], nu: 12, cap0: true });
  const side = norm(cross(ax, [0, 0, 1]));
  for (const k of [-1, 1]) {
    const a = add(g, ax, 0.28), b = add(add(g, ax, k > 0 ? 0.55 : 0.51), side, k * 0.065);
    const c = path([a, add(add(g, ax, 0.41), side, k * 0.028), b]);
    tube(P, sample(c, 8), (ang, t) => {
      const w = lerp(0.03, 0.045, t) * (t > 0.95 ? 0.9 : 1), cs = Math.cos(ang), sn = Math.sin(ang);
      return [cs * w, sn * lerp(0.028, 0.012, t) + 0.012 * cs * cs];
    }, (t, ang) => ({ w: 'leek', ext: [Math.cos(ang), t, Math.sin(ang), 6] }), { up: [0, 0, 1], nu: 10 });
  }
}

const glsl = `{
  vec3 hide = fPal(0, p.y);
  float kind = vExt.w;
  gSheen = .2;
  if (kind < .5) {
    // cream front with a ragged edge
    float ang = atan(q.x, p.z - .01 + 1e-6);
    float rag = (abs(fract(p.y * 22.) - .5) - .25) * .12;
    float wdt = mix(1.35, .62, smoothstep(.2, .56, p.y)) + rag;
    float d = (ang - wdt) * .15;
    d = fSmax(d, p.y - ${f(BY - 0.005)} + q.x * .3, .02);
    d = max(d, -.16 - p.z);
    col = mix(hide, fPal(1, p.y), fFill(d));
    // V brow
    if (p.z > .06 && p.y > ${f(HEAD[1])}) {
      vec2 b = vec2(atan(q.x, p.z - .03) * .16, p.y - ${f(HEAD[1])});
      float bd = fStroke(b, vec2(0., .06), vec2(.095, .13), .022, .006);
      col = mix(col, uPal[2], fFill(bd));
    }
  } else if (kind < 1.5) {
    col = mix(uPal2[3], uPal[3], smoothstep(-.2, .8, vExt.z));
    float inner = step(vExt.z, -.15) * (1. - step(.85, abs(vExt.x)));
    col = mix(col, uMouth, inner); gIn = inner * .7; gSheen = .8; gSpec = .08;
  } else if (kind < 2.5) {
    col = hide * mix(.92, 1.05, vExt.y);
  } else if (kind < 3.5 || kind > 6.5) {
    float under = smoothstep(.1, .5, vExt.z);
    col = mix(hide, fPal(1, .5), under * smoothstep(.05, .3, vExt.y));
    if (kind > 6.5) col *= mix(.82, 1., smoothstep(1., .6, abs(vExt.x)));
  } else if (kind < 4.5) {
    col = mix(uPal[5], uPal2[6], smoothstep(.45, .75, vExt.y));
    col = mix(col, uPal[6], smoothstep(.7, 1., vExt.y));
    col = mix(col, uPal2[5], smoothstep(.06, .02, vExt.y));
    gSheen = .7;
  } else if (kind < 5.5) {
    col = mix(uPal2[4], uPal[4], smoothstep(0., .1, p.y)); gSheen = .5;
  } else {
    col = mix(uPal2[6], uPal[6], smoothstep(-.2, .6, vExt.y));
    col *= .94 + .08 * sin(vExt.x * 9.);
    gSheen = .6;
  }
}`;

// ---------------------------------------------------------------- animation
// The holding wing blends between authored poses: raise (leek cocked overhead), slash (swept across),
// thrust (leek pointed forward), block (leek held across the chest). open: free wing spread. beat: flapping.
const C = controls({ raise: 'aux', slash: 'aux2', thrust: 'fold', block: 'bz', open: 'flap', yaw: 'spin', fp: 'by', limp: 'jaw' });

const crouch = { hy: -0.04, lean: 0.2, hp: 0.1, sq: 0.1, open: -0.6 };
const brandish = { lean: -0.15, hp: -0.2, sq: -0.06, raise: 0.75, thrust: 0.25, open: 0.6, beat: 1, mouth: 1, angry: 0.9, wag: 1, tLift: 0.5 };
const wind = { hz: -0.06, hy: -0.04, yaw: 0.3, twist: 0.5, lean: -0.1, hyaw: -0.6, sq: 0.08, raise: 1, open: 0.5, angry: 1, mouth: 0.3, tCurl: 0.5, fzR: 0.04 };
const slash = { z: 0.05, hz: 0.1, hy: -0.03, yaw: -0.3, twist: -0.55, lean: 0.35, hyaw: 0.6, hp: -0.25, sq: -0.08, slash: 1, open: 0.8, angry: 1, mouth: 1, tCurl: -0.6, fzR: 0.1, fzL: -0.02 };
const back = { z: 0.05, hz: 0.1, hy: -0.02, yaw: 0.25, twist: 0.5, lean: 0.25, hyaw: -0.55, hp: -0.2, sq: -0.05, raise: 0.7, thrust: 0.4, open: 0.4, angry: 1, mouth: 0.8, tCurl: 0.6, fzR: 0.08 };
const inhale = { hz: -0.06, hy: -0.03, lean: -0.3, hp: -0.25, sq: 0.08, raise: 0.8, open: 0.8, angry: 0.8, mouth: 0.3, glow: 0.5, puff: 1 };
const exhale = { hz: 0.08, hy: -0.03, lean: 0.3, hp: -0.25, sq: -0.06, thrust: 1, open: 1, beat: 1, angry: 1, mouth: 1.2, glow: 0.6, shake: 0.5, tLift: 0.5, fzL: 0.08, fzR: -0.04 };
const gather = { hy: -0.05, lean: 0.25, hp: 0.05, sq: 0.1, block: 1, open: -0.3, angry: 1, blink: 0.3, glow: 0.4, shake: 0.4, fx: 0.03 };
const hit = { z: -0.08, hz: -0.04, lean: -0.4, hp: -0.3, hr: 0.2, sq: 0.1, raise: 0.9, open: 1, beat: 1, hurt: 1, mouth: 0.9, fyL: 0.05, fzL: 0.06, ear: -0.6 };
const ko = { down: 1, blink: 1, mouth: 0.4, hp: 0.0, hyaw: 0.5, open: 0.7, limp: 1, ear: -0.6 };
const guard = { hy: -0.05, hz: -0.03, lean: 0.2, hp: 0.1, sq: 0.06, block: 1, open: -0.8, angry: 1, blink: 0.2, fx: 0.03, fzL: 0.05, fzR: -0.04 };
const cheer = { y: 0.16, sq: -0.1, lean: -0.15, hp: -0.2, raise: 0.7, thrust: 0.3, open: 1, beat: 1, happy: 1, mouth: 1, blush: 1, wag: 1.5, tLift: 0.5, fy: 0.04, fp: 0.4, ear: 0.5 };
const land = { hy: -0.04, sq: 0.12, raise: 0.7, open: 0.3, happy: 1, mouth: 0.7, blush: 1, wag: 1.5, ear: -0.3 };
const taunt = { yaw: 0.3, lean: -0.15, hp: -0.2, hyaw: -0.3, hr: 0.15, thrust: 0.8, open: 0.2, angry: 0.6, mouth: 0.5, wag: 1 };

const anim = {
  plan: 'biped', fall: 'none', cadence: 12, stride: 0, lift: 0, squash: 0.7,
  battle: C.stance({ hy: -0.025, yaw: 0.2, lean: 0.12, hp: -0.1, hyaw: -0.2, raise: 0.25, thrust: 0.35, open: 0.2, fzL: 0.05, fzR: -0.04, angry: 0.5, tLift: 0.2, wag: 0.3 }),
  windup: C.stance(wind), strike: C.stance({ ...slash, z: 0 }),
  ...C.set({
    intro: [1.4, [[0, { ...crouch, sq: 0.18, blink: 1 }], [0.14, { ...crouch, angry: 0.6 }], [0.28, { y: 0.14, sq: -0.1, lean: -0.15, hp: -0.2, raise: 0.8, open: 1, beat: 1, fy: 0.04, fp: 0.4, mouth: 0.8, angry: 0.7 }, 'out'],
      [0.4, { ...crouch, angry: 1, raise: 0.5 }, 'in'], [0.55, { ...brandish, shake: 0.4 }, 'back'], [0.82, { ...brandish, beat: 0.5 }], [1, {}]]],
    attack: [0.8, [[0, {}], [0.27, wind, 'out'], [0.42, slash, 'snap'], [0.52, { ...slash, twist: -0.6 }], [0.66, back, 'snap'], [0.8, { ...back, mouth: 0.5 }], [1, {}]]],
    shoot: [1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, hz: 0.05, shake: 0.3 }], [1, {}]]],
    charge: [1.1, [[0, {}], [0.25, gather, 'out'], [0.8, { ...gather, hy: -0.06, glow: 1, shake: 1, mouth: 0.5, open: 0.4, beat: 0.8, tLift: 0.5 }], [1, {}]]],
    hit: [0.6, [[0, { ...hit, sq: 0.16 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.1, hp: 0.1, angry: 0.7, blink: 0.4 }], [1, {}]]],
    faint: [1.2, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, roll: 0.08, beat: 0.5 }, 'out'], [0.45, { ...ko, down: 0.3, roll: -0.06, hp: 0.3 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.03, sq: 0.08 }, 'out'], [1, ko]]],
    guard: [0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.75, guard], [1, {}]]],
    happy: [1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]],
    taunt: [1.3, [[0, {}], [0.2, taunt, 'back'], [0.35, { ...taunt, thrust: 1, hz: 0.04 }, 'snap'], [0.5, taunt], [0.65, { ...taunt, thrust: 1, hz: 0.04 }, 'snap'], [0.82, taunt], [1, {}]]],
  }),
  fidgets: [
    // inspects the leek
    C.clip(2.6, [[0, {}], [0.2, { thrust: 0.3, block: 0.3, hp: 0.3, hyaw: -0.3 }], [0.4, { thrust: 0.3, block: 0.3, hp: 0.25, hyaw: -0.35, hr: 0.2 }], [0.6, { thrust: 0.35, block: 0.3, hp: 0.35, hyaw: -0.3, hr: -0.15 }], [0.8, { hp: -0.1, happy: 1, wag: 1 }], [1, {}]]),
    // practice swings
    C.clip(1.6, [[0, {}], [0.2, { ...wind, hz: 0 }, 'out'], [0.35, { ...slash, z: 0, hz: 0.04 }, 'snap'], [0.55, { ...back, z: 0, hz: 0.03 }, 'snap'], [0.75, { raise: 0.5, angry: 0.6 }], [1, {}]]),
    C.clip(1.6, [[0, {}], [0.2, { open: 1, beat: 1, lean: -0.1, hp: -0.15, mouth: 0.6 }], [0.7, { open: 1, beat: 1, lean: -0.1, hp: -0.15, mouth: 0.4, wag: 1 }], [1, {}]]),
  ],
};

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
/** Orientation taking the bound wing (span sg*X, chord +Y, inner +Z) onto span `dir` and inner normal `inn`. */
function wingQ(out, sg, dir, inn) {
  _x.copy(dir).normalize(); _z.copy(inn).addScaledVector(_x, -inn.dot(_x)).normalize();
  if (sg < 0) _x.negate();
  _y.crossVectors(_z, _x);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

// Holding-wing poses in chest space: wrist target, elbow pole, hand direction, inner normal, leek direction.
const HOLD = {
  rest: { t: [-0.1, 0.37, 0.265], pole: [0.7, -0.2, 0.8], d: [-1, 0.08, -0.35], n: [0.3, 0, -1], up: [-0.3, 1, 0.05], g: 0 },
  raise: { t: [0.4, 0.5, 0.12], pole: [1, -0.8, -0.2], d: [0.3, 0.95, 0.1], n: [0.6, -0.2, -0.8], up: [0.8, 0.65, -0.2], g: 0.1 },
  slash: { t: [-0.1, 0.36, 0.3], pole: [0.8, 0.1, 0.6], d: [-0.95, -0.15, 0.2], n: [0, -0.3, -1], up: [-0.75, -0.1, 0.65], g: 0.1 },
  thrust: { t: [0.17, 0.4, 0.36], pole: [1, -0.6, 0], d: [-0.3, 0.1, 1], n: [-1, 0, -0.2], up: [-0.15, 0.4, 1], g: 0.1 },
  block: { t: [0.12, 0.42, 0.31], pole: [1, -0.6, 0.2], d: [-1, 0.25, 0.1], n: [0, 0, -1], up: [-0.8, 0.6, 0.15], g: 0.06 },
  limp: { t: [0.36, 0.36, 0.02], pole: [0.5, 0, -1], d: [1, -0.2, 0.1], n: [0, 0, 1], up: [0.5, 1, 0], g: 0 },
};
const POSES = Object.keys(HOLD).filter((k) => k !== 'rest');
for (const k in HOLD) for (const n in HOLD[k]) HOLD[k][n] = n === 'g' ? V([HOLD[k].g, 0, 0]) : V(HOLD[k][n]);

const _d = new THREE.Vector3(), _e = new THREE.Vector3(), _p = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3(), _n = new THREE.Vector3();
const _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qa = new THREE.Quaternion();
const LAXV = V(LAX), LFACE = V([0, 0, 1]);
const LINV = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(_x.crossVectors(LAXV, LFACE), LAXV, LFACE)).invert();

function rig(ctx) {
  const { B } = ctx, K = {};
  const legs = ['L', 'R'].map((s) => new Limb(ctx, 'thigh' + s, 'calf' + s, 'paw' + s, [0, 0, 1]));
  const wl = [B.w0L, B.w1L, B.w2L], wr = [B.w0R, B.w1R, B.w2R];
  const tail = [B.tail0, B.tail1, B.tail2];
  const lag = new Lag(130, 9);
  const sh = V(SH), l1 = WSEG[1], l2 = WSEG[2] - WSEG[1];
  const cur = Object.fromEntries(Object.keys(HOLD.rest).map((n) => [n, V([0, 0, 0])]));
  const chain = (b, q0, q1, q2) => { b[0].quaternion.copy(q0); b[1].quaternion.copy(q0).invert().multiply(q1); b[2].quaternion.copy(q1).invert().multiply(q2); };
  let wag = 0, flap = 0;
  return (c) => {
    ungait(c);
    const { o, t, dt, mv, gait, pivot } = c; C.read(o, K);
    const dn = clamp(o.down, 0, 1), live = 1 - dn;
    lag.step(o, dt, 12, 0.5);
    wag += dt * (3 + o.wag * 6 + mv * 5); flap += dt * (14 + mv * 4);
    const s = Math.sin(gait), co = Math.cos(gait);

    pivot.position.set(o.x + Math.sin(t * 71) * o.shake * 0.006, Math.max(0, o.y), o.z);
    pivot.rotation.set(o.tilt, K.yaw, o.roll);
    if (dn > 0) pivotAbout(c, [0, 0.3, 0], -dn * 1.0, dn * 0.5, -dn * 0.7);

    const h = B.hips; h.position.copy(h.userData.rest);
    h.position.x += o.hx + s * 0.012 * mv; h.position.y += o.hy - 0.01 * mv + Math.abs(co) * 0.02 * mv; h.position.z += o.hz;
    h.rotation.set(o.lean * 0.4 + 0.12 * mv, o.twist * 0.4, o.side * 0.5 + s * 0.12 * mv);
    B.chest.rotation.set(o.lean * 0.5, o.twist * 0.6, o.side * 0.5);
    B.head.rotation.set(o.hp * 0.8 + Math.sin(gait * 2) * 0.06 * mv + lag.y * 0.2, clamp(o.hyaw, -1, 1) * 0.8, o.hr * 0.8 - s * 0.08 * mv);
    B.jaw.rotation.x = clamp(o.mouth, 0, 1.3) * 0.35;
    B.crest.rotation.set(-o.ear * 0.2 + lag.z * 0.6 + lag.y * 0.4, 0, -lag.x * 0.6 + Math.sin(t * 2) * 0.03);

    // holding wing
    let tot = 0; for (const k of POSES) tot += Math.max(0, K[k]);
    const sc = tot > 1 ? 1 / tot : 1, rest = Math.max(0, 1 - tot);
    for (const n in cur) { cur[n].copy(HOLD.rest[n]).multiplyScalar(rest); for (const k of POSES) cur[n].addScaledVector(HOLD[k][n], Math.max(0, K[k]) * sc); }
    cur.t.y += Math.sin(t * 2.6) * 0.006 * live + lag.y * 0.05 + Math.abs(co) * 0.01 * mv;
    // swing the wrist around the body while blending
    _d.set(cur.t.x, 0, cur.t.z - 0.02); const rr = _d.length();
    if (rr < 0.26 && cur.t.y < 0.6) { _d.multiplyScalar(0.26 / Math.max(rr, 1e-3)); cur.t.x = _d.x; cur.t.z = _d.z + 0.02; }
    _d.subVectors(cur.t, sh); let dist = _d.length(); _d.divideScalar(dist); dist = clamp(dist, 0.08, (l1 + l2) * 0.99);
    const al = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    _p.copy(cur.pole).addScaledVector(_d, -cur.pole.dot(_d)).normalize();
    _e.copy(sh).addScaledVector(_d, al).addScaledVector(_p, hg); _w.copy(sh).addScaledVector(_d, dist);
    cur.n.normalize();
    // inner side of the upper arm faces the body
    _n.set(-_e.x, 0, -_e.z).normalize().lerp(cur.n, 0.3 + 0.7 * K.limp);
    wingQ(_q0, 1, _d.subVectors(_e, sh), _n);
    wingQ(_q1, 1, _d.subVectors(_w, _e), _n.lerp(cur.n, 0.6));
    wingQ(_q2, 1, cur.d, cur.n);
    chain(wl, _q0, _q1, _q2);
    // the leek pivots in the grip
    _u.copy(cur.up).normalize().applyQuaternion(_qa.copy(_q2).invert());
    // roll the leaves so their flat side faces forward
    _n.set(0, 0.3, 1).applyQuaternion(_qa);
    _d.crossVectors(_u, _n).normalize(); _n.crossVectors(_d, _u);
    B.leek.quaternion.setFromRotationMatrix(_m.makeBasis(_d, _u, _n)).multiply(LINV);
    B.leek.position.addScaledVector(_u, cur.g.x);

    // free wing: folded (-1) .. raised (0) .. spread (1)
    const op = clamp(K.open + mv * 0.3, -1, 1), beat = Math.sin(flap) * (o.beat * 0.5 + mv * 0.15) * live;
    const el = (op < 0 ? lerp(0.8, -0.7, -op) : lerp(0.8, 0.3, op)) + beat + Math.sin(t * 2.2) * 0.04 * live;
    const sw = op < 0 ? lerp(-0.35, -1.2, -op) : lerp(-0.35, -0.15, op);
    for (let k = 0; k < 3; k++) {
      const e2 = el + (k - 1) * (op < 0 ? 0.25 * (1 + op) : 0.25 - 0.15 * op) + Math.sin(flap - k * 0.8) * o.beat * 0.2 * live;
      const s2 = sw + k * 0.12;
      _d.set(-Math.cos(e2) * Math.cos(s2), Math.sin(e2), Math.sin(s2) * Math.cos(e2));
      const fold = Math.max(0, -op);
      _n.set(lerp(-0.3, 1, fold), lerp(0.1, 0, fold) - Math.max(0, op) * 0.3, lerp(1, 0.1, fold));
      wingQ([_q0, _q1, _q2][k], -1, _d, _n);
    }
    chain(wr, _q0, _q1, _q2);

    legs.forEach((L, i) => {
      const n = i ? 'R' : 'L', sg = i ? -1 : 1, [st, lf] = stepCycle(gait + i * Math.PI);
      rot(L.up, sg, -0.6 * dn, 0, 0.2 * dn); rot(L.lo, sg, 0.3 * dn, 0, 0); rot(L.end, sg, 0.2, 0, 0);
      const fp = K.fp + lf * 0.4 * mv;
      L.place(o.fx, Math.max(0, o['fy' + n]) + lf * 0.06 * mv + Math.max(0, fp) * 0.06, o['fz' + n] + st * 0.08 * mv, fp, 0, 0, dn);
    });
    tail.forEach((b, i) => b.rotation.set(o.tLift * 0.2 + lag.y * 0.3 + dn * 0.4, (Math.sin(wag - i * 0.7) * (0.05 + 0.2 * o.wag) + o.tCurl * 0.2) * live, 0));
  };
}

export default mon({
  id: 'farfetchd', size: 1.25, height: 1.0, radius: 0.4, center: 0.5,
  res: 0.005, tris: 6000, skinSoft: 0.03,
  base: { c: 0xb89a88, c2: 0x9c7e6e, lo: 0.2, hi: 0.9 },
  colors: {
    belly: { c: 0xf6ecd6, c2: 0xe6d6b8, lo: 0.2, hi: 0.6 }, brow: 0x2a2224, bill: { c: 0xf8c838, c2: 0xe8a028 }, foot: { c: 0xf6c040, c2: 0xe0a030 },
    stalk: { c: 0xf8f8ec, c2: 0xc8b090 }, leaf: { c: 0x3f9a3a, c2: 0xa8d050 },
  },
  line: 0x3a2824, lineCol: [0x4a342c, 0x5a3030], ao: 0xc8b0b0,
  build, parts, glsl, rig, refine: (m) => m.relax(6), mouthAt: [0, BY, BZ1],
  shiny: { base: { c: 0xf070a8, c2: 0xd85894 }, belly: { c: 0xd4e4fa, c2: 0xb0c8ec }, bill: { c: 0xf8a838, c2: 0xe88028 }, foot: { c: 0xf8a040, c2: 0xe08030 } },
  shinyU: { uLine: 0x4a2424, uAO: 0xd8a8b0 },
  anim,
});
