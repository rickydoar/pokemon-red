import { dojo, add, mix, lerp, clamp, c01, smooth, norm, dirTo, gauss, frame, tube, blob, lathe, slab, keys, chainW, bez, spline, TAU, field, eyes, mirror, rot, Reach, Hand, Lag, calmness, reachOf, anim, react } from '../families/dojo.js';

// Jynx: a swaying singer in a long red gown, framed by a curtain of blonde hair.

const HC = [0, 0.72, 0.0];
const SH = [0.14, 0.52, 0.0], EL = [0.29, 0.43, 0.04], WR = [0.41, 0.51, 0.12];
const AD = dirTo(EL, WR);
// hand frame: +Z along the fingers, +Y out of the palm, +X toward the thumb side
const HD = norm([0.75, 0.6, 0.25]);
const HF = frame(WR, HD, [-0.2, 0.1, 1]);
const LIP = [0, 0.705, 0.165];

// Hair on the +X side. u runs from the face edge (0) to the middle of the back (1);
// v runs from the center part (0) over the crown and down to the tips (1).
const around = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r * 0.96 - 0.012];
const DOME = { y: 0.74, r: 0.25, h: 0.25 };
const fallR = (y) => DOME.r + 0.01 * Math.sin(clamp((DOME.y - y) / 0.28, 0, 1) * Math.PI) - 0.04 * smooth(0.52, 0.33, y);
const edgeA = (y) => lerp(0.62, 0.95, smooth(0.95, 0.72, y)) - 0.3 * smooth(0.6, 0.36, y);
const NLOCK = 7, TIPS = [0.0, 0.035, 0.012, 0.045, 0.02, 0.05, 0.03];

/** Point on the hair surface for lock coordinate u (0..1) at flow v (0..1), ending at height `tip`. */
function hairAt(u, v, tip, extra = 0) {
  const split = 0.4;
  // over the dome: leave the part line sideways, then turn toward the lock's final angle
  const z0 = lerp(0.74, -0.99, c01(u)); // position along the part, in dome units
  const aEnd = lerp(edgeA(DOME.y), Math.PI, u);
  if (v <= split) {
    const s = v / split;
    // direction on the unit dome
    const sy = Math.sqrt(1 - z0 * z0);
    const ex = Math.sin(aEnd), ez = Math.cos(aEnd);
    // quadratic path through a control point out to the side
    const front = 1 - smooth(0, 0.4, u);
    const cx = lerp(0.8, 0.15, u) * (1 - 0.2 * front), cy = 0.95 + 0.2 * front, cz = lerp(z0, ez, 0.5) * 1.15;
    const w0 = (1 - s) ** 2, w1 = 2 * s * (1 - s), w2 = s * s;
    const d = norm([cx * w1 + ex * w2, sy * w0 + cy * w1, z0 * w0 + cz * w1 + ez * w2]);
    const dip = lerp(0.03, 0.012, u) * (1 - smooth(0, 0.35, s));
    const puff = 0.018 * Math.sin(s * Math.PI) * (1 - u * 0.6);
    const R = DOME.r + extra + puff, H = DOME.h + extra + puff - dip;
    return [d[0] * R, DOME.y + d[1] * H, d[2] * R * 0.96 - 0.012];
  }
  const y = lerp(DOME.y, tip, (v - split) / (1 - split));
  return around(lerp(edgeA(y), Math.PI, u), fallR(y) + extra, y);
}

