import * as THREE from 'three';
import { creature } from '../kit/index.js';
import { clamp, lerp, smooth, damp } from '../../../core.js';
import { A3, f, v3, ROCK_HEAD, rockEyes, stoneSkin, clipSet, animator, Spring, hull, lowY, aim } from '../families/onix.js';

// Onix: a chiseled stone serpent. Geometry is sculpted offline by tools/bake/onix.mjs; this file
// holds the shared landmarks, the shading and the spine rig that drives every clip.

const SIZE = 2.88;
const HC = [0, 0.92, 0.1]; // head origin in bind space; x stays 0 so the face mirrors
const HK = 0.9;
const H = (x, y, z) => [HC[0] + x * HK, HC[1] + y * HK, HC[2] + z * HK];

// Head-local frame shared with the offline sculpt in tools/bake/onix-head.mjs.
const HEAD = {
  HC, HK, EYE_L: [0.088, 0.0, 0.128], EN: [0.5, 0.32, 1], ES: 0.056,
  QUAD: [[-1.0, -0.05], [1.05, 0.72], [1.0, -0.42], [-0.72, -0.72]],
  CUT: [[0.35, -0.62], [1.0, -0.05]],
  lipY: (z) => -0.115 - z * 0.12,
  HINGE: [0, -0.1, -0.02],
};
const HINGE = H(...HEAD.HINGE), EYE = H(...HEAD.EYE_L);

function build(S) {
  S.bone('skull', 'root', HC);
  S.bone('maw', 'skull', HINGE);
  S.eyes({ at: [0, -50, 0], n: [0, 0, 1], w: 0.01, color: 0x1a1820, color2: 0x3a3644 });
  S.mouth({ at: H(0, -0.13, 0.2), n: [0, 0, 1], none: true });
  for (let i = 0; i < N; i++) S.bone('seg' + i, 'root', A3(BIND.p[i]));
}

const face = rockEyes({ at: EYE, n: HEAD.EN, s: HEAD.ES * HK, depth: 0.12, quad: HEAD.QUAD, cut: HEAD.CUT, pupil: [-0.25, -0.12], pr: [0.12, 0.3], round: 0.18, line: 0.085, blush: false, glint: 0.8, mood: -0.3, emote: 0.62, lift: 0.3 });

// vAux: x occlusion, y face mask, z curvature, w per-boulder tint. vP0: x mouth, y tongue.
const TONE = /* glsl */`{
  vec4 n = rkNoise(p*1.6);
  col *= mix(vec3(.96,.96,1.), vec3(1.04,1.03,1.0), smoothstep(.4,.6,n.r));
  col *= mix(vec3(.92,.92,.97), vec3(1.06,1.05,1.02), vAux.w);
  float cv = (vAux.z-.5)*2.;
  col *= 1. + smoothstep(.05,.7,cv)*.16*vec3(1.,.97,.92);
  col *= mix(vec3(1.), vec3(.62,.6,.72), smoothstep(.05,.7,-cv));
  gMouth = cLayer(vP0.x); gIn = gMouth;
  vec3 h = (p - ${v3(HC)})/${f(HK)};
  float deep = smoothstep(-.03,.2,h.z);
  vec3 mc = mix(uPal[1]*.3, uPal[1]*1.15, deep);
  mc = mix(mc, uPal[2]*mix(.4,1.,deep), cLayer(vP0.y));
  col = mix(col, mc, gMouth);
}`;

// ---------- spine ----------
// Segment 0 sits behind the head; segment NA anchors the neck on the ground; the rest trail as the tail.
const RAD = [0.122, 0.142, 0.15, 0.146, 0.136, 0.124, 0.112, 0.101, 0.091, 0.082, 0.073, 0.065, 0.057, 0.05, 0.043, 0.037];
const N = RAD.length, NA = 5;
const GAP = (i, j) => (RAD[i] + RAD[j]) * 0.74;
const SOCK = [0, 0.01, -0.12]; // where the neck enters the skull, head-local
const SOCK_D = 0.075;
const RISE = 0.11; // the anchor rides above the ground so the body curves smoothly into the tail
const ANCHOR = new THREE.Vector3(-0.23, RAD[NA] * 0.9 + RISE, -0.3);
const REST_T = new THREE.Vector3(0.15, 0.92, 0.0); // neck socket at rest
const REST_PITCH = 0.14;

