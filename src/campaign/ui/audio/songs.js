// Original scores for the later campaign. Lengths are in steps (`spb` steps per beat, `bar` steps per bar).
// `alt` parts join or replace `play` on every second pass through the loop.
import { mel, bass, arp, comp, pad } from './score.js';

// ---------------------------------------------------------------- lavender
// F# minor, slow and wistful. Music box over a hushed choir and cello.
const lavA = `
  C#5:3 A4:1 F#4:2 A4:2 | F#5:4 E5:1 D5:1 C#5:2 | D5:3 C#5:1 B4:2 F#4:2 | G#4:3 F#4:1 E#4:2 r:2 |
  C#5:3 A4:1 F#5:2 E5:2 | F#5:3 E5:1 D5:2 A4:2 | B4:2 D5:2 C#5:2 B4:2 | A4:2 G#4:1 F#4:3 r:2`;
const lavB = `
  r:1 D5:1 F#5:2 B5:3 A5:1 | G#5:4 E5:2 B4:2 | C#5:1 E5:1 A5:4 G#5:1 E5:1 | F#5:6 r:2 |
  G5:3 F#5:1 D5:2 B4:2 | D5:3 E5:1 F#5:4 | E#5:3 D5:1 B4:2 G#4:2 | G#4:2 B4:2 C#5:3 r:1`;
const lavender = {
  bpm: 78, bar: 8, spb: 2, gain: 0.46, room: { len: 2.6, tone: 2600 },
  parts: {
    box: { inst: 'musicbox', vol: 0.59, pan: 0.15, rev: 0.5 },
    clar: { inst: 'clarinet', vol: 0.32, pan: -0.1, rev: 0.4, att: 0.07, rel: 0.2, gate: 0.95 },
    harp: { inst: 'harp', vol: 0.24, pan: -0.35, rev: 0.4, lo: 54 },
    choir: { inst: 'ooh', vol: 0.086, rev: 0.6, lo: 54, att: 0.6, rel: 0.8 },
    cello: { inst: 'cello', vol: 0.27, rev: 0.25, lo: 40 },
  },
  sections: [
    {
      name: 'A', chords: 'F#m | Dmaj7 | Bm | C#7 | F#m | D | G#m7b5 C#7 | F#m',
      play: {
        box: mel(lavA, { tr: 12 }),
        harp: arp('0:2 1 2 1'),
        choir: pad(),
        cello: bass('R:8'),
      },
      alt: { clar: mel('r:8 | r:4 A4:4 | B4:6 r:2 | r:4 G#4:2 B4:2 | A4:6 r:2 | r:4 F#4:4 | F#4:4 E#4:4 | F#4:4 r:4', { v: 0.6 }) },
    },
    {
      name: 'B', chords: 'Bm | E | A | Dmaj7 | G | Bm | E#dim7 | C#7',
      play: {
        clar: mel(lavB, { tr: -12 }),
        box: arp('3:2 4 5 4', { v: 0.45, lo: 60 }),
        choir: pad({ v: 1.2 }),
        cello: bass('R:6 5:2'),
      },
    },
  ],
};

