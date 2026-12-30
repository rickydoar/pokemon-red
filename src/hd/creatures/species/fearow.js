import { bird, PART, ss, mix, sat, add, mad, norm, spline, lance, hanging, chainW, wingBones, polyFn, eyeGLSL, gl3, tr, bump, env, flap } from '../families/birds.js';
import { cl, wings, feet, longBeak, ruff, tailFan, spike, spineWeights, spreadNeck, soar, glide, hoverBattle, SOAR_IDLES, soarActions } from '../families/pidgeot.js';

const { sin, cos, PI, abs, max, pow, exp } = Math;
const HEAD = [0, 0.84, 0.24];
const H = (x, y, z) => [HEAD[0] + x, HEAD[1] + y, HEAD[2] + z];
const BEAK = H(0, -0.01, 0.08);
const TAIL = [0, 0.36, -0.36];
const NECK = [[0, 0.5, 0.0], [0, 0.61, 0.07], [0, 0.73, 0.08], H(0, -0.012, -0.06)];
const NECKB = ['neck0', 'neck1', 'neck2'];
const WING = {
  shoulder: [0.15, 0.52, -0.06], k: 1.05, span: 1.2, chord: 1.22, fk: 1.12, fw: 1.05,
  fold: { at: [0.02, 0.52], ang: 0.5, r: 0.24, dome: 0.035 },
  keel: { z: -0.22, y: 0.41, rz: 0.38, ry: 0.21, x: 0.17, slope: 0.35 },
  prim: { n: 6, w: 0.046, a0: 1.45, a1: 0.5, point: 0.75, tip: 0.6, flen: 1.08, lenAt: (k) => mix(0.35, 0.31, k) + 0.04 * sin(k * PI) },
  sec: { n: 5, w: 0.058, point: 0.8, tip: 0.6 },
  cov: { n: 7, point: 1, tip: 0.5, len: 1.08 },
  med: { n: 5, point: 0.9 },
};

const neckW = spineWeights([[0, 0.4, -0.08], ...NECK, H(0, 0, 0.1)], ['chest', ...NECKB, 'head'], 0.035);
function skin(p) {
  const up = neckW(p), s = neckW.along(p);
  const wn = ss(neckW.acc[1] - 0.05, neckW.acc[1] + 0.02, s);
  const wc = ss(0.4, 0.54, p[1] + (p[2] + 0.1) * 0.3);
  const wt = ss(-0.28, -0.4, p[2]) * 0.6 * (1 - sat(wc * 8)), c = wt > 0 ? 0 : wc;
  const out = new Map([['hips', max(0, 1 - c - wt) * (1 - wn) + 1e-4], ['chest', c * (1 - wn)], ['tail', wt * (1 - wn)]]);
  for (const [b, w] of up) out.set(b, (out.get(b) || 0) + w * wn);
  return [...out];
}

const WHITE = [[0.044, -0.004, 1], [0.074, 0.018], [0.134, 0.05, 1], [0.139, 0.018], [0.124, -0.01], [0.082, -0.016]];
const gauss = (t, c, w) => exp(-(((t - c) / w) ** 2));

const acts = soarActions({ rate: 3.4, h: 0.12 });

