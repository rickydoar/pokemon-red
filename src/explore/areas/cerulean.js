// Route 4 and Cerulean City. See ../trails.js for the format.

const r2 = (v) => Math.round(v * 100) / 100;
const face = ([x, z], [tx, tz]) => r2(Math.atan2(tx - x, tz - z));
/** Point at distance d from c, `deg` degrees clockwise from north. */
export const around = ([x, z], deg, d) => [r2(x + Math.sin((deg * Math.PI) / 180) * d), r2(z - Math.cos((deg * Math.PI) / 180) * d)];

/**
 * Smooths a polyline into a `sharp` trail. Points marked [x, z, r, 'disc'] open into a round clearing
 * of radius r, so the lane keeps its width right up to the rim.
 */
export function route(w, pts) {
  const out = [], n = pts.length, P = (i) => pts[Math.max(0, Math.min(n - 1, i))];
  const W = (p) => (p[3] ? p[4] ?? w : p[2] ?? w);
  const disc = (p, dx, dz, last) => {
    const l = Math.hypot(dx, dz) || 1, e = 0.05, [x, z, r] = p, ux = (dx / l) * e, uz = (dz / l) * e;
    if (out.length) out.push([x - ux, z - uz, W(p)]);
    out.push([x, z, r], [x + ux, z + uz, r]);
    if (!last) out.push([x + ux * 2, z + uz * 2, W(p)]);
  };
  for (let i = 0; i < n - 1; i++) {
    const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), len = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const m = Math.max(1, Math.ceil(len / 2.5));
    // tangents scaled to this segment so uneven spacing never overshoots
    const tan = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [((q[0] - p[0]) / l) * len, ((q[1] - p[1]) / l) * len]; };
    const t0 = tan(a, c), t1 = tan(b, d);
    if (b[3]) disc(b, ...t0, false);
    for (let k = b[3] ? 1 : 0; k < m; k++) {
      const t = k / m, h00 = 2 * t ** 3 - 3 * t * t + 1, h10 = t ** 3 - 2 * t * t + t, h01 = 3 * t * t - 2 * t ** 3, h11 = t ** 3 - t * t;
      const f = (j) => r2(h00 * b[j] + h10 * t0[j] + h01 * c[j] + h11 * t1[j]);
      out.push([f(0), f(1), r2(W(b) + (W(c) - W(b)) * t)]);
    }
  }
  const e = P(n - 1), q = P(n - 2);
  if (e[3]) disc(e, e[0] - q[0], e[1] - q[1], true); else out.push([e[0], e[1], W(e)]);
  return out;
}
export const disc = ([x, z], r, w) => [x, z, r, 'disc', w];
/** Places an NPC at p looking toward `to`. */
export const stand = (p, to) => ({ at: p, yaw: face(p, to) });
export const mark = (api, k) => { api.setFlag(k); api.G.dirty = true; api.G.refreshNpcs(); };

// Across a harbor bridge and through its belvedere. HARBOR_R is the canal's outer radius at both bridges
// (src/hd/world/regions/cerulean/harbor.js).
export const HARBOR_R = 39;
const pol = (a, r, w) => [r2(292 + Math.cos((a * Math.PI) / 180) * r), r2(-210 + Math.sin((a * Math.PI) / 180) * r), w];
const cross = (a) => [pol(a, 30.5, 1.4), pol(a, 41, 1.4), pol(a, 44, 2.7), pol(a, 47.5, 1.5), pol(a, 50, 1.8)];
// The red footbridge over the Route 4 canal.
const red = (d, w) => [r2(268.1 - 0.856 * d), r2(-195.65 + 0.517 * d), w];

/** Clearings and landmarks, shared with the scenery in src/hd/world/trails/cerulean.js. */
export const SPOT = {
  garden: [262, -165], dock: [307, -152], orchard: [274, -114], shore: [358, -228], point: [369.5, -203],
  fork: [289, -138.5],
};
const { garden: Gd, dock: D, orchard: O, shore: S, point: P } = SPOT;
Object.assign(SPOT, {
  fountain: around(Gd, 270, 5.6), well: around(O, 250, 4.6), can: around(O, 205, 4.4),
  shed: around(D, 268, 8.4), lookout: around(S, 62, 8.6), shrine: around(P, 140, 4.4),
});

