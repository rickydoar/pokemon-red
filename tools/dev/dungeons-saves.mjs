// Loads saves made inside dungeons before the extra floors existed, and checks that each lands on open
// ground and can carry on with the story or walk back out.
// [ONLY=name,name] node tools/dev/shot.mjs '?debug' /tmp/dsv tools/dev/dungeons-saves.mjs --w 480 --h 270
const SILPH = ['saff_arrived', 'saff_cardkey', 'b_saff_door1'];
const HIDE = ['cel_poster', 't_cel_guard', 't_cel_h4', 'cel_liftkey'];
const VR = ['lg_rival23', 'lg_check1', 'lg_check2', 'lg_check3', 'lg_check4'];
// [name, step, area, x, z, flags, items, goal] goal: a step flag to finish, or 'out' to leave the dungeon
const CASES = [
  ['tunnel', 'lavender', 'rocktunnel', 20, -40, ['lav_mouth', 'lav_asked'], [], 'lavender'],
  ['tower-rival', 'ghost', 'tower1', 0, 14, [], [], 'ghost'],
  ['tower-mid', 'ghost', 'tower2', 0, 4, ['lav_rival'], [], 'ghost'],
  ['tower-top', 'flute', 'tower3', 0, 16, ['lav_rival'], [], 'flute'],
  ['tower-leave', 'tea', 'tower3', 0, 14, ['lav_rival'], [], 'out'],
  ['hideout-b1', 'scope', 'hideout1', 26, -24, HIDE, ['liftkey'], 'scope'],
  ['hideout-b4', 'scope', 'hideout2', 0, 28, HIDE, ['liftkey'], 'scope'],
  ['hideout-leave', 'scope', 'hideout2', 0, 28, HIDE, ['liftkey'], 'out'],
  ['silph-7f', 'silph', 'silph2', 21, -20, [...SILPH, 'saff_rival', 'b_saff_door4'], ['cardkey'], 'silph'],
  ['silph-11f', 'silph', 'silph3', 0, 18, [...SILPH, 'saff_rival', 'b_saff_door4'], ['cardkey'], 'silph'],
  ['silph-president', 'silph', 'silph3', 0, -22, [...SILPH, 'saff_rival', 'b_saff_door4', 'b_saff_door5', 'saff_giovanni'], ['cardkey'], 'silph'],
  ['silph-leave', 'silph', 'silph3', 0, 18, [...SILPH, 'saff_rival', 'b_saff_door4'], ['cardkey'], 'out'],
  ['mansion-1f', 'secretkey', 'mansion1', -16, -16, ['cin_manor_in'], [], 'secretkey'],
  ['mansion-b1', 'secretkey', 'mansion2', 0, 4, ['cin_manor_in', 'cin_switch'], [], 'secretkey'],
  ['mansion-leave', 'secretkey', 'mansion2', 0, 16, ['cin_manor_in', 'cin_switch'], [], 'out'],
  ['seafoam-leave', 'secretkey', 'seafoam', 0, -54, ['b_cin_ice_1', 'b_cin_ice_w', 'b_cin_ice_e', 'cin_dammed', 'cin_articuno'], [], 'out'],
  ['victory-roost', 'lorelei', 'victoryroad', -44, -28, [...VR, 'lg_vr1', 'lg_vrb1'], [], 'lorelei'],
  ['cave-leave', 'after', 'ceruleancave', 0, 46, ['lg_imre'], [], 'out'],
  ['plant-yard', 'silph', 'k_route9', 108, -30, ['lav_voltorb1'], [], 'yard'],
  ['plant-nook', 'silph', 'k_route9', 107, 17, [], [], 'yard'],
];

