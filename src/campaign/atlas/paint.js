import { clamp, lerp, smooth, rng } from '../../core.js';
import * as WG from '../../hd/world/geo.js';
import * as SL from '../../hd/layout.js';
import { QUALITY } from '../../hd/shared.js';
import { MAP, mapBase, warmMap } from '../../hd/play/map.js';
import { AREAS } from '../registry.js';
import { EXTENT as X, SITES, COAST, BAYS, ISLES, RANGES, BIOMES, LAKES } from './layout.js';
import { roadsOf, rootOf, siteAt } from './geo2d.js';
import { PAL, hex, ink, fnoise, grid, stampLine, canvas, tree, wave, trace, lineAt, lineLen, smoothLine } from './kit.js';
import { landmark, gatehouse } from './art.js';

// Paints all of Kanto and lays the first chapter's own painting over its corner.

const WY = WG.WATER_Y, ST = 2;
const DUSK = [hex(0x9aa0b0), hex(0x8c8aa8), hex(0x74748e)], SAV = [hex(0xc8c46a), hex(0xb4b45a), hex(0xa0a052)], ASH = [hex(0xa08878), hex(0x80686a)];
const ICE = hex(0xcfe8f4);

// The part of the first chapter's painting kept as it is.
const KEEP = [[-110, -440], [400, -440], [392, -330], [372, -290], [380, -250], [384, -215], [372, -180], [360, -150], [330, -128], [300, -112], [262, -120], [230, -140], [190, -140],
  [150, -130], [130, -100], [128, -60], [116, -20], [114, 30], [108, 80], [104, 150], [100, 200], [60, 226], [-60, 226], [-100, 200], [-116, 150], [-104, 70], [-126, 30], [-126, -10], [-104, -40], [-96, -120], [-100, -200]];

function polyMask(polys, cut = [], discs = []) {
  const G = grid(X.x0, X.z0, X.w, X.h, ST), c = canvas(G.nx, G.nz), g = c.getContext('2d', { willReadFrequently: true });
  g.setTransform(1 / ST, 0, 0, 1 / ST, -X.x0 / ST + 0.5, -X.z0 / ST + 0.5);
  const fill = (p, col) => { g.fillStyle = col; trace(g, smoothLine([...p, p[0], p[1]], 8)); g.closePath(); g.fill(); };
  for (const p of polys) fill(p, '#fff');
  for (const p of cut) { g.globalCompositeOperation = 'destination-out'; fill(p, '#000'); }
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fff';
  for (const [x, z, rx, rz] of discs) { g.beginPath(); g.ellipse(x, z, rx, rz, 0, 0, 7); g.fill(); }
  const d = g.getImageData(0, 0, G.nx, G.nz).data;
  for (let i = 0; i < G.D.length; i++) G.D[i] = d[i * 4 + 3] / 255;
  return G;
}

/** Signed distance (positive inside) from a 0..1 mask, by two-pass chamfer. */
function signed(M) {
  const { nx, nz } = M, n = nx * nz, out = grid(X.x0, X.z0, X.w, X.h, ST);
  const pass = (inside) => {
    const D = new Float32Array(n);
    for (let i = 0; i < n; i++) D[i] = (M.D[i] > 0.5) === inside ? 1e6 : 0;
    const a = 1, b = 1.414;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i; let v = D[k]; if (!v) continue;
      if (i > 0 && D[k - 1] + a < v) v = D[k - 1] + a;
      if (j > 0) { if (D[k - nx] + a < v) v = D[k - nx] + a; if (i > 0 && D[k - nx - 1] + b < v) v = D[k - nx - 1] + b; if (i < nx - 1 && D[k - nx + 1] + b < v) v = D[k - nx + 1] + b; }
      D[k] = v;
    }
    for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
      const k = j * nx + i; let v = D[k]; if (!v) continue;
      if (i < nx - 1 && D[k + 1] + a < v) v = D[k + 1] + a;
      if (j < nz - 1) { if (D[k + nx] + a < v) v = D[k + nx] + a; if (i < nx - 1 && D[k + nx + 1] + b < v) v = D[k + nx + 1] + b; if (i > 0 && D[k + nx - 1] + b < v) v = D[k + nx - 1] + b; }
      D[k] = v;
    }
    return D;
  };
  const I = pass(true), O = pass(false);
  for (let i = 0; i < n; i++) out.D[i] = (I[i] ? I[i] - 0.5 : -(O[i] - 0.5)) * ST;
  return out;
}

