import { buildHDArena } from '../arena.js';
import { fetchModule } from '../../lazy.js';
import * as forest from './forest.js';
import * as autumn from './autumn.js';
import * as cave from './cave.js';
import * as rock from './rock.js';
import * as water from './water.js';
import * as river from './river.js';

// Each arena module exports build(A) and fills A.scene (an Area from src/world.js).
// Contract:
//   Player stands at (0,0,+gap), foe at (0,0,-gap), gap 4.3..5.6. The floor within r=15 is flat at y=0.
//   The idle camera sits at +X,+Z looking toward -X,-Z; cameras roam mostly on the +X side out to ~r=22.
//   Trainers stand at (-4.5, 0, gap+7) and (-7.5, 0, -gap-4.5); wild foes run in from (-9, 0, -gap-5).
//   Light with createSky(scene, { far, env }) or createIndoorLight(scene, {...}) from ../light.js.
// Optional fields on A:
//   focus: Vector3 landmark the idle shot tries to keep behind the foe
//   intro: { pos: [[x,y,z],...], look: [[x,y,z],...] } opening camera sweep
//   floorAt(x, z): ground height outside r=15, keeps cameras above terrain
//   camLimit: maximum horizontal camera radius (for enclosed arenas)
//   water: { ripple(x,z,s), setReflections(on) }, waterDist(x,z)
//   trainerSpots(gap): [[x, z], [x, z]] for the player and the foe, when the default spots are unsuitable
//   cheer(v): stirs the crowd, v about 0..1.5
//   waterCarry: false when water.ripple already carries court impacts to the water
//   dust: hex color. Push per-frame work onto A.updaters as (dt, t, camera).
const MODS = { meadow: { build: (A) => (buildHDArena(A), true) }, forest, autumn, cave, rock, water, river };
// Later arenas: ./more/<id>.js exports build(A) and optionally `meta` ({ gym, cave, dust }).
// Their code loads on demand; `meta` is filled in once it has.
export const MORE_ARENAS = {};
const LATER = {}, loading = {};
for (const [f, load] of Object.entries(import.meta.glob('./more/*.js'))) { const id = f.slice(7, -3); LATER[id] = load; MORE_ARENAS[id] = { dust: 0xa8a090 }; }
export const arenaReady = (id) => !LATER[id] || !!MODS[id];
export function loadArena(id) {
  if (arenaReady(id)) return Promise.resolve();
  return (loading[id] ||= fetchModule(LATER[id]).then((m) => { MODS[id] = m; Object.assign(MORE_ARENAS[id], m.meta); }, (e) => { delete loading[id]; throw e; }));
}
export function buildArena(A, id) {
  if (!MODS[id]?.build(A)) return false;
  A.hd = true; return true;
}
