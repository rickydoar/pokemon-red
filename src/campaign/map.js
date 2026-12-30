import { G } from '../state.js';
import { ZONES as OLD_ZONES, BUILDINGS } from '../map.js';
import { modal, esc, fmt, icon } from '../ui.js';
import { AREAS, ZONES } from './registry.js';
import { LINKS, CENTERS } from './world.js';
import { WORLD_PORTALS } from './route.js';
import { mapTally, zoneTally } from '../hd/explore/ui.js';

// Minimap for campaign areas and the overview map of all Kanto.

const cache = new WeakMap();
function base(A) {
  let b = cache.get(A); if (b) return b;
  const D = A.camp, m = 20, x0 = D.box[0] - m, z0 = D.box[1] - m, w = D.box[2] - D.box[0] + m * 2, h = D.box[3] - D.box[1] + m * 2;
  const k = Math.min(2, 700 / Math.max(w, h)), cv = document.createElement('canvas'); cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
  const g = cv.getContext('2d'), img = g.createImageData(cv.width, cv.height), F = A.field;
  for (let j = 0; j < cv.height; j++) for (let i = 0; i < cv.width; i++) {
    const x = x0 + i / k, z = z0 + j / k, e = D.open.d(x, z, 8); let c;
    if (F) {
      const wet = F.height(x, z) < F.waterY;
      c = wet ? [60, 130, 200] : D.roadSet.d(x, z, 2) < 0 || F.mask('pave', x, z) > 0.5 ? [222, 204, 160] : F.mask('tall', x, z) > 0.5 ? [70, 140, 60] : F.mask('sand', x, z) > 0.5 ? [230, 214, 160] : e < 0 ? [130, 186, 96] : [70, 120, 70];
      if (!D.deckSet.empty && D.deckSet.d(x, z) < 0) c = [170, 130, 90];
    } else c = e < 0 ? [120, 112, 140] : [20, 20, 34];
    const o = (j * cv.width + i) * 4; img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  for (const q of D.buildings) { g.save(); g.translate((q.x - x0) * k, (q.z - z0) * k); g.rotate(-q.ry); g.fillStyle = '#' + q.roof.toString(16).padStart(6, '0'); g.fillRect(-q.w / 2 * k, -q.d / 2 * k, q.w * k, q.d * k); g.restore(); }
  for (const p of Object.values(D.portals)) { g.fillStyle = '#fff'; g.beginPath(); g.arc((p.x - x0) * k, (p.z - z0) * k, 2.5 * k, 0, 7); g.fill(); }
  cache.set(A, (b = { cv, x0, z0, w, h, bg: F ? '#467846' : '#141422' }));
  return b;
}
export function drawAreaMap(g, A, tx, ty, k, W) {
  const b = base(A); g.fillStyle = b.bg; g.fillRect(0, 0, W, W); g.drawImage(b.cv, tx(b.x0), ty(b.z0), b.w * k, b.h * k);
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

const OLD_CENTERS = { v_center: 'Viridian City', p_center: 'Pewter City', m_center: 'Mt. Moon Foothills', c_center: 'Cerulean City' };
const root = (id) => { let D = AREAS[id]; while (D && !D.land && D.parent && AREAS[D.parent] && D.kind !== 'dungeon') D = AREAS[D.parent]; while (D && D.parent && AREAS[D.parent]?.name === D.name) D = AREAS[D.parent]; return D; };
export function mapPos(id, x, z) {
  if (id === 'world') return { x, z };
  if (AREAS[id]) { const D = root(id); return { x: D.x, z: D.z }; }
  if (id === 'cave') return { x: 183, z: -214 };
  const b = BUILDINGS.find((q) => q.to === id); return b ? { x: b.x, z: b.z } : { x: 0, z: 150 };
}
export const travelList = () => [
  ...Object.entries(OLD_CENTERS).map(([id, name]) => ({ id, name })),
  ...Object.entries(CENTERS).map(([z, id]) => ({ id, name: ZONES[z]?.name || AREAS[AREAS[id].parent]?.name || id })),
].filter((t) => G.S.flags['v_' + t.id]);

/** Overview of the whole region. Resolves to an area id to travel to. */
export async function regionMap(zoneInfo) {
  const o = G.objective || { t: '' }, A = G.area, here = A.camp ? G.zone : null, TP = travelList();
  const me = mapPos(A.id, G.player.x, G.player.z), goal = o.area && !o.free ? mapPos(o.area, o.x, o.z) : null;
  const go = await modal('Map of Kanto', 'screen mapm kmap', () => `<div class="mcols"><div class="mapbox"><canvas class="bigmap" width="900" height="800"></canvas>${mapTally()}</div>
    <div class="mside"><div class="minfo">${here ? zoneInfo(here, here) + zoneTally(here.id) : ''}</div><div class="mobj">${icon('diamond')}<div><small>Objective</small><b>${esc(fmt(o.t))}</b></div></div><h4>${G.S.bag.hm_fly ? 'Fly' : 'Fast travel'}</h4><div class="mtravel scroll">${TP.map((t, n) => `<button data-i="${t.id}" class="mcmd" style="--c:#ec4a3c;--n:${n}"><span>${icon('heal')}</span>${esc(t.name)}</button>`).join('')}</div><button data-i="close" class="act quiet">Close</button></div></div>`,
  (i, a) => a.close(i), { ico: 'map', kicker: 'Region', after: (a) => {
    const cv = a.body.querySelector('canvas'), g = cv.getContext('2d'), tx = (x) => 60 + (x + 200) * 1.0, ty = (z) => 40 + (z + 330) * 1.05;
    g.fillStyle = '#2a6aa8'; g.fillRect(0, 0, 900, 800); g.lineCap = 'round';
    const line = (p, q, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(tx(p.x), ty(p.z)); g.lineTo(tx(q.x), ty(q.z)); g.stroke(); };
    for (const z of OLD_ZONES) for (let i = 0; i < z.pts.length - 1; i++) line({ x: z.pts[i][0], z: z.pts[i][1] }, { x: z.pts[i + 1][0], z: z.pts[i + 1][1] }, '#d8c8a0', 10);
    const tops = Object.values(AREAS).filter((D) => root(D.id) === D);
    for (const l of LINKS) { const p = l.a === 'world' ? WORLD_PORTALS[l.id] : root(l.a), q = root(l.b); if (p && q && p !== q) line(p, q, '#d8c8a0', 10); }
    const dot = (p, name, c) => { g.fillStyle = c; g.beginPath(); g.arc(tx(p.x), ty(p.z), 9, 0, 7); g.fill(); g.font = 'bold 16px sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#10203a'; g.strokeText(name, tx(p.x), ty(p.z) - 14); g.fillStyle = '#fff'; g.fillText(name, tx(p.x), ty(p.z) - 14); };
    for (const z of OLD_ZONES) if (z.town) dot({ x: z.pts[0][0], z: z.pts[0][1] }, z.name, '#f0a040');
    for (const D of tops) dot(D, D.name, D.land ? '#f0a040' : '#a090c0');
    if (goal) { g.fillStyle = '#ffc93c'; g.beginPath(); g.arc(tx(goal.x), ty(goal.z), 14, 0, 7); g.fill(); }
    g.fillStyle = '#ef4b3f'; g.beginPath(); g.arc(tx(me.x), ty(me.z), 8, 0, 7); g.fill();
  } });
  if (go && go !== 'close') await G.warp(go);
}
