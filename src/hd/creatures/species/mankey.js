import * as THREE from 'three';
import { add, sub, mix, norm, cross, dot, len, clamp, lerp, smooth, pulse, rng, f, v2, v3, field, eyes, mouth, mirror, clipSet, clip, rot, Spring, pivotAbout, Limb, stepCycle, layTail, bez, spline, boneAt, boneQ, make } from '../families/sandshrew.js';

// Mankey: a furious ball of fur with oversized fists.

const C = [0, 0.47, 0], R = [0.28, 0.265, 0.26];
const ARM = [[0.21, 0.5, 0.0], [0.41, 0.47, 0.03], [0.46, 0.62, 0.1]];
const FIST = [0.5, 0.69, 0.13];
const LEG = [[0.13, 0.31, 0.0], [0.27, 0.22, 0.09], [0.29, 0.09, 0.04]];
const TAIL = [[0, 0.38, -0.19], [0, 0.32, -0.34], [0, 0.33, -0.49], [0, 0.41, -0.6], [0, 0.53, -0.64], [0, 0.63, -0.59], [0, 0.65, -0.49], [0, 0.6, -0.44]];
const EAR_A = [0.155, 0.655, 0.03], EAR_B = [0.265, 0.81, 0.0];
const NOSE = [0, 0.425, 0.255];

const onBall = (d, s = 1) => { const n = norm(d); return [C[0] + n[0] * R[0] * s, C[1] + n[1] * R[1] * s, C[2] + n[2] * R[2] * s]; };

function tailGLSL() {
  const sp = spline(TAIL), N = 10; let acc = 0, g = '';
  for (let i = 0; i < N; i++) {
    const a = sp(i / N), b = sp((i + 1) / N), L = len(sub(b, a));
    g += `{ vec3 ta=${v3(a)}, ba=${v3(sub(b, a))}; float h=clamp(dot(p-ta,ba)/dot(ba,ba),0.,1.); vec3 r=p-(ta+ba*h); float dl=dot(r,r); if(dl<best){best=dl; ts=${f(acc)}+h*${f(L)}; vec3 ax=normalize(ba); tang=atan(r.x, dot(r, vec3(0.,-ax.z,ax.y))+1e-6);} }\n`;
    acc += L;
  }
  return { g, total: acc };
}

const HEADGLSL = /* glsl */`
// jagged fur edge: returns signed distance along a limb, positive on the fur side
float mCuff(vec3 p, vec3 a, vec3 b, float at, float n){
  vec3 ax = normalize(b - a); vec3 X = normalize(cross(vec3(0., 0., 1.), ax)); vec3 Y = cross(ax, X);
  vec3 d = p - a; float ang = atan(dot(d, X), dot(d, Y) + 1e-6) / 6.2831853;
  float c = ang * n, z = abs(fract(c) - .5) * 2.;
  float h = .6 + .8 * fHash(vec2(mod(floor(c), n), 3.));
  return at + (z * z - .35) * .035 * h - dot(d, ax);
}
`;

function bodyGLSL() {
  const T = tailGLSL(), la = len(sub(ARM[2], ARM[1])), ll = len(sub(LEG[2], LEG[1]));
  return /* glsl */`{
  vec3 fur = fPal(0, p.y), skin = fPal(4, p.y);
  col = fur; gSheen = .2;
  if (vExt.w > 1.5) { // ears
    col = mix(fur, mix(uPal2[4], uPal[4], smoothstep(.2, .8, vExt.y)), cFill(vExt.z));
  } else if (vExt.w > .5) { // tufts
    col = fur * mix(.96, 1.03, smoothstep(.3, 1., vExt.y));
  } else {
    float mArm = cLayer(vP0.x), mLeg = cLayer(vP0.y), mTail = cLayer(vP0.z);
    float k = 0.;
    if (mArm > .5) k = fFill(mCuff(q, ${v3(ARM[1])}, ${v3(ARM[2])}, ${f(la * 0.72)}, 9.));
    else if (mLeg > .5) k = fFill(mCuff(q, ${v3(LEG[1])}, ${v3(LEG[2])}, ${f(ll * 0.62)}, 9.));
    else if (mTail > .5) {
      float best = 9., ts = 0., tang = 0.;
      ${T.g}
      float z = abs(fract(tang / 6.2831853 * 7.) - .5) * 2.;
      k = fFill(${f(T.total * 0.55)} + (z * z - .35) * .04 - ts);
    }
    col = mix(fur, skin, k); gSheen = mix(.2, .5, k);
    // snout
    vec3 nd = (p - ${v3(NOSE)}) / vec3(.068, .05, .05);
    float nose = fFill((length(nd) - 1.08) * .05) * step(.2, p.z);
    vec3 nc = mix(uPal2[5], uPal[5], smoothstep(-1., 1., nd.y));
    nc = mix(nc, uPal2[5] * .6, fLine((length(nd) - 1.06) * .05, .0025) * .6);
    float nos = cEll(cRot(-.12) * (q.xy - ${v2(0.02, NOSE[1] - 0.004)}), vec2(.0055, .014));
    nc = mix(nc, uLine * .6, fFill(nos) * step(${f(NOSE[2])}, p.z));
    col = mix(col, nc, nose); gSheen = mix(gSheen, 1., nose); gSpec = .12 * nose;
  }
}`;
}

