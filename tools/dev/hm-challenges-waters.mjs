// Checks the open water and its side content.
//   node tools/dev/hm-challenges-waters.mjs                                   layout checks in Node
//   node tools/dev/shot.mjs '?debug' /tmp/hmw tools/dev/hm-challenges-waters.mjs --w 480 --h 270   plays it in the browser
//   node tools/dev/touch.mjs '?debug' /tmp/hmwt tools/dev/hm-challenges-waters.mjs                 the same by touch
import { pathToFileURL } from 'node:url';
import { AREAS } from '../../src/campaign/registry.js';
import { WATERS } from '../../src/campaign/hm/waters.js';
import { regions } from '../../src/campaign/hm/regions.js';
import { SITES } from '../../src/campaign/hm/layout.js';
import { ITEMS } from '../../src/data.js';

const STEP = { k_sea: 'secretkey', k_fuchsia: 'secretkey', k_route12: 'secretkey', k_safari: 'secretkey', k_route23: 'lorelei', ceruleancave_2f: 'after' };

function layout() {
  const errs = [], check = (ok, m) => { if (!ok) errs.push(m); };

  for (const id of ['k_route12', 'k_fuchsia', 'k_safari', 'k_route23', 'k_indigo', 'k_sea', 'ceruleancave_2f']) {
    const wet = !AREAS[id].surfSet.empty;
    check(wet === !!WATERS[id], `${id}: ${wet ? 'has surfable water but nothing on it' : 'has water content but no surf'}`);
  }

  for (const W of Object.values(WATERS)) {
    const D = AREAS[W.area], inset = D.land ? 0 : 0.4, at = (p) => `${W.area} (${p[0].toFixed(1)},${p[1].toFixed(1)})`;
    const deck = (x, z) => D.deckSet.d(x, z) < 0, wet = (x, z) => D.waterSet.d(x, z) < 0.3;
    const land = (x, z) => deck(x, z) || (D.walk.d(x, z, 4) < -inset && !wet(x, z));
    const water = (x, z) => D.surfSet.d(x, z) < -0.5 && !deck(x, z) && (wet(x, z) || D.walk.d(x, z, 4) >= -inset);
    const solid = (x, z, m = 0) => W.solids.find(([a, b, r]) => Math.hypot(a - x, b - z) < r + m);
    const b = D.box, R = regions([b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1], (x, z) => (land(x, z) || water(x, z)) && !solid(x, z, 0.4), [], D.land ? 1.5 : 0.5);
    const home = R.at(D.start.x, D.start.z) || R.at(...(SITES[W.area].flows[0].way[0]));
    const reach = (what, p) => check(R.at(p[0], p[1]) === home, `${what} at ${at(p)} cannot be reached`);

    for (const I of W.isles) {
      check(land(I.x, I.z), `${I.id}: centre is not dry`);
      // an islet is reached only over water
      const foot = regions([I.x - 30, I.z - 30, I.x + 30, I.z + 30], land, [], 1);
      const mine = foot.at(I.x, I.z);
      let leak = false;
      for (let k = -29; k <= 29; k += 2) for (const [x, z] of [[I.x + k, I.z - 29], [I.x + k, I.z + 29], [I.x - 29, I.z + k], [I.x + 29, I.z + k]]) if (land(x, z) && foot.at(x, z) === mine) leak = true;
      check(!leak, `${I.id}: can be walked to`);
      reach(I.id, [I.x, I.z]);
    }
    for (const r of W.routes) {
      check(r.w >= 6, `${r.id}: channel is cramped`);
      for (const p of r.pts) { check(water(...p) || land(...p), `${r.id}: ${at(p)} is off the water`); reach(r.id, p); }
    }
    for (const [id, p] of Object.entries(W.at)) {
      const swim = /^swimmer/.test(id);
      check(swim ? water(p[0], p[1]) : land(p[0], p[1]), `${id} at ${at(p)} stands on the wrong ground`);
      if (id !== 'orrery') check(!solid(p[0], p[1], 0.6), `${id} at ${at(p)} is inside a prop`);
      reach(id, p);
    }
    for (const f of W.finds) {
      check(ITEMS[f.item] && !ITEMS[f.item].key, `${f.id}: bad item ${f.item}`);
      check(land(...f.at) && !solid(...f.at, 0.6), `${f.id} at ${at(f.at)} is not on open ground`);
      reach(f.id, f.at);
    }
    for (const g of Object.values(W.games)) {
      check(W.at[g.host], `${g.id}: no host`);
      let len = 0;
      (g.pts || []).forEach((p, i) => {
        const m = g.kind === 'race' ? 2.5 : 1.5;
        for (let k = 0; k < 8; k++) {
          const x = p[0] + Math.cos(k * 0.785) * m, z = p[1] + Math.sin(k * 0.785) * m;
          if (!water(x, z) || solid(x, z, 0.5)) { errs.push(`${g.id}[${i}] at ${at(p)} is cramped`); break; }
        }
        reach(`${g.id}[${i}]`, p);
        if (i) len += Math.hypot(p[0] - g.pts[i - 1][0], p[1] - g.pts[i - 1][1]);
      });
      // a race can be won at an ordinary riding pace
      if (g.kind === 'race') check(len / 7.5 < g.time * 0.85, `${g.id}: ${len.toFixed(0)} m is too long for ${g.time} s`);
      if (len && g.kind === 'race') console.log(`  ${g.id}: ${len.toFixed(0)} m, ${(len / 7.5).toFixed(0)} s at riding pace of ${g.time} s`);
    }
    console.log(`${W.area.padEnd(16)} ${W.isles.length} islets, ${W.routes.length} channels, ${W.finds.length} finds, games: ${Object.keys(W.games).join(', ')}`);
  }
  if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
  console.log('ok');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) layout();

