// Tauros: a hot-tempered wild bull that paws the ground, lashes its three tails and charges head down.
import * as THREE from 'three';
import { mon, TAU, V, arr, f, g3, sat, env, pulse, curve, profile, chainSkin, boneChain, field, decal, eyeRig, channels, Spring, Motion, stride, euler, Limb, Chain, place, makeFx, clamp, damp, lerp, smooth, rng } from '../families/chansey.js';
import { gape } from '../families/rattata.js';

// ---------- head frame ----------
const PITCH = 0.72, HC = V(0, 0.69, 0.4), HS = 1.12;
const HD = V(0, -Math.sin(PITCH), Math.cos(PITCH)), HU = V(0, Math.cos(PITCH), Math.sin(PITCH));
/** Point in head space: x across, u toward the forehead, d toward the nose. */
const hv = (x, u, d) => HC.clone().addScaledVector(HU, u * HS).addScaledVector(HD, d * HS).setX(x * HS);
const hp = (x, u, d) => arr(hv(x, u, d));
const hdir = (x, u, d) => V(x, 0, 0).addScaledVector(HU, u).addScaledVector(HD, d).normalize();
const HR = { rot: [PITCH, 0, 0] };
const hloc = (p) => { const y = p.y - HC.y, z = p.z - HC.z; return [p.x / HS, (y * HU.y + z * HU.z) / HS, (y * HD.y + z * HD.z) / HS]; };

const JAW = gape({ hinge: hp(0, -0.06, 0.04), pitch: PITCH - 0.08, open: 0.45, len: 0.22 });

// ---------- legs: hip, knee, ankle joint, fetlock ----------
const FORE = [[0.14, 0.52, 0.14], [0.155, 0.38, 0.13], [0.155, 0.26, 0.148], [0.155, 0.085, 0.14]];
const HIND = [[0.13, 0.58, -0.3], [0.165, 0.42, -0.22], [0.155, 0.255, -0.37], [0.155, 0.085, -0.345]];

// ---------- tails ----------
const TR = V(0, 0.7, -0.44);
const tailPath = (pts) => curve(pts.map(([x, y, z]) => TR.clone().add(V(x, y, z))));
const TAILS = [
  tailPath([[0, -0.02, 0.05], [0, 0.04, -0.1], [0.02, 0.13, -0.2], [0.03, 0.24, -0.24], [0.02, 0.32, -0.2], [0, 0.34, -0.11]]),
  tailPath([[0.03, -0.02, 0.05], [0.07, 0.01, -0.1], [0.14, 0.08, -0.2], [0.22, 0.16, -0.25], [0.28, 0.22, -0.23], [0.31, 0.24, -0.16]]),
  tailPath([[-0.03, -0.02, 0.05], [-0.07, -0.02, -0.1], [-0.14, 0.01, -0.21], [-0.22, 0.07, -0.27], [-0.29, 0.13, -0.27], [-0.33, 0.17, -0.22]]),
];
const TSEG = 7;

const F = {};
let tailRig;

function build(S, def) {
  // torso
  S.bone('pelvis', 'root', [0, 0.58, -0.28]);
  S.bone('mid', 'pelvis', [0, 0.6, -0.1]);
  S.bone('fore', 'mid', [0, 0.62, 0.07]);
  S.bone('nape', 'fore', [0, 0.66, 0.22]);
  S.bone('head', 'nape', hp(0, -0.02, -0.07));
  S.bone('chin', 'head', JAW.hinge);

  S.on('pelvis');
  S.ball([0, 0.6, -0.29], [0.19, 0.175, 0.19]);
  S.ball([0, 0.67, -0.27], [0.13, 0.09, 0.16], { k: 0.08 });
  S.limb([0, 0.67, -0.38], arr(TR), 0.06, 0.04, { k: 0.05 });
  S.on('mid');
  S.ball([0, 0.6, -0.11], [0.2, 0.19, 0.21], { k: 0.1 });
  S.ball([0, 0.55, -0.07], [0.195, 0.165, 0.2], { k: 0.1 });
  S.on('fore');
  S.ball([0, 0.63, 0.07], [0.22, 0.23, 0.22], { k: 0.1 });
  S.ball([0, 0.77, 0.02], [0.16, 0.15, 0.23], { k: 0.12, rot: [-0.3, 0, 0] }); // withers
  S.both(() => {
    S.ball([0.115, 0.59, -0.3], [0.105, 0.16, 0.15], { bone: 'pelvis', k: 0.08 }); // haunch
    S.ball([0.13, 0.6, 0.08], [0.105, 0.17, 0.14], { bone: 'fore', k: 0.07 }); // shoulder
  });

  // mane core
  S.with({ group: 'mane' }, () => {
    S.ball([0, 0.68, 0.2], [0.24, 0.25, 0.2], { bone: 'fore', k: 0.08 });
    S.ball([0, 0.8, 0.15], [0.17, 0.14, 0.17], { bone: 'fore', k: 0.08 });
    S.ball([0, 0.69, 0.31], [0.205, 0.215, 0.155], { bone: 'nape', k: 0.08 });
    S.limb([0, 0.6, 0.27], [0, 0.37, 0.26], 0.19, 0.08, { bone: 'fore', k: 0.08, flat: 0.75, up: [0, 0, 1] }); // beard
  });

  // legs
  S.both(() => S.with({ group: 'leg' }, () => {
    const [a, b, c, d] = FORE;
    S.bone('f0L', 'fore', a); S.bone('f1L', 'f0L', c); S.bone('f2L', 'f1L', d);
    S.limb([0.135, 0.6, 0.15], b, 0.105, 0.08, { bone: 'f0L', k: 0.05 });
    S.limb(b, c, 0.078, 0.054, { bone: 'f0L', k: 0.03 });
    S.ball([0.158, 0.35, 0.13], [0.068, 0.09, 0.075], { bone: 'f0L', k: 0.03 });
    S.ball(c, [0.056, 0.052, 0.058], { bone: 'f1L', k: 0.02 });
    S.limb(c, d, 0.048, 0.045, { bone: 'f1L', k: 0.02 });
    S.ball(d, [0.05, 0.042, 0.052], { bone: 'f1L', k: 0.015 });
    S.limb(d, [d[0], 0.05, d[2] + 0.01], 0.046, 0.048, { bone: 'f2L', k: 0.01 });

    const [e, g, h, i] = HIND;
    S.bone('h0L', 'pelvis', e); S.bone('h1L', 'h0L', g); S.bone('h2L', 'h1L', h); S.bone('h3L', 'h2L', i);
    S.ball([0.13, 0.52, -0.29], [0.1, 0.16, 0.14], { bone: 'h0L', k: 0.09, rot: [-0.4, 0, 0] });
    S.limb(e, g, 0.11, 0.08, { bone: 'h0L', k: 0.07 });
    S.limb(g, h, 0.08, 0.05, { bone: 'h1L', k: 0.04 });
    S.limb([0.14, 0.52, -0.36], [0.155, 0.33, -0.37], 0.08, 0.045, { bone: 'h1L', k: 0.06 }); // hamstring
    S.ball(h, [0.05, 0.052, 0.056], { bone: 'h2L', k: 0.02 });
    S.limb(h, i, 0.046, 0.044, { bone: 'h2L', k: 0.02 });
    S.ball(i, [0.049, 0.042, 0.051], { bone: 'h2L', k: 0.015 });
    S.limb(i, [i[0], 0.05, i[2] + 0.01], 0.045, 0.047, { bone: 'h3L', k: 0.01 });
  }));
  F.body = field(S, 0);

  // head, in its own shell so it turns freely inside the mane
  const hb = (x, u, d, r, o = {}) => S.ball(hp(x, u, d), r.map((v) => v * HS), { ...HR, ...o });
  S.shell({ res: 0.004, tris: 4200, group: 'head' }, () => {
    S.on('head');
    hb(0, 0.0, -0.02, [0.14, 0.12, 0.125]);
    hb(0, 0.035, 0.04, [0.128, 0.09, 0.125], { k: 0.06 }); // forehead
    S.limb(hp(0, 0.015, 0.04), hp(0, 0.01, 0.2), 0.115 * HS, 0.085 * HS, { k: 0.07, flat: 0.85, up: arr(HU) });
    hb(0, 0.005, 0.215, [0.105, 0.072, 0.068], { k: 0.05 }); // muzzle
    S.both(() => {
      hb(0.07, -0.03, 0.06, [0.075, 0.085, 0.1], { k: 0.06 }); // cheek
      S.limb(hp(0.07, 0.0, 0.08), hp(0.055, -0.015, 0.2), 0.07 * HS, 0.052 * HS, { k: 0.06 });
    });
    // lower jaw
    S.limb(JAW.L(0.0, -0.035), JAW.L(0.2, -0.026), 0.105, 0.078, { flat: 0.6, up: JAW.lo.U, k: 0.04 });
    S.both(() => S.limb(JAW.L(0.02, -0.03, 0.05), JAW.L(0.18, -0.022, 0.04), 0.055, 0.04, { k: 0.03 }));
    JAW.wedge(S, { from: 0.11, k: 0.012, half: 0.3, to: 0.4 });
    S.carve(() => S.ball(JAW.C(0.12, 0), [0.07, 0.04, 0.07], { rot: [JAW.md.a, 0, 0] }), 0.015);
    F.head = field(S, 1);
  });

  const H = F.head;
  F.eye = H.out(hv(0, 0.0, 0.08), hdir(0.9, 0.55, 0.6)); F.eyeN = H.n(F.eye, 0.02);
  F.nose = H.out(hv(0, 0.0, 0.18), hdir(0, 0.2, 1));
  F.studs = [[0.135, 0.03], [0.068, 0.022], [0.01, 0.016]].map(([d, r]) => { const p = H.out(hv(0, 0, d), hdir(0, 1, d < 0.05 ? -0.35 : 0.05)); return { p, n: H.n(p), r }; });
  F.horn = H.out(hv(0, 0.04, -0.01), hdir(1, 0.4, 0));

  tailRig = TAILS.map((c, i) => boneChain(S, `t${i}_`, 'pelvis', c, TSEG));
  S.bone('beard', 'fore', [0, 0.55, 0.27]);
  S.both(() => S.bone('ruffL', 'fore', [0.18, 0.66, 0.18]));

  S.mouth({ at: JAW.C(0.23), none: true, inside: 0x7a2030, tongue: 0xe07a80 });
  def.mouthAt = JAW.C(0.26);
  def.glsl = bodyGLSL();
  def.glslFace = faceGLSL();
}

