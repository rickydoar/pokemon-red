// Rhydon: an armored drill-horned brute. Giovanni's ace, so it carries itself like one.
import * as THREE from 'three';
import { add, sub, mul, mix, norm, clamp, lerp, smooth, f, v3, TAU, field, rot, pivotAbout, Limb, stepCycle, spline, layTail,
  basis, track, glslTrack, skin, claw, chainW, clawGLSL, fierceEye, channels, jiggle, tailDriver, beast } from '../families/rhydon.js';

const HC = [0, 0.735, 0.06], HS = 1.22;
const hp = (x, y, z) => [HC[0] + x * HS, HC[1] + y * HS, HC[2] + z * HS];
const SLOPE = 0.16; // the mouth line rises toward the hinge
const SEAM = -0.045; // mouth line in head space
const seamAt = (z) => SEAM + (0.2 - z) * SLOPE;
const HINGE = hp(0, seamAt(0.0) + 0.005, -0.01);
const SH = [0.17, 0.54, 0.0], EL = [0.285, 0.49, 0.03], WR = [0.36, 0.48, 0.14];
const HIP = [0.13, 0.25, -0.01], KNEE = [0.235, 0.165, 0.07], ANK = [0.245, 0.065, 0.01];
const THIGH = [0.215, 0.205, 0.035], THR = [0.13, 0.14, 0.145];
const TAIL = [[0, 0.25, -0.1], [0, 0.19, -0.24], [0, 0.17, -0.36], [0, 0.19, -0.47], [0, 0.24, -0.56], [0, 0.29, -0.63], [0, 0.31, -0.69]];
const tailAt = spline(TAIL);
const tailR = (t) => Math.max(0, track([[0, 0.15], [0.17, 0.135], [0.33, 0.112], [0.5, 0.09], [0.67, 0.066], [0.83, 0.043], [0.95, 0.022], [1, 0]], t));
const TJ = [0.1, 0.26, 0.42, 0.58, 0.74], TB = TJ.map((_, i) => 'tail' + i);
const ADIR = norm(sub(WR, EL));
const [AX, AY] = basis(ADIR, [0.5, 1, 0]);
const hand = (a, x = 0, y = 0) => add(add(add(WR, ADIR, a), AX, x), AY, y);
const DRILL = hp(0, 0.022, 0.18), DDIR = norm([0, 0.55, 1]), DL = 0.25, DR = 0.076, TURNS = 3.6;

// Lower edge of the chest plate as height over the angle around the trunk.
const hemAt = (a) => {
  const arch = 0.075 * (0.5 + 0.5 * Math.cos(Math.min(1, a / 0.62) * Math.PI));
  const rise = 0.075 * smooth(0.55, 1.3, a), drop = 0.06 * smooth(1.6, 3.1, a);
  return 0.41 + arch + rise - drop;
};
const HEM = Array.from({ length: 25 }, (_, i) => { const a = i < 16 ? (i / 15) * 0.9 : 0.9 + ((i - 15) / 9) * 2.3; return [a, hemAt(a)]; });

