# Victory Road, upper floors

`victoryroad_2f` (Cinder Gallery) and `victoryroad_3f` (Windswept Heights). `layout.js` holds the plans, `index.js` the story, `scene.js` and `scene/` the scenery built with `../../scene/victory/`.

- Moltres (`lg_moltres`, 2F), Cass (`lg_v5`, 3F) and Idris (`lg_v6`, 3F) are still declared in `story/victory.js`. Their spots are `VR2.spots` and `VR3.spots`. `moved.js` filters the api so the two trainers register on 3F.
- The 2F roost answers the `moltres` and `moltres_gone` events, and its perch fires stay out once Moltres is gone. Its name shows on arrival but stays off the map.
- `lg_fl_hoist` is set on reaching 3F, or derived from `lg_summit`, `lg_entered`, `lorelei`, `t_lg_v6` or `champion`. It opens the hoist between the 1F entrance and the 3F landing, which lies before the 3F trial hall.
- A Max Revive lies beside the old fountain on 3F.
- Each floor keeps an empty 20 x 20 m hall in `sites` for a Strength puzzle. Scenery stays outside `hallD` in `scene/plan.js`.
- `lower` in `scene.js` adds the hoist and the inner passage to 1F.

Test: `node tools/dev/shot.mjs '?debug' /tmp/dl tools/dev/dungeons-league-test.mjs --w 480 --h 270`
