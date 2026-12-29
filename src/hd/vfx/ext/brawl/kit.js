import * as THREE from 'three';
import { GEO } from '../../geo.js';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL, CARD } from '../../stage.js';
import { snd, faceCam, ring, groundRing, sparks, dust, gather, streak, pillar } from '../../kit.js';
import { takeMat, giveMat, ICON } from './mats.js';
import { G, mirror } from './geo.js';

export const P = {
  scuffle: [0x8a1c3a, 0xf0503c, 0xffa070, 0xfff0e0],
  bonk: [0xb02a6a, 0xff5f96, 0xffb0c4, 0xfff4f8],
  ram: [0xc05a10, 0xffa020, 0xffe070, 0xffffff],
  slam: [0x9a3a20, 0xf07a30, 0xffc060, 0xfff6dc],
  static: [0xd89a00, 0xffd820, 0xfff27a, 0xffffff],
  fang: [0xb8401a, 0xff8a2a, 0xffd27a, 0xffffff],
  fangG: [0xa01830, 0xff4a30, 0xffb050, 0xfff8e0],
  sever: [0x4a1a9a, 0x9a4aff, 0xd8a8ff, 0xffffff],
  severG: [0x6a0a6a, 0xe03ad0, 0xffa0f0, 0xffffff],
  steel: [0x4a5c90, 0x98b4d8, 0xdcecff, 0xffffff],
  steelG: [0x8a5a20, 0xe8b860, 0xfff0b8, 0xffffff],
  ki: [0xd0500c, 0xff9a14, 0xffd040, 0xfffbe0],
  kiG: [0xc01830, 0xff4a3a, 0xffb050, 0xfff8e0],
  sky: [0x3a6ad8, 0x78b0ff, 0xc8e4ff, 0xffffff],
  chop: [0xb0202a, 0xff5a30, 0xffb070, 0xfff6e8],
  kick: [0xb04a10, 0xffa41c, 0xffe070, 0xffffff],
  brk: [0xa81a3a, 0xff4a48, 0xffa860, 0xfff4e0],
  clay: [0x7a3040, 0xc85a3a, 0xe8905e, 0xffe0c0],
  earth: [0x6a5070, 0xb08868, 0xe0c098, 0xfff0d8],
  sweat: [0x1a4a9a, 0x58b0ff, 0xb0e4ff, 0xffffff],
};

// ---------- stage-managed objects ----------
class Item {
  constructor(S, kind, obj, o) {
    this.mat = takeMat(kind); this.u = this.mat.uniforms; this.mesh = obj(this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = o.order ?? 16;
    const pal = o.pal || PAL.hit, u = this.u;
    u.uC0.value.set(pal[0]); u.uC1.value.set(pal[1]); u.uC2.value.set(pal[2]); u.uC3.value.set(pal[3]); u.uAcc.value.set(o.acc ?? 0xfff4e0);
    u.uEro.value.set(0, o.op ?? 1, rand(0, 5), o.glow ?? 0.8); u.uK.value = 0; u.uKind.value = o.kind || 0;
    u.uExt.value.set(0, 0, 0, 0); u.uExt2.value.set(0, 0, 0, 0);
    this.mat.depthTest = o.depthTest ?? true;
    this.t = 0; this.life = o.life ?? 1; this.fn = o.fn; this.dead = false; this.speed = 1; this.extra = [];
    S.root.add(this.mesh); S.list.push(this);
  }
  set ero(v) { this.u.uEro.value.x = v; } get ero() { return this.u.uEro.value.x; }
  set op(v) { this.u.uEro.value.y = v; } get op() { return this.u.uEro.value.y; }
  set glow(v) { this.u.uEro.value.w = v; }
  set k(v) { this.u.uK.value = v; }
  set flash(v) { this.u.uExt.value.x = v; }
  set sheen(v) { this.u.uExt.value.y = v; }
  // Let a held object run out over `d` seconds, calling fn(f, k).
  release(d, fn) { this.t = 0; this.life = d; this.fn = fn || ((f, k) => { f.ero = k; }); return this; }
  // Dissolve out over the tail of a release.
  fade(k, a = 0.4) { const u = seg(k, a, 1); this.ero = u * 0.8; this.op = 1 - u * u; }
  kill() {
    if (this.dead) return; this.dead = true; this.mesh.removeFromParent(); giveMat(this.mat);
    for (const m of this.extra) giveMat(m);
    if (this.mesh.isInstancedMesh) this.mesh.dispose();
  }
}
const go = (f) => { f.fn?.(f, 0, 0); return f; };
const STYLE = { energy: 0, matte: 1 };

// A sculpted prop. `n` makes it instanced. Held props (no life) wait for release().
export function prop(S, geo, o = {}) {
  const mk = (m) => (o.n ? new THREE.InstancedMesh(geo, m, o.n) : new THREE.Mesh(geo, m));
  const f = new Item(S, 'prop', mk, { life: 8, order: 16, ...o });
  const st = STYLE[o.style || 'energy'];
  f.u.uExt.value.set(0, 0, st, rand(0, 5)); f.u.uExt2.value.set(0, o.alpha ?? (st ? 1 : 0.94), o.over || 0, 0);
  if (o.n) { f.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); const c = new THREE.Color(); for (let i = 0; i < o.n; i++) f.mesh.setColorAt(i, c.setScalar(rand(0.86, 1.1))); }
  const ink = o.ink ?? (o.n ? 0 : 0.022);
  if (ink > 0) {
    const m = takeMat('ink'); for (const k of ['uEro', 'uExt', 'uC0', 'uC1', 'uC2', 'uC3', 'uAcc']) m.uniforms[k] = f.u[k];
    m.uniforms.uExt2.value.set(ink, 1, o.over || 0, 0); m.depthTest = f.mat.depthTest;
    const hull = mk(m); hull.frustumCulled = false; hull.renderOrder = f.mesh.renderOrder - 0.5;
    if (o.n) { hull.instanceMatrix = f.mesh.instanceMatrix; hull.onBeforeRender = () => { hull.count = f.mesh.count; }; }
    f.mesh.add(hull); f.extra.push(m);
  }
  return go(f);
}
export function icon(S, kind, o = {}) {
  const f = new Item(S, 'card', (m) => new THREE.Mesh(GEO.quad(), m), { kind, life: 0.5, order: 26, depthTest: false, ...o });
  const e = o.ext || []; f.u.uExt.value.set(e[0] ?? 0, e[1] ?? 0, e[2] ?? 0, rand(0, 9));
  return go(f);
}

