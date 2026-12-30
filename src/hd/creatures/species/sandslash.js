import { add, sub, mul, mix, norm, cross, clamp, lerp, smooth, pulse, rng, f, field, eyes, mouth, mirror, clipSet, clip, rot, Spring, pivotAbout, Limb, stepCycle, make } from '../families/sandshrew.js';
import { stance, blade } from '../families/arbok.js';

// Sandslash: a hunched digger with a mantle of quills and two long claws on each hand.

const SH = [0.15, 0.52, 0.08], EL = [0.265, 0.44, 0.13], WR = [0.265, 0.41, 0.25];
const HAND = add(WR, [-0.005, -0.01, 0.035]);
const HIP = [0.13, 0.3, -0.08], KNEE = [0.205, 0.19, 0.03], ANK = [0.21, 0.075, -0.04];
const THIGH = [0.19, 0.235, -0.03];
const TAIL = [[0, 0.3, -0.16], [0, 0.25, -0.3], [0, 0.225, -0.41], [0, 0.225, -0.51], [0, 0.245, -0.6], [0, 0.275, -0.67]];
const TAILR = [0.135, 0.112, 0.086, 0.06, 0.034, 0.008];
const HEAD = [0, 0.66, 0.17];
const EAR_A = [0.1, 0.74, 0.18], EAR_B = [0.25, 0.87, 0.07];
// Quill groups: [bone, parent, pivot deep inside the body]
const QUILLS = [['quillH', 'head', [0, 0.58, 0.14]], ['quillA', 'chest', [0, 0.5, 0.06]], ['quillB', 'chest', [0, 0.43, 0.02]], ['quillC', 'hips', [0, 0.35, -0.02]]];

const bodyGLSL = /* glsl */`{
  vec3 hide = fPal(0, p.y);
  if (vExt.w > .5) {
    if (vExt.w < 1.5) { // claws
      col = mix(uPal2[5], uPal[5], smoothstep(.15, .6, vExt.y)); gSheen = 1.2; gSpec = .18;
    } else if (vExt.w < 2.5) { // ears and horn
      col = hide * mix(.94, 1.04, smoothstep(.2, 1., vExt.y)); gSheen = .6; gSpec = .04;
    } else { // quills
      col = mix(uPal2[6], uPal[6], smoothstep(.15, .85, vExt.y));
      col *= mix(.9, 1.06, smoothstep(-.6, .8, vExt.z));
      gSheen = .8; gSpec = .06;
    }
  } else {
    float mArm = cLayer(vP0.x), mLeg = cLayer(vP0.y), mTail = cLayer(vP0.z);
    float limb = max(max(mArm, mLeg), mTail);

    // cream cheeks, chin and belly; a yellow stripe runs down the snout to its tip
    float zf = p.z - .14;
    float cheekY = .7 - .45 * max(zf - .06, 0.) + .4 * max(q.x - .12, 0.);
    float stripe = mix(.062, .024, smoothstep(.08, .3, zf));
    float under = .615 - .3 * zf;
    float face = fSmax(p.y - cheekY, cSmin(stripe - q.x, p.y - under, .015), .015);
    face = fSmax(face, -.02 - zf + (p.y - .62) * 1.2, .04);
    face = max(face, .46 - p.y);
    float bang = atan(q.x, p.z + .03 + 1e-6);
    float bw = .95 - 4.5 * (p.y - .36) * (p.y - .36);
    float belly = fSmax((bang - bw) * .2, .1 - p.y, .04);
    belly = fSmax(belly, p.y - (.6 - .5 * max(zf, 0.)), .03);
    float skinD = cSmin(face, belly, .06);
    float skin = fFill(skinD) * (1. - limb);

    // darker hide under the mantle
    float mantle = fFill(max(p.z - (.0 + (p.y - .5) * .4), .28 - p.y)) * (1. - limb);
    vec3 hc = mix(hide, uPal2[6] * .9, mantle * (1. - smoothstep(.62, .7, p.y)));
    hc = mix(hc, uPal[4], fLine(skinD, .0026) * (1. - limb) * .5);
    hc *= mix(.92, 1., smoothstep(0., .025, skinD + limb));
    vec3 sc = fPal(7, p.y);
    sc *= mix(vec3(.86, .8, .8), vec3(1.), smoothstep(0., .035, -skinD));
    col = mix(hc, sc, skin);
    gSheen = mix(.6, .15, skin);
    gSpec = .04 * (1. - skin);
  }
}`;

