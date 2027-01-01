import { G } from '../../state.js';
import { nameOf } from '../../data.js';
import { VICTORY } from '../chapters/league/layout/victory.js';
import { SITES, siteOf } from './layout.js';
import { flagOf, has, owns, live } from './common.js';
import { lifter, stored, canPush, missing, hmSource } from './lifter.js';
import { pupil, remedy, habitatOf } from './known.js';
import { pilot, groundFor, stopHunt, fetchUser, hmErrand, pilotStory } from './pilot.js';

// The boulder in front of the Fuchsia Gym: the main path waits here until the player has earned
// Strength from the Safari warden. Safe in Node.

export const GATE = {
  id: 'gymrock', area: 'k_fuchsia', link: 'fuch_gym', inside: 'fuch_gym',
  at: [-30, 25], push: [-5.5, 1.2], r: 2.1, scale: 1.6,
  flag: flagOf('gymrock'), met: 'hmc_gymrock_met',
  // progress only an older save can hold from inside the gym
  past: ['koga', 'kv_fuch_gym', 't_fuch_g1', 't_fuch_g2', 't_fuch_g3', 'fuch_reveal'],
};
export const gateOpen = () => has(GATE.flag) || has('b_hmc_' + GATE.id) || GATE.past.some(has);
const teeth = () => !!G.S?.bag.goldteeth || has('fuch_teeth');

const WARDEN = { area: 'warden_house', x: 0, z: -2.2 };
const TEETH = { area: 'k_safari', x: 104, z: -30 }, BULL = { area: 'k_safari', x: 104, z: -27.5 };

export function installGate(DEFS) {
  const D = DEFS[GATE.area]; if (!D) return;
  D.blocks = [...(D.blocks || []), {
    id: 'hmc_' + GATE.id, kind: 'strength', name: 'Boulder', at: GATE.at, r: GATE.r, box: [2.3, 1.7], scale: GATE.scale,
    push: GATE.push, girth: 2.05, stand: [-28.6, 28.4], shot: { at: [-30.6, 26], yaw: 0.2, pitch: 0.26, dist: 9.5 }, until: GATE.flag, clear: 3, use: useGate,
  }];
  siteOf(GATE.area).keep.push([...GATE.at, 3.5]);
  const via = D.via;
  D.via = (w, p) => { const v = via?.(w, p) || null; return around(v || w, p) || v; };
}

// Routes treat obstacles as passable, so lead walkers crossing in front of the gym around the boulder.
const ROUND = [{ x: GATE.at[0] - 3.5, z: GATE.at[1] + 4 }, { x: GATE.at[0] + 3.5, z: GATE.at[1] + 4 }];
function around(w, p) {
  const [gx, gz] = GATE.at;
  if (!w || !G.S || gateOpen() || Math.hypot(w.x - gx, w.z - gz) < 3 || p.z < gz - 20 || p.z > gz + 3.2) return null;
  if (p.x < gx - 1.5 && w.x > gx + 2) return ROUND[0];
  if (p.x > gx + 1.5 && w.x < gx - 2) return ROUND[1];
  return null;
}

const blockOf = () => G.campaign?.AREAS?.[GATE.area]?.blocks.find((q) => q.id === 'hmc_' + GATE.id);

/** The boulder's script. Resolves true once it has been pushed aside. */
async function useGate(api, b = blockOf()) {
  if (gateOpen()) { api.setFlag(GATE.flag); return true; }
  if (!has(GATE.met)) { api.setFlag(GATE.met); G.dirty = true; }
  if (!(await canPush(api))) return false;
  if (!api.auto && !(await api.ask('', 'This boulder requires Strength to move. Use Strength?'))) return false;
  api.sfx('push');
  const v = G.area?.blockViews?.get(b);
  if (v) await v.clear();
  api.setFlag(GATE.flag);
  return true;
}

const inTown = () => [GATE.area, 'fuch_center', 'fuch_mart', 'warden_house'].includes(G.area?.id || G.S?.area);

/** True until the player has met the boulder or gone into the Safari Zone on their own. */
export const unmet = () => !!G.S && !has(GATE.met) && !gateOpen() && !owns('strength') && !has('strength')
  && G.area?.id !== 'k_safari' && !has('fuch_safari') && !has('kv_k_safari') && !teeth() && !owns('surf');

/** Sends the player to the gym first, so that they find the boulder before hearing of the warden. */
export function gateGoal(k, o) {
  if (k !== 'surf' || !o || !unmet()) return o;
  const where = inTown() ? 'The gym is southwest of the city square' : 'Head to Fuchsia City';
  return { area: GATE.area, x: GATE.at[0], z: GATE.at[1], t: 'Challenge Koga at the Fuchsia Gym', side: o.side ? `${where} · ${o.side}` : where };
}

