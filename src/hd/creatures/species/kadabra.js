// Kadabra: a fox-faced psychic with a star on its brow, a heavy tail and a single spoon.
import * as THREE from 'three';
import { psychic, mageMoves, mageSkin, mir, makeFx, K, V, arr, v2, v3, curve, keys, chainW, lerp, smooth, add, mix, norm, dir, frame, cast, onFace, eyeCode, spoon, fist, openHand, foot, addClaws, whiskerRig, whisker, pauldron } from '../families/alakazam.js';

const HIP = [0.08, 0.3, 0.0], KNEE = [0.2, 0.235, 0.09], ANK = [0.21, 0.075, 0.02];
const ARM = {
  R: { sho: [0.12, 0.56, 0.0], elb: [0.26, 0.5, 0.0], wri: [0.3, 0.56, 0.13] },
  L: { sho: [0.12, 0.56, 0.0], elb: [0.25, 0.47, 0.02], wri: [0.29, 0.53, 0.14] },
};
const HR_ = frame(ARM.R.wri, [0.2, 0.2, 1], [0.2, 1, -0.15]);
const HL_ = frame(ARM.L.wri, [0.35, 0.8, 0.5], [0.3, 0.5, -0.8]);
const HC = [0, 0.74, 0.03], HRAD = [0.125, 0.108, 0.12];
const BRIDGE = [0, 0.765, 0.08], SNOUT = [0, 0.64, 0.25];
const EAR0 = [0.07, 0.79, 0.0], EAR1 = [0.17, 0.95, -0.07], EARN = [0.55, 0.25, 1];
const ST = whiskerRig([[0.005, 0.672, 0.2], [0.05, 0.668, 0.222], [0.11, 0.635, 0.225], [0.16, 0.575, 0.215], [0.19, 0.495, 0.2], [0.2, 0.42, 0.19]], [0.1, 0.38, 0.66]);
const TAIL = [[0, 0.32, -0.02], [0, 0.29, -0.13], [0.03, 0.26, -0.24], [0.09, 0.27, -0.34], [0.16, 0.33, -0.41], [0.22, 0.42, -0.45], [0.26, 0.52, -0.46], [0.28, 0.61, -0.45]];
const TR = [0.08, 0.115, 0.145, 0.16, 0.16, 0.145, 0.118, 0.082, 0.042, 0.0];
const tailC = curve(TAIL), TJ = [0.08, 0.3, 0.48, 0.65, 0.82], TB = TJ.map((_, i) => 'tl' + i);

let claws = { L: [], R: [] }, grip, bowl, starAt, starN, noseAt;
const eye = { w: 0.04, h: 0.026, brow: 0.3, slant: 0.7, arch: 0.05, low: 0.8, lowSlant: 0.4, lowBow: 0.5, rx: 1.15, ox: 0.08, ir: [0.12, 0.32], look: [-0.3, -0.12], lash: 0.17, rim: 0.06, glint: 0.5, round: 0.07 };

