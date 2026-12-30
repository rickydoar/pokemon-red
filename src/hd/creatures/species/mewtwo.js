// Mewtwo: the engineered legend. Gaunt torso, heavy thighs, a thick tail that curls overhead.
import * as THREE from 'three';
import { mon, V, add, sub, mix, norm, f, v2, handFrame, ramp, path, project, LIB, channels, Lag, Leg, Arm, Chain, Carrier, turnAbout, ground, psychicFx, setEyes, rescale, Sweep, chainW, clamp, lerp, smooth, damp } from '../families/mewtwo.js';

// ---------- proportions ----------
const HIP = [0.092, 0.47, -0.005], KNEE = [0.138, 0.265, 0.068], ANK = [0.142, 0.085, 0.0];
const SH = [0.082, 0.705, -0.005], EL = [0.165, 0.6, -0.025], WR = [0.225, 0.495, 0.035];
const HAND = handFrame(WR, norm(sub(WR, EL)), [-1, -0.3, 0]);
const HC = [0, 0.885, 0.0]; // skull center
const H = (x, y, z) => [HC[0] + x, HC[1] + y, HC[2] + z];
const HORN0 = H(0.046, 0.03, -0.012), HORN1 = H(0.067, 0.104, -0.032);
const HS = 1.1; // head scale

const TAIL = path([[0, 0.44, 0.0], [0, 0.395, -0.12], [0.02, 0.395, -0.24], [0.08, 0.45, -0.34], [0.16, 0.55, -0.4], [0.24, 0.67, -0.41], [0.32, 0.75, -0.38], [0.39, 0.76, -0.3], [0.44, 0.71, -0.23], [0.465, 0.62, -0.19], [0.47, 0.55, -0.18]]);
const TAIL_R = ramp([[0, 0.09], [0.1, 0.09], [0.22, 0.076], [0.36, 0.055], [0.5, 0.036], [0.62, 0.026], [0.7, 0.026], [0.82, 0.042], [0.92, 0.044], [1, 0.036]]);
const NT = 10, TB = Array.from({ length: NT }, (_, i) => 'tail' + i), TJ = TB.map((_, i) => 0.12 + (i / NT) * 0.86);
const tp = (t) => TAIL.getPointAt(t).toArray();

let EYE = { at: [0.04, 0.87, 0.07], n: [0.6, 0, 0.8] };

