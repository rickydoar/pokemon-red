import * as THREE from 'three';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH } from '../../stage.js';
import { snd, groundRing, sparks, gather, chevrons } from '../../kit.js';
import { MP, camRight, camUp } from './core.js';
import { G, spr } from './sprites.js';
import { R, ribbon, bez, line, helix, PROF } from './ribbons.js';
import { aura } from './shapes.js';

// ---------- body measures ----------
const probes = new WeakMap();

// Silhouette of a fighter in its current pose, relative to its origin.
// Bind-pose bounds mislead for coiled serpents and hovering birds, so skinned meshes are sampled as posed.
function probe(s) {
  const o = s.c?.obj; if (!o) return {};
  let P = probes.get(o);
  if (P) return P;
  const h = s.h || 1.6, r = s.r || 0.8, cy = s.cy ?? h / 2;
  P = { ext: null, eye: null, head: null };
  try {
    o.updateMatrixWorld(true);
    const bb = new THREE.Box3(), tmp = new THREE.Box3(), eyes = V(), v = V(), pts = []; let ne = 0, headBone = null;
    o.traverseVisible((m) => {
      if (!m.isMesh || m.isInstancedMesh || !m.geometry?.attributes.position) return;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      if (!mat || mat.transparent || mat.side === THREE.BackSide || mat.visible === false) return;
      const g = m.geometry;
      if (m.isSkinnedMesh && g.attributes.skinIndex && g.attributes.skinWeight) {
        const n = g.attributes.position.count, step = Math.max(1, Math.floor(n / 700));
        for (let i = 0; i < n; i += step) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); bb.expandByPoint(v); pts.push(v.x, v.y, v.z); }
        headBone ||= m.skeleton?.bones.find((b) => b.name === 'head' || b.name === 'skull') || null;
        return;
      }
      if (!g.boundingBox) g.computeBoundingBox();
      tmp.copy(g.boundingBox).applyMatrix4(m.matrixWorld); bb.union(tmp);
      tmp.getCenter(v); pts.push(v.x, tmp.max.y, v.z, v.x, tmp.min.y, v.z, tmp.min.x, v.y, v.z, tmp.max.x, v.y, v.z, v.x, v.y, tmp.min.z, v.x, v.y, tmp.max.z);
      if (!s.c.mouth && mat.roughness === 0.08 && mat.clearcoat === 1) { eyes.add(v); ne++; } // classic models mark eyes this way
    });
    const lo = bb.min.y - o.position.y, hi = bb.max.y - o.position.y;
    if (!bb.isEmpty() && Number.isFinite(bb.min.x + bb.max.y + bb.min.z) && hi > h * 0.5 && hi < h * 1.8) {
      const lim = Math.max(r * 1.6, 1.5), rel = (a, c) => clamp(a - c, -lim, lim);
      P.ext = [rel(bb.min.x, o.position.x), rel(bb.max.x, o.position.x), rel(bb.min.z, o.position.z), rel(bb.max.z, o.position.z)];
      P.top = clamp(hi, h * 0.9, h * 1.3);
      P.lo = lo > 0.3 ? Math.min(lo, cy - 0.3) : 0;
      P.w = clamp(Math.max(P.ext[1], -P.ext[0]), 0.4, 3);
      // A sparse hull for framing: extreme points in each of several directions.
      const hull = [];
      for (let i = 0; i < 8; i++) for (const dy of [-0.7, 0, 0.7]) {
        const dx = Math.cos((i / 8) * TAU), dz = Math.sin((i / 8) * TAU); let best = -1e9, bi = 0;
        for (let j = 0; j < pts.length; j += 3) { const d = pts[j] * dx + pts[j + 1] * dy + pts[j + 2] * dz; if (d > best) { best = d; bi = j; } }
        hull.push(V(rel(pts[bi], o.position.x), pts[bi + 1] - o.position.y, rel(pts[bi + 2], o.position.z)));
      }
      P.hull = hull;
      let hd = null;
      if (ne) { eyes.divideScalar(ne).sub(o.position); hd = eyes.clone(); eyes.y -= Math.min(0.35, h * 0.1); P.eye = eyes; }
      else if (headBone) {
        hd = headBone.getWorldPosition(V()).sub(o.position);
        // Some models emit attacks from a stinger or a cannon. Voices and psychic force come from the face.
        const mo = s.c.mouth?.(V())?.clone().sub(o.position), bh = hi - Math.max(0, lo);
        if (mo && (hd.y - mo.y > bh * 0.45 || Math.abs(mo.x - hd.x) > bh * 0.28)) {
          const yaw = o.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw), near = clamp(bh * 0.18, 0.2, 0.8); let reach = 0;
          for (let j = 0; j < pts.length; j += 3) {
            const x = pts[j] - o.position.x - hd.x, z = pts[j + 2] - o.position.z - hd.z;
            if (Math.abs(pts[j + 1] - o.position.y - hd.y) < near && Math.abs(x * fz - z * fx) < near) reach = Math.max(reach, x * fx + z * fz);
          }
          reach = clamp(reach, 0.15, near * 2.5);
          P.face = headBone; P.faceOff = V(fx * reach, -near * 0.3, fz * reach);
        }
      }
      // Only long bodies, whose head leads well ahead of the origin, need a separate anchor.
      if (hd && Number.isFinite(hd.x + hd.y + hd.z) && h > 2.5 && Math.abs(hd.z) > 0.8) {
        // crown of the head: highest sample near the head's column
        const near = clamp(h * 0.35, 0.3, 1.5); let crown = hd.y;
        for (let j = 0; j < pts.length; j += 3) if (Math.hypot(pts[j] - o.position.x - hd.x, pts[j + 2] - o.position.z - hd.z) < near) crown = Math.max(crown, pts[j + 1] - o.position.y);
        P.head = V(clamp(hd.x, -1, 1), clamp(crown, Math.max(hd.y, h * 0.6), P.top), clamp(hd.z, -lim, lim));
      }
    }
  } catch (e) { P = { ext: null, eye: null, head: null }; /* fall back to the nominal size */ }
  probes.set(o, P); return P;
}
// Measure both fighters before a move displaces them.
export const measure = (C) => { probe(C.A); probe(C.D); };

