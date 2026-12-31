import { G, flag, setFlag, give, count, addMon, makeMon, rivalStarter } from '../state.js';
import { DEX, ITEMS, BADGES, healMon } from '../data.js';
import { say, ask, choose, toast, banner, fade } from '../ui.js';
import { sfx, cry, music } from '../audio.js';
import { wait, anim, clock, ease } from '../core.js';
import { AREAS } from './registry.js';
import { STEPS, CENTERS } from './world.js';
import { STORY, GOALS } from './chapters/index.js';
import { route, portalOpen, held } from './route.js';
import { playEnding } from './ui/ending.js';
import { noteSpot } from './build/land/people.js';
import { live as hmLive } from './hm/common.js';

// Story runtime for the later campaign. Chapters register their people and events through `api`.

const LINE = { charmander: ['charmander', 'charmeleon', 'charizard'], squirtle: ['squirtle', 'wartortle', 'blastoise'], bulbasaur: ['bulbasaur', 'ivysaur', 'venusaur'] };
const triggers = {}, enters = {}, gates = {};
let K = null;

const where = () => G.zone?.name || G.area?.name || 'Kanto';
const pos = (p) => (Array.isArray(p) ? { x: p[0], z: p[1], yaw: p[2] || 0 } : p);

export const api = {
  G, DEX, ITEMS, say, ask, choose, toast, banner, fade, flag, setFlag, give, count, sfx, cry, music, wait, anim, clock, ease, makeMon, held,
  /** Sets a flag, saves soon and refreshes who is present. */
  mark(k, v = 1) { setFlag(k, v); G.dirty = true; G.refreshNpcs?.(); G.campaign?.sync(); },
  heal() { sfx('heal'); G.S.party.forEach(healMon); G.refreshHud(); },
  get badges() { return G.S.badges.length; },
  get auto() { return !!(G.autoDialog || G.auto); },
  item: (id, n = 1) => K.gotItem(id, n),
  async giveMon(id, lv, o = {}) {
    sfx('catch'); const b = addMon(makeMon(id, lv, { iv: 24, met: where(), ...o })); G.refreshHud();
    await G.celebrate?.('mon', id); await say('', `${G.S.name} received ${DEX[id].name}!${b ? ` ${DEX[id].name} was sent to the PC.` : ''}`);
    await G.logDex?.();
  },
  /** A species from the rare-Pokémon set when it is installed, else `fallback`. */
  or: (id, fallback) => (DEX[id] ? id : fallback),
  /** The rival's starter at a stage: 1 middle, 2 final. */
  rivalMon: (stage = 2) => (LINE[rivalStarter()] || LINE.charmander)[stage],
  /** The starter weak to the player's, as the rival's coverage pick. */
  rivalPick: (table) => table[rivalStarter()] || table.charmander,

  npc(area, id, name, look, at, o = {}) { const p = pos(at); noteSpot(area, p.x, p.z); return K.npc(area, id, name, look, p.x, p.z, { yaw: p.yaw || 0, ...o }); },
  talker(area, id, name, look, at, lines, o = {}) { return api.npc(area, id, name, look, at, { ...o, talk: () => say(name, typeof lines === 'function' ? lines() : lines) }); },
  /** An invisible point the player can inspect. */
  spot(area, id, label, at, talk, o = {}) { return api.npc(area, id, label, null, at, { prop: 'none', r: 2.6, label, talk, ...o }); },
  /** A Pokémon standing in the world. */
  mon(area, id, species, at, o = {}) { return api.npc(area, id, o.name || DEX[species].name, null, at, { prop: 'mon', mon: species, ground: true, r: 3, label: 'Approach ' + (o.name || DEX[species].name), ...o }); },
  /** A visible pickup. */
  pickup(area, id, at, item, n = 1, o = {}) { return api.npc(area, id, 'Item', null, at, { prop: 'item', item, r: 2.4, when: () => !flag(id), ...o, talk: async () => { setFlag(id); G.refreshNpcs(); await api.item(item, n); await o.then?.(); } }); },
  sign(area, id, at, title, text, yaw = 0) { return api.npc(area, id, 'Sign', null, at, { prop: 'sign', text: title, yaw, talk: () => say('', text) }); },

  /**
   * A trainer. o: must (unavoidable within `must` metres, default 6), gone (leaves after losing),
   * turn, sight, smart, prize, biome, when, then, boss.
   */
  trainer(area, id, name, look, at, team, pre, post, after, o = {}) {
    const { must, gone, ...rest } = o, p = pos(at); noteSpot(area, p.x, p.z);
    const opts = { ...rest };
    if (must) opts.guard = true;
    if (gone) { const w = o.when; opts.when = () => !flag('t_' + id) && (!w || w()); }
    const n = K.trainer(area, id, name, look, p, team, pre, post, after || post, opts);
    if (must) { const r = must === true ? 6 : must; api.trigger(area, (q) => Math.hypot(q.x - p.x, q.z - p.z) < r && !flag('t_' + id) && (!n.when || n.when()) && (() => G.engage(id))); }
    return n;
  },
  /** A Rocket grunt who leaves once beaten. */
  grunt(area, id, at, team, pre, post, o = {}) { return api.trainer(area, id, o.name || 'Rocket Grunt', o.look || 'rocket', at, team, pre, post, post, { gone: true, ...o }); },

  /** Starts a battle. Resolves true on a win, 'caught' or 'run' for wild ones, false on a loss. */
  fight: (o) => G.fight(o),
  rival(team, o = {}) { return G.fight({ team, trainer: { name: G.S.rival, look: 'blue', smart: 0.65, boss: true, surge: true, prize: team[team.length - 1][1] * 100, ...o.tr }, biome: o.biome, noWhiteout: o.noWhiteout }); },
  /** A one-off wild battle. Never shiny, so it matches the model standing in the world. */
  wild(id, lv, o = {}) { return G.fight({ foes: [makeMon(id, lv, { iv: 24, shiny: false, ...o.mon })], biome: o.biome, ...o.opts }); },

  /**
   * A gym leader. spec: { area, id (flag and look), name, at, team, biome, badge, tm, intro, win, after, gift, when, smart, look }.
   */
  leader(s) {
    const look = s.look || s.id, lv = Math.max(...s.team.map((t) => t[1]));
    return api.npc(s.area, s.id, s.name, look, s.at, { r: 3.2, when: s.when, talk: async () => {
      if (flag(s.id)) return say(s.name, s.after);
      if (s.before && (await s.before()) === false) return;
      await say(s.name, s.intro);
      if (!await G.fight({ team: s.team, trainer: { name: 'Leader ' + s.name, look, smart: s.smart ?? 0.7, boss: true, surge: true, prize: lv * 150, leader: true, badge: s.badge }, biome: s.biome })) return;
      setFlag(s.id); if (!G.S.badges.includes(s.badge)) G.S.badges.push(s.badge);
      await say(s.name, s.win);
      await K.gotBadge(s.badge, BADGES.find((b) => b[0] === s.badge)[1].replace(' Badge', ''));
      if (s.tm) await api.item(s.tm);
      for (const g of s.gift || []) await api.item(...g);
      api.mark(s.id);
      await s.then?.();
    } });
  },
  /** A boss who must be beaten once. spec: { area, id, flag, name, title, look, at, team, biome, intro, win, after, tr, when, then, must }. */
  boss(s) {
    const k = s.flag || s.id, p = pos(s.at);
    const run = async () => {
      if (flag(k)) return s.after && say(s.name, s.after);
      await say(s.name, s.intro);
      const team = typeof s.team === 'function' ? s.team() : s.team;
      if (!await G.fight({ team, trainer: { name: s.title || s.name, look: s.look, smart: 0.75, boss: true, surge: true, prize: Math.max(...team.map((t) => t[1])) * 120, ...s.tr }, biome: s.biome })) return;
      setFlag(k);
      await say(s.name, s.win); api.mark(k); await s.then?.();
    };
    const n = api.npc(s.area, s.id, s.name, s.look, s.at, { r: 3.2, when: s.when || (s.after ? undefined : () => !flag(k)), talk: run });
    if (s.must) { const r = s.must === true ? 7 : s.must; api.trigger(s.area, (q) => !flag(k) && Math.hypot(q.x - p.x, q.z - p.z) < r && (!n.when || n.when()) && run); }
    return n;
  },

  /** test(player) returns a handler to run, or a falsy value. */
  trigger(area, test) { (triggers[area] ||= []).push(test); },
  /** Runs once when the player comes within r of `at`. */
  once(area, key, at, r, fn, when) { const p = pos(at); api.trigger(area, (q) => !flag(key) && Math.hypot(q.x - p.x, q.z - p.z) < r && (!when || when()) && (async () => { if ((await fn()) !== false) api.mark(key); })); },
  /** fn(area) runs on arrival and may return a handler. */
  onEnter(area, fn) { (enters[area] ||= []).push(fn); },
  /** Guards one side of a link: fn() returns a refusal line, or nothing to let the player through. */
  gate(link, from, fn) { gates[link + '@' + from] = fn; },

  warp: (area, x, z, yaw) => G.warp(area, x, z, yaw),
  /** Moves the player within the current area, as a warp pad does. */
  async blink(x, z, yaw) { sfx('teleport'); G.warpFlash('#e8d8ff'); await wait(0.25); G.campaign.place(x, z, yaw); },
  event: (name, arg) => G.area?.onEvent?.(name, arg),
  live: (id) => G.npcs.find((n) => n.id === id),
  ending: () => playEnding(),
};

