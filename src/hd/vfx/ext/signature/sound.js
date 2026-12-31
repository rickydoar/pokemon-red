import { addSfx, sfx } from '../../../../audio.js';

// Layered sound for signature moves. Voices can swell and hold, run through a soft clipper and a reverb tail.

const rigs = new WeakMap();
function rigFor(ctx, out) {
  let R = rigs.get(ctx); if (R) return R;
  const bus = ctx.createGain(); bus.gain.value = 0.5; bus.connect(out);
  const len = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
  const verb = ctx.createConvolver(); verb.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.35; verb.connect(wet).connect(bus);
  const send = ctx.createGain(); send.connect(bus); send.connect(verb);
  const drive = ctx.createWaveShaper(), curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) curve[i] = Math.tanh(((i / 1023) * 2 - 1) * 4);
  drive.curve = curve; const dg = ctx.createGain(); dg.gain.value = 0.35; drive.connect(dg).connect(send);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  R = { bus: send, drive, noise }; rigs.set(ctx, R); return R;
}

// Envelope: rise over `att`, hold until `hold`, then decay to silence at `dur`.
function envelope(g, t, dur, vol, att, hold) {
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t + att);
  if (hold > att) g.gain.setValueAtTime(Math.max(0.0002, vol), t + Math.min(hold, dur - 0.02));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function voice(A) {
  const { ctx, now } = A, R = rigFor(ctx, A.bus);
  const chain = (src, t, dur, o, def) => {
    const g = ctx.createGain(); let n = src;
    if (o.lp || o.bp || o.hp) {
      const fl = ctx.createBiquadFilter(); fl.type = o.lp ? 'lowpass' : o.hp ? 'highpass' : 'bandpass'; fl.Q.value = o.q ?? 1;
      fl.frequency.setValueAtTime(o.lp || o.bp || o.hp, t); if (o.fto) fl.frequency.exponentialRampToValueAtTime(o.fto, t + (o.sweep || dur));
      n.connect(fl); n = fl;
    }
    envelope(g, t, dur, o.vol ?? def, Math.min(o.att ?? 0.005, dur * 0.95), o.hold || 0);
    if (o.am) { // amplitude flutter
      const am = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(); am.gain.value = 0.6; l.frequency.value = o.am; lg.gain.value = 0.4;
      l.connect(lg).connect(am.gain); l.start(t); l.stop(t + dur + 0.05); n.connect(am); n = am;
    }
    n.connect(g).connect(o.drive ? R.drive : R.bus);
  };
  return {
    /** Oscillator. o: { type, vol, at, to, att, hold, lp, bp, hp, fto, q, am, drive, detune } */
    tone(f, dur, o = {}) {
      const t = now + (o.at || 0), s = ctx.createOscillator(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(f, t);
      if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur));
      if (o.detune) s.detune.value = o.detune;
      chain(s, t, dur, o, 0.2); s.start(t); s.stop(t + dur + 0.05);
    },
    /** Filtered noise. Same options; defaults to a band-pass at 1 kHz. */
    noise(dur, o = {}) {
      const t = now + (o.at || 0), s = ctx.createBufferSource(); s.buffer = R.noise; s.loop = true;
      chain(s, t, dur, o.lp || o.bp || o.hp ? o : { ...o, bp: 1000 }, 0.3); s.start(t, Math.random()); s.stop(t + dur + 0.05);
    },
    /** Sub-bass drop with a noisy blast. */
    boom(k = 1, at = 0, dur = 1.4) {
      this.tone(130, dur, { to: 28, glide: dur * 0.6, vol: 0.8 * k, at, hold: 0.08 });
      this.tone(90, dur * 0.5, { type: 'sawtooth', to: 35, vol: 0.25 * k, at, lp: 500, drive: true });
      this.noise(dur, { lp: 5000, fto: 90, sweep: dur * 0.7, vol: 0.7 * k, at, hold: 0.06 });
      this.noise(0.12, { hp: 2500, vol: 0.3 * k, at });
    },
    /** Rising swell that peaks at `dur`. */
    rise(dur, f = 80, o = {}) {
      this.tone(f, dur + 0.05, { type: 'sawtooth', to: f * (o.up || 4), vol: 0.12, att: dur * 0.9, lp: 300, fto: 3000, ...o });
      this.tone(f * 1.5, dur + 0.05, { type: 'sawtooth', to: f * 1.5 * (o.up || 4), vol: 0.07, att: dur * 0.9, lp: 400, fto: 3500, detune: 12 });
      this.noise(dur + 0.05, { bp: 300, fto: 5000, q: 1.5, vol: 0.3, att: dur * 0.9 });
    },
    hz: A.hz,
  };
}

/** Register a sound: defineSound('sig-x', (v) => { v.boom(); v.tone(...); v.noise(...); }). */
export const SOUNDS = [];
export function defineSound(name, fn) { SOUNDS.push(name); addSfx(name, (A) => fn(voice(A))); }
export function play(name) { try { sfx(name); } catch (e) { console.warn('sound', name, e); } }

defineSound('sig-rise', (v) => v.rise(1.0));
defineSound('sig-boom', (v) => v.boom(1));
defineSound('sig-thud', (v) => v.boom(0.6, 0, 0.6));
defineSound('sig-glint', (v) => { v.tone(2600, 0.5, { vol: 0.16 }); v.tone(3900, 0.4, { vol: 0.1, at: 0.03 }); v.noise(0.25, { hp: 6000, vol: 0.2 }); });
defineSound('sig-whoosh', (v) => { v.noise(0.45, { bp: 400, fto: 3500, q: 0.8, vol: 0.9, att: 0.15 }); v.tone(200, 0.3, { to: 60, vol: 0.2 }); });
defineSound('sig-rumble', (v) => { v.noise(1.4, { lp: 220, fto: 90, vol: 0.8, att: 0.2, hold: 0.8 }); v.tone(48, 1.3, { vol: 0.4, att: 0.2, hold: 0.7, am: 11 }); });
