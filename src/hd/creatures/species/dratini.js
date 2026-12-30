// Dratini: a small, curious serpent dragon with a round white snout and fluttering head fins.
import { dragon, serpent, serpentSkin, spiral, finFrame, edgeLine, mouth, eye, spot, profile, two, facing, V, A3, g3, f, clamp, lerp, smooth, SERPENT as K, fastOf } from '../families/dratini.js';

const J = [0, 0, 0], NB = 48;
const rad = profile([[0, 0.084], [0.08, 0.086], [0.2, 0.104], [0.32, 0.122], [0.5, 0.12], [0.68, 0.098], [0.84, 0.062], [0.95, 0.03], [1, 0.008]]);
const C = [0.02, -0.08];
const onFloor = (u0, u1, lift = () => 0) => (u) => rad(lerp(u0, u1, u)) * 0.98 + lift(u);
const A0 = 0.3;
const ring = (c, a0, a1, r0, r1, lift) => spiral(c, a0, a1, 16, (u) => lerp(r0, r1, u) + 0.025 * Math.sin(u * Math.PI), onFloor(0.32, 0.85, lift));

// Rest: the chest comes down in front, the body sweeps round to the creature's left and the tail curls up on its right.
const rest = {
  neck: [[0, 0.7, 0.06], [0, 0.6, 0.035], [0, 0.48, 0.05], [0.0, 0.36, 0.11], [0.02, 0.25, 0.17], [0.06, 0.165, 0.19], [0.12, 0.125, 0.17]],
  body: [...ring(C, A0 + 0.6, A0 + 5.0, 0.26, 0.3, (u) => 0.07 * Math.sin(smooth(0.25, 0.75, u) * Math.PI)), [-0.31, 0.09, 0.1], [-0.33, 0.16, 0.22], [-0.31, 0.27, 0.3], [-0.26, 0.36, 0.32]],
};
const curl = {
  neck: [[-0.02, 0.36, 0.14], [-0.03, 0.3, 0.1], [-0.04, 0.24, 0.1], [-0.02, 0.19, 0.15], [0.04, 0.15, 0.19], [0.12, 0.125, 0.17]],
  body: rest.body,
};
const down = {
  neck: [[-0.26, 0.15, 0.42], [-0.18, 0.12, 0.39], [-0.09, 0.11, 0.34], [0.0, 0.115, 0.29], [0.07, 0.12, 0.23], [0.12, 0.125, 0.17]],
  body: [...ring(C, A0 + 0.6, A0 + 5.0, 0.27, 0.32), [-0.36, 0.05, 0.1], [-0.42, 0.04, 0.24], [-0.44, 0.03, 0.4]],
};
const glide = {
  neck: [[0, 0.62, 0.26], [0, 0.53, 0.22], [0, 0.43, 0.21], [0, 0.33, 0.22], [0, 0.24, 0.21], [0.01, 0.16, 0.17], [0.05, 0.125, 0.1]],
  body: [[0.16, 0.12, 0.02], [0.26, 0.12, -0.12], [0.26, 0.115, -0.3], [0.14, 0.11, -0.44], [-0.04, 0.1, -0.48], [-0.2, 0.09, -0.42], [-0.28, 0.08, -0.28], [-0.3, 0.07, -0.12], [-0.36, 0.08, 0.02], [-0.46, 0.12, 0.1], [-0.58, 0.18, 0.1]],
};
const S = serpent({
  nb: NB, J, rad, flat: 0.95, shapes: { rest, curl, down, glide }, center: C, offset: [0, 0.07],
  join: [-0.03, 0.07], conform: [0.04, 0.11], unit: 1, tailFrom: 0.62, sway: 0.035, rate: 1.7, ripple: 0.008,
  coilK: 0.1, lashK: 0.1, liftK: 0.08, chin: 0.0, jaw: 0.34, lead: 3, show: 0.7,
  downHead: [0.0, -0.35, 0.45], curlHead: [0.3, 0, 0], give: [0.6, 1.2],
});

