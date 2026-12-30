// Runtime side of the graphics settings: applies them, paces frames and drives adaptive resolution.
import './gfx.css';
import { G, saveGame, loadGame } from '../../state.js';
import { initAudio } from '../../audio.js';
import { KNOBS, setKnobs } from './knobs.js';
import { STORE_KEY, BOOT, PRESET, DETAIL, OPTIONS, QUALITY_KEYS, DISPLAY_KEYS, presetId, knobsFor, builtShadow, builtRefl, writeStored } from './presets.js';
import { createAdaptive } from './adaptive.js';
import { createShadows } from './shadows.js';
import { createPrewarm } from './prewarm.js';
import { adoptDevice } from './device.js';

const RESUME = 'pokemon-red-3d-graphics-resume';
let api = null;
export const gfx = () => api;

/**
 * pr: the pixel ratio main.js computed. It stands for 100% render scale, so a device-specific
 * value chosen there carries through. onPR(v) reports the ratio now in use.
 */
export function initGraphics({ renderer, pipe, pr, onPR }) {
  const params = new URLSearchParams(location.search), dev = adoptDevice(BOOT.device);
  const std = (level) => Math.min(devicePixelRatio || 1, level === 'ultra' ? 2 : 1.5);
  const urlPR = +params.get('pr') || (params.has('low') ? 0.6 : 0);
  // Keep a custom ratio from main.js as the device's 100%.
  const custom = !urlPR && Math.abs(pr - std(BOOT.level)) > 1e-6 ? pr : 0;
  const urlLocked = BOOT.forced || !!urlPR || params.has('debug');

  // A device cap between the offered steps takes the nearest one.
  const devCap = dev.cap > 0 ? OPTIONS.cap.reduce((a, [v]) => (v && Math.abs(v - dev.cap) < Math.abs(a - dev.cap) ? v : a), 30) : 0;
  const defaults = () => ({
    cap: devCap,
    adaptive: urlLocked ? false : dev.adaptive ?? true,
    fps: dev.fps ?? false,
  });
  const presetValues = (id) => ({ ...PRESET[id].v, ...(id === dev.preset ? dev.overrides : {}) });

  const S = { preset: BOOT.preset, ...BOOT.values, ...defaults() };
  for (const k of DISPLAY_KEYS) if (BOOT.stored[k] !== undefined && !(k === 'adaptive' && urlLocked)) S[k] = BOOT.stored[k];
  // What is written to storage: only choices the player made.
  const saved = { preset: BOOT.stored.preset || undefined, custom: BOOT.stored.custom || {} };
  for (const k of DISPLAY_KEYS) if (BOOT.stored[k] !== undefined) saved[k] = BOOT.stored[k];

  let fixedPR = urlPR, cur = pr, due = 0, scene = null, meter = null, acc = 0, n = 0;
  const shadows = createShadows(renderer, builtShadow(BOOT.k));
  const adapt = createAdaptive({ onChange: () => { applyKnobs(); applyPR(); } });
  const stats = { fps: 0, ms: 0, pr: cur };
  const prewarm = createPrewarm(renderer, pipe.compile);

  const basePR = () => {
    if (typeof dev.pixelRatio === 'function') return dev.pixelRatio();
    if (dev.maxPR) {
      const r = Math.min(devicePixelRatio || 1, dev.maxPR);
      return dev.maxPixels ? Math.max(Math.min(r, 0.7), Math.min(r, Math.sqrt(dev.maxPixels / Math.max(1, innerWidth * innerHeight)))) : r;
    }
    return custom || std(DETAIL[S.detail].level);
  };
  const chosenPR = () => fixedPR || basePR() * (S.scale / 100);
  const reflOn = () => (S.refl || builtRefl(BOOT.k)) !== 'off';

  function applyPR() {
    cur = stats.pr = Math.max(0.25, chosenPR() * adapt.scale);
    onPR?.(cur);
    pipe.setSize(innerWidth, innerHeight, cur);
  }
  function applyKnobs() {
    const k = knobsFor(S, BOOT.k);
    if (adapt.reflOff) k.refl = 'off';
    setKnobs(k);
  }
  function apply(resetAdapt = true) {
    if (resetAdapt) {
      const c = chosenPR();
      adapt.reset({ floor: Math.min(1, Math.max(0.65, 0.5 / c)), cap: S.cap, canDropRefl: reflOn() });
    }
    applyKnobs(); applyPR();
    shadows.set(S.shadow);
    pipe.configure(S.post, S.aa);
    showMeter(S.fps);
  }
  function persist() {
    if (!DISPLAY_KEYS.some((k) => saved[k] !== undefined) && !saved.preset) { try { localStorage.removeItem(STORE_KEY); } catch { /* storage blocked */ } return true; }
    return writeStored(saved);
  }
  function remember() {
    saved.preset = S.preset; saved.custom = {};
    for (const k of QUALITY_KEYS) if (S[k] !== PRESET[S.preset].v[k]) saved.custom[k] = S[k];
    return persist();
  }

  function showMeter(on) {
    if (on && !meter) { meter = document.createElement('div'); meter.className = 'gfx-fps'; meter.textContent = '– FPS'; (document.getElementById('ui') || document.body).append(meter); }
    else if (!on && meter) { meter.remove(); meter = null; }
  }
  function measure(raw) {
    if (raw > 2) { acc = n = 0; return; }
    acc += raw; n++;
    if (acc < 0.5) return;
    stats.fps = n / acc; stats.ms = (acc / n) * 1000; acc = n = 0;
    if (meter) {
      const c = renderer.domElement;
      meter.textContent = `${Math.round(stats.fps)} FPS · ${stats.ms.toFixed(1)} ms · ${c.width}×${c.height}`;
      meter.dataset.k = stats.fps < 25 ? 'bad' : stats.fps < 45 ? 'mid' : 'ok';
    }
  }

  api = {
    settings: S, stats, adapt, prewarm, knobs: KNOBS, defaults, presetValues,
    devicePreset: dev.preset,
    get custom() { return QUALITY_KEYS.some((k) => S[k] !== presetValues(S.preset)[k]); },
    get pending() { return DETAIL[S.detail].k !== BOOT.k; },
    get builtK() { return BOOT.k; },
    get fixedPR() { return fixedPR; },
    setPreset(id) {
      id = presetId(id); if (!id) return;
      const v = presetValues(id);
      if (v.scale !== S.scale) fixedPR = 0;
      Object.assign(S, v, { preset: id }); apply(); remember();
    },
    set(k, v) {
      if (!OPTIONS[k]?.some(([o]) => o === v)) return;
      S[k] = v;
      if (k === 'scale') fixedPR = 0;
      if (DISPLAY_KEYS.includes(k)) { saved[k] = v; persist(); apply(k !== 'fps'); } else { apply(); remember(); }
    },
    reset() {
      fixedPR = 0; Object.assign(S, presetValues(dev.preset), defaults(), { preset: dev.preset });
      for (const k of Object.keys(saved)) delete saved[k];
      persist(); apply();
    },
    /** Saves progress and reloads so build-time settings take effect. Returns false if saving failed. */
    reload() {
      if (!remember()) return false;
      const playing = G.mode === 'play' && G.S && G.area;
      if (playing && !G.showcase && !saveGame()) return false;
      try { if (playing) sessionStorage.setItem(RESUME, G.showcase ? 'show' : 'cont'); } catch { /* lands on the title screen */ }
      const u = new URL(location.href);
      for (const k of ['q', 'low', 'pr', 'showcase', 'trailer']) u.searchParams.delete(k);
      location.replace(u.href);
      return true;
    },
    /** After such a reload, returns the state to continue with. */
    resume(showcase) {
      let r = null;
      try { r = sessionStorage.getItem(RESUME); sessionStorage.removeItem(RESUME); } catch { /* none */ }
      const S = r === 'show' ? showcase() : r === 'cont' ? loadGame() : null;
      if (S) {
        // Browsers allow sound only after the first input, which for touch is the release.
        const evs = ['pointerdown', 'touchend', 'click', 'keydown'];
        const once = (e) => { initAudio(); if (e.pointerType !== 'touch') for (const t of evs) removeEventListener(t, once, true); };
        for (const e of evs) addEventListener(e, once, true);
      }
      return S;
    },
    /** Frame pacing. True when this animation frame should be skipped. */
    skip(now) {
      if (!S.cap || G.manual) return false;
      const gap = 1000 / S.cap;
      if (now < due - Math.min(4, gap * 0.25)) return true;
      due = now - due > gap ? now + gap : due + gap;
      return false;
    },
    /** Call once per drawn frame with the seconds since the last one. */
    frame(raw) {
      measure(raw);
      const sc = G.view?.scene;
      if (sc && !G.battle) prewarm.tick(sc, G.camera);
      if (!S.adaptive) return;
      if (sc !== scene) { scene = sc; adapt.pause(2); }
      adapt.tick(raw);
    },
  };
  apply();
  return api;
}
