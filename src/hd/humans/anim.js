import * as THREE from 'three';
import { BONES, B } from './rig.js';
import { U } from '../shared.js';
import { CLIPS, ALIASES, STANCES, GRIPS, chatter } from './clips.js';
import { makeJumpLayer } from './jump.js';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const TAU = Math.PI * 2;
const P = (n) => BONES[B[n]].pos;
const L1 = P('thighL')[1] - P('shinL')[1], L2 = P('shinL')[1] - P('footL')[1], LEG = L1 + L2;
const ANK = P('footL')[1], HIPY = P('hips')[1], THY = P('thighL')[1], LX = P('thighL')[0];
const A1 = P('armL')[1] - P('foreL')[1], A2 = P('foreL')[1] - P('handL')[1];
const TOE = 0.11, HEEL = 0.05;

const Y = new THREE.Vector3(0, 1, 0);
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _f = new THREE.Vector3();
const eul = (q, x, y, z, o = 'YXZ') => q.setFromEuler(_e.set(x, y, z, o));

// Gait table: speed -> cycle length, duty, lift, lean, bob, arm swing, elbow
const GAIT = [
  // v    S     duty  lift  lean  bob    swing elbow drop
  [0.0, 0.70, 0.64, 0.05, 0.00, 0.010, 0.15, 0.15, 0.008],
  [0.8, 0.82, 0.62, 0.06, 0.03, 0.014, 0.28, 0.20, 0.012],
  [1.5, 1.15, 0.58, 0.08, 0.05, 0.020, 0.42, 0.30, 0.022],
  [2.4, 1.60, 0.44, 0.12, 0.09, 0.026, 0.55, 0.80, 0.035],
  [3.5, 2.15, 0.31, 0.19, 0.13, 0.034, 0.70, 1.30, 0.042],
  [6.0, 3.20, 0.205, 0.28, 0.20, 0.040, 0.95, 1.45, 0.048],
  [11.0, 4.70, 0.145, 0.38, 0.36, 0.042, 1.30, 1.50, 0.065],
  [16, 5.8, 0.12, 0.40, 0.40, 0.042, 1.35, 1.50, 0.07],
];
// Run swing path: k, along (0 = toe-off, 1 = strike), height, pitch
const RSW = [[0, 0, 0, 0.9], [0.14, -0.22, 0.45, 1.3], [0.34, -0.05, 1.0, 1.35], [0.55, 0.5, 0.85, 0.8], [0.78, 1.12, 0.5, 0.15], [0.9, 1.14, 0.22, -0.05], [1, 1, 0, -0.08]];
function cr(keys, t, out) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const p0 = keys[Math.max(0, i - 1)], p1 = keys[i], p2 = keys[i + 1], p3 = keys[Math.min(keys.length - 1, i + 2)];
  const h = p2[0] - p1[0], k = clamp((t - p1[0]) / h), k2 = k * k, k3 = k2 * k;
  for (let j = 1; j < p1.length; j++) {
    const m1 = ((p2[j] - p0[j]) / (p2[0] - p0[0])) * h, m2 = ((p3[j] - p1[j]) / (p3[0] - p1[0])) * h;
    out[j - 1] = (2 * k3 - 3 * k2 + 1) * p1[j] + (k3 - 2 * k2 + k) * m1 + (-2 * k3 + 3 * k2) * p2[j] + (k3 - k2) * m2;
  }
  return out;
}
const _sw = [0, 0, 0];
function gait(v, o) {
  let i = 0; while (i < GAIT.length - 2 && v > GAIT[i + 1][0]) i++;
  const a = GAIT[i], b = GAIT[i + 1], t = clamp((v - a[0]) / (b[0] - a[0]));
  for (let k = 1; k < 9; k++) o[k] = lerp(a[k], b[k], t);
  return o;
}

// Arm pose in a mirrored frame (x = outward). Upper direction u, fore direction f, palm normal p.
const armPose = () => ({ u: new THREE.Vector3(0.15, -1, 0), f: new THREE.Vector3(0.1, -1, 0.2), p: new THREE.Vector3(-1, 0, 0), grip: 0.3, point: 0, clav: 0, clavF: 0 });
function setArm(A, u, f, p, grip = 0.3, point = 0, clav = 0, clavF = 0) { A.u.set(u[0], u[1], u[2]).normalize(); A.f.set(f[0], f[1], f[2]).normalize(); A.p.set(p[0], p[1], p[2]).normalize(); A.grip = grip; A.point = point; A.clav = clav; A.clavF = clavF; return A; }
function mixArm(A, Bp, t) { if (t <= 0) return; A.u.lerp(Bp.u, t).normalize(); A.f.lerp(Bp.f, t).normalize(); A.p.lerp(Bp.p, t); if (A.p.lengthSq() < 1e-4) A.p.copy(Bp.p); A.p.normalize(); A.grip = lerp(A.grip, Bp.grip, t); A.point = lerp(A.point, Bp.point, t); A.clav = lerp(A.clav, Bp.clav, t); A.clavF = lerp(A.clavF, Bp.clavF, t); }
// swing forward (rad), abduction, elbow bend, inward
function fkArm(A, sw, ab, el, inw = 0, grip = 0.3) {
  const ca = Math.cos(ab);
  A.u.set(Math.sin(ab), -Math.cos(sw) * ca, Math.sin(sw) * ca).normalize();
  const s2 = sw + el;
  A.f.set(Math.sin(ab) * 0.6 - inw, -Math.cos(s2), Math.sin(s2)).normalize();
  A.p.set(-1, 0, -0.15).normalize(); A.grip = grip; A.point = 0; A.clav = 0; A.clavF = sw * 0.08;
  return A;
}
// Solve an arm toward a wrist target given relative to the shoulder (mirrored frame).
function ikArm(A, tx, ty, tz, px, py, pz, palm, grip = 0.3, point = 0) {
  _a.set(tx, ty, tz); let d = _a.length(); d = clamp(d, 0.08, (A1 + A2) * 0.995); _a.normalize();
  const along = (A1 * A1 - A2 * A2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, A1 * A1 - along * along));
  _b.set(px, py, pz); _b.addScaledVector(_a, -_b.dot(_a)).normalize();
  _c.copy(_a).multiplyScalar(along).addScaledVector(_b, h);
  A.u.copy(_c).normalize(); A.f.copy(_a).multiplyScalar(d).sub(_c).normalize();
  A.p.set(palm[0], palm[1], palm[2]).normalize(); A.grip = grip; A.point = point; A.clav = 0; A.clavF = 0;
  return A;
}

