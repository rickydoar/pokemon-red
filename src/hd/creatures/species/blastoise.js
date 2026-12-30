// Blastoise. Bake with: node tools/bake/blastoise.mjs blastoise
import { cannonJets, turtle, Model, makeShell, shellGLSL, eyeGLSL, v3, f5, ell, smin, smax, ss, mix, clamp, cone, ellipsoid, cyl, tube, sweep, claw, lathe,
  merge, grid, cast, add, sub, dot, cross, norm, lerp3, madd, frame, chainW, onSurf, normalAt, track, E, env, ring } from '../families/blastoise.js';

const { sin, cos, PI, abs, max, min, atan2, hypot, pow, sqrt, exp } = Math;

// ---------------------------------------------------------------- layout
const HC = [0, 0.8, 0.15];
const SC = [0, 0.43, -0.04], TILT = -0.38;
const SA = 0.3, SB = 0.32;
const SH = [0.225, 0.56, 0.11], AD = norm([0.7, -0.55, 0.45]), AL = 0.26;
const AB = norm(add([-0.35, 0.45, 1], AD, -dot([-0.35, 0.45, 1], AD)));
const HIP = [0.17, 0.24, 0.0], KNEE = [0.22, 0.145, 0.065], ANK = [0.228, 0.065, 0.04];
const TB = [0, 0.135, -0.15];

const angD = (a, b) => atan2(sin(a - b), cos(a - b));
const bump = (a, c, w) => exp(-((angD(a, c) / w) ** 2));
const shoulders = (ang) => bump(ang, 0.6, 0.5) + bump(ang, PI - 0.6, 0.5);
const notch = (ang) => ss(0.3, 0.14, min(abs(angD(ang, 0.84)), abs(angD(ang, PI - 0.84))));
const arch = (ang) => bump(ang, -PI / 2, 0.4);
const SHELL = makeShell({
  c: SC, a: SA, b: SB, back: 0.28, front: 0.21, tilt: TILT, rimR: 0.032, egg: -0.03, swell: [0.1, 0.07], swellD: 0.1, uvk: 0.27, relief: 0.01, reliefW: 0.09, rimSq: 0.85,
  rimZ: (x, y) => { const u = x / SA, v = y / SB; return 0.07 * u * u - 0.02 * v; },
  shape: (ang) => 1 - 0.25 * arch(ang) + 0.03 * shoulders(ang),
  scutes: [[0, -0.01], [0, 0.31], [0, -0.33], [0.27, 0.16], [-0.27, 0.16], [0.27, -0.17], [-0.27, -0.17]],
});
const S = SHELL;

// Cannon housings: the upper side scutes rise into angular hoods around the barrels.
const GUN0 = [0.22, 0.67, -0.045], GD = norm([0.5, 0.42, 1]), GL = 0.285, GR = 0.057;
const [GU, GVi] = frame(GD, [0, 1, 0]), GO = GVi.map((v) => -v); // up, outward
const gL = (x, y, z) => { x -= GUN0[0]; y -= GUN0[1]; z -= GUN0[2]; return [x * GU[0] + y * GU[1] + z * GU[2], x * GO[0] + y * GO[1] + z * GO[2], x * GD[0] + y * GD[1] + z * GD[2]]; };
const HOLE_R = GR * 1.3;
// Point on the dome under a shell uv.
const domePt = (u, v) => {
  const th = hypot(u, v) / S.uvk, m = hypot(u, v) || 1, d = norm([(u / m) * sin(th) * SA, (v / m) * sin(th) * SB, -cos(th) * (S.back + 0.06)]);
  return cast((x, y, z) => S.dome(x, y, z, false), add([0, 0, 0.06], d, 0.8), d.map((k) => -k));
};
const toG = (p) => gL(...S.toW(...p));
// A plane through two points on a scute edge, leaning inward so the hood slopes down to that edge.
const CELL = S.scutes[3];
function edgeCut(i, t0, t1, lean) {
  const [px, py] = S.scutes[i], mx = (px + CELL[0]) / 2, my = (py + CELL[1]) / 2, l = hypot(px - CELL[0], py - CELL[1]);
  const nx = (px - CELL[0]) / l, ny = (py - CELL[1]) / l;
  const A = domePt(mx - ny * t0, my + nx * t0), B = domePt(mx - ny * t1, my + nx * t1), M = lerp3(A, B, 0.5);
  const up = normalAt((x, y, z) => S.dome(x, y, z, false), M, 0.005), C = domePt(CELL[0], CELL[1]);
  let n = norm(cross(sub(B, A), up)); if (dot(n, sub(C, M)) > 0) n = n.map((k) => -k);
  n = norm(add(n, up, lean));
  const a = toG(M), g = norm(sub(toG(add(M, n)), a));
  return [...g, dot(g, a) - 0.004];
}
// [up, out, along, offset]
const FACETS = [
  ...[
    [-0.3, 0, 1, 0.07], // mouth, overhanging at the top
    [1, 0.15, 0.05, 0.098], // roof
    [0.75, 0.75, 0.0, 0.104], // outer ridge
    [0.0, 1, -0.05, 0.1], // outer wall
    [-0.75, 0.7, -0.1, 0.13], // lower slope
    [0.8, -0.6, 0.0, 0.104], // inner bevel
    [-0.3, -1, -0.1, 0.1], // inner wall
    [0.85, 0.45, -0.45, 0.14], // long rear slope
    [-1, 0, 0.5, 0.17], // underside
  ].map(([u, v, w, d]) => [...norm([u, v, w]), d]),
  edgeCut(0, -0.06, 0.06, 0.8), edgeCut(5, -0.06, 0.06, 1.0),
];
const cowlSolid = (u, v, w) => {
  let d = -1;
  for (const f of FACETS) d = smax(d, u * f[0] + v * f[1] + w * f[2] - f[3], 0.012);
  return d;
};
const cowlHole = (u, v, w) => max(hypot(u, v) - HOLE_R, -w - 0.03);

// ---------------------------------------------------------------- head
const HS = 1.18; // head scale
const hp = (x, y, z) => [HC[0] + x * HS, HC[1] + y * HS, HC[2] + z * HS];
// mouth seam height in head space: high in the middle, dipping at the jowls, hooking up at the corner
const seam = (x, z) => -0.03 - 0.022 * ss(0.02, 0.085, abs(x)) + 0.035 * ss(0.075, 0.015, z);
const HINGE = hp(0, -0.03, -0.015);

