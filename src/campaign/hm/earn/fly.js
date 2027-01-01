import { G } from '../../../state.js';
import { HMS, has, owns } from '../common.js';
import { lacking, remedy, pupil } from '../known.js';

// Fly comes only from Skye, at the cottage hidden behind the small tree north of Route 16.
// A gale scattered three of her fledglings down Cycling Road, and she asks the player to bring them home.
// Safe in Node.

export const ROAD = 'k_cycling';
export const QUEST = 'fuch_flock';
const SKYE = 'Skye', BIKER = 'Biker Grit';
const HOME = [60, -147], LAX = [34, -100];
const WEST = 'b_fuch_lax_w', EAST = 'b_fuch_lax_e', CUT = 'b_fuch_cut16';

export const FLOCK = [
  { id: 'fuch_flock_pip', name: 'Pip', mon: 'pidgey', at: [10, 9.5, -1.6], home: [57, -146, 0.6], size: 1.7,
    where: 'Seabreeze Overlook, off the east side of Cycling Road',
    clue: 'Pip is a glutton. He will be wherever the snacks are, at Seabreeze Overlook halfway down the hill. He cannot resist a sweet berry.',
    found: 'A plump Pidgey is raiding the crumbs outside the snack kiosk. This must be Pip.' },
  { id: 'fuch_flock_gale', name: 'Gale', mon: 'spearow', at: [-77, 46.5, 1.4], home: [56.5, -143, 1], size: 1.6,
    where: 'Gull Bluff, off the west side lower down Cycling Road',
    clue: 'Gale chases every gust. Look on Gull Bluff, the cliff west of the road near the bottom. She startles easily, so whistle low, then high, then low.',
    found: 'A ruffled Spearow clings to the edge of the bluff, trembling. This must be Gale.' },
  { id: 'fuch_flock_tuft', name: 'Tuft', mon: 'pidgey', at: [-30.5, 105, 2.4], home: [62.5, -144, -0.8], size: 1.4,
    where: 'The foot of Cycling Road, where Route 18 begins',
    clue: 'Tuft is the smallest. The wind carried him all the way to the foot of the hill, where Route 18 begins. I saw bikers down there. Please be careful.',
    found: 'A tiny Pidgey peeps out from behind a biker. This must be Tuft.' },
];
const GRIT = [-28, 104, 2.6];

const saved = () => FLOCK.filter((f) => has(f.id)).length;
const lost = () => FLOCK.filter((f) => !has(f.id));
const seeking = () => has(QUEST) && !owns('fly');
const goal = (t, [x, z], side) => ({ t, area: ROAD, x, z, side });

const SOUTH = new Set(['k_route12', 'k_fuchsia', 'fuch_center', 'fuch_mart', 'warden_house', 'k_safari', 'fuch_gym']);
/** Whether the player comes up Cycling Road from the south while its Snorlax still sleeps. */
function uphill() {
  if (has(WEST) || !has(EAST)) return false;
  const here = G.area?.id || G.S?.area;
  return here === ROAD ? (G.player?.x ?? G.S.pos?.x ?? 99) < LAX[0] : SOUTH.has(here);
}

/** Where to go next on the way to Fly. */
export function flyGoal() {
  const here = G.area?.id || G.S?.area, up = uphill();
  if (!has(QUEST)) {
    const side = here !== ROAD ? 'Take Route 16 west out of Celadon City' : has(CUT) ? 'Follow the path north of Route 16 to the cottage' : 'Cut the small tree north of Route 16';
    const cut = here === ROAD && !has(CUT) && lacking('cut', ROAD);
    return goal('Find Skye, the bird keeper north of Route 16', HOME, cut ? `${side} · ${cut}` : side);
  }
  const next = up ? lost().at(-1) : lost()[0];
  if (!next && up) return goal('Wake the Snorlax at the top of Cycling Road', LAX, "Skye's cottage lies just beyond it, north of Route 16");
  if (!next) return goal("Return to Skye's cottage north of Route 16", HOME, (!has(CUT) && lacking('cut', ROAD)) || (has(CUT) ? 'Ride back up Cycling Road and through the thicket' : 'Ride up Cycling Road and cut the small tree north of Route 16'));
  if (!has(WEST) && !up) return goal('Wake the Snorlax on Route 16', LAX, "Skye's fledglings were blown past it, down Cycling Road");
  return goal(`Rescue Skye's fledglings (${saved()}/${FLOCK.length})`, next === FLOCK[2] ? GRIT : next.at, up && here !== ROAD ? 'Go through Fuchsia City and west onto Route 18' : `${next.name}: ${next.where}`);
}