const glslHead = JAW.glsl + /* glsl */`
vec3 hL(vec3 p){ vec3 r = p - ${g3(HC)}; return vec3(r.x, dot(r, ${g3(HU)}), dot(r, ${g3(HD)}))/${f(HS)}; }
float tri(float x){ return abs(fract(x)-.5)*2.; }
`;

function bodyGLSL() {
  const n = hloc(F.nose);
  return /* glsl */`
  vec3 hide = fPal(0, p.y), mane = fPal(1, p.y);
  gSoft = .8; gSheen = .15;
  if (part < .5) { // torso, legs and mane core
    float ang = atan(q.x, p.y-.66);
    float edge = .06 + .1*smoothstep(.72,.95,p.y) + .04*smoothstep(.6,.4,p.y);
    float shag = (pow(tri(ang*4.+.2),1.6)*.65 + tri(ang*9.+.3)*.35)*.09;
    float d = edge - shag - p.z;
    d = max(d, (.3 - p.y) + .25*smoothstep(.07,.13,q.x)*step(p.z,.2));
    float mk = cFill(d);
    // combed strands running down and back
    float strand = texture2D(uNoise, vec2((p.x*1.3+p.z)*1.6, p.y*.3+p.z*.3)).g;
    vec3 mc = mane*mix(.9,1.08,smoothstep(.35,.65,strand));
    col = mix(hide, mc, mk);
    gSheen = mix(.2, 0., mk);
  } else if (part < 1.5) { // head
    vec3 h = hL(p); vec2 gu = gU(p), gl = gL(p), gc = gC(p);
    col = fPal(0, .7);
    // nose pad
    float nd = fEll3(vec3(h.x, h.y-${f(n[1] - 0.02)}, h.z-${f(n[2] + 0.005)}), vec3(.1,.06,.07));
    nd = max(nd, -gu.y+.006);
    float nk = cFill(nd);
    col = mix(col, uPal[4], nk); gSpec = nk*.12;
    vec2 ns = vec2(abs(h.x)-.045, h.y-${f(n[1] - 0.012)});
    if (h.z > ${f(n[2] - 0.06)}) col = mix(col, uLine*.4, cFill(cEll(cRot(-.5)*ns, vec2(.009,.016))));
    // mouth cavity
    float lw = mix(.08, .09, smoothstep(.1,.2,gc.x));
    float deep = .03*(1.-smoothstep(.12,.18,gc.x));
    float cav = max(max(gu.y-.006-deep, -gl.y-.012-deep*.3), max((length(vec2(q.x/lw, max(gc.x-.2,0.)/.05))-1.)*.06, .05-gc.x));
    float ck = cFill(cav);
    vec3 inner = mix(uLine*.8, uMouth*mix(.5,1.2,smoothstep(.05,.23,gc.x)), smoothstep(.05,.3,uFx.x));
    col = mix(col, inner, ck); gIn = ck;
  } else if (part < 2.5) { // mane locks
    float t = dA.x;
    col = mane*mix(.9, 1.18, smoothstep(.2,1.,t))*(.94+.12*dA.y);
    gSheen = 0.;
  } else if (part < 3.5) { // horns and studs
    col = mix(uPal2[2], uPal[2], smoothstep(.1,.9,dA.x));
    gSpec = .18; gSheen = .4;
  } else if (part < 4.5) { // hooves
    col = mix(uPal2[3], uPal[3], dA.x);
    gSpec = .15; gSheen = .4;
  } else if (part < 5.5) { // tails
    col = mix(hide, fPal(1,.6), smoothstep(.05,.4,dA.x)*.75);
  } else if (part < 6.5) { // tail tufts
    col = mix(uPal2[5], uPal[5], smoothstep(.0,.9,dA.x));
    gSheen = .3;
  } else if (part < 7.5) { // tongue
    col = mix(uLine*.8, uTongue, smoothstep(.05,.3,uFx.x)); gIn = .8;
  } else { // horn collar
    col = mix(uPal2[2], uPal[2], .35)*(.85+.15*dA.x); gSpec = .1; gSheen = .3;
  }`;
}

