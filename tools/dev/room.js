// Preview an interior or arena: ?s=room&room=lab  or  ?s=room&arena=forest
import { buildInterior } from '/src/interiors.js';
import { getArena, loadArena } from '/src/arena.js';
import { makeHuman, makeCreature } from '/src/models.js';
export default async (lab) => {
  if (lab.q.get('arena')) await loadArena(lab.q.get('arena'));
  const ar = lab.q.get('arena'), A = (lab.A = ar ? getArena(ar) : buildInterior(lab.q.get('room') || 'lab'));
  lab.scene = A.scene; const ents = [];
  const put = (e, x, z, yaw, k = 1) => { e.obj.position.set(x, A.ground(x, z), z); e.obj.rotation.y = yaw; e.obj.scale.multiplyScalar(k); A.scene.add(e.obj); ents.push(e); return e; };
  if (ar) { put(makeCreature('squirtle'), 0, 4.3, Math.PI, 1.8); put(makeCreature('charmander'), 0, -4.3, 0, 1.8); lab.look([3.5, 1.6, 9], [-1, 1.2, -2], 40); }
  else { put(makeHuman('red'), A.spawn?.x ?? 0, (A.spawn?.z ?? 30) - 2, Math.PI); lab.look([0, 8, 9], [0, 1.4, -1], 50); }
  lab.onUpdate((dt, t) => { for (const e of ents) e.update(dt); A.update(dt, t, lab.camera); });
};