// Orientation taking the rest limb (pointing -Y, bending toward `restBend`) onto dir/bend.
function limbQ(out, dir, bend, restSign) {
  // build basis: y axis = -dir ; z axis = bend*restSign
  _d.copy(dir).negate();
  _f.copy(bend).multiplyScalar(restSign); _f.addScaledVector(_d, -_f.dot(_d));
  if (_f.lengthSq() < 1e-6) _f.set(0, 0, 1).addScaledVector(_d, -_d.z);
  _f.normalize();
  const xx = _c.crossVectors(_d, _f);
  _m.makeBasis(xx, _d, _f);
  return out.setFromRotationMatrix(_m);
}

class Spring {
  constructor(k, c) { this.k = k; this.c = c; this.x = new THREE.Vector3(); this.v = new THREE.Vector3(); }
  step(tx, ty, tz, dt, lim) {
    const n = Math.ceil(dt / 0.012); if (!n) return this.x; const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v.x += ((tx - this.x.x) * this.k - this.v.x * this.c) * h; this.v.y += ((ty - this.x.y) * this.k - this.v.y * this.c) * h; this.v.z += ((tz - this.x.z) * this.k - this.v.z * this.c) * h;
      this.x.addScaledVector(this.v, h);
    }
    if (this.x.length() > lim) this.x.setLength(lim);
    return this.x;
  }
}

// keyframe track: [[t, ...vals]]
function track(keys, t, out) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1]; let k = clamp((t - a[0]) / (b[0] - a[0])); k = k * k * (3 - 2 * k);
  for (let j = 1; j < a.length; j++) out[j - 1] = lerp(a[j], b[j], k);
  return out;
}
// twist, lean, crouch, step, hand x,y,z (rel shoulder), pole x,y,z, grip, offArm
const THROW = [
  [0.00, 0.0, 0.0, 0.0, 0.0, 0.08, -0.40, 0.05, 0.3, 0, -1, 0.5, 0],
  [0.30, -0.8, -0.12, 0.04, 0.6, 0.24, 0.2, -0.14, 1, -0.8, -0.3, 0.8, 1],
  [0.40, -0.9, -0.14, 0.05, 0.9, 0.22, 0.24, -0.18, 1, -0.8, -0.4, 0.8, 1],
  [0.52, 0.55, 0.28, 0.06, 1.0, 0.05, 0.22, 0.38, 0.8, -0.5, 0, 0.1, 0.3],
  [0.66, 0.8, 0.36, 0.07, 1.0, -0.22, -0.22, 0.26, 0.8, -0.3, 0.2, 0.2, 0],
  [1.00, 0.0, 0.0, 0.0, 0.0, 0.08, -0.40, 0.05, 0.3, 0, -1, 0.3, 0],
];
const DUR = { throw: 0.9, wave: 1.8, cheer: 1.6, point: 1.3 };
for (const n in CLIPS) DUR[n] = CLIPS[n].dur;
export const ANIMATIONS = Object.keys(DUR);
const POSE_KEYS = ['hx', 'hy', 'hz', 'hipYaw', 'hipRoll', 'hipPitch', 'chYaw', 'chPitch', 'chRoll', 'hdPitch', 'hdYaw', 'hdRoll', 'mouth', 'happy', 'brow', 'smile', 'wide', 'squeeze', 'gloom', 'shut', 'focus', 'lookX', 'lookY'];

let seedN = 1;

