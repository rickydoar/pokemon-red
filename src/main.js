import './style.css';
import * as THREE from 'three';
import { U, POST, QUALITY, ctx as hdCtx, setPusher, installFog } from './hd/shared.js';
import { createPipeline } from './hd/post.js';
import { preloadCreatures } from './hd/creatures/index.js';
import { preloadHumans } from './hd/humans.js';
import { showcaseState, showcaseNpcs, showcaseObjective, titleScene, runTrailer, playShot, trailerShots } from './hd/showcase.js';
import { getArena } from './arena.js';
import { clamp, lerp, damp, angDiff, rand, randi, pick, clock, anim, wait, tickTweens, input, initInput, held, hit, axis, glowTex } from './core.js';
import { G, newState, saveGame, loadGame, flag, setFlag, lead, makeMon, addMon, give } from './state.js';
import { setRenderer, cutaway } from './env.js';
import { preloadWorld } from './hd/world/geo.js';
import { buildOverworld, BUILDINGS, CAVES, zoneAt, inGrass, inBuilding, ZONE, groundSign } from './world.js';
import { buildInterior, CAVE_PATH } from './interiors.js';
import { makeCreature, makeBall, makeHuman, loadCreatures, creatureReady } from './models.js';
import { initAudio, sfx, cry, music, toggleMute, audio } from './audio.js';
import { FX, V3 } from './fx.js';
import { DEX, BADGES, healMon } from './data.js';
import { el, esc, root, nav, pushUI, popUI, tickUI, uiOpen, topUI, say, toast, layer, banner, fade, flashScreen, fmt, hpBar, monName, statusTag, modal } from './ui.js';
import { NPCS, trigger, onEnter, objective, waypoint } from './story.js';
import { runBattle } from './battle.js';
import { openMenu, MENUS, drawMinimap, openPC, openShop } from './menus.js';
import { findPath } from './nav.js';

// ================= renderer =================
const params = new URLSearchParams(location.search), LOW = params.has('low');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('debug') });
let PR = +params.get('pr') || (LOW ? 0.6 : Math.min(devicePixelRatio, QUALITY.level === 'ultra' ? 2 : 1.5));
installFog(); hdCtx.renderer = renderer; G.renderer = renderer;
const pipe = (G.pipe = createPipeline(renderer)); pipe.setSize(innerWidth, innerHeight, PR);
document.getElementById('app').append(renderer.domElement); setRenderer(renderer); initInput(renderer.domElement);
const camera = (G.camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 5000));
function resize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); pipe.setSize(innerWidth, innerHeight, PR); }
addEventListener('resize', resize);

await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
await Promise.all([preloadCreatures(), preloadHumans(), preloadWorld()]);
const world = (G.areas.world = buildOverworld());
const wfx = new FX(world.scene);
NPCS.push(...showcaseNpcs);
for (const n of NPCS) if (n.prop === 'sign') groundSign(world, n.x, n.z, n.yaw, n.text);
document.getElementById('loading').remove();

// ================= HUD =================
const hud = el(`<div class="tl"><div class="obj panel"><div class="arrow">➤</div><div><small>Objective</small><b class="ot"></b><span class="os"></span></div></div><div class="hparty"></div></div>
<div class="tr"><div class="mini"><canvas width="180" height="180"></canvas><span>N</span></div><div class="zone panel"></div><div class="btns"><button data-m="menu" title="Menu (Esc)">☰</button><button data-m="team" title="Pokémon (P)">✦</button><button data-m="bag" title="Bag (B)">🎒</button><button data-m="map" title="Map (M)">🗺</button><button data-m="mute" title="Mute (N)">♪</button></div></div>
<div class="prompt panel"></div><div class="hint">WASD move · Shift sprint · Drag camera · E interact · Esc menu · U unstick</div>`, 'hud');
root.prepend(hud); for (const l of ['toasts', 'banner', 'floats', 'flash', 'fade']) layer(l);
const $ = (s) => hud.querySelector(s), mini = $('canvas'), promptEl = $('.prompt');
const mute = () => { const m = toggleMute(); $('[data-m=mute]').textContent = m ? '×' : '♪'; toast(m ? 'Sound off' : 'Sound on'); };
hud.querySelector('.btns').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.m; b.blur(); if (k === 'mute') return mute(); if (!G.busy && !uiOpen()) script(k === 'menu' ? openMenu : () => MENUS[k]()); };
promptEl.onclick = () => G.target && interact(G.target);
G.mute = mute;
G.refreshHud = () => { if (!G.S) return; $('.hparty').innerHTML = G.S.party.map((m) => `<div class="chip panel ${m.hp <= 0 ? 'ko' : ''}"><span>${monName(m)} <small>${m.lv}</small>${statusTag(m.status)}</span>${hpBar(m)}</div>`).join(''); };

// ================= player =================
const P = (G.player = { x: 0, z: 0, vx: 0, vz: 0, yaw: 0, h: makeHuman('red') });
const C = (G.cam = { yaw: 0, pitch: 0.3, dist: 6.5, cur: 6.5, look: V3() });
const align = (o, y = P.yaw) => { o.position.set(P.x, G.area.ground(P.x, P.z), P.z); o.rotation.y = y; };
let fol = null, safe = [], grassD = 0, stepT = 0, navT = 0, graceT = 0, path = [], doorLock = false;
G.npcs = []; G.wilds = [];

function script(fn) {
  if (G.busy) return Promise.resolve();
  G.busy = true; P.vx = P.vz = 0; P.h.speed = 0; promptEl.classList.remove('on'); input.pressed.clear();
  return (async () => { try { await fn(); } catch (e) { console.error(e); G.errors = (G.errors || []).concat(String(e.stack || e)); } G.busy = false; navT = 0; if (G.mode === 'play') { G.refreshNpcs(); G.refreshHud(); if (G.dirty) { G.dirty = false; saveGame(); } } input.pressed.clear(); })();
}

