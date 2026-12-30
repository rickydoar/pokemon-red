import { rng, clamp, lerp, fbm, smooth } from '../../../../../core.js';
import { boulder, column, crag, crystals } from '../../../../../hd/arenas/rock/geo.js';
import { GYM } from '../../layout/gym.js';
import { Kit, KIND, Q, P, ROCKS, PI, HP, TAU, count, surf, mix, mul, stone, brick, metal, plain, glow, blk, disc, taper, spike, earthBadge, rocketR, pier, fireBowl, sconce, ogive, niche, strataRelief, outcrop, statue } from './kit.js';
import { ROOMS, BOUNDS, mid, inside, floorD, headroom, wallRuns } from './plan.js';
import * as F from './props.js';

// Static architecture of the Viridian Gym: halls sunk into a canyon of banded ochre rock.

const TERRACE = 0.7;   // height of the galleries beside the halls
const GALLERY = 3.2;   // their depth
const S = GYM.spots;

/** Solid props standing on walkable floor: [x, z, r] or [x, z, hw, hd]. Independent of quality. */
export function colliders() {
  const T = ROOMS.throne, V = ROOMS.vault, out = [];
  for (const s of [S.statueL, S.statueR]) out.push([s[0], s[1], 0.6]);
  // desk and the throne behind it, back to the wall
  out.push([S.desk[0], (T[1] + S.desk[1] + 0.65) / 2, 2.6, (S.desk[1] + 0.65 - T[1]) / 2]);
  out.push([S.ledger[0], S.ledger[1], 0.5]);
  for (const [x, z] of throneFires()) out.push([x, z, 0.6]);
  for (const s of [-1, 1]) out.push([mid(T)[0] + s * ((T[2] - T[0]) / 2 - 1.2), T[1] + 1.2, 1.7]);
  out.push([V[0] + 0.7, V[1] + 0.7, 0.8], [V[2] - 0.7, V[1] + 0.6, 0.7], [mid(V)[0], V[1] + 0.35, 2.3, 0.4], [V[2] - 0.8, V[3] - 0.8, 0.7]);
  return out;
}
export function throneFires() {
  const g = S.giovanni, T = ROOMS.throne, cx = g[0];
  return [[cx - 6.6, g[1] - 0.5], [cx + 6.6, g[1] - 0.5], [cx - 6.6, T[3] - 3.6], [cx + 6.6, T[3] - 3.6]];
}