function build(S) {
  S.bone('hips', 'root', [0, 0.47, 0]);
  S.bone('spine', 'hips', [0, 0.55, 0]);
  S.bone('chest', 'spine', [0, 0.63, 0]);
  S.bone('neck', 'chest', [0, 0.74, -0.01]);
  S.bone('head', 'neck', [0, 0.825, -0.005]);

  // ---- torso ----
  S.on('hips');
  S.ball([0, 0.45, 0.0], [0.1, 0.105, 0.102], { group: 'belly' });
  S.ball([0, 0.462, 0.042], [0.086, 0.11, 0.084], { group: 'belly', k: 0.03 });
  S.ball([0, 0.525, -0.014], [0.09, 0.065, 0.07], { bone: 'hips', k: 0.05, group: 'torso' });
  S.limb([0, 0.54, -0.01], [0, 0.615, -0.002], 0.062, 0.043, { bone: 'hips', bone2: 'spine', k: 0.04, group: 'torso' });
  S.limb([0, 0.605, -0.002], [0, 0.7, -0.006], 0.044, 0.056, { bone: 'chest', k: 0.04, group: 'torso' });
  S.ball([0, 0.705, -0.005], [0.08, 0.045, 0.05], { bone: 'chest', k: 0.03, group: 'torso' });
  S.limb([0, 0.73, -0.012], [0, 0.845, -0.005], 0.024, 0.02, { bone: 'neck', k: 0.02, group: 'torso' });
  // second tube from the skull to the upper back
  S.tube([[0, 0.725, -0.04], [0, 0.768, -0.082], [0, 0.815, -0.092], [0, 0.86, -0.062]], [0.018, 0.0145, 0.0145, 0.019], { bones: ['chest', 'neck', 'head'], k: 0.015, group: 'torso' });

  // ---- chest mantle: a smooth plate over the ribs with openings for the arms ----
  S.shell({ res: 0.0032, tris: 2000, group: 'mantle', color: 'mantle' }, () => {
    S.on('chest');
    S.ball([0, 0.708, -0.004], [0.094, 0.054, 0.064]);
    S.ball([0, 0.692, 0.026], [0.074, 0.054, 0.046], { k: 0.02 });
    S.both(() => {
      S.ball([0.033, 0.68, 0.03], [0.042, 0.042, 0.04], { k: 0.02 });
      S.ball([0.07, 0.72, -0.004], [0.044, 0.037, 0.05], { k: 0.02 });
    });
    S.ball([0, 0.708, -0.032], [0.078, 0.046, 0.038], { k: 0.02 });
    S.both(() => S.carve(() => S.ball([0.118, 0.668, -0.002], [0.042, 0.064, 0.036]), 0.01));
    S.carve(() => S.ball([0, 0.774, 0.008], [0.046, 0.022, 0.06]), 0.016);
    S.carve(() => S.ball([0, 0.626, 0.05], [0.02, 0.02, 0.05]), 0.016);
    S.carve(() => S.ball([0, 0.64, -0.06], [0.11, 0.04, 0.055]), 0.02);
  });

  // ---- tail root; the rest is swept ----
  TB.forEach((b, i) => S.bone(b, i ? TB[i - 1] : 'hips', tp(TJ[i])));
  S.limb(tp(0.02), tp(0.1), 0.088, 0.08, { bone: 'hips', k: 0.05, group: 'belly' });

  // ---- legs ----
  S.both(() => {
    S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('soleL', 'calfL', ANK);
    S.with({ group: 'leg', color: 'limb' }, () => {
      const up = sub(HIP, KNEE);
      S.ball(add(mix(HIP, KNEE, 0.22), [0.024, 0.0, -0.006]), [0.068, 0.118, 0.092], { bone: 'thighL', k: 0.014, dir: [0, 0, 1], up });
      S.limb([0.052, 0.54, -0.012], add(mix(HIP, KNEE, 0.15), [0.022, 0, -0.008]), 0.04, 0.058, { bone: 'hips', bone2: 'thighL', k: 0.03 });
      S.tube([add(mix(HIP, KNEE, 0.3), [0.02, 0, -0.006]), add(mix(HIP, KNEE, 0.55), [0.014, 0, -0.004]), add(mix(HIP, KNEE, 0.8), [0.005, 0, 0]), KNEE], [0.066, 0.062, 0.046, 0.033], { bone: 'thighL', k: 0.06, inner: 0.01 });
      S.tube([KNEE, mix(KNEE, ANK, 0.3), mix(KNEE, ANK, 0.65), ANK], [0.033, 0.031, 0.024, 0.022], { bone: 'calfL', k: 0.04, inner: 0.01 });
      S.with({ bone: 'soleL' }, () => {
        const o = [ANK[0], 0, ANK[2]], yaw = 0.22;
        const P = (x, y, z) => [o[0] + x * Math.cos(yaw) + z * Math.sin(yaw), y, o[2] - x * Math.sin(yaw) + z * Math.cos(yaw)];
        S.limb(ANK, P(0, 0.036, 0.05), 0.024, 0.031, { k: 0.03 });
        S.limb(P(0, 0.055, 0.0), P(0, 0.03, -0.028), 0.023, 0.025, { k: 0.02 });
        S.ball(P(0, 0.029, -0.032), 0.029, { k: 0.012 });
        for (const s of [-1, 1]) {
          S.limb(P(s * 0.01, 0.037, 0.045), P(s * 0.03, 0.029, 0.112), 0.028, 0.024, { k: 0.015 });
          S.ball(P(s * 0.032, 0.028, 0.118), [0.03, 0.029, 0.034], { k: 0.012 });
        }
      });
    });
  });

  // ---- head ----
  const h0 = S.prims.length;
  S.shell({ res: 0.003, tris: 3000, group: 'head' }, () => {
    S.on('head');
    S.ball(HC, [0.069, 0.069, 0.076]);
    S.ball(H(0, 0.014, 0.022), [0.06, 0.057, 0.06], { k: 0.03 });
    // muzzle
    S.limb(H(0, -0.005, 0.028), H(0, -0.06, 0.078), 0.056, 0.022, { k: 0.035 });
    S.limb(H(0, -0.035, 0.0), H(0, -0.066, 0.072), 0.046, 0.018, { k: 0.03 });
    S.ball(H(0, -0.059, 0.082), [0.024, 0.018, 0.02], { k: 0.015 });
    S.both(() => {
      S.ball(H(0.04, -0.012, 0.005), [0.037, 0.04, 0.05], { k: 0.035 });
      S.limb(H(0.054, -0.024, 0.01), H(0.012, -0.064, 0.078), 0.022, 0.013, { k: 0.025 });
      // brow
      S.limb(H(0.056, 0.022, 0.036), H(0.014, -0.014, 0.082), 0.015, 0.012, { k: 0.014 });
    });
    const hd = norm(sub(HORN1, HORN0));
    S.both(() => {
      S.tube([H(0.046, 0.0, -0.008), HORN0, add(mix(HORN0, HORN1, 0.55), [-0.003, 0, 0]), add(HORN1, hd, 0.02)], [0.03, 0.03, 0.018, 0.014], { k: 0.03, inner: 0.01, group: 'horn' });
      S.carve(() => S.box(add(HORN1, hd, 0.03), [0.035, 0.035, 0.03], { dir: hd, round: 0.002 }), 0.005);
    });
  });
  const T = rescale(S, h0, HC, HS, [0, -0.006, 0.004]);
  const at = S.surf(T(H(0, -0.013, 0.015)), [0.6, -0.06, 1]);
  EYE = { at, n: norm(mix(S.normal(at), norm([0.55, 0.15, 1]), 0.4)) };
  S.mouth({ at: S.surf(T(H(0, -0.058, 0.056)), [0, -0.3, 1]), n: [0, -0.25, 1], w: 0.018, open: 0.017, smile: -0.003, frown: 0, line: 0.0019, depth: 0.03, inside: 0x5a2a50, tongue: 0xc07090 });

  // ---- arms ----
  S.both(() => {
    S.bone('uarmL', 'chest', SH); S.bone('farmL', 'uarmL', EL); S.bone('palmL', 'farmL', WR);
    S.shell({ res: 0.003, tris: 1600, group: 'arm', color: 'limb' }, () => {
      S.limb(SH, EL, 0.024, 0.017, { bone: 'uarmL' });
      S.limb(EL, WR, 0.017, 0.0155, { bone: 'farmL', k: 0.012 });
      S.limb(mix(EL, WR, 0.15), mix(EL, WR, 0.6), 0.0195, 0.016, { bone: 'farmL', k: 0.015 });
      S.with({ bone: 'palmL' }, () => {
        S.limb(HAND.at(-0.01), HAND.at(0.03), 0.015, 0.025, { k: 0.015, flat: 0.7, up: HAND.N });
        for (const [a, l] of [[-0.95, 0.07], [0, 0.078], [0.95, 0.07]]) {
          const d = (r, c) => HAND.at(0.028 + Math.cos(a) * r, Math.sin(a) * r, c);
          S.tube([d(0.01, 0), d(l * 0.62, 0.006), d(l, 0.024)], [0.016, 0.0125, 0.0125], { k: 0.012 });
          S.ball(d(l, 0.024), 0.021, { k: 0.01 });
        }
      });
    });
  });
}

