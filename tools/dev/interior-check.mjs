// Builds sample interiors in every style and checks build time, draw calls and triangles.
// node tools/dev/shot.mjs '?debug' /tmp/ic tools/dev/interior-check.mjs --w 640 --h 360
// ONLY=cave,ice picks cases, SHOTS=1 saves a picture of each, REAL=1 also checks the chapters' own interiors.

const only = process.env.ONLY?.split(',');

export default async ({ eval: ev, step, shot }) => {
  await step(0.2);
  const names = await ev(async (real) => {
    const G = DBG.G;
    Object.assign(G, { noEnc: true, autoDialog: true });
    let done = false;
    DBG.stage('cut', { area: 'verm_center', x: 0, z: 2, party: [['pikachu', 30]] }).then(() => (done = true));
    for (let i = 0; i < 400 && !done; i++) { await DBG.adv(0.1); await new Promise((r) => setTimeout(r, 10)); }
    document.getElementById('ui').style.visibility = 'hidden';

    const { define, AREAS } = await import('/src/campaign/registry.js');
    const { SCENES, loadScenes } = await import('/src/campaign/scenes.js');
    await loadScenes();
    const { STYLES, roomShell, caveShell } = await import('/src/campaign/build/interior.js');
    const { Area } = await import('/src/map.js');
    const PI = Math.PI;
    const maze = [{ rect: [0, 16, 9, 7] }, { rect: [0, 4, 2.2, 6] }, { rect: [0, -4, 14, 2.4] }, { rect: [-16, -6, 6, 8] }, { rect: [16, -4, 7, 9] }, { rect: [16, -4, 1.2, 1.2], cut: true }, { rect: [0, -14, 8, 6] }, { rect: [0, -7, 2, 2] }];
    const exits = (a = {}, b = {}) => ({ silph_up1: { at: [0, 22], yaw: PI, stairs: true, ...a }, silph_up2: { at: [0, -19], yaw: 0, stairs: true, ...b } });
    const tunnels = [{ path: [[0, 30], [4, 14], [-6, 0], [0, -16], [6, -30]], w: 3 }, { disc: [-6, 0, 10] }, { disc: [-6, 0, 2], cut: true }, { path: [[-6, 0], [-22, -4], [-28, -18]], w: 2 }, { oval: [-28, -22, 7, 6] }];
    const mouths = (a = {}, b = {}) => ({ tunnel_n: { at: [0, 30], yaw: PI, ...a }, tunnel_down1: { at: [6, -30], yaw: 0, ...b } });
    const grid = [];
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { grid.push({ rect: [i * 20, j * 20, 7, 7] }); if (i < 2) grid.push({ rect: [i * 20 + 10, j * 20, 4, 2] }); if (j < 2) grid.push({ rect: [i * 20, j * 20 + 10, 2, 4] }); }

    // name: [area id, definition, scene]
    const cases = {};
    for (const style of Object.keys(STYLES)) {
      if (STYLES[style].kind === 'cave' || STYLES[style].kind === 'ice') cases[style] = ['rocktunnel', { style, cave: true, ground: tunnels, exits: mouths({}, { stairs: true }) }];
      else cases[style] = ['silph2', { style, ground: maze, exits: exits() }];
    }
    Object.assign(cases, {
      house: ['fanclub', { size: [16, 13] }],
      hall: ['verm_gym', { size: [20, 26] }],
      locked: ['e4_bruno', { size: [18, 20], exits: { e4_3: { at: [0, -9.4], yaw: 0, r: 1.5, sign: 'ONWARD' } } }],
      round: ['silph2', { ground: [{ disc: [0, 0, 14] }, { path: [[10, 0], [24, 4], [30, -10]], w: 2.5 }, { oval: [30, -16, 8, 7] }, { disc: [0, 0, 2.5], cut: true }], exits: exits({ at: [0, 12] }, { at: [30, -21] }) }],
      odd: ['silph2', { ground: [{ rect: [0, 0, 10, 8] }, { rect: [14, 0, 5, 5, 0.5] }, { rect: [0, -14, 6, 5, 0, 2] }, { rect: [0, -9, 2, 2] }], water: [{ disc: [-5, -3, 2.5] }], exits: exits({ at: [0, 3] }, { at: [0, -14], hidden: () => false }) }],
      slope: ['silph2', { ground: maze, exits: exits(), floorY: (x, z) => Math.max(0, Math.min(2, (10 - z) * 0.15)), shell: { tex: 'masonry', wallTex: 'planks', height: 3.2 } }],
      fixed: ['silph2', { ground: maze, exits: exits(), cam: { pitch: 0.95, dist: 14, maxYaw: 0.5 } }],
      plain: ['silph2', { ground: maze, exits: exits(), shell: { decor: false, cutaway: false, outside: false, motes: false } }],
      big: ['silph2', { style: 'mansion', ground: grid, exits: exits({ at: [0, 46] }, { at: [0, -46] }) }],
      props: ['silph2', { ground: maze, exits: exits() }, { build(ctx) { ctx.put(3, 16, 0, (K) => K.box(0, 1.5, 0, 1, 3, 1), { r: 0.6 }); ctx.shell.light(0, 2, 16, 0xff8040, 1, 6); ctx.shell.clear(-3, 16, 2); } }],
      custom: ['silph2', { ground: maze, exits: exits() }, { shell: false, build(ctx) { ctx.put(0, 16, 0, (K) => K.box(0, -0.1, 0, 18, 0.2, 14)); } }],
      'cave-water': ['rocktunnel', { cave: true, ground: tunnels, water: [{ disc: [-10, -3, 3] }], exits: mouths({ stairs: 'up' }, { at: [-6, 5], stairs: 'down' }) }],
      'cave-room': ['e4_bruno', { style: 'cave', size: [18, 20] }],
      'cave-slope': ['rocktunnel', { cave: true, ground: tunnels, exits: mouths(), floorY: (x, z) => -z * 0.1, shell: { floor: 0x8a6a4c, wall: 0x6e5440, trim: 0x4a3628, bg: 0x0c0806, decor: 0.5 } }],
    });
    if (real) for (const D of Object.values(AREAS)) if (!D.land && !D.standard) cases['real:' + D.id] = [D.id];

    const saved = { ...AREAS }, scenes = { ...SCENES };
    window.IC = {
      async run(name) {
        const [id, def, scene] = cases[name];
        DBG.place('verm_center', 0, 2, PI);
        delete G.areas[id];
        if (def) { define(id, def); if (scene) SCENES[id] = scene; else delete SCENES[id]; }
        else { AREAS[id] = saved[id]; if (scenes[id]) SCENES[id] = scenes[id]; else delete SCENES[id]; }
        const D = AREAS[id], p = Object.values(D.portals)[0];
        let x = D.start.x + Math.sin(D.yaw) * 3, z = D.start.z + Math.cos(D.yaw) * 3;
        if (D.walk.d(x, z) > -1) ({ x, z } = D.start);
        try {
          const t0 = performance.now();
          G.areas[id] = G.campaign.build(id);
          const ms = Math.round(performance.now() - t0);
          DBG.place(id, x, z, p?.yaw ?? PI);
          G.npcs.forEach((n) => (n.sight = 0));
          DBG.tp(x, z, D.kind === 'dungeon' ? D.yaw + PI : 0);
          await DBG.adv(0.4);
          let bad = 0;
          G.area.scene.traverse((o) => { const a = o.geometry?.attributes?.position?.array; if (a && o.isMesh) for (let i = 0; i < a.length; i += 7) if (!Number.isFinite(a[i])) { bad++; break; } });
          const r = G.renderer, orig = r.renderBufferDirect; let calls = 0, tris = 0;
          r.renderBufferDirect = function (...a) { const c0 = r.info.render.calls, t0 = r.info.render.triangles; orig.apply(this, a); calls += r.info.render.calls - c0; tris += r.info.render.triangles - t0; };
          try { DBG.draw(); } finally { r.renderBufferDirect = orig; }
          return { ms, calls, tris: Math.round(tris), bad };
        } catch (e) { return { err: e.stack }; }
      },
      direct() {
        // the exported shells also work on their own with just { A, D, S }
        const D = define('silph2', { ground: maze, exits: exits() });
        for (const [fn, S] of [[roomShell, STYLES.office], [caveShell, STYLES.cave], [caveShell, STYLES.tower]]) {
          const A = new Area('silph2'); A.ground = () => 0;
          fn({ A, D, S });
          if (!A.scene.children.length) return 'FAIL direct shell built nothing';
        }
        return 'direct shells ok';
      },
    };
    return Object.keys(cases);
  }, !!process.env.REAL);

  let fail = 0;
  for (const name of names) {
    if (only && !only.includes(name)) continue;
    const r = await ev((n) => IC.run(n), name);
    if (r.err) { fail++; console.log(`FAIL ${name}: ${r.err}`); continue; }
    const over = r.bad || (!name.startsWith('real:') && (r.ms > 1500 || r.calls > 200 || r.tris > 1e6));
    if (over) fail++;
    console.log(`${over ? 'FAIL' : 'ok  '} ${name}: ${r.ms} ms, ${r.calls} calls, ${Math.round(r.tris / 1000)}k tris${r.bad ? ', NaN geometry' : ''}`);
    if (process.env.SHOTS) await shot(name.replace(':', '-'));
  }
  const d = await ev(() => { try { return IC.direct(); } catch (e) { return 'FAIL ' + e.stack; } });
  console.log(d);
  if (fail || d.startsWith('FAIL')) process.exitCode = 1;
};