export function buildHalls() {
  const W = new Kit(31), K = new Kit(32), R = rng(808), rnd = (a, b) => a + R() * (b - a);
  const H = { W, K, flames: [], throneFlames: [], fires: [], halos: [], pools: [], grit: [], banners: [], signs: [], taken: [] };
  const fire = (x, y, z, s = 0.8, h = 1.1, list = H.flames) => {
    const f = fireBowl(K, x, y, z, s, h); list.push(f);
    H.fires.push({ x, y: f.y, z, r: 6.5 * s, i: 0.75 });
    if (list === H.flames) H.halos.push({ x, y: f.y + 0.8 * s, z, r: 2.6 * s, c: [0.4, 0.16, 0.04], push: s });
    return f;
  };
  const torch = (x, y, z, s = 0.45) => {
    const f = sconce(K, x, y, z, s); H.flames.push(f);
    H.fires.push({ x: f.x, y: f.y, z: f.z, r: 5, i: 0.6 });
    H.halos.push({ x: f.x, y: f.y + 0.4, z: f.z, r: 1.6, c: [0.35, 0.14, 0.04], push: 0.6 });
  };
  const take = (x0, z0, x1, z1) => H.taken.push([x0, z0, x1, z1]);
  const both = (x, y, z, ry, fn) => { W.push(x, y, z, ry); K.push(x, y, z, ry); fn(); W.pop(); K.pop(); };

  // ------------------------------------------------------------ generic edges
  const runs = wallRuns();
  const isHall = (n) => n === 'hall1' || n === 'hall2' || n === 'foyer' || n === 'throne';
  const vaultish = (n) => n === 'vault' || n === 'vaultDoor';

  /** Gap of solid ground behind a wall run. */
  const behind = (r, u = 0.5) => {
    const x = lerp(r.ax, r.bx, u), z = lerp(r.az, r.bz, u);
    for (let d = 0.25; d < 14; d += 0.25) if (inside(x + r.nx * d, z + r.nz * d)) return d;
    return 99;
  };

  for (const r of runs) {
    const gap = Math.min(behind(r, 0.2), behind(r, 0.5), behind(r, 0.8));
    r.gap = gap;
    if (r.room === 'throne' && r.nz < 0) continue; // built by hand
    both(r.cx, 0, r.cz, r.ry, () => {
      const L = r.len;
      if (r.nz > 0) {
        if (r.room === 'foyer') { const e = GYM.exit[0] - r.cx, a = e - 2.4 + L / 2, b = L / 2 - e - 2.4; W.push(-L / 2 + a / 2, 0, 0); curb(W, a); W.pop(); W.push(L / 2 - b / 2, 0, 0); curb(W, b); W.pop(); }
        else curb(W, L, vaultish(r.room));
      }
      else if (r.nz < 0) {
        if (r.room === 'vault') vaultWall(W, L, 4.2, 1);
        else if (vaultish(r.room)) { stone(W, P.basaltD); blk(W, 0, 0, -0.5, L, 1.6, 1); for (let x = -L / 2 + 0.5; x < L / 2; x += 1.1) boulder(W, x, 1.2, -0.6, 0.8, 1.0, W.pick(ROCKS)); }
        else if (gap < 14) divider(W, K, L, gap, r, torch, H);
        else outerWall(W, K, L, 6.5, torch, H, r);
      } else if (vaultish(r.room)) { /* open bay for the hoard */ }
      else if (!isHall(r.room)) laneWall(W, L, r, gap);
      else gallery(W, K, L, Math.min(gap, GALLERY), r);
    });
    // remember the footprint so loose rock keeps off it
    const dep = r.nz > 0 ? 0.8 : r.nz < 0 ? (gap < 14 ? gap : 1.6) : vaultish(r.room) || !isHall(r.room) ? 1 : GALLERY + 1.4;
    const xs = [r.ax, r.bx, r.ax + r.nx * dep, r.bx + r.nx * dep], zs = [r.az, r.bz, r.az + r.nz * dep, r.bz + r.nz * dep];
    take(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
  }

  // ------------------------------------------------------------ gate frames
  for (const g of GYM.gates) {
    both(g.at[0], 0, g.at[1], g.yaw || 0, () => {
      plain(W, P.ink); W.box(0, 0.01, 0, g.hw * 2, 0.02, 1.1, { b: 0 });
      metal(W, P.bronze); for (const s of [-1, 1]) W.box(0, 0.02, s * 0.6, g.hw * 2, 0.04, 0.12, { b: 0 });
      for (const s of [-1, 1]) {
        const x = s * (g.hw + 0.75);
        if (g.side) {
          // keep the southern jamb low for the camera
          const tall = -Math.sin(g.yaw || 0) * s < 0;
          if (!tall) {
            // a low steel plinth with a warning lamp
            stone(W, 0x3c3c4a); blk(W, x - s * 0.3, 0, 0, 0.8, 0.7, 2.6);
            metal(W, 0x5a5e70); blk(W, x - s * 0.3, 0.7, 0, 0.9, 0.12, 2.7);
            glow(W, P.redGlow, 0.5); W.box(x - s * 0.3, 0.83, 0, 0.14, 0.03, 2.2, { b: 0 });
            continue;
          }
          for (let i = 0; i < 3; i++) column(W, x + s * 0.1, -0.3, -0.9 + i * 0.9, 0.75, 2.8 + (i % 2) * 0.8, ROCKS[(i + 1) % 4], { detail: 0.9 });
          continue;
        }
        // the posts before the throne hall stay low so they do not crowd the view of it
        const fore = g.at[1] - ROOMS.throne[3] < 6, ph = fore ? 2.5 : 3.1;
        pier(W, x, 0, 0, 1.2, ph, { trim: P.ochreL, finial: fore });
        stone(W, P.basaltD); blk(W, x, 0, 0, 1.6, 0.5, 1.8);
        glow(W, P.amber, 0.5); W.rbox(x, 1.7, 0.6, 0.3, 0.3, 0.06, 0, 0, PI / 4, { b: 0 });
        if (fore) continue;
        const f = fireBowl(K, x, ph, 0, 0.7, 0.35); H.flames.push(f);
        H.fires.push({ x: f.x, y: f.y, z: f.z, r: 6, i: 0.7 });
        H.halos.push({ x: f.x, y: f.y + 0.6, z: f.z, r: 2, c: [0.4, 0.16, 0.04], push: 0.8 });
      }
    });
  }

  // ------------------------------------------------------------ foyer
  {
    const [x0, z0, x1, z1] = ROOMS.foyer, [ex, ez] = GYM.exit, cz = (z0 + z1) / 2;
    for (const s of [S.statueL, S.statueR]) {
      const turn = s[0] < ex ? 0.3 : -0.3;
      statue(K, s[0], 0, s[1], (s[2] || 0) + turn, 1.1, { col: 0xa89888 });
      H.pools.push({ x: s[0], z: s[1] + 0.5, r: 3, core: 0.4 });
    }
    // doorway: a lit threshold between two low posts
    for (const s of [-1, 1]) {
      stone(W, P.basalt); blk(W, ex + s * 2.1, 0, z1 + 0.4, 0.9, 1.0, 0.9);
      metal(W, P.gold); W.ball(ex + s * 2.1, 1.18, z1 + 0.4, 0.22, 0.22, 0.22, 8, 6);
    }
    for (let i = 0; i < 6; i++) {
      stone(W, mul(P.ochre, 0.9 - i * 0.13)); blk(W, ex, -1.6, z1 + 0.5 + i, 3.6, 1.6 - i * 0.18, 1, { b: 0.03 });
      plain(W, mul(P.crimson, 1 - i * 0.15)); W.box(ex, -i * 0.18 + 0.01, z1 + 0.5 + i, 2.4, 0.02, 1, { b: 0 });
      for (const s of [-1, 1]) { stone(W, mul(P.basalt, 1 - i * 0.12)); blk(W, ex + s * 2.1, -1.6, z1 + 0.5 + i + 0.3, 0.6, 2.1 - i * 0.18, 1.02); }
    }
    glow(W, 0xffd8a0, 0.5); W.box(ex, 0.015, ez + 0.45, 2.6, 0.03, 0.14, { b: 0 });
    glow(W, 0xffd8a0, 0.35);
    for (const s of [-1, 1]) W.rbox(ex + s * 0.3, 0.015, ez - 0.1, 0.75, 0.03, 0.12, 0, s * 0.6, 0, { b: 0 });
    // galleries beside the foyer
    for (const s of [-1, 1]) {
      const gx = (s < 0 ? x0 : x1) + s * 1.5;
      fire(gx, TERRACE, z0 + 1.4, 0.75, 1.0);
      both(gx + s * 0.2, TERRACE, cz + 1.2, -s * 0.9, () => F.exhibit(K, s < 0 ? 0 : 1));
      F.urn(K, gx + s * 0.3, TERRACE, z1 - 0.6, 1.0);
    }
    H.pools.push({ x: ex, z: cz, r: 6, core: 0.4, i: 0.9 });
  }

  // ------------------------------------------------------------ training halls
  for (const [name, idx] of [['hall1', 0], ['hall2', 1]]) {
    const [x0, z0, x1, z1] = ROOMS[name], [cx, cz] = mid(ROOMS[name]);
    for (const s of [-1, 1]) {
      const gx = (s < 0 ? x0 : x1) + s * 1.6;
      const n = 5;
      for (let i = 0; i < n; i++) {
        const z = lerp(z0 + 1.5, z1 - 1.5, i / (n - 1));
        if (floorD(gx, z) < 1.4 || floorD(gx + s * 1.5, z) < 1.2 || floorD(gx, z - 1.6) < 1 || floorD(gx, z + 1.6) < 1) continue;
        const kind = (i + idx + (s > 0 ? 1 : 0)) % 4;
        if (i % 2 === 0) fire(gx, TERRACE, z, 0.85, 1.0);
        else if (kind === 1) statue(K, gx, TERRACE, z, -s * 0.8, 1.25, { col: 0xa89a90 });
        else if (kind === 3) both(gx, TERRACE, z, -s * 0.8, () => F.exhibit(K, (idx * 2 + (s > 0 ? 1 : 0) + i) % 4));
        else both(gx, TERRACE, z, -s * 0.8, () => F.exhibit(K, 2));
      }
    }
    H.pools.push({ x: cx, z: cz, r: 11, core: 0.5, i: 0.85 }, { x: cx - 8, z: cz, r: 7, core: 0.4, i: 0.7 }, { x: cx + 8, z: cz, r: 7, core: 0.4, i: 0.7 });
    for (let i = 0; i < 3; i++) H.grit.push({ x: lerp(x0 + 3, x1 - 3, (i + 0.5) / 3) + rnd(-1, 1), y: 9, z: z0 + 0.6, h: 9 });
  }

  // ------------------------------------------------------------ throne hall
  throneHall(H, { fire, both, take });

  // ------------------------------------------------------------ vault
  vault(H, { both, take });

  // ------------------------------------------------------------ canyon
  canyon(H, R);
  return H;
}

// ---------------------------------------------------------------- wall pieces (local: wall spans X, room on +Z)

function curb(W, L, steel) {
  stone(W, steel ? P.iron : P.basaltD); blk(W, 0, -0.3, -0.4, L + 0.1, 0.75, 0.8, { ao: 0.3 });
  stone(W, steel ? 0x5a5e70 : P.ochre); blk(W, 0, 0.45, -0.4, L + 0.16, 0.14, 0.92);
  metal(W, steel ? P.red : P.bronze); W.box(0, 0.6, -0.4, L, 0.03, 0.16, { b: 0 });
  const n = Math.floor(L / 4);
  for (let i = 0; i <= n; i++) {
    if (L < 3) break;
    const x = -L / 2 + 0.4 + (i / Math.max(1, n)) * (L - 0.8);
    stone(W, P.basaltL); blk(W, x, 0, -0.4, 0.7, 0.8, 1.0);
    metal(W, P.gold); spike(W, x, 0.8, -0.4, 0.4, 0.3);
  }
}

function laneWall(W, L, r, gap) {
  const d = Math.min(gap, 1.2), h = 1.5;
  brick(W, P.basalt); blk(W, 0, 0, -d / 2, L, h, d, { ao: 0.3 });
  stone(W, P.ochre); blk(W, 0, h, -d / 2, L + 0.05, 0.2, d + 0.15);
  metal(W, P.bronze); W.box(0, h * 0.55, 0.02, L, 0.1, 0.06, { b: 0 });
}

function vaultWall(W, L, h, d) {
  stone(W, 0x3c3c4a); blk(W, 0, 0, -d / 2, L + 0.2, h, d, { ao: 0.35 });
  metal(W, 0x5a5e70); blk(W, 0, h, -d / 2, L + 0.3, 0.2, d + 0.15);
  plain(W, P.red); W.box(0, h - 0.45, 0.02, L, 0.14, 0.05, { b: 0 });
  const n = Math.max(1, Math.round(L / 2));
  metal(W, 0x4c4e60); for (let i = 0; i <= n; i++) W.box(-L / 2 + (i / n) * L, h / 2, 0.05, 0.2, h, 0.14, { b: 0.03 });
}

/** Raised gallery beside a hall, backed by an arcade. */
function gallery(W, K, L, d, r) {
  d = Math.max(1, d);
  brick(W, P.basalt); blk(W, 0, 0, -d / 2, L, TERRACE - 0.12, d, { ao: 0.3 });
  stone(W, P.ochreD); blk(W, 0, TERRACE - 0.12, -d / 2, L + 0.04, 0.12, d + 0.12);
  surf(W, 0x8a6448, KIND.rock, 0.6); W.box(0, TERRACE + 0.005, -d / 2 - 0.15, L - 0.1, 0.02, Math.max(0.2, d - 0.5), { b: 0 });
  metal(W, P.bronze); W.box(0, TERRACE * 0.5, 0.02, L, 0.08, 0.06, { b: 0 });
  const n = Math.max(1, Math.round(L / 3.5)), bw = L / n;
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (i + 0.5) * bw;
    stone(W, P.basaltD); W.box(x, TERRACE * 0.45, 0.03, bw - 0.8, 0.3, 0.06, { b: 0 });
    metal(W, P.gold); W.rbox(x, TERRACE * 0.45, 0.07, 0.2, 0.2, 0.04, 0, 0, PI / 4, { b: 0 });
  }
  if (r.gap < 8) return;
  // back wall
  const h = r.room === 'throne' ? 6.5 : r.room === 'foyer' ? 4.2 : 5.2, z = -d;
  brick(W, P.basalt); blk(W, 0, 0, z - 0.6, L + 2, h, 1.2, { ao: 0.4 });
  stone(W, P.ochre); blk(W, 0, h, z - 0.6, L + 2.2, 0.35, 1.5);
  metal(W, P.bronze); W.box(0, h - 0.3, z + 0.03, L + 2, 0.12, 0.1, { b: 0 });
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (i + 0.5) * bw;
    W.push(0, 0, z);
    niche(W, x, TERRACE, Math.min(2.2, bw - 1.1), h - TERRACE - 1.1);
    if (i % 2) earthBadge(W, x, TERRACE + (h - TERRACE) * 0.42, z + 0.24, 0.55, { face: P.ochre, kind: KIND.cut, rim: P.bronze });
    else { glow(W, r.room === 'throne' ? 0xff6a30 : P.amber, 0.45); W.push(x, TERRACE + 0.8, 0); W.extrude(ogive(0.5, h - TERRACE - 2.6), 0.2, 0.24, { b: 0, back: false }); W.pop(); }
    W.pop();
  }
  for (let i = 0; i <= n; i++) {
    const x = -L / 2 + i * bw;
    stone(W, P.basaltL); blk(W, x, TERRACE, z + 0.15, 0.6, h - TERRACE, 0.5, { ao: 0.3 });
    metal(W, P.gold); W.box(x, h - 0.8, z + 0.18, 0.68, 0.14, 0.56, { b: 0.02 });
    stone(W, P.basaltL); blk(W, x, h + 0.35, z - 0.5, 0.8, 0.5, 0.9);
  }
}