function faceGLSL() {
  const n = F.eyeN.clone().lerp(hdir(0.6, 0.55, 0.6), 0.4).normalize();
  return /* glsl */`{
    ${decal('e', F.eye, n)}
    if (abs(eD) < .07 && length(e) < .11) {
      vec2 er = vec2(.046,.032)*(1.+uEye2.z*.1);
      e = cRot(.3)*e;
      float shape = fSmax(cTri(e, vec2(-er.x*.95,-er.y*.3), vec2(er.x*.8,-er.y*.6), vec2(er.x*.75,er.y*.8))-.008, cEll(e-vec2(.004,0.), er*vec2(1.25,1.15)), .01);
      ${eyeRig({ line: 0.0025, lineTop: 0.006, angryK: 0.8, lookK: 0.12, exprR: 0.034, expr: 1.15, ink: 'uLine*.4', inner: `
        ec = mix(uWhite, uWhite*vec3(.72,.72,.85), smoothstep(-.012,0.,ap)*step(0.,e.y)*.5);
        vec2 g = e - ip - vec2(-er.x*.12, -er.y*.15); vec2 ir = vec2(.0145,.019)*(1.-uEye2.z*.15)*(1.-angry*.12);
        float id = cEll(g, ir);
        vec3 ic = mix(uIris2, uIris, smoothstep(-.9,.2,g.y/ir.y)); ic = mix(ic, uIris3, smoothstep(0.,.9,g.y/ir.y));
        ec = mix(ec, ic, cFill(id));
        vec2 gp = vec2(g.x*side, g.y);
        float gl = cFill(length(gp-vec2(ir.x*.3, ir.y*.25))-ir.x*.36);
        ec = mix(ec, vec3(1.), gl); gGlint = gl;`,
        after: `col = mix(col, ink, cFill(fCap(e, vec2(-er.x*1.2,-er.y*.25-angry*er.y*.2), vec2(er.x*1.0,er.y*(1.05-.75*angry)), .003, .0065))*vis*(1.-smoothstep(.2,.5,blink)));` })}
    }
  }`;
}

function skin(B) {
  B.smoothNormals(3, (i) => (B.shell[i] ? 0.5 : 0.6));
  B.blur(14, (i) => (B.shell[i] ? 0 : B.p[i].y < 0.12 ? 0.4 : 1));
  B.each((p, i) => {
    if (B.shell[i] === 1) {
      B.part[i] = 1; B.face[i] = 1;
      const w = JAW.weight(arr(p), { reach: 0.1, behind: 0.06, soft: 0.5 });
      B.w[i] = new Map([['head', 1 - w], ['chin', w]]);
      B.ao[i] = Math.max(B.ao[i], 0.7);
      return;
    }
    const W = B.w[i];
    // keep leg influence off the midline and the upper body
    for (const [s, sg] of [['L', 1], ['R', -1]]) for (const [pre, to] of [['f', 'fore'], ['h', 'pelvis']]) {
      const along = pre === 'f' ? smooth(-0.06, 0.08, p.z) : 1 - smooth(-0.2, -0.06, p.z);
      const k = lerp(1, smooth(0.0, 0.1, p.x * sg), smooth(0.3, 0.42, p.y)) * (1 - smooth(0.55, 0.72, p.y)) * along;
      for (const j of [0, 1]) { const b = pre + j + s, v = W.get(b) || 0; if (v) { W.set(b, v * k); W.set(to, (W.get(to) || 0) + v * (1 - k)); } }
    }
    // the beard of the mane swings on its own
    const bw = smooth(0.52, 0.36, p.y) * smooth(0.16, 0.24, p.z) * (1 - smooth(0.06, 0.13, Math.abs(p.x)));
    if (bw > 0) { for (const [b, v] of W) W.set(b, v * (1 - bw)); W.set('beard', bw); }
  });
  B.blur(8, (i) => (B.shell[i] ? 0.3 : 1));
}

/** Nearest sculpted weights, for attaching locks. */
function sampler(B) {
  const cell = 0.05, map = new Map(), key = (x, y, z) => `${x},${y},${z}`;
  B.each((p, i) => { if (B.shell[i]) return; const k = key(Math.floor(p.x / cell), Math.floor(p.y / cell), Math.floor(p.z / cell)); (map.get(k) || map.set(k, []).get(k)).push(i); });
  return (p) => {
    let best = 0, bd = 1e9; const cx = Math.floor(p.x / cell), cy = Math.floor(p.y / cell), cz = Math.floor(p.z / cell);
    for (let r = 1; r < 6 && bd === 1e9; r++) for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++)
      for (const i of map.get(key(cx + x, cy + y, cz + z)) || []) { const d = B.p[i].distanceToSquared(p); if (d < bd) { bd = d; best = i; } }
    return [...B.w[best]];
  };
}

function lock(G, a, m, b, w, n, attr, o = {}) {
  const c = new THREE.QuadraticBezierCurve3(a, m, b);
  G.sweep(c, o.nu || 6, o.nv || 6, (t, ang, cs, sn) => {
    const r = w * (t < 0.25 ? 0.7 + 0.3 * (t / 0.25) : Math.pow(Math.max(0, (1 - t) / 0.75), 0.8));
    return [cs * r, sn * r * (o.flat || 0.45) * (sn < 0 ? 0.6 : 1)];
  }, (t, ang, p, cs, sn) => attr(t, cs, sn, p), { up: n, spaced: false, normal: (p, nn) => nn.lerp(n, o.nb ?? 0.7).normalize() });
}

