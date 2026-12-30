import * as THREE from 'three';
import { fossil, Spring, Limb, probes, ground, modelMatrix, chainW, keys, gauss, clamp, lerp, smooth,
  V, add, sub, mul, mix3, norm, cross, dot, AY, bez, sculptor, horn, controls, fastOf, slab, rod, frameAt, frameGLSL, LIB, eyeGLSL, reset, Leg, Aim, dirOf, modelQ, Inertia } from '../families/kabutops.js';

// Kabutops: a hunched, armored hunter with a horned helmet and twin scythes.
// Baked by tools/bake/kabutops.mjs.

// ---------------------------------------------------------------- skeleton
const HIPS = [0, 0.40, -0.08], SPINE = [0, 0.47, -0.05], CHEST = [0, 0.55, 0.0], NECK = [0, 0.63, 0.06], HEAD = [0, 0.69, 0.12];
const SH = [0.09, 0.60, 0.03], EL = [0.21, 0.57, 0.04], WR = [0.36, 0.64, 0.12];
const HIP = [0.075, 0.39, -0.08], KNEE = [0.21, 0.28, 0.06], ANK = [0.20, 0.08, -0.05];
const TAIL = [[0, 0.41, -0.12], [0, 0.37, -0.22], [0, 0.32, -0.32], [0, 0.27, -0.42], [0, 0.23, -0.52]];

// ---------------------------------------------------------------- helmet
// Built in a local frame (z forward), then tipped forward over the neck.
const HO = [0, 0.765, 0.135], TILT = 0.18, HS = 1.08;
const ct = Math.cos(TILT), st = Math.sin(TILT);
const toW = (p) => [HO[0] + p[0] * HS, HO[1] + (p[1] * ct - p[2] * st) * HS, HO[2] + (p[1] * st + p[2] * ct) * HS];

const NOSE = [0, 0.27], TIP = [0.32, -0.16], BACK = [0, -0.17];
const frontE = (u) => { const p = bez(NOSE, [0.27, 0.17], TIP, u); p[1] += 0.045 * (1 - smooth(0, 0.2, u)) - 0.012 * gauss(u - 0.27, 0.08); return p; };
const backE = (u) => bez(BACK, [0.18, -0.15], TIP, u);
const MID = [[0, -0.12], [0.1, -0.02], [0.25, 0.06], [0.45, 0.125], [0.65, 0.145], [0.85, 0.13], [1, 0.09]];
const FRONT = [[0, -0.12], [0.1, -0.085], [0.2, -0.05], [0.3, -0.035], [0.45, -0.035], [0.65, 0.0], [0.85, 0.08], [1, 0.17]];
const REAR = [[0, 0.09], [0.3, 0.09], [0.6, 0.11], [1, 0.17]];
// u of the groove that separates the central lobe from the side wings
const lobe = (v) => 0.15 + 0.27 * smooth(0, 0.6, v);

function helm(u, v) {
  const a = frontE(u), b = backE(u);
  const x = lerp(a[0], b[0], v), z = lerp(a[1], b[1], v);
  const lin = lerp(keys(FRONT, u), keys(REAR, u), v);
  const mid = keys(MID, v) - lerp(MID[0][1], MID[MID.length - 1][1], v);
  const g = lobe(v), l = clamp(u / g, 0, 1);
  // domed central lobe, then a flatter wing that sweeps up to the horn
  const dome = mid * (1 - 0.5 * l ** 2.2) * (1 - smooth(g, 1, u) * 0.9) + 0.03 * Math.sin(Math.PI * v) * Math.sin(Math.PI * u);
  const step = -0.016 * smooth(g - 0.02, g + 0.04, u) * (1 - smooth(0.7, 1, u));
  return [x, lin + dome + step, z];
}
const helmThick = (u, v) => { const s = Math.max(0, Math.sin(Math.PI * clamp(v, 0, 1))); return 0.12 * s ** 0.7 * (1 - smooth(0.05, 0.8, u)) + 0.02 * s ** 0.5 * (1 - u) ** 0.7; };

