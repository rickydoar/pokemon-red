import { F } from '../../layout/flags.js';
import { has } from '../../story/common.js';
import { INSIDE, inside } from './layout.js';
import { legend } from '../../../../legends/index.js';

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

  legend(api, {
    area: A, id: 'zapdos', lv: 50, at: P.zapdos, moves: 'thunderbolt drillpeck thunderwave agility', biome: 'electric', opts: { music: 'boss' },
    wake: 'zapdos', calm: 'zapdos_gone', stir: () => { api.sfx('electric'); api.G.warpFlash('#fff2a0'); }, scale: 1.6, r: 4.5, solid: 1.2,
    intro: 'The air snaps and hums. Every hair on your arms stands on end.',
    farewell: {
      caught: 'The hum of the Power Plant fades to silence. The storm travels with you now.',
      beaten: 'Zapdos bursts apart into a bolt of lightning that races out through the cables. The Power Plant has gone dark for good.',
      fled: 'Thunder cracks behind you as you flee. Zapdos has ridden the current out of the plant, and it will not be coming back.',
      lost: 'People say a bolt of lightning shot out of the Power Plant and vanished over the sea. Zapdos has left its nest for good.',
    },
  });

  api.talker(A, 'lav_fl_p_engineer', 'Engineer Watt', 'engineer2', P.engineer, () => (has(F.zapdos)
    ? 'Quiet at last. I came back for my toolbox and stayed to listen to the silence.'
    : ['I only came back for my toolbox. Then I heard the turbines spinning on their own.', 'The noise comes from the storm chamber at the far end. Follow the glowing cables in the floor: through the turbine hall, the cable maze, the coil room and the pump gallery.', 'And if a Poké Ball on the floor hums at you, leave it be.']));
  spot(A, 'lav_fl_p_board', 'Read shift board', P.board, () => say('', '"Shift rota. Monday: turbines. Tuesday: coils. Wednesday: chase Magnemite off the magnets. Thursday onward: cancelled."'), { r: 2.8 });
  spot(A, 'lav_fl_p_log', 'Read log', P.log, () => say('', ['A maintenance log lies open. "Reserve cells moved to the east vault, off the cable maze."', '"Door jammed again. Next time bring someone strong, or at least a good light."']), { r: 2.8 });
  spot(A, 'lav_fl_p_gauge', 'Check gauge', P.gauge, () => say('', has(F.zapdos) ? 'The pressure gauge reads zero. Somewhere a pipe ticks as it cools.' : 'The needle trembles past the red line. The floor hums under your feet, louder toward the north.'), { r: 2.8 });

  // A one-way service lift back to the lobby.
  spot(A, 'lav_fl_p_lift', 'Ride service lift', P.lift, async () => {
    if (!await ask('', 'This service lift runs straight back to the entrance lobby. Ride it?')) return;
    await api.blink(...INSIDE.liftTo);
  }, { r: 3.2 });
  spot(A, 'lav_fl_p_liftdoor', 'Inspect lift', P.liftHome, () => say('', 'The service lift is locked from this side. Its panel reads "EXIT ONLY".'), { r: 2.6 });
}
