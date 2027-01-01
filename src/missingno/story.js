import { G, flag, setFlag, makeMon } from '../state.js';
import { DEX, ITEMS } from '../data.js';
import { say, ask, choose, toast } from '../ui.js';
import { sfx, cry } from '../audio.js';
import { wait, clock } from '../core.js';
import { MISSINGNO } from './data.js';
import { FLAGS, LEVEL, MOVES, AREA, OLDMAN, SPOT, met, beaten, lurking, owed, wins, exhausted, infinite, choices, makeInfinite, recordWin, respawn, nearSpot } from './rules.js';

// The old man in Viridian City, the encounter off Cinnabar and the reward. Runs in Node too;
// runtime.js fills in `stage` with the browser-only presentation.

export const stage = {
  demo: null,   // async (npc) => plays the catching demonstration
  pick: null,   // async (ids) => chosen item id or null
  glitch: null, // (strength) => brief screen corruption
  frame: null,  // (npc) => points the camera at the encounter; null lets go
};

const NAME = DEX[MISSINGNO].name, WHO = OLDMAN.name;
const live = (id) => G.npcs?.find((n) => n.id === id);
const auto = () => !!(G.autoDialog || G.auto);
const sound = (n, fallback) => sfx(stage.glitch ? n : fallback);
const glitch = (k = 1) => { sound('mno_glitch', 'electric'); stage.glitch?.(k); };
const save = () => { G.dirty = true; G.save?.(); };
const gesture = (n, g) => n?.h?.play?.(g);

const RUMOR = 'Funny thing, though. Every time I run that little lesson, something out past the east pier of Cinnabar Island starts to… flicker.';

async function talkToOldMan() {
  const n = live(OLDMAN.id);
  if (!flag('dex')) {
    gesture(n, 'stretch');
    return say(WHO, 'Mmh…? No lesson today, youngster. I haven\'t had my coffee, and you haven\'t got a Pokédex.', 'Come back when we\'re both properly equipped.');
  }
  if (beaten()) return bringBack(n);
  if (met()) {
    await say(WHO, 'Back again? The sea off Cinnabar\'s east coast is still acting strange, I hear.', 'Wade in from the beach just north of the east pier and surf straight out. You\'ll know the spot when the water forgets how to be water.');
    if (await ask(WHO, 'Want to see my demonstration once more?')) await demonstrate(n);
    return;
  }
  gesture(n, 'wave');
  await say(WHO, 'Ah, a young trainer! And with that look of someone who throws Poké Balls like skipping stones.', 'Sixty years I\'ve been catching them. Let an old man show you the proper form.');
  const watch = await ask(WHO, 'Care for a quick demonstration?');
  if (watch) await demonstrate(n);
  else { gesture(n, 'shrug'); await say(WHO, 'Suit yourself. The short version: weaken it, throw it, hold your breath.'); }
  gesture(n, 'think');
  await say(WHO, RUMOR, 'Square waves. Colors that don\'t belong in the sea. And something standing on the water that no Pokédex has a number for.');
  glitch(0.6);
  setFlag(FLAGS.met); save();
  await say(WHO, 'They say whoever beats it comes home with one pocket that never runs empty. Nonsense, of course.',
    G.S.bag.hm_surf ? 'You know how to Surf, don\'t you? Launch from the beach beside Cinnabar\'s east pier and head out.' : 'Not that you could reach it without Surf. Keep it in the back of your mind for when you can cross the sea.');
  toast('Something stirs off the east coast of Cinnabar Island…');
}

async function bringBack(n) {
  respawn(); rearm(); save();
  const got = infinite(), last = got[got.length - 1];
  gesture(n, 'laugh');
  await say(WHO, last ? `Back for more? That endless ${ITEMS[last].name} wasn't enough, eh?` : 'You found it, didn\'t you? I can tell. Your bag is humming.');
  gesture(n, 'think');
  await say(WHO, 'Let me just run through my lesson once more. Weaken it, throw it, borrow your name… or was it mine?');
  glitch(0.8);
  await say(WHO, exhausted()
    ? 'There it goes again, flickering off Cinnabar\'s east pier. Mind you, I doubt your bag has a single pocket left to fill.'
    : 'There it goes again, flickering off Cinnabar\'s east pier. Same spot as before. Come see me whenever you want it back.');
  toast(`${NAME} has returned off the east coast of Cinnabar Island…`);
  if (owed()) {
    await say(WHO, 'Hold on. Your bag is still humming from last time. Best settle that first.');
    await claimReward();
  }
}

async function demonstrate(n) {
  gesture(n, 'point');
  await say(WHO, 'Watch closely. First, you borrow my name. Er… I borrow yours. One of those.');
  glitch(0.5);
  if (n && stage.demo && !clock.skip && !G.noRender) await stage.demo(n);
  else { sfx('catch'); await say('', 'The old man flicks a Poké Ball into the grass. A Weedle vanishes inside with a click.'); }
  glitch(0.8);
  await say(WHO, 'There! Gotcha. Now, what was your name again? It\'ll come back to me. Probably in the wrong order.');
}

// ---------- the encounter ----------
let armed = true; // the approach trigger fires once each time the player comes near