function mesh(G, S, B) {
  const near = sampler(B), R = rng(128), M = F.body;

  // ---- mane locks ----
  const addLock = (from, dir, flow, L, w, lift, sway) => {
    const p = M.out(from, dir), n = M.n(p, 0.02);
    const fl = V(flow); fl.addScaledVector(n, -fl.dot(n) * 0.85).normalize();
    const a = p.clone().addScaledVector(n, -0.035).addScaledVector(fl, -L * 0.35);
    // follow the surface so long locks hug the body
    let b = p.clone().addScaledVector(fl, L);
    const dist = M.d(b); if (dist < 0.01) b.addScaledVector(M.n(b, 0.02), 0.01 - dist);
    b.addScaledVector(n, L * lift);
    const m = p.clone().lerp(b, 0.45).addScaledVector(n, 0.03 + L * 0.08);
    const base = near(p), seed = R();
    lock(G, a, m, b, w, n, (t, cs) => {
      const k = sway ? smooth(0.1, 1, t) * 0.8 : 0;
      return { w: k ? [...base.map(([bn, x]) => [bn, x * (1 - k)]), [sway, k]] : base, part: 2, a: [t, seed], b: [cs], ao: lerp(0.8, 1, smooth(0, 0.6, t)), line: lerp(0.2, 0.8, smooth(0.3, 0.7, t)) };
    });
  };
  const jit = (k) => (R() - 0.5) * k;
  // locks hanging down each flank of the mane
  for (const sg of [1, -1]) {
    const sway = sg > 0 ? 'ruffL' : 'ruffR';
    for (const [el, cnt, z0, z1, L] of [[0.55, 4, 0.12, 0.32, 0.17], [0.1, 5, 0.1, 0.34, 0.2], [-0.35, 4, 0.14, 0.34, 0.18]]) {
      for (let i = 0; i < cnt; i++) {
        const z = lerp(z0, z1, (i + 0.5) / cnt) + jit(0.03), e = el + jit(0.15);
        addLock(V(0, 0.67, z), V(sg * Math.cos(e), Math.sin(e), 0.15), V(sg * 0.2, -1, -0.55 + jit(0.3)), L * (0.8 + R() * 0.4), 0.06 + R() * 0.02, 0.12 + R() * 0.1, sway);
      }
    }
    // ragged trailing edge over the shoulder
    for (let i = 0; i < 6; i++) {
      const e = lerp(1.2, -0.5, i / 5) + jit(0.1);
      addLock(V(0, 0.67, 0.1 + 0.06 * smooth(0.5, 1.3, e)), V(sg * Math.cos(e), Math.sin(e), 0), V(sg * 0.1, -0.5, -1), 0.12 + R() * 0.05, 0.06, 0.03, null);
    }
  }
  // shaggy beard under the chin
  for (let r = 0; r < 3; r++) {
    const cnt = [7, 6, 4][r], y = 0.56 - r * 0.075;
    for (let i = 0; i < cnt; i++) {
      const a = lerp(-1.4, 1.4, (i + 0.5) / cnt) * (1 - r * 0.2) + jit(0.2);
      const dx = Math.sin(a), dz = Math.cos(a);
      addLock(V(0, y, 0.25), V(dx, -0.3 - r * 0.35, dz), V(dx * 0.25, -1, -0.05), 0.13 + R() * 0.06, 0.055, 0.12, 'beard');
    }
  }
  // a few spikes on the crest
  for (let i = 0; i < 4; i++) addLock(V(jit(0.1), 0.75, 0.14 + i * 0.03), V(jit(0.6), 1, 0), V(jit(0.4), 0, -1), 0.12 + R() * 0.03, 0.06, 0.12, null);

  // ---- horns ----
  G.both(() => {
    const o = F.horn, at = (x, y, z) => o.clone().add(V(x, y, z));
    const c = curve([at(-0.06, -0.01, 0), at(0.03, -0.01, 0.015), at(0.11, -0.005, 0.06), at(0.165, 0.045, 0.11), at(0.18, 0.125, 0.14), at(0.16, 0.2, 0.145)]);
    const r = profile([[0, 0.052], [0.2, 0.055], [0.5, 0.045], [0.8, 0.025], [1, 0.002]]);
    G.sweep(c, 14, 18, (t) => r(t), (t) => ({ w: 'head', part: 3, a: [t], ao: lerp(0.8, 1, smooth(0.1, 0.3, t)) }), { up: [0, 1, 0] });
    // collar
    const cc = c.getPointAt(0.14), T = c.getTangentAt(0.14), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), T);
    const m = new THREE.Matrix4().compose(cc, q, V(1, 1, 1));
    G.lathe(16, 8, (v) => { const a = (v - 0.5) * Math.PI * 1.5; return [0.052 + Math.cos(a) * 0.012, Math.sin(a) * 0.024]; },
      (v) => ({ w: 'head', part: 8, a: [Math.sin(v * Math.PI)] }), { m, flip: false });
  });
  for (const s of F.studs) {
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), s.n);
    G.blob(s.p, [s.r, s.r * 0.4, s.r * 1.1], (v) => ({ w: 'head', part: 3, a: [0.2 + v * 0.6], line: 0.5 }), { q, nu: 12, nv: 8 });
  }
  // tongue
  G.blob(JAW.L(0.14, -0.004), [0.055, 0.015, 0.065], () => ({ w: 'chin', part: 7, line: 0 }), { q: euler(new THREE.Quaternion(), JAW.lo.a, 0, 0), nu: 12, nv: 8 });

  // ---- hooves ----
  G.both(() => {
    for (const [L, b] of [[FORE, 'f2L'], [HIND, 'h3L']]) {
      const [x, , z] = L[3];
      G.lathe(18, 8, (v, ang) => {
        // cloven hoof: flared base, cleft at the front
        const prof = [[0, 0], [0.058, 0], [0.062, 0.005], [0.061, 0.02], [0.057, 0.04], [0.053, 0.056], [0.05, 0.064], [0.035, 0.07], [0, 0.072]];
        const [r, y] = prof[Math.round(v * 8)];
        const cleft = 1 - 0.16 * Math.exp(-((Math.atan2(Math.sin(ang), Math.cos(ang)) / 0.18) ** 2)) * (1 - y / 0.09);
        return [r * cleft, y, r * 1.15 * cleft];
      }, (v, ang, p) => { p.z += 0.012 * (1 - p.y / 0.076); return { w: b, part: 4, a: [p.y / 0.076] }; }, { m: new THREE.Matrix4().makeTranslation(x, 0, z + 0.008) });
    }
  });

  // ---- tails ----
  TAILS.forEach((c, i) => {
    const T = tailRig[i];
    const r = profile([[0, 0.03], [0.1, 0.019], [0.5, 0.014], [1, 0.013]]);
    G.sweep(c, 7, 32, (t) => r(t), (t) => ({ w: chainSkin(T.names, t * TSEG, 'pelvis', 0.6), part: 5, a: [t], line: 0.8 }), { up: [1, 0, 0] });
    // flame-shaped tuft
    const tip = c.getPointAt(1), d = c.getTangentAt(0.999), last = T.names[TSEG - 1];
    const X = V().crossVectors(d, V(0, 1, 0.1)).normalize(), Y = V().crossVectors(X, d);
    const tuft = (off, L, w, bend, nu = 10) => {
      const at = (k, o, b) => tip.clone().addScaledVector(d, L * k).addScaledVector(off, L * o).addScaledVector(Y, L * b);
      const cv = curve([at(-0.25, 0, 0), at(0.2, 0.15, 0), at(0.6, 0.4, bend * 0.3), at(1, 0.5, bend)]);
      const W = profile([[0, 0.3], [0.25, 0.95], [0.45, 1], [0.75, 0.55], [1, 0]]);
      G.sweep(cv, nu, 10, (t, ang, cs, sn) => { const k = w * Math.max(0, W(t)); return [cs * k, sn * k * 0.85]; },
        (t) => ({ w: last, part: 6, a: [t] }), { up: Y });
    };
    tuft(V(), 0.17, 0.045, 0.3, 12);
    tuft(Y.clone().negate(), 0.11, 0.03, 0.25, 8);
    tuft(X.clone().multiplyScalar(0.8), 0.1, 0.026, 0.2, 8);
  });
}

// ---------- animation ----------
// rear: rise on the hind legs. ram: drop the head, horns first. lash: whip the tails. paw: scrape a fore hoof.
// snort, dust: puffs. run: gallop in place. tuck: fold the legs in the air. bristle: raise the mane.
const K = channels({ rear: 'aux', ram: 'aux2', lash: 'flap', tuck: 'fold', paw: 'beat', snort: 'jaw', dust: 'puff', run: 'bend', bristle: 'upL', spread: 'upR', kick: 'fwL', chew: 'fwR' });
const { clip, gen, full } = K;

