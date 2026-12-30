// Helpers shared by the chapter's story scripts.

/** Browser-only services, filled in by scene/common.js. */
export const live = { grow: null };

/** Plays a gesture on a character standing in the world. */
export const act = (api, id, clip, o) => api.live(id)?.h?.play?.(clip, o);

/** Walks a character to (x, z). */
export async function walk(api, id, x, z, speed = 5) {
  const n = api.live(id); if (!n?.h) return;
  const x0 = n.x, z0 = n.z, d = Math.hypot(x - x0, z - z0); if (d < 0.1) return;
  n.yaw = Math.atan2(x - x0, z - z0); n.obj.rotation.y = n.yaw; n.h.speed = speed;
  await api.anim(d / speed, (k) => { n.x = x0 + (x - x0) * k; n.z = z0 + (z - z0) * k; n.obj.position.set(n.x, api.G.area.ground(n.x, n.z), n.z); }, (k) => k);
  n.h.speed = 0;
}

export const turnTo = (api, id) => { const n = api.live(id), p = api.G.player; if (n) { n.yaw = Math.atan2(p.x - n.x, p.z - n.z); if (n.obj) n.obj.rotation.y = n.yaw; } };

/** A friendly Pokémon that answers when approached. */
export const pet = (api, area, id, species, at, lines, o = {}) => api.mon(area, id, species, at, {
  ...o, talk: async () => { api.cry(api.DEX[species].no); await api.say('', typeof lines === 'function' ? lines() : lines); },
});

/** Trainer shorthand: holds its heading unless told otherwise. */
export const fighters = (api, area, base = {}) => (id, name, look, at, team, pre, post, after, o = {}) =>
  api.trainer(area, 'verm_' + id, name, look, at, team, pre, post, after, { turn: false, sight: 8, ...base, ...o });
