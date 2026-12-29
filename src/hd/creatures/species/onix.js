import * as THREE from 'three';
import { creature } from '../kit/index.js';
import { clamp, lerp, smooth, damp } from '../../../core.js';
import { V, A3, add, f, block, pl, boulder, ROCK_HEAD, rockTone, rockEyes, frame, bakeCurvature, eachVertex, stoneSkin, clipSet, animator, Spring, hull, lowY, skinMat, aim } from '../families/onix.js';

const SIZE = 3.6;
const HC = [0, 0.69, 0.18]; // head origin in bind space
const HK = 0.9;
const H = (x, y, z) => [HC[0] + x * HK, HC[1] + y * HK, HC[2] + z * HK];

const EN = new THREE.Vector3(0.58, 0.3, 1).normalize(), EF = frame(A3(EN));
const EYE_L = [0.074, 0.0, 0.112];
const ES = 0.05;
const E = (x, y, z = 0) => A3(V(EYE_L).addScaledVector(EF.R, x * ES).addScaledVector(EF.U, y * ES).addScaledVector(EF.N, z));
const HINGE = H(0, -0.095, -0.02), EYE = H(...EYE_L);
const LIP = [[0, -0.115, 0.1], [0, -1, -0.14]];
const inset = (P, d) => P.map(([p, n]) => [add(p, A3(V(n).normalize()), -d), n]);

const DOME = [
  [[0, 0.14, -0.03], [0, 1, 0.1]],
  [[0, 0.118, 0.06], [0, 1, 0.55]],
  [[0.095, 0.122, -0.02], [0.5, 1, 0.12]],
  [[0.145, 0.072, -0.02], [1, 0.6, 0.1]],
  [[0.165, 0.0, -0.02], [1, -0.1, 0.12]],
  [[0.148, -0.065, -0.02], [1, -0.8, 0.1]],
  [[0.115, 0.09, 0.075], [0.75, 0.8, 0.75]],
  [[0.142, 0.0, 0.075], [1, 0.05, 0.6]],
  [[0.122, 0.05, -0.12], [0.8, 0.4, -0.8]],
  [[0, 0.105, -0.125], [0, 0.8, -0.8]],
  [[0, 0, -0.165], [0, -0.1, -1]],
  [[0.115, -0.06, -0.11], [0.8, -0.6, -0.6]],
];

