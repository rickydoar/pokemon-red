import './ending.css';
import { G } from '../../state.js';
import { clock, hit, held, input } from '../../core.js';
import { DEX, BADGES, MOVES, nameOf, typeColor } from '../../data.js';
import { sfx, music, currentMusic, hasMusic } from '../../audio.js';
import { el, esc, icon, types, monName, dexNo, pushUI, popUI, layer, hideDlg } from '../../ui.js';
import { loadCreatures } from '../../models.js';
import { POST } from '../../hd/shared.js';
import { badgeArt } from '../../hd/play/art.js';
import { thumb } from '../../hd/play/viewer.js';
import { hideReward } from '../../hd/play/celebrate.js';
import { tally } from '../../hd/explore/progress.js';
import { dexTotal } from '../../missingno/data.js';
import { openHall } from './hall.js';
import { creditsHtml, openTour, CREST } from './credits.js';

// The ending: Hall of Fame, credits over Kanto, and a closing summary.

const OK = ['Enter', 'Space', 'KeyE', 'NumpadEnter'], BACK = ['Escape', 'Backspace', 'KeyX'];
const SKIP_ICON = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5l8 7-8 7zM11 5l8 7-8 7zM19 5h2.5v14H19z" fill="currentColor"/></svg>';
const MAX_RECORDS = 50;

/** Appends this victory to G.S.hallOfFame, oldest first. */
export function recordTeam(S = G.S) {
  let list = Array.isArray(S.hallOfFame) ? S.hallOfFame : [];
  // An early placeholder stored the team itself.
  if (list.length && !list[0]?.team) list = [{ n: 1, name: S.name, time: 0, date: 0, team: list }];
  const rec = {
    n: (list[list.length - 1]?.n || list.length) + 1, name: S.name, time: Math.round(S.time || 0), date: Date.now(),
    team: S.party.map((m) => ({ uid: m.uid, id: m.id, name: nameOf(m), lv: m.lv, met: m.met || '', shiny: !!m.shiny, moves: (m.moves || []).map((x) => x.id) })),
  };
  list.push(rec);
  if (list.length > MAX_RECORDS) list.splice(1, list.length - MAX_RECORDS); // the first victory is always kept
  S.hallOfFame = list;
  return rec;
}

