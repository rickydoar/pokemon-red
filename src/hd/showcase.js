import * as THREE from 'three';
import { G, newState, addMon, give, makeMon, flag, setFlag } from '../state.js';
import { anim, lerp, ease } from '../core.js';
import { healMon } from '../data.js';
import { say, fade, banner, layer } from '../ui.js';
import { cry, music } from '../audio.js';
import { makeCreature, makeHuman } from '../models.js';
import { POST, setPusher } from './shared.js';
import { START, BRIDGE } from './layout.js';

// A self-contained visit to the upgraded opening area. Progress here is never saved.
const MOVES = ['watergun', 'bubble', 'aquajet', 'surf'];
const RIVAL = { x: -4.5, z: 75 };
const RIVAL_TEAM = [['pidgey', 10, ['gust', 'quickattack', 'wingattack']], ['charmander', 12, ['ember', 'scratch', 'flamethrower']]];

export function showcaseState() {
  const S = newState(); G.S = S; G.showcase = true;
  S.starter = 'squirtle'; S.area = 'world'; S.pos = { x: START.x, z: START.z }; S.yaw = START.yaw; S.surge = 60;
  Object.assign(S.flags, { mom: 1, oakmet: 1, rival1: 1, parcel: 1, dex: 1 });
  addMon(makeMon('squirtle', 12, { iv: 31, shiny: false, moves: MOVES, met: 'Pallet Town' }));
  give('pokeball', 10); give('superpotion', 3);
  return S;
}

const rivalFight = (o = {}) => G.fight({ team: RIVAL_TEAM, trainer: { name: G.S.rival, look: 'blue', smart: 0.4, boss: true, prize: 1200, soft: 0.6, ...o }, biome: 'meadow', noWhiteout: true });

export const showcaseNpcs = [{
  area: 'world', id: 'show_rival', name: '{rival}', look: 'blue', x: RIVAL.x, z: RIVAL.z, yaw: 0.45, r: 3, sight: 9, trigger: 1, trainer: true,
  when: () => G.showcase && !G.trailer,
  talk: async () => {
    if (flag('t_show_rival')) { await say('{rival}', 'Not bad. Want to go again?'); }
    else await say('{rival}', 'There you are, {name}! I borrowed one of Gramps\' Charmanders for a rematch. Let\'s see what that Squirtle can do.');
    G.S.party.forEach(healMon);
    const won = await rivalFight();
    G.S.party.forEach(healMon); G.S.surge = Math.max(G.S.surge, 60);
    if (won) { setFlag('t_show_rival'); await say('{rival}', 'Soaked to the bone… Fine, you win this one. Talk to me any time for a rematch.'); }
    else await say('{rival}', 'Ha! Dry off and try again.');
  },
}];

export function showcaseObjective() {
  if (!G.showcase) return null;
  return flag('t_show_rival') ? { t: 'Explore Pallet Town and Route 1', side: 'Talk to {rival} for a rematch', free: true, area: 'world', x: RIVAL.x, z: RIVAL.z }
    : { t: 'Meet {rival} across the bridge', side: 'Wild Pidgey roam the tall grass', area: 'world', x: RIVAL.x, z: RIVAL.z };
}

// ---------- staged scenes shared by the title screen and the trailer ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (t) => t * t * (3 - 2 * t);

function stage(world) {
  const list = [];
  const put = (e, x, z, yaw = 0, s = 1) => { e.obj.scale.multiplyScalar(s); e.obj.position.set(x, world.ground(x, z), z); e.obj.rotation.y = yaw; world.scene.add(e.obj); e.update(0); list.push(e); return e; };
  return {
    list, put,
    mon: (id, x, z, yaw, s) => put(makeCreature(id), x, z, yaw, s),
    man: (id, x, z, yaw) => put(makeHuman(id), x, z, yaw),
    move(e, x, z, yaw) { e.obj.position.set(x, world.ground(x, z), z); if (yaw !== undefined) e.obj.rotation.y = yaw; },
    update(dt) { list.forEach((e, i) => { e.update(dt); if (i < 4) setPusher(i, e.obj.position.x, e.obj.position.y, e.obj.position.z, 0.9); }); },
    clear() { for (const e of list) e.dispose ? e.dispose() : e.obj.removeFromParent(); list.length = 0; for (let i = 0; i < 4; i++) setPusher(i, 0, 0, 0, 0); },
  };
}
function aim(cam, p, t, fov) { cam.position.copy(p); cam.lookAt(t); cam.fov = cam.aspect < 1.3 ? Math.min(80, fov * 1.3) : fov; cam.updateProjectionMatrix(); }

// Title backdrop: Red and Squirtle on the shore with the town behind them.
export function titleScene(world, cam) {
  const S = stage(world);
  const sq = S.mon('squirtle', 1.6, 174.4, -0.15, 1.2), red = S.man('red', 3.3, 172.2, -0.4);
  const bird = S.mon('pidgey', 4.0, 175.2, -0.9, 1.05);
  let t = 0, next = 2.5, n = 0;
  const p = V(), l = V();
  const update = (dt, time) => {
    t += dt;
    if ((next -= dt) < 0) { next = 6; n++; sq.play?.(n % 2 ? 'happy' : 'intro'); if (n % 2) red.play?.('wave'); else bird.play?.('happy'); }
    const a = Math.sin(t * 0.12) * 0.5;
    p.set(1.6 + a, 1.5, 181.2); l.set(cam.aspect < 1 ? 2.6 : -0.6, 1.45, 172);
    aim(cam, p, l, 46); S.update(dt); world.update(dt, time, cam);
  };
  return { update, dispose: () => S.clear() };
}