// neck chain lengths from the anchor upward
const NL = []; for (let i = NA; i > 0; i--) NL.push(GAP(i, i - 1)); NL.push(SOCK_D);
const NECK_LEN = NL.reduce((a, b) => a + b, 0);
// tail turn per joint at rest (radians), curling out to the +X side
const CURL = [0.0, 0.2, 0.36, 0.44, 0.44, 0.36, 0.15, -0.2, -0.45, -0.5];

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
  const T = _t4.subVectors(target, a); const dist = T.length(), max = NECK_LEN * 0.93, min = NECK_LEN * 0.58;
  if (dist > max) T.multiplyScalar(max / dist); else if (dist < min) T.multiplyScalar(min / Math.max(dist, 1e-4));
  T.add(a);
  let lo = 0.05, hi = 0.9;
  for (let i = 0; i < 14; i++) { const h = (lo + hi) / 2; if (guideLen(a, d0, d1, T, h) > NECK_LEN * 1.03) hi = h; else lo = h; }
  const total = guideLen(a, d0, d1, T, (lo + hi) / 2);
  // Walk the guide by arc length, which stays continuous however the curve bends.
  out[0].copy(a);
  let g = 0, acc = 0, seg = _g[0].distanceTo(_g[1]), want = 0;
  for (let j = 1; j <= NL.length; j++) {
    want += (NL[j - 1] / NECK_LEN) * total;
    while (g < 23 && acc + seg < want) { acc += seg; g++; seg = _g[g].distanceTo(_g[g + 1]); }
    out[j].lerpVectors(_g[g], _g[g + 1], clamp((want - acc) / Math.max(seg, 1e-6), 0, 1));
  }
  out[NL.length].copy(T);
  // Restore exact link lengths with both ends pinned.
  for (let it = 0; it < 10; it++) {
    for (let j = NL.length - 1; j > 0; j--) { _t3.subVectors(out[j], out[j + 1]).normalize(); out[j].copy(out[j + 1]).addScaledVector(_t3, NL[j]); }
    for (let j = 1; j < NL.length; j++) { _t3.subVectors(out[j], out[j - 1]).normalize(); out[j].copy(out[j - 1]).addScaledVector(_t3, NL[j - 1]); }
  }
  // The socket link is short; keep it pointing along the neck.
  _t3.subVectors(out[NL.length], out[NL.length - 1]).normalize();
  out[NL.length].copy(out[NL.length - 1]).addScaledVector(_t3, NL[NL.length - 1]);
}

const D0 = new THREE.Vector3(-0.9, 1, 0.1).normalize(), D1 = new THREE.Vector3(0.55, 0.2, 1).normalize();
// Link directions of the fallen neck, from the anchor up: it sprawls forward and to the -X side.
const FALLEN = [[-0.75, -0.25, 0.55], [-0.55, -0.1, 0.85], [-0.15, 0, 1], [0.3, -0.05, 1], [0.6, -0.1, 0.8], [0.65, -0.1, 0.75]].map((d) => new THREE.Vector3(...d).normalize());

function makeSpine() { return { neck: Array.from({ length: NL.length + 1 }, () => new THREE.Vector3()), p: RAD.map(() => new THREE.Vector3()), q: RAD.map(() => new THREE.Quaternion()) }; }
const _dirs = NL.map(() => new THREE.Vector3());