/** Whether the way to Fly needs the small tree cut. */
export const treeAhead = () => !has(CUT) && (!has(QUEST) || (!lost().length && !uphill()));

/** The note a Pidgey drops once a Snorlax is awake. From the eastern road it starts the search at once. */
export async function letter(api, east) {
  if (has(QUEST)) return;
  api.sfx('whoosh'); api.cry(api.DEX.pidgey.no);
  await api.say('', 'A Pidgey circles down and drops a note tied with blue ribbon at your feet.');
  const note = "Skye's note";
  if (!east) return api.say(note, 'To whoever woke Snorlax: please help me. My fledglings are lost. Find the small tree north of Route 16 and cut through to my cottage.');
  api.mark(QUEST);
  await api.say(note, ['To whoever woke Snorlax: a gale blew my three fledglings down Cycling Road, west of Fuchsia City. Bring them home and I will teach you Fly.',
    ...FLOCK.map((f) => f.clue), 'My cottage hides behind the small tree north of Route 16, at the top of the hill.']);
}

const OPTS = {
  Pip: { q: 'How will you coax Pip over?', right: 'berry', opts: [['Hold out a salty cracker', 'salt'], ['Hold out a sweet berry', 'berry'], ['Grab him by the tail', 'grab']],
    no: { salt: 'Pip sniffs the cracker and turns up his beak. Skye said he likes something sweet.', grab: 'Pip hops out of reach and squawks indignantly.' },
    yes: 'Pip gobbles the berry in one bite and hops happily onto your arm.' },
  Gale: { q: 'Which call will you whistle?', right: 'lhl', opts: [['High, high, low', 'hhl'], ['Low, low, high', 'llh'], ['Low, high, low', 'lhl']],
    no: { hhl: 'Gale flinches and edges away. That was not Skye\'s call.', llh: 'Gale cocks her head, unconvinced. Try to remember Skye\'s call.' },
    yes: 'Gale answers with the same three notes and flutters down beside you.' },
};

