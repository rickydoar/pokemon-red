import * as THREE from 'three';
import { clamp, damp, lerp, smooth, rng } from '../../../core.js';
import { shader, QUALITY } from '../../shared.js';
import { creature, clip } from '../kit/index.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const f = (v) => (+v).toFixed(4);
const g3 = (a) => `vec3(${(a.isVector3 ? a.toArray() : a).map(f).join(',')})`;
const TAU = Math.PI * 2;

// ---- proportions (model units) ----
const HEAD = [0, 0.665, 0.0], HR = [0.275, 0.205, 0.238];
// Arms are bound out to the side in their own shells, so they never fuse with the head or stain it with occlusion.
const SH = [0.155, 0.44, 0.03], EL = [0.28, 0.445, 0.06], WR = [0.38, 0.535, 0.09];
const GRIP = [0.295, 0.665, 0.085];
const BY = 0.588; // mouth line
const BZ0 = 0.12, BZ1 = 0.43; // bill root and tip
let eyeAt = [0.12, 0.72, 0.2], eyeN = [0.45, 0.25, 0.86];

// ---------- parametric bill, spliced into the baked skin ----------
const curve = (keys) => (t) => {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i], [t1, b] = keys[i + 1], u = clamp((t - t0) / (t1 - t0), 0, 1);
  const p0 = keys[Math.max(0, i - 1)], p3 = keys[Math.min(keys.length - 1, i + 2)];
  const m0 = (b - p0[1]) / (t1 - p0[0]), m1 = (p3[1] - a) / (p3[0] - t0), d = t1 - t0;
  return (2 * u ** 3 - 3 * u ** 2 + 1) * a + (u ** 3 - 2 * u ** 2 + u) * d * m0 + (-2 * u ** 3 + 3 * u ** 2) * b + (u ** 3 - u ** 2) * d * m1;
};
const billW = curve([[0, 0.168], [0.4, 0.166], [0.7, 0.174], [1, 0.172]]);
const billH = curve([[0, 0.08], [0.4, 0.078], [0.62, 0.07], [0.8, 0.07], [1, 0.062]]);
const billB = curve([[0, 0.0], [0.4, -0.004], [0.75, -0.01], [1, -0.018]]);
const nose = (t, s = 0.68) => (t < s ? 1 : Math.sqrt(Math.max(0, 1 - ((t - s) / (1 - s)) ** 2.3)));
const cap = (t, s) => (t < s ? 1 : Math.sqrt(Math.max(0, 1 - ((t - s) / (1 - s)) ** 2.2)));
const billZ = (t) => lerp(BZ0, BZ1, t);

// Outline where the bill meets the face, from the right edge to the crown.
const ROOT = new THREE.SplineCurve([[0.168, 0], [0.165, 0.02], [0.152, 0.04], [0.128, 0.056], [0.1, 0.068], [0.07, 0.084], [0.044, 0.108], [0.021, 0.124], [0, 0.13]].map(([x, y]) => new THREE.Vector2(x, y)));
const rootAt = ROOT.getSpacedPoints(64);

function loft(out, nu, nv, fn, bone) {
  const base = out.p.length / 3, P = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) P.push(fn(i / nu, j / nv));
  const N = P.map(() => V3()), e1 = V3(), e2 = V3(), n = V3(), I = (i, j) => j * nu + ((i + nu) % nu);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = I(i, j), b = I(i + 1, j), c = I(i + 1, j + 1), d = I(i, j + 1);
    n.crossVectors(e1.subVectors(P[c].p, P[a].p), e2.subVectors(P[d].p, P[b].p));
    for (const k of [a, b, c, d]) N[k].add(n);
    out.i.push(base + a, base + b, base + c, base + a, base + c, base + d);
  }
  const tipN = V3(); for (let i = 0; i < nu; i++) tipN.add(N[I(i, nv)]);
  for (let i = 0; i < nu; i++) N[I(i, nv)].copy(tipN);
  P.forEach((q, k) => { N[k].normalize(); out.p.push(q.p.x, q.p.y, q.p.z); out.n.push(N[k].x, N[k].y, N[k].z); out.a.push({ bone, ...q }); });
}

/** Point on the top of the upper bill. s runs 0 at the right edge to 1 at the crown. */
function billTop(s, t) {
  const r = rootAt[Math.round(s * 64)];
  const k = nose(t), W = billW(t) * k, kh = cap(t, 0.78) * (0.5 + 0.45 * k + 0.05), H = billH(t) * kh;
  const th = s * Math.PI / 2, c = Math.cos(th), sn = Math.sin(th);
  const x = W * Math.pow(Math.max(c, 0), 0.95), y = H * Math.pow(Math.max(sn, 0), 0.8);
  // the crown of the root runs a little further forward than its flanks
  const m = smooth(0.23 + 0.11 * s, 0.64 + 0.1 * s, t);
  return [lerp(r.x, x, m), lerp(r.y, y, m)];
}

