// Runs the story scripts in Node, without a browser, and records every battle, gift and item they hand out.
// Used by compat-check.mjs and balance-sim.mjs: const story = await loadStory();
import module from 'module';

const SRC = new URL('../../src/', import.meta.url).href;
const H = (globalThis.__story = { choose: null });
const STUBS = {
  'ui.js': `const H = globalThis.__story, no = async () => {};
    export const say = no, fade = no, toast = () => {}, banner = () => {};
    export const choose = async (who, text, opts, o = {}) => H.choose(opts.map((q) => (typeof q === 'string' ? { label: q, value: q } : q)), o);
    export const ask = (who, text) => choose(who, text, [{ value: true }, { value: false }], { back: false, ask: 1 });`,
  'audio.js': 'export const sfx = () => {}, cry = () => {}, music = () => {};',
  'campaign/runtime.js': 'export const installBlocks = () => {};',
  'campaign/ui/ending.js': 'export const playEnding = async () => {};',
};
const RARE = ['mew', 'dratini', 'dragonair', 'dragonite', 'chansey', 'scyther', 'tauros'];
export const isRare = (id) => RARE.includes(id);
export const canLoadStory = () => typeof module.registerHooks === 'function';

let loaded = null;
/** Needs module.registerHooks (Node 22.15+). */
export const loadStory = () => (loaded ||= load());

