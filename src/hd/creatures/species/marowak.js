// Marowak: a sturdy, battle-worn biped whose skull has fused to its face, brandishing a long bone.
import { gullet, clubber, bip, poser, spirit, frame, nail, club, eyeGLSL, seam, add, sub, mix3, norm, v3, faceFrame, clamp } from '../families/marowak.js';

const SH = [0.125, 0.515, 0.0], EL = [0.245, 0.47, 0.0], WR = [0.345, 0.44, 0.06];
const HIP = [0.1, 0.25, 0.0], KNEE = [0.14, 0.15, 0.05], ANK = [0.145, 0.06, -0.005];
const TAIL = [[0, 0.25, -0.12], [0, 0.21, -0.21], [0, 0.17, -0.3], [0, 0.15, -0.41], [0, 0.155, -0.52]];
const TR = [0.108, 0.094, 0.078, 0.055, 0.014];
const EYE_C = [0, 0.765, 0.03];
const EYE_DIR = norm([0.68, 0.0, 0.73]);
const CLUB = { from: -0.2, to: 0.34, r: 0.022, knob: 0.04, ends: [1, -1], tris: 1800 };
const JAW = [0, 0.64, 0.11];

const eye = { at: [0.1, 0.76, 0.14], n: EYE_DIR, w: 0.058, h: 0.042, brow: 0.35, slant: 0.7, arch: 0.05, low: 0.75, lowBow: 0.2, lowSlant: 0.12, rx: 1.08, ry: 2.2, ox: -0.04, round: 0.06, ir: [0.34, 0.62], pupil: [0.42, 0.75], look: [-0.08, -0.1], lash: 0.15, rim: 0.08, anger: 0.12, sad: 'uX.x', expr: 0.7, glint: 0.8, depth: 0.07 };

