import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function noise(x, y, period = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const w = (n) => (period ? ((n % period) + period) % period : n);
  const x0 = w(xi), x1 = w(xi + 1), y0 = w(yi), y1 = w(yi + 1);
  return lerp(lerp(hash(x0, y0), hash(x1, y0), u), lerp(hash(x0, y1), hash(x1, y1), u), v);
}
export function fbm(x, y, oct = 4) { let a = 0.5, s = 0, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * noise(x * f + i * 17.3, y * f + i * 9.1); n += a; a *= 0.5; f *= 2.03; } return s / n; }
function tfbm(u, v, p, oct = 4) { let a = 0.5, s = 0, n = 0; for (let i = 0; i < oct; i++) { s += a * noise(u * p, v * p, p); n += a; a *= 0.5; p *= 2; } return s / n; }

// ---------- canvas textures ----------
const texCache = new Map();
function canvasTex(c, srgb, rep = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const HEIGHTS = {
  grain: (u, v) => tfbm(u, v, 8, 5),
  wood: (u, v) => { const plank = Math.floor(v * 8); const edge = (v * 8) % 1; return (edge < 0.06 ? 0 : 0.6) + 0.3 * tfbm(u * 0.25 + 0, v, 16, 3) * 0.5 + (hash(plank, 3) * 0.1) + 0.08 * Math.sin(u * 40 + noise(u * 4, v * 32, 32) * 8); },
  brick: (u, v) => { const row = Math.floor(v * 8); const bu = (u * 4 + (row % 2) * 0.5) % 1, bv = (v * 8) % 1; const m = bu < 0.05 || bv < 0.1; return m ? 0 : 0.6 + 0.2 * hash(Math.floor(u * 4 + (row % 2) * 0.5) % 4, row) + 0.2 * tfbm(u, v, 16, 3); },
  tile: (u, v) => { const row = Math.floor(v * 6); const bu = (u * 6 + (row % 2) * 0.5) % 1, bv = (v * 6) % 1; return (1 - bv) * 0.6 + Math.sin(bu * Math.PI) * 0.3 + 0.1 * tfbm(u, v, 16, 3); },
  paving: (u, v) => { const bu = (u * 3) % 1, bv = (v * 3) % 1; return (bu < 0.03 || bv < 0.03) ? 0.2 : 0.6 + 0.15 * hash(Math.floor(u * 3), Math.floor(v * 3)) + 0.25 * tfbm(u, v, 16, 4); },
  plaster: (u, v) => 0.62 + tfbm(u, v, 16, 4) * 0.25,
  soil: (u, v) => noise(u * 128, v * 128, 128) * 0.5 + hash(Math.floor(u * 256), Math.floor(v * 256)) * 0.2 + tfbm(u, v, 32, 2) * 0.3,
  beam: (u, v) => 0.55 + 0.25 * noise(u * 4, v * 64, 64) + 0.1 * tfbm(u, v, 16, 2),
  rock: (u, v) => Math.abs(tfbm(u, v, 4, 5) - 0.5) * 2 + tfbm(u, v, 16, 3) * 0.4,
  bark: (u, v) => noise(u * 16, v * 4, 16) * 0.6 + tfbm(u, v, 16, 3) * 0.4,
};
export function surface(kind, bump = 2) {
  if (texCache.has(kind)) return texCache.get(kind);
  const N = 256, f = HEIGHTS[kind];
  const h = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = f(x / N, y / N);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  const cc = mk(), nc = mk(), rc = mk();
  const ci = cc.getContext('2d').createImageData(N, N), ni = nc.getContext('2d').createImageData(N, N), ri = rc.getContext('2d').createImageData(N, N);
  const H = (x, y) => h[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, v = h[y * N + x];
    const g = kind === 'grain' ? 170 + v * 110 : kind === 'soil' ? 165 + v * 100 : kind === 'beam' ? 130 + v * 140 : kind === 'wood' || kind === 'brick' || kind === 'tile' || kind === 'paving' ? 120 + v * 140 : 110 + v * 150;
    ci.data[i] = ci.data[i + 1] = ci.data[i + 2] = clamp(g, 0, 255); ci.data[i + 3] = 255;
    const dx = (H(x + 1, y) - H(x - 1, y)) * bump, dy = (H(x, y + 1) - H(x, y - 1)) * bump;
    const l = Math.hypot(dx, dy, 1);
    ni.data[i] = (-dx / l * 0.5 + 0.5) * 255; ni.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; ni.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; ni.data[i + 3] = 255;
    ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = clamp(255 - (tfbm(x / N + 0.37, y / N, 4, 2) * 90), 0, 255); ri.data[i + 3] = 255;
  }
  cc.getContext('2d').putImageData(ci, 0, 0); nc.getContext('2d').putImageData(ni, 0, 0); rc.getContext('2d').putImageData(ri, 0, 0);
  const out = { map: canvasTex(cc, true), normalMap: canvasTex(nc, false), roughnessMap: canvasTex(rc, false) };
  texCache.set(kind, out);
  return out;
}
export function glowTex(kind = 'soft') {
  const key = 'g' + kind;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  if (kind === 'soft') { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  else if (kind === 'star') { const r = g.createRadialGradient(64, 64, 0, 64, 64, 40); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 0); g.quadraticCurveTo(68, 60, 128, 64); g.quadraticCurveTo(68, 68, 64, 128); g.quadraticCurveTo(60, 68, 0, 64); g.quadraticCurveTo(60, 60, 64, 0); g.fill(); }
  else if (kind === 'ring') { const r = g.createRadialGradient(64, 64, 36, 64, 64, 62); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.8, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  else if (kind === 'leaf') { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(64, 64, 54, 22, 0.6, 0, 7); g.fill(); }
  else if (kind === 'smoke') { const R = rng(4); for (let i = 0; i < 26; i++) { const x = 40 + R() * 48, y = 40 + R() * 48, s = 18 + R() * 20; const r = g.createRadialGradient(x, y, 0, x, y, s); r.addColorStop(0, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); } }
  else if (kind === 'foliage') {
    const R = rng(9);
    for (let i = 0; i < 260; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * 52; const x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d; const l = 120 + (i / 260) * 110 + R() * 25; g.fillStyle = `rgb(${l},${l},${l})`; g.beginPath(); g.ellipse(x, y, 7.5, 4, a + R() * 1.5, 0, 7); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texCache.set(key, t); return t;
}

// ---------- geometry batching ----------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
export function prep(geo, color, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, uv = 0, ao = 0, parent } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.scale(sx, sy, sz);
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(1, 1, 1));
  if (parent) _m.premultiply(parent);
  g.applyMatrix4(_m);
  const pos = g.attributes.position, nor = g.attributes.normal, n = pos.count;
  if (uv) {
    const a = g.attributes.uv.array;
    for (let i = 0; i < n; i++) {
      const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      if (ny > nx && ny > nz) { a[i * 2] = px / uv; a[i * 2 + 1] = pz / uv; }
      else { a[i * 2] = (nx > nz ? pz : (nx > 0.3 ? (px + pz) * 0.7 : px)) / uv; a[i * 2 + 1] = py / uv; }
    }
  }
  const col = new Float32Array(n * 3); _c.set(color);
  const base = parent ? parent.elements[13] : 0;
  for (let i = 0; i < n; i++) {
    const k = ao ? 0.55 + 0.45 * smooth(0, ao, pos.getY(i) - base) : 1;
    col[i * 3] = _c.r * k; col[i * 3 + 1] = _c.g * k; col[i * 3 + 2] = _c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.clearGroups();
  return g;
}

export const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
  cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
  cone: new THREE.CylinderGeometry(0, 0.5, 1, 12),
  sph: new THREE.SphereGeometry(0.5, 14, 10),
  ico: new THREE.IcosahedronGeometry(0.5, 1),
  blob: new THREE.SphereGeometry(0.5, 8, 6),
};

export class Batch {
  constructor() { this.parts = {}; this.parent = null; }
  at(x, y, z, ry, fn) { const prev = this.parent; this.parent = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); fn(); this.parent = prev; }
  add(mat, geo, color, x, y, z, sx, sy, sz, o = {}) {
    if (mat === 'wood' && Math.min(sx, sy, sz) < 0.6 && [sx, sy, sz].sort((a, b) => a - b)[1] < 1.0 || (mat === 'wood' && Math.max(sx, sz) < 3 && sy > 1.2)) mat = 'beam';
    (this.parts[mat] ||= []).push(prep(geo, color, x, y, z, { sx, sy, sz, uv: mat === 'glow' || mat === 'plain' ? 0 : 2.4, parent: this.parent, ...o }));
  }
  box(mat, c, x, y, z, w, h, d, o) { this.add(mat, G.box, c, x, y, z, w, h, d, o); }
  cyl(mat, c, x, y, z, r, h, o) { this.add(mat, G.cyl, c, x, y, z, r * 2, h, r * 2, o); }
  sph(mat, c, x, y, z, r, sy = 1, o) { this.add(mat, G.sph, c, x, y, z, r * 2, r * 2 * sy, r * 2, o); }
  build(group, mats, shadow = true) {
    for (const [k, list] of Object.entries(this.parts)) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mats[k]);
      mesh.castShadow = shadow && k !== 'glow'; mesh.receiveShadow = k !== 'glow';
      group.add(mesh); list.forEach((g) => g.dispose());
    }
    this.parts = {};
    return group;
  }
}

