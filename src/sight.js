import { clamp, lerp, angDiff } from './core.js';
import { G, flag } from './state.js';

// Trainer line of sight. An undefeated trainer notices the player only inside a short lane in
// front of them, and scenery in between hides the player.
//
// Per-trainer options, passed in the last argument of trainer() in src/story.js:
//   The lane follows the trainer's yaw (radians, 0 faces +Z, PI/2 faces +X).
//   sight      lane length in metres, capped per kind of area. 0 turns detection off.
//   turn       [yaw, ...] headings to cycle through in order, true for a pattern picked from
//              the open ground around the trainer, or false to hold still. Left out, about half
//              of new trainers get such a pattern, chosen by id.
//   turnEvery  seconds spent on each heading.
//   guard      true, or a radius in metres up to 4: besides the lane, the trainer notices a
//              player who comes that close from any side. Meant for fights the story requires.

const RANGE = { outdoor: 7, cave: 6, room: 4.5 };
const GUARD = 3, GUARD_MAX = 4;   // all-round fallback for required fights
const EVERY = 3;      // seconds on each heading
const LEAD = 0.6;     // the head turns this long before the body
const ACTIVE = 45;    // trainers farther than this from the player rest

const Q = Math.PI / 2;

// Headings for the campaign's trainers, checked against where each one really spawns.
// The first heading crosses the path most players take.
const WATCH = {
  // Viridian Forest: Pip watches the trail and the shortcut on the inside of the bend in turn
  f1: { turn: [-1.51, 0.8], turnEvery: 2.6 },
  f2: { turn: [0.2, -0.8, 0.2, 1.3], turnEvery: 2.8 },
  f3: { yaw: -1.0 },
  g1: { yaw: -Q },
  // Route 3
  r31: { turn: [-2.86, -1.6], turnEvery: 3 },
  r32: { yaw: 2.6 },
  r33: { turn: [-2.93, -2.1, -2.93, 1.9], turnEvery: 2.8 },
  c1: { turn: [1.4, 0.3, 1.4, -2.6], turnEvery: 3 },
  g2: { turn: [1.65, 0.3], turnEvery: 3.2 },
  r251: { turn: [-0.06, -1.0, -0.06, 1.4], turnEvery: 3 },

  // The optional rival on Route 22 looks across the road toward Viridian
  rival22: { yaw: 0.6 },

  // Fights the story requires watch the way the player arrives and also notice anyone who
  // brushes past. The backstop triggers in src/story.js catch whoever slips by.
  c2: { yaw: -1.85, guard: true },
  c3: { yaw: -0.1, guard: true },
  c4: { yaw: 0.8, guard: true },
  nb0: { yaw: 0.9, guard: true }, nb1: { yaw: -0.9, guard: true }, nb2: { yaw: 0.9, guard: true },
  nb3: { yaw: -0.9, guard: true }, nb4: { yaw: 0.9, guard: true },
  nbr: { yaw: 0.2, guard: true },
  // src/story.js has no backstop for this rival, so slipping past toward the bridge counts
  rival3: { yaw: -0.15, guard: GUARD_MAX, past: (p) => p.z < -236 && p.z > -262 && Math.abs(p.x - 292) < 20 },
  show_rival: { yaw: 0.55, guard: GUARD_MAX },
};

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const maxRange = (A) => (A.cave ? RANGE.cave : A.indoor ? RANGE.room : RANGE.outdoor);

/** True for an undefeated trainer or rival. */
export const onWatch = (n) => !!((n.trainer || n.trigger) && G.S && !flag('t_' + n.id));
const armed = (n) => n.sight > 0 && !flag('t_' + n.id) && flag('rival1');

/** Length of a trainer's sight lane in metres. */
export const sightRange = (n, A = G.area) => (n.sight > 0 ? Math.min(n.sight, maxRange(A)) : 0);

/** Half width of the lane at `f` metres ahead. Near the trainer it narrows so that standing beside them is safe. */
export const laneHalf = (f) => Math.min(f, 0.9 + 0.12 * f);

const solid = (A, x, z) => A.blocked(x, z, 0.1) || !A.inside(x, z);

