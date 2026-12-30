import { clamp, lerp, smooth } from '../../../../core.js';
import { toon, QUALITY } from '../../../shared.js';
import { tube, canopy, surface, V, TAU, dirA, lin, mixc, mulc } from '../../wild/kit.js';
import { TILE, ACACIA, TROPIC } from './atlas.js';
import { seg } from './common.js';

const qk = clamp(QUALITY.k, 0.5, 1.25);

// ---------- acacia ----------
/**
 * Flat-topped umbrella of foliage centred at `c`. The crown is a shallow dome over a nearly
 * level underside, built from overlapping pads.
 */
function umbrella(L, R, c, r, { th = r * 0.2, pal = 1, pal2 = pal, sway = () => 0.1, size = 1.6, lod = 0, sx = 1, sz = 1, rot = 0, droop = 0.07 } = {}) {
  const cs = Math.cos(rot), sn = Math.sin(rot), ph = R() * 6;
  const edge = (a) => 1 + 0.12 * Math.sin(a * 3 + ph) + 0.07 * Math.sin(a * 5 + ph * 2);
  const P = (a, d, y) => { const lx = Math.cos(a) * d * r * sx * edge(a), lz = Math.sin(a) * d * r * sz * edge(a); return V(c.x + lx * cs + lz * sn, c.y + y, c.z - lx * sn + lz * cs); };
  const topAt = (d) => th * (1 - 0.8 * d * d) - r * droop * d * d * d;
  const botAt = (d) => -th * 0.35 * (1 - d * d) - r * droop * d * d * d;
  const pick = (a, d) => (Math.sin(a * 2 + ph * 3) * 0.8 + d > 1.15 ? pal2 : pal);
  // an inner lens keeps the crown solid from every angle
  const nu = [14, 10, 8][lod], nv = [4, 3, 2][lod], base = L.count;
  for (let j = 0; j <= nv; j++) {
    const v = j / nv, d = Math.sin(v * Math.PI) * 0.86, up = v < 0.5;
    for (let i = 0; i <= nu; i++) {
      const a = ((i % nu) / nu) * TAU, y = lerp(botAt(d) + th * 0.1, topAt(d) - th * 0.15, 0.5 + 0.5 * Math.cos(v * Math.PI));
      const p = P(a, Math.max(d, 0.02), y), nn = p.clone().sub(c).setY(0).normalize().multiplyScalar(d).setY(up ? 1 : -0.5).normalize();
      L.pal = pick(a, d);
      L.sv(p, nn, sway(p), 0, up ? 0.9 : 0.6, up ? 0.0 : -0.15);
    }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = base + j * (nu + 1) + i; L.quad(k, k + 1, k + nu + 2, k + nu + 1); }
  const cs0 = Math.min(size * [1, 1.45, 2.1][lod] / Math.sqrt(qk), r * 0.9);
  const area = Math.PI * r * r * sx * sz;
  const n = Math.max(lod > 1 ? 7 : 12, Math.round((area / (cs0 * cs0 * 1.8)) * [3.2, 2.8, 2.4][lod]));
  for (let i = 0; i < n; i++) {
    const d = Math.sqrt((i + 0.5) / n), a = i * 2.4 + ph;
    const layer = d > 0.8 ? 1 : i % 4 === 3 ? 2 : 0; // top, rim, underside
    const y = layer === 0 ? topAt(d) : layer === 1 ? lerp(botAt(d), topAt(d), 0.3 + R() * 0.6) : botAt(d);
    const p = P(a, d * 0.97, y + (R() - 0.5) * th * 0.3);
    const nn = p.clone().sub(c).setY(0).normalize().multiplyScalar(0.2 + d * 0.8).setY([1.1, 0.5, -0.4][layer]).normalize();
    L.pal = pick(a, d);
    const tile = lod > 1 ? TILE.acaciaFar : layer === 2 || (layer === 1 && R() < 0.4) ? TILE.acaciaDense : TILE.acacia;
    L.card(p, nn, cs0 * (0.75 + R() * 0.4), (R() - 0.5) * 0.4, tile, { ph: R(), sw: sway(p) + 0.03, ao: [1, 0.92, 0.62][layer], bias: [0.08, 0.02, -0.12][layer] + (R() - 0.5) * 0.1, bend: 0.4, aspect: 1.9, flip: R() < 0.5 });
  }
  if (!lod) for (let i = 0; i < n * 0.3; i++) {
    const a = R() * TAU, p = P(a, 1.0 + R() * 0.1, lerp(botAt(1), topAt(1), R())), nn = p.clone().sub(c).setY(r * 0.6).normalize();
    L.pal = pick(a, 1);
    L.card(p, nn, cs0 * 0.8, (R() - 0.5) * 1.2, TILE.acaciaSprig, { ph: R(), sw: sway(p) + 0.08, ao: 1, bias: 0.05, bend: 0.4, aspect: 1.5 });
  }
}

