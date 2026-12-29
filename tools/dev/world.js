// Preview the overworld without the game: ?s=world
import { buildOverworld } from '/src/world.js';
import { preloadWorld } from '/src/hd/world/geo.js';
import { NPCS } from '/src/story.js';
import { makeHuman } from '/src/models.js';
export default async (lab) => {
  await preloadWorld();
  const t = performance.now(), A = (lab.A = buildOverworld()); console.log('world built in', Math.round(performance.now() - t), 'ms');
  for (const n of NPCS) if (n.prop === 'sign') (await import('/src/world.js')).groundSign(A, n.x, n.z, n.yaw, n.text);
  lab.scene = A.scene; const red = (lab.red = makeHuman('red')); A.scene.add(red.obj);
  // Third-person view at (x,z); yaw 0 looks north.
  lab.at = (x, z, yaw = 0, dist = 5.6, pitch = 0.17) => { const y = A.ground(x, z); red.obj.position.set(x, y, z); red.obj.rotation.y = yaw + Math.PI; const c = Math.cos(pitch) * dist; lab.look([x + Math.sin(yaw) * c, y + 1.45 + Math.sin(pitch) * dist, z + Math.cos(yaw) * c], [x, y + 1.45, z], 55); A.update(5, lab.clock.t, lab.camera); };
  lab.at(0, 30);
  lab.onUpdate((dt, t) => { red.update(dt); A.update(dt, t, lab.camera); });
};
