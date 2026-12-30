#!/usr/bin/env node
// Integration check for creature models.
//   node tools/dev/roster-check.mjs [id ...] [--all] [--only load,shiny,view,follow,battle,evolve]
//        [--shots dir] [--sheet file.jpg] [--json file] [--biome meadow] [--size 960x540] [--pr 0.5]
//        [--jobs 3] [--limit 250] [--px 256] [--url http://127.0.0.1:5173]
//
// Checks the species added for the later campaign (src/campaign/data/species.js), the named ones, or with
// --all every species. Needs the dev server from `sh tools/dev/setup.sh`. Exits 1 when a check fails.
//   load    builds the normal and shiny model, times loading and building, plays every clip
//   shiny   renders both looks in the same pose and measures how far apart they are
//   view    party and Pokédex viewer and thumbnails
//   follow  walks behind the player as the follower
//   battle  a real battle (DBG.fight) with an exchange of moves, then framing of the main shots
//   evolve  the evolution scene for every evolution that involves a checked species
// --shots writes a labeled contact sheet per stage. --sheet writes one overview of every species.
// --limit is the longest main-thread stall in ms accepted for loading or building one model.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { enter } from './game.mjs';
import { DEX } from '../../src/data.js';
import { NEW_SPECIES } from '../../src/campaign/data/species.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args.splice(i, 2)[1]; };
const flag = (k) => { const i = args.indexOf('--' + k); if (i < 0) return false; args.splice(i, 1); return true; };
const STAGES = ['load', 'shiny', 'view', 'follow', 'battle', 'evolve'];
const only = opt('only', STAGES.join(',')).split(','), shots = opt('shots', ''), sheetFile = opt('sheet', ''), json = opt('json', '');
const biome = opt('biome', 'meadow'), base = opt('url', 'http://127.0.0.1:5173'), limit = +opt('limit', 250);
const [W, H] = opt('size', '960x540').split('x').map(Number), pr = opt('pr', shots ? '0.75' : '0.35');
const jobs = Math.max(1, +opt('jobs', 3)), all = flag('all'), px = +opt('px', 256);
for (const s of only) if (!STAGES.includes(s)) { console.error(`unknown stage ${s} (${STAGES.join(', ')})`); process.exit(2); }
const ids = (args.length ? args.flatMap((a) => a.split(',')) : all ? Object.keys(DEX) : NEW_SPECIES.map((s) => s[0]));
for (const id of ids) if (!DEX[id]) { console.error(`unknown species ${id}`); process.exit(2); }
ids.sort((a, b) => DEX[a].no - DEX[b].no);
const on = (s) => only.includes(s);
if (shots) fs.mkdirSync(shots, { recursive: true });

// Same thresholds as the shiny check: mean Oklab distance x100 and the share of changed pixels.
const distinct = (r) => (r.mean >= 10 && r.changed >= 0.4) || r.strong >= 0.3;

