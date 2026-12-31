# MissingNo.

A one-time secret. Talk to the old man beside the north gate of Viridian City (after getting the Pokédex), then surf out from the beach just north of Cinnabar Island's east pier. Defeating or catching MissingNo. lets the player make one consumable item infinite.

| File | Role |
| --- | --- |
| `data.js` | Species entry (#000, Normal/Flying) and move pool. Called from `src/data.js` and `src/compat.js` |
| `frozen.js` | Save flags and the guard in `give()` that holds the infinite item's count |
| `rules.js` | Positions, level and moves, progress queries, which items qualify |
| `layout.js` | Widens the surf area off Cinnabar and adds side hints to objectives |
| `story.js` | The old man, the encounter and the reward. Runs in Node |
| `runtime.js` | Connects the story to the game: sounds, camera, reopening a pending reward |
| `demo.js` | The old man's catching demonstration |
| `scene.js` | The glitching water and column of blocks |
| `ui.js`, `ui.css` | Reward picker, infinity marks in the bag, shop and battle menus, Pokédex entry |
| `map.js` | Entry among Cinnabar's water Pokémon on the atlas |
| `model/` | The creature model, registered by `src/hd/creatures/species/missingno.js` |

## Rules

- Flags in `G.S.flags`: `mno_met`, `mno_spotted`, `mno_faced`, `mno_beaten`, and `mno_item` (the chosen item id). Older saves simply have none of them.
- MissingNo. is level 48 and never appears in encounter tables. Fleeing or losing leaves it where it is.
- Neither the minimap nor the atlas marks where it waits. Players find it by the glitch effects in the world.
- It can be caught. It joins the Pokédex and its total, including the one on the registration screen, only once met.
- An item qualifies when it is used up (balls, medicine including Antidote, Rare Candy, stones, Repel). Key items, TMs, HMs, story items and valuables don't. Fewer than five choices are topped up with basics.
- `mno_beaten` is saved as soon as the battle ends. Until a choice is made, the picker comes back on loading the save, on opening the Bag, at the spot in the water and from the old man.
- Poké Marts neither buy nor sell the infinite item.

## Tests

```sh
node tools/dev/missingno-check.mjs   # SAVES=a.json,b.json also tries older saves
node tools/dev/shot.mjs '?debug&low' /tmp/mno tools/dev/missingno-test.mjs --w 640 --h 360
node tools/dev/touch.mjs '?debug&low' /tmp/mno-touch tools/dev/missingno-touch.mjs
```