const low = { hy: -0.04, ram: 0.8, angry: 1, bristle: 0.6, lash: 0.6, tLift: 0.4 };
const wind = { z: -0.05, hz: -0.05, hy: -0.05, ram: 1, angry: 1, bristle: 1, lash: 1, tLift: 0.5, fzL: 0.06, fzR: -0.04, snort: 1 };
const rush = { z: 0.06, hz: 0.06, hy: -0.03, ram: 1.1, angry: 1, bristle: 0.8, lash: 1, tLift: -0.3, run: 1, dust: 1 };
const strike = { z: 0.1, hz: 0.08, hy: -0.02, ram: 0.9, angry: 1, mouth: 0.6, bristle: 1, lash: 1, fz: 0.1, fy: 0.05, bz: -0.08, tLift: -0.2 };
const toss = { z: 0.1, hz: 0.07, hy: 0.0, ram: -0.2, hp: -0.35, hr: 0.2, angry: 1, mouth: 1, bristle: 1, lash: 0.8, fz: 0.08, bz: -0.05, tLift: 0.5 };
const inhale = { hz: -0.06, rear: 0.25, hp: -0.3, angry: 0.9, mouth: 0.3, bristle: 0.6, glow: 0.35, tLift: 0.6, lash: 0.5, spread: 0.6 };
const exhale = { hz: 0.08, hy: -0.05, lean: 0.1, hp: -0.28, angry: 1, mouth: 1.3, bristle: 1, glow: 0.5, shake: 0.6, fz: 0.08, fx: 0.04, lash: 1, tLift: 0.2, spread: 1 };
const hit = { z: -0.08, hz: -0.06, rear: 0.3, hp: -0.35, hr: 0.25, hyaw: 0.3, hurt: 1, mouth: 0.9, tLift: -0.5, bristle: 0.3 };
const bellow = { rear: 0.55, hp: -0.4, mouth: 1.3, angry: 1, bristle: 1, lash: 1.2, tLift: 0.6, spread: 1, shake: 0.5 };
const joy = { happy: 1, mouth: 0.8, blush: 0.6, wag: 1.5, tLift: 0.6, spread: 0.6 };
const ko = { down: 1, blink: 1, mouth: 0.3 };
const guard = { hy: -0.07, hz: -0.03, ram: 1, fx: 0.05, fz: 0.06, angry: 1, blink: 0.25, bristle: 1, tLift: -0.2, spread: -0.5 };
const focus = { hy: -0.06, ram: 1, fx: 0.04, angry: 1, mouth: 0.3, bristle: 1, lash: 1.3, glow: 0.6, shake: 0.7, tLift: 0.5, spread: 0.8, snort: 1, paw: 1, dust: 0.8 };
const whip = (s) => ({ spin: 1.25, twist: 0.3, hyaw: 1.0, hr: 0.15, hy: -0.02, hp: -0.1, tCurl: s, lash: 1.3, tLift: 0.5, spread: 1, angry: 0.8, mouth: 0.4, hx: 0.03 * s, side: 0.12 * s });

const clips = {
  // paws the ground twice, snorts, then rears and bellows
  intro: clip(1.6, [
    [0, { ...low, hy: -0.06, ram: 0.9, paw: 1, snort: 1, dust: 1, lash: 1, spin: -0.4, hyaw: 0.35 }],
    [0.42, { ...low, hy: -0.06, ram: 0.9, paw: 1, snort: 1, dust: 1, lash: 1.2, bristle: 1, spin: -0.4, hyaw: 0.35 }],
    [0.48, { ...low, hy: -0.08, ram: 1.1, bristle: 1, lash: 1, spin: -0.3, hyaw: 0.25 }],
    [0.62, bellow, 'back'],
    [0.8, { ...bellow, rear: 0.5, shake: 0.3 }],
    [0.9, { ...low, hy: -0.06, ram: 0.5, dust: 0.6, mouth: 0.3 }, 'in'],
    [1, {}],
  ]),
  attack: clip(0.8, [[0, {}], [0.25, wind, 'out'], [0.33, rush, 'out'], [0.46, strike, 'snap'], [0.6, toss, 'out'], [0.76, { ...toss, hz: 0.05, mouth: 0.5 }], [1, {}]]),
  shoot: clip(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, hz: 0.06, shake: 0.35 }], [1, {}]]),
  charge: clip(1.1, [[0, {}], [0.22, { ...focus, glow: 0.3, shake: 0.4 }, 'out'], [0.82, { ...focus, hy: -0.08, glow: 0.9, shake: 1, lash: 1.6 }], [1, {}]]),
  hit: clip(0.6, [[0, { ...hit, z: -0.04 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, hy: -0.04, ram: 0.6, angry: 1, blink: 0.3, lash: 0.8 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [[0, hit], [0.22, { ...hit, hurt: 0.6, blink: 0.5, rear: 0.15, side: 0.2 }, 'out'], [0.45, { ...ko, down: 0.2, hy: -0.1, hp: 0.4, blink: 0.8 }], [0.75, ko, 'in'], [0.86, { ...ko, y: 0.03 }, 'out'], [1, ko]], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.78, guard], [1, {}]]),
  // a buck and a prance
  happy: clip(1.4, [[0, {}], [0.1, { ...joy, hy: -0.06 }], [0.26, { ...joy, rear: 0.45, hp: -0.3 }, 'out'], [0.4, { ...joy, hy: -0.05 }, 'in'],
    [0.58, { ...joy, y: 0.14, lean: 0.25, kick: 1, hp: 0.2, hr: 0.2 }, 'out'], [0.74, { ...joy, hy: -0.06 }, 'in'], [0.86, { ...joy, hp: -0.2, hr: -0.2 }], [1, {}]]),
  taunt: clip(1.2, [[0, {}], [0.1, { ...low, angry: 0.6 }], [0.24, { ...whip(0), y: 0.06, tuck: 0.5 }, 'out'], [0.34, whip(1)], [0.46, whip(-1)], [0.58, whip(1)], [0.7, whip(-1)], [0.8, whip(0.5)], [0.9, { spin: 0.5, y: 0.04, tuck: 0.3 }], [1, {}]]),
};
const fast = {
  // gallop in head down, then toss the horns on impact
  attack: clip(0.6, [[0, { ...wind, snort: 0 }], [0.1, rush, 'out'], [0.34, { ...rush, z: 0.08 }], [0.42, strike, 'snap'], [0.6, toss, 'out'], [0.75, { ...toss, hz: 0.05, mouth: 0.5 }], [1, {}]]),
  shoot: clip(0.8, [[0, inhale], [0.15, exhale, 'snap'], [0.72, { ...exhale, hz: 0.06, shake: 0.35 }], [1, {}]]),
};
const fidgets = [
  // grazes and chews
  clip(3.6, [[0, {}], [0.18, { ram: 0.6, hp: 0.35, hy: -0.03, chew: 1, fzL: 0.06 }], [0.4, { ram: 0.6, hp: 0.4, hyaw: 0.25, hy: -0.03, chew: 1, fzL: 0.06 }], [0.6, { ram: 0.55, hp: 0.35, hyaw: -0.2, hy: -0.03, chew: 1, fzL: 0.06 }], [0.75, { hp: -0.1, chew: 1, blink: 0.4 }], [0.9, { chew: 1, blink: 0.4 }], [1, {}]]),
  // scrapes a hoof and snorts
  clip(2.4, [[0, {}], [0.15, { ...low, paw: 1, dust: 0.7, snort: 0.8 }], [0.7, { ...low, paw: 1, dust: 0.7, snort: 1 }], [0.82, { hp: -0.25, angry: 0.6, snort: 1, mouth: 0.3 }], [1, {}]]),
  // tosses its head and shakes the mane
  gen(1.8, 40, (k) => { const e = env(k, 0.15, 0.7), s = Math.sin(k * TAU * 4); return { hr: s * 0.35 * e, hyaw: s * 0.3 * e, side: -s * 0.08 * e, hp: -0.15 * e, blink: e, bristle: e, wag: e }; }),
  // lashes its tails and glances back
  clip(2.6, [[0, {}], [0.2, { hyaw: 0.9, twist: 0.25, lash: 1.2, tLift: 0.5, spread: 0.8, angry: 0.5 }], [0.55, { hyaw: 0.9, twist: 0.25, lash: 1.4, tLift: 0.6, spread: 1, angry: 0.6 }], [0.75, { hyaw: -0.3, hp: -0.15, lash: 0.5, snort: 0.7 }], [1, {}]]),
];