function build(S) {
  claws = { L: [], R: [] };
  S.bone('hips', 'root', [0, 0.31, 0]);
  S.bone('spine', 'hips', [0, 0.38, 0]);
  S.bone('chest', 'spine', [0, 0.47, 0]);
  S.bone('neck', 'chest', [0, 0.6, 0.01]);
  S.bone('head', 'neck', [0, 0.67, 0.03]);

  S.on('hips');
  S.ball([0, 0.32, 0.01], [0.1, 0.09, 0.095]);
  S.ball([0, 0.36, 0.035], [0.1, 0.1, 0.095], { bone: 'spine', k: 0.04 });
  S.limb([0, 0.3, 0.04], [0, 0.25, 0.05], 0.05, 0.028, { k: 0.03 });
  S.limb([0, 0.57, 0.01], [0, 0.71, 0.03], 0.05, 0.05, { bone: 'neck', bone2: 'head', k: 0.02 });
  TB.forEach((b, i) => S.bone(b, i ? TB[i - 1] : 'hips', arr(tailC.getPointAt(TJ[i]))));

  S.shell({ res: 0.004, tris: 3200, group: 'head' }, () => {
    S.on('head');
    S.ball(HC, HRAD);
    S.ball([0, 0.765, 0.075], [0.1, 0.085, 0.09], { k: 0.04 });
    S.both(() => {
      S.ball([0.07, 0.72, 0.06], [0.07, 0.062, 0.08], { k: 0.06 });
      S.limb([0.115, 0.71, 0.08], [0.01, 0.655, 0.23], 0.035, 0.02, { k: 0.045 });
    });
    S.limb(BRIDGE, SNOUT, 0.09, 0.03, { k: 0.045 });
    S.limb([0, 0.69, 0.07], add(SNOUT, [0, 0.0, -0.008]), 0.062, 0.028, { k: 0.045 });
    starAt = cast(S, [0, 0.95, 0.4], [0, -0.5, -0.8]);
    starN = S.normal(starAt);
    eye.at = cast(S, [0.062, 0.735, 0.5], [0, 0, -1]);
    eye.n = norm(mix(S.normal(eye.at), norm([0.5, 0.35, 1]), 0.45));
    noseAt = S.surf(add(SNOUT, [0, 0.005, -0.01]), [0.5, 0.35, 1]);
    S.both(() => {
      S.bone('earL', 'head', EAR0);
      S.limb(EAR0, EAR1, 0.08, 0.009, { flat: 0.55, up: EARN, k: 0.035, group: 'ear' });
      S.carve(() => S.limb(add(mix(EAR0, EAR1, 0.45), EARN, 0.04), add(mix(EAR0, EAR1, 0.78), EARN, 0.022), 0.034, 0.007, { flat: 0.5, up: EARN }), 0.01);
    });
  });
  ST.bones(S);

  S.shell({ res: 0.0045, tris: 1100, color: 'armor', group: 'armor' }, () => {
    S.on('chest');
    S.ball([0, 0.515, 0.015], [0.125, 0.12, 0.11]);
    S.ball([0, 0.56, -0.02], [0.105, 0.09, 0.095], { k: 0.04 });
    S.ball([0, 0.47, 0.03], [0.122, 0.08, 0.112], { k: 0.04 });
    S.trim(() => S.plane([0, 0.44, 0.02], [0, -1, 0.25]), 0.014);
    S.carve(() => S.plane([0, 0.625, 0.01], [0, -1, -0.25]), 0.014);
  });

  S.both((sg) => {
    const s = sg > 0 ? 'L' : 'R', { sho, elb, wri } = ARM[s], list = claws[s];
    S.bone('padL', 'chest', sho);
    pauldron(S, [0.16, 0.575, 0], [0.095, 0.09, 0.105], 0.6, 600);
    S.bone('uarmL', 'chest', sho); S.bone('farmL', 'uarmL', elb); S.bone('palmL', 'farmL', wri);
    const d = dir(elb, wri);
    S.shell({ res: 0.0035, tris: 1200, group: 'limb' }, () => {
      S.limb(sho, elb, 0.026, 0.023, { bone: 'uarmL' });
      S.limb(add(elb, d, 0.015), wri, 0.036, 0.03, { bone: 'farmL', k: 0.008 });
      if (sg < 0) grip = fist(S, HR_, 1.15, 'palmL', [-0.2, 0.2, 1]);
      else openHand(S, HL_, 1.15, 'palmL', list);
    });
    if (sg < 0) S.bone('spoonL', 'palmL', grip.o);

    S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('soleL', 'calfL', ANK);
    const cd = dir(KNEE, ANK);
    S.shell({ res: 0.004, tris: 1400, group: 'limb', floor: 0 }, () => {
      S.limb(HIP, KNEE, 0.036, 0.036, { bone: 'thighL' });
      S.limb(mix(HIP, KNEE, 0.35), mix(HIP, KNEE, 0.85), 0.04, 0.05, { bone: 'thighL', k: 0.02 });
      S.ball(add(KNEE, [0, 0.01, 0.01]), [0.058, 0.066, 0.056], { bone: 'calfL', k: 0.012 });
      S.limb(KNEE, add(KNEE, cd, 0.09), 0.056, 0.038, { bone: 'calfL', k: 0.015 });
      S.limb(add(KNEE, cd, 0.07), ANK, 0.04, 0.032, { bone: 'calfL', k: 0.02 });
      S.limb(ANK, [ANK[0], 0.04, ANK[2] + 0.01], 0.032, 0.04, { bone: 'soleL', k: 0.025 });
      foot(S, frame([ANK[0], 0, ANK[2] + 0.01], [0.35, 0, 1]), 1.1, 'soleL', list, { r: 0.03, len: 0.14, spread: 0.55, k: 0.025 });
    });
  });
  S.mouth({ at: SNOUT, n: [0, 0, 1], none: true });
}

