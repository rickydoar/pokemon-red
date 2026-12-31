import { stairs, shortcut } from '../../../../dungeons/kit.js';
import { N, S } from '../../util.js';
import { FLOORS, plan, common, roomAt } from '../../layout/mansion.js';
import { UPPER_AT } from './layout.js';

// Added floors of the Pokémon Mansion. Pure data and story, usable in Node.
// Statues and shutters come from layout/mansion.js and story/mansion.js.

const { f2, f3 } = UPPER_AT;
const desk = ([x, z]) => [x, z, 1.0, 0.6];

function floor(id, at, o) {
  const F = FLOORS[id], p = plan(id);
  return {
    ...common, ...p, name: 'Pokémon Mansion', wildRate: 0.25,
    wild: (x, z) => !F.quiet.includes(roomAt(id, x, z)),
    ...o,
    solids: [...p.solids, desk(at.note), desk(at.note2), ...(o.solids || [])],
  };
}

export const areas = {
  mansion_2f: floor('mansion_2f', f2, {
    exits: stairs('mansion_2f', { at: f2.back, yaw: N, back: 3 }, { at: f2.next, yaw: S, back: 3.5 }),
    solids: [[f2.tub[0], f2.tub[1], 1.7, 1.1]],
    enc: [['koffing', 38, 41, 20], ['grimer', 38, 41, 18], ['growlithe', 38, 41, 16], ['vulpix', 38, 41, 16], ['raticate', 38, 41, 12], ['ponyta', 39, 41, 10], ['muk', 41, 42, 4]],
    roam: [[1, -1, 3], [14, -1, 2.5]],
    places: [
      { id: 'cin_fl_m_bath', at: [-13, -1], r: 4, name: 'Old Bathroom', sub: 'The taps ran dry long ago' },
      { id: 'cin_fl_m_music', at: [0, -14], r: 4, name: 'Music Room', sub: 'One last song, left unfinished' },
    ],
    finds: [
      { id: 'cin_fl_m_f_music', at: [-5.5, -18.5], item: 'firestone' },
      { id: 'cin_fl_m_f_bath', at: [-15.5, 0], item: 'hyperpotion', n: 2 },
      { id: 'cin_fl_m_f_nursery', at: [-10, 14.6], item: 'revive', n: 2, hide: 'crate' },
    ],
  }),
  mansion_3f: floor('mansion_3f', f3, {
    env: { ...common.env, sunColor: 0xffc8a0, ambSky: [0.42, 0.38, 0.52], background: 0x120f12 },
    exits: stairs('mansion_3f', { at: f3.back, yaw: N, back: 3 }, { at: f3.next, yaw: S, back: 3.5, floorLabel: 'Descend the long stairwell to B1F' }),
    solids: [[f3.scope[0], f3.scope[1], 0.8]],
    enc: [['grimer', 39, 42, 18], ['koffing', 39, 42, 16], ['muk', 40, 42, 10], ['weezing', 40, 42, 10], ['haunter', 39, 41, 12], ['ponyta', 39, 42, 12], ['raticate', 39, 42, 10], ['kadabra', 40, 41, 5]],
    roam: [[0, 9, 3], [-1, -3, 2.5]],
    places: [
      { id: 'cin_fl_m_study', at: [-1, -3], r: 4.5, name: "The Founder's Study", sub: 'Where the project was first sketched' },
      { id: 'cin_fl_m_shaft', at: [-16, -3], r: 4, name: 'Hidden Stairwell', sub: 'Cold air rises from far below', map: false },
    ],
    finds: [
      { id: 'cin_fl_m_f_store', at: [16.5, -8.5], item: 'rarecandy' },
      { id: 'cin_fl_m_f_lookout', at: [-18.5, 12.5], item: 'ultraball', n: 5, hide: 'barrel' },
    ],
  }),
};

