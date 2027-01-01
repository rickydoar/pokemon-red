import { G, count, give, flag } from './state.js';
import { MAX_LEVEL } from './data.js';
import { regionMap, habitats } from './campaign/map.js';
import { stoneEvo } from './campaign/data/index.js';
import { dexBrowser, evoChart } from './campaign/ui/dex.js';
import { badgeCase, badgeCount, cardRank, cardClass } from './campaign/ui/badges.js';
import { DEX, ITEMS, MOVES, STATNAMES, BADGES, TYPES, expFor, useItem, nameOf, evoFor, typeColor, effectiveness } from './data.js';
import { modal, choose, say, toast, esc, types, statusTag, hpBar, monName, dexNo, fmt, icon, onUITick, topUI } from './ui.js';
import { canUse, grantExp, learnMove, evolve } from './battle.js';
import { sfx, audio } from './audio.js';
import { ZONES, ZONE, zoneAt, BUILDINGS } from './world.js';
import { hit } from './core.js';
import { refuseTrade, withReward, withGlitchDex } from './missingno/ui.js';
import { openGraphics } from './hd/gfx/menu.js';
import { viewer, tickViewer, thumb } from './hd/play/viewer.js';
import { mapTally, mapLegend, zoneTally } from './hd/explore/ui.js';
import { MapView, worldPos } from './hd/play/map.js';
import { badgeArt, itemArt, ITEM_TINT } from './hd/play/art.js';
import { canTeach, teachTag, teachList, refuseTeach, partyCompat, dexCompat } from './compat-ui.js';
import { withRareDex, rareZoneInfo } from './rare/menu.js';

export { drawMinimap, warmMap } from './hd/play/map.js';
onUITick(tickViewer);

// ---------- shared pieces ----------
const tint = (id) => typeColor(DEX[id].types[0]);
const money = (v) => `<span class="purse">${icon('coin')}₽${v.toLocaleString('en-US')}</span>`;
const fnt = (m) => (m.hp <= 0 ? '<span class="st" style="--c:#c33">FNT</span>' : '');
const portrait = (m) => `<span class="por" style="--c:${tint(m.id)}">${icon(DEX[m.id].types[0])}${thumb(m.id, m.shiny)}</span>`;
const stage = (id, cls = '') => `<div class="stage ${cls}" style="--c:${id ? tint(id) : '#7a88a8'}">${id ? icon(DEX[id].types[0], 'wm') : ''}<span class="spin"></span>${id ? `<span class="tip">${icon('rotate')}Drag to turn · Click to greet</span>` : ''}</div>`;
const caught = () => Object.values(G.S.dex).filter((v) => v === 2).length;

const monCard = (m, i, off, extra = '', n = 0) => `<button data-i="${i}" class="pcard ${off ? 'off' : ''} ${m.hp <= 0 ? 'ko' : ''}" style="--c:${tint(m.id)};--n:${n}">${portrait(m)}<div class="pinfo"><div class="ph"><b>${monName(m)}</b>${extra}<span class="lv"><small>Lv</small> ${m.lv}</span></div><div class="ptags">${types(DEX[m.id].types)}${statusTag(m.status)}${fnt(m)}</div><div class="php">${hpBar(m)}<span><b>${m.hp}</b> / ${m.stats.hp}</span></div></div></button>`;

const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const STATCOL = ['#6fe09a', '#ff9a5a', '#f6cf72', '#6ab8ff', '#9be07a', '#ff8ac0'];
const stats = (vals, max) => `<div class="pstats">${STATS.map((k, i) => `<span>${STATNAMES[k]}</span><div class="sbar"><i style="width:${Math.min(100, (vals[i] / max) * 100)}%;--s:${STATCOL[i]};--n:${i}"></i></div><b>${vals[i]}</b>`).join('')}</div>`;
const CAT = { p: 'Physical', s: 'Special', x: 'Status' };
const moveCard = (id, pp) => { const m = MOVES[id]; return `<div class="pmv" style="--c:${typeColor(m.type)}">${icon(m.type, 'mvi')}<b>${m.name}</b><span class="pp">${pp ?? m.pp}<small>/${m.pp}</small></span><span>${m.type} · ${m.pow ? (m.half ? '½ HP' : 'Pow ' + m.pow) : CAT[m.cat] || 'Status'} · ${m.acc}%</span></div>`; };
const tell = (t) => say('', t);
const BACK = ['Esc', 'Back'];

