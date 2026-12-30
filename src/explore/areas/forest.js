// Viridian Forest. See ../trails.js for the format.
export default {
  trails: [
    { id: 'f_maze', zone: 'forest', kind: 'loop', w: 3, pts: [[-8, -61], [4, -70], [14, -80, 5], [30, -84], [48, -90], [56, -104, 5], [50, -120], [40, -132], [26, -136]] },
    { id: 'f_dead1', zone: 'forest', kind: 'spur', w: 2.8, pts: [[14, -80], [24, -70], [26, -62, 4]] },
    { id: 'f_dead2', zone: 'forest', kind: 'spur', w: 2.8, pts: [[30, -84], [40, -72], [54, -70, 5]] },
    { id: 'f_dead3', zone: 'forest', kind: 'spur', w: 2.8, pts: [[56, -104], [70, -104], [78, -114, 5]] },
    { id: 'f_shrine', zone: 'forest', kind: 'hidden', w: 2.2, name: 'Elder Grove', sub: 'The oldest tree in the forest', pts: [[50, -120], [58, -132], [70, -138, 8]] },
    { id: 'f_falls', zone: 'forest', kind: 'spur', w: 3, pts: [[-22, -71], [-28, -64], [-36, -64, 4]] },
    { id: 'f_pond', zone: 'forest', kind: 'loop', w: 3, pts: [[-20, -107], [-18, -122], [-14, -138, 5], [2, -142], [14, -147]] },
    { id: 'f_west', zone: 'forest', kind: 'spur', w: 2.8, pts: [[-18, -122], [-34, -128], [-44, -138, 6]] },
  ],
  finds: [],
  folk: [],
};
