import * as THREE from 'three';
import { BONES } from './rig.js';

let asset = null, pending = null;

function parse(buf) {
  const [magic, nv, ni] = new Uint32Array(buf, 0, 4);
  if (magic !== 0x31545153) throw new Error('bad squirtle asset');
  let o = 16;
  const take = (T, n) => { const a = new T(buf.slice(o, o + n * T.BYTES_PER_ELEMENT)); o += n * T.BYTES_PER_ELEMENT; return a; };
  const P = take(Int16Array, nv * 3), X = take(Int16Array, nv * 2), N = take(Int8Array, nv * 4);
  const AO = take(Uint8Array, nv), BI = take(Uint8Array, nv * 4), BW = take(Uint8Array, nv * 4);
  const I = take(nv < 65536 ? Uint16Array : Uint32Array, ni);
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), dat = new Float32Array(nv * 4);
  for (let i = 0; i < nv; i++) {
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[i * 3 + k] / 30000; nor[i * 3 + k] = N[i * 4 + k] / 127; }
    dat[i * 4] = AO[i] / 255; dat[i * 4 + 1] = N[i * 4 + 3]; dat[i * 4 + 2] = X[i * 2] / 300000; dat[i * 4 + 3] = X[i * 2 + 1] / 300000;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aDat', new THREE.BufferAttribute(dat, 4));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(BI, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(BW, 4, true));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

export function loadAsset() {
  pending ||= fetch(import.meta.env.BASE_URL + 'hd/squirtle/squirtle.bin')
    .then((r) => { if (!r.ok) throw new Error('squirtle asset ' + r.status); return r.arrayBuffer(); })
    .then((b) => { asset = { geo: parse(b) }; return asset; })
    .catch((e) => { console.warn('Squirtle HD unavailable:', e); pending = null; return null; });
  return pending;
}
export const getAsset = () => asset;

export function makeRig() {
  const bones = [], by = {};
  BONES.forEach(([name, parent, p], i) => {
    const b = new THREE.Bone(); b.name = name;
    const rest = new THREE.Vector3(...p);
    b.userData.bind = rest;
    if (parent >= 0) { b.position.subVectors(rest, bones[parent].userData.bind); bones[parent].add(b); } else b.position.copy(rest);
    b.userData.rest = b.position.clone();
    bones[i] = b; by[name] = b;
  });
  bones[0].updateMatrixWorld(true);
  return { bones, by, skeleton: new THREE.Skeleton(bones) };
}