// ---------- main menu ----------
export async function openMenu() {
  let last = 'team';
  for (;;) {
    const S = G.S;
    const entries = [['team', 'Pokémon', 'P', 'ball', '#2fae72'], ['bag', 'Bag', 'B', 'bag', '#e39a1e'], ...(flag('dex') ? [['dex', 'Pokédex', 'X', 'dex', '#ec4a3c']] : []), ['map', 'Map', 'M', 'map', '#3b82e0'], ['card', 'Trainer Card', '', 'medal', '#9a6ae0'], ...(G.showcase ? [] : [['save', 'Save', '', 'save', '#4aa8b8']]), ['gfx', 'Graphics', 'G', 'gear', '#7a88a8'], ['mute', audio.muted ? 'Unmute' : 'Mute', 'N', audio.muted ? 'mute' : 'sound', '#7a88a8'], ['help', 'Controls', 'H', 'help', '#7a88a8'], ['title', G.showcase ? 'Leave Showcase' : 'Save & Quit', '', 'run', '#7a88a8']];
    const v = await modal(esc(S.name), 'screen mainmenu', () => `<div class="mhead">${money(S.money)}<span class="mbadges">${BADGES.map(([k]) => `<i class="${S.badges.includes(k) ? 'has' : ''}">${badgeArt(k)}</i>`).join('')}</span></div><div class="mcmds">${entries.map(([k, l, h, ic, c], n) => `<button data-i="${k}" class="mcmd ${k === last ? 'start' : ''} ${n > 4 || ['gfx', 'mute', 'help', 'title'].includes(k) ? 'minor' : ''}" style="--c:${c};--n:${n}"><span>${icon(ic)}</span>${l}<kbd>${h}</kbd></button>`).join('')}</div>`,
      (i, a) => a.close(i), { ico: 'menu', kicker: esc(G.zone?.name || 'Kanto'), keys: (n, a) => { if (hit('Tab')) { a.close(); return true; } for (const [k, , h] of entries) if (h && hit('Key' + h)) { a.close(k); return true; } } });
    if (!v) return;
    last = v;
    if (v === 'save') { toast(G.save() ? 'Game saved.' : 'Could not save.'); sfx('save'); return; }
    if (v === 'title') { G.save(); await G.toTitle(); return; }
    if (v === 'mute') { G.mute(); continue; }
    await MENUS[v]();
  }
}

