// Checks the HM challenges in Node: node tools/dev/hm-challenges-check.mjs
// Every Strength board is solvable, every site stands on sensible ground, and each obstacle really divides its area.
import { AREAS } from '../../src/campaign/registry.js';
import { SITES } from '../../src/campaign/hm/layout.js';
import { BOARDS } from '../../src/campaign/hm/boards.js';
import { parse, rotate, solve, finalState, solved, initial, apply, reach, T } from '../../src/campaign/hm/sokoban.js';
import { regions, bar } from '../../src/campaign/hm/regions.js';
import { fit } from '../../src/campaign/hm/dungeons.js';
import { current, assist, MAX_ASSIST } from '../../src/campaign/hm/courses.js';
import { STEPS, LINKS } from '../../src/campaign/world.js';
import { lifter, stored, canLift } from '../../src/campaign/hm/lifter.js';
import { GATE, huntGround } from '../../src/campaign/hm/gate.js';
import { makeMon } from '../../src/data.js';

const errs = [];
const check = (ok, m) => { if (!ok) errs.push(m); };

for (const [id, b] of Object.entries(BOARDS)) {
  check(b.rows.every((r) => r.length === b.rows[0].length), `${id}: ragged rows`);
  for (let q = 0; q < 4; q++) {
    const B = parse(rotate(b.rows, q)), t = Date.now(), s = solve(B);
    check(B.start >= 0 && B.exits.length === 1, `${id}: needs a start and one exit`);
    check(s && s.length, `${id} turned ${q}: unsolvable`);
    if (!s) continue;
    check(solved(B, finalState(B)), `${id}: final state not solved`);
    // the way through stays open once solved
    check(B.exits.every((c) => reach(B, finalState(B), B.start)[c]), `${id}: solved board blocks the way`);
    if (!q) console.log(`${String(b.level)} ${id.padEnd(9)} ${B.w}x${B.h}  ${B.rocks.length} boulders  ${s.length} pushes  ${Date.now() - t} ms`);
    const st = initial(B); for (const m of s) check(!!apply(B, st, m.k, m.d), `${id}: bad move`);
  }
}

for (const S of Object.values(SITES)) {
  const D = AREAS[S.area]; if (!D) { errs.push(`no area ${S.area}`); continue; }
  const inset = D.land ? 0 : 0.4;
  const deck = (x, z) => D.deckSet.d(x, z) < 0, wet = (x, z) => D.waterSet.d(x, z) < 0.3;
  const land = (x, z) => deck(x, z) || (D.walk.d(x, z, 4) < -inset && !wet(x, z));
  const water = (x, z) => D.surfSet.d(x, z) < -0.5 && !deck(x, z) && (wet(x, z) || D.walk.d(x, z, 4) >= -inset);
  const cuts = [];
  for (const P of S.puzzles) {
    for (let c = 0; c < P.B.n; c++) if (P.B.cell[c] !== T.WALL) check(land(...P.pos(c)), `${P.id}: cell ${c} off the floor`);
    check(land(...P.entry), `${P.id}: entry off the floor`);
    check(land(...P.out), `${P.id}: way out off the floor`);
    check(land(...P.lever), `${P.id}: lever off the floor`);
    if (P.guide) check(land(...P.guide.at), `${P.id}: guide off the floor`);
    if (P.gate) { const g = bar(P.gate.at, P.gate.yaw, P.gate.hw); cuts.push({ id: P.id, a: P.entry, b: P.out, test: (x, z) => P.near(x, z, 0.5) || g(x, z) }); }
  }
  for (const g of S.gaps) {
    check(land(...g.a) && land(...g.b), `${g.id}: take-off off the ground`);
    check(!land(g.cx, g.cz), `${g.id}: the middle of the gap is walkable`);
    if (g.guide) check(land(...g.guide.at), `${g.id}: guide off the ground`);
    cuts.push({ id: g.id, a: g.a, b: g.b, test: () => false });
  }
  for (const L of S.locks) {
    for (const e of [...L.ends, ...(L.at || [])]) check(land(...e), `${L.id}: ${e} off the floor`);
    if (L.path) for (const e of L.path) check(land(...e), `${L.id}: path point ${e} off the floor`);
    cuts.push({ id: L.id, a: L.ends[0], b: L.ends[1], test: L.kind === 'path' ? (x, z) => L.pitSet.d(x, z) < 0.5 : bar(L.gate.at, L.gate.yaw || 0, L.gate.hw) });
  }
  for (const o of S.gates) { const fx = Math.sin(o.yaw) * 4, fz = Math.cos(o.yaw) * 4; cuts.push({ id: o.id, a: [o.at[0] + fx, o.at[1] + fz], b: [o.at[0] - fx, o.at[1] - fz], test: bar(o.at, o.yaw, o.hw) }); }
  for (const f of S.flows) {
    // water stays open: no whirlpools, no walls of rock, and currents only ever lend a hand
    check(!f.whirls && !f.rocks && !f.ring, `${f.id}: obstacles left in the water`);
    for (const l of [...f.lanes, ...(f.waters?.streams || [])]) {
      check(l.speed <= MAX_ASSIST, `${f.id}: current too strong`);
      const i = (l.pts.length - 1) >> 1, m = [(l.pts[i][0] + l.pts[i + 1][0]) / 2, (l.pts[i][1] + l.pts[i + 1][1]) / 2];
      const v = current([l], m[0], m[1], {}), sp = Math.hypot(v.x, v.z);
      if (!sp) continue;
      const ux = v.x / sp, uz = v.z / sp, push = (mx, mz) => { const o = assist({ ...v }, mx, mz, l.both); return Math.hypot(o.x, o.z); };
      check(push(0, 0) === 0 && push(-uz, ux) === 0 && (l.both || push(-ux, -uz) === 0), `${f.id}: current fights the rider`);
    }
    if (f.carrier) continue;
    for (let i = 0; i < f.way.length - 1; i++) for (let t = 0; t <= 1; t += 0.1) {
      const x = f.way[i][0] + (f.way[i + 1][0] - f.way[i][0]) * t, z = f.way[i][1] + (f.way[i + 1][1] - f.way[i][1]) * t;
      if (!(water(x, z) || land(x, z))) { errs.push(`${f.id}: way blocked at ${x.toFixed(1)},${z.toFixed(1)}`); break; }
    }
    if (f.indoor) {
      // still a crossing that needs Surf, and wide enough to choose any line
      const b = D.box, R = regions([b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1], land, [], 1);
      check(R.at(...f.way[0]) !== R.at(...f.way[f.way.length - 1]), `${f.id}: can be crossed on foot`);
      for (let x = -12; x <= 12; x += 4) for (let z = -6; z <= 6; z += 2) check(water(x, z), `${f.id}: water closed at ${x},${z}`);
    }
  }
  if (cuts.length) {
    // on foot only where a gap is the intended way in
    const foot = S.gaps.some((g) => g.main);
    const b = D.box, R = regions([b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1], (x, z) => land(x, z) || (!foot && water(x, z)), cuts, D.land ? 2 : 1);
    for (const c of cuts) check(R.at(...c.a) && R.at(...c.b) && R.at(...c.a) !== R.at(...c.b), `${c.id}: can be walked around in ${S.area}`);
  }
  console.log(`${S.area.padEnd(14)} ${[...S.puzzles.map((p) => 'strength:' + p.board), ...S.gaps.map((g) => 'fly:' + g.id), ...S.flows.map((f) => (f.carrier ? 'waters' : 'surf:' + f.id)), ...(S.dark ? ['dark'] : []), ...S.locks.map((l) => 'flash:' + l.id), ...S.cuts.map((c) => 'cut:' + c.id)].join(' ')}`);
}

