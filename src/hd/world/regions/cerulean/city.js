import { FX } from '../../../town/kit.js';
import { C, BLOOM, face, spline, lamp, bannerPole, pennants, lanternString, planter, trough } from './common.js';
import { canal, basin } from './canals.js';
import { HARBOR } from './harbor.js';

export function buildCity(X) {
  const f = X.G.FOUNTAINS[1], toF = (x, z) => face(x, z, f.x, f.z);
  const polar = (deg, r) => [f.x + Math.cos((deg * Math.PI) / 180) * r, f.z + Math.sin((deg * Math.PI) / 180) * r];

  X.chunk((Cc) => {
    // paved avenue toward Nugget Bridge and the western approach
    X.paving.walk(X, spline([[292, -216], [292, -228], [292, -241]], 1), 3.4, [0, 0], Cc);
    X.paving.walk(X, spline([[261, -213.2], [265, -212], [273, -210.1], [283, -207.8]], 1), 2.9, [1, 0], Cc);
    // flagstone walks from the plaza to the promenade
    const [e0, e1, e2] = HARBOR.entries;
    for (const pts of [[[302.5, -211.5], [308, -213], [314, -213.6], e0], [[302, -201.5], [306.5, -199.3], [311, -197.3], e1], [[291.5, -196.5], [291.8, -191], [291, -186.5], e2]]) {
      const S = spline(pts, 0.8); X.paving.walk(X, S, 1.15, [0, 0]);
      for (let i = 0; i < S.length; i += 2) { Cc.mow(S[i].x, S[i].z, 1.3, 1, Math.atan2(S[i].tx, S[i].tz)); X.take(S[i].x, S[i].z, 1.5); }
    }

    // rills flanking the avenue to Nugget Bridge
    canal(X, Cc, [[286.1, -227.5], [285.9, -232], [284, -237], [278, -240.5], [271, -240.5], [265.5, -236.5]], { w: (t) => 0.85 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.2)), bridges: [[0.3, 'stone', 1.2], [0.78, 'wood', 1.3]], every: 7, lilies: 0.5, koi: 4 });
    canal(X, Cc, [[297.9, -226], [298.2, -231], [300.5, -236.5], [306, -239.5], [311.5, -238]], { w: (t) => 0.85 + 0.6 * Math.exp(-(((t - 0.8) * 5) ** 2)), bridges: [[0.4, 'stone', 1.2]], every: 6, lilies: 0.5, koi: 3 });
    // lotus basins
    const b2 = X.find(287.6, -190, 1.9, 2); if (b2) basin(X, Cc, b2[0], b2[1], 1.5, { jet: false });

    // lamps and banners around the plaza
    const ring = [];
    for (let d = 5; d < 360; d += 7.5) {
      const [x, z] = polar(d, 12.5);
      if (!X.ok(x, z, 0.4) || ring.some((p) => Math.hypot(p[0] - x, p[1] - z) < 7.5)) continue;
      const i = ring.length;
      X.prop(Cc, x, z, toF, 0.4, 0.3, (K) => (i % 2 ? bannerPole(X, K, i % 4 === 1 ? 0 : 1) : lamp(K, { flowers: BLOOM[i % 4] })));
      ring.push([x, z]);
    }
    // avenue
    for (const z of [-221.5, -240.5]) for (const s of [-1, 1]) X.prop(Cc, 292 + s * 4.4, z, 0, 0.3, 0.25, (K) => lamp(K, { twin: false }), { reach: 0.8 });
    X.prop(Cc, 302.5, -227.5, -0.8, 0.4, 0.3, (K) => bannerPole(X, K, 3, 5.4), { space: 2 });

    // seats and planters
    X.seat(Cc, 277.5, -203.5, f.x, f.z); X.seat(Cc, 305.5, -197.3, f.x, f.z); X.seat(Cc, 306, -234.5, 306, -240); X.seat(Cc, 273.5, -199, 270, -192);
    [[276.5, -200.5], [313.5, -216.8], [284.5, -221]].forEach(([x, z], i) => X.prop(Cc, x, z, 0, 1.0, 1.05, (K) => planter(K, 1.0, BLOOM[i % 4])));
    for (const [x, z, a] of [[287.8, -186.3, 0.2], [312, -211.2, 0]]) X.prop(Cc, x, z, a, 0.8, 0, (K, c, px, pz) => { trough(K, 2, BLOOM[2]); X.area.rect(px, pz, 1, 0.35, a); }, { reach: 1.5 });

    // festival strings
    const pair = (a, b, kind) => {
      const e = [a, b].map(([x, z]) => X.prop(Cc, x, z, 0, 0.3, 0.2, (K) => { K.mat(C.navy, 'plain', FX.gloss); K.cyl(0, -0.3, 0, 0.11, 0.07, 6.5, 8); K.mat(C.gold, 'plain', FX.gloss); K.ball(0, 6.3, 0, 0.14, 0.14, 0.14, 8, 5); }, { reach: 2 }));
      if (!e[0] || !e[1]) return;
      const A = [e[0][0], X.h(...e[0]) + 6, e[0][1]], B = [e[1][0], X.h(...e[1]) + 6, e[1][1]];
      if (kind) lanternString(Cc.K, A, B, 1.0, 11); else pennants(X, Cc.K, A, B, 1.0, 18);
    };
    pair([273, -215], [274.5, -205.5], 0);
    pair([283.8, -229.5], [300.4, -229.5], 1);
    pair([287.6, -224.5], [296.4, -222.8], 0);
  }, 260);

  const T = [['blossom', 267, -198.5, 0.95], ['blossom', 272, -197.5, 0.9], ['blossom', 264.5, -219.5, 0.85], ['blossom', 309, -233, 0.85], ['blossom', 263, -228, 1.0], ['blossom', 300.5, -241.5, 0.9],
    ['willow', 277, -181, 0.95], ['willow', 271, -184.5, 1.0]];
  for (const [k, x, z, s] of T) X.tree(k, x, z, s, { reach: 3.6, m: 1 });
}
