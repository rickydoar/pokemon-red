#!/usr/bin/env node
// Frame cost, startup and memory of the later campaign.
//   node tools/dev/campaign-bench.mjs [--q high,low] [--ch vermilion,league] [--areas k_route5,ssanne]
//        [--views 4] [--at 'k_route5:0,10,3.14;ssanne:0,0,0'] [--frames 0] [--detail] [--shots dir]
//        [--arenas [all|sea,ice]] [--jobs 2] [--json out.json] [--compare old.json] [--strict]
//   node tools/dev/campaign-bench.mjs --startup [--runs 3] [--against url|dir] [--cpu 4] [--net 20]
//   node tools/dev/campaign-bench.mjs --tour [area,area,...] [--fight]
//   Source: --url http://127.0.0.1:5173, or --dist dist to serve a production build.
//
// Default: builds every campaign area just before its chapter's first story step and measures several
// views spread over its floor. Views are chosen from the area data, so runs are comparable.
// calls, subdraws and tris are counted as in bench.mjs; --frames adds median CPU milliseconds.
// Outliers are views above the budget for their kind (land, dungeon, room, arena) and well above its median.
// --strict exits 1 when there are outliers.
// --startup: time from navigation until the game is ready, script bytes fetched, and memory at the title
//   screen and in Pallet Town. Works on builds without the campaign. --cpu slows the CPU, --net caps Mbit/s.
// --tour: walks through areas (and with --fight battles in each area's arena) and reports memory after each.
// Memory is read after a forced collection: heap (JS objects and typed arrays) and gpu (WebGL buffers,
// textures and renderbuffers, estimated from their sizes).
// Needs playwright-core (sh tools/dev/setup.sh) and Chrome. Talks to the game only through ?debug.
import { createRequire } from 'module';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { AREA_INFO, STEPS } from '../../src/campaign/world.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args.splice(i, 2)[1]; };
const flag = (k) => { const i = args.indexOf('--' + k); if (i < 0) return false; args.splice(i, 1); return true; };
const maybe = (k, d) => { const i = args.indexOf('--' + k); if (i < 0) return null; return args[i + 1] && !args[i + 1].startsWith('--') ? args.splice(i, 2)[1] : (args.splice(i, 1), d); };
const list = (s) => (s || '').split(',').filter(Boolean);

const TOUR = ['k_route5', 'k_vermilion', 'ssanne', 'verm_gym', 'diglett', 'k_route9', 'rocktunnel', 'k_lavender', 'tower1', 'k_celadon', 'cel_gym', 'hideout1', 'k_cycling', 'k_fuchsia', 'k_safari', 'k_saffron', 'silph1', 'saff_gym', 'k_sea', 'seafoam', 'k_cinnabar', 'cin_gym', 'k_route23', 'e4_lorelei'];
const ARENAS = ['meadow', 'forest', 'autumn', 'rock', 'cave', 'river', 'water', 'champion', 'dojo', 'earth', 'electric', 'garden', 'hideout', 'ice', 'league', 'mansion', 'office', 'psychic', 'savanna', 'sea', 'ship', 'tower', 'volcano'];
// Ceilings at High, a little above the heaviest views of the first chapter. Lower presets scale them.
const BUDGET = { land: [400, 2.2e6], dungeon: [220, 1.2e6], room: [180, 1.2e6], arena: [180, 1.3e6] };
const SCALE = { minimum: 0.5, low: 0.6, modest: 0.7, medium: 0.8, balanced: 0.9, fine: 0.95, high: 1, ultra: 1.3 };

const startup = flag('startup'), tour = maybe('tour', TOUR.join(',')), arenas = maybe('arenas', 'all');
const qualities = list(opt('q', startup || tour ? 'high' : 'high,low'));
const chapters = list(opt('ch', '')), only = list(opt('areas', '')), at = opt('at', '');
const nViews = +opt('views', 4), frames = +opt('frames', 0), jobs = +opt('jobs', 1), runs = +opt('runs', 3);
const cpu = +opt('cpu', 1), net = +opt('net', 0), shots = opt('shots', ''), json = opt('json', ''), compare = opt('compare', '');
const detail = flag('detail'), strict = flag('strict'), fight = flag('fight'), step = opt('step', ''), extra = opt('eval', '');
const [W, H] = opt('size', shots ? '960x540' : '640x360').split('x').map(Number);
const pr = opt('pr', shots ? '1' : '0.25');

