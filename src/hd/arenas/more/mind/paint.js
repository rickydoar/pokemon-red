import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { toon } from '../../../shared.js';
import { canvasTexture } from '../../../town/tex.js';
import { LIGHT_GLSL, yawOf, Q } from './kit.js';

// Hand-painted panels, scrolls and cloth, packed into one atlas and drawn as one mesh.

export class Atlas {
  constructor(W = 2048, H = 2048) {
    this.k = Q < 0.7 ? 0.5 : 1; this.W = W; this.H = H;
    this.c = document.createElement('canvas'); this.c.width = W * this.k; this.c.height = H * this.k;
    this.g = this.c.getContext('2d'); this.g.scale(this.k, this.k);
    this.g.fillStyle = '#30283a'; this.g.fillRect(0, 0, W, H);
    this.x = 0; this.y = 0; this.row = 0; this.R = rng(8);
  }
  add(w, h, fn, clear = false) {
    const pad = 8;
    if (this.x + w + pad * 2 > this.W) { this.x = 0; this.y += this.row; this.row = 0; }
    if (this.y + h + pad * 2 > this.H) console.warn('atlas overflow');
    const x = this.x + pad, y = this.y + pad; this.x += w + pad * 2; this.row = Math.max(this.row, h + pad * 2);
    const g = this.g; g.save(); g.beginPath(); g.rect(x - 4, y - 4, w + 8, h + 8); g.clip(); g.translate(x, y); if (clear) g.clearRect(x - 4, y - 4, w + 8, h + 8); fn(g, w, h, this.R); g.restore();
    return [(x + 1) / this.W, 1 - (y + h - 1) / this.H, (x + w - 1) / this.W, 1 - (y + 1) / this.H];
  }
  texture() { if (!this.t) { this.t = canvasTexture(this.c); this.t.anisotropy = 4; } return this.t; }
}

/** Collects textured quads in a Kit's current frame. */
export class Panels {
  constructor() { this.P = []; this.N = []; this.T = []; this.C = []; this.A = []; this.I = []; this.R = rng(5); }
  /**
   * Quad centred on (x,y) in the local XY plane, facing +Z. `lit` 0..1 mixes toward self-illumination.
   * sway > 0 lets it hang and ripple from its top edge. `pin` 1 also pins the left edge.
   */
  quad(K, r, x, y, z, w, h, { lit = 0, sway = 0, pin = 0, nu = sway ? 5 : 1, nv = sway ? 10 : 1, flip = false, gain = 1 } = {}) {
    const base = this.P.length / 3, yaw = yawOf(K), ph = this.R() * 6.28, e = K.M.elements, sc = Math.hypot(e[0], e[1], e[2]);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = K.world(x + (u - 0.5) * w, y + (0.5 - v) * h, z);
      this.P.push(p.x, p.y, p.z); this.N.push(Math.sin(yaw), 0, Math.cos(yaw));
      this.T.push(r[0] + (r[2] - r[0]) * (flip ? 1 - u : u), r[3] + (r[1] - r[3]) * v);
      this.C.push(gain, gain, gain);
      const wt = pin ? (0.25 + 0.75 * u) * (0.3 + 0.7 * v) : v * v * 0.8 + v * 0.2;
      this.A.push(sway * wt * sc, ph + v * 4 + u * 1.5, lit, v);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; this.I.push(a, a + nu + 1, a + nu + 2, a, a + nu + 2, a + 1); }
  }
  build(L, atlas, key) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aA', new THREE.Float32BufferAttribute(this.A, 4)); g.setIndex(this.I); g.computeBoundingSphere();
    const wave = 'float ph = uTime*2.1 - aA.y; float gust = .65+.35*sin(uTime*.6+aA.y*.7);';
    const m = toon({
      map: atlas.texture(), vertexColors: true, key: 'mind-panels-' + key, side: THREE.DoubleSide, soft: 0.3, trans: 0.4, amb: 1.15, alphaTest: 0.5, uniforms: { ...L },
      vhead: 'attribute vec4 aA; uniform float uExcite; varying float vLit;',
      vnorm: `if (aA.x > 0.) { ${wave} objectNormal = normalize(objectNormal + vec3(cos(ph), sin(ph)*.6, sin(ph*.7))*min(aA.x*2.,.5)); }`,
      vert: `vLit = aA.z; if (aA.x > 0.) { ${wave} float amp = aA.x*gust*(1.+uExcite*1.5);
        transformed += normal*amp*(sin(ph)*.8+.4+sin(ph*2.3)*.25) + vec3(normal.z,0.,-normal.x)*amp*.3*sin(ph*.6); }`,
      fhead: LIGHT_GLSL + 'varying float vLit;',
      outc: `vec3 lit = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse*max(keyAt(vHdW),.5) + diffuseColor.rgb*(lamps(vHdW)+bounceAt(vHdW, vec3(0.)));
        vec3 self = diffuseColor.rgb*(.96+.04*sin(uTime*3.+vHdW.x*.5))*(1.+uExcite*.3);
        outgoingLight = hazeAt(mix(lit, self, vLit), vHdW);`,
    });
    const o = new THREE.Mesh(g, m); o.name = 'panels'; o.matrixAutoUpdate = false;
    return o;
  }
}

