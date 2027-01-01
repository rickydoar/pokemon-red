// Signature animations for the 5 PP attacks (and Thunder). Each ./signature/moves/<id>.js exports
// `default async (C)` and optionally `warm(S)`, which spawns samples of any extra materials it uses.
// These take precedence over the older effects for the same moves.
import { V } from '../stage.js';
import { spawn } from './mind/core.js';
import { spr } from './mind/sprites.js';
import { ribbon, line } from './mind/ribbons.js';
import { signature } from './signature/common.js';
import { warmShared } from './signature/mats.js';

const MODS = Object.fromEntries(Object.entries(import.meta.glob('./signature/moves/*.js', { eager: true })).map(([f, m]) => [f.split('/').pop().replace('.js', ''), m]));

export const MOVES = Object.fromEntries(Object.entries(MODS).map(([id, m]) => [id, signature(m.default)]));

export function prewarm(S, ids) {
  warmShared(S);
  spr(S, 0, V()); ribbon(S, line(V(), V(0, 1, 0)), { n: 2 }); spawn(S, 'fx', null);
  for (const id of ids) MODS[id]?.warm?.(S);
}