function geo(G) {
  G.both((sg) => {
    addClaws(G, claws[sg > 0 ? 'L' : 'R']);
    if (sg < 0) bowl = spoon(G, grip, 0.3, 'spoonL');
    whisker(G, ST, {
      up: [0.4, 0.3, 1], from: 0.75, close: 0.8, nv: 20,
      W: (t) => keys([0.006, 0.014, 0.021, 0.024, 0.022, 0.017, 0.01], t),
      Th: (t) => lerp(0.009, 0.006, t),
      tips: [[-1, 0.84], [-0.4, 1.0], [0.1, 0.9], [0.5, 0.96], [1, 0.82]],
    });
  });
  G.sweep(tailC, 16, 30, [0, 1, 0], (a, t) => { const r = Math.max(0, keys(TR, t)) * (t >= 1 ? 0 : 1); return [Math.cos(a) * r, Math.sin(a) * r]; },
    (t) => ({ w: t < 0.2 ? [['hips', 1 - smooth(0.0, 0.2, t)], [TB[0], smooth(0.0, 0.2, t) + 1e-3]] : chainW(TB, TJ, t, 0.09), k: K.tail, d: [t], ao: 0.7 + 0.3 * smooth(0.05, 0.3, t) }));
}

function body() {
  const a = V(EAR0), b = V(EAR1), d = b.clone().sub(a), L = d.length(); d.normalize();
  const n = V(EARN); n.addScaledVector(d, -n.dot(d)).normalize();
  const s = new THREE.Vector3().crossVectors(d, n).normalize();
  return `
  if (p.y > .76 && vAux.y < .5 || p.y > .8) { vec3 ed = q-${v3(a)}; float al = dot(ed, ${v3(d)}), ac = dot(ed, ${v3(s)}), fr = dot(ed, ${v3(n)});
    float tri = cTri(vec2(ac, al), vec2(-.034,.065), vec2(.034,.065), ${v2(0, L - 0.03)}) - .005;
    float skull = (length((q-${v3(HC)})/${v3(HRAD)})-1.04)*.12;
    col = mix(col, uC[4], cFill(max(tri,-skull))*smoothstep(-.005,.008,fr)); }
  if (p.y < .45 && p.y > .25 && p.z > .05 && q.x < .08 && vP0.x > .5) {
    // three wavy marks on the belly
    float m = 1.;
    for (int i = -1; i <= 1; i++) {
      float fi = float(i), y = p.y - .355, len = i == 0 ? .052 : .044;
      float x = p.x - fi*.036 - .007*sin(y*95. + fi*.6);
      float w = .0075*(1.-smoothstep(len*.6, len, abs(y))*.5);
      m = min(m, max(abs(x)-w, abs(y)-len));
    }
    col = mix(col, uLine, cFill(m-.0025)*.7);
    col = mix(col, uC[3], cFill(m));
  }`;
}
function face() {
  return eyeCode(eye) + `
  { ${onFace(starAt, starN, 'p')}
    if (abs(edp) < .05) { float sd = xStar(e, .034, .45) - .001; col = mix(col, uC[3], cFill(sd)); gGlow = max(gGlow, cFill(sd)*uX.x); gEmit += uC[3]*cFill(sd)*uX.x*.8; } }
  { ${onFace(noseAt, [0.4, 0.5, 1])} if (abs(edp) < .02) col = mix(col, uLine, cFill(cEll(e, vec2(.004, .0065)))*.8); }`;
}

