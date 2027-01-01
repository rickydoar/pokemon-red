import { G, flag } from '../../state.js';
import { clock } from '../../core.js';
import { portalsOf } from '../route.js';
import { POSTS } from './posts.js';
import { notePresence } from './rules.js';
import { stage, isOpen, greet, guardStops } from './story.js';

// Per-frame side of the guards: where they stand, stepping aside, and noticing a traveller who walks up.

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

function freeSpot(A, q) {
  const ok = (x, z) => A.inside(x, z) && !A.blocked(x, z, 0.5);
  if (ok(q.x, q.z)) return q;
  for (let d = 0.4; d < 6; d += 0.4) for (let i = 0; i < 12; i++) {
    const x = q.x + Math.cos(i * 0.5236) * d, z = q.z + Math.sin(i * 0.5236) * d;
    if (ok(x, z)) return { x, z, yaw: q.yaw };
  }
  return q;
}

function rest(n, q) {
  n.home = { x: q.x, z: q.z }; n.yaw = q.yaw;
  if (n.ai) n.ai.rest = q.yaw;
}
function put(A, n, q) {
  n.x = q.x; n.z = q.z; rest(n, q);
  n.obj.position.set(q.x, A.ground(q.x, q.z), q.z); n.obj.rotation.y = q.yaw;
}

export function createGuards({ play, P, script }) {
  stage.play = play;
  let here = [], check = 0, save = null;

  function settle(A, s, first) {
    const { g, n } = s, open = isOpen(g), d = dist(P, g);
    s.open = open;
    if (!g.shutAt) return;
    s.shut ||= freeSpot(A, g.shutAt); s.aside ||= g.ghost ? g.openAt : freeSpot(A, g.openAt);
    // Until the first greeting the guard waits in the road, ready to step aside as the traveller comes up.
    const waiting = open && !flag(g.key) && d > 16 && !clock.skip && !G.autoDialog;
    const want = !open || waiting ? 'shut' : 'aside';
    // an open way is never obstructed
    n.solid = open ? (g.ghost || want === 'shut' || n.stepping ? 0 : 0.45) : 0.45;
    n.r = open ? 2.2 : 2.8;
    if (s.at === want) return;
    s.at = want;
    const q = want === 'shut' ? s.shut : s.aside;
    if (first || d > 60 || clock.skip) { n.stepping = null; put(A, n, q); return; }
    n.stepping = q; n.solid = 0;
  }

  function tick(A, dt) {
    if (G.area !== A || !G.S || G.S !== save || G.showcase) return;
    const look = (check -= dt) <= 0;
    if (look) check = 0.25;
    for (const s of here) {
      const { g } = s;
      if (!s.n || s.n.gone) {
        s.n = G.npcs.find((n) => n.d === g.def); s.at = null;
        if (!s.n?.h) { s.n = null; continue; }
        settle(A, s, true);
      } else if (look && !G.busy) settle(A, s, false);
      const n = s.n, d = dist(P, g);

      if (n.stepping) {
        const q = n.stepping, left = dist(n, q), st = Math.min(left, 3.4 * dt);
        if (left > 0.05) { n.yaw = toward(n, q); n.x += ((q.x - n.x) / left) * st; n.z += ((q.z - n.z) / left) * st; n.h.speed = 3.4; }
        else { n.stepping = null; n.h.speed = 0; rest(n, q); n.solid = s.open && g.ghost ? 0 : 0.45; if (s.open) n.h.play?.('wave'); }
      } else if (n.greetT > 0) { n.greetT -= dt; if (!G.busy) n.yaw = toward(n, P); }

      if (G.busy || d > 20) continue;
      if (s.open) {
        if (!flag(g.key) && d < 11 && g.local(P.x, P.z)[1] > -1) { greet(g); settle(A, s, false); }
        continue;
      }
      if (!g.stop) continue;
      const [u, v] = g.local(P.x, P.z);
      if (Math.abs(u) > g.stop[0] || v > g.stop[1] || v < -4) { s.armed = true; continue; }
      // only a traveller walking toward the exit is stopped
      const sp = Math.hypot(P.vx, P.vz), into = -(P.vx * Math.sin(g.yaw) + P.vz * Math.cos(g.yaw));
      if (s.armed !== false && sp > 1 && into > sp * 0.5) {
        s.armed = false;
        script(() => guardStops(s.portal));
      }
    }
  }

  return {
    stops: guardStops,
    enter(A) {
      here = []; check = 0; save = G.S;
      if (!G.S || G.showcase) return;
      notePresence(A.id, P.x, P.z);
      for (const g of POSTS) {
        if (g.area !== A.id || !g.def) continue;
        const s = { g, portal: g.link && portalsOf(A.id)[g.link] };
        // arriving through this very exit needs no greeting
        if (dist(P, g) < 12 && isOpen(g) && !flag(g.key)) G.S.flags[g.key] = 1;
        here.push(s);
      }
      if (here.length && !A.guardTick) { A.guardTick = true; A.updaters.push((dt) => tick(A, dt)); }
    },
  };
}
