// Beedrill: a hovering wasp with twin drill arms, a banded abdomen and buzzing wings.
import * as THREE from 'three';
import { creature } from '../kit/index.js';
import { add, mix, norm, controls, Spring, state, turn, turnAxis, place, ground, stinger, alongMark, rod, makeWings, reach, limb, f, v3, polyFn, EYE_LIB, clamp, damp, smooth, lerp } from '../families/weedle.js';

const HEAD = [0, 0.69, 0.12], HR = [0.165, 0.145, 0.145];
const THX = [0, 0.52, 0.02];
// abdomen spine from waist to stinger root, laid on an arc around ARC
const ARC = [0, 0.29, 0.12], AR = 0.3;
const arc = (a) => [0, ARC[1] + Math.cos(a) * AR, ARC[2] - Math.sin(a) * AR];
const A0 = 0.62, A1 = 2.25;
const AB = [0, 0.25, 0.5, 0.75, 1].map((u) => arc(lerp(A0, A1, u)));
const ABR = [0.03, 0.125, 0.145, 0.11, 0.045];
const TAIL_D = norm([0, -Math.sin(A1 + 0.2), -Math.cos(A1 + 0.2)]), TAIL_A = add(AB[4], TAIL_D, -0.03), TAIL_B = add(AB[4], TAIL_D, 0.16);
const SH = [0.07, 0.55, 0.06], EL = [0.24, 0.46, 0.06], WR = [0.23, 0.49, 0.2];
const DR_D = norm([-0.05, 0.1, 1]), DR_A = add(WR, DR_D, -0.08), DR_B = add(WR, DR_D, 0.34);
const HIP = [0.045, 0.46, 0.07], KNEE = [0.13, 0.37, 0.15], ANK = [0.12, 0.24, 0.12], TOE = [0.11, 0.19, 0.16];
const ANT = [add(HEAD, [0.035, 0.12, 0.05]), add(HEAD, [0.065, 0.21, 0.1]), add(HEAD, [0.15, 0.25, 0.21])];
const HOVER = 0.32;

const K = controls(['jab*', 'lift*', 'spread*', 'cross', 'curl', 'sway', 'buzz', 'droop', 'ant', 'legs', 'aim']);
const cl = K.clip;

// ---------- clips ----------
const wind = { z: -0.1, y: 0.03, tilt: -0.2, twist: -0.5, hyaw: 0.4, jabR: -1, jabL: 0.4, liftR: 0.3, spreadR: 0.3, curl: -0.3, angry: 1, buzz: 0.6, ant: -0.5 };
const jabR = { z: 0.16, tilt: 0.3, twist: 0.5, hyaw: -0.4, hp: -0.2, jabR: 1.3, jabL: -0.6, aim: 1, curl: -0.4, angry: 1, buzz: 1, ant: -1 };
const jabL = { ...jabR, twist: -0.5, hyaw: 0.4, jabR: -0.6, jabL: 1.3 };
const both = { z: 0.14, tilt: 0.3, hp: -0.2, jab: 1.2, aim: 1, curl: -0.4, angry: 1, buzz: 1, ant: -1 };
const coil = { z: -0.08, y: 0.06, tilt: -0.25, curl: 0.5, spread: 0.6, lift: 0.3, jab: -0.4, angry: 0.8, glow: 0.5, buzz: 0.6, legs: 1 };
const sting = { z: 0.1, y: 0.1, tilt: -0.3, hp: 0.28, curl: 0.85, spread: 1, lift: 0.2, jab: -0.5, angry: 1, glow: 0.8, shake: 0.5, buzz: 1, legs: 1, ant: -0.6 };
const ouch = { z: -0.12, tilt: -0.35, roll: 0.15, hp: -0.3, hr: 0.2, spread: 0.8, lift: 0.5, jab: -0.3, hurt: 1, ant: -1, curl: -0.3, legs: -0.5 };
const brace = { y: -0.04, tilt: 0.05, hp: 0.1, cross: 1, curl: 0.5, angry: 0.9, legs: 1, ant: -0.6 };
const ko = { down: 1, blink: 1, droop: 1, spread: 1.2, lift: -0.2, curl: -0.2, ant: -1, hp: 0.2, legs: -0.3 };
const joy = { happy: 1, blush: 1, buzz: 1, lift: 0.8, spread: 0.9, ant: 1, legs: 0.5 };
const flare = { y: 0.06, tilt: -0.15, hp: -0.15, spread: 1, lift: 0.7, jab: 0.2, curl: 0.5, angry: 1, buzz: 1, ant: 0.8, legs: 0.6 };