function build(S) {
  S.bone('hips', 'root', [0, 0.27, 0]);
  S.bone('chest', 'hips', [0, 0.4, 0.0]);
  S.bone('head', 'chest', [0, 0.6, 0.0]);
  S.bone('jaw', 'head', JAW);

  S.with({ group: 'torso' }, () => {
    S.ball([0, 0.3, 0.0], [0.165, 0.17, 0.16], { bone: 'hips' });
    S.ball([0, 0.32, 0.04], [0.145, 0.17, 0.135], { bone: 'hips', k: 0.06 });
    S.limb([0, 0.32, 0.0], [0, 0.5, 0.0], 0.15, 0.115, { bone: 'hips', bone2: 'chest', k: 0.06 });
    S.ball([0, 0.5, 0.0], [0.14, 0.09, 0.115], { bone: 'chest', k: 0.06 });
    S.limb([0, 0.53, 0.0], [0, 0.68, 0.0], 0.105, 0.1, { bone: 'chest', bone2: 'head', k: 0.05 });
  });
  S.limb([0, 0.28, -0.04], TAIL[0], 0.12, TR[0], { bone: 'hips', k: 0.06, group: 'torso' });
  S.chain('tail', 'hips', TAIL, TR, { kind: 'none', k: 0.05, group: 'torso' });
  S.limb([0, 0.18, -0.43], [0, 0.25, -0.455], 0.03, 0.008, { bone: 'tail3', k: 0.015, group: 'torso' });

  S.both(() => {
    S.bone('shL', 'chest', SH); S.bone('elL', 'shL', EL); S.bone('hdL', 'elL', WR);
    S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('toeL', 'calfL', ANK);
    S.with({ group: 'limb', color: 'limb' }, () => {
      S.limb(add(SH, [-0.03, 0, 0]), EL, 0.055, 0.043, { bone: 'shL', k: 0.03 });
      S.limb(EL, WR, 0.043, 0.043, { bone: 'elL', k: 0.015 });
      const H = frame(WR, sub(WR, EL));
      S.ball(H.at(0, 0, 0.035), [0.052, 0.04, 0.058], { bone: 'hdL', dir: H.F, up: H.U, k: 0.02 });
      S.limb(H.at(-0.03, -0.005, 0.02), H.at(-0.05, -0.015, 0.05), 0.022, 0.018, { bone: 'hdL', k: 0.012 });
      nail(S, H.at(-0.052, -0.015, 0.058), H.dir(-0.5, -0.3, 1), H.U, 0.02, 'hdL');
      S.ball(mix3(HIP, KNEE, 0.35), [0.09, 0.13, 0.11], { bone: 'thighL', rot: [-0.35, 0, 0.2], k: 0.04 });
      S.limb(KNEE, ANK, 0.072, 0.055, { bone: 'calfL', k: 0.035 });
      const Ft = frame([ANK[0], 0.042, 0.025], [0.2, 0, 1]);
      S.ball(Ft.o, [0.06, 0.047, 0.085], { bone: 'toeL', dir: Ft.F, k: 0.03 });
      nail(S, Ft.at(0, -0.012, 0.075), Ft.F, [0, 1, 0], 0.036, 'toeL');
    });
  });

  S.with({ bone: 'head', group: 'body' }, () => S.shell({ res: 0.004, tris: 6200, color: 'bone' }, () => {
    // cranium
    S.ball([0, 0.795, -0.02], [0.185, 0.16, 0.195]);
    S.ball([0, 0.73, -0.03], [0.18, 0.12, 0.17], { k: 0.05 });
    // face mass, narrower across than deep
    S.limb([0, 0.79, 0.07], [0, 0.655, 0.315], 0.135, 0.052, { k: 0.07, flat: 0.85, up: [1, 0, 0] });
    S.limb([0, 0.705, 0.1], [0, 0.64, 0.31], 0.12, 0.052, { k: 0.05, flat: 0.7 });
    S.both(() => {
      S.tube([[0.1, 0.85, -0.03], [0.155, 0.92, -0.08], [0.2, 0.995, -0.13]], [0.085, 0.05, 0.008], { k: 0.05 });
      // cheeks
      S.tube([[0.04, 0.645, 0.3], [0.105, 0.685, 0.17], [0.16, 0.7, 0.05]], [0.03, 0.04, 0.048], { k: 0.04 });
      S.limb([0.135, 0.69, 0.11], [0.17, 0.61, 0.1], 0.05, 0.012, { k: 0.03, flat: 0.7, up: [0.6, 0, 0.8] });
      S.limb([0.15, 0.72, -0.04], [0.225, 0.715, -0.07], 0.06, 0.032, { k: 0.035 });
    });
    S.trim(() => S.plane([0, 0.6, 0.2], [0, -1, -0.25]), 0.02);
    // shave the sides of the face flat where the eyes sit
    const pre = S.surf(EYE_C, EYE_DIR);
    S.carve(() => S.both(() => S.ball(add(pre, EYE_DIR, 0.1), [0.16, 0.075, 0.125], { dir: EYE_DIR, roll: 0.25 })), 0.03);
    eye.at = S.surf(EYE_C, EYE_DIR);
    eye.n = norm(mix3(S.normal(eye.at), EYE_DIR, 0.7));
    // brow cap over the shaved face: forehead, brow shelves and nasal bridge
    const EF = faceFrame(eye.n), Rr = EF.R.toArray(), Uu = EF.U.toArray();
    const P = (x, y, z) => add(add(add(eye.at, Rr, x), Uu, y), eye.n, z);
    S.tube([[0, 0.9, 0.08], [0, 0.86, 0.165], [0, 0.79, 0.225], [0, 0.715, 0.295], [0, 0.67, 0.335]], [0.06, 0.05, 0.04, 0.035, 0.03], { k: 0.04 });
    S.both(() => {
      S.tube([[0.14, 0.87, -0.03], P(0.08, 0.075, -0.012), P(0.02, 0.058, -0.012), P(-0.05, 0.03, -0.012), [0.03, 0.72, 0.27]], [0.045, 0.034, 0.028, 0.024, 0.02], { k: 0.03 });
      S.limb(P(0.03, 0.1, -0.04), [0.06, 0.88, 0.08], 0.05, 0.06, { k: 0.04 });
    });
  }));
  // lower jaw
  S.with({ bone: 'jaw', group: 'jaw' }, () => S.shell({ res: 0.004, tris: 800, color: 'bone' }, () => {
    S.limb([0, 0.635, 0.1], [0, 0.595, 0.27], 0.085, 0.048, { flat: 0.65 });
    S.ball([0, 0.595, 0.265], [0.048, 0.03, 0.05], { k: 0.02 });
    S.trim(() => S.plane([0, 0.632, 0.2], [0, 1, 0.25]), 0.012);
  }));

  const H = frame(WR, sub(WR, EL)), G = H.at(0, 0, 0.04);
  club(S, [-G[0], G[1], G[2]], 'hdR', CLUB);
}