/** North wall with another hall behind it: kept low, crowned by a bed of embers and broken rock. */
function divider(W, K, L, gap, r, torch, H) {
  const h = clamp(gap * 0.56, 1.7, 2.8), d = Math.min(1.1, gap * 0.4);
  brick(W, P.basalt); blk(W, 0, 0, -d / 2, L, h, d, { ao: 0.35 });
  stone(W, P.basaltD); blk(W, 0, 0, 0.06, L, 0.4, 0.2);
  stone(W, P.ochre); blk(W, 0, h, -d / 2, L + 0.1, 0.25, d + 0.3);
  metal(W, P.gold); W.box(0, h - 0.12, 0.04, L, 0.08, 0.08, { b: 0 });
  // a sloping bed of earth falls away behind the parapet toward the next hall
  const bed = gap - d - 0.8;
  if (bed > 0.6) {
    const y0 = h - 0.15, y1 = 0.45, z0 = -d, z1 = -d - bed - 0.1;
    const at = (t) => [lerp(y0, y1, t), lerp(z0, z1, t)];
    surf(W, 0x7a5238, KIND.rock, 0.8);
    W.grid(Math.max(2, Math.round(L)), 3, (u, v) => { const [y, z] = at(v); return [-L / 2 + u * L, y + (fbm(u * L * 0.7 + r.cx, v * 3, 2) - 0.5) * 0.3 * Math.sin(v * PI), z, 1 - v * 0.3]; });
    stone(W, P.basaltD);
    for (const s of [-1, 1]) W.face([[s * L / 2, 0, z0], [s * L / 2, y0, z0], [s * L / 2, y1, z1], [s * L / 2, 0, z1]], [s, 0, 0], 0.8);
    // ember fissure wandering along the slope
    const m = Math.max(4, Math.round(L / 1.1)), pts = [];
    for (let i = 0; i <= m; i++) { const [y, z] = at(0.45 + (W.R() - 0.5) * 0.3); pts.push([-L / 2 + 0.7 + (i / m) * (L - 1.4), y + 0.12, z]); }
    const nrm = [0, 1, -(y0 - y1) / bed];
    for (let i = 0; i < m; i++) {
      const a = pts[i], b = pts[i + 1], w = 0.12 + W.R() * 0.14;
      stone(W, P.ink); W.beam(a, b, w + 0.4, 0.06, { b: 0, ext: 0.3, up: nrm });
      surf(W, 0xff7a28, KIND.lava); W.beam([a[0], a[1] + 0.04, a[2]], [b[0], b[1] + 0.04, b[2]], w, 0.06, { b: 0, ext: 0.15, up: nrm });
      if (i % 4 === 2) { const p = W.world(...a); H.fires.push({ x: p.x, y: p.y + 0.5, z: p.z, r: 4, i: 0.45 }); H.halos.push({ x: p.x, y: p.y + 0.5, z: p.z, r: 2.2, c: [0.3, 0.1, 0.02], push: 0.5 }); }
    }
    for (let x = -L / 2 + 0.8; x < L / 2 - 0.6; x += 1.3 / Math.max(0.6, Q)) {
      const [y, z] = at(W.R() < 0.5 ? W.rnd(0.05, 0.2) : W.rnd(0.75, 0.95)), s = W.rnd(0.25, 0.5);
      boulder(W, x, y - 0.1, z, s, s * 1.1, W.pick(ROCKS));
      if (W.R() < 0.12) crystals(W, x + 0.4, y - 0.1, z, 0.6, P.jade, 4);
    }
  }
  bays(W, K, L, h, torch, H, r);
}