const clips = {
  intro: cl(1.3, [[0, { ...brace, y: -0.1, blink: 1, droop: 0.6 }], [0.15, { ...brace, y: -0.1 }], [0.35, { ...flare, y: 0.12 }, 'back'],
    [0.55, { ...flare, shake: 0.6, glow: 0.4 }], [0.7, { ...both, z: 0.06, y: 0.04 }, 'snap'], [0.85, { ...both, z: 0.04, y: 0.03 }], [1, {}]]),
  // Twineedle: right, then left
  attack: cl(0.8, [[0, {}], [0.25, wind, 'out'], [0.4, jabR, 'snap'], [0.5, { ...jabR, z: 0.14 }], [0.62, jabL, 'snap'], [0.78, { ...jabL, z: 0.12 }], [1, {}]]),
  // swings the abdomen under and fires from the tail stinger
  shoot: cl(1.0, [[0, {}], [0.28, coil, 'out'], [0.4, sting, 'snap'], [0.78, { ...sting, z: 0.07, shake: 0.3 }], [1, {}]]),
  charge: cl(1.1, [[0, {}], [0.25, { ...coil, jab: -0.8, spread: 0.3, glow: 0.4, shake: 0.4, angry: 1 }, 'out'], [0.85, { ...coil, jab: -1, spread: 0.4, glow: 1, shake: 1, angry: 1, buzz: 1 }], [1, { ...coil, jab: -0.8, glow: 0.6 }]]),
  hit: cl(0.6, [[0, ouch], [0.2, { ...ouch, y: -0.04 }, 'out'], [0.55, { z: -0.03, tilt: 0.1, angry: 0.7, blink: 0.3 }], [1, {}]], { scaled: true }),
  faint: cl(1.1, [[0, ouch], [0.25, { ...ouch, hurt: 0.6, blink: 0.5, droop: 0.5, spin: 0.4 }, 'out'], [0.45, { down: 0.3, blink: 0.8, droop: 0.8, spin: 0.8, lift: 0.3, spread: 0.5 }], [0.75, { ...ko, spin: 1 }, 'in'], [0.85, { ...ko, spin: 1, y: 0.04 }, 'out'], [1, { ...ko, spin: 1 }]], { hold: true }),
  guard: cl(0.9, [[0, {}], [0.2, { ...brace, glow: 0.4 }, 'back'], [0.75, brace], [1, {}]]),
  happy: cl(1.4, [[0, {}], [0.12, { ...joy, y: -0.05, lift: 0.2 }, 'out'], [0.3, { ...joy, y: 0.14, roll: 0.2, sway: 0.6 }, 'out'], [0.46, { ...joy, y: 0, lift: 0.4 }, 'in'],
    [0.64, { ...joy, y: 0.14, roll: -0.2, sway: -0.6 }, 'out'], [0.8, { ...joy, y: 0, lift: 0.4 }, 'in'], [1, {}]]),
  // clacks its drills together
  taunt: cl(1.2, [[0, {}], [0.2, { ...flare, y: 0.03 }, 'back'], [0.35, { cross: 0.7, aim: 0.5, jab: 0.5, angry: 0.8, buzz: 0.8, tilt: 0.1 }, 'snap'], [0.5, { ...flare, y: 0.03, spread: 0.6 }],
    [0.65, { cross: 0.7, aim: 0.5, jab: 0.5, angry: 0.8, buzz: 0.8, tilt: 0.1 }, 'snap'], [0.82, { jab: 0.3, angry: 0.6 }], [1, {}]]),
};
const fast = {
  attack: cl(0.6, [[0, wind], [0.25, jabR, 'snap'], [0.38, { ...jabR, z: 0.14 }], [0.52, jabL, 'snap'], [0.72, { ...jabL, z: 0.12 }], [1, {}]]),
  shoot: cl(0.8, [[0, coil], [0.15, sting, 'snap'], [0.7, { ...sting, z: 0.07, shake: 0.3 }], [1, {}]]),
};
const fidgets = [
  // inspects a drill
  cl(2.6, [[0, {}], [0.25, { liftL: 0.6, jabL: 0.3, cross: 0.25, hyaw: 0.5, hp: 0.25, hr: 0.15 }], [0.5, { liftL: 0.7, jabL: 0.4, cross: 0.25, hyaw: 0.5, hp: 0.2, hr: 0.2, ant: 0.8 }], [0.75, { liftL: 0.6, jabL: 0.3, hyaw: 0.45, hp: 0.25 }], [1, {}]]),
  // darts left and right
  cl(1.8, [[0, {}], [0.2, { x: 0.18, roll: -0.25, buzz: 1, hyaw: 0.4 }, 'out'], [0.4, { x: 0.18, buzz: 0.5, hyaw: 0.4 }], [0.6, { x: -0.15, roll: 0.25, buzz: 1, hyaw: -0.4 }, 'out'], [0.8, { x: -0.15, hyaw: -0.3 }], [1, {}]]),
  // shadowboxes
  cl(1.4, [[0, {}], [0.2, { jabR: 1, aim: 1, twist: 0.3, angry: 0.8 }, 'snap'], [0.4, { jabL: 1, aim: 1, twist: -0.3, angry: 0.8 }, 'snap'], [0.6, { jabR: 1, aim: 1, twist: 0.3, angry: 0.8 }, 'snap'], [0.8, { angry: 0.5 }], [1, {}]]),
];