// Species likely to appear around a spot, loaded before they are needed.
function needs(id, x, z) {
  const out = G.S.party.map((m) => m.id);
  for (const n of NPCS) if (n.area === id && n.mon) out.push(n.mon);
  if (id === 'cave') out.push(...ZONE.cave.enc.map((e) => e[0]));
  else if (id === 'world') for (const q of Object.values(ZONE)) if (q.grass?.some((g) => Math.hypot(g[0] - x, g[1] - z) < 90)) out.push(...q.enc.map((e) => e[0]));
  return out;
}
function getArea(id) { return (G.areas[id] ||= buildInterior(id)); }
function freeSpot(area, x, z, r = 0.6) {
  const ok = (a, b) => area.inside(a, b) && !area.blocked(a, b, r);
  if (ok(x, z)) return { x, z };
  for (let d = 0.5; d < 14; d += 0.5) for (let i = 0; i < 16; i++) { const a = x + Math.cos(i * 0.3927) * d, b = z + Math.sin(i * 0.3927) * d; if (ok(a, b)) return { x: a, z: b }; }
  return { x, z };
}
function place(id, x, z, yaw) {
  clearEnts(); const A = (G.area = getArea(id)); A.fx ||= id === 'world' ? wfx : new FX(A.scene); A.fx.clear();
  P.x = x; P.z = z; P.yaw = yaw ?? 0; P.vx = P.vz = 0; A.scene.add(P.h.obj); A.scene.add(beacon); align(P.h.obj);
  C.yaw = P.yaw + Math.PI; C.pitch = A.cave ? 0.85 : A.indoor ? 0.72 : 0.17; C.dist = A.cave ? 13 : A.indoor ? 9.5 : 5.6; if (A.cam) { C.pitch = A.cam.pitch ?? C.pitch; C.dist = A.cam.dist ?? C.dist; } if (A.indoor) C.yaw = 0; else if (G.exitCam) { G.exitCam = false; C.yaw = P.yaw + 1.1; C.pitch = 0.35; } C.cur = C.dist; C.look.set(x, A.ground(x, z) + 1.4, z);
  safe = [{ x, z }]; doorLock = true; graceT = 3; grassD = -10; G.zone = null; navT = 0; path = [];
  if (A.out?.kind === 'center') setFlag('v_' + id);
  G.view = worldView; G.refreshNpcs(); syncFollower(true); updateZone(); updateCam(1, true);
}
G.warp = async (id, x, z, yaw) => {
  sfx('door'); await fade(1);
  const A = getArea(id); if (x === undefined) { const s = A.spawn || A.ends.west.spawn; x = s.x; z = s.z; yaw = Math.PI; }
  await loadCreatures(needs(id, x, z)); place(id, x, z, yaw); await fade(0);
  const f = await onEnter(A); if (f) await f();
};
G.nudge = (dx, dz) => { const s = freeSpot(G.area, P.x + dx, P.z + dz); P.x = s.x; P.z = s.z; align(P.h.obj); };
G.warpFlash = (c = '#fff') => flashScreen(c, 0.85);
G.save = () => saveGame(); G.openPC = openPC; G.openShop = openShop; G.tell = (t) => say('', t);
G.afterBattle = () => { C.look.set(P.x, G.area.ground(P.x, P.z) + 1.4, P.z); updateCam(1, true); music(zoneMusic()); G.refreshHud(); graceT = 4; grassD = -12; };

G.fight = async ({ team, foes, trainer, biome, noWhiteout }) => {
  foes ||= team.map(([id, lv, moves]) => makeMon(id, lv, { iv: 8, shiny: false, moves }));
  biome ||= G.area.biome || G.zone?.biome || ZONE[G.zone?.entry]?.biome || 'meadow';
  const r = await runBattle({ foes, trainer, biome, where: G.area.cave ? 'Mt. Moon' : G.zone?.name || G.area.name });
  if (r === 'lose') {
    G.S.stats.losses++;
    if (noWhiteout) { G.S.party.forEach(healMon); return false; }
    const lost = Math.min(Math.floor(G.S.money * 0.05), 500); G.S.money -= lost;
    await say('', `${G.S.name} hurried back to safety, dropping ₽${lost} along the way…`);
    G.S.party.forEach(healMon); await G.warp(G.S.respawn); toast('Your team was healed.'); saveGame();
  }
  G.dirty = true;
  G.refreshHud(); return r === 'win' || r;
};

