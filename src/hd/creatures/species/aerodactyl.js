import * as THREE from 'three';
import { fossil, Spring, Limb, probes, ground, modelMatrix, chainW, keys, gauss, clamp, lerp, smooth, f5, v3,
  V, add, sub, mul, mix3, norm, cross, dot, AY, AZ, curve, bez, mixW, sculptor, horn, controls, fastOf, slab, rod, frameAt, frameGLSL, LIB, eyeGLSL, reset, Inertia } from '../families/kabutops.js';

// Aerodactyl: a hovering pterosaur with a gaping, toothy maw, leathery wings and an arrow-tipped tail.
// Baked by tools/bake/kabutops.mjs.

const HOVER = 0.22;
const HIPS = [0, 0.28, -0.06], CHEST = [0, 0.41, 0.0], NECK = [0, 0.52, 0.05], HEAD = [0, 0.62, 0.08];
const MY = 0.66; // mouth line
const JAW = [0, MY, 0.12];
const HIP = [0.09, 0.23, -0.05], KNEE = [0.13, 0.14, 0.02], ANK = [0.13, 0.07, -0.02];
const TAIL = [[0, 0.26, -0.12], [0, 0.235, -0.23], [0, 0.23, -0.34], [0, 0.25, -0.44], [0, 0.29, -0.53], [0, 0.335, -0.60]];
const TR = [0.09, 0.062, 0.043, 0.03, 0.022, 0.018];

// ---------------------------------------------------------------- head
// The head is sculpted closed, as two shells that meet along the mouth line.
const CAV = { z: 0.275, rx: 0.07, rz: 0.14 };
function upper(S) {
  S.ball([0, MY + 0.05, 0.12], [0.122, 0.112, 0.125]);
  S.limb([0, MY + 0.03, 0.17], [0, MY + 0.025, 0.36], 0.115, 0.09, { k: 0.06, flat: 0.9 });
  // nose bump
  S.ball([0, MY + 0.098, 0.385], [0.036, 0.034, 0.036], { k: 0.045 });
  S.both(() => {
    S.ball([0.068, MY + 0.03, 0.13], [0.065, 0.08, 0.1], { k: 0.04 });
    S.limb([0.065, MY + 0.118, 0.245], [0.10, MY + 0.135, 0.165], 0.016, 0.022, { k: 0.035 }); // brow
    S.tube([[0.07, MY + 0.10, 0.08], [0.115, MY + 0.135, 0.0], [0.145, MY + 0.165, -0.08]], [0.045, 0.028, 0.01], { k: 0.03 });
  });
  S.trim(() => S.plane([0, MY, 0], [0, -1, 0]), 0.02);
  S.carve(() => S.ball([0, MY - 0.005, CAV.z], [CAV.rx, 0.045, CAV.rz]), 0.012);
}
function lower(S) {
  S.limb([0, MY - 0.01, 0.13], [0, MY - 0.012, 0.35], 0.112, 0.088, { flat: 0.9 });
  S.ball([0, MY - 0.045, 0.22], [0.098, 0.062, 0.15], { k: 0.04 });
  S.trim(() => S.plane([0, MY - 0.004, 0], [0, 1, 0]), 0.02);
  S.carve(() => S.ball([0, MY + 0.002, CAV.z], [CAV.rx - 0.004, 0.035, CAV.rz - 0.008]), 0.012);
}
function torso(S) {
  S.ball([0, 0.29, -0.05], [0.155, 0.145, 0.145], { bone: 'hips' });
  S.limb([0, 0.30, -0.05], [0, 0.44, 0.01], 0.145, 0.10, { bone: 'hips', bone2: 'chest', k: 0.06 });
  S.ball([0, 0.44, 0.01], [0.115, 0.10, 0.105], { bone: 'chest', k: 0.05 });
  S.limb([0, 0.47, 0.02], [0, 0.56, 0.04], 0.095, 0.075, { bone: 'chest', bone2: 'neck', k: 0.05 });
  S.limb([0, 0.56, 0.04], [0, MY + 0.04, 0.06], 0.075, 0.075, { bone: 'neck', bone2: 'head', k: 0.03 });
  // back spike
  S.limb([0, 0.45, -0.07], [0, 0.55, -0.17], 0.042, 0.012, { bone: 'chest', k: 0.03 });
  S.tube(TAIL, TR, { bones: ['tail0', 'tail1', 'tail2', 'tail3', 'tail4'], k: 0.05, group: 'tail' });
  S.both(() => S.with({ group: 'leg' }, () => {
    S.limb(HIP, KNEE, 0.07, 0.05, { bone: 'thighL', k: 0.04 });
    S.limb(KNEE, ANK, 0.044, 0.032, { bone: 'shinL', k: 0.02 });
    for (const k of [-1, 1]) S.tube([ANK, [ANK[0] + k * 0.02, 0.035, ANK[2] + 0.01], [ANK[0] + k * 0.026, 0.008, ANK[2] + 0.035]], [0.023, 0.018, 0.012], { bone: 'shinL', k: 0.012 });
  }));
}
function body(G) {
  const S = sculptor(G, { res: 0.006, tris: 5000, blend: 0.04 });
  torso(S);
  S.shell({ res: 0.0045, tris: 2800 }, () => S.with({ bone: 'head' }, () => upper(S)));
  S.shell({ res: 0.0045, tris: 1500 }, () => S.with({ bone: 'jaw' }, () => lower(S)));
  return S;
}