function head(S) {
  S.bone('skull', 'root', HC);
  S.bone('maw', 'skull', HINGE);
  const o = { bone: 'skull', res: 0.003, k: 0.006, at: HC, scale: HK, mirror: true };
  // skull, carrying the eyes
  block(S, [0, 0.01, 0.0], [0.19, 0.16, 0.22], [...DOME, [EYE_L, A3(EN)], LIP], { ...o, here: true, group: 'body' });
  // brow: overhangs the eyes and sinks back into the forehead
  block(S, [0, 0.06, 0.09], [0.19, 0.1, 0.12], [
    ...inset(DOME, -0.002),
    pl(E(-1.5, -0.12, 0), E(1.5, 0.82, 0), E(0, 0.3, 0.1), [0, 0.3, 0]),
    pl(E(-1, 0.05, 0.024), E(1, 0.68, 0.024), E(0, 1.1, 0.01), [0, 0, 0]),
    pl(E(-1, 0.75, 0.014), E(1, 1.38, 0.014), E(0, 3.0, -0.045), [0, 0, 0]),
    pl(E(1.4, 0.5, 0.018), E(1.35, 1.5, 0.0), E(2.4, 0.8, -0.05), [0, 0.05, 0.05]),
    [[0, 0, -0.01], [0, 0, -1]],
  ], { ...o, tris: 2000, k: 0.007 });
  // upper jaw
  block(S, [0, -0.07, 0.1], [0.17, 0.09, 0.16], [
    pl(E(-1, -0.6, 0), E(1, -0.4, 0), E(0, -1.2, 0.12), [0, -0.3, 0.1]),
    [[0.08, -0.06, 0.17], [0.7, 1, 0.5]],
    [[0.118, -0.1, 0.14], [1, -0.15, 0.45]],
    [[0.09, -0.1, 0.198], [0.6, 0.2, 1]],
    [[0, -0.1, 0.228], [0, 0.45, 1]],
    ...inset(DOME.slice(4, 8), 0.006),
    LIP,
    [[0, 0, -0.03], [0, 0, -1]],
  ], { ...o, tris: 2000 });
  // keel
  block(S, [0, -0.03, 0.17], [0.06, 0.13, 0.11], [
    [[0.02, -0.03, 0.18], [1, 0.8, 0.8]],
    [[0, -0.03, 0.198], [0, 1, 1]],
    [[0, -0.1, 0.24], [0, 0.45, 1]],
    [[0, -0.116, 0.1], [0, -1, -0.14]],
    [[0, 0.05, 0.11], [0, 0.6, -1]],
    [[0.045, 0, 0.16], [1, 0, 0.3]],
  ], { ...o, tris: 600, k: 0.005 });
  // horn: a tall blade with a flared foot
  block(S, [0, 0.23, 0.03], [0.03, 0.14, 0.1], [
    [[0.016, 0.23, 0.04], [1, 0.07, 0.15]],
    [[0.016, 0.23, 0.01], [1, 0.07, -0.15]],
    [[0, 0.23, 0.066], [0, 0.2, 1]],
    [[0, 0.23, 0.0], [0, 0.16, -1]],
    [[0, 0.345, 0.035], [0, 1, 0.45]],
    [[0, 0.34, 0.018], [0, 1, -0.8]],
  ], { ...o, tris: 500, k: 0.004 });
  block(S, [0, 0.13, 0.03], [0.04, 0.07, 0.11], [
    [[0.02, 0.16, 0.03], [1, 0.22, 0.12]],
    [[0, 0.16, 0.081], [0, 0.4, 1]],
    [[0, 0.16, -0.02], [0, 0.6, -1]],
  ], { ...o, tris: 400, k: 0.004 });
  S.eyes({ at: [0, -50, 0], n: [0, 0, 1], w: 0.01, color: 0x1a1820, color2: 0x3a3644 });
  // jaw
  block(S, [0, -0.145, 0.08], [0.15, 0.07, 0.16], [
    [[0, -0.112, 0.1], [0, 1, 0.14]],
    [[0, -0.185, 0.1], [0, -1, 0.08]],
    [[0, -0.165, 0.0], [0, -1, -0.5]],
    [[0.102, -0.14, 0.13], [1, -0.6, 0.45]],
    [[0.075, -0.15, 0.188], [0.6, -0.45, 1]],
    [[0, -0.155, 0.208], [0, -0.7, 1]],
    [[0, -0.12, -0.07], [0, -0.4, -1]],
    [[0.12, -0.12, 0.03], [1, -0.8, 0.1]],
  ], { ...o, bone: 'maw', tris: 1200 });
  // dark mouth lining on both jaws
  const lining = (y, n) => [[[0, y, 0.1], n], [[0.085, y, 0.12], [1, 0, 0.45]], [[0, y, 0.195], [0, 0, 1]], [[0.06, y, 0.18], [0.6, 0, 1]], [[0, y, -0.03], [0, 0, -1]]];
  block(S, [0, -0.11, 0.09], [0.12, 0.04, 0.14], [...lining(-0.119, [0, -1, -0.14]), [[0, -0.105, 0.1], [0, 1, 0.14]]], { ...o, tris: 200, k: 0.002, color: 'maw' });
  block(S, [0, -0.11, 0.09], [0.12, 0.04, 0.14], [...lining(-0.108, [0, 1, 0.14]), [[0, -0.122, 0.1], [0, -1, -0.14]]], { ...o, bone: 'maw', tris: 200, k: 0.002, color: 'maw' });
  // throat web stretched between the jaws
  S.shell({ res: 0.004, tris: 500, group: 'rock', color: 'maw' }, () => {
    S.ball(H(0, -0.098, 0.04), [0.085 * HK, 0.012 * HK, 0.08 * HK], { k: 0, bone: 'skull' });
    S.ball(H(0, -0.122, 0.04), [0.085 * HK, 0.012 * HK, 0.08 * HK], { k: 0.03, bone: 'maw' });
  });
}
const face = rockEyes({ at: EYE, n: A3(EN), s: ES * HK, depth: 0.4, quad: [[-1.0, 0.02], [1.05, 0.66], [0.85, -0.36], [-0.7, -0.54]], pupil: [-0.22, -0.04], pr: [0.11, 0.27], round: 0.2, line: 0.08, blush: false, glint: 0.8 });

