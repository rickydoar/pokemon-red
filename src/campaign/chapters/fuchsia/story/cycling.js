import D from '../layout/cycling.js';
import { shapeSet } from '../../../geo.js';
import { F, flag, has } from '../common.js';

const A = 'k_cycling', at = D.at;

const ROAD = shapeSet([{ path: D.plan.ROAD, w: 9 }], 4);
/** True on the downhill stretch of Cycling Road. */
export const riding = (x, z) => z > -92 && z < 96 && ROAD.d(x, z) < 0;

let was = false;
D.tick = (api, dt, area) => {
  const P = api.G.player, on = riding(P.x, P.z);
  // faster going downhill than climbing back
  const want = on ? (P.vz > -1 ? 1.7 : 1.35) : 1;
  area.camp.speed += (want - area.camp.speed) * Math.min(1, dt * 3);
  if (on !== was) { was = on; api.event('ride', on); if (on && !flag('fuch_rode')) { api.setFlag('fuch_rode'); api.toast('Downhill! You pick up speed on Cycling Road.'); } }
};

export function story(api) {
  const { say } = api;
  const T = (id, ...a) => api.trainer(A, id, ...a);
  const sign = (id, title, text) => api.sign(A, 'fuch_' + id, at[id], title, text, at[id][2]);
  api.onEnter(A, () => { was = false; });

  sign('sign16', 'ROUTE 16', 'East to Celadon City. West to Cycling Road.');
  sign('sign17', 'CYCLING ROAD', 'Steep descent ahead. Riders keep right. Bikers keep wherever they like.');
  sign('sign18', 'ROUTE 18', 'East to Fuchsia City.');

  api.talker(A, 'fuch_local16', 'Stroller June', 'lass4', at.local, () => [
    flag(F.laxW) ? 'The road is open again. I almost miss the snoring.' : has('pokeflute') ? 'Is that Mr. Fuji\'s flute? Finally, someone can shift that Snorlax!' : 'A Snorlax is blocking the way to Cycling Road. They say only a certain flute from Lavender Town can wake it.',
    'See that little tree to the north? A girl who raises birds lives somewhere behind it.',
  ]);
  api.talker(A, 'fuch_bikes', 'Road Marshal Kip', 'cyclist', at.bikes, ['Welcome to Cycling Road! It runs downhill all the way to Route 18.', 'Once you hit the slope you will fly. Watch out for the biker gang.']);

  const B = { turn: false, sight: 7 };
  T('fuch_c1', 'Biker Rocco', 'biker', at.biker1, [['grimer', 29], ['koffing', 30], ['machop', 30]],
    'Nice pace. Shame about the toll.', 'My chain snapped!', 'Keep rolling, speedster.', B);
  T('fuch_c2', 'Cue Ball Moose', 'blackbelt', at.biker2, [['mankey', 30], ['machoke', 31]],
    'I do not brake for anybody!', 'Okay. I brake for you.', 'The overlook has the best view. Do not tell the guys I said that.', B);
  T('fuch_c3', 'Biker Vex', 'biker2', at.biker3, [['koffing', 31], ['voltorb', 31], ['weezing', 32]],
    'This hill belongs to the Poison Gear gang!', 'Totalled!', 'Go on. The others will hear about this.', { ...B, must: 9, heal: 1 });
  T('fuch_c4', 'Biker Slash', 'biker', at.biker4, [['primeape', 32], ['muk', 32]],
    'Last stretch. Let us see what you have got!', 'Road rash!', 'You ride all right for a pedestrian.', B);
  T('fuch_c5', 'Bird Keeper Wil', 'birdkeeper', at.bird, [['fearow', 32], ['pidgeotto', 31], ['farfetchd', 32]],
    'Wheels are fine. Wings are better.', 'Grounded!', 'Fuchsia is straight ahead.', { must: 10, heal: 1 });

  api.npc(A, 'fuch_mech', 'Mechanic Dot', 'engineer2', at.mechanic, { talk: async () => {
    await say('Mechanic Dot', 'Overheated? Pull in. I fix bikes, but I can patch up a team too.');
    api.heal(); await say('', 'Your team feels refreshed!');
  } });
  api.talker(A, 'fuch_rest18', 'Hiker Oakes', 'hiker3', at.rest, 'Walked up Cycling Road once. Once.');
}