const ACACIA_BARK = lin(0x6e5446);
/** Umbrella thorn: a leaning trunk that forks low into a vase of limbs under one flat crown. */
export function acacia(W, L, R, x, y, z, { H = 8, r = 5.5, pal = 1, pal2 = 2, lod = 0, lean = V(), limbs = 4, tier = true, col = ACACIA_BARK, size = 1.5 } = {}) {
  const o = V(x, y, z), th = H * 0.042, fy = H * (0.3 + R() * 0.1);
  const crown = o.clone().add(lean).add(V(0, H * 0.86, 0));
  const sway = (p) => 0.12 * clamp((p.y - y) / H, 0, 1.2) ** 2 + 0.012 * Math.hypot(p.x - crown.x, p.z - crown.z);
  const attr = (t, p) => [sway(p), lerp(1, 0.6, smooth(fy, H * 0.8, p.y - y)) * lerp(0.75, 1, smooth(0, 1, p.y - y)), 0, 0];
  const sg = [6, 3, 2][lod], sd = [7, 5, 3][lod];
  const wig = dirA(R() * TAU).multiplyScalar(H * 0.04);
  const fork = o.clone().addScaledVector(lean, 0.4).add(V(0, fy, 0));
  tube(W, [o.clone().add(V(0, -1, 0)), o.clone().add(V(0, 0.4, 0)), o.clone().lerp(fork, 0.55).add(wig), fork, fork.clone().add(V(0, th * 1.5, 0))],
    (t) => th * (1 + 0.6 * smooth(0.45, 0.1, t)) * lerp(1, 0.7, smooth(0.7, 1, t)), { seg: sg, sides: sd, col, attr, seed: R() });
  const a0 = R() * TAU, nl = lod > 1 ? 3 : limbs;
  for (let i = 0; i < nl; i++) {
    const a = a0 + (i / nl) * TAU + (R() - 0.5) * 0.6, d = dirA(a);
    const end = crown.clone().addScaledVector(d, r * (0.45 + R() * 0.25)).add(V(0, -r * 0.04, 0));
    const st = fork.clone().add(V(0, -th, 0)), m1 = st.clone().lerp(end, 0.4).add(V(0, H * 0.06, 0)), m2 = st.clone().lerp(end, 0.75).add(V(0, -H * 0.01, 0));
    tube(W, [st, m1, m2, end], (t) => th * lerp(0.68, 0.18, t), { seg: sg, sides: Math.max(3, sd - 2), col, attr, seed: R() });
    if (lod < 2) for (const s of [-1, 1]) {
      const e2 = crown.clone().addScaledVector(dirA(a + s * 0.6), r * (0.7 + R() * 0.15)).add(V(0, -r * 0.1, 0));
      tube(W, [m1, m1.clone().lerp(e2, 0.5).add(V(0, H * 0.03, 0)), e2], (t) => th * lerp(0.32, 0.1, t), { seg: lod ? 2 : 4, sides: lod ? 3 : 4, col, attr });
      if (!lod) { const e3 = crown.clone().addScaledVector(dirA(a + s * 0.25), r * 0.85).add(V(0, -r * 0.12, 0)); tube(W, [m2, m2.clone().lerp(e3, 0.5), e3], (t) => th * lerp(0.2, 0.07, t), { seg: 2, sides: 3, col, attr }); }
    }
  }
  umbrella(L, R, crown, r, { pal, pal2, sway, size, lod, sx: 1.1, sz: 0.9, rot: a0 });
  if (tier && lod < 2) {
    const d = dirA(a0 + 1), st = o.clone().lerp(fork, 0.85), end = st.clone().addScaledVector(d, r * 0.85).add(V(0, H * 0.25, 0));
    tube(W, [st, st.clone().lerp(end, 0.5).add(V(0, -H * 0.03, 0)), end], (t) => th * lerp(0.45, 0.14, t), { seg: sg - 1 || 1, sides: Math.max(3, sd - 3), col, attr });
    umbrella(L, R, end, r * 0.42, { pal: pal2, pal2: pal, sway, size: size * 0.8, lod, th: r * 0.12 });
  }
  return crown;
}

