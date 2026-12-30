import { G } from '../../../../state.js';
import { MOVES, movesAt } from '../../../../data.js';
import { canLearn } from '../../../../compat.js';
import { AREAS } from '../../../registry.js';

// Shared staging and battle helpers for the League chapter.

/**
 * Runs fn with G.fight reporting a loss as false, which is what api.leader, api.boss and
 * trainers expect. `dress(o)` may adjust the battle options; `lost()` runs after a defeat.
 */
export async function fair(fn, { lost } = {}) {
  const fight = G.fight;
  G.fight = async (o) => {
    const r = await fight(o);
    if (r !== 'lose') return r;
    await lost?.();
    return false;
  };
  try { return await fn(); } finally { G.fight = fight; }
}

/** Makes a registered NPC's battles honour defeats. */
export function guard(n, o) {
  const talk = n.talk;
  n.talk = () => fair(talk, o);
  return n;
}

/** A team entry with chosen moves. Moves the species cannot learn are swapped for its own. */
export function mon(id, lv, moves) {
  if (!moves) return [id, lv];
  const out = moves.split(' ').filter((m) => MOVES[m] && canLearn(id, m));
  for (const m of movesAt(id, lv).reverse()) if (out.length < 4 && !out.includes(m)) out.push(m);
  return [id, lv, out.slice(0, 4)];
}

export const dist = (p, at) => Math.hypot(p.x - at[0], p.z - at[1]);
export const toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

export function stage(api) {
  const P = () => G.player;
  const K = {
    /** Fires a scenery event and waits for it, never longer than `max` seconds. */
    async fx(name, arg, max = 5) {
      let r;
      try { r = api.event(name, arg); } catch (e) { console.warn('league event', name, e); }
      if (r && typeof r.then === 'function' && !api.clock.skip) await Promise.race([r.catch(() => {}), api.wait(max)]);
    },
    /** Cuts from a conversation close-up back to the room's own camera. */
    wide() { const p = P(); if (!api.clock.skip && !G.noRender) { G.cam.yaw = 0; G.campaign.place(p.x, p.z); } },
    act(id, clip, o) { const n = typeof id === 'string' ? api.live(id) : id; n?.h?.play?.(clip, o); },
    face(id, to = P()) { const n = api.live(id); if (n) { n.yaw = toward(n, to); if (n.ai) n.ai.rest = n.yaw; } },
    look(id) { const n = api.live(id); if (n) P().yaw = toward(P(), n); },
    put(id, x, z, yaw) {
      const n = api.live(id); if (!n) return;
      Object.assign(n, { x, z }); n.home = { x, z };
      if (yaw !== undefined) { n.yaw = yaw; if (n.ai) n.ai.rest = yaw; if (n.obj) n.obj.rotation.y = yaw; }
      n.obj?.position.set(x, G.area.ground(x, z), z);
    },
    /** Walks an NPC through a list of points. */
    async walk(id, pts, speed = 4) {
      const n = api.live(id); if (!n) return;
      for (const [x, z] of pts) {
        const x0 = n.x, z0 = n.z, d = Math.hypot(x - x0, z - z0); if (d < 0.05) continue;
        n.yaw = Math.atan2(x - x0, z - z0); if (n.h) n.h.speed = speed;
        await api.anim(d / speed, (k) => { n.x = x0 + (x - x0) * k; n.z = z0 + (z - z0) * k; }, api.ease.lin);
      }
      if (n.h) n.h.speed = 0;
      n.home = { x: n.x, z: n.z };
    },
    /** Walks an NPC up to the player. */
    async approach(id, gap = 2, speed = 5) {
      const n = api.live(id), p = P(); if (!n) return;
      const d = Math.hypot(n.x - p.x, n.z - p.z);
      p.yaw = toward(p, n);
      if (d > gap) await K.walk(id, [[p.x + ((n.x - p.x) / d) * gap, p.z + ((n.z - p.z) / d) * gap]], speed);
      K.face(id);
    },
    /** Walks the player to a point. */
    async step(x, z, speed = 4) {
      const p = P(), x0 = p.x, z0 = p.z, d = Math.hypot(x - x0, z - z0); if (d < 0.1) return;
      p.yaw = Math.atan2(x - x0, z - z0);
      // the game resets the walk speed every frame before the area updates
      const A = G.area; let on = true;
      const drive = (dt) => { if (on) { p.h.speed = speed; p.h.update(dt); } };
      A.updaters.push(drive);
      await api.anim(d / speed, (k) => { p.x = x0 + (x - x0) * k; p.z = z0 + (z - z0) * k; }, api.ease.lin);
      on = false; A.updaters.splice(A.updaters.indexOf(drive), 1); p.h.speed = 0;
    },
    trainer(area, id, name, look, at, team, pre, post, after, o = {}) {
      return guard(api.trainer(area, id, name, look, at, team, pre, post, after, { smart: 0.6, turn: false, ...o }));
    },
    /** Lowers an obstacle with its animation and sets its flag. */
    async open(b, flag) {
      const v = G.area?.blockViews?.get(b);
      if (v?.obj.visible && !api.clock.skip) await v.clear();
      api.mark(flag);
    },
    block: (area, id) => AREAS[area].blocks.find((b) => b.id === id),

    /** A legendary Pokémon that stays until it is caught. */
    legend({ area, key, id, lv, at, moves, biome, intro, prompt, fled, beaten, caught, scale, lift, wake, calm }) {
      const name = api.DEX[id].name;
      return api.mon(area, key, id, at, {
        r: 4, solid: 1, scale, lift, when: () => !api.flag(key),
        talk: async () => {
          api.cry(api.DEX[id].no);
          api.live(key)?.c?.play?.('taunt');
          if (wake) await K.fx(wake);
          if (!api.flag(key + '_met')) { await api.say('', intro); api.setFlag(key + '_met'); }
          if (!api.auto && !await api.ask('', prompt)) return;
          const [, , mv] = mon(id, lv, moves);
          const r = await api.wild(id, lv, { biome, mon: { iv: 31, moves: mv } });
          if (r === 'caught') { api.mark(key); if (calm) await K.fx(calm); await api.say('', caught); }
          else if (r === true) await api.say('', beaten || `${name} withdraws to recover its strength. It will be waiting here when you return.`);
          else if (r === 'run') await api.say('', fled || `${name} watches you back away.`);
        },
      });
    },
  };
  return K;
}