// ================= entities =================
let alertTex;
function alertSprite() {
  if (!alertTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill(); g.fillStyle = '#e22'; g.font = '900 48px Arial'; g.textAlign = 'center'; g.fillText('!', 32, 49); alertTex = new THREE.CanvasTexture(c); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: alertTex, depthTest: false })); s.scale.setScalar(0.8); s.renderOrder = 10; return s;
}
const pending = new Map();
function clearEnts() { for (const n of G.npcs) dropEnt(n); G.npcs = []; for (const w of G.wilds) w.c.dispose(); G.wilds = []; fol?.c.dispose(); fol = null; pending.clear(); }
function dropEnt(n) { n.obj?.removeFromParent(); n.c?.dispose(); n.glow?.removeFromParent(); }
const live = (n) => n.area === G.area.id && (!n.when || n.when());
G.refreshNpcs = () => {
  if (!G.area || G.mode !== 'play') return; const A = G.area;
  G.npcs = G.npcs.filter((n) => { if (live(n.d)) return true; dropEnt(n); return false; });
  for (const d of NPCS) {
    if (!live(d) || G.npcs.some((n) => n.d === d)) continue;
    if (d.mon && !creatureReady(d.mon)) { loadCreatures([d.mon]).then(() => creatureReady(d.mon) && G.refreshNpcs()); continue; }
    const n = { ...d, d, name: fmt(d.name) }; n.home = { x: d.x, z: d.z };
    if (d.prop === 'starter') { n.obj = makeBall('pokeball', 0.14); n.obj.position.set(d.x + 0.4, 1.14, d.z + 0.4); n.c = makeCreature(d.mon); n.c.obj.scale.multiplyScalar(Math.min(1.1, 0.95 / n.c.height, 0.55 / n.c.radius)); n.c.obj.position.set(d.x - 0.05, 1, d.z - 0.1); A.scene.add(n.c.obj); }
    else if (d.prop === 'item') { Object.assign(n, freeSpot(A, d.x, d.z, 0.8)); n.y = A.ground(n.x, n.z) + 0.8; n.obj = makeBall('greatball', 0.25); n.obj.position.set(n.x, n.y, n.z); n.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color(1.5, 2, 3), blending: THREE.AdditiveBlending, depthWrite: false })); n.glow.scale.setScalar(1.6); n.glow.position.copy(n.obj.position); A.scene.add(n.glow); }
    else if (d.prop === 'fossil') { n.obj = new THREE.Group(); n.obj.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.4), new THREE.MeshStandardMaterial({ color: d.id === 'helix' ? 0xc8b088 : 0xa07050, emissive: 0x403020, flatShading: true }))); const t = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 8, 20, d.id === 'helix' ? 6.28 : 3.14), new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xc08030, emissiveIntensity: 2 })); t.position.z = 0.36; n.obj.add(t); n.obj.position.set(d.x, 1.4, d.z); n.y = 1.4; }
    else if (d.prop === 'mon') { n.c = makeCreature(d.mon); n.obj = n.c.obj; n.obj.scale.multiplyScalar(1.4); n.obj.position.set(d.x, 0, d.z); n.obj.rotation.y = d.yaw; n.solid = 0.6; }
    else if (!d.prop) { n.h = pending.get(d) || makeHuman(d.look); pending.set(d, n.h); n.obj = n.h.obj; if (A.id === 'world') Object.assign(n, freeSpot(A, d.x, d.z)); n.home = { x: n.x, z: n.z }; n.obj.position.set(n.x, A.ground(n.x, n.z), n.z); n.obj.rotation.y = d.yaw; n.solid = 0.45; }
    if (n.obj) A.scene.add(n.obj);
    G.npcs.push(n);
  }
};
const dTo = (a, b = P) => Math.hypot(a.x - b.x, a.z - b.z);
function syncFollower(snap) {
  const m = G.mode === 'play' && G.S && lead(); const key = m ? m.uid + m.id : null;
  if (m && !creatureReady(m.id)) { loadCreatures([m.id]); return; }
  if (fol?.key !== key) { fol?.c.dispose(); fol = null; if (m) { fol = { key, m, c: makeCreature(m.id, m.shiny), x: P.x, z: P.z, yaw: P.yaw }; const k = Math.min(1, 1.7 / fol.c.height); fol.c.obj.scale.multiplyScalar(k); fol.r = Math.min(1.3, fol.c.radius * k); G.area.scene.add(fol.c.obj); snap = true; } }
  if (fol) { fol.m = m; if (snap) { const s = freeSpot(G.area, P.x - Math.cos(C.yaw) * (1.1 + fol.r), P.z + Math.sin(C.yaw) * (1.1 + fol.r), 0.4); fol.x = s.x; fol.z = s.z; fol.yaw = P.yaw; } pose(fol); }
}
const pose = (e) => { e.c.obj.position.set(e.x, G.area.ground(e.x, e.z), e.z); e.c.obj.rotation.y = e.yaw; };
function updFollower(dt) {
  const m = lead(); if ((fol?.key || null) !== (m ? m.uid + m.id : null)) syncFollower(true); if (!fol) return;
  // trail off the player's left so the camera keeps both in view
  const off = 1.1 + fol.r, ahead = 0.5 + Math.min(1.2, Math.hypot(P.vx, P.vz) * 0.25), cx = Math.cos(C.yaw), cz = -Math.sin(C.yaw);
  let want = P;
  for (const sd of [-1, 1]) { const x = P.x + cx * off * sd - Math.sin(C.yaw) * ahead, z = P.z + cz * off * sd - Math.cos(C.yaw) * ahead; if (G.area.inside(x, z) && !G.area.blocked(x, z, 0.3)) { want = { x, z }; break; } }
  const moving = Math.hypot(P.vx, P.vz) > 0.5, lateral = Math.abs((fol.x - P.x) * cx + (fol.z - P.z) * cz), between = (fol.x - P.x) * Math.sin(C.yaw) + (fol.z - P.z) * Math.cos(C.yaw) > 0.3 && lateral < off * 0.8;
  if (!moving && dTo(fol) < off + 1.5 && !between) want = fol;
  const d = dTo(fol, want), keep = want === P ? 1.5 + fol.r : 0.3;
  if (dTo(fol) > 18) return syncFollower(true);
  let sp = 0;
  if (d > keep) { sp = Math.min(14, d * 4); const a = Math.atan2(want.x - fol.x, want.z - fol.z); G.area.move(fol, Math.sin(a) * sp * dt, Math.cos(a) * sp * dt, 0.3); fol.yaw += angDiff(fol.yaw, a) * Math.min(1, dt * 10); }
  else fol.yaw += angDiff(fol.yaw, P.yaw) * Math.min(1, dt * 3);
  fol.c.move = damp(fol.c.move, sp > 0.8 ? 1 : 0, 8, dt); fol.c.update(dt); pose(fol);
}

// wild roaming
function rollWild(z) { if (G.showcase) return makeMon('pidgey', randi(7, 9), { shiny: false }); const tot = z.enc.reduce((s, e) => s + e[3], 0); let r = Math.random() * tot; for (const e of z.enc) if ((r -= e[3]) <= 0) return makeMon(e[0], randi(e[1], e[2])); const e = z.enc[0]; return makeMon(e[0], e[1]); }
const wildFight = (m) => script(async () => { sfx('alert'); flashScreen('#fff', 0.5); await wait(0.25); await G.fight({ foes: [m] }); });
let spawnT = 0;
function updWilds(dt) {
  const A = G.area;
  G.wilds = G.wilds.filter((w) => { if (dTo(w) > 75) { w.c.dispose(); return false; } return true; });
  if (G.S.repel > 0) { G.S.repel -= dt; for (const w of G.wilds) w.c.dispose(); G.wilds = []; return; }
  if ((spawnT -= dt) < 0 && G.wilds.length < 4 && G.S.party.length) {
    spawnT = 1.5; let x, z, zn;
    if (A.cave) { const q = pick(CAVE_PATH.slice(1, 6)); x = q[0] + rand(-3, 3); z = q[1] + rand(-3, 3); zn = ZONE.cave; }
    else if (A.id === 'world') { const cands = Object.values(ZONE).filter((q) => q.grass).flatMap((q) => q.grass.map((g) => [q, g])).filter(([, g]) => Math.hypot(g[0] - P.x, g[1] - P.z) < 60); if (cands.length) { const [q, g] = pick(cands); zn = q; const a = rand(0, 6.28), r = rand(0, g[2]); x = g[0] + Math.cos(a) * r; z = g[1] + Math.sin(a) * r; } }
    if (zn) { const d = Math.hypot(x - P.x, z - P.z); if (d > 14 && !A.blocked(x, z, 0.8) && A.inside(x, z) && (A.id !== 'world' || zn.id !== 'route1' || flag('rival1'))) { const m = rollWild(zn); if (!creatureReady(m.id)) loadCreatures([m.id]); else { const c = makeCreature(m.id, m.shiny); c.obj.scale.multiplyScalar(1.25); A.scene.add(c.obj); const w = { m, c, x, z, hx: x, hz: z, yaw: rand(0, 6), t: 0 }; pose(w); G.wilds.push(w); } } }
  }
  for (const w of G.wilds) {
    w.t -= dt; if (w.t < 0) { w.t = rand(1.5, 4); w.go = rand() < 0.6 ? { x: w.hx + rand(-3.5, 3.5), z: w.hz + rand(-3.5, 3.5) } : null; }
    let mv = 0; if (w.go && dTo(w, w.go) > 0.3 && !G.busy) { const a = Math.atan2(w.go.x - w.x, w.go.z - w.z); w.yaw += angDiff(w.yaw, a) * Math.min(1, dt * 6); A.move(w, Math.sin(a) * 1.6 * dt, Math.cos(a) * 1.6 * dt, 0.4); mv = 1; }
    w.c.move = mv; w.c.update(dt); pose(w);
    if (!G.busy && graceT <= 0 && dTo(w) < 1.4 && flag('rival1') && !G.noEnc) { G.wilds.splice(G.wilds.indexOf(w), 1); setTimeout(() => w.c.dispose(), 1500); wildFight(w.m); break; }
  }
}