export function makeAnimator(h, L, bones, u) {
  const bn = (n) => bones[B[n]];
  const hips = bn('hips'), spine = bn('spine'), chest = bn('chest'), neck = bn('neck'), head = bn('head');
  const sides = [1, -1].map((s) => { const k = s > 0 ? 'L' : 'R'; return { s, clav: bn('clav' + k), arm: bn('arm' + k), fore: bn('fore' + k), hand: bn('hand' + k), fing: bn('fing' + k), idx: bn('idx' + k), thumb: bn('thumb' + k), thigh: bn('thigh' + k), shin: bn('shin' + k), foot: bn('foot' + k), toe: bn('toe' + k), A: armPose(), foot3: new THREE.Vector3(), pitch: 0, yaw: 0, q1: new THREE.Quaternion(), q2: new THREE.Quaternion(), q3: new THREE.Quaternion() }; });
  const [AL, AR] = sides;
  const hairB = bn('hairB'), hairT = bn('hairT'), hairF = bn('hairF'), hairL = bn('hairL'), hairR = bn('hairR'), hairX = bn('hairX'), pack = bn('pack'), charm = bn('charm');
  const hem = [bn('hemF'), bn('hemB'), bn('hemL'), bn('hemR')];
  const packRest = pack.position.clone();
  head.scale.setScalar(L.headScale || 1);
  const armOut = L.armOut || 0;
  if (armOut) for (const S of sides) S.arm.position.x += S.s * armOut;
  const prop = bn('prop'), grip = L.prop ? GRIPS[L.prop] : null;
  prop.position.x += armOut;
  const propUp = new THREE.Vector3(), propZ = new THREE.Vector3(), propX = new THREE.Vector3(), qBody = new THREE.Quaternion();
  if (grip) { propUp.set(...grip.up).normalize(); propZ.set(0, 0, 1); if (grip.face) propZ.set(-0.2, 0.4, 1); propX.crossVectors(propUp, propZ).normalize(); propZ.crossVectors(propX, propUp); }
  const qProp = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(propX, propUp, propZ));
  let talk = 0, focus = 0;
  let jump = null;

  const seed = (seedN++ * 0.618) % 1;
  let t = seed * 20, ph = 0.15, v = 0, mv = 0, reach = 0, cheer = 0, cheerT = 0;
  let blinkT = 1 + seed * 3, blink = 0, lookT = 2, lookYaw = 0, lookPitch = 0, curYaw = 0, curPitch = 0;
  let act = null, prev = null, lastYaw = h.obj.rotation.y, yawRate = 0, accel = 0, prevV = 0, prevHipY = 0, hipVel = 0, rnd = seed * 100 + 1;
  const rand = () => { rnd = (rnd * 16807) % 2147483647; return (rnd / 2147483647); };
  rnd = Math.floor(rnd * 1000) + 7;
  const G = new Array(9).fill(0), tmp = armPose(), tmp2 = armPose(), tr = new Array(12).fill(0);
  const sHair = new Spring(160, 11), sHair2 = new Spring(90, 8), sPack = new Spring(220, 14), sCharm = new Spring(60, 4), sHem = new Spring(120, 12);
  const F = L.face, baseOpen = F.open ?? 0, baseBrow = F.brow ?? 0;
  const stance = L.stance, wide = (L.build === 'stout' ? 0.2 : L.build === 'man' ? 0.08 : L.build === 'athletic' ? 0.1 : 0);
  const qHip = new THREE.Quaternion(), qHipInv = new THREE.Quaternion(), qTmp = new THREE.Quaternion();
  const hipJ = new THREE.Vector3(), dir = new THREE.Vector3(), pole = new THREE.Vector3(), knee = new THREE.Vector3(), tgt = new THREE.Vector3(), ud = new THREE.Vector3(), fd = new THREE.Vector3(), bd = new THREE.Vector3(), pd = new THREE.Vector3();
  let shift = 0;

  const bulkZ = L.build === 'stout' ? 0.05 : L.build === 'man' || L.build === 'athletic' ? 0.015 : 0;
  const pose = { L: AL, R: AR, sides, skirt: !!L.outfit.skirt,
    ik(S, x, y, z, pole, palm, g, w, clav = 0) { if (w <= 0.001) return; ikArm(tmp, x, y, z > 0 ? z + bulkZ : z, pole[0], pole[1], pole[2], palm, g); tmp.clav = clav; mixArm(S.A, tmp, w); },
    set(S, u, f, palm, g, w, point = 0) { if (w <= 0.001) return; setArm(tmp, u, f, palm, g, point, 0.1, 0.1); mixArm(S.A, tmp, w); } };
  const stanceFn = STANCES[stance];

  function play(name, o) {
    name = Object.hasOwn(ALIASES, name) ? ALIASES[name] : name;
    if (name === 'stop') { if (act && (act.loop || act.hold)) act.out = 0.001; else if (act) act.t = Math.max(act.t, act.dur * 0.82); return 0; }
    if (!Object.hasOwn(DUR, name)) return 0;
    const dur = o.dur > 0 ? o.dur : DUR[name];
    const keep = !!CLIPS[name];
    // Rise smoothly out of a held pose instead of snapping.
    if (act && act.w > 0.01 && CLIPS[act.name].hold) prev = { ...act, w0: act.w, fade: 0 };
    act = { name, t: 0, dur, loop: keep && !!o.loop, hold: keep && !!o.hold && !o.loop, out: 0 };
    return dur;
  }

  function update(dt) {
    t += dt;
    const sp = clamp((+h.speed || 0) / (L.scale || 1), 0, 16);
    v = damp(v, sp, sp > v ? 10 : 8, dt); if (v < 0.01 && sp === 0) v = 0;
    mv = damp(mv, ss(0.05, 0.7, sp), sp > 0.3 ? 12 : 7, dt);
    reach = damp(reach, clamp(+h.reach || 0), 14, dt);
    const ch = clamp(+h.cheer || 0);
    cheer = damp(cheer, ch, 8, dt);
    if (ch > 0.01 || cheer > 0.01) cheerT += dt; else cheerT = 0;

    // turning
    let dyaw = h.obj.rotation.y - lastYaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw)); lastYaw = h.obj.rotation.y;
    if (dt > 0) { yawRate = damp(yawRate, clamp(dyaw / dt, -8, 8), 10, dt); accel = damp(accel, clamp((v - prevV) / dt, -30, 30), 8, dt); prevV = v; }

    gait(Math.max(v, 0.3), G);
    const S = G[1], duty = G[2], lift = G[3], lean = G[4] * mv, bob = G[5], swing = G[6], elbow = G[7], drop = G[8];
    const run = ss(1.8, 3.6, v), sprint = ss(6, 11, v);
    // advance phase with the true ground speed so planted feet stay put
    const adv = sp > 0.05 ? sp : v;
    if (mv > 0.001) ph = (ph + (adv * dt) / S) % 1;
    if (h.jump && !jump) jump = makeJumpLayer({ fkArm, mixArm, tmp, LX });
    if (jump) { const r = jump.step(h.jump, dt, ph); if (r >= 0) ph = r; }
    const travel = duty * S;

    // ---------- action envelopes ----------
    let aW = 0, aK = 0, aN = '';
    if (act && (act.loop || act.hold)) {
      act.t += dt; aN = act.name; aK = act.t / act.dur;
      aK = act.loop ? (CLIPS[aN].loop ? aK % 1 : 0.2 + 0.6 * (1 - Math.abs(((aK % 1) * 2) - 1))) : Math.min(aK, 0.6);
      if (act.out) act.out += dt;
      aW = act.w = ss(0, 0.3, act.t) * (act.out ? 1 - ss(0, 0.35, act.out) : 1); act.k = aK;
      if (act.out > 0.35) { act = null; aN = ''; aW = 0; }
    } else if (act) { act.t += dt; aK = act.t / act.dur; aN = act.name; if (aK >= 1) { act = null; aN = ''; } else aW = ss(0, 0.15, aK) * ss(1, 0.82, aK); }
    const cheerA = Math.max(cheer, aN === 'cheer' ? aW : 0);
    const cT = aN === 'cheer' ? act.t : cheerT;

    // ---------- body ----------
    const br = Math.sin(t * 1.9);
    shift = Math.sin(t * 0.45) * 0.6 + Math.sin(t * 0.23 + 1) * 0.4;
    const idle = 1 - mv;
    const cyc = ph * TAU;
    // left foot strikes at ph=0. mid-stance at duty/2
    const mid = (ph - duty / 2) * TAU; // 0 at left midstance
    const stepPh = Math.cos(2 * mid); // +1 at each midstance
    let hx = (0.018 * (1 - run) + 0.006) * Math.cos(mid) * mv + shift * 0.014 * idle;
    let hy = -drop * mv + lerp(bob, -bob, run) * stepPh * mv;
    let hz = 0;
    const stride = Math.cos(cyc + lerp(-0.2, 0.5, run)); // +1 left leg forward
    let hipYaw = -(0.10 + 0.06 * run) * stride * mv;
    let hipRoll = (0.05 - 0.02 * run) * Math.cos(mid) * mv + shift * 0.03 * idle;
    let hipPitch = lean * 0.45;
    let chYaw = (0.16 + 0.14 * run + 0.1 * sprint) * stride * mv; // relative to hips
    let chPitch = lean * 0.6 + br * 0.012 * idle + 0.02 * stepPh * run * mv;
    let chRoll = -hipRoll * 1.3 - yawRate * 0.02 * mv;
    hipRoll += -yawRate * 0.025 * mv * (0.4 + run);
    let hdPitch = -(hipPitch + chPitch) * 0.75, hdYaw = -(hipYaw + chYaw) * 0.85, hdRoll = 0;

    // idle look
    lookT -= dt;
    if (lookT < 0) { lookT = 1.8 + rand() * 3.5; const c = rand() < 0.4; lookYaw = c ? 0 : (rand() - 0.5) * 1.1; lookPitch = c ? 0 : (rand() - 0.5) * 0.2; }
    let wy = lookYaw * idle * (1 - focus), wp = lookPitch * idle * (1 - focus);
    if (h.lookAt) {
      h.obj.updateMatrixWorld(); tgt.copy(h.lookAt); h.obj.worldToLocal(tgt);
      wy = clamp(Math.atan2(tgt.x, tgt.z), -1.2, 1.2); wp = clamp(-Math.atan2(tgt.y - 1.4, Math.hypot(tgt.x, tgt.z)), -0.5, 0.5);
    }
    curYaw = damp(curYaw, wy, 4, dt); curPitch = damp(curPitch, wp, 4, dt);
    hdYaw += curYaw; hdPitch += curPitch + br * 0.01;

    // ---------- feet ----------
    const stanceW = lerp(LX + 0.008 + wide * 0.1, LX * 0.72, mv * (0.5 + 0.5 * run));
    for (const Sd of sides) {
      const s = Sd.s;
      // idle placement
      let ix = s * stanceW, iz = (s > 0 ? 0.025 : -0.02) * (stance === 'soft' ? 0.5 : 1), iyaw = s * 0.14;
      if (stance === 'cool') { iz = s > 0 ? 0.05 : -0.02; ix = s * (LX + (s > 0 ? 0.035 : 0.0)); }
      if (stance === 'soft') { ix = s * (LX - 0.005); iyaw = s * 0.02; }
      const p = (ph + (s > 0 ? 0 : 0.5)) % 1;
      const front = travel * lerp(0.5, 0.36, run);
      let z, y = 0, pitch;
      const strike = lerp(-0.3, -0.08, run), off = lerp(0.6, 0.9, run);
      if (p < duty) {
        const k = p / duty; z = front - travel * k;
        pitch = strike * (1 - ss(0, 0.25, k)) + off * ss(lerp(0.55, 0.4, run), 1, k);
      } else {
        const k = (p - duty) / (1 - duty);
        // swing: continue backward briefly (follow-through) then drive forward
        const e = k * k * (3 - 2 * k);
        z = lerp(front - travel, front, e);
        y = lift * Math.sin(Math.PI * Math.pow(k, 0.85));
        pitch = lerp(off, strike, ss(0.15, 0.85, k));
        if (run > 0) {
          cr(RSW, k, _sw);
          let al = _sw[0]; if (al < 0) al *= 0.8 + sprint * 0.6; if (al > 1) al = 1 + (al - 1) * (1 + sprint);
          z = lerp(z, front - travel + travel * al, run);
          y = lerp(y, lift * Math.max(0, _sw[1]), run);
          pitch = lerp(pitch, _sw[2], run);
        }
      }
      Sd.foot3.set(lerp(ix, s * stanceW, mv), y * mv, lerp(iz, z, mv));
      Sd.pitch = pitch * mv; Sd.yaw = iyaw * (1 - mv * 0.8);
    }

    // ---------- arms base ----------
    for (const Sd of sides) {
      const s = Sd.s;
      const sw = -s * Math.cos(cyc + lerp(-0.35, 0.4, run)); // opposite to same-side leg
      const amp = swing * mv;
      const fwd = sw * amp + run * 0.1 * mv;
      const el = lerp(0.2, elbow, mv) + Math.max(0, sw) * 0.25 * mv * (1 - run * 0.5) - Math.max(0, -sw) * 0.35 * run * mv;
      fkArm(Sd.A, fwd + 0.02 * idle, 0.13 + wide + 0.04 * run * mv + br * 0.008, el, lerp(0.05, 0.45, run) * mv + 0.02, lerp(0.35, 0.85, run * mv));
    }
    // stance flavour
    if (idle > 0.01) {
      if (stance === 'cool') {
        ikArm(tmp, 0.03, -0.25, -0.01, 1, 0.2, -0.5, [-1, -0.3, 0.2], 0.7); mixArm(AL.A, tmp, idle);
        hx -= 0.015 * idle; hipRoll -= 0.03 * idle; chRoll += 0.08 * idle; chPitch -= 0.05 * idle; hdPitch -= 0.08 * idle; hdRoll -= 0.06 * idle; hipYaw += 0.15 * idle;
      } else if (stance === 'old') {
        chPitch += 0.14; hdPitch -= 0.1;
        for (const Sd of sides) { ikArm(tmp, -0.1, -0.32, -0.16, 1, 0, -0.2, [0, 0, -1], 0.5); mixArm(Sd.A, tmp, 0.6 + 0.4 * idle); }
      } else if (stance === 'soft') {
        for (const Sd of sides) { ikArm(tmp, -0.1, -0.36, 0.13, 1, 0, -0.5, [-1, 0, 0], 0.4); if (L.clasp) mixArm(Sd.A, tmp, idle); }
        hdRoll += 0.05 * shift * idle;
      } else if (stance === 'cross') {
        if (L.cast) {
          // forearms stacked flat across the chest, hands tucked at the elbows
          ikArm(tmp, -0.23, -0.2, 0.165 + bulkZ, 0.8, -1, 0.1, [0, 0.2, -1], 0.9); mixArm(AL.A, tmp, idle);
          ikArm(tmp2, -0.23, -0.165, 0.205 + bulkZ, 0.8, -1, 0.1, [0, 0.2, -1], 0.9); mixArm(AR.A, tmp2, idle);
          AL.foot3.x += 0.04 * idle; AR.foot3.x -= 0.04 * idle; chPitch -= 0.04 * idle;
        } else {
          ikArm(tmp, -0.24, -0.2, 0.19, 0.6, -1, 0.2, [0, 0.3, -1], 0.6); mixArm(AL.A, tmp, idle);
          ikArm(tmp2, -0.24, -0.17, 0.22, 0.6, -1, 0.2, [0, 0.3, -1], 0.6); mixArm(AR.A, tmp2, idle);
        }
      } else if (stance === 'hero') {
        chPitch -= 0.02 * idle;
      } else if (stanceFn) {
        Object.assign(pose, { hx, hy, hz, hipYaw, hipRoll, hipPitch, chYaw, chPitch, chRoll, hdPitch, hdYaw, hdRoll });
        stanceFn(pose, idle, t);
        ({ hx, hy, hz, hipYaw, hipRoll, hipPitch, chYaw, chPitch, chRoll, hdPitch, hdYaw, hdRoll } = pose);
      }
    }
    if (grip) {
      ikArm(tmp, grip.at[0], grip.at[1], grip.at[2] + bulkZ, 0.5, -1, -0.6, grip.palm, grip.face ? 0.6 : 1);
      mixArm(AL.A, tmp, 1 - 0.3 * run * mv);
    }

    let mouth = baseOpen, happy = 0, brow = baseBrow;
    for (const k of POSE_KEYS) pose[k] = 0;

    // ---------- reach ----------
    const rch = Math.max(reach, aN === 'point' ? aW : 0);
    if (rch > 0.001) {
      const jab = aN === 'point' ? Math.sin(clamp((aK - 0.1) / 0.2) * Math.PI) * 0.08 : 0;
      setArm(tmp, [0.12, 0.02 + jab, 1], [0.02, 0.1 + jab, 1], [-0.6, -1, 0], 1, 1, 0.05, 0.25);
      mixArm(AR.A, tmp, rch);
      fkArm(tmp2, -0.25, 0.2 + wide, 0.6, 0.1, 0.8); mixArm(AL.A, tmp2, rch * 0.8);
      chYaw += 0.35 * rch; hipYaw += 0.12 * rch; hdYaw -= 0.45 * rch; chPitch += 0.06 * rch;
      AL.foot3.z += 0.1 * rch * idle; AR.foot3.z -= 0.08 * rch * idle; hy -= 0.02 * rch;
      brow += 0.2 * rch; if (aN === 'point') mouth = Math.max(mouth, 0.6 * ss(0.1, 0.2, aK) * ss(0.6, 0.45, aK));
    }
    // ---------- cheer ----------
    if (cheerA > 0.001) {
      const c = cT * 7.5, hop = Math.max(0, Math.sin(c)), land = Math.max(0, -Math.sin(c));
      const pump = Math.sin(c);
      for (const Sd of sides) {
        const o = Sd.s * 0.15 * Math.sin(c * 0.5);
        setArm(tmp, [0.55, 0.8 + 0.1 * pump, 0.12], [0.25 + o, 1, 0.15 - 0.1 * pump], [-0.3, 0, 1], stance === 'soft' ? 0.1 : 1, 0, 0.3, 0);
        mixArm(Sd.A, tmp, cheerA * (1 - mv * 0.3));
        Sd.foot3.y += hop * 0.07 * cheerA; Sd.pitch += hop * 0.5 * cheerA;
      }
      hy += (hop * 0.08 - land * 0.04) * cheerA; chPitch -= 0.1 * cheerA; hdPitch -= 0.12 * cheerA; chRoll += 0.05 * Math.sin(c * 0.5) * cheerA;
      mouth = Math.max(mouth, cheerA); happy = Math.max(happy, ss(0.3, 0.8, cheerA) * (stance === 'cool' ? 0 : 1)); brow -= 0.15 * cheerA;
    }
    // ---------- wave ----------
    if (aN === 'wave') {
      const w = Math.sin(act.t * 13);
      setArm(tmp, [0.85, 0.25, 0.3], [0.25 + 0.45 * w, 1, 0.15], [0, 0, 1], 0.05, 0, 0.15, 0.05);
      mixArm(AR.A, tmp, aW);
      if (L.cast && stance === 'cross') { fkArm(tmp2, 0.02, 0.13 + wide, 0.25, 0.02, 0.4); mixArm(AL.A, tmp2, aW); }
      chRoll -= 0.05 * aW; hdRoll -= 0.1 * aW; chYaw += 0.1 * aW;
      mouth = Math.max(mouth, 0.7 * aW); brow -= 0.1 * aW;
    }
    // ---------- throw ----------
    if (aN === 'throw') {
      track(THROW, aK, tr);
      const w = ss(0, 0.12, aK) * ss(1, 0.8, aK);
      const [tw, ln, cr, stp, x, y, z, px, py, pz, g, oa] = tr;
      hipYaw += tw * 0.45; chYaw += tw * 0.6; hdYaw -= tw * 0.9; chPitch += ln; hdPitch -= ln * 0.6; hy -= cr; hz += ln * 0.15;
      AL.foot3.z += 0.22 * stp * idle; AR.foot3.z -= 0.12 * stp * idle; AR.pitch += Math.max(0, ln) * 1.5 * idle;
      ikArm(tmp, x, y, z, px, py, pz, [-0.5, -0.3, 1], g); tmp.clav = 0.15 * w; tmp.clavF = z * 0.6;
      mixArm(AR.A, tmp, w);
      setArm(tmp2, [0.3, 0.1, 1], [0.1, 0.3, 1], [-1, 0, 0], 0.4); mixArm(AL.A, tmp2, oa);
      fkArm(tmp2, -0.6, 0.4, 0.5, 0, 0.6); mixArm(AL.A, tmp2, clamp(ln * 3) * w);
      brow += 0.25 * w; mouth = Math.max(mouth, 0.8 * ss(0.45, 0.52, aK) * ss(0.8, 0.65, aK));
    }

    // ---------- gestures ----------
    talk = damp(talk, h.talking ? 1 : 0, 10, dt);
    const clip = aN && CLIPS[aN];
    if (prev && (prev.fade += dt) > 0.4) prev = null;
    if (clip || prev || talk > 0.01) {
      Object.assign(pose, { hx, hy, hz, hipYaw, hipRoll, hipPitch, chYaw, chPitch, chRoll, hdPitch, hdYaw, hdRoll, mouth, happy, brow });
      if (prev) { const pc = CLIPS[prev.name]; pc.fn(pose, prev.k, prev.t, prev.w0 * (1 - ss(0, 0.4, prev.fade)) * (pc.hold ? 1 - mv : 1)); }
      if (talk > 0.01 && !clip) CLIPS.talk.fn(pose, 0.5, t, talk * (1 - mv));
      if (clip) clip.fn(pose, aK, act.t, aW * (clip.hold ? 1 - mv : 1));
      if (talk > 0.01 && clip) pose.mouth = Math.max(pose.mouth, chatter(t) * 0.7 * talk);
      ({ hx, hy, hz, hipYaw, hipRoll, hipPitch, chYaw, chPitch, chRoll, hdPitch, hdYaw, hdRoll, mouth, happy, brow } = pose);
      // gestures own the left arm only partly while it carries something
      if (grip) { ikArm(tmp, grip.at[0], grip.at[1], grip.at[2] + bulkZ, 0.5, -1, -0.6, grip.palm, grip.face ? 0.6 : 1); mixArm(AL.A, tmp, 0.85); }
    } else if (grip && (rch > 0.001 || cheerA > 0.001 || aN === 'throw')) {
      ikArm(tmp, grip.at[0], grip.at[1] + 0.12 * cheerA, grip.at[2] + bulkZ, 0.5, -1, -0.6, grip.palm, 1); mixArm(AL.A, tmp, 1);
    }
    focus = pose.focus;
    if (jump?.active) {
      Object.assign(pose, { hx, hy, hz, hipYaw, hipRoll, hipPitch, chYaw, chPitch, chRoll, hdPitch, hdYaw, mouth, brow });
      jump.apply(pose, sides);
      ({ hx, hy, hz, hipYaw, hipRoll, hipPitch, chYaw, chPitch, chRoll, hdPitch, hdYaw, mouth, brow } = pose);
    }

    // ---------- solve legs ----------
    eul(qHip, hipPitch, hipYaw, hipRoll);
    // ankle targets with heel/toe roll
    for (const Sd of sides) {
      const f = Sd.foot3, pt = Sd.pitch;
      const piv = pt > 0 ? TOE : -HEEL; // pivot offset in z
      // rotate ankle about pivot
      const ry = ANK, rz = -piv, c = Math.cos(pt), s = Math.sin(pt);
      const ny = ry * c - rz * s, nz = ry * s + rz * c + piv;
      f.y += ny; f.z += nz * Math.cos(Sd.yaw); f.x += nz * Math.sin(Sd.yaw);
    }
    // lower hips if a foot is out of reach
    let lim = 0;
    for (const Sd of sides) {
      hipJ.set(Sd.s * LX, THY - HIPY, 0).applyQuaternion(qHip);
      const dx = Sd.foot3.x - (hx + hipJ.x), dz = Sd.foot3.z - (hz + hipJ.z);
      const maxV = Math.sqrt(Math.max(0.01, (LEG * 0.997) ** 2 - dx * dx - dz * dz));
      const over = HIPY + hy + hipJ.y - (Sd.foot3.y + maxV);
      if (over > lim) lim = over;
    }
    hy -= Math.min(lim, 0.12);
    hips.position.set(hx, HIPY + hy, hz); hips.quaternion.copy(qHip); qHipInv.copy(qHip).invert();
    let legSwing = [0, 0];
    sides.forEach((Sd, i) => {
      hipJ.set(Sd.s * LX, THY - HIPY, 0).applyQuaternion(qHip).add(hips.position);
      dir.subVectors(Sd.foot3, hipJ); let d = dir.length(); dir.divideScalar(d || 1); d = clamp(d, 0.15, LEG * 0.999);
      const along = (L1 * L1 - L2 * L2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, L1 * L1 - along * along));
      pole.set(Math.sin(Sd.yaw + hipYaw * 0.5) + Sd.s * 0.08, 0, 1); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      knee.copy(dir).multiplyScalar(along).addScaledVector(pole, hh);
      ud.copy(knee).normalize(); fd.copy(dir).multiplyScalar(d).sub(knee).normalize();
      limbQ(Sd.q1, ud, pole, 1); limbQ(Sd.q2, fd, pole, 1);
      Sd.thigh.quaternion.copy(qHipInv).multiply(Sd.q1);
      Sd.shin.quaternion.copy(Sd.q1).invert().multiply(Sd.q2);
      eul(Sd.q3, Sd.pitch, Sd.yaw, 0);
      Sd.foot.quaternion.copy(Sd.q2).invert().multiply(Sd.q3);
      const grounded = 1 - ss(ANK + 0.08, ANK + 0.16, Sd.foot3.y);
      Sd.toe.rotation.x = -Math.max(0, Sd.pitch) * grounded * 0.9;
      legSwing[i] = Math.atan2(ud.z, -ud.y);
    });

    // ---------- spine ----------
    eul(spine.quaternion, chPitch * 0.5, chYaw * 0.45, chRoll * 0.5);
    eul(chest.quaternion, chPitch * 0.5, chYaw * 0.55, chRoll * 0.5);
    eul(neck.quaternion, hdPitch * 0.4, hdYaw * 0.4, hdRoll * 0.4);
    eul(head.quaternion, hdPitch * 0.6, hdYaw * 0.6, hdRoll * 0.6);

    // ---------- solve arms ----------
    for (const Sd of sides) {
      const A = Sd.A, s = Sd.s;
      eul(qTmp, 0, -s * A.clavF, s * A.clav); Sd.clav.quaternion.copy(qTmp);
      ud.set(A.u.x * s, A.u.y, A.u.z); fd.set(A.f.x * s, A.f.y, A.f.z); pd.set(A.p.x * s, A.p.y, A.p.z);
      // bend direction: where the forearm goes relative to the upper arm
      bd.copy(fd).addScaledVector(ud, -fd.dot(ud));
      const bl = bd.length();
      _a.set(0, 0.3, 1).addScaledVector(ud, -(0.3 * ud.y + ud.z));
      if (_a.lengthSq() < 0.01) _a.set(0, 1, 0);
      _a.normalize();
      bd.multiplyScalar(4).addScaledVector(_a, 1 - ss(0.05, 0.4, bl) * 0.95).normalize();
      limbQ(Sd.q1, ud, bd, 1); limbQ(Sd.q2, fd, bd, 1);
      Sd.arm.quaternion.copy(qTmp).invert().multiply(Sd.q1);
      Sd.fore.quaternion.copy(Sd.q1).invert().multiply(Sd.q2);
      // hand twist so the palm (rest normal -s X) faces pd
      _b.set(-s, 0, 0).applyQuaternion(Sd.q2);
      pd.addScaledVector(fd, -pd.dot(fd));
      let tw = 0;
      if (pd.lengthSq() > 1e-4) { pd.normalize(); _d.set(0, 1, 0).applyQuaternion(Sd.q2); tw = Math.atan2(_a.crossVectors(_b, pd).dot(_d), _b.dot(pd)); }
      tw = clamp(tw, -2.2, 2.2);
      _q.setFromAxisAngle(Y, tw * 0.5); Sd.fore.quaternion.multiply(_q); Sd.hand.quaternion.setFromAxisAngle(Y, tw * 0.5);
      const curl = A.grip * 1.5;
      Sd.fing.rotation.z = -s * curl; Sd.idx.rotation.z = -s * curl * (1 - A.point);
      eul(Sd.thumb.quaternion, 0.5 * A.grip, 0, -s * 0.5 * A.grip);
      if (grip && s > 0) {
        // keep the prop upright in body space whatever the wrist does
        qBody.copy(qHip).multiply(spine.quaternion).multiply(chest.quaternion).multiply(Sd.q2).multiply(Sd.hand.quaternion).invert();
        // Grips marked `level` also cancel the forearm's half of the wrist twist.
        if (grip.level) qBody.copy(Sd.q2).multiply(Sd.hand.quaternion).multiply(Sd.hand.quaternion).invert();
        prop.quaternion.copy(qBody).multiply(qProp);
      }
    }

    // ---------- secondary motion ----------
    if (dt > 0) { hipVel = damp(hipVel, (hy - prevHipY) / dt, 20, dt); prevHipY = hy; }
    const jLag = jump ? jump.lag : 0;
    const wind = Math.sin(t * 2.3) * 0.5 + Math.sin(t * 3.7 + 1) * 0.3;
    const drag = clamp(v / 11, 0, 1.2);
    // x: pitch back (positive = trailing backward), y: vertical lag, z: lateral
    const hs = sHair.step(drag * 0.35 + accel * 0.012 + wind * 0.03 * (U.uWind.value.z || 0), clamp(-hipVel * 0.5 + jLag, -0.4, 0.4), yawRate * 0.06 - hx * 2, dt, 0.6);
    const hs2 = sHair2.step(drag * 0.5 + accel * 0.015 + wind * 0.04, clamp(-hipVel * 0.4 + jLag, -0.4, 0.4), yawRate * 0.08 + wind * 0.03, dt, 0.8);
    // rotating +X moves a point below the pivot toward -Z
    eul(hairB.quaternion, hs.x * 0.8 - hs.y * 0.8, 0, hs.z);
    eul(hairT.quaternion, -hs.x * 0.6 + hs.y * 0.4, 0, -hs.z * 0.6);
    eul(hairF.quaternion, -hs.x * 0.25 + hs.y * 0.4, 0, hs.z * 0.6);
    eul(hairL.quaternion, hs.x * 0.8, 0, hs.z + Math.max(0, -hs.y) * 0.6 + 0.05);
    eul(hairR.quaternion, hs.x * 0.8, 0, hs.z - Math.max(0, -hs.y) * 0.6 - 0.05);
    eul(hairX.quaternion, Math.max(-0.05, hs2.x - chPitch * 0.5 - hdPitch) - hs2.y * 0.3, 0, hs2.z);
    const ps = sPack.step(drag * 0.03 + accel * 0.004, clamp(-hipVel * 0.04 + jLag * 0.04, -0.02, 0.02), yawRate * 0.02 - chYaw * 0.1, dt, 0.2);
    eul(pack.quaternion, Math.min(0.12, Math.max(-0.02, ps.x) + Math.max(0, -ps.y) * 2), ps.z, ps.z * 0.8);
    pack.position.y = packRest.y + ps.y * 0.5;
    const cs = sCharm.step(drag * 0.8 + accel * 0.04, 0, yawRate * 0.15 + Math.sin(cyc) * 0.3 * mv + wind * 0.05, dt, 1.2);
    eul(charm.quaternion, cs.x, 0, Math.abs(cs.z) * 0.8 + 0.1 + Math.max(0, cs.z) * 0.4);
    // skirt / coat hems follow the legs
    const fwdL = Math.max(legSwing[0], legSwing[1], 0), backL = Math.min(legSwing[0], legSwing[1], 0);
    const hm = sHem.step(drag * 0.25, clamp(-hipVel * 0.3, -0.2, 0.3), yawRate * 0.05, dt, 0.5);
    const flare = 0.04 + hm.y * 0.5 + drag * 0.08;
    hem[0].rotation.x = -fwdL * 1.0 - flare - hipPitch;
    hem[1].rotation.x = -backL * 0.8 + flare + hm.x - hipPitch;
    hem[2].rotation.set(-legSwing[0] * 0.6 - hipPitch + hm.x * 0.5, 0, flare + hm.z);
    hem[3].rotation.set(-legSwing[1] * 0.6 - hipPitch + hm.x * 0.5, 0, -flare + hm.z);

    // ---------- face ----------
    blinkT -= dt;
    if (blinkT < 0) { blink = Math.sin(clamp(-blinkT / 0.16) * Math.PI); if (blinkT < -0.16) { blink = 0; blinkT = rand() < 0.15 ? 0.12 : 2 + rand() * 3.5; } }
    if (h.blink != null) blink = h.blink;
    u.uFace.value.set(Math.max(blink, pose.shut), clamp(mouth), clamp(happy), brow);
    u.uFace2.value.x = clamp((wy - curYaw) * 2 + pose.lookX, -1, 1);
    u.uFace2.value.y = pose.lookY;
    u.uFace3.value.set(pose.smile, clamp(pose.wide), clamp(pose.squeeze), clamp(pose.gloom));
  }
  return { update, play, get current() { return act ? act.name : null; } };
}