function outerWall(W, K, L, h, torch, H, r) {
  brick(W, P.basalt); blk(W, 0, 0, -0.8, L + 1, h, 1.6, { ao: 0.4 });
  stone(W, P.basaltD); blk(W, 0, 0, 0.06, L, 0.5, 0.2);
  stone(W, P.ochre); blk(W, 0, h, -0.8, L + 1.2, 0.4, 2);
  metal(W, P.gold); W.box(0, h - 0.2, 0.04, L, 0.1, 0.08, { b: 0 });
  stone(W, P.ochreD); blk(W, 0, 3.2, 0.1, L, 0.25, 0.4);
  bays(W, K, L, 3.2, torch, H, r);
  const n = Math.max(1, Math.round(L / 4));
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + ((i + 0.5) / n) * L, w = W.world(x, h - 0.4, 0.6);
    H.banners.push([w.x, w.y, w.z, r.ry, 1.3, 2.6, i % 2 ? P.crimson : P.jadeD, i % 2 ? 1 : 0]);
  }
}

/** Rhythm of piers, niches and torches along a north wall. */
function bays(W, K, L, h, torch, H, r) {
  if (L < 1.8) return;
  const n = Math.max(1, Math.round(L / 4.4)), bw = L / n;
  for (let i = 0; i <= n; i++) {
    const x = clamp(-L / 2 + i * bw, -L / 2 + 0.45, L / 2 - 0.45);
    stone(W, P.basaltL); blk(W, x, 0, 0.12, 0.8, h + 0.3, 0.5, { ao: 0.3 });
    metal(W, P.bronze); W.box(x, h - 0.4, 0.14, 0.9, 0.14, 0.56, { b: 0.02 });
    stone(W, P.ochreL); blk(W, x, h + 0.3, 0.0, 1.0, 0.2, 0.9);
    if (i > 0 && i < n) torch(x, h * 0.62, 0.37, 0.42);
    else { metal(W, P.gold); spike(W, x, h + 0.5, 0, 0.5, 0.55); }
  }
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (i + 0.5) * bw, w = Math.min(bw - 1.6, 2.6), nh = h - 0.75;
    if (w < 0.8) continue;
    const centre = n % 2 === 1 && i === n >> 1;
    if (r.room === 'foyer') {
      // a crimson hanging behind each guardian
      stone(W, P.ochreD); W.box(x, h * 0.55, 0.06, w + 0.6, h * 0.75, 0.16, { b: 0.04 });
      plain(W, P.crimson); W.box(x, h * 0.55, 0.15, w + 0.2, h * 0.62, 0.06, { b: 0 });
      metal(W, P.gold); for (const e of [-1, 1]) { W.box(x, h * 0.55 + e * h * 0.28, 0.19, w + 0.2, 0.06, 0.04, { b: 0 }); W.rbox(x + e * w * 0.38, h * 0.55, 0.19, 0.3, 0.3, 0.04, 0, 0, PI / 4, { b: 0 }); }
      continue;
    }
    if (centre || (L > 12 && i === Math.floor(n / 2))) {
      // grand relief of the badge
      const named = r.room === 'hall1', rr = Math.min(nh * (named ? 0.42 : 0.5), 1.15), y = h * (named ? 0.68 : 0.55);
      if (named) {
        stone(W, P.basaltD); W.box(x, 0.5, 0.3, 3.5, 0.72, 0.3, { b: 0.05 });
        const q = W.world(x, 0.5, 0.46); H.signs.push({ text: 'VIRIDIAN GYM', x: q.x, y: q.y, z: q.z, w: 3.3, h: 0.58 });
      }
      stone(W, P.ochre); disc(W, x, y, 0, rr + 0.25, 0.2, 28);
      metal(W, P.gold); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; W.push(x, y, 0.1, 0, 0, a); W.extrude([[rr, -0.16], [rr + (k % 2 ? 0.5 : 0.8), 0], [rr, 0.16]], 0, 0.1, { b: 0.02, back: false }); W.pop(); }
      stone(W, P.basaltD); disc(W, x, y, 0.15, rr, 0.12, 28);
      metal(W, P.gold); W.torus(x, y, 0.27, rr, 0.07, 28, 5);
      earthBadge(W, x, y + 0.05, 0.28, rr * 0.72);
      const p = W.world(x, y, 0.8); H.halos.push({ x: p.x, y: p.y, z: p.z, r: 2.2, c: [0.05, 0.2, 0.08], push: 0.8 });
    } else if (i % 2 === 0) {
      stone(W, P.basaltD); W.box(x, h * 0.55, 0.05, w + 0.2, nh * 0.8 + 0.2, 0.14, { b: 0.04 });
      strataRelief(W, x, h * 0.55 - nh * 0.4, 0.1, w, nh * 0.8);
      metal(W, P.bronze); W.box(x, h * 0.55 - nh * 0.4 - 0.08, 0.12, w + 0.3, 0.1, 0.25, { b: 0.02 });
      // one seam glows faintly red: the hidden undertone
      if (r.room === 'hall2' && i === 0 && r.cx < 0) { glow(W, P.redGlow, 0.6); W.rbox(x + 0.2, h * 0.55, 0.23, 0.05, nh * 0.7, 0.03, 0, 0, 0.3, { b: 0 }); }
    } else {
      niche(W, x, 0.4, Math.min(w, 1.7), nh - 0.1);
      if (h > 2.4) {
        stone(W, P.ochre); blk(W, x, 0, 0.25, 1.7, 0.5, 0.6);
        boulder(K, x, 0.45, 0.4, 0.45, 0.35, ROCKS[1], { flat: 0.6, ry: 0 });
        crystals(K, x, 0.65, 0.42, 0.85, i % 4 === 1 ? 0xff8a30 : P.jade, 6);
      } else earthBadge(W, x, 0.4 + nh * 0.45, 0.24, nh * 0.3, { face: P.ochre, kind: KIND.cut, rim: P.bronze });
    }
  }
}