function build(S, def) {
  S.bone('hem', 'root', [0, 0, 0]);
  S.bone('skirt', 'hem', [0, 0.18, 0]);
  S.bone('waist', 'skirt', [0, 0.38, 0]);
  S.bone('chest', 'waist', [0, 0.46, 0]);
  S.bone('head', 'chest', [0, 0.6, 0]);
  S.bone('lip', 'head', LIP);

  // body and head form one dome
  S.ball([0, 0.52, 0], [0.175, 0.13, 0.15], { bone: 'chest', group: 'torso' });
  S.limb([0, 0.54, 0], [0, 0.66, 0], 0.17, 0.175, { bone: 'chest', bone2: 'head', k: 0.05, flat: 0.88, up: [0, 0, 1], group: 'torso' });
  S.ball(HC, [0.185, 0.18, 0.165], { bone: 'head', k: 0.06 });
  S.both(() => S.ball([0.085, 0.515, 0.085], [0.085, 0.065, 0.058], { bone: 'chest', k: 0.07, group: 'torso' }));
  const F = field(S);
  S.F = F;

  S.both(() => {
    S.bone('shL', 'chest', SH); S.bone('elL', 'shL', EL); S.bone('handL', 'elL', WR);
    S.shell({ res: 0.0038, tris: 1200, group: 'limb', color: 'skin' }, () => {
      S.on('handL');
      S.limb(HF(0, 0, -0.02), HF(0, 0, 0.03), 0.03, 0.04, { k: 0.01 });
      S.ball(HF(0, 0, 0.055), [0.058, 0.026, 0.055], { dir: HF.Z, up: HF.Y, k: 0.015 });
      const fing = [[-1.25, 0.07, 0.03], [-0.55, 0.085, 0.04], [-0.12, 0.095, 0.045], [0.32, 0.09, 0.043], [0.75, 0.075, 0.038]];
      for (const [a, L, r] of fing) {
        const dx = -Math.sin(a), dz = Math.cos(a);
        const b = [dx * r, 0, 0.055 + dz * r];
        S.tube([HF(...b), HF(b[0] + dx * L * 0.55, 0.004, b[2] + dz * L * 0.55), HF(b[0] + dx * L, 0.012, b[2] + dz * L)], [0.02, 0.018, 0.017], { k: 0.012 });
      }
    });
  });
  S.bone('hair0', 'head', [0, 0.8, -0.02]); S.bone('hair1', 'hair0', [0, 0.58, -0.02]);

  def.glslFace = eyes(S, F, {
    from: [0, 0.79, 0], dir: [0.42, 0.02, 1], front: 0.3, w: 0.03, h: 0.036, tilt: -0.15, line: 0.0045, lineLo: 1, depth: 0.06,
    color: 0x201020, color2: 0x201020, color3: 0x100810, anger: 0.7, closedW: 0.03, closedT: 0.005, blushAt: [0.035, -0.06],
    shape: 'shape = cEll(e, er);',
    fill: `ec = mix(uWhite, uWhite * vec3(.8, .78, .9), smoothstep(er.y * .3, er.y, e.y) * .5);
      ec = mix(ec, uIris, cFill(cEll(ip - vec2(-er.x * .12, 0.), vec2(er.x * .2, er.y * .2) * uEye2.w)));`,
  });
  S.mouth({ at: LIP, n: [0, 0, 1], none: true, inside: 0x6a1a2a });
}

