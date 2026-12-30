import { angDiff, smooth } from '../core.js';

// Analog steering for FollowCam (src/hd/play/controls.js), which expects one of eight fixed directions.
// As with keys, the frame stays fixed while one direction is held, so the chase camera can swing round
// behind the player without curving their path. Nudging the stick adjusts that heading; sweeping it to
// a clearly different direction reads the new one against the current view.

const SLACK = 0.05; // radians of thumb wobble that are ignored
const NUDGE = 0.3, SWEEP = 1.0; // re-aiming blends in between these two angles away from the held direction

const headingOf = (frame, a) => frame + Math.PI - a;

/** Teach chase.steer analog input ({ x, y, mag }). Digital input still goes to the original. */
export function analogSteer(chase) {
  const digital = chase.steer.bind(chase), manual = chase.manual.bind(chase);
  let on = false, a = 0, held = 0, locked = 0, turned = false, still = 0;
  chase.manual = (d) => { manual(d); if (on) locked += d; };
  chase.steer = (ax, dt) => {
    if (ax.mag === undefined) { if (on) { on = false; chase.on = false; } return digital(ax, dt); }
    const raw = Math.atan2(ax.x, ax.y), C = chase.C;
    if (!on || !chase.on) {
      on = chase.on = true; a = held = raw; locked = chase.frame = C.yaw; turned = false;
      chase.goal = chase.head = headingOf(locked, a); chase.begin();
    } else {
      const d = angDiff(a, raw);
      if (Math.abs(d) > SLACK) {
        a += d - Math.sign(d) * SLACK; still = 0;
        const off = Math.abs(angDiff(held, a)), k = smooth(NUDGE, SWEEP, off);
        chase.frame = locked + angDiff(locked, C.yaw) * k;
        chase.goal = headingOf(chase.frame, a);
        if (k > 0.5 && !turned) { turned = true; chase.begin(); }
        if (k >= 1) { held = a; locked = chase.frame; turned = false; }
        else if (k === 0) turned = false;
      } else if ((still += dt) > 0.35 && chase.frame !== locked) { held = a; locked = chase.frame; turned = false; }
    }
    chase.ix = ax.x; chase.iy = ax.y;
    const e = angDiff(chase.head, chase.goal);
    chase.head = Math.abs(e) < 0.002 ? chase.goal : chase.head + e * (1 - Math.exp(-14 * dt));
    return { x: Math.sin(chase.head), z: Math.cos(chase.head) };
  };
}
