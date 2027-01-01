// Grid rules and solver for Strength puzzles. Pure logic, usable in Node.
//
// Legend of a board, one character per cell, rows running north to south:
//   #  wall            .  floor           o  boulder         *  switch
//   O  boulder on a switch                ~  hole            =  ice (boulders slide on)
//   @  where the player starts            X  exit cell (floor the player must be able to reach)
//   ' ' outside the board
// A boulder pushed into a hole fills it for good and leaves floor. The board is solved once every
// switch carries a boulder, every hole is filled and the player can walk to every exit cell.

export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const FLOOR = 0, WALL = 1, SWITCH = 2, HOLE = 3, ICE = 4, EXIT = 5;

export function parse(rows) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length)), n = w * h;
  const cell = new Uint8Array(n).fill(WALL), outside = new Uint8Array(n);
  const rocks = [], switches = [], holes = [], exits = []; let start = -1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const ch = rows[j][i] ?? ' ', c = j * w + i;
    if (ch === ' ') { outside[c] = 1; continue; }
    if (ch === '#') continue;
    cell[c] = FLOOR;
    if (ch === '*' || ch === 'O') { cell[c] = SWITCH; switches.push(c); }
    if (ch === 'o' || ch === 'O') rocks.push(c);
    if (ch === '~') { cell[c] = HOLE; holes.push(c); }
    if (ch === '=') cell[c] = ICE;
    if (ch === 'X') { cell[c] = EXIT; exits.push(c); }
    if (ch === '@') start = c;
  }
  const B = { w, h, n, cell, outside, rocks, switches, holes, exits, start, step: [-w, 1, w, -1] };
  B.dead = deadCells(B);
  return B;
}

export const T = { FLOOR, WALL, SWITCH, HOLE, ICE, EXIT };

/** Turns a board clockwise by `q` quarter turns. */
export function rotate(rows, q = 0) {
  const w = Math.max(...rows.map((r) => r.length));
  let g = rows.map((r) => [...r.padEnd(w, ' ')]);
  for (let k = 0; k < ((q % 4) + 4) % 4; k++) g = g[0].map((_, i) => g.map((r) => r[i]).reverse());
  return g.map((r) => r.join(''));
}

const inside = (B, c, d) => {
  const i = (c % B.w) + DIRS[d][0], j = ((c / B.w) | 0) + DIRS[d][1];
  return i >= 0 && j >= 0 && i < B.w && j < B.h;
};
export const next = (B, c, d) => (inside(B, c, d) ? c + B.step[d] : -1);
export const isWall = (B, c) => c < 0 || B.cell[c] === WALL;

/** A fresh position: { rocks: cell per boulder (-1 once sunk), filled: Set of holes, p: player cell }. */
export const initial = (B) => ({ rocks: B.rocks.slice(), filled: new Set(), p: B.start });
export const clone = (s) => ({ rocks: s.rocks.slice(), filled: new Set(s.filled), p: s.p });

export const open = (B, s, c) => c >= 0 && B.cell[c] !== WALL && (B.cell[c] !== HOLE || s.filled.has(c));
export const rockAt = (s, c) => s.rocks.indexOf(c);
export const free = (B, s, c) => open(B, s, c) && rockAt(s, c) < 0;

/** Where boulder `k` comes to rest when pushed along d: { to, sink } or null. */
export function pushTo(B, s, k, d) {
  let c = next(B, s.rocks[k], d);
  if (isWall(B, c) || rockAt(s, c) >= 0) return null;
  for (;;) {
    if (B.cell[c] === HOLE && !s.filled.has(c)) return { to: c, sink: true };
    if (B.cell[c] !== ICE) return { to: c, sink: false };
    const e = next(B, c, d);
    if (isWall(B, e) || rockAt(s, e) >= 0) return { to: c, sink: false };
    c = e;
  }
}

export function apply(B, s, k, d) {
  const r = pushTo(B, s, k, d); if (!r) return null;
  const from = s.rocks[k];
  if (r.sink) { s.rocks[k] = -1; s.filled.add(r.to); } else s.rocks[k] = r.to;
  s.p = from;
  return { ...r, from, k, d };
}

