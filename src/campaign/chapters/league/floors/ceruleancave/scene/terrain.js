import { clamp, lerp, smooth, fbm, noise } from '../../../../../../core.js';
import { Field2, smin, smax, n3 } from '../../../../../../hd/cave/geo.js';
import { rgb, mix } from '../../../../../../hd/town/kit.js';
import { curve } from '../../../../../geo.js';
import { WATER_Y, HUE, prism } from '../../../scene/cerulean/terrain.js';
import { fordK } from '../layout.js';

// Shape of the upper floors of Cerulean Cave, in the form the builders of the lower floor read.

const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1e-9), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const rectD = (x, z, cx, cz, hw, hd) => { const a = Math.abs(x - cx) - hw, b = Math.abs(z - cz) - hd; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0); };

export function makeTerrain(D, F) {
  const [bx0, bz0, bx1, bz1] = D.box, M = 22;
  const box = { x0: Math.floor(bx0 - M), z0: Math.floor(bz0 - M), w: Math.ceil(bx1 - bx0 + 2 * M), d: Math.ceil(bz1 - bz0 + 2 * M) };
  const E = new Field2(box.x0, box.z0, box.w, box.d, 0.5, (x, z) => D.walk.d(x, z, 26));
  const edge = (x, z) => E.at(x, z);

  const L = F.lake;
  // once the area carries real water here, the ford is gone
  const deep = !!L && !D.waterSet.empty;
  const exits = [
    { at: F.back, dir: 1, kind: L ? 'down' : 'out', len: L ? 9 : 14 },
    { at: F.next, dir: -1, kind: L ? 'down' : 'up', len: 9 },
  ];
  const exitD = (x, z) => Math.min(...exits.map((e) => segD(x, z, e.at, [e.at[0], e.at[1] + e.dir * e.len]) - 2.6));
  const secret = D.places.find((p) => p.kind === 'hidden');
  const grotto = secret ? [secret.at[0], secret.at[1], 4.5] : null;
  const sanctD = () => 100;

  // level ground behind the aide for the survey post
  let camp = [1e4, 1e4];
  if (F.spots.aide) {
    const [rx, rz, ryaw] = F.spots.aide, ca = Math.atan2(-Math.cos(ryaw), -Math.sin(ryaw));
    let ct = 0; while (ct < 20 && edge(rx + Math.cos(ca) * ct, rz + Math.sin(ca) * ct) < 1.4) ct += 0.25;
    camp = [rx + Math.cos(ca) * ct, rz + Math.sin(ca) * ct];
  }
  const campD = (x, z) => Math.hypot(x - camp[0], z - camp[1]) - 3;

  const pools = F.pools.map(([x, z, r, col]) => ({ x, z, r, col: rgb(col), inner: false }));
  const k0 = L ? 0.45 : 0, k1 = L ? 0.85 : 0.35;
  const along = (z) => clamp((F.back[1] - z) / (F.back[1] - F.next[1]), 0, 1);
  const depthK = (z) => lerp(k0, k1, along(z));

  /** The lake beyond the ford, spreading east and west. */
  const lakeD = (x, z) => {
    if (!L) return 30;
    const out = Math.max(0, Math.abs(x - L.x) - L.hw);
    const wob = (noise(x * 0.12, z * 0.12) - 0.5) * 5 * smooth(0, 8, out);
    return rectD(x, z, L.x, L.z, L.hw + 16, L.hd + Math.min(5, out * 0.4)) + wob + Math.max(0, out - 14) * 0.8;
  };
  const fordD = (x, z) => (L ? rectD(x, z, L.x, L.z, L.hw, L.hd) : 30);

  const rawPool = (x, z) => {
    let d = 30;
    for (const p of pools) { const q = Math.hypot(x - p.x, z - p.z) - p.r; if (q < 12) d = smin(d, q, 3); }
    if (grotto) d = smin(d, Math.hypot(x - grotto[0], z - grotto[1]) - grotto[2] - 4, 3);
    if (d < 12) {
      d += (fbm(x * 0.16 + 3, z * 0.16, 2) - 0.5) * 3;
      d = smax(smax(smax(d, 1.0 - edge(x, z), 1.0), 3 - exitD(x, z), 2), 2 - campD(x, z), 2);
    }
    if (L) {
      // the lake runs straight into the ford, and keeps a lip of shore elsewhere
      const out = Math.abs(x - L.x) - L.hw;
      d = Math.min(d, out > 0 ? Math.max(lakeD(x, z), Math.min(0.6 - edge(x, z), Math.abs(z - L.z) - L.hd - 1)) : fordD(x, z) - 0.5);
    }
    return d;
  };
  const PF = new Field2(box.x0, box.z0, box.w, box.d, 0.5, rawPool);
  const poolD = (x, z) => PF.at(x, z);

  const bed = (x, z) => {
    const k = fordK(x, z), out = Math.abs(x - L.x) - L.hw;
    return lerp((deep ? -2.6 : -L.dip) * k, Math.min(-L.dip * k, WATER_Y - 2.4), smooth(0, 5, out));
  };
  const rawH = (x, z) => {
    const e = edge(x, z);
    if (L && e < 0) return fordK(x, z) > 0 ? bed(x, z) : 0;
    if (e < 0) return 0;
    const xd = exitD(x, z);
    const ee = Math.min(e, Math.max(xd, 0), Math.max(campD(x, z), 0));
    const n = fbm(x * 0.09, z * 0.09, 3), n2 = n3(x * 0.35, 1.7, z * 0.35);
    let h = smooth(0.6, 2.6, ee) * (0.5 + n * 0.8) + smooth(5, 16, ee) * (5 + n * 7) + (n2 - 0.5) * 0.8 * smooth(0.5, 2, ee);
    const t = h / 1.3, f = Math.floor(t);
    h = lerp(h, (f + smooth(0.5, 0.95, t - f)) * 1.3, 0.55 * smooth(0.5, 1.5, h));
    if (xd < 0) {
      h = 0;
      for (const q of exits) if (q.kind === 'down') { const d = (z - q.at[1]) * q.dir; if (d > 3 && Math.abs(x - q.at[0]) < 4) h = -Math.min(3.2, (d - 3) * 0.6 + 0.8); }
    }
    const pd = poolD(x, z);
    if (pd < 4) {
      let b = pd > 0 ? lerp(WATER_Y, 0.05, smooth(0, 1.0, pd)) : WATER_Y - 0.03 - 2.6 * smooth(0, -2.6, pd);
      if (L && Math.abs(z - L.z) < L.hd + 1.5 && Math.abs(x - L.x) < L.hw + 8) b = lerp(bed(x, z), b, smooth(5, 8, Math.abs(x - L.x) - L.hw));
      h = lerp(b, Math.max(h, b), smooth(1.2, 4, pd));
    }
    return h;
  };
  const HF = new Field2(box.x0, box.z0, box.w, box.d, 0.5, rawH);
  const height = (x, z) => HF.at(x, z);

  const way = curve(F.way, 3).map(([x, z]) => [x, z]);
  const WF = new Field2(box.x0, box.z0, box.w, box.d, 1, (x, z) => { let d = 12; for (let i = 0; i < way.length - 1; i++) d = Math.min(d, segD(x, z, way[i], way[i + 1])); return d; });
  const wayD = (x, z) => WF.at(x, z);

  const waterCol = (x, z) => {
    let c = L ? mix(HUE.cyan, HUE.azure, 0.5) : mix(HUE.teal, HUE.cyan, along(z));
    for (const p of pools) { const k = 1 - smooth(p.r * 0.6, p.r + 6, Math.hypot(x - p.x, z - p.z)); if (k > 0) c = mix(c, p.col, k); }
    if (grotto) { const k = 1 - smooth(8, 13, Math.hypot(x - grotto[0], z - grotto[1])); if (k > 0) c = mix(c, prism(Math.atan2(z - grotto[1], x - grotto[0])), k * 0.6); }
    return c;
  };

  return { box, E, camp, campD, edge, poolD, height, pools, way, wayD, depthK, along, waterCol, sanctD, exitD, exits, grotto, LAKE: 0, lake: L, lakeD, fordD, deep };
}
