// Small helpers shared by the Saffron scenes.

/** Every named spot of a layout's AT table as [x, z]. Keep props off these. */
export const spotsOf = (AT) => Object.values(AT).flatMap((v) => (typeof v[0] === 'number' ? [v] : v)).map((v) => [v[0], v[1]]);

/** Reserves the spots of an AT table, plus pads and their landings, in ctx's occupancy. */
export function reserve(ctx, AT, r = 2) {
  for (const [x, z] of spotsOf(AT)) ctx.take(x, z, r);
  for (const p of ctx.D.pads || []) { ctx.take(p.at[0], p.at[1], r); ctx.take(p.to[0], p.to[1], r); }
}
