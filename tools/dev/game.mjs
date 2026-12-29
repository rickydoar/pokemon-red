// Helpers for scripts run against '?debug'.
// await enter(api, { area, x, z, party: [['pikachu', 20]] }) drops into a mid-game state with encounters off.
export async function enter({ eval: ev }, o = {}) {
  await ev(async (o) => {
    await DBG.adv(0.1); while (DBG.topUI()) DBG.popUI(DBG.topUI());
    const S = DBG.newState(); DBG.G.S = S; S.starter = 'squirtle';
    Object.assign(S.flags, { mom: 1, oakmet: 1, rival1: 1, parcel: 1, dex: 1, rival22: 1, brock: 1, fossil: 1, rival3: 1, misty: 1, t_nbr: 1, t_c2: 1, t_c3: 1, t_c4: 1, t_nb0: 1, t_nb1: 1, t_nb2: 1, t_nb3: 1, t_nb4: 1 }, o.flags || {});
    S.badges = ['boulder', 'cascade'];
    for (const [id, lv, moves] of o.party || [['squirtle', 20]]) DBG.addMon(DBG.makeMon(id, lv, { shiny: false, moves }));
    DBG.give('pokeball', 10); S.area = o.area || 'world'; S.pos = o.x !== undefined ? { x: o.x, z: o.z } : null; S.yaw = o.yaw || 0;
    DBG.G.noEnc = true; DBG.start(S);
    for (let i = 0; i < 100 && (DBG.G.mode !== 'play' || !DBG.G.area); i++) { await DBG.adv(0.1); await new Promise((r) => setTimeout(r, 20)); }
    await DBG.adv(1); DBG.G.npcs.forEach((n) => (n.sight = 0));
  }, o);
}