// ================= interaction =================
const alertable = (n) => n.sight && !flag('t_' + n.id) && (flag('rival1'));
async function approach(n) {
  if (!n.h) return n.talk();
  n.yaw = Math.atan2(P.x - n.x, P.z - n.z); n.obj.rotation.y = n.yaw; 
  sfx('alert'); const s = alertSprite(); s.position.y = 2.3; n.obj.add(s); await wait(0.6); s.removeFromParent();
  const d = dTo(n) - 1.8; P.yaw = Math.atan2(n.x - P.x, n.z - P.z); align(P.h.obj);
  if (d > 0.2) { let t = 0; n.h.speed = 5; const T = Math.min(2, d / 6); await anim(T, (k) => { const ux = (P.x - n.x), uz = (P.z - n.z), l = Math.hypot(ux, uz); if (l > 1.9) { const st = Math.min(l - 1.8, ((k - t) * d)); G.area.move(n, (ux / l) * st, (uz / l) * st, 0.4); } t = k; n.obj.position.set(n.x, G.area.ground(n.x, n.z), n.z); }, (x) => x); n.h.speed = 0; }
  await n.talk();
}
G.engage = async (id) => { const n = G.npcs.find((q) => q.id === id); if (n) await approach(n); };
function interact(t) {
  if (G.busy || G.mode !== 'play') return;
  input.keys.clear();
  if (t.door) return script(() => (t.door.to ? G.warp(t.door.to) : say('', t.door.locked)));
  if (t.cave) return script(() => enterCave(t.cave));
  if (t.exit) return script(() => leave(t.exit));
  if (t === fol) return script(async () => { cry(DEX[fol.m.id].no); const m = fol.m, nm = DEX[m.id].name; fol.yaw = Math.atan2(P.x - fol.x, P.z - fol.z); if (!fol.c.play?.('happy')) fol.c.wobble = 0.6; G.area.fx.burst(fol.c.obj.position.clone().setY(fol.c.obj.position.y + 1.4), 0xff70a0, 14, 3, { pool: 'star', l: 1.6 }); await say('', m.hp < m.stats.hp * 0.4 ? `${nm} looks tired. A Pokémon Center would help.` : pick([`${nm} happily nuzzles your hand.`, `${nm} is enjoying the walk!`, `${nm} looks ready for anything.`])); });
  return script(async () => { P.yaw = Math.atan2(t.x - P.x, t.z - P.z); align(P.h.obj); if (t.h && t.r < 3) t.yaw = P.yaw + Math.PI; await t.talk(); });
}
const enterCave = (k) => { const s = getArea('cave').ends[k].spawn; return G.warp('cave', s.x, s.z, k === 'west' ? Math.PI : 0); };
function leave(k) {
  const A = G.area; if (A.cave) { const c = CAVES[k]; G.exitCam = true; return G.warp('world', c.door.x + Math.sin(c.ry) * 2, c.door.z + Math.cos(c.ry) * 2, c.ry); }
  const b = A.out; G.exitCam = true; return G.warp('world', b.door.x + b.fx * 1.2, b.door.z + b.fz * 1.2, b.ry);
}
function findTarget() {
  const A = G.area; let best = null, bs = 1e9;
  const consider = (t, p, r, bias = 0) => { const d = dTo(p); if (d > r) return; const a = Math.abs(angDiff(P.yaw, Math.atan2(p.x - P.x, p.z - P.z))); const s = d + a * 0.8 + bias; if (s < bs) { bs = s; best = t; } };
  for (const n of G.npcs) consider(n, n, n.r);
  if (A.id === 'world') { for (const b of BUILDINGS) consider(b.t ||= { door: b, label: (b.to ? 'Enter ' : 'Knock · ') + bname(b) }, b.door, 2.6); for (const k in CAVES) consider(CAVES[k].t ||= { cave: k, label: 'Enter Mt. Moon' }, CAVES[k].door, 3.5); }
  else if (A.exit) consider(A.t ||= { exit: 1, label: 'Go outside' }, A.exit, 1.1);
  if (A.cave) for (const k in A.ends) consider(A.ends[k].t ||= { exit: k, label: 'Leave Mt. Moon' }, A.ends[k], 3.5);
  if (!best && fol && dTo(fol) < 2.3 && Math.abs(angDiff(P.yaw, Math.atan2(fol.x - P.x, fol.z - P.z))) < 0.7) best = fol;
  return best;
}
const bname = (b) => ({ home: 'Home', lab: "Oak's Lab", p_gym: 'Pewter Gym', c_gym: 'Cerulean Gym', p_museum: 'Museum', cottage: 'Sea Cottage' }[b.id] || (b.kind === 'center' ? 'Pokémon Center' : b.kind === 'mart' ? 'Poké Mart' : 'House'));
const labelOf = (t) => (t.label || (t === fol ? 'Pet ' + DEX[t.m.id].name : t.prop === 'item' ? 'Pick up' : t.prop === 'sign' ? 'Read sign' : t.prop === 'starter' || t.prop === 'fossil' ? 'Choose ' + t.name : t.prop === 'none' ? 'Use PC' : (t.trigger || (t.trainer && !flag('t_' + t.id)) ? 'Battle ' : 'Talk to ') + t.name));
function autoDoor(mx, mz) {
  const A = G.area; let hitFn = null, near = false;
  if (A.id === 'world') {
    for (const b of BUILDINGS) if (b.to && dTo(b.door) < 1.8) { near = true; if (dTo(b.door) < 1.0 && -(mx * b.fx + mz * b.fz) > 0.6) hitFn = () => G.warp(b.to); }
    for (const k in CAVES) { const c = CAVES[k]; if (dTo(c.door) < 3.5) { near = true; if (-(mx * Math.sin(c.ry) + mz * Math.cos(c.ry)) > 0.5 && dTo(c.door) < 2) hitFn = () => enterCave(k); } }
  } else if (A.cave) { for (const k in A.ends) { const e = A.ends[k]; if (dTo(e) < 3) { near = true; if ((k === 'west' ? mz : -mz) > 0.4) hitFn = () => leave(k); } } }
  else if (Math.abs(P.x) < A.exit.w && P.z > A.exit.z - 0.8) { near = true; if (mz > 0.5) hitFn = () => leave(); }
  if (doorLock) { if (!near) doorLock = false; return; }
  if (hitFn) script(hitFn);
}

