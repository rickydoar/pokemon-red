// Sounds and an original battle theme for rare encounters. Registered by src/audio.js.

export function addRareSounds(SFX, { tone, hiss, arp, hz, now }) {
  SFX.rarechime ||= () => {
    arp([74, 78, 81, 85, 86, 90, 93], 0.07, { type: 'sine', vol: 0.16, dur: 0.9 });
    arp([86, 90, 93, 97], 0.12, { type: 'triangle', vol: 0.06, dur: 0.6 });
    tone(hz(62), 1.4, { type: 'sine', vol: 0.14, att: 0.2 });
  };
  SFX.rareomen ||= () => {
    tone(hz(50), 1.3, { type: 'sine', to: hz(62), vol: 0.22, att: 0.5 });
    tone(hz(69), 1.2, { type: 'triangle', to: hz(81), vol: 0.08, att: 0.6 });
    hiss(1.2, { f: 2000, to: 7000, vol: 0.08, att: 0.7 });
  };
  SFX.dragon ||= () => {
    tone(110, 0.9, { type: 'sawtooth', to: 55, vol: 0.16, lp: 900, att: 0.08 });
    tone(165, 0.8, { type: 'sawtooth', to: 70, vol: 0.1, lp: 1200, att: 0.1 });
    tone(220, 0.7, { type: 'sine', to: 880, vol: 0.1, att: 0.1 });
    hiss(1.0, { f: 500, to: 2600, vol: 0.4, att: 0.12, type: 'lowpass' });
  };
  SFX.blade ||= () => {
    hiss(0.25, { f: 2500, to: 9000, vol: 0.3, q: 2 });
    tone(2400, 0.5, { type: 'sine', to: 2300, vol: 0.06 }); tone(3610, 0.4, { type: 'sine', vol: 0.04, at: now() + 0.02 });
  };
  SFX.beam ||= () => {
    tone(70, 1.4, { type: 'sawtooth', to: 140, vol: 0.16, lp: 1400, att: 0.05 });
    tone(600, 1.2, { type: 'square', to: 300, vol: 0.05, lp: 2000 });
    hiss(1.4, { f: 3000, to: 600, vol: 0.45, type: 'lowpass' });
  };
}

const _ = null;
export function addRareSongs(SONGS) {
  SONGS.rare ||= { bpm: 144, root: 57, sc: [0, 2, 4, 6, 7, 9, 11], ch: [0, 1, 5, 4], drum: 2, lead: 'triangle',
    mel: [7, _, 9, 10, 11, _, 10, 9, 8, _, 10, _, 12, _, 11, 10, 9, _, 7, 9, 12, _, 11, _, 11, _, 10, 8, 11, _, _, _] };
}