function build(S, def) {
  S.bone('hips', 'root', [0, 0.26, -0.01]);
  S.bone('spine', 'hips', [0, 0.36, 0]);
  S.bone('chest', 'spine', [0, 0.48, 0]);
  S.bone('head', 'chest', hp(0, -0.09, -0.04));
  S.bone('jaw', 'head', HINGE);
  S.bone('drill', 'head', DRILL);
  TB.forEach((b, i) => S.bone(b, i ? TB[i - 1] : 'hips', tailAt(TJ[i])));

  // trunk
  S.with({ group: 'torso' }, () => {
    S.ball([0, 0.28, 0.0], [0.235, 0.19, 0.215], { bone: 'hips' });
    S.ball([0, 0.33, 0.04], [0.22, 0.2, 0.205], { bone: 'spine', k: 0.08 });
    S.limb([0, 0.33, 0.0], [0, 0.52, 0.0], 0.21, 0.16, { bone: 'spine', bone2: 'chest', k: 0.08 });
    S.ball([0, 0.53, -0.005], [0.195, 0.11, 0.16], { bone: 'chest', k: 0.08 });
    S.limb([0, 0.56, -0.01], hp(0, -0.04, -0.06), 0.14, 0.12, { bone: 'chest', bone2: 'head', k: 0.06 });
  });
  S.torso = field(S);

  // skull
  const r = (x) => x * HS, r3 = (a) => a.map(r);
  S.with({ bone: 'head' }, () => {
    S.ball(hp(0, 0.025, -0.01), r3([0.14, 0.115, 0.14]), { k: 0.04 });
    S.ball(hp(0, 0.0, -0.06), r3([0.125, 0.11, 0.1]), { k: 0.04 });
    // broad snout
    S.limb(hp(0, 0.015, 0.05), hp(0, -0.005, 0.175), r(0.118), r(0.062), { k: 0.05, flat: 0.78 });
    S.ball(hp(0, -0.005, 0.1), r3([0.105, 0.065, 0.115]), { k: 0.04 });
    S.both(() => {
      S.ball(hp(0.08, -0.01, 0.04), r3([0.07, 0.07, 0.1]), { k: 0.04 });
    });
  });
  S.head = field(S);
  // open the underside of the snout for the jaw
  S.carve(() => S.box(hp(0, seamAt(0.16) - 0.05, 0.16 - 0.05 * SLOPE), r3([0.2, 0.05, 0.15]), { round: 0.01, rot: [Math.atan(SLOPE), 0, 0] }), 0.008);
  // fill the throat back in
  S.ball(hp(0, -0.06, -0.06), r3([0.105, 0.08, 0.08]), { bone: 'head', group: 'torso', k: 0.03 });

  S.with({ bone: 'head', group: 'torso' }, () => S.both(() => {
    // tall ears
    S.tube([hp(0.08, 0.07, -0.01), hp(0.125, 0.15, -0.02), hp(0.155, 0.22, -0.05)], [r(0.068), r(0.042), r(0.011)], { k: 0.03, flat: 0.6, up: [0.5, 0, 1], inner: 0.01 });
    // spiky frill on the side of the head
    S.ball(hp(0.135, 0.02, -0.06), r3([0.03, 0.07, 0.06]), { k: 0.02, rot: [0, -0.5, 0] });
    for (const [a, b, w] of [[[0.14, 0.05, -0.06], [0.21, 0.135, -0.11], 0.045], [[0.15, 0.02, -0.07], [0.245, 0.04, -0.13], 0.045], [[0.14, -0.015, -0.06], [0.215, -0.06, -0.12], 0.04]])
      S.limb(hp(...a), hp(...b), r(w), r(0.009), { k: 0.018, flat: 0.6, up: [0.7, 0, 0.7] });
    // cheek spike
    S.limb(hp(0.11, -0.01, 0.02), hp(0.155, -0.09, -0.01), r(0.05), r(0.01), { k: 0.025, flat: 0.6, up: [0.6, 0, 1] });
  }));
  // forehead spike
  S.tube([hp(0, 0.09, -0.02), hp(0, 0.145, 0.06), hp(0, 0.18, 0.17)], [r(0.06), r(0.036), r(0.009)], { bone: 'head', k: 0.03, group: 'torso', flat: 0.8, inner: 0.01 });

  S.both(() => S.with({ group: 'leg', color: 'leg' }, () => {
    S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('pawL', 'calfL', ANK);
    S.ball(THIGH, THR, { bone: 'thighL', k: 0.03 });
    S.limb(add(KNEE, [0.005, -0.03, -0.03]), ANK, 0.085, 0.062, { bone: 'calfL', k: 0.03 });
    S.ball(add(ANK, [0.008, -0.028, 0.045]), [0.07, 0.045, 0.09], { bone: 'pawL', k: 0.025, rot: [0, 0.3, 0] });
  }));

  // lower jaw
  S.shell({ res: 0.0045, tris: 1100, group: 'jaw', color: 'jaw' }, () => {
    S.on('jaw');
    const tilt = [Math.atan(SLOPE), 0, 0];
    S.limb(hp(0, seamAt(0.02) - 0.025, 0.02), hp(0, seamAt(0.17) - 0.015, 0.17), r(0.108), r(0.056), { flat: 0.55 });
    S.ball(hp(0, seamAt(0.1) - 0.022, 0.1), r3([0.096, 0.045, 0.108]), { k: 0.03, rot: tilt });
    S.trim(() => S.plane(hp(0, seamAt(0.1) + 0.003, 0.1), [0, 1, SLOPE]), 0.008);
    S.carve(() => S.ball(hp(0, seamAt(0.105) + 0.006, 0.105), r3([0.08, 0.022, 0.1]), { rot: tilt }), 0.006);
  });

  // arms
  S.shell({ res: 0.005, tris: 2600, group: 'arm', color: 'arm' }, () => S.both(() => {
    S.bone('armL', 'chest', SH); S.bone('foreL', 'armL', EL); S.bone('handL', 'foreL', WR);
    S.limb(add(SH, [-0.08, 0, 0]), SH, 0.07, 0.082, { bone: 'armL' });
    S.limb(SH, EL, 0.082, 0.09, { bone: 'armL' });
    S.ball(add(EL, ADIR, 0.01), [0.092, 0.092, 0.04], { bone: 'armL', dir: ADIR, k: 0.02 });
    S.limb(add(EL, ADIR, 0.02), WR, 0.062, 0.06, { bone: 'foreL', k: 0.012 });
    S.ball(hand(0.04), [0.07, 0.058, 0.065], { bone: 'handL', dir: ADIR, up: AY, k: 0.025 });
  }));

  const F = S.head;
  const at = F.out(hp(0, 0.04, 0.04), [0.76, 0.08, 0.66]);
  def.glslFace = fierceEye(S, F, { at, n: norm(mix(F.n(at), norm([0.6, 0.15, 0.8]), 0.4)), w: 0.055, h: 0.032, tilt: -0.08, depth: 0.06, peak: 0.5, anger: 0.55 })
    + `{ vec3 nd = q - ${v3(F.out(hp(0, -0.01, 0.15), [0.45, -0.1, 1]))}; col = mix(col, uLine, fFill(max(cEll(nd.xy, vec2(.006, .004)), abs(nd.z) - .03)) * .8); }`;
  S.mouth({ at: hp(0, SEAM, 0.25), none: true });
}