function pose(ctx) {
  const { B, o, t, dt, mv, bat, pivot } = ctx;
  const s = state(ctx, () => ({ c: {}, T: new THREE.Vector3(), D: new THREE.Vector3(), X: new THREE.Vector3(),
    arms: Object.fromEntries([['L', 1], ['R', -1]].map(([sd, sg]) => [sd, limb(B['sh' + sd], B['el' + sd], B['dr' + sd], [DR_D[0] * sg, DR_D[1], DR_D[2]], [sg, -0.6, -0.3])])), sw: new Spring(60, 6, 0.6), swX: new Spring(60, 6, 0.6), an: new Spring(140, 7, 0.8), ph: Math.random() * 6, dx: 0, dz: 0, tx: 0, tz: 0, dart: 1 }));
  const c = K.read(o, s.c), dn = clamp(o.down, 0, 1), live = 1 - dn;

  // small darting shifts while hovering
  if ((s.dart -= dt) < 0) { s.dart = lerp(2.2, 0.9, bat) + Math.random(); const r = 0.03 + bat * 0.05; s.tx = (Math.random() - 0.5) * 2 * r; s.tz = (Math.random() - 0.5) * r; }
  const calm = live * (1 - mv) * (ctx.clip && ctx.clip !== 'fidget' ? 0.2 : 1);
  s.dx = damp(s.dx, s.tx * calm, 7, dt); s.dz = damp(s.dz, s.tz * calm, 7, dt);

  const drive = o.z + o.tilt * 0.4 + mv * 0.5 + s.dz * 3, driveX = o.x + s.dx * 3 + o.roll * 0.3;
  const lag = s.sw.step(drive, dt) - drive, lagX = s.swX.step(driveX, dt) - driveX;
  const lagA = s.an.step(o.y * 4 + drive, dt) - (o.y * 4 + drive);

  const bob = Math.sin(t * 3.2) * 0.025 + Math.sin(t * 5.3) * 0.006;
  const sh = o.shake * 0.005;
  const tilt = o.tilt + mv * 0.4 + bat * 0.08 + Math.sin(t * 3.2 + 1) * 0.03 * live - dn * 1.2;
  const roll = o.roll + Math.sin(t * 1.3) * 0.04 * live - (s.tx * calm - s.dx) * 2 + dn * 0.5;
  pivot.scale.set(1, 1, 1);
  place(pivot, THX, o.x + s.dx + Math.sin(t * 71) * sh, HOVER * (1 - dn) + o.y + bob * live + Math.sin(t * 83) * sh * 0.5, o.z + s.dz, tilt, o.spin, roll);

  B.core.rotation.set(0, 0, 0);
  turn(B.core, o.lean * 0.3, o.twist * 0.6, o.side * 0.4);
  turn(B.head, o.hp - mv * 0.3 - bat * 0.06 + lag * 0.2, o.hyaw * 0.8, o.hr);

  // abdomen swings like a pendulum; curl brings the stinger forward
  const curl = c.curl + bat * 0.15 + Math.sin(t * 3.2 - 1) * 0.04 * live;
  for (let i = 0; i < 3; i++) {
    const w = [0.55, 0.4, 0.35][i];
    turn(B['ab' + i], -curl * w + (mv * 0.12 - lag * 0.5) * (i ? 0.6 : 1), 0, (c.sway * 0.25 + lagX * 0.6 + Math.sin(t * 1.7 - i) * 0.03 * live) * (i ? 0.7 : 1));
  }

  for (const [sd, sg] of [['L', 1], ['R', -1]]) {
    const jab = c['jab' + sd] + Math.sin(t * 6 + sg * 1.5) * 0.12 * bat * live, lift = c['lift' + sd], spr = c['spread' + sd];
    // drill placement: guard stance, thrust, raise, open wide, or cross in front of the face
    const L = s.arms[sd], T = s.T, D = s.D, idle = Math.sin(t * 3.2 + sg + 0.8) * 0.012 * live;
    const cr = clamp(c.cross, 0, 1.2), aim = clamp(c.aim, 0, 1);
    T.set(WR[0] + spr * 0.07 + Math.max(lift, 0) * 0.05 - Math.max(jab, 0) * 0.07 + Math.min(jab, 0) * -0.03, WR[1] + lift * 0.14 + idle + Math.min(jab, 0) * -0.03, WR[2] + jab * 0.13 - spr * 0.05 - mv * 0.03);
    D.set(DR_D[0] + spr * 0.9 + Math.max(lift, 0) * 0.3 - o.twist * 0.6 * aim, DR_D[1] + lift * 1.1 + (tilt + 0.1) * aim * 0.9 + mv * 0.3 * (1 - aim) - dn * 0.3, DR_D[2] - Math.max(lift, 0) * 0.3 - dn * 0.9);
    if (cr > 0) {
      T.lerp(s.X.set(0.13, 0.44, sg > 0 ? 0.36 : 0.27), Math.min(cr, 1));
      D.normalize().lerp(s.X.set(-0.8, 0.55, sg > 0 ? 0.12 : 0.05), Math.min(cr, 1));
    }
    T.x *= sg; D.x *= sg;
    reach(L, T, D);

    // legs dangle and trail
    const lg = c.legs + Math.sin(t * 2.4 + sg) * 0.08 * live;
    turn(B['th' + sd], -lg * 0.5 + mv * 0.5 - lag * 0.8 + curl * -0.2, 0, sg * (0.05 + Math.max(0, -c.legs) * 0.4 + Math.max(0, c.curl) * 0.4));
    turn(B['kn' + sd], lg * 0.7 + mv * 0.2 - lag * 0.5, 0, 0);

    // antennae
    const tw = Math.max(0, Math.sin(t * 1.9 + sg * 2)) ** 20 * Math.sin(t * 30) * 0.15 * live;
    turn(B['an' + sd], -c.ant * 0.35 + lagA * 0.6 + tw + mv * -0.2, 0, -sg * c.ant * 0.15);
    turn(B['at' + sd], -c.ant * 0.3 + lagA * 0.6 + tw, 0, 0);
  }

  // wings buzz around the body's long axis
  const W = ctx.wings, droop = clamp(Math.max(c.droop, dn), 0, 1);
  s.ph += dt * (38 + c.buzz * 14 + mv * 8) * (1 - droop * 0.8);
  if (W) {
    W.u.x = (1 - droop) * (0.5 + c.buzz * 0.5); W.u.y = Math.max(0, o.glow) * 0.5;
    for (const w of W.wings) {
      const beat = (Math.sin(s.ph + w.ph) * (0.4 + c.buzz * 0.12) + 0.05) * (1 - droop);
      turnAxis(w.b, [0, 0.9, 0.45], w.sg * (beat + droop * 0.5));
      turn(w.b, 0, 0, -w.sg * droop * 0.5);
    }
  }
  ground(ctx, smooth(0.7, 1, dn) * (o.y > 0.005 ? 0 : 1), W?.probes);
}

