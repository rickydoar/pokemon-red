import * as THREE from 'three';
import { gape } from '../families/rattata.js';
import { mon, controls, ungait, Lag, Arm, frame, ball, tube, sample, path, keys, decal, surface, patch, squircle, add, sub, mix, norm, cross, len, clamp, lerp, smooth, pulse, v3, eyes, rot, pivotAbout, Limb, stepCycle, TAU } from '../families/kangaskhan.js';

// Kangaskhan: a heavy, armored parent with a baby peeking out of its pouch.

const SH = [0.17, 0.6, -0.01], EL = [0.32, 0.555, 0.05], WR = [0.345, 0.66, 0.15];
const HIP = [0.14, 0.25, -0.01], KNEE = [0.23, 0.16, 0.06], ANK = [0.235, 0.07, 0.0];
const TAIL = [[0, 0.26, -0.1], [0, 0.2, -0.24], [0, 0.16, -0.36], [0, 0.155, -0.47], [0, 0.185, -0.565], [0, 0.245, -0.635]];
const TR = [0.16, 0.135, 0.105, 0.075, 0.045, 0.012];

// The head is sculpted with the mouth open.
const G = gape({ hinge: [0, 0.82, 0.07], pitch: -0.08, open: 0.55, len: 0.2 });
const HINGE = G.hinge;

const HAND = frame(WR, [-0.1, 0.85, 0.5], [0.75, 0.35, -0.55]);
const FOOT = frame([ANK[0], 0.048, 0.04], [0.3, 0, 1]);
const SKULL = [0, 0.87, 0.04], SKR = [0.155, 0.125, 0.15];
const EAR_A = [0.11, 0.9, -0.01], EAR_B = [0.285, 0.985, -0.075];

const PC = [0, 0, 0.02], RIM = 0.415, PBOT = 0.15, PWID = 1.12;
const BABY = [0, 0.485, 0.305];

let FT, FH, FL, eyeAt, eyeN, noseAt, noseN;

