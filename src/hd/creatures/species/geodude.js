import * as THREE from 'three';
import { creature } from '../kit/index.js';
import { clamp, lerp, smooth } from '../../../core.js';
import { V, A3, add, mix3, f, chisel, shave, ROCK_HEAD, rockTone, rockEyes, frame, bakeCurvature, eachVertex, stoneSkin, clipSet, animator, Spring, hull, lowY, skinMat, aim, ik2 } from '../families/onix.js';

const C = [0, 0.33, 0], R = [0.35, 0.32, 0.32];
const SH = [0.27, 0.3, 0.0], EL = [0.52, 0.23, 0.04], WR = [0.64, 0.43, 0.16];
const HOVER = 0.28, SIZE = 1.14;

// Eye frame and mouth curve, shared by the sculpt and the shader.
const EYE_N = [0.42, 0.03, 1], EYE_S = 0.08;
const EYE_Q = [[-0.95, 0.1], [1.0, 0.82], [0.88, -0.6], [-0.8, -0.5]];
const EYE = [0.142, 0.36, 0.285];
const MY = 0.24, MW = 0.205, MR = 0.32, DROP = 0.07;
const mouthY = (t) => MY - DROP * (0.4 * t * t + 0.6 * t ** 4);

function fistFrame() {
  const L = V(WR).sub(V(EL)).normalize();
  const P = new THREE.Vector3(-0.6, 0, 0.8); P.addScaledVector(L, -P.dot(L)).normalize(); // palm normal
  const T = new THREE.Vector3().crossVectors(L, P).normalize(); // thumb side
  return { L, P, T };
}

function fist(S) {
  const { L, P, T } = fistFrame(), k = 1.4;
  const at = (l, p, t) => A3(V(WR).addScaledVector(L, l * k).addScaledVector(P, p * k).addScaledVector(T, t * k));
  const o = { bone: 'fistL' };
  const blk = (c, hl, hp, ht, round, kk) => S.box(c, [ht * k, hp * k, hl * k], { ...o, dir: A3(L), up: A3(P), round: round * k, k: kk });
  blk(at(0.07, -0.008, 0), 0.07, 0.054, 0.093, 0.04, 0.04);
  blk(at(0.1, 0.012, 0), 0.05, 0.058, 0.092, 0.03, 0.015);
  for (let i = 0; i < 4; i++) {
    const t = 0.072 - i * 0.048, s = [1, 1.05, 1.01, 0.92][i], l = 0.13 + (s - 1) * 0.12, r = 0.0262 * s;
    blk(at(l - 0.02, -0.03, t), 0.045, r, r, r * 0.85, 0.012);
    blk(at(l + 0.005, 0.012, t), r * 1.02, 0.062, r, r * 0.9, 0.006);
    blk(at(l - 0.028, 0.055, t), 0.05, r * 0.95, r * 0.97, r * 0.85, 0.005);
  }
  S.limb(at(0.03, 0.0, 0.07), at(0.065, 0.05, 0.1), 0.048 * k, 0.037 * k, { ...o, k: 0.03 });
  S.limb(at(0.068, 0.06, 0.098), at(0.098, 0.096, 0.03), 0.035 * k, 0.03 * k, { ...o, k: 0.008 });
}

