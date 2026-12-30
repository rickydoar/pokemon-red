import { N, S, E, W, at, beside, box } from './util.js';

// Route 5, the walled edge of Saffron City, the Underground Path around it and Route 6.

/** The walled city. Nobody walks inside; the scenery fills it. */
export const SAFFRON = { x0: -32, z0: -32, x1: 100, z1: 34 };

export const R5 = [[16, -112], [10, -96], [20, -78], [16, -60], [16, -46]];
/** Sunken, covered passage around Saffron's west wall. */
export const UNDER = [[-8, -50], [-26, -48], [-40, -38], [-44, -18], [-44, 18], [-40, 38], [-26, 48], [-8, 50]];
export const R6 = [[-8, 50], [8, 56], [14, 72], [4, 90], [10, 112]];
export const R7 = [[-44, 0], [-66, -4], [-92, 0]];

export const POND = [40, 80, 13, 10];
export const DAYCARE = { x: 46, z: -92, pen: [44, -70, 11, 8] };

export const AT = {
  // people
  greeter: at(21, -104, 14, -106),
  guard: at(19.5, -39, 16, -46),
  keeper: at(40, -84, 34, -80),
  penMon1: at(41, -70, 34, -72),
  penMon2: at(48, -67, 40, -70),
  penMon3: at(46, -74, 40, -70),
  vendor: at(-40.5, 8, -46, 8),
  angler: at(24, 84, 36, 80),
  picnicker: at(-36, 85, -30, 82),
  // trainers
  t1: beside(R5, 0.42, 3.6),
  t2: at(-40.5, -24, -47, -24),
  t3: beside(R6, 0.42, -3.6),
  t4: beside(R6, 0.72, 3.6),
  t5: at(-31, -86, -38, -86),
  // signs
  s5: [10, -106], sGate: [9, -45], sUnder: [-4, -54.5], s7: [-56, -7], s6: [2, 62], sVerm: [16, 104],
};