/** Helpers installed in the page. Modules are imported here because this runs inside the browser. */
async function setup(render) {
  const G = DBG.G;
  Object.assign(G, { autoDialog: true, autoBattle: true, autoChoice: 0, noRender: !render, noEnc: true });
  if (!render) DBG.clock.skip = true;
  const { WATERS } = await import('/src/campaign/hm/waters.js'), { play } = await import('/src/campaign/hm/waters-story.js');
  const T = (window.T = { WATERS, play, out: [] });
  T.ok = (c, m, info = '') => T.out.push(`${c ? 'ok  ' : 'FAIL'} ${m}${info !== '' ? ' ' + JSON.stringify(info) : ''}`);
  T.settle = async () => { await DBG.adv(0.05); for (let k = 0; k < 3000 && G.busy; k++) { const t = DBG.topUI(); if (t) { t.advance?.(); DBG.press('Enter'); } await DBG.adv(0.05); } };
  T.quiet = () => { for (const n of G.npcs) if (n.trainer) n.sight = 0; };
  T.stage = async (st, area, at, flags = {}) => {
    G.autoDialog = true; G.steer = null; await DBG.load(area);
    let up = false;
    DBG.stage(st, { hms: true, area, x: at[0], z: at[1], party: [['charizard', 80], ['blastoise', 80], ['venusaur', 80]], flags: { lg_rival23: 1, fuch_safari: 1, ...flags } }).then(() => { up = true; });
    for (let k = 0; k < 1500 && !up; k++) { await DBG.adv(0.05); await new Promise((r) => setTimeout(r, 10)); }
    await DBG.adv(0.5); await T.settle(); T.quiet();
  };
  T.go = async (area, at, yaw = 0) => { await DBG.load(area); DBG.place(area, at[0], at[1], yaw); await DBG.adv(0.2); await T.settle(); T.quiet(); };
  T.talk = async (id) => { DBG.talk(id); await T.settle(); };
  T.pos = () => [+G.player.x.toFixed(1), +G.player.z.toFixed(1)];
  /** Steers straight at a point, as a player would. Returns the seconds taken. `G.steer` sprints unless slowed. */
  T.ride = async ([x, z], stop = 1, max = 20, mag = 1) => {
    let t = 0;
    while (t < max) {
      const dx = x - G.player.x, dz = z - G.player.z, d = Math.hypot(dx, dz);
      if (d < stop || G.busy) break;
      G.steer = { x: dx / d, z: dz / d, mag }; await DBG.adv(0.05); t += 0.05;
    }
    G.steer = null;
    return t;
  };
  /** Open water beside a point on land. */
  T.off = (x, z, r = 14) => {
    const A = G.area;
    for (let d = r; d < r + 20; d += 1) for (let i = 0; i < 16; i++) { const a = i * 0.3927, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (A.onWater(px, pz) && !A.blocked(px, pz, 1.5)) return [px, pz]; }
    return null;
  };
}