function build(S, def) {
  S.bone('hips', 'root', [0, 0.27, -0.01]);
  S.bone('spine', 'hips', [0, 0.39, -0.01]);
  S.bone('chest', 'spine', [0, 0.52, -0.01]);
  S.bone('head', 'chest', [0, 0.72, 0.0]);
  S.bone('jaw', 'head', HINGE);

  S.with({ group: 'torso' }, () => {
    S.ball([0, 0.3, 0.0], [0.25, 0.2, 0.22], { bone: 'hips' });
    S.ball([0, 0.39, 0.04], [0.235, 0.21, 0.215], { bone: 'spine', k: 0.08 });
    S.limb([0, 0.4, 0.0], [0, 0.6, -0.01], 0.21, 0.15, { bone: 'spine', bone2: 'chest', k: 0.08 });
    S.ball([0, 0.585, -0.01], [0.195, 0.13, 0.165], { bone: 'chest', k: 0.08 });
    S.limb([0, 0.63, -0.02], [0, 0.8, -0.01], 0.14, 0.115, { bone: 'chest', bone2: 'head', k: 0.06 });
  });
  FT = surface(S);
  S.with({ bone: 'head' }, () => {
    S.ball(SKULL, SKR, { k: 0.05 });
    S.ball([0, 0.885, 0.1], [0.13, 0.08, 0.1], { k: 0.05 });
    S.both(() => S.ball([0.07, 0.82, 0.04], [0.085, 0.085, 0.09], { k: 0.05 }));
    // upper jaw and rounded nose
    S.limb(G.U(0.03, 0.035), G.U(0.13, 0.035), 0.115, 0.085, { k: 0.04, flat: 0.5, up: G.up.U });
    S.ball(G.U(0.15, 0.045), [0.07, 0.045, 0.055], { k: 0.04 });
    // lower jaw
    S.limb(G.L(0.0, -0.035), G.L(0.125, -0.03), 0.11, 0.078, { k: 0.035, flat: 0.55, up: G.lo.U });
  });
  FH = surface(S, (P) => P.bone === S.bi.head);
  G.wedge(S, { from: 0.05, k: 0.016, half: 0.3 });
  S.carve(() => {
    S.ball(G.U(0.14, -0.005), [0.085, 0.035, 0.13], { rot: [G.up.a, 0, 0] });
    S.ball(G.L(0.11, 0.0), [0.075, 0.024, 0.085], { rot: [G.lo.a, 0, 0] });
    S.ball(G.C(0.06), [0.07, 0.03, 0.05], { rot: [G.md.a, 0, 0] });
  }, 0.02);

  eyeAt = FH.out([0.02, 0.908, 0.09], [0.58, 0.0, 0.81]);
  eyeN = norm(mix(FH.n(eyeAt), norm([0.45, 0.05, 0.9]), 0.6));
  noseAt = FH.out(G.U(0.15, 0.045), [0.55, 0.6, 1]); noseN = FH.n(noseAt);

  S.with({ group: 'tail', color: 'limb' }, () => {
    const names = S.chain('tail', 'hips', TAIL, TR, { kind: 'none', bare: true });
    S.tube(TAIL, TR, { bones: names, k: 0.08, sub: 3 });
  });

  S.both(() => {
    S.bone('earL', 'head', EAR_A);
    S.bone('armL', 'chest', SH); S.bone('foreL', 'armL', EL); S.bone('handL', 'foreL', WR);
    S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('pawL', 'calfL', ANK);
    S.with({ group: 'limb', color: 'limb' }, () => {
      S.limb(add(SH, [-0.05, 0, 0]), EL, 0.08, 0.064, { bone: 'armL', k: 0.04 });
      S.ball(add(mix(SH, EL, 0.5), [0, 0.012, 0]), [0.082, 0.078, 0.078], { bone: 'armL', k: 0.03 });
      S.limb(EL, WR, 0.07, 0.078, { bone: 'foreL', k: 0.03 });
      S.ball(mix(EL, WR, 0.55), [0.094, 0.094, 0.09], { bone: 'foreL', k: 0.03 });
      S.ball(HAND.at(0, 0, 0.04), [0.1, 0.07, 0.075], { bone: 'handL', dir: HAND.F, up: HAND.U, k: 0.03 });
      for (const k of [-1, 0, 1]) S.limb(HAND.at(k * 0.056, 0.01, 0.06), HAND.at(k * 0.064, -0.01, 0.1), 0.037, 0.032, { bone: 'handL', k: 0.012 });

      S.ball(mix(HIP, KNEE, 0.6), [0.13, 0.14, 0.15], { bone: 'thighL', rot: [-0.5, 0, 0.4], k: 0.045 });
      S.limb(KNEE, ANK, 0.1, 0.08, { bone: 'calfL', k: 0.04 });
      S.ball(FOOT.o, [0.095, 0.06, 0.12], { bone: 'pawL', dir: FOOT.F, k: 0.03 });
      for (const k of [-1, 0, 1]) S.limb(FOOT.at(k * 0.05, -0.012, 0.06), FOOT.at(k * 0.066, -0.016, k ? 0.11 : 0.125), 0.038, 0.033, { bone: 'pawL', k: 0.012 });
    });
  });
  FL = surface(S);

  S.bone('baby', 'spine', [0, RIM - 0.06, BABY[2] - 0.02]);
  S.bone('babyHead', 'baby', [0, BABY[1] - 0.045, BABY[2] - 0.01]);

  S.mouth({ at: [0, 0.8, 0.27], n: [0, 0, 1], none: true, inside: 0x7a2434, tongue: 0xf0a0aa });
  const E = eyes(S, FH, {
    at: eyeAt, n: eyeN, w: 0.047, h: 0.036, line: 0.0032, color: 0xd8283a, color2: 0xff7a6a, color3: 0x6a0c1c, depth: 0.05, closedW: 0.032, closedT: 0.0045, blushAt: [0.012, -0.04], anger: 0.5,
    shape: `float ux0 = e.x / er.x; shape = fSmax(cEll(e - vec2(0., er.y * .2), vec2(er.x * 1.05, er.y * 1.1)), e.y - er.y * (.45 + .35 * ux0 + wide * .3), .004);`,
    fill: `vec2 ir = vec2(er.x * .38, er.y * .8); vec2 c = ip - vec2(-er.x * .3, 0.);
      float id = cEll(c, ir); vec3 ic = mix(uIris2, uIris, smoothstep(-.8, -.1, c.y / ir.y)); ic = mix(ic, uIris3, smoothstep(.1, .8, c.y / ir.y));
      ic = mix(ic, uIris3 * .5, smoothstep(-.004, -.001, id)); ec = mix(ec, ic, cFill(id));
      ec = mix(ec, vec3(.01), cFill(cEll(c, ir * vec2(.38, .62))));
      gl = cFill(length(vec2(c.x * side, c.y) - vec2(ir.x * .35, ir.y * .15)) - ir.x * .28);`,
  });
  def.glslFace = `{ ${decal(noseAt, noseN)} if (abs(ed) < .03) col = mix(col, uLine * 1.4, cFill(cEll(cRot(-.5) * e, vec2(.0045, .009))) * .85); }` + E;
}

function refine(m, S) {
  const B = S.bi;
  for (let i = 0; i < m.n; i++) {
    const [x, y, z] = m.at(i), ax = Math.abs(x), sd = x > 0 ? 'L' : 'R';
    m.shift(i, B['thigh' + sd], B.hips, Math.max(smooth(0.2, 0.33, y) * 0.8, (1 - smooth(0.08, 0.18, ax)) * smooth(0.05, 0.12, y) * 0.7));
    m.shift(i, B['arm' + sd], B.chest, (1 - smooth(0.14, 0.22, ax)) * 0.8);
    m.shift(i, B.tail0, B.hips, smooth(-0.26, -0.12, z) * 0.6);
  }
  m.relax(10);
  for (let i = 0; i < m.n; i++) {
    const p = m.at(i);
    if (p[1] < 0.64 || Math.abs(p[0]) > 0.22 || p[2] < 0) continue;
    const k = G.weight(p, { reach: 0.1, behind: 0.06 });
    m.shift(i, B.head, B.jaw, k);
    m.shift(i, B.chest, B.jaw, k * smooth(0.12, 0.2, p[2]));
  }
}

// parts: 1 claw, 2 cap, 3 ear, 4 plate, 5 pouch, 6 baby, 7 tongue
const torsoW = (y) => { const k = smooth(0.22, 0.4, y); return k > 0.99 ? 'spine' : [['spine', k], ['hips', 1 - k]]; };
const pouchPt = (a, y, off) => { const dir = [Math.sin(a), 0, Math.cos(a)]; return add(FT.out([PC[0], y, PC[2]], dir), dir, off); };
const rimY = (s) => RIM - 0.04 * s * s;
const bulge = (s, v) => {
  const k = Math.pow(Math.max(0, 1 - s * s), 0.45);
  const prof = Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, v / 0.7)) ** 2));
  return 0.115 * k * prof * (1 - 0.1 * smooth(0.7, 1, v));
};

