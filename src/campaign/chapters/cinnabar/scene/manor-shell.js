import { mul, F, sideFrame, passageOf } from './manor-kit.js';
import { noise } from '../util.js';

// Floors, walls and doorways generated from the floor plan.

export const TH = 0.5;
const SIDES = ['n', 's', 'w', 'e'];

/** Solid runs along one side of a room, in local x. */
export function runs(R, id, side) {
  const r = R.plan.rooms[id], f = sideFrame(r, side), c = Math.cos(f.ry), s = Math.sin(f.ry);
  const gaps = [];
  for (const d of R.plan.doors) {
    if (d.from !== id && d.to !== id) continue;
    const along = d.axis === 'x' ? 'we' : 'ns';
    if (!along.includes(side)) continue;
    const dist = side === 'n' ? r[1] - d.z : side === 's' ? d.z - r[3] : side === 'w' ? r[0] - d.x : d.x - r[2];
    if (dist <= 0 || dist > 3) continue;
    const m = f.at(d.axis === 'x' ? d.z : d.x);
    gaps.push([m - d.hw, m + d.hw, d]);
  }
  for (const [rid, sd, w, hw] of R.o.gaps || []) if (rid === id && sd === side) gaps.push([f.at(w) - hw, f.at(w) + hw, null]);
  gaps.sort((a, b) => a[0] - b[0]);
  const out = []; let x = -f.len / 2;
  for (const [a, b] of gaps) { if (a > x + 0.01) out.push([x, a]); x = b; }
  if (x < f.len / 2 - 0.01) out.push([x, f.len / 2]);
  return { f, out, gaps, toW: (lx, lz = 0) => [f.x + lx * c + lz * s, f.z - lx * s + lz * c] };
}

export const passage = (R, d) => passageOf(R.plan, d);

const css = (c) => '#' + c.toString(16).padStart(6, '0');

export function buildShell(R, styles, common) {
  const { S, g } = R, H = R.H;
  g.fillStyle = css(common.floor); g.fillRect(-200, -200, 400, 400);

  for (const d of R.plan.doors) {
    const [x0, z0, x1, z1] = passage(R, d);
    R.floor(x0, z0, x1, z1, common.pass ?? 3, 0.4);
    g.fillStyle = css(common.passCol || common.floor); g.fillRect(x0 - 0.2, z0 - 0.2, x1 - x0 + 0.4, z1 - z0 + 0.4);
  }

  for (const [id, r] of Object.entries(R.plan.rooms)) {
    const st = { ...common, ...styles[id] }, [x0, z0, x1, z1] = r;
    R.room = id;
    R.floor(x0, z0, x1, z1, st.pat ?? 0, st.wear ?? 0.5);
    g.fillStyle = css(st.floor); g.fillRect(x0, z0, x1 - x0, z1 - z0);
    g.save(); g.beginPath(); g.rect(x0, z0, x1 - x0, z1 - z0); g.clip();
    st.paint?.(g, r, R);
    // grime along the walls
    for (const [ax, ay, bx, by, rx, ry, rw, rh] of [[0, z0, 0, z0 + 1.6, x0, z0, x1 - x0, 1.6], [0, z1, 0, z1 - 1.6, x0, z1 - 1.6, x1 - x0, 1.6], [x0, 0, x0 + 1.6, 0, x0, z0, 1.6, z1 - z0], [x1, 0, x1 - 1.6, 0, x1 - 1.6, z0, 1.6, z1 - z0]]) {
      const gr = g.createLinearGradient(ax, ay, bx, by); gr.addColorStop(0, 'rgba(20,12,10,.45)'); gr.addColorStop(1, 'rgba(20,12,10,0)');
      g.fillStyle = gr; g.fillRect(rx, ry, rw, rh);
    }
    g.restore();

    for (const side of SIDES) {
      const { f, out, gaps, toW } = runs(R, id, side);
      R.at(f.x, 0, f.z, f.ry, () => {
        for (const [a, b] of out) {
          const a0 = a <= -f.len / 2 + 0.01 ? a - TH : a, b0 = b >= f.len / 2 - 0.01 ? b + TH : b;
          const n = Math.max(1, Math.round((b0 - a0) / 2)), w = (b0 - a0) / n;
          for (let i = 0; i < n; i++) {
            const l = a0 + i * w, m = l + w / 2, [wx, wz] = toW(m);
            const h = (st.H || H) - (st.ruin ? Math.max(0, noise(wx * 0.35 + 9, wz * 0.35) - 0.45) * st.ruin * 4 : 0);
            R.tag([wx, wz, f.nx, f.nz]);
            wallPiece(S, l, w, h, st, i === 0, i === n - 1, a, b);
            if (st.dress && i % 2 === 0 && w > 1.2 && l > a - 0.01) st.dress(R, l + 0.1, h, side);
          }
        }
        R.tag();
        // jambs
        for (const [a, b, d] of gaps) for (const [x, sg] of [[a, -1], [b, 1]]) {
          const [wx, wz] = toW(x + sg * 0.3);
          R.tag([wx, wz, f.nx, f.nz]);
          (common.jamb || jamb)(S, x + sg * 0.22, st.H || H, st, d);
        }
        R.tag();
      });
    }
  }
  // passage walls
  for (const d of R.plan.doors) {
    const [x0, z0, x1, z1] = passage(R, d), st = { ...common, ...styles[d.from] };
    const len = d.axis === 'x' ? x1 - x0 : z1 - z0;
    if (len <= TH * 2) continue;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, inner = len - TH * 2;
    const sides = d.axis === 'x' ? [[cx, z0, 0, 0, 1], [cx, z1, Math.PI, 0, -1]] : [[x0, cz, Math.PI / 2, 1, 0], [x1, cz, -Math.PI / 2, -1, 0]];
    for (const [x, z, ry, nx, nz] of sides) {
      R.tag([x, z, nx, nz]);
      R.at(x, 0, z, ry, () => wallPiece(S, -inner / 2, inner, (st.H || H) - 0.3, { ...common, ...common.passWall }, false, false, -inner / 2, inner / 2));
    }
    R.tag();
  }
  R.room = null;
  fillMass(R, common);
}