// ---------- animation ----------
// aux: curl. aux2: draw arms inward. fold: roll in. flap: wrap tail. jaw: tuck legs. puff: flare quills.
const crouch = { hy: -0.06, lean: 0.2, hp: 0.05, sq: 0.08, fw: 0.1, bend: 0.3 };
const curl = { aux: 1, hy: -0.09, lean: 0.5, hp: 0.5, fw: 0.35, up: 0.1, aux2: 0.6, bend: 0.6, blink: 1, flap: 1, jaw: 1, sq: 0.04, puff: 0.8 };
const roar = { lean: -0.22, hp: -0.25, sq: -0.06, up: 0.7, fw: 0.5, aux2: -0.2, mouth: 1, angry: 0.8, tLift: 0.5, wag: 1, ear: 0.4, puff: 1 };
const wind = { hz: -0.07, hy: -0.05, twist: -0.5, lean: -0.1, hyaw: 0.4, sq: 0.07, upR: 1.0, fwR: 0.8, fwL: 0.3, angry: 1, mouth: 0.3, tCurl: -0.5, puff: 0.4 };
const strike = { hz: 0.13, hy: -0.04, twist: 0.55, lean: 0.3, hyaw: -0.45, hp: -0.25, sq: -0.06, upR: 0.05, fwR: 0.6, aux2: 0.3, fwL: -0.4, upL: 0.4, angry: 1, mouth: 1, fzL: 0.09, tCurl: 0.6, puff: 0.6 };
const scoop = { hy: -0.06, hz: -0.05, lean: 0.3, hp: -0.2, fw: -0.2, up: 0.6, sq: 0.08, angry: 0.8, glow: 0.3 };
const fling = { hz: 0.06, lean: -0.12, hp: -0.15, fw: 1.0, up: 0.35, sq: -0.06, angry: 1, mouth: 1, tLift: 0.5, glow: 0.4, puff: 1 };
const hit = { z: -0.07, hz: -0.04, lean: -0.3, hp: -0.25, hr: 0.15, sq: 0.1, up: 0.6, fw: 0.4, hurt: 1, mouth: 0.7, ear: -0.6, puff: 0.8 };
const cheer = { y: 0.16, sq: -0.08, lean: -0.12, hp: -0.2, up: 1.0, fw: 0.6, happy: 1, mouth: 0.9, blush: 1, wag: 1.5, tLift: 0.6, fy: 0.04, ear: 0.5, puff: 0.5 };
const land = { hy: -0.06, sq: 0.12, up: 0.4, fw: 0.2, happy: 1, mouth: 0.6, blush: 1, wag: 1.5, ear: -0.3 };
const ko = { down: 1, blink: 1, mouth: 0.3, upL: 0.5, upR: 0, fwL: 0.2, fwR: 0.5, hp: -0.15, hr: 0.25, jaw: 0.6, tCurl: 0.9, ear: -0.5, puff: -1 };
const whet = (a) => ({ hy: -0.02, lean: 0.08, aux2: 0.7, fwL: 0.3 + a * 0.25, fwR: 0.3 - a * 0.25, hp: 0.2, angry: 0.8 });