const nominalH = (s) => clamp(Math.min(s.h, (s.h - s.cy) * 2), 0.6, 4.5);
// Height of the top of the silhouette.
export const topOf = (s) => probe(s).top || s.h;
// Clearance under a hovering body.
export const baseOf = (s) => { const P = probe(s); return P.ext ? Math.max(0, P.lo) : Math.max(0, s.cy - nominalH(s) / 2); };
// Body height excluding hover clearance.
export const bodyH = (s) => clamp(topOf(s) - baseOf(s), 0.6, 4.5);
export const sizeOf = (s) => clamp(Math.max(bodyH(s), Math.min(s.r, 3) * 1.2), 0.9, 4.2);
// ~1 for a Squirtle-sized fighter.
export const scaleOf = (s) => clamp(sizeOf(s) / 1.8, 0.72, 1.9);
// Half width of the silhouette, wings included.
export const spanOf = (s) => Math.max(radOf(s), probe(s).w || 0);
export const radOf = (s) => clamp(Math.max(Math.min(s.r, 2.6), bodyH(s) * 0.4), 0.6, 2.6);
// How far the silhouette reaches from its origin along the horizontal direction d.
export function reachOf(s, d) {
  const e = probe(s).ext; if (!e) return Math.min(s.r, 2.6);
  return Math.max(0.3, (d.x > 0 ? e[1] : e[0]) * d.x + (d.z > 0 ? e[3] : e[2]) * d.z);
}
// Crown of the head in world space, for a fighter standing at `at`.
export function headOf(s, at = s.home) {
  const hd = probe(s).head;
  return hd ? V(at.x + hd.x, at.y + hd.y, at.z + hd.z) : V(at.x, at.y + topOf(s), at.z);
}
// Where projectiles leave the attacker.
export function mouthOf(C) {
  const P = probe(C.A), e = !C.A.c.mouth && P.eye;
  if (P.face) { C.o.updateMatrixWorld(); return P.face.getWorldPosition(V()).add(P.faceOff); }
  return e ? C.o.position.clone().add(e).addScaledVector(C.dir, 0.15) : C.mouth();
}

export const flash = (s, c, v) => s.c.flash?.(c, v);
export function expr(C, s, e) {
  if (!s.c || !('expression' in s.c)) return;
  (C._expr ||= new Set()).add(s); try { s.c.expression = e; } catch (err) { /* optional */ }
}
// Show an expression, or play a clip on creatures that have no expression control.
export function emote(C, s, e, clip, dur) { if ('expression' in s.c) expr(C, s, e); else if (clip) C.play(clip, dur, s); }
export function unexpr(C) { if (C._expr) for (const s of C._expr) { try { s.c.expression = null; } catch (err) { /* optional */ } } }
export function onEnd(C, fn) { (C._end ||= []).push(fn); }

