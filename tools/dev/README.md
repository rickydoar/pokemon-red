# Preview harness

`sh tools/dev/setup.sh` installs `playwright-core` under `/tmp/dev` and starts a dev server on port 5173 without hot reload.

```sh
node tools/dev/shot.mjs 'mon&id=pikachu' /tmp/out tools/dev/mon-sheet.mjs --w 480 --h 480
node tools/dev/shot.mjs '?debug' /tmp/out script.mjs --w 960 --h 540
```

- Scenes: `mon.js`, `vfx.js`, `room.js` and `world.js`. A custom scene is a module in this folder, loaded with `?s=<name>`.
- `node tools/dev/bench.mjs` measures draw calls, triangles and CPU frame time. `node tools/dev/shot.mjs '?debug&pr=0.5' /tmp/gfx tools/dev/gfx-check.mjs` walks through the graphics menu, and `node tools/dev/gfx-touch.mjs /tmp/gfx-touch` does the same by touch on emulated phones.
- A script exports `default async ({ eval, step, shot, page, out }) => {}`.
- Against `?debug`, `enter(api, { area, x, z, party })` from `game.mjs` drops into a mid-game state. Pass `x` and `z`.
- `spots.md` lists fixed NPC, pickup and sign positions.
