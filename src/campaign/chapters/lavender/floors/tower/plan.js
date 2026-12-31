import { G } from '../../../../../state.js';
import { at, N, S, E, W } from '../../layout/util.js';
import { F } from '../../layout/flags.js';

// Plans of the added floors of Pokémon Tower. Rectangles are [x0, z0, x1, z1].
// `graves` and `solids` are cut out of the floor. `way` is the worn path between the stairs.

const has = (k) => !!G.S?.flags?.[k];
/** The keepers' stair between 1F and 6F opens once the ghost on 7F has been seen. */
export const stairOpen = () => has(F.ghost) || has(F.revealed) || has(F.marowak) || has(F.flute);
export const calm = () => has(F.marowak) || has(F.flute);

// ---------- 1F: entrance hall, a memorial chapel to the west and a waiting room to the east ----------
export const F1 = {
  door: [-4, 11], up: [5, -10],
  hall: [-11, -12, 11, 13],
  chapel: [-24, -8, -14, 6], chapelNeck: [-15, -2, -10, 2],
  lounge: [14, -7, 24, 7], loungeNeck: [10, -3, 15, 1],
  desk: [4, 6.2, 11, 7.2], // reception counter, with returns that close off the space behind it
  deskBack: [4, 3, 11, 3.8],
  altar: [-21.5, -8, -16.5, -5.8],
  graves: [],
  way: [[-4, 10], [-4, 3], [-1, -3], [5, -6], [5, -10]],
  spots: {
    reception: [7.5, 5.4, S],
    board: [-6, -10.8],
    m1: at(-8.5, 6, -4, 7),
    mon: at(-7.6, 7.6, -4, 8),
    m2: [-20.5, -4.3, N],
    altar: [-18, -4.8],
    m3: at(16.5, 4.5, 20, 2),
    gate: [19, -5.8],
  },
  arrive: [19, -2.8, S],
};
F1.rooms = [F1.hall, F1.chapelNeck, F1.chapel, F1.loungeNeck, F1.lounge];
F1.solids = [F1.altar]; // the counter uses colliders, so the receptionist can stand behind it

// ---------- 3F: hall of candles around a great votive pyramid, with the candle keeper's shrine ----------
export const F3 = {
  down: [10, 13], up: [-10, -13],
  hall: [-15, -15, 15, 15],
  shrine: [18, -7, 28, 4], shrineNeck: [14, -3, 19, 1],
  vestry: [-27, -3, -18, 7], vestryNeck: [-19, 0, -14, 4],
  pyramid: [-2.5, -2.5, 2.5, 2.5],
  altar: [21.5, -7, 24.5, -4.6],
  graves: [
    [-2, 6, 15, 8], // south row, open on the west
    [-15, -8, 2, -6], // north row, open on the east
    [-12, -3.5, -8, -1.5], [-12, 6, -9, 8],
    [8, -12.5, 12, -10.5], [8.5, 1, 12.5, 3],
  ],
  way: [[10, 10.5], [-4, 10.5], [-5.5, 6], [-5.5, -3], [-4, -4.3], [4.5, -4.3], [5, -10.5], [-10, -10.5]],
  spots: {
    altar: [23, -3.8],
    keeper: at(20, -4, 22, 0),
    pyramid: [0, 3.4],
    trainer: [-24.5, 5, N],
    mourner: [-10, -0.3, N],
  },
};
F3.rooms = [F3.hall, F3.shrineNeck, F3.shrine, F3.vestryNeck, F3.vestry];
F3.solids = [F3.pyramid, F3.altar];

// ---------- 4F: long rows of whispering graves and a crypt behind a curtain ----------
export const F4 = {
  down: [-13, 13], up: [13, -13],
  hall: [-17, -15, 17, 15],
  crypt: [-28, -13, -20, -5], cryptNeck: [-21, -11, -16, -7],
  shrine: [20, 3, 29, 13], shrineNeck: [16, 6, 21, 10],
  graves: [
    [-9, -4, -7, 15], // west row, open on the north
    [2, -15, 4, 6], // east row, open on the south
    [-3.5, 1, -1.5, 10],
    [-7, -12.5, -2, -10.5],
    [9, -4, 11, 4],
    [-15, -2, -13, 5],
  ],
  way: [[-11, 11], [-11, -6.5], [0, -6.5], [0, 9], [6.5, 9], [6.5, -7], [13, -10]],
  spots: {
    trainer: [26, 11.2, N],
    whisper: [-2.5, 11],
    crypt: [-25.5, -9],
    visitor: [12.2, 0, W],
  },
};
F4.rooms = [F4.hall, F4.cryptNeck, F4.crypt, F4.shrineNeck, F4.shrine];
F4.solids = [];

// ---------- 6F: a gallery around a sealed mausoleum, with the keepers' stair beside the way up ----------
export const F6 = {
  down: [-11, 12], up: [2, -12],
  hall: [-15, -14, 15, 14],
  core: [-5, -5, 5, 5],
  landing: [18, -14, 26, -6], landingNeck: [14, -12, 19, -8],
  ossuary: [18, 4, 28, 14], ossuaryNeck: [14, 7, 19, 11],
  graves: [
    [-15, 3, -5, 5], // closes the west side of the ring
    [5, -5, 10, -3], // bends the way round to the east
    [-10, -5, -8, 1],
    [-4, 11, 5, 13],
    [-12, -11, -5, -9],
  ],
  way: [[-11, 10], [-7, 7.5], [8, 7.5], [12.5, 2], [12.5, -8], [4, -9], [2, -10.5]],
  spots: {
    gate: [22, -12.8],
    seal: [0, 5.9],
    trainer: [25.5, 12, W],
    medium: at(-12.5, -2, -10, -2),
  },
  arrive: [22, -9.8, S],
};
F6.rooms = [[-15, -14, 15, -5], [-15, 5, 15, 14], [-15, -6, -5, 6], [5, -6, 15, 6], F6.landingNeck, F6.landing, F6.ossuaryNeck, F6.ossuary];
F6.solids = [];