const SNOUT = [0, 0.095, 0.2], SR = [0.122, 0.072, 0.078];
const maw = mouth({ cz: 0.12, sx: 1.1, y: 0.052, end: 0.85, smile: 0.016, hook: 0.004, band: 0.004, soft: 0.02, round: true, low: [-0.05, 0.0], chinZ: [0.12, 0.17], scale: 0.1, line: 0.0028, recess: 0.025, rest: 0, tongue: [0.1, 1.5] });
const FIN = finFrame([0.115, 0.135, -0.015], [0.66, 0.1, -0.74], [0.2, 1, -0.05]);
// One broad fan: a tall swept upper lobe, a folded middle lobe and a short lower lobe.
const EDGE = edgeLine([[0.0, 0.07], [0.04, 0.14], [0.1, 0.2], [0.175, 0.245, 1], [0.185, 0.19], [0.18, 0.14], [0.172, 0.112, 1], [0.215, 0.1], [0.25, 0.07, 1], [0.215, 0.045], [0.185, 0.02, 1], [0.195, -0.03], [0.19, -0.085, 1], [0.13, -0.075], [0.06, -0.068], [0.0, -0.06]], 44);
const finAt = (u, v) => { const e = EDGE.at(u), r = [-0.03, lerp(0.06, -0.055, u)]; return [lerp(r[0], e[0], v), lerp(r[1], e[1], v)]; };
// the fold runs from the root out to the middle tip
const fold = (x, y) => y - (0.0 + x * 0.28);
let EYE, BUMP;

// ---------- animation: playful and bouncy ----------
const { clip: K_, pose: P_ } = K;
const wind = { reach: -0.13, rise: 0.05, coil: 1.1, hp: 0.1, angry: 1, fin: -0.5, tuck: 1, lift: 0.7, slide: -0.04 };
const bonk = { reach: 0.3, rise: -0.1, coil: -1, hp: 0.35, angry: 1, blink: 0.6, fin: -1, tuck: -1, slide: 0.14, lash: 1, hop: 0.04 };
const bonk2 = { ...bonk, reach: 0.24, hp: 0.1, blink: 0, mouth: 0.7, hop: 0, lash: -0.6 };
const inhale = { reach: -0.1, rise: 0.07, coil: 0.8, hp: -0.3, angry: 0.8, mouth: 0.3, bulge: 1, fin: 0.8, surge: 0.8, glow: 0.3, lift: 0.5 };
const exhale = { reach: 0.16, rise: -0.03, coil: -0.6, hp: -0.12, angry: 1, mouth: 1.25, fin: -0.8, surge: 1, fire: 1, glow: 0.4, shiver: 1, wave: 1, lash: 0.8 };
const ouch = { reach: -0.15, rise: -0.02, sway: 0.07, hp: -0.35, hr: 0.35, hyaw: 0.3, hurt: 1, mouth: 0.9, fin: -1, slide: -0.08, lift: -0.6, tuck: 1 };
const ko = { down: 1, blink: 1, mouth: 0.25 };
const brace = { curl: 0.55, reach: -0.05, hp: 0.25, hr: 0.2, hyaw: 0.4, tuck: 1, fin: 1, angry: 0.8, blink: 0.5, lift: 0.6, lash: -0.6 };
const focus = { curl: 0.25, coil: 1, hp: 0.2, tuck: 1, angry: 1, blink: 0.4, fin: -0.5, surge: 0.6, glow: 0.3, shiver: 0.8, wave: 1, lift: 0.8 };
const cheer = { hop: 0.1, rise: 0.08, hp: -0.3, happy: 1, mouth: 1, blush: 1, flutter: 1, fin: 0.6, wave: 1.5, lift: 1, tuck: -0.5 };
const land = { rise: -0.08, coil: 0.8, hp: 0.1, happy: 1, mouth: 0.6, blush: 1, flutter: 0.6, wave: 1.5, tuck: 0.6 };
const show = { rise: 0.1, reach: 0.04, hp: -0.25, mouth: 1, wide: 0.6, flutter: 1, fin: 1, wave: 1.2, lift: 1, surge: 0.8, glow: 0.3 };
const tease = (s) => ({ sway: 0.12 * s, reach: 0.1, rise: -0.03, hyaw: -0.35 * s, hr: -0.3 * s, twistN: 0.8 * s, angry: 0.4, mouth: 0.7, flutter: 0.8, lash: s, lift: 0.8, wave: 1 });

