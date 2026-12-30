import * as THREE from 'three';
import { Sculpt } from '../kit/sculpt.js';
import { mon, V, f, gauss, clamp, lerp, smooth, frame, frameG, spline, controls, Spring, Limb, hull, lowest, modelXf, placeAbout, euler, AY } from '../families/tentacruel.js';

// Kingler: a crowned crab with a fanged cream jaw, four spindly legs and one enormous pincer.

const P = { limb: 1, claw: 2, jaw: 3, pad: 4 };
const DY = -0.06, BC = V(0, 0.3 + DY, 0);

// ---------------------------------------------------------------- body
const b3 = (x, y, z) => [x, y + DY, z];
function sculptBody(S) {
  S.ball(b3(0, 0.29, 0), [0.3, 0.165, 0.235]);
  S.ball(b3(0, 0.35, 0.03), [0.24, 0.15, 0.2], { k: 0.06 });
  S.ball(b3(0, 0.25, 0.06), [0.29, 0.12, 0.21], { k: 0.05 });
  // brow ridge between the eyes
  S.ball(b3(0, 0.43, 0.12), [0.07, 0.06, 0.08], { k: 0.05 });
  S.both(() => {
    S.ball(b3(0.13, 0.37, 0.13), [0.1, 0.08, 0.09], { k: 0.05 });
    S.ball(b3(0.22, 0.3, 0.02), [0.1, 0.11, 0.16], { k: 0.05 });
  });
}
function sculptCrown(S) {
  // web of the crown
  S.ball(b3(0, 0.46, 0.0), [0.2, 0.07, 0.06], { k: 0.04 });
  S.both(() => {
    for (const [x0, y0, x1, y1, r] of [[0.04, 0.47, 0.075, 0.66, 0.045], [0.11, 0.46, 0.2, 0.62, 0.042], [0.17, 0.43, 0.29, 0.53, 0.04]]) {
      S.limb(b3(x0, y0, 0.0), b3(x1, y1, -0.03), r * 1.1, 0.017, { k: 0.04, flat: 0.75, up: [0, 0, 1] });
    }
  });
}
const EYE = (() => {
  const S = new Sculpt({ blend: 0.04 }); sculptBody(S);
  const at = S.surf(b3(0, 0.36, 0.02), [0.62, 0.13, 1]), n = V(S.normal(at)).lerp(V(0.3, 0.1, 1), 0.35);
  return frame(at, n);
})();

// ---------------------------------------------------------------- jaw
// Front lip of the lower shell, following the body around the front.
const JA = 1.45;
function jawTop(a) {
  const x = Math.abs(a);
  // central notch, two small teeth, then the tall corner fang
  let y = lerp(0.272, 0.298, smooth(0.17, 0.23, x));
  const tooth = (c, w, h) => Math.max(0, 1 - Math.abs(x - c) / w) * h;
  y += tooth(0.36, 0.11, 0.05) + tooth(0.57, 0.11, 0.042) + Math.max(0, 1 - Math.abs(x - 0.92) / 0.24) ** 1.3 * 0.17;
  return y - 0.06 * smooth(1.1, JA, x);
}
const jawR = (a, y) => {
  const dy = (y - 0.27) / 0.2, k = Math.sqrt(Math.max(0.3, 1 - Math.min(0, dy) ** 2 * 1.5 - Math.max(0, dy) ** 2 * 0.3));
  return V(Math.sin(a) * 0.33 * k, y + DY, Math.cos(a) * 0.268 * k + 0.03);
};
function jawMesh(M) {
  // columns crowd around the teeth so their tips stay sharp
  const half = [0, 0.08, 0.15, 0.17, 0.2, 0.23, 0.25, 0.305, 0.36, 0.415, 0.465, 0.515, 0.57, 0.625, 0.68, 0.74, 0.8, 0.86, 0.92, 0.98, 1.04, 1.1, 1.16, 1.24, 1.32, 1.39, JA];
  const cols = [...half.slice(1).reverse().map((a) => -a), ...half], nu = cols.length - 1, nv = 12;
  M.grid(nu, nv, (u, v, i, j) => {
    const a = cols[i], top = jawTop(a), bot = 0.16 + 0.05 * smooth(0.6, JA, Math.abs(a));
    const fang = gauss(Math.abs(a) - 0.92, 0.16), end = smooth(JA - 0.3, JA, Math.abs(a));
    // outer face up to the edge, then back down inside
    let y, off;
    const base = 0.262 - 0.04 * smooth(1.1, JA, Math.abs(a));
    if (j <= 6) { const k = j / 6; y = lerp(bot, base, k); off = lerp(-0.045, 0.012, Math.sin(Math.min(1, k * 1.4) * Math.PI / 2)); }
    else if (j <= 8) { const k = (j - 6) / 2; y = lerp(base, top, k); off = lerp(0.012, 0.004, k); }
    else if (j === 9) { y = top + 0.005; off = -0.008; }
    else { const k = (j - 9) / 3; y = lerp(top, bot + 0.05, k); off = lerp(-0.02, -0.07, k) - 0.025 * fang * k; }
    off -= end * 0.06;
    const rise = smooth(0.3, 0.47, y) * fang, p = jawR(a - Math.sign(a) * rise * 0.08, y), out = V(Math.sin(a), 0, Math.cos(a));
    p.addScaledVector(out, off + rise * 0.035);
    return { p, ao: j > 9 ? 0.7 : lerp(0.8, 1, smooth(0.16, 0.25, y)), d: [smooth(0.16, 0.4, y)] };
  }, { part: P.jaw, w: 'jawB' });
}

