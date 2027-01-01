import { G } from '../../state.js';
import { clamp, lerp, damp, angDiff, axis, held } from '../../core.js';
import { sfx } from '../../audio.js';
import { onRelease } from '../../hd/gfx/residency.js';
import { findPath } from '../../nav.js';
import { quiet, splash } from '../build/traversal/fx.js';
import { TUNE, GRAV, V0, catchOf, dist, pushOut } from './shape.js';
import { plan, clear } from './plan.js';

// Gives the ordinary jump something to land on. Around climbable blocks the player's feet have a real
// height: blocks stop a walker, carry whoever lands on top, and let go when they walk off.

export function createJumps({ play, P }) {
  const J = play.jump, base = { input: J.input.bind(J), update: J.update.bind(J), cancel: J.cancel.bind(J), reset: J.reset.bind(J), follow: play.follow, prop: play.prop };
  let A = null, W = null, S = null, feet = 0, live = false, coyote = 0, ease = 0, idle = 0;
  let vx = 0, vz = 0, dt0 = 1 / 60, stepped = false, safe = null, dunk = 0, pilot = null, pal = null;
  const last = { x: NaN, z: NaN }, stats = { jumps: 0, lands: 0, coyotes: 0, buffered: 0, dunks: 0, follows: 0, auto: 0, log: [] };

  G.jumps = {
    TUNE, stats,
    get sites() { return W ? W.sites : []; },
    get site() { return S; },
    get feet() { return live ? feet : A ? A.ground(P.x, P.z) : 0; },
    get on() { return live && S && !J.airborne ? W.blockAt(S, P.x, P.z, TUNE.foot) : null; },
    get dunked() { return dunk > 0; },
  };

  // ---------- hooks into the ordinary jump ----------
  J.input = (press, down, speed) => {
    sync();
    if (!live) return base.input(press, down, speed);
    vx = P.vx; vz = P.vz;
    if (!down) J.armed = true;
    if (!press || !J.armed) return;
    J.armed = false;
    jump(speed);
  };
  J.update = (dt, speed) => {
    sync();
    if (dt > 0) dt0 = dt;
    if (live && moved()) { live = false; sync(); }
    if (!live) {
      // a jump begun just outside carries on under these rules
      if (W && J.airborne && (S = W.siteAt(P.x, P.z))) wake();
      else { if (W) gate(); return base.update(dt, speed); }
    }
    if (dt > 0) fly(dt, speed);
    stepped = false;
    gate();
  };
  J.cancel = () => { if (live) { coyote = 0; pilot = null; } base.cancel(); };
  J.reset = () => { base.reset(); live = false; dunk = 0; coyote = 0; ease = 0; pilot = null; };
  play.follow = (f, dt) => { if (!W || G.area !== A || !follow(f, dt)) base.follow(f, dt); };
  // pickups meant for the top of a block stay up there
  play.prop = (n, a, item) => {
    const s = n.prop === 'item' && n.d && a.climb?.siteAt(n.d.x, n.d.z, 0);
    if (s && a.climb.top(s, n.d.x, n.d.z) > -Infinity) { n.x = n.d.x; n.z = n.d.z; n.perch = a.ground(n.x, n.z); n.off = true; }
    return base.prop(n, a, item);
  };
  onRelease((gone) => { if (gone === A) enter(null); });

  const moved = () => Math.abs(P.x - last.x) > 1e-4 || Math.abs(P.z - last.z) > 1e-4;
  const mark = () => { last.x = P.x; last.z = P.z; };

  function enter(next) {
    A = next; W = next?.climb || null; S = null; live = false; dunk = 0; pilot = null; pal = null; safe = null; coyote = 0; ease = 0;
    if (!W || W.move) return;
    const move = (W.move = A.move);
    A.move = (p, dx, dz, r) => {
      if (p === P && A === G.area && W === A.climb) return walk(dx, dz, r);
      if (pal && p === pal.f && pal.own) return;
      return move(p, dx, dz, r);
    };
  }

  function sync() {
    if (G.area !== A) enter(G.area);
    if (!W) return;
    if (G.campaign?.surfing) { live = false; S = null; return; }
    if (live && moved()) { live = false; if (J.airborne) base.reset(); pilot = null; }
    if (live) return;
    S = W.siteAt(P.x, P.z);
    if (S) wake();
  }

  /** Starts tracking the player's height. */
  function wake() {
    // placed over water, as by an old save: stand on the nearer bank
    if (W.wet(S, P.x, P.z) && W.top(S, P.x, P.z) === -Infinity) { const q = bank(S, P.x, P.z); P.x = q.x; P.z = q.z; }
    const b = W.blockAt(S, P.x, P.z);
    if (b?.wall) { const q = S.from; P.x = q.x; P.z = q.z; }
    live = true; coyote = 0; ease = 0; dunk = 0;
    feet = W.y(S, P.x, P.z) + (J.airborne ? J.y : 0);
    vx = P.vx; vz = P.vz;
    mark(); remember();
  }
  function sleep() {
    live = false; S = null; pilot = null; ease = 0;
    if (J.airborne) J.y = Math.max(0.01, J.y); else J.y = 0;
  }

  function bank(s, x, z) {
    const sg = s.v(x, z) < s.pool.v ? -1 : 1, u = clamp(s.u(x, z), -1.5, 1.5);
    for (const k of [sg, -sg]) for (const o of [0, u]) {
      const q = s.at(o, s.pool.v + k * (s.pool.d + 1.6));
      if (A.inside(q.x, q.z) && !A.blocked(q.x, q.z, 0.5)) return q;
    }
    return s.from;
  }
  function remember() {
    if (!S.pool) return;
    if (W.top(S, P.x, P.z, 0.5) === -Infinity && !W.wet(S, P.x, P.z)) safe = { S, x: P.x, z: P.z };
  }

  // ---------- jumping ----------
  function jump(speed) {
    if (dunk > 0) return;
    if (J.phase === 'wind') return;
    if (J.airborne) {
      if (coyote > 0) { stats.coyotes++; launch(); return; }
      if (J.vy < 0) { J.buf = TUNE.buffer; stats.buffered++; }
      return;
    }
    J.start(speed);
  }
  function launch() {
    J.phase = 'air'; J.t = 0; J.vy = V0; J.buf = 0; J.drop = false; coyote = 0; ease = 0;
    J.pose.phase = 'air'; J.pose.k = 0; P.h.jump = J.pose;
    stats.jumps++;
    J.onTakeoff?.(J.pose.run);
  }
  function land(y) {
    feet = y; J.phase = 'land'; J.t = 0; J.vy = 0; J.pose.k = 0; coyote = 0;
    stats.lands++;
    const b = W.blockAt(S, P.x, P.z, TUNE.foot);
    stats.log.push(S.id + ':' + (b ? b.i : 'g')); if (stats.log.length > 60) stats.log.shift();
    J.onLand?.(J.pose.run, J.drop);
  }
  /** Height of whatever holds the player up here. */
  function support(lim) {
    return Math.max(W.floor(S, P.x, P.z), W.top(S, P.x, P.z), W.top(S, P.x, P.z, TUNE.foot, lim));
  }
  const inWater = () => W.wet(S, P.x, P.z) && W.top(S, P.x, P.z, TUNE.foot) === -Infinity;

  function fly(dt, speed) {
    const p = J.pose;
    if (dunk > 0) {
      dunk -= dt; feet -= dt * 1.5;
      if (dunk <= 0) {
        dunk = 0;
        const q = safe?.S === S ? bank(S, safe.x, safe.z) : bank(S, P.x, P.z);
        P.x = q.x; P.z = q.z; P.vx = P.vz = vx = vz = 0; mark();
        P.yaw = Math.atan2(S.x - P.x, S.z - P.z);
        base.reset(); land(W.y(S, P.x, P.z)); pilot = null;
      }
      show(); return;
    }
    if (J.phase === 'wind') {
      J.t += dt; p.k = J.t / J.wind;
      if (J.t >= J.wind) { const t = J.t - J.wind; launch(); fall(t); }
      else { p.phase = 'wind'; P.h.jump = p; }
    } else if (J.airborne) {
      J.buf -= dt; coyote -= dt; fall(dt);
    } else {
      const y = support(feet + TUNE.step + 0.05);
      if (y < feet - TUNE.step || inWater()) {
        // walked off an edge
        J.phase = 'air'; J.t = TUNE.air * 0.5; J.vy = 0; J.drop = false; coyote = TUNE.coyote;
        p.run = 1; p.phase = 'air'; p.k = 0.5; P.h.jump = p; ease = 0;
        fall(dt);
      } else {
        if (Math.abs(y - feet) > 0.08) ease += feet - y;
        feet = y; remember();
        if (J.phase === 'land') {
          J.t += dt; J.buf -= dt; p.k = J.t / 0.3; p.phase = 'land'; P.h.jump = p;
          if (J.buf > 0 && J.t > 0.04) { J.start(speed); p.k = 0; p.phase = 'wind'; }
          else if (J.t >= 0.3) { J.phase = ''; P.h.jump = null; }
        }
      }
    }
    ease = Math.abs(ease) < 0.005 ? 0 : damp(ease, 0, 18, dt);
    show();
    if (!J.airborne && dunk <= 0 && !W.siteAt(P.x, P.z, TUNE.near + 1)) sleep();
  }
  function fall(dt) {
    const g = J.drop ? GRAV * 4 : GRAV;
    J.t += dt;
    const was = feet + catchOf(J.vy);
    feet += J.vy * dt - 0.5 * g * dt * dt; J.vy -= g * dt;
    J.pose.phase = 'air'; J.pose.k = clamp(0.5 - (J.vy / V0) * 0.5, 0, 1); P.h.jump = J.pose;
    const y = support(Math.max(was, feet + catchOf(J.vy)) + 0.05);
    if (feet > y) return;
    if (inWater()) {
      if (feet > S.water - 0.1) return;
      dunk = 0.45; stats.dunks++; P.vx = P.vz = vx = vz = 0;
      if (!quiet()) { sfx('splash'); splash(play.fx, P.x, S.water, P.z, 1.1, 0.7); }
      return;
    }
    if (J.vy > 0 && y - feet > 0.02 && W.top(S, P.x, P.z) < y) return; // still rising past a corner
    if (y - feet > 0.05) ease = feet - y;
    land(y);
  }
  function show() { J.y = feet + ease - A.ground(P.x, P.z); }

  // ---------- moving ----------
  function intent() {
    if (G.steer) return [G.steer.x, G.steer.z, 1];
    const ax = axis();
    if (!ax.x && !ax.y) return [0, 0, 0];
    const ch = play.ctx.chase, mag = ax.mag ?? 1;
    if (ch?.on) return [Math.sin(ch.head), Math.cos(ch.head), mag];
    const c = G.cam.yaw, fx = -Math.sin(c), fz = -Math.cos(c), l = Math.hypot(ax.x, ax.y);
    return [(fx * ax.y - fz * ax.x) / l, (fz * ax.y + fx * ax.x) / l, mag];
  }

  function walk(dx, dz, r) {
    sync();
    if (!live) return W.move(P, dx, dz, r);
    if (stepped) return slide(dx, dz, r); // nudged aside by someone
    stepped = true;
    if (dunk > 0) { P.vx = P.vz = 0; return; }
    const sp0 = Math.hypot(P.vx, P.vz), dt = sp0 > 1e-3 ? Math.hypot(dx, dz) / sp0 : dt0;
    let [mx, mz, mag] = intent();
    const k = G.campaign?.speed(A) || 1;
    let sp = (held('ShiftLeft', 'ShiftRight') || G.steer ? 11 : 6) * mag * k;
    if (G.steer) {
      const o = drive(mx, mz, dt);
      if (o) { mx = o.x; mz = o.z; sp = o.sp; }
    } else {
      pilot = null;
      // among blocks the pace settles, and a light push on the stick still carries a jump
      const run = held('ShiftLeft', 'ShiftRight');
      if (J.airborne && mag) sp = run ? TUNE.dash : Math.max(4, TUNE.pace * mag);
      else if (W.siteAt(P.x, P.z, 3)) sp = Math.min(sp, run ? 9 : 6);
    }
    if (J.airborne) {
      const acc = G.steer && pilot ? 30 : mx || mz ? 9 : 7;
      P.vx = damp(vx, mx * sp, acc, dt); P.vz = damp(vz, mz * sp, acc, dt);
    } else if (G.steer && pilot) {
      P.vx = damp(vx, mx * sp, sp ? 16 : 30, dt); P.vz = damp(vz, mz * sp, sp ? 16 : 30, dt);
    } else if (sp0 > sp && sp > 0) { P.vx *= sp / sp0; P.vz *= sp / sp0; }
    vx = P.vx; vz = P.vz;
    slide(P.vx * dt, P.vz * dt, r);
    if (G.steer && pilot && (mx || mz)) P.yaw += angDiff(P.yaw, Math.atan2(mx, mz)) * Math.min(1, dt * 12);
  }

  function slide(dx, dz, r) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2));
    for (let i = 0; i < n; i++) {
      W.ghost = true; W.move(P, dx / n, dz / n, r); W.ghost = false;
      const lim = feet + (J.airborne ? catchOf(J.vy) : TUNE.step);
      for (let it = 0; it < 2; it++) for (const b of S.blocks) {
        if (b.top <= lim && !b.wall) continue;
        if (Math.abs(P.x - b.x) > b.ext + 1 || Math.abs(P.z - b.z) > b.ext + 1) continue;
        const ox = P.x, oz = P.z;
        // never shove out someone whose centre is already over the top
        if (!b.wall && dist(b, ox, oz) < 0) continue;
        if (pushOut(b, P, TUNE.body) && !A.inside(P.x, P.z)) { P.x = ox; P.z = oz; }
      }
    }
    mark();
  }

  // ---------- rewards up high ----------
  function gate() {
    for (const n of G.npcs) if (n.perch !== undefined) n.off = !live || Math.abs(n.perch - feet) > 0.45;
  }

  // ---------- autopilot ----------
  /** Steers the autopilot over blocks and presses jump for it. Returns null to leave it alone. */
  function drive(mx, mz, dt) {
    if (!mx && !mz) return null;
    const goal = globalThis.DBG?.cur; // the autopilot's destination
    if (!goal) return null;
    if (pilot && (pilot.S !== S || Math.hypot(goal.x - pilot.gx, goal.z - pilot.gz) > 3)) pilot = null;
    if (!pilot || (!pilot.hop && !J.airborne && J.phase !== 'wind' && (pilot.t -= dt) <= 0)) {
      if (!pilot && (idle -= dt) > 0) return null;
      const to = W.siteAt(P.x, P.z, 3.5) && exitFor(goal);
      const path = to && (W.blockAt(S, P.x, P.z, TUNE.foot) || !clear(A, S, P, to) || crosses(to)) ? plan(A, S, P, to) : null;
      if (!path?.length) { pilot = null; idle = 0.25; return null; }
      pilot = { S, path, i: 0, t: 2, gx: goal.x, gz: goal.z, stop: to === goal, stall: 0, lx: P.x, lz: P.z };
    }
    const { path } = pilot;
    if (pilot.hop) {
      if (J.airborne || J.phase === 'wind') {
        const h = pilot.hop, dx = h.x - P.x, dz = h.z - P.z, d = Math.hypot(dx, dz);
        // time left until the feet come down to the landing
        const up = feet - h.y, vy = J.phase === 'wind' ? V0 : J.vy, t = Math.max(0.08, (vy + Math.sqrt(Math.max(0, vy * vy + 2 * GRAV * up))) / GRAV);
        return d < 0.05 ? { x: 0, z: 0, sp: 0 } : { x: dx / d, z: dz / d, sp: Math.min(9, d / t) };
      }
      pilot.hop = null; pilot.t = 0;
      return { x: 0, z: 0, sp: 0 };
    }
    while (pilot.i < path.length && !path[pilot.i].jump && Math.hypot(path[pilot.i].x - P.x, path[pilot.i].z - P.z) < 0.35) pilot.i++;
    if (pilot.i >= path.length) {
      if (pilot.stop) { pilot.t = 0.5; return { x: 0, z: 0, sp: 0 }; }
      pilot = null; return null;
    }
    const q = path[pilot.i];
    pilot.stall = Math.hypot(P.x - pilot.lx, P.z - pilot.lz) < 0.5 * dt ? pilot.stall + dt : 0; pilot.lx = P.x; pilot.lz = P.z;
    if (pilot.stall > 0.4) { pilot = null; idle = 0; return { x: 0, z: 0, sp: 0 }; }
    if (q.jump) {
      if (J.airborne) return { x: 0, z: 0, sp: 0 };
      pilot.hop = q; pilot.i++; stats.auto++;
      jump(5);
      return { x: 0, z: 0, sp: 0 };
    }
    let k = pilot.i;
    while (k + 1 < path.length && k < pilot.i + 3 && !path[k + 1].jump && Math.abs(path[k + 1].y - q.y) < 0.1) k++;
    const a = path[k], dx = a.x - P.x, dz = a.z - P.z, d = Math.hypot(dx, dz) || 1;
    const next = path[k + 1];
    return { x: dx / d, z: dz / d, sp: next?.jump || (!next && pilot.stop) ? clamp(d * 6, 1.5, 6) : 6 };
  }
  const crosses = (to) => {
    const d = Math.hypot(to.x - P.x, to.z - P.z);
    for (let i = 0; i <= d; i += 0.5) { const x = lerp(P.x, to.x, i / (d || 1)), z = lerp(P.z, to.z, i / (d || 1)); if (S.blocks.some((b) => dist(b, x, z) < 0.6)) return true; }
    return false;
  };
  /** Where the autopilot wants to be inside or just past this site. */
  function exitFor(goal) {
    const [u0, v0, u1, v1] = S.box, m = 3.6;
    const inside = (q) => { const u = S.u(q.x, q.z), v = S.v(q.x, q.z); return u > u0 - m && u < u1 + m && v > v0 - m && v < v1 + m; };
    if (inside(goal)) return goal;
    const route = findPath(A, P, goal);
    for (const q of route) if (!inside(q)) return q;
    return route.length ? route[route.length - 1] : goal;
  }

  // ---------- the partner ----------
  function follow(f, dt) {
    if (dt <= 0) return !!pal?.hop;
    if (!pal || pal.f !== f) pal = { f, hop: null, own: false, x: f.x, z: f.z, path: null, goal: null };
    if (Math.hypot(f.x - pal.x, f.z - pal.z) > 0.05) { pal.hop = null; pal.path = pal.goal = null; }
    const s = W.siteAt(f.x, f.z, 4) || (live ? W.siteAt(P.x, P.z, 4) : null);
    if (!s) { pal.own = false; pal.hop = null; pal.path = pal.goal = null; pal.x = f.x; pal.z = f.z; return false; }
    if (pal.hop) { hopAlong(f, dt); return true; }

    const onBlock = W.top(s, f.x, f.z) > -Infinity, d = Math.hypot(P.x - f.x, P.z - f.z);
    const settled = !J.airborne && dunk <= 0;
    const apart = !clear(A, s, f, P);
    if (!onBlock && !apart) { pal.own = false; pal.path = pal.goal = null; base.follow(f, dt); pal.x = f.x; pal.z = f.z; return true; }

    pal.own = true;
    f.goal = f.act = null; f.idle = 0;
    const want = 1.1 + f.r * 0.6;
    let moving = 0;
    if (pal.goal && Math.hypot(P.x - pal.px, P.z - pal.pz) > 1) { pal.goal = null; pal.path = null; }
    if (settled && !pal.goal && (apart || d > want + 1 || d < 0.6)) { pal.goal = beside(s, f, want); pal.px = P.x; pal.pz = P.z; pal.path = null; }
    if (settled && pal.goal) {
      if (!pal.path) { pal.path = plan(A, s, f, pal.goal) || []; pal.i = 0; }
      const path = pal.path;
      while (pal.i < path.length && !path[pal.i].jump && Math.hypot(path[pal.i].x - f.x, path[pal.i].z - f.z) < 0.3) pal.i++;
      const q = path[pal.i];
      if (q) {
        const y0 = W.y(s, f.x, f.z);
        if (q.jump || Math.abs(q.y - y0) > TUNE.step) {
          // carry on to a spot with some room
          let k = pal.i;
          while (k + 1 < path.length && k < pal.i + 3 && !path[k + 1].jump && Math.abs(path[k + 1].y - q.y) < 0.1) k++;
          const e = path[k], len = Math.hypot(e.x - f.x, e.z - f.z);
          pal.hop = { x0: f.x, z0: f.z, y0, x1: e.x, z1: e.z, y1: e.y, t: 0, dur: clamp(0.3 + len * 0.08, 0.35, 0.6), h: 0.45 + Math.max(0, e.y - y0) * 0.5 };
          pal.i = k + 1; stats.follows++;
          hopAlong(f, dt); return true;
        }
        const dx = q.x - f.x, dz = q.z - f.z, l = Math.hypot(dx, dz) || 1, st = Math.min(l, clamp(d * 2.5, 4, 11) * dt);
        f.x += (dx / l) * st; f.z += (dz / l) * st; moving = st / dt;
        f.yaw += angDiff(f.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 12);
      } else if (apart && d > 4) {
        if ((pal.lost = (pal.lost || 0) + dt) > 1.5) { pal.lost = 0; f.x = pal.goal.x; f.z = pal.goal.z; }
      } else pal.lost = 0;
    }
    if (!moving) f.yaw += angDiff(f.yaw, Math.atan2(P.x - f.x, P.z - f.z)) * Math.min(1, dt * 4);
    f.vx = f.vz = 0; f.sp = moving;
    pose(f, dt, W.y(s, f.x, f.z), moving > 0 ? 1 : 0, 0);
    return true;
  }
  /** A spot near the player on the same level, off to one side of the view. */
  function beside(s, f, r) {
    const y = W.y(s, P.x, P.z), c = G.cam.yaw;
    for (const k of [1, 0.75, 1.4]) for (const o of [1.4, -1.4, 2.1, -2.1, 0.8, -0.8, 2.8, -2.8]) {
      const a = c + o * (f.side || 1), q = { x: P.x + Math.sin(a) * r * k, z: P.z + Math.cos(a) * r * k };
      if (A.inside(q.x, q.z) && !W.solid(q.x, q.z, 0.3) && Math.abs(W.y(s, q.x, q.z) - y) < 0.2 && clear(A, s, P, q) && (W.top(s, q.x, q.z, -0.3) > -Infinity || (W.top(s, P.x, P.z) === -Infinity && !W.wet(s, q.x, q.z)))) return q;
    }
    return { x: P.x, z: P.z };
  }
  function hopAlong(f, dt) {
    const h = pal.hop; h.t += dt / h.dur;
    const k = Math.min(1, h.t);
    f.x = lerp(h.x0, h.x1, k); f.z = lerp(h.z0, h.z1, k);
    if (Math.hypot(h.x1 - h.x0, h.z1 - h.z0) > 0.1) f.yaw += angDiff(f.yaw, Math.atan2(h.x1 - h.x0, h.z1 - h.z0)) * Math.min(1, dt * 16);
    pose(f, dt, lerp(h.y0, h.y1, k) + 4 * k * (1 - k) * h.h, 0.3, -0.1 * Math.sin(k * Math.PI));
    if (k >= 1) { pal.hop = null; play.ctx.land?.(f); }
  }
  function pose(f, dt, y, mv, sq) {
    const c = f.c;
    c.move = damp(c.move, mv, 10, dt); c.update(dt);
    c.obj.position.set(f.x, y, f.z);
    c.obj.rotation.set(0, f.yaw, 0, 'YXZ');
    c.obj.scale.set(f.base * (1 + sq * 0.6), f.base * (1 - sq), f.base * (1 + sq * 0.6));
    pal.x = f.x; pal.z = f.z;
  }

  let hooked = false;
  return {
    move(R) {
      sync();
      if (hooked) return;
      hooked = true;
      // no wild encounters on top of blocks
      const enc = R.encAt;
      R.encAt = (a) => (live && W && a === A && W.top(S, P.x, P.z, TUNE.foot) > -Infinity ? null : enc(a));
    },
  };
}