function wallPiece(S, l, w, h, st, first, last, a, b) {
  const m = l + w / 2, dado = st.dadoH ?? 1.1;
  const skip = 'y' + (first ? '' : 'x') + (last ? '' : 'X');
  // core
  S.s(st.core || 0x4a3e3a, 'stone'); S.box(m, (h - 0.6) / 2, -TH / 2 - 0.02, w, h + 0.6, TH - 0.04, { b: 0, skip: skip + 'Z' });
  // upper wall
  S.mat(st.wall, st.wallTex || 'plaster', st.wallFx ?? F.paper); S.phase = st.burn ?? 0.5;
  const top = h - 0.25;
  S.grid(2, 3, (u, v) => { const x = l + u * w, y = dado + v * (top - dado); const e = Math.min(x - a, b - x); return [x, y, 0, (0.82 + 0.18 * Math.min(1, (y - dado) / 1.2)) * (0.8 + 0.2 * Math.min(1, Math.max(0, e) / 1.5))]; }, { su: w, sv: top - dado });
  S.phase = 0;
  // wainscot
  S.s(st.dado || 0x5a3a2a, st.dadoTex || 'wood', st.dadoFx || 0);
  S.box(m, dado / 2, 0.0, w, dado, 0.08, { b: 0, skip: skip + 'z', ao: 0.3 });
  const cl = Math.max(l, a), cr = Math.min(l + w, b), cw = cr - cl, cm = (cl + cr) / 2;
  if (cw > 0.05) {
    S.s(st.trim || 0x3a261e, st.trimTex || 'wood', st.trimFx || 0);
    S.box(cm, 0.12, 0.06, cw, 0.24, 0.1, { b: 0, skip: 'yz' });
    S.box(cm, dado, 0.07, cw, 0.1, 0.14, { b: 0.02, skip: 'z' });
    S.box(cm, top - 0.05, 0.08, cw, 0.22, 0.18, { b: 0.03, skip: 'z' });
    if (st.panels !== false && cw > 0.9) {
      const np = Math.max(1, Math.round(cw / 1.1)), pw = cw / np;
      S.s(mul(st.dado || 0x5a3a2a, 1.25), st.dadoTex || 'wood', st.dadoFx || 0);
      for (let i = 0; i < np; i++) S.box(cl + (i + 0.5) * pw, dado / 2 + 0.08, 0.05, pw - 0.24, dado - 0.5, 0.04, { b: 0.015, skip: 'z' });
    }
    if (st.band) { S.lit(st.band, st.bandK ?? 0.8, F.soft); S.box(cm, st.bandY ?? dado + 0.12, 0.03, cw, 0.06, 0.05, { b: 0, skip: 'z' }); }
  }
  // cap
  S.s(st.cap || 0x2a2224, 'stone'); S.box(m, h - 0.12, -TH / 2 + 0.03, w + 0.002, 0.3, TH + 0.14, { b: 0, skip: 'y' + (first ? '' : 'x') + (last ? '' : 'X') });
}