// ---------------------------------------------------------------- tower
// C# with a flat second. Mostly empty air: a drone, a far bell, glass and a drifting voice.
const tower = {
  bpm: 60, bar: 8, spb: 2, gain: 0.32, room: { len: 3.5, tone: 2200 }, echo: { beats: 1.5, fb: 0.4 },
  parts: {
    drone: { inst: 'drone', vol: 0.52, rev: 0.2 },
    bell: { inst: 'bell', vol: 0.56, pan: -0.3, rev: 0.8 },
    glass: { inst: 'glass', vol: 0.32, pan: 0.4, rev: 0.7, echo: 0.5 },
    voice: { inst: 'theremin', vol: 0.33, pan: 0.1, rev: 0.8, echo: 0.25 },
    low: { inst: 'ooh', vol: 0.17, rev: 0.7, att: 1.2, rel: 1.2 },
  },
  kit: { wind: [0.22, 0, 0.3], taiko: [0.27, 0, 0.6] },
  sections: [
    {
      name: 'A', chords: 'C#m | C#m | D/C# | C#m | A | G#sus4 G#',
      play: {
        drone: mel('C#2:8 | _:8 | _:8 | _:8 | A2:8 | G#2:8'),
        bell: mel('C#4:8 | r:8 | r:8 | C#4:8 | r:8 | r:8'),
        glass: mel('r:5 G#5:3 | r:2 E6:2 r:4 | r:3 A5:2 F#5:3 | r:8 | r:1 E5:2 r:2 C#6:3 | r:2 C#6:2 B#5:4'),
        voice: mel('r:8 | r:3 E4:2 G#4:3 | F#4:6 r:2 | r:4 E4:2 G#4:2 | A4:5 G#4:1 E4:2 | D#4:6 r:2'),
        low: mel('r:8 | r:8 | D3+A3:8 | C#3+G#3:8 | r:8 | r:8'),
      },
      drums: { wind: 'x....... | ........ | ........', taiko: '........ | o....... | ........' },
    },
    {
      name: 'B', chords: 'F#m | F#m | G/F# | F#m | D | G#7',
      play: {
        drone: mel('F#2:8 | _:8 | _:8 | _:8 | D2:8 | G#2:8'),
        bell: mel('F#3:8 | r:8 | r:8 | r:8 | D4:8 | r:8'),
        glass: mel('r:4 C#6:2 A5:2 | r:8 | r:2 B5:2 D6:4 | r:6 C#6:2 | r:8 | r:4 D#6:2 r:2'),
        voice: mel('r:8 | C#5:4 B4:1 A4:3 | B4:5 r:3 | A4:3 G#4:1 F#4:4 | r:2 F#4:2 A4:4 | G#4:3 F#4:1 D#4:4'),
        low: mel('r:8 | F#3+C#4:8 | G3+D4:8 | r:8 | F#3+A3:8 | F#3+C4:8'),
      },
      drums: { wind: '........ | x....... | ........', taiko: '........ | ........ | o.....g.' },
    },
  ],
};
// ---------------------------------------------------------------- hideout
// G minor. Creeping staccato bass and bassoon, then a muted horn over a harder groove.
const hidBass = 'R!:3 r:1 R:2 8:2 r:2 7:2 5:2 3:2 | R!:3 r:1 R:2 8:2 r:2 5:1 6:1 7:2 A:2';
const hideout = {
  bpm: 116, bar: 16, spb: 4, gain: 0.45, room: { len: 1.2, tone: 3000 },
  parts: {
    bass: { inst: 'pickbass', vol: 0.52, lo: 33, gate: 0.7 },
    reed: { inst: 'reed', vol: 0.54, pan: -0.15, rev: 0.2, gate: 0.6 },
    horn: { inst: 'muted', vol: 0.34, pan: 0.15, rev: 0.3, gate: 0.85 },
    clav: { inst: 'clav', vol: 0.15, pan: 0.4, rev: 0.15, lo: 55, nv: 3, gate: 0.6 },
    pizz: { inst: 'pizz', vol: 0.28, pan: -0.4, rev: 0.3 },
    str: { inst: 'strings', vol: 0.098, rev: 0.3, lo: 55, att: 0.3 },
  },
  kit: { kick: 0.44, snare: [0.15, 0, 0.15], snap: [0.17, 0.3, 0.3], hat: [0.067, -0.25], rim: [0.16, -0.3, 0.2], tomlo: [0.36, 0.2], tomhi: [0.23, -0.2] },
  sections: [
    {
      name: 'A', chords: 'Gm | Gm | Cm | D7 | Gm | Gm | Eb | D7',
      play: {
        bass: bass(hidBass),
        reed: mel(`
          G3:2 r:2 Bb3:2 r:1 C4:1 D4:2 r:2 C4:2 Bb3:2 | A3:2 Bb3:2 G3:4 r:8 |
          G3:2 r:2 C4:2 r:1 D4:1 Eb4:2 r:2 D4:2 C4:2 | D4:2 C4:2 A3:4 r:4 F#3:2 A3:2 |
          G3:2 r:2 Bb3:2 r:1 C4:1 D4:2 r:2 F4:2 D4:2 | G4:3 F4:1 D4:4 r:4 Bb3:2 D4:2 |
          Eb4:3 r:1 D4:2 Eb4:2 G4:4 Eb4:2 Bb3:2 | A3:3 r:1 C4:2 D4:2 F#4:4 r:4`),
        clav: comp('r:6 x:2 r:6 x:2 | r:10 x:2 r:4'),
        pizz: mel(`r:16 | r:8 D5:2 F5:2 G5:2 r:2 | r:16 | r:8 F#5:2 D5:2 r:4 | r:16 | r:8 G5:2 D5:2 r:4 | r:16 | r:12 A5:1 F#5:1 D5:2`),
      },
      drums: { kick: 'x......x..x.....', snap: '....x.......x...', hat: 'x.o.x.o.x.o.x.oo', rim: '................ | ...........x..x.' },
      fill: { snare: '............x.xx' },
    },
    {
      name: 'B', chords: 'Eb | F | Dm | Gm | Cm | D7 | Eb Cm | D7',
      play: {
        bass: bass('R!:2 R:2 8:2 R:2 r:2 R:2 5:2 8:2'),
        horn: mel(`
          Bb4:6 G4:2 Bb4:4 Eb5:4 | C5:6 A4:2 F4:4 r:2 A4:2 |
          A4:3 D5:3 F5:2 E5:2 D5:2 A4:4 | Bb4:8 r:4 G4:2 Bb4:2 |
          C5:6 Eb5:2 G5:4 Eb5:4 | F#5:6 D5:2 A4:4 C5:4 |
          Bb4:4 G4:4 C5:4 Eb5:4 | D5:8 r:2 C5:2 A4:2 F#4:2`),
        clav: comp('r:3 x:2 r:5 x:2 r:2 x:2'),
        str: pad(),
        reed: bass('r:8 R:2 r:2 5:2 r:2', { lo: 50, v: 0.6 }),
      },
      drums: { kick: 'x.....x.x.....x.', snare: '....x.......x..g', hat: 'xoxoxoxoxoxoxoxo' },
      fill: { snare: '....x...x.x.....', tomhi: '............xx..', tomlo: '..............xx', hat: 'xoxoxoxo........' },
    },
  ],
};