/** Whether nothing solid stands between two points. */
export function clearLine(A, ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az), steps = Math.ceil(d / 0.2);
  const ya = A.ground(ax, az), yb = A.ground(bx, bz), walled = A.cave && A.inside(ax, az);
  if (Math.abs(yb - ya) > 3) return false;
  for (let i = 1; i < steps; i++) {
    const k = i / steps, x = lerp(ax, bx, k), z = lerp(az, bz, k);
    if (A.blocked(x, z, 0.1)) return false;
    // in Mt. Moon the edge of the floor is solid rock
    if (walled && !A.inside(x, z)) return false;
    if (i % 3 === 0 && A.ground(x, z) > lerp(ya, yb, k) + 1.3) return false;
  }
  return true;
}

/** How far a trainer can see along a heading. */
export function reach(A, n, yaw, max) {
  const sx = Math.sin(yaw), sz = Math.cos(yaw);
  for (let d = 0.25; d <= max; d += 0.25) if (solid(A, n.x + sx * d, n.z + sz * d)) return d - 0.25;
  return max;
}

/** Whether point p lies inside the lane of trainer n. */
export function inLane(n, p, range, yaw = n.yaw) {
  const dx = p.x - n.x, dz = p.z - n.z, s = Math.sin(yaw), c = Math.cos(yaw);
  const f = dx * s + dz * c;
  if (f <= 0.3 || f > range) return false;
  return Math.abs(dx * c - dz * s) <= laneHalf(f);
}

/** Whether trainer n notices the player at p. */
export function sees(n, p, A = G.area) {
  const range = sightRange(n, A), w = n.watch || initWatch(n, A);
  if (w?.past?.(p)) return true;
  const d = Math.hypot(p.x - n.x, p.z - n.z);
  if (d > range + 2) return false;
  const close = w?.guard > 0 && d < Math.min(w.guard, range);
  return (close || inLane(n, p, range)) && clearLine(A, n.x, n.z, p.x, p.z);
}

/** The first trainer who has spotted the player, or null. */
export function spotter(A = G.area, p = G.player) {
  for (const n of G.npcs) if (armed(n) && sees(n, p, A)) return n;
  return null;
}

// ---------- choosing headings ----------
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
}

/** The authored heading, unless scenery blocks it right away. */
function openHeading(A, n, yaw, range) {
  const need = Math.min(1.5, range * 0.6), want = Math.min(3.5, range * 0.7);
  if (reach(A, n, yaw, need) >= need) return yaw;
  for (let i = 1; i <= 8; i++) for (const s of [1, -1]) {
    const y = wrap(yaw + s * i * (Q / 4));
    if (reach(A, n, y, want) >= want - 0.25) return y;
  }
  return yaw;
}

function autoTurns(A, n, yaw, range) {
  const need = Math.min(3.5, range * 0.6), side = (hash(String(n.id)) >>> 4) & 1 ? 1 : -1, out = [];
  for (const s of [side, -side]) for (const a of [Q, Q * 0.7, Q * 1.3]) {
    const y = wrap(yaw + s * a);
    if (reach(A, n, y, need) >= need - 0.25) { out.push(y); break; }
  }
  if (out.length === 2) return [yaw, out[0], yaw, out[1]];
  if (out.length === 1) return [yaw, out[0]];
  const back = wrap(yaw + Math.PI);
  return reach(A, n, back, need) >= need - 0.25 ? [yaw, back] : [yaw];
}

/** Sets up a spawned trainer's watch and faces them down it. */
export function initWatch(n, A = G.area) {
  if (!A || !(n.trainer || n.trigger)) return null;
  const known = WATCH[n.id], d = n.d || n;
  // options on the trainer win over the table
  const o = { ...known };
  for (const k of ['turn', 'turnEvery', 'guard']) if (d[k] !== undefined) o[k] = d[k];
  if (Array.isArray(d.turn) && d.turn.length) o.yaw = d.turn[0];
  const range = Math.min(d.sight > 0 ? d.sight : Infinity, maxRange(A));
  let yaw = o.yaw ?? d.yaw ?? 0;
  if (!known) yaw = openHeading(A, n, yaw, range);
  const seed = hash(String(n.id));
  const auto = o.turn === true || (o.turn === undefined && !known && !o.guard && !n.trigger && (seed >>> 8) & 1);
  let turns = Array.isArray(o.turn) ? o.turn.filter(Number.isFinite) : auto ? autoTurns(A, n, yaw, range) : [yaw];
  if (!turns.length) turns = [yaw];
  if (n.wander) turns = [yaw];
  const every = o.turnEvery > 0 ? o.turnEvery : EVERY;
  const w = (n.watch = { turns, i: 0, every, t: every * (0.6 + (seed % 40) / 100), guard: o.guard === true ? GUARD : o.guard > 0 ? Math.min(o.guard, GUARD_MAX) : 0, past: o.past, from: 0, delta: 0, k: 1, dur: 0, clock: 0, stepping: false });
  n.yaw = turns[0];
  if (n.obj) n.obj.rotation.y = n.yaw;
  return w;
}

