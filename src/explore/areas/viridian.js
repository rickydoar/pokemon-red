// Viridian City, Route 22 and Route 2. See ../trails.js for the format.
export default {
  trails: [
    { id: 'r2_lake', zone: 'route2', kind: 'loop', w: 3.5, pts: [[0, -27], [14, -24], [26, -17], [42, -16, 5], [58, -24], [60, -38], [50, -50], [34, -51], [18, -46], [0, -42]] },
    { id: 'r2_hollow', zone: 'route2', kind: 'hidden', w: 2.2, name: 'Sunken Hollow', sub: 'A clearing the maps forgot', pts: [[60, -38], [72, -42], [80, -52], [92, -54, 8]] },
    { id: 'v_east', zone: 'viridian', kind: 'spur', w: 3.5, pts: [[24, 18], [38, 16], [48, 8, 7]] },
    { id: 'v_east2', zone: 'viridian', kind: 'loop', w: 3, pts: [[48, 8], [52, -6], [42, -16]] },
    { id: 'r22_falls', zone: 'route22', kind: 'spur', w: 3.5, pts: [[-70, 16], [-72, 4], [-74, -5, 5]] },
    { id: 'r22_loop', zone: 'route22', kind: 'loop', w: 3.5, pts: [[-88, 12], [-92, 28], [-86, 40, 6], [-74, 38], [-64, 32], [-58, 18]] },
    { id: 'r22_den', zone: 'route22', kind: 'hidden', w: 2.2, name: 'Challenger\'s Rest', sub: 'Where hopeful trainers camped', pts: [[-92, 28], [-106, 34], [-118, 30], [-128, 20, 7]] },
  ],
  finds: [],
  folk: [],
};