// ---------- party ----------
async function party(filter) {
  if (!G.S.party.length) return toast('You have no Pokémon yet.');
  const tm = filter && taught(ITEMS[filter]);
  const focus = (i, a) => {
    const m = G.S.party[+i]; if (!m) return;
    const d = a.body.querySelector('.pdetail'), xp = m.exp - expFor(m.lv), need = expFor(m.lv + 1) - expFor(m.lv), vals = STATS.map((k) => m.stats[k]);
    d.style.setProperty('--c', tint(m.id));
    d.innerHTML = `<div class="ptop">${stage(m.id)}<div class="pid"><span class="no">${dexNo(m.id)}</span><h3>${monName(m)}</h3><div class="ptags">${types(DEX[m.id].types)}${statusTag(m.status)}${fnt(m)}</div>
      <div class="plv"><span class="lv"><small>Lv</small> ${m.lv}</span><div class="xp"><i style="width:${clampPct(xp / need)}%"></i></div><small>${need - xp} Exp to next level</small></div>
      <div class="php big">${hpBar(m)}<span><b>${m.hp}</b> / ${m.stats.hp} HP</span></div>
      ${stats(vals, Math.max(...vals) * 1.15)}</div></div>
      <div class="pmoves">${m.moves.map((x) => moveCard(x.id, x.pp)).join('')}</div>${partyCompat(m, tm)}${m.met ? `<p class="met">${icon('pin')}Met at ${esc(m.met)}</p>` : ''}`;
    viewer().show(d.querySelector('.stage'), m.id, { shiny: m.shiny });
  };
  const chosen = await modal(filter ? `Use ${ITEMS[filter].name}` : 'Pokémon', 'screen partym', () => `<div class="pcols"><div class="plist scroll">${G.S.party.map((m, i) => monCard(m, i, filter && !usable(m, filter), tm ? teachTag(m, tm) : i === 0 ? '<em class="lead">Lead</em>' : '', i)).join('')}${filter ? '' : Array.from({ length: 6 - G.S.party.length }, () => `<div class="pslot">${icon('ball')}</div>`).join('')}</div><div class="pdetail scroll"></div></div>`, async (i, a) => {
    const m = G.S.party[+i];
    if (filter) { if (usable(m, filter)) a.close(m); else if (tm) await refuseTeach(m, tm); return; }
    if (+i === 0) return toast(`${nameOf(m)} is already in the lead.`);
    const v = await choose('', `Move ${nameOf(m)} to the front of the party?`, [{ label: 'Make lead', value: 1 }, { label: 'Cancel', value: 0 }], { back: 0 });
    if (v) { G.S.party.splice(+i, 1); G.S.party.unshift(m); G.refreshHud(); topUI().i = 0; a.refresh(); }
  }, { onFocus: focus, ico: 'ball', kicker: filter ? 'Choose a Pokémon' : `Party · ${G.S.party.length} / 6`, foot: [['E', filter ? 'Use' : 'Make lead'], BACK], keys: (n, a) => { if (hit('KeyP')) { a.close(); return true; } } });
  if (filter && chosen) await applyItem(chosen, filter);
}
const clampPct = (f) => Math.max(0, Math.min(100, f * 100));
const taught = (it) => it.tm || it.hm;
const usable = (m, id) => { const it = ITEMS[id]; if (it.candy) return m.hp > 0 && m.lv < MAX_LEVEL; if (it.stone) return !!stoneEvo(DEX[m.id], id) && m.hp > 0; if (taught(it)) return canTeach(m, taught(it)); return canUse(m, id); };
async function applyItem(m, id) {
  const it = ITEMS[id];
  if (taught(it)) { if (!canTeach(m, taught(it))) return refuseTeach(m, taught(it)); if (!await learnMove(m, taught(it), tell)) return; }
  else if (it.candy) { give(id, -1); await grantExp(m, expFor(m.lv + 1) - m.exp, tell); const e = evoFor(m); if (e) await evolve(m, e); }
  else if (it.stone) { give(id, -1); await evolve(m, stoneEvo(DEX[m.id], id)); }
  else { give(id, -1); sfx('heal'); await tell(useItem(m, id)); }
  G.refreshHud();
}