// Surface probes for placing the eyes and teeth.
const probe = (() => {
  const mk = (fn) => { const S = sculptor({ S: { bones: [{ name: 'root', parent: -1 }], bi: { root: 0 } } }, {}); fn(S); return S; };
  return { S: mk(upper), L: mk(lower) };
})();
const EYE = (() => {
  const at = probe.S.surf([0, MY + 0.085, 0.17], [0.85, 0.05, 0.5]);
  return frameAt(at, norm(mix3(probe.S.normal(at), norm([0.75, 0.15, 0.65]), 0.5)));
})();
const NOSE = probe.S.surf([0, MY + 0.085, 0.38], [0.5, 0.3, 1]);

// ---------------------------------------------------------------- teeth and tongue
function buildMouth(G) {
  // a point midway between the outer lip and the hollow, at angle a around the hollow's center
  const rim = (S, y, a) => {
    const o = [0, y, CAV.z], d = [Math.sin(a), 0, Math.cos(a)];
    let t = 0.4; while (t > 0 && S.dist(add(o, d, t)) > 0) t -= 0.002;
    const r = 1 / Math.hypot(d[0] / CAV.rx, d[2] / CAV.rz);
    return add(o, d, lerp(r, t, 0.35));
  };
  G.both(() => {
    for (let i = 0; i < 8; i++) {
      const a = 0.16 + i * 0.25;
      const p = rim(probe.S, MY + 0.016, a);
      horn(G, [p[0], MY + 0.012, p[2]], [0, -1, 0.05], [0, 0, -1], i === 1 || i === 2 ? 0.04 : 0.031, 0.0125, { w: 'head', part: 1, nu: 6, nv: 3, hook: 0.1, ln: 0.35, d: () => [0] });
      const q = rim(probe.L, MY - 0.02, a + 0.13);
      horn(G, [q[0], MY - 0.016, q[2]], [0, 1, 0.05], [0, 0, -1], 0.03, 0.012, { w: 'jaw', part: 1, nu: 6, nv: 3, hook: 0.1, ln: 0.35, d: () => [0] });
    }
  });
  rod(G, [[0, MY - 0.035, 0.14], [0, MY - 0.02, 0.24], [0, MY - 0.016, 0.32], [0, MY - 0.022, 0.39]], (t) => keys([[0, 0.045], [0.5, 0.052], [0.8, 0.046], [1, 0.03]], t), { nu: 10, nv: 10, flat: 0.4, bone: 'jaw', part: 1, d: [1], ln: 0.3 });
  // throat: a pouch stretched between the jaws that hides the neck
  G.grid(16, 6, (u, v) => {
    const a = (u * 2 - 1) * 1.75, bow = Math.sin(Math.PI * v);
    const r = 0.098 - 0.012 * bow;
    return { p: [Math.sin(a) * r, MY + lerp(0.03, -0.035, v), 0.215 - Math.cos(a) * 0.06 - 0.02 * bow], w: mixW('head', 'jaw', v), d: [0.5] };
  }, { part: 1, ln: 0, flip: true });
  // cheeks closing the corners of the mouth
  G.both(() => slab(G, 4, 6, (u, v) => [lerp(0.098, 0.092, u) - 0.006 * Math.sin(Math.PI * v), MY + lerp(0.03, -0.035, v), lerp(0.07, 0.235, u) - 0.035 * Math.sin(Math.PI * v) * u], {
    part: 0, thick: 0.006, ln: 0.5, at: (u, v) => ({ w: mixW('head', 'jaw', v), d: [0] }),
  }));
}