function build(S) {
  S.bone('hips', 'root', C);
  S.ball(C, R, { k: 0 });
  S.ball([0, 0.26, 0.03], [0.335, 0.23, 0.29], { k: 0.08 });
  // asymmetric crags around the crown and back: rounded blocks set into the core
  const lumps = [
    [0.4, 0.95, -0.1, 0.15, 0.3], [-0.5, 0.9, 0.0, 0.14, 1.1], [0.05, 0.75, -0.7, 0.16, 0.6], [0.78, 0.55, -0.4, 0.14, 2.0],
    [-0.78, 0.55, -0.35, 0.14, 0.2], [0.45, 0.1, -0.9, 0.15, 1.4], [-0.45, 0.05, -0.9, 0.15, 0.9], [0.0, -0.5, -0.85, 0.15, 0.4],
    [0.6, -0.7, -0.35, 0.14, 1.8], [-0.6, -0.72, -0.25, 0.14, 0.7], [0.9, 0.5, 0.1, 0.11, 1.2], [-0.92, 0.45, 0.12, 0.11, 0.5],
    [0.62, -0.65, 0.4, 0.11, 0.1], [-0.62, -0.68, 0.35, 0.11, 1.6], [0.1, -1, 0.0, 0.15, 0.8],
  ];
  for (const [x, y, z, s, roll] of lumps) {
    const d = new THREE.Vector3(x, y, z).normalize(), k = 1 - (s * 0.62) / 0.33;
    S.box([C[0] + d.x * R[0] * k, C[1] + d.y * R[1] * k, C[2] + d.z * R[2] * k], [s, s * 0.85, s * 0.8], { k: 0.04, dir: A3(d), up: Math.abs(d.y) > 0.9 ? [0, 0, 1] : [0, 1, 0], roll, round: s * 0.55 });
  }
  chisel(S, C, R, { n: 22, seed: 11, depth: -0.01, vary: 0.04, k: 0.025, skip: (d) => d.z > 0.5 && d.y < 0.65 });
  // forehead cleft between two crags
  S.box([0.14, 0.555, 0.07], [0.11, 0.085, 0.11], { k: 0.04, round: 0.06, rot: [0.3, 0.3, -0.25] });
  S.box([-0.15, 0.545, 0.07], [0.1, 0.08, 0.1], { k: 0.04, round: 0.055, rot: [0.3, -0.4, 0.3] });
  S.carve(() => S.limb([-0.01, 0.5, 0.3], [-0.03, 0.64, 0.17], 0.02, 0.045), 0.03);
  S.carve(() => S.limb([-0.03, 0.65, 0.16], [-0.07, 0.69, -0.05], 0.045, 0.03), 0.03);
  // a few broad, shallow weathering hollows
  for (const [x, y, z, s] of [[-0.3, 0.45, -0.85, 0.16], [0.55, -0.1, -0.85, 0.14], [0.3, 0.95, -0.45, 0.13]]) {
    const p = S.surf(C, [x, y, z], s * 0.86); S.carve(() => S.ball(p, s), 0.02);
  }

  const F = frame(EYE_N);
  const E = (x, y, z = 0) => A3(V(EYE).addScaledVector(F.R, x * EYE_S).addScaledVector(F.U, y * EYE_S).addScaledVector(F.N, z));
  S.both(() => {
    S.ball(E(0, 0, -0.1), [0.13, 0.1, 0.11], { k: 0.05, dir: EYE_N });
    shave(S, E(0, 0, 0), EYE_N, [0.095, 0.07, 0.08], 0.04);
  });

  // muzzle: a heavy upper lip overhanging a tucked chin
  const mpt = (t, dy, r) => { const a = (t * MW) / MR; return [Math.sin(a) * r, mouthY(t) + dy, Math.cos(a) * r]; };
  S.carve(() => S.ball([0, 0.13, 0.38], [0.2, 0.09, 0.07]), 0.06);
  S.ball([0, 0.13, 0.205], [0.155, 0.085, 0.12], { k: 0.04 });
  S.both(() => {
    S.ball([0.22, 0.27, 0.16], [0.1, 0.1, 0.1], { k: 0.07 });
    const ts = [0, 0.3, 0.55, 0.78, 0.95, 1.12];
    S.tube(ts.map((t, i) => mpt(t, 0.042, [0.284, 0.284, 0.285, 0.285, 0.28, 0.265][i])), [0.05, 0.05, 0.05, 0.05, 0.05, 0.045], { k: 0.04, inner: 0.02 });
    S.tube(ts.slice(0, 5).map((t) => mpt(t, 0.08, 0.265)), [0.06, 0.06, 0.06, 0.06, 0.05], { k: 0.05, inner: 0.02 });
  });

  // brows: wedges with a crisp underside that slope back into the forehead
  const slope = F.R.clone().multiplyScalar(1.95).addScaledVector(F.U, 0.72).normalize();
  const up = F.R.clone().multiplyScalar(-0.72).addScaledVector(F.U, 1.95).normalize();
  const wedgeUp = up.clone().addScaledVector(F.N, 0.55).normalize();
  S.both(() => {
    S.bone('browL', 'hips', E(0.1, 1.1, -0.05));
    S.box(E(-0.05, 1.18, -0.05), [0.075, 0.05, 0.105], { dir: A3(slope), up: A3(wedgeUp), round: 0.04, k: 0.022 });
    S.tube([E(-1.0, 0.7, -0.008), E(0.0, 1.08, -0.006), E(0.85, 1.4, -0.02)], [0.042, 0.045, 0.043], { k: 0.02, inner: 0.01 });
    S.limb(E(-1.0, 0.7, -0.008), E(-1.5, 0.75, -0.05), 0.042, 0.035, { k: 0.025 });
    S.limb(E(0.85, 1.4, -0.02), E(1.5, 1.4, -0.11), 0.043, 0.04, { k: 0.03 });
    S.ball(E(0.2, 1.9, -0.1), [0.12, 0.07, 0.09], { k: 0.04, dir: EYE_N, roll: 0.35, bone: 'hips' });
  });
  S.on('hips');

  S.both(() => {
    S.bone('upperL', 'hips', SH); S.bone('lowerL', 'upperL', EL); S.bone('fistL', 'lowerL', WR);
    S.shell({ res: 0.005, tris: 7000, group: 'arm' }, () => {
      const u = { bone: 'upperL' }, l = { bone: 'lowerL' };
      S.limb(add(SH, [-0.12, 0, 0]), EL, 0.07, 0.06, { ...u, k: 0 });
      S.ball(add(mix3(SH, EL, 0.58), [0, 0.025, 0.01]), [0.1, 0.07, 0.07], { ...u, k: 0.035, rot: [0, 0, -0.25] });
      S.ball(add(mix3(SH, EL, 0.5), [0, -0.022, -0.01]), [0.09, 0.055, 0.062], { ...u, k: 0.035, rot: [0, 0, -0.25] });
      S.ball(EL, 0.064, { ...l, k: 0.025 });
      S.limb(EL, mix3(EL, WR, 1.1), 0.062, 0.09, { ...l, k: 0.03 });
      S.ball(add(mix3(EL, WR, 0.5), [0.015, 0, 0.0]), [0.086, 0.086, 0.1], { ...l, k: 0.05, dir: A3(V(WR).sub(V(EL))) });
      fist(S);
    });
  });
  // The kit's own eyes are parked out of sight; glslFace draws the angular ones with these colors.
  S.eyes({ at: [0, -50, 0], n: [0, 0, 1], w: 0.01, color: 0x1a1414, color2: 0x4e3a30, white: 0xfffaf2 });
  S.mouth({ at: [0, MY, 0.34], n: [0, 0, 1], none: true, inside: 0x5e2226, tongue: 0xc8605c });
}

