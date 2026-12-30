import * as THREE from 'three';
import { dojo, add, sub, mix, lerp, clamp, c01, smooth, norm, dirTo, frame, tube, lathe, slab, spline, TAU, f, field, eyes, mouth, mirror, rot, quat, pivotAbout, stepCycle, Reach, Hand, Lag, calmness, reachOf, anim, react, xf } from '../families/dojo.js';

// Hitmonchan: a boxer with a crown of prongs, oversized gloves and a pleated tunic.

const SH = [0.12, 0.585, 0.0], EL = [0.225, 0.46, 0.02], WR = [0.205, 0.54, 0.14];
const HIP = [0.055, 0.4, 0.0], KNEE = [0.075, 0.25, 0.035], ANK = [0.09, 0.09, 0.0];
const GD = dirTo(EL, WR);
// glove frame: +Z along the forearm, +Y toward the back of the hand, -X toward the thumb
const GF = frame(WR, GD, [0.7, 0.5, 0.4], 0.95);

// prongs: [angle from vertical, length from the crown's center, half width at the root, half width at the tip]
const PRONGS = [[-0.82, 0.27, 0.05, 0.024], [-0.42, 0.315, 0.056, 0.028], [0, 0.345, 0.06, 0.031], [0.42, 0.315, 0.056, 0.028], [0.82, 0.27, 0.05, 0.024]];
const prong = (a) => ({ d: norm([Math.sin(a), Math.cos(a), -0.12]), o: [Math.sin(a) * 0.02, 0.68, -0.012 - Math.abs(a) * 0.035] });

