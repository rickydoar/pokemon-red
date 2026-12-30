import { F, num } from '../layout/common.js';

export const coins = () => num(F.coins);

export function addCoins(api, n) {
  api.setFlag(F.coins, Math.max(0, coins() + n)); api.G.dirty = true;
  if (n > 0) { api.sfx('coin'); api.toast(`+${n} prize coins (${coins()} total)`); }
}

/** A loose pile of prize coins. */
export function coinPile(api, area, tag, i, at, n, line) {
  const k = F.coin + tag + i;
  api.spot(area, k, 'Pick up coins', at, async () => {
    api.mark(k);
    await api.say('', line);
    addCoins(api, n);
    await api.say('', `You found ${n} prize coins! The Game Corner trades them for prizes.`);
  }, { when: () => !api.flag(k), r: 2.4 });
}

/** Plays a gesture on a live NPC. */
export const act = (api, id, name) => api.live(id)?.h?.play?.(name);

/** Hands over a key item unless it is already held. */
export async function keyItem(api, id) { if (!api.count(id)) await api.item(id); }

/** Sells from a short list through the choice menu. list: [[item, price, n?]] */
export async function counter(api, who, greet, list) {
  let text = greet;
  for (;;) {
    const S = api.G.S;
    const opts = list.map(([id, price, n = 1]) => {
      const it = api.ITEMS[id], owned = it.key && api.count(id);
      return { label: `${n > 1 ? n + '× ' : ''}${it.name} · ${owned ? 'owned' : '₽' + price}`, value: [id, price, n], off: !!owned || S.money < price };
    });
    const pick = await api.choose(who, `${text} (You have ₽${S.money}.)`, [...opts, { label: 'No thanks', value: null }], { back: null });
    if (!pick) return;
    const [id, price, n] = pick;
    if (S.money < price) return;
    S.money -= price; api.sfx('coin'); api.G.dirty = true; api.G.refreshHud();
    await api.item(id, n);
    if (api.auto) return;
    text = 'Anything else?';
  }
}