function buildHelm(G) {
  const nu = 26, nv = 18;
  const Vv = (s) => 0.5 - 0.5 * Math.cos(Math.PI * s);
  for (const side of [1, -1]) {
    G.grid(nu * 2, nv, (a, b) => {
      const s = a * 2 - 1, u = Math.abs(s) ** 1.15, v = Vv(b);
      const p = helm(u, v), th = helmThick(u, v);
      const y = side > 0 ? p[1] + th * 0.15 : p[1] - th;
      return { p: toW([p[0] * Math.sign(s), y, p[2]]), ao: side > 0 ? 1 - 0.15 * gauss(u - lobe(v) - 0.02, 0.04) : 0.6, d: [u, v, side > 0 ? 0 : 1, 0] };
    }, { w: 'head', part: 0, flip: side < 0 });
  }
  // rear spike under the back of the helmet
  horn(G, toW([0, 0.06, -0.08]), [0, -0.8, -0.6], [0, -1, 0.3], 0.17, 0.1, { w: 'head', part: 0, flat: 0.7, hook: 0.12, nu: 14, nv: 8, pow: 1.2, d: () => [0, 0, 0, 1, 0.8] });
}

// ---------------------------------------------------------------- body
function body(G) {
  const S = sculptor(G, { res: 0.005, tris: 7000, floor: 0.004, blend: 0.03 }, ['limb']);
  S.with({ group: 'torso' }, () => {
    S.ball([0, 0.41, -0.08], [0.085, 0.075, 0.085], { bone: 'hips' });
    S.limb([0, 0.42, -0.08], [0, 0.54, -0.01], 0.072, 0.09, { bone: 'spine', bone2: 'chest', k: 0.04 });
    S.ball([0, 0.565, 0.02], [0.12, 0.09, 0.10], { bone: 'chest', k: 0.04, rot: [0.4, 0, 0] });
    S.both(() => S.ball([0.052, 0.575, 0.07], [0.062, 0.058, 0.062], { bone: 'chest', k: 0.025 }));
    S.ball([0, 0.48, -0.01], [0.075, 0.06, 0.07], { bone: 'spine', k: 0.03 });
    S.limb([0, 0.61, 0.04], [0, 0.72, 0.11], 0.07, 0.06, { bone: 'neck', bone2: 'head', k: 0.03 });
  });
  S.both(() => S.with({ group: 'limb', color: 'limb' }, () => {
    S.limb(add(SH, [-0.02, 0, 0]), EL, 0.042, 0.03, { bone: 'armL', k: 0.025 });
    S.ball(EL, 0.033, { bone: 'armL', k: 0.008 });
    S.limb(HIP, KNEE, 0.058, 0.045, { bone: 'thighL', k: 0.03 });
    S.ball(mix3(HIP, KNEE, 0.48), [0.08, 0.078, 0.12], { bone: 'thighL', dir: sub(KNEE, HIP), k: 0.03 });
    S.ball(KNEE, 0.044, { bone: 'shinL', k: 0.01 });
    S.limb(KNEE, ANK, 0.038, 0.029, { bone: 'shinL', k: 0.01 });
    S.limb(mix3(KNEE, ANK, 0.12), mix3(KNEE, ANK, 0.35), 0.05, 0.036, { bone: 'shinL', k: 0.006 });
    S.limb(mix3(KNEE, ANK, 0.82), ANK, 0.032, 0.044, { bone: 'shinL', k: 0.006 });
    S.ball(ANK, 0.036, { bone: 'footL', k: 0.012 });
    S.ball([ANK[0] + 0.005, 0.042, ANK[2] + 0.035], [0.042, 0.042, 0.07], { bone: 'footL', k: 0.02, rot: [0, 0.25, 0] });
    for (const k of [-1, 1]) S.limb([ANK[0] + 0.01 + k * 0.018, 0.035, ANK[2] + 0.065], [ANK[0] + 0.02 + k * 0.032, 0.03, ANK[2] + 0.105 - k * 0.008], 0.027, 0.024, { bone: 'footL', k: 0.012 });
  }));
  return S;
}