const torsoW = (p) => {
  const a = smooth(0.3, 0.4, p[1]), b = smooth(0.42, 0.52, p[1]);
  return a < 1 ? [['hips', 1 - a], ['spine', a]] : [['spine', 1 - b], ['chest', b]];
};

function parts(P, S) {
  // ---- chest plate ----
  const F = S.torso, NU = 64;
  const rows = [[0, -0.012], [0, 0.01], [0.03, 0.024], [0.1, 0.03], [0.3, 0.03], [0.55, 0.025], [0.8, 0.015], [1, -0.01]];
  const hem = (a) => hemAt(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))));
  const cols = [];
  for (let i = 0; i < NU; i++) {
    const a = (i / NU) * TAU, d = [Math.sin(a), 0, Math.cos(a)], y0 = hem(a), y1 = 0.64;
    cols.push(rows.map(([t, h]) => {
      const y = lerp(y0, y1, t), c = [0, y, 0], p = F.out(c, d), n = norm(mix(F.n(p), d, 0.5));
      return { p: add(p, n, h), w: torsoW(p), ext: [a, t, (y - y0), 3], ao: h < 0 ? 0.7 : 1 };
    }));
  }
  skin(P, NU, rows.length - 1, (u, v, i, j) => cols[i % NU][j], (p) => [0, p[1], 0], { wrap: true });

  // ---- tail ----
  const SEG = [0.3, 0.44, 0.58, 0.71, 0.83];
  const tailW = (t) => (t < 0.16 ? [['hips', 1 - smooth(0.04, 0.16, t)], [TB[0], smooth(0.04, 0.16, t) + 0.01]] : chainW(TB, TJ, t, 0.06));
  P.sweep(tailAt, (t) => {
    let r = tailR(t);
    for (const s of SEG) r *= 1 - 0.06 * Math.exp(-(((t - s) / 0.012) ** 2));
    return [r, r * 0.95];
  }, { nu: 16, nv: 44, w: tailW, ext: (u, t, c, s) => [c, t, s, 4], ao: (t) => 0.75 + 0.25 * smooth(0.1, 0.3, t) });

  // ---- drill ----
  const [DX, DY] = basis(DDIR);
  skin(P, 24, 36, (u, v) => {
    const t = v, a = u * TAU, ph = t * TURNS - u;
    const fr = ph - Math.floor(ph), groove = Math.exp(-(((fr - 0.5) / 0.13) ** 2));
    const r = t >= 1 ? 0 : DR * (1 - t) * (1 - 0.07 * groove * smooth(0.25, 0.4, t));
    const p = add(add(add(DRILL, DDIR, (t - 0.15) * DL), DX, Math.cos(a) * r), DY, Math.sin(a) * r);
    return { p, w: 'drill', ext: [Math.cos(a), t, Math.sin(a), 5], ao: 0.7 + 0.3 * smooth(0.1, 0.3, t) };
  }, (p, u, v) => add(DRILL, DDIR, (v - 0.15) * DL), { wrap: true });

  // ---- throat: a pouch bridging the jaws near the hinge ----
  skin(P, 14, 8, (u, v) => {
    const a = u * TAU, c = Math.cos(a), s = Math.sin(a);
    const z = lerp(-0.04, 0.12, v), k = Math.sqrt(Math.max(0, 1 - v * v * v));
    const low = clamp(0.5 - s * 1.5, 0, 1);
    return { p: hp(c * 0.08 * k, seamAt(z) + s * 0.022 * k, z), w: [['jaw', low + 0.001], ['head', 1.001 - low]], ext: [c, v, s, 6], ao: 0.6 };
  }, (p) => { const z = (p[2] - HC[2]) / HS; return hp(0, seamAt(z), z); }, { wrap: true });

  // ---- back spikes ----
  for (const [y, L] of [[0.59, 0.11], [0.49, 0.11], [0.39, 0.085]]) {
    const b = F.out([0, y, 0], [0, 0.1, -1]);
    claw(P, b, [0, 0.45, -1], L, 0.065, { w: torsoW(b), part: 7, flat: 0.55, curl: -0.1, hook: [0, 1, 0], bulge: 0.05 });
  }

  P.both(() => {
    // upper fang
    claw(P, hp(0.068, seamAt(0.11) + 0.012, 0.11), [0.1, -1, 0.1], 0.07, 0.024, { w: 'head', curl: 0.05, hook: [0, 0, -1], nu: 8, nv: 4 });
    // hand claws
    for (const [x, y] of [[-0.046, 0.0], [0, 0.03], [0.046, 0.0]]) {
      claw(P, hand(0.088, x, y), norm(add(add(ADIR, AX, x * 7), AY, y * 5)), 0.072, 0.026, { w: 'handL', hook: mul(AY, -1), curl: 0.18 });
    }
    // toe claws
    const fd = norm([0.3, 0, 1]), fx = [fd[2], 0, -fd[0]];
    for (const s of [-1, 1]) {
      const at = add(add(add(ANK, [0.008, -0.03, 0.045]), fd, 0.07), fx, s * 0.032);
      claw(P, at, norm(add(add(fd, [0, -0.1, 0]), fx, s * 0.1)), 0.085, 0.03, { w: 'pawL', curl: 0.15 });
    }
  });
}

