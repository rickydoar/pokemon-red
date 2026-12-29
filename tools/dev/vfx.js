// Preview move effects: /tools/dev/index.html?s=vfx&a=squirtle&d=charmander then lab.go('ember', surge, foe)
import * as THREE from 'three';
import { Area } from '/src/map.js';
import { Director } from '/src/hd/director.js';
import { buildHDArena } from '/src/hd/arena.js';
import { makeCreature } from '/src/models.js';
import { MOVES, DEX } from '/src/data.js';
import { stageOf, V } from '/src/hd/vfx/stage.js';
import { runMove } from '/src/hd/vfx/run.js';
import * as VX from '/src/hd/vfx/index.js';

export default async (lab) => {
  const A = new Area('a'); A.scene = lab.scene; A.dust = 0x9a8a68;
  if (lab.q.has('arena')) buildHDArena(A); else { lab.sky(); lab.ground(0x7d9a50); A.updaters = []; }
  const cam = lab.camera;
  const B = { scene: lab.scene, camera: cam, arena: A, camPos: V(10, 4, 10), camLook: V(), tPos: V(10, 4, 10), tLook: V(), fov: 45, tFov: 45, sh: 0, gap: 4.3, sides: [],
    shake(v) { this.sh = Math.max(this.sh, v); }, light() {},
    shot(kind, a, d, cut = true) { this.director.shot(kind, a, d, cut); },
    other(s) { return s === this.P ? this.E : this.P; } };
  const mk = (id, mine) => { const c = makeCreature(id); const k = Math.min(1.8, 3.4 / c.height); const s = { c, s: c.scale * k, h: c.height * k, r: Math.max(0.7, c.radius * k), cy: c.center * k, mine, home: V(0, 0, mine ? 4.3 : -4.3), b: { m: { id } } }; c.obj.position.copy(s.home); c.obj.rotation.y = mine ? Math.PI : 0; c.obj.scale.setScalar(s.s); lab.scene.add(c.obj); B.sides.push(s); return s; };
  B.P = mk(lab.q.get('a') || 'squirtle', true); B.E = mk(lab.q.get('d') || 'charmander', false);
  A.hd = true; B.director = new Director(B); B.humans = []; B.P.c.battle = B.E.c.battle = true; B.shot('idle', B.P, B.E);
  const S = stageOf(B);
  lab.B = B; lab.S = S; lab.MOVES = MOVES;
  lab.go = (id, surge, foe) => { const a = foe ? B.E : B.P, d = B.other(a); lab.done = false; lab.hits = 0; lab.t0 = lab.clock.t; runMove(B, a, d, MOVES[id], surge, () => { lab.hits++; lab.hitT = lab.clock.t - lab.t0; if (S.cur) S.cur.landed = true; d.c.wobble = 1; }).then((r) => { lab.done = true; lab.dur = lab.clock.t - lab.t0; lab.res = r; }); };
  VX.prewarmVFX(B);
  lab.piece = (n) => { lab.done = false; lab.t0 = lab.clock.t; let r; if (n === 'impact') { VX.setPieces.impact(B, B.P, B.E, { heavy: true, crit: true, ko: true, eff: 2 }); r = Promise.resolve(); } else { if (n === 'sendOut') B.P.c.obj.visible = false; r = VX.setPieces[n](B, n === 'faint' ? B.E : B.P, MOVES.hydropump); } r.then(() => { lab.done = true; lab.dur = lab.clock.t - lab.t0; }); };
  lab.clear = () => { S.list.forEach((f) => f.kill()); S.list = []; S.tasks = []; S.P.clear(); S.restore(); };
  lab.onUpdate((dt, t) => {
    B.director.update(dt); cam.updateMatrixWorld();
    for (const s of B.sides) s.c.update(dt);
    S.update(dt); A.update?.(dt, t, cam);
  });
};