// ================= movement & camera =================
const beacon = new THREE.Group();
{ const g = new THREE.Mesh(new THREE.OctahedronGeometry(0.25).scale(1, 1.6, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.8, 0.1) })); g.position.y = 3; beacon.add(g); }
function zoneMusic() { const A = G.area; if (A.cave) return 'cave'; const k = A.out?.kind; if (k) return k === 'center' ? 'center' : k === 'gym' ? 'gym' : k === 'mart' || k === 'museum' ? 'city' : 'town'; const z = G.zone; return z.id === 'pallet' ? 'town' : z.town ? 'city' : z.id === 'forest' ? 'forest' : 'route'; }
function updateZone() {
  if (G.mode !== 'play') return; const A = G.area;
  const z = A.id === 'world' ? zoneAt(P.x, P.z) : { id: A.id, name: A.name, sub: A.cave ? ZONE.cave.sub : '' };
  if (G.zone?.id === z.id) return; const first = !G.zone; G.zone = z;
  const rs = { viridian: 'v_center', pewter: 'p_center', moonfoot: 'm_center', cerulean: 'c_center' }[z.id]; if (rs) { G.S.respawn = rs; setFlag('v_' + rs); } $('.zone').textContent = z.name; music(zoneMusic()); hud.classList.toggle('room', !!(A.indoor && !A.cave));
  if (z.sub || !first) banner(z.name, z.sub);
  loadCreatures(needs(A.id, P.x, P.z));
}
function unstick() { const s = safe.length > 1 ? safe[Math.max(0, safe.length - 4)] : safe[0] || G.area.spawn || G.area.ends.west.spawn; const q = freeSpot(G.area, s.x, s.z); Object.assign(P, q, { vx: 0, vz: 0 }); align(P.h.obj); syncFollower(true); toast('Moved to safe ground.'); }

