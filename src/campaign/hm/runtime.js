import { G } from '../../state.js';
import { DEX, nameOf } from '../../data.js';
import { cry, sfx } from '../../audio.js';
import { SCENES } from '../scenes.js';
import { fxOf, quiet, slash, leafBurst } from '../build/traversal/fx.js';
import { gesture } from '../build/traversal/rider.js';
import { SITES, find } from './layout.js';
import { HMS, live, has, owns } from './common.js';
import { ensure, obtain } from './story.js';
import { regions, bar } from './regions.js';
import { createBoard } from './strength.js';
import { createGap } from './fly.js';
import { createFlow, dressWaters } from './surf.js';
import { createDark } from './flash.js';
import { thicketModel, mouthView } from './props.js';
import { showHud } from './hud.js';
import { createPusher } from './pusher.js';
import { useBoulder, pushTrial, hasBoulders } from './boulders.js';
import { lifter } from './lifter.js';
import { userOf, canUseHM, ready, refusalFor, scripted } from './known.js';
import { wayHome, farSide } from './rescue.js';
import { LINK } from '../world.js';
import { portalsOf } from '../route.js';
import { GATE, gateOpen } from './gate.js';

// Browser side of the HM challenges. campaign/runtime.js hands over its hooks through installHM.

let K = null;

/** Keeps a chapter's own scenery out of the ground the challenges use. */
function wrapScene(id) {
  const S = SITES[id], sc = SCENES[id];
  if (!S || !sc || sc.hm) return;
  const drop = S.gaps.flatMap((g) => g.clear || []);
  const inGap = (x, z) => S.carve.some((g) => { const [u, v] = g.local(x, z), [l, r] = g.carve.len; return Math.abs(u) < g.half + 1 && v > -l && v < r; })
    || S.puzzles.some((P) => P.near(x, z, 0.8)) || drop.some(([a, b, r]) => Math.hypot(x - a, z - b) < r);
  const take = (ctx) => { for (const [x, z, r] of S.keep) ctx.take(x, z, r); };
  const w = { ...sc, hm: true };
  w.reserve = (ctx) => { take(ctx); sc.reserve?.(ctx); };
  w.build = (ctx) => {
    take(ctx);
    const add = ctx.add;
    if (add) ctx.add = (kind, x, z, ...r) => (inGap(x, z) ? undefined : add.call(ctx, kind, x, z, ...r));
    sc.build?.(ctx);
    if (add) ctx.add = add;
    dressWaters(ctx, S);
  };
  SCENES[id] = w;
}