// ---------- rig ----------
const _v = V(), _w = V(), _t = V(), _d = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const XA = V(1, 0, 0), UP = V(0, 1, 0), ID = new THREE.Quaternion();

/**
 * Hoofed leg. The foreleg bends forward at the knee. The hind leg aims its cannon from the hock
 * and lets thigh and shin reach the hock.
 */
class Hoof {
  constructor(r, s, sg, hind) {
    Object.assign(this, { r, s, sg, hind });
    const n = (i) => (hind ? 'h' : 'f') + i + s;
    this.ik = new Limb(r, n(0), n(1), n(2), [0.08 * sg, 0, 1]);
    this.ik.min = 0.45;
    this.up = r.B[n(0)]; this.can = r.B[n(hind ? 2 : 1)]; this.ft = r.B[n(hind ? 3 : 2)];
    this.rest = this.ft.userData.bind.clone();
    this.c0 = V().subVectors(this.rest, this.can.userData.bind); this.l3 = this.c0.length(); this.c0.normalize();
    this.a0 = V().subVectors(this.rest, this.up.userData.bind); this.span = this.a0.length(); this.a0.normalize();
    this.t = V(); this.frame = new THREE.Quaternion(); this.dir = V(); this.cq = new THREE.Quaternion(); this.fq = new THREE.Quaternion(); this.hip = V();
  }
  /** flex: extra backward fold of the lower leg. toe: hoof pitch. */
  solve(flex, toe, floor) {
    const { r, ik, up, can, ft } = this;
    up.position.copy(up.userData.rest); r.fk(up);
    // the shoulder and hip give a little, which keeps the upper leg from folding sharply
    _d.subVectors(this.t, up.userData.wp); const d0 = _d.length(); _d.divideScalar(d0 || 1);
    const give = clamp((d0 - this.span) * (d0 > this.span ? 0.6 : this.hind ? 0.35 : 0.6), this.hind ? -0.04 : -0.06, 0.05);
    r.setP(up, this.hip.copy(up.userData.wp).addScaledVector(_d, give));
    for (let it = 0; it < 2; it++) {
      this.fq.setFromAxisAngle(XA, toe).premultiply(this.frame);
      if (this.hind) {
        _q.copy(this.frame).invert();
        _d.subVectors(this.t, up.userData.wp).applyQuaternion(_q);
        const sw = Math.atan2(_d.z, -_d.y) - Math.atan2(this.a0.z, -this.a0.y);
        this.cq.setFromAxisAngle(XA, -sw * 0.8 + flex).premultiply(this.frame);
        this.dir.copy(this.c0).applyQuaternion(this.cq);
        ik.t.copy(this.t).addScaledVector(this.dir, -this.l3);
        ik.q.copy(this.cq); ik.solve(this.frame);
        _v.subVectors(this.t, can.userData.wp).normalize();
        if (_v.dot(this.dir) < 0.9995) { this.cq.premultiply(_q2.setFromUnitVectors(this.dir, _v)); r.setQ(can, this.cq); }
        r.setQ(ft, this.fq);
      } else {
        ik.t.copy(this.t); ik.q.copy(this.fq); ik.solve(this.frame);
        // a lifted hoof trails the cannon
        const air = sat(flex);
        if (air > 0) { _q3.copy(can.userData.wq).multiply(_q2.setFromAxisAngle(XA, 0.3)); r.setQ(ft, this.fq.slerp(_q3, air * 0.7)); }
      }
      const lo = Math.min(r.low(ft), r.low(can));
      if (lo >= floor - 0.002 || it) break;
      this.t.y = Math.max(this.t.y, ft.userData.wp.y) + floor - lo;
    }
  }
}

