// Mr. Mime: a grinning mime on ball joints, forever feeling out invisible walls.
import * as THREE from 'three';
import { mon, add, sub, mix, norm, cross, dot, v2, v3, handFrame, ramp, path, Sweep, chainW, project, LIB, channels, mirror, Lag, Leg, Arm, Carrier, turnAbout, ground, psychicFx, clamp, lerp, smooth, damp } from '../families/mewtwo.js';

// ---------- proportions ----------
const BC = [0, 0.45, 0], BR = [0.16, 0.16, 0.15];
const HC = [0, 0.72, 0.01];
const H = (x, y, z) => [HC[0] + x, HC[1] + y, HC[2] + z];
const SH = [0.155, 0.55, 0], EL = [0.31, 0.53, -0.01], WR = [0.37, 0.665, 0.04];
const HAND = handFrame(WR, [0.2, 1, 0.1], [0, 0, 1]);
// finger angle from the hand axis (positive toward the thumb side) and length
const FINGERS = [[-1.05, 0.09], [-0.5, 0.105], [0.02, 0.11], [0.55, 0.105], [1.4, 0.085]];
const HIP = [0.105, 0.355, 0], KNEE = [0.245, 0.255, 0.05], ANK = [0.215, 0.085, 0.0];
const L_WHITE = 0, L_PINK = 1, L_BLUE = 2;

const THUMB = HAND.X[0] < 0 ? 1 : -1; // thumbs point inward
const fx = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
const tipOf = ([a, l]) => { const [u, v] = fx(a, l + 0.02); return HAND.at(0.05 + u, v * THUMB, 0.004); };

let EYE = { at: [0.05, 0.77, 0.13], n: [0.3, 0, 1] }, CHEEK = { at: [0.11, 0.7, 0.1], n: [0.7, 0, 0.7] };

function build(S) {
  S.bone('hips', 'root', [0, 0.42, 0]);
  S.bone('chest', 'hips', [0, 0.48, 0]);
  S.bone('head', 'chest', [0, 0.61, 0.01]);
  S.ball(BC, BR, { bone: 'hips', color: 'white', group: 'torso' });
  S.ball(add(BC, [0, 0.03, 0]), [0.152, 0.135, 0.145], { bone: 'chest', color: 'white', group: 'torso', k: 0.05 });

  S.shell({ res: 0.004, tris: 2600, group: 'head' }, () => {
    S.on('head');
    S.ball(H(0, 0.005, 0), [0.145, 0.135, 0.135]);
    S.ball(H(0, -0.04, 0.01), [0.162, 0.105, 0.138], { k: 0.05 });
    S.both(() => S.ball(H(0.1, -0.04, 0.06), [0.058, 0.056, 0.058], { k: 0.025 }));
  });
  const at = S.surf(H(0, 0.03, 0), [0.37, 0.13, 1]);
  EYE = { at, n: norm(mix(S.normal(at), [0, 0.1, 1], 0.4)) };
  const ck = S.surf(H(0, -0.04, 0), [1.08, -0.02, 1]);
  CHEEK = { at: ck, n: S.normal(ck) };

  S.both(() => {
    S.bone('hair0L', 'head', H(0.1, 0.06, -0.01)); S.bone('hair1L', 'hair0L', H(0.22, 0.12, -0.03));
    S.bone('uarmL', 'chest', SH); S.bone('farmL', 'uarmL', EL); S.bone('palmL', 'farmL', WR);
    S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('soleL', 'calfL', ANK);
    S.shell({ res: 0.0035, tris: 2200, group: 'limb' }, () => {
      S.limb(SH, EL, 0.026, 0.022, { bone: 'uarmL' });
      S.limb(EL, WR, 0.022, 0.024, { bone: 'farmL', k: 0.006 });
      S.with({ bone: 'palmL', color: 'white' }, () => {
        S.limb(HAND.at(-0.005), HAND.at(0.035), 0.025, 0.038, { k: 0.01, flat: 0.6, up: HAND.N });
        S.ball(HAND.at(0.05), [0.05, 0.046, 0.024], { dir: HAND.N, up: HAND.F, k: 0.012 });
        for (const F of FINGERS) {
          const [u, v] = fx(F[0], 0.03);
          S.limb(HAND.at(0.05 + u, v * THUMB), tipOf(F), 0.0145, 0.011, { k: 0.008 });
          S.ball(tipOf(F), 0.0235, { k: 0.008 });
        }
      });
    });
    S.shell({ res: 0.004, tris: 700, group: 'limb' }, () => {
      S.limb(HIP, KNEE, 0.03, 0.026, { bone: 'thighL' });
      S.limb(KNEE, ANK, 0.026, 0.027, { bone: 'calfL', k: 0.006 });
      S.limb(mix(KNEE, ANK, 0.3), mix(KNEE, ANK, 0.8), 0.032, 0.028, { bone: 'calfL', k: 0.015 });
    });
  });
}