async function encounter() {
  armed = false;
  const n = live(SPOT.id);
  if (n) stage.frame?.(n);
  sound('mno_cry', 'psychic'); if (!stage.glitch) cry(DEX[MISSINGNO].no);
  stage.glitch?.(1);
  n?.c?.play?.('intro');
  const again = wins() > 0, owned = G.S.dex[MISSINGNO] === 2;
  await say('', again ? 'The sea breaks into squares once more. The same jumble of blocks pulls itself back together.' : 'The sea breaks into squares. A jumble of mismatched blocks pulls itself together above the waves.');
  if (!flag(FLAGS.faced)) { setFlag(FLAGS.faced); await say('', 'You can fight it or catch it. Either way, the old man in Viridian City may know how to bring it back.'); }
  if (!await ask('', `Something that shouldn\'t exist is watching you. Face it? (Lv ${LEVEL})`)) return;
  glitch(1.4); await wait(0.3); stage.frame?.(null);
  const foe = makeMon(MISSINGNO, LEVEL, { iv: 24, shiny: false, moves: MOVES });
  const r = await G.fight({ foes: [foe], biome: 'sea', music: 'rare' });
  if (r === true || r === 'caught') {
    recordWin(); save(); G.refreshNpcs?.();
    glitch(1.2);
    const how = r !== 'caught' ? `${NAME} comes apart into a shower of loose blocks.` : owned ? `Another ${NAME} settles into its ball, a perfect copy of the last.` : `${NAME} settles into its ball.`;
    if (exhausted()) {
      await say('', how, 'The stray blocks circle your bag and find nothing left to multiply. Every item they could touch is already infinite.');
    } else {
      await say('', `${how} ${r === 'caught' ? 'A few stray blocks slip loose and tumble into your bag.' : 'They swirl once and tumble into your bag.'}`);
      await say('', infinite().length ? 'The numbers in your bag are scrambling again. You can lock another item in place forever.' : 'The numbers in your bag are scrambling. You can lock one item in place forever.');
      await claimReward();
    }
    if (!again) await say('', 'The water goes still. Somehow you doubt this is the last of it. The old man in Viridian City might know more.');
  } else if (r === 'run') await say('', `${NAME} flickers and holds its place above the water.`);
}

/** Lets the player choose an infinite item for each reward owed. Dismissing keeps the choice for later. */
export async function claimReward() {
  let id = null;
  while (owed()) {
    const got = await claimOne();
    if (!got) break;
    id = got;
    if (owed()) await say('', 'More stray blocks are still buzzing. You have another item to choose.');
  }
  return id;
}

async function claimOne() {
  const ids = choices(), first = !infinite().length;
  let id = null;
  if (auto()) id = ids[0];
  else if (stage.pick) id = await stage.pick(ids);
  else id = await choose('', 'Which item should never run out?', [...ids.map((k) => ({ label: ITEMS[k].name, value: k })), { label: 'Later', value: null }], { back: null });
  if (!id || !makeInfinite(id)) {
    await say('', 'The stray blocks keep buzzing in your bag. Open your Bag whenever you\'re ready to choose.');
    return null;
  }
  save(); G.refreshNpcs?.();
  sound('mno_overflow', 'level'); stage.glitch?.(0.8);
  await G.celebrate?.('item', id, 1);
  await say('', `${ITEMS[id].name} overflowed! You can use it as often as you like, and it will never run out.`, first ? 'Poké Marts won\'t buy an item that refuses to be counted.' : exhausted() ? 'That was the last one. Nothing in your bag will ever run out again.' : 'The items you chose before are still infinite too.');
  return id;
}

export function addMissingnoStory({ npc }) {
  npc('world', OLDMAN.id, WHO, 'oldman', OLDMAN.x, OLDMAN.z, { yaw: OLDMAN.yaw, when: () => !G.showcase, talk: talkToOldMan });
  // Props without a person, pickup or trainer get no marker on the maps.
  npc(AREA, SPOT.id, NAME, null, SPOT.x, SPOT.z, { prop: 'mon', mon: MISSINGNO, ground: true, lift: 0.3, scale: 2, solid: 2, r: 8, still: true, yaw: -1.9, label: 'Approach the glitch', when: lurking, talk: encounter });
  npc(AREA, SPOT.cache, 'Stray data', null, SPOT.x, SPOT.z, { prop: 'none', r: 7, label: 'Choose an infinite item', when: () => owed() && !lurking(), talk: claimReward });
}

/** Handlers for walking or surfing near the encounter. */
export function missingnoTrigger(area, p) {
  if (area !== AREA || G.showcase || !lurking()) return null;
  if (!flag(FLAGS.spotted) && nearSpot(p.x, p.z, 45)) return async () => {
    setFlag(FLAGS.spotted); glitch(0.5);
    toast(wins() ? 'The water off the east pier is flickering again…' : 'The water off the east pier is flickering strangely…');
  };
  if (auto()) return null;
  if (!nearSpot(p.x, p.z, 13)) { armed = true; return null; }
  return armed && nearSpot(p.x, p.z, 7) && live(SPOT.id) ? encounter : null;
}
export const rearm = () => { armed = true; };