let MATS;
export function worldMats() {
  if (MATS) return MATS;
  const std = (k, r = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, ...surface(k, k === 'grain' ? 1.2 : 3), ...extra });
  MATS = {
    plaster: std('plaster', 0.95, { normalScale: new THREE.Vector2(0.4, 0.4) }), beam: std('beam', 0.8), wood: std('wood', 0.8), brick: std('brick', 0.9),
    tile: std('tile', 0.6), paving: std('paving', 0.85), rock: std('rock', 0.95), bark: std('bark', 1),
    plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.7 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(3.2, 3.2, 3.2) }),
  };
  return MATS;
}

export function patch(x, y, z, r, op = 0.5) {
  const m = new THREE.Mesh(G.shadowQuad ||= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    G['sh' + op] ||= new THREE.MeshBasicMaterial({ map: glowTex(), color: 0x000000, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.position.set(x, y + 0.03, z); m.scale.set(r * 2, 1, r * 2); return m;
}

export function signTex(text, { bg = '#1b2a24', fg = '#fff4dc', w = 512, h = 128, size = 56 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = fg; g.font = `800 ${size}px "Avenir Next", "Trebuchet MS", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 3, w - 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- game clock & tweens ----------
export const clock = { t: 0, scale: 1, skip: false, stop: 0 };
const tweens = new Set();
export const ease = { lin: (t) => t, out: (t) => 1 - (1 - t) ** 3, in: (t) => t * t * t, io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2), back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2 };
export function anim(dur, fn, e = ease.io) { if (clock.skip) { fn?.(1, 1); return Promise.resolve(); } return new Promise((res) => tweens.add({ t: 0, dur: Math.max(dur, 0.001), fn, e, res })); }
export const wait = (s) => anim(s, null);
export function tickTweens(dt) {
  for (const tw of [...tweens]) {
    tw.t += dt; const k = Math.min(1, tw.t / tw.dur);
    tw.fn?.(tw.e(k), k);
    if (k >= 1) { tweens.delete(tw); tw.res(); }
  }
}

export const input = { keys: new Set(), pressed: new Set(), dragX: 0, dragY: 0, wheel: 0 };
export function initInput(el) {
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (['Space', 'Tab', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  addEventListener('keyup', (e) => input.keys.delete(e.code));
  addEventListener('blur', () => input.keys.clear());
  let down = false;
  el.addEventListener('pointerdown', (e) => { down = true; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointerup', () => { down = false; }); el.addEventListener('pointercancel', () => { down = false; }); el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('pointermove', (e) => { if (down) { input.dragX += e.movementX; input.dragY += e.movementY; } });
  el.addEventListener('wheel', (e) => { input.wheel += e.deltaY; }, { passive: true });
}
export const held = (...c) => c.some((k) => input.keys.has(k));
export const hit = (...c) => { for (const k of c) if (input.pressed.has(k)) { input.pressed.delete(k); return true; } return false; };
export function axis() {
  const x = (held('KeyD', 'ArrowRight') ? 1 : 0) - (held('KeyA', 'ArrowLeft') ? 1 : 0);
  const y = (held('KeyW', 'ArrowUp') ? 1 : 0) - (held('KeyS', 'ArrowDown') ? 1 : 0);
  return !x && !y && input.stick ? input.stick : { x, y };
}
