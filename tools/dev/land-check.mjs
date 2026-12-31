// Builds unusual land areas, then checks that released GPU memory comes back.
// node tools/dev/shot.mjs land /tmp/lc tools/dev/land-check.mjs --w 480 --h 270
export default async ({ eval: ev }) => {
  const out = await ev(async () => {
    const { define } = await import('/src/campaign/registry.js');
    const { buildArea } = await import('/src/campaign/build/index.js');
    const { SCENES } = await import('/src/campaign/scenes.js');
    const log = [];
    const show = (A, x = 0, z = 0) => { lab.A = A; lab.scene = A.scene; lab.at(x, z, x, z - 10); lab.draw(); };
    const base = { ground: [{ path: [[0, 30], [0, -30]], w: 10 }, { disc: [0, 0, 3], cut: true }], roads: [[[0, 30], [0, -30]]], exits: { south: { at: [0, -38], yaw: 0 } } };
    const cases = {
      plain: {},
      unknown: { theme: 'nope' },
      custom: { theme: 'savanna', look: { trees: ['pine'], bush: 'fern', biome: { autumn: 0.5 }, ground: { preset: 'savanna', open: 0.5 } }, env: { fogDensity: 0.003 }, ambient: { mood: 'autumn', motes: 'dust' } },
      tropical: { theme: 'island', look: { volcanic: false }, terrain: { sea: true } },
      side: { theme: 'coast', terrain: { sea: 'e', cliffs: 1, beach: 5 }, horizon: { openSouth: true, height: 150 } },
      bare: { horizon: false, ambient: false, scatter: false, terrain: { hills: 0, roll: 0, margin: 20 } },
      surfOnly: { theme: 'coast', surf: [{ rect: [60, 0, 50, 60] }] },
      shaped: { terrain: { base: (x, z) => z * -0.2 + 8, shape: (x, z, h, e) => h + (e > 10 ? 5 : 0), paint: (x, z, o) => { o.forest = 0.5; } }, water: [{ disc: [30, 0, 12] }], waterLook: { sea: (x) => (x > 30 ? 1 : 0) } },
      decks: { water: [{ rect: [0, 0, 40, 8] }], decks: [{ disc: [0, 0, 5] }, { oval: [12, 0, 5, 3], style: 'pier' }, { rect: [-12, 0, 2, 12, 0.3, 1], rail: 'cross', col: 0x886644 }, { path: [[20, -12], [24, 0], [20, 12]], w: 1.5, sharp: true, y: 1 }] },
      empty: { ground: [], surf: [{ rect: [0, 0, 50, 50] }], exits: { south: { at: [0, -40], yaw: 0 } }, roads: [] },
      big: { ground: [{ rect: [0, 0, 200, 200] }] },
    };
    for (const [name, c] of Object.entries(cases)) {
      try {
        const D = define('k_route5', { ...base, ...c }), t = performance.now(), A = buildArea(D), ms = Math.round(performance.now() - t);
        if (A.field.H.some((h) => !Number.isFinite(h))) throw new Error('bad height');
        show(A, 0, 10); log.push(`${name}: ${ms} ms, ${A.cols.length} colliders`);
      } catch (e) { log.push(`FAIL ${name}: ${e.stack}`); }
    }
    // hooks a scene relies on
    const seen = [];
    SCENES.k_route5 = { reserve: (c) => seen.push('reserve', typeof c.edge, c.edge(500, 500), c.water(0, 0)), build: (c) => { c.add('palm', 20, 0, 1, { solid: 0.5 }); c.scatter(0.5); seen.push('build'); }, after: () => seen.push('after'), gate: () => seen.push('gate') };
    buildArea(define('k_route5', base)); delete SCENES.k_route5;
    log.push('hooks: ' + seen.join(' '));

    const mem = () => ({ ...lab.renderer.info.memory });
    lab.load('meadow'); const A = lab.A; show(A, 4, 40); const c0 = lab.cost(), m0 = mem();
    const freed = A.world.release(), m1 = mem();
    show(A, 4, 40); const c1 = lab.cost(), m2 = mem();
    log.push(`released ${freed}: geometries ${m0.geometries} -> ${m1.geometries} -> ${m2.geometries}, textures ${m0.textures} -> ${m1.textures} -> ${m2.textures}, calls ${c0.calls} -> ${c1.calls}`);
    if (m1.geometries >= m0.geometries || Math.abs(c1.calls - c0.calls) > 6) log.push('FAIL release');
    return log.join('\n');
  });
  console.log(out);
  if (out.includes('FAIL')) process.exitCode = 1;
};
