import { add, sub, mul, norm, cross, clamp, lerp, smooth, pulse, f, v3, field, eyes, mouth, clip, mirror, rot, layTail, slitFill, ear, whisker, curlPath, curve, tailBones, tailMesh, biped, bipedClips, stance, make } from '../families/persian.js';

// Meowth: a big-headed alley cat with a gold charm, six long whiskers and a curled tail.

const HC = [0, 0.63, 0.02];
const ARM = [[0.07, 0.425, 0.0], [0.19, 0.35, -0.01], [0.29, 0.28, 0.06]];
const LEG = [[0.06, 0.28, 0.0], [0.085, 0.2, 0.03], [0.1, 0.11, 0.0]];
const TAIL = curve(curlPath([[0, 0.28, -0.05], [0, 0.24, -0.17], [0, 0.24, -0.28]], { c: [0.335, -0.37], r0: 0.095, r1: 0.025, a0: -Math.PI / 2, turns: 1.3, n: 12 }));
const STOPS = [0, 0.1, 0.2, 0.3, 0.42, 0.6, 1];
const EAR_A = [0.165, 0.725, -0.01];

const bodyGLSL = /* glsl */`{
  vec3 fur = fPal(0, p.y);
  col = fur; gSheen = .35;
  if (vExt.w > 5.5) { // coin
    vec2 e = vExt.xy;
    vec3 gold = mix(uPal2[4], uPal[4], smoothstep(-.1, .1, e.y));
    float rim = abs(vExt.z + .016);
    float band = abs(fract((e.y + .11) / .044) - .5) * .044;
    float inside = step(vExt.z, -.016);
    float ln = max(fLine(rim, .0022), fLine(band, .0022) * inside);
    gold = mix(gold, uPal2[4] * .55, ln * .85);
    gold = mix(gold, vec3(1., .95, .7), cFill(cEll(cRot(-.3) * (e - vec2(-.022, .05)), vec2(.008, .022))) * .7);
    col = gold; gSpec = .5; gSheen = 1.; gGlow = uFace.z * .5;
  } else if (vExt.w > 4.5) { // claws
    col = vec3(.95, .94, .9); gSpec = .2;
  } else if (vExt.w > 3.5) { // tail
    float k = fFill((.4 - vExt.y) * .9 + .004 * sin(atan(vExt.z, vExt.x + 1e-5) * 3.));
    col = mix(fur, fPal(1, p.y), k);
    col *= mix(1., .82, smoothstep(.75, 1., vExt.y));
  } else if (vExt.w > 2.5) { // ears
    vec3 inner = mix(uPal2[3], uPal[3], smoothstep(0., .14, vExt.y));
    col = mix(uPal[2], inner, cFill(vExt.z));
    gSheen = .2;
  } else if (vExt.w > 1.5) { // whiskers
    col = mix(fur, uPal[5], .5); gFlat = .35;
  } else {
    // feet: clean cuff around the shin
    vec3 a = ${v3(LEG[1])}, ax = normalize(${v3(sub(LEG[2], LEG[1]))});
    float cuff = .05 - dot(q - a, ax);
    float k = fFill(max(cuff, .02 - q.x)) * step(p.y, .24) * step(-.09, p.z);
    col = mix(fur, fPal(1, p.y), k);
  }
}`;

