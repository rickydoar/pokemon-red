// Cubone: a small, round-bellied biped in an oversized skull helmet, clutching a bone club.
import { scaled, poser, Spring, clamp, clubber, bip, frame, nail, club, eyeGLSL, prism, polyGLSL, seam, add, sub, mix3, norm, v3, faceFrame } from '../families/marowak.js';

const SH = [0.15, 0.44, 0.01], EL = [0.24, 0.4, 0.01], WR = [0.315, 0.37, 0.06];
const HIP = [0.13, 0.2, 0.0], KNEE = [0.175, 0.125, 0.04], ANK = [0.18, 0.055, 0.0];
const TAIL = [[0, 0.16, -0.1], [0, 0.115, -0.22], [0, 0.1, -0.33], [0, 0.11, -0.44]];
const TR = [0.105, 0.08, 0.05, 0.012];
const HC = [0, 0.69, -0.01]; // skull center as authored
const HK = 1.1, HOFF = [0, 0.0, 0.04];
const EYE_DIR = norm([0.62, 0.04, 0.78]);
const SOCK_N = norm([0.56, 0.06, 0.83]);
const NOSE_DIR = norm([0.78, 0.05, 0.62]);
const SOCK = [[0.014, 0.07, 0.042], [-0.05, -0.052, 0.034], [0.064, -0.042, 0.04]];
const NOSTRIL = [[0.004, 0.032, 0.016], [-0.018, -0.024, 0.016], [0.022, -0.022, 0.017]];
const CLUB = { from: -0.06, to: 0.32, r: 0.023, knob: 0.044, ends: [1] };

const eye = { at: [0.1, 0.7, 0.15], n: SOCK_N, w: 0.058 * HK, h: 0.06 * HK, brow: 0.45, slant: 0.45, arch: 0.12, low: 0.72, lowBow: 0.28, lowSlant: 0.08, rx: 1.02, ry: 1.5, ir: [0.55, 0.78], look: [-0.32, -0.12], lash: 0.15, rim: 0.06, anger: 0.12, sad: 'uX.x*.75', expr: 0.72,
  // tears well up along the lower lid and run down the cheek
  after: `if (sad > .01) {
        float pool = mFill(e.y - bot - .4*sad - .05*sin(e.x*7.+uFace.w*9.))*inside;
        col = mix(col, uPal[6], pool*.8);
        float run = fract(uFace.w*.8 + side*.25), on = smoothstep(.25,.55,sad)*(1.-smoothstep(.8,1.,run))*(1.-shut);
        vec2 tp = (e - vec2(.78 + run*.1, -H*.55 - run*.25))*1.15;
        float drop = min(length(tp)-.26, cTri(tp, vec2(-.23,.1), vec2(.23,.1), vec2(-.05,.55)));
        float tm = mFill(drop)*on;
        col = mix(col, uPal[6]*.4, mFill(drop-.06)*on*.7);
        col = mix(col, mix(uPal[6], vec3(1.), mFill(length(tp-vec2(-.09,.04))-.08)), tm); gEye = max(gEye, tm);
      }`,
};
const nose = { at: [0.07, 0.6, 0.3], n: NOSE_DIR };
let sockAt = [0, 0, 0];