// Ears are built in a frame facing forward and outward.
const EO = [0.092, 0.06, 0.005], EN = norm([0.45, 0.25, 1]), EU = norm(cross([0, 1, 0], EN)), EV = cross(EN, EU);
const triD = (px, py, a, b, c) => {
  const e = (p, q) => { const ex = q[0] - p[0], ey = q[1] - p[1], l = hypot(ex, ey); return ((px - p[0]) * ey - (py - p[1]) * ex) / l; };
  return smax(smax(e(a, b), e(b, c), 0.01), e(c, a), 0.01);
};
const ET = [[-0.04, -0.035], [0.036, -0.04], [0.046, 0.036]];
const earD = (X, Y, Z) => {
  const x = X - EO[0], y = Y - EO[1], z = Z - EO[2];
  const u = x * EU[0] + y * EU[1] + z * EU[2], v = x * EV[0] + y * EV[1] + z * EV[2], w = x * EN[0] + y * EN[1] + z * EN[2];
  // flat front face, thicker toward the root at the back
  const depth = 0.03 - (v + u * 0.6) * 0.35;
  return smax(triD(u, v, ...ET), max(w - 0.012, -w - depth), 0.012) - 0.006;
};
// Squarer ellipsoid for the broad, flat-topped cranium.
const boxy = (x, y, z, a, b, c, k) => {
  const q = (t) => pow(abs(t), k), s = pow(q(x / a) + q(y / b) + q(z / c), 1 / k);
  return (s - 1) * min(a, b, c) * 1.1;
};
function skullL(X, Y, Z) {
  let d = boxy(X, Y - 0.012, Z + 0.012, 0.12, 0.086, 0.116, 2.25);
  // brow
  d = smin(d, ell(X - 0.05, Y - 0.05 - (X - 0.05) * 0.35, Z - 0.066, 0.05, 0.02, 0.042), 0.04);
  // snout
  d = smin(d, ell(X, Y - 0.006, Z - 0.1, 0.074, 0.044, 0.082), 0.05);
  // upper lip and jowls
  d = smin(d, ell(X, Y + 0.02, Z - 0.095, 0.1, 0.036, 0.092), 0.035);
  d = smin(d, ell(X - 0.064, Y + 0.036, Z - 0.08, 0.04, 0.034, 0.06), 0.03);
  d = smin(d, earD(X, Y, Z), 0.016);
  return d;
}
function jawL(X, Y, Z) {
  let d = ell(X, Y + 0.05, Z - 0.085, 0.088, 0.048, 0.088);
  return smin(d, ell(X, Y + 0.058, Z - 0.01, 0.094, 0.058, 0.1), 0.04);
}
const L3 = (f) => (x, y, z) => f(abs(x - HC[0]) / HS, (y - HC[1]) / HS, (z - HC[2]) / HS) * HS;
const skull = L3(skullL);
const neckF = cone(hp(0, -0.06, -0.04), [0, 0.62, 0.05], 0.1, 0.11);
const upperL = L3((X, Y, Z) => {
  const s = skullL(X, Y, Z), sm = seam(X, Z);
  let d = smax(s, sm - Y, 0.01);
  const back = smax(smin(s, jawL(X, Y, Z) + 0.004, 0.02), Z - 0.03, 0.02);
  return smin(d, back, 0.02);
});
const upperF = (x, y, z) => smin(upperL(x, y, z), neckF(x, y, z), 0.035);
const jawF = L3((X, Y, Z) => smax(smax(jawL(X, Y, Z) + 0.014 * ss(0.06, 0.0, Z), Y - seam(X, Z) - 0.006, 0.008), -0.03 - Z, 0.02));

const EYE = onSurf(skull, hp(0, 0.02, 0.02), [0.58, 0.08, 0.8]);
const EYEN = norm(lerp3(normalAt(skull, EYE, 0.008), [0.45, 0.1, 0.9], 0.5));
const NOSE = onSurf(skull, hp(0, 0.0, 0.05), [0, 0.15, 1]);

