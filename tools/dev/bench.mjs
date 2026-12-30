#!/usr/bin/env node
// Frame cost benchmark against a running game.
//   node tools/dev/bench.mjs [--url http://127.0.0.1:5173] [--q high] [--views pallet,route1,...]
//        [--frames 120] [--pr 0.25|auto] [--json out.json] [--shots dir] [--size 960x540] [--detail]
//        [--eval "js run in the page after entering the world"] [--settle "async js run before each view is measured"]
//
// --pr auto leaves the pixel ratio to the game, so a preset's render scale applies.
//
// calls      draw calls as three.js counts them (one multi-draw = 1)
// subdraws   the same, counting every sub-draw inside a multi-draw
// cpu        median milliseconds of main-thread work per frame (update + render submission).
//            Rasterization is stubbed out while timing so software GL does not pollute it.
// startup    milliseconds from navigation until the game is ready.
// Needs playwright-core (sh tools/dev/setup.sh) and Chrome. Talks to the game only through ?debug.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args.splice(i, 2)[1]; };
const flag = (k) => { const i = args.indexOf('--' + k); if (i < 0) return false; args.splice(i, 1); return true; };

const VIEWS = {
  pallet: { x: 0, z: 160, yaw: 0 },
  route1: { x: 6, z: 104, yaw: 0 },
  viridian: { x: 0, z: 38, yaw: 0 },
  forest: { x: -27, z: -107.7, yaw: -1.5 },
  pewter: { x: 0, z: -176, yaw: 0 },
  cerulean: { x: 266, z: -212, yaw: -1.4 },
  bridge: { x: 292, z: -245, yaw: 0 },
  center: { area: 'v_center', x: 0, z: 1.5, yaw: 0 },
  battle: { area: 'world', x: 6, z: 104, yaw: 0, fight: { team: [['pidgey', 10]], biome: 'meadow' } },
};