export function flyStory(api, finish) {
  const { say, ask, DEX } = api;
  const cry = (f) => api.cry(DEX[f.mon].no);

  const home = async (f) => {
    cry(f); api.live(f.id)?.c?.play?.('happy');
    await api.wait(0.4);
    api.sfx('whoosh'); api.mark(f.id);
    const n = saved();
    await say('', `${f.name} takes off and heads back up the hill toward Skye's cottage. (${n}/${FLOCK.length} fledglings found)`);
  };

  const coax = async (f) => {
    const O = OPTS[f.name];
    cry(f); await say('', f.found);
    for (;;) {
      const c = api.auto ? O.right : await api.choose('', O.q, [...O.opts.map(([label, value]) => ({ label, value })), { label: 'Leave for now', value: 'leave' }], { back: 'leave' });
      if (!c || c === 'leave') return;
      if (c === O.right) break;
      api.sfx('pop'); await say('', O.no[c]);
    }
    await say('', O.yes);
    await home(f);
  };

  const tuft = FLOCK[2];
  const rescue = async () => {
    await say('', tuft.found);
    await say(BIKER, 'Hands off, pal. This little guy is the Poison Gear gang\'s new mascot. If you want him, you battle for him.');
    if (!api.auto && !(await ask('', `Battle ${BIKER} for Tuft?`))) return;
    if (!(await api.fight({ team: [['koffing', 31], ['machoke', 32], ['fearow', 32]], trainer: { name: BIKER, look: 'biker2', smart: 0.5, prize: 1600 }, biome: 'meadow' }))) return;
    await say(BIKER, 'Fine, fine! Take the fluffball. He kept pecking my helmet anyway.');
    await home(tuft);
  };

  for (const f of FLOCK) {
    const when = () => seeking() && !has(f.id);
    api.mon(ROAD, f.id, f.mon, f.at, { name: f.name, r: 3.4, scale: f.size, when, talk: () => (f === tuft ? rescue() : coax(f)) });
    api.mon(ROAD, f.id + '_home', f.mon, f.home, { name: f.name, r: 2.4, scale: f.size, when: () => has(f.id), talk: async () => { cry(f); await say('', `${f.name} chirps brightly. It remembers who brought it home.`); } });
  }
  api.npc(ROAD, 'fuch_flock_grit', BIKER, 'biker2', GRIT, { r: 3.4, when: () => seeking() && !has(tuft.id), talk: rescue });

  api.npc(ROAD, 'fuch_skye', SKYE, 'acetrainer2', [...HOME, 0], { r: 3.2, talk: async () => {
    if (owns('fly')) {
      finish();
      return say(SKYE, has(QUEST) ? ['How is flying treating you?', 'Pip, Gale and Tuft are doing wonderfully. Pip has already eaten my lunch.'] : ['How is flying treating you?', 'Pidgeot says hello. That screech was hello.']);
    }
    if (!has(QUEST)) {
      await say(SKYE, ['Eep! A visitor! Nobody ever cuts through that thicket.', 'Wait, please stay. Last night\'s gale tore the roof off my coop and blew three of my fledglings down Cycling Road.', 'Pidgeot hurt a wing looking for them, and I am far too frightened of those bikers to go myself.']);
      if (!has(WEST) && !has(EAST) && !has('snorlax')) return say(SKYE, 'But that enormous Snorlax is still asleep across the road. If you can wake it, would you help me find them?');
      await say(SKYE, 'If you bring them home, I will teach you the secret of Fly. I promise.');
      if (!api.auto && !(await ask(SKYE, 'Will you help me?'))) return say(SKYE, 'Oh. I understand. I will be right here if you change your mind.');
      api.mark(QUEST);
      await say(SKYE, ['Oh, thank you! Here is where I think they went.', ...FLOCK.map((f) => f.clue)]);
      if (!has(WEST)) await say(SKYE, 'The Snorlax on Route 16 still blocks the way down. Your flute should wake it.');
      return;
    }
    const left = lost();
    if (left.length) return say(SKYE, [saved() ? `${saved()} home safe already. You are wonderful.` : 'Any luck out there?', ...left.map((f) => f.clue)]);
    await say(SKYE, ['Pip! Gale! Tuft! All three of you, home safe!', 'Anyone who can earn the trust of my birds can be trusted with the sky. Here, as I promised.']);
    await api.item(HMS.fly.item);
    api.mark('fuch_skye_met');
    finish();
    await say(SKYE, 'Teach Fly to a bird Pokémon from your bag. It will carry you over gaps too wide to jump, and you can call on it from your map.',
      lacking('fly', ROAD) && !pupil('fly') ? remedy('fly', ROAD) : '');
  } });
  api.mon(ROAD, 'fuch_skye_bird', 'pidgeot', [63.5, -148, -0.34], { talk: async () => {
    api.cry(DEX.pidgeot.no);
    await say('', seeking() && lost().length ? 'Pidgeot holds one wing close and stares anxiously down toward Cycling Road.' : 'Pidgeot eyes you sternly, then fluffs its crest. You have been approved.');
  } });
}
