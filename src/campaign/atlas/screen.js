import './atlas.css';
import { G } from '../../state.js';
import { DEX, nameOf, typeColor } from '../../data.js';
import { modal, esc, fmt, icon, toast, topUI } from '../../ui.js';
import { hit, clock } from '../../core.js';
import { sfx, cry } from '../../audio.js';
import { mapTally, mapLegend } from '../../hd/explore/ui.js';
import { MOBILE } from '../../mobile/device.js';
import { AREAS } from '../registry.js';
import { held } from '../route.js';
import { AtlasView } from './view.js';
import { places, placeOf, visited, zoneVisited, barrier, wildOf, tallyOf, badgeOf, travelSpots, doorOf, secretWay } from './places.js';
import { sketchOf } from './area.js';

// The map screen: the region, a local view, an inspector and fast travel.

const STAR = '<svg class="xs-star" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 1.5l2.6 7.9 7.9 2.6-7.9 2.6-2.6 7.9-2.6-7.9L1.5 12l7.9-2.6z"/></svg>';
const LEAF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.5 3.5C10 3 4 8 4.5 15.2c.1 1.2.4 2.2.8 3.1L3 20.6 4.4 22l2.3-2.3c.9.4 1.9.7 3.1.8C17 21 21 14 20.5 3.5zM8 17.4c1.6-3.6 4.2-6.6 7.6-8.9-2.6 2.8-4.6 5.9-6.2 9.6z" fill-rule="evenodd"/></svg>';
const LOCK = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M7 10V7a5 5 0 0 1 10 0v3h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zm2.5 0h5V7a2.5 2.5 0 0 0-5 0z"/></svg>';
const KIND = { town: 'Town', route: 'Route', dungeon: 'Dungeon' };
const LOCAL = { zone: 'Area', exit: 'Exit', door: 'Building', secret: 'Secret', spot: 'Landmark', pad: 'Warp pad', block: 'Obstacle' };

const tint = (id) => { try { return typeColor(DEX[id].types[0]); } catch { return '#a8a8a8'; } };
const flier = () => { const P = G.S.party || []; return P.find((m) => m.hp > 0 && DEX[m.id]?.types.includes('flying')) || P.find((m) => DEX[m.id]?.types.includes('flying')) || P.find((m) => m.hp > 0) || P[0]; };

function wildList(title, enc, ico) {
  if (!enc.length) return '';
  const D = G.S.dex, lo = Math.min(...enc.map((e) => e[1])), hi = Math.max(...enc.map((e) => e[2]));
  const met = enc.filter(([id]) => D[id]), rest = enc.length - met.length;
  const chips = met.map(([id]) => `<span style="--c:${tint(id)}">${icon(DEX[id].types[0])}${esc(DEX[id].name)}${D[id] === 2 ? '<i class="own"></i>' : ''}</span>`).join('')
    + (rest > 3 ? `<span class="dim">??? × ${rest}</span>` : '<span class="dim">???</span>'.repeat(rest));
  return `<h4>${ico ? icon(ico) : ''}${title} <small>Lv ${lo === hi ? lo : `${lo}–${hi}`}</small></h4><div class="hab">${chips}</div>`;
}
function tallyBlock(t) {
  const [s, so] = t.secrets, [f, fo] = t.finds;
  if (!so && !fo) return '';
  const cell = (ico, label, n, of, cls) => (of ? `<div class="ka-t ${cls}${n >= of ? ' done' : ''}">${ico}<span>${label}</span><b>${n}<small> / ${of}</small></b><i><em style="width:${(n / of) * 100}%"></em></i></div>` : '');
  const names = t.list.map((p) => `<span>${STAR}${esc(p.name || 'Hidden Path')}</span>`).join('') + '';
  return `<h4>Exploration</h4><div class="ka-tally">${cell(STAR, 'Secrets', s, so, 'sec')}${cell(LEAF, 'Hidden items', f, fo, 'fnd')}</div>${names ? `<div class="hab xzone">${names}</div>` : ''}`;
}

/** The area the local view opens on. Small rooms show the country outside their door. */
function localArea() {
  const A = G.area, D = A.camp;
  if (!D) return A.out && G.areas.world ? G.areas.world : A;
  const b = D.box, small = (b[2] - b[0]) * (b[3] - b[1]) < 500;
  if ((D.standard || (D.kind === 'room' && small && !/gym|dojo|e4_/.test(D.id))) && AREAS[D.parent]?.land) return sketchOf(D.parent);
  return A;
}

