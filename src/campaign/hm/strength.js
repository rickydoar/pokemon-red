import * as THREE from 'three';
import { G } from '../../state.js';
import { anim, ease, lerp, wait } from '../../core.js';
import { sfx } from '../../audio.js';
import { fxOf, quiet, puffs, chips } from '../build/traversal/fx.js';
import { DIRS, T, initial, clone, finalState, pushTo, apply, solved, solve, reach, walk, next, isWall, rockAt, free } from './sokoban.js';
import { boardView, lookOf } from './props.js';
import { ensure } from './story.js';
import { owns } from './common.js';
import { ready as readyUser, canUseHM } from './known.js';

// Runtime of one Strength board.

const box = (x, z, h, o = {}) => ({ x, z, hw: h, hd: h, ry: 0, c: 1, s: 0, tall: 0, ...o });

export function createBoard(A, P, K) {
  const { B } = P, h = P.cell / 2, pl = K.P;
  const V = G.noRender ? null : boardView(A, P), L = lookOf(P.style);

  // colliders
  for (let c = 0; c < B.n; c++) if (B.cell[c] === T.WALL && !B.outside[c]) A.addCol(box(...P.pos(c), h - 0.05));
  // every open cell on the near edge leads off the board
  const back = DIRS.findIndex(([x, z]) => x === -P.fwd[0] && z === -P.fwd[1]);
  const doors = []; for (let c = 0; c < B.n; c++) if (!isWall(B, c) && next(B, c, back) < 0) doors.push(c);
  const wayOut = (r) => doors.some((c) => r[c]) || r[B.start];
  A.addCol({ x: P.lever[0], z: P.lever[1], r: 0.4, tall: 0 });
  // one collider per cell a boulder may rest on; routes ignore them
  const solid = new Map();
  for (let c = 0; c < B.n; c++) if (!isWall(B, c)) { const col = box(...P.pos(c), h - 0.22, { off: true, passable: true }); solid.set(c, col); A.addCol(col); }

  const S = { P, V, s: initial(B), hist: [], busy: false, armed: false, push: 0, cool: 0, stuck: false, shot: null, moving: null };

  const collide = () => {
    for (const [c, col] of solid) col.off = !(rockAt(S.s, c) >= 0 || (B.cell[c] === T.HOLE && !S.s.filled.has(c)));
  };
  const show = () => { collide(); V?.sync(S.s); V?.hint(-1); };
  const here = () => P.cellAt(pl.x, pl.z);
  const stand = () => { const c = here(); return c >= 0 && free(B, S.s, c) ? c : B.start; };

  function judge() {
    S.s.p = stand();
    if (!S.hist.length) { S.stuck = false; S.trapped = false; return; }
    const r = reach(B, S.s);
    S.trapped = !wayOut(r) && !B.exits.some((c) => r[c]);
    S.stuck = S.trapped || solve(B, S.s, 4000) === null;
  }

  S.reset = (fx = false) => {
    S.moving = null; S.busy = false;
    if (S.mon && !S.mon.leaving) { S.mon.lean = S.mon.go = S.mon.rock = 0; S.mon.busy = false; }
    S.s = P.done() ? clone(finalState(B)) : initial(B);
    S.hist = []; S.stuck = S.trapped = false; S.push = 0;
    show();
    if (fx && V) { const f = fxOf(A); if (f) for (const c of S.s.rocks) if (c >= 0) { const [x, z] = P.pos(c); puffs(f, x, V.y, z, L.dust, 8, 1, 0.7); } }
    // never leave the player inside a boulder or shut in
    if (G.area === A && P.near(pl.x, pl.z)) {
      const c = here();
      if (c < 0 || !free(B, S.s, c) || (!P.done() && !wayOut(reach(B, S.s, c)))) G.campaign.place(...P.entry);
    }
  };

  S.enter = () => { S.mon = null; S.armed = false; S.asked = false; S.shot = null; S.reset(); };

  // ---------- the Pokémon doing the work ----------
  const M = K.pusher;
  const openAt = (x, z) => { const c = P.cellAt(x, z); return c >= 0 ? free(B, S.s, c) : A.inside(x, z) && !A.blocked(x, z, 0.3); };
  const ground = (x, z) => (P.near(x, z) ? V.y : A.ground(x, z));
  const route = (a, b) => {
    const i = P.cellAt(...a), j = P.cellAt(...b);
    if (i < 0 || j < 0 || !free(B, S.s, i) || !free(B, S.s, j)) return null;
    return walk(B, S.s, i, j)?.slice(0, -1).map(P.pos) || null;
  };
  /** A free spot beside the trainer. */
  function beside() {
    const c = here();
    if (c >= 0) {
      const opts = [0, 1, 2, 3].map((d) => next(B, c, d)).filter((e) => e >= 0 && free(B, S.s, e));
      // prefer a side, so the throw reads on screen
      opts.sort((a, b) => Math.abs((P.pos(a)[0] - pl.x) * P.fwd[0] + (P.pos(a)[1] - pl.z) * P.fwd[1]) - Math.abs((P.pos(b)[0] - pl.x) * P.fwd[0] + (P.pos(b)[1] - pl.z) * P.fwd[1]));
      if (opts.length) return P.pos(opts[0]);
    }
    for (const a of [1.57, -1.57, 3.14, 0.8, -0.8, 0]) { const x = pl.x + Math.sin(pl.yaw + a) * 2, z = pl.z + Math.cos(pl.yaw + a) * 2; if (openAt(x, z)) return [x, z]; }
    return [pl.x - P.fwd[0], pl.z - P.fwd[1]];
  }
  const helper = () => (S.mon && !S.mon.gone && !S.mon.leaving && M.cur === S.mon ? S.mon : null);
  async function summon(at, fast) {
    if (helper()) return S.mon;
    const [x, z] = at || beside();
    const mon = await M.call(x, z, { max: P.cell, ground, route, fast, stay: !at, frame: true });
    if (mon) mon.idle = (o, dt) => M.trail(o, dt, openAt);
    return (S.mon = mon);
  }
  function dismiss(fast) { const mon = helper(); S.mon = null; return mon ? M.release(mon, fast) : Promise.resolve(); }

  /** Where the trainer waits while the Pokémon pushes from cell `c`. */
  function aside(c, d, s) {
    const [x, z] = P.pos(c), [dx, dz] = DIRS[d], back = next(B, c, (d + 2) % 4);
    if (back >= 0 && free(B, s, back)) return [x - dx * P.cell * 0.75, z - dz * P.cell * 0.75];
    for (const e of [(d + 1) % 4, (d + 3) % 4]) { const q = next(B, c, e); if (q >= 0 && free(B, s, q)) return [x + DIRS[e][0] * P.cell * 0.8 - dx * 0.3, z + DIRS[e][1] * P.cell * 0.8 - dz * 0.3]; }
    return [x - dx * h * 0.8 - dz * h * 0.6, z - dz * h * 0.8 + dx * h * 0.6];
  }

  /** Pushes boulder k along d. Resolves when it rests. */
  async function shove(k, d, { follow = true, fast = false } = {}) {
    const before = clone(S.s); before.p = next(B, S.s.rocks[k], (d + 2) % 4);
    const seen = V && !quiet();
    let mon = null;
    if (seen && pushTo(B, S.s, k, d)) {
      S.busy = true; V.hint(-1);
      const [bx, bz] = P.pos(S.s.rocks[k]), [ux, uz] = DIRS[d], sp = fast ? 0.5 : 1, wait0 = aside(before.p, d, S.s);
      const fresh = !helper();
      if (fresh) await M.step(...wait0, 0.2 * sp);
      mon = await summon([bx - ux * P.cell, bz - uz * P.cell], fast);
      if (mon) {
        mon.busy = true; mon.go = 0;
        const gap = P.cell * 0.5 + mon.front * 0.85;
        await Promise.all([M.go(mon, bx - ux * gap, bz - uz * gap, sp, Math.atan2(ux, uz)), fresh ? null : M.step(...wait0, 0.22 * sp)]);
        pl.yaw = Math.atan2(bx - pl.x, bz - pl.z);
        if (!fast) pl.h?.play?.('point', { dur: 0.6 });
        await M.brace(mon, sp);
      }
    }
    const mv = apply(B, S.s, k, d); if (!mv) { S.busy = false; if (mon) { M.relax(mon); mon.busy = false; } return false; }
    S.hist.push(before);
    const [x0, z0] = P.pos(mv.from), [x1, z1] = P.pos(mv.to), len = Math.hypot(x1 - x0, z1 - z0), [dx, dz] = DIRS[d];
    S.busy = true; collide(); solid.get(mv.from).off = false;
    const token = (S.moving = {});
    sfx('push');
    if (seen) {
      V.hint(-1);
      const r = V.rocks[k], f = fxOf(A), px = pl.x, pz = pl.z;
      const tx = x0 - dx * (h + 0.45), tz = z0 - dz * (h + 0.45);
      const dur = (len > P.cell * 1.5 ? 0.3 + len * 0.07 : 0.55) * (fast ? 0.55 : 1);
      const mx = mon?.x, mz = mon?.z; let dust = 0;
      await anim(dur, (t) => {
        if (S.moving !== token) return;
        r.g.position.set(lerp(x0, x1, t), V.y, lerp(z0, z1, t));
        r.m.rotation.set(dz * t * len * 0.9, 0, -dx * t * len * 0.9);
        if (mon) {
          // on ice one shove sends the boulder off alone
          const go = Math.min(t * len, P.cell);
          mon.x = mx + dx * go; mon.z = mz + dz * go; mon.rock = Math.sin(t * Math.PI * 4) * 0.06;
          if (t * len > P.cell) M.relax(mon);
        }
        if (follow) { const u = mon ? t * t : t; pl.x = lerp(px, tx, u); pl.z = lerp(pz, tz, u); pl.vx = pl.vz = 0; pl.yaw = Math.atan2(dx, dz); }
        if (f && (dust -= 1) < 0) { dust = 4; f.dust(r.g.position.x - dx * 0.8, V.y, r.g.position.z - dz * 0.8, dx * 3, dz * 3, L.dust, 1.4); }
      }, len > P.cell * 1.5 ? ease.out : ease.io);
      if (S.moving !== token) return false;
      M.relax(mon);
      if (mv.sink) {
        sfx('rock');
        await anim(fast ? 0.15 : 0.3, (t) => { r.g.position.y = V.y - t * 1.5; r.g.scale.setScalar(1 - t * 0.2); }, ease.in);
        if (f) { puffs(f, x1, V.y, z1, L.dust, 10, 1.1, 0.8); chips(f, x1, V.y + 0.3, z1, V.y, [L.rock, L.base], 12, 3); }
      } else if (B.cell[mv.to] === T.SWITCH) {
        sfx('bighit'); sfx('buff');
        if (f) { f.ring(x1, V.y + 0.1, z1, L.ok, 2.6, 0.7); f.sparkle(x1, V.y + 0.6, z1, L.ok, 16, 3); }
      } else if (f) puffs(f, x1, V.y, z1, L.dust, 5, 0.9, 0.5, 0.4);
    } else if (follow) { pl.x = x0 - dx * (h + 0.45); pl.z = z0 - dz * (h + 0.45); }
    if (S.moving !== token) return false;
    S.moving = null; S.busy = false; S.cool = 0.25; S.push = 0;
    show();
    if (mon) {
      // step out of the trainer's way
      const e = [(d + 1) % 4, (d + 3) % 4].map((q) => next(B, mv.from, q)).find((q) => q >= 0 && free(B, S.s, q));
      const [ex, ez] = e !== undefined ? P.pos(e) : [x0 - dx * P.cell * 0.2 - dz * 0.7, z0 - dz * P.cell * 0.2 + dx * 0.7];
      M.go(mon, ex, ez, 0.8, Math.atan2(x1 - ex, z1 - ez)).then(() => { if (!mon.leaving && !S.busy) mon.busy = false; });
    }
    return true;
  }

  async function finish() {
    if (P.done()) return;
    S.busy = true;
    sfx('level');
    const f = V && fxOf(A);
    if (f) for (const c of [...B.switches, ...B.holes]) { const [x, z] = P.pos(c); f.rise(x, V.y, z, L.ok, 1, 14); }
    K.api.mark(P.flag);
    S.busy = false; S.stuck = S.trapped = false; S.hist = [];
    K.api.toast(P.gate ? 'The way is open!' : 'Solved!');
    if (!quiet()) { M.cheer(helper()); await wait(0.8); }
    await dismiss();
  }

  async function playerPush(k, d, inner) {
    if (!ready()) { S.armed = false; dismiss(); return (inner ? (fn) => fn() : K.script)(arm); }
    if (!(await shove(k, d))) return;
    const run = inner ? (fn) => fn() : K.script;
    S.s.p = stand();
    if (solved(B, S.s)) { await run(finish); return; }
    judge();
    if (S.trapped) await run(async () => { await K.api.say('', 'The boulders have boxed you in. Your Pokémon heaves them back where they started.'); S.reset(true); G.campaign.place(...P.entry); });
    else if (S.stuck) K.api.toast('That boulder is wedged. Undo or reset to try again.');
  }

  S.undo = () => {
    if (S.busy || !S.hist.length || P.done()) return;
    S.s = S.hist.pop(); sfx('back'); show();
    const [x, z] = P.pos(S.s.p); pl.x = x; pl.z = z; pl.vx = pl.vz = 0;
    judge();
  };

  S.askReset = async () => {
    if (P.done()) return;
    if (!S.hist.length) { await K.api.say('', 'A lever linked to the boulders. Pull it to roll them all back to where they started.'); return; }
    if (!K.api.auto && !(await K.api.ask('', 'Roll every boulder back to where it started?'))) return;
    sfx('rock');
    if (V && !quiet()) anim(0.5, (t) => { V.lever.rotation.z = 0.5 - Math.sin(t * Math.PI); });
    if (P.near(pl.x, pl.z)) G.campaign.place(...P.entry);
    S.reset(true);
  };

  const ready = () => !!readyUser('strength');
  async function arm() {
    if (!(await ensure(K.api, 'strength', { look: 'A rounded boulder sits on a grid of flagstones. Grooves show where it has been pushed before.' }))) { S.cool = 3; return; }
    if (!K.api.auto && !(await K.api.ask('', 'Use Strength to move boulders?'))) { S.cool = 2.5; return; }
    S.armed = true;
    const yaw = pl.yaw, mon = await summon();
    pl.yaw = yaw;
    const f = V && fxOf(A); if (f) f.ring(mon ? mon.x : pl.x, V.y, mon ? mon.z : pl.z, L.glow, 3, 0.6);
    if (!G.S.flags.hmc_pushed) { K.api.setFlag('hmc_pushed'); await K.api.say('', 'Walk toward a boulder and your Pokémon will push it one square at a time. Boulders can only be pushed, so plan your route.'); }
  }

  /** The boulder the player faces and the direction a push would take. */
  function facing(mx, mz) {
    const c = here(); if (c < 0 || isWall(B, c)) return null;
    const d = Math.abs(mx) > Math.abs(mz) ? (mx > 0 ? 1 : 3) : (mz > 0 ? 2 : 0);
    const e = next(B, c, d); if (e < 0) return null;
    const k = rockAt(S.s, e); if (k < 0) return null;
    const [x, z] = P.pos(e), [dx, dz] = DIRS[d];
    const gapD = (x - pl.x) * dx + (z - pl.z) * dz, off = Math.abs((x - pl.x) * dz + (z - pl.z) * dx);
    return { k, d, e, gap: gapD, off, aim: mx * dx + mz * dz };
  }

  S.target = (consider) => {
    if (P.done() || S.busy || !P.near(pl.x, pl.z)) return;
    const f = facing(Math.sin(pl.yaw), Math.cos(pl.yaw));
    if (!f) { V?.hint(-1); return; }
    const to = pushTo(B, S.s, f.k, f.d);
    V?.hint(to && S.armed ? to.to : -1, f.d);
    const [x, z] = P.pos(f.e);
    S.t ||= { camp: null, label: '' }; S.tp ||= { x: 0, z: 0 };
    S.tp.x = x; S.tp.z = z;
    S.t.label = !S.armed ? 'Use Strength' : to ? 'Push boulder' : 'Boulder is stuck';
    S.t.camp = !S.armed ? arm : async () => { if (to) await playerPush(f.k, f.d, true); else K.api.toast('It will not budge that way.'); };
    consider(S.t, S.tp, P.cell + 0.8, -1);
  };

  S.move = (mx, mz, dt) => {
    if (P.done()) return false;
    S.cool -= dt;
    if (S.busy) { pl.vx = pl.vz = 0; return true; }
    if (!P.near(pl.x, pl.z, 3)) return false;
    if (G.steer || G.autoDialog) {
      if (P.near(pl.x, pl.z, 1.5) && (mx || mz) && ready()) { K.script(S.auto); return true; }
      return false;
    }
    if (!mx && !mz) { S.push = 0; return false; }
    const f = facing(mx, mz);
    if (!f || f.aim < 0.75 || f.gap > h + 0.45 || f.off > h * 0.8) { S.push = Math.max(0, S.push - dt * 2); return false; }
    if (S.cool > 0) return false;
    if ((S.push += dt) < 0.18) return false;
    S.push = 0;
    if (!S.armed) { K.script(arm); return true; }
    if (!pushTo(B, S.s, f.k, f.d)) { S.cool = 1.2; sfx('weak'); K.api.toast('It will not budge that way.'); return false; }
    playerPush(f.k, f.d);
    return true;
  };

  /** Plays the solution. */
  S.auto = async () => {
    if (P.done()) return;
    if (!(await ensure(K.api, 'strength'))) return;
    S.armed = true;
    let plan = solve(B, Object.assign(S.s, { p: stand() }));
    if (!plan) { S.reset(); plan = solve(B, S.s); }
    if (V && !quiet() && plan) await summon(null, true); else K.use('strength');
    if (plan && !quiet()) {
      for (const m of plan) {
        for (const c of walk(B, S.s, stand(), m.stand) || [m.stand]) {
          const [x, z] = P.pos(c), x0 = pl.x, z0 = pl.z; pl.yaw = Math.atan2(x - x0, z - z0);
          await anim(0.16, (t) => { pl.x = lerp(x0, x, t); pl.z = lerp(z0, z, t); }, ease.lin);
        }
        await shove(m.k, m.d, { fast: true });
      }
    } else { S.s = clone(finalState(B)); show(); }
    await finish();
    if (P.near(pl.x, pl.z) && !free(B, S.s, here())) G.campaign.place(...P.start);
  };

  S.hud = () => {
    if (P.done() || !P.near(pl.x, pl.z, 2.5) || !owns('strength')) return null;
    const total = B.switches.length + B.holes.length, got = B.switches.filter((c) => rockAt(S.s, c) >= 0).length + S.s.filled.size;
    const ice = B.cell.includes(T.ICE);
    return {
      kick: 'Strength', title: `${P.name} · ${got}/${total}`, warn: S.stuck,
      note: S.stuck ? 'Stuck. Undo or reset.' : !S.armed ? (canUseHM('strength') ? 'Walk into a boulder' : 'Teach Strength to a Pokémon') : ice ? 'Boulders slide across ice' : B.holes.length ? 'Fill pits and cover switches' : 'Push boulders onto switches',
      acts: [
        { id: 'undo', label: 'Undo', key: 'Z', code: ['KeyZ', 'Backspace'], off: !S.hist.length, hot: S.stuck, fn: S.undo },
        { id: 'reset', label: 'Reset', key: 'F', code: ['KeyF'], off: !S.hist.length, fn: () => K.script(S.askReset) },
      ],
    };
  };

  /** Frames the whole board from above while the player works on it. */
  S.tick = () => {
    // walking away from the board sends the helper home
    if (helper() && !S.busy && !G.busy && !P.near(pl.x, pl.z, 4)) { S.armed = false; dismiss(); }
    if (V) V.obj.visible = Math.hypot(pl.x - P.at[0], pl.z - P.at[1]) < 130;
    const rig = K.play.rig, on = !P.done() && !G.freeCam && !G.noRender && P.near(pl.x, pl.z, S.shot ? 3 : 0.5);
    if (on) {
      const yaw = Math.atan2(-P.fwd[0], -P.fwd[1]);
      if (!S.shot) {
        const asp = innerWidth / innerHeight, across = P.fwd[0] ? P.hd : P.hw, deep = P.fwd[0] ? P.hw : P.hd;
        // on a phone held sideways the panel sits low, so the board rides higher
        const low = innerHeight < 560 && asp > 1 ? 3.5 : 0, pitch = P.roof ? 1.05 : 1.0;
        let fov = 50, dist = 0;
        for (;;) {
          const t = Math.tan(((fov * (asp < 1 ? 1.25 : 1)) / 2) * (Math.PI / 180));
          dist = Math.max((across + 1) / (t * asp), (deep + 2.5 + low) / t);
          // under a cave roof the camera comes closer and widens its view
          if (!P.roof || dist * Math.sin(pitch) <= P.roof || fov >= 80) break;
          fov += 5;
        }
        S.shot = { mid: new THREE.Vector3(P.at[0] - P.fwd[0] * low, V ? V.y : 0, P.at[1] - P.fwd[1] * low), yaw, pitch, dist, fov, dof: 0, drift: 0 };
      }
      if (!G.busy) { K.C.yaw = yaw; if (rig.shot !== S.shot) rig.setShot(S.shot); }
    } else if (S.shot) { if (rig.shot === S.shot) rig.release(); S.shot = null; }
  };

  S.reset();
  return S;
}
