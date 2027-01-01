import { G } from '../../state.js';
import { anim, ease, damp } from '../../core.js';
import { sfx } from '../../audio.js';
import { fxOf, quiet } from '../build/traversal/fx.js';
import { gesture } from '../build/traversal/rider.js';
import { flashBurst, createDarkness } from './view/flash.js';
import { pitView, switchView } from './props.js';
import { live, has, owns, isLit, dist } from './common.js';
import { ensure } from './story.js';
import { canUseHM, ready } from './known.js';

// Darkness, the use of Flash, and the obstacles that only light gets past.

export function createDark(A, site, K) {
  const D = site.dark, pl = K.P;
  const veil = D && !D.own && !G.noRender ? createDarkness(A) : null;
  const S = { D, k: 1, asked: false, waving: false, locks: [] };
  const lit = () => !D || isLit(D.group);
  S.lit = lit;
  /** 1 inside the dark part of the area. */
  S.depth = (x = pl.x, z = pl.z) => (!D ? 0 : !D.set ? 1 : Math.max(0, Math.min(1, -D.set.d(x, z) / 4)));

  S.flash = async (ask = true) => {
    if (lit()) return true;
    if (!(await ensure(K.api, 'flash', { need: true, look: D.text }))) return false;
    if (ask && !K.api.auto && !(await K.api.ask('', `${D.text || 'It is pitch black in here.'} Use Flash?`))) return false;
    await K.perform('flash', { run: async (h) => {
      if (!h) gesture('command', 0.7);
      sfx('surge');
      const x = h ? h.x : pl.x, z = h ? h.z : pl.z, y = A.ground(x, z);
      await flashBurst(A, x, y + 1.2, z, () => {
        live.lit.add(D.group);
        sfx('buff');
        if (D.own) A.onEvent?.('light', 'flash');
        if (veil) {
          if (quiet()) { S.k = 0; veil.set(0); }
          else {
            S.waving = true;
            anim(1.3, (t) => veil.wave(x, z, 1 + t * 70), ease.out).then(() => { S.waving = false; S.k = 0; veil.wave(x, z, 0); veil.set(0); });
          }
        }
        G.refreshNpcs();
      });
    } });
    return true;
  };

  for (const L of site.locks) S.locks.push(createLock(A, L, K, S));

  S.enter = () => {
    S.asked = false; S.waving = false;
    S.k = lit() ? 0 : S.depth();
    if (veil) { veil.wave(pl.x, pl.z, 0); veil.set(S.k); }
    for (const l of S.locks) l.enter();
  };

  S.move = (mx, mz, dt) => {
    if (D && !lit() && S.depth() > 0.6 && (mx || mz)) {
      const auto = G.steer || G.autoDialog;
      // where a guide waits to hand Flash over, let them speak first
      const waiting = D.greet && !owns('flash') && !has(D.greet);
      // a dark side wing leaves the autopilot to its business until it meets the obstacle
      // scripted play without a learner walks on in the dark
      const stuck = auto && owns('flash') && !ready('flash');
      if (!waiting && !stuck && (auto ? !D.set : !S.asked)) { S.asked = true; K.script(() => S.flash(true)); return true; }
    }
    for (const l of S.locks) if (l.move(mx, mz, dt)) return true;
    return false;
  };

  S.tick = (dt) => {
    if (veil && !S.waving) {
      const want = lit() ? 0 : S.depth();
      if (Math.abs(want - S.k) > 0.001) { S.k = D.set ? damp(S.k, want, 6, dt) : want; if (Math.abs(want - S.k) < 0.01) S.k = want; veil.set(S.k); }
    }
    for (const l of S.locks) l.tick(dt);
  };

  S.hud = () => {
    if (!D || lit() || S.depth() < 0.5) return null;
    return { kick: 'Flash', title: 'Pitch dark', note: !owns('flash') ? 'You need a light' : canUseHM('flash') ? 'Light the way' : 'Teach Flash to a Pokémon', acts: [{ id: 'flash', label: owns('flash') ? 'Use Flash' : 'Find a light', key: 'F', code: ['KeyF'], hot: true, fn: () => K.script(() => S.flash(false)) }] };
  };
  return S;
}