/** The landmark: an ancient acacia whose great limbs carry several tiers of canopy. */
export function elderAcacia(W, L, R, x, y, z, right, s = 1) {
  const o = V(x, y, z), fwd = V(-right.z, 0, right.x), col = lin(0x7a5c4c);
  const P = (a, h, d = 0) => o.clone().addScaledVector(right, a * s).addScaledVector(fwd, d * s).add(V(0, h * s, 0));
  const sway = (p) => 0.16 * clamp((p.y - y) / (14 * s), 0, 1.2) ** 2 + 0.008 * Math.hypot(p.x - x, p.z - z);
  const attr = (t, p, n, m = 1) => [sway(p), lerp(1, 0.62, smooth(6, 12, (p.y - y) / s)) * clamp(0.95 + (m - 1), 0.8, 1.05), 0, 0];
  const opt = (sg, sd) => ({ seg: seg(sg, 3), sides: seg(sd, 4), col, attr, seed: R(), uvScale: 0.8, shape: (t, a) => 1 + 0.1 * Math.sin(a * 5 + t * 6) });
  const fork = P(0.6, 4.6);
  tube(W, [P(0, -2.5), P(0, 0.5), P(-0.3, 2.2, 0.3), P(0.3, 3.6), fork, P(0.8, 5.8)], (t) => s * (1.15 + 1.0 * smooth(0.5, 0.15, t)) * lerp(1, 0.65, smooth(0.7, 1, t)), { ...opt(16, 18), twist: 1.5 });
  for (let i = 0; i < 7; i++) {
    const d = dirA((i / 7) * TAU + R() * 0.5), at = (k, h) => o.clone().addScaledVector(d, k * s).add(V(0, h * s, 0));
    tube(W, [at(0.8, 1.6), at(1.9, 0.4), at(3.2, -0.1), at(4.6, -1)], (t) => s * lerp(0.6, 0.15, t), opt(8, 7));
  }
  // [right, height, depth, crown radius]
  const tiers = [[1.0, 11.6, 0, 11], [-8.5, 10.4, 2, 7.5], [10, 10.6, -1.5, 7.8], [-2, 11, -6.5, 7], [4, 10.8, 6, 6.5], [-14, 7.6, 3, 4.6], [15.5, 8.2, 2, 4.2]];
  tiers.forEach(([a, h, d, r], i) => {
    const low = i > 4, st = low ? P(0.3, 3.2) : fork.clone().add(V(0, (i ? -0.4 : 0.4) * s, 0)), end = P(a, h, d);
    const m1 = st.clone().lerp(end, 0.35).add(V(0, (low ? -0.2 : 0.9) * s, 0)), m2 = st.clone().lerp(end, 0.7).add(V(0, -0.2 * s, 0));
    const th = s * (i === 0 ? 0.85 : low ? 0.45 : 0.7);
    const cv = tube(W, [st, m1, m2, end], (t) => th * lerp(1, 0.25, t), opt(10, 9));
    const nb = low ? 3 : 5;
    for (let k = 0; k < nb; k++) {
      const an = (k / nb) * TAU + i, from = cv.getPointAt(0.5 + (k % 3) * 0.12), e2 = end.clone().addScaledVector(dirA(an), r * s * 0.8).add(V(0, -r * s * 0.05, 0));
      const mid = from.clone().lerp(e2, 0.5).add(V(0, 0.5 * s, 0));
      tube(W, [from, mid, e2], (t) => th * lerp(0.4, 0.1, t), { seg: 5, sides: 5, col, attr });
      if (!QUALITY.low) for (const sg of [-1, 1]) {
        const e3 = end.clone().addScaledVector(dirA(an + sg * 0.4), r * s * 0.95).add(V(0, -r * s * 0.08, 0));
        tube(W, [mid, mid.clone().lerp(e3, 0.5), e3], (t) => th * lerp(0.18, 0.06, t), { seg: 2, sides: 3, col, attr });
      }
    }
    umbrella(L, R, end, r * s, { th: r * s * (low ? 0.24 : 0.2), pal: i % 2 ? 2 : 1, pal2: i % 3 === 1 ? 3 : i % 2 ? 1 : 2, sway, size: 1.7 * s, droop: 0.06 });
  });
  return { top: P(1, 13.5) };
}