// ---------------------------------------------------------------- in the page
async function install() {
  const src = await (await fetch('/src/models.js')).text();
  const THREE = await import(src.match(/from\s*["']([^"']*three[^"']*)["']/)[1]);
  const [M, C, D, L, F, SH, VW] = await Promise.all(['/src/models.js', '/src/hd/creatures/index.js', '/src/data.js', '/src/hd/light.js', '/src/hd/battle/framing.js', '/src/hd/shared.js', '/src/hd/play/viewer.js'].map((p) => import(p)));
  const { G } = await import('/src/state.js');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const r2 = (v) => Math.round(v * 100) / 100;
  const now = () => performance.now();
  const seeded = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const V3 = () => new THREE.Vector3();

  // Errors logged while a check runs.
  const errs = [];
  for (const k of ['error', 'warn']) {
    const o = console[k].bind(console);
    console[k] = (...a) => { const t = a.map((x) => (x instanceof Error ? x.stack || x.message : String(x))).join(' '); if (k === 'error' || /creature|THREE|shader|WebGL|vfx|dex preview/i.test(t)) errs.push(t.slice(0, 700)); o(...a); };
  }
  addEventListener('error', (e) => errs.push(String(e.error?.stack || e.message)));
  addEventListener('unhandledrejection', (e) => errs.push(String(e.reason?.stack || e.reason)));
  const take = () => [...new Set(errs.splice(0))];

  // ---- geometry ----
  const matOf = (o) => (Array.isArray(o.material) ? o.material[0] : o.material);
  const solid = (o) => { const m = matOf(o); return o.isMesh && o.geometry?.attributes.position && m && m.visible !== false && m.colorWrite !== false && m.side !== THREE.BackSide && !(m.transparent && !m.depthWrite) && m.blending !== THREE.AdditiveBlending; };
  const meshes = (root, f = solid) => { const out = []; root.traverseVisible((o) => { if (f(o)) out.push(o); }); return out; };
  const _m = new THREE.Matrix4(), _i = new THREE.Matrix4(), _v = V3();
  // Sampled surface points of a posed model, in the frame of `root` (unscaled) or in world space.
  function points(root, n = 1200, world = false, list = meshes(root)) {
    root.updateWorldMatrix(true, false); root.updateMatrixWorld(true);
    if (world) _m.identity(); else _m.copy(root.matrixWorld).invert();
    let total = 0; for (const o of list) total += o.geometry.attributes.position.count;
    const step = Math.max(1, Math.floor(total / n)), out = [];
    for (const o of list) {
      const cnt = o.geometry.attributes.position.count, st = Math.max(1, Math.min(step, Math.floor(cnt / 24)));
      _i.multiplyMatrices(_m, o.matrixWorld);
      if (o.isInstancedMesh) { const im = new THREE.Matrix4(); for (let k = 0; k < Math.min(o.count, 40); k++) { o.getMatrixAt(k, im); _v.setFromMatrixPosition(im).applyMatrix4(_i); out.push(_v.x, _v.y, _v.z); } continue; }
      for (let i = 0; i < cnt; i += st) { o.getVertexPosition(i, _v).applyMatrix4(_i); out.push(_v.x, _v.y, _v.z); }
    }
    return out;
  }
  function boxOf(p, k = 1) {
    const b = new THREE.Box3(); for (let i = 0; i < p.length; i += 3) b.expandByPoint(_v.set(p[i] * k, p[i + 1] * k, p[i + 2] * k)); return b;
  }
  const dims = (b) => ({ w: r2(b.max.x - b.min.x), h: r2(b.max.y - b.min.y), l: r2(b.max.z - b.min.z), lo: r2(b.min.y), hi: r2(b.max.y), x0: r2(b.min.x), x1: r2(b.max.x), z0: r2(b.min.z), z1: r2(b.max.z) });
  function posed(c, secs = 0.6, n = 3) {
    for (let t = 0; t < secs; t += 0.05) c.update(0.05);
    const p = []; for (let i = 0; i < n; i++) { p.push(...points(c.obj, 900)); for (let j = 0; j < 3; j++) c.update(0.05); }
    return p;
  }
  function broken(root) {
    let bad = null; root.updateMatrixWorld(true);
    root.traverse((o) => { if (!bad && !o.matrixWorld.elements.every(Number.isFinite)) bad = o.name || o.type; });
    return bad;
  }
  function cost(c) {
    let tris = 0, draws = 0;
    c.obj.traverseVisible((o) => {
      if (!(o.isMesh || o.isPoints || o.isSprite || o.isLine) || !o.geometry) return;
      const g = o.geometry, m = matOf(o); if (!m || m.visible === false) return;
      draws++; if (!o.isMesh) return;
      const n = Math.min(g.index ? g.index.count : g.attributes.position?.count || 0, g.drawRange.count);
      tris += (n / 3) * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? Math.min(g.instanceCount, 1000) : 1);
    });
    return { tris: Math.round(tris), draws };
  }

  // ---- studio ----
  let S = null;
  function studio() {
    if (S) return S;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.toneMapping = THREE.NeutralToneMapping; r.setClearColor(0x000000, 0);
    const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
    L.createIndoorLight(s, { sunDir: [0.55, 0.75, 0.6], sunColor: 0xfff2e0, sunPower: 2.5, ambSky: [0.5, 0.54, 0.68], ambGround: [0.4, 0.37, 0.4], shadows: false, wind: 0.5 });
    s.background = null;
    const piv = new THREE.Group(); s.add(piv);
    const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
    return (S = { r, s, cam, piv, cv, g });
  }
  function render(c, yaw, size) {
    const { r, s, cam, piv, cv, g } = studio();
    if (cv.width !== size) { r.setSize(size, size, false); cv.width = cv.height = size; }
    piv.add(c.obj); piv.rotation.y = yaw;
    const dim = SH.U.uDim.value, cut = SH.U.uCut.value.w; SH.U.uDim.value = 0; SH.U.uCut.value.w = 0;
    L.applyEnv(s); r.render(s, cam);
    SH.U.uDim.value = dim; SH.U.uCut.value.w = cut; if (G.view?.scene) L.applyEnv(G.view.scene);
    g.clearRect(0, 0, size, size); g.drawImage(r.domElement, 0, 0);
    piv.remove(c.obj);
    return g.getImageData(0, 0, size, size).data;
  }
  // The same staging the shiny check uses, so scores agree with it.
  function bindBox(c) {
    const box = new THREE.Box3(), b = new THREE.Box3();
    c.obj.updateMatrixWorld(true);
    c.obj.traverse((o) => {
      const mat = matOf(o);
      if (!o.isMesh || o.isInstancedMesh || !o.visible || !o.geometry || (mat?.transparent && !mat.depthWrite) || mat?.side === THREE.BackSide) return;
      const src = o.boundingBox || (o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox));
      if (src && !src.isEmpty()) box.union(b.copy(src).applyMatrix4(o.matrixWorld));
    });
    if (box.isEmpty() || box.max.y - box.min.y < c.height * 0.3) box.set(new THREE.Vector3(-c.radius, 0, -c.radius), new THREE.Vector3(c.radius, c.height, c.radius));
    return box;
  }
  function stage(list, box) {
    const { cam } = studio(), sz = box.getSize(V3()), ce = box.getCenter(V3());
    const wide = Math.max(sz.x, sz.z), f = 2 / Math.max(sz.y, wide * 0.95, 1e-3), h = sz.y * f, w = wide * f;
    for (const c of list) { c.obj.scale.setScalar((c.scale || 1) * f); c.obj.position.set(-ce.x * f, -box.min.y * f, -ce.z * f); }
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), d = Math.max((h * 0.5 + 0.15) / tan, (w * 0.52) / tan) + w * 0.3, y = h * 0.5;
    cam.position.set(0, y + Math.sin(0.14) * d, Math.cos(0.14) * d); cam.lookAt(0, y, 0);
  }
  function still(id, shiny) {
    const real = Math.random; Math.random = seeded(7);
    try { const c = M.makeCreature(id, shiny); c.obj.scale.setScalar(c.scale || 1); c.obj.position.set(0, 0, 0); c.obj.rotation.set(0, 0, 0); for (let i = 0; i < 6; i++) c.update(0.05); return c; } finally { Math.random = real; }
  }
  function samePose(a, b) {
    const A = [], B = []; a.obj.traverse((o) => A.push(o)); b.obj.traverse((o) => B.push(o));
    if (A.length !== B.length) return;
    A.forEach((o, i) => {
      const q = B[i]; q.position.copy(o.position); q.quaternion.copy(o.quaternion); q.scale.copy(o.scale); q.visible = o.visible;
      if (o.morphTargetInfluences && q.morphTargetInfluences) q.morphTargetInfluences = [...o.morphTargetInfluences];
      const u = o.material?.userData?.u, v = q.material?.userData?.u;
      if (u && v) for (const k of ['uEye', 'uEye2', 'uFace']) if (u[k]?.value?.isVector4 && v[k]?.value?.isVector4) v[k].value.copy(u[k].value);
    });
  }
  const LIN = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const lab = (r, g, b, o) => {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    o[0] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s; o[1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s; o[2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  };
  const neutral = (X) => Math.hypot(X[1], X[2]) < 0.03 && (X[0] < 0.4 || X[0] > 0.85);
  function compare(a, b, acc) {
    const A = [0, 0, 0], B = [0, 0, 0];
    for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3] < 250 || b[i + 3] < 250) continue;
      lab(LIN[a[i]], LIN[a[i + 1]], LIN[a[i + 2]], A); lab(LIN[b[i]], LIN[b[i + 1]], LIN[b[i + 2]], B);
      const d = 100 * Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]), w = d < 4 && neutral(A) && neutral(B) ? 0.3 : 1;
      acc.n += w; acc.sum += d * w; if (d > 10) acc.far += w; if (d > 16) acc.strong += w;
    }
  }
  // Bounds of the opaque pixels, as fractions of the image.
  function cover(d, w, h, min = 128) {
    let x0 = w, x1 = -1, y0 = h, y1 = -1, n = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] >= min) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (!n) return { fill: 0, area: 0, edge: false, x0: 0, x1: 0, y0: 0, y1: 0 };
    return { fill: r2(Math.max((x1 - x0 + 1) / w, (y1 - y0 + 1) / h)), area: r2(n / (w * h)), edge: x0 <= 0 || y0 <= 0 || x1 >= w - 1 || y1 >= h - 1, x0: r2(x0 / w), x1: r2((x1 + 1) / w), y0: r2(y0 / h), y1: r2((y1 + 1) / h) };
  }
  const grab = document.createElement('canvas'), gg = grab.getContext('2d', { willReadFrequently: true });
  const read = (img, w, h) => { grab.width = w; grab.height = h; gg.clearRect(0, 0, w, h); gg.drawImage(img, 0, 0, w, h); return gg.getImageData(0, 0, w, h).data; };
  const image = (u) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });

  // Longest stretch the main thread was held while `p` ran.
  async function stall(fn) {
    const ch = new MessageChannel(); let last = now(), worst = 0, live = true; const t0 = last;
    const tick = () => { const t = now(); worst = Math.max(worst, t - last); last = t; if (live) ch.port2.postMessage(0); };
    ch.port1.onmessage = tick; ch.port2.postMessage(0);
    try { await fn(); } finally { live = false; worst = Math.max(worst, now() - last); ch.port1.close(); }
    return { ms: Math.round(now() - t0), stall: Math.round(worst) };
  }

  const CLIPS = ['intro', 'attack', 'shoot', 'hit', 'happy', 'guard', 'charge', 'taunt', 'faint'];
  const R = (window.R = {});

  R.warm = async () => {
    await C.loadCreatures(['psyduck']);
    const c = still('psyduck', false); stage([c], bindBox(c)); render(c, 0.4, 64); c.dispose(); take();
  };

  R.load = async (id) => {
    take(); const out = { fails: [], warns: [] };
    const t = await stall(() => C.loadCreatures([id])); out.load = t.ms; out.stall = t.stall;
    let t0 = now(); const c = C.makeHDCreature(id, false); out.build = Math.round(now() - t0);
    if (!c?.hd) { out.fails.push('no HD model'); out.fails.push(...take()); return out; }
    t0 = now(); const s = C.makeHDCreature(id, true); out.shinyBuild = Math.round(now() - t0);
    if (!s?.hd) out.fails.push('no shiny HD model');
    t0 = now(); C.makeHDCreature(id, false).dispose(); out.again = Math.round(now() - t0);
    Object.assign(out, cost(c), { height: r2(c.height), radius: r2(c.radius), center: r2(c.center), float: !!c.float });
    for (const k of ['height', 'radius', 'center', 'scale']) if (!(c[k] > 0)) out.fails.push(`bad ${k} ${c[k]}`);
    try {
      const idle = boxOf(posed(c), c.scale); out.idle = dims(idle);
      if (idle.isEmpty()) out.fails.push('no solid geometry');
      const b = C.makeHDCreature(id, false); b.battle = true; const bat = boxOf(posed(b), b.scale); out.battle = dims(bat);
      const mo = b.mouth?.(V3()); if (!mo || !Number.isFinite(mo.x + mo.y + mo.z)) out.fails.push('bad mouth position');
      else if (bat.distanceToPoint(mo) > c.height * 0.15) out.warns.push(`mouth ${r2(bat.distanceToPoint(mo))} m outside the body`);
      // A body that sinks well below the floor or floats without meaning to.
      const span = Math.max(bat.max.y - bat.min.y, 0.3);
      if (bat.min.y < -0.12 * span - 0.03) out.warns.push(`sinks ${r2(-bat.min.y)} m into the floor`);
      if (!c.float && bat.min.y > 0.12 * span + 0.05) out.warns.push(`stands ${r2(bat.min.y)} m above the floor`);
      if (bat.max.y > c.height * 1.4 || bat.max.y < c.height * 0.75) out.warns.push(`reports height ${r2(c.height)} but stands ${r2(bat.max.y)}`);
      t0 = now(); for (let i = 0; i < 30; i++) b.update(1 / 60); out.update = r2((now() - t0) / 30);
      b.move = 1; for (let i = 0; i < 10; i++) b.update(0.05); b.move = 0;
      for (const name of CLIPS) {
        const d = b.play?.(name, name === 'attack' || name === 'shoot' ? { windup: false } : undefined);
        if (!(d > 0)) { if (name !== 'taunt') out.fails.push(`no ${name} clip`); continue; }
        let low = 0;
        for (let i = 0; i < 6; i++) {
          for (let j = 0; j < 4; j++) b.update(Math.min(0.1, d / 24));
          const bad = broken(b.obj); if (bad) { out.fails.push(`${name}: NaN in ${bad}`); break; }
          if (i % 2) low = Math.min(low, boxOf(points(b.obj, 300), b.scale).min.y);
        }
        if (low < -0.3 * span - 0.05 && low < bat.min.y - 0.15 * span) out.warns.push(`${name} sinks ${r2(-low)} m`);
      }
      b.dispose();
      if (s) { for (let i = 0; i < 5; i++) s.update(0.05); s.flash(0xffffff, 1); s.flash(); const bad = broken(s.obj); if (bad) out.fails.push(`shiny: NaN in ${bad}`); }
    } catch (e) { out.fails.push(String(e.stack || e)); }
    // First draw compiles the shaders.
    try { stage([c], bindBox(c)); t0 = now(); const d = render(c, 0.45, 96); out.draw = Math.round(now() - t0); if (cover(d, 96, 96).area < 0.02) out.fails.push('renders nothing'); if (s) { s.obj.scale.copy(c.obj.scale); s.obj.position.copy(c.obj.position); render(s, 0.45, 96); } } catch (e) { out.fails.push('draw: ' + (e.stack || e)); }
    c.dispose(); s?.dispose();
    out.fails.push(...take());
    return out;
  };

  R.shiny = async (id, size, keep) => {
    await C.loadCreatures([id]);
    const n = still(id, false), s = still(id, true); samePose(n, s); stage([n, s], bindBox(n));
    const acc = { n: 0, sum: 0, far: 0, strong: 0 }, out = {};
    for (const yaw of [0.45, 2.6]) {
      const a = render(n, yaw, size); if (keep && !out.a) out.a = S.cv.toDataURL();
      const b = render(s, yaw, size); if (keep && !out.b) out.b = S.cv.toDataURL();
      compare(a, b, acc);
    }
    n.dispose(); s.dispose();
    return { ...out, mean: r2(acc.n ? acc.sum / acc.n : 0), changed: r2(acc.n ? acc.far / acc.n : 0), strong: r2(acc.n ? acc.strong / acc.n : 0), fails: take() };
  };

  // Tightly framed portrait for the overview sheet.
  R.portrait = async (id, size) => {
    await C.loadCreatures([id]);
    const c = still(id, false), { cam } = studio();
    // Catch beating wings near their widest.
    if (c.float) {
      const span = () => { const b = boxOf(points(c.obj, 600)); return b.max.x - b.min.x; };
      let top = 0; for (let i = 0; i < 20; i++) { c.update(0.1); top = Math.max(top, span()); }
      for (let i = 0; i < 40 && span() < top * 0.95; i++) c.update(0.05);
    }
    const box = boxOf(points(c.obj), c.scale), yaw = box.max.z - box.min.z > (box.max.x - box.min.x) * 2.2 ? 0.85 : 0.5;
    stage([c], box);
    const big = size * 2; cam.zoom = 0.8; cam.updateProjectionMatrix();
    const d = render(c, yaw, big); cam.zoom = 1; cam.updateProjectionMatrix(); c.dispose();
    const k = cover(d, big, big, 40), w = (k.x1 - k.x0) * big, h = (k.y1 - k.y0) * big, f = (size * 0.94) / Math.max(w, h, 1);
    const o = document.createElement('canvas'); o.width = o.height = size; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(S.cv, k.x0 * big, k.y0 * big, w, h, (size - w * f) / 2, size - h * f - size * 0.03, w * f, h * f);
    return o.toDataURL();
  };

  R.overview = async (cells, size, title) => {
    // Prefer a grid without gaps in its last row.
    let cols = Math.min(cells.length, Math.max(4, Math.round(Math.sqrt(cells.length * 1.4))));
    for (const d of [0, 1, -1, 2, -2]) if (cols + d > 0 && cols + d <= cells.length && cells.length % (cols + d) === 0) { cols += d; break; }
    const rows = Math.ceil(cells.length / cols);
    const pad = 10, cap = 40, head = 76, cw = size + 12, ch = size + cap + 8;
    const o = document.createElement('canvas'); o.width = Math.max(640, cols * (cw + pad) + pad); o.height = head + rows * (ch + pad) + pad;
    const g = o.getContext('2d'); g.fillStyle = '#151a28'; g.fillRect(0, 0, o.width, o.height);
    g.fillStyle = '#fff'; g.font = 'bold 38px sans-serif'; g.textBaseline = 'middle'; g.fillText(title, pad + 10, head / 2 + 2);
    for (const [i, c] of cells.entries()) {
      const d = D.DEX[c.id], col = '#' + new THREE.Color(D.typeColor(d.types[0])).getHexString(), x = pad + (i % cols) * (cw + pad), y = head + Math.floor(i / cols) * (ch + pad);
      g.save(); g.beginPath(); g.roundRect(x, y, cw, ch, 14); g.clip();
      g.fillStyle = '#e9edf4'; g.fillRect(x, y, cw, ch);
      const gr = g.createRadialGradient(x + cw / 2, y + size * 0.55, 10, x + cw / 2, y + size * 0.55, size * 0.75);
      gr.addColorStop(0, col + '88'); gr.addColorStop(1, col + '22'); g.fillStyle = gr; g.fillRect(x, y, cw, ch);
      g.fillStyle = '#232a3e'; g.fillRect(x, y + ch - cap, cw, cap); g.fillStyle = col; g.fillRect(x, y + ch - cap, cw, 4);
      g.restore();
      g.drawImage(await image(c.url), x + 6, y + 6);
      g.textAlign = 'left'; g.font = '16px sans-serif'; g.fillStyle = '#9aa6c0'; g.fillText(String(d.no).padStart(3, '0'), x + 12, y + ch - cap / 2 + 2);
      g.textAlign = 'center'; g.font = 'bold 21px sans-serif'; g.fillStyle = '#fff'; g.fillText(d.name, x + cw / 2 + 14, y + ch - cap / 2 + 2, cw - 70);
      g.textAlign = 'left';
    }
    return o.toDataURL('image/jpeg', 0.9);
  };

  // Contact sheet of labeled images.
  R.sheet = async (cells, cols, cw, ch) => {
    const cap = 22, rows = Math.ceil(cells.length / cols), o = document.createElement('canvas'); o.width = Math.min(cols, cells.length) * cw; o.height = rows * (ch + cap);
    const g = o.getContext('2d'); g.fillStyle = '#5a6478'; g.fillRect(0, 0, o.width, o.height); g.font = 'bold 15px sans-serif'; g.textBaseline = 'middle';
    for (const [i, c] of cells.entries()) {
      const x = (i % cols) * cw, y = Math.floor(i / cols) * (ch + cap), im = await image(c.url), f = Math.min(cw / im.width, ch / im.height);
      g.fillStyle = (i + Math.floor(i / cols)) % 2 ? '#aab4c6' : '#b8c1d1'; g.fillRect(x, y, cw, ch);
      g.drawImage(im, x + (cw - im.width * f) / 2, y + (ch - im.height * f) / 2, im.width * f, im.height * f);
      g.fillStyle = '#1b2030'; g.fillRect(x, y + ch, cw, cap); g.fillStyle = '#fff'; g.fillText(c.label, x + 5, y + ch + cap / 2, cw - 8);
    }
    return o.toDataURL('image/jpeg', 0.85);
  };

  // ---------------------------------------------------------------- in the game
  const adv = (s, dt = 0.05) => DBG.adv(s, dt);
  const until = async (fn, max = 40, dt = 0.1) => { for (let t = 0, i = 0; t < max; t += dt, i++) { if (fn()) return true; await adv(dt, dt); if (i % 5 === 4) await sleep(2); } return !!fn(); };
  const mon = (id, lv = 60, shiny = false) => DBG.makeMon(id, lv, { shiny, iv: 15 });
  const clearPost = () => { Object.assign(DBG.POST, { impact: 0, flash: 0, aberration: 0, radialBlur: 0, wet: 0 }); DBG.POST.shock.t = 1; DBG.POST.shock.strength = 0; };
  const snap = (w = 480) => { clearPost(); DBG.draw(); const cv = G.renderer.domElement; read(cv, w, Math.round((w * cv.height) / cv.width)); return grab.toDataURL('image/jpeg', 0.85); };
  // Draws once without rasterizing, so shaders compile and draw hooks run.
  const touch = () => {
    const gl = G.renderer.getContext(), md = gl.getExtension('WEBGL_multi_draw'), noop = () => {};
    const K = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'], MK = md ? ['multiDrawElementsWEBGL', 'multiDrawArraysWEBGL', 'multiDrawElementsInstancedWEBGL', 'multiDrawArraysInstancedWEBGL'].filter((k) => md[k]) : [];
    const saved = MK.map((k) => md[k]); for (const k of K) gl[k] = noop; for (const k of MK) md[k] = noop;
    try { DBG.draw(); } finally { for (const k of K) delete gl[k]; MK.forEach((k, i) => (md[k] = saved[i])); }
  };
  // Screen rectangle of world points, 0..1 from the top left, and the share that falls outside.
  function onScreen(p) {
    const cam = G.camera; cam.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9, out = 0;
    for (let i = 0; i < p.length; i += 3) {
      _v.set(p[i], p[i + 1], p[i + 2]).project(cam); const x = _v.x * 0.5 + 0.5, y = 0.5 - _v.y * 0.5;
      if (_v.z > 1 || x < 0 || x > 1 || y < 0 || y > 1) out++;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return { x0: r2(x0), x1: r2(x1), y0: r2(y0), y1: r2(y1), out: r2(out / Math.max(1, p.length / 3)), h: r2(y1 - y0), w: r2(x1 - x0) };
  }
  R.enter = () => { G.autoDialog = true; G.autoChoice = 0; G.S.stats.wins = 10; take(); };

  // ---- viewer ----
  let host = null;
  const menu = async (key) => { for (let i = 0; i < 20 && !DBG.topUI(); i++) { DBG.press(key); await adv(0.2); } await adv(0.3); return DBG.topUI(); };
  const close = async () => { for (let i = 0; i < 10 && (DBG.topUI() || G.busy); i++) { DBG.topUI()?.api?.close(); await adv(0.2); } };
  R.viewSizes = async (id) => {
    await C.loadCreatures([id]); G.S.party = [mon(id)]; G.S.dex[id] = 2;
    const V = VW.viewer(), sizes = {};
    for (const [k, key] of [['party', 'KeyP'], ['dex', 'KeyX']]) {
      await menu(key); if (!(await until(() => V.c && V.cv.isConnected, 5))) throw new Error(`${k} menu shows no viewer`); await adv(0.1);
      sizes[k] = [V.cv.clientWidth || 300, V.cv.clientHeight || 300]; await close();
    }
    host = document.createElement('div'); host.className = 'stage'; host.style.cssText = 'position:fixed;left:0;top:0;min-height:0;z-index:-1'; document.body.append(host);
    return sizes;
  };
  async function thumbOf(id, shiny) {
    const box = document.createElement('div'); box.innerHTML = VW.thumb(id, shiny); document.body.append(box);
    const im = box.firstChild; for (let i = 0; i < 100 && !im.getAttribute('src'); i++) { VW.tickViewer(0); if (!im.getAttribute('src')) await sleep(10); }
    const u = im.getAttribute('src'); box.remove(); return u;
  }
  R.view = async (id, sizes, keep) => {
    take(); await C.loadCreatures([id]); const V = VW.viewer(), out = { fails: [], warns: [] };
    try {
      for (const shiny of [false, true]) {
        const u = await thumbOf(id, shiny); if (!u) { out.fails.push('no thumbnail'); continue; }
        const k = cover(read(await image(u), 112, 112), 112, 112);
        if (!shiny) { out.thumb = k; if (keep) out.thumbUrl = u; if (k.fill < 0.5) out.fails.push(`thumbnail fills only ${Math.round(k.fill * 100)}%`); if (k.edge) out.fails.push('thumbnail is cropped'); }
        else if (k.area < 0.02) out.fails.push('empty shiny thumbnail');
      }
      for (const [name, [w, h]] of Object.entries(sizes)) {
        const f = Math.min(1, 220 / Math.max(w, h)), cw = Math.round(w * f), ch = Math.round(h * f);
        host.style.width = cw + 'px'; host.style.height = ch + 'px'; V.key = '';
        V.show(host, id, { shiny: false });
        if (!V.c?.hd) { out.fails.push('viewer shows no HD model'); break; }
        V.cv.style.cssText = `position:absolute;inset:0;width:${cw}px;height:${ch}px`;
        const deco = V.c.obj.parent.parent.parent.children[0];
        Object.assign(V.st, { born: 1, next: 1e9, idle: 0, vel: 0 });
        for (let i = 0; i < 10; i++) V.c.update(0.05);
        let worst = null;
        for (const rot of [0.45 + (V.st.fit.turn || 0), 1.57]) {
          Object.assign(V.st, { rot, idle: 0, vel: 0 }); if (deco) deco.visible = false; V.tick(0.001);
          const k = cover(read(V.cv, cw, ch), cw, ch);
          if (rot !== 1.57) { out[name] = k; if (keep && name === 'party') out.viewUrl = grab.toDataURL(); }
          if (k.edge) worst = k;
        }
        if (deco) deco.visible = true;
        if (worst) out.fails.push(`${name} viewer crops the model`);
        if (out[name].fill < 0.35) out.fails.push(`${name} viewer fills only ${Math.round(out[name].fill * 100)}%`);
      }
      // Poking starts a clip, so it waits until every resting view is measured.
      if (V.c?.hd) { V.poke(); for (let i = 0; i < 10; i++) V.c.update(0.05); V.tick(0.001); }
      V.cv.style.cssText = ''; V.key = '';
    } catch (e) { out.fails.push(String(e.stack || e)); }
    out.fails.push(...take()); return out;
  };
  // Walks the real Pokédex and party screens.
  R.menus = async (list) => {
    take(); for (const id of list) G.S.dex[id] = 2;
    G.noRender = true;
    try {
      await C.loadCreatures(list);
      const h = await menu('KeyX'), V = VW.viewer();
      for (const id of list) {
        const i = h.btns().findIndex((b) => b.dataset.i === id); if (i < 0) { errs.push(`${id} missing from the Pokédex`); continue; }
        h.i = i; h.refresh(false);
        if (!(await until(() => V.c && V.st.id === id, 2))) errs.push(`the Pokédex does not show ${id}`);
      }
      await close();
      for (let i = 0; i < list.length; i += 6) {
        G.S.party = list.slice(i, i + 6).map((id, j) => mon(id, 50, j % 2 === 1));
        const p = await menu('KeyP'); for (let j = 0; j < G.S.party.length; j++) { p.i = j; p.refresh(false); } await close();
      }
    } catch (e) { errs.push(String(e.stack || e)); }
    G.noRender = false; await close(); return take();
  };

  // ---- follower ----
  R.follow = async (id, at, keep) => {
    take(); await C.loadCreatures([id]); const out = { fails: [], warns: [] }, P = G.player;
    try {
      G.S.party = [mon(id)]; P.vx = P.vz = 0; P.yaw = Math.PI; DBG.tp(at.x, at.z, 0);
      if (!(await until(() => DBG.fol?.m === G.S.party[0], 5))) throw new Error('no follower');
      const f = DBG.fol; f.next = 1e9; f.act = f.goal = null;
      if (!f.c.hd) out.fails.push('follower is not an HD model');
      await adv(0.8);
      const b = boxOf(points(f.c.obj), f.base); Object.assign(out, dims(b), { r: r2(f.r) });
      if (out.hi > 2.1) out.fails.push(`follower stands ${out.hi} m tall`);
      if (Math.max(out.w, out.l) > 3.2) out.fails.push(`follower spans ${Math.max(out.w, out.l)} m`);
      if (Math.max(out.hi, out.w, out.l) < 0.45) out.fails.push(`follower is tiny (${out.hi} m)`);
      // Body points inside the player's space.
      const near = () => { const p = points(f.c.obj, 600, true); let n = 0; for (let i = 0; i < p.length; i += 3) if (Math.hypot(p[i] - P.x, p[i + 2] - P.z) < 0.25 && p[i + 1] - f.c.obj.position.y < 1.5) n++; return n / Math.max(1, p.length / 3); };
      out.clip = r2(near());
      if (keep) out.url = snap(); else touch();
      G.steer = { x: 0, z: -1 }; await adv(1.2); G.steer = null;
      out.lag = r2(Math.hypot(f.x - P.x, f.z - P.z));
      if (out.lag > 6 + f.r) out.fails.push(`follower fell ${out.lag} m behind`);
      await adv(1.5); out.clip = Math.max(out.clip, r2(near()));
      if (out.clip > 0.08) out.warns.push(`follower overlaps the player (${Math.round(out.clip * 100)}%)`);
      const bad = broken(f.c.obj); if (bad) out.fails.push(`NaN in ${bad}`);
    } catch (e) { out.fails.push(String(e.stack || e)); }
    G.steer = null; out.fails.push(...take()); return out;
  };

  // ---- battle ----
  const attack = (m) => m.moves.filter((x) => D.MOVES[x.id]?.pow).sort((a, b) => D.MOVES[b.id].pow - D.MOVES[a.id].pow)[0]?.id || 'tackle';
  const side = (s) => {
    const e = F.extents(s), b = boxOf(points(s.c.obj), s.s);
    return { ...dims(b), fitH: r2(s.h), r: r2(s.r), cy: r2(s.cy), k: r2(s.s / s.c.scale), measured: !!e.pts, winged: e.winged, front: r2(e.front), back: r2(e.back) };
  };
  const shotOf = (B, kind, A, Dd, who) => { B.shot(kind, A, Dd, true); B.director.update(0); return onScreen(points(who.c.obj, 500, true)); };
  const drive = async (p, max = 30) => { let done = false, err = null; Promise.resolve(p).then(() => (done = true), (e) => { done = true; err = e; }); const ok = await until(() => { if (DBG.topUI()?.battleMsg) G.battle.clicked = true; return done; }, max); if (err) throw err; if (!ok) throw new Error('battle step timed out'); };
  R.battleStart = async (a, b, biome) => {
    take(); await C.loadCreatures([a, b]);
    G.S.party = [mon(a)]; G.S.dex[b] = 2;
    DBG.fight({ team: [[b, 60]], biome, paceTier: 'normal' });
    if (!(await until(() => { if (DBG.topUI()?.battleMsg) G.battle.clicked = true; return DBG.topUI()?.bmenu; }, 60))) throw new Error('battle did not start: ' + take().join(' '));
    return take();
  };
  R.battle = async (a, b, keep) => {
    take(); await C.loadCreatures([a, b]); const B = G.battle, out = { [a]: { fails: [], warns: [] }, [b]: { fails: [], warns: [] } }, A = out[a], E = out[b];
    try {
      const pm = mon(a), em = mon(b); G.S.party = [pm]; B.foes = [em];
      await drive(B.sendOut(em, false, true)); await drive(B.sendOut(pm, true));
      B.shot('idle', B.P, B.E, true); await adv(1.2);
      for (const [s, o] of [[B.P, A], [B.E, E]]) {
        if (!s.c.hd) o.fails.push('no HD model in battle');
        Object.assign(o, side(s)); o.idle = onScreen(points(s.c.obj, 500, true));
        if (!o.measured) o.fails.push('measured shape rejected by framing');
        if (o.idle.out > 0.03) o.fails.push(`idle shot crops ${Math.round(o.idle.out * 100)}%`);
        const size = Math.max(o.idle.h, o.idle.w * 1.5);
        if (size < (s.mine ? 0.16 : 0.09)) o.fails.push(`small in the idle shot (${Math.round(o.idle.h * 100)}% of the frame)`);
        if (o.front > 3.6) o.warns.push(`reaches ${o.front} m toward the foe`);
      }
      const gapX = A.idle.x1 - E.idle.x0, gapY = Math.min(A.idle.y1, E.idle.y1) - Math.max(A.idle.y0, E.idle.y0);
      if (gapX > E.idle.w * 0.5 && gapY > E.idle.h * 0.5) A.warns.push(`hides ${b} in the idle shot`);
      if (keep) out.url = snap(); else touch();
      for (const [s, o, f] of [[B.P, A, B.E], [B.E, E, B.P]]) {
        o.face = shotOf(B, 'face', s, f, s); o.attack = shotOf(B, 'attack', s, f, s); o.impact = shotOf(B, 'impact', f, s, s);
        for (const k of ['face', 'attack', 'impact']) if (o[k].out > 0.08) o.fails.push(`${k} shot crops ${Math.round(o[k].out * 100)}%`);
        if (Math.max(o.face.h, o.face.w * 1.4) < 0.3) o.fails.push(`small in the face shot (${Math.round(o.face.h * 100)}%)`);
      }
      if (keep) { B.shot('face', B.E, B.P, true); B.director.update(0); E.url = snap(360); }
      B.shot('idle', B.P, B.E, true);
      for (const [s, f] of [[B.P, B.E], [B.E, B.P]]) await drive(B.useMove(s, f, { mv: { id: attack(s.b.m), pp: 5 }, script: { dmg: 0.1, crit: false, miss: false } }));
      for (const [s, o] of [[B.P, A], [B.E, E]]) { const bad = broken(s.c.obj); if (bad) o.fails.push(`NaN in ${bad}`); if (s.c.obj.position.distanceTo(s.home) > 0.5 || Math.abs(s.c.obj.scale.x - s.s) > 0.05 * s.s) o.warns.push('left off its mark after a move'); }
      await drive(B.faint(B.E));
    } catch (e) { A.fails.push(String(e.stack || e)); }
    document.body.classList.remove('cine');
    A.fails.push(...take()); return out;
  };
  R.battleEnd = async () => {
    const B = G.battle; if (!B) return [];
    if (!B.E.c.obj.visible) await drive(B.sendOut(B.foes[0], false, true));
    B.runs = 5; DBG.clock.skip = true; document.querySelector('.bmenu [data-i="run"]')?.click();
    await until(() => !G.battle && !G.busy, 20); DBG.clock.skip = false; return take();
  };

  // ---- evolution ----
  R.evolve = async (from, to, keep) => {
    take(); await C.loadCreatures([from, to]); const { evolve } = await import('/src/battle.js');
    const out = { fails: [], warns: [] }, m = mon(from, 50); G.S.party = [m];
    const tell = G.tell; G.tell = async () => {};
    try {
      let done = false; DBG.run(async () => { try { await evolve(m, to); } finally { done = true; } });
      if (!(await until(() => document.querySelector('.evo') || done, 10))) throw new Error('evolution did not start');
      const scene = G.view.scene, roots = scene.children.filter((o) => o.isGroup && (!o.visible || meshes(o).some((q) => q.isSkinnedMesh)));
      const [oa, ob] = roots;
      if (!oa || !ob) throw new Error('evolution models not found');
      await adv(1.6, 0.1); out.before = onScreen(points(oa, 400, true));
      if (out.before.out > 0.05) out.fails.push(`opening shot crops ${from} (${Math.round(out.before.out * 100)}%)`);
      // The light silhouette should have the outline of the model it stands for.
      const mats = new Map(); ob.traverse((o) => { if (o.isMesh) mats.set(o, o.material); });
      if (await until(() => ob.visible || m.id === to, 12)) {
        const sil = [...mats].find(([o, mt]) => o.material !== mt);
        if (!sil) out.fails.push('no silhouette');
        else {
          const { cam } = studio(), par = ob.parent, pos = ob.position.clone(), q = ob.quaternion.clone(), sc = ob.scale.clone();
          const fake = { obj: ob, scale: 1 };
          const swap = [...mats].filter(([o, mt]) => o.material !== mt).map(([o, mt]) => [o, mt, o.material]);
          ob.position.set(0, 0, 0); ob.quaternion.identity(); ob.scale.setScalar(1); ob.updateMatrixWorld(true);
          const restore = (on) => { for (const [o, mt, s] of swap) o.material = on ? s : mt; };
          restore(false); const box = boxOf(points(ob)); restore(true);
          stage([fake], box.isEmpty() ? new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 2, 1)) : box);
          cam.zoom = 0.7; cam.updateProjectionMatrix();
          const a = render(fake, 0.4, 96); if (keep) out.silUrl = S.cv.toDataURL();
          restore(false); const b = render(fake, 0.4, 96); restore(true);
          cam.zoom = 1; cam.updateProjectionMatrix();
          let i = 0, u = 0; for (let k = 3; k < a.length; k += 4) { const x = a[k] > 128, y = b[k] > 128; if (x && y) i++; if (x || y) u++; }
          out.sil = r2(u ? i / u : 0); if (out.sil < 0.7) out.fails.push(`silhouette matches only ${Math.round(out.sil * 100)}% of the model`);
          par.add(ob); ob.position.copy(pos); ob.quaternion.copy(q); ob.scale.copy(sc);
        }
      }
      if (!(await until(() => document.querySelector('.evo-card.on') || done, 20))) throw new Error('evolution never revealed');
      if (done) throw new Error('evolution ended early');
      await adv(1.5, 0.1); out.after = onScreen(points(ob, 400, true));
      if (out.after.out > 0.05) out.fails.push(`reveal crops ${to} (${Math.round(out.after.out * 100)}%)`);
      else if (out.after.x1 > 0.99 || out.after.y0 < 0.01) out.warns.push(`${to} touches the edge in the reveal`);
      if (Math.max(out.after.h, out.after.w * 1.5) < 0.25) out.fails.push(`${to} is small in the reveal (${Math.round(out.after.h * 100)}%)`);
      if (keep) out.url = snap(); else touch();
      for (let i = 0; i < 100 && !done; i++) { DBG.press('Enter'); const t = DBG.topUI(); if (t?.opts) t.el.querySelector('button[data-i]:last-of-type')?.click(); await adv(0.2, 0.1); }
      if (!done) out.fails.push('evolution did not finish');
      if (m.id !== to) out.fails.push('evolution was not applied');
    } catch (e) { out.fails.push(String(e.stack || e)); }
    G.tell = tell; out.fails.push(...take()); return out;
  };
}