// ---------------------------------------------------------------- limbs
/** Bony segment with knobbed ends. */
function seg(M, a, b, r0, r1, bone, o = {}) {
  const A = V(a), B = V(b), L = A.distanceTo(B), mid = A.clone().lerp(B, 0.5).add(V(o.bow || [0, 0, 0]));
  const cap = Math.min(0.3, r0 / L);
  M.tube(spline([A.clone().lerp(B, -cap * 0.6), mid, B.clone().lerp(A, -cap * 0.6)]), {
    nu: 8, nv: 10, bone, part: P.limb, ln: 0.8, up: o.up || [0, 0, 1],
    w: (t) => { const e = Math.min(t, 1 - t) / cap; return lerp(r0, r1, t) * (1 + 0.3 * gauss(t - 0.12, 0.1) + 0.3 * gauss(t - 0.88, 0.1)) * (e < 1 ? Math.sqrt(Math.max(0, 1 - (1 - e) ** 2)) : 1); },
    at: (t) => ({ d: [t, o.shade || 0], ao: 0.9 }),
  });
}
const LEGS = [
  { h: [0.17, 0.18, 0.07], k: [0.37, 0.27, 0.15], a: [0.48, 0.045, 0.23] },
  { h: [0.16, 0.18, -0.08], k: [0.35, 0.26, -0.18], a: [0.44, 0.045, -0.28] },
];
function legMesh(M, L, i) {
  seg(M, L.h, L.k, 0.027, 0.024, `lg${i}aL`);
  seg(M, L.k, L.a, 0.027, 0.021, `lg${i}bL`);
  const A = V(L.a), o = V(L.a[0] - L.h[0], 0, L.a[2] - L.h[2]).normalize();
  const pt = (d, y) => A.clone().addScaledVector(o, d).setY(y);
  M.tube(spline([pt(-0.01, 0.06), pt(0.01, 0.035), pt(0.045, 0.03), pt(0.08, 0.018), pt(0.1, 0.002)]), {
    nu: 8, nv: 10, bone: `lg${i}cL`, part: P.limb, ln: 0.8,
    w: (t) => (t < 0.15 ? lerp(0.012, 0.027, t / 0.15) : lerp(0.027, 0.002, ((t - 0.15) / 0.85) ** 1.2)),
    at: (t) => ({ d: [t, 0.3], ao: 0.9 }),
  });
}