// ---------------------------------------------------------------- model
function model() {
  const M = new Model(); M.aoReach = 0.16;
  M.bone('hips', 'root', SC).bone('head', 'hips', [0, 0.68, 0.09]).bone('jaw', 'head', HINGE);
  const F = frame(AD, AB), [U, W2] = F;
  const ap = (u, v, w) => madd(SH, U, u, W2, v, AD, w);
  M.bone2('armL', 'hips', SH).bone2('foreL', 'armL', ap(0, 0, 0.125)).bone2('handL', 'foreL', ap(0, 0, 0.205));
  M.bone2('legL', 'root', HIP).bone2('shinL', 'legL', KNEE).bone2('footL', 'shinL', ANK);
  M.bone2('gunL', 'hips', GUN0);
  const TAIL = [TB, [0, 0.11, -0.25], [0, 0.095, -0.34], [0, 0.085, -0.41]];
  for (let i = 0; i < 3; i++) M.bone('tail' + i, i ? 'tail' + (i - 1) : 'hips', TAIL[i]);

  // head
  const hl = (x, y, z) => [(x - HC[0]) / HS, (y - HC[1]) / HS, (z - HC[2]) / HS];
  M.sdf('head', 'head', upperF, {
    lo: [-0.22, 0.49, -0.1], hi: [0.22, 0.98, 0.4], res: 0.0038, tris: 4400, skin: 'head', cross: 0.6,
    attr: (x, y, z) => { const [X, Y, Z] = hl(x, y, z); return [max(ell(X, 0, Z - 0.085, 0.07, 1, 0.08), Y - seam(X, Z) - 0.012, seam(X, Z) - Y - 0.015, 0.01 - Z)]; },
  });
  M.sdf('jaw', 'head', jawF, {
    lo: [-0.14, 0.61, 0.09], hi: [0.14, 0.84, 0.39], res: 0.0038, tris: 1300, skin: 'jaw', cross: 0.6,
    attr: (x, y, z) => { const [X, Y, Z] = hl(x, y, z); return [max(ell(X, 0, Z - 0.08, 0.07, 1, 0.078), seam(X, Z) - 0.008 - Y), undefined, 1]; },
  });
  // mouth lining stretching between skull and jaw: back wall and cheeks
  const sac = grid(24, 6, (u, v) => {
    const a = mix(-2.0, 2.0, u); // 0 = back of the throat
    const x = sin(a) * 0.07, z = 0.07 - cos(a) * 0.062, sm = seam(x, z);
    const y = mix(sm + 0.014, sm - 0.01, v), pinch = 1 - 0.12 * sin(v * PI);
    return { p: hp(x * pinch, y, 0.07 + (z - 0.07) * pinch), w: [['head', 1 - v], ['jaw', v]], d: [undefined, undefined, v, 0, abs(a) / 2.0] };
  }, { wrap: false });
  const sac2 = { ...sac, N: sac.N.map((n) => -n), T: sac.T.map((_, i, T) => T[i - (i % 3) + [0, 2, 1][i % 3]]) };
  const tongue = sweep([hp(0, -0.03, 0.05), hp(0, -0.026, 0.09), hp(0, -0.027, 0.13)], { w: (t) => 0.042 * sqrt(max(0.02, 1 - pow(t, 3) * 0.95)), h: (t) => 0.014 * (1 - 0.6 * t), nu: 12, nv: 8, d: () => [undefined, undefined, 0, 1], w8: () => [['jaw', 1]] });
  M.mesh('mouth', 'mouth', merge(sac, sac2, tongue), { noAO: true });
  const fang = (x, z, dir, L) => claw(hp(x, seam(x, z) + 0.004, z), [0, dir, 0.1], L, 0.01, { bend: [0, 0, -1], curve: 0.1, nu: 8, nv: 4 });
  M.mesh('fangsU', 'claw', fang(0.052, 0.135, -1, 0.026), { skin: 'head', mirror: true, noAO: true });
  M.mesh('fangsL', 'claw', fang(0.034, 0.148, 1, 0.02), { skin: 'jaw', mirror: true, noAO: true });

  // shell
  const front = (x, y, z) => {
    const zz = z - S.rimZ(x, y), v = y / SB;
    let d = ell(x, y + 0.01, zz, SA * (0.96 - 0.1 * v * v), SB * 0.97, zz < 0 ? 0.08 : S.front);
    return smin(d, ell(x, y - 0.17, zz - 0.04, 0.2, 0.13, 0.15), 0.06); // chest
  };
  const shellF = S.world((x, y, z) => smin(S.dome(x, y, z), front(x, y, z), 0.02));
  const body = (x, y, z) => {
    const d = shellF(x, y, z);
    const [u, v, w] = gL(abs(x), y, z);
    return smax(smin(d, cowlSolid(u, v, w), 0.008), -cowlHole(u, v, w), 0.008);
  };
  M.sdf('shell', 'shell', body, {
    lo: [-0.42, 0.03, -0.5], hi: [0.42, 0.92, 0.36], res: 0.0045, tris: 8000, skin: 'hips', cross: 0.55,
    attr: (x, y, z) => { const q = S.toL(x, y, z), g = gL(abs(x), y, z); return [q[2] - S.rimZ(q[0], q[1]), cowlHole(...g) - 0.005]; },
  });
  M.mesh('rim', 'rim', S.rimGeo(120, 12, (ang) => { const sh = shoulders(ang), k = 1 - 0.5 * notch(ang); const ar = arch(ang); return [(0.032 + 0.006 * sh + 0.008 * ar) * k, (0.038 + 0.016 * sh + 0.02 * ar) * k]; }, (ang) => [0.004 - 0.035 * notch(ang) - 0.015 * arch(ang), 0.01 * shoulders(ang) + 0.015 * notch(ang) - 0.045 * arch(ang)]), { skin: 'hips', occ: S.world(S.rimF) });

  // cannons
  const r = GR, L = GL, D = (a, b = 0, c = 0) => [undefined, undefined, a, b, c];
  const gun = lathe(GUN0, GD, [
    [0.001, -0.04, D(0, 1)], [r * 0.88, -0.04, D(0, 1)], [r * 0.88, 0.1, D(0.3, 1)],
    [r * 0.98, 0.107, D(0.35)], [r * 1.05, 0.113, D(0.37)], [r * 1.05, 0.131, D(0.42)], [r, 0.139, D(0.45)],
    [r, L - 0.012, D(0.95)], [r * 0.97, L - 0.003, D(1)], [r * 0.9, L, D(1)], [r * 0.76, L, D(1)], [r * 0.7, L - 0.005, D(1, 0, 0.3)],
    [r * 0.68, L - 0.03, D(0.9, 0, 1), 0.6], [r * 0.66, L - 0.12, D(0.5, 0, 1), 0.3], [0.001, L - 0.13, D(0.5, 0, 1), 0.2],
  ], { nu: 28 });
  M.mesh('gun', 'metal', gun, { skin: 'gunL', mirror: true, occ: cyl(GUN0, GD, GL, GR) });

  // arm: three bulging segments
  const seg = (w, l, rr) => ellipsoid(ap(0, 0, w), [rr, rr, l], F);
  const a0 = cone(ap(0, 0, -0.08), ap(0, 0, 0.03), 0.07, 0.09), core = cone(ap(0, 0, 0.03), ap(0, 0, AL - 0.05), 0.088, 0.076);
  const b1 = seg(0.05, 0.085, 0.106), b2 = seg(0.145, 0.075, 0.1), b3 = ellipsoid(ap(0, 0, 0.225), [0.082, 0.094, 0.065], F);
  const kn = [-1, 0, 1].map((i) => ellipsoid(ap(0.0 + abs(i) * 0.01, i * 0.052, AL - 0.012 - abs(i) * 0.014), [0.036, 0.034, 0.036], F));
  const armF = (x, y, z) => {
    const d = smin(smin(smin(smin(a0(x, y, z), core(x, y, z), 0.02), b1(x, y, z), 0.012), b2(x, y, z), 0.012), b3(x, y, z), 0.012);
    return smin(d, min(kn[0](x, y, z), kn[1](x, y, z), kn[2](x, y, z)), 0.015);
  };
  M.sdf('arm', 'limb', armF, {
    lo: [0.05, 0.28, -0.08], hi: [0.56, 0.74, 0.38], res: 0.004, tris: 1900, mirror: true, cross: 0.5,
    attr: (x, y, z) => { const a = b1(x, y, z), b = b2(x, y, z), c = b3(x, y, z); return [(a - b) * 0.5, (b - c) * 0.5]; },
    skin: (x, y, z) => { const t = dot(sub([x, y, z], SH), AD), f = ss(0.06, 0.18, t), h = ss(0.16, 0.25, t); return [['armL', 1 - f], ['foreL', f * (1 - h)], ['handL', f * h]]; },
  });
  M.mesh('claws', 'claw', merge(...[-1, 0, 1].map((i) => claw(ap(0.004 + abs(i) * 0.01, i * 0.055, AL + 0.008 - abs(i) * 0.016), norm(madd(AD, W2, i * 0.5, U, 0.2)), 0.08, 0.031, { bend: U, curve: 0.3, nu: 10, nv: 6, pow: 0.9 }))), { skin: 'handL', mirror: true });

  // leg
  const yaw = 0.3, LF = [[cos(yaw), 0, -sin(yaw)], [0, 1, 0], [sin(yaw), 0, cos(yaw)]];
  const fp = (x, y, z) => [ANK[0] + cos(yaw) * x + sin(yaw) * z, y, ANK[2] - sin(yaw) * x + cos(yaw) * z];
  const l0 = cone(add(HIP, [-0.05, 0.07, -0.03]), HIP, 0.08, 0.115);
  const thigh = ellipsoid(add(lerp3(HIP, KNEE, 0.5), [0.015, -0.005, 0.015]), [0.138, 0.135, 0.148], LF);
  const shin = cone(KNEE, ANK, 0.115, 0.1);
  const foot = ellipsoid(fp(0, 0.05, 0.015), [0.11, 0.07, 0.12], LF);
  const legF = (x, y, z) => smax(smin(smin(smin(l0(x, y, z), thigh(x, y, z), 0.04), shin(x, y, z), 0.03), foot(x, y, z), 0.04), -y, 0.015);
  M.sdf('leg', 'limb', legF, {
    lo: [0.0, -0.015, -0.2], hi: [0.42, 0.45, 0.26], res: 0.0045, tris: 1700, mirror: true, cross: 0.5,
    attr: () => [undefined, undefined, 0, 1],
    skin: (x, y) => { const s = ss(KNEE[1] + 0.08, KNEE[1] - 0.07, y), f = ss(ANK[1] + 0.09, ANK[1] - 0.02, y); return [['legL', 1 - s], ['shinL', s * (1 - f)], ['footL', s * f]]; },
  });
  const toe = (a, rr, L, w) => { const d = [sin(a + yaw), 0, cos(a + yaw)]; return claw([ANK[0] + d[0] * rr, 0.03, ANK[2] + d[2] * rr + 0.012], norm([d[0], -0.3, d[2]]), L, w, { bend: [0, -1, 0], curve: 0.1, flat: 0.8, wide: 1.15, pow: 0.6, nv: 6 }); };
  M.mesh('toes', 'claw', merge(toe(-0.6, 0.1, 0.065, 0.036), toe(0, 0.112, 0.07, 0.038), toe(0.6, 0.1, 0.065, 0.036), toe(PI + 0.3, 0.085, 0.055, 0.032)), { skin: 'footL', mirror: true });

  // tail
  const tail = tube([add(TB, [0, 0.05, 0.1]), ...TAIL], [0.065, 0.08, 0.082, 0.058, 0.024], { n: 30, flat: 0.8, up: [0, 1, 0] });
  M.sdf('tail', 'tail', tail, {
    lo: [-0.12, 0.0, -0.5], hi: [0.12, 0.3, 0.05], res: 0.005, tris: 900,
    skin: (x, y, z) => { tail(x, y, z); return chainW(['tail0', 'tail1', 'tail2'], (tail.t - 0.3) / 0.25); },
  });
  return M;
}

