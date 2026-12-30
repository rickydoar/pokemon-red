import * as THREE from 'three';
import { clamp, lerp, damp, noise, anim, wait, ease, clock, hit } from '../core.js';
import { POST } from './shared.js';
import { MOBILE } from '../mobile/device.js';
import { extents, hull, headAt, contain, camLimit, floorAt, toVec } from './battle/framing.js';

// Battle cinematography. Drives the Battle's public camera fields (camPos, camLook, tPos, tLook,
// fov, tFov, camK, drift, kind, sh) so moves and VFX can keep reading and writing them.
//
// Custom shots for VFX, any of:
//   B.kind = 'custom'; B.tPos.copy(p); B.tLook.copy(l); B.tFov = 40; B.camK = 8;   // follow tPos/tLook
//   B.shot('custom', { pos, look, fov, k, dur, roll, drift, focus, aperture, handheld, update }, cut)
//   B.shot('custom', posVector, lookVector, cut)
//   B.shot('custom')
// In custom mode the director adds no motion of its own beyond shake, and leaves POST.focus and
// POST.aperture alone unless the shot specifies them. B.roll (radians) tilts the horizon.

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const RAD = Math.PI / 180;
const smoother = (t) => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
const outQuint = (t) => 1 - (1 - clamp(t, 0, 1)) ** 5;
const n1 = (x, s) => (noise(x, s * 7.31 + 0.5) - 0.5) * 2;
const wob = (x, s) => n1(x, s) * 0.7 + n1(x * 2.13 + 11, s + 3) * 0.3;

const toV = (v) => (!v ? null : v.isVector3 ? v : Array.isArray(v) ? V(v[0], v[1], v[2]) : typeof v.x === 'number' ? V(v.x, v.y, v.z) : null);
const isVec = (v) => !!v && (v.isVector3 || Array.isArray(v) || (typeof v.x === 'number' && !v.home));

// ---------- framing helpers ----------
// Look direction that places world point `at` on screen position (sx, sy), both 0..1 from the top left.
function aimDir(pos, at, sx, sy, fov, aspect, out = V()) {
  const dx = at.x - pos.x, dy = at.y - pos.y, dz = at.z - pos.z;
  const yaw0 = Math.atan2(dx, dz), pitch0 = Math.atan2(dy, Math.hypot(dx, dz));
  const tv = Math.tan(fov * 0.5 * RAD), th = tv * aspect;
  const nx = (sx * 2 - 1) * th, ny = (1 - sy * 2) * tv;
  let yaw = yaw0 + Math.atan(nx), pitch = pitch0 - Math.atan(ny);
  for (let i = 0; i < 4; i++) {
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), syw = Math.sin(yaw);
    // camera basis: forward f, right r = (-cos yaw, 0, sin yaw), up u
    const fx = syw * cp, fy = sp, fz = cy * cp;
    const rx = -cy, rz = syw;
    const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
    const z = Math.max(1e-4, dx * fx + dy * fy + dz * fz);
    const cx = (dx * rx + dz * rz) / z, cyy = (dx * ux + dy * uy + dz * uz) / z;
    yaw += (Math.atan(nx) - Math.atan(cx)) / Math.max(0.3, cp);
    pitch = clamp(pitch - (Math.atan(ny) - Math.atan(cyy)), -1.4, 1.4);
  }
  return out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
}
function frame(pos, at, sx, sy, fov, aspect) { return pos.clone().addScaledVector(aimDir(pos, at, sx, sy, fov, aspect), Math.max(1, pos.distanceTo(at))); }

const _f = V(), _r = V(), _u = V(), _d = V();
function project(pos, look, fov, aspect, p) {
  _f.subVectors(look, pos).normalize(); _r.crossVectors(_f, UP).normalize(); _u.crossVectors(_r, _f);
  _d.subVectors(p, pos); const z = Math.max(1e-3, _d.dot(_f)), tv = Math.tan(fov * 0.5 * RAD);
  return [0.5 + 0.5 * (_d.dot(_r) / z) / (tv * aspect), 0.5 - 0.5 * (_d.dot(_u) / z) / tv];
}
// Distance at which a subject of `size` meters fills `fill` of the frame height.
const distFor = (size, fill, fov) => size / (fill * 2 * Math.tan(fov * 0.5 * RAD));
const sizeOf = (s) => Math.max(s.h || 1.6, (s.r || 0.8) * 1.35, 0.9);
// Framing size for a single subject. Long tails and hovering bodies count for less than a full standing body.
function frameSize(s) {
  const base = sizeOf(s); if (!s.c) return base;
  const e = extents(s), lift = e.lo > 0.25 ? e.body + e.lo * 0.45 : e.hi;
  // Spread wings fill width, of which a landscape frame has plenty.
  const wide = Math.max(e.winged ? e.w * 0.72 : Math.min(e.w, Math.max(e.r * 1.3, 1)), e.len * 0.5 * (e.len > e.w * 3.4 ? 0.72 : 0.9));
  return Math.max(lift, wide * 1.35, 1.15);
}
function bounds(pos, look, fov, aspect, pts) {
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  for (const p of pts) { const [x, y] = project(pos, look, fov, aspect, p); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x0, x1, y0, y1 };
}
// Shift the aim so a projected box stays inside [l, r] x [t, b].
function keepIn(pos, look, fov, aspect, pts, l, r, t, b) {
  const B = bounds(pos, look, fov, aspect, pts);
  const fitAxis = (a0, a1, lo, hi) => (a1 - a0 > hi - lo ? (lo + hi - a0 - a1) / 2 : a0 < lo ? lo - a0 : a1 > hi ? hi - a1 : 0);
  const dx = fitAxis(B.x0, B.x1, l, r), dy = fitAxis(B.y0, B.y1, t, b);
  if (!dx && !dy) return look;
  return frame(pos, look, 0.5 + dx, 0.5 + dy, fov, aspect);
}
const midOf = (s, k = 0) => {
  const h = s.h || 1.6, cy = s.cy ?? h * 0.5;
  if (!s.c) return V(s.home.x, cy + h * k, s.home.z);
  // Lean toward the body's true center when a long tail drags it back.
  const e = extents(s), off = Math.abs(e.zc) > 0.6 ? (e.zc - Math.sign(e.zc) * 0.6) * 0.7 : 0;
  return V(s.home.x, cy + (e.lo > 0.25 ? e.body : h) * k, s.home.z + (s.home.z > 0 ? -off : off));
};
// Point around a subject: ang 0 is straight in front (toward `fwd`), positive swings toward +X.
function around(s, fwd, ang, dist, y) {
  const c = Math.cos(ang), sn = Math.sin(ang);
  return V(s.home.x + (fwd.x * c + sn) * dist, y, s.home.z + fwd.z * c * dist);
}
const facing = (A, D) => { const d = D?.home ? V(D.home.x - A.home.x, 0, D.home.z - A.home.z) : V(0, 0, A.home.z > 0 ? -1 : 1); return d.lengthSq() < 1e-6 ? V(0, 0, -1) : d.normalize(); };

