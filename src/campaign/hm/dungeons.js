import { puzzle, flow, darken, lock } from './layout.js';
import { BOARDS } from './boards.js';
import { flagOf } from './common.js';

// HM challenges inside dungeons, placed in the spaces the floors reserve as `sites`.

const PI = Math.PI;
const VEC = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };

/** The wall of a rectangular site that point p lies on. */
function wallOf(s, p) {
  const dx = (p[0] - s.at[0]) / (s.size[0] / 2), dz = (p[1] - s.at[1]) / (s.size[1] / 2);
  return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'e' : 'w') : dz > 0 ? 's' : 'n';
}

/**
 * Fits a board into a square chamber, facing the wall its exit is in.
 * o: board, cell, front (metres between the board and the exit wall), side, back, deep (gate depth in the passage).
 */
export function fit(s, o) {
  const rows = BOARDS[o.board].rows, [w, d] = s.size, face = wallOf(s, s.exit), v = VEC[face], right = [-v[1], v[0]];
  const cols = rows[0].length, n = rows.length, across = v[0] ? d : w, deep = v[0] ? w : d;
  const cell = o.cell || Math.min(2.2, (across - 1.5) / cols, (deep - 4.5) / n);
  const col = rows[0].indexOf('X') - (cols - 1) / 2;
  const slack = Math.max(0, (across - cols * cell) / 2 - (o.side ?? 0.8));
  const want = (s.exit[0] - s.at[0]) * right[0] + (s.exit[1] - s.at[1]) * right[1] - col * cell;
  const sh = Math.max(-slack, Math.min(slack, want)), push = (deep - n * cell) / 2 - (o.front ?? 2.2);
  const at = [s.at[0] + right[0] * sh + v[0] * push, s.at[1] + right[1] * sh + v[1] * push];
  const k = o.deep ?? 1.5, along = (m) => [s.exit[0] + v[0] * m, s.exit[1] + v[1] * m];
  return { id: s.id, at, face, cell, back: 0.8, gate: { at: along(k), hw: s.exitW / 2 + 0.8, yaw: Math.atan2(v[0], v[1]) }, out: along(k + 2.5), ...o };
}

// Progress that lies beyond each board. Saves that hold any of it find the board solved.
// The hoists and the warp crystal open only from beyond these challenges, so none of them skips one.
const SUMMIT = ['lg_summit', 'lg_entered', 't_lg_v5', 't_lg_v6', 'x_lg_fl_f_sky', 'xd_lg_fl_lookout', 'kv_k_indigo', 'lorelei', 'champion'];
const DEEP = ['cin_fl_s_hoist', 'kv_seafoam', 'b_cin_ice_1', 'b_cin_ice_w', 'b_cin_ice_e', 'cin_dammed', 'cin_articuno', 'cin_articuno_fled', 't_cin_i1', 't_cin_i2', 'x_cin_fl_s_f8'];

const BOARDS_AT = {
  // Seafoam can be reached before Strength is earned, so its boards wait for it
  seafoam_b2: { board: 'bridge', style: 'ice', roof: 11, cell: 2.2, side: 0.5, deep: 4, past: [...DEEP, 'kv_seafoam_b3', 't_cin_fl_s_t2', 'x_cin_fl_s_f6', 'x_cin_fl_s_f7'] },
  seafoam_b3: { board: 'slide', style: 'ice', roof: 12, cell: 2.1, side: 0.5, deep: 4, past: DEEP },
  victoryroad_2f: { board: 'pair', style: 'hall', main: true, cell: 2.1, deep: 0.3, past: [...SUMMIT, 'lg_fl_hoist', 'kv_victoryroad_3f', 'x_lg_fl_f_ash', 'xd_lg_fl_ash'],
    sub: 'Weight the plates and the way up opens' },
  victoryroad_3f: { board: 'trio', style: 'hall', main: true, cell: 2, front: 2.4, deep: 0.3, past: SUMMIT,
    sub: 'The last trial before the summit' },
};

/** Lines of people on these floors that the challenges made stale. */
export const LINES = {
  cin_fl_s_guide: (api) => [
    'Welcome to the Seafoam Islands! Four floors of ice lie under this one, and each is colder than the last.',
    'Either path around the tide pool leads to the stairs down, at the far end of this grotto.',
    api.held('hm_strength') ? 'You know Strength? Good. Boulders bar the way down from B2F, and they have kept most of my team out for years.'
      : 'Have a look around. You can get as far as B2F without Strength, but the boulders there won\'t budge without it.',
    api.flag('cin_fl_s_hoist') ? 'I heard the old hoist running again. That was you, wasn\'t it? Thank you!' : 'My colleague Hilde has a camp on B2F. Pack plenty of medicine before you go down. It\'s a long way to the bottom.',
  ],
  cin_fl_s_mason: (api) => (api.flag(flagOf('cin_fl_s_site2'))
    ? ['A bridge of your own making. The old masons would have nodded. Grudgingly.', 'Take the narrow passage on the far side to reach B3F.']
    : ['See those grooves in the floor ahead? Boulders have been rolled across this shelf for longer than anyone remembers.',
      'The way to B3F is the narrow passage on the far side of the shelf.',
      api.held('hm_strength') ? 'Drop one boulder into the pit to make a crossing. The plate on the far side wants a weight of its own.' : 'The way down is shut. If you want to shift stones like these, ask the Safari warden in Fuchsia.']),
  lg_fl_ccangler: () => [
    'The lake is up, and it has a temper. Currents cross it between the reefs and drag toward the whirlpools.',
    'The gap in the reef lies to the east. Steer against the pull, because anyone caught in a whirlpool gets spat right back out.',
  ],
  lg_fl_ccgauge: () => [
    'A depth gauge left by the survey team. The water stands near the highest mark.',
    'A note is tied to it: "Lake high. Only Surf will carry you across. Keep clear of the whirlpools."',
  ],
};