function parts(P) {
  // skull cap, following the cranium
  const capEdge = (az) => {
    const a = Math.abs(Math.atan2(Math.sin(az), Math.cos(az)));
    return keys([1.3, 1.2, 1.15, 1.28, 1.48, 1.65, 1.72], a / Math.PI);
  };
  const capRings = [0, 0.25, 0.5, 0.7, 0.85, 0.94, 0.985, 1.01, 1.02], capH = [0.013, 0.013, 0.013, 0.013, 0.012, 0.011, 0.008, 0.002, -0.015];
  P.grid(32, capRings.length - 1, (u, v, i, j) => {
    const az = u * TAU, th = capEdge(az) * capRings[j];
    const d = [Math.sin(th) * Math.sin(az), Math.cos(th), Math.sin(th) * Math.cos(az)];
    const e = [d[0] * SKR[0], d[1] * SKR[1], d[2] * SKR[2] * (d[2] > 0 ? 1.2 : 1)];
    const n = norm([d[0] / SKR[0], d[1] / SKR[1], d[2] / SKR[2]]);
    let c = add(SKULL, e);
    if (d[2] < 0.3) { const o = FL.out(SKULL, e); if (len(sub(o, SKULL)) > len(e)) c = o; }
    return { p: add(c, n, capH[j]), n: j < 6 ? n : undefined, w: 'head', ext: [capRings[j], 0, 0, 2] };
  }, { wrap: true, flip: true });

  // tongue
  ball(P, G.L(0.1, -0.014), [0.064, 0.02, 0.072], { w: 'jaw', ax: [1, 0, 0], ay: G.lo.U, az: G.lo.D, nu: 14, nv: 8, ext: (d) => [d[0], d[2], 0, 7] });

  // pouch
  const rows = [];
  for (let j = 0; j <= 10; j++) rows.push([(j / 10) ** 1.2, 0]);
  rows.push([0.25, 1], [0.5, 1], [0.75, 1], [1, 1], [0.35, 2], [1, 2]);
  P.grid(26, rows.length - 1, (u, _, i, j) => {
    const s = u * 2 - 1, a = s * PWID, [v, kind] = rows[j];
    const top = rimY(s) - 0.012, bot = lerp(PBOT, top - 0.03, s * s);
    let y, off, inner = 0;
    const b = bulge(s, 1), th = 0.013 * Math.min(1, b / 0.03);
    if (kind === 0) { y = lerp(bot, top, v); off = bulge(s, v) - 0.012 * (1 - smooth(0, 0.3, v)); }
    else if (kind === 1) { const ang = v * Math.PI; y = top + Math.sin(ang) * th; off = b - th + Math.cos(ang) * th; inner = v * 0.5; }
    else { y = top - v * 0.1; off = lerp(b - 2 * th, -0.02, v); inner = 1; }
    if (Math.abs(s) > 0.99) off = -0.02;
    return { p: pouchPt(a, y, off), w: torsoW(y), ext: [kind === 0 ? v : 1, s, inner, 5], ao: kind === 2 ? 0.55 : 1 };
  });

  // baby
  const bc = BABY;
  ball(P, add(bc, [0, -0.1, -0.015]), [0.058, 0.075, 0.048], { w: 'baby', nu: 12, nv: 7, ao: 0.8, ext: () => [0, 0, 0, 6] });
  ball(P, bc, 0.06, { w: 'babyHead', nu: 18, nv: 12, ext: () => [0, 0, 1, 6],
    shape: (d) => { const sn = Math.max(0, d[2]) * Math.exp(-((d[1] + 0.25) ** 2) / 0.25); return [d[0] * 0.06, d[1] * 0.056, d[2] * 0.056 + sn * 0.02]; } });
  ball(P, add(bc, [0, -0.082, 0.026]), [0.034, 0.04, 0.014], { w: 'baby', nu: 10, nv: 6, ext: () => [0, 0, 3, 6] });
  P.both(() => {
    const e0 = add(bc, [0.04, 0.025, -0.012]), e1 = add(bc, [0.088, 0.058, -0.03]);
    tube(P, sample((t) => mix(e0, e1, t), 5), (a, t) => { const r = 0.021 * Math.pow(1 - t, 0.7) + 0.002; return [Math.cos(a) * r, Math.sin(a) * r * 0.5]; }, (t) => ({ w: 'babyHead', ext: [t, 0, 3, 6] }), { up: [0.3, 0, 1], nu: 8 });
    const rim = pouchPt(0.25, rimY(0.25 / PWID) - 0.004, bulge(0.25 / PWID, 1) - 0.012);
    const arm = path([add(bc, [0.02, -0.075, 0.0]), [rim[0] * 0.9, rim[1] + 0.01, rim[2] - 0.03], [rim[0], rim[1] + 0.01, rim[2] + 0.006]]);
    tube(P, sample(arm, 6), (a, t) => { const r = 0.017 * (t > 0.8 ? 0.85 : 1); return [Math.cos(a) * r, Math.sin(a) * r]; }, (t) => ({ w: 'baby', ext: [t, 0, 0, 6] }), { nu: 8 });
    for (const k of [-1, 1]) P.claw([rim[0] + k * 0.008, rim[1] + 0.004, rim[2] + 0.012], [k * 0.2, -0.7, 1], 0.014, 0.006, { w: 'baby', nu: 6, nv: 3 });

    // fang
    P.claw(G.U(0.15, 0.022, 0.052), [0.05, -1, 0.1], 0.045, 0.014, { hook: [0, 0, -1], w: 'head', curl: 0.1, nu: 8, nv: 4, sink: 0.015 });
  });

  // back plates
  const plate = (F, o, d, up, w, h, t, b) => patch(P, F, o, d, up, squircle(w, h, 3.6), t, { w: b, part: 4 });
  plate(FT, [0, 0.6, 0], [0, 0.3, -1], [0, 1, 0], 0.06, 0.05, 0.03, 'chest');
  plate(FT, [0, 0.45, 0], [0, 0.0, -1], [0, 1, 0], 0.075, 0.06, 0.032, 'spine');
  plate(FL, mix(TAIL[2], TAIL[3], 0.2), [0, 1, -0.3], [0, 0, 1], 0.058, 0.052, 0.028, 'tail2');
  plate(FL, mix(TAIL[3], TAIL[4], 0.45), [0, 1, 0.2], [0, 0, 1], 0.036, 0.036, 0.02, 'tail3');

  P.both(() => {
    const ax = norm(sub(EAR_B, EAR_A)), L = len(sub(EAR_B, EAR_A));
    let n = norm([0.3, 0.05, 1]); const X = norm(cross(ax, n)); n = cross(X, ax);
    const root = add(EAR_A, ax, -0.03);
    P.grid(16, 10, (u, t) => {
      const a = u * TAU, c = Math.cos(a), s = Math.sin(a);
      const prof = t >= 1 ? 0 : Math.sin(Math.PI * (0.16 + 0.84 * t ** 0.9)) ** 0.75 * (1 - 0.2 * t);
      const w = 0.078 * prof * (c > 0 ? 1.1 : 0.9), th = 0.018 * prof;
      const cup = -0.04 * (1 - c * c) * prof;
      const p = add(add(add(root, ax, t * (L + 0.03)), X, c * w - 0.015 * Math.sin(t * Math.PI)), n, s * th * (s > 0 ? 0.4 : 1.3) + cup - 0.03 * t * t);
      return { p, w: 'earL', ext: [c, t, s, 3], ao: 0.7 + 0.3 * smooth(0.1, 0.4, t) };
    }, { wrap: true, flip: true });

    for (const k of [-1, 0, 1]) {
      P.claw(HAND.at(k * 0.064, 0.0, 0.105), HAND.dir(k * 0.35, -0.55, 1), 0.095, 0.033, { hook: HAND.dir(0, -1, -0.5), w: 'handL', curl: 0.28, nu: 10, nv: 6 });
      P.claw(FOOT.at(k * 0.066, -0.014, k ? 0.125 : 0.14), FOOT.dir(k * 0.2, -0.1, 1), 0.065, 0.032, { hook: [0, -1, 0], w: 'pawL', curl: 0.12, nu: 10, nv: 5, wide: 1.1 });
    }
    plate(FT, [0, 0.6, -0.01], [0.8, 0.75, -0.15], [0, 0, 1], 0.055, 0.055, 0.03, 'chest');
    plate(FL, EL, [0.6, -0.7, -0.4], [0, 1, 0], 0.052, 0.05, 0.026, 'foreL');
    plate(FL, mix(HIP, KNEE, 0.6), [1, 0.2, 0.35], [0, 1, 0], 0.08, 0.07, 0.032, 'thighL');
    plate(FT, [0, 0.42, -0.02], [0.85, 0, -0.55], [0, 1, 0], 0.06, 0.06, 0.028, 'spine');
  });
}

