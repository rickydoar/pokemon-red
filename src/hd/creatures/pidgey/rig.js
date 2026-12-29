import * as THREE from 'three';

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _e = new THREE.Euler();
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0);
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const POSE = {
  x: 0, y: 0, z: 0,            // whole-bird offset
  pitch: 0, yaw: 0, roll: 0,   // hips rotation (pitch > 0 leans forward)
  squash: 0,                   // > 0 squashes
  cpitch: 0, cyaw: 0, croll: 0,
  hpitch: 0, hyaw: 0, hroll: 0, hz: 0, hy: 0,
  jaw: 0, crest: 0, crestS: 0,
  tpitch: 0, tyaw: 0, tfan: 0,
  open: 0, lift: 0, sweep: 0, twist: 0, drag: 0, asym: 0,
  air: 0,                      // 0 feet planted, 1 feet follow the body
  fy: 0, fz: 0, fpitch: 0, curl: 0, fkick: 0,
  fluff: 0, ruffle: 0,
  blink: 0, anger: 0, happy: 0, wide: 0, pain: 0, gx: 0, gy: 0,
  glow: 0,
};
export const KEYS = Object.keys(POSE);

export function makeRig(A, mat) {
  const mesh = new THREE.SkinnedMesh(A.g, mat);
  const bones = A.bones.map((b) => { const o = new THREE.Bone(); o.name = b.name; return o; });
  const local = A.bones.map((b) => (b.parent < 0 ? b.p.clone() : b.p.clone().sub(A.bones[b.parent].p)));
  A.bones.forEach((b, i) => { bones[i].position.copy(local[i]); (b.parent < 0 ? mesh : bones[b.parent]).add(bones[i]); });
  const skel = new THREE.Skeleton(bones, A.inverses);
  mesh.bind(skel, new THREE.Matrix4());
  mesh.boundingBox = A.box.clone();
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 2.2);
  mesh.castShadow = true; mesh.receiveShadow = false;
  const B = Object.fromEntries(bones.map((b) => [b.name, b]));
  for (const n of ['hips', 'chest', 'head', 'tail']) B[n].rotation.order = 'YXZ';
  const L = (n) => local[A.index[n]];
  const chest = A.bones[A.index.chest].p;
  const U = mat.userData.u;
  const legs = ['L', 'R'].map((s, i) => {
    const hip = A.bones[A.index['shin' + s]].p, ank = A.bones[A.index['foot' + s]].p;
    return { shin: B['shin' + s], foot: B['foot' + s], toe: B['toe' + s], hip, ank, sock: hip.clone().sub(L('hips')), rest: ank.clone().sub(hip), sx: i ? -1 : 1 };
  });
  for (const l of legs) { l.len = l.rest.length(); l.rest.normalize(); }
  const cq = [new THREE.Quaternion(), new THREE.Quaternion()], cp = [new THREE.Vector3(), new THREE.Vector3()], dq = [new THREE.Quaternion(), new THREE.Quaternion()];
  const wk = [0, 0];
  let lastW = '';

  function setWings(P) {
    const key = P.open + P.lift * 3.1 + P.sweep * 7.3 + P.twist * 1.7 + P.drag * 5.9 + P.asym * 2.3;
    if (key === lastW) return; lastW = key;
    mesh.morphTargetInfluences[0] = sm(0, 0.8, P.open);
    for (let s = 0; s < 2; s++) {
      const C = A.carriers[s], sx = s ? -1 : 1, open = Math.min(1, Math.max(0, P.open + P.asym * sx * 0.3)), k = sm(0, 1, open);
      wk[s] = open;
      const g = sm(0.1, 0.8, open);
      cq[s].slerpQuaternions(C.F.q, C.S.q, k);
      _e.set(-P.twist * g, -P.sweep * g * sx, (P.lift + P.asym * sx) * g * sx, 'YZX');
      cq[s].premultiply(_q.setFromEuler(_e));
      dq[s].setFromEuler(_e.set(0, 0, P.drag * g * sx));
      cp[s].lerpVectors(C.F.p, C.S.p, k);
      cp[s].x += sx * Math.sin(k * Math.PI) * 0.04;
    }
    for (const w of A.wing) {
      const k = sm(w.lag * 0.2, 0.8 + w.lag * 0.2, wk[w.side]), b = bones[w.b];
      _q3.identity().slerp(dq[w.side], w.lag).multiply(cq[w.side]);
      _v.lerpVectors(w.F.p, w.S.p, k).applyQuaternion(_q3).add(cp[w.side]);
      b.position.copy(_v).sub(chest);
      _q2.slerpQuaternions(w.F.q, w.S.q, k).premultiply(_q3);
      b.quaternion.copy(_q2).multiply(w.inv);
    }
  }

  function apply(P, t) {
    const h = B.hips;
    h.position.copy(L('hips')); h.position.x += P.x; h.position.y += P.y; h.position.z += P.z;
    h.rotation.set(P.pitch, P.yaw, P.roll);
    const sq = P.squash; h.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
    B.chest.rotation.set(P.cpitch, P.cyaw, P.croll);
    B.head.rotation.set(P.hpitch, P.hyaw, P.hroll);
    B.head.position.copy(L('head')); B.head.position.z += P.hz; B.head.position.y += P.hy;
    const jw = Math.max(0, P.jaw); B.jaw.rotation.x = jw * 0.36; B.beak.rotation.x = -jw * 0.24;
    B.crest.rotation.x = P.crest * 0.3;
    B.crestL.rotation.set(P.crest * 0.2, P.crestS * 0.3, P.crest * 0.2);
    B.crestR.rotation.set(P.crest * 0.2, -P.crestS * 0.3, -P.crest * 0.2);
    B.tail.rotation.set(P.tpitch, P.tyaw, 0);
    for (let i = 0; i < 5; i++) B['tail' + i].rotation.y = -(i - 2) * 0.5 * P.tfan * 0.45;
    setWings(P);

    for (const l of legs) {
      _a.copy(l.sock).multiply(h.scale).applyQuaternion(h.quaternion).add(h.position); // socket
      // airborne foot: hangs from the socket in body space
      _b.copy(l.ank).sub(L('hips')); _b.y += P.fy; _b.z += P.fz + P.fkick * l.sx; _b.x *= 0.9;
      _b.applyQuaternion(h.quaternion).add(h.position);
      l.foot.position.lerpVectors(l.ank, _b, P.air);
      if (P.air > 0) l.foot.position.y = Math.max(l.foot.position.y, l.ank.y * 0.8);
      _d.subVectors(l.foot.position, _a); const dist = Math.max(_d.length(), 1e-3); _d.divideScalar(dist);
      l.shin.quaternion.setFromUnitVectors(l.rest, _d);
      const st = Math.min(1.5, Math.max(0.6, dist / l.len));
      l.shin.scale.set(1, st, 1);
      l.shin.position.copy(l.foot.position).addScaledVector(_d, -l.len * st);
      l.foot.quaternion.identity().slerp(h.quaternion, P.air * 0.8);
      l.foot.quaternion.multiply(_q.setFromEuler(_e.set(P.fpitch, 0, 0)));
      l.toe.rotation.x = P.curl;
    }

    U.uEye.value.set(Math.min(1, P.blink), P.anger, P.gx, P.gy);
    U.uEye2.value.set(P.happy, P.pain, 1 + P.wide * 0.35 - P.anger * 0.15, P.wide);
    U.uFluff.value.set(P.fluff * 0.018, P.ruffle * 0.012, t, 0);
    U.uGlow.value.setRGB(1, 0.85, 0.6).multiplyScalar(P.glow);
  }
  return { mesh, bones, B, skel, apply };
}
