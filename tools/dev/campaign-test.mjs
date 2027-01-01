// Plays the later campaign with the autopilot.
// FROM=cut TO=champion node tools/dev/shot.mjs '?debug' /tmp/ct tools/dev/campaign-test.mjs --w 480 --h 270
// FROM is the first step to play, TO the last (inclusive). LV adds levels to the test team.
const from = process.env.FROM || 'cut', to = process.env.TO || 'champion', bonus = +(process.env.LV || 15);

export default async ({ eval: ev, step }) => {
  await step(0.2);
  await ev(async (from) => {
    Object.assign(DBG.G, { autoDialog: true, autoBattle: true, autoChoice: 0, noRender: true, noEnc: true }); DBG.clock.skip = true;
    // a step whose goal lies deep in a dungeon starts on that dungeon's first floor
    const { DUNGEONS, FLOORS } = await import('/src/campaign/dungeons/floors.js');
    const { debugStage } = await import('/src/campaign/debug.js');
    const f = FLOORS[debugStage(from).area];
    DBG.stage(from, f?.index && !DUNGEONS[f.dungeon].out ? { area: DUNGEONS[f.dungeon].ids[0] } : undefined); await DBG.adv(1);
  }, from);
  let last = '', stuck = 0, same = 0; const seen = new Set();
  for (let i = 0; i < 1500; i++) {
    const r = await ev(async ([to, bonus]) => {
      const G = DBG.G, { STEPS } = await import('/src/campaign/world.js'), { expFor, addExp, makeMon } = await import('/src/data.js');
      const s = STEPS.find((q) => !G.S.flags[q.flag]);
      if (!G.busy && s) {
        for (const m of G.S.party) { const want = Math.min(100, s.lv + bonus); if (m.lv < want) { addExp(m, expFor(want) - m.exp); m.moves = makeMon(m.id, want).moves; } }
        DBG.heal();
      }
      const r = G.S.flags[to] ? 'done' : await DBG.auto(20);
      for (let k = 0; k < 4000 && G.busy; k++) { const t = DBG.topUI(); if (t) { t.advance?.(); DBG.press('Enter'); } await DBG.adv(0.05); if (k % 50 === 0) await new Promise((q) => setTimeout(q, 5)); }
      return { r, area: G.area.id, goal: G.objective?.t, x: Math.round(G.player.x), z: Math.round(G.player.z), err: G.errors, done: !!G.S.flags[to], wins: G.S.stats.wins, losses: G.S.stats.losses, log: (G.log || []).slice(-2) };
    }, [to, bonus]);
    seen.add(r.area);
    const key = r.goal + r.area;
    if (key !== last || r.r === 'stuck') { console.log(JSON.stringify(r)); same = 0; last = key; } else same++;
    stuck = r.r === 'stuck' ? stuck + 1 : 0;
    if (r.done) { console.log('PASS', [...seen].join(',')); return; }
    if (r.err || stuck > 3 || same > 40 || r.losses > 6) { console.log('FAIL', JSON.stringify(r)); process.exitCode = 1; return; }
  }
  console.log('FAIL timeout'); process.exitCode = 1;
};
