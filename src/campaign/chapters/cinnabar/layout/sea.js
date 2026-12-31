import { N, S, E, W, PI, toward, archipelago, shore, smooth, lerp, fbm, noise, shapeSet, SEA_Y } from '../util.js';
import { bakeGrid } from '../../../geo.js';

// Routes 19 and 20: open water from the Fuchsia shore south, then west past the Seafoam Islands to Cinnabar.

/** Named spots shared by story and scenery. [x, z, yaw?] */
export const SEA = {
  arrive: [104, -86],
  dock: [104, -58],            // centre of the pier running south from the shore
  lifeguard: toward(98, -73, 104, -78),
  sign: [110, -78],
  hut: [116, -84],             // beach hut on the arrival shore
  tower: [92, -76],            // lifeguard tower
  // swimmers treading water; each faces across the lane
  swim1: [97, -30, E],
  swim2: [111, 2, W],
  swim3: [44, 46, N],
  swim4: [-62, 22, S],
  swim5: [-98, 34, N],
  // islets
  palm: [52, -22],             // dead-end islet west of Route 19
  palmFolk: toward(50, -24, 58, -20),
  raft: [66, 50],              // floating rest raft with a healer
  raftFolk: toward(66, 50, 70, 44),
  twinW: [-20, 2], twinE: [18, -6],   // the twin Seafoam rocks (centres of the rock masses)
  cave: [-20, 17],             // mouth of the Seafoam cave, opening south
  caveFolk: toward(-12, 22, -20, 22),
  twinFolk: toward(20, 12, 20, 20),   // bird keeper on the east twin's beach
  wreck: [-58, 78],            // dead-end wreck islet in the south
  wreckFolk: toward(-54, 76, -58, 70),
  cove: [-84, -34],            // hidden cove behind a reef in the northwest
  coveMon: toward(-86, -37, -82, -28),
  leave: [-132, 24],
  // the main lane, for buoys and guidance
  lane: [[104, -56], [104, -20], [104, 20], [90, 42], [50, 40], [10, 36], [-30, 34], [-62, 28], [-98, 28], [-132, 24]],
  loop: [[50, 40], [48, 0], [30, -32], [-10, -36], [-44, -16], [-56, 14], [-62, 28]],
  rocks: [[-20, 2, 13, 30], [18, -6, 11, 26]],   // [x, z, r, height] of the twin peaks
};

const isles = [
  // Fuchsia shore
  { oval: [104, -104, 50, 38] }, { oval: [120, -170, 110, 70] },
  // palm islet
  { oval: [52, -22, 11, 9] },
  // Seafoam twins with their beaches
  { disc: [-20, 2, 16] }, { oval: [-18, 19, 15, 9] },
  { disc: [18, -6, 14] }, { oval: [20, 10, 11, 7] },
  // sandbar on the northern loop
  { oval: [-8, -44, 10, 6] },
  // wreck islet
  { oval: [-58, 80, 12, 9] },
  // hidden cove, ringed by a reef to its south and east
  { oval: [-85, -35, 10, 8] },
  { path: [[-70, -22], [-64, -34], [-70, -48], [-86, -54], [-100, -46]], w: 3.5 },
  { path: [[-104, -32], [-100, -20], [-90, -14]], w: 3 },
  // reefs that frame the lanes
  { disc: [76, -44, 4] },
  { path: [[134, -44], [137, -24]], w: 4 }, { disc: [135, 6, 5] },
  { path: [[130, 52], [116, 68]], w: 4 }, { disc: [88, 74, 5] },
  { path: [[34, 68], [14, 66]], w: 3.5 }, { disc: [-14, 68, 5] },
  { path: [[-100, 58], [-116, 55]], w: 3.5 },
  { disc: [-114, -2, 5] },
  { disc: [72, 8, 4] },
  { disc: [20, -54, 5] },
];
const sea = archipelago(isles);
export const seaCoast = sea.coast;

const ground = [
  { oval: [104, -78, 22, 13] }, { path: [[104, -80], [104, -90]], w: 5 },
  { oval: [52, -22, 10, 8] },
  { oval: [-18, 21, 13, 6.5] },
  { oval: [20, 11.5, 9, 5] },
  { oval: [-8, -44, 9, 5] },
  { oval: [-58, 79, 10.5, 7.5] },
  { oval: [-85, -35, 9, 7] },
];

const surf = [
  { path: [[104, -66, 18], [104, -20, 19], [104, 20, 18], [90, 42, 19], [50, 40, 18], [10, 36, 18], [-30, 36, 18], [-62, 28, 17], [-98, 28, 17], [-140, 24, 12]], w: 18 },
  { path: SEA.loop, w: 12 },
  { path: [[-10, -36], [-8, -44]], w: 9 },
  { oval: [-18, 24, 18, 10] }, { oval: [20, 14, 13, 9] },
  { path: [[96, -16], [76, -14], [56, -22]], w: 8 }, { oval: [52, -22, 14, 12] },
  { path: [[-56, 34], [-52, 56], [-58, 76]], w: 8 }, { oval: [-58, 80, 15, 12] },
  // narrow way into the cove
  { path: [[-64, 20], [-72, 4], [-77, -14], [-81, -28], [-85, -35]], w: 4.5 }, { oval: [-85, -35, 12, 10] },
];

