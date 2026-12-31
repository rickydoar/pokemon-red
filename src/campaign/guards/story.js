import { G, flag, setFlag } from '../../state.js';
import { say, toast } from '../../ui.js';
import { sfx } from '../../audio.js';
import { anim, wait, ease, clock } from '../../core.js';
import { STORY } from '../chapters/index.js';
import { api, refusal } from '../story.js';
import { portalsOf, portalOpen, held } from '../route.js';
import { noteSpot } from '../build/land/people.js';
import { RESERVED } from '../../map.js';
import { LEADER, regionOpen, missingBadges, noteProof, notePresence } from './rules.js';
import { POSTS, postOf } from './posts.js';

// The guards themselves: halting travellers, explaining which badge is missing and waving through those who hold it.

/** Browser-side services, filled in by live.js. */
export const stage = { play: null };

const quiet = () => clock.skip || G.noRender || G.autoDialog;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const liveOf = (g) => G.npcs?.find((n) => n.d === g.def || n === g.def);
const act = (n, clip, o) => n?.h?.play?.(clip, o);

/** Whether travellers may pass this guard now. */
export const isOpen = (g) => (g.link ? portalOpen(portalsOf(g.area)[g.link]) : regionOpen(g.R));

const source = (L) => (L.badge === 'earth'
  ? `You still need the ${L.name}. Word is that ${L.gym} ${L.where} will open once you hold the other seven.`
  : `Earn the ${L.name} from ${L.who} at ${L.gym}, ${L.where}.`);

/** What a guard says to a traveller who lacks the badge. */
export function refusalLines(g) {
  const miss = missingBadges(g.R).map((b) => LEADER[b]);
  if (!miss.length) return [];
  if (g.R.badges.length > 1) return [g.halt, `You carry ${8 - miss.length} so far. ${source(miss[0])}`];
  const lines = [g.halt, source(miss[0])];
  if (g.need && !held(g.need[0])) lines.push(g.need[1]);
  return lines;
}

async function walk(e, x, z, speed) {
  const x0 = e.x, z0 = e.z, d = Math.hypot(x - x0, z - z0);
  if (d < 0.15) return;
  e.yaw = Math.atan2(x - x0, z - z0);
  if (e.h) e.h.speed = speed;
  await anim(Math.min(1.4, d / speed), (k) => { e.x = x0 + (x - x0) * k; e.z = z0 + (z - z0) * k; }, ease.lin);
  if (e.h) e.h.speed = 0;
}

/** Sends the player back from the guarded way. */
async function stepBack(g, depth) {
  const P = G.player, A = G.area, [u, v] = g.local(P.x, P.z);
  if (v >= depth) return;
  const free = (q) => A.inside(q.x, q.z) && !A.blocked(q.x, q.z, 0.45);
  let to = null;
  for (const k of [1, 0.6, 0]) for (const w of [depth, depth - 1, depth + 1.5]) { const q = g.at(u * k, w); if (!to && free(q)) to = q; }
  if (!to) { G.nudge(Math.sin(g.yaw) * 3, Math.cos(g.yaw) * 3); return; }
  stage.play?.disengage();
  const x0 = P.x, z0 = P.z, d = Math.hypot(to.x - x0, to.z - z0);
  if (quiet() || d > 12) { G.nudge(to.x - x0, to.z - z0); return; }
  P.yaw = toward(P, to);
  await anim(d / 5, (k) => { P.x = x0 + (to.x - x0) * k; P.z = z0 + (to.z - z0) * k; P.h.speed = 5; }, ease.lin);
  P.h.speed = 0;
}

async function explain(g, n, fromExit) {
  const lines = refusalLines(g);
  if (lines.length) {
    // The Saffron guards keep their own complaint while the tea is still missing.
    if (g.npc && g.need && !held(g.need[0])) {
      const own = fromExit ? refusal(portalsOf(g.area)[g.link]) : g.own;
      if (typeof own === 'function') await own(); else if (own) await say('', own);
      return say(n.name, lines[0], lines[1]);
    }
    act(n, 'shake');
    return say(n.name, lines);
  }
  if (g.wait) return say(n.name, g.wait);
  const no = g.link && refusal(portalsOf(g.area)[g.link]);
  if (typeof no === 'function') await no(); else if (no) await say('', no);
}

/** The guard stops a traveller heading for the exit. */
async function halt(g) {
  const n = liveOf(g), P = G.player;
  if (!n?.h) { await explain(g, n || { name: g.name || 'Guard' }, true); await stepBack(g, (g.stop?.[1] ?? 3) + 2); return; }
  n.yaw = toward(n, P);
  sfx('alert');
  stage.play?.alert(n);
  if (!quiet()) await wait(0.45);
  P.yaw = toward(P, n);
  // come over when the traveller tried to slip past wide of the post
  const home = { x: n.x, z: n.z }, d = dist(n, P), moves = !!g.shutAt && d > 3.2;
  if (moves) { const k = (d - 2.2) / d; await walk(n, n.x + (P.x - n.x) * k, n.z + (P.z - n.z) * k, 6); }
  n.yaw = toward(n, P);
  stage.play?.arrived(n);
  await explain(g, n, true);
  const back = g.stop ? g.stop[1] + 2.2 : 6;
  await Promise.all([stepBack(g, back), moves ? walk(n, home.x, home.z, 4) : null]);
  n.yaw = g.shutAt ? g.yaw : toward(n, P);
}

