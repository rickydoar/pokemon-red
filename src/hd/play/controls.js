import { clamp, damp, angDiff, smooth } from '../../core.js';

// Exploration controls: a camera that follows behind the player, and a vertical-only jump.

/** Auto-follow applies wherever the camera may orbit freely. */
export const canFollow = (A) => !!A && (!A.indoor || (!!A.cave && (!A.cam || A.cam.maxYaw === undefined)));

// World heading for an input vector in a camera frame. Camera forward is yaw + PI; +x is screen right.
const headingOf = (frame, x, y) => frame + Math.PI - Math.atan2(x, y);

export class FollowCam {
  constructor(C) { this.C = C; this.reset(); }
  reset() {
    this.on = false; this.ix = this.iy = 0; this.frame = this.C.yaw; this.goal = 0; this.head = 0;
    this.vel = 0; this.hold = 0; this.t = 0; this.back = false; this.dir = 1; this.last = 1; this.idle = 0; this.chasing = false;
  }
  /** The player orbited the camera by `d` radians. */
  manual(d) {
    this.hold = 1.6; this.vel = 0; this.chasing = false;
    // steering stays relative to the view while the player turns it by hand
    if (this.on) { this.frame += d; this.goal += d; this.head += d; }
  }
  zoomed() { this.hold = Math.max(this.hold, 0.6); }

  /** Map input to a world direction. The frame is fixed while one direction is held. */
  steer(ax, dt) {
    if (!ax.x && !ax.y) { this.on = false; return null; }
    if (!this.on) {
      this.on = true; this.frame = this.C.yaw; this.ix = ax.x; this.iy = ax.y;
      this.goal = this.head = headingOf(this.frame, ax.x, ax.y); this.begin();
    } else if (ax.x !== this.ix || ax.y !== this.iy) {
      // a new direction is read against the current view
      this.frame = this.C.yaw; this.ix = ax.x; this.iy = ax.y;
      this.goal = headingOf(this.frame, ax.x, ax.y); this.begin();
    }
    const d = angDiff(this.head, this.goal);
    this.head = Math.abs(d) < 0.002 ? this.goal : this.head + d * (1 - Math.exp(-14 * dt));
    return { x: Math.sin(this.head), z: Math.cos(this.head) };
  }
  begin() {
    const e = angDiff(this.C.yaw, this.goal + Math.PI);
    this.t = 0; this.back = Math.abs(e) > 2.1;
    // near 180 degrees either way round is as short; commit to one
    this.dir = Math.abs(e) > 3.0 ? this.last : Math.sign(e) || this.last;
  }

  /** Swing the camera behind the heading. `moving` is the player's ground speed. */
  update(dt, moving, allowed) {
    if (dt <= 0) return;
    this.hold = Math.max(0, this.hold - dt);
    if (!allowed || this.hold > 0) { this.vel = 0; this.chasing = false; if (!allowed) this.on = false; return; }
    let e = angDiff(this.C.yaw, this.goal + Math.PI);
    if (this.on) {
      this.idle = 0;
      if (moving > 1) this.t += dt;
      // a short backstep leaves the view alone
      if (moving > 1 && this.t > (this.back ? 0.7 : 0.08)) { if (!this.chasing && Math.abs(e) > 0.05) this.last = this.dir; this.chasing = true; }
    } else {
      this.idle += dt;
      // finish a turn that is already under way
      if (this.idle > 1.2 || Math.abs(e) < 0.01) this.chasing = false;
    }
    if (this.chasing && Math.abs(e) > 2.6 && Math.sign(e) !== this.dir) e += this.dir * Math.PI * 2;
    if (this.chasing && Math.abs(e) < 2.6 && Math.abs(e) > 0.05) this.dir = Math.sign(e);
    const live = this.chasing && (!this.on || moving > 1);
    const ramp = this.on ? smooth(this.back ? 0.7 : 0.08, this.back ? 1.3 : 0.35, this.t) : 1;
    if (!live) {
      this.vel = damp(this.vel, 0, 12, dt);
      if (Math.abs(this.vel) < 1e-3) this.vel = 0;
      this.C.yaw += this.vel * dt; return;
    }
    // critically damped spring with a capped turn rate, sub-stepped for stability
    const w = (this.back ? 4.2 : 5) * (0.25 + 0.75 * ramp), max = this.back ? 3 : 3.2, n = Math.ceil(dt / 0.01), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.vel = clamp(this.vel + (w * w * e - 2 * w * this.vel) * h, -max, max);
      const step = this.vel * h; this.C.yaw += step; e -= step;
    }
  }
  /** Camera yaw the view is heading for. */
  get aim() { return this.chasing ? this.goal + Math.PI : this.C.yaw; }
}

