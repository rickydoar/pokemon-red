// Weedle: a beaded caterpillar with a pink button nose and a venomous horn.
import { creature } from '../kit/index.js';
import { add, sub, mix, norm, controls, Spring, state, turn, place, ground, stinger, f, v3, clamp } from '../families/weedle.js';

const Z0 = 0.12, HEAD = [0, 0.625, 0.3 + Z0], HR = 0.205;
// Body beads from neck to tail: [y, z, r]
const SEG = [
  [0.435, 0.195, 0.128], [0.3, 0.13, 0.132], [0.195, 0.015, 0.134], [0.158, -0.145, 0.132],
  [0.155, -0.305, 0.128], [0.17, -0.465, 0.121], [0.225, -0.61, 0.11],
].map(([y, z, r]) => ({ c: [0, y, z + Z0], r }));
const C = (i) => (i < 0 ? HEAD : SEG[i].c);
// direction along the body toward the head
const AX = SEG.map((s, i) => norm(sub(C(i - 1), i < SEG.length - 1 ? C(i + 1) : add(s.c, sub(s.c, C(i - 1))))));
const HORN_A = add(HEAD, [0, 0.14, 0.035]), HORN_B = add(HEAD, [0, 0.385, 0.12]);
const TAIL_D = norm([0, 0.6, -1]), TAIL_A = add(C(6), TAIL_D, 0.07), TAIL_B = add(C(6), TAIL_D, 0.24);
const NOSE = add(HEAD, [0, -0.03, 0.182]);

const K = controls(['rear', 'curl', 'sway', 'arch', 'kick', 'sniff', 'squirm', 'reach', 'nod']);
const cl = K.clip;

// ---------- clips ----------
const wind = { z: -0.1, rear: 0.55, curl: 0.5, arch: 0.5, hp: 0.25, sq: 0.08, angry: 1, kick: 0.5 };
const stab = { z: 0.16, y: 0.05, rear: -0.12, reach: 1, hp: 0.6, curl: -0.2, sq: -0.06, angry: 1, kick: 1, mouth: 0.8 };
const coil = { z: -0.06, rear: 0.6, curl: 0.6, arch: 0.6, hp: -0.3, sq: 0.08, sniff: 1, angry: 0.8, glow: 0.5 };
const spit = { z: 0.08, rear: -0.2, reach: 0.6, hp: 0.4, sniff: -0.5, angry: 1, glow: 0.7, shake: 0.5, kick: 0.6, mouth: 1 };
const ouch = { z: -0.12, rear: 0.6, hp: -0.35, hr: 0.25, sway: 0.3, sq: 0.12, hurt: 1, kick: 1, squirm: 1, mouth: 0.8 };
const tuck = { rear: -0.15, arch: 0.8, curl: 0.8, hp: 0.45, sq: 0.08 };
const ko = { down: 1, blink: 1, rear: -0.85, hp: -0.1, curl: 0.35, kick: 0.3 };
const joy = { mouth: 0.8, happy: 1, blush: 1, kick: 1, squirm: 1 };