/** c: control values for one frame. */
function layout(S, c) {
  const a = _an.copy(ANCHOR); a.x += c.bx; a.z += c.bz;
  // neck
  const T = _tg.copy(REST_T); T.x += c.bx + c.x; T.y += c.y; T.z += c.bz + c.z;
  const d0 = _d0.copy(D0); d0.z -= c.arch * 0.6; d0.x += c.bend; d0.normalize();
  const d1 = _d1.copy(D1); d1.y += c.reach - c.arch * 0.5; d1.x += clamp(c.x, -0.2, 0.2) * 1.2; d1.normalize();
  solveNeck(S.neck, a, T, d0, d1);
  if (c.down > 0) {
    // topple link by link, the upper links trailing slightly, so the chain never folds
    for (let j = 0; j < NL.length; j++) _dirs[j].subVectors(S.neck[j + 1], S.neck[j]).normalize();
    for (let j = 0; j < NL.length; j++) {
      const k = clamp(c.down * 1.25 - (j / NL.length) * 0.25, 0, 1);
      _tq.setFromUnitVectors(_dirs[j], FALLEN[j]); _tq.slerp(_qid, 1 - k);
      S.neck[j + 1].copy(S.neck[j]).addScaledVector(_dirs[j].applyQuaternion(_tq), NL[j]);
    }
  }
  for (let j = 0; j <= NA; j++) {
    const i = NA - j, p = S.p[i].copy(S.neck[j]);
    p.x += c.wave * Math.sin(c.ph - j * 0.9) * (j / NA) * (1 - (j / NA) * 0.5);
  }
  // tail leaves the anchor continuing the neck's sweep
  let th = 1.5 * (1 - c.mv * 0.75) + c.down * 0.3;
  for (let i = NA + 1; i < N; i++) {
    const j = i - NA - 1, u = j / (N - NA - 2);
    const rest = CURL[j] * (1 + c.curl), run = 0.06 + Math.sin(c.gait - j * 0.75) * (0.12 + 0.3 * u);
    th += lerp(rest, run, c.mv) + c.wag * Math.sin(c.ph - j * 0.7) * (0.05 + 0.15 * u);
    const L = GAP(i - 1, i), prev = S.p[i - 1];
    const lift = c.tail * smooth(0.45, 1, u) * 0.16 + c.ripple * Math.max(0, Math.sin(c.ph - i * 0.8)) * 0.03;
    const y = RAD[i] * 1.0 + lift + (j === 0 ? RISE * 0.4 : j === 1 ? RISE * 0.1 : 0), dy = clamp(y - prev.y, -L * 0.8, L * 0.8), hz = Math.sqrt(L * L - dy * dy);
    S.p[i].set(prev.x + Math.sin(th) * hz, prev.y + dy, prev.z - Math.cos(th) * hz);
  }
  // frames, transported outward from the anchor
  tangent(S, NA, _t1); aim(S.q[NA], _t1, _side.set(0, 1, -0.6).normalize());
  for (let i = NA - 1; i >= 0; i--) carry(S, i, i + 1);
  for (let i = NA + 1; i < N; i++) carry(S, i, i - 1);
}
const _an = new THREE.Vector3(), _tg = new THREE.Vector3(), _d0 = new THREE.Vector3(), _d1 = new THREE.Vector3(), _side = new THREE.Vector3(), _tq = new THREE.Quaternion(), _qid = new THREE.Quaternion();
function tangent(S, i, out) {
  const prev = i === 0 ? S.neck[NL.length] : S.p[i - 1], next = i === N - 1 ? S.p[i] : S.p[i + 1];
  return out.subVectors(prev, next).normalize();
}
function carry(S, i, from) {
  tangent(S, from, _t2); tangent(S, i, _t1);
  _tq.setFromUnitVectors(_t2, _t1); S.q[i].copy(S.q[from]).premultiply(_tq);
}

const CTRL = { x: 0, y: 0, z: 0, bx: 0, bz: 0, arch: 0, bend: 0, reach: 0, down: 0, wave: 0, ph: 0, curl: 0, gait: 0, mv: 0, wag: 0, tail: 0, ripple: 0 };
const BIND = makeSpine(); layout(BIND, CTRL);

