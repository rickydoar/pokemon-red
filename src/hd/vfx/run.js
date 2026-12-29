import { stageOf } from './stage.js';
import { Ctx } from './kit.js';
import { WATER_MOVES } from './water.js';
import { OTHER_MOVES } from './moves.js';

const MOVES = { ...WATER_MOVES, ...OTHER_MOVES };
export const hasMove = (id) => Object.prototype.hasOwnProperty.call(MOVES, id);

export async function runMove(B, A, D, mv, surge, impact) {
  const id = typeof mv === 'string' ? mv : mv?.id;
  if (!hasMove(id) || !A?.c || !D?.c) return false;
  let C;
  try {
    C = new Ctx(stageOf(B), B, A, D, mv, surge, impact);
    await MOVES[id](C);
  } catch (e) {
    console.error('vfx', id, e);
    if (!C) return false;
  } finally {
    if (C) { C.camOn = false; try { C.restore(); } catch (e) { console.error(e); } }
  }
  C.hit();
  return true;
}
