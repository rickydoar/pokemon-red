import * as THREE from 'three';
import { ctx, U } from '../shared.js';
import { clock } from '../../core.js';
import { stageOf, peekStage, dropStage } from './stage.js';
import { MAT_KINDS, getMat, freeMat } from './mats.js';
import { GEO } from './geo.js';
import { runMove, hasMove } from './run.js';
import * as P from './pieces.js';

export const hasHDMove = hasMove;

// Returns true when it handled the move (and called impact()).
export async function playHDMove(B, A, D, mv, surge, impact) {
  if (clock.skip || !B?.scene) return false;
  return runMove(B, A, D, mv, surge, impact);
}

// Called once per battle after the arena is ready, to compile shaders ahead of time.
let warmRT;
export function prewarmVFX(B) {
  try {
    if (!B?.scene) return;
    const S = stageOf(B), r = ctx.renderer;
    for (const k of Object.keys(GEO)) GEO[k]();
    if (!r || !B.camera) return;
    const g = new THREE.Group(), mats = MAT_KINDS.map((k) => { const m = getMat(k), mesh = new THREE.Mesh(GEO.quad(), m); mesh.frustumCulled = false; g.add(mesh); return m; });
    const prev = r.getRenderTarget();
    warmRT ||= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    try {
      // compile for an offscreen HDR target, which is what the pipeline renders into
      r.setRenderTarget(warmRT);
      r.compile(g, B.camera, B.scene);
      r.compile(S.root, B.camera, B.scene);
    } finally { r.setRenderTarget(prev); mats.forEach(freeMat); }
  } catch (e) { console.warn('vfx prewarm failed', e); }
}

const guard = (fn) => (B, s, ...rest) => {
  if (clock.skip || !B?.scene || !s?.c?.obj) return null;
  try { stageOf(B); return fn(B, s, ...rest).catch((e) => { console.error('vfx', e); }); } catch (e) { console.error('vfx', e); return null; }
};

// Optional set pieces. Each returns a promise when handled, or null to use the classic version.
// B = Battle, s = side ({ c, home, h, r, cy, s, mine, b }).
export const setPieces = {
  sendOut: guard(P.sendOut),      // ball has arrived; reveal s.c.obj (currently hidden) at scale s.s
  surgeCharge: guard(P.surgeCharge), // ~1s charge-up before a Surge move
  impact: (B, A, D, info) => { if (clock.skip || !B?.scene || !A?.c || !D?.c) return; try { P.impact(B, A, D, info || {}); } catch (e) { console.error('vfx', e); } },
  faint: guard(P.faint),
  victory: guard(P.victory),
  update: (B, dt) => { const S = B && peekStage(B); if (S) S.update(Math.max(0, Math.min(dt || 0, 0.1))); },
  cleanup: (B) => { if (!B) return; dropStage(B); U.uDim.value = 0; U.uWave.value.set(0, 0, 0, 0); },
};
