import { rng } from '../../core.js';
import { createIndoorLight } from '../../hd/light.js';
import { createSite } from '../../hd/town.js';
import { occupancy, seedOf } from './util.js';
import { CAVE_STYLES, caveEnv, buildCave } from './interior/cave.js';
import { ROOM_STYLES, defaultStyle } from './interior/styles.js';
import { buildRoom, roomEnv } from './interior/room.js';

// Interiors and dungeons of the campaign. Rooms keep the fixed high camera; dungeons are seen from above
// and walls between the camera and the player drop out of the way, so any floor plan stays readable.
//
// `shell` on an area overrides any field of its style. Optional fields:
//   height, low            wall height (4.5 by default, taller for gyms, towers and mansions) and cut height
//   accent, accent2, wains, cap, lamp, sun   extra colors
//   theme                  gym palette: electric garden dojo psychic volcano earth poison ice ghost dragon champion water rock
//   emblem                 gym emblem: bolt leaf flame drop eye fist rock flake wisp claw crown ball
//   mood                   'dim' or 'dark'
//   view                   window view: meadow sea city night dusk
//   outside                surroundings: garden plaza sea city gloom void, or false
//   decor                  false, or a density multiplier for wall dressing
//   furniture, windows, marks, motes, mist, shafts, wisps, hero   false turns that layer off
//   title                  text on the showpiece wall
//   clear                  [[x, z, r]] spots kept free of dressing
//   lights                 [[x, y, z, color, power, reach]] extra baked lights
//   paint(g, shell)        draws on the floor overlay in metres (x, z)
//   cutaway, cutFront, cutProps, adopt   false disables lowering walls, the low front wall, fading props, relighting props
//   thick, water           wall thickness, water color
// Portals: `stairs` true, 'up' or 'down'; `look` forces 'door' | 'exit' | 'gate' | 'up' | 'down'; `sign` adds a plaque.

export const STYLES = { ...ROOM_STYLES, ...CAVE_STYLES };

const rocky = (k) => k === 'cave' || k === 'ice';

function styleOf(D) {
  const name = STYLES[D.style] ? D.style : defaultStyle(D);
  return { ...STYLES[name], ...D.shell, kind: STYLES[name].kind || name };
}

export function buildInteriorShell(A, D, scene) {
  const S = styleOf(D);
  const big = D.kind === 'dungeon', own = scene.shell !== false;
  A.indoor = true;
  if (big) { A.cave = true; A.dungeon = true; A.cam = { pitch: 0.95, dist: 14, maxDist: 20, ...D.cam }; }
  else if (D.cam) A.cam = D.cam;
  else if (own && !rocky(S.kind)) A.cam = { pitch: 0.64, dist: D.size && D.size[0] <= 16 ? 10.5 : 11.5 };
  A.wide = D.wide ?? (!D.size || D.size[0] > 20);
  if (D.size) { A.hw = D.size[0] / 2; A.hd = D.size[1] / 2; }
  A.caveD = big ? (x, z) => D.walk.d(x, z, 20) : undefined;
  A.ground = D.floorY || (() => 0);
  const env = !own ? {} : rocky(S.kind) ? caveEnv(D, S) : roomEnv(D, S);
  A.light = createIndoorLight(A.scene, { background: S.bg, far: big ? 70 : 60, ...env, ...D.env });

  const seed = seedOf(D.id), R = rng(seed), occ = occupancy(), parts = [];
  for (const [x, z, r] of D.spots) occ.add(x, z, r);
  const F = { height: A.ground };
  const site = createSite({ area: A, F, layout: {}, name: D.id, seed: seed % 1000 });
  const ctx = {
    A, D, S, R, site, free: occ.free, take: (x, z, r) => { occ.add(x, z, r); shell?.clear?.(x, z, r); }, edge: (x, z) => D.walk.d(x, z, 20),
    put(x, z, ry, fn, o = {}) { site.chunk(x, o.y ?? A.ground(x, z), z, ry, (C) => { fn(C.K, C); if (o.r) C.circ(0, 0, o.r); if (o.box) C.rect(0, 0, o.box[0], o.box[1]); }, o.far || 200); occ.add(x, z, o.space ?? (o.r || 1)); shell?.clear?.(x, z, o.space ?? (o.r || 1)); },
    part(p) { A.scene.add(p.object); parts.push(p); },
  };
  const doors = scene.doors !== false, list = Object.values(D.portals).filter((p) => !p.bare);
  let shell = null;
  if (own) shell = rocky(S.kind) ? buildCave(ctx, { doors, defer: true }) : buildRoom(ctx, { doors, defer: true });
  else if (doors && list.length) shell = buildRoom(ctx, { doors, defer: true, bare: true });
  if (own && shell) ctx.shell = shell;
  // each doorway still takes its turn in the site's seed sequence and its patch of floor
  if (doors) for (const p of list) ctx.put(p.x, p.z, p.yaw, () => {}, { space: 2 });
  scene.build?.(ctx);
  const built = site.finish(); A.scene.add(built.object); parts.push(built);
  shell?.finish?.(built.object);
  A.updaters.push((dt, t, cam) => { for (const p of parts) p.update?.(dt, t, cam); });
  scene.after?.(ctx);
}

const withKind = (ctx, fallback) => ({ ...ctx, S: { ...ctx.S, kind: ctx.S.kind || Object.keys(STYLES).find((k) => STYLES[k].wall === ctx.S.wall && STYLES[k].floor === ctx.S.floor) || fallback } });

/** Floors and walls for any plan. */
export function roomShell(ctx) {
  const c = withKind(ctx, 'room');
  return rocky(c.S.kind) ? buildCave(c, { doors: false, defer: false }) : buildRoom(c, { doors: false, defer: false });
}

/** A sculpted cavern around any plan. */
export function caveShell(ctx) {
  const c = withKind(ctx, 'cave');
  return buildCave(rocky(c.S.kind) ? c : { ...c, S: { ...c.S, kind: 'cave' } }, { doors: false, defer: false });
}
