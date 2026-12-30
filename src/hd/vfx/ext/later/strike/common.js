import * as THREE from 'three';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL } from '../../../stage.js';
import { snd, faceCam, ring, groundRing, star, flare, sparks, glints, dust, gather, leaves, pillar, cracks } from '../../../kit.js';
import { view, side, tilt, squash, spring, retreat, jolt, burst, lines, thrust, smear, pierce, bolt, popStars, crater, fissure, debris, heave, dustWave, shockSkirt,
  spikes, aura, surgeOn as brawlSurge, surgeHit, flanks, orient, prop } from '../../brawl/kit.js';
import { measure, topOf, baseOf, bodyH, sizeOf, scaleOf, radOf, reachOf, hullOf as hull0, flash, expr, unexpr, onEnd, unhide, motes, shards, puffs, orbiters, spiral,
  feed, scatter, twinkles, dizzy, blaze } from '../../mind/common.js';
import { untint } from '../../mind/core.js';
import { R, ribbon, bez, bez3, line, PROF } from '../../mind/ribbons.js';
import { G as SPR, spr } from '../../mind/sprites.js';
import { wave, arcs, glintLine, veil, rays, crackGlass } from '../../mind/cards.js';
import { hull } from '../../earth/common.js';
import { ghostSource } from '../../mind/ghost.js';
import { solid, glyph, CARD } from './mats.js';
import { GEO } from './geo.js';

export { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL, snd, faceCam, ring, groundRing, star, flare, sparks, glints, dust, gather, leaves, pillar, cracks,
  side, squash, spring, burst, lines, thrust, smear, pierce, bolt, popStars, crater, fissure, debris, heave, dustWave, shockSkirt, spikes, aura, surgeHit, flanks, orient,
  prop, topOf, baseOf, bodyH, sizeOf, reachOf, flash, expr, onEnd, motes, shards, puffs, orbiters, spiral, feed, scatter, twinkles, dizzy, blaze, R, ribbon, bez, bez3,
  line, SPR, spr, wave, arcs, glintLine, veil, rays, crackGlass, hull, glyph, CARD, GEO };

export const PI = Math.PI;
// Hull points of a fighter standing at `at`, which may be airborne.
export const hullOf = (s, pad = 0, top = 0, at = s.home) => { const h = hull0(s, pad, top, at); if (at.y) for (const p of h) p.y += at.y; return h; };
export const acc2 = (t) => t * t;
export const accel = (t) => t * 0.4 + t * t * 0.6;
export const pop = (k) => (k <= 0 ? 0.001 : Math.max(0.001, ease.back(Math.min(1, k))));
const env = (k, i = 0.15, o = 0.3) => Math.min(seg(k, 0, i), 1 - seg(k, 1 - o, 1));
export const FEATHER = [0xffffff, 0xdcecff, 0xa8c8f0];

// ---------- setup ----------
// Attach sizing and bookkeeping to the context.
export function prep(C) {
  measure(C);
  C.sg = C.surge; C.ka = scaleOf(C.A); C.kd = scaleOf(C.D);
  C.ra = radOf(C.A); C.rd = radOf(C.D);
  C.across = V(-C.dir.z, 0, C.dir.x);
  C.back3 = C.dir.clone().negate();
  // tilt() pivots the attacker about its middle, which shifts its origin.
  const inv = new THREE.Quaternion().setFromEuler(C.rot0).invert();
  C.mid = (s = C.A) => (s === C.A ? V(0, s.cy, 0).applyQuaternion(inv).applyQuaternion(s.c.obj.quaternion).add(s.c.obj.position) : s.c.obj.position.clone().setY(s.c.obj.position.y + s.cy));
  return C;
}
export function hold(C, f) { (C._held ||= []).push(f); return f; }
export function cleanup(C) {
  for (const f of C._held || []) if (!f.dead && f.held) f.kill();
  for (const f of C._end || []) { try { f(); } catch (e) { console.error(e); } }
  untint(C); unexpr(C); unhide(C);
}
// A solid owned by this move.
export const mk = (C, geo, o) => hold(C, solid(C.S, geo, o));
// Depth pull that keeps an overlay prop clear of both fighters.
export const over = (C) => 2.5 + Math.min(3, Math.max(C.ra, C.rd));