const glsl = `{
  vec3 hide = fPal(0, p.y);
  float kind = vExt.w;
  gSheen = .35;
  if (kind < .5) {
    float limb = (.5 - vP0.x) * .08;
    vec2 bq = vec2(q.x * (1. + .25 * smoothstep(.35, .65, p.y)), p.y - .37);
    float d = cEll(bq, vec2(.215, .275));
    d = max(d, -p.z);
    d = fSmax(d, limb + .004, .02);
    col = mix(hide, fPal(3, p.y), fFill(d));
    col = mix(col, uPal[2], fLine(d, .0022) * .5);
    if (p.y > .66 && p.z > .04 && q.x < .2) {
      vec2 gu = gU(p), gl = gL(p), gc = gC(p);
      float along = mix(gl.x - .12, gu.x - .13, smoothstep(-.04, .04, gc.y));
      float cav = fSmax(fSmax(gu.y - .036, -gl.y - .028, .015), max((length(vec2(q.x / .092, max(along + .01, 0.) / .07)) - 1.) * .06, .0 - gc.x), .035);
      float mo = fFill(cav);
      col = mix(col, uMouth * mix(.55, 1.25, smoothstep(.03, .18, gc.x)), mo);
      gIn = mo; gSheen *= 1. - mo;
    }
  } else if (kind < 1.5) {
    col = mix(uPal2[5], uPal[5], smoothstep(.1, .6, vExt.y)); gSheen = 1.2; gSpec = .15;
  } else if (kind < 2.5) {
    col = mix(uPal2[4], uPal[4], smoothstep(.88, .99, p.y)); gSheen = 1.6; gSpec = .25;
    col *= mix(1., .7, smoothstep(.95, 1.01, vExt.x));
  } else if (kind < 3.5) {
    float inner = fFill(max((abs(vExt.x) - .72) * .06, (vExt.y - .85) * .15)) * step(0., vExt.z);
    col = mix(uPal[7], uPal2[7], inner * (1. - .5 * vExt.y));
  } else if (kind < 4.5) {
    col = mix(hide * 1.07, hide * .8, smoothstep(.8, 1., vExt.x));
    col = mix(col, uPal[2], fLine((vExt.x - 1.) * .06, .003) * .7);
  } else if (kind < 5.5) {
    col = fPal(3, p.y);
    col = mix(col, uPal2[3] * .55, smoothstep(.5, 1., vExt.z));
    col = mix(col, uPal[2], fLine((vExt.x - .07) * .25, .003) * .45);
  } else if (kind > 6.5) {
    col = mix(uTongue * .75, uTongue, smoothstep(-.8, .6, vExt.y));
    col *= 1. - .15 * fLine(vExt.x * .06, .002) * step(-.3, vExt.y);
    gIn = .35; gSheen = .6;
  } else {
    col = mix(uPal2[6], uPal[6], smoothstep(.4, .52, p.y));
    if (vExt.z > 2.) col = uPal[7];
    else if (vExt.z > .5) {
      vec3 b = q - ${v3(BABY)};
      float cap = b.y - (.03 + .01 * smoothstep(.0, .05, b.z) - .025 * smoothstep(0., -.05, b.z));
      col = mix(col, uPal[4], fFill(-cap));
      vec2 e = vec2(b.x - .031, b.y - .006);
      if (b.z > 0.) {
        float hap = step(.5, uEye.z), shut = max(step(.5, uK.x), hap);
        float ed = cEll(e, vec2(.011, .016));
        col = mix(col, vec3(.01, .01, .02), cFill(ed) * (1. - shut));
        col = mix(col, vec3(1.), cFill(length(e - vec2(.003, .006)) - .0045) * (1. - shut));
        float arc = hap > .5 ? .006 - 45. * e.x * e.x : 40. * e.x * e.x - .005;
        col = mix(col, vec3(.02), cFill(max(abs(e.y - arc) - .0025, abs(e.x) - .012)) * shut);
        gEye = cFill(ed) * (1. - shut);
        float md = cEll(vec2(p.x, b.y + .02), vec2(.008 + .003 * uK.y, .009 + .006 * uK.y));
        col = mix(col, uMouth * 1.3, cFill(md)); gIn = cFill(md);
      }
    }
  }
}`;