// ---------- animation ----------
// fw: punch forward. up: raise fist. aux: guard. aux2: fists overhead. fold: fists down. flap: fists wide.
// jaw: legs dangle.
const crouch = { hy: -0.06, lean: 0.15, sq: 0.1, aux: 0.6, angry: 0.6 };
const rage = { lean: -0.2, sq: -0.06, aux2: 1, angry: 1, mouth: 1, shake: 0.8, tLift: 0.5, wag: 1.5, ear: 0.5 };
const wind = { hz: -0.06, hy: -0.04, twist: -0.5, lean: -0.1, hyaw: 0.4, sq: 0.06, fwR: -0.6, upR: 0.2, fwL: 0.5, angry: 1, tCurl: -0.5 };
const jab = { hz: 0.12, hy: -0.03, twist: 0.5, lean: 0.25, hyaw: -0.4, sq: -0.06, fwR: 1.2, upR: -0.2, fwL: -0.3, angry: 1, mouth: 1, fzL: 0.1, tCurl: 0.6 };
const chopUp = { hz: 0.06, y: 0.1, lean: -0.25, aux2: 1, angry: 1, mouth: 1, sq: -0.08, fy: 0.04 };
const chop = { hz: 0.12, hy: -0.07, lean: 0.4, hp: -0.3, fw: 1, up: -0.6, sq: 0.1, angry: 1, mouth: 0.8, tLift: 0.5 };
const inhale = { hz: -0.06, hy: -0.05, lean: -0.25, sq: 0.08, fw: -0.5, up: 0.3, angry: 1, glow: 0.5, tLift: 0.4 };
const exhale = { hz: 0.08, hy: -0.04, lean: 0.3, hp: -0.3, sq: -0.05, fw: -0.6, fold: 0.6, flap: 0.6, angry: 1, mouth: 1.2, glow: 0.6, shake: 0.8, tLift: 0.5, fzL: 0.08 };
const hit = { z: -0.08, hz: -0.04, lean: -0.35, hr: 0.2, sq: 0.12, flap: 1, up: 0.3, hurt: 1, mouth: 0.8, ear: -0.8 };
const cheer = { y: 0.2, sq: -0.1, lean: -0.15, aux2: 1, happy: 1, mouth: 1, blush: 1, wag: 1.5, tLift: 0.5, fy: 0.06, ear: 0.6 };
const land = { hy: -0.06, sq: 0.14, flap: 0.6, happy: 1, mouth: 0.7, blush: 1, wag: 1.5 };
const ko = { down: 1, blink: 1, mouth: 0.4, fold: 1, flap: 0.5, jaw: 1, ear: -0.6, tCurl: 0.8 };
const guard = { hy: -0.06, lean: 0.2, aux: 1, sq: 0.06, angry: 1, blink: 0.2, ear: -0.6 };
const stomp = { hy: -0.02, side: -0.15, fyL: 0.1, fzL: 0.04, upL: 0.6, upR: -0.2, angry: 1, mouth: 1, shake: 0.4, wag: 1.5 };
const slam = { hy: -0.06, sq: 0.1, up: -0.3, fold: 0.4, angry: 1, mouth: 0.8, shake: 0.6, wag: 1.5 };