const moves = mageMoves({
  arms: ARM,
  // drops onto its seat and slumps, much as Abra does
  tweak: { ko: { hy: -0.15, hz: -0.05, lean: 0.4, side: 0.12, hp: 0.35, hyaw: 0.2, hr: 0.3, to: [0.8, -0.5, 0.2], aim: [0.8, 0.1, 0.5], palm: [0.8, -0.3, 0.4], splay: 0.1, stepL: 0.12, stepR: 0.1, lift: 0.03, pitch: -0.4, knee: 1.0 } },
  fidgets: (C) => [
    // glances back at its tail and swishes it
    C(2.6, [[0, {}], [0.25, { twist: 0.4, hyaw: 0.8, hp: 0.2, tCurl: -1.2, tLift: 0.4 }], [0.5, { twist: 0.4, hyaw: 0.8, hp: 0.2, tCurl: -1.4, tLift: 0.5, wag: 1.2 }], [0.75, { twist: 0.35, hyaw: 0.7, hp: 0.15, tCurl: -1, wag: 1 }], [1, {}]]),
  ],
});

export default psychic({
  id: 'kadabra', size: 1.6, height: 0.96, radius: 0.36, center: 0.48, mouthBone: 'head', mouthAt: [0, 0.72, 0.28],
  res: 0.005, tris: 1000, skinSoft: 0.015, aoReach: 0.1, faceGroups: ['head'],
  base: { c: 0xf8c43a, c2: 0xeaa62a, lo: 0.05, hi: 0.8 },
  colors: { armor: { c: 0x9a7468, c2: 0x7c5a54, lo: 0.2, hi: 0.65 } },
  shiny: { base: { c: 0xf6f0b0, c2: 0xe6d890 }, armor: { c: 0x8a5a48, c2: 0x6c4236 } },
  pal: { c: [0xfffaf0, 0xd8dce6, 0xfff0b8, 0xe8503c, 0xb07a28], iris: 0x2a1c14, iris2: 0x3a2818, iris3: 0x1a100c, outline: 0x5a3a14 },
  palShiny: { c: [0xfffaf0, 0xd8dce6, 0xfffbe6, 0xe86a80, 0xc8b070] },
  line: 0x3a2410, ao: 0xd8b0a0, glow: 0xff70d0, shade: { spec: 0 },
  build, geo, body, face, prep: (g, S) => mageSkin(g, S),
  parts: `
  if (kind == ${K.hair}) col = mix(uPal[0], uC[2], smoothstep(.4, .95, vP0.x));
  else if (kind == ${K.tail}) col = mix(skin, mix(uPal2[1], uPal[1], .5), cFill((abs(vP0.x-.27)-.035)*.7));`,
  moves,
  fx: () => [
    { fx: makeFx({ size: 0.11, star: 0.6 }), bone: 'spoonR', at: mir(bowl), gain: (G) => G.psy },
    { fx: makeFx({ size: 0.1, rings: 0.5, star: 0.5, front: 0.04, seed: 2 }), bone: 'head', at: starAt, gain: (G) => smooth(0.5, 1, G.psy) * 0.7 },
  ],
  rig: {
    arms: { R: { F: HR_.F, U: HR_.U, spoon: true }, L: { F: HL_.F, U: HL_.U } },
    stache: ST.names, stacheK: { up: 0.2, lag: 0.35, droop: 0.2, back: 0.05 },
    stoop: 0.06, chin: -0.05, stride: 0.09, lift: 0.05, cadence: 10, levH: 0.14, toe: 0.16, heel: 0.11,
    fall: { tilt: -0.15, roll: 0.1, at: [0, 0.2, 0] },
    tail: { names: TB, tip: TAIL[TAIL.length - 1], lay: [0.4, 0, -1], layCurl: 0.15, layRoot: 0.7, radii: [...TJ, 1].map((t) => Math.max(0.02, keys(TR, t))) },
  },
});
