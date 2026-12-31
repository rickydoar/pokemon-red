// Dragonair: an elegant serpent dragon whose crystal orbs glow with its mood.
import { dragon, serpent, serpentSkin, spiral, finFrame, mouth, eye, spot, profile, two, mixW, one, edgeLine, facing, V, A3, f, clamp, lerp, smooth, damp, halos, SERPENT as K, fastOf } from '../families/dratini.js';

const J = [0, 0, 0], NB = 64;
const rad = profile([[0, 0.07], [0.06, 0.074], [0.16, 0.108], [0.27, 0.145], [0.4, 0.158], [0.55, 0.15], [0.7, 0.108], [0.82, 0.06], [0.9, 0.032], [0.96, 0.022], [1, 0.004]]);
const ORBS = [[0.92, 0.07], [0.953, 0.052]];
const C = [0.05, -0.15];
const onFloor = (u0, u1, lift = () => 0) => (u) => rad(lerp(u0, u1, u)) * 0.98 + lift(u);
const ring = (c, a0, a1, r0, r1, lift, sx = 1.1, sz = 0.95) => spiral(c, a0, a1, 18, (u) => lerp(r0, r1, u), onFloor(0.3, 0.75, lift), sx, sz);

const rest = {
  neck: [[-0.02, 1.3, 0.14], [0.0, 1.18, 0.09], [0.04, 1.05, 0.04], [0.07, 0.9, 0.03], [0.07, 0.74, 0.09], [0.03, 0.58, 0.2], [-0.01, 0.42, 0.29], [0.01, 0.27, 0.32], [0.12, 0.165, 0.29]],
  body: [...ring(C, 0.75, 5.0, 0.44, 0.5, (u) => 0.1 * Math.sin(smooth(0.3, 0.8, u) * Math.PI)), [-0.5, 0.08, 0.12], [-0.52, 0.14, 0.3], [-0.5, 0.3, 0.42], [-0.46, 0.5, 0.46], [-0.42, 0.72, 0.44]],
};
const curl = {
  neck: [[-0.06, 0.62, 0.2], [-0.06, 0.54, 0.14], [-0.04, 0.46, 0.08], [-0.02, 0.38, 0.1], [-0.03, 0.3, 0.2], [-0.02, 0.23, 0.3], [0.12, 0.165, 0.29]],
  body: rest.body,
};
const down = {
  neck: [[-0.45, 0.18, 0.78], [-0.35, 0.13, 0.75], [-0.24, 0.12, 0.7], [-0.14, 0.12, 0.63], [-0.06, 0.13, 0.55], [0.0, 0.15, 0.46], [0.05, 0.16, 0.37], [0.12, 0.165, 0.29]],
  body: [...ring(C, 0.75, 5.0, 0.45, 0.54), [-0.56, 0.07, 0.12], [-0.64, 0.07, 0.32], [-0.68, 0.07, 0.55], [-0.68, 0.07, 0.8]],
};
const glide = {
  neck: [[0, 1.2, 0.42], [0, 1.09, 0.36], [0, 0.97, 0.32], [0, 0.83, 0.31], [0, 0.68, 0.34], [0, 0.52, 0.38], [0, 0.37, 0.38], [0.02, 0.24, 0.33], [0.1, 0.165, 0.24]],
  body: [[0.28, 0.16, 0.12], [0.44, 0.16, -0.1], [0.46, 0.155, -0.4], [0.3, 0.15, -0.66], [0.02, 0.14, -0.78], [-0.26, 0.12, -0.74], [-0.44, 0.1, -0.56], [-0.5, 0.08, -0.3], [-0.5, 0.1, -0.05], [-0.56, 0.2, 0.15], [-0.64, 0.36, 0.28], [-0.72, 0.55, 0.34]],
};
const S = serpent({
  nb: NB, J, rad, flat: 0.95, shapes: { rest, curl, down, glide }, center: C, offset: [-0.04, 0.1], rings: 220,
  clear: (u) => Math.max(0, ...ORBS.map(([o, r]) => r * (1 - smooth(0.01, 0.03, Math.abs(u - o))))),
  join: [-0.02, 0.08], conform: [0.05, 0.12], unit: 1.6, tailFrom: 0.6, sway: 0.05, rate: 1.2, ripple: 0.01,
  coilK: 0.16, lashK: 0.14, liftK: 0.13, chin: -0.08, jaw: 0.34, lead: 4, show: 0.8, stiff: 110, headScale: 1.2,
  downHead: [0.0, -0.4, 0.45], curlHead: [0.25, 0, 0], give: [0.55, 1.2],
});