// ---------------------------------------------------------------- driver
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/tmp/dev/node_modules/playwright-core');
const chrome = process.env.CHROME || ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => fs.existsSync(p));
const browsers = [];
async function open(game) {
  const b = await chromium.launch({ executablePath: chrome, args: [...(process.platform === 'linux' ? ['--use-angle=gl'] : []), '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--mute-audio'] });
  browsers.push(b);
  const page = await b.newPage({ viewport: { width: W, height: H } });
  page.setDefaultTimeout(0);
  await page.addInitScript(() => {
    let s = 20261230; Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    let d; Object.defineProperty(window, 'DBG', { configurable: true, get: () => d, set: (v) => { d = v; if (v) v.G.manual = true; } });
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => (d?.G.manual ? setTimeout(() => f(performance.now()), 250) : raf(f));
  });
  const ev = (f, a) => page.evaluate(f, a);
  if (game) {
    await page.goto(`${base}/?debug&pr=${pr}`); await page.waitForFunction(() => window.DBG, null, { polling: 200, timeout: 300000 });
    await enter({ eval: ev }, { x: AT.x, z: AT.z, party: [['squirtle', 30]] });
    await ev(install); await ev(() => R.enter());
  } else {
    // A bare page on the dev server: no world to build, and nothing loaded before it is timed.
    await page.route('**/__roster', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><link rel="icon" href="data:,"></head><body><div id="ui"></div></body></html>' }));
    await page.goto(`${base}/__roster`); await ev(install); await ev(() => R.warm());
  }
  return { ev, close: () => b.close() };
}
const AT = { x: 0, z: 160 };
const res = Object.fromEntries(ids.map((id) => [id, {}]));
const fails = [], warns = [];
const note = (id, stage, r) => { for (const f of r.fails || []) { fails.push(`${id} [${stage}] ${f}`); console.log(`FAIL ${id} [${stage}] ${f}`); } for (const w of r.warns || []) { warns.push(`${id} [${stage}] ${w}`); console.log(`warn ${id} [${stage}] ${w}`); } };
const save = (f, u) => { fs.mkdirSync(path.dirname(path.resolve(f)), { recursive: true }); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); console.log(f); };
const strip = (r) => Object.fromEntries(Object.entries(r).filter(([k, v]) => !(typeof v === 'string' && v.startsWith('data:'))));
const cells = {};
const cell = (k, label, url) => { if (url) (cells[k] ||= []).push({ label, url }); };
const pad = (v, n) => String(v).padStart(n);