// ---------- bag ----------
const POCKETS = [['all', 'All', 'grid', () => true], ['med', 'Medicine', 'heal', (it) => it.heal || it.revive || it.cure || it.pp], ['balls', 'Balls', 'ball', (it) => it.ball], ['other', 'Items', 'star', (it) => it.candy || it.stone || it.repel || it.sellOnly], ['key', 'Key Items', 'key', (it) => it.key]];
const pocketOf = (it) => POCKETS.slice(1).find((p) => p[3](it))?.[1] || 'Items';
const itemTile = (k, right, off, n, start) => `<button data-i="${k}" class="itile ${off ? 'off' : ''} ${start ? 'start' : ''}" style="--c:${ITEM_TINT[k] || '#f6cf72'};--n:${Math.min(n, 12)}"><span class="iart">${itemArt(k)}</span><span class="iname"><b>${ITEMS[k].name}</b><small>${ITEMS[k].desc}</small></span><span class="iq">${right}</span></button>`;
const itemDetail = (k, foot) => {
  const it = ITEMS[k];
  return `<div class="ishow" style="--c:${ITEM_TINT[k] || '#f6cf72'}">${itemArt(k)}</div><span class="no">${pocketOf(it)}</span><h3>${it.name}</h3><p>${it.desc}</p>${taught(it) ? moveCard(taught(it)) + teachList(taught(it)) : ''}<div class="ifacts">${it.heal ? `<span>Restores<b>${it.heal >= 999 ? 'All HP' : it.heal + ' HP'}</b></span>` : it.ball ? `<span>Catch rate<b>${it.ball >= 255 ? 'Certain' : '×' + it.ball}</b></span>` : ''}${it.price ? `<span>${it.sellOnly ? 'Sells for' : 'Value'}<b>₽${it.price}</b></span>` : ''}</div><div class="ifoot">${foot}</div>`;
};
const action = (it) => (it.ball ? 'Throw during a wild battle' : taught(it) ? 'Teach' : it.key ? 'Carried for your journey' : it.sellOnly ? 'Sell at a Poké Mart' : 'Use');
const passive = (it) => it.ball || (it.key && !taught(it)) || it.sellOnly;

async function bag() {
  let pocket = 0, last = null;
  for (;;) {
    const all = Object.keys(G.S.bag).filter((k) => ITEMS[k]).sort((a, b) => (ITEMS[a].key || 0) - (ITEMS[b].key || 0));
    const list = () => all.filter((k) => POCKETS[pocket][3](ITEMS[k]));
    const setPocket = (i, a) => { pocket = (i + POCKETS.length) % POCKETS.length; last = null; sfx('blip'); topUI().i = 0; a.refresh(); };
    const k = await modal('Bag', 'screen bagm', () => {
      const ks = list();
      return `<div class="tabs">${POCKETS.map(([id, l, ic, f], i) => `<button class="ptab ${i === pocket ? 'on' : ''}" data-tab="${i}">${icon(ic)}${l}<small>${all.filter((q) => f(ITEMS[q])).length}</small></button>`).join('')}${money(G.S.money)}</div>
      <div class="icols"><div class="ilist scroll">${ks.map((q, n) => itemTile(q, ITEMS[q].key ? icon('key') : '×' + count(q), false, n, q === last)).join('') || `<div class="empty">${icon('bag')}<p>${all.length ? 'Nothing in this pocket.' : 'Your bag is empty.'}</p></div>`}</div><div class="idetail"></div></div>`;
    }, (i, a) => {
      last = i; const it = ITEMS[i];
      if (it.ball) return toast('Throw Poké Balls during a wild battle.');
      if ((it.key && !taught(it)) || it.sellOnly) return toast(it.desc);
      a.close(i);
    }, {
      ico: 'bag', kicker: 'Inventory', foot: [['Q R', 'Pocket'], ['E', 'Use'], BACK],
      onFocus: (i, a) => { const it = ITEMS[i]; a.body.querySelector('.idetail').innerHTML = itemDetail(i, `${it.key ? '' : `<span class="have">In bag <b>×${count(i)}</b></span>`}<button class="act ${passive(it) ? 'quiet' : ''}" data-act="${i}">${action(it)}</button>`); },
      keys: (n, a) => { if (hit('KeyQ')) { setPocket(pocket - 1, a); return true; } if (hit('KeyR', 'Tab')) { setPocket(pocket + 1, a); return true; } if (hit('KeyB')) { a.close(); return true; } },
      after: (a) => { if (a.wired) return; a.wired = true; a.body.addEventListener('click', (e) => { const t = e.target.closest('[data-tab]'); if (t) return setPocket(+t.dataset.tab, a); const b = e.target.closest('[data-act]'); if (b) a.body.querySelector(`[data-i="${b.dataset.act}"]`)?.click(); }); },
    });
    if (!k) return;
    if (ITEMS[k].repel) { give(k, -1); G.S.repel = 90; sfx('whoosh'); toast('Repel is active for 90 seconds.'); return; }
    await party(k);
  }
}