export function ghosts(C) { const g = ghostSource(C.A.c); onEnd(C, () => g.release()); return g; }
export function hide(C, s = C.A) {
  if (!C._vis) { C._vis = new Map(); onEnd(C, () => { for (const [o, v] of C._vis) o.visible = v; }); }
  if (!C._vis.has(s.c.obj)) C._vis.set(s.c.obj, s.c.obj.visible);
  s.c.obj.visible = false;
}
export function show(C, s = C.A) { if (C._vis?.has(s.c.obj)) s.c.obj.visible = C._vis.get(s.c.obj); }

// ---------- view ----------
// Screen-space frame around p. x runs along the attack on screen, y up, z toward the camera.
export function plane(C, p) {
  const S = C.S, v = view(S), sd = side(C), q = S.cam.quaternion.clone(), o = p.clone();
  return {
    o, v, sd, q,
    at: (x, y = 0, z = 0, out = V()) => out.copy(o).addScaledVector(v.r, x * sd).addScaledVector(v.u, y).addScaledVector(v.f, z),
    dir: (a, out = V()) => out.copy(v.r).multiplyScalar(Math.cos(a) * sd).addScaledVector(v.u, Math.sin(a)),
    ang: (a) => (sd > 0 ? a : PI - a),
  };
}
const _m4 = new THREE.Matrix4(), _x = V(), _y = V(), _z = V(), _q = new THREE.Quaternion(), _t = V();
// Point local +Y along d, turning local +Z toward `face`.
export function aimY(m, d, face = UP, roll = 0) {
  _y.copy(d).normalize(); _x.crossVectors(_y, face);
  if (_x.lengthSq() < 1e-8) _x.crossVectors(_y, Math.abs(_y.x) < 0.9 ? _t.set(1, 0, 0) : _t.set(0, 0, 1));
  _x.normalize(); _z.crossVectors(_x, _y);
  m.quaternion.setFromRotationMatrix(_m4.makeBasis(_x, _y, _z));
  if (roll) m.quaternion.multiply(_q.setFromAxisAngle(UP, roll));
  return m;
}
const XAX = V(1, 0, 0);
// Point local +X along d, keeping local +Y near `up`.
export function aimX(m, d, up = UP, roll = 0) {
  _x.copy(d).normalize(); _z.crossVectors(_x, up);
  if (_z.lengthSq() < 1e-8) _z.set(0, 0, 1);
  _z.normalize(); _y.crossVectors(_z, _x);
  m.quaternion.setFromRotationMatrix(_m4.makeBasis(_x, _y, _z));
  if (roll) m.quaternion.multiply(_q.setFromAxisAngle(XAX, roll));
  return m;
}
export const size = (m, s) => { m.scale.setScalar(Math.max(0.001, s)); return m; };