async function talk(g) {
  const n = liveOf(g) || { name: g.name || 'Guard' };
  if (!isOpen(g)) return explain(g, n, false);
  if (!flag(g.key)) { setFlag(g.key); G.dirty = true; }
  if (g.own) return g.own();
  act(n, 'salute');
  const miss = missingBadges(g.R);
  if (miss.length) return say(n.name, `I remember you passing this way before, so go on through. You will want the ${LEADER[miss[0]].name} eventually, though.`, source(LEADER[miss[0]]));
  return say(n.name, g.pass, g.idle);
}

/** Called before a portal is used. True when the guard turned the traveller away. */
export async function guardStops(p) {
  const g = postOf(p);
  if (!g || G.showcase) return false;
  if (isOpen(g)) { greet(g); return false; }
  if (regionOpen(g.R) && !g.wait) return false;
  await halt(g);
  return true;
}

/** First passage after the way opened: a wave and a word, without holding the traveller up. */
export function greet(g) {
  if (flag(g.key)) return;
  setFlag(g.key); G.dirty = true;
  const n = liveOf(g);
  if (n?.h) { n.greetT = 1.6; if (n.ai) n.ai.cool = 25; if (!n.stepping) act(n, 'wave'); }
  const what = missingBadges(g.R).length ? 'Welcome back!' : g.R.badge ? `${LEADER[g.R.badge].name} checked.` : 'All eight badges checked.';
  if (!G.autoDialog) toast(`${n?.name || g.name}: ${what} Go on through.`);
}

// ---------- the two checkpoints inside the first chapter's overworld ----------
/** Replaces the old invisible checks east of Pewter and on Nugget Bridge. */
export function checkpoint(p) {
  for (const g of POSTS) {
    if (g.link || !g.R.ground(p.x, p.z) || regionOpen(g.R)) continue;
    // found well past the line without having walked through it: an old save, free to stay
    if (g.local(p.x, p.z)[1] < -6) { notePresence('world', p.x, p.z); continue; }
    return () => halt(g);
  }
  return null;
}

// ---------- installation ----------
function install(npc, NPCS) {
  for (const n of NPCS) {
    if (n.trainer) noteProof(n.area, n.x, n.z, 't_' + n.id);
    else if (n.prop === 'item') noteProof(n.area, n.x, n.z, n.id);
  }
  for (const g of POSTS) {
    let def = g.npc && NPCS.find((n) => n.area === g.area && n.id === g.npc);
    if (def) {
      g.own = def.talk; g.name ||= def.name;
      Object.assign(def, { name: g.name, look: g.look || def.look, talk: () => talk(g) });
      if (g.shutAt) def.when = () => !G.showcase;
    } else {
      if (!g.shutAt) { g.shutAt = { ...g.at(0, 1.4), yaw: g.yaw }; g.openAt = { ...g.at(3, 2.4), yaw: g.yaw - 0.9 }; g.name ||= 'Guard'; g.look ||= 'guard'; g.idle ||= 'Safe travels.'; }
      def = npc(g.area, 'bg_' + g.id, g.name, g.look, g.openAt.x, g.openAt.z, { yaw: g.openAt.yaw, r: 2.6, when: () => !G.showcase, talk: () => talk(g) });
    }
    g.def = def; def.badgeGuard = g.id;
    if (g.shutAt) for (const q of [g.shutAt, g.openAt]) { if (g.area === 'world') RESERVED.push([q.x, q.z]); else noteSpot(g.area, q.x, q.z); }
    if (g.link && !g.npc) portalsOf(g.area)[g.link].shut = 'Ask ' + g.name;
  }
  // The lifeguard beside the Fuchsia launch should not promise an open sea too early.
  const reef = NPCS.find((n) => n.id === 'fuch_guard'), sea = POSTS.find((g) => g.id === 'sea_e');
  if (reef && sea) { const own = reef.talk; reef.talk = () => (held('hm_surf') && !regionOpen(sea.R) ? say(reef.name, 'Got Surf? Nice. The officer down the beach still wants to see the Marsh Badge before anyone heads out.') : own()); }
}

/** Hooked in before installCampaign. The guards are set up after every chapter has placed its people. */
export function installGuards(npc, NPCS) {
  // A chapter's own gate may greet the traveller as soon as it is asked, so it waits until the guard agrees.
  const gate = api.gate;
  api.gate = (link, from, fn) => {
    const g = postOf({ link, area: from });
    gate(link, from, g?.need ? () => (!held(g.need[0]) || regionOpen(g.R) ? fn() : null) : fn);
  };
  STORY.push(() => install(npc, NPCS));
}
