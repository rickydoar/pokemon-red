import { G } from '../../../../state.js';
import { Kit, FX } from '../../../../hd/town/kit.js';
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

/** Merges many static props into a few chunks, one per `size` metre cell. */
export function batcher(ctx, size = 40, far = 220) {
  const cells = new Map();
  return {
    add(x, z, ry, fn, y) {
      const k = Math.floor(x / size) + ',' + Math.floor(z / size);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push([x, z, ry, fn, y]);
    },
    done() {
      for (const [k, list] of cells) {
        const [i, j] = k.split(',').map(Number), cx = (i + 0.5) * size, cz = (j + 0.5) * size;
        ctx.site.chunk(cx, 0, cz, 0, (C) => { for (const [x, z, ry, fn, y] of list) C.put(x - cx, z - cz, ry, (c) => fn(c.K, c), y); }, far);
      }
      cells.clear();
    },
  };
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

// Stand-in dressing until an area has its own.
const TINT = { hedge: 0x3f7a3a, pool: 0x3a90c0, rail: 0xd04030, cabinets: 0x6a4a9a, fountain: 0xa0b8c8, fountain_s: 0xa0b8c8 };
function placeholder(ctx) {
  const { D } = ctx, b = batcher(ctx, 200);
  for (const s of D.solids || []) b.add(s.x, s.z, s.ry || 0, (K) => {
    const h = s.kind === 'rail' ? 0.4 : s.kind === 'pool' ? 0.3 : s.kind === 'hedge' ? 1.6 : 1.1;
    K.mat(TINT[s.kind] || 0x8a6a50, 'plain');
    if (s.r) K.cyl(0, 0, 0, s.r, s.r, h, 16); else K.box(0, h / 2, 0, s.hw * 2, h, s.hd * 2);
  });
  for (const s of D.slides || []) b.add(s.at[0], s.at[1], 0, (K) => { K.mat(0xffc040, 'plain', FX.glow); K.cyl(0, 0, 0, 0.8, 0.8, 0.05, 12); });
  b.done();
}

/** Wraps an area's scene with the shared plumbing. */
export function wrap(scene = {}) {
  return {
    ...scene,
    build(ctx) { colliders(ctx); (scene.build || placeholder)(ctx); },
    after(ctx) { scene.after?.(ctx); if (ctx.D.blocks.length || ctx.A.switches.length) navRefresh(ctx.A); lockCam(ctx.A); },
  };
}