function parts(P, S) {
  // ---- gown ----
  const gownW = (t, a, p) => chainW(['hem', 'skirt', 'waist'], [0, 0.2, 0.38], p[1], 0.1);
  const prof = [[0.0, 0.0], [0.32, 0.0], [0.41, 0.01], [0.405, 0.035], [0.33, 0.09], [0.25, 0.18], [0.2, 0.28], [0.172, 0.38], [0.158, 0.47]];
  const fold = (a) => Math.sin(a * 8 + 0.4) * 0.65 + Math.sin(a * 5 + 1.3) * 0.35;
  lathe(P, prof, {
    nu: 64, nv: 15, zs: 0.88, w: gownW, part: 1,
    mod: (a, t, r, y) => {
      const k = smooth(0.42, 0.02, y) * smooth(0.05, 0.2, t);
      const sa = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      const panel = 1 - smooth(0.15, 0.25, sa);
      const fl = fold(a) * smooth(0.2, 0.5, sa);
      return [r * (1 + fl * 0.11 * k + panel * 0.07 * smooth(0.1, 0.25, t) + 0.1 * k * Math.abs(Math.sin(a))), y + Math.max(0, fl) * 0.025 * k];
    },
    ext: (u, t, a, p) => [Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), p[1], fold(a)],
    ao: (t, a, p) => 0.8 + 0.2 * smooth(0.0, 0.25, p[1]) - 0.12 * Math.max(0, -fold(a)) * smooth(0.4, 0.1, p[1]),
  });
  // flared folds at the sides of the gown
  P.both(() => {
    for (const [a, y0, r0, r1, y1, w] of [[1.4, 0.37, 0.13, 0.4, 0.17, 0.13], [1.9, 0.32, 0.14, 0.43, 0.11, 0.13]]) {
      const d = [Math.sin(a), 0, Math.cos(a) * 0.88];
      const P3 = (r, y) => [d[0] * r, y, d[2] * r];
      tube(P, bez(P3(r0, y0), P3(lerp(r0, r1, 0.45), lerp(y0, y1, 0.9)), P3(r1, y1)), (t) => { const r = w * Math.pow(1 - t, 0.75) * lerp(0.6, 1, smooth(0, 0.35, t)); return [r, r * 0.3]; }, { up: [d[0] * 0.8, 1, d[2] * 0.8], nu: 10, nv: 8, w: gownW, part: 1, ext: (u, t) => [1.5, 0.2, 0.2 + t * 0.5], ao: (t) => 0.75 + 0.25 * t });
    }
  });

  // ---- hair ----
  const hairW = (y) => chainW(['head', 'hair0', 'hair1'], [0, 0.2, 0.42], 1 - y, 0.1);
  const hairN = (p) => norm([p[0], Math.max(0, p[1] - DOME.y), p[2] + 0.012]);
  // smooth under-layer
  blob(P, [0, 0.76, -0.1], [0.2, 0.19, 0.14], { w: 'head', part: 2, nu: 14, nv: 8, ext: () => [0, 0.5, 0], ao: () => 0.7 });
  P.both(() => {
    slab(P, 14, 10, (u, v) => hairAt(lerp(0.06, 1, u), v, 0.47, -0.015), (u, v) => lerp(0.045, 0.025, smooth(0.2, 0.6, v)), {
      flip: true, w: (u, v, p) => hairW(p[1]), part: 2, inner: 0.6, ext: (u, v) => [0, v, 0], ao: () => 0.75,
    });
    for (let i = 0; i < NLOCK; i++) {
      const uc = (i + 0.5) / NLOCK, tip = 0.39 - TIPS[i] * 1.3, lift = (i % 2 ? 0.004 : 0.012) + (i === 0 ? 0.006 : 0);
      const half = 0.5 / NLOCK * 1.45;
      P.grid(i === 0 ? 10 : 8, i === 0 ? 20 : 16, (q, t) => {
        const an = q * TAU, cs = Math.cos(an), sn = Math.sin(an);
        const pr = t < 0.72 ? 1 : Math.pow(Math.max(0, (1 - t) / 0.28), 0.8);
        const uu = uc + cs * half * pr;
        const grow = smooth(0, 0.2, t), th = 0.03 * Math.min(1, pr * 1.5) * lerp(0.4, 1, grow);
        const c = hairAt(clamp(uu, -0.04, 1.03), t, tip, lerp(-0.02, lift, grow) + sn * th);
        return { p: c, n: hairN(c), nb: 0.45, w: hairW(c[1]), ext: [cs, t, i + 1, 2], ao: sn < 0 ? 0.7 : 0.85 + 0.15 * smooth(0, 0.15, t) };
      }, { wrap: true });
    }
  });

  // ---- lips ----
  const lipAt = S.F.out([0, LIP[1], 0], [0, 0, 1], -0.004);
  P.grid(24, 10, (u, v) => {
    const a = u * TAU, b = lerp(-1.2, Math.PI + 0.6, v);
    const rx = 0.024, ry = 0.036, th = 0.021;
    const dip = 0.006 * gauss(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2)), 0.25);
    const cx = Math.cos(a), cy = Math.sin(a);
    const rr = Math.cos(b) * th;
    const p = [lipAt[0] + cx * (rx + rr), lipAt[1] + cy * (ry + rr) - dip * (cy > 0 ? 1 : 0), lipAt[2] + Math.sin(b) * th * 0.9 - Math.abs(cx) * 0.004];
    return { p, w: 'lip', ext: [Math.cos(b), v, 0, 3], ao: 0.8 + 0.2 * smooth(-1, 0.5, Math.cos(b)) };
  }, { wrap: true });
  blob(P, add(lipAt, [0, 0, 0.004]), [0.018, 0.03, 0.012], { w: 'lip', part: 4, nu: 12, nv: 8 });

  // ---- arms ----
  P.both(() => {
    const path = spline([SH, mix(SH, EL, 0.5), EL, mix(EL, WR, 0.5), add(WR, AD, 0.01)]);
    tube(P, path, (t) => keys([0.04, 0.042, 0.048, 0.058, 0.068, 0.07, 0.06, 0.035], t), {
      nu: 12, nv: 14, up: [0, 1, 0], part: 5, w: (t) => chainW(['shL', 'elL'], [0, 0.5], t, 0.18), ao: (t) => 0.75 + 0.25 * smooth(0.2, 0.6, t),
    });
  });
}