async function load() {
  module.registerHooks({
    resolve(spec, ctx, next) {
      const r = next(spec, ctx);
      return r.url === SRC + 'world.js' ? { ...r, url: SRC + 'map.js' } : r;
    },
    load(url, ctx, next) {
      const k = url.startsWith(SRC) && url.slice(SRC.length);
      return k && STUBS[k] ? { format: 'module', source: STUBS[k], shortCircuit: true } : next(url, ctx);
    },
  });
  // Imported here because the hooks above must exist before these modules are linked,
  // and the story API must be wrapped before src/story.js installs the chapters.
  const imp = (f) => import(SRC + f);
  const { G, give, setFlag, flag } = await imp('state.js');
  const { movesAt } = await imp('data.js');
  const { clock } = await imp('core.js');
  const { AREAS } = await imp('campaign/registry.js');
  const { STEPS } = await imp('campaign/world.js');
  const { held } = await imp('campaign/route.js');
  const { api } = await imp('campaign/story.js');
  const { debugStage } = await imp('campaign/debug.js');
  const { teachAll } = await imp('campaign/hm/known.js');

  const triggers = [], spots = [], specs = new Map();
  const { trigger, once, boss, leader } = api;
  api.trigger = (area, test) => { triggers.push({ area, test }); return trigger(area, test); };
  api.once = (area, key, at, ...r) => { spots.push({ area, x: at.x ?? at[0], z: at.z ?? at[1] }); return once(area, key, at, ...r); };
  api.boss = (s) => { const n = boss(s); specs.set(n, { kind: 'boss', s }); return n; };
  api.leader = (s) => { const n = leader(s); specs.set(n, { kind: 'leader', s }); return n; };
  const { NPCS, onEnter } = await imp('story.js');
  const home = new Map(NPCS.map((n) => [n, { x: n.x, z: n.z, yaw: n.yaw }]));

  const noop = () => {};
  let cur = null, rec = null, pickN = 0, asked = 0, errors = [];
  H.choose = (opts, o) => {
    if (++asked > 8) return o.back !== undefined ? o.back : opts[opts.length - 1].value;
    if (o.ask) return true;
    const ok = opts.filter((q) => !q.off);
    return (ok[(pickN + asked - 1) % Math.max(1, ok.length)] || opts[0]).value;
  };
  const withNpc = async (n, fn) => { const p = cur; cur = n; try { return await fn(); } finally { cur = p; } };
  const enter = (id, x, z) => {
    const D = AREAS[id];
    G.area = { id, name: D?.name || id, camp: D, ground: () => 0, inside: () => false, blocked: () => false, move: (p, dx, dz) => { p.x += dx; p.z += dz; }, updaters: [], blockViews: new Map(), onEvent: noop };
    Object.assign(G.player, { x: x ?? D?.start.x ?? 0, z: z ?? D?.start.z ?? 0 });
    G.zone = D ? D.zoneAt(G.player.x, G.player.z) : { id, name: id };
    G.refreshNpcs();
  };
  // The character a triggered fight belongs to.
  const owner = (at, o, team) => {
    const here = NPCS.filter((n) => n.area === at.area && n.talk && !n.trainer);
    const d = (n) => Math.hypot(n.x - at.x, n.z - at.z);
    return here.find((n) => specs.get(n)?.s.team === o.team) || here.find((n) => (o.trainer ? n.look === o.trainer.look : n.mon === team[0][0])) || here.sort((a, b) => d(a) - d(b))[0] || at;
  };
  const open = (b) => flag(b.key) || (!!b.until && held(b.until));
  const install = () => Object.assign(G, {
    mode: 'play', noRender: true, autoDialog: false, player: { x: 0, z: 0, yaw: 0, h: { update: noop, play: noop } }, cam: { yaw: 0 }, npcs: [],
    refreshHud: noop, warpFlash: noop, nudge: noop, save: noop, openPC: noop, openShop: noop,
    celebrate: (kind, id, n = 1) => {
      if (kind === 'item') rec.items.push({ id, n, area: cur?.area, from: cur?.id });
      if (kind === 'mon') { const m = [...G.S.party, ...G.S.box].reverse().find((q) => q.id === id); rec.mons.push({ id, lv: m.lv, moves: m.moves.map((x) => x.id), area: cur?.area, from: cur?.id }); }
    },
    refreshNpcs() { G.npcs = NPCS.filter((n) => n.area === G.area.id && (!n.when || n.when())).map((n) => Object.assign(n, { home: { x: n.x, z: n.z } })); },
    warp: async (id, x, z) => enter(id, x, z),
    engage: async (id) => { const n = G.npcs.find((q) => q.id === id); if (n) await withNpc(n, n.talk); },
    fight: async (o) => {
      const team = o.team || o.foes.map((m) => { const mv = m.moves.map((x) => x.id); return [m.id, m.lv, ...(mv.join() === movesAt(m.id, m.lv).join() ? [] : [mv])]; });
      const B = (G.battle = { spawn: noop, tryCatch: noop, chooseAction: noop, msg: noop });
      await null; // lets a caller patch the battle, as the uncatchable spirit does
      const who = cur?.id === 'trigger' ? owner(cur, o, team) : cur;
      const f = { area: who?.area || G.area.id, id: who?.id || '?', name: o.trainer?.name || 'wild', team, tr: o.trainer || null, spec: specs.get(who), noCatch: B.tryCatch !== noop, post: flag('champion') };
      rec.fights.set([f.area, f.id, JSON.stringify(team)].join(), f);
      G.battle = null;
      if (o.trainer) G.S.money += o.trainer.prize || 200;
      return true;
    },
    campaign: {
      AREAS, sync: noop, place: (x, z) => Object.assign(G.player, { x, z }),
      useBlock: async (b) => {
        if (open(b)) return;
        if (b.use) { if (await b.use(api, b)) setFlag(b.key); return; }
        if (!held(b.needs)) return;
        setFlag(b.key); await b.then?.(api, b);
      },
    },
  });

  async function run(n, fn) {
    asked = 0;
    try {
      teachAll(); // the scripts are explored as a player who teaches each HM would meet them
      if (n.area !== G.area?.id) enter(n.area, n.x, n.z); else if (n.x !== undefined) Object.assign(G.player, { x: n.x, z: n.z });
      await withNpc(n, fn);
    } catch (e) { errors.push(`${n.area}/${n.id}: ${e.message}`); }
  }
  const attempt = (what, fn) => { try { return fn(); } catch (e) { errors.push(`${what}: ${e.message}`); return null; } };

  const grid = {};
  const points = (D) => {
    if (grid[D.id]) return grid[D.id];
    const [x0, z0, x1, z1] = D.box, s = Math.max(2, Math.max(x1 - x0, z1 - z0) / 40), out = [];
    for (const n of NPCS) if (n.area === D.id) out.push({ x: n.x, z: n.z });
    out.push(...spots.filter((q) => q.area === D.id));
    for (let x = x0; x <= x1; x += s) for (let z = z0; z <= z1; z += s) out.push({ x, z });
    return (grid[D.id] = out);
  };

  async function sweep(D, passes, gated) {
    const at = { area: D.id, id: 'enter' };
    enter(D.id);
    await run(at, async () => { const h = await onEnter(G.area); if (h) await h(); });
    const here = NPCS.filter((n) => n.area === D.id && n.talk && n.prop !== 'sign' && n.prop !== 'find'), ts = triggers.filter((t) => t.area === D.id);
    for (let p = 0; p < passes; p++) {
      for (const b of D.blocks) if (!open(b)) await run({ area: D.id, id: 'blk_' + b.id, x: b.x, z: b.z }, () => G.campaign.useBlock(b));
      // On an early visit, don't walk past an obstacle that waits on a later step.
      if (gated && D.blocks.some((b) => b.use && b.until && !open(b))) return;
      if (ts.length) for (const pt of points(D)) for (const t of ts) {
        const h = attempt(`${D.id}/trigger`, () => t.test(pt));
        if (h) await run({ area: D.id, id: 'trigger', x: pt.x, z: pt.z }, h);
      }
      for (const n of here) if (attempt(`${n.area}/${n.id}`, () => !n.when || n.when())) await run(n, n.talk);
      for (const q of Object.values(D.portals)) if (q.before) await run({ area: D.id, id: 'exit_' + q.link, x: q.x, z: q.z }, q.before);
    }
  }

  /** Plays through every chapter's scripts for one starter, winning each fight. Returns { fights, mons, items, errors }. */
  async function explore(starter = 'charmander', { choice = 0 } = {}) {
    install(); clock.skip = true;
    for (const [n, p] of home) Object.assign(n, p);
    rec = { fights: new Map(), mons: [], items: [] }; errors = []; pickN = choice; G.area = null;
    const S = debugStage('cut', { starter }); S.money = 1e6; give('helix'); give('pokeball', 50);
    // enough species for Oak's aide to hand over Flash
    for (const id of ['pidgey', 'rattata', 'caterpie', 'weedle', 'spearow', 'mankey', 'geodude']) S.dex[id] = 2;
    const areas = Object.values(AREAS).filter((D) => !D.standard);
    // Lavender is visited twice, before and after Celadon.
    const order = STEPS.map((s) => s.chapter).filter((c, i, a) => c !== a[i - 1]);
    for (const [i, ch] of order.entries()) {
      for (let k = 0; k < 3; k++) for (const D of areas) if (D.chapter === ch) await sweep(D, 2, order.lastIndexOf(ch) !== i);
      if (order.lastIndexOf(ch) !== i) continue;
      for (const s of STEPS) if (s.chapter === ch) {
        setFlag(s.flag); for (const it of s.items || []) if (!S.bag[it]) give(it);
        if (s.badge && !S.badges.includes(s.badge)) S.badges.push(s.badge);
      }
    }
    for (const D of areas) await sweep(D, 1);
    return { fights: [...rec.fights.values()], mons: rec.mons, items: rec.items, errors: [...new Set(errors)] };
  }
  return { NPCS, specs, explore };
}