// Dome of hexagonal armor tiles. Set f.k to assemble and f.ero to break it up.
export function shell(S, o = {}) {
  const f = new Item(S, 'shell', (m) => new THREE.Mesh(GEO.dome(), m), { order: 15, ...o });
  f.u.uExt.value.set(0, -99, o.aspect || 1, rand(0, 5));
  return go(f);
}

// ---------- view helpers ----------
export function view(S) {
  const q = S.cam.quaternion;
  return { r: V(1, 0, 0).applyQuaternion(q), u: V(0, 1, 0).applyQuaternion(q), f: V(0, 0, 1).applyQuaternion(q) };
}
// +1 when the attack travels to the right on screen.
export const side = (C) => (C.dir.dot(view(C.S).r) >= 0 ? 1 : -1);
// Pull a point toward the camera; returns [point, scale] so it keeps its apparent size.
export function lift(S, p, d) {
  const to = S.cam.position.clone().sub(p), L = Math.max(0.5, to.length()), dd = Math.min(d, L * 0.5);
  return [p.clone().addScaledVector(to, dd / L), (L - dd) / L];
}
// Orient a prop in the view plane: local +X along screen angle `ang`, local +Z toward the camera.
// flip mirrors it so that +X runs the other way while +Y stays up and the same face shows. yaw/pitch turn it for depth.
const _e = new THREE.Euler(), _q = new THREE.Quaternion();
export function orient(S, m, ang, s, { flip = false, yaw = 0, pitch = 0 } = {}) {
  m.quaternion.copy(S.cam.quaternion);
  if (flip) { if (!m.userData.mirrored) { m.userData.mirrored = true; m.geometry = mirror(m.geometry); for (const c of m.children) c.geometry = m.geometry; } m.rotateY(Math.PI); }
  m.rotateZ(ang);
  if (yaw || pitch) m.quaternion.multiply(_q.setFromEuler(_e.set(pitch, flip ? -yaw : yaw, 0, 'YXZ')));
  if (s !== undefined) m.scale.setScalar(Math.max(0.001, s));
  return m;
}

// ---------- camera ----------
export const bulk = (s) => Math.max(s.h, Math.min(s.r, 3) * 1.35, 1.1);
// Scale for effects on a fighter: 1 for a starter-sized creature.
export const scaleOf = (s) => clamp(bulk(s) / 1.8, 0.8, 1.9);