function build(A) {
  const S = SITES[A.id]; if (!S || !K) return;
  const H = (A.hm = { S, boards: [], gaps: [], flows: [] });

  // stray scenery colliders inside boards and on take-off points
  for (const c of A.cols) {
    if (c.passable) continue;
    if (S.puzzles.some((P) => P.near(c.x, c.z, 0.5)) || S.gaps.some((g) => [g.a, g.b].some(([x, z]) => Math.hypot(c.x - x, c.z - z) < 1.8))) c.off = true;
  }

  // ground for spires and boards
  const g0 = A.ground;
  const spires = S.gaps.filter((g) => g.spire !== undefined);
  if (spires.length) A.ground = (x, z) => { for (const g of spires) if (Math.hypot(x - g.isle[0], z - g.isle[1]) < g.isle[2] + 1.5) return g.spire + 0.04; return g0(x, z); };

  // caves carry no water field, so tell the surf mount where the surface lies
  const wet = S.flows.find((f) => f.indoor);
  if (wet && !A.field) A.hmWaterY = wet.y;

  for (const P of S.puzzles) H.boards.push(createBoard(A, P, K));
  if (H.boards.some((b) => b.V) && !A.indoor) {
    const g1 = A.ground;
    A.ground = (x, z) => { for (const b of H.boards) if (b.V && b.P.near(x, z)) return Math.max(b.V.y, g1(x, z)); return g1(x, z); };
  }
  for (const g of S.gaps) H.gaps.push(createGap(A, g, K));
  for (const f of S.flows) H.flows.push(createFlow(A, f, K));
  H.dark = createDark(A, S, K);
  if (!G.noRender) for (const m of S.mouths) mouthView(A, m);

  // which obstacles separate which parts of the area
  const cuts = [];
  for (const b of H.boards) if (b.P.gate) cuts.push({ b, a: b.P.entry, b2: b.P.out, test: (x, z) => b.P.near(x, z, 0.5) || bar(b.P.gate.at, b.P.gate.yaw, b.P.gate.hw)(x, z) });
  for (const g of H.gaps) cuts.push({ g, a: g.g.a, b2: g.g.b, test: () => false });
  for (const l of H.dark.locks) cuts.push({ l, a: l.L.ends[0], b2: l.L.ends[1], test: l.L.kind === 'path' ? (x, z) => l.L.pitSet.d(x, z) < 0.5 : bar(l.L.gate.at, l.L.gate.yaw || 0, l.L.gate.hw) });
  for (const o of S.gates) { const fx = Math.sin(o.yaw) * 4, fz = Math.cos(o.yaw) * 4; cuts.push({ o, a: [o.at[0] + fx, o.at[1] + fz], b2: [o.at[0] - fx, o.at[1] - fz], test: bar(o.at, o.yaw, o.hw) }); }
  let R = null;
  const walkable = (x, z) => A.land(x, z) || A.onWater(x, z);
  H.regions = () => (R ||= regions(A.navBox, walkable, cuts.map((c) => ({ ...c, b: c.b2, board: c.b })), A.camp.land ? 2 : 1));
  H.beyond = (near, far, p) => { const r = H.regions(), f = r.at(...far); return !!f && f !== r.at(...near) && r.at(p.x, p.z) === f; };

  // walking and routing
  const inside = A.inside, nav = A.navInside, pits = H.dark.locks.filter((l) => l.L.kind === 'path');
  if (pits.length) { A.inside = (x, z) => inside(x, z) && !pits.some((l) => l.blocks(x, z)); }
  // with nobody to fly, routes stay on the ground
  const grounded = () => !!H.gaps.length && scripted() && !!G.S && !ready('fly');
  if (H.gaps.length) { const key = A.navKey; A.navKey = () => (key ? key() : 0) + (grounded() ? 2 : 0); }
  A.navInside = (x, z) => {
    if (H.gaps.some((g) => g.over(x, z)) && !grounded()) return true;
    if (pits.some((l) => l.avoid(x, z))) return false;
    return nav(x, z);
  };
  if (H.gaps.length) {
    const far = A.farOutside;
    A.farOutside = (x, z, m) => far(x, z, m) && !H.gaps.some((g) => { const [u, v] = g.g.local(x, z); return Math.abs(u) < g.g.len / 2 + m && Math.abs(v) < m + 2; });
  }

  A.updaters.push((dt) => {
    if (G.area !== A || G.mode !== 'play') return;
    for (const b of H.boards) b.tick(dt);
    H.dark.tick(dt);
  });
}

function enter(A) {
  const H = A.hm, prev = K.group;
  K.group = H?.S.dark?.group || null;
  // light lasts while the player stays inside one cave system
  if (!K.group || K.group !== prev || K.save !== G.S) live.lit.clear();
  K.save = G.S;
  showHud(null);
  if (!H) return;
  const P = K.P;
  for (const b of H.boards) {
    // a save standing past an unsolved board finds it solved
    if (!b.P.done() && b.P.gate && G.S && ((b.P.past || []).some(has) || H.beyond(b.P.entry, b.P.out, P))) { G.S.flags[b.P.flag] = 1; G.dirty = true; A.syncBlocks(); }
    b.enter();
  }
  for (const g of H.gaps) g.enter();
  for (const f of H.flows) f.enter();
  K.beyond = H.beyond;
  H.dark.enter();
  K.beyond = null;
}