const anim = {
  plan: 'biped', fall: 'none', stride: 0, lift: 0, cadence: 14, waddle: 0.08, energy: 1.6, breath: 4.5, squash: 0.8,
  battle: { hy: -0.03, lean: 0.12, hp: -0.05, aux: 0.35, fzL: 0.05, fzR: -0.05, angry: 0.6, tLift: 0.3, wag: 0.6, up: 0, fw: 0, bend: 0 },
  windup: { hz: -0.06, hy: -0.05, lean: -0.1, hp: 0.05, sq: 0.08, fw: -0.5, up: 0.2, bend: 0, tLift: 0.3, aux: 0, flap: 0 },
  strike: { hz: 0.1, hy: -0.02, lean: 0.25, hp: -0.15, sq: -0.06, fw: 1, up: -0.2, tLift: 0.2, aux: 0, flap: 0 },
  ...clipSet({
    intro: [1.4, [[0, { ...crouch, sq: 0.18, blink: 1 }], [0.12, crouch], [0.28, { ...rage, y: 0.18, fy: 0.05, shake: 0 }, 'out'], [0.4, { ...crouch, angry: 1 }, 'in'], [0.52, rage, 'back'], [0.64, { ...rage, upL: 0.5, upR: -0.4, side: 0.1 }], [0.74, { ...rage, upL: -0.4, upR: 0.5, side: -0.1 }], [0.84, rage], [1, {}]]],
    attack: [0.9, [[0, {}], [0.2, wind, 'out'], [0.32, jab, 'snap'], [0.42, { ...mirror(wind), hz: 0.06 }], [0.52, mirror(jab), 'snap'], [0.62, chopUp, 'out'], [0.72, chop, 'in'], [0.84, { ...chop, mouth: 0.4 }], [1, {}]]],
    shoot: [0.95, [[0, {}], [0.3, inhale, 'out'], [0.42, exhale, 'snap'], [0.8, { ...exhale, hz: 0.05, shake: 0.5 }], [1, {}]]],
    charge: [1.1, [[0, {}], [0.25, { ...crouch, angry: 1, glow: 0.4, shake: 0.5 }, 'out'], [0.8, { ...crouch, hy: -0.08, angry: 1, mouth: 0.6, glow: 1, shake: 1.2, tLift: 0.6 }], [1, {}]]],
    hit: [0.6, [[0, { ...hit, sq: 0.16 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.12, angry: 1, shake: 0.5, aux: 0.4 }], [1, {}]]],
    faint: [1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, roll: 0.08 }, 'out'], [0.45, { ...ko, down: 0.25, roll: -0.06, jaw: 0.3 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.04, sq: 0.08 }, 'out'], [1, ko]]],
    guard: [0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.78, guard], [1, {}]]],
    happy: [1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.25, upL: 0.4 }, 'out'], [0.8, land, 'in'], [1, {}]]],
    taunt: [1.2, [[0, {}], [0.15, stomp, 'out'], [0.27, slam, 'in'], [0.42, mirror(stomp), 'out'], [0.54, slam, 'in'], [0.68, stomp, 'out'], [0.8, slam, 'in'], [1, {}]]],
  }),
  fidgets: [
    // shadow boxing
    clip(1.8, [[0, {}], [0.15, { aux: 0.6, angry: 0.8, hy: -0.03 }], [0.28, { ...jab, hz: 0.04, mouth: 0 }, 'snap'], [0.4, { aux: 0.6, angry: 0.8, hy: -0.03 }], [0.52, { ...mirror(jab), hz: 0.04, mouth: 0 }, 'snap'], [0.64, { aux: 0.6, angry: 0.8, hy: -0.03 }], [0.76, { ...jab, hz: 0.04, mouth: 0 }, 'snap'], [1, {}]]),
    // little tantrum
    clip(1.6, [[0, {}], [0.2, { ...rage, shake: 0.6 }, 'back'], [0.35, { ...rage, upL: 0.5, upR: -0.4, side: 0.12 }], [0.5, { ...rage, upL: -0.4, upR: 0.5, side: -0.12 }], [0.65, { ...rage, upL: 0.5, upR: -0.4, side: 0.12 }], [0.8, { ...rage, shake: 0.3 }], [1, {}]]),
    // suspicious look around
    clip(2.4, [[0, {}], [0.15, { hyaw: 0.8, twist: 0.4, angry: 0.5 }, 'out'], [0.45, { hyaw: 0.8, twist: 0.4, angry: 0.5 }], [0.6, { hyaw: -0.8, twist: -0.4, angry: 0.5 }, 'out'], [0.85, { hyaw: -0.8, twist: -0.4, angry: 0.5 }], [1, {}]]),
  ],
};

