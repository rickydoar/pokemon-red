import { G } from '../../state.js';
import { DEX, ITEMS } from '../../data.js';
import { AREA_INFO } from '../world.js';
import { SITES } from './layout.js';
import { has, owns, isLit, flagOf } from './common.js';
import { bar } from './regions.js';
import { farSide } from './rescue.js';
import { canTake, teachHM, storedFor } from './known.js';
import { MEADOW, GATEHOUSE, TREE, SPOTS } from './earn/layout.js';
import { NEED, registered, flashGoal } from './earn/flash.js';
import { ROAD, flyGoal, treeAhead } from './earn/fly.js';
import { AT as SHIP } from '../chapters/vermilion/layout/ssanne.js';

// Errands the autopilot runs to get a party member that knows an HM. Safe in Node.

export const pilot = () => !!(G.autoDialog || G.auto) && !!G.autoBattle;

// Where the autopilot hunts for each HM: [area, species it looks for].
const GROUNDS = {
  cut: [['k_vermilion', 'sandshrew']],
  flash: [['k_route9', 'voltorb']],
  fly: [['k_safari', 'fearow']],
  surf: [['k_safari', 'golduck']],
  strength: [['k_safari', null]],
};
const LOCAL = { strength: /^victoryroad/, surf: /^ceruleancave_2f$/ };
const HUNTING = [MEADOW, ROAD, 'k_vermilion', 'k_celadon', 'k_route9', 'k_safari', 'victoryroad', 'victoryroad_2f', 'victoryroad_3f', 'ceruleancave_2f'];

/** Where the autopilot goes to catch a helper for `hm`: { area, x, z, id, lv, hm }. */
export function groundFor(AREAS, here, hm = 'strength') {
  const local = LOCAL[hm]?.test(here || '');
  const meadow = here === MEADOW || here === GATEHOUSE;
  const [area, want] = local ? [here, null] : meadow && (hm === 'cut' || hm === 'flash') ? [MEADOW, 'oddish'] : hm === 'fly' && here === ROAD ? [ROAD, 'fearow']
    : hm === 'cut' && /^cel|^k_celadon|^k_cycling/.test(here || '') ? ['k_celadon', 'meowth'] : GROUNDS[hm][0];
  const D = AREAS[area]; if (!D) return null;
  const spots = [...D.patches.filter((g) => g.table).map((g) => [g.x, g.z, g.table]), ...(D.roam || []).map(([x, z]) => [x, z, D.zoneAt(x, z)])];
  // on Route 10 the grass nearest the tunnel mouth
  const from = hm === 'flash' && D.portals.tunnel_n ? D.portals.tunnel_n : D.start;
  let pick = null;
  for (const [x, z, t] of spots) {
    const e = (t.enc || []).filter((q) => canTake(q[0], hm) && (!want || q[0] === want)).sort((a, b) => DEX[b[0]].cr - DEX[a[0]].cr)[0];
    if (!e) continue;
    const d = Math.hypot(x - from.x, z - from.z);
    if (!pick || d < pick.d) pick = { area, x, z, id: e[0], lv: e[1], biome: t.biome, d, hm };
  }
  return pick;
}

let hunting = null;
export const stopHunt = () => { hunting = null; };

/** Null once a party member knows `hm`, teaching it if needed. Otherwise where to catch one. */
export function fetchUser(hm) {
  if (teachHM(hm)) return null;
  return (hunting = groundFor(G.campaign.AREAS, G.area?.id, hm));
}

const across = (id) => AREA_INFO[id]?.chapter === 'cinnabar';

/** The HM other than Strength that the way to objective o still needs, or null. */
function needed(o) {
  const here = G.area?.id || '', to = o.area;
  if (to === 'k_vermilion' && !has('b_verm_tree') && has('cut') && !has('surge')) return 'cut';
  if (to === GATEHOUSE && !has('b_' + TREE)) return 'cut';
  if (to === ROAD && o.z < -119 && treeAhead()) return 'cut';
  if (to === 'cel_gym' && !has('b_cel_cut')) return 'cut';
  if (to === 'k_lavender' && (here === 'rocktunnel' || (here === 'k_route9' && has('lav_mouth'))) && !has('hmc_tunnelseal') && !has('lavender') && !isLit('rocktunnel')) return 'flash';
  if (to === 'k_safari' && !has(flagOf('rift')) && !has(flagOf('marshgate'))) {
    const S = SITES.k_safari, gap = S?.gaps[0], g = S?.gates[0];
    // only the far side of Riven Gorge needs Fly
    const far = gap && farSide(G.campaign.AREAS.k_safari, gap, g && bar(g.at, g.yaw, g.hw));
    if (far && far(o.x, o.z) && !(here === 'k_safari' && G.player && far(G.player.x, G.player.z))) return 'fly';
  }
  if (across(to) && !across(here)) return 'surf';
  if (here === 'ceruleancave_2f' && (to === 'ceruleancave' || to === here)) return 'surf';
  return null;
}