const clips = {
  intro: cl(1.3, [[0, { ...tuck, sq: 0.18, blink: 1 }], [0.15, { ...tuck, angry: 0.5 }], [0.32, { y: 0.16, sq: -0.12, rear: 0.4, hp: -0.3, kick: 1, wide: 0.6, mouth: 0.7 }, 'out'], [0.45, { ...tuck, sq: 0.14, angry: 0.6 }, 'in'],
    [0.6, { rear: 0.5, hp: -0.25, sniff: 1, angry: 0.8, kick: 1, squirm: 1, mouth: 0.9, shake: 0.4, glow: 0.4 }, 'back'], [0.82, { rear: 0.45, hp: -0.2, angry: 0.8, kick: 1, squirm: 1, mouth: 0.9 }], [1, {}]]),
  attack: cl(0.75, [[0, {}], [0.3, wind, 'out'], [0.46, stab, 'snap'], [0.66, { ...stab, z: 0.12, y: 0 }], [1, {}]]),
  shoot: cl(1.0, [[0, {}], [0.28, coil, 'out'], [0.4, spit, 'snap'], [0.78, { ...spit, z: 0.05, shake: 0.3 }], [1, {}]]),
  charge: cl(1.1, [[0, {}], [0.25, { ...tuck, angry: 1, glow: 0.4, shake: 0.4 }, 'out'], [0.85, { ...tuck, curl: 0.9, angry: 1, glow: 1, shake: 1, squirm: 0.6 }], [1, { ...wind, glow: 0.6 }]]),
  hit: cl(0.6, [[0, { ...ouch, sq: 0.16 }], [0.2, ouch, 'out'], [0.55, { z: -0.03, rear: -0.15, hp: 0.15, angry: 0.6, blink: 0.4 }], [1, {}]], { scaled: true }),
  faint: cl(1.1, [[0, ouch], [0.25, { ...ouch, hurt: 0.6, blink: 0.5, sway: -0.4 }, 'out'], [0.45, { down: 0.25, blink: 0.8, rear: 0.2, sway: 0.4, hr: -0.3 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.04, sq: 0.08 }, 'out'], [1, ko]], { hold: true }),
  guard: cl(0.9, [[0, {}], [0.2, { ...tuck, rear: 0.1, curl: 1.5, hp: 0.5, angry: 0.8, blink: 0.3, glow: 0.4 }, 'back'], [0.75, { ...tuck, rear: 0.1, curl: 1.5, hp: 0.5, angry: 0.8, blink: 0.3 }], [1, {}]]),
  happy: cl(1.4, [[0, {}], [0.12, { ...joy, sq: 0.14, arch: 0.6 }, 'out'], [0.3, { ...joy, y: 0.2, sq: -0.1, rear: 0.2, hp: -0.15, hr: 0.25, sway: 0.4 }, 'out'], [0.46, { ...joy, sq: 0.14, arch: 0.6 }, 'in'],
    [0.64, { ...joy, y: 0.2, sq: -0.1, rear: 0.2, hp: -0.15, hr: -0.25, sway: -0.4 }, 'out'], [0.8, { ...joy, sq: 0.12 }, 'in'], [1, {}]]),
  taunt: cl(1.2, [[0, {}], [0.2, { rear: 0.4, hp: -0.25, hr: 0.3, sway: 0.5, sniff: 1, angry: 0.4, squirm: 1, kick: 0.6, mouth: 0.6 }, 'back'], [0.4, { rear: 0.35, hp: -0.2, hr: -0.3, sway: -0.5, sniff: 1, angry: 0.4, squirm: 1, kick: 0.6, mouth: 0.6 }],
    [0.6, { rear: 0.4, hp: -0.25, hr: 0.3, sway: 0.5, sniff: 1, angry: 0.4, squirm: 1, kick: 0.6, mouth: 0.6 }], [0.8, { rear: 0.2, angry: 0.4 }], [1, {}]]),
};
const fast = {
  attack: cl(0.55, [[0, wind], [0.3, stab, 'snap'], [0.58, { ...stab, z: 0.12, y: 0 }], [1, {}]]),
  shoot: cl(0.8, [[0, coil], [0.15, spit, 'snap'], [0.7, { ...spit, z: 0.05, shake: 0.3 }], [1, {}]]),
};
const fidgets = [
  // sniff the air, then look around
  cl(2.6, [[0, {}], [0.2, { rear: 0.45, hp: -0.35, sniff: 1, kick: 0.5 }], [0.45, { rear: 0.45, hp: -0.3, hyaw: 0.5, sniff: 1, kick: 0.5 }], [0.7, { rear: 0.4, hp: -0.25, hyaw: -0.5, hr: -0.15, sniff: 0.6 }], [1, {}]]),
  // nibble at the grass
  cl(2.4, [[0, {}], [0.25, { rear: -0.45, hp: 0.2, nod: 1, blink: 0.5 }], [0.75, { rear: -0.45, hp: 0.2, nod: 1, blink: 0.5, blush: 0.5 }], [1, {}]]),
  // a full-body wiggle
  cl(1.6, [[0, {}], [0.2, { squirm: 1.3, kick: 1, happy: 1, rear: 0.2 }], [0.8, { squirm: 1.3, kick: 1, happy: 1, rear: 0.2 }], [1, {}]]),
];

