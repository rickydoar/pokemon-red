# Added floors of Silph Co.

2F–6F and 8F–10F, between the original 1F (`silph1`), 7F (`silph2`) and 11F (`silph3`).

- `floors.js`: rooms, corridors, pads, doors, spots and finds of each floor.
- `plan.js`: turns a spec into an area on `layout/plan.js`. Its `via` leads through warp pads and shut Card Key doors in both directions.
- `index.js`: people, trainers, the 9F healer, the staff lift and the directory text.
- `scene.js`, `scene/`: themes, room recipes, props and painted signs. `scene/silph/` generates the floors.

| Floor | Main path | Extras |
| --- | --- | --- |
| 2F Sales Office | walk | stockroom behind a door |
| 3F Design Studio | warp pad | grunt in the photo studio |
| 4F Training Center | walk | Hyper Potions in the equipment store, locker room by pad |
| 5F Prototype Lab | Card Key door | hidden store by pad, scientist |
| 6F Data Center | warp pad | tape archive behind a door, scientist |
| 8F Management Suites | walk | office behind a door, grunt |
| 9F Staff Lounge | walk | Ms. Aoki heals the team until Giovanni falls (the tower's only free heal), hidden game room by pad |
| 10F Security Floor | Card Key door | unavoidable grunt, armoury behind a door |

The staff lift serves all eleven floors once `silph` is set. Flags added: `b_saff_fl_*`, `t_saff_fl_*`, `x_saff_fl_*`, `xd_saff_fl_*`.

Tests: `tools/dev/dungeons-silph-test.mjs` (`RUN=1` plays the chapter and checks for the Master Ball) and `tools/dev/dungeons-silph-handover.mjs`.
