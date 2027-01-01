import { G, flag, setFlag } from '../state.js';
import { DEX, nameOf } from '../data.js';
import { say, ask, toast } from '../ui.js';
import { sfx, cry } from '../audio.js';
import { anim, rand, pick, noise } from '../core.js';
import { AREAS } from './registry.js';
import { CENTERS } from './world.js';
import { portalsOf, portalOpen, held, WORLD_PORTALS } from './route.js';
import { initMissingno, enterMissingno, quietWater } from '../missingno/runtime.js';
import { refusal, api } from './story.js';
import { createGuards } from './guards/live.js';
import { buildArea } from './build/index.js';
import { loadScenes, sceneReady } from './scenes.js';
import { hold } from '../lazy.js';
import { loadArena } from '../hd/arenas/index.js';
import { reside, onRelease } from '../hd/gfx/residency.js';
import { forget } from './build/land/memory.js';
import { forgetMap } from './atlas/area.js';
import { installHM } from './hm/runtime.js';
import { ready, mayUse } from './hm/known.js';
import { HMS } from './hm/common.js';
import { makeAnchor } from './build/props.js';
import { createTraversal } from './build/traversal/index.js';
import { createJumps } from './jumps/runtime.js';
import { drawAreaMap, prepareMap, visit, concealed } from './map.js';

// Runtime side of campaign areas: portals, obstacles, surfing and encounters.

const HM = {
  cut: { item: 'hm_cut', name: 'Cut', label: 'Cut tree', look: 'This small tree looks like it could be cut down.', ask: 'Use Cut on this tree?', done: 'used Cut!', sfx: 'cut' },
  strength: { item: 'hm_strength', name: 'Strength', label: 'Push boulder', look: 'A heavy boulder. Something very strong could move it.', ask: 'Use Strength to move the boulder?', done: 'used Strength!', sfx: 'push' },
  surf: { item: 'hm_surf', name: 'Surf' },
};

export const isCampaign = (id) => !!AREAS[id];

/** Fetches the scenery area `id` is built from, and in the background the arenas fought in there. */
export function loadArea(id) {
  const D = AREAS[id]; if (!D) return Promise.resolve();
  for (const b of new Set([D.biome, D.surfBiome, ...D.zoneList.map((z) => z.biome), ...D.trails.map((t) => t.biome)])) if (b) loadArena(b).catch(() => {});
  return sceneReady(id) ? Promise.resolve() : hold(loadScenes(id));
}
export const areaReady = sceneReady;
const evict = (A) => { delete G.areas[A.id]; };
onRelease((A) => { if (A.camp) { forget(A); forgetMap(A); A.unbuild?.(); } });
export const blockOpen = (b) => flag(b.key) || (!!b.until && held(b.until));

