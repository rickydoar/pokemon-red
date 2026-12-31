import { fireCreature, frame, claw, add, sub, mix3, norm, zclip, retimed } from '../families/charizard.js';

const SH = [0.1, 0.54, 0.0], EL = [0.215, 0.495, 0.01], WR = [0.295, 0.45, 0.075];
const HIP = [0.1, 0.265, 0.0], KNEE = [0.155, 0.16, 0.065], ANK = [0.16, 0.065, 0.0];
const TAIL = [[0, 0.27, -0.05], [0, 0.21, -0.16], [0, 0.17, -0.27], [0, 0.16, -0.375], [0, 0.185, -0.47], [0, 0.24, -0.545], [0, 0.31, -0.59], [0, 0.38, -0.61]];
const TR = [0.12, 0.106, 0.088, 0.07, 0.054, 0.041, 0.031, 0.023];

const eye = { at: [0.08, 0.78, 0.12], n: [0.7, 0, 0.7], w: 0.046, h: 0.043, ir: [0.46, 0.66], look: [-0.32, -0.1], pupil: [0.38, 0.62], brow: 0.4, slant: 0.6, arch: 0.08, low: 0.72, lowBow: 0.45, lowSlant: 0.2, rx: 1.08, ry: 1.6, ox: -0.05, lash: 0.15 };
const nose = { at: [0, 0, 0], n: [0, 0, 1], r: [0.003, 0.006], rot: -0.35 };

const mouth = { cz: 0.06, sx: 1.3, y: 0.712, smile: 0.002, hook: 0.014, end: 1.6, band: 0.005, low: [0.6, 0.665], chinZ: [0.12, 0.17], scale: 0.15, hold: 0.4,
  fangs: [[0.45, 0.011, 0.45], [0.66, 0.008, 0.3, true]], tongueAt: 0.35 };

