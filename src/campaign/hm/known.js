import { G } from '../../state.js';
import { DEX, MOVES, nameOf, mkMove } from '../../data.js';
import { canLearn } from '../../compat.js';
import { HM_MOVES } from '../data/hm-compat.js';
import { attackValue, statusValue } from '../data/moveset.js';
import { HMS, owns } from './common.js';

// Who may use an HM in the world: only a party member that knows the move. Safe in Node.

export const knows = (m, hm) => !!m?.moves?.some((q) => q.id === hm);
export const canTake = (id, hm) => !!DEX[id] && canLearn(id, hm);
const team = (list) => (list || []).filter((m) => DEX[m.id]);

/** The party member that performs `hm`: one that knows it, conscious before fainted. Null when nobody does. */
export function userOf(hm, S = G.S) {
  const able = team(S?.party).filter((m) => knows(m, hm));
  return able.find((m) => m.hp > 0) || able[0] || null;
}
/** Whether `hm` can be used now. The HM itself must be held too, so a move learned by level skips no part of the story. */
export const canUseHM = (hm, S = G.S) => !!S?.bag[HMS[hm].item] && !!userOf(hm, S);

/** A party member that could be taught `hm`. */
export const pupil = (hm, S = G.S) => { const l = team(S?.party).filter((m) => !knows(m, hm) && canTake(m.id, hm)); return l.find((m) => m.hp > 0) || l[0] || null; };
/** A Pokémon in PC storage that knows `hm`, else one that could learn it. */
export const storedFor = (hm, S = G.S) => { const l = team(S?.box); return l.find((m) => knows(m, hm)) || l.find((m) => canTake(m.id, hm)) || null; };

/** Where to catch a Pokémon that can learn `hm`, near the given area. */
export function habitatOf(hm, area = G.area?.id || '') {
  const road = /^victoryroad/.test(area);
  switch (hm) {
    case 'cut':
      if (area === 'k_route2e' || area === 'r2_gatehouse' || area === 'diglett') return { short: "Catch a Diglett in Diglett's Cave", long: "Wild Diglett in Diglett's Cave can learn Cut." };
      if (area === 'cel_gym' || area === 'k_celadon' || area === 'k_cycling') return { short: 'Catch a Meowth on Route 7', long: 'Wild Meowth on Route 7, east of Celadon City, can learn Cut.' };
      if (area === 'k_safari') return { short: 'Catch a Parasect in the Safari Zone', long: 'Wild Parasect in the Safari Zone can learn Cut.' };
      if (area === 'k_route9') return { short: 'Catch a Raticate on Route 9', long: 'Wild Raticate on Route 9 can learn Cut.' };
      return { short: 'Catch a Sandshrew on Route 11', long: 'Wild Sandshrew on Route 11, east of Vermilion City, can learn Cut.' };
    case 'flash':
      if (area === 'k_route2e' || area === 'r2_gatehouse') return { short: 'Catch an Oddish on Route 2 East', long: 'Wild Oddish and Meowth in the grass of Route 2 East can learn Flash.' };
      return { short: 'Catch a Voltorb on Route 10', long: 'Wild Voltorb and Magnemite on Route 10, outside Rock Tunnel, can learn Flash.' };
    case 'fly':
      if (area === 'k_cycling') return { short: 'Catch a Fearow on Route 16', long: 'Wild Fearow in the grass of Route 16 and Cycling Road can learn Fly.' };
      if (area === 'k_indigo' || area === 'k_route23') return { short: 'Catch a Fearow on Route 23', long: 'Wild Fearow on Route 23 can learn Fly.' };
      return { short: 'Catch a Fearow in the Safari Zone', long: 'Wild Fearow in the eastern range of the Safari Zone can learn Fly.' };
    case 'surf':
      if (/^ceruleancave/.test(area)) return { short: 'Catch a Golduck in Cerulean Cave', long: 'Wild Golduck here in Cerulean Cave can learn Surf.' };
      return { short: 'Catch a Golduck in the Safari Zone', long: 'Wild Golduck in the western range of the Safari Zone can learn Surf.' };
    default:
      if (road) return { short: 'Catch a Machoke or Graveler here in Victory Road', long: 'Wild Machoke and Graveler live right here in Victory Road and can learn Strength.' };
      if (area === 'k_route23') return { short: 'Catch a Primeape on Route 23', long: 'Wild Primeape in the grass along Route 23 can learn Strength.' };
      return { short: 'Catch a Rhyhorn in the Safari Zone', long: 'Wild Rhyhorn in the tall grass of the Safari Zone, north of Fuchsia City, can learn Strength.' };
  }
}

/** How the player can get a party member that knows `hm`. */
export function remedy(hm, area) {
  const name = HMS[hm].name, p = pupil(hm);
  if (p) return `Teach it to ${nameOf(p)} with the ${name} HM in your bag.`;
  const m = storedFor(hm);
  if (m) return knows(m, hm) ? `${nameOf(m)} in your PC knows it. Take ${nameOf(m)} into your party.` : `${nameOf(m)} in your PC can learn it. Take ${nameOf(m)} into your party and teach it.`;
  return habitatOf(hm, area).long;
}
/** The refusal shown when nobody in the party knows `hm`. */
export const refusalFor = (hm, area) => `None of your Pokémon know ${HMS[hm].name}. ${remedy(hm, area)}`;

/** A short line for the objective while the HM is held and nobody knows its move. */
export function lacking(hm, area) {
  if (!owns(hm) || userOf(hm)) return '';
  const name = HMS[hm].name, p = pupil(hm);
  if (p) return `Teach ${name} to ${nameOf(p)} from your bag`;
  const m = storedFor(hm);
  return m ? `Take ${nameOf(m)} from the PC to use ${name}` : `${habitatOf(hm, area).short} to learn ${name}`;
}

// ---------- the autopilot ----------
/** Scripted play teaches itself what it needs. Players always teach from the bag. */
export const scripted = () => !!(G.autoDialog || G.auto);

const worth = (d, id) => (HM_MOVES.includes(id) ? Infinity : MOVES[id].pow ? attackValue(d, MOVES[id]) : statusValue(d, MOVES[id]));
const weakest = (m) => m.moves.reduce((w, q, i) => (worth(DEX[m.id], q.id) < worth(DEX[m.id], m.moves[w].id) ? i : w), 0);
const cost = (m) => (m.moves.length < 4 ? 0 : worth(DEX[m.id], m.moves[weakest(m)].id));

/** Teaches `hm` to the party member that gives up the least for it. Returns that Pokémon or null. */
export function teachHM(hm, S = G.S) {
  if (!S?.bag[HMS[hm].item]) return null;
  const had = userOf(hm, S); if (had) return had;
  const m = team(S.party).filter((q) => canTake(q.id, hm) && cost(q) < Infinity).sort((a, b) => cost(a) - cost(b))[0];
  if (!m) return null;
  if (m.moves.length < 4) m.moves.push(mkMove(hm)); else m.moves[weakest(m)] = mkMove(hm);
  G.dirty = true;
  return m;
}
export const teachAll = (S = G.S) => { for (const hm of HM_MOVES) teachHM(hm, S); };

/** The performer of `hm`, teaching it first under scripted play. */
export const ready = (hm) => (canUseHM(hm) ? userOf(hm) : scripted() ? teachHM(hm) : null);

/** True when `hm` can be used. Otherwise says why in the text box. Expects the HM to be held. */
export async function mayUse(api, hm, who = '') {
  if (ready(hm)) return true;
  await api.say(who, refusalFor(hm, api.G.area?.id));
  return false;
}