// ---------------------------------------------------------------- armor
// Overlapping plates down the back, each flaring into side points.
const PLATES = [
  { at: [0, 0.69, 0.02], w: 0.16, len: 0.12, bone: 'chest' },
  { at: [0, 0.62, -0.055], w: 0.23, len: 0.13, bone: 'chest' },
  { at: [0, 0.56, -0.10], w: 0.25, len: 0.13, bone: 'spine' },
  { at: [0, 0.50, -0.135], w: 0.23, len: 0.13, bone: 'spine' },
  { at: [0, 0.45, -0.165], w: 0.18, len: 0.12, bone: 'hips' },
];
function buildPlates(G) {
  for (const P of PLATES) {
    const D = norm([0, -0.7, -0.7]), N = norm([0, 0.7, -0.7]);
    slab(G, 20, 5, (a, v) => {
      const s = a * 2 - 1, u = Math.abs(s);
      // chevron: the trailing edge sweeps out to a point on each side
      const reach = P.len * (0.62 + 0.6 * u ** 1.6);
      const x = s * P.w * (0.5 + 0.5 * v);
      const wrap = -0.05 * u * u + 0.012 * Math.sin(Math.PI * v) + 0.015 * gauss(u, 0.12);
      return add(add(add(P.at, [x, 0, 0]), D, reach * v - 0.03), N, wrap + 0.025 * v);
    }, { w: P.bone, part: 0, thick: (a, v) => 0.013 * Math.sin(Math.PI * v) ** 0.5 * (1 - Math.abs(a * 2 - 1) ** 6), at: (a, v) => ({ d: [0, 0, 0, 1, v], ao: 0.6 + 0.4 * smooth(0, 0.6, v) }) });
  }
  const tb = ['hips', 'tail0', 'tail1', 'tail2', 'tail3'];
  rod(G, [[0, 0.42, -0.07], ...TAIL.slice(1)], (t) => keys([[0, 0.08], [0.3, 0.064], [0.55, 0.046], [0.8, 0.026], [1, 0.003]], t), {
    nu: 12, nv: 16, flat: 0.75, part: 0, capA: false,
    at: (t) => ({ w: chainW(tb, [0.1, 0.32, 0.54, 0.76], t, 0.1), d: [0, 0, 0, 1, 0.8] }),
  });
  // pointed belly guard
  horn(G, [0, 0.43, -0.015], [0, -1, 0.3], [0, 0, -1], 0.15, 0.062, { w: 'hips', part: 1, flat: 0.55, hook: 0.1, pow: 1.3, nu: 12, nv: 8, d: () => [0, 0, 1], ao: () => 0.95 });
}

// ---------------------------------------------------------------- scythes
// Blade plane: `down` runs along the blade, `out` toward the cutting edge.
const BD = norm([-0.12, -1, 0.25]);
const BO = (() => { const o = [0.85, 0, 0.5]; return norm(add(o, BD, -dot(o, BD))); })();
const bp = (o, d) => add(add(WR, BO, o), BD, d);
const BTIP = bp(-0.05, 0.47);

function buildScythe(G) {
  // forearm
  rod(G, [EL, mix3(EL, WR, 0.5), add(WR, sub(WR, EL), 0.12)], (t) => 0.017 + 0.012 * smooth(0.6, 1, t) + 0.006 * (1 - smooth(0, 0.2, t)), { nu: 8, nv: 8, bone: 'foreL', part: 1, d: [0, 0, 0.5] });
  // spine of the blade from the upper spur to the lower tip
  const spine = (v) => bez([0.0, -0.13], [0.26, 0.16], [-0.05, 0.47], v);
  const width = (v) => keys([[0, 0], [0.1, 0.045], [0.22, 0.095], [0.34, 0.11], [0.4, 0.1], [0.58, 0.105], [0.76, 0.085], [0.9, 0.045], [1, 0]], v);
  slab(G, 6, 28, (u, v) => {
    const a = spine(v), b = spine(Math.min(1, v + 0.01)), c = spine(Math.max(0, v - 0.01));
    let tx = b[0] - c[0], ty = b[1] - c[1]; const l = Math.hypot(tx, ty); tx /= l; ty /= l;
    // inward normal
    const w = Math.max(0, width(v));
    return bp(a[0] - ty * w * u, a[1] + tx * w * u);
  }, { w: 'bladeL', part: 1, thick: (u, v) => 0.016 * Math.sin(Math.PI * u ** 1.4) ** 0.7 * Math.min(1, width(v) / 0.05), at: (u, v) => ({ d: [u, v, 0, 1] }) });
}

function buildClaws(G) {
  for (const k of [-1, 1]) {
    const b = [ANK[0] + 0.02 + k * 0.032, 0.032, ANK[2] + 0.11 - k * 0.008];
    horn(G, b, [0.25 + k * 0.3, -0.05, 1], [0, -1, 0], 0.085, 0.024, { w: 'footL', part: 1, hook: 0.28, pow: 1.4, nu: 8, nv: 6, d: () => [0, 0, 0.5] });
  }
}