function billGeometry() {
  const out = { p: [], n: [], a: [], i: [] };
  const ease = (v) => 1 - (1 - v) ** 1.4;
  // upper bill: 48 steps over the top, 16 underneath
  const NT = 48, NB = 16, NU = NT + NB;
  loft(out, NU, 26, (u, v) => {
    const t = ease(v), i = Math.round(u * NU), y0 = BY + billB(t);
    if (i <= NT) {
      const s = i <= NT / 2 ? i / (NT / 2) : (NT - i) / (NT / 2), [x, y] = billTop(s, t);
      return { p: V3(i <= NT / 2 ? x : -x, y0 + y, billZ(t)), ao: lerp(0.9, 1, smooth(0.3, 0.5, t)), inner: 0.04 };
    }
    const c = -1 + (2 * (i - NT)) / NB, ax = Math.abs(c), W = billTop(0, t)[0], kh = cap(t, 0.78);
    return { p: V3(c * W, y0 - 0.016 * Math.sqrt(Math.max(0, 1 - ax ** 3)) * kh, billZ(t)), ao: 0.7, inner: Math.max((ax - 0.82) * 0.12, (t - 0.92) * 0.3) };
  }, 'head');
  // lower bill
  loft(out, 36, 18, (u, v) => {
    const t = ease(v), th = u * TAU, c = Math.cos(th), s = Math.sin(th), ax = Math.abs(c);
    const tt = t * 0.94, k = nose(t, 0.64), kh = cap(t, 0.74) * (0.55 + 0.45 * k), W = billW(tt) * lerp(0.82, 0.9, smooth(0.3, 0.55, tt)) * k;
    const y = s < 0 ? -0.046 * kh * Math.pow(Math.max(0, 1 - ax ** 2.6), 0.55) : 0.008 * (1 - ax * ax) * kh;
    return { p: V3(c * W, BY + billB(tt) - 0.012 + y, billZ(tt)), ao: 0.8, inner: s > 0.05 ? Math.max((ax - 0.8) * 0.12, (t - 0.9) * 0.3) : 0.04 };
  }, 'jaw');
  // throat: stretches between the jaws so the open mouth has a back wall
  loft(out, 16, 6, (u, v) => {
    const th = u * TAU, c = Math.cos(th), s = Math.sin(th), e = v > 0.99 ? 0 : 1;
    return { p: V3(c * 0.115 * e, BY - 0.012 + s * 0.004 * e, lerp(0.16, 0.285, v)), ao: 0.5, inner: -0.04, jaw: s < 0 ? 1 : 0 };
  }, 'head');
  return out;
}

let spliced = null;
function splice(geo, bones) {
  if (spliced) return spliced;
  const B = billGeometry(), n0 = geo.attributes.position.count, n1 = B.p.length / 3, n = n0 + n1;
  const g = new THREE.BufferGeometry();
  for (const [name, A] of Object.entries(geo.attributes)) {
    const arr = new A.array.constructor(n * A.itemSize); arr.set(A.array);
    g.setAttribute(name, new THREE.BufferAttribute(arr, A.itemSize, A.normalized));
  }
  const at = g.attributes, bi = (nm) => bones.findIndex((b) => b.name === nm);
  // Occlusion baked from the outstretched arms would stain the flanks once they move.
  const P = at.position.array, X8 = at.aAux.array, SI = at.skinIndex.array, SW = at.skinWeight.array;
  const armBones = new Set(bones.map((b, i) => (/^(sh|el|wr)/.test(b.name) ? i : -1)));
  for (let i = 0; i < n0; i++) {
    const x = Math.abs(P[i * 3]), y = P[i * 3 + 1], z = P[i * 3 + 2];
    if (armBones.has(SI[i * 4]) && SW[i * 4] > 100) { X8[i * 4] = Math.max(X8[i * 4], 215); continue; }
    if (at.aP0.array[i * 4] < 128) { X8[i * 4] = Math.max(X8[i * 4], 170); continue; }
    const k = smooth(0.1, 0.18, x) * smooth(0.2, 0.3, y) * (1 - smooth(0.62, 0.7, y)) * (1 - smooth(0.15, 0.25, Math.abs(z - 0.05)));
    X8[i * 4] = Math.max(X8[i * 4], 225 * k);
  }
  at.position.array.set(B.p, n0 * 3); at.normal.array.set(B.n, n0 * 3);
  B.a.forEach((q, i) => {
    const o = (n0 + i) * 4;
    at.aAux.array.set([q.ao * 255, 0, 0, 0], o);
    at.aP0.array.set([0, 255, Math.round(127.5 + 127.5 * clamp(q.inner / 0.04, -1, 1)), 255], o);
    at.aP1.array.set([255, 255, 255, 255], o);
    at.skinIndex.array.set([bi(q.jaw ? 'jaw' : q.bone), 0, 0, 0], o); at.skinWeight.array.set([255, 0, 0, 0], o);
  });
  const idx = new Uint16Array(geo.index.count + B.i.length); idx.set(geo.index.array);
  B.i.forEach((v, i) => (idx[geo.index.count + i] = v + n0));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingBox(); g.computeBoundingSphere();
  return (spliced = g);
}

// ---------- sculpt ----------
const TOP = HEAD[1] + HR[1] - 0.015;
const HAIR = [
  [[-0.012, TOP, 0], [-0.028, TOP + 0.07, 0.005], [-0.05, TOP + 0.135, 0.005]],
  [[0.005, TOP, -0.005], [0.022, TOP + 0.08, -0.015], [0.045, TOP + 0.155, -0.025]],
  [[0.02, TOP - 0.005, -0.01], [0.07, TOP + 0.05, -0.03], [0.125, TOP + 0.09, -0.05]],
];
const HAIR_R = [0.009, 0.0105, 0.012, 0.0135, 0.0148, 0.0158, 0.0165, 0.0168, 0.0168, 0.016, 0.012];

