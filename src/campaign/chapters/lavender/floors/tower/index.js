import { G } from '../../../../../state.js';
import { stairs } from '../../../../dungeons/kit.js';
import { FLOORS } from '../../../../dungeons/floors.js';
import { box, N, S } from '../../layout/util.js';
import look from '../../look/tower.js';
import { F1, F3, F4, F6, stairOpen } from './plan.js';
import { floorStory } from './story.js';

// Added floors of Pokémon Tower: 1F, 3F, 4F and 6F. Pure data and story, usable in Node.

const common = { name: 'Pokémon Tower', biome: 'tower', habitat: 'indoor', music: 'tower', style: 'tower', center: 'lav_center', spotLook: 'cave' };
const cut = (g) => box(...g, { cut: true });
const ground = (T) => [...T.rooms.map((r) => box(...r)), ...T.graves.map(cut), ...T.solids.map(cut)];
const exits = (id, back, next) => stairs(id, { at: back, yaw: N, back: 3.5 }, { at: next, yaw: S, back: 3.5 });
const inside = ([x0, z0, x1, z1], x, z) => x > x0 && x < x1 && z > z0 && z < z1;
/** Wild Pokémon keep away from the stairs and from quiet rooms. */
const haunts = (T, ...quiet) => (x, z) => [T.down, T.up].every(([a, b]) => Math.hypot(x - a, z - b) > 8) && !quiet.some((r) => inside(r, x, z));

/** Points the objective arrow at the keepers' stair when it saves the long walk. */
const guide = (id, T, wanted) => {
  const w = { area: id, x: T.spots.gate[0], z: T.spots.gate[1] };
  return (wp) => {
    const o = G.objective;
    return wp.portal && o?.area && stairOpen() && wanted(wp.portal.to, FLOORS[o.area]) ? w : null;
  };
};

const { env: e1, cam } = look.tower1, e2 = look.tower2.env, e3 = look.tower3.env;

export const areas = {
  tower_1f: {
    ...common, ground: ground(F1), exits: exits('tower_1f', F1.door, F1.up), liftAt: F1.arrive,
    zones: [{ id: 'lav_fl_t1f', name: 'Pokémon Tower', sub: 'A hushed welcome' }],
    roam: false, noWild: () => true,
    via: guide('tower_1f', F1, (to, f) => to === 'tower1' && f?.dungeon === 'tower' && f.index >= FLOORS.tower_6f.index),
    finds: [{ id: 'lav_fl_t1_find', at: [-22.5, 4.5], item: 'superpotion', n: 2, hide: 'flowers', text: 'Tucked among the chrysanthemums, someone left a parcel for tired visitors.' }],
    env: { ...e1, sunColor: 0xd8ccff, sunPower: 1.3, ambSky: [0.36, 0.32, 0.54], ambGround: [0.22, 0.18, 0.3], fogDensity: 0.01, vignette: 0.1 }, cam,
  },
  tower_3f: {
    ...common, ground: ground(F3), exits: exits('tower_3f', F3.down, F3.up),
    zones: [{ id: 'lav_fl_t3f', name: 'Pokémon Tower', sub: 'A thousand small flames' }],
    enc: [['gastly', 20, 24, 75], ['cubone', 20, 23, 25]],
    wild: haunts(F3, F3.shrine, F3.shrineNeck), wildRate: 0.22, roam: [[-6, 3, 1.5], [5, 2, 1.5]],
    finds: [
      { id: 'lav_fl_t3_find', at: [-25.5, -1.5], item: 'ether', n: 2, hide: 'crate' },
      { id: 'lav_fl_t3_find2', at: [26, 1], item: 'superpotion', n: 2 },
    ],
    env: { ...e1, sunColor: 0xd0b8f0, sunPower: 1.1, ambSky: [0.3, 0.25, 0.46], ambGround: [0.2, 0.14, 0.24], fog: 0x241632, fogDensity: 0.014, bloom: 1.25, vignette: 0.18 }, cam,
  },
  tower_4f: {
    ...common, ground: ground(F4), exits: exits('tower_4f', F4.down, F4.up),
    zones: [{ id: 'lav_fl_t4f', name: 'Pokémon Tower', sub: 'Voices in the mist' }],
    enc: [['gastly', 21, 24, 70], ['haunter', 25, 26, 8], ['cubone', 21, 24, 22]],
    wild: haunts(F4, F4.crypt), wildRate: 0.25, roam: [[-5.5, 5, 1.2], [14, -2, 1.5]],
    places: [{ id: 'lav_fl_t4_crypt', at: [-24, -9], r: 3.5, name: 'Hushed Crypt', sub: 'Even the whispers stop here', kind: 'hidden' }],
    finds: [
      { id: 'lav_fl_t4_find', at: [-26, -6.5], item: 'rarecandy', hide: 'crate' },
      { id: 'lav_fl_t4_find2', at: [-5.2, 13.5], item: 'revive' },
    ],
    env: { ...e2, sunColor: 0xa8c0ff, ambSky: [0.25, 0.27, 0.48], ambGround: [0.14, 0.15, 0.25], fog: 0x181c3a, fogDensity: 0.017 }, cam: { ...cam, dist: 12 },
  },
  tower_6f: {
    ...common, ground: ground(F6), exits: exits('tower_6f', F6.down, F6.up), liftAt: F6.arrive,
    zones: [{ id: 'lav_fl_t6f', name: 'Pokémon Tower', sub: 'The stones will not lie still' }],
    enc: [['gastly', 22, 25, 50], ['haunter', 25, 27, 28], ['cubone', 22, 25, 22]],
    wild: haunts(F6, F6.landing, F6.landingNeck), wildRate: 0.28, roam: [[8, 1, 2], [-7, -7, 1.5]],
    via: guide('tower_6f', F6, (to, f) => to === 'tower2' && (!f || f.dungeon !== 'tower' || f.index === 0)),
    finds: [
      { id: 'lav_fl_t6_find', at: [26.5, 5.5], item: 'hyperpotion', n: 2 },
      { id: 'lav_fl_t6_find2', at: [-13.5, 1.5], item: 'nugget', hide: 'mound' },
    ],
    env: { ...e3, sunColor: 0xb0b4ff, sunPower: 1.15, ambSky: [0.28, 0.26, 0.48] }, cam: { ...cam, dist: 12 }, tower: { peace: look.tower3.tower.peace },
  },
};

export const story = floorStory;
