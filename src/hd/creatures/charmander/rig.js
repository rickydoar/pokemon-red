import * as THREE from 'three';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _f = V(), _g = V();
const _q = Q(), _q2 = Q(), _q3 = Q(), _m = new THREE.Matrix4();
const X = V(), Y = V(), Z = V();

function frameQ(out, dir, pole) {
  Y.copy(dir).normalize();
  X.crossVectors(Y, pole); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize();
  Z.crossVectors(X, Y);
  return out.setFromRotationMatrix(_m.makeBasis(X, Y, Z));
}

export function buildRig(meta) {
  const bones = [], B = {};
  for (const [n, par, p] of meta.bones) {
    const b = new THREE.Bone(); b.name = n; b.userData.bind = new THREE.Vector3(...p);
    if (par >= 0) { bones[par].add(b); b.position.copy(b.userData.bind).sub(bones[par].userData.bind); } else b.position.copy(b.userData.bind);
    b.userData.rest = b.position.clone();
    b.rotation.order = 'YXZ';
    bones.push(b); B[n] = b;
  }
  bones[0].updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  const sides = ['L', 'R'].map((s, i) => {
    const sg = i ? -1 : 1;
    const up = B['thigh' + s], lo = B['shin' + s], ft = B['foot' + s];
    const h = up.userData.bind, k = lo.userData.bind, a = ft.userData.bind;
    const pole = new THREE.Vector3(sg * 0.3, 0, 1).normalize();
    const leg = { up, lo, ft, pole, l1: h.distanceTo(k), l2: k.distanceTo(a), rest: a.clone(),
      i1: frameQ(Q(), _a.subVectors(k, h), pole).invert(), i2: frameQ(Q(), _a.subVectors(a, k), pole).invert() };
    const arm = B['arm' + s], fore = B['fore' + s], hand = B['hand' + s];
    const d1 = V().subVectors(fore.userData.bind, arm.userData.bind).normalize();
    const d2 = V().subVectors(hand.userData.bind, fore.userData.bind).normalize();
    const apole = new THREE.Vector3(0, 1, 0);
    return { sg, leg, arm: { arm, fore, i1: frameQ(Q(), d1, apole).invert(), i2: frameQ(Q(), d2, apole).invert() } };
  });
  const tail = bones.filter((b) => b.name.startsWith('tail'));
  return { bones, B, sides, tail, skeleton };
}

// Two-bone IK; target and footQ are in the space of the hips' parent.
export function solveLeg(leg, hips, target, footQ) {
  const { up, lo, ft, l1, l2 } = leg;
  const H = _a.copy(up.position).applyQuaternion(hips.quaternion).add(hips.position);
  const D = _b.subVectors(target, H); let d = D.length();
  if (d < 1e-5) D.set(0, -1, 0); else D.divideScalar(d);
  d = Math.min(Math.max(d, 0.06), (l1 + l2) * 0.995);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hgt = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const pole = _f.copy(leg.pole).applyQuaternion(footQ);
  const P = _c.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
  const K = _d.copy(H).addScaledVector(D, along).addScaledVector(P, hgt);
  const A = _e.copy(H).addScaledVector(D, d);
  frameQ(_q, _g.subVectors(K, H), pole).multiply(leg.i1);
  up.quaternion.copy(_q2.copy(hips.quaternion).invert()).multiply(_q);
  frameQ(_q3, _g.subVectors(A, K), pole).multiply(leg.i2);
  lo.quaternion.copy(_q2.copy(_q).invert()).multiply(_q3);
  ft.quaternion.copy(_q2.copy(_q3).invert()).multiply(footQ);
}

// el: elevation, az: 0 = out to the side, PI/2 = forward. bend folds the forearm forward/up.
function armDir(out, sg, el, az) { const c = Math.cos(el); return out.set(sg * c * Math.cos(az), Math.sin(el), c * Math.sin(az)); }
export function poseArm(A, sg, el, az, bend, curl) {
  const d1 = armDir(_a, sg, el, az);
  const d2 = armDir(_b, sg, Math.min(1.5, el + bend), az + curl);
  // keep the back of the hand facing up/out consistently
  const pole = _c.set(sg * 0.35, 1, -0.6).normalize();
  frameQ(_q, d1, pole).multiply(A.i1);
  A.arm.quaternion.copy(_q);
  frameQ(_q3, d2, pole).multiply(A.i2);
  A.fore.quaternion.copy(_q2.copy(_q).invert()).multiply(_q3);
}
