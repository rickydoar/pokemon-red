import { shortcut } from '../../../../dungeons/kit.js';
import { addCoins, keyItem } from '../../story/util.js';
import { LEVELS, FL } from './layout.js';

// Added floors of the Rocket Hideout. Pure data and story, usable in Node.
export { areas } from './layout.js';

export function story(api) {
  const { say, flag } = api;
  const live = () => !flag('scope');
  const grunt = (area, id, at, team, pre, post, o = {}) => api.grunt(area, id, at, team, pre, post, { when: live, turn: false, sight: 5.5, ...o, then: async () => { addCoins(api, 25); } });
  const B2 = 'hideout_b2', B3 = 'hideout_b3', A2 = LEVELS[B2].at, A3 = LEVELS[B3].at;

  // ---------- B2F ----------
  api.once(B2, FL.seen2, [-6, 20], 5, () => say('', 'Conveyor belts rattle somewhere beyond the crates. The Boss must be further down still.', 'A shipping manifest lies on the west side of the dock.'), live);
  grunt(B2, 'cel_fl_g1', A2.grunt, [['grimer', 25], ['meowth', 26]], 'Hey! I just finished sorting these! …Okay, I was napping. Same thing!', 'Back to the "returns" pile for me.');
  api.spot(B2, 'cel_fl_manifest', 'Read shipping manifest', A2.manifest, () => say('', 'SHIPPING MANIFEST: 400 Poké Balls (borrowed), 60 crates of prize coins, one crate marked "DO NOT SHAKE".', 'Scribbled underneath: "Freight to B3F goes north from the first pad, then takes the lower of the two east arrows. The east arrow on the first pad only goes to the reject pile."'));
  api.spot(B2, 'cel_fl_memo2', 'Read memo', A2.memo, () => say('', 'MEMO: The lift from B1F stops here. Take the stairs to B3F and use the Boss\'s private lift from there. Complaints about the stairs go in the shredder.'));
  api.spot(B2, FL.coins, 'Pick up coins', A2.coins, async () => {
    api.mark(FL.coins);
    await say('', 'A sorting tray has overflowed behind the machines.');
    addCoins(api, 40);
    await say('', 'You found 40 prize coins! The Game Corner trades them for prizes.');
  }, { when: () => !flag(FL.coins), r: 2.4 });
  api.npc(B2, 'cel_fl_porter', 'Depot Porter', 'engineer', A2.porter, { talk: async () => {
    if (flag('scope')) return say('Depot Porter', 'Quiet at last. I\'m going to spend all week carrying these crates back to their owners.');
    if (!flag(FL.porter)) {
      await say('Depot Porter', 'Shh! I only haul the boxes. I thought this was a warehouse job until they handed me a black cap.', 'Take these before the quartermaster counts them. He never gets past twelve.');
      api.setFlag(FL.porter);
      return api.item('superpotion', 2);
    }
    await say('Depot Porter', 'The quartermaster keeps spare supplies in the storeroom on the next floor down. Help yourself before he counts those too.');
  } });

  // ---------- B3F ----------
  api.once(B3, FL.seen3, [0, 20], 5, () => say('', 'Radios chatter down the corridor. A sign points west to the supply room and east to an express lift. A briefing sheet is posted beside the corridor north.'), live);
  grunt(B3, 'cel_fl_g2', A3.grunt, [['voltorb', 26], ['golbat', 27]], 'I heard you coming on every channel! …Mostly static, but still!', 'Signal lost…', { look: 'rocket2' });
  api.spot(B3, 'cel_fl_roster', 'Read duty roster', A3.roster, () => say('', 'DUTY ROSTER: "Night shift guards the supply room." Every name has been crossed out and replaced with "whoever is awake".'), { r: 2.8 });
  api.talker(B3, 'cel_fl_clerk', 'Off-duty Grunt', 'rocket2', A3.clerk, () => (flag('scope')
    ? ['Everyone else ran. Somebody has to lock up the supply room.', 'I think I\'ll apply at a real warehouse.']
    : ['Relax, I\'m off the clock. Whatever\'s lying around in here, I never saw it.', 'The express lift across the landing runs straight up to B1F, if you need to get out fast.', 'Going down? The route across the spinner floor is on the briefing sheet by the north corridor.']));
  shortcut(api, B3, 'cel_fl_lift', A3.express, 'hideout1', {
    label: 'Ride express lift to B1F', r: 2.8,
    ask: 'An express lift marked "UP ONLY". Ride it back to B1F?',
  });
  api.spot(B3, 'cel_fl_briefing', 'Read briefing', A3.briefing, () => say('', 'BRIEFING: To reach the Boss\'s lift, ride east from the first pad, then take the west arrow in the lower left corner of the next pad. The red arrows always bring you home.'));
  api.spot(B3, 'cel_fl_radio', 'Listen to the radio', A3.radio, () => say('', flag('scope') ? 'Only static now. One headset is still warm.' : ['"…Team Rocket to all units. Some kid is loose in the hideout…"', '"…Repeat, do NOT tell the Boss. He hates surprises."']));
  api.spot(B3, 'cel_fl_memo3', 'Read memo', A3.memo, () => say('', 'NOTICE: This lift serves B4F only. Straighten your cap before you step out. The Boss notices.'));

  for (const a of [B2, B3]) api.onEnter(a, () => (flag('scope') && !api.count('silphscope') ? () => keyItem(api, 'silphscope') : null));
}
