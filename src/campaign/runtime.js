import { G, flag, setFlag } from '../state.js';
import { DEX, nameOf } from '../data.js';
import { say, ask, toast } from '../ui.js';
import { sfx, cry } from '../audio.js';
import { anim, rand, pick, noise, clock } from '../core.js';
import { AREAS } from './registry.js';
import { CENTERS } from './world.js';
import { portalsOf, held, WORLD_PORTALS } from './route.js';
import { refusal, api } from './story.js';
import { buildArea } from './build/index.js';
import { makeMount, makeAnchor } from './build/props.js';
import { drawAreaMap, prepareMap, visit, concealed } from './map.js';

// Runtime side of campaign areas: portals, obstacles, surfing and encounters.

const HM = {
  cut: { item: 'hm_cut', name: 'Cut', label: 'Cut tree', look: 'This small tree looks like it could be cut down.', ask: 'Use Cut on this tree?', done: 'used Cut!', sfx: 'cut', types: ['grass', 'bug', 'normal'] },
  strength: { item: 'hm_strength', name: 'Strength', label: 'Push boulder', look: 'A heavy boulder. Something very strong could move it.', ask: 'Use Strength to move the boulder?', done: 'used Strength!', sfx: 'push', types: ['fighting', 'rock', 'ground', 'normal'] },
  surf: { item: 'hm_surf', name: 'Surf', types: ['water'] },
};
const user = (hm) => G.S.party.find((m) => m.hp > 0 && DEX[m.id].types.some((t) => HM[hm].types.includes(t))) || G.S.party.find((m) => m.hp > 0) || G.S.party[0];

export const isCampaign = (id) => !!AREAS[id];
export const blockOpen = (b) => flag(b.key) || (!!b.until && held(b.until));