// Critically damped spring (Game Programming Gems 4).
function spring(cur, goal, vel, key, time, dt) {
  const w = 2 / Math.max(1e-3, time), x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const ch = cur - goal, tmp = (vel[key] + w * ch) * dt;
  vel[key] = (vel[key] - w * tmp) * e;
  return goal + (ch + tmp) * e;
}
function spring3(cur, goal, vel, time, dt) { cur.set(spring(cur.x, goal.x, vel, 'x', time, dt), spring(cur.y, goal.y, vel, 'y', time, dt), spring(cur.z, goal.z, vel, 'z', time, dt)); }

export class Director {
  // `always` directs classic arenas too.
  constructor(B, { always = false } = {}) {
    this.B = B; this.hd = !!B.arena.hd || always;
    this.t = 0; this.age = 0; this.n = 0; this.cur = null; this.blend = null; this.custom = null;
    this.vp = V(); this.vl = V(); this.vf = { v: 0 };
    this.ap = 0; this.apGoal = 0; this.focusAt = null; this.wrote = { f: POST.focus, a: POST.aperture }; this.yieldDof = false;
    this.roll = 0; this.rollGoal = 0; this.hand = 1; this.handGoal = 1; this.own = null; this.idleKey = ''; this.idle = null;
    this.lastKind = null; this.subject = null;
    B.roll = B.roll || 0;
  }
  get aspect() { return this.B.camera.aspect || 16 / 9; }
  // Widen the lens on narrow screens so two-shots keep both fighters.
  fit(fov) { const a = this.aspect; return a >= 1.6 ? fov : Math.min(78, (2 * Math.atan(Math.tan(fov * 0.5 * RAD) * Math.pow(1.6 / a, 0.75))) / RAD); }

  // ---------- compositions ----------
  get landmark() { const f = toVec(this.B.arena.focus); return f && Math.hypot(f.x, f.z) > 4 ? f : null; }
  idlePose(P, E) {
    const B = this.B, aspect = this.aspect, clean = document.body.classList.contains('nohud');
    const F = this.landmark, lim = camLimit(B.arena);
    const key = [P.h, P.r, E.h, E.r, B.gap, aspect.toFixed(3), clean, F ? F.toArray().join() : '', lim].join();
    if (key === this.idleKey) return this.idle;
    const narrow = aspect < 1.2; let fov = this.fit(40);
    const ps = sizeOf(P), es = sizeOf(E), pe = extents(P);
    // Large fighters sit a little smaller so the pair still fits.
    const fill = lerp(0.43, 0.34, clamp((ps - 1.8) / 2.2, 0, 1)) * (narrow ? 0.7 : 1);
    let d = distFor(ps, fill, fov);
    d = Math.max(d, distFor(es, 0.36, fov) - B.gap * 1.7);
    // Tiny or mismatched pairs: step back on a longer lens so the foe keeps a readable size.
    const pf = frameSize(P), ef = frameSize(E), mis = clamp((pf / ef - 1.4) * 0.8, 0, 1);
    const pfill = fill + mis * 0.16 + (pe.winged ? 0.04 : 0);
    const want = Math.max(Math.min(d, distFor(pf, pfill, fov)), distFor(Math.max(pf, 1.5), pfill, fov), distFor(es, 0.36, fov) - B.gap * 1.7);
    const tele = clamp(Math.max((1.5 - Math.max(pf, ef)) * 2.4, mis, (1.4 - ef) * 1.8), 0, 1);
    if (want !== d || tele > 0) {
      const t0 = Math.tan(fov * 0.5 * RAD), d2 = Math.min(want * (1 / lerp(1, 0.66, tele)), Math.max(want, 15));
      fov = (2 * Math.atan((t0 * want) / d2)) / RAD; d = d2;
    }
    const px = (narrow ? 0.3 : clean ? 0.29 : 0.26) + (pe.winged ? 0.03 : 0), ex = (narrow ? 0.7 : clean ? 0.7 : 0.6) + mis * 0.06;
    let py = (narrow ? 0.66 : 0.82) + mis * 0.05;
    let y = clamp(P.h * 0.82 + 0.15, 0.85, 3.4);
    y = Math.max(y, lerp(0, 1.7, tele) + Math.max(0, Math.min(pe.w, 2.2) - 1.2) * 0.5) + mis * 0.4;
    if (E.h > P.h * 1.6) y = Math.max(y, Math.min(2.2, P.h * 0.6 + E.h * 0.3));
    const feet = V(P.home.x, 0, P.home.z), efeet = V(E.home.x, 0, E.home.z);
    const ph = hull(P), eh = hull(E);
    const place = (th, dd) => V(P.home.x + Math.sin(th) * dd, y, P.home.z + Math.cos(th) * dd);
    // A landmark far off the usual line gets a wider search, but never drags the pair apart.
    const search = (dd, fv) => {
      let best = null, plain = null;
      const top = tele > 0 || pe.w > 1.6 ? 1.2 : 1.15;
      for (let th = 0.3; th <= top; th += 0.015) {
        const pos = place(th, dd);
        const look = frame(pos, feet, px, py, fv, aspect);
        const e = project(pos, look, fv, aspect, efeet);
        const base = (e[0] - ex) ** 2 * (3 + mis * 6);
        let cost = base;
        if (F) {
          const behind = (F.x - pos.x) * (look.x - pos.x) + (F.z - pos.z) * (look.z - pos.z) < 0;
          const f = behind ? 2 : project(pos, look, fv, aspect, F)[0];
          cost += Math.min(0.35, (f - (e[0] + 0.02)) ** 2) * 1.5;
        }
        if (lim) { const over = Math.hypot(pos.x, pos.z) - lim * 0.97; if (over > 0) cost += over * over * 0.01; }
        if (!best || cost < best.cost) best = { cost, th, pos, look, e };
        if (!plain || base < plain.cost) plain = { cost: base, th, pos, look, e };
      }
      // Give up on a landmark that would cost too much separation.
      return Math.abs(best.e[0] - ex) > 0.2 && Math.abs(plain.e[0] - ex) < Math.abs(best.e[0] - ex) - 0.06 ? plain : best;
    };
    let best = search(d, fov);
    // Pull back until both bodies fit with a margin.
    const margin = { l: pe.winged ? 0.0 : 0.03, r: 0.97, t: narrow ? 0.16 : 0.1, b: 0.96 };
    for (let i = 0; i < 6; i++) {
      const pb = bounds(best.pos, best.look, fov, aspect, ph), eb = bounds(best.pos, best.look, fov, aspect, eh);
      const hgt = Math.max(pb.y1, eb.y1) - Math.min(pb.y0, eb.y0), wid = Math.max(pb.x1, eb.x1) - Math.min(pb.x0, eb.x0);
      const need = Math.max(hgt / (margin.b - margin.t), wid / (margin.r - margin.l));
      if (need <= 1.01) break;
      d *= Math.min(1.5, 1 + (need - 1) * 1.1 + 0.02);
      best = search(d, fov);
    }
    // Lift the frame if the foe would sink into the command menu.
    const limit = narrow ? 0.5 : clean ? 0.8 : 0.6;
    if (best.e[1] > limit) { py -= Math.min(0.14, best.e[1] - limit); best.look = frame(best.pos, feet, px, py, fov, aspect); }
    if (lim && Math.hypot(best.pos.x, best.pos.z) > lim * 0.96) {
      const L = lim * 0.96, sx = Math.sin(best.th), sz = Math.cos(best.th), bb = P.home.x * sx + P.home.z * sz, cc = P.home.x ** 2 + P.home.z ** 2 - L * L;
      const d2 = Math.max(d * 0.4, -bb + Math.sqrt(Math.max(0, bb * bb - cc)));
      fov = Math.min(66, (2 * Math.atan(Math.tan(fov * 0.5 * RAD) * (d / d2))) / RAD); d = d2;
      best.pos = place(best.th, d); best.look = frame(best.pos, feet, px, py, fov, aspect);
    }
    if (Math.hypot(best.pos.x, best.pos.z) >= 15 && B.arena.floorAt) {
      const fy = floorAt(B.arena, best.pos.x, best.pos.z) + 0.8;
      if (fy > best.pos.y) { best.pos.y = fy; best.look = frame(best.pos, feet, px, py, fov, aspect); }
    }
    // Keep a hovering or tall foe clear of its status card where there is room.
    if (!clean && !narrow) {
      const eb = bounds(best.pos, best.look, fov, aspect, eh), pb = bounds(best.pos, best.look, fov, aspect, ph);
      if (eb.y0 < 0.17 && eb.x1 > 0.62) { const sh = Math.min(0.17 - eb.y0, Math.max(0, 0.9 - pb.y1), 0.08); if (sh > 0) best.look = frame(best.pos, best.look, 0.5, 0.5 + sh, fov, aspect); }
    }
    const all = [...ph, ...eh];
    best.look = keepIn(best.pos, best.look, fov, aspect, all, margin.l, margin.r, margin.t, margin.b);
    // Whatever still spills over is taken up by the lens.
    for (let i = 0; i < 3; i++) {
      const bb = bounds(best.pos, best.look, fov, aspect, all), need = Math.max((bb.y1 - bb.y0) / (margin.b - margin.t), (bb.x1 - bb.x0) / (margin.r - margin.l));
      if (need <= 1.01 || fov >= 70) break;
      fov = Math.min(70, (2 * Math.atan(Math.tan(fov * 0.5 * RAD) * need * 1.02)) / RAD);
      best.look = keepIn(best.pos, best.look, fov, aspect, all, margin.l, margin.r, margin.t, margin.b);
    }
    // Re-anchor the look point between the fighters so blends orbit sensibly.
    const dir = best.look.clone().sub(best.pos).normalize();
    best.look = best.pos.clone().addScaledVector(dir, d + B.gap * 0.6);
    this.idleKey = key; this.idle = { ...best, fov, d, pivot: P.home.clone() };
    return this.idle;
  }