// Hair wing outline in its own plane, from the root (0) to the tip (1).
const HAIR_TOP = ramp([[0, 0.06], [0.2, 0.085], [0.45, 0.17], [0.58, 0.195], [0.75, 0.16], [0.9, 0.1], [1, 0.03]]);
const HAIR_BOT = [[0, -0.08], [0.2, -0.1], [0.36, -0.1], [0.4, -0.04], [0.47, -0.035], [0.6, -0.025], [0.64, 0.055], [0.72, 0.07], [0.86, 0.065], [1, 0.03]];
const lin = (K, t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const [a, x] = K[i], [b, y] = K[i + 1]; return lerp(x, y, clamp((t - a) / (b - a), 0, 1)); };

function refine(g, bi) {
  const X = new Sweep(bi);
  const root = H(0.06, 0.05, -0.015), out = norm([1, 0, -0.3]), nrm = norm(cross(out, [0, 1, 0])), LEN = 0.36;
  X.grid(12, 40, (u, t) => {
    const top = HAIR_TOP(t), bot = Math.min(lin(HAIR_BOT, t), top), a = u * Math.PI * 2, end = t >= 1 ? 0 : 1;
    const mid = (top + bot) / 2, hh = (top - bot) / 2, c = Math.cos(a), s = Math.sin(a);
    // thick along the crest, thinner toward the notched hem
    const th = 0.075 * Math.pow(1 - t, 0.8) * (0.75 + 0.35 * c) * Math.min(1, 0.45 + hh * 8);
    return add(add(add(root, out, t * LEN), [0, 1, 0], mid + c * hh * end), nrm, Math.sign(s) * Math.pow(Math.abs(s), 0.8) * th * end);
  }, (u, t) => ({ w: chainW(['hair0L', 'hair1L'], [0, 0.45], t, null, 0.8), layer: L_BLUE, ao: lerp(0.8, 1, smooth(0.15, 0.35, t)) }), { mirror: true });

  X.ball(SH, 0.084, { w: 'uarmL', layer: L_PINK }, { mirror: true, nu: 18, seg: 12 });
  X.ball(HIP, 0.07, { w: 'thighL', layer: L_PINK }, { mirror: true, nu: 18, seg: 12 });
  const kd = norm(add(sub(KNEE, mix(HIP, ANK, 0.5)), [0, 0, 0.02]));
  X.ball(add(KNEE, kd, 0.008), [0.038, 0.04, 0.034], { w: [['thighL', 0.5], ['calfL', 0.5]], layer: L_WHITE }, { mirror: true, dir: kd, nu: 14, seg: 10 });

  // curled shoes
  const yaw = 0.7, fw = [Math.sin(yaw), 0, Math.cos(yaw)];
  const P = (d, y) => add([ANK[0], y, ANK[2]], fw, d);
  const shoe = path([P(-0.065, 0.045), P(-0.01, 0.05), P(0.06, 0.042), P(0.13, 0.045), P(0.195, 0.06), P(0.225, 0.11), P(0.2, 0.155), P(0.16, 0.145), P(0.16, 0.115)]);
  const R = ramp([[0, 0.034], [0.12, 0.05], [0.3, 0.04], [0.45, 0.05], [0.6, 0.028], [0.8, 0.017], [1, 0.011]]);
  X.tube(shoe, (t) => [R(t) * 1.1, R(t) * 0.95], () => ({ w: 'soleL', layer: L_BLUE }), { mirror: true, seg: 30, nu: 10, cap0: 0.08, cap1: 0.04, up: [0, 1, 0] });
  X.install(g);
}