// ---------------------------------------------------------------- tail tip
function buildTip(G) {
  const a = TAIL[5], d = norm(sub(TAIL[5], TAIL[4])), n = norm(cross([1, 0, 0], d));
  // arrowhead in the vertical plane, twisted a little so it reads from the front
  const side = norm(add(mul(n, -1), [0.5, 0, 0]));
  slab(G, 8, 8, (u, v) => {
    const s = u * 2 - 1, w = 0.08 * (1 - v);
    const back = -0.05 * Math.abs(s) * (1 - v);
    return add(add(a, d, -0.02 + v * 0.17 + back), side, s * w);
  }, { w: 'tail4', part: 0, thick: (u, v) => 0.016 * (1 - Math.abs(u * 2 - 1)) * (1 - v * 0.8) + 0.0, d: [0, 0] });
}

// ---------------------------------------------------------------- wings
const W2 = { root: [0, 0], elbow: [0.18, 0.03], wrist: [0.32, 0.22], tip: [0.76, 0.14], inner: [0.46, -0.13], low: [0.02, -0.16] };
const WO = [0.085, 0.47, -0.03];
const WU = norm([1, 0.05, -0.2]);
const WV = norm(add([0, 1, -0.15], WU, -dot([0, 1, -0.15], WU)));
const WN = cross(WU, WV);
const wp = (p, d = 0) => add(add(add(WO, WU, p[0]), WV, p[1]), WN, d);
const l2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const armAt = (t) => (t < 0.45 ? bez(W2.root, [0.09, -0.01], W2.elbow, t / 0.45) : bez(W2.elbow, [0.27, 0.09], W2.wrist, (t - 0.45) / 0.55));
const leadAt = (t) => bez(W2.wrist, [0.56, 0.32], W2.tip, t);
const innerAt = (t) => bez(W2.wrist, [0.41, 0.05], W2.inner, t);
const inTrail = (u) => bez(W2.low, [0.26, -0.04], W2.inner, u);
const outTrail = (u) => bez(W2.inner, [0.54, 0.08], W2.tip, u);
const WB = ['chest', 'wArmL', 'wForeL', 'wHandL', 'wTipL'];
const armW = (t) => chainW(WB.slice(0, 4), [0.08, 0.45, 0.95], t, 0.12);
const leadW = (t) => chainW(['wHandL', 'wTipL'], [0.45], t, 0.15);

