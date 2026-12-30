import * as THREE from 'three';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL } from '../../../stage.js';
import { snd, groundRing, ring, sparks, gather } from '../../../kit.js';
import { hull, body, shoot, shotA, shot2, shotD, dolly } from '../../earth/common.js';
import { prep, env, outBack, Q } from '../../nature/common.js';
import { camRight, camUp, camBack } from '../../mind/core.js';
import { skyDome } from '../../mind/solids.js';

export { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, snd, hull, body, shoot, shotA, shot2, shotD, dolly, prep, env, outBack, Q, camRight, camUp };

// deep, body, light, core
export const SPAL = {
  fire: [0xc01c0c, 0xff5e0c, 0xffa51c, 0xfff0b0],
  blaze: [0xb0101c, 0xff4a10, 0xffb020, 0xfff6c8],
  water: PAL.water,
  tide: PAL.surgewater,
  volt: [0xf09000, 0xffcc00, 0xfff070, 0xffffff],
  giga: [0x0a7a50, 0x3ee060, 0xd0ff58, 0xfdffe0],
  petal: [0xc02a68, 0xff5c94, 0xffb0cc, 0xfff4f8],
  sun: [0x5a9a14, 0xd8b810, 0xffe850, 0xffffe8],
  sunG: [0x2a9a40, 0x9ae040, 0xf4f080, 0xfffff0],
  sludge: [0x2c0a4a, 0x7a2aa8, 0xd070f0, 0xfbe0ff],
  toxic: [0x24063e, 0x8a1cc0, 0xe050e8, 0xffe0ff],
  terra: [0xa85a10, 0xf0a020, 0xffdc58, 0xfffbe0],
  magma: [0xb02008, 0xff6a14, 0xffc040, 0xfff6c8],
  air: [0x2a58c0, 0x58a8f0, 0xb8e4ff, 0xffffff],
  gale: [0x1e2444, 0x46557e, 0x8496c0, 0xdce8ff],
  buzz: [0x6a7a08, 0xc8d818, 0xf4f870, 0xffffe8],
  buzz2: [0xa04a08, 0xffa020, 0xffe080, 0xfffff0],
};

export const _p = V(), _d = V(), _n = V(), _s = V(), _q = new THREE.Quaternion();
export const around = (c, a, r, y = 0) => V(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r);
export const qbez = (a, c, b, t, out = V()) => { const s = 1 - t; return out.set(0, 0, 0).addScaledVector(a, s * s).addScaledVector(c, 2 * s * t).addScaledVector(b, t * t); };
export const bez = (a, b, c, d, t, out = V()) => { const s = 1 - t; return out.set(0, 0, 0).addScaledVector(a, s * s * s).addScaledVector(b, 3 * s * s * t).addScaledVector(c, 3 * s * t * t).addScaledVector(d, t * t * t); };
// +1 when the attack runs to the right on screen.
export const facing = (C) => (C.dir.dot(camRight(C.S, _n)) >= 0 ? 1 : -1);
export const scrAng = (S, d) => Math.atan2(d.dot(camUp(S, _n)), d.dot(camRight(S, _s)));
export const toCam = (S, p, out = V()) => out.subVectors(S.cam.position, p).normalize();
export const camAngle = (S, c) => Math.atan2(S.cam.position.z - c.z, S.cam.position.x - c.x);
// Effect scale that follows fighter size gently.
export const zk = (C) => clamp(Math.sqrt(C.a.k * C.d.k), 0.9, 1.35);

export const flashA = (C, col, v) => C.A.c.flash?.(col, v);
export const flashD = (C, col, v) => { C.dFlash = true; C.D.c.flash?.(col, v); };

/** Keep an open-ended effect so the wrapper removes it even if the move throws. */
export const hold = (C, f) => { (C._held ||= []).push(f); return f; };

/** Where a projectile leaves the attacker. */
export const muzzle = (C, k = 0.4) => C.face().addScaledVector(C.dir, k);

// ---------- beats ----------
export function charge(C, pal, dim = 0) {
  const S = C.S;
  if (!C.G) { if (dim) S.setDim(dim); return; }
  S.setDim(Math.max(0.65, dim)); S.setVig(0.45);
  gather(S, () => C.mid(), 36, 3 + C.a.r, { pal, over: 0.3, s: 0.06 });
  groundRing(S, C.home, 6, { pal, life: 0.6 });
}
/** Fire the hit and the shared impact dressing. Returns whether damage landed. */
export function strike(C, p, pal, k = 1) {
  const S = C.S, landed = C.hit();
  if (C.G) {
    S.post({ impact: 0.5, flash: 0.3, col: pal[2], blur: 0.65, ab: 0.75, shock: 1, at: p }); S.shake(1.3);
    for (let i = 0; i < 2; i++) S.after(i * 0.1, () => groundRing(S, p, 7 + i * 4, { pal, life: 0.7, w: 0.15 }));
    ring(S, p, 5, { pal, face: 'cam', life: 0.45, w: 0.18 });
    sparks(S, p, 40, 22, { pal, s: 0.07, l: 1.4 });
    S.grassWave(p, 16, 1.1);
  } else {
    S.post({ ab: 0.3 * k, blur: 0.25 * k, shock: 0.4 * k, at: p }); S.grassWave(p, 5 * k, 0.6);
    if (k > 1.2) S.shake(0.5 * k);
  }
  S.light(p, pal[1], 110 * k * C.K);
  return landed;
}
export const toss = (C, dur, h, fn) => C.tw(dur, (k, t) => { if (C.landed) C.D.c.obj.position.y = Math.max(0, Math.sin(Math.PI * t)) * h; fn?.(t); }, ease.lin);

/** Storm sky that follows camera cuts and always sits behind both fighters. */
export function overcast(C, life, pal, o = {}) {
  const S = C.S, f = skyDome(S, life, { pal, alpha: o.alpha ?? 0.8, inn: o.inn ?? 0.35, out: 0.5, r: 40, fade: 0.3, floor: 1, pull: 20, ...o });
  const fn = f.fn, fw = V(), q = V();
  f.fn = (f, k, dt) => {
    fn(f, k, dt); camBack(S, fw).negate();
    let d = 0; for (const s of [C.A, C.D]) d = Math.max(d, q.subVectors(s.c.obj.position, S.cam.position).dot(fw) + Math.min(s.r, 3));
    f.pull = Math.max(4, d + 3);
  };
  f.fn(f, 0, 0);
  return f;
}