const GLSL = /* glsl */`{
  vec3 hide = fPal(0, p.y);
  col = hide; gSheen = .5; gSpec = .03;
  float part = vExt.w;
  if (part > 6.5) {
    col = hide;
  } else if (part > 5.5) {
    col = mix(uPal[7] * .5, uPal[7] * .8, smoothstep(.2, 1., vExt.y)); gIn = .7; gSheen = 0.;
  } else if (part > 4.5) {
    float t = vExt.y, ph = t * ${f(TURNS)} - atan(vExt.z, vExt.x) / 6.2831853;
    float g = (fract(ph) - .5) * ${f(DL / TURNS)};
    col = mix(uPal2[6], uPal[6], smoothstep(.1, .8, t));
    col *= mix(.8, 1., smoothstep(0., .015, abs(g)));
    col = mix(col, uPal2[6] * .4, fLine(g, .003) * smoothstep(.1, .2, t));
    gGlow = uFace.z * .25 * smoothstep(.2, 1., t);
    gSheen = 1.; gSpec = .12;
  } else if (part > 3.5) {
    float t = vExt.y, d = 1.;
    for (int i = 0; i < 5; i++) { float s = i == 0 ? .3 : i == 1 ? .44 : i == 2 ? .58 : i == 3 ? .71 : .83; d = min(d, abs(t - s) * .75); }
    col = mix(hide, uPal[8], fLine(d, .0028) * .8);
    col *= mix(.9, 1., smoothstep(0., .02, d));
  } else if (part > 2.5) {
    col = hide * 1.04;
    col = mix(col, uPal[8], (1. - smoothstep(.0, .008, vExt.z)) * .7);
  } else if (part > .5) {
    ${clawGLSL(5)}
  } else if (cLayer(vP0.z) > .5) { // jaw
    vec3 h = (p - ${v3(HC)}) / ${f(HS)}; float sm = h.y - (${f(SEAM)} + (.2 - h.z) * ${f(SLOPE)});
    float inner = max(cEll(vec2(h.x, h.z - .1), vec2(.083, .11)), -.03 - sm);
    float k = fFill(inner);
    vec3 mc = mix(uPal[7], uPal2[7], fFill(cEll(vec2(h.x, h.z - .1), vec2(.045, .075))));
    col = mix(hide, mc, k); gIn = k * .7;
  } else if (cLayer(vP0.x) > .5) { // arms
    vec3 d = q - ${v3(EL)}; float al = dot(d, ${v3(ADIR)});
    float cuff = al - .05 + dot(d - ${v3(ADIR)} * al, d - ${v3(ADIR)} * al) * 3.;
    col = mix(hide, uPal[8], fLine(cuff, .003) * .7); col *= mix(.85, 1., smoothstep(0., .03, abs(cuff)));
  } else {
    vec3 h = (p - ${v3(HC)}) / ${f(HS)}; float sm = h.y - (${f(SEAM)} + (.2 - h.z) * ${f(SLOPE)});
    float ang = atan(q.x, p.z + 1e-6);
    float hem = rHem(ang);
    // palate
    float pal = max(cEll(vec2(h.x, h.z - .1), vec2(.086, .115)), abs(sm) - .014);
    pal = max(pal, .0 - h.z);
    float pk = fFill(pal);
    // belly
    float bd = cEll(vec2(q.x, p.y - .31), vec2(.215, .2)); bd = max(max(bd, p.y - hem - .01), .02 - p.z);
    float legD = (length((q - ${v3(THIGH)}) / ${v3(THR)}) - 1.04) * .13;
    legD = cSmin(legD, max(p.y - .17, .16 - q.x), .03);
    bd = fSmax(bd, -cEll(vec2(q.x - ${f(THIGH[0] + 0.03)}, p.y - ${f(THIGH[1] - 0.03)}), vec2(.12, .13)), .04);
    float bk = fFill(bd);
    col = mix(col, uPal[8], fLine(legD, .003) * .4 * smoothstep(.1, .16, p.y) * smoothstep(-.05, .05, p.z));
    float by = p.y + .5 * q.x * q.x;
    float seg = (by - .175) / .09, sd = (fract(seg + .5) - .5) * .09;
    float inSeg = step(.22, by) * step(by, .4);
    vec3 bc = fPal(4, p.y);
    bc *= mix(1., .88 + .12 * smoothstep(0., .03, abs(sd)), inSeg);
    bc *= mix(.82, 1., smoothstep(0., .04, hem - p.y));
    bc = mix(bc, uPal2[4] * .45, fLine(sd, .0035) * inSeg * .85);
    gBump = sin(fract(seg) * 3.14159) * .008 * smoothstep(.2, .26, by) * (1. - smoothstep(.4, .44, by)) * smoothstep(0., .02, -bd);
    col = mix(hide, uPal[8], fLine(bd, .003) * .6);
    col = mix(col, bc, bk);
    // darker hollow of the ear
    vec2 eh = vec2(abs(h.x), h.y);
    float ear = cTri(eh, vec2(.1, .125), vec2(.15, .115), vec2(.145, .19)) - .006;
    col = mix(col, uPal[8], fFill(max(ear, -.03 - h.z + (abs(h.x) - .12) * .5)) * .55);
    col = mix(col, uPal[7] * .8, pk); gIn = pk * .7;
  }
}`;

