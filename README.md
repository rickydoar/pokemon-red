# Pokémon Red 3D

A fan-made 3D remake of the opening chapter of Pokémon Red that runs in the browser. The journey goes from Pallet Town through Pewter City and Mt. Moon to Cerulean City and Bill's Sea Cottage.

## Run it

You need Node.js 20.19+ or 22.12+ and a browser with WebGL 2.

```sh
npm install
npm run dev
```

Open the address Vite prints (usually http://localhost:5173).

`npm run build` creates a static build in `dist/`, and `npm run preview` serves it.

## Squirtle showcase

Pallet Town, Route 1 and the meadow battle arena have been rebuilt with a stylized look: sculpted and rigged Squirtle, Charmander and Pidgey, animated trainers, GPU grass, reflective water and waterfalls, new battle effects and a cinematic camera. The rest of Kanto keeps its original scenery.

- Choose **Squirtle Showcase** on the title screen, or open `?showcase`, to start in Pallet Town with Squirtle. Showcase progress is not saved.
- Choose **Watch Trailer**, or open `?trailer`, for a scripted fly-through and battle.
- `?q=low`, `?q=medium`, `?q=high` (default) or `?q=ultra` sets graphics quality. `?nohud` hides the interface.

## Controls

| Action | Keys |
| --- | --- |
| Move | WASD or arrow keys |
| Sprint | Shift |
| Jump | Space |
| Orbit camera | Drag with the mouse, or Q / R. Outdoors and in Mt. Moon the camera follows behind you as you move. |
| Zoom | Mouse wheel |
| Interact, talk | E or Enter |
| Confirm in menus, dialogue and battles | E, Enter or Space |
| Back / cancel | Esc, X or Backspace |
| Menu | Esc or Tab |
| Party / Bag / Pokédex / Map | P / B / X / M |
| Controls help | H |
| Unstick | U |
| Mute | N |
| Battle shortcuts | 1–6 |
| Arm Surge in battle | F |

Every menu also works with the mouse.

## Playing

- Follow the objective in the top-left corner and the gold marker in the world.
- Your party shares experience, and leveling up restores some HP. Wild Pokémon roam near tall grass, and others hide inside it.
- Surge charges as you fight. At 100%, arm it to make your next attack go first, never miss and deal 1.75× damage.
- Pokémon Centers heal your team and store extras on the PC. Reaching a town unlocks its Center as a respawn and fast-travel point on the map.
- Progress is saved in `localStorage`. The game autosaves after battles and at Pokémon Centers, and you can save from the menu.

## Developer options

Add `?low` to the URL for a lower render resolution. Add `?debug` to expose `window.DBG`, with helpers such as `DBG.quick()` (start a mid-game save), `DBG.warp(area, x, z)`, `DBG.fight({ team, biome })` and `DBG.auto()`.

The code is plain JavaScript modules built with Vite and Three.js:

- `src/main.js`: renderer, game loop, movement and camera
- `src/world.js`, `src/interiors.js`, `src/env.js`: overworld, interiors, lighting and foliage
- `src/story.js`, `src/nav.js`: dialogue, trainers, objectives and pathfinding
- `src/battle.js`, `src/arena.js`, `src/movefx.js`, `src/fx.js`: battles and effects
- `src/data.js`, `src/models.js`, `src/audio.js`: game data, procedural models and sound
- `src/ui.js`, `src/menus.js`, `src/state.js`: interface, menus and saves
- `src/hd/`: the rebuilt graphics. `shared.js` holds the common shading and uniforms, `layout.js` the geography, and `showcase.js` the showcase and trailer. Creatures, humans, sky, terrain, grass, nature, water, town, post-processing and effects each have their own module.
- `tools/bake/`: optional scripts that regenerate the prebuilt meshes and cloud textures in `public/hd/`. The mesh bakers need a C++ compiler with OpenMP, and the cloud baker needs Playwright.

To drive a scripted battle, set `DBG.G.battleScript = [{ p: 'watergun', e: 'ember', pDmg: 0.3, eDmg: 0.1 }]` before calling `DBG.fight(...)`.

This is an unofficial, non-commercial fan project. Pokémon is a trademark of its respective owners.
