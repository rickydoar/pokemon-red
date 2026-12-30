import { createHuman, warmHuman } from './humans/index.js';
import { castNames } from './humans/cast.js';
import { ANIMATIONS } from './humans/anim.js';

// Geometry is generated on first use of each look (about 10-30 ms) and cached.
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
 *            Numbered variants such as 'kid2' or 'lass3' pick another design of that class
 *            and wrap around past the last one.
 *   Named:   vale aide officer guard warden coach gardener cyclist angler merchant coral elle
 *            recruiter guide mason scout
 *   Aliases: joy scientist dana youngster bugcatcher grunt junior picnicker fisherman
 * def: the LOOKS entry for `look`, used only for looks without an authored design.
 *
 * Returns { obj, speed, reach, cheer, talking, auto, update(dt), hd, play(name, opts), stop(),
 *           playing, lookAt, hand(v), bones, height, dispose() }.
 *   talking  true keeps the character gesturing and moving its mouth.
 *   auto     true lets the character react to the game on its own: talk while its dialogue is
 *            shown, glance at a nearby player, startle when alerted, react to heavy hits and
 *            knockouts in battle, and slump after losing. Off in the showcase and trailer.
 *   playing  name of the current animation, or null.
 *   height   standing height in metres.
 *   jump     null, or { phase: 'wind' | 'air' | 'land', k, run, lead } to pose a jump (see humans/jump.js).
 *
 * play(name, opts) returns the duration in seconds, or 0 for an unknown name.
 *   opts.dur   overrides the duration.
 *   opts.loop  repeats a gesture until stop() or another play().
 *   opts.hold  freezes a gesture at its peak until stop() or another play().
 *   (loop and hold apply to the gestures below, not to throw, wave, cheer or point.)
 *
 *   'throw'     0.9 s  overhand throw, release at about half
 *   'wave'      1.8 s  friendly wave
 *   'cheer'     1.6 s  hopping cheer with both arms up
 *   'point'     1.3 s  jab a finger forward
 * World
 *   'talk'      2.4 s  conversational gestures and mouth movement
 *   'nod'       0.9 s  two agreeing nods
 *   'shake'     1.0 s  head shake, disagreeing
 *   'surprise'  1.2 s  startled hop with raised hands
 *   'bow'       1.6 s  polite bow
 *   'think'     2.4 s  hand on chin, eyes up
 *   'shrug'     1.4 s  palms-up shrug
 *   'laugh'     1.8 s  head back, hands on belly
 *   'clap'      1.6 s  applause
 *   'angry'     1.6 s  clenched fists and a stomp
 *   'sad'       2.0 s  head hung low
 *   'salute'    1.5 s  hand to brow
 *   'give'      1.6 s  offer something with both hands
 *   'stretch'   2.6 s  arms overhead
 *   'look'      3.0 s  shade the eyes and scan around
 * Battle
 *   'command'   1.3 s  wind up and sweep an arm forward to call a move
 *   'ready'     2.0 s  bouncing fighting stance
 *   'taunt'     1.8 s  beckon with one hand
 *   'fistpump'  1.3 s  two quick fist pumps
 *   'flinch'    0.9 s  recoil behind a raised arm
 *   'defeat'    2.4 s  shock, then drop to one knee or slump over in a skirt (opts.hold stays down)
 *
 *   'stop' eases out of the current animation. Aliases: speak, yes, no, shocked, alert, lose,
 *   hit, attack, victory, happy, idle.
 */
export function makeHDHuman(look, def) {
  try { return createHuman(look, def || (look && typeof look === 'object' ? look : null)); }
  catch (e) { console.error('makeHDHuman failed', look, e); return null; }
}