// ---------- animation ----------
// whirl: spin the drill. tuck: release the legs. draw: pull the arms inward.
const A = channels({ whirl: 'aux', tuck: 'aux2', draw: 'fold' });
const crouch = { hy: -0.04, lean: 0.2, hp: 0.1, sq: 0.06, fw: 0.3, bend: 0.4 };
const roar = { lean: -0.22, hp: -0.3, sq: -0.05, up: 0.8, fw: 0.0, bend: 0.4, mouth: 1.1, angry: 1, tLift: 0.5, wag: 1, whirl: 1 };
const wind = { hz: -0.07, hy: -0.04, lean: 0.1, hp: 0.35, sq: 0.07, fw: -0.4, up: 0.3, angry: 1, mouth: 0.3, tLift: 0.4, whirl: 1 };
const gore = { hz: 0.13, hy: -0.04, lean: 0.5, hp: 0.1, sq: -0.05, fw: -0.7, up: 0.3, angry: 1, mouth: 0.2, fzL: 0.1, fzR: -0.06, tLift: 0.5, whirl: 1 };
const toss = { hz: 0.11, hy: -0.01, lean: 0.05, hp: -0.45, hr: 0.15, sq: -0.06, fw: 0.2, up: 0.7, angry: 1, mouth: 1.1, fzL: 0.1, fzR: -0.06, tLift: 0.2, whirl: 0.6 };
const inhale = { hz: -0.05, hy: -0.02, lean: -0.28, hp: -0.3, sq: 0.05, up: 0.5, fw: -0.2, bend: 0.5, angry: 0.8, mouth: 0.4, glow: 0.4, tLift: 0.4 };
const exhale = { hz: 0.06, hy: -0.035, lean: 0.3, hp: -0.3, sq: -0.04, up: 0.4, fw: -0.6, angry: 1, mouth: 1.3, glow: 0.6, shake: 0.6, tLift: 0.5, fzL: 0.07, fzR: -0.04 };
const hit = { z: -0.06, hz: -0.04, lean: -0.3, hp: -0.3, hr: 0.2, sq: 0.08, up: 0.6, fw: 0.4, hurt: 1, mouth: 0.9 };
const cheer = { y: 0.1, sq: -0.06, lean: -0.12, hp: -0.25, up: 1.2, fw: 0.3, happy: 1, mouth: 1, wag: 1.5, tLift: 0.5, fy: 0.03 };
const land = { hy: -0.045, sq: 0.1, up: 0.6, fw: 0.3, happy: 1, mouth: 0.7, wag: 1.5 };
const ko = { down: 1, blink: 1, mouth: 0.4, up: 1.0, fw: 0.2, hp: -0.6, hyaw: 0.6, tuck: 1 };
const guard = { hy: -0.045, hz: -0.02, lean: 0.25, hp: 0.3, sq: 0.04, up: 0.3, fw: 1.0, bend: 0.8, draw: 0.8, angry: 1, blink: 0.25, fx: 0.02, tCurl: 0.6 };
const gather = { hy: -0.045, lean: 0.25, hp: 0.25, sq: 0.07, up: 0.3, fw: 0.5, bend: 1, fx: 0.03, angry: 1, glow: 0.4, shake: 0.4, whirl: 1 };