const face = () => rockEyes({ at: EYE, n: EYE_N, s: EYE_S, depth: 1.2, quad: EYE_Q, pupil: [-0.28, -0.08], pr: [0.17, 0.33], round: 0.22, line: 0.075 }) + /* glsl */`
if (p.z > .05) {
  vec2 m = vec2(atan(p.x, p.z)*${f(MR)}, p.y-${f(MY)});
  const float MW=${f(MW)};
  float t = clamp(abs(m.x)/MW, 0., 1.3), t2 = t*t;
  float joy = uEye.z, ang = uEye.y, hurt = uEye.w;
  float curve = mix(-${f(DROP)}*(.4*t2+.6*t2*t2)*(1.-.45*min(uFace.x,1.)), .03*t2-.02, joy) + hurt*.007*sin(m.x*80.);
  float s = m.y-curve;
  float op = uFace.x;
  float prof = sqrt(max(1.-pow(t, mix(3., 2.2, joy)), 0.));
  float lo = -.1*op*prof, hi = .025*op*prof;
  float inD = max(max(lo-s, s-hi), (t-1.)*MW);
  float ok = smoothstep(.02,.15,op);
  float lineD = max(abs(s)-.0068*(1.-.55*smoothstep(.7,1.,t)), (t-1.)*MW);
  float v = clamp((s-lo)/max(hi-lo,1e-4),0.,1.);
  vec3 inner = mix(uMouth*1.35, uMouth*.5, v);
  inner = mix(inner, uTongue, cFill(length(vec2(m.x/MW*1.3, (v+.12)*1.6))-.75));
  inner = mix(inner, vec3(.92,.89,.82), cFill((hi-s)-.011*min(op*1.5,1.)));
  col = mix(col, uLine, max(cFill(lineD), cFill(inD-.007)*ok)*.95);
  float inM = cFill(inD)*ok; col = mix(col, inner, inM); gIn = inM;
}`;