function build(S, def) {
  S.bone('hips', 'root', [0, 0.41, 0]);
  S.bone('spine', 'hips', [0, 0.46, 0]);
  S.bone('chest', 'spine', [0, 0.52, 0]);
  S.bone('head', 'chest', [0, 0.62, 0.005]);
  S.bone('skirt', 'hips', [0, 0.45, 0]);

  // torso
  S.on('hips');
  S.ball([0, 0.41, 0], [0.075, 0.05, 0.06], { color: 'cloth', group: 'limb' });
  S.limb([0, 0.43, 0], [0, 0.5, 0], 0.062, 0.07, { bone: 'spine', color: 'cloth', group: 'limb', k: 0.03 });
  S.with({ bone: 'chest', group: 'limb' }, () => {
    S.ball([0, 0.55, 0.008], [0.12, 0.082, 0.088], { color: 'cloth', k: 0.05 });
    S.ball([0, 0.585, 0], [0.125, 0.05, 0.07], { color: 'cloth', k: 0.04 });
    S.limb([0, 0.6, 0], [0, 0.66, 0.005], 0.042, 0.042, { bone2: 'head', k: 0.02 });
  });

  // head
  S.shell({ res: 0.004, tris: 3000, group: 'head' }, () => {
    S.on('head');
    S.ball([0, 0.775, 0.0], [0.125, 0.075, 0.092]);
    S.ball([0, 0.75, 0.015], [0.115, 0.09, 0.09], { k: 0.05 });
    S.limb([0, 0.77, 0.01], [0, 0.665, 0.035], 0.12, 0.042, { k: 0.04, flat: 0.8, up: [0, 0, 1] });
    S.ball([0, 0.668, 0.04], [0.048, 0.032, 0.042], { k: 0.04 });
    S.both(() => S.limb([0.105, 0.79, -0.005], [0.03, 0.665, 0.035], 0.04, 0.025, { k: 0.04 }));
    const F = field(S);
    for (const [a, L, w0] of PRONGS) {
      const { d, o } = prong(a);
      S.limb(add(o, d, 0.1), add(o, d, lerp(0.1, L, 0.4)), w0 * 1.0, w0 * 0.72, { k: 0.03, flat: 0.9, up: [0, 0, 1], group: 'prong' });
    }
    S.F = F;
  });

  S.both(() => {
    S.bone('padL', 'chest', [0.1, 0.6, 0]);
    S.bone('shL', 'chest', SH); S.bone('elL', 'shL', EL); S.bone('axL', 'elL', WR); S.bone('glL', 'axL', WR);
    S.bone('hipL', 'hips', HIP); S.bone('knL', 'hipL', KNEE); S.bone('ftL', 'knL', ANK);

    S.shell({ res: 0.004, tris: 700, group: 'limb', color: 'skin' }, () => {
      S.limb(SH, EL, 0.03, 0.026, { bone: 'shL' });
      S.ball(mix(SH, EL, 0.45), [0.032, 0.032, 0.045], { bone: 'shL', dir: dirTo(SH, EL), k: 0.02 });
      S.limb(EL, WR, 0.027, 0.03, { bone: 'elL', bone2: 'axL', k: 0.012 });
    });
    S.shell({ res: 0.004, tris: 1300, group: 'limb', color: 'glove' }, () => {
      S.on('glL');
      const o = { dir: GF.Z, up: GF.Y };
      S.limb(GF(0, 0, -0.005), GF(0, 0, 0.03), 0.045, 0.05, { k: 0.01 });
      S.ball(GF(0, 0.005, 0.085), [0.072, 0.066, 0.08], { ...o, k: 0.02 });
      S.ball(GF(0, -0.012, 0.115), [0.07, 0.06, 0.055], { ...o, k: 0.03 });
      S.tube([GF(-0.045, -0.02, 0.03), GF(-0.07, -0.03, 0.07), GF(-0.055, -0.04, 0.11)], [0.026, 0.028, 0.024], { k: 0.006 });
      S.carve(() => S.ring(GF(0, 0, 0.022), 0.056, 0.006, { dir: GF.Y, up: GF.Z }), 0.006);
    });
    S.shell({ res: 0.0045, tris: 1300, group: 'limb', floor: 0 }, () => {
      S.limb(HIP, KNEE, 0.042, 0.032, { bone: 'hipL' });
      S.limb(KNEE, ANK, 0.032, 0.028, { bone: 'knL', k: 0.015 });
      S.ball(add(mix(KNEE, ANK, 0.3), [0, 0, -0.008]), [0.035, 0.05, 0.035], { bone: 'knL', k: 0.03 });
      const [x, , z] = ANK, P = (a, b, c) => [x + a, b, z + c];
      S.with({ bone: 'ftL', color: 'cloth' }, () => {
        S.limb(P(0, 0.115, 0.008), P(0, 0.05, 0.005), 0.041, 0.044, { k: 0.006 });
        S.ball(P(0, 0.045, 0.04), [0.055, 0.048, 0.09], { k: 0.03 });
        S.ball(P(0.005, 0.042, 0.1), [0.055, 0.045, 0.052], { k: 0.03 });
      });
    });
  });

  const F = S.F;
  const E = eyes(S, F, {
    from: [0, 0.748, 0.0], dir: [0.5, -0.02, 1], front: 0.3, w: 0.045, h: 0.033, tilt: -0.3, line: 0.0042, lineLo: 0.7, depth: 0.06,
    color: 0x34466e, color2: 0x5c78a8, color3: 0x161a2c, anger: 0.35, closedW: 0.038, closedT: 0.0045, blushAt: [0.01, -0.045],
    shape: `shape = dQuad(e, vec2(-er.x * .9, -er.y * .55), vec2(er.x * .7, -er.y * .7), vec2(er.x, er.y * .95), vec2(-er.x * .85, -er.y * .05), er.y * .18);
      shape = fSmax(shape, cEll(e - vec2(0., er.y * .1), er * vec2(1.25, 1.25)), er.y * .25);`,
    fill: `vec2 ic = ip - vec2(-er.x * .42, -er.y * .1); vec2 ir = vec2(er.x * .36, er.y * .95);
      float id = cEll(ic, ir), gy = ic.y / ir.y;
      vec3 icol = mix(uIris2, uIris, smoothstep(-.8, -.1, gy)); icol = mix(icol, uIris3, smoothstep(0., .7, gy));
      ec = mix(ec, icol, cFill(id));
      ec = mix(ec, vec3(.01, .01, .02), cFill(cEll(ic, ir * vec2(.5, .6) * uEye2.w)));
      vec2 gp = vec2(ic.x * side, ic.y);
      gl = cFill(length(gp - vec2(ir.x * .3, ir.y * .3)) - ir.x * .32);`,
    extra: `col = mix(col, ink, cFill(fStroke(e, vec2(-er.x * 1.05, -er.y * .02), vec2(er.x * 1.1, er.y * 1.12), .003, .0045)) * vis);`,
  });
  const mAt = F.out([0, 0.69, 0.02], [0, -0.1, 1]);
  const M = mouth(S, {
    at: mAt, w: 0.04, open: 0.03, line: 0.003, lift: 0.25,
    coords: `m = vec2(p.x, p.y - ${f(mAt[1])}); gate = step(.03, p.z);`,
    curve: '-.016 * t * t * (1. - 2. * uEye.z) + .004',
    inner: `inner = mix(inner, vec3(.95, .93, .88), step(.78, v));`,
  });
  def.glslFace = M + E;
}

