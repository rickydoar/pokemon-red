// Wartortle. Bake with: node tools/bake/blastoise.mjs wartortle
import { turtle, Model, makeShell, shellGLSL, eyeGLSL, v3, v2, f5, ell, smin, smax, ss, mix, sat, clamp, cone, ellipsoid, sweep, claw, merge, add, sub,
  dot, cross, norm, lerp3, madd, frame, chainW, onSurf, normalAt, track, E, env, arc, ring } from '../families/blastoise.js';

const { sin, cos, PI, abs, max, min, atan2, hypot, pow, sqrt } = Math;

// ---------------------------------------------------------------- layout
const HC = [0, 0.69, 0.05], HR = [0.212, 0.176, 0.19];
const SC = [0, 0.355, -0.01];
const SH = [0.155, 0.47, 0.07], AD = norm([0.86, -0.36, 0.36]), AL = 0.19;
const AB = norm(add([-0.3, 0.35, 1], AD, -dot([-0.3, 0.35, 1], AD))); // elbow bends toward this
const DIG = [[0.6, -0.9], [-0.7, 0], [0.6, 0.9]];
const HIP = [0.115, 0.2, 0.04], KNEE = [0.14, 0.125, 0.07], ANK = [0.15, 0.058, 0.05];
const TB = [0, 0.2, -0.1];
const EAR0 = [0.135, 0.755, 0.03];

const SHELL = makeShell({
  c: SC, a: 0.2, b: 0.22, back: 0.22, front: 0.17, rimR: 0.02, egg: 0.06, swell: [0.12, 0.06], uvk: 0.2, relief: 0.007,
  rimZ: (x, y) => { const u = x / 0.2, v = y / 0.22; return 0.04 * u * u - 0.025 * v; },
  scutes: [[0, 0], [0, 0.2], [0, -0.2], [0.17, 0.1], [-0.17, 0.1], [0.17, -0.1], [-0.17, -0.1]],
});

function headF(x, y, z) {
  x -= HC[0]; y -= HC[1]; z -= HC[2];
  const wide = 1 + 0.06 * ss(0.05, -0.1, y);
  let d = ell(x / wide, y, z, HR[0], HR[1] * mix(1, 0.93, ss(0.04, -0.1, y)), HR[2]);
  // broad, gently protruding muzzle
  d = smin(d, ell(x, y + 0.068, z - 0.095, 0.135, 0.078, 0.118), 0.06);
  // full cheeks
  d = smin(d, ell(abs(x) - 0.1, y + 0.07, z - 0.06, 0.085, 0.07, 0.09), 0.05);
  return d;
}
const neckF = cone([0, 0.5, 0.03], [0, 0.62, 0.04], 0.085, 0.09);
const headAll = (x, y, z) => smin(headF(x, y, z), neckF(x, y, z), 0.04);

const EYE = onSurf(headF, HC, [sin(0.55), 0.06, cos(0.55)]);
const EYEN = norm(lerp3(normalAt(headF, EYE), norm(sub(EYE, HC)), 0.4));
const MOUTH = onSurf(headF, HC, [0, -0.085, 0.2]);

// ---------------------------------------------------------------- tail
// Tail space: s backward from TB, h up. The tail is drawn as a 2D outline and puffed up into a pillow.
const tp = (s, h, x = 0) => [x, TB[1] + h, TB[2] - s];
// Each curl is a rolled lock. Its crease leaves the outline at angle `end` and winds clockwise inward over T turns.
const CURLS = [
  { c: [0.38, 0.44], R: 0.095, end: -2.05, T: 1.3, th: 0.095, grow: 0.2, out: 1.32 },
  { c: [0.425, 0.17], R: 0.09, end: -3.85, T: 1.3, th: 0.096, grow: 0.2, out: 1.34 },
];
const crR = (C, u) => 0.012 + (C.R - 0.012) * pow(max(1e-4, 1 - u / C.T), 0.7);
const turnOf = (C, ds, dh) => { const b = (C.end - atan2(dh, ds)) / (2 * PI); return b - Math.floor(b); };
function groove(C, s, h) {
  const ds = s - C.c[0], dh = h - C.c[1], r = hypot(ds, dh), base = turnOf(C, ds, dh); let best = 1;
  for (let k = 0; k <= 1; k++) {
    const u = base + k; if (u > C.T) continue;
    best = min(best, abs(r - crR(C, u)) * 0.9 + ss(C.T - 0.15, C.T, u) * 0.02);
  }
  return best;
}
// Outline of a curl: the tip of the roll hugs the crease, and further round the outline swells to full size.
const curlR = (C, u) => mix(crR(C, u), C.R * C.out, sqrt(ss(-0.02, C.grow, u)));
function curl2(C, s, h) {
  const ds = s - C.c[0], dh = h - C.c[1], r = hypot(ds, dh), u = turnOf(C, ds, dh);
  return (r - curlR(C, u)) * 0.9;
}
// Height profile across one turn of the roll, so each turn bulges between its creases.
function roll(C, s, h) {
  const ds = s - C.c[0], dh = h - C.c[1], r = hypot(ds, dh); let u = turnOf(C, ds, dh);
  if (r < crR(C, u)) u += 1;
  const ri = u > C.T ? 0 : crR(C, u), ro = u < 1 ? curlR(C, u) : crR(C, u - 1);
  const t = sat((r - ri) / max(0.01, ro - ri));
  return sin(t * PI);
}
const open0 = (C) => [C.c[0] + cos(C.end) * C.R, C.c[1] + sin(C.end) * C.R];
// lead-in crease that continues the spiral back down the stem
const lead = (C, from, k) => { const o = open0(C), a = C.end - 0.35; return [from, [o[0] - sin(a) * k, o[1] + cos(a) * k], o]; };
const STRANDS = [lead(CURLS[0], [0.15, 0.06], 0.17), [[0.1, -0.04], [0.27, -0.06], [0.39, 0.04]]];

// 2D tapered stroke through [s, h, r] points
function stroke2(pts) {
  const P = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[min(pts.length - 1, i + 2)];
    for (let k = 0; k < 6; k++) {
      const t = k / 6, cr = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      P.push([cr(0), cr(1), mix(b[2], c[2], t)]);
    }
  }
  P.push(pts[pts.length - 1]);
  return (s, h) => {
    let best = 1e9;
    for (let i = 0; i < P.length - 1; i++) {
      const [ax, ay, ar] = P[i], [bx, by, br] = P[i + 1], ex = bx - ax, ey = by - ay;
      const t = clamp(((s - ax) * ex + (h - ay) * ey) / (ex * ex + ey * ey), 0, 1);
      best = min(best, hypot(s - ax - ex * t, h - ay - ey * t) - mix(ar, br, t));
    }
    return best;
  };
}
// Puff a 2D outline into a rounded pillow of half thickness th.
function puff(d2, x, th, rnd = 0.09) {
  const e = max(0, d2 + rnd) / rnd, w = abs(x) / th;
  return (sqrt(e * e + w * w) - 1) * min(th, rnd);
}