function build(S) {
  S.bone('hips', 'root', [0, 0.22, 0]);
  S.ball([0, 0.26, 0.0], [0.315, 0.23, 0.285]);
  S.ball([0, 0.245, 0.07], [0.265, 0.198, 0.235], { k: 0.07 });
  S.bone('chest', 'hips', [0, 0.38, 0]);
  S.ball([0, 0.42, -0.005], [0.255, 0.18, 0.23], { k: 0.1 });
  S.ball([0, 0.43, 0.03], [0.27, 0.1, 0.16], { k: 0.08 });
  S.bone('head', 'chest', [0, 0.52, 0.0]);
  S.ball(HEAD, HR, { k: 0.08 });
  S.ball([0, 0.625, 0.02], [0.28, 0.15, 0.228], { k: 0.06 });
  eyeAt = S.surf([0, 0.67, 0.02], [0.58, 0.33, 0.85]);
  eyeN = S.normal(eyeAt);
  S.bone('jaw', 'head', [0, BY, 0.17]);

  S.chain('tail', 'hips', [[0, 0.2, -0.16], [0, 0.2, -0.28], [0, 0.235, -0.38], [0, 0.3, -0.46]], [0.15, 0.11, 0.065, 0.012], { kind: 'tail', amp: 0.5, k: 0.09, inner: 0.03, group: 'tail' });

  HAIR.forEach((pts, i) => {
    const b = S.chain('hair' + i + '_', 'head', pts, null, { kind: 'dangle', bare: true, amp: 0 });
    S.spike(pts[0], pts[2], 0.012, { pts, radii: HAIR_R, color: 'hair', bones: b, nu: 10, seg: 12 });
  });

  S.both(() => {
    S.bone('shL', 'chest', SH); S.bone('elL', 'shL', EL); S.bone('wrL', 'elL', WR);
    S.with({ group: 'arm' }, () => S.shell({ res: 0.005, tris: 2400 }, () => {
      const d = V3(...WR).sub(V3(...EL)).normalize(), side = V3(0, 0, 1), nrm = V3().crossVectors(side, d).normalize();
      const H = (a, b = 0, c = 0) => V3(...WR).addScaledVector(d, a).addScaledVector(side, b).addScaledVector(nrm, c).toArray();
      const mid = V3(...SH).lerp(V3(...EL), 0.5).toArray(), mid2 = V3(...EL).lerp(V3(...WR), 0.5).toArray();
      S.tube([SH, mid, EL, mid2, WR], [0.065, 0.08, 0.086, 0.08, 0.068], { bones: ['shL', 'shL', 'elL', 'elL'], k: 0.03, inner: 0.02 });
      S.with({ bone: 'wrL' }, () => {
        S.ball(H(0.03), [0.068, 0.058, 0.05], { dir: nrm.toArray(), up: d.toArray(), k: 0.03 });
        for (const [b, a] of [[-0.052, 0.108], [0, 0.128], [0.052, 0.108]]) S.limb(H(0.05, b * 0.7), H(a, b * 1.3, -0.004), 0.03, 0.011, { k: 0.02 });
      });
    }));
    S.bone('legL', 'hips', [0.14, 0.2, 0.0]); S.bone('shinL', 'legL', [0.15, 0.12, 0.04]); S.bone('footL', 'shinL', [0.15, 0.05, 0.02]);
    S.limb([0.14, 0.2, 0.0], [0.15, 0.12, 0.04], 0.06, 0.05, { bone: 'legL', group: 'leg' });
    S.limb([0.15, 0.12, 0.04], [0.15, 0.06, 0.02], 0.045, 0.04, { bone: 'shinL', group: 'leg', k: 0.015 });
    S.with({ bone: 'footL', group: 'foot' }, () => S.shell({ res: 0.004, tris: 1300, color: 'bill', floor: 0 }, () => {
      const o = [0.15, 0.03, 0.02], yaw = 0.3;
      const P = (a, l, y = 0.022) => [o[0] + Math.sin(a + yaw) * l, y, o[2] + Math.cos(a + yaw) * l];
      S.ball(P(0, 0, 0.035), [0.055, 0.042, 0.058]);
      S.limb(P(0, 0.02, 0.03), P(0, 0.16, 0.022), 0.05, 0.11, { flat: 0.3, k: 0.03 });
      for (const a of [-0.5, 0, 0.5]) S.limb(P(a, 0.05, 0.032), P(a, 0.245, 0.016), 0.045, 0.013, { flat: 0.6, k: 0.04 });
      S.carve(() => { for (const a of [-0.25, 0.25]) S.ball(P(a, 0.33, 0.02), [0.07, 0.1, 0.1], { rot: [0, a + yaw, 0] }); }, 0.02);
    }));
  });
}

// ---------- face ----------
// uEye: blink, strain, happy, hurt.  uEye2: look x, look y, wide, psychic.  uFace.y: dizzy.
function faceCode() {
  const N = V3(...eyeN).normalize(), R = V3().crossVectors(V3(0, 1, 0), N).normalize(), U = V3().crossVectors(N, R);
  return /* glsl */`{
  vec3 ed = q - ${g3(eyeAt)}; vec2 e = vec2(dot(ed, ${g3(R)}), dot(ed, ${g3(U)}));
  if (abs(dot(ed, ${g3(N)})) < .09 && length(e) < .13) {
    float blink = uEye.x, strain = uEye.y, happy = uEye.z, hurt = uEye.w, psy = uEye2.w, dizzy = uFace.y;
    vec2 er = vec2(.062, .05)*(1.+uEye2.z*.1);
    vec3 ink = vec3(.045,.025,.02);
    e = cRot(.08)*e;
    float shape = cEll(e, er), ux = clamp(e.x/er.x, -1.2, 1.2), bow = max(1.-ux*ux, 0.);
    float cy = -er.y*.25, ob = 1.-blink;
    float top = mix(er.y*1.15, cy, blink) - strain*(er.y*.62-er.y*.42*ux)*ob - bow*er.y*.15*blink;
    float bot = mix(-er.y*1.15, cy, blink) - bow*er.y*.15*blink + (strain*.22+happy*.3)*er.y*ob + happy*bow*er.y*.25*ob;
    float ap = max(shape, max(e.y-top, bot-e.y));
    float shut = smoothstep(.4, .6, hurt), vis = (1.-shut)*(1.-smoothstep(.85, 1., blink));
    float ins = cFill(ap)*vis;
    col = mix(col, ink, cFill(ap-.0048)*vis);
    col = mix(col, ink, cFill(max(abs(e.y-(cy-bow*er.y*.15))-.0045*(.4+.6*bow), abs(e.x)-er.x*.95))*smoothstep(.8, .95, blink)*(1.-shut));
    vec3 ec = mix(vec3(1.,.995,.98), vec3(.78,.8,.9), smoothstep(-.022, -.002, max(e.y-top, e.y<0.?-1.:shape))*.5);
    vec2 pp = e - vec2(-.01, -.002) - vec2(uEye2.x*side, uEye2.y)*er*.3;
    pp += vec2(sin(uFace.w*60.), cos(uFace.w*53.))*.0025*strain;
    float pr = .0092*(1.-uEye2.z*.3)*(1.-strain*.2), pw = clamp(length(fwidth(e))*.7, 1e-4, .007);
    pr = max(pr, pw*1.3);
    ec = mix(ec, ink, (1.-smoothstep(pr-pw, pr+pw, length(pp)))*(1.-dizzy));
    // dizzy spiral
    float sr = length(e), sa = atan(e.y, e.x+1e-5);
    float sp = abs(fract(sr/.016 - sa/6.28318 - uFace.w*1.5)-.5)*.016;
    ec = mix(ec, ink, cFill(max(sp-.0028, sr-.04))*dizzy);
    // psychic glow
    float pg = length(e/er);
    vec3 pc = mix(vec3(.85,1.,1.), vec3(.25,.7,1.), smoothstep(.1, 1., pg));
    pc += .25*sin(pg*14.-uFace.w*14.);
    ec = mix(ec, pc*1.25, psy);
    col = mix(col, ec, ins); gEye = ins*(1.-psy*.5); gGlow = max(gGlow, ins*psy*.6);
    col = mix(col, vec3(.4,.8,1.), (1.-smoothstep(0., .03, ap))*psy*(1.-ins)*.5);
    float r = er.x*.62;
    float hd = min(cSeg(e, vec2(r*.8,r*.7), vec2(-r*.8,0.)), cSeg(e, vec2(r*.8,-r*.7), vec2(-r*.8,0.)))-.0065;
    col = mix(col, ink, cFill(hd)*shut);
  }
}`;
}