// ---------- animation ----------
// Hands are offsets from the rest wrist position in mirrored body space: x outward, y up, z forward.
// tw twists the fist about the forearm, el lifts the elbow.
const REST = [0.6, 0.45, 0.17];
const SET = clipSet(
  ['dx', 'dy', 'dz', 'pitch', 'yaw', 'roll', 'lx', 'ly', 'lz', 'rx', 'ry', 'rz', 'ltw', 'rtw', 'lreach', 'rreach', 'lel', 'rel', 'look', 'flex', 'brow'],
  { hx: ['lx', 'rx'], hy: ['ly', 'ry'], hz: ['lz', 'rz'], tw: ['ltw', 'rtw'], reach: ['lreach', 'rreach'], el: ['lel', 'rel'] },
  (clip) => {
    const wind = { dz: -0.14, dy: -0.03, yaw: -0.55, pitch: -0.14, roll: 0.08, look: 0.4, rx: 0.06, ry: -0.1, rz: -0.38, rtw: -0.5, rel: 0.5, lx: -0.1, ly: -0.16, lz: 0.28, ltw: -0.6, angry: 1, mouth: 0.2, brow: 1 };
    const punch = { dz: 0.22, dy: 0.0, yaw: 0.5, pitch: 0.22, roll: -0.1, look: -0.4, rx: -0.12, ry: -0.14, rz: 0.5, rreach: 1, rtw: -1.2, lx: 0.04, ly: -0.24, lz: -0.34, angry: 1, mouth: 1, brow: 1 };
    const follow = { ...punch, dz: 0.19, yaw: 0.56, look: -0.45, mouth: 0.6, rx: -0.15 };
    const lift = { dy: 0.12, dz: -0.1, pitch: -0.38, hx: -0.24, hy: 0.36, hz: -0.16, el: 1, tw: -0.8, angry: 1, mouth: 0.35, glow: 0.4, brow: 0.6 };
    const hurl = { dy: -0.08, dz: 0.14, pitch: 0.32, hx: -0.12, hy: -0.3, hz: 0.42, reach: 0.7, tw: -1.2, angry: 1, mouth: 1, shake: 0.6, glow: 0.3, brow: 1 };
    const roar = { dy: 0.05, pitch: -0.2, hx: 0.0, hy: 0.1, hz: 0.0, angry: 1, mouth: 1, flex: 1, brow: 1 };
    const tuck = { dy: -0.14, pitch: 0.25, hx: -0.2, hy: -0.3, hz: 0.26, tw: -0.8, brow: 1 };
    const hit = { dz: -0.16, dy: 0.04, pitch: -0.5, roll: 0.22, yaw: 0.25, hx: 0.16, hy: 0.02, hz: 0.2, hurt: 1, mouth: 0.8, brow: -1 };
    const cheer = { dy: 0.22, pitch: -0.2, hx: 0.04, hy: 0.32, hz: -0.04, el: 0.7, happy: 1, mouth: 0.9, blush: 1, brow: -1 };
    const dip = { dy: -0.1, pitch: 0.14, hx: -0.02, hy: -0.12, hz: 0.06, happy: 1, mouth: 0.6, blush: 1, brow: -0.6 };
    const block = { dy: -0.1, pitch: 0.12, hx: -0.36, hy: -0.3, hz: 0.34, reach: 0.8, tw: -0.3, angry: 0.9, blink: 0.25, glow: 0.2, brow: 1, flex: 0.6 };
    const ko = { down: 1, pitch: -0.4, roll: 0.28, yaw: 0.2, blink: 1, mouth: 0.35, hx: 0.2, hy: -0.36, hz: 0.08, tw: 0.4, brow: -0.6 };
    const flexA = { roll: -0.16, yaw: 0.22, ly: 0.12, lx: -0.1, lz: 0.02, ry: -0.3, rz: 0.12, rx: -0.02, rtw: -0.8, angry: 0.5, mouth: 0.5, flex: 1, pitch: -0.15, brow: 0.3 };
    const flexB = { roll: 0.16, yaw: -0.22, ry: 0.12, rx: -0.1, rz: 0.02, ly: -0.3, lz: 0.12, lx: -0.02, ltw: -0.8, angry: 0.5, mouth: 0.5, flex: 1, pitch: -0.15, brow: 0.3 };
    const knock = { dy: -0.04, pitch: 0.08, hx: -0.44, hy: -0.3, hz: 0.38, reach: 1, tw: -1.0, angry: 0.8, brow: 0.8 };
    const apart = { ...knock, hx: -0.2, shake: 0 };
    const strain = { dy: -0.16, hx: 0.02, hy: -0.2, hz: 0.12, pitch: 0.18, tw: -0.4, angry: 1, glow: 0.5, shake: 0.5, flex: 1, brow: 1 };
    return {
      battle: { dy: -0.03, pitch: 0.08, yaw: 0.15, look: -0.13, lx: -0.06, ly: -0.1, lz: 0.16, ltw: -0.3, rx: -0.02, ry: -0.05, rz: 0.08, rtw: -0.2, angry: 0.45, brow: 0.5 },
      windup: wind, strike: punch,
      clips: {
        intro: clip(1.3, [[0, { ...tuck, dy: 0.25, blink: 1 }], [0.16, { ...tuck, dy: -0.2, angry: 0.6, shake: 0.6 }, 'in2'], [0.24, { ...tuck, dy: -0.2, angry: 0.8 }],
          [0.42, { ...roar, dy: 0.14, hy: 0.16 }, 'out'], [0.54, { ...roar, dy: 0.02, hy: 0.06, shake: 1 }, 'in2'], [0.8, { ...roar, shake: 0.3 }], [1, {}]]),
        attack: clip(0.8, [[0, {}], [0.3, wind, 'out'], [0.38, { ...wind, yaw: -0.78, look: 0.6 }], [0.5, punch, 'snap'], [0.7, follow, 'out'], [1, {}]]),
        shoot: clip(1.0, [[0, {}], [0.3, lift, 'out'], [0.37, { ...lift, dy: 0.14, pitch: -0.46 }], [0.48, hurl, 'in2'], [0.75, { ...hurl, dz: 0.1, pitch: 0.32, shake: 0 }, 'out'], [1, {}]]),
        charge: clip(1.1, [[0, {}], [0.25, strain, 'out'], [0.82, { ...strain, dy: -0.2, mouth: 0.45, glow: 1, shake: 1.2, flex: 1.2 }], [1, {}]]),
        hit: clip(0.65, [[0, { ...hit, dz: -0.08, pitch: -0.3 }], [0.18, hit, 'out'], [0.55, { dz: -0.03, pitch: 0.14, roll: -0.08, angry: 0.8, blink: 0.4, hy: -0.14, brow: 0.8 }], [1, {}]], { scaled: true }),
        faint: clip(1.1, [[0, hit], [0.22, { ...hit, hurt: 0.7, roll: 0.25, down: 0.05 }, 'out'], [0.42, { down: 0.12, roll: -0.22, blink: 0.6, pitch: 0.1, hx: 0.15, hy: -0.4, hz: 0.1, mouth: 0.3, brow: -0.6 }],
          [0.7, ko, 'in'], [0.82, { ...ko, dy: 0.08, roll: 0.2 }, 'out'], [0.93, ko, 'in2'], [1, ko]], { hold: true }),
        guard: clip(1.0, [[0, {}], [0.12, { dy: 0.05, pitch: -0.1, hx: 0.06, hy: 0.04, hz: 0.15, angry: 0.6 }, 'out'], [0.26, { ...block, shake: 0.9 }, 'back'], [0.3, { ...block, shake: 0.5, sheen: 0.02 }], [0.7, { ...block, sheen: 1 }, 'lin'], [0.8, { ...block, sheen: 1 }], [1, {}]]),
        happy: clip(1.4, [[0, {}], [0.12, dip, 'out'], [0.3, { ...cheer, roll: 0.15 }, 'out'], [0.46, dip, 'in2'], [0.64, { ...cheer, roll: -0.15 }, 'out'], [0.8, dip, 'in2'], [1, {}]]),
        hop: clip(0.5, [[0, {}], [0.25, { dy: -0.06, hy: -0.08 }, 'out'], [0.55, { dy: 0.12, hy: 0.1, pitch: -0.1, wide: 1, brow: -1 }, 'out'], [1, {}]]),
        look: clip(1.4, [[0, {}], [0.25, { yaw: 0.4, pitch: 0.15, lx: -0.1, ly: -0.15, lz: 0.2, wide: 0.7, brow: -0.8 }], [0.65, { yaw: -0.4, pitch: 0.15, rx: -0.1, ry: -0.15, rz: 0.2, wide: 0.7, brow: -0.8 }], [1, {}]]),
        taunt: clip(1.2, [[0, {}], [0.2, flexA, 'back'], [0.38, { ...flexA, ly: 0.16, flex: 1.3 }], [0.56, flexB, 'back'], [0.78, { ...flexB, ry: 0.16, flex: 1.3 }], [1, {}]]),
      },
      fast: {
        attack: clip(0.6, [[0, wind], [0.14, { ...wind, dz: -0.04 }], [0.36, punch, 'snap'], [0.65, follow, 'out'], [1, {}]]),
        shoot: clip(0.8, [[0, lift], [0.18, hurl, 'snap'], [0.7, { ...hurl, dz: 0.1, pitch: 0.32, shake: 0 }, 'out'], [1, {}]]),
      },
      fidgets: [
        clip(2.8, [[0, {}], [0.2, { yaw: 0.65, roll: 0.08, brow: -0.4 }], [0.45, { yaw: 0.65, roll: 0.08, brow: -0.4 }], [0.68, { yaw: -0.55, roll: -0.08 }], [0.85, { yaw: -0.55 }], [1, {}]]),
        clip(2.2, [[0, {}], [0.18, apart], [0.28, { ...knock, shake: 0.8 }, 'in'], [0.42, apart, 'out'], [0.52, { ...knock, shake: 0.8 }, 'in'], [0.75, { ...apart, mouth: 0.4 }], [1, {}]]),
        clip(2.2, [[0, {}], [0.2, { hx: -0.06, hy: 0.1, flex: 1, pitch: -0.15, angry: 0.6, brow: 0.6 }, 'back'], [0.4, { hy: 0.02, flex: 0.3, angry: 0.6 }], [0.55, { hx: -0.06, hy: 0.1, flex: 1.2, pitch: -0.15, angry: 0.6, mouth: 0.4, brow: 0.6 }, 'back'], [0.8, { hx: -0.06, hy: 0.1, flex: 1, angry: 0.6 }], [1, {}]]),
        clip(2.6, [[0, {}], [0.3, { hx: 0.08, hy: 0.3, hz: -0.06, pitch: -0.25, blink: 1, mouth: 0.9, el: 0.7, brow: -1 }], [0.65, { hx: 0.08, hy: 0.32, hz: -0.06, pitch: -0.25, blink: 1, mouth: 0.7, el: 0.7, shake: 0.3, brow: -1 }], [1, {}]]),
      ],
    };
  },
);

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _qi = new THREE.Quaternion();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _e = new THREE.Vector3(), _w = new THREE.Vector3(), _pole = new THREE.Vector3(), _m = new THREE.Matrix4(), _sh = new THREE.Vector3();
const BODY = new THREE.Vector3(0.37, 0.34, 0.35), CEN = V(C);