// ---- look of the ground (visual only) ----

// Distance to the open lanes, leaving out the hidden way into the cove so the shoals don't give it away.
let laneGrid = null;
const lanes = () => (laneGrid ||= (() => {
  const set = shapeSet(surf.slice(0, -2), 40);
  return bakeGrid([-200, -110, 180, 140], 3, (x, z) => set.d(x, z, 40));
})());
const laneEdge = (x, z) => lanes()(x, z);

// The twin crags are modelled in the scene; a low core under them stops the camera.
function peak(x, z, [cx, cz, r, h]) {
  const d = Math.hypot(x - cx, z - cz) / (r - 1);
  return d >= 1 ? 0 : h * 0.25 * smooth(0.8, 0.5, d);
}

// Road climbing inland behind the gate back to Fuchsia.
export const gateRoad = (z) => 104 + Math.sin(Math.max(0, -92 - z) * 0.07) * 9 * smooth(-92, -110, z);

function seabed(x, z, c) {
  const n = fbm(x * 0.05 + 11, z * 0.05, 2) - 0.5;
  let d = 0.25 * smooth(0, 2, c) + c * 0.2 + c * c * 0.006;
  d = Math.min(d, 4.6 + n * 2.4);
  // turquoise shoals just outside the lanes
  const l = laneEdge(x, z) + n * 6;
  const shoal = smooth(-5, 3, l) * smooth(30, 12, l);
  d = lerp(d, Math.min(d, 1.5 + n * 1.2 + 0.5 * smooth(4, 14, l)), shoal * 0.85);
  d = lerp(d, 8, smooth(22, 55, l) * smooth(10, 30, c));
  // calm shallows around the rest raft and inside the cove
  d = Math.min(d, 2.3 + Math.max(0, Math.hypot(x - 66, z - 50) - 5) * 0.3);
  d = Math.min(d, 1.5 + Math.max(0, Math.hypot(x + 85, z + 35) - 16) * 0.35);
  return SEA_Y + 0.15 - d;
}

