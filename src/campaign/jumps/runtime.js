import { G } from '../../state.js';
import { clamp, lerp, damp, angDiff } from '../../core.js';
import { sfx } from '../../audio.js';
import { toast, uiOpen } from '../../ui.js';
import { onRelease } from '../../hd/gfx/residency.js';
import { quiet, splash, puffs } from '../build/traversal/fx.js';
import { inBand, LAND, laneU } from './shape.js';
import { createPrompt } from './prompt.js';

// Carries the player and their partner across jump crossings.

export const TUNE = {
  reach: 3.4,     // metres before the lip in which a jump becomes a leap
  still: 2.4,     // the same from a standstill, facing the crossing
  cone: 0.4,      // least alignment of the heading with the crossing
  buffer: 0.45,   // seconds an early press is remembered
  coyote: 0.35,   // seconds a jump still counts after leaving the edge
  catch: 0.4,     // an ordinary jump that reaches the zone this early turns into a leap
  auto: 1.7,      // where the autopilot takes off
  flow: 0.4,      // seconds of holding on before the next stone is taken unasked
};

const sideOf = (S, x, z) => (S.v(x, z) < 0 ? -1 : 1);

export function createJumps({ play, P }) {
  const J = play.jump, base = { input: J.input.bind(J), update: J.update.bind(J), cancel: J.cancel.bind(J), reset: J.reset.bind(J), follow: play.follow };
  const prompt = createPrompt();
  let A = null, sites = [], st = null, pressed = false, buf = 0, grace = null, graceT = 0, early = false, stepped = false, last = { x: 0, z: 0 }, hop = null, stats, done = null, leapt = 0;

  G.jumps = {
    TUNE, stats: (stats = { leaps: 0, crossed: 0, misses: 0, saves: 0, buffered: 0, rescues: 0, follows: 0, log: [] }),
    get state() { return st ? st.mode : ''; },
    get site() { return st?.S || null; },
    get sites() { return sites; },
    get prompt() { return prompt.text; },
  };

  const fx = () => (quiet() ? null : play.fx);
  const sound = (n) => { if (!quiet()) sfx(n); };
  const note = (what, S) => { stats.log.push(what + ':' + S.id); if (stats.log.length > 40) stats.log.shift(); };

  // ---------- hooks into the ordinary jump ----------
  J.input = (press, down, speed) => {
    if (G.area !== A) enter(G.area);
    if (!sites.length || G.campaign?.surfing) return base.input(press, down, speed);
    if (!down) J.armed = true;
    if (press && J.armed) { J.armed = false; pressed = true; }
  };
  J.update = (dt, speed) => {
    if (G.area !== A) enter(G.area);
    if (!sites.length) return base.update(dt, speed);
    if (!stepped) idle();
    stepped = false; pressed = false;
    if (st && st.mode !== 'perch') { drive(); return; }
    base.update(dt, speed);
  };
  J.cancel = () => { if (st) settle(); buf = 0; graceT = 0; base.cancel(); };
  J.reset = () => {
    base.reset();
    // unstick, a teleport or the end of a battle: whatever was under way is over
    if (A && G.area === A && sites.length) { st = null; done = null; buf = 0; graceT = 0; early = false; rescue(); }
  };
  play.follow = (f, dt) => { if (!sites.length || !follow(f, dt)) base.follow(f, dt); };

  onRelease((gone) => { if (gone === A) enter(null); });

  function enter(next) {
    A = next; sites = next?.jumps || []; st = null; hop = null; leapt = 0; done = null; buf = 0; graceT = 0; early = false; pressed = false;
    prompt.hide();
    if (!sites.length) return;
    if (!A.jumpMove) {
      A.jumpMove = true;
      const move = A.move;
      A.move = (p, dx, dz, r) => {
        if (p === P && A === G.area) {
          if (st) { if (Math.hypot(P.x - last.x, P.z - last.z) < 0.01) return; st = null; base.reset(); }
          if (trapped(P)) rescue();
        }
        return move(p, dx, dz, r);
      };
    }
    rescue();
  }

  // ---------- safety ----------
  const trapped = (p) => sites.find((S) => inBand(S, p.x, p.z, 0.25));
  function rescue() {
    const S = trapped(P); if (!S) return false;
    const sg = sideOf(S, P.x, P.z), u = S.u(P.x, P.z);
    let q = S.spot(sg, u);
    if (!A.inside(q.x, q.z) || A.blocked(q.x, q.z, 0.4)) q = S.spot(-sg, u);
    put(q.x, q.z); P.vx = P.vz = 0; stats.rescues++; note('rescue', S);
    return true;
  }
  function put(x, z) { P.x = last.x = x; P.z = last.z = z; }
  /** Ends a crossing at once, on firm ground. */
  function settle() {
    if (!st) return;
    const { S, dir } = st;
    const sg = st.mode === 'leap' || st.mode === 'perch' ? dir : -dir;
    const q = S.spot(sg, S.u(P.x, P.z));
    st = null; put(q.x, q.z); P.vx = P.vz = 0; base.reset();
  }
  function idle() {
    if (st && (G.busy || uiOpen())) settle();
    if (st && Math.hypot(P.x - last.x, P.z - last.z) > 0.01) { st = null; base.reset(); }
    if (!st) rescue();
    prompt.hide();
  }

  // ---------- reading intent ----------
  /** The crossing a jump here would take: { S, dir, d, u }. */
  function zoneAt(mx, mz, loose = false) {
    const moving = !!(mx || mz), hx = moving ? mx : Math.sin(P.yaw), hz = moving ? mz : Math.cos(P.yaw);
    const sp = Math.hypot(P.vx, P.vz);
    for (const S of sites) {
      if (Math.abs(P.x - S.x) > S.bound + 6 || Math.abs(P.z - S.z) > S.bound + 6) continue;
      const u = S.u(P.x, P.z), v = S.v(P.x, P.z), dir = v < 0 ? 1 : -1, d = Math.abs(v) - S.hd;
      const reach = G.steer && !loose ? TUNE.auto : moving ? TUNE.reach + clamp(sp - 6, 0, 6) * 0.35 : TUNE.still;
      if (d > reach || d < -0.5) continue;
      const aim = (hx * S.s + hz * S.c) * dir;
      // where this heading meets the lip
      const hit = u + ((hx * S.c - hz * S.s) / Math.max(aim, 0.3)) * Math.max(0, d);
      const auto = G.steer && !loose, slack = auto ? 2.5 : 1.2;
      if (Math.abs(u) > S.w + slack && Math.abs(hit) > S.w + 0.3) continue;
      if (auto) { if (aim < (d < 0.9 ? 0.2 : 0.6)) continue; }
      else if (moving ? aim < TUNE.cone : aim < 0.5 && !(d < 1.5 && aim > -0.2)) continue;
      return { S, dir, d, u, hit };
    }
    return null;
  }
  /** A crossing the player is heading for but has not reached. */
  function ahead(mx, mz) {
    if (!mx && !mz) return null;
    for (const S of sites) {
      if (Math.abs(P.x - S.x) > S.bound + 12 || Math.abs(P.z - S.z) > S.bound + 12) continue;
      const u = S.u(P.x, P.z), v = S.v(P.x, P.z), dir = v < 0 ? 1 : -1, d = Math.abs(v) - S.hd;
      if (d > 12 || Math.abs(u) > S.w + 2 || (mx * S.s + mz * S.c) * dir < TUNE.cone) continue;
      return { S, dir, d, u };
    }
    return null;
  }

  // ---------- leaping ----------
  /** A jump at the pit that no assist covers: from beside the lane, or clipping the lip at a slant. */
  function stray(mx, mz) {
    if (!mx && !mz) return null;
    for (const S of sites) {
      if (!S.open || Math.abs(P.x - S.x) > S.bound + 4 || Math.abs(P.z - S.z) > S.bound + 4) continue;
      const u = S.u(P.x, P.z), v = S.v(P.x, P.z), dir = v < 0 ? 1 : -1, d = Math.abs(v) - S.hd, aim = (mx * S.s + mz * S.c) * dir;
      if (d > 1.6 || aim < 0.2 || u < -S.pl + 0.8 || u > S.pr - 0.8) continue;
      return { S, dir, d, u };
    }
    return null;
  }
  /** Foothold i; -1 and perches.length are the two banks. */
  function target(S, i, u) {
    if (i < 0) return S.spot(-1, u);
    if (i >= S.perches.length) return S.spot(1, u);
    return S.perches[i];
  }
  function leap(S, dir, i, u, from = null) {
    const to = target(S, i, u), d = Math.hypot(to.x - P.x, to.z - P.z);
    const chain = S.perches.length > 0, y0 = J.airborne ? J.y : 0;
    const dur = chain ? clamp(0.36 + d * 0.05, 0.42, 0.62) : clamp(0.5 + d * 0.045, 0.58, 0.95);
    const h = chain ? clamp(0.55 + d * 0.12, 0.8, 1.2) : clamp(0.8 + d * 0.11, 1.15, 1.9);
    const quick = G.steer ? 0.8 : 1;
    st = { mode: 'leap', S, dir, i, x0: P.x, z0: P.z, x1: to.x, z1: to.z, t: 0, dur: dur * quick, h, y0, home: from ?? -dir, wind: y0 > 0.05 ? 0 : 0.05, queued: false, yaw: Math.atan2(to.x - P.x, to.z - P.z) };
    last.x = P.x; last.z = P.z; buf = 0; graceT = 0; early = false;
    stats.leaps++; leapt += d;
    P.h.stop?.();
    J.pose.run = 1; J.drop = false; J.buf = 0;
    J.onTakeoff?.(1);
    if (!chain && S.open) sound('whoosh');
  }
  const first = (S, dir) => (dir > 0 ? 0 : S.perches.length - 1);

  function drive() {
    const k = clamp(st.t / st.dur, 0, 1);
    let y, pk = k;
    if (st.mode === 'leap') {
      const arc = 4 * k * (1 - k) * st.h;
      y = arc + st.y0 * (1 - k) * (1 - k);
    } else if (st.mode === 'teeter') {
      y = st.y0 * (1 - k) - 0.25 * k * k; pk = 0.75 + 0.2 * k;
    } else { // falling, then back on the bank
      y = st.back ? 0 : -0.25 - (st.depth - 0.25) * k * k; pk = 0.95;
    }
    J.phase = 'air'; J.t = 0; J.vy = 0; J.y = y; J.drop = false;
    J.pose.phase = 'air'; J.pose.k = pk; P.h.jump = J.pose;
  }
  function touchDown() {
    J.phase = 'land'; J.t = 0; J.y = J.vy = 0; J.buf = 0; J.pose.phase = 'land'; J.pose.k = 0; P.h.jump = J.pose;
    J.onLand?.(1, false);
  }

  function fly(mx, mz, dt) {
    const s = st, S = s.S;
    if (pressed && s.t > 0.08) s.queued = true;
    if (s.wind > 0) { s.wind -= dt; P.vx = P.vz = 0; return; }
    s.t += dt;
    const k = Math.min(1, s.t / s.dur);
    // a touch of ease keeps the takeoff brisk
    const e = k * 0.85 + (k * k * (3 - 2 * k)) * 0.15;
    put(lerp(s.x0, s.x1, e), lerp(s.z0, s.z1, e));
    P.vx = (s.x1 - s.x0) / s.dur; P.vz = (s.z1 - s.z0) / s.dur;
    P.yaw += angDiff(P.yaw, s.yaw) * Math.min(1, dt * 18);
    if (k > 0.15 && k < 0.85) trail(S);
    if (k < 1) return;
    touchDown();
    if (s.i >= 0 && s.i < S.perches.length) {
      const f = fx(); if (f) { splash(f, P.x, S.floor, P.z, 0.45, 0.8); }
      st = { mode: 'perch', S, dir: s.dir, i: s.i, t: 0, hold: 0, home: s.home, queued: s.queued };
      P.vx = P.vz = 0;
      if (s.queued) stats.buffered++;
      return;
    }
    stats.crossed++; note('cross', S); done = { S, dir: s.dir, t: 1.6 };
    st = null;
    const on = (mx * S.s + mz * S.c) * s.dir > 0.3;
    const sp = on ? 5 : 0; P.vx = S.s * s.dir * sp; P.vz = S.c * s.dir * sp;
    if (s.queued) buf = TUNE.buffer;
    const f = fx();
    if (f && S.open) { f.ring(P.x, A.ground(P.x, P.z), P.z, 0xffe08a, 2.2, 0.5); f.sparkle(P.x, A.ground(P.x, P.z) + 1, P.z, 0xffe08a, 8, 2.5); }
  }
  let trailT = 0;
  function trail(S) {
    const f = fx(); if (!f || (trailT -= 1) > 0) return;
    trailT = 2;
    f.spawn('mote', P.x, A.ground(P.x, P.z) + J.y + 0.7, P.z, { c: S.tint || 0xffe08a, I: 1.3, s: 0.22, s1: 0.02, life: 0.4, fin: 0, fout: 0.8 });
  }

  function perch(mx, mz, dt) {
    const s = st, S = s.S, aim = mx * S.s + mz * S.c, across = mx * S.c - mz * S.s, moving = !!(mx || mz);
    s.t += dt; P.vx = P.vz = 0;
    if (pressed) s.queued = true;
    const dir = moving && Math.abs(aim) > 0.35 ? Math.sign(aim) : s.dir;
    if (moving) P.yaw += angDiff(P.yaw, Math.atan2(mx, mz)) * Math.min(1, dt * 12);
    s.hold = moving && Math.abs(aim) > 0.35 ? s.hold + dt : 0;
    if (s.t < 0.07) return;
    if (G.steer) return leap(S, s.dir, s.i + s.dir, 0, s.home);
    if (s.queued) {
      // hopping off sideways misses the stones
      if (moving && Math.abs(aim) < 0.3) return miss(S, s.home, Math.sign(across) || 1);
      return leap(S, dir, s.i + dir, 0, s.home);
    }
    if (s.hold > TUNE.flow) return leap(S, dir, s.i + dir, 0, s.home);
  }

  // ---------- missing ----------
  function teeter(S, dir) {
    const u = clamp(S.u(P.x, P.z), -S.pl + 0.6, S.pr - 0.6), to = S.at(u, -dir * (S.hd - 0.7));
    st = { mode: 'teeter', S, dir, home: -dir, x0: P.x, z0: P.z, x1: to.x, z1: to.z, t: 0, dur: TUNE.coyote, y0: Math.max(0.15, J.y), u };
    last.x = P.x; last.z = P.z; early = false; buf = 0;
    if (!quiet()) play.emotes.show(P.h.obj, 'sweat', 2.1, 0.6, 0.8);
  }
  function miss(S, home, side = 0) {
    const u = S.u(P.x, P.z), v = S.v(P.x, P.z), dir = -home;
    const to = side ? S.at(u + side * 1.8, v) : S.at(u, v - home * 0.9);
    const wet = S.wet || S.over || S.kind === 'stones';
    st = { mode: 'fall', S, dir, home, u, x0: P.x, z0: P.z, x1: to.x, z1: to.z, t: 0, dur: 0.42, wet, depth: clamp(A.ground(P.x, P.z) - S.floor + 0.6, 1, 3.2), back: false };
    last.x = P.x; last.z = P.z;
    stats.misses++; note('miss', S);
    sound('whoosh');
  }
  function stumble(dt) {
    const s = st, S = s.S;
    s.t += dt; P.vx = P.vz = 0;
    const k = Math.min(1, s.t / s.dur);
    if (s.mode === 'teeter') {
      put(lerp(s.x0, s.x1, k), lerp(s.z0, s.z1, k));
      if (pressed) { stats.saves++; note('save', S); J.y = 0.1; J.phase = 'air'; leap(S, s.dir, first(S, s.dir), laneU(S, s.u)); return; }
      if (k >= 1) miss(S, s.home);
      return;
    }
    if (!s.back) {
      put(lerp(s.x0, s.x1, k), lerp(s.z0, s.z1, k));
      if (k < 1) return;
      const f = fx();
      if (s.wet) { sound('splash'); if (f) splash(f, P.x, S.floor, P.z, 1.1, 0.7); }
      else { sound('land'); if (f) puffs(f, P.x, S.floor + 0.5, P.z, 0xd8c0a0, 12, 1.4, 1.2, 0.7); }
      const q = S.spot(s.home, s.u, LAND + 0.6);
      put(q.x, q.z); P.yaw = S.yaw + (s.home > 0 ? Math.PI : 0);
      s.back = true; s.t = 0; s.dur = 0.25;
      if (f) { f.sparkle(P.x, A.ground(P.x, P.z) + 1, P.z, 0xfff0c0, 12, 2.5); f.ring(P.x, A.ground(P.x, P.z), P.z, 0xfff0c0, 1.8, 0.5); }
      if (!G.autoDialog && !quiet()) toast(s.wet ? 'Splash! Back to the edge for another try.' : 'Whoa! Back to the edge for another try.');
      return;
    }
    if (k >= 1) { st = null; touchDown(); }
  }

  // ---------- per frame ----------
  function move(area, mx, mz, dt) {
    if (area !== A) enter(area);
    if (!sites.length) return false;
    stepped = true;
    if (G.campaign?.surfing) { pressed = false; prompt.hide(); return false; }
    const press = pressed; pressed = false;
    if (st) {
      pressed = press;
      if (st.mode === 'leap') fly(mx, mz, dt);
      else if (st.mode === 'perch') perch(mx, mz, dt);
      else stumble(dt);
      pressed = false;
      show(mx, mz);
      return true;
    }
    buf -= dt; graceT -= dt;
    if (done && (done.t -= dt) <= 0) done = null;
    const z = zoneAt(mx, mz);
    if (z) { grace = z; graceT = TUNE.coyote; }
    if (G.steer) {
      // the autopilot's route is stale for a moment after landing; it must not turn straight back
      if (z && done?.S === z.S && done.dir !== z.dir) { P.vx = P.vz = 0; show(mx, mz); return true; }
      if (z) { leap(z.S, z.dir, first(z.S, z.dir), z.u); show(mx, mz); return true; }
      if (press) J.start(Math.hypot(P.vx, P.vz));
      show(mx, mz); return false;
    }
    if (press) {
      if (z) { leap(z.S, z.dir, first(z.S, z.dir), lerp(z.u, z.hit, 0.5)); show(mx, mz); return true; }
      // coyote time: the edge was left a moment ago
      if (graceT > 0 && grace && sideOf(grace.S, P.x, P.z) === -grace.dir && (mx * grace.S.s + mz * grace.S.c) * grace.dir > -0.2) {
        stats.saves++; note('save', grace.S);
        leap(grace.S, grace.dir, first(grace.S, grace.dir), grace.u); show(mx, mz); return true;
      }
      const sp = Math.hypot(P.vx, P.vz), off = stray(mx, mz);
      if (off) { teeter(off.S, off.dir); show(mx, mz); return true; }
      if (J.phase === 'air') { if (J.vy < 0) buf = TUNE.buffer; }
      else if (J.phase !== 'wind') { J.start(sp); early = !!ahead(mx, mz); buf = early ? TUNE.buffer : 0; }
      else buf = TUNE.buffer;
    } else if (z && (buf > 0 || (early && J.airborne && J.t < TUNE.catch))) {
      stats.buffered++; note('buffer', z.S);
      leap(z.S, z.dir, first(z.S, z.dir), z.u); show(mx, mz); return true;
    } else if (buf > 0 && !early && (J.phase === '' || J.phase === 'land')) {
      buf = 0; J.start(Math.hypot(P.vx, P.vz)); early = !!ahead(mx, mz);
    }
    if (early) {
      if (J.phase === '' || J.phase === 'land') early = false;
      else if (z && z.d < 0.75 && J.airborne && J.vy < 0 && Math.abs(z.u) < z.S.w + 0.3) {
        if (z.S.open) { teeter(z.S, z.dir); show(mx, mz); return true; }
        // a late hop at a hurdle still clears it
        leap(z.S, z.dir, first(z.S, z.dir), z.u); show(mx, mz); return true;
      }
    }
    show(mx, mz);
    return false;
  }

  function show(mx, mz) {
    let S = null, text = '';
    if (!st) { const z = zoneAt(mx, mz) || zoneAt(0, 0, true); if (z) { S = z.S; text = S.label; } }
    else if (st.mode === 'perch') { S = st.S; text = 'Hop to the next stone'; }
    else if (st.mode === 'teeter') { S = st.S; text = 'Jump now!'; }
    for (const q of sites) q.hot = q === S || (st?.S === q);
    if (S && !G.noRender && !G.trailer) prompt.show(text); else prompt.hide();
  }

  // ---------- the partner ----------
  function follow(f, dt) {
    if (dt <= 0) return !!hop;
    if (hop && (hop.f !== f || Math.hypot(f.x - hop.x, f.z - hop.z) > 0.05)) hop = null;
    if (!hop) {
      // where the player is, or is about to be
      const tx = st?.mode === 'leap' ? st.x1 : P.x, tz = st?.mode === 'leap' ? st.z1 : P.z;
      for (const S of sites) {
        if (Math.abs(f.x - S.x) > S.bound + 14 || Math.abs(f.z - S.z) > S.bound + 14) continue;
        const fu = S.u(f.x, f.z), fv = S.v(f.x, f.z), tu = S.u(tx, tz), tv = S.v(tx, tz);
        if (fu < -S.left - 3 || fu > S.right + 3 || tu < -S.left - 6 || tu > S.right + 6) continue;
        const stuck = inBand(S, f.x, f.z, 0.1);
        let goal = tv < 0 ? -1 : 1;
        if (st?.S === S) {
          if (st.mode === 'teeter' || st.mode === 'fall') continue;
          goal = st.dir;
          // over a chain of stones the partner waits until the player is committed
          const n = S.perches.length, done = (st.dir > 0 ? st.i + 1 : n - st.i) / (n + 1);
          if (n && done < 0.5) continue;
        }
        if (!stuck && (fv < 0 ? -1 : 1) === goal) continue;
        if (Math.abs(fv) > S.hd + 12 || Math.abs(tv) > S.hd + 16) continue;
        const u = laneU(S, lerp(fu, tu, 0.5) + (tu > 0 ? -1 : 1) * 0.9, 0.4);
        const from = S.spot(-goal, u, 0.9, 0.3), to = S.spot(goal, u, LAND + 0.3, 0.3);
        const pts = [from, ...(goal > 0 ? S.perches : [...S.perches].reverse()), to];
        hop = { f, S, pts, k: 0, t: 0, run: 0, x: f.x, z: f.z, wait: 0.12 };
        f.goal = f.act = null; f.hop = 0; f.busyT = 0; f.c.stop?.();
        stats.follows++;
        break;
      }
      if (!hop) return false;
    }
    const h = hop, c = f.c;
    let y = 0, sq = 0;
    if (h.k === 0) {
      const p = h.pts[0], dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz);
      h.run += dt; h.wait -= dt;
      if (h.wait <= 0) {
        const step = Math.min(d, 13 * dt);
        if (d > 1e-3) { f.x += (dx / d) * step; f.z += (dz / d) * step; f.yaw += angDiff(f.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 14); }
        if (d < 0.5 || h.run > 0.9) { h.pts[0] = { x: f.x, z: f.z }; h.k = 1; }
      }
      c.move = damp(c.move, 1, 10, dt);
    } else {
      const a = h.pts[h.k - 1], b = h.pts[h.k], d = Math.hypot(b.x - a.x, b.z - a.z), chain = h.pts.length > 2;
      const dur = chain ? 0.36 : clamp(0.45 + d * 0.04, 0.55, 0.85), top = chain ? 0.9 : clamp(0.9 + d * 0.1, 1.2, 1.8);
      h.t += dt / dur;
      const k = Math.min(1, h.t);
      f.x = lerp(a.x, b.x, k); f.z = lerp(a.z, b.z, k);
      y = 4 * k * (1 - k) * top; sq = -0.1 * Math.sin(k * Math.PI);
      if (d > 0.1) f.yaw += angDiff(f.yaw, Math.atan2(b.x - a.x, b.z - a.z)) * Math.min(1, dt * 16);
      c.move = damp(c.move, 0.3, 10, dt);
      if (k >= 1) {
        h.k++; h.t = 0;
        if (h.k >= h.pts.length) { hop = null; f.vx = f.vz = f.sp = 0; f.idle = 0; play.ctx.land?.(f); }
      }
    }
    h.x = f.x; h.z = f.z;
    c.update(dt);
    c.obj.position.set(f.x, A.ground(f.x, f.z) + y, f.z);
    c.obj.rotation.set(0, f.yaw, 0, 'YXZ');
    c.obj.scale.set(f.base * (1 + sq * 0.6), f.base * (1 - sq), f.base * (1 + sq * 0.6));
    return true;
  }

  /** Distance covered by leaps, handed out in small portions once the player is back on a bank. */
  function strode() {
    if (st || G.busy || leapt <= 0) return 0;
    const d = Math.min(leapt, 4); leapt -= d;
    return d;
  }

  return { move, strode };
}
