// Where the later campaign joins the first chapter's overworld. `yaw` faces away from the portal.
// Structures for each site are built by build/traversal/sites.js. Pure data, usable in Node.
//   home: name shown for this side when coming back. shut: prompt while locked.
//   apron: [half width, from, to] of extra walkable ground in the portal's frame (z toward the approach).
//   clear: [half width, from, to] kept free of trees and undergrowth. path: length of the painted approach.

const r2 = (v) => Math.round(v * 100) / 100;
/** The Viridian Gym stands in the north-west corner of town, facing the main road. */
export const GYM = { x: -18, z: -15.5, ry: 1.2, w: 12, d: 9 };
const front = (b, d) => [r2(b.x + Math.sin(b.ry) * d), r2(b.z + Math.cos(b.ry) * d)];

export const ANCHORS = {
  // At the bend below the fork, past the Petal Gardens.
  south: { at: [290.6, -119.6], yaw: 3.55, r: 1.8, back: 3.6, reach: 4, label: 'Travel to Route 5', shut: 'Inspect the closed road', home: 'Cerulean City', dest: 'Route 5',
    locked: 'The road south leads to Vermilion City. A notice on the barrier says passage is for guests of the S.S. Anne. Bill, out on the cape, might know more.',
    apron: [2.6, -0.5, 5], clear: [5, -16, 5], path: [6, 18] },
  // Off the path to Gullwatch Shore, just across the eastern bridge.
  east: { at: [351, -213], yaw: -2.5, r: 1.8, back: 3.6, reach: 4, label: 'Travel to Route 9', shut: 'Inspect the thicket', home: 'Cerulean City', dest: 'Route 9',
    locked: 'A dense thicket chokes the road east to Route 9. A ranger\'s notice reads: "Trail closed. Only holders of the Thunder Badge from Vermilion may pass."',
    apron: [2.4, -0.5, 7], clear: [5, -12, 5], path: [7, 12] },
  // Dug into the hillside on the north-east bend of the Willowmere path.
  dig_w: { at: [57.5, -49.5], yaw: -0.75, r: 1.7, back: 3.4, reach: 3.8, label: "Enter Diglett's Cave", shut: "Inspect Diglett's Cave", home: 'Route 2',
    locked: 'Rubble chokes the tunnel. Something is scrabbling away on the far side. Perhaps the way will open once someone clears it from Vermilion.',
    apron: [2.4, -0.5, 4], clear: [6.5, -10, 4], path: [4, 0] },
  // The end of Pallet Town's pier.
  sea_n: { at: [-4, 194.6], yaw: Math.PI, r: 1.5, back: 3.4, reach: 3.6, label: 'Surf to Cinnabar Island', shut: 'Look out to sea', home: 'Pallet Town', dest: 'Cinnabar Island', surf: true,
    locked: 'The sea stretches south toward Cinnabar Island. You would need Surf to cross it.' },
  // Foot of the stairs before the League gate, clear of the guard.
  league: { at: [-104.4, 9.2], yaw: Math.PI / 2, r: 1.8, back: 4.2, reach: 3.8, label: 'Enter the Pokémon League gate', shut: 'Inspect the League gate', home: 'Route 22', dest: 'Pokémon League', early: true, tagY: 4.2,
    locked: 'Only trainers with all eight badges may pass through this gate.' },
  // North of Route 4, west of the Cerulean Gym.
  unknown: { at: [253.5, -230.5], yaw: 0.2, r: 1.8, back: 3.6, reach: 4, label: 'Enter Cerulean Cave', shut: 'Read the warning sign', home: 'Route 4', tagY: 4,
    locked: 'A sign reads: "Danger! Only League Champions may enter this cave."',
    apron: [2.8, -0.5, 5], clear: [8, -13, 8], path: [8, 0] },
  vir_gym: { at: front(GYM, GYM.d / 2 + 1.2), yaw: GYM.ry, r: 1.2, back: 2.6, reach: 3.2, label: 'Enter Viridian Gym', shut: 'Try the Gym door', home: 'Viridian City', gate: 'blaine', early: true, tagY: 3.4, markR: 1.1,
    locked: 'The Viridian Gym is locked tight. Nobody in town knows who its leader is, or when they will return.',
    apron: [3, -0.6, 6], clear: [8, -12, 6], path: [11, 0] },
};