const maw = mouth({ cz: 0.08, sx: 1.5, y: 0.012, end: 1.2, smile: 0.028, hook: 0.012, band: 0.0035, soft: 0.02, hold: 0.3, low: [-0.07, -0.02], chinZ: [0.1, 0.14], scale: 0.1, line: 0.0022, recess: 0.02, rest: 0.5, tongue: [0.2, 1.7] });
const FIN = finFrame([0.088, 0.12, -0.005], [0.55, 0.0, -0.83], [0.32, 1, 0.0]);
// A small angel wing: a tall leading feather and three shorter ones stepping down behind it.
const TIPS = [[0.07, 0.3], [0.135, 0.245], [0.175, 0.17], [0.185, 0.09]];
const EDGE = edgeLine([[-0.03, 0.02], [-0.035, 0.1], [-0.01, 0.19], [0.03, 0.26], [...TIPS[0], 1], [0.085, 0.25], [0.085, 0.215, 1], [0.11, 0.235], [...TIPS[1], 1], [0.135, 0.2], [0.125, 0.165, 1], [0.155, 0.175], [...TIPS[2], 1], [0.165, 0.135], [0.145, 0.11, 1], [0.17, 0.105], [...TIPS[3], 1], [0.16, 0.05], [0.11, 0.0], [0.05, -0.04]], 56);
const ROOT = [0.02, -0.01];
const finAt = (u, v) => { const e = EDGE.at(u); return [lerp(ROOT[0], e[0], v), lerp(ROOT[1], e[1], v)]; };
const CHIN = [0, -0.045, 0.1], CHIN_R = 0.042;
let EYE, HORN;

// ---------- animation: slow, flowing and poised ----------
const { clip: K_, pose: P_ } = K;
const wind = { reach: -0.2, rise: 0.08, sway: -0.1, coil: 1.1, twistN: -0.8, hp: 0.1, hyaw: 0.3, angry: 1, fin: -0.4, tuck: 1, lift: 0.8, lash: 0.5, surge: 0.5 };
const lashP = { reach: 0.38, rise: -0.12, sway: 0.1, coil: -1, twistN: 0.8, hp: 0.2, hyaw: -0.2, angry: 1, mouth: 1, fin: -1, tuck: -1, slide: 0.18, lash: -1.2, turnB: 0.35, surge: 0.6 };
const lash2 = { ...lashP, reach: 0.32, sway: 0.14, mouth: 0.4, turnB: 0.45, lash: -0.8 };
const inhale = { reach: -0.16, rise: 0.12, coil: 0.9, hp: -0.35, angry: 0.7, mouth: 0.25, bulge: 1, fin: 1, surge: 1.2, glow: 0.3, lift: 1 };
const exhale = { reach: 0.24, rise: -0.04, coil: -0.6, hp: -0.1, angry: 1, mouth: 1.25, fin: -0.8, surge: 1.3, fire: 1, glow: 0.4, shiver: 1, wave: 1, lift: 0.8 };
const ouch = { reach: -0.22, rise: 0.0, sway: 0.12, hp: -0.4, hr: 0.3, hyaw: 0.35, hurt: 1, mouth: 0.8, fin: -1, slide: -0.1, lift: -0.6, twistN: 0.8 };
const ko = { down: 1, blink: 1, mouth: 0.2 };
const brace = { curl: 0.45, reach: -0.08, hp: 0.2, hyaw: 0.5, hr: 0.15, tuck: 1, fin: 1, angry: 0.7, blink: 0.6, lift: 0.6, lash: -0.8, surge: 0.8, glow: 0.3 };
const focus = { rise: 0.06, coil: 0.8, hp: 0.25, blink: 1, tuck: 0.8, fin: 0.6, surge: 0.7, glow: 0.3, wave: 0.8, lift: 1, orbitR: 0.08 };
const grace = { rise: 0.14, reach: -0.02, hp: -0.3, mouth: 0.9, fin: 1, flutter: 0.7, surge: 1.3, glow: 0.4, wave: 1, lift: 1.2, coil: -0.4 };
const dance = (s) => ({ sway: 0.16 * s, rise: 0.08, twistN: s, hr: -0.25 * s, hyaw: 0.25 * s, hp: -0.2, happy: 1, mouth: 0.6, blush: 1, flutter: 0.8, fin: 0.8, wave: 1.4, lift: 1, lash: -s, surge: 0.7, hop: 0.05 });
const leer = (s) => ({ sway: 0.2 * s, reach: 0.16, rise: -0.08, twistN: -s, hyaw: -0.4 * s, hr: -0.2 * s, angry: 0.9, blink: 0.2, fin: 0.8, lift: 1, lash: s, surge: 0.6, wave: 0.8 });