function build(S) {
  S.bone('hips', 'root', [0, 0.27, 0]);
  S.bone('spine', 'hips', [0, 0.37, 0.005]);
  S.bone('chest', 'spine', [0, 0.48, 0.01]);
  S.bone('neck', 'chest', [0, 0.59, 0.005]);
  S.bone('head', 'neck', [0, 0.68, 0.01]);
  S.bone('jaw', 'head', [0, 0.72, 0.04]);

  S.with({ group: 'torso' }, () => {
    S.ball([0, 0.29, 0.0], [0.16, 0.155, 0.145], { bone: 'hips' });
    S.ball([0, 0.33, 0.04], [0.14, 0.16, 0.13], { bone: 'spine', k: 0.06 });
    S.limb([0, 0.32, 0.01], [0, 0.52, 0.01], 0.14, 0.1, { bone: 'spine', bone2: 'chest', k: 0.06 });
    S.ball([0, 0.51, 0.005], [0.12, 0.09, 0.1], { bone: 'chest', k: 0.06 });
    S.limb([0, 0.55, 0.0], [0, 0.7, 0.01], 0.09, 0.072, { bone: 'chest', bone2: 'neck', k: 0.05 });
    S.limb([0, 0.62, 0.005], [0, 0.72, 0.01], 0.074, 0.078, { bone: 'neck', bone2: 'head', k: 0.03 });
  });

  S.with({ bone: 'head' }, () => {
    S.ball([0, 0.8, 0.0], [0.128, 0.124, 0.13], { k: 0.05 });
    // forehead sloping into the snout
    S.limb([0, 0.84, 0.055], [0, 0.768, 0.165], 0.074, 0.042, { k: 0.05 });
    // snout
    S.limb([0, 0.752, 0.08], [0, 0.744, 0.178], 0.096, 0.06, { k: 0.04, flat: 0.74 });
    S.ball([0, 0.75, 0.192], [0.052, 0.036, 0.037], { k: 0.03 });
    // lower jaw
    S.limb([0, 0.705, 0.06], [0, 0.703, 0.17], 0.084, 0.048, { k: 0.025, flat: 0.6 });
    // horn
    S.tube([[0, 0.85, -0.02], [0, 0.91, -0.065], [0, 0.965, -0.115], [0, 1.005, -0.165]], [0.085, 0.058, 0.034, 0.014], { k: 0.07 });
    S.both(() => {
      S.ball([0.07, 0.74, 0.025], [0.07, 0.066, 0.088], { k: 0.04 }); // cheek
      S.limb([0.036, 0.822, 0.14], [0.09, 0.858, 0.068], 0.017, 0.028, { k: 0.03 }); // brow
    });
  });
  eye.at = S.surf([0, 0.793, 0.05], [0.66, 0.0, 0.75]);
  const en = S.normal(eye.at); eye.n = norm(mix3(en, norm([0.66, 0, 0.75]), 0.5));
  nose.at = S.surf([0, 0.75, 0.182], [0.5, 0.4, 1]); nose.n = S.normal(nose.at);

  S.chain('tail', 'hips', TAIL, TR, { kind: 'none', k: 0.06, group: 'torso' });

  S.both(() => {
    S.bone('armL', 'chest', SH); S.bone('foreL', 'armL', EL); S.bone('handL', 'foreL', WR);
    S.bone('thighL', 'hips', HIP); S.bone('shinL', 'thighL', KNEE); S.bone('footL', 'shinL', ANK);
    S.with({ group: 'limb', color: 'limb' }, () => {
      S.limb(add(SH, [-0.02, 0, 0]), EL, 0.045, 0.032, { bone: 'armL', k: 0.03 });
      const H = frame(WR, sub(WR, EL));
      S.limb(EL, H.at(0, 0, -0.01), 0.032, 0.054, { bone: 'foreL', k: 0.015, flat: 0.8, up: H.U });
      S.ball(H.at(0, 0, 0.012), [0.062, 0.038, 0.046], { bone: 'handL', dir: H.F, up: H.U, k: 0.02 });
      for (const k of [-1, 1, 0]) {
        const b = H.at(k * 0.033, 0, 0.03), d = H.dir(k * 0.28, -0.1, 1), t = add(b, d, 0.03);
        S.limb(b, t, 0.023, 0.02, { bone: 'handL', k: 0.008 });
        claw(S, add(t, d, 0.008), d, H.dir(0, -1, 0), 0.072, 0.019, 'handL');
      }
      S.ball(mix3(HIP, KNEE, 0.5), [0.085, 0.112, 0.102], { bone: 'thighL', rot: [-0.5, 0, 0.3], k: 0.035 });
      S.limb(KNEE, ANK, 0.066, 0.05, { bone: 'shinL', k: 0.035 });
      const Ft = frame([ANK[0], 0.042, 0.04], [0.2, 0, 1]);
      S.ball(Ft.o, [0.064, 0.047, 0.088], { bone: 'footL', dir: Ft.F, k: 0.03 });
      for (const k of [-1, 1, 0]) {
        const b = Ft.at(k * 0.03, -0.01, 0.04), d = Ft.dir(k * 0.32, -0.05, 1), t = add(b, d, k ? 0.055 : 0.065);
        S.limb(b, t, 0.025, 0.021, { bone: 'footL', k: 0.01 });
        claw(S, add(t, d, 0.01), norm(add(d, [0, 0.1, 0])), [0, -1, 0], 0.052, 0.019, 'footL', { hook: 0.35 });
      }
    });
  });
}