function build(S, def) {
  S.bone('hips', 'root', [0, 0.3, 0]);
  S.ball([0, 0.325, 0.01], [0.11, 0.105, 0.1]);
  S.bone('chest', 'hips', [0, 0.37, 0]);
  S.ball([0, 0.41, 0], [0.085, 0.085, 0.08], { k: 0.06 });
  S.limb([0, 0.43, 0], [0, 0.52, 0.01], 0.06, 0.06, { k: 0.04 });
  S.bone('head', 'chest', [0, 0.5, 0.01]);
  S.ball(HC, [0.25, 0.18, 0.19], { k: 0.03 });
  S.both(() => S.ball(add(HC, [0.11, -0.02, 0.02]), [0.165, 0.14, 0.155], { k: 0.07 }));
  S.ball(add(HC, [0, -0.075, 0.08]), [0.13, 0.1, 0.12], { k: 0.06 });
  const F = (S.F = field(S));

  S.both(() => {
    S.bone('earL', 'head', EAR_A);
    S.bone('whiskL', 'head', F.out(HC, [0.9, -0.1, 0.4]));
    S.bone('antL', 'head', F.out(HC, [0.3, 0.5, 0.85]));
    S.with({ group: 'limb' }, () => {
      S.bone('thighL', 'hips', LEG[0]); S.bone('calfL', 'thighL', LEG[1]); S.bone('footL', 'calfL', LEG[2]);
      S.limb(LEG[0], LEG[1], 0.036, 0.029, { bone: 'thighL', k: 0.025 });
      S.limb(LEG[1], LEG[2], 0.029, 0.04, { bone: 'calfL', k: 0.015 });
      S.with({ bone: 'footL' }, () => {
        const x = LEG[2][0];
        S.limb(LEG[2], [x + 0.005, 0.05, 0.03], 0.041, 0.05, { k: 0.02 });
        S.ball([x + 0.008, 0.045, 0.065], [0.068, 0.052, 0.11], { k: 0.025, rot: [0, 0.15, 0] });
        for (const k of [-1, 0, 1]) S.ball([x + 0.022 + k * 0.04, 0.034, 0.155 - Math.abs(k) * 0.012 - k * 0.006], [0.026, 0.036, 0.042], { k: 0.008 });
      });
    });
  });
  S.shell({ tris: 2600, res: 0.004, group: 'limb' }, () => S.both(() => {
      S.bone('shL', 'chest', ARM[0]); S.bone('elbL', 'shL', ARM[1]); S.bone('handL', 'elbL', ARM[2]);
      S.limb(add(ARM[0], [-0.025, 0, 0]), ARM[1], 0.034, 0.03, { bone: 'shL', k: 0.025 });
      S.limb(ARM[1], ARM[2], 0.03, 0.034, { bone: 'elbL', k: 0.012 });
      S.bone('clawL', 'handL', add(ARM[2], norm(sub(ARM[2], ARM[1])), 0.05));
      S.with({ bone: 'handL' }, () => {
        const H = handFrame();
        S.limb(ARM[2], H.at(0, 0, 0.035), 0.034, 0.042, { k: 0.015 });
        S.ball(H.at(0, 0, 0.04), [0.055, 0.04, 0.048], { dir: H.F, up: H.U, k: 0.015 });
        for (const k of [-1, 0, 1]) S.ball(H.at(k * 0.032, -0.008, 0.072 - Math.abs(k) * 0.008), [0.024, 0.03, 0.028], { dir: H.F, up: H.U, k: 0.006 });
      });
  }));
  S.tail = tailBones(S, 'tail', 'hips', TAIL, STOPS);

  const E = eyes(S, F, {
    from: HC, dir: [0.58, 0.03, 1], front: 0.25, w: 0.066, h: 0.08, tilt: 0.1, line: 0.0055, lineLo: 0.75,
    color: 0x1c1414, color2: 0x3a2c2c, anger: 0.9, closedW: 0.055, closedT: 0.0065, blushAt: [0.06, -0.075],
    shape: `vec2 ee = e; ee.x *= 1. + .1 * (e.y / er.y); shape = cEll(ee, er);`,
    fill: slitFill({ at: [-0.12, -0.08], r: [0.13, 0.74], glint: 0.6 }),
  });
  const mAt = F.out(HC, [0, -0.47, 1]);
  const M = mouth(S, {
    at: mAt, w: 0.125, open: 0.062, rest: 0.9, line: 0.004, round: 0.6, lift: 0.08, inside: 0x9a3a48, tongue: 0xf4a0a8,
    coords: `float ma = atan(p.x, p.z - ${f(HC[2])} + 1e-6); m = vec2(ma * .19, p.y - ${f(mAt[1])}); gate = step(.08, p.z);`,
    curve: '.028 * t * t * (1. - .8 * uEye.y) - .004 * sin(min(t, 1.) * 3.1416)',
    inner: `float fx = abs(m.x) / MW - .62; float fd = cTri(vec2(fx * MW, s - hi), vec2(-.015, .004), vec2(.015, .004), vec2(0., -.03));
      inner = mix(inner, uLine, cFill(fd - .002) * .6); inner = mix(inner, vec3(.97, .95, .9), cFill(fd));`,
  });
  def.glslFace = M + E;
}