// ---------- brushes ----------
/** Tapered ink stroke through points [[x,y],...]. */
export function stroke(g, pts, w0, w1 = w0 * 0.2, col = '#1a1420') {
  g.fillStyle = col;
  const n = 40, P = (t) => {
    const s = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(s)), u = s - i;
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
    const cr = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u);
    return [cr(0), cr(1)];
  };
  for (let i = 0; i <= n; i++) { const t = i / n, [x, y] = P(t), w = (w0 + (w1 - w0) * t) * (0.6 + 0.4 * Math.min(1, t * 8)); g.beginPath(); g.arc(x, y, Math.max(0.5, w / 2), 0, 6.3); g.fill(); }
}
export function enso(g, x, y, r, w, col = '#1a1420', a0 = -1.2) {
  g.fillStyle = col;
  for (let i = 0; i <= 160; i++) {
    const t = i / 160, a = a0 + t * 5.6, ww = w * (t < 0.08 ? 0.7 + t * 4 : 1.02 - t * 0.85), rr = r * (1 + 0.03 * Math.sin(t * 5));
    g.beginPath(); g.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, Math.max(0.6, ww / 2), 0, 6.3); g.fill();
  }
}
/** Three-comma crest: round heads whose tails sweep out along the rim. */
export function tomoe(g, x, y, r, col) {
  g.fillStyle = col;
  for (let k = 0; k < 3; k++) {
    const a0 = (k / 3) * Math.PI * 2 - Math.PI / 2, hr = 0.3, hd = 0.44, span = 2.2;
    const P = (a, d) => [x + Math.cos(a) * d * r, y + Math.sin(a) * d * r];
    g.beginPath();
    for (let i = 0; i <= 30; i++) { const t = i / 30; g.lineTo(...P(a0 + t * span, hd + hr + (1 - hd - hr) * Math.sqrt(t))); }
    for (let i = 30; i >= 0; i--) { const t = i / 30, o = hd + hr + (1 - hd - hr) * Math.sqrt(t); g.lineTo(...P(a0 + t * span, o - 2 * hr * (1 - t) ** 2.2)); }
    g.fill();
    g.beginPath(); g.arc(...P(a0, hd), hr * r, 0, 6.3); g.fill();
  }
}
export function mottle(g, w, h, R, n = 60, a = 0.05) {
  for (let i = 0; i < n; i++) { g.fillStyle = R() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.beginPath(); g.ellipse(R() * w, R() * h, 10 + R() * w * 0.2, 6 + R() * h * 0.1, R() * 3, 0, 6.3); g.fill(); }
}
export function disc(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
export function vgrad(g, w, h, stops) { const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c)); g.fillStyle = gr; g.fillRect(-4, -4, w + 8, h + 8); }

/** Layered ink mountains. */
export function inkPeaks(g, w, y, amp, R, col, n = 3) {
  const pk = Array.from({ length: n }, () => [R() * w, 0.5 + R() * 0.6, w * (0.15 + R() * 0.25)]);
  const gr = g.createLinearGradient(0, y - amp, 0, y + amp * 0.6); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(-4, y + amp);
  for (let x = -4; x <= w + 4; x += 4) { let h = 0; for (const [px, ph, pw] of pk) h = Math.max(h, ph * Math.exp(-(((x - px) / pw) ** 2))); g.lineTo(x, y - h * amp - Math.sin(x * 0.11) * amp * 0.04 - R() * 2); }
  g.lineTo(w + 4, y + amp); g.fill();
}
/** Gnarled branch with clusters of needles or blossoms. */
export function branch(g, pts, w, R, { ink = '#2a2028', leaf = '#2f5a48', leaf2 = '#4a7a58', blossom = false, s = 1 } = {}) {
  stroke(g, pts, w, w * 0.25, ink);
  const tips = [pts[pts.length - 1]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i], a = -Math.PI / 2 + (R() - 0.5) * 2.6, l = 50 * s * (0.7 + R() * 0.6);
    const e = [x + Math.cos(a) * l, y + Math.sin(a) * l * 0.7];
    stroke(g, [[x, y], [(x + e[0]) / 2 + (R() - 0.5) * 14, (y + e[1]) / 2], e], w * 0.45, w * 0.15, ink); tips.push(e);
  }
  for (const [x, y] of tips) for (let i = 0; i < 26; i++) {
    const a = R() * 6.28, d = R() * 34 * s, px = x + Math.cos(a) * d * 1.4, py = y + Math.sin(a) * d * (blossom ? 0.8 : 0.45);
    if (blossom) { for (let k = 0; k < 5; k++) disc(g, px + Math.cos(k * 1.257) * 5 * s, py + Math.sin(k * 1.257) * 5 * s, 4.5 * s, i % 3 ? leaf : leaf2); disc(g, px, py, 2.5 * s, '#c0405a'); }
    else { g.fillStyle = i % 3 ? leaf : leaf2; g.beginPath(); g.ellipse(px, py, 16 * s, 8 * s, 0, Math.PI, 0); g.fill(); }
  }
}
