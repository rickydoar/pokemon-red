import { toward } from '../../util.js';

// Floor plans of the mansion's upper storeys. layout/mansion.js folds them into FLOORS, so they share
// its switch, shutters and statue guidance. No imports from that file, which reads this one.
//
// Each floor asks for one flip on the usual way through and two at most. Every group of rooms that a
// switch state can seal off holds a statue.

export const UPPER = {
  // 2F: blue shutter into the guest suite, then orange up to the attic stairs.
  mansion_2f: {
    tag: '2', hint: 'Find the attic stairs past the east bedroom', way: 'The attic stairs lie past the east bedroom',
    rooms: {
      landing: [-6, 6, 6, 16],
      hall: [-7, -8, 7, 4],
      suite: [9, -8, 21, 4],
      stairs: [9, -20, 21, -10],
      bath: [-19, -8, -9, 3],
      nursery: [-18, 7, -8, 16],
      music: [-7, -20, 7, -10],
    },
    doors: [
      ['landing', 'hall', 0, 5, 'z'],
      ['hall', 'suite', 8, -2, 'x', 'a'],
      ['suite', 'stairs', 15, -9, 'z', 'b'],
      ['hall', 'bath', -8, -2, 'x'],
      ['landing', 'nursery', -7, 11.5, 'x'],
      ['hall', 'music', 0, -9, 'z', 'b'],
    ],
    statues: { hall: [-4.5, -5.8], suite: [11.2, 1.8], stairs: [11.2, -12.2], music: [4.8, -17.8] },
    entry: 'landing', exit: 'stairs',
    quiet: ['landing', 'stairs'],
  },
  // 3F: orange shutter into the study, then blue to the long stairwell down to the laboratory.
  mansion_3f: {
    tag: '3', hint: 'Take the stairwell west of the study down to B1F', way: 'The way down lies west of the founder\'s study',
    rooms: {
      landing: [8, 4, 18, 14],
      loft: [-8, 4, 6, 14],
      study: [-8, -10, 6, 2],
      shaft: [-22, -10, -10, 2],
      lookout: [-20, 4, -10, 14],
      store: [8, -10, 18, 2],
    },
    doors: [
      ['landing', 'loft', 7, 9, 'x'],
      ['loft', 'study', -1, 3, 'z', 'b'],
      ['study', 'shaft', -9, -4, 'x', 'a'],
      ['loft', 'lookout', -9, 9, 'x'],
      ['study', 'store', 7, -4, 'x'],
    ],
    statues: { loft: [-5.8, 6], study: [3.8, -8], shaft: [-12.2, 0] },
    entry: 'landing', exit: 'shaft',
    quiet: ['landing', 'shaft'],
  },
};

/** Spots shared by story and scenery. */
export const UPPER_AT = {
  f2: {
    back: [0, 15], next: [16, -18.5],
    trainer: toward(-2, -15.5, -7, -15.5),
    tub: [-15, -4.5],
    guest: toward(-11.5, 0.8, -8, -1),
    note: [-14.5, 8.2],
    note2: [19.5, -5.5],
    mon: toward(-15.5, 13.5, -10, 12),
  },
  f3: {
    back: [13, 13], next: [-17, -8.5],
    trainer: toward(13.5, -5, 17, -5),
    note: [-3, -8.8],
    note2: [3.5, 12.8],
    scope: [-17.5, 7],
  },
  chute: [20.2, -11.6],
};