// ---------------------------------------------------------------- animation
// ax/ay/az: hand offset from rest (out, up, forward). wr: wrist flex. hide: baby ducks into the pouch.
// pop: baby bounces up. yaw: whole-body turn.
const C = controls({ axL: 'upL', axR: 'upR', ayL: 'flap', ayR: 'fold', azL: 'fwL', azR: 'fwR', wr: 'bend', hide: 'aux', pop: 'aux2', yaw: 'spin', tuck: 'jaw', fp: 'by' });

const crouch = { hy: -0.05, lean: 0.2, hp: 0.05, sq: 0.06, ay: -0.08, az: -0.02, ax: -0.04, hide: 0.6 };
const roar = { hy: -0.02, lean: -0.18, hp: -0.25, sq: -0.04, ax: 0.08, ay: 0.1, az: -0.06, wr: -0.3, mouth: 1.2, angry: 0.9, tLift: 0.5, wag: 1, ear: 0.4, fx: 0.03, pop: 0.6 };
const wind = { hz: -0.06, hy: -0.04, yaw: -0.2, twist: -0.5, lean: -0.08, hyaw: 0.55, sq: 0.05, axR: 0.06, ayR: 0.04, azR: -0.2, axL: -0.1, ayL: -0.04, azL: 0.1, angry: 1, mouth: 0.5, tCurl: -0.6, fzL: 0.04, hide: 0.4 };
const punch = { z: 0.06, hz: 0.1, hy: -0.03, yaw: 0.3, twist: 0.6, lean: 0.35, hyaw: -0.8, hp: -0.3, sq: -0.05, axR: -0.12, ayR: 0.06, azR: 0.4, wr: 0.1, axL: 0.04, ayL: -0.1, azL: -0.14, angry: 1, mouth: 1.1, tCurl: 0.6, tLift: 0.3, fzL: 0.1, fzR: 0.0, hide: 0.5 };
const inhale = { hz: -0.05, hy: -0.02, lean: -0.3, hp: -0.3, sq: -0.04, ax: 0.06, ay: 0.04, az: -0.1, angry: 0.8, mouth: 0.3, glow: 0.5, puff: 1, tLift: 0.3, hide: 0.7 };
const exhale = { hz: 0.07, hy: -0.04, lean: 0.3, hp: -0.3, sq: -0.03, ax: 0.08, ay: -0.12, az: -0.16, wr: -0.3, angry: 1, mouth: 1.3, glow: 0.6, tLift: 0.5, fzL: 0.08, fzR: -0.04, shake: 0.5, ear: -0.5, hide: 0.8 };
const gather = { hy: -0.06, lean: 0.25, hp: 0.05, sq: 0.07, ax: -0.1, ay: -0.08, az: 0.02, wr: 0.3, fx: 0.03, blink: 0.4, angry: 1, mouth: 0.3, glow: 0.4, shake: 0.4, hide: 0.8 };
const hit = { z: -0.06, hz: -0.05, lean: -0.35, hp: -0.3, hr: 0.2, twist: 0.2, sq: 0.08, ax: 0.08, ay: 0.06, az: -0.04, wr: -0.4, hurt: 1, mouth: 1, ear: -0.7, fyL: 0.04, fzL: 0.05, hide: 1 };
const ko = { down: 1, hy: -0.1, lean: -0.25, side: 0.2, hp: 0.25, hyaw: 0.3, hr: 0.35, ax: 0.06, ay: -0.24, az: -0.06, wr: 0.3, blink: 1, mouth: 0.5, ear: -0.8, tuck: 1, hide: 0.35, tCurl: 0.8 };
const guard = { hy: -0.06, hz: -0.03, yaw: 0.3, lean: 0.25, hp: 0.05, hyaw: -0.25, sq: 0.05, axL: -0.3, ayL: -0.1, azL: 0.16, axR: -0.28, ayR: -0.04, azR: 0.18, wr: 0.4, fx: 0.03, fzL: 0.05, fzR: -0.04, angry: 1, blink: 0.25, mouth: 0.1, tCurl: 0.7, hide: 1 };
const cheer = { y: 0.12, sq: -0.07, lean: -0.12, hp: -0.2, ax: 0.06, ay: 0.16, az: -0.04, wr: -0.3, fy: 0.03, fp: 0.3, happy: 1, mouth: 1.1, blush: 0.8, wag: 1.6, tLift: 0.5, ear: 0.5, pop: 1 };
const land = { hy: -0.05, sq: 0.1, lean: 0.1, ay: -0.04, happy: 1, mouth: 0.8, blush: 0.8, wag: 1.6, ear: -0.3, pop: 0.3 };
const beckon = { yaw: 0.35, lean: -0.15, side: -0.08, hyaw: -0.35, hp: -0.15, hr: 0.15, axL: -0.12, ayL: -0.06, azL: 0.2, wr: -0.4, ayR: -0.12, azR: -0.06, angry: 0.6, mouth: 0.6, tCurl: 0.5, wag: 1 };

