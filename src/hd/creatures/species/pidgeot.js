import { bird, PART, ss, mix, sat, add, mad, spline, plume, hanging, polyFn, eyeGLSL, gl3, wingBones } from '../families/birds.js';
import { cl, wings, feet, beak, ruff, tailFan, pathWeights, ribbon, counter, inverse, glide, hoverBattle, SOAR_IDLES, soarActions } from '../families/pidgeot.js';

const { sin, PI, max, pow } = Math;
const HEAD = [0, 0.8, 0.1];
const H = (x, y, z) => [HEAD[0] + x, HEAD[1] + y, HEAD[2] + z];
const BEAK = H(0, -0.025, 0.112);
const TAIL = [0, 0.34, -0.25];
const WING = {
  shoulder: [0.15, 0.6, 0.0], k: 1.08, span: 1.18, chord: 1.14, fk: 1.15, fw: 1.05,
  fold: { at: [0.08, 0.575], ang: 0.8, r: 0.24 },
  keel: { z: -0.13, y: 0.43, rz: 0.38, ry: 0.22, x: 0.16, slope: 0.6 },
  prim: { n: 6, w: 0.05, a0: 1.42, a1: 0.55, point: 0.7, tip: 0.62, flen: 1.12, lenAt: (k) => mix(0.36, 0.3, k) + 0.025 * sin(k * PI) },
  sec: { n: 5, w: 0.058, point: 0.55 },
  cov: { n: 7, point: 0.85, len: 1.05, flen: 0.95 },
  med: { n: 5 },
};

// Spine of the long crest, from the brow down the back.
const CREST = [[0, 0.015, 0.13], [0, 0.09, 0.135], [0, 0.15, 0.075], [0, 0.165, -0.04], [0, 0.14, -0.19], [0, 0.06, -0.32], [0, -0.07, -0.41], [0, -0.22, -0.48], [0, -0.33, -0.58], [0, -0.39, -0.7]];
const SPINE = spline(CREST.map((p) => H(...p)));
const JOINTS = [0.1, 0.25, 0.39, 0.53, 0.67, 0.81];
const CHAIN = ['head', ...JOINTS.map((_, i) => 'crest' + i)];

function skin(p) {
  const hn = p[1] - 0.735 + (p[2] - 0.08) * 0.3;
  const wh = ss(-0.11, 0.05, hn);
  const wc = ss(0.42, 0.6, p[1] + p[2] * 0.2) * (1 - wh);
  const wt = ss(-0.18, -0.3, p[2]) * 0.6 * (1 - wh) * (1 - sat(wc * 8)), c = wt > 0 ? 0 : wc;
  return [['hips', max(0, 1 - wh - c - wt) + 1e-4], ['chest', c], ['head', wh], ['tail', wt]];
}

// Face chart: x runs back from the beak around the head.
const MASK = [[0.04, -0.004, 1], [0.075, 0.036], [0.12, 0.062], [0.165, 0.07], [0.205, 0.058], [0.232, 0.02], [0.245, -0.04], [0.25, -0.13, 1], [0.222, -0.07], [0.198, -0.035], [0.165, -0.022], [0.11, -0.021], [0.07, -0.014]];
const WHITE = [[0.056, 0.0, 1], [0.09, 0.026], [0.148, 0.044, 1], [0.148, 0.01], [0.13, -0.012], [0.09, -0.011]];
const FACE = [[-0.1, -0.5, 1], [-0.1, 0.2, 1], [0.1, 0.2, 1], [0.1, 0.04, 1], [0.2, 0.04, 1], [0.225, 0.0, 1], [0.24, -0.1, 1], [0.225, -0.18], [0.21, -0.5, 1]];

let inv;