const anim = {
  plan: 'biped', fall: 'none', headAmp: 0.6, stride: 0, lift: 0, cadence: 12, waddle: 0.08, wagRate: 2.4, squash: 0.7,
  battle: stance({ hy: -0.035, lean: 0.14, hp: -0.12, up: 0.2, fw: 0.3, bend: 0.2, fzL: 0.05, fzR: -0.05, angry: 0.5, tLift: 0.15, wag: 0.2, puff: 0.3 }),
  windup: stance({ hz: -0.07, hy: -0.05, lean: -0.1, hp: 0.1, sq: 0.08, up: 0.5, fw: -0.3, bend: 0.2, tLift: 0.3, angry: 1, puff: 0.6 }),
  strike: stance({ hz: 0.12, hy: -0.03, lean: 0.25, hp: -0.15, sq: -0.06, up: 0.2, fw: 0.8, tLift: 0.1, angry: 1, mouth: 1, puff: 0.6 }),
  ...clipSet({
    // rolls in as a spiny ball, then springs open
    intro: [1.5, [[0, { ...curl, fold: 0.5 }], [0.28, { ...curl, fold: 0 }, 'out'], [0.4, { ...crouch, angry: 0.6 }], [0.55, { ...roar, y: 0.08, shake: 0.4 }, 'back'], [0.82, { ...roar, shake: 0.2 }], [1, {}]]],
    attack: [0.85, [[0, {}], [0.25, wind, 'out'], [0.4, strike, 'snap'], [0.5, { ...strike, upL: 0.9, fwL: 0.5, aux2: 0.2 }], [0.62, mirror(strike), 'snap'], [0.78, { ...mirror(strike), hz: 0.1, mouth: 0.5 }], [1, {}]]],
    shoot: [0.9, [[0, {}], [0.3, scoop, 'out'], [0.45, fling, 'snap'], [0.75, { ...fling, fw: 0.9, mouth: 0.7 }], [1, {}]]],
    charge: [1.1, [[0, {}], [0.25, { ...crouch, angry: 1, glow: 0.4, shake: 0.4, fw: 0.3, aux2: 0.4, puff: 0.5 }, 'out'], [0.8, { ...crouch, hy: -0.07, angry: 1, mouth: 0.4, glow: 1, shake: 1, fw: 0.35, aux2: 0.5, tLift: 0.5, puff: 1.2 }], [1, {}]]],
    hit: [0.6, [[0, { ...hit, sq: 0.14 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.1, hp: 0.1, angry: 0.6, blink: 0.4 }], [1, {}]]],
    faint: [1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, roll: 0.08 }, 'out'], [0.45, { ...ko, down: 0.25, roll: -0.05, hp: 0.3 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.03 }, 'out'], [1, ko]]],
    guard: [1.0, [[0, {}], [0.22, { ...curl, glow: 0.4, puff: 1.2 }, 'out'], [0.5, { ...curl, shake: 0.3, glow: 0.2 }], [0.78, curl], [1, {}]]],
    happy: [1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]],
    taunt: [1.2, [[0, {}], [0.15, whet(0), 'out'], [0.28, whet(1), 'snap'], [0.42, whet(-1), 'snap'], [0.56, whet(1), 'snap'], [0.75, { ...roar, puff: 1, shake: 0.3 }, 'back'], [1, {}]]],
  }),
  fidgets: [
    // sniff the ground
    clip(2.6, [[0, {}], [0.2, { lean: 0.35, hp: 0.3, hy: -0.04 }], [0.3, { lean: 0.35, hp: 0.18, hy: -0.04 }], [0.4, { lean: 0.35, hp: 0.32, hy: -0.04, hyaw: 0.2 }], [0.5, { lean: 0.35, hp: 0.18, hy: -0.04, hyaw: 0.2 }], [0.72, { lean: 0.05, hp: -0.2, hyaw: -0.3, hr: 0.2, ear: 0.5 }], [1, {}]]),
    // sharpen the claws
    clip(2.0, [[0, {}], [0.18, { ...whet(0), angry: 0.2 }], [0.3, { ...whet(1), angry: 0.2 }], [0.42, { ...whet(-1), angry: 0.2 }], [0.54, { ...whet(1), angry: 0.2 }], [0.66, { ...whet(-1), angry: 0.2 }], [0.82, { aux2: 0.2, happy: 1, wag: 1 }], [1, {}]]),
    // shake out the quills
    clip(1.6, [[0, {}], [0.2, { puff: 1.2, side: 0.15, twist: 0.3, blink: 1 }, 'out'], [0.35, { puff: 1.2, side: -0.15, twist: -0.3, blink: 1 }], [0.5, { puff: 1.2, side: 0.12, twist: 0.25, blink: 1 }], [0.65, { puff: 0.8, side: -0.08, twist: -0.15, blink: 0.5 }], [1, {}]]),
    clip(2.4, [[0, {}], [0.2, { hyaw: 0.55, hr: 0.15, twist: 0.25, ear: 0.4 }], [0.45, { hyaw: 0.55, hr: 0.15, twist: 0.25 }], [0.65, { hyaw: -0.5, hr: -0.12, twist: -0.2, ear: 0.4 }], [0.85, { hyaw: -0.5, hr: -0.12, twist: -0.2 }], [1, {}]]),
  ],
};