const anim = {
  plan: 'biped', fall: 'none', cadence: 8, stride: 0, lift: 0, squash: 0.6, breath: 2.2, energy: 0.8,
  battle: C.stance({ hy: -0.03, yaw: 0.15, lean: 0.12, hp: -0.1, hyaw: -0.12, ax: -0.06, ay: -0.02, az: 0.06, azL: 0.1, fx: 0.02, fzL: 0.05, fzR: -0.04, angry: 0.6, mouth: 0.3, tLift: 0.2, wag: 0.4 }),
  windup: C.stance(wind), strike: C.stance({ ...punch, hz: 0.08 }),
  ...C.set({
    intro: [1.5, [[0, { ...crouch, hy: -0.07, sq: 0.12, blink: 1, hide: 1 }], [0.14, { ...crouch, hy: -0.07, sq: 0.12, angry: 0.6, hide: 1 }],
      [0.28, { y: 0.1, sq: -0.08, lean: -0.12, hp: -0.2, ax: 0.06, ay: 0.12, fy: 0.03, fp: 0.3, mouth: 0.9, angry: 0.7, hide: 1 }, 'out'],
      [0.4, { ...crouch, hy: -0.07, sq: 0.12, angry: 1, hide: 1, shake: 0.6 }, 'in'], [0.55, { ...roar, shake: 0.6 }, 'back'], [0.82, { ...roar, shake: 0.3 }], [1, {}]]],
    attack: [0.85, [[0, {}], [0.25, wind, 'out'], [0.4, punch, 'snap'], [0.5, { ...punch, twist: 0.4, azL: -0.18, ayL: 0, azR: 0.15 }], [0.63, C.mirror(punch), 'snap'], [0.8, { ...C.mirror(punch), hz: 0.1, mouth: 0.7 }], [1, {}]]],
    shoot: [1.0, [[0, {}], [0.3, inhale, 'out'], [0.42, exhale, 'snap'], [0.78, { ...exhale, hz: 0.05, shake: 0.35 }], [1, {}]]],
    charge: [1.2, [[0, {}], [0.22, gather, 'out'], [0.6, { ...gather, hy: -0.07, sq: 0.1, glow: 0.9, shake: 1, tLift: 0.4 }], [0.72, { ...roar, glow: 1, shake: 1, hide: 0.6, pop: 0 }, 'snap'], [0.86, { ...roar, glow: 0.8, shake: 0.6, hide: 0.6, pop: 0 }], [1, {}]]],
    hit: [0.6, [[0, { ...hit, sq: 0.12 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, hy: -0.03, lean: 0.12, hp: 0.1, angry: 0.8, mouth: 0.5, ax: -0.06, hide: 0.8 }], [1, {}]]],
    faint: [1.4, [[0, hit], [0.2, { ...hit, hurt: 0.6, blink: 0.5, roll: 0.06 }, 'out'], [0.42, { down: 0.2, hy: -0.05, lean: 0.2, hp: 0.3, hr: -0.2, ay: -0.15, blink: 0.9, mouth: 0.4, hide: 0.6 }], [0.72, { ...ko, sq: 0.08 }, 'in'], [0.82, { ...ko, y: 0.03 }, 'out'], [1, ko]]],
    guard: [1.0, [[0, {}], [0.22, { ...guard, glow: 0.3 }, 'back'], [0.78, guard], [1, {}]]],
    happy: [1.5, [[0, {}], [0.12, land, 'out'], [0.3, { ...cheer, hr: 0.15 }, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: -0.15 }, 'out'], [0.8, land, 'in'], [1, {}]]],
    taunt: [1.4, [[0, {}], [0.2, beckon, 'back'], [0.32, { ...beckon, wr: 0.6, azL: 0.14, ayL: 0 }], [0.44, beckon], [0.56, { ...beckon, wr: 0.6, azL: 0.14, ayL: 0 }], [0.72, { ...roar, shake: 0.4 }, 'snap'], [0.86, roar], [1, {}]]],
  }),
  fidgets: [
    // checks on the baby
    C.clip(3.0, [[0, {}], [0.2, { lean: 0.12, hp: 0.5, ay: -0.1, ax: -0.06, az: 0.04, pop: 0.5 }], [0.4, { lean: 0.14, hp: 0.55, hr: 0.15, ay: -0.1, ax: -0.06, az: 0.04, pop: 1, happy: 1, mouth: 0.6 }],
      [0.55, { lean: 0.14, hp: 0.45, hr: -0.1, ay: -0.1, ax: -0.06, az: 0.04, pop: 0.2, happy: 1, mouth: 0.5 }], [0.7, { lean: 0.14, hp: 0.55, hr: 0.1, ay: -0.1, ax: -0.06, az: 0.04, pop: 1, happy: 1, mouth: 0.6, wag: 1 }], [0.85, { hp: 0.2, happy: 1, pop: 0.4 }], [1, {}]]),
    // flexes
    C.clip(2.2, [[0, {}], [0.2, { ax: 0.1, ay: 0.06, az: -0.12, wr: 0.4, lean: -0.1, hyaw: 0.5, angry: 0.5, mouth: 0.5, puff: 1 }, 'back'], [0.45, { ax: 0.1, ay: 0.1, az: -0.12, wr: 0.5, lean: -0.12, hyaw: 0.5, angry: 0.5, mouth: 0.6, puff: 1 }],
      [0.62, { ax: 0.1, ay: 0.08, az: -0.12, wr: 0.5, lean: -0.12, hyaw: -0.5, angry: 0.5, mouth: 0.8, puff: 1 }], [0.82, { ax: 0.1, ay: 0.1, az: -0.12, wr: 0.5, lean: -0.1, hyaw: -0.5, angry: 0.5, mouth: 0.6 }], [1, {}]]),
    C.clip(2.4, [[0, {}], [0.2, { hyaw: 0.6, hr: 0.12, twist: 0.2 }], [0.45, { hyaw: 0.6, hr: 0.12, twist: 0.2 }], [0.65, { hyaw: -0.5, hr: -0.1, twist: -0.15 }], [0.85, { hyaw: -0.5, hr: -0.1 }], [1, {}]]),
  ],
};

