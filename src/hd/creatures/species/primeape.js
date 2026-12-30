import * as THREE from 'three';
import { add, sub, mix, norm, cross, dot, len, clamp, lerp, smooth, pulse, rng, f, v2, v3, field, eyes, mouth, mirror, clipSet, clip, rot, Spring, pivotAbout, Limb, stepCycle, boneAt, boneQ, make } from '../families/sandshrew.js';
import { stance, blade, ear, band, along } from '../families/arbok.js';

// Primeape: Mankey grown into a heavier, shaggier brawler with iron shackles on every limb.

const C = [0, 0.52, 0], R = [0.29, 0.275, 0.27];
const ARM = [[0.2, 0.54, 0.0], [0.43, 0.5, 0.02], [0.5, 0.69, 0.12]];
const FORE = norm(sub(ARM[2], ARM[1]));
const FIST = add(ARM[2], FORE, 0.12);
const LEG = [[0.13, 0.37, 0.0], [0.29, 0.26, 0.1], [0.31, 0.12, 0.04]];
const EAR_A = [0.16, 0.71, 0.03], EAR_B = [0.295, 0.875, -0.01];
const NOSE = [0, 0.47, 0.267];
const CUFF_A = mix(ARM[1], ARM[2], 0.86), CUFF_L = mix(LEG[1], LEG[2], 0.72);

const onBall = (d, s = 1) => { const n = norm(d); return [C[0] + n[0] * R[0] * s, C[1] + n[1] * R[1] * s, C[2] + n[2] * R[2] * s]; };

const HEADGLSL = /* glsl */`
// jagged fur edge along a limb, negative on the bare side
float mCuff(vec3 p, vec3 a, vec3 b, float at, float n){
  vec3 ax = normalize(b - a); vec3 X = normalize(cross(vec3(0., 0., 1.), ax)); vec3 Y = cross(ax, X);
  vec3 d = p - a; float ang = atan(dot(d, X), dot(d, Y) + 1e-6) / 6.2831853;
  float c = ang * n, z = abs(fract(c) - .5) * 2.;
  float h = .6 + .8 * fHash(vec2(mod(floor(c), n), 3.));
  return (at + (z * z - .35) * .05 * h) - dot(d, ax);
}
// one quadrant of the anger mark
float mVein(vec2 p){
  vec2 a = abs(p) - vec2(.034);
  float ring = abs(length(a) - .024) - .0048;
  return max(ring, max(a.x, a.y) - .004);
}
`;

const bodyGLSL = /* glsl */`{
  vec3 fur = fPal(0, p.y), skin = fPal(4, p.y);
  col = fur; gSheen = .2;
  if (vExt.w > 2.5) { // shackles
    col = mix(uPal2[3], uPal[3], smoothstep(-1., 1., vExt.y) * .7 + .3 * vExt.z);
    gSheen = 1.6; gSpec = .35;
  } else if (vExt.w > 1.5) { // ears
    col = mix(fur, mix(uPal2[6], uPal[6], smoothstep(.2, .8, vExt.y)), cFill(vExt.z));
  } else if (vExt.w > .5) { // tufts
    col = fur * mix(.95, 1.03, smoothstep(.3, 1., vExt.y));
  } else {
    float mArm = cLayer(vP0.x), mLeg = cLayer(vP0.y);
    float k = 0.;
    if (mArm > .5) k = fFill(mCuff(q, ${v3(ARM[0])}, ${v3(ARM[1])}, .13, 9.));
    else if (mLeg > .5) k = fFill(mCuff(q, ${v3(LEG[0])}, ${v3(LEG[1])}, .12, 9.));
    col = mix(fur, skin, k); gSheen = mix(.2, .5, k);
    // snout
    vec3 nd = (p - ${v3(NOSE)}) / vec3(.074, .054, .054);
    float nose = fFill((length(nd) - 1.08) * .05) * step(.2, p.z);
    vec3 nc = mix(uPal2[5], uPal[5], smoothstep(-1., 1., nd.y));
    nc = mix(nc, uPal2[5] * .6, fLine((length(nd) - 1.06) * .05, .0025) * .6);
    float nos = cEll(cRot(-.12) * (q.xy - ${v2(0.022, NOSE[1] - 0.004)}), vec2(.0058, .016));
    nc = mix(nc, uLine * .6, fFill(nos) * step(${f(NOSE[2])}, p.z));
    col = mix(col, nc, nose); gSheen = mix(gSheen, 1., nose); gSpec = .12 * nose;
  }
}`;

