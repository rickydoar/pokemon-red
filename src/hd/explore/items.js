import * as THREE from 'three';
import { Parts, lathe, propMesh, glow, seg } from '../play/kit.js';
import { makeHDBall } from '../play/ball.js';
import { ITEM_TINT } from '../play/art.js';
import { ITEM_MODELS, BALLS } from '../../campaign/ui/models.js';

// Small models of the items that pop out of hiding spots. About 0.4 m tall, centered on the origin.

const geos = {};
const cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, seg(n, 8));
const ball = (r = 1) => new THREE.SphereGeometry(r, seg(16, 10), seg(12, 8));

function spray(B, col) {
  B.add(lathe([[0, -0.2], [0.09, -0.2], [0.11, -0.17], [0.11, 0.02], [0.08, 0.09], [0.05, 0.11], [0, 0.11]], seg(20, 12)), col, { glow: 0.15 });
  B.add(cyl(0.114, 0.114, 0.09, 20), 0xfff6e8, { p: [0, -0.07, 0] });
  B.add(cyl(0.055, 0.06, 0.06), 0xf4f0ea, { p: [0, 0.13, 0] });
  B.add(new THREE.BoxGeometry(0.09, 0.08, 0.17), 0xf4f0ea, { p: [0, 0.2, 0.03] });
  B.add(cyl(0.025, 0.03, 0.06, 10), col, { p: [0, 0.2, 0.13], r: [Math.PI / 2, 0, 0] });
  B.add(new THREE.BoxGeometry(0.03, 0.08, 0.03), 0xd8d0c8, { p: [0, 0.13, 0.09], r: [0.3, 0, 0] });
}
function flask(B, col) {
  B.add(ball(0.14), col, { p: [0, -0.06, 0], glow: 0.3 });
  B.add(cyl(0.05, 0.06, 0.12), 0xdff4ff, { p: [0, 0.1, 0] });
  B.add(cyl(0.065, 0.05, 0.07), 0xb88a58, { p: [0, 0.19, 0] });
}
const BUILD = {
  potion: spray, superpotion: spray, fullheal: spray,
  ether: flask,
  repel(B, col) {
    B.add(cyl(0.1, 0.1, 0.3, 20), col, { p: [0, -0.05, 0], glow: 0.1 });
    B.add(cyl(0.104, 0.104, 0.1, 20), 0xfff2c0, { p: [0, -0.06, 0] });
    B.add(ball(0.1), 0xd0d4dc, { p: [0, 0.1, 0], s: [1, 0.6, 1] });
    B.add(cyl(0.04, 0.04, 0.07, 10), 0xf4f0ea, { p: [0, 0.18, 0] });
  },
  revive(B, col) { B.add(new THREE.OctahedronGeometry(0.16), col, { s: [0.8, 1.35, 0.6], glow: 0.45 }); },
  waterstone(B, col) {
    B.add(lathe([[0, -0.17], [0.09, -0.14], [0.14, -0.06], [0.13, 0.03], [0.07, 0.12], [0, 0.22]], seg(20, 12)), col, { glow: 0.4 });
    B.add(ball(0.04), 0xe0f4ff, { p: [0.05, 0.0, 0.12], glow: 0.6 });
  },
  rarecandy(B, col) {
    B.add(ball(0.12), col, { s: [1.2, 1, 1], glow: 0.25 });
    for (const s of [-1, 1]) B.add(new THREE.ConeGeometry(0.1, 0.14, 10), 0x8ab0ff, { p: [s * 0.19, 0, 0], r: [0, 0, (s * Math.PI) / 2] });
  },
  nugget(B, col) {
    for (const [x, y, z, r] of [[0, 0, 0, 0.14], [0.09, 0.04, 0.02, 0.09], [-0.08, -0.03, 0.04, 0.1], [0.01, 0.09, -0.03, 0.08], [-0.03, -0.07, -0.06, 0.09]]) B.add(new THREE.IcosahedronGeometry(r, 1), col, { p: [x, y, z], glow: 0.3 });
  },
  disc(B, col) {
    B.add(cyl(0.18, 0.18, 0.03, 24), col, { r: [Math.PI / 2, 0, 0], glow: 0.2 });
    B.add(cyl(0.06, 0.06, 0.04, 16), 0xf4f4f4, { r: [Math.PI / 2, 0, 0] });
  },
  parcel(B, col) {
    B.add(new THREE.BoxGeometry(0.3, 0.22, 0.22), col);
    B.add(new THREE.BoxGeometry(0.31, 0.23, 0.04), 0xf4ecd8); B.add(new THREE.BoxGeometry(0.04, 0.23, 0.23), 0xf4ecd8);
  },
};

BUILD.tm_bomb = BUILD.tm_pulse = BUILD.disc;
for (const id in ITEM_MODELS) BUILD[id] ||= ITEM_MODELS[id];

export const itemColor = (id) => new THREE.Color(ITEM_TINT[id] || '#ffd060').getHex();

/** Returns { obj, body, halo, col }. */
export function makeItem(id) {
  const col = itemColor(id), obj = new THREE.Group(), body = new THREE.Group();
  obj.add(body);
  let m;
  if (BUILD[id]) {
    geos[id] ||= (() => { const B = new Parts(); BUILD[id](B, col); return B.build(); })();
    m = propMesh(geos[id], { shadow: false });
  } else m = makeHDBall(id === 'greatball' ? 'greatball' : id === 'pokeball' || BALLS.includes(id) ? id : 'treasure', 0.18);
  m.traverse((o) => { o.castShadow = false; o.userData.noReflect = true; });
  body.add(m);
  const halo = glow('halo', new THREE.Color(col).lerp(new THREE.Color(0xffe8a0), 0.5), 0.75, { power: 1.4, a: 0.7 });
  obj.add(halo);
  return { obj, body, halo, col, dispose() { obj.removeFromParent(); halo.material.dispose(); } };
}