const anim = {
  plan: 'biped', fall: 'none', headAmp: 0.9, stride: 0, lift: 0, cadence: 8, waddle: 0.07, squash: 0.6, energy: 0.7, breath: 2.2, jaw: 0.5,
  battle: A.stance({ hy: -0.025, lean: 0.12, hp: -0.08, up: 0.6, fw: 0.45, bend: 0.5, fzL: 0.04, fzR: -0.04, angry: 0.6, mouth: 0.25, tLift: 0.2, wag: 0.3 }),
  windup: A.stance({ ...wind, hz: -0.05 }), strike: A.stance({ ...gore, hz: 0.09, fzL: 0.06, fzR: 0 }),
  ...A.clips({
    // drops in, stamps and bellows
    intro: [1.7, [[0, { y: 0.3, up: 0.9, fy: 0.03, angry: 0.8, tuck: 0.3 }], [0.14, { y: 0.02, up: 0.7, angry: 0.8 }, 'in'], [0.24, { ...crouch, hy: -0.06, sq: 0.12, angry: 1, shake: 0.8 }, 'out'],
      [0.36, { ...crouch, angry: 1, whirl: 1 }], [0.5, { ...roar, shake: 0.8, glow: 0.3 }, 'back'], [0.66, { ...roar, shake: 0.7, hyaw: 0.25, glow: 0.2 }], [0.84, { ...roar, shake: 0.4, hyaw: -0.2 }], [1, {}]]],
    // lowers the drill, drives in and heaves upward
    attack: [0.85, [[0, {}], [0.28, wind, 'out'], [0.44, gore, 'snap'], [0.58, toss, 'out'], [0.76, { ...toss, hz: 0.09, mouth: 0.7 }], [1, {}]]],
    shoot: [1.1, [[0, {}], [0.3, inhale, 'out'], [0.42, exhale, 'snap'], [0.8, { ...exhale, hz: 0.04, shake: 0.35 }], [1, {}]]],
    charge: [1.2, [[0, {}], [0.22, gather, 'out'], [0.82, { ...gather, hy: -0.055, sq: 0.09, mouth: 0.6, glow: 1, shake: 1, tLift: 0.5, up: 0.45 }], [1, {}]]],
    hit: [0.65, [[0, { ...hit, sq: 0.12 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, hy: -0.02, lean: 0.12, hp: 0.12, angry: 0.8, blink: 0.3, mouth: 0.3 }], [1, {}]]],
    faint: [1.5, [[0, hit], [0.18, { ...hit, hp: -0.4, mouth: 1.1 }, 'out'], [0.4, { hy: -0.05, lean: 0.2, hp: 0.35, side: 0.12, up: -0.2, blink: 0.7, mouth: 0.4 }],
      [0.72, { ...ko, sq: 0.06 }, 'in'], [0.83, { ...ko, y: 0.03, down: 0.95 }, 'out'], [1, ko, 'in']]],
    guard: [1.0, [[0, {}], [0.2, { ...guard, glow: 0.4, sq: 0.08 }, 'back'], [0.78, guard], [1, {}]]],
    happy: [1.6, [[0, {}], [0.12, land, 'out'], [0.3, { ...cheer, hr: 0.15 }, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: -0.15 }, 'out'], [0.8, land, 'in'], [1, {}]]],
    // stamps twice, then snarls
    taunt: [1.6, [[0, {}], [0.14, { fyL: 0.08, side: 0.1, up: 0.6, fw: 0.3, angry: 1, mouth: 0.4 }, 'out'], [0.24, { ...crouch, sq: 0.1, up: 0.4, angry: 1, shake: 0.8 }, 'in'],
      [0.36, { fyR: 0.08, side: -0.1, up: 0.6, fw: 0.3, angry: 1, mouth: 0.4 }, 'out'], [0.46, { ...crouch, sq: 0.1, up: 0.4, angry: 1, shake: 0.8 }, 'in'],
      [0.62, { ...exhale, glow: 0, whirl: 1, up: 0.7, fw: 0.2 }, 'back'], [0.85, { ...exhale, glow: 0, whirl: 1, up: 0.7, fw: 0.2, shake: 0.3 }], [1, {}]]],
  }),
  fidgets: [
    A.clip(2.8, [[0, {}], [0.2, { twist: 0.2, hyaw: 0.7 }], [0.42, { twist: 0.2, hyaw: 0.7, hp: 0.1 }], [0.62, { twist: -0.2, hyaw: -0.7 }], [0.82, { twist: -0.2, hyaw: -0.65 }], [1, {}]]),
    // revs the drill
    A.clip(2.4, [[0, {}], [0.25, { lean: 0.2, hp: 0.3, whirl: 1, angry: 0.6, shake: 0.2 }], [0.6, { lean: 0.22, hp: 0.3, hyaw: 0.2, whirl: 1, angry: 0.6, shake: 0.3 }], [0.75, { hp: -0.3, mouth: 0.8, whirl: 0.3 }, 'out'], [1, {}]]),
    // stretches and yawns
    A.clip(2.8, [[0, {}], [0.3, { lean: -0.2, hp: -0.35, up: 1.2, fw: 0.1, blink: 1, mouth: 1.2, tLift: 0.4 }], [0.6, { lean: -0.22, hp: -0.35, up: 1.3, fw: 0.1, blink: 1, mouth: 1, tLift: 0.4 }], [1, {}]]),
    // swishes its tail
    A.clip(2.2, [[0, {}], [0.25, { tCurl: 1, hyaw: 0.5, wag: 1 }], [0.5, { tCurl: -1, hyaw: 0.3, wag: 1 }], [0.75, { tCurl: 0.8, wag: 1 }], [1, {}]]),
  ],
};