function build(S) {
  S.bone('hips', 'root', [0, 0.21, 0]);
  S.bone('chest', 'hips', [0, 0.34, 0]);
  S.bone('head', 'chest', [0, 0.5, 0.01]);
  S.bone('skull', 'head', [0, 0.62, 0.03]);

  S.with({ group: 'torso' }, () => {
    S.ball([0, 0.235, 0.01], [0.21, 0.165, 0.2], { bone: 'hips' });
    S.ball([0, 0.245, 0.07], [0.185, 0.16, 0.165], { bone: 'hips', k: 0.06 });
    S.limb([0, 0.26, 0.0], [0, 0.42, 0.0], 0.19, 0.14, { bone: 'hips', bone2: 'chest', k: 0.06 });
    S.ball([0, 0.43, 0.0], [0.16, 0.09, 0.135], { bone: 'chest', k: 0.06 });
    S.limb([0, 0.46, 0.0], [0, 0.6, 0.02], 0.12, 0.115, { bone: 'chest', bone2: 'head', k: 0.05 });
    // two little spikes down the back
    S.limb([0, 0.44, -0.12], [0, 0.48, -0.215], 0.04, 0.01, { bone: 'chest', k: 0.02 });
    S.limb([0, 0.32, -0.17], [0, 0.35, -0.26], 0.04, 0.01, { bone: 'hips', k: 0.02 });
  });
  // the face under the helmet
  const EF = faceFrame(SOCK_N);
  scaled(S, HC, HK, HOFF, () => {
    S.with({ bone: 'head' }, () => {
      S.ball(HC, [0.2, 0.185, 0.2], { k: 0.04 });
      S.ball([0, 0.575, 0.07], [0.13, 0.085, 0.14], { k: 0.04 });
      // broad, gently curved cheeks behind the sockets
      S.both(() => S.ball(add(HC, EYE_DIR, 0.135), [0.115, 0.125, 0.07], { dir: SOCK_N, k: 0.03 }));
    });
  });
  const T0 = (p) => add(add(HC, sub(p, HC), HK), HOFF);
  eye.at = S.surf(T0(add(add(HC, EF.U.toArray(), -0.02), EF.R.toArray(), 0.01)), EYE_DIR);
  S.chain('tail', 'hips', TAIL, TR, { kind: 'none', k: 0.05, group: 'torso' });

  S.both(() => {
    S.bone('shL', 'chest', SH); S.bone('elL', 'shL', EL); S.bone('hdL', 'elL', WR);
    S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('toeL', 'calfL', ANK);
    S.with({ group: 'limb', color: 'limb' }, () => {
      S.limb(add(SH, [-0.03, 0, 0]), EL, 0.058, 0.048, { bone: 'shL', k: 0.03 });
      S.limb(EL, WR, 0.048, 0.044, { bone: 'elL', k: 0.015 });
      const H = frame(WR, sub(WR, EL));
      S.ball(H.at(0, 0, 0.028), [0.05, 0.045, 0.055], { bone: 'hdL', dir: H.F, up: H.U, k: 0.02 });
      nail(S, H.at(-0.034, 0.014, 0.042), H.dir(-0.5, 0.1, 1), H.U, 0.023, 'hdL');
      S.ball(mix3(HIP, KNEE, 0.4), [0.1, 0.125, 0.12], { bone: 'thighL', rot: [-0.3, 0, 0.2], k: 0.04 });
      S.limb(KNEE, ANK, 0.078, 0.06, { bone: 'calfL', k: 0.03 });
      const Ft = frame([ANK[0], 0.045, 0.04], [0.25, 0, 1]);
      S.ball(Ft.o, [0.066, 0.05, 0.088], { bone: 'toeL', dir: Ft.F, k: 0.03 });
      nail(S, Ft.at(0, -0.015, 0.078), Ft.F, [0, 1, 0], 0.037, 'toeL');
    });
  });

  // skull helmet
  S.with({ bone: 'skull', group: 'skull' }, () => S.shell({ res: 0.0045, tris: 6500, color: 'bone' }, () => {
    const T = scaled(S, HC, HK, HOFF, () => {
      S.ball([0, 0.705, -0.015], [0.232, 0.212, 0.23]);
      S.ball([0, 0.65, -0.04], [0.222, 0.155, 0.205], { k: 0.05 });
      // long slope from the brow into a blunt snout
      S.limb([0, 0.75, 0.09], [0, 0.61, 0.28], 0.13, 0.085, { k: 0.08 });
      S.ball([0, 0.59, 0.28], [0.105, 0.092, 0.1], { k: 0.05 });
      S.ball([0, 0.55, 0.305], [0.07, 0.062, 0.068], { k: 0.04 });
      S.both(() => {
        S.tube([[0.13, 0.81, -0.07], [0.2, 0.87, -0.1], [0.265, 0.925, -0.125]], [0.08, 0.052, 0.028], { k: 0.06 });
        // cheek and the broad prong beside the snout
        S.tube([[0.07, 0.57, 0.26], [0.15, 0.58, 0.18], [0.205, 0.6, 0.05]], [0.045, 0.043, 0.048], { k: 0.04 });
        S.limb([0.125, 0.58, 0.21], [0.138, 0.495, 0.23], 0.052, 0.015, { k: 0.03 });
        // flared plates behind the socket
        S.limb([0.17, 0.69, -0.08], [0.28, 0.665, -0.15], 0.08, 0.045, { k: 0.04, flat: 0.62, up: [0.5, 0.1, 1] });
        S.limb([0.18, 0.615, -0.03], [0.25, 0.59, -0.09], 0.058, 0.036, { k: 0.025, flat: 0.7, up: [0.5, 0, 1] });
      });
      sockAt = S.surf(HC, EYE_DIR, 0);
      nose.at = S.surf([0, 0.585, 0.285], NOSE_DIR);
      S.carve(() => {
        S.both(() => {
          prism(S, sockAt, SOCK_N, SOCK, -0.1, 0.08, 6);
          prism(S, nose.at, NOSE_DIR, NOSTRIL, -0.04, 0.03, 3);
        });
        S.ball([0, 0.47, 0.03], [0.175, 0.1, 0.21]);
      }, 0.014);
    });
    sockAt = T(sockAt); nose.at = T(nose.at);
  }));

  const H = frame(WR, sub(WR, EL)), G = H.at(0, 0, 0.032);
  club(S, [-G[0], G[1], G[2]], 'hdR', CLUB);
}