// ---------- animation ----------
const SET = clipSet(
  ['x', 'y', 'z', 'bz', 'arch', 'bend', 'reach', 'pitch', 'yaw', 'roll', 'curl', 'wag', 'tail', 'ripple', 'wave', 'jaw', 'nod'],
  {},
  (clip) => {
    const wind = { z: -0.22, y: 0.08, x: -0.04, arch: 0.9, reach: 0.5, pitch: -0.22, angry: 1, mouth: 0.3, curl: 0.2, tail: 0.3 };
    const strike = { z: 0.36, y: -0.2, bz: 0.1, arch: -0.7, reach: -0.3, pitch: 0.02, angry: 1, mouth: 1, curl: -0.25, tail: 0.8 };
    const follow = { ...strike, z: 0.32, y: -0.2, mouth: 0, jaw: -1, pitch: 0.16, tail: 0.2 };
    const inhale = { z: -0.16, y: 0.1, arch: 0.8, reach: 0.6, pitch: -0.42, angry: 0.9, mouth: 0.3, glow: 0.4, curl: 0.15, tail: 0.5 };
    const roarOut = { z: 0.2, y: -0.06, arch: -0.4, pitch: -0.14, angry: 1, mouth: 1.2, shake: 0.8, glow: 0.4, ripple: 1, tail: 0.8, curl: -0.15 };
    const roar = { y: 0.08, z: -0.02, arch: 0.4, reach: 0.5, pitch: -0.3, angry: 1, mouth: 1.1, tail: 1, ripple: 0.6, curl: -0.1 };
    const low = { y: -0.24, z: 0.0, arch: 0.7, pitch: 0.4, curl: 0.3, jaw: -1 };
    const hit = { z: -0.2, y: 0.04, x: 0.06, arch: 0.6, pitch: -0.5, yaw: 0.35, roll: 0.28, hurt: 1, mouth: 0.8, tail: 0.7, curl: -0.15 };
    const cheer = { y: 0.12, pitch: -0.35, reach: 0.5, happy: 1, mouth: 0.9, wag: 1.5, tail: 1.2, wave: 0.04 };
    const dip = { y: -0.1, arch: 0.6, pitch: 0.15, happy: 1, mouth: 0.5, wag: 1.5, tail: 0.2 };
    const block = { y: -0.16, z: -0.04, arch: 0.9, pitch: 0.3, curl: 0.35, angry: 0.9, blink: 0.3, glow: 0.2, jaw: -1 };
    const strain = { y: -0.12, z: -0.08, arch: 0.9, pitch: 0.18, curl: 0.3, angry: 1, glow: 0.5, shake: 0.5, ripple: 0.6, jaw: -0.6 };
    const ko = { down: 1, blink: 1, mouth: 0.25, roll: -0.45, pitch: -0.15, curl: -0.2 };
    const sway = (s) => ({ x: 0.16 * s, bend: -0.6 * s, y: 0.04, yaw: -0.3 * s, roll: -0.25 * s, pitch: -0.12, angry: 0.7, mouth: 0.7, wag: 1.4, tail: 1.1 });
    return {
      battle: { y: -0.04, z: 0.04, arch: 0.35, pitch: 0.06, angry: 0.5, mouth: 0.12, tail: 0.25 },
      windup: wind, strike,
      clips: {
        intro: clip(1.4, [[0, { ...low, blink: 1 }], [0.12, { ...low, angry: 0.6 }], [0.4, { ...roar, y: 0.12 }, 'out'], [0.5, { ...roar, shake: 1 }], [0.8, { ...roar, shake: 0.3, yaw: 0.15 }], [1, {}]]),
        attack: clip(0.9, [[0, {}], [0.26, wind, 'out'], [0.31, { ...wind, z: -0.21 }], [0.5, strike, 'swing'], [0.58, { ...follow, shake: 0.7 }], [0.72, follow, 'out'], [1, {}]]),
        shoot: clip(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, roarOut, 'snap'], [0.78, { ...roarOut, z: 0.16, shake: 0.4 }], [1, {}]]),
        charge: clip(1.1, [[0, {}], [0.25, strain, 'out'], [0.82, { ...strain, y: -0.16, mouth: 0.45, glow: 1, shake: 1.2, ripple: 1, tail: 0.6, sheen: 1 }, 'lin'], [1, { sheen: 1 }]]),
        hit: clip(0.7, [[0, { ...hit, z: -0.1 }], [0.18, hit, 'out'], [0.55, { z: -0.04, y: -0.05, pitch: 0.15, yaw: -0.15, angry: 0.8, blink: 0.4 }], [1, {}]], { scaled: true }),
        faint: clip(1.2, [[0, hit], [0.22, { ...hit, hurt: 0.7, y: 0.06, pitch: -0.6 }, 'out'], [0.4, { down: 0.12, x: -0.06, y: -0.04, blink: 0.6, pitch: 0.2, roll: -0.15, mouth: 0.3 }],
          [0.72, { ...ko, shake: 1 }, 'in'], [0.82, { ...ko, down: 0.95, shake: 0.3 }, 'out'], [0.92, ko, 'in2'], [1, ko]], { hold: true }),
        guard: clip(1.0, [[0, {}], [0.12, { y: 0.06, pitch: -0.2, angry: 0.6 }, 'out'], [0.3, { ...block, shake: 0.9 }, 'out'], [0.34, { ...block, shake: 0.4, sheen: 0.02 }], [0.72, { ...block, sheen: 1 }, 'lin'], [0.8, { ...block, sheen: 1 }], [1, { sheen: 1 }]]),
        happy: clip(1.5, [[0, {}], [0.12, dip, 'out'], [0.3, { ...cheer, x: 0.1, roll: -0.22 }, 'out'], [0.46, dip, 'in2'], [0.64, { ...cheer, x: -0.1, roll: 0.22 }, 'out'], [0.8, dip, 'in2'], [1, {}]]),
        taunt: clip(1.3, [[0, {}], [0.22, sway(1), 'out'], [0.5, sway(-1)], [0.75, { ...sway(1), x: 0.06, z: 0.12, y: -0.04, mouth: 1.1 }], [1, {}]]),
        hop: clip(0.5, [[0, {}], [0.25, { y: -0.08, arch: 0.5 }, 'out'], [0.55, { y: 0.1, pitch: -0.25, wide: 1, tail: 0.8 }, 'out'], [1, {}]]),
        look: clip(1.4, [[0, {}], [0.25, { yaw: 0.5, x: 0.06, pitch: 0.2, wide: 0.6 }], [0.65, { yaw: -0.5, x: -0.06, pitch: 0.2, wide: 0.6 }], [1, {}]]),
      },
      fast: {
        attack: clip(0.6, [[0, wind], [0.14, { ...wind, z: -0.12 }], [0.36, strike, 'snap'], [0.48, { ...follow, shake: 0.6 }], [0.68, follow, 'out'], [1, {}]]),
        shoot: clip(0.9, [[0, inhale], [0.15, roarOut, 'snap'], [0.72, { ...roarOut, z: 0.16, shake: 0.4 }], [1, {}]]),
      },
      fidgets: [
        clip(3.2, [[0, {}], [0.22, { yaw: 0.7, x: 0.08, roll: -0.1 }], [0.45, { yaw: 0.7, x: 0.08, roll: -0.1 }], [0.7, { yaw: -0.6, x: -0.06, roll: 0.1 }], [0.86, { yaw: -0.6, x: -0.06 }], [1, {}]]),
        clip(2.6, [[0, {}], [0.3, { y: 0.1, pitch: -0.5, reach: 0.5, blink: 1, mouth: 1.1, arch: 0.2 }], [0.65, { y: 0.1, pitch: -0.5, reach: 0.5, blink: 1, mouth: 1.0, shake: 0.3 }], [1, {}]]),
        clip(2.4, [[0, {}], [0.2, { tail: 1.6, yaw: 0.4, pitch: 0.2 }], [0.35, { tail: 0, shake: 0.8, ripple: 1, yaw: 0.4, pitch: 0.25 }, 'in'], [0.55, { tail: 1.4, yaw: 0.3, pitch: 0.2 }, 'out'], [0.7, { tail: 0, shake: 0.8, ripple: 1 }, 'in'], [1, {}]]),
        // lowers its head to sniff along the ground
        clip(3.0, [[0, {}], [0.25, { y: -0.22, z: 0.12, pitch: 0.3, arch: 0.2, nod: 1 }], [0.5, { y: -0.22, z: 0.12, x: 0.1, yaw: 0.3, pitch: 0.3, arch: 0.2, nod: 1 }], [0.75, { y: -0.2, z: 0.1, x: -0.06, yaw: -0.25, pitch: 0.28, arch: 0.2, nod: 1 }], [1, {}]]),
      ],
    };
  },
);