// ---------------------------------------------------------------- ship
// F major swing for a sunny deck. Vibraphone and clarinet over walking bass and brushes.
const ship = {
  bpm: 138, bar: 8, spb: 2, swing: 0.32, gain: 0.52, room: { len: 1.3, tone: 3500 },
  parts: {
    vib: { inst: 'vibes', vol: 0.42, pan: 0.2, rev: 0.3 },
    clar: { inst: 'clarinet', vol: 0.32, pan: -0.2, rev: 0.25, gate: 0.9 },
    keys: { inst: 'epiano', vol: 0.12, pan: -0.3, rev: 0.2, lo: 53, nv: 4 },
    bass: { inst: 'upright', vol: 0.45, lo: 34 },
  },
  kit: { ride: [0.049, 0.35], brush: [0.075, -0.1, 0.1], hat: [0.042, -0.3], softkick: 0.32 },
  sections: [
    {
      name: 'A', chords: 'F6 | D7 | Gm7 | C7 | Am7 | D7 | Gm7 C7 | F6 C7',
      play: {
        vib: mel(`
          r:1 A4:1 C5:1 D5:2 F5:1 E5:1 D5:1 | C5:3 A4:1 F#4:2 r:1 A4:1 |
          Bb4:2 D5:1 F5:2 D5:1 Bb4:2 | G4:1 r:1 E5:3 r:1 D5:1 C5:1 |
          E5:2 G5:1 E5:2 C5:1 A4:2 | F#5:3 E5:1 D5:1 C5:1 A4:2 |
          Bb4:2 D5:2 E5:1 G5:2 E5:1 | F5:3 r:2 C5:1 Bb4:1 G4:1`),
        keys: comp('x:3 x:2 r:3 | r:3 x:2 r:1 x:2'),
        bass: mel(`
          F2:2 A2 C3 A2 | D3 C3 A2 F#2 | G2 Bb2 D3 C#3 | C3 Bb2 G2 Bb2 |
          A2 C3 E3 Eb3 | D3 C3 A2 F#2 | G2 Bb2 C3 E2 | F2 A2 G2 C3`),
      },
      alt: { clar: mel('r:8 | r:4 r:1 C5:1 D5:1 C5:1 | r:8 | r:5 G4:1 A4:1 Bb4:1 | A4:6 r:2 | r:8 | r:8 | r:4 E4:2 G4:2', { v: 0.7 }) },
      drums: { ride: 'x.xxx.xx', brush: '..x...x.', hat: '..o...o.', softkick: 'o...g...' },
    },
    {
      name: 'B', chords: 'Bbmaj7 | Bbm6 | Am7 | D7 | G7 | G7 | Gm7 | C7',
      play: {
        clar: mel(`
          D5:3 F5:1 A5:3 G5:1 | F5:3 Db5:1 Bb4:4 |
          C5:1 E5:1 G5:2 E5:1 C5:1 A4:2 | F#4:1 A4:1 C5:2 E5:1 Eb5:1 D5:2 |
          B4:3 D5:1 F5:2 D5:2 | G5:3 F5:1 D5:2 B4:2 |
          Bb4:2 D5:2 F5:3 D5:1 | E5:4 r:2 C5:1 Bb4:1`),
        vib: arp('r:4 3:1 4 5:2 | r:8', { lo: 60, v: 0.5 }),
        keys: comp('x:2 r:1 x:3 r:2 | r:2 x:2 r:2 x:2'),
        bass: mel(`
          Bb2:2 C3 D3 C3 | Bb2 Db3 F2 G2 | A2 C3 E3 Eb3 | D3 C3 A2 F#2 |
          G2 B2 D3 F2 | G2 D3 B2 A2 | G2 A2 Bb2 D3 | C3 Bb2 G2 E2`),
      },
      drums: { ride: 'x.xxx.xx', brush: '..x..ox.', hat: '..o...o.', softkick: 'o..g..g.' },
      fill: { brush: '..x.xoxx' },
    },
  ],
};
// ---------------------------------------------------------------- surf
// D major in a rolling 12/8. Harp swells under a long flute line; strings carry the second half.
const roll = '0:1 1 2 3 4 3 2 3 4 5 4 2';
const surf = {
  bpm: 104, bar: 12, spb: 3, gain: 0.52, room: { len: 2.4, tone: 3200 }, echo: { beats: 1.5, fb: 0.25 },
  parts: {
    flute: { inst: 'flute', vol: 0.32, pan: 0.1, rev: 0.4, echo: 0.15, att: 0.07, rel: 0.2 },
    viol: { inst: 'strings', vol: 0.4, pan: -0.1, rev: 0.45, att: 0.1 },
    harp: { inst: 'harp', vol: 0.17, pan: -0.35, rev: 0.35, lo: 50, root: true, gate: 2.5, rel: 0.35 },
    pad: { inst: 'pad', vol: 0.11, pan: 0.25, rev: 0.4, lo: 55, rel: 0.5 },
    bass: { inst: 'softbass', vol: 0.26, lo: 38, gate: 0.95 },
    bell: { inst: 'celesta', vol: 0.15, pan: 0.45, rev: 0.5, echo: 0.4, lo: 67 },
  },
  kit: { wave: [0.11, 0, 0.2], shaker: [0.038, 0.3], softkick: 0.32, rim: [0.1, -0.2, 0.4] },
  sections: [
    {
      name: 'A', chords: 'D | E/D | Bm7 | Gmaj7 | D/F# | Em7 | Gmaj7 | Asus4 A',
      play: {
        flute: mel(`
          A4:2 D5:1 F#5:5 E5:1 D5:2 E5:1 | G#5:6 E5:3 B4:3 |
          D5:2 F#5:1 A5:5 F#5:1 E5:2 D5:1 | F#5:9 r:3 |
          A5:3 F#5:2 E5:1 D5:3 F#5:3 | G5:5 F#5:1 E5:3 B4:3 |
          D5:2 E5:1 F#5:3 B5:3 A5:2 F#5:1 | E5:9 r:1 A4:2`),
        harp: arp(roll),
        pad: pad(),
        bass: bass('R:8 5:4'),
      },
      alt: { bell: arp('r:6 2:3 4:3 | r:12') },
      drums: { wave: 'x........... | ............', shaker: 'o.gx.oo.gx.o' },
    },
    {
      name: 'B', chords: 'G | A | F#m7 | Bm7 | Em7 | F#m7 | G A | Asus4 A7',
      play: {
        viol: mel(`
          B4:3 D5:3 G5:5 F#5:1 | E5:6 C#5:3 E5:3 |
          A5:5 G5:1 F#5:3 C#5:3 | D5:9 r:1 D5:1 E5:1 |
          G5:5 F#5:1 E5:3 G5:3 | A5:6 F#5:3 E5:3 |
          D5:3 B4:3 C#5:3 E5:3 | D5:6 C#5:6`),
        bell: arp('2:3 1 3:6 | 4:6 3:6'),
        harp: arp('0:1 2 3 4 5 4 1 2 3 4 5 3'),
        pad: pad({ v: 1.2 }),
        bass: bass('R:5 R:1 5:3 R:3'),
      },
      drums: { wave: 'x........... | ............', shaker: 'o.gx.oo.gx.o', softkick: 'x.....o.....', rim: '...x.....x..' },
    },
  ],
};