const glsl = () => `{
  float white = cLayer(vP0.x);
  if (white > .5) {
    // belly spot
    if (q.x < .12 && p.y > .3 && p.y < .62 && p.z > 0.) col = mix(col, mPal(2, p.y), mFill(length(p.xy - ${v2(0, BC[1] - 0.005)}) - .072));
    // fingertip pads
    vec3 hd = q - ${v3(WR)};
    if (dot(hd, ${v3(HAND.N)}) > .004 && length(hd) < .25) {
      vec2 h = vec2(dot(hd, ${v3(HAND.F)}), dot(hd, ${v3(HAND.X)}));
      float d = 1.;
      ${FINGERS.map((F) => { const d = sub(tipOf(F), WR); return `d = min(d, length(h - ${v2(dot(d, HAND.F), dot(d, HAND.X))}));`; }).join(' ')}
      col = mix(col, mPal(2, p.y), mFill(d - .0135));
    }
  }
}`;

const face = () => `{
  vec3 ink = uLine*.7;
  { ${project(CHEEK.at, CHEEK.n)}
    if (abs(ed) < .06) { float d = length(e) - .041; col = mix(col, mPal(2, p.y), mFill(d)); col = mix(col, mPal(2,p.y)*.6, mFill(abs(d)-.0015)*.5); } }
  { // grin, wrapped around the face
    vec3 m3 = p - ${v3(H(0, -0.035, 0))};
    if (m3.z > .02 && abs(m3.y) < .12) {
      vec2 m = vec2(atan(m3.x, m3.z)*.14, m3.y);
      float ang = uEye.y, hurt = uEye.w, hap = uEye.z;
      float W = .074*(1.-hurt*.25), t = clamp(m.x/W, -1., 1.), at = abs(t);
      float open = clamp(.75 + uFace.x*.5 - ang*.35 + hap*.2, .12, 1.3);
      float curve = mix(.022, -.012, max(ang*.8, hurt))*t*t;
      float prof = sqrt(max(1.-t*t, 0.));
      float top = curve + .004*prof + hurt*.012*prof;
      float bot = curve - .068*open*pow(prof, 1.1);
      float ends = abs(m.x)-W;
      float d = max(max(m.y-top, bot-m.y), ends);
      float ins = mFill(d);
      float v = clamp((m.y-bot)/max(top-bot,1e-4), 0., 1.);
      vec3 inner = mix(vec3(.5,.14,.16), vec3(.26,.06,.08), v);
      inner = mix(inner, vec3(.9,.42,.42), mFill(length(vec2(m.x/W*1.0, (v+.05)*1.15))-.75));
      col = mix(col, ink, mFill(d-.0035));
      col = mix(col, inner, ins); gIn = ins;
      // creases at the corners
      vec2 cm = vec2(abs(m.x)-W, m.y-mix(.022,-.012,max(ang*.8,hurt)));
      float cr = min(mStroke(cm, vec2(.004,-.004), vec2(.01,.014), .003, .001), mStroke(cm, vec2(.004,-.004), vec2(.002,-.036), .003, .0008));
      col = mix(col, ink, mFill(cr)*.85);
    }
  }
  { ${project(EYE.at, EYE.n)}
    if (abs(ed) < .05 && length(e) < .08) {
      float blink = uEye.x, ang = uEye.y, hap = uEye.z, hurt = uEye.w, psy = uEye2.w;
      vec2 er = vec2(.023, .036)*(1.+uEye2.z*.12);
      e = cRot(.08)*e;
      float shape = cEll(e, er), ux = clamp(e.x/er.x,-1.2,1.2), bow = max(1.-ux*ux,0.);
      float cy = -er.y*.2, ob = 1.-blink;
      float top = mix(er.y*1.15, cy, blink) - ang*(er.y*.55-er.y*.45*ux)*ob;
      float bot = mix(-er.y*1.15, cy, blink) + ang*.15*er.y*ob;
      float ap = max(shape, max(e.y-top, bot-e.y));
      float shut = smoothstep(.4,.6,max(hap,hurt)), vis = (1.-shut)*(1.-smoothstep(.85,1.,blink));
      float ins = mFill(ap)*vis;
      col = mix(col, ink, mFill(ap-mix(.0022,.0038,smoothstep(-.01,.03,e.y)))*vis);
      col = mix(col, ink, mFill(max(abs(e.y-(cy-bow*.005))-.0035*(.4+.6*bow), abs(e.x)-er.x*1.05))*smoothstep(.8,.95,blink)*(1.-shut));
      vec3 ec = mix(uWhite, uWhite*vec3(.72,.72,.85), smoothstep(-.012,-.002,max(e.y-top, e.y<0.?-1.:shape))*.5);
      vec2 pp = e - vec2(-.006, .0) - vec2(uEye2.x*side, uEye2.y)*er*.25;
      vec2 pr = vec2(.0075,.0125)*(1.-uEye2.z*.25);
      ec = mix(ec, vec3(.03,.02,.03), mFill(cEll(pp, pr)));
      float gl = mFill(length(vec2(pp.x*side, pp.y)-vec2(.002,.005))-.0026);
      ec = mix(ec, vec3(1.), gl);
      ec = mix(ec, mix(vec3(1.2), uGlowC*1.4, smoothstep(0.,1.,length(e/er))), psy);
      col = mix(col, ec, ins); gEye = ins*(1.-psy*.6); gGlint = gl*ins; gGlow = max(gGlow, ins*psy*.7);
      col = mix(col, ink, mFill(mHappy(e, .022, .004))*smoothstep(.4,.6,hap));
      col = mix(col, ink, mFill(mHurt(e, .024, .004))*smoothstep(.4,.6,hurt)*(1.-smoothstep(.4,.6,hap)));
    }
  }
}`;

