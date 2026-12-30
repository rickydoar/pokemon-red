// New Game through the first rival battle, using only touch input. Run with tools/dev/touch.mjs.
export default async (t) => {
  const shots = !process.env.NOSHOTS, shot = async (n) => { if (!shots) return; await t.eval(() => { Object.assign(DBG.POST, { impact: 0, flash: 0, aberration: 0, radialBlur: 0 }); }); await t.shot(n); };
  const ui = () => t.eval(() => { const h = DBG.topUI(), G = DBG.G; return { kind: !h ? '' : h.advance ? 'say' : h.opts ? 'choice' : h.bmenu ? 'menu' : h.battleMsg ? 'msg' : 'other', page: h?.page, text: h?.text, busy: !!G.busy, battle: !!G.battle, area: G.area?.id }; });
  const seen = new Set();
  const once = async (n) => { if (!seen.has(n)) { seen.add(n); await t.step(1.2); await shot(n); } };

  /** Tap through dialogue, choices and battle turns until the player is free again. */
  async function settle(max = 600) {
    let turns = 0;
    for (let i = 0; i < max; i++) {
      const u = await ui();
      if (!u.busy && !u.kind) return turns;
      if (u.kind === 'say') { await once('say-' + u.area); await t.tapXY(t.w / 2, t.h * 0.35); await t.step(0.05); await t.tapXY(t.w / 2, t.h * 0.35); await t.step(0.2); }
      else if (u.kind === 'choice') { await t.step(0.5); await t.sleep(550); await once('choice'); await t.tap('.choice button[data-i="0"]'); await t.step(0.3); }
      else if (u.kind === 'menu') {
        await t.step(0.6); await t.sleep(550);
        if (u.page === 'root') {
          await once('battle');
          if (await t.eval(() => DBG.G.S.surge >= 100)) await t.tap('.bmenu [data-i=surge]'); else await t.tap('.bmenu [data-i=fight]');
        } else if (u.page === 'fight') {
          await once('moves');
          const k = await t.eval(async () => { const { MOVES } = await import('/src/data.js'); const ms = DBG.G.battle.ms; let k = 0; ms.forEach((m, i) => { if (m.pp && (MOVES[m.id].pow || 0) > (ms[k].pp ? MOVES[ms[k].id].pow || 0 : -1)) k = i; }); return k; });
          await t.tap(`.bmenu .mv[data-i="${k}"]`); turns++;
        } else await t.tap('.bmenu .tm:not(.off)');
        await t.step(0.3);
      } else if (u.kind === 'msg') { await t.step(0.25); await t.tapXY(t.w / 2, t.h * 0.4); await t.step(0.2); }
      else await t.step(0.4);
    }
    throw new Error('never settled: ' + JSON.stringify(await ui()));
  }

  /** Walk to a goal with the stick. `goal` is evaluated in the page and returns { x, z, id? }. */
  async function walk(goal, { reach = 1.2, max = 400 } = {}) {
    await t.eval(`window.__goal = ${goal}; window.__path = []; window.__k = 0;`);
    const s = await t.at('.tstick', { strict: false }), R = s.w / 2, area = (await ui()).area;
    let held = false, last = null, still = 0;
    const release = async () => { if (held) { await t.up(1); held = false; } };
    for (let i = 0; i < max; i++) {
      const r = await t.eval((reach) => {
        const G = DBG.G, P = G.player, g = window.__goal();
        if (G.busy || DBG.topUI()) return { stop: 'busy' };
        const d = Math.hypot(g.x - P.x, g.z - P.z);
        if (g.id ? G.target?.id === g.id : g.door ? G.target?.door?.to === g.door : d < reach) return { stop: 'there' };
        let p = window.__path;
        if (window.__k++ % 8 === 0 || !p.length) p = window.__path = [...DBG.findPath(G.area, P, g), g];
        while (p.length > 1 && Math.hypot(p[0].x - P.x, p[0].z - P.z) < 0.7) p.shift();
        const n = p[0], want = Math.atan2(n.x - P.x, n.z - P.z);
        // express the wanted heading in the frame the stick is being read in
        const frame = DBG.chase.on ? DBG.chase.frame : G.cam.yaw, a = frame + Math.PI - want;
        const err = DBG.chase.on ? Math.abs(Math.atan2(Math.sin(want - DBG.chase.goal), Math.cos(want - DBG.chase.goal))) : 0;
        return { x: Math.sin(a), y: Math.cos(a), err, px: P.x, pz: P.z, area: G.area.id };
      }, reach);
      if (r.stop || r.area !== area) { await release(); return r.stop || 'left'; }
      if (last && Math.hypot(r.px - last.px, r.pz - last.pz) < 0.05) still++; else still = 0;
      last = r;
      if (still > 8 || (held && r.err > 0.25)) {
        if (still > 8) await t.eval(() => (window.__k = 0));
        await release(); await t.step(0.05); still = 0; continue;
      }
      if (!held) { await t.down(1, s.x, s.y); held = true; }
      await t.move(1, s.x + r.x * R, s.y - r.y * R);
      await t.step(0.1);
    }
    await release();
    throw new Error('walk timed out ' + JSON.stringify(await t.eval(() => [DBG.G.area.id, DBG.G.player.x, DBG.G.player.z, window.__goal()])));
  }
  const npc = (id) => `() => { const n = DBG.G.npcs.find((n) => n.id === '${id}'); return { x: n.x, z: n.z, id: n.id }; }`;

  await t.step(1.2);
  await t.tap('[data-i=new]'); await t.step(0.5);
  await t.tap('.names input[name=a]'); await t.page.fill('.names input[name=a]', 'Ash');
  await t.tap('.names input[name=b]'); await t.page.fill('.names input[name=b]', 'Gary');
  await t.step(0.2); await t.tap('.names [type=submit]');
  t.check(await t.until(() => DBG.G.mode === 'play' && !!DBG.topUI()?.advance), 'new game starts');
  t.check(await t.eval(() => DBG.G.S.name === 'Ash' && DBG.G.S.rival === 'Gary'), 'names entered');
  await settle();

  t.check(await walk(npc('mom')) === 'there', 'walked to Mom');
  await t.tap('[data-t=act]'); await settle();
  t.check(await t.eval(() => !!DBG.flag('mom')), 'talked to Mom');

  await walk('() => ({ x: DBG.G.area.exit.x, z: DBG.G.area.exit.z + 3 })', { reach: 0.1 });
  await settle();
  t.check((await ui()).area === 'world', 'walked outside');
  await t.step(1); await shot('outside');

  await t.tap('[data-t=run]');
  const r = await walk('() => ({ x: DBG.G.wp.x, z: DBG.G.wp.z, door: "lab" })', { max: 600 });
  if (r === 'there') { await t.step(0.3); await shot('door'); await t.tap('[data-t=act]'); }
  await settle();
  t.check((await ui()).area === 'lab', 'entered the lab');
  await t.step(0.2); await t.tap('[data-t=run]');

  t.check(await walk(npc('st_squirtle')) === 'there', 'walked to Squirtle');
  await t.tap('[data-t=act]'); await settle();
  t.check(await t.eval(() => DBG.G.S.starter) === 'squirtle', 'chose Squirtle');

  t.check(await walk('() => ({ x: 0, z: 4 })', { reach: 0.3 }) === 'busy', 'rival stops the player');
  const turns = await settle(1500);
  t.check(turns > 0 && await t.eval(() => !!DBG.flag('rival1')), 'finished the first battle by touch', { turns, wins: await t.eval(() => DBG.G.S.stats.wins) });
  t.check(await t.eval(() => !!localStorage.getItem('pokemon-red-3d-save-v1')), 'game saved');
  await t.step(1); await shot('after');
};