// ---------------------------------------------------------------- throne hall

function throneHall(H, { fire, both, take }) {
  const { W, K } = H, [x0, z0, x1, z1] = ROOMS.throne, [cx] = mid(ROOMS.throne), hw = (x1 - x0) / 2;
  const back = z0 - 2.6, top = 11;

  // dais steps rising behind the walkable floor
  for (let i = 0; i < 3; i++) {
    stone(W, i % 2 ? P.basaltL : P.basalt); blk(W, cx, 0, z0 - 1.3 - i * 0.3, hw * 2 + 8, 0.25 * (i + 1), 2.6 - i * 0.6 + 0.01);
    metal(W, P.gold); W.box(cx, 0.25 * (i + 1), z0 - i * 0.6 - 0.02, hw * 2 + 8, 0.03, 0.06, { b: 0 });
  }
  const dy = 0.75;
  // desk and throne
  both(S.desk[0], 0, S.desk[1], S.desk[2] || 0, () => { K.push(0, 0, 0, 0, 0, 0, [1.4, 1.15, 1.15]); F.desk(K); K.pop(); });
  const tz = z0 - 1.0;
  stone(W, P.basalt); blk(W, cx, 0, tz - 0.3, 5.4, dy + 0.15, 3.0);
  plain(W, P.crimson); blk(W, cx, dy + 0.15, tz - 0.3, 3.6, 0.03, 2.8, { b: 0 });
  metal(W, P.gold); W.box(cx, dy + 0.15, tz + 1.2, 5.4, 0.06, 0.08, { b: 0 });
  for (let i = 0; i < 2; i++) { stone(W, P.basaltL); blk(W, cx, 0, z0 + 0.35 - i * 0.3, 5.0 - i * 0.2, 0.3 + i * 0.3, 0.6); }
  both(cx, dy + 0.15, tz - 0.4, 0, () => { K.push(0, 0, 0, 0, 0, 0, [0.95, 0.66, 0.9]); F.throne(K); K.pop(); });

  // back wall
  brick(W, P.basaltD); blk(W, cx, 0, back - 1, hw * 2 + 14, top + 6, 2, { ao: 0.4, b: 0 });
  stone(W, P.ochre); blk(W, cx, top - 2, back + 0.2, hw * 2 + 10, 0.5, 0.8);
  metal(W, P.gold); W.box(cx, top - 2.2, back + 0.1, hw * 2 + 10, 0.12, 0.3, { b: 0 });

  // great apse
  const EY = 5.3, ER = 1.75;
  W.push(cx, 0, back);
  stone(W, P.ochreD); W.extrude(ogive(10.5, 12.5, 10), -0.2, 0.5, { b: 0.12, back: false });
  metal(W, P.gold); W.extrude(ogive(9.3, 11.6, 10), 0.3, 0.58, { b: 0.04, back: false });
  stone(W, P.ink); W.extrude(ogive(8.8, 11.2, 10), 0.3, 0.62, { b: 0, back: false });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU, long = i % 2 === 0;
    metal(W, long ? P.gold : P.bronze); W.push(0, EY, 0.62, 0, 0, a);
    W.extrude([[ER + 0.2, -0.22], [ER + (long ? 1.5 : 0.95), 0], [ER + 0.2, 0.22]], 0, 0.12, { b: 0.03, back: false }); W.pop();
  }
  stone(W, P.basaltD); disc(W, 0, EY, 0.6, ER + 0.45, 0.2, 32);
  metal(W, P.gold); W.torus(0, EY, 0.85, ER + 0.4, 0.14, 40, 6);
  W.pop();
  H.crest = { x: cx, y: EY, z: back + 1.25, r: ER };

  for (const s of [-1, 1]) {
    const x = cx + s * 6.0;
    pier(W, x, dy, back + 1.0, 1.5, 8.5, { trim: P.ochreL, finial: true });
    H.banners.push([x, 7.0, back + 2.2, 0, 1.7, 4.4, 0x24222c, 2, 0.35]);
    const bx = cx + s * 9.2;
    W.push(bx, dy, back); niche(W, 0, 0, 3.4, 7.2); W.pop();
    both(bx, dy, back + 0.6, 0, () => F.shelf(K, 3.0, 3.4));
    earthBadge(W, bx, dy + 4.7, back + 0.25, 0.8);
    // obelisks beside the throne
    const ox = cx + s * 3.5, oz = back + 1.6;
    stone(W, P.basaltD); blk(W, ox, dy, oz, 1.1, 0.5, 1.1);
    stone(W, P.basalt); taper(W, ox, dy + 0.5, oz, 0.8, 0.5, 3.0);
    metal(W, P.gold); spike(W, ox, dy + 3.5, oz, 0.5, 0.8);
    for (let i = 0; i < 3; i++) { metal(W, P.gold); W.rbox(ox, dy + 1.2 + i * 0.75, oz + 0.38 - i * 0.035, 0.16, 0.16, 0.06, 0, 0, PI / 4, { b: 0 }); }
    // raw earth breaking through the corners, held in a stone planter
    const kx = cx + s * (hw - 1.2), kz = z0 + 1.2;
    stone(W, P.basaltD); W.cyl(kx, 0, kz, 1.75, 1.7, 0.45, 8, { a0: PI / 8, crease: 2 });
    metal(W, P.gold); W.lathe(kx, 0.45, kz, [[1.72, 0], [1.72, 0.06], [1.5, 0.06]], 8, { a0: PI / 8, crease: 2 });
    surf(W, 0x6a4632, KIND.rock, 0.6); W.lathe(kx, 0.5, kz, [[1.52, 0], [0, 0.05]], 8, { a0: PI / 8 });
    column(K, kx + s * 0.5, 0.3, kz - 0.5, 0.75, 4.2, ROCKS[0], { detail: 1 });
    column(K, kx - s * 0.5, 0.3, kz - 0.7, 0.6, 2.8, ROCKS[1], { detail: 1 });
    column(K, kx + s * 0.7, 0.3, kz + 0.5, 0.55, 2.2, ROCKS[2], { detail: 1 });
    boulder(K, kx - s * 0.3, 0.4, kz + 0.4, 0.7, 0.8, ROCKS[3]);
    crystals(K, kx - s * 0.6, 0.5, kz + 0.8, 1.2, P.jade, 6);
    H.halos.push({ x: kx - s * 0.6, y: 1.4, z: kz + 0.8, r: 2.2, c: [0.05, 0.22, 0.1], push: 0.8 });
    // colossal guardians in the galleries
    const gx = cx + s * (hw + 1.6);
    statue(K, gx, TERRACE, z0 + 6.2, -s * 0.7, 1.7, { col: 0x8a8088, eyes: P.redGlow });
    both(gx, TERRACE, z1 - 2.4, -s * 0.7, () => (s < 0 ? F.globe(K) : F.exhibit(K, 0)));
    fire(gx, TERRACE, z0 + 9.8, 0.8, 1.0);
  }
  for (const [x, z] of throneFires()) fire(x, 0, z, 0.95, 1.0, H.throneFlames);
  H.pools.push({ x: S.giovanni[0], z: S.giovanni[1] + 2, r: 9, core: 0.5, i: 1 }, { x: cx, z: z1 - 3, r: 7, core: 0.4, i: 0.8 });
  take(x0 - 8, back - 6, x1 + 8, z0);
  // mass behind the apse
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) crag(W, cx + s * (hw + 6 + i * 4), -1, back - 1 + i * 2.5, 4, 13 - i * 2, ROCKS[i % 4], { n: 3 });
}