function via(area, w, p) {
  const A = G.area, H = A?.hm; if (!H || A.id !== area) return null;
  const shut = (c, fwd) => {
    if (c.board) return c.board.P.done() ? 1 : fwd ? 2 : 3;
    if (c.g) return 2;
    if (c.l) return c.l.L.done() ? 1 : 2;
    if (c.o) return has(c.o.flag) ? 1 : fwd ? Infinity : 2;
    return 1;
  };
  if (!H.boards.length && !H.gaps.length && !H.dark.locks.length && !H.S.gates.length) return null;
  const stop = (c, fwd) => (c.board ? !c.board.P.done() : c.g ? true : c.l ? !c.l.L.done() && !(c.l.L.kind === 'path' && live.lit.has(c.l.L.group)) : !has(c.o.flag) && !fwd);
  // While the one-way gate is shut, dry ground decides: in over the gap, and with nobody to fly back, out through the gate.
  const gate = H.S.gates[0], gap = H.S.gaps.find((g) => g.main);
  if (gate && gap && !has(gate.flag)) {
    const far = farSide(A.camp, gap, bar(gate.at, gate.yaw, gate.hw)), out = far(p.x, p.z);
    if (out !== far(w.x, w.z) && (!out || (scripted() && !ready('fly')))) {
      const at = out ? [gate.at[0] - Math.sin(gate.yaw) * 1.6, gate.at[1] - Math.cos(gate.yaw) * 1.6] : gap.a;
      return (gate.wp = Object.assign(gate.wp || {}, { x: at[0], z: at[1], area }));
    }
  }
  const hitc = H.regions().first(p, w, shut, stop); if (!hitc) return null;
  const { c, fwd } = hitc;
  const pt = (at) => (c.wp = Object.assign(c.wp || {}, { x: at[0] ?? at.x, z: at[1] ?? at.z, area }));
  if (c.board && !c.board.P.done()) return fwd ? pt(c.board.P.start) : pt(c.board.P.gate.at);
  if (c.g) return pt(fwd ? c.g.g.a : c.g.g.b);
  if (c.l && !c.l.L.done()) {
    if (!fwd) return pt(c.l.L.gate?.at || c.l.L.ends[1]);
    return pt(c.l.guide());
  }
  if (c.o && !has(c.o.flag)) return pt(c.o.at);
  return null;
}

function move(A, mx, mz, dt) {
  const H = A.hm;
  for (const list of [H.boards, H.gaps, H.flows]) for (const o of list) if (o.move(mx, mz, dt)) { showHud(null); return true; }
  if (H.dark.move(mx, mz, dt)) { showHud(null); return true; }
  if (!G.noRender) {
    let v = null;
    for (const b of H.boards) if ((v = b.hud())) break;
    showHud(v || H.dark.hud());
  }
  return false;
}

const findLive = (list, key, id) => G.area?.hm?.[list]?.find((o) => o[key].id === id);
const findLock = (id) => G.area?.hm?.dark.locks.find((l) => l.L.id === id);

async function act(kind, id, arg) {
  switch (kind) {
    case 'fly': return findLive('gaps', 'g', id)?.fly(arg);
    case 'reset': return findLive('boards', 'P', id)?.askReset();
    case 'solve': return findLive('boards', 'P', id)?.auto();
    case 'flash': return G.area?.hm?.dark.flash(false);
    case 'lock': return findLock(id)?.inspect();
    case 'switch': return findLock(id)?.press(arg);
    case 'cut': return cut(find('cuts', id), arg);
    case 'trial': return pushTrial(K, id, arg);
    default: return undefined;
  }
}

async function cut(c, b) {
  if (!(await ensure(K.api, 'cut', { look: b.text }))) return false;
  if (!K.api.auto && !(await K.api.ask('', 'Thorny brambles choke the path. Use Cut?'))) return false;
  const A = G.area, v = A.blockViews?.get(b);
  await K.perform('cut', { at: [b.x, b.z], run: async () => {
    gesture('command');
    sfx('cut');
    if (v && !quiet()) {
      const y = A.ground(b.x, b.z), f = fxOf(A);
      for (let i = 0; i < 4; i++) slash(A, b.x + (i - 1.5) * 0.8, y + 1 + (i % 2) * 0.5, b.z, i * 1.3, 2, 0xc8ffd8, i * 0.08);
      leafBurst(f, b.x, y + 1.2, b.z, y, [0x7cc060, 0xa8d870, 0xff7090], 60, 5);
    }
    if (v) await v.clear();
  } });
  return true;
}

/** Refuses Surf. A player cut off from the way out is offered a lift back. */
async function refuseSurf() {
  const A = G.area, { api, P } = K;
  if (owns('surf')) await api.say('', refusalFor('surf', A.id));
  else await obtain(api, 'surf', { look: 'Deep water stretches ahead.' });
  const home = wayHome(A.camp, P.x, P.z);
  if (!home || !(await api.ask('', 'A passing boat offers you a lift back to the main shore. Go along?'))) return;
  await api.fade(1);
  G.campaign.place(home.x, home.z, home.yaw);
  await api.fade(0);
}

/**
 * Whether a crossing by sea may go ahead. Resolves true to pass. A rider already on the water carries on,
 * and the way back from an island is never shut for good.
 */
