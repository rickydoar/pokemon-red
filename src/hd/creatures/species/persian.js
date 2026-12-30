import { add, clamp, lerp, smooth, pulse, f, v2, field, eyes, mouth, clipSet, clip, rot, Spring, pivotAbout, Limb, stepCycle, layTail, slitFill, ear, whisker, blob, curlPath, curve, tailBones, tailMesh, stance, make } from '../families/persian.js';

// Persian: a sleek, haughty big cat with round dark-rimmed ears and a ruby on its brow.

const HC = [0, 0.8, 0.34];
const FLEG = [[0.095, 0.46, 0.2], [0.1, 0.26, 0.185], [0.1, 0.075, 0.215]];
const HLEG = [[0.09, 0.47, -0.25], [0.105, 0.25, -0.33], [0.1, 0.075, -0.28]];
const TAIL = curve(curlPath([[0, 0.52, -0.33], [0, 0.45, -0.44], [0, 0.39, -0.51]], { c: [0.52, -0.62], r0: 0.15, r1: 0.04, a0: -Math.PI / 2 - 0.3, turns: 1.2, n: 12 }));
const STOPS = [0, 0.1, 0.2, 0.3, 0.42, 0.6, 1];
const EAR_A = add(HC, [0.105, 0.065, -0.02]);

const bodyGLSL = /* glsl */`{
  vec3 fur = fPal(0, p.y);
  col = fur; gSheen = .5;
  if (vExt.w > 5.5) { // gem
    vec3 g = vExt.xyz;
    col = mix(uPal2[4], uPal[4], smoothstep(.3, -.8, g.y));
    col = mix(col, uPal2[4] * .5, smoothstep(.55, .2, g.z) * .7);
    col = mix(col, vec3(1.), cFill(cEll(g.xy - vec2(-.3, .35), vec2(.22, .16))));
    gSpec = .6; gFlat = .5; gGlow = .15 + uFace.z * .6;
  } else if (vExt.w > 4.5) {
    col = vec3(.96, .95, .92); gSpec = .2;
  } else if (vExt.w > 3.5) {
    col = fur * mix(1., .88, smoothstep(.8, 1., vExt.y));
  } else if (vExt.w > 2.5) {
    vec3 inner = mix(uPal2[3], uPal[3], smoothstep(-.02, .12, vExt.y));
    col = mix(vExt.z > .045 ? mix(uPal[2], uPal[3], .25) : uPal[2], inner, cFill(vExt.z));
    gSheen = .2;
  } else if (vExt.w > 1.5) {
    col = uPal[5]; gFlat = .4;
  } else {
    // paler underside
    float belly = smoothstep(.47, .38, p.y) * smoothstep(.1, .04, q.x) * step(-.4, p.z);
    col = mix(col, uPal[1], belly * .5);
  }
}`;

