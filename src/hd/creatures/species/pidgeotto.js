import { bird, PART, ss, mix, sat, add, sub, mul, mad, mixv, norm, bez, bez3, spline, ramp, field, plume, lance, frame, planar, hanging, chainW, wingBones, buildWings, buildBeak, buildFeet, polyFn, eyeGLSL, gl3, tr, bump, env, flap, hover } from '../families/birds.js';

const { sin, cos, PI, abs, max, min, pow, sqrt } = Math;
const HEAD = [0, 0.72, 0.11];
const H = (x, y, z) => [HEAD[0] + x, HEAD[1] + y, HEAD[2] + z];
const BEAK = H(0, -0.028, 0.13);
const TAIL = [0, 0.33, -0.26];
const WING = {
  shoulder: [0.16, 0.53, 0.02], k: 1.08, span: 1.3, chord: 1.12, fk: 1.1, fw: 1.05,
  fold: { at: [0.11, 0.54], ang: 0.68, r: 0.25 },
  keel: { z: -0.13, y: 0.39, rz: 0.38, ry: 0.22, x: 0.18, slope: 0.45 },
  prim: { n: 6, w: 0.05, a0: 1.4, a1: 0.55, point: 0.75, tip: 0.6, flen: 1.08, lenAt: (k) => mix(0.36, 0.3, k) + 0.02 * sin(k * PI) },
  sec: { n: 5, w: 0.058, point: 0.6 },
  cov: { n: 7, point: 0.9, len: 1.05, flen: 0.95 },
  med: { n: 5 },
};
const CREST = [H(0, 0.05, 0.13), H(0, 0.15, 0.1), H(0, 0.21, -0.04), H(0, 0.18, -0.22), H(0, 0.08, -0.37), H(0, -0.06, -0.46)];

function skin(p) {
  const hn = p[1] - 0.64 + (p[2] - 0.09) * 0.3;
  const wh = ss(-0.07, 0.05, hn);
  const wc = ss(0.37, 0.55, p[1] + p[2] * 0.2) * (1 - wh);
  const wt = ss(-0.18, -0.31, p[2]) * 0.6 * (1 - wh);
  const chin = (1 - ss(0.02, 0.08, Math.hypot(p[0], p[1] - (BEAK[1] - 0.035), p[2] - (BEAK[2] + 0.01)))) * ss(0, -0.02, p[1] - BEAK[1]) * 0.6;
  const k = 1 - chin;
  return [['hips', max(0, 1 - wh - wc - wt) * k + 1e-4], ['chest', wc * k], ['head', wh * k], ['tail', wt * k], ['jaw', chin]];
}

const MASK = [[0.045, -0.005, 1], [0.085, 0.04], [0.14, 0.064], [0.2, 0.062], [0.27, 0.04, 1], [0.245, 0.0], [0.25, -0.05, 1], [0.222, -0.04], [0.2, -0.115, 1], [0.198, -0.05], [0.17, -0.026], [0.12, -0.022], [0.08, -0.016]];
const WHITE = [[0.062, 0.0, 1], [0.1, 0.03], [0.165, 0.046, 1], [0.165, 0.01], [0.145, -0.014], [0.1, -0.012]];
const FACE = [[-0.1, -0.4, 1], [-0.1, 0.12, 1], [0.06, 0.12, 1], [0.1, 0.03, 1], [0.23, 0.03, 1], [0.225, -0.03, 1], [0.2, -0.11, 1], [0.16, -0.14], [0.14, -0.4, 1]];