// ---------- spine ----------
// Segment 0 sits behind the head; segment NA anchors the neck on the ground; the rest trail as the tail.
const RAD = [0.112, 0.124, 0.128, 0.124, 0.116, 0.106, 0.096, 0.086, 0.076, 0.067, 0.058, 0.05, 0.043, 0.036];
const N = RAD.length, NA = 4;
const GAP = (i, j) => (RAD[i] + RAD[j]) * 0.8;
const SOCK = [0, -0.01, -0.13]; // where the neck enters the skull, head-local
const SOCK_D = 0.09;
const ANCHOR = new THREE.Vector3(-0.1, RAD[NA] * 0.9, -0.06);
const REST_T = new THREE.Vector3(0, 0.69, 0.08); // neck socket at rest
const REST_PITCH = 0.22;

// neck chain lengths from the anchor upward
const NL = []; for (let i = NA; i > 0; i--) NL.push(GAP(i, i - 1)); NL.push(SOCK_D);
const NECK_LEN = NL.reduce((a, b) => a + b, 0);
// tail turn per joint at rest (radians), curling out to the +X side
const CURL = [0.25, 0.45, 0.5, 0.5, 0.5, 0.48, 0.42, 0.3, 0.05];

const _g = Array.from({ length: 25 }, () => new THREE.Vector3());
const _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _t3 = new THREE.Vector3(), _t4 = new THREE.Vector3();

function bez(a, b, c, d, u, out) {
  const v = 1 - u, w0 = v * v * v, w1 = 3 * v * v * u, w2 = 3 * v * u * u, w3 = u * u * u;
  return out.set(a.x * w0 + b.x * w1 + c.x * w2 + d.x * w3, a.y * w0 + b.y * w1 + c.y * w2 + d.y * w3, a.z * w0 + b.z * w1 + c.z * w2 + d.z * w3);
}
function guideLen(a, d0, d1, d, h) {
  _t1.copy(a).addScaledVector(d0, h); _t2.copy(d).addScaledVector(d1, -h);
  let L = 0; for (let i = 0; i <= 24; i++) { bez(a, _t1, _t2, d, i / 24, _g[i]); if (i) L += _g[i].distanceTo(_g[i - 1]); }
  return L;
}

/** Lays the neck chain along a curve from `a` to `target`, keeping every link length. */
function solveNeck(out, a, target, d0, d1) {
  const T = _t4.subVectors(target, a); const dist = T.length(), max = NECK_LEN * 0.96;
  if (dist > max) T.multiplyScalar(max / dist);
  T.add(a);
  let lo = 0.02, hi = 1.2;
  for (let i = 0; i < 14; i++) { const h = (lo + hi) / 2; if (guideLen(a, d0, d1, T, h) > NECK_LEN * 1.01) hi = h; else lo = h; }
  guideLen(a, d0, d1, T, lo);
  out[0].copy(a);
  let g = 0;
  for (let j = 1; j <= NL.length; j++) {
    const p = out[j - 1], L = NL[j - 1];
    while (g < 24 && _g[g + 1].distanceTo(p) < L) g++;
    if (g >= 24) { _t3.subVectors(_g[24], _g[22]).normalize(); out[j].copy(p).addScaledVector(_t3, L); continue; }
    // chord intersection on this guide span
    const A = _g[g], B = _g[g + 1]; let s0 = 0, s1 = 1;
    for (let k = 0; k < 10; k++) { const s = (s0 + s1) / 2; if (_t3.lerpVectors(A, B, s).distanceTo(p) < L) s0 = s; else s1 = s; }
    out[j].lerpVectors(A, B, s1);
  }
  for (let it = 0; it < 4; it++) {
    out[NL.length].copy(T);
    for (let j = NL.length - 1; j > 0; j--) { _t3.subVectors(out[j], out[j + 1]).normalize(); out[j].copy(out[j + 1]).addScaledVector(_t3, NL[j]); }
    for (let j = 1; j <= NL.length; j++) { _t3.subVectors(out[j], out[j - 1]).normalize(); out[j].copy(out[j - 1]).addScaledVector(_t3, NL[j - 1]); }
  }
}