// ---------- static server for production builds ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.wasm': 'application/wasm' };
function serve(dir) {
  const root = path.resolve(dir);
  if (!fs.existsSync(path.join(root, 'index.html'))) throw new Error(`${dir} has no index.html; run npm run build first`);
  const srv = http.createServer((req, res) => {
    let f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!f.startsWith(root)) { res.writeHead(403).end(); return; }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    fs.readFile(f, (e, b) => { if (e) { res.writeHead(404).end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'content-length': b.length }); res.end(b); });
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => { srv.unref(); r(`http://127.0.0.1:${srv.address().port}/`); }));
}
const source = (s) => (/^https?:/.test(s) ? s : serve(s));
const base = await source(opt('dist', '') || opt('url', 'http://127.0.0.1:5173'));
const againstArg = opt('against', ''), against = againstArg ? await source(againstArg) : '';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/tmp/dev/node_modules/playwright-core');
const chrome = process.env.CHROME || ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => fs.existsSync(p));
const launch = () => chromium.launch({ executablePath: chrome, args: [...(process.platform === 'linux' ? ['--use-angle=gl'] : []), '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--mute-audio'] });
let errors = 0;

// ---------- in the page ----------
function init(track) {
  let s = 20261230; Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  performance.setResourceTimingBufferSize(20000);
  let d; Object.defineProperty(window, 'DBG', { configurable: true, get: () => d, set: (v) => { d = v; v.G.manual = true; window.__ready = performance.now(); } });
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => (d?.G.manual ? setTimeout(() => f(performance.now()), 250) : raf(f));
  if (!track) return;
  // Rough tally of live WebGL storage.
  const P = WebGL2RenderingContext.prototype, size = new Map(), bound = {};
  const M = (window.__gpu = { buf: 0, tex: 0, rb: 0 });
  const put = (o, k, n, add) => { if (!o) return; const was = size.get(o) || 0, now = add ? was + n : n; size.set(o, now); M[k] += now - was; };
  const wrap = (name, f) => { const o = P[name]; P[name] = function (...a) { f.call(this, a); return o.apply(this, a); }; };
  const BPP = { 0x8229: 1, 0x822b: 2, 0x822d: 2, 0x822e: 4, 0x822f: 4, 0x8230: 8, 0x881a: 8, 0x881b: 8, 0x8814: 16, 0x8815: 16, 0x8232: 1, 0x8234: 2, 0x8236: 4, 0x823a: 4, 0x8d76: 16, 0x823c: 8, 0x81a5: 2, 0x8051: 4, 0x1907: 4 };
  const bpp = (f) => BPP[f] || 4;
  const tex = (t) => bound[t >= 0x8515 && t <= 0x851a ? 0x8513 : t];
  wrap('bindBuffer', ([t, b]) => (bound[t] = b));
  wrap('bufferData', ([t, data]) => put(bound[t], 'buf', typeof data === 'number' ? data : data?.byteLength || 0));
  wrap('deleteBuffer', ([b]) => { put(b, 'buf', 0); size.delete(b); });
  wrap('bindTexture', ([t, x]) => (bound[t] = x));
  wrap('texStorage2D', ([t, l, f, w, h]) => put(tex(t), 'tex', w * h * bpp(f) * (l > 1 ? 1.33 : 1) * (t === 0x8513 ? 6 : 1)));
  wrap('texStorage3D', ([t, l, f, w, h, z]) => put(tex(t), 'tex', w * h * z * bpp(f) * (l > 1 ? 1.33 : 1)));
  wrap('texImage2D', (a) => {
    const [t, l, f] = a, img = a[a.length - 1];
    const [w, h] = a.length >= 8 ? [a[3], a[4]] : [img?.videoWidth || img?.width || 0, img?.videoHeight || img?.height || 0];
    put(tex(t), 'tex', w * h * bpp(f), l > 0 || (t > 0x8515 && t <= 0x851a));
  });
  wrap('texImage3D', ([t, l, f, w, h, z]) => put(tex(t), 'tex', w * h * z * bpp(f), l > 0));
  wrap('deleteTexture', ([x]) => { put(x, 'tex', 0); size.delete(x); });
  wrap('bindRenderbuffer', ([t, b]) => (bound[t] = b));
  wrap('renderbufferStorage', ([t, f, w, h]) => put(bound[t], 'rb', w * h * bpp(f)));
  wrap('renderbufferStorageMultisample', ([t, n, f, w, h]) => put(bound[t], 'rb', w * h * bpp(f) * Math.max(1, n)));
  wrap('deleteRenderbuffer', ([b]) => { put(b, 'rb', 0); size.delete(b); });
}