// ---------- Pokédex ----------
const DEXLIST = Object.values(DEX).sort((a, b) => a.no - b.no);
const PRE = {}; for (const d of DEXLIST) if (d.evo) PRE[d.evo[1]] = d.id;
const HABITAT = {}; for (const z of [...ZONES, ZONE.cave]) for (const [id] of z.enc || []) (HABITAT[id] ||= []).push(z.name);
for (const z of habitats()) for (const [id] of z.enc) if (!(HABITAT[id] ||= []).includes(z.name)) HABITAT[id].push(z.name);
const evoLine = (id) => { let r = id; while (PRE[r]) r = PRE[r]; const out = [r]; while (DEX[out[out.length - 1]].evo) out.push(DEX[out[out.length - 1]].evo[1]); return out; };

async function dex() {
  if (!flag('dex')) return toast('You need a Pokédex first.');
  const D = G.S.dex, seen = Object.keys(D).length, got = caught(), nav = dexBrowser(DEXLIST, viewer), first = nav.start;
  const meter = `<div class="dmeter"><span><b>${seen}</b> seen</span><span><i class="own"></i><b>${got}</b> / ${DEXLIST.length} caught</span><div class="xp"><i style="width:${(got / DEXLIST.length) * 100}%"></i></div></div>`;
  await modal('Pokédex', 'screen dexm', () => `<div class="dcols"><div class="dside">${meter}<div class="dlist scroll">${DEXLIST.map((d) => `<button data-i="${d.id}" class="drow ${D[d.id] ? '' : 'unk'} ${d.id === first ? 'start' : ''}" style="--c:${D[d.id] ? tint(d.id) : '#56607a'}"><small>${dexNo(d.id)}</small><span class="dico">${D[d.id] ? icon(d.types[0]) : '?'}</span><b>${D[d.id] ? d.name : '???'}</b>${D[d.id] === 2 ? '<i class="own"></i>' : D[d.id] ? '<em>Seen</em>' : ''}</button>`).join('')}</div></div><div class="ddetail"></div></div>`, (i) => { if (D[i]) viewer().poke(); }, {
    ico: 'dex', kicker: "Professor Oak's encyclopedia", ...nav.opts,
    onFocus: nav.focus((id, a) => {
      const d = DEX[id], s = D[id], h = a.body.querySelector('.ddetail'), full = s === 2;
      h.style.setProperty('--c', s ? tint(id) : '#7a88a8');
      const line = evoLine(id);
      const evo = evoChart(id, line.length > 1 ? `<h4>Evolution</h4><div class="devol">${line.map((e, i) => { const how = i ? DEX[line[i - 1]].evo[0] : null; return `${i ? `<span class="how">${typeof how === 'number' ? 'Lv ' + how : ITEMS[how]?.name || ''}</span>` : ''}<span class="ev ${e === id ? 'cur' : ''}" style="--c:${D[e] ? tint(e) : '#56607a'}">${D[e] ? DEX[e].name : '???'}</span>`; }).join('')}</div>` : '');
      const weak = full ? Object.keys(TYPES).filter((t) => effectiveness(t, d.types) > 1) : [];
      h.innerHTML = `<div class="dleft"><span class="bignum">${String(d.no).padStart(3, '0')}</span>${stage(s ? id : null, 'big')}<div class="dname"><span class="no">${dexNo(id)}${full ? ' · <i class="own"></i> Caught' : s ? ' · Seen' : ''}</span><h3>${s ? d.name : '???'}</h3><div class="ptags">${s ? types(d.types) : ''}</div></div></div>
      <div class="dright scroll">${full ? `<p class="entry">${d.dex}</p><h4>Base stats <small>${d.base.reduce((x, y) => x + y, 0)}</small></h4>${stats(d.base, 150)}${weak.length ? `<h4>Weak to</h4><div class="ptags">${types(weak)}</div>` : ''}${dexCompat(id)}` : `<p class="entry dim">${s ? 'Catch this Pokémon to record its full entry.' : 'Not yet encountered. Keep exploring Kanto.'}</p>`}
      ${s ? `${evo}<h4>Habitat</h4><div class="hab">${(HABITAT[id] || []).map((n) => `<span>${icon('pin')}${n}</span>`).join('') || '<span class="dim">Not found in the wild</span>'}</div>` : ''}</div>`;
      nav.show(h.querySelector('.stage'), id, { dark: !s });
    }),
  });
}