function parts(P) {
  // crown of flat-topped prongs
  for (const [a, L, w0, w1] of PRONGS) {
    const { d, o } = prong(a);
    const nrm = norm([-Math.sin(a) * 0.45, 0.14, 1]);
    const ts = [0, 0.25, 0.5, 0.75, 0.94, 0.985, 1];
    tube(P, (t) => add(o, d, lerp(0.1, L, t)), (t, an) => {
      const w = lerp(w0, w1, Math.pow(t, 0.9)), th = lerp(0.06, 0.024, Math.pow(t, 0.8));
      const k = t >= 1 ? 0 : t > 0.98 ? 0.8 : 1;
      const c = Math.abs(Math.cos(an)), sn = Math.abs(Math.sin(an)), e = 4;
      const sq = 1 / Math.pow(c ** e + sn ** e, 1 / e);
      return [w * sq * k, th * sq * k];
    }, { nu: 16, ts, up: nrm, w: 'head', part: 1, ao: (t) => 0.8 + 0.2 * smooth(0.2, 0.6, t) });
  }
  // shoulder flaps: thick curved pauldrons sweeping out over the arms
  P.both(() => {
    const spine = spline([[0.06, 0.61, 0], [0.13, 0.665, 0], [0.205, 0.68, 0], [0.265, 0.65, 0], [0.295, 0.595, 0]]);
    slab(P, 14, 10, (u, v) => {
      const a = lerp(-1.7, 1.7, u); // around the arm axis, 0 = top
      const ca = Math.cos(a), sa = Math.sin(a);
      const vv = v * (0.62 + 0.38 * ca);
      const c = spine(vv), tg = norm(sub(spine(Math.min(1, vv + 0.02)), spine(Math.max(0, vv - 0.02))));
      const up = [-tg[1], tg[0], 0];
      const R = lerp(0.055, 0.09, Math.sin(Math.min(1, v * 1.3) * 1.57)) * (1 - 0.3 * smooth(0.6, 1, v));
      return add(add(c, up, (ca - 1) * R), [0, 0, 1], sa * R * 1.05);
    }, (u, v) => lerp(0.03, 0.014, v), { w: (u, v) => (v < 0.3 ? [['chest', 1 - v / 0.3], ['padL', v / 0.3 + 1e-3]] : 'padL'), part: 1, inner: 0.55, ao: (u, v) => 0.85 + 0.15 * v });
  });
  // belt
  lathe(P, [[0.06, 0.445], [0.078, 0.448], [0.082, 0.464], [0.08, 0.482], [0.065, 0.486]], { nu: 20, nv: 6, zs: 0.85, w: [['hips', 0.5], ['spine', 0.5]], part: 3 });
  // pleated skirt
  const N = 11;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU;
    slab(P, 3, 4, (u, v) => {
      const span = (TAU / N) * lerp(1.0, 1.12, v);
      const a = a0 + (u - 0.5) * span;
      const r = lerp(0.075, 0.17, Math.pow(v, 0.75)) + (u - 0.5) * 0.04 * v + 0.004;
      const y = lerp(0.455, 0.35, v) + Math.sin(v * Math.PI) * 0.015 + (u - 0.5) * 0.012 * v;
      return [Math.sin(a) * r, y, Math.cos(a) * r * 0.88];
    }, 0.008, { w: (u, v) => (v < 0.5 ? [['hips', 1 - v * 2], ['skirt', v * 2 + 1e-3]] : 'skirt'), part: 2, flip: true, ext: (u, v) => [u, v, i / N], ao: (u, v) => 0.7 + 0.3 * v });
  }
}

