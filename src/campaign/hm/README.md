# HM challenges

Obstacles that each HM overcomes. HMs still work from the bag; no Pokémon has to learn them.

| HM | Challenge |
|---|---|
| Strength | Push boulders one cell at a time onto switches or into pits. Ice lets them slide. |
| Flash | Dark caves stay dark until Flash is used. Light reveals hidden paths and switches. |
| Fly | Call a flying Pokémon to carry you across a chasm, in either direction. |
| Surf | Cross currents, whirlpools and rocks, or a ring of current with one calm channel. |
| Cut | Bramble thickets that hide a grove. |

## Files

- `index.js` installs everything into the raw area definitions and joins the chapter list.
- `layout.js` turns challenge descriptions into area changes. `SITES` holds the result by area id.
- `sites.js` places the challenges in the existing world.
- `dungeons.js` places challenges in the `sites` that dungeon floors reserve, and rewords people who talk about them.
- `sokoban.js` holds the grid rules and the solver; `boards.js` holds the boards in rising difficulty.
- `courses.js` generates surf courses.
- `regions.js` finds which obstacle lies between the player and a goal, for the autopilot.
- `hints.js` holds the written directions players get: a line under the objective and extra lines for nearby people and signs.
- `story.js` adds people and interaction points and replaces lost HMs.
- `runtime.js` wraps the campaign runtime. `strength.js`, `flash.js`, `fly.js` and `surf.js` run one challenge each.
- `hud.js` is the panel for undo, reset and Flash. `props.js` and `view/` draw everything.

Layout and story code must load in Node, so it reaches the browser side only through `live` in `common.js`.

## In the dungeons

| Floor | Challenge |
|---|---|
| `rocktunnel` | Dark. Two hidden switches open the gate on the main path. |
| `rocktunnel_b1` | Dark. A hidden path crosses a chasm to a side reward. |
| `seafoam_b2`, `seafoam_b3` | Strength boards on the way down. They wait until Strength is earned. |
| `victoryroad_2f`, `victoryroad_3f` | Required Strength boards. |
| `ceruleancave_2f` | A required Surf crossing through currents. |
| `powerplant` | The reserve vault is dark. Hidden switches drop its barrier. |

## Adding a challenge

Call one of these from `sites.js` with a raw area definition:

```js
puzzle(D, area, { id, board: 'pair', at: [x, z], face: 'n', style: 'stone', carve: true, approach, reward: ['rarecandy', 1] });
gap(D, area, { id, a: [x, z], b: [x, z], cut: 16, carve: { floor: 0, len: [20, 20], lift: 6 }, main: true });
flow(D, area, { id, ...rapids(a, b, 12, { stages: 2 }), main: true });
darken(D, area, { group: 'cave', text });
lock(D, area, { id, kind: 'switch', at: [[x, z]], gate: { at, hw, yaw }, ends: [near, far] });
lock(D, area, { id, kind: 'path', pit: [shape], path: [[x, z], ...], w: 1.5, ends: [near, far] });
thicket(D, area, { id, at, yaw, approach, grove: [x, z, r] });
```

Each function in `layout.js` documents its options. `ends[0]`, `a` and the board's `@` are the near side.

## Controls

Walk into a boulder or interact with it to push. `Z` undoes and `F` resets or uses Flash. The same actions are buttons on screen for mouse and touch, and a lever beside each board also resets it.

## Safety

- An unsolved board resets on every visit. A push that boxes the player in resets it at once.
- `ensure()` in `story.js` hands over a missing HM when the obstacle is required (`main`), when the story already gave it, and always for Flash.
- A save standing beyond an unsolved board or lock finds it solved. `past: [flags]` does the same for saves further along the story.
- Gaps and currents work both ways. A save inside a gap lands on the nearer rim.
- Under `api.auto` or `G.steer`, every challenge solves itself once its HM is available.
- Players find required challenges through the text in `hints.js`. Give every new required challenge a line there. Nothing marks hidden switches or solutions on a map.

## Flags

`hmc_<id>` marks a challenge as done and `hmc_<id>_<i>` a pressed switch. Gates and thickets use the usual `b_hmc_<id>`, rewards `x_hmc_f_<id>`. `hmc_pushed` and `hmc_flashgiven` record first-time hints. Light from Flash lasts only for the visit.

## Tests

```sh
node tools/dev/hm-challenges-check.mjs
node tools/dev/shot.mjs '?debug' /tmp/hm tools/dev/hm-challenges-test.mjs --w 480 --h 270
node tools/dev/touch.mjs '?debug' /tmp/hmt tools/dev/hm-challenges-touch.mjs
node tools/dev/shot.mjs '?debug' /tmp/hms tools/dev/hm-challenges-shots.mjs
```