export const QUEST = { asked: 'xq_cerulean_asked', can: 'xq_cerulean_can', done: 'xq_cerulean_done' };
const Q = QUEST;

async function gardener(api, f) {
  const say = (...l) => api.say(f.name, l);
  if (api.flag(Q.done)) return say('Look at them perk up! A garden only needs water, patience and a friend who fetches things.');
  if (api.flag(Q.can)) {
    await say('My brass watering can! Where was it? By the old well? That Psyduck again…', 'You saved the spring roses. Please, take something for your trouble.');
    const pick = await api.choose(f.name, 'Which would help you more?', [
      { label: 'A Revive', value: ['revive', 1] }, { label: 'Three Great Balls', value: ['greatball', 3] }, { label: 'Two Super Potions', value: ['superpotion', 2] },
    ]);
    mark(api, Q.done);
    await api.gotItem(...pick);
    return say('Do come back and see the wisteria!');
  }
  if (api.flag(Q.asked)) return say('Follow the path south. Where it bends toward the lake, a smaller trail slips off into the Old Orchard.', 'My watering can must be by the well there.');
  await say('Oh dear. The roses are drooping and my brass watering can is gone.', 'A Psyduck waddled off with it this morning, clutching its head the whole way.');
  await say('It went south, toward the Old Orchard past the bend in the path. It likes to stare into the well there.', 'Could you fetch the can for me? I can\'t leave these seedlings.');
  mark(api, Q.asked);
}

async function wateringCan(api) {
  await api.say('', 'A brass watering can sits in the grass, with "Rosalind" scratched on the handle.');
  if (!api.flag(Q.asked)) await api.say('', 'Someone must be missing this. Maybe the gardener up by the fountain?');
  if (!await api.ask('', 'Pick up the watering can?')) return;
  api.sfx('item'); mark(api, Q.can);
  await api.say('', 'You picked up the brass watering can.');
}

async function psyduck(api) {
  if (api.flag(Q.can)) return api.say('', 'Psyduck stares at the empty patch of grass, then at you. It has already forgotten why.');
  await api.say('', 'Psyduck is guarding a brass watering can. Or possibly just standing near it.');
}