export default bird({
  id: 'pidgeot', size: 1.9, height: 1.0, radius: 0.42, center: 0.52, tris: 3800, mouthAt: add(BEAK, [0, -0.01, 0.11]), fluff: [0.62, 0.74],
  pal: { brown: 0xb0713c, brownD: 0x7f4a2a, brownL: 0xd39758, cream: 0xf8e9b8, creamD: 0xdcc092, beak: 0xeaa6b4, beakD: 0xc27a90, foot: 0xe8a2b0, footD: 0xbf7890, mask: 0x2a2030, red: 0xe8453f, redD: 0xb02a36, redL: 0xff8a5c, gold: 0xf8c848, goldD: 0xdc942c, goldL: 0xffe58a },
  shinyPal: { brown: 0xa8a040, brownD: 0x76722c, brownL: 0xccc462, cream: 0xf4f0c4, creamD: 0xd2cc98, beak: 0xe6cc78, beakD: 0xbca050, foot: 0xe2c878, footD: 0xb49c50, mask: 0x2c2a22, red: 0xee8418, redD: 0xb85a12, redL: 0xffb040, gold: 0xfceba0, goldD: 0xe0c070, goldL: 0xffffe8 },
  build(S) {
    S.bone('hips', 'root', [0, 0.42, -0.03]);
    S.ball([0, 0.45, -0.05], [0.195, 0.195, 0.27], { rot: [-0.65, 0, 0], group: 'torso' });
    S.ball([0, 0.375, -0.015], [0.17, 0.145, 0.18], { group: 'torso' });
    S.limb([0, 0.4, -0.12], [0, 0.345, -0.27], 0.135, 0.058, { k: 0.09, group: 'torso' });
    S.both(() => S.limb([0.09, 0.31, -0.005], [0.105, 0.2, 0.0], 0.09, 0.052, { k: 0.05 }));
    S.bone('chest', 'hips', [0, 0.52, 0.02]);
    S.ball([0, 0.545, 0.08], [0.2, 0.18, 0.175], { k: 0.09, group: 'torso' });
    S.limb([0, 0.6, 0.04], [0, 0.76, 0.085], 0.135, 0.092, { k: 0.08 });
    S.bone('head', 'chest', [0, 0.745, 0.085]);
    S.ball(HEAD, [0.132, 0.118, 0.135], { k: 0.07 });
    S.both(() => S.ball(H(0.04, -0.04, 0.028), [0.09, 0.078, 0.095], { k: 0.08 }));
    S.ball(H(0, 0, 0.058), [0.095, 0.066, 0.09], { k: 0.05 });
    S.bone('jaw', 'head', add(BEAK, [0, -0.004, 0]));
    S.bone('beak', 'head', add(BEAK, [0, 0, -0.01]));
    JOINTS.forEach((t, i) => S.bone(CHAIN[i + 1], CHAIN[i], SPINE(t)));
    S.bone('tail', 'hips', TAIL);
    for (let i = 0; i < 5; i++) S.bone('tf' + i, 'tail', TAIL);
    S.both(() => { S.bone('shankL', 'root', [0.105, 0.21, 0.0]); S.bone('footL', 'root', [0.11, 0.04, 0.015]); S.bone('toeL', 'footL', [0.11, 0.03, 0.05]); });
    wingBones(S, WING);
  },
  skin,
  plumage(G) {
    const B = (x, y, z) => add(BEAK, [x, y, z]);
    beak(G, { up: [B(0, 0, -0.045), B(0, 0.018, 0.095), B(0, -0.045, 0.122)], lo: [B(0, -0.004, -0.045), B(0, -0.004, 0.055), B(0, -0.017, 0.098)], w: 0.06, hU: 0.058, hL: 0.03, ph: 0.5 });
    feet(G, { k: 1.15, r: 0.033, tr: 0.03, toes: [[-0.36, 0.14], [0.44, 0.14]], back: 0.1, claw: 0.085, knob: 0.12 });

    // chest bib
    for (let i = 0; i < 9; i++) {
      const k = (i - 4) / 4, y1 = 0.39 + 0.07 * k * k + (i % 2 ? 0.022 : -0.006);
      G.feather(hanging(G.f, { az: k * 0.95, y0: 0.6, y1, lift: (0.024 + (i % 2) * 0.008) * (1 - 0.5 * k * k) }), { part: PART.TUFT, ns: 7, thick: 0.008, ridge: 0.45, width: plume(0.042, 1, 0.45, 0.8), mod: (v) => { v.w = skin(v.p); v.ao = v.face < 0 ? 0.6 : 1; } });
    }
    ruff(G, { at: [0.105, 0.26, 0.0], r: 0.055, len: 0.11, w: 0.031 });

    // crest: a gold plume down the middle, flanked by red ones
    const cw = pathWeights(CHAIN, JOINTS, 0.07), R = ribbon(SPINE);
    const shape = (W, tip = 0.6) => (t) => W * mix(0.22, 1, sin((sat(t / 0.2) * PI) / 2)) * pow(max(0, 1 - pow(sat((t - tip) / (1 - tip)), 1.7)), 0.8) + 0.0006;
    // x, n: offsets sideways and outward along the spine; the lock spans spine range [a, b]
    const lock = (a, b, x, n, W, o = {}) => {
      const path = (t) => { const F = R(mix(a, b, t)); return mad(add(F.p, [x(t), 0, 0]), F.N, n(t)); };
      G.lock(path, { ns: 26, nr: 10, width: shape(W), flat: 0.36, under: 0.8, up: [0, 0.4, 1], up1: [0, 0.9, -1], mod: (v, t) => { v.w = cw(mix(a, b, t)); }, ...o });
    };
    const grow = (t) => ss(0, 0.2, t);
    // main plume, painted gold down the middle and red along both edges
    lock(0, 1, () => 0, (t) => -0.012 * grow(t), 0.125, { part: PART.CREST2, nr: 16, ns: 30, flat: (t) => mix(0.55, 0.32, ss(0.2, 0.8, t)), under: 0.7, cup: 0.3 });
    // raised gold strand and trailing red strands
    lock(0.05, 0.74, () => 0, (t) => mix(0.0, 0.04, grow(t)) * mix(1, 0.6, ss(0.3, 1, t)) + 0.06 * t * t * t, 0.052, { ns: 20, nr: 8, width: shape(0.052, 0.5), flat: 0.4 });
    G.both(() => {
      lock(0.12, 0.93, (t) => mix(0.05, 0.09, grow(t)) + 0.08 * t * t, (t) => -0.06 - 0.03 * t, 0.048, { ex: 1, flat: 0.45, up: [1, 0.5, 0.6], up1: [0.9, 0.8, -0.9], ns: 22, nr: 8 });
      lock(0.14, 0.68, (t) => mix(0.06, 0.115, grow(t)) + 0.04 * t, (t) => -0.075 * mix(0.5, 1, grow(t)) - 0.03 * t, 0.042, { ex: 1, ex2: 1, up: [1, 0.4, 0.5], up1: [1, 0.6, -0.5], ns: 16, nr: 8 });
    });

    tailFan(G, { at: TAIL, n: 5, spread: 0.55, drop: -0.3, len: 0.5, w: 0.085, round: 0.04, bend: -0.04 });
    wings(G, WING);
  },
  head: polyFn('sdMask', MASK) + polyFn('sdFace', FACE, 3) + polyFn('sdWhite', WHITE, 3),
  parts: {
    BODY: `vec3 q = p - ${gl3(HEAD)}; vec3 m = vec3(abs(q.x), q.y, q.z);
  vec2 fc = vec2(atan(m.x, m.z + 1e-6)*.125 + .016, q.y);
  vec3 b = p - vec3(0., .47, -.02); float baz = atan(abs(b.x), b.z + 1e-6);
  float edge = mix(2.7, 1.15, smoothstep(.3, .64, p.y));
  float dBody = (edge - baz) * .2, dHead = q.y > -.4 ? -sdFace(fc) : 0.;
  float cr = fill(-mix(dBody, dHead, smoothstep(.6, .7, p.y)));
  vec3 br = mix(cBrownD, cBrown, smoothstep(.3, .72, p.y));
  br *= 1. - .07*scallop(vec2(p.x*16., (p.y - p.z*.8)*13.))*(1.-smoothstep(.62,.72,p.y));
  vec3 cm = mix(cCreamD, cCream, smoothstep(.22, .6, p.y));
  float bibY = .41 + .07*pow(min(baz/1.02,1.3),2.);
  cm = mix(cm, cCreamD*.85, smoothstep(bibY-.1, bibY+.01, p.y)*(1.-smoothstep(bibY+.03,bibY+.1,p.y))*(1.-smoothstep(1.,1.35,baz))*.85);
  col = mix(br, cm, cr);
  if (q.y > -.22 && fc.x < .32) {
    float mk = fill(sdMask(fc)); col = mix(col, cMask, mk); gDark = mk;
    ${eyeGLSL({ at: [0.1, 0.012], size: 0.027, pupil: [-0.006, 0.007], pr: [0.0095, 0.022], lidDrop: 0.6 })}
  }`,
    TUFT: `col = mix(mix(cCreamD, cCream, smoothstep(.22, .6, p.y)), cCreamD*.93, smoothstep(.5, 1., abs(c))*smoothstep(.4,.9,s)*.7); if (face<0.) col = cCreamD*.8;`,
    CREST: `vec3 a = ex > .5 ? cRed : cGold, d = ex > .5 ? cRedD : cGoldD, l = ex > .5 ? cRedL : cGoldL;
  col = mix(d, a, smoothstep(0., .2, s)); col = mix(col, l, smoothstep(.55, 1., s)*.5);
  col = mix(col, l, (1.-smoothstep(0.,.3,abs(c+.15)))*.35*step(0.,face)*smoothstep(.08,.3,s)); col = mix(col, d, ex2*.25 + smoothstep(.6,1.,abs(c))*.45);
  if (face < 0.) col = mix(col, d, .5);`,
    CREST2: `float ac = abs(c), split = mix(.55, .8, smoothstep(0., .25, s)) + .08*smoothstep(.7, 1., s);
  float r = max(fill((split - ac)*.1), 1.-smoothstep(-.35, -.25, face));
  vec3 g = mix(cGoldD, cGold, smoothstep(0., .18, s)); g = mix(g, cGoldL, smoothstep(.5, 1., s)*.5 + (1.-smoothstep(0., .16, abs(c+.12)))*.4*smoothstep(.08,.3,s));
  g = mix(g, cGoldD, smoothstep(split-.2, split, ac)*.6);
  vec3 rd = mix(cRedD, cRed, smoothstep(0., .18, s)); rd = mix(rd, cRedL, smoothstep(.55, 1., s)*.5 + (1.-smoothstep(0., .08, abs(ac-split-.12)))*.35);
  rd = mix(rd, cRedD, smoothstep(.85, 1., ac)*.5 + (1.-smoothstep(-.4, 0., face))*.5);
  col = mix(g, rd, r);`,
    TAIL: `col = mix(cRedD, cRed, smoothstep(.05, .5, s)); col = mix(col, cRedL, smoothstep(.65,1.,s)*.45);
  col = mix(col, cRedD, (1.-smoothstep(0., .08, abs(c)))*.5 + smoothstep(.7,1.,abs(c))*.35 + step(.55, ex)*.15);`,
    FLIGHT: `col = mix(cCreamD*.88, cCream, smoothstep(.5, .9, s));
  col = mix(col, cCreamD, (1.-smoothstep(0., .07, abs(c)))*.45*(1.-s*.5) + smoothstep(.65,1.,abs(c))*.35);
  col = mix(mix(cBrown, cBrownL, .15), col, smoothstep(.55, .6, s + .1*abs(c)));
  if (face < 0.) { col = mix(mix(cCreamD*.92, cCream*1.1, smoothstep(.3,.9,s)), cCreamD*.85, (1.-smoothstep(0., .08, abs(c)))*.6 + smoothstep(.55,1.,abs(c))*.7); gLift = .35; }`,
    COVERT: `col = mix(cBrownD, cBrown, (ex > .5 ? .85 : .4) + (ex > .5 ? .15 : .6)*smoothstep(.3, .8, s));
  if (ex > .5) col = mix(col, cBrownL, .1);
  col = mix(col, cBrownL, smoothstep(.55, 1., s)*.6*(.6+.4*seed)); col *= 1. - .16*smoothstep(.55,1.,abs(c));
  if (face < 0.) { col = mix(cCreamD, cCream*1.1, smoothstep(.2,.9,s)*.8); gLift = .35; }`,
    ARM: `col = mix(cBrown, cBrownL, .12*(1.-s)); col = mix(col, cCreamD, (1.-smoothstep(-.75, -.45, face))*.9);`,
  },
  tune: { rate: 2.8, gaze: 0.6, snap: 10, gazeHold: 1.6, tilt: 0.5, share: 0.4, fan: 0.5, jaw: 0.4, wingReach: 0.7, idles: ['scan', 'ruffle', 'stretch', 'scan', 'cry'], idle: (P) => { P.anger = 0.3; P.tfan = 0.2; } },
  pose(R, P, t) {
    const B = R.B, cr = cl(P.crest, -0.8, 1), stream = sat(P.air) * sat(P.pitch * 1.6 + 0.3);
    B.tail.rotation.z = -1.2 * P.down;
    B.tail.rotation.x = max(B.tail.rotation.x, mix(-0.12, -0.6, sat(P.air)));
    inv = inverse(B.head, inv);
    // The crest follows the head at the brow and settles back along the body toward its tip.
    const hold = [0, 0.3, 0.35, 0.25, 0, 0];
    for (let i = 0; i < JOINTS.length; i++) {
      const b = B[CHAIN[i + 1]], w = sin(t * (2.6 + 2 * stream) - i * 0.8) * (0.012 + 0.03 * P.air) * (i ? 1 : 0.3);
      counter(b, inv, hold[i], cr * (i ? 0.05 : 0.05) + stream * (i > 1 ? 0.07 : 0) + w - 0.05 * P.down, P.crestY * 0.06 + sin(t * 1.9 - i) * 0.015, 0);
      if (i === 1) b.scale.x = 1 + P.crestS * 0.12;
    }
  },
  battle(Q, S) { hoverBattle(Q, S, { h: 0.12 }); Q.twist -= 0.15; },
  move(Q, S) { glide(Q, S); },
  idles: SOAR_IDLES,
  actions: soarActions({ rate: 3.2, h: 0.12 }),
});