function rig(ctx) {
  const { B } = ctx, K = {};
  const sides = ['L', 'R'].map((s, i) => ({ s, sg: i ? -1 : 1, leg: new Limb(ctx, 'thigh' + s, 'calf' + s, 'paw' + s, [0.35, 0, 1]), arm: new Arm(B['arm' + s], B['fore' + s], B['hand' + s], [0.6, -0.8, -0.2]), ear: B['ear' + s] }));
  const tail = [0, 1, 2, 3, 4].map((i) => B['tail' + i]);
  const lag = new Lag(110, 9), lag2 = new Lag(70, 6);
  const flex = new THREE.Vector3(...HAND.S), flexR = new THREE.Vector3(HAND.S[0], -HAND.S[1], -HAND.S[2]);
  let wag = 0, blinkT = 2, blink = 0;
  return (c) => {
    ungait(c);
    const { o, t, dt, mv, gait, pivot } = c;
    // the kit sways these channels at idle, far more than a hand offset wants
    if (!c.clip || c.clip === 'fidget') { o.upL -= Math.sin(t * 2.2) * 0.05; o.upR -= Math.sin(t * 3 + 0.6) * 0.05; }
    C.read(o, K);
    const dn = clamp(o.down, 0, 1), live = 1 - dn;
    lag.step(o, dt, 10, 0.4); lag2.step(o, dt, 10, 0.4);
    wag += dt * (2 + o.wag * 4 + mv * 3);
    const s = Math.sin(gait), co = Math.cos(gait);

    const sh = o.shake * 0.005;
    pivot.position.set(o.x + Math.sin(t * 71) * sh, Math.max(0, o.y) + Math.abs(Math.sin(t * 83)) * sh * 0.5, o.z);
    pivot.rotation.set(o.tilt, K.yaw, o.roll);
    if (dn > 0) pivotAbout(c, [0, 0.25, 0], -dn * 0.3, 0, dn * 0.12);

    B.hips.position.copy(B.hips.userData.rest);
    B.hips.position.x += o.hx + s * 0.015 * mv; B.hips.position.y += o.hy - 0.012 - 0.01 * mv + Math.abs(co) * 0.02 * mv; B.hips.position.z += o.hz;
    B.hips.rotation.set(o.lean * 0.2 + 0.08 * mv, o.twist * 0.25 - s * 0.1 * mv, o.side * 0.4 + s * 0.06 * mv);
    B.spine.rotation.set(o.lean * 0.35, o.twist * 0.35, o.side * 0.3);
    B.chest.rotation.set(o.lean * 0.4, o.twist * 0.4 + s * 0.12 * mv, o.side * 0.3);
    B.chest.scale.setScalar(1 + clamp(o.puff, 0, 1.2) * 0.04 + Math.sin(t * 2.2) * 0.008 * live);
    B.head.scale.setScalar(1.08 / B.chest.scale.x);
    const mo = clamp(o.mouth, 0, 1.3);
    B.head.rotation.set(o.hp * 0.8 - mo * 0.06 + lag.y * 0.3 - 0.06 * mv, clamp(o.hyaw, -0.9, 0.9) * 0.8, o.hr * 0.8);
    // resting mouth sits half open
    const open = lerp(0.62 + mo * 0.5 + Math.sin(t * 2.2) * 0.04, 0.5, dn) - clamp(K.hide, 0, 1) * (1 - Math.min(1, mo * 2)) * 0.4;
    B.jaw.rotation.x = G.rot(clamp(open, 0.15, 1.15));

    sides.forEach((S, i) => {
      const { s: n, sg } = S;
      const br = Math.sin(t * 2.2 + i * 0.8) * 0.008 * live;
      S.arm.up.position.z += clamp(K['az' + n] - 0.15, 0, 0.3) * 0.3;
      S.arm.reach(K['ax' + n], K['ay' + n] + br + lag.y * 0.08 - 0.06 * mv, K['az' + n] - s * sg * 0.06 * mv + lag.z * 0.05);
      S.arm.end.quaternion.setFromAxisAngle(sg > 0 ? flex : flexR, K.wr * 0.8 + Math.sin(t * 1.7 + i) * 0.05 * live);
      const tw = pulse(t, 4.7, 0.25, i * 2.1);
      rot(S.ear, sg, -o.ear * 0.25 - lag.y * 0.5, -Math.min(o.ear, 0) * 0.3, o.ear * 0.2 - tw * 0.2 + lag.y * 0.4);

      const [st, lf] = stepCycle(gait + i * Math.PI);
      const L = S.leg, tuck = clamp(K.tuck, 0, 1);
      rot(L.up, sg, -1.0 * tuck, 0.2 * tuck, 0.15 * tuck); rot(L.lo, sg, -0.1 * tuck, 0, 0); rot(L.end, sg, 0.1 * tuck, 0, 0);
      const fp = K.fp + lf * 0.25 * mv;
      L.place(o.fx, Math.max(0, o['fy' + n]) + lf * 0.06 * mv + Math.max(0, fp) * 0.08, o['fz' + n] + st * 0.09 * mv, fp, 0, 0, tuck);
    });
    tail.forEach((b, i) => {
      const k = (i + 1) / 5;
      const w = Math.sin(wag - i * 0.7) * (0.05 + 0.12 * o.wag) * (0.6 + k * 0.6) * live;
      b.rotation.set(Math.max(o.tLift, -0.1) * 0.1 * live - o.lean * 0.04 + lag2.y * 0.15 + dn * (i ? 0.02 : 0.3), w + o.tCurl * 0.14 + lag2.x * 0.3, 0);
    });

    // baby
    const hide = clamp(K.hide, 0, 1), pop = K.pop;
    const bob = Math.abs(Math.sin(t * 3)) * 0.006 * live + Math.abs(Math.sin(t * 11)) * 0.012 * pop;
    B.baby.position.y += -hide * 0.1 + pop * 0.015 + bob + lag2.y * 0.03;
    B.baby.position.z -= hide * 0.03;
    B.baby.rotation.x = -hide * 0.2;
    B.babyHead.rotation.set(-pop * 0.35 - hide * 0.1 + dn * 0.3, Math.sin(t * 0.9) * 0.45 * live * (1 - pop), Math.sin(t * 1.3) * 0.12 * live + Math.sin(t * 8) * 0.15 * pop);
    blinkT -= dt; if (blinkT < 0) { blink = 0.14; blinkT = 1.5 + Math.random() * 3; }
    blink -= dt;
    c.u.uK?.value.set(blink > 0 || dn > 0.5 || hide > 0.7 ? 1 : 0, clamp(pop + mo * 0.5 + Math.max(0, Math.sin(t * 1.1) - 0.6) * 2, 0, 1), 0, 0);
  };
}