function refine(g, bi) {
  const X = new Sweep(bi);
  X.tube(TAIL, (t) => { const r = TAIL_R(t), k = smooth(0.66, 0.85, t); return [r * lerp(1, 0.85, k), r * lerp(1, 1.1, k)]; },
    (u, t) => ({ w: chainW(TB, TJ, t, 'hips', 1), layer: 0, ao: lerp(0.75, 1, smooth(0.08, 0.25, t)) }),
    { seg: 52, nu: 16, up: [0, 1, 0], cap1: 0.07 });
  X.install(g);
}

const glsl = () => `{
  float limb = (vP0.y-.5)*.08, mantle = cLayer(vP0.z);
  if (vAux.y < .5 && mantle < .5 && p.y < .62) {
    // the tail's color runs up the belly in a tall oval and around the root behind
    float front = cEll(vec2(p.x, p.y-.452), vec2(.088, .128));
    float back = cEll(vec2(p.x, p.y-.4), vec2(.12, .13));
    float d = mix(back, front, smoothstep(-.06, .04, p.z));
    d = max(d, -limb);
    if (vP0.x < .5) d = -1.;
    col = mix(col, mPal(1, p.y), mFill(d));
  }
  if (mantle > .5 && p.z > .03) {
    // sternum creases
    vec2 c = vec2(q.x, p.y);
    float d = min(mStroke(c, vec2(.012,.718), vec2(.008,.692), .0006, .0022), mStroke(c, vec2(.008,.692), vec2(.017,.664), .0022, .0006));
    col = mix(col, col*vec3(.6,.54,.7), mFill(d)*.8);
  }
}`;
const face = () => `{
  // frown crease beside each eye
  { vec2 c = vec2(q.x, p.y) - ${v2(EYE.at[0] - 0.03, EYE.at[1] + 0.004)};
    if (p.z > ${f(EYE.at[2])}) col = mix(col, uLine, mFill(min(mStroke(c, vec2(.003,.013), vec2(0.,.003), .0004, .0014), mStroke(c, vec2(0.,.003), vec2(.002,-.007), .0014, .0004)))*.4*(1.-uEye.z)); }
  ${project(EYE.at, EYE.n)}
  e /= ${f(HS)};
  if (abs(ed) < .05 && length(e) < .065) {
    float blink = uEye.x, ang = uEye.y, hap = uEye.z, hurt = uEye.w, psy = uEye2.w;
    vec3 ink = uLine*.6;
    e = cRot(-.5 - ang*.1)*e;
    float W = .031, Hh = .017*(1.+uEye2.z*.18);
    float ux = clamp(e.x/W, -1., 1.);
    float bow = max(1.-ux*ux, 0.);
    // upper lid runs nearly straight; the lower lid sags toward the outer corner
    float up0 = Hh*(.1 + .55*pow(bow,.45) + .12*ux) - ang*Hh*.3*(1.-ux*.6);
    float lo0 = -Hh*pow(bow,.7)*mix(.7, 1.3, ux*.5+.5) + ang*Hh*.15;
    float mid = -Hh*.3;
    float top = mix(up0, mid, blink), bot = mix(lo0, mid, blink);
    float ends = abs(e.x)-W;
    float ap = max(max(e.y-top, bot-e.y), ends);
    float shut = smoothstep(.4,.6,max(hap,hurt)), vis = (1.-shut)*(1.-smoothstep(.85,1.,blink));
    float ins = mFill(ap)*vis;
    // heavy upper lash sweeping past the outer corner
    float lash = max(max(e.y-top-mix(.002,.0048,ux*.5+.5), top-e.y-.001), ends-.0015);
    float flick = mStroke(e, vec2(W*.85, Hh*.3*(1.-blink)-Hh*.25*blink), vec2(W*1.2, Hh*.45*(1.-blink)), .0032, .0004);
    float lower = max(abs(e.y-bot)-.0013*(.4+.6*bow), ends);
    col = mix(col, ink, mFill(min(min(lash, flick), lower))*vis);
    col = mix(col, ink, mFill(max(abs(e.y-mid)-.0028*(.3+.7*bow), ends))*smoothstep(.8,.95,blink)*(1.-shut));
    vec3 ec = mix(uWhite, uWhite*vec3(.7,.68,.85), smoothstep(-.008,-.001,e.y-top)*.6);
    vec2 ip = e - vec2(-.002, -.002) - vec2(uEye2.x*side, uEye2.y)*vec2(.005,.003);
    ip = cRot(.45)*ip;
    vec2 ir = vec2(.0098,.0155);
    float id = cEll(ip, ir), gy = ip.y/ir.y;
    vec3 ic = mix(uIris2, uIris, smoothstep(-.8,-.1,gy)); ic = mix(ic, uIris3, smoothstep(0.,.7,gy));
    ic = mix(ic, uIris3*.5, smoothstep(-.0025,-.0005,id));
    ec = mix(ec, ic, mFill(id));
    ec = mix(ec, vec3(.02,.01,.04), mFill(cEll(ip, vec2(.0032,.0095))));
    float gl = mFill(length(vec2(ip.x*side, ip.y)-vec2(.0035,.004))-.0026);
    ec = mix(ec, vec3(1.), gl);
    vec3 pc = mix(vec3(1.2), uGlowC*1.4, smoothstep(.0,.02,length(ip)));
    ec = mix(ec, pc, psy);
    col = mix(col, ec, ins); gEye = ins*(1.-psy*.6); gGlint = gl*ins; gGlow = max(gGlow, ins*psy*.8);
    col = mix(col, uGlowC, (1.-smoothstep(0.,.012,ap))*psy*(1.-ins)*.6*vis);
    vec2 se = cRot(.5)*e;
    col = mix(col, ink, mFill(mHappy(se, .017, .0028))*smoothstep(.4,.6,hap));
    col = mix(col, ink, mFill(mHurt(se, .018, .0028))*smoothstep(.4,.6,hurt)*(1.-smoothstep(.4,.6,hap)));
  }
}`;