// ---------- camera ----------
// Closest camera that holds every point, centred exactly on them. Same conventions as the earth pack's shoot().
function fitCam(C, pts, yaw, pitch, fov, fill) {
  const a = C.S.cam.aspect || 1.78, asp = C.directed && a < 1.6 ? a * (1.6 / a) ** 0.75 : Math.max(0.8, a);
  const t0 = Math.tan((fov * PI) / 360) * Math.min(fill, 1.02) * 0.95, tv = t0 * 0.92, th = t0 * asp;
  const off = C.dir.clone().multiplyScalar(-Math.cos(yaw)); off.x += Math.sin(yaw); off.normalize().multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch));
  const fw = off.clone().negate(), rt = fw.clone().cross(UP).normalize(), up = rt.clone().cross(fw);
  let xr = -1e9, xl = -1e9, yt = -1e9, yb = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of pts) {
    const x = p.dot(rt), y = p.dot(up), z = p.dot(fw);
    xr = Math.max(xr, x - th * z); xl = Math.max(xl, -x - th * z); yt = Math.max(yt, y - tv * z); yb = Math.max(yb, -y - tv * z);
    z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  const zm = (z0 + z1) / 2, cz = Math.min(-(xr + xl) / (2 * th), -(yt + yb) / (2 * tv), zm - 1.5);
  const look = V().addScaledVector(rt, (xr - xl) / 2).addScaledVector(up, (yt - yb) / 2).addScaledVector(fw, zm);
  const d = zm - cz, pos = look.clone().addScaledVector(off, d);
  const lim = C.B.arena?.camLimit || 22; // arenas keep scenery outside ~r=22
  if (Math.hypot(pos.x, pos.z) > lim * 0.97) {
    let s = 1; for (let i = 0; i < 20 && Math.hypot(pos.x, pos.z) > lim * 0.97; i++) { s *= 0.93; pos.copy(look).addScaledVector(off, d * s); }
    fov = Math.min(75, (Math.atan(Math.tan((fov * PI) / 360) / s) * 360) / PI);
  }
  pos.y = Math.max(0.45, pos.y);
  return { pos, look, fov };
}
// Cut to a shot holding `pts`, then drift.
export function shoot(C, pts, o = {}) {
  const { yaw = 1.1, pitch = 0.12, fov = 44, fill = 0.86, orbit = 0.12, push = 0.06, k = 2 } = o;
  const a = fitCam(C, pts, yaw, pitch, fov, fill), b = fitCam(C, pts, yaw + orbit, pitch, fov, fill * (1 + push));
  C.cam(a.pos, a.look, a.fov, true, k);
  C.cam(b.pos, b.look, b.fov, false, k);
  return a;
}
// yaw: 0 behind the attacker, PI/2 side-on, PI in front of the attacker.
export const camA = (C, o = {}) => shoot(C, [...hullOf(C.A, o.pad ?? 0.5, o.top || 0), C.at(C.ra + (o.lead ?? 0.8), 0, C.A.cy), ...(o.pts || [])], { yaw: PI - 0.95, pitch: 0.05, fov: 40, orbit: -0.1, push: 0.08, k: 3, ...o });
export const cam2 = (C, o = {}) => shoot(C, [...hullOf(C.A, 0.3 + (o.pad || 0), o.topA || 0, C.at(-(o.back ?? 0.3))), ...hullOf(C.D, 0.4 + (o.pad || 0), o.topD || 0, C.at(C.dist + (o.past ?? 0.4))), C.at(C.dist / 2, 0, Math.max(topOf(C.A), topOf(C.D)) + (o.top || 0)), ...(o.pts || [])], { yaw: 1.2, pitch: 0.1, fov: 42, fill: 1.0, orbit: 0.1, ...o });
// Impact shot around the defender. r: room for the effect around `at`. with: include the attacker standing there.
export function camD(C, o = {}) {
  const at = o.at || C.target(), r = o.r ?? Math.max(sizeOf(C.D), 1.6) * 0.9, yaw = o.yaw ?? 1.15;
  const rt = C.dir.clone().multiplyScalar(Math.sin(yaw)).add(V(Math.cos(yaw), 0, 0)).normalize();
  const rx = o.rx ?? r, ry = o.ry ?? r;
  const pts = [...hullOf(C.D, 0.3), at.clone().addScaledVector(rt, rx), at.clone().addScaledVector(rt, -(o.lead ?? rx)), at.clone().setY(at.y + ry), at.clone().setY(Math.max(-0.2, at.y - ry)), ...(o.pts || [])];
  if (o.with) {
    const big = sizeOf(C.A) - sizeOf(C.D) > 1.2, c = o.with.clone().setY(o.with.y + C.A.cy);
    for (const h of hullOf(C.A, 0.1, 0, o.with)) pts.push(big ? h.lerp(c, 0.3) : h);
  }
  return shoot(C, pts, { pitch: 0.08, fov: 42, orbit: 0.08, push: 0.06, k: 3, fill: 0.97, ...o, yaw });
}

// ---------- motion ----------
// Where a melee attacker stops, `gap` clear of the defender and a little to the far side.
export function spot(C, gap = 0.3, off = 0.7) {
  const a = Math.min(reachOf(C.A, C.dir), 2.6), d = Math.min(reachOf(C.D, C.back3), 2.6);
  return C.at(Math.max(1.2, C.dist - (a * 0.85 + d * 0.85 + gap)), -off * Math.min(C.ra, 1.6), 0);
}
// Spot beyond the defender, for moves that pass through.
export function past(C, gap = 1, off = 0.5) {
  const a = Math.min(reachOf(C.A, C.back3), 2.4), d = Math.min(reachOf(C.D, C.dir), 2.4);
  return C.at(C.dist + a * 0.8 + d * 0.8 + gap, -off * Math.min(C.ra, 1.6), 0);
}
export const lift = (C, k = 0.7) => clamp((C.D.cy - C.A.cy) * k, 0, 2.2);
// Place the attacker and lean it.
export function pose(C, p, pitch = 0, roll = 0, yaw = 0) { C.o.position.copy(p); tilt(C, C.A, pitch, roll, yaw); }
export const midOf = (s, p) => V(p.x, p.y + s.cy, p.z);