function buildWing(G) {
  const NI = 10, NO = 10;
  const col = (U, v) => {
    const i = U * (NI + NO);
    if (i <= NI) {
      const u = i / NI, top = armAt(u), bot = inTrail(u);
      const p = l2(l2(top, bot, v), innerAt(v), smooth(0.3, 1, u));
      const tw = chainW(WB.slice(0, 4), [0.15, 0.5, 0.8], u, 0.3);
      const w = mixW(mixW(armW(u), tw, v), 'wHandL', smooth(0.4, 1, u));
      return { p, w, d: -0.018 * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 0.8)) };
    }
    const u = (i - NI) / NO, base = l2(innerAt(v), leadAt(v), u), o = outTrail(u), s = l2(W2.inner, W2.tip, u);
    return { p: [base[0] + (o[0] - s[0]) * v * v, base[1] + (o[1] - s[1]) * v * v], w: mixW('wHandL', leadW(v), u), d: -0.022 * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 0.8)) };
  };
  // front face (toward WN) has side -1 because v runs downward
  slab(G, NI + NO, 7, (u, v) => { const c = col(u, v); return wp(c.p, c.d); }, { part: 0.5, thick: 0.003, ln: 0.8, at: (u, v, s) => ({ w: col(u, v).w, d: [u, v, s < 0 ? 1 : 0], ao: 0.8 + 0.2 * smooth(0, 0.4, v) }) });

  // spar
  const pts = [add(wp(W2.root), [-0.05, -0.03, 0.02])];
  for (let i = 1; i <= 6; i++) pts.push(wp(armAt(i / 6)));
  for (let i = 1; i <= 6; i++) pts.push(wp(leadAt(i / 6)));
  const c = curve(pts), L = c.getLengths(12), tot = L[12], t0 = L[1] / tot, t1 = L[6] / tot;
  rod(G, pts, (t) => (t < t1 ? lerp(0.034, 0.022, t / t1) + 0.006 * gauss(t - lerp(t0, t1, 0.45), 0.04) : lerp(0.022, 0.004, ((t - t1) / (1 - t1)) ** 1.2)) + 0.008 * gauss(t - t1, 0.03), {
    nu: 8, nv: 36, up: WN, part: 0, capA: false,
    at: (t) => ({ w: t < t1 ? armW(clamp((t - t0) / (t1 - t0), 0, 1)) : leadW((t - t1) / (1 - t1)), d: [0, 0] }),
  });
  // three fingers at the wrist
  const W = wp(W2.wrist);
  for (const a of [2.3, 1.75, 1.2]) {
    const d = norm(add(add(mul(WU, Math.cos(a)), WV, Math.sin(a)), WN, 0.25));
    const b = add(W, d, 0.01), m = add(b, d, 0.045), e = add(add(m, d, 0.03), WN, 0.02);
    rod(G, [b, m, e], (t) => lerp(0.017, 0.012, t), { nu: 6, nv: 6, bone: 'wHandL', part: 0, d: [0, 0], capA: false });
    horn(G, add(e, d, -0.006), norm(add(d, WN, 0.8)), mul(d, -1), 0.035, 0.012, { w: 'wHandL', part: 1, nu: 6, nv: 3, hook: 0.2, ln: 0.5, d: () => [0] });
  }
}

