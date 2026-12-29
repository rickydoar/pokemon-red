import * as THREE from 'three';
import { RIG } from './rig.js';

// Pose channels. Lengths in meters, angles in radians. Limb channels are mirrored (L = +x).
// Arm: az 0 points sideways, +PI/2 forward; el + up; bend curls the forearm forward/up.
export const REST = {
  // whole body
  x: 0, y: 0, z: 0, sq: 0, spin: 0, flip: 0,
  // hips
  hx: 0, hy: -0.012, hz: 0, pitch: 0.04, yaw: 0, roll: 0, puff: 0,
  // head
  hp: -0.03, hyaw: 0, hroll: 0, hfwd: 0, hup: 0, cheek: 0,
  // arms
  azL: 0.62, elL: -0.84, bdL: 0.3, twL: 0,
  azR: 0.62, elR: -0.84, bdR: 0.3, twR: 0,
  // feet offsets; free blends feet into body space
  fxL: 0, fyL: 0, fzL: 0, fpL: 0, fxR: 0, fyR: 0, fzR: 0, fpR: 0, free: 0,
  // tail
  tyaw: -0.3, tpitch: 0, tcurl: 0, twag: 0, tlay: 0,
  hide: 0,
  // face
  ex: 0, ey: 0, blink: 0, det: 0, happy: 0, hurt: 0, dizzy: 0, shut: 0, sur: 0, blush: 0.12,
  open: 0, wide: 1, smile: 0.7, round: 0, glow: 0,
};
export const KEYS = Object.keys(REST);
export const newPose = () => ({ ...REST });
export const copyPose = (d, s) => { for (let i = 0; i < KEYS.length; i++) d[KEYS[i]] = s[KEYS[i]]; return d; };
export const mixPose = (d, a, b, k) => { for (let i = 0; i < KEYS.length; i++) { const n = KEYS[i]; d[n] = a[n] + (b[n] - a[n]) * k; } return d; };

const V = () => new THREE.Vector3();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _a = V(), _b = V(), _c = V(), _d = V(), _t = V(), _k = V(), _ax = V();
const XA = new THREE.Vector3(1, 0, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PIV = new THREE.Vector3(...RIG.shell);
// Tail swung out flat beside the feet for lying on the back: its back axis points down-left and its side faces up.
const TLAY = (() => {
  const back = new THREE.Vector3(0.75, -0.62, 0.0).normalize(), side = new THREE.Vector3(0, 0, 1);
  side.addScaledVector(back, -side.dot(back)).normalize();
  const z = back.clone().negate(), y = new THREE.Vector3().crossVectors(z, side);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, y, z));
})();

export class Solver {
  constructor(rig, body) {
    this.b = rig.by; this.body = body; this.all = rig.bones;
    this.tail = [0, 1, 2, 3, 4, 5].map((i) => rig.by['tail' + i]);
    this.sides = [['L', 1], ['R', -1]].map(([s, sg]) => {
      const g = (n) => rig.by[n + s];
      const leg = g('leg'), shin = g('shin'), foot = g('foot');
      const u = shin.userData.rest.clone(), l = foot.userData.rest.clone();
      return { s, sg, arm: g('arm'), fore: g('fore'), hand: g('hand'), leg, shin, foot, u, l, lu: u.length(), ll: l.length(),
        un: u.clone().normalize(), ln: l.clone().normalize(), ad: new THREE.Vector3(RIG.armDir[0] * sg, RIG.armDir[1], RIG.armDir[2]).normalize() };
    });
    for (const L of this.sides) L.bax = new THREE.Vector3().crossVectors(L.ad, new THREE.Vector3(0, 0.45, 1)).normalize();
    this.sec = { ty: [0, 0, 0, 0, 0, 0], tp: [0, 0, 0, 0, 0, 0], arm: 0, head: 0, headY: 0 };
  }