function pose(ctx) {
  const { B, o, t, dt, mv, gait, pivot } = ctx;
  const s = state(ctx, () => ({ c: {}, lag: new Spring(90, 8, 0.5), wig: 0, sn: 0 }));
  const c = K.read(o, s.c), dn = clamp(o.down, 0, 1), live = 1 - dn;
  s.wig += dt * (2 + c.squirm * 10);
  s.sn += dt * 22;
  const lag = s.lag.step(c.rear - c.reach * 0.5 + o.z, dt) - (c.rear - c.reach * 0.5 + o.z);

  const sh = o.shake * 0.005;
  place(pivot, [0, 0.2, 0], o.x + Math.sin(t * 71) * sh, 0, o.z, 0, o.spin + dn * 0.3, o.roll * 0.5 + dn * 1.2);

  const core = B.s3;
  core.rotation.set(0, 0, 0);
  const br = Math.sin(t * 2.6);
  // inchworm: a hump travels from tail to head
  const hump = (i) => Math.max(0, Math.sin(gait + i * 1.1)) ** 2 * mv;
  const wig = (i) => Math.sin(s.wig - i * 0.9) * c.squirm;
  core.position.y += hump(3) * 0.05 + c.arch * 0.02;
  core.position.z += Math.sin(gait) * 0.02 * mv;

  // neck chain: positive x pitches forward
  const rear = c.rear + br * 0.05 * live - mv * 0.12;
  for (let i = 2; i >= 0; i--) {
    const b = B['s' + i], w = [0.3, 0.4, 0.35][i];
    const px = (-rear * 0.9 + c.reach * 0.3 + lag * 0.6) * w + Math.sin(gait + i) * 0.07 * mv + Math.sin(t * 1.3 - i) * 0.02 * live;
    turn(b, px, (o.hyaw * 0.35 + o.twist * 0.4) * w * 1.5, (c.sway * 0.5 + wig(i) * 0.25 + Math.sin(t * 1.1 + i * 0.6) * 0.04 * live + o.side * 0.4) * w * 1.6);
    b.position.z += c.reach * 0.012; b.position.y += c.reach * 0.008 - c.arch * 0.012;
  }
  const nod = Math.sin(t * 14) * 0.08 * c.nod;
  turn(B.head, o.hp * 0.8 + nod + rear * 0.35 - lag * 0.5 + Math.sin(gait + 1) * 0.06 * mv, o.hyaw * 0.6, o.hr - c.sway * 0.15);

  // tail chain: positive x lifts the tail
  for (let i = 4; i <= 6; i++) {
    const b = B['s' + i];
    const lift = (i === 4 ? -c.arch * 0.15 : c.arch * 0.12) + Math.max(0, c.kick) * 0.06 + (i === 6 ? 0.08 * Math.sin(t * 2) * live : 0);
    b.position.y += (hump(i) - hump(i - 1)) * 0.05;
    b.position.z += Math.cos(gait + i * 1.1) * 0.008 * mv;
    turn(b, lift, -c.curl * 0.38 + wig(i) * 0.3 + Math.sin(gait + i) * 0.1 * mv + Math.sin(t * 1.4 - i * 0.7) * 0.05 * live - o.twist * 0.2, 0);
  }
  // feet paddle in a travelling wave
  for (let i = 0; i < 7; i++) for (const [sd, sg] of [['L', 1], ['R', -1]]) {
    const b = B['f' + i + sd], ph = gait * 1.5 + i * 1.1 + (sg > 0 ? 0 : 2.2), kp = s.wig * 1.3 + i * 1.3 + sg;
    const up = i < 2 ? 0.25 : 0;
    b.rotation.set(Math.sin(ph) * 0.5 * mv + Math.sin(kp) * 0.6 * c.kick + Math.sin(t * 3 + i) * up * live, 0, sg * (Math.max(0, Math.cos(ph)) * 0.35 * mv + c.kick * 0.3 + dn * 0.2 * Math.sin(t * 9 + i)));
  }
  // nose twitches
  const tw = Math.max(0, Math.sin(t * 0.9)) ** 12 * live, sn = Math.max(c.sniff, 0) + tw * 0.6;
  B.nose.position.y += Math.sin(s.sn) * 0.006 * sn;
  B.nose.scale.setScalar(1 + c.sniff * 0.06 + Math.sin(s.sn) * 0.03 * sn);
  // settle onto the floor, keeping any hop
  const hop = Math.max(0, o.y);
  ground(ctx, 1);
  pivot.position.y += hop;
}

// soft shading in the creases between beads, and a warm belly
const creases = SEG.map((s, i) => {
  const m = mix(C(i - 1), s.c, i ? 0.5 : 0.62), d = norm(sub(C(i - 1), s.c));
  return `{ vec3 d = p - ${v3(m)}; float a = dot(d, ${v3(d)}); if (length(d) < .2) cr = max(cr, 1.-smoothstep(0., .03, abs(a))); }`;
}).join('\n');