// ---------------------------------------------------------------- animation
const crouch = { hy: -0.06, lean: 0.3, hp: -0.15, sq: 0.08, el: -0.2, az: -0.1, bd: 0.3, cu: 0.2 };
const roar = { lean: -0.28, hp: -0.35, sq: -0.07, el: 0.45, az: 0.1, bd: 0.7, cu: 0.1, wr: -0.3, mouth: 1.1, angry: 1, flare: 1, tLift: 0.6, wag: 1.2, fx: 0.03 };
const wind = { hz: -0.07, hy: -0.05, yaw: -0.3, twist: -0.55, lean: -0.05, hyaw: 0.7, hp: 0.05, sq: 0.06, elR: 0.95, azR: -0.6, bdR: 0.7, elL: 0.3, azL: 0.8, bdL: 0.3, cu: -0.2, wr: -0.4, angry: 1, mouth: 0.35, tCurl: -0.6, fzL: 0.05, flare: 0.3 };
const slash = { hz: 0.14, hy: -0.04, yaw: 0.22, twist: 0.6, lean: 0.45, hyaw: -0.7, hp: -0.35, sq: -0.08, elR: 0.7, azR: 1.0, bdR: 0.2, elL: 0.2, azL: -0.9, bdL: 0.2, cu: -0.25, wr: -0.3, angry: 1, mouth: 1.1, flare: 0.8, tCurl: 0.5, tLift: 0.4, fzL: 0.13, fzR: 0.0, fyR: 0.03, fpR: 0.5 };
const follow = { ...slash, hz: 0.12, hy: -0.06, yaw: 0.25, twist: 0.7, hyaw: -0.8, sq: 0.03, elR: 0.2, azR: 1.1, bdR: 0.3, cu: 0.15, mouth: 0.6, flare: 0.5, fyR: 0, fpR: 0 };
const inhale = { hz: -0.06, hy: -0.02, lean: -0.38, hp: -0.4, sq: -0.05, el: 0.3, az: -0.3, bd: 0.6, angry: 0.8, mouth: 0.2, fire: 1, flare: 0.7, tLift: 0.4 };
const exhale = { hz: 0.09, hy: -0.05, lean: 0.45, hp: -0.45, sq: -0.04, el: 0.25, az: -1.0, bd: 0.2, cu: -0.3, wr: -0.2, angry: 1, mouth: 1.2, fire: 1, flare: 1.1, tLift: 0.5, fzL: 0.1, fzR: -0.05, shake: 0.5 };
const gather = { hy: -0.07, lean: 0.35, hp: 0.15, sq: 0.1, el: -0.1, az: 0.5, bd: 0.7, cu: 0.3, wr: 0.2, fx: 0.04, blink: 0.5, angry: 1, flare: 0.5, heat: 0.4, shake: 0.4 };
const hit = { hz: -0.1, hy: -0.03, lean: -0.45, hp: -0.35, hr: 0.25, twist: 0.3, sq: 0.1, el: 0.6, az: 0.2, bd: 0.4, cu: -0.3, hurt: 1, mouth: 0.9, fyL: 0.05, fzL: 0.06, fpL: -0.3, tLift: -0.2 };
const ko = { down: 1, lean: -0.15, hp: -0.95, hyaw: 0.45, hr: 0.1, el: 0.8, az: -0.2, bd: 0.3, cu: -0.1, wr: -0.4, fy: 0.0, fz: -0.05, fx: 0.05, fp: 1.2, blink: 1, mouth: 0.25 };
const guard = { hy: -0.07, hz: -0.03, yaw: 0.35, lean: 0.25, hp: -0.05, hyaw: -0.3, sq: 0.05, el: 0.1, az: 0.75, bdL: 1.1, bdR: 1.2, cu: 0.25, wr: -0.5, fx: 0.04, fzL: 0.06, fzR: -0.05, angry: 1, blink: 0.25, tCurl: 0.8, tLift: 0.15 };
const cheer = { y: 0.15, sq: -0.1, lean: -0.15, hp: -0.2, elR: 1.0, azR: 0.2, bdR: 0.6, elL: 0.3, azL: 0.2, bdL: 0.9, cu: 0.3, wr: -0.2, fy: 0.02, fp: 0.5, happy: 1, mouth: 1, blush: 0.6, flare: 0.8, wag: 1.8, tLift: 0.5 };
const land = { ...crouch, el: 0.3, bd: 0.8, happy: 1, mouth: 0.7, blush: 0.6, flare: 0.5, wag: 1.8 };
const beckon = { yaw: 0.5, lean: -0.2, side: -0.1, hyaw: -0.45, hp: -0.2, hr: 0.18, elL: 0.4, azL: 1.0, bdL: 0.1, elR: 0.1, azR: -0.6, bdR: 0.2, cu: 0.1, wr: -0.5, angry: 0.6, mouth: 0.25, tCurl: 0.5, wag: 1, flare: 0.4 };
const snarl = { hy: -0.04, lean: 0.35, hp: -0.35, el: 0.35, az: 0.1, bd: 0.8, cu: 0.2, wr: -0.3, angry: 1, mouth: 1.05, fire: 0.8, flare: 1, tLift: 0.5, wag: 1.5, shake: 0.5, fx: 0.03 };