async function playArea([area, step]) {
  const G = DBG.G, W = T.WATERS[area], D = G.campaign.AREAS[area];
  await T.stage(step, area, [D.start.x, D.start.z]);
  const A = G.area, { nearestOpen } = await import('/src/nav.js');
  for (const I of W.isles) {
    const q = nearestOpen(A, I.x, I.z);
    T.ok(q && DBG.findPath(A, D.start, q).length > 0, `${I.id}: reachable from the entrance`);
    // ride in and step ashore
    const from = T.off(I.x, I.z, Math.max(I.rx, I.rz) + 3);
    await T.go(area, from);
    await T.ride([I.x, I.z], 2, 6); await T.settle(); await DBG.adv(0.3);
    T.ok(!G.campaign.surfing && A.land(G.player.x, G.player.z), `${I.id}: rider steps ashore`, T.pos());
    T.ok(!!G.S.flags['xd_hmc_w_' + I.id], `${I.id}: discovered`);
  }
  for (const [x, z] of W.rocks || []) {
    await T.go(area, [x - Math.sign(x) * 8, z]);
    await T.ride([x, z], 1.5, 4); await T.settle(); await DBG.adv(0.3);
    T.ok(!G.campaign.surfing && A.land(G.player.x, G.player.z), `${area}: rider lands on the rock at ${x}`, T.pos());
  }
  for (const f of W.finds) {
    const had = G.S.bag[f.item] || 0;
    await T.talk('x_' + f.id);
    T.ok((G.S.bag[f.item] || 0) === had + f.n, `${f.id}: gives ${f.item}`);
  }
  for (const g of Object.values(W.games)) {
    const host = 'hmc_w_' + g.host;
    if (g.kind === 'gather') {
      await T.talk(host);
      T.ok(!G.S.flags[g.flag], `${g.id}: no prize before collecting`);
      for (let i = 0; i < g.pts.length; i++) {
        await T.go(area, T.off(...g.pts[i], 6));
        await T.ride(g.pts[i], 1, 5);
        T.ok(!!G.S.flags[g.keys[i]], `${g.id}: piece ${i + 1} picked up by riding over it`);
      }
      await T.talk(host);
      T.ok(!!G.S.flags[g.flag], `${g.id}: prize handed over`);
    }
    if (g.kind === 'race') {
      await T.talk(host);
      T.ok(T.play.race?.g === g, `${g.id}: race accepted`);
      await T.go(area, g.pts[0]);
      await DBG.adv(0.1);
      T.ok(T.play.race?.on && G.campaign.encAt(A) === null, `${g.id}: clock runs and wild Pokémon keep away`);
      let t = 0;
      for (const p of g.pts.slice(1)) t += await T.ride(p, 2, 10, 6 / 11);
      await T.settle();
      T.ok(!!G.S.flags[g.flag] && !T.play.race, `${g.id}: course ridden at ordinary pace in ${t.toFixed(1)} s`, T.pos());
      await T.talk(host); await T.go(area, g.pts[0]); await DBG.adv(0.1);
      T.play.race.t = g.time; await T.settle(); await DBG.adv(0.2); await T.settle();
      T.ok(!T.play.race, `${g.id}: running out of time ends the race`);
      await T.talk(host); await T.go('fuch_center', [0, 2]);
      T.ok(!T.play.race, `${g.id}: leaving the area ends the race`);
      await T.go(area, [D.start.x, D.start.z]);
    }
    if (g.kind === 'chart') {
      T.ok(!G.npcs.some((n) => n.id === 'hmc_w_cache'), 'chart: cache hidden until the chart is read');
      await T.talk(host); await T.talk('hmc_w_orrery'); await T.talk('hmc_w_cache');
      T.ok(!!G.S.flags[g.flag] && G.S.bag.moonstone > 0, 'chart: cache dug up');
    }
  }
  if (area === 'k_sea') {
    await T.talk('hmc_w_rime_mon');
    T.ok(!!G.S.flags.hmc_w_rime_mon, 'rime: Dewgong battle');
  }
  // an old save standing where a prop now stands is freed
  const s = W.solids.find(([x, z]) => G.area.land(x, z) || G.area.onWater(x, z));
  if (s) {
    await T.stage(step, area, [s[0], s[1]]);
    await DBG.adv(0.3);
    T.ok(!G.area.blocked(G.player.x, G.player.z, 0.3) && G.area.inside(G.player.x, G.player.z), `${area}: save inside a new prop is freed`, T.pos());
  }
}