// True when the battle follows a move with its own stat, status and healing beats.
export const follows = (C) => typeof C.B.piece === 'function';
// Whether the battle will refuse a status move because the target already suffers it or the stat is spent.
function refused(C) {
  const mv = C.mv, d = C.D?.b;
  if (!mv || typeof mv !== 'object' || mv.pow || mv.self || !d?.m) return false;
  if (mv.st) return !!d.m.status;
  if (mv.conf) return !!d.conf;
  if (mv.stat && d.st) { const [k, v] = mv.stat, o = d.st[k]; return Number.isFinite(o) && clamp(o + v, -4, 4) === o; }
  return false;
}
// Fire the impact and report whether it connected. Status moves never set C.landed, so a miss is read off the battle's tag.
export function strike(C) {
  if (C.fired) return C._hit ?? C.landed;
  const B = C.B, own = Object.prototype.hasOwnProperty.call(B, 'tag'), tag = B.tag; let miss = false;
  if (typeof tag === 'function') B.tag = function (s, t, ...rest) { if (t === 'Miss' || t === 'Immune') miss = true; return tag.call(this, s, t, ...rest); };
  try { C.hit(); } finally { if (typeof tag === 'function') { if (own) B.tag = tag; else delete B.tag; } }
  return (C._hit = !miss && !refused(C));
}