function build(S, def) {
  S.bone('hips', 'root', [0, 0.5, -0.24]);
  S.ball([0, 0.51, -0.24], [0.12, 0.125, 0.15]);
  S.bone('spine', 'hips', [0, 0.51, -0.12]);
  S.limb([0, 0.525, -0.2], [0, 0.52, -0.06], 0.1, 0.106, { k: 0.06, bone: 'hips', bone2: 'spine' });
  S.limb([0, 0.52, -0.06], [0, 0.51, 0.08], 0.106, 0.115, { k: 0.03 });
  S.bone('chest', 'spine', [0, 0.51, 0.06]);
  S.ball([0, 0.5, 0.16], [0.135, 0.15, 0.16], { k: 0.07 });
  S.bone('neck', 'chest', [0, 0.56, 0.22]);
  S.bone('head', 'neck', [0, 0.73, 0.31]);
  S.limb([0, 0.52, 0.19], [0, 0.76, 0.32], 0.115, 0.085, { k: 0.08, bone: 'neck', bone2: 'head' });
  // broad, flat-topped skull tapering to the chin
  S.ball(HC, [0.15, 0.11, 0.135], { k: 0.05 });
  S.box(add(HC, [0, 0.035, 0.015]), [0.12, 0.07, 0.1], { round: 0.06, k: 0.05 });
  S.both(() => {
    S.ball(add(HC, [0.08, -0.02, 0.04]), [0.085, 0.075, 0.09], { k: 0.05 });
    S.ball(add(HC, [0.036, -0.06, 0.125]), [0.046, 0.038, 0.045], { k: 0.03 });
  });
  S.limb(add(HC, [0, 0.03, 0.09]), add(HC, [0, -0.04, 0.15]), 0.05, 0.03, { k: 0.04 });
  S.ball(add(HC, [0, -0.1, 0.085]), [0.062, 0.042, 0.062], { k: 0.04 });
  const F = (S.F = field(S));

  const paw = (a, bone) => S.with({ bone }, () => {
    S.ball([a[0], 0.043, a[2] + 0.028], [0.058, 0.046, 0.07], { k: 0.02 });
    for (const k of [-1, 0, 1]) S.ball([a[0] + k * 0.034, 0.032, a[2] + 0.082 - Math.abs(k) * 0.012], [0.023, 0.032, 0.032], { k: 0.007 });
  });
  S.both(() => {
    S.bone('earL', 'head', EAR_A);
    S.bone('whiskL', 'head', F.out(add(HC, [0, -0.05, 0.08]), [1, 0, 0.6]));
    S.with({ group: 'leg' }, () => {
      S.bone('fUpL', 'chest', FLEG[0]); S.bone('fLoL', 'fUpL', FLEG[1]); S.bone('fPawL', 'fLoL', FLEG[2]);
      S.ball([0.078, 0.5, 0.19], [0.065, 0.11, 0.09], { bone: 'fUpL', k: 0.04 });
      S.limb(FLEG[0], FLEG[1], 0.072, 0.047, { bone: 'fUpL', k: 0.03 });
      S.limb(FLEG[1], FLEG[2], 0.047, 0.04, { bone: 'fLoL', k: 0.015 });
      paw(FLEG[2], 'fPawL');
      S.bone('hUpL', 'hips', HLEG[0]); S.bone('hLoL', 'hUpL', HLEG[1]); S.bone('hPawL', 'hLoL', HLEG[2]);
      S.ball([0.088, 0.44, -0.26], [0.07, 0.135, 0.115], { bone: 'hUpL', k: 0.04, rot: [-0.35, 0, 0] });
      S.limb([0.098, 0.39, -0.24], HLEG[1], 0.075, 0.046, { bone: 'hUpL', k: 0.03 });
      S.limb(HLEG[1], HLEG[2], 0.046, 0.039, { bone: 'hLoL', k: 0.015 });
      paw(HLEG[2], 'hPawL');
    });
  });
  S.tail = tailBones(S, 'tail', 'hips', TAIL, STOPS);

  const E = eyes(S, F, {
    from: add(HC, [0, 0.005, 0.02]), dir: [0.66, 0.1, 1], front: 0.35, w: 0.044, h: 0.034, tilt: -0.3, line: 0.0038, lineLo: 0.6,
    color: 0x1c1414, color2: 0x3a2c2c, anger: 0.6, closedW: 0.036, closedT: 0.0045, blushAt: [0.02, -0.06],
    shape: `float tri = cTri(e, vec2(-er.x * .95, -er.y * .2), vec2(er.x * .6, -er.y * .8), vec2(er.x * .8, er.y * .75)) - er.y * .3;
      shape = fSmax(tri, cEll(e - vec2(er.x * .05, -er.y * .05), er * vec2(1.15, 1.1)), er.y * .4);`,
    fill: slitFill({ at: [-0.12, -0.15], r: [0.12, 0.85], glint: 0.5 }),
    extra: `col = mix(col, ink, cFill(fStroke(e, vec2(-er.x * 1.15, -er.y * .15), vec2(er.x * .85, er.y * .95 - angry * er.y * .2), .002, .004)) * vis);`,
  });
  const nAt = F.out(add(HC, [0, -0.045, 0.05]), [0, 0, 1]);
  const mAt = F.out(add(HC, [0, -0.088, 0.05]), [0, 0, 1]);
  const M = mouth(S, {
    at: mAt, w: 0.055, open: 0.045, line: 0.003, round: 0.6, lift: 0.1, inside: 0x8a2a3a, tongue: 0xf09098,
    coords: `float ma = atan(p.x, p.z - ${f(HC[2] + 0.04)} + 1e-6); m = vec2(ma * .12, p.y - ${f(mAt[1])}); gate = step(${f(HC[2] + 0.05)}, p.z);`,
    curve: '-.012 * t * t * (1. - 2.2 * uEye.z) + .006 * (1. - smoothstep(0., .5, t))',
    inner: `float fx = abs(m.x) / MW - .55; float fd = cTri(vec2(fx * MW, s - hi), vec2(-.008, .003), vec2(.008, .003), vec2(0., -.02));
      inner = mix(inner, vec3(.97, .95, .9), cFill(fd));`,
    over: `float fx2 = abs(m.x) / MW - .6; float fo = cTri(vec2(fx2 * MW, s), vec2(-.007, .001), vec2(.007, .001), vec2(0., -.016));
      col = mix(col, uLine, cFill(fo - .0022) * (1. - ok) * gate); col = mix(col, vec3(.97, .95, .9), cFill(fo) * (1. - ok) * gate);`,
  });
  const nose = `{ vec2 np = p.xy - ${v2(0, nAt[1])}; float g = step(${f(nAt[2] - 0.05)}, p.z);
    float nd = cTri(np, vec2(-.014, .007), vec2(.014, .007), vec2(0., -.008)) - .005;
    col = mix(col, uLine, fLine(cSeg(np, vec2(0., -.01), vec2(0., ${f(mAt[1] - nAt[1] + 0.006)})), .0028) * g * .9);
    col = mix(col, uLine * .8, cFill(nd) * g); }`;
  def.glslFace = M + nose + E;
}