// Frame `at` so that `size` meters fill the height. ang: 0 looks from the attacker's end, 90 is side-on.
export function frame(C, at, size, o = {}) {
  const { ang = 60, fov = 42, h = 0, push = -0.06, k = 3, cut = true, drift = 0 } = o;
  const tv = Math.tan((fov * Math.PI) / 360);
  let d = size / (2 * tv);
  const a = (ang * Math.PI) / 180;
  const dirv = C.dir.clone().multiplyScalar(-Math.cos(a)).add(V(Math.sin(a), 0, 0)).normalize();
  const pos = at.clone().addScaledVector(dirv, d); pos.y = Math.max(0.6, at.y + h * d * 0.1 + d * 0.06);
  const lim = C.B.arena?.camLimit;
  let f2 = fov;
  if (lim) { const r = Math.hypot(pos.x, pos.z); if (r > lim * 0.95) { pos.x *= (lim * 0.95) / r; pos.z *= (lim * 0.95) / r; const d2 = pos.distanceTo(at); f2 = Math.min(70, (Math.atan((tv * d) / d2) * 360) / Math.PI); d = d2; } }
  C.S.camSet(pos, at, f2, cut, k);
  if (push || drift) C.S.camSet(pos.clone().addScaledVector(dirv, -push * d).addScaledVector(C.dir, drift), at, f2, false, k);
  return { pos, at };
}
// Impact framing around the defender with room on the incoming side.
export function closeUp(C, o = {}) {
  const s = Math.max(bulk(C.D), bulk(C.A) * 0.8, 1.5), room = o.room ?? 2.3;
  const at = C.target().addScaledVector(C.dir, -s * (o.lead ?? 0.45)); at.y = Math.max(C.D.cy, s * 0.5) + (o.up || 0) * s;
  return frame(C, at, s * room * 0.93, { ang: 62, ...o });
}
export function heroShot(C, o = {}) {
  const s = Math.max(bulk(C.A), o.min || 0), at = C.home.clone().setY(Math.max(C.A.cy, s * 0.5) + (o.up || 0) * s);
  return frame(C, at, s * (o.room ?? 2.1) * (C.surge ? 1.25 : 1), { ang: 135, fov: 40, push: 0.08, ...o });
}
// Fit a set of world points in frame from the given angle. `fill` is the share of the frame they may use.
export function fit(C, pts, o = {}) {
  const { ang = 70, fov = 44, fill = 0.86, h = 0.3, min = 3 } = o;
  const asp = Math.max(1.6, C.S.cam.aspect || 1.78), tv = Math.tan((fov * Math.PI) / 360), th = tv * asp;
  const a = (ang * Math.PI) / 180, el = Math.atan(h * 0.1 + 0.06);
  const back = C.dir.clone().multiplyScalar(-Math.cos(a)).add(V(Math.sin(a), 0, 0)).normalize().multiplyScalar(Math.cos(el)).setY(Math.sin(el));
  const right = V().crossVectors(UP, back).normalize(), up = V().crossVectors(back, right);
  const at = V(); for (const p of pts) at.add(p); at.multiplyScalar(1 / pts.length);
  const rel = V(), kx = th * fill, ky = tv * fill;
  // each point bounds where the camera may sit; the bounds meet at the tightest fit
  let x0 = -1e9, x1 = 1e9, y0 = -1e9, y1 = 1e9;
  for (const p of pts) {
    rel.subVectors(p, at); const x = rel.dot(right), y = rel.dot(up), z = rel.dot(back);
    x0 = Math.max(x0, x + z * kx); x1 = Math.min(x1, x - z * kx);
    y0 = Math.max(y0, y + z * ky); y1 = Math.min(y1, y - z * ky);
  }
  at.addScaledVector(right, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2);
  const d = Math.max(min / (2 * tv), (x0 - x1) / 2 / kx, (y0 - y1) / 2 / ky);
  return frame(C, at, d * 2 * tv, { push: 0.03, ...o, ang, fov, h });
}
// Points bounding a fighter standing at p.
export function bounds(s, p, pad = 0.3, top = s.h) {
  const r = Math.max(Math.min(s.r, 3) * 0.9, s.h * 0.4) + pad;
  return [V(p.x - r, p.y, p.z), V(p.x + r, p.y, p.z), V(p.x, p.y, p.z - r), V(p.x, p.y, p.z + r), V(p.x - r, p.y + top, p.z), V(p.x + r, p.y + top, p.z), V(p.x, p.y + top, p.z - r), V(p.x, p.y + top, p.z + r)];
}
// Both fighters in frame, with `top` meters of headroom.
export function twoShot(C, o = {}) {
  const s = Math.max(bulk(C.A), bulk(C.D)), top = o.top ?? s * 1.5;
  const pts = [...bounds(C.A, C.at(-(o.back || 0)), 0.4), ...bounds(C.D, C.dh, 0.4)];
  pts.push(C.at(C.dist * 0.8, 0, top), C.at(C.dist * 0.3, 0, Math.max(C.A.h, top * 0.8)));
  return fit(C, pts, { drift: 0.5, fill: 0.84, ...o });
}

