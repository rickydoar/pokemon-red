# Jump obstacles

Crossings that stop walkers and carry jumpers over: chasms, stepping stones, fences and logs.
Every crossing works in both directions.

## Adding one

Put it in `places.js` under an area id, or declare `jumps: [...]` on an area's own definition.

```js
{ id: 'my_gap', kind: 'gap', look: 'canyon', on: ['my_trail', 0.4], label: 'Jump across the ravine' }
```

| Field | Meaning |
| --- | --- |
| `kind` | `gap`, `stones` or `hurdle` |
| `look` | Model from `looks.js`: `brook canyon bridge` (gap), `river lily lantern posts` (stones), `fence crates barrier pine hedge` (hurdle) |
| `on` / `at`, `yaw` / `from`, `to` | Placement: `[trailId or points, t, offset]` (with `flip`), a centre and heading, or the two lips |
| `len`, `w` | Length of the crossing and half width of the lane |
| `hops`, `zig` | Number of hops and sideways stagger of the footholds |
| `drop` | Depth of the pit |
| `wet` | Fills a `gap` with water |
| `over` | Spans existing water. Add a bare deck beneath it (see `deck` in `places.js`) |
| `span` | Reach of the barrier to each side, a number or `[left, right]`. By default it runs to the edge of the walkable ground |
| `pit`, `tail` | Reach of the pit when shorter than the barrier, and how far it tapers beyond that |
| `walls` | Extra blocking lines `[[ax, az, bx, bz]]` |
| `label`, `tint`, `map` | Prompt text, marker colour, `map: false` hides it on the map |
| `sand`, `wear`, `square` | Ground painting and a straight outline |
| `main`, `sealed` | Tell the test that there must be no way around on foot |

An entry in `places.js` may also add `trails`, `decks` and `finds` in the usual layout format.

## How it works

- `layout.js` adds crossings to the raw definitions. `shape.js` holds the geometry.
- `build.js` shapes the ground, keeps scenery off and adds colliders. The lane's collider is `passable`, so routes cross it while walkers stop. Flanks block both.
- `runtime.js` turns a jump near the edge into an assisted arc. Tuning lives in `TUNE`: reach, angle, input buffer and coyote time. A stray jump teeters and can still be saved; otherwise the player is put back on the near edge. On stones, each press hops once and holding forward keeps hopping.
- The autopilot (`G.steer`) jumps by itself. The partner hops after the player.
- Distance covered in leaps counts toward overworld poison once the player is back on a bank, so nobody faints in mid-air.
- A player found inside a crossing, for instance from an old save, is moved to the nearest bank. Interrupted leaps end on firm ground.
- `marks.js` draws the chevrons and dotted arc, `prompt.js` the prompt for keyboard or touch.

## Tests

```sh
node tools/dev/shot.mjs '?debug' /tmp/jt tools/dev/jump-obstacles-test.mjs --w 480 --h 270
node tools/dev/touch.mjs '?debug' /tmp/jtt tools/dev/jump-obstacles-touch.mjs --w 844 --h 390
```

`ONLY=r9_chasm,feel` limits the first to some crossings, areas or the feel checks.
