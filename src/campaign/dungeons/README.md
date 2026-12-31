# Dungeon floors

The long dungeons have close to their classic number of floors. The floors that came first keep their ids and story beats.

| Dungeon | Floors |
| --- | --- |
| Rock Tunnel | 1F–B1F |
| Power Plant | One large interior |
| Pokémon Tower | 1F–7F |
| Rocket Hideout | B1F–B4F |
| Silph Co. | 1F–11F |
| Pokémon Mansion | 1F–3F, B1F |
| Seafoam Islands | 1F–B4F |
| Victory Road | 1F–3F |
| Cerulean Cave | 1F, 2F, B1F |

- `floors.js`: every dungeon and its floors in walking order, with area ids, floor numbers, titles and link ids. `world.js` builds its areas and links from this table.
- `kit.js`: labels floors and stairs, and offers helpers for the chapters.
- `../chapters/<chapter>/floors/<dungeon>/`: the added floors. `index.js` exports `areas` and `story(api)` and must load in Node. `scene.js` exports scenery keyed by area id. Ids added with these floors contain `_fl_`.

## Labels

`registry.js` passes every floor through `labelFloor` and `labelStairs`. The subtitle becomes `11F · President's Office`, zone subtitles get the floor number in front, the HUD shows the floor, and each exit to a neighbouring floor names that floor on its tag and prompt.

| Field | Meaning |
| --- | --- |
| `floorTitle` | Renames the floor |
| `floorLabel` | On an exit: replaces the prompt. Keep the floor number in it |
| `liftAt` | `[x, z, yaw]` where lifts and shortcuts set the player down |
| `sites` | Spaces kept open for later HM challenges: `{ id, kind, at: [x, z], size: [w, d], entry, exit, exitW, purpose, note }` |

## Helpers

- `stairs(id, back, next)` keys the two exits of a floor by their link ids. `back` leads toward the entrance.
- `shortcut(api, area, id, at, to, o)` carries the player to another floor, or across the same one. `arrival(api, id)` gives the landing spot.
- `mend(api, dungeon, fix)` repairs flags of older saves on arrival.

## Healing

As in the original, the only free heal on the added floors comes from the employee on Silph Co. 9F, until Giovanni is beaten. Pokémon Tower 5F keeps its warded circle. Elsewhere the added floors offer ordinary healing items.

## Map and saves

The region map groups every floor under its dungeon's `root` and lists the floors in walking order. Saves made on the older floors load where they were, and the way back out through the added floors is always open.

## Tests

- `node tools/dev/dungeons-check.mjs [dungeon]`
- `D=silph node tools/dev/shot.mjs '?debug' /tmp/dw tools/dev/dungeons-walk.mjs --w 480 --h 270` walks added floors both ways.
- `AREA=silph_2f node tools/dev/shot.mjs '?debug' /tmp/ds tools/dev/dungeons-shots.mjs` photographs floors.
- `node tools/dev/shot.mjs '?debug' /tmp/dsv tools/dev/dungeons-saves.mjs --w 480 --h 270` loads saves made inside dungeons before the floors were added.
- `tools/dev/dungeons-<dungeon>-test.mjs` scripts cover each dungeon's puzzles and shortcuts. `dungeons-silph-handover.mjs` photographs the Master Ball handover on 11F.
- `node tools/dev/touch.mjs '?debug' /tmp/dt tools/dev/dungeons-touch.mjs` climbs stairs and rides the Silph lift by touch.