function blur(G, r = 2) {
  const { nx, nz, D } = G, T = new Float32Array(D.length);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let s = 0; for (let k = -r; k <= r; k++) s += D[j * nx + clamp(i + k, 0, nx - 1)]; T[j * nx + i] = s / (2 * r + 1); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let s = 0; for (let k = -r; k <= r; k++) s += T[clamp(j + k, 0, nz - 1) * nx + i]; D[j * nx + i] = s / (2 * r + 1); }
  return G;
}

/** Sites to paint, including any area the layout table does not know. */
function paintedSites() {
  const out = Object.entries(SITES).map(([id, s]) => ({ id, ...s }));
  for (const id of Object.keys(AREAS)) {
    if (SITES[id] || rootOf(id) !== id) continue;
    const D = AREAS[id];
    if (D.kind === 'land') { const town = D.zoneList.some((z) => z.town) || D.buildings.length > 2; out.push({ id, at: siteAt(id), kind: town ? 'town' : 'route', r: 28, art: town ? 'town' : null }); }
    else if (D.kind === 'dungeon') out.push({ id, at: siteAt(id), kind: 'dungeon', r: 16, art: 'dungeon' });
  }
  return out;
}

let base = null, job = null;

function* paintJob() {
  const W = WG.getWorldField(), S = SL.getSliceField((x, z) => W.height(x, z));
  const oldH = (x, z) => { const b = SL.blend(x, z); return b >= 1 ? S.height(x, Math.min(z, S.z0 + S.d)) : b <= 0 ? W.height(x, z) : lerp(W.height(x, z), S.height(x, Math.min(z, S.z0 + S.d)), b); };
  const sites = paintedSites(), roads = roadsOf();
  const land = roads.filter((r) => r.style === 'road' || r.style === 'bike' || r.style === 'pier');

  const coast = blur(signed(polyMask([COAST], BAYS, ISLES)), 1);
  yield;
  const keep = blur(signed(polyMask([KEEP])), 2);
  yield;

  // coarse layers
  const C = 6, mk = (f = 0) => grid(X.x0, X.z0, X.w, X.h, C, f);
  const E = mk(120), MT = mk(), BI = { forest: mk(), autumn: mk(), rocky: mk(), dusk: mk(), savanna: mk() };
  for (const r of land) stampLine(E, r.pts, r.style === 'road' ? 12 : 9, 110);
  for (const s of sites) if (s.r && s.art !== 'crag') stampLine(E, [s.at], s.r * 1.15, 110); else if (s.art && s.art !== 'crag') stampLine(E, [s.at], 16, 60); else if (s.kind === 'route') stampLine(E, [s.at], 14, 110);
  for (const [h, w, pts] of RANGES) {
    const T = mk(200); stampLine(T, pts, 0, w * 1.6);
    for (let i = 0; i < T.D.length; i++) { const v = h * smooth(w * 1.5, 0, T.D[i]); if (v > MT.D[i]) MT.D[i] = v; }
  }
  yield;
  for (const [k, x, z, r] of BIOMES) BI[k].each([x - r * 1.4, z - r * 1.4, x + r * 1.4, z + r * 1.4], (i, px, pz) => {
    const v = smooth(r * 1.15, r * 0.6, Math.hypot(px - x, pz - z) + (fnoise(px * 0.03, pz * 0.03) - 0.5) * r * 0.7);
    if (v > BI[k].D[i]) BI[k].D[i] = v;
  });
  // carry the first chapter's biomes outward
  BI.forest.each([X.x0, X.z0, 420, 60], (i, x, z) => {
    const o = WG.zoneInfo(clamp(x, -180, 400), clamp(z, -400, 50));
    const f = smooth(-140, -60, x) * smooth(60, 0, z);
    if (x < -60) { BI.forest.D[i] = Math.max(BI.forest.D[i], o.forest * f * 0.9); BI.autumn.D[i] = Math.max(BI.autumn.D[i], o.autumn * smooth(-220, -100, x)); }
    else { BI.forest.D[i] = Math.max(BI.forest.D[i], o.forest * smooth(180, 120, x)); }
  });
  yield;

  // heights
  const HG = grid(X.x0, X.z0, X.w, X.h, ST), SD = grid(X.x0, X.z0, X.w, X.h, ST), { nx, nz } = HG;
  const crags = sites.filter((s) => s.art === 'crag' || s.art === 'cinnabar' || s.art === 'ice');
  const N1 = mk(), N2 = mk(), N3 = mk(), RG = mk();
  for (let j = 0; j < N1.nz; j++) for (let i = 0; i < N1.nx; i++) {
    const x = X.x0 + i * C, z = X.z0 + j * C, k = j * N1.nx + i;
    N1.D[k] = fnoise(x * 0.012, z * 0.012); N2.D[k] = fnoise(x * 0.04 + 3.1, z * 0.04 + 1.7); N3.D[k] = fnoise(x * 0.09 + 5.3, z * 0.09 + 2.2);
    RG.D[k] = 1 - Math.abs(fnoise(x * 0.025 + 7, z * 0.025 + 4) * 2 - 1) * 2.2;
  }
  yield;
  const flat = mk(1);
  for (const s of crags) flat.each([s.at[0] - 70, s.at[1] - 70, s.at[0] + 70, s.at[1] + 70], (i, x, z) => { flat.D[i] = Math.min(flat.D[i], smooth(25, 70, Math.hypot(x - s.at[0], z - s.at[1]))); });
  for (let j = 0; j < nz; j++) {
    const z = X.z0 + j * ST;
    for (let i = 0; i < nx; i++) {
      const x = X.x0 + i * ST, k = j * nx + i, n1 = N1.at(x, z), n2 = N2.at(x, z), e = E.at(x, z);
      let sd = coast.D[k];
      sd += ((n1 - 0.5) * 36 + (n2 - 0.5) * 14) * smooth(-4, 30, e + 6);
      for (const [lx, lz, rx, rz] of LAKES) { const q = (Math.hypot((x - lx) / rx, (z - lz) / rz) - 1) * Math.min(rx, rz) + (n2 - 0.5) * 6; if (q < sd) sd = q; }
      SD.D[k] = sd;
      let h;
      if (sd < 0) h = WY - Math.min(9, -sd * 0.25);
      else {
        const wild = smooth(0, 50, e), fl = flat.at(x, z);
        h = 1.5 + n2 * 2 + wild * (4 + n1 * 22) + MT.at(x, z) * (0.55 + 0.7 * clamp(RG.at(x, z), 0, 1)) * lerp(1, 0.15 + 0.85 * smooth(-6, 40, e), fl);
        h = lerp(WY + 0.3, h, smooth(0, 16 + MT.at(x, z) * 0.3, sd));
      }
      // meet the first chapter's ground at the seam
      const kd = keep.D[k];
      if (kd > -60 && x > W.x0 && x < W.x0 + W.w && z < 240) {
        const o = oldH(x, z), t = smooth(-60, 0, kd) * smooth(W.x0, W.x0 + 40, x) * Math.max(smooth(60, 20, z), smooth(100, 80, Math.abs(x)));
        if (o > WY && h > WY) h = lerp(h, o, t); else if (kd > 0) h = o;
      }
      HG.D[k] = h;
    }
    if (j % 60 === 59) yield;
  }

  // color
  const lo = canvas(nx, nz), lg = lo.getContext('2d'), img = lg.createImageData(nx, nz), D = img.data, c = ink();
  const H = (i, j) => HG.D[clamp(j, 0, nz - 1) * nx + clamp(i, 0, nx - 1)];
  const cin = SITES.k_cinnabar.at, ice = SITES.seafoam.at;
  for (let j = 0; j < nz; j++) {
    const z = X.z0 + j * ST;
    for (let i = 0; i < nx; i++) {
      const x = X.x0 + i * ST, k = j * nx + i, h = HG.D[k], n = N3.at(x, z);
      if (h < WY) { c.water(WY - h, n); c.put(D, k * 4); continue; }
      const e = E.at(x, z), wild = smooth(0, 16, e), nv = smooth(0.4, 0.6, n), sd = SD.D[k];
      const fo = BI.forest.at(x, z), au = BI.autumn.at(x, z), ro = BI.rocky.at(x, z), du = BI.dusk.at(x, z), sv = BI.savanna.at(x, z);
      c.set(PAL.grass).mix(PAL.grass2, nv * 0.8);
      if (wild > 0) c.mix(PAL.wild, wild * 0.9).mix(PAL.wild2, wild * nv * 0.8);
      c.mix(PAL.high, smooth(8, 30, h) * 0.5);
      if (fo > 0) c.mix(PAL.forest, fo * (0.6 + wild * 0.4)).mix(PAL.forest2, fo * wild * (0.4 + nv * 0.6));
      if (au > 0) c.mix(PAL.autumn, au * 0.85).mix(PAL.autumn2, au * nv * 0.7).mix(PAL.autumnW, au * wild * 0.7);
      if (sv > 0) c.mix(SAV[0], sv * 0.85).mix(SAV[1], sv * nv * 0.7).mix(SAV[2], sv * wild * 0.6);
      if (du > 0) c.mix(DUSK[0], du * 0.7).mix(DUSK[1], du * nv * 0.6).mix(DUSK[2], du * wild * 0.5);
      const dx = (H(i + 2, j) - H(i - 2, j)) / 8, dz = (H(i, j + 2) - H(i, j - 2)) / 8, sl = Math.sqrt(dx * dx + dz * dz);
      const rk = Math.max(smooth(0.7, 1.6, sl) * 0.8, smooth(28, 46, h), ro * (0.25 + wild * 0.45) * (0.6 + nv * 0.6));
      if (rk > 0) c.mix(PAL.rock, rk).mix(PAL.rock2, rk * smooth(20, 50, h));
      if (z > 300) {
        const dc = Math.hypot(x - cin[0], z - cin[1]); if (dc < 110) c.mix(ASH[0], 0.35).mix(ASH[1], smooth(50, 12, Math.hypot(x - cin[0] - 22, z - cin[1] + 22)));
        if (Math.hypot(x - ice[0], z - ice[1]) < 60) c.mix(ICE, 0.9);
      }
      c.mix(PAL.snow, smooth(60, 74, h + (n - 0.5) * 16) * smooth(3, 1.2, sl));
      c.mix(PAL.sand, smooth(9, 4, sd + (n - 0.5) * 6));
      c.lit(clamp((dx + dz) * 0.8 / Math.sqrt(1 + sl * sl), -1, 1) * (0.3 + 0.7 * Math.max(wild, smooth(10, 30, h))));
      if (h > 6 && wild > 0.3) { const f = (h / 10) % 1; if (f < (sl / 10) * 2) { c.r *= 0.92; c.g *= 0.92; c.b *= 0.94; } }
      c.mul(0.97);
      c.put(D, k * 4);
    }
    if (j % 40 === 39) yield;
  }
  lg.putImageData(img, 0, 0);

  const MS = QUALITY.low ? 1 : 1.5;
  const cv = canvas(X.w * MS, X.h * MS), g = cv.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(lo, -0.5 * MS * ST, -0.5 * MS * ST, nx * MS * ST, nz * MS * ST);
  g.setTransform(MS, 0, 0, MS, -X.x0 * MS, -X.z0 * MS); g.lineCap = g.lineJoin = 'round';
  const R = rng(11), wet = (x, z) => HG.at(x, z) < WY;

  // waves
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 0.9; g.beginPath();
  for (let i = 0; i < 4200; i++) { const x = X.x0 + R() * X.w, z = X.z0 + R() * X.h; if (HG.at(x, z) > WY - 3 || HG.at(x + 8, z) > WY - 3) continue; wave(g, x, z, 1.3); }
  g.stroke();

  // tall grass beside the routes
  for (const r of land) {
    if (r.style !== 'road') continue;
    const L = lineLen(r.pts);
    for (let t = 0.25; t < 0.8; t += 40 / L) {
      const [x, z, a] = lineAt(r.pts, t), s = R() < 0.5 ? 1 : -1, gx = x - Math.sin(a) * 10 * s, gz = z + Math.cos(a) * 10 * s;
      if (wet(gx, gz) || sites.some((q) => q.r && Math.hypot(q.at[0] - gx, q.at[1] - gz) < q.r + 8)) continue;
      const sav = BI.savanna.at(gx, gz) > 0.5, du = BI.dusk.at(gx, gz) > 0.5;
      g.fillStyle = sav ? 'rgba(150,130,50,.7)' : du ? 'rgba(90,80,140,.7)' : 'rgba(63,143,69,.8)';
      g.beginPath(); g.ellipse(gx, gz, 7, 5, a, 0, 7); g.fill();
      g.strokeStyle = sav ? 'rgba(255,230,150,.7)' : du ? 'rgba(200,190,255,.6)' : 'rgba(170,230,120,.75)'; g.lineWidth = 0.6; g.beginPath();
      for (let i = 0; i < 12; i++) { const u = (R() - 0.5) * 11, v = (R() - 0.5) * 7, px = gx + u * Math.cos(a) - v * Math.sin(a), py = gz + u * Math.sin(a) + v * Math.cos(a); g.moveTo(px - 0.8, py - 0.8); g.lineTo(px, py + 0.5); g.lineTo(px + 0.8, py - 0.8); }
      g.stroke();
    }
  }
  yield;

  // woods
  const trees = [], step = 8.5;
  for (let z = X.z0, row = 0; z < X.z0 + X.h; z += step) {
    if (++row % 25 === 0) yield;
    for (let x = X.x0; x < X.x0 + X.w; x += step) {
      const tx = x + R() * step, tz = z + R() * step, roll = R(), pick = R(), s = 3.4 + R() * 1.8;
      const e = E.at(tx, tz), h = HG.at(tx, tz);
      if (e < 3 || h < 0.6 || h > 38 || SD.at(tx, tz) < 9 || keep.at(tx, tz) > 14) continue;
      if (Math.hypot(tx - cin[0], tz - cin[1]) < 110 || Math.hypot(tx - ice[0], tz - ice[1]) < 60) continue;
      const fo = BI.forest.at(tx, tz), au = BI.autumn.at(tx, tz), ro = BI.rocky.at(tx, tz), du = BI.dusk.at(tx, tz), sv = BI.savanna.at(tx, tz);
      const dens = (fo > 0.5 ? 0.95 : du > 0.5 ? 0.7 : sv > 0.5 ? 0.22 : 0.6 - ro * 0.45) * smooth(0.4, 0.55, fnoise(tx * 0.022 + 2, tz * 0.022) + fo * 0.2 + du * 0.1);
      if (roll > dens) continue;
      let kind = du > 0.5 ? 'dusk' : sv > 0.5 ? 'savanna' : au > 0.5 ? 'autumn' : fo > 0.5 ? 'forest' : 'green';
      if ((kind === 'green' || kind === 'forest') && (pick > 0.8 || h > 24)) kind = 'pine';
      if (kind === 'green' && Math.hypot(tx - SITES.k_celadon.at[0], tz - SITES.k_celadon.at[1]) < 70 && pick < 0.3) kind = 'blossom';
      trees.push([tx, tz, s, kind, (pick * 10) | 0]);
    }
  }
  trees.sort((a, b) => a[1] - b[1]);
  for (let i = 0; i < trees.length; i++) { tree(g, ...trees[i]); if (i % 1500 === 1499) yield; }

  // the first chapter's painting
  while (!warmMap(20)) yield;
  const old = mapBase(), oc = canvas(old.width, old.height), og = oc.getContext('2d');
  og.drawImage(old, 0, 0);
  const mw = MAP.w / 4, mh = MAP.h / 4, mc = canvas(mw, mh), mg = mc.getContext('2d'), mi = mg.createImageData(mw, mh);
  for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) {
    const x = MAP.x0 + i * 4 + 2, z = MAP.z0 + j * 4 + 2;
    mi.data[(j * mw + i) * 4 + 3] = 255 * smooth(-16, 14, keep.at(x, z) + (fnoise(x * 0.05, z * 0.05) - 0.5) * 24);
  }
  mg.putImageData(mi, 0, 0);
  og.globalCompositeOperation = 'destination-in'; og.imageSmoothingQuality = 'high'; og.drawImage(mc, 0, 0, oc.width, oc.height);
  g.drawImage(oc, MAP.x0, MAP.z0, MAP.w, MAP.h);
  oc.width = oc.height = 1;
  yield;

  // roads
  for (const r of roads) {
    if (r.style === 'none' || r.style === 'sea' || r.style === 'under') continue;
    const L = lineLen(r.pts), runs = [];
    for (let d = 0; d <= L; d += 3) {
      const [x, z] = lineAt(r.pts, d / L), w = wet(x, z) || (r.style === 'pier' && SD.at(x, z) < 14);
      const last = runs[runs.length - 1];
      if (last && last.w === w) last.p.push([x, z]); else { if (last) last.p.push([x, z]); runs.push({ w, p: [[x, z]] }); }
    }
    for (const { w, p } of runs) {
      if (p.length < 2) continue;
      if (r.style === 'bike') {
        trace(g, p); g.strokeStyle = 'rgba(10,30,60,.3)'; g.lineWidth = 10; g.save(); g.translate(1.5, 2); g.stroke(); g.restore();
        g.strokeStyle = '#f4f0e8'; g.lineWidth = 9; g.stroke(); g.strokeStyle = '#7a8094'; g.lineWidth = 6.6; g.stroke();
        g.setLineDash([4, 4]); g.strokeStyle = '#ffe08a'; g.lineWidth = 0.9; g.stroke(); g.setLineDash([]);
      } else if (w) {
        g.lineCap = 'butt';
        trace(g, p); g.strokeStyle = '#7a4e2c'; g.lineWidth = 8; g.stroke(); g.strokeStyle = '#c8945c'; g.lineWidth = 6.4; g.stroke();
        g.setLineDash([0.6, 2.2]); g.strokeStyle = 'rgba(90,50,20,.45)'; g.stroke(); g.setLineDash([]); g.lineCap = 'round';
      } else {
        trace(g, p); g.strokeStyle = 'rgba(201,169,122,.85)'; g.lineWidth = 7.4; g.stroke(); g.strokeStyle = '#f6e6c2'; g.lineWidth = 5.4; g.stroke();
      }
    }
  }
  for (const r of roads) {
    if (r.style === 'sea') { trace(g, r.pts); g.setLineDash([5, 7]); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2.2; g.stroke(); g.setLineDash([]); }
    if (r.style === 'under' && r.a === 'world') landmark(g, 'dungeon', r.pts[0][0] + 8, r.pts[0][1] - 4, r.b, 0.6);
    if (r.gate && r.style === 'road') { const [x, z, a] = lineAt(r.pts, r.a === 'world' ? 0.12 : 0.62); if (r.link !== 'league') gatehouse(g, x, z, a); }
  }
  // tunnels through the crags
  for (const s of sites) if (s.art === 'crag') {
    const ends = roads.filter((r) => r.a === s.id || r.b === s.id).map((r) => (r.a === s.id ? r.pts[0] : r.pts[r.pts.length - 1]));
    if (ends.length === 2) { g.setLineDash([3, 4]); g.strokeStyle = 'rgba(255,250,235,.8)'; g.lineWidth = 2; trace(g, ends); g.stroke(); g.setLineDash([]); }
  }
  yield;
  for (const s of [...sites].sort((a, b) => (a.art === 'safari' ? -1 : b.art === 'safari' ? 1 : a.at[1] - b.at[1]))) if (s.art) landmark(g, s.art, s.at[0], s.at[1], s.id, s.art === 'safari' ? 1.1 : s.art === 'cave' ? 1 : 1.25);
  base = cv;
}

/** Advances the painting; true once it is ready. */
export function warmRegion(n = 1) {
  if (base) return true;
  job ||= paintJob();
  for (let i = 0; i < n; i++) if (job.next().done) { job = null; return true; }
  return false;
}
export function regionBase() { while (!warmRegion(50)); return base; }