const glsl = `{
  if (vExt.w > 2.5) { col = uPal[3]; gSheen = .4; }
  else if (vExt.w > 1.5) { col = fPal(1, p.y) * mix(.84, 1.04, vExt.x); col = mix(col, uLine, fLine(vExt.x * .09, .0025) * .4); }
  else if (vExt.w > .5) { col = fPal(0, p.y); gSheen = .3; }
  else {
    float cloth = cLayer(vP0.x), glove = cLayer(vP0.y);
    if (p.y > .4 && p.y < .7 && glove < .5 && vAux.y < .5 && vP0.w > .5) {
      // scooped neckline and armholes of the tank top
      float neck = cEll(vec2(p.x, p.y - .625), vec2(.07, p.z > 0. ? .055 : .035));
      float hole = cEll(vec2(q.x - .14, p.y - .6), vec2(.045, .07));
      float top = -min(neck, hole);
      col = mix(fPal(0, p.y), fPal(1, p.y), fFill(top));
      col = mix(col, uLine, fLine(top, .0022) * .5);
    }
    gSpec = glove * .35; gSheen = mix(.3, 1., glove);
  }
}`;

// ---------- animation ----------
const CH = { guard: 'aux', cheer: 'aux2', wide: 'flap', low: 'fold', free: 'jaw' };

const crouch = { hy: -0.05, lean: 0.2, hp: 0.1, sq: 0.06, guard: 0.7, angry: 0.6 };
const wind = { hz: -0.05, hy: -0.03, twist: -0.6, lean: -0.1, hyaw: 0.5, fwR: -1, fwL: 0.3, angry: 1 };
const jab = { hz: 0.1, hy: -0.03, twist: 0.6, lean: 0.25, hyaw: -0.55, hp: -0.15, fwR: 1.1, fwL: -0.4, angry: 1, mouth: 0.8, fzL: 0.1, fzR: -0.06 };
const inhale = { hz: -0.05, hy: -0.05, lean: -0.2, hp: -0.1, fw: -1, angry: 1, glow: 0.4, sq: 0.05 };
const exhale = { hz: 0.08, hy: -0.05, lean: 0.25, hp: -0.2, fw: 1.1, angry: 1, mouth: 1, glow: 0.6, shake: 0.5, fzL: 0.1, fzR: -0.08 };
const hit = { z: -0.08, hz: -0.04, lean: -0.4, hp: -0.3, hr: 0.2, sq: 0.06, wide: 0.8, up: 0.3, hurt: 1, mouth: 0.8 };
const land = { hy: -0.05, sq: 0.08, cheer: 0.4, happy: 1, mouth: 0.6, blush: 1 };
const cheer = { y: 0.16, sq: -0.06, lean: -0.15, hp: -0.2, cheer: 1, happy: 1, mouth: 1, blush: 1, fy: 0.06 };
const ko = { down: 1, blink: 1, mouth: 0.4, wide: 1, low: 0.4, free: 1, hr: 0.3 };
const guard = { hy: -0.06, lean: 0.2, hp: 0.15, guard: 1, angry: 1, sq: 0.04 };
const victory = { lean: -0.15, hp: -0.15, cheer: 1, angry: 0.8, mouth: 1, shake: 0.4 };