const POSE = {
  rest: ARM[2], guard: [0.14, 0.47, 0.37], over: [0.36, 0.8, 0.08], down: [0.38, 0.34, 0.1], wide: [0.54, 0.56, 0.06],
  punch: [0.14, 0.5, 0.5], back: [0.42, 0.56, -0.14],
};

function rig(ctx) {
  const { B } = ctx;
  const sides = ['L', 'R'].map((s, i) => ({
    s, sg: i ? -1 : 1, i,
    arm: new Limb(ctx, 'sh' + s, 'elb' + s, 'fist' + s, [0.6, -1, -0.3]),
    leg: new Limb(ctx, 'thigh' + s, 'calf' + s, 'foot' + s, [0.6, 0.2, 1]),
  }));
  const tail = TAIL.slice(0, -1).map((_, i) => B['tail' + i]);
  const hc = new THREE.Vector3(), tgt = new THREE.Vector3(), hq = new THREE.Quaternion(), aq = new THREE.Quaternion(), fq = new THREE.Quaternion(), e = new THREE.Euler();
  const bob = new Spring(150, 10); let py = 0, wag = 0, calm = 1;
  return (c) => {
    const { o, t, dt, mv, bat, gait } = c;
    const dn = clamp(o.down, 0, 1), free = clamp(o.jaw, 0, 1), live = 1 - dn;
    const y = o.y + o.hy; if (dt > 0) bob.v += clamp((y - py) / dt, -3, 3) * dt * 3; py = y;
    const lag = clamp(bob.step(0, dt), -0.08, 0.08);
    wag += dt * (3 + o.wag * 5 + mv * 5);
    calm += ((c.clip ? 0.3 : 1) - calm) * Math.min(1, dt * 8);
    const hop = Math.abs(Math.sin(t * 7)) * (0.012 + 0.02 * bat) * (1 - mv) * live * calm;
    B.hips.position.y += hop + Math.abs(Math.sin(gait)) * 0.03 * mv;
    B.hips.rotation.z += Math.sin(gait) * 0.06 * mv;
    boneQ(c, B.hips, hq);

    for (const S of sides) {
      const { s, sg, i } = S;
      let p = POSE.rest.slice();
      p = mix(p, POSE.guard, clamp(o.aux, 0, 1));
      p = mix(p, POSE.over, clamp(o.aux2, 0, 1));
      p = mix(p, POSE.wide, clamp(o.flap, 0, 1));
      p = mix(p, POSE.down, clamp(o.fold, 0, 1));
      const fw = o['fw' + s] * (1 - mv * 0.8), up = o['up' + s];
      if (fw > 0) p = mix(p, POSE.punch, Math.min(fw, 1.1)); else p = mix(p, POSE.back, Math.min(-fw, 1));
      p[1] += up * 0.15 - lag;
      // restless fists
      const ph = t * (5 + bat * 3) + i * Math.PI;
      p[1] += Math.sin(ph) * (0.015 + 0.02 * bat) * live * calm;
      p[2] += Math.cos(ph) * 0.012 * live * calm + Math.sin(gait + i * Math.PI) * 0.1 * mv;
      p[1] -= 0.06 * mv;
      // keep fists outside the body
      const d = sub(p, C), dl = len(d);
      if (dl < 0.37) p = add(C, d, 0.37 / dl);
      boneAt(c, B.hips, [p[0] * sg - C[0], p[1] - C[1], p[2] - C[2]], tgt);
      // punches aim straight ahead whatever the torso is doing
      const aim = clamp(fw, 0, 1);
      if (aim > 0) { boneAt(c, B.hips, null, hc); hc.x += p[0] * sg; hc.y += p[1] - C[1]; hc.z += p[2]; tgt.lerp(hc, aim); }
      fq.setFromEuler(e.set(aim * 1.4 + clamp(o.fold, 0, 1) * 1.2 + o.aux * 0.4, 0, sg * 0.2 * aim, 'YXZ'));
      if (aim < 1) { aq.copy(fq).premultiply(hq); fq.copy(aq.slerp(fq, aim)); }
      S.arm.up.position.z += aim * 0.06; S.arm.up.position.x -= sg * aim * 0.02;
      S.arm.solve(tgt, fq);

      const tw = pulse(t, 3.1, 0.2, i * 1.1);
      rot(B['ear' + s], sg, -o.ear * 0.3 + lag * 3, 0, o.ear * 0.15 - tw * 0.2);

      const [st, lf] = stepCycle(gait + i * Math.PI, 0.5);
      rot(S.leg.up, sg, -0.15 * free, 0, 0.3 * free); rot(S.leg.lo, sg, 0.2 * free, 0, 0);
      const fy = o['fy' + s];
      S.leg.place(o.fx, fy + lf * 0.08 * mv, o['fz' + s] + st * 0.12 * mv, lf * 0.3 * mv - fy * 2, 0, 0, free);
    }
    tail.forEach((b, i) => {
      const k = (i + 1) / tail.length;
      const w = Math.sin(wag - i * 0.8) * (0.07 + 0.12 * o.wag) * (0.5 + k) * live;
      b.rotation.set(((i < 3 ? o.tLift * 0.15 : -o.tLift * 0.05) + Math.sin(wag * 0.7 - i) * 0.03 - lag * 2) * live, (w + o.tCurl * 0.15 + (i === 0 ? -0.7 : i < 3 ? -0.12 : 0)) * live, 0);
    });
    if (dn > 0) { pivotAbout(c, C, -dn * 1.3, 0, dn * 0.2); c.pivot.position.y -= dn * 0.2; layTail(c, tail[0], TAIL[4], [0.8, 0.1, 0.6], dn); }
  };
}