export function createCampaign({ play, P, C, script, snapCam }) {
  let mount = null, surfing = false, anchors = null, bumpT = 0;

  const R = (G.campaign = {
    api, AREAS, drawMap: drawAreaMap, concealed,
    build: (id, standard) => buildArea(AREAS[id], standard),
    get surfing() { return surfing; },
    place(x, z, yaw) { P.x = x; P.z = z; P.vx = P.vz = 0; if (yaw !== undefined) { P.yaw = yaw; C.yaw = yaw + Math.PI; } snapCam(); },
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
      surfing = false; if (mount) mount.obj.visible = false;
      if (A.id === 'world' && !anchors && !G.showcase) { anchors = Object.values(WORLD_PORTALS).map((p) => makeAnchor(A, p)).filter(Boolean); }
      if (anchors) for (const a of anchors) a.visible = !G.showcase;
      if (A.camp) { A.syncBlocks?.(); prepareMap(A); if (A.onWater(P.x, P.z)) setSurf(true); A.arrive?.(); }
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
      if (D.noWild?.()) return null;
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
      for (const k in ps) { const p = ps[k]; if (p.hidden?.()) continue; consider(p.t ||= { camp: () => go(p), label: p.label || 'Go to ' + (AREAS[p.to]?.name || 'the road back'), portal: p }, p, p.reach || p.r + 1); }
      if (A.camp) for (const b of A.camp.buildings) if (!b.to && b.locked) consider(b.t ||= { camp: () => say('', b.locked), label: 'Knock · ' + (b.name || 'House') }, b.door, 2.6);
    },
    /** Walking into a portal. Returns { near, fn }. */
    auto(A, mx, mz) {
      const out = { near: false, fn: null };
      if (G.showcase) return out;
      const ps = portalsOf(A.id);
      for (const k in ps) {
        const p = ps[k]; if (p.manual || p.hidden?.()) continue;
        const d = Math.hypot(p.x - P.x, p.z - P.z);
        if (d > p.r + 1) continue;
        out.near = true;
        if (d < p.r && (p.any || -(mx * Math.sin(p.yaw) + mz * Math.cos(p.yaw)) > 0.5)) out.fn = () => go(p);
      }
      return out;
    },
    go,

    /** Called every frame the player may move. */
    move(A, mx, mz, dt) {
      bumpT -= dt;
      if (!A.camp) return;
      const D = A.camp;
      if (surfing && A.ashore(P.x, P.z)) { setSurf(false); sfx('land'); }
      if (!mx && !mz) return;
      for (const b of D.blocks) {
        if (blockOpen(b) || bumpT > 0) continue;
        const dx = b.x - P.x, dz = b.z - P.z, d = Math.hypot(dx, dz);
        if (d < b.r + 0.9 && (dx * mx + dz * mz) / d > 0.5 && (G.steer || b.bump)) { bumpT = 1; script(() => useBlock(b)); return; }
      }
      if (!surfing && !D.surfSet.empty && bumpT <= 0) {
        const x = P.x + mx * 1.2, z = P.z + mz * 1.2;
        if (!A.land(x, z) && A.onWater(x, z) && held('hm_surf')) {
          bumpT = 2;
          script(async () => {
            if (!G.steer && !G.autoDialog && !await ask('', 'The water is calm here. Use Surf?')) { bumpT = 4; return; }
            const m = user('surf'); if (!G.autoDialog) { cry(DEX[m.id].no); toast(`${nameOf(m)} used Surf!`); }
            sfx('splash'); setSurf(true);
            let tx = x, tz = z; for (let i = 0; i < 6 && A.camp.deckSet.d(tx, tz) < 0.5; i++) { tx += mx * 0.5; tz += mz * 0.5; }
            const x0 = P.x, z0 = P.z; await anim(0.35, (k) => { P.x = x0 + (tx - x0) * k; P.z = z0 + (tz - z0) * k; });
          });
        }
      }
    },
    speed: (A) => (surfing ? 1.25 : A.camp?.speed || 1),
    /** After the player is posed. */
    pose(A, dt, fol) {
      if (fol) fol.c.obj.visible = !surfing;
      if (!surfing || !mount) return;
      const y = A.ground(P.x, P.z), bob = Math.sin(clock.t * 2.4) * 0.06;
      mount.obj.position.set(P.x, y + bob, P.z); mount.obj.rotation.y = P.h.obj.rotation.y;
      P.h.obj.position.y = y + bob + mount.seat; P.h.speed = 0;
      mount.update(dt, Math.hypot(P.vx, P.vz), A);
    },
    useBlock,
  });

  function setSurf(on) {
    surfing = on;
    if (on) { mount ||= makeMount(); G.area.scene.add(mount.obj); mount.obj.visible = true; play.jump.reset(); }
    else if (mount) mount.obj.visible = false;
    if (G.zone) api.music(R.music(G.area));
  }

  async function go(p) {
    const no = refusal(p);
    if (no) { if (typeof no === 'function') await no(); else await say('', no); G.nudge(Math.sin(p.yaw) * 2, Math.cos(p.yaw) * 2); return; }
    if (p.before && (await p.before()) === false) return;
    const q = portalsOf(p.to)[p.link];
    play.walkDir = [-Math.sin(p.yaw), -Math.cos(p.yaw)];
    if (p.to === 'world') G.exitCam = true;
    await G.warp(p.to, q.spawn.x, q.spawn.z, q.yaw);
  }

  async function useBlock(b) {
    if (blockOpen(b)) return;
    const H = HM[b.kind];
    if (b.use) { if (await b.use(api, b)) open(b); return; }
    if (!H) { await say('', b.text || 'The way is blocked.'); return; }
    if (!held(H.item) || !held(b.needs)) { await say('', b.text || H.look); return; }
    if (!G.autoDialog && !await ask('', H.ask)) return;
    const m = user(b.kind); cry(DEX[m.id].no);
    await say('', `${nameOf(m)} ${H.done}`);
    sfx(H.sfx);
    const v = G.area.blockViews?.get(b);
    if (v) await v.clear();
    open(b);
    await b.then?.(api, b);
  }
  function open(b) { setFlag(b.key); G.dirty = true; G.refreshNpcs(); R.sync(); }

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
