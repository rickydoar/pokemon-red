# Creature kit

Each species is one file, `src/hd/creatures/species/<id>.js`, exporting `creature({...})`.
Bake with `node tools/bake/kit.mjs <id>` (add `--draft` for speed). Output: `public/hd/creatures/<id>.bin`.
Preview: `node tools/dev/shot.mjs 'mon&id=<id>' /tmp/out tools/dev/mon-sheet.mjs --w 480 --h 480`. Add `&ref=1` to stand beside Squirtle, `&shiny` for the shiny palette. `tools/dev/example-mon.js` is a minimal example.

Model space: about 1 unit tall, facing +Z, +X is the creature's left, feet at y = 0. `size` scales into the world.

## Definition
`id, size, height, radius, center` (model units; default from bounds), `hover` (float height), `res` (voxel, 0.006), `tris` (14000), `floor` (clip below y), `blend` (default smooth-union 0.04), `skinSoft`, `aoReach`, `paintRange`.
`base` and up to 8 `colors`: hex or `{ c, c2, lo, hi, spec, glow }` (c2→c gradient over y lo..hi). Later colors paint over earlier ones.
`shiny: { base, <color>: hex }`, `shinyEyes`. `line`, `outline` (hex or false), `ao`, `glow`, `shade` (toon overrides).
`shinyLook: { line, outline, ao, glow, shade }` overrides those tints for the shiny form; unset ones follow the new base color. Without a `shiny` palette one is generated. Run `node tools/dev/shiny-check.mjs <id>` to confirm the shiny form stands out.
`glsl`, `glslHead`, `glslFace`: custom fragment code. In scope: `p`, `q` (mirrored), `side`, `col`, `gSpec`, `gGlow`, `vP0/vP1`, `cFill cEll cSmin cSeg cTri cRot cLayer`, `uNoise`, `uFace`.
`faceGroups`: groups that receive eyes and mouth (default `['body']`). `mouthAt`, `mouthBone`.
`attach(ctx)` → `{ update(dt, ctx), flash(col, v), dispose() }` for extra objects such as flames (see `../charmander/flame.js`).

## Sculpting (`build(S)`)
`S.bone(name, parent, pos)` (becomes current), `S.on(name)`, `S.both(fn)` (author +X, suffix bones with `L`), `S.with({bone,color,k,group}, fn)`, `S.shell({res,tris,color,group}, fn)`.
Shapes: `ball(c, r | [x,y,z], o)`, `limb(a, b, r0, r1, o)`, `tube(pts, radii, o)`, `box(c, half, o)`, `ring(c, R, r, o)`, `plane(c, n, o)`. Options: `k rot dir up roll flat noise freq color bone bone2 group`.
`S.carve(fn, k)`, `S.trim(fn, k)`, `S.paint(color, fn, {only, k})`, `S.erase`, `S.clip`.
`S.chain(name, parent, pts, radii, { kind: 'tail'|'ear'|'neck'|'spine'|'tentacle'|'dangle', sided, amp, stiff, bare })`.
Meshes: `S.leaf(a, b, {width, thick, bend, normal, profile, cup, twist, asym, color, color2, tip|edge|under|vein|inner|mark, bones})`, `S.spike(a, b, r, o)`, `S.gem(c, r, o)`, `S.plate(outline, o)`, `S.sheet(fn, o)`. See `tools/bake/kit-parts.mjs`.
`S.surf(from, dir)`, `S.normal(p)`, `S.dist(p)`.

## Face
`S.eyes({ from, dir | at, n, w, h, style: 'anime'|'bead'|'slit'|'glow'|'closed', color, color2, color3, white, iris, irisX, irisY, pupil, glint, look, tilt, egg, cut, cutAt, lid, angry, line, blush, single, depth })`.
`S.mouth({ from, dir | at, n, w, open, smile, frown, cat, rest, wrap, teeth, fangs, fang, hidden, none, inside, tongue, line })`.

## Rig and animation
Recognized bones: `hips spine chest neck head jaw`, `armL foreL handL`, `legL shinL footL` (IK; bend the knee slightly in the bind pose), `hindLegL hindShinL hindFootL`, `wingL wingTipL`. Any other bones can be driven from `anim.pose(ctx)`.
`anim: { plan: 'biped'|'quad'|'hopper'|'flyer'|'float'|'serpent', amp, reach, headAmp, armAmp, squash, energy, cadence, stride, lift, hop, waddle, flap, flapRate, bob, jaw, turn, fall: 'back'|'front'|'side'|'drop'|'slump', fallY, slump, idle, battle, windup, strike, clips, fidgets, pose(ctx) }`.
Channels and default clips are in `clips.js`; author overrides with `clip()`.