const glsl = `{
  if (vExt.w > 4.5) { col = mix(uPal2[4], uPal[4], smoothstep(.3, .8, vExt.y)); }
  else if (vExt.w > 3.5) { col = uMouth; gIn = .8; }
  else if (vExt.w > 2.5) { col = mix(uPal2[5], uPal[5], smoothstep(-.8, .6, vExt.x)); gSpec = .3; gSheen = .8; }
  else if (vExt.w > 1.5) {
    col = fPal(2, p.y);
    float ac = abs(vExt.x);
    float strand = sin(vExt.x * 8. + vExt.z * 2.) * .5 + .5;
    col *= .965 + .04 * strand;
    float shine = (1. - smoothstep(0., .05, abs(vExt.y - .3 - .02 * strand))) * (1. - smoothstep(.2, .85, ac)) * step(.5, vExt.z);
    col = mix(col, vec3(1., .98, .9), shine * .32);
    col = mix(col, uPal2[2] * .8, smoothstep(.65, 1., ac) * smoothstep(.05, .4, vExt.y) * .5);
    gSheen = .8;
  } else if (vExt.w > .5) {
    col = fPal(1, p.y);
    float sa = abs(vExt.x);
    float edge = (sa - .2) * mix(.37, .17, smoothstep(0., .4, p.y));
    col *= mix(1.06, 1., fFill(edge));
    col = mix(col, uPal2[1] * .45, fLine(edge, .003) * .7 * step(sa, 1.4));
    col *= .94 + .08 * vExt.z;
  } else if (vP1.y > .5) {
    // gold band with two red panels
    float x = atan(q.x, p.z + 1e-5) * .16;
    float arch = .02 * cos(clamp((x - .1) / .1, -1., 1.) * 1.57) - .02 * smoothstep(.2, .3, x);
    float top = .59 + arch, bot = .445 - arch * .6;
    float band = max(p.y - top, bot - p.y);
    float gown = p.y - bot;
    col = mix(col, fPal(1, p.y), fFill(gown));
    vec3 gold = mix(uPal2[3], uPal[3], smoothstep(.43, .6, p.y));
    float panel = cEll(vec2(x - .115, p.y - .517), vec2(.092, .058));
    vec3 bc = mix(gold, mix(uPal2[1], uPal[1] * 1.08, smoothstep(.46, .57, p.y)), fFill(panel));
    float inB = fFill(band);
    col = mix(col, bc, inB);
    gSpec = inB * .12; gSheen = inB * .5;
    col = mix(col, uLine, fLine(band, .0025) * .5);
  }
}`;

// ---------- animation ----------
const CH = { guard: 'aux', cheer: 'aux2', wide: 'flap', low: 'fold', kiss: 'tLift', sway: 'wag' };

const wind = { lean: -0.2, twist: -0.5, hyaw: 0.4, fwR: -1, upR: 0.4, angry: 1, sq: 0.05 };
const strike = { hz: 0.08, lean: 0.3, twist: 0.5, hyaw: -0.4, hp: -0.15, fwR: 1.1, fwL: -0.5, angry: 1, mouth: 1, sq: -0.05 };
const inhale = { lean: -0.2, hp: -0.15, wide: 1, up: 0.5, fw: -0.4, glow: 0.3, sq: 0.04, angry: 0.4 };
const exhale = { hz: 0.06, lean: 0.2, hp: -0.15, fw: 1, mouth: 1.2, glow: 0.5, shake: 0.4, angry: 0.8, sq: -0.04 };
const hit = { z: -0.07, lean: -0.35, hp: -0.25, hr: 0.2, sq: 0.08, wide: 1, up: 0.5, hurt: 1, mouth: 1 };
const land = { sq: 0.1, low: 0.4, happy: 1, mouth: 0.6, blush: 1, sway: 1 };
const cheer = { y: 0.12, sq: -0.08, lean: -0.1, hp: -0.15, cheer: 1, happy: 1, mouth: 1, blush: 1, sway: 1.5 };
const ko = { down: 1, blink: 1, mouth: 0.3, low: 0.3, wide: 1, hr: 0.3, hp: 0.3, lean: 0.1 };
const guard = { sq: 0.08, lean: 0.15, hp: 0.15, guard: 1, angry: 0.8, blink: 0.2 };
const pose = { side: 0.2, hr: -0.15, cheer: 0.5, wide: 0.6, mouth: 0.8, sway: 1 };