// ---------- animation ----------
// fw: punch forward. up: raise fist. aux: guard. aux2: fists overhead. fold: fists down. flap: fists wide.
// bend: fists together in front. jaw: legs dangle. puff: bristle.
const crouch = { hy: -0.07, lean: 0.15, sq: 0.1, aux: 0.6, angry: 0.6 };
const rage = { lean: -0.2, sq: -0.06, aux2: 1, angry: 1, mouth: 1, shake: 0.8, ear: 0.5, puff: 0.8 };
const wind = { hz: -0.07, hy: -0.05, twist: -0.55, lean: -0.1, hyaw: 0.45, sq: 0.06, fwR: -0.7, upR: 0.2, fwL: 0.5, angry: 1 };
const jab = { hz: 0.13, hy: -0.03, twist: 0.55, lean: 0.25, hyaw: -0.45, sq: -0.06, fwR: 1.2, upR: -0.2, fwL: -0.4, angry: 1, mouth: 1, fzL: 0.1 };
const chopUp = { hz: 0.06, y: 0.12, lean: -0.25, aux2: 1, angry: 1, mouth: 1, sq: -0.08, fy: 0.05 };
const chop = { hz: 0.12, hy: -0.08, lean: 0.4, hp: -0.3, fw: 1, up: -0.7, sq: 0.1, angry: 1, mouth: 0.8, shake: 0.4 };
const gather = { hz: -0.07, hy: -0.06, lean: -0.1, twist: -0.6, hyaw: 0.5, sq: 0.08, bend: 1, fw: -0.3, up: -0.4, angry: 1, glow: 0.5, puff: 0.4 };
const thrust = { hz: 0.09, hy: -0.05, lean: 0.22, hp: -0.2, sq: -0.05, bend: 1, fw: 1, angry: 1, mouth: 1.2, glow: 0.6, shake: 0.8, fzL: 0.09, puff: 0.5 };
const hit = { z: -0.08, hz: -0.04, lean: -0.35, hr: 0.2, sq: 0.12, flap: 1, up: 0.3, hurt: 1, mouth: 0.8, ear: -0.8 };
const cheer = { y: 0.18, sq: -0.1, lean: -0.15, aux2: 1, happy: 1, mouth: 1, blush: 1, fy: 0.06, ear: 0.6 };
const land = { hy: -0.07, sq: 0.14, flap: 0.6, happy: 1, mouth: 0.7, blush: 1 };
const ko = { down: 1, blink: 1, mouth: 0.4, fold: 1, flap: 0.5, jaw: 1, ear: -0.6 };
const guard = { hy: -0.07, lean: 0.2, aux: 1, sq: 0.06, angry: 1, blink: 0.2, ear: -0.6 };
const stomp = { hy: -0.02, side: -0.15, fyL: 0.12, fzL: 0.04, upL: 0.6, upR: -0.2, angry: 1, mouth: 1, shake: 0.4 };
const slam = { hy: -0.07, sq: 0.1, up: -0.3, fold: 0.4, angry: 1, mouth: 0.8, shake: 0.6 };
const clack = { hy: -0.04, lean: 0.1, bend: 1, fw: 0.45, angry: 1, mouth: 0.5 };
const apart = { hy: -0.03, lean: 0.05, bend: 0.35, fw: 0.3, angry: 1, mouth: 0.3 };