// ---------------------------------------------------------------- safari
// G mixolydian. Interlocking marimba and kalimba, hand drums, and a bouncy pan flute.
const safA = `
  D5:2 G5:2 r:2 G5:1 A5:1 B5:3 A5:1 G5:2 r:2 | E5:2 G5:2 D5:4 r:4 B4:2 D5:2 |
  C5:2 F5:2 r:2 F5:1 G5:1 A5:3 G5:1 F5:2 r:2 | E5:3 D5:1 C5:4 r:4 G4:2 C5:2 |
  D5:2 G5:2 r:2 G5:1 A5:1 B5:3 A5:1 B5:2 D6:2 | C6:2 B5:2 G5:4 r:2 E5:2 G5:2 E5:2 |
  F5:3 E5:1 C5:4 E5:3 D5:1 C5:2 E5:2 | D5:6 r:2 F#5:2 E5:2 D5:2 r:2`;
const safari = {
  bpm: 118, bar: 16, spb: 4, gain: 0.5, room: { len: 1.1, tone: 3500 },
  parts: {
    pan: { inst: 'panflute', vol: 0.4, pan: 0.1, rev: 0.25, gate: 0.85 },
    mar: { inst: 'marimba', vol: 0.3, pan: -0.4, rev: 0.15, lo: 55, root: true },
    kal: { inst: 'kalimba', vol: 0.23, pan: 0.4, rev: 0.25, lo: 62 },
    steel: { inst: 'steel', vol: 0.35, pan: -0.1, rev: 0.25 },
    bass: { inst: 'upright', vol: 0.43, lo: 38, gate: 0.8 },
  },
  kit: { conga: [0.24, -0.3, 0.1], bongo: [0.16, 0.35, 0.1], log: [0.19, 0.15, 0.1], shaker: [0.048, 0.2], taiko: [0.3, 0, 0.1], block: [0.095, -0.5, 0.2] },
  sections: [
    {
      name: 'A', chords: 'G | G | F | C | G | Em | F C | D',
      play: {
        pan: mel(safA),
        mar: arp('0:3 2:3 3:2 4:3 3:3 2:2'),
        bass: bass('R:3 r:3 5:2 R:3 r:1 8:2 5:2'),
      },
      alt: { kal: arp('r:4 2:2 r:4 1:2 r:2 3:2') },
      drums: { conga: 'x..x..x...x.x.o.', bongo: '..o..o..x..o..xx', shaker: 'x.o.x.oox.o.x.o.', taiko: 'x.........o.....', block: '...x..x.....x...' },
      fill: { bongo: '..o..o..x.x.xxxx', conga: 'x..x..x.x..x....' },
    },
    {
      name: 'B', chords: 'C | D | Bm | Em | Am | C | D | D7',
      play: {
        steel: mel(`
          G5:3 E5:3 G5:2 C6:2 r:2 B5:2 G5:2 | A5:3 F#5:3 A5:2 D6:4 r:2 A5:2 |
          B5:2 r:1 A5:1 F#5:2 D5:2 F#5:3 A5:3 B5:2 | G5:3 F#5:1 E5:6 r:6 |
          A5:3 B5:1 C6:2 A5:2 r:2 E5:2 A5:2 C6:2 | B5:1 C6:2 G5:3 E5:2 G5:4 E5:2 G5:2 |
          F#5:3 G5:1 A5:2 D6:4 A5:2 F#5:2 A5:2 | C6:3 A5:3 F#5:2 D5:4 r:4`),
        kal: arp('0:3 2:3 1:2 3:3 2:3 1:2'),
        mar: arp('0:2 r:1 2:1 3:2 2:2 r:2 3:2 4:2 3:2', { v: 0.8 }),
        bass: bass('R:3 5:3 8:2 R:3 5:3 3:2'),
        pan: mel('r:16 | r:16 | r:16 | r:10 G5:2 A5:2 B5:2 | r:16 | r:16 | r:16 | r:12 E5:1 F#5:1 A5:2', { v: 0.7 }),
      },
      drums: { conga: 'x..x..x.x..x..x.', bongo: 'o.x..ox.o.x..oxx', log: 'x.....x.....x...', shaker: 'x.o.x.oox.o.x.o.', taiko: 'x.......x.....o.' },
      fill: { log: 'x.....x.x.x.x.x.', conga: 'x..x..x..x.x.xxx' },
    },
  ],
};
// ---------------------------------------------------------------- league
// B minor at full tilt. Galloping bass, racing string ostinato and a cutting synth lead.
const gallop = 'R!:2 R:2 R:1 R:1 8:2 R:2 R:2 5:2 8:2';
const race = '0:2 2:1 3:1 2:2 4:2 3:2 2:1 3:1 1:2 2:2';
const leagueA = `
          B4:3 D5:3 F#5:4 E5:2 D5:2 C#5:2 | D5:3 B4:3 F#4:6 r:2 F#4:2 |
          G4:3 B4:3 D5:4 G5:4 F#5:2 | E5:6 C#5:2 A4:4 r:2 C#5:2 |
          F#5:3 E5:3 D5:4 F#5:2 B5:4 | A5:3 F#5:3 D5:6 E5:2 F#5:2 |
          G5:6 E5:2 F#5:6 C#5:2 | A#4:4 C#5:4 E5:4 F#5:4`;