const D0 = new THREE.Vector3(-0.25, 1, -0.6).normalize(), D1 = new THREE.Vector3(0.2, 0.15, 1).normalize();

function makeSpine() { return { neck: Array.from({ length: NL.length + 1 }, () => new THREE.Vector3()), p: RAD.map(() => new THREE.Vector3()), q: RAD.map(() => new THREE.Quaternion()) }; }

/** c: control values for one frame. */
function layout(S, c) {
  const a = _an.copy(ANCHOR); a.x += c.bx; a.z += c.bz;
  // neck
  const T = _tg.copy(REST_T); T.x += c.bx + c.x; T.y += c.y; T.z += c.bz + c.z;
  const d0 = _d0.copy(D0); d0.z -= c.arch * 0.8; d0.x += c.bend; d0.normalize();
  const d1 = _d1.copy(D1); d1.y += c.reach - c.arch * 0.5; d1.x += c.x * 1.5; d1.normalize();
  if (c.down > 0) {
    // topple forward and to the -X side, away from the tail
    const k = c.down;
    _tf.set(a.x - 0.42, 0.1, a.z + 0.42);
    const y0 = T.y; T.lerp(_tf, Math.sqrt(k)); T.y = lerp(y0, _tf.y, k);
    d0.lerp(_f0, k).normalize(); d1.lerp(_f1, k).normalize();
  }
  solveNeck(S.neck, a, T, d0, d1);
  for (let j = 0; j <= NA; j++) {
    const i = NA - j, p = S.p[i].copy(S.neck[j]);
    p.x += c.wave * Math.sin(c.ph - j * 0.9) * (j / NA) * (1 - (j / NA) * 0.5);
  }
  // tail
  let th = c.turn0;
  for (let i = NA + 1; i < N; i++) {
    const j = i - NA - 1, u = j / (N - NA - 2);
    const rest = CURL[j] * (1 + c.curl), run = Math.sin(c.gait - j * 0.75) * (0.12 + 0.3 * u);
    th += lerp(rest, run, c.mv) + c.wag * Math.sin(c.ph * 1.0 - j * 0.7) * (0.1 + 0.25 * u);
    const L = GAP(i - 1, i), prev = S.p[i - 1];
    const lift = c.tail * smooth(0.45, 1, u) * 0.16 + c.ripple * Math.max(0, Math.sin(c.ph - i * 0.8)) * 0.03;
    const y = RAD[i] * 0.9 + lift, dy = clamp(y - prev.y, -L * 0.8, L * 0.8), hz = Math.sqrt(L * L - dy * dy);
    S.p[i].set(prev.x + Math.sin(th) * hz, prev.y + dy, prev.z - Math.cos(th) * hz);
  }
  // frames, transported outward from the anchor
  tangent(S, NA, _t1); aim(S.q[NA], _t1, _side.set(1, 0, 0).cross(_t1).lengthSq() > 1e-4 ? _side : _side.set(0, 1, 0));
  for (let i = NA - 1; i >= 0; i--) carry(S, i, i + 1);
  for (let i = NA + 1; i < N; i++) carry(S, i, i - 1);
}
const _an = new THREE.Vector3(), _tg = new THREE.Vector3(), _tf = new THREE.Vector3(), _d0 = new THREE.Vector3(), _d1 = new THREE.Vector3(), _side = new THREE.Vector3(), _tq = new THREE.Quaternion();
const _f0 = new THREE.Vector3(-0.2, 0.15, 1).normalize(), _f1 = new THREE.Vector3(-0.8, -0.05, 0.6).normalize();
function tangent(S, i, out) {
  const prev = i === 0 ? S.neck[NL.length] : S.p[i - 1], next = i === N - 1 ? S.p[i] : S.p[i + 1];
  return out.subVectors(prev, next).normalize();
}
function carry(S, i, from) {
  tangent(S, from, _t2); tangent(S, i, _t1);
  _tq.setFromUnitVectors(_t2, _t1); S.q[i].copy(S.q[from]).premultiply(_tq);
}