export default bird({
  id: 'fearow', size: 1.7, height: 1.08, radius: 0.45, center: 0.52, tris: 4000, mouthAt: add(BEAK, [0, -0.03, 0.2]), fluff: [0.5, 0.6],
  pal: { brown: 0xa8683c, brownD: 0x74432c, brownL: 0xcc9058, cream: 0xf0e2c0, creamD: 0xcbb08c, beak: 0xf0b8b4, beakD: 0xc98a90, foot: 0xdba59c, footD: 0xb07a7c, mask: 0x2e2024, red: 0xe0483e, redD: 0xa82c34, redL: 0xff7a5c },
  shinyPal: { brown: 0x8f9a40, brownD: 0x606c2c, brownL: 0xb8c060, cream: 0xf2eec8, creamD: 0xcac694, beak: 0xf0cc70, beakD: 0xc89c48, foot: 0xe4c070, footD: 0xb49448, mask: 0x262a20, red: 0xf08a24, redD: 0xc05a18, redL: 0xffc060 },
  build(S) {
    S.bone('hips', 'root', [0, 0.4, -0.12]);
    S.ball([0, 0.41, -0.14], [0.185, 0.17, 0.25], { rot: [-0.4, 0, 0], group: 'torso' });
    S.ball([0, 0.36, -0.1], [0.165, 0.13, 0.18], { group: 'torso' });
    S.limb([0, 0.4, -0.22], [0, 0.365, -0.38], 0.125, 0.055, { k: 0.09, group: 'torso' });
    S.both(() => S.limb([0.095, 0.31, -0.1], [0.11, 0.215, -0.095], 0.08, 0.045, { k: 0.05 }));
    S.bone('chest', 'hips', [0, 0.47, -0.07]);
    S.ball([0, 0.46, -0.03], [0.17, 0.15, 0.155], { k: 0.09, group: 'torso' });
    NECKB.forEach((n, i) => S.bone(n, i ? NECKB[i - 1] : 'chest', NECK[i]));
    S.limb([0, 0.47, -0.02], NECK[1], 0.095, 0.042, { k: 0.06 });
    S.limb(NECK[1], NECK[2], 0.042, 0.035, { k: 0.03 });
    S.limb(NECK[2], NECK[3], 0.035, 0.033, { k: 0.03 });
    S.limb(NECK[3], H(0, -0.005, -0.02), 0.033, 0.042, { k: 0.03 });
    S.ball(add(NECK[2], [0, 0.004, -0.008]), 0.04, { k: 0.03 });
    S.bone('head', 'neck2', NECK[3]);
    S.ball(HEAD, [0.095, 0.088, 0.118], { k: 0.05 });
    S.both(() => S.ball(H(0.028, -0.035, 0.0), [0.066, 0.058, 0.08], { k: 0.06 }));
    S.ball(H(0, -0.005, 0.055), [0.064, 0.05, 0.07], { k: 0.04 });
    S.bone('jaw', 'head', add(BEAK, [0, -0.006, 0]));
    S.bone('beak', 'head', add(BEAK, [0, 0, -0.01]));
    S.bone('crest0', 'head', H(0, 0.05, 0.0));
    S.bone('tail', 'hips', TAIL);
    for (let i = 0; i < 4; i++) S.bone('tf' + i, 'tail', TAIL);
    S.both(() => { S.bone('shankL', 'root', [0.11, 0.22, -0.095]); S.bone('footL', 'root', [0.12, 0.036, -0.08]); S.bone('toeL', 'footL', [0.12, 0.028, -0.05]); });
    wingBones(S, WING);
  },
  skin,
  plumage(G) {
    const B = (y, z) => add(BEAK, [0, y, z]);
    // long spear of a beak with a kink midway and a hooked tip
    longBeak(G, {
      up: spline([B(0, -0.04), B(0.002, 0.08), B(0, 0.17), B(-0.014, 0.25), B(-0.02, 0.33), B(-0.055, 0.375)]),
      lo: spline([B(-0.006, -0.04), B(-0.008, 0.06), B(-0.01, 0.15), B(-0.02, 0.23)]),
      wU: (t) => 0.042 * pow(max(0, 1 - t), 0.55) * (1 + 0.45 * (1 - ss(0, 0.3, t))) + 0.004 * (1 - t),
      hU: (t) => 0.042 * pow(max(0, 1 - t), 0.55) * (1 + 0.4 * (1 - ss(0, 0.3, t))) + 0.008 * gauss(t, 0.52, 0.1) + 0.004 * (1 - t),
      wD: (t) => 0.037 * pow(max(0, 1 - t), 0.6) * (1 + 0.4 * (1 - ss(0, 0.45, t))),
      hD: (t) => 0.025 * pow(max(0, 1 - t), 0.55) * (1 + 0.5 * (1 - ss(0, 0.45, t))),
      gape: [0.28, 0.11, 0.42, 0.17], ns: 24, nr: 12,
    });
    feet(G, { k: 1.0, r: 0.026, tr: 0.024, toes: [[-0.5, 0.12], [0.05, 0.14], [0.6, 0.12]], back: 0.085, claw: 0.065, knob: 0.2 });

    // red spiky crown
    const cw = (v, t) => { v.w = chainW(['head', 'crest0'], t, 0.1, 0.7); };
    const sp = (a, dir, L, W, o = {}) => spike(G, H(...a), dir, L, W, { mod: cw, up: [1, 0.2, 0.3], flat: 0.4, bend: [0, 0.01, 0.03], ...o });
    G.lock(spline([H(0, 0.04, 0.1), H(0, 0.085, 0.05), H(0, 0.095, -0.02), H(0, 0.06, -0.09), H(0, 0.02, -0.13)]), { w0: 0.045, flat: 0.8, under: 1, root: 0.4, peak: 0.4, ns: 10, nr: 8, w: 'head', ex: 0.6, ao0: 1 });
    sp([0, 0.045, 0.075], [0, 1, 0.25], 0.15, 0.036, { bend: [0, 0, 0.015] });
    sp([0, 0.055, 0.035], [0, 1, -0.15], 0.21, 0.042, { ex: 0.2 });
    sp([0, 0.055, -0.01], [0, 0.95, -0.5], 0.23, 0.045);
    sp([0, 0.04, -0.05], [0, 0.7, -0.85], 0.2, 0.043, { ex: 0.3 });
    sp([0, 0.015, -0.08], [0, 0.3, -1], 0.15, 0.038, { ex: 0.5 });
    G.both(() => {
      sp([0.018, 0.055, 0.05], [0.3, 1, 0.0], 0.14, 0.034, { ex: 0.4, up: [0.5, 0.2, 1] });
      sp([0.022, 0.055, 0.005], [0.35, 0.95, -0.35], 0.17, 0.036, { ex: 0.3, up: [0.5, 0.2, 1] });
      sp([0.022, 0.04, -0.04], [0.35, 0.7, -0.75], 0.15, 0.034, { ex: 0.6, up: [0.5, 0.4, 1] });
    });

    // pale ruff fanning up from the base of the neck
    for (let row = 0; row < 2; row++) {
      const n = row ? 6 : 9;
      for (let i = 0; i < n; i++) {
        const k = (i / (n - 1)) * 2 - 1, a = k * (row ? 1.1 : 1.6), out = [sin(a), 0, -cos(a)];
        const root = mad([0, 0.59 - row * 0.01, 0.02 - row * 0.02], out, 0.035 + row * 0.03);
        const d = norm([out[0] * 0.9, 1.1 - 0.3 * abs(k) - row * 0.25, out[2] * 0.6 - 0.4]);
        spike(G, root, d, (0.22 - 0.05 * abs(k) - row * 0.04) * (i % 2 ? 0.82 : 1), 0.045, { part: PART.CREST2, up: [out[0], 0.4, out[2] - 0.3], w: 'chest', ex: row ? 0.8 : (i % 2) * 0.4, ns: 5, nr: 6, bend: [0, 0.03, 0.01] });
      }
    }

    // shaggy plumage
    const shag = (n, y0, y1, o = {}) => {
      for (let i = 0; i < n; i++) {
        const az = mix(-(o.arc ?? PI), o.arc ?? PI, (i + (o.shift || 0)) / (o.arc ? n - 1 : n)) + (G.rnd() - 0.5) * 0.12;
        const end = y1 + (i % 2 ? 0.035 : -0.012) + (G.rnd() - 0.5) * 0.03;
        G.feather(hanging(G.f, { az, y0, y1: end, z: o.z ?? -0.08, lift: (o.lift ?? 0.035) + (i % 2) * 0.01, sink: 0.02, hang: 0.85, tilt: 0.35, drift: (G.rnd() - 0.5) * 0.2 }),
          { part: PART.TUFT, ns: 6, nc: 2, thick: 0.013, ridge: 0.5, width: lance(o.w ?? 0.065, 1, 0.3, 1), ex: o.ex || 0, mod: (v) => { v.w = skin(v.p); v.ao = v.face < 0 ? 0.6 : 0.95; } });
      }
    };
    shag(12, 0.56, 0.42, { z: -0.04, ex: 1, shift: 0.5 });
    shag(7, 0.47, 0.3, { arc: 1.2, z: -0.1, w: 0.07 });
    // ragged fringe under the belly
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 2 * PI + 0.2, d = [sin(a), 0, cos(a)], root = [d[0] * 0.1, 0.31, -0.11 + d[2] * 0.12];
      spike(G, root, [d[0] * 0.5, -1, d[2] * 0.5 - 0.4], i % 2 ? 0.09 : 0.115, 0.045, { part: PART.TUFT, up: d, w: 'hips', ns: 4, nr: 6, flat: 0.35, ex2: 1 });
    }
    ruff(G, { at: [0.11, 0.27, -0.095], r: 0.05, len: 0.1, n: 7, w: 0.03, ex: 0 });

    tailFan(G, { at: TAIL, n: 4, spread: 0.5, drop: -0.05, len: 0.42, w: 0.075, notch: 0.1, roll: 0.6 });
    wings(G, WING);
  },
  head: polyFn('sdWhite', WHITE, 3),
  parts: {
    BODY: `vec3 q = p - ${gl3(HEAD)}; vec3 m = vec3(abs(q.x), q.y, q.z);
  vec2 fc = vec2(atan(m.x, m.z + 1e-6)*.1 + .008, q.y);
  vec3 br = mix(cBrownD, cBrown, smoothstep(.25, .6, p.y));
  br = mix(br, cBrownL, smoothstep(.6,.9,p.y)*.25);
  br *= 1. - .08*scallop(vec2(p.x*16., (p.y - p.z*.8)*13.))*(1.-smoothstep(.55,.62,p.y));
  col = br;
  if (length(q) < .2) {
    float crown = fill(.058 - q.y + abs(q.x)*.7 - max(0., -q.z - .04)*.8);
    col = mix(col, cRedD, crown);
    if (fc.x < .22) {
      ${eyeGLSL({ at: [0.091, 0.01], size: 0.026, pupil: [-0.014, 0.0], pr: [0.0095, 0.019], lidDrop: 0.4, lidTilt: 0.35, line: 0.15, mark: 'cMask', shut: 1 })}
    }
  }`,
    TUFT: `col = mix(cBrownD, cBrown, .5+.4*smoothstep(.0, .6, s) + ex*.1); col = mix(col, cBrownL, smoothstep(.5,1.,s)*.35*(.5+.5*seed)); col *= 1.-.12*smoothstep(.4,1.,abs(c)); if (ex2 > .5) col = mix(cBrownD, cBrown, .35*s); else if (face<0.) col = cBrownD*.8;`,
    CREST: `col = mix(cRedD, cRed, .3+.7*smoothstep(0., .4, s)); col = mix(col, cRedL, smoothstep(.5, 1., s)*.5); col = mix(col, cRedD, ex*.4);`,
    CREST2: `col = mix(cCreamD, cCream, smoothstep(.1, .7, s)); col = mix(col, cCreamD, ex*.3);`,
    TAIL: `col = mix(cBrownD, cBrown, smoothstep(.1, .7, s)); col = mix(col, cBrownL, smoothstep(.7,1.,s)*.4 + (1.-smoothstep(0., .07, abs(c)))*.3); col *= 1.-.1*smoothstep(.6,1.,abs(c));`,
    FLIGHT: `col = mix(cBrownD, cBrown, smoothstep(.2, .6, s)); col = mix(col, cBrownL, .3*smoothstep(.4,.7,s));
  float tipE = .7 + .06*zig(c*1.5+seed) + (ex>.9 ? .1 : 0.);
  col = mix(col, mix(cCreamD, cCream, smoothstep(tipE, tipE+.15, s)), fill((tipE - s)*.2));
  col *= 1.-.12*smoothstep(.6,1.,abs(c));
  if (face < 0.) { col = mix(col, cBrownL, .2); gLift = .4; }`,
    COVERT: `col = mix(cBrownD, cBrown, (ex > .5 ? .85 : .5) + .4*smoothstep(.3, .8, s)); col = mix(col, cBrownL, smoothstep(.6, 1., s)*.45*(.6+.4*seed)); col *= 1. - .14*smoothstep(.6,1.,abs(c));
  if (face < 0.) { col = mix(cBrown, cBrownL, .3); gLift = .4; }`,
    ARM: `col = mix(cBrown, cBrownL, .1*(1.-s)); if (face < -.5) { col = mix(cBrown, cBrownL, .2); gLift = .3; }`,
  },
  tune: { rate: 3.0, gaze: 0.8, snap: 16, gazeHold: 1.0, tilt: 0.8, share: 0.2, fan: 0.45, jaw: 0.5, beak: 0.12, restJaw: 0.3, wingReach: 0.7, glow: [1, 0.7, 0.5],
    idles: ['scan', 'squawk', 'ruffle', 'jab', 'stretch'],
    idle: (P, S) => { P.jaw = 0.3 + 0.06 * sin(S.t * 3); P.anger = 0.5; P.aux = 0.12 * sin(S.t * 1.6); } },
  pose(R, P, t) {
    const B = R.B, cr = cl(P.crest, -1, 1.2);
    spreadNeck(B, NECKB, P, 0.6);
    // aux > 0 thrusts the neck forward, aux < 0 coils it back
    const a = cl(P.aux, -1, 1.2), sway = 0.03 * sin(t * 1.7);
    const n0 = 0.45 * a + sway, n1 = 0.25 * a, n2 = -0.25 * a - sway;
    B.neck0.rotation.x += n0; B.neck1.rotation.x += n1; B.neck2.rotation.x += n2; B.head.rotation.x -= (n0 + n1 + n2) * 0.85;
    B.neck1.rotation.z += 0.03 * sin(t * 1.3);
    B.crest0.rotation.set(cr * 0.12, P.crestY * 0.1, 0); B.crest0.scale.setScalar(1 + cr * 0.1);
    B.tail.rotation.z = -1.2 * P.down;
  },
  battle(Q, S) { hoverBattle(Q, S, { h: 0.12, jaw: 0.35, pitch: 0.25 }); Q.lift += 0.15; Q.hpitch -= 0.2; Q.aux = 0.3 + 0.15 * sin(S.t * 2.2); },
  move(Q, S) { glide(Q, S, { pitch: 0.35, hpitch: -0.3 }); Q.aux = 1; },
  idles: {
    scan: SOAR_IDLES.scan,
    squawk: { dur: 1.4, fn(P, k, t) {
      const g = env(k, 0.15, 0.25), c = bump(0.15, 0.45, k) + bump(0.5, 0.85, k);
      P.pitch += 0.12 * g; P.hpitch -= 0.3 * g; P.aux += 0.5 * c; P.jaw = max(P.jaw, c * (0.8 + 0.2 * sin(t * 45)));
      P.open = max(P.open, 0.5 * g); P.lift = 0.6 + 0.12 * sin(t * 30); P.twist = -0.7; P.sweep = -0.3;
      P.crest += g; P.fluff += g; P.ruffle += 0.5 * c; P.anger = 1; P.tfan += g; P.tpitch += 0.3 * g;
    } },
    jab: { dur: 1.5, fn(P, k) {
      const down = env(k, 0.2, 0.25), j = bump(0.25, 0.42, k) + bump(0.5, 0.67, k);
      P.pitch += 0.25 * down; P.aux += 0.5 * down + 0.5 * j; P.hpitch += 0.5 * down + 0.15 * j; P.y -= 0.02 * down; P.tpitch -= 0.2 * down; P.jaw += 0.3 * j;
    } },
  },
  actions: {
    ...acts,
    attack: { dur: 0.85, skip: 0.22, fn(P, k, t, o) {
      // coil the neck, then drive the beak home in a drilling lunge
      const wind = tr(k, [[0, 0], [0.28, 1, 'o'], [0.4, 0]]), go = tr(k, [[0.28, 0], [0.42, 1, 'o'], [0.7, 1], [1, 0]]);
      const jab = bump(0.38, 0.52, k) + bump(0.54, 0.7, k), drill = sin(k * 40) * go;
      soar(P, t * 5, 0.14, 1 - go * 0.8);
      P.y = 0.14 + 0.06 * wind + 0.04 * go; P.z = (-0.1 * wind + 0.3 * go + 0.06 * jab) * (o.windup === false ? 0.6 : 1);
      P.sweep -= 0.5 * go; P.twist = mix(P.twist, 0.2, go); P.lift = mix(P.lift, 0.3, go);
      P.fy = 0.05; P.fz = -0.08 * go; P.fpitch = 0.9; P.curl = 0.8;
      P.pitch = -0.25 * wind + 0.35 * go; P.hpitch = -0.1 * wind - 0.3 * go; P.aux = -1 * wind + 1.1 * go; P.hz = 0.04 * jab;
      P.hroll = 0.5 * drill; P.roll = 0.15 * drill;
      P.jaw = 0.9 * wind + 0.1; P.anger = 1; P.crest = 0.6 * wind - 0.4 * go; P.tfan = 0.6; P.squash = -0.05 * jab;
    } },
    shoot: { dur: 1.0, skip: 0.26, fn(P, k, t) {
      // draw back and shriek, beating the wings
      const inh = tr(k, [[0, 0], [0.28, 1, 'o'], [0.38, 0]]), out = tr(k, [[0.28, 0], [0.4, 1, 'o'], [0.78, 1], [1, 0]]), sh = sin(t * 60) * out;
      soar(P, t * 4, 0.14, 0.5);
      flap(P, t * 4.5, 0.7, 0.4); P.twist = 0.8; P.sweep = -0.2 * inh + 0.3 * out;
      P.y += 0.04 * inh; P.z = -0.05 * inh + 0.06 * out; P.x = sh * 0.004;
      P.pitch = -0.25 * inh + 0.25 * out; P.hpitch = -0.3 * inh - 0.25 * out; P.aux = -1 * inh + 1 * out; P.hyaw = sh * 0.05;
      P.jaw = 0.3 + out * (0.8 + 0.1 * sh); P.anger = 1; P.fluff = inh + 0.6 * out; P.ruffle = out; P.crest = inh + out; P.tfan = 1;
    } },
  },
});
