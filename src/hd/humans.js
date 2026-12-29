import { createHuman, warmHuman } from './humans/index.js';
import { castNames } from './humans/cast.js';
import { ANIMATIONS } from './humans/anim.js';

// Geometry is generated on first use of each look (about 10-50 ms) and cached.
// Pass look names (other than red and blue) to build them ahead of time; by default none are.
export async function preloadHumans(looks = []) {
  for (const n of looks) { try { warmHuman(n); } catch (e) { console.error('preloadHumans failed', n, e); } }
}

// Every look name makeHDHuman understands.
export const HUMAN_LOOKS = ['red', 'blue', ...castNames()];
// Every animation name accepted by play().
export const HUMAN_ANIMS = ANIMATIONS;

/*
 * look: 'red', 'blue', any name in HUMAN_LOOKS, or a LOOKS entry from src/models.js.
 *   Heroes:  brock misty oak mom nurse bill
 *   Classes: bug kid lass hiker rocket nerd swimmer clerk oldman camper
 *            Numbered variants such as 'kid2' or 'lass3' pick another design of that class.
 *   Named:   vale aide officer guard warden coach gardener cyclist angler merchant coral elle
 *            recruiter guide mason scout
 * def: the LOOKS entry for `look`, used only for looks without an authored design.
 *
 * Returns { obj, speed, reach, cheer, talking, auto, update(dt), hd, play(name, opts), stop(),
 *           playing, lookAt, hand(v), bones, height, dispose() }.
 *   talking  true keeps the character gesturing and moving its mouth.
 *   auto     true lets the character react to the game on its own: talk while its dialogue is
 *            shown, glance at a nearby player, startle when alerted, slump after losing a battle.
 *
 * play(name, opts) returns the duration in seconds, or 0 for an unknown name.
 *   opts.dur   overrides the duration.
 *   opts.loop  repeats a gesture until stop() or another play().
 *   opts.hold  freezes a gesture at its peak until stop() or another play().
 *   'throw' (0.9 s, release at about half), 'wave', 'cheer', 'point'.
 *   World:  'talk' 'nod' 'shake' 'surprise' 'bow' 'think' 'shrug' 'laugh' 'clap' 'angry' 'sad'
 *           'salute' 'give' 'stretch' 'look'
 *   Battle: 'command' 'ready' 'taunt' 'fistpump' 'flinch' 'defeat'
 *   'stop' eases out of the current animation. Aliases: speak, yes, no, shocked, alert, lose,
 *   hit, attack, victory, happy, idle.
 */
export function makeHDHuman(look, def) {
  try { return createHuman(look, def || (look && typeof look === 'object' ? look : null)); }
  catch (e) { console.error('makeHDHuman failed', look, e); return null; }
}