const A = anim(CH, {
  cadence: 8, energy: 0.8, squash: 0.7,
  battle: { lean: 0.06, up: 0.2, fw: 0.15, angry: 0.35, sway: 0.5 },
  windup: wind, strike,
  clips: {
    intro: [1.4, [[0, { sq: 0.18, low: 1, blink: 1, spin: -3 }], [0.3, { y: 0.08, sq: -0.06, wide: 1, spin: 0 }, 'out'], [0.42, { sq: 0.08, low: 0.3 }, 'in'], [0.58, pose, 'back'], [0.72, mirror(pose)], [0.85, pose], [1, {}]]],
    attack: [0.8, [[0, {}], [0.28, wind, 'out'], [0.44, strike, 'snap'], [0.68, { ...strike, hz: 0.06, mouth: 0.5 }], [1, {}]]],
    shoot: react.shoot(inhale, exhale),
    charge: react.charge({ sq: 0.06, hp: 0.15, kiss: 0.7, guard: 0.3, angry: 0.8, blink: 0.4 }, { sq: -0.04, hp: -0.15, cheer: 0.6, wide: 0.5, angry: 1, mouth: 0.8 }),
    hit: react.hit(hit, { lean: 0.1, hp: 0.1, angry: 0.7 }),
    faint: react.faint(hit, ko),
    guard: react.guard(guard),
    happy: react.happy(land, { ...cheer, side: 0.15 }, { ...cheer, side: -0.15, hr: -0.2 }),
    taunt: [1.4, [[0, {}], [0.2, { ...pose, kiss: 0.6 }, 'back'], [0.4, mirror(pose)], [0.6, pose], [0.8, mirror(pose)], [1, {}]]],
  },
  fidgets: [
    // rhythmic sway
    [3.0, [[0, {}], [0.15, { side: 0.25, hr: -0.2, sway: 1, happy: 1, mouth: 0.5 }], [0.35, { side: -0.25, hr: 0.2, sway: 1, happy: 1, mouth: 0.5 }], [0.55, { side: 0.25, hr: -0.2, sway: 1, happy: 1, mouth: 0.5 }], [0.75, { side: -0.25, hr: 0.2, sway: 1, happy: 1, mouth: 0.5 }], [1, {}]]],
    // blown kiss
    [2.2, [[0, {}], [0.3, { kiss: 1, hp: 0.1, hr: 0.15, blush: 1 }], [0.5, { kiss: 1, hp: 0.1, hr: 0.15, blush: 1 }], [0.62, { fwR: 0.9, wide: 0.3, mouth: 0.8, happy: 1, blush: 1, lean: -0.1 }, 'out'], [0.85, { fwR: 0.8, wide: 0.4, happy: 1, blush: 1 }], [1, {}]]],
    [2.4, [[0, {}], [0.2, { hyaw: 0.6, hr: 0.15 }], [0.45, { hyaw: 0.6, hr: 0.15 }], [0.65, { hyaw: -0.5, hr: -0.1 }], [0.85, { hyaw: -0.5, hr: -0.1 }], [1, {}]]],
  ],
});

const POSE = {
  rest: { at: WR },
  guard: { at: [0.2, 0.6, 0.3], r: [0, -0.2, 0.8] },
  cheer: { at: [0.42, 0.72, 0.08], r: [0, 0, 0.6] },
  wide: { at: [0.47, 0.55, 0.05], r: [0, 0, -0.3] },
  low: { at: [0.36, 0.36, 0.12], r: [0, 0, -1.1] },
  fwd: { at: [0.22, 0.58, 0.36], r: [0, -0.3, 0.6], aim: 1 },
  back: { at: [0.36, 0.52, -0.12], r: [0, 0.6, 0] },
  kiss: { at: [0.17, 0.6, 0.3], r: [0, -0.4, 1.2] },
};

