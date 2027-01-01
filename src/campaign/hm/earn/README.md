# Earning HMs

Each HM comes from exactly one giver. Obstacles, guides and hikers only say where that giver is (`HMS[hm].hint` in `../common.js`).

| HM | Giver | Task |
| --- | --- | --- |
| Cut | Captain Hale, S.S. Anne | Beat the rival at the bow |
| Flash | Oak's aide, Route 2 Gatehouse | Cut the tree on Route 2 East and register 10 species |
| Fly | Skye, cottage north of Route 16 | Wake a Snorlax and rescue her three fledglings on Cycling Road |
| Surf | Hermit Osei, Secret House | Cross Riven Gorge and the Safari Zone |
| Strength | Warden Baoba, Fuchsia City | Drive off the Rhyhorn on Sunbaked Ridge and return the Gold Teeth |

- `layout.js`: the side stair in Diglett's Cave, `k_route2e` and `r2_gatehouse`.
- `flash.js`: the aide, the Pokédex count and the objective before Rock Tunnel.
- `fly.js`: Skye's rescue. `chapters/fuchsia/story/snorlax.js` installs it.

Flags: `verm_r2aide`, `verm_flash`, `b_verm_r2tree`, `fuch_flock`, `fuch_flock_pip`, `fuch_flock_gale`, `fuch_flock_tuft`, `fuch_teethbull`.
`snorlax` still means a Snorlax is awake and Fly is held.

Test: `node tools/dev/shot.mjs '?debug' /tmp/ehm tools/dev/earning-hms-test.mjs --w 480 --h 270`