const clips = {
  // unfurls upward in a slow spiral while light runs up its body to the orbs
  intro: K_(1.6, [
    [0, { curl: 1, blink: 1, fin: -1, tuck: 1, lift: -1 }],
    [0.12, { curl: 0.9, blink: 1, fin: -0.8, tuck: 0.8, surge: 0.5, lift: -0.5 }],
    [0.3, { curl: 0.45, blink: 0.8, fin: 0, twistN: 1, surge: 1, glow: 0.3, wave: 1.2, hop: 0.06 }, 'lin'],
    [0.5, { ...grace, blink: 0.3, mouth: 0.2, hop: 0.1 }, 'out'],
    [0.62, { ...grace, hr: 0.12, hop: 0.04 }, 'back'],
    [0.84, { ...grace, hr: -0.1, mouth: 0.6, surge: 0.8, glow: 0.2, flutter: 0.3 }],
    [1, {}],
  ], { spin: [0.08, 0.55, -1] }),
  attack: K_(0.8, [[0, {}], [0.32, wind, 'out'], [0.46, lashP, 'snap'], [0.68, lash2, 'out'], [1, {}]]),
  shoot: K_(1.05, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.6, { ...exhale, sway: 0.04, twistN: 0.4 }], [0.8, { ...exhale, reach: 0.2, sway: -0.03, twistN: -0.3, shiver: 0.6 }], [1, {}]]),
  charge: K_(1.2, [[0, {}], [0.2, { ...focus, orbit: 0 }, 'out'], [0.45, { ...focus, orbit: 4, surge: 1, hop: 0.05 }, 'lin'], [0.7, { ...focus, orbit: 8, surge: 1.4, glow: 0.5, hop: 0.1, shiver: 0.6 }, 'lin'], [0.82, { ...grace, orbit: 9, angry: 1, surge: 1.5, glow: 0.6, hop: 0.1 }, 'snap'], [1, { orbit: 9, surge: 0.6 }]]),
  hit: K_(0.65, [[0, { ...ouch, reach: -0.12 }], [0.2, ouch, 'out'], [0.5, { reach: -0.04, rise: -0.06, sway: -0.05, hp: 0.15, hr: -0.12, blink: 0.5, fin: -0.5 }], [0.75, { angry: 0.7, fin: 0.4 }], [1, {}]], { scaled: true }),
  faint: K_(1.3, [[0, ouch], [0.22, { ...ouch, sway: -0.12, hr: -0.3, rise: 0.06, hurt: 0.6, blink: 0.6 }, 'out'], [0.42, { down: 0.2, sway: 0.06, blink: 0.9, hp: 0.3, mouth: 0.3 }], [0.78, ko, 'in'], [0.88, { ...ko, down: 0.94 }, 'out'], [1, ko]], { hold: true }),
  guard: K_(0.95, [[0, {}], [0.22, brace, 'out'], [0.75, { ...brace, surge: 0.5, glow: 0.15 }], [1, {}]]),
  happy: K_(1.6, [[0, {}], [0.2, dance(1), 'out'], [0.45, { ...dance(-1), hop: 0.1 }], [0.7, { ...dance(1), hop: 0.06 }], [0.85, { ...dance(0), hop: 0 }], [1, {}]]),
  taunt: K_(1.4, [[0, {}], [0.22, leer(1), 'out'], [0.52, leer(-1)], [0.72, { ...leer(0), rise: 0.1, reach: 0.05, hp: -0.3, mouth: 0.8, surge: 1.2, fin: 1 }, 'out'], [0.86, { rise: 0.06, hp: -0.2, angry: 0.6, surge: 0.6 }], [1, {}]]),
};
const fast = { attack: fastOf(clips.attack, [0, 0.28, 0.6, 1], 0.6), shoot: fastOf(clips.shoot, [0, 0.14, 0.45, 0.75, 1], 0.8) };
const fidgets = [
  // gazes at the sky, reading the weather
  K_(3.6, [[0, {}], [0.25, { rise: 0.1, reach: -0.06, hp: -0.5, hyaw: 0.3, blink: 0.3, fin: 0.6, surge: 0.5, lift: 0.6 }], [0.55, { rise: 0.1, reach: -0.06, hp: -0.5, hyaw: -0.3, blink: 1, fin: 0.8, surge: 1, lift: 0.8 }], [0.8, { rise: 0.05, hp: -0.2, surge: 0.4 }], [1, {}]]),
  // a slow figure-eight sway
  K_(3.4, [[0, { orbit: 0 }], [0.15, { orbit: 1.5, orbitR: 0.12, wave: 0.8, happy: 0.2 }], [0.5, { orbit: 6, orbitR: 0.14, wave: 1, blink: 0.5 }, 'lin'], [0.85, { orbit: 10.5, orbitR: 0.12, wave: 0.8 }, 'lin'], [1, { orbit: 12 }]]),
  // inspects the orbs on its tail
  K_(3.2, [[0, {}], [0.25, { hyaw: -1.0, sway: -0.16, rise: -0.15, hp: 0.4, lift: 1.3, lash: 0.5, surge: 0.4 }], [0.55, { hyaw: -1.0, sway: -0.18, rise: -0.18, hp: 0.4, hr: 0.2, lift: 1.4, lash: 0.6, surge: 1.1 }], [0.78, { hyaw: -0.6, sway: -0.1, rise: -0.08, hp: 0.2, lift: 1, happy: 1, surge: 0.5 }], [1, {}]]),
  // preens a wing
  K_(2.8, [[0, {}], [0.25, { hyaw: 0.9, hr: -0.35, hp: 0.15, sway: 0.06, fin: 1.2, blink: 0.6 }], [0.4, { hyaw: 0.95, hr: -0.4, hp: 0.25, sway: 0.06, fin: 1.2, blink: 1 }], [0.55, { hyaw: 0.9, hr: -0.3, hp: 0.1, sway: 0.06, fin: 1.2, blink: 1 }], [0.75, { flutter: 1, fin: 0.8, rise: 0.05 }], [1, {}]]),
];

