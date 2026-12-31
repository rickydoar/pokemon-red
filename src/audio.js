// Procedural music and sound effects. All melodies are original.
import { addRareSounds, addRareSongs } from './rare/audio.js';
let ctx, master, musicBus, sfxBus, noiseBuf, current = null, step = 0, nextT = 0;
export const audio = { muted: false, silent: false };

export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = audio.muted ? 0 : 0.55;
  const comp = ctx.createDynamicsCompressor(); master.connect(comp).connect(ctx.destination);
  musicBus = ctx.createGain(); musicBus.gain.value = 0.32; musicBus.connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 0.6; sfxBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setInterval(schedule, 60);
}
export function toggleMute() { audio.muted = !audio.muted; if (master) master.gain.value = audio.muted ? 0 : 0.55; return audio.muted; }
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
function tone(f, dur, { type = 'square', vol = 0.15, at = 0, to = 0, bus = sfxBus, att = 0.005, lp = 0 } = {}) {
  const t = at || ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let out = o; if (lp) { const fl = ctx.createBiquadFilter(); fl.frequency.value = lp; o.connect(fl); out = fl; }
  out.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
function hiss(dur, { f = 1000, to = 0, q = 1, type = 'bandpass', vol = 0.3, at = 0, bus = sfxBus, att = 0.005 } = {}) {
  const t = at || ctx.currentTime, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl).connect(g).connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
const arp = (notes, gap = 0.08, o = {}) => notes.forEach((n, i) => tone(hz(n), o.dur || 0.25, { vol: 0.1, ...o, at: ctx.currentTime + i * gap }));
const SFX = {
  blip: () => tone(880, 0.06, { vol: 0.06 }),
  select: () => arp([76, 83], 0.05, { dur: 0.12, vol: 0.07 }),
  back: () => arp([76, 71], 0.05, { dur: 0.1, vol: 0.06 }),
  door: () => { hiss(0.25, { f: 400, to: 150, vol: 0.4 }); tone(120, 0.2, { type: 'sine', to: 60, vol: 0.3 }); },
  step: () => hiss(0.06, { f: 500 + Math.random() * 300, vol: 0.05 }),
  jump: () => { hiss(0.16, { f: 500, to: 1400, vol: 0.07, att: 0.04 }); tone(190, 0.12, { type: 'sine', to: 300, vol: 0.06 }); },
  land: () => { hiss(0.12, { f: 420, to: 180, vol: 0.12 }); tone(120, 0.1, { type: 'sine', to: 60, vol: 0.12 }); },
  rustle: () => hiss(0.15, { f: 3000, vol: 0.06, att: 0.04 }),
  alert: () => arp([84, 91], 0.07, { dur: 0.15 }),
  whoosh: () => hiss(0.5, { f: 300, to: 3000, vol: 0.3, att: 0.2 }),
  pop: () => { tone(300, 0.15, { to: 1200, type: 'sine', vol: 0.3 }); hiss(0.2, { f: 4000, vol: 0.1 }); },
  hit: () => { hiss(0.2, { f: 1200, to: 200, vol: 0.5 }); tone(160, 0.2, { type: 'sine', to: 40, vol: 0.5 }); },
  bighit: () => { hiss(0.7, { f: 2000, to: 80, vol: 0.7, type: 'lowpass' }); tone(120, 0.6, { type: 'sine', to: 30, vol: 0.7 }); tone(90, 0.3, { type: 'sawtooth', to: 40, vol: 0.15 }); },
  weak: () => hiss(0.15, { f: 500, vol: 0.3 }),
  fire: () => { hiss(0.9, { f: 300, to: 1800, vol: 0.5, att: 0.1, type: 'lowpass' }); },
  water: () => { hiss(0.8, { f: 900, to: 2500, vol: 0.35, att: 0.1 }); for (let i = 0; i < 5; i++) tone(400 + i * 90, 0.08, { type: 'sine', to: 900 + i * 100, at: ctx.currentTime + i * 0.09 }); },
  electric: () => { for (let i = 0; i < 8; i++) tone(100 + Math.random() * 1500, 0.07, { type: 'sawtooth', vol: 0.1, at: ctx.currentTime + i * 0.06 }); hiss(0.5, { f: 5000, vol: 0.2 }); },
  grass: () => { for (let i = 0; i < 4; i++) hiss(0.12, { f: 3000, to: 6000, at: ctx.currentTime + i * 0.08, vol: 0.2 }); },
  rock: () => { hiss(1, { f: 400, to: 60, type: 'lowpass', vol: 0.8 }); tone(60, 0.8, { type: 'sine', to: 30, vol: 0.5 }); },
  psychic: () => { tone(300, 0.7, { type: 'sine', to: 900, vol: 0.2, att: 0.1 }); tone(310, 0.7, { type: 'triangle', to: 1200, vol: 0.15, att: 0.1 }); },
  buff: () => arp([60, 64, 67, 72, 76], 0.06, { type: 'triangle', vol: 0.15 }),
  debuff: () => arp([72, 68, 64, 60], 0.08, { type: 'triangle', vol: 0.15 }),
  faint: () => tone(500, 0.6, { to: 80, vol: 0.1, lp: 1500 }),
  shake: () => tone(500, 0.06, { type: 'triangle', vol: 0.2 }),
  catch: () => arp([72, 76, 79, 84, 88], 0.09, { dur: 0.4 }),
  heal: () => arp([79, 76, 79, 84, 91], 0.16, { dur: 0.4, type: 'triangle', vol: 0.2 }),
  level: () => arp([72, 72, 79, 84], 0.08, { dur: 0.3 }),
  item: () => arp([76, 79, 88, 84, 86, 91], 0.07, { dur: 0.25, type: 'triangle', vol: 0.15 }),
  badge: () => arp([67, 72, 76, 79, 76, 79, 84], 0.13, { dur: 0.6, type: 'sawtooth', vol: 0.07, lp: 2500 }),
  save: () => arp([72, 79], 0.1, { type: 'sine', vol: 0.2 }),
  surge: () => { tone(80, 0.8, { type: 'sawtooth', to: 800, vol: 0.12, lp: 2000, att: 0.3 }); hiss(0.8, { f: 200, to: 4000, att: 0.4 }); },
  coin: () => arp([83, 88], 0.07, { dur: 0.3 }),
};
addRareSounds(SFX, { tone, hiss, arp, hz, now: () => ctx.currentTime });
export function sfx(n) { if (!ctx || audio.silent) return; (SFX[n] || SFX.whoosh)(); }
export function cry(no) { if (!ctx || audio.silent) return; const b = 200 + ((no * 97) % 600); tone(b, 0.18, { type: 'sawtooth', to: b * 1.6, vol: 0.1, lp: 2500 }); tone(b * 1.5, 0.3, { type: 'square', to: b * 0.7, vol: 0.07, lp: 2000, at: ctx.currentTime + 0.12 }); }
// Lets other modules add their own effects: fn({ tone, hiss, hz, now, ctx, bus }).
export function addSfx(n, fn) { SFX[n] = () => fn({ tone, hiss, hz, now: ctx.currentTime, ctx, bus: sfxBus }); }

// original compositions: [bpm, root, scale, chord degrees, melody degrees per 8th (null rest), drums]
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];
const _ = null;
const SONGS = {
  title: { bpm: 112, root: 57, sc: MAJ, ch: [0, 5, 3, 4], mel: [4, _, 4, 5, 7, _, 6, 4, 5, _, 4, 2, 0, _, _, _, 3, _, 3, 5, 7, _, 8, 7, 6, _, _, 4, 1, _, 4, _], drum: 1, lead: 'sawtooth' },
  town: { bpm: 92, root: 60, sc: MAJ, ch: [0, 3, 4, 0], mel: [2, _, 4, _, 7, _, 4, _, 5, _, _, 3, 2, _, _, _, 1, _, 4, _, 6, 5, 4, _, 2, _, 1, _, 0, _, _, _], lead: 'triangle' },
  city: { bpm: 104, root: 62, sc: MAJ, ch: [0, 4, 5, 3], mel: [0, 2, 4, _, 4, _, 2, _, 4, _, 6, _, 4, 3, _, _, 5, _, 7, _, 5, 4, 2, _, 3, _, 5, 4, 3, _, _, _], drum: 0.5, lead: 'square' },
  route: { bpm: 120, root: 59, sc: MAJ, ch: [0, 2, 3, 4], mel: [0, _, 2, 4, _, 4, 5, 4, 6, _, _, 4, 2, _, _, _, 3, _, 5, 7, _, 7, 8, 7, 6, _, 4, _, 1, _, _, _], drum: 1, lead: 'square' },
  forest: { bpm: 96, root: 57, sc: MIN, ch: [0, 5, 6, 4], mel: [7, _, 4, _, 5, _, 4, _, 5, _, 2, _, _, _, 4, _, 6, _, 4, _, 3, _, 1, _, 4, _, _, _, _, _, _, _], lead: 'triangle' },
  cave: { bpm: 70, root: 50, sc: MIN, ch: [0, 0, 5, 1], mel: [7, _, _, _, 9, _, _, _, 11, _, _, _, _, _, 10, _, 9, _, _, _, 7, _, _, _, 8, _, _, _, _, _, _, _], lead: 'sine' },
  gym: { bpm: 128, root: 55, sc: MIN, ch: [0, 0, 5, 6], mel: [0, 0, 7, _, 0, 0, 6, _, 0, 0, 5, _, 4, _, 3, _, 5, _, 5, 7, _, 5, 7, _, 6, _, 6, 8, _, _, _, _], drum: 1, lead: 'sawtooth' },
  battle: { bpm: 150, root: 57, sc: MIN, ch: [0, 5, 3, 4], mel: [7, _, 7, 6, 7, _, 4, _, 5, _, 5, 4, 5, _, 7, _, 5, 3, _, 3, 5, _, 3, _, 4, _, 6, _, 8, _, _, _], drum: 2, lead: 'square' },
  boss: { bpm: 160, root: 52, sc: MIN, ch: [0, 6, 5, 6], mel: [7, 7, _, 9, _, 8, 7, _, 6, 6, _, 8, _, 7, 6, _, 5, 5, 7, _, 9, _, 7, _, 8, _, 8, 10, _, _, 11, _], drum: 2, lead: 'sawtooth' },
  win: { bpm: 120, root: 60, sc: MAJ, ch: [0, 3, 4, 0], mel: [4, 4, 7, _, 7, _, _, _, 5, 5, 7, _, 8, _, _, _, 8, 7, 6, _, 4, _, 6, _, 7, _, _, _, _, _, _, _], drum: 0.5, lead: 'square' },
  center: { bpm: 84, root: 64, sc: MAJ, ch: [3, 0, 1, 4], mel: [5, _, 3, _, 2, _, _, _, 4, _, 2, _, 0, _, _, _, 3, _, 5, _, 3, _, 1, _, 4, _, _, _, _, _, _, _], lead: 'sine' },
};
addRareSongs(SONGS);
const deg = (s, d) => s.root + s.sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
export function music(name) { if (current === name) return; current = name; step = 0; if (ctx) nextT = ctx.currentTime + 0.05; }
function schedule() {
  campaignTick(current, ctx, musicBus);
  const s = SONGS[current]; if (!s || !ctx) return;
  if (nextT < ctx.currentTime - 0.2) nextT = ctx.currentTime + 0.05;
  const e = 60 / s.bpm / 2;
  while (nextT < ctx.currentTime + 0.2) {
    const i = step % 32, bar = i >> 3, k = i & 7, ch = s.ch[bar], t = nextT, phrase = (step >> 5) % 4;
    const o = { at: t, bus: musicBus };
    let m = s.mel[i]; if (m !== null) { let len = 1; while (i + len < 32 && s.mel[i + len] === null && len < 4) len++; if (phrase === 2 && bar > 1) m += 2; tone(hz(deg(s, m) + 12), e * len * 1.1, { ...o, type: s.lead, vol: s.lead === 'sawtooth' || s.lead === 'square' ? 0.07 : 0.2, lp: 2200, att: 0.01 }); }
    if (k === 0) for (const d of [0, 2, 4]) tone(hz(deg(s, ch + d)), e * 8, { ...o, type: 'triangle', vol: 0.08, att: 0.08 });
    if (s.drum >= 1 || k % 4 === 0) tone(hz(deg(s, ch + (k === 6 && s.drum > 1 ? 4 : 0)) - 12 - (s.root > 58 ? 12 : 0)), e * 0.9, { ...o, type: 'triangle', vol: 0.3 });
    if (phrase % 2 === 1 || !s.drum) tone(hz(deg(s, ch + [0, 2, 4, 7][k % 4]) + 12), e, { ...o, type: 'sine', vol: 0.06 });
    if (s.drum) { if (k % 4 === 0 || (s.drum > 1 && k === 7)) tone(130, 0.15, { ...o, type: 'sine', to: 40, vol: 0.5 * Math.min(1, s.drum + 0.2) }); if (k % 4 === 2) hiss(0.12, { ...o, f: 1800, vol: 0.2 * Math.min(1, s.drum) }); hiss(0.04, { ...o, f: 8000, type: 'highpass', vol: 0.08 }); }
    nextT += e; step++;
  }
}

// Later campaign tracks and effects live in campaign/ui/music.js.
import { campaignTick, campaignSfx, hasCampaignMusic } from './campaign/ui/music.js';
for (const [k, f] of Object.entries(campaignSfx(() => ctx, () => sfxBus))) SFX[k] ||= f;
export const currentMusic = () => current ?? null;
export const hasMusic = (name) => Object.hasOwn(SONGS, name) || hasCampaignMusic(name);
