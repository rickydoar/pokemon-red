# Land builder

`buildLand` in `../land.js` turns an outdoor area into terrain, scenery, gateways, decks and a backdrop.
Every field below is optional. Fields described in `../../README.md` keep their meaning.

## Themes

`meadow forest autumn rocky dusk coast savanna city island`. `island` is volcanic; `look: { volcanic: false }` makes it tropical, and `look: { volcanic: true }` makes any theme volcanic.

A theme supplies lighting, water style, ambient life and a horizon. An area's own `env` or `ambient` replaces the theme's entirely. `waterLook` and `horizon` are merged over it.

## `look`

| Field | Meaning |
| --- | --- |
| `ground` | Ground palette: `savanna`, `volcanic`, `dusk`, `tropical`, an object `{ preset, ...overrides }` (see `GROUNDS` in `palette.js`) or `false` for the stock ground. With a palette, painting `forest` above the theme's weight greens the ground and `rocky` bares it |
| `relief` | `{ cliff, terrace, ridge, mesa, beach, bank, lift }` shape of the surrounding land |
| `dress` | What grows where. See `themes.js`. `lone: 'palm'` adds a few solid trees in wide open ground (off by default) |
| `pure` | `true` keeps `trees` and `bush` exactly. Otherwise, in savanna, island and dusk, lists made only of the old stand-in species use the theme's own |
| `stone` | `lava`, `red`, `dusk` or `''` recolors scattered rock |
| `gate`, `gateLook` | `timber stone civic shrine safari` and its colors |
| `deck`, `deckLook` | `bridge rustic pier` and `{ wood: [..], beam, dark, paint, rail }` |
| `roadside` | `false` drops fences and lanterns along the edge |
| `motes` | `wisp`, `embers`, `dust` or `null` |

## `terrain`

| Field | Meaning |
| --- | --- |
| `sea` | `true` surrounds the area with sea; `'n'`, `'se'` or `['n', 'e']` opens sides; `false` keeps all water inland |
| `cliffs`, `beach` | Share of rock faces (0..1) and beach width in meters |
| `valleys` | `false` stops valleys behind gateways and rock behind cave mouths |
| `landings` | `false` leaves the ground around decks untouched |
| `backdrop` | `true`/`false` forces the land beyond the field on or off |
| `paint` | May also set `o.bare` (0..1) to thin grass under a palette |

When an area has `water`, `surf` shapes no longer carve the ground, so they may overlap the shore. Water paths flow by themselves; `flow: false` or `flow: -1` on a shape stops or reverses that. Small shapes cut out of `ground` stay level and clear.

## Other fields

- Exits: `look` picks a gateway style (`cave`, `buoy`, `landing` or one above), `w` its half width, `sign` its text (`false` for none).
- Decks: any shape works. `style`, `rail` (`false`, `true`, `'rope'`, `'cross'`, `'plain'`), `lamps: false`.
- `horizon`: `tint: [r, g, b]`, `volcano: false` or a compass fraction 0..1.
- `ambient.motes`: as `look.motes`.
- Trails and roads: `dress: false`. Zones: `scatter: false`.
- `D.keep: [[x, z, r]]` keeps scattered scenery away.

## Scene context

`ctx.slope(x, z)` and `ctx.sea(x, z)` join the existing helpers. `ctx.add` accepts the new kinds:
`palm acacia baobab gnarled cypress duskpine duskwillow scrub duskbush hibiscus emberbush hedge palmlet tuft drygrass dunegrass rustgrass duskgrass ashgrass aloe monstera basalt vent mound kopje driftwood shells flagstones`, and `lava`, `red` or `dusk` before `rock boulder spire cliff pebbles`.

`A.world.nature.stats` and `A.world.stages` report cost. Areas left behind release their GPU buffers and restore them on return.

## Preview

`T=meadow,coast V=main,gate node tools/dev/shot.mjs land /tmp/land tools/dev/land-shots.mjs`. `AREA=k_route5` shows a real area. `tools/dev/land-check.mjs` builds unusual cases.
