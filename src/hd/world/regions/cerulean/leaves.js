import * as THREE from 'three';
import { toon } from '../../../shared.js';
import { rng } from '../../../../core.js';
import { QK } from './common.js';

// Painted leaf and blossom cards for garlands, hanging vines and planted clumps.

let mat;
function texture() {
  const S = 256, c = document.createElement('canvas'); c.width = S * 4; c.height = S;
  const g = c.getContext('2d'), R = rng(31);
  const leaf = (x, y, a, l, w, v) => {
    g.save(); g.translate(x, y); g.rotate(a);
    const k = Math.round(v * 255); g.fillStyle = `rgb(${k},${k},${k})`;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -w, l, 0); g.quadraticCurveTo(l * 0.5, w, 0, 0); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2; g.beginPath(); g.moveTo(2, 0); g.lineTo(l * 0.8, 0); g.stroke(); g.restore();
  };
  const bloom = (x, y, r, v) => {
    g.save(); g.translate(x, y); g.rotate(R() * 6);
    const k = Math.round(v * 255); g.fillStyle = `rgb(${k},${k},${k})`;
    for (let i = 0; i < 5; i++) { g.rotate(1.2566); g.beginPath(); g.ellipse(r * 0.55, 0, r * 0.5, r * 0.38, 0, 0, 7); g.fill(); }
    g.fillStyle = 'rgb(255,40,40)'; g.beginPath(); g.arc(0, 0, r * 0.22, 0, 7); g.fill(); g.restore();
  };
  const tile = (i, f) => { g.save(); g.beginPath(); g.rect(i * S, 0, S, S); g.clip(); g.translate(i * S, 0); f(); g.restore(); };
  tile(0, () => { for (let i = 0; i < 70; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * 80; leaf(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + (R() - 0.5) * 1.2, 34 + R() * 14, 15, 0.55 + (i / 70) * 0.45); } });
  tile(1, () => { for (let i = 0; i < 46; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * 95; bloom(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 17 + R() * 8, 0.7 + (i / 46) * 0.3); } });
  tile(2, () => { // hanging strands
    for (let s = 0; s < 6; s++) {
      const x0 = 30 + s * 39 + R() * 10, len = 130 + R() * 120;
      g.strokeStyle = 'rgb(120,120,120)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + 6, len); g.stroke();
      for (let y = 4; y < len; y += 13) { const k = 1 - (y / len) * 0.5; for (const sd of [-1, 1]) leaf(x0 + (y / len) * 6, y, sd > 0 ? 0.7 + R() * 0.4 : 2.44 - R() * 0.4, 26 * k, 11 * k, 0.6 + R() * 0.4); }
    }
  });
  tile(3, () => { // hanging blossom strands
    for (let s = 0; s < 6; s++) {
      const x0 = 30 + s * 39 + R() * 10, len = 120 + R() * 120;
      for (let y = 10; y < len; y += 14) bloom(x0 + (R() - 0.5) * 16 * (1 - y / len), y, 15 * (1 - (y / len) * 0.55), 0.7 + R() * 0.3);
    }
  });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
function material() {
  return (mat ||= toon({
    map: texture(), vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.45, keepNormal: true, key: 'cerulean-leaves', soft: 0.35, ramp: -0.1, trans: 0.3, amb: 1.15,
    vhead: 'attribute vec2 aL; varying vec3 vLC;',
    vert: `vLC = color; float g = hdGust(position.xz); float w = sin(uTime*2.6 + aL.y*6.28 + position.x*.8);
      transformed.xz += uWind.xy*aL.x*(.4 + g + w*.5); transformed.y += aL.x*w*.2;`,
    fhead: 'varying vec3 vLC;',
    frag: `float ctr = step(.3, diffuseColor.r/max(vLC.r, 1e-3) - diffuseColor.g/max(vLC.g, 1e-3));
      diffuseColor.rgb = mix(diffuseColor.rgb*1.15, vec3(.9, .35, .3), ctr);`,
  }));
}

export class Leaves {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.a = []; this.i = []; this.R = rng(64); this.col = new THREE.Color(); }
  quad(c, U, V, n, tile, colr, sway = 0.04, k = 1, swayTop = sway) {
    const b = this.p.length / 3, ph = this.R(); this.col.set(colr).multiplyScalar(k);
    const l = Math.hypot(...n) || 1;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v]) => {
      this.p.push(c[0] + U[0] * u + V[0] * v, c[1] + U[1] * u + V[1] * v, c[2] + U[2] * u + V[2] * v);
      this.n.push(n[0] / l, n[1] / l, n[2] / l);
      this.uv.push((tile + 0.01 + (u * 0.5 + 0.5) * 0.98) / 4, 0.01 + (v * 0.5 + 0.5) * 0.98);
      this.c.push(this.col.r, this.col.g, this.col.b); this.a.push(v > 0 ? swayTop : sway, ph);
    });
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  /** Rounded clump of cards. */
  clump(x, y, z, rx, ry = rx, rz = rx, { col = 0x5aa040, bloom = null, n = 10, size = 0.8 } = {}) {
    const R = this.R, m = Math.max(4, Math.round(n * QK)), j = R() * 6;
    for (let i = 0; i < m; i++) {
      const dy = 1 - (1.6 * (i + 0.5)) / m, r = Math.sqrt(1 - dy * dy), a = i * 2.4 + j, d = [Math.cos(a) * r, dy, Math.sin(a) * r];
      const isB = bloom && (i % 2 === 0 || !col);
      const c = [x + d[0] * rx * 0.7, y + d[1] * ry * 0.7, z + d[2] * rz * 0.7], s = size * (0.4 + R() * 0.2);
      const t = [-Math.sin(a), 0, Math.cos(a)], up = [-d[0] * dy * 0.8 + 0.001, r + 0.3, -d[2] * dy * 0.8];
      const rot = (R() - 0.5) * 1.5, cs = Math.cos(rot) * s, sn = Math.sin(rot) * s;
      this.quad(c, t.map((v, q) => v * cs + up[q] * sn), t.map((v, q) => up[q] * cs - v * sn), [d[0], d[1] + 0.5, d[2]], isB ? 1 : 0, isB ? bloom : col, 0.04, 0.8 + 0.25 * (dy * 0.5 + 0.5));
    }
    // crossed fill
    for (const a of [j, j + 1.57]) this.quad([x, y, z], [Math.cos(a) * rx, 0, Math.sin(a) * rx], [0, ry, 0], [0, 1, 0], col ? 0 : 1, col || bloom, 0.02, 0.75);
  }
  /** Hanging curtain from a top point, facing yaw. */
  hang(x, y, z, yaw, w, h, { col = 0x5aa040, bloom = false } = {}) {
    const tx = Math.cos(yaw) * w * 0.5, tz = -Math.sin(yaw) * w * 0.5;
    this.quad([x, y - h / 2, z], [tx, 0, tz], [0, h / 2, 0], [Math.sin(yaw), 0.6, Math.cos(yaw)], bloom ? 3 : 2, col, 0.12 * Math.min(1.5, h), 1, 0);
  }
  build() {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry(), set = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    set('position', this.p, 3); set('normal', this.n, 3); set('uv', this.uv, 2); set('color', this.c, 3); set('aL', this.a, 2);
    g.setIndex(this.i); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material()); m.receiveShadow = true; m.castShadow = true; m.matrixAutoUpdate = false; m.name = 'cerulean-leaves'; m.userData.noReflect = true;
    return m;
  }
}