function paint() {
  const N = faceFrame(nose.n), E = faceFrame(SOCK_N);
  const grow = (pts, k = 0) => pts.map(([x, y, r]) => [x * HK, y * HK, (r + k) * HK]);
  const sc = (pts) => pts.map(([x, y]) => [x * HK, y * HK]);
  const zy = (pts) => pts.map(([z, y]) => [HC[2] + (z - HC[2]) * HK + HOFF[2], HC[1] + (y - HC[1]) * HK + HOFF[1]]);
  return {
    frag: /* glsl */`
  if (isClaw > .5) { col = uPal[3]; gSpec = .1; }
  else if (isBone > .5) {
    col = mix(uPal2[2], uPal[2], smoothstep(.5, .9, p.y));
    vec3 nd = q-${v3(nose.at)}; vec2 n = vec2(dot(nd,${v3(N.R)}), dot(nd,${v3(N.U)}));
    float dd = dot(nd, ${v3(N.N)});
    if (dd < .01 && dd > -.1) col = mix(col, uPal[5], cFill(${polyGLSL('n', grow(NOSTRIL, 0.005))})*smoothstep(-.002,-.014,dd));
    // seam between the rear plates
    vec2 sp = vec2(q.z, q.y); float sd = 1.;
    ${seam(zy([[0.0, 0.648], [-0.05, 0.64], [-0.11, 0.625]]), 0.0032, 0.001)}
    if (q.x > .22) col = mix(col, uPal2[2]*.55, cFill(sd)*.7);
    gSpec = .05;
  } else {
    col = mix(uPal2[0], uPal[0], smoothstep(.05, .6, p.y)); gSpec = 0.;
    float g = (p.y-.25)/.215;
    float w = .175*sqrt(max(1.-g*g,0.))*(1.-.2*max(g,0.));
    float d = max(max(q.x-w, (abs(g)-1.)*.2), .02-p.z);
    d = mSmax(d, limb+.004, .015);
    col = mix(col, mix(uPal2[4], uPal[4], smoothstep(.08,.4,p.y)), cFill(d));
    if (p.y > .56) {
      // shade cast by the rim of the socket, and a worried crease over the eye
      vec3 ed = q-${v3(sockAt)}; vec2 sp = vec2(dot(ed,${v3(E.R)}), dot(ed,${v3(E.U)}));
      float rim = ${polyGLSL('sp', grow(SOCK))};
      col *= mix(1., .72, smoothstep(-.03, .0, rim + max(sp.y,0.)*.25));
      float sd = 1.; ${seam(sc([[-0.046, 0.014], [-0.028, 0.046], [-0.004, 0.066]]), 0.0016, 0.003)}
      col = mix(col, uLine, cFill(sd)*.6*step(-.12, dot(ed, ${v3(E.N)})));
    }
  }`,
    face: eyeGLSL(eye),
  };
}

