import { BADGES, DEX } from '../../../../data.js';
import { STEPS } from '../../../world.js';
import { ROUTE23 } from '../layout/route23.js';
import { stage, dist } from './kit.js';
import { rivalTeam } from './rival.js';
import { pennant, tam } from './quest.js';

const A = 'k_route23', P = ROUTE23.spots;
const badgeName = (id) => BADGES.find((b) => b[0] === id)?.[1] || id;
const FLAG = { boulder: 'brock', cascade: 'misty', ...Object.fromEntries(STEPS.filter((s) => s.badge).map((s) => [s.badge, s.flag])) };

const GUARDS = [
  ['Guard Holt', 'guard', 'Halt! This is the first checkpoint. Boulder and Cascade, if you please.', 'Stone and water, both genuine. The road gets steeper from here.'],
  ['Guard Ione', 'officer', 'Second checkpoint. Let\'s see some thunder and a little color.', 'Thunder and Rainbow. You\'ve been busy. Onward!'],
  ['Guard Bram', 'warden', 'Third checkpoint. Few trainers make it this far up the mountain.', 'Soul and Marsh. I can tell you earned these the hard way.'],
  ['Guard Sera', 'guard', 'The final checkpoint. Beyond me lies Victory Road, and no one passes on luck.', 'Volcano and Earth. All eight badges confirmed. The League awaits you, challenger!'],
];

