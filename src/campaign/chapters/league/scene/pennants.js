import { Kit, FX } from '../../../../hd/town/kit.js';
import { mesh } from '../../../../hd/town/mat.js';
import { has } from '../shared.js';
import { PENNANTS } from '../story/quest.js';

// Old Tam's lost pennants, planted on a short stake until the player collects them.

function model(col) {
  const K = new Kit(5);
  K.mat(0x7a5636, 'wood'); K.cyl(0, -0.2, 0, 0.06, 0.04, 1.9, 6);
  K.mat(0xe8c860, 'plain', FX.gloss); K.ball(0, 1.74, 0, 0.08);
  K.mat(col, 'cloth', FX.lit); K.extrude([[0.03, 1.62], [0.03, 1.0], [1.05, 1.3]], -0.02, 0.02, { b: 0 });
  K.mat(0xfff4dc, 'cloth'); K.extrude([[0.14, 1.46], [0.14, 1.4], [0.42, 1.4], [0.42, 1.46]], -0.03, 0.03, { b: 0 });
  K.extrude([[0.25, 1.42], [0.25, 1.18], [0.31, 1.18], [0.31, 1.42]], -0.03, 0.03, { b: 0 });
  K.mat(0x8a8478, 'stone'); for (let i = 0; i < 4; i++) K.ball(Math.cos(i * 1.7) * 0.22, 0.05, Math.sin(i * 1.7) * 0.22, 0.18, 0.13, 0.16, 6, 4);
  return mesh(K);
}

export function withPennants(scenes) {
  for (const id of new Set(PENNANTS.map((p) => p.area))) {
    const s = (scenes[id] = { ...scenes[id] }), { reserve, build, after } = s, mine = PENNANTS.filter((p) => p.area === id);
    const keep = (ctx) => mine.forEach((p) => ctx.take(p.at[0], p.at[1], 2));
    s.reserve = (ctx) => { keep(ctx); reserve?.(ctx); };
    s.build = (ctx) => { keep(ctx); build?.(ctx); };
    s.after = (ctx) => {
      after?.(ctx);
      const { A } = ctx;
      for (const p of mine) {
        const m = model(p.col); m.position.set(p.at[0], A.ground(p.at[0], p.at[1]), p.at[1]); A.scene.add(m);
        A.updaters.push((dt, t) => { m.visible = !has(p.key); m.rotation.y = Math.sin(t * 1.3 + p.col) * 0.35; });
      }
    };
  }
  return scenes;
}
