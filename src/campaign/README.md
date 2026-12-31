# Later campaign

Everything after Bill's cottage lives here. The world is split into areas that are built on first visit and joined by portals.
Only the most recently visited areas stay built (`src/hd/gfx/residency.js`). Older ones are released and rebuilt on return, so keep lasting state in flags and don't hold on to an Area or its scene outside it.

- `world.js`: area ids, links between areas, and the ordered story `STEPS`.
- `chapters/<chapter>/index.js`: layout and story of one chapter. Must import in Node (no three.js scenes, DOM or `import.meta.glob`).
- `chapters/<chapter>/scene.js`: scenery for that chapter's areas. Browser only.
- `story.js`: the `api` handed to a chapter's `story(api)`.
- `build/`: shared builders for land, interiors and traversal props.
- `data/`: species, moves, items, badges.

North is -Z. `yaw` 0 faces +Z, `PI/2` faces +X. `face(x, z, tx, tz)` and `along(pts, t, off)` are in `geo.js`.

## Chapter module

```js
export default {
  areas: { k_route5: {...}, verm_gym: {...}, '@verm_center': { guest: ['Name', 'look', 'Line'] } },
  goals: { cut: () => ({ t: 'Board the S.S. Anne', area: 'ssanne', x: 0, z: -10, side: '' }) },
  story(api) { ... },
};
```

A goal points at the NPC, spot or obstacle to use next. The autopilot follows it across areas. Players see only its text, so `t` and `side` should say enough to find the way. Put `x, z` exactly on that NPC. For a goal reached by walking into a trigger, add `r` (arrival radius). When progress inside a step changes, return the next sub-goal.

## Area definition

Shapes are described in `geo.js`: `{ path, w }`, `{ disc }`, `{ oval }`, `{ rect }`, plus `cut: true`.

| Field | Meaning |
| --- | --- |
| `name`, `sub`, `biome`, `music`, `habitat` | Defaults for the area. `habitat`: meadow, forest, water, cave, indoor, mountain, volcano, safari |
| `ground` | Walkable shapes. Or `size: [w, d]` for one rectangular room centred on the origin |
| `zones` | `[{ id, name, sub, path+w \| at+r \| ground, town, enc, grass, biome, habitat, music, pave, paveInset, style, center }]`. Zone ids `vermilion`, `route10`, `lavender`, `celadon`, `fuchsia`, `saffron`, `cinnabar`, `indigo` unlock their Center |
| `exits` | `{ linkId: { at, yaw, r, back, spawn, label, locked, gate, open(), hidden(), before(), manual, any, stairs, bare } }`. `yaw` faces into the area, away from the exit. Every link in `world.js` touching the area needs one |
| `buildings` | `[{ id, kind, x, z, ry, w, d, roof, wall, label, name, to, locked, style }]`. `kind` center, mart, gym, house or your own. `to` is a link id and creates that portal at the door |
| `enc`, `grass` | Encounter table `[[species, min, max, weight]]` and tall grass `[[x, z, r]]` |
| `wild`, `wildRate`, `roam` | Dungeons: `wild: true` or `(x, z) => bool` for random encounters anywhere; `roam: [[x, z, r]]` for visible wild Pokémon |
| `noWild()` | Suppresses encounters |
| `trails` | Side paths `{ id, kind: 'spur'\|'loop'\|'hidden', w, pts, name, sub, goal, grass, enc, biome, path }`. Hidden trails count as secrets on reaching `goal` or the widest point |
| `places` | `[{ id, at, r, name, sub, kind }]` named or hidden (`kind: 'hidden'`) spots without a trail |
| `finds`, `folk` | Same format as `src/explore/trails.js`. Prefix ids with your chapter |
| `blocks` | Obstacles `[{ id, kind: 'cut'\|'strength'\|'gate'\|'none', at, r, box: [hw, hd], yaw, needs, until, text, label, use(api, b), then(api, b), push, model(A, b), bump }]`. `until` opens it when that flag or item is held; `use` returns true to open. Navigation routes through blocks, so the player bumps into them, unless the area sets `navDoors` |
| `pads` | `[{ at, to: [x, z, yaw], r }]` warp pads. Set `pockets: true` when pads join separate islands |
| `slides` | `[{ at, path: [[x, z], ...], r }]` arrow tiles |
| `tick(api, dt, A)` | Per-frame logic |
| `via(w, p)` | Redirects the waypoint `w` for a player at `p`, for example to the next warp pad or switch. Return null to keep `w` |
| `navDoors` | Navigation goes around closed blocks, for doors that a switch elsewhere opens |
| `water`, `surf`, `surfEnc`, `decks` | Land only. `water` shapes carve lakes and sea; `surf` shapes are where Surf works (overlap the shore by a few metres); `decks` are walkable shapes with `y` |
| `theme`, `look`, `terrain`, `env`, `horizon`, `waterLook`, `ambient`, `scatter`, `style` | Land look. See `THEMES` in `build/land.js`. `terrain: { base(x,z), hills, roll, flats: [[x,z,r,y]], shape(x,z,h,e), paint(x,z,o,e,wd), margin, depth }`. `env` takes `makeEnv` options. `style` picks civic building styling (`viridian`, `pewter`, `cerulean`) |
| `cave`, `style`, `shell`, `cam`, `floorY`, `wide` | Interiors. See `STYLES` in `build/interior.js` and the optional `shell` fields in `build/interior/README.md`. `shell: { decor: false }` drops the automatic dressing. Exits take `stairs: true`, `'up'` or `'down'` |
| `speed`, `spotLook`, `spawn`, `center` | Movement multiplier, hiding-spot look, default arrival `[x, z, yaw]`, respawn Center |