// ---------- animation ----------
// Per arm: fw > 0 pushes the palm forward, fw < 0 pulls back; up > 0 throws the hand up, up < 0 drops it.
// Shared: wall (both palms on an invisible wall), feel (slide along it), spread, limp, shrug, barrier, psy, aura, kick.
const MAP = { wall: 'aux', feel: 'aux2', spread: 'flap', limp: 'fold', shrug: 'ear', barrier: 'jaw', psy: 'bz', aura: 'beat', kick: 'by' };
const { C, full, strike, ch } = channels(MAP);

const POSES = {
  rest: { at: [0.36, 0.66, 0.06], pole: [1, -0.6, -0.2], dir: [0.2, 1, 0.1], palm: [0, 0, 1],
    L: { at: [0.4, 0.47, 0.1], pole: [0.6, 1, -0.3], dir: [0.5, -1, 0.2], palm: [0, 0.2, 1] } },
  ready: { at: [0.3, 0.62, 0.18], pole: [1, -0.7, -0.2], dir: [0.25, 1, 0.1], palm: [0, 0, 1],
    L: { at: [0.34, 0.52, 0.14], dir: [0.5, 0.8, 0.2] } },
  push: { at: [0.14, 0.56, 0.3], pole: [1, -0.6, 0], dir: [0.15, 1, 0.15], palm: [0, 0.15, 1], aim: 0.8 },
  pull: { at: [0.32, 0.6, -0.14], pole: [0.5, -0.5, -1], dir: [0.3, 1, 0], palm: [0, 0, 1] },
  up: { at: [0.36, 0.8, 0.04], pole: [1, -0.5, 0], dir: [0.5, 1, 0], palm: [0, 0, 1] },
  down: { at: [0.36, 0.38, 0.08], pole: [1, 0.3, -0.4], dir: [0.4, -1, 0.2], palm: [-0.3, 0, 1] },
  wall: { at: [0.17, 0.56, 0.26], pole: [1, -0.8, 0], dir: [0.2, 1, 0], palm: [0, 0, 1], aim: 0.7 },
  spread: { at: [0.45, 0.6, 0.02], pole: [0, -1, -0.3], dir: [1, 0.3, 0], palm: [0, 0, 1] },
  limp: { at: [0.36, 0.36, 0.06], pole: [1, 0, -0.5], dir: [0.3, -1, 0.2], palm: [-0.5, 0, 1] },
  shrug: { at: [0.4, 0.6, 0.1], pole: [0.3, -1, 0], dir: [1, 0.2, 0.3], palm: [0, 1, 0.2] },
  walk: { at: [0.36, 0.46, 0.06], pole: [1, 0.2, -0.6], dir: [0.3, -1, 0.3], palm: [-1, 0, 0.3] },
};