// ---------- animation ----------
// Per arm: fw > 0 thrusts the palm forward, fw < 0 draws it back; up > 0 raises the hand, up < 0 sweeps it low and back.
// Shared: gather (cup an orb), brace (crossed guard), spread, limp, calm (palms turned up), float, psy (eyes), orb, aura.
const MAP = { gather: 'aux', brace: 'aux2', spread: 'flap', limp: 'fold', calm: 'ear', float: 'by', psy: 'bz', orb: 'beat', aura: 'jaw' };
const { C, full, strike, ch } = channels(MAP);

const POSES = {
  rest: { at: [0.245, 0.515, 0.05], pole: [0.5, -0.2, -1], dir: [0.3, -1, 0.35], palm: [-1, -0.2, -0.2],
    R: { at: [0.235, 0.54, 0.1], dir: [0.2, -0.8, 0.6], palm: [-0.8, -0.3, -0.4] } },
  ready: { at: [0.25, 0.57, 0.08], pole: [0.6, -0.3, -1], dir: [0.3, -0.5, 1], palm: [-0.6, -0.8, 0],
    R: { at: [0.18, 0.68, 0.2], pole: [0.7, -1, -0.2], dir: [0.1, 1, 0.35], palm: [-0.1, 0.2, 1] } },
  thrust: { at: [0.11, 0.7, 0.26], pole: [0.7, -1, 0], dir: [0.15, 1, 0.3], palm: [0, 0.25, 1], aim: 0.8 },
  draw: { at: [0.22, 0.63, -0.1], pole: [0.5, -0.3, -1], dir: [0.3, 0.2, 1], palm: [-0.5, 0.3, 0.8] },
  raise: { at: [0.25, 0.9, 0.06], pole: [1, -0.3, -0.3], dir: [0.3, 1, 0.1], palm: [-0.2, 0.1, 1] },
  sweep: { at: [0.25, 0.54, -0.12], pole: [0.8, 0.2, 0.3], dir: [0.35, -0.8, -0.5], palm: [-0.5, -0.5, 0.6] },
  gather: { at: [0.14, 0.63, 0.13], pole: [1, -0.6, -0.3], dir: [-0.2, 0.35, 1], palm: [-1, 0.15, 0.1] },
  brace: { at: [0.08, 0.68, 0.2], pole: [0.8, -1, 0], dir: [-0.1, 1, 0.15], palm: [0, 0.1, 1], aim: 0.6 },
  spread: { at: [0.33, 0.74, 0.06], pole: [0.2, -1, -0.4], dir: [1, 0.35, 0.2], palm: [0, 0.1, 1] },
  limp: { at: [0.23, 0.5, 0.08], pole: [0.4, 0, -1], dir: [0.1, -1, 0.3], palm: [-1, 0, 0] },
  calm: { at: [0.27, 0.6, 0.1], pole: [0.5, -0.6, -1], dir: [0.6, 0.1, 0.8], palm: [0, 1, 0] },
  fallen: { at: [0.13, 0.56, 0.17], pole: [0.3, -0.5, -1], dir: [0, -0.8, 0.6], palm: [-1, 0, 0] },
};