// ---------------------------------------------------------------- shading
const glsl = shellGLSL(S) + eyeGLSL(EYE, EYEN) + /* glsl */`
const vec3 HC = ${v3(HC)}, KNEE = ${v3(KNEE)}, NOSE = ${v3(NOSE)};
const float HS = ${f5(HS)};
float seamY(float x, float z){ return -.03-.022*smoothstep(.02,.085,abs(x))+.035*(1.-smoothstep(.015,.075,z)); }
const vec2 ES = vec2(.033, .016);
float eyeShape(vec2 e){
  // narrowed, determined wedge under a heavy brow
  float t = clamp(e.x/ES.x*.5+.5,0.,1.);
  float top = mix(.006, .015, smoothstep(0.,.6,t)) - .015*smoothstep(.6,1.,t);
  float bot = -.012 + .008*t*t;
  float d = max(e.y-top, bot-e.y);
  d = smaxf(d, -e.x-ES.x*.85-e.y*.5, .006);
  return smaxf(d, e.x-ES.x, .012);
}
vec3 paintFace(vec3 col, vec3 p, vec2 D, vec4 A, float px){
  vec3 q=(p-HC)/HS; float ax=abs(q.x); px/=HS;
  float open=uMouth.x, det=uEye.w, sur=uMisc.z;
  float sy=seamY(q.x,q.z);
  // cream jaw and throat; it climbs a little behind the corner of the mouth
  float lim = sy + .004;
  float jawC = A.x>.5 ? -1. : smaxf(q.y-lim, -q.z-.05-(sy-q.y)*.9, .02);
  col=mix(col,uAcc,aaW(jawC,px));
  // mouth line, tapering out at the corner
  float ml=max(abs(q.y-sy-.004)-.0032*smoothstep(.012,.05,q.z), .012-q.z);
  col=mix(col,vec3(.03,.04,.1),aaW(ml,px)*.85*(A.x>.5?1.-smoothstep(.05,.25,open):1.));
  // inner ear
  vec3 er=vec3(ax,q.y,q.z)-${v3(EO)};
  vec2 ie=vec2(dot(er,${v3(EU)}),dot(er,${v3(EV)}));
  float ear=tri(ie,vec2(-.002,-.004),vec2(.025,-.016),vec2(.032,.018))-.0025, ew=dot(er,${v3(EN)});
  col=mix(col,vec3(.03,.035,.06),aaW(max(ear,abs(ew-.012)-.016),px));
  float pal=aaW(D.x,px);
  if(pal>0.){ col=mix(col,A.x>.5?vec3(.5,.1,.14):vec3(.28,.05,.08),pal); gFlat=pal*.5; }

  float side=q.x<0.?-1.:1.;
  vec3 m=(vec3(abs(p.x),p.y,p.z)-EYE)/HS;
  vec2 e=vec2(dot(m,EX),dot(m,EY))/1.2;
  float near=step(abs(dot(m,EN)),.05);
  vec2 bq=(e-vec2(.0,-.03))/vec2(.025,.01);
  col=mix(col, vec3(.95,.40,.50), exp(-dot(bq,bq))*uMisc.y*near*.35);
  float special=max(max(uExpr.x,uExpr.y),max(uExpr.z,uExpr.w));
  if(near>.5 && abs(e.x)<.06 && abs(e.y)<.05){
    float w=px/1.1;
    float blink=max(uEye.z, smoothstep(0.,.6,special));
    vec2 es=e/(1.+.12*sur);
    float d=eyeShape(es);
    float lidLine=mix(.024-.012*det+.01*sur,-.008,blink)+(.2+det*.3)*es.x*(1.-blink);
    float lid=es.y-lidLine, low=-(es.y-(-.02+det*.007+blink*.012));
    float vis=max(d,max(lid,low)), show=1.-smoothstep(.85,.98,blink);
    float ow=mix(.0016,.0045,smoothstep(-.008,.01,es.y));
    float outer=aaW(vis-ow,w)*show, inner=aaW(vis,w)*show;
    vec3 ec=vec3(.96,.96,1.)*mix(.75,1.,smoothstep(0.,.008,-vis));
    vec2 ip=es-vec2(-.007,-.001)-vec2(uEye.x*side,uEye.y)*vec2(.007,.003);
    float isc=1.-.2*sur;
    float id=ell(ip,vec2(.0105,.0135)*isc);
    vec3 iris=mix(uIris2,uIris,smoothstep(-.012,.004,ip.y));
    ec=mix(ec,iris,aaW(id,w));
    ec=mix(ec,vec3(.015,.008,.01),aaW(ell(ip-vec2(0.,.002),vec2(.0065,.0095)*isc),w));
    vec2 hp=vec2(ip.x*side,ip.y);
    float h1=aaW(length(hp-vec2(.003,.005))-.0032,w), h2=aaW(length(hp-vec2(-.003,-.006))-.0016,w);
    ec=mix(ec,vec3(1.05),max(h1,h2*.8));
    col=mix(col,INK,outer); col=mix(col,ec,inner);
    gFlat=max(gFlat,max(inner*.8,outer*.5)); gEmit=max(gEmit,h1*inner);
    col=exprEyes(col,e,side,.62,w,smoothstep(.72,.95,blink)*(1.-smoothstep(.3,.7,special)));
  }
  if(q.z>.1){
    vec2 n=vec2(ax,q.y-(NOSE.y-HC.y)/HS);
    float nd=min(strokeArc(n-vec2(.02,.0),.006,.0045,.0022), seg(n,vec2(.014,0.),vec2(0.,-.003))-.0014);
    col=mix(col,uSkinDeep*.25,aaW(nd,px)*.75);
  }
  return col;
}
const vec3 GUN0=${v3(GUN0)}, GU=${v3(GU)}, GO=${v3(GO)}, GD=${v3(GD)};
const vec4 FACET[${FACETS.length}] = vec4[${FACETS.length}](${FACETS.map((f) => `vec4(${f.map(f5).join(',')})`).join(',')});
// x: signed distance to the hood, y: distance to its nearest edge
vec2 cowlInfo(vec3 g, out vec3 n){
  float b1=-1., b2=-1.; vec3 n1=vec3(1.,0.,0.), n2=n1;
  for(int i=0;i<${FACETS.length};i++){ float d=dot(g,FACET[i].xyz)-FACET[i].w; if(d>b1){b2=b1;n2=n1;b1=d;n1=FACET[i].xyz;} else if(d>b2){b2=d;n2=FACET[i].xyz;} }
  float e=(b1-b2)/max(length(n1-n2),.1);
  n=normalize(mix(n2,n1,.5+.5*smoothstep(0.,.008,e)));
  return vec2(b1,e);
}
float bellyLines(vec2 b){
  float x=abs(b.x), y=b.y;
  float c=1.1*x*x;
  return min(min(abs(y-(.12+c)),abs(y-(-.01+c))),abs(y-(-.14+c*1.2)));
}
vec3 paint(int part, vec3 p, vec3 col, vec2 D, vec4 A, float px){
  if(part==0) return paintFace(col,p,D,A,px);
  if(part==1){
    vec3 q=shellL(p);
    float sg=p.x<0.?-1.:1.; vec3 gr=vec3(abs(p.x),p.y,p.z)-GUN0, g=vec3(dot(gr,GU),dot(gr,GO),dot(gr,GD)), cn;
    vec2 ci=cowlInfo(g,cn);
    if(ci.x<.006){
      gFN=(GU*cn.x+GO*cn.y+GD*cn.z)*vec3(sg,1.,1.); gFacet=.6;
      col=mix(uShell,uShell2,clamp(.55+.3*gFN.y,0.,1.));
      col=mix(col,uShell2*1.2,(1.-smoothstep(.0,.008,ci.y))*.3);
      col=mix(col,uShell*.62,smoothstep(-.004,.006,ci.x));
      gGloss=.45; gGlossP=28.; gSheen=1.;
    } else if(D.x<0.){
      col=paintScutes(q,px,.004,1.);
      col=mix(col,uGroove,aaW(ci.x-.012,px));
    } else {
      vec2 b=q.xy;
      // cream plastron framed by white shoulders and flanks
      float wdt=.25-1.3*max(b.y,0.)*max(b.y,0.)+.6*max(-b.y,0.);
      float pl=smaxf(abs(b.x)-wdt, b.y-(.25+1.2*b.x*b.x), .05);
      float d=bellyLines(b);
      vec3 bc=uBelly*mix(.84,1.03,smoothstep(0.,.035,d));
      float ln=aaW(d-.0032,px); bc=mix(bc,uBellyLine,ln);
      vec2 gb=vec2(bellyLines(b+vec2(.002,0.))-d,bellyLines(b+vec2(0.,.002))-d)/.002;
      float k=aaW(pl,px);
      col=mix(uRimC,bc,k);
      col=mix(col,uBellyLine*.8,aaW(abs(pl)-.003,px)*.8);
      gBump=shellW(vec3(-gb*(1.-smoothstep(0.,.018,d))*.6,0.))*k; gGloss=.14*(1.-ln); gGlossP=18.; gSheen=.25;
    }
    float hole=aaW(D.y,max(px,.004));
    col=mix(col,vec3(.06,.04,.035),hole); gGloss*=1.-hole; gSheen*=1.-hole; gBump*=1.-hole; gFacet*=1.-hole;
    return col;
  }
  if(part==2){ gGloss=.25; gGlossP=24.; gSheen=.4; return uRimC*mix(.9,1.,A.x); }
  if(part==4){
    vec3 m=vec3(abs(p.x),p.y,p.z); float d=1.;
    if(A.y<.5){
      d=min(abs(D.x),abs(D.y));
    } else {
      // vertical crease down the outside of the thigh
      vec3 r=m-KNEE; float a=atan(r.x,r.z);
      float tt=clamp((r.y+.02)/.15,0.,1.); d=abs(a-1.55-.25*sin(tt*3.14))*.13 + (1.-sin(tt*3.14))*.006 + max(0.,abs(r.y-.055)-.075);
    }
    col=mix(col,uSkinDeep*.85,(1.-smoothstep(0.,.012,d))*.45);
    return mix(col,uSkinDeep*.3,aaW(d-.0022,px)*.8);
  }
  if(part==5){ gGloss=.5; gGlossP=40.; gSheen=.6; return uClaw*mix(.78,1.05,A.x); }
  if(part==8){
    col=mix(uAcc2,uAcc3,A.y);
    gMetal=.8; gGloss=.9; gGlossP=50.; gSheen=1.;
    float bore=smoothstep(.2,.8,A.z);
    col=mix(col,vec3(.04,.045,.06),bore); gMetal*=1.-bore; gGloss*=1.-bore; gSheen*=1.-bore;
    float g=max(uX.y,uX.z);
    gAdd=uGlowC*g*bore*(.8+1.6*uX.z)*(1.6-A.x*1.3)+uGlowC*uX.z*smoothstep(.93,1.,A.x)*.25;
    return col;
  }
  if(part==10){ gFlat=.7; gGloss=0.; gSheen=0.; return A.y>.5?vec3(.85,.28,.32):mix(mix(vec3(.14,.02,.04),vec3(.3,.05,.08),A.x),vec3(.5,.1,.14),smoothstep(.5,1.,A.z)); }
  return col;
}`;