// ---------------------------------------------------------------- shading
const EYE = (() => {
  const u = 0.285, v = 0.085, p = helm(u, v), e = 0.01;
  const du = sub(helm(u + e, v), p), dv = sub(helm(u, v + e), p);
  let n = norm(cross(du, dv)); if (n[1] < 0) n = mul(n, -1);
  const w = toW(p), wn = norm(sub(toW(add(p, n)), w));
  return frameAt(w, norm(mix3(wn, norm([0.55, 0.15, 1]), 0.45)));
})();

const GLSL_HEAD = LIB + frameGLSL('E', EYE) + `
float lobe(float v){ return .15+.27*smoothstep(0.,.6,v); }
`;
const GLSL = /* glsl */`
vec3 N0 = normalize(vBN);
if (vAux.z < .25) {
  col = mix(uPal[1], uPal[0], smoothstep(.25,.95,p.y));
  col *= .96+.07*texture2D(uNoise, p.xz*1.3+p.y).g;
  float line = 0.;
  if (vP0.w < .5) {
    float u = vP0.x, v = vP0.y, g = lobe(v);
    float gd = (u-g)*.35;
    float on = smoothstep(.02,.12,v)*(1.-smoothstep(.9,1.,v));
    col = mix(col, col*vec3(.82,.74,.74), (1.-smoothstep(0.,.03,abs(gd-.008)))*on*.8);
    col = mix(col, col*1.08, step(gd,0.)*.6);
    line = fAA(abs(gd)-.0028)*on;
    gBump = vec3(side*.35*(1.-smoothstep(0.,.02,abs(gd)))*sign(gd)*on, 0., 0.);
    col = mix(col, uPal[2], line*.9);
  } else {
    col = mix(col*vec3(.7,.62,.62), col, smoothstep(.2,.9,vP1.x));
  }
  gGloss = .5*(1.-line); gGlossP = 32.; gSheen = .8*(1.-line);
  if (uFx.x > 0.) { float w = mix(1.1,0.,fract(uFx.y)); gEmit += uGlowC*fG(p.y+p.z*.5-w,.06)*uFx.x*.7; }
  if (vP0.w < .5 && vP0.z < .5 && vP0.x > lobe(vP0.y)) ${eyeGLSL({ w: 0.046, h: 0.03, depth: 0.08, brow: 0.3, slant: 0.6, look: [-0.3, -0.12], ir: [0.22, 0.4], pupil: [1, 1], ink: 'uPal[2]*.3' })}
  float ins = smoothstep(.3,.7,vP0.z);
  col = mix(col, mix(uPal[1]*.75, uPal[5]*1.5, (1.-smoothstep(.15,.4,vP0.x))*(1.-smoothstep(.45,.75,vP0.y))), ins); gGloss*=1.-ins; gSheen*=1.-ins; gEmit*=1.-ins; gBump*=1.-ins;
} else if (vAux.z < .75) {
  col = mix(uPal[1], uPal[0], smoothstep(.0,.7,p.y));
  gGloss = .35; gGlossP = 30.; gSheen = .6;
  float torso = 1.-smoothstep(.4,.6,vP0.x);
  // torso axis leans forward
  float ax = mix(-.08, .04, clamp((p.y-.4)/.22,0.,1.3));
  float fz = p.z-ax;
  float ang = atan(q.x, fz);
  // white breastplate
  float yy = p.y + q.x*.25;
  float plate = max((ang-1.05)*.1, max(.40-p.y, p.y-.665));
  float dark = max((ang-1.7)*.1, max(.30-p.y, p.y-.69));
  float hipD = length((q-vec3(.06,.37,-.04))*vec3(1.,1.1,1.))-.075;
  float dk = max(fAA(dark)*torso, fAA(hipD));
  float pl = fAA(plate)*torso;
  vec3 wc = mix(uPal[4], uPal[3], smoothstep(.4,.65,p.y));
  float seg = abs(fract((yy-.47)/.075+.5)-.5)*.075;
  float seam = min(seg, q.x);
  wc = mix(wc, uPal[4]*.7, fAA(seam-.0025)*.8);
  col = mix(col, uPal[5], dk); gIn = dk*.6;
  col = mix(col, wc, pl); gIn *= 1.-pl;
  gGloss = mix(gGloss, .1, max(dk,pl)); gSheen *= 1.-max(dk,pl);
  // dark underside of the head
  float hd = smoothstep(.665,.68,p.y)*torso*(1.-smoothstep(1.3,1.6,ang));
  col = mix(col, uPal[5], hd); gIn = max(gIn, hd*.7);
} else {
  col = mix(uPal[7], uPal[6], smoothstep(.2,.8,p.y));
  if (vP0.w > .5) {
    float u = vP0.x;
    col = mix(uPal[6]*1.05, uPal[7], smoothstep(.55,.62,u));
    col = mix(col, uPal[7]*.75, fAA(abs(u-.6)-.025)*.6);
    if (uFx.x > 0.) gEmit += uGlowC*fG(vP0.y-fract(uFx.y),.08)*uFx.x;
  } else if (vP0.z > .75) col = mix(uPal[4], uPal[3], smoothstep(.3,.42,p.y));
  gGloss = .5; gGlossP = 40.; gSheen = .8;
}
`;