// Runs `fn` over items on up to `jobs` pages.
async function spread(items, game, setup, fn, end) {
  const n = Math.min(jobs, items.length); if (!n) return;
  const queue = [...items];
  await Promise.all(Array.from({ length: n }, async () => {
    const p = await open(game);
    try { const ctx = await setup?.(p, queue); while (queue.length) await fn(p, queue.shift(), ctx); await end?.(p, ctx); } finally { await p.close(); }
  }));
}

async function modelStage() {
  const p = await open(false), keep = !!shots;
  if (on('load')) console.log('species'.padEnd(12), ' load stall build shiny again  draw upd ms  tris draws   height radius   w x h x l');
  for (const id of ids) {
    if (on('load')) {
      const r = (res[id].load = await p.ev((id) => R.load(id), id));
      if (Math.max(r.stall, r.build || 0, r.shinyBuild || 0) > limit) r.fails.push(`stalls ${Math.max(r.stall, r.build || 0, r.shinyBuild || 0)} ms`);
      if (r.again > limit / 4) r.fails.push(`rebuilding takes ${r.again} ms`);
      if (r.update > 1.5) r.warns.push(`update costs ${r.update} ms`);
      if (r.battle) console.log(id.padEnd(12), pad(r.load, 5), pad(r.stall, 5), pad(r.build, 5), pad(r.shinyBuild, 5), pad(r.again, 5), pad(r.draw, 5), pad(r.update, 6), pad(r.tris, 6), pad(r.draws, 5), ' ', pad(r.height, 5), pad(r.radius, 6), `  ${r.battle.w} x ${r.battle.h} x ${r.battle.l}`);
      note(id, 'load', r);
    }
    if (on('shiny')) {
      const r = await p.ev(([id, k]) => R.shiny(id, k ? 160 : 128, k), [id, keep]);
      if (!distinct(r)) r.fails.push(`shiny too close (distance ${r.mean}, ${Math.round(r.changed * 100)}% changed, ${Math.round(r.strong * 100)}% strong)`);
      res[id].shiny = strip(r);
      cell('shiny', id, r.a); cell('shiny', `shiny ${r.mean} / ${Math.round(r.changed * 100)}%`, r.b);
      note(id, 'shiny', r);
    }
  }
  if (sheetFile) {
    const list = []; for (const id of ids) list.push({ id, url: await p.ev(([id, s]) => R.portrait(id, s), [id, px]) });
    save(sheetFile, await p.ev(([l, s, t]) => R.overview(l, s, t), [list, px, `${ids.length} Pokémon${args.length || all ? '' : ' of the later campaign'}`]));
  }
  await p.close();
}