// ---------- cameras (kept on the +X side like the director) ----------
const tanH = (fov) => Math.tan((fov * Math.PI) / 360);
const fovOf = (t) => (Math.atan(t) * 360) / Math.PI;
const limitOf = (A) => (A?.camLimit > 0 ? Math.max(6, +A.camLimit) : A && !A.hd && A.biome ? 18 : 24);
// Place a camera looking along -back so that every point fits in frame.
function fit(C, pts, back, fov, margin = 0.9) {
  const asp = Math.max(1.6, C.S.cam.aspect || 1.78), tv = tanH(fov) * margin, th = tv * asp;
  const f = back.clone().negate().normalize(), r = V().crossVectors(f, UP).normalize(), u = V().crossVectors(r, f);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  const q = pts.map((p) => { const a = [p.dot(r), p.dot(u), p.dot(f)]; x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]); z0 = Math.min(z0, a[2]); z1 = Math.max(z1, a[2]); return a; });
  let cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; const cz = (z0 + z1) / 2; let d = 1;
  for (let it = 0; it < 4; it++) {
    d = 1; for (const [x, y, z] of q) d = Math.max(d, Math.abs(x - cx) / th - (z - cz), Math.abs(y - cy) / tv - (z - cz));
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const [x, y, z] of q) { const w = z - cz + d, sx = (x - cx) / w, sy = (y - cy) / w; a0 = Math.min(a0, sx); a1 = Math.max(a1, sx); b0 = Math.min(b0, sy); b1 = Math.max(b1, sy); }
    cx += ((a0 + a1) / 2) * d; cy += ((b0 + b1) / 2) * d;
  }
  d = 1; for (const [x, y, z] of q) d = Math.max(d, Math.abs(x - cx) / th - (z - cz), Math.abs(y - cy) / tv - (z - cz));
  const look = V().addScaledVector(r, cx).addScaledVector(u, cy).addScaledVector(f, cz);
  const pos = look.clone().addScaledVector(f, -d);
  const A = C.B.arena, lim = limitOf(A) - 0.3, hr = Math.hypot(pos.x, pos.z);
  if (hr > lim) { // slide in along the view ray and widen the lens so the camera stays inside the arena
    const dx = pos.x - look.x, dz = pos.z - look.z, a = dx * dx + dz * dz, b = 2 * (look.x * dx + look.z * dz), c = look.x * look.x + look.z * look.z - lim * lim;
    const t = a > 1e-6 && c < 0 ? clamp((-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a), 0.4, 1) : lim / hr;
    fov = Math.min(Math.max(fov, 68), fovOf(tanH(fov) / t)); pos.lerpVectors(look, pos, t);
  }
  pos.y = Math.max(0.45, pos.y);
  if (typeof A?.floorAt === 'function' && Math.hypot(pos.x, pos.z) >= 15) { const fy = +A.floorAt(pos.x, pos.z); if (Number.isFinite(fy)) pos.y = Math.max(pos.y, fy + 0.8); }
  return { pos, look, fov, r, u, back: f.clone().negate(), d: pos.distanceTo(look), asp: C.S.cam.aspect || 1.78, lens: fov };
}
export function unhide(C) { if (C._hidden) { C._hidden.visible = true; C._hidden = null; } }
function cut(C, F, o, subject) {
  const B = C.B, dir = B.director;
  C.cam(F.pos, F.look, F.fov, o.cut ?? true, o.k || 5); B.roll = o.roll || 0;
  if (o.cut ?? true) {
    // Adopt whatever the stage made of the request (narrow screens, arena limits).
    if (B.camPos && B.camLook) {
      F.pos.copy(B.camPos); F.look.copy(B.camLook); F.lens = B.fov || F.fov; F.d = F.pos.distanceTo(F.look);
      F.back.subVectors(F.pos, F.look).normalize(); F.r.crossVectors(UP, F.back).normalize(); F.u.crossVectors(F.back, F.r);
    }
    if (dir && 'roll' in dir) dir.roll = B.roll;
  }
  // Lets a follow-up beat on the same fighter blend in instead of cutting.
  if (dir && subject && 'subject' in dir) C.S.after(0, () => { if (B.kind === 'custom') dir.subject = subject; });
  return F;
}
const floorOf = (s) => Math.max(0, baseOf(s) - 0.6);
// Sample points around a fighter standing at `at`, for fitting cameras.
export const hullOf = (s, pad = 0, top = 0, at = s.home) => {
  const P = probe(s), r = Math.min(s.r, 2.6), e = P.ext || [-r, r, -r, r], y0 = Math.max(0, baseOf(s) - pad * 0.5), y1 = topOf(s) + top;
  let pts;
  if (P.hull) {
    const c = V((e[0] + e[1]) / 2, (y0 + y1) / 2, (e[2] + e[3]) / 2);
    pts = P.hull.map((h) => V(at.x + h.x + Math.sign(h.x - c.x) * pad, h.y + (h.y > c.y ? top : -pad * 0.5), at.z + h.z + Math.sign(h.z - c.z) * pad));
    for (const [x, z] of [[-0.6, 0], [0.6, 0], [0, -0.6], [0, 0.6]]) pts.push(V(at.x + x * r, s.cy, at.z + z * r));
  } else {
    const x0 = at.x + e[0] - pad, x1 = at.x + e[1] + pad, z0 = at.z + e[2] - pad, z1 = at.z + e[3] + pad;
    pts = [V(x0, y0, z0), V(x1, y0, z1), V(x0, y1, z1), V(x1, y1, z0), V(x1, y0, z0), V(x0, y1, z0), V(x0, y0, z1), V(x1, y1, z1)];
  }
  pts.push(V(at.x, floorOf(s), at.z));
  return pts;
};
// How badly the other fighter crowds a close shot on `s`.
function crowding(F, other) {
  const P = probe(other), o = other.c.obj.position, r = Math.min(other.r, 2.6), e = P.ext || [-r, r, -r, r];
  const c = V(o.x + (e[0] + e[1]) / 2, other.cy, o.z + (e[2] + e[3]) / 2), rad = Math.max(e[1] - e[0], e[3] - e[2]) / 2 + 0.6;
  const v = c.sub(F.pos), depth = -v.dot(F.back);
  if (v.length() < rad + 0.8) return 10;
  if (depth <= 0 || depth > F.d) return 0;
  const half = tanH(F.lens) * depth * F.asp;
  return Math.max(0, (half + rad - Math.abs(v.dot(F.r))) / Math.max(half, 0.1));
}
/**
 * Frame one fighter. ang swings from straight ahead (0) to the side (1.57); pitch raises the camera.
 * pad: extra room in subject sizes. top: extra headroom in meters. wide: extra side room in meters.
 * ground: keep the floor under hovering fighters in view. crowd: allow the other fighter in the shot.
 */
