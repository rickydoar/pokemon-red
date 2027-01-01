import { Area } from '../../map.js';
import { G } from '../../state.js';
import { guardArea } from '../../nav.js';
import { buildMissingnoScene } from '../../missingno/scene.js';
import { buildSign } from '../../hd/town.js';
import { buildLand } from './land.js';
import { buildJumps, jumpScene } from '../jumps/build.js';
import { buildInteriorShell } from './interior.js';
import { makeBlock } from './props.js';
import { SCENES } from '../scenes.js';
import { held } from '../route.js';

// Turns a campaign area definition into a playable Area.

const isOpen = (b) => !!(G.S?.flags[b.key] || (b.until && held(b.until)));

export function buildArea(D, standard) {
  let A;
  if (D.standard) {
    A = standard(D.id, D.standard);
    Object.assign(A, { camp: D, name: D.name, out: { kind: D.standard, x: 0, z: 0 } });
    A.land = A.inside; A.onWater = () => false; A.ashore = () => true;
    return guardArea(A);
  }
  A = new Area(D.id);
  Object.assign(A, { camp: D, name: D.name, sub: D.sub || '', biome: D.biome });
  const inset = D.land ? 0 : 0.4;
  const deck = (x, z) => !D.deckSet.empty && D.deckSet.d(x, z) < 0;
  const wet = (x, z) => !D.waterSet.empty && D.waterSet.d(x, z) < 0.3;
  const surf = (x, z) => !D.surfSet.empty && D.surfSet.d(x, z) < -0.5;
  A.land = (x, z) => deck(x, z) || (D.walk.d(x, z, 4) < -inset && !wet(x, z));
  A.onWater = (x, z) => surf(x, z) && !deck(x, z) && (wet(x, z) || D.walk.d(x, z, 4) >= -inset);
  A.ashore = (x, z) => deck(x, z) || (D.walk.d(x, z, 4) < -inset - 0.6 && (D.waterSet.empty || D.waterSet.d(x, z) > 1));
  A.inside = (x, z) => A.land(x, z) || (G.campaign?.surfing && G.area === A && A.onWater(x, z));
  A.navInside = (x, z) => A.land(x, z) || (held('hm_surf') && A.onWater(x, z));
  A.navKey = () => (D.surfSet.empty ? 0 : held('hm_surf') ? 1 : 0);
  const [x0, z0, x1, z1] = D.box, span = Math.max(x1 - x0, z1 - z0);
  A.navBox = [x0 - 1, z0 - 1, x1 + 1, z1 + 1, D.navStep || (D.land ? 1 : span > 50 ? 0.5 : 0.25)];
  A.farOutside = (x, z, m) => D.walk.d(x, z, m + 3) > m + 2 && D.surfSet.d(x, z, m + 3) > m + 2;
  A.spawn = { ...D.start };
  A.keepPockets = !!D.pockets;

  const scene = SCENES[D.id] || {}, models = D.blocks.map((b) => b.model);
  if (D.land) buildLand(A, D, jumpScene(D, scene)); else buildInteriorShell(A, D, scene);

  buildMissingnoScene(A, D);
  for (const n of D.signs || []) buildSign(A, n.x, n.z, n.yaw, n.text);

  // obstacles
  A.blockViews = new Map();
  const cols = D.blocks.map((b) => {
    const c = b.box ? { x: b.x, z: b.z, hw: b.box[0], hd: b.box[1], ry: b.yaw || 0, c: Math.cos(b.yaw || 0), s: Math.sin(b.yaw || 0), tall: 0 } : { x: b.x, z: b.z, r: b.r, tall: 0 };
    // routes lead through obstacles, so the walker meets them; `navDoors` areas route around shut ones
    c.passable = !D.navDoors;
    A.addCol(c);
    const v = G.noRender ? null : makeBlock(A, b); if (v) A.blockViews.set(b, v);
    return [b, c];
  });
  A.syncBlocks = () => { for (const [b, c] of cols) { c.off = isOpen(b); A.blockViews.get(b)?.reset(c.off); } };
  if (D.navDoors) A.navKey = () => cols.map(([, c]) => (c.off ? 1 : 0)).join(''); // shut doors send routes around
  else A.navBlocked = (x, z, r) => { for (const [ox, oz] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) for (const c of A.near(x + ox * r, z + oz * r)) if (!c.passable && A.hitTest(c, x, z, r)) return true; return false; };
  buildJumps(A, D);
  A.syncBlocks();
  if (D.tick) A.updaters.push((dt) => { if (G.area === A && G.mode === 'play') D.tick(G.campaign.api, dt, A); });
  // models a scene hung on the shared definition would keep this build alive
  A.unbuild = () => D.blocks.forEach((b, i) => { if (b.model !== models[i]) { if (models[i]) b.model = models[i]; else delete b.model; } });
  return guardArea(A);
}
