// Preview sample areas of the campaign land builder: ?s=land&t=meadow&v=main
// ?s=land&area=k_route5 previews a real campaign area instead.
import { define, AREAS } from '/src/campaign/registry.js';
import { buildArea } from '/src/campaign/build/index.js';
import { SCENES, loadScenes } from '/src/campaign/scenes.js';
import { makeHuman } from '/src/models.js';
import { SAMPLES } from './land-samples.js';

export default async (lab) => {
  lab.preload = (name) => (SAMPLES[name] ? null : loadScenes(name));
  const red = makeHuman('red'), real = { ...AREAS };
  let views = {};
  lab.samples = Object.keys(SAMPLES);
  lab.load = (name) => {
    let D;
    if (SAMPLES[name]) { const [id, { views: v, ...def }] = SAMPLES[name]; views = v; D = define(id, structuredClone(def)); }
    else {
      D = AREAS[name] = real[name]; const { x, z } = D.start, b = D.box, cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2;
      views = { main: [x, z, x + Math.sin(D.yaw) * 10, z + Math.cos(D.yaw) * 10] };
      for (const p of Object.values(D.portals)) if (!p.door) views[p.link] = [p.x + Math.sin(p.yaw) * 12, p.z + Math.cos(p.yaw) * 12, p.x, p.z, 6, 0.2];
      views.high = [cx, cz, cx, cz - 10, Math.max(b[2] - b[0], b[3] - b[1]) * 0.9, 0.6];
    }
    // samples borrow real area ids but not their scenery
    const own = SAMPLES[name] && SCENES[D.id]; if (own) delete SCENES[D.id];
    const t = performance.now(), A = (lab.A = buildArea(D));
    if (own) SCENES[D.id] = own;
    lab.ms = Math.round(performance.now() - t);
    A.world.cull.flush?.();
    A.scene.add(red.obj); lab.scene = A.scene;
    lab.views = Object.keys(views);
    lab.view(lab.views[0]);
    return { ms: lab.ms, views: lab.views, stages: A.world.stages };
  };
  lab.at = (x, z, tx, tz, dist = 5.6, pitch = 0.17) => {
    const A = lab.A, y = A.ground(x, z), yaw = Math.atan2(x - tx, z - tz), c = Math.cos(pitch) * dist;
    red.obj.position.set(x, y, z); red.obj.rotation.y = yaw + Math.PI; red.obj.visible = dist < 30;
    const cx = x + Math.sin(yaw) * c, cz = z + Math.cos(yaw) * c;
    lab.look([cx, Math.max(y + 1.45 + Math.sin(pitch) * dist, A.ground(cx, cz) + 1), cz], [x, y + 1.45, z], 55);
    lab.camera.updateMatrixWorld();
    A.update(5, lab.clock.t, lab.camera);
  };
  lab.view = (v) => lab.at(...(Array.isArray(v) ? v : views[v]));
  /** Draw calls and triangles of one frame, every pass included. */
  lab.cost = (detail) => {
    const r = lab.renderer, orig = r.renderBufferDirect, by = {};
    let calls = 0, tris = 0;
    r.renderBufferDirect = function (cam, sc, g, m, o, grp) {
      const c0 = r.info.render.calls, t0 = r.info.render.triangles;
      orig.call(this, cam, sc, g, m, o, grp);
      const c = r.info.render.calls - c0, t = r.info.render.triangles - t0;
      calls += c; tris += t;
      if (detail) { let top = o; while (top.parent && !top.parent.isScene && top.parent !== lab.A.world.root) top = top.parent; const k = (top.name || o.name || top.type); const b = (by[k] ||= [0, 0]); b[0] += c; b[1] += Math.round(t); }
    };
    try { lab.draw(); } finally { r.renderBufferDirect = orig; }
    return { calls, tris: Math.round(tris), ...(detail ? { by } : {}) };
  };
  const first = lab.q.get('area') || lab.q.get('t') || 'meadow';
  await lab.preload(first); lab.load(first);
  if (lab.q.get('v')) lab.view(lab.q.get('v'));
  lab.onUpdate((dt, t) => { red.update(dt); lab.A.update(dt, t, lab.camera); });
};
