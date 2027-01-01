import { G } from '../../state.js';
import { DEX, ITEMS } from '../../data.js';
import { VICTORY } from '../chapters/league/layout/victory.js';
import { SITES, siteOf } from './layout.js';
import { flagOf, has, owns, live } from './common.js';
import { lifter, stored, canLift, canPush, missing, habitat, hmSource } from './lifter.js';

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
const teeth = () => !!G.S?.bag.goldteeth || has('fuch_teeth') || has('surf');

const WARDEN = { area: 'warden_house', x: 0, z: -2.2 };
const TEETH = { area: 'k_safari', x: 104, z: -30 };

export function installGate(DEFS) {
  const D = DEFS[GATE.area]; if (!D) return;
  D.blocks = [...(D.blocks || []), {
    id: 'hmc_' + GATE.id, kind: 'strength', name: 'Boulder', at: GATE.at, r: GATE.r, box: [2.3, 1.7], scale: GATE.scale,
    push: GATE.push, girth: 2.05, stand: [-28.6, 28.4], shot: { at: [-30.6, 26], yaw: 0.2, pitch: 0.26, dist: 9.5 }, until: GATE.flag, clear: 3, use: useGate,
  }];
  siteOf(GATE.area).keep.push([...GATE.at, 3.5]);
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
    return lifter() ? 'You have Strength! Push that boulder aside and Master Koga will see you.' : `You have Strength, but nobody in your party can use it. ${stored() ? 'Take a strong Pokémon out of your PC.' : habitat(GATE.area).long}`;
  },
  fuch_elder: () => before() && 'Koga sealed his gym with a boulder. The warden is the one who knows how to shift things like that.',
  fuch_signCity: () => shut() && 'A note is pinned below: "Fuchsia Gym closed to all but trainers who know Strength. Ask the warden."',
  fuch_gate: () => before() && !teeth() && 'If Koga\'s boulder has you stumped, look for the warden\'s teeth on the ridge in the northeast of the Safari Zone. He teaches Strength.',
  fuch_aide: () => {
    if (!shut()) return '';
    if (before()) return 'Koga\'s boulder? The warden teaches Strength to anyone who helps him out.';
    return lifter() ? 'That HM will shift the boulder in front of the Fuchsia Gym, southwest of the square.' : `Nobody in your party can use Strength yet. ${stored() ? 'Fetch a strong one from your PC.' : habitat(GATE.area).long}`;
  },
  fuch_warden: () => {
    if (!shut() || !owns('strength')) return '';
    return lifter() ? 'And that boulder Koga parked in front of his gym, southwest of the square? Strength will roll it right out of your way.'
      : `Mind you, none of your Pokémon looks up to the job. ${stored() ? 'Fetch a strong one from your PC.' : habitat(GATE.area).long}`;
  },
  fuch_ranger: () => owns('strength') && shut() && !lifter() && !stored() && 'Need a strong partner for that HM? Rhyhorn graze in the tall grass just inside the gate.',
};

const roadShut = () => VICTORY.puzzles.some((p) => !has(p.flag)) || ['victoryroad_2f', 'victoryroad_3f'].some((a) => SITES[a]?.puzzles.some((P) => !P.done()));

// ---------- the autopilot ----------
const pilot = () => !!(G.autoDialog || G.auto) && !!G.autoBattle;

/** Whether objective o lies beyond a boulder that still needs Strength. */
function needsStrength(o) {
  const here = G.area?.id;
  if (o.area === GATE.inside) return here !== GATE.inside && shut();
  return !!here?.startsWith('victoryroad') && (o.area === 'victoryroad' || !!o.area?.startsWith('e4_')) && roadShut();
}

/** Where the autopilot goes to catch a helper: { area, x, z, id, lv }. */
export function huntGround(AREAS, here) {
  const area = here?.startsWith('victoryroad') ? here : 'k_safari';
  const D = AREAS[area]; if (!D) return null;
  const spots = [...D.patches.filter((g) => g.table).map((g) => [g.x, g.z, g.table]), ...(D.roam || []).map(([x, z]) => [x, z, D.zoneAt(x, z)])];
  let pick = null;
  for (const [x, z, t] of spots) {
    const e = (t.enc || []).filter((q) => canLift(q[0])).sort((a, b) => DEX[b[0]].cr - DEX[a[0]].cr)[0];
    if (!e) continue;
    const d = Math.hypot(x - D.start.x, z - D.start.z);
    if (!pick || d < pick.d) pick = { area, x, z, id: e[0], lv: e[1], biome: t.biome, d };
  }
  return pick;
}

/** The errand the autopilot runs before it can follow objective o, or null. */
let hunting = null;
export function errand(o) {
  hunting = null;
  if (!o || !pilot() || !G.S || !G.campaign?.AREAS || !needsStrength(o)) return null;
  if (unmet()) return { area: GATE.area, x: GATE.at[0], z: GATE.at[1] };
  if (!owns('strength')) return teeth() || has('strength') ? WARDEN : TEETH;
  if (!lifter()) return (hunting = huntGround(G.campaign.AREAS, G.area?.id));
  return o.area === GATE.inside ? { area: GATE.area, x: GATE.at[0], z: GATE.at[1] } : null;
}

const BALLS = ['ultraball', 'greatball', 'pokeball'];
const ball = () => BALLS.find((k) => G.S.bag[k] && ITEMS[k]);

/** The autopilot meets a wild Pokémon in the grass and throws balls until it is caught. */
async function hunt(api, g) {
  const S = G.S;
  if (S.party.length >= 6) S.box.push(S.party.pop());
  G.dirty = true;
  const kept = stored(S);
  if (kept) { S.box.splice(S.box.indexOf(kept), 1); S.party.push(kept); G.refreshHud?.(); return; }
  if (!ball()) api.give('greatball', 10);
  const done = api.fight({ foes: [api.makeMon(g.id, g.lv, { shiny: false })], biome: g.biome });
  const B = G.battle;
  if (B) {
    const choose = B.chooseAction.bind(B);
    B.chooseAction = () => (ball() ? Promise.resolve({ item: ball() }) : choose());
  }
  await done;
}

export function gateStory(api) {
  if (!SITES[GATE.area]) return;
  live.errand = errand;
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

  for (const area of ['k_safari', 'victoryroad', 'victoryroad_2f', 'victoryroad_3f']) {
    api.trigger(area, (p) => {
      const g = hunting;
      return g && g.area === area && pilot() && Math.hypot(p.x - g.x, p.z - g.z) < 3 && !lifter() && (() => { hunting = null; return hunt(api, g); });
    });
  }
}