// ---------------------------------------------------------------- animation
const rig = {
  arm: { L: { el: -0.95, az: 0.35, ex: 0.95 }, R: { el: -0.85, az: 0.7, ex: 0.95 } },
  club: { ...CLUB, el: -0.75, az: 0.9, toss: [0.15, 0.12, 0.42], drop: { at: [-0.45, 0.045, 0.1], dir: [-0.3, 0, 1] } },
  tail: { pts: TAIL, radii: TR, sweep: 0.15, sweep2: 0.1, down: [0.6, -0.3] },
  fall: { at: [0, 0.25, 0], tilt: -1.0, roll: 0.15, yaw: 0.35, z: 0.12, feet: [0.21, 0.1, 0.16], fp: -0.6 },
  reach: 0.8, hipZ: 0.04, crouch: 0.035, waddle: 0.09, headK: 0.8, leanK: 0.8,
  clear(t, sg) { if (t.z < 0.16 && t.y < 0.1) t.x = sg * Math.max(t.x * sg, 0.25); },
  init(st) { st.helm = new Spring(220, 12, 0.3); },
  pose({ o, t, dt, vel }, st) {
    // the helmet sits a little loose on the head
    const rattle = bip.get(o, 'fx2');
    st.helm.v += (vel.y - vel.z * 0.5) * dt * 6;
    const h = st.helm.step(0, dt);
    st.B.skull.rotation.set(h * 0.25, 0, Math.sin(t * 30) * 0.05 * rattle + h * 0.1);
    st.B.skull.position.y += Math.max(0, h) * 0.03 + Math.abs(Math.sin(t * 15)) * 0.008 * rattle;
  },
  post({ o, u }) { u.uX.value.x = clamp(bip.get(o, 'fx1'), 0, 1); },
};
const { C, act, st } = poser(rig);

// fx1: teary, sad eyes. fx2: helmet rattle.
const ready = { L: [-0.4, 0.9, 0.85], R: [-0.35, 0.6, 1], c: [0.75, 1.0] };
const crouch = { hy: -0.04, lean: 0.25, hp: 0.15, sq: 0.1 };
const wind = { hz: -0.08, hy: -0.03, twist: -0.5, lean: -0.15, hyaw: 0.4, sq: 0.08, R: [0.45, -0.3, 1], c: [2.2, 1.3], L: [0.0, 1.1, 0.9], angry: 1, tLift: 0.4, tCurl: -0.5 };
const strike = { hz: 0.16, hy: -0.03, twist: 0.5, lean: 0.4, hyaw: -0.4, hp: -0.2, sq: -0.08, R: [0.15, 1.6, 1], c: [0.0, 1.6], L: [-0.2, -0.5, 0.9], angry: 1, mouth: 1, fzL: 0.1, tCurl: 0.6, tLift: 0.3 };
const follow = { ...strike, hz: 0.13, sq: 0.04, R: [-0.3, 1.7, 1], c: [-0.5, 1.7], mouth: 0.5 };
const atk = act(0.75, 0.55, wind, strike, [[0.68, follow, 'out']]);
const aim = { hz: -0.07, hy: -0.03, twist: -0.6, yaw: -0.2, lean: -0.1, hyaw: 0.6, sq: 0.06, R: [0.4, -0.8, 1], c: [0.3, -1.2], L: [0.2, 1.4, 1], angry: 1, glow: 0.3 };
const fling = { hz: 0.1, hy: -0.02, twist: 0.5, yaw: 0.15, lean: 0.3, hyaw: -0.5, hp: -0.15, sq: -0.06, R: [0.3, 1.7, 1], c: [0.1, 1.7], L: [-0.2, -0.4, 0.9], angry: 1, mouth: 1, fzL: 0.08, toss: 0.15, glow: 0.3 };
const sht = act(1.0, 0.8, aim, fling, [
  [0.58, { ...fling, toss: 1, arc: -1, glow: 0.1 }, 'out'],
  [0.7, { ...fling, toss: 0.9, arc: 1, mouth: 0.5, glow: 0 }],
  [0.86, { ...fling, hz: 0.02, twist: 0.1, lean: 0.05, hyaw: -0.1, toss: 0, arc: 0.3, R: [0.4, 1.3, 1], c: [1.0, 1.4], mouth: 0.2 }, 'in'],
], [0.28, 0.4]);
const hit = { z: -0.08, hz: -0.04, lean: -0.35, hp: -0.25, hr: 0.2, sq: 0.1, L: [0.3, 0.5, 1], R: [0.2, 0.4, 1], c: [0.6, 0.4], hurt: 1, mouth: 0.8, fx2: 1, fyL: 0.04, fzL: 0.05, tLift: -0.2 };
const ko = { down: 1, blink: 1, mouth: 0.3, lean: 0.1, hp: 0.25, hr: 0.25, hyaw: 0.3, L: [-0.2, 0.1, 1], R: [-0.2, 0.1, 1], c: [-0.5, 1] };
const guard = { hy: -0.04, lean: 0.05, hp: 0.22, sq: 0.08, L: [-0.1, 1.5, 1], R: [-0.7, 1.4, 1], c: [0.2, 2.6], angry: 0.8, blink: 0.5, fx: 0.02 };
const charge = { hy: -0.04, lean: 0.2, hp: 0.1, sq: 0.08, L: [-0.3, 1.1, 0.8], R: [-0.3, 0.7, 1], c: [0.9, 1.0], angry: 1, glow: 0.5, shake: 0.5, fx: 0.02, tLift: 0.5 };
const land = { ...crouch, L: [-0.3, 0.4, 0.9], R: [0.0, 0.6, 0.9], c: [0.8, 0.8], happy: 1, mouth: 0.6, wag: 1.5 };
const cheer = { y: 0.16, sq: -0.1, lean: -0.15, hp: -0.2, L: [0.45, 0.3, 1], R: [0.4, 0.3, 1], c: [1.05, 0.5], happy: 1, mouth: 1, wag: 1.5, tLift: 0.5, fy: 0.04 };
const brandish = { lean: -0.2, hp: -0.2, sq: -0.05, R: [0.35, 0.45, 1], c: [1.1, 0.9], L: [-0.1, 0.8, 0.85], angry: 0.9, mouth: 1, tLift: 0.5, wag: 1 };