export function frame(C, s, o = {}) {
  const { ang = 0.8, pitch = 0.05, fov = 40, pad = 0.35, top = 0, wide = 0, lead = 0, push = 0.07 } = o;
  const sz = sizeOf(s), fwd = s === C.A ? C.dir.clone() : C.dir.clone().negate(), other = s === C.A ? C.D : C.A;
  const P = sz * pad, mid = s.home.clone().setY(s.cy).addScaledVector(fwd, lead);
  const fixed = [...hullOf(s, 0, top), headOf(s).add(V(0, top + P, 0)), s.home.clone().setY(o.ground ? -P * 0.35 : floorOf(s) - P * 0.35), ...(o.pts || [])];
  const solve = (a) => {
    const back = V(fwd.x * Math.cos(a) + Math.sin(a), 0, fwd.z * Math.cos(a)).normalize().setY(Math.tan(pitch)).normalize();
    const r = V().crossVectors(UP, back).normalize();
    return fit(C, [...fixed, mid.clone().addScaledVector(r, radOf(s) + P + wide), mid.clone().addScaledVector(r, -(radOf(s) + P + wide))], back, fov);
  };
  unhide(C);
  let F = solve(ang);
  if (!o.crowd && other?.c) { // swing wider when the other fighter would block the view
    let worst = crowding(F, other);
    for (let a = ang + 0.15; worst > 0.25 && a <= (o.swing ?? 1.5); a += 0.15) { const G2 = solve(a), c = crowding(G2, other); if (c < worst) { F = G2; worst = c; } }
    // Still in the way: take it out of this one shot.
    if (worst > 0.3 && other.c.obj.visible) { const ob = other.c.obj; ob.visible = false; C._hidden = ob; }
  }
  cut(C, F, o, s.home.clone().setY(s.cy));
  if (push) C.cam(F.pos.clone().lerp(F.look, push), F.look, F.fov, false, 2.2);
  return F;
}
// Two-shot holding both fighters. ang > 0 swings behind the attacker.
export function two(C, o = {}) {
  const { top = 0, ang = 0.35, pitch = 0.08, fov = 42, drift = 0.5, extra = 0 } = o;
  const back = V(Math.cos(ang), 0, 0).addScaledVector(C.dir, -Math.sin(ang)).setY(Math.tan(pitch)).normalize();
  unhide(C);
  // allow for the attacker's recoil and the defender's knockback
  const pts = [...hullOf(C.A, 0.3 + extra, o.topA ?? 0.2, C.home.clone().addScaledVector(C.dir, -(o.recoil ?? 0.3))), ...hullOf(C.D, 0.3 + extra, o.topD ?? 0.2, C.dh.clone().addScaledVector(C.dir, C.surge ? 0.6 : 0.25)), C.at(C.dist / 2, 0, Math.max(topOf(C.A), topOf(C.D)) + top), C.at(C.dist / 2, 0, -0.3), ...(o.pts || [])];
  const F = cut(C, fit(C, pts, back, fov, 0.92), o);
  if (drift) C.cam(F.pos.clone().addScaledVector(C.dir, drift), F.look.clone().addScaledVector(C.dir, drift * 0.5), F.fov, false, 1.5);
  return F;
}

// World point seen at screen position (x, y in -1..1) of shot F, `depth` meters from its camera.
// Also returns the half height of the view at that depth.
export function inShot(F, x, y, depth) {
  const hh = tanH(F.lens) * depth;
  const p = F.pos.clone().addScaledVector(F.back, -depth).addScaledVector(F.r, x * hh * F.asp).addScaledVector(F.u, y * hh);
  return { p, hh };
}
// View depth just behind the given fighters, for backdrops that must clear the scenery.
export function behind(F, ...who) {
  let d = 0;
  for (const s of who) for (const p of hullOf(s, 0.3)) d = Math.max(d, -p.sub(F.pos).dot(F.back));
  return d + 0.4;
}

