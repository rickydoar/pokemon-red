import * as THREE from 'three';
import { Kit, FX } from '../../hd/town/kit.js';
import { mesh } from '../../hd/town/mat.js';
import { anim, ease } from '../../core.js';

// Shared models for traversal: cut trees, boulders, barriers, the surf mount and gateways.

const cache = {};
const model = (k, fn) => { if (!cache[k]) { const K = new Kit(7); fn(K); cache[k] = mesh(K); } return cache[k].clone(); };

const MODELS = {
  cut: (K) => {
    K.mat(0x7a5236, 'wood'); K.cyl(0, -0.2, 0, 0.22, 0.14, 1.5, 8);
    K.rod([0, 0.9, 0], [0.5, 1.4, 0.1], 0.08, 0.05, 6); K.rod([0, 1.0, 0], [-0.45, 1.5, -0.1], 0.08, 0.05, 6);
    for (const [x, y, z, r, c] of [[0, 1.9, 0, 0.85, 0x4f9a3c], [0.6, 1.6, 0.15, 0.55, 0x62ac44], [-0.6, 1.7, -0.1, 0.55, 0x468c38], [0.1, 2.5, 0, 0.55, 0x74bc4c], [0, 1.6, 0.55, 0.5, 0x58a040]]) { K.mat(c, 'leaf'); K.ball(x, y, z, r, r * 0.85, r, 10, 7, { wob: 0.12 }); }
  },
  strength: (K) => {
    K.mat(0x9a9084, 'stone'); K.ball(0, 0.75, 0, 1.25, 1.05, 1.15, 12, 8, { wob: 0.14 });
    K.mat(0x857c72, 'stone'); K.ball(0.7, 0.4, 0.5, 0.6, 0.5, 0.6, 8, 6, { wob: 0.15 }); K.ball(-0.7, 0.35, -0.3, 0.55, 0.45, 0.5, 8, 6, { wob: 0.15 });
  },
  gate: (K) => {
    for (const s of [-1, 1]) { K.mat(0x5a6070); K.box(s * 1.5, 1.3, 0, 0.4, 2.6, 0.5); K.mat(0xff5040, 'plain', FX.glow); K.box(s * 1.5, 2.7, 0, 0.3, 0.2, 0.3); }
    K.mat(0x8a90a0); for (let i = 0; i < 4; i++) K.box(0, 0.5 + i * 0.55, 0, 2.8, 0.18, 0.18);
  },
};

/** View of one obstacle: { obj, clear() }. */
export function makeBlock(A, b) {
  let obj = b.model?.(A, b);
  if (!obj && MODELS[b.kind]) obj = model(b.kind, MODELS[b.kind]);
  if (!obj) return null;
  const y = A.ground(b.x, b.z);
  obj.position.set(b.x, y, b.z); obj.rotation.y = b.yaw || 0;
  if (b.scale) obj.scale.setScalar(b.scale);
  A.scene.add(obj);
  const s0 = obj.scale.x;
  return {
    obj,
    async clear() {
      if (b.kind === 'strength') {
        const [dx, dz] = b.push || [Math.sin(b.yaw || 0) * 3, Math.cos(b.yaw || 0) * 3];
        await anim(0.9, (k) => { obj.position.x = b.x + dx * k; obj.position.z = b.z + dz * k; obj.rotation.z = Math.sin(k * 20) * 0.04; obj.scale.setScalar(s0 * (k > 0.75 ? 1 - (k - 0.75) * 4 : 1)); });
      } else if (b.kind === 'cut') await anim(0.5, (k) => { obj.rotation.z = k * 1.3; obj.scale.setScalar(s0 * (1 - k * 0.95)); }, ease.in);
      else await anim(0.6, (k) => { obj.position.y = y - k * 3; });
      obj.visible = false;
    },
    reset(open) { obj.visible = !open; obj.position.set(b.x, y, b.z); obj.rotation.set(0, b.yaw || 0, 0); obj.scale.setScalar(s0); },
  };
}

/** The mount the player rides while surfing. */
export function makeMount() {
  const obj = new THREE.Group();
  obj.add(model('mount', (K) => {
    K.mat(0x4a90d8, 'plain', FX.gloss); K.ball(0, 0.1, 0, 1.0, 0.55, 1.5, 14, 10);
    K.mat(0xf0e0b8); K.ball(0, -0.05, 0.35, 0.85, 0.45, 1.25, 12, 8);
    K.mat(0x8a8494, 'stone'); K.ball(0, 0.45, -0.2, 0.85, 0.4, 1.0, 12, 8);
    K.mat(0x4a90d8, 'plain', FX.gloss); K.tube([[0, 0.2, 1.1], [0, 0.9, 1.6], [0, 1.6, 1.7]], 0.28, 10); K.ball(0, 1.8, 1.85, 0.38, 0.34, 0.48, 12, 8);
    for (const s of [-1, 1]) { K.ball(s * 1.05, 0, 0.6, 0.5, 0.1, 0.3, 8, 5); K.ball(s * 0.9, 0, -0.9, 0.4, 0.1, 0.28, 8, 5); K.mat(0x1a1a24); K.ball(s * 0.3, 1.88, 2.05, 0.06, 0.09, 0.06, 6, 4); K.mat(0x4a90d8, 'plain', FX.gloss); }
  }));
  let t = 0;
  return { obj, seat: 0.7, update(dt, sp, A) { t -= dt; if (sp > 1 && t <= 0) { t = 0.25; A.water?.ripple?.(obj.position.x, obj.position.z, 0.8); } } };
}

/** A gateway arch. Opening faces +Z. */
export function gateway(K, w = 3, col = 0x8a5a38, roof = 0xb8402e) {
  for (const s of [-1, 1]) {
    K.mat(0xa8a094, 'stone'); K.box(s * w, 0.3, 0, 1.1, 1.0, 1.1);
    K.mat(col, 'wood'); K.box(s * w, 2.4, 0, 0.6, 3.6, 0.6);
    K.mat(0xffd890, 'plain', FX.glow); K.ball(s * (w - 0.6), 3.3, 0.2, 0.22, 0.28, 0.22, 8, 6);
  }
  K.mat(col, 'wood'); K.box(0, 4.2, 0, w * 2 + 1.6, 0.5, 0.7);
  K.mat(roof, 'shingle'); K.rbox(0, 4.75, 0.45, w * 2 + 2.4, 0.2, 1.3, 0.5); K.rbox(0, 4.75, -0.45, w * 2 + 2.4, 0.2, 1.3, -0.5);
}

/** Marks a portal in the first chapter's overworld. */
export function makeAnchor(A, p) {
  if (p.bare) return null;
  const K = new Kit(11);
  if (p.build) p.build(K, A, p);
  else if (p.link === 'sea_n') { K.mat(0xe85a40); K.torus(0, 0.2, 0, 0.5, 0.16); }
  else gateway(K, 2.4);
  const m = mesh(K), back = p.back2 ?? 1.5, x = p.x - Math.sin(p.yaw) * back, z = p.z - Math.cos(p.yaw) * back;
  m.position.set(x, A.ground(p.x, p.z), z); m.rotation.y = p.yaw; A.scene.add(m);
  return m;
}