/** Baobab: a swollen bottle trunk under a crown of stubby, root-like limbs. */
export function baobab(W, L, R, x, y, z, { H = 12, r = 2.2, pal = 3, lod = 0 } = {}) {
  const col = lin(0x9c8478), o = V(x, y, z), top = H * 0.62, ph = R() * 6;
  const sway = (p) => 0.06 * clamp((p.y - y - top) / (H - top), 0, 1);
  const attr = (t, p) => [sway(p), lerp(0.8, 1, smooth(0, 2, p.y - y)), 0, 0];
  const prof = (t) => r * (1.25 - 0.25 * smooth(0, 0.15, t) + 0.12 * Math.sin(t * 3.1) - 0.5 * smooth(0.55, 1, t));
  const axis = (t) => o.clone().add(V(Math.sin(t * 2 + ph) * r * 0.12, lerp(-1.5, top, t), 0));
  surface(W, lod ? 8 : seg(18, 12), lod ? 5 : seg(12, 8), (u, v) => {
    const a = u * TAU, k = prof(v) * (1 + 0.06 * Math.sin(a * 7 + ph + v * 2) + 0.12 * smooth(0.2, 0, v) * Math.sin(a * 5 + ph));
    return axis(v).add(V(Math.cos(a) * k, 0, Math.sin(a) * k));
  }, (p, n, u, v) => [mulc(col, 0.92 + 0.12 * Math.sin(u * TAU * 7 + ph)), attr(v, p), [u * 6, (v * top) / 4]], { wrap: true, inside: (u, v) => axis(v) });
  const head = axis(1), lobes = [], nl = lod ? 5 : 8;
  for (let i = 0; i < nl; i++) {
    const a = (i / nl) * TAU + R() * 0.5, d = dirA(a), reach = r * (1.8 + R() * 1.1), rise = (H - top) * (0.45 + R() * 0.5);
    const st = head.clone().addScaledVector(d, r * 0.3).add(V(0, -r * 0.4, 0)), m = st.clone().addScaledVector(d, reach * 0.5).add(V(0, rise * 0.65, 0)), e = st.clone().addScaledVector(d, reach).add(V(0, rise, 0));
    tube(W, [st, m, e], (t) => r * lerp(0.36, 0.08, t), { seg: lod ? 3 : 7, sides: lod ? 4 : 8, col, attr, seed: R() });
    lobes.push({ c: e.clone().add(V(0, 0.4, 0)), r: V(r * 0.95, r * 0.5, r * 0.95), pal });
    if (!lod) for (const sg of [-1, 1]) {
      const e2 = m.clone().addScaledVector(dirA(a + sg * 0.7), reach * 0.5).add(V(0, rise * 0.55, 0));
      tube(W, [m, m.clone().lerp(e2, 0.5).add(V(0, 0.3, 0)), e2], (t) => r * lerp(0.14, 0.04, t), { seg: 3, sides: 5, col, attr });
      lobes.push({ c: e2.clone().add(V(0, 0.3, 0)), r: V(r * 0.7, r * 0.4, r * 0.7), pal: sg > 0 ? pal : 1 });
    }
  }
  canopy(L, lobes, R, { size: r * (lod ? 1.1 : 0.8), density: 0.8, sway, kind: ACACIA, far: lod > 0, minY: -0.5 });
}