function paint() {
  const E = faceFrame(eye.n), w = eye.w, H = eye.h;
  const k = (x, y) => [x * w, y * H];
  return {
    frag: /* glsl */`
  if (vAux.z > .5) {
    float along = vP0.x, up = vP0.y;
    col = mix(uPal[6]*.3, uPal[6], smoothstep(.1, .8, along));
    col = mix(col, vec3(.75,.16,.16), (1.-smoothstep(.1,.2,up))*smoothstep(.35,.6,along));
    gIn = .8; gSpec = 0.;
  }
  else if (isClaw > .5) { col = uPal[3]; gSpec = .1; }
  else if (isBone > .5) {
    col = mix(uPal2[2], uPal[2], smoothstep(.6, .95, p.y));
    // mouth lining on the palate and the top of the jaw
    float mz = clamp((p.z-.12)/.18, 0., 1.), my = p.y - (.6-.25*(p.z-.2));
    if (vAux.y < .5) {
      float lining = cFill(max(max(.016-my, q.x-mix(.07,.034,mz)), max(.12-p.z, p.z-.29)));
      col = mix(col, mix(uPal[6], vec3(.75,.16,.16), cFill(cEll(vec2(p.x, p.z-.21), vec2(.035,.06)))), lining);
      gIn = lining*.8;
    } else {
      float lining = cFill(max(max(my-.012, q.x-mix(.08,.035,mz)), max(.1-p.z, p.z-.29)));
      col = mix(col, uPal[6]*.6, lining); gIn = lining*.8;
    }
    // the brow line carries on down the side of the snout and hooks at the tip
    vec3 ed = q-${v3(eye.at)}; vec2 sp = vec2(dot(ed,${v3(E.R)}), dot(ed,${v3(E.U)}));
    float sd = 1.;
    ${seam([k(1.35, 1.3), k(0.9, 1.0), k(0, 0.4), k(-0.9, -0.25), k(-1.8, -0.95), k(-2.6, -1.6), k(-3.1, -2.15), k(-3.2, -2.5)], 0.0025, 0.0034)}
    if (abs(dot(ed, ${v3(E.N)})) < .16 && q.x > .015) col = mix(col, uLine*.6, cFill(sd)*.9);
    gSpec = .05;
  } else {
    col = mix(uPal2[0], uPal[0], smoothstep(.05, .6, p.y)); gSpec = 0.;
    float g = (p.y-.37)/.25;
    float w = .14*sqrt(max(1.-g*g,0.))*(1.-.1*max(g,0.));
    w = max(w, .1*step(.4,p.y));
    float d = max(max(q.x-w, -(g+1.)*.25), .0-p.z);
    d = mSmax(d, limb+.004, .015);
    vec3 bc = mix(uPal2[4], uPal[4], smoothstep(.12,.5,p.y));
    float yy = p.y - .6*q.x*q.x;
    float sl = min(min(abs(yy-.44), abs(yy-.33)), min(abs(yy-.265), abs(yy-.215)));
    bc = mix(bc, uPal[5], cFill(sl-.003)*.85);
    col = mix(col, uPal[5]*.8, cFill(d-.004)*.8);
    col = mix(col, bc, cFill(d));
  }`,
    face: eyeGLSL(eye),
  };
}

// ---------------------------------------------------------------- animation
const rig = {
  arm: { L: { el: -0.9, az: 0.3, ex: 0.95 }, R: { el: -0.55, az: 0.75, ex: 0.85 } },
  club: { ...CLUB, el: 1.05, az: 1.3, toss: [0.1, 0.1, 0.4], drop: { at: [-0.45, 0.04, 0.2], dir: [-0.3, 0, 1] } },
  tail: { pts: TAIL, radii: TR, sweep: 0.2, sweep2: 0.08, down: [0.45, -0.35] },
  fall: { at: [0, 0.3, 0], tilt: -1.2, yaw: 0.3, z: 0.2, feet: [0.18, 0.1, 0.1], fp: -0.2 },
  reach: 1, hipZ: 0.06, crouch: 0.07, jaw: 0.42, stoop: 0.06, chin: -0.04, pole: 0.35,
  clear(t, sg) { if (t.z < 0.14 && t.y < 0.1) t.x = sg * Math.max(t.x * sg, 0.2); },
  init(st) { st.spirit = spirit(st.ctx); },
  post(c, st) { c.u.uX.value.x = clamp(bip.get(c.o, 'fx1'), 0, 1); st.spirit.update(c); },
  dispose(st) { st.spirit.dispose(); },
};
const { C, act, st } = poser(rig);

