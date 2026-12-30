import * as THREE from 'three';
import { dojo, reskin, len, add, sub, mix, lerp, clamp, c01, smooth, dirTo, frame, tube, coil, field, eyes, mirror, rot, quat, pivotAbout, stepCycle, Reach, Hand, Lag, calmness, reachOf, anim, react, xf } from '../families/dojo.js';

// Hitmonlee: a headless kicker whose coiled limbs stretch like springs.

const SH = [0.16, 0.785, 0.0], EL = [0.32, 0.68, 0.04], WR = [0.34, 0.73, 0.22];
const HIP = [0.08, 0.58, 0.0], KNEE = [0.14, 0.44, 0.04], ANK = [0.165, 0.105, 0.0];

const HF = frame(WR, dirTo(EL, WR), [0, 1, 0], 1.15);

function build(S, def) {
  S.bone('hips', 'root', [0, 0.64, 0]);
  S.ball([0, 0.81, 0], [0.185, 0.195, 0.175]);
  S.limb([0, 0.79, 0], [0, 0.6, 0], 0.18, 0.1, { k: 0.08 });
  S.ball([0, 0.61, 0], [0.11, 0.07, 0.1], { k: 0.07 });
  S.both(() => S.ball(add(HIP, [-0.004, 0.004, 0]), 0.088, { k: 0.08 }));
  const F = field(S);
  S.F = F;

  S.both(() => {
    S.bone('shL', 'hips', SH); S.bone('elL', 'shL', EL); S.bone('axL', 'elL', WR); S.bone('handL', 'axL', WR);
    S.bone('hipL', 'hips', HIP); S.bone('knL', 'hipL', KNEE); S.bone('lxL', 'knL', ANK); S.bone('ftL', 'lxL', ANK);

    // shoulders grow out of the body
    S.ball([0.15, 0.79, 0.0], [0.075, 0.07, 0.072], { bone: 'hips', k: 0.04 });
    S.limb(mix(SH, EL, 0.2), EL, 0.07, 0.042, { bone: 'shL', k: 0.035, group: 'limb' });

    S.shell({ res: 0.004, tris: 1100, group: 'limb' }, () => {
      S.on('handL');
      S.limb(HF(0, 0, -0.01), HF(0, 0, 0.035), 0.03, 0.04, { k: 0.01 });
      S.ball(HF(0, 0, 0.05), [0.05, 0.03, 0.045], { dir: HF.Z, up: HF.Y, k: 0.015 });
      for (const i of [-1, 0, 1]) {
        const L = i ? 0.92 : 1;
        S.tube([HF(i * 0.026, 0, 0.06), HF(i * 0.038, 0.004, 0.105 * L), HF(i * 0.044, -0.014, 0.138 * L), HF(i * 0.044, -0.042, 0.148 * L)], [0.02, 0.019, 0.018, 0.0155], { k: 0.008 });
      }
    });
    S.shell({ res: 0.0045, tris: 1100, group: 'limb', floor: 0 }, () => {
      S.on('ftL');
      const [x, , z] = ANK, P = (a, b, c) => [x + a, b, z + c];
      S.limb(P(0, 0.12, 0), P(0, 0.06, 0.01), 0.05, 0.06, { k: 0.02 });
      S.ball(P(0, 0.05, 0.03), [0.085, 0.055, 0.1], { k: 0.03 });
      S.ball(P(0, 0.05, -0.035), [0.06, 0.052, 0.055], { k: 0.03 });
      for (const i of [-1, 0, 1]) S.limb(P(i * 0.03, 0.045, 0.06), P(i * 0.058, 0.036, 0.125 - Math.abs(i) * 0.015), 0.04, 0.034, { k: 0.012 });
    });
    S.paint('pad', () => S.ball([ANK[0] + 0.045, 0.035, ANK[2] - 0.06], [0.05, 0.045, 0.05]), { only: ['limb'] });
  });

  def.glslFace = eyes(S, F, {
    from: [0, 0.81, 0], dir: [0.56, 0.08, 1], front: 0.2, w: 0.066, h: 0.042, tilt: -0.28, line: 0.004, lineLo: 1, depth: 0.08,
    color: 0x1c1414, color2: 0x2a2020, color3: 0x100c0c, anger: 0.4, closedW: 0.05, closedT: 0.006, blushAt: [0.0, -0.075],
    shape: `vec2 ee = e; ee.y *= 1. + .35 * clamp(-e.x / er.x, -1., 1.);
      shape = cEll(ee - vec2(er.x * .05, -er.y * .05), er * vec2(1.08, 1.12));
      shape = fSmax(shape, dot(e, normalize(vec2(-.45, 1.))) - er.y * .72, er.y * .3);`,
    fill: `ec = mix(uIris2, uIris, smoothstep(-er.y, er.y * .3, e.y));
      vec2 ic = ip - vec2(er.x * .45, -er.y * .05);
      ec = mix(ec, uWhite, cFill(cEll(cRot(-.2) * ic, vec2(er.x * .32, er.y * 1.))));
      ec = mix(ec, vec3(.01), cFill(cEll(ic - vec2(-er.x * .06, er.y * .18), vec2(er.x * .11, er.y * .3) * uEye2.w)));`,
  });
}

