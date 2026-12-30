# Preview harness

`sh tools/dev/setup.sh` installs `playwright-core` under `/tmp/dev` and starts a dev server on port 5173 without hot reload.

```sh
node tools/dev/shot.mjs 'mon&id=pikachu' /tmp/out tools/dev/mon-sheet.mjs --w 480 --h 480
node tools/dev/shot.mjs '?debug' /tmp/out script.mjs --w 960 --h 540
```

- Scenes: `mon.js`, `vfx.js`, `room.js` and `world.js`. A custom scene is a module in this folder, loaded with `?s=<name>`.
- A script exports `default async ({ eval, step, shot, page, out }) => {}`.
- Against `?debug`, `enter(api, { area, x, z, party })` from `game.mjs` drops into a mid-game state. Pass `x` and `z`.
- `BOX=x0,z0,x1,z1 node tools/dev/shot.mjs plan /tmp/out tools/dev/plan.mjs` draws a top-down planning map.
- `SET=forest node tools/dev/shot.mjs '?debug' /tmp/out tools/dev/trails.mjs` photographs side trails. Rebake with `sh tools/bake/trails.sh` after moving them.
- `node tools/dev/check-trails.mjs [--looks]` validates the side-trail data.
- `node tools/dev/shot.mjs '?debug' /tmp/out tools/dev/explore-test.mjs --w 480 --h 270` walks every trail and plays through the side content.
- `spots.md` lists fixed NPC, pickup and sign positions.