export async function openAtlas() {
  const o = G.objective || { t: '' }, A = G.area, fly = held('hm_fly');
  const here = placeOf(A.id, G.player.x, G.player.z);
  const TP = travelSpots().map((c) => ({ ...c, to: c.id }));
  const verb = fly ? 'Fly' : 'Travel', ico = fly ? 'flying' : 'heal';
  const all = places().filter((p) => !secretWay(p)), seenN = all.filter(visited).length;
  const home = localArea(), homeName = home.id === 'world' ? 'Nearby' : home === A ? (A.camp?.floor ? `${A.camp.name} ${A.camp.floor.floor}` : A.camp?.name || A.name || here.name) : home.camp.name;

  let mv, body, root, info, api, sel = here, zone = null, inList = false, leaving = false;
  const spotOf = (p) => TP.find((c) => c.place === p);
  const canGo = (c) => c && c.id !== A.id;

  const goBtn = (c) => (canGo(c) ? `<button class="act ka-go" data-ka="go" data-to="${c.id}">${icon(ico)}${verb} to ${c.place === here ? 'the Pokémon Center' : esc(c.name)}</button>` : '');
  const chip = (attr, label, cls = '', lead = '') => `<button class="ka-chip ${cls}" ${attr}>${lead}${esc(label)}</button>`;

  function placeInfo(p) {
    const known = visited(p), why = barrier(p), b = badgeOf(p), c = spotOf(p);
    const z = zone && p.zones.includes(zone) ? zone : null;
    const status = p === here ? '<em class="ka-st here">You are here</em>' : known ? '<em class="ka-st ok">Visited</em>' : '<em class="ka-st no">Unexplored</em>';
    let h = `<div class="ka-kick"><span class="no">${KIND[p.kind]}</span>${status}</div><h3>${esc(p.name)}</h3>${p.sub ? `<p class="sub">${esc(p.sub)}</p>` : ''}`;
    const acts = (p === here ? '' : goBtn(c)) + (p === here && mv?.mode === 'region' ? `<button class="act quiet ka-go" data-ka="local">${icon('target')}View area</button>` : '');
    if (acts) h += `<div class="ka-acts">${acts}</div>`;
    if (why) h += `<p class="ka-lock">${LOCK}<span>${esc(why)}</span></p>`;
    const facts = [];
    if (b) facts.push(`<span class="${b.won ? 'won' : ''}" style="--c:${b.color}">${icon('medal')}${b.won ? esc(b.name) : 'Gym · ' + esc(b.name)}</span>`);
    if (p.centers.length) facts.push(`<span class="${c ? 'won' : ''}" style="--c:#ef4b3f">${icon('heal')}${c ? 'Pokémon Center' : 'Center not reached'}</span>`);
    const mart = p.rooms.find((r) => r.kind === 'mart'); if (mart) facts.push(`<span style="--c:#5a9af0">${icon('bag')}${esc(mart.name)}</span>`);
    if (facts.length) h += `<div class="ka-facts">${facts.join('')}</div>`;

    const wild = wildOf(p, z);
    if (p.zones.length > 1) {
      const n = p.zones.filter((q) => zoneVisited(p, q)).length;
      h += `<h4>${p.kind === 'dungeon' && new Set(p.zones.map((q) => q.area)).size > 1 ? 'Floors' : 'Areas'} <small>${n} / ${p.zones.length} visited</small></h4><div class="ka-chips">${chip('data-zone=""', 'All', z ? '' : 'on')}${p.zones.map((q, i) => chip(`data-zone="${i}"`, q.name, `${q === z ? 'on' : ''} ${zoneVisited(p, q) ? 'seen' : 'unseen'}`, '<i></i>')).join('')}</div>`;
      if (z?.sub && z.sub !== p.sub) h += `<p class="ka-note">${esc(z.sub)}</p>`;
    } else if (p.zones.length === 1 && p.zones[0].name !== p.name) h += `<h4>Areas</h4><div class="ka-chips"><span class="ka-chip ${known ? 'seen' : 'unseen'}"><i></i>${esc(p.zones[0].name)}</span></div>`;
    const inner = (p.inner || []).filter((q) => all.includes(q));
    if (inner.length) h += `<h4>Inside</h4><div class="ka-chips">${inner.map((q) => chip(`data-place="${q.id}"`, q.name, `cave ${visited(q) ? 'seen' : 'unseen'}`, '<i></i>')).join('')}</div>`;
    if (p.host) h += `<div class="ka-chips ka-up">${chip(`data-place="${p.host.id}"`, p.host.name, '', icon('back'))}</div>`;
    h += tallyBlock(tallyOf(p, z));
    h += wildList('Wild Pokémon', wild.land) + wildList('On the water', wild.water, 'water');
    if (!wild.land.length && !wild.water.length) h += '<h4>Wild Pokémon</h4><p class="ka-note dim">None to be found here.</p>';
    const rooms = p.rooms.filter((r) => r.kind !== 'mart' && !(r.kind === 'gym' && b));
    if (rooms.length && known) h += `<h4>Buildings</h4><div class="hab">${rooms.map((r) => `<span>${icon('pin')}${esc(r.name)}</span>`).join('')}</div>`;
    return h;
  }

  function localInfo(it) {
    let h = `<div class="ka-kick"><span class="no">${LOCAL[it.type]}</span>${it.shut ? '<em class="ka-st no">Closed</em>' : ''}</div><h3>${esc(it.name)}</h3>`;
    if (it.sub) h += `<p class="sub">${esc(it.sub)}</p>`;
    if (it.type === 'zone' && it.zone) {
      const w = wildOf(it.place, it.zone);
      h += tallyBlock(tallyOf(it.place, it.zone)) + wildList('Wild Pokémon', w.land) + wildList('On the water', w.water, 'water');
    } else if ((it.type === 'exit' || it.type === 'door') && it.place && it.place !== mv.local.place) {
      const why = barrier(it.place);
      h += `<p class="ka-note">Leads to ${esc(it.place.name)}${visited(it.place) ? '' : ', which you have not explored'}.</p>`;
      if (why) h += `<p class="ka-lock">${LOCK}<span>${esc(why)}</span></p>`;
      h += `<div class="ka-acts"><button class="act quiet ka-go" data-ka="show" data-place="${it.place.id}">${icon('map')}Show on the region map</button></div>`;
    } else if (it.type === 'door' && it.to === A.id) h += '<p class="ka-note">You are inside.</p>';
    return h;
  }

  let shown = '';
  const render = (it = sel) => {
    const html = it?.local ? localInfo(it) : placeInfo(it || here);
    if (html === shown) return;
    shown = html; info.innerHTML = html; info.scrollTop = 0;
    if (MOBILE) info.parentElement.scrollTop = 0;
  };
  const clearList = () => { for (const b of body.querySelectorAll('.mtravel .focus')) b.classList.remove('focus'); };
  const select = (it, { pan = false } = {}) => {
    if (it !== sel) zone = null;
    sel = it || (mv.local ? mv.local.place : here);
    mv.sel = sel.local || !mv.local ? sel : null;
    const c = !sel.local && spotOf(sel); mv.focus = c ? c.id : null;
    if (pan && mv.sel) mv.reveal(sel.x, sel.z);
    render();
  };
  const setList = (on) => {
    inList = on && TP.length > 0;
    body.classList.toggle('ka-inlist', inList);
    if (!inList) return clearList();
    const h = topUI(), c = !sel.local && spotOf(sel);
    if (c) h.i = Math.max(0, h.btns().findIndex((b) => b.dataset.i === c.id));
    h.refresh();
  };

  const legend = () => (mv.local
    ? `<span><i class="lg-me"></i>You</span><span><i class="lg-o"></i>Objective</span><span><i class="ka-lg exit"></i>Exit</span><span><i class="ka-lg foe"></i>Trainer</span><span><i class="ka-lg item"></i>Item</span>${mapLegend()}`
    : `<span><i class="lg-me"></i>You</span><span><i class="lg-o"></i>Objective</span><span>${fly ? icon('flying', 'ka-lgi') : '<i class="own"></i>'}${fly ? 'Fly' : 'Fast travel'}</span><span><i class="ka-lg cave"></i>Dungeon</span><span><i class="ka-lg no"></i>Unexplored</span>`);

  const setMode = (mode) => {
    if (mv.mode === mode) return;
    sfx('blip'); mv.setMode(mode, home); zone = null; sel = null;
    for (const b of root.querySelectorAll('[data-mode]')) { b.classList.toggle('on', b.dataset.mode === mode); b.setAttribute('aria-selected', b.dataset.mode === mode); }
    body.querySelector('.legend').innerHTML = legend();
    body.dataset.mode = mode;
    setList(false); select(mode === 'local' ? mv.local.place : here);
  };
  const findMe = () => {
    setList(false);
    if (mv.local) { const p = mv.meLocal(); mv.center(p.x, p.z, Math.max(mv.tz, 1.6)); select(mv.local.place); }
    else { mv.center(mv.me.x, mv.me.z); select(here); }
  };
  const findGoal = () => {
    if (!mv.goal) return;
    sfx('blip'); setList(false);
    if (mv.local && o.area !== mv.local.A.id) setMode('region');
    if (mv.local) mv.center(o.x, o.z, Math.max(mv.tz, 1.6)); else { mv.center(mv.goal.x, mv.goal.z); select(mv.goalPlace); }
  };

  const travel = (id) => {
    const c = TP.find((q) => q.id === id); if (!c || leaving) return;
    leaving = true;
    if (!fly || clock.skip || G.noRender || c.place === here) return api.close(id);
    setMode('region'); mv.home(); mv.sel = mv.hover = null; mv.focus = id;
    root.classList.add('ka-flying');
    const m = flier(); if (m && DEX[m.id]) cry(DEX[m.id].no);
    sfx('whoosh');
    mv.flight = { to: c, t: 0, dur: 1.1, done: () => api.close(id) };
  };
  const primary = () => {
    if (mv.local) {
      if (sel.local && sel.place && sel.place !== mv.local.place && (sel.type === 'exit' || sel.type === 'door')) { const p = sel.place; setMode('region'); select(p); mv.center(p.x, p.z); }
      else if (sel.local) mv.center(sel.x, sel.z, Math.max(mv.tz, 2));
      return;
    }
    const c = spotOf(sel);
    if (canGo(c) && sel !== here) { sfx('select'); travel(c.id); }
    else if (sel === here) setMode('local');
    else { sfx('blip'); mv.center(sel.x, sel.z, mv.tz > 2 ? 1 : 2.6); if (mv.tz === 1) mv.home(); }
  };

  const list = TP.map((c, n) => `<button data-i="${c.id}" class="mcmd" style="--c:${fly ? '#4a9ae8' : '#ec4a3c'};--n:${Math.min(n, 10)}"><span>${icon(ico)}</span>${esc(c.name)}</button>`).join('');
  const go = await modal('Map of Kanto', `screen mapm kmap${fly ? ' ka-fly' : ''}`, () => `<div class="mcols"><div class="mapbox"><canvas class="bigmap" aria-label="Map of Kanto"></canvas><div class="mzoom"><button data-z="in" aria-label="Zoom in">${icon('plus')}</button><button data-z="out" aria-label="Zoom out">${icon('minus')}</button><button data-z="me" aria-label="Find me">${icon('target')}</button></div><div class="legend"></div></div>
    <div class="mside"><div class="minfo scroll"></div><button class="mobj" data-ka="goal">${icon('diamond')}<div><small>Objective</small><b>${esc(fmt(o.t || ''))}</b>${o.side ? `<span>${esc(fmt(o.side))}</span>` : ''}</div></button>
    <h4 class="ka-th">${icon(ico)}${fly ? 'Fly' : 'Fast travel'}<small>${TP.length ? `<kbd>Tab</kbd>${TP.length} ${TP.length === 1 ? 'Center' : 'Centers'}` : ''}</small></h4>
    <div class="mtravel scroll">${list || '<p class="dim">Visit a Pokémon Center to unlock fast travel.</p>'}</div></div></div>`,
  (i) => travel(i), {
    ico: fly ? 'flying' : 'map', kicker: `Region · ${seenN} / ${all.length} explored`,
    foot: [['WASD', 'Browse'], ['E', 'Select'], ['Tab', fly ? 'Fly list' : 'Travel list'], ['V', 'Area view'], ['Q R', 'Zoom'], ['C', 'Find me'], ['Esc', 'Back']],
    onFocus: (i) => {
      if (!mv) return;
      const c = TP.find((q) => q.id === i);
      if (!c) { mv.focus = null; return; }
      if (mv.local) { const keep = inList; setMode('region'); inList = keep; body.classList.toggle('ka-inlist', keep); }
      select(c.place, { pan: true });
    },
    keys: (n, a) => {
      if (leaving) return true;
      if (hit('KeyM')) { a.close(); return true; }
      if (hit('Equal', 'NumpadAdd', 'KeyR')) { mv.zoomBy(1.4); return true; }
      if (hit('Minus', 'NumpadSubtract', 'KeyQ')) { mv.zoomBy(1 / 1.4); return true; }
      if (hit('KeyC')) { findMe(); return true; }
      if (hit('KeyO')) { findGoal(); return true; }
      if (hit('KeyV', 'KeyL')) { setMode(mv.local ? 'region' : 'local'); return true; }
      if (hit('Tab')) { sfx('blip'); setList(!inList); return true; }
      if (hit('PageDown')) { info.scrollBy({ top: info.clientHeight * 0.7, behavior: 'smooth' }); return true; }
      if (hit('PageUp')) { info.scrollBy({ top: -info.clientHeight * 0.7, behavior: 'smooth' }); return true; }
      if (hit('KeyZ') && !sel.local && sel.zones.length > 1) { const i = sel.zones.indexOf(zone) + 1; zone = sel.zones[i] || null; sfx('blip'); render(); return true; }
      if (inList) { if (hit('Escape', 'Backspace', 'KeyX')) { sfx('back'); setList(false); return true; } return false; }
      const d = hit('ArrowUp', 'KeyW') ? [0, -1] : hit('ArrowDown', 'KeyS') ? [0, 1] : hit('ArrowLeft', 'KeyA') ? [-1, 0] : hit('ArrowRight', 'KeyD') ? [1, 0] : null;
      if (d) {
        let next = mv.step(mv.sel || (mv.local ? mv.meLocal() : sel), d[0], d[1]);
        if (!next && mv.local && !mv.sel) next = mv.local.items[0];
        if (next) { sfx('blip'); mv.hover = null; select(next, { pan: true }); }
        return true;
      }
      if (hit('Enter', 'Space', 'KeyE', 'NumpadEnter')) { primary(); return true; }
      if (mv.local && hit('Backspace', 'KeyX')) { setMode('region'); return true; }
      return false;
    },
    tick: (dt) => mv.draw(dt),
    after: (a) => {
      api = a; body = a.body; root = a.ov; info = body.querySelector('.minfo'); body.dataset.mode = 'region';
      // the view switch and the overall tally sit in the header, clear of the map
      root.querySelector('header .close').insertAdjacentHTML('beforebegin', `<div class="ka-head"><div class="ka-tabs" role="tablist"><button data-mode="region" class="on" role="tab" aria-selected="true">${icon('map')}Kanto</button><button data-mode="local" role="tab" aria-selected="false">${icon('pin')}<span>${esc(homeName)}</span></button></div>${mapTally()}</div>`);
      mv = new AtlasView(body.querySelector('canvas'), {
        travel: TP, fly,
        onHover: (it) => { if (!leaving) render(it || sel); },
        onPick: (it, x, z, touch) => {
          if (leaving) return;
          setList(false);
          if (!it) { select(null); return; }
          const c = !it.local && spotOf(it);
          if (!touch && it === sel && canGo(c) && Math.hypot(c.x - x, c.z - z) < 16 * mv.unit) { sfx('select'); travel(c.id); return; }
          if (!touch && it === sel && !it.local && mv.tz < 2) mv.center(it.x, it.z);
          sfx('blip'); select(it);
        },
      });
      mv.meLocal = () => {
        const L = mv.local; if (L.live) return G.player;
        return L.items.find((q) => q.to === A.id) || { x: (L.box[0] + L.box[2]) / 2, z: (L.box[1] + L.box[3]) / 2 };
      };
      body.querySelector('.legend').innerHTML = legend();
      clearList(); select(here);
      root.addEventListener('click', (e) => {
        if (leaving) return;
        const b = e.target.closest('button'); if (!b || b.dataset.i || b.classList.contains('close')) return;
        b.blur();
        const d = b.dataset;
        if (d.z === 'in') mv.zoomBy(1.5); else if (d.z === 'out') mv.zoomBy(1 / 1.5); else if (d.z === 'me') findMe();
        else if (d.mode) setMode(d.mode);
        else if (d.ka === 'go') { sfx('select'); travel(d.to); }
        else if (d.ka === 'local') setMode('local');
        else if (d.ka === 'goal') findGoal();
        else if (d.zone !== undefined) { zone = d.zone === '' ? null : sel.zones[+d.zone]; sfx('blip'); const y = info.scrollTop, y2 = info.parentElement.scrollTop; render(); info.scrollTop = y; info.parentElement.scrollTop = y2; }
        else if (d.place) { const p = all.find((q) => q.id === d.place); if (!p) return; if (mv.local) setMode('region'); else sfx('blip'); select(p); mv.center(p.x, p.z); }
      });
      // hovering a destination previews it; moving off returns to the selection
      body.querySelector('.mtravel').addEventListener('mouseleave', () => { if (!inList && !MOBILE) { clearList(); select(sel); } });
      mv.draw(0);
    },
  });

  const c = go && TP.find((q) => q.id === go);
  if (!c) return;
  if (!fly) return G.warp(c.id);
  const m = flier(), d = doorOf(c);
  if (m && !G.autoDialog) toast(`${nameOf(m)} used Fly!`);
  if (d) { G.exitCam = true; await G.warp(d.area, d.x, d.z, d.yaw); G.S.respawn = c.id; }
  else await G.warp(c.id);
}