// ---------- body motion ----------
const _ax = V(), _off = V(), _q0 = new THREE.Quaternion();
// Tilt the attacker about its middle. pitch > 0 leans forward. Call after placing.
export function tilt(C, s, pitch, roll = 0, yaw = 0) {
  const o = s.c.obj, ln = lean(s);
  _q0.setFromEuler(C.rot0);
  _ax.crossVectors(UP, C.dir).normalize();
  _q.setFromAxisAngle(_ax, pitch * ln);
  if (roll) _q.premultiply(_q2.setFromAxisAngle(C.dir, roll * ln));
  if (yaw) _q.premultiply(_q2.setFromAxisAngle(UP, yaw));
  o.quaternion.copy(_q).multiply(_q0);
  _off.set(0, s.cy, 0).applyQuaternion(_q);
  o.position.x -= _off.x; o.position.y += s.cy - _off.y; o.position.z -= _off.z;
}
// Large creatures lean less.
export const lean = (s) => clamp(2.2 / bulk(s), 0.4, 1);
const _q2 = new THREE.Quaternion();
export const squash = (s, k) => s.c.obj.scale.set(s.s * (1 + k * 0.6), s.s * (1 - k), s.s * (1 + k * 0.6));
// Damped spring wobble starting at 1.
export const spring = (t, f = 30, d = 9) => Math.exp(-t * d) * Math.cos(t * f);

// Where the attacker stops, a little to the far side of the camera.
export function spot(C, gap = 0.3, off = 0.7) {
  const ra = Math.min(C.A.r, 2.4), rd = Math.min(C.D.r, 2.4);
  return C.at(Math.max(1.5, C.dist - (ra * 0.75 + rd * 0.75 + gap * (1 - Math.max(0, ra - 1.2) * 0.35))), -off * Math.min(ra, 1.8), 0);
}
// Height that brings a small attacker's middle up toward a tall defender.
export const reach = (C, k = 0.7) => clamp((C.D.cy - C.A.cy) * k, 0, 2.2);

export function trails(C, a, b, pal, d, o = {}) {
  const n = Math.max(2, cnt(o.n || 4)), w = Math.min(C.A.r, 1.6) * 0.8;
  for (let i = 0; i < n; i++) {
    const off = V(rand(-w, w), rand(-0.4, 0.5) * C.A.h, 0), A = a.clone().add(off), B = b.clone().add(off);
    streak(C.S, A, B, { c1: A.clone().lerp(B, 0.5).add(V(0, (o.hop || 0) * 2, 0)), pal, r: (o.r || 0.08) * scaleOf(C.A), life: d + 0.25, len: 0.7, ease: o.e || ease.in, glow: 0.7 });
  }
}
export async function dash(C, to, o = {}) {
  const { w = 0.22, d = 0.24, hop = 0.4, pal = PAL.hit, back = 0.6, cam = true } = o, S = C.S;
  if (cam) {
    const a = bulk(C.A), b = bulk(C.D);
    if (C.surge) heroShot(C, { ang: 60, room: 2.2 });
    // the stock chase shot crops high hops and mismatched or very large fighters
    else if (hop > 0.8 || Math.max(a, b) > 2.6 || Math.max(a, b) / Math.min(a, b) > 1.5) twoShot(C, { ang: 68, fov: 46, push: 0.04, k: 4, back: 0.6, drift: 0.3, top: Math.max(a, b) * 1.3 + hop });
    else C.shot('chase');
  }
  if (w) await C.windup(w, back, (k) => { if (!C.A.c.hd) squash(C.A, 0.12 * k); });
  C.o.scale.setScalar(C.A.s);
  dust(S, C.o.position, 6, { r: 0.5, sp: 3, dir: C.dir.clone().negate() });
  snd('whoosh'); C.play('attack', d + 0.4); C.A.c.move = 1;
  trails(C, C.mid(), to.clone().setY(to.y + C.A.cy), pal, d, { hop });
  await C.moveTo(to, d, { hop, e: ease.in, l1: 1.3 });
  C.A.c.move = 0;
}
export async function retreat(C, d = 0.36, hop = 0.5) {
  const q0 = C.o.quaternion.clone(), q1 = new THREE.Quaternion().setFromEuler(C.rot0), s0 = C.o.scale.clone();
  await C.moveTo(C.home, d, { hop, fn: (k) => { C.o.quaternion.slerpQuaternions(q0, q1, k); C.o.scale.set(lerp(s0.x, C.A.s, k), lerp(s0.y, C.A.s, k), lerp(s0.z, C.A.s, k)); } });
}
// Secondary jolt on the defender that does not spend the hit.
export function jolt(C, k = 0.8) { C.D.c.wobble = k; C.play('hit', 0.4, C.D, { power: 0.4 }); C.S.shake(0.3 * k); }

