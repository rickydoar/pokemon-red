# Badge guards

Guards at the entrances to later routes check the traveller's badges and keep the Gyms in the intended order.

| Way | Guard | Needs |
| --- | --- | --- |
| Route 3, east of Pewter | Guard Bramwell | Boulder |
| Nugget Bridge | Officer Marlow (was the Bridge Warden, `nbwall`) | Cascade |
| Route 5 (`south`) | Guard Tobin | Cascade and the end of the first chapter |
| Route 9 (`east`) | Officer Kestrel | Thunder |
| Route 7 (`route7`) | Guard Hollin | Thunder |
| Diglett's west exit (`dig_w`), both sides | Guard Dunmore outside, Officer Petra inside | Thunder |
| Route 12 (`route12`) | Guard Aldous | Rainbow |
| Cycling Road (`route16`) | Officer Vela | Rainbow |
| Saffron (`saffron_n`, `saffron_w`, `saffron_e`) | the existing gate guards | Soul and Tea |
| Sea to Cinnabar (`sea_e`, `sea_n`) | Officer Coralie, Harbor Guard Pike | Marsh and Surf |
| League (`league`) | the existing Gate Guard | all eight |

## Files

- `rules.js`: badges, the regions behind the guards and who may enter. `portalOpen` in `../route.js` asks `guardAllows`, so routing, exit markers and gate scenery follow.
- `posts.js`: where each guard stands and what they say. Positions are relative to the exit.
- `story.js`: dialogue, halting and greeting. Runs in Node too.
- `live.js`: places the guards, walks them aside and notices a traveller walking up.
- `guide.js`: writes the badge and where its Gym is beneath every Gym objective. When a goal lies behind a shut guard, it turns the objective toward the missing badge and names that badge in the title.

## Rules

- Only travel forward is checked. The way back is always open.
- A badge counts when it is in `S.badges` or its leader's flag is set. The older gates in `../world.js` still apply.
- A save that has already been inside a region may enter it again without the badge. Proof is standing inside on arrival, a visited area or Center, a finished step, a beaten trainer, a collected item, a discovered place or a chapter flag from that region. Having reached a region that can only be entered through another also opens the outer one.
- Diglett's west exit has no such allowance, because the cave can be entered from Vermilion before the Thunder Badge. Both ends stay shut until then, as before.
- Fast travel and Fly only offer Centers the guards would let the player walk to.

## Flags

- `bg_seen_<region>`: the save was found inside that region without its badge.
- `bg_pass_<guard>`: that guard has waved the player through once.

## Tests

- `node tools/dev/shot.mjs '?debug' /tmp/bg tools/dev/badge-guards-test.mjs --w 480 --h 270`
- `node tools/dev/touch.mjs '?debug' /tmp/bgt tools/dev/badge-guards-touch.mjs`
- `ONLY=route12 OPEN=1 TALK=1 node tools/dev/shot.mjs '?debug' /tmp/bgs tools/dev/badge-guards-shots.mjs`
