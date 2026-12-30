// Pewter City, Route 3 and the Mt. Moon foothills. See ../trails.js for the format.
export default {
  trails: [
    { id: 'r3_lake', zone: 'route3', kind: 'loop', w: 3.5, pts: [[60, -198], [58, -182], [62, -168], [66, -154], [82, -145, 6], [100, -150], [108, -166], [106, -180], [104, -193]] },
    { id: 'r3_dig', zone: 'route3', kind: 'hidden', w: 2.2, name: 'Forgotten Dig', sub: 'Old bones sleep in the red earth', pts: [[100, -150], [114, -146], [124, -156, 7]] },
    { id: 'r3_ridge', zone: 'route3', kind: 'loop', w: 3.5, pts: [[72, -198], [74, -214], [84, -226, 6], [100, -230], [116, -222], [122, -208], [122, -197]] },
    { id: 'r3_dead', zone: 'route3', kind: 'spur', w: 3, pts: [[100, -230], [96, -244], [106, -252, 5]] },
    { id: 'p_quarry', zone: 'pewter', kind: 'spur', w: 3.5, pts: [[10, -200], [11, -222], [2, -234, 8]] },
    { id: 'p_falls', zone: 'pewter', kind: 'spur', w: 3, pts: [[-22, -200], [-36, -206], [-42, -196, 4]] },
  ],
  finds: [],
  folk: [],
};