// ---------------------------------------------------------------- animation
const { out, back, snap } = E, ein = E.in;
const BRACE = { hy: -0.04, fx: 0.03, fzL: 0.06, fzR: -0.07 };
const WIND = { hz: -0.06, hy: -0.04, sq: 0.06, pitch: -0.12, yaw: -0.55, hyaw: 0.45, hp: 0.08, azR: -0.25, elR: -0.05, bdR: 1.2, twR: 1.2, azL: 1.0, elL: -0.15, bdL: 0.6, twL: 1.2, fzL: 0.06, fzR: -0.06, det: 1, open: 0.2, tyaw: -0.5 };
const STRIKE = { z: 0.08, hz: 0.06, hy: -0.03, sq: -0.05, pitch: 0.32, yaw: 0.6, hyaw: -0.5, hp: -0.22, hfwd: 0.02, azR: 1.45, elR: 0.0, bdR: 0.1, twR: 1.2, azL: 0.0, elL: -0.45, bdL: 0.9, fzL: 0.06, fzR: -0.06, fyR: 0.03, fpR: 0.25, det: 1, open: 0.9, tyaw: 0.6 };
const FOLLOW = { hz: 0.05, sq: 0.05, pitch: 0.28, yaw: 0.65, hyaw: -0.55, azR: 1.65, elR: -0.25, bdR: 0.3, fyR: 0, fpR: 0, open: 0.6 };
const RECOIL = { z: 0.03, hz: 0.02, hy: -0.03, sq: 0, pitch: 0.08, yaw: 0.1, hyaw: -0.1, hp: -0.06, hfwd: 0, az: 0.6, el: -0.5, bd: 0.7, tw: 0.8, fz: 0, open: 0.1, tyaw: 0 };
const attack = track([[0, null], [0.3, WIND, out], [0.44, STRIKE, snap], [0.58, FOLLOW, out], [0.8, RECOIL], [1, null]]);
const attackFast = track([[0, WIND], [0.18, STRIKE, snap], [0.4, FOLLOW, out], [0.72, RECOIL], [1, null]]);

