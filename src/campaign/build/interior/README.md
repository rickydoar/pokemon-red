# Interior builder

`buildInteriorShell` in `../interior.js` turns any floor plan into floors, walls, trim, dressing, baked lamp light and doorways.
Every field below is optional. Fields described in `../../README.md` keep their meaning.

## Styles

`room gym ship hideout tower office mansion cave ice`.

Without a `style`, an area with `cave: true` gets `cave` (`ice` for `seafoam` or `biome: 'ice'`), gyms, the dojo and League halls get `gym`, and the S.S. Anne, Pokémon Tower, Rocket Hideout, Silph Co., Pokémon Mansion and Cinnabar Lab get the style that fits them. Everything else is a `room`.

## `shell` for built interiors

| Field | Meaning |
| --- | --- |
| `floor`, `wall`, `trim`, `bg` | Base colors. Other colors follow them. Setting `bg` also drops the outdoor surroundings |
| `tex`, `wallTex` | A layer of `src/hd/town/tex.js` other than the style's own replaces the procedural floor or wall pattern |
| `height`, `low`, `thick` | Wall height (4.5, gyms 5.5, towers and mansions 5), height of cut walls (0.5), wall thickness (0.45) |
| `accent`, `accent2`, `wains`, `cap` | Colors of banners and rugs, gilding, wainscot and wall tops |
| `lamp`, `sun` | Colors of lamp light and of light through windows |
| `theme` | Gym palette: `electric garden dojo psychic volcano earth poison ice ghost dragon champion league water rock`. `false` keeps the plain palette |
| `emblem` | Gym emblem: `bolt leaf flame drop eye fist rock flake wisp claw crown ball` |
| `mood` | `bright`, `dim` or `dark` |
| `view` | What windows show: `meadow sea city night dusk` |
| `outside` | Surroundings: `garden plaza sea city gloom void`, or `false` for none |
| `decor` | `false` drops all dressing and floor markings; a number scales the density |
| `furniture`, `windows`, `marks`, `hero` | `false` drops floor-standing pieces, windows, rugs and floor markings, or the showpiece wall |
| `motes`, `mist`, `shafts`, `wisps` | `false` drops that part of the atmosphere |
| `title` | Text on the showpiece wall |
| `clear` | `[[x, z, r]]` kept free of floor-standing dressing |
| `lights` | `[[x, y, z, color, power, reach]]` extra baked lights. `false` drops the automatic fill |
| `paint(g, shell)` | Draws on the floor overlay. The 2D context is in metres, x and z |
| `water` | Color of `water` and `surf` shapes |
| `cutaway` | `false` keeps every wall standing |
| `cutFront` | `false` keeps the south wall full height under a fixed camera |
| `cutProps`, `adopt` | `false` stops chapter props dissolving in front of the player, or leaves their material untouched |

## Camera and cutaway

Rooms without `cam` use pitch 0.64 and distance 10.5 to 11.5. Under a fixed camera (rooms, and dungeons with `cam.maxYaw`) the south wall is built low. In dungeons, wall sections between the camera and the player drop to `low` and what hangs on them is hidden.

## Exits

A portal within 4.5 m of the wall behind it is set into that wall. Elsewhere it becomes a free-standing gate. Locked portals show closed doors or a barrier, and `hidden` portals appear only once revealed. `bare: true` skips one portal; `doors: false` on the scene skips all.

| Field | Meaning |
| --- | --- |
| `stairs` | `true` picks the direction from the link (`*_up*`, `*_down*`), or `'up'` / `'down'`. The far end of an `*_up*` link gets stairs down unless `stairs: false` |
| `look` | Forces `door`, `exit`, `gate`, `up` or `down` in built interiors |
| `sign` | Plaque over a doorway in built interiors |

## `ctx.shell`

Available in `build(ctx)` when the builder makes the shell.

| Member | Meaning |
| --- | --- |
| `kind`, `style` | Style in use and, in built interiors, its resolved fields (`look` in caves) |
| `clear(x, z, r)` | Keeps dressing away. `ctx.take` and `ctx.put` do this too, and colliders and tall props against walls are avoided |
| `light(x, y, z, color, power, reach)` | Adds a baked light |
| `height(x, z)` | Surface height |
| `wallHeight`, `walls` | Built interiors: wall height and wall edges `{ ax, az, bx, bz, len, nx, nz, ry, low }`, where `n` points into the room |
| `object`, `mat` | Root group and, after building, the material |

## Caves

`cave` and `ice` sculpt rock around the floor plan. `decor`, `clear`, `lights`, `height`, `low`, `mist`, `motes`, `water` and `cutaway` work as above.

| Field | Meaning |
| --- | --- |
| `floor`, `wall`, `trim`, `bg` | `floor` and `wall` re-tint the palette; a vivid `trim` tints the glow |
| `flavor` | `plain earth dark crystal rugged ember`. Picked from the area id otherwise |
| `crystals`, `crystalDensity` | `false`, a density, one color or a list of colors |
| `mushrooms`, `lamps`, `falls`, `snow`, `drifts` | `false` or a density |
| `shafts`, `shaftColor` | `false`, a density, or `[[x, z, r, color]]` |
| `rough` | Ruggedness of the rock |
| `open`, `pools` | Extra open ground and decorative water outside the floor, as `[x, z, r]` or shapes |
| `tints` | `[[x, z, r, color, strength, glow]]` local color zones |
| `trail` | `false`, a strength, or a polyline `[[x, z], ...]` |
| `waterDeep`, `waterY`, `waterDrop`, `waterDepth` | Water color at depth, fixed level, drop below the floor, depth |
| `key`, `bounce` | Strength of the key light on rock, color of the fill light |
| `stairs`, `timber` | `'stairs'` or `'ladder'` (per exit: `ladder: true`); wooden frames at exits |
| `roof`, `seed` | `true` builds a roofed cavern, the default when `cam.pitch` is below 0.5; `seed` varies the layout |

`ctx.shell` in caves adds `edge`, `wall`, `wet`, `waterY` and `ceil` (each `(x, z)`), `open(...shapes)`, `pool(...shapes)`, `trail(points)`, `tint(x, z, r, color, strength, glow)`, `shaft(x, z, r, color)`, `crystal(x, z, size, color)`, `halo(x, y, z, r, color, strength)`, `ring(x, z, r)` and `sink(object)`, which lowers a tall object of yours with the rock in front of the camera.