const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3();
const FLOOR = 0.006;
const SOCK_V = new THREE.Vector3(...SOCK).multiplyScalar(HK);

function attach(ctx) {
  const geo = ctx.mesh.geometry, H_ = hull(geo);
  stoneSkin(ctx, 'onix', { form: 0.7, shadow: 0.5, sky: 0.14, model: 0.22, sweep: [-0.3, 1.4] });
  ctx.mesh.boundingSphere.radius *= 1.3; // the tail trails further while moving
  const idx = (b) => ctx.bones.indexOf(b);
  const rig = { S: makeSpine(), c: { ...CTRL }, segs: [], gait: 0, ph: 0, run: 0,
    sx: new Spring(40, 7), sy: new Spring(40, 7), sz: new Spring(45, 7), sp: new Spring(50, 8), sc: new Spring(30, 8), st: new Spring(50, 8) };
  for (let i = 0; i < N; i++) {
    const b = ctx.B['seg' + i], bind = b.userData.bind;
    rig.segs.push({ b, inv: BIND.q[i].clone().invert(), pts: H_[idx(b)].map((p) => p.clone().sub(bind)) });
  }
  const sk = ctx.B.skull, mw = ctx.B.maw;
  rig.headPts = H_[idx(sk)].map((p) => p.clone().sub(sk.userData.bind));
  rig.jawPts = H_[idx(mw)].map((p) => p.clone().sub(mw.userData.bind));
  ctx.rig = rig;
  return { update: () => ctx.st.face() };
}