  apply(P, t) {
    const b = this.b, S = this.sec;
    // squash & stretch about the feet
    const sq = clamp(P.sq, -0.3, 0.3) * (1 - 0.6 * Math.min(1, Math.abs(P.flip))), sy = 1 - sq, sxz = 1 + sq * 0.55;
    this.body.scale.set(sxz, sy, sxz);
    this.body.position.set(P.x, P.y, P.z);

    // root: spin and flip about the shell center
    const root = b.root;
    root.quaternion.setFromEuler(_e.set(P.flip, P.spin, 0, 'YXZ'));
    root.position.copy(PIV).sub(_a.copy(PIV).applyQuaternion(root.quaternion));

    const hide = P.hide, hk = clamp(hide, 0, 1);
    const hips = b.hips;
    hips.position.copy(hips.userData.rest); hips.position.x += P.hx; hips.position.y += P.hy; hips.position.z += P.hz;
    hips.quaternion.setFromEuler(_e.set(P.pitch, P.yaw, P.roll, 'YXZ'));
    const pf = 1 + P.puff * 0.06;
    hips.scale.set(pf, 1 + P.puff * 0.02, pf);

    // head
    const head = b.head;
    head.position.copy(head.userData.rest);
    head.position.z += P.hfwd - hide * 0.07; head.position.y += P.hup - hide * 0.16;
    head.quaternion.setFromEuler(_e.set(P.hp + S.head + hk * 0.3, P.hyaw + S.headY, P.hroll, 'YXZ'));
    const hs = Math.max(0.05, 1 - hide * 0.95);
    head.scale.set(hs * (1 + P.cheek * 0.07), hs, hs * (1 + P.cheek * 0.03));
    b.jaw.rotation.set(clamp(P.open, 0, 1.2) * 0.16, 0, 0);

    for (const L of this.sides) {
      const s = L.s, sg = L.sg;
      // arm
      const az = P['az' + s], tw = P['tw' + s];
      let el = P['el' + s] + S.arm, bd = P['bd' + s];
      // keep raised arms clear of the oversized head
      const lift = clamp((el + 0.1) / 0.8, 0, 1);
      el = Math.min(el, 0.75); bd *= 1 - 0.6 * lift;
      _d.set(Math.cos(el) * Math.cos(az) * sg, Math.sin(el), Math.cos(el) * Math.sin(az));
      L.arm.quaternion.setFromUnitVectors(L.ad, _d);
      if (tw) L.arm.quaternion.multiply(_q.setFromAxisAngle(L.ad, tw * sg));
      // bend axis in bind space: curl toward forward-up
      _ax.copy(L.bax);
      L.fore.quaternion.setFromAxisAngle(_ax, bd);
      L.hand.quaternion.setFromAxisAngle(_ax, bd * 0.5);
      L.arm.position.copy(L.arm.userData.rest).addScaledVector(L.ad, -hide * 0.1);
      L.arm.position.x += sg * 0.035 * lift * (1 - hk); L.arm.position.y -= 0.01 * lift;
      L.arm.scale.setScalar(Math.max(0.05, 1 - hide * 0.95));

      // leg IK in root space
      const hipW = _a.copy(L.leg.userData.bind).sub(hips.userData.bind).multiply(hips.scale).applyQuaternion(hips.quaternion).add(hips.position);
      const off = _b.set(P['fx' + s] * sg, P['fy' + s], P['fz' + s]);
      const tgt = _t.copy(L.foot.userData.bind).add(off);
      const free = Math.max(P.free, hk);
      if (free > 0) { _c.copy(tgt).sub(hips.userData.bind).applyQuaternion(hips.quaternion).add(hips.position); tgt.lerp(_c, free); }
      if (hide !== 0) { hipW.lerp(hips.position, hk * 0.35); tgt.lerp(hipW, hk * 0.6); }
      const ls = Math.max(0.05, 1 - hide * 0.95);
      L.leg.scale.setScalar(ls);
      L.leg.position.copy(hipW);
      const dir = _d.subVectors(tgt, hipW); let dist = dir.length(); dir.divideScalar(dist || 1);
      const reach = (L.lu + L.ll) * ls;
      const st = clamp(dist / (reach * 0.995), 1, 1.25); // cartoon stretch
      const lu = L.lu * ls * st, ll = L.ll * ls * st;
      dist = clamp(dist, Math.abs(lu - ll) + 0.02 * ls, (lu + ll) * 0.999);
      const along = (lu * lu - ll * ll + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, lu * lu - along * along));
      const pole = _c.set(0.35 * sg, 0, 1).applyQuaternion(_q.identity().slerp(hips.quaternion, 0.5 + free * 0.5));
      pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      _k.copy(dir).multiplyScalar(along).addScaledVector(pole, h).normalize();
      L.leg.quaternion.setFromUnitVectors(L.un, _k);
      const low = _b.copy(dir).multiplyScalar(dist).addScaledVector(_k, -lu).normalize();
      _q2.setFromUnitVectors(L.ln, low);
      L.shin.quaternion.copy(L.leg.quaternion).invert().multiply(_q2);
      L.shin.position.copy(L.u).multiplyScalar(st);
      L.foot.position.copy(L.l).multiplyScalar(st);
      _q.setFromAxisAngle(XA, P['fp' + s]);
      if (free > 0) _q.premultiply(_q3.identity().slerp(hips.quaternion, free));
      L.foot.quaternion.copy(_q2).invert().multiply(_q);
    }

    // tail
    const wag = P.twag;
    for (let i = 0; i < 6; i++) {
      const w = i < 3 ? 0.3 : 0.1;
      const ph = Math.sin(t * 16 - i * 0.9) * wag;
      const yaw = P.tyaw * (i === 0 ? 0.4 : i < 3 ? 0.3 : 0) + S.ty[i] + ph * 0.22;
      const pit = P.tpitch * w + S.tp[i] + (i >= 3 ? P.tcurl * 0.25 : P.tcurl * 0.05);
      this.tail[i].quaternion.setFromEuler(_e.set(pit, yaw, 0, 'YXZ'));
    }
    const t0 = this.tail[0];
    if (P.tlay > 0) t0.quaternion.premultiply(_q.identity().slerp(TLAY, Math.min(1, P.tlay)));
    t0.position.copy(t0.userData.rest); t0.position.z += hide * 0.06 + P.tlay * 0.03; t0.position.y += hide * 0.05;
    t0.scale.setScalar(Math.max(0.05, 1 - hide * 0.95));
  }
}
