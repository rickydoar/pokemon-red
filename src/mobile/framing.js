import * as THREE from 'three';
import { clamp, angDiff } from '../core.js';
import { clearance } from '../hd/play/camera.js';

// Reframe outdoor conversations for portrait screens, where a side-on two-shot crops both speakers.
export function initFraming({ play, P }) {
  const rig = play.rig, converse = rig.converse.bind(rig);
  rig.converse = (A, n, again) => {
    const before = rig.shot;
    converse(A, n, again);
    const s = rig.shot, asp = rig.cam.aspect;
    if (!s || s === before || s.n !== n || asp >= 1) return;
    const dx = n.x - P.x, dz = n.z - P.z, sep = Math.hypot(dx, dz);
    if (A.indoor) { s.dist = Math.min(s.dist * 1.25, Math.max(s.dist, A.cam?.maxDist ?? 16)); return; }
    const axis = Math.atan2(dx, dz), side = Math.sign(angDiff(axis + Math.PI, s.yaw)) || 1;
    const th = Math.tan((s.fov * 1.25 * Math.PI) / 360) * asp; // the rig widens the lens 1.25x in portrait
    const eye = new THREE.Vector3(s.mid.x, s.mid.y + 0.8, s.mid.z);
    let best = null;
    for (const off of [0.6, 0.45, 0.8]) for (const sg of [side, -side]) {
      const yaw = axis + Math.PI + off * sg, pitch = Math.max(s.pitch, 0.2);
      const want = clamp((sep * Math.sin(off) * 0.5 + 0.9) / th + sep * 0.4, s.dist, 11);
      const free = clearance(A, eye, Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch), want, 0);
      const score = free / want - Math.abs(off - 0.6) * 0.5 - (sg === side ? 0 : 0.1);
      if (!best || score > best.score) best = { score, yaw, pitch, dist: Math.max(3, free) };
    }
    Object.assign(s, { yaw: best.yaw, pitch: best.pitch, dist: best.dist });
  };
}