export default dragon({
  id: 'dragonair', size: 0.97, height: 1.75, radius: 0.62, center: 0.82, bounds: [[-0.7, 0, -0.7], [0.7, 1.8, 0.7]],
  res: 0.0035, tris: 5000, blend: 0.04, aoReach: 0.08,
  base: { c: 0x5a9cf0, c2: 0x3f80e0 },
  colors: { white: { c: 0xfbfcff, c2: 0xd8e2f4 }, fin: { c: 0xffffff, c2: 0xcfd8ee }, vein: 0x98a6cc, orb: { c: 0x6a8cff, c2: 0x2a2cc0 } },
  shiny: { base: { c: 0xee8ad8, c2: 0xd86cc4 }, white: { c: 0xfffafd, c2: 0xf0dcea }, fin: { c: 0xffffff, c2: 0xeed6e6 }, vein: 0xd0a0c0, orb: { c: 0xffc860, c2: 0xd07010 } },
  shinyEyes: { color: 0x9a2a78, color2: 0xe070b8, color3: 0x2a0a28 },
  line: 0x1e2450, ao: 0x98a0e0, glow: 0x80b0ff, outline: 0x1e3478,
  shinyLook: { line: 0x4a1c44, ao: 0xd8a0d0, glow: 0xffb0e8, outline: 0x7a2c68 },
  maw, mouthAt: [0, -0.01, 0.25], mouthBone: 'head',
  build(s) {
    S.bones(s);
    s.bone('maw', 'head', [0, 0.04, 0.05]);
    s.both(() => { s.bone('finL', 'head', A3(FIN.at(0.0, 0))); s.bone('finTipL', 'finL', A3(FIN.at(0.05, 0.1))); });
    s.on('head');
    s.limb([0, -0.17, 0], [0, 0.0, 0], 0.07, 0.07);
    s.limb([0, -0.02, 0], [0, 0.12, 0.03], 0.07, 0.1, { k: 0.06 });
    s.ball([0, 0.135, 0.045], [0.11, 0.118, 0.125], { k: 0.06 });
    s.limb([0, 0.12, 0.09], [0, 0.055, 0.175], 0.098, 0.066, { k: 0.06 });
    s.ball([0, 0.048, 0.185], [0.074, 0.058, 0.064], { k: 0.04 });
    s.limb([0, 0.07, 0.08], [0, 0.03, 0.16], 0.06, 0.048, { k: 0.035 });
    EYE = spot(s, [0, 0.125, 0.085], [0.76, 0.05, 0.64], [0.62, 0.05, 0.78], 0.3);
    HORN = spot(s, [0, 0.14, 0.08], [0, 0.4, 0.92]);
    s.eyes({ at: [0, -9, 0], n: [0, 0, 1], depth: 0.01, color: 0x6a2a80, color2: 0xc070c8, color3: 0x1c0c28 });
    s.mouth({ at: [0, 0, 0.24], n: [0, 0, 1], none: true, inside: 0x9a3a58, tongue: 0xf59aa8 });
  },
  refine(m) {
    maw.cut(m);
    S.build(m);
    // horn
    const h = V(HORN.at);
    m.claw(h.clone().add(V(0, -0.005, -0.012)), [0, 0.2, 1], [0, 1, -0.3], 0.08, 0.027, { id: 3, w: 'head', hook: 0.18, pow: 0.9, seg: 8, nu: 12 });
    // orbs
    m.ball(CHIN, CHIN_R, { id: 4, w: mixW(one('head'), 0.6, S.skin(0.03), 0.4), nu: 18, seg: 12, line: 0.7 });
    for (const [u, r] of ORBS) m.ball(S.bind(u * S.len), r, { id: 4, w: S.boneAt(u), nu: 18, seg: 12, line: 0.7 });
    m.both(() => {
      const ang = (x, y) => Math.atan2(x - ROOT[0], y - ROOT[1]);
      m.fan(EDGE.us.length - 1, 9, finAt, {
        us: EDGE.us, id: 2, line: 0.8, rim: 0.3, sides: 0.08,
        place: (x, y, z) => FIN.at(x, y, z + 0.4 * y * y - 0.3 * x * x),
        thick: (u, v, x, y) => lerp(0.024, 0.009, smooth(0, 0.8, v)) + 0.005 * Math.cos(ang(x, y) * 14) * smooth(0.3, 0.7, v),
        w: (x, y, u, v) => two('finL', 'finTipL', smooth(0.3, 0.9, v)),
        ao: (u, v) => lerp(0.82, 1, smooth(0.2, 0.5, v)),
      });
      // the curl at the wing's root
      const pts = [];
      for (let i = 0; i <= 18; i++) { const t = i / 18, a = 1.3 - t * 5.6, r = lerp(0.062, 0.014, t ** 0.9); pts.push(FIN.at(0.035 + Math.cos(a) * r, 0.01 + Math.sin(a) * r, 0.018 + t * 0.012)); }
      m.ball(FIN.at(0.035, 0.01, 0.008), [0.06, 0.06, 0.026], { id: 5, w: 'finL', q: facing(FIN.Z), fx: () => [0, 0, 0], line: 0.7 });
      m.tube(pts, (t) => lerp(0.027, 0.016, t), { id: 5, w: 'finL', seg: 26, nu: 10, up: FIN.Z, flat: 0.75, cap0: 2, cap1: 2, line: 0.7, fx: (t, c, sn) => [t, sn, 1] });
    });
  },
  shade: () => ({
    body: `
if (part < 1.5) { ${serpentSkin(S, { edge: 1.35, start: 0.09, round: 0.35, end: 0.86, r: 0.12 })}
} else if (part < 2.5) {
  vec2 w = fx.xy - vec2(${f(ROOT[0])},${f(ROOT[1])}); float r = length(w), a = atan(w.x, w.y);
  col = mix(uPal2[2], uPal[2], smoothstep(.05,.2,r));
  float ln = 1.;
  ${[0.42, 0.72, 1.0].map((A, i) => `ln = min(ln, abs(a-${f(A)}+.5*(.25-r))*r - .0035*smoothstep(${f(0.08 + i * 0.01)},${f(0.2 - i * 0.02)},r));`).join(' ')}
  col = mix(col, uPal[3], dFill(ln)*.7*smoothstep(.07,.12,r));
  gSoft = .5; gGloss = .3;
} else if (part > 4.5) {
  col = fx.z > .5 ? mix(uPal2[2], uPal[2], smoothstep(-.2,.8,fx.y)) : mix(uPal2[2], uPal[3], .4);
  gSoft = .5; gGloss = .3;
} else if (part < 3.5) { col = mix(uPal2[2], uPal[2], fx.x); gGloss = 1.; gSoft = .4; }
else { col = uPal[4]; gOrb = 1.; }`,
    face: eye({ at: EYE.at, n: EYE.n, w: 0.03, h: 0.05, egg: 0.1, tilt: 0.2, ir: [1.25, 1.9], look: [0, 0.1], pupil: [0.6, 0.6], py: 0.15, gaze: [0.08, 0.06], glint: [0.25, 0.45, 0.36, 0.24], lash: 0.14, depth: 0.06, blush: [0.4, -2.2], emote: 1.15 }),
  }),
  rig(ctx) {
    const st = S.rig(ctx);
    st.halo = halos(ctx.shiny ? 0xffa040 : 0x5070ff); ctx.pivot.add(st.halo.mesh);
    st.flash = (v) => (st.halo.mesh.visible = v <= 1.5); st.dispose = () => st.halo.dispose();
    st.orbs = [[ctx.B.head, V(CHIN), CHIN_R], ...ORBS.map(([u, r]) => { const b = ctx.B[S.boneAt(u)]; return [b, V(S.bind(u * S.len)).sub(b.userData.bind), r]; })];
    st.op = V(); st.glowK = 0.3;
    return st;
  },
  pose: (ctx, st) => S.pose(ctx, st),
  post(ctx, st, dt) {
    const { u, t, o } = ctx;
    u.uFace.value.x = st.open;
    const want = (0.3 + 0.12 * Math.sin(t * 1.8) + st.energy * 0.9 + o.glow * 0.4) * (1 - clamp(o.down, 0, 1) * 0.9);
    st.glowK = dt > 0 ? damp(st.glowK, want, 8, dt) : want;
    u.uD.value.set(st.energy, clamp(st.k.fire, 0, 1), st.glowK, 0);
    st.orbs.forEach(([b, p, r], i) => {
      const k = st.glowK * (1 + 0.15 * Math.sin(t * 2.4 - i * 1.3));
      st.halo.set(i, st.op.copy(p).applyQuaternion(b.quaternion).add(b.position), r * (2.6 + k * 1.2), k * 0.9);
    });
  },
  anim: { plan: 'serpent', clips, fast, fidgets, battle: P_({ reach: 0.03, rise: 0.02, coil: 0.4, hp: 0.08, angry: 0.4, wave: 0.4, lift: 0.4, fin: 0.3, surge: 0.2 }), windup: P_(wind), strike: P_(lashP) },
});