// ---------------------------------------------------------------- animation
const K = controls({
  elL: 'upL', elR: 'upR', azL: 'fwL', azR: 'fwR', bdL: 'bend', bdR: 'bz',
  blL: 'flap', blR: 'fold', swL: 'aux', swR: 'aux2', sheen: 'puff', yaw: 'spin',
});
const crouch = { hy: -0.06, lean: 0.15, hp: -0.05, el: -0.3, az: 0.4, bd: 0.0, bl: 0.4, sw: 0.1 };
const roar = { lean: -0.25, hp: -0.3, el: 0.4, az: -0.2, bd: 0.1, bl: 1.5, angry: 1, tLift: 0.5, wag: 1, sheen: 1 };
const wind = { hz: -0.06, hy: -0.03, yaw: -0.2, twist: -0.5, lean: -0.1, hyaw: 0.5, elR: 0.5, azR: -0.5, bdR: 0.3, blR: 0.9, elL: 0.0, azL: 0.6, bdL: 0.2, blL: 0.3, angry: 1, tCurl: -0.5 };
const slash = { hz: 0.12, hy: -0.05, yaw: 0.2, twist: 0.5, lean: 0.25, hyaw: -0.5, hp: -0.2, elR: -0.3, azR: 1.1, bdR: -0.5, blR: 0.85, swR: 0.6, elL: 0.0, azL: -0.6, bdL: 0.2, blL: 0.3, angry: 1, tCurl: 0.5, fzL: 0.1, sheen: 0.6 };
const slash2 = { hz: 0.13, hy: -0.05, yaw: -0.2, twist: -0.5, lean: 0.25, hyaw: 0.5, hp: -0.2, elL: -0.3, azL: 1.1, bdL: -0.5, blL: 0.85, swL: 0.6, elR: 0.0, azR: -0.6, bdR: 0.2, blR: 0.3, angry: 1, tCurl: -0.5, fzL: 0.1, sheen: 0.6 };
const inhale = { hz: -0.05, hy: -0.02, lean: -0.3, hp: -0.25, el: 0.25, az: -0.3, bd: 0.3, bl: 0.4, angry: 0.8, glow: 0.5, tLift: 0.4 };
const exhale = { hz: 0.07, hy: -0.05, lean: 0.3, hp: -0.5, el: 0.1, az: -0.7, bd: 0.1, bl: 0.6, angry: 1, glow: 0.6, tLift: 0.5, shake: 0.5, fzL: 0.07, fzR: -0.04 };
const hit = { z: -0.06, hz: -0.06, lean: -0.35, hp: -0.3, hr: 0.2, el: 0.35, az: -0.1, bd: 0.2, bl: 0.4, hurt: 1, tLift: -0.3 };
const cheer = { y: 0.14, lean: -0.15, hp: -0.2, el: 0.55, az: 0.0, bd: 0.3, bl: 1.9, happy: 1, wag: 1.5, tLift: 0.5, fy: 0.04 };
const land = { hy: -0.06, lean: 0.1, el: 0.2, bl: 0.5, happy: 1, wag: 1.5 };
const guard = { hy: -0.06, hz: -0.03, lean: -0.05, hp: -0.1, el: -0.45, az: 1.0, bd: -0.1, bl: 1.2, sw: 0.75, angry: 1, blink: 0.2, sheen: 1 };
const ko = { down: 1, lean: -0.1, hp: 0.1, hyaw: 0.4, el: 0.2, az: 0.0, bd: 0.0, bl: 0.2, blink: 1, fx: 0.04 };

