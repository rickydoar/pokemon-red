// Checks poison damage outside battle: rate, fainting, whiteout and Antidotes.
// node tools/dev/shot.mjs '?debug&low' /tmp/out tools/dev/poison-test.mjs --w 480 --h 270
import { enter } from './game.mjs';

export default async (api) => {
  const ev = api.eval;
  let failed = 0;
  const check = (ok, what, info = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${info === '' ? '' : ' ' + JSON.stringify(info)}`); if (!ok) failed++; };
  await enter(api, { x: 0, z: 150, party: [['squirtle', 30], ['pikachu', 30], ['pidgey', 30]] });

  await ev(async () => {
    const G = DBG.G, P = G.player;
    const { POISON_EVERY } = await import('/src/poison.js'), { addSfx, initAudio } = await import('/src/audio.js');
    const T = (window.T = { every: POISON_EVERY, sounds: 0, dir: -1 });
    initAudio(); addSfx('poison', () => T.sounds++);
    T.reset = (...st) => { DBG.heal(); G.S.party.forEach((m, i) => (m.status = st[i] || null)); G.refreshHud(); G.log = []; };
    T.hp = () => G.S.party.map((m) => m.hp);
    T.lost = () => G.S.party.map((m) => m.stats.hp - m.hp);
    T.home = async () => { DBG.tp(0, 150); await DBG.adv(0.1); };
    // Walks up and down the middle of Pallet Town until `dist` is covered or something interrupts.
    T.walk = async (dist) => {
      let d = 0;
      for (let i = 0; i < 2000 && d < dist && !G.busy; i++) {
        if (P.z < 136) T.dir = 1; else if (P.z > 158) T.dir = -1;
        const x = P.x, z = P.z; G.steer = { x: 0, z: T.dir }; await DBG.adv(0.05); d += Math.hypot(P.x - x, P.z - z);
      }
      G.steer = null; return d;
    };
    T.settle = async () => { for (let i = 0; i < 400 && G.busy; i++) { DBG.topUI()?.advance?.(); await DBG.adv(0.05); await new Promise((r) => setTimeout(r, 2)); } };
    T.press = async (k) => { DBG.press(k); await DBG.adv(0.2); };
    T.click = async (sel) => { document.querySelector(sel).click(); await DBG.adv(0.2); };
    await T.home();
  });

  let r = await ev(async () => {
    T.reset('psn', 'psn', 'brn'); await DBG.adv(5); const idle = T.lost();
    await T.walk(T.every - 1.5); const early = T.lost();
    await T.walk(3); const one = T.lost(), flash = document.querySelector('.poisonflash').classList.contains('on');
    const bar = parseFloat(document.querySelector('.hparty .bar i').style.width), sounds = T.sounds;
    await T.walk(T.every * 3); await DBG.adv(1.5);
    return { idle, early, one, flash, bar, sounds, four: T.lost(), after: document.querySelector('.poisonflash').classList.contains('on') };
  });
  check(r.idle.every((v) => !v), 'standing still costs nothing', r.idle);
  check(r.early.every((v) => !v), 'no damage before four steps', r.early);
  check(r.one.join() === '1,1,0', 'each poisoned member loses 1 HP', r.one);
  check(r.flash && !r.after && r.sounds === 1, 'one flash and one sound per tick', r);
  check(r.bar < 100, 'the HUD bar drops', r.bar);
  check(r.four.join() === '4,4,0', 'damage repeats at the same rate', r.four);

  r = await ev(async () => { await T.press('KeyP'); const hp = T.hp()[0]; await T.walk(T.every * 2); const same = T.hp()[0] === hp; await T.press('Escape'); await T.settle(); return same; });
  check(r, 'no damage in menus');

  // Antidote from the Mart, used from the bag
  r = await ev(async () => {
    const G = DBG.G, S = G.S; await T.home(); T.reset('psn', 'par');
    const money = S.money; DBG.run(() => G.openShop()); await DBG.adv(0.3);
    await T.click('[data-i="antidote"]'); await T.press('Enter'); await T.press('Escape'); await T.settle();
    const bought = S.bag.antidote, paid = money - S.money;
    await T.press('KeyB'); await T.click('[data-i="antidote"]');
    const off = [...document.querySelectorAll('.pcard')].map((c) => c.classList.contains('off'));
    await T.click('.pcard[data-i="1"]'); const kept = S.party[1].status;
    await T.click('.pcard[data-i="0"]'); const said = G.log.at(-1); await T.press('Enter'); await T.press('Enter'); await T.press('Escape'); await T.settle();
    await T.walk(T.every * 2);
    return { bought, paid, off, kept, said, status: S.party[0].status, left: S.bag.antidote || 0, lost: T.lost() };
  });
  check(r.bought === 1 && r.paid === 100, 'the Mart sells Antidotes', r);
  check(r.off.join() === 'false,true,true' && r.kept === 'par', 'an Antidote only works on poison', r.off);
  check(!r.status && !r.left && r.lost.every((v) => !v), 'an Antidote from the bag stops the damage', r.said);

  r = await ev(async () => {
    const { useItem } = await import('/src/data.js'), { canUse } = await import('/src/battle.js');
    const m = DBG.makeMon('pidgey', 10); m.status = 'brn';
    return [canUse(m, 'antidote'), canUse(m, 'fullheal'), !!useItem(m, 'fullheal'), m.status];
  });
  check(r.join() === 'false,true,true,', 'Full Heal still cures anything', r);

  // one member faints
  r = await ev(async () => {
    const G = DBG.G, S = G.S; await T.home(); T.reset('psn'); S.party[0].hp = 1;
    await T.walk(T.every * 2); const line = DBG.topUI()?.text; await T.settle(); await DBG.adv(0.5);
    return { line, hp: S.party[0].hp, status: S.party[0].status, fol: DBG.fol?.m.id, area: G.area.id };
  });
  check(r.line === 'Squirtle fainted!' && r.hp === 0 && !r.status && r.fol === 'pikachu' && r.area === 'world', 'a member faints and the next one follows', r);

  // the whole party faints
  r = await ev(async () => {
    const G = DBG.G, S = G.S; await T.home(); T.reset('psn', null, 'psn'); S.respawn = 'v_center'; S.money = 1000;
    S.party[0].hp = 1; S.party[1].hp = 0; S.party[2].hp = 1;
    await T.walk(T.every * 2); await T.settle();
    return { log: G.log, area: G.area.id, money: S.money, lost: T.lost(), clean: S.party.every((m) => !m.status) };
  });
  check(r.area === 'v_center' && r.money === 950 && r.clean && r.lost.every((v) => !v) && r.log.some((l) => /out of usable/.test(l)) && r.log.some((l) => /hurried back/.test(l)), 'losing the whole party whites out', r);

  // the autopilot carries on through a faint and a whiteout
  r = await ev(async () => {
    const G = DBG.G, S = G.S; Object.assign(G, { autoDialog: true, autoBattle: true, noRender: true }); DBG.clock.skip = true;
    DBG.place('world', 0, 150, Math.PI); await DBG.adv(0.2); T.reset('psn'); S.party[0].hp = 1;
    DBG.goal = { area: 'world', x: 0, z: 100 };
    await DBG.auto(10); await T.settle(); await DBG.auto(10);
    const reached = Math.hypot(G.player.x, G.player.z - 100) < 3, down = S.party[0].hp === 0;
    T.reset('psn', 'psn', 'psn'); S.party.forEach((m) => (m.hp = 1)); DBG.goal = { area: 'world', x: 0, z: 140 };
    await DBG.auto(10); await T.settle(); DBG.goal = null;
    return { down, reached, area: G.area.id, err: G.errors };
  });
  check(r.down && r.reached && r.area === 'v_center' && !r.err, 'the autopilot handles fainting and whiteouts', r);

  // a lost battle still whites out
  r = await ev(async () => {
    const G = DBG.G, S = G.S; DBG.place('world', 0, 150, Math.PI); T.reset(); S.money = 1000; S.party.forEach((m) => (m.hp = 1)); DBG.goal = { area: 'world', x: 0, z: 140 };
    DBG.fight({ team: [['snorlax', 80, ['bodyslam']]], trainer: { name: 'Test', look: 'coach', smart: 1, prize: 10 } });
    for (let i = 0; i < 20 && G.busy; i++) await T.settle();
    return { area: G.area.id, money: S.money, losses: S.stats.losses, err: G.errors };
  });
  check(r.area === 'v_center' && r.money === 950 && r.losses === 1 && !r.err, 'a lost battle whites out as before', r);

  console.log(failed ? `FAIL ${failed}` : 'PASS');
  if (failed) throw new Error(`${failed} checks failed`);
};
