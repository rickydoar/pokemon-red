import * as THREE from 'three';
import { toon } from '../../../shared.js';
import { rng } from '../../../../core.js';

// Banners, pennants and sails with a travelling wave and painted crests, merged into one mesh.

const SCHEMES = [
  ['#2a6fd0', '#1d4fa8', '#f6c85a', '#ffffff'],
  ['#ee7fa4', '#d45f8a', '#fff0c8', '#ffffff'],
  ['#fbf6ec', '#e6e0d8', '#3a8ad8', '#2f7fd0'],
  ['#35b0c4', '#2388a8', '#f6c85a', '#ffffff'],
];

function dropPath(g, x, y, r) {
  g.beginPath(); g.moveTo(x, y - r * 1.9);
  g.bezierCurveTo(x + r * 0.3, y - r * 1.1, x + r, y - r * 0.5, x + r, y + r * 0.15);
  g.arc(x, y + r * 0.15, r, 0, Math.PI);
  g.bezierCurveTo(x - r, y - r * 0.5, x - r * 0.3, y - r * 1.1, x, y - r * 1.9);
}
function blossom(g, x, y, r) {
  for (let i = 0; i < 5; i++) {
    g.save(); g.translate(x, y); g.rotate((i / 5) * Math.PI * 2); g.beginPath();
    g.moveTo(0, 0); g.bezierCurveTo(r * 0.6, -r * 0.3, r * 0.5, -r, r * 0.12, -r); g.lineTo(0, -r * 0.85); g.lineTo(-r * 0.12, -r);
    g.bezierCurveTo(-r * 0.5, -r, -r * 0.6, -r * 0.3, 0, 0); g.fill(); g.restore();
  }
}

let atlas;
function texture() {
  if (atlas) return atlas;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d'), R = rng(12);
  SCHEMES.forEach(([a, b, trim, em], i) => {
    g.save(); g.translate(i * 200, 0);
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, a); gr.addColorStop(1, b);
    g.fillStyle = gr; g.fillRect(0, 0, 200, 512);
    for (let k = 0; k < 60; k++) { g.fillStyle = k % 2 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,40,.04)'; g.fillRect(R() * 200, 0, 2 + R() * 6, 512); }
    g.fillStyle = trim; g.fillRect(0, 18, 200, 12); g.fillRect(0, 38, 200, 4);
    g.fillRect(12, 42, 6, 470); g.fillRect(182, 42, 6, 470);
    // chevron following the swallowtail
    g.strokeStyle = trim; g.lineWidth = 12; g.beginPath(); g.moveTo(0, 480); g.lineTo(100, 400); g.lineTo(200, 480); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.moveTo(0, 460); g.lineTo(100, 380); g.lineTo(200, 460); g.stroke();
    g.fillStyle = em;
    if (i === 1) { blossom(g, 100, 180, 62); g.fillStyle = '#ffd860'; g.beginPath(); g.arc(100, 180, 12, 0, 7); g.fill(); }
    else {
      g.strokeStyle = trim; g.lineWidth = 5; g.beginPath(); g.arc(100, 190, 70, 0, 7); g.stroke();
      dropPath(g, 100, 195, 34); g.fill();
      g.strokeStyle = a; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(100, 200, 20, 0.3, 1.4); g.stroke();
    }
    g.strokeStyle = em; g.lineWidth = 8; g.lineCap = 'round';
    for (let w = 0; w < 3; w++) {
      g.beginPath(); const y = 290 + w * 26, hw = 60 - w * 12;
      for (let x = -hw; x <= hw; x += 4) g.lineTo(100 + x, y + Math.sin(x * 0.13) * 6);
      g.stroke();
    }
    g.restore();
  });
  g.fillStyle = '#fff'; g.fillRect(800, 0, 224, 512);
  for (let k = 0; k < 80; k++) { g.fillStyle = 'rgba(120,110,130,.05)'; g.fillRect(800, R() * 512, 224, 2 + R() * 5); }
  atlas = new THREE.CanvasTexture(c); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4;
  return atlas;
}