// ---------- graphic accents ----------
export function burst(S, p, r, o = {}) {
  const { pal = PAL.hit, life = 0.32, n = 10, inner = 0.36, sx = 1, sy = 1, glow = 0.7 } = o, roll = o.roll ?? rand(0, 6);
  return icon(S, ICON.burst, { pal, life, glow, order: o.order ?? 24, ext: [n, inner], fn: (f, k) => {
    f.mesh.position.copy(p); faceCam(S, f.mesh, roll); const s = r * (0.6 + 0.5 * ease.out(seg(k, 0, 0.3))); f.mesh.scale.set(s * sx, s * sy, 1); f.k = k;
  } });
}
export function lines(S, p, r, o = {}) {
  const { pal = PAL.hit, life = 0.35, n = 44, inner = 0.35, w = 0.22 } = o;
  return icon(S, ICON.lines, { pal, life, glow: o.glow ?? 0.6, order: o.order ?? 22, ext: [n, inner, w], fn: (f, k) => {
    f.mesh.position.copy(typeof p === 'function' ? p() : p); faceCam(S, f.mesh); f.mesh.scale.setScalar(r * (o.hold ? 1 : 0.8 + 0.3 * ease.out(k)));
    f.op = (o.a ?? 0.9) * (o.hold ? Math.min(1, k * 6, (1 - k) * 5) : 1 - seg(k, 0.4, 1));
  } });
}
export function thrust(S, p, r, ang, o = {}) {
  const { pal = PAL.hit, life = 0.35, n = 7, spread = 0.6 } = o;
  return icon(S, ICON.thrust, { pal, life, glow: o.glow ?? 0.8, order: 27, ext: [n, spread], fn: (f, k) => {
    f.mesh.position.copy(p); faceCam(S, f.mesh, ang); f.mesh.scale.setScalar(r); f.mesh.translateX(r * 0.7); f.k = k;
  } });
}
// Crescent smear swept about `c` in the view plane over `grow` seconds, ending at screen angle `head`.
// ccw: the head travels counter-clockwise.
export function smear(S, c, r, head, span, o = {}) {
  const { pal = PAL.hit, life = 0.32, w = 0.3, ccw = true, grow = 0.06 } = o;
  return icon(S, ICON.smear, { pal, life: life + grow, glow: o.glow ?? 0.9, order: o.order ?? 25, ext: [span, w, ccw ? 1 : -1], fn: (f) => {
    f.mesh.position.copy(c); faceCam(S, f.mesh, head); f.mesh.scale.setScalar(r / 0.9);
    const g = seg(f.t, 0, grow); f.u.uExt2.value.x = Math.max(0.02, g * g); f.k = seg(f.t, grow, grow + life);
  } });
}
// Rising chevrons kept to either flank of a fighter.
export function flanks(S, at, r, h, pal, n = 4, s = 0.42) {
  const rt = view(S).r.setY(0).normalize();
  for (let i = 0; i < n; i++) {
    const sd = i % 2 ? 1 : -1, d = i * 0.08, base = at.clone().addScaledVector(rt, sd * (r + (i >> 1) * 0.55 * s / 0.42));
    S.card(CARD.chevron, { pal, life: 0.75 + d, glow: 0.9, order: 26, fn: (f) => {
      const k = seg(f.t, d, d + 0.75); f.mesh.visible = k > 0;
      f.mesh.position.copy(base).setY(lerp(0.4, h + 0.6, ease.out(k)) - (i >> 1) * 0.3); faceCam(S, f.mesh); f.mesh.scale.setScalar(s); f.op = Math.sin(Math.PI * k);
    } });
  }
}
// Razor cut centred on p, `len` half length, `w` half thickness.
export function cleave(S, p, len, w, ang, o = {}) {
  const { pal = PAL.hit, life = 0.45 } = o, H = w * 3;
  return icon(S, ICON.cleave, { pal, life, glow: o.glow ?? 1, order: o.order ?? 28, ext: [0, 0.33], fn: (f, k) => {
    f.mesh.position.copy(p); faceCam(S, f.mesh, ang); f.mesh.scale.set(len, H, 1); f.u.uExt.value.x = ease.out(seg(k, 0, 0.2)); f.k = seg(k, 0.15, 1);
  } });
}
export function pierce(S, p, r, o = {}) {
  const roll = o.roll ?? rand(-0.4, 0.4);
  return icon(S, ICON.pierce, { pal: o.pal || PAL.hit, life: o.life || 0.3, glow: 1, order: 29, fn: (f, k) => { f.mesh.position.copy(p); faceCam(S, f.mesh, roll); f.mesh.scale.setScalar(r * (0.7 + 0.5 * ease.out(k))); f.k = k; } });
}
export function bolt(S, p, r, o = {}) {
  const roll = o.roll ?? rand(0, TAU);
  return icon(S, ICON.bolt, { pal: o.pal || P.static, life: o.life || 0.25, glow: 1.1, order: 29, fn: (f, k) => { f.mesh.position.copy(p); faceCam(S, f.mesh, roll); f.mesh.scale.set(r, r * 0.6, 1); f.op = k < 0.7 || Math.sin(f.t * 90) > 0 ? 1 : 0.2; } });
}
// Cartoon stars flung outward.
export function popStars(S, p, n, r, o = {}) {
  const v = view(S), pal = o.pal || PAL.gold; n = cnt(n);
  for (let i = 0; i < n; i++) {
    const a = (o.a0 ?? 0) + ((i + rand(0.2, 0.8)) / n) * (o.span ?? TAU), d = v.r.clone().multiplyScalar(Math.cos(a)).addScaledVector(v.u, Math.sin(a));
    const s = (o.s || 0.22) * rand(0.7, 1.25), sp = rand(-8, 8), L = r * rand(0.75, 1.1);
    icon(S, ICON.star, { pal, life: (o.life || 0.6) * rand(0.8, 1.1), glow: 0.5, order: 30, fn: (f, k) => {
      f.mesh.position.copy(p).addScaledVector(d, (o.r0 ?? 0.2) + L * ease.out(k)); f.mesh.position.y -= k * k * 0.5; faceCam(S, f.mesh, f.t * sp);
      f.mesh.scale.setScalar(Math.max(0.001, s * ease.back(seg(k, 0, 0.25)) * (1 - ease.in(seg(k, 0.6, 1)))));
    } });
  }
}
// A sticker that pops in above a fighter.
export function sticker(S, kind, follow, s, o = {}) {
  const { pal = PAL.hit, life = 0.8, pulse = 0.08, roll = 0 } = o;
  return icon(S, kind, { pal, life, glow: o.glow ?? 0.4, order: 32, ext: o.ext, fn: (f, k) => {
    f.mesh.position.copy(follow()); faceCam(S, f.mesh, roll + Math.sin(f.t * 20) * (o.wob || 0));
    f.mesh.scale.setScalar(Math.max(0.001, s * ease.back(seg(f.t, 0, 0.18)) * (1 + Math.sin(f.t * 22) * pulse) * (1 - ease.in(seg(k, 0.82, 1)))));
    o.fn?.(f, k);
  } });
}
export function crater(S, p, r, o = {}) {
  const rot = rand(0, TAU), heat = o.heat ?? 1;
  return icon(S, ICON.crater, { pal: [0x3a2a40, (o.pal || PAL.hit)[1], (o.pal || PAL.hit)[2], 0], acc: S.dustC, life: o.life || 3.2, glow: 1.6, order: 2, depthTest: true, ext: [heat], fn: (f, k) => {
    f.mesh.position.set(p.x, 0.08, p.z); f.mesh.rotation.set(-Math.PI / 2, 0, rot); f.mesh.scale.setScalar(r * (0.5 + 0.5 * ease.out(seg(f.t, 0, 0.12))));
    f.k = k; f.u.uExt.value.x = heat * (1 - seg(f.t, 0.1, o.cool || 1.1)); f.ero = seg(k, 0.65, 1);
  } });
}
export function fissure(S, a, b, w, o = {}) {
  const mid = a.clone().lerp(b, 0.5), d = b.clone().sub(a), L = Math.hypot(d.x, d.z) / 2, yaw = Math.atan2(-d.z, d.x), heat = o.heat ?? 1;
  return icon(S, ICON.fissure, { pal: [0x3a2a40, (o.pal || PAL.hit)[1], (o.pal || PAL.hit)[2], (o.pal || PAL.hit)[3]], life: o.life || 3, glow: 1.5, order: 2, depthTest: true, ext: [heat, 0], fn: (f, k) => {
    f.mesh.position.set(mid.x, 0.09, mid.z); f.mesh.rotation.set(-Math.PI / 2, 0, yaw); f.mesh.scale.set(L, w, 1);
    f.u.uExt.value.y = ease.out(seg(f.t, 0, 0.15)) * 1.05; f.u.uExt.value.x = heat * (1 - seg(f.t, 0.1, 1)); f.ero = seg(k, 0.65, 1);
  } });
}
export function pool(S, p, r, o = {}) {
  return icon(S, ICON.pool, { pal: o.pal || [0x1a1430, 0, 0, 0], life: o.life || 8, order: 3, depthTest: true, glow: o.glow ?? 0.6, ext: [o.dark ?? 0.5, o.core ?? 0.3], fn: (f, k, dt) => { f.mesh.position.set(p.x, 0.1, p.z); f.mesh.rotation.x = -Math.PI / 2; f.mesh.scale.setScalar(r); o.fn?.(f, k, dt); } });
}