// ---------------------------------------------------------------- claws
// Claw space: origin at the wrist, +Y toward the tip, +X toward the gape, Z through the thickness.
function claw(sg, o) {
  const Y = V(o.dir).normalize(), X = V(o.gape); X.addScaledVector(Y, -X.dot(Y)).normalize();
  const Z = V().crossVectors(X, Y), O = V(o.wr), s = o.s;
  const at = (x, y, z = 0) => O.clone().addScaledVector(X, x * s).addScaledVector(Y, y * s).addScaledVector(Z, z * s);
  return { ...o, sg, X, Y, Z, at, hinge: at(0.0, 0.13) };
}
const BIG = claw(1, { id: 'L', s: 0.56, sh: [0.24, 0.21, 0.08], el: [0.43, 0.17, 0.12], wr: [0.47, 0.33, 0.22], dir: [-0.04, 1, 0.08], gape: [-0.95, 0, 0.3], big: true });
const SMALL = claw(-1, { id: 'R', s: 0.34, sh: [-0.24, 0.21, 0.08], el: [-0.4, 0.2, 0.12], wr: [-0.42, 0.35, 0.2], dir: [-0.12, 1, 0.1], gape: [0.95, 0, 0.35] });

function sculptClaw(S, K) {
  const at = (x, y, z = 0) => K.at(x, y, z).toArray(), s = K.s, big = K.big;
  const fr = { dir: K.Z.toArray(), up: K.Y.toArray() };
  const ball = (x, y, rx, ry, rz, o = {}) => S.ball(at(x, y, o.z || 0), [rx * s, ry * s, rz * s], { ...fr, ...o });
  const limb = (a, b, r0, r1, o = {}) => S.limb(at(...a), at(...b), r0 * s, r1 * s, { flat: 0.9, up: K.Z.toArray(), ...o });
  const tube = (pts, r, o = {}) => S.tube(pts.map((q) => at(...q)), r.map((v) => v * s), { flat: 0.9, up: K.Z.toArray(), inner: 0.03 * s, ...o });
  const k = 0.07 * s, fz = K.Z.z > 0 ? 1 : -1; // fz: the face turned toward the front
  S.shell({ res: big ? 0.005 : 0.004, tris: big ? 3400 : 1500, group: 'claw' }, () => {
    S.on('claw' + K.id);
    limb([0, -0.03], [-0.04, 0.12], 0.07, 0.16);
    // palm
    ball(-0.05, 0.38, 0.25, 0.35, 0.2, { k });
    // heavy hood forming the fixed finger
    ball(0.0, 0.74, 0.25, 0.29, 0.2, { k, roll: -0.25 });
    tube([[0.02, 0.78], [0.15, 0.8], [0.26, 0.7], [0.31, 0.56]], [0.2, 0.16, 0.1, 0.03], { k });
    if (big) {
      ball(-0.25, 0.4, 0.12, 0.17, 0.18, { k: 0.05 * s, roll: 0.1 });
      ball(-0.17, 0.72, 0.14, 0.16, 0.19, { k: 0.05 * s, roll: -0.4 });
      ball(0.02, 0.96, 0.14, 0.14, 0.17, { k: 0.05 * s, roll: -0.5 });
      ball(0.17, 0.84, 0.12, 0.12, 0.17, { k: 0.05 * s });
      ball(-0.15, 0.14, 0.13, 0.11, 0.15, { k });
    } else ball(-0.26, 0.5, 0.08, 0.13, 0.14, { k });
    // the gape: a deep hollow opening forward and toward +X, closed behind by a thin wall
    const gape = (g) => {
      ball(0.1, 0.43, 0.2 + g, 0.27 + g, 0.2 + g, { z: 0.1 * fz });
      limb([0.08, 0.52, 0.1 * fz], [0.02, 0.72, 0.1 * fz], 0.15 + g, 0.04 + g, { flat: 1 });
      limb([0.15, 0.42, 0.06 * fz], [0.42, 0.45, 0.06 * fz], 0.17 + g, 0.15 + g, { flat: 1 });
    };
    S.carve(() => gape(0), 0.025 * s);
    S.paint('c1', () => gape(0.012), { only: ['claw'] });
  });
  S.shell({ res: big ? 0.004 : 0.0035, tris: big ? 1200 : 600, group: 'fin' }, () => {
    S.on('fin' + K.id);
    const z = 0.05 * fz;
    tube([[-0.02, 0.13, z], [0.12, 0.14, z], [0.23, 0.24, z], [0.29, 0.38, z], [0.29, 0.5, z]], [0.11, 0.14, 0.12, 0.075, 0.02], { k: 0.03 * s });
    if (big) { ball(0.22, 0.2, 0.11, 0.09, 0.12, { k: 0.04 * s, roll: 0.7, z }); limb([0.22, 0.32, z], [0.16, 0.37, z], 0.05, 0.02, { k: 0.03 * s }); }
  });
}
function clawMesh(M, K) {
  const r = K.big ? 0.034 : 0.026;
  seg(M, K.sh, K.el, r, r * 0.95, 'sh' + K.id);
  seg(M, K.el, K.at(0, 0.04).toArray(), r * 0.95, r * 1.1, 'el' + K.id);
}