export default {
  trails: [
    {
      id: 'c_garden', zone: 'cerulean', kind: 'loop', w: 3.2, sharp: true, name: 'Petal Gardens', sub: 'Roses, reeds and a quiet lake',
      pts: route(3.2, [red(0, 1.4), red(3.4, 1.8), [261.5, -189.5, 3], [259.8, -182], [260.8, -175], disc(Gd, 9), [264.5, -154], [269.5, -147, 4.4], [278, -141, 4.4], SPOT.fork, [299, -142], disc(D, 8), [303.5, -157, 3], ...cross(80).reverse()]),
      grass: [[272.5, -144.5, 4.4]],
      enc: [['oddish', 11, 13, 4], ['jigglypuff', 11, 13, 2], ['pidgey', 11, 13, 3], ['butterfree', 12, 14, 1.5], ['psyduck', 11, 13, 2]],
    },
    {
      id: 'c_orchard', zone: 'cerulean', kind: 'spur', w: 3, sharp: true, name: 'Old Orchard', sub: 'Where the peaches ripen unwatched',
      pts: route(3, [SPOT.fork, [291.5, -130, 3.8], [288.5, -121.5], [282, -116.5], disc(O, 8)]),
      grass: [[291.3, -128.5, 3.8]],
      enc: [['caterpie', 10, 12, 3], ['weedle', 10, 12, 3], ['paras', 11, 13, 2], ['spearow', 11, 13, 2], ['beedrill', 13, 14, 1]],
    },
    {
      id: 'c_shore', zone: 'cerulean', biome: 'river', kind: 'spur', w: 3.2, sharp: true, name: 'Gullwatch Shore', sub: 'Salt wind off the eastern sea',
      pts: route(3.2, [...cross(-7), [347.5, -218.5, 3.4], [352, -223], disc(S, 7.5)]),
      grass: [[349.5, -220.5, 3.3]],
      enc: [['psyduck', 12, 14, 3], ['magikarp', 12, 14, 2], ['spearow', 12, 14, 3], ['staryu', 12, 14, 1]],
    },
    {
      id: 'c_point', zone: 'cerulean', kind: 'hidden', w: 2.2, sharp: true, name: 'Blossom Point', sub: 'Petals drift out to sea',
      pts: route(2.2, [around(S, 150, 5), [362, -219.5], [363, -213], [366, -208], disc(P, 6.5)]),
    },
  ],
  finds: [
    { id: 'c_r4rock', at: [242, -232], item: 'potion', n: 2, hide: 'rock', text: 'A loose stone wobbles under your hand. Someone stashed supplies beneath it.' },
    { id: 'c_r4bush', at: [258.5, -224.5], item: 'pokeball', n: 3 },
    { id: 'c_roses', at: around(Gd, 110, 7.8), item: 'fullheal', hide: 'flowers', text: 'Tucked under the roses is a little gardener\'s remedy.' },
    { id: 'c_meadow', at: [270, -142.5], item: 'repel', hide: 'grass' },
    { id: 'c_crate', at: around(D, 165, 6.8), item: 'greatball', n: 2, hide: 'crate', yaw: 0.4, text: 'The tackle crate creaks open. Under the tangled line…' },
    { id: 'c_stump', at: around(O, 125, 6.8), item: 'superpotion', hide: 'stump' },
    { id: 'c_shell', at: around(P, 215, 5.3), item: 'rarecandy', hide: 'shell', text: 'The big shell is dusted with petals. Something sweet is hidden inside.' },
  ],
  folk: [
    { id: 'c_gardener', ...stand(around(Gd, 215, 4.8), Gd), name: 'Gardener Rosalind', look: 'gardener', clear: 1.6, script: gardener },
    { id: 'c_can', at: SPOT.can, name: 'watering can', spot: true, label: 'Inspect watering can', r: 2.6, clear: 1.2, until: Q.can, script: wateringCan },
    { id: 'c_psyduck', ...stand(around(O, 172, 4.6), O), name: 'Psyduck', mon: 'psyduck', label: 'Check on Psyduck', clear: 1.4, r: 2.4, script: psyduck },
    {
      id: 'c_angler', ...stand([312, -155.8], D), name: 'Old Fisher Bramwell', look: 'angler', clear: 1.6,
      lines: ['Shh. The Magikarp are thinking about biting. They\'ve been thinking since Tuesday.', 'Here, have a few spare balls. And a secret, angler to trainer.', 'East of the city, past the stone bridge, lies Gullwatch Shore. Follow the pink flowers south through the gap in the bushes.', 'Staryu come ashore out there to watch the petals fall.'],
      gift: ['pokeball', 5], giftLine: 'Take these. My casting arm isn\'t what it was.',
      after: ['Pink flowers, south from Gullwatch Shore, through the gap in the bushes. Don\'t tell the whole city.'],
    },
    { id: 'c_staryu', ...stand(around(P, 95, 3), around(P, 320, 5)), wild: ['staryu', 15], biome: 'river', clear: 1.6, text: 'A Staryu rests among the fallen petals, its core pulsing softly.', after: 'The tide carries a few more petals out to sea.' },
    {
      id: 'c_lass', ...stand([282.5, -137.2], [276, -143]), name: 'Lass Primrose', look: 'lass2', team: [['oddish', 12], ['jigglypuff', 13]], clear: 1.6,
      pre: 'You\'re trampling my flower-viewing spot! That calls for a battle.', post: 'My petals wilted…', after: 'Oddish buries itself in the daytime. I nearly planted one.',
    },
    {
      id: 'c_swimmer', ...stand(around(S, 320, 4.4), around(S, 230, 6)), name: 'Swimmer Finn', look: 'swimmer', team: [['psyduck', 13], ['staryu', 14]], biome: 'river', clear: 1.6,
      pre: 'I swam all the way around the point for this. Let\'s battle!', post: 'Washed up!', after: 'The sea breeze carries petals in from the south. Strange, isn\'t it?',
    },
  ],
};