async function touch(t) {
  const ev = t.eval;
  const clear = async () => {
    for (let i = 0; i < 60; i++) {
      const k = await ev(() => { const h = DBG.topUI(); return !DBG.G.busy ? 'free' : !h ? 'wait' : h.opts ? 'choice' : 'say'; });
      if (k === 'free') return;
      if (k === 'choice') await t.tap('.choice button');
      else if (k === 'say') await ev(() => { DBG.topUI().advance(); DBG.topUI()?.advance?.(); });
      await t.step(0.3);
    }
  };
  const push = async (until) => {
    const s = await t.at('.tstick', { strict: false });
    await t.down(1, s.x, s.y); await t.move(1, s.x, s.y - 20); await t.move(1, s.x, s.y - 50);
    for (let i = 0; i < 40 && !(await ev(until)); i++) await t.step(0.1);
    await t.up(1); await t.step(0.3);
  };
  await ev(setup, true);
  await ev(async () => {
    const [x, z, yaw] = T.WATERS.k_sea.at.coach;
    await T.stage('secretkey', 'k_sea', [x + Math.sin(yaw) * 1.8, z + Math.cos(yaw) * 1.8]);
    DBG.G.player.yaw = yaw + Math.PI; DBG.G.autoDialog = false; await DBG.adv(1);
  });
  await t.tap('.t-act'); await t.step(0.3); await clear();
  t.check(await ev(() => !!T.play.race), 'tapping the coach starts the race');
  await ev(async () => {
    const [x, z] = T.WATERS.k_sea.games.race.pts[0];
    DBG.place('k_sea', x + 8, z, -Math.PI / 2); T.quiet(); await DBG.adv(0.5);
  });
  await t.shot('touch-race');
  await push(() => T.play.race?.on);
  t.check(await ev(() => !!T.play.race?.on), 'stick rides through the first hoop');
  await ev(async () => {
    T.play.race = null;
    const [x, z] = T.WATERS.k_sea.games.cargo.pts[0];
    DBG.place('k_sea', x + 7, z, -Math.PI / 2); T.quiet(); await DBG.adv(0.5);
  });
  await push(() => !!DBG.G.S.flags.hmc_w_cargo_0);
  t.check(await ev(() => !!DBG.G.S.flags.hmc_w_cargo_0), 'stick rides over a floating crate');
  await t.shot('touch-cargo');
}

export default async function (api) {
  if (api.tap) return touch(api);
  await api.step(0.2);
  await api.eval(setup, false);
  let fails = 0;
  for (const [area, step] of Object.entries(STEP)) {
    if (process.env.AREA && !process.env.AREA.split(',').includes(area)) continue;
    const out = await api.eval(async ([src, arg]) => {
      T.out = [];
      try { await (0, eval)(`(${src})`)(arg); } catch (e) { T.ok(false, 'threw ' + (e.stack || e)); }
      if (DBG.G.errors?.length) T.ok(false, 'errors', DBG.G.errors.splice(0));
      return T.out;
    }, [playArea.toString(), [area, step]]);
    console.log(`-- ${area}\n${out.join('\n')}`);
    fails += out.filter((l) => l.startsWith('FAIL')).length;
  }
  if (fails) throw new Error(fails + ' checks failed');
}