export function createCampaign({ play, P, C, script, snapCam }) {
  let surfing = false, anchors = null, bumpT = 0;
  const T = createTraversal({ play, P, C, setSurf, isOn: () => surfing });
  const canSurf = () => held('hm_surf');
  const guards = createGuards({ play, P, script });

  const R = (G.campaign = {
    api, AREAS, drawMap: drawAreaMap, concealed,
    build: (id, standard) => buildArea(AREAS[id], standard),
    load: (id) => (id === undefined ? loadScenes() : loadArea(id)),
    get surfing() { return surfing; },
    place(x, z, yaw) { P.x = x; P.z = z; P.vx = P.vz = 0; if (yaw !== undefined) { P.yaw = yaw; C.yaw = Math.atan2(Math.sin(yaw + Math.PI), Math.cos(yaw + Math.PI)); } snapCam(); },
    /** Refreshes obstacles after story progress. */
    sync() { const A = G.area; if (A?.camp) A.syncBlocks?.(); },

    /** Species worth loading around a spot. */
    needs(id, x, z) {
      const D = AREAS[id]; if (!D) return [];
      const out = [];
      for (const g of D.patches) if (g.table && Math.hypot(g.x - x, g.z - z) < 100) out.push(...g.table.enc.map((e) => e[0]));
      if (D.roam) for (const [a, b] of D.roam) if (Math.hypot(a - x, b - z) < 100) out.push(...(D.zoneAt(a, b).enc || []).map((e) => e[0]));
      if (D.surfEnc) out.push(...D.surfEnc.map((e) => e[0]));
      return out;
    },

    enter(A) {
      surfing = false;
      enterMissingno(A);
      if (A.id === 'world' && !anchors && !G.showcase) { anchors = Object.values(WORLD_PORTALS).map((p) => makeAnchor(A, p)).filter(Boolean); }
      if (anchors) for (const a of anchors) a.visible = !G.showcase;
      T.enter(A); guards.enter(A);
      if (A.camp) { reside(A, A.camp.land ? 'land' : 'indoor', evict); A.syncBlocks?.(); prepareMap(A); A.arrive?.(); }
      // fetch the scenery behind nearby doors ahead of time
      if (!G.showcase && !G.noRender && (A.camp || flag('ending'))) for (const p of Object.values(portalsOf(A.id))) if (AREAS[p.to] && portalOpen(p)) loadScenes(p.to).catch(() => {});
    },

    zone(A) { return A.camp.zoneAt(P.x, P.z); },
    onZone(z) {
      visit(z);
      const c = z.center || CENTERS[z.id] || G.area.camp.center;
      if (c) { G.S.respawn = c; setFlag('v_' + c); }
    },
    music(A) {
      if (surfing) return 'surf';
      const D = A.camp, z = G.zone;
      return z?.music || D.music || (D.standard === 'center' ? 'center' : D.standard === 'mart' ? 'city' : /gym|dojo/.test(A.id) ? 'gym' : D.cave ? 'cave' : !D.land ? 'town' : z?.town ? 'city' : 'route');
    },

    /** Encounter table under the player, with a rate. */
    encAt(A) {
      const D = A.camp;
      if (D.noWild?.() || quietWater(A, P)) return null;
      if (surfing) return D.surfTable ? { t: D.surfTable, k: 0.35 } : null;
      for (const g of D.patches) if (g.table && Math.abs(g.x - P.x) < g.r + 2 && Math.hypot(g.x - P.x, g.z - P.z) < g.r + (noise(g.x + P.x * 0.3, P.z * 0.3) - 0.5) * 2) return { t: g.table, k: 1 };
      if (D.wild) { const z = D.zoneAt(P.x, P.z); if (z.enc && (D.wild === true || D.wild(P.x, P.z))) return { t: z, k: D.wildRate ?? 0.5 }; }
      return null;
    },
    inGrass(A, x, z) { return !!A.camp?.patches.some((g) => Math.hypot(g.x - x, g.z - z) < g.r); },
    roam(A) {
      const D = A.camp; if (D.noWild?.() || D.roam === false) return null;
      const c = [];
      for (const g of D.patches) if (g.table && Math.hypot(g.x - P.x, g.z - P.z) < 60) c.push([g.x, g.z, g.r, g.table]);
      for (const [x, z, r = 3] of D.roam || []) if (Math.hypot(x - P.x, z - P.z) < 60) { const t = D.zoneAt(x, z); if (t.enc) c.push([x, z, r, t]); }
      if (!c.length) return null;
      const [x, z, r, t] = pick(c), a = rand(0, 6.28), d = rand(0, r);
      return { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, zn: t };
    },

    // ---------- interaction ----------
    targets(A, consider) {
      if (G.showcase) return;
      const ps = portalsOf(A.id);
      for (const k in ps) { const p = ps[k]; if (p.hidden?.()) continue; T.offer(p, p.t ||= { camp: () => go(p), label: p.label || 'Go to ' + (AREAS[p.to]?.name || 'the road back'), portal: p }, consider); }
      T.surf.target(A, consider, canSurf, startSurf);
      if (A.camp) for (const b of A.camp.buildings) if (!b.to && b.locked) consider(b.t ||= { camp: () => say('', b.locked), label: 'Knock · ' + (b.name || 'House') }, b.door, 2.6);
    },
    /** Walking into a portal. Returns { near, fn }. */
    auto(A, mx, mz) {
      const out = { near: false, fn: null, free: !!A.camp };
      if (G.showcase) return out;
      const ps = portalsOf(A.id);
      for (const k in ps) {
        const p = ps[k]; if (p.manual || p.hidden?.()) continue;
        const d = Math.hypot(p.x - P.x, p.z - P.z);
        if (d > p.r + 1) continue;
        out.near = true;
        // arrivals stand inside this margin, so the lock lifts as soon as the player is clear of the trigger itself
        if (p.any || d < p.r + 0.05) out.free = false;
        if (T.through(p, mx, mz, d)) out.fn = () => go(p);
      }
      return out;
    },
    go,

    jumps: createJumps({ play, P }),
    /** Called every frame the player may move. */
    move(A, mx, mz, dt) {
      bumpT -= dt; R.jumps.move(R);
      if (!A.camp) return;
      const D = A.camp;
      if (T.surf.move(A, mx, mz, dt, canSurf, startSurf, script)) return;
      if (!mx && !mz) return;
      for (const b of D.blocks) {
        if (blockOpen(b) || bumpT > 0) continue;
        const dx = b.x - P.x, dz = b.z - P.z, d = Math.hypot(dx, dz);
        if (d < b.r + 0.9 && (dx * mx + dz * mz) / d > 0.5 && (G.steer || b.bump)) { bumpT = 1; script(() => R.useBlock(b)); return; }
      }
    },
    speed: (A) => (surfing ? T.surf.speed() : A.camp?.speed || 1),
    /** After the player is posed. */
    pose(A, dt, fol) { T.surf.pose(A, dt, fol); },
    useBlock,
  });
  installHM(R, { play, P, C, script, api });

  function setSurf(on) {
    surfing = on;
    if (on) play.jump.reset();
    if (G.zone) api.music(R.music(G.area));
  }
  async function startSurf(spot, confirm) {
    const m = ready('surf');
    if (!m) { await R.hm.refuseSurf(); T.surf.refused(); return; }
    if (confirm && !await ask('', 'The water is calm here. Use Surf?')) { T.surf.declined(); return; }
    if (!G.autoDialog) { cry(DEX[m.id].no); toast(`${nameOf(m)} used Surf!`); }
    await T.surf.board(G.area, spot);
  }

  async function go(p) {
    if (await guards.stops(p)) return;
    const no = refusal(p);
    if (no) { if (typeof no === 'function') await no(); else await say('', no); G.nudge(Math.sin(p.yaw) * 2, Math.cos(p.yaw) * 2); return; }
    const from = G.area;
    if (!(await R.hm.crossing(p))) { if (G.area === from) G.nudge(Math.sin(p.yaw) * 2, Math.cos(p.yaw) * 2); return; }
    if (p.before && (await p.before()) === false) return;
    const q = portalsOf(p.to)[p.link];
    play.walkDir = [-Math.sin(p.yaw), -Math.cos(p.yaw)];
    await T.depart(G.area, p);
    if (p.to === 'world') G.exitCam = true;
    await G.warp(p.to, q.spawn.x, q.spawn.z, q.yaw);
  }

  async function useBlock(b) {
    if (blockOpen(b)) return;
    const H = HM[b.kind];
    if (b.use) { if (await b.use(api, b)) open(b); return; }
    if (!H) { await say('', b.text || 'The way is blocked.'); return; }
    if (b.kind === 'cut' && !held(H.item) && !/captain/.test(b.text || '')) { await say('', [b.text || H.look, HMS.cut.hint]); return; }
    if (!held(H.item) || !held(b.needs)) { await say('', b.text || H.look); return; }
    T.face(b);
    if (!(await mayUse(api, b.kind))) return;
    if (!G.autoDialog && !await ask('', H.ask)) return;
    const m = ready(b.kind); if (!m) return;
    await R.hm.perform(b.kind, { at: [b.x, b.z], tell: () => say('', `${nameOf(m)} ${H.done}`), run: async () => {
      sfx(H.sfx);
      const v = G.area.blockViews?.get(b);
      if (v) await v.clear();
    } });
    open(b);
    await b.then?.(api, b);
  }
  function open(b) { setFlag(b.key); G.dirty = true; G.refreshNpcs(); R.sync(); }

  initMissingno({ play, script });
  return R;
}