const wind = { hz: -0.06, hy: -0.04, twist: -0.55, lean: -0.1, hyaw: 0.45, fwR: -1, fwL: 0.6, angry: 1, psy: 0.5, glow: 0.2, tCurl: -0.5, tLift: 0.3, fzL: 0.06 };
const blow = { hz: 0.12, hy: -0.04, twist: 0.5, lean: 0.3, hyaw: -0.45, hp: -0.15, fwR: 1, upL: -1, angry: 1, mouth: 0.8, psy: 1, glow: 0.4, tCurl: 0.7, fzL: 0.12, fzR: -0.06 };
const atk = strike(0.75, 0.55, 0.3, wind, [[0.46, blow, 'snap'], [0.68, { ...blow, hz: 0.1, mouth: 0.4, psy: 0.6 }, 'io']]);
const gather = { float: 0.6, hz: -0.04, lean: -0.12, hp: 0.12, gather: 1, orb: 0.8, psy: 0.8, aura: 0.5, glow: 0.4, angry: 0.8, tLift: 0.4 };
const blast = { float: 0.7, hz: 0.06, lean: 0.22, hp: -0.15, fw: 1, psy: 1, aura: 0.6, glow: 0.6, angry: 1, mouth: 0.9, shake: 0.4, tLift: 0.5 };
const sht = strike(1.0, 0.8, 0.3, gather, [[0.42, blast, 'snap'], [0.78, { ...blast, hz: 0.04, shake: 0.2, mouth: 0.5 }, 'io']]);
const ouch = { z: -0.07, hz: -0.04, hy: -0.02, lean: -0.3, hp: -0.25, hr: 0.15, twist: 0.2, spread: 0.6, hurt: 1, mouth: 0.6, tLift: -0.4 };
const brace = { hy: -0.05, lean: 0.15, hp: 0.12, brace: 1, angry: 0.8, glow: 0.3, aura: 0.4, tCurl: 0.6, fzL: 0.06, fzR: -0.05 };
const power = { float: 1, lean: -0.1, hp: -0.2, spread: 0.75, up: 0.3, psy: 1, aura: 1, glow: 0.7, angry: 1, mouth: 0.7, shake: 0.5, tLift: 0.6, wag: 0.6 };
const proud = { float: 0.5, lean: -0.1, hp: -0.15, calm: 1, happy: 1, wag: 0.8, tLift: 0.4 };
const kneel = { hy: -0.13, lean: 0.4, hp: 0.3, limp: 1, blink: 0.6, mouth: 0.3, tLift: -0.6, fzL: 0.08, fzR: -0.1 };
const ko = { down: 1, blink: 1, mouth: 0.25, limp: 1, hp: 0.15, hr: 0.1, lean: 0.2 };