function attach(ctx) {
  const list = [];
  for (const [sd, sg] of [['L', 1], ['R', -1]]) {
    list.push({ bone: 'w0' + sd, sg, key: 'fore', len: 0.52, wid: 0.23, sweep: 0.08, dir: [0.75, 0.62, -0.3], up: [-0.5, 0.6, 0.5], ph: 0 });
    list.push({ bone: 'w1' + sd, sg, key: 'hind', len: 0.36, wid: 0.17, sweep: 0.1, dir: [0.9, 0.1, -0.42], up: [-0.1, 0.9, 0.4], ph: 0.9 });
  }
  ctx.wings = makeWings(ctx, list, ctx.shiny ? 0xd8f8ff : 0xf4f8ff, ctx.shiny ? 0x3a7a90 : 0x7a7488);
  return ctx.wings;
}

// Position along the abdomen, 0 at the waist and 1 at the stinger.
const spine = `vec2 ar = vec2(${f(ARC[2])}-p.z, p.y-${f(ARC[1])}); float along = (atan(ar.x, ar.y)-${f(A0)})/${f(A1 - A0)}; float dors = length(ar)-${f(AR)};`;

// Eye in face-chart units: x outward around the head, y up.
const EYE = [[-0.06, -0.028, 1], [-0.03, 0.008], [0.02, 0.045], [0.065, 0.065, 1], [0.09, 0.025], [0.082, -0.025], [0.042, -0.06], [-0.015, -0.058]];