// ---------- debris ----------
const _m = new THREE.Matrix4(), _s = V(), _dq = new THREE.Quaternion();
export const earthPal = (S) => (S.indoor ? [0x4a4868, 0x9a94a8, 0xd0c8d0, 0xffffff] : P.earth);
// Tumbling chunks in one instanced draw. `init(i)` may supply {p, v, s}.
export function debris(S, p, n, o = {}) {
  const N = o.exact ? n : cnt(n), { s = 0.15, sp = 5, up = 6, life = 1.3, geo = G.rock() } = o;
  const bits = [];
  for (let i = 0; i < N; i++) {
    const a = rand(0, TAU), v = V(Math.cos(a) * sp * rand(0.4, 1), up * rand(0.5, 1.2), Math.sin(a) * sp * rand(0.4, 1));
    if (o.dir) v.multiplyScalar(0.6).addScaledVector(o.dir, sp * rand(0.6, 1.2)).setY(up * rand(0.5, 1.2));
    const b = { p: p.clone().add(V(Math.cos(a) * (o.r || 0.3), 0, Math.sin(a) * (o.r || 0.3))), v, s: V(1, 1, 1).multiplyScalar(s * rand(0.5, 1.4)), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(0, 6), rand(0, 6), rand(0, 6))), ax: rdir(), w: rand(5, 14), life: life * rand(0.75, 1), ...o.init?.(i) };
    bits.push(b);
  }
  return prop(S, geo, { n: N, pal: o.pal || earthPal(S), style: o.style || 'matte', glow: o.glow ?? 0, life, order: 12, fn: (f, k, dt) => {
    bits.forEach((b, i) => {
      b.v.y -= 22 * dt; b.p.addScaledVector(b.v, dt);
      const fl = b.s.y * (o.floor ?? 0.5);
      if (b.p.y < fl && b.v.y < 0) { b.p.y = fl; b.v.y *= -0.35; b.v.x *= 0.6; b.v.z *= 0.6; b.w *= 0.5; }
      b.q.premultiply(_dq.setFromAxisAngle(b.ax, b.w * dt));
      const sc = Math.max(0.001, 1 - ease.in(seg(f.t, b.life * 0.7, b.life)));
      f.mesh.setMatrixAt(i, _m.compose(b.p, b.q, _s.copy(b.s).multiplyScalar(sc)));
    });
    f.mesh.instanceMatrix.needsUpdate = true; f.flash = (o.flash || 0) * (1 - seg(f.t, 0, 0.15));
  } });
}
// Ring of ground slabs heaved up around an impact.
export function heave(S, p, r, o = {}) {
  const n = Math.max(5, cnt(o.n || 9)), s = o.s || 0.8, life = o.life || 1.8, bits = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rand(-0.15, 0.15); bits.push({ a, r: r * rand(0.9, 1.1), s: s * rand(0.7, 1.2), t: rand(0.5, 0.9) }); }
  return prop(S, G.slab(), { n, pal: earthPal(S), acc: S.indoor ? 0xb0a8b8 : 0x6a9a40, style: 'matte', glow: 0, life, order: 12, fn: (f, k) => {
    const up = ease.back(seg(f.t, 0, 0.14)) * (1 - ease.in(seg(k, 0.7, 1)));
    bits.forEach((b, i) => {
      _off.set(p.x + Math.cos(b.a) * b.r, (up - 0.75) * 0.4 * b.s, p.z + Math.sin(b.a) * b.r);
      _dq.setFromEuler(_e.set(0, -b.a, -b.t * up, 'YZX'));
      f.mesh.setMatrixAt(i, _m.compose(_off, _dq, _s.set(b.s * 0.8, b.s, b.s * 1.3)));
    });
    f.mesh.instanceMatrix.needsUpdate = true;
  } });
}
// Rolling wall of dust.
export function dustWave(S, p, r, o = {}) {
  const N = cnt(o.n || 16), s = o.s || 0.8;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU + rand(-0.2, 0.2), c = Math.cos(a), sn = Math.sin(a), sp = (o.sp || 7) * rand(0.8, 1.2);
    S.P.add(SH.puff, V(p.x + c * r, s * 0.45, p.z + sn * r), V(c * sp, rand(0.3, 1.4), sn * sp), { c: o.c ?? S.dustC, s: s * 0.5, s1: s * rand(1, 1.5), grow: 1, life: rand(0.8, 1.3) * (o.l || 1), drag: 3.2, a: o.a ?? 0.75, spin: rand(-0.8, 0.8) });
  }
}
// Expanding skirt of energy on the ground.
export function shockSkirt(S, p, r, h, pal, life = 0.5) {
  return S.shape('energy', GEO.cyl(1.5), { pal, life, glow: 0.9, flow: [3, 0.6, 0, -2], mask: [0, 0.05, 0.9, 1.1], ext: [0, 0.6, 2, 0], fn: (f, k) => {
    f.mesh.position.set(p.x, 0, p.z); const e = ease.out(k), rr = r * (0.25 + 0.75 * e); f.mesh.scale.set(rr, h * (1 - k * 0.6), rr); f.ero = 0.1 + k * 0.9;
  } });
}
// Spikes of force erupting around a point.
export function spikes(S, p, n, len, o = {}) {
  const pal = o.pal || PAL.hit; n = cnt(n);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(0, 0.4), d = V(Math.cos(a), o.up ?? rand(0.5, 1.4), Math.sin(a)).normalize();
    const base = p.clone().add(V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(o.r || 0.5)), L = len * rand(0.6, 1.2), w = (o.w || 0.25) * rand(0.7, 1.2), dl = rand(0, 0.06), life = (o.life || 0.4) + dl;
    S.shape('energy', G.spike(), { pal, life, glow: 1, flow: [1, 0.8, 0, -2], mask: [0, 0.1, 0.2, 0.5], ext: [0, 0.85, 0, 0], fn: (f) => {
      const k = seg(f.t, dl, life); f.mesh.visible = k > 0; f.mesh.position.copy(base); f.mesh.quaternion.setFromUnitVectors(UP, d);
      const g = ease.out(seg(k, 0, 0.3)), ww = w * (1 - k * 0.7); f.mesh.scale.set(ww, L * g + 0.01, ww); f.ero = seg(k, 0.3, 1);
    } });
  }
}