/** Registers obstacles as things the player can inspect. */
export function installBlocks(npc, getR) {
  for (const D of Object.values(AREAS)) for (const b of D.blocks) {
    npc(D.id, 'blk_' + b.id, b.name || 'Obstacle', null, b.x, b.z, { prop: 'none', r: b.r + 1.8, label: b.label || HM[b.kind]?.label || 'Inspect', block: b, when: () => !blockOpen(b), talk: () => getR().useBlock(b) });
  }
}

/** Warp pads and slides declared on an area. */
function installPads() {
  for (const D of Object.values(AREAS)) {
    for (const p of D.pads || []) {
      const [x, z] = p.at, [tx, tz, yaw] = p.to;
      api.trigger(D.id, (q) => Math.hypot(q.x - x, q.z - z) < (p.r || 1) && (!p.needs || held(p.needs)) && (() => api.blink(tx, tz, yaw)));
    }
    for (const s of D.slides || []) {
      const [x, z] = s.at;
      api.trigger(D.id, (q) => Math.hypot(q.x - x, q.z - z) < (s.r || 1.2) && (async () => {
        const P = G.player; sfx('whoosh');
        for (const [tx, tz] of s.path) {
          const x0 = P.x, z0 = P.z, d = Math.hypot(tx - x0, tz - z0); P.yaw = Math.atan2(tx - x0, tz - z0);
          await anim(d / 12, (k) => { P.x = x0 + (tx - x0) * k; P.z = z0 + (tz - z0) * k; P.h.obj.rotation.y += 0.4; }, (k) => k);
        }
      }));
    }
  }
}
installPads();