function mesh(M) {
  jawMesh(M);
  M.both(() => {
    LEGS.forEach((L, i) => legMesh(M, L, i));
    // oval pads under the front of the shell
    M.blob(b3(0.17, 0.175, 0.15), [0.095, 0.04, 0.07], { nu: 16, nv: 10, q: euler(new THREE.Quaternion(), 0.5, 0.6, 0.3), part: P.pad, w: 'hips', at: (d) => ({ d: [d.y * 0.5 + 0.5], ao: 0.85 }) });
  });
  clawMesh(M, BIG); clawMesh(M, SMALL);
}

// ---------------------------------------------------------------- shading
// Palette: 0 shell, 1 shell low, 2 cream, 3 cream low, 4 hollow, 5 line, 6 limb shade
const glslHead = frameG('E', EYE);
const glsl = /* glsl */`
if (part == ${P.claw}) {
  col = mix(uPal[1], uPal[0], smoothstep(.3, .9, p.y));
  float h = cLayer(vP0.x);
  col = mix(col, uPal[5], smoothstep(.62, .52, vP0.x)*.5);
  col = mix(col, mix(uPal[4]*1.7, uPal[4], smoothstep(.3, .8, 1.-vAux.x)), h);
  gGloss = .35*(1.-h); gGlossP = 30.; gSheen = .5*(1.-h); gFlat = h*.5;
  gEmit += uPal[0]*uFx.x*h*.12;
  if (uFx.z > 0.) { float s = p.y + p.x*.4, w = mix(.2, 1.1, fract(uFx.w)); gEmit += uGlowC*tG(s-w, .04)*uFx.z*.35*(1.-h); }
} else if (part == 0) {
  float by = p.y - ${f(DY)};
  col = mix(uPal[1], uPal[0], smoothstep(.2, .55, by));
  // cream underside, rising at the front
  float az = atan(q.x, p.z);
  float edge = mix(.26, .2, smoothstep(1.1, 1.9, az));
  float cr = tAA(by - edge);
  col = mix(col, mix(uPal[3], uPal[2], smoothstep(.13, .28, by)), cr);
  col = mix(col, uPal[5], tAA(abs(by-edge)-.003)*.5);
  gGloss = .3*(1.-cr*.6); gGlossP = 30.; gSheen = .5;
  if (uFx.z > 0.) { float s = p.y + p.x*.4, w = mix(0., .8, fract(uFx.w)); gEmit += uGlowC*tG(s-w, .04)*uFx.z*.35; }
  vec3 ed = q-EP; vec2 e = cRot(.3)*vec2(dot(ed, EX)/.08, dot(ed, EY)/.072);
  if (abs(dot(ed, EN)) < .08 && length(e) < 1.6) {
    vec3 ec; float ol = tEye(e, 1.3, .2, -.3, vec2(-.15, .12), vec2(.1, .15), .09, ec, side);
    float m = tEye(e, 1.3, .2, -.3, vec2(-.15, .12), vec2(.1, .15), 0., ec, side);
    col = mix(col, uPal[5]*.6, ol); col = mix(col, ec, m); gEye = m; gGloss *= 1.-ol;
  }
} else {
  col = mix(uPal[3], uPal[2], .4+.6*vP0.x);
  if (part == ${P.limb}) col = mix(mix(uPal[3], uPal[2], .7), uPal[6], vP0.y);
  if (part == ${P.pad}) col = mix(uPal[3], uPal[2], vP0.x*.8);
  gGloss = .15; gSheen = .3;
}
`;

// ---------------------------------------------------------------- animation
const K = controls(['up*', 'fw*', 'in*', 'open*', 'tiltC*', 'step', 'splay', 'kick', 'charge', 'sheen', 'jawO', 'crouch', 'aim*']);