function handFrame() {
  const F = norm(sub(ARM[2], ARM[1]));
  const X = norm(cross([0.6, 0.8, 0], F)), U = cross(F, X);
  return { F, U, X, at: (x, y, z) => add(add(add(ARM[2], X, x), U, y), F, z) };
}

function parts(P, S) {
  const F = S.F;
  // koban charm, bent over the forehead
  const c0 = add(F.out(HC, [0, 0.8, 0.8]), [0, 0.012, 0.008]), up = norm([0, 1, -0.55]);
  const W = 0.056, Hh = 0.1;
  const rings = [[0, 1], [0.4, 1], [0.7, 1], [0.85, 1], [0.95, 1], [1, 0.5], [1, 0], [0.9, -0.5], [0, -0.5]];
  const shapeR = (a) => { const cx = Math.cos(a), cy = Math.sin(a); const e = 2.6; const r = 1 / Math.pow(Math.pow(Math.abs(cx) / W, e) + Math.pow(Math.abs(cy) / Hh, e), 1 / e); return [cx * r, cy * r, r]; };
  P.grid(32, rings.length - 1, (u, v, i, j) => {
    const [x0, y0, R] = shapeR(u * Math.PI * 2), [r, s] = rings[j], x = x0 * r, y = y0 * r;
    const base = add(add(c0, [1, 0, 0], x), up, y);
    const n = cross([1, 0, 0], up);
    const lift = (s > 0 ? 0.006 + 0.016 * Math.sqrt(Math.max(0, 1 - r ** 4)) * s : -0.004 + s * 0.02) - 1.6 * x * x - 2.2 * y * y;
    return { p: add(base, n, lift), w: 'head', ext: [x, y, -(1 - r) * R * 0.8 + (s <= 0 ? 0.01 : 0), 6] };
  }, { wrap: true, flip: true });

  tailMesh(P, TAIL, STOPS, S.tail, (t) => lerp(0.026, 0.043, smooth(0.25, 0.6, t)) * lerp(1, 0.75, smooth(0.75, 1, t)), { part: 4, nv: 56, cap: 0.03 });

  P.both(() => {
    ear(P, {
      at: EAR_A, dir: [0.7, 0.72, -0.05], face: [0.3, 0.1, 1],
      pts: [[-0.1, -0.05], [-0.1, 0.06], [-0.06, 0.15], [-0.005, 0.215], [0.035, 0.22], [0.085, 0.15], [0.115, 0.05], [0.11, -0.05], [0, -0.08]],
      center: [0.005, 0.06], bowl: [[-0.068, -0.07], [-0.065, 0.04], [-0.03, 0.115], [0.012, 0.155], [0.052, 0.1], [0.075, 0.02], [0.07, -0.07]],
      depth: 0.03, thick: 0.03, rim: 0.015, w: 'earL', part: 3, soft: 0.03,
    });
    // cheek whiskers
    for (const [dy, d, L] of [[0.03, [1, 0.42, -0.2], 0.26], [-0.07, [1, 0.0, -0.22], 0.26]]) {
      const a = F.out(HC, [0.95, dy * 4 - 0.05, 0.6]);
      whisker(P, a, d, L, 0.0095, { w: 'whiskL', bow: [0, 0.012, 0.01], flat: 0.7, sink: 0.03 });
    }
    // brow whiskers
    const b = F.out(HC, [0.3, 0.5, 0.85]);
    whisker(P, b, [0.3, 1, 0.05], 0.28, 0.0095, { w: 'antL', bow: [0, 0, 0.03], flat: 0.7, sink: 0.02 });
    const H = handFrame();
    for (const k of [-1, 0, 1]) P.claw(H.at(k * 0.032, -0.005, 0.09 - Math.abs(k) * 0.008), add(H.F, H.X, k * 0.2), 0.065, 0.013, { w: 'clawL', hook: mul(H.U, -1), part: 5, nu: 6, nv: 5, curl: 0.25 });
  });
}