/** Rounded thorn scrub. */
export function scrub(L, R, x, y, z, s = 1, pal = 1, { kind = ACACIA, lod = 0, pal2 = pal } = {}) {
  const lobes = [{ c: V(x, y + 0.65 * s, z), r: V(1.0 * s, 0.75 * s, 1.0 * s), pal }];
  for (let i = 0; i < 3; i++) { const d = dirA(i * 2.1 + R()).multiplyScalar(0.75 * s); lobes.push({ c: V(x + d.x, y + 0.42 * s, z + d.z), r: V(0.68 * s, 0.52 * s, 0.68 * s), pal: i ? pal : pal2 }); }
  canopy(L, lobes, R, { size: (lod ? 1.2 : 0.85) * s, density: 1, sway: () => 0.05, global: 0.55, minY: -0.4, sprigs: !lod, kind, far: lod > 1 });
}

// ---------- palms ----------
// Matches the steady part of the shared leaf wind so trunks and crowns move together.
const WIND_GLSL = `vec3 wildsWind(vec3 w, float sw){
  float g = hdGust(w.xz); vec2 d = uWind.xy; float ws = min(uWind.z, 1.5); float t = uTime;
  float osc = sin(t*1.3 + w.x*.2)*.5 + sin(t*2.1 + w.z*.15)*.25;
  vec2 off = d*(.25*ws + g*1.1 + osc*(.25*ws+.5*g)) + vec2(-d.y,d.x)*sin(t*.9+w.x*.5)*.2*ws;
  return vec3(off.x, -g*.15, off.y)*sw; }`;

/** Ringed palm bark. aW.w > 0.5 marks plain surfaces such as coconuts. */
export function palmBark() {
  return toon({
    vertexColors: true, key: 'wilds-palmbark', ramp: -0.05, soft: 0.28, rim: 0.16, shade: 0xdcd8f4, amb: 1.2,
    vhead: WIND_GLSL + 'attribute vec4 aW; varying vec4 vW; varying vec2 vUv2;',
    vert: `vW=aW; vUv2=uv; transformed += wildsWind(position, aW.x);`,
    fhead: 'varying vec4 vW; varying vec2 vUv2;',
    frag: `float ring = fract(vUv2.y*7. + texture2D(uNoise, vUv2*.5).r*.5);
      float n = texture2D(uNoise, vec2(vUv2.x*2., vUv2.y*.6)).a;
      float k = mix(.72, 1.08, smoothstep(.0,.35,ring))*(1.-.12*smoothstep(.85,1.,ring))*(.9+.2*n);
      diffuseColor.rgb *= mix(k, 1., step(.5,vW.w))*mix(.55,1.,vW.y);`,
  });
}
/** One arching frond of two folded halves. */
function frond(L, base, a, len, lift, droop, { w = 0.26, n = 7, sw0 = 0.1, sw1 = 0.5, ph = 0, bias = 0, ao = 0.6, far = false, roll = 0, fold = 0.45 } = {}) {
  const d = dirA(a), side0 = dirA(a + Math.PI / 2), pts = [base.clone()];
  for (let k = 1; k <= n; k++) { const el = lift - ((k - 0.5) / n) * droop; pts.push(pts[k - 1].clone().addScaledVector(d, (Math.cos(el) * len) / n).add(V(0, (Math.sin(el) * len) / n, 0))); }
  for (const e of [-1, 1]) {
    const rows = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, T = pts[Math.min(n, k + 1)].clone().sub(pts[Math.max(0, k - 1)]).normalize();
      const side = side0.clone().applyAxisAngle(T, roll * t), up = side.clone().cross(T).normalize(); if (up.y < 0) up.negate();
      const wd = len * w * (0.25 + 0.75 * Math.sin(Math.PI * clamp(0.08 + t * 0.95, 0, 1)) ** 0.7) * (t > 0.99 ? 0.3 : 1);
      const half = side.multiplyScalar(e * wd).addScaledVector(up, -wd * fold).multiplyScalar(0.5);
      const nn = d.clone().multiplyScalar(0.35 + t * 0.5).addScaledVector(side0, e * 0.25).setY(1).normalize();
      rows.push({ c: pts[k].clone().add(half), s: half, n: nn, t, sw: lerp(sw0, sw1, t * t * 0.6 + t * 0.4), ao: lerp(ao, 1, Math.min(1, t * 1.6)), bias: bias + t * 0.15 - 0.05 + (e > 0 ? 0.03 : -0.03) });
    }
    L.strip(rows, far ? TILE.frondFar : TILE.frond, ph);
  }
  return pts;
}