function rig(ctx) {
  const { B } = ctx;
  const legs = ['L', 'R'].map((s) => new Limb(ctx, 'thigh' + s, 'calf' + s, 'paw' + s, [0.3, 0, 1]));
  const tail = [0, 1, 2, 3, 4].map((i) => B['tail' + i]);
  const earS = new Spring(160, 9), qs = new Spring(180, 10); let prevY = 0, wag = 0;
  return (c) => {
    const { o, t, dt, mv, gait } = c;
    const cu = clamp(o.aux, 0, 1), dn = clamp(o.down, 0, 1), tuck = clamp(o.jaw, 0, 1);
    const y = o.y + o.hy; if (dt > 0) earS.v += clamp((y - prevY) / dt, -3, 3) * dt * 30; prevY = y;
    const es = clamp(earS.step(0, dt), -0.5, 0.5);
    wag += dt * (2.4 + o.wag * 5 + mv * 4);

    B.hips.rotation.x += cu * 0.2;
    B.chest.rotation.x += cu * 0.15;
    B.head.rotation.x += cu * 0.15;
    B.hips.position.y += Math.abs(Math.cos(gait)) * 0.014 * mv;
    B.chest.scale.setScalar(1); B.head.scale.setScalar(1);

    const flare = clamp(qs.step(clamp(o.puff, -1, 1.3), dt), -1.2, 1.5);
    QUILLS.forEach(([n], i) => {
      const b = B[n], br = Math.sin(t * 2.6 - i) * 0.006 * (1 - dn);
      b.scale.setScalar(1 + flare * 0.1 + br);
      b.rotation.x = -flare * 0.08 * (i === 3 || i === 0 ? 0.3 : 1) + es * 0.08;
    });

    ['L', 'R'].forEach((s, i) => {
      const sg = i ? -1 : 1, up = o['up' + s], fw = o['fw' + s];
      const idle = Math.sin(t * 2.6 + i) * 0.04;
      rot(B['arm' + s], sg, -fw * 0.85 + idle, up * 0.55 - o.aux2 * 0.45, up * 0.55, 'YXZ');
      rot(B['fore' + s], sg, -o.bend * 0.4, -o.aux2 * 0.25, 0);
      rot(B['hand' + s], sg, Math.sin(t * 2.1 + sg) * 0.07 + cu * 0.2, -cu * 0.6, 0);
      const tw = pulse(t, 4.3, 0.25, i * 1.7) + pulse(t, 4.3, 0.2, i * 1.7 - 0.3);
      rot(B['ear' + s], sg, -o.ear * 0.25 - es * 0.35 - cu * 0.4, 0, o.ear * 0.12 - tw * 0.2);

      const [st, lf] = stepCycle(gait + i * Math.PI);
      const L = legs[i];
      rot(L.up, sg, -0.6 * tuck, 0, 0.25 * dn); rot(L.lo, sg, 0.5 * tuck, 0, 0); rot(L.end, sg, 0.5 * tuck, 0, 0);
      L.up.position.y += 0.03 * cu; L.up.scale.setScalar(1 - 0.08 * cu);
      const lift = o['fy' + s] + lf * 0.06 * mv;
      L.place(o.fx, lift, o['fz' + s] + st * 0.09 * mv, lf * 0.25 * mv + o['fy' + s] * 4, 0, 0, tuck);
    });
    tail.forEach((b, i) => {
      const k = (i + 1) / 5;
      const w = Math.sin(wag - i * 0.7) * (0.06 + 0.16 * o.wag) * (0.6 + k * 0.6) * (1 - dn);
      b.rotation.set(Math.max(o.tLift, -0.1) * 0.12 + (i === 0 ? cu * 0.3 : 0) + Math.sin(wag * 0.5 - i) * 0.015 * (1 - dn), (w + o.tCurl * 0.16 + o.flap * 0.42) * (1 - dn) + dn * 0.08, 0);
    });
    if (o.fold > 0.001) { pivotAbout(c, [0, 0.38, 0], -o.fold * Math.PI * 2, 0, 0); c.pivot.position.z -= o.fold * 0.8; }
    if (dn > 0) { pivotAbout(c, [0, 0.35, 0], -dn * 0.25, 0, dn * 1.4); c.pivot.position.x += dn * 0.2; }
  };
}

