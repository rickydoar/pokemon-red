Later battle arenas. `./<id>.js` registers biome `<id>` and follows the contract in `../index.js`. The module loads on demand, so keep side effects inside `build`.
Put helpers in a subfolder. Export `build(A)` (return true) and optionally `meta = { gym: 1, dust: 0x... }`.
Set `A.enclosed = true` for indoor or dark arenas that are not gyms, and `A.vfxLook` for effect tuning (see `LOOKS` in `../../vfx/stage.js`).