const wind = { z: -0.06, crouch: 0.03, spin: 0.4, tilt: -0.15, roll: -0.1, upL: 0.8, fwL: -0.5, tiltCL: -0.3, openL: 0.8, fwR: 0.4, openR: 0.4, angry: 1 };
const smash = { z: 0.14, crouch: 0.02, spin: -0.25, tilt: 0.15, roll: 0.08, upL: 0.6, fwL: 1.3, inL: 0.5, aimL: 0.85, openL: -0.5, fwR: -0.3, angry: 1 };
const inhale = { z: -0.05, crouch: 0.03, tilt: -0.2, up: 0.4, fw: -0.3, open: 0.6, angry: 0.8, glow: 0.25, charge: 0.5 };
const exhale = { z: 0.06, crouch: 0.04, tilt: 0.15, up: -0.1, fw: -0.5, in: -0.4, open: 0.8, angry: 1, glow: 0.35, charge: 1, shake: 0.5, jawO: 1 };
const ouch = { z: -0.08, tilt: -0.3, roll: 0.12, up: 0.5, fw: 0.2, open: 0.7, hurt: 1 };
const cheer = { y: 0.14, tilt: -0.15, up: 0.9, open: 0.8, happy: 1, kick: 1 };
const land = { crouch: 0.05, up: 0.3, open: -0.5, happy: 1 };
const brace = { crouch: 0.07, tilt: 0.12, spin: -0.15, fwL: 0.7, inL: 0.0, upL: -0.6, tiltCL: 0.25, fwR: 0.9, inR: 0.6, upR: -0.1, splay: 0.4, open: -0.6, angry: 1, blink: 0.3, sheen: 1, glow: 0.2 };
const roar = { tilt: -0.2, up: 0.9, in: -0.3, open: 0.8, angry: 1, charge: 0.5 };
const ko = { down: 1, crouch: 0.1, roll: -0.22, tilt: 0.12, spin: 0.15, splay: 1, up: -0.8, fwL: 0.3, fwR: 0.3, in: -0.6, open: 0.2, blink: 1 };

