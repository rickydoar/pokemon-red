import { shortcut, mend } from '../../../../dungeons/kit.js';
import { stage, mon } from '../../story/kit.js';
import { has } from '../../shared.js';
import { VR1, VR2, VR3 } from './layout.js';
import { legendCaught } from '../../../../legends/index.js';

export { areas } from './layout.js';

// Added floors of Victory Road. Pure data and story, usable in Node.
// Moltres, Cass and Idris moved up here but are still declared in story/victory.js (see moved.js).

/** Set on first reaching 3F. Opens the builders' hoist between 3F and 1F. */
export const HOIST = 'lg_fl_hoist';

export function story(api) {
  const { say, flag } = api, K = stage(api);
  const A = VR2.id, B = VR3.id, P = VR2.spots, Q = VR3.spots;
  const o = { biome: 'cave', sight: 5.5, turn: false };

  // ---------- 2F ----------
  api.talker(A, 'lg_fl_watcher', 'Birdwatcher Lune', 'birdkeeper', P.watcher, () => (flag('lg_moltres')
    ? [legendCaught('moltres') ? 'The tunnel to the west has gone quiet. You caught it, didn\'t you?' : 'The tunnel to the west has gone quiet. It\'s flown off for good, hasn\'t it?', 'I waited eleven years with my binoculars. Worth it? …Ask me tomorrow.']
    : ['Shh! Do you hear that crackling? It comes from the tunnel to the west.', 'Something enormous roosts at the end of it. I only came to look. My knees agree with that plan.']));
  api.spot(A, 'lg_fl_cairn', 'Read the marker', P.cairn, () => say('',
    'A builders\' marker, blackened with soot: "Second floor. The stair up lies north, through the trial hall. The old kilns lie east. Do not follow the warm wind west."',
    'Someone has scratched underneath: "I followed it. I do not recommend it."'));
  K.trainer(A, 'lg_fl_v1', 'Black Belt Daichi', 'blackbelt', P.t1, [mon('primeape', 46), mon('machoke', 47)],
    'I train beside the kiln to temper my spirit. Hiyah!', 'My spirit needs more tempering.', 'The heat in here is nothing next to the roost out west. Even my Machoke refused to go.', o);

  // ---------- 3F ----------
  api.spot(B, 'lg_fl_spring', 'Inspect the fountain', Q.spring, () => say('',
    'Snowmelt trickles into an old carved fountain. Coins glint at the bottom, tossed in by challengers hoping for luck.'), { r: 3.4 });
  api.talker(B, 'lg_fl_keeper', 'Hoist Keeper Tobin', 'hiker2', Q.keeper, [
    'Top floor! Smell that? Fresh air. Follow the paved road north through the last hall and you\'re on the plateau.',
    'If you need to head back down, the builders\' hoist beside the stair drops straight to the first floor. It\'ll carry you up again too.',
    'Running low on supplies? Someone left a stash by the old fountain, off to the west just up the path.',
  ]);
  K.trainer(B, 'lg_fl_v2', 'Ace Trainer Vesper', 'acetrainer2', Q.t1, [mon('nidoking', 47), mon('starmie', 48)],
    'One floor from the top and you still take detours? I like that. Battle me!', 'Okay. I like it slightly less now.', 'I\'ve been pacing this ledge for a week, working up the nerve. Go on ahead of me.', o);
  api.spot(B, 'lg_fl_window', 'Look outside', Q.lookout, () => say('',
    'Through a split in the rock you see a sea of clouds, and far below, the winding road you climbed.',
    'A cool wind tugs at your cap. The summit can\'t be far.'));

  // ---------- the hoist between 3F and 1F ----------
  mend(api, 'victoryroad', (f, bag, id) => {
    if (f[HOIST]) return false;
    if (id === B || f.lg_summit || f.lg_entered || f.lorelei || f.t_lg_v6 || f.champion) { f[HOIST] = 1; return true; }
    return false;
  });
  shortcut(api, B, 'lg_fl_hoist_down', Q.hoist, 'victoryroad', {
    label: 'Ride the hoist down', ask: 'Ride the builders\' hoist down to 1F?', r: 3.2,
  });
  shortcut(api, 'victoryroad', 'lg_fl_hoist_up', VR1.hoist, B, {
    label: 'Ride the hoist up', ask: 'Ride the builders\' hoist up to 3F?', r: 3.2,
    needs: () => has(HOIST) && has('lg_vr2'),
    shut: 'An old builders\' hoist rises into the dark. Its brake is locked from somewhere far above.',
  });

  // ---------- what Moltres left behind on 1F ----------
  api.spot('victoryroad', 'lg_fl_oldnest', 'Inspect the empty nest', VR1.nest, () => say('', flag('lg_moltres')
    ? 'An abandoned nest of charred branches. A few bright feathers still glow among the ashes.'
    : ['An abandoned nest of charred branches. The ashes are still warm.', 'A trail of glowing feathers leads up toward a crack in the ceiling. Whatever nested here has flown to a higher floor.']), { r: 3.4 });
}