function beginTurn(n, w, to) {
  w.from = n.yaw; w.delta = angDiff(n.yaw, to); w.k = 0;
  w.dur = clamp(0.25 + Math.abs(w.delta) * 0.22, 0.35, 0.95);
}

/**
 * Advances a trainer's watch. Returns true while it owns the trainer's heading and gaze.
 * `look` is a Vector3 the caller lends for the gaze target.
 */
export function updateWatch(n, dt, d, engaged, look) {
  const w = n.watch; if (!w) return false;
  const h = n.h, A = G.area;
  const release = () => { if (w.stepping) { w.stepping = false; h.speed = 0; } if (h.lookAt === look) h.lookAt = null; return false; };
  if (!onWatch(n) || engaged) { w.k = 1; return release(); }
  if (G.busy || G.trailer) return release();
  if (n.wander) return false;
  if (d > ACTIVE) return release();

  // back to the post after a conversation
  if (w.k >= 1 && n.yaw !== w.turns[w.i]) beginTurn(n, w, w.turns[w.i]);
  const cycling = w.turns.length > 1 && n.sight > 0;
  const next = w.turns[(w.i + 1) % w.turns.length];
  let gaze = w.turns[w.i];
  if (w.k < 1) {
    w.k = Math.min(1, w.k + dt / w.dur);
    const e = w.k * w.k * (3 - 2 * w.k);
    n.yaw = w.k < 1 ? w.from + w.delta * e : w.turns[w.i];
    n.obj.rotation.y = n.yaw;
    // shuffle the feet round with the body
    h.speed = w.k < 0.85 ? 1.1 : 0; w.stepping = h.speed > 0;
  } else {
    if (w.stepping) { w.stepping = false; h.speed = 0; }
    if (cycling) {
      w.t -= dt;
      if (w.t < LEAD) gaze = n.yaw + clamp(angDiff(n.yaw, next), -1.1, 1.1);
      if (w.t <= 0) { w.i = (w.i + 1) % w.turns.length; w.t = w.every; beginTurn(n, w, next); if (h.playing) h.stop?.(); gaze = next; }
    }
  }
  // keep the eyes on the lane, with a slight drift so the stare stays alive
  w.clock += dt;
  gaze += Math.sin(w.clock * 0.9 + w.every * 7) * 0.12;
  look.set(n.x + Math.sin(gaze) * 5, A.ground(n.x, n.z) + (h.height || 1.6) * 0.85, n.z + Math.cos(gaze) * 5); h.lookAt = look;
  return true;
}

/** Paints a trainer's sight lane on the minimap. */
export function drawLane(g, n, tx, ty, u = 1) {
  const w = n.watch; if (!w || !(n.sight > 0)) return;
  const A = G.area, range = sightRange(n, A);
  if (w.laneYaw === undefined || Math.abs(angDiff(w.laneYaw, n.yaw)) > 0.08) { w.laneYaw = n.yaw; w.lane = Math.max(1, reach(A, n, n.yaw, range)); }
  const s = Math.sin(n.yaw), c = Math.cos(n.yaw), L = w.lane;
  const pt = (f, o) => [tx(n.x + s * f + c * o), ty(n.z + c * f - s * o)];
  const mid = Math.min(1, L);
  g.fillStyle = 'rgba(255,70,60,.6)'; g.strokeStyle = 'rgba(255,235,225,.8)'; g.lineWidth = 0.8 * u; g.beginPath();
  for (const [f, o] of [[0, 0], [mid, laneHalf(mid)], [L, laneHalf(L)], [L, -laneHalf(L)], [mid, -laneHalf(mid)]]) g.lineTo(...pt(f, o));
  g.closePath(); g.fill(); g.stroke();
}