function updateWorld(dt) {
  const A = G.area; G.S.time += dt; let moving = 0;
  if (!G.busy && !uiOpen()) {
    if (hit('KeyN')) mute();
    if (hit('Escape', 'Tab')) return void script(openMenu);
    for (const [k, m] of [['KeyP', 'team'], ['KeyB', 'bag'], ['KeyX', 'dex'], ['KeyM', 'map'], ['KeyH', 'help']]) if (hit(k)) return void script(() => MENUS[m]());
    if (hit('KeyU')) unstick();
    const room = A.indoor && !A.cave;
    C.yaw -= input.dragX * 0.006 + ((held('KeyR') ? 1 : 0) - (held('KeyQ') ? 1 : 0)) * dt * 2.2; C.pitch = clamp(C.pitch + input.dragY * 0.004, 0.08, 1.2); if (room) { const my = A.cam?.maxYaw ?? 0.6; C.yaw = clamp(C.yaw, -my, my); C.pitch = Math.max(C.pitch, A.cam?.minPitch ?? 0.5); }
    C.dist = clamp(C.dist + input.wheel * 0.01, 3.5, A.cam?.maxDist ?? (A.indoor ? 16 : 13));
    const ax = G.steer || axis(); let fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw), mx = 0, mz = 0;
    if (G.steer) { mx = ax.x; mz = ax.z; } else if (ax.x || ax.y) { const l = Math.hypot(ax.x, ax.y); mx = (fx * ax.y - fz * ax.x) / l; mz = (fz * ax.y + fx * ax.x) / l; }
    const run = held('ShiftLeft', 'ShiftRight') || G.steer, sp = (A.indoor && !A.cave ? (run ? 6 : 4.2) : run ? 11 : 6);
    P.vx = damp(P.vx, mx * sp, mx || mz ? 9 : 14, dt); P.vz = damp(P.vz, mz * sp, mx || mz ? 9 : 14, dt);
    const ox = P.x, oz = P.z; A.move(P, P.vx * dt, P.vz * dt, 0.4);
    for (const n of G.npcs) if (n.solid) { const d = dTo(n), r = n.solid + 0.4; if (d < r && d > 1e-4) A.move(P, ((P.x - n.x) / d) * (r - d), ((P.z - n.z) / d) * (r - d), 0.4); }
    moving = Math.hypot(P.x - ox, P.z - oz) / Math.max(dt, 1e-4); if (mx || mz) P.yaw += angDiff(P.yaw, Math.atan2(mx, mz)) * Math.min(1, dt * 12);
    graceT -= dt;
    const grass = A.id === 'world' && inGrass(P.x, P.z);
    if (moving > 0.5) {
      const last = safe[safe.length - 1]; if (!last || dTo(last) > 4) { safe.push({ x: P.x, z: P.z }); if (safe.length > 8) safe.shift(); }
      if ((stepT -= dt) < 0) { stepT = run ? 0.24 : 0.34; const fxp = P.h.obj.position; if (grass) { sfx('rustle'); for (let i = 0; i < 4; i++) A.fx.leaf.spawn(fxp.clone().add(V3(rand(-0.4, 0.4), 0.6, rand(-0.4, 0.4))), V3(rand(-2, 2), rand(2, 4), rand(-2, 2)), { c: 0x6ab040, I: 1.2, size: 0.25, size1: 0.2, life: 0.7, g: 9 }); } else { sfx('step'); if (run && !room) A.fx.puff(fxp.clone().setY(fxp.y + 0.15), 0xb0a088, { size: 0.3, size1: 1, a: 0.25, life: 0.7, v: V3(0, 0.5, 0) }); } }
      if ((grass || (A.cave && P.z < 32)) && !G.noEnc && !(G.S.repel > 0) && flag('rival1')) { grassD += moving * dt * (grass ? 1 : 0.5); if (grassD > 14 && rand() < moving * dt * 0.06) { grassD = -8; const zn = A.cave ? ZONE.cave : G.zone.enc ? G.zone : Object.values(ZONE).find((q) => q.grass?.some((g) => Math.hypot(g[0] - P.x, g[1] - P.z) < g[2] + 3)); if (zn) wildFight(rollWild(zn)); } }
    }
   
        if (!G.busy) autoDoor(mx, mz);
    if (!G.busy) { const t = trigger(A.id, P); if (t) script(t); }
    if (!G.busy && graceT < 2.5) for (const n of G.npcs) if (alertable(n)) { const d = dTo(n); if (d < n.sight && (d < 4 || n.trigger || Math.abs(angDiff(n.yaw, Math.atan2(P.x - n.x, P.z - n.z))) < 1.6)) { let clear = true; for (let i = 1; i < 6; i++) if (A.blocked(lerp(n.x, P.x, i / 6), lerp(n.z, P.z, i / 6), 0)) clear = false; if (clear) { script(() => approach(n)); break; } } }
    G.target = G.busy ? null : findTarget();
    promptEl.classList.toggle('on', !!G.target);
    if (G.target) { const l = labelOf(G.target); if (promptEl.dataset.l !== l) { promptEl.dataset.l = l; promptEl.innerHTML = `<kbd>E</kbd> ${esc(l)}`; } if (hit('KeyE', 'Enter', 'Space'))  interact(G.target); }
  }
  $('.hint').classList.toggle('gone', G.S.time > 40 || G.busy); P.h.speed = moving; P.h.update(dt); align(P.h.obj);
  for (const n of G.npcs) {
    const d = dTo(n); if (n.obj) n.obj.visible = d < 90; if (d > 90) continue;
    if (n.h) {
      if (n.wander && !G.busy && d > 3.5) { n.wt = (n.wt || 0) - dt; if (n.wt < 0) { n.wt = rand(3, 6); n.go = { x: n.home.x + rand(-n.wander, n.wander), z: n.home.z + rand(-n.wander, n.wander) }; } const g = n.go && dTo(n, n.go); if (g > 0.2) { n.yaw = Math.atan2(n.go.x - n.x, n.go.z - n.z); A.move(n, (Math.sin(n.yaw) * 1.2 * dt), Math.cos(n.yaw) * 1.2 * dt, 0.4); n.h.speed = 1.5; } else n.h.speed = 0; } else if (!G.busy) n.h.speed = 0;
      n.obj.rotation.y += angDiff(n.obj.rotation.y, n.yaw) * Math.min(1, dt * 8); n.obj.position.set(n.x, A.ground(n.x, n.z), n.z); n.h.update(dt);
    }
    if (n.y !== undefined) { n.obj.rotation.y += dt * 1.5; n.obj.position.y = n.y + Math.sin(clock.t * 3 + n.x) * 0.1; }
    n.c?.update(dt);
  }
  updFollower(dt); updWilds(dt); updateZone();
  setPusher(0, P.x, P.h.obj.position.y, P.z, 1.1);
  if (fol) setPusher(1, fol.x, fol.c.obj.position.y, fol.z, 0.6 + fol.r); else setPusher(1, 0, 0, 0, 0);
  for (let i = 0; i < 2; i++) { const w = G.wilds[i]; if (w) setPusher(2 + i, w.x, w.c.obj.position.y, w.z, 0.9); else setPusher(2 + i, 0, 0, 0, 0); }
  if (A.follow) A.follow.position.set(P.x, 4, P.z + 1);
  updateObjective(dt); updateCam(dt); A.update(dt, clock.t, camera);
}
function updateObjective(dt) {
  if ((navT -= dt) <= 0 || G.wpArea !== G.area) { G.wpArea = G.area;
    navT = 0.7; const o = (G.objective = showcaseObjective() || objective()); G.wp = waypoint(o, G.area, P);
    $('.ot').textContent = fmt(o.t); $('.os').textContent = [o.side ? fmt(o.side) : '', G.S.repel > 0 ? `Repel ${Math.ceil(G.S.repel)}s` : ''].filter(Boolean).join(' · ');
    path = G.wp ? findPath(G.area, P, G.wp) : []; beacon.visible = !!G.wp; if (G.wp) beacon.position.set(G.wp.x, G.area.ground(G.wp.x, G.wp.z), G.wp.z);
  }
  beacon.children[0].position.y = 2.9 + Math.sin(clock.t * 3) * 0.15; beacon.rotation.y = clock.t * 2; beacon.visible = !!G.wp && !G.busy && dTo(G.wp) > 4;
  const ar = $('.arrow'); ar.style.visibility = G.wp ? '' : 'hidden';
  if (G.wp) { const n = path[Math.min(path.length - 1, G.area.indoor && !G.area.cave ? 4 : 6)] || G.wp; const a = Math.atan2(n.x - P.x, n.z - P.z); ar.style.transform = `rotate(${angDiff(a, C.yaw + Math.PI) - Math.PI / 2}rad)`; }
  if ((G.mm = (G.mm || 0) - dt) <= 0 && !G.noRender) { G.mm = 0.1; drawMinimap(mini); }
}
function updateCam(dt, snap) {
  if (G.freeCam) return G.freeCam(camera, dt);
  const A = G.area, y = A.ground(P.x, P.z) + 1.45, sp = Math.hypot(P.vx, P.vz), room = A.indoor && !A.cave;
  const tgt = room ? V3(P.x * 0.7, y, P.z - 1.2) : V3(P.x, y, P.z); if (snap) C.look.copy(tgt); else C.look.lerp(tgt, 1 - Math.exp(-10 * dt));
  let want = C.dist + (!A.indoor && sp > 8 ? 0.8 : 0); const cp = Math.cos(C.pitch), dx = Math.sin(C.yaw) * cp, dy = Math.sin(C.pitch), dz = Math.cos(C.yaw) * cp;
  if (!A.indoor) for (let d = 1; d <= want; d += 0.4) { const x = C.look.x + dx * d, z = C.look.z + dz * d, h = C.look.y + dy * d; if (h < A.ground(x, z) + 0.5) { want = Math.max(2, d - 0.6); break; } if (A.blocked(x, z, 0.2, true)) { want = BUILDINGS.some((b) => inBuilding(b, x, z, 1)) || Object.values(CAVES).some((c) => dTo(c, { x, z }) < 16) ? Math.max(2.5, d - 0.6)  : want; break; } }
  C.cur = snap || want < C.cur ? (snap ? want : damp(C.cur, want, 20, dt)) : damp(C.cur, want, 3, dt);
  camera.position.set(C.look.x + dx * C.cur, C.look.y + dy * C.cur, C.look.z + dz * C.cur); camera.lookAt(C.look);
  const fov = (A.indoor ? 50 : 55 + clamp((sp - 6) / 5, 0, 1) * 6) * (camera.aspect < 1 ? 1.25 : 1); camera.fov = snap ? fov : damp(camera.fov, fov, 4, dt); camera.updateProjectionMatrix();
}
const worldView = { get scene() { return G.area.scene; }, get fx() { return G.area.fx; }, update: updateWorld };