// ---------- trainer card & help ----------
export { badgeCase };
async function card() {
  const S = G.S, t = Math.floor(S.time / 60);
  const row = (ic, l, v) => `<div>${icon(ic)}<span>${l}</span><b>${v}</b></div>`;
  await modal('Trainer Card', 'screen cardm', () => `<div class="tcard2${cardClass()}"><div class="tc-l"><span class="no">${cardRank()}</span><h1>${esc(S.name)}</h1><div class="tc-rows">${row('coin', 'Money', '₽' + S.money.toLocaleString('en-US'))}${row('dex', 'Pokédex', caught() + ' caught')}${row('fight', 'Battles won', S.stats.wins)}${row('rotate', 'Play time', `${Math.floor(t / 60)}h ${t % 60}m`)}</div></div><div class="tc-r"><h4>Badges <small>${badgeCount()}</small></h4>${badgeCase()}<h4>Team</h4><div class="tc-team">${S.party.map((m) => `<div>${portrait(m)}<small>Lv ${m.lv}</small></div>`).join('')}</div></div></div><button data-i="1" class="act">Close</button>`, (i, a) => a.close(), { ico: 'medal', kicker: 'Kanto League' });
}
export const CONTROLS = [['Move', 'WASD / Arrows'], ['Sprint', 'Shift'], ['Jump', 'Space'], ['Orbit camera', 'Drag / Q & R'], ['Zoom', 'Mouse wheel'], ['Interact', 'E / Enter'], ['Confirm', 'E / Enter / Space'], ['Back', 'Esc / X / Backspace'], ['Menu', 'Esc / Tab'], ['Party · Bag · Map', 'P · B · M'], ['Pokédex', 'X'], ['Unstick', 'U'], ['Mute', 'N'], ['Graphics', 'G'], ['Battle shortcuts', '1–6'], ['Surge', 'F']];
const ctlList = (l) => `<dl class="ctl">${l.map(([a, b]) => `<dt>${a}</dt><dd><kbd>${b}</kbd></dd>`).join('')}</dl>`;
const help = () => modal('Controls', 'screen helpm', () => `<div class="ctls">${ctlList(CONTROLS.slice(0, 8))}${ctlList(CONTROLS.slice(8))}</div><p class="note">${icon('bolt')}<span>Build Surge by attacking and taking hits. At 100%, arm it to make your next attack strike first for 1.75× damage.</span></p><button data-i="1" class="act">Got it</button>`, (i, a) => a.close(), { ico: 'help', kicker: 'How to play' });