export default creature({
  id: 'beedrill', size: 1.8 / (1.0 + HOVER), height: 1.0, hover: HOVER, radius: 0.36, center: 0.5, res: 0.005, tris: 2000, skinSoft: 0.03, aoReach: 0.08,
  base: { c: 0xffd23a, c2: 0xf2a92a, lo: 0.1, hi: 0.8, spec: 0.1 },
  colors: { sting: { c: 0xf6f4f8, spec: 0.35 }, dark: { c: 0x3a3040, spec: 0.12 }, along: 0x000000, deep: 0xd88a20, abd: { c: 0xffd23a, c2: 0xf2a92a, lo: 0.1, hi: 0.8, spec: 0.1 } },
  shiny: { base: { c: 0x6ee07a, c2: 0x3cb86a }, abd: { c: 0x6ee07a, c2: 0x3cb86a }, sting: 0xffe6a0, dark: 0x2a3a78, deep: 0x2e8a50 },
  shinyEyes: { color: 0x2f7cf0, color2: 0x8ad0ff, color3: 0x1a2c8a },
  line: 0x2a1810, ao: 0xd0a088, glow: 0xd090ff, shade: { shade: 0xffe8d8 },
  mouthAt: TAIL_B, mouthBone: 'ab2',
  glslHead: EYE_LIB + polyFn('sdEye', EYE, 5),
  glsl: /* glsl */`
  float sk = cLayer(vP0.x), dk = cLayer(vP0.y);
  if (sk > .5) {
    float h = vP0.z;
    col = mix(vec3(.6,.6,.74), uPal[1], smoothstep(.0, .45, h));
    gSpec = uMat[1].x;
    gGlow = uFace.z * smoothstep(.45, 1., h) * .9; col = mix(col, uGlowC, gGlow*.6);
  } else if (vP1.x < .5) {
    ${spine}
    // two bold bands, each dipping to a point down the back
    float chev = (1.-smoothstep(0., .09, abs(p.x))) * smoothstep(-.04, .08, dors) * .035;
    float a = along - chev;
    float b = min(abs(a - .4) - .075, abs(a - .7) - .07);
    b = min(b, along - .08);
    float k = cFill(b*.5);
    col = mix(col, uPal[4], (1.-smoothstep(0., .05, b))*.25);
    col = mix(col, uPal[2], k); gSpec = mix(gSpec, uMat[2].x, k);
  } else if (dk < .5 && vAux.y < .5) {
    vec3 d = p - ${v3(THX)};
    col = mix(col, uPal[4], smoothstep(.02, -.1, d.y)*.4);
  }`,
  glslFace: /* glsl */`{
    vec3 d = q - ${v3(HEAD)};
    vec2 fc = vec2(atan(d.x, d.z+1e-5)*.15, d.y);
    // small pointed mouth
    float mo = cSeg(fc, vec2(0., -.1), vec2(.022, -.112)) - .003;
    col = mix(col, uLine, cFill(mo)*.75*step(0., d.z));
    vec2 e = fc - vec2(.1, .005);
    if (length(e) < .16 && d.z > -.1) {
      float blink=uEye.x, angry=uEye.y, happy=uEye.z, hurt=uEye.w, wide=uEye2.z;
      float alt = smoothstep(.35,.6,max(happy,hurt));
      vec2 ee = e / (1.+wide*.1);
      float shape = sdEye(ee);
      float top = mix(.1, -.02, blink) + ee.x*.55 - angry*(.018 - ee.x*.2)*(1.-blink);
      float bot = mix(-.08, -.015, blink) + angry*.008;
      float vis = (1.-alt)*(1.-smoothstep(.85,.97,blink));
      float ap = max(shape, max(ee.y-top, bot-ee.y));
      float ins = cFill(ap)*vis;
      vec3 ec = mix(uIris2, uIris, smoothstep(-.05, -.005, ee.y - ee.x*.3));
      ec = mix(ec, uIris3, smoothstep(.0, .05, ee.y - ee.x*.3));
      ec = mix(ec, uIris3*.6, smoothstep(-.012, -.002, shape)*.7);
      // faint compound-eye sheen
      vec2 hx = ee*160.; hx.x += mod(floor(hx.y),2.)*.5; float cell = length(fract(hx)-.5);
      ec *= 1. - .06*smoothstep(.3,.5,cell)*(1.-smoothstep(.3,.8,fwidth(hx.x)));
      vec2 g = cRot(-.55)*(ee - vec2(.03 + uEye2.x*side*.006, .015 - angry*.012));
      float gl = max(cFill(cEll(g, vec2(.022,.009))), cFill(length(ee-vec2(-.01,-.036))-.005));
      ec = mix(ec, vec3(1.), gl);
      col = mix(col, uLine*.5, cFill(ap-.005)*vis);
      col = mix(col, ec, ins); gEye = ins*.8; gGlint = gl*ins;
      float shut = smoothstep(.8,.95,blink)*(1.-alt);
      float mk = cFill(wShut(cRot(-.45)*(e-vec2(.015,-.015)), .055, .006))*shut;
      mk = max(mk, cFill(wArc(e-vec2(.015,-.01), .038, .008))*smoothstep(.35,.6,happy));
      mk = max(mk, cFill(wChev(e-vec2(.015,-.01), .042, .008))*smoothstep(.35,.6,hurt));
      col = mix(col, uLine*.5, mk);
    }
  }`,
  build(S) {
    S.bone('core', 'root', THX);
    S.ball(THX, [0.105, 0.11, 0.105], { group: 'trunk' });
    S.ball(add(THX, [0, 0.03, -0.03]), [0.095, 0.085, 0.09], { group: 'trunk', k: 0.03 });

    // abdomen
    S.bone('ab0', 'core', AB[0]); S.bone('ab1', 'ab0', mix(AB[1], AB[2], 0.5)); S.bone('ab2', 'ab1', mix(AB[2], AB[3], 0.6));
    S.shell({ res: 0.005, tris: 6000, color: 'abd', group: 'trunk' }, () => {
      const n = 16, rad = (u) => { const x = Math.min(3.999, u * 4), i = Math.floor(x); return lerp(ABR[i], ABR[i + 1], x - i); };
      for (let i = 0; i <= n; i++) {
        const u = i / n, a = lerp(A0, A1, u), r = rad(u) * (1 + 0.035 * Math.cos(u * Math.PI * 2 / 0.3 + 0.6));
        S.ball(arc(a), [r, r, r * 0.8], { dir: [0, -Math.sin(a), -Math.cos(a)], up: [0, 0, 1], bone: u < 0.37 ? 'ab0' : u < 0.65 ? 'ab1' : 'ab2', k: 0.04 });
      }
    });
    stinger(S, TAIL_A, TAIL_B, 0.045, { bone: 'ab2', nu: 16, seg: 10, ...alongMark('along') });

    // head
    S.bone('head', 'core', [0, 0.61, 0.06]);
    S.shell({ res: 0.004, tris: 4500 }, () => {
      S.ball(HEAD, HR);
      S.limb(add(HEAD, [0, -0.04, 0.03]), add(HEAD, [0, -0.15, 0.08]), 0.11, 0.025, { k: 0.05 });
      // raised eye domes
      S.both(() => S.ball(add(HEAD, [0.095, -0.005, 0.06]), [0.075, 0.075, 0.08], { k: 0.035 }));
    });
    rod(S, [0, 0.58, 0.05], add(HEAD, [0, -0.06, -0.03]), 0.03, 0.03, { color: 'dark', bone: 'head' });

    S.both(() => {
      S.bone('anL', 'head', ANT[0]); S.bone('atL', 'anL', ANT[1]);
      rod(S, ANT[0], ANT[1], 0.009, 0.008, { color: 'dark', bone: 'anL' });
      rod(S, ANT[1], ANT[2], 0.008, 0.009, { color: 'dark', bone: 'atL' });
      S.gem(ANT[2], 0.0095, { color: 'dark', bone: 'atL', nu: 8, seg: 6 });

      S.bone('shL', 'core', SH); S.bone('elL', 'shL', EL); S.bone('drL', 'elL', WR);
      rod(S, SH, EL, 0.02, 0.017, { color: 'dark', bone: 'shL' });
      rod(S, EL, WR, 0.017, 0.02, { color: 'dark', bone: 'elL' });
      stinger(S, DR_A, DR_B, 0.08, { bone: 'drL', cap: 0.15, bulge: 0.1, nu: 24, seg: 20, ...alongMark('along') });

      S.bone('thL', 'core', HIP); S.bone('knL', 'thL', KNEE);
      rod(S, HIP, KNEE, 0.019, 0.015, { color: 'dark', bone: 'thL' });
      rod(S, KNEE, ANK, 0.015, 0.011, { color: 'dark', bone: 'knL' });
      rod(S, ANK, TOE, 0.011, 0.005, { color: 'dark', bone: 'knL' });

      S.bone('w0L', 'core', add(THX, [0.05, 0.06, -0.07]));
      S.bone('w1L', 'core', add(THX, [0.05, 0.02, -0.08]));
    });
    // palette hook for the custom eyes
    S.eyes({ at: [0, -5, 0], n: [0, 0, 1], w: 0.01, h: 0.01, color: 0xe8283a, color2: 0xff8a70, color3: 0x8a0c28 });
  },
  attach,
  anim: {
    plan: 'flyer', cadence: 8, energy: 0.5,
    battle: K.stance({ jab: 0.25, aim: 0.6, angry: 0.6, buzz: 0.4, lift: 0.15 }),
    windup: K.stance({ ...wind, twist: 0, hyaw: 0, jabR: -1, jabL: -1, liftR: 0.2, liftL: 0.2, spreadR: 0.2, spreadL: 0.2 }),
    strike: K.stance(both),
    clips, fast, fidgets, pose,
  },
});
