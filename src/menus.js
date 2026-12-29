import * as THREE from 'three';
import { G, count, give, flag } from './state.js';
import { DEX, ITEMS, MOVES, STATNAMES, BADGES, expFor, useItem, nameOf, evoFor, healMon, typeColor } from './data.js';
import { modal, choose, say, toast, esc, types, statusTag, hpBar, monName, dexNo, fmt } from './ui.js';
import { canUse, grantExp, learnMove, evolve, moveLine } from './battle.js';
import { makeCreature, loadCreatures, creatureReady } from './models.js';
import { sfx, cry, audio } from './audio.js';
import { ZONES, zoneAt, BUILDINGS, CAVES, PONDS } from './world.js';
import { CAVE_PATH } from './interiors.js';
import * as SL from './hd/layout.js';
import { hit } from './core.js';

// ---------- shared 3D viewer ----------
let V;
function viewer() {
  if (V) return V;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(400, 400, false); r.toneMapping = THREE.NeutralToneMapping;
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.05, 50); cam.position.set(0, 0.5, 4.6); cam.lookAt(0, 0, 0);
  const k = new THREE.DirectionalLight(0xfff0e0, 2.4); k.position.set(2, 3, 4); const rim = new THREE.DirectionalLight(0x90b0ff, 1.6); rim.position.set(-3, 2, -3); s.environment = G.areas.world.scene.environment; s.environmentIntensity = 0.8; s.add(k, rim);
  const piv = new THREE.Group(); s.add(piv); const sil = new THREE.MeshBasicMaterial({ color: 0x050608 });
  let rot = 0.5, drag = false; const cv = r.domElement;
  cv.onpointerdown = (e) => { drag = true; cv.setPointerCapture(e.pointerId); }; cv.onpointerup = () => (drag = false); cv.onpointermove = (e) => { if (drag) rot += e.movementX * 0.012; };
  V = { cv, key: '', show(host, id, { shiny, dark } = {}) {
    if (!host) return; if (cv.parentNode !== host) host.append(cv);
    const key = id + (shiny ? 's' : '') + (dark ? 'd' : ''); if (key === V.key) return; V.key = key; V.c?.dispose(); V.c = null;
    if (!creatureReady(id)) { r.clear(); loadCreatures([id]).then(() => { if (V.key === key && creatureReady(id)) { V.key = ''; V.show(host, id, { shiny, dark }); } }); return; }
    const c = (V.c = makeCreature(id, shiny)); c.update(0); c.obj.scale.setScalar(c.scale); piv.rotation.y = 0; piv.position.set(0, 0, 0); piv.add(c.obj);
    const b = new THREE.Box3().setFromObject(c.obj), sz = b.getSize(new THREE.Vector3()), ce = b.getCenter(new THREE.Vector3()); const f = 2.0 / Math.max(sz.x, sz.y, sz.z);
    c.obj.scale.multiplyScalar(f); c.obj.position.copy(ce.multiplyScalar(-f)); if (dark) c.obj.traverse((o) => o.isMesh && (o.material = sil)); rot = 0.5;
  } };
  let last = performance.now();
  const loop = (t) => { requestAnimationFrame(loop); const dt = Math.min(0.05, (t - last) / 1000); last = t; if (!cv.isConnected || !V.c || G.noRender) return; if (!drag) rot += dt * 0.6; piv.rotation.y = rot; V.c.update(dt); r.render(s, cam); };
  requestAnimationFrame(loop);
  return V;
}