// ---------- map ----------
function zoneInfo(zn, here) {
  const enc = zn.enc || [], D = G.S.dex;
  return `<span class="no">${zn === here ? 'You are here' : zn.town ? 'Town' : zn.id === 'cave' ? 'Cave' : 'Route'}</span><h3>${esc(zn.name)}</h3><p class="sub">${esc(zn.sub || '')}</p>${enc.length ? `<h4>Wild Pokémon <small>Lv ${Math.min(...enc.map((e) => e[1]))}–${Math.max(...enc.map((e) => e[2]))}</small></h4><div class="hab">${enc.map(([id]) => (D[id] ? `<span style="--c:${tint(id)}">${icon(DEX[id].types[0])}${DEX[id].name}${D[id] === 2 ? '<i class="own"></i>' : ''}</span>` : '<span class="dim">???</span>')).join('')}</div>` : ''}${rareZoneInfo(zn)}`;
}
async function map() {
  if (G.area.camp || (flag('ending') && !G.showcase)) return regionMap(zoneInfo);
  const p = worldPos(), o = G.objective || { t: '' }, here = G.area.cave ? ZONE.cave : zoneAt(p.x, p.z);
  const TP = ['v_center', 'p_center', 'm_center', 'c_center'].filter((k) => G.S.flags['v_' + k]).map((k) => BUILDINGS.find((q) => q.to === k));
  let mv, info;
  const show = (zn) => { info.innerHTML = zoneInfo(zn || here, here) + zoneTally(zn || here); };
  const go = await modal('Map of Kanto', 'screen mapm', () => `<div class="mcols"><div class="mapbox"><canvas class="bigmap"></canvas>${mapTally()}<div class="mzoom"><button data-z="in" aria-label="Zoom in">${icon('plus')}</button><button data-z="out" aria-label="Zoom out">${icon('minus')}</button><button data-z="me" aria-label="Find me">${icon('target')}</button></div><div class="legend"><span><i class="lg-me"></i>You</span><span><i class="own"></i>Fast travel</span>${mapLegend()}</div></div>
    <div class="mside"><div class="minfo"></div><div class="mobj">${icon('diamond')}<div><small>Objective</small><b>${esc(fmt(o.t))}</b></div></div><h4>Fast travel</h4><div class="mtravel scroll">${TP.map((b, n) => `<button data-i="${b.to}" class="mcmd" style="--c:#ec4a3c;--n:${n}"><span>${icon('heal')}</span>${zoneAt(b.x, b.z).name}</button>`).join('') || '<p class="dim">Visit a Pokémon Center to unlock fast travel.</p>'}</div><button data-i="close" class="act quiet">Close</button></div></div>`, (i, a) => a.close(i), {
    ico: 'map', kicker: 'Region', foot: [['Wheel', 'Zoom'], ['Drag', 'Pan'], ['C', 'Find me'], BACK],
    onFocus: (i) => { if (!mv) return; const b = TP.find((q) => q.to === i); mv.focus = b ? i : null; mv.sel = b ? zoneAt(b.x, b.z) : null; show(mv.sel); },
    keys: (n, a) => { if (hit('KeyM')) { a.close(); return true; } if (hit('Equal', 'NumpadAdd', 'KeyR')) { mv.zoomBy(1.4); return true; } if (hit('Minus', 'NumpadSubtract', 'KeyQ')) { mv.zoomBy(1 / 1.4); return true; } if (hit('KeyC')) { mv.center(p.x, p.z); return true; } },
    tick: (dt) => mv.draw(dt),
    after: (a) => {
      info = a.body.querySelector('.minfo'); show(null);
      mv = new MapView(a.body.querySelector('canvas'), { travel: TP, onHover: (zn) => { mv.sel = null; show(zn); }, onPick: (zn, x, z) => {
        const b = TP.find((q) => Math.hypot(q.x - x, q.z - z) < 14 / mv.zoom + 4);
        if (b) { const btn = a.body.querySelector(`[data-i="${b.to}"]`); if (mv.focus === b.to) btn.click(); else { const h = topUI(); h.i = h.btns().indexOf(btn); h.refresh(); } }
        else if (zn) mv.center(x, z);
      } });
      a.body.querySelector('.mzoom').onclick = (e) => { const z = e.target.closest('[data-z]')?.dataset.z; if (z === 'in') mv.zoomBy(1.5); else if (z === 'out') mv.zoomBy(1 / 1.5); else if (z === 'me') mv.center(p.x, p.z); };
      mv.draw(0);
    },
  });
  if (go && go !== 'close') await G.warp(go);
}

