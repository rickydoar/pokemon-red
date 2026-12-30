import { addSfx, sfx } from '../audio.js';

// The shiny chime: glass bells climbing a bright lydian run into a ringing chord, with an echo.

const echoes = new WeakMap();
function echoBus(ctx, bus) {
  let e = echoes.get(ctx); if (e) return e;
  e = ctx.createGain(); e.connect(bus);
  const d = ctx.createDelay(1), fb = ctx.createGain(), lp = ctx.createBiquadFilter(), wet = ctx.createGain();
  d.delayTime.value = 0.17; fb.gain.value = 0.38; lp.type = 'lowpass'; lp.frequency.value = 5000; wet.gain.value = 0.45;
  e.connect(d); d.connect(lp).connect(fb).connect(d); lp.connect(wet).connect(bus);
  echoes.set(ctx, e); return e;
}

// A struck glass bell: fundamental plus two inharmonic partials that die away sooner.
function bell(A, bus, note, at, vol, dur = 0.9) {
  const f = A.hz(note), t = A.now + at;
  A.tone(f, dur, { type: 'sine', vol, at: t, bus, att: 0.003 });
  A.tone(f * 2.76, dur * 0.45, { type: 'sine', vol: vol * 0.35, at: t, bus, att: 0.002 });
  A.tone(f * 5.4, dur * 0.2, { type: 'sine', vol: vol * 0.12, at: t, bus, att: 0.002 });
}

const RUN = [84, 88, 91, 90, 93, 96, 95, 100];

addSfx('shiny', (A) => {
  const bus = echoBus(A.ctx, A.bus);
  A.hiss(0.5, { f: 2500, to: 9000, q: 2, vol: 0.12, att: 0.3, bus });
  RUN.forEach((n, i) => bell(A, bus, n, 0.12 + i * 0.075, 0.11, 0.7));
  for (const [i, n] of [84, 91, 96, 100, 103].entries()) bell(A, bus, n, 0.78 + i * 0.02, 0.1, 1.8);
  A.tone(A.hz(72), 1.6, { type: 'triangle', vol: 0.1, at: A.now + 0.78, bus, att: 0.02 });
  for (let i = 0; i < 7; i++) bell(A, bus, [100, 103, 98, 105, 96, 102, 100][i], 1.05 + i * 0.11, 0.05 * (1 - i / 9), 0.5);
});
addSfx('shinyShort', (A) => {
  const bus = echoBus(A.ctx, A.bus);
  RUN.slice(2).forEach((n, i) => bell(A, bus, n, i * 0.065, 0.09, 0.6));
  for (const n of [91, 96, 100]) bell(A, bus, n, 0.42, 0.08, 1.1);
});
addSfx('shinyNear', (A) => {
  const bus = echoBus(A.ctx, A.bus);
  [96, 100, 103].forEach((n, i) => bell(A, bus, n, i * 0.09, 0.06, 0.9));
});

export const shinySound = (kind = 'shiny') => { try { sfx(kind); } catch (e) { /* audio is optional */ } };