// Speed streaks riding a straight or arced dash.
export function trails(C, a, b, pal, d, o = {}) {
  const n = Math.max(2, cnt(o.n || 5)), w = Math.min(C.ra, 1.6) * 0.8, h = bodyH(C.A);
  for (let i = 0; i < n; i++) {
    const off = V(rand(-w, w), rand(-0.45, 0.5) * h, rand(-0.3, 0.3)), A = a.clone().add(off), B = b.clone().add(off);
    const path = o.c ? bez(A, o.c.clone().add(off), B) : o.hop ? bez(A, A.clone().lerp(B, 0.5).add(V(0, o.hop * 2, 0)), B) : line(A, B);
    ribbon(C.S, path, { st: o.st ?? R.line, pal, w: (o.w || 0.07) * C.ka * rand(0.7, 1.3), life: d * 1.8, win: 0.8, ease: o.e || ease.in, n: o.c || o.hop ? 20 : 6, delay: rand(0, 0.04) });
  }
}
export async function dash(C, to, o = {}) {
  const { w = 0.2, d = 0.22, hop = 0.4, pal = PAL.hit, back = 0.6 } = o, S = C.S;
  if (o.cam !== false) cam2(C, { yaw: 1.05, push: 0.06, k: 4, top: hop + 0.3, back: 0.7 });
  if (w) await C.windup(w, back, (k) => { if (!C.A.c.hd) squash(C.A, 0.12 * k); });
  C.o.scale.setScalar(C.A.s);
  if (baseOf(C.A) < 0.3) dust(S, C.o.position, 6, { r: 0.5, sp: 3, dir: C.back3 });
  snd('whoosh'); C.play('attack', d + 0.4); C.A.c.move = 1;
  trails(C, C.mid(), midOf(C.A, to), pal, d, { hop, st: o.st, w: o.tw });
  await C.moveTo(to, d, { hop, e: ease.in, l1: 1.3 });
  C.A.c.move = 0;
}
// Leave the target and pull the camera back a little.
export async function home(C, d = 0.36, hop = 0.5) {
  const B = C.B;
  if (B.kind === 'custom' && B.tPos && C.o.position.distanceTo(C.home) > 2) {
    const look = B.tLook.clone().addScaledVector(C.dir, -0.8), pos = B.tPos.clone().sub(B.tLook).multiplyScalar(1.3).add(look);
    const a = C.S.cam.aspect || 1.78; // the stage widens the lens again on narrow screens
    const fov = C.directed && a < 1.6 ? (Math.atan(Math.tan((B.tFov * PI) / 360) / (1.6 / a) ** 0.75) * 360) / PI : B.tFov;
    C.cam(pos, look, fov, false, 4);
  }
  await retreat(C, d, hop);
}
export function knock(C, k = 0.8) { if (!C.missed && !C.immune) jolt(C, k); }

// ---------- beats ----------
export function charge(C, pal, dim = 0) {
  if (C.sg) brawlSurge(C, pal); else if (dim) C.S.setDim(dim);
}
export function hitFx(C, p, K, pal, o = {}) {
  const S = C.S, k = o.post ?? 1;
  if (o.burst !== false) burst(S, p, 1.2 * K, { pal, life: 0.28, ...o });
  if (o.ring !== false) ring(S, p, 2.2 * K, { pal, face: 'cam', life: 0.32, w: 0.2, depthTest: false, order: 23 });
  sparks(S, p, 20 * Math.min(K, 2), 15 * Math.sqrt(K), { pal, s: 0.05 * Math.sqrt(K), dir: o.dir, spread: o.spread ?? 0.8 });
  S.post({ ab: 0.22 * k, blur: 0.25 * k, shock: 0.4 * k, at: p });
  S.grassWave(p, 5 * K, 0.6); S.light(p, pal[1], 90 * K);
}
// Fire the hit; returns whether it took effect.
export function land(C) { C.hit(); return C.connected; }

// ---------- graphics ----------
/**
 * Blade cut centred on p. len: half length, w: half width.
 * With `hang`, a hairline appears first and tears open after that many seconds.
 */