  compose(kind, A, D) {
    const B = this.B, asp = this.aspect, alt = this.n++ % 2;
    const S = { fov: 40, ap: 0, roll: 0, hand: 1, move: V(), zoom: 0, k: 6, life: 2.4 };
    const fwd = A?.home ? facing(A, D) : V(0, 0, -1);
    const mine = A?.home ? A.home.z > 0 : true;
    // Screen side that leaves lead room toward the opponent (camera stays on the +X side).
    const lead = mine ? 0.4 : 0.6;
    switch (kind) {
      case 'idle': {
        const P = B.P || A || { home: V(0, 0, B.gap), h: 1.7, r: 0.9 }, E = B.E || D || { home: V(0, 0, -B.gap), h: 1.7, r: 0.9 };
        const I = this.idlePose(P, E); Object.assign(S, { pos: I.pos.clone(), look: I.look.clone(), fov: I.fov, k: 4, hand: 0.45 }); break;
      }
      case 'attack': {
        // Low hero angle on the attacker, pushing in.
        const fov = this.fit(36), s = frameSize(A), d = distFor(s, 0.6, fov) + Math.min(A.r || 0.8, 2.5) * 0.3;
        const ang = alt ? 0.95 : 0.62, lo = extents(A).lo;
        const pos = around(A, fwd, ang, d, clamp(lo * 0.6 + A.h * (alt ? 0.42 : 0.3), 0.45, 2.6));
        const at = midOf(A, 0.06);
        Object.assign(S, { pos, look: frame(pos, at, lead, 0.52, fov, asp), fov, ap: 0.55, focus: at, roll: (mine ? 1 : -1) * 0.045, zoom: -3, hand: 1.2, life: 1.6 });
        S.move.subVectors(at, pos).setY(0).normalize().multiplyScalar(d * 0.1); S.move.z += fwd.z * d * 0.06; break;
      }
      case 'chase': {
        // Over the shoulder, travelling with the charge.
        const fov = this.fit(46), s = frameSize(A), e = extents(A);
        // Big attackers are shot from wider and higher so they frame the target instead of hiding it.
        const bulk = clamp((Math.max(s, e.back * 1.2, e.w * 1.2) - 2) / 2, 0, 1);
        const reach = Math.max(2.0 + s * 1.15 + bulk * 2.5, e.back + 2.2);
        const pos = around(A, fwd, Math.PI - 0.7 - bulk * 0.5, reach, A.h * 0.8 + 0.45 + bulk * 0.8);
        const at = midOf(A).lerp(midOf(D), 0.55);
        let look = frame(pos, at, mine ? 0.56 : 0.44, 0.5, fov, asp);
        if (A.c && D?.c) {
          look = keepIn(pos, look, fov, asp, [...hull(A), ...hull(D)], 0.02, 0.98, 0.08, 0.95);
          look = keepIn(pos, look, fov, asp, hull(D), 0.15, 0.85, 0.12, 0.88);
        }
        Object.assign(S, { pos, look, fov, roll: (mine ? -1 : 1) * 0.05, zoom: 3, hand: 1.5, life: 1.2 });
        S.move.copy(fwd).multiplyScalar(1.6); break;
      }
      case 'impact': {
        // Three-quarter on the defender with room on the incoming side.
        const fov = this.fit(40), sd = frameSize(D), sa = frameSize(A), s = Math.max(sd, Math.min(sa * 0.85, sd * 1.6)), d = distFor(s, 0.52, fov) + 0.9;
        const back = fwd.clone().negate();
        // A towering attacker calls for a wider angle so it does not wall off the hit.
        const ang = (alt ? 1.05 : 0.85) + clamp((sa - sd - 0.8) * 0.2, 0, 0.35);
        const pos = around(D, back, ang, d, clamp(D.cy * 0.8 + 0.35, 0.7, 3.2));
        const at = midOf(D, 0.04).addScaledVector(back, s * 0.35);
        Object.assign(S, { pos, look: frame(pos, at, 0.5, 0.53, fov, asp), fov, ap: 0.35, focus: midOf(D), roll: (mine ? -1 : 1) * 0.035, zoom: 2.5, hand: 1.3, life: 1.6 });
        S.move.subVectors(pos, at).setY(0).normalize().multiplyScalar(d * 0.08); break;
      }
      case 'side': {
        // Low tracking two-shot, cheated toward the attacker's end.
        const fov = this.fit(40), big = Math.max(sizeOf(A), sizeOf(D)), ea = extents(A), ed = extents(D);
        const ta = A.c ? Math.min(ea.back, 3.5) : A.r || 1, td = D.c ? Math.min(ed.back, 3.5) : D.r || 1;
        const span = A.home.distanceTo(D.home) + ta + td + 1.5;
        const th = Math.tan(fov * 0.5 * RAD) * asp, d = Math.max(span * 0.5 / (th * 0.86), distFor(big, 0.55, fov));
        const mid = A.home.clone().lerp(D.home, 0.5).addScaledVector(fwd, (td - ta) * 0.5), off = (mine ? 0.42 : 0.22) * (alt ? 0.85 : 1.15);
        const pos = V(mid.x + Math.cos(off) * d, clamp(big * 0.55 + 0.4, 1, 3.4), mid.z + Math.sin(off) * d);
        const at = mid.clone().setY(big * 0.5);
        let look = frame(pos, at, 0.5, 0.56, fov, asp);
        if (A.c && D.c) look = keepIn(pos, look, fov, asp, [...hull(A), ...hull(D)], 0.04, 0.96, 0.1, 0.92);
        Object.assign(S, { pos, look, fov, hand: 0.8, life: 2.5 });
        S.move.copy(fwd).multiplyScalar(1.4); break;
      }
      case 'wide': {
        const fov = this.fit(46), big = Math.max(sizeOf(A || {}), sizeOf(D || {}));
        const pos = V(11 + big, 5.5 + big, mine ? 11 : 6), at = V(0, 1.2, -0.5);
        Object.assign(S, { pos, look: frame(pos, at, 0.5, 0.58, fov, asp), fov, hand: 0.6, life: 3 });
        S.move.set(1.2, 0.8, -1.6); break;
      }
      case 'face': {
        const fov = this.fit(34), s = frameSize(A), d = distFor(s, 0.56, fov) + Math.min(A.r || 0.8, 2.5) * 0.4;
        // For the foe, swing round so the arena's landmark sits behind it.
        const ang = mine ? 0.5 : this.backdropAngle(A, fwd, 0.42, 0.25, 0.8);
        const pos = around(A, fwd, ang, d, clamp(A.cy + A.h * 0.12, 0.7, 3.4));
        const at = midOf(A, 0.04);
        Object.assign(S, { pos, look: frame(pos, at, 0.5, 0.5, fov, asp), fov, ap: 0.6, focus: at, hand: 0.7, life: 3 });
        const dir = at.clone().sub(pos).setY(0).normalize(), sw = d * (mine ? 0.08 : -0.08);
        S.move.set(-dir.z * sw, 0, dir.x * sw).addScaledVector(dir, d * 0.08); break;
      }
      case 'stare': {
        // Tight face-off insert.
        const fov = this.fit(30), e = extents(A), s = A.c ? clamp(Math.max(e.body, e.w * 1.1), 1.1, 3.2) : sizeOf(A), d = distFor(s, 0.82, fov) + Math.min(A.r || 0.8, 1.6) * 0.3;
        const pos = around(A, fwd, 0.55, d, clamp(A.cy + A.h * 0.1, 0.6, 3.4));
        const at = midOf(A, 0.1);
        // Tall serpents carry their head high and forward.
        const hd = A.c && headAt(A);
        if (hd) { at.copy(hd); at.y = e.hi * 0.62; at.z += fwd.z * 0.6; const dd = distFor(e.hi * 0.85, 0.8, fov) + e.front * 0.5; pos.set(at.x + Math.sin(0.8) * dd, at.y - 0.4, at.z + fwd.z * Math.cos(0.8) * dd); }
        else if (A.c && e.h > 3 && e.len > e.w * 3.4) { at.set(A.home.x, e.h * 0.72, A.home.z + fwd.z * e.front * 0.3); pos.y = e.h * 0.62; pos.z = at.z + fwd.z * Math.cos(0.55) * d; }
        let look = frame(pos, at, hd ? (mine ? 0.44 : 0.56) : mine ? 0.36 : 0.64, 0.5, fov, asp);
        if (A.c && (hd || e.winged)) { const b = bounds(pos, look, fov, asp, hull(A)); if (b.y0 < 0.08) look = frame(pos, look, 0.5, 0.5 + Math.min(0.2, 0.08 - b.y0), fov, asp); }
        Object.assign(S, { pos, look, fov, ap: 0.8, focus: at, roll: (mine ? 1 : -1) * 0.06, zoom: -2.5, hand: 1, life: 0.9 });
        S.move.set(fwd.x, 0, fwd.z).multiplyScalar(d * 0.07); S.move.x -= d * 0.05; break;
      }
      default: return null;
    }
    const who = kind === 'impact' ? D : kind === 'attack' || kind === 'face' ? A : null;
    if (who?.c && S.pos) {
      // Back off if an unusually shaped body would be cropped. Close-ups of giants may crop the coils but never the crest.
      const e = extents(who), pts = hull(who), at = midOf(who), roomy = e.winged || e.hi > 3.5;
      const vh = roomy ? 0.76 : 0.84, hw = roomy ? 0.8 : 0.86;
      for (let i = 0; i < 5; i++) {
        const b = bounds(S.pos, S.look, S.fov, asp, pts), need = Math.max((b.y1 - b.y0) / vh, (b.x1 - b.x0) / hw);
        if (need <= 1.02) break;
        const off = S.pos.clone().sub(at), k = Math.min(1.4, need * 1.02);
        S.pos.copy(at).addScaledVector(off, k); S.pos.y = at.y + off.y * Math.min(k, 1.1);
      }
      S.look = keepIn(S.pos, S.look, S.fov, asp, pts, 0.05, 0.95, roomy ? 0.12 : 0.07, 0.93);
    }
    if (kind === 'face' && A?.c && D?.c) {
      // Swing outward until the opponent's wings or coils leave the frame.
      const pts = hull(D), at = midOf(A);
      for (let i = 0; i < 6; i++) {
        const b = bounds(S.pos, S.look, S.fov, asp, pts);
        const ahead = pts.some((q) => (q.x - S.pos.x) * (S.look.x - S.pos.x) + (q.z - S.pos.z) * (S.look.z - S.pos.z) > 0);
        if (!ahead || b.x1 < 0 || b.x0 > 1) break;
        const off = S.pos.clone().sub(at).applyAxisAngle(UP, mine ? -0.1 : 0.1);
        if (off.x < 0) break;
        S.pos.copy(at).add(off); S.look = keepIn(S.pos, frame(S.pos, midOf(A, 0.04), 0.5, 0.5, S.fov, asp), S.fov, asp, hull(A), 0.05, 0.95, 0.1, 0.93);
      }
    }
    if (kind !== 'idle') { this.avoid(S.pos, who || (kind === 'stare' ? A : null)); S.fov = contain(B.arena, S.pos, S.look, S.fov); }
    S.subject = S.focus || null;
    return S;
  }

