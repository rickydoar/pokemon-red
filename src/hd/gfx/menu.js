// The graphics settings screen.
import { modal, toast, topUI, icon } from '../../ui.js';
import { hit } from '../../core.js';
import { sfx } from '../../audio.js';
import { G } from '../../state.js';
import { gfx } from './index.js';
import { PRESETS, PRESET, OPTIONS, DETAIL, builtFoliage } from './presets.js';

const ROWS = [
  ['Quality'],
  ['scale', 'Render scale', 'Resolution of the 3D view. The quickest way to gain speed.'],
  ['shadow', 'Shadows', 'Sharpness of shadows and how far away they are drawn.'],
  ['dist', 'Draw distance', 'How far away scenery keeps its detail.'],
  ['foliage', 'Grass & foliage', 'Density of grass, flowers and small plants.'],
  ['refl', 'Water reflections', 'Mirrored scenery on lakes and rivers. Costly near water.'],
  ['post', 'Post effects', 'Ambient shading, depth of field, bloom and sun shafts.'],
  ['aa', 'Anti-aliasing', 'Smooths jagged edges.'],
  ['detail', 'World detail', 'Detail built into terrain, buildings and trees. Needs a reload.'],
  ['Display'],
  ['cap', 'Frame cap', 'Limits frames per second to save power and heat.'],
  ['adaptive', 'Adaptive resolution', 'Eases resolution down when frames run slow and back up when they recover.'],
  ['fps', 'FPS counter', 'Shows frame rate, frame time and render resolution.'],
];
const HELP = Object.fromEntries(ROWS.filter((r) => r[1]).map((r) => [r[0], r[2]]));
HELP.reset = 'Return every graphics setting to the default for this device.';

const arrow = (d) => `<span class="gfx-arr" data-d="${d}" role="button" aria-label="${d < 0 ? 'Lower' : 'Raise'}">${icon('back', d < 0 ? '' : 'flip')}</span>`;
const opts = (k) => (k === 'preset' ? PRESETS.map((p) => [p.id, p.label]) : OPTIONS[k]);
const indexOf = (k) => opts(k).findIndex(([v]) => v === gfx().settings[k]);

function row(k, label) {
  const g = gfx(), o = opts(k), i = indexOf(k);
  const text = k === 'preset' && g.custom ? 'Custom' : o[i][1];
  const pips = o.length > 2 ? `<span class="gfx-pips">${o.map((_, j) => `<i data-j="${j}" class="${j <= i ? 'on' : ''}"></i>`).join('')}</span>` : '';
  const tag = k === 'detail' ? `<em class="${g.pending ? 'due' : ''}">${g.pending ? 'Reload needed' : 'Reload'}</em>` : '';
  return `<button data-i="${k}" class="gfx-row ${k === 'preset' ? 'gfx-main' : ''}"><span class="gfx-l">${label}${tag}</span><span class="gfx-c">${arrow(-1)}<span class="gfx-v"><b>${text}</b>${pips}</span>${arrow(1)}</span></button>`;
}

function help(k) {
  const g = gfx(), S = g.settings;
  if (k === 'preset') return g.custom ? `Custom mix based on ${PRESET[S.preset].label}. Pick a preset to replace it.` : `${PRESET[S.preset].blurb} (${indexOf(k) + 1} of ${PRESETS.length})`;
  if (k === 'reload') return G.mode === 'play' && !G.showcase ? 'Saves your game and brings you right back here.' : 'Reloads the game with the new world detail.';
  if (k === 'foliage' && S.foliage > builtFoliage(g.builtK)) return g.pending && S.foliage <= builtFoliage(DETAIL[S.detail].k) ? 'The rest of this foliage appears after the reload.' : `Limited to ${builtFoliage(g.builtK)}% by the current world detail.`;
  if (k === 'scale' && g.fixedPR) return 'Fixed by the page address. Change it to take over.';
  if (k === 'adaptive' && S.adaptive && g.adapt.rung) return `Currently running at ${Math.round(g.adapt.scale * 100)}% of your render scale${g.adapt.reflOff ? ', reflections paused' : ''}.`;
  return HELP[k] || '';
}