// ---------- trailer ----------
export const TRAILER_BATTLE = [
  { first: 'e', e: 'flamethrower', eDmg: 0.18, p: 'watergun', pDmg: 0.4, hold: 0.4 },
  { p: 'hydropump', surge: true, pDmg: 1, hold: 0.3 },
];

export function trailerShots() {
  const B = BRIDGE, along = (d, side = 0) => [B.x + B.dx * d - B.dz * side, B.z + B.dz * d + B.dx * side];
  const byaw = Math.atan2(B.dx, B.dz);
  return [
    { name: 'aerial', dur: 4, from: [V(34, 26, 222), V(0, 2, 150)], to: [V(18, 15, 204), V(-2, 3, 150)], fov: 50 },
    { name: 'hello', dur: 3.2, fov: 38, dof: 0.5, setup(S) { const q = S.mon('squirtle', 6, 175.5, 0.5); return { q, at: [[0.6, () => { q.play?.('happy', { dur: 2.2 }); cry(7); }]] }; },
      cam: (k, p, l, c) => { const o = c.q.obj.position, a = 0.95 - k * 0.6, d = 3.3 - k * 0.5; p.set(o.x + Math.sin(a) * d, o.y + 0.9, o.z + Math.cos(a) * d); l.set(o.x, o.y + 0.75, o.z); } },
    { name: 'town', dur: 3.6, fov: 46, setup(S) { return { r: S.man('red', 0, 160, Math.PI), q: S.mon('squirtle', 1.4, 160, Math.PI, 1.1) }; },
      tick(k, c, S) { const z = lerp(160, 146, k), x = lerp(-1.6, -0.6, k); S.move(c.r, x, z); S.move(c.q, x + 1.5, z - 0.4); c.r.speed = 3.9; c.q.move = 1; },
      cam: (k, p, l, c) => { const o = c.r.obj.position; p.set(o.x + lerp(3.2, 2.2, k), 1.5 + k * 0.5, o.z + 5.2); l.set(o.x - 0.5, 2.0, o.z - 6); } },
    { name: 'bridge', dur: 3.6, fov: 44, setup(S) { return { r: S.man('red', 0, 0, byaw), q: S.mon('squirtle', 0, 0, byaw, 1.1) }; },
      tick(k, c, S) { const d = lerp(-7, 5, k); S.move(c.q, ...along(d + 1.6, 0.7)); S.move(c.r, ...along(d - 0.6, -0.5)); c.r.speed = 3.3; c.q.move = 1; },
      cam: (k, p, l) => { p.set(lerp(14, 12.5, k), lerp(4.6, 5.2, k), lerp(93, 89.5, k)); l.set(-8, 2.2, 87.5); } },
    { name: 'falls', dur: 3.2, fov: 52, from: [V(-13, 1.6, 101), V(-38, 5, 85)], to: [V(-17, 3.4, 97), V(-38, 7, 85)] },
    { name: 'rival', dur: 2.6, fov: 36, dof: 0.5, setup(S) { const b = S.man('blue', -12, 99.5, 1.2), m = S.mon('charmander', -10.6, 98.6, 1.0, 1.05); m.battle = true; return { b, m, at: [[0.3, () => { b.play?.('point'); m.play?.('taunt'); }]] }; },
      cam: (k, p, l, c) => { const o = c.b.obj.position; p.set(o.x + lerp(5.6, 4.8, k), o.y + 1.1, o.z + lerp(2.4, 1.6, k)); l.set(o.x + 0.6, o.y + 0.95, o.z - 0.5); } },
  ];
}

// Plays one staged shot.
export async function playShot(world, cam, sh, time) {
  const S = stage(world), c = sh.setup?.(S) || {}, p = V(), l = V();
  let k = 0, el = 0; const cues = [...(c.at || [])];
  const frame = (dt) => {
    el += dt; while (cues.length && cues[0][0] <= el) cues.shift()[1]();
    sh.tick?.(k, c, S);
    if (sh.cam) sh.cam(k, p, l, c); else { const e = lerp(k, smooth(k), 0.5); p.lerpVectors(sh.from[0], sh.to[0], e); l.lerpVectors(sh.from[1], sh.to[1], e); }
    aim(cam, p, l, sh.fov);
    POST.focus = sh.dof ? p.distanceTo(l) : 0; POST.aperture = sh.dof || 0;
    S.update(dt); world.update(dt, time(), cam);
  };
  G.view = { scene: world.scene, fx: null, update: frame };
  frame(0);
  await anim(sh.dur, (v) => (k = v), ease.lin);
  S.clear(); POST.reset();
}

export async function runTrailer({ world, cam, time, enter, leave }) {
  G.trailer = true;
  await fade(1, '#000', 300);
  enter(); document.body.className = 'cinematic trailer'; music('route');
  const shots = trailerShots();
  for (const [i, sh] of shots.entries()) {
    G.trailerShot = sh.name;
    const run = playShot(world, cam, sh, time);
    if (i === 0) { fade(0, '#000', 600); banner('Pallet Town', 'A quiet start by the southern sea'); }
    await run;
    layer('banner').innerHTML = '';
  }
  G.trailerShot = 'battle';
  G.battleScript = TRAILER_BATTLE.map((t) => ({ ...t }));
  await G.fight({ team: [RIVAL_TEAM[1]], trainer: { name: G.S.rival, look: 'blue', boss: true, prize: 1200 }, biome: 'meadow', noWhiteout: true });
  G.battleScript = null; G.trailer = false; G.trailerShot = 'done';
  leave();
}