const anim = {
  plan: 'biped', fall: 'none', stride: 0, lift: 0, cadence: 12, waddle: 0.08, energy: 1.5, breath: 4, squash: 0.8,
  battle: stance({ hy: -0.04, lean: 0.12, hp: -0.05, aux: 0.3, fzL: 0.06, fzR: -0.06, angry: 0.6 }),
  windup: stance({ hz: -0.07, hy: -0.06, lean: -0.1, hp: 0.05, sq: 0.08, fw: -0.5, up: 0.2, angry: 1 }),
  strike: stance({ hz: 0.1, hy: -0.02, lean: 0.25, hp: -0.15, sq: -0.06, fw: 1, up: -0.2, angry: 1, mouth: 1 }),
  ...clipSet({
    intro: [1.4, [[0, { ...crouch, sq: 0.18, blink: 1 }], [0.12, crouch], [0.28, { ...rage, y: 0.18, fy: 0.05, shake: 0 }, 'out'], [0.4, { ...crouch, angry: 1, sq: 0.16 }, 'in'], [0.52, rage, 'back'], [0.64, { ...rage, upL: 0.5, upR: -0.4, side: 0.1 }], [0.74, { ...rage, upL: -0.4, upR: 0.5, side: -0.1 }], [0.84, rage], [1, {}]]],
    attack: [0.9, [[0, {}], [0.2, wind, 'out'], [0.32, jab, 'snap'], [0.42, { ...mirror(wind), hz: 0.06 }], [0.52, mirror(jab), 'snap'], [0.62, chopUp, 'out'], [0.72, chop, 'in'], [0.84, { ...chop, mouth: 0.4, shake: 0 }], [1, {}]]],
    shoot: [0.95, [[0, {}], [0.3, gather, 'out'], [0.42, thrust, 'snap'], [0.8, { ...thrust, hz: 0.06, shake: 0.5 }], [1, {}]]],
    charge: [1.1, [[0, {}], [0.25, { ...crouch, angry: 1, glow: 0.4, shake: 0.5, puff: 0.4 }, 'out'], [0.8, { ...crouch, hy: -0.09, angry: 1, mouth: 0.6, glow: 1, shake: 1.2, puff: 1 }], [1, {}]]],
    hit: [0.6, [[0, { ...hit, sq: 0.16 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.12, angry: 1, shake: 0.5, aux: 0.4 }], [1, {}]]],
    faint: [1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, roll: 0.08 }, 'out'], [0.45, { ...ko, down: 0.25, roll: -0.06, jaw: 0.3 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.04, sq: 0.08 }, 'out'], [1, ko]]],
    guard: [0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.78, guard], [1, {}]]],
    happy: [1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.25, upL: 0.4 }, 'out'], [0.8, land, 'in'], [1, {}]]],
    taunt: [1.2, [[0, {}], [0.15, stomp, 'out'], [0.27, slam, 'in'], [0.42, mirror(stomp), 'out'], [0.54, slam, 'in'], [0.68, stomp, 'out'], [0.8, slam, 'in'], [1, {}]]],
  }),
  fidgets: [
    // shadow boxing
    clip(1.8, [[0, {}], [0.15, { aux: 0.6, angry: 0.8, hy: -0.03 }], [0.28, { ...jab, hz: 0.04, mouth: 0 }, 'snap'], [0.4, { aux: 0.6, angry: 0.8, hy: -0.03 }], [0.52, { ...mirror(jab), hz: 0.04, mouth: 0 }, 'snap'], [0.64, { aux: 0.6, angry: 0.8, hy: -0.03 }], [0.76, { ...jab, hz: 0.04, mouth: 0 }, 'snap'], [1, {}]]),
    // knock the shackles together
    clip(1.6, [[0, {}], [0.2, apart], [0.3, clack, 'snap'], [0.42, apart], [0.52, clack, 'snap'], [0.64, apart], [0.74, clack, 'snap'], [0.85, clack], [1, {}]]),
    // tantrum
    clip(1.6, [[0, {}], [0.2, { ...rage, shake: 0.6 }, 'back'], [0.35, { ...rage, upL: 0.5, upR: -0.4, side: 0.12 }], [0.5, { ...rage, upL: -0.4, upR: 0.5, side: -0.12 }], [0.65, { ...rage, upL: 0.5, upR: -0.4, side: 0.12 }], [0.8, { ...rage, shake: 0.3 }], [1, {}]]),
    // suspicious look around
    clip(2.4, [[0, {}], [0.15, { hyaw: 0.8, twist: 0.4, angry: 0.5 }, 'out'], [0.45, { hyaw: 0.8, twist: 0.4, angry: 0.5 }], [0.6, { hyaw: -0.8, twist: -0.4, angry: 0.5 }, 'out'], [0.85, { hyaw: -0.8, twist: -0.4, angry: 0.5 }], [1, {}]]),
  ],
};

const POSE = {
  rest: ARM[2], guard: [0.19, 0.47, 0.41], over: [0.4, 0.9, 0.08], down: [0.42, 0.34, 0.12], wide: [0.62, 0.61, 0.06],
  punch: [0.15, 0.55, 0.6], back: [0.46, 0.59, -0.18], meet: [0.13, 0.47, 0.43],
};