function parts(P, S) {
  const F = S.F;
  const g = F.out(HC, [0, 0.55, 1]), gn = F.n(g);
  blob(P, add(g, gn, 0.002), [0.024, 0.024, 0.014], { dir: gn, w: 'head', part: 6, nu: 16, nv: 10 });
  tailMesh(P, TAIL, STOPS, S.tail, (t) => lerp(0.038, 0.044, smooth(0.3, 0.7, t)) * lerp(1, 0.75, smooth(0.8, 1, t)), { part: 4, nv: 56, cap: 0.04 });
  P.both(() => {
    ear(P, {
      at: EAR_A, dir: [0.85, 0.55, -0.15], face: [0.3, 0.15, 1],
      pts: [[-0.05, -0.06], [-0.07, 0.03], [-0.062, 0.11], [-0.02, 0.16], [0.03, 0.16], [0.068, 0.11], [0.075, 0.03], [0.05, -0.06]],
      center: [0, 0.065], bowl: [[-0.045, -0.09], [-0.056, 0.02], [-0.047, 0.1], [-0.012, 0.14], [0.026, 0.14], [0.052, 0.1], [0.058, 0.02], [0.045, -0.09]],
      depth: 0.025, thick: 0.022, rim: 0.012, w: 'earL', part: 3, soft: 0.03,
    });
    for (const [dy, d, L] of [[0.014, 0.1, 0.17], [-0.004, -0.14, 0.18], [-0.022, -0.4, 0.15]]) {
      const a = F.out(add(HC, [0, -0.058 + dy, 0.09]), [1, 0, 0.6]);
      whisker(P, a, [1, d, -0.4], L, 0.0055, { w: 'whiskL', bow: [0, 0.015, 0.02], flat: 0.75, sink: 0.02 });
    }
    for (const [a, bone] of [[FLEG[2], 'fPawL'], [HLEG[2], 'hPawL']]) for (const k of [-1, 0, 1])
      P.claw([a[0] + k * 0.034, 0.03, a[2] + 0.108 - Math.abs(k) * 0.012], [k * 0.15, -0.3, 1], 0.03, 0.009, { w: bone, part: 5, nu: 6, nv: 4, curl: 0.3 });
  });
}

