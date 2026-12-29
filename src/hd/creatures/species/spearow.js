import { bird, PART, ss, mix, sat, add, sub, mul, mad, mixv, norm, bez, bez3, spline, field, plume, lance, frame, planar, hanging, chainW, wingBones, buildWings, buildBeak, buildFeet, polyFn, eyeGLSL, gl3, tr, bump, env, flap, hover } from '../families/birds.js';

const { sin, cos, PI, abs, max, min, pow, sqrt } = Math;
const HEAD = [0, 0.69, 0.09];
const H = (x, y, z) => [HEAD[0] + x, HEAD[1] + y, HEAD[2] + z];
const BEAK = H(0, -0.04, 0.135);
const TAIL = [0, 0.36, -0.25];
const WING = {
  shoulder: [0.16, 0.5, 0.02], k: 1.0, span: 1.05, chord: 1.05, fk: 1.12, fw: 1.0,
  fold: { at: [0.1, 0.5], ang: 0.5, r: 0.24, dome: 0.04 },
  keel: { z: -0.12, y: 0.4, rz: 0.36, ry: 0.2, x: 0.18, slope: 0.35 },
  prim: { n: 5, w: 0.062, a0: 1.35, a1: 0.5, point: 1, tip: 0.5, flen: 1.15, lenAt: (k) => mix(0.34, 0.3, k) },
  sec: { n: 4, w: 0.07, point: 0.95, tip: 0.55, flen: 1.05 },
  cov: { n: 6, w: 0.062, point: 1, tip: 0.5, len: 1.1 },
  med: { n: 4, w: 0.065, point: 0.9 },
};

function skin(p) {
  const hn = p[1] - 0.6 + (p[2] - 0.07) * 0.25;
  const wh = ss(-0.07, 0.05, hn);
  const wc = ss(0.36, 0.52, p[1] + p[2] * 0.2) * (1 - wh);
  const wt = ss(-0.17, -0.3, p[2]) * 0.6 * (1 - wh);
  const chin = (1 - ss(0.02, 0.09, Math.hypot(p[0], p[1] - (BEAK[1] - 0.04), p[2] - (BEAK[2] + 0.01)))) * ss(0, -0.02, p[1] - BEAK[1]) * 0.6;
  const k = 1 - chin;
  return [['hips', max(0, 1 - wh - wc - wt) * k + 1e-4], ['chest', wc * k], ['head', wh * k], ['tail', wt * k], ['jaw', chin]];
}

const WHITE = [[0.068, -0.005, 1], [0.11, 0.025], [0.19, 0.07, 1], [0.198, 0.025], [0.178, -0.012], [0.12, -0.02]];