// ---------------------------------------------------------------- shading
const GLSL_HEAD = LIB + frameGLSL('E', EYE);
const GLSL = /* glsl */`
vec3 N0 = normalize(vBN);
vec3 skin = mix(uPal[1], uPal[0], smoothstep(.1,.8,p.y));
if (vAux.z < .25) {
  col = skin;
  // slightly paler belly
  col = mix(col, uPal[0]*1.08, smoothstep(.0,.08,p.z-mix(-.05,.02,(p.y-.3)*4.))*(1.-smoothstep(.08,.13,q.x))*smoothstep(.15,.25,p.y)*(1.-smoothstep(.5,.6,p.y))*.7);
  gGloss = .12; gGlossP = 24.; gSheen = .3;
  float part = vP0.x;
  if (part > .25) {
    bool up = part < .75;
    float dy = up ? p.y-${f5(MY)} : ${f5(MY - 0.004)}-p.y;
    // mouth interior: the hollow and the rim of each jaw
    vec2 m = vec2(p.x/(up?${f5(CAV.rx + 0.008)}:${f5(CAV.rx + 0.004)}), (p.z-${f5(CAV.z)})/(up?${f5(CAV.rz + 0.008)}:${f5(CAV.rz)}));
    float cav = (length(m)-1.)*.07;
    cav = max(cav, dy-(up?.05:.04));
    float inside = fAA(cav);
    vec3 mc = mix(uPal[4], uPal[5], smoothstep(.0,.03,dy));
    mc = mix(mc, uPal[5]*.6, smoothstep(.25,.12,p.z));
    col = mix(col, mc, inside); gIn = inside*.7; gGloss*=1.-inside; gSheen*=1.-inside;
    if (up) {
      ${eyeGLSL({ w: 0.034, h: 0.025, brow: 0.35, slant: 0.5, look: [-0.3, -0.1], ir: [0.42, 0.6], iris: 'uPal[7]', pupil: [0.4, 0.75], ink: 'uPal[8]' })}
      // nostrils
      float nd = length((q-${v3(NOSE)})*vec3(1.,.8,1.))-.007;
      col = mix(col, uPal[8], fAA(nd)*.8);
    }
  }
} else if (vAux.z < .75) {
  float u = vP0.x, v = vP0.y, pu = fract(u*2.), crease = abs(u-.5);
  float mid = sin(pu*3.1416);
  vec3 mc = mix(uPal[3], uPal[2], smoothstep(.0,.8,v)*(.6+.4*mid));
  mc *= 1.-.12*(1.-smoothstep(0.,.08,crease));
  mc *= 1.-.15*(1.-smoothstep(0.,.15,v));
  col = vP0.z > .5 ? mc : mix(skin, uPal[3], .6)*(1.-.1*(1.-smoothstep(0.,.08,crease)));
  gEmit += mc*.06*vP0.z;
  gSheen = .2;
} else {
  float k = vP0.x;
  if (k < .25) { col = vec3(.97,.96,.92); gGloss = .3; gEye = .3; }
  else if (k < .75) { col = mix(uPal[5]*.7, uPal[4]*.8, smoothstep(.16,.22,p.z)); gIn = .7; }
  else { col = mix(uPal[6]*.8, uPal[6], smoothstep(.15,.35,p.z)); col *= 1.-.2*(1.-smoothstep(0.,.006,q.x)); gIn = .5; gGloss = .3; }
}
`;

// ---------------------------------------------------------------- animation
const K = controls({ gape: 'jaw', kick: 'aux', reach: 'aux2', yaw: 'spin', calm: 'ear' });
const roar = { lean: -0.2, hp: -0.12, mouth: 1.2, angry: 1, flap: 0.5, beat: 0.6, tLift: 0.4, wag: 1 };
const wind = { z: -0.1, y: 0.06, lean: -0.3, hp: -0.2, mouth: 1.2, angry: 1, flap: 0.7, fold: 0.2, tLift: 0.3 };
const strike = { z: 0.2, y: -0.04, lean: 0.45, hp: -0.35, mouth: 1.3, angry: 1, flap: -0.3, fold: 0.3, reach: 1, tLift: 0.3 };
const bite = { ...strike, gape: -1, mouth: 0, z: 0.22 };
const inhale = { z: -0.08, y: 0.04, lean: -0.35, hp: -0.3, mouth: 0.4, angry: 0.8, glow: 0.5, flap: 0.6, puff: 1 };
const exhale = { z: 0.08, lean: 0.35, hp: -0.3, mouth: 1.3, angry: 1, glow: 0.6, flap: 0.1, fold: -0.2, shake: 0.6, tLift: 0.4, calm: 0.6 };
const hit = { z: -0.1, lean: -0.4, hp: -0.35, hr: 0.25, roll: 0.15, hurt: 1, mouth: 1, flap: 0.5, fold: -0.3, kick: 1 };
const cheer = { y: 0.12, lean: -0.15, hp: -0.1, happy: 1, mouth: 1, beat: 1, flap: 0.3, wag: 1.5, kick: 1 };
const guard = { z: -0.05, y: -0.03, lean: 0.2, hp: 0.15, fold: -1, flap: 0.1, gape: -0.8, angry: 1, blink: 0.2, calm: 1 };
const ko = { down: 1, blink: 1, gape: -0.6, hyaw: 0.5, hp: -0.3 };