const clips = {
  intro: K.clip(1.4, [[0, { ...crouch, blink: 1 }], [0.15, { ...crouch, angry: 0.6 }], [0.3, { y: 0.1, el: 0.5, bl: 0.8, angry: 0.8, fy: 0.03 }, 'out'], [0.42, { ...crouch, angry: 1 }, 'in'], [0.58, { ...roar, shake: 0.5 }, 'back'], [0.82, { ...roar, shake: 0.2 }], [1, {}]]),
  attack: K.clip(0.85, [[0, {}], [0.25, wind, 'out'], [0.4, slash, 'snap'], [0.5, slash], [0.64, slash2, 'snap'], [0.78, { ...slash2, hz: 0.1 }], [1, {}]]),
  shoot: K.clip(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, hz: 0.05, shake: 0.3 }], [1, {}]]),
  charge: K.clip(1.1, [[0, {}], [0.25, { ...crouch, angry: 1, glow: 0.4, shake: 0.4, sheen: 0.6, sw: 0.6 }, 'out'], [0.8, { ...crouch, hy: -0.08, angry: 1, glow: 1, shake: 1, sheen: 1, sw: 0.6, tLift: 0.5 }], [1, {}]]),
  hit: K.clip(0.6, [[0, hit], [0.2, hit, 'out'], [0.55, { hz: -0.02, hy: -0.03, lean: 0.15, hp: 0.1, angry: 0.8, blink: 0.4 }], [1, {}]], { scaled: true }),
  faint: K.clip(1.2, [[0, hit], [0.22, { ...hit, hurt: 0.6, blink: 0.5 }, 'out'], [0.45, { hy: -0.1, lean: 0.2, hp: 0.2, el: -0.4, blink: 0.8, down: 0.1 }], [0.75, ko, 'in'], [0.86, { ...ko, y: 0.02 }, 'out'], [1, ko]], { hold: true }),
  guard: K.clip(0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.75, guard], [1, {}]]),
  happy: K.clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, { ...cheer, hr: 0.15 }, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: -0.15 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: K.clip(1.2, [[0, {}], [0.2, { elR: 0.4, azR: 0.4, blR: 1.6, twist: 0.2, angry: 0.8, sheen: 1 }, 'back'], [0.45, { elR: -0.2, azR: 1.1, bdR: -0.4, blR: 0.9, swR: 0.7, twist: 0.4, angry: 0.8 }, 'snap'], [0.7, { elR: 0.4, azR: 0.4, blR: 1.6, twist: 0.2, angry: 0.8, sheen: 1 }], [1, {}]]),
};
const fast = { attack: fastOf(clips.attack, 0.65, 0.22), shoot: fastOf(clips.shoot, 0.8, 0.15) };
const fidgets = [
  K.clip(2.6, [[0, {}], [0.2, { hyaw: 0.6, twist: 0.2 }], [0.45, { hyaw: 0.6, twist: 0.2 }], [0.65, { hyaw: -0.5, twist: -0.15 }], [0.85, { hyaw: -0.5, twist: -0.15 }], [1, {}]]),
  K.clip(2.0, [[0, {}], [0.25, { elL: 0.1, azL: 0.6, bdL: 0.2, blL: 1.5, hyaw: 0.4, hp: 0.05, sheen: 1 }], [0.7, { elL: 0.15, azL: 0.6, bdL: 0.2, blL: 1.45, swL: 0.2, hyaw: 0.4, hp: 0.05, sheen: 1 }], [1, {}]]),
];

