import * as THREE from 'three';
import { stageOf, Stage } from './stage.js';
import { Ctx } from './kit.js';
import { WATER_MOVES } from './water.js';
import { OTHER_MOVES } from './moves.js';
import * as nature from './ext/nature.js';
import * as earth from './ext/earth.js';
import * as mind from './ext/mind.js';
import * as brawl from './ext/brawl.js';
import { FX_ALIAS } from '../../campaign/data/fxalias.js';

// Extension packs export MOVES and optionally prewarm(S, ids), which spawns one sample of each
// material those moves use on a scratch stage. Materials must return to a pool, never be disposed.
const PACKS = [nature, earth, mind, brawl];
const MOVES = Object.assign({ ...WATER_MOVES, ...OTHER_MOVES }, ...PACKS.map((p) => p.MOVES));
const LATER = Object.values(import.meta.glob('./ext/later/*.js', { eager: true }));
PACKS.push(...LATER); Object.assign(MOVES, ...LATER.map((p) => p.MOVES));
for (const [id, alt] of Object.entries(FX_ALIAS)) MOVES[id] ||= MOVES[alt];
export const hasMove = (id) => Object.prototype.hasOwnProperty.call(MOVES, id);

// Follow-up beats an effect already shows in full, so the battle need not repeat them.
const SHOWS = {
  stat: 'withdraw tailwhip sandattack growl harden focusenergy stringshot rocktomb bulldoze',
  status: 'sleeppowder stunspore thunderwave sing supersonic confusion',
  heal: 'recover',
  drain: 'absorb megadrain leechlife',
};
// Effects that stage the change but leave its chevrons to the battle.
const LIGHT = new Set('agility nastyplot leer screech'.split(' '));
const shown = {};
for (const [beat, ids] of Object.entries(SHOWS)) for (const id of ids.split(' ')) shown[id] = beat;
for (const p of LATER) for (const [beat, ids] of Object.entries(p.SHOWS || {})) for (const id of ids.split(' ')) shown[id] = beat;

/**
 * outcome (optional): { missed, immune, failed } known before the effect plays.
 * Receives back `shown`: { stat|status|heal|drain: 'full'|'light' }.
 */
export async function runMove(B, A, D, mv, surge, impact, outcome) {
  const id = typeof mv === 'string' ? mv : mv?.id;
  if (!hasMove(id) || !A?.c || !D?.c) return false;
  let C, ok = true;
  try {
    C = new Ctx(stageOf(B), B, A, D, mv, surge, impact, outcome);
    await C.S.during(MOVES[id](C));
  } catch (e) {
    console.error('vfx', id, e); ok = false;
    if (!C) return false;
  } finally {
    if (C) { C.camOn = false; try { C.restore(); } catch (e) { console.error(e); } }
  }
  C.hit();
  if (outcome && ok) outcome.shown = { ...(shown[id] ? { [shown[id]]: 'full' } : LIGHT.has(id) ? { stat: 'light' } : {}) };
  return true;
}

// Build samples of the extension materials needed by `ids` (all moves when omitted).
// Returns { root, done } or null when nothing needs warming.
export function warmMoves(B, ids) {
  const want = ids ? new Set(ids) : null, jobs = [];
  for (const p of PACKS) {
    if (typeof p.prewarm !== 'function') continue;
    const mine = Object.keys(p.MOVES).filter((id) => !want || want.has(id));
    if (mine.length) jobs.push([p, mine]);
  }
  if (!jobs.length) return null;
  const S = new Stage({ scene: new THREE.Group(), camera: B.camera, arena: B.arena });
  for (const [p, mine] of jobs) { try { p.prewarm(S, mine); } catch (e) { console.warn('vfx prewarm failed', e); } }
  S.root.traverse((o) => { o.visible = true; o.frustumCulled = false; });
  return { root: S.root, done() { for (const f of S.list) f.kill(); S.list = []; S.tasks = []; S.P.dispose(); } };
}