// fitting a board into a chamber from any side
for (const [e, x] of [[[0, 10], [3, -10]], [[0, -10], [-2, 10]], [[-10, 0], [10, 2]], [[10, 0], [-10, -2]]]) {
  const s = fit({ id: 't', at: [0, 0], size: [20, 20], entry: e, exit: x, exitW: 3.5 }, { board: 'causeway' });
  check(Math.hypot(...s.at) < 6 && s.cell >= 1.7, 'fit failed');
}

// every reserved dungeon site holds a challenge, and the Victory Road boards gate the way on
for (const D of Object.values(AREAS)) for (const s of D.sites || []) {
  const S = SITES[D.id];
  check(S && [...S.puzzles, ...S.flows, ...S.locks].some((o) => o.id === s.id), `${D.id}: site ${s.id} is empty`);
}
for (const id of ['victoryroad_2f', 'victoryroad_3f']) {
  const P = SITES[id]?.puzzles[0];
  check(P?.main && P.gate, `${id}: needs a required Strength board`);
  // nothing earned before Victory Road may open it
  const early = STEPS.slice(0, STEPS.findIndex((q) => q.flag === 'lorelei')).map((q) => q.flag);
  check(P && !P.past.some((k) => early.includes(k)), `${id}: opens too early`);
}

// who pushes for Strength
{
  const mon = (id, moves, hp = 10) => Object.assign(makeMon(id, 20, { moves }), { hp });
  const pick = (party, box = []) => lifter({ party, box })?.id || null;
  check(pick([mon('onix', ['tackle']), mon('machop', ['strength'])]) === 'machop', 'lifter: a knower comes first');
  check(pick([mon('pidgey', ['gust']), mon('onix', ['tackle'])]) === null, 'lifter: one that could only learn it does not push');
  check(pick([mon('machop', ['strength'], 0), mon('onix', ['strength'])]) === 'onix', 'lifter: conscious first');
  check(pick([mon('machop', ['strength'], 0), mon('pidgey', ['gust'])]) === 'machop', 'lifter: a fainted one still helps');
  check(pick([mon('pidgey', ['gust'])], [mon('geodude', ['strength'])]) === null, 'lifter: storage does not push');
  check(stored({ box: [mon('geodude', ['tackle'])] })?.id === 'geodude', 'lifter: a stored helper is named');
  check(pick([mon('pidgey', ['gust'])]) === null, 'lifter: nobody is lent');
}

// the boulder before the Fuchsia Gym
{
  const D = AREAS[GATE.area], b = D.blocks.find((q) => q.id === 'hmc_' + GATE.id), door = D.portals[GATE.link];
  check(b?.kind === 'strength' && door && Math.hypot(b.x - door.x, b.z - door.z) < 2.5, 'gymrock: a boulder stands before the gym door');
  check(LINKS.filter((l) => l.a === GATE.inside || l.b === GATE.inside).length === 1, 'gymrock: the gym has one way in');
  const i = STEPS.findIndex((q) => q.flag === 'strength'), j = STEPS.findIndex((q) => q.flag === 'koga');
  check(i >= 0 && i < j, 'gymrock: Strength comes before Koga');
  check(!GATE.past.some((k) => STEPS.slice(0, j).some((q) => q.flag === k)), 'gymrock: opens too early');
  const c = AREAS.k_safari.zoneList.find((z) => z.id === 'fuch_saf_c').enc;
  check(c.some((e) => e[0] === 'rhyhorn' && canLift(e[0])), 'gymrock: Rhyhorn can be caught before the gate');
  for (const a of ['k_fuchsia', 'victoryroad', 'victoryroad_2f', 'victoryroad_3f']) check(canLift(huntGround(AREAS, a)?.id), `autopilot finds a helper from ${a}`);
}

if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
console.log('ok');