export default {
  name: 'Sea Route', sub: 'Open water between Fuchsia and Cinnabar', biome: 'sea', music: 'surf', habitat: 'water', spotLook: 'coast',
  theme: 'coast', look: { woods: 0, rocks: 0 }, scatter: false,
  ground, water: sea.water, surf,
  decks: [{ rect: [104, -60, 2.2, 10], y: 0.5, bare: true }, { disc: [66, 50, 3.2], y: -0.45, bare: true }],
  surfEnc: [['tentacool', 34, 38, 30], ['tentacruel', 38, 41, 14], ['kingler', 36, 40, 12], ['staryu', 35, 39, 12], ['seel', 34, 37, 10], ['magikarp', 30, 36, 8], ['golduck', 38, 41, 6], ['gyarados', 40, 42, 3]],
  enc: [['tangela', 36, 40, 30], ['exeggcute', 36, 39, 22], ['slowpoke', 35, 38, 18], ['fearow', 37, 40, 16], ['raticate', 36, 39, 10], ['exeggutor', 40, 42, 4]],
  grass: [[48, -19, 4], [-63, 82, 4]],
  zones: [
    { id: 'route19', name: 'Route 19', sub: 'The long swim south from Fuchsia', ground: [{ rect: [110, -40, 50, 80] }] },
    { id: 'route20', name: 'Route 20', sub: 'Westward past the Seafoam Islands', ground: [{ rect: [-40, 20, 100, 90] }] },
  ],
  exits: {
    sea_e: { at: SEA.arrive, yaw: S, back: 5, label: 'Return to Fuchsia City', bare: true },
    sea_w: { at: SEA.leave, yaw: E, back: 6, r: 4, reach: 7, label: 'Surf on to Cinnabar Island', bare: true },
    seafoam: { at: SEA.cave, yaw: S, back: 4, r: 2.2, reach: 3.6, label: 'Enter the Seafoam Islands', bare: true },
  },
  places: [
    { id: 'cin_seafoam_shore', at: [-18, 22], r: 8, name: 'Seafoam Shore', sub: 'Cold breath drifts from the cave' },
    { id: 'cin_palm', at: [52, -22], r: 7, name: 'Driftwood Key', sub: 'A lonely scrap of sand' },
    { id: 'cin_wreck', at: [-58, 79], r: 7, name: "Gull's Rest", sub: 'Where the old trawler ran aground' },
    { id: 'cin_cove', at: [-85, -35], r: 6, kind: 'hidden', name: 'Moonpool Cove', sub: 'A lagoon the charts forgot' },
  ],
  finds: [
    { id: 'cin_f_palm', at: [55, -26], item: 'waterstone', hide: 'shell' },
    { id: 'cin_f_bar', at: [-12, -44], item: 'ultraball', n: 3, hide: 'mound', text: 'You scoop away the wet sand of the sandbar…' },
    { id: 'cin_f_wreck', at: [-60, 83], item: 'nugget', hide: 'barrel' },
  ],
  swimmers: [SEA.swim1, SEA.swim2, SEA.swim3, SEA.swim4, SEA.swim5],
  terrain: {
    margin: 60, hills: 0, roll: 0, step: 1.25,
    backdrop: false, // the scene carries the mainland outward itself
    shape(x, z, h, e) {
      const c = sea.coast(x, z);
      if (c >= 0) return seabed(x, z, c);
      let y = shore(c, 0.7, 7, 7) + (fbm(x * 0.08, z * 0.08) - 0.5) * 0.8 * smooth(2, 8, -c);
      if (z < -60 && x > 0) {
        // dunes and headland behind the Fuchsia beach, parted by the road inland
        const road = Math.abs(x - gateRoad(z));
        const hill = smooth(5, 34, e) * smooth(-74, -104, z) * smooth(2, 26, -c) * (8 + fbm(x * 0.04, z * 0.04) * 18);
        const climb = smooth(-94, -150, z) * 9 * smooth(2, 24, -c);
        y += lerp(climb, Math.max(hill, climb), smooth(3, 16, road));
        y += smooth(1, 8, e) * (fbm(x * 0.12, z * 0.12, 2) - 0.3) * 1.6 * smooth(-70, -80, z) * smooth(3, 8, road);
        return y;
      }
      let p = 0; for (const r of SEA.rocks) p = Math.max(p, peak(x, z, r));
      if (p > 0) return y + p * smooth(1.5, 5, e);
      // a low, level floor for the cove islet
      const cove = Math.hypot(x + 85, z + 35.5);
      if (cove < 14) y = lerp(shore(c, 0.35, 4, 7), y, smooth(11, 14, cove));
      // reefs stay low and rough
      if (e > 4) y = lerp(y, Math.min(y, -0.2) + fbm(x * 0.3, z * 0.3) * 1.1, smooth(4, 8, e));
      return y;
    },
    paint(x, z, o, e) {
      const c = sea.coast(x, z), n = noise(x * 0.25, z * 0.25) - 0.5;
      const twin = Math.min(Math.hypot(x + 20, z - 2) - 15, Math.hypot(x - 18, z + 6) - 13);
      const main = z < -60 && x > 0, reef = e > 5 && !main;
      o.path = 0; o.ao = 1;
      if (c > 1.5) {
        o.sand = 1; o.rock = 0; o.grass = 0;
        if (twin < 10) o.rocky = 1;
        return;
      }
      if (main) {
        const road = Math.abs(x - gateRoad(z));
        o.sand = Math.max(smooth(-9, -5, c + n * 3), smooth(-97, -89, z + n * 8));
        o.rock = smooth(0.9, 1.2, o.rock) * smooth(25, 40, e) * 0.8;
        o.sand *= 1 - o.rock;
        o.path = smooth(2.6, 1.4, road + n * 1.5) * smooth(-88, -94, z);
      } else if (x > -42 && x < 38 && z > -26 && z < 32) {
        o.rocky = 1;
        o.rock = smooth(0.5, 2, e + n * 2);
        o.sand = 1 - o.rock;
        o.ao = 1 - 0.25 * smooth(0, 5, e);
      } else if (reef) {
        o.rock = 1; o.sand = 0; o.rocky = 0.8;
      } else {
        o.rock = 0;
        // sandy islets with a green heart
        const bar = Math.hypot(x + 8, z + 44) < 16, cove = Math.hypot(x + 85, z + 35) < 16;
        o.sand = bar || cove ? 1 : smooth(-7.5, -5.5, c + n * 3);
      }
      o.grass = (1 - smooth(0.15, 0.6, Math.max(o.sand, o.rock, o.path))) * (c < -1 ? 1 : 0);
      if (o.tall > 0) { o.sand *= 1 - o.tall; o.grass = Math.max(o.grass, o.tall); }
    },
  },
  env: { sunDir: [0.62, 0.72, 0.5], sunColor: 0xfff4e2, ambGround: [0.36, 0.38, 0.38], zenith: 0x1a74e0, horizon: 0xc4ecfa, fog: 0xb0dcf2, fogDensity: 0.0013, cloudShadow: 0.25 },
  waterLook: { sea: true, palette: 'tropical', depth: 0.9, foam: 0.75 },
  horizon: false,
  ambient: { mood: 'coast', arena: false, shafts: 0 },
};