  // Swing angle that puts the landmark behind subject A, within [lo, hi].
  backdropAngle(A, fwd, def, lo, hi) {
    const F = this.landmark; if (!F) return def;
    const dx = A.home.x - F.x, dz = A.home.z - F.z, along = dx * fwd.x + dz * fwd.z;
    if (along <= 0) return def;
    const a = Math.atan2(dx, along);
    return a < lo - 0.9 || a > hi + 0.9 ? def : clamp(a, lo, hi);
  }
  // Keep the lens out of the other fighter's body.
  avoid(pos, keep) {
    for (const o of this.B.sides || []) {
      if (o === keep || !o.c?.obj?.visible || !o.home) continue;
      const e = extents(o), f = o.home.z > 0 ? -1 : 1, cz = o.home.z + f * e.zc;
      if (pos.y > e.hi + 0.4) continue;
      const rx = e.w + 1.0, rz = e.len / 2 + 1.0, dx = (pos.x - o.home.x) / rx, dz = (pos.z - cz) / rz, q = Math.hypot(dx, dz);
      if (q < 1) { const nx = q < 0.05 ? 1 : dx / q, nz = q < 0.05 ? 0 : dz / q; pos.x = o.home.x + nx * rx; pos.z = cz + nz * rz; }
    }
    return pos;
  }
  // A held shot on one fighter with extra room, for status, healing and level-up beats.
  beat(A, D, { fill = 0.46, ang = 0.6, sx = 0.5, sy = 0.5, lift = 0, cut = true, fov = 36, ap = 0, roll = 0, push = 0.08, swing = 0.06, life = 2 } = {}) {
    fov = this.fit(fov);
    const fwd = facing(A, D), s = frameSize(A), d = distFor(s, fill, fov) + Math.min(A.r || 0.8, 2.5) * 0.35, at = midOf(A, lift);
    const pos = around(A, fwd, ang, d, clamp(A.cy + A.h * 0.1, 0.7, 3.4)); pos.z += at.z - A.home.z;
    this.avoid(pos, A);
    let look = keepIn(pos, frame(pos, at, sx, sy, fov, this.aspect), fov, this.aspect, hull(A), 0.05, 0.95, 0.08, 0.9);
    fov = contain(this.B.arena, pos, look, fov);
    const dir = at.clone().sub(pos).setY(0).normalize();
    const S = { pos, look, fov, ap, focus: at, subject: at, roll, hand: 0.6, move: V(-dir.z * d * swing, 0, dir.x * d * swing).addScaledVector(dir, d * push), zoom: 0, k: 6, life };
    this.apply('face', S, cut); return S;
  }
  // Free-form held shot that still respects the arena.
  hold(pos, look, { fov = 40, ap = 0, focus = null, roll = 0, move = null, life = 2, cut = true, dur, kind = 'held', featured = null, hand = 0.6, sx, sy } = {}) {
    fov = this.fit(fov); pos = pos.clone(); look = look.clone();
    if (sx !== undefined) look = frame(pos, look, sx, sy ?? 0.5, fov, this.aspect);
    fov = contain(this.B.arena, pos, look, fov);
    const S = { pos, look, fov, ap, focus, subject: focus, roll, hand, move: move ? move.clone() : V(), zoom: 0, k: 6, life };
    this.apply(kind, S, cut, dur); this.featured = featured; return S;
  }