function rig(ctx) {
  const { B } = ctx;
  const sides = ['L', 'R'].map((s, i) => ({
    s, i,
    hand: new Hand(new Reach(ctx, 'sh' + s, 'el' + s, 'hand' + s, [0.3, -1, -0.6], { swing: true }), B.chest, POSE.rest),
  }));
  const lag = new Lag(70, 7), calm = calmness();
  let ph = 0;
  return (c) => {
    const { o, t, dt, mv } = c;
    const dn = c01(o.down), live = 1 - dn, cm = calm(c) * live;
    const [lx, ly, lz] = lag.step(o, dt);
    ph += dt * (2.2 + o.wag * 2.5 + mv * 3);
    const sw = Math.sin(ph) * (0.05 * cm + 0.06 * o.wag + 0.06 * mv) * live;
    const lean = o.lean * 0.8 + mv * 0.12, side = o.side + sw;
    B.hem.position.z += o.hz * 0.5;
    B.skirt.position.z += o.hz * 0.3;
    // fainting: the body sinks into the gown and slumps over
    B.waist.position.y -= dn * 0.1;
    B.skirt.position.y -= dn * 0.04;
    rot(B.skirt, 1, lean * 0.35, o.twist * 0.3, side * 0.5 + o.hx * 2);
    rot(B.waist, 1, lean * 0.35 + dn * 0.2, o.twist * 0.35, side * 0.2 + dn * 0.18);
    rot(B.chest, 1, lean * 0.3 + dn * 0.15, o.twist * 0.35, -side * 0.3 + dn * 0.12);
    rot(B.head, 1, clamp(o.hp * 0.6, -0.25, 0.25), clamp(o.hyaw * 0.6, -0.6, 0.6), o.hr * 0.6 - side * 0.2);
    const m = clamp(o.mouth, 0, 1.3);
    B.lip.scale.set(1 + m * 0.25, 1 + m * 0.18, 1 + m * 0.4);

    const flare = c01(o.aux2) * 0.08 + clamp(-ly, 0, 0.5) * 0.15 + c01(o.glow) * 0.08;
    for (const S of sides) {
      const { s, i, hand } = S;
      hand.reset().to(POSE.guard, o.aux).to(POSE.cheer, o.aux2).to(POSE.wide, o.flap).to(POSE.low, o.fold);
      if (i) hand.to(POSE.kiss, o.tLift); else hand.to(POSE.low, o.tLift * 0.5);
      const fw = reachOf(c, s);
      if (fw > 0) hand.to(POSE.fwd, fw); else hand.to(POSE.back, -fw);
      const w = Math.sin(ph + i * Math.PI);
      hand.move(0, o['up' + s] * 0.1 + w * (0.015 * cm + 0.02 * o.wag + 0.02 * mv) + ly * 0.06, Math.cos(ph * 0.5 + i) * 0.01 * cm + w * 0.04 * mv);
      hand.r[2] += w * 0.12 * cm;
      hand.R.up.position.z += c01(Math.max(fw, o.aux, i ? o.tLift : 0)) * 0.06;
      hand.apply();
    }
    rot(B.hair0, 1, -lean * 0.35 + lz * 0.2 + mv * 0.06, 0, lx * 0.2 - side * 0.25);
    rot(B.hair1, 1, lz * 0.25 + mv * 0.05 + Math.sin(t * 1.5) * 0.012 * live, 0, lx * 0.25 - side * 0.3);
    B.hair1.scale.set(1 + flare, 1, 1 + flare);
  };
}

export default dojo({
  id: 'jynx', size: 1.65, height: 1.0, radius: 0.4, center: 0.5, mouthBone: 'head', mouthAt: [0, 0.7, 0.25],
  res: 0.005, tris: 2600, skinSoft: 0.04, aoReach: 0.1, faceGroups: ['body'],
  base: { c: 0x8e4cb0, c2: 0x7a3e9c, lo: 0.4, hi: 0.9 },
  colors: {
    gown: { c: 0xd8383a, c2: 0xb82a34, lo: 0, hi: 0.45 },
    hair: { c: 0xf6e6a0, c2: 0xe0c478, lo: 0.35, hi: 0.95 },
    gold: { c: 0xf6cc40, c2: 0xdca428 },
    cuff: { c: 0xf6f4f6, c2: 0xdcd8e4 },
    lip: { c: 0xf4a8bc, c2: 0xd8809a },
    skin: 0x8e4cb0,
  },
  shiny: {
    base: { c: 0xa878c8, c2: 0x9464b4 },
    gown: { c: 0xd8509c, c2: 0xb83c84 },
    hair: { c: 0xf4f0e4, c2: 0xd8d0c4 },
    lip: { c: 0xf8c0d4, c2: 0xe09cb8 },
  },
  line: 0x2a1030, lineCol: [0x4a1c3a, 0x4a1c40], ao: 0xd0b0d0, glow: 0x90e0ff,
  glsl, build, parts, anim: A, rig,
});
