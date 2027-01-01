import { shortcut, mend } from '../../../../dungeons/kit.js';
import { SPOTS, HOIST, CHUTE } from './layout.js';
import { legendGone } from '../../../../legends/state.js';

// People and shortcut of the upper Seafoam Islands. Nothing here needs Strength.

const F1 = 'seafoam_1f', B1 = 'seafoam_b1', B2 = 'seafoam_b2', B3 = 'seafoam_b3';
// Progress that only a visit to B4F can leave behind.
const DEEP = ['b_cin_ice_1', 'b_cin_ice_w', 'b_cin_ice_e', 'cin_dammed', 'cin_articuno', 't_cin_i1', 't_cin_i2', 'x_cin_f_spur', 'x_cin_f_west', 'x_cin_f_grotto', 'xd_cin_grotto'];

export function story(api) {
  const { say, flag } = api;
  const look = (area, id, label, at, ...lines) => api.spot(area, id, label, at, () => say('', ...lines.map((l) => (typeof l === 'function' ? l() : l))), { r: 3.2 });
  const pet = (area, id, mon, at, line) => api.mon(area, id, mon, at, { talk: async () => { api.cry(api.DEX[mon].no); await say('', line); } });
  const fight = { biome: 'ice', sight: 5.5, turn: false, smart: 0.5 };

  // ---------- the survey hoist ----------
  mend(api, 'seafoam', (f, bag, id) => {
    if (f[HOIST] || (id !== 'seafoam' && !DEEP.some((k) => f[k]))) return false;
    f[HOIST] = 1; return true;
  });
  shortcut(api, F1, 'cin_fl_s_hoist_top', SPOTS[F1].hoist, B3, {
    label: 'Ride the hoist down', needs: HOIST, r: 3.4,
    shut: 'A survey hoist hangs over a deep shaft. The brake is locked, and a note on the winch reads: "Release from the bottom landing, B3F."',
    ask: 'Ride the survey hoist down to B3F?',
  });
  api.once(B3, HOIST, SPOTS[B3].hoistAt, 6, async () => {
    api.sfx('rock'); api.event('hoist');
    await say('', 'You knock the ice off the hoist brake and it springs free. The survey hoist now runs between B3F and 1F.');
  });
  const low = shortcut(api, B3, 'cin_fl_s_hoist_low', SPOTS[B3].hoist, F1, { label: 'Ride the hoist up', r: 3.4, ask: 'Ride the survey hoist up to 1F?' });
  const ride = low.talk;
  low.talk = async () => { if (!flag(HOIST)) api.mark(HOIST); await ride(); };

  // ---------- 1F ----------
  const a = SPOTS[F1];
  api.talker(F1, 'cin_fl_s_guide', 'Surveyor Maren', 'researcher', a.guide, () => [
    'Welcome to the Seafoam Islands! Four floors of ice lie under this one, and each is colder than the last.',
    'Either path around the tide pool leads to the stairs down, at the far end of this grotto.',
    api.held('hm_strength') ? 'You know Strength? Good. The boulders at the very bottom have kept most of my team out for years.'
      : 'Have a look around. You can go quite far without Strength, but the boulders in the deepest cave won\'t budge without it.',
    flag(HOIST) ? 'I heard the old hoist running again. That was you, wasn\'t it? Thank you!' : 'My colleague Hilde has a camp on B2F. Pack plenty of medicine before you go down. It\'s a long way to the bottom.',
  ]);
  pet(F1, 'cin_fl_s_seel', 'seel', a.seel, 'Seel claps its flippers at you, then flops onto its back to show off how well it floats on solid ground.');
  look(F1, 'cin_fl_s_boat', 'Inspect the rowboat', a.boat, 'A rowboat frozen fast in the ice. Someone carved five tally marks into the oar, one for each floor.');
  look(F1, 'cin_fl_s_tide', 'Read the tide marks', a.tide, 'Notches climb the post, each dated. The highest one is well above your head. Best not to linger.');

  // ---------- B1F ----------
  const b = SPOTS[B1];
  for (const run of [CHUTE.path, [...CHUTE.path].reverse()]) {
    const [x, z] = run[1];
    api.trigger(B1, (q) => Math.hypot(q.x - x, q.z - z) < CHUTE.r && (async () => {
      const P = api.G.player; if (!P) return;
      api.sfx('whoosh');
      for (const [tx, tz] of run.slice(2)) {
        const x0 = P.x, z0 = P.z; P.yaw = Math.atan2(tx - x0, tz - z0);
        await api.anim(Math.hypot(tx - x0, tz - z0) / 13, (k) => { P.x = x0 + (tx - x0) * k; P.z = z0 + (tz - z0) * k; }, api.ease.lin);
      }
    }));
  }
  api.talker(B1, 'cin_fl_s_listener', 'Hiker Oddvar', 'hiker2', b.listener, [
    'Shh. Hear that? When the wind comes through, the icicles sing.',
    'If you\'re headed down, keep to the main tunnel past the great spire. The stairs are at its far end.',
    'The slick run north of the bend will whisk you straight across, and back again if you like. And somewhere west of here the singing gets louder…',
  ]);
  api.trainer(B1, 'cin_fl_s_t1', 'Skater Liv', 'beauty2', b.trainer, [['seel', 39], ['golduck', 40]],
    'This rink is the smoothest ice in Kanto. Care to cut a figure eight with me?', 'Wiped out on my own rink!', 'Try the slick run past the chandeliers. It\'s the best slide on the islands.', fight);
  look(B1, 'cin_fl_s_chime', 'Tap the great icicle', b.chime, () => (legendGone('articuno') ? 'You tap the icicle. A clear note rolls around the hollow and fades into silence.' : 'You tap the icicle. A clear note rolls around the hollow, and for a moment something far below seems to answer.'));

  // ---------- B2F ----------
  const c = SPOTS[B2];
  api.talker(B2, 'cin_fl_s_hilde', 'Surveyor Hilde', 'camper3', c.hilde, () => [
    'Halfway down. This is where my team sorts ice cores and argues about whose turn it is to fetch firewood.',
    flag('x_cin_fl_s_f9') ? 'Make those supplies last. Nobody down here can patch up a team for you.' : 'We packed more supplies than we can carry. Help yourself to the spares by the fire. Nobody down here can patch up a team for you.',
  ]);
  api.talker(B2, 'cin_fl_s_mason', 'Stonemason Bram', 'mason', c.mason, () => [
    'See those grooves in the floor ahead? Boulders have been rolled across this shelf for longer than anyone remembers.',
    'Cross the shelf and take the narrow passage on its far side to reach B3F.',
    api.held('hm_strength') ? 'The way through is clear today. Enjoy it while it lasts.' : 'The way through is clear for now. If you want to shift stones like these yourself, ask the Safari warden in Fuchsia.',
  ]);
  look(B2, 'cin_fl_s_pit', 'Peer into the pit', c.pit, 'A boulder sits wedged in the bottom of the pit. Far beneath it, water gurgles through the rock.');
  look(B2, 'cin_fl_s_log', 'Read the survey log', c.log, '"B2F. Counted forty boulders. Counted again and got forty-one. We have stopped counting."');

  // ---------- B3F ----------
  const d = SPOTS[B3];
  api.talker(B3, 'cin_fl_s_angler', 'Angler Fenn', 'angler', d.angler, [
    'All this water drains down to B4F, where it turns into a real torrent. Here it\'s slow enough to freeze over.',
    'I drilled a hole to fish through. It froze shut before I could bait the hook.',
    'The way to B4F crosses the ice bridge and goes on through the chamber beyond.',
  ]);
  api.trainer(B3, 'cin_fl_s_t2', 'Ace Trainer Kestrel', 'cooltrainer', d.trainer, [['cloyster', 41], ['slowbro', 42]],
    'Made it this deep? Then you\'re worth thawing out for.', 'Cold hands, colder judgment. Well played.', 'There\'s an old hoist somewhere past the narrow passage. I never got around to fixing it.', fight);
  pet(B3, 'cin_fl_s_slowpoke', 'slowpoke', d.slowpoke, 'Slowpoke is staring at a fish frozen in the ice. It has been waiting patiently for the fish to move.');
  look(B3, 'cin_fl_s_gauge', 'Check the gauge', d.gauge, () => (flag('cin_dammed') ? 'The needle rests at "calm". The water below has stopped rushing.' : 'The needle trembles near "flood". Somewhere below, a torrent is running wild.'));
}