// aux: rear up. aux2: arch the back. flap: bristle. jaw: release the legs.
const crouch = { hy: -0.07, lean: 0.08, hp: 0.05, sq: 0.05, ear: -0.5 };
const roar = { aux: 0.35, lean: -0.1, hp: -0.35, mouth: 1.1, angry: 0.8, ear: -0.3, flap: 1, tLift: 0.5, wag: 1 };
const wind = { hz: -0.07, hy: -0.08, lean: 0.06, hp: -0.05, sq: 0.05, angry: 1, mouth: 0.4, ear: -0.8, flap: 0.6, tCurl: -0.6 };
const swipe = { hz: 0.12, aux: 0.55, lean: -0.05, twist: 0.3, hyaw: -0.25, hp: 0.05, angry: 1, mouth: 1.1, ear: -0.6, flap: 1, fzR: 0.26, fyR: 0.26, fzL: 0.08, fyL: 0.06, tCurl: 0.6 };
const rake = { ...swipe, hz: 0.14, aux: 0.25, lean: 0.08, twist: 0.4, fzR: 0.2, fyR: 0.06, mouth: 0.7 };
const inhale = { hz: -0.06, hy: -0.05, lean: -0.12, hp: -0.25, sq: 0.04, angry: 0.8, mouth: 0.3, ear: -0.4, glow: 0.5, tLift: 0.4 };
const exhale = { hz: 0.08, hy: -0.05, lean: 0.12, hp: -0.25, sq: -0.03, angry: 1, mouth: 1.2, ear: -0.7, glow: 0.6, shake: 0.4, flap: 1, fzL: 0.08, tLift: 0.4 };
const hit = { z: -0.08, hz: -0.05, aux: 0.3, lean: -0.15, hp: -0.3, hr: 0.2, sq: 0.06, hurt: 1, mouth: 0.8, ear: -1, tLift: -0.3 };
const cheer = { y: 0.14, sq: -0.05, aux: 0.4, hp: -0.25, happy: 1, mouth: 0.9, blush: 1, fy: 0.08, by: 0.05, ear: 0.6, wag: 1.5, tLift: 0.5 };
const land = { hy: -0.07, sq: 0.08, happy: 1, mouth: 0.6, blush: 1, ear: -0.3, wag: 1.5 };
const ko = { down: 1, blink: 1, mouth: 0.3, ear: -0.8, hp: 0.1, jaw: 1 };
const guard = { hy: -0.1, hz: -0.03, lean: 0.1, hp: 0.3, sq: 0.05, angry: 0.8, blink: 0.3, ear: -1, flap: 1, tCurl: 0.8 };
const hiss = { aux2: 1, hy: -0.02, hp: 0.1, angry: 1, mouth: 1.1, ear: -1, flap: 1, tLift: 0.8, shake: 0.4 };

