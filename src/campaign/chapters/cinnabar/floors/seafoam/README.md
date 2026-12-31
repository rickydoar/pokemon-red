# Upper Seafoam Islands

Four ice caves (`seafoam_1f`, `seafoam_b1`, `seafoam_b2`, `seafoam_b3`) lead from the sea down to B4F (`seafoam`). None of them needs Strength, and none heals the team. A pickup of Hyper Potions waits at the B2F camp.

- `layout.js`: floor plans, story anchors (`SPOTS`) and the reserved Strength chambers (`sites`).
- `story.js`: people, the two optional trainers, a survey camp on B2F, the two-way slick run on B1F and the survey hoist.
- `scene.js` builds each floor with the kit of B4F (`../../scene/foam-*.js`). `scene/shape.js` carves the cavern, `scene/plans.js` dresses each floor and `scene/props.js` holds the set pieces.

The hoist joins 1F and B3F once `cin_fl_s_hoist` is set. Its lower landing lies beyond the B3F chamber. Reaching B4F, or any earlier progress there, sets the flag too.

The chambers on B2F and B3F have no wild encounters. Boulders added to them later get the shared obstacle model; `frostBoulder` in `../../scene/foam-boulder.js` matches the look of B4F.

Test: `node tools/dev/shot.mjs '?debug' /tmp/sf tools/dev/dungeons-seafoam-test.mjs --w 480 --h 270`
