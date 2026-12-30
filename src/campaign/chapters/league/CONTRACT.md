# League chapter: contract between layout, story and scenery

Temporary working notes for the scenery helpers. Removed before hand-off.

- `layout/*.js` holds the floor plans and every anchor the story uses. Read anchors from there; never hard-code copies.
- Scenery lives in `scene/<group>.js` (default export `{ areaId: sceneDef }`), with extra modules in `scene/<group>/`.
- `D.keep` lists `[x, z, r]` story spots. Call `ctx.take(x, z, r)` for each before scattering, and keep colliders off them.
- Custom obstacle models: register `LOOKS[name] = (A, b) => Object3D` (from `../shared.js`) at module load. The object is placed at the block with `rotation.y = b.yaw`; local X spans the passage. On opening it sinks 3 m (gate) or slides (strength). Models are not built under `G.noRender`.
- Story talks to scenery through `A.onEvent(name, arg)`. A handler may return a promise; the story awaits it. Every handler is optional, and the story works without any scenery.
- Dynamic state must also be derived from flags (`G.S.flags`) in `A.arrive` and/or an updater, because areas are cached and saves can be loaded.
- Keep the walking line between entrances, exits and story spots clear. Colliders must not depend on quality.

## vir_gym (`scene/gym.js`, `layout/gym.js`)
- `GYM.rooms` floor plan. `GYM.arrows`: draw an arrow tile at `at` pointing to `path[0]`. Keep every ride path free of props. Do not reveal which arrow is correct through its look, except that the bonus arrow may differ.
- Arrows with `opens` have a floor switch under `path[press]`.
- An arrow is live while `!flags[stage]` and `!flags.giovanni`. Dim spent arrows.
- `LOOKS.gymgate`: stone gate about 4 m wide.
- Statues at `statueL`, `statueR` (inspectable; collider r <= 0.6). Desk behind Giovanni at `desk`. Ledger stand at `ledger`.
- Events: `ride` (arrow id), `switch` (flag), `reveal` (Giovanni turns to face the player), `disband`.

## k_route23 (`scene/route23.js`, `layout/route23.js`)
- `ROUTE23.checks`: four checkpoint gateways. The passage runs along Z, half width `hw`. Build the arch around `at` and show both badges of `badges` (colors in `BADGES`, `src/data.js`). `LOOKS.checkgate` is the barrier (about 5.5 m wide).
- `decks` are `bare`: build the bridge (`ROUTE23.bridge`, top at y 0.3) and the islet (`ROUTE23.isle`, top at y 0.3).
- South exit is the League gate; north exit is the mouth of Victory Road.
- Events: `ambush`, `check` (index).

## victoryroad (`scene/victory.js`, `layout/victory.js`)
- `VICTORY.puzzles`: for each boulder draw a groove from `at` to `to`, a floor switch at `to`, and a movable boulder that rests at `at`, or on `to` once `flags[b.id]`. Boulders with `ways` also get short decoy grooves in the other listed directions (north = -Z, east = +X).
- Boulders are solid through the story NPC; add no collider for them.
- `LOOKS.stonegate`: barrier about 4.5 m wide.
- `VICTORY.ember`: Moltres' volcanic side chamber.
- Events: `push` ({ id, to }) moves the boulder to `to` and resolves when it arrives; `nudge` ({ id, dir }) rocks it the wrong way and back; `solved` (flag); `moltres`.

## k_indigo (`scene/indigo.js`, `layout/indigo.js`)
- `buildings.league`: the grand League building (44 x 24, door on local +Z).
- Supply stall at `INDIGO.stall` behind the clerk. Eight badge plinths at `plinths`. Ornamental basins fill the `ponds` cut-outs.
- The terrain falls away outside the rim: treat the drop as a sea of clouds or distant lowland.

## Elite Four (`scene/elite.js` for lorelei, bruno, agatha; `scene/finale.js` for lance, champion; `layout/elite.js`)
- Use `shell: false, doors: false` and build the whole hall. The forward door looks sealed until `flags[id]`.
- Events: `intro`, `defeat`.
- Champion extras: `fame` is the Hall of Fame machine behind the champion. Keep `mark`, the lane from `oakFrom` to `oak` clear. Events: `intro`, `defeat`, `oak`, `crown` (celebration before the ending).

## ceruleancave (`scene/cerulean.js`, `layout/cerulean.js`)
- `CERULEAN.way` is the true route; hint at it subtly. `notes` and `relic` are inspectable props.
- Events: `awaken`, `calm`.