  // ---------- shot control ----------
  // Classic arenas keep their original framing and only gain the smoother rig.
  legacy(kind, pos, look, fov, cut) {
    const B = this.B, drift = B.drift;
    this.apply(kind, { pos, look, fov, ap: 0, roll: 0, hand: 0.5, move: V(), zoom: 0, k: kind === 'idle' ? 4 : 6, life: 2, classic: true }, cut);
    B.drift = this.own = drift;
  }

  shot(kind, A, D, cut = true) {
    if (kind === 'custom') return this.customShot(A, D, cut);
    let S = this.compose(kind, A, D);
    if (!S) return this.customShot(A, D, cut, kind);
    this.apply(kind, S, cut);
  }
  apply(kind, S, cut, dur) {
    const B = this.B, prev = B.kind;
    this.custom = null; this.cur = S; this.age = 0; this.moved = 0; this.zoomed = 0; if (kind !== 'trainer') this.featured = null; this.yieldDof = false;
    // drift stays a velocity so outside code can read, replace or clear it.
    this.own = B.drift = S.move.clone().multiplyScalar(2.2 / S.life);
    if (kind === 'idle') { B.drift = V(); this.own = B.drift; }
    B.kind = this.lastKind = kind;
    B.tPos.copy(S.pos); B.tLook.copy(S.look); B.tFov = S.fov; B.camK = S.k; B.roll = 0;
    this.apGoal = S.ap; this.focusAt = S.focus || null; this.rollGoal = S.roll; this.handGoal = S.hand;
    this.subject = S.subject || null;
    this.vp.set(0, 0, 0); this.vl.set(0, 0, 0); this.vf.v = 0;
    if (cut) this.snap();
    else {
      const dist = B.camPos.distanceTo(B.tPos);
      this.startBlend(dur ?? (kind === 'idle' ? clamp(0.7 + dist * 0.05, 0.8, 1.4) : clamp(0.35 + dist * 0.03, 0.4, 0.8)) * (B.pace?.cam || 1));
    }
  }
  focusOn(at, ap) { if (this.cur) { this.focusAt = this.subject = at; this.apGoal = ap; } }
  snap() {
    const B = this.B; this.blend = null; B.shift = 0;
    B.camPos.copy(B.tPos); B.camLook.copy(B.tLook); B.fov = B.tFov;
    this.roll = this.rollGoal + (B.roll || 0); this.hand = this.handGoal; this.ap = this.apGoal;
    this.vp.set(0, 0, 0); this.vl.set(0, 0, 0); this.vf.v = 0;
    this.writeDof(true);
  }
  startBlend(dur, fn = smoother) {
    const B = this.B;
    this.blend = { t: 0, dur, fn, p: B.camPos.clone(), l: B.camLook.clone(), fov: B.fov, };
  }

