import * as THREE from 'three';
import { REST, newPose, copyPose, mixPose, Solver } from './pose.js';
import { CLIPS, FIDGETS } from './clips.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const { sin, cos, PI } = Math;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4();

class Spring {
  constructor(k = 120, c = 9) { this.x = 0; this.v = 0; this.k = k; this.c = c; }
  step(target, dt) {
    const n = Math.ceil(dt / (1 / 120)), h = dt / Math.max(1, n);
    for (let i = 0; i < n; i++) { this.v += ((target - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    return this.x;
  }
}
const FID = Object.keys(FIDGETS);

export class Animator {
  constructor(c, rig, u) {
    this.c = c; this.u = u; this.solver = new Solver(rig, c.body);
    this.base = newPose(); this.cur = newPose(); this.from = newPose(); this.tmp = newPose();
    this.turn = 1; this.t = Math.random() * 10; this.phase = 0; this.mv = 0; this.bt = 0; this.lg = 0;
    this.act = null; this.fid = null; this.fade = 1; this.fadeDur = 0.12;
    this.blinkT = 1 + Math.random() * 2; this.blink = -1; this.fidT = 3 + Math.random() * 4; this.lastFid = '';
    this.gazeT = 1; this.gx = 0; this.gy = 0; this.ex = 0; this.ey = 0; this.lyaw = 0; this.lpit = 0;
    this.lastEnd = { name: '', at: -9 };
    this.sp = { ty: [0, 1, 2, 3, 4, 5].map((i) => new Spring(140 - i * 14, 8)), tp: [0, 1, 2, 3, 4, 5].map((i) => new Spring(150 - i * 14, 8)),
      arm: new Spring(110, 8), head: new Spring(160, 12), headY: new Spring(120, 10), sq: new Spring(220, 12) };
    this.prev = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.hasPrev = false; this.prevYaw = 0;
    this.expr = null;
  }

  play(name, opts = {}) {
    const clip = Object.prototype.hasOwnProperty.call(CLIPS, name) ? CLIPS[name] : null;
    if (!clip) return 0;
    opts = opts || {};
    if (this.act?.name === 'faint' && name === 'hit') return 0;
    const dur = opts.dur > 0 && Number.isFinite(opts.dur) ? clamp(opts.dur, 0.1, 20) : clip.dur;
    const power = clamp(opts.power ?? 0.7, 0, 1);
    // Moves often call shoot/attack at the moment of release, right after a charge or wind-up.
    const primed = this.act?.name === 'charge' || (this.lastEnd.name === 'charge' && this.t - this.lastEnd.at < 0.6) || this.c.lunge < -0.2 || this.lg < -0.2;
    const fast = (name === 'shoot' || name === 'attack') && (opts.windup === undefined ? primed : !opts.windup);
    this.snapshot(name === 'hit' ? 0.04 : name === 'intro' ? 0.02 : fast ? 0.05 : 0.1);
    this.act = { name, clip, t: 0, dur, o: { fast, power } };
    this.fid = null; this.fidT = 4 + Math.random() * 4;
    if (name === 'intro') this.update(0);
    return dur;
  }
  fidget(name) { if (FIDGETS[name]) { this.snapshot(0.15); this.fid = { name, clip: FIDGETS[name], t: 0, dur: FIDGETS[name].dur }; } }
  stop() { this.snapshot(0.2); this.act = null; this.fid = null; }
  snapshot(d) { copyPose(this.from, this.cur); this.from.spin = Math.atan2(sin(this.from.spin), cos(this.from.spin)); this.fade = 0; this.fadeDur = d; }

  locomotion(P, dt) {
    const c = this.c, t = this.t;
    this.mv = damp(this.mv, this.act ? 0 : clamp(c.move || 0, 0, 1), 10, dt);
    this.bt = damp(this.bt, c.battle ? 1 : 0, 5, dt);
    this.lg = damp(this.lg, clamp(c.lunge || 0, -1, 1.4), 18, dt);
    const m = this.mv, b = this.bt * (1 - m);
    this.turn = damp(this.turn, this.act ? 0 : 1, 12, dt);
    copyPose(P, REST);

    // idle breathing and weight shift
    const idle = 1 - m;
    const br = sin(t * 2.6), sh = sin(t * 0.9) * 0.7 + sin(t * 0.37 + 1) * 0.3;
    P.sq += br * 0.012 * idle; P.puff += br * 0.35 * idle; P.hy += br * 0.004;
    P.hx += sh * 0.014 * idle; P.roll -= sh * 0.035 * idle; P.hroll += sh * 0.06 * idle;
    P.hp += sin(t * 2.6 - 0.8) * 0.02; P.hyaw += sin(t * 0.5) * 0.08 * idle;
    P.elL += sin(t * 2.6 - 1) * 0.05; P.elR += sin(t * 2.6 - 1.3) * 0.05;
    P.tyaw += sin(t * 1.7) * 0.18; P.tcurl += sin(t * 2.6 - 1.5) * 0.15;

    // battle stance: bouncy and ready
    if (b > 0.001) {
      const bb = Math.abs(sin(t * 5.5));
      P.hy += (-0.03 + bb * 0.018) * b; P.sq += (0.03 - bb * 0.05) * b; P.pitch += 0.1 * b; P.hp -= 0.1 * b;
      // Angle toward the battle camera, which sits on the world's +X side for both fighters,
      // so a hint of the face shows from the rear three-quarter view.
      const sd = cos(c.obj.rotation.y) < 0 ? -1 : 1;
      const tb = sd * b * this.turn;
      P.yaw += 0.34 * tb; P.hyaw += 0.32 * tb; P.hroll -= 0.05 * tb; P.ex = -0.8 * tb;
      const lead = sd < 0 ? 'L' : 'R', rear = sd < 0 ? 'R' : 'L';
      P['az' + lead] += 0.3 * b; P['az' + rear] -= 0.1 * b;
      P['el' + lead] += (0.58 + bb * 0.1) * b; P['el' + rear] += (0.5 + bb * 0.1) * b; P.bdL += 0.4 * b; P.bdR += 0.4 * b;
      P.fxL += 0.02 * b; P.fxR += 0.02 * b; P['fz' + lead] += 0.05 * b; P['fz' + rear] -= 0.05 * b;
      P.det += 0.45 * b; P.smile -= 0.2 * b; P.tpitch += 0.2 * b; P.tyaw += (0.3 + 0.5 * sd) * b;
    }

    // waddle-run
    if (m > 0.001) {
      this.phase = (this.phase + dt * (9 + 6 * m)) % (PI * 2);
      const p = this.phase, s = sin(p), co = cos(p), bounce = Math.abs(co);
      P.y += bounce * 0.045 * m;
      P.sq += (0.06 - bounce * 0.12) * m;
      P.roll += s * 0.13 * m; P.hx -= s * 0.02 * m; P.yaw += s * 0.16 * m;
      P.pitch += 0.2 * m; P.hp -= (0.16 + sin(p * 2 - 1) * 0.04) * m;
      P.hroll -= sin(p - 0.6) * 0.1 * m; P.hyaw -= s * 0.12 * m;
      P.fzL += co * 0.085 * m; P.fzR -= co * 0.085 * m;
      P.fyL += Math.max(0, -s) * 0.07 * m; P.fyR += Math.max(0, s) * 0.07 * m;
      P.fpL -= co * 0.45 * m; P.fpR += co * 0.45 * m;
      P.azL += (0.15 - co * 0.75) * m; P.azR += (0.15 + co * 0.75) * m;
      P.elL += 0.6 * m; P.elR += 0.6 * m; P.bdL += 0.3 * m; P.bdR += 0.3 * m;
      P.tyaw += (0.3 - sin(p - 1) * 0.35) * m; P.tpitch += (0.15 + sin(p * 2 - 1.2) * 0.12) * m;
      P.open += 0.22 * m; P.smile += 0.3 * m; P.wide -= 0.2 * m;
    }
  }

  legacy(P, k) {
    const l = this.lg * k;
    if (l < 0) { const a = -l; P.pitch -= 0.22 * a; P.hy -= 0.04 * a; P.hz -= 0.04 * a; P.sq += 0.08 * a; P.hp -= 0.1 * a; P.azL -= 0.6 * a; P.azR -= 0.6 * a; P.elL += 0.6 * a; P.elR += 0.6 * a; P.det += 0.6 * a; }
    else if (l > 0) { P.pitch += 0.25 * l; P.hz += 0.05 * l; P.hp -= 0.18 * l; P.sq -= 0.05 * l; P.azL -= 0.7 * l; P.azR -= 0.7 * l; P.elL += 0.6 * l; P.elR += 0.6 * l; P.det += 0.6 * l; P.open += 0.5 * Math.min(1, l); P.round += 0.5 * Math.min(1, l); }
  }

  update(dt) {
    const c = this.c; dt = clamp(dt || 0, 0, 0.1); this.t += dt;
    const P = this.base;
    this.locomotion(P, dt);

    // gaze
    this.gazeT -= dt;
    if (this.gazeT < 0) { this.gazeT = 1 + Math.random() * 2.5; const z = Math.random() < 0.4; this.gx = z ? 0 : (Math.random() - 0.5) * 1.4; this.gy = z ? 0 : (Math.random() - 0.5) * 0.9; }
    let ty = 0, tp = 0, gx = this.gx * (1 - this.mv) * (1 - this.bt * 0.7), gy = this.gy * (1 - this.mv);
    if (c.lookAt && c.lookAt.isVector3 !== false) {
      c.obj.updateWorldMatrix(true, false);
      _v.copy(c.lookAt).applyMatrix4(_m.copy(c.obj.matrixWorld).invert()); _v.y -= 0.8;
      const yaw = Math.atan2(_v.x, _v.z), d = Math.hypot(_v.x, _v.z);
      if (Math.abs(yaw) < 2.2 && d > 0.05) { ty = clamp(yaw, -0.9, 0.9); tp = clamp(-Math.atan2(_v.y, d), -0.4, 0.35); gx = clamp((yaw - ty * 0.8) * 2, -1, 1); gy = clamp(-tp * 1.5, -1, 1); }
    }
    this.lyaw = damp(this.lyaw, ty, 6, dt); this.lpit = damp(this.lpit, tp, 6, dt);
    this.ex = damp(this.ex, gx, 18, dt); this.ey = damp(this.ey, gy, 18, dt);
    P.hyaw += this.lyaw * 0.8; P.hp += this.lpit * 0.7; P.ex += this.ex; P.ey = this.ey;

    // legacy hit wobble
    c.wobble = Math.max(0, (c.wobble || 0) - dt * 2);
    const acting = !!this.act;
    this.legacy(P, acting ? 0.3 : 1);
    if (c.wobble > 0 && !acting) {
      const w = c.wobble; P.roll += sin(this.t * 40) * 0.12 * w; P.pitch -= 0.15 * w; P.sq += 0.06 * w;
      if (c.battle) { P.hurt = Math.max(P.hurt, ss(0.2, 0.5, w)); P.open = 0.3 * w; P.smile = -0.5; }
      else { P.happy = ss(0.05, 0.3, w); P.open = 0.5 * w; P.y += 0.05 * w; P.elL += w; P.elR += w; }
    }

    // fidgets
    if (!acting && !this.fid && this.mv < 0.05 && !c.battle && !this.noFidget) {
      this.fidT -= dt;
      if (this.fidT < 0) { let n; do n = FID[Math.floor(Math.random() * FID.length)]; while (n === this.lastFid); this.lastFid = n; this.fidget(n); }
    }
    if (this.fid && (this.mv > 0.2 || c.battle)) { this.snapshot(0.2); this.fid = null; this.fidT = 3; }

    const A = this.act || this.fid;
    if (A) {
      A.t += dt; const u = Math.min(1, A.t / A.dur);
      if (A.name === 'hit' && A.o.power < 1) {
        copyPose(this.tmp, P); A.clip.fn(this.tmp, u, A.t, A.o);
        const k = 0.45 + 0.55 * A.o.power, h = this.tmp.hurt; mixPose(P, P, this.tmp, k); P.hurt = h;
      } else A.clip.fn(P, u, A.t, A.o);
      if (u >= 1 && !A.clip.hold) {
        if (A === this.act) { this.lastEnd = { name: A.name, at: this.t }; this.act = null; } else { this.fid = null; this.fidT = 4 + Math.random() * 6; }
      }
    }
    this.fade = Math.min(1, this.fade + dt / this.fadeDur);
    if (this.fade < 1) mixPose(this.cur, this.from, P, ss(0, 1, this.fade)); else copyPose(this.cur, P);
    const C = this.cur;

    // blink
    this.blinkT -= dt;
    if (this.blinkT < 0 && this.blink < 0) { this.blink = 0; this.blinkT = Math.random() < 0.2 ? 0.3 : 2 + Math.random() * 3; }
    let bl = 0;
    if (this.blink >= 0) { this.blink += dt / 0.16; bl = sin(Math.min(1, this.blink) * PI); bl = Math.min(1, bl * 1.3); if (this.blink >= 1) this.blink = -1; }

    this.secondary(C, dt);
    this.solver.apply(C, this.t);

    const u = this.u, E = this.expr;
    u.uEye.value.set(clamp(C.ex, -1, 1), clamp(C.ey, -1, 1), clamp(Math.max(C.blink, bl), 0, 1), clamp(C.det, 0, 1));
    u.uExpr.value.set(clamp(C.happy, 0, 1), clamp(C.hurt, 0, 1), clamp(C.dizzy, 0, 1), clamp(C.shut, 0, 1));
    u.uMouth.value.set(clamp(C.open, 0, 1.1), C.wide, clamp(C.smile, -1, 1.2), clamp(C.round, 0, 1));
    u.uMisc.value.set(this.t % 100, C.blush, clamp(C.sur, 0, 1), Math.max(0, C.glow));
    u.uHide.value = ss(0.1, 0.6, C.hide);
    if (E) this.applyExpr(E);
  }

  applyExpr(E) {
    const u = this.u, e = u.uEye.value, x = u.uExpr.value, m = u.uMouth.value;
    x.set(E === 'happy' ? 1 : 0, E === 'hurt' ? 1 : 0, E === 'dizzy' ? 1 : 0, E === 'closed' ? 1 : 0);
    e.w = E === 'determined' ? 1 : 0; u.uMisc.value.z = E === 'surprised' ? 1 : 0;
    if (E === 'happy') { m.set(0.8, 1, 1, 0); u.uMisc.value.y = 0.8; }
    else if (E === 'hurt') m.set(0.5, 0.8, -0.8, 0);
    else if (E === 'determined') m.set(0, 0.9, -0.3, 0);
    else if (E === 'dizzy') m.set(0.35, 0.7, 0, 0.5);
    else if (E === 'surprised') m.set(0.6, 0.8, 0, 1);
    else if (E === 'closed') m.set(0, 0.9, 0.5, 0);
  }

  secondary(C, dt) {
    if (dt <= 0) return;
    const o = this.c.obj, S = this.solver.sec, sp = this.sp;
    const sc = Math.max(0.05, o.scale.x || 1), yaw = o.rotation.y;
    // body position in a yaw-aligned frame, in model units
    _w.set(o.position.x / sc, o.position.y / sc, o.position.z / sc);
    const lx = C.x + C.hx, ly = C.y + C.hy, lz = C.z + C.hz;
    _w.x += lx * cos(yaw) + lz * sin(yaw); _w.y += ly; _w.z += -lx * sin(yaw) + lz * cos(yaw);
    if (!this.hasPrev) { this.prev.copy(_w); this.prevYaw = yaw; this.hasPrev = true; }
    _v.subVectors(_w, this.prev).divideScalar(dt); this.prev.copy(_w);
    if (_v.lengthSq() > 400) _v.set(0, 0, 0); // teleport
    const vx = _v.x * cos(yaw) - _v.z * sin(yaw), vz = _v.x * sin(yaw) + _v.z * cos(yaw), vy = _v.y;
    let dyaw = Math.atan2(sin(yaw + C.spin + C.yaw - this.prevYaw), cos(yaw + C.spin + C.yaw - this.prevYaw)) / dt;
    this.prevYaw = yaw + C.spin + C.yaw; dyaw = clamp(dyaw, -12, 12);
    const ay = clamp((vy - this.vel.y) / dt, -60, 60), az = clamp((vz - this.vel.z) / dt, -60, 60);
    this.vel.set(vx, vy, vz);
    // tail lags behind motion; each link follows the one before
    let gy = clamp(vx * 0.12 - dyaw * 0.05, -0.5, 0.5), gp = clamp(-vy * 0.1 - vz * 0.03, -0.4, 0.4);
    for (let i = 0; i < 6; i++) {
      const k = i < 4 ? 0.6 : 0.3;
      S.ty[i] = sp.ty[i].step(gy, dt) * k; S.tp[i] = sp.tp[i].step(gp, dt) * k;
      gy = sp.ty[i].x; gp = sp.tp[i].x;
    }
    sp.arm.v -= ay * dt * 1.2; S.arm = clamp(sp.arm.step(clamp(-vy * 0.15, -0.4, 0.4), dt), -0.5, 0.5);
    sp.head.v += (az * 0.25 + ay * 0.15) * dt; S.head = clamp(sp.head.step(0, dt), -0.2, 0.2);
    S.headY = clamp(sp.headY.step(clamp(-dyaw * 0.03, -0.3, 0.3), dt), -0.3, 0.3);
  }
}