// fx1: sorrow.
const guardUp = { L: [0.0, 1.0, 0.9], R: [0.8, -0.1, 1], c: [2.2, 2.7] };
const crouch = { hy: -0.06, lean: 0.3, hp: -0.1, sq: 0.08 };
const wind = { hz: -0.08, hy: -0.05, yaw: -0.25, twist: -0.55, lean: -0.15, hyaw: 0.65, sq: 0.06, R: [0.85, -0.4, 1], c: [2.5, 1.5], L: [0.2, 1.3, 1], angry: 1, mouth: 0.3, tCurl: -0.6, tLift: 0.3, fzL: 0.05 };
const strike = { hz: 0.16, hy: -0.05, yaw: 0.15, twist: 0.45, lean: 0.35, hyaw: -0.55, hp: -0.35, sq: -0.08, R: [0.2, 1.6, 1], c: [0.1, 1.6], L: [0.0, -0.7, 0.95], angry: 1, mouth: 1.1, fzL: 0.12, fzR: -0.02, tCurl: 0.6, tLift: 0.4 };
const follow = { ...strike, hz: 0.13, hy: -0.07, sq: 0.04, twist: 0.5, R: [-0.3, 1.7, 1], c: [-0.45, 1.7], mouth: 0.6 };
const atk = act(0.75, 0.55, wind, strike, [[0.66, follow, 'out']]);
const aim = { hz: -0.08, hy: -0.05, yaw: -0.35, twist: -0.6, lean: -0.1, hyaw: 0.8, sq: 0.06, R: [0.35, -0.9, 1], c: [0.2, -1.3], L: [0.25, 1.5, 1], angry: 1, glow: 0.3, fzL: 0.06 };
const fling = { hz: 0.1, hy: -0.04, yaw: 0.1, twist: 0.35, lean: 0.25, hyaw: -0.4, hp: -0.25, sq: -0.06, R: [0.35, 1.5, 1], c: [0.1, 1.6], L: [0.0, -0.6, 0.95], angry: 1, mouth: 1, fzL: 0.1, toss: 0.15, glow: 0.3 };
const sht = act(1.0, 0.8, aim, fling, [
  [0.58, { ...fling, toss: 1, arc: -1, glow: 0.1 }, 'out'],
  [0.7, { ...fling, toss: 0.9, arc: 1, mouth: 0.5, glow: 0 }],
  [0.86, { ...fling, hz: 0.02, yaw: 0, twist: 0.1, lean: 0.05, hyaw: -0.1, toss: 0, arc: 0.3, R: [0.4, 1.2, 1], c: [1.1, 1.4], mouth: 0.2 }, 'in'],
], [0.28, 0.4]);
const roar = { lean: -0.28, hp: -0.35, sq: -0.06, R: [0.85, 0.2, 1], c: [1.35, 1.0], L: [0.3, 0.2, 0.95], mouth: 1.1, angry: 1, tLift: 0.6, wag: 1.2, fx: 0.03 };
const hit = { z: -0.08, hz: -0.06, lean: -0.4, hp: -0.3, hr: 0.22, twist: 0.25, sq: 0.1, L: [0.5, 0.4, 1], R: [0.4, 0.3, 1], c: [1.6, 1.0], hurt: 1, mouth: 0.9, fyL: 0.05, fzL: 0.06, tLift: -0.2 };
const ko = { down: 1, lean: 0.1, hp: 0.2, hyaw: 0.5, hr: 0.2, L: [0.1, -0.1, 1], R: [0.0, -0.1, 1], c: [1.2, 0.5], blink: 1, mouth: 0.3 };
const guard = { hy: -0.07, hz: -0.03, yaw: 0.2, lean: 0.2, hp: 0.05, hyaw: -0.2, sq: 0.05, L: [-0.1, 1.6, 1], R: [-0.3, 1.4, 1], c: [0.5, 2.6], fx: 0.04, fzL: 0.06, fzR: -0.05, angry: 1, blink: 0.25, tCurl: 0.7 };
const charge = { hy: -0.07, lean: 0.3, hp: 0.05, sq: 0.08, L: [-0.2, 1.2, 0.8], R: [0.0, 1.2, 0.85], c: [1.3, 1.8], fx: 0.04, angry: 1, blink: 0.3, glow: 0.5, shake: 0.5, tLift: 0.4 };
const land = { ...crouch, L: [-0.2, 0.5, 0.85], R: [0.2, 0.6, 0.9], c: [1.2, 1.2], happy: 1, mouth: 0.6, wag: 1.5 };
const cheer = { y: 0.14, sq: -0.08, lean: -0.15, hp: -0.2, L: [0.7, 0.3, 1], R: [0.85, 0.3, 1], c: [1.35, 1.0], happy: 1, mouth: 1, wag: 1.5, tLift: 0.5, fy: 0.03, fp: 0.3 };
const twirl = { lean: -0.12, hp: -0.1, yaw: -0.2, hyaw: 0.2, R: [0.5, 0.9, 1], c: [1.5, 1.57], L: [-0.5, 0.2, 0.7], angry: 0.7 };

