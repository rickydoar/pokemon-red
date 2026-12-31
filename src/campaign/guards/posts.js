import { LINK } from '../world.js';
import { ANCHORS } from '../anchors.js';
import { AREAS } from '../registry.js';
import { REGIONS, GUARDED, ROUTE3_GATE, NUGGET_GATE } from './rules.js';

// Where each guard stands and what they say. Pure data, usable in Node.
// Spots are [across, out] in the frame of the way they guard: `out` runs away from the exit, toward the traveller.
//   post: while the way is shut. aside: once it is open.
//   stop: [half width, depth] of the ground in front of the exit where the guard calls a halt.
//   npc: an existing character who takes on the duty. need: [flag or item, line] the way also requires.

const TEA = ['tea', 'And even with that badge, I could use a drink. They brew a fine tea at Celadon Mansion.'];
const SURF = ['hm_surf', 'You will need Surf to make the crossing, too. They say it is the prize for reaching the Secret House in the Safari Zone.'];

const DEFS = [
  { id: 'route3', region: 'route3', area: 'world', gate: ROUTE3_GATE, name: 'Guard Bramwell', look: 'guard', post: [0, 0.4], aside: [2.7, 1.8],
    halt: 'Hold it right there! Route 3 is closed to trainers without the Boulder Badge.',
    pass: 'The Boulder Badge! Solid as they come. Route 3 is open to you.',
    idle: 'Mt. Moon lies at the end of this road. Watch your footing in the leaves.' },
  { id: 'nugget', region: 'nugget', area: 'world', gate: NUGGET_GATE, npc: 'nbwall', name: 'Officer Marlow', look: 'officer', post: [0, 0], aside: [3.2, 0.6],
    halt: 'Sorry, Nugget Bridge is for holders of the Cascade Badge only.',
    pass: 'That is the Cascade Badge, all right. Cross whenever you like.',
    idle: 'Five challengers wait on this bridge. Keep your team in good shape.' },
  { id: 'south', link: 'south', name: 'Guard Tobin', look: 'guard', post: [0, 1.2], aside: [-2.6, 2.4], stop: [2.6, 3.6],
    halt: 'This road leads down Route 5 to Vermilion City. You will need the Cascade Badge to pass.',
    need: ['ending', 'You will also need an invitation to the S.S. Anne. Bill, out on the cape past Nugget Bridge, might know more.'],
    wait: 'Nice Cascade Badge! The road to Vermilion is for guests of the S.S. Anne, though. Bill, out on the cape past Nugget Bridge, might know more.',
    pass: 'Cascade Badge and S.S. Ticket, both in order. Welcome to Route 5!',
    idle: 'Vermilion City is due south. Enjoy the walk.' },
  { id: 'east', link: 'east', name: 'Officer Kestrel', look: 'officer', post: [0, 1.2], aside: [2.4, 4.2], stop: [2.4, 3.6],
    halt: 'The trail to Route 9 is rough country. Only trainers with the Thunder Badge may go through.',
    pass: 'Thunder Badge confirmed. Route 9 is yours. Mind the rocks!',
    idle: 'Rock Tunnel waits at the far end of Route 9. Bring a light if you have one.' },
  { id: 'route7', link: 'route7', name: 'Guard Hollin', look: 'guard', post: [0, 1.4], aside: [-3.2, 2.4], stop: [5, 4.2],
    halt: 'Whoa there. The road west to Celadon City is for trainers carrying the Thunder Badge.',
    pass: 'A Thunder Badge! Go on through to Celadon City.',
    idle: 'Celadon is straight ahead. Follow the smell of flowers.' },
  { id: 'dig_w', link: 'dig_w', name: 'Guard Dunmore', look: 'guard', post: [0, 1.2], aside: [-2.8, 2], stop: [2.6, 3.4],
    halt: "Diglett's Cave runs all the way to Vermilion. This end stays shut until you hold the Thunder Badge.",
    pass: 'Thunder Badge? Then the tunnel to Vermilion is open.',
    idle: 'The Diglett have been quiet today. Suspiciously quiet.' },
  { id: 'dig_in', link: 'dig_w', area: 'diglett', name: 'Officer Petra', look: 'officer', post: [0, 1.2], aside: [-2.6, 3.2], stop: [3, 3.4],
    halt: 'The exit to Route 2 is for trainers with the Thunder Badge. Head back east to Vermilion for now.',
    pass: 'Thunder Badge noted. Route 2 is right through there.',
    idle: 'I volunteered for tunnel duty. I have regrets, but also a very good lantern.' },
  { id: 'route12', link: 'route12', name: 'Guard Aldous', look: 'guard', post: [0, 1.6], aside: [3.4, 2.6], stop: [6, 4.4],
    halt: 'Halt, please. Quietly. Route 12 south toward Fuchsia is open only to trainers with the Rainbow Badge.',
    pass: 'The Rainbow Badge. A welcome bit of color around here. Pass on through.',
    idle: 'Something enormous snores down on the boardwalk. You will hear it before you see it.' },
  { id: 'route16', link: 'route16', name: 'Officer Vela', look: 'officer', post: [0, 1.6], aside: [-3.4, 2.6], stop: [6, 4.4],
    halt: 'Brakes on! Cycling Road is steep and fast. Riders need the Rainbow Badge before I let them through.',
    pass: 'Rainbow Badge checked. Enjoy the ride down Cycling Road!',
    idle: 'Fuchsia City is at the bottom of the hill. Try to arrive in one piece.' },
  { id: 'saffron_n', link: 'saffron_n', npc: 'verm_guard', need: TEA,
    halt: 'Saffron City is on high alert. Only trainers with the Soul Badge are allowed inside.',
    pass: 'Soul Badge verified. Welcome to Saffron City.' },
  { id: 'saffron_w', link: 'saffron_w', npc: 'cel_saffguard', need: TEA,
    halt: 'Orders from headquarters: nobody enters Saffron City without the Soul Badge.',
    pass: 'That is the Soul Badge. Saffron is open to you.' },
  { id: 'saffron_e', link: 'saffron_e', npc: 'lav_guard', need: TEA,
    halt: 'I am afraid Saffron City only admits trainers who carry the Soul Badge.',
    pass: 'The Soul Badge. Very good. Go right on through to Saffron.' },
  { id: 'sea_e', link: 'sea_e', name: 'Officer Coralie', look: 'officer', post: [0, 2.2], aside: [2.8, 3.6], stop: [3.4, 4.8], need: SURF,
    halt: 'The currents out to Cinnabar Island are treacherous. Only trainers with the Marsh Badge may set out.',
    wait: 'You have the Marsh Badge, but you will still need Surf to cross. They say it is the prize for reaching the Secret House in the Safari Zone.',
    pass: 'Marsh Badge sighted. Fair winds on the way to Cinnabar!',
    idle: 'The Seafoam Islands lie halfway across. Pack something warm.' },
  { id: 'sea_n', link: 'sea_n', name: 'Harbor Guard Pike', look: 'guard', post: [0, 1.2], aside: [1.2, 0.2], stop: [2, 3.8], ghost: true, need: SURF,
    halt: 'Easy there. The open sea to Cinnabar Island is for trainers holding the Marsh Badge.',
    wait: 'You have the Marsh Badge, but you will still need Surf to cross. They say it is the prize for reaching the Secret House in the Safari Zone.',
    pass: 'Marsh Badge aboard. Cast off for Cinnabar whenever you are ready!',
    idle: 'On a clear day you can see the smoke from Cinnabar\'s volcano.' },
  { id: 'league', link: 'league', npc: 'league',
    halt: 'Beyond here lies the road to the Pokémon League. Only trainers with all eight badges may pass.',
    pass: 'All eight badges confirmed. The road to the League is yours!' },
];