const CTRL = { x: 0, y: 0, z: 0, bx: 0, bz: 0, arch: 0, bend: 0, reach: 0, down: 0, wave: 0, ph: 0, turn0: 0, curl: 0, gait: 0, mv: 0, wag: 0, tail: 0, ripple: 0 };
const BIND = makeSpine(); layout(BIND, CTRL);

function build(S) {
  head(S);
  S.mouth({ at: H(0, -0.12, 0.2), n: [0, 0, 1], none: true });
  for (let i = 0; i < N; i++) {
    const c = A3(BIND.p[i]), r = RAD[i], name = 'seg' + i;
    S.bone(name, 'root', c);
    const w = 1 + ((i * 7) % 5 - 2) * 0.03;
    boulder(S, c, [r * 1.04 * w, r * 0.95, r * 1.02 / w], { q: BIND.q[i], seed: 11 + i * 5, bone: name, n: r > 0.07 ? 16 : 13, tris: Math.round(clamp(r * 11500, 480, 1400)), res: Math.max(0.003, r / 22), soft: 0.07 });
  }
}

// ---------- animation ----------
const SET = clipSet(
  ['x', 'y', 'z', 'bx', 'bz', 'arch', 'bend', 'reach', 'pitch', 'yaw', 'roll', 'curl', 'wag', 'tail', 'ripple', 'wave', 'jaw'],
  {},
  (clip) => {
    const wind = { z: -0.16, y: 0.04, arch: 0.8, reach: 0.3, pitch: -0.15, angry: 1, mouth: 0.3, curl: 0.15 };
    const strike = { z: 0.3, y: -0.16, bz: 0.06, arch: -0.6, reach: -0.3, pitch: 0.25, angry: 1, mouth: 1, curl: -0.2, tail: 0.5 };
    const follow = { ...strike, z: 0.26, y: -0.14, mouth: 0.2, pitch: 0.3 };
    const inhale = { z: -0.12, y: 0.08, arch: 0.6, reach: 0.5, pitch: -0.4, angry: 0.9, mouth: 0.3, glow: 0.4, curl: 0.1 };
    const roarOut = { z: 0.16, y: -0.04, arch: -0.3, pitch: -0.12, angry: 1, mouth: 1.25, shake: 0.8, glow: 0.4, ripple: 1, tail: 0.6 };
    const roar = { y: 0.1, z: -0.04, arch: 0.3, reach: 0.5, pitch: -0.45, angry: 1, mouth: 1.25, tail: 0.8, ripple: 0.6 };
    const low = { y: -0.3, z: -0.08, arch: 1, pitch: 0.4, curl: 0.3 };
    const hit = { z: -0.16, y: 0.02, x: 0.05, arch: 0.5, pitch: -0.45, yaw: 0.3, roll: 0.25, hurt: 1, mouth: 0.8, tail: 0.4 };
    const cheer = { y: 0.1, pitch: -0.35, reach: 0.4, happy: 1, mouth: 0.9, wag: 1.5, tail: 1, wave: 0.03 };
    const dip = { y: -0.08, arch: 0.5, pitch: 0.1, happy: 1, mouth: 0.5, wag: 1.5, tail: 0.4 };
    const block = { y: -0.14, z: -0.06, arch: 0.9, pitch: 0.35, curl: 0.25, angry: 0.9, blink: 0.3, glow: 0.2, jaw: -1 };
    const strain = { y: -0.12, z: -0.08, arch: 0.9, pitch: 0.25, curl: 0.2, angry: 1, glow: 0.5, shake: 0.5, ripple: 0.6 };
    const ko = { down: 1, blink: 1, mouth: 0.3, roll: 0.9, pitch: 0.1, curl: -0.15 };
    const sway = (s) => ({ x: 0.12 * s, bend: -0.5 * s, y: 0.05, yaw: -0.25 * s, roll: -0.2 * s, pitch: -0.15, angry: 0.7, mouth: 0.8, wag: 1.2, tail: 0.8 });
    return {
      battle: { y: -0.03, z: 0.03, arch: 0.3, pitch: 0.06, angry: 0.5, mouth: 0.12, tail: 0.2 },
      windup: wind, strike,
      clips: {
        intro: clip(1.4, [[0, { ...low, blink: 1 }], [0.12, { ...low, angry: 0.6 }], [0.4, { ...roar, y: 0.14 }, 'out'], [0.5, { ...roar, shake: 1 }], [0.8, { ...roar, shake: 0.3, yaw: 0.15 }], [1, {}]]),
        attack: clip(0.9, [[0, {}], [0.3, wind, 'out'], [0.38, { ...wind, z: -0.18 }], [0.5, strike, 'snap'], [0.58, { ...follow, shake: 0.6 }], [0.72, follow, 'out'], [1, {}]]),
        shoot: clip(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, roarOut, 'snap'], [0.78, { ...roarOut, z: 0.13, shake: 0.4 }], [1, {}]]),
        charge: clip(1.1, [[0, {}], [0.25, strain, 'out'], [0.82, { ...strain, y: -0.16, mouth: 0.4, glow: 1, shake: 1.2, ripple: 1 }], [1, {}]]),
        hit: clip(0.7, [[0, { ...hit, z: -0.08 }], [0.18, hit, 'out'], [0.55, { z: -0.03, y: -0.04, pitch: 0.15, yaw: -0.12, angry: 0.8, blink: 0.4 }], [1, {}]], { scaled: true }),
        faint: clip(1.2, [[0, hit], [0.22, { ...hit, hurt: 0.7, y: 0.06, pitch: -0.6 }, 'out'], [0.4, { down: 0.15, x: -0.06, blink: 0.6, pitch: 0.2, roll: 0.3, mouth: 0.3 }],
          [0.72, { ...ko, shake: 1 }, 'in'], [0.82, { ...ko, down: 0.94, shake: 0.3 }, 'out'], [0.92, ko, 'in2'], [1, ko]], { hold: true }),
        guard: clip(1.0, [[0, {}], [0.12, { y: 0.05, pitch: -0.15, angry: 0.6 }, 'out'], [0.26, { ...block, shake: 0.9 }, 'back'], [0.3, { ...block, shake: 0.4, sheen: 0.02 }], [0.7, { ...block, sheen: 1 }, 'lin'], [0.8, { ...block, sheen: 1 }], [1, {}]]),
        happy: clip(1.5, [[0, {}], [0.12, dip, 'out'], [0.3, { ...cheer, x: 0.08, roll: -0.2 }, 'out'], [0.46, dip, 'in2'], [0.64, { ...cheer, x: -0.08, roll: 0.2 }, 'out'], [0.8, dip, 'in2'], [1, {}]]),
        taunt: clip(1.3, [[0, {}], [0.22, sway(1), 'out'], [0.5, sway(-1)], [0.75, { ...sway(1), x: 0.06, z: 0.08, mouth: 1.1 }], [1, {}]]),
        hop: clip(0.5, [[0, {}], [0.25, { y: -0.06, arch: 0.4 }, 'out'], [0.55, { y: 0.08, pitch: -0.2, wide: 1, tail: 0.5 }, 'out'], [1, {}]]),
        look: clip(1.4, [[0, {}], [0.25, { yaw: 0.5, x: 0.05, pitch: 0.2, wide: 0.6 }], [0.65, { yaw: -0.5, x: -0.05, pitch: 0.2, wide: 0.6 }], [1, {}]]),
      },
      fast: {
        attack: clip(0.6, [[0, wind], [0.14, { ...wind, z: -0.1 }], [0.36, strike, 'snap'], [0.65, follow, 'out'], [1, {}]]),
        shoot: clip(0.9, [[0, inhale], [0.15, roarOut, 'snap'], [0.72, { ...roarOut, z: 0.13, shake: 0.4 }], [1, {}]]),
      },
      fidgets: [
        clip(3.2, [[0, {}], [0.22, { yaw: 0.7, x: 0.08, roll: -0.1 }], [0.45, { yaw: 0.7, x: 0.08, roll: -0.1 }], [0.7, { yaw: -0.6, x: -0.06, roll: 0.1 }], [0.86, { yaw: -0.6, x: -0.06 }], [1, {}]]),
        clip(2.6, [[0, {}], [0.3, { y: 0.1, pitch: -0.5, reach: 0.5, blink: 1, mouth: 1.1, arch: 0.2 }], [0.65, { y: 0.1, pitch: -0.5, reach: 0.5, blink: 1, mouth: 1.0, shake: 0.3 }], [1, {}]]),
        clip(2.4, [[0, {}], [0.2, { tail: 1.4, yaw: 0.4, pitch: 0.2 }], [0.35, { tail: 0, shake: 0.8, ripple: 1, yaw: 0.4, pitch: 0.25 }, 'in'], [0.55, { tail: 1.2, yaw: 0.3, pitch: 0.2 }, 'out'], [0.7, { tail: 0, shake: 0.8, ripple: 1 }, 'in'], [1, {}]]),
      ],
    };
  },
);

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
const SOCK_V = new THREE.Vector3(...SOCK).multiplyScalar(HK);