function createLock(A, L, K, dark) {
  const pl = K.P, path = L.kind === 'path';
  const V = G.noRender ? null : path ? pitView(A, L) : switchView(A, L);
  const pressed = () => (L.at || []).map((_, i) => L.done() || has(`${L.flag}_${i}`));
  const S = { L, V, k: 0, cool: 0 };
  const open = () => L.done() || isLit(L.group);
  const inPit = (x, z, m = 0) => L.pitSet.d(x, z) < m;
  /** Whether a walker may stand here. */
  S.blocks = (x, z) => path && inPit(x, z) && !(open() && L.waySet.d(x, z) < 0);
  /** Routes follow the hidden way. */
  S.avoid = (x, z) => path && inPit(x, z, 0.3) && L.waySet.d(x, z) > -0.3;

  const far = (p) => dist(p, L.ends[1]) < dist(p, L.ends[0]);
  /** Walking into the door anywhere along its width. */
  const atGate = (mx, mz) => {
    const g = L.gate, fx = Math.sin(g.yaw || 0), fz = Math.cos(g.yaw || 0), dx = pl.x - g.at[0], dz = pl.z - g.at[1];
    const u = dx * fx + dz * fz, v = dx * fz - dz * fx;
    return Math.abs(u) < 1.8 && Math.abs(v) < g.hw && (mx * fx + mz * fz) * u < -0.5 * Math.abs(u);
  };

  S.enter = () => {
    // saves made beyond this obstacle, or past this part of the story, find it open
    if (!L.done() && G.S && ((L.past || []).some(has) || (K.beyond && K.beyond(L.ends[0], L.ends[1], pl)))) { G.S.flags[L.flag] = 1; G.dirty = true; A.syncBlocks(); }
    if (path && inPit(pl.x, pl.z) && S.blocks(pl.x, pl.z)) { const e = L.ends[far(pl) ? 1 : 0]; pl.x = e[0]; pl.z = e[1]; }
    S.k = open() ? 1 : 0; S.cool = 0;
    V?.set(S.k, pressed());
  };

  async function solveAll() {
    if (L.done()) return;
    if (!dark.lit() && !(await dark.flash(false))) { S.cool = 4; return; }
    if (!path) L.at.forEach((_, i) => G.S.flags[`${L.flag}_${i}`] = 1);
    sfx('level'); K.api.mark(L.flag);
  }
  S.solveAll = solveAll;

  S.inspect = async () => {
    if (L.done()) return;
    const back = far(pl) && !(path && inPit(pl.x, pl.z));
    if ((K.api.auto || G.steer) && !(back && !dark.lit() && owns('flash') && !ready('flash'))) return solveAll();
    if (back) { await K.api.say('', path ? 'You find the worn steps back across.' : 'From this side the latch lifts easily.'); K.api.mark(L.flag); return; }
    if (!isLit(L.group)) {
      await K.api.say('', path ? L.text : 'Something solid bars the way. You grope along its surface and find nothing to grip. You will need light to find what opens it.');
      if (!(await dark.flash(true))) return;
      if (path) { await K.api.say('', 'The light catches a line of stepping stones winding across the chasm!'); return; }
    }
    if (path) return;
    const left = pressed().filter((q) => !q).length;
    await K.api.say('', `${L.text} ${left > 1 ? `${left} hidden switches glint in the light nearby.` : 'A hidden switch glints in the light nearby.'}`);
  };

  S.press = async (i) => {
    if (L.done()) return;
    const [x, z] = L.at[i], y = A.ground(x, z);
    G.S.flags[`${L.flag}_${i}`] = 1; G.dirty = true;
    sfx('bighit'); sfx('buff');
    const f = V && fxOf(A); if (f) { f.ring(x, y + 0.1, z, 0x60f0a0, 3, 0.7); f.sparkle(x, y + 1, z, 0x60f0a0, 18, 3); }
    G.refreshNpcs();
    const left = pressed().filter((q) => !q).length;
    if (left) { K.api.toast(`The switch sinks. ${left} more to find.`); return; }
    await solveAll();
    await K.api.say('', 'Chains rattle somewhere in the rock, and the way ahead grinds open!');
  };

  S.move = (mx, mz, dt) => {
    S.cool -= dt;
    if (L.done()) return false;
    const auto = !!G.steer || (!!G.autoDialog && !!(mx || mz));
    if (path) {
      if (open() && dist(pl, L.ends[1]) < 2.5 && S.crossed) { K.api.mark(L.flag); return false; }
      if (inPit(pl.x, pl.z, -1)) S.crossed = true;
      if (auto && S.cool <= 0 && dist(pl, L.ends[0]) < 4) { K.script(solveAll); return true; }
      if (!open() && (mx || mz) && S.cool <= 0 && inPit(pl.x + mx * 1.2, pl.z + mz * 1.2)) { S.cool = 4; K.script(S.inspect); return true; }
      return false;
    }
    const ahead = (mx * (L.gate.at[0] - pl.x) + mz * (L.gate.at[1] - pl.z)) > 0;
    if (auto && S.cool <= 0 && ahead && (dist(pl, L.ends[0]) < 3.5 || dist(pl, L.gate.at) < 4)) { K.script(solveAll); return true; }
    if (!auto && (mx || mz) && S.cool <= 0 && atGate(mx, mz)) { S.cool = 5; K.script(S.inspect); return true; }
    return false;
  };

  S.tick = (dt) => {
    if (!V) return;
    const want = open() ? 1 : 0;
    S.k = want > S.k ? Math.min(1, S.k + dt * 1.2) : want;
    V.set(S.k, pressed());
  };

  /** Where the autopilot heads to get past this lock. */
  S.guide = () => {
    const at = L.ends[0];
    return { x: at[0], z: at[1] };
  };
  return S;
}