function rig(ctx) {
  const { B } = ctx;
  const sides = ['L', 'R'].map((s, i) => ({
    s, sg: i ? -1 : 1, i,
    arm: new Limb(ctx, 'sh' + s, 'elb' + s, 'fist' + s, [0.6, -1, -0.3]),
    leg: new Limb(ctx, 'thigh' + s, 'calf' + s, 'foot' + s, [0.6, 0.2, 1]),
  }));
  const hc = new THREE.Vector3(), tgt = new THREE.Vector3(), hq = new THREE.Quaternion(), aq = new THREE.Quaternion(), fq = new THREE.Quaternion(), e = new THREE.Euler();
  const bob = new Spring(140, 10); let py = 0, calm = 1;
  return (c) => {
    const { o, t, dt, mv, bat, gait } = c;
    const dn = clamp(o.down, 0, 1), free = clamp(o.jaw, 0, 1), live = 1 - dn;
    const y = o.y + o.hy; if (dt > 0) bob.v += clamp((y - py) / dt, -3, 3) * dt * 3; py = y;
    const lag = clamp(bob.step(0, dt), -0.08, 0.08);
    calm += ((c.clip ? 0.3 : 1) - calm) * Math.min(1, dt * 8);
    const hop = Math.abs(Math.sin(t * 6)) * (0.012 + 0.02 * bat) * (1 - mv) * live * calm;
    B.hips.position.y += hop + Math.abs(Math.sin(gait)) * 0.035 * mv;
    B.hips.rotation.z += Math.sin(gait) * 0.06 * mv;
    // fur bristles when enraged; limbs keep their size
    const bristle = 1 + clamp(o.puff, 0, 1.2) * 0.1;
    B.hips.scale.setScalar(1); B.fur.scale.setScalar(bristle);
    boneQ(c, B.hips, hq);

    for (const S of sides) {
      const { s, sg, i } = S;
      // the left fist rides a little higher at rest
      let p = add(POSE.rest, i ? [0.01, -0.04, 0.03] : [0, 0.03, 0]);
      p = mix(p, POSE.guard, clamp(o.aux, 0, 1));
      p = mix(p, POSE.over, clamp(o.aux2, 0, 1));
      p = mix(p, POSE.wide, clamp(o.flap, 0, 1));
      p = mix(p, POSE.down, clamp(o.fold, 0, 1));
      const meet = clamp(o.bend, 0, 1) * (1 - mv);
      p = mix(p, POSE.meet, meet);
      const fw = o['fw' + s] * (1 - mv * 0.8), up = o['up' + s];
      if (fw > 0) p = mix(p, POSE.punch, Math.min(fw, 1.1)); else p = mix(p, POSE.back, Math.min(-fw, 1));
      p[1] += up * 0.16 - lag;
      const ph = t * (4.5 + bat * 3) + i * Math.PI;
      p[1] += Math.sin(ph) * (0.016 + 0.022 * bat) * live * calm;
      p[2] += Math.cos(ph) * 0.012 * live * calm + Math.sin(gait + i * Math.PI) * 0.12 * mv;
      p[1] -= 0.08 * mv;
      const d = sub(p, C), dl = len(d);
      if (dl < 0.4) p = add(C, d, 0.4 / dl);
      boneAt(c, B.hips, [p[0] * sg - C[0], p[1] - C[1], p[2] - C[2]], tgt);
      const aim = clamp(fw, 0, 1);
      if (aim > 0) { boneAt(c, B.hips, null, hc); hc.x += p[0] * sg; hc.y += p[1] - C[1]; hc.z += p[2]; tgt.lerp(hc, aim); }
      fq.setFromEuler(e.set(aim * 1.1 + clamp(o.fold, 0, 1) * 1.1 + o.aux * 0.35 + meet * 0.5 * (1 - aim), -sg * meet * 0.5 * (1 - aim), sg * (0.2 * aim + 0.6 * meet * (1 - aim)), 'YXZ'));
      if (aim < 1) { aq.copy(fq).premultiply(hq); fq.copy(aq.slerp(fq, aim)); }
      S.arm.up.position.z += aim * 0.07; S.arm.up.position.x -= sg * aim * 0.02;
      S.arm.solve(tgt, fq);

      const tw = pulse(t, 3.1, 0.2, i * 1.1);
      rot(B['ear' + s], sg, -o.ear * 0.3 + lag * 3, 0, o.ear * 0.15 - tw * 0.2);

      const [st, lf] = stepCycle(gait + i * Math.PI, 0.5);
      rot(S.leg.up, sg, -0.15 * free, 0, 0.3 * free); rot(S.leg.lo, sg, 0.2 * free, 0, 0);
      const fy = o['fy' + s];
      S.leg.place(o.fx, fy + lf * 0.09 * mv, o['fz' + s] + st * 0.13 * mv, lf * 0.3 * mv - fy * 2, 0, 0, free);
    }
    if (dn > 0) { pivotAbout(c, C, -dn * 1.3, 0, dn * 0.2); c.pivot.position.y -= dn * 0.25; }
  };
}