/** A species the Pokédex lacks, to catch in the meadow outside the gatehouse. */
function newSpecies() {
  const D = G.campaign.AREAS[MEADOW];
  const e = D.enc.filter(([id]) => G.S.dex[id] !== 2).sort((a, b) => DEX[b[0]].cr - DEX[a[0]].cr)[0];
  if (e) return (hunting = { area: MEADOW, x: SPOTS.grass[0], z: SPOTS.grass[1], id: e[0], lv: e[1], biome: D.biome, dex: true });
  // every kind here is known already: look further afield
  for (const A of Object.values(G.campaign.AREAS)) {
    const q = A.patches.flatMap((g) => g.table?.enc || []).sort((a, b) => DEX[b[0]].cr - DEX[a[0]].cr).find(([id]) => G.S.dex[id] !== 2);
    if (q) return (hunting = { area: MEADOW, x: SPOTS.grass[0], z: SPOTS.grass[1], id: q[0], lv: 15, biome: D.biome, dex: true });
  }
  return null;
}

/** Where the autopilot goes to earn `hm` from its giver. */
function earn(hm) {
  if (hm === 'flash') return registered() < NEED ? newSpecies() : has('b_' + TREE) ? flashGoal() : hmErrand(flashGoal()) || flashGoal();
  if (hm === 'fly') { const g = flyGoal(); return (treeAhead() && hmErrand(g)) || g; }
  if (hm === 'cut') { const [x, z] = has('verm_rival') || has('cut') ? SHIP.captain : SHIP.rival; return { area: 'ssanne', x, z }; }
  const [x, z] = G.campaign.AREAS.k_safari.at.keeper, g = { area: 'k_safari', x, z };
  return hmErrand(g) || g;
}

/** An errand for the HM objective o needs, or null. */
export function hmErrand(o) {
  if ((o.area === GATEHOUSE || o.area === MEADOW) && !owns('flash') && registered() < NEED) return newSpecies();
  const hm = needed(o);
  if (!hm) return null;
  return owns(hm) ? fetchUser(hm) : earn(hm);
}

const BALLS = ['ultraball', 'greatball', 'pokeball'];
const ball = () => BALLS.find((k) => G.S.bag[k] && ITEMS[k]);

/** The autopilot meets a wild Pokémon in the grass and throws balls until it is caught. */
async function hunt(api, g) {
  const S = G.S;
  if (S.party.length >= 6 && !g.dex) {
    // keep whoever carries another HM
    let i = S.party.length - 1;
    while (i > 0 && S.party[i].moves.some((q) => GROUNDS[q.id])) i--;
    S.box.push(...S.party.splice(i, 1));
  }
  G.dirty = true;
  const kept = !g.dex && storedFor(g.hm, S);
  if (kept) { S.box.splice(S.box.indexOf(kept), 1); S.party.push(kept); G.refreshHud?.(); teachHM(g.hm); return; }
  if (!ball()) api.give('greatball', 10);
  const done = api.fight({ foes: [api.makeMon(g.id, g.lv, { shiny: false })], biome: g.biome });
  const B = G.battle;
  if (B) {
    const choose = B.chooseAction.bind(B);
    B.chooseAction = () => (ball() ? Promise.resolve({ item: ball() }) : choose());
  }
  await done;
  if (!g.dex) teachHM(g.hm);
}

export function pilotStory(api) {
  for (const area of HUNTING) {
    api.trigger(area, (p) => {
      const g = hunting;
      return g && g.area === area && pilot() && Math.hypot(p.x - g.x, p.z - g.z) < 3 && (g.dex ? G.S.dex[g.id] !== 2 : !G.S.party.some((m) => canTake(m.id, g.hm))) && (() => { hunting = null; return hunt(api, g); });
    });
  }
}