function rig(ctx) {
  const { B, o, u } = ctx, c = K.view(o);
  const bodyP = probes(ctx, ['hips', 'spine', 'chest', 'head'], 60);
  const sides = ['L', 'R'].map((s, i) => {
    const sg = i ? -1 : 1, M = (p) => [p[0] * sg, p[1], p[2]];
    const d1 = sub(M(EL), M(SH)), d2 = sub(M(WR), M(EL));
    return {
      s, sg, leg: new Leg(ctx, 'thigh' + s, 'shin' + s, 'foot' + s, [sg * 0.6, 0.2, 1]),
      arm: new Aim(ctx, 'arm' + s, d1, [0, 1, -0.3]), fore: new Aim(ctx, 'fore' + s, d2, [0, 1, -0.3]),
      blade: new Aim(ctx, 'blade' + s, M(BD), M(BO)),
      limb: new Limb([B['arm' + s], B['fore' + s], B['blade' + s]], M(BTIP), [0.04, 0.05, 0.03], [0, 0, 0.08]),
    };
  });
  const tail = new Limb([0, 1, 2, 3].map((i) => B['tail' + i]), TAIL[4], [0.06, 0.05, 0.035, 0.015]);
  const I = new Inertia(), hs = new Spring(140, 11), as = new Spring(120, 9), ts = new Spring(80, 7);
  const M = new THREE.Matrix4(), cq = new THREE.Quaternion(), yq = new THREE.Quaternion(), fq = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
  const d1 = V(0, 0, 0), d2 = V(0, 0, 0), d3 = V(0, 0, 0), pole = V(0, 0, 0), edge = V(0, 0, 0), tgt = V(0, 0, 0);
  let gph = 0, wph = 0, sheenT = 0;

  return {
    pose(x) {
      const { t, dt, mv, bat } = x;
      const dn = clamp(o.down, 0, 1), alive = 1 - dn;
      gph += dt * 10 * (mv > 0.01 ? 1 : 0); wph += dt * (2.5 + o.wag * 4 + mv * 4);
      sheenT = o.puff > 0.02 ? sheenT + dt * 1.3 : 0;
      reset(x);
      const br = Math.sin(t * 2.6) * alive, g = Math.sin(gph), gc = Math.cos(gph);
      const bob = Math.abs(Math.sin(t * 4.5)) * bat * (1 - mv) * alive;
      const sh = o.shake * 0.005;
      const vel = I.step(o.hx + o.twist * 0.1 + o.spin * 0.2, o.y + o.hy, o.z + o.hz + o.lean * 0.1, dt);
      hs.v += (vel.y * 0.6 - vel.z * 0.5) * dt * 8; as.v -= vel.y * dt * 16; ts.v -= vel.x * dt * 10;
      const hS = clamp(hs.step(0, dt), -0.2, 0.2), aS = clamp(as.step(0, dt), -0.3, 0.3), tS = clamp(ts.step(0, dt), -0.4, 0.4);

      const H = B.hips;
      const lean = o.lean + br * 0.02 + mv * 0.15;
      H.position.x += o.x + o.hx + Math.sin(t * 71) * sh;
      H.position.y += Math.max(0, o.y) + o.hy - 0.01 + br * 0.005 - bob * 0.015 + (Math.abs(gc) * 0.025 - 0.02) * mv - dn * 0.3;
      H.position.z += o.z + o.hz;
      const yaw = o.spin - g * 0.12 * mv;
      H.rotation.set(lean * 0.2 - dn * 1.4, yaw, o.roll + gc * 0.05 * mv + o.side * 0.3 + dn * 0.15);
      const tw = o.twist + g * 0.2 * mv;
      B.spine.rotation.set(lean * 0.4, tw * 0.5, o.side * 0.35);
      B.chest.rotation.set(lean * 0.4, tw * 0.5, o.side * 0.35);
      const hp = clamp(o.hp, -0.6, 0.4) * 0.75 + hS - mv * 0.1, hyaw = clamp(o.hyaw, -1, 1) * 0.7;
      B.neck.rotation.set(hp * 0.4, hyaw * 0.4, o.hr * 0.4);
      B.head.rotation.set(hp * 0.6, hyaw * 0.6, o.hr * 0.6);
      if (dn > 0) ground(x, H, bodyP, 0.01);

      // arms follow the chest's turn but only part of its lean, which keeps the blades clear of the helmet
      modelQ(x, B.chest, cq); yq.setFromAxisAngle(AY, yaw + tw); cq.slerp(yq, 0.6 * alive);
      for (const S of sides) {
        const { s, sg } = S;
        // legs
        const fy = Math.max(0, o['fy' + s]) + Math.max(0, gc * sg) * 0.06 * mv;
        tgt.copy(S.leg.ft.userData.bind);
        tgt.x += sg * o.fx; tgt.y += fy + Math.max(0, o.y); tgt.z += o['fz' + s] + o.z + g * sg * 0.09 * mv + dn * 0.3; tgt.y += dn * 0.06;
        fq.setFromEuler(eu.set(-dn * 1.2 + fy * 3, yaw * 0.5, 0));
        S.leg.solve(tgt, fq);

        // arms, aimed in chest space
        const el = clamp(-0.25 + c['el' + s] + aS + br * 0.04, -1.2, 1.0);
        const az = clamp(0.25 + c['az' + s] - g * sg * 0.3 * mv, -1.0, 1.7);
        const bd = 0.55 + c['bd' + s];
        const bl = Math.max(-0.2, c['bl' + s] + aS * 0.5), sw = c['sw' + s];
        pole.set(0, 1, -0.3).normalize().applyQuaternion(cq);
        S.arm.set(dirOf(d1, sg, el, az).applyQuaternion(cq), pole);
        S.fore.set(dirOf(d2, sg, clamp(el + bd, -1.3, 1.3), az + 0.35).applyQuaternion(cq), pole);
        // blade hangs down and forward; `bl` swings it forward and up, `sw` turns it inward
        const baz = az * 0.6 + 1.2 + sw * 0.9 - smooth(1.2, 2, bl) * 0.9;
        const bel = clamp(-1.25 + bl * 1.3, -1.45, 1.35);
        dirOf(d3, sg, bel, baz).applyQuaternion(cq);
        // the cutting edge leads: outward at rest, then over the top of the swing
        dirOf(edge, sg, bel + 1.57, baz);
        dirOf(tgt, sg, 0, az - 0.2);
        edge.lerp(tgt, 0.75 - 0.35 * smooth(0.2, 1.0, bl)).normalize().applyQuaternion(cq);
        S.blade.set(d3, edge);
        modelMatrix(x, B.chest, M);
        S.limb.solve(M, 0.01);
      }
      tail.b.forEach((b, i) => b.rotation.set(o.tLift * 0.12 + (i === 0 ? -lean * 0.2 + dn * 0.9 : 0) + Math.sin(wph * 0.5 - i) * 0.02, o.tCurl * 0.2 + Math.sin(wph - i * 0.8) * (0.06 + 0.1 * o.wag) * alive + tS * 0.5, 0));
      modelMatrix(x, H, M);
      tail.solve(M, 0.005);
    },
    face() { u.uFx.value.set(clamp(o.puff, 0, 1), sheenT, 0, 0); },
  };
}