let mat;
function material() {
  return (mat ||= toon({
    map: texture(), vertexColors: true, side: THREE.DoubleSide, key: 'cerulean-cloth', trans: 0.6, soft: 0.3, amb: 1.2,
    vhead: 'attribute vec4 aC; attribute vec3 aN; varying float vWave;',
    vert: `
      float g = hdGust(position.xz);
      float ph = aC.z*6.283;
      float w = sin(uTime*3.4 - aC.y*5.5 + ph) + .4*sin(uTime*5.9 - aC.y*9. + ph*2. + aC.w*3.);
      float amp = aC.x*(.6 + g*.8);
      vWave = w*min(aC.x*4., 1.);
      transformed += aN*w*amp;
      transformed.xz += uWind.xy*amp*(.5 + g*.6);
      transformed.y += amp*.25*(.5 + g);`,
    fhead: 'varying float vWave;',
    frag: 'diffuseColor.rgb *= 1. + vWave*.09;',
  }));
}

export class Cloth {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.a = []; this.d = []; this.i = []; this.R = rng(55); this.M = new THREE.Matrix4(); }
  frame(x = 0, y = 0, z = 0, ry = 0) { this.M.makeRotationY(ry).setPosition(x, y, z); return this; }
  /** f(u,v) -> {p, uv, col, amp, t} in the current frame. */
  patch(nu, nv, f, nrm = [0, 0, 1]) {
    const b = this.p.length / 3, ph = this.R(), P = new THREE.Vector3(), N = new THREE.Vector3(...nrm).transformDirection(this.M), col = new THREE.Color();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const o = f(i / nu, j / nv); P.set(...o.p).applyMatrix4(this.M);
      this.p.push(P.x, P.y, P.z); this.n.push(N.x, N.y + 0.25, N.z); this.uv.push(o.uv[0], o.uv[1]);
      col.set(o.col ?? 0xffffff); this.c.push(col.r, col.g, col.b);
      this.a.push(o.amp, o.t, ph, i / nu); this.d.push(N.x, N.y, N.z);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; this.i.push(a, c, a + 1, a + 1, c, c + 1); }
  }
  /** Swallow-tailed banner hanging from (x,y,z) in the current frame. */
  banner(x, y, z, w, h, scheme = 0, ry = 0) {
    const cs = Math.cos(ry), sn = Math.sin(ry), u0 = (scheme * 200 + 2) / 1024, uw = 196 / 1024;
    this.patch(6, 12, (u, v) => {
      const bot = 1 - 0.16 * (1 - Math.abs(u * 2 - 1)), t = v * bot, lx = (u - 0.5) * w, lz = Math.sin(u * 9) * 0.025;
      return { p: [x + lx * cs + lz * sn, y - t * h, z - lx * sn + lz * cs], uv: [u0 + u * uw, 1 - t], amp: Math.pow(t, 1.4) * h * 0.09, t };
    }, [sn, 0, cs]);
  }
  /** Pennant flying along +X from (x,y,z). */
  flag(x, y, z, w, h, colr, ry = -0.64) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    this.patch(10, 3, (u, v) => {
      const k = 1 - u * 0.92;
      return { p: [x + u * w * cs, y + (v - 0.5) * h * k - u * u * 0.25, z - u * w * sn], uv: [0.8 + u * 0.18, v], col: colr, amp: u * w * 0.16, t: u };
    }, [sn, 0, cs]);
  }
  /** Bunting along a sagging line in world space. Returns the line points. */
  bunting(A, B, drop, n, cols = [0x2f7fd8, 0xffffff, 0xf58aae, 0x5ac0e8, 0xf6c85a]) {
    const keep = this.M.clone(); this.frame();
    const at = (t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - drop * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t];
    const len = Math.hypot(B[0] - A[0], B[2] - A[2]), dx = (B[0] - A[0]) / len, dz = (B[2] - A[2]) / len, w = Math.min(0.5, (len / n) * 0.78);
    for (let i = 0; i < n; i++) {
      const c = at((i + 0.5) / n);
      this.patch(1, 3, (u, v) => { const o = (u - 0.5) * w * (1 - v * 0.97); return { p: [c[0] + dx * o, c[1] - v * w * 1.3, c[2] + dz * o], uv: [0.85 + u * 0.05, v * 0.3], col: cols[i % cols.length], amp: v * 0.14, t: v * 0.5 }; }, [-dz, 0, dx]);
    }
    this.M.copy(keep);
    return Array.from({ length: 13 }, (_, i) => at(i / 12));
  }
  build() {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry();
    const set = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    set('position', this.p, 3); set('normal', this.n, 3); set('uv', this.uv, 2); set('color', this.c, 3); set('aC', this.a, 4); set('aN', this.d, 3);
    g.setIndex(this.i); g.computeBoundingSphere(); g.boundingSphere.radius += 1;
    const m = new THREE.Mesh(g, material()); m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'cerulean-cloth';
    return m;
  }
}