export async function openGraphics() {
  const g = gfx(); if (!g) return;
  let focus = 'preset', dir = 0, shown = '', touch = false;
  const playing = G.mode === 'play' && !G.showcase;
  const status = () => `${g.stats.fps ? Math.round(g.stats.fps) + ' FPS · ' : ''}${G.renderer.domElement.width}×${G.renderer.domElement.height}`;

  const build = () => `<div class="gfx-top">${row('preset', 'Preset')}</div>
<div class="gfx-list scroll">${ROWS.map(([k, l]) => (l ? row(k, l) : `<h4>${k}</h4>`)).join('')}<button data-i="reset" class="act quiet gfx-reset">Reset to defaults</button></div>
<p class="gfx-help"></p>
${g.pending ? `<div class="note gfx-note"><span>World detail <b>${DETAIL[g.settings.detail].label}</b> needs a reload. Everything else is already applied.</span><button data-i="reload" class="act">${playing ? 'Save & reload' : 'Reload now'}</button></div>` : ''}`;

  const paint = (a) => { const h = a.body.querySelector('.gfx-help'); if (h) h.textContent = help(focus); };
  const redraw = (a) => {
    const n = topUI(), k = focus; a.refresh(); focus = k;
    const i = n.btns().findIndex((b) => b.dataset.i === k);
    if (i >= 0 && i !== n.i) { n.i = i; n.refresh(false); }
    paint(a);
  };
  const change = (k, j, a) => {
    const o = opts(k); j = Math.max(0, Math.min(o.length - 1, j));
    if (j === indexOf(k) && !(k === 'preset' && g.custom)) return false;
    focus = k;
    if (k === 'preset') g.setPreset(o[j][0]); else g.set(k, o[j][0]);
    redraw(a); return true;
  };
  const reload = () => { if (!g.reload()) toast('Could not save. Settings will apply next time you load the game.'); };

  const touchy = document.documentElement.classList.contains('mobile') || matchMedia('(pointer: coarse)').matches;
  await modal('Graphics', touchy ? 'screen gfxm gfx-touch' : 'screen gfxm', build, (k, a) => {
    const d = dir; dir = 0;
    if (k === 'reload') return reload();
    if (k === 'reset') { g.reset(); focus = 'reset'; redraw(a); return toast('Graphics settings reset.'); }
    const o = opts(k), i = indexOf(k);
    if (d && typeof d === 'object') return change(k, d.j, a);
    if (d) return change(k, i + d, a);
    // A finger on a multi-step row only selects it, so a stray tap cannot jump the setting.
    if (touch && o.length > 2) { focus = k; topUI().refresh(false); return paint(a); }
    // Enter or a click on the label steps up and wraps around.
    change(k, k === 'preset' && g.custom ? i : (i + 1) % o.length, a);
  }, {
    ico: 'gear', kicker: `<span class="gfx-stat">${status()}</span>`,
    foot: [['A D', 'Adjust'], ['E', 'Next'], ['Esc', 'Back']],
    onFocus: (k, a) => { focus = k; paint(a); },
    keys: (n, a) => {
      const k = n.btns()[n.i]?.dataset.i;
      if (hit('KeyG', 'Tab')) { sfx('back'); a.close(); return true; }
      if (!k || k === 'reload' || k === 'reset') return false;
      const d = hit('ArrowLeft', 'KeyA') ? -1 : hit('ArrowRight', 'KeyD') ? 1 : 0;
      if (!d) return false;
      sfx(change(k, indexOf(k) + d, a) ? 'blip' : 'back');
      return true;
    },
    after: (a) => {
      if (!a) return; // called bare on refresh
      paint(a);
      a.body.addEventListener('pointerdown', (e) => { touch = e.pointerType === 'touch'; }, true);
      a.body.addEventListener('click', (e) => {
        const t = e.target.closest('[data-d],[data-j]');
        if (e.pointerType !== undefined) touch = e.pointerType === 'touch'; // empty when activated from the keyboard
        dir = !t ? 0 : t.dataset.d ? +t.dataset.d : touch ? 0 : { j: +t.dataset.j };
        setTimeout(() => { dir = 0; touch = false; });
      }, true);
    },
    tick: (dt, a) => { const s = status(); if (s !== shown) { shown = s; const e = a.ov.querySelector('.gfx-stat'); if (e) e.textContent = s; } },
  });
}