function attach(ctx) {
  const geo = ctx.mesh.geometry, H_ = hull(geo);
  bakeCurvature(geo, 60);
  eachVertex(geo, (i, b, p, X) => { X[i + 3] = b < 3 ? 128 : 40 + ((b * 97) % 7) * 29; });
  stoneSkin(ctx, 'onix', { form: 0.6, shadow: 0.45, sweep: [-0.3, 1.3] });
  const idx = (b) => ctx.bones.indexOf(b);
  const rig = { S: makeSpine(), c: { ...CTRL }, segs: [], gait: 0, ph: 0, run: 0,
    sx: new Spring(40, 7), sy: new Spring(40, 7), sz: new Spring(45, 7), sp: new Spring(50, 8) };
  for (let i = 0; i < N; i++) {
    const b = ctx.B['seg' + i], bind = b.userData.bind;
    rig.segs.push({ b, inv: BIND.q[i].clone().invert(), pts: H_[idx(b)].map((p) => p.clone().sub(bind)) });
  }
  const sk = ctx.B.skull, mw = ctx.B.maw;
  rig.headPts = [...H_[idx(sk)], ...H_[idx(mw)]].map((p) => p.clone().sub(sk.userData.bind));
  ctx.rig = rig;
  return { update: () => ctx.st.face() };
}