function buildTail() {
  const stem = stroke2([[-0.08, 0.04, 0.05], [0.06, 0.0, 0.075], [0.17, 0.05, 0.09], [0.245, 0.16, 0.085], [0.285, 0.3, 0.075], [0.31, 0.42, 0.058], [0.36, 0.505, 0.055]]);
  const low = stroke2([[0.08, -0.01, 0.065], [0.21, -0.015, 0.085], [0.34, 0.03, 0.09], [0.44, 0.09, 0.08], [0.49, 0.17, 0.055]]);
  const web = stroke2([[0.28, 0.13, 0.09], [0.345, 0.26, 0.085], [0.36, 0.36, 0.07]]);
  return (x, y, z) => {
    const s = TB[2] - z, h = y - TB[1];
    const out = max(abs(x) - 0.12, -0.15 - s, s - 0.6, -0.15 - h, h - 0.6);
    if (out > 0.06) return out;
    const body = smin(stem(s, h), low(s, h), 0.04);
    let d = puff(body, x, mix(0.055, 0.085, ss(0, 0.2, s)), 0.1);
    d = smin(d, puff(web(s, h), x, 0.068, 0.08), 0.04);
    for (const C of CURLS) {
      const c2 = curl2(C, s, h);
      if (c2 > 0.06) { d = min(d, c2); continue; }
      const dc = puff(c2, x, C.th * (0.84 + 0.16 * sqrt(roll(C, s, h))), 0.1);
      d = smin(d, dc, 0.03);
    }
    return d;
  };
}
const TAILB = [tp(0, 0.01), tp(0.12, 0.01), tp(0.21, 0.08), tp(0.26, 0.18), tp(0.3, 0.3), tp(0.35, 0.43)];

// ---------------------------------------------------------------- ears
// Ear plane: A up along the ear, O outward, N facing forward.
const EA = norm([0.4, 1, -0.15]), EO = norm(cross(EA, [0.5, 0, 1])), EN = cross(EO, EA);
const ep = (o, a, n = 0) => madd(EAR0, EO, o, EA, a, EN, n);
// A soft, wing-like plume. +cu points toward the inner (leading) edge.
function plume(pts, o) {
  const pk = o.pk ?? 0.4;
  const env0 = (t) => (t < pk ? mix(o.base ?? 0.6, 1, sin((t / pk) * PI / 2)) : pow(max(0, 1 - pow((t - pk) / (1 - pk), o.full ?? 1.9)), o.tip ?? 0.62));
  const outer = (t) => o.W * env0(t), inner = (t) => o.W * (o.asym ?? 0.5) * env0(t);
  return sweep(pts.map((p) => ep(...p)), {
    up: EN, fixedUp: true, nu: 20, nv: o.nv, w: 1, h: 1,
    sec: (cu, sv, t) => {
      const w = cu > 0 ? inner(t) : outer(t), th = o.H * (0.45 + 0.55 * env0(t)) * (1 - 0.45 * t) * (1 + 0.4 * cu);
      return [cu * max(w, 4e-4), sv * max(th, 4e-4) + 0.014 * cu * cu * sin(PI * t)];
    },
    d: (cu, t, sv) => {
      const x = cu > 0 ? cu * inner(t) : cu * outer(t), edge = inner(t) * (o.lead ?? 0.15);
      const panel = max(x - edge, -x - outer(t) * 0.82, (0.2 - t) * 0.3, (t - 0.88) * 0.3, (0.15 - sv) * 0.04);
      const vein = abs(x - edge + 0.004) + max(0, 0.24 - t) * 0.2 + max(0, t - 0.72) * 0.2 + (sv < 0.2 || o.noVein ? 0.04 : 0);
      return [panel, vein, t, sv * 0.5 + 0.5];
    },
    w8: (t) => chainW(['ear0L', 'ear1L', 'ear2L'], t * (o.w1 ?? 2)),
    ao: (t) => mix(o.ao ?? 0.72, 1, ss(0.05, 0.4, t)),
  });
}

