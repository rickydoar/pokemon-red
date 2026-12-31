# Preview harness

`sh tools/dev/setup.sh` installs `playwright-core` under `/tmp/dev` and starts a dev server on port 5173 without hot reload.

```sh
node tools/dev/shot.mjs 'mon&id=pikachu' /tmp/out tools/dev/mon-sheet.mjs --w 480 --h 480
node tools/dev/shot.mjs '?debug' /tmp/out script.mjs --w 960 --h 540
```

- `node tools/dev/touch.mjs '?debug' /tmp/out tools/dev/touch-play.mjs [--w 844 --h 390]` runs a script in an emulated phone with real touch events. The other scripts are `touch-flow.mjs` (New Game through the first battle), `touch-menus.mjs` and `touch-battle.mjs`.
- Scenes: `mon.js`, `vfx.js`, `room.js` and `world.js`. A custom scene is a module in this folder, loaded with `?s=<name>`.
- `node tools/dev/bench.mjs` measures draw calls, triangles and CPU frame time. `node tools/dev/shot.mjs '?debug&pr=0.5' /tmp/gfx tools/dev/gfx-check.mjs` walks through the graphics menu, and `node tools/dev/gfx-touch.mjs /tmp/gfx-touch` does the same by touch on emulated phones.
- A script exports `default async ({ eval, step, shot, page, out }) => {}`.
- Against `?debug`, `enter(api, { area, x, z, party })` from `game.mjs` drops into a mid-game state. Pass `x` and `z`.
- `BOX=x0,z0,x1,z1 node tools/dev/shot.mjs plan /tmp/out tools/dev/plan.mjs` draws a top-down planning map.
- `SET=forest node tools/dev/shot.mjs '?debug' /tmp/out tools/dev/trails.mjs` photographs side trails. Rebake with `sh tools/bake/trails.sh` after moving them.
- `node tools/dev/check-trails.mjs [--looks]` validates the side-trail data.
- `node tools/dev/shot.mjs '?debug' /tmp/out tools/dev/explore-test.mjs --w 480 --h 270` walks every trail and plays through the side content.
- `node tools/dev/shiny-check.mjs [id ...] [--sheets <dir>] [--generated]` renders each species normal and shiny and lists those whose shiny look is too close. Run it after adding a species. `node tools/dev/shot.mjs '?debug' /tmp/shiny tools/dev/shiny-test.mjs --w 640 --h 360` follows a shiny through catching, menus, evolution and saving. `node tools/dev/touch.mjs '?debug' /tmp/shiny tools/dev/shiny-touch.mjs --w 390 --h 844` does the same with touch input.
- `spots.md` lists fixed NPC, pickup and sign positions.
- `node tools/dev/rare-check.mjs` checks rare encounter odds, habitats and data. `node tools/dev/shot.mjs '?debug' /tmp/out tools/dev/rare-test.mjs --w 480 --h 270` plays through rare encounters in the game.
- `node tools/dev/compat-check.mjs` checks move compatibility (`src/compat.js`) against the game data. Run it after adding a species, move or TM.