## Scene module

A chapter's scenery loads the first time one of its areas is entered. Register hooks and define scenery only for that chapter's own areas.

`export default { areaId: { reserve(ctx), build(ctx), after(ctx), buildings: { style: (C, b, town) => height }, gate(K, C, portal), shell: false, doors: false } }`

`ctx` has `A` (Area), `D` (definition), `R` (seeded rng), `site`, `free`, `take`, `edge(x, z)`, `put(x, z, ry, (K, C) => {}, { r, box, y, space, far })`, `part({ object, update })`. Land adds `F`, `add(kind, x, z, s, o)`, `each`, `water`, `road`, `height`, `scatter`. Interiors add `ctx.shell` with `clear(x, z, r)` and `light(x, y, z, col, power, r)`. Set `A.onEvent = (name, arg) => {}` to answer `api.event(name, arg)` and `A.arrive` for arrival.

Custom buildings use the civic kit (`src/hd/world/civic/`), door on local +Z.

## Traversal

`build/props.js` supplies the shared obstacles, gateway and surf mount (models in `build/traversal/`).

- `blocks`: `scale` sizes the model. A `gate` spans its `box` and picks a look from the area; `style: 'wood'|'iron'|'force'|'stone'` overrides it and `color` tints a force field. Opening a nearby block through `use` or `until` plays its animation.
- `exits`: every portal gets ground chevrons and a name tag. `mark: false` hides both, `dest` renames the tag, `tagY` sets its height and `shut` replaces the prompt while locked.

## Tools

- `node tools/dev/campaign-check.mjs [chapter]`
- `node tools/dev/compat-check.mjs` also checks boss and trainer teams and that every species is obtainable. `node tools/dev/balance-sim.mjs [exp|money|boss|e4]` simulates levels, income and boss win rates.
- `CH=<chapter> node tools/dev/shot.mjs '?debug' /tmp/cr tools/dev/campaign-reach.mjs --w 480 --h 270`
- `FROM=<step> TO=<step> node tools/dev/shot.mjs '?debug' /tmp/ct tools/dev/campaign-test.mjs --w 480 --h 270`
- In the page: `DBG.stage('<step>', { area, x, z, party, flags })`. Before `DBG.place(area, ...)` in an area not built yet, `await DBG.load(area)`.
- `node tools/dev/campaign-bench.mjs` measures draw calls and triangles in every area; `--startup` and `--tour` measure startup and memory.
- Optional land fields (palettes, sea, gate and deck styles, new plants) are listed in `build/land/README.md`.
- `node tools/dev/shot.mjs '?debug' /tmp/map tools/dev/campaign-map.mjs --w 1280 --h 720` (or with `tools/dev/touch.mjs`) exercises the map.

## Map

`map.js` and `atlas/` draw the region map and the minimap from the area data. Neither marks the objective or the route to it, shows key-item pickups or previews where a warp pad leads. Hidden trails, and small indoor rooms around a hidden place, stay off the map until found, and landmarks appear once visited. Optional: `map: false` on a shape, trail, place, exit, building, block or pad leaves it off; `secret: true` on a shape with an `id` hides it until `xd_<id>` is set; `mapPaint(g, { tree, building, A, D })` on an area draws extra detail in world units.
