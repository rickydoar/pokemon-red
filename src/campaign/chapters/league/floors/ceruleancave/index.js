import { shortcut, mend } from '../../../../dungeons/kit.js';
import { stage, mon } from '../../story/kit.js';
import { CC1, CC2, CCB1 } from './layout.js';

export { areas } from './layout.js';

// Added floors of Cerulean Cave. Pure data and story, usable in Node.

/** Set on first reaching B1F. Wakes the warp crystal that links it with 1F. */
export const GATE = 'lg_fl_ccgate';

export function story(api) {
  const { say, flag } = api, K = stage(api);
  const A = CC1.id, B = CC2.id, P = CC1.spots, Q = CC2.spots;
  const o = { biome: 'cave', sight: 5.5, turn: false, smart: 0.7 };

  // ---------- 1F ----------
  api.talker(A, 'lg_fl_ccaide', 'Aide Pellam', 'aide', P.aide, () => (flag('lg_mewtwo')
    ? ['Every needle on my instruments is pointing straight up again. I had forgotten they could do that.', 'Dr. Imre will want a full report. I\'ll let you write the exciting part.']
    : ['Champion! Dr. Imre went on ahead to the lowest floor. I\'m minding the entrance. Bravely.',
      'The way down starts by going up. Climb to the lake on the second floor, cross it, and you\'ll find the stair to the depths.',
      'Follow the faint glow in the floor when the tunnels split. And that tall crystal over there hums in tune with one far below.']));
  api.spot(A, 'lg_fl_ccjournal', 'Read journal', P.journal, () => say('',
    'A survey journal, swollen with damp.',
    '"Day 9. The crystals grew three centimetres overnight, all leaning toward the depths. The team voted to turn back. I voted twice."'));
  K.trainer(A, 'lg_fl_c1', 'Veteran Mara', 'acetrainer', P.t1, [mon('exeggutor', 56), mon('kangaskhan', 57)],
    'A Champion, this far from the podium? Let\'s see if the crown still fits.', 'It fits. Annoyingly well.', 'I come here to train where nobody asks for autographs. You\'ll understand soon enough.', o);

  // ---------- 2F ----------
  api.spot(B, 'lg_fl_ccwell', 'Look into the well', Q.well, () => say('',
    'The water in the crystal basin is perfectly still. Your reflection seems to blink a moment after you do.'), { r: 3.4 });
  api.talker(B, 'lg_fl_ccangler', 'Angler Corwin', 'angler', Q.angler, [
    'The water is low today. You can wade straight across the middle.',
    'It rises and falls with no tide I can chart. One of these days you\'ll need a good swimmer to get over.',
  ]);
  api.spot(B, 'lg_fl_ccgauge', 'Read the gauge', Q.gauge, () => say('',
    'A depth gauge left by the survey team. The marks climb far above the present waterline.',
    'A note is tied to it: "When the lake is high, only Surf will carry you across."'));
  K.trainer(B, 'lg_fl_c2', 'Psychic Ione', 'psychic', Q.t1, [mon('jynx', 58), mon('slowbro', 59)],
    'I heard your thoughts from the far shore. They were very loud.', 'Now mine are the loud ones.', 'Past this lake the stair goes down, and down, and down. I stop listening here.', o);

  // ---------- warp crystals between B1F and 1F ----------
  mend(api, 'ceruleancave', (f, bag, id) => {
    if (f[GATE]) return false;
    if (id === 'ceruleancave' || f.lg_imre || f.lg_mewtwo || f.lg_mewtwo_met || f.t_lg_c1 || f.t_lg_c2 || f.xd_lg_ccsanctum || f.xd_lg_ccsecret || f.x_lg_f_cc1 || f.x_lg_f_cc2 || f.x_lg_f_cc3) { f[GATE] = 1; return true; }
    return false;
  });
  const warpGate = (area, id, at, to, ask, more) => shortcut(api, area, id, at, to, { label: 'Touch the warp crystal', ask, r: 3.2, ...more });
  warpGate('ceruleancave', 'lg_fl_ccgate_up', CCB1.gate, A, 'The crystal hums. Let it carry you back to 1F?');
  warpGate(A, 'lg_fl_ccgate_down', P.gate, 'ceruleancave', 'The crystal hums. Let it carry you down to B1F?', {
    needs: GATE, shut: 'A tall crystal hums faintly under your hand. Its twin, somewhere far below, is still asleep.',
  });
}