/** Pushes p out of the body ellipsoid inflated by pad. */
function outside(p, pad) {
  const x = (p.x - CEN.x) / (BODY.x + pad), y = (p.y - CEN.y) / (BODY.y + pad), z = (p.z - CEN.z) / (BODY.z + pad), r = Math.hypot(x, y, z);
  if (r >= 1 || r < 1e-4) return false;
  p.set(CEN.x + (x / r) * (BODY.x + pad), CEN.y + (y / r) * (BODY.y + pad), CEN.z + (z / r) * (BODY.z + pad));
  return true;
}

function attach(ctx) {
  const { B } = ctx, geo = ctx.mesh.geometry, H = hull(geo);
  bakeCurvature(geo, 14);
  // Occlusion baked where the arms meet the body would show as a stain once the arms swing away.
  eachVertex(geo, (i, b, p, X) => {
    const d = Math.hypot(Math.abs(p.x) - 0.36, p.y - SH[1], p.z - SH[2]), w = 1 - smooth(0.1, 0.24, d);
    X[i] = Math.max(X[i], Math.round(lerp(X[i], 225, w)));
  });
  // Report the hovering extents to anything that measures the bind geometry.
  if (!geo.userData.lifted) { geo.userData.lifted = true; geo.boundingBox.min.y += HOVER; geo.boundingBox.max.y += HOVER; }
  ctx.mesh.boundingBox.copy(geo.boundingBox); geo.boundingBox.getBoundingSphere(ctx.mesh.boundingSphere); ctx.mesh.boundingSphere.radius *= 1.6;
  stoneSkin(ctx, 'geodude', { form: 0.4, shadow: 0.3, sweep: [-0.5, 1.2] });
  const rig = { arms: [], lagY: new Spring(60, 7), lagZ: new Spring(60, 7), lagR: new Spring(50, 7), gait: 0, body: H[ctx.bones.indexOf(B.hips)] };
  const { L } = fistFrame();
  for (const [s, sg] of [['L', 1], ['R', -1]]) {
    const up = B['upper' + s], lo = B['lower' + s], hand = B['fist' + s], brow = B['brow' + s];
    const h = up.userData.bind, e = lo.userData.bind, w = hand.userData.bind;
    const d = w.clone().sub(h).normalize(), pole = e.clone().sub(h); pole.addScaledVector(d, -pole.dot(d)).normalize();
    rig.arms.push({ s: s.toLowerCase(), sg, up, lo, hand, brow, l1: h.distanceTo(e), l2: e.distanceTo(w), axis: new THREE.Vector3(L.x * sg, L.y, L.z),
      i1: aim(new THREE.Quaternion(), e.clone().sub(h), pole).invert(), i2: aim(new THREE.Quaternion(), w.clone().sub(e), pole).invert(),
      hull: H[ctx.bones.indexOf(hand)], hull2: H[ctx.bones.indexOf(lo)], tgt: new THREE.Vector3() });
  }
  ctx.rig = rig;
  return { update: () => ctx.st.face() };
}