const AIM = { ...BRACE, hz: -0.03, pitch: 0.05, hp: 0.05, tuck: 0.4, az: 0.5, el: -0.6, bd: 0.9, tw: 1.3, aim: 1, ext: 1, chg: 1, det: 1, open: 0.15, puff: 0.8, tpitch: -0.1 };
const FIRE = { ...BRACE, hz: -0.06, pitch: -0.08, hp: 0.12, tuck: 0.6, az: 0.2, el: -0.6, bd: 0.5, tw: 1.3, aim: 1, ext: 1, kick: 1, chg: 0.6, fire: 1, det: 1, open: 0.8, puff: 0, sq: 0.04, tpitch: -0.15 };
const HOLD = { hz: -0.03, pitch: 0.02, hp: 0.05, kick: 0.3, sq: 0, open: 0.6 };
const shoot = track([[0, null], [0.28, AIM, out], [0.36, FIRE, snap], [0.5, HOLD, out], [0.8, { hz: -0.02 }], [1, null]]);
const shootFast = track([[0, { ...AIM, fire: 0.5 }], [0.07, FIRE, snap], [0.25, HOLD, out], [0.82, { hz: -0.02 }], [1, null]]);

const intro = track([
  [0, { y: 0.2, sq: -0.06, pitch: -0.05, az: 0.3, el: -0.05, bd: 0.4, fy: 0.04, fp: 0.2, ext: -1, tuck: 0.6, blink: 1 }],
  [0.12, { y: 0, sq: -0.04, fy: 0, fp: 0, el: -0.3 }, ein],
  [0.2, { sq: 0.12, hy: -0.07, pitch: 0.2, hp: 0.15, az: 0.5, el: -0.7, fx: 0.04, blink: 0.6 }, out],
  [0.34, { sq: 0.03, hy: -0.05, pitch: 0.15, hp: -0.05, blink: 0, det: 1, tuck: 0, ext: 1, aim: 0.6, chg: 0.6 }, back],
  [0.5, { sq: -0.05, hy: -0.01, pitch: -0.18, hp: -0.3, az: 0.6, el: -0.12, bd: 0.8, tw: 0.3, open: 1.1, puff: 1, aim: 0, chg: 0.3, kick: 0, tpitch: 0.2, twag: 0.6 }, back],
  [0.82, { sq: 0, open: 0.9, el: -0.1 }],
  [1, null],
]);
const charge = track([
  [0, null],
  [0.3, { ...AIM, chg: 0.5, glow: 0.5, pitch: 0.1, az: 0.6, el: -0.5, bd: 1.2 }, out],
  [0.8, { hy: -0.05, chg: 1, glow: 1, puff: 1, open: 0.3, pitch: 0.06 }],
  [1, { ...AIM, glow: 0.8 }],
]);
const hit = track([
  [0, null],
  [0.1, { hz: -0.05, hy: -0.02, sq: 0.1, pitch: -0.22, roll: 0.08, yaw: 0.15, hp: -0.25, hroll: 0.12, az: 0.7, el: -0.1, bd: 0.5, fzL: 0.04, fyL: 0.02, hurt: 1, open: 0.6, det: 0, kick: 0.6, tpitch: -0.1 }, out],
  [0.4, { hz: -0.04, sq: -0.03, pitch: -0.16, hp: -0.1, el: -0.3, kick: 0 }],
  [0.7, { hz: -0.02, hy: -0.04, sq: 0.04, pitch: 0.1, roll: 0, yaw: 0, hp: 0.1, hroll: 0, az: 0.5, el: -0.6, fzL: 0, fyL: 0, hurt: 0, det: 0.8, open: 0.2 }],
  [1, null],
]);
// Topples forward onto its belly, too heavy to get back up.
const DOWN = { y: -0.3, z: 0.02, flip: 1.05, spin: 0.2, sq: 0, hx: 0, hy: 0, hz: 0, pitch: 0, roll: 0, yaw: 0, free: 1, hp: -0.6, hyaw: 0.3, hroll: 0.15, hfwd: 0.05, hup: 0.02, az: 0.35, el: 0.3, bd: 0.3, tw: 0.6, fx: 0.11, fy: 0.11, fz: -0.14, fp: 1.2, tyaw: 0.25, tpitch: -0.9, tcurl: 0, twag: 0, dizzy: 1, hurt: 0, det: 0, open: 0.4, aim: 0, ext: -0.6, chg: 0, tuck: 0 };
const faint = track([
  [0, null],
  [0.1, { pitch: -0.18, hp: -0.25, sq: 0.06, hurt: 1, det: 0, open: 0.6, el: -0.1, az: 0.6 }, out],
  [0.45, { pitch: 0.12, hy: -0.05, hp: 0.2, sq: 0, hurt: 0, dizzy: 1, el: -0.9, az: 0.4, bd: 0.2, open: 0.4, ext: -0.6, aim: 0, chg: 0 }],
  [0.76, { ...DOWN, sq: -0.04, az: 0.6 }, ein],
  [0.82, { sq: 0.08, az: 0.35 }, out],
  [0.9, { sq: -0.02, y: -0.2, flip: 1.0 }],
  [1, DOWN],
]);
// Withdraw: hunker down, pull the head in and cross the arms over the chest.
const GUARD = { hy: -0.06, fx: 0.04, pitch: 0.22, hp: 0.12, tuck: 0.6, az: 1.05, el: -0.3, bd: 1.2, tw: 1.3, ext: -1, det: 1, blink: 0.3, glow: 0.4, sq: 0.05, tpitch: -0.1 };
const guard = track([[0, null], [0.18, GUARD, back], [0.3, { sq: 0.02, glow: 0.6 }], [0.75, { glow: 0.2 }], [1, null]]);
const taunt = track([
  [0, null],
  [0.2, { pitch: -0.12, hp: -0.15, yaw: 0.25, hyaw: -0.2, azL: 1.15, elL: -0.3, bdL: 0.4, twL: 0.5, azR: 0.2, elR: -0.6, bdR: 1.2, twR: 1.6, det: 0.6, open: 0.5, ext: 1, aim: 0.3 }, back],
  [0.8, { open: 0.3 }],
  [1, null],
]);
// Victory: two heavy stomps and a flexing roar.
const happy = track([
  [0, null],
  [0.12, { hy: -0.05, sq: 0.08, pitch: 0.12, az: 0.4, el: -0.7, bd: 0.8, happy: 1, det: 0, open: 0.4, blush: 0.6, twag: 1 }],
  [0.25, { y: 0.1, hy: 0, sq: -0.06, pitch: -0.1, hp: -0.2, az: 0.5, el: -0.08, bd: 0.6, tw: 0.3, fy: 0.03, open: 0.9, ext: 1 }, out],
  [0.38, { y: 0, hy: -0.06, sq: 0.1, fy: 0, el: -0.3, pitch: 0.08, hp: 0 }, ein],
  [0.52, { hy: -0.01, sq: -0.04, pitch: -0.15, hp: -0.25, az: 0.5, el: -0.46, bd: 1.2, tw: 0.4, open: 1, puff: 1, kick: 0.8, chg: 0.8 }, back],
  [0.82, { kick: 0, chg: 0.3, open: 0.8 }],
  [1, null],
]);

