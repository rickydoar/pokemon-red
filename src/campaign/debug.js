import { G, newState, addMon, give, makeMon } from '../state.js';
import { STEPS } from './world.js';
import { AREAS } from './registry.js';
import { GOALS } from './chapters/index.js';
import { teachAll } from './hm/known.js';

const FIRST = ['mom', 'oakmet', 'rival1', 'parcel', 'dex', 'rival22', 'brock', 'fossil', 'rival3', 'misty', 'nugget', 't_nbr', 't_c2', 't_c3', 't_c4', 't_nb0', 't_nb1', 't_nb2', 't_nb3', 't_nb4', 'bill', 'ending', 'v_v_center', 'v_p_center', 'v_m_center', 'v_c_center'];

/** A save standing just before story step `step` (a flag from STEPS, or 'after'). `o.hms` teaches the party every HM held, Flash included. */
export function debugStage(step = 'cut', o = {}) {
  const S = (G.S = newState()); S.starter = o.starter || 'charmander'; S.money = 20000; S.badges = ['boulder', 'cascade']; S.time = 3600;
  for (const f of FIRST) S.flags[f] = 1;
  give('ticket'); give('ultraball', 20); give('hyperpotion', 10);
  let lv = 60;
  for (const s of STEPS) {
    if (s.flag === step) { lv = s.lv; break; }
    S.flags[s.flag] = 1; for (const i of s.items || []) give(i); if (s.badge) S.badges.push(s.badge);
  }
  Object.assign(S.flags, o.flags || {});
  for (const [id, l, moves] of o.party || [['charizard', lv + 2], ['blastoise', lv], ['venusaur', lv]]) addMon(makeMon(id, l, { shiny: false, iv: 24, moves }));
  if (o.hms) { if (!S.bag.hm_flash) give('hm_flash'); teachAll(S); }
  const g = GOALS[step], goal = (typeof g === 'function' ? g() : g) || { area: 'k_route5' };
  S.area = o.area || goal.area; S.respawn = 'c_center';
  const D = AREAS[S.area];
  S.pos = o.x !== undefined ? { x: o.x, z: o.z } : D ? { ...D.start } : { x: 292, z: -200 };
  if (D && o.x === undefined) S.yaw = (D.yaw ?? Math.PI) + Math.PI;
  return S;
}
