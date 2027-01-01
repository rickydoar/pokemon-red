import { clock } from '../../../../core.js';
import { camLimit, floorAt } from '../../../battle/framing.js';
import { V, UP, ease, clamp, lerp } from '../../stage.js';
import { hullOf, sizeOf, topOf, unhide } from '../mind/common.js';

// Body samples plus explicit headroom, since the sampled hull alone can drop it.
const body = (s, pad, top, at) => [...hullOf(s, pad, 0, at).map((p) => p.setY(Math.max(p.y, -0.2))), V(at.x, at.y + topOf(s) + top, at.z), V(at.x, Math.max(0, at.y) - 0.2, at.z)];

// Scripted camera for signature moves. Every shot is fitted around the fighters it holds and then
// driven frame by frame, so orbits, push-ins, lens punches and dutch angles stay composed on any
// pairing and from either side. The camera keeps to the +X side of the field like the director.

const tanH = (fov) => Math.tan((fov * Math.PI) / 360);
const fovOf = (t) => (Math.atan(t) * 360) / Math.PI;
const _f = V(), _r = V(), _u = V(), _d = V();

const DEF = { ang: 0.8, pitch: 0.05, fov: 42, zoom: 1, roll: 0, lead: 0, lift: 0, shift: 0 };

// Fit `pts` seen from direction `back`. Returns the look point and distance.
function fit(pts, back, fov, asp, margin, look) {
  const tv = tanH(fov) * margin, th = tv * asp;
  _f.copy(back).negate(); _r.crossVectors(_f, UP).normalize(); _u.crossVectors(_r, _f);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  const q = pts.map((p) => { const a = [p.dot(_r), p.dot(_u), p.dot(_f)]; x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]); z0 = Math.min(z0, a[2]); z1 = Math.max(z1, a[2]); return a; });
  let cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; const cz = (z0 + z1) / 2;
  const need = () => { let d = 1.5; for (const [x, y, z] of q) d = Math.max(d, Math.abs(x - cx) / th - (z - cz), Math.abs(y - cy) / tv - (z - cz)); return d; };
  for (let it = 0; it < 3; it++) {
    const d = need(); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const [x, y, z] of q) { const w = Math.max(0.1, z - cz + d); a0 = Math.min(a0, (x - cx) / w); a1 = Math.max(a1, (x - cx) / w); b0 = Math.min(b0, (y - cy) / w); b1 = Math.max(b1, (y - cy) / w); }
    cx += ((a0 + a1) / 2) * d; cy += ((b0 + b1) / 2) * d;
  }
  look.set(0, 0, 0).addScaledVector(_r, cx).addScaledVector(_u, cy).addScaledVector(_f, cz);
  return need();
}

class Rig {
  constructor(C) {
    this.C = C; this.B = C.B; this.D = C.B.director; this.shot = null; this.cur = null;
    this.punch = 0; this.pos = V(); this.look = V(); this.back = V(); this.fov = 45; this.roll = 0;
    this.side = C.dir.z <= 0 ? 1 : -1; // +1 when the attack runs left to right on screen
    this.task = C.S.task(60, (k, dt) => this.tick(dt));
  }
  get live() { return this.cur && this.D?.cur === this.cur; }