const anim = {
  plan: 'quad', fall: 'none', headAmp: 0.8, stride: 0, lift: 0, cadence: 10, waddle: 0.02, squash: 0.6, turn: 0.25,
  battle: stance({ hy: -0.04, lean: 0.06, hp: -0.05, fzL: 0.06, fzR: -0.05, angry: 0.45, ear: -0.2, tLift: 0.2, wag: 0.5 }),
  windup: stance({ ...wind, hy: -0.06 }),
  strike: stance({ hz: 0.1, hy: -0.02, lean: 0.1, hp: -0.1, sq: -0.04, mouth: 1, ear: -0.6, flap: 1 }),
  ...clipSet({
    intro: [1.4, [[0, { ...crouch, blink: 1 }], [0.14, { ...crouch, angry: 0.5 }], [0.3, { y: 0.12, aux: 0.4, hp: -0.2, mouth: 0.8, angry: 0.6, fy: 0.08, by: 0.05 }, 'out'], [0.42, { ...crouch, angry: 0.8 }, 'in'], [0.56, { ...roar, shake: 0.5 }, 'back'], [0.82, { ...roar, shake: 0.25 }], [1, {}]]],
    attack: [0.8, [[0, {}], [0.28, wind, 'out'], [0.44, swipe, 'snap'], [0.52, swipe], [0.62, rake, 'in'], [0.76, { ...rake, mouth: 0.4 }], [1, {}]]],
    shoot: [1.0, [[0, {}], [0.3, inhale, 'out'], [0.42, exhale, 'snap'], [0.78, { ...exhale, hz: 0.05, shake: 0.25 }], [1, {}]]],
    charge: [1.1, [[0, {}], [0.25, { ...crouch, angry: 1, glow: 0.4, shake: 0.4, flap: 0.6 }, 'out'], [0.8, { ...crouch, hy: -0.1, angry: 1, mouth: 0.5, glow: 1, shake: 1, flap: 1, tLift: 0.6, wag: 1 }], [1, {}]]],
    hit: [0.6, [[0, { ...hit, sq: 0.1 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.06, hp: 0.1, angry: 0.6, blink: 0.4 }], [1, {}]]],
    faint: [1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, roll: 0.06 }, 'out'], [0.45, { ...ko, down: 0.25, hy: -0.08, hp: 0.3, jaw: 0.2 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.03 }, 'out'], [1, ko]]],
    guard: [0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.78, guard], [1, {}]]],
    happy: [1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]],
    taunt: [1.3, [[0, {}], [0.2, hiss, 'back'], [0.75, { ...hiss, shake: 0.3, hr: 0.1 }], [1, {}]]],
  }),
  fidgets: [
    clip(2.6, [[0, {}], [0.2, { hyaw: 0.7, hp: -0.1 }], [0.45, { hyaw: 0.7, hp: -0.1 }], [0.65, { hyaw: -0.6, hp: -0.15, blink: 0.4 }], [0.85, { hyaw: -0.6, hp: -0.15, blink: 0.4 }], [1, {}]]),
    // long cat stretch
    clip(2.6, [[0, {}], [0.3, { hy: -0.06, hz: -0.08, lean: 0.35, hp: -0.4, fz: 0.16, blink: 1, mouth: 0.9, tLift: 0.6 }], [0.7, { hy: -0.07, hz: -0.08, lean: 0.38, hp: -0.4, fz: 0.16, blink: 1, mouth: 0.7, tLift: 0.7 }], [1, {}]]),
    // haughty sniff
    clip(2.0, [[0, {}], [0.25, { hp: -0.35, hyaw: 0.4, hr: 0.15, blink: 1, wag: 1 }], [0.75, { hp: -0.35, hyaw: 0.45, hr: 0.15, blink: 1, wag: 1 }], [1, {}]]),
  ],
};