function build(S, def) {
  S.bone('hips', 'root', C);
  S.bone('fur', 'hips', C);
  S.ball(C, R);
  S.both(() => S.ball(add(C, [0.08, -0.05, 0.04]), [0.21, 0.19, 0.21], { k: 0.05 }));
  const F = field(S);
  S.ball(NOSE, [0.074, 0.054, 0.054], { k: 0.012 });
  S.both(() => S.bone('earL', 'fur', EAR_A));

  S.shell({ tris: 5800, res: 0.005, floor: 0, group: 'limb' }, () => S.both(() => {
    S.with({ color: 'arm' }, () => {
      S.bone('shL', 'hips', ARM[0]); S.bone('elbL', 'shL', ARM[1]); S.bone('fistL', 'elbL', ARM[2]);
      S.limb(ARM[0], ARM[1], 0.068, 0.05, { bone: 'shL' });
      S.ball(mix(ARM[0], ARM[1], 0.62), [0.075, 0.058, 0.056], { bone: 'shL', k: 0.03 });
      S.limb(ARM[1], ARM[2], 0.05, 0.052, { bone: 'elbL', k: 0.015 });
      // big mitten fist: palm, three curled fingers, thumb
      const X = along([1, 0, 0.35], FORE), U = FORE, Z = cross(X, U);
      const at = (x, y, z) => add(add(add(FIST, X, x), U, y), Z, z);
      S.with({ bone: 'fistL' }, () => {
        S.limb(ARM[2], FIST, 0.052, 0.07, { k: 0.02 });
        S.ball(FIST, [0.092, 0.082, 0.076], { k: 0.02, dir: Z, up: U });
        for (let i = -1; i <= 1; i++) {
          const x = i * 0.054;
          S.limb(at(x, 0.06, 0.0), at(x, 0.04, 0.078), 0.036, 0.036, { k: 0.008 });
          S.limb(at(x, 0.04, 0.078), at(x * 0.95, -0.035, 0.08), 0.036, 0.032, { k: 0.008 });
        }
        S.limb(at(-0.08, -0.03, 0.01), at(-0.03, -0.05, 0.105), 0.035, 0.03, { k: 0.01 });
      });
    });
    S.with({ color: 'leg' }, () => {
      S.bone('thighL', 'hips', LEG[0]); S.bone('calfL', 'thighL', LEG[1]); S.bone('footL', 'calfL', LEG[2]);
      S.limb(LEG[0], LEG[1], 0.082, 0.06, { bone: 'thighL' });
      S.limb(LEG[1], LEG[2], 0.06, 0.052, { bone: 'calfL', k: 0.02 });
      S.with({ bone: 'footL' }, () => {
        const a = [LEG[2][0], 0.065, LEG[2][2]];
        S.limb(LEG[2], a, 0.052, 0.058, { k: 0.015 });
        for (const [ang, L, r] of [[-0.12, 0.17, 0.046], [0.75, 0.17, 0.046], [Math.PI + 0.3, 0.1, 0.04]]) {
          const d = [Math.sin(ang), 0, Math.cos(ang)];
          const m = add(add(a, d, L * 0.55), [0, -0.008, 0]), tip = [a[0] + d[0] * L, r * 0.9, a[2] + d[2] * L];
          S.limb(a, m, 0.052, r, { k: 0.018 }); S.limb(m, tip, r, r * 0.98, { k: 0.012 });
        }
      });
    });
  }));

  const E = eyes(S, F, {
    from: C, dir: [0.43, 0.12, 1], front: 0.3, w: 0.076, h: 0.046, tilt: -0.42, line: 0.0055, lineLo: 0.6,
    color: 0xd83a1a, color2: 0xff8a30, color3: 0x7a120c, anger: 0.3, closedW: 0.052, closedT: 0.006, blushAt: [0.03, -0.07],
    shape: `float tri = cTri(e, vec2(-er.x, -er.y * .4), vec2(er.x * .92, -er.y * .72), vec2(er.x * .9, er.y * 1.05)) - er.y * .12;
      shape = fSmax(tri, cEll(e - vec2(er.x * .15, 0.), er * vec2(1.3, 1.25)), er.y * .3);`,
    fill: `vec2 ic = ip - vec2(-er.x * .12, -er.y * .15); vec2 ir = vec2(er.y * .5, er.y * 1.1);
      float id = cEll(ic, ir), gy = ic.y / ir.y;
      vec3 icol = mix(uIris2, uIris, smoothstep(-.8, -.1, gy)); icol = mix(icol, uIris3, smoothstep(0., .7, gy));
      icol = mix(icol, uIris3 * .4, smoothstep(-.005, -.001, id));
      ec = mix(ec, icol, cFill(id));
      ec = mix(ec, vec3(.02, .005, .005), cFill(cEll(ic, ir * vec2(.42, .72) * uEye2.w)));
      vec2 gp = vec2(ic.x * side, ic.y);
      gl = cFill(length(gp - vec2(ir.x * .3, ir.y * .2)) - ir.x * .3);`,
    extra: `col = mix(col, ink, cFill(fStroke(e, vec2(-er.x * 1.15, -er.y * .38), vec2(er.x * 1.08, er.y * 1.22), .003, .006)) * vis);
      col = mix(col, ink, cFill(fStroke(e, vec2(er.x * 1.04, er.y * 1.15), vec2(er.x * 1.04, -er.y * .5), .005, .0015)) * vis);`,
  });
  const mAt = F.out(C, [0, -0.52, 1]);
  const M = mouth(S, {
    at: mAt, w: 0.066, open: 0.055, hidden: true, line: 0.0035, lift: 0.2,
    coords: `m = vec2(p.x, p.y - ${f(mAt[1])}); gate = step(.12, p.z);`,
    curve: '-.014 * t * t * (1. - 2. * uEye.z)',
    inner: `float fx = abs(m.x) / MW - .5; inner = mix(inner, vec3(.95, .93, .88), cFill(max(abs(fx) * .9 - (v - .55) * .4, .55 - v) * .05));`,
  });
  const cr = F.out(C, [0, 0.2, 1]);
  const crease = `{ vec2 cp = q.xy - ${v2(0, cr[1])}; float cd = fStroke(cp, vec2(.012, -.018), vec2(.03, .03 + uEye.y * .012), .0034, .0012);
    col = mix(col, uLine, cFill(cd) * step(.15, p.z) * (1. - uEye.z) * .85); }`;
  // anger mark on the brow, throbbing when angry
  const va = F.out(C, [0.3, 0.62, 1]), vn = F.n(va), vR = norm(cross([0, 1, 0], vn)), vU = cross(vn, vR);
  const vein = `{ vec3 vd = p - ${v3(va)};
    if (dot(vd, ${v3(vn)}) > -.05) {
      vec2 vp = cRot(.3) * vec2(dot(vd, ${v3(vR)}), dot(vd, ${v3(vU)}));
      vp /= 1. + uEye.y * (.15 + .1 * sin(uFace.w * 14.));
      vec3 vc = mix(uLine, vec3(.75, .04, .03), uEye.y);
      col = mix(col, vc, cFill(mVein(vp)) * (1. - uEye.z) * (1. - uEye.x * .6) * mix(.85, 1., uEye.y));
    } }`;
  def.glslFace = M + E + crease + vein;
}