const wind = { hz: -0.05, hy: -0.03, twist: -0.5, lean: -0.1, hyaw: 0.4, sq: 0.06, fwR: -1, fwL: 0.3, angry: 1, mouth: 0.4, tCurl: -0.5, ear: -0.5 };
const swipe = { hz: 0.13, y: 0.04, hy: -0.01, twist: 0.6, lean: 0.22, hyaw: -0.5, hp: -0.25, sq: -0.06, fwR: 1, fwL: -0.7, angry: 1, mouth: 1, fzL: 0.08, tCurl: 0.6, ear: 0.3 };
const beckon = { lean: -0.1, hp: -0.1, hr: 0.2, upL: 1.6, fwL: 0.35, bend: 0.2, happy: 0, angry: 0.3, mouth: 0.8, wag: 1 };

const anim = {
  plan: 'biped', fall: 'none', stride: 0, lift: 0, cadence: 13, waddle: 0.08, energy: 1.2, headAmp: 0.85,
  battle: stance({ hy: -0.02, lean: 0.1, hp: -0.08, fw: 0.25, up: 0.5, fzL: 0.04, fzR: -0.04, angry: 0.45, tLift: 0.2, wag: 0.4 }),
  windup: stance({ hz: -0.06, hy: -0.04, lean: -0.12, hp: 0.1, sq: 0.08, fw: -1, tLift: 0.3, ear: -0.4 }),
  strike: stance({ hz: 0.1, hy: -0.02, lean: 0.3, hp: -0.2, sq: -0.06, fw: 1, ear: 0.3 }),
  ...bipedClips({
    ko: { down: 1, blink: 1, mouth: 0.2, flap: 1, jaw: 1, ear: -0.8, hp: -0.15 },
  }, {
    attack: [0.85, [[0, {}], [0.22, wind, 'out'], [0.36, swipe, 'snap'], [0.48, { ...mirror(wind), hz: 0.06 }], [0.6, mirror(swipe), 'snap'], [0.76, { ...mirror(swipe), mouth: 0.6 }], [1, {}]]],
    taunt: [1.3, [[0, {}], [0.2, beckon, 'back'], [0.35, { ...beckon, bend: 1.6 }], [0.5, beckon], [0.65, { ...beckon, bend: 1.6 }], [0.8, beckon], [1, {}]]],
  }),
  fidgets: [
    clip(2.4, [[0, {}], [0.2, { hyaw: 0.6, hr: 0.15, twist: 0.15 }], [0.45, { hyaw: 0.6, hr: 0.15, twist: 0.15 }], [0.65, { hyaw: -0.5, hr: -0.1, twist: -0.1 }], [0.85, { hyaw: -0.5, hr: -0.1 }], [1, {}]]),
    clip(2.0, [[0, {}], [0.3, { lean: -0.2, hp: -0.3, aux2: 1, sq: -0.06, blink: 1, mouth: 1, tLift: 0.5 }], [0.65, { lean: -0.22, hp: -0.3, aux2: 1, sq: -0.06, blink: 1, mouth: 0.8, tLift: 0.5 }], [1, {}]]),
    clip(1.8, [[0, {}], [0.2, { ...beckon, angry: 0, happy: 1, blush: 0.5 }], [0.35, { ...beckon, angry: 0, happy: 1, bend: 1.6 }], [0.5, { ...beckon, angry: 0, happy: 1 }], [0.65, { ...beckon, angry: 0, happy: 1, bend: 1.6 }], [0.8, { ...beckon, angry: 0, happy: 1 }], [1, {}]]),
  ],
};