export function installCampaign(kit) {
  K = kit;
  for (const id of Object.values(CENTERS)) {
    const D = AREAS[id];
    api.npc(id, 'nurse', 'Nurse', 'nurse', [0, -4.3], { r: 3.6, talk: async () => { await say('Nurse', 'Welcome in! Let me take care of your team.'); sfx('heal'); G.area.onEvent?.('heal'); G.warpFlash('#ffd0e0'); G.S.party.forEach(healMon); G.refreshHud(); G.S.respawn = id; G.save(); await wait(0.8); await say('Nurse', 'All rested and ready. I saved your progress too. Safe travels!'); } });
    api.npc(id, 'pc', 'PC', null, [6, -4.4], { prop: 'none', r: 2.2, talk: () => G.openPC() });
    if (D.guest) api.talker(id, 'guest', D.guest[0], D.guest[1], [-4, 1.5, 0.8], D.guest[2]);
  }
  for (const D of Object.values(AREAS)) if (D.standard === 'mart') api.npc(D.id, 'clerk', 'Clerk', 'clerk', [-6, -1.5, Math.PI / 2], { r: 3.8, talk: async () => { await say('Clerk', 'Welcome! What can I get you?'); await G.openShop(); } });
  for (const f of STORY) f(api);
}

export function campaignTrigger(area, p) {
  const l = triggers[area]; if (!l || G.showcase) return null;
  for (const t of l) { const h = t(p); if (h) return h; }
  return null;
}
export function campaignEnter(A) {
  const hs = (enters[A.id] || []).map((f) => f(A)).filter(Boolean);
  return hs.length ? async () => { for (const h of hs) await h(); } : null;
}
/** Why a portal refuses passage, or null. */
export function refusal(p) {
  const g = gates[p.link + '@' + p.area], r = g && g();
  if (r) return r;
  return portalOpen(p) ? null : p.locked || 'The way is closed for now.';
}

export const currentStep = () => STEPS.find((s) => !flag(s.flag));
export function campaignObjective() {
  const s = currentStep();
  if (!s) return GOALS.after?.() || { t: 'Champion of Kanto! Fill the Pokédex', free: true, area: 'world', x: 0, z: 150 };
  const g = GOALS[s.flag], o = typeof g === 'function' ? g() : g;
  if (o) return { t: s.t, ...o };
  const D = Object.values(AREAS).find((d) => d.chapter === s.chapter);
  return { t: s.t, area: D.id, x: D.start.x, z: D.start.z };
}
/** undefined when the first chapter's own routing applies. */
export function campaignWaypoint(o, area, p) {
  if (!AREAS[o.area] && !AREAS[area.id]) return undefined;
  o = hmLive.errand?.(o) || o;
  const w = route(o, area, p);
  // areas split into islands may point at the warp pad that leads on
  return (w && area.camp?.via?.(w, p)) || w;
}