function solveArm(a, o) {
  const sg = a.sg, el = o[a.s + 'el'];
  _pole.set(0.55 * sg, -1 + el * 1.1, -0.4 - el * 0.4);
  const rc = o[a.s + 'reach'];
  const sh = _sh.copy(a.up.userData.bind); sh.x -= sg * 0.03 * rc; sh.z += 0.1 * rc; sh.y -= 0.02 * rc;
  a.up.position.copy(a.up.userData.rest).add(_a.subVectors(sh, a.up.userData.bind));
  ik2(sh, a.tgt, a.l1, a.l2, _pole, _e, _w);
  _b.subVectors(_w, sh).normalize();
  _pole.addScaledVector(_b, -_pole.dot(_b)).normalize();
  aim(_q, _b.subVectors(_e, sh), _pole).multiply(a.i1); a.up.quaternion.copy(_q);
  aim(_q2, _b.subVectors(_w, _e), _pole).multiply(a.i2);
  // share the twist between forearm and fist so the wrist does not pinch
  const tw = o[a.s + 'tw'] * sg;
  _q2.multiply(_q3.setFromAxisAngle(a.axis, tw * 0.45));
  a.lo.quaternion.copy(_q).invert().multiply(_q2);
  a.hand.quaternion.setFromAxisAngle(a.axis, tw * 0.55);
}