const league = {
  bpm: 168, bar: 16, spb: 4, gain: 0.49, room: { len: 1.2, tone: 3500 }, echo: { beats: 0.75, fb: 0.22 },
  parts: {
    lead: { inst: 'lead', vol: 0.47, pan: 0.05, rev: 0.2, echo: 0.15, gate: 0.92 },
    dbl: { inst: 'brass', vol: 0.25, pan: -0.2, rev: 0.2, gate: 0.92 },
    ost: { inst: 'spiccato', vol: 0.16, pan: -0.4, rev: 0.15, lo: 55, root: true },
    stab: { inst: 'stab', vol: 0.14, pan: 0.4, rev: 0.2, lo: 57 },
    str: { inst: 'strings', vol: 0.11, pan: 0.2, rev: 0.3, lo: 55, att: 0.05 },
    bass: { inst: 'synthbass', vol: 0.41, lo: 36, gate: 0.85 },
  },
  kit: { kick: 0.52, snare: [0.17, 0, 0.15], hat: [0.075, 0.3], ohat: [0.052, 0.3], crash: [0.085, -0.3], tomlo: [0.41, 0.3], tomhi: [0.26, -0.3] },
  sections: [
    {
      name: 'A', chords: 'Bm | Bm | G | A | Bm | Bm | Em F# | F#7',
      play: {
        lead: mel(leagueA),
        ost: arp(race),
        stab: comp('x:3 r:3 x:3 r:7 | r:10 x:2 r:2 x:2'),
        bass: bass(gallop),
      },
      alt: { dbl: mel(leagueA, { tr: -12 }) },
      drums: { kick: 'x.....x.x.x.....', snare: '....X.......X..g', hat: 'x.x.x.x.x.x.x.x.' },
      first: { crash: 'x...............' },
      fill: { snare: '....X...x.x.....', tomhi: '............xx..', tomlo: '..............xX', hat: 'x.x.x.x.........' },
    },
    {
      name: 'B', chords: 'G | A | F#m | Bm | G | A | C | F#7',
      play: {
        lead: mel(`
          B5:6 A5:2 G5:4 D5:4 | C#5:2 E5:2 A5:8 G5:2 E5:2 |
          F#5:6 E5:2 C#5:4 A4:4 | B4:2 D5:2 F#5:8 r:2 F#5:2 |
          G5:3 D5:3 G5:2 B5:6 G5:2 | A5:3 G5:3 E5:2 C#5:4 E5:4 |
          G5:6 E5:2 C5:4 E5:4 | F#5:8 E5:2 C#5:2 A#4:2 C#5:2`),
        dbl: mel(`
          G4:8 D4:8 | E4:8 C#5:8 | A4:8 F#4:8 | F#4:8 B4:8 |
          B4:8 D5:8 | C#5:8 A4:8 | E4:8 G4:8 | A#4:8 F#4:8`),
        ost: arp('0:2 3:2 2:2 4:2 0:2 3:2 2:2 3:2'),
        str: pad(),
        bass: bass('R!:2 8:2 R:2 8:2 R:2 8:2 R:2 8:2'),
      },
      drums: { kick: 'x...x...x...x.x.', snare: '....X..g....X...', hat: 'x...x...x...x...', ohat: '..x...x...x...x.' },
      first: { crash: 'x...............' },
      fill: { snare: '....X...x.xxx.XX', kick: 'x...x...x.......', ohat: '..x...x.........' },
    },
  ],
};