const DAX = new THREE.Vector3(...DDIR);
function rig(ctx) {
  const { B } = ctx, lag = jiggle(110, 9), tail = tailDriver(ctx, TB, { amp: 0.9, sway: 0.04 });
  const legs = ['L', 'R'].map((s) => new Limb(ctx, 'thigh' + s, 'calf' + s, 'paw' + s, [0.4, 0, 1]));
  let spin = 0, rate = 0;
  return (c) => {
    const { o, t, dt, mv, gait } = c, dn = clamp(o.down, 0, 1), tuck = clamp(A.ch(o, 'tuck'), 0, 1), draw = A.ch(o, 'draw');
    const J = lag(o, dt);
    // keep the short legs in reach; carry the rest of the lunge on the whole body
    const h = B.hips, r = h.userData.rest;
    h.position.y = Math.max(h.position.y, r.y - 0.06);
    const lz = clamp(h.position.z - r.z, -0.06, 0.07); c.pivot.position.z += (h.position.z - r.z - lz) * 1.6; h.position.z = r.z + lz;

    rate += (clamp(A.ch(o, 'whirl'), 0, 1) * 28 - rate) * (1 - Math.exp(-8 * dt)); spin = (spin + rate * dt) % TAU;
    B.drill.quaternion.setFromAxisAngle(DAX, spin);
    B.jaw.rotation.x = 0.18 + clamp(o.mouth, 0, 1.3) * 0.34 * (1 - dn * 0.3);

    ['L', 'R'].forEach((s, i) => {
      const sg = i ? -1 : 1, up = o['up' + s], fw = o['fw' + s];
      const idle = Math.sin(t * 2.2 + i) * 0.04;
      rot(B['arm' + s], sg, -fw * 0.4 + idle, -0.1 - fw * 0.5 - draw * 0.5, -0.25 + up * 0.85 + J[0] * 0.3, 'YZX');
      rot(B['fore' + s], sg, -0.3 - o.bend * 0.45, -0.1 - o.bend * 0.3 - draw * 0.4, 0);
      rot(B['hand' + s], sg, Math.sin(t * 2 + sg) * 0.06, 0, 0);
      const [st, lf] = stepCycle(gait + i * Math.PI);
      const L = legs[i];
      rot(L.up, sg, 0.3 * tuck, 0, 0.3 * tuck); rot(L.lo, sg, 0.2 * tuck, 0, 0); rot(L.end, sg, 0.8 * tuck, 0, 0);
      const fy = Math.max(0, o['fy' + s]);
      L.place(o.fx, fy + lf * 0.045 * mv, o['fz' + s] + st * 0.075 * mv, lf * 0.25 * mv + fy * 3, 0, 0, tuck);
    });
    tail(c, J, 0.05, 0.5);
    if (dn > 0) {
      pivotAbout(c, [0, 0.35, 0], dn * 1.3, 0, dn * 0.2); c.pivot.position.z -= dn * 0.3;
      layTail(c, B.tail0, TAIL[4], [0.5, 0.05, -1], dn);
    }
  };
}

