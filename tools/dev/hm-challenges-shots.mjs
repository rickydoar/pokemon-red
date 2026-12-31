// Photographs the HM challenges: [ONLY=a,b] [HUD=1] node tools/dev/shot.mjs '?debug' /tmp/hms tools/dev/hm-challenges-shots.mjs
import fs from 'node:fs';
import { execSync } from 'node:child_process';
const only = (process.env.ONLY || '').split(',').filter(Boolean);

export default async ({ eval: ev, step, shot, out }) => {
  await step(0.2);
  await ev(async (hud) => {
    const G = DBG.G; Object.assign(G, { autoDialog: true, noEnc: true, noRender: true });
    DBG.stage('koga', { area: 'fuch_center', flags: { fuch_safari: 1, lg_rival23: 1, lav_asked: 1, hmc_pushed: 1 } });
    DBG.give('hm_flash');
    for (let k = 0; k < 400 && !G.area; k++) { await DBG.adv(0.05); await new Promise((r) => setTimeout(r, 20)); }
    await DBG.adv(1);
    if (!hud) document.getElementById('ui').style.visibility = 'hidden';
    window.S = G.campaign.hm.SITES;
    window.go = async (area, x, z, yaw = 0) => {
      for (const k of ['lavender', 'ghost', 'tea']) delete G.S.flags[k];
      G.noRender = false; DBG.heal();
      G.freeCam = null; await DBG.load(area); DBG.place(area, x, z, yaw);
      for (const n of G.npcs) if (n.trainer) n.sight = 0;
      await DBG.adv(0.3);
      for (let k = 0; k < 200 && G.busy; k++) await DBG.adv(0.05);
    };
    window.cam = (p, l) => { G.freeCam = (c) => { c.position.set(...p); c.lookAt(...l); c.fov = 55; c.updateProjectionMatrix(); }; };
    window.gy = (x, z) => G.area.ground(x, z);
    window.board = async (area) => { const P = S[area].puzzles[0]; await go(area, ...P.start, Math.atan2(...P.fwd)); await DBG.adv(2); };
  }, !!process.env.HUD);

  const list = {
    pasture: async () => { const P = S.k_route12.puzzles[0]; await go('k_route12', ...P.start, Math.PI); await DBG.adv(2); },
    masons: async () => { const P = S.k_route23.puzzles[0]; await go('k_route23', ...P.start, Math.PI / 2); await DBG.adv(2); },
    masonswide: async () => { const P = S.k_route23.puzzles[0], y = (await go('k_route23', ...P.entry), gy(...P.at)); cam([P.at[0] - 22, y + 12, P.at[1] + 10], [P.at[0], y, P.at[1]]); await DBG.adv(0.5); },
    rift: async () => { const g = S.k_safari.gaps[0], [x, z] = g.world(-g.len / 2 - 3, 0); await go('k_safari', x, z, g.yaw); DBG.G.cam.pitch = 0.35; DBG.G.cam.dist = 9; await DBG.adv(1.5); },
    riftwide: async () => { const g = S.k_safari.gaps[0]; await go('k_safari', ...g.a, g.yaw); const y = gy(...g.a), [x, z] = g.world(-16, 14); cam([x, y + 9, z], [g.cx, y - 4, g.cz]); await DBG.adv(0.5); },
    flight: async () => { const g = S.k_safari.gaps[0]; await go('k_safari', ...g.a, g.yaw); DBG.run(() => DBG.G.area.hm.gaps[0].fly('a')); await DBG.adv(2.4); },
    flight2: async () => { const g = S.k_indigo.gaps[0]; await go('k_indigo', ...g.a, g.yaw); DBG.G.S.party[0].hp = 0; DBG.run(() => DBG.G.area.hm.gaps[0].fly('a')); await DBG.adv(2.4); },
    bramble: async () => { const c = S.k_safari.cuts[0]; await go('k_safari', c.at[0] + 1.5, c.at[1] - 4, c.yaw); await DBG.adv(1); },
    gate: async () => { const o = S.k_safari.gates[0]; await go('k_safari', o.at[0] + 6, o.at[1] + 1, o.yaw + Math.PI); await DBG.adv(1); },
    mirror: async () => { const f = S.k_safari.flows[0]; await go('k_safari', ...f.way[0], Math.PI); const [x, z] = f.ring.c; cam([x - 6, 22, z + 34], [x, 0, z + 2]); await DBG.adv(1); },
    riptide: async () => { const f = S.k_sea.flows[0]; await go('k_sea', ...f.way[0], -Math.PI / 2); DBG.G.cam.pitch = 0.5; DBG.G.cam.dist = 12; await DBG.adv(1.5); },
    riptidewide: async () => { const f = S.k_sea.flows[0]; await go('k_sea', ...f.way[0]); cam([-60, 30, 50], [-94, 0, 27]); await DBG.adv(1); },
    mouth: async () => { const m = S.k_route23.mouths[0]; await go('k_route23', m.at[0] + 8, m.at[1] + 0.5, -Math.PI / 2); await DBG.adv(1); },
    dark: async () => { DBG.G.autoDialog = false; await go('hmc_grotto', 0, 16, Math.PI); DBG.G.autoDialog = true; await DBG.adv(0.5); },
    burst: async () => { await go('hmc_grotto', 0, 14, Math.PI); DBG.run(() => DBG.G.area.hm.dark.flash(false)); await DBG.adv(0.9); },
    pit: async () => { await go('hmc_grotto', 0, 11, Math.PI); DBG.run(() => DBG.G.area.hm.dark.flash(false)); await DBG.adv(4); await DBG.adv(1); },
    seal: async () => { await go('hmc_grotto', 0, -17, Math.PI); DBG.run(() => DBG.G.area.hm.dark.flash(false)); await DBG.adv(4); },
    tunneldark: async () => { await go('rocktunnel', -8, -6, -2); await DBG.adv(0.5); },
    tunnel: async () => { await go('rocktunnel', -12, -3, -2); DBG.run(() => DBG.G.area.hm.dark.flash(false)); await DBG.adv(4); },
    tunnelseal: async () => { const L = S.rocktunnel.locks[0]; await go('rocktunnel', L.gate.at[0] - Math.sin(L.gate.yaw) * 4, L.gate.at[1] - Math.cos(L.gate.yaw) * 4, L.gate.yaw); DBG.run(() => DBG.G.area.hm.dark.flash(false)); await DBG.adv(4); },
    spire: async () => { const g = S.k_indigo.gaps[0]; await go('k_indigo', g.a[0] - 1, g.a[1], g.yaw); DBG.G.cam.pitch = 0.3; DBG.G.cam.dist = 9; await DBG.adv(1.5); },
    spiretop: async () => { const g = S.k_indigo.gaps[0]; await go('k_indigo', ...g.b, g.yaw + Math.PI); cam([g.cx + 30, g.spire + 10, g.cz + 22], [g.isle[0], g.spire, g.isle[1]]); await DBG.adv(0.5); },
    seafoam2: () => board('seafoam_b2'),
    seafoam3: () => board('seafoam_b3'),
    victory2: () => board('victoryroad_2f'),
    victory3: () => board('victoryroad_3f'),
    victorygate: async () => { const P = S.victoryroad_2f.puzzles[0]; await go(P.area, P.gate.at[0] - 3, P.gate.at[1] + 3.2, Math.PI); DBG.G.area.hm.boards[0].tick = () => {}; DBG.play.rig.release(); await DBG.adv(1.5); },
    lake: async () => { await go('ceruleancave_2f', 2, 10, Math.PI); await DBG.adv(1.5); },
    lakesurf: async () => { await go('ceruleancave_2f', 6, 3, Math.PI); await DBG.adv(1.5); },
    b1dark: async () => { await go('rocktunnel_b1', 16, -3, Math.PI / 2); await DBG.adv(0.5); },
    b1: async () => { await go('rocktunnel_b1', 22, -5, Math.PI / 2); DBG.run(() => DBG.G.area.hm.dark.flash(false)); await DBG.adv(5); },
    plantdark: async () => { await go('powerplant', 38, -11.5, Math.PI); await DBG.adv(1); },
    plant: async () => { await go('powerplant', 40, -13, Math.PI); DBG.run(() => DBG.G.area.hm.dark.flash(false)); await DBG.adv(4); },
  };
  for (const [name, fn] of Object.entries(list)) {
    if (only.length && !only.includes(name)) continue;
    try {
      await ev(`(${fn})()`);
      if (name !== 'burst') await ev(() => Object.assign(DBG.POST, { impact: 0, flash: 0, aberration: 0, radialBlur: 0 }));
      const f = await shot(name);
      if (process.env.JPG) { execSync(`ffmpeg -loglevel error -y -i ${f} -q:v 3 ${out}/${name}.jpg`); fs.rmSync(f); }
    } catch (e) { console.log('FAIL', name, e.message); }
    await ev(async () => { for (let k = 0; k < 300 && DBG.G.busy; k++) await DBG.adv(0.05); });
  }
  const errs = await ev(() => DBG.G.errors); if (errs) console.log(errs);
};