function parts(P) {
  const rnd = rng(57);
  const tuft = (d, L, w, flow, lift = 0.6) => {
    const n = norm(d); let fl = add(flow, n, -dot(flow, n)); fl = len(fl) < 1e-3 ? [0, 0, -1] : norm(fl);
    const s0 = onBall(n, 1), a = add(onBall(n, 0.85), fl, -w * 0.5);
    const dir = norm(add(fl, n, lift)), tip = add(add(s0, fl, w * 0.2), dir, L);
    const mid = add(s0, n, L * 0.35 + 0.01);
    blade(P, a, mid, tip, {
      w, th: w * 0.6, up: n, nu: 6, nv: 5, skin: 'fur', part: 1, n, nb: 0.7,
      prof: (t) => (t < 0.25 ? 0.7 + 1.2 * t : Math.pow((1 - t) / 0.75, 1.2)),
      ao: (t) => 0.88 + 0.12 * smooth(0.2, 0.7, t),
    });
  };
  // tall, wild crest
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4, r = 0.05 + 0.55 * Math.sqrt(i / 18);
    const d = [Math.cos(a) * r * 0.8, 1, Math.sin(a) * r - 0.12];
    tuft(d, 0.19 - r * 0.14 + rnd() * 0.05, 0.07, [d[0] * 1.3, 0, d[2] - 0.3], 3);
  }
  // shaggy ruff around the sides and chin
  for (const [z, cnt, L0] of [[0.32, 13, 0.11], [-0.08, 14, 0.115], [-0.48, 12, 0.1]]) for (let i = 0; i < cnt; i++) {
    const u = (i + 0.5) / cnt, a = lerp(-0.3, Math.PI + 0.3, u) + (rnd() - 0.5) * 0.1;
    const d = [Math.cos(a), -Math.sin(a), z + (rnd() - 0.5) * 0.1];
    const cheek = 1 + 0.35 * Math.pow(Math.abs(Math.cos(a)), 4) * (z > 0 ? 1 : 0.5);
    const L = L0 * (0.75 + rnd() * 0.5) * cheek * (Math.sin(a) > 0.8 ? 0.75 : 1);
    tuft(d, L, 0.066, [Math.cos(a) * 0.5, -0.6, -0.5], 1.5);
  }
  // short clumps framing the face
  for (const sg of [1, -1]) for (let i = 0; i < 4; i++) {
    const a = lerp(0.15, 1.25, i / 3);
    tuft([sg * Math.cos(a), -Math.sin(a), 0.62], 0.07 + rnd() * 0.02, 0.06, [sg * Math.cos(a), -0.5, -0.3], 1.2);
  }
  for (let i = 0; i < 10; i++) {
    const a = lerp(-1.3, 1.3, i / 9);
    tuft([Math.sin(a), 0.75 + (i % 2) * 0.3, -0.7 - (i % 2) * 0.3], 0.1 + rnd() * 0.03, 0.068, [Math.sin(a) * 0.5, -0.4, -1], 1.3);
  }
  for (let i = 0; i < 20; i++) {
    const a = i * 2.4, r = 0.12 + 0.85 * Math.sqrt(i / 20);
    tuft([Math.cos(a) * r, Math.sin(a) * r + 0.15, -1], 0.08 + rnd() * 0.03, 0.068, [Math.cos(a) * 0.5, -1, -0.3], 1.1);
  }
  P.both(() => {
    ear(P, EAR_A, EAR_B, { w: 0.09, th: 0.042, skin: 'earL', part: 2 });
    band(P, CUFF_A, FORE, 0.05, 0.034, 0.03, { skin: 'elbL', part: 3 });
    band(P, CUFF_L, sub(LEG[2], LEG[1]), 0.053, 0.033, 0.03, { skin: 'calfL', part: 3 });
  });
}