const clips = {
  intro: C(1.6, [[0, { float: 1.6, y: 0.1, calm: 1, hp: 0.25, blink: 1, aura: 1, glow: 0.6, spin: -0.8 }],
    [0.22, { float: 1.2, calm: 1, hp: 0.2, blink: 1, aura: 0.8, glow: 0.5 }, 'out'],
    [0.32, { float: 1.1, calm: 1, hp: -0.05, psy: 1, aura: 0.8, glow: 0.5, angry: 1 }],
    [0.5, { ...power, up: 0.5, shake: 0.6 }, 'back'], [0.78, { ...power, shake: 0.3 }], [1, {}]]),
  attack: atk.slow, shoot: sht.slow,
  charge: C(1.1, [[0, {}], [0.25, { ...gather, float: 0.5, orb: 0.5, shake: 0.3 }, 'out'], [0.85, { ...gather, float: 1, orb: 1, aura: 1, psy: 1, glow: 0.8, shake: 0.8, hp: 0.05 }], [1, { float: 0.6, psy: 0.6, aura: 0.4 }]]),
  hit: C(0.6, [[0, { ...ouch, sq: 0.06 }], [0.2, ouch, 'out'], [0.55, { hz: -0.02, lean: 0.12, hp: 0.1, angry: 1, psy: 0.4 }], [1, {}]], { scaled: true }),
  faint: C(1.5, [[0, ouch], [0.18, { ...ouch, hurt: 0.6, blink: 0.4 }, 'out'], [0.42, kneel, 'in'], [0.58, { ...kneel, blink: 0.9, side: 0.1 }], [0.85, ko, 'in'], [0.92, { ...ko, y: 0.02 }, 'out'], [1, ko]], { hold: true }),
  guard: C(0.9, [[0, {}], [0.2, { ...brace, aura: 0.8, glow: 0.5 }, 'back'], [0.75, brace], [1, {}]]),
  happy: C(1.6, [[0, {}], [0.2, { ...proud, spin: 0.3, hr: 0.12 }, 'out'], [0.45, { ...proud, float: 0.8, spin: -0.3, hr: -0.12 }], [0.7, { ...proud, spin: 0.15, hr: 0.08, aura: 0.4, glow: 0.3 }], [0.85, proud], [1, {}]]),
  taunt: C(1.4, [[0, {}], [0.2, { lean: -0.12, hp: -0.2, hr: 0.12, twist: -0.2, hyaw: 0.2, fwR: 0.7, angry: 0.6, psy: 0.5, glow: 0.2 }, 'back'],
    [0.4, { lean: -0.12, hp: -0.2, hr: 0.12, twist: -0.2, hyaw: 0.2, fwR: 0.45, angry: 0.6, psy: 0.7, glow: 0.3 }],
    [0.6, { lean: -0.12, hp: -0.2, hr: 0.12, twist: -0.2, hyaw: 0.2, fwR: 0.7, angry: 0.6, psy: 0.5, glow: 0.2 }],
    [0.8, { lean: -0.1, hp: -0.15, fwR: 0.45, angry: 0.6, psy: 0.6 }], [1, {}]]),
};
const fidgets = [
  // study the power gathering in one palm
  C(3.4, [[0, {}], [0.2, { gather: 1, hp: 0.25, orb: 0.3, psy: 0.3 }], [0.5, { gather: 1, hp: 0.25, orb: 0.7, psy: 0.7, glow: 0.25 }], [0.75, { gather: 1, hp: 0.2, orb: 0.5, psy: 0.5, glow: 0.2 }], [1, {}]]),
  // survey the surroundings
  C(3.6, [[0, {}], [0.15, { calm: 1, hyaw: 0.5, hp: -0.1 }], [0.45, { calm: 1, hyaw: 0.5, hp: -0.1 }], [0.6, { calm: 1, hyaw: -0.5, hp: -0.1 }], [0.85, { calm: 1, hyaw: -0.5, hp: -0.1 }], [1, {}]]),
  // rise into a brief meditation
  C(3.6, [[0, {}], [0.25, { float: 0.8, spread: 0.35, blink: 1, hp: 0.1, aura: 0.5, glow: 0.3 }], [0.75, { float: 1, spread: 0.4, blink: 1, hp: 0.05, aura: 0.6, glow: 0.35 }], [1, {}]]),
];

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ORB_AT = [0, 0.665, 0.21];