function nut(W, p, r, col, sw) {
  surface(W, 6, 3, (u, v) => { const a = u * TAU, e = lerp(-1.5, 1.5, v); return V(p.x + Math.cos(a) * Math.cos(e) * r, p.y + Math.sin(e) * r * 1.1, p.z + Math.sin(a) * Math.cos(e) * r); },
    (q, n) => [col, [sw, 0.7 + 0.3 * (n.y * 0.5 + 0.5), 0, 1]], { wrap: true, inside: p });
}

/** Coconut palm curving out along `dir`. */
export function palm(W, L, R, x, y, z, { H = 8, lean = 0.3, dir = R() * TAU, pal = 1, pal2 = 2, lod = 0, fronds = 16, len = H * 0.48 } = {}) {
  const o = V(x, y, z), d = dirA(dir), sd = dirA(dir + 1.57), wig = (R() - 0.5) * H * 0.08;
  const axis = (t) => o.clone().addScaledVector(d, lean * H * (1 - (1 - t) ** 1.8)).addScaledVector(sd, Math.sin(t * 3.1) * wig).add(V(0, lerp(-0.8, H, t), 0));
  const sw = (t) => 0.22 * t * t * (H / 8);
  const r0 = 0.16 + H * 0.016, col = lin(0xa48a70);
  tube(W, [0, 0.2, 0.45, 0.7, 1].map(axis), (t) => r0 * lerp(1.15, 0.68, t) * (1 + 0.7 * smooth(0.2, 0.05, t)) * (1 + 0.25 * smooth(0.93, 1, t)),
    { seg: lod ? 5 : seg(10, 7), sides: lod ? 5 : seg(8, 6), col, attr: (t) => [sw(t), lerp(0.75, 1, smooth(0.05, 0.3, t)) * lerp(1, 0.7, smooth(0.85, 1, t)), 0, 0], seed: R() });
  const top = axis(1), s0 = sw(1);
  if (!lod) {
    nut(W, top.clone().add(V(0, 0.05, 0)), r0 * 1.35, lin(0x7a6a40), s0);
    for (let i = 0; i < 4; i++) nut(W, top.clone().addScaledVector(dirA(i * 1.3 + dir), r0 * 1.25).add(V(0, -r0 * (0.9 + (i % 2) * 0.7), 0)), r0 * 0.72, lin(i % 2 ? 0x8a8a3a : 0x7a5a34), s0);
  }
  const nf = lod ? 10 : Math.round(fronds * clamp(0.5 + 0.5 * QUALITY.k, 0.7, 1.1)), a0 = R() * TAU;
  for (let i = 0; i < nf; i++) {
    const tier = i % 3, a = a0 + (i / nf) * TAU + (R() - 0.5) * 0.3;
    const lift = [1.1, 0.7, 0.35][tier] + (R() - 0.5) * 0.25, droop = [1.5, 1.8, 1.7][tier] + R() * 0.3;
    L.pal = tier === 0 ? pal2 : pal;
    frond(L, top, a, len * (0.85 + R() * 0.25) * (tier === 0 ? 0.85 : 1), lift, droop, { n: lod ? 4 : seg(8, 5), sw0: s0, sw1: s0 + 0.45, ph: R(), bias: [0.1, 0.02, -0.08][tier], far: lod > 0, roll: (R() - 0.5) * 0.8, w: lod ? 0.34 : 0.3 });
  }
  if (!lod) for (let i = 0; i < 2; i++) { L.pal = 4; frond(L, top.clone().add(V(0, -0.2, 0)), a0 + i * 2.7 + 1, len * 0.6, -0.7, 0.6, { n: 4, w: 0.2, sw0: s0, sw1: s0 + 0.2, ph: R(), bias: -0.05 }); }
  return top;
}

