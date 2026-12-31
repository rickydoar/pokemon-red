import { G, flag, setFlag, give, count, addMon, makeMon } from '../state.js';
import { DEX, ITEMS, healMon } from '../data.js';
import { say, ask, choose, toast } from '../ui.js';
import { sfx, cry } from '../audio.js';
import { wait } from '../core.js';
import { FINDS, FOLK, trailAt } from './trails.js';
import { spotOf } from './spots.js';
import { fixedShiny } from '../shiny/odds.js';

// Turns the finds and folk of ./areas into NPCs. Called once from src/story.js.

export const findFlag = (id) => 'x_' + id;
const where = () => G.area?.camp ? G.zone?.name || G.area.name : (G.area?.cave ? 'Mt. Moon' : trailAt(G.player.x, G.player.z).t?.name || G.zone?.name || 'Kanto');

export function addExploration({ npc, trainer, gotItem }) {
  const api = {
    G, say, ask, choose, toast, gotItem, flag, setFlag, give, count, sfx, wait, makeMon,
    heal() { sfx('heal'); G.S.party.forEach(healMon); G.refreshHud(); },
    battle: (o) => G.fight(o),
    async giveMon(id, lv, o = {}) {
      sfx('catch'); const b = addMon(makeMon(id, lv, { iv: 20, met: where(), ...o })); G.refreshHud();
      await G.celebrate?.('mon', id); await say('', `You got ${/^[AEIOU]/.test(DEX[id].name) ? 'an' : 'a'} ${DEX[id].name}!${b ? ' It was sent to the PC.' : ''}`);
      await G.logDex?.();
    },
  };
  const open = (o) => !G.showcase && (!o.needs || flag(o.needs)) && (!o.until || !flag(o.until));

  for (const f of FINDS) {
    if (!ITEMS[f.item]) { console.warn('unknown item', f.id, f.item); continue; }
    const k = findFlag(f.id), n = f.n || 1;
    if (!f.hide) {
      npc(f.area, k, 'Item', null, f.at[0], f.at[1], { prop: 'item', item: f.item, r: 2.4, when: () => open(f) && !flag(k), talk: async () => { setFlag(k); G.refreshNpcs(); await gotItem(f.item, n); } });
      continue;
    }
    const d = npc(f.area, k, 'Hidden item', null, f.at[0], f.at[1], {
      prop: 'find', find: f, yaw: f.yaw ?? 0, r: f.r || spotOf(f.hide).r, label: spotOf(f.hide).label, when: () => open(f),
      talk: async () => {
        if (flag(k)) return;
        const shown = G.explore?.search(d);
        await say('', f.text || spotOf(f.hide).line);
        await shown;
        setFlag(k); G.dirty = true;
        await G.explore?.reveal(d);
        await gotItem(f.item, n);
      },
    });
  }

  for (const f of FOLK) {
    const [x, z] = f.at, id = 'x_' + f.id, k = 'xg_' + f.id;
    const o = { yaw: f.yaw ?? 0, when: () => open(f) && (!f.when || f.when(api)) };
    if (f.r) o.r = f.r;
    if (f.label) o.label = f.label;
    const biome = f.biome || (f.area === 'cave' ? 'cave' : undefined);
    if (f.sign) { npc(f.area, id, 'Sign', null, x, z, { prop: 'sign', text: f.sign, yaw: o.yaw, talk: () => (f.script ? f.script(api, f) : say('', f.text)) }); continue; }
    if (f.team) {
      trainer(f.area, id, f.name, f.look, { x, z, yaw: o.yaw }, f.team, f.pre, f.post, f.after || f.post, {
        when: o.when, biome, ...(f.sight != null && { sight: f.sight }), ...(f.money && { prize: f.money }), ...(f.heal && { heal: 1 }), ...(f.smart != null && { smart: f.smart }), ...f.opts,
        then: async () => { if (f.gift) await gotItem(...f.gift); await f.then?.(api, f); },
      });
      continue;
    }
    if (f.wild) {
      const [sp, lv] = f.wild, name = DEX[sp].name;
      const n = npc(f.area, id, name, null, x, z, {
        ...o, prop: 'mon', mon: sp, ground: true, r: f.r || 3, label: f.label || 'Approach ' + name, when: () => o.when() && !flag(k),
        talk: async () => {
          cry(DEX[sp].no);
          if (!await ask('', `${f.text || `A wild ${name} is resting here.`} Approach it?`)) return;
          const r = await G.fight({ foes: [makeMon(sp, lv, { iv: 24, shiny: fixedShiny(G.S, id), ...f.opts })], biome });
          if (r === true || r === 'caught') { setFlag(k); G.refreshNpcs(); if (f.after) await say('', f.after); }
        },
      });
      Object.defineProperty(n, 'shiny', { enumerable: true, get: () => f.opts?.shiny ?? fixedShiny(G.S, id) });
      continue;
    }
    const look = f.mon ? { prop: 'mon', mon: f.mon, ground: true, label: f.label || 'Talk to ' + f.name } : f.spot ? { prop: 'none', label: f.label || 'Inspect ' + f.name } : {};
    npc(f.area, id, f.name, f.look || null, x, z, {
      ...o, ...look, ...(f.wander && { wander: f.wander }),
      talk: async () => {
        if (f.mon) cry(DEX[f.mon].no);
        if (f.script) return f.script(api, f);
        const who = f.mon || f.spot ? '' : f.name;
        if (flag(k) && f.after) return say(who, f.after);
        await say(who, f.lines || f.text);
        if (f.heal) { api.heal(); await say('', 'Your Pokémon feel refreshed!'); }
        if ((f.gift || f.giftMon) && !flag(k)) {
          setFlag(k); G.dirty = true;
          if (f.giftLine) await say(who, f.giftLine);
          if (f.gift) await gotItem(...f.gift);
          if (f.giftMon) await api.giveMon(...f.giftMon);
        }
      },
    });
  }
}