  customShot(A, D, cut, kind = 'custom') {
    const B = this.B;
    let o = {};
    if (isVec(A)) o = { pos: A, look: isVec(D) ? D : null };
    else if (A && typeof A === 'object' && !A.home) { o = A; if (typeof D === 'boolean') cut = D; }
    else if (D && typeof D === 'object' && !D.home) o = isVec(D) ? { look: D } : D;
    else if (typeof A === 'function') o = { update: A };
    if (o.cut !== undefined) cut = o.cut;
    this.enterCustom(kind, o);
    const pos = toV(o.pos || o.p || o.position || o.from), look = toV(o.look || o.l || o.target || o.at || o.lookAt);
    if (pos) B.tPos.copy(pos);
    if (look) B.tLook.copy(look);
    if (o.fov) B.tFov = o.fov;
    if (this.hd && pos && !o.update) B.tFov = contain(B.arena, B.tPos, B.tLook, B.tFov);
    const k = o.k ?? o.camK ?? o.speed; B.camK = k ?? 6;
    const dr = toV(o.drift); B.drift = dr ? dr.clone() : null;
    if (o.roll !== undefined) B.roll = o.roll;
    if (cut && !o.dur) { B.shift = 0; B.camPos.copy(B.tPos); B.camLook.copy(B.tLook); B.fov = B.tFov; this.roll = B.roll || 0; }
    else if (o.dur) this.startBlend(o.dur, typeof o.ease === 'function' ? o.ease : ease[o.ease] || smoother);
    return B;
  }
  enterCustom(kind, o) {
    const B = this.B;
    if (B.drift && B.drift === this.own) B.drift = null;
    this.custom = o; this.cur = null; this.blend = null; this.age = 0; this.subject = null;
    B.kind = this.lastKind = kind; this.rollGoal = 0; this.handGoal = o.handheld ?? 0;
    this.apGoal = 0; this.focusAt = null;
    const ownsDof = o.aperture !== undefined || o.focus !== undefined || o.dof !== undefined;
    // Release our own depth of field; anything VFX already wrote is kept.
    if (!ownsDof && this.wrote.a > 0 && POST.aperture === this.wrote.a && POST.focus === this.wrote.f) { POST.aperture = 0; POST.focus = 0; this.wrote.a = this.wrote.f = 0; }
    this.ap = 0; this.yieldDof = !ownsDof;
  }

  // ---------- per frame ----------
  update(dt) {
    const B = this.B, c = B.camera;
    this.t += dt; this.age += dt;
    if (B.kind !== this.lastKind) {
      this.enterCustom(B.kind, {}); // kind assigned directly from outside
    }
    this.drive?.(dt);
    const S = this.cur, C = this.custom;
    if (C?.update) C.update(B, dt, this.age);

    if (S?.classic) { if (B.kind !== 'idle' && B.drift) B.tPos.addScaledVector(B.drift, dt); }
    else if (S && B.kind === 'idle' && (B.P || B.E)) {
      const P = B.P || { home: V(0, 0, B.gap), h: 1.7, r: 0.9 }, E = B.E || { home: V(0, 0, -B.gap), h: 1.7, r: 0.9 };
      const I = this.idlePose(P, E);
      const sw = Math.sin(this.t * 0.21) * 0.045;
      B.orbit = I.th + sw;
      _d.subVectors(I.pos, I.pivot).applyAxisAngle(UP, sw);
      B.tPos.copy(I.pivot).add(_d); B.tPos.y = I.pos.y + Math.sin(this.t * 0.33) * 0.05;
      B.tLook.copy(I.look); B.tFov = I.fov;
      // Open submenus are wider and taller, so ease the pair up and to the left.
      const pg = B.menu?.firstChild ? B.menu.dataset.page : '';
      const want = !pg || pg === 'root' || this.aspect < 1.2 || MOBILE ? 0 : pg === 'fight' ? 0.6 : 1;
      this.room = damp(this.room || 0, want, 5, dt);
      if (this.room > 0.001) {
        _d.subVectors(I.look, B.tPos).applyAxisAngle(UP, -0.07 * this.room);
        _r.crossVectors(_d, UP).normalize(); _d.applyAxisAngle(_r, -0.045 * this.room);
        B.tLook.copy(B.tPos).add(_d);
      }
    } else if (B.drift) {
      if (S && B.drift === this.own) {
        // ease-out travel that settles after `life` seconds, with a faint residual creep
        const u = clamp(this.age / S.life, 0, 1), m = 1 - (1 - u) ** 2.2 + Math.max(0, this.age - S.life) * 0.04;
        B.tPos.addScaledVector(S.move, m - this.moved); this.moved = m;
        if (S.zoom) B.tFov += S.zoom * (m - (this.zoomed ?? 0));
        this.zoomed = m;
      } else B.tPos.addScaledVector(B.drift, dt);
    }

    if (this.blend) {
      const bl = this.blend; bl.t += dt; const u = clamp(bl.t / bl.dur, 0, 1), k = bl.fn(u);
      B.camLook.lerpVectors(bl.l, B.tLook, k);
      // travel on an arc around the look point instead of cutting through the fighters
      const ax = bl.p.x - bl.l.x, az = bl.p.z - bl.l.z, bx = B.tPos.x - B.tLook.x, bz = B.tPos.z - B.tLook.z;
      const a0 = Math.atan2(ax, az); let da = Math.atan2(bx, bz) - a0; da = Math.atan2(Math.sin(da), Math.cos(da));
      const r = lerp(Math.hypot(ax, az), Math.hypot(bx, bz), k), a = a0 + da * k;
      B.camPos.set(B.camLook.x + Math.sin(a) * r, lerp(bl.p.y, B.tPos.y, k), B.camLook.z + Math.cos(a) * r);
      B.fov = lerp(bl.fov, B.tFov, k);
      if (u >= 1) this.blend = null;
    } else if (C || S?.direct) {
      if (S?.direct) { B.camPos.copy(B.tPos); B.camLook.copy(B.tLook); B.fov = B.tFov; }
      else {
        const k = 1 - Math.exp(-(B.camK || 4) * dt);
        B.camPos.lerp(B.tPos, k); B.camLook.lerp(B.tLook, k); B.fov = damp(B.fov, B.tFov, C.k ?? C.camK ?? 5, dt);
      }
    } else if (dt > 0) {
      const st = 1.6 / (B.camK || 4);
      spring3(B.camPos, B.tPos, this.vp, st, dt); spring3(B.camLook, B.tLook, this.vl, st * 0.8, dt);
      B.fov = spring(B.fov, B.tFov, this.vf, 'v', 0.28, dt);
    }
    this.roll = damp(this.roll, this.rollGoal + (B.roll || 0), 5, dt);
    this.hand = damp(this.hand, this.handGoal, 3, dt);

    // handheld drift and noise shake, scaled with subject distance
    const dist = Math.max(1, B.camPos.distanceTo(B.camLook)), t = this.t;
    c.position.copy(B.camPos);
    if (this.hd) {
      const A = B.arena, lim = camLimit(A);
      if (lim) { const r = Math.hypot(c.position.x, c.position.z); if (r > lim) { c.position.x *= lim / r; c.position.z *= lim / r; } }
      if (A.floorAt && Math.hypot(c.position.x, c.position.z) >= 15) c.position.y = Math.max(c.position.y, floorAt(A, c.position.x, c.position.z) + 0.35);
    }
    c.lookAt(B.camLook);
    const h = this.hand, amp = Math.min(dist, 12) * 0.006 * h;
    c.translateX(wob(t * 0.45, 1) * amp); c.translateY(wob(t * 0.38, 2) * amp * 0.7);
    B.sh = Math.max(0, B.sh - dt * 1.8);
    const sh = B.sh > 0 ? Math.min(1.6, B.sh) ** 1.25 : 0, f = t * 17;
    if (sh) { const m = Math.min(dist, 14) * 0.012 * sh; c.translateX(wob(f, 5) * m); c.translateY(wob(f, 6) * m * 1.2); }
    c.rotateY(wob(t * 0.5, 3) * 0.0035 * h + wob(f, 7) * 0.03 * sh);
    c.rotateX(wob(t * 0.42, 4) * 0.003 * h + wob(f, 8) * 0.035 * sh);
    c.rotateZ(this.roll + wob(t * 0.3, 9) * 0.004 * h + wob(f * 0.8, 10) * 0.03 * sh);
    c.fov = clamp(B.fov, 8, 100);
    if (!this.hd) {
      const asp = c.aspect || 16 / 9, narrow = asp < 1.2;
      c.fov = Math.min(80, B.fov * (narrow ? 1 + (1.2 - asp) * 0.8 : 1));
      B.shift = damp(B.shift || 0, B.kind === 'idle' ? 1 : 0, 4, dt);
      // setViewOffset derives the aspect from its full size, so keep that ratio.
      c.setViewOffset(asp, 1, narrow ? 0 : 0.06 * asp * B.shift, (narrow ? 0.12 : 0.04) * B.shift, asp, 1);
    } else if (c.view?.enabled) c.clearViewOffset();
    c.updateProjectionMatrix();
    this.writeDof(false, dt);
    if (this.hd) this.clearTrainers();
  }