const clips = {
  intro: K.clip(1.4, [[0, { y: 0.35, z: -0.2, fold: 0.6, lean: 0.4, gape: -0.8, angry: 0.6 }], [0.3, { y: -0.05, lean: -0.1, flap: 0.6, beat: 1, angry: 1 }, 'out'], [0.5, { ...roar, shake: 0.6 }, 'back'], [0.82, { ...roar, shake: 0.4, hyaw: 0.15 }], [1, {}]]),
  attack: K.clip(0.8, [[0, {}], [0.28, wind, 'out'], [0.44, strike, 'snap'], [0.54, bite, 'snap'], [0.72, { ...bite, z: 0.16 }], [1, {}]]),
  shoot: K.clip(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, z: 0.05, shake: 0.4 }], [1, {}]]),
  charge: K.clip(1.1, [[0, {}], [0.25, { y: -0.04, lean: 0.2, hp: 0.2, fold: 0.5, gape: -0.6, angry: 1, glow: 0.4, shake: 0.4 }, 'out'], [0.6, { y: -0.05, lean: 0.25, hp: 0.25, fold: 0.6, gape: -0.6, angry: 1, glow: 0.8, shake: 0.8 }], [0.75, { ...roar, glow: 1, shake: 1 }, 'snap'], [1, {}]]),
  hit: K.clip(0.6, [[0, hit], [0.2, hit, 'out'], [0.55, { z: -0.03, lean: 0.15, hp: 0.1, angry: 0.8, blink: 0.4, fold: 0.3 }], [1, {}]], { scaled: true }),
  faint: K.clip(1.3, [[0, hit], [0.2, { ...hit, y: 0.05 }, 'out'], [0.4, { down: 0.3, lean: 0.2, hp: 0.3, blink: 0.7, flap: 0.4, roll: -0.2 }], [0.7, ko, 'in'], [0.82, { ...ko, y: 0.03 }, 'out'], [1, ko]], { hold: true }),
  guard: K.clip(0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.75, guard], [1, {}]]),
  happy: K.clip(1.5, [[0, {}], [0.25, { ...cheer, roll: 0.2, yaw: 0.3 }, 'out'], [0.5, { ...cheer, y: 0.06, roll: -0.2, yaw: -0.3 }], [0.75, { ...cheer, roll: 0.1 }], [1, {}]]),
  taunt: K.clip(1.2, [[0, {}], [0.2, { ...roar, flap: 0.7 }, 'back'], [0.4, { ...strike, z: 0.1 }, 'snap'], [0.5, { ...bite, z: 0.1 }, 'snap'], [0.65, { ...strike, z: 0.1 }], [0.75, { ...bite, z: 0.1 }, 'snap'], [1, {}]]),
};
const fast = { attack: fastOf(clips.attack, 0.6, 0.25), shoot: fastOf(clips.shoot, 0.8, 0.15) };
const fidgets = [
  K.clip(2.6, [[0, {}], [0.2, { hyaw: 0.7, twist: 0.2 }], [0.45, { hyaw: 0.7, twist: 0.2 }], [0.65, { hyaw: -0.6, twist: -0.2 }], [0.85, { hyaw: -0.6 }], [1, {}]]),
  K.clip(2.2, [[0, {}], [0.3, { lean: -0.2, hp: -0.35, mouth: 1.3, blink: 1, flap: 0.5 }], [0.65, { lean: -0.2, hp: -0.35, mouth: 1.3, blink: 1, flap: 0.5, shake: 0.2 }], [0.8, { gape: -1 }], [1, {}]]),
];

const _q = new THREE.Quaternion();
function wrot(b, W, lift, sweep, stroke = 0) {
  const q = b.quaternion.setFromAxisAngle(AY, W.sg * sweep);
  if (stroke) q.multiply(_q.setFromAxisAngle(AZ, W.sg * stroke));
  q.multiply(_q.setFromAxisAngle(W.n, W.sg * lift));
}