export default make({
  id: 'primeape', size: 1.45, height: 1.0, radius: 0.5, center: 0.5,
  res: 0.007, tris: 3500, aoReach: 0.08, skinSoft: 0.018,
  base: { c: 0xf8ead2, c2: 0xe6d0b4, lo: 0.25, hi: 0.9 },
  colors: {
    arm: 0xf0e0c8, leg: 0xf0e0c8,
    iron: { c: 0x5a5c66, c2: 0x2c2c34 },
    skin: { c: 0xc08858, c2: 0xa66e46, lo: 0, hi: 0.9 },
    nose: { c: 0xf8c8c8, c2: 0xe8a0a8 },
    ear: { c: 0xf4c4c4, c2: 0xd898a0 },
  },
  shiny: { base: { c: 0xc0e4ac, c2: 0xa0cc90 }, iron: { c: 0xe8c048, c2: 0xa87c20 }, skin: { c: 0x7c9a3c, c2: 0x64802c } },
  shinyEyes: { color: 0x3a8a3a, color2: 0x9ad050, color3: 0x1a4a24 },
  line: 0x3a2018, lineCol: [0x6a4a38, 0x3a5a30], ao: 0xe0c0c0, glow: 0xff7040,
  shade: { rim: 0.4, soft: 0.22, ramp: -0.1, shade: 0xfff0f0 },
  mouthBone: 'fur',
  glslHead: HEADGLSL, glsl: bodyGLSL, build, parts, anim, rig,
});