  writeDof(snap, dt = 0) {
    if (!this.hd) return;
    const B = this.B, C = this.custom;
    if (C) {
      if (this.yieldDof) return;
      const f = C.focus ?? C.dof?.focus, a = C.aperture ?? C.dof?.aperture ?? (typeof C.dof === 'number' ? C.dof : 0.5);
      const fv = toV(f);
      POST.focus = typeof f === 'number' ? f : B.camPos.distanceTo(fv || B.camLook);
      POST.aperture = a; this.wrote.f = POST.focus; this.wrote.a = a; return;
    }
    if (!snap && (POST.aperture !== this.wrote.a || POST.focus !== this.wrote.f)) this.yieldDof = true;
    if (this.yieldDof) return;
    this.ap = snap ? this.apGoal : damp(this.ap, this.apGoal, 6, dt);
    if (this.ap < 0.01 && this.apGoal === 0) { this.ap = 0; POST.focus = 0; POST.aperture = 0; }
    else {
      const at = this.focusAt || this.lastFocus || B.camLook; this.lastFocus = at;
      POST.focus = Math.max(0.5, B.camPos.distanceTo(at)); POST.aperture = this.ap;
    }
    this.wrote.f = POST.focus; this.wrote.a = POST.aperture;
  }

  // ---------- trainers ----------
  placeTrainers() {
    const B = this.B, g = B.gap, [me, foe] = B.humans;
    // Both stand on the far (-X) side of the line, where the camera rarely goes.
    // The classic water court is a small island, so trainers stand closer there.
    const tight = !B.arena.hd && B.arena.biome === 'water', lim = camLimit(B.arena);
    const put = (h, x, z) => {
      const r = Math.hypot(x, z), max = lim ? lim - 3 : Infinity; if (r > max) { x *= max / r; z *= max / r; }
      h.obj.position.set(x, 0, z); h.obj.rotation.y = Math.atan2(-x, (z > 0 ? -g : g) - z);
      if (h.hiddenByCam) { h.obj.visible = true; h.hiddenByCam = false; }
    };
    const spots = typeof B.arena.trainerSpots === 'function' ? B.arena.trainerSpots(g) : null;
    const [a, b] = spots || (tight ? [[-3.5, g + 4.5], [-5, -g - 3]] : [[-4.5, g + 7], [-7.5, -g - 4.5]]);
    put(me, a[0], a[1]);
    if (foe) put(foe, b[0], b[1]);
  }
  clearTrainers() {
    const B = this.B, c = B.camera.position, at = this.subject;
    for (const h of B.humans || []) {
      if (h === this.featured || this.custom) { if (h.hiddenByCam) { h.obj.visible = true; h.hiddenByCam = false; } continue; }
      const p = h.obj.position, dx = p.x - c.x, dz = p.z - c.z;
      let hide = Math.hypot(dx, dz) < 2.2 && c.y < 3.5;
      if (!hide && at) {
        const sx = at.x - c.x, sz = at.z - c.z, L = sx * sx + sz * sz, u = (dx * sx + dz * sz) / Math.max(L, 1e-4);
        // Hide trainers that block the subject or crowd the background of a close-up.
        const off = Math.hypot(dx - sx * u, dz - sz * u), L1 = Math.sqrt(L);
        if (u > 0 && ((u < 1 && off < 1.3) || (u >= 1 && off < 1.2 + (u - 1) * L1 * 0.45))) hide = true;
      }
      if (hide && h.obj.visible) { h.obj.visible = false; h.hiddenByCam = true; }
      else if (!hide && h.hiddenByCam) { h.obj.visible = true; h.hiddenByCam = false; }
    }
  }

