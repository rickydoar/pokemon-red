# MissingNo.

A repeatable secret. Talk to the old man beside the north gate of Viridian City (after getting the Pokédex), then surf out from the beach just north of Cinnabar Island's east pier. Defeating or catching MissingNo. lets the player make one consumable item infinite. Talking to the old man again brings MissingNo. back, every time, and each win adds another infinite item.

| File | Role |
| --- | --- |
| `data.js` | Species entry (#000, Normal/Flying) and move pool. Called from `src/data.js` and `src/compat.js` |
| `frozen.js` | Save flags and the guard in `give()` that holds the counts of infinite items |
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

- Flags in `G.S.flags`: `mno_met`, `mno_spotted`, `mno_faced`, `mno_beaten` (away until the old man is visited), `mno_wins`, `mno_owed` (unclaimed rewards), `mno_item` (first infinite item) and `mno_more` (later ones).
- Saves from before this feature have none of these flags. Saves from when the encounter happened once keep their single `mno_item`, and their counters are derived from `mno_beaten` and `mno_item`.
- MissingNo. is level 48 and never appears in encounter tables. Fleeing or losing leaves it where it is.
- Neither the minimap nor the atlas marks where it waits. Players find it by the glitch effects in the world.
- It can be caught. It joins the Pokédex and its total, including the one on the registration screen, only once met.
- An item qualifies when it is used up (balls, medicine including Antidote, Rare Candy, stones, Repel). Key items, TMs, HMs, story items and valuables don't. Items already infinite are left out. Fewer than five choices are topped up with basics, then with whatever else is left. Once every eligible item is infinite, MissingNo. still returns but a win opens no picker.
- Each win is saved as soon as the battle ends. Until a choice is made, the picker comes back on loading the save, on opening the Bag, at the spot in the water (while MissingNo. is away) and from the old man. Respawning keeps an unclaimed reward, and a further win adds to it.
- Repeat catches follow the usual rules: another copy joins the party or goes to the PC.
- Poké Marts neither buy nor sell infinite items.

## Tests

```sh
node tools/dev/missingno-check.mjs   # SAVES=a.json,b.json also tries older saves
node tools/dev/shot.mjs '?debug&low' /tmp/mno tools/dev/missingno-test.mjs --w 640 --h 360
node tools/dev/touch.mjs '?debug&low' /tmp/mno-touch tools/dev/missingno-touch.mjs
```