export function cut(S, p, len, w, ang, o = {}) {
  const { pal = PAL.hit, life = 0.45, hang = 0, grow = 0.07, delay = 0 } = o, H = Math.max(w * 2.6, len * 0.12), total = delay + hang + grow + life;
  return glyph(S, CARD.cut, { pal, life: total, glow: o.glow ?? 1, order: o.order ?? 28, z: 0, w: (o.bend || 0) / H, b: [w / H, hang ? 0 : 1, o.rag ?? 0.25, 0], fn: (f) => {
    const t = f.t - delay; f.mesh.visible = t >= 0;
    f.mesh.position.copy(p); faceCam(S, f.mesh, ang); f.mesh.scale.set(len, H, 1);
    f.A.z = ease.out(seg(t, 0, grow));
    if (hang) f.B.y = ease.out(seg(t, hang, hang + 0.08));
    f.A.y = ease.in(seg(t, hang + grow + life * 0.25, hang + grow + life)) * 0.7 + seg(t, hang + grow, hang + grow + life) * 0.3;
    f.op = 1 - seg(t, hang + grow + life * 0.7, hang + grow + life);
  } });
}
export function cross(S, p, r, o = {}) {
  const { pal = PAL.hit, life = 0.55, delay = 0 } = o;
  return glyph(S, CARD.cross, { pal, life: life + delay, glow: o.glow ?? 1, order: o.order ?? 28, w: o.w ?? 0.11, fn: (f) => {
    const t = f.t - delay, k = seg(t, 0, life); f.mesh.visible = t >= 0;
    f.mesh.position.copy(p); faceCam(S, f.mesh, o.roll || 0); f.mesh.scale.setScalar(r * (0.95 + 0.15 * ease.out(k)));
    f.A.z = ease.out(seg(t, 0, 0.1)); f.A.y = seg(k, 0.35, 1); f.op = 1 - seg(k, 0.75, 1);
  } });
}
// Screen-filling speed lines behind the action.
export function rush(C, pal, life, o = {}) {
  const S = C.S, cam = S.cam, d = o.d || cam.position.distanceTo(C.B.tLook || C.target()) + 6;
  const hh = Math.tan((cam.fov * PI) / 360) * d, hw = hh * (cam.aspect || 1.78);
  const v = view(S), at = cam.position.clone().addScaledVector(v.f, -d), q = cam.quaternion.clone();
  q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), (o.ang ?? (side(C) > 0 ? 0 : PI))));
  return glyph(S, CARD.rush, { pal, life, order: 5, depthTest: true, glow: 0.6, z: o.n || 26, w: o.clear ?? 0.25, fn: (f, k) => {
    f.mesh.position.copy(at); f.mesh.quaternion.copy(q); f.mesh.scale.set(hw * 1.3, hh * 1.3, 1); f.op = (o.a ?? 0.7) * env(k, 0.15, 0.4);
  } });
}
export function vortex(S, p, r, o = {}) {
  return glyph(S, CARD.spiral, { pal: o.pal, life: o.life || 0.5, order: o.order ?? 24, depthTest: o.depthTest ?? false, z: o.n || 4, w: o.spin ?? 3, glow: 0.9, fn: (f, k) => {
    f.mesh.position.copy(typeof p === 'function' ? p() : p);
    if (o.face) f.mesh.lookAt(_t.copy(f.mesh.position).add(o.face)); else faceCam(S, f.mesh);
    f.mesh.scale.setScalar(r * (0.5 + 0.6 * ease.out(seg(k, 0, 0.5)))); f.A.y = seg(k, o.hold ?? 0.3, 1);
  } });
}
export function clang(S, p, r, o = {}) {
  return glyph(S, CARD.clang, { pal: o.pal, life: o.life || 0.4, order: 27, z: o.n || 8, fn: (f, k) => {
    f.mesh.position.copy(p); faceCam(S, f.mesh); f.mesh.scale.setScalar(r * lerp(0.3, 1.25, ease.out(k))); f.A.y = k; f.op = 1 - seg(k, 0.6, 1);
  } });
}
export function split(S, p, r, ang, o = {}) {
  return glyph(S, CARD.split, { pal: o.pal, life: o.life || 0.5, order: 24, fn: (f, k) => { f.mesh.position.copy(p); faceCam(S, f.mesh, ang); f.mesh.scale.setScalar(r); f.A.y = k; } });
}
export function rune(S, p, r, life, o = {}) {
  return glyph(S, CARD.rune, { pal: o.pal, life, order: o.face ? 6 : 3, depthTest: true, z: o.spin ?? 1.5, glow: o.glow ?? 1, fn: (f, k) => {
    if (o.face) { f.mesh.position.copy(p); faceCam(S, f.mesh); } else { f.mesh.position.set(p.x, 0.12, p.z); f.mesh.rotation.set(-PI / 2, 0, 0); }
    f.mesh.scale.setScalar(r * (0.85 + 0.15 * ease.out(seg(k, 0, 0.3)))); f.A.y = ease.out(seg(f.t, 0, 0.4)); f.op = (o.op ?? 1) * (1 - seg(k, 0.75, 1));
  } });
}
// A sticker that pops in at `at` (point or getter).
export function emblem(S, kind, at, s, o = {}) {
  return glyph(S, kind, { pal: o.pal, life: o.life || 0.8, glow: o.glow ?? 0.6, order: 32, fn: (f, k) => {
    f.mesh.position.copy(typeof at === 'function' ? at() : at); faceCam(S, f.mesh, o.roll || 0);
    const g = Math.max(0.001, s * pop(seg(f.t, 0, 0.18)) * (1 - ease.in(seg(k, 0.8, 1))) * (1 + Math.sin(f.t * 18) * (o.pulse ?? 0.04)));
    f.mesh.scale.set(g * (o.flip ? -1 : 1), g, 1); o.fn?.(f, k);
  } });
}
// Ribbon trailing a mover that covers `path` in `dur` seconds.
export function trail(S, path, dur, o = {}) {
  const len = o.len || 0.5, e = o.e || ease.lin, tail = o.tail ?? dur * len + 0.05;
  return ribbon(S, path, { st: R.line, ...o, life: dur + tail, fn: (r, k, t) => {
    const h = t < dur ? e(t / dur) : 1 + ((t - dur) / tail) * len; r.b = Math.min(1, h); r.a = h - len; r.ero = seg(t, dur, dur + tail) * 0.6;
  } });
}
// Helix ribbons wrapped around the segment a..b, following getters.
export function coil(S, a, b, r0, r1, life, o = {}) {
  const n = o.n || 3, out = [], get = (x) => (typeof x === 'function' ? x() : x), T = V(), X = V(), Y = V();
  for (let i = 0; i < n; i++) {
    const ph = (i / n) * TAU;
    out.push(ribbon(S, (u, p, r) => {
      const A = get(a), B = get(b); T.subVectors(B, A).normalize();
      X.crossVectors(Math.abs(T.y) > 0.95 ? XAX : UP, T).normalize(); Y.crossVectors(T, X);
      const an = ph + u * (o.turns || 2) * TAU + r.t * (o.spin ?? 18), rr = lerp(r0, r1, u) * (o.scale ? o.scale() : 1);
      return p.lerpVectors(A, B, u).addScaledVector(X, Math.cos(an) * rr).addScaledVector(Y, Math.sin(an) * rr);
    }, { st: o.st ?? R.silk, pal: o.pals ? o.pals[i % o.pals.length] : o.pal, w: o.w || 0.12, life, n: 40, prof: PROF.leaf, I: o.I ?? 0.9, op: o.op,
      fn: (r, k) => { r.a = seg(k, 0.7, 1); r.b = ease.out(seg(k, 0, 0.25)); r.ero = seg(k, 0.7, 1) * 0.7; } }));
  }
  return out;
}
// Chips of light or matter.
export function chips(S, p, n, sp, s, cols, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) {
    const v = rdir(sp * rand(0.4, 1)); if (o.dir) v.multiplyScalar(0.7).addScaledVector(o.dir, sp * rand(0.4, 1)); v.y += o.up || 0;
    S.P.add(SH.shard, p, v, { c: cols[i % cols.length], s: s * rand(0.6, 1.3), s1: s * 0.4, life: rand(0.4, 0.75) * (o.l || 1), g: o.g ?? 14, drag: 2, spin: rand(-12, 12), I: o.I ?? 0.5 });
  }
}
// A lance of energy driven from a to b.
export function lance(S, a, b, r0, r1, pal, o = {}) {
  return S.tube('energy', { a, b, pal, life: o.life || 0.6, r0, r1, lo: !!o.lo, flow: [3, 0.2, o.twist ?? 0.8, -3], mask: [0, 0.15, 0.5, 0.6], ext: [0, 0.8, 1, 0], glow: o.glow ?? 1.1, order: o.order ?? 14,
    fn: (f, k) => { f.win(seg(k, 0.35, 1), ease.out(seg(k, 0, 0.25))); f.ero = seg(k, 0.35, 1); } });
}