/** A line under the objective for story step k. */
export function gateHint(k) {
  const here = G.area?.id;
  if (k === 'lorelei') return here?.startsWith('victoryroad') && roadShut() ? missing(here) : '';
  if (gateOpen()) return '';
  if (k === 'surf') return has(GATE.met) && here === GATE.area ? (teeth() ? 'The warden in northeast Fuchsia teaches Strength for the Gym boulder' : 'Gym boulder: find the warden\'s teeth in the Safari Zone to earn Strength') : '';
  if (k === 'strength') return 'The warden\'s house is northeast of the Fuchsia square. He teaches Strength';
  if (k === 'koga') return unmet() ? '' : missing(GATE.area) || 'Use Strength on the boulder blocking the Fuchsia Gym door';
  return '';
}

const shut = () => !gateOpen();
const before = () => shut() && !owns('strength');

/** What people in Fuchsia say about the boulder. */
export const GATE_LINES = {
  fuch_ninja: () => {
    if (!shut()) return '';
    if (!owns('strength')) return ['Master Koga rolled that boulder in front of the gym. Only a challenger with Strength may enter.', hmSource()];
    return lifter() ? 'You have Strength! Push that boulder aside and Master Koga will see you.' : `You have the Strength HM, but none of your Pokémon know Strength. ${remedy('strength', GATE.area)}`;
  },
  fuch_elder: () => before() && 'Koga sealed his gym with a boulder. The warden is the one who knows how to shift things like that.',
  fuch_signCity: () => shut() && 'A note is pinned below: "Fuchsia Gym closed to all but trainers who know Strength. Ask the warden."',
  fuch_gate: () => before() && !teeth() && 'If Koga\'s boulder has you stumped, look for the warden\'s teeth on the ridge in the northeast of the Safari Zone. He teaches Strength.',
  fuch_aide: () => {
    if (!shut()) return '';
    if (before()) return 'Koga\'s boulder? The warden teaches Strength to anyone who helps him out.';
    return lifter() ? 'That HM will shift the boulder in front of the Fuchsia Gym, southwest of the square.' : `None of your Pokémon know Strength yet. ${remedy('strength', GATE.area)}`;
  },
  fuch_warden: () => {
    if (!shut() || !owns('strength')) return '';
    return lifter() ? 'And that boulder Koga parked in front of his gym, southwest of the square? Strength will roll it right out of your way.'
      : pupil('strength') ? `Teach it to ${nameOf(pupil('strength'))} and that boulder Koga parked in front of his gym, southwest of the square, will roll right out of your way.`
        : `Mind you, none of your Pokémon looks up to the job. ${stored() ? 'Fetch a strong one from your PC and teach it Strength.' : habitatOf('strength', GATE.area).long}`;
  },
  fuch_ranger: () => owns('strength') && shut() && !lifter() && !pupil('strength') && !stored() && 'Need a strong partner for that HM? Rhyhorn graze in the tall grass just inside the gate.',
};

const roadShut = () => VICTORY.puzzles.some((p) => !has(p.flag)) || ['victoryroad_2f', 'victoryroad_3f'].some((a) => SITES[a]?.puzzles.some((P) => !P.done()));

// ---------- the autopilot ----------
/** Whether objective o lies beyond a boulder that still needs Strength. */
function needsStrength(o) {
  const here = G.area?.id;
  if (o.area === GATE.inside) return here !== GATE.inside && shut();
  return !!here?.startsWith('victoryroad') && (o.area === 'victoryroad' || !!o.area?.startsWith('e4_')) && roadShut();
}

/** Where the autopilot goes to catch a helper: { area, x, z, id, lv }. */
export const huntGround = (AREAS, here) => groundFor(AREAS, here, 'strength');

/** The errand the autopilot runs before it can follow objective o, or null. */
export function errand(o) {
  stopHunt();
  if (!o || !pilot() || !G.S || !G.campaign?.AREAS) return null;
  if (!needsStrength(o)) return hmErrand(o);
  if (unmet()) return { area: GATE.area, x: GATE.at[0], z: GATE.at[1] };
  if (!owns('strength')) return teeth() || has('strength') ? WARDEN : has('fuch_teethbull') ? TEETH : BULL;
  const hunt = fetchUser('strength');
  if (hunt) return hunt;
  return o.area === GATE.inside ? { area: GATE.area, x: GATE.at[0], z: GATE.at[1] } : null;
}

export function gateStory(api) {
  if (!SITES[GATE.area]) return;
  live.errand = errand;
  pilotStory(api);
  // the door itself refuses while the boulder stands, however the player reaches it
  api.gate(GATE.link, GATE.area, () => (gateOpen() ? null : async () => {
    const b = blockOf();
    if (b) await G.campaign.useBlock(b);
  }));
  // an older save standing inside the gym
  api.onEnter(GATE.inside, () => { if (!has(GATE.flag)) { api.setFlag(GATE.flag); G.dirty = true; } });
  api.onEnter(GATE.area, () => { if (!has(GATE.flag) && gateOpen()) api.mark(GATE.flag); });
  // walking up to the boulder is enough to learn what it takes
  api.trigger(GATE.area, (p) => !has(GATE.met) && !owns('strength') && !gateOpen() && Math.hypot(p.x - GATE.at[0], p.z - GATE.at[1]) < 7 && (() => {
    const b = blockOf();
    return b ? G.campaign.useBlock(b) : useGate(api);
  }));
}
