import { FX, chamferRect, sag, curve, mul } from '../../../hd/town/kit.js';
import { PAL, lantern } from '../../../hd/town/parts.js';
import { QUALITY } from '../../../hd/shared.js';
import { walkLine } from './grid.js';

// Wooden bridges, boardwalks and piers over any deck shape.

const LOOKS = {
  bridge: { wood: [0xc89460, 0xbe8a56, 0xd2a06c], beam: 0x9a6440, dark: 0x7c4e34, paint: 0xc8553a, rail: 'cross' },
  rustic: { wood: [0xa88460, 0x9a7654, 0xb49068], beam: 0x7e5c40, dark: 0x664832, paint: 0x8a6646, rail: 'rope' },
  pier: { wood: [0xc4925e, 0xb07c4c, 0xd2a470, 0xbf9468], beam: 0x8a6040, dark: 0x7a5034, paint: 0x3a7aa8, rail: 'rope' },
};

export function buildDecks(ctx, T) {
  const { A, D, F, site } = ctx, shapes = D.deckSet.shapes.filter((s) => !s.cut);
  for (const [si, S] of shapes.entries()) {
    const s = S.src; if (s.bare) continue;
    const L = { ...(LOOKS[s.style] || LOOKS[T.deck] || LOOKS.bridge), ...(T.deckLook || {}) };
    if (s.col !== undefined) L.wood = [s.col, mul(s.col, 0.92), mul(s.col, 1.08)];
    if (s.rail === 'rope' || s.rail === 'cross' || s.rail === 'plain') L.rail = s.rail;
    const y = s.y ?? 0.2, wy = ctx.WATER_Y - y, lift = (si % 4) * 0.004;
    const others = shapes.filter((o) => o !== S);
    const portals = Object.values(D.portals);
    // Is the way off this edge open?
    const open = (x, z, nx, nz, side) => {
      const px = x + nx * 0.8, pz = z + nz * 0.8;
      if (others.some((o) => o.d(px, pz) < 0.4)) return true;
      if (s.rail === true) return false;
      if (A.land(px, pz) && F.height(px, pz) > y - 1.6) return !(side && ctx.water(x, z) < 4);
      // swimmers get on and off at the ends and through gaps in the side rails
      if (!D.surfSet.empty && A.onWater(x + nx * 1.4, z + nz * 1.4) && (!side || (((x + z) % 14) + 14) % 14 < 2.5)) return true;
      return portals.some((p) => !p.door && Math.hypot(p.x - x, p.z - z) < (p.r || 2) + 1.5);
    };
    const b = S.box, cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2;
    const area = (b[2] - b[0]) * (b[3] - b[1]), cheap = QUALITY.k < 0.6 || area > 1500;
    site.chunk(cx, y + lift, cz, 0, (C) => {
      const { K } = C, gy = (x, z) => Math.max(-14, F.height(x, z) - y);
      const X = (x) => x - cx, Z = (z) => z - cz;
      const plank = (x, z, ry, len, wid) => {
        K.mat(K.vary(K.pick(L.wood), 0.07), 'wood');
        K.rbox(X(x), -0.06, Z(z), len + K.rnd(-0.03, 0.08), 0.12, wid - 0.025, 0, ry + K.rnd(-0.006, 0.006), 0, { b: cheap ? 0 : 0.018, skip: 'y' });
      };
      const beam = (ax, az, bx, bz, dy, w, h, col = L.dark) => { K.mat(col, 'wood'); K.beam([X(ax), dy, Z(az)], [X(bx), dy, Z(bz)], w, h, { b: cheap ? 0 : 0.03 }); };
      const pile = (x, z, top, r = 0.16) => {
        const g = Math.min(-0.6, gy(x, z) - 0.5), wet = Math.min(top - 0.3, Math.max(g + 0.2, wy + 0.3));
        K.mat(K.vary(L.beam, 0.08), 'wood');
        K.lathe(X(x), 0, Z(z), [[r * 1.05, g, 0.45], [r, wet - 0.15, 0.6], [r, wet + 0.1, 0.95], [r * 0.96, top - 0.05, 1.05], [r * 0.8, top, 1.1], [0, top, 1.1]], cheap ? 6 : 9);
      };
      const post = (x, z, top, tall) => {
        if (L.rail === 'rope') {
          pile(x, z, top, tall ? 0.19 : 0.14);
          if (!cheap) { K.mat(PAL.rope, 'rope'); for (let i = 0; i < 2; i++) K.lathe(X(x), 0.8 + i * 0.07, Z(z), [[tall ? 0.19 : 0.14, 0, 0.7], [(tall ? 0.19 : 0.14) + 0.035, 0.035], [tall ? 0.19 : 0.14, 0.07, 0.7]], 8); }
        } else {
          const w = tall ? 0.3 : 0.18, g = Math.min(-0.5, gy(x, z) - 0.4);
          K.mat(K.vary(L.beam, 0.06), 'wood'); K.box(X(x), (top + g) / 2, Z(z), w, top - g, w, { b: cheap ? 0 : 0.03, ao: 0.3 });
          if (!tall) { K.mat(PAL.brass, 'plain', FX.gloss); K.lathe(X(x), top, Z(z), [[0.1, 0], [0.12, 0.06], [0.06, 0.14], [0.08, 0.2], [0, 0.3]], 8); }
        }
      };
      const lampPost = (x, z, nx, nz) => {
        post(x, z, 2.5, true);
        const ex = x - nx * 0.55, ez = z - nz * 0.55;
        K.mat(PAL.iron, 'plain', FX.gloss); K.tube(curve([[X(x), 2.3, Z(z)], [X(x - nx * 0.2), 2.7, Z(z - nz * 0.2)], [X(ex), 2.72, Z(ez)], [X(ex), 2.58, Z(ez)]], 8), 0.03, 5);
        lantern(K, X(ex), 2.32, Z(ez), 1.2);
      };
      const span = (a, c) => {
        const p = (q, h) => [X(q.x), h, Z(q.z)];
        if (L.rail === 'rope') {
          K.mat(PAL.rope, 'rope'); K.tube(sag(p(a, 0.88), p(c, 0.88), 0.25, cheap ? 5 : 8), 0.035, 5);
          if (!cheap) K.tube(sag(p(a, 0.48), p(c, 0.48), 0.15, 6), 0.025, 4);
          return;
        }
        K.mat(L.paint, 'wood'); K.beam(p(a, 1.02), p(c, 1.02), 0.2, 0.12, { b: 0.03, ext: 0.1 });
        K.mat(L.beam, 'wood'); K.beam(p(a, 0.22), p(c, 0.22), 0.1, 0.12, { b: 0.02 });
        if (L.rail === 'cross' && !cheap) {
          K.mat(0xd8b088, 'wood'); K.beam(p(a, 0.25), p(c, 0.98), 0.05, 0.08, { b: 0.01 }); K.beam(p(a, 0.98), p(c, 0.25), 0.05, 0.08, { b: 0.01 });
          K.box(X((a.x + c.x) / 2), 0.61, Z((a.z + c.z) / 2), 0.12, 0.16, 0.16, { b: 0.02 });
        } else K.beam(p(a, 0.62), p(c, 0.62), 0.08, 0.1, { b: 0.01 });
      };
      // edge: [{x, z, nx, nz}] along one side, normals pointing outward
      const lamps = [];
      const railing = (edge, side) => {
        if (s.rail === false) return;
        const ok = edge.map((e) => !open(e.x, e.z, e.nx, e.nz, side));
        let i = 0;
        while (i < edge.length) {
          if (!ok[i]) { i++; continue; }
          let j = i; while (j + 1 < edge.length && ok[j + 1]) j++;
          const run = edge.slice(i, j + 1);
          i = j + 1;
          let len = 0; const acc = [0];
          for (let q = 1; q < run.length; q++) acc.push((len += Math.hypot(run[q].x - run[q - 1].x, run[q].z - run[q - 1].z)));
          if (len < 1.5) continue;
          const n = Math.max(1, Math.round(len / (L.rail === 'rope' ? 3 : 2.2)));
          let prev = null, q = 0;
          for (let m = 0; m <= n; m++) {
            const t = (m / n) * len; while (q < run.length - 2 && acc[q + 1] < t) q++;
            const f = Math.min(1, (t - acc[q]) / Math.max(1e-6, acc[q + 1] - acc[q])), a = run[q], c = run[q + 1];
            const e = { x: a.x + (c.x - a.x) * f, z: a.z + (c.z - a.z) * f, nx: a.nx, nz: a.nz };
            const end = m === 0 || m === n;
            if (s.lamps !== false && len > 6 && lamps.length < 8 && (end || m % 8 === 0) && lamps.every((q) => Math.hypot(q.x - e.x, q.z - e.z) > 12 || (Math.hypot(q.x - e.x, q.z - e.z) < 9 && q.nx * e.nx + q.nz * e.nz < -0.7 && Math.abs((q.x - e.x) * e.nz - (q.z - e.z) * e.nx) < 1.5))) { lampPost(e.x, e.z, e.nx, e.nz); lamps.push(e); }
            else post(e.x, e.z, L.rail === 'rope' ? 1.05 : 1.12, false);
            if (prev) span(prev, e);
            prev = e;
          }
        }
      };
      const pw = cheap ? 0.6 : 0.4;

      if (S.pts && S.pts.length > 1) {
        const line = walkLine(S.pts, pw, s.w ?? 4), len = line[0]?.len || 0;
        if (!len) return;
        const last = S.pts[S.pts.length - 1], tail = line[line.length - 1];
        line.push({ ...tail, x: last[0], z: last[1], w: last[2] ?? s.w ?? 4, s: len });
        // smooth the heading so planks fan around bends
        const H = line.map((p, i) => { const a = line[Math.max(0, i - 3)], c = line[Math.min(line.length - 1, i + 3)], l = Math.hypot(c.x - a.x, c.z - a.z) || 1; return { ...p, dx: (c.x - a.x) / l, dz: (c.z - a.z) / l }; });
        for (const p of H) { p.nx = -p.dz; p.nz = p.dx; }
        for (let i = 0; i < H.length - 1; i++) { const p = H[i], q = H[i + 1], g = Math.hypot(q.x - p.x, q.z - p.z); if (g > 0.08) plank((p.x + q.x) / 2, (p.z + q.z) / 2, Math.atan2(p.dx, p.dz), p.w * 2, g); }
        const every = Math.max(1, Math.round(2 / pw)), spine = H.filter((_, i) => i % every === 0 || i === H.length - 1);
        const off = (f, dy) => spine.map((p) => [X(p.x + p.nx * f * (p.w - 0.15)), dy, Z(p.z + p.nz * f * (p.w - 0.15))]);
        K.mat(0x5a3c2a, 'planks');
        K.grid(1, spine.length - 1, (u, v) => { const p = spine[Math.round(v * (spine.length - 1))], f = (u * 2 - 1) * (p.w - 0.05); return [X(p.x + p.nx * f), -0.1, Z(p.z + p.nz * f), 0.7]; }, { two: true, su: 4, sv: len });
        K.mat(L.dark, 'wood');
        for (const f of H[0].w > 2.5 ? [-1, -0.33, 0.33, 1] : [-1, 0, 1]) K.sweep(off(f, -0.28), chamferRect(0.2, 0.32, 0.04));
        // trestles
        const bays = Math.max(1, Math.round(len / 4));
        for (let i = 0; i <= bays; i++) {
          const p = H[Math.round((i / bays) * (H.length - 1))], w = p.w - 0.2, ax = p.x - p.nx * w, az = p.z - p.nz * w, bx = p.x + p.nx * w, bz = p.z + p.nz * w;
          beam(ax - p.nx * 0.3, az - p.nz * 0.3, bx + p.nx * 0.3, bz + p.nz * 0.3, -0.52, 0.24, 0.24);
          const g = Math.max(gy(ax, az), gy(bx, bz));
          if (g > -0.7) continue;
          pile(ax, az, -0.4, 0.17); pile(bx, bz, -0.4, 0.17);
          if (w > 3) pile(p.x, p.z, -0.4, 0.17);
          const low = Math.max(g, Math.max(wy, -4) - 0.3);
          if (low < -1.2 && !cheap) { K.mat(L.dark, 'wood'); K.beam([X(ax), -0.65, Z(az)], [X(bx), low, Z(bz)], 0.1, 0.14); K.beam([X(bx), -0.65, Z(bz)], [X(ax), low, Z(az)], 0.1, 0.14); }
        }
        for (const sd of [-1, 1]) railing(H.map((p) => ({ x: p.x + p.nx * sd * (p.w + 0.02), z: p.z + p.nz * sd * (p.w + 0.02), nx: p.nx * sd, nz: p.nz * sd })), true);
        for (const [p, sd] of [[H[0], -1], [H[H.length - 1], 1]]) {
          const nx = p.dx * sd, nz = p.dz * sd, m = Math.max(2, Math.ceil(p.w * 4));
          railing(Array.from({ length: m + 1 }, (_, i) => { const f = ((i / m) * 2 - 1) * p.w; return { x: p.x + p.nx * f, z: p.z + p.nz * f, nx, nz }; }));
          landing(p.x, p.z, nx, nz, p.w);
        }
      } else {
        // a slab: planks run across its short side
        let hw, hd, ry = 0, ox, oz;
        if (s.rect) [ox, oz, hw, hd, ry = 0] = s.rect; else if (s.disc) { [ox, oz, hw] = s.disc; hd = hw; } else [ox, oz, hw, hd] = s.oval;
        if (hw > hd) { [hw, hd] = [hd, hw]; ry += Math.PI / 2; }
        const c = Math.cos(ry), sn = Math.sin(ry), W = (u, v) => [ox + u * c + v * sn, oz - u * sn + v * c];
        const round = !s.rect || s.rect[5] > 0.3;
        const half = (v) => { if (!round) return hw; let u = hw; const inside = (q) => S.d(...W(q, v)) <= 0.01; if (!inside(0)) return 0; let lo = 0; for (let i = 0; i < 12; i++) { const m = (lo + u) / 2; if (inside(m)) lo = m; else u = m; } return lo; };
        const n = Math.max(1, Math.round((hd * 2) / pw)), g = (hd * 2) / n;
        for (let i = 0; i < n; i++) {
          const v = -hd + (i + 0.5) * g, h = half(v); if (h < 0.15) continue;
          // long planks are laid in staggered lengths
          const parts = Math.max(1, Math.round((h * 2) / 4));
          let u0 = -h;
          for (let q = 0; q < parts; q++) { const u1 = q === parts - 1 ? h : -h + ((q + 1 + (i % 2 ? 0.3 : -0.3)) * 2 * h) / parts; const [x, z] = W((u0 + u1) / 2, v); plank(x, z, ry, u1 - u0 - (parts > 1 ? 0.03 : 0), g); u0 = u1; }
        }
        // outline
        const ring = [];
        if (round) { const m = Math.max(24, Math.round((hw + hd) * 6)); for (let i = 0; i <= m; i++) { const a = (i / m) * Math.PI * 2; let lo = 0, hi = Math.hypot(hw, hd) + 0.1; for (let q = 0; q < 16; q++) { const r = (lo + hi) / 2; if (S.d(ox + Math.cos(a) * r, oz + Math.sin(a) * r) < 0) lo = r; else hi = r; } ring.push({ x: ox + Math.cos(a) * lo, z: oz + Math.sin(a) * lo }); } for (let i = 0; i <= m; i++) { const a = ring[(i + m - 1) % m], c2 = ring[(i + 1) % m], l = Math.hypot(c2.x - a.x, c2.z - a.z) || 1; ring[i].nx = (c2.z - a.z) / l; ring[i].nz = -(c2.x - a.x) / l; } }
        const sides = round ? [ring] : [[-hw, -hd, hw, -hd, 0, -1], [hw, -hd, hw, hd, 1, 0], [hw, hd, -hw, hd, 0, 1], [-hw, hd, -hw, -hd, -1, 0]].map(([u0, v0, u1, v1, nu, nv]) => {
          const m = Math.max(1, Math.ceil(Math.hypot(u1 - u0, v1 - v0) / 0.5));
          return Array.from({ length: m + 1 }, (_, i) => { const [x, z] = W(u0 + ((u1 - u0) * i) / m, v0 + ((v1 - v0) * i) / m); return { x, z, nx: nu * c + nv * sn, nz: -nu * sn + nv * c }; });
        });
        K.mat(0x5a3c2a, 'planks');
        if (round) { const ci = K.v(X(ox), -0.1, Z(oz), 0, 1, 0, 0, 0, 0.7), ids = ring.map((p) => K.v(X(p.x), -0.1, Z(p.z), 0, 1, 0, p.x, p.z, 0.7)); for (let i = 0; i < ids.length - 1; i++) K.otri(ci, ids[i], ids[i + 1]); K.mat(L.dark, 'wood'); K.sweep(ring.map((p) => [X(p.x - p.nx * 0.1), -0.25, Z(p.z - p.nz * 0.1)]), chamferRect(0.2, 0.3, 0.03), { cap: false }); }
        else {
          K.rbox(X(ox), -0.13, Z(oz), hw * 2 - 0.1, 0.06, hd * 2 - 0.1, 0, ry, 0, { b: 0 });
          const nb = Math.max(1, Math.round((hw * 2) / 2));
          for (let i = 0; i <= nb; i++) { const u = -hw + 0.12 + ((hw * 2 - 0.24) * i) / nb; beam(...W(u, -hd), ...W(u, hd), -0.28, 0.2, 0.3); }
        }
        // supports on a grid
        const nu = Math.max(1, Math.round((hw * 2) / 4)), nv = Math.max(1, Math.round((hd * 2) / 4));
        for (let j = 0; j <= nv; j++) {
          const v = (-hd + 0.3) + ((hd * 2 - 0.6) * j) / nv, h = half(v) - 0.3; if (h <= 0) continue;
          beam(...W(-h - 0.3, v), ...W(h + 0.3, v), -0.52, 0.24, 0.24);
          for (let i = 0; i <= nu; i++) { const [x, z] = W(-h + (2 * h * i) / nu, v); if (gy(x, z) < -0.7) pile(x, z, -0.4, 0.17); }
        }
        for (const [i, e] of sides.entries()) railing(e, !round && i % 2 === 1 && hd > hw * 1.8);
        if (!round) for (const sd of [-1, 1]) landing(...W(0, sd * hd), sn * sd, c * sd, Math.min(hw, 3));
      }

      // a few steps down to lower ground
      function landing(x, z, nx, nz, hw) {
        const px = x + nx, pz = z + nz;
        if (others.some((o) => o.d(px, pz) < 0.5) || !A.land(px, pz)) return;
        const drop = -gy(px, pz); if (drop < 0.2 || drop > 2.5) return;
        const n = Math.min(6, Math.ceil(drop / 0.22)), ry = Math.atan2(nx, nz);
        for (let i = 0; i < n; i++) {
          const d = 0.2 + i * 0.4, top = (-drop * (i + 1)) / (n + 1);
          K.mat(K.vary(L.wood[0], 0.06), 'wood'); K.rbox(X(x + nx * d), top - 0.5, Z(z + nz * d), hw * 2, 1.0, 0.42, 0, ry, 0, { b: 0.03, ao: 0.3 });
        }
      }
    }, 260);
    // keep scenery off the deck
    for (let x = b[0]; x <= b[2]; x += 3) for (let z = b[1]; z <= b[3]; z += 3) if (S.d(x, z) < 1) ctx.take(x, z, 2.5);
  }
}