function fix(geo, bones) {
  const limbs = [];
  for (const [s, sg] of [['L', 1], ['R', -1]]) {
    const m = (p) => [p[0] * sg, p[1], p[2]];
    limbs.push({ bone: 'sh' + s, a: m(SH), b: m(EL), r0: 0.075, r1: 0.042, from: -0.1, to: 0.7, near: 0.03, far: 0.12 });
  }
  reskin(geo, bones, 'hips', limbs, ['handL', 'handR', 'ftL', 'ftR']);
}

function parts(P, S) {
  P.both(() => {
    const stretchW = (a, b) => (t) => [[a, 1 - t + 1e-3], [b, t + 1e-3]];
    coil(P, mix(EL, WR, 0.1), mix(EL, WR, 1.02), 4, 0.04, 0.035, { w: stretchW('elL', 'axL'), part: 1, up: [0, 1, 0] });
    // thighs pivot inside matching sockets on the body
    const ax = dirTo(HIP, KNEE), L = len(sub(KNEE, HIP)), R0 = 0.087, R1 = 0.058;
    const a = add(HIP, ax, -R0), b = add(KNEE, ax, R1 * 0.6), tot = L + R0 + R1 * 0.6;
    const ts = [0, 0.03, 0.07, 0.12, 0.18, 0.24, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88, 0.94, 1];
    tube(P, (t) => mix(a, b, t), (t) => {
      const d = t * tot - R0;
      if (d < 0) return Math.sqrt(Math.max(0, R0 * R0 - d * d));
      if (d > L) return R1 * Math.sqrt(Math.max(0, 1 - ((d - L) / (R1 * 0.6)) ** 2));
      return lerp(R0, R1, d / L);
    }, {
      up: [0, 0, 1], nu: 18, ts, part: 3, w: 'hipL',
      n: (t, p) => S.F.n(p), nb: (t) => 0.9 * (1 - smooth(0.35, 0.75, t)),
    });
    coil(P, mix(HIP, KNEE, 0.85), mix(KNEE, ANK, 0.97), 7, 0.058, 0.055, { w: stretchW('knL', 'lxL'), part: 1, nu: 14 });
    const [x, , z] = ANK;
    for (const i of [-1, 0, 1]) {
      const at = [x + i * 0.058, 0.036, z + 0.13 - Math.abs(i) * 0.015];
      P.claw(at, [i * 0.3, -0.12, 1], 0.075, 0.031, { w: 'ftL', part: 2, curl: 0.3, wide: 1.05, flat: 0.95, pow: 0.8, nu: 10, nv: 6 });
    }
  });
}

const glsl = `{
  if (vExt.w > 2.5) { col = fPal(0, p.y); gSheen = .35; }
  else if (vExt.w > 1.5) { col = mix(uPal2[3], uPal[3], smoothstep(.2, .8, vExt.y)); gSpec = .25; gSheen = .6; }
  else if (vExt.w > .5) {
    float s = fract(vExt.y), edge = min(s, 1. - s);
    col = mix(uPal2[2], uPal[2], smoothstep(.0, .4, edge));
    col = mix(col, uLine, fLine(edge * .05, .0022) * .7); gSheen = .3;
  } else gSheen = .35;
}`;

