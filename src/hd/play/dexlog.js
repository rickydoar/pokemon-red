import './dexlog.css';
import { G } from '../../state.js';
import { DEX, typeColor, nameOf } from '../../data.js';
import { clock, hit, clamp, ease } from '../../core.js';
import { sfx, addSfx } from '../../audio.js';
import { el, esc, icon, types, dexNo, pushUI, popUI, topUI, uiAfter, layer } from '../../ui.js';
import { rareTag } from '../../rare/battle.js';
import { viewer } from './viewer.js';
import { hideReward } from './celebrate.js';
import { dexTotal } from '../../missingno/data.js';

// The Pokédex entry that plays when a species is registered for the first time.

const KEYS = ['Enter', 'NumpadEnter', 'Space', 'KeyE', 'Escape', 'Backspace', 'KeyX'];
// Seconds before input counts, so a press meant for the message before it is ignored.
const GRACE = 0.35;
const SCAN = [0.25, 1.05], TYPE = [0.8, 1.7], DONE = 1.8;
const span = (t, [a, b]) => clamp((t - a) / (b - a), 0, 1);

addSfx('dexscan', ({ tone, hiss, now }) => {
  hiss(0.8, { f: 900, to: 4200, q: 3, vol: 0.12, att: 0.1 });
  for (let i = 0; i < 10; i++) tone(900 + ((i * 7) % 5) * 180 + i * 40, 0.05, { type: 'triangle', vol: 0.08, at: now + i * 0.09 });
});
addSfx('dexdone', ({ tone, hz, now }) => {
  [79, 84, 88, 91].forEach((n, i) => tone(hz(n), i === 3 ? 0.6 : 0.16, { type: 'triangle', vol: 0.16, at: now + i * 0.08 }));
  tone(hz(72), 0.7, { type: 'sine', vol: 0.14, at: now + 0.24 });
});

// Nobody is there to dismiss it.
const unattended = () => !!(G.auto || G.autoDialog || G.autoBattle || clock.skip || G.trailer || G.battle?.scripted || Array.isArray(G.battleScript) || document.body.classList.contains('nohud'));

/**
 * Shows the entry of `m`, or of the species addMon() last registered. Resolves true once the player
 * dismisses it, and false at once when there is nothing to show or nobody watching.
 */
export async function logDex(m) {
  m ||= G.fresh; G.fresh = null;
  const d = m && DEX[m.id];
  if (!d || !G.S?.flags.dex || unattended()) return false;

  const total = dexTotal(DEX, G.S.dex), got = Object.values(G.S.dex).filter((v) => v === 2).length;
  const text = d.dex || '', line = `${nameOf(m)}'s data was added to the Pokédex.`;
  (G.log ||= []).push(line);
  hideReward(); layer('banner').innerHTML = '';
  document.querySelectorAll('#ui > .dexlog').forEach((e) => e.remove());
  const B = G.battle;
  B?.msgEl?.classList.remove('on');
  B?.hud?.querySelector('.bcer.gotcha')?.classList.add('out');

  const ov = el(`<div class="dl-dev" role="dialog" aria-label="${esc(line)}">
    <div class="dl-top"><span class="dl-lens"></span><span class="dl-leds"><i></i><i></i><i></i></span><span class="dl-brand">Pokédex</span><span class="dl-status"><span class="dl-busy">Recording new entry…</span><span class="dl-ok">${icon('star')}New entry registered</span></span></div>
    <div class="dl-screen">
      <div class="dl-bar"><i></i></div>
      <div class="dl-view"><span class="dl-ghost">${String(d.no).padStart(3, '0')}</span><div class="stage"><span class="spin"></span></div><span class="dl-scan"></span><span class="dl-frame"></span></div>
      <div class="dl-info">
        <div class="dl-id"><span class="dl-no">${dexNo(m.id)}</span><span class="dl-stamp"><i class="own"></i>Registered</span></div>
        <h2>${esc(d.name)}</h2>
        <div class="dl-types">${types(d.types)}${rareTag(m.id)}</div>
        <p class="dl-text"><span></span><span class="dl-rest"></span></p>
        ${m.met ? `<div class="dl-met">${icon('pin')}Met at ${esc(m.met)}</div>` : ''}
        <div class="dl-foot">
          <div class="dl-count"><span><b>${Math.max(0, got - 1)}</b> / ${total} caught</span><div class="dl-meter"><i></i></div></div>
          <button type="button" class="act"><kbd>E</kbd>Continue</button>
        </div>
      </div>
    </div></div>`, 'dexlog');
  ov.style.setProperty('--c', typeColor(d.types[0]));
  const $ = (s) => ov.querySelector(s);
  const bar = $('.dl-bar i'), view = $('.dl-view'), stage = $('.stage'), [head, rest] = ov.querySelectorAll('.dl-text span'), meter = $('.dl-meter i');
  const fill = (n) => (meter.style.width = `${Math.max(1.5, (n / total) * 100)}%`);
  fill(got - 1); rest.textContent = text;

  let V = null;
  try {
    V = viewer();
    V.key = ''; // replay the entrance even when this species was shown last
    V.show(stage, m.id, { shiny: m.shiny });
  } catch (e) { console.error('dexlog', e); }
  sfx('dexscan');

  return new Promise((res) => {
    let t = 0, shown = 0, greeted = false, done = false, closed = false;
    const close = () => {
      if (closed) return;
      closed = true; h.el = null; popUI(h);
      if (B) B.clicked = false;
      ov.classList.add('out'); uiAfter(0.2, () => ov.remove());
      res(true);
    };
    const dismiss = () => { if (closed || t < GRACE || topUI() !== h) return; sfx('select'); close(); };
    const h = {
      el: ov, text: line, dexlog: m.id, battleMsg: B ? 1 : 0,
      // The touch shell calls this from a real tap; scripts that call it directly are never held back.
      advance() { if (window.event?.isTrusted) dismiss(); else close(); },
      tick(dt) {
        if (unattended()) return close();
        t += dt;
        if (!done) {
          bar.style.transform = `scaleX(${span(t, [0.1, DONE])})`;
          view.style.setProperty('--scan', ease.io(span(t, SCAN)));
          const n = Math.floor(span(t, TYPE) * text.length);
          if (n !== shown) { shown = n; head.textContent = text.slice(0, n); rest.textContent = text.slice(n); }
          if (!greeted && t >= SCAN[1] && V?.c) { greeted = true; V.poke(); }
          if (t >= DONE) { done = true; ov.classList.add('done'); $('.dl-count b').textContent = got; fill(got); sfx('dexdone'); }
        }
        if (hit(...KEYS)) dismiss();
      },
    };
    ov.addEventListener('click', dismiss);
    pushUI(h);
  });
}
