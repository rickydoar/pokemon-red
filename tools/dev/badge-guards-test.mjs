// Badge guards in the running game: refusal, passage, old saves, fast travel and the written objective.
// node tools/dev/shot.mjs '?debug' /tmp/bg tools/dev/badge-guards-test.mjs --w 480 --h 270
export default async ({ eval: ev, step }) => {
  await step(0.2);
  const res = await ev(async () => {
    const G = DBG.G, P = G.player, out = [];
    const ok = (c, what, info) => out.push(`${c ? 'ok  ' : 'FAIL'} ${what}${c || info === undefined ? '' : ' ' + JSON.stringify(info)}`);
    Object.assign(G, { autoDialog: true, autoBattle: true, autoChoice: 0, noRender: true, noEnc: true }); DBG.clock.skip = true;
    G.fight = async () => true;
    const { POSTS } = await import('/src/campaign/guards/posts.js');
    const { LEADER, canTravel } = await import('/src/campaign/guards/rules.js');
    const { isOpen } = await import('/src/campaign/guards/story.js');
    const { barrierTo } = await import('/src/campaign/guards/guide.js');
    const { campaignObjective } = await import('/src/campaign/story.js');
    const { debugStage } = await import('/src/campaign/debug.js');
    const { portalsOf, portalOpen } = await import('/src/campaign/route.js');
    const { objective } = await import('/src/story.js');
    const { travelSpots, barrier, places } = await import('/src/campaign/atlas/places.js');
    const { STEPS } = await import('/src/campaign/world.js');

    const settle = async () => { for (let i = 0; i < 1500 && G.busy; i++) { DBG.topUI()?.advance?.(); DBG.press('Enter'); await DBG.adv(0.05); if (i % 40 === 39) await new Promise((r) => setTimeout(r, 5)); } };
    const post = (id) => POSTS.find((g) => g.id === id);
    const guard = (g) => G.npcs.find((n) => n.d === g.def);
    const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const said = () => (G.log || []).join(' ');

    /** A save just before `step`. For 'brock' and 'misty' it is a first-chapter save. */
    const make = (step, edit) => {
      const early = step === 'brock' || step === 'misty' || step === 'bill';
      const S = debugStage(early ? 'cut' : step, { area: 'world', x: 0, z: 150, party: [['blastoise', 50], ['sandslash', 30, ['cut']]] });
      if (early) {
        const keep = ['mom', 'oakmet', 'rival1', 'parcel', 'dex', 'rival22', 'v_v_center', 'v_p_center'];
        if (step !== 'brock') keep.push('brock', 'fossil', 't_c2', 't_c3', 't_c4', 'rival3', 'v_m_center', 'v_c_center');
        if (step !== 'bill') { S.flags = Object.fromEntries(keep.map((k) => [k, 1])); S.badges = step === 'brock' ? [] : ['boulder']; }
        else { delete S.flags.bill; delete S.flags.ending; }
        delete S.bag.ticket; S.respawn = step === 'brock' ? 'p_center' : 'c_center';
      }
      edit?.(S);
      return S;
    };
    const load = async (S, area, x, z) => {
      while (DBG.topUI()) DBG.popUI(DBG.topUI());
      G.busy = false;
      S.area = area; S.pos = x === undefined ? null : { x, z };
      await DBG.load(area);
      let ready = false; DBG.start(S).then(() => (ready = true));
      for (let i = 0; i < 400 && !ready; i++) { await DBG.adv(0.05); await new Promise((r) => setTimeout(r, 5)); }
      await DBG.adv(0.3); await settle(); G.npcs.forEach((n) => (n.sight = 0)); G.log = [];
    };
    const before = (g, v = 9) => {
      const A = G.areas[g.area];
      for (const w of [v, v - 1.5, v + 2, v - 3, v + 4]) for (const u of [0, 1, -1, 2, -2, -3, 3]) { const q = g.at(u, w); if (!A || (A.inside(q.x, q.z) && !A.blocked(q.x, q.z, 0.5))) return q; }
      return g.at(0, v);
    };
    const stand = async (S, g, v) => { await DBG.load(g.area); if (!G.areas[g.area]) { await load(make('after'), g.area); } const q = before(g, v); await load(S, g.area, q.x, q.z); };
    /** Walks at the guarded way until something happens. */
    const walkIn = async (g, sec = 4) => {
      const from = G.area.id, n0 = (G.log || []).length; let fired = false;
      for (let t = 0; t < sec; t += 0.05) {
        const to = g.link ? g : g.at(0, -8), l = d(P, to) || 1;
        G.steer = { x: (to.x - P.x) / l, z: (to.z - P.z) / l };
        await DBG.adv(0.05);
        if (G.busy || (G.log || []).length > n0) { fired = true; break; }
        if (!g.link && g.local(P.x, P.z)[1] < -5) break;
      }
      G.steer = null; await settle(); await DBG.adv(0.1); await settle();
      return { fired, moved: G.area.id !== from };
    };
    const use = async (g) => { DBG.run(() => G.campaign.go(portalsOf(g.area)[g.link])); await settle(); await DBG.adv(0.1); await settle(); };
    const grant = (S, b) => { S.flags[LEADER[b].flag] = 1; S.badges.push(b); };

    // guard id, save before the badge, save with it
    const CASES = [['route3', 'brock', 'misty'], ['nugget', 'misty', 'bill'], ['south', 'misty', 'cut'], ['east', 'surge', 'lavender'], ['route7', 'surge', 'lavender'],
      ['dig_w', 'surge', 'lavender'], ['dig_in', 'surge', 'lavender'], ['route12', 'erika', 'scope'], ['route16', 'erika', 'scope'],
      ['saffron_n', 'koga', 'silph'], ['saffron_w', 'koga', 'silph'], ['saffron_e', 'koga', 'silph'], ['sea_e', 'sabrina', 'secretkey'], ['sea_n', 'sabrina', 'secretkey'], ['league', 'giovanni', 'lorelei']];
    ok(CASES.length === POSTS.length, 'every guard is covered');

    for (const [id, shut, open] of CASES) {
      const g = post(id), L = LEADER[g.R.badge || 'earth'];
      await stand(make(shut), g);
      const n = guard(g);
      ok(n?.h && ['guard', 'officer'].includes(n.look), `${id}: guard is visible`);
      ok(!isOpen(g), `${id}: shut before ${L.name}`);
      if (g.link) ok(!portalOpen(portalsOf(g.area)[g.link]), `${id}: routing sees the guard`);
      if (g.shutAt) ok(n && d(n, g.shutAt) < 1.5, `${id}: stands in the way`, n && [n.x, n.z]);
      if (g.stop || !g.link) {
        const r = await walkIn(g);
        ok(r.fired && !r.moved && said().includes(L.name), `${id}: walking up is stopped`, said());
        ok(g.local(P.x, P.z)[1] > (g.stop ? g.stop[1] : 1.5), `${id}: traveller is sent back`, g.local(P.x, P.z));
      } else {
        await use(g);
        ok(G.area.id === g.area && said().includes(L.name), `${id}: exit refuses`, said());
      }
      ok(said().includes(L.gym), `${id}: says where to earn it`, said());
      G.log = []; DBG.talk(g.def.id); await settle();
      ok(said().includes(L.name), `${id}: explains when spoken to`, said());

      await stand(make(open), g);
      const m = guard(g);
      ok(isOpen(g) && m?.h, `${id}: open with ${L.name}`);
      if (g.shutAt) ok(m && d(m, g.openAt) < 1.5 && Math.abs(g.local(m.x, m.z)[0]) > 1, `${id}: stands aside`, m && [m.x, m.z]);
      if (g.link) {
        const to = portalsOf(g.area)[g.link];
        DBG.goal = { x: to.x, z: to.z, portal: to }; await DBG.auto(8); DBG.goal = null; await settle(); await DBG.adv(0.1); await settle();
        ok(G.area.id === to.to, `${id}: autopilot passes`, [G.area.id, P.x, P.z]);
      } else {
        const r = await walkIn(g, 5);
        ok(!r.fired && g.local(P.x, P.z)[1] < -4, `${id}: walks through`, [P.x, P.z, said()]);
      }
      ok(G.S.flags[g.key], `${id}: guard greeted the traveller`);
    }

    // ---------- extra requirements stay ----------
    for (const [id, st, edit, re] of [['south', 'bill', null, /Bill/], ['saffron_n', 'tea', (S) => grant(S, 'soul'), /drink|canteen/], ['saffron_w', 'tea', (S) => grant(S, 'soul'), /throat|thirst/],
      ['saffron_e', 'tea', (S) => grant(S, 'soul'), /thirst|parched/], ['sea_e', 'surf', (S) => grant(S, 'marsh'), /Surf/], ['sea_n', 'surf', (S) => grant(S, 'marsh'), /Surf/]]) {
      const g = post(id); await stand(make(st, edit), g); await use(g);
      ok(G.area.id === g.area && re.test(said()), `${id}: keeps its other requirement`, said());
    }
    { const g = post('saffron_w'); await stand(make('tea'), g); await use(g); ok(/thirst/.test(said()) && /Soul Badge/.test(said()), 'saffron_w: names tea and badge together', said()); }
    { const g = post('saffron_w'); await stand(make('koga'), g); const { refusal } = await import('/src/campaign/story.js');
      ok(refusal(portalsOf(g.area)[g.link]) && !G.S.flags.cel_shared, 'saffron_w: no tea is handed over while the guard refuses'); }
    { const g = post('sea_n'); await stand(make('cut'), g); await use(g); ok(/Marsh Badge/.test(said()) && /Surf/.test(said()), 'sea_n: names Surf and badge together', said()); }

    // ---------- old saves ----------
    // saved inside a region without its badge
    for (const [id, st, area, back] of [['route12', 'erika', 'k_route12', 'route12'], ['route16', 'erika', 'k_cycling', 'route16'], ['route16', 'flute', 'fuch_gym', 'fuch_gym'],
      ['saffron_n', 'erika', 'k_saffron', 'saffron_n'], ['saffron_w', 'erika', 'silph1', 'silph1'], ['sea_e', 'koga', 'k_sea', 'sea_e'], ['sea_n', 'koga', 'k_cinnabar', 'sea_n']]) {
      const g = post(id); await load(make(st), area);
      const p = portalsOf(area)[back];
      ok(portalOpen(p), `old save in ${area}: way out is open`);
      DBG.run(() => G.campaign.go(p)); await settle(); await DBG.adv(0.1); await settle();
      ok(G.area.id === p.to, `old save in ${area}: leaves`, G.area.id);
      await stand(G.S, g);
      await use(g);
      ok(G.area.id === portalsOf(g.area)[g.link].to, `old save in ${area}: may return through ${id}`, said());
    }
    // saved outside, with a trace of an earlier visit
    for (const [id, st, edit, what] of [['route12', 'erika', (S) => (S.flags.v_fuch_center = 1), 'visited Center'], ['route16', 'erika', (S) => (S.flags.kv_k_cycling = 1), 'visited route'],
      ['saffron_e', 'erika', (S) => (S.flags.silph = 1), 'finished step'], ['saffron_n', 'erika', (S) => (S.flags.t_saff_c1 = 1), 'beaten trainer'],
      ['sea_n', 'koga', (S) => grant(S, 'volcano'), 'later badge'], ['sea_e', 'koga', (S) => (S.flags.cin_nils = 1), 'side quest']]) {
      const g = post(id); await stand(make(st, edit), g); await use(g);
      ok(G.area.id === portalsOf(g.area)[g.link].to, `old save with ${what}: passes ${id}`, said());
    }
    // first chapter
    for (const [id, st, x, z] of [['route3', 'brock', 70, -200], ['nugget', 'misty', 300, -306]]) {
      const g = post(id); await load(make(st), 'world', x, z); await DBG.adv(0.5); await settle();
      ok(d(P, { x, z }) < 1 && !said(), `old save past ${id}: left alone`, said());
      const q = before(g, 8); DBG.goal = q; await DBG.auto(15); DBG.goal = null; await settle();
      ok(g.local(P.x, P.z)[1] > 4, `old save past ${id}: can leave`, [P.x, P.z]);
      const r = await walkIn(g, 5);
      ok(!r.fired && g.local(P.x, P.z)[1] < -4, `old save past ${id}: can return`, [P.x, P.z, said()]);
    }
    await load(make('brock', (S) => (S.flags.v_m_center = 1)), 'world', 10, -190);
    ok(isOpen(post('route3')), 'old save that saw the Mt. Moon Center passes Route 3');

    // ---------- fast travel ----------
    await load(make('snorlax', (S) => { S.bag.hm_fly = 1; S.flags.v_cel_center = 1; }), 'k_celadon');
    const spots = travelSpots().map((c) => c.id);
    ok(spots.includes('cel_center') && !spots.some((c) => ['fuch_center', 'saff_center', 'cin_center', 'ind_center'].includes(c)), 'travel lists only visited towns', spots);
    ok(!canTravel('saff_center') && !canTravel('cin_center') && !canTravel('ind_center'), 'travel refuses towns behind a shut guard');
    await load(make('erika', (S) => (S.flags.v_fuch_center = 1)), 'k_celadon');
    ok(travelSpots().some((c) => c.id === 'fuch_center'), 'travel still reaches a town visited before');
    await load(make('erika'), 'k_celadon');
    const why = barrier(places().find((p) => p.id === 'k_route12'));
    ok(/Rainbow Badge/.test(why), 'map names the missing badge', why);

    // ---------- written objective ----------
    await load(make('cut'), 'world', 0, 150);
    for (const s of STEPS) {
      const S = make(s.flag);
      G.S = S;
      const o = objective();
      const base = campaignObjective(), L = s.badge && LEADER[s.badge];
      ok(!barrierTo(o) && o.t === base.t && o.area === base.area && o.x === base.x && o.z === base.z, `objective for ${s.flag} keeps its goal`, o);
      if (L) ok(o.side?.includes(L.name) && o.side.includes(L.where) && (!base.side || o.side.includes(base.side)), `objective for ${s.flag} names the ${L.name} and its Gym`, o);
      else ok(o.side === base.side, `objective for ${s.flag} is unchanged`, o);
    }
    for (const area of ['k_lavender', 'tower1']) {
      await load(make('erika'), area); await DBG.adv(1);
      const hud = [document.querySelector('.ot').textContent, document.querySelector('.os').textContent];
      ok(hud[0] && hud[1].includes('Rainbow Badge') && hud[1].includes('Celadon Gym') && hud[1].includes('Optional'), `HUD names the Rainbow Badge and its Gym in ${area}`, hud);
    }
    // In ordinary play the current step is never behind a guard, so hand the guide goals that are.
    const { guideObjective } = await import('/src/campaign/guards/guide.js');
    await load(make('erika'), 'k_lavender');
    let o = guideObjective({ t: 'x', area: 'k_saffron', x: 0, z: 0 });
    ok(o.area === 'cel_gym' && o.t.includes('Rainbow Badge') && /Gym/.test(o.side), 'Saffron goal without Rainbow or Soul leads to Erika first', o);
    await load(make('erika'), 'hideout2');
    o = guideObjective({ t: 'Wake the Snorlax', area: 'k_route12', x: 0, z: 0 });
    ok(!barrierTo(o) && /Rainbow Badge/.test(o.t) && !/Snorlax/.test(o.t), 'redirected objective leads out of the hideout', o);
    await load(make('koga'), 'k_fuchsia');
    o = guideObjective({ t: 'x', area: 'k_cinnabar', x: 0, z: 0 });
    ok(o.area === 'fuch_gym' && o.t.includes('Soul Badge') && /Gym/.test(o.side), 'Cinnabar goal without Soul leads to Koga', o);
    await load(make('silph'), 'k_fuchsia');
    o = guideObjective({ t: 'x', area: 'k_cinnabar', x: 0, z: 0 });
    ok(o.area === 'silph1' && o.t.includes('Marsh Badge') && /Gym/.test(o.side), 'Cinnabar goal without Marsh leads to Silph Co.', o);
    await load(make('sabrina'), 'k_fuchsia');
    o = guideObjective({ t: 'x', area: 'k_cinnabar', x: 0, z: 0 });
    ok(o.area === 'saff_gym' && o.t.includes('Marsh Badge') && /Gym/.test(o.side), 'Cinnabar goal without Marsh leads to Sabrina', o);
    await load(make('brock'), 'world', 10, -190);
    ok(/Boulder Badge.*Pewter Gym/.test(objective().side), 'first-chapter objective names the Boulder Badge', objective());
    o = guideObjective({ t: 'x', area: 'cave', x: 0, z: 0 });
    ok(o.area === 'p_gym' && o.t.includes('Boulder Badge') && /Gym/.test(o.side), 'Mt. Moon goal without Boulder leads to Brock', o);
    await load(make('misty'), 'world', 292, -200);
    ok(/Cascade Badge.*Cerulean Gym/.test(objective().side), 'first-chapter objective names the Cascade Badge', objective());
    o = guideObjective({ t: 'x', area: 'cottage', x: 0, z: 0 });
    ok(o.area === 'c_gym' && o.t.includes('Cascade Badge') && /Gym/.test(o.side), 'cottage goal without Cascade leads to Misty', o);
    // the autopilot still follows an objective that carries the badge note
    await load(make('erika'), 'k_celadon', -20, 66);
    for (let i = 0; i < 6 && G.area.id === 'k_celadon'; i++) { await DBG.auto(10); await settle(); }
    ok(G.area.id === 'cel_gym', 'autopilot follows the annotated objective', G.area.id);

    ok(!G.errors?.length, 'no script errors', G.errors);
    return out;
  });
  console.log(res.join('\n'));
  const bad = res.filter((l) => l.startsWith('FAIL')).length;
  console.log(bad ? `FAILED ${bad}` : `PASS ${res.length} checks`);
  if (bad) throw new Error(`${bad} checks failed`);
};