function rig(r, ctx) {
  const { B, u } = ctx, g = (o, n) => K.get(o, n);
  const legs = [];
  for (const [s, sg] of [['L', 1], ['R', -1]]) { legs.push(new Hoof(r, s, sg, false)); legs.push(new Hoof(r, s, sg, true)); }
  // phase offsets: four-beat walk, and a transverse gallop
  const WALK = [0.25, 0, 0.75, 0.5], GALLOP = [0.55, 0.1, 0.45, 0.0];
  legs.forEach((L, i) => { L.walk = WALK[i]; L.gal = GALLOP[i]; });
  const core = ['pelvis', 'mid', 'fore', 'nape', 'head', 'chin'].map((n) => B[n]);
  const tails = tailRig.map((T, i) => ({ ch: new Chain(r, T), i, ph: i * 2.1 + Math.random(), rate: [1, 1.23, 0.87][i], sy: new Spring(60 + i * 15, 6, 0.8), sp: new Spring(60 + i * 12, 6, 0.8), whip: 0, next: 1 + i * 1.3 + Math.random() * 2, wdir: 1 }));
  const snort = makeFx('snort', B.head, arr(F.nose.clone().sub(B.head.userData.bind)), { n: 10, size: 0.065, spread: 0.24, c0: [1, 1, 1], c1: [0.78, 0.8, 0.88] });
  const dust = makeFx('dust', B.root, [0, 0, 0.1], { n: 10, size: 0.085, spread: 0.5, c0: [0.85, 0.75, 0.6], c1: [0.6, 0.5, 0.4], seed: 3 });
  const mo = new Motion(), last = V(), vel = V(), cur = V(), st = {}, st2 = {}, tq = new THREE.Quaternion(), flat = V(), acc = new THREE.Quaternion();
  const maneY = new Spring(90, 7, 0.6), maneX = new Spring(80, 7, 0.6), nod = new Spring(120, 11, 0.2);
  let gait = 0, gallop = 0, act = 0, init = false, pawPh = 0, tph = 0, runK = 0;

  return {
    fx: [snort, dust],
    pose(c, o) {
      const { t, dt } = c;
      mo.update(c);
      act = damp(act, c.clip && c.clip !== 'fidget' ? 1 : 0, 12, dt);
      const dn = sat(o.down), live = 1 - dn;
      runK = damp(runK, sat(g(o, 'run')), 20, dt);
      const mv = Math.max(c.mv * (1 - act * 0.6), runK) * live;
      const wantG = Math.max(smooth(1.6, 3.2, mo.speed), runK, c.bat * c.mv);
      gallop = dt > 0 ? damp(gallop, wantG, 6, dt) : gallop;
      const G_ = gallop;
      const strideL = lerp(0.12, 0.18, G_), duty = lerp(0.62, 0.4, G_);
      // match cadence to ground speed when moving through the world
      const natural = lerp(1.25, 2.3, G_), matched = (mo.speed * duty) / (2 * strideL);
      const cad = mo.speed > 0.2 && runK < 0.5 ? clamp(matched, natural * 0.7, natural * 1.4) : natural;
      if (mv > 0.01) gait += dt * cad * (0.6 + 0.4 * mv);
      const gp = gait * TAU, gs = Math.sin(gp), gc = Math.cos(gp);

      // moves such as Headbutt pitch the whole body forward, so lower the head less then
      const tipped = c.c ? Math.max(0, -_d.set(0, 0, 1).applyQuaternion(c.c.obj.quaternion).y) : 0;
      const rear = clamp(g(o, 'rear'), 0, 1.2) * live, ram = clamp(g(o, 'ram'), -0.5, 1.3) * live * (1 - 0.7 * smooth(0.05, 0.35, tipped));
      const lash = Math.max(0, g(o, 'lash')) * live, paw = sat(g(o, 'paw')) * live, kick = sat(g(o, 'kick')) * live;
      const bristle = sat(g(o, 'bristle')), spread = clamp(g(o, 'spread'), -1, 1.2);
      pawPh = paw > 0.05 ? pawPh + dt * 2.6 : 0;
      tph += dt * (1.6 + Math.max(0, o.wag) * 3 + lash * 6 + mv * 3);

      const lift = Math.max(0, o.y), shk = o.shake * 0.005;
      place(c.pivot, 0.5, o.x + Math.sin(t * 71) * shk, lift + Math.sin(t * 83) * shk * 0.5, o.z, o.tilt, o.spin, o.roll, clamp(o.sq, -0.2, 0.2) * 0.4);

      cur.set(o.x + o.hx + o.twist * 0.2 + o.spin * 0.15 - mo.turn * 0.04, lift + o.hy + rear * 0.2 + gs * 0.04 * mv * G_, o.z + o.hz + o.lean * 0.1 + ram * 0.05);
      if (!init) { last.copy(cur); init = true; }
      if (dt > 0) { vel.subVectors(cur, last).divideScalar(dt).clampLength(0, 3); last.copy(cur); } else vel.set(0, 0, 0);
      maneY.v -= (vel.y + vel.z * 0.6) * dt * 9; maneX.v -= vel.x * dt * 9; nod.v += (vel.y - vel.z * 0.5) * dt * 5;
      const my = maneY.step(0, dt), mx = maneX.step(0, dt), nd = nod.step(0, dt);

      // torso
      const P = B.pelvis, walk = mv * (1 - G_), gal = mv * G_;
      const bobY = Math.cos(gp * 2) * 0.012 * walk + Math.sin(gp + 0.6) * 0.04 * gal;
      const rock = Math.cos(gp + 0.4) * 0.1 * gal;
      P.position.x += o.hx + gs * 0.012 * walk;
      P.position.y += o.hy * 0.7 - 0.012 * mv + bobY - rear * 0.04;
      P.position.z += o.hz - rear * 0.06;
      const pitch = (o.lean * 0.5 + ram * 0.07 - rear * 0.85 + rock) * live;
      const yaw = (o.twist * 0.5 + gs * 0.04 * walk) * live;
      const roll = (o.side * 0.5 + gs * 0.035 * walk) * live;
      r.rot(P, pitch, yaw, roll + dn * 1.35);
      const flex = Math.sin(gp) * 0.06 * gal;
      r.rot(B.mid, (o.lean * 0.25 + flex) * live + dn * 0.08, (o.twist * 0.3 - gs * 0.04 * walk) * live, o.side * 0.3 * live);
      r.rot(B.fore, (o.lean * 0.25 + ram * 0.04 + flex * 0.5) * live + dn * 0.06, (o.twist * 0.3 - gs * 0.04 * walk) * live, o.side * 0.3 * live);

      // neck and head
      const hyaw = clamp(o.hyaw, -1.1, 1.1) * live;
      const nodG = Math.sin(gp * 2 + 1) * 0.04 * walk - rock * 0.8 * gal;
      const hpitch = (o.hp + nd + rear * 0.6 + nodG) * live;
      r.rot(B.nape, ram * 0.36 + hpitch * 0.4 + dn * 0.1, hyaw * 0.4 - dn * 0.1, o.hr * 0.3 * live - dn * 0.3);
      r.rot(B.head, ram * 0.2 + hpitch * 0.6 - o.lean * 0.3 * live, hyaw * 0.6, o.hr * 0.7 * live - dn * 0.45);

      const chew = sat(g(o, 'chew'));
      const open = clamp(o.mouth + chew * (0.12 + 0.12 * Math.sin(t * 9)), 0, 1.3);
      const jo = lerp(open * 0.95, 0.35, dn);
      r.rot(B.chin, JAW.rot(jo - 0.04), chew * Math.sin(t * 9 + 1.5) * 0.05, 0);

      // mane
      const br = bristle * 0.25;
      r.rot(B.beard, clamp(my * 0.5 + mv * 0.15 + Math.sin(gp * 2) * 0.06 * mv - br * 0.6, -0.4, 0.5) * live, 0, mx * 0.5 + gs * 0.06 * walk);
      for (const [s, sg] of [['L', 1], ['R', -1]]) r.rot(B['ruff' + s], my * 0.3, 0, (sg * (br + Math.abs(my) * 0.3) + mx * 0.3) * live);

      // ground contact for the torso
      r.fkAll(1);
      let lo = r.lowest(core);
      if (dn > 0) { P.position.y += (0.005 - lo) * smooth(0.15, 1, dn); P.position.x += 0.35 * dn; r.fkAll(1); lo = r.lowest(core); }
      if (lo < 0.005 - lift) { P.position.y += 0.005 - lift - lo; r.fkAll(1); }
      // tuck the beard up rather than let it prop the body off the floor
      const bl = r.low(B.beard) + lift;
      if (bl < 0.01) { B.beard.scale.setScalar(clamp(1 - (0.01 - bl) * 2.5, 0.6, 1)); }

      // legs
      const tuck = sat(g(o, 'tuck'));
      for (const L of legs) {
        const par = L.up.parent;
        const keep = 1 - 0.8 * mv * c.bat;
        let fz = (L.hind ? o.bz : o['fz' + L.s]) * keep, fy = Math.max(0, L.hind ? o.by : o['fy' + L.s]);
        stride(gait + L.walk, 0.62, st); stride(gait + L.gal, 0.4, st2);
        const gz = lerp(st.z, st2.z, G_), gy = lerp(st.y, st2.y, G_);
        const sw = G_ > 0.5 ? st2.s : st.s;
        fz += gz * strideL * mv; fy += gy * lerp(0.055, 0.1, G_) * (L.hind ? 1 : 0.85) * mv;
        let flex = (sw >= 0 ? Math.sin(Math.min(1, sw * 1.15) * Math.PI) : 0) * (L.hind ? 0.45 : 0.9) * lerp(0.8, 1.3, G_) * mv;
        flex += clamp(Math.max(0, L.hind ? o.by : o['fy' + L.s]) * 6, 0, 0.8);
        if (!L.hind && L.sg > 0 && paw > 0) {
          // reach forward, plant, rake back
          const u_ = pawPh % 1; let pz, py, pf;
          if (u_ < 0.45) { const k = u_ / 0.45; pz = lerp(-0.1, 0.17, smooth(0, 1, k)); py = Math.sin(k * Math.PI) * 0.11; pf = Math.sin(k * Math.PI) * 0.9; }
          else { const k = (u_ - 0.45) / 0.55; pz = lerp(0.17, -0.1, k * k * (3 - 2 * k)); py = 0.004; pf = k * 0.5; }
          fz = lerp(fz, pz, paw); fy = lerp(fy, py, paw); flex = lerp(flex, pf, paw);
        }
        L.t.copy(L.rest); L.t.x += L.sg * o.fx * keep; L.t.y += fy; L.t.z += fz;
        L.frame.identity();
        let toe = flex * 0.6;
        let free = tuck;
        if (L.hind) _t.set(L.rest.x, 0.2, L.rest.z - 0.06); else _t.set(L.rest.x, 0.22, L.rest.z + 0.06);
        let ff = L.hind ? 0.5 : 1.0;
        if (!L.hind && rear > 0.01) {
          free = Math.max(free, smooth(0.05, 0.5, rear));
          const pawl = Math.sin(t * 9 + L.sg * 1.6) * 0.05;
          _t.set(L.rest.x, 0.24 + pawl, L.rest.z + 0.12 + pawl); ff = 1;
        }
        if (L.hind && kick > 0.01) { free = Math.max(free, kick); _t.set(L.rest.x, 0.24, L.rest.z - 0.22); ff = -0.1; }
        if (dn > 0.01) { free = Math.max(free, smooth(0, 0.5, dn)); _t.set(L.rest.x * 1.05, 0.16, L.rest.z + (L.hind ? -0.1 : 0.1)); ff = L.hind ? 0.2 : 0.4; }
        if (free > 0) {
          r.at(par, _t, _w); _w.y = Math.max(_w.y, 0.08 - lift);
          L.t.lerp(_w, free); L.frame.slerp(par.userData.wq, free); flex = lerp(flex, ff, free); toe = flex * 0.6;
        }
        L.solve(flex, toe, -lift);
      }

      // tails
      tq.slerpQuaternions(ID, P.userData.wq, 0.5 * live + dn);
      const energy = 0.5 + c.bat * 0.6 + Math.max(0, o.wag) * 0.8 + mv * 0.5;
      for (const T of tails) {
        const { ch, i } = T, side = i === 0 ? 0 : i === 1 ? 1 : -1;
        T.sy.v -= vel.x * dt * 10; T.sp.v -= (vel.y + vel.z * 0.5) * dt * 10;
        const sy = T.sy.step(0, dt), sp = T.sp.step(0, dt);
        // each tail cracks on its own schedule
        if (dt > 0) {
          T.next -= dt * (1 + c.bat * 1.5 + lash * 4);
          if (T.next < 0 && T.whip <= 0) { T.whip = 1e-3; T.wdir = Math.random() < 0.5 ? -1 : 1; T.next = 1.5 + Math.random() * 3; }
          if (T.whip > 0) { T.whip += dt / 0.7; if (T.whip >= 1) T.whip = 0; }
        }
        const ph = tph * T.rate + T.ph;
        const amp = (0.06 * energy + 0.1 * Math.min(lash, 1.5)) * live;
        ch.start(); acc.copy(tq);
        for (let j = 0; j < ch.n; j++) {
          const fr = (j + 1) / ch.n;
          let wk = 0;
          if (T.whip > 0) { const x = T.whip * 1.6 - fr * 0.6; wk = x > 0 && x < 1 ? Math.sin(x * TAU) * Math.sin(x * Math.PI) * 0.3 : 0; }
          const yawA = (Math.sin(ph - j * 0.75) * amp * (0.5 + fr) + o.tCurl * 0.16 - side * spread * 0.06 + sy * 0.2 + wk * T.wdir) * live;
          const pitA = (o.tLift * 0.05 + Math.cos(ph * 0.8 - j * 0.7) * amp * 0.6 + sp * 0.15 - gal * 0.1 - walk * 0.03 + wk * 0.5) * live;
          _d.copy(ch.dir[j]).applyQuaternion(acc);
          _q.setFromAxisAngle(UP, yawA); acc.premultiply(_q); _d.applyQuaternion(_q);
          _v.crossVectors(_d, UP); if (_v.lengthSq() < 1e-3) _v.copy(XA); _v.normalize();
          _q.setFromAxisAngle(_v, pitA); acc.premultiply(_q); _d.applyQuaternion(_q);
          if (dn > 0) { flat.set(-0.2 + side * 0.5 - fr * 0.3, -0.3 + fr * 0.35, -1).normalize(); _d.lerp(flat, dn * 0.85).normalize(); }
          const a = ch.p[j], b = ch.p[j + 1], len = ch.len[j], fl = (j === ch.n - 1 ? 0.06 : 0.025) - lift;
          b.copy(a).addScaledVector(_d, len);
          if (b.y < fl) {
            const dy = clamp(fl - a.y, -len * 0.95, len * 0.95); let hz = Math.hypot(_d.x, _d.z); if (hz < 1e-3) { _d.set(0, 0, -1); hz = 1; }
            const s = Math.sqrt(len * len - dy * dy) / hz; b.set(a.x + _d.x * s, a.y + dy, a.z + _d.z * s);
          }
        }
        ch.apply();
      }

      const idleSnort = pulse(t, 4.3, 0.6, 1) * c.bat * (1 - act);
      snort.set(t, Math.max(sat(g(o, 'snort')), idleSnort * 0.8) * live, dt);
      dust.at.set(paw > 0.3 ? 0.16 : 0, 0, paw > 0.3 ? 0.12 : -0.2);
      const grounded = c.c && c.c.obj.position.y > 0.5 * c.c.obj.scale.y && c.bat > 0.5 ? 0 : 1;
      dust.set(t, sat(g(o, 'dust')) * live * grounded, dt);
      u.uFx.value.set(jo, 0, 0, 0);
    },
  };
}

