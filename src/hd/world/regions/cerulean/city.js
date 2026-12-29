import { FX, mix } from '../../../town/kit.js';
import { bench, barrel, crate, mailbox } from '../../../town/props.js';
import { bush } from '../../../town/parts.js';
import { C, BLOOM, TAU, HP, face, lamp, bannerPole, pennants, lanternString, planter, hedge, urn } from './common.js';
import { canal, basin } from './canals.js';

export function buildCity(X) {
  const f = X.G.FOUNTAINS[1], toF = (x, z) => face(x, z, f.x, f.z);
  const polar = (deg, r) => [f.x + Math.cos((deg * Math.PI) / 180) * r, f.z + Math.sin((deg * Math.PI) / 180) * r];

  X.chunk((Cc) => {
    // ---- canals ----
    // rills flanking the avenue to Nugget Bridge
    canal(X, Cc, [[286.2, -224.5], [286.2, -231], [285.6, -237], [283.5, -241.5]], { w: 0.75, bridges: [[0.45, 'stone', 1.2]], every: 5, lilies: 0.4 });
    canal(X, Cc, [[297.8, -222], [297.8, -230], [298.4, -237], [300.5, -241.5]], { w: 0.75, bridges: [[0.5, 'stone', 1.2]], every: 5, lilies: 0.4 });
    // garden canal winding south between the houses
    canal(X, Cc, [[289.6, -191.5], [289.4, -187], [291.5, -183.2], [296.5, -181.6]], { w: 1.15, bridges: [[0.5, 'red']], every: 5 });
    // lotus basin in the southeast garden
    const b = X.find(309.5, -193.5, 2.6, 3); if (b) basin(X, Cc, b[0], b[1], 2.1);
    const b2 = X.find(305.5, -232.5, 2.3, 3); if (b2) basin(X, Cc, b2[0], b2[1], 1.8);

    // ---- lamps and banners around the plaza ----
    const ring = [];
    let k = 0;
    for (let d = 0; d < 360; d += 15) {
      const [x, z] = polar(d, 12.6);
      if (!X.ok(x, z, 0.4) || ring.some((p) => Math.hypot(p[0] - x, p[1] - z) < 7)) continue;
      const i = k++;
      X.prop(Cc, x, z, toF, 0.4, 0.3, (K, c) => (i % 2 ? bannerPole(K, c, i % 4 === 1 ? C.blue : C.rose) : lamp(K, { flowers: BLOOM[i % 4] })));
      ring.push([x, z]);
    }
    // avenue lamps
    for (const z of [-221, -228.5, -236]) for (const s of [-1, 1]) X.prop(Cc, 292 + s * 4.25, z, 0, 0.3, 0.25, (K) => lamp(K, { twin: false }), { reach: 0.6 });
    for (const s of [-1, 1]) X.prop(Cc, 292 + s * 8.2, -239.5, 0, 0.4, 0.3, (K, c) => bannerPole(K, c, C.blue, 5.6));

    // ---- seats and planters ----
    const seat = (x, z, tx = f.x, tz = f.z) => X.prop(Cc, x, z, face(x, z, tx, tz), 1.0, 0, (K, c, px, pz) => { bench(K, 0xc89060); X.area.rect(px, pz, 1, 0.35, face(x, z, tx, tz)); });
    seat(277.5, -203.5); seat(305.5, -197.5); seat(308, -213.5); seat(286, -186.5, 290, -186.5); seat(302.5, -228.5, 305, -232);
    [[276, -200.5], [313, -213], [303.5, -194.5], [268, -207.5], [285.5, -192]].forEach(([x, z], i) => X.prop(Cc, x, z, 0, 1.1, 1.1, (K) => planter(K, 1.05, BLOOM[i % 4])));

    // ---- yard touches ----
    X.prop(Cc, 304.8, -195.5, Math.PI, 0.3, 0.2, (K) => mailbox(K, C.rose));
    X.prop(Cc, 305.6, -187, 0, 0.6, 0.6, (K) => { barrel(K); K.push(0.2, 0, 0.9, 0.3); crate(K, 0.7); K.pop(); });
    X.prop(Cc, 284.5, -188.5, 0, 0.5, 0.5, (K) => crate(K, 0.8));

    // ---- festival strings over the approach ----
    const pair = (a, b, kind) => {
      const e = [a, b].map(([x, z]) => X.prop(Cc, x, z, 0, 0.3, 0.2, (K) => { K.mat(C.navy, 'plain', FX.gloss); K.cyl(0, -0.3, 0, 0.11, 0.07, 6.3, 8); K.mat(C.gold, 'plain', FX.gloss); K.ball(0, 6.1, 0, 0.14, 0.14, 0.14, 8, 5); }, { reach: 2 }));
      if (!e[0] || !e[1]) return;
      const A = [e[0][0], X.h(...e[0]) + 5.8, e[0][1]], B = [e[1][0], X.h(...e[1]) + 5.8, e[1][1]];
      if (kind) lanternString(Cc, A, B, 0.9, 9); else pennants(Cc, A, B, 0.9, 16);
    };
    pair([272, -214.8], [274, -205.6], 0);
    pair([283.8, -233.5], [300.2, -233.5], 1);
    pair([283.8, -226.5], [300.2, -226.5], 0);
  }, 260);

  // ---- trees in town ----
  const T = [['blossom', 266, -201, 1.0], ['blossom', 272, -196, 0.95], ['blossom', 266, -218, 0.9], ['blossom', 281.5, -236.5, 0.9], ['blossom', 302.5, -237.5, 0.95], ['blossom', 310, -232, 0.9],
    ['blossom', 318, -212, 0.9], ['blossom', 314, -196, 0.9], ['blossom', 306.5, -190, 0.85], ['blossom', 285.5, -183.5, 1.0], ['willow', 279, -184, 0.95], ['willow', 273, -187, 1.0],
    ['blossom', 293.5, -189.5, 0.8], ['tree', 263, -222, 1.0], ['willow', 312, -188.5, 0.9]];
  for (const [k, x, z, s] of T) X.tree(k, x, z, s, { reach: 3.5 });
}