export const JUMP = { height: 0.9, air: 0.64, wind: 0.07, land: 0.3 };
const GRAV = (8 * JUMP.height) / (JUMP.air * JUMP.air), V0 = (4 * JUMP.height) / JUMP.air;

/** Vertical-only jump state. It is never written to the save. */
export class Jump {
  constructor(P, { onTakeoff, onLand } = {}) {
    this.P = P; this.onTakeoff = onTakeoff; this.onLand = onLand;
    this.pose = { phase: '', k: 0, run: 0 }; this.armed = true; this.reset();
  }
  reset() { this.phase = ''; this.t = 0; this.y = this.vy = 0; this.drop = false; this.buf = 0; this.P.h.jump = null; }
  get airborne() { return this.phase === 'air'; }

  /** `press` is a fresh key press; `down` whether the key is held. */
  input(press, down, speed) {
    if (!down) this.armed = true;
    if (!press || !this.armed) return;
    this.armed = false;
    if (this.phase === 'air') { if (this.vy < 0 && this.t > JUMP.air - 0.12) this.buf = 0.15; return; }
    if (this.phase === 'wind') return;
    this.start(speed);
  }
  /** Input is owned by something else; the key must come up before it can jump again. */
  block(down) { this.buf = 0; if (down) this.armed = false; }
  start(speed) {
    this.phase = 'wind'; this.t = 0; this.buf = 0; this.drop = false;
    this.pose.run = smooth(1.5, 4.5, speed);
    this.wind = JUMP.wind * (1 - 0.4 * this.pose.run);
    this.P.h.stop?.();
  }
  /** Bring the player down promptly. */
  cancel() {
    this.buf = 0;
    if (this.phase === 'wind') this.reset();
    else if (this.phase === 'air') { this.drop = true; this.vy = Math.min(this.vy, 0); }
  }
  update(dt, speed = 0) {
    if (!this.phase || dt <= 0) return;
    this.t += dt; this.buf -= dt;
    const p = this.pose;
    if (this.phase === 'wind') {
      p.k = this.t / this.wind;
      if (this.t >= this.wind) { this.phase = 'air'; this.t -= this.wind; this.vy = V0; this.y = 0; this.onTakeoff?.(p.run); this.fly(this.t); p.k = this.t / JUMP.air; }
    } else if (this.phase === 'air') {
      this.fly(dt); p.k = Math.min(1, this.t / JUMP.air);
    } else {
      p.k = this.t / JUMP.land;
      if (this.buf > 0 && this.t > 0.04) { this.start(speed); p.k = 0; }
      else if (this.t >= JUMP.land) { this.phase = ''; this.P.h.jump = null; return; }
    }
    p.phase = this.phase; this.P.h.jump = p;
  }
  fly(dt) {
    const g = this.drop ? GRAV * 4 : GRAV;
    this.y += this.vy * dt - 0.5 * g * dt * dt; this.vy -= g * dt;
    if (this.y > 0) return;
    this.y = this.vy = 0; this.phase = 'land'; this.t = 0; this.pose.k = 0;
    this.onLand?.(this.pose.run, this.drop);
  }
}
