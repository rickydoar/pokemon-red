import { K, lerp, ss, gauss, TAU, spow, sub, norm, prof, prof1, tint, mixc } from './geo.js';
import { B, D } from './rig.js';

export const HC = D.headC;
export const CAP = { tilt: -0.17, c: [0, HC[1] + 0.032, HC[2] - 0.014], r: [0.158, 0.138, 0.170] };
// y, front z, back z, z of widest point
const HZ = prof([
  [-0.150, 0.078, 0.074, 0.076],
  [-0.146, 0.092, 0.056, 0.074],
  [-0.138, 0.102, 0.030, 0.066],
  [-0.124, 0.111, -0.008, 0.052],
  [-0.104, 0.119, -0.050, 0.036],
  [-0.078, 0.125, -0.088, 0.020],
  [-0.045, 0.130, -0.120, 0.008],
  [-0.010, 0.131, -0.140, 0.002],
  [0.030, 0.132, -0.150, -0.004],
  [0.070, 0.127, -0.148, -0.008],
  [0.105, 0.110, -0.134, -0.010],
  [0.132, 0.084, -0.106, -0.010],
  [0.150, 0.046, -0.066, -0.010],
  [0.160, -0.010, -0.010, -0.010],
]);
const HX = prof1([
  [-0.150, 0.0], [-0.147, 0.014], [-0.140, 0.030], [-0.128, 0.052], [-0.112, 0.076], [-0.094, 0.097], [-0.072, 0.114], [-0.045, 0.125],
  [-0.015, 0.130], [0.025, 0.132], [0.065, 0.130], [0.100, 0.118], [0.128, 0.096], [0.148, 0.060], [0.157, 0.028], [0.160, 0.0],
]);

export function makeHeadShape(L) {
  const jaw = L.jaw ?? 1, nose = L.nose ?? 1;
  const tmp = [0, 0, 0];
  const at = (y, th) => {
    const jw = lerp(jaw, 1, ss(-0.11, -0.02, y));
    const rx = HX(y) * jw;
    const [zf, zb, zm] = HZ(y, tmp);
    const s = Math.sin(th), c = Math.cos(th);
    let x, z;
    if (c >= 0) {
      const e = lerp(0.8, 0.92, ss(0.02, 0.12, y));
      x = rx * spow(s, e); z = zm + (zf - zm) * spow(c, e * 0.95);
      const ny = y + 0.068;
      z += Math.exp(-(x * x) / 0.00012) * (ny > 0 ? gauss(ny, 0.02) : gauss(ny, 0.008)) * 0.010 * nose;
      z += 0.003 * gauss(y + 0.104, 0.018) * gauss(x, 0.03);
    } else { x = rx * s; z = zm + (zm - zb) * c; }
    return [HC[0] + x, HC[1] + y, HC[2] + z];
  };
  return { at };
}

export function buildHead(b, L) {
  const H = makeHeadShape(L);
  const skin = L.skin;
  b.grid(b.seg(48, 28), b.seg(32, 20), (u, v, o) => {
    const a = (u - 0.5) * 2;
    const th = Math.PI * (a * 0.68 + 0.32 * a * a * a);
    const y = lerp(-0.150, 0.160, 0.5 - 0.5 * Math.cos(v * Math.PI));
    o.p = H.at(y, th);
    const l = sub(o.p, HC);
    o.n = norm([l[0] * 1.0, l[1] * 0.5 + 0.03, l[2] * 1.1 + 0.04]);
    o.nb = 0.9 * ss(-0.02, 0.06, l[2]) * ss(-0.15, -0.11, l[1]);
    o.ao = lerp(0.7, 1, ss(-0.02, 0.05, l[2] + (l[1] + 0.1) * 1.5));
    o.u = l[0]; o.v = l[1]; o.g = l[2];
  }, { c: skin, k: K.face, w: B.head, wrap: true, in: [0, HC[1], 0] });

  const ec = [0.127, HC[1] - 0.048, HC[2] - 0.012];
  b.grid(b.seg(12, 8), 6, (u, v, o) => {
    const a = u * TAU, ang = v * Math.PI, rr = Math.sin(ang);
    const ex = 0.013 * Math.cos(ang) - 0.007 * gauss(ang - 0.5, 0.5);
    const ey = rr * Math.sin(a) * 0.030, ez = rr * Math.cos(a) * 0.019 * (1 - 0.25 * ss(0, -0.03, ey));
    o.p = [ec[0] + ex - ez * 0.5, ec[1] + ey, ec[2] + ez];
    o.c = mixc(skin, tint(skin, [0.85, 0.6, 0.55]), gauss(ang - 0.3, 0.6) * 0.8);
  }, { c: skin, k: K.skin, w: B.head, wrap: true, in: ec, mirror: {} });
  return H;
}