function pose(ctx) {
  if (!ctx.st) ctx.st = animator(ctx, SET, (st) => apply(ctx, st), { eyeY: 0.6 });
  ctx.st.update(ctx.dt);
}

function apply(ctx, st) {
  const { o, t, dt, mv, bat } = st, rig = ctx.rig, hips = ctx.B.hips;
  const dn = clamp(o.down, 0, 1), live = 1 - dn, calm = 1 - st.act * 0.7;
  rig.gait += dt * 7.5 * (0.5 + 0.5 * mv) * (mv > 0.01 ? 1 : 0);
  const g = Math.sin(rig.gait), gc = Math.cos(rig.gait);

  // heavy hover: slow rise, quicker settle; a boxer's bounce in battle
  const ph = t * 2.0, bob = (Math.sin(ph) + 0.3 * Math.sin(ph * 2 - 0.9)) * 0.03;
  const bounce = -Math.abs(Math.sin(t * 3.6)) * 0.025 * bat;
  const heave = (Math.abs(g) - 0.55) * 0.08 * mv;
  const sh = o.shake * 0.009, wob = Math.sin(t * 38) * 0.07 * st.wobble;
  const y = (HOVER + (bob + bounce) * calm + heave - mv * 0.04) * live + o.dy - dn * 0.1;
  hips.position.set(o.dx + Math.sin(t * 67) * sh + g * 0.035 * mv, C[1] + y + Math.sin(t * 79) * sh * 0.6, o.dz);
  const roll = o.roll + wob + gc * 0.1 * mv + Math.sin(t * 1.3) * 0.025 * live + Math.sin(t * 1.8) * 0.04 * bat * calm;
  hips.rotation.set(o.pitch + st.lookP * 0.6 + mv * 0.28 - st.wobble * 0.15, o.yaw + o.look + st.lookY * 0.8 + st.glance * 0.3 + g * 0.2 * mv, roll);

  let lo = lowY(rig.body, skinMat(hips, ctx.B.root, _m));
  if (dn > 0) hips.position.y = Math.max(hips.position.y - lo + 0.004, lerp(hips.position.y, hips.position.y - lo + 0.004 + Math.max(0, o.dy), smooth(0.5, 1, dn)));
  else if (lo < 0.004) hips.position.y += 0.004 - lo;

  const lagY = rig.lagY.lag(hips.position.y, dt, 0.12, st.fresh), lagZ = rig.lagZ.lag(o.dz, dt, 0.12, st.fresh), lagR = rig.lagR.lag(roll, dt, 0.2, st.fresh);
  _qi.copy(hips.quaternion).invert();

  for (const a of rig.arms) {
    const sg = a.sg, sw = Math.sin(t * 2.0 - 0.9 + sg * 0.5) * 0.015 * live, swing = g * sg * mv;
    const jab = Math.max(0, Math.sin(t * 3.6 + sg * 1.57)) * 0.03 * bat * calm;
    a.tgt.set(REST[0] + o[a.s + 'x'] + mv * 0.02, REST[1] + o[a.s + 'y'] + lagY * 0.9 + sw + lagR * sg * 0.4 - mv * 0.2 + Math.max(0, swing) * 0.07, REST[2] + o[a.s + 'z'] + lagZ * 0.8 + swing * 0.2 + jab);
    a.tgt.x *= sg;
  }
  // keep the fists apart
  const [A, Bf] = rig.arms; _c.subVectors(A.tgt, Bf.tgt); const gap = _c.length();
  if (gap < 0.27) { _c.multiplyScalar((0.27 - gap) / 2 / Math.max(gap, 1e-3)); A.tgt.add(_c); Bf.tgt.sub(_c); }

  const flex = 1 + clamp(o.flex, 0, 1.5) * 0.05;
  for (const a of rig.arms) {
    a.hand.scale.setScalar(flex);
    outside(a.tgt, 0.1);
    solveArm(a, o);
    for (let i = 0; i < 3; i++) {
      // fist center must clear the body, and the fist and forearm must clear the ground
      _c.copy(a.axis).applyQuaternion(_q2).multiplyScalar(0.13).add(_w);
      _a.copy(_c); let moved = false;
      if (outside(_c, 0.13)) { a.tgt.copy(_w).add(_c.sub(_a)); moved = true; }
      lo = Math.min(lowY(a.hull, skinMat(a.hand, ctx.B.root, _m)), lowY(a.hull2, skinMat(a.lo, ctx.B.root, _m)));
      if (lo < 0.006) { if (!moved) a.tgt.copy(_w); a.tgt.add(_a.set(0, 0.008 - lo, 0).applyQuaternion(_qi)); moved = true; }
      if (!moved) break;
      solveArm(a, o);
    }
    const br = clamp(o.brow, -1.2, 1.2);
    a.brow.position.y += -br * 0.012; a.brow.position.x -= a.sg * br * 0.006;
    a.brow.rotation.z = a.sg * br * 0.12;
  }
}

export default creature({
  id: 'geodude', size: SIZE, hover: HOVER, height: 0.69, center: 0.35, radius: 0.6,
  res: 0.0055, tris: 13000, skinSoft: 0.02, aoReach: 0.13,
  base: { c: 0xa69e90, c2: 0x857e78, lo: 0.0, hi: 0.7 },
  shiny: { base: { c: 0xf0c440, c2: 0xd0902a } },
  line: 0x33282a, ao: 0x9c8aa4, glow: 0xffc070,
  shade: { ramp: 0.05, soft: 0.12, rim: 0.4, spec: 0, shade: 0xf0ecff },
  glslHead: ROCK_HEAD, glsl: rockTone(1.4, 0.9, 0.7), glslFace: face(),
  build, attach, anim: { plan: 'serpent', fall: 'none', pose },
});