// ================= title / flow =================
let titleEnts = [], titleEl;
function clearTitle() { for (const e of titleEnts) e.dispose ? e.dispose() : e.obj.removeFromParent(); titleEnts = []; titleEl?.remove(); }
G.toTitle = async () => {
  await fade(1); clearEnts(); P.h.obj.removeFromParent(); beacon.removeFromParent(); G.area = null; await showTitle(); await fade(0);
};
function showTitle() {
  G.mode = 'title'; document.body.className = 'title'; music('title'); clearTitle(); P.h.obj.removeFromParent(); beacon.removeFromParent();
  G.showcase = false; POST.reset();
  const ts = titleScene(world, camera); titleEnts.push(ts);
  G.view = { scene: world.scene, fx: wfx, update(dt) { ts.update(dt, clock.t); } };
  ts.update(0, clock.t);
  const sv = loadGame();
  titleEl = el(`<div class="tbox"><div class="logo"><small>A 3D fan tribute</small><h1>Pokémon</h1><h2>RED · 2027</h2></div><div class="tmenu">${sv ? `<button data-i="cont">Continue<small>${esc(sv.name)} · ${sv.badges.length} badge${sv.badges.length === 1 ? '' : 's'}</small></button>` : ''}<button data-i="new">New Game</button><button data-i="show">Squirtle Showcase<small>Explore the rebuilt Pallet Town</small></button><button data-i="trailer">Watch Trailer</button><button data-i="help">Controls</button></div></div><div class="tfoot">Unofficial, non-commercial fan project. Not affiliated with Nintendo, Game Freak or The Pokémon Company.</div>`, 'titlescreen');
  const h = nav(titleEl.querySelector('.tmenu'), async (i) => {
    initAudio(); music('title');
    if (i === 'help') return MENUS.help();
    if (i === 'new') { const names = await nameForm(!!sv); if (!names) return; popUI(h); await start(newState(...names)); }
    else if (i === 'show') { popUI(h); await start(showcaseState()); }
    else if (i === 'trailer') { popUI(h); await trailer(); }
    else { popUI(h); await start(sv); }
  }); pushUI(h);
}
function nameForm(over) {
  return new Promise((res) => {
    const ov = el(`<form class="modal panel names"><header><h2>New Journey</h2></header><div class="body"><label>Your name<input maxlength="12" value="Red" name="a" autocomplete="off"></label><label>Your rival's name<input maxlength="12" value="Blue" name="b" autocomplete="off"></label>${over ? '<p class="warn">Starting over will replace your saved game.</p>' : ''}<div class="row"><button type="button" class="bk">Back</button><button type="submit" class="focus">Begin</button></div></div></form>`, 'overlay');
    const f = ov.querySelector('form'), h = { el: ov, tick() {} }; pushUI(h); const fin = (v) => { popUI(h); input.keys.clear(); res(v); };
    f.onsubmit = (e) => { e.preventDefault(); sfx('select'); fin([f.a.value.trim() || 'Red', f.b.value.trim() || 'Blue']); };
    f.querySelector('.bk').onclick = () => fin(null); f.onkeydown = (e) => { if (e.key === 'Escape') fin(null); }; f.a.focus(); f.a.select();
  });
}
function enterQuietly() {
  clearTitle(); clearEnts(); G.S = showcaseState(); G.mode = 'play'; G.busy = true; place('world', G.S.pos.x, G.S.pos.z, Math.PI);
  P.h.obj.removeFromParent(); beacon.removeFromParent(); if (fol) fol.c.obj.visible = false;
}
const trailer = () => { getArena('meadow'); return runTrailer({ world, cam: camera, time: () => clock.t, enter: enterQuietly, leave: () => { G.busy = false; G.toTitle(); } }); };
async function start(S) {
  await fade(1, '#000', 500); clearTitle(); G.S = S; G.mode = 'play'; G.busy = false; document.body.className = 'play';
  const A = getArea(S.area), p = S.pos && A.inside(S.pos.x, S.pos.z) ? S.pos : A.spawn || A.ends.west.spawn;
  await loadCreatures(needs(S.area, p.x, p.z));
  place(S.area, p.x, p.z, Math.PI); if (!A.indoor && S.pos) { C.yaw = S.yaw; P.yaw = S.yaw + Math.PI; } G.refreshHud(); updateCam(1, true); await fade(0, '#000', 500);
  if (!S.pos) script(() => say('', 'Morning light spills over Pallet Town. Today is the day your journey begins.'));
}
G.ending = async () => {
  saveGame(); sfx('badge'); const S = G.S;
  await modal('Chapter One Complete', 'mid end', () => `<div class="logo"><h1>Well done, ${esc(S.name)}!</h1></div><p>From Pallet Town to Bill's windswept cape, your first journey is complete. The S.S. Anne is waiting in Vermilion City… but that is a story for another chapter.</p><div class="badges">${BADGES.filter((b) => S.badges.includes(b[0])).map(([k, n, c]) => `<div class="has" style="--c:${c}"><i class="b-${k}"></i>${n}</div>`).join('')}</div><ul class="final">${S.party.map((m) => `<li>${monName(m)} <small>Lv ${m.lv}</small></li>`).join('')}</ul><p><small>${S.stats.wins} battles won · ${Object.values(S.dex).filter((v) => v === 2).length} species caught · ${Math.max(1, Math.round(S.time / 60))} min played</small></p><button data-i="1">Keep exploring</button>`, (i, a) => a.close());
  music(zoneMusic());
};