const bow = { lean: 0.4, hp: 0.4, blink: 1, L: [-0.4, 1.5, 0.8], R: [-1.0, 0.4, 1], c: [-0.9, 1.0] };

const clips = {
  intro: C(1.4, [
    [0, { ...crouch, sq: 0.14, blink: 1, hp: 0.3, B: [-0.6, 1.0, 0.8], c: [0.6, 1.8] }], [0.14, { ...crouch, angry: 0.7, ...guardUp }],
    [0.28, { ...twirl, twirl: 1, mouth: 0.3 }, 'out'], [0.48, { ...twirl, twirl: 1 }, 'lin'],
    [0.6, { ...roar, shake: 0.6 }, 'back'], [0.82, { ...roar, shake: 0.35 }], [1, {}],
  ]),
  attack: atk.slow, shoot: sht.slow,
  charge: C(1.2, [[0, {}], [0.22, charge, 'out'], [0.6, { ...charge, hy: -0.08, glow: 0.9, shake: 1 }], [0.72, { ...roar, glow: 1, shake: 0.8 }, 'snap'], [0.88, { ...roar, glow: 0.7, shake: 0.5 }], [1, {}]]),
  hit: C(0.6, [[0, { ...hit, sq: 0.14 }], [0.18, hit, 'out'], [0.5, { hz: -0.04, hy: -0.05, lean: 0.2, hp: 0.1, angry: 1, mouth: 0.3, ...guardUp }], [1, {}]], { scaled: true }),
  faint: C(1.3, [[0, hit], [0.18, { ...hit, hurt: 0.7, side: 0.15 }, 'out'], [0.36, { hy: -0.05, lean: 0.15, hp: 0.2, hr: -0.25, side: -0.2, blink: 0.7, mouth: 0.4, B: [-0.8, 0.3, 1], c: [-0.3, 1.2] }], [0.5, { down: 0.2, hy: -0.07, lean: 0.35, hp: 0.3, blink: 1, B: [-0.6, 0.6, 1], c: [-0.3, 1.2] }], [0.75, { ...ko, sq: 0.08 }, 'in'], [0.86, { ...ko, y: 0.03 }, 'out'], [1, ko]], { hold: true }),
  guard: C(0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.78, guard], [1, {}]]),
  happy: C(1.5, [[0, {}], [0.12, land, 'out'], [0.3, { ...cheer, hr: 0.15 }, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: -0.15 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: C(1.4, [[0, {}], [0.15, { ...twirl, twirl: 1 }, 'out'], [0.6, { ...twirl, twirl: 1 }, 'lin'], [0.72, { ...guardUp, lean: 0.15, angry: 1, mouth: 0.8 }, 'snap'], [0.88, { ...guardUp, angry: 1 }], [1, {}]]),
  // Story beats for the spirit of Pokémon Tower. `calm` ends in a held bow.
  wail: C(2.4, [[0, {}], [0.2, { hy: -0.04, lean: 0.3, hp: 0.35, fx1: 1, blink: 0.5, B: [-0.7, 0.8, 0.9], c: [-0.6, 1.2] }], [0.4, { lean: -0.35, hp: -0.6, sq: -0.05, mouth: 1.2, fx1: 1, glow: 0.8, shake: 0.5, L: [0.5, 0.1, 1], R: [0.5, 0.1, 1], c: [1.3, 0.6] }, 'out'], [0.8, { lean: -0.3, hp: -0.55, hr: 0.1, mouth: 1.1, fx1: 1, glow: 0.6, shake: 0.3, L: [0.45, 0.1, 1], R: [0.45, 0.1, 1], c: [1.3, 0.6] }], [1, {}]]),
  calm: C(2.6, [[0, {}], [0.25, { fx1: 0.8, hp: 0.1, B: [-1.0, 0.4, 1], c: [-0.9, 1.0] }], [0.5, bow], [0.8, bow], [1, bow]], { hold: true }),
};

const fidgets = [
  // twirl the bone
  C(2.2, [[0, {}], [0.15, { ...twirl, angry: 0.2, twirl: 0.8 }], [0.65, { ...twirl, angry: 0.2, twirl: 0.8 }, 'lin'], [0.8, { ...guardUp, angry: 0.5 }, 'snap'], [1, {}]]),
  // a moment of quiet remembrance
  C(3.6, [[0, {}], [0.25, { lean: 0.15, hp: 0.35, fx1: 1, blink: 0.4, L: [-0.4, 1.5, 0.8] }], [0.5, { lean: 0.15, hp: 0.38, fx1: 1, blink: 1, L: [-0.4, 1.5, 0.8] }], [0.75, { lean: -0.1, hp: -0.35, fx1: 0.8 }], [1, {}]]),
  // rest the bone on the shoulder and survey the area
  C(3.2, [[0, {}], [0.2, { R: [0.0, 0.8, 1], c: [2.2, 0.6], hyaw: 0.6, twist: 0.15 }], [0.45, { R: [0.0, 0.8, 1], c: [2.2, 0.6], hyaw: 0.6, twist: 0.15 }], [0.65, { R: [0.0, 0.8, 1], c: [2.2, 0.6], hyaw: -0.6, twist: -0.15 }], [0.85, { R: [0.0, 0.8, 1], c: [2.2, 0.6], hyaw: -0.6 }], [1, {}]]),
  // practice strike
  C(1.6, [[0, {}], [0.3, { ...wind, hz: -0.03 }, 'out'], [0.45, { ...strike, hz: 0.06 }, 'snap'], [0.7, { ...follow, hz: 0.05 }], [1, {}]]),
];

export default clubber({
  id: 'marowak', size: 1.6, height: 1.0, radius: 0.38, center: 0.5, tris: 6200,
  bounds: [[-0.4, 0, -0.5], [0.36, 1.02, 0.42]],
  base: { c: 0xc88e58, c2: 0xa8703f },
  colors: { limb: 0x000000, bone: { c: 0xf2f0ea, c2: 0xd6d2ca }, claw: 0xfaf6ee, belly: { c: 0xf6e8c4, c2: 0xe4cfa0 }, dark: 0x8a6a48, mouth: 0x9a2a34, club: 0xf0ede6 },
  shiny: { base: { c: 0x9cc850, c2: 0x7aa83c }, bone: { c: 0xf6eeec, c2: 0xdccfcc }, club: 0xf4ecea },
  shinyTint: { uAO: 0xb8c4a8 },
  ao: 0xc8b0b8, line: 0x2e2018, lines: [0x3a281c, 0x2a3a14], glow: 0xffd890,
  mouthAt: [0, 0.62, 0.36], mouthBone: 'head',
  build(S) { build(S); S.eyes({ at: [0, -5, 0], n: [0, 0, 1], color: 0x9a5a2a, color2: 0xd89a50, color3: 0x3a1c10 }); },
  paint, rig, outc: spirit.glsl,
  surfaces(X) { gullet(X, { back: [0, 0.64, 0.1], front: [0, 0.605, 0.25], w0: 0.08, w1: 0.045, h: 0.012 }); },
  anim: {
    cadence: 10, stride: 0.1, lift: 0.06,
    battle: st({ hy: -0.04, yaw: 0.15, twist: -0.1, lean: 0.15, hp: -0.12, hyaw: -0.05, ...guardUp, fx: 0.025, fzL: 0.06, fzR: -0.05, angry: 0.6, tLift: 0.25, wag: 0.5 }),
    windup: st(wind), strike: st({ ...strike, hz: 0.1 }),
    clips, fast: { attack: atk.fast, shoot: sht.fast }, fidgets,
  },
});