  solve(sh, k) {
    const C = this.C, A = this.B.arena, asp = C.S.cam.aspect || 1.78, P = {};
    for (const key in DEF) P[key] = lerp(sh.from[key], sh.to[key], k);
    const narrow = clamp((1.6 - asp) / 1, 0, 1);
    let ang = P.ang;
    // Tall screens see two-shots down the line of attack.
    if (sh.both) ang = lerp(ang, Math.sign(ang || 1) * Math.max(Math.abs(ang), 1.0), narrow);
    const fov = narrow > 0 ? Math.min(72, fovOf(tanH(P.fov) * (1.6 / asp) ** 0.6)) : P.fov;
    let pitch = clamp(P.pitch, -0.4, 1.3);
    const aim = () => this.back.set(Math.sin(ang), 0, 0).addScaledVector(sh.fwd, Math.cos(ang)).setY(Math.tan(pitch)).normalize();
    const back = aim();
    let pts = sh.pts;
    if (sh.follow) { _d.subVectors(sh.follow.c.obj.position, sh.follow0); pts = pts.map((p) => p.clone().add(_d)); }
    const fa = Math.max(asp, 0.75);
    let d = fit(pts, back, fov, fa, sh.margin, this.look) / P.zoom;
    // A low angle may only dip as far as the ground allows.
    const low = -Math.asin(clamp((this.look.y + P.lift - 0.6) / d, 0, 0.9));
    if (pitch < low) { pitch = low; aim(); d = fit(pts, back, fov, fa, sh.margin, this.look) / P.zoom; }
    this.look.addScaledVector(C.dir, P.lead).addScaledVector(_r, P.shift * this.side); this.look.y += P.lift;
    this.pos.copy(this.look).addScaledVector(back, d);
    let lens = fov;
    // Stay inside the arena and under its roof, widening the lens to keep the framing.
    const lim = (camLimit(A) || 26) - 0.4, roof = C.S.indoor ? 9 : 16;
    let t = 1; const hr = Math.hypot(this.pos.x, this.pos.z);
    if (hr > lim) {
      const dx = this.pos.x - this.look.x, dz = this.pos.z - this.look.z, a = dx * dx + dz * dz, b = 2 * (this.look.x * dx + this.look.z * dz), c = this.look.x ** 2 + this.look.z ** 2 - lim * lim;
      if (a > 1e-6 && c < 0) t = (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a);
    }
    if (this.pos.y > roof && this.pos.y > this.look.y + 0.5) t = Math.min(t, (roof - this.look.y) / (this.pos.y - this.look.y));
    if (t < 1) { t = clamp(t, 0.4, 1); lens = Math.min(Math.max(fov, 70), fovOf(tanH(fov) / t)); this.pos.lerpVectors(this.look, this.pos, t); }
    this.pos.y = Math.max(0.4, this.pos.y, floorAt(A, this.pos.x, this.pos.z) + (Math.hypot(this.pos.x, this.pos.z) >= 15 ? 0.8 : 0));
    this.fov = lens + this.punch; this.roll = P.roll * this.side;
  }

  write(snap) {
    const B = this.B, D = this.D, c = B.camera;
    B.tPos.copy(this.pos); B.tLook.copy(this.look); B.tFov = this.fov;
    if (this.live) { D.rollGoal = this.roll; D.roll = this.roll; if (!D.blend) { B.camPos.copy(this.pos); B.camLook.copy(this.look); B.fov = this.fov; } }
    else { B.camPos.copy(this.pos); B.camLook.copy(this.look); B.fov = this.fov; B.roll = this.roll; }
    if (snap && c) { c.position.copy(this.pos); c.lookAt(this.look); c.rotateZ(this.roll); c.fov = clamp(this.fov, 8, 100); c.updateProjectionMatrix(); c.updateMatrixWorld(); }
  }

  tick(dt) {
    const sh = this.shot; if (!sh || dt <= 0) return;
    if (this.D?.apply && !this.live) { this.shot = null; return; } // something else took the camera
    sh.t += dt; this.punch *= Math.exp(-7 * dt);
    this.solve(sh, sh.e(clamp(sh.t / sh.dur, 0, 1)));
    this.write(false);
  }

  stop() {
    this.task.t = 1e9; this.task.fn = null; this.shot = null;
    if (this.live) { this.cur.direct = false; this.cur.k = this.B.camK = 4; this.D.rollGoal *= 0.5; }
    else if (!this.D?.apply) this.B.roll = 0;
  }
}
export const rigOf = (C) => (C.rig ||= new Rig(C));