// ---------------------------------------------------------------- model
function model() {
  const M = new Model();
  M.bone('hips', 'root', SC).bone('head', 'hips', [0, 0.565, 0.04]).bone('jaw', 'head', add(HC, [0, -0.07, -0.02]));
  const F = frame(AD, AB), [U, W2] = F; // U toward bend
  const ap = (u, v, w) => madd(SH, U, u, W2, v, AD, w);
  M.bone2('armL', 'hips', SH).bone2('foreL', 'armL', ap(0, 0, 0.095)).bone2('handL', 'foreL', ap(0, 0, 0.155));
  M.bone2('legL', 'root', HIP).bone2('shinL', 'legL', KNEE).bone2('footL', 'shinL', ANK);
  M.bone2('ear0L', 'head', ep(0, 0)).bone2('ear1L', 'ear0L', ep(0.01, 0.09)).bone2('ear2L', 'ear1L', ep(0.03, 0.18));
  TAILB.forEach((p, i) => M.bone('tail' + i, i ? 'tail' + (i - 1) : 'hips', p));

  M.sdf('head', 'head', headAll, {
    lo: [-0.26, 0.4, -0.18], hi: [0.26, 0.91, 0.3], res: 0.005, tris: 4200, cross: 0.6,
    skin: (x, y, z) => { const jw = ss(-0.08, -0.14, y - HC[1]) * ss(0.04, 0.14, z - HC[2]); return [['head', 1 - jw], ['jaw', jw]]; },
  });

  // shell
  const S = SHELL;
  const chest = (x, y, z) => ell(x, y - 0.12, z - S.rimZ(x, y) - 0.03, 0.14, 0.11, 0.12);
  const front = (x, y, z) => smin(S.belly(x, y, z), chest(x, y, z), 0.05);
  const body = S.world((x, y, z) => smin(S.dome(x, y, z), front(x, y, z), 0.02));
  M.sdf('shell', 'shell', body, {
    lo: [-0.27, 0.08, -0.3], hi: [0.27, 0.64, 0.23], res: 0.0045, tris: 5600, skin: 'hips', cross: 0.55,
    attr: (x, y, z) => { const q = S.toL(x, y, z); return [q[2] - S.rimZ(q[0], q[1])]; },
  });
  M.mesh('rim', 'rim', S.rimGeo(80, 10), { skin: 'hips', occ: S.world(S.rimF) });

  // arm
  const armF = (() => {
    const a = cone(ap(0, 0, -0.06), ap(0, 0, 0.06), 0.055, 0.072), b = cone(ap(0, 0, 0.06), ap(0, 0, AL - 0.035), 0.072, 0.058);
    const palm = ellipsoid(ap(0, 0, AL - 0.03), [0.054, 0.06, 0.05], F);
    const fing = DIG.map(([u, v]) => cone(ap(u * 0.02, v * 0.026, AL - 0.02), ap(u * 0.03, v * 0.036, AL + 0.01), 0.025, 0.02));
    return (x, y, z) => smin(smin(smin(a(x, y, z), b(x, y, z), 0.03), palm(x, y, z), 0.03), min(fing[0](x, y, z), fing[1](x, y, z), fing[2](x, y, z)), 0.012);
  })();
  M.sdf('arm', 'limb', armF, {
    lo: [0.03, 0.3, -0.05], hi: [0.42, 0.58, 0.25], res: 0.0035, tris: 1500, mirror: true, cross: 0.5,
    skin: (x, y, z) => { const t = dot(sub([x, y, z], SH), AD), f = ss(0.045, 0.145, t), h = ss(0.12, 0.2, t); return [['armL', 1 - f], ['foreL', f * (1 - h)], ['handL', f * h]]; },
  });
  M.mesh('claws', 'claw', merge(...DIG.map(([u, v]) => claw(ap(u * 0.031, v * 0.037, AL + 0.018), norm(madd(AD, U, u * 0.3, W2, v * 0.3)), 0.05, 0.021, { bend: norm(madd(U, W2, -v * 0.5)), curve: 0.25 }))), { skin: 'handL', mirror: true });

  // leg
  const yaw = 0.3, fp = (x, y, z) => [ANK[0] + cos(yaw) * x + sin(yaw) * z, y, ANK[2] - sin(yaw) * x + cos(yaw) * z];
  const legF = (() => {
    const a = cone(add(HIP, [-0.03, 0.06, -0.025]), HIP, 0.055, 0.075), b = cone(add(HIP, [0.012, -0.02, 0.01]), add(ANK, [0, 0.01, 0.005]), 0.092, 0.072);
    const foot = ellipsoid(fp(0, 0.042, 0.025), [0.076, 0.054, 0.086], [[cos(yaw), 0, -sin(yaw)], [0, 1, 0], [sin(yaw), 0, cos(yaw)]]);
    const toes = [-1, 0, 1].map((i) => cone(fp(i * 0.034, 0.03, 0.07), fp(i * 0.05, 0.014, i ? 0.118 : 0.132), 0.026, 0.011));
    return (x, y, z) => {
      let d = smin(smin(a(x, y, z), b(x, y, z), 0.03), foot(x, y, z), 0.04);
      d = smin(d, min(toes[0](x, y, z), toes[1](x, y, z), toes[2](x, y, z)), 0.014);
      return smax(d, -y, 0.012);
    };
  })();
  M.sdf('leg', 'limb', legF, {
    lo: [0.0, -0.012, -0.1], hi: [0.3, 0.34, 0.24], res: 0.0035, tris: 1700, mirror: true, cross: 0.5,
    skin: (x, y) => { const s = ss(KNEE[1] + 0.06, KNEE[1] - 0.05, y), f = ss(ANK[1] + 0.05, ANK[1] - 0.035, y); return [['legL', 1 - s], ['shinL', s * (1 - f)], ['footL', s * f]]; },
  });

  // ears
  const ears = merge(
    plume([[-0.01, -0.06, 0], [-0.014, 0.05, 0.008], [-0.006, 0.15, 0.006], [0.025, 0.24, -0.004], [0.08, 0.305, -0.018]], { W: 0.095, H: 0.042, nv: 26, base: 0.7, pk: 0.42, asym: 0.52 }),
    plume([[0.0, -0.06, -0.01], [0.035, 0.03, -0.014], [0.075, 0.12, -0.02], [0.118, 0.205, -0.028]], { W: 0.07, H: 0.034, nv: 18, w1: 1.6, noVein: true, lead: 0.5, base: 0.75, pk: 0.45, full: 2.2, tip: 0.55 }),
  );
  M.mesh('ears', 'fur', ears, { mirror: true });

  const tailF = buildTail();
  M.sdf('tail', 'fur', tailF, {
    lo: [-0.14, 0.06, -0.7], hi: [0.14, 0.8, 0.06], res: 0.0055, tris: 5600, cross: 0.5,
    attr: (x, y, z) => { const s = TB[2] - z, h = y - TB[1]; return [0.04, 0.04, sat(s / 0.6), 1, 1, sat(h / 0.6)]; },
    skin: (x, y, z) => {
      const s = TB[2] - z, h = y - TB[1];
      let c = clamp(s / 0.12, 0, 2); c = mix(c, 2 + clamp((h - 0.02) / 0.13, 0, 3), ss(0.16, 0.3, s));
      return chainW(['tail0', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'], c);
    },
  });
  return M;
}

// ---------------------------------------------------------------- shading
const gl = (C) => `vec4(${[C.c[0], C.c[1], C.end, C.R].map(f5).join(',')}), ${f5(C.T)}`;
const glsl = shellGLSL(SHELL) + eyeGLSL(EYE, EYEN) + /* glsl */`
const vec3 HC = ${v3(HC)}, TB = ${v3(TB)};
const vec3 HOLE_A = ${v3(SH)}, HOLE_L = ${v3(HIP)}, HOLE_N = vec3(0.,.565,.04);
float groove(vec2 s, vec4 G, float T){
  vec2 d=s-G.xy; float r=length(d), base=fract((G.z-atan(d.y,d.x))/6.2831853), best=1.;
  for(int k=0;k<=1;k++){
    float u=base+float(k); if(u>T) continue;
    float R=.01+(G.w-.01)*pow(max(1.-u/T,1e-4),.7);
    best=min(best,abs(r-R)*.9+smoothstep(T-.15,T,u)*.02);
  }
  return best;
}
float strand(vec2 p, vec2 a, vec2 b, vec2 c){
  float best=1., bt=0.; vec2 prev=a;
  for(int i=1;i<=10;i++){ float t=float(i)/10.; vec2 q=mix(mix(a,b,t),mix(b,c,t),t); float k=segT(p,prev,q); float d=length(p-mix(prev,q,k)); if(d<best){best=d;bt=(float(i-1)+k)/10.;} prev=q; }
  return best-0.004*min(1.,bt*2.5);
}
const vec2 ES = vec2(.04, .056);
float eyeShape(vec2 e){
  vec2 p=e; p.x*=1.+.12*clamp(p.y/ES.y,-1.,1.);
  float d=ell(p, ES);
  return smaxf(d, -(e.y+ES.y*.86)-e.x*.12-5.*e.x*e.x, .02);
}
vec3 paintFace(vec3 col, vec3 p, float px){
  vec3 q=p-HC; if(q.z<-.02) return col;
  float side=q.x<0.?-1.:1.;
  vec3 m=vec3(abs(p.x),p.y,p.z)-EYE;
  vec2 e=vec2(dot(m,EX),dot(m,EY)); e*=1.+3.*dot(e,e); e/=1.2;
  float near=step(abs(dot(m,EN)),.1);
  float open=uMouth.x, det=uEye.w, sur=uMisc.z;
  vec2 bq=(e-vec2(.03,-.062))/vec2(.03,.016);
  col=mix(col, vec3(.95,.40,.55), exp(-dot(bq,bq))*uMisc.y*near*.4);
  float special=max(max(uExpr.x,uExpr.y),max(uExpr.z,uExpr.w));
  if(near>.5 && abs(e.x)<.1 && abs(e.y)<.11){
    float w=px/1.12;
    float blink=max(uEye.z, smoothstep(0.,.6,special));
    vec2 es=e/(1.+.07*sur);
    float d=eyeShape(es);
    // the brow always slants down toward the nose
    float slant=mix(.8,.95,det)*(1.-sur*.7);
    float lidY=mix(.026-.009*det+.03*sur, -.026, blink);
    float lidLine=lidY+slant*es.x*(1.-blink*.8)-mix(2.,-6.,blink)*es.x*es.x;
    float lid=es.y-lidLine;
    float low=-(es.y-(-ES.y*1.1+det*.012+blink*.03));
    float vis=max(d,max(lid,low));
    float show=1.-smoothstep(.85,.98,blink);
    float ow=mix(.0022,.004,smoothstep(-.03,.04,es.y));
    float outer=aaW(vis-ow,w)*show, inner=aaW(vis,w)*show;
    // heavy upper lash that runs a little past the inner corner
    float lx=es.x; float lash=abs(es.y-lidLine-.002)-mix(.0055,.003,smoothstep(-.03,.05,lx))*(1.+det*.3);
    lash=max(lash, d-.005);
    outer=max(outer, aaW(lash,w)*show);
    vec3 ec=vec3(.96,.96,1.) * mix(.72,1.,smoothstep(0.,.02,-max(lid,d)));
    vec2 lk=vec2(uEye.x*side,uEye.y)*vec2(.01,.008);
    vec2 ip=es-vec2(-.009,-.004)-lk;
    float isc=1.-.2*sur-.05*det;
    vec2 ir=vec2(.024,.05)*isc;
    float id=ell(ip,ir);
    vec3 iris=mix(uIris*.35,uIris,smoothstep(.035,-.005,ip.y));
    iris=mix(iris,uIris2,smoothstep(-.012,-.03,ip.y-10.*ip.x*ip.x));
    iris=mix(iris,uIris*.35,smoothstep(-.005,-.001,id)*.8);
    ec=mix(ec,iris,aaW(id,w));
    ec=mix(ec,vec3(.02,.008,.01),aaW(ell(ip-vec2(0.,.006),vec2(.0115,.032)*isc),w*1.3));
    vec2 hp=vec2(ip.x*side,ip.y);
    float h1=aaW(ell(hp-vec2(.006,.012-det*.006),vec2(.0075,.009)),w), h2=aaW(length(hp-vec2(-.008,-.026))-.0035,w);
    ec=mix(ec,vec3(1.05),max(h1,h2*.8));
    col=mix(col,INK,outer); col=mix(col,ec,inner);
    gFlat=max(gFlat,max(inner*.8,outer*.5)); gEmit=max(gEmit,max(h1,h2*.6)*inner);
    col=exprEyes(col,e-vec2(0.,-.004),side,.9,w,smoothstep(.72,.95,blink)*(1.-smoothstep(.3,.7,special)));
  }
  vec2 fc=vec2(atan(q.x,q.z)*.19,q.y), fm=vec2(abs(fc.x),fc.y);
  const float MY=-.088; float rnd=uMouth.w;
  float nd=ell(rot(-.4)*(fm-vec2(.016,MY+.026+open*.006)),vec2(.0024,.0042));
  col=mix(col,uSkinDeep*.28,aaW(nd,px)*.7);
  float mw=mix(.125*uMouth.y*(1.-.2*open),.06,rnd);
  float x=fm.x,u=clamp(x/mw,0.,1.),u2=u*u,sm=uMouth.z;
  float beak=-.011*max(0.,1.-x/.024)*(1.-rnd)*(1.-.6*open);
  float line=MY+beak+sm*.016*u2*(1.-rnd)+.01*u2*u2*u2*max(sm,0.)*(1.-rnd)*(1.-open);
  float H=open*mix(.062,.08,rnd), prof=sqrt(max(0.,1.-u*u));
  float base=line+open*.005, top=base+H*mix(.18,.5,rnd)*prof, bot=base-H*mix(.9,.55,rnd)*prof;
  float inside=max(max(fc.y-top,bot-fc.y),x-mw);
  float lw=mix(.003,.0018,u2)+open*.0007;
  float edge=x>mw?length(vec2(x-mw,fc.y-top)):min(abs(fc.y-top),abs(fc.y-bot));
  vec3 mline=vec3(.03,.03,.1);
  float fill=aaW(inside,px)*smoothstep(.02,.1,open);
  float depth=clamp((top-fc.y)/max(top-bot,1e-3),0.,1.);
  vec3 mc=mouthIn(depth, ell(vec2(fc.x,fc.y-(MY+.005-H*mix(.95,.62,rnd))),vec2(mw*.66,H*.48+1e-3)), px);
  col*=1.-.12*open*(1.-smoothstep(0.,.012,inside))*(1.-fill);
  col=mix(col,mc,fill);
  col=mix(col,mline,aaW(edge-lw,px));
  // fangs
  float fx=mw*.66, fu=fx/mw, fy=MY+sm*.016*fu*fu*(1.-rnd)+.01*pow(fu,6.)*max(sm,0.)*(1.-rnd)*(1.-open)+open*.005+H*mix(.18,.5,rnd)*sqrt(1.-fu*fu)+.002;
  float fd=tri(fm,vec2(fx-.011,fy+.001),vec2(fx+.011,fy+.001),vec2(fx+.001,fy-.024))-.001;
  float fv=1.-smoothstep(.3,.7,rnd);
  col=mix(col,mline,aaW(fd-.0026,px)*fv*step(fc.y,fy+.001));
  float ff=aaW(max(fd,fc.y-fy-.001),px)*fv;
  col=mix(col,vec3(.97,.97,1.),ff);
  gFlat=max(gFlat,max(fill*.6,ff*.6));
  return col;
}
float bellyLines(vec2 b){
  float x=abs(b.x), y=b.y;
  float y1=-.005+1.3*x*x, yj=-.125;
  float d=abs(y-y1);
  d=min(d,max(x,yj-y));
  d=min(d,seg(vec2(x,y),vec2(0.,yj),vec2(.2,yj-.11)));
  return d;
}
vec3 paint(int part, vec3 p, vec3 col, vec2 D, vec4 A, float px){
  if(part==0) return paintFace(col,p,px);
  if(part==1){
    vec3 q=shellL(p);
    if(D.x<0.) col=paintScutes(q,px,.004,1.);
    else {
      vec2 b=q.xy; float d=bellyLines(b);
      col=uBelly*mix(.86,1.03,smoothstep(0.,.03,d));
      float ln=aaW(d-.0026,px); col=mix(col,uBellyLine,ln);
      vec2 gb=vec2(bellyLines(b+vec2(.002,0.))-d,bellyLines(b+vec2(0.,.002))-d)/.002;
      gBump=vec3(-gb*(1.-smoothstep(0.,.014,d))*.5,0.); gGloss=.12*(1.-ln); gGlossP=18.; gSheen=.2;
    }
    if(uX.x>0.){
      vec3 mq=vec3(abs(p.x),p.y,p.z);
      float hd=min(min(length(mq-HOLE_A-vec3(.04,0.,-.04))-.055,length(mq-HOLE_L-vec3(.04,-.04,-.04))-.06),min(length(p-HOLE_N-vec3(0.,0.,-.03))-.08,length(p-TB)-.065));
      float k=aaW(hd,px)*uX.x; col=mix(col,vec3(.13,.08,.06),k); gGloss*=1.-k; gSheen*=1.-k; gBump*=1.-k;
    }
    return col;
  }
  if(part==2){ gGloss=.25; gGlossP=24.; gSheen=.4; return uRimC*mix(.9,1.,A.x); }
  if(part==5){ gGloss=.5; gGlossP=40.; gSheen=.6; return uClaw*mix(.8,1.05,A.x); }
  if(part==6){
    gGloss=.05; gSheen=.2; gSoft=1.;
    if(A.z>.5){
      vec2 s=vec2(TB.z-p.z,p.y-TB.y);
      float g=min(groove(s,${gl(CURLS[0])}),groove(s,${gl(CURLS[1])}));
      float k=smoothstep(.02,.045,abs(p.x));
      col=mix(uAcc,uAcc2,.45*(1.-smoothstep(.05,.35,s.x))+.3*smoothstep(.1,-.8,vBN.y));
      float s0=strand(s,${STRANDS[0].map(v2).join(',')});
      col=mix(col,uAcc2,max(1.-smoothstep(0.,.035,g),1.-smoothstep(0.,.03,s0))*k*.8);
      float st=min(s0,strand(s,${STRANDS[1].map(v2).join(',')})+.0015);
      col=mix(col,uAcc3*.62,max(aaW(g-.004,px),aaW(st,px))*k*.9);
      return col;
    }
    col=mix(uAcc,uAcc2,aaW(D.x,max(px,.008))*.85);
    return mix(col,uAcc3*.75,aaW(D.y-.0028,px)*.85);
  }
  return col;
}`;

// ---------------------------------------------------------------- animation
const { out, back, snap } = E, ein = E.in;
const WIND = { hz: -0.07, hy: -0.05, sq: 0.1, pitch: -0.18, yaw: -0.5, hyaw: 0.4, hp: 0.1, azR: 0.0, elR: 0.1, bdR: 1.0, twR: 1.3, azL: 1.0, elL: -0.1, bdL: 0.5, fzL: 0.06, fzR: -0.06, det: 1, smile: -0.2, open: 0.1, tpitch: 0.2, tyaw: -0.4, ear: -0.6 };
const STRIKE = { hz: 0.16, hy: -0.02, y: 0.03, sq: -0.08, pitch: 0.4, yaw: 0.55, hyaw: -0.45, hp: -0.25, hfwd: 0.02, azR: 1.4, elR: 0.05, bdR: 0.15, twR: 1.5, wrR: 0.3, azL: 0.1, elL: -0.4, bdL: 0.6, fzL: 0.1, fzR: -0.1, fyR: 0.04, fpR: 0.4, det: 1, open: 0.8, smile: 0.1, tpitch: 0, tyaw: 0.5, ear: -0.3 };
const FOLLOW = { hz: 0.14, y: 0, sq: 0.06, pitch: 0.32, yaw: 0.6, hyaw: -0.5, azR: 1.6, elR: -0.35, bdR: 0.4, fyR: 0, fpR: 0, open: 0.5 };
const RECOIL = { hz: 0.05, hy: -0.03, sq: 0, pitch: 0.1, yaw: 0.1, hyaw: -0.1, hp: -0.08, hfwd: 0, az: 0.6, el: -0.4, bd: 0.6, wrR: 0, tw: 0.8, fz: 0, open: 0.1, tyaw: -0.2, ear: 0 };
const attack = track([[0, null], [0.28, WIND, out], [0.42, STRIKE, snap], [0.55, FOLLOW, out], [0.78, RECOIL], [1, null]]);
const attackFast = track([[0, WIND], [0.18, STRIKE, snap], [0.38, FOLLOW, out], [0.7, RECOIL], [1, null]]);
const INHALE = { hz: -0.05, hy: 0, sq: -0.08, puff: 1, cheek: 1, pitch: -0.2, hp: -0.15, az: 0.2, el: -0.1, bd: 0.6, open: 0.25, round: 1, smile: 0, det: 0.8, tpitch: 0.25, fzL: 0.06, fzR: -0.06, ear: 0.4 };
const FIRE = { hz: 0.07, hy: -0.04, sq: -0.05, puff: -0.3, cheek: 0.2, pitch: 0.3, hp: -0.28, hfwd: 0.04, az: 0.05, el: -0.35, bd: 0.3, open: 1, round: 0.85, smile: 0, det: 1, tpitch: 0.1, fzL: 0.08, fzR: -0.08, tyaw: 0, ear: -0.5 };
const HOLD = { hz: 0.02, sq: 0.02, pitch: 0.22, hp: -0.22, hfwd: 0.035, puff: 0, cheek: 0 };
const shoot = track([[0, null], [0.26, INHALE], [0.36, FIRE, out], [0.48, HOLD], [0.78, { hz: 0 }], [1, null]]);
const shootFast = track([[0, { ...FIRE, open: 0.6, pitch: 0.1 }], [0.08, FIRE, out], [0.25, HOLD], [0.8, { hz: 0 }], [1, null]]);

const intro = track([
  [0, { y: 0.16, sq: -0.12, pitch: -0.1, hp: -0.1, az: 0.3, el: 0.5, bd: 0.3, fy: 0.05, fp: 0.4, open: 0.4, ear: 0.6, tpitch: -0.2 }],
  [0.1, { y: 0, sq: -0.08, el: 0.2, fy: 0, fp: 0 }, ein],
  [0.2, { sq: 0.16, hy: -0.06, pitch: 0.25, hp: 0.12, az: 0.5, el: -0.6, fx: 0.03, tpitch: 0.2, open: 0, blink: 0.8, ear: -0.5 }, out],
  [0.34, { sq: 0.05, hy: -0.05, pitch: 0.15, hp: -0.1, blink: 0, det: 0.8 }],
  [0.5, { sq: -0.06, hy: -0.02, pitch: -0.08, yaw: 0.3, hyaw: -0.3, hp: -0.12, hroll: 0.08, azL: 0.9, elL: 0.15, bdL: 0.7, twL: 1.2, azR: 0.1, elR: -0.2, bdR: 0.8, twR: 1.2, open: 0.85, smile: 0.8, det: 0.6, tpitch: 0.3, tyaw: 0.5, twag: 0.8, ear: 0.6 }, back],
  [0.8, { sq: 0, open: 0.6, elL: 0.25 }],
  [1, null],
]);
const charge = track([
  [0, null],
  [0.25, { hy: -0.06, sq: 0.08, pitch: 0.12, hp: 0.05, az: 0.7, el: -0.5, bd: 1.2, tw: 0.8, fx: 0.035, det: 1, smile: -0.3, open: 0.15, puff: 0.6, glow: 0.6, tpitch: 0.3, tcurl: 0.4, ear: -0.3 }, out],
  [0.8, { hy: -0.04, sq: -0.02, pitch: -0.08, hp: -0.12, el: -0.2, puff: 1, cheek: 0.6, glow: 1, open: 0.35, ear: 0.5 }],
  [1, null],
]);
const hit = track([
  [0, null],
  [0.1, { hz: -0.1, hy: 0, sq: 0.14, pitch: -0.35, roll: 0.12, hp: -0.28, hroll: 0.15, az: 0.8, el: 0.2, bd: 0.4, fzL: 0.08, fyL: 0.05, fpL: -0.3, hurt: 1, open: 0.55, smile: -0.8, wide: 0.8, det: 0, tpitch: -0.2, ear: -0.6 }, out],
  [0.4, { hz: -0.08, sq: -0.04, pitch: -0.22, hp: -0.12, el: 0 }],
  [0.7, { hz: -0.02, hy: -0.04, sq: 0.05, pitch: 0.1, roll: 0, hp: 0.1, hroll: 0, az: 0.5, el: -0.5, fzL: 0, fyL: 0, fpL: 0, hurt: 0, det: 0.6, open: 0.1, smile: -0.2, ear: 0 }],
  [1, null],
]);
const DOWN = { y: -0.3, z: 0.12, flip: -1.68, spin: 0.3, sq: 0, hx: 0, hy: 0, hz: 0, pitch: 0, roll: 0, yaw: 0, free: 1, hp: -0.15, hyaw: 0.25, hroll: 0.15, az: -0.4, el: 0.15, bd: 0.3, tw: 0.5, fx: 0.06, fy: 0.02, fz: 0.0, fp: 0.3, tyaw: 0, tpitch: 0, tcurl: 0, twag: 0, tlay: 1, dizzy: 1, hurt: 0, det: 0, open: 0.35, round: 0.5, smile: 0, wide: 0.7, ear: -0.2 };
const faint = track([
  [0, null],
  [0.1, { pitch: -0.2, hp: -0.25, sq: 0.08, hurt: 1, det: 0, open: 0.4, smile: -0.6, el: 0, az: 0.6 }, out],
  [0.45, { pitch: -0.05, hp: 0.1, sq: 0, hurt: 0, dizzy: 1, el: -0.9, az: 0.3, bd: 0.1, open: 0.3, round: 0.4, ear: -0.6, tlay: 0.25 }],
  [0.74, { ...DOWN, sq: -0.05, el: 0.4, az: 0.7, fz: 0.1 }, ein],
  [0.8, { sq: 0.08, az: 0.1, el: 0.2, fz: 0.06 }, out],
  [0.9, { sq: -0.02, y: -0.1, flip: -1.6, fzL: 0.1, fzR: 0.09 }],
  [1, DOWN],
]);
const guard = track([
  [0, null],
  [0.07, { sq: -0.05, hy: 0.01, sur: 0.8, det: 0, el: 0, open: 0.3, round: 1 }, out],
  [0.2, { hide: 1, y: 0.03, hy: 0, pitch: 0, yaw: 0, roll: 0, flip: 1.0, sq: 0.05, sur: 0, open: 0, free: 0.3 }, out],
  [0.3, { y: -0.3, flip: 1.5, sq: 0.12 }, ein],
  [0.4, { y: -0.17, sq: -0.04 }],
  [0.62, { y: -0.3, sq: 0 }],
  [0.74, { hide: 0, y: 0.1, flip: 0, sq: -0.12, free: 0, el: 0.4, az: 0.4, fy: 0.04, det: 0.6, open: 0.6, round: 0, smile: 1, pitch: -0.1, hp: -0.15, ear: 0.6 }, out],
  [0.86, { y: 0, sq: 0.1, fy: 0, el: -0.4, pitch: 0.08, hp: 0, open: 0.2, ear: 0 }, ein],
  [1, null],
]);
const taunt = track([
  [0, null],
  [0.2, { spin: 2.2, yaw: 0.15, hyaw: -1.0, pitch: 0.2, hp: -0.1, hroll: -0.12, hy: -0.03, az: 0.6, el: -0.5, bd: 1.1, tyaw: 0.4, tpitch: 0.3, twag: 1.6, det: 0.5, open: 0.5, smile: 1 }, back],
  [0.8, { spin: 2.25 }],
  [1, null],
]);
const happy = track([[0, null], [0.1, { hy: -0.05, sq: 0.12, pitch: 0.12, hp: 0.1, az: 0.3, el: -0.8, happy: 1, det: 0, smile: 1, open: 0.4, blush: 0.8, twag: 1, tpitch: 0.2 }], [0.9, {}], [1, null]]);

const clips = {
  intro: { dur: 1.4, fn: (P, u) => { intro(P, u); P.sq += 0.03 * ring(u, 0.2, 40, 10); P.y = max(0, P.y); } },
  attack: { dur: 0.8, fn: (P, u, t, o) => (o.fast ? attackFast : attack)(P, u) },
  shoot: { dur: 1.1, fn: (P, u, t, o) => {
    (o.fast ? shootFast : shoot)(P, u);
    const a = o.fast ? 0.08 : 0.36, k = env(u, a, a + 0.05, 0.75, 0.85), kick = u > a ? Math.exp(-(u - a) * 14) : 0;
    P.hz -= 0.05 * kick; P.pitch -= 0.1 * kick; P.hz += sin(t * 55) * 0.005 * k; P.hp += sin(t * 47) * 0.02 * k;
    P.elL += sin(t * 40) * 0.05 * k; P.elR += cos(t * 43) * 0.05 * k; P.open += sin(t * 30) * 0.06 * k; P.ear += sin(t * 35) * 0.15 * k;
  } },
  charge: { dur: 1.0, fn: (P, u, t) => { charge(P, u); const k = env(u, 0.15, 0.3, 0.8, 1); P.hx += sin(t * 70) * 0.005 * k; P.roll += sin(t * 53) * 0.02 * k; P.glow *= 0.8 + 0.2 * sin(t * 20); P.elL += sin(t * 60) * 0.05 * k; P.elR += sin(t * 64) * 0.05 * k; } },
  hit: { dur: 0.6, fn: (P, u, t, o) => { hit(P, u); P.roll += sin(t * 45) * 0.07 * (1 - u) * (0.5 + o.power); } },
  faint: { dur: 1.4, hold: true, fn: (P, u, t) => { faint(P, u); const k = env(u, 0.08, 0.18, 0.45, 0.58); P.roll += sin(u * 28) * 0.13 * k; P.hroll += cos(u * 28) * 0.2 * k; P.hx += sin(u * 28) * 0.03 * k; if (u >= 1) { P.fzL += max(0, sin(t * 2.2)) * 0.02; P.puff = sin(t * 2) * 0.3; } } },
  happy: { dur: 1.8, fn: (P, u, t) => {
    happy(P, u); const k = env(u, 0.08, 0.14, 0.86, 0.94);
    const ph = sat((u - 0.1) / 0.8) * 2, n = min(1, Math.floor(ph)), f = ph - n, air = arc(f, 0.2, 0.9);
    const crouch = f < 0.2 ? sin((f / 0.2) * PI) : f > 0.9 ? sin(((f - 0.9) / 0.1) * PI) * 0.6 : 0, side = n ? -1 : 1;
    P.y += air * (n ? 0.24 : 0.16) * k; P.sq += (crouch * 0.08 - air * 0.12) * k - 0.08 * k; P.hy += (-crouch * 0.02 + air * 0.06) * k;
    P.pitch -= air * 0.22 * k; P.hp -= air * 0.25 * k; P.roll += side * 0.12 * air * k; P.hroll += side * 0.14 * air * k;
    if (n === 1) P.spin += ss(0.2, 0.9, f) * PI * 2;
    const up = ss(0.15, 0.4, f) * (1 - ss(0.85, 1, f));
    P.elL += (up * 1.3 + sin(t * 25) * 0.12) * k; P.elR += (up * 1.3 + cos(t * 25) * 0.12) * k; P.open += up * 0.5 * k; P.ear += air * 0.7 * k;
    P.fyL += air * (side > 0 ? 0.06 : 0.03) * k; P.fyR += air * (side > 0 ? 0.03 : 0.06) * k; P.fpL += air * 0.4 * k; P.fpR += air * 0.4 * k;
  } },
  guard: { dur: 1.6, fn: (P, u, t) => { guard(P, u); const k = env(u, 0.3, 0.36, 0.55, 0.64); P.spin += ss(0.28, 0.66, u) * PI * 4; P.roll += sin(t * 22) * 0.06 * k; P.sq += 0.04 * ring(u, 0.86, 60, 20); } },
  taunt: { dur: 1.5, fn: (P, u, t) => { taunt(P, u); const k = env(u, 0.15, 0.25, 0.78, 0.9); P.yaw += sin(t * 14) * 0.14 * k; P.hx += sin(t * 14) * 0.02 * k; P.roll += sin(t * 14) * 0.07 * k; P.hy += abs(sin(t * 7)) * 0.012 * k; P.y += arc(u, 0.02, 0.2) * 0.07 + arc(u, 0.8, 0.98) * 0.05; } },
};

const look = track([[0, null], [0.15, { hyaw: 0.7, yaw: 0.15, hroll: 0.08, hp: -0.06, ex: 0.9, ear: 0.4 }], [0.4, { hyaw: 0.75 }], [0.58, { hyaw: -0.7, yaw: -0.15, hroll: -0.1, ex: -0.9 }], [0.82, { hyaw: -0.75 }], [1, null]]);
const scratch = track([[0, null], [0.2, { azR: 0.5, elR: 0.5, bdR: 1.2, twR: 1.3, hroll: 0.3, hp: 0.12, hup: -0.02, roll: 0.08, hx: 0.012, happy: 1, smile: 0.9, open: 0.25, earR: -0.4 }], [0.8, {}], [1, null]]);
const shadow = track([[0, null], [0.15, { hy: -0.04, pitch: 0.12, az: 0.9, el: -0.2, bd: 1.2, tw: 1.2, det: 0.9, smile: 0.2, fx: 0.03 }],
  [0.28, { yaw: -0.4, hyaw: 0.35, azL: 1.5, elL: 0.05, bdL: 0.1, hz: 0.04, open: 0.3 }, snap], [0.4, { yaw: 0, hyaw: 0, azL: 0.9, elL: -0.2, bdL: 1.2, hz: 0, open: 0 }],
  [0.52, { yaw: 0.4, hyaw: -0.35, azR: 1.5, elR: 0.05, bdR: 0.1, hz: 0.04, open: 0.3 }, snap], [0.64, { yaw: 0, hyaw: 0, azR: 0.9, elR: -0.2, bdR: 1.2, hz: 0, open: 0 }],
  [0.78, { yaw: -0.5, hyaw: 0.4, azL: 1.5, elL: 0.2, bdL: 0.1, hz: 0.06, open: 0.6, pitch: 0.2 }, snap], [1, null]]);
const flick = track([[0, null], [0.2, { hroll: 0.15, earL: -0.8 }], [0.35, { earL: 0.6 }, back], [0.5, { hroll: -0.15, earL: 0, earR: -0.8 }], [0.65, { earR: 0.6 }, back], [1, null]]);
const fidgets = {
  look: { dur: 3.2, fn: look },
  scratch: { dur: 2.4, fn: (P, u, t) => { scratch(P, u); const k = env(u, 0.2, 0.3, 0.7, 0.8); P.bdR += sin(t * 26) * 0.25 * k; P.elR += sin(t * 26) * 0.06 * k; P.earR += sin(t * 26) * 0.15 * k; } },
  shadow: { dur: 2.0, fn: shadow },
  flick: { dur: 1.4, fn: flick },
};

function loco(P, { t, m, b, idle, ph, sd, turn, lead, rear }) {
  const br = sin(t * 2.4), sh = sin(t * 0.8) * 0.7 + sin(t * 0.33 + 1) * 0.3;
  P.sq += br * 0.01 * idle; P.puff += br * 0.3 * idle; P.hy += br * 0.004;
  P.hx += sh * 0.012 * idle; P.roll -= sh * 0.03 * idle; P.hroll += sh * 0.05 * idle;
  P.hp += sin(t * 2.4 - 0.8) * 0.02; P.hyaw += sin(t * 0.5) * 0.08 * idle;
  P.elL += sin(t * 2.4 - 1) * 0.05; P.elR += sin(t * 2.4 - 1.3) * 0.05;
  P.tyaw += sin(t * 1.5) * 0.15; P.tcurl += sin(t * 2.4 - 1.5) * 0.12; P.ear += sin(t * 2.4 - 1.2) * 0.08;
  if (b > 0.001) {
    const bb = abs(sin(t * 5)), tb = sd * b * turn;
    P.hy += (-0.03 + bb * 0.015) * b; P.sq += (0.025 - bb * 0.04) * b; P.pitch += 0.1 * b; P.hp -= 0.1 * b;
    P.yaw += 0.3 * tb; P.hyaw += 0.3 * tb; P.ex -= 0.8 * tb;
    P['az' + lead] += 0.5 * b; P['az' + rear] += 0.0 * b;
    P['el' + lead] += (0.6 + bb * 0.08) * b; P['el' + rear] += (0.5 + bb * 0.08) * b; P.bdL += 0.5 * b; P.bdR += 0.5 * b; P.twL += 0.5 * b; P.twR += 0.5 * b;
    P.fxL += 0.025 * b; P.fxR += 0.025 * b; P['fz' + lead] += 0.05 * b; P['fz' + rear] -= 0.05 * b;
    P.det += 0.5 * b; P.smile -= 0.2 * b; P.tpitch += 0.1 * b; P.tyaw += (0.35 + 0.45 * sd) * b;
  }
  if (m > 0.001) {
    const s = sin(ph), co = cos(ph), bounce = abs(co);
    P.y += bounce * 0.035 * m; P.sq += (0.05 - bounce * 0.1) * m;
    P.roll += s * 0.1 * m; P.hx -= s * 0.018 * m; P.yaw += s * 0.16 * m;
    P.pitch += 0.2 * m; P.hp -= (0.16 + sin(ph * 2 - 1) * 0.04) * m; P.hroll -= sin(ph - 0.6) * 0.08 * m; P.hyaw -= s * 0.12 * m;
    P.fzL += co * 0.07 * m; P.fzR -= co * 0.07 * m; P.fyL += max(0, -s) * 0.05 * m; P.fyR += max(0, s) * 0.05 * m;
    P.fpL -= co * 0.3 * m; P.fpR += co * 0.3 * m;
    P.azL += (0.1 - co * 0.45) * m; P.azR += (0.1 + co * 0.45) * m; P.elL += 0.4 * m; P.elR += 0.4 * m; P.bdL += 0.5 * m; P.bdR += 0.5 * m;
    P.tyaw += (0.35 - sin(ph - 1) * 0.3) * m; P.tpitch += (-0.1 + sin(ph * 2 - 1.2) * 0.1) * m; P.ear -= 0.5 * m;
    P.open += 0.2 * m; P.smile += 0.3 * m;
  }
}

export default turtle({
  id: 'wartortle', size: 1.35, height: 1.04, radius: 0.36, center: 0.5, mouth: add(MOUTH, [0, -0.01, 0.01]), model, glsl,
  pal: {
    normal: { skin: 0x93a6f2, deep: 0x6a7cdc, shell: 0xa35e36, shell2: 0xbf7a46, groove: 0x55291a, rim: 0xf6efdc, belly: 0xf3dc94, bellyLine: 0xa98448, iris: 0x9a4a1c, iris2: 0xe08a3a, claw: 0xfbf8f0, acc: 0xf2f8ff, acc2: 0xb4d8f4, acc3: 0x6f94c8, line: 0x2c3270, lineShell: 0x4a2418, line3: 0x4a5c96 },
    shiny: { skin: 0xb09ae8, deep: 0x8670c8, shell: 0x8a7a4a, shell2: 0xa89860, groove: 0x443a20, belly: 0xf6c896, bellyLine: 0xb07a50, acc: 0xeefaf0, acc2: 0xa8e0c0, acc3: 0x5c9c80, line: 0x3c2c6a, lineShell: 0x3a3018, line3: 0x3c7060 },
  },
  rig: { pivot: SC, armDir: AD, armBend: AB, maxEl: 0.7, wrist: 0.3, tailLen: 0.4, tailW: [0.3, 0.3, 0.2, 0.1, 0.05, 0.05], curlW: [0, 0, 0.05, 0.1, 0.15, 0.2], tailLay: [-0.766, 1.352, 0.171] },
  anim: { rest: { az: 0.5, el: -0.62, bd: 0.4, tw: 0.9, tyaw: -0.35, smile: 0.5 }, cadence: [8, 13], loco, clips, fidgets },
});
