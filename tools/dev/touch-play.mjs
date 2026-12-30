// Touch controls, HUD, dialogue and trailer. Run with tools/dev/touch.mjs.
import { enter } from './game.mjs';

export default async (t) => {
  const st = () => t.eval(() => { const G = DBG.G, P = G.player, C = G.cam; return { x: P.x, z: P.z, sp: Math.hypot(P.vx, P.vz), yaw: P.yaw, cyaw: C.yaw, pitch: C.pitch, dist: C.dist, air: DBG.play.jump.phase, busy: G.busy, area: G.area?.id }; });
  const shots = !process.env.NOSHOTS;
  const shot = (n) => (shots ? t.shot(n) : null);
  const audit = async (n, root) => { const bad = await t.audit(root); t.check(!bad.length, `${n}: buttons fit`, bad.length ? bad : ''); };

  t.check(await t.eval(() => document.documentElement.classList.contains('mobile')), 'touch mode detected');
  await t.eval(() => { const AC = window.AudioContext; window.__ac = []; window.AudioContext = class extends AC { constructor(...a) { super(...a); window.__ac.push(this); } }; });
  await t.step(1.2); await shot('title'); await audit('title');
  await t.tapXY(t.w - 20, t.h * 0.45); await t.sleep(300);
  t.check(await t.eval(() => window.__ac[0]?.state) === 'running', 'audio unlocked by first touch');

  await t.tap('[data-i=new]'); await t.step(0.5); await shot('names');
  await t.tap('.names .bk'); await t.step(0.4);

  await enter(t, { area: 'world', x: -2.5, z: 167, party: [['squirtle', 20], ['pikachu', 18], ['charizard', 36], ['butterfree', 15], ['geodude', 14], ['abra', 12]] });
  await t.step(1.5); await shot('hud'); await audit('hud', '.hud');

  const s = await t.at('.tstick', { strict: false }), R = s.w / 2;
  const home = () => t.eval(() => { DBG.tp(-2.5, 160, 0); DBG.G.player.vx = DBG.G.player.vz = 0; });
  await home(); await t.step(0.2);

  // full push forward
  let a = await st();
  await t.down(1, s.x, s.y); await t.move(1, s.x, s.y - R); await t.step(0.8);
  let b = await st();
  t.check(b.z < a.z - 2.5 && Math.abs(b.x - a.x) < 0.3, 'stick forward moves north', [a.z, b.z]);
  t.check(b.sp > 5.5 && b.sp < 6.5, 'full push runs', b.sp);
  await shot('moving');
  await t.move(1, s.x, s.y - R * 0.35); await t.step(0.6);
  b = await st(); t.check(b.sp > 1.5 && b.sp < 4.5, 'gentle push walks', b.sp);
  await t.move(1, s.x, s.y - R);
  // multi-touch: jump and sprint while moving
  let p = await t.at('[data-t=jump]');
  await t.down(2, p.x, p.y); await t.step(0.25); await t.up(2);
  b = await st(); t.check(b.air === 'air' && b.sp > 4, 'jump while moving', b);
  await t.step(0.8);
  await t.tap('[data-t=run]'); await t.step(0.8);
  b = await st(); t.check(b.sp > 10, 'sprint toggles on while moving', b.sp);
  await t.tap('[data-t=run]'); await t.step(0.8);
  b = await st(); t.check(b.sp < 6.5, 'sprint toggles off', b.sp);
  await t.up(1); await t.step(0.6);
  t.check((await st()).sp < 0.2, 'release stops');

  // analog follow camera: hold right with thumb wobble
  await home(); await t.step(0.2); a = await st();
  await t.down(1, s.x, s.y); await t.move(1, s.x + R, s.y);
  for (let i = 0; i < 12; i++) { await t.move(1, s.x + R, s.y + (i % 2 ? 2 : -2)); await t.step(0.1); }
  b = await st();
  t.check(b.x > a.x + 4 && Math.abs(b.z - a.z) < 0.6, 'held sideways input keeps a straight path', [b.x - a.x, b.z - a.z]);
  t.check(b.cyaw < a.cyaw - 0.6, 'camera follows behind', b.cyaw);
  // roll the stick back to forward: keep heading into the screen
  for (let i = 1; i <= 6; i++) { const g = (i / 6) * Math.PI / 2; await t.move(1, s.x + Math.cos(g) * R, s.y - Math.sin(g) * R); await t.step(0.05); }
  await t.step(0.4);
  const rel = await t.eval(() => { const d = DBG.chase.goal - (DBG.G.cam.yaw + Math.PI); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); });
  t.check(rel < 0.5, 'sweeping to forward aims into the view', rel);
  await t.up(1); await t.step(0.5);

  // orbit and zoom
  const cx = t.w * 0.62, cy = t.h * 0.45;
  a = await st(); await t.drag(cx, cy, cx - 80, cy + 20); await t.step(0.1); b = await st();
  t.check(b.cyaw > a.cyaw + 0.3 && b.pitch > a.pitch, 'drag orbits', [b.cyaw - a.cyaw, b.pitch - a.pitch]);
  a = b; await t.pinch(t.w / 2, t.h * 0.42, 60, 160); await t.step(0.1); b = await st();
  t.check(b.dist < a.dist - 1, 'pinch out zooms in', [a.dist, b.dist]);
  a = b; await t.pinch(t.w / 2, t.h * 0.42, 160, 60); await t.step(0.1); b = await st();
  t.check(b.dist > a.dist + 1, 'pinch in zooms out', [a.dist, b.dist]);
  t.check(Math.hypot(b.x - a.x, b.z - a.z) < 0.1, 'pinch does not move the player');
  // orbit while moving
  await home(); await t.step(0.2); a = await st();
  await t.down(1, s.x, s.y); await t.move(1, s.x, s.y - R); await t.step(0.2);
  await t.drag(cx, cy, cx + 60, cy); await t.step(0.2); b = await st();
  t.check(b.cyaw < a.cyaw - 0.2 && b.sp > 3, 'orbit while moving', b.cyaw - a.cyaw);
  await t.up(1); await t.step(0.4);

  // HUD shortcuts
  await t.tap('[data-m=mute]'); await t.step(0.1); t.check(await t.eval(() => DBG.audio.muted), 'mute button');
  await t.tap('[data-m=mute]'); await t.step(0.1); t.check(!(await t.eval(() => DBG.audio.muted)), 'unmute button');
  for (const [sel, want] of [['[data-m=menu]', 'Red'], ['[data-m=team]', 'Pokémon'], ['[data-m=bag]', 'Bag'], ['[data-m=map]', 'Map of Kanto'], ['.mini', 'Map of Kanto']]) {
    await t.tap(sel); await t.step(0.5);
    t.check(await t.eval(() => DBG.topUI()?.title) === want, `${sel} opens ${want}`);
    await t.tap('.overlay .close'); await t.step(0.5);
    t.check(!(await st()).busy, `${sel} closes`);
  }
  await t.tap('[data-m=menu]'); await t.step(0.8); await t.tap('[data-i=unstick]'); await t.step(0.3);
  t.check(await t.eval(() => document.getElementById('toasts')?.textContent.includes('safe ground')), 'Unstick in the menu moves the player');

  // interact and dialogue
  await t.eval(() => { const n = DBG.G.npcs.find((n) => n.id === 't2'); n.wander = 0; DBG.tp(n.x, n.z + 1.8, 0); DBG.G.player.yaw = Math.PI; });
  await t.step(3.5);
  t.check(await t.eval(() => document.querySelector('[data-t=act] b').textContent) === 'Talk', 'contextual action says Talk');
  await shot('interact');
  await t.tap('[data-t=act]'); await t.step(0.1);
  const line = await t.eval(() => DBG.topUI()?.text);
  t.check(/Tap the map button/.test(line || ''), 'action opens dialogue with touch wording', line);
  await t.tapXY(t.w / 2, t.h * 0.3); await t.step(1.5);
  t.check(await t.eval(() => document.querySelector('.dialog').classList.contains('done')), 'tap anywhere completes the line');
  await shot('dialogue');
  await t.tap('.dialog'); await t.step(1);
  t.check(!(await st()).busy, 'tap on dialogue closes it');

  await t.eval(async () => { const ui = await import('/src/ui.js'); DBG.run(async () => { window.__ans = await ui.ask('Professor Oak', 'Take Squirtle as your partner?'); }); });
  await t.step(0.6); await t.sleep(350); await shot('choice'); await audit('choice');
  await t.tap('.choice button[data-i="1"]'); await t.step(0.3);
  t.check(await t.eval(() => window.__ans) === false, 'choice by tap');

  await t.eval(async () => { const ui = await import('/src/ui.js'), b = await import('/src/battle.js'); DBG.run(() => ui.choose('', 'Wartortle wants to learn Hydro Pump (water, power 110). Forget which move?', [...['watergun', 'tackle', 'bubble', 'bite'].map((id) => ({ value: id, html: b.moveLine(id) })), { value: -1, html: "<b>Don't learn Hydro Pump</b>" }], { back: -1 })); });
  await t.step(0.6); await t.sleep(350); await shot('choice-moves'); await audit('move choice');
  await t.tap('.choice button[data-i="4"]'); await t.step(0.3);

  await t.eval(async () => { const ui = await import('/src/ui.js'); DBG.run(async () => { await DBG.G.celebrate('item', 'dex'); await ui.say('', 'You received the Pokédex!'); }); });
  await t.step(2); await shot('reward');
  t.check(await t.eval(() => /menu/.test(document.querySelector('.reward p')?.textContent)), 'reward card uses touch wording');
  await t.tapXY(t.w / 2, t.h * 0.5); await t.step(1);

  // indoors
  await t.eval(() => DBG.warp('home')); await t.until(() => DBG.G.area.id === 'home' && !DBG.G.busy); await t.step(1);
  a = await st(); await t.down(1, s.x, s.y); await t.move(1, s.x + R * 0.5, s.y - R); await t.step(0.4); b = await st(); await t.up(1);
  t.check(b.x > a.x + 0.2 && b.z < a.z - 0.5, 'analog diagonal indoors', [b.x - a.x, b.z - a.z]);
  await t.step(0.5); await shot('indoors');

  t.check(await t.eval(() => scrollX === 0 && scrollY === 0 && visualViewport.scale === 1), 'page did not scroll or zoom');

  // trailer
  await t.eval(() => { DBG.run(() => DBG.G.toTitle()); }); await t.until(() => DBG.G.mode === 'title' && !DBG.G.busy); await t.step(1.2);
  await t.tap('[data-i=trailer]'); await t.until(() => DBG.G.trailerShot === 'aerial'); await t.step(1.5); await shot('trailer');
  await t.tap('.tskip');
  t.check(await t.until(() => !DBG.G.trailer && DBG.G.mode === 'title', 20), 'skip leaves the trailer');
  t.check(await t.eval(() => !DBG.clock.skip && !DBG.G.autoBattle), 'skip restores the clock');
  await t.step(1.2);
  await t.tap('[data-i=show]'); await t.until(() => DBG.G.showcase && DBG.G.mode === 'play' && !!DBG.G.area); await t.step(1.5);
  t.check(await t.eval(() => document.querySelector('.tpad').classList.contains('live')), 'showcase starts with touch controls');
};