function build(S, def) {
  S.bone('hips', 'root', [0, 0.3, -0.08]);
  S.ball([0, 0.33, -0.07], [0.205, 0.185, 0.21]);
  S.both(() => S.ball([0.13, 0.32, -0.05], [0.1, 0.12, 0.15], { k: 0.06 }));
  S.ball([0, 0.33, 0.01], [0.165, 0.16, 0.17], { k: 0.06 });
  S.bone('chest', 'hips', [0, 0.42, -0.05]);
  S.ball([0, 0.5, -0.02], [0.19, 0.17, 0.2], { k: 0.1 });
  S.ball([0, 0.59, 0.03], [0.17, 0.15, 0.17], { k: 0.1 });
  S.ball([0, 0.53, 0.12], [0.13, 0.12, 0.13], { k: 0.1 });
  S.bone('head', 'chest', [0, 0.58, 0.09]);
  S.ball(HEAD, [0.17, 0.15, 0.175], { k: 0.08 });
  // long pointed snout
  S.limb([0, 0.69, 0.22], [0, 0.565, 0.42], 0.13, 0.034, { k: 0.06 });
  S.limb([0, 0.62, 0.21], [0, 0.552, 0.39], 0.115, 0.03, { k: 0.07 });
  S.both(() => S.ball([0.075, 0.625, 0.22], [0.095, 0.09, 0.115], { k: 0.06 }));
  const F = (S.F = field(S));
  for (const [n, par, at] of QUILLS) S.bone(n, par, at);

  S.both(() => {
    S.bone('earL', 'head', EAR_A);
    S.with({ group: 'leg', color: 'leg' }, () => {
      S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('pawL', 'calfL', ANK);
      S.ball(THIGH, [0.11, 0.14, 0.14], { bone: 'thighL', k: 0.03, rot: [-0.4, 0, 0] });
      S.limb(add(KNEE, [0.005, -0.02, -0.02]), ANK, 0.068, 0.048, { bone: 'calfL', k: 0.03 });
      S.ball(add(ANK, [0.005, -0.035, 0.04]), [0.058, 0.042, 0.08], { bone: 'pawL', k: 0.025, rot: [0, 0.25, 0] });
    });
  });
  S.with({ group: 'tail', color: 'tail' }, () => {
    const names = S.chain('tail', 'hips', TAIL, TAILR, { kind: 'none', bare: true });
    S.tube(TAIL, TAILR, { bones: names, k: 0.07, sub: 3 });
  });
  S.shell({ tris: 2600, group: 'arm', color: 'arm' }, () => S.both(() => {
    S.bone('armL', 'chest', SH); S.bone('foreL', 'armL', EL); S.bone('handL', 'foreL', WR);
    S.limb(add(SH, [-0.06, 0.02, -0.03]), SH, 0.055, 0.068, { bone: 'armL' });
    S.limb(SH, EL, 0.072, 0.068, { bone: 'armL' });
    S.limb(EL, WR, 0.07, 0.07, { bone: 'foreL', k: 0.03 });
    S.ball(HAND, [0.074, 0.06, 0.066], { bone: 'handL', k: 0.03 });
  }));

  const eyeAt = F.out([0, 0.665, 0.2], [0.6, 0.02, 0.8]);
  const E = eyes(S, F, {
    at: eyeAt, front: 0.2, w: 0.07, h: 0.046, tilt: -0.55, line: 0.003, lineLo: 1, anger: 0.4,
    color: 0x18203c, color2: 0x2f62b0, color3: 0x0b0d18, closedW: 0.048, closedT: 0.005, blushAt: [0.01, -0.06], blushGate: 'smoothstep(.54, .57, p.y)',
    shape: `vec2 ee = e; ee.y *= 1. + .9 * max(-e.x / er.x, 0.) + .3 * max(e.x / er.x, 0.);
      shape = fSmax(cEll(ee, er * vec2(1.05, 1.1)), cEll(ee - vec2(0., -er.y * 1.6), vec2(er.x * 2., er.y * 2.45)), .006);`,
    fill: `ec = mix(uIris, uIris3, smoothstep(-.5, .3, ip.y / er.y));
      ec = mix(ec, uIris2, cFill(cEll(ip - vec2(er.x * .1, -er.y * .8), er * vec2(.7, .3))) * .8);
      gl = cFill(cEll(cRot(.5) * (ip - vec2(-er.x * .25, -er.y * .02)), vec2(er.x * .16, er.y * .52)));`,
  });
  const mAt = F.out([0, 0.565, 0.2], [0, -0.12, 1]);
  const M = mouth(S, {
    at: mAt, w: 0.06, open: 0.036, hidden: true, line: 0.003,
    coords: `float ma = atan(p.x, p.z - .2 + 1e-6); m = vec2(ma * .18, p.y - ${f(mAt[1])}); gate = step(.24, p.z) * (1. - cLayer(vP0.x));`,
    curve: '.004 + .018 * t * (1. - .6 * uEye.y)',
  });
  def.glslFace = M + E;
}