const playTime = (s) => { const m = Math.max(1, Math.floor((s || 0) / 60)); return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`; };
const metLine = (m) => (m.met ? `Met at ${esc(m.met)}` : 'Met somewhere in Kanto');
const portrait = (m) => `<span class="por" style="--c:${typeColor(DEX[m.id].types[0])}">${icon(DEX[m.id].types[0])}${thumb(m.id, m.shiny)}</span>`;
const hurried = () => !!(G.autoDialog || G.auto || clock.skip);

let running = null;
/** Plays the ending and resolves when the player is ready to go on. */
export async function playEnding() {
  if (!G.S) return null;
  if (running) return running;
  const rec = recordTeam(G.S);
  G.dirty = true;
  (G.log ||= []).push('Welcome to the Hall of Fame!');
  if (hurried() || G.noRender) return rec;
  running = show(rec).catch((e) => { console.error('ending', e); return rec; }).finally(() => { running = null; });
  return running;
}

async function show(rec) {
  const S = G.S, team = S.party.filter((m) => DEX[m.id]);
  const prev = { view: G.view, body: document.body.className, music: currentMusic(), fov: G.camera.fov, pos: G.camera.position.clone(), quat: G.camera.quaternion.clone() };
  const fadeL = layer('fade'), wasFaded = +fadeL.style.opacity > 0.5;
  hideDlg(); hideReward(true); layer('banner').innerHTML = '';

  const root = el(`<div class="hof-shade"></div><div class="hof-cut"></div><div class="hof-stage"></div><div class="hof-place"></div>
    <div class="hof-bar"><span class="hof-hint"></span><button class="hof-skip" data-a="skip">${SKIP_ICON}<span>Skip</span><kbd>Esc</kbd></button></div><div class="hof-veil"></div>`, 'hof');
  const $ = (s) => root.querySelector(s), stage = $('.hof-stage'), veil = $('.hof-veil'), cut = $('.hof-cut'), hint = $('.hof-hint'), place = $('.hof-place');
  let hall = null, tour = null, done;
  const finished = new Promise((r) => (done = r));

  // ---------- sequencing ----------
  let phase = 'load', t = 0, step = -1, trans = null, cover = 1, roll = null, rollY = 0, rollEnd = 0, rollH = 0, boost = false, ended = 0, over = false;
  const setCover = (v) => { cover = v; veil.style.opacity = v; };
  const go = (fn) => { if (!trans) trans = { fn, k: cover, out: true }; };
  const setPhase = (p) => { phase = p; t = 0; root.dataset.phase = p; boost = false; };

  const useView = (v) => { G.view = v; POST.reset(); v.update(0); };

  function startHall() {
    setPhase('hall'); step = -1;
    useView(hall.view); hall.intro(); sfx('badge');
    hint.innerHTML = '<kbd>Enter</kbd>Next';
    stage.innerHTML = `<div class="hof-title"><small>Pokémon League</small><h1>Hall of Fame</h1>${CREST}<p>${esc(S.name)} and friends, remembered forever</p></div>`;
  }
  function nextMember() {
    step++; t = 0;
    if (step < team.length) {
      const m = team[step], d = DEX[m.id];
      hall.present(step);
      root.style.setProperty('--c', typeColor(d.types[0]));
      const moves = (m.moves || []).filter((x) => MOVES[x.id]).map((x) => `<span style="--c:${typeColor(MOVES[x.id].type)}">${icon(MOVES[x.id].type)}${esc(MOVES[x.id].name)}</span>`).join('');
      stage.innerHTML = `<div class="hof-card"><small>Hall of Fame · ${step + 1} of ${team.length}</small><span class="hof-no">${dexNo(m.id)}${m.nick && m.nick !== d.name ? ' · ' + esc(d.name) : ''}</span>
        <h1 style="--len:${Math.max(7, nameOf(m).length)}">${monName(m)}</h1>${CREST}<div class="hof-types">${types(d.types)}</div>
        <div class="hof-facts"><div class="hof-lv"><small>Level</small><b>${m.lv}</b></div><div class="hof-met">${icon('pin')}<span>${metLine(m)}</span></div></div>
        <div class="hof-moves">${moves}</div></div>
        <div class="hof-dots">${team.map((_, i) => `<i class="${i < step ? 'done' : i === step ? 'now' : ''}"></i>`).join('')}</div>`;
    } else if (step === team.length) {
      hall.group(true); root.style.removeProperty('--c');
      stage.innerHTML = `<div class="hof-champ"><small>League Champion${rec.n > 1 ? ` · Victory No. ${rec.n}` : ''}</small><h1>${esc(S.name)}</h1>${CREST}<p>Congratulations! Your team enters the Hall of Fame.</p></div>`;
    } else go(startCredits);
  }

  function startCredits() {
    setPhase('credits'); ended = 0; root.style.removeProperty('--c');
    hint.innerHTML = '<kbd>Enter</kbd>Hold to speed up';
    tour = null;
    try { tour = openTour(G, (k, name) => { cut.style.opacity = k; if (place.textContent !== name) place.textContent = name; }); } catch (e) { console.error('credits tour', e); }
    if (tour) useView(tour.view); else { place.textContent = ''; hall.group(false); }
    stage.innerHTML = `<div class="hof-roll">${creditsHtml(S, team)}</div>`;
    roll = stage.firstChild; measure(); rollY = rollH * 0.85; placeRoll();
  }
  function measure() {
    rollH = root.clientHeight || innerHeight;
    const last = roll.lastElementChild;
    rollEnd = -(roll.offsetHeight - last.offsetHeight / 2) + rollH / 2;
  }
  const placeRoll = () => { roll.style.transform = `translate3d(0,${rollY.toFixed(1)}px,0)`; };

  function startSummary() {
    setPhase('summary');
    tour?.dispose(); tour = null; cut.style.opacity = 0; place.textContent = ''; roll = null;
    if (G.view !== hall.view) useView(hall.view);
    hall.group(false);
    const caught = Object.values(S.dex).filter((v) => v === 2).length, seen = Object.keys(S.dex).length;
    let ex = null; try { ex = tally(); } catch (e) { /* optional */ }
    const stats = [['rotate', 'Play time', playTime(S.time)], ['fight', 'Battles won', S.stats?.wins || 0], ['dex', 'Pokédex', `${caught} / ${dexTotal(DEX, S.dex)}`], ['ball', 'Species seen', seen],
      ...(ex?.secrets?.[1] ? [['star', 'Secrets found', `${ex.secrets[0]} / ${ex.secrets[1]}`]] : []), ...(ex?.finds?.[1] ? [['bag', 'Hidden items', `${ex.finds[0]} / ${ex.finds[1]}`]] : [])];
    stage.innerHTML = `<div class="hof-sum"><div class="hof-panel">
      <header><small>${rec.n > 1 ? `Hall of Fame · Victory No. ${rec.n}` : 'Journey complete'}</small><h1>Champion ${esc(S.name)}</h1>${CREST}</header>
      <div class="hof-scroll scroll">
        <div class="hof-badges">${BADGES.map(([k, n, c]) => `<i class="${S.badges.includes(k) ? 'has' : ''}" style="--c:${c}" title="${esc(n)}">${badgeArt(k)}</i>`).join('')}</div>
        <div class="hof-team">${team.map((m, i) => `<div style="--n:${i}">${portrait(m)}<b>${monName(m)}</b><span>Lv ${m.lv}</span><small>${m.met ? esc(m.met) : 'Kanto'}</small></div>`).join('')}</div>
        <dl class="hof-stats">${stats.map(([ic, l, v], i) => `<div style="--n:${i}">${icon(ic)}<dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl>
      </div>
      <footer><p>Kanto is still out there. Your adventure goes on.</p><button class="act focus" data-a="done">Keep exploring</button></footer>
    </div></div>`;
    sfx('save');
  }

  const finish = () => { if (over) return; over = true; sfx('select'); go(() => done()); };
  const advance = () => {
    if (trans || over) return;
    if (phase === 'hall' && t > 0.5) { sfx('blip'); nextMember(); }
    else if (phase === 'credits' && ended > 0.5) go(startSummary);
    else if (phase === 'summary' && t > 0.6) finish();
  };
  const skip = () => {
    if (over || phase === 'load' || phase === 'summary') return;
    sfx('back');
    if (trans) { if (!trans.out) trans = null; else { trans.fn = startSummary; return; } }
    go(startSummary);
  };

  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'skip') return skip();
    if (a === 'done') return finish();
    if (phase === 'hall' || (phase === 'credits' && ended > 0)) advance();
  });
  stage.addEventListener('pointerdown', () => { if (phase === 'credits') boost = true; });
  const release = () => { boost = false; };
  addEventListener('pointerup', release); addEventListener('pointercancel', release);
  const onResize = () => { if (roll) measure(); };
  addEventListener('resize', onResize);

  const h = {
    el: root, title: 'Hall of Fame', ending: true, onBack: skip,
    // Lets tap-anywhere handling and test drivers move the show along.
    get advance() { return phase === 'summary' ? undefined : advance; },
    tick(dt) {
      if (hurried()) { over = true; done(); return; }
      if (!root.isConnected) { over = true; done(); return; }
      if (trans) {
        if (trans.out) {
          trans.k = Math.min(1, trans.k + dt / 0.4); setCover(trans.k);
          if (trans.k >= 1) {
            trans.out = false;
            try { trans.fn(); } catch (e) { console.error('ending', e); over = true; done(); }
          }
        } else { trans.k = Math.max(0, trans.k - dt / 0.6); setCover(trans.k); if (trans.k <= 0) trans = null; }
        return;
      }
      t += dt;
      if (hit(...BACK)) { if (phase === 'summary') { if (t > 0.6) finish(); } else skip(); return; }
      if (phase === 'hall') {
        if (hit(...OK, 'ArrowRight', 'KeyD')) advance();
        else if (t > (step < 0 ? 3.4 : step < team.length ? 4.6 : 5.5)) nextMember();
      } else if (phase === 'credits') {
        if (rollY > rollEnd) {
          const fast = boost || held(...OK, 'ArrowDown', 'KeyS');
          rollY = Math.max(rollEnd, rollY - dt * Math.max(48, rollH * 0.085, roll.offsetHeight / 70) * (fast ? 5 : 1));
          placeRoll();
          if (rollY <= rollEnd) hint.innerHTML = '<kbd>Enter</kbd>Continue';
        } else {
          ended += dt;
          if (hit(...OK)) advance(); else if (ended > 4) go(startSummary);
        }
      } else if (phase === 'summary') {
        const sc = stage.querySelector('.hof-scroll'), dy = (held('ArrowDown', 'KeyS') ? 1 : 0) - (held('ArrowUp', 'KeyW') ? 1 : 0);
        if (sc && dy) sc.scrollTop += dy * 600 * dt;
        if (hit(...OK)) advance();
      }
    },
  };

  try {
    setCover(1); setPhase('load'); pushUI(h);
    // The story may call this behind its own fade; the veil covers the screen either way.
    if (wasFaded) { fadeL.style.transitionDuration = '0ms'; fadeL.style.opacity = 0; }
    document.body.className = document.body.classList.contains('nohud') ? 'cinematic nohud' : 'cinematic';
    music(hasMusic('halloffame') ? 'halloffame' : 'win');
    await Promise.race([loadCreatures(team.map((m) => m.id)), new Promise((r) => setTimeout(r, 8000))]);
    if (!over) {
      hall = openHall(G, team);
      startHall(); hall.compile();
      trans = { fn: null, k: 1, out: false };
    }
    await finished;
  } finally {
    over = true;
    removeEventListener('pointerup', release); removeEventListener('pointercancel', release); removeEventListener('resize', onResize);
    tour?.dispose(); hall?.dispose();
    G.view = prev.view; POST.reset();
    G.camera.clearViewOffset(); G.camera.fov = prev.fov; G.camera.position.copy(prev.pos); G.camera.quaternion.copy(prev.quat); G.camera.updateProjectionMatrix();
    document.body.className = prev.body;
    fadeL.style.transitionDuration = '0ms'; fadeL.style.opacity = 1;
    if (!wasFaded) { void fadeL.offsetWidth; fadeL.style.transitionDuration = '600ms'; fadeL.style.opacity = 0; }
    popUI(h); input.pressed.clear();
    const home = G.area?.camp && G.campaign?.music?.(G.area);
    music(home || (prev.music === 'win' ? 'town' : prev.music));
  }
  return rec;
}