// ---------- beats ----------
export function surgeOn(C, pal, dim = 0.3) {
  const S = C.S;
  if (!C.surge) { if (dim) S.setDim(dim); return; }
  S.setDim(Math.max(0.65, dim)); S.setVig(0.45);
  gather(S, C.mid(), 36, 3.5 * scaleOf(C.A), { pal, over: 0.3, s: 0.06 });
  groundRing(S, C.home, 6, { pal, life: 0.6 });
}
export function impact(C, p, pal, k = 1) {
  const S = C.S;
  if (C.surge) {
    S.post({ impact: 0.45, flash: 0.25, col: pal[2], blur: 0.6, ab: 0.8, shock: 1, at: p }); S.shake(1.2);
    for (let i = 0; i < 2; i++) S.after(i * 0.1, () => groundRing(S, p, 7 + i * 4, { pal, life: 0.7 }));
    S.grassWave(p, 16, 1.1); sparks(S, p, 40, 22, { pal, s: 0.07, l: 1.4 });
  } else { S.post({ ab: 0.3 * k, blur: 0.2 * k, shock: 0.4 * k, at: p }); S.grassWave(p, 5 * k, 0.6); }
  S.light(p, pal[1], 100 * k * C.K);
}
// The battle's own stat beat supplies chevrons and sound when it follows, so those are left to it.
export async function debuff(C, pal = MP.down, dur = 0.55) {
  const S = C.S, D = C.D;
  if (!strike(C)) return C.wait(0.3);
  C.dFlash = true;
  const own = !follows(C);
  if (own) { snd('debuff'); chevrons(S, D, false, pal, C.surge ? 10 : 6); }
  groundRing(S, C.dh, 2.5 * scaleOf(D), { pal, life: 0.6 });
  D.c.wobble = 0.7; C.play('hit', 0.5, D, { power: 0.2 });
  await C.tw(own ? dur : dur * 0.8, (k, t) => flash(D, pal[1], Math.sin(t * Math.PI) * 0.2));
  flash(D);
}
export function buff(C, pal) {
  C.hit();
  if (!follows(C)) { snd('buff'); chevrons(C.S, C.A, true, pal, C.surge ? 10 : 6); }
  groundRing(C.S, C.home, 3 * scaleOf(C.A), { pal, life: 0.6 });
}