function build(S, def) {
  S.bone('hips', 'root', C);
  S.ball(C, R);
  S.both(() => S.ball(add(C, [0.08, -0.05, 0.04]), [0.2, 0.18, 0.2], { k: 0.05 }));
  const F = field(S);
  S.F = F;
  S.ball(NOSE, [0.068, 0.05, 0.05], { k: 0.012 });
  S.both(() => {
    S.bone('earL', 'hips', EAR_A);
  });

  S.shell({ tris: 7000, res: 0.005, floor: 0, group: 'limb' }, () => {
    S.both(() => {
      S.with({ color: 'arm' }, () => {
        S.bone('shL', 'hips', ARM[0]); S.bone('elbL', 'shL', ARM[1]); S.bone('fistL', 'elbL', ARM[2]);
        S.limb(ARM[0], ARM[1], 0.05, 0.036, { bone: 'shL' });
        S.limb(ARM[1], ARM[2], 0.036, 0.04, { bone: 'elbL', k: 0.015 });
        // fist: palm, three curled fingers, thumb
        S.with({ bone: 'fistL' }, () => {
          S.limb(ARM[2], FIST, 0.04, 0.055, { k: 0.02 });
          S.ball(FIST, [0.075, 0.068, 0.062], { k: 0.02, rot: [0, 0, -0.4] });
          for (let i = -1; i <= 1; i++) {
            const o = [i * 0.044, -i * 0.018, 0], b = add(FIST, o);
            S.limb(add(b, [0, 0.05, 0.0]), add(b, [0.005, 0.03, 0.065]), 0.029, 0.029, { k: 0.006 });
            S.limb(add(b, [0.005, 0.03, 0.065]), add(b, [-0.01, -0.03, 0.065]), 0.029, 0.026, { k: 0.006 });
          }
          S.limb(add(FIST, [-0.065, -0.02, 0.01]), add(FIST, [-0.025, -0.04, 0.085]), 0.028, 0.024, { k: 0.008 });
        });
      });
      S.with({ color: 'leg' }, () => {
        S.bone('thighL', 'hips', LEG[0]); S.bone('calfL', 'thighL', LEG[1]); S.bone('footL', 'calfL', LEG[2]);
        S.limb(LEG[0], LEG[1], 0.065, 0.045, { bone: 'thighL' });
        S.limb(LEG[1], LEG[2], 0.045, 0.037, { bone: 'calfL', k: 0.02 });
        S.with({ bone: 'footL' }, () => {
          const a = [LEG[2][0], 0.05, LEG[2][2]];
          S.limb(LEG[2], a, 0.036, 0.04, { k: 0.015 });
          for (const [ang, L] of [[-0.15, 0.13], [0.75, 0.13], [Math.PI + 0.3, 0.08]]) {
            const d = [Math.sin(ang), 0, Math.cos(ang)];
            const m = add(add(a, d, L * 0.55), [0, -0.005, 0]), tip = [a[0] + d[0] * L, 0.026, a[2] + d[2] * L];
            S.limb(a, m, 0.034, 0.03, { k: 0.015 }); S.limb(m, tip, 0.03, 0.028, { k: 0.01 });
          }
        });
      });
    });
    S.with({ color: 'tail' }, () => {
      const names = S.chain('tail', 'hips', TAIL, null, { kind: 'none', bare: true });
      S.tube(TAIL, [0.035, 0.03, 0.028, 0.028, 0.03, 0.032, 0.032, 0.026], { bones: names, sub: 3 });
    });
  });

  const E = eyes(S, F, {
    from: C, dir: [0.42, 0.14, 1], front: 0.3, w: 0.07, h: 0.05, tilt: -0.36, line: 0.0055, lineLo: 0.6,
    color: 0xe8501e, color2: 0xffa040, color3: 0x8a1a10, anger: 0.35, closedW: 0.05, closedT: 0.006, blushAt: [0.03, -0.07],
    shape: `float tri = cTri(e, vec2(-er.x, -er.y * .35), vec2(er.x * .9, -er.y * .7), vec2(er.x * .85, er.y * 1.05)) - er.y * .15;
      shape = fSmax(tri, cEll(e - vec2(er.x * .15, 0.), er * vec2(1.3, 1.25)), er.y * .3);`,
    fill: `vec2 ic = ip - vec2(-er.x * .15, -er.y * .15); vec2 ir = vec2(er.y * .56, er.y * 1.05);
      float id = cEll(ic, ir), gy = ic.y / ir.y;
      vec3 icol = mix(uIris2, uIris, smoothstep(-.8, -.1, gy)); icol = mix(icol, uIris3, smoothstep(0., .7, gy));
      icol = mix(icol, uIris3 * .4, smoothstep(-.005, -.001, id));
      ec = mix(ec, icol, cFill(id));
      ec = mix(ec, vec3(.02, .005, .005), cFill(cEll(ic, ir * vec2(.38, .7) * uEye2.w)));
      vec2 gp = vec2(ic.x * side, ic.y);
      gl = cFill(length(gp - vec2(ir.x * .3, ir.y * .25)) - ir.x * .3);`,
    extra: `col = mix(col, ink, cFill(fStroke(e, vec2(-er.x * 1.12, -er.y * .32), vec2(er.x * .98, er.y * 1.18), .003, .0055)) * vis);`,
  });
  const mAt = F.out(C, [0, -0.5, 1]);
  const M = mouth(S, {
    at: mAt, w: 0.06, open: 0.05, hidden: true, line: 0.0035, lift: 0.2,
    coords: `m = vec2(p.x, p.y - ${f(mAt[1])}); gate = step(.12, p.z);`,
    curve: '-.012 * t * t * (1. - 2. * uEye.z)',
    inner: `float fx = abs(m.x) / MW - .5; inner = mix(inner, vec3(.95, .93, .88), cFill(max(abs(fx) * .9 - (v - .6) * .4, .6 - v) * .05));`,
  });
  // frown creases between the eyes
  const cr = F.out(C, [0, 0.2, 1]);
  const crease = `{ vec2 cp = q.xy - ${v2(0, cr[1])}; float cd = fStroke(cp, vec2(.012, -.015), vec2(.026, .025 + uEye.y * .01), .0032, .0012);
    col = mix(col, uLine, cFill(cd) * step(.15, p.z) * (1. - uEye.z) * .85); }`;
  def.glslFace = M + E + crease;
}

