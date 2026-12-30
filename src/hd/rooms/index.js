import * as home from './home.js';
import * as lab from './lab.js';
import * as center from './center.js';
import * as mart from './mart.js';
import * as museum from './museum.js';
import * as p_gym from './p_gym.js';
import * as c_gym from './c_gym.js';
import * as cottage from './cottage.js';
import * as cave from '../cave/index.js';

// Each module exports build(A). A is an Area with id, name, indoor, spawn, exit, hw, hd, inside(),
// ground(), biome and (for the cave) ends and caveD already set. Fill A.scene and add colliders.
// Keep every NPC position from src/story.js reachable and keep fixed furniture where gameplay
// expects it (see the legacy rooms in src/interiors.js).
// Light with createIndoorLight(scene, {...}) from ../light.js.
// Optional: A.cam = { pitch, dist, minPitch, maxYaw, maxDist } overrides the default camera.
// A.updaters.push((dt, t, camera) => ...). A.onEvent = (name) => ... receives 'heal', 'separate', 'revive'.
const MODS = { home, lab, center, mart, museum, p_gym, c_gym, cottage, cave };
export function buildRoom(A, kind) {
  const hw = A.hw, hd = A.hd;
  if (!MODS[kind]?.build(A)) return false;
  // A.hd stays the room's half depth, which src/nav.js needs.
  if (!A.cave) { if (!Number.isFinite(A.hw)) A.hw = hw; if (!Number.isFinite(A.hd)) A.hd = hd; }
  A.upgraded = true; return true;
}
