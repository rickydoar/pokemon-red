// Preview a creature: ?s=mon&id=pikachu[&shiny][&ref=1]
// lab.view(angle, zoom) orbits; lab.pose(name, t) freezes a clip at t seconds.
import { makeCreature } from '/src/models.js';
export default async (lab) => {
  lab.sky(); lab.ground(0x7d9a50);
  const c = (lab.c = makeCreature(lab.q.get('id'), lab.q.has('shiny'))); lab.scene.add(c.obj);
  if (!c.hd) throw new Error('creature failed to load');
  if (lab.q.has('ref')) { const r = makeCreature('squirtle'); r.obj.position.x = -(c.radius + 0.7); lab.scene.add(r.obj); lab.onUpdate((dt) => r.update(dt)); }
  lab.frozen = false;
  lab.view = (a = 0.6, zoom = 1, el = 0.15) => { const s = Math.max(c.height, c.radius * 1.6), d = (s * 2.6) / zoom, y = c.center; lab.look([Math.sin(a) * d, y + d * el, Math.cos(a) * d], [0, y, 0], 35); };
  lab.pose = async (name, t, o) => { lab.frozen = false; for (let i = 0; i < 40; i++) c.update(0.05); const d = c.play(name, o); for (let x = 0; x < t; x += 1 / 30) c.update(1 / 30); lab.frozen = true; return d; };
  lab.view();
  lab.onUpdate((dt) => { if (!lab.frozen) c.update(dt); });
};