/** Cells the player can walk to. */
export function reach(B, s, from = s.p) {
  const seen = new Uint8Array(B.n), q = [from]; seen[from] = 1;
  for (let i = 0; i < q.length; i++) for (let d = 0; d < 4; d++) {
    const e = next(B, q[i], d);
    if (e >= 0 && !seen[e] && free(B, s, e)) { seen[e] = 1; q.push(e); }
  }
  return seen;
}

export const goalsMet = (B, s) => B.switches.every((c) => rockAt(s, c) >= 0) && B.holes.every((c) => s.filled.has(c));
export function solved(B, s) {
  if (!goalsMet(B, s)) return false;
  if (!B.exits.length) return true;
  const r = reach(B, s);
  return B.exits.every((c) => r[c]);
}

/** Walking route between two cells, as a list of cells after `from`. */
export function walk(B, s, from, to) {
  if (from === to) return [];
  const prev = new Int32Array(B.n).fill(-1), q = [from]; prev[from] = from;
  for (let i = 0; i < q.length; i++) for (let d = 0; d < 4; d++) {
    const e = next(B, q[i], d);
    if (e < 0 || prev[e] >= 0 || !free(B, s, e)) continue;
    prev[e] = q[i];
    if (e === to) { const out = [e]; while (prev[out[0]] !== from) out.unshift(prev[out[0]]); return out; }
    q.push(e);
  }
  return null;
}

// Cells from which no goal can ever be reached, found by pulling a lone boulder back from each goal.
function deadCells(B) {
  const live = new Uint8Array(B.n), dead = new Uint8Array(B.n);
  if (B.cell.includes(ICE)) return dead;
  const q = [...B.switches, ...B.holes];
  for (const c of q) live[c] = 1;
  for (let i = 0; i < q.length; i++) for (let d = 0; d < 4; d++) {
    const a = next(B, q[i], d), b = a < 0 ? -1 : next(B, a, d);
    if (isWall(B, a) || isWall(B, b) || live[a]) continue;
    live[a] = 1; q.push(a);
  }
  // spare boulders may be parked anywhere
  if (B.rocks.length > B.switches.length + B.holes.length) return dead;
  for (let c = 0; c < B.n; c++) if (!live[c] && B.cell[c] !== WALL) dead[c] = 1;
  return dead;
}

/**
 * Fewest pushes that solve the board from s. Returns [{ k, d, stand }] or null.
 * `limit` caps the positions searched; `undefined` comes back when the search gave up.
 */
export function solve(B, s0 = initial(B), limit = 60000) {
  const key = (s, r) => {
    let m = 0; while (!r[m]) m++;
    return s.rocks.filter((c) => c >= 0).sort((a, b) => a - b).join(',') + '|' + [...s.filled].sort((a, b) => a - b).join(',') + '|' + m;
  };
  const nodes = [{ s: clone(s0), up: -1, mv: null }], seen = new Set();
  const r0 = reach(B, s0); seen.add(key(s0, r0));
  for (let i = 0; i < nodes.length; i++) {
    const { s } = nodes[i], r = i ? reach(B, s) : r0;
    if (goalsMet(B, s) && B.exits.every((c) => r[c])) {
      const out = []; for (let n = i; nodes[n].up >= 0; n = nodes[n].up) out.push(nodes[n].mv);
      return out.reverse();
    }
    for (let k = 0; k < s.rocks.length; k++) {
      const c = s.rocks[k]; if (c < 0) continue;
      for (let d = 0; d < 4; d++) {
        const stand = next(B, c, (d + 2) % 4);
        if (stand < 0 || !r[stand]) continue;
        const mv = pushTo(B, s, k, d);
        if (!mv || (!mv.sink && B.dead[mv.to])) continue;
        const t = clone(s); apply(B, t, k, d);
        const id = key(t, reach(B, t));
        if (seen.has(id)) continue;
        seen.add(id);
        if (nodes.length > limit) return undefined;
        nodes.push({ s: t, up: i, mv: { k, d, stand } });
      }
    }
  }
  return null;
}

/** The position left once the board is solved from the start. */
export function finalState(B) {
  if (B.final) return B.final;
  const s = initial(B);
  for (const m of solve(B, s) || []) apply(B, s, m.k, m.d);
  return (B.final = s);
}
