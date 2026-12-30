import { Kit } from '../../hd/town/kit.js';
import { mesh } from '../../hd/town/mat.js';
import { anim, ease } from '../../core.js';
import { hasBlock, blockView } from './traversal/blocks.js';
import { createMount } from './traversal/mount.js';
import { gateway } from './traversal/gate.js';
import { hasSite, buildSite } from './traversal/sites.js';

// Shared models for traversal: cut trees, boulders, barriers, the surf mount and gateways.
// The models live in ./traversal/.

export { gateway };

/** View of one obstacle: { obj, clear(), reset(open) }. */
export function makeBlock(A, b) {
  const obj = b.model?.(A, b);
  if (!obj) return hasBlock(b.kind) ? blockView(A, b) : null;
  // models supplied by a chapter keep their plain exit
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

/** The mount the player rides while surfing: { obj, seat, update(dt, speed, A) }. */
export function makeMount() { return createMount(); }

/** Marks a portal in the first chapter's overworld. */
export function makeAnchor(A, p) {
  if (p.bare) return null;
  if (!p.build && hasSite(p.link) && A.world) return buildSite(A, p);
  const K = new Kit(11);
  if (p.build) p.build(K, A, p);
  else if (p.link === 'sea_n') { K.mat(0xe85a40); K.torus(0, 0.2, 0, 0.5, 0.16); }
  else gateway(K, 2.4);
  const m = mesh(K), back = p.back2 ?? 1.5, x = p.x - Math.sin(p.yaw) * back, z = p.z - Math.cos(p.yaw) * back;
  m.position.set(x, A.ground(p.x, p.z), z); m.rotation.y = p.yaw; A.scene.add(m);
  return m;
}
