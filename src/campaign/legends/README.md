# Legendary encounters

Each legendary Pokémon waits at one fixed spot and can be faced once. `legend(api, spec)` in `index.js` holds that rule for all four; the chapters supply the spot, moveset and lines.

| Pokémon | Area | Level | Flag and NPC id | Declared in |
| --- | --- | --- | --- | --- |
| Zapdos | `powerplant` | 50 | `lav_zapdos` | `chapters/lavender/floors/powerplant/index.js` |
| Articuno | `seafoam` (B4F) | 50 | `cin_articuno` | `chapters/cinnabar/story/seafoam.js` |
| Moltres | `victoryroad_2f` | 50 | `lg_moltres` | `chapters/league/story/victory.js` |
| Mewtwo | `ceruleancave` (B1F) | 70 | `lg_mewtwo` | `chapters/league/story/cerulean.js` |

Cerulean Cave opens only to a Champion (`unknown` link in `world.js`).

## Rule

- The prompt warns that this is the only chance. Declining changes nothing.
- The flag is set to `'met'` and saved as the battle starts, so closing the game mid-battle gives no second try.
- Afterwards the flag holds `'caught'`, `'beaten'`, `'fled'` or `'lost'` and is saved at once. A first catch is saved before its Pokédex entry opens. The `farewell` line for that outcome follows. After a loss it is shown at the Pokémon Center.
- `wake` and `calm` name scenery events played before the prompt and after the battle. Scenery must also read the flag itself, because a loss skips `calm` and later visits send no event.
- `once` shows the intro only the first time (`<flag>_met`). `place: [id, sub]` replaces a place's subtitle afterwards.

Read state through `state.js`: `legendGone(id)`, `legendCaught(id)`, `legendFate(id)`.

## Old saves

A plain flag of `1` counts as caught. Older saves recorded nothing when Zapdos, Moltres or Mewtwo was beaten or fled from, so those are simply still there. A defeated Articuno that was due to return (`cin_articuno_fled` or `cin_articuno_away`) waits again right away; both flags are dropped when that encounter starts. Until then, code that reads `cin_articuno` directly still treats it as gone.

## Test

`node tools/dev/shot.mjs '?debug' /tmp/leg tools/dev/legendaries-test.mjs --w 480 --h 270` (`ONLY=<species>` for one).