const GLSL = /* glsl */`{
  float isBill = cLayer(vP0.x), isHair = cLayer(vP0.y), isIn = cLayer(vP0.z);
  if (isBill > .5 && p.y > .4) {
    // nostrils
    vec2 n = cRot(.45)*vec2(q.x-.03, (q.y-${f(BY + 0.098)})*.8 - (q.z-.258)*.6);
    float nd = cEll(n, vec2(.0045, .012));
    float on = step(.22, p.z)*step(p.z, .31)*step(${f(BY + 0.05)}, p.y);
    col = mix(col, col*vec3(.32,.22,.18), cFill(nd)*on);
    // soft shade under the lip
    col *= mix(vec3(.86,.8,.76), vec3(1.), smoothstep(${f(BY - 0.06)}, ${f(BY + 0.02)}, p.y));
    col *= mix(vec3(1.), vec3(.93,.88,.84), smoothstep(.1, .18, q.x)*smoothstep(.36, .24, p.z));
    // deeper red toward the throat
    col = mix(col, mix(uPal[3], uPal[3]*.5, smoothstep(.4, .25, p.z)), isIn);
    gIn = isIn*.8;
  } else if (isBill > .5) {
    col = mix(col, uPal[1], .6);
  } else if (isHair > .5) {
    col = mix(col, vec3(.12,.12,.18), smoothstep(${f(TOP + 0.05)}, ${f(TOP + 0.15)}, p.y)*.5);
    gSpec = .15;
  } else {
    // warm the lower belly slightly
    col *= mix(.93, 1., smoothstep(.05, .4, p.y));
  }
}`;

// ---------- effects around the head ----------
let fxGeo = null;
function getFxGeo() {
  if (fxGeo) return fxGeo;
  const c = [], info = [], idx = []; let n = 0;
  const quad = (k, a = 0, b = 0, d = 0) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.push(x, y); info.push(k, a, b, d); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; };
  quad(0, 0); quad(0, 0.33); quad(0, 0.66); // psychic rings
  quad(1); // aura
  for (let i = 0; i < 4; i++) quad(2, i); // ache marks
  quad(3); // question mark
  const R = rng(3), m = Math.round(10 * QUALITY.k);
  for (let i = 0; i < m; i++) quad(4, R(), R(), R());
  fxGeo = new THREE.BufferGeometry();
  fxGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  fxGeo.setAttribute('aC', new THREE.Float32BufferAttribute(c, 2));
  fxGeo.setAttribute('aI', new THREE.Float32BufferAttribute(info, 4));
  fxGeo.setIndex(idx);
  fxGeo.boundingBox = new THREE.Box3(V3(-0.05, -0.05, -0.05), V3(0.05, 0.05, 0.05));
  return fxGeo;
}
function makeFx() {
  const u = { uA: { value: new THREE.Vector4() } }; // time, psychic, ache, question
  const mat = shader({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`
attribute vec2 aC; attribute vec4 aI; uniform vec4 uA; varying vec2 vC; varying vec4 vI; varying float vK;
void main(){
  float k = aI.x, t = uA.x, S = length(modelMatrix[0].xyz); vC = aC; vI = aI;
  vec3 o = (modelMatrix*vec4(0., ${f(HEAD[1] - 0.52)}, 0., 1.)).xyz;
  vec4 mv = viewMatrix*vec4(o, 1.);
  vec2 off = vec2(0.); float sz = .1;
  if (k < .5) { float ph = fract(t*1.6+aI.y); sz = mix(.22, .62, ph); vK = uA.y*sin(ph*3.14159); mv.z += .1*S; }
  else if (k < 1.5) { sz = .55; vK = uA.y*(.8+.2*sin(t*20.)); mv.z -= .15*S; }
  else if (k < 2.5) {
    float i = aI.y, sd = mod(i, 2.)*2.-1., hi = floor(i/2.);
    float a = mix(.35, .95, hi), pul = .5+.5*sin(t*16.+i*1.7);
    off = vec2(cos(a)*sd, sin(a))*(.36+.03*pul); sz = .06; vK = uA.z*(.55+.45*pul);
    vC = mat2(cos(a), -sin(a), sin(a), cos(a))*vec2(aC.x*sd, aC.y);
    mv.z += .3*S;
  } else if (k < 3.5) { off = vec2(.2, .36+.015*sin(t*5.)); sz = .09*uA.w; vK = uA.w; mv.z += .3*S; }
  else { float l = fract(t*.9+aI.y*5.), a = aI.z*6.283+t*3.; off = vec2(cos(a), sin(a)*.8)*(.25+.3*l); sz = .025*sin(l*3.14159); vK = uA.y; mv.z += .2*S; }
  mv.xy += (off+aC*sz)*S;
  gl_Position = projectionMatrix*mv;
}`,
    fragmentShader: /* glsl */`
uniform vec4 uA; varying vec2 vC; varying vec4 vI; varying float vK;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
void main(){
  if (vK < .01) discard;
  float k = vI.x, r = length(vC); vec3 c; float a, occ;
  vec3 psy = mix(vec3(.3,.75,1.6), vec3(1.1,.5,1.6), .5+.5*sin(uA.x*6.+vI.y*9.));
  if (k < .5) { float d = abs(r-.85); a = ((1.-smoothstep(.0,.05,d)) + (1.-smoothstep(0.,.15,d))*.35)*vK*step(r,1.); c = psy; occ = .35; }
  else if (k < 1.5) { float g = max(1.-r,0.); a = g*g*.7*vK; c = psy; occ = .1; }
  else if (k < 2.5) {
    vec2 p = vC;
    float d = min(min(seg(p, vec2(-.8,-.1), vec2(-.25,.35)), seg(p, vec2(-.25,.35), vec2(.2,-.3))), seg(p, vec2(.2,-.3), vec2(.8,.15)));
    float fill = 1.-smoothstep(.13,.2,d), edge = 1.-smoothstep(.24,.32,d);
    a = edge*vK; c = mix(vec3(.35,.05,.03), vec3(1.3,.35,.2), fill); occ = 1.;
  } else if (k < 3.5) {
    vec2 p = vC-vec2(0.,.3); float an = atan(p.y,p.x);
    float arc = abs(length(p)-.36); if (an < -1.2 && an > -3.3) arc = 9.;
    float d = min(arc, seg(vC, vec2(.13,-.04), vec2(0.,-.3)));
    d = min(d-.14, length(vC-vec2(0.,-.72))-.16);
    float fill = 1.-smoothstep(-.03,.03,d), edge = 1.-smoothstep(.08,.14,d);
    a = edge*vK; c = mix(vec3(.12,.1,.2), vec3(1.1), fill); occ = 1.;
  } else { a = max(1.-r,0.)*vK; c = psy*1.5; occ = .2; }
  gl_FragColor = vec4(c*a, a*occ);
}`,
  });
  const m = new THREE.Mesh(getFxGeo(), mat); m.frustumCulled = false; m.raycast = () => {}; m.renderOrder = 6; m.visible = false;
  return { mesh: m, u };
}