export default async ({ eval: ev, step }) => {
  await step(0.2);
  const only = process.env.ONLY?.split(',');
  let bad = 0;
  for (const c of CASES) {
    if (only && !only.includes(c[0])) continue;
    const r = await ev(async ([name, st, area, x, z, flags, items, goal]) => {
      const G = DBG.G;
      Object.assign(G, { autoDialog: true, autoBattle: true, autoChoice: 0, noRender: true, noEnc: true }); DBG.clock.skip = true;
      const { debugStage } = await import('/src/campaign/debug.js');
      const { loadGame } = await import('/src/state.js');
      const { GOALS } = await import('/src/campaign/chapters/index.js');
      const { DUNGEONS, FLOORS } = await import('/src/campaign/dungeons/floors.js');
      const settle = async () => { for (let k = 0; k < 4000 && G.busy; k++) { const t = DBG.topUI(); if (t) { t.advance?.(); DBG.press('Enter'); } await DBG.adv(0.05); if (k % 50 === 0) await new Promise((q) => setTimeout(q, 5)); } };
      for (let i = 0; i < 10; i++) { await settle(); await DBG.adv(0.1); await new Promise((q) => setTimeout(q, 20)); }
      while (DBG.topUI()) DBG.popUI(DBG.topUI());
      await DBG.load(area); await settle();
      const live = G.S, S = debugStage(st, { area, x, z, flags: Object.fromEntries(flags.map((f) => [f, 1])), party: [['charizard', 90], ['blastoise', 90], ['venusaur', 90]] });
      for (const i of items) S.bag[i] = 1;
      localStorage.setItem('pokemon-red-3d-save-v1', JSON.stringify(S));
      const saved = loadGame(); G.S = live; G.dirty = false;
      { let up = false; DBG.start(saved).then(() => (up = true)); for (let i = 0; i < 2000 && !up; i++) { await DBG.adv(0.1); await new Promise((q) => setTimeout(q, 10)); } }
      for (let i = 0; i < 200 && G.area.id !== area; i++) { await DBG.adv(0.1); await new Promise((q) => setTimeout(q, 25)); }
      await DBG.adv(0.5); await settle();
      G.area.move(G.player, 0, 0, 0.4);
      const P = G.player, A = G.area;
      if (A.id !== area || !A.inside(P.x, P.z) || A.blocked(P.x, P.z, 0.2)) return `FAIL ${name}: landed badly in ${A.id}`;
      const moved = Math.hypot(P.x - x, P.z - z);
      let done, keep;
      if (goal === 'out' || goal === 'yard') {
        const D = DUNGEONS[FLOORS[area]?.dungeon || 'powerplant'], f = D.floors[0];
        const to = goal === 'yard' ? 'powerplant' : D.from, q = G.campaign.AREAS[to]?.portals[f.back];
        keep = GOALS[st];
        GOALS[st] = () => ({ t: 'leave', area: to, x: q ? q.spawn.x : 253, z: q ? q.spawn.z : -225 });
        done = () => (goal === 'yard' ? G.area.id === 'powerplant' : !FLOORS[G.area.id]);
      } else done = () => !!G.S.flags[goal];
      let t = 0, stuck = 0; const seen = new Set();
      while (!done() && t < 600 && stuck < 5) {
        seen.add(G.area.id); DBG.heal();
        const r = await DBG.auto(10); t += r === 'moved' ? 10 : 2; stuck = r === 'stuck' ? stuck + 1 : 0;
        await settle();
      }
      const ok = done();
      for (let i = 0; i < 15; i++) { await DBG.adv(0.1); await settle(); await new Promise((q) => setTimeout(q, 20)); }
      if (keep) GOALS[st] = keep;
      if (goal === 'silph' && ok && !G.S.bag.masterball) return `FAIL ${name}: no Master Ball`;
      const err = G.errors?.length ? ' errors ' + JSON.stringify(G.errors).slice(0, 300) : '';
      return `${ok && !err ? 'ok  ' : 'FAIL'} ${name}${moved > 1 ? ` (moved ${moved.toFixed(1)} m)` : ''}: ${[...seen].join(' > ')}${ok ? '' : ` stopped at ${P.x.toFixed(1)},${P.z.toFixed(1)} "${G.objective?.t}"`}${err}`;
    }, c);
    console.log(r);
    if (r.startsWith('FAIL')) bad++;
  }
  console.log(bad ? `FAIL ${bad}` : 'PASS');
  if (bad) process.exitCode = 1;
};
