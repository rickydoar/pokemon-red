// Plays through the Power Plant and Rock Tunnel B1F.
//   node tools/dev/shot.mjs '?debug' /tmp/pt tools/dev/dungeons-plant-test.mjs --w 480 --h 270
// Power Plant: old saves in the yard, walk in from the yard, walk to Zapdos, fight it, take supplies, ride the lift, leave.
// Rock Tunnel B1F: the light choice for players coming from Lavender, a supply pickup and the reserved passage.
export default async ({ eval: ev, step }) => {
  await step(0.2);
  await ev(async () => {
    const G = DBG.G, T = (window.T = { out: [], events: [] });
    Object.assign(G, { autoDialog: true, autoBattle: true, autoChoice: 0, noRender: true, noEnc: true }); DBG.clock.skip = true;
    T.ok = (c, m) => T.out.push(`${c ? 'ok  ' : 'FAIL'} ${m}`);
    T.settle = async () => {
      for (let k = 0; k < 6000 && G.busy; k++) { const t = DBG.topUI(); if (t) { t.advance?.(); DBG.press('Enter'); } await DBG.adv(0.05); if (k % 50 === 0) await new Promise((q) => setTimeout(q, 5)); }
    };
    T.stage = async (st, o) => { await DBG.stage(st, { party: [['charizard', 90], ['blastoise', 90], ['venusaur', 90]], ...o }); await DBG.adv(0.5); await T.settle(); };
    T.npc = (id) => G.npcs.find((n) => n.id === id);
    T.dist = (x, z) => Math.hypot(G.player.x - x, G.player.z - z);
    T.watch = () => { const A = G.area, f = A.onEvent; if (!A.watched) { A.watched = true; A.onEvent = (n, a) => { T.events.push(n); return f?.(n, a); }; } };
    /** Walks to a point with the autopilot. Returns metres walked, or -1 when stuck. */
    T.walk = async (x, z, r = 1.5, stop) => {
      const area = G.area.id; let len = 0, stuck = 0; T.used = false;
      DBG.goal = { x, z, r };
      for (let i = 0; i < 400 && G.area.id === area && T.dist(x, z) >= r && stuck < 4; i++) {
        const px = G.player.x, pz = G.player.z, res = await DBG.auto(0.5);
        if (G.area.id === area) len += T.dist(px, pz);
        stuck = res === 'stuck' ? stuck + 1 : 0;
        await T.settle();
        if (stop && res === 'busy') { T.used = true; break; }
      }
      DBG.goal = null;
      return T.used || G.area.id !== area || T.dist(x, z) < r + 0.5 ? Math.round(len) : -1;
    };
    /** Steers straight through a portal. */
    T.cross = async (link) => {
      const area = G.area.id, p = G.campaign.AREAS[area].portals[link];
      await DBG.load(p.to);
      await T.walk(p.spawn.x, p.spawn.z, 1);
      for (let i = 0; i < 100 && G.area.id === area && !G.busy; i++) {
        const dx = p.x - G.player.x, dz = p.z - G.player.z, d = Math.hypot(dx, dz) || 1;
        G.steer = d > 0.3 ? { x: dx / d, z: dz / d } : { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) };
        await DBG.adv(0.05);
      }
      G.steer = null; await T.settle(); await DBG.adv(0.3); await T.settle();
      return G.area.id === p.to;
    };
    T.use = async (id, r = 2.2) => {
      const n = T.npc(id); if (!n) { T.ok(false, `${id} present`); return false; }
      const len = await T.walk(n.x, n.z, r, true);
      if (len < 0) { T.ok(false, `walk to ${id} (stuck at ${G.player.x.toFixed(1)},${G.player.z.toFixed(1)})`); return false; }
      if (!T.used) DBG.talk(id);
      await DBG.adv(0.1); await T.settle(); await DBG.adv(0.2);
      return len;
    };
    T.takes = async (id, item, n) => {
      const before = G.S.bag[item] || 0; await T.use(id);
      T.ok((G.S.bag[item] || 0) === before + n && G.S.flags[id], `${id} gives ${n} ${item}`);
    };
  });
  let bad = 0;
  const part = async (fn) => {
    const out = await ev(async (src) => { window.T.out = []; try { await (0, eval)(`(${src})`)(window.T, DBG.G); } catch (e) { window.T.out.push('FAIL ' + (e.stack || e)); } return window.T.out; }, fn.toString());
    console.log(out.join('\n')); bad += out.filter((l) => l.startsWith('FAIL')).length;
  };

  await part(async (T, G) => {
    // an old save standing where Zapdos used to be
    await T.stage('silph', { area: 'k_route9', x: 108, z: -35 });
    const A = G.area, D = G.campaign.AREAS.k_route9, door = D.portals.powerplant;
    T.ok(A.id === 'k_route9' && A.inside(G.player.x, G.player.z), 'old save on the former dais loads in the yard');
    let n = 0, lost = 0;
    for (let x = 91; x < 128; x += 3) for (let z = -41; z < 16; z += 3) {
      if (!A.inside(x, z) || A.blocked(x, z, 0.5)) continue;
      n++; if (Math.hypot(x - door.spawn.x, z - door.spawn.z) > 3 && !DBG.findPath(A, { x, z }, door.spawn).length) lost++;
    }
    T.ok(n > 150 && !lost, `${n} yard spots reach the door (${lost} cut off)`);
    T.ok(!D.zoneList.find((z) => z.id === 'lav_plant').enc && !G.campaign.encAt(A), 'no wild encounters left in the yard');
    T.ok(!['lav_zapdos', 'lav_raichu', 'lav_voltorb1', 'lav_electrode'].some(T.npc), 'yard encounters moved inside');
    DBG.place('k_route9', 94, 4, Math.PI / 2); await DBG.adv(0.3);
    T.ok(await T.cross('powerplant'), 'walked from the yard gate into the Power Plant');
  });

  await part(async (T, G) => {
    const D = G.campaign.AREAS.powerplant, U = G.area.plantFx;
    T.watch();
    const old = ['magnemite', 'voltorb', 'pikachu', 'magneton', 'grimer', 'electrode', 'raichu'];
    T.ok(D.zoneList.every((z) => old.every((s) => z.enc.some((e) => e[0] === s))), 'every old species appears inside');
    T.ok(!G.campaign.encAt(G.area), 'lobby is free of encounters');
    T.ok(U.uCharge.value === 1, 'plant is charged while Zapdos is here');
    const before = G.S.bag.hyperpotion || 0;
    await T.use('lav_fl_p_item1'); T.ok((G.S.bag.hyperpotion || 0) === before + 3, 'picked up a real item');
    T.ok(!!G.campaign.encAt(G.area), 'turbine hall has wild encounters');
    await T.use('lav_voltorb1'); T.ok(G.S.flags.lav_voltorb1 && !T.npc('lav_voltorb1'), 'beat a disguised Voltorb');
    await T.use('lav_fl_p_electrode2'); T.ok(G.S.flags.lav_fl_p_electrode2, 'beat a new disguised Electrode');
    await T.use('lav_fl_p_item5'); T.ok(G.S.flags.lav_fl_p_item5, 'reached the reward in the reserved vault');
    await T.use('lav_raichu', 2.6); T.ok(G.S.flags.lav_raichu, 'beat the Raichu');
  });

  await part(async (T, G) => {
    const U = G.area.plantFx, D = G.campaign.AREAS.powerplant;
    DBG.place('powerplant', D.start.x, D.start.z, D.yaw); await DBG.adv(0.3);
    const z = T.npc('lav_zapdos'), len = await T.walk(z.x, z.z, 4);
    T.ok(len > 150, `walked ${len} m from the entrance to Zapdos`);
    DBG.heal(); DBG.talk('lav_zapdos'); await DBG.adv(0.1); await T.settle(); await DBG.adv(0.3);
    T.ok(T.events.includes('zapdos') && T.events.includes('zapdos_gone'), 'Zapdos events fired: ' + T.events.join(','));
    T.ok(!T.npc('lav_zapdos') && !G.S.flags.lav_zapdos, 'knocked-out Zapdos is gone for this visit');
    T.ok(U.uCharge.value < 1, 'the plant calms when Zapdos leaves');
    await T.takes('lav_fl_p_item6', 'hyperpotion', 2);
    await T.use('lav_fl_p_lift', 2.6);
    T.ok(G.area.id === 'powerplant' && T.dist(D.start.x, D.start.z) < 10, 'service lift returns to the lobby');
    T.ok(!T.npc('lav_zapdos'), 'the lift does not bring Zapdos back');
    T.ok(await T.cross('powerplant'), 'left the Power Plant for the yard');
    T.ok(await T.cross('powerplant'), 'came back in');
    for (let i = 0; i < 50 && !T.npc('lav_zapdos'); i++) { await DBG.adv(0.1); await new Promise((q) => setTimeout(q, 20)); }
    T.ok(!!T.npc('lav_zapdos') && G.area.plantFx.uCharge.value === 1, 'Zapdos is back on the next visit');
    // a catch sets the flag and calms the plant for good
    const fight = G.fight; G.fight = async () => 'caught';
    DBG.tp(22, -42); DBG.talk('lav_zapdos'); await DBG.adv(0.1); await T.settle(); G.fight = fight;
    T.ok(G.S.flags.lav_zapdos && !T.npc('lav_zapdos'), 'catching Zapdos sets lav_zapdos');
    DBG.place('powerplant', 22, -40, Math.PI); await DBG.adv(0.3);
    T.ok(G.area.plantFx.uCharge.value === 0 && !T.npc('lav_zapdos'), 'plant stays calm once Zapdos is caught');
  });

  await part(async (T, G) => {
    const { tunnelLight } = await import('/src/campaign/chapters/lavender/layout/flags.js');
    const D = G.campaign.AREAS.rocktunnel_b1, p = D.portals.tunnel_s;
    await T.stage('ghost', { area: 'k_lavender' });
    delete G.S.bag.hm_flash; delete G.S.flags.lav_asked; delete G.S.flags.lav_lantern;
    await DBG.load('rocktunnel_b1');
    // the autopilot always takes Flash, so answer the offer by hand to borrow a lantern
    DBG.warp('rocktunnel_b1', p.spawn.x, p.spawn.z, p.yaw); await T.settle(); await DBG.adv(0.5); await T.settle();
    T.ok(G.S.flags.lav_asked && G.S.bag.hm_flash && tunnelLight() === 'flash', 'arriving from Lavender offers a light');
    delete G.S.bag.hm_flash; T.watch();
    G.autoDialog = false;
    DBG.talk('lav_fl_r_hiker');
    for (let i = 0; i < 200 && G.busy; i++) {
      const b = [...document.querySelectorAll('.choice button')].find((q) => /lantern/i.test(q.textContent));
      if (b) b.click(); else { DBG.topUI()?.advance?.(); DBG.press('Enter'); }
      await DBG.adv(0.1);
    }
    G.autoDialog = true; await T.settle();
    T.ok(G.S.flags.lav_lantern && tunnelLight() === 'lantern' && T.events.includes('light'), 'borrowed a lantern from the B1F hiker');
    await T.use('lav_fl_r_hiker');
    T.ok(G.S.bag.hm_flash && tunnelLight() === 'flash', 'the B1F hiker hands over Flash');
    await T.takes('lav_fl_r_supply', 'superpotion', 2);
    await T.use('lav_fl_r_cache'); T.ok(G.S.flags.lav_fl_r_cache, 'reached the reward in the reserved passage');
    await T.use('lav_fl_r_t1'); T.ok(G.S.flags.t_lav_fl_r_t1, 'beat the B1F trainer');
    T.ok(await T.cross('tunnel_down1'), 'climbed to 1F');
    T.ok(await T.cross('tunnel_down1'), 'went back down to B1F');
    T.ok(await T.cross('tunnel_s'), 'left for Lavender Town');
    T.ok(!G.errors?.length, 'no errors ' + JSON.stringify(G.errors || []).slice(0, 300));
  });
  console.log(bad ? `FAIL ${bad}` : 'PASS');
  if (bad) process.exitCode = 1;
};