// ---------------------------------------------------------------- champion
// D minor, orchestral. Brass theme over hammering strings, then a soaring choir-backed answer.
const champA = `
  D5:6 A4:2 D5:4 F5:4 | F5:3 E5:1 D5:4 Bb4:6 C5:2 |
  E5:6 C5:2 G5:6 E5:2 | F5:4 E5:2 D5:2 A4:8 |
  D5:6 A4:2 D5:4 A5:4 | Bb5:6 A5:2 F5:4 D5:4 |
  G5:6 F5:2 Eb5:4 G5:4 | A5:8 G5:2 E5:2 C#5:4`;
const hammer = '0:2 0:2 2:2 0:1 0:1 3:2 0:2 2:2 1:2';
const champion = {
  bpm: 152, bar: 16, spb: 4, gain: 0.43, room: { len: 2.2, tone: 3200 },
  parts: {
    brass: { inst: 'brass', vol: 0.55, pan: -0.15, rev: 0.3, gate: 0.93 },
    horns: { inst: 'horn', vol: 0.27, pan: 0.25, rev: 0.35 },
    viol: { inst: 'strings', vol: 0.43, pan: 0.1, rev: 0.35, att: 0.05, rel: 0.2 },
    choir: { inst: 'choir', vol: 0.092, rev: 0.45, lo: 57, att: 0.12, rel: 0.3 },
    ost: { inst: 'spiccato', vol: 0.18, pan: -0.35, rev: 0.2, lo: 50, root: true },
    bass: { inst: 'pickbass', vol: 0.39, lo: 36, gate: 0.8 },
  },
  kit: { taiko: [0.42, 0, 0.25], kick: 0.35, snare: [0.15, 0.05, 0.3], hat: [0.06, 0.35], crash: [0.085, 0.3, 0.2], tomlo: [0.36, -0.25, 0.2], tomhi: [0.23, 0.25, 0.2], swell: [0.12, 0, 0.2] },
  sections: [
    {
      name: 'A', chords: 'Dm | Bb | C | Dm | Dm | Bb | Eb | A7',
      play: {
        brass: mel(champA),
        horns: mel(champA, { tr: -12, v: 0.8 }),
        choir: pad(),
        ost: arp(hammer),
        bass: bass('R!:3 R:3 R:2 R:3 R:3 5:2'),
      },
      drums: { taiko: 'X.....x...x.....', kick: 'x.......x.......', snare: '....x.......X.oo', hat: '..x...x...x...x.' },
      first: { crash: 'x...............' },
      fill: { snare: '....x...x.x.xxXX', tomlo: '........x..x..x.', swell: 'x...............' },
    },
    {
      name: 'B', chords: 'Bb | C | Am | Dm | Gm | C | F A | Bb A7',
      play: {
        viol: mel(`
          F5:8 E5:2 F5:2 D5:4 | E5:6 G5:2 C6:8 |
          C6:6 B5:2 A5:4 E5:4 | F5:4 A5:4 D6:8 |
          D6:6 C6:2 Bb5:4 G5:4 | E5:4 G5:4 C6:6 Bb5:2 |
          A5:8 A5:4 G5:2 E5:2 | F5:8 E5:4 C#5:4`),
        brass: mel(`
          Bb4:3 Bb4:1 Bb4:4 r:4 F4:2 Bb4:2 | G4:3 G4:1 G4:4 r:8 |
          A4:3 A4:1 A4:4 r:4 E4:2 A4:2 | A4:3 A4:1 A4:4 r:8 |
          Bb4:3 Bb4:1 Bb4:4 G4:8 | G4:3 G4:1 G4:4 E4:8 |
          A4:8 A4:8 | Bb4:8 A4:4 G4:4`, { v: 0.8 }),
        horns: mel('D4:16 | E4:16 | C4:16 | D4:16 | D4:16 | C4:16 | C4:8 C#4:8 | D4:8 C#4:8', { v: 0.8 }),
        choir: pad({ v: 1.3, lo: 60 }),
        ost: arp('0:2 2:2 3:2 2:2 4:2 3:2 2:2 1:2'),
        bass: bass('R!:2 R:2 8:2 R:2 R:3 R:3 5:2'),
      },
      drums: { taiko: 'X..x..x.X...x.x.', kick: 'x...x...x...x...', snare: '....X.......X..o', },
      first: { crash: 'x...............' },
      fill: { snare: '....X...xxxxXXXX', tomhi: '........x.x.....', tomlo: '............x.x.' },
    },
  ],
};