const monCard = (m, i, off, extra = '') => `<button data-i="${i}" class="mcard ${off ? 'off' : ''}" style="--c:${typeColor(DEX[m.id].types[0])}"><div><b>${monName(m)}</b><span>Lv ${m.lv}</span></div><div>${types(DEX[m.id].types)}${statusTag(m.status)}${m.hp <= 0 ? '<span class="st" style="--c:#a33">FNT</span>' : ''}${extra}</div>${hpBar(m)}<small>${m.hp} / ${m.stats.hp} HP</small></button>`;
const stats = (vals, max, labels = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']) => `<div class="stats">${labels.map((k, i) => `<span>${STATNAMES[k]}</span><div class="sbar"><i style="width:${Math.min(100, (vals[i] / max) * 100)}%"></i></div><b>${vals[i]}</b>`).join('')}</div>`;
const tell = (t) => say('', t);

export async function openMenu() {
  for (;;) {
    const entries = [['team', '✦ Pokémon', 'P'], ['bag', '🎒 Bag', 'B'], ...(flag('dex') ? [['dex', '◎ Pokédex', 'X']] : []), ['map', '🗺 Map', 'M'], ['card', '🏅 Trainer Card', ''], ...(G.showcase ? [] : [['save', '💾 Save', '']]), ['mute', audio.muted ? '🔇 Unmute' : '🔊 Mute', 'N'], ['help', '? Controls', 'H'], ['title', G.showcase ? '⏏ Leave Showcase' : '⏏ Save & Quit', '']];
    const v = await modal('Menu', 'mainmenu', () => entries.map(([k, l, h]) => `<button data-i="${k}">${l}<kbd>${h}</kbd></button>`).join(''), (i, a) => a.close(i), { keys: (n, a) => { if (hit('Tab')) { a.close(); return true; } for (const [k, , h] of entries) if (h && hit('Key' + h)) { a.close(k); return true; } } });
    if (!v) return;
    if (v === 'save') { toast(G.save() ? 'Game saved.' : 'Could not save.'); sfx('save'); return; }
    if (v === 'title') { G.save(); await G.toTitle(); return; }
    if (v === 'mute') { G.mute(); continue; }
    await MENUS[v]();
  }
}

async function party(filter) {
  if (!G.S.party.length) return toast('You have no Pokémon yet.');
  const focus = (i, a) => { const m = G.S.party[+i]; if (!m) return; const d = a.body.querySelector('.detail'); const xp = m.exp - expFor(m.lv), need = expFor(m.lv + 1) - expFor(m.lv); const vals = Object.values(m.stats);
    d.innerHTML = `<div class="view"></div><h3>${monName(m)} <small>Lv ${m.lv}</small></h3><div class="xp"><i style="width:${(xp / need) * 100}%"></i></div><small>${need - xp} Exp to next level${m.met ? ' · Met: ' + esc(m.met) : ''}</small>${stats(vals, Math.max(...vals) * 1.1)}<ul class="mlist">${m.moves.map((x) => `<li>${moveLine(x.id)} <small>${x.pp}/${MOVES[x.id].pp}</small></li>`).join('')}</ul>`; viewer().show(d.querySelector('.view'), m.id, { shiny: m.shiny }); };
  const chosen = await modal(filter ? `Use ${ITEMS[filter].name} on…` : 'Pokémon', 'wide', () => `<div class="cols"><div class="grid2 scroll">${G.S.party.map((m, i) => monCard(m, i, filter && !usable(m, filter), i === 0 ? '<small class="lead">LEAD</small>' : '')).join('')}</div><div class="detail scroll"></div></div>`, async (i, a) => {
    const m = G.S.party[+i];
    if (filter) { if (usable(m, filter)) a.close(m); return; }
    if (+i === 0) return toast(`${nameOf(m)} is already in the lead.`);
    const v = await choose('', `Move ${nameOf(m)} to the front of the party?`, [{ label: 'Make lead', value: 1 }, { label: 'Cancel', value: 0 }], { back: 0 });
    if (v) { G.S.party.splice(+i, 1); G.S.party.unshift(m); G.refreshHud(); a.refresh(); }
  }, { onFocus: focus });
  if (filter && chosen) await applyItem(chosen, filter);
}
const usable = (m, id) => { const it = ITEMS[id]; if (it.candy) return m.hp > 0 && m.lv < 60; if (it.stone) return DEX[m.id].evo?.[0] === id && m.hp > 0; if (it.tm) return !m.moves.some((x) => x.id === it.tm); return canUse(m, id); };
async function applyItem(m, id) {
  const it = ITEMS[id];
  if (it.tm) { if (!await learnMove(m, it.tm, tell)) return; }
  else if (it.candy) { give(id, -1); await grantExp(m, expFor(m.lv + 1) - m.exp, tell); const e = evoFor(m); if (e) await evolve(m, e); }
  else if (it.stone) { give(id, -1); await evolve(m, DEX[m.id].evo[1]); }
  else { give(id, -1); sfx('heal'); await tell(useItem(m, id)); }
  G.refreshHud();
}
const itemRow = (k, right, off) => `<button data-i="${k}" class="it ${off ? 'off' : ''}"><span>${ITEMS[k].icon}</span><b>${ITEMS[k].name}</b><small>${ITEMS[k].desc}</small><span>${right}</span></button>`;
async function bag() {
  for (;;) {
    const ks = Object.keys(G.S.bag).sort((a, b) => (ITEMS[a].key || 0) - (ITEMS[b].key || 0));
    const k = await modal(`Bag <small>₽${G.S.money}</small>`, 'mid', () => `<div class="list scroll">${ks.map((k) => itemRow(k, ITEMS[k].key ? '' : '×' + count(k))).join('') || '<p>Your bag is empty.</p>'}</div>`, (i, a) => a.close(i));
    if (!k) return; const it = ITEMS[k];
    if (it.ball) { toast('Throw Poké Balls during a wild battle.'); continue; }
    if (it.repel) { give(k, -1); G.S.repel = 90; sfx('whoosh'); toast('Repel is active for 90 seconds.'); return; }
    if ((it.key && !it.tm) || it.sellOnly) { toast(it.desc); continue; }
    await party(k);
  }
}
const DEXLIST = Object.values(DEX).sort((a, b) => a.no - b.no);
async function dex() {
  if (!flag('dex')) return toast('You need a Pokédex first.');
  const D = G.S.dex, seen = Object.keys(D).length, got = Object.values(D).filter((v) => v === 2).length, first = DEXLIST.find((d) => D[d.id] === 2)?.id;
  await modal(`Pokédex <small>Seen ${seen} · Caught ${got} / ${DEXLIST.length}</small>`, 'wide dexm', () => `<div class="cols"><div class="list scroll">${DEXLIST.map((d) => `<button data-i="${d.id}" class="dx ${D[d.id] ? '' : 'unk'} ${d.id === first ? 'start' : ''}"><small>${dexNo(d.id)}</small><b>${D[d.id] ? d.name : '???'}</b><span>${D[d.id] === 2 ? '<i class="own"></i>' : ''}</span></button>`).join('')}</div><div class="detail scroll"></div></div>`, (i) => D[i] && cry(DEX[i].no), { onFocus: (id, a) => {
    const d = DEX[id], s = D[id], h = a.body.querySelector('.detail');
    h.innerHTML = s ? `<div class="view big" style="--c:${typeColor(d.types[0])}"></div><h3>${d.name} <small>${dexNo(id)}</small></h3><div>${types(d.types)}</div>${s === 2 ? `<p>${d.dex}</p>${stats(d.base, 150)}` : '<p>Catch this Pokémon to record its full entry.</p>'}<small>Drag to rotate.</small>` : `<div class="view big"></div><h3>???</h3><p>Not yet encountered.</p>`;
    viewer().show(h.querySelector('.view'), id, { dark: !s });
  } });
}
async function card() {
  const S = G.S, t = Math.floor(S.time / 60);
  await modal(`Trainer Card`, 'mid tcard', () => `<h1>${esc(S.name)}</h1><dl><dt>Money</dt><dd>₽${S.money}</dd><dt>Pokédex</dt><dd>${Object.values(S.dex).filter((v) => v === 2).length} caught</dd><dt>Battles won</dt><dd>${S.stats.wins}</dd><dt>Play time</dt><dd>${Math.floor(t / 60)}h ${t % 60}m</dd></dl><div class="badges">${BADGES.map(([k, n, c]) => `<div class="${S.badges.includes(k) ? 'has' : ''}" style="--c:${c}"><i class="b-${k}"></i>${S.badges.includes(k) ? n : '???'}</div>`).join('')}</div><button data-i="1">Close</button>`, (i, a) => a.close());
}
export const CONTROLS = [['Move', 'WASD / Arrows'], ['Sprint', 'Shift'], ['Orbit camera', 'Drag / Q & R'], ['Zoom', 'Mouse wheel'], ['Interact / confirm', 'E / Enter / Space'], ['Back', 'Esc / X / Backspace'], ['Menu', 'Esc / Tab'], ['Party · Bag · Map', 'P · B · M'], ['Pokédex', 'X'], ['Unstick', 'U'], ['Mute', 'N'], ['Battle shortcuts', '1–6'], ['Surge', 'F']];
const help = () => modal('Controls', 'mid', () => `<dl class="ctl">${CONTROLS.map(([a, b]) => `<dt>${a}</dt><dd><kbd>${b}</kbd></dd>`).join('')}</dl><p>Build Surge by attacking and taking hits. At 100%, arm it to make your next attack strike first for 1.75× damage.</p><button data-i="1">Got it</button>`, (i, a) => a.close());

// ---------- map ----------
let base;
const MX = -130, MZ = -345, MW = 520, MH = 550, MS = 2;
function mapBase() {
  if (base) return base;
  base = document.createElement('canvas'); base.width = MW * MS; base.height = MH * MS; const g = base.getContext('2d'); g.scale(MS, MS); g.translate(-MX, -MZ);
  g.fillStyle = '#22402c'; g.fillRect(MX, MZ, MW, MH); g.fillStyle = '#2a6a98'; g.fillRect(MX, 182, MW, 40); g.fillRect(200, -290, 200, 40);
  g.fillStyle = '#6a5e60'; g.beginPath(); g.ellipse(183, -215, 26, 45, 0, 0, 7); g.fill();
  g.lineCap = g.lineJoin = 'round';
  const line = (pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p) => g.lineTo(...p)); if (pts.length === 1) g.lineTo(pts[0][0] + 0.1, pts[0][1]); g.stroke(); };
  for (const z of ZONES) line(z.pts, z.w * 2, z.id === 'forest' ? '#2f6a3a' : z.autumn ? '#a8844a' : z.town ? '#9ab878' : '#6aa050');
  for (const z of ZONES) if (z.pts.length > 1) line(z.pts, z.bridge ? 8 : 3.5, z.bridge ? '#e8b040' : '#e8d4a8');
  line(SL.ROUTE.pts, SL.ROUTE.w * 2, '#6aa050'); g.fillStyle = '#9ab878'; g.beginPath(); g.arc(0, 150, 30, 0, 7); g.fill();
  g.fillStyle = '#e6d2a4'; g.fillRect(-26, 172, 52, 8); g.fillStyle = '#2a6a98'; g.fillRect(MX, 180, MW, 40);
  line(SL.ROUTE.pts, 3.5, '#e8d4a8'); line(SL.RIVER, 7, '#3a90c8'); g.fillStyle = '#3a90c8';
  g.beginPath(); g.arc(SL.POOL.x, SL.POOL.z, SL.POOL.r, 0, 7); g.fill(); g.beginPath(); g.ellipse(SL.LAKE.x, SL.LAKE.z, SL.LAKE.rx, SL.LAKE.rz, 0, 0, 7); g.fill(); g.beginPath(); g.arc(SL.POND.x, SL.POND.z, SL.POND.r, 0, 7); g.fill();
  g.fillStyle = '#a87a48'; g.fillRect(SL.DOCK.x - 1.6, SL.DOCK.z0, 3.2, SL.DOCK.z1 - SL.DOCK.z0);
  g.fillStyle = '#3a90c8'; for (const [x, z, r] of PONDS) { if (SL.inSlice(x, z)) continue; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); }
  for (const b of BUILDINGS) { g.save(); g.translate(b.x, b.z); g.rotate(-b.ry); g.fillStyle = b.kind === 'center' ? '#e8402e' : b.kind === 'mart' ? '#2a80e0' : b.kind === 'gym' ? '#ffc830' : '#f4eee0'; g.strokeStyle = '#0008'; g.lineWidth = 0.8; g.fillRect(-b.w / 2, -b.d / 2, b.w, b.d); g.strokeRect(-b.w / 2, -b.d / 2, b.w, b.d); g.restore(); }
  g.fillStyle = '#111'; for (const c of Object.values(CAVES)) { g.beginPath(); g.arc(c.x, c.z, 4, 0, 7); g.fill(); }
  return base;
}
const arrow = (g, x, y, yaw, s) => { g.save(); g.translate(x, y); g.rotate(-yaw + Math.PI); g.fillStyle = '#ff3a3a'; g.strokeStyle = '#fff'; g.lineWidth = s / 4; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.75, s * 0.8); g.lineTo(0, s * 0.4); g.lineTo(-s * 0.75, s * 0.8); g.closePath(); g.stroke(); g.fill(); g.restore(); };
const mark = (g, x, y, s) => { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = '#ffd040'; g.strokeStyle = '#402a00'; g.lineWidth = 2; g.fillRect(-s, -s, s * 2, s * 2); g.strokeRect(-s, -s, s * 2, s * 2); g.restore(); };
export function drawMinimap(cv) {
  const g = cv.getContext('2d'), W = cv.width, P = G.player, A = G.area, k = 2.2;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#16121c'; g.fillRect(0, 0, W, W);
  const tx = (x) => W / 2 + (x - P.x) * k, ty = (z) => W / 2 + (z - P.z) * k;
  if (A.id === 'world') g.drawImage(mapBase(), (P.x - MX - W / 2 / k) * MS, (P.z - MZ - W / 2 / k) * MS, (W / k) * MS, (W / k) * MS, 0, 0, W, W);
  else if (A.cave) { g.strokeStyle = '#5a5270'; g.lineCap = 'round'; for (let i = 0; i < CAVE_PATH.length - 1; i++) { const [x, z, w] = CAVE_PATH[i], [x2, z2] = CAVE_PATH[i + 1]; g.lineWidth = w * 2 * k; g.beginPath(); g.moveTo(tx(x), ty(z)); g.lineTo(tx(x2), ty(z2)); g.stroke(); } }
  for (const w of G.wilds || []) { g.fillStyle = '#ff8a5a'; g.beginPath(); g.arc(tx(w.x), ty(w.z), 3, 0, 7); g.fill(); }
  for (const n of G.npcs || []) { if (n.trainer && !flag('t_' + n.id) || n.prop === 'item') { g.fillStyle = n.prop ? '#7af0ff' : '#ff5050'; g.fillRect(tx(n.x) - 3, ty(n.z) - 3, 6, 6); } }
  if (G.wp) { let x = tx(G.wp.x) - W / 2, y = ty(G.wp.z) - W / 2; const d = Math.hypot(x, y), m = W / 2 - 10; if (d > m) { x *= m / d; y *= m / d; } mark(g, W / 2 + x, W / 2 + y, 6); }
  arrow(g, W / 2, W / 2, P.yaw, 9);
}
function worldPos() { const A = G.area; return A.id === 'world' ? G.player : A.cave ? { x: 183, z: -215 } : A.out; }
async function map() {
  const p = worldPos(), o = G.objective, TP = ['v_center', 'p_center', 'm_center', 'c_center'].filter((k) => G.S.flags['v_' + k]);
  const go = await modal('Map of Kanto', 'wide mapm', () => `<div class="cols"><canvas class="bigmap" width="${MW * 2}" height="${MH * 2}"></canvas><div class="detail"><h3>${esc(zoneAt(p.x, p.z).name)}</h3><p><span class="gold">◆</span> ${esc(fmt(o.t))}</p><small>Fast travel to visited Pokémon Centers</small><div class="list">${TP.map((k) => { const b = BUILDINGS.find((q) => q.to === k); return `<button data-i="${k}">${zoneAt(b.x, b.z).name}</button>`; }).join('') || '<p class="dim">Visit a Pokémon Center to unlock fast travel.</p>'}<button data-i="close">Close</button></div></div></div>`, (i, a) => a.close(i));
  if (go && go !== 'close') { await G.warp(go); }
}
function paintBig(cv) {
  const g = cv.getContext('2d'); g.drawImage(mapBase(), 0, 0); g.scale(MS, MS); g.translate(-MX, -MZ);
  g.font = '700 11px sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
  for (const z of [...ZONES, { name: 'Mt. Moon', pts: [[183, -262]], town: 1 }]) { const q = z.pts[z.id === 'forest' ? 1 : Math.floor(z.pts.length / 2)], y = q[1] + (z.w && z.town ? z.w : 6) * (z.id === 'forest' ? 1.4 : 1); g.font = `${z.town ? 800 : 600} ${z.town ? 12 : 9}px sans-serif`; g.strokeStyle = '#000c'; g.lineWidth = 3; g.strokeText(z.name, q[0], y); g.fillStyle = '#fff'; g.fillText(z.name, q[0], y); }
  const o = G.objective; if (!o.free) { const t = o.area === 'world' ? o : o.area === 'cave' ? { x: 183, z: -215 } : BUILDINGS.find((b) => b.to === o.area); mark(g, t.x, t.z, 7); }
  const p = worldPos(); arrow(g, p.x, p.z, G.player.yaw, 10);
}