// ---------- small plants ----------
/** A tapered blade from `o` arching along `d`. */
function blade(L, o, d, h, reach, w, c0, c1, { n = 3, sw = 0.12, ph = 0, arch = 0.3, bias = 0.1 } = {}) {
  const sd = V(-d.z, 0, d.x).normalize(), nn = d.clone().multiplyScalar(0.5).setY(1).normalize();
  let prev = -1;
  for (let k = 0; k <= n; k++) {
    const t = k / n, p = o.clone().addScaledVector(d, reach * t * t).add(V(0, h * (t - arch * t * t * t), 0)), ww = w * (1 - t * 0.92);
    L.col = mixc(c0, c1, t);
    const i0 = L.sv(p.clone().addScaledVector(sd, -ww), nn, sw * t * t, ph, 0.55 + 0.45 * t, bias);
    L.sv(p.addScaledVector(sd, ww), nn, sw * t * t, ph, 0.55 + 0.45 * t, bias);
    if (prev >= 0) L.quad(prev, prev + 1, i0 + 1, i0); prev = i0;
  }
  return o.clone().addScaledVector(d, reach).add(V(0, h * (1 - arch), 0));
}
/** Crossed upright cards. */
function cross(L, o, w, h, tile, { a = 0, n = 2, sw = 0.15, ph = 0, ao = 0.6, bias = 0.05 } = {}) {
  for (let i = 0; i < n; i++) {
    const s = dirA(a + (i / n) * Math.PI).multiplyScalar(w / 2), nn = dirA(a + (i / n) * Math.PI + 1.57).multiplyScalar(0.3).setY(1).normalize();
    L.strip([0, 0.5, 1].map((t) => ({ c: o.clone().add(V(0, h * t, 0)), s, n: nn, t, sw: sw * t * t, ao: lerp(ao, 1, t), bias: bias + t * 0.1 - 0.05 })), tile, ph);
  }
}

/** Clump of seeding grass. */
export function tussock(L, R, x, y, z, s = 1, { c0 = 0x8a6a30, c1 = 0xd8b45a, head = 0xf0dca8, heads = 4 } = {}) {
  L.pal = 0; const o = V(x, y - 0.08, z), a = lin(c0), b = lin(c1), ph = R();
  L.col = mixc(a, b, 0.6); cross(L, o, 1.5 * s, 1.15 * s, TILE.tussock, { a: R() * 3, sw: 0.16 * s, ph });
  for (let i = 0; i < heads; i++) {
    const d = dirA(R() * TAU), h = (1.1 + R() * 0.5) * s, tip = blade(L, o, d, h, 0.4 * s, 0.018, a, b, { n: 2, sw: 0.22, ph, arch: 0 });
    L.col = lin(head);
    const ax = dirA(R() * 3).multiplyScalar(0.2 * s), nn = d.clone().setY(1.5).normalize();
    L.strip([0, 1].map((t) => ({ c: tip.clone().addScaledVector(d, t * 0.15 * s).add(V(0, (t - 0.15) * 0.55 * s, 0)), s: ax, n: nn, t, sw: 0.22 + t * 0.08, ao: 1, bias: 0.1 })), TILE.plume, ph);
  }
}

/** Papyrus stand with starburst heads. */
export function papyrus(L, R, x, y, z, s = 1, n = 7) {
  L.pal = 0; const o = V(x, y - 0.2, z), g0 = lin(0x3e6a30), g1 = lin(0x7a9a3c), ph = R();
  for (let i = 0; i < n; i++) {
    const d = dirA(i * 2.4 + R()), h = (1.5 + R() * 1.1) * s, base = o.clone().addScaledVector(d, 0.15 * s * R());
    const tip = blade(L, base, d, h, (0.3 + R() * 0.5) * s, 0.035 * s, g0, g1, { n: 3, sw: 0.18, ph, arch: 0 });
    L.col = lin(i % 3 ? 0x8aa844 : 0xa8b04a);
    const sz = (0.75 + R() * 0.3) * s;
    L.card(tip.clone().add(V(0, sz * 0.08, 0)), d.clone().multiplyScalar(0.5).setY(1).normalize(), sz, (R() - 0.5) * 0.5, TILE.papyrus, { ph, sw: 0.2, ao: 1, bias: 0.1, bend: 0.5 });
  }
  L.col = g1; cross(L, o, 1.3 * s, 1.0 * s, TILE.tussock, { a: R() * 3, ph, sw: 0.1 });
}

