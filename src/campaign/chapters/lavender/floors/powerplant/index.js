import { F } from '../../layout/flags.js';
import { has } from '../../story/common.js';
import { INSIDE, inside } from './layout.js';

// Inside the Power Plant. Pure data and story, usable in Node.
const A = 'powerplant';
export const areas = { [A]: inside };

export function story(api) {
  const { say, ask, spot } = api, P = INSIDE.spots;

  spot(A, 'lav_console', 'Inspect console', P.console, () => say('', has(F.zapdos)
    ? 'The dials rest at zero. For the first time in years, the plant is truly asleep.'
    : ['The main breaker is switched off and rusted solid, yet every dial is pinned at maximum.', 'The logbook\'s last entry reads: "Golden feathers in turbine three. I\'m going home."']), { r: 3 });

  // Voltorb and Electrode disguised as items
  const trap = (id, sp, lv, x, z) => api.npc(A, id, 'Item', null, [x, z], {
    prop: 'item', item: 'pokeball', r: 2.4, when: () => !has(id),
    talk: async () => {
      api.sfx('electric'); api.cry(api.DEX[sp].no);
      await say('', `That's no item! It's a ${api.DEX[sp].name}!`);
      const r = await api.wild(sp, lv, { biome: 'electric' });
      if (r === true || r === 'caught') api.mark(id);
    },
  });
  for (const t of INSIDE.traps) trap(...t);
  for (const [id, item, n, x, z] of INSIDE.items) api.pickup(A, id, [x, z], item, n);

  api.mon(A, 'lav_raichu', 'raichu', P.raichu, { when: () => !has('lav_raichu'), talk: async () => {
    api.cry(api.DEX.raichu.no);
    if (!await ask('', 'A Raichu is curled up on a warm cable, soaking in the current. Disturb it?')) return;
    const r = await api.wild('raichu', 42, { biome: 'electric' });
    if (r === true || r === 'caught') api.mark('lav_raichu');
  } });

  // A knocked-out Zapdos returns on a later visit.
  let away = false;
  api.onEnter(A, () => { if (away) { away = false; api.G.refreshNpcs(); } });
  api.mon(A, 'lav_zapdos', 'zapdos', P.zapdos, {
    scale: 1.6, r: 4.5, solid: 1.2, when: () => !has(F.zapdos) && !away,
    talk: async () => {
      api.event('zapdos'); api.sfx('electric'); api.G.warpFlash('#fff2a0'); api.cry(api.DEX.zapdos.no);
      await say('', 'The air snaps and hums. Every hair on your arms stands on end.');
      if (!await ask('', 'Zapdos spreads its crackling wings. Face the storm?')) return;
      const r = await api.wild('zapdos', 50, { biome: 'electric', opts: { music: 'boss' }, mon: { iv: 28, moves: ['thunderbolt', 'drillpeck', 'thunderwave', 'agility'] } });
      if (r === 'caught') { api.event('zapdos_gone'); api.mark(F.zapdos); await say('', 'The hum of the Power Plant fades to silence. The storm travels with you now.'); }
      else if (r === true) { away = true; api.event('zapdos_gone'); api.G.refreshNpcs(); await say('', 'Zapdos bursts into the sky in a flash of lightning. You have a feeling it will be back once you leave and return.'); }
    },
  });

  api.talker(A, 'lav_fl_p_engineer', 'Engineer Watt', 'engineer2', P.engineer, () => (has(F.zapdos)
    ? 'Quiet at last. I came back for my toolbox and stayed to listen to the silence.'
    : ['I only came back for my toolbox. Then I heard the turbines spinning on their own.', 'The noise comes from the storm chamber at the far end. Follow the glowing cables in the floor: through the turbine hall, the cable maze, the coil room and the pump gallery.', 'And if a Poké Ball on the floor hums at you, leave it be.']));
  spot(A, 'lav_fl_p_board', 'Read shift board', P.board, () => say('', '"Shift rota. Monday: turbines. Tuesday: coils. Wednesday: chase Magnemite off the magnets. Thursday onward: cancelled."'), { r: 2.8 });
  spot(A, 'lav_fl_p_log', 'Read log', P.log, () => say('', ['A maintenance log lies open. "Reserve cells moved to the east vault, off the cable maze."', '"Door jammed again. Next time bring someone strong, or at least a good light."']), { r: 2.8 });
  spot(A, 'lav_fl_p_gauge', 'Check gauge', P.gauge, () => say('', has(F.zapdos) ? 'The pressure gauge reads zero. Somewhere a pipe ticks as it cools.' : 'The needle trembles past the red line. The floor hums under your feet, louder toward the north.'), { r: 2.8 });

  // A one-way service lift back to the lobby. It moves within the area, so a driven-off Zapdos stays away.
  spot(A, 'lav_fl_p_lift', 'Ride service lift', P.lift, async () => {
    if (!await ask('', 'This service lift runs straight back to the entrance lobby. Ride it?')) return;
    await api.blink(...INSIDE.liftTo);
  }, { r: 3.2 });
  spot(A, 'lav_fl_p_liftdoor', 'Inspect lift', P.liftHome, () => say('', 'The service lift is locked from this side. Its panel reads "EXIT ONLY".'), { r: 2.6 });
}