function parts(P) {
  const rnd = rng(56);
  // A fur clump lying along the surface; `flow` is the direction it combs toward.
  const tuft = (d, L, w, flow, lift = 0.6) => {
    const n = norm(d); let fl = add(flow, n, -dot(flow, n)); fl = len(fl) < 1e-3 ? [0, 0, -1] : norm(fl);
    const s0 = onBall(n, 1), a = add(onBall(n, 0.85), fl, -w * 0.5);
    const dir = norm(add(fl, n, lift)), tip = add(add(s0, fl, w * 0.2), dir, L);
    const mid = add(s0, n, L * 0.35 + 0.01);
    P.sweep(bez(a, mid, tip), (t) => { const r = w * (t < 0.25 ? 0.7 + 1.2 * t : Math.pow((1 - t) / 0.75, 1.15)) + 0.001; return [r, r * 0.6]; },
      { up: n, nu: 8, nv: 6, w: 'hips', part: 1, n, nb: 0.7, ao: (t) => 0.88 + 0.12 * smooth(0.2, 0.7, t) });
  };
  // crown crest
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4, r = 0.05 + 0.5 * Math.sqrt(i / 15);
    const d = [Math.cos(a) * r * 0.75, 1, Math.sin(a) * r - 0.1];
    tuft(d, 0.14 - r * 0.1 + rnd() * 0.03, 0.068, [d[0] * 1.2, 0, d[2] - 0.25], 3);
  }
  // silhouette ruff around the sides and chin
  for (const [z, cnt, L0] of [[0.3, 11, 0.085], [-0.1, 12, 0.08], [-0.5, 11, 0.07]]) for (let i = 0; i < cnt; i++) {
    const u = (i + 0.5) / cnt, a = lerp(-0.25, Math.PI + 0.25, u) + (rnd() - 0.5) * 0.1;
    const d = [Math.cos(a), -Math.sin(a), z + (rnd() - 0.5) * 0.1];
    const L = L0 * (0.75 + rnd() * 0.5) * (Math.sin(a) > 0.8 ? 0.75 : 1);
    tuft(d, L, 0.062, [Math.cos(a) * 0.5, -0.6, -0.5], 1.3);
  }
  for (let i = 0; i < 9; i++) { // behind the crown
    const a = lerp(-1.3, 1.3, i / 8);
    tuft([Math.sin(a), 0.75 + (i % 2) * 0.3, -0.7 - (i % 2) * 0.3], 0.07 + rnd() * 0.02, 0.065, [Math.sin(a) * 0.5, -0.5, -1], 1.1);
  }
  // a few clumps down the back
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, r = 0.15 + 0.75 * Math.sqrt(i / 14);
    tuft([Math.cos(a) * r, Math.sin(a) * r + 0.2, -1], 0.06 + rnd() * 0.02, 0.065, [Math.cos(a) * 0.5, -1, -0.3], 0.9);
  }
  P.both(() => {
    const ax = norm(sub(EAR_B, EAR_A)), L = len(sub(EAR_B, EAR_A));
    let n = norm([0.3, 0.1, 1]); const X = norm(cross(ax, n)); n = cross(X, ax);
    const root = add(EAR_A, ax, -0.04);
    P.grid(20, 10, (u, t) => {
      const a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const w = t >= 1 ? 0 : 0.085 * Math.pow(1 - t, 0.9);
      const th = t >= 1 ? 0 : 0.04 * Math.pow(1 - t, 0.8);
      const cup = s > 0 ? -0.025 * (1 - c * c) * (1 - t) : 0;
      const p = add(add(add(root, ax, t * (L + 0.04)), X, c * w), n, s * th + cup);
      return { p, w: 'earL', ext: [c, t, Math.max((Math.abs(c) - 0.66) * 0.08, (t - 0.8) * 0.15, -s * 0.05), 2], ao: 0.8 + 0.2 * smooth(0.1, 0.5, t) };
    }, { wrap: true, flip: true });
  });
}

export default make({
  id: 'mankey', size: 1.1, height: 0.9, radius: 0.5, center: 0.45,
  res: 0.006, tris: 5000, aoReach: 0.08, skinSoft: 0.015,
  base: { c: 0xfbf0dc, c2: 0xead6bc, lo: 0.2, hi: 0.8 },
  colors: {
    arm: 0xf0e0c8, leg: 0xf0e0c8, tail: 0xf0e0c8,
    skin: { c: 0xc08858, c2: 0xa87048, lo: 0, hi: 0.8 },
    nose: { c: 0xf8c8c8, c2: 0xe8a0a8 },
  },
  shiny: { base: { c: 0xa8e0a0, c2: 0x86c888 }, skin: { c: 0x8a6a50, c2: 0x70543e } },
  line: 0x3a2018, lineCol: [0x6a4a38, 0x4a5a34], ao: 0xe0c0c0, glow: 0xff9060,
  shade: { rim: 0.4, soft: 0.22, ramp: -0.1, shade: 0xfff0f0 },
  glslHead: HEADGLSL, glsl: bodyGLSL(), build, parts, anim, rig,
});