const wind = { hz: -0.06, hy: -0.04, twist: -0.5, lean: -0.12, hyaw: 0.4, sq: 0.06, fwR: -1, fwL: 0.5, angry: 1 };
const slap = { hz: 0.12, hy: -0.03, twist: 0.5, lean: 0.3, hyaw: -0.4, hp: -0.15, sq: -0.06, fwR: 1, fwL: -0.8, angry: 1, mouth: 0.8, fzL: 0.1 };
const slap2 = { ...mirror(slap), hz: 0.13 };
const atk = strike(0.9, 0.65, 0.22, wind, [[0.36, slap, 'snap'], [0.48, { ...slap, hz: 0.11 }, 'io'], [0.56, { ...mirror(wind), hz: 0.08 }, 'io'], [0.68, slap2, 'snap'], [0.82, { ...slap2, mouth: 0.4 }, 'io']]);
const gather = { hz: -0.05, hy: -0.04, lean: -0.2, hp: -0.1, sq: 0.06, fw: -0.8, up: 0.3, angry: 0.8, psy: 0.6, glow: 0.4, aura: 0.5 };
const blast = { hz: 0.08, hy: -0.03, lean: 0.25, hp: -0.2, sq: -0.05, fw: 1, angry: 1, mouth: 0.8, psy: 1, glow: 0.6, aura: 0.6, shake: 0.4, fzL: 0.08 };
const sht = strike(1.0, 0.8, 0.28, gather, [[0.4, blast, 'snap'], [0.78, { ...blast, hz: 0.05, shake: 0.2 }, 'io']]);
const ouch = { z: -0.08, hz: -0.04, lean: -0.35, hp: -0.25, hr: 0.2, sq: 0.1, spread: 1, up: 0.3, hurt: 1, mouth: 0.8, wide: 1 };
const brace = { hy: -0.05, lean: 0.12, hp: 0.05, wall: 1, barrier: 1, angry: 0.7, glow: 0.3, fzL: 0.06, fzR: -0.06 };
const hop = { y: 0.16, sq: -0.08, lean: -0.12, hp: -0.15, up: 1, happy: 1, mouth: 0.8, fy: 0.04, fx: 0.04 };
const land = { hy: -0.06, sq: 0.12, spread: 0.8, happy: 1, mouth: 0.5 };
const ko = { down: 1, blink: 1, spread: 1, hr: 0.25, hp: 0.1, mouth: -0.6 };

