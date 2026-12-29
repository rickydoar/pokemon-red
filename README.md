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

## Controls

| Action | Keys |
| --- | --- |
| Move | WASD or arrow keys |
| Sprint | Shift |
| Orbit camera | Drag with the mouse, or Q / R |
| Zoom | Mouse wheel |
| Interact, talk, confirm | E, Enter or Space |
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

This is an unofficial, non-commercial fan project. Pokémon is a trademark of its respective owners.