const quillProf = (t) => Math.pow(1 - Math.pow(t, 1.5), 0.9) * (0.8 + 0.25 * smooth(0, 0.3, t)) + 0.001;
const hornProf = (t) => Math.pow(1 - Math.pow(t, 1.6), 0.85) * (0.75 + 0.3 * smooth(0, 0.35, t)) + 0.001;

function parts(P, S) {
  const F = S.F, rnd = rng(28);
  // mantle: staggered rows from the crown down the back
  const rows = [
    // [origin, pitch of the center ray, spread, count, length, width, group]
    [[0, 0.66, 0.17], 1.3, 0.85, 3, 0.27, 0.085, 0],
    [[0, 0.64, 0.12], 1.0, 1.4, 5, 0.31, 0.092, 0],
    [[0, 0.59, 0.07], 0.68, 1.65, 6, 0.33, 0.096, 1],
    [[0, 0.52, 0.02], 0.38, 1.7, 5, 0.32, 0.098, 1],
    [[0, 0.46, -0.01], 0.12, 1.6, 6, 0.29, 0.094, 2],
    [[0, 0.4, -0.05], -0.1, 1.35, 5, 0.24, 0.086, 3],
  ];
  rows.forEach(([o, pitch, spread, n, L, w, g], ri) => {
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1, a = u * spread;
      const d = [Math.sin(a), Math.sin(pitch) * Math.cos(a * 0.7), -Math.cos(pitch) * Math.cos(a * 0.8)];
      const s = F.out(o, d), nn = F.n(s);
      const back = norm([u * 0.6, lerp(0.2, -0.3, ri / 5), -1]);
      const dir = norm(add(mul(nn, 0.85), back, 0.8));
      const l = L * (1 - 0.15 * u * u) * (0.93 + rnd() * 0.14);
      const root = add(s, nn, -0.08), tip = add(s, dir, l);
      const mid = add(add(s, nn, l * 0.5), back, l * 0.15);
      blade(P, root, mid, tip, { w, th: w * 0.78, under: w * 0.62, up: nn, ridge: 0.4, prof: quillProf, nu: 10, nv: 7, skin: QUILLS[g][0], part: 3, ao: (t) => 0.55 + 0.45 * smooth(0.15, 0.6, t) });
    }
  });
  // forehead horn
  const hr = F.out(HEAD, [0, 0.7, 0.8]);
  blade(P, add(hr, [0, -0.06, 0.03]), add(hr, [0, 0.07, 0.0]), add(hr, [0, 0.13, -0.08]), { w: 0.05, th: 0.045, up: [0, 0.3, 1], prof: hornProf, ridge: 0.3, nu: 10, nv: 7, skin: 'head', part: 2, ao: (t) => 0.85 + 0.15 * t });

  P.both(() => {
    // two long digging claws
    const fwd = norm([-0.1, -0.22, 1]), ax = norm(cross(fwd, [0, 1, 0]));
    for (const s of [-1, 1]) {
      const at = add(add(HAND, ax, s * 0.034), fwd, 0.035);
      P.claw(at, norm(add(fwd, ax, s * 0.12)), 0.22, 0.038, { hook: [0, -1, -0.2], w: 'handL', curl: 0.22, flat: 1.2, wide: 0.85, nu: 10, nv: 9, pow: 0.8 });
    }
    const fd = norm([0.25, 0, 1]), fx = [fd[2], 0, -fd[0]];
    for (const s of [-1, 1]) {
      const at = add(add(add(ANK, [0.005, -0.035, 0.04]), fd, 0.06), fx, s * 0.027);
      P.claw(at, norm(add(add(fd, [0, -0.15, 0]), fx, s * 0.08)), 0.11, 0.028, { hook: [0, -1, 0], w: 'pawL', curl: 0.12, flat: 0.95 });
    }
    // swept-back ears
    const mid = add(mix(EAR_A, EAR_B, 0.5), [0.0, 0.03, 0.03]);
    blade(P, add(EAR_A, norm(sub(EAR_B, EAR_A)), -0.05), mid, EAR_B, { w: 0.06, th: 0.04, up: [0.5, 0.3, 1], prof: hornProf, ridge: 0.3, nu: 10, nv: 8, skin: 'earL', part: 2, ao: (t) => 0.85 + 0.15 * t });
  });
}