export function story(api) {
  const { say, flag } = api, A = 'mansion_2f', B = 'mansion_3f';
  const o = { biome: 'mansion', sight: 5.5, turn: false, smart: 0.55 };
  const note = (area, id, label, at, ...lines) => api.spot(area, id, label, at, () => say('', ...lines), { r: 2.8 });

  // ---------- 2F ----------
  api.once(A, 'cin_fl_m_in2', [0, 12], 5, () => say('', 'Guest rooms line the upper floor. Somewhere above, floorboards creak under the weight of old machines.'), () => !flag('secretkey'));
  api.trainer(A, 'cin_fl_m_t1', 'Burglar Finch', 'burglar2', f2.trainer, [['vulpix', 39], ['charmeleon', 40]], 'Oi! I called dibs on this piano. I just haven\'t worked out how to carry it.', 'Keep the piano. It\'s out of tune anyway.', 'I\'m thinking of switching to smaller loot. Spoons, maybe.', o);
  note(A, 'cin_fl_m_tub', 'Inspect bathtub', f2.tub, 'An old marble bathtub, dry and furred with dust. Dead leaves have drifted in through the broken roof.');
  api.talker(A, 'cin_fl_m_guest', 'Lost Hiker', 'hiker2', f2.guest, () => (flag('secretkey')
    ? 'All the shutters flew open at once. Best news I\'ve had all week.'
    : ['I came up here to look at the view and got turned around by all these shutters. Now I\'m hiding in a bathroom.', 'The way to the attic is through the big bedroom on the east side. I\'d go myself, but my knees disagree.']));
  note(A, 'cin_fl_m_note1', 'Read housekeeper\'s note', f2.note,
    'A housekeeper\'s note, pinned beside a small bed. "July 2. The master asked for a nursery. Soft blankets, a music box, a window facing the sea."',
    '"He says a child will be coming. I asked whose. He only looked toward the floor, as if he could see straight through it."');
  note(A, 'cin_fl_m_note2', 'Read guest ledger', f2.note2,
    'The guest ledger. The last entries are all in the same sharp hand, and none of them give a real name.',
    'In the margin, the founder wrote: "The sponsors have moved in. They walk the halls at night and measure the walls."');
  api.mon(A, 'cin_fl_m_mon', 'vulpix', f2.mon, { talk: async () => {
    api.cry(api.DEX.vulpix.no);
    await say('', 'A Vulpix has curled up in the old nursery. It blinks at you sleepily and tucks its tails back in.');
  } });

  // ---------- 3F ----------
  api.once(B, 'cin_fl_m_in3', [13, 10], 5, () => say('', 'Dust hangs under the rafters. A low hum rises through the floor from somewhere deep below the house.', 'A draught slips under the shutter on the north side of the loft.'), () => !flag('secretkey'));
  api.trainer(B, 'cin_fl_m_t2', 'Scientist Marlow', 'researcher', f3.trainer, [['magneton', 40], ['kadabra', 41]], 'Don\'t touch those samples! Do you have any idea what they\'re worth?', 'Hypothesis disproven. Painfully.', 'The stairwell in the west room drops all the way to the basement. I never had the nerve to use it.', o);
  note(B, 'cin_fl_m_note3', 'Read research notes', f3.note,
    'Loose research notes cover the desk. "May 11. The sponsors have funded a laboratory beneath the foundations. Its only stair begins here, behind my study."',
    '"I had the shutters wired to the statues so that no one wanders down by accident. Now I wonder whether I built them to keep people out, or to keep something in."');
  note(B, 'cin_fl_m_note4', 'Read torn letter', f3.note2,
    'An unsent letter. "My dear friend, you were right about this work. I should have listened."',
    '"If the house is ever searched, look for my diary. Six pages survive. I have hidden them where honest eyes might find them."');
  note(B, 'cin_fl_m_scope', 'Look through telescope', f3.scope, 'The telescope is fixed on the northern sky, toward the mountains beyond Cerulean. A pencilled star chart beside it is covered in question marks.');

  // ---------- B1F ----------
  shortcut(api, 'mansion2', 'cin_fl_m_chute', UPPER_AT.chute, 'mansion1', {
    label: 'Ride service lift to 1F', needs: 'secretkey', r: 2.6,
    ask: 'The service lift runs straight up to the foyer on 1F. Ride it?',
    shut: 'A dusty service lift. Its panel is dark, and a small brass keyhole sits beside the button.',
  });
}