function rig(ctx) {
  const { B, shiny } = ctx;
  setEyes(ctx, shiny ? [0x4cae48, 0xa8e890, 0x1c5a2a] : [0x8a4cc8, 0xc890f0, 0x3c1a70]);
  const c1 = shiny ? 0x60e080 : 0xa060ff, c2 = shiny ? 0x40c8c0 : 0x6080ff;
  if (shiny) ctx.u.uGlowC.value.set(0x70e080);
  const chest = new Carrier(B.chest), hips = new Carrier(B.hips);
  const arms = ['L', 'R'].map((s) => new Arm(B, s, ['uarm', 'farm', 'palm'], HAND, POSES, chest));
  const legs = ['L', 'R'].map((s) => new Leg(B, s, ['thigh', 'calf', 'sole'], [0.35, 0, 1], hips));
  const tail = TB.map((n, i) => {
    const d = V(sub(tp(Math.min(1, TJ[i] + 0.09)), tp(TJ[i]))).normalize();
    // lifting swings each segment upward
    const lift = V3().crossVectors(d, V3(0, 1, 0)); if (lift.lengthSq() < 0.05) lift.set(1, 0, 0); lift.normalize();
    return { b: B[n], lift };
  });
  const aura = psychicFx('aura', 0.36, c1, c2), orb = psychicFx('orb', 0.065, c1, c2);
  aura.mesh.position.set(0, 0.05, 0); B.hips.add(aura.mesh);
  orb.mesh.position.copy(V(ORB_AT).sub(B.chest.userData.bind)); B.chest.add(orb.mesh);
  const lag = new Lag(70, 8), q = new THREE.Quaternion(), Y = V3(0, 1, 0);
  const chain = new Chain(tail.map((s) => s.b), tp(1));
  // where each tail segment points once Mewtwo lies on the ground
  const LAID = TB.map((_, i) => { const a = 1.1 - i * 0.22; return V3(Math.cos(a), i ? -0.03 : -0.4, -Math.sin(a)).normalize(); });
  const laid = TB.map(() => V3());
  let wag = 0, hov = 0, psy = 0;

  return {
    fx: [aura, orb],
    pose({ o, t, dt, mv, bat, pivot, clip, k }) {
      const dn = clamp(o.down, 0, 1), live = 1 - dn;
      const want = Math.max(ch(o, 'float'), mv * 0.8) * live;
      hov = clip === 'intro' && k < 0.05 ? want : damp(hov, want, 8, dt);
      const fl = clamp(hov, 0, 1), bob = Math.sin(t * 2.2) * 0.015 * fl;
      const sh = o.shake * 0.004;
      const lift = hov * 0.16 + bob;
      const sq = clamp(o.sq, -0.2, 0.2) * 0.5; pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      turnAbout(pivot, [0, 0.45, 0], o.tilt + mv * 0.18, o.spin + dn * 0.5, o.roll + dn * 1.4 + Math.sin(t * 1.3) * 0.02 * fl,
        o.x + Math.sin(t * 71) * sh + dn * 0.05, o.y + lift - dn * 0.3, o.z + mv * 0.02);
      lag.step(o.x + o.hx + o.twist * 0.1, o.y + o.hy + lift, o.z + o.hz + o.lean * 0.1, dt);

      const br = Math.sin(t * 1.8) * live;
      const h = B.hips, r = h.userData.rest;
      h.position.set(r.x + o.hx, r.y + Math.min(o.hy, 0.01) * (1 - fl) + br * 0.003 - 0.012, r.z + o.hz * (1 - fl * 0.5));
      const lean = o.lean + mv * 0.1;
      h.rotation.set(lean * 0.25, o.twist * 0.3, o.side * 0.3);
      B.spine.rotation.set(lean * 0.4 + br * 0.012, o.twist * 0.35, o.side * 0.35);
      B.chest.rotation.set(lean * 0.4 + br * 0.012, o.twist * 0.35, o.side * 0.35);
      // the second neck limits how far the head turns
      const hp = clamp(o.hp - mv * 0.15, -0.4, 0.45), hy = clamp(o.hyaw, -0.7, 0.7);
      B.neck.rotation.set(hp * 0.4, hy * 0.45, o.hr * 0.4);
      B.head.rotation.set(hp * 0.6 + lag.y * 0.2, hy * 0.55, o.hr * 0.6);
      chest.update(); hips.update();

      for (const A of arms) {
        const fw = o['fw' + A.s] * (1 - mv), up = o['up' + A.s], i = A.sg > 0 ? 0 : 1.7;
        A.reset('rest').to('ready', bat).to('sweep', mv * 0.8);
        A.to('limp', ch(o, 'limp')).to('spread', ch(o, 'spread')).to('calm', ch(o, 'calm')).to('brace', ch(o, 'brace')).to('gather', ch(o, 'gather'));
        A.to('raise', up).to('sweep', -up).to('thrust', fw).to('draw', -fw).to('fallen', dn);
        A.at.y += Math.sin(t * 1.8 + i) * 0.006 * live + lag.y * 0.05;
        A.at.x += A.sg * Math.sin(t * 1.3 + i) * 0.004 * live;
        A.at.z += lag.z * 0.05;
        A.solve();
      }
      for (const L of legs) {
        const i = L.sg > 0 ? 0 : 1, sw = Math.sin(t * 1.9 + i * 2) * 0.012;
        const fz = o['fz' + L.s], fy = o['fy' + L.s];
        const free = Math.max(fl, smooth(0, 0.6, dn));
        // dangling legs while afloat; the left knee rides a little higher
        let ax = -0.02, ay = (i ? 0.03 : 0.08) + sw, az = (i ? -0.04 : 0.03) - mv * 0.1 + lag.z * 0.08, ap = 0.75;
        ax = lerp(ax, 0.0, dn); ay = lerp(ay, i ? 0.06 : 0.1, dn); az = lerp(az, i ? 0.02 : 0.1, dn); ap = lerp(ap, 0.4, dn);
        L.place(o.fx, fy, fz, fy * 3, free, ax, ay, az, ap);
      }

      wag += dt * (1.4 + o.wag * 4 + mv * 2);
      tail.forEach(({ b, lift: ax }, i) => {
        const k = (i + 1) / NT, w = Math.sin(wag - i * 0.6) * (0.025 + 0.06 * o.wag + 0.03 * mv) * (0.4 + k) * live;
        b.quaternion.setFromAxisAngle(ax, (o.tLift * 0.06 + lag.y * 0.12 + Math.sin(wag * 0.8 - i * 0.5) * 0.012) * live * (i < 6 ? 1 : -0.5) - dn * (i < 5 ? 0.12 : 0.05) + mv * (i < 5 ? -0.05 : 0));
        q.setFromAxisAngle(Y, (w + o.tCurl * 0.07 + lag.x * 0.15) * live - dn * (i < 4 ? 0.25 : 0.05));
        b.quaternion.premultiply(q);
      });
      if (dn > 0) { q.copy(pivot.quaternion).invert(); LAID.forEach((d, i) => laid[i].copy(d).applyQuaternion(q)); chain.aim(laid, smooth(0.1, 0.9, dn)); }
      if (dn > 0 || o.hy < -0.08) ground(ctx, smooth(0.5, 1, dn));
    },
    post({ o, t, dt, u }) {
      psy = damp(psy, clamp(ch(o, 'psy'), 0, 1), 12, dt);
      u.uEye2.value.w = psy;
      aura.set(t, ch(o, 'aura'), dt, this.hidden);
      orb.set(t, ch(o, 'orb') * clamp(ch(o, 'gather') * 1.5, 0, 1), dt, this.hidden);
    },
  };
}