// ---------- services ----------
export function openPC() {
  sfx('select');
  return modal('Storage PC', 'screen pcm', () => `<div class="pccols"><div><h4>Party <small>${G.S.party.length} / 6</small></h4><div class="plist scroll">${G.S.party.map((m, i) => monCard(m, 'p' + i, false, '', i)).join('')}</div></div><div><h4>Box <small>${G.S.box.length}</small></h4><div class="plist scroll">${G.S.box.map((m, i) => monCard(m, 'b' + i, false, '', i)).join('') || `<div class="empty">${icon('grid')}<p>Empty. Select a party member to store it.</p></div>`}</div></div></div>`, (i, a) => {
    const S = G.S, n = +i.slice(1);
    if (i[0] === 'p') { const m = S.party[n]; if (!S.party.some((q, j) => j !== n && q.hp > 0)) return toast('Keep at least one healthy Pokémon with you.'); S.party.splice(n, 1); S.box.push(m); }
    else { if (S.party.length >= 6) return toast('Your party is full.'); const [m] = S.box.splice(n, 1); S.party.push(m); }
    G.refreshHud(); a.refresh();
  }, { ico: 'grid', kicker: "Bill's storage system", foot: [['E', 'Move'], BACK] });
}
export async function openShop() {
  let mode = 'buy';
  const setMode = (m, a) => { mode = m; sfx('blip'); topUI().i = 0; a.refresh(); };
  await modal('Poké Mart', 'screen bagm shop', () => {
    const S = G.S, ks = mode === 'buy' ? Object.keys(ITEMS).filter((k) => ITEMS[k].price && !ITEMS[k].sellOnly && (ITEMS[k].need || 0) <= S.badges.length) : Object.keys(S.bag).filter((k) => ITEMS[k].price);
    return `<div class="tabs">${[['buy', 'Buy', 'bag'], ['sell', 'Sell', 'coin']].map(([k, l, ic]) => `<button class="ptab ${mode === k ? 'on' : ''}" data-tab="${k}">${icon(ic)}${l}</button>`).join('')}${money(S.money)}</div><div class="icols"><div class="ilist scroll">${ks.map((k, n) => { const pr = price(k, mode); return itemTile(k, `₽${pr}<small>have ${count(k)}</small>`, mode === 'buy' && pr > S.money, n); }).join('') || `<div class="empty">${icon('coin')}<p>Nothing to sell.</p></div>`}</div><div class="idetail"></div></div>`;
  }, async (i, a) => {
    if (refuseTrade(i, mode)) return;
    const S = G.S, pr = price(i, mode), max = mode === 'buy' ? Math.floor(S.money / pr) : count(i); if (max < 1) return toast('Not enough money.');
    const n = await choose('Clerk', `How many ${ITEMS[i].name}?`, [...[1, 5, 10].filter((q) => q <= max).map((q) => ({ label: `${q} for ₽${q * pr}`, value: q })), { label: 'Cancel', value: 0 }], { back: 0 });
    if (!n) return; const sg = mode === 'buy' ? 1 : -1; S.money -= sg * n * pr; give(i, sg * n); sfx('coin'); a.refresh(); G.refreshHud();
  }, {
    ico: 'coin', kicker: 'Welcome!', foot: [['Q R', 'Buy / Sell'], ['E', 'Select'], BACK],
    onFocus: (i, a) => { a.body.querySelector('.idetail').innerHTML = itemDetail(i, `<span class="have">In bag <b>×${count(i)}</b></span><button class="act" data-act="${i}">${mode === 'buy' ? 'Buy' : 'Sell'} · ₽${price(i, mode)}</button>`); },
    keys: (n, a) => { if (hit('KeyQ', 'KeyR', 'Tab')) { setMode(mode === 'buy' ? 'sell' : 'buy', a); return true; } },
    after: (a) => { if (a.wired) return; a.wired = true; a.body.addEventListener('click', (e) => { const t = e.target.closest('[data-tab]'); if (t) return setMode(t.dataset.tab, a); const b = e.target.closest('[data-act]'); if (b) a.body.querySelector(`[data-i="${b.dataset.act}"]`)?.click(); }); },
  });
}
const price = (k, mode) => (mode === 'buy' || ITEMS[k].sellOnly ? ITEMS[k].price : ITEMS[k].price / 2);

export const MENUS = { team: () => party(), bag: withReward(bag), dex: withGlitchDex(withRareDex(dex, HABITAT), DEXLIST, HABITAT), map, card, help, gfx: openGraphics };