// ---------------------------------------------------------------- vault

function vault(H, { both, take }) {
  const { W, K } = H, [x0, z0, x1, z1] = ROOMS.vault, [cx, cz] = mid(ROOMS.vault);
  both(S.ledger[0], 0, S.ledger[1], S.ledger[2] || 0, () => F.ledgerStand(K));
  // north wall: the great R over safes and records
  metal(W, 0x5a5e70); disc(W, cx, 2.75, z0 + 0.1, 1.3, 0.15, 28);
  stone(W, P.ink); disc(W, cx, 2.75, z0 + 0.2, 1.15, 0.12, 28);
  metal(W, 0xc8ccd8); W.torus(cx, 2.75, z0 + 0.34, 1.15, 0.07, 28, 5);
  rocketR(W, cx, 2.75, z0 + 0.33, 1.5, P.red, KIND.glow, 0.8);
  H.halos.push({ x: cx, y: 2.9, z: z0 + 0.8, r: 2.6, c: [0.35, 0.03, 0.03], push: 0.8 });
  both(x0 + 0.75, 0, z0 + 0.7, 0.3, () => F.crates(K, 1));
  both(x0 + 0.8, 1.1, z0 + 0.7, -0.2, () => F.crates(K, 1));
  both(x1 - 0.8, 0, z0 + 0.65, -0.2, () => F.treasureChest(K));
  // the R laid into the floor sigil, and a stash in the corner
  W.push(cx + 0.8, 0.01, cz + 0.6, 0, -HP, 0, [1, 1, 0.15]); rocketR(W, 0, 0, 0, 1.7, 0x8a1a20, KIND.glow, 0.25); W.pop();
  both(x1 - 0.8, 0, z1 - 0.8, -0.4, () => F.crates(K, 1));
  for (const s of [-1, 1]) {
    both(cx + s * 2.5, 2.0, z0 + 0.12, 0, () => { K.push(0, 0, 0, 0, 0, 0, 0.75); F.ballRack(K, 2.2); K.pop(); });
    both(cx + s * 1.6, 0, z0 + 0.4, 0, () => F.cabinets(K, 2));
  }
  // hoard in an open bay west of the floor
  const gx = x0 - 1.8, len = z1 - z0;
  stone(W, 0x34343f); blk(W, gx, 0, cz, 3.6, 0.6, len);
  metal(W, 0x5a5e70); W.box(x0 - 0.08, 0.6, cz, 0.2, 0.08, len, { b: 0.02 });
  both(x0 - 3.6, 0, cz, HP, () => vaultWall(W, len + 1, 4.2, 1));
  both(gx, 0, z0, 0, () => vaultWall(W, 3.6, 4.2, 1));
  both(gx - 0.6, 0.6, z0 + 1.6, HP * 0.7, () => F.safe(K));
  both(gx - 0.8, 0.6, cz, HP * 0.8, () => F.terminal(K));
  both(gx - 0.5, 0.6, z1 - 1.8, HP * 0.6, () => F.crates(K, 3));
  both(gx + 0.9, 0.6, cz + 1.9, 0.5, () => F.goldBars(K, 3));
  K.push(gx + 0.8, 0.6, cz - 1.9); F.coins(K, 0, 0, 0.7); K.pop();
  take(x0 - 6, z0 - 2, x1, z1 + 1);
  H.pools.push({ x: cx, z: cz, r: 7, core: 0.5, i: 0.9 });
  // strip lights
  glow(W, 0xff5040, 0.6); for (const s of [-1, 1]) W.box(cx + s * 2.6, 4.05, z0 + 0.15, 2.2, 0.08, 0.08, { b: 0 });
}

