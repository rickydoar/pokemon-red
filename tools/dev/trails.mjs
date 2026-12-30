// Screenshots along side trails: SET=forest [ONLY=id,id] [VIEWS=x,z,yaw;x,z,yaw] node tools/dev/shot.mjs '?debug' /tmp/out tools/dev/trails.mjs
import { enter } from './game.mjs';
import { TRAILS, alongTrail } from '../../src/explore/trails.js';

export default async (api) => {
  const only = process.env.ONLY?.split(','), views = [];
  if (process.env.VIEWS) process.env.VIEWS.split(';').forEach((v, i) => { const [x, z, yaw] = v.split(',').map(Number); views.push({ name: 'view' + i, x, z, yaw }); });
  else for (const t of TRAILS) {
    if ((process.env.SET && t.set !== process.env.SET) || (only && !only.includes(t.id))) continue;
    const S = alongTrail(t, 1);
    for (const u of [0.25, 0.7]) { const p = S[Math.floor(S.length * u)], q = S[Math.min(S.length - 1, Math.floor(S.length * u) + 6)]; views.push({ name: `${t.id}-${u * 100}`, x: p.x, z: p.z, yaw: Math.atan2(q.x - p.x, q.z - p.z) }); }
  }
  await enter(api, { x: views[0].x, z: views[0].z, yaw: views[0].yaw });
  for (const v of views) {
    await api.eval(async (v) => { DBG.place('world', v.x, v.z, v.yaw); await DBG.adv(0.5); DBG.G.npcs.forEach((n) => (n.sight = 0)); await DBG.adv(1); document.getElementById('banner')?.replaceChildren(); }, v);
    await api.eval(() => { DBG.draw(); DBG.draw(); });
    await api.shot(v.name);
  }
};