export default bird({
  id: 'pidgeotto', size: 1.3, height: 1.0, radius: 0.42, center: 0.5, tris: 4600, mouthAt: add(BEAK, [0, -0.01, 0.12]), fluff: [0.55, 0.67],
  pal: { brown: 0xb0713c, brownD: 0x7f4a2a, brownL: 0xd39758, cream: 0xf8e9b8, creamD: 0xdcc092, beak: 0xeaa6b4, beakD: 0xc27a90, foot: 0xe8a2b0, footD: 0xbf7890, mask: 0x2a2030, red: 0xe2404a, redD: 0xa8243a, redL: 0xff7a62, gold: 0xf6c24a, goldD: 0xd08a2c },
  shinyPal: { brown: 0xb5a03c, brownD: 0x82722a, brownL: 0xdcc862, cream: 0xf9efc0, creamD: 0xe0cc90, beak: 0xeac66a, beakD: 0xc09a44, foot: 0xe8c46a, footD: 0xbc9844, mask: 0x2e2a22, red: 0xf08a2a, redD: 0xc0561c, redL: 0xffb850, gold: 0xf8e07a, goldD: 0xd4b048 },
  build(S) {
    S.bone('hips', 'root', [0, 0.39, -0.02]);
    S.ball([0, 0.4, -0.04], [0.225, 0.205, 0.26], { rot: [-0.4, 0, 0], group: 'torso' });
    S.ball([0, 0.335, 0.01], [0.21, 0.155, 0.21], { group: 'torso' });
    S.limb([0, 0.38, -0.12], [0, 0.335, -0.28], 0.145, 0.06, { k: 0.09, group: 'torso' });
    S.both(() => S.limb([0.1, 0.29, 0.0], [0.115, 0.19, 0.005], 0.095, 0.058, { k: 0.05 }));
    S.bone('chest', 'hips', [0, 0.47, 0.02]);
    S.ball([0, 0.47, 0.08], [0.21, 0.175, 0.18], { k: 0.09, group: 'torso' });
    S.limb([0, 0.53, 0.04], [0, 0.675, 0.095], 0.15, 0.105, { k: 0.08 });
    S.bone('head', 'chest', [0, 0.655, 0.09]);
    S.ball(HEAD, [0.155, 0.135, 0.15], { k: 0.07 });
    S.both(() => S.ball(H(0.048, -0.045, 0.03), [0.105, 0.088, 0.105], { k: 0.08 }));
    S.ball(H(0, 0, 0.062), [0.11, 0.075, 0.098], { k: 0.05 });
    S.bone('jaw', 'head', add(BEAK, [0, -0.004, 0]));
    S.bone('beak', 'head', add(BEAK, [0, 0, -0.01]));
    S.bone('crest0', 'head', CREST[1]); S.bone('crest1', 'crest0', CREST[2]); S.bone('crest2', 'crest1', CREST[3]); S.bone('crest3', 'crest2', CREST[4]);
    S.bone('tail', 'hips', TAIL);
    for (let i = 0; i < 5; i++) S.bone('tf' + i, 'tail', TAIL);
    S.both(() => { S.bone('shankL', 'root', [0.115, 0.2, 0.005]); S.bone('footL', 'root', [0.12, 0.042, 0.02]); S.bone('toeL', 'footL', [0.12, 0.03, 0.055]); });
    wingBones(S, WING);
  },
  skin,
  plumage(G) {
    const B = (x, y, z) => add(BEAK, [x, y, z]);
    buildBeak(G, { up: [B(0, 0, -0.05), B(0, 0.018, 0.1), B(0, -0.045, 0.13)], lo: [B(0, -0.004, -0.05), B(0, -0.004, 0.06), B(0, -0.018, 0.105)], w: 0.068, hU: 0.064, hL: 0.034, ph: 0.5 });
    buildFeet(G, { k: 1.2, r: 0.036, tr: 0.032, toes: [[-0.38, 0.15], [0.46, 0.15]], back: 0.1, claw: 0.085, knob: 0.12 });

    // chest bib
    for (let i = 0; i < 9; i++) {
      const k = (i - 4) / 4, y1 = 0.335 + 0.07 * k * k + (i % 2 ? 0.022 : -0.006);
      G.feather(hanging(G.f, { az: k * 0.95, y0: 0.53, y1, lift: (0.026 + (i % 2) * 0.008) * (1 - 0.5 * k * k) }), { part: PART.TUFT, ns: 8, thick: 0.009, ridge: 0.45, width: plume(0.045, 1, 0.45, 0.8), mod: (v) => { v.w = skin(v.p); v.ao = v.face < 0 ? 0.6 : 1; } });
    }
    // thigh ruffs
    G.both(() => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 2 * PI + 0.3, d = [sin(a), 0, cos(a)], side = [cos(a), 0, -sin(a)];
        G.feather((s, c) => ({ p: mad(mad([0.115, mix(0.25, 0.135 + (i % 2) * 0.018, s), 0.005], d, mix(0.06, 0.058, s) + 0.014 * sin(s * PI)), side, c), n: norm(add(d, [0, 0.3, 0])) }),
          { part: PART.TUFT, ns: 5, nc: 2, thick: 0.007, width: lance(0.034, 1, 0.3, 0.8), w: 'hips', ao0: 0.85, ex: 1 });
      }
    });

    // crest: long swept plumes that drape behind the head
    const cw = (v, t) => { v.w = chainW(['head', 'crest0', 'crest1', 'crest2', 'crest3'], t, 0.05, 0.85); };
    const plumeW = (W) => (t) => W * mix(0.4, 1, sin((sat(t / 0.28) * PI) / 2)) * pow(max(0, 1 - pow(sat((t - 0.45) / 0.55), 1.7)), 0.85) + 0.0006;
    const lockC = (pts, W, o = {}) => G.lock(spline(pts.map((p) => H(...p))), { ns: 18, nr: 10, width: plumeW(W), flat: 0.4, up: [0, 0.6, 1], up1: [0, 1, -0.4], mod: cw, ...o });
    lockC([[0, 0.02, 0.15], [0, 0.15, 0.16], [0, 0.235, 0.02], [0, 0.24, -0.17], [0, 0.19, -0.35], [0, 0.1, -0.5]], 0.09);
    lockC([[0, 0.05, 0.13], [0, 0.14, 0.08], [0, 0.18, -0.08], [0, 0.14, -0.26], [0, 0.04, -0.4], [0, -0.08, -0.47]], 0.095, { ex: 0.5 });
    lockC([[0, 0.06, 0.08], [0, 0.12, -0.02], [0, 0.11, -0.16], [0, 0.03, -0.28], [0, -0.09, -0.35]], 0.09, { ex: 0.9, ns: 12, mod: (v, t) => cw(v, 0.1 + t * 0.75) });
    G.both(() => {
      lockC([[0.01, 0.035, 0.145], [0.05, 0.14, 0.13], [0.08, 0.2, -0.01], [0.1, 0.19, -0.2], [0.12, 0.12, -0.36], [0.135, 0.03, -0.47]], 0.068, { up: [0.5, 0.6, 1], up1: [0.7, 1, -0.3], ex: 0.25 });
      lockC([[0.02, 0.04, 0.135], [0.08, 0.115, 0.1], [0.115, 0.145, -0.04], [0.135, 0.11, -0.21], [0.15, 0.03, -0.34], [0.16, -0.05, -0.4]], 0.06, { up: [0.7, 0.6, 1], up1: [1, 0.8, -0.2], ex: 0.6, ns: 14, mod: (v, t) => cw(v, t * 0.9) });
      lockC([[0.03, 0.045, 0.125], [0.1, 0.095, 0.08], [0.14, 0.1, -0.05], [0.155, 0.06, -0.18], [0.165, -0.01, -0.27]], 0.048, { up: [0.8, 0.6, 1], up1: [1, 0.5, 0], ex: 1, ns: 12, mod: (v, t) => cw(v, t * 0.7) });
    });
    // forelock
    G.lock((t) => bez3(H(0, 0.02, 0.12), H(0, 0.1, 0.2), H(0, 0.17, 0.2), H(0, 0.235, 0.13), t), { w0: 0.04, flat: 0.6, up: [0, 0.3, 1], ns: 8, nr: 8, peak: 0.35, mod: (v, t) => { v.w = chainW(['head', 'crest0'], t * 0.6); } });

    // tail: five long notched feathers
    for (let i = 0; i < 5; i++) {
      const k = (i - 2) / 2, dir = norm([k * 0.5, -0.12 - abs(k) * 0.08, -1]);
      const f = frame(add(TAIL, [k * 0.03, -abs(k) * 0.014, 0.03]), dir, [k * 0.6, 1, 0]);
      const L = 0.5 - abs(k) * 0.07, pl = planar(f, L, -0.06, 0, 0.3), wid = (s) => mix(0.035, 0.085, ss(0, 0.75, s));
      G.feather((s, c) => { const n = sat((s - 0.75) / 0.25); return pl(s - n * 0.1 * (1 - min(1, abs(c) / wid(s))), c); },
        { part: PART.TAIL, ns: 10, nc: 4, thick: 0.009, ridge: 0.3, ao0: 0.6, aoEnd: 0.4, ex: i % 2, map: (u) => u, width: wid, mod: (v, s) => { v.w = chainW(['tail', 'tf' + i], s, 0, 0.3); } });
    }
    const tg = G.S.group('torso');
    buildWings(G, { ...WING, torso: field(G.S, (p) => p.grp === tg) });
  },
  head: polyFn('sdMask', MASK) + polyFn('sdFace', FACE, 3) + polyFn('sdWhite', WHITE, 3),
  parts: {
    BODY: `vec3 q = p - ${gl3(HEAD)}; vec3 m = vec3(abs(q.x), q.y, q.z);
  vec2 fc = vec2(atan(m.x, m.z + 1e-6)*.14 + .018, q.y);
  vec3 b = p - vec3(0., .43, -.01); float baz = atan(abs(b.x), b.z + 1e-6);
  float edge = mix(2.7, 1.05, smoothstep(.27, .57, p.y));
  float dBody = (edge - baz) * .2, dHead = q.y > -.3 ? -sdFace(fc) : 0.;
  float cr = fill(-mix(dBody, dHead, smoothstep(.53, .61, p.y)));
  vec3 br = mix(cBrownD, cBrown, smoothstep(.27, .67, p.y));
  br *= 1. - .07*scallop(vec2(p.x*16., (p.y - p.z*.8)*13.))*(1.-smoothstep(.55,.65,p.y));
  vec3 cm = mix(cCreamD, cCream, smoothstep(.2, .55, p.y));
  float bibY = .355 + .07*pow(min(baz/1.02,1.3),2.);
  cm = mix(cm, cCreamD*.85, smoothstep(bibY-.1, bibY+.01, p.y)*(1.-smoothstep(bibY+.03,bibY+.1,p.y))*(1.-smoothstep(1.,1.35,baz))*.85);
  col = mix(br, cm, cr);
  if (q.y > -.2 && fc.x < .34) {
    float mk = fill(sdMask(fc)); col = mix(col, cMask, mk); gDark = mk;
    ${eyeGLSL({ at: [0.112, 0.012], size: 0.03, pupil: [-0.006, 0.008], pr: [0.0105, 0.024], lidDrop: 0.6 })}
  }`,
    TUFT: `col = mix(mix(cCreamD, cCream, smoothstep(.2, .55, p.y)), cCreamD*.93, smoothstep(.5, 1., abs(c))*smoothstep(.4,.9,s)*.7); if (face<0.) col = cCreamD*.8;`,
    CREST: `col = mix(cRedD, cRed, smoothstep(0., .3, s)); col = mix(col, cRedL, smoothstep(.5, 1., s)*.6);
  col = mix(col, cRedL, (1.-smoothstep(0.,.35,abs(c+.25)))*.35*step(0.,face)); col = mix(col, cRedD, ex*.35 + smoothstep(.7,1.,abs(c))*.3);
  if (face < 0.) col = mix(col, cRedD, .5);`,
    TAIL: `vec3 a = ex > .5 ? cGold : cRed, d = ex > .5 ? cGoldD : cRedD;
  col = mix(d, a, smoothstep(.05, .5, s)); col = mix(col, a*1.12, smoothstep(.7,1.,s)*.5);
  col = mix(col, d, (1.-smoothstep(0., .08, abs(c)))*.5 + smoothstep(.7,1.,abs(c))*.3);`,
    FLIGHT: `col = mix(cCreamD*.88, cCream, smoothstep(.35, .85, s));
  col = mix(col, cCreamD, (1.-smoothstep(0., .07, abs(c)))*.45*(1.-s*.5) + smoothstep(.65,1.,abs(c))*.35);
  col = mix(mix(cBrown, cBrownL, .15), col, smoothstep(.42, .47, s + .1*abs(c)));
  if (face < 0.) { col = mix(mix(cCreamD*.92, cCream*1.1, smoothstep(.3,.9,s)), cCreamD*.85, (1.-smoothstep(0., .08, abs(c)))*.6 + smoothstep(.55,1.,abs(c))*.7); gLift = .35; }`,
    COVERT: `col = mix(cBrownD, cBrown, (ex > .5 ? .85 : .4) + (ex > .5 ? .15 : .6)*smoothstep(.3, .8, s));
  if (ex > .5) col = mix(col, cBrownL, .1);
  col = mix(col, cBrownL, smoothstep(.55, 1., s)*.6*(.6+.4*seed)); col *= 1. - .16*smoothstep(.55,1.,abs(c));
  if (face < 0.) { col = mix(cCreamD, cCream*1.1, smoothstep(.2,.9,s)*.8); gLift = .35; }`,
    ARM: `col = mix(cBrown, cBrownL, .12*(1.-s)); col = mix(col, cCreamD, (1.-smoothstep(-.75, -.45, face))*.9);`,
  },
  tune: { rate: 3.4, gaze: 0.8, snap: 14, gazeHold: 1.4, tilt: 0.6, fan: 0.5, jaw: 0.4, idles: ['scan', 'ruffle', 'preen', 'stretch', 'scan', 'cry'], idle: (P) => { P.anger = 0.25; P.tfan = 0.15; } },
  pose(R, P, t) {
    const B = R.B, cr = Math.max(-0.8, Math.min(1, P.crest));
    B.tail.rotation.z = -1.2 * P.down;
    for (let i = 0; i < 4; i++) {
      const b = B['crest' + i], w = sin(t * 3 - i * 0.9) * (0.02 + 0.05 * P.air);
      b.rotation.set(cr * (i ? 0.06 : 0.08) + w, P.crestY * 0.12 + sin(t * 2.1 - i) * 0.02, 0);
      b.scale.x = 1 + P.crestS * 0.04;
    }
  },
  // In battle Pidgeotto takes to the air, talons forward.
  battle(Q, S) {
    const t = S.t, f = soar(Q, S.flapPh * 0.8, 0.2 + 0.03 * sin(t * 1.3), 0.75);
    Q.roll = 0.05 * sin(t * 1.1); Q.x = 0.03 * sin(t * 1.1);
    Q.anger = 0.8; Q.crest = 0.4 + f * 0.15; Q.fluff = 0.3; Q.squash = 0;
    Q.fkick = 0.03 * sin(t * 2.5);
    const b = S.burst; Q.jaw = 0.9 * bump(0.3, 1.1, b) * (0.8 + 0.2 * sin(b * 30)); Q.y += 0.08 * bump(0, 1.6, b); Q.fL = Q.fR = 0.5 * bump(0.2, 1.2, b);
  },
  move(Q, S) {
    const f = flap(Q, S.flapPh, 1, 0.25);
    Object.assign(Q, { open: 1, y: 0.22 - f * 0.025, air: 1, fy: 0.06, fz: -0.1, fpitch: 1.0, curl: 0.8, pitch: 0.55, hpitch: -0.45, squash: 0, tfan: 0.7, tpitch: -0.1, crest: -0.2, roll: 0.06 * sin(S.t * 1.5), x: 0 });
    Q.sweep -= 0.15;
  },
  idles: {
    scan: { dur: 2.6, fn(P, k) {
      const g = env(k, 0.15, 0.2);
      P.hyaw = tr(k, [[0, 0], [0.15, 0.9], [0.4, 0.9], [0.55, -0.9], [0.8, -0.9], [1, 0]]); P.cyaw = P.hyaw * 0.3;
      P.hpitch -= 0.15 * g; P.pitch -= 0.08 * g; P.y += 0.015 * g; P.anger = 0.6 * g; P.crest += 0.4 * g; P.fluff += 0.4 * g;
    } },
    cry: { dur: 1.6, fn(P, k, t) {
      const g = env(k, 0.2, 0.3), c = bump(0.25, 0.8, k);
      P.pitch -= 0.15 * g; P.hpitch -= 0.4 * g; P.jaw = c * (0.8 + 0.2 * sin(t * 35)); P.open = max(P.open, 0.6 * g); P.lift = 0.6; P.twist = 0.6; P.sweep = -0.1;
      P.crest += g; P.tfan += g; P.tpitch += 0.3 * g;
    } },
  },
  actions: {
    intro: { dur: 1.5, fn(P, k, t) {
      // drop in from above, flare the wings and screech
      const fall = tr(k, [[0, 1], [0.3, 0, 'o']]), cry = env(ss(0.25, 0.85, k), 0.2, 0.3);
      soar(P, t * 4, 0.2 + 0.5 * fall, 1);
      P.z = -0.3 * fall; P.pitch += 0.4 * fall - 0.15 * cry; P.hpitch = -0.35 * cry;
      P.jaw = cry * (0.85 + 0.15 * sin(t * 40)); P.crest = cry; P.crestS = cry; P.anger = 0.8; P.fluff = 0.6 * cry;
      P.fL = P.fR = 0.6 * cry; P.lift += 0.3 * cry;
    } },
    attack: { dur: 0.85, skip: 0.22, fn(P, k, t, o) {
      // rear up, then rake with both talons
      const rise = tr(k, [[0, 0], [0.32, 1, 'o'], [0.5, 0, 'i']]), hit = tr(k, [[0.3, 0], [0.48, 1, 'o'], [0.62, 1], [0.95, 0]]);
      const rake = tr(k, [[0.3, 0], [0.45, 1, 'o'], [0.62, 0.3], [0.9, 0]]);
      soar(P, t * 5, 0.2, 1 - hit * 0.7);
      P.y = 0.2 + 0.2 * rise + 0.02 * hit; P.z = (-0.12 * rise + 0.4 * hit) * (o.windup === false ? 0.5 : 1);
      P.pitch = -0.1 - 0.25 * rise - 0.45 * rake + 0.5 * bump(0.5, 0.8, k); P.hpitch = 0.25 * rake - 0.1 * rise;
      P.fL = P.fR = 1.3 * rake; P.fz = 0.08 * rake; P.curl = -0.3 * rake + 0.8 * bump(0.5, 0.8, k); P.fx = 0.03 * rake;
      P.lift += 0.5 * rise - 0.3 * hit; P.sweep += 0.5 * hit;
      P.jaw = bump(0.25, 0.65, k); P.anger = 1; P.crest = 0.6 * rise - 0.4 * hit; P.tfan = 1;
      P.squash = -0.06 * bump(0.35, 0.55, k);
    } },
    shoot: { dur: 1.0, skip: 0.26, fn(P, k) {
      const beat = tr(k, [[0.05, 0], [0.28, -1], [0.4, 1, 'o'], [0.52, -0.8], [0.64, 1, 'o'], [0.9, 0]]);
      const vel = tr(k, [[0.05, 0], [0.2, -0.6], [0.28, 0], [0.33, 1], [0.42, 0], [0.47, -0.6], [0.52, 0], [0.57, 1], [0.66, 0]]);
      soar(P, 0, 0.24, 0);
      P.lift = 0.4 - beat * 0.45; P.sweep = 0.05 + beat * 0.75; P.twist = 0.9 + beat * 0.3; P.drag = vel * 0.6;
      P.y += 0.04 * beat; P.z = 0.06 * beat; P.pitch = -0.15 + 0.3 * beat; P.hpitch = -0.15 * beat; P.jaw = 0.8 * ss(0, 0.6, beat); P.anger = 1;
      P.tfan = 1; P.tpitch = -0.1 * beat; P.crest = 0.5 - 0.5 * beat; P.fluff = 0.4;
    } },
    charge: { dur: 1.2, fn(P, k, t) {
      const g = tr(k, [[0, 0], [0.7, 1], [0.8, 1], [1, 0]]), burst = bump(0.72, 1, k), sh = sin(t * 70) * g;
      soar(P, t * 3, 0.2, 0.4);
      P.y = 0.2 - 0.08 * g + 0.1 * burst; P.x = sh * 0.006; P.squash = 0.08 * g - 0.06 * burst;
      P.pitch = 0.25 * g - 0.4 * burst; P.hpitch = 0.1 * g - 0.4 * burst;
      P.open = 1 - 0.35 * g + 0.35 * burst; P.lift = 0.2 + sh * 0.08 + burst * 0.8; P.sweep = 0.3 * g - 0.5 * burst; P.twist = 0.6;
      P.fluff = 1.2 * g; P.ruffle = g; P.crest = g + burst; P.crestS = g; P.tfan = g; P.tpitch = 0.3 * g;
      P.anger = 1; P.blink = 0.35 * g * (1 - burst); P.jaw = burst; P.glow = 0.12 * g * (0.7 + 0.3 * sin(t * 25)) + 0.2 * burst;
    } },
    happy: { dur: 1.5, fn(P, k, t) {
      // climb and wheel from side to side
      const g = env(k, 0.2, 0.25);
      soar(P, t * 4.5, 0.3 * g + 0.05, 1);
      P.air = ss(0, 0.15, k) * (1 - ss(0.85, 1, k)); P.open = ss(0, 0.15, k);
      P.yaw = 0.6 * sin(k * 2 * PI) * g; P.roll = -0.25 * cos(k * 2 * PI) * g; P.x = 0.12 * sin(k * 2 * PI) * g; P.hroll = 0.25 * sin(k * 4 * PI);
      P.hpitch = -0.25; P.happy = 1; P.anger = 0; P.jaw = 0.7 * bump(0.1, 0.5, k) + 0.6 * bump(0.7, 0.95, k); P.crest = 0.8; P.crestS = 0.8; P.tfan = 1;
    } },
    guard: { dur: 1.0, fn(P, k, t) {
      const g = tr(k, [[0, 0], [0.15, 1, 'o'], [1, 1]]);
      soar(P, t * 3, 0.16, 0.2);
      P.z = -0.05 * g; P.squash = 0.06 * g; P.pitch = 0.15 * g; P.hpitch = 0.2 * g; P.hyaw = 0; P.hy = -0.02 * g; P.hz = -0.02;
      P.open = 1 - 0.4 * g; P.lift = 0.3; P.sweep = 0.95 * g; P.twist = -1.0 * g; P.drag = 0;
      P.anger = 1; P.blink = 0.3; P.fluff = 0.8; P.crest = -0.4; P.tfan = 0.3; P.x = sin(t * 50) * 0.003 * bump(0.1, 0.4, k);
    } },
    taunt: { dur: 1.3, fn(P, k, t) {
      const g = env(k, 0.15, 0.2), bob = bump(0.2, 0.45, k) + bump(0.5, 0.75, k);
      soar(P, t * 3.5, 0.22 + 0.06 * g, 0.6);
      P.lift = 0.7 - 0.4 * bob + 0.05 * sin(t * 30); P.sweep = -0.2 + 0.4 * bob; P.twist = 0.9; P.drag = 0.2 * bob;
      P.pitch = -0.25 * g + 0.35 * bob; P.hpitch = -0.2 * g + 0.1 * bob; P.hz = 0.04 * bob;
      P.fL = 0.9 * bump(0.2, 0.45, k); P.fR = 0.9 * bump(0.5, 0.75, k);
      P.jaw = bob; P.anger = 1; P.fluff = 1.2 * g; P.crest = g; P.crestS = g; P.tfan = g; P.tyaw = 0.3 * sin(t * 18) * g;
    } },
  },
});

// Upright hover with the pale underside of the wings toward the foe.
function soar(P, ph, h, amp) {
  const f = flap(P, ph, amp, 0.3);
  P.open = 1; P.twist = 1.0 - cos(ph * 2 * PI) * 0.2 * amp; P.sweep = -0.05 + cos(ph * 2 * PI) * 0.15 * amp;
  P.y = h - f * 0.025 * amp; P.air = 1; P.fy = 0.05; P.fz = 0.06; P.fpitch = 0.2; P.curl = 0.5; P.fx = 0.02;
  P.pitch = -0.12; P.hpitch += 0.1; P.tfan = 0.9; P.tpitch = -0.35;
  return f;
}
