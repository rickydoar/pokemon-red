# Preview harness

`sh tools/dev/setup.sh` installs `playwright-core` under `/tmp/dev` and starts a dev server on port 5173 without hot reload.

```sh
node tools/dev/shot.mjs 'mon&id=pikachu' /tmp/out tools/dev/mon-sheet.mjs --w 480 --h 480
node tools/dev/shot.mjs '?debug' /tmp/out script.mjs --w 960 --h 540
```

- `node tools/dev/touch.mjs '?debug' /tmp/out tools/dev/touch-play.mjs [--w 844 --h 390]` runs a script in an emulated phone with real touch events. The other scripts are `touch-flow.mjs` (New Game through the first battle), `touch-menus.mjs` and `touch-battle.mjs`.
- `node tools/dev/campaign-bench.mjs [--q high,low] [--ch vermilion] [--areas id,id] [--arenas]` measures draw calls and triangles across the later campaign and lists outliers. `--startup --against <url or dist dir>` compares startup and memory, `--tour [--fight]` follows memory over a long session, and `--dist dist` serves a production build.
- `node tools/dev/touch.mjs '?debug' /tmp/out tools/dev/touch-campaign.mjs` smoke-tests campaign areas, prompts, menus, a gym battle and the ending by touch.
- Scenes: `mon.js`, `vfx.js`, `room.js` and `world.js`. A custom scene is a module in this folder, loaded with `?s=<name>`.
- `node tools/dev/bench.mjs` measures draw calls, triangles and CPU frame time. `node tools/dev/shot.mjs '?debug&pr=0.5' /tmp/gfx tools/dev/gfx-check.mjs` walks through the graphics menu, and `node tools/dev/gfx-touch.mjs /tmp/gfx-touch` does the same by touch on emulated phones.
- A script exports `default async ({ eval, step, shot, page, out }) => {}`.
- Against `?debug`, `enter(api, { area, x, z, party })` from `game.mjs` drops into a mid-game state. Pass `x` and `z`.
- `node tools/dev/shot.mjs '?debug&low' /tmp/out tools/dev/poison-test.mjs --w 480 --h 270` checks poison damage outside battle (`src/poison.js`), fainting, whiteouts and Antidotes.
- `BOX=x0,z0,x1,z1 node tools/dev/shot.mjs plan /tmp/out tools/dev/plan.mjs` draws a top-down planning map.
- `SET=forest node tools/dev/shot.mjs '?debug' /tmp/out tools/dev/trails.mjs` photographs side trails. Rebake with `sh tools/bake/trails.sh` after moving them.
- `node tools/dev/check-trails.mjs [--looks]` validates the side-trail data.
- `node tools/dev/roster-check.mjs [id ...] [--all] [--only load,shiny,view,follow,battle,evolve] [--shots dir] [--sheet file.jpg]` builds creature models, times them, compares their shiny look and tries them in the viewer, as followers, in battle and in evolutions. Without ids it checks the later campaign's species.
- `node tools/dev/shot.mjs '?debug' /tmp/out tools/dev/explore-test.mjs --w 480 --h 270` walks every trail and plays through the side content.
- `node tools/dev/shiny-check.mjs [id ...] [--sheets <dir>] [--generated]` renders each species normal and shiny and lists those whose shiny look is too close. Run it after adding a species. `node tools/dev/shot.mjs '?debug' /tmp/shiny tools/dev/shiny-test.mjs --w 640 --h 360` follows a shiny through catching, menus, evolution and saving. `node tools/dev/touch.mjs '?debug' /tmp/shiny tools/dev/shiny-touch.mjs --w 390 --h 844` does the same with touch input.
- `node tools/dev/touch.mjs '?debug&low' /tmp/dexlog tools/dev/dexlog-test.mjs --desktop --w 1280 --h 720` checks the Pokédex entry shown for first-time species (`src/hd/play/dexlog.js`). Drop `--desktop` for touch input, and set `QUICK=1` to check only the layout. The entry waits for input, so scripts that catch or evolve without `autoBattle` or `autoDialog` call `DBG.topUI().advance()`.
- `spots.md` lists fixed NPC, pickup and sign positions.
- `node tools/dev/rare-check.mjs` checks rare encounter odds, habitats and data. `node tools/dev/shot.mjs '?debug' /tmp/out tools/dev/rare-test.mjs --w 480 --h 270` plays through rare encounters in the game.
- `node tools/dev/shot.mjs '?debug' /tmp/out tools/dev/damage-test.mjs --w 480 --h 270` checks that identical Pokémon deal the same damage on both sides of a battle and that a boss uses Surge once.
- `node tools/dev/exp-check.mjs` checks that EXP never drops as the foe's level rises and that trainer battles give 1.5× the EXP of wild ones.
- `node tools/dev/compat-check.mjs` checks move compatibility (`src/compat.js`) against the game data. Run it after adding a species, move or TM.
- `T=meadow V=main,gate node tools/dev/shot.mjs land /tmp/land tools/dev/land-shots.mjs` photographs sample areas of the campaign land builder (`AREA=id` for real ones). `tools/dev/land-check.mjs` builds unusual cases.
- `node tools/dev/shot.mjs '?debug' /tmp/ic tools/dev/interior-check.mjs --w 640 --h 360` builds sample interiors in every style and checks their cost (`SHOTS=1` saves pictures, `REAL=1` adds the chapters' interiors).
- `node tools/dev/campaign-check.mjs`, `campaign-reach.mjs`, `campaign-test.mjs` and `campaign-map.mjs` check the later campaign. See `src/campaign/README.md`.
- `M=hydropump,fireblast V=p,e,ps,es,pm node tools/dev/shot.mjs 'vfx&arena&a=blastoise&d=charizard' /tmp/vfx tools/dev/vfx-sheet.mjs --w 480 --h 270` writes a contact sheet per move and variant (player or foe, `s` Surge, `m` miss) and reports length, hit time and peak cost. `DRY=1` skips pictures.
- `node tools/dev/touch.mjs '?debug&low' /tmp/out tools/dev/forget-test.mjs [--desktop --w 960 --h 540]` checks that replacing a move asks for confirmation and that mashed input keeps the move.