/**
 * Cut to (or blend into) a moving shot.
 *   on: 'A' | 'D' | 'both'. Single shots hide the other fighter unless `crowd` (or `withA` on 'D') is set. at: where the attacker stands for this shot (melee). pts: extra world points to hold.
 *   pad: room around the bodies in meters. top: headroom. follow: track the attacker's live position.
 *   dur, e: length and easing of the move. blend: seconds to glide in from the previous shot (default cuts).
 *   from / to: { ang, pitch, fov, zoom, roll, lead, lift, shift }. Keys given on the shot itself apply to both.
 *     ang   'A'/'D': 0 faces the subject, 1.57 is its flank, 3.14 is behind it.
 *           'both': 0 is side-on, positive swings behind the attacker, negative behind the defender.
 *     pitch radians above the subject (negative looks up). zoom > 1 is tighter. roll in radians.
 *     lead  meters the aim moves along the attack. lift meters up. shift meters along the attack on screen.
 * Returns { pos, look, fov } of the opening frame.
 */
export function cine(C, o = {}) {
  const R = rigOf(C), on = o.on || 'both', both = on === 'both', pad = o.pad ?? 0.5, top = o.top ?? 0.3;
  const atA = o.at || C.home, pts = [...(o.pts || [])];
  let fwd, other = null;
  if (both) {
    pts.push(...body(C.A, pad, o.topA ?? top, atA.clone().addScaledVector(C.dir, -(o.recoil ?? 0.6))), ...body(C.D, pad, o.topD ?? top, C.dh.clone().addScaledVector(C.dir, 0.6)));
    pts.push(C.at(C.dist / 2, 0, 0));
    fwd = C.dir.clone();
  } else {
    const s = on === 'A' ? C.A : C.D, at = on === 'A' ? atA : C.dh;
    other = on === 'A' ? C.D : C.A;
    fwd = on === 'A' ? C.dir.clone() : C.dir.clone().negate();
    const m = Math.max(0, 1.5 - sizeOf(s)); // tiny fighters keep some air around them
    pts.push(...body(s, pad + m, top + m, at));
    if (o.withA && on === 'D') { pts.push(...body(C.A, pad * 0.5, 0.3, atA)); other = null; }
  }
  const base = { ...DEF, ang: both ? 0.4 : 0.8 };
  for (const key in DEF) if (o[key] !== undefined) base[key] = o[key];
  const from = { ...base, ...o.from }, to = { ...from, ...o.to };
  if (both) { from.ang = Math.PI / 2 + from.ang; to.ang = Math.PI / 2 + to.ang; }
  const sh = { both, pts, fwd, from, to, t: 0, dur: Math.max(0.01, o.dur ?? 1), e: o.e || ease.out, margin: o.margin ?? 0.88, follow: o.follow ? C.A : null, follow0: atA.clone() };
  R.shot = sh; R.punch = 0; R.solve(sh, 0);
  unhide(C);
  if (other?.c?.obj.visible && !o.crowd) {
    // Take the other fighter out of a close shot it would block.
    // Close shots on one fighter leave the other out, unless the shot asks for company.
    other.c.obj.visible = false; C._hidden = other.c.obj;
  }
  const D = R.D;
  if (D?.apply) {
    const S = { pos: R.pos.clone(), look: R.look.clone(), fov: R.fov, ap: o.ap || 0, focus: R.look, subject: R.look, roll: R.roll, hand: 0.8, move: V(), zoom: 0, k: 20, life: sh.dur, direct: true };
    D.apply('signature', S, !o.blend, o.blend); R.cur = S;
  } else C.S.camSet(R.pos, R.look, R.fov);
  R.write(!o.blend);
  return { pos: R.pos.clone(), look: R.look.clone(), fov: R.fov };
}

/** Kick the lens wider (positive degrees) or tighter, easing back. */
export function punch(C, deg = 8) { if (C.rig) C.rig.punch = deg; }
/** Freeze the action for a beat. */
export function hitStop(s = 0.12) { if (!clock.skip) clock.stop = Math.max(clock.stop, s); }