const clips = {
  intro: { dur: 1.6, fn: (P, u, t) => { intro(P, u); P.sq += 0.03 * ring(u, 0.2, 40, 10); P.y = max(0, P.y); const k = env(u, 0.5, 0.55, 0.78, 0.85); P.hyaw += sin(t * 30) * 0.05 * k; P.open += sin(t * 40) * 0.06 * k; P.elL += sin(t * 35) * 0.04 * k; P.elR += cos(t * 35) * 0.04 * k; } },
  attack: { dur: 0.9, fn: (P, u, t, o) => (o.fast ? attackFast : attack)(P, u) },
  shoot: { dur: 1.2, fn: (P, u, t, o) => {
    (o.fast ? shootFast : shoot)(P, u);
    const a = o.fast ? 0.07 : 0.36, k = env(u, a, a + 0.05, 0.78, 0.86);
    P.hz += sin(t * 55) * 0.004 * k; P.kick += sin(t * 38) * 0.2 * k; P.roll += sin(t * 47) * 0.012 * k; P.open += sin(t * 30) * 0.06 * k;
  } },
  charge: { dur: 1.0, fn: (P, u, t) => { charge(P, u); const k = env(u, 0.2, 0.35, 0.85, 1); P.hx += sin(t * 70) * 0.004 * k; P.roll += sin(t * 53) * 0.015 * k; P.glow *= 0.8 + 0.2 * sin(t * 20); P.chg *= 0.85 + 0.15 * sin(t * 25); } },
  hit: { dur: 0.65, fn: (P, u, t, o) => { hit(P, u); P.roll += sin(t * 40) * 0.05 * (1 - u) * (0.5 + o.power); } },
  faint: { dur: 1.5, hold: true, fn: (P, u, t) => { faint(P, u); const k = env(u, 0.1, 0.2, 0.45, 0.6); P.roll += sin(u * 22) * 0.1 * k; P.hroll += cos(u * 22) * 0.15 * k; P.hx += sin(u * 22) * 0.025 * k; if (u >= 1) { P.fzL += max(0, sin(t * 2)) * 0.015; P.puff = sin(t * 1.8) * 0.4; } } },
  happy: { dur: 2.0, fn: (P, u, t) => { happy(P, u); P.sq += 0.03 * ring(u, 0.38, 50, 14); const k = env(u, 0.52, 0.58, 0.8, 0.88); P.bdL += sin(t * 14) * 0.15 * k; P.bdR += sin(t * 14 + 2) * 0.15 * k; P.roll += sin(t * 7) * 0.05 * k; } },
  guard: { dur: 1.4, fn: (P, u, t) => { guard(P, u); P.roll += sin(t * 30) * 0.015 * env(u, 0.2, 0.3, 0.6, 0.75); } },
  taunt: { dur: 1.5, fn: (P, u, t) => { taunt(P, u); const k = env(u, 0.2, 0.3, 0.75, 0.85), w = max(0, sin(t * 11)); P.bdL += w * 0.7 * k; P.wrL += w * 0.3 * k; P.kick += max(0, sin(t * 11 + 1)) * 0.4 * k; } },
};

