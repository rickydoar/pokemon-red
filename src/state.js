import { makeMon, calcStats, fixMoves } from './data.js';
import { frozen } from './missingno/frozen.js';

// Shared runtime hub. Modules read the current game through G.
export const G = { S: null, mode: 'boot', busy: false, auto: null, areas: {} };

const KEY = 'pokemon-red-3d-save-v1';

export function newState(name = 'Red', rival = 'Blue') {
  return { v: 1, name, rival, money: 1500, party: [], box: [], bag: { potion: 3 }, flags: {}, badges: [], dex: {}, area: 'home', pos: null, yaw: Math.PI,
    respawn: 'home', surge: 30, repel: 0, starter: null, time: 0, stats: { wins: 0, caught: 0, losses: 0 } };
}
export const rivalStarter = () => ({ bulbasaur: 'charmander', charmander: 'squirtle', squirtle: 'bulbasaur' }[G.S.starter] || 'charmander');
export const count = (id) => G.S.bag[id] || 0;
export function give(id, n = 1) { if (frozen(G.S, id)) return; const v = count(id) + n; if (v <= 0) delete G.S.bag[id]; else G.S.bag[id] = v; }
export const see = (id) => { if (!G.S.dex[id]) G.S.dex[id] = 1; };
// returns true when the mon went to the box
export function addMon(m) {
  G.fresh = G.S.dex[m.id] !== 2 ? m : null; // a first-time species, for G.logDex()
  G.S.dex[m.id] = 2;
  if (G.S.party.length < 6) { G.S.party.push(m); return false; }
  G.S.box.push(m); return true;
}
export const lead = () => G.S.party.find((m) => m.hp > 0);
export const flag = (k) => !!G.S.flags[k];
export const setFlag = (k, v = 1) => { G.S.flags[k] = v; };

export function saveGame() {
  if (!G.S || G.showcase) return false;
  try { if (G.player && G.area) { G.S.area = G.area.id; G.S.pos = { x: G.player.x, z: G.player.z }; G.S.yaw = G.cam.yaw; } localStorage.setItem(KEY, JSON.stringify(G.S)); return true; } catch { return false; }
}
export function loadGame() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)); if (!s || s.v !== 1) return null;
    for (const m of [...s.party, ...s.box]) { m.stats = calcStats(m); m.shiny = !!m.shiny; fixMoves(m); }
    return { ...newState(), ...s };
  } catch { return null; }
}
export { makeMon };