const A = anim(CH, {
  cadence: 13, energy: 1.3, squash: 0.6,
  battle: { hy: -0.035, lean: 0.12, hp: -0.1, twist: -0.3, hyaw: 0.3, fzL: 0.08, fzR: -0.08, guard: 0.35, fwL: 0.15, angry: 0.5 },
  windup: wind, strike: jab,
  clips: {
    intro: [1.4, [[0, { ...crouch, sq: 0.14, blink: 1 }], [0.12, crouch], [0.26, { y: 0.16, sq: -0.06, cheer: 0.6, fy: 0.06, angry: 0.6 }, 'out'], [0.38, { ...crouch, angry: 1 }, 'in'], [0.48, { ...jab, hz: 0.05 }, 'snap'], [0.58, { ...mirror(jab), hz: 0.05 }, 'snap'], [0.7, victory, 'back'], [0.85, victory], [1, {}]]],
    attack: [0.85, [[0, {}], [0.22, wind, 'out'], [0.34, jab, 'snap'], [0.46, { ...mirror(wind), hz: 0.06 }], [0.58, { ...mirror(jab), hz: 0.13, fzL: 0.1, fzR: -0.06 }, 'snap'], [0.76, { ...mirror(jab), hz: 0.1, fzL: 0.1, fzR: -0.06, mouth: 0.4 }], [1, {}]]],
    shoot: react.shoot(inhale, exhale),
    charge: react.charge({ ...crouch, hy: -0.06, fw: -0.8, guard: 0.2, angry: 1 }, { ...crouch, hy: -0.08, fw: -1, guard: 0.2, lean: 0.05, hp: -0.1, angry: 1, mouth: 0.6, fx: 0.03 }),
    hit: react.hit(hit, { hz: -0.02, hy: -0.03, lean: 0.12, angry: 0.8, guard: 0.6 }),
    faint: react.faint(hit, ko),
    guard: react.guard(guard),
    happy: react.happy(land, cheer),
    taunt: [1.3, [[0, {}], [0.18, { lean: -0.15, hp: -0.2, fwL: 0.7, upL: 0.2, angry: 0.6, mouth: 0.5 }, 'back'], [0.32, { lean: -0.15, hp: -0.2, fwL: 0.4, upL: 0.6, angry: 0.6, mouth: 0.6 }], [0.46, { lean: -0.15, hp: -0.2, fwL: 0.7, upL: 0.2, angry: 0.6, mouth: 0.5 }], [0.6, { lean: -0.15, hp: -0.2, fwL: 0.4, upL: 0.6, angry: 0.6, mouth: 0.6 }], [0.8, { guard: 0.6, angry: 0.8 }], [1, {}]]],
  },
  fidgets: [
    [1.8, [[0, {}], [0.15, { guard: 0.6, angry: 0.8, hy: -0.03 }], [0.27, { ...jab, hz: 0.04, mouth: 0 }, 'snap'], [0.4, { guard: 0.6, angry: 0.8, hy: -0.03 }], [0.52, { ...mirror(jab), hz: 0.04, mouth: 0 }, 'snap'], [0.64, { guard: 0.6, angry: 0.8, hy: -0.03 }], [0.76, { ...jab, hz: 0.05, mouth: 0 }, 'snap'], [1, {}]]],
    // bob and weave
    [2.0, [[0, {}], [0.2, { hx: 0.06, hy: -0.06, side: -0.25, guard: 0.8, angry: 0.6 }], [0.4, { hy: -0.09, lean: 0.25, guard: 0.8, angry: 0.6 }], [0.6, { hx: -0.06, hy: -0.06, side: 0.25, guard: 0.8, angry: 0.6 }], [0.8, { hy: -0.03, guard: 0.6, angry: 0.6 }], [1, {}]]],
    [2.4, [[0, {}], [0.2, { hyaw: 0.7, hr: 0.1 }], [0.45, { hyaw: 0.7, hr: 0.1 }], [0.65, { hyaw: -0.6, hr: -0.1 }], [0.85, { hyaw: -0.6, hr: -0.1 }], [1, {}]]],
  ],
});

const POSE = {
  rest: { at: WR, r: [0, 0, 0] },
  guard: { at: [0.085, 0.62, 0.17], r: [-0.4, 0, 0.3], align: 0.5 },
  cheer: { at: [0.33, 0.78, 0.04], r: [-0.6, 0, -0.3], align: 0.7 },
  wide: { at: [0.34, 0.6, 0.04], align: 0.8 },
  low: { at: [0.2, 0.38, 0.06], align: 0.8 },
  fwd: { at: [0.07, 0.6, 0.38], r: [0.95, 0, 0.9], aim: 1, align: 0.6 },
  back: { at: [0.2, 0.5, 0.04], r: [0.6, 0, 0.5], align: 0.5 },
};

