import * as THREE from 'three';

let asset = null, pending = null;

function parse(buf) {
  const hl = new DataView(buf).getUint32(0, true);
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const n = meta.nv; let o = 4 + hl;
  const take = (T, len) => { const a = new T(buf, o, len); o += len * T.BYTES_PER_ELEMENT; return a; };
  const P = take(Int16Array, n * 3 + (n & 1)), N = take(Int8Array, n * 4), A = take(Uint8Array, n * 4);
  const SI = take(Uint8Array, n * 4), SW = take(Uint8Array, n * 4), I = take(Uint16Array, meta.ni);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), aux = new Uint8Array(n * 4);
  for (let i = 0; i < n * 3; i++) pos[i] = P[i] / 32000;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) nor[i * 3 + k] = N[i * 4 + k] / 127;
    aux[i * 4] = N[i * 4 + 3] * 2; aux[i * 4 + 1] = A[i * 4] ? 255 : A[i * 4 + 2]; aux[i * 4 + 2] = A[i * 4 + 1]; aux[i * 4 + 3] = A[i * 4 + 3];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('aAux', new THREE.BufferAttribute(aux, 4, true)); // ao, arm mask (1 = claw), claw gradient, leg field
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4, true));
  geo.setIndex(new THREE.BufferAttribute(I, 1));
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  return { meta, geo };
}

export function loadAsset() {
  if (!pending) pending = fetch(import.meta.env.BASE_URL + 'hd/charmander/charmander.bin')
    .then((r) => { if (!r.ok) throw new Error('charmander asset ' + r.status); return r.arrayBuffer(); })
    .then((b) => (asset = parse(b)))
    .catch((e) => { console.warn(e); pending = null; return null; });
  return pending;
}
export const getAsset = () => asset;