  // ---------- sequences ----------
  // Directly driven path: fn(k, pos, look) returns fov.
  async path(kind, dur, fn, { e = ease.io, ap = 0, focus = null, roll = 0, hand = 0.5, skip = false } = {}) {
    const B = this.B, S = { pos: V(), look: V(), fov: 45, ap, focus, subject: focus, roll, hand, move: V(), zoom: 0, k: 20, life: dur, direct: true };
    const feat = kind === 'trainer' ? this.featured : null;
    S.fov = fn(0, S.pos, S.look); this.apply(kind, S, true); this.featured = feat;
    let skipped = false;
    if (clock.skip) { B.tFov = fn(1, B.tPos, B.tLook); this.snap(); return; }
    await new Promise((res) => {
      let t = 0;
      this.drive = (dt) => {
        if (this.cur !== S) { this.drive = null; return res(); }
        t += dt; if (skip && t > 0.3 && (hit('Enter', 'Space', 'KeyE', 'Escape') || B.clicked)) { B.clicked = false; skipped = true; }
        const u = skipped ? 1 : clamp(t / dur, 0, 1);
        B.tFov = fn(e(u), B.tPos, B.tLook, u);
        if (u >= 1) { this.drive = null; res(); }
      };
    });
  }

  // Sweeping reveal: glide off the lake below the falls and crane round into the arena.
  introPath() {
    const A = this.B.arena, pts = (a) => (Array.isArray(a) ? a.map(toVec).filter(Boolean) : []);
    let P = pts(A.intro?.pos), L = pts(A.intro?.look);
    if (P.length && L.length) {
      if (P.length === 1) P = [P[0], P[0].clone().lerp(L[L.length - 1], 0.15)];
      if (L.length === 1) L = [L[0], L[0].clone()];
      return { P, L, own: true };
    }
    const lim = camLimit(A), F = this.landmark;
    if ((!A.biome || A.biome === 'meadow') && !lim) return { P: pts([[6, 9.5, -30], [13, 8, -14], [13.5, 5, 2], [8.5, 2.8, 11]]), L: pts([[-22, 7.5, -58], [-12, 4, -32], [-3, 1.8, -8], [-0.5, 1.3, -1.5]]), own: true };
    // Generic reveal: open on the landmark and crane round to the player's side.
    const f = F || V(-20, 5, -40), a0 = Math.atan2(-f.x, -f.z), a1 = 0.66;
    let da = a0 - a1; da = Math.atan2(Math.sin(da), Math.cos(da)); da = clamp(da, -2.2, 2.2);
    const R = lim ? Math.min(lim * 0.92, 17) : 17, top = lim ? 6.5 : 8.5;
    P = [0, 0.33, 0.66, 1].map((k) => { const a = a1 + da * (1 - k), r = R * lerp(1, 0.82, k); return V(Math.sin(a) * r, lerp(top, 2.8, k), Math.cos(a) * r); });
    const end = V(-0.5, 1.3, -1.5);
    L = [f.clone(), f.clone().lerp(end, 0.45), f.clone().lerp(end, 0.85), end];
    return { P, L, own: false };
  }
  intro(o = {}) {
    const B = this.B; B.clicked = false;
    const I = this.introPath(), dur = o.dur ?? B.pace?.intro ?? 3.0, from = o.from ?? B.pace?.introFrom ?? 0;
    const P = new THREE.CatmullRomCurve3(I.P, false, 'centripetal'), L = new THREE.CatmullRomCurve3(I.L, false, 'centripetal');
    const e = (t) => { const s = t * t * (3 - 2 * t); return lerp(s, 1 - (1 - t) ** 2, 0.55); };
    return this.path('intro', dur, (k, p, l) => {
      const u = lerp(from, 1, k); P.getPoint(u, p); L.getPoint(u, l);
      if (!I.own) contain(B.arena, p, l, 48, 1.2);
      return this.fit(lerp(52, 44, u));
    }, { e, hand: 0.4, skip: true });
  }
  trainerShot(h) {
    const o = h.obj.position, fov = this.fit(34), H = (h.height || 1.62) / 1.62, at = V(o.x, 1.1 * H, o.z);
    this.featured = h;
    const pos = V(o.x + 1.1 * H, 1.3 * H, o.z + 4.0 * H);
    const look = frame(pos, at, 0.62, 0.47, fov, this.aspect);
    const S = { pos, look, fov: contain(this.B.arena, pos, look, fov), ap: 0.6, focus: at, subject: null, roll: 0, hand: 0.6, move: V(-0.35, 0.05, -0.5), zoom: 0, k: 6, life: 2.5 };
    this.apply('trainer', S, true);
  }
  async faceOff() {
    const B = this.B, { P, E } = B;
    if (clock.skip || !P || !E) return;
    const mode = B.pace?.faceOff ?? 'full';
    if (mode === 'none') {
      const I = this.idlePose(P, E);
      this.shot('idle', P, E, true);
      B.camPos.copy(I.pos).sub(I.pivot).applyAxisAngle(UP, 0.18).multiplyScalar(1.12).add(I.pivot); B.camPos.y = I.pos.y * 0.85;
      B.fov = I.fov + 3; this.startBlend(0.7, outQuint);
      await wait(0.2); return;
    }
    document.body.classList.add('cine'); B.hud?.classList.add('faceoff');
    B.clicked = false;
    const beat = async (A, D, dur, pose) => {
      this.shot('stare', A, D); A.c.play?.(pose, { dur });
      await anim(dur, (k) => { if (!A.c.play) A.c.lunge = -Math.sin(k * Math.PI) * 0.5; }, ease.lin); A.c.lunge = 0;
    };
    const len = mode === 'short' ? 0.5 : 0.75;
    await beat(E, P, len, 'charge');
    await beat(P, E, len, 'charge');
    document.body.classList.remove('cine'); B.hud?.classList.remove('faceoff');
    // Settle into the idle composition from a low, wide start.
    const I = this.idlePose(P, E);
    this.shot('idle', P, E, true);
    B.camPos.copy(I.pos).sub(I.pivot).applyAxisAngle(UP, 0.35).multiplyScalar(1.25).add(I.pivot); B.camPos.y = I.pos.y * 0.7;
    B.fov = I.fov + 6; this.startBlend(mode === 'short' ? 0.8 : 1.1, outQuint);
    await wait(mode === 'short' ? 0.3 : 0.45);
  }
}