function pose(ctx) {
  if (!ctx.st) ctx.st = animator(ctx, SET, (st) => apply(ctx, st), { eyeY: 0.7 });
  ctx.st.update(ctx.dt);
}

function apply(ctx, st) {
  const { o, t, dt, bat } = st, R = ctx.rig, c = R.c, S = R.S;
  const dn = clamp(o.down, 0, 1), live = 1 - dn, calm = (1 - st.act * 0.7) * live;
  R.run = st.fresh ? st.mv : damp(R.run, st.mv, 3.5, dt);
  const mv = R.run;
  R.gait += dt * 6.5 * (0.4 + 0.6 * mv);
  R.ph += dt * (2.2 + o.wag * 5 + o.ripple * 8);
  const g = Math.sin(R.gait), br = Math.sin(t * 1.6);

  // the head's target trails on heavy springs
  const tx = o.x + Math.sin(t * 0.8) * 0.035 * calm + Math.sin(t * 1.7) * 0.03 * bat * calm + g * 0.03 * mv;
  const ty = o.y + br * 0.012 * calm - mv * 0.08 + Math.abs(g) * 0.025 * mv;
  const tz = o.z + Math.sin(t * 1.6 + 1) * 0.01 * calm + mv * 0.1 - st.wobble * 0.05;
  const lag = (s, v) => v + s.lag(v, dt, 0.06, st.fresh) * 0.6;
  c.x = lag(R.sx, tx); c.y = lag(R.sy, ty); c.z = lag(R.sz, tz);
  c.bx = o.bx; c.bz = o.bz; c.arch = o.arch - mv * 0.3; c.bend = o.bend + Math.sin(t * 0.8 - 1) * 0.15 * calm; c.reach = o.reach;
  c.down = dn; c.wave = o.wave + 0.012 * calm; c.ph = R.ph; c.curl = o.curl + Math.sin(t * 0.9) * 0.04 * live;
  c.gait = R.gait; c.mv = mv; c.wag = o.wag + 0.15 * live; c.tail = Math.max(0, o.tail); c.ripple = o.ripple;
  layout(S, c);

  const sh = o.shake * 0.004;
  for (let i = 0; i < N; i++) {
    const s = R.segs[i], b = s.b;
    b.position.copy(S.p[i]);
    if (sh) { b.position.x += Math.sin(t * 61 + i * 1.7) * sh; b.position.z += Math.sin(t * 53 + i * 2.3) * sh; }
    b.quaternion.copy(S.q[i]).multiply(s.inv);
    _m.makeRotationFromQuaternion(b.quaternion);
    const lo = b.position.y + lowY(s.pts, _m);
    if (lo < 0.002 || (i >= NA && c.tail + c.ripple < 0.01)) b.position.y += 0.002 - lo;
  }

  // head
  const sk = ctx.B.skull;
  const pitch = REST_PITCH + o.pitch + st.lookP * 0.7 + br * 0.03 * calm + R.sp.lag(c.y, dt, 0.1, st.fresh) * 2.5 + mv * 0.05;
  const yaw = o.yaw + st.lookY * 0.9 + st.glance * 0.35 - dn * 0.9;
  const roll = o.roll + Math.sin(t * 38) * 0.08 * st.wobble - g * 0.06 * mv;
  sk.quaternion.setFromEuler(_e.set(pitch, yaw, roll));
  sk.position.copy(S.neck[NL.length]).sub(_v.copy(SOCK_V).applyQuaternion(sk.quaternion));
  if (sh) { sk.position.x += Math.sin(t * 67) * sh; sk.position.y += Math.sin(t * 71) * sh * 0.7; }
  _m.makeRotationFromQuaternion(sk.quaternion);
  const lo = sk.position.y + lowY(R.headPts, _m) - 0.03 * clamp(o.mouth, 0, 1.3);
  if (lo < 0.003) sk.position.y += 0.003 - lo;
  const open = clamp(0.12 + o.mouth + o.jaw * 0.12 + Math.sin(t * 1.6) * 0.03 * live, 0, 1.3);
  ctx.B.maw.rotation.x = open * 0.42;
}

export default creature({
  id: 'onix', size: SIZE, height: 1.0, center: 0.5, radius: 0.42, mouthBone: 'skull',
  res: 0.003, tris: 3600, aoReach: 0.07, skinSoft: 0.006,
  base: { c: 0xa3a2a4, c2: 0x8a8890, lo: 0, hi: 0.9 },
  colors: { maw: 0x3b2630 },
  shiny: { base: { c: 0xc4c25a, c2: 0x8f9a3c } },
  line: 0x2a2834, ao: 0x9c96ac, glow: 0xffc070,
  shade: { ramp: 0.1, soft: 0.1, rim: 0.45, spec: 0, shade: 0xf0ecfa, amb: 1.15 },
  glslHead: ROCK_HEAD, glsl: rockTone(2.2, 0.8, 0.6) + 'col *= mix(vec3(.9,.9,.95), vec3(1.07,1.05,1.02), vAux.w);', glslFace: face,
  build, attach, anim: { plan: 'serpent', fall: 'none', pose },
});