// ---------- shared beats ----------
export function impact(C, p, K, pal, o = {}) {
  const S = C.S;
  burst(S, p, 1.25 * K, { pal, life: 0.3, ...o });
  ring(S, p, 2.3 * K, { pal, face: 'cam', life: 0.32, w: 0.22, depthTest: false, order: 23 });
  sparks(S, p, 22 * Math.min(K, 2), 15 * Math.sqrt(K), { pal, s: 0.05 * Math.sqrt(K) });
  S.post({ ab: 0.2 * (o.post ?? 1), blur: 0.25 * (o.post ?? 1), shock: 0.4 * (o.post ?? 1), at: p });
  S.grassWave(p, 5 * K, 0.6); S.light(p, pal[1], 90 * K);
}
export function surgeOn(C, pal) {
  if (!C.surge) return; const S = C.S, K = scaleOf(C.A);
  S.setDim(0.65); S.setVig(0.45);
  gather(S, () => C.mid(), 44, 3.5 * K, { pal, over: 0.3, s: 0.06 });
  groundRing(S, C.home, 6, { pal, life: 0.6 });
  aura(S, () => C.o.position, C.A, pal, 0.4, 0.9, { a: 0.6, front: false });
}
export function surgeHit(C, pal, p = C.target(), o = {}) {
  if (!C.surge) return; const S = C.S;
  S.post({ impact: 0.6, flash: 0.3, col: pal[2], blur: 0.7, ab: 0.8, shock: 1, at: p }); S.shake(1.3);
  for (let i = 0; i < 3; i++) S.after(i * 0.08, () => { groundRing(S, p, 6 + i * 3, { pal, life: 0.7 }); if (i < 2) ring(S, p, 4.5 + i * 2, { pal, face: 'cam', life: 0.45, w: 0.2 }); });
  lines(S, p, 12, { pal, life: 0.45, inner: 0.4, a: 0.6 });
  if (o.crater !== false) crater(S, p, 4.5, { pal, heat: 1.4, cool: 1.6 });
  if (o.beam) pillar(S, p, 1.8, 12, { pal, life: 0.9, glow: 1.3 });
  if (o.dust !== false) dustWave(S, p, 1.5, { n: 12, s: 0.65, sp: 11, a: 0.5, l: 0.75 });
  S.grassWave(p, 16, 1.1);
  sparks(S, p, 50, 24, { pal, s: 0.07, l: 1.5 });
  S.setDim(0, 2.5);
}
// Ki aura wrapped around a fighter: layered silhouettes behind it and a few licks at its flanks.
export function aura(S, follow, s, pal, life, K = 1, o = {}) {
  const R = Math.max(Math.min(s.r, 2.6) * 0.8, Math.min(s.h, 5) * 0.42) + 0.2, h = Math.min(s.h, 6) + 0.4;
  const glow = o.glow ?? 0.8, a = o.a ?? 0.9;
  // the card's core is half its width and the silhouette stands on y = -0.9
  const W = R * 2.5 * (0.6 + 0.4 * K), H = Math.max(h * 0.85, W * 0.8) * (0.6 + 0.4 * K);
  const layer = (m, op, order, depth, front = 0) => icon(S, ICON.aura, { pal, life, glow, order, depthTest: true, ext: [op, 0.6, front], fn: (f, k) => {
    const q = follow(), d = _off.set(q.x - S.cam.position.x, 0, q.z - S.cam.position.z).normalize(), g = ease.back(seg(f.t, 0, 0.25));
    const hh = H * m * g + 0.01, pulse = 1 + Math.sin(f.t * 30 + m) * 0.025;
    f.mesh.position.set(q.x, q.y + hh * 0.9 - 0.05, q.z).addScaledVector(d, R * depth);
    f.mesh.rotation.set(0, Math.atan2(-d.x, -d.z), 0);
    f.mesh.scale.set(W * m * pulse * (0.5 + 0.5 * g), hh, 1); f.ero = seg(k, 0.7, 1);
  } });
  const back = layer(1.12, a * 0.3, 7, 0.95);
  layer(1, a, 8, 0.75);
  if (o.front !== false) layer(1.05, a * 0.9, 12, -0.5, 1);
  return back;
}