export default beast({
  id: 'rhydon', size: 2.4, height: 1.0, radius: 0.42, center: 0.48,
  res: 0.005, tris: 6200, floor: 0, blend: 0.04, skinSoft: 0.03,
  base: { c: 0x9ea5b2, c2: 0x848b9a, lo: 0.05, hi: 0.9 },
  colors: {
    arm: 0xa0a8b8, leg: 0xa0a8b8, jaw: 0xa0a8b8,
    belly: { c: 0xeadcc0, c2: 0xd2c0a0, lo: 0.1, hi: 0.5 },
    claw: { c: 0xfffcf4, c2: 0xc8ccd4 },
    drill: { c: 0xeedcb8, c2: 0xbca080 },
    maw: { c: 0xc04a52, c2: 0xee8a88 },
    seam: 0x4c5468,
  },
  shiny: { base: { c: 0xc4b878, c2: 0xa89a5c }, belly: { c: 0xf6ecd0, c2: 0xe4d4b0 }, seam: 0x6a5c30, drill: { c: 0xf0e0c0, c2: 0xc0a888 } },
  line: 0x262a38, lineCol: [0x3a4054, 0x54482a], ao: 0xa0a2b8, shinyAO: 0xc8b8a0, glow: 0xffc070,
  shade: { rim: 0.45, soft: 0.18, ramp: -0.06, shade: 0xf0f0ff },
  mouthAt: hp(0, SEAM - 0.02, 0.24), mouthBone: 'head',
  bump: true, glslHead: glslTrack('rHem', HEM), glsl: GLSL,
  build, parts, anim, rig,
  fixAO: (ao, x, y, z, c) => (c[0] < 128 ? Math.max(ao, 0.75) : lerp(ao, Math.max(ao, 0.85), smooth(0.12, 0.18, Math.abs(x)) * smooth(0.4, 0.48, y) * (1 - smooth(0.62, 0.68, y)))),
});