function rig(ctx) {
  const { B, o } = ctx, c = K.view(o);
  const bodyP = probes(ctx, ['hips', 'chest', 'neck', 'head', 'jaw'], 50);
  const sides = ['L', 'R'].map((s, i) => {
    const sg = i ? -1 : 1;
    return { sg, n: V(WN[0] * sg, WN[1], WN[2]), arm: B['wArm' + s], fore: B['wFore' + s], hand: B['wHand' + s], tip: B['wTip' + s], thigh: B['thigh' + s], shin: B['shin' + s] };
  });
  const tail = new Limb([0, 1, 2, 3, 4].map((i) => B['tail' + i]), add(TAIL[5], norm(sub(TAIL[5], TAIL[4])), 0.12), [0.06, 0.045, 0.035, 0.03, 0.06]);
  const I = new Inertia(), hs = new Spring(130, 10), ts = new Spring(70, 7), ls = new Spring(80, 7);
  const M = new THREE.Matrix4();
  let ph = Math.random() * 6, wph = 0, amp = 1;

  return {
    pose(x) {
      const { t, dt, mv, bat } = x;
      const dn = clamp(o.down, 0, 1), alive = 1 - dn;
      const want = (1 + o.beat * 0.4 + mv * 0.2) * (1 - clamp(c.calm, 0, 1) * 0.8) * alive;
      amp = dt > 0 ? lerp(amp, want, 1 - Math.exp(-10 * dt)) : want;
      ph += dt * (6 + o.beat * 4 + mv * 2 + bat); wph += dt * (2.5 + o.wag * 4 + mv * 3);
      reset(x);
      const wv = (k) => { const p = ph - k; return Math.sin(p + 0.35 * Math.sin(p)); };
      const A = 0.42 * amp, w0 = wv(0), w1 = wv(0.7), w2 = wv(1.3), w3 = wv(1.9);
      const vel = I.step(o.twist * 0.1 + o.spin * 0.2 + o.x, o.y, o.z + o.lean * 0.1, dt);
      hs.v += (vel.y * 0.5 - vel.z * 0.5) * dt * 8; ts.v -= vel.x * dt * 10; ls.v += vel.z * dt * 12;
      const hS = clamp(hs.step(0, dt), -0.2, 0.2), tS = clamp(ts.step(0, dt), -0.4, 0.4), lS = clamp(ls.step(0, dt), -0.5, 0.5);

      const H = B.hips, sh = o.shake * 0.006;
      const lift = (HOVER + o.y - wv(0.8) * 0.025 * amp) * alive + Math.max(0, o.y) * dn;
      H.position.x += o.x + Math.sin(t * 71) * sh;
      H.position.y += lift - dn * 0.2;
      H.position.z += o.z + o.hz;
      const lean = o.lean + 0.28 * alive + mv * 0.35;
      H.rotation.set(lean * 0.6 + o.tilt + dn * 1.35, o.spin, o.roll + Math.sin(t * 1.3) * 0.03 * alive + dn * 0.15);
      B.chest.rotation.set(lean * 0.4, o.twist * 0.6, o.side * 0.5);
      B.chest.scale.setScalar(1 + clamp(o.puff, 0, 1) * 0.06 + Math.sin(t * 2.5) * 0.008);
      const gape = clamp(0.8 + o.mouth * 0.5 + c.gape + Math.sin(t * 2.5) * 0.05 * alive, 0, 1.3);
      const hp = clamp(o.hp, -0.4, 0.4) * 0.7 + hS - gape * 0.35 - 0.28 * alive - mv * 0.25 - dn * 0.5, hyaw = clamp(o.hyaw, -1, 1) * 0.8;
      B.neck.rotation.set(hp * 0.4, hyaw * 0.4, o.hr * 0.4);
      B.head.rotation.set(hp * 0.6, hyaw * 0.6, o.hr * 0.6);
      B.jaw.rotation.x = gape * 0.8;
      ground(x, H, bodyP, 0.01);

      const f = Math.max(0, o.fold) + Math.max(0, Math.cos(ph)) * amp * 0.25, g = Math.max(0, -o.fold);
      const up = clamp(o.flap, -0.5, 0.9);
      for (const W of sides) {
        const k = alive;
        wrot(W.arm, W, lerp(up * 0.4 - f * 0.25 + g * 0.3, -0.6, dn), lerp(f * 0.7 - g * 0.9 - w0 * A * 0.3, -0.05, dn), (w0 * A + up * 0.2) * k);
        wrot(W.fore, W, (f * 0.4 + up * 0.15 - g * 0.4) * k - dn * 0.3, (f * 0.15 - g * 0.6) * k, w1 * A * 0.35);
        wrot(W.hand, W, (-f * 0.9 - g * 0.3 + up * 0.1) * k - dn * 0.2, (f * 0.2 - g * 0.7) * k, w2 * A * 0.4);
        wrot(W.tip, W, (-f * 0.3 + w3 * A * 0.25) * k, -g * 0.4 * k, w3 * A * 0.3);
        const kick = Math.sin(t * 14 + W.sg * 1.5) * c.kick * 0.4;
        W.thigh.rotation.set((0.15 + mv * 0.5 + lS - c.reach * 0.9 + kick + Math.sin(ph - 1.5 + W.sg) * 0.06) * k + dn * 0.9, 0, W.sg * dn * 0.4);
        W.shin.rotation.set((0.1 + mv * 0.3 - c.reach * 0.3) * k, 0, 0);
      }
      tail.b.forEach((b, i) => b.rotation.set(lerp(o.tLift * 0.1 + Math.sin(ph - i * 0.8) * 0.04 * amp, i === 0 ? -1.0 : -0.12, dn), (o.tCurl * 0.2 + Math.sin(wph - i * 0.8) * (0.1 + 0.1 * o.wag) + tS * 0.4) * alive + dn * 0.15, 0));
      modelMatrix(x, H, M);
      tail.solve(M, 0.005);
    },
  };
}