function boards(DEFS) {
  for (const [area, o] of Object.entries(BOARDS_AT)) {
    const D = DEFS[area], s = D?.sites?.find((q) => q.kind === 'strength'); if (!s) continue;
    const P = puzzle(D, area, fit(s, o));
    s.allow = [...(s.allow || []), `hmc_${P.id}_lever`, `blk_hmc_${P.id}`];
    if (o.sub) D.places = D.places.map((p) => (Math.hypot(p.at[0] - s.at[0], p.at[1] - s.at[1]) < 3 ? { ...p, sub: o.sub } : p));
  }
}

function tunnel(D) {
  const A = 'rocktunnel_b1', s = D?.sites?.[0]; if (!s) return;
  darken(D, A, { group: 'rocktunnel', guides: true, greet: 'lav_asked', text: 'The lower tunnel is even darker than the one above.' });
  // the east passage opens into a chasm that only shows its way across in the light
  // the reward chamber moves east to make room, and its pickup follows
  D.ground = [...D.ground.filter((g) => !(g.disc && !g.cut && g.disc[0] > 25)), { rect: [25, -4, 7, 8, 0, 2] }, { path: [[30, -3], [37, -3]], w: 2, sharp: true }, { disc: [38, -3, 4] }];
  s.at = [29.5, -4]; s.size = [25, 16]; s.exit = [39.5, -3];
  lock(D, A, {
    id: s.id, kind: 'path', w: 1.3, dim: true, moved: { lav_fl_r_cache: s.exit }, pit: [{ rect: [25.6, -4, 6.2, 9.5] }],
    path: [[18.5, -3], [22, -3], [22, -9.5], [26, -9.5], [26, 1], [29.5, 1], [29.5, -3], [33, -3]],
    ends: [[17.8, -3], [33.8, -3]], past: ['lav_fl_r_cache'],
    text: 'The floor ends at your toes. Cold air rises out of a drop you cannot see.',
  });
  const wild = D.wild; D.wild = (x, z) => x < 15 && wild(x, z);
}

function plant(D) {
  const A = 'powerplant', s = D?.sites?.[0]; if (!s) return;
  // only the vault and its passage are dark; the cable maze south of z = 2 stays lit
  darken(D, A, { group: A, region: [{ rect: [41, -12, 11, 16] }], text: 'Every lamp in the reserve vault died long ago.' });
  const L = lock(D, A, {
    id: s.id, kind: 'switch', at: [[36.5, -15.5], [45.5, -12.5]], ends: [[41, -15.5], [41, -21]],
    gate: { at: [41, -18.3], hw: 7.5, yaw: PI, style: 'force' }, past: ['lav_fl_p_item5'],
    text: 'A barrier of live current seals off the back of the vault. Cables run from it under the floor.',
  });
  s.allow = [...(s.allow || []), ...L.at.map((_, i) => `hmc_${L.id}_${i}`), `blk_hmc_${L.id}`];
  const wild = D.wild; D.wild = (x, z) => !(x > 33 && z < 2 && z > -25) && wild(x, z);
}

function lake(D) {
  const A = 'ceruleancave_2f', s = D?.sites?.[0]; if (!s) return;
  delete D.floorY;
  // A reef splits the lake. The south current drags west into a whirlpool, away from the gap,
  // and the north current drags east into another.
  flow(D, A, {
    id: s.id, main: true, indoor: true, y: s.waterY, water: s.water, surf: s.surf,
    text: 'The lake is churning! Steer against the current to reach the gap in the reef.',
    lanes: [{ pts: [[12, 3.7], [-12, 3.7]], w: 3.2, speed: 4.5 }, { pts: [[-12, -3.7], [12, -3.7]], w: 3.2, speed: 4.5 }],
    whirls: [{ at: [-7.4, 3.9], r: 2.5, pull: 5 }, { at: [8, -4.3], r: 2.1, pull: 4.5 }],
    rocks: [[-9.8, 0.3, 1.3], [-7.6, -0.2, 1.1], [-5.6, 0.2, 1.2], [-3.5, -0.3, 1], [-1.6, 0.1, 1.1], [7.6, 0.6, 1.1], [9.8, 0.3, 1.3]],
    buoys: [[0.2, 1.8], [0.2, -1.8]],
    way: [[1, 9], [2.5, 4], [2.8, 0], [2, -4], [1.5, -9]],
    box: [-11, -8.5, 11, 8.5],
  });
}

export function installAll(DEFS) {
  boards(DEFS);
  tunnel(DEFS.rocktunnel_b1);
  plant(DEFS.powerplant);
  lake(DEFS.ceruleancave_2f);
}
