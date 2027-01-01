import { G } from '../../../../state.js';
import { AT, CANS, COLS, ROWS } from '../layout/gym.js';
import { act, fighters } from './util.js';

const A = 'verm_gym', OPEN = 'b_verm_barrier';

// The two switches. Kept for the visit only; opening the barrier is saved.
const lock = { first: -1, second: -1, found: false, misses: 0, owner: null };
const col = (i) => i % COLS, row = (i) => Math.floor(i / COLS);
const gap = (a, b) => Math.abs(col(a) - col(b)) + Math.abs(row(a) - row(b));
const any = (l) => l[Math.floor(Math.random() * l.length)];
const near = (i) => CANS.map((_, j) => j).filter((j) => gap(i, j) === 1);

function shuffle() {
  lock.first = any(CANS.map((_, i) => i).filter((i) => i !== lock.first));
  lock.second = any(near(lock.first)); lock.found = false;
}
function state() {
  if (lock.owner !== G.S) { lock.owner = G.S; lock.misses = 0; lock.first = -1; shuffle(); }
  return lock;
}
export const barrierOpen = () => !!(G.S.flags[OPEN] || G.S.flags.surge);
/** The can to search next. */
export const nextCan = () => { const l = state(); return CANS[l.found ? l.second : l.first]; };
export const firstFound = () => state().found;

const JUNK = ['Nothing but crumpled wrappers.', 'An empty soda can and a lot of dust.', 'Old batteries. Very old batteries.', 'A single boot. Left foot.', 'Just lint and a faint smell of ozone.'];

export default function story(api) {
  const { say, flag } = api;
  const fight = fighters(api, A, { biome: 'electric', sight: 5 });

  api.talker(A, 'verm_guide', 'Gym Guide', 'guide', AT.guide, () => {
    if (flag('surge')) return 'You grounded the Lightning Lieutenant! I\'m still buzzing.';
    if (barrierOpen()) return 'The barrier\'s down! Lt. Surge is waiting. Ground moves are your best friend in there.';
    return ['Hey, champ in the making! Lt. Surge wired his door to two switches hidden in these trash cans.',
      'Cans close to the first switch hum. The louder the hum, the warmer you are.',
      'The second switch is always in a can right next to the first: left, right, in front or behind. Guess wrong and both locks reset!'];
  });

  // the scenery starts dark on every visit
  api.onEnter(A, (area) => { const l = state(); if (l.found && !barrierOpen()) area.onEvent?.('lock1', l.first); });

  const search = async (i) => {
    const l = state();
    if (barrierOpen()) return say('', 'Just ordinary trash now.');
    api.event('search', i); api.sfx('rustle'); await api.wait(0.3);
    if (!l.found) {
      if (i === l.first) {
        l.found = true; api.event('lock1', i); api.sfx('electric');
        return say('', 'A hidden switch! Click! The first electric lock opened.', 'A wire runs from it toward one of the neighboring cans…');
      }
      const d = gap(i, l.first);
      if (d === 1) { api.sfx('electric'); return say('', 'This can is buzzing loudly! The switch must be right next to it.'); }
      if (d === 2) return say('', `${any(JUNK)} You hear a faint electric hum nearby.`);
      return say('', any(JUNK));
    }
    if (i === l.first) return say('', 'The first switch is already on. The other one is in a can right beside this one.');
    if (i === l.second) {
      api.event('open', i); api.sfx('surge'); G.warpFlash('#fff2a0');
      api.mark(OPEN);
      await say('', 'Click! The second electric lock opened!');
      await api.wait(1);
      return say('', 'The barrier powered down. The way to Lt. Surge is open!');
    }
    l.misses++;
    if (l.misses >= 3) {
      api.sfx('debuff');
      const dir = col(l.second) > col(l.first) ? 'to the right of' : col(l.second) < col(l.first) ? 'to the left of' : row(l.second) < row(l.first) ? 'on the barrier side of' : 'on the entrance side of';
      return say('', 'Nothing here. Sparks crackle along the floor…', `They seem to jump toward the can ${dir} the first switch.`);
    }
    shuffle(); api.event('reset', i); api.sfx('debuff');
    await say('', 'Only trash! Bzzt! The electric locks reset, and the switches moved.');
  };
  CANS.forEach((c, i) => api.spot(A, 'verm_can' + i, 'Search trash can', c, () => search(i), { r: 1.9 }));

  fight('ga', 'Sailor Hurley', 'sailor', AT.t1, [['pikachu', 21], ['magnemite', 21]],
    'Ten-hut! Lt. Surge drilled us himself!', 'Sir, I have failed, sir!',
    'Listen for the hum. That\'s all I\'m allowed to say.');
  fight('gb', 'Rocker Jimi', 'biker', AT.t2, [['voltorb', 21], ['voltorb', 21], ['pikachu', 22]],
    'Let\'s crank this up to eleven!', 'Amp\'s blown, man.',
    'I once searched every can in here. Found a sandwich.');
  fight('gc', 'Engineer Sparks', 'engineer2', AT.t3, [['magnemite', 22], ['voltorb', 22]],
    'I wired this puzzle myself. Hands off my cans!', 'Short circuit!',
    'Ground types. Bring Ground types. Don\'t tell the Lieutenant I said so.');

  api.leader({
    area: A, id: 'surge', name: 'Lt. Surge', at: AT.surge, biome: 'electric', badge: 'thunder', tm: 'tm_thunderbolt', smart: 0.75,
    team: [
      ['voltorb', 22, ['spark', 'swift', 'screech', 'thunderwave']],
      ['pikachu', 21, ['spark', 'quickattack', 'thunderwave', 'swift']],
      ['raichu', 24, ['thunderbolt', 'quickattack', 'thunderwave', 'bodyslam']],
    ],
    before: async () => { act(api, 'surge', 'laugh'); },
    intro: ['Ten-hut, kid! So you cracked my little security system. Not bad for a raw recruit.',
      'I\'m Lt. Surge! My Electric Pokémon carried me through tougher scrapes than you can imagine.',
      'They\'ll zap you stiffer than a tent pole. Ready? CHARGE!'],
    win: ['Whoa! Stand down, soldier. You\'re the real deal!', 'You\'ve earned the Thunder Badge. Wear it proud.'],
    gift: [['superpotion', 3]],
    then: async () => {
      act(api, 'surge', 'salute');
      await say('Lt. Surge', 'That TM holds Thunderbolt. One clean strike and most foes drop.', 'Word is the road crews have cleared the way to Celadon and Route 9. Diglett\'s Cave is open through to Route 2 as well. Move out!');
      if (!api.count('hm_flash')) await say('Lt. Surge', 'One more thing, soldier. Rock Tunnel is black as pitch. Get Flash from Oak\'s aide first. His gatehouse is up the side stair at the west end of Diglett\'s Cave.');
    },
    after: 'At ease, champ. Come back and spar any time. I\'ll be recharging.',
  });
}
