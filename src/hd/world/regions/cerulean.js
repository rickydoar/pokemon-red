// Dressing for the cerulean region: Route 4 and Cerulean City. See ../index.js for the context passed in.
import { makeCtx } from './cerulean/common.js';
import { Rocks } from './cerulean/rock.js';
import { Fleet } from './cerulean/boats.js';
import { buildCave } from './cerulean/cave.js';
import { buildFountain } from './cerulean/fountain.js';
import { buildHarbor } from './cerulean/harbor.js';
import { buildRoute } from './cerulean/route.js';
import { buildCity } from './cerulean/city.js';
import { buildNature } from './cerulean/nature.js';

export function build(ctx) {
  const X = makeCtx(ctx);
  X.rocks = new Rocks(); X.fleet = new Fleet();
  buildCave(X); buildFountain(X); buildHarbor(X); buildRoute(X); buildCity(X); buildNature(X);
  X.obj(X.rocks.build()); X.obj(X.fleet.build());
  const water = X.obj(X.water.build()), spray = water.getObjectByName('cerulean-spray');

  // let walkers follow bridge decks and the raised quay
  const base = ctx.area.ground, decks = X.decks;
  ctx.area.ground = (x, z) => {
    const g = base(x, z);
    if (x < 240 || x > 345 || z < -246 || z > -165) return g;
    let y = g;
    for (let i = 0; i < decks.length; i++) {
      const d = decks[i];
      if (d.fn) { const v = d.fn(x, z); if (v > y) y = v; continue; }
      const dx = x - d.x, dz = z - d.z; if (dx > 8 || dx < -8 || dz > 8 || dz < -8) continue;
      const a = dx * d.c - dz * d.s, b = dx * d.s + dz * d.c;
      if (Math.abs(a) < d.hw && Math.abs(b) < d.half) { const v = d.Y(b); if (v > y) y = v; }
    }
    return y;
  };

  X.root.userData.skipped = X.skipped;
  let time = 0;
  const update = (dt, t, cam) => {
    time = Number.isFinite(t) ? t : time + (dt > 0 ? dt : 0);
    for (const f of X.anims) f(time);
    if (!cam) return;
    const p = cam.position;
    for (const [o, far] of X.cull) o.visible = o.position.distanceTo(p) < far;
    if (spray) spray.visible = Math.hypot(p.x - 285, p.z + 210) < 160;
  };
  update(0, 0);
  ctx.part({ object: X.root, update });
}
