import * as THREE from 'three';
import { ctx, U } from '../shared.js';
import { clock } from '../../core.js';
import { stageOf, peekStage, dropStage } from './stage.js';
import { MAT_KINDS, getMat, freeMat } from './mats.js';
import { GEO } from './geo.js';
import { runMove, hasMove, warmMoves } from './run.js';
import * as P from './pieces.js';
import * as ST from '../battle/status.js';
import { shinyEntrance } from '../../shiny/battle.js';
import * as CAP from '../battle/capture.js';
import { glyphsOf, boltPath } from '../battle/glyphs.js';
import { takeBall } from '../battle/ball.js';

export const hasHDMove = hasMove;

// Returns true when it handled the move (and called impact()). `outcome` is described in run.js.
export async function playHDMove(B, A, D, mv, surge, impact, outcome) {
  if (clock.skip || !B?.scene) return false;
  return runMove(B, A, D, mv, surge, impact, outcome);
}

// Called once per battle after the arena is ready, to compile shaders ahead of time.
// `moves` limits extension effects to the listed move ids.
let warmRT;
export function prewarmVFX(B, moves) {
  try {
    if (!B?.scene) return;
    const S = stageOf(B), r = ctx.renderer;
    for (const k of Object.keys(GEO)) GEO[k]();
    if (!r || !B.camera) return;
    const g = new THREE.Group(), mats = MAT_KINDS.map((k) => { const m = getMat(k), mesh = new THREE.Mesh(GEO.quad(), m); mesh.frustumCulled = false; g.add(mesh); return m; });
    glyphsOf(S); boltPath(S, [], 0, 0, 0);
    const ball = takeBall('pokeball'); g.add(ball.obj);
    const ext = warmMoves(B, moves); if (ext) g.add(ext.root);
    const prev = r.getRenderTarget();
    warmRT ||= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    try {
      // compile for an offscreen HDR target, which is what the pipeline renders into
      r.setRenderTarget(warmRT);
      r.compile(g, B.camera, B.scene);
      r.compile(S.root, B.camera, B.scene);
    } finally { r.setRenderTarget(prev); mats.forEach(freeMat); ball.release(); ext?.done(); }
  } catch (e) { console.warn('vfx prewarm failed', e); }
}

const guard = (fn, veil = false) => (B, s, ...rest) => {
  if (clock.skip || !B?.scene || !s?.c?.obj) return null;
  try { const S = stageOf(B), p = fn(B, s, ...rest).catch((e) => { console.error('vfx', e); }); return veil ? S.during(p) : p; } catch (e) { console.error('vfx', e); return null; }
};

// Optional set pieces. Each returns a promise when handled, or null to use the classic version.
// B = Battle, s = side ({ c, home, h, r, cy, s, mine, b }).
export const setPieces = {
  sendOut: guard(P.sendOut, true),      // ball has arrived; reveal s.c.obj (currently hidden) at scale s.s
  surgeCharge: guard(P.surgeCharge), // ~1s charge-up before a Surge move
  impact: (B, A, D, info) => { if (clock.skip || !B?.scene || !A?.c || !D?.c) return; try { P.impact(B, A, D, info || {}); } catch (e) { console.error('vfx', e); } },
  faint: guard(P.faint),
  victory: guard(P.victory),
  toss: guard(CAP.toss),          // (B, s, { show }) trainer throws; resolves when the ball lands
  recall: guard(CAP.recall),
  capture: guard(CAP.capture),    // (B, s, { item, ok, n }) resolves to a cleanup fn on success
  status: guard(ST.status, true),       // (B, s, 'par'|'psn'|'brn'|'slp'|'conf'|'flinch'|'wake'|'calm', 'on'|'tick')
  stat: guard(ST.stat, true),           // (B, s, statKey, delta)
  heal: guard(ST.heal, true),           // (B, s, kind, drainSource)
  levelUp: guard(ST.levelUp, true),
  miss: guard(ST.miss),           // (B, defender, attacker, mv)
  immune: guard(ST.immune, true),
  shiny: guard(shinyEntrance, true),
  escape: guard(ST.escape),
  arrive: guard(ST.arrive),
  land: guard(ST.land),
  arm: guard(ST.arm),
  update: (B, dt) => {
    const S = B && peekStage(B); if (!S) return;
    dt = Math.max(0, Math.min(dt || 0, 0.1));
    if (dt > 0 && !clock.skip) { try { ST.ambient(B, S, dt); if (B.armed && B.P) ST.armed(S, B.P, dt); } catch (e) { console.error('vfx', e); } }
    S.update(dt);
  },
  cleanup: (B) => { if (!B) return; dropStage(B); U.uDim.value = 0; U.uWave.value.set(0, 0, 0, 0); },
};