async function gameStages() {
  const keep = !!shots;
  const tasks = [];
  if (on('view') || on('follow')) tasks.push(async () => {
    const p = await open(true);
    if (on('view')) {
      note('menus', 'view', { fails: await p.ev((l) => R.menus(l), ids) });
      const sizes = await p.ev((id) => R.viewSizes(id), ids[0]);
      for (const id of ids) { const r = await p.ev(([id, s, k]) => R.view(id, s, k), [id, sizes, keep]); res[id].view = strip(r); cell('thumb', id, r.thumbUrl); cell('view', id, r.viewUrl); note(id, 'view', r); }
      console.log(`view: ${ids.length} checked`);
    }
    if (on('follow')) {
      for (const id of ids) { const r = await p.ev(([id, at, k]) => R.follow(id, at, k), [id, AT, keep]); res[id].follow = strip(r); cell('follow', `${id} ${r.w}x${r.hi}x${r.l}`, r.url); note(id, 'follow', r); }
      console.log(`follow: ${ids.length} checked`);
    }
    await p.close();
  });
  if (on('battle')) tasks.push(async () => {
    // Each species fights once on each side.
    const pairs = ids.map((id, i) => [id, ids[(i + Math.max(1, ids.length >> 1)) % ids.length]]);
    let n = 0;
    await spread(pairs, true, (p, q) => p.ev(([a, b, bi]) => R.battleStart(a, b, bi), [...q[0], biome]).then((f) => note('battle', 'start', { fails: f })), async (p, [a, b]) => {
      const r = await p.ev(([a, b, k]) => R.battle(a, b, k), [a, b, keep]);
      cell('battle', `${a} vs ${b}`, r.url); cell('face', b, r[b].url);
      res[a].mine = strip(r[a]); res[b].foe = strip(r[b]); note(a, 'battle', r[a]); if (a !== b) note(b, 'battle', r[b]);
      if (++n % 10 === 0) console.log(`battle: ${n}/${pairs.length}`);
    }, (p) => p.ev(() => R.battleEnd()).then((f) => note('battle', 'end', { fails: f })));
    console.log(`battle: ${pairs.length} checked`);
  });
  if (on('evolve')) tasks.push(async () => {
    const set = new Set(ids), pairs = [];
    for (const d of Object.values(DEX)) for (const e of [d.evo, ...(d.branches || [])]) if (e && (set.has(d.id) || set.has(e[1]))) pairs.push([d.id, e[1]]);
    res.evolutions = {};
    await spread(pairs, true, null, async (p, [a, b]) => {
      const r = await p.ev(([a, b, k]) => R.evolve(a, b, k), [a, b, keep]);
      res.evolutions[`${a}>${b}`] = strip(r); cell('evolve', `${a} > ${b}`, r.url); cell('silhouette', `${b} ${r.sil}`, r.silUrl); note(`${a}>${b}`, 'evolve', r);
    });
    console.log(`evolve: ${pairs.length} checked`);
  });
  for (const t of tasks) await t();
}