export default fossil({
  id: 'kabutops', size: 1.75, height: 1.0, radius: 0.42, center: 0.5,
  mouthAt: toW([0, -0.1, 0.2]), mouthBone: 'head',
  //        shell     shell low  groove    chest     chest low dark      blade     blade low
  pal: [0xcf9450, 0x9a6032, 0x55301a, 0xf4f2ee, 0xc8c4cc, 0x15121a, 0xf6f6f8, 0xb8bccb, 0xffffff],
  shinyPal: [0xa4c25a, 0x5c8434, 0x2e4a18, 0xf4f6e8, 0xc4ccb4, null, 0xf8faec, 0xc0c8b0],
  lines: [0x4a2810, 0x4a2810, 0x55586a], shinyLines: [0x2a4014, 0x2a4014, 0x555a48],
  ao: 0xb09090, glow: 0xffe2a0,
  bones(S) {
    S.bone('hips', 'root', HIPS); S.bone('spine', 'hips', SPINE); S.bone('chest', 'spine', CHEST); S.bone('neck', 'chest', NECK); S.bone('head', 'neck', HEAD);
    for (let i = 0; i < 4; i++) S.bone('tail' + i, i ? 'tail' + (i - 1) : 'hips', TAIL[i]);
    S.both(() => {
      S.bone('armL', 'chest', SH); S.bone('foreL', 'armL', EL); S.bone('bladeL', 'foreL', WR);
      S.bone('thighL', 'hips', HIP); S.bone('shinL', 'thighL', KNEE); S.bone('footL', 'shinL', ANK);
    });
  },
  mesh(G) {
    G.sculpt(body(G), { part: 0.5, relax: 6, skinSoft: 0.015, aoReach: 0.1, at: (v) => { v.d = [v.paint[0]]; } });
    buildHelm(G); buildPlates(G);
    G.both(() => { buildScythe(G); buildClaws(G); });
  },
  glslHead: GLSL_HEAD, glsl: GLSL, rig,
  anim: {
    clips, fast, fidgets,
    battle: K.battle({ hy: -0.03, lean: 0.1, hp: -0.12, el: 0.1, az: 0.15, bl: 0.3, fzL: 0.05, fzR: -0.05, angry: 0.6, tLift: 0.2, wag: 0.3 }),
    windup: K.windup({ hz: -0.06, hy: -0.03, lean: -0.15, el: 0.4, az: -0.3, bl: 0.7, angry: 1 }),
    strike: K.strike({ hz: 0.1, hy: -0.04, lean: 0.25, hp: -0.2, el: -0.2, az: 1.0, bd: -0.4, bl: 0.9, sw: 0.4, angry: 1 }),
  },
});