const rig = biped({
  pole: [0.3, -0.2, -1], knee: [0.2, 0, 1], stride: 0.09, lift: 0.06, swing: 0.08, raise: 0.1,
  fall: { c: [0, 0.4, 0], tilt: -1.4, roll: 0.2 },
  arms: {
    rest: { p: [0.25, 0.31, 0.08] },
    low: { p: [0.17, 0.23, 0.04] },
    wide: { p: [0.34, 0.44, 0.08], pole: [0, -1, -0.5] },
    guard: { p: [0.08, 0.43, 0.22], pole: [1, -0.6, 0] },
    cheer: { p: [0.32, 0.62, 0.12], pole: [0.6, -1, -0.3] },
    cast: { p: [0.17, 0.4, 0.27], pole: [1, -0.6, 0] },
    strike: { p: [0.14, 0.42, 0.32], pole: [1, -0.3, 0], hand: [0.3, 0, 0] },
    wind: { p: [0.3, 0.58, -0.04], pole: [0.5, -1, -0.5] },
  },
  extra(ctx, st) {
    const { B } = ctx, tail = STOPS.slice(0, -1).map((_, i) => B['tail' + i]);
    return {
      arm(c, S) {
        const o = c.o, show = clamp(Math.max(o['fw' + S.s] * (1 - c.mv), o.angry * 0.8 * (c.clip ? 1 : 0.6)), 0, 1) * st.live;
        B['claw' + S.s].scale.setScalar(0.05 + show * 0.95);
      },
      post(c) {
        const { o, t } = c;
        ['L', 'R'].forEach((s, i) => {
          const sg = i ? -1 : 1, tw = Math.sin(t * 14) * 0.04 * pulse(t, 3, 0.5, 0.7);
          rot(B['whisk' + s], sg, 0, -o.angry * 0.1, o.mouth * 0.08 + st.lag * 2 + tw);
          rot(B['ant' + s], sg, -o.ear * 0.15 + st.lag * 3, 0, -o.ear * 0.1 + st.dn * -0.3);
        });
        tail.forEach((b, i) => {
          const k = i < 4 ? 1 : 0.3, w = Math.sin(st.wag - i * 0.8) * (0.08 + 0.12 * o.wag) * st.live;
          b.rotation.set((i < 3 ? o.tLift * 0.12 : 0) * st.live + st.lag * 1.5, (w * k + o.tCurl * 0.15 * k + (i === 0 ? -0.75 : i < 3 ? -0.12 : 0)) * st.live, 0);
        });
        if (st.dn > 0) layTail(c, tail[0], TAIL(0.6), [-0.9, 0.15, 0.4], st.dn);
      },
    };
  },
});

export default make({
  id: 'meowth', size: 1.05, height: 0.98, radius: 0.36, center: 0.5,
  res: 0.005, tris: 8500, floor: 0, skinSoft: 0.015, aoReach: 0.08, relax: 3,
  base: { c: 0xfbf0cc, c2: 0xeedcb0, lo: 0.1, hi: 0.8 },
  colors: {
    brown: { c: 0xc48a52, c2: 0xae7442, lo: 0, hi: 0.5 },
    ear: 0x4a3c3a,
    inner: { c: 0xc88c5c, c2: 0x9a6440 },
    gold: { c: 0xffd75a, c2: 0xe8a42a },
    whisker: 0xf0dcae,
  },
  shiny: {
    base: { c: 0xfbe6d6, c2: 0xf0ccb8 }, brown: { c: 0xe8707a, c2: 0xd05a68 }, ear: 0x5a3a44,
    inner: { c: 0xe88a90, c2: 0xc06070 }, whisker: 0xf4cfc0,
  },
  line: 0x3a2418, lineCol: [0x6a4a30, 0x7a3c44], ao: 0xd8b0a8, glow: 0xffd860,
  shade: { rim: 0.4, soft: 0.2, ramp: -0.08, shade: 0xfff4ec },
  glsl: bodyGLSL, build, parts, anim, rig,
});