const clips = {
  intro: C(1.4, [[0, { hy: -0.08, sq: 0.15, lean: 0.3, hp: 0.3, wall: 0.6, blink: 1 }], [0.12, { hy: -0.08, sq: 0.1, lean: 0.25, hp: 0.2, wall: 0.6 }],
    [0.28, { y: 0.14, sq: -0.1, lean: -0.15, hp: -0.2, up: 1, wide: 1, mouth: 1, fy: 0.05 }, 'out'], [0.4, { hy: -0.06, sq: 0.1, wall: 1 }, 'in'],
    [0.52, { wall: 1, feel: 1, barrier: 1, glow: 0.4, lean: 0.1, mouth: 0.6 }, 'back'], [0.68, { wall: 1, feel: -1, barrier: 1, glow: 0.3, lean: 0.1, mouth: 0.5 }],
    [0.82, { wall: 1, feel: 0.5, barrier: 0.6, glow: 0.2, lean: 0.1 }], [1, {}]]),
  attack: atk.slow, shoot: sht.slow,
  charge: C(1.1, [[0, {}], [0.25, { hy: -0.06, lean: 0.15, hp: 0.15, wall: 0.8, angry: 1, psy: 0.4, glow: 0.4, aura: 0.5, shake: 0.4 }, 'out'],
    [0.85, { y: 0.06, lean: -0.15, hp: -0.2, spread: 0.7, up: 0.5, angry: 1, mouth: 0.6, psy: 1, glow: 1, aura: 1, shake: 0.9, fy: 0.03 }], [1, { psy: 0.5, aura: 0.3 }]]),
  hit: C(0.6, [[0, { ...ouch, sq: 0.15 }], [0.2, ouch, 'out'], [0.55, { hz: -0.02, lean: 0.1, hp: 0.1, angry: 0.6, blink: 0.4 }], [1, {}]], { scaled: true }),
  faint: C(1.2, [[0, ouch], [0.22, { ...ouch, hurt: 0.6, blink: 0.5, roll: 0.1, side: 0.15 }, 'out'], [0.45, { ...ko, down: 0.25, roll: -0.08, hp: 0.3, limp: 0.6 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.04, sq: 0.08 }, 'out'], [1, ko]], { hold: true }),
  guard: C(0.9, [[0, {}], [0.2, { ...brace, feel: 0.6, glow: 0.5 }, 'back'], [0.5, { ...brace, feel: -0.6 }], [0.78, brace], [1, {}]]),
  happy: C(1.5, [[0, {}], [0.12, land, 'out'], [0.3, { ...hop, hr: 0.2, side: 0.1 }, 'out'], [0.46, land, 'in'], [0.64, { ...hop, hr: -0.2, side: -0.1, kick: 1 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: C(1.4, [[0, {}], [0.18, { shrug: 1, hr: 0.3, side: 0.12, hx: 0.04, happy: 1, mouth: 0.6, kick: 1 }, 'back'], [0.4, { shrug: 1, hr: -0.3, side: -0.12, hx: -0.04, happy: 1, mouth: 0.8, kick: -1 }],
    [0.62, { shrug: 1, hr: 0.3, side: 0.12, hx: 0.04, happy: 1, mouth: 0.6, kick: 1 }], [0.82, { shrug: 1, hr: -0.2, side: -0.08, happy: 1, mouth: 0.4 }], [1, {}]]),
};
const fidgets = [
  // feel along an invisible wall
  C(3.2, [[0, {}], [0.15, { wall: 1, feel: 1, lean: 0.1, hx: 0.03 }], [0.35, { wall: 1, feel: -1, lean: 0.1, hx: -0.03, barrier: 0.5 }], [0.55, { wall: 1, feel: 1, lean: 0.12, hx: 0.03, barrier: 0.6 }], [0.75, { wall: 1, feel: -0.5, lean: 0.1, barrier: 0.3 }], [0.88, { shrug: 1, hr: 0.2 }], [1, {}]]),
  // a theatrical bow
  C(2.6, [[0, {}], [0.2, { upR: 1, lean: -0.15, hp: -0.2 }], [0.45, { lean: 0.6, hp: 0.3, fwR: 0.5, upR: -0.6, upL: -0.3, spread: 0.6, blink: 1, fzR: -0.08 }], [0.7, { lean: 0.6, hp: 0.3, fwR: 0.5, upR: -0.6, upL: -0.3, spread: 0.6, blink: 1, fzR: -0.08 }], [1, {}]]),
  // pull an invisible rope
  C(2.8, [[0, {}], [0.15, { fwR: 1, fwL: 0.4, lean: 0.15 }], [0.32, { fwR: 0.3, fwL: 1, lean: -0.15, hz: -0.04 }], [0.5, { fwR: 1, fwL: 0.3, lean: 0.1 }], [0.67, { fwR: 0.3, fwL: 1, lean: -0.2, hz: -0.05, angry: 0.5 }], [0.82, { fw: 0.2, lean: -0.25, hz: -0.05, wide: 1 }], [1, {}]]),
  // shrug
  C(2.0, [[0, {}], [0.25, { shrug: 1, hr: 0.3, hy: 0.01 }, 'back'], [0.7, { shrug: 1, hr: 0.3, hy: 0.01 }], [1, {}]]),
];

function rig(ctx) {
  const { B, shiny } = ctx;
  const c1 = shiny ? 0x80f0a0 : 0xff80d0, c2 = shiny ? 0x60c8ff : 0xa080ff;
  if (shiny) ctx.u.uGlowC.value.set(c1);
  const chest = new Carrier(B.chest), hips = new Carrier(B.hips);
  const arms = ['L', 'R'].map((s) => new Arm(B, s, ['uarm', 'farm', 'palm'], HAND, POSES, chest));
  const legs = ['L', 'R'].map((s) => new Leg(B, s, ['thigh', 'calf', 'sole'], [1, 0.2, 0.45], hips));
  const hair = ['L', 'R'].map((s, i) => ({ sg: i ? -1 : 1, a: B['hair0' + s], b: B['hair1' + s] }));
  const wall = psychicFx('wall', 0.3, c1, c2), aura = psychicFx('aura', 0.4, c1, c2);
  wall.mesh.position.set(0, 0.62, 0.34); ctx.pivot.add(wall.mesh);
  B.hips.add(aura.mesh);
  const lag = new Lag(110, 8);
  let psy = 0;
  return {
    fx: [wall, aura],
    pose({ o, t, dt, mv, bat, gait, pivot }) {
      const dn = clamp(o.down, 0, 1), live = 1 - dn, sh = o.shake * 0.006;
      turnAbout(pivot, [0, 0.42, 0], o.tilt - dn * 1.4, o.spin, o.roll + dn * 0.15, o.x + Math.sin(t * 71) * sh, o.y - dn * 0.25, o.z - dn * 0.15);
      lag.step(o.x + o.hx + o.side * 0.2, o.y + o.hy - o.sq * 0.3, o.z + o.hz + o.lean * 0.2, dt);

      // a bouncy, swaying idle
      const gs = Math.sin(gait), sway = Math.sin(t * 2.4) * live * (1 - mv);
      const h = B.hips, r = h.userData.rest;
      h.position.set(r.x + o.hx + sway * 0.012, r.y + Math.min(o.hy, 0.02) - 0.01 - Math.abs(Math.sin(t * 4.8)) * 0.012 * bat * live * (1 - mv) + Math.abs(Math.cos(gait)) * 0.02 * mv, r.z + o.hz);
      const lean = o.lean * (1 - mv * 0.5);
      h.rotation.set(lean * 0.35, o.twist * 0.4, o.side * 0.5 + sway * 0.03 + gs * 0.08 * mv);
      B.chest.rotation.set(lean * 0.65, o.twist * 0.6, o.side * 0.5);
      B.head.rotation.set(o.hp + lag.y * 0.4, clamp(o.hyaw, -0.9, 0.9), o.hr - sway * 0.06 - gs * 0.06 * mv);
      chest.update(); hips.update();

      const feel = ch(o, 'feel'), wl = clamp(ch(o, 'wall'), 0, 1);
      for (const A of arms) {
        const i = A.sg > 0 ? 0 : Math.PI, fw = o['fw' + A.s] * (1 - mv), up = o['up' + A.s];
        A.reset('rest').to('ready', bat).to('walk', mv);
        A.to('limp', ch(o, 'limp')).to('spread', ch(o, 'spread')).to('shrug', ch(o, 'shrug')).to('wall', wl);
        A.to('up', up).to('down', -up).to('push', fw).to('pull', -fw);
        A.at.y += feel * A.sg * 0.08 * wl + Math.sin(t * 2.4 + i) * 0.012 * live + lag.y * 0.08;
        A.at.x += A.sg * Math.abs(feel) * 0.04 * wl;
        A.at.z += Math.sin(gait + i) * 0.1 * mv;
        A.solve();
      }
      const kick = ch(o, 'kick');
      for (const L of legs) {
        const ph = gait + (L.sg > 0 ? 0 : Math.PI), st = Math.sin(ph) * 0.06 * mv, lf = Math.max(0, Math.cos(ph)) * 0.05 * mv;
        const kk = clamp(kick * L.sg, 0, 1), fy = o['fy' + L.s] + lf + kk * 0.12;
        L.place(o.fx + kk * 0.04, fy, o['fz' + L.s] + st + kk * 0.08, fy * 1.5 - kk * 0.8, smooth(0, 0.7, dn), 0.06, 0.06, L.sg > 0 ? 0.08 : 0.02, 0.3);
      }
      for (const { sg, a, b } of hair) {
        const fl = Math.sin(t * 2.4 + sg) * 0.03 * live + lag.y * 0.8 - dn * 0.25 + clamp(ch(o, 'psy'), 0, 1) * 0.15;
        a.rotation.set(lag.z * 0.5, 0, sg * fl * 0.6); b.rotation.set(lag.z * 0.5, 0, sg * fl);
      }
      wall.mesh.position.set(h.position.x, 0.62 + o.hy, 0.31 + o.hz);
      if (dn > 0) ground(ctx, smooth(0.5, 1, dn));
    },
    post({ o, t, dt, u }) {
      psy = damp(psy, clamp(ch(o, 'psy'), 0, 1), 12, dt);
      u.uEye2.value.w = psy; u.uFace.value.x = o.mouth;
      wall.set(t, ch(o, 'barrier'), dt, this.hidden); aura.set(t, ch(o, 'aura'), dt, this.hidden);
    },
  };
}

export default mon({
  id: 'mrmime', size: 1.5, height: 1.0, radius: 0.4, center: 0.5, zoff: 0,
  res: 0.005, tris: 1600, skinSoft: 0.012, aoReach: 0.08, faceGroups: ['head'],
  base: { c: 0xf8ccc4, c2: 0xf0b4b0, lo: 0, hi: 0.9 },
  colors: { white: { c: 0xf4f2f4, c2: 0xdcdce6, lo: 0.2, hi: 0.7 }, pink: { c: 0xf0607a, c2: 0xe04a6a, lo: 0.2, hi: 0.8 }, blue: { c: 0x2c5c9c, c2: 0x24487e, lo: 0, hi: 1 } },
  shiny: { base: { c: 0xcce8c0, c2: 0xb0d4a8 }, white: { c: 0xe8f4ec, c2: 0xc4dcd0 }, pink: { c: 0x58c060, c2: 0x3ca050 }, blue: { c: 0x6a3ca0, c2: 0x522c84 } },
  line: 0x4a2428, outline: 0x5a3438, ao: 0xd0a8b8, glow: 0xff80d0,
  mouthAt: [0, 0.6, 0.3], mouthBone: 'chest',
  build, rig, refine, glslHead: LIB, get glsl() { return glsl(); }, get glslFace() { return face(); },
  anim: {
    plan: 'biped', fall: 'none', energy: 0.8, cadence: 12,
    battle: full({ hy: -0.03, lean: 0.08, hp: -0.05, fzL: 0.05, fzR: -0.04, angry: 0.3 }),
    windup: full(wind), strike: full(slap),
    clips, fast: { attack: atk.fast, shoot: sht.fast }, fidgets,
  },
});