const clips = {
  // springs up out of its coil in a twirl, then flutters its fins and chirps
  intro: K_(1.5, [
    [0, { curl: 1, blink: 1, fin: -1, tuck: 1, lift: -1 }],
    [0.1, { curl: 0.95, wide: 1, fin: -0.6, tuck: 1, lift: -0.5 }],
    [0.24, { curl: 0.4, hop: 0.07, wide: 1, flutter: 1, fin: 0.5, surge: 1, glow: 0.4, wave: 1.5 }, 'lin'],
    [0.4, { curl: 0, hop: 0.1, rise: 0.06, happy: 1, mouth: 0.6, flutter: 1, fin: 1, surge: 1, glow: 0.4, wave: 1.5, lift: 1 }, 'out'],
    [0.52, { rise: -0.06, coil: 0.7, hp: 0.1, fin: 0.2, tuck: 0.5, surge: 0.5 }, 'in'],
    [0.64, { ...show, hr: 0.2 }, 'back'],
    [0.84, { ...show, hr: -0.15, mouth: 0.8, surge: 0.3, glow: 0.1 }],
    [1, {}],
  ], { spin: [0.1, 0.46, 1] }),
  attack: K_(0.75, [[0, {}], [0.3, wind, 'out'], [0.45, bonk, 'snap'], [0.55, bonk2, 'out'], [0.72, { ...bonk2, reach: 0.18, mouth: 0.3 }], [1, {}]]),
  shoot: K_(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.6, { ...exhale, reach: 0.12, hr: 0.1 }], [0.8, { ...exhale, reach: 0.13, shiver: 0.6, hr: -0.08 }], [1, {}]]),
  charge: K_(1.1, [[0, {}], [0.25, focus, 'out'], [0.65, { ...focus, curl: 0.35, surge: 1.2, glow: 0.5, shiver: 1.4, wave: 1.6 }], [0.8, { rise: 0.1, hp: -0.3, mouth: 1, angry: 1, fin: 1, flutter: 1, surge: 1.4, glow: 0.6, wave: 1.5, lift: 1 }, 'snap'], [1, { surge: 0.5 }]]),
  hit: K_(0.6, [[0, { ...ouch, reach: -0.08 }], [0.2, ouch, 'out'], [0.5, { reach: 0.02, rise: -0.05, hp: 0.15, hr: -0.15, blink: 0.6, fin: -0.6 }], [0.75, { angry: 0.6, fin: 0.3 }], [1, {}]], { scaled: true }),
  faint: K_(1.2, [[0, ouch], [0.22, { ...ouch, sway: -0.08, hr: -0.35, hurt: 0.7, blink: 0.5 }, 'out'], [0.42, { down: 0.25, sway: 0.05, blink: 0.8, hp: 0.3, mouth: 0.3 }], [0.75, ko, 'in'], [0.86, { ...ko, down: 0.92 }, 'out'], [1, ko]], { hold: true }),
  guard: K_(0.9, [[0, {}], [0.2, { ...brace, glow: 0.3 }, 'back'], [0.75, { ...brace, shiver: 0.5 }], [1, {}]]),
  happy: K_(1.5, [[0, {}], [0.1, land, 'out'], [0.28, { ...cheer, sway: 0.08, hr: -0.25 }, 'out'], [0.44, land, 'in'], [0.62, { ...cheer, sway: -0.08, hr: 0.25, hop: 0.13 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: K_(1.3, [[0, {}], [0.18, tease(1), 'back'], [0.4, tease(-1)], [0.62, tease(1)], [0.8, { ...tease(0), rise: 0.06, hp: -0.25, happy: 1, mouth: 0.9 }], [1, {}]]),
};
const fast = { attack: fastOf(clips.attack, [0, 0.25, 0.42, 0.65, 1], 0.55), shoot: fastOf(clips.shoot, [0, 0.14, 0.45, 0.75, 1], 0.8) };
const fidgets = [
  // curious look around
  K_(3.2, [[0, {}], [0.18, { hyaw: 0.8, sway: 0.08, rise: 0.05, hr: 0.2, fin: 0.6 }], [0.4, { hyaw: 0.8, sway: 0.08, rise: 0.05, hr: 0.3, fin: 0.6, flutter: 0.4 }], [0.6, { hyaw: -0.8, sway: -0.08, rise: 0.03, hr: -0.25, fin: 0.6 }], [0.82, { hyaw: -0.75, sway: -0.07, hr: -0.2, mouth: 0.4 }], [1, {}]]),
  // chases its own tail
  K_(3.0, [[0, {}], [0.2, { hyaw: -1.1, sway: -0.1, rise: -0.08, hp: 0.35, lift: 1.2, lash: 1, wide: 1 }], [0.4, { hyaw: -1.1, sway: -0.12, rise: -0.1, hp: 0.4, lift: 0.4, lash: -1, mouth: 0.7 }], [0.6, { hyaw: -1.0, sway: -0.12, rise: -0.08, hp: 0.35, lift: 1.2, lash: 1, mouth: 0.3, wave: 1 }], [0.8, { hyaw: -0.5, happy: 1, mouth: 0.7, flutter: 0.8 }], [1, {}]]),
  // big stretch and a yawn
  K_(2.8, [[0, {}], [0.3, { rise: 0.1, reach: -0.05, coil: -0.8, hp: -0.4, mouth: 1.2, blink: 1, fin: 1, tuck: -1, lift: 0.8 }], [0.6, { rise: 0.1, reach: -0.05, coil: -0.8, hp: -0.4, hr: 0.15, mouth: 1.1, blink: 1, fin: 1, tuck: -1, shiver: 0.5 }], [0.8, { rise: -0.03, blink: 0.5, flutter: 0.6 }], [1, {}]]),
  // shakes off water
  K_(1.6, [[0, {}], [0.15, { hr: 0.4, hyaw: 0.3, sway: 0.05, blink: 1, flutter: 1, wave: 1.5 }], [0.3, { hr: -0.4, hyaw: -0.3, sway: -0.05, blink: 1, flutter: 1, wave: 1.5 }], [0.45, { hr: 0.35, hyaw: 0.25, sway: 0.04, blink: 1, flutter: 1, wave: 1.5 }], [0.6, { hr: -0.25, hyaw: -0.15, blink: 0.6, flutter: 0.8 }], [0.8, { happy: 1, fin: 0.5 }], [1, {}]]),
];

export default dragon({
  id: 'dratini', size: 0.95, height: 1.05, radius: 0.42, center: 0.5, bounds: [[-0.45, 0, -0.45], [0.45, 1.1, 0.45]],
  res: 0.004, tris: 5000, blend: 0.04, aoReach: 0.08,
  base: { c: 0x93b4f2, c2: 0x7a9ce6 },
  colors: { white: { c: 0xfbfbff, c2: 0xdfe4f4 }, fin: { c: 0xffffff, c2: 0xd6dcf0 }, vein: 0xaab4d4 },
  shiny: { base: { c: 0xf29ad0, c2: 0xe07cbe }, white: { c: 0xfffafc, c2: 0xf2e0ea }, fin: { c: 0xffffff, c2: 0xf0d8e6 }, vein: 0xd8a8c4 },
  shinyEyes: { color: 0x8a2a6a, color2: 0xd86aa8, color3: 0x2a0a24 },
  line: 0x2a2c50, ao: 0xa8a8e0, glow: 0x9a8cff, outline: 0x34407a,
  shinyLook: { line: 0x4a1c3c, ao: 0xd8a0c8, glow: 0xff90d0, outline: 0x7a3060 },
  maw, mouthAt: [0, 0.045, 0.28], mouthBone: 'head',
  build(s) {
    S.bones(s);
    s.bone('maw', 'head', [0, 0.07, 0.08]);
    s.both(() => { s.bone('finL', 'head', A3(FIN.at(0.01, 0))); s.bone('finTipL', 'finL', A3(FIN.at(0.1, 0.06))); });
    s.on('head');
    s.limb([0, -0.16, 0], [0, 0.0, 0], 0.084, 0.085);
    s.limb([0, -0.02, 0], [0, 0.12, 0.03], 0.085, 0.13, { k: 0.07 });
    s.ball([0, 0.15, 0.045], [0.148, 0.145, 0.155], { k: 0.07 });
    s.ball([0, 0.08, 0.1], [0.115, 0.085, 0.105], { k: 0.05 });
    s.ball(SNOUT, SR, { k: 0.02 });
    s.ball([0, 0.045, 0.16], [0.08, 0.042, 0.065], { k: 0.035 });
    EYE = spot(s, [0, 0.175, 0.07], [0.74, 0.1, 0.66], [0.62, 0.1, 0.78], 0.3);
    BUMP = spot(s, [0, 0.17, 0.06], [0, 0.6, 0.8]);
    s.eyes({ at: [0, -9, 0], n: [0, 0, 1], depth: 0.01, color: 0x5a3488, color2: 0xa47ad0, color3: 0x1a1028 });
    s.mouth({ at: [0, 0.03, 0.22], n: [0, 0, 1], none: true, inside: 0x9a3a58, tongue: 0xf59aa8 });
  },
  refine(m) {
    maw.cut(m);
    S.build(m);
    // forehead bump
    const n = V(BUMP.n);
    m.ball(V(BUMP.at).addScaledVector(n, -0.004), [0.024, 0.024, 0.016], { id: 3, w: 'head', line: 0.5, q: facing(n) });
    m.both(() => {
      m.fan(EDGE.us.length - 1, 9, finAt, {
        us: EDGE.us, id: 2, line: 0.8, rim: 0.35, sides: 0.12,
        place: (x, y, z) => FIN.at(x, y, z + 0.5 * x * x + 0.25 * Math.max(0, -fold(x, y)) * smooth(0, 0.15, x)),
        thick: (u, v, x, y) => lerp(0.02, 0.008, smooth(0, 0.8, v)) + 0.009 * Math.exp(-(((fold(x, y) - 0.012) / 0.016) ** 2)) * smooth(0.02, 0.1, x),
        w: (x, y, u, v) => two('finL', 'finTipL', smooth(0.3, 0.9, v)),
        ao: (u, v) => lerp(0.82, 1, smooth(0.1, 0.45, v)),
      });
    });
  },
  shade: () => ({
    body: `
if (part < 1.5) {
  ${serpentSkin(S, { edge: 1.2, start: 0.075, round: 0.12, end: 1.05, r: 0.1 })}
  float sn = dEll3(p-${g3([0, SNOUT[1], SNOUT[2] + 0.03])}, ${g3([SR[0] * 1.12, SR[1] * 1.2, SR[2] * 1.5])});
  sn = cSmin(sn, dEll3(p-${g3([0, 0.05, 0.19])}, ${g3([0.1, 0.06, 0.09])}), .02);
  float sm = cFill(sn); col = mix(col, mix(uPal[1], uPal2[1], smoothstep(${f(SNOUT[1])},${f(SNOUT[1] - 0.08)},p.y)*.6), sm); gSoft = sm*.5; gGloss = mix(gGloss,.4,sm);
} else if (part < 2.5) {
  float fd = fx.y - fx.x*.28;
  col = mix(uPal2[2], uPal[2], smoothstep(.0,.1,fx.x));
  col = mix(col, uPal2[2], smoothstep(-.06,-.005,fd)*(1.-smoothstep(-.005,.0,fd))*.8);
  float v1 = abs(fd) - .0035*(1.-smoothstep(.12,.24,fx.x));
  col = mix(col, uPal[3], dFill(v1)*.75*smoothstep(.04,.1,fx.x));
  gSoft = .5; gGloss = .3;
} else { col = uPal[1]; gGloss = .8; gSoft = .4; }`,
    face: eye({ at: EYE.at, n: EYE.n, w: 0.04, h: 0.06, egg: 0.12, tilt: 0.12, ir: [1.25, 1.8], look: [0, 0.1], pupil: [0.6, 0.6], py: 0.15, gaze: [0.08, 0.06], glint: [0.25, 0.45, 0.36, 0.26], lash: 0.1, depth: 0.07, blush: [1.2, -1.2], emote: 1.0, emoteY: 0.25, closeY: 0 }),
  }),
  rig: (ctx) => S.rig(ctx),
  pose: (ctx, st) => S.pose(ctx, st),
  post(ctx, st) { ctx.u.uFace.value.x = st.open; ctx.u.uD.value.set(st.energy, clamp(st.k.fire, 0, 1), 0, 0); },
  anim: { plan: 'serpent', clips, fast, fidgets, battle: P_({ reach: 0.02, rise: -0.02, coil: 0.4, hp: 0.05, angry: 0.35, wave: 0.4, lift: 0.4, fin: 0.3 }), windup: P_(wind), strike: P_({ ...bonk2, mouth: 0.9 }) },
});