const clips = {
  intro: zclip(1.4, [
    [0, { ...crouch, hy: -0.08, sq: 0.14, blink: 1, az: 0.5, bd: 0.8, cu: 0.6 }],
    [0.12, { ...crouch, hy: -0.08, sq: 0.15, angry: 0.6, flare: 0.2 }],
    [0.26, { y: 0.14, sq: -0.12, lean: -0.15, hp: -0.25, el: 0.7, az: 0, bd: 0.4, fy: 0.02, fp: 0.5, mouth: 0.8, angry: 0.8, flare: 0.8 }, 'out'],
    [0.38, { ...crouch, hy: -0.07, sq: 0.12, angry: 1, flare: 0.6, tLift: 0.3 }, 'in'],
    [0.52, { ...roar, shake: 0.6 }, 'back'],
    [0.8, { ...roar, shake: 0.4, lean: -0.24 }],
    [1, {}],
  ]),
  attack: zclip(0.75, [[0, {}], [0.3, wind, 'out'], [0.44, slash, 'snap'], [0.64, follow, 'out'], [1, {}]]),
  shoot: zclip(1.0, [[0, {}], [0.3, inhale, 'out'], [0.42, exhale, 'snap'], [0.75, { ...exhale, hz: 0.06, lean: 0.4, hp: -0.4, fire: 0.8, flare: 0.8, shake: 0.4 }], [1, {}]]),
  charge: zclip(1.3, [
    [0, {}], [0.2, gather, 'out'],
    [0.55, { ...gather, hy: -0.08, lean: 0.4, sq: 0.12, blink: 0.7, tLift: 0.3, flare: 1, heat: 0.9, shake: 1 }],
    [0.68, { ...roar, flare: 1.5, heat: 1.2, shake: 1, sq: -0.1 }, 'snap'],
    [0.86, { ...roar, flare: 1.2, heat: 0.9, shake: 0.7 }],
    [1, {}],
  ]),
  hit: zclip(0.6, [
    [0, { hz: -0.05, lean: -0.2, hp: -0.2, hurt: 1, mouth: 0.6, sq: 0.08 }],
    [0.14, hit, 'snap'],
    [0.45, { hz: -0.07, hy: -0.05, lean: 0.2, hp: 0.15, hr: -0.1, sq: 0.04, el: 0, az: 0.5, bd: 0.7, hurt: 1, mouth: 0.4, tLift: 0.3 }, 'out'],
    [0.7, { hz: -0.03, hy: -0.03, lean: 0.1, hyaw: 0.2, angry: 1, flare: 0.4 }],
    [1, {}],
  ], { scaled: true }),
  faint: zclip(1.5, [
    [0, { hz: -0.05, lean: -0.25, hp: -0.3, hurt: 1, mouth: 0.7 }],
    [0.14, { hz: -0.07, lean: -0.3, hp: -0.3, hr: 0.3, side: 0.15, el: 0.4, az: 0.2, hurt: 1, mouth: 0.8 }, 'out'],
    [0.32, { hy: -0.04, lean: 0.1, hp: 0.15, hr: -0.3, side: -0.2, el: -0.5, az: 0, cu: -0.3, blink: 0.6, mouth: 0.4, tLift: -0.2 }],
    [0.46, { hy: -0.06, lean: 0.3, hp: 0.25, hr: 0.1, side: 0.1, el: -0.4, az: 0.3, cu: -0.3, blink: 1, mouth: 0.2, tLift: -0.2 }],
    [0.7, { ...ko, sq: 0.1 }, 'in'],
    [0.8, { ...ko, y: 0.03, tilt: -0.1, fy: 0.05, hp: -1.05, el: 0.95 }, 'out'],
    [1, ko, 'in'],
  ], { hold: true }),
  guard: zclip(1.0, [[0, {}], [0.1, { lean: -0.1, sq: -0.04, el: 0.3, wide: 0.5 }, 'out'], [0.25, { ...guard, sq: 0.1, blink: 0.35 }, 'snap'], [0.4, guard, 'out'], [0.78, guard], [1, {}]]),
  happy: zclip(1.5, [
    [0, {}], [0.1, land],
    [0.25, { ...cheer, hr: 0.15 }, 'out'],
    [0.4, land, 'in'],
    [0.55, { ...cheer, hr: -0.15, elL: 1.0, bdL: 0.6, elR: 1.0 }, 'out'],
    [0.7, land, 'in'],
    [0.84, { lean: -0.15, hp: -0.2, hr: 0.2, elR: 0.5, azR: 0.7, bdR: 1.1, happy: 1, mouth: 0.6, flare: 0.5, wag: 1.2 }, 'back'],
    [1, {}],
  ]),
  taunt: zclip(1.6, [
    [0, {}], [0.1, { hy: -0.04, sq: 0.06, lean: 0.15, angry: 0.6 }, 'out'],
    [0.24, { ...beckon, sq: -0.04 }, 'back'],
    [0.35, { ...beckon, bdL: 1.1, wr: 0.4, hp: -0.25 }],
    [0.45, beckon],
    [0.55, { ...beckon, bdL: 1.1, wr: 0.4, hp: -0.25 }],
    [0.7, snarl, 'snap'],
    [0.86, { ...snarl, shake: 0.3, fire: 0.6, flare: 0.8 }],
    [1, {}],
  ]),
};
const fast = { attack: retimed(clips.attack, [0, 0.3, 0.55, 1], 0.55), shoot: retimed(clips.shoot, [0, 0.1, 0.72, 1], 0.8) };