/** Aloe rosette with a torch of flowers. */
export function aloe(L, R, x, y, z, s = 1, flower = 0xf06a2a) {
  L.pal = 0; const o = V(x, y, z), c0 = lin(0x4e7a5a), c1 = lin(0x9ab07a);
  for (let i = 0; i < 13; i++) {
    const k = i / 13, d = dirA(i * 2.4);
    blade(L, o.clone().add(V(0, 0.05, 0)), d, (0.55 + k * 0.5) * s, (0.75 - k * 0.45) * s, 0.1 * s, c0, c1, { n: 3, sw: 0.01, arch: 0.25 - k * 0.2 });
  }
  for (let i = 0; i < 2; i++) {
    const d = dirA(R() * TAU), tip = blade(L, o, d, (1.3 + R() * 0.4) * s, 0.25 * s, 0.025, c0, lin(0x8a7a4a), { n: 2, sw: 0.06, arch: 0 });
    const fc = lin(flower);
    for (let k = 0; k < 6; k++) {
      const t = k / 6; L.col = mixc(fc, lin(0xf8c040), t * 0.8);
      L.card(tip.clone().add(V(0, t * 0.4 * s, 0)), V(0, 1, 0), (0.26 - t * 0.14) * s, R() * 6, TILE.bloom, { sw: 0.06, ao: 1, bias: 0.15, bend: 0.6 });
    }
  }
}

/** Broad-leaved tropical plant. */
export function banana(L, R, x, y, z, s = 1, pal = 3, n = 7) {
  L.pal = pal; const o = V(x, y, z);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R() * 0.4, d = dirA(a), sd = dirA(a + 1.57), len = s * (1.3 + R() * 0.6), lift = 1.35 - (i % 3) * 0.2, p = o.clone(), rows = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4, el = lift - t * 1.5;
      rows.push({ c: p.clone(), s: sd.clone().multiplyScalar(len * 0.24), n: d.clone().multiplyScalar(0.6).setY(1).normalize(), t, sw: t * 0.12, ao: lerp(0.5, 1, t), bias: t * 0.15 - 0.05 });
      p.addScaledVector(d, (Math.cos(el) * len) / 4); p.y += (Math.sin(el) * len) / 4;
    }
    L.strip(rows, TILE.banana, R());
  }
}

/** Young palm or fern rosette on the ground. */
export function rosette(L, R, x, y, z, s = 1, pal = 1, n = 7) {
  L.pal = pal; const o = V(x, y, z);
  for (let i = 0; i < n; i++) frond(L, o, i * 2.4 + R() * 0.4, s * (1.1 + R() * 0.5), 1.0 + R() * 0.4, 1.4, { n: 4, w: 0.28, sw0: 0, sw1: 0.12, ph: R(), ao: 0.5, far: true });
}

/** Flowering shrub. */
export function flowering(L, R, x, y, z, s, pal, hex, n = 9) {
  scrub(L, R, x, y, z, s, pal, { kind: TROPIC });
  L.pal = 0; L.col = lin(hex);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R(), e = 0.1 + R() * 1.1, d = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    L.card(V(x + d.x * 1.2 * s, y + (0.55 + d.y * 0.85) * s, z + d.z * 1.2 * s), d, 0.42 * s, R() * 6, TILE.bloom, { ph: R(), sw: 0.06, ao: 1, bias: 0.15, bend: 0.3 });
  }
}

/** Low, spreading cap of greenery over a rock top. */
export function cap(L, R, c, r, pal = 3, pal2 = 1, lod = 1) {
  const lobes = [{ c: c.clone().add(V(0, r * 0.05, 0)), r: V(r, r * 0.32, r), pal }];
  for (let i = 0; i < 4; i++) { const d = dirA(i * 1.6 + R()).multiplyScalar(r * 0.6); lobes.push({ c: c.clone().add(d).add(V(0, -r * 0.05, 0)), r: V(r * 0.55, r * 0.28, r * 0.55), pal: i % 2 ? pal2 : pal }); }
  canopy(L, lobes, R, { size: Math.max(0.9, r * (lod > 1 ? 0.6 : 0.5)), density: 1.1, sway: () => 0.05, global: 0.5, minY: -0.3, sprigs: false, kind: TROPIC, far: lod > 1, aoMin: 0.5 });
}
