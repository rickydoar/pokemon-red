import { AREAS } from '../registry.js';
import { LEGENDS, LEGACY, legendGone } from './state.js';

// The one rule for every legendary Pokémon: a single battle, after which it is gone for good. See README.md.

export { LEGENDS, legendFate, legendGone, legendCaught } from './state.js';

/** The confirmation shown before every legendary battle. */
export const legendPrompt = (name) => `This is your only chance to face ${name}. However the battle ends, ${name} will be gone for good. Begin?`;

const fateOf = (r) => (r === 'caught' ? 'caught' : r === true ? 'beaten' : r === 'run' ? 'fled' : 'lost');

/** Fires a scenery event and waits for it, never longer than `max` seconds. */
async function fx(api, name, max = 5) {
  if (!name) return;
  let r;
  try { r = api.event(name); } catch (e) { console.warn('legend event', name, e); }
  if (r && typeof r.then === 'function' && !api.clock.skip) await Promise.race([r.catch(() => {}), api.wait(max)]);
}

/**
 * Places a legendary Pokémon. s: { area, id, lv, at, moves, iv, biome, opts, scale, lift, r, solid,
 * wake, calm (scenery events), stir(), intro, once, farewell: { caught, beaten, fled, lost }, place: [id, subtitle] }.
 */
export function legend(api, s) {
  const { G } = api, { area, id, lv } = s, key = LEGENDS[id], { name, no } = api.DEX[id];
  const moves = typeof s.moves === 'string' ? s.moves.split(' ') : s.moves;
  const save = () => G.save?.();

  if (s.place) {
    const p = AREAS[area]?.places.find((q) => q.id === s.place[0]);
    if (p) { const sub = p.sub; Object.defineProperty(p, 'sub', { get: () => (legendGone(id) ? s.place[1] : sub), enumerable: true, configurable: true }); }
  }

  async function battle() {
    const f = G.S.flags, keys = [key, ...(LEGACY[id] || [])], was = keys.map((k) => f[k]);
    for (const k of keys) delete f[k];
    // Spent from the moment the battle starts, so closing the game mid-battle gives no second try.
    f[key] = 'met'; save();
    // Clear the spot while the screen is still dark, before the world fades back in.
    const after = G.afterBattle, dex = G.logDex;
    // The Pokédex entry waits for input inside the battle, so keep the catch before it opens.
    if (dex) G.logDex = (m, ...a) => { if (m?.id === id) { f[key] = 'caught'; save(); } return dex(m, ...a); };
    G.afterBattle = (...a) => {
      G.afterBattle = after; G.refreshNpcs?.();
      if (G.S.party.some((m) => m.hp > 0)) save(); // on a loss, G.fight saves once the player is back at a Center
      return after?.(...a);
    };
    try {
      return await api.wild(id, lv, { biome: s.biome, opts: s.opts, mon: { iv: s.iv ?? 28, moves } });
    } catch (e) {
      keys.forEach((k, i) => { if (was[i] === undefined) delete f[k]; else f[k] = was[i]; });
      save(); G.refreshNpcs?.();
      throw e;
    } finally { G.afterBattle = after; if (dex) G.logDex = dex; }
  }

  return api.mon(area, key, id, s.at, {
    r: s.r ?? 4, solid: s.solid ?? 1, scale: s.scale, lift: s.lift, when: () => !legendGone(id),
    talk: async () => {
      if (legendGone(id)) return;
      api.cry(no);
      api.live(key)?.c?.play?.('taunt');
      s.stir?.();
      await fx(api, s.wake);
      if (!s.once || !api.flag(key + '_met')) { await api.say('', s.intro); if (s.once) api.setFlag(key + '_met'); }
      if (!await api.ask('', legendPrompt(name))) return;
      const fate = fateOf(await battle());
      api.mark(key, fate); save();
      if (G.area?.id === area) await fx(api, s.calm);
      await api.say('', s.farewell[fate]);
    },
  });
}