// ---------------------------------------------------------------- canyon

function canyon(H, R) {
  const { W } = H, [bx0, bz0, bx1, bz1] = BOUNDS, M = 26;
  const takenD = (x, z) => {
    let d = 1e9;
    for (const r of H.taken) { const q = Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3])); if (q < d) d = q; }
    return d;
  };
  const [ex] = GYM.exit, sz = ROOMS.foyer[3];
  const height = (x, z) => {
    const d = Math.min(floorD(x, z), takenD(x, z));
    if (inside(x, z)) return -0.6;
    let h = -0.3 + smooth(0, 14, d) * 9 * (0.6 + 0.8 * fbm(x * 0.07, z * 0.07, 3));
    // terraced strata
    const t = h / 1.8, fl = Math.floor(t); h = (fl + smooth(0.55, 1, t - fl)) * 1.8;
    h = Math.min(h, headroom(x, z, 2) - 0.4);
    // the way out to the south stays open
    if (z > sz - 1) h = Math.min(h, -1 + Math.max(0, Math.abs(x - ex) - 3) * 0.5);
    return Math.max(h, z > sz ? -1.2 : -0.3);
  };
  const x0 = bx0 - M, x1 = bx1 + M, z0 = bz0 - M, z1 = bz1 + 14, st = Q < 0.6 ? 2 : 1.4;
  const nu = Math.ceil((x1 - x0) / st), nv = Math.ceil((z1 - z0) / st);
  surf(W, 0xffffff, KIND.rock, 1);
  W.grid(nu, nv, (u, v) => { const x = lerp(x0, x1, u), z = lerp(z0, z1, v), y = height(x, z); return [x, y, z, lerp(0.55, 1.05, smooth(-0.5, 8, y))]; },
    { flip: true, col: (u, v) => { const x = lerp(x0, x1, u), z = lerp(z0, z1, v); return mix(0x7a5040, 0xa8744a, fbm(x * 0.1 + 5, z * 0.1, 2) * 1.6 - 0.3); } });
  // outcrops
  const placed = [];
  for (let i = 0, n = 0, max = count(55, 26); i < 1500 && n < max; i++) {
    const x = lerp(x0 + 6, x1 - 6, R()), z = lerp(z0 + 8, z1 - 4, R());
    const d = Math.min(floorD(x, z), takenD(x, z));
    if (d < 2.2 || d > 16 || (z > sz - 2 && Math.abs(x - ex) < 6)) continue;
    if (placed.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + 2)) continue;
    const y = height(x, z), room = headroom(x, z, 3) - y;
    if (room < 1) continue;
    const r = 1.2 + R() * 1.8, h = Math.min(room, 2 + R() * 5 + d * 0.3);
    outcrop(W, x, y, z, r, h, Q < 0.6 ? 1 : 3);
    if (R() < 0.2) crystals(W, x + (x < 0 ? r : -r) * 1.3, y, z + 0.8, 0.9 + R() * 0.6, R() < 0.5 ? 0xff8a30 : P.jade, 6);
    placed.push([x, z, r]); n++;
  }
}