try {
  if (on('load') || on('shiny') || sheetFile) await modelStage();
  await gameStages();
  if (shots && Object.keys(cells).length) {
    const p = await open(false);
    const L = { shiny: [8, 160, 160, 48], thumb: [10, 128, 128, 90], view: [8, 160, 160, 48], follow: [4, 400, 225, 16], battle: [4, 400, 225, 16], face: [5, 320, 180, 25], evolve: [4, 400, 225, 16], silhouette: [10, 128, 128, 90] };
    for (const [k, list] of Object.entries(cells)) { const [c, w, h, per] = L[k]; for (let i = 0; i * per < list.length; i++) save(path.join(shots, `${k}-${i + 1}.jpg`), await p.ev((a) => R.sheet(...a), [list.slice(i * per, i * per + per), c, w, h])); }
    await p.close();
  }
} catch (e) { console.error(e); fails.push(String(e.message || e)); }
for (const b of browsers) await b.close().catch(() => {});
if (json) fs.writeFileSync(json, JSON.stringify({ fails, warns, res }, null, 1));
console.log(`\n${ids.length} species, ${fails.length} failed, ${warns.length} warnings`);
if (fails.length) console.log(fails.map((f) => '  ' + f.split('\n')[0]).join('\n'));
process.exit(fails.length ? 1 : 0);