function rig(ctx) {
  const { B } = ctx;
  const sides = ['L', 'R'].map((s, i) => ({
    s, i, sg: i ? -1 : 1, pad: B['pad' + s],
    hand: new Hand(new Reach(ctx, 'sh' + s, 'el' + s, 'gl' + s, [0.7, -1, -0.3], { mid: ['ax' + s], stretch: 1.35 }), B.chest, POSE.rest),
    leg: new Reach(ctx, 'hip' + s, 'kn' + s, 'ft' + s, [0.3, 0, 1], { follow: 0.6 }),
  }));
  const lag = new Lag(120, 9), calm = calmness();
  const t3 = new THREE.Vector3(), h3 = new THREE.Vector3(), k3 = new THREE.Vector3(), q = new THREE.Quaternion(), hq = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  return (c) => {
    const { o, t, mv, bat, gait } = c;
    const dn = c01(o.down), live = 1 - dn, free = c01(o.jaw), cm = calm(c) * live, idle = cm * (1 - mv) * (1 - bat);
    const [lx, ly, lz] = lag.step(o, c.dt);
    const bounce = Math.abs(Math.sin(t * (4 + bat * 2.5))) * (0.01 + 0.014 * bat) * cm * (1 - mv);
    const walk = Math.sin(gait) * mv;
    const r = B.hips.userData.rest;
    B.hips.position.set(r.x + o.hx + Math.sin(t * 2) * 0.012 * cm, r.y + o.hy - 0.012 - bounce - 0.02 * mv + Math.abs(Math.cos(gait)) * 0.02 * mv, r.z + o.hz);
    const tw = o.twist - 0.2 * idle + walk * 0.1;
    rot(B.hips, 1, o.lean * 0.3, tw * 0.35, o.side * 0.3);
    rot(B.spine, 1, o.lean * 0.4, tw * 0.35, o.side * 0.35);
    rot(B.chest, 1, o.lean * 0.4, tw * 0.4, o.side * 0.35);
    rot(B.head, 1, clamp(o.hp * 0.8, -0.35, 0.35) - lz * 0.2, clamp(o.hyaw * 0.9, -0.9, 0.9) + 0.2 * idle, o.hr * 0.8);
    B.skirt.scale.set(1 + clamp(ly, -0.3, 0.3) * 0.3 + c01(o.y * 4) * 0.08, 1, 1 + clamp(ly, -0.3, 0.3) * 0.3 + c01(o.y * 4) * 0.08);
    rot(B.skirt, 1, -lz * 0.25 - o.lean * 0.2, 0, lx * 0.25);

    for (const S of sides) {
      const { s, sg, i, hand, leg } = S;
      hand.reset().to(POSE.guard, o.aux).to(POSE.cheer, o.aux2).to(POSE.wide, o.flap).to(POSE.low, o.fold);
      const fw = reachOf(c, s);
      if (fw > 0) hand.to(POSE.fwd, fw); else hand.to(POSE.back, -fw);
      const ph = t * (4 + bat * 2) + i * Math.PI;
      hand.move(0, o['up' + s] * 0.1 + Math.sin(ph) * 0.012 * cm + ly * 0.06 - mv * 0.05, Math.cos(ph) * 0.01 * cm - walk * sg * 0.07 + (i ? -0.02 : 0.03) * idle);
      hand.R.up.position.z += c01(fw) * 0.04;
      hand.apply();
      const raise = clamp((hand.at[1] - WR[1]) * 4, -0.6, 1);
      rot(S.pad, sg, 0, -c01(fw) * 0.35, raise * 0.45);

      const [st, lf] = stepCycle(gait + i * Math.PI, 0.55);
      const fy = Math.max(0, o['fy' + s]);
      t3.copy(leg.bind); t3.x += sg * o.fx; t3.y += fy + lf * 0.07 * mv; t3.z += o['fz' + s] + st * 0.12 * mv + sg * 0.04 * (1 - mv) * (1 - bat);
      quat(q, sg, lf * 0.3 * mv + fy * 3, 0.2, 0);
      if (free > 0) { xf(leg.up, h3, hq); k3.set(sg * 0.1, -0.3, 0.03).applyQuaternion(hq).add(h3); t3.lerp(k3, free); q.slerp(quat(q2, sg, 0.5, 0.2, 0).premultiply(hq), free); }
      leg.solve(t3, q);
    }
    if (dn > 0) { pivotAbout(c, [0, 0.5, 0], -dn * 1.4, 0, dn * 0.12); c.pivot.position.y -= dn * 0.3; }
  };
}

export default dojo({
  id: 'hitmonchan', size: 1.7, height: 1.0, radius: 0.3, center: 0.5, mouthBone: 'chest', mouthAt: [0, 0.6, 0.35],
  res: 0.005, tris: 2200, skinSoft: 0.02, aoReach: 0.08, faceGroups: ['head'],
  base: { c: 0xd2a878, c2: 0xbc9064, lo: 0.1, hi: 0.95 },
  colors: { cloth: { c: 0xcbbfe0, c2: 0xb4a6cc, lo: 0, hi: 0.6 }, glove: { c: 0xe8402e, spec: 0.35 }, belt: 0x34303a, skin: 0xd2a878 },
  shiny: { base: { c: 0x8cc464, c2: 0x70a84c }, glove: { c: 0x2e86d8, c2: 0x2e86d8 }, cloth: { c: 0xb0d8f0, c2: 0x90bce0 } },
  line: 0x3a2418, lineCol: [0x5a3c28, 0x3c4a26], ao: 0xd8bcc8, glow: 0xffa050,
  glsl, build, parts, anim: A, rig,
});