// ---------- particle recipes ----------
// Flame aura rising behind a fighter's whole body. o.follow keeps it under a moving fighter.
export function blaze(S, s, r, h, life, o = {}) {
  const y = baseOf(s), at = o.follow ? () => s.c.obj.position.clone().setY(s.c.obj.position.y + y) : s.home.clone().setY(y);
  return aura(S, at, r, h, life, { ...o, clear: (d) => reachOf(s, d) + 0.3 });
}
export function scatter(S, sh, p, n, sp, o = {}) {
  const cols = o.cols || [o.c ?? 0xffffff];
  for (let i = 0, N = o.exact ? n : cnt(n); i < N; i++) {
    const v = rdir(sp * rand(0.4, 1)); if (o.flat) v.y *= o.flat; if (o.up) v.y += o.up;
    if (o.dir) v.addScaledVector(o.dir, sp * 0.6);
    spr(S, sh, p.clone().add(rdir((o.r || 0.2) * rand())), { drag: 3, rot: rand(-0.5, 0.5), ...o, v, c: cols[i % cols.length],
      s: (o.s || 0.25) * rand(0.7, 1.25), life: (o.life || 0.7) * rand(0.75, 1.25), delay: (o.delay || 0) + rand(0, o.over || 0), spin: (o.spin || 0) * rand(-1, 1) });
  }
}
export const motes = (S, p, n, sp, pal, o = {}) => scatter(S, G.mote, p, n, sp, { cols: [pal[1], pal[2]], s: 0.16, I: 1, ...o });
export const shards = (S, p, n, sp, pal, o = {}) => scatter(S, G.shard, p, n, sp, { cols: [pal[1], pal[2]], s: 0.16, I: 0.8, spin: 12, g: 6, rot: rand(0, 6), flip: 8, ...o });
export function puffs(S, p, n, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) {
    const a = rand(0, TAU), r = (o.r ?? 0.8) * rand(0.5, 1.1), s = (o.s || 0.6) * rand(0.7, 1.3), sp = o.sp ?? 1;
    spr(S, G.puff, V(p.x + Math.cos(a) * r, p.y + rand(0, o.h ?? 0.3), p.z + Math.sin(a) * r), { v: V(Math.cos(a) * sp, o.up ?? 0.6, Math.sin(a) * sp), c: o.c ?? MP.dark[1], s: s * 0.6, s1: s * 1.3, life: rand(0.6, 1) * (o.l || 1), delay: rand(0, o.over || 0), pop: 0.2, shrink: false, fade: 0.6, a: o.a ?? 0.7, I: o.I ?? 0.2, drag: 2, rot: rand(-0.4, 0.4) });
  }
}
// Sprites spiralling up around a point (or a function returning one).
export function orbiters(S, sh, c, n, r, o = {}) {
  const cols = o.cols || [0xffffff], N = o.exact ? n : cnt(n), get = typeof c === 'function' ? c : () => c;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU + (o.exact ? 0 : rand(0, 1)), y0 = o.y ?? 0.2, rise = (o.rise ?? 2) * (o.exact ? 1 : rand(0.6, 1.3)), s0 = (o.s || 0.2) * (o.exact ? 1 : rand(0.7, 1.3));
    const rr = r * (o.exact ? 1 : rand(0.8, 1.2)), j = o.exact ? 0 : rand(0, o.jit ?? 0.5);
    spr(S, sh, get(), { c: cols[i % cols.length], life: o.life || 1, delay: (o.delay || 0) + (o.exact ? 0 : rand(0, o.over ?? 0.3)), I: o.I ?? 0.7, fn: (s, k, t) => {
      const q = get(), an = a0 + t * (o.w ?? 5), R2 = lerp(rr, rr * (o.r1 ?? 1), (o.e || ease.lin)(k));
      s.p.set(q.x + Math.cos(an) * R2, q.y + y0 + j + rise * k + (o.bob ? Math.sin(t * 6 + i) * o.bob : 0), q.z + Math.sin(an) * R2);
      s.size = s0 * Math.max(0, ease.back(seg(k, 0, 0.2))) * (1 - seg(k, 0.75, 1)); s.par = t * 18 + i; s.rot = (o.spin || 0) * t + (o.rock ? Math.sin(t * 7 + i) * o.rock : 0);
      if (sh === G.petal) { s.rot = t * 6 + i; s.sx = 0.4 + 0.6 * Math.abs(Math.sin(t * 7 + i)); }
    } });
  }
}
// Rising helix ribbons.
export function spiral(S, p, r, h, life, o = {}) {
  const n = o.n || 3, a = V(p.x, p.y + 0.05, p.z), b = V(p.x, p.y + h, p.z);
  for (let i = 0; i < n; i++) {
    const pal = o.pals ? o.pals[i % o.pals.length] : o.pal;
    ribbon(S, helix(line(a, b), a, b, r, o.r1 ?? r * 0.8, o.turns ?? 1, (i / n) * TAU, o.spin ?? 6), { pal, st: o.st ?? R.silk, w: o.w || 0.18, life, win: 0.9, prof: PROF.leaf, I: o.I ?? 0.8, op: o.op, twist: o.twist, n: 48, delay: (o.delay || 0) + i * 0.03 });
  }
}
// Curved strands feeding into a point.
export function feed(S, c, n, rad, life, o = {}) {
  const rt = camRight(S), up = camUp(S);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(0.5), d = rt.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)), t = rt.clone().multiplyScalar(-Math.sin(a)).addScaledVector(up, Math.cos(a));
    const from = c.clone().addScaledVector(d, rad); from.y = Math.max(0.1, from.y);
    const mid = c.clone().addScaledVector(d, rad * 0.5).addScaledVector(t, rad * 0.6);
    ribbon(S, bez(from, mid, c), { pal: o.pals ? o.pals[i % o.pals.length] : o.pal, c1: o.st === R.prism ? (i / n) * 0xff0000 | 0 : undefined, st: o.st ?? R.line, w: o.w || 0.1, life, win: 0.6, ease: ease.in, delay: (i / n) * life * 0.3, n: 24 });
  }
}
// Dizzy stars circling a fighter's head.
export function dizzy(S, s, life = 1.2, cols = [0xffd040, 0xff80d0, 0x60d8ff], n = 3) {
  const K = scaleOf(s), r = clamp(s.r, 0.6, 1.6) * 0.75 + 0.2, hd = headOf(s, V());
  orbiters(S, G.star, () => s.c.obj.position.clone().add(hd), n, r, { exact: true, cols, y: 0.15 * K, rise: 0, w: 7, s: 0.26 * Math.sqrt(K), life, spin: 4, bob: 0.05 });
}
export function twinkles(S, p, n, rad, cols, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) { const q = p.clone().add(rdir(rad * Math.sqrt(rand()))); q.y = Math.max(0.2, q.y); S.P.add(SH.glint, q, V(0, o.rise ?? 0.4, 0), { c: cols[i % cols.length], s: (o.s || 0.25) * rand(0.5, 1.3), life: rand(0.4, 0.8), delay: rand(0, o.over ?? 0.4), rot: rand(-0.3, 0.3), I: 1.5, drag: 2 }); }
}