// ================= loop =================
function step(dt) {
  tickUI(dt);
  if (clock.stop > 0) { clock.stop -= dt; dt *= 0.05; }
  clock.t += dt; U.uTime.value = clock.t; frameDt += dt; tickTweens(dt); G.view.update(dt); G.view.fx?.update(dt, camera, innerHeight * PR);
  input.pressed.clear(); input.dragX = input.dragY = input.wheel = 0;
}
let frameDt = 0;
function draw() {
  const cut = G.view === worldView && !G.area.indoor && !G.freeCam ? 1 : 0;
  cutaway.value.set(C.look.x, C.look.y, C.look.z, cut); U.uCut.value.copy(cutaway.value);
  if (G.battle) for (let i = 0; i < 4; i++) { const s = G.battle.sides[i]; if (s) setPusher(i, s.c.obj.position.x, 0, s.c.obj.position.z, s.r + 0.5); else setPusher(i, 0, 0, 0, 0); }
  pipe.render(G.view.scene, camera, frameDt); frameDt = 0;
}
let last = performance.now(), slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0, 0.05);
  if (G.manual) return;
  for (let i = 0; i < Math.max(1, Math.round(clock.scale)); i++) step(dt);
  if (!G.noRender) {
    draw();
    // adaptive resolution for slower GPUs
    if (!LOW && !params.has('debug') && !params.has('pr') && !params.has('q')) { slow += Math.min(raw, 0.25); if (++frames === 90) {
      if (slow / 90 > 0.04) {
        const w = G.battle ? G.battle.arena.water : world.slice.water;
        if (w?.setReflections && !w.cheap) { w.cheap = true; w.setReflections(false); }
        else if (PR > 0.7) { PR = Math.max(0.7, PR - 0.25); resize(); }
      }
      slow = frames = 0; } }
  }
}
showTitle(); requestAnimationFrame(frame);
if (params.has('showcase') || params.has('trailer')) {
  const once = () => { initAudio(); removeEventListener('pointerdown', once); removeEventListener('keydown', once); }; addEventListener('pointerdown', once); addEventListener('keydown', once);
  if (topUI()) popUI(topUI());
  if (params.has('trailer')) trailer(); else start(showcaseState());
}

// ================= debug hook (?debug) =================
if (params.has('debug')) {
  const flush = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
  const D = (window.DBG = {
    G, clock, audio, flag, topUI, uiOpen, waypoint, findPath, makeMon, addMon, give, draw, POST, U, place, start, newState, popUI, get fol() { return fol; }, enterQuietly, trailer, shot: (name) => { G.trailer = true; G.trailerShot = name; document.body.className = 'cinematic'; playShot(world, camera, trailerShots().find((s) => s.name === name), () => clock.t).then(() => (G.trailerShot = 'done')); },
    async adv(sec, dt = 0.05) { G.manual = true; for (let t = 0; t < sec; t += dt) { step(dt); await flush(); } },
    resume() { G.manual = false; },
    press(code) { input.pressed.add(code); },
    async skip(max = 2000) { for (let i = 0; i < max && G.busy && !topUI(); i++) await D.adv(0.05); },
    warp: (id, x, z, yaw) => { script(() => G.warp(id, x, z, yaw)); },
    tp(x, z, yaw = C.yaw) { Object.assign(P, { x, z }); C.yaw = yaw; navT = 0; syncFollower(true); updateCam(1, true); },
    fight: (o) => { script(() => G.fight(o)); },
    engage: (id) => { script(() => G.engage(id)); },
    heal: () => G.S.party.forEach(healMon),
    // Jump straight into a mid-game state.
    quick(lv = 20) { while (topUI()) popUI(topUI()); const S = newState(); G.S = S; S.starter = 'charmander'; S.money = 9000; Object.assign(S.flags, { mom: 1, oakmet: 1, rival1: 1, parcel: 1, dex: 1, brock: 1, fossil: 1, v_v_center: 1, v_p_center: 1 }); S.badges = ['boulder']; S.pos = { x: 0, z: 1.5 }; addMon(makeMon('charizard', lv, { shiny: false })); addMon(makeMon('pikachu', lv, { shiny: false })); addMon(makeMon('wartortle', lv, { shiny: false })); give('pokeball', 10); give('helix'); S.area = 'v_center'; start(S); },
    // Steer the player along the objective path for up to `sec` seconds.
    async auto(sec = 60) {
      G.manual = true; const start = G.area.id; let t = 0, pth = [], k = 0, stuck = 0, lx = 0, lz = 0, chk = 0;
      while (t < sec) {
        if (G.busy || G.area.id !== start) break;
        if (G.wpArea !== G.area) updateObjective(0); if (!pth.length || k % 20 === 0) { const o = objective(), w = D.goal || waypoint(o, G.area, P); pth = findPath(G.area, P, w); pth.push(w); D.cur = w; }
        k++; const w = D.cur;
        if (D.goal ? dTo(w) < (w.r || 1.8) : w === G.objective || (w.area === G.area.id && dTo(w) < 1.8)) {
          const cand = G.npcs.filter((n) => n.talk && n.prop !== 'sign').sort((a, b) => dTo(a, w) - dTo(b, w))[0];
          if (!G.area.exit || dTo(G.area.exit) > 0.5) if (cand && dTo(cand, w) < 2) { G.steer = null; await 0; interact(cand); break; }
        }
        if (w.area === G.area.id && !D.goal && dTo(w) < 3.6) { const cand = G.npcs.find((n) => dTo(n, w) < 0.6); if (cand && dTo(cand) < cand.r - 0.2) { G.steer = null; interact(cand); break; } }
        while (pth.length > 1 && dTo(pth[0]) < 0.8) pth.shift();
        const n = pth[0], l = dTo(n) || 1; G.steer = { x: (n.x - P.x) / l, z: (n.z - P.z) / l };
        if (!G.area.indoor && k % 2) C.yaw += angDiff(C.yaw, Math.atan2(-G.steer.x, -G.steer.z)) * 0.1;
        step(0.05); t += 0.05; await flush();
        if ((chk += 0.05) > 1.5) { if (Math.hypot(P.x - lx, P.z - lz) < 0.5) { stuck++; if (stuck > 2) { G.steer = null; return 'stuck'; } G.area.move(P, 1, 0.5, 0.4); } lx = P.x; lz = P.z; chk = 0; }
      }
      G.steer = null; return G.busy ? 'busy' : 'moved';
    },
  });
}