// ---------------------------------------------------------------- hall of fame
// E flat major. A warm horn theme over flowing piano, swelling into full strings and choir.
const hofA = `
  Bb4:6 G4:2 Eb5:8 | D5:6 C5:2 Bb4:8 |
  C5:4 Eb5:4 G5:6 F5:2 | Eb5:12 r:4 |
  Bb4:6 Eb5:2 G5:8 | Ab5:6 G5:2 F5:4 Eb5:4 |
  F5:6 Eb5:2 C5:4 Ab4:4 | Bb4:12 r:4`;
const flow = '0:2 2 3 4 5 4 3 2';
const halloffame = {
  bpm: 84, bar: 16, spb: 4, gain: 0.48, room: { len: 2.6, tone: 3000 },
  parts: {
    horn: { inst: 'horn', vol: 0.45, pan: -0.1, rev: 0.4 },
    viol: { inst: 'strings', vol: 0.47, pan: 0.1, rev: 0.45, att: 0.12 },
    piano: { inst: 'piano', vol: 0.24, pan: -0.3, rev: 0.35, lo: 50, root: true, gate: 1.5, rel: 0.4 },
    str: { inst: 'strings', vol: 0.14, pan: 0.3, rev: 0.4, lo: 55, att: 0.5, rel: 0.4 },
    choir: { inst: 'choir', vol: 0.11, rev: 0.5, lo: 58, att: 0.5, rel: 0.4 },
    bass: { inst: 'cello', vol: 0.27, rev: 0.25, lo: 38 },
    glock: { inst: 'celesta', vol: 0.15, pan: 0.4, rev: 0.5 },
  },
  kit: { taiko: [0.27, 0, 0.3], tomlo: [0.23, 0, 0.3], crash: [0.06, 0.2, 0.3], tri: [0.03, 0.4, 0.3] },
  sections: [
    {
      name: 'A', chords: 'Eb | Bb/D | Cm | Ab | Eb/G | Ab | Fm7 | Bbsus4 Bb',
      play: {
        horn: mel(hofA, { tr: -12 }),
        piano: arp(flow),
        str: pad(),
        bass: bass('R:16'),
      },
      alt: { glock: mel(hofA, { v: 0.9 }) },
      drums: { tri: 'x............... | ................ | ................ | ................' },
      fill: { tomlo: '........g.g.o.ox' },
    },
    {
      name: 'B', chords: 'Cm | Gm/Bb | Ab | Eb/G | Fm7 | G7 | Cm Ab | Bbsus4 Bb7',
      play: {
        viol: mel(`
          G5:6 Eb5:2 C5:4 Eb5:4 | D5:6 G5:2 Bb5:8 |
          C6:6 Bb5:2 Ab5:4 Eb5:4 | G5:12 F5:2 Eb5:2 |
          F5:4 Ab5:4 C6:6 Ab5:2 | B5:8 G5:4 D5:4 |
          Eb5:6 G5:2 Ab5:8 | F5:8 D5:4 F5:4`),
        horn: mel(`
          Eb4:8 G4:8 | G4:8 D4:8 | Eb4:8 C4:8 | Bb3:8 Eb4:8 |
          C4:8 F4:8 | D4:8 F4:8 | G4:8 Eb4:8 | Eb4:8 D4:8`, { v: 0.75 }),
        piano: arp('0:2 2 3 5 4 5 3 4'),
        str: pad({ nv: 2 }),
        choir: pad(),
        bass: bass('R:16'),
        glock: mel('r:16 | r:8 G5:2 Bb5:2 D6:4 | r:16 | r:8 Eb6:2 Bb5:2 G5:4 | r:16 | r:16 | r:16 | r:16'),
      },
      drums: { taiko: 'x.........o.....' },
      first: { crash: 'x...............' },
      fill: { tomlo: '........o.o.ooxx' },
    },
  ],
};

export const SONGS = { lavender, tower, hideout, ship, surf, safari, league, champion, halloffame };