function install() {
  const D = window.DBG, G = D.G, r = G.renderer, gl = r.getContext(), P = G.player, C = G.cam;
  const sleep = (ms) => new Promise((f) => setTimeout(f, ms));
  const md = gl.getExtension('WEBGL_multi_draw'), noop = () => {};
  const GLK = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear', 'blitFramebuffer'];
  const MDK = md ? ['multiDrawElementsWEBGL', 'multiDrawArraysWEBGL', 'multiDrawElementsInstancedWEBGL', 'multiDrawArraysInstancedWEBGL'].filter((k) => md[k]) : [];
  const saved = Object.fromEntries(MDK.map((k) => [k, md[k]]));
  const stub = (on) => { for (const k of GLK) { if (on) gl[k] = noop; else delete gl[k]; } for (const k of MDK) md[k] = on ? noop : saved[k]; };
  const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
  const clearPost = () => { Object.assign(D.POST, { impact: 0, flash: 0, aberration: 0, radialBlur: 0, wet: 0 }); D.POST.shock.t = 1; D.POST.shock.strength = 0; };

  // Story triggers, trainers and doors are checked between movement and the player update of each frame.
  let hush = false, hushed = false;
  if (G.campaign) {
    const move = G.campaign.move, upd = D.play.update;
    G.campaign.move = (...a) => { move(...a); if (hush && !G.busy) G.busy = hushed = true; };
    D.play.update = function (...a) { if (hushed) G.busy = hushed = false; return upd.apply(this, a); };
  }
  const tick = (sec, dt = 0.05) => D.adv(sec, dt);
  const until = async (ok, what, max = 4000) => { for (let i = 0; !ok(); i++) { if (i > max) throw new Error(what + ' timed out'); await tick(0.05); if (i % 4 === 3) await sleep(8); } };
  const party = [['squirtle', 100]];

  async function begin(p) {
    Object.assign(G, { noEnc: true, autoDialog: true, autoChoice: 0 });
    let done = false; p().then(() => (done = true));
    await until(() => done, 'start');
  }
  async function first() {
    while (D.topUI()) D.popUI(D.topUI());
    const S = (G.S = D.newState()); S.starter = 'squirtle'; S.time = 3600;
    for (const f of ['mom', 'oakmet', 'rival1', 'parcel', 'dex']) S.flags[f] = 1;
    D.addMon(D.makeMon('squirtle', 10, { shiny: false, iv: 20 }));
    S.area = 'world'; S.pos = { x: 0, z: 160 }; S.yaw = 0;
    await begin(() => D.start(S));
    G.areas.world.world?.cull?.flush?.();
    await tick(1);
  }
  async function stage(st, area) {
    hush = true;
    await begin(() => D.stage(st, { area, party }));
    G.S.repel = 1e9;
  }
  /** Enters an area the way a warp does, without its arrival scene. Returns build milliseconds. */
  async function enter(id, st) {
    if (!G.area || G.mode !== 'play') await stage(st, 'home');
    else if (st !== B.step) progress(st);
    B.step = st;
    const def = G.campaign.AREAS[id];
    await D.load?.(id);
    const t0 = performance.now();
    D.place(id, def.start.x, def.start.z, def.yaw ?? Math.PI);
    const ms = performance.now() - t0;
    await tick(0.1);
    await sleep(30); await tick(0.1);
    (G.area.world?.cull || G.area.cull)?.flush?.();
    return Math.round(ms);
  }

  /** Spread-out standing spots, picked from the area's walkable shapes. */
  function views(id, n) {
    const def = G.campaign.AREAS[id], A = G.area, [x0, z0, x1, z1] = def.box;
    const ok = (x, z) => (A.land(x, z) || A.onWater(x, z)) && !A.blocked(x, z, 0.8);
    const near = (x, z) => { for (let d = 0; d < 8; d += 1) for (let i = 0; i < (d ? 8 : 1); i++) { const a = x + Math.cos(i * 0.785) * d, b = z + Math.sin(i * 0.785) * d; if (ok(a, b)) return [a, b]; } return null; };
    const N = 28, cand = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = x0 + ((i + 0.5) / N) * (x1 - x0), z = z0 + ((j + 0.5) / N) * (z1 - z0);
      if ((def.walk.d(x, z, 4) < -1.2 && A.land(x, z)) || (A.onWater(x, z) && def.surfSet.d(x, z, 8) < -4)) if (!A.blocked(x, z, 1)) cand.push([x, z]);
    }
    let cx = 0, cz = 0; for (const [x, z] of cand) { cx += x / cand.length; cz += z / cand.length; }
    if (!cand.length) { cx = (x0 + x1) / 2; cz = (z0 + z1) / 2; }
    const s0 = near(def.start.x, def.start.z) || [def.start.x, def.start.z];
    const out = [{ x: s0[0], z: s0[1], yaw: def.yaw ?? Math.PI }];
    const dist = cand.map(([x, z]) => Math.hypot(x - s0[0], z - s0[1]));
    const take = (b, yaw) => {
      const [x, z] = cand[b];
      for (let i = 0; i < cand.length; i++) dist[i] = Math.min(dist[i], Math.hypot(cand[i][0] - x, cand[i][1] - z));
      out.push({ x, z, yaw: yaw ?? Math.atan2(cx - x, cz - z) });
    };
    const best = (f) => { let b = 0; for (let i = 1; i < cand.length; i++) if (f(i) > f(b)) b = i; return b; };
    // the middle of the floor, looking on from the entrance
    if (n > 2 && cand.length) { const b = best((i) => -Math.hypot(cand[i][0] - cx, cand[i][1] - cz)); if (dist[b] > 4) take(b, Math.atan2(cand[b][0] - s0[0], cand[b][1] - s0[1])); }
    while (out.length < n && cand.length) {
      const b = best((i) => dist[i]);
      if (dist[b] < 2) break;
      take(b);
    }
    return out.map((v) => ({ x: +v.x.toFixed(1), z: +v.z.toFixed(1), yaw: +v.yaw.toFixed(2) }));
  }

  async function go(v) {
    const A = G.area;
    P.vx = P.vz = 0; P.yaw = v.yaw;
    D.tp(v.x, v.z, A.indoor && !A.dungeon ? 0 : v.yaw + Math.PI);
    const f = D.fol; if (f) { f.next = 1e9; f.act = f.goal = null; f.idle = 0; }
    await tick(1);
    clearPost();
  }

  function label(o) {
    if (!o.parent) return 'post';
    if (o.isSkinnedMesh) return 'characters';
    let top = o; while (top.parent && !top.parent.isScene) top = top.parent;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const key = (m?.customProgramCacheKey?.() || '').slice(0, 28);
    const name = (o.name || o.parent?.name || top.name || '').replace(/[\d_-]+$/, '');
    return name || `${o.type}:${m?.name || (/onBeforeCompile/.test(key) ? m?.type : key) || m?.type}`;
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
      const e = (passes[p] ||= [0, 0]); e[0] += c; e[1] += Math.round(t);
      if (detail && c) { const b = (by[label(o)] ||= [0, 0]); b[0] += c; b[1] += Math.round(t); }
    };
    try { D.draw(); } finally { r.renderBufferDirect = orig; }
    const out = { calls, sub, tris: Math.round(tris), passes };
    if (detail) {
      const e = Object.entries(by);
      out.by = [...new Set([...e.sort((a, b) => b[1][1] - a[1][1]).slice(0, 12), ...e.sort((a, b) => b[1][0] - a[1][0]).slice(0, 8)])];
    }
    return out;
  }
  async function time(n) {
    const all = [];
    for (let i = 0; i < n + 10; i++) {
      const t = performance.now(); const p = D.adv(0.008, 1 / 60); D.draw(); const a = performance.now() - t; await p;
      if (i >= 10) all.push(a);
    }
    return { cpu: Math.round(med(all) * 100) / 100 };
  }
  async function measure(n, detail) {
    stub(true);
    try { D.draw(); await D.settled?.(); D.draw(); const c = count(detail); return n > 0 ? { ...c, ...(await time(n)) } : c; } finally { stub(false); }
  }

  async function battle(biome) {
    D.fight({ foes: [D.makeMon('pidgey', 5, { shiny: false, iv: 8 })], biome });
    await until(() => G.battle && D.topUI()?.bmenu, 'battle');
    await tick(1); clearPost();
    return G.battle.arena.biome;
  }
  async function leave() {
    for (let i = 0; G.busy; i++) {
      if (i > 4000) throw new Error('leaving battle timed out in ' + G.area.id + ': ' + (G.log || []).slice(-2).join(' / '));
      const t = D.topUI(), b = document.querySelector('.bmenu [data-i=run]');
      if (b && t?.bmenu) b.click(); else if (t && !t.bmenu && !t.battleMsg) { t.advance?.(); D.press('Enter'); }
      await tick(0.1);
    }
  }

  /** Moves story progress to just before step `st`, as DBG.stage does. */
  function progress(st) {
    const S = G.S, i = B.steps.findIndex((q) => q.flag === st);
    for (const q of B.steps) { delete S.flags[q.flag]; for (const it of q.items || []) delete S.bag[it]; }
    S.badges = ['boulder', 'cascade'];
    for (const q of B.steps.slice(0, i < 0 ? B.steps.length : i)) { S.flags[q.flag] = 1; for (const it of q.items || []) S.bag[it] = 1; if (q.badge) S.badges.push(q.badge); }
  }

  const B = (window.BENCH = {
    first, enter, views, go, measure, battle, leave, step: '', steps: [],
    async warm() { stub(true); try { D.draw(); await D.settled?.(); D.draw(); } finally { stub(false); } },
    async shot() { await D.settled?.(); document.getElementById('ui').style.visibility = 'hidden'; D.U.uTime.value = 20; clearPost(); D.draw(); clearPost(); D.draw(); },
    biome: (id) => G.campaign.AREAS[id].biome || G.zone?.biome || 'meadow',
  });
}

