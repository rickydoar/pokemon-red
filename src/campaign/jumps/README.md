# Jump obstacles

Solid blocks the player climbs with the ordinary jump: steps, ledges, crates, low fences, logs and
stepping stones. There are no prompts or scripted moves. A block stops a walker, holds up whoever
lands on top, and lets them drop when they walk off.

## Adding some

Put a site in `places.js` under an area id, or in `jumps: [...]` on an area's own definition.

```js
{ id: 'my_steps', look: 'crate', at: [10, 20], yaw: 0, from: [0, -5], to: [0, 1.5],
  parts: [{ u: 0, v: -1.2, w: 2.4, d: 2.4, h: 0.6 }, { u: 0, v: 1.5, w: 3, d: 3, h: 1.2 }],
  prize: { id: 'my_prize', at: [0, 2], item: 'potion' } }
```

| Field | Meaning |
| --- | --- |
| `at`, `yaw` / `on` | Centre and heading, or `[trailId, t, offset]` (with `flip`) |
| `parts` | Blocks in the site's frame, `u` across and `v` along. A list, or a function of the site |
| `look` | Default model for the blocks |
| `from`, `to` | Where the way over starts and ends, as `[u, v]` |
| `prize` | An item, in the usual find format with a local `at`. On a block it can only be taken from that height |
| `pool` | `{ d, w?, v?, tail?, sand? }`: water across the site. Falling in returns the player to the bank |
| `level` | `false` leaves the ground uneven and measures each height from the ground under that block |
| `main`, `sealed` | Tell the test there must be no way around on foot |

A block is a box `{ u, v, w, d, h, ry? }` or a cylinder `{ u, v, r, h }`. `h` is the height of its top.
`wall: true` makes it unclimbable. `look` overrides the site's.

Looks in `looks.js`: `timber fence stone lily crate barrier mesa log hedge terrace deck piling`, and for
walls `thicket rails drums boughs tallhedge planter`.

Keep rises near 0.6 m, tops at least 2.4 m across and gaps near 1.2 m. An entry in `places.js` may also
add `trails` in the usual layout format.

## How it works

- `layout.js` adds sites to the raw definitions. `shape.js` holds the geometry and `TUNE`.
- `build.js` levels the ground, keeps scenery off and folds block tops into `A.ground`, so the camera,
  pickups and dust follow. Other walkers see blocks as solid; navigation routes over them.
- `runtime.js` drives the same `Jump` state near blocks. The jump is a little higher there (1.1 m), with
  firmer air control, coyote time, input buffering and a small catch on ledges. Elsewhere nothing changes.
- `plan.js` finds a way over. The autopilot follows it and presses jump; the partner hops along it.
- Height is never saved. Loading puts the player on whatever surface is at that spot.

## Tests

```sh
node tools/dev/shot.mjs '?debug' /tmp/jt tools/dev/jump-obstacles-test.mjs --w 480 --h 270
node tools/dev/touch.mjs '?debug' /tmp/jtt tools/dev/jump-obstacles-touch.mjs --w 844 --h 390
```

`ONLY=v_crates,feel,poison` limits the first to some sites, areas or groups of checks.