const atk = K.action(0.75, 0.55, wind, [[0.44, { ...smash, openL: 0.8 }, 'snap'], [0.52, smash, 'snap'], [0.72, { ...smash, z: 0.11 }]], 0.28);
const sht = K.action(1.0, 0.8, inhale, [[0.4, exhale, 'snap'], [0.78, { ...exhale, z: 0.04, shake: 0.3 }]], 0.28);
const anim = {
  clips: {
    intro: K.clip(1.3, [[0, { crouch: 0.08, tilt: 0.2, up: -0.5, open: -0.6, blink: 1 }], [0.14, { crouch: 0.08, tilt: 0.2, up: -0.5, open: -0.6, angry: 0.5 }],
      [0.3, { y: 0.1, tilt: -0.15, up: 0.7, open: 0.8, wide: 1 }, 'out'], [0.42, { crouch: 0.06, up: 0.2, open: -0.5, angry: 0.8 }, 'in'],
      [0.55, { ...roar, shake: 0.5 }, 'back'], [0.68, { ...roar, open: -0.6, shake: 0.3 }], [0.82, { ...roar, shake: 0.2 }], [1, {}]]),
    attack: atk.slow, shoot: sht.slow,
    charge: K.clip(1.1, [[0, {}], [0.25, { crouch: 0.06, tilt: 0.15, up: 0.1, fw: 0.5, in: 0.4, open: -0.5, angry: 1, glow: 0.2, charge: 0.5, shake: 0.4, splay: 0.3 }, 'out'],
      [0.8, { crouch: 0.07, tilt: 0.05, up: 0.5, fw: 0.3, in: 0.2, open: 0.6, angry: 1, glow: 0.45, charge: 1.2, shake: 1, splay: 0.4 }], [1, {}]]),
    hit: K.clip(0.6, [[0, { ...ouch, z: -0.04 }], [0.2, ouch, 'out'], [0.55, { z: -0.02, tilt: 0.1, crouch: 0.03, angry: 0.7, blink: 0.4 }], [1, {}]], { scaled: true }),
    faint: K.clip(1.2, [[0, ouch], [0.2, { ...ouch, hurt: 0.6, blink: 0.4, roll: 0.15, y: 0.04 }, 'out'], [0.42, { ...ko, down: 0.5, crouch: 0.04, roll: 0.05, blink: 0.6, up: -0.2, fwL: 0, in: -0.9 }],
      [0.68, ko, 'in'], [0.78, { ...ko, y: 0.03, crouch: 0.08 }, 'out'], [0.9, ko, 'in'], [1, ko]], { hold: true }),
    guard: K.clip(0.9, [[0, {}], [0.2, brace, 'back'], [0.75, { ...brace, shake: 0.2 }], [1, {}]]),
    happy: K.clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, { ...cheer, roll: 0.12 }, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, roll: -0.12 }, 'out'], [0.8, land, 'in'], [1, {}]]),
    taunt: K.clip(1.2, [[0, {}], [0.2, { upL: 0.6, fwL: 0.5, openL: 1, tilt: -0.12, roll: 0.1, angry: 0.6 }, 'back'], [0.35, { upL: 0.6, fwL: 0.5, openL: -0.6, tilt: -0.1, angry: 0.6 }],
      [0.5, { upL: 0.7, fwL: 0.5, openL: 1, tilt: -0.12, roll: -0.1, angry: 0.6 }], [0.65, { upL: 0.6, fwL: 0.5, openL: -0.6, tilt: -0.1, angry: 0.6 }], [0.8, { upL: 0.3, angry: 0.5 }], [1, {}]]),
  },
  fast: { attack: atk.fast, shoot: sht.fast },
  fidgets: [
    // scuttle sideways
    K.clip(2.6, [[0, {}], [0.25, { x: 0.12, step: 1, roll: -0.05 }], [0.35, { x: 0.14, spin: 0.3 }], [0.6, { x: 0.14, spin: 0.3, wide: 0.5 }], [0.85, { x: 0.01, step: 1, roll: 0.05 }], [1, {}]]),
    // snip snip
    K.clip(1.8, [[0, {}], [0.2, { upR: 0.5, fwR: 0.4, openR: 1 }], [0.32, { upR: 0.5, fwR: 0.4, openR: -0.6 }], [0.45, { upR: 0.5, fwR: 0.4, openR: 1 }], [0.57, { upR: 0.5, fwR: 0.4, openR: -0.6 }], [0.75, { upR: 0.4, fwR: 0.3, openR: 0.3 }], [1, {}]]),
    // heft the big claw
    K.clip(2.4, [[0, {}], [0.3, { upL: 0.7, roll: 0.1, tilt: -0.1, openL: 0.6, shake: 0.2 }], [0.6, { upL: 0.8, roll: 0.12, tilt: -0.12, openL: 0.2, shake: 0.3 }], [0.75, { upL: -0.3, roll: -0.08, crouch: 0.04 }, 'in'], [1, {}]]),
  ],
  battle: K.stance({ angry: 0.3, crouch: 0.02, tilt: 0.06, up: 0.15, fw: 0.25, open: 0.3 }),
  windup: K.stance(wind), strike: K.stance(smash),
};

