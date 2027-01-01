import { G } from '../../state.js';
import { STEPS } from '../world.js';
import { AREAS } from '../registry.js';
import { GOALS } from '../chapters/index.js';
import { LEADERS, LEADER, REGIONS, regionsAt, regionOpen, missingBadges, hasBadge } from './rules.js';

// Keeps the objective on the near side of every shut guard and says in words which badge is needed and where to earn it.

const done = (k) => !!G.S.flags[k];
const BY_FLAG = Object.fromEntries(LEADERS.map((l) => [l.flag, l]));
const evalGoal = (k) => { const g = GOALS[k]; return typeof g === 'function' ? g() : g; };

function goalOf(k) {
  const L = BY_FLAG[k];
  if (L?.goal) return { ...L.goal };
  const s = STEPS.find((q) => q.flag === k), o = evalGoal(k);
  return o ? { t: s.t, ...o } : null;
}

// Goals inside mazes and towers point at the next local step. Asking again from nowhere gives the real destination.
function destination(k, o) {
  if (!k || !GOALS[k] || o.area !== G.area?.id || AREAS[o.area]?.land) return o;
  const A = G.area;
  try { G.area = null; return evalGoal(k) || o; } catch { return o; } finally { G.area = A; }
}

/** The first shut region on the way to objective o, or null. */
export const barrierTo = (o) => regionsAt(o.area, o.x, o.z).find((r) => !regionOpen(r)) || null;

/** The step to work on next in order to finish step k. */
function nextFor(k, depth = 0) {
  if (depth > 12) return k;
  const L = BY_FLAG[k];
  // a prerequisite behind another guard waits until that guard's badge is won
  const g = L && !L.goal && goalOf(k), home = g && barrierTo(destination(k, g));
  if (home) return nextFor(LEADER[missingBadges(home)[0]].flag, depth + 1);
  for (const n of L?.needs || []) if (!done(n) && !(BY_FLAG[n] && hasBadge(BY_FLAG[n].badge))) return nextFor(n, depth + 1);
  return k;
}

const gymOf = (L) => L.gym.replace(/^the /, '');
const withNote = (note, side) => (side ? `${note} · ${side}` : note);

/** An ordinary Gym objective, with the badge and the Gym's whereabouts written beneath it. */
function describe(o, k) {
  const L = BY_FLAG[k];
  if (!L || hasBadge(L.badge)) return o;
  return { ...o, side: withNote(`${L.name}: ${gymOf(L)}, ${L.where}`, o.side) };
}

/** Objective o, or the way to the missing badge when o lies behind a shut guard. */
export function guideObjective(o) {
  if (!o || o.free || !G.S || G.showcase) return o;
  let k = done('ending') ? STEPS.find((s) => !done(s.flag))?.flag : LEADERS.find((L) => L.goal?.t === o.t)?.flag;
  if (Object.values(REGIONS).every((r) => r.strict || r.badges.every(hasBadge))) return describe(o, k);
  let cur = o, need = null;
  for (let i = 0; i < 8; i++) {
    const r = barrierTo(destination(k, cur));
    if (!r) break;
    need = LEADER[missingBadges(r)[0]];
    const next = nextFor(need.flag), g = goalOf(next);
    if (!g || (next === k && barrierTo(destination(k, g)))) return { ...o, side: withNote(`Needs the ${need.name}: ${gymOf(need)}, ${need.where}`, o.side) };
    k = next; cur = g;
  }
  if (!need) return describe(o, k);
  // The first chapter's map shows only the title, so the badge goes there.
  const L = BY_FLAG[k] || need, where = `${gymOf(L)}, ${L.where}`;
  if (BY_FLAG[k]) return { ...cur, t: `Earn the ${L.name}: ${cur.t}`, side: withNote(where, cur.side) };
  return { ...cur, t: `${cur.t} (for the ${L.name})`, side: withNote(`${L.name}: ${where}`, cur.side) };
}