export default mon({
  id: 'kangaskhan', size: 2.4, height: 1.0, radius: 0.42, center: 0.5,
  res: 0.005, tris: 9000, floor: 0.002, blend: 0.04, skinSoft: 0.025,
  base: { c: 0xae8870, c2: 0x8e6a58, lo: 0.05, hi: 0.9 },
  colors: {
    limb: 0xa08070, seam: 0x6a4a3c, belly: { c: 0xf8eab0, c2: 0xe8d090, lo: 0.1, hi: 0.6 }, cap: { c: 0x5a5a64, c2: 0x3c3c46 },
    claw: { c: 0xfffaf2, c2: 0xd6cfc8 }, baby: { c: 0xbcb4ec, c2: 0x9a92d0 }, ear: { c: 0xf8eab0, c2: 0xd8b880 },
  },
  line: 0x3a2420, lineCol: [0x4a3028, 0x26382a], ao: 0xc8a8b0,
  glsl, glslHead: G.glsl, refine,
  mouthAt: [0, 0.8, 0.28],
  build, parts,
  shiny: { base: { c: 0x7cb484, c2: 0x5c986c }, seam: 0x2e5a3c, belly: { c: 0xeef4e4, c2: 0xd0e0cc }, cap: { c: 0x3c7a34, c2: 0x245024 }, baby: { c: 0x8cc0f8, c2: 0x6c9ce0 }, ear: { c: 0xeef4e4, c2: 0xb8ccb0 } },
  shinyEyes: { color: 0xe89a20, color2: 0xffd070, color3: 0x7a4008 },
  shinyU: { uLine: 0x22301f, uAO: 0xa8b8b8 },
  glow: 0xffe0a0,
  anim, rig, settle: () => 0,
});