const clips = {
  intro: C(1.3, [
    [0, { ...crouch, sq: 0.18, blink: 1, B: [-0.6, 1.0, 0.8], c: [0.3, 1.6] }], [0.14, { ...crouch, angry: 0.5, ...ready }],
    [0.28, { y: 0.12, sq: -0.1, lean: -0.15, hp: -0.2, L: [0.4, 0.3, 1], R: [0.4, 0.4, 1], c: [1.2, 0.8], mouth: 0.8, angry: 0.6, fy: 0.04 }, 'out'],
    [0.4, { ...crouch, angry: 0.8, ...ready }, 'in'],
    [0.55, { ...brandish, shake: 0.5 }, 'back'], [0.68, { ...brandish, c: [1.35, 0.9], shake: 0.3 }], [0.8, { ...brandish, c: [1.0, 0.9] }], [1, {}],
  ]),
  attack: atk.slow, shoot: sht.slow,
  charge: C(1.1, [[0, {}], [0.25, charge, 'out'], [0.85, { ...charge, glow: 1, shake: 1, mouth: 0.5, R: [0.0, 0.5, 1], c: [1.15, 0.9] }], [1, {}]]),
  hit: C(0.6, [[0, { ...hit, sq: 0.16 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.15, hp: 0.15, fx1: 0.8, blink: 0.3, fx2: 0.4, ...ready }], [1, {}]], { scaled: true }),
  faint: C(1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, side: 0.2, fyL: 0 }, 'out'], [0.45, { down: 0.25, blink: 0.9, side: -0.2, hp: 0.3, B: [-0.8, 0.2, 1], c: [-0.8, 0.5] }], [0.75, ko, 'in'], [0.86, { ...ko, y: 0.03, sq: 0.06 }, 'out'], [1, ko]], { hold: true }),
  guard: C(0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.75, { ...guard, shake: 0.2 }], [1, {}]]),
  happy: C(1.4, [[0, {}], [0.12, land, 'out'], [0.3, { ...cheer, hr: 0.15 }, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: -0.15 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: C(1.2, [[0, {}], [0.2, { ...brandish, mouth: 0.5, c: [1.2, 1.2] }, 'back'], [0.35, { ...brandish, R: [0.1, 1.0, 1], c: [0.5, 1.5] }], [0.5, { ...brandish, c: [1.2, 1.2] }], [0.65, { ...brandish, R: [0.1, 1.0, 1], c: [0.5, 1.5] }], [0.8, { ...ready, angry: 0.6 }], [1, {}]]),
};

const sob = { lean: 0.2, hp: 0.25, fx1: 1, L: [0.35, 1.3, 1], mouth: 0.4 };
const fidgets = [
  // a quiet sob, wiping an eye
  C(3.2, [[0, {}], [0.15, { ...sob, hr: 0.1 }], [0.25, { ...sob, hy: -0.015, sq: 0.04, hr: 0.15, shake: 0.3 }], [0.35, { ...sob, hr: 0.1, L: [0.4, 1.1, 1] }], [0.45, { ...sob, hy: -0.015, sq: 0.04, hr: 0.15, shake: 0.3 }], [0.6, { ...sob, L: [0.4, 1.1, 1], hp: 0.1 }], [0.8, { fx1: 0.7, hp: -0.15 }], [1, {}]]),
  // gaze up at the sky
  C(3.4, [[0, {}], [0.25, { lean: -0.15, hp: -0.45, hr: 0.12, fx1: 0.8, L: [-0.5, 1.2, 0.8] }], [0.75, { lean: -0.15, hp: -0.45, hr: 0.15, fx1: 1, L: [-0.5, 1.2, 0.8] }], [1, {}]]),
  // straighten the helmet
  C(2.0, [[0, {}], [0.2, { L: [0.5, 0.6, 1], hr: -0.15, fx2: 0.6 }], [0.4, { L: [0.5, 0.8, 1], hr: 0.1, fx2: 0.8, blink: 0.6 }], [0.6, { L: [0.5, 0.6, 1], hr: -0.05, fx2: 0.4 }], [0.8, { happy: 1, hp: -0.1 }], [1, {}]]),
  // practice swings
  C(1.8, [[0, {}], [0.2, { ...ready, angry: 0.7 }], [0.35, { ...wind, hz: 0 }], [0.48, { ...strike, hz: 0.05 }, 'snap'], [0.65, { ...ready, angry: 0.6 }], [0.82, { ...ready, happy: 1, mouth: 0.5 }], [1, {}]]),
];

export default clubber({
  id: 'cubone', size: 1.0, height: 1.0, radius: 0.36, center: 0.5, tris: 7000,
  bounds: [[-0.4, 0, -0.42], [0.36, 1.0, 0.46]],
  base: { c: 0xd9a060, c2: 0xc08448 },
  colors: { limb: 0x000000, bone: { c: 0xf2f0ea, c2: 0xd8d4cc }, claw: 0xfaf6ee, belly: { c: 0xf8ecc8, c2: 0xe8d4a4 }, dark: 0x2a2226, tear: 0x70c4ff, club: 0xf0ede6 },
  shiny: { base: { c: 0x7f9a50, c2: 0x64803e }, belly: { c: 0xf6f0d0, c2: 0xe2d8b0 } },
  shinyTint: { uAO: 0xb8c0b0, uLine: 0x1e2a10 },
  ao: 0xc8b0b8, line: 0x3a2414, lines: [0x3c2a1c, 0x24301a], glow: 0xffd890,
  mouthAt: [0, 0.55, 0.36], mouthBone: 'head',
  build(S) { build(S); S.eyes({ at: [0, -5, 0], n: [0, 0, 1], color: 0x2a2024, color2: 0x5a4a50, color3: 0x120c10 }); },
  paint, rig,
  anim: {
    cadence: 12, stride: 0.08, lift: 0.05,
    battle: st({ hy: -0.02, lean: 0.12, hp: -0.08, ...ready, fzL: 0.04, fzR: -0.04, angry: 0.5, tLift: 0.2, wag: 0.3 }),
    windup: st(wind), strike: st({ ...strike, hz: 0.1 }),
    clips, fast: { attack: atk.fast, shoot: sht.fast }, fidgets,
  },
});