const look = track([[0, null], [0.18, { hyaw: 0.4, yaw: 0.25, hp: -0.05, ex: 0.9 }], [0.42, { hyaw: 0.42 }], [0.6, { hyaw: -0.4, yaw: -0.25, ex: -0.9 }], [0.82, { hyaw: -0.42 }], [1, null]]);
const check = track([[0, null], [0.2, { hyaw: 0.35, hp: -0.12, hroll: -0.08, ex: 1, ey: 0.6, ext: 1, aim: 0.5 }], [0.35, { aim: 1, kick: 0.7 }, snap], [0.45, { kick: 0, aim: 0.2 }], [0.6, { hyaw: -0.35, hroll: 0.08, ex: -1, aim: 0.8 }], [0.72, { kick: 0.7 }, snap], [0.82, { kick: 0, aim: 0 }], [1, null]]);
const flex = track([[0, null], [0.25, { pitch: -0.12, hp: -0.1, puff: 1, az: 0.5, el: -0.42, bd: 1.25, tw: 0.4, det: 0.5, open: 0.3, yaw: 0.2 }, back], [0.55, { yaw: -0.2 }], [0.8, { yaw: 0, open: 0.5 }], [1, null]]);
const yawn = track([[0, null], [0.3, { pitch: -0.15, hp: -0.3, az: 0.3, el: 0.0, bd: 0.4, tw: 0.6, shut: 1, open: 1, puff: 1, tpitch: 0.2 }], [0.65, { open: 1.05, el: 0.05 }], [0.8, { open: 0, shut: 0, blink: 0.5 }], [1, null]]);
const fidgets = {
  look: { dur: 3.6, fn: look },
  check: { dur: 3.0, fn: check },
  flex: { dur: 2.8, fn: (P, u, t) => { flex(P, u); P.bdL += sin(t * 10) * 0.1 * env(u, 0.25, 0.3, 0.75, 0.8); P.bdR -= sin(t * 10) * 0.1 * env(u, 0.25, 0.3, 0.75, 0.8); } },
  yawn: { dur: 3.0, fn: yawn },
};

function loco(P, { t, m, b, idle, ph, sd, turn, lead, rear }) {
  const br = sin(t * 1.8), sh = sin(t * 0.6) * 0.7 + sin(t * 0.27 + 1) * 0.3;
  P.sq += br * 0.006 * idle; P.puff += br * 0.4 * idle; P.hy += br * 0.004;
  P.hx += sh * 0.01 * idle; P.roll -= sh * 0.02 * idle; P.hroll += sh * 0.03 * idle;
  P.hp += sin(t * 1.8 - 0.8) * 0.02; P.hyaw += sin(t * 0.4) * 0.08 * idle;
  P.elL += sin(t * 1.8 - 1) * 0.04; P.elR += sin(t * 1.8 - 1.3) * 0.04;
  P.tyaw += sin(t * 1.1) * 0.2;
  if (b > 0.001) {
    const bb = sin(t * 3.2), tb = sd * b * turn;
    P.hy += (-0.025 + bb * 0.006) * b; P.pitch += 0.08 * b; P.hp -= 0.08 * b;
    P.yaw += 0.25 * tb; P.hyaw += 0.25 * tb; P.ex -= 0.8 * tb;
    P['az' + lead] += 0.4 * b; P['az' + rear] += 0.1 * b;
    P['el' + lead] += (0.4 + bb * 0.04) * b; P['el' + rear] += (0.3 + bb * 0.04) * b; P.bdL += 0.4 * b; P.bdR += 0.4 * b; P.twL += 0.6 * b; P.twR += 0.6 * b;
    P.fxL += 0.02 * b; P.fxR += 0.02 * b; P['fz' + lead] += 0.05 * b; P['fz' + rear] -= 0.05 * b;
    P.det += 0.5 * b; P.ext += 0.6 * b; P.aim += 0.5 * b; P.tyaw += 0.3 * sd * b;
  }
  if (m > 0.001) {
    // heavy stomping gait
    const s = sin(ph), co = cos(ph), st = abs(co);
    P.hy += (-0.025 + st * 0.025) * m; P.sq += (0.04 - st * 0.06) * m;
    P.roll += s * 0.08 * m; P.hx -= s * 0.025 * m; P.yaw += s * 0.14 * m;
    P.pitch += 0.1 * m; P.hp -= (0.09 + sin(ph * 2 - 1) * 0.04) * m; P.hroll -= sin(ph - 0.6) * 0.05 * m; P.hyaw -= s * 0.12 * m;
    P.fzL += co * 0.055 * m; P.fzR -= co * 0.055 * m; P.fyL += max(0, -s) * 0.04 * m; P.fyR += max(0, s) * 0.04 * m;
    P.fpL -= co * 0.2 * m; P.fpR += co * 0.2 * m;
    P.azL += (0.1 - co * 0.45) * m; P.azR += (0.1 + co * 0.45) * m; P.elL += 0.1 * m; P.elR += 0.1 * m; P.bdL += 0.1 * m; P.bdR += 0.1 * m; P.twL += 0.6 * m; P.twR += 0.6 * m;
    P.tyaw -= sin(ph - 1) * 0.4 * m; P.tpitch += 0.1 * m;
  }
}

export default turtle({
  id: 'blastoise', size: 2.1, height: 0.95, radius: 0.4, center: 0.47, mouth: add(GUN0, GD, GL), mouthBone: 'gunL',
  setup: (c, an, B) => cannonJets(c, an, B, { muzzle: GL - 0.02, dir: GD, r: GR * 0.75, reach: 0.45 }), model, glsl,
  pal: {
    normal: { skin: 0x5f9ee6, deep: 0x3f74c8, shell: 0x9a6238, shell2: 0xb47c4a, groove: 0x4e2c18, rim: 0xf4f1e8, belly: 0xf0d898, bellyLine: 0xa88650, iris: 0x5a2a18, iris2: 0xa85a30, claw: 0xfbf8f0, acc: 0xf0dca8, acc2: 0xd8dee8, acc3: 0x9aa4b4, line: 0x1e2e60, lineShell: 0x44261a, line3: 0x3a4258 },
    shiny: { skin: 0xb06ad8, deep: 0x8444b4, shell: 0x5e8a48, shell2: 0x7eaa60, groove: 0x28401e, belly: 0xf6e2b4, acc: 0xf0c860, acc2: 0xf2d27a, acc3: 0xc09a40, line: 0x46186a, lineShell: 0x22381a, line3: 0x6a4c18 },
  },
  rig: { pivot: SC, armDir: AD, armBend: AB, maxEl: 0.3, maxYaw: 0.45, liftRelax: 0.1, jaw: 0.4, jawPow: 1.4, gunDir: GD, puff: 0.03, stretch: 1.12, shuffle: 0.07, liftOut: 0.02, wrist: 0.25, headTuck: [0, -0.05, -0.04], gunExt: 0.035, gunKick: 0.04, converge: 0.35, aimY: 0.12, aimComp: 0.6, wagRate: 10 },
  anim: { rest: { hy: -0.02, hup: -0.01, az: 0.5, el: -0.75, bd: 0.6, tw: 0.35 }, cadence: [6, 9], stiff: 0.8, jiggle: 0.6, look: 0.4, loco, clips, fidgets },
});
