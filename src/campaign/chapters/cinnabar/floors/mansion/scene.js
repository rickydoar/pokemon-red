import { floor } from '../../scene/mansion.js';
import { UPPER_AT } from './layout.js';
import { GUEST, buildGuest } from './scene/guest.js';
import { ATTIC, buildAttic } from './scene/attic.js';

// Scenery of the added floors of the Pokémon Mansion, keyed by area id.
export default {
  mansion_2f: { ...floor('mansion_2f', GUEST, buildGuest, { statues: ['fox', 'cat', 'hound', 'horn'], stone: { col: 0xc0b6aa, base: 0x8a8088 } }), table: UPPER_AT.f2 },
  mansion_3f: { ...floor('mansion_3f', ATTIC, buildAttic, { statues: ['hound', 'psy', 'cat'], stone: { col: 0xb4b0b4, base: 0x6e6a7c } }), table: UPPER_AT.f3 },
};