// ---------- animation ----------
// fw: reach forward (or pull back). up: raise the hand. guard, cheer, wide, low: hand poses.
// fy/fz: foot offsets. kickL/kickR: extend that leg into a high kick. free: let the legs hang loose.
const CH = { guard: 'aux', cheer: 'aux2', wide: 'flap', low: 'fold', kickL: 'bz', kickR: 'by', free: 'jaw' };

const crouch = { hy: -0.07, lean: 0.2, sq: 0.08, guard: 0.7, angry: 0.6 };
const chamber = { hx: -0.06, hy: -0.03, hz: -0.04, side: 0.25, lean: -0.15, twist: -0.3, fyL: 0.3, fzL: 0.12, kickL: 0.25, guard: 0.8, angry: 1 };
const kick = { hx: -0.07, hy: 0.0, hz: 0.08, side: 0.5, lean: -0.5, twist: -0.45, hyaw: 0.4, hp: 0.3, kickL: 1, fyL: 0.5, fzL: 0.5, fwR: -0.6, wide: 1, upL: -0.3, angry: 1, sq: -0.05 };
const inhale = { hy: -0.08, hz: -0.05, lean: -0.2, fw: -0.8, up: -0.2, twist: -0.3, angry: 1, glow: 0.4, sq: 0.06 };
const exhale = { hy: -0.07, hz: 0.08, lean: 0.25, hp: -0.2, fw: 1.1, angry: 1, glow: 0.5, shake: 0.5, fzL: 0.12, fzR: -0.1, sq: -0.04 };
const hit = { z: -0.08, hz: -0.04, lean: -0.4, hr: 0.2, sq: 0.08, wide: 1, up: 0.4, hurt: 1, fyL: 0.05, fzL: 0.06 };
const land = { hy: -0.07, sq: 0.1, wide: 0.6, happy: 1, blush: 1 };
const cheer = { y: 0.18, sq: -0.08, lean: -0.15, cheer: 1, happy: 1, blush: 1, fy: 0.07 };
const ko = { down: 1, blink: 1, wide: 1, low: 0.3, free: 1 };
const guard = { hy: -0.08, lean: 0.15, guard: 1, fyL: 0.16, fzL: 0.16, angry: 1, sq: 0.04, hx: -0.04 };
const crane = { hx: -0.06, hy: 0.01, side: 0.15, lean: -0.1, fyL: 0.26, fzL: 0.18, cheer: 0.4, wide: 0.8, angry: 0.8 };

const other = ({ kickL = 0, ...p }) => ({ ...mirror(p), kickR: kickL });