export default creature({
  id: 'weedle', size: 0.65, height: 1.0, radius: 0.42, center: 0.45, res: 0.006, tris: 11000, skinSoft: 0.018, aoReach: 0.1,
  base: { c: 0xe0ac66, c2: 0xc88c50, lo: 0.05, hi: 0.7, spec: 0.05 },
  colors: { pink: { c: 0xee7f98, spec: 0.18 }, sting: { c: 0xfbf6ee, spec: 0.3 }, deep: 0x9c6840 },
  shiny: { base: { c: 0xb4e050, c2: 0x78b83c }, pink: 0xb070e8, deep: 0x4a8a34 },
  line: 0x3a1c14, ao: 0xc89a90, glow: 0xc890ff,
  mouthAt: add(HORN_B, [0, -0.04, 0.02]), mouthBone: 'head',
  glsl: /* glsl */`
  float pk = cLayer(vP0.x), sk = cLayer(vP0.y);
  if (sk > .5) {
    float h = p.z > 0. ? clamp((p.y - ${f(HORN_A[1])})/${f(HORN_B[1] - HORN_A[1])}, 0., 1.) : clamp(dot(p-${v3(TAIL_A)}, ${v3(TAIL_D)})/.18, 0., 1.);
    col = mix(vec3(.62,.58,.7), uPal[2], smoothstep(.1, .6, h));
    gGlow = uFace.z * smoothstep(.4, 1., h) * .8; col = mix(col, uGlowC, gGlow*.6);
  } else if (pk < .5) {
    float cr = 0.; ${creases}
    col = mix(col, uPal[3], cr*.35);
    // soft socket around the horn
    float hs = length(p - ${v3(add(HORN_A, sub(HORN_B, HORN_A), 0.2))});
    col = mix(col, uPal[3], (1.-smoothstep(.065, .095, hs))*.4);
    vec3 hd = p - ${v3(HEAD)};
    col = mix(col, col*vec3(1.08,1.06,1.0)+.02, smoothstep(-.05,.2,hd.y)*.5*step(length(hd), .25));
  } else {
    vec3 nd = p - ${v3(NOSE)};
    if (length(nd) < .12) {
      col *= mix(vec3(.82,.66,.76), vec3(1.), smoothstep(-.08, .02, nd.y));
      col *= mix(vec3(.85,.7,.78), vec3(1.), smoothstep(-.01, .04, nd.z));
      float hl = cFill(cEll(cRot(-.5)*(nd.xy-vec2(.03,.036)), vec2(.02,.011)))*step(0., nd.z);
      col = mix(col, vec3(1.,.85,.88), hl*.75); gGlint = hl*.4;
    } else col *= mix(vec3(.86,.72,.8), vec3(1.), smoothstep(.0, .12, p.y));
  }`,
  build(S) {
    S.bone('s3', 'root', C(3)); // the rig hangs from the middle bead
    for (let i = 2; i >= 0; i--) S.bone('s' + i, 's' + (i + 1), mix(C(i + 1), C(i), 0.5));
    for (let i = 4; i < 7; i++) S.bone('s' + i, 's' + (i - 1), mix(C(i - 1), C(i), 0.5));
    S.bone('head', 's0', mix(C(0), HEAD, 0.45));

    S.with({ group: 'trunk', k: 0.014 }, () => {
      SEG.forEach((s, i) => S.ball(s.c, [s.r * 1.04, s.r, s.r * 0.9], { dir: AX[i], bone: 's' + i }));
    });
    S.with({ bone: 'head' }, () => {
      S.ball(HEAD, [HR * 1.08, HR, HR], { k: 0.02 });
      S.both(() => S.ball(add(HEAD, [0.085, -0.065, 0.06]), [0.115, 0.1, 0.11], { k: 0.07 }));
      stinger(S, HORN_A, HORN_B, 0.078, { bulge: 0.14 });
    });
    S.bone('nose', 'head', add(NOSE, [0, 0, -0.04]));
    S.gem(NOSE, [0.088, 0.082, 0.08], { color: 'pink', nu: 24, seg: 16 });

    stinger(S, TAIL_A, TAIL_B, 0.04, { bone: 's6', nu: 14, seg: 8 });

    // two round feet per bead, on the belly side
    SEG.forEach((s, i) => {
      const ax = AX[i], belly = norm([0, -ax[2], ax[1]]); // perpendicular, pointing down/forward
      S.both(() => {
        const d = norm(add([0.68, 0, 0], belly, 0.8)), at = add(s.c, d, s.r * 0.99), r = 0.05 - i * 0.0015;
        S.bone('f' + i + 'L', 's' + i, add(s.c, d, s.r * 0.7));
        S.gem(at, [r, r, r * 1.1], { dir: d, color: 'pink', nu: 14, seg: 10 });
      });
    });

    S.eyes({ from: HEAD, dir: [0.58, 0.27, 1], w: 0.029, h: 0.045, style: 'bead', color: 0x24161a, color2: 0x5a3a40, color3: 0x120c10, look: [0, 0], glint: 1.15, line: 0.5 });
    S.mouth({ from: HEAD, dir: [0, -0.85, 1], w: 0.034, open: 0.03, smile: 0.012, hidden: true });
  },
  anim: {
    plan: 'serpent', cadence: 9, squash: 1, energy: 0.5,
    battle: K.stance({ rear: 0.15, hp: 0.15, angry: 0.5, kick: 0.25, curl: 0.2 }),
    windup: K.stance(wind), strike: K.stance(stab),
    clips, fast, fidgets, pose,
  },
});