export default {
  name: 'Route 5', sub: 'The long road around Saffron', biome: 'meadow', music: 'route', habitat: 'meadow', theme: 'meadow',
  ground: [
    { path: R5, w: 10 },
    { oval: [16, -84, 18, 22] },
    { rect: [16, -48, 12, 10, 0, 4] },
    { path: [[16, -44], [16, -36]], w: 5 },
    // Day Care yard
    { path: [[20, -80], [34, -82]], w: 5 },
    { rect: [42, -78, 14, 16, 0, 5] },
    // Underground Path
    { path: [[16, -50], [-8, -50]], w: 6 },
    { path: UNDER, w: 5.5, sharp: true },
    { disc: [-44, 0, 9] },
    { path: R7, w: 7 },
    // Route 6
    { path: R6, w: 10 },
    { oval: [10, 82, 18, 20] },
    { disc: [24, 82, 6] },
  ],
  water: [{ oval: POND }],
  roads: [
    { path: [...R5, [16, -36]], w: 2.4 },
    { path: [[16, -50], ...UNDER, ...R6.slice(1)], w: 2.4 },
    { path: R7, w: 2.2 },
    { path: [[20, -80], [34, -82], [44, -85]], w: 1.5 },
  ],
  exits: {
    south: { at: [16, -116], yaw: S, label: 'Return to Cerulean City' },
    route6: { at: [10, 116], yaw: N, label: 'Travel to Vermilion City' },
    route7: { at: [-95, 0], yaw: E, label: 'Travel to Celadon City', locked: 'Road crews are clearing a landslide on the way to Celadon. The foreman says it will be open once the Vermilion Gym has a new challenger\'s badge on its wall.' },
    saffron_n: { at: [16, -35], yaw: N, label: 'Enter Saffron City', locked: 'The gate guard wipes his brow. "No entry. I\'m parched and the whole city is on edge. Come back when you have something cold to drink."' },
  },
  buildings: [
    { id: 'verm_daycare', kind: 'house', style: 'daycare', name: 'Day Care', x: DAYCARE.x, z: DAYCARE.z, ry: -0.35, w: 11, d: 8, roof: 0xe0883a, label: 'DAY CARE', locked: 'A sign on the door: "We\'re out in the yard with the little ones. Come say hello!"' },
  ],
  zones: [
    { id: 'route5', name: 'Route 5', sub: 'Meadows below Cerulean', ground: [box(-50, -130, 70, -60), box(-4, -58, 70, -34)], enc: [['meowth', 15, 18, 30], ['bellsprout', 15, 18, 25], ['oddish', 15, 17, 12], ['pidgey', 15, 17, 15], ['mankey', 15, 17, 10], ['growlithe', 16, 18, 8]], grass: [[2, -90, 6], [26, -68, 5], [6, -70, 4.5]] },
    { id: 'underpath', name: 'Underground Path', sub: 'The passage around Saffron City', ground: [{ path: UNDER, w: 8, sharp: true }], music: 'cave', habitat: 'indoor' },
    { id: 'route7', name: 'Route 7', sub: 'West to Celadon City', ground: [{ path: [[-58, -3], [-96, 0]], w: 12 }], enc: [['growlithe', 19, 22, 30], ['vulpix', 19, 22, 25], ['meowth', 19, 21, 25], ['gloom', 21, 23, 10], ['weepinbell', 21, 23, 10]], grass: [[-72, -1, 5]] },
    { id: 'route6', name: 'Route 6', sub: 'Salt on the breeze', ground: [box(-50, 62, 70, 130), box(-4, 44, 70, 60)], enc: [['bellsprout', 16, 19, 22], ['meowth', 16, 19, 22], ['psyduck', 16, 19, 18], ['pidgeotto', 18, 19, 10], ['oddish', 16, 18, 12], ['mankey', 16, 18, 10], ['vulpix', 17, 19, 6]], grass: [[0, 74, 5.5], [14, 98, 5.5], [20, 70, 4]] },
  ],
  trails: [
    { id: 'verm_r5_loop', kind: 'loop', w: 3.6, pts: [[8, -100], [-18, -104], [-36, -88, 7], [-28, -68], [4, -62]], name: 'Clover Bend', sub: 'A quiet detour through the west meadow', goal: [-36, -88], grass: [[-38, -90, 5]] },
    { id: 'verm_r5_spur', kind: 'spur', w: 3, pts: [[24, -52], [44, -48], [62, -50, 6.5]], name: 'Wallside Orchard', sub: 'Fruit trees in the shadow of Saffron\'s wall' },
    { id: 'verm_r6_loop', kind: 'loop', w: 3.4, pts: [[4, 62], [-22, 66], [-34, 84, 7], [-22, 102], [4, 102]], name: 'Picnic Hollow', sub: 'Blankets, baskets and crumbs', goal: [-34, 84] },
    { id: 'verm_r6_spur', kind: 'spur', w: 3, pts: [[16, 100], [36, 102], [52, 96, 6]], name: 'Reed Shore', sub: 'The far bank of the pond', grass: [[52, 96, 4]], enc: [['psyduck', 17, 20, 50], ['slowpoke', 17, 20, 35], ['farfetchd', 18, 20, 15]], biome: 'river' },
  ],
  finds: [
    { id: 'verm_f_orchard', at: [65, -51], item: 'greatball', n: 3, hide: 'stump' },
    { id: 'verm_f_clover', at: [-40, -84], item: 'superpotion', n: 2, hide: 'flowers' },
    { id: 'verm_f_under', at: [-47.5, 24], item: 'ether', hide: 'crate', text: 'Someone left a crate in the passage. Under the straw…' },
    { id: 'verm_f_reeds', at: [55, 98], item: 'rarecandy', hide: 'log' },
  ],
  folk: [
    { id: 'verm_w_farfetchd', at: [60, -47], yaw: W, wild: ['farfetchd', 19], text: 'A Farfetch\'d is guarding its favorite leek patch.' },
  ],
};

// DAYCARE.pen [x, z, rx, rz] is the fenced paddock holding AT.penMon1..3; leave an opening toward AT.keeper.