function jamb(S, x, h, st) {
  S.s(st.trim || 0x3a261e, st.trimTex || 'wood', st.trimFx || 0);
  S.box(x, (h - 0.3) / 2, -0.15, 0.44, h - 0.3, 0.7, { b: 0.03, ao: 0.25, skip: 'y' });
  S.box(x, 0.2, -0.12, 0.54, 0.4, 0.8, { b: 0.03, skip: 'y' });
  S.box(x, h - 0.45, -0.12, 0.6, 0.3, 0.84, { b: 0.04 });
}

/** Dark masonry filling the gaps between neighbouring rooms. */
function fillMass(R, common) {
  const { O } = R, y = common.massY ?? 0.45, rs = Object.values(R.plan.rooms);
  O.s(common.mass || 0x1c1618, 'stone');
  const fill = (x0, z0, x1, z1, alongX) => {
    if (rs.some((r) => r[0] < x1 - 0.6 && r[2] > x0 + 0.6 && r[1] < z1 - 0.6 && r[3] > z0 + 0.6)) return;
    // split around passages
    let segs = [alongX ? [z0, z1] : [x0, x1]];
    for (const d of R.plan.doors) {
      const p = passage(R, d);
      if (p[2] <= x0 + 0.01 || p[0] >= x1 - 0.01 || p[3] <= z0 + 0.01 || p[1] >= z1 - 0.01) continue;
      const [a, b] = alongX ? [p[1], p[3]] : [p[0], p[2]];
      segs = segs.flatMap(([s, e]) => (b <= s || a >= e ? [[s, e]] : [[s, a], [b, e]].filter(([u, v]) => v - u > 0.05)));
    }
    for (const [s, e] of segs) {
      const [a0, c0, a1, c1] = alongX ? [x0, s, x1, e] : [s, z0, e, z1];
      O.box((a0 + a1) / 2, (y - 0.6) / 2, (c0 + c1) / 2, a1 - a0, y + 0.6, c1 - c0, { b: 0, skip: 'y' });
    }
  };
  for (const a of rs) for (const b of rs) {
    const gx = b[0] - a[2], gz = b[1] - a[3];
    if (gx > 0 && gx <= 4.5) { const z0 = Math.max(a[1], b[1]) - TH, z1 = Math.min(a[3], b[3]) + TH; if (z1 - z0 > 1.5) fill(a[2], z0, b[0], z1, true); }
    if (gz > 0 && gz <= 4.5) { const x0 = Math.max(a[0], b[0]) - TH, x1 = Math.min(a[2], b[2]) + TH; if (x1 - x0 > 1.5) fill(x0, a[3], x1, b[1], false); }
    // diagonal corners
    if (gx > 0 && gx <= 4.5 && gz > 0 && gz <= 4.5) fill(a[2], a[3], b[0], b[1], true);
    const gz2 = a[1] - b[3];
    if (gx > 0 && gx <= 4.5 && gz2 > 0 && gz2 <= 4.5) fill(a[2], b[3], b[0], a[1], true);
  }
}

/** Soft blotch on the floor canvas. */
export function blot(g, x, z, r, col = '20,12,10', a = 0.6, R) {
  const n = R ? 5 : 1;
  for (let i = 0; i < n; i++) {
    const ox = i ? (R.R() - 0.5) * r * 1.2 : 0, oz = i ? (R.R() - 0.5) * r * 1.2 : 0, rr = i ? r * (0.4 + R.R() * 0.4) : r;
    const gr = g.createRadialGradient(x + ox, z + oz, 0, x + ox, z + oz, rr);
    gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(0.55, `rgba(${col},${a * 0.6})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(x + ox - rr, z + oz - rr, rr * 2, rr * 2);
  }
}
export { css };
