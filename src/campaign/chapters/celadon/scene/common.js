import { G } from '../../../../state.js';
import { Kit } from '../../../../hd/town/kit.js';
import { mesh } from '../../../../hd/town/mat.js';

// Plumbing shared by every Celadon scene. Layout `solids` become colliders here, before any
// scenery is built, so collision never depends on quality or on who dressed the area.

/** A standalone mesh built with the town Kit, for moving or switchable props. */
export function prop(fn, seed = 7) { const K = new Kit(seed); fn(K); return mesh(K); }

/** Gives an obstacle its own model. Call from build() or after(); the model hides once opened. */
export function blockModel(ctx, id, fn) {
  const b = ctx.D.blocks.find((q) => q.id === id);
  if (b) b.model = () => prop(fn);
}

/** Shows `obj` only while test() holds. */
export function showWhen(ctx, obj, test) {
  const up = () => { obj.visible = !!G.S && !!test(); };
  up(); ctx.part({ object: obj, update: up });
  return obj;
}

const held = (k) => !!(k && (G.S?.flags[k] || G.S?.bag[k]));

function colliders({ A, D, take }) {
  A.switches = [];
  for (const s of D.solids || []) {
    if (s.r) { A.circ(s.x, s.z, s.r, s.tall || 0); take(s.x, s.z, s.r + 0.5); }
    else { A.rect(s.x, s.z, s.hw, s.hd, s.ry || 0, s.tall || 0); take(s.x, s.z, Math.max(s.hw, s.hd) + 0.5); }
    if (s.off) A.switches.push([A.cols[A.cols.length - 1], s.off]);
  }
  for (const [x, z, r] of D.keep || []) take(x, z, r);
}

const onArrive = (A, fn) => { const prev = A.arrive; A.arrive = () => { fn(); prev?.(); }; };

// Switches off solids tied to a flag and rebuilds the cached navigation grid whenever an
// obstacle opens or closes. The builder defines A.syncBlocks after the scene, so hook it on arrival.
function navRefresh(A) {
  const key = A.navKey;
  let gen = 0, last = '';
  const sync = () => {
    for (const [c, k] of A.switches) c.off = held(k);
    const now = A.camp.blocks.map((b) => +(held(b.key) || held(b.until))).join('') + A.switches.map(([c]) => +c.off).join('');
    if (now !== last) { last = now; gen++; }
  };
  A.navKey = () => { sync(); return gen * 2 + (key ? key() : 0); };
  let hooked = false;
  onArrive(A, () => {
    if (!hooked && A.syncBlocks) { hooked = true; const base = A.syncBlocks; A.syncBlocks = () => { base(); sync(); }; }
    sync();
  });
  sync();
}

function lockCam(A) {
  const m = A.cam?.maxYaw;
  if (!A.dungeon || m === undefined) return;
  onArrive(A, () => { if (G.cam) G.cam.yaw = 0; });
  A.updaters.push(() => { if (G.area === A && G.cam && !G.freeCam) G.cam.yaw = Math.max(-m, Math.min(m, G.cam.yaw)); });
}

/** Wraps an area's scene with the shared plumbing. */
export function wrap(scene = {}) {
  return {
    ...scene,
    build(ctx) { colliders(ctx); scene.build?.(ctx); },
    after(ctx) { scene.after?.(ctx); if (ctx.D.blocks.length || ctx.A.switches.length) navRefresh(ctx.A); lockCam(ctx.A); },
  };
}