const SKIN = { c: 0xe0dae8, c2: 0xcac0d6, lo: 0, hi: 0.9 }, SKIN_S = { c: 0xb0d8bc, c2: 0x90c0a4 };

export default mon({
  id: 'mewtwo', size: 2.4, height: 1.0, radius: 0.36, center: 0.5,
  res: 0.0045, tris: 6200, floor: 0, skinSoft: 0.02, aoReach: 0.08, faceGroups: ['head'],
  base: SKIN,
  colors: { tail: { c: 0x9a6cb0, c2: 0x7c5496, lo: 0.3, hi: 0.8 }, limb: SKIN, mantle: SKIN },
  shiny: { base: SKIN_S, limb: SKIN_S, mantle: SKIN_S, tail: { c: 0x4cc048, c2: 0x2c9438 } },
  line: 0x2c2038, outline: 0x4a3c5c, ao: 0xb0a0c8, glow: 0xb070ff, shade: { shade: 0xe0d4f0, amb: 1.15, soft: 0.24 },
  mouthAt: ORB_AT, mouthBone: 'chest',
  build, rig, refine, zoff: -0.1, glslHead: LIB, get glsl() { return glsl(); }, get glslFace() { return face(); },
  anim: {
    plan: 'biped', fall: 'none', energy: 0.5, breath: 1.8,
    battle: full({ hy: -0.03, lean: 0.1, hp: -0.06, twist: 0.25, hyaw: -0.22, fzL: 0.06, fzR: -0.05, fx: 0.015, angry: 0.5, tLift: 0.2, wag: 0.3 }),
    windup: full(wind), strike: full(blow),
    clips, fast: { attack: atk.fast, shoot: sht.fast }, fidgets,
  },
});
