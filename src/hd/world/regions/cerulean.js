// Dressing for the cerulean region: Route 4 and Cerulean City. See ../index.js for the context passed in.
import { makeCtx } from './cerulean/common.js';
import { Water } from './cerulean/water.js';
import { Rocks } from './cerulean/rock.js';
import { Fleet } from './cerulean/boats.js';
import { Cloth } from './cerulean/cloth.js';
import { Leaves } from './cerulean/leaves.js';
import { Paving } from './cerulean/paving.js';
import { buildCave } from './cerulean/cave.js';
import { buildFountain } from './cerulean/fountain.js';
import { buildHarbor } from './cerulean/harbor.js';
import { buildRoute } from './cerulean/route.js';
import { buildCity } from './cerulean/city.js';
import { buildNature, driftingPetals } from './cerulean/nature.js';
import { buildTrails } from '../trails/cerulean.js';

const inBox = (x, z) => x > 240 && x < 345 && z < -155 && z > -246;

export function build(ctx) {
  const X = makeCtx(ctx);
  Object.assign(X, { water: new Water(), rocks: new Rocks(), fleet: new Fleet(), cloth: new Cloth(), leaves: new Leaves(), paving: new Paving() });
  buildCave(X); buildFountain(X); buildHarbor(X); buildRoute(X); buildCity(X); buildTrails(X); buildNature(X);
  X.obj(X.rocks.build()); X.obj(X.fleet.build()); X.obj(X.cloth.build()); X.obj(X.leaves.build()); X.obj(X.paving.build());
  const water = X.obj(X.water.build()), small = ['cerulean-spray', 'cerulean-koi'].map((n) => water.getObjectByName(n)).filter(Boolean);
  small.push(X.obj(driftingPetals(290, -208)));

  // Walkers follow bridge decks; the harbor bridges and their belvederes extend past the walkable edge.
  const { area } = ctx, base = area.ground, inside = area.inside, decks = X.decks, open = decks.filter((d) => d.open);
  const on = (d, x, z) => {
    if (d.r) return Math.hypot(x - d.cx, z - d.cz) < d.r ? d.y : -1e9;
    const dx = x - d.x, dz = z - d.z; if (dx > 9 || dx < -9 || dz > 9 || dz < -9) return -1e9;
    const a = dx * d.c - dz * d.s, b = dx * d.s + dz * d.c;
    return Math.abs(a) < d.hw && Math.abs(b) < d.half + 0.3 ? d.Y(b) : -1e9;
  };
  area.ground = (x, z) => {
    let y = base(x, z);
    if (inBox(x, z)) for (let i = 0; i < decks.length; i++) { const v = on(decks[i], x, z); if (v > y) y = v; }
    return y;
  };
  area.inside = (x, z) => inside(x, z) || (inBox(x, z) && open.some((d) => on(d, x, z) > -1e8));

  X.root.userData.skipped = X.skipped;
  let time = 0;
  const update = (dt, t, cam) => {
    time = Number.isFinite(t) ? t : time + (dt > 0 ? dt : 0);
    for (const f of X.anims) f(time);
    if (!cam) return;
    const p = cam.position;
    for (const [o, far] of X.cull) o.visible = o.position.distanceTo(p) < far;
    const near = Math.hypot(p.x - 280, p.z + 210) < 150;
    for (const m of small) m.visible = near;
  };
  update(0, 0);
  ctx.part({ object: X.root, update });
}
