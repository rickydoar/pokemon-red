import * as THREE from 'three';
import { toon } from '../../../../../hd/shared.js';
import { canvasTexture } from '../../../../../hd/town/tex.js';

// Painted cloth banners. Emblems live in a texture so they stay crisp while the cloth ripples.

const DESIGNS = {
  rocket: ['#1d1b24', '#e0262a', 'R'],
  red: ['#c8402e', '#ffe6a8', 'sun'],
  teal: ['#23787a', '#ffe6a8', 'leaf'],
  gold: ['#d8961c', '#fff8e6', 'sun'],
  blue: ['#3c54a0', '#ffe6a8', 'leaf'],
  green: ['#3f7f48', '#ffe6a8', 'leaf'],
  violet: ['#6e4ea0', '#ffe6a8', 'sun'],
};
const NAMES = Object.keys(DESIGNS), CW = 128, CH = 384;
export const FESTIVE_BANNERS = ['red', 'teal', 'gold', 'blue'];

let mat;
function material() {
  if (mat) return mat;
  const c = document.createElement('canvas'); c.width = CW * NAMES.length; c.height = CH;
  const g = c.getContext('2d');
  NAMES.forEach((n, i) => {
    const [bg, fg, mark] = DESIGNS[n];
    g.save(); g.translate(i * CW, 0);
    g.fillStyle = bg; g.fillRect(0, 0, CW, CH);
    for (let x = 0; x < CW; x += 32) { const gr = g.createLinearGradient(x, 0, x + 32, 0); gr.addColorStop(0, 'rgba(0,0,0,0.12)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.07)'); gr.addColorStop(1, 'rgba(0,0,0,0.12)'); g.fillStyle = gr; g.fillRect(x, 0, 32, CH); }
    g.fillStyle = fg;
    g.fillRect(8, 0, 6, CH); g.fillRect(CW - 14, 0, 6, CH); g.fillRect(0, 16, CW, 7); g.fillRect(0, 28, CW, 3);
    g.fillRect(0, CH - 92, CW, 3); g.fillRect(0, CH - 84, CW, 7);
    const cx = CW / 2, cy = 150;
    if (mark === 'R') {
      g.font = '900 128px "Arial Black", "DejaVu Sans", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = fg; g.strokeText('R', cx, cy + 6, 96); g.fillText('R', cx, cy + 6, 96);
    } else if (mark === 'sun') {
      g.beginPath(); g.arc(cx, cy, 20, 0, 7); g.fill();
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, l = k % 2 ? 36 : 46; g.beginPath(); g.moveTo(cx + Math.cos(a - 0.16) * 26, cy + Math.sin(a - 0.16) * 26); g.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); g.lineTo(cx + Math.cos(a + 0.16) * 26, cy + Math.sin(a + 0.16) * 26); g.fill(); }
    } else {
      // ginkgo leaf
      g.beginPath(); g.moveTo(cx, cy + 26);
      g.quadraticCurveTo(cx - 30, cy + 10, cx - 46, cy - 14);
      g.quadraticCurveTo(cx - 30, cy - 44, cx - 5, cy - 38); g.lineTo(cx, cy - 18); g.lineTo(cx + 5, cy - 38);
      g.quadraticCurveTo(cx + 30, cy - 44, cx + 46, cy - 14);
      g.quadraticCurveTo(cx + 30, cy + 10, cx, cy + 26); g.fill();
      g.strokeStyle = fg; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, cy + 24); g.quadraticCurveTo(cx + 2, cy + 40, cx + 10, cy + 48); g.stroke();
      g.strokeStyle = bg; g.lineWidth = 2;
      for (let k = -3; k <= 3; k++) { if (!k) continue; g.beginPath(); g.moveTo(cx, cy + 18); g.lineTo(cx + k * 12, cy - 30 + Math.abs(k) * 6); g.stroke(); }
    }
    if (mark !== 'R') for (let k = 0; k < 3; k++) { const y = 225 + k * 18; g.beginPath(); g.moveTo(cx - 22, y); g.lineTo(cx, y + 12); g.lineTo(cx + 22, y); g.lineTo(cx + 22, y + 7); g.lineTo(cx, y + 19); g.lineTo(cx - 22, y + 7); g.fill(); }
    g.restore();
  });
  mat = toon({
    map: canvasTexture(c), key: 'saffron-banner', side: THREE.DoubleSide, soft: 0.3, amb: 1.3, trans: 0.4,
    vhead: 'attribute vec4 aWv; varying vec2 vBn;',
    fhead: 'varying vec2 vBn;',
    frag: `if (!gl_FrontFacing) diffuseColor = texture2D(map, vec2(vMapUv.x + (1. - 2. * vBn.x) * ${(0.98 / 7).toFixed(5)}, vMapUv.y));`,
    vert: `vBn = aWv.xy; { float ph = aWv.w * 6.283 + uTime * 3.2 - aWv.y * 5.;
      float w = sin(ph) * .7 + sin(ph * 1.9 + aWv.x * 4.) * .3;
      transformed += normal * w * aWv.z; }`,
    outc: 'outgoingLight = max(outgoingLight, diffuseColor.rgb * .55);',
  });
  return mat;
}

/** Collects banners for one layer. */
export function bannerSet() {
  const P = [], N = [], U = [], W = [], I = [], v = new THREE.Vector3(), n = new THREE.Vector3();
  let seed = 0;
  return {
    add(K, x, y, z, w, h, design, amp) {
      const d = Math.max(0, NAMES.indexOf(design)), rocket = design === 'rocket', nu = 4, nv = h > 4 ? 10 : 6, tail = Math.min(w * 0.35, h * 0.15);
      const ph = (seed = (seed + 0.618) % 1);
      n.set(0, 0, 1).transformDirection(K.M);
      const b = P.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, t = j / nv, e = Math.abs(u - 0.5) * 2;
        v.set(x + (u - 0.5) * w, y - t * h + (rocket ? 1 - e : e) * tail * t * t * t, z).applyMatrix4(K.M);
        P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z);
        U.push((d + 0.01 + u * 0.98) / NAMES.length, 1 - t);
        W.push(u, t, amp * t * t, ph);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; I.push(a, c, a + 1, a + 1, c, c + 1); }
    },
    build() {
      if (!I.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aWv', new THREE.Float32BufferAttribute(W, 4));
      g.setIndex(I); g.computeBoundingBox(); g.computeBoundingSphere(); g.boundingSphere.radius += 1;
      const m = new THREE.Mesh(g, material()); m.receiveShadow = true;
      return m;
    },
  };
}