function rig(ctx) {
  const { B, o, u } = ctx, c = K.view(o), H = B.hips;
  const body = hull(ctx, ['hips', 'jawB']);
  const legs = [], arms = [];
  for (const [s, sg] of [['L', 1], ['R', -1]]) LEGS.forEach((_, i) => {
    const L = new Limb(B[`lg${i}a${s}`], B[`lg${i}b${s}`], B[`lg${i}c${s}`]);
    L.sg = sg; L.i = i; L.ph = (i + (sg > 0 ? 0 : 1)) % 2 ? Math.PI : 0; legs.push(L);
  });
  for (const C of [BIG, SMALL]) {
    const A = new Limb(B['sh' + C.id], B['el' + C.id], B['claw' + C.id], [C.sg, -0.6, -0.5]);
    const aimAt = (y, x) => {
      const ay = y.normalize(), ax = x.addScaledVector(ay, -x.dot(ay)).normalize();
      const m0 = new THREE.Matrix4().makeBasis(C.X, C.Y, C.Z).invert(), m1 = new THREE.Matrix4().makeBasis(ax, ay, V().crossVectors(ax, ay));
      return new THREE.Quaternion().setFromRotationMatrix(m1.multiply(m0));
    };
    A.aimQ = aimAt(V(-C.sg * 0.25, 0.3, 1), V(-C.sg, 0.6, 0));
    A.restQ = aimAt(V(C.sg * 0.8, 0, 0.7), V(-C.sg * 0.7, 0.6, 0.8));
    Object.assign(A, { C, sg: C.sg, fin: B['fin' + C.id], hull: hull(ctx, ['claw' + C.id, 'fin' + C.id]), lag: new Spring(120, 11, 0.5) });
    arms.push(A);
  }
  const tgt = V(), Q = new THREE.Quaternion(), cq = new THREE.Quaternion(), tq = new THREE.Quaternion(), root = V(), pole = V(), axis = V();
  let gph = 0, kph = 0, sheen = 0, prevY = 0;
  return {
    pose(cx) {
      const { t, dt, mv, bat } = cx, down = clamp(o.down, 0, 1), alive = 1 - down;
      const walk = Math.max(mv, clamp(c.step, 0, 1));
      gph += dt * 13 * (walk > 0.01 ? 1 : 0); kph += dt * 16;
      sheen = c.sheen > 0.02 ? sheen + dt * 1.5 : 0;
      const br = Math.sin(t * 2.6) * alive, g = Math.sin(gph), bob = Math.abs(Math.sin(t * 5)) * bat * (1 - mv) * alive;
      const sh = o.shake * 0.006, air = smooth(0.02, 0.12, o.y);
      const y = o.y - c.crouch + br * 0.006 + Math.abs(Math.cos(gph)) * 0.02 * walk + bob * 0.012;
      const pitch = o.tilt + o.lean * 0.5 + clamp(o.hp, -0.4, 0.4) * 0.2 * alive + mv * 0.08;
      const yaw = o.spin + o.hyaw * 0.5 * alive + o.twist * 0.5;
      const roll = o.roll + g * 0.05 * walk - 0.03 * alive;
      euler(H.quaternion, pitch, yaw, roll);
      placeAbout(H, BC, o.x + Math.sin(t * 71) * sh, y, o.z);
      const lo = lowest(body); if (lo < 0.01) H.position.y += 0.01 - lo;
      B.jawB.position.y -= clamp(o.mouth + c.jawO, 0, 1) * 0.02;

      for (const L of legs) {
        const st = Math.sin(gph + L.ph), lift = Math.max(0, Math.cos(gph + L.ph)) * walk;
        const kk = Math.sin(kph + L.i * 2 + L.sg) * c.kick;
        tgt.copy(L.rest);
        tgt.x += L.sg * (c.splay * 0.08 + st * 0.05 * clamp(c.step, 0, 1)) + o.x;
        tgt.z += st * 0.07 * mv + o.z * 0.6 + kk * 0.04;
        tgt.y += lift * 0.06 + Math.max(0, kk) * 0.04;
        // in the air the feet tuck under the body
        tgt.applyAxisAngle(AY, yaw * 0.5);
        if (air > 0) {
          root.copy(L.rest).sub(H.userData.bind); root.x *= 0.92; root.z += kk * 0.05; root.y += kk * 0.03;
          root.applyQuaternion(H.quaternion).add(H.position); tgt.lerp(root, air); tgt.y = Math.max(tgt.y, L.rest.y);
        }
        pole.copy(L.pole).applyQuaternion(tq.identity().slerp(H.quaternion, air));
        L.solve(tgt, euler(cq, 0, yaw * 0.5, 0).slerp(H.quaternion, air * smooth(0.05, 0.12, tgt.y)), pole);
      }

      const vy = dt > 0 ? clamp((y - prevY) / dt, -3, 3) : 0; prevY = y;
      for (const A of arms) {
        const { C, sg } = A, id = C.id, k = C.big ? 1 : 0.9;
        const up = c['up' + id], fw = c['fw' + id], inn = c['in' + id], open = c['open' + id], tc = c['tiltC' + id];
        A.lag.v -= vy * dt * 4; const lag = A.lag.step(0, dt);
        const idle = Math.sin(t * 2.2 + sg) * alive;
        // wrist target in body space
        tgt.copy(A.rest);
        tgt.x += sg * (-inn * 0.16 - Math.max(0, fw) * 0.04) * k;
        tgt.y += (up * 0.13 - Math.max(0, fw) * 0.03) * k + idle * 0.01 + lag * 0.05 + g * 0.015 * mv * sg;
        tgt.z += fw * 0.2 * k;
        tgt.sub(H.userData.bind).applyQuaternion(H.quaternion).add(H.position);
        // claw orientation
        euler(cq, tc * 0.9 + fw * 0.25 + idle * 0.04 - lag * 0.4, -sg * (inn * 0.5 + fw * 0.2), sg * (inn * 0.35 - up * 0.1 + idle * 0.04));
        Q.copy(H.quaternion).multiply(cq);
        // thrust: the claw points ahead with its gape turned inward
        const aim = clamp(c['aim' + id], 0, 1);
        if (aim > 0) Q.slerp(A.aimQ, aim);
        // fainted: the claws lie flat on the ground
        if (down > 0) Q.slerp(A.restQ, down);
        pole.set(sg, -0.5, -0.6).applyQuaternion(H.quaternion).normalize();
        // opening swings the finger away from the fixed one
        const snip = Math.max(0, Math.sin(t * 1.3 + sg * 2)) ** 8 * Math.sin(t * 18) * 0.3 * alive;
        A.fin.quaternion.setFromAxisAngle(C.Z, -clamp(open + snip + idle * 0.08, -0.6, 1) * 0.36);
        A.solve(tgt, Q, pole);
        modelXf(A.end, tgt, tq);
        for (let n = 0; n < 4; n++) { const l = lowest(A.hull); if (l >= 0.005) break; tgt.y += 0.006 - l; A.solve(tgt, Q, pole); }
        // out of reach: tip the claw back up off the floor
        for (let n = 0; n < 12 && lowest(A.hull) < 0; n++) {
          axis.copy(C.Y).applyQuaternion(Q).cross(AY); if (axis.lengthSq() < 1e-4) axis.set(-1, 0, 0);
          Q.premultiply(tq.setFromAxisAngle(axis.normalize(), 0.08)); A.solve(tgt, Q, pole);
        }
      }
    },
    face() { u.uFx.value.set(Math.max(0, c.charge), 0, clamp(c.sheen, 0, 1), sheen); },
  };
}