const inspect = { twist: 0.15, hyaw: 0.4, hp: 0.3, hr: 0.12, elL: 0.2, azL: 0.7, bdL: 0.8, cu: 0.1, wr: -0.3 };
const lookBack = { twist: -0.4, hyaw: -0.9, hp: 0.2, hr: -0.12, tCurl: 1.6, tLift: 0.4 };
const fidgets = [
  zclip(2.4, [ // admires its claws, then flexes them
    [0, {}], [0.2, inspect], [0.4, { ...inspect, wr: 0.2, hr: 0.2 }], [0.55, { ...inspect, wr: -0.4 }],
    [0.7, { ...inspect, hp: 0.1, hyaw: 0.1, elL: 0.5, azL: 1.0, bdL: 0.1, cu: 0, angry: 0.8, mouth: 0.4, flare: 0.5 }, 'snap'], [0.85, { ...inspect, hp: 0.1, hyaw: 0.1, elL: 0.5, azL: 1.0, bdL: 0.1, cu: 0, angry: 0.8 }], [1, {}],
  ]),
  zclip(1.5, [ // shadow slashes
    [0, {}],
    [0.18, { hy: -0.04, twist: -0.4, lean: 0.2, hp: -0.15, elL: 0.4, azL: 1.05, bdL: 0.1, elR: 0.1, azR: -0.2, bdR: 0.9, angry: 1, mouth: 0.4 }, 'snap'],
    [0.4, { hy: -0.04, twist: 0.4, lean: 0.25, hp: -0.2, elR: 0.4, azR: 1.05, bdR: 0.1, elL: 0.1, azL: -0.2, bdL: 0.9, angry: 1, mouth: 0.6 }, 'snap'],
    [0.62, { hy: -0.05, twist: -0.45, lean: 0.3, hp: -0.25, elL: 0.3, azL: 1.05, bdL: 0.1, elR: 0.1, azR: -0.3, bdR: 0.9, angry: 1, mouth: 0.8, flare: 0.6, wag: 1 }, 'snap'],
    [0.8, { hy: -0.03, twist: -0.3, lean: 0.2, hp: -0.15, elL: 0.3, azL: 0.9, angry: 0.8 }],
    [1, {}],
  ]),
  zclip(2.2, [ // checks on its tail flame
    [0, {}], [0.25, lookBack], [0.5, { ...lookBack, tLift: 0.6, flare: 0.9, wag: 1.2, mouth: 0.4, angry: 0.4 }], [0.75, { ...lookBack, tLift: 0.5, flare: 0.4, wag: 0.8 }], [1, {}],
  ]),
  zclip(1.8, [ // huffs a puff of embers
    [0, {}], [0.3, { lean: -0.2, hp: -0.3, sq: -0.05, el: 0.2, bd: 0.5, blink: 0.6, mouth: 0.1 }],
    [0.45, { lean: 0.15, hp: -0.1, hyaw: 0.3, mouth: 0.7, fire: 1, flare: 0.6, angry: 0.7 }, 'snap'], [0.7, { lean: 0.1, hp: -0.1, hyaw: 0.3, mouth: 0.3, fire: 0.4, angry: 0.6 }], [1, {}],
  ]),
];