export default make({
  id: 'sandslash', size: 1.55, height: 1.0, radius: 0.45, center: 0.48,
  res: 0.006, tris: 7500, floor: 0, skinSoft: 0.03,
  base: { c: 0xf6cf4a, c2: 0xe8b23a, lo: 0.05, hi: 0.9 },
  colors: {
    arm: 0xf0c040, leg: 0xf0c040, tail: 0xf0c040, seam: 0xa8742a,
    claw: { c: 0xfffaf0, c2: 0xd8d0c8 }, quill: { c: 0xc07a34, c2: 0x8a5020 },
    skin: { c: 0xfbeed6, c2: 0xf0d8b8, lo: 0.1, hi: 0.7 },
  },
  shiny: { base: { c: 0x88d488, c2: 0x64bc78 }, seam: 0x34885a, quill: { c: 0xd8304a, c2: 0x901830 }, skin: { c: 0xdcf2e4, c2: 0xb8dcc8 }, claw: { c: 0xf0f4ff, c2: 0xc0c8e0 } },
  line: 0x4a2c14, lineCol: [0x6a4418, 0x6a3028], ao: 0xd8a890, glow: 0xffd070,
  shade: { rim: 0.4, soft: 0.2, ramp: -0.08, shade: 0xfff0e0 },
  glsl: bodyGLSL, build, parts, anim, rig,
  fixAO: (ao, x, y, z, c) => (c[0] > 127 ? lerp(ao, Math.max(ao, 0.9), smooth(0.3, 0.36, y) * (1 - smooth(0.6, 0.66, y)) * smooth(0.0, 0.08, z)) : ao),
  settle: (c) => Math.max(smooth(0.2, 0.9, c.o.down), c.o.fold > 0.001 ? 1 : 0),
});