export default bird({
  id: 'spearow', size: 0.95, height: 0.95, radius: 0.4, center: 0.48, tris: 4200, mouthAt: add(BEAK, [0, -0.02, 0.13]), fluff: [0.5, 0.62],
  pal: { brown: 0x9a5f3c, brownD: 0x6c3c2a, brownL: 0xc08658, cream: 0xeedcb8, creamD: 0xc9a984, beak: 0xf0b8b4, beakD: 0xc98a90, foot: 0xdba59c, footD: 0xb07a7c, mask: 0x2e2024, red: 0xd85a58, redD: 0xa23a48, redL: 0xf2b4a8 },
  shinyPal: { brown: 0x9c8a3e, brownD: 0x6e6228, brownL: 0xc8b866, cream: 0xf2e8c0, creamD: 0xcfc08e, beak: 0xf0d0a0, beakD: 0xc8a070, foot: 0xdcc090, footD: 0xb09468, mask: 0x2c2a20, red: 0xc8b83a, redD: 0x8e8a2a, redL: 0xf0eaa0 },
  build(S) {
    S.bone('hips', 'root', [0, 0.4, -0.02]);
    S.ball([0, 0.4, -0.04], [0.215, 0.18, 0.25], { rot: [-0.3, 0, 0], group: 'torso' });
    S.ball([0, 0.35, 0.01], [0.205, 0.145, 0.2], { group: 'torso' });
    S.limb([0, 0.39, -0.12], [0, 0.365, -0.27], 0.13, 0.055, { k: 0.09, group: 'torso' });
    S.both(() => S.limb([0.1, 0.3, 0.0], [0.115, 0.215, 0.005], 0.08, 0.045, { k: 0.05 }));
    S.bone('chest', 'hips', [0, 0.47, 0.02]);
    S.ball([0, 0.45, 0.08], [0.195, 0.16, 0.17], { k: 0.09, group: 'torso' });
    S.limb([0, 0.5, 0.04], [0, 0.64, 0.08], 0.15, 0.12, { k: 0.08 });
    S.bone('head', 'chest', [0, 0.61, 0.07]);
    S.ball(HEAD, [0.165, 0.145, 0.16], { k: 0.07 });
    S.both(() => S.ball(H(0.05, -0.05, 0.03), [0.115, 0.1, 0.11], { k: 0.08 }));
    S.ball(H(0, -0.01, 0.065), [0.115, 0.08, 0.1], { k: 0.05 });
    S.bone('jaw', 'head', add(BEAK, [0, -0.006, 0]));
    S.bone('beak', 'head', add(BEAK, [0, 0, -0.01]));
    S.bone('crest0', 'head', H(0, 0.06, 0.02));
    S.bone('tail', 'hips', TAIL);
    for (let i = 0; i < 3; i++) S.bone('tf' + i, 'tail', TAIL);
    S.both(() => { S.bone('shankL', 'root', [0.115, 0.22, 0.005]); S.bone('footL', 'root', [0.125, 0.038, 0.02]); S.bone('toeL', 'footL', [0.125, 0.03, 0.05]); });
    wingBones(S, WING);
  },
  skin,
  plumage(G) {
    const B = (x, y, z) => add(BEAK, [x, y, z]);
    // stout hooked beak
    buildBeak(G, {
      up: [B(0, 0, -0.05), B(0, 0.022, 0.11), B(0, -0.05, 0.135)], lo: [B(0, -0.006, -0.05), B(0, -0.01, 0.07), B(0, -0.022, 0.112)], w: 0.08, ns: 14, nr: 18, gape: 0.62, gape1: 0.4,
      wU: (t) => 0.082 * pow(max(0, 1 - t), 0.5) * (1 + 0.2 * sin(t * PI)), hUf: (t) => 0.082 * pow(max(0, 1 - t), 0.42) * (1 + 0.15 * sin(t * PI)),
      wD: (t) => 0.072 * pow(max(0, 1 - t), 0.55) * (1 + 0.2 * sin(t * PI)), hDf: (t) => 0.055 * pow(max(0, 1 - t), 0.5), pinch: 0.15,
    });
    buildFeet(G, { k: 1.05, r: 0.03, tr: 0.026, toes: [[-0.5, 0.13], [0.05, 0.15], [0.6, 0.13]], back: 0.09, claw: 0.065, knob: 0.2 });

    // spiky crown
    const spike = (a, dir, L, W, up, o = {}) => {
      const d = norm(dir), r = H(...a), e = mad(r, d, L), bendv = o.bend || [0, 0.025, 0];
      const c1 = add(mad(r, d, L * 0.35), bendv), c2 = add(mad(r, d, L * 0.7), mul(bendv, 0.8));
      G.lock((t) => bez3(r, c1, c2, e, t), { w0: W, flat: o.flat ?? 0.55, root: 0.85, peak: 0.3, sharp: 1.0, up, ns: 8, nr: 10, ex: o.ex || 0, ao0: 0.9, mod: (v, t) => { v.w = chainW(['head', 'crest0'], t, 0.1, 0.8); } });
    };
    spike([0, 0.05, 0.1], [0, 0.75, -0.65], 0.25, 0.085, [0, 0.6, 1], { bend: [0, 0.03, 0.05] });
    spike([0, 0.07, 0.02], [0, 0.55, -0.85], 0.32, 0.095, [0, 0.8, 0.6]);
    spike([0, 0.04, -0.06], [0, 0.2, -1], 0.32, 0.1, [0, 1, 0.3], { ex: 0.3 });
    spike([0, -0.03, -0.09], [0, -0.15, -1], 0.27, 0.1, [0, 1, 0], { ex: 0.6 });
    G.both(() => {
      spike([0.045, 0.06, 0.07], [0.4, 0.7, -0.6], 0.23, 0.07, [0.4, 0.6, 0.8], { bend: [0, 0.03, 0.03], ex: 0.1 });
      spike([0.07, 0.05, -0.02], [0.5, 0.4, -0.8], 0.29, 0.08, [0.6, 0.8, 0.3], { ex: 0.25 });
      spike([0.09, 0.0, -0.06], [0.55, 0.05, -0.9], 0.28, 0.08, [0.8, 0.6, 0.1], { ex: 0.45 });
      spike([0.08, -0.06, -0.08], [0.45, -0.35, -0.85], 0.23, 0.08, [0.7, 0.6, -0.3], { ex: 0.7 });
      spike([0.11, -0.05, 0.02], [0.65, -0.3, -0.7], 0.16, 0.055, [1, 0.2, 0], { ex: 0.5 });
    });

    // shaggy mantle
    const N = 13;
    for (let i = 0; i < N; i++) {
      const az = (i / N) * 2 * PI - PI + PI / N * 0 + (G.rnd() - 0.5) * 0.12, front = cos(az);
      const y1 = 0.43 - 0.05 * max(front, 0) + (i % 2 ? 0.04 : -0.015) + (G.rnd() - 0.5) * 0.04;
      G.feather(hanging(G.f, { az, y0: 0.6, y1, z: 0.05, lift: 0.035 + (i % 2) * 0.012, sink: 0.02, hang: 0.85, tilt: 0.35, drift: (G.rnd() - 0.5) * 0.2 }),
        { part: PART.TUFT, ns: 7, nc: 4, thick: 0.014, ridge: 0.5, width: lance(0.068, 1, 0.3, 1), ao0: 1, mod: (v) => { v.w = skin(v.p); v.ao = v.face < 0 ? 0.6 : 0.95; } });
    }
    for (let i = 0; i < 10; i++) {
      const az = ((i + 0.5) / 10) * 2 * PI - PI, front = cos(az);
      G.feather(hanging(G.f, { az, y0: 0.64, y1: 0.51 + (i % 2) * 0.03 - 0.02 * max(front, 0) + (G.rnd() - 0.5) * 0.03, z: 0.06, lift: 0.04, sink: 0.02, hang: 0.9, tilt: 0.4 }),
        { part: PART.TUFT, ns: 6, nc: 4, thick: 0.014, ridge: 0.5, width: lance(0.07, 1, 0.3, 1), ex: 1, mod: (v) => { v.w = skin(v.p); v.ao = v.face < 0 ? 0.6 : 1; } });
    }
    // thigh ruffs
    G.both(() => {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * 2 * PI + 0.3, d = [sin(a), 0, cos(a)], side = [cos(a), 0, -sin(a)];
        G.feather((s, c) => ({ p: mad(mad([0.115, mix(0.26, 0.17 + (i % 2) * 0.015, s), 0.005], d, mix(0.05, 0.05, s) + 0.01 * sin(s * PI)), side, c), n: norm(add(d, [0, 0.3, 0])) }),
          { part: PART.CREST2, ns: 4, nc: 2, thick: 0.006, width: lance(0.03, 1, 0.3, 1), w: 'hips', ao0: 0.8 });
      }
    });
    // tail
    for (let i = 0; i < 3; i++) {
      const k = i - 1, dir = norm([k * 0.4, 0.12 - abs(k) * 0.12, -1]);
      const f = frame(add(TAIL, [k * 0.025, -abs(k) * 0.015, 0.03]), dir, [k * 0.7, 1, 0]);
      G.feather(planar(f, 0.36 - abs(k) * 0.06, -0.05, 0, 0.35), { part: PART.TAIL, ns: 8, nc: 4, thick: 0.012, ridge: 0.4, ao0: 0.6, aoEnd: 0.4, width: plume(0.07, 0.5, 0.55, 0.9), mod: (v, s) => { v.w = chainW(['tail', 'tf' + i], s, 0, 0.3); } });
    }
    const tg = G.S.group('torso');
    buildWings(G, { ...WING, torso: field(G.S, (p) => p.grp === tg) });
  },
  head: polyFn('sdWhite', WHITE, 3),
  parts: {
    BODY: `vec3 q = p - ${gl3(HEAD)}; vec3 m = vec3(abs(q.x), q.y, q.z);
  vec2 fc = vec2(atan(m.x, m.z + 1e-6)*.15 + .018, q.y);
  vec3 b = p - vec3(0., .42, .0); float baz = atan(b.x, b.z + 1e-6);
  float edge = .49 + .05*(1.-cos(baz))*.5 + .03*zig(baz*2.2);
  float cr = fill(p.y - edge);
  cr = max(cr, 0.);
  vec3 br = mix(cBrownD, cBrown, smoothstep(.4, .75, p.y));
  br = mix(br, cBrownL, smoothstep(.7,.85,p.y)*.3);
  vec3 cm = mix(cCreamD, cCream, smoothstep(.22, .45, p.y));
  cm = mix(cm, cCreamD*.8, smoothstep(edge-.12, edge, p.y)*.8);
  float back = smoothstep(1.9, 2.1, abs(baz) + (p.y-.4)*-3.);
  col = mix(br, cm, cr*(1.-back));
  if (q.y > -.1 && q.y < .15 && fc.x < .3) {
    ${eyeGLSL({ at: [0.132, 0.016], size: 0.035, pupil: [-0.02, 0.0], pr: [0.014, 0.027], lidDrop: 0.4, lidTilt: 0.35, line: 0.14, mark: 'cMask', shut: 1 })}
  }`,
    TUFT: `col = mix(cBrownD, cBrown, smoothstep(.0, .6, s)*.8 + ex*.2); col = mix(col, cBrownL, smoothstep(.5,1.,s)*.35*(.5+.5*seed)); col *= 1.-.12*smoothstep(.4,1.,abs(c)); if (face<0.) col = cBrownD*.8;`,
    CREST: `col = mix(cBrownD, cBrown, .55+.45*smoothstep(0., .4, s)); col = mix(col, cBrownL, smoothstep(.4, 1., s)*.45); col = mix(col, cBrownD, ex*.4); if (face < 0.) col = mix(col, cBrownD, .5);`,
    CREST2: `col = mix(cCreamD, cCream, .3); if (face<0.) col = cCreamD*.8;`,
    TAIL: `col = mix(cBrownD, cBrown, smoothstep(.1, .7, s)); col = mix(col, cBrownL, smoothstep(.7,1.,s)*.4 + (1.-smoothstep(0., .07, abs(c)))*.3); col *= 1.-.1*smoothstep(.6,1.,abs(c));`,
    FLIGHT: `col = mix(cRedD, cRed, smoothstep(.2, .6, s));
  float tipE = .66 + .07*zig(c*1.5+seed) + (ex>.9 ? .12 : 0.);
  col = mix(col, cRedL, fill((tipE - s)*.2));
  col *= 1.-.12*smoothstep(.6,1.,abs(c));
  if (face < 0.) { col = mix(col, cRedL, .25); gLift = .4; }`,
    COVERT: `col = mix(cRedD, cRed, (ex > .5 ? .85 : .55) + .4*smoothstep(.3, .8, s)); col *= 1. - .12*smoothstep(.6,1.,abs(c));
  float jag = .42 + .3*zig(c*.9+.5) - (1.-ex2)*.9;
  col = mix(col, cMask, fill((s - jag)*.15)*step(.5, ex));
  if (face < 0.) { col = mix(cRedD, cRed, .7); gLift = .4; }`,
    ARM: `col = mix(cRedD, cRed, .6); col = mix(col, cMask, fill((s - (.3 + .12*zig(c*2.5)))*.3)*step(0.,c+.3)); if (face < -.5) col = cRedD;`,
  },
  tune: { rate: 5.5, gaze: 1.0, snap: 30, gazeHold: 0.55, tilt: 1.1, fan: 0.4, jaw: 0.5, beak: 0.25, restJaw: 0.25, hopRate: 4.2, hop: 0.1, glow: [1, 0.6, 0.5],
    idles: ['peck', 'squawk', 'ruffle', 'stomp', 'squawk', 'hop'],
    idle: (P, S) => { P.jaw = 0.2 + 0.06 * sin(S.t * 3); P.anger = 0.5; P.pitch = 0.08; P.hpitch -= 0.06; } },
  pose(R, P) {
    const cr = Math.max(-1, Math.min(1.2, P.crest));
    R.B.crest0.rotation.set(cr * 0.1, P.crestY * 0.1, 0); R.B.crest0.scale.setScalar(1 + cr * 0.06);
    R.B.tail.rotation.z = -1.2 * P.down;
  },
  battle(Q, S) {
    // bristling, bouncing on its toes, with sudden squawking flutters
    const t = S.t, bob = abs(sin(t * 6)), slow = sin(t * 2.2);
    Object.assign(Q, { open: 0.7 + 0.05 * slow, lift: 0.5 + 0.12 * bob, sweep: -0.3, twist: -0.75, drag: -0.15 * cos(t * 12), y: -0.03 + 0.025 * bob, squash: 0.04 - 0.04 * bob,
      pitch: 0.25, roll: 0.06 * slow, anger: 1, tfan: 0.8, tpitch: 0.3 + 0.1 * bob, crest: 0.7, fluff: 0.8, jaw: 0.35 + 0.15 * bob, hz: 0.02 });
    Q.hpitch -= 0.22;
    const b = S.burst, up = ss(0, 0.2, b) * (1 - ss(1.0, 1.3, b));
    if (up > 0) {
      const l0 = Q.lift, f = flap(Q, S.flapPh * 1.3, 0.9, 0.35);
      Q.lift = mix(l0, Q.lift, up); Q.twist = mix(-0.75, Q.twist, up); Q.sweep = mix(-0.3, Q.sweep, up); Q.open = mix(Q.open, 1, up);
      Q.y += (0.18 - f * 0.015) * up; Q.air = ss(0, 0.3, up); Q.fy = 0.03; Q.fpitch = 0.55 * up; Q.curl = 0.55 * up; Q.pitch -= 0.2 * up;
      Q.jaw = max(Q.jaw, bump(0.2, 1.0, b) * (0.7 + 0.3 * sin(b * 40)));
    }
  },
  idles: {
    squawk: { dur: 1.3, fn(P, k, t) {
      const g = env(k, 0.15, 0.25), c = bump(0.15, 0.45, k) + bump(0.5, 0.85, k);
      P.pitch += 0.2 * g; P.hpitch -= 0.3 * g; P.hz += 0.04 * c; P.jaw = max(P.jaw, c * (0.8 + 0.2 * sin(t * 45)));
      P.open = max(P.open, 0.5 * g); P.lift = 0.6 + 0.15 * sin(t * 35); P.twist = -0.7; P.sweep = -0.3;
      P.crest += g; P.fluff += g; P.ruffle += 0.5 * c; P.anger = 1; P.tfan += g; P.tpitch += 0.3 * g; P.y += 0.02 * c;
    } },
    stomp: { dur: 1.2, fn(P, k) {
      const l = bump(0.1, 0.35, k) + bump(0.55, 0.8, k), r = bump(0.32, 0.57, k);
      P.fL = 0.45 * l; P.fR = 0.45 * r; P.roll += 0.1 * (r - l); P.x += 0.02 * (r - l); P.hpitch += 0.15 * (l + r); P.anger = 1; P.fluff += 0.6 * env(k); P.crest += 0.6 * env(k);
      P.squash += 0.05 * (bump(0.33, 0.45, k) + bump(0.55, 0.67, k) + bump(0.78, 0.9, k));
    } },
  },
  actions: {
    intro: { dur: 1.4, fn(P, k, t) {
      const hop = bump(0.08, 0.38, k), cry = env(ss(0.35, 0.9, k), 0.15, 0.3), crouch = bump(0, 0.14, k) + bump(0.36, 0.5, k);
      P.y = 0.22 * hop - 0.05 * crouch; P.squash = 0.12 * crouch - 0.06 * hop; P.air = ss(0, 0.3, hop); P.fpitch = 0.6 * hop; P.curl = 0.6 * hop;
      P.open = tr(k, [[0.05, 0], [0.2, 1], [0.8, 0.9], [1, P.open]]);
      flap(P, t * 7, hop > 0 ? 1 : 0.25, 0.3 + 0.4 * cry); if (cry > 0) { P.twist = mix(P.twist, -0.8, cry); P.sweep = mix(P.sweep, -0.3, cry); }
      P.pitch = 0.2 * crouch + 0.15 * cry; P.hpitch = -0.35 * cry; P.hz = 0.04 * cry; P.hyaw = 0.15 * sin(t * 30) * cry;
      P.jaw = cry * (0.85 + 0.15 * sin(t * 45)); P.crest = cry; P.anger = 1; P.fluff = cry; P.ruffle = 0.6 * cry; P.tfan = cry; P.tpitch = 0.4 * cry;
    } },
    attack: { dur: 0.8, skip: 0.22, fn(P, k, t, o) {
      // lunge in and jab three times
      const wind = tr(k, [[0, 0], [0.25, 1, 'o'], [0.38, 0]]), go = tr(k, [[0.25, 0], [0.38, 1, 'o'], [0.75, 1], [1, 0]]);
      const jab = bump(0.32, 0.46, k) + bump(0.46, 0.6, k) + bump(0.6, 0.76, k), side = sin(((k - 0.32) / 0.28) * 2 * PI) * go;
      P.open = tr(k, [[0, P.open], [0.15, 1], [0.8, 1], [1, P.open]]);
      flap(P, t * 9, 0.9, 0.35); P.sweep -= 0.4 * go;
      P.y = 0.08 * wind + 0.12 * go; P.z = (-0.1 * wind + 0.32 * go + 0.08 * jab) * (o.windup === false ? 0.6 : 1);
      P.air = tr(k, [[0, 0], [0.12, 1], [0.82, 1], [1, 0]]); P.fy = 0.05; P.fz = -0.08 * go; P.fpitch = 0.9; P.curl = 0.8;
      P.pitch = -0.3 * wind + 0.55 * go + 0.2 * jab; P.hpitch = -0.2 * wind - 0.4 * go + 0.15 * jab; P.hz = 0.07 * jab; P.hyaw = 0.25 * side; P.roll = 0.12 * side;
      P.jaw = 0.9 * (wind + go * (1 - jab)); P.anger = 1; P.crest = 0.6 * wind - 0.3 * go; P.tfan = 0.6; P.squash = -0.06 * jab;
    } },
    shoot: { dur: 1.0, skip: 0.26, fn(P, k, t) {
      // plant the feet, inhale, and shriek
      const inh = tr(k, [[0, 0], [0.28, 1, 'o'], [0.38, 0]]), out = tr(k, [[0.28, 0], [0.4, 1, 'o'], [0.78, 1], [1, 0]]), sh = sin(t * 60) * out;
      P.y = 0.03 * inh - 0.04 * out; P.z = -0.05 * inh + 0.08 * out; P.x = sh * 0.005; P.squash = -0.06 * inh + 0.05 * out;
      P.pitch = -0.3 * inh + 0.4 * out; P.hpitch = -0.3 * inh - 0.35 * out; P.hz = 0.06 * out; P.hyaw = sh * 0.06;
      P.open = max(P.open, 0.9 * max(inh, out)); P.lift = 0.8 * inh + 0.2 * out + sh * 0.1; P.sweep = -0.2 * inh - 0.6 * out; P.twist = -0.6; P.drag = 0.3 * out;
      P.jaw = 0.3 * inh + out * (0.95 + 0.1 * sh); P.anger = 1; P.fluff = inh + 0.6 * out; P.ruffle = out; P.crest = inh + out; P.tfan = 1; P.tpitch = 0.4 * out;
    } },
    taunt: { dur: 1.3, fn(P, k, t) {
      const g = env(k, 0.12, 0.2), hop = abs(sin(k * PI * 4)) * g, side = sin(k * PI * 4);
      P.y = 0.07 * hop; P.air = ss(0, 0.3, hop); P.fpitch = 0.4 * hop; P.roll = 0.15 * side * g; P.yaw = 0.25 * side * g;
      P.pitch = 0.25 * g; P.hpitch = -0.3 * g; P.hz = 0.04 * hop; P.hroll = -0.2 * side * g;
      P.open = max(P.open, 0.85 * g); flap(P, t * 8, 0.6, 0.6); P.twist = -0.7;
      P.jaw = g * (0.6 + 0.4 * sin(t * 40)); P.anger = 1; P.fluff = 1.3 * g; P.ruffle = 0.7 * g; P.crest = g; P.tfan = g; P.tpitch = 0.5 * g; P.tyaw = 0.4 * sin(t * 25) * g;
    } },
    happy: { dur: 1.4, fn(P, k, t) {
      const hop = abs(sin(k * PI * 4)) * env(k, 0.05, 0.1), side = sin(k * PI * 4);
      P.y = 0.14 * hop; P.squash = 0.08 * (1 - hop) * env(k) - 0.05 * hop; P.air = ss(0, 0.3, hop); P.fpitch = 0.5 * hop; P.curl = 0.5 * hop;
      P.roll = 0.15 * side; P.hroll = 0.3 * side; P.hpitch = -0.25; P.yaw = 0.3 * side;
      P.open = 0.85; flap(P, t * 8, 0.8, 0.5);
      P.happy = 1; P.anger = 0; P.jaw = 0.7 * hop + 0.3; P.crest = 0.8; P.tfan = 1; P.tpitch = 0.35; P.tyaw = 0.4 * sin(t * 25);
    } },
  },
});