// ---------- services ----------
export function openPC() {
  sfx('select');
  return modal('Storage PC', 'wide', () => `<div class="cols even"><div><h3>Party</h3><div class="list scroll">${G.S.party.map((m, i) => monCard(m, 'p' + i)).join('')}</div></div><div><h3>Box (${G.S.box.length})</h3><div class="list scroll">${G.S.box.map((m, i) => monCard(m, 'b' + i)).join('') || '<p class="dim">Empty. Select a party member to store it.</p>'}</div></div></div>`, (i, a) => {
    const S = G.S, n = +i.slice(1);
    if (i[0] === 'p') { const m = S.party[n]; if (!S.party.some((q, j) => j !== n && q.hp > 0)) return toast('Keep at least one healthy Pokémon with you.'); S.party.splice(n, 1); healMon(m); S.box.push(m); }
    else { if (S.party.length >= 6) return toast('Your party is full.'); const [m] = S.box.splice(n, 1); healMon(m); S.party.push(m); }
    G.refreshHud(); a.refresh();
  });
}
export async function openShop() {
  let mode = 'buy';
  await modal('Poké Mart', 'mid shop', () => {
    const S = G.S, ks = mode === 'buy' ? Object.keys(ITEMS).filter((k) => ITEMS[k].price && !ITEMS[k].sellOnly && (ITEMS[k].need || 0) <= S.badges.length) : Object.keys(S.bag).filter((k) => ITEMS[k].price);
    return `<div class="row"><button data-i="_buy" class="${mode === 'buy' ? 'tab' : ''}">Buy</button><button data-i="_sell" class="${mode === 'sell' ? 'tab' : ''}">Sell</button><b class="money">₽${S.money}</b></div><div class="list scroll">${ks.map((k) => { const pr = price(k, mode); return itemRow(k, `₽${pr} <small>(have ${count(k)})</small>`, mode === 'buy' && pr > S.money); }).join('') || '<p class="dim">Nothing to sell.</p>'}</div>`;
  }, async (i, a) => {
    if (i[0] === '_') { mode = i.slice(1); a.refresh(); return; }
    const S = G.S, pr = price(i, mode), max = mode === 'buy' ? Math.floor(S.money / pr) : count(i); if (max < 1) return toast('Not enough money.');
    const n = await choose('Clerk', `How many ${ITEMS[i].name}?`, [...[1, 5, 10].filter((q) => q <= max).map((q) => ({ label: `${q} for ₽${q * pr}`, value: q })), { label: 'Cancel', value: 0 }], { back: 0 });
    if (!n) return; const sg = mode === 'buy' ? 1 : -1; S.money -= sg * n * pr; give(i, sg * n); sfx('coin'); a.refresh(); G.refreshHud();
  });
}
const price = (k, mode) => (mode === 'buy' || ITEMS[k].sellOnly ? ITEMS[k].price : ITEMS[k].price / 2);

export const MENUS = { team: () => party(), bag, dex, map: () => { const p = map(); paintBig(document.querySelector('.bigmap')); return p; }, card, help };