const A = anim(CH, {
  cadence: 12, energy: 1.2, squash: 0.7,
  battle: { hy: -0.05, lean: 0.1, hp: -0.08, twist: -0.2, hyaw: 0.2, fzL: 0.08, fzR: -0.08, guard: 0.45, angry: 0.5 },
  windup: { ...chamber, kickL: 0.15 }, strike: { ...kick, hz: 0.1 },
  clips: {
    intro: [1.4, [[0, { ...crouch, sq: 0.16, blink: 1 }], [0.12, crouch], [0.28, { y: 0.2, sq: -0.08, cheer: 0.7, wide: 0.5, fy: 0.12, fzL: 0.1, angry: 0.6 }, 'out'], [0.4, { ...crouch, angry: 1 }, 'in'], [0.5, chamber, 'out'], [0.6, kick, 'snap'], [0.74, kick], [0.86, crane], [1, {}]]],
    attack: [0.85, [[0, {}], [0.26, chamber, 'out'], [0.4, kick, 'snap'], [0.56, { ...kick, hz: 0.06 }], [0.72, { ...chamber, hz: 0.03 }], [1, {}]]],
    shoot: react.shoot(inhale, exhale),
    charge: react.charge({ ...crouch, hy: -0.09, fw: -0.6, guard: 0.2, angry: 1 }, { ...crouch, hy: -0.11, fw: -0.7, guard: 0.2, lean: 0.1, angry: 1, fx: 0.04 }),
    hit: react.hit(hit, { hz: -0.02, hy: -0.03, lean: 0.12, angry: 0.8, guard: 0.5 }),
    faint: react.faint(hit, ko),
    guard: react.guard(guard),
    happy: react.happy(land, cheer, { ...cheer, side: 0.2, kickL: 0.5, fyL: 0.3, fzL: 0.2, lean: -0.25 }),
    taunt: [1.3, [[0, {}], [0.2, crane, 'back'], [0.4, { ...crane, fwL: 0.8, cheer: 0.3 }], [0.55, { ...crane, fwL: 0.2, upL: 0.3 }], [0.7, { ...crane, fwL: 0.8, cheer: 0.3 }], [0.85, crane], [1, {}]]],
  },
  fidgets: [
    // practice kicks
    [1.8, [[0, {}], [0.2, chamber], [0.3, { ...kick, kickL: 0.8 }, 'snap'], [0.42, chamber], [0.58, other(chamber)], [0.68, other({ ...kick, kickL: 0.8 }), 'snap'], [0.8, other(chamber)], [1, {}]]],
    // side stretch
    [2.4, [[0, {}], [0.25, { side: 0.4, cheer: 0.8, fx: 0.05, blink: 1, hy: -0.03 }], [0.45, { side: 0.42, cheer: 0.8, fx: 0.05, blink: 1, hy: -0.03 }], [0.65, { side: -0.4, cheer: 0.8, fx: 0.05, blink: 1, hy: -0.03 }], [0.82, { side: -0.42, cheer: 0.8, fx: 0.05, blink: 1, hy: -0.03 }], [1, {}]]],
    // look around
    [2.4, [[0, {}], [0.2, { hyaw: 0.8, twist: 0.3 }, 'out'], [0.45, { hyaw: 0.8, twist: 0.3 }], [0.62, { hyaw: -0.7, twist: -0.3 }, 'out'], [0.85, { hyaw: -0.7, twist: -0.3 }], [1, {}]]],
  ],
});

const POSE = {
  rest: { at: [0.37, 0.71, 0.22], r: [0, 0.25, 0.9] },
  restR: { at: [0.33, 0.68, 0.18], r: [-0.3, -0.4, 1.1] },
  guard: { at: [0.16, 0.72, 0.28], r: [-0.9, 0, 1.2] },
  cheer: { at: [0.4, 1.0, 0.08], r: [-1.2, 0, -0.3], align: 0.6 },
  wide: { at: [0.5, 0.8, 0.06], r: [0, 1.3, 0.3], align: 0.5 },
  low: { at: [0.3, 0.55, 0.08], r: [1.1, 0, 1.2], align: 0.5 },
  fwd: { at: [0.2, 0.73, 0.44], r: [-1.0, 0, 0.3], aim: 1 },
  back: { at: [0.3, 0.64, -0.02], r: [0, 0, 1.2], align: 0.4 },
};