export default mon({
  id: 'tauros', size: 1.5, height: 1.0, radius: 0.62, center: 0.52, mouthBone: 'head',
  res: 0.006, tris: 10000, blend: 0.05, skinSoft: 0.03, aoReach: 0.14,
  base: { c: 0xc49460, c2: 0xa47646, lo: 0.1, hi: 0.85 },
  colors: {
    mane: { c: 0x7a5a46, c2: 0x5a4034, lo: 0.3, hi: 0.95 },
    horn: { c: 0xaeb2c0, c2: 0x7c8094 },
    hoof: { c: 0x55576a, c2: 0x34343f },
    nose: 0x6a5650,
    tuft: { c: 0x8a90aa, c2: 0x565a72 },
  },
  shiny: {
    base: { c: 0x8cc462, c2: 0x6aa648 },
    mane: { c: 0x4a7c4a, c2: 0x345e3a },
    nose: 0x4a5a48,
    tuft: { c: 0xc08aa8, c2: 0x86566e },
  },
  eyes: { color: 0x2a1c18, color2: 0x6a4a3a, color3: 0x120a08, white: 0xfffaf0 },
  shinyEyes: { color: 0x8a2a1a, color2: 0xd0603a, color3: 0x3a0e08 },
  line: 0x3a2214, outline: 0x3e2616, ao: 0xb89888, glow: 0xffc070,
  shinyLook: { line: 0x262a12, outline: 0x2a3014, ao: 0xa0a888 },
  shade: { rim: 0.45, soft: 0.18, ramp: -0.05 },
  glslHead, build, skin, mesh, rig,
  anim: {
    energy: 0.8, breath: 2.6,
    battle: full({ hy: -0.03, ram: 0.45, hp: -0.1, fzL: 0.06, fzR: -0.03, fx: 0.02, angry: 0.6, tLift: 0.3, wag: 0.5, bristle: 0.4, spread: 0.4 }),
    windup: full({ ...wind, z: 0, snort: 0.6 }),
    strike: full({ ...strike, z: 0.04, fy: 0.02 }),
    clips, fast, fidgets,
  },
});
