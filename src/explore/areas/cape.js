// Route 25. See ../trails.js for the format.
export default {
  trails: [
    { id: 'r25_loop', zone: 'route25', kind: 'loop', w: 3.5, pts: [[296, -303], [290, -320], [292, -338, 6], [306, -348], [320, -340], [322, -326], [326, -310]] },
    { id: 'r25_west', zone: 'route25', kind: 'spur', w: 3.2, pts: [[290, -302], [272, -298], [256, -298, 6]] },
    { id: 'r25_dead', zone: 'route25', kind: 'spur', w: 3, pts: [[272, -298], [270, -314], [262, -324, 5]] },
    { id: 'r25_secret', zone: 'route25', kind: 'hidden', w: 2.2, name: 'Starwatch Bluff', sub: 'Bill comes here to think', pts: [[306, -348], [312, -362], [326, -370, 7]] },
  ],
  finds: [],
  folk: [],
};
