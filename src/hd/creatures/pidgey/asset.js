import * as THREE from 'three';

let asset = null, pending = null;

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
function frame([o, x, y, z]) {
  const m = new THREE.Matrix4().makeBasis(v3(x), v3(y), v3(z));
  return { p: v3(o), q: new THREE.Quaternion().setFromRotationMatrix(m) };
}

export function parseAsset(buf) {
  const hl = new DataView(buf).getUint32(0, true);
  const H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const n = H.nv; let off = 4 + hl;
  const take = (T, k) => { const a = new T(buf, off, k); off += a.byteLength; return a; };
  const vec = (a, s) => { const o = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = a[i * 4 + k] / s; return new THREE.BufferAttribute(o, 3); };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', vec(take(Int16Array, n * 4), 32767));
  g.morphAttributes.position = [vec(take(Int16Array, n * 4), 32767)];
  g.setAttribute('normal', vec(take(Int8Array, n * 4), 127));
  g.morphAttributes.normal = [vec(take(Int8Array, n * 4), 63.5)];
  g.morphTargetsRelative = true;
  g.setAttribute('aD', new THREE.BufferAttribute(take(Uint8Array, n * 4), 4, true));
  g.setAttribute('aE', new THREE.BufferAttribute(take(Uint8Array, n * 4), 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(take(Uint8Array, n * 4), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(take(Uint8Array, n * 4), 4, true));
  g.setIndex(new THREE.BufferAttribute(take(Uint16Array, H.ni), 1));
  // Bounds of the folded bind pose only; computeBoundingBox would include the spread-wing morph.
  g.boundingBox = new THREE.Box3().setFromBufferAttribute(g.attributes.position);
  g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());

  const bones = H.bones.map(([name, parent, p]) => ({ name, parent, p: v3(p) }));
  const index = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const inverses = bones.map((b) => new THREE.Matrix4().makeTranslation(-b.p.x, -b.p.y, -b.p.z));
  const carriers = [0, 1].map((s) => ({ F: frame(H.carrier[s * 2]), S: frame(H.carrier[s * 2 + 1]) }));
  const rel = (C, X) => { const qi = C.q.clone().invert(); return { p: X.p.clone().sub(C.p).applyQuaternion(qi), q: qi.multiply(X.q) }; };
  const wing = H.wing.map(([b, side, lag, f, s]) => {
    const F = frame(f), S = frame(s), C = carriers[side];
    return { b, side, lag, inv: F.q.clone().invert(), F: rel(C.F, F), S: rel(C.S, S) };
  });
  return { g, bones, index, inverses, carriers, wing, head: v3(H.head), box: g.boundingBox.clone() };
}

export function loadAsset() {
  if (!pending) pending = fetch(import.meta.env.BASE_URL + 'hd/pidgey/pidgey.bin')
    .then((r) => { if (!r.ok) throw new Error('pidgey asset ' + r.status); return r.arrayBuffer(); })
    .then((b) => (asset = parseAsset(b)))
    .catch((e) => { console.warn(e); pending = null; return null; });
  return pending;
}
export const getAsset = () => asset;
