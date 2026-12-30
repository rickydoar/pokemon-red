// Hand-placed scenery for the side trails in src/explore/areas/cerulean.js.
// ctx is the region context described in ../index.js, plus ctx.trails, ctx.finds and ctx.folk of this set.

/** Runs before the region's own scenery, so landmarks placed here keep their space. */
export function reserve(ctx) {}

/** Runs after the region's own scenery and before the generic edge dressing. */
export function build(ctx) {}
