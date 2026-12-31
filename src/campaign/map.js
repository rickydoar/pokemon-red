import { G } from '../state.js';
import { onUITick } from '../ui.js';
import { warmMap } from '../hd/play/map.js';
import { AREAS } from './registry.js';
import { areaMap, concealed, exitsOf, isShut, blockShown, padShown, drawExit, drawBlock, drawPad, drawService, drawFound } from './atlas/area.js';
import { travelSpots } from './atlas/places.js';
import { warmRegion } from './atlas/paint.js';
import { openAtlas } from './atlas/screen.js';

// Minimap for campaign areas and the overview map of all Kanto. The pieces live in ./atlas/.

export { mapPos, visit } from './atlas/places.js';
export { concealed };

// Paint the region a slice at a time once the first chapter's painting is done and this map is reachable.
let warm = false, wait = 0;
onUITick(() => {
  if (warm || G.noRender || G.manual || G.trailer || G.mode !== 'play' || !G.S) return;
  if (!G.area?.camp && !G.S.flags.ending) return;
  if ((wait -= 1) > 0) return;
  if (!warmMap(0)) { wait = 30; return; }
  warm = warmRegion(1);
});

const live = new WeakMap();
/** Markers that change during play, refreshed a few times a second. */
function markers(A) {
  const now = performance.now(); let m = live.get(A);
  if (m && now - m.t < 400 && !G.manual) return m;
  const D = A.camp;
  m = {
    t: now,
    exits: exitsOf(A).map((e) => ({ ...e, shut: e.p ? isShut(e.p) : false })),
    blocks: D.blocks.filter((b) => blockShown(A, b)),
    pads: (D.pads || []).filter((p) => padShown(A, p)),
  };
  live.set(A, m); return m;
}

/** Paints an area's map ahead of time, while the screen is still dark. */
export function prepareMap(A) {
  if (!A?.camp || G.noRender || G.trailer || (A.indoor && !A.cave)) return;
  try { areaMap(A); } catch (e) { console.warn(e); }
}

/** Draws the ground and fixed markers of a campaign area into the minimap. */
export function drawAreaMap(g, A, tx, ty, k, W) {
  const b = areaMap(A), u = W / 180, P = G.player, R = W / 2 / k + 4;
  g.fillStyle = b.bg; g.fillRect(0, 0, W, W);
  if (b.back && (P.x - R < b.x0 + 8 || P.z - R < b.z0 + 8 || P.x + R > b.x0 + b.w - 8 || P.z + R > b.z0 + b.h - 8)) g.drawImage(b.back.cv, tx(b.back.x0), ty(b.back.z0), b.back.w * k, b.back.h * k);
  // blit only the visible window
  const sx = b.cv.width / b.w, x0 = Math.max(b.x0, P.x - R), z0 = Math.max(b.z0, P.z - R), x1 = Math.min(b.x0 + b.w, P.x + R), z1 = Math.min(b.z0 + b.h, P.z + R);
  if (x1 > x0 && z1 > z0) g.drawImage(b.cv, (x0 - b.x0) * sx, (z0 - b.z0) * sx, (x1 - x0) * sx, (z1 - z0) * sx, tx(x0), ty(z0), (x1 - x0) * k, (z1 - z0) * k);
  drawFound(g, A, tx, ty, k, u);
  const m = markers(A), vis = (x, z) => Math.abs(x - P.x) < R && Math.abs(z - P.z) < R;
  for (const p of m.pads) if (vis(p.at[0], p.at[1])) drawPad(g, tx(p.at[0]), ty(p.at[1]), 3.6 * u);
  for (const o of m.blocks) if (vis(o.x, o.z)) drawBlock(g, o, tx(o.x), ty(o.z), 3.6 * u);
  for (const e of m.exits) {
    if (e.door) { if (vis(e.door.x, e.door.z)) drawService(g, e.kind, tx(e.door.x), ty(e.door.z), 4.6 * u); continue; }
    if (vis(e.x, e.z)) drawExit(g, tx(e.x), ty(e.z), e.yaw, 5.5 * u, e.shut);
  }
}

/** Every encounter table of the campaign, for the Pokédex. */
export function habitats() {
  const out = [];
  for (const D of Object.values(AREAS)) {
    for (const z of D.zoneList) if (z.enc) out.push(z);
    for (const t of D.trails) if (t.enc) out.push({ name: t.name && t.kind !== 'hidden' ? t.name : D.name, enc: t.enc });
    if (D.surfTable) out.push(D.surfTable);
  }
  return out;
}

export const travelList = () => travelSpots().map(({ id, name }) => ({ id, name }));

/** Overview of the whole region, with a local view and fast travel. */
export async function regionMap() { await openAtlas(); }
