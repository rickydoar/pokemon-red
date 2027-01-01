// Smoke test of the later campaign by touch: areas, prompts, choice menus, the new menus, a gym battle and the ending.
// node tools/dev/touch.mjs '?debug' /tmp/out tools/dev/touch-campaign.mjs [--w 844 --h 390]
// ONLY=world,choices,menus,battle,ending limits the sections; SHOTS=0 skips screenshots.
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const want = (k) => !only || only.includes(k);
const shots = process.env.SHOTS !== '0';
const PARTY = [['blastoise', 60], ['eevee', 25], ['alakazam', 50], ['gengar', 50], ['snorlax', 50], ['lapras', 50]];

export default async function (t) {
  const { eval: ev, check } = t;
  const settle = async (s = 0.5) => { await t.sleep(30); await t.step(s); };
  const tap = async (sel, s = 0.4) => { await t.tap(sel); await settle(s); };
  const shot = async (name, draw = true) => {
    if (!shots) return;
    await ev(() => { Object.assign(DBG.POST, { impact: 0, flash: 0, aberration: 0, radialBlur: 0 }); });
    await t.shot(name, { draw });
  };
  const kind = () => ev(() => { const h = DBG.topUI(); return !h ? '' : h.ending ? 'ending' : h.advance ? 'say' : h.opts ? 'choice' : h.bmenu ? 'menu' : h.battleMsg ? 'msg' : 'other'; });
  const has = (sel) => ev((s) => !!document.querySelector(s), sel);

  /** Clears arrival scenes without input. */
  const quiet = () => ev(async () => {
    const G = DBG.G; G.autoDialog = true;
    for (let i = 0; i < 400 && G.busy; i++) { DBG.topUI()?.advance?.(); DBG.press('Enter'); await DBG.adv(0.1); if (i % 20 === 19) await new Promise((r) => setTimeout(r, 10)); }
    G.autoDialog = false; G.npcs.forEach((n) => (n.sight = 0));
  });
  async function stage(step, area, o = {}) {
    await ev(([step, area, o]) => {
      Object.assign(DBG.G, { noEnc: true, autoDialog: true });
      DBG.stage(step, { area, ...o });
    }, [step, area, { party: PARTY, ...o }]);
    check(await t.until((a) => DBG.G.area?.id === a && DBG.G.mode === 'play', 30, area), `enter ${area}`);
    await t.step(1); await quiet(); await t.step(0.5);
  }
  async function warp(area) {
    await ev((a) => { DBG.G.autoDialog = true; DBG.warp(a); }, area);
    check(await t.until((a) => DBG.G.area?.id === a, 30, area), `travel to ${area}`);
    await t.step(0.5); await quiet(); await t.step(0.5);
  }

  /** Visible elements matching `sel` must lie inside the viewport. */
  const outside = (sel) => ev((sel) => [...document.querySelectorAll(sel)].flatMap((e) => {
    const s = getComputedStyle(e), b = e.getBoundingClientRect();
    if (!e.getClientRects().length || s.visibility === 'hidden' || +s.opacity < 0.05 || !b.width) return [];
    return b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1 ? [`${sel} ${[b.left, b.top, b.right, b.bottom].map(Math.round)}`] : [];
  }), sel);
  const overlap = (a, b) => ev(([a, b]) => {
    const r = (s) => [...document.querySelectorAll(s)].filter((e) => { const c = getComputedStyle(e); return e.getClientRects().length && c.visibility !== 'hidden' && +c.opacity > 0.3; }).map((e) => e.getBoundingClientRect());
    let most = 0;
    for (const p of r(a)) for (const q of r(b)) most = Math.max(most, Math.max(0, Math.min(p.right, q.right) - Math.max(p.left, q.left)) * Math.max(0, Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top)));
    return most;
  }, [a, b]);
  async function fits(name, ...sels) {
    const bad = [];
    for (const s of sels) bad.push(...(await outside(s)));
    check(!bad.length, `${name}: fits the screen`, bad.length ? bad : '');
  }
  async function targets(name, root = '#ui') { const bad = await t.audit(root, 30); check(!bad.length, `${name}: touch targets`, bad.length ? bad : ''); }
  async function hud(name) {
    await t.step(0.8);
    await fits(name, '.hud .obj', '.hud .hparty', '.hud .mini', '.hud .zone', '.hud .btns', '.t-act', '.t-jump', '.t-run');
    const clash = [];
    for (const [a, b] of [['.hud .obj', '.hud .mini'], ['.hud .obj', '.btns button'], ['.hparty .chip', '.btns button'], ['.hparty .chip', '.tstick'], ['.btns button', '.t-act'], ['.t-act', '.tstick'], ['.tmark span', '.hud .obj'], ['.tmark span', '.hparty .chip'], ['.tmark span', '.hud .btns'], ['.tmark span', '.hud .mini']]) if ((await overlap(a, b)) > 20) clash.push(`${a} over ${b}`);
    check(!clash.length, `${name}: HUD parts don't overlap`, clash.length ? clash : '');
    await targets(name, '.hud');
  }
  async function menuLayout(name) {
    await t.step(0.8);
    await targets(name, '.overlay');
    const bad = await ev(() => {
      const m = [...document.querySelectorAll('.overlay .modal')].pop(), out = [];
      if (!m) return ['no menu'];
      const b = m.getBoundingClientRect();
      if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1) out.push('menu offscreen');
      for (const k of m.querySelectorAll('kbd')) if (k.getClientRects().length && getComputedStyle(k).visibility !== 'hidden') { out.push('key hint ' + k.textContent); break; }
      for (const e of m.querySelectorAll('h2, h3, h4, button, .bcase > *, .mbadges, .devol, .devol *')) {
        if (!e.getClientRects().length || e.closest('svg')) continue;
        const q = e.getBoundingClientRect();
        let clip = false; for (let p = e.parentElement; p && p !== m; p = p.parentElement) if (/(auto|scroll)/.test(getComputedStyle(p).overflowX)) { clip = true; break; }
        if (!clip && q.width && (q.left < b.left - 2 || q.right > b.right + 2)) out.push(`${e.tagName.toLowerCase()}.${e.className} sticks out`);
        if (e.matches('.bcase span, .bcase small, .ev') && e.scrollWidth > e.clientWidth + 3) out.push(`${e.textContent.trim()} overflows`);
      }
      return [...new Set(out)].slice(0, 6);
    });
    check(!bad.length, `${name}: layout fits`, bad.length ? bad : '');
  }

  /** Stands next to an NPC or point, facing it. */
  const near = (id, d = 1.6) => ev(async ([id, d]) => {
    const G = DBG.G, A = G.area, n = G.npcs.find((q) => q.id === id); if (!n) return false;
    const max = (n.r || 2.4) - 0.3, face = n.block?.yaw ?? n.yaw ?? 0;
    for (let r = Math.min(d, max); r <= max + 0.01; r += 0.6) for (let i = 0; i < 16; i++) {
      const a = face + (i % 2 ? Math.PI : 0) + (i >> 1) * 0.3927 * (i & 2 ? -1 : 1) , x = n.x + Math.sin(a) * r, z = n.z + Math.cos(a) * r;
      if (!A.inside(x, z) || A.blocked(x, z, 0.45)) continue;
      G.player.yaw = a + Math.PI; DBG.tp(x, z, A.indoor && !A.dungeon ? 0 : a); await DBG.adv(0.3);
      if (G.target?.id === id) return true;
    }
    return false;
  }, [id, d]);
  const prompt = () => ev(() => document.querySelector('.t-act b')?.textContent.trim() || '');
  async function use(id, name, d) {
    const ok = await near(id, d);
    if (!ok) { await ev((id) => DBG.talk(id), id); await settle(); check(false, `${name}: prompt offered`); return true; }
    await t.step(0.6);
    const label = await prompt();
    check(!!label, `${name}: prompt`, label);
    await fits(name, '.t-act');
    await shot(name + '-prompt');
    await tap('[data-t=act]');
    return true;
  }
  /** Taps through dialogue until a choice, a menu or free movement. */
  async function through(max = 80) {
    for (let i = 0; i < max; i++) {
      const k = await kind();
      if (k === 'say') { await ev(() => DBG.topUI().advance()); await t.step(0.1); await ev(() => DBG.topUI()?.advance?.()); await t.step(0.2); }
      else if (k === 'msg') { await t.step(0.25); await t.tapXY(t.w / 2, t.h * 0.4); await t.step(0.2); }
      else if (k) return k;
      else if (!(await ev(() => DBG.G.busy))) return '';
      else await t.step(0.3);
    }
    return 'timeout';
  }
  async function choice(name, pick) {
    if (!check((await through()) === 'choice', `${name}: choices shown`)) return false;
    await t.step(0.6); await t.sleep(550);
    await fits(name, '#ui > .choice', '.dialog');
    await targets(name, '#ui > .choice');
    const o = await overlap('#ui > .choice', '.dialog');
    check(o < 20, `${name}: choices clear of the dialogue`, o >= 20 ? Math.round(o) : '');
    await shot(name);
    await tap(pick === undefined ? '#ui > .choice button:last-child' : `#ui > .choice button[data-i="${pick}"]`);
    return true;
  }
  async function walk(sec = 0.6) {
    const p0 = await ev(() => [DBG.G.player.x, DBG.G.player.z]);
    const s = await t.at('.tstick', { strict: false });
    await t.down(1, s.x, s.y); await t.move(1, s.x, s.y - s.w / 2); await t.step(sec); await t.up(1); await t.step(0.3);
    return ev((p) => Math.hypot(DBG.G.player.x - p[0], DBG.G.player.z - p[1]), p0);
  }

  check(await ev(() => document.documentElement.classList.contains('mobile')), 'mobile mode is on');
  await t.step(0.3);

  if (want('world')) {
    await stage('surge', 'k_vermilion', { flags: { verm_arrived: 1 }, party: [...PARTY.slice(0, 5), ['sandslash', 40, ['cut']]] });
    await hud('vermilion'); await shot('vermilion');
    check((await walk()) > 1, 'stick walks');
    // the tree in front of the gym
    if (await use('blk_verm_tree', 'cut', 2.4)) {
      await choice('cut-ask', 0); await through();
      check(await ev(() => !!DBG.G.S.flags.b_verm_tree), 'Cut clears the tree');
    }
    // a door
    await ev(async () => {
      const p = DBG.G.campaign.AREAS.k_vermilion.portals.verm_center;
      DBG.G.player.yaw = p.yaw + Math.PI; DBG.tp(p.x + Math.sin(p.yaw) * 1.6, p.z + Math.cos(p.yaw) * 1.6, p.yaw); await DBG.adv(0.8);
    });
    check(/Enter/.test(await prompt()), 'door prompt', await prompt());
    await fits('door', '.t-act'); await shot('door-prompt');
    await tap('[data-t=act]');
    check(await t.until(() => DBG.G.area.id === 'verm_center' && !DBG.G.busy, 15), 'door leads inside');
    await hud('center'); await shot('center');

    await warp('ssanne'); await hud('ssanne'); await shot('ssanne');

    await stage('secretkey', 'k_sea');
    await hud('sea'); await shot('sea');
    const shore = await ev(async () => {
      const G = DBG.G, A = G.area, s = A.camp.start;
      for (let d = 0; d < 60; d += 1) for (let i = -6; i <= 6; i++) {
        const x = s.x + i * 2, z = s.z + d;
        if (!A.land(x, z) || A.blocked(x, z, 0.5) || !A.onWater(x, z + 2.5)) continue;
        G.player.yaw = 0; DBG.tp(x, z, Math.PI); await DBG.adv(0.5);
        if (G.target?.surf) return true;
      }
      return false;
    });
    if (check(shore, 'Surf prompt at the shore')) {
      await t.step(0.6); await fits('surf', '.t-act'); await shot('surf-prompt');
      await tap('[data-t=act]', 2);
      check(await t.until(() => DBG.G.campaign.surfing && !DBG.G.busy, 8), 'Surf boards');
      check((await walk(0.8)) > 1, 'stick steers on water');
      await hud('surfing'); await shot('surfing');
    }
  }

  if (want('choices')) {
    await stage('cut', 'k_route5', { flags: { verm_daycare: 1 } });
    await use('verm_keeper', 'daycare');
    if (await choice('daycare', 0)) { await choice('daycare-team'); await through(); }
    await stage('erika', 'cel_mart');
    await hud('store');
    await use('cel_stones', 'stones', 2.4); await choice('stones'); await through();
    await warp('gamecorner');
    await use('cel_prize', 'prizes', 2.4); await choice('prizes'); await through();
    await stage('surf', 'k_safari', { flags: { fuch_safari: 1 } });
    await use('fuch_lure_e', 'safari', 2.4); await choice('safari'); await through();
    await stage('blaine', 'cin_gym');
    const quiz = await ev(() => DBG.G.npcs.find((n) => n.prop === 'none' && /quiz|machine/i.test(n.id + n.label))?.id);
    if (check(!!quiz, 'quiz machine present')) { await use(quiz, 'quiz'); await choice('quiz'); await through(); }
  }

  if (want('menus')) {
    await stage('lorelei', 'k_saffron', { flags: { saff_arrived: 1, v_verm_center: 1, v_lav_center: 1, v_cel_center: 1, v_fuch_center: 1, v_saff_center: 1, v_cin_center: 1 } });
    await ev(() => { const S = DBG.G.S; Object.keys(DBG.G.campaign.api.DEX).forEach((id, i) => { if (!S.dex[id] && i % 2) S.dex[id] = 1; }); S.dex.vaporeon = 2; DBG.give('firestone', 2); DBG.give('tm_icebeam'); });
    const open = async (k) => { await tap('[data-m=menu]', 0.8); if (k) await tap(`.mainmenu [data-i="${k}"]`, 0.8); };
    const close = async () => { for (let i = 0; i < 3 && (await has('.overlay .close')); i++) await tap('.overlay .close', 0.6); await t.until(() => !DBG.G.busy, 3); };
    await hud('saffron');
    if (shots) await ev(() => DBG.draw());
    await open(); await menuLayout('menu'); await shot('menu', false);
    await tap('.mainmenu [data-i="card"]', 0.8); await menuLayout('card'); await shot('card', false); await close();
    await open('dex'); await menuLayout('dex');
    await tap('.drow[data-i="eevee"]', 0.8);
    await t.until(() => !document.querySelector('.stage.loading'), 10);
    check((await ev(() => document.querySelectorAll('[data-evo]').length)) >= 4, 'branching evolutions shown');
    await ev(() => document.querySelector('.etree')?.scrollIntoView({ block: 'center' }));
    await menuLayout('dex tree'); await shot('dex', false);
    await tap('[data-evo="vaporeon"]', 0.8);
    check(/Vaporeon/.test(await ev(() => document.querySelector('.dname h3')?.textContent)), 'evolution chip opens its entry');
    await close();
    await open('bag'); await menuLayout('bag'); await shot('bag', false); await close();
    await open('team'); await menuLayout('team'); await close();
    await open('map'); await menuLayout('map'); await shot('map', false);
    await tap('[data-mode="local"]', 0.6); await menuLayout('local map'); await shot('map-local', false);
    await close();
  }

  if (want('battle')) {
    await stage('surge', 'verm_gym', { flags: { b_verm_barrier: 1 } });
    await hud('gym');
    await use('surge', 'leader', 2);
    for (let i = 0; i < 40 && !(await ev(() => !!DBG.G.battle)); i++) { await ev(() => { const h = DBG.topUI(); h?.advance?.(); }); await t.step(0.2); }
    if (check(await ev(() => !!DBG.G.battle), 'gym battle starts')) {
      await t.until(() => !!document.querySelector('.versus, .bhud [class*=vs], .bhud [class*=cer]'), 5);
      await t.step(1); await shot('versus');
      await t.step(2.5); await shot('entrance');
      check((await through(150)) === 'menu', 'battle menu appears');
      check((await ev(() => DBG.G.battle.arena.biome)) === 'electric', 'gym arena loaded');
      await t.step(0.8); await t.sleep(550);
      await fits('battle', '.bcard', '.bmenu'); await targets('battle', '.bmenu'); await shot('battle');
      await tap('.bmenu [data-i=bag]', 0.6); await t.sleep(300); await targets('battle bag', '.bmenu'); await shot('battle-bag');
      await tap('.bmenu [data-i=back]', 0.6); await t.sleep(300);
      await tap('.bmenu [data-i=fight]', 0.6); await t.sleep(300); await targets('moves', '.bmenu'); await shot('moves');
      await tap('.bmenu .mv[data-i="0"]', 1.5); await shot('attack');
      await ev(() => { DBG.G.autoBattle = true; });
      for (let i = 0; i < 200 && (await ev(() => !!DBG.G.battle)); i++) {
        const k = await kind();
        if (k === 'menu') { await t.sleep(550); await tap('.bmenu [data-i=fight]', 0.5); await t.sleep(550); await tap('.bmenu .mv:not(.off)', 0.5); }
        else if (k === 'choice') { await t.sleep(550); await tap('#ui > .choice button:last-child'); }
        else { if (k === 'msg' && (await ev(() => /defeated/.test(DBG.G.battle?.msgEl.textContent)))) { await t.step(2); await shot('victory'); } await ev(() => DBG.adv(0.5)); }
      }
      await ev(() => { DBG.G.autoBattle = false; });
      check(!(await ev(() => !!DBG.G.battle)), 'battle ends');
      await quiet();
      check(await ev(() => DBG.G.S.badges.includes('thunder')), 'badge awarded');
    }
  }

  if (want('ending')) {
    await stage('after', 'e4_champion');
    await ev(() => { DBG.run(() => DBG.G.campaign.api.ending()); });
    const phase = (p) => t.until((p) => document.querySelector('.hof')?.dataset.phase === p, 20, p);
    if (check(await phase('hall'), 'Hall of Fame opens')) {
      await t.step(2); await fits('hall', '.hof-title', '.hof-skip'); await targets('hall', '.hof'); await shot('hall');
      await t.tapXY(t.w / 2, t.h / 2); await t.step(2);
      check(await has('.hof-card'), 'tap advances the Hall of Fame');
      await fits('hall card', '.hof-card', '.hof-dots'); await shot('hall-card');
      await tap('.hof-skip');
      check(await phase('summary'), 'Skip reaches the summary');
      await t.step(1.5); await fits('summary', '.hof-panel', '.hof [data-a=done]'); await targets('summary', '.hof'); await shot('summary');
      await tap('.hof [data-a=done]', 1);
      check(await t.until(() => !DBG.G.busy && !document.querySelector('.hof'), 8), 'ending closes');
    }
  }
}