// ---------- animation ----------
// Extra channels: free (both hands off the head), freeL/freeR, psy, ache, dizzy, huh, squeeze.
const MAP = { free: 'aux', psy: 'aux2', freeL: 'fold', freeR: 'flap', ache: 'bz', dizzy: 'by', huh: 'beat', squeeze: 'ear' };
const mp = (o) => { const r = {}; for (const k in o) r[MAP[k] || k] = o[k]; return r; };
const C = (dur, keys, x) => clip(dur, keys.map(([t, o, e]) => [t, mp(o), e]), x);

const crouch = { hy: -0.04, lean: 0.2, hp: 0.15, sq: 0.1, squeeze: 0.6 };
const wind = { hz: -0.08, hy: -0.03, lean: -0.25, hp: -0.15, sq: 0.1, free: 1, up: 1.0, fw: 0.1, bend: 0.2, angry: 0.8, mouth: 0.5, tLift: 0.3 };
const swipe = { hz: 0.16, y: 0.04, hy: -0.02, twist: 0.25, lean: 0.35, hp: -0.3, sq: -0.08, free: 1, upL: 0.5, fwL: 1.1, upR: -0.1, fwR: 1.3, bend: 0, angry: 0.9, mouth: 1, fzL: 0.08, fy: 0.03, tCurl: 0.6 };
const gather = { hz: -0.05, hy: -0.03, lean: -0.2, hp: -0.15, sq: 0.08, squeeze: 1, ache: 1, angry: 0.7, psy: 0.6, glow: 0.2, puff: 0.8, shake: 0.5 };
const blast = { hz: 0.08, hy: -0.02, lean: 0.3, hp: -0.2, sq: -0.06, squeeze: 1, psy: 1, glow: 0.4, mouth: 1.1, wide: 1, shake: 0.6, tLift: 0.4 };
const ouch = { z: -0.08, hz: -0.05, lean: -0.25, hp: -0.2, hr: 0.2, sq: 0.1, free: 0.8, up: 0.5, fw: 0.5, bend: 0.4, hurt: 1, mouth: 0.8, tLift: -0.3 };
const ko = { down: 1, dizzy: 1, mouth: 0.4, free: 1, upL: -0.3, fwL: 0.8, upR: 0.9, fwR: 1.2, bend: 0.3, fy: 0.03, fzL: 0.05, fzR: -0.03 };
const brace = { hy: -0.05, lean: 0.3, hp: 0.3, sq: 0.1, squeeze: 1, blink: 1, shake: 0.3 };
const hop = { y: 0.16, sq: -0.1, lean: -0.1, hp: -0.15, free: 1, up: 0.9, fw: 0.3, bend: 0.2, happy: 1, mouth: 0.9, wag: 1.5, tLift: 0.5, fy: 0.04 };
const land = { hy: -0.04, sq: 0.12, free: 1, up: 0.1, fw: 0.4, bend: 0.4, happy: 1, mouth: 0.5, wag: 1.5 };