async function crossing(p) {
  const L = LINK[p.link];
  if (L?.gate !== HMS.surf.item || G.campaign.surfing) return true;
  const m = ready('surf');
  if (m) { if (p.area === 'world') K.use('surf'); return true; }
  await K.api.say('', refusalFor('surf', p.area));
  if (L.a === p.area || !(await K.api.ask('', 'A ferry is about to leave for the mainland. Take it?'))) return false;
  // straight to the mainland, past the open sea in between
  const out = portalsOf('world').sea_n;
  G.exitCam = true;
  await G.warp('world', out.spawn.x, out.spawn.z, out.yaw);
  return false;
}

/** Wraps the campaign runtime's hooks. */
export function installHM(R, { play, P, C, script, api }) {
  K = {
    play, P, C, script, api, fol: null, group: null, flying: false, beyond: null,
    use(hm) { const m = ready(hm); if (!m) return; cry(DEX[m.id].no); if (!G.autoDialog) api.toast(`${nameOf(m)} used ${HMS[hm].name}!`); },
    /** The Pokémon that knows `hm` comes out and performs it. */
    perform(hm, o) { const m = ready(hm); return m ? K.pusher.perform({ id: m.id, shiny: !!m.shiny, name: nameOf(m), mon: m }, HMS[hm].name, o) : undefined; },
  };
  K.pusher = createPusher(K); K.useBlock = R.useBlock;
  R.useBlock = async (b) => { if (b.id === 'hmc_' + GATE.id) bumped = true; if (b.kind !== 'strength' || has(b.key) || (b.until && api.held(b.until)) || !(await useBoulder(K, b))) return K.useBlock(b); };
  const follow = play.follow;
  play.follow = (f, dt) => { if (!K.pusher.drive(f, dt)) follow(f, dt); };
  live.act = act; live.via = via;
  live.model = (kind, A, b) => (kind === 'thicket' ? thicketModel(A, b) : null);
  live.calm = () => {
    const H = G.area?.hm; if (!H) return false;
    return K.flying || H.boards.some((b) => b.P.near(P.x, P.z, 4)) || H.flows.some((f) => f.inside(P.x, P.z)) || H.dark.locks.some((l) => l.L.pitSet && l.L.pitSet.d(P.x, P.z) < 3);
  };
  const o = { build: R.build, enter: R.enter, targets: R.targets, move: R.move, pose: R.pose, needs: R.needs, speed: R.speed };
  R.build = (id, std) => { wrapScene(id); const A = o.build(id, std); build(A); return A; };
  R.enter = (A) => { bumped = false; K.pusher.drop(); K.fol = null; o.enter(A); enter(A); };
  R.targets = (A, consider) => { o.targets(A, A.id === GATE.area && !gateOpen() ? (t, ...a) => { if (t.portal?.link !== GATE.link) consider(t, ...a); } : consider); if (A.hm) for (const b of A.hm.boards) b.target(consider); };
  let bumped = false;
  R.move = (A, mx, mz, dt) => {
    if (A.hm && move(A, mx, mz, dt)) return;
    // walking into the gate boulder explains it once per approach
    if (A.id === GATE.area && !G.steer && !gateOpen()) {
      const b = A.camp.blocks.find((q) => q.id === 'hmc_' + GATE.id), dx = b.x - P.x, dz = b.z - P.z, d = Math.hypot(dx, dz);
      if (d > b.r + 7) bumped = false;
      else if (!bumped && (mx || mz) && d < b.r + 1.4 && (dx * mx + dz * mz) / d > 0.5) { bumped = true; script(() => R.useBlock(b)); return; }
    }
    o.move(A, mx, mz, dt);
  };
  R.pose = (A, dt, fol) => { K.fol = fol; o.pose(A, dt, fol); const mon = K.pusher.cur; if (mon && (!mon.fol || mon.fol !== fol)) { if (mon.fol) K.pusher.drop(); else K.pusher.tick(dt); } if (K.flying && fol) fol.c.obj.visible = false; };
  R.needs = (id, x, z) => { const out = o.needs(id, x, z); if (G.S) for (const hm of ['cut', 'fly', 'flash']) { const m = canUseHM(hm) && userOf(hm); if (m) out.push(m.id); } if (G.S && (SITES[id]?.puzzles.length || hasBoulders(R.AREAS[id]))) { const L = lifter(); if (L) out.push(L.id); } return out; };
  R.speed = (A) => (A.hm?.boards.some((b) => b.busy) ? 0 : A.hm?.boards.some((b) => b.shot) ? 0.75 : o.speed(A));
  R.hm = { SITES, live, K, perform: K.perform, refuseSurf, crossing };
  return R;
}