function rig(ctx) {
  const { B } = ctx;
  const legs = ['L', 'R'].map((s) => ({ f: new Limb(ctx, 'fUp' + s, 'fLo' + s, 'fPaw' + s, [0, 0, -1]), h: new Limb(ctx, 'hUp' + s, 'hLo' + s, 'hPaw' + s, [0, 0, -1]) }));
  const tail = STOPS.slice(0, -1).map((_, i) => B['tail' + i]);
  const ey = new Spring(120, 9); let py = 0, wag = 0;
  return (c) => {
    const { o, t, dt, mv, gait } = c;
    const dn = clamp(o.down, 0, 1), free = clamp(o.jaw, 0, 1), live = 1 - dn;
    const y = o.y + o.hy; if (dt > 0) ey.v += clamp((y - py) / dt, -3, 3) * dt * 30; py = y;
    const sy = clamp(ey.step(0, dt), -0.5, 0.5);
    wag += dt * (2 + o.wag * 4 + mv * 3);
    const g = Math.sin(gait), gc = Math.cos(gait);
    B.hips.position.y += -0.01 + 0.008 * gc * mv;
    B.hips.rotation.x += -o.aux * 0.5 - o.aux2 * 0.3;
    B.spine.rotation.x += o.aux2 * 0.3;
    B.chest.rotation.x += o.aux2 * 0.35;
    B.hips.rotation.z += g * 0.03 * mv;
    B.neck.rotation.x += o.hp * 0.25 + o.aux * 0.25 - o.aux2 * 0.2 - 0.05 * mv;
    B.neck.rotation.y += o.hyaw * 0.3;
    B.head.rotation.x += o.aux * 0.2 - o.lean * 0.5 + 0.1 * mv;

    ['L', 'R'].forEach((s, i) => {
      const sg = i ? -1 : 1;
      const tw = pulse(t, 3.9 + i * 0.9, 0.22, i * 1.3) * live;
      const e = clamp(o.ear, -1.2, 1.2);
      rot(B['ear' + s], sg, -e * 0.35 + sy * 0.3, -Math.min(e, 0) * 0.4, e * 0.15 - tw * 0.2 - sy * 0.3);
      rot(B['whisk' + s], sg, 0, -o.flap * 0.2, o.mouth * 0.08 + sy * 0.2 + Math.sin(t * 12) * 0.03 * pulse(t, 3.3, 0.5));
      const L = legs[i];
      const [fs, fl] = stepCycle(gait + i * Math.PI, 0.6), [hs, hl] = stepCycle(gait + Math.PI * 1.5 + i * Math.PI, 0.6);
      rot(L.f.up, sg, -0.35 * free + (i ? 0.2 : 0) * free, 0, 0); rot(L.f.lo, sg, 0.3 * free, 0, 0); rot(L.f.end, sg, 0.5 * free, 0, 0);
      rot(L.h.up, sg, 0.25 * free - (i ? 0.3 : 0) * free, 0, 0); rot(L.h.lo, sg, -0.2 * free, 0, 0); rot(L.h.end, sg, 0.5 * free, 0, 0);
      const fy = Math.max(0, o['fy' + s]);
      L.f.place(o.fx, fy + fl * 0.07 * mv + o.aux * 0.12, o['fz' + s] + fs * 0.13 * mv + o.aux * 0.05, fl * 0.5 * mv + Math.min(fy * 4, 0.7) + o.aux * 0.5, 0, 0, free);
      L.h.place(o.fx, o.by + hl * 0.06 * mv, o.bz + hs * 0.13 * mv, hl * 0.5 * mv + o.by * 4, 0, 0, free);
    });
    tail.forEach((b, i) => {
      const k = i < 4 ? 1 : 0.3, w = Math.sin(wag - i * 0.9) * (0.08 + 0.12 * o.wag) * live;
      b.rotation.set(((i < 3 ? o.tLift * 0.12 : 0) + sy * 0.1) * live, (w * k + o.tCurl * 0.18 * k + (i === 0 ? -0.3 : 0)) * live, 0);
    });
    if (dn > 0) {
      pivotAbout(c, [0, 0.5, 0], 0, 0, dn * 1.45);
      c.pivot.position.x += dn * 0.25;
      B.neck.rotation.z += dn * 0.1;
      layTail(c, tail[0], TAIL(0.6), [0.3, -0.05, -1], dn);
    }
  };
}

export default make({
  id: 'persian', size: 1.5, height: 0.98, radius: 0.5, center: 0.5,
  res: 0.0055, tris: 11500, floor: 0, skinSoft: 0.025, aoReach: 0.1, relax: 8,
  base: { c: 0xf6e8c0, c2: 0xe6d2a4, lo: 0.0, hi: 0.9 },
  colors: {
    belly: 0xfff6e0,
    ear: 0x4e4440,
    inner: { c: 0xb8a08c, c2: 0x8e7868 },
    gem: { c: 0xff4a5a, c2: 0xb01030 },
    whisker: 0xf4e6c4,
  },
  shiny: {
    base: { c: 0xe4dcec, c2: 0xc4b8d6 }, belly: 0xfaf6ff, ear: 0x463c58,
    inner: { c: 0xd8a0d8, c2: 0xa870b0 }, gem: { c: 0x58c8ff, c2: 0x2050c0 }, whisker: 0xe4dcec,
  },
  line: 0x3a2a20, lineCol: [0x6a5038, 0x6a4a70], ao: 0xd0b0a8, glow: 0xff8090,
  shade: { rim: 0.45, soft: 0.2, ramp: -0.08, shade: 0xfff4ec },
  glsl: bodyGLSL, build, parts, anim, rig,
});