// ---------- driver ----------
async function open(browser, url, q, track) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(600000);
  page.on('pageerror', (e) => { errors++; console.error('PAGEERROR', e.stack || e.message); });
  page.on('console', (m) => { if (m.type() === 'error') { errors++; console.error('CONSOLE', m.text().slice(0, 600)); } });
  await page.addInitScript(init, track);
  const cdp = await ctx.newCDPSession(page);
  if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  if (net > 0) { await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: (net * 1e6) / 8, uploadThroughput: 1e6 }); }
  const u = new URL(url); u.searchParams.set('debug', ''); if (pr !== 'auto') u.searchParams.set('pr', pr); if (q) u.searchParams.set('q', q);
  await page.goto(u.href, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.DBG, null, { polling: 100 });
  const ev = (f, a) => page.evaluate(f, a);
  const boot = await ev(() => {
    let js = 0, all = 0, n = 0;
    for (const e of performance.getEntriesByType('resource')) { all += e.decodedBodySize; if (/\.m?js(\?|$)|[?&]v=|\/@vite\//.test(e.name) || e.initiatorType === 'script') { js += e.decodedBodySize; n++; } }
    return { startup: Math.round(window.__ready), js, scripts: n, bytes: all };
  });
  await ev(install);
  await ev((s) => (BENCH.steps = s), STEPS);
  const mem = async () => {
    await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage');
    const h = await cdp.send('Runtime.getHeapUsage');
    const g = await ev(() => ({ gpu: __gpu.buf + __gpu.tex + __gpu.rb, buf: __gpu.buf, geos: DBG.G.renderer.info.memory.geometries, texs: DBG.G.renderer.info.memory.textures, areas: Object.keys(DBG.G.areas).length }));
    return { heap: h.usedSize + (h.backingStorageSize || 0), objects: h.usedSize, arrays: h.backingStorageSize || 0, ...g };
  };
  const close = async () => { for (const e of await ev(() => DBG.G.errors || [])) { errors++; console.error('GAME ERROR', e); } await ctx.close(); };
  return { page, ev, boot, mem, close };
}

const mb = (b) => (b / 1e6).toFixed(1), k = (n) => Math.round(n / 1000);
const pad = (v, n) => String(v).padStart(n), padr = (v, n) => String(v).padEnd(n);
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const stepOf = (id) => step || (id.startsWith('ceruleancave') ? 'after' : STEPS.find((s) => s.chapter === AREA_INFO[id]?.chapter)?.flag || 'cut');
const res = { url: base, size: [W, H] };
if (shots) fs.mkdirSync(shots, { recursive: true });
const shoot = async (S, name) => { if (!shots) return; await S.ev(() => BENCH.shot()); await S.page.screenshot({ path: path.join(shots, name + '.png') }); };

async function runStartup() {
  const srcs = against ? [['against', against], ['this', base]] : [['this', base]];
  res.startup = Object.fromEntries(srcs.map(([n]) => [n, []]));
  for (let i = 0; i < runs; i++) for (const [n, url] of i % 2 ? [...srcs].reverse() : srcs) {
    const browser = await launch(), S = await open(browser, url, qualities[0], true);
    await S.ev(() => BENCH.warm());
    const title = await S.mem();
    await S.ev(() => BENCH.first()); await S.ev(() => BENCH.warm());
    const play = await S.mem();
    const row = { ...S.boot, title, play }; res.startup[n].push(row);
    console.log(`${padr(n, 8)} run ${i + 1}: ${pad(row.startup, 6)} ms  js ${mb(row.js)} MB in ${row.scripts}  heap ${mb(title.heap)} / ${mb(play.heap)} MB  gpu ${mb(title.gpu)} / ${mb(play.gpu)} MB`);
    await S.close(); await browser.close();
  }
  console.log('\n' + padr('median', 8), pad('startup', 9), pad('range', 13), pad('js MB', 7), pad('heap MB', 9), pad('gpu MB', 8), pad('play heap', 10), pad('play gpu', 9));
  for (const [n, rows] of Object.entries(res.startup)) {
    const m = (f) => median(rows.map(f)), t = rows.map((r) => r.startup);
    console.log(padr(n, 8), pad(Math.round(m((r) => r.startup)), 9), pad(`${Math.min(...t)}-${Math.max(...t)}`, 13), pad((m((r) => r.js) / 1e6).toFixed(2), 7), pad(mb(m((r) => r.title.heap)), 9), pad(mb(m((r) => r.title.gpu)), 8), pad(mb(m((r) => r.play.heap)), 10), pad(mb(m((r) => r.play.gpu)), 9));
  }
}

async function runTour() {
  const browser = await launch(), S = await open(browser, base, qualities[0], true);
  res.tour = [];
  console.log(padr('stop', 16), pad('build ms', 9), pad('heap MB', 9), pad('arrays', 8), pad('gpu MB', 8), pad('geos', 7), pad('texs', 6), pad('areas', 6));
  const ids = list(tour);
  for (const [i, id] of [...ids, ids[0]].entries()) {
    const ms = await S.ev(([id, st]) => BENCH.enter(id, st), [id, step || 'after']);
    const vs = await S.ev((id) => BENCH.views(id, 3), id);
    for (const v of vs) { await S.ev((v) => BENCH.go(v), v); await S.ev(() => BENCH.warm()); }
    let biome = '';
    if (fight) { biome = await S.ev((id) => BENCH.battle(BENCH.biome(id)), id); await S.ev(() => BENCH.warm()); await S.ev(() => BENCH.leave()); }
    const m = await S.mem(); res.tour.push({ id, ms, biome, ...m });
    console.log(padr((i === ids.length ? '<' : '') + id, 16), pad(ms, 9), pad(mb(m.heap), 9), pad(mb(m.arrays), 8), pad(mb(m.gpu), 8), pad(m.geos, 7), pad(m.texs, 6), pad(m.areas, 6), biome);
  }
  await S.close(); await browser.close();
}

const fixed = {};
for (const s of at.split(';').filter(Boolean)) { const [id, r] = s.split(':'), [x, z, yaw = Math.PI] = r.split(',').map(Number); (fixed[id] ||= []).push({ x, z, yaw }); }
const kindOf = (id) => { const q = AREA_INFO[id]?.kind; return q === 'land' || q === 'dungeon' ? q : 'room'; };

async function sweep(q, ids, out) {
  const browser = await launch(), S = await open(browser, base, q, false);
  let firstOne = true;
  for (const id of ids) {
    const ms = await S.ev(([id, st]) => BENCH.enter(id, st), [id, stepOf(id)]);
    if (firstOne && extra) await S.ev(`(async () => { ${extra} })()`);
    firstOne = false;
    const vs = fixed[id] || (await S.ev(([id, n]) => BENCH.views(id, n), [id, nViews]));
    const row = (out[id] = { kind: kindOf(id), ms, views: [] });
    for (const [i, v] of vs.entries()) {
      await S.ev((v) => BENCH.go(v), v);
      row.views.push({ ...v, ...(await S.ev(([f, d]) => BENCH.measure(f, d), [frames, detail])) });
      await shoot(S, `${q}-${id}-${i}`);
    }
    report(q, id, row);
  }
  await S.close(); await browser.close();
}
async function sweepArenas(q, ids, out) {
  const browser = await launch(), S = await open(browser, base, q, false);
  await S.ev(() => BENCH.first());
  for (const id of ids) {
    const got = await S.ev((id) => BENCH.battle(id), id);
    if (got !== id) console.error(`arena ${id} fell back to ${got}`);
    const row = (out['@' + id] = { kind: 'arena', ms: 0, views: [await S.ev(([f, d]) => BENCH.measure(f, d), [frames, detail])] });
    await shoot(S, `${q}-arena-${id}`);
    await S.ev(() => BENCH.leave());
    report(q, '@' + id, row);
  }
  await S.close(); await browser.close();
}

const old = compare ? JSON.parse(fs.readFileSync(compare, 'utf8')) : null;
const peak = (row, f) => Math.max(...row.views.map((v) => v[f] || 0));
const avg = (row, f) => row.views.reduce((s, v) => s + (v[f] || 0), 0) / row.views.length;
function report(q, id, row) {
  const o = old?.q?.[q]?.[id], was = o ? `   was ${peak(o, 'calls')} / ${k(peak(o, 'tris'))}k` : '';
  const w = row.views.reduce((a, b) => (b.tris > a.tris ? b : a));
  const pc = (p) => w.passes[p]?.[0] ?? 0;
  console.log(padr(q, 6), padr(id, 14), pad(row.ms, 6), pad(Math.round(avg(row, 'calls')), 6), pad(peak(row, 'calls'), 6), pad(k(avg(row, 'tris')), 7), pad(k(peak(row, 'tris')), 7), pad(`${pc('main')}/${pc('shadow')}/${pc('mirror')}`, 12), frames ? pad(peak(row, 'cpu'), 7) : '', w.x !== undefined ? `  ${id}:${w.x},${w.z},${w.yaw}` : '', was);
  if (detail) for (const v of row.views) {
    console.log(`   ${v.x},${v.z},${v.yaw}  ${v.calls} calls ${k(v.tris)}k  ` + Object.entries(v.passes).map(([p, [c, t]]) => `${p} ${c}/${k(t)}k`).join('  '));
    for (const [n, [c, t]] of v.by) console.log(`      ${padr(n, 44)} ${pad(c, 4)} ${pad(k(t), 6)}k`);
  }
}

function outliers(q, out) {
  const found = [], sc = SCALE[q] ?? 1;
  for (const kind of Object.keys(BUDGET)) {
    const rows = Object.entries(out).filter(([, r]) => r.kind === kind), all = rows.flatMap(([, r]) => r.views);
    if (!all.length) continue;
    const [bc, bt] = BUDGET[kind], mc = median(all.map((v) => v.calls)), mt = median(all.map((v) => v.tris));
    const lc = Math.max(bc * Math.max(sc, 0.75), all.length > 8 ? mc * 1.8 : 0), lt = Math.max(bt * sc, all.length > 8 ? mt * 1.6 : 0);
    for (const [id, r] of rows) {
      const c = r.views.reduce((a, b) => (b.calls > a.calls ? b : a)), t = r.views.reduce((a, b) => (b.tris > a.tris ? b : a));
      if (c.calls > lc) found.push({ q, id, what: `${c.calls} calls (limit ${Math.round(lc)})`, v: c });
      if (t.tris > lt) found.push({ q, id, what: `${k(t.tris)}k triangles (limit ${k(lt)}k)`, v: t });
    }
  }
  return found;
}

async function runSweep() {
  const ids = at ? Object.keys(fixed) : Object.keys(AREA_INFO).filter((id) => (!only.length || only.includes(id)) && (!chapters.length || chapters.includes(AREA_INFO[id].chapter)));
  res.q = {}; res.outliers = [];
  console.log(padr('q', 6), padr('area', 14), pad('build', 6), pad('calls', 6), pad('max', 6), pad('tris k', 7), pad('max', 7), pad('main/sh/mir', 12), frames ? pad('cpu ms', 7) : '', '  heaviest view');
  const tasks = [];
  for (const q of qualities) {
    const out = (res.q[q] = {});
    if (arenas) tasks.push(() => sweepArenas(q, arenas === 'all' ? ARENAS : list(arenas), out));
    else {
      const per = Math.ceil(ids.length / jobs);
      for (let i = 0; i < ids.length; i += per) tasks.push(() => sweep(q, ids.slice(i, i + per), out));
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, jobs) }, async () => { while (tasks.length) await tasks.shift()(); }));
  for (const q of qualities) {
    for (const kind of Object.keys(BUDGET)) {
      const all = Object.values(res.q[q]).filter((r) => r.kind === kind).flatMap((r) => r.views);
      if (all.length) console.log(`${q} ${kind}: ${all.length} views, median ${median(all.map((v) => v.calls))} calls and ${k(median(all.map((v) => v.tris)))}k triangles`);
    }
    res.outliers.push(...outliers(q, res.q[q]));
  }
  console.log(res.outliers.length ? `\n${res.outliers.length} outliers` : '\nno outliers');
  for (const o of res.outliers) console.log(`  ${o.q} ${o.id}: ${o.what}${o.v.x !== undefined ? `  --at '${o.id}:${o.v.x},${o.v.z},${o.v.yaw}'` : ''}`);
  if (strict && res.outliers.length) errors++;
}

if (startup) await runStartup(); else if (tour) await runTour(); else await runSweep();
if (json) fs.writeFileSync(json, JSON.stringify(res, null, 1));
process.exit(errors ? 1 : 0);