export default fireCreature({
  id: 'charmeleon', size: 1.45, height: 1.0, radius: 0.36, center: 0.5,
  res: 0.0045, tris: 15000, floor: 0.002, blend: 0.04, skinSoft: 0.02,
  base: { c: 0xf0523a, c2: 0xe03e30, lo: 0.1, hi: 0.9 },
  shiny: { base: { c: 0x5c5468, c2: 0x463e52 } },
  pal: { belly: 0xffe9b0, belly2: 0xf8d492, claw: 0xfff8ee, iris: 0x2a78c8, iris2: 0x7cc8f4, iris3: 0x10285e, line: 0x3e0e0c, outline: 0x6a1a14, ao: 0xd8b0c0 },
  palShiny: { belly: 0xf6d9a0, belly2: 0xe8bc78, iris: 0xd02a2a, iris2: 0xff8a60, iris3: 0x5a0a10, line: 0x16121c, outline: 0x1e1826, ao: 0xc4b8d4 },
  mouth, eye, nose, tail: { pts: TAIL, radii: TR },
  mouthAt: [0, 0.7, 0.26],
  build,
  belly: `
    float y = q.y, x = q.x;
    float g = (y-.335)/.225;
    float w = .118*sqrt(max(1.-g*g,0.))*(1.-.25*max(g,0.));
    float d = max(x-w, (abs(g)-1.)*.2);
    d = max(d, -.02-q.z);
    d = cSmin(d, max(x-.075, max(y-.17, abs(q.z+.02)-.12)), .03);
    if (q.z < .1 && y < .5) d = cSmin(d, max(zTail(q), q.z-.02), .04);
    return d;`,
  glsl: `
    if (q.z > .1 && q.y > .78 && q.y < .88) {
      // short furrows between the brows
      vec2 b = q.xy;
      float fd = cSeg(b, vec2(.015,.808), vec2(.02,.832));
      float fw = .002*sin(clamp((b.y-.805)/.03,0.,1.)*3.1416);
      col = mix(col, uLine*1.5, cFill(fd-fw)*.55*step(.0004,fw));
    }`,
  rig: {
    neck: ['neck'], jaw: 0.4, pole: 0.35, stoop: 0.08, chin: -0.06,
    arm: { el: -0.45, az: 0.4, bd: -0.1, cu: 0.55, wr: 0.45 },
    fall: { tilt: 1.5, y: 0.125, z: -0.35 },
    tail: { sweep: 0.22, sweep2: 0.04, radii: TR, downY: [0.1, 0.15, 0.2, 0.2, 0.2, 0.15, 0.1], downP: [-0.75, -0.5, -0.25, -0.2, -0.25, -0.25, -0.2] },
  },
  flame: { scale: 0.92 },
  anim: {
    clips, fast, fidgets, cadence: 10, stride: 0.11, lift: 0.065, squash: 0.7, waddle: 0.05,
    battle: { hy: -0.04, yaw: 0.25, twist: -0.1, lean: 0.18, hp: -0.14, hyaw: -0.15, el: 0.2, az: 0.45, bd: 0.7, cu: 0.1, wr: -0.2, fx: 0.025, fzL: 0.06, fzR: -0.05, angry: 0.7, tLift: 0.25, wag: 0.6, flare: 0.2 },
    windup: { hz: -0.07, hy: -0.05, lean: -0.25, hp: -0.15, sq: 0.07, el: 0.15, az: -0.6, bd: 0.5, angry: 1, mouth: 0.2, flare: 0.5, tLift: 0.3 },
    strike: { hz: 0.09, hy: -0.03, lean: 0.4, hp: -0.35, sq: -0.05, el: 0.25, az: 0.9, bd: 0.1, cu: -0.3, angry: 1, mouth: 1, flare: 0.6, tLift: 0.3, fzL: 0.08 },
  },
});