export default fossil({
  id: 'aerodactyl', size: 2.1, height: 0.9, hover: HOVER, radius: 0.6, center: 0.45,
  mouthAt: [0, MY - 0.08, 0.42], mouthBone: 'head',
  //        skin      skin low   wing      wing dark mouth     mouth dark tongue   iris      ink
  pal: [0xb4aac8, 0x948aa8, 0xa77cc8, 0x7a54a0, 0xc8485a, 0x7a1e30, 0xf08a8c, 0x3cb860, 0x2a2236],
  shinyPal: [0xfa88b8, 0xe464a0, 0x28a8d8, 0x1c70a8],
  lines: [0x4a4060, 0x4a3060, 0x5a2030], shinyLines: [0x6a3a5a, 0x20305a, 0x5a2030],
  ao: 0xa898c0, glow: 0xe0c8ff,
  shade: { rim: 0.4, soft: 0.18, ramp: -0.06, amb: 1.3 },
  bones(S) {
    S.bone('hips', 'root', HIPS); S.bone('chest', 'hips', CHEST); S.bone('neck', 'chest', NECK); S.bone('head', 'neck', HEAD); S.bone('jaw', 'head', JAW);
    for (let i = 0; i < 5; i++) S.bone('tail' + i, i ? 'tail' + (i - 1) : 'hips', TAIL[i]);
    S.both(() => {
      S.bone('thighL', 'hips', HIP); S.bone('shinL', 'thighL', KNEE);
      S.bone('wArmL', 'chest', wp(W2.root)); S.bone('wForeL', 'wArmL', wp(W2.elbow)); S.bone('wHandL', 'wForeL', wp(W2.wrist)); S.bone('wTipL', 'wHandL', wp(leadAt(0.45)));
    });
  },
  mesh(G) {
    G.sculpt(body(G), { part: 0, relax: 8, skinSoft: 0.02, aoReach: 0.1, at: (v) => { v.d = [v.shell / 2]; if (v.shell) v.ao = Math.max(v.ao, 0.75); } });
    buildMouth(G); buildTip(G);
    G.both(() => buildWing(G));
  },
  glslHead: GLSL_HEAD, glsl: GLSL, rig,
  anim: {
    clips, fast, fidgets,
    battle: K.battle({ lean: 0.1, hp: -0.08, angry: 0.6, gape: 0.15, wag: 0.4 }),
    windup: K.windup(wind), strike: K.strike(strike),
  },
});