const frame = (g, [u, v]) => {
  const c = Math.cos(g.yaw), s = Math.sin(g.yaw);
  return { x: g.x + u * c + v * s, z: g.z - u * s + v * c };
};

export const POSTS = DEFS.map((d) => {
  const L = d.link && LINK[d.link], area = d.area || L.a;
  const p = d.gate || (area === 'world' ? { x: ANCHORS[d.link].at[0], z: ANCHORS[d.link].at[1], yaw: ANCHORS[d.link].yaw } : AREAS[area]?.portals[d.link]);
  if (!p) return null;
  const g = { ...d, area, R: REGIONS[d.region || GUARDED[d.link]], x: p.x, z: p.z, yaw: p.yaw, key: 'bg_pass_' + d.id };
  g.at = (u, v) => frame(g, [u, v]);
  /** [across, out] of a world point. */
  g.local = (x, z) => { const c = Math.cos(g.yaw), s = Math.sin(g.yaw), dx = x - g.x, dz = z - g.z; return [dx * c - dz * s, dx * s + dz * c]; };
  if (d.post) {
    g.shutAt = { ...frame(g, d.post), yaw: g.yaw };
    // turned partway toward the road
    g.openAt = { ...frame(g, d.aside), yaw: g.yaw - Math.sign(d.aside[0]) * 0.9 };
  }
  return g;
}).filter(Boolean);

export const postOf = (p) => POSTS.find((g) => g.link === p.link && g.area === p.area) || null;