const base = opt('url', 'http://127.0.0.1:5173'), q = opt('q', ''), names = opt('views', Object.keys(VIEWS).join(',')).split(',').filter(Boolean);
const frames = +opt('frames', 120), shots = opt('shots', ''), json = opt('json', ''), extra = opt('eval', ''), settle = opt('settle', '');
const [W, H] = opt('size', shots ? '960x540' : '640x360').split('x').map(Number);
const pr = opt('pr', shots ? '1' : '0.25'), detail = flag('detail');

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/tmp/dev/node_modules/playwright-core');
const chrome = process.env.CHROME || ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: chrome, args: [...(process.platform === 'linux' ? ['--use-angle=gl'] : []), '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.setDefaultTimeout(300000);
let errors = 0;
page.on('pageerror', (e) => { errors++; console.error('PAGEERROR', e.stack || e.message); });
page.on('console', (m) => { if (m.type() === 'error') { errors++; console.error('CONSOLE', m.text().slice(0, 600)); } });
await page.addInitScript(() => {
  let s = 20261230; Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let d; Object.defineProperty(window, 'DBG', { configurable: true, get: () => d, set: (v) => { d = v; v.G.manual = true; window.__ready = performance.now(); } });
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => (d?.G.manual ? setTimeout(() => f(performance.now()), 250) : raf(f));
});
const url = new URL(base); url.searchParams.set('debug', ''); if (pr !== 'auto') url.searchParams.set('pr', pr); if (q) url.searchParams.set('q', q);
await page.goto(url.href);
await page.waitForFunction(() => window.DBG, null, { polling: 100 });
const ev = (f, a) => page.evaluate(f, a);

function install() {
  const D = window.DBG, G = D.G, r = G.renderer, gl = r.getContext(), P = G.player, C = G.cam;
  const sleep = (ms) => new Promise((f) => setTimeout(f, ms));
  const md = gl.getExtension('WEBGL_multi_draw'), noop = () => {};
  const GLK = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear', 'blitFramebuffer'];
  const MDK = md ? ['multiDrawElementsWEBGL', 'multiDrawArraysWEBGL', 'multiDrawElementsInstancedWEBGL', 'multiDrawArraysInstancedWEBGL'].filter((k) => md[k]) : [];
  const saved = Object.fromEntries(MDK.map((k) => [k, md[k]]));
  const stub = (on) => { for (const k of GLK) { if (on) gl[k] = noop; else delete gl[k]; } for (const k of MDK) md[k] = on ? noop : saved[k]; };
  const tick = async (sec, dt = 1 / 30) => { for (const n of G.npcs) n.sight = 0; await D.adv(sec, dt); for (const n of G.npcs) n.sight = 0; };
  const clearPost = () => { Object.assign(D.POST, { impact: 0, flash: 0, aberration: 0, radialBlur: 0, wet: 0 }); D.POST.shock.t = 1; D.POST.shock.strength = 0; };
  const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
  const r2 = (v) => Math.round(v * 100) / 100;
  let entered = false;

  async function go(v) {
    const area = v.area || 'world';
    if (!entered) {
      entered = true;
      while (D.topUI()) D.popUI(D.topUI());
      const S = (G.S = D.newState()); S.starter = 'squirtle'; S.time = 3600;
      for (const f of ['mom', 'oakmet', 'rival1', 'parcel', 'dex', 'rival22', 'brock', 'fossil', 'rival3', 'misty', 't_nbr', 't_c2', 't_c3', 't_c4', 't_nb0', 't_nb1', 't_nb2', 't_nb3', 't_nb4']) S.flags[f] = 1;
      S.badges = ['boulder', 'cascade'];
      D.addMon(D.makeMon('squirtle', 20, { shiny: false, iv: 20 }));
      S.area = area; S.pos = { x: v.x, z: v.z }; S.yaw = v.yaw;
      Object.assign(G, { noEnc: true, autoDialog: true, autoChoice: 0 });
      let done = false; D.start(S).then(() => (done = true));
      for (let i = 0; !done; i++) { if (i > 3000) throw new Error('start timed out'); await tick(0.03); if (i % 3 === 2) await sleep(10); }
      G.areas.world.world?.cull?.flush?.();
    } else if (area !== G.area.id) D.place(area, v.x, v.z, v.yaw + Math.PI);
    P.vx = P.vz = 0; P.yaw = v.yaw + Math.PI; D.tp(v.x, v.z, v.yaw);
    const f = D.fol; if (f) { f.next = 1e9; f.act = f.goal = null; f.idle = 0; }
    await tick(1.5);
    if (v.fight) {
      D.fight(v.fight);
      for (let i = 0; !(G.battle && D.topUI()); i++) { if (i > 2000) throw new Error('battle timed out'); await tick(0.03); if (i % 10 === 9) await sleep(5); }
      await tick(1);
    }
    clearPost();
  }

  function count(detail) {
    const orig = r.renderBufferDirect, passes = {}, by = {};
    let calls = 0, sub = 0, tris = 0;
    r.renderBufferDirect = function (cam, sc, g, m, o, grp) {
      const c0 = r.info.render.calls, t0 = r.info.render.triangles;
      orig.call(this, cam, sc, g, m, o, grp);
      const c = r.info.render.calls - c0, t = r.info.render.triangles - t0, s = o.isBatchedMesh && c ? (o._subDraws ?? o._multiDrawCount) : c;
      calls += c; sub += s; tris += t;
      const p = !sc ? 'shadow' : cam.userData.waterReflection ? 'mirror' : cam.isOrthographicCamera ? 'post' : 'main';
      const e = (passes[p] ||= [0, 0, 0]); e[0] += c; e[1] += s; e[2] += Math.round(t);
      if (detail) {
        let top = o; while (top.parent && !top.parent.isScene) top = top.parent;
        let k = o.isSkinnedMesh ? 'characters' : (o.name || o.parent?.name || top.name || top.type).replace(/[\d_-]+$/, '');
        if (!o.parent) k = 'post';
        const b = (by[k] ||= [0, 0, 0]); b[0] += c; b[1] += s; b[2] += Math.round(t);
      }
    };
    try { D.draw(); } finally { r.renderBufferDirect = orig; }
    const out = { calls, sub, tris: Math.round(tris), passes, programs: r.info.programs.length };
    if (detail) out.by = Object.entries(by).sort((a, b) => b[1][2] - a[1][2]).slice(0, 18);
    return out;
  }

  async function time(n) {
    const up = [], dr = [], all = [], y0 = C.yaw;
    for (let i = 0; i < n + 20; i++) {
      if (!G.battle) C.yaw = y0 + Math.sin(i / 15) * 0.25;
      let t = performance.now(); const p = D.adv(0.008, 1 / 60); const a = performance.now() - t; await p;
      t = performance.now(); D.draw(); const b = performance.now() - t;
      if (i >= 20) { up.push(a); dr.push(b); all.push(a + b); }
    }
    C.yaw = y0;
    return { cpu: r2(med(all)), update: r2(med(up)), submit: r2(med(dr)), mean: r2(all.reduce((s, v) => s + v, 0) / all.length) };
  }

  window.BENCH = {
    go, stub,
    async measure(n, detail) {
      stub(true);
      try { D.draw(); D.draw(); const c = count(detail); return n > 0 ? { ...c, ...(await time(n)) } : c; } finally { stub(false); }
    },
    shot() { document.getElementById('ui').style.visibility = 'hidden'; D.U.uTime.value = 20; clearPost(); D.draw(); clearPost(); D.draw(); },
  };
}
await ev(install);
const res = { url: url.href, startup: Math.round(await ev(() => window.__ready)), size: await ev(() => [DBG.G.renderer.domElement.width, DBG.G.renderer.domElement.height]), views: {} };
console.log(`startup ${res.startup} ms  ${res.size.join('x')}  (${url.search})`);
if (shots) fs.mkdirSync(shots, { recursive: true });
console.log('view'.padEnd(10), 'calls'.padStart(6), 'subdraws'.padStart(9), 'tris(k)'.padStart(8), 'cpu ms'.padStart(7), 'update'.padStart(7), 'submit'.padStart(7), '  main/shadow/mirror calls');
let first = true;
for (const n of names) {
  if (!VIEWS[n]) throw new Error('unknown view ' + n);
  await ev((v) => BENCH.go(v), VIEWS[n]);
  if (first && extra) await ev(`(async () => { ${extra} })()`);
  first = false;
  if (settle) await ev(`(async () => { ${settle} })()`);
  const m = (res.views[n] = await ev(([f, d]) => BENCH.measure(f, d), [frames, detail]));
  const pc = (k) => m.passes[k]?.[0] ?? 0;
  console.log(n.padEnd(10), String(m.calls).padStart(6), String(m.sub).padStart(9), String(Math.round(m.tris / 1000)).padStart(8), String(m.cpu ?? '-').padStart(7), String(m.update ?? '-').padStart(7), String(m.submit ?? '-').padStart(7), `  ${pc('main')}/${pc('shadow')}/${pc('mirror')}`);
  if (detail) for (const [k, v] of m.by) console.log(`    ${k.padEnd(28)} ${String(v[0]).padStart(4)} ${String(v[1]).padStart(6)} ${String(Math.round(v[2] / 1000)).padStart(6)}k`);
  if (shots) { await ev(() => BENCH.shot()); await page.screenshot({ path: path.join(shots, n + '.png') }); }
}
const errs = await ev(() => DBG.G.errors || []);
for (const e of errs) { errors++; console.error('GAME ERROR', e); }
if (json) fs.writeFileSync(json, JSON.stringify(res, null, 1));
await browser.close();
process.exit(errors ? 1 : 0);