function rig(ctx) {
  const { B } = ctx;
  const sides = ['L', 'R'].map((s, i) => ({
    s, i, sg: i ? -1 : 1,
    hand: new Hand(new Reach(ctx, 'sh' + s, 'el' + s, 'hand' + s, [0.8, -1, -0.4], { mid: ['ax' + s], stretch: 1.8, swing: true }), B.hips, i ? POSE.restR : POSE.rest),
    leg: new Reach(ctx, 'hip' + s, 'kn' + s, 'ft' + s, [0.35, 0.1, 1], { mid: ['lx' + s], stretch: 1.55, follow: 0.6, swing: true }),
  }));
  const lag = new Lag(), calm = calmness();
  const t3 = new THREE.Vector3(), h3 = new THREE.Vector3(), k3 = new THREE.Vector3(), q = new THREE.Quaternion(), hq = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  return (c) => {
    const { o, t, mv, bat, gait } = c;
    const dn = c01(o.down), live = 1 - dn, free = c01(o.jaw), cm = calm(c) * live;
    const [lx, ly, lz] = lag.step(o, c.dt);
    const bounce = Math.abs(Math.sin(t * (3 + bat * 2.5))) * (0.008 + 0.014 * bat) * cm * (1 - mv);
    const walk = Math.sin(gait) * mv;
    const r = B.hips.userData.rest;
    B.hips.position.set(r.x + o.hx + Math.sin(t * 1.3) * 0.01 * cm, r.y + o.hy - 0.015 - bounce - 0.03 * mv + Math.abs(Math.cos(gait)) * 0.025 * mv, r.z + o.hz);
    rot(B.hips, 1, o.lean * 0.9 + o.hp * 0.4 - lz * 0.3, o.twist * 0.8 + clamp(o.hyaw, -1, 1) * 0.5 + walk * 0.1 - 0.08 * cm * (1 - mv) * (1 - bat), o.side + o.hr * 0.5 + lx * 0.3 + walk * 0.05);

    for (const S of sides) {
      const { s, sg, i, hand, leg } = S;
      hand.reset().to(POSE.guard, o.aux).to(POSE.cheer, o.aux2).to(POSE.wide, o.flap).to(POSE.low, o.fold);
      const fw = reachOf(c, s);
      if (fw > 0) hand.to(POSE.fwd, fw); else hand.to(POSE.back, -fw);
      const ph = t * 3 + i * 2;
      hand.move(0, o['up' + s] * 0.12 + Math.sin(ph) * 0.01 * cm + ly * 0.08 - mv * 0.06, Math.cos(ph) * 0.008 * cm - walk * sg * 0.1);
      hand.apply();

      const [st, lf] = stepCycle(gait + i * Math.PI, 0.55);
      const fy = Math.max(0, o['fy' + s]), fz = o['fz' + s], kk = c01(i ? o.by : o.bz);
      t3.copy(leg.bind); t3.x += sg * o.fx; t3.y += fy + lf * 0.09 * mv; t3.z += fz + st * 0.14 * mv + sg * 0.05 * (1 - mv) * (1 - bat);
      xf(leg.up, h3, hq);
      // a raised foot travels with the hips
      const air = smooth(0.05, 0.3, fy);
      t3.x += (h3.x - leg.up.userData.bind.x) * air; t3.z += (h3.z - leg.up.userData.bind.z) * air;
      if (kk > 0) {
        k3.set(sg * 0.2, 0.22, 1).normalize().multiplyScalar(lerp(0.3, 0.72, kk)).add(h3);
        k3.x = lerp(k3.x, sg * 0.05, 0.6);
        t3.lerp(k3, smooth(0, 0.6, kk));
      }
      if (free > 0) { k3.set(sg * 0.2, -0.46, 0.03).applyQuaternion(hq).add(h3); t3.lerp(k3, free); }
      const pitch = -smooth(0.1, 0.45, fy) * 0.7 - kk * 0.9 + lf * 0.25 * mv;
      quat(q, sg, pitch, 0.15, 0);
      if (free > 0) q.slerp(quat(q2, sg, 0.4, 0.2, 0).premultiply(hq), free);
      leg.solve(t3, q);
    }
    if (dn > 0) { pivotAbout(c, [0, 0.6, 0], -dn * 1.35, 0, dn * 0.15); c.pivot.position.y -= dn * 0.3; }
  };
}

export default dojo({
  id: 'hitmonlee', size: 1.75, height: 1.0, radius: 0.36, center: 0.52, mouthBone: 'hips', mouthAt: [0, 0.74, 0.25],
  res: 0.0055, tris: 4400, skinSoft: 0.025, aoReach: 0.1,
  base: { c: 0xb98c72, c2: 0xa07660, lo: 0.1, hi: 0.95 },
  colors: { pad: 0xf6d040, coil: { c: 0xe2d49a, c2: 0xc2b47c }, claw: { c: 0xf8f6f2, c2: 0xd8d4d0 } },
  shiny: { base: { c: 0x8fb46a, c2: 0x729a52 }, coil: { c: 0xf0e6b4, c2: 0xd2c690 }, pad: 0xf0a040 },
  line: 0x3a2016, lineCol: [0x5a3424, 0x34502a], ao: 0xd8b4b0, glow: 0xffb060,
  glsl, build, fix, parts, anim: A, rig,
});
