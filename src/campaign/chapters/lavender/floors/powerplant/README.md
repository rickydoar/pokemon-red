# Power Plant interior

- `layout.js`: rooms, corridors, machinery and spots. All rectangles sit on whole metres; the scenery raises walls from them.
- `index.js`: encounters, item pickups and the service lift. There is no healing spot. Zapdos follows the one-encounter rule in `src/campaign/legends/`.
- `scene.js`, `scene/`: custom shell using the kit in `../../scene/plant/`. `plantMat(U, x)` takes the indoor extensions (baked light, floor, cutaway).
- The lift uses `api.blink` to move within the area.
- `A.plantFx` exposes the charge uniforms for tests.

Test: `node tools/dev/shot.mjs '?debug' /tmp/pt tools/dev/dungeons-plant-test.mjs --w 480 --h 270`