export default mon({
  id: 'kingler', size: 1.8, height: 0.92, radius: 0.55, center: 0.4, res: 0.005, tris: 4600, aoReach: 0.1,
  mouthAt: b3(0, 0.3, 0.3), mouthBone: 'hips',
  pal: [0xf07a3c, 0xd85a2c, 0xf6ead6, 0xd8c4a8, 0x3a2a2c, 0x8a3418, 0xb8a48c],
  shinyPal: [0x9cb46a, 0x748e48, 0xf4f2e6, 0xcfd0c0, 0x2a302a, 0x3e5224, 0xa8ac98],
  lines: [0x5a2010, 0x6a5440, 0x5a2010, 0x6a5440, 0x6a5440],
  shinyLines: [0x2c3a18, 0x5a5c50, 0x2c3a18, 0x5a5c50, 0x5a5c50],
  ao: 0xc89888, shinyAO: 0x98a888, glow: 0x80d0ff,
  build(S) {
    S.bone('hips', 'root', BC.toArray()); sculptBody(S); sculptCrown(S);
    S.bone('jawB', 'hips', b3(0, 0.25, 0.1));
    S.both(() => LEGS.forEach((L, i) => { S.bone(`lg${i}aL`, 'hips', L.h); S.bone(`lg${i}bL`, `lg${i}aL`, L.k); S.bone(`lg${i}cL`, `lg${i}bL`, L.a); }));
    for (const C of [BIG, SMALL]) { S.bone('sh' + C.id, 'hips', C.sh); S.bone('el' + C.id, 'sh' + C.id, C.el); S.bone('claw' + C.id, 'el' + C.id, C.wr); S.bone('fin' + C.id, 'claw' + C.id, C.hinge.toArray()); sculptClaw(S, C); }
  },
  // tag the baked claws so the shader can tell them from the body
  refine(g, ctx) {
    const A = g.attributes.aAux.array, SI = g.attributes.skinIndex.array, claws = new Set(ctx.bones.map((b, i) => (/^(claw|fin)/.test(b.name) ? i : -1)));
    for (let i = 0; i < A.length / 4; i++) if (claws.has(SI[i * 4])) A[i * 4 + 2] = Math.round((P.claw / 7) * 255);
  },
  mesh, glslHead, glsl, rig, anim,
});
