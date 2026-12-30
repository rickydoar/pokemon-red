// Walks through the graphics menu with keyboard and mouse, then reloads and checks that play resumes.
// node tools/dev/shot.mjs '?debug&pr=0.5' /tmp/gfx tools/dev/gfx-check.mjs --w 1280 --h 720
import { enter } from './game.mjs';

const KEY = 'pokemon-red-3d-graphics-v1';
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) throw new Error(m); };

export default async function (api) {
  const { eval: ev, page, step, shot } = api;
  const hook = () => ev(() => { window.GFX = DBG.gfx; });
  const S = () => ev(() => ({ ...GFX.settings, knobs: { ...GFX.knobs }, pending: GFX.pending, w: DBG.G.renderer.domElement.width }));
  const key = async (k) => { await page.keyboard.press(k); await step(0.1); };
  const focus = () => ev(() => document.querySelector('.gfxm .focus')?.dataset.i);
  await hook(); await step(1.2);
  await shot('title');
  await page.click('.tmenu [data-i=gfx]'); await step(0.6);
  ok(await focus() === 'preset', 'opens from the title screen');
  await shot('title-menu');
  await key('Escape');
  ok(await ev(() => !document.querySelector('.gfxm') && !!document.querySelector('.tmenu')), 'closes back to the title screen');

  await enter(api, { x: 6, z: 104 });
  await step(5);
  await key('Escape'); await step(0.6);
  await shot('main-menu');
  await page.click('.mainmenu [data-i=gfx]'); await step(0.6);
  ok(await focus() === 'preset', 'opens from the in-game menu');
  await shot('menu');
  await key('ArrowLeft');
  let s = await S();
  ok(s.preset === 'fine' && !s.pending && s.knobs.dist < 1, 'left arrow lowers the preset live');
  await page.click('[data-i=preset] [data-d="1"]'); await step(0.1);
  s = await S();
  ok(s.preset === 'high' && s.knobs.dist === 1 && s.knobs.refl === null, 'clicking the arrow restores High');
  await key('ArrowDown');
  ok(await focus() === 'scale', 'down arrow moves to render scale');
  await key('ArrowLeft');
  ok((await S()).scale === 95 && await focus() === 'scale', 'render scale changes and keeps focus');
  await page.click('[data-i=shadow] [data-j="0"]'); await step(0.1);
  ok((await S()).shadow === 'off', 'clicking a pip sets shadows off');
  await shot('shadows-off');
  await page.click('[data-i=post] [data-j="0"]'); await page.click('[data-i=aa] [data-j="0"]'); await step(0.1);
  await shot('effects-off');
  await page.click('[data-i=fps]'); await step(0.1);
  ok(await ev(() => !!document.querySelector('.gfx-fps')), 'FPS counter appears');
  await page.click('[data-i=reset]'); await step(0.1);
  s = await S();
  ok(s.preset === 'high' && s.shadow === 'high' && !s.fps && await ev((k) => !localStorage.getItem(k), KEY), 'reset clears stored settings');
  await page.click('[data-i=preset] [data-j="3"]'); await step(0.3);
  s = await S();
  ok(s.preset === 'medium' && s.pending && s.knobs.refl === 'off', 'Medium applies live and asks for a reload');
  await shot('pending');
  const pos = await ev(() => ({ x: DBG.G.player.x, z: DBG.G.player.z }));
  await Promise.all([page.waitForNavigation(), page.click('[data-i=reload]')]);
  await page.waitForFunction(() => window.DBG);
  await hook();
  for (let i = 0; i < 100 && !(await ev(() => DBG.G.mode === 'play' && !!DBG.G.area)); i++) { await step(0.1); await page.waitForTimeout(20); }
  await step(1.5);
  const r = await ev(async () => ({ k: GFX.builtK, x: DBG.G.player.x, z: DBG.G.player.z, mode: DBG.G.mode, url: location.search }));
  s = await S();
  ok(r.k === 0.7 && s.preset === 'medium' && !s.pending && s.knobs.dist === 1, 'reload builds the world at Medium');
  ok(r.mode === 'play' && Math.hypot(r.x - pos.x, r.z - pos.z) < 1, 'play resumes at the same spot');
  await key('KeyG'); await step(0.6);
  ok(await focus() === 'preset', 'G opens the menu');
  await shot('after-reload');
  await ev(() => localStorage.clear());
}