export function install(api) {
  const { G, say, flag, mark } = api, K = stage(api);

  api.talker(A, 'lg_gatekeeper', 'Gatekeeper', 'officer', P.gatekeeper, () => (flag('champion')
    ? 'Welcome back, Champion! It\'s an honor to hold this gate for you.'
    : ['Welcome to Route 23. Four checkpoints stand between here and Victory Road, and each one inspects two of your badges.', 'A spiky-haired trainer stormed through an hour ago. Said he\'d wait for someone by the bridge.']));
  api.sign(A, 'lg_r23sign', P.sign, 'ROUTE 23', 'Route 23. North to Victory Road and Indigo Plateau.', P.sign[2]);

  // ---------- rival ambush ----------
  const ambush = async () => {
    if (flag('lg_rival23')) return;
    const n = api.live('lg_rival23');
    if (n && dist(G.player, [n.x, n.z]) > 3) { api.sfx('alert'); K.act(n, 'surprise'); await K.fx('ambush', null, 1.5); await K.approach('lg_rival23', 2.2, 7); }
    await say('{rival}', 'Took you long enough, {name}! I\'ve been skipping stones here for an hour.',
      `Remember when we fought ${flag('rival22') ? 'on Route 22' : "in Gramps's lab"} with our tiny starters? Look at us now. Eight badges each.`);
    K.act('lg_rival23', 'taunt');
    await say('{rival}', `Only one of us walks into that League as the favorite. ${DEX[api.rivalMon(2)].name} and I are going to settle which.`);
    if (await api.rival(rivalTeam(api, 49), { biome: 'meadow', tr: { smart: 0.65, soft: 0.78 } }) !== true) return;
    api.setFlag('lg_rival23');
    await say('{rival}', 'What?! I had that planned down to the last move!', '…Fine. That was a warm-up. I\'m going ahead to beat the Elite Four first. Try to keep up!');
    api.sfx('whoosh');
    const m = api.live('lg_rival23');
    if (m) await K.walk('lg_rival23', [[ROUTE23.bridge.x, ROUTE23.bridge.z1], [ROUTE23.bridge.x, ROUTE23.bridge.z0 + 6]], 9);
    mark('lg_rival23');
    api.heal(); api.toast('Your Pokémon caught their breath. Team healed!');
  };
  api.npc(A, 'lg_rival23', '{rival}', 'blue', P.rival, { trigger: 1, r: 3.2, when: () => !flag('lg_rival23'), talk: ambush });
  api.trigger(A, (q) => !flag('lg_rival23') && !flag('lg_check1') && q.z < P.rival[1] + 8 && ambush);

  // ---------- checkpoints ----------
  const holds = (b) => G.S.badges.includes(b) || flag(FLAG[b]);
  for (const c of ROUTE23.checks) {
    const [who, look, hail, pass] = GUARDS[c.i], id = 'lg_guard' + (c.i + 1), b = K.block(A, c.id);
    const inspect = async () => {
      if (flag(c.flag)) return say(who, pass);
      K.face(id); K.act(id, 'salute');
      await say(who, hail);
      const missing = c.badges.filter((q) => !holds(q));
      if (missing.length) return say(who, `You're missing the ${missing.map(badgeName).join(' and the ')}. Come back when you have earned ${missing.length > 1 ? 'them' : 'it'}.`);
      api.sfx('level'); G.warpFlash(BADGES.find((q) => q[0] === c.badges[0])[2]);
      await say('', `You hold up the ${c.badges.map(badgeName).join(' and the ')}.`);
      api.sfx('door');
      await K.fx('check', c.i, 3);
      await K.open(b, c.flag);
      await say(who, pass);
    };
    b.use = async () => { await inspect(); return false; };
    api.npc(A, id, who, look, c.guard, { r: 3.2, talk: inspect });
    // greet challengers who walk up to the barrier
    api.trigger(A, (q) => !flag(c.flag) && q.z < c.at[1] + 6 && q.z > c.at[1] && Math.abs(q.x - c.at[0]) < 4 && c.badges.every(holds) && inspect);
  }

  // ---------- trainers ----------
  const o = { biome: 'rock' };
  K.trainer(A, 'lg_r1', 'Ace Trainer Mira', 'acetrainer2', P.t1, [['ninetales', 45], ['vileplume', 45], ['starmie', 46]],
    'Eight badges? Cute. I polish mine every morning.', 'Scuffed. Completely scuffed.', 'I come up here every spring. One of these years I\'ll reach the top.', o);
  K.trainer(A, 'lg_r2', 'Bird Keeper Rook', 'birdkeeper', P.t2, [['fearow', 45], ['pidgeot', 46]],
    'The updrafts in this canyon are perfect. So is my aim!', 'Grounded!', 'They say a bird made of fire nests somewhere inside Victory Road.', { ...o, heal: 1 });
  K.trainer(A, 'lg_r3', 'Ace Trainer Silas', 'cooltrainer2', P.t3, [['jolteon', 46], ['exeggutor', 46], ['kangaskhan', 47]],
    'I\'ve studied every challenger this season. You\'re the interesting one.', 'My notes did not predict that.', 'Lorelei leads the Elite Four. Bring something Electric or Fighting.', o);
  K.trainer(A, 'lg_r4', 'Black Belt Goro', 'blackbelt2', P.t4, [['hitmonlee', 46], ['hitmonchan', 46], ['machamp', 47]],
    'I climbed this mountain carrying a boulder. You look lighter!', 'My training… was insufficient!', 'Inside the cave, push boulders onto the floor switches. Strength opens the way.', { ...o, heal: 1 });

  // ---------- side paths ----------
  api.npc(A, 'lg_tam', 'Old Tam', 'oldman', P.veteran, { talk: () => tam(api, false) });
  pennant(api, 0); pennant(api, 1);

  api.npc(A, 'lg_camper', 'Camper Juno', 'camper', P.camper, { talk: async () => {
    await say('Camper Juno', 'Pull up a log. This is the last flat ground before the real climb.', 'Have some cocoa. Your team looks like it could use a breather too.');
    api.heal(); await say('', 'Your Pokémon rest by the fire and feel refreshed!');
  } });

  api.npc(A, 'lg_hermit', 'Hermit Odell', 'granny', P.hermit, { talk: async () => {
    if (flag('lg_hermit')) return say('Hermit Odell', 'Mind the tulips on your way out, dear.');
    await say('Hermit Odell', 'Oh my! A visitor. Forty challengers march past that crack in the rocks every year and not one looks sideways.', 'Curiosity like that deserves a reward.');
    mark('lg_hermit'); await api.item('tm_shadowball');
  } });

  api.npc(A, 'lg_medic', 'League Medic', 'nurse', P.medic, { talk: async () => {
    await say('League Medic', 'Victory Road is just ahead, and there are no Centers inside. Let me see to your team.');
    api.heal(); await say('League Medic', 'There. Good luck in the dark!');
  } });
}
