# Cinnabar chapter: contract between story and scenery

Layout tables in `layout/*.js` hold every anchor the story uses. Scenery lives in `scene/<area>.js` and is wrapped by `scene.js`.

## Scene module extras
- `model(A, b)` returns an Object3D for obstacle `b` (origin on the floor at `b.at`, rotated by `b.yaw`), or nothing for the default. The runtime hides it when open. Strength boulders slide by `b.push` and shrink away; gates sink 3 m only when opened through `use`. Doors opened by a flag simply vanish, so for an animated door return an empty `THREE.Group` and draw the door yourself, reading `G.S.flags[b.key]`.
- `events: { name(arg, ctx) }` answers `api.event(name, arg)`. Persistent state must be read from `G.S.flags` every frame or on `A.arrive`, because areas are cached and saves can change.
- `D.solids` colliders are registered for you. Draw the prop on that footprint.

## Flags and events
| Area | State in `G.S.flags` | Events |
| --- | --- | --- |
| k_sea | none. Swimmers are NPCs with `n.swim`, sunk to chest depth by `scene.js` | none |
| seafoam | `b_cin_ice_1`, `b_cin_ice_w`, `b_cin_ice_e` (boulder pushed; w/e end in `FOAM.pitW/pitE`), `cin_dammed` (torrent calm, crossing open), `cin_articuno` (Articuno gone, unless `cin_articuno_fled` and `champion` bring it back) | `dam` (count 1 or 2), `articuno` (battle starts) |
| k_cinnabar | `cin_amber` (Old Amber taken from `TOWN.amber`), `cin_stake0..2` (survey stake checked), `secretkey` (gym unlocked) | `amber`, `stake` (index), `unlock` |
| mansion1/2 | `cin_switch` (switch on), `secretkey` (all doors released). Use `doorOpen(d.kind)` and `switched()` from `layout/mansion.js`. `cin_key` (key taken) | `switch` (boolean, new state), `release` |
| cin_lab | `cin_rev_helix`, `cin_rev_dome`, `cin_rev_amber` | `revive` (species id), lasts about 2 s |
| cin_gym | `cin_quiz1..4` (door i open), `blaine` | `right` (i), `wrong` (i), `blaine` (battle starts) |

## Props the story expects
- k_sea: pier at `SEA.dock` (default deck unless `bare`), beach hut, lifeguard tower, floating raft under `SEA.raft` (r 3.2, top at y -0.45, no default deck), twin frosted peaks, cave mouth at `SEA.cave`, wreck on the south islet, markers for the two sea exits.
- seafoam: frosted boulders, pits, torrent across `FOAM.torrent` with a crossing that appears when dammed, Articuno's dais.
- k_cinnabar: custom gym, mansion, lab and house exteriors (`buildings: { cin_gym, mansion, cin_lab, cin_house }`), volcano smoke and lava along `TOWN.lava`, hot springs, Nils's camp, three survey stakes, the amber in a petrified trunk, a visible lock on the gym door.
- mansion: a statue with glowing eyes on each `FLOORS[fl].statues` spot, a desk with a diary on each `MANOR.diaries` spot, colour-coded doors (`a` and `b`), a disguised passage for the `secret` door, the shattered tank at `MANOR.tank`.
- cin_lab: revival chamber, fossil display, research board, photograph.
- cin_gym: a quiz machine on each `q.machine` facing +Z, furnace doors, Blaine's dais.
