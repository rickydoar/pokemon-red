import D from '../layout/gym.js';
import { F, flag, goal, side } from '../common.js';

const A = 'fuch_gym', at = D.at;

export const goals = { koga: () => goal(A, at.koga, 'Defeat Koga in the Fuchsia Gym', { side: side() }) };

/** Distance from a point to wall segment w. */
export function wallDist([ax, az, bx, bz], x, z) {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

let bumped = -1, cool = 0;
// Until the incense burns, the guide arrow points straight at Koga and bumps ripple the panes.
D.tick = (api, dt) => {
  const G = api.G, P = G.player;
  if (!api.auto && !flag(F.reveal) && !flag('koga') && G.path?.length) G.path.length = 0;
  cool -= dt;
  let hit = -1;
  D.plan.walls.forEach((w, i) => { if (wallDist(w, P.x, P.z) < 0.75) hit = i; });
  if (hit >= 0 && hit !== bumped && cool <= 0) { cool = 0.4; api.sfx('weak'); api.event('bump', { i: hit, x: P.x, z: P.z }); }
  bumped = hit;
};

export function story(api) {
  const { say } = api;
  api.talker(A, 'fuch_gymguide', 'Gym Guide', 'guide', at.guide, () => flag('koga')
    ? 'You saw right through Koga! Well, through his walls anyway.'
    : ['Hey there, champ in the making! See that empty floor? It is not empty.', 'Koga filled the hall with invisible walls. Feel your way along and watch for the shimmer when you bump one.', 'Rumor says an incense burner hides in a dead end to the northwest. Its smoke clings to the walls.', 'Koga favors Poison types. Psychic and Ground moves cut right through them. Bring a Full Heal or two!']);

  api.spot(A, 'fuch_incense', 'Light the incense', at.incense, async () => {
    if (flag(F.reveal)) return say('', 'Violet smoke curls through the hall, tracing every hidden wall.');
    api.sfx('fire'); api.mark(F.reveal); api.event('reveal');
    await say('', 'You light the incense. Violet smoke drifts through the hall and clings to the hidden walls!');
  }, { r: 2.6 });

  const T = (id, name, look, pos, team, pre, post, after, o = {}) => api.trainer(A, id, name, look, pos, team, pre, post, after, { turn: false, sight: 4.5, ...o });
  T('fuch_g1', 'Juggler Kaito', 'juggler', at.t1, [['drowzee', 32], ['koffing', 32], ['hypno', 33]],
    'I juggle five balls while blindfolded. You cannot even find a wall with your eyes open!', 'Dropped them. All five.', 'The trick is to stop looking and start feeling.');
  T('fuch_g2', 'Tamer Edgar', 'tamer', at.t2, [['arbok', 33], ['sandslash', 33]],
    'Lost? My Arbok knows every turn in here.', 'Cracked my whip at my own foot.', 'Go back west. Or do not. I am off duty now.');
  T('fuch_g3', 'Juggler Nate', 'juggler2', at.t3, [['venomoth', 33], ['golbat', 33], ['weezing', 34]],
    'So close to the master. A shame this is where you stop.', 'My rhythm is ruined!', 'Koga is just around the corner. Catch your breath first.', { must: 4.5, heal: 1 });

  api.leader({
    area: A, id: 'koga', name: 'Koga', at: at.koga, biome: 'dojo', badge: 'soul', tm: 'tm_sludgebomb', gift: [['fullheal', 3]], smart: 0.75,
    team: [['koffing', 35, ['sludgebomb', 'toxic', 'darkpulse', 'willowisp']], ['muk', 36, ['sludgebomb', 'poisonjab', 'shadowball', 'screech']], ['weezing', 38, ['sludgebomb', 'flamethrower', 'thunderbolt', 'toxic']]],
    intro: ['So. Footsteps where I expected silence.', 'A child dares to walk my unseen halls and stand before me?', 'I am Koga. Poison is an art passed down through generations of my clan.', 'Sleep, venom, confusion. Despair slowly, little challenger!'],
    win: ['Hmph. You have proven your worth.', 'A true shinobi admits defeat without excuse. Receive the Soul Badge.'],
    after: 'That disc holds Sludge Bomb. Teach it well, and remember that the quietest strike is often the last.',
    then: async () => { api.mark(F.reveal); api.event('reveal'); await say('Koga', flag('silph') ? 'Wear it with pride. Now go. Other trials still wait for you.' : 'Wear it with pride. Now go. I hear shadows are gathering over Saffron City.'); },
  });
}