const clips = {
  intro: C(1.3, [[0, { ...crouch, sq: 0.16, blink: 1 }], [0.15, { ...crouch }], [0.3, { y: 0.1, sq: -0.1, lean: -0.15, hp: -0.2, wide: 1, mouth: 0.8, free: 0.7, up: 0.7, fw: 0.3 }, 'out'],
    [0.45, { ...crouch, squeeze: 1 }, 'in'], [0.6, { lean: -0.15, hp: -0.2, hr: 0.15, squeeze: 1, ache: 1, angry: 0.6, mouth: 1, shake: 0.6, psy: 0.5, glow: 0.2 }, 'back'],
    [0.8, { lean: -0.1, hp: -0.15, hr: -0.12, squeeze: 1, ache: 1, angry: 0.6, mouth: 0.7, shake: 0.4, psy: 0.3 }], [1, {}]]),
  attack: C(0.75, [[0, {}], [0.3, wind, 'out'], [0.46, swipe, 'snap'], [0.68, { ...swipe, hz: 0.13, y: 0, twist: -0.25, upL: -0.2, fwL: 1.3, upR: 0.5, fwR: 1.1, mouth: 0.6, tCurl: -0.5 }], [1, {}]]),
  shoot: C(1.0, [[0, {}], [0.28, gather, 'out'], [0.4, blast, 'snap'], [0.78, { ...blast, hz: 0.05, shake: 0.3, psy: 0.8 }], [1, {}]]),
  charge: C(1.1, [[0, {}], [0.25, { ...crouch, squeeze: 1, ache: 1, angry: 0.8, psy: 0.4, glow: 0.2, shake: 0.5 }, 'out'],
    [0.85, { y: 0.08, lean: -0.15, hp: -0.25, squeeze: 1, ache: 0.5, psy: 1, glow: 0.5, wide: 1, mouth: 0.6, shake: 1, fy: 0.03, tLift: 0.5 }], [1, { psy: 0.6, glow: 0.2 }]]),
  hit: C(0.6, [[0, { ...ouch, sq: 0.15, free: 0.4 }], [0.2, ouch, 'out'], [0.55, { hz: -0.02, lean: 0.1, hp: 0.15, squeeze: 1, ache: 0.8, angry: 0.5, blink: 0.3 }], [1, {}]], { scaled: true }),
  faint: C(1.2, [[0, ouch], [0.2, { ...ouch, hurt: 0, dizzy: 1, free: 1, up: 0, side: -0.2, hx: 0.03, hr: 0.25 }, 'out'], [0.4, { dizzy: 1, free: 1, up: -0.3, side: 0.2, hx: -0.03, hr: -0.25, mouth: 0.4, hy: -0.03 }],
    [0.72, ko, 'in'], [0.82, { ...ko, y: 0.04, sq: 0.06 }, 'out'], [0.92, ko, 'in'], [1, ko]], { hold: true }),
  guard: C(0.9, [[0, {}], [0.2, brace, 'back'], [0.75, { ...brace, shake: 0.5 }], [1, {}]]),
  happy: C(1.5, [[0, {}], [0.12, land, 'out'], [0.3, { ...hop, hr: 0.15 }, 'out'], [0.46, land, 'in'], [0.64, { ...hop, hr: -0.15 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: C(1.6, [[0, {}], [0.25, { hr: 0.34, side: 0.1, huh: 1, wide: 0.5 }, 'back'], [0.55, { hr: 0.34, side: 0.1, huh: 1, mouth: 0.5 }], [0.8, { hr: 0.3, side: 0.08, huh: 1, blink: 0 }], [1, {}]]),
};
const fast = {
  attack: C(0.55, [[0, wind], [0.25, swipe, 'snap'], [0.55, { ...swipe, hz: 0.13, y: 0, twist: -0.25, upL: -0.2, fwL: 1.3, upR: 0.5, fwR: 1.1, mouth: 0.6, tCurl: -0.5 }], [1, {}]]),
  shoot: C(0.8, [[0, gather], [0.15, blast, 'snap'], [0.7, { ...blast, hz: 0.05, shake: 0.3, psy: 0.8 }], [1, {}]]),
};
const ache = { squeeze: 1, ache: 1, angry: 0.7, hp: 0.12, lean: 0.12, shake: 0.3 };
const fidgets = [
  // headache
  C(2.6, [[0, {}], [0.15, { ...ache, hr: 0.2, side: 0.08, mouth: 0.4 }], [0.3, { ...ache, hr: -0.2, side: -0.08, mouth: 0.5 }], [0.45, { ...ache, hr: 0.2, side: 0.08, mouth: 0.4 }], [0.6, { ...ache, hr: -0.2, side: -0.08, mouth: 0.6, psy: 0.4 }], [0.8, { wide: 1, mouth: 0.3 }], [1, {}]]),
  // huh?
  C(2.8, [[0, {}], [0.2, { hr: -0.33, huh: 1, hyaw: 0.2 }], [0.6, { hr: -0.33, huh: 1, hyaw: 0.2, mouth: 0.3 }], [0.8, { hr: -0.3, huh: 0.6 }], [1, {}]]),
  // vacant look around, arms down
  C(3.0, [[0, {}], [0.15, { free: 1, up: -0.7, fw: 0.3, bend: 0.3, hyaw: 0.5 }], [0.4, { free: 1, up: -0.7, fw: 0.3, bend: 0.3, hyaw: 0.5, mouth: 0.4 }], [0.6, { free: 1, up: -0.6, fw: 0.4, bend: 0.3, hyaw: -0.5 }], [0.82, { free: 1, up: -0.7, fw: 0.3, bend: 0.3, hyaw: -0.4, wag: 1 }], [1, {}]]),
];

// ---------- rig ----------
const _a = V3(), _b = V3(), _c = V3(), _d = V3(), _e = V3(), _g = V3(), _t = V3(), _p = V3(), X = V3(), Y = V3(), Z = V3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');
function frameQ(out, dir, pole) { Y.copy(dir).normalize(); X.crossVectors(Y, pole); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, Y); return out.setFromRotationMatrix(_m.makeBasis(X, Y, Z)); }
class Spring { constructor(k, c) { this.x = 0; this.v = 0; this.k = k; this.c = c; } step(t, dt) { const n = Math.ceil(dt / 0.012), h = dt / Math.max(n, 1); for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } }

function makeArm(B, s, sg) {
  const up = B['sh' + s], lo = B['el' + s], hd = B['wr' + s];
  const S0 = up.position.clone(), E0 = S0.clone().add(lo.position), W0 = E0.clone().add(hd.position);
  const D = W0.clone().sub(S0).normalize(), pole = E0.clone().sub(S0); pole.addScaledVector(D, -pole.dot(D)).normalize();
  const d2 = W0.clone().sub(E0).normalize();
  // palm orientation while gripping: fingers up and inward, palm against the temple
  const gd = V3(-sg * 0.45, 1, 0.1).normalize();
  const back = V3().crossVectors(V3(d2.x * sg, d2.y, d2.z), V3(0, 0, 1)).normalize(); back.x *= sg; // back of the hand in the bind pose
  const gripQ = frameQ(new THREE.Quaternion(), gd, V3(sg, 0.45, 0.6).normalize()).multiply(frameQ(new THREE.Quaternion(), d2, back).invert());
  return {
    s, sg, up, lo, hd, l1: lo.position.length(), l2: hd.position.length(), gripQ,
    pole: V3(sg, -0.5, 0.45).normalize(),
    i1: frameQ(new THREE.Quaternion(), E0.clone().sub(S0), pole).invert(), i2: frameQ(new THREE.Quaternion(), d2, pole).invert(),
    grip: V3(GRIP[0] * sg, GRIP[1], GRIP[2]).sub(B.head.userData.bind),
  };
}
function solveArm(A, target, pole) {
  const { up, lo, l1, l2 } = A, H = up.position, D = _b.subVectors(target, H); let d = Math.max(D.length(), 1e-4); D.divideScalar(d);
  d = clamp(d, 0.08, (l1 + l2) * 0.995);
  const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
  const P = _c.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
  const K = _d.copy(H).addScaledVector(D, al).addScaledVector(P, hg), W = _e.copy(H).addScaledVector(D, d);
  frameQ(_q, _g.subVectors(K, H), pole).multiply(A.i1); up.quaternion.copy(_q);
  frameQ(_q3, _g.subVectors(W, K), pole).multiply(A.i2); lo.quaternion.copy(_q2.copy(_q).invert()).multiply(_q3);
}

const PROBES = [['hips', [0, 0.27, -0.27]], ['hips', [0, 0.03, 0.02]], ['hips', [0, 0.27, 0.29]], ['hips', [0.3, 0.27, 0]], ['hips', [-0.315, 0.26, 0]], ['hips', [-0.305, 0.22, -0.08]], ['hips', [-0.3, 0.22, 0.1]], ['hips', [0, 0.12, -0.2]],
  ['head', [0, 0.67, -0.23]], ['head', [0, 0.86, 0]], ['head', [0.26, 0.66, 0]], ['head', [-0.26, 0.66, 0]], ['head', [0, BY, 0.42]], ['head', [0, 0.78, -0.17]], ['tail2', [0, 0.3, -0.46]], ['wrL', WR], ['wrR', [-WR[0], WR[1], WR[2]]], ['wrR', [-WR[0] - 0.09, WR[1] + 0.08, WR[2] + 0.02]], ['footL', [0.33, 0.01, 0.17]], ['footL', [0.2, 0.01, 0.24]], ['elR', [-EL[0], EL[1] - 0.07, EL[2]]], ['footR', [-0.2, 0.01, 0.22]], ['footR', [-0.35, 0.005, 0.18]], ['footR', [-0.15, 0.01, -0.03]]];

function attach(ctx) {
  const g = splice(ctx.mesh.geometry, ctx.bones);
  // The bind pose holds the arms wider than the posed body.
  const box = g.boundingBox.clone(); box.min.x = -0.38; box.max.x = 0.38;
  for (const m of ctx.pivot.children) if (m.isSkinnedMesh) { m.geometry = g; m.boundingBox = box; }
  const B = ctx.B, fx = makeFx(); B.head.add(fx.mesh);
  if (ctx.shiny) ctx.u.uAO.value.set(0x90a8d8);
  const st = (ctx.duck = {
    fx, arms: [makeArm(B, 'L', 1), makeArm(B, 'R', -1)],
    hair: HAIR.map((_, i) => [B[`hair${i}_0`], B[`hair${i}_1`]]),
    probes: PROBES.map(([b, p]) => [B[b], V3(...p).sub(B[b].userData.bind)]),
    hx: new Spring(160, 9), hz: new Spring(160, 9), prev: V3(), init: false, psy: 0, ache: 0, huh: 0, hidden: false,
  });
  return {
    update(dt) { post(ctx, st, dt); },
    flash(c, v) { st.hidden = v > 1.5; },
    dispose() { fx.mesh.material.dispose(); },
  };
}

function pose(ctx) {
  const st = ctx.duck; if (!st) return;
  const { o, B, t, dt, mv, pivot } = ctx, ch = (k) => o[MAP[k]];
  const down = clamp(o.down, 0, 1), fall = smooth(0, 1, down);
  const sq = clamp(ch('squeeze'), 0, 1.2), ache = clamp(ch('ache'), 0, 1);

  // topple onto one flank, pivoting about the belly
  if (fall > 0) {
    const piv = _a.set(0, 0.3, 0);
    _eu.set(-0.25 * fall, 0.5 * fall, o.roll * (1 - fall) + 1.3 * fall); pivot.rotation.copy(_eu);
    _b.copy(piv).applyEuler(_eu);
    pivot.position.set(o.x - _b.x + 0.15 * fall, o.y + piv.y - _b.y, o.z + piv.z - _b.z);
    B.head.rotation.z -= 0.2 * fall;
  }

  // keep the belly off the floor and the short legs in reach
  B.hips.position.y = Math.max(B.hips.position.y, B.hips.userData.rest.y - 0.018);
  const lz = clamp(B.hips.position.z, -0.05, 0.06); pivot.position.z += (B.hips.position.z - lz) * 1.5; B.hips.position.z = lz;

  // waddle
  const gs = Math.sin(ctx.gait);
  B.hips.rotation.z += gs * 0.06 * mv; B.head.rotation.z -= gs * 0.06 * mv;
  B.head.rotation.z += Math.sin(t * 23) * 0.03 * ache;
  B.head.scale.set(1 - sq * 0.025, 1 + sq * 0.015, 1);

  // arms
  for (const A of st.arms) {
    const sg = A.sg, free = clamp(Math.max(ch('free'), ch('free' + A.s)), 0, 1), w = free;
    // grip point rides on the head
    _t.copy(A.grip); _t.x -= sg * sq * 0.008; _t.y += sq * 0.01 + Math.sin(t * 3 + sg) * 0.003 + Math.sin(ctx.gait * 2) * 0.008 * mv;
    _t.applyQuaternion(B.head.quaternion).add(B.head.position);
    _p.copy(A.pole);
    if (w > 0.001) {
      const az = o['fw' + A.s], bend = o.bend, el = clamp(o['up' + A.s], -0.6, 1.2);
      const L = (A.l1 + A.l2) * lerp(0.97, 0.7, clamp(bend, 0, 1));
      _a.set(sg * Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
      // keep the hand outside the torso
      _a.x = sg * Math.max(_a.x * sg, 0.55);
      _a.normalize().multiplyScalar(L).add(A.up.position);
      _a.x += sg * 0.04;
      // swing outward on the way so the hand clears the head
      _t.lerp(_a, w); _t.x += sg * Math.sin(w * Math.PI) * 0.06;
      _p.lerp(_g.set(sg * 0.5, -0.6, -0.6).normalize(), w).normalize();
    }
    solveArm(A, _t, _p);
    // while gripping, the palm follows the head
    _q2.copy(_q3).invert().multiply(B.head.quaternion).multiply(A.gripQ);
    A.hd.quaternion.identity().slerp(_q2, 1 - w);
  }

  // hair
  _a.set(o.x + o.hx + o.hr * 0.2 + o.side * 0.2, o.y + o.hy, o.z + o.hz + o.lean * 0.2 + o.hp * 0.2);
  if (!st.init) { st.prev.copy(_a); st.init = true; }
  if (dt > 0) { _b.subVectors(_a, st.prev).divideScalar(dt).clampLength(0, 4); st.hx.v += (_b.y * 0.6 - _b.z) * dt * 12; st.hz.v += _b.x * dt * 12; st.prev.copy(_a); }
  const hx = clamp(st.hx.step(0, dt), -0.5, 0.5), hz = clamp(st.hz.step(0, dt), -0.5, 0.5), psy = st.psy;
  st.hair.forEach((bs, i) => bs.forEach((b, j) => {
    const jit = (ache * 0.08 + psy * 0.1) * Math.sin(t * 40 + i * 2 + j);
    b.rotation.set(hx * 0.6 + Math.sin(t * 2.3 + i) * 0.03 + jit + fall * 0.2, 0, hz * 0.6 + Math.sin(t * 1.9 + i * 1.3) * 0.04 + (1 - i) * psy * 0.15 + jit * 0.5);
  }));
}

function post(ctx, st, dt) {
  const { o, B, u, t, pivot } = ctx, ch = (k) => clamp(o[MAP[k]], 0, 1);
  st.psy = damp(st.psy, ch('psy'), 14, dt); st.ache = damp(st.ache, ch('ache'), 12, dt); st.huh = damp(st.huh, ch('huh'), 10, dt);
  const down = clamp(o.down, 0, 1);
  if (down > 0) { for (const s of ['L', 'R']) B['foot' + s].rotateX(0.5 * down); B.legR.position.x += 0.1 * down; B.legR.position.y += 0.03 * down; }
  else for (const s of ['L', 'R']) B['foot' + s].rotateX(clamp(o['fy' + s], 0, 0.1) * 3);

  // stay above the floor
  if (down > 0) {
    pivot.updateMatrix(); B.root.updateMatrixWorld(true);
    let low = 1e9;
    for (const [b, p] of st.probes) { _a.copy(p).applyMatrix4(b.matrix); for (let q = b.parent; q && q !== pivot.parent; q = q.parent) _a.applyMatrix4(q.matrix); low = Math.min(low, _a.y); }
    if (low < 0) pivot.position.y -= low;
  }

  u.uEye2.value.w = st.psy; u.uFace.value.y = ch('dizzy');
  u.uEye2.value.x *= 0.6;
  st.fx.u.uA.value.set(t, st.psy, st.ache, st.huh);
  st.fx.mesh.visible = !st.hidden && st.psy + st.ache + st.huh > 0.01;
}

export default creature({
  id: 'psyduck', size: 1.14, height: 1.01, radius: 0.36, center: 0.48,
  base: { c: 0xffd23c, c2: 0xf6b82c, lo: 0.05, hi: 0.6 },
  colors: { bill: { c: 0xfff2cc, c2: 0xf2dcaa, lo: 0.55, hi: 0.7, spec: 0.06 }, hair: 0x2a2630, mouth: 0xa83c44 },
  shiny: { base: { c: 0x8ee2f0, c2: 0x66c4e4 }, bill: { c: 0xf6faff, c2: 0xd6e2f0 } },
  ao: 0xd8a888, glow: 0x70c8ff, line: 0x4a2a10,
  tris: 10000, res: 0.006, skinSoft: 0.03, aoReach: 0.12,
  mouthAt: [0, BY - 0.03, 0.42], mouthBone: 'head',
  build, glsl: GLSL, get glslFace() { return faceCode(); }, attach,
  anim: {
    plan: 'biped', fall: 'custom', jaw: 0.32, headAmp: 0.8, stride: 0.08, lift: 0.06, cadence: 12, waddle: 0.16, reach: 0.8,
    battle: mp({ hy: -0.015, lean: 0.08, hp: -0.05, up: 0, fw: 0, bend: 0, fzL: 0.03, fzR: -0.03, angry: 0.25, squeeze: 0.4, tLift: 0.1, wag: 0.2 }),
    windup: mp({ hz: -0.07, hy: -0.03, lean: -0.15, hp: 0.1, sq: 0.08, up: 0, fw: 0, bend: 0, angry: 0.8, flap: 0, ear: 0, aux: 0, squeeze: 1, tLift: 0.3 }),
    strike: mp({ hz: 0.12, hy: -0.02, lean: 0.3, hp: -0.2, sq: -0.06, up: 0, fw: 0, angry: 0.8, mouth: 1, flap: 0, ear: 0, aux: 0, squeeze: 1 }),
    clips, fast, fidgets, pose,
  },
});
