# Cerulean Cave, upper floors

`ceruleancave_1f` (Crystal Mouth) and `ceruleancave_2f` (Sunken Lake) lead to the original `ceruleancave` (B1F). `layout.js` holds the plans, `index.js` the story, `scene.js` and `scene/` the scenery built with `../../scene/cerulean/`.

- `lg_fl_ccgate` is set on reaching B1F, or derived from progress made there. It wakes the warp crystals between 1F and B1F.
- Max Revives lie beside the well on 2F.
- The lake on 2F is a reserved Surf site. Its middle is a ford of shallows over open ground. The site records `extent`, `shores`, `waterY` and ready-made `water` and `surf` shapes. Copying those onto the area and dropping `floorY` turns the ford into deep water.
- `lower` in `scene.js` adds the warp crystal and the stair up to B1F.

Test: `node tools/dev/shot.mjs '?debug' /tmp/dl tools/dev/dungeons-league-test.mjs --w 480 --h 270`