function pose(ctx) {
  if (!ctx.st) ctx.st = animator(ctx, SET, (st) => apply(ctx, st), { eyeY: 0.9 });
  ctx.st.update(ctx.dt);
}

function apply(ctx, st) {
  const { o, t, dt, bat } = st, R = ctx.rig, c = R.c, S = R.S;
  const dn = clamp(o.down, 0, 1), live = 1 - dn, calm = (1 - st.act * 0.7) * live;
  // A battle dash sets `move` too; keep the coil then so the tail does not whip out behind.
  const want = st.mv * (1 - bat * 0.75);
  R.run = st.fresh ? want : damp(R.run, want, 3, dt);
  const mv = R.run;
  R.gait += dt * 6 * (0.4 + 0.6 * mv);
  R.ph += dt * (2.2 + o.wag * 5 + o.ripple * 8);
  const g = Math.sin(R.gait), br = Math.sin(t * 1.6);

  // the head's target trails on heavy springs
  const tx = o.x + Math.sin(t * 0.8) * 0.04 * calm + Math.sin(t * 1.7) * 0.035 * bat * calm + g * 0.03 * mv - mv * 0.08;
  const ty = o.y + br * 0.014 * calm - mv * 0.1 + Math.abs(g) * 0.025 * mv;
  const tz = o.z + Math.sin(t * 1.6 + 1) * 0.01 * calm + mv * 0.22 - st.wobble * 0.05;
  const lag = (s, v) => v + s.lag(v, dt, 0.06, st.fresh) * 0.6;
  c.x = lag(R.sx, tx); c.y = lag(R.sy, ty); c.z = lag(R.sz, tz);
  c.bx = mv * 0.16; c.bz = o.bz + mv * 0.12; c.arch = o.arch - mv * 0.3; c.bend = o.bend + Math.sin(t * 0.8 - 1) * 0.15 * calm + mv * 0.3; c.reach = o.reach;
  c.down = dn; c.wave = (o.wave + 0.012 * calm) * live; c.ph = R.ph;
  // the heavy tail answers a beat late
  c.curl = (st.fresh ? R.sc.reset(o.curl) : R.sc.step(o.curl, dt)) + Math.sin(t * 0.9) * 0.04 * live;
  c.gait = R.gait; c.mv = mv; c.wag = o.wag + 0.15 * live;
  c.tail = Math.max(0, st.fresh ? R.st.reset(o.tail) : R.st.step(o.tail, dt)); c.ripple = o.ripple;
  layout(S, c);

  const sh = o.shake * 0.004;
  for (let i = 0; i < N; i++) {
    const s = R.segs[i], b = s.b;
    b.position.copy(S.p[i]);
    if (sh) { b.position.x += Math.sin(t * 61 + i * 1.7) * sh; b.position.z += Math.sin(t * 53 + i * 2.3) * sh; }
    b.quaternion.copy(S.q[i]).multiply(s.inv);
    _m.makeRotationFromQuaternion(b.quaternion);
    const lo = b.position.y + lowY(s.pts, _m);
    if (lo < FLOOR || (i > NA + 1 && c.tail + c.ripple < 0.01)) b.position.y += FLOOR - lo;
  }

  // head
  const sk = ctx.B.skull;
  const nod = Math.sin(t * 11) * 0.05 * o.nod;
  const pitch = REST_PITCH + o.pitch + nod + st.lookP * 0.7 + br * 0.03 * calm + R.sp.lag(c.y, dt, 0.1, st.fresh) * 2.5 + mv * 0.05;
  const yaw = o.yaw + st.lookY * 0.9 + st.glance * 0.35 + dn * 0.6 + 0.08 * live;
  const roll = o.roll + Math.sin(t * 38) * 0.08 * st.wobble - g * 0.06 * mv;
  sk.quaternion.setFromEuler(_e.set(pitch, yaw, roll));
  sk.position.copy(S.neck[NL.length]).sub(_v.copy(SOCK_V).applyQuaternion(sk.quaternion));
  if (sh) { sk.position.x += Math.sin(t * 67) * sh; sk.position.y += Math.sin(t * 71) * sh * 0.7; }
  const open = clamp(0.2 + o.mouth + o.jaw * 0.2 + Math.sin(t * 1.6) * 0.03 * live, 0, 1.25), mw = ctx.B.maw;
  mw.rotation.x = open * 0.32;
  _m.makeRotationFromQuaternion(sk.quaternion);
  let lo = lowY(R.headPts, _m);
  _m.multiply(_m2.makeRotationX(mw.rotation.x).setPosition(mw.position));
  lo = Math.min(lo, lowY(R.jawPts, _m)) + sk.position.y;
  if (lo < FLOOR) sk.position.y += FLOOR - lo;
}

const mod = creature({
  id: 'onix', size: SIZE, height: 1.25, center: 0.62, radius: 0.5, mouthBone: 'skull',
  base: { c: 0xa8a5a1, c2: 0x8a888c, lo: 0, hi: 0.95 },
  colors: { maw: 0x3a2a33, tongue: 0x6e424c },
  shiny: { base: { c: 0xbcc45a, c2: 0x849a3a } },
  line: 0x2a2834, ao: 0x7e7a90, glow: 0xffc070,
  shade: { ramp: 0.12, soft: 0.14, rim: 0.4, spec: 0, shade: 0xf0ecf8, amb: 1.0 },
  glslHead: ROCK_HEAD, glsl: TONE, glslFace: face,
  build, bake: { head: HEAD, spine: { rad: RAD, p: BIND.p, q: BIND.q, bulk: 1.1 } }, attach, anim: { plan: 'serpent', fall: 'none', pose },
});
// Baked by tools/bake/onix.mjs; hiding `sculpt` keeps the kit's SDF baker from overwriting it.
const { sculpt, ...rest } = mod;
export default { ...rest, rig: sculpt };
