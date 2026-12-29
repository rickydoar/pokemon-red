import * as THREE from 'three';
import { mon, mixPose, channels, f, v3, spot, aim, decal, eyeRig, mouthRig, V, arr, Spring, Inertia, Twitch, Leg, Arm, spinAbout, makeFx, clamp, lerp, smooth, damp } from '../families/pikachu.js';

// ---------- tail ----------
const TAIL_AT = [0, 0.165, -0.11];
const TAIL_YAW = 0.5; // swung toward +X so the bolt reads from the front
const TX = new THREE.Vector3(Math.sin(TAIL_YAW), 0, -Math.cos(TAIL_YAW)), TY = new THREE.Vector3(0, 1, 0), TZ = new THREE.Vector3().crossVectors(TX, TY);
const TS = 0.92;
const tailPt = (x, y, z = 0) => V(TAIL_AT).addScaledVector(TX, x * TS).addScaledVector(TY, y * TS).addScaledVector(TZ, z);
// Stations across the bolt: [inner edge, outer edge], in (back, up).
const BOLT = [
  [[-0.04, 0.024], [-0.04, -0.024]],
  [[0.07, 0.03], [0.075, -0.028]],
  [[0.165, 0.055], [0.255, -0.03]],
  [[0.115, 0.2], [0.215, 0.15]],
  [[0.215, 0.285], [0.345, 0.165]],
  [[0.175, 0.4], [0.29, 0.285]],
  [[0.43, 0.64], [0.6, 0.39]],
];
const NB = BOLT.length - 1;

// ---------- ears ----------
const EAR_A = [0.105, 0.665, -0.005], EAR_M = [0.2, 0.86, -0.01], EAR_B = [0.335, 0.985, -0.045];
const earCurve = new THREE.QuadraticBezierCurve3(V(EAR_A), V(EAR_M), V(EAR_B));
const earR = (t) => 0.009 + 0.06 * Math.sin(Math.PI * (0.2 + 0.8 * t ** 0.9)) ** 0.8;

const SH = [0.118, 0.362, 0.035], EL = [0.178, 0.318, 0.075], HA = [0.2, 0.278, 0.135];
const TIP = arr(V(HA).add(V(HA).sub(V(EL)).normalize().multiplyScalar(0.05)));
let CHEEK = null;

function build(S, def) {
  S.bone('hips', 'root', [0, 0.19, 0]);
  S.ball([0, 0.205, 0.0], [0.178, 0.152, 0.162]);
  S.ball([0, 0.2, 0.035], [0.148, 0.128, 0.142], { k: 0.07 });
  S.bone('chest', 'hips', [0, 0.27, 0]);
  S.ball([0, 0.33, 0.005], [0.152, 0.135, 0.142], { k: 0.1 });
  S.limb([0, 0.36, 0.0], [0, 0.47, 0.005], 0.132, 0.145, { k: 0.06 });
  S.ball([0, 0.42, 0.03], [0.12, 0.07, 0.12], { k: 0.06 });
  S.bone('head', 'chest', [0, 0.43, 0.01]);
  S.ball([0, 0.578, 0.01], [0.21, 0.178, 0.19], { k: 0.06 });
  S.ball([0, 0.532, 0.02], [0.222, 0.135, 0.182], { k: 0.09 });
  S.ball([0, 0.535, 0.115], [0.115, 0.085, 0.1], { k: 0.08 });
  S.both(() => S.ball([0.11, 0.522, 0.06], [0.112, 0.1, 0.118], { k: 0.08 }));

  const C = [0, 0.565, 0.02];
  const eye = spot(S, C, aim(0.47, 0.1), 0.2);
  const cheek = (CHEEK = spot(S, C, aim(0.88, -0.2), 0.1));
  const nose = spot(S, C, aim(0, -0.04), 0.5);
  const mouth = spot(S, C, aim(0, -0.2), 0.6);
  S.mouth({ at: mouth.at, n: mouth.n, none: true, inside: 0xa32c38, tongue: 0xff8f92 });

  S.both(() => {
    const eb = S.chain('ear', 'head', [0.08, 0.38, 0.68, 1].map((t) => arr(earCurve.getPoint(t))), null, { kind: 'custom', sided: true, bare: true });
    S.with({ group: 'ear' }, () => {
      const N = 12;
      for (let i = 0; i < N; i++) {
        const t0 = i / N, t1 = (i + 1) / N, bi = t0 < 0.38 ? 0 : t0 < 0.68 ? 1 : 2;
        S.limb(arr(earCurve.getPoint(t0)), arr(earCurve.getPoint(t1)), earR(t0), earR(t1), { flat: 0.58, up: [0.3, 0, 1], bone: i < 1 ? 'head' : eb[bi], k: i ? 0.012 : 0.03 });
      }
    });
    S.shell({ group: 'limb', res: 0.0036, tris: 1800 }, () => {
      S.bone('armL', 'chest', SH); S.bone('foreL', 'armL', EL); S.bone('handL', 'foreL', HA);
      S.limb([0.085, 0.375, 0.02], SH, 0.04, 0.046, { bone: 'armL' });
      S.limb(SH, EL, 0.046, 0.043, { bone: 'armL', k: 0.01 });
      S.limb(EL, HA, 0.043, 0.04, { bone: 'foreL', k: 0.012 });
      const d = V(HA).sub(V(EL)).normalize(), palm = new THREE.Vector3(-0.85, -0.4, -0.3);
      palm.addScaledVector(d, -palm.dot(d)).normalize();
      const side = new THREE.Vector3().crossVectors(d, palm).normalize();
      const hc = V(HA).addScaledVector(d, 0.006);
      S.ball(arr(hc), [0.042, 0.036, 0.044], { bone: 'handL', k: 0.018, dir: arr(d), up: arr(palm) });
      for (let i = 0; i < 4; i++) {
        const o = (i - 1.5) / 1.5, p0 = hc.clone().addScaledVector(d, 0.02).addScaledVector(side, o * 0.022);
        const p1 = p0.clone().addScaledVector(d, 0.024 - Math.abs(o) * 0.009).addScaledVector(side, o * 0.006).addScaledVector(palm, 0.008);
        S.limb(arr(p0), arr(p1), 0.013, 0.011, { bone: 'handL', k: 0.009 });
      }
      const t0 = hc.clone().addScaledVector(side, -0.026), t1 = t0.clone().addScaledVector(side, -0.016).addScaledVector(d, 0.02).addScaledVector(palm, 0.008);
      S.limb(arr(t0), arr(t1), 0.015, 0.0115, { bone: 'handL', k: 0.01 });
    });
    S.with({ group: 'limb' }, () => {
      const th = [0.1, 0.17, 0.0], kn = [0.115, 0.11, 0.05], an = [0.11, 0.05, 0.0];
      S.bone('thighL', 'hips', th); S.bone('calfL', 'thighL', kn); S.bone('pawL', 'calfL', an);
      S.ball([0.115, 0.145, 0.012], [0.078, 0.085, 0.092], { bone: 'thighL', k: 0.035 });
      S.limb(kn, an, 0.056, 0.043, { bone: 'calfL', k: 0.02 });
      const yaw = 0.22, fw = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), rt = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const at = (a, b, y) => arr(new THREE.Vector3(an[0], y, an[2]).addScaledVector(fw, a).addScaledVector(rt, b));
      S.ball(at(0.055, 0, 0.036), [0.05, 0.04, 0.1], { bone: 'pawL', k: 0.015, rot: [0, yaw, 0] });
      for (let i = -1; i <= 1; i++) S.limb(at(0.1, i * 0.022, 0.03), at(0.148 - Math.abs(i) * 0.012, i * 0.028, 0.022), 0.023, 0.017, { bone: 'pawL', k: 0.01 });
    });
  });
  S.chain('tail', 'hips', [arr(tailPt(0.03, 0)), arr(tailPt(0.2, 0.02)), arr(tailPt(0.22, 0.3)), arr(tailPt(0.49, 0.48))], null, { kind: 'custom', bare: true });

  const tipC = earCurve.getPoint(0.66), tipD = earCurve.getTangent(0.66), tipX = new THREE.Vector3().crossVectors(tipD, new THREE.Vector3(0, 0, 1)).normalize();
  def.glsl = /* glsl */`
    if (vP0.w < .5) {
      vec3 r = p - ${v3(TAIL_AT)}; vec2 tp = vec2(dot(r, ${v3(TX)}), r.y)/${f(TS)};
      float zz = abs(fract(tp.y*22.+.3)-.5)*2.-.5;
      float d = dot(tp - vec2(.125, .0), normalize(vec2(1., .45))) + zz*.018;
      col = mix(col, uPal[2], cFill(d));
      float pulse = .5+.5*sin(tp.y*30.-uFace.w*30.);
      gGlow = uFx.y*(.15+.25*pulse)*(1.-cFill(d));
    } else {
      if (q.y > .72) {
        vec3 er_ = q - ${v3(tipC)}; float across = dot(er_, ${v3(tipX)});
        float tipD = -dot(er_, ${v3(tipD)}) + across*.35 + across*across*6.;
        col = mix(col, uPal[3], cFill(tipD));
      }
      if (p.z < 0. && p.y > .2 && p.y < .44 && vAux.y > .5) {
        float ang = atan(q.x, -p.z);
        for (int i=0;i<2;i++){
          float yc = i==0 ? .362 : .288, L = i==0 ? .92 : 1.02;
          float s_ = ang/L, yy = p.y - yc + .02*s_*s_;
          float th = (i==0 ? .02 : .022)*sqrt(max(1.-pow(min(s_,1.),3.), 0.));
          col = mix(col, uPal[2], cFill(max(abs(yy)-th, (s_-1.)*.1)));
        }
      }
    }`;
  def.glslFace = /* glsl */`
  if (p.z > 0. && p.y > .42) {
    ${decal('ck', cheek)}
    if (abs(ckD) < .09) {
      float d = cEll(ck, vec2(.053,.052));
      float k = cFill(d), zap = clamp(uFx.x,0.,1.);
      vec3 cc = uPal[1]*(1.+.12*smoothstep(-.04,.04,ck.y-ck.x*.3));
      cc = mix(cc, mix(vec3(1.,.16,.06), vec3(1.,.62,.18), smoothstep(-.015,-.05,d)), zap*.7);
      col = mix(col, cc, k); gGlow = max(gGlow, k*zap*.45);
    }
    ${decal('nz', nose, 'p')}
    if (abs(nzD) < .05) col = mix(col, uLine*.45, cFill(cTri(nz, vec2(-.0075,.0035), vec2(.0075,.0035), vec2(0.,-.0035))-.0026));
    {
      ${decal('m', mouth, 'p')}
      if (abs(mD) < .08 && abs(m.x) < .1 && abs(m.y) < .13) ${mouthRig({
        w: 0.056, open: 0.054, line: 0.0028, narrow: 1.08, lift: 0.1, round: 0.65, lower: 'base_',
        curve: `float sm = 1.-uEye.y*1.6-uEye.w*1.4; float tt = min(t,1.), o_ = clamp(op,0.,1.);
          float cat = .012*(1.-sin(3.14159*pow(tt,.75)));
          base_ = -.004 + mix(.013*sm, .016*(1.-uEye.y*.6), o_)*tt*tt + .004*o_;
          curve = base_ + (cat-.004)*mix(1.,.75,o_)*(1.-.7*uEye.y);`,
      })}
    }
    {
      ${decal('e', eye)}
      if (abs(eD) < .07 && length(e) < .11) {
        vec2 er = vec2(.039,.0445)*(1.+uEye2.z*.1);
        e -= vec2(uEye2.x*side, uEye2.y)*.003;
        float shape = cEll(e, er);
        float wink = side > 0. ? uFx.z : 0.;
        ${eyeRig({ line: 0.0008, lineTop: 0.003, angryK: 0.8, lookK: 0.08, pre: 'if (wink > .5) { happy = 1.; shut = 1.; vis = 0.; inside = 0.; }', inner: `
          vec2 g = e - ip; vec2 gr = er;
          ec = mix(uIris2, uIris, smoothstep(-.95,-.2,g.y/gr.y)); ec = mix(ec, uIris3, smoothstep(-.1,.7,g.y/gr.y));
          vec2 gp = vec2(g.x*side, g.y);
          float gl = cFill(cEll(gp-vec2(gr.x*.3, gr.y*.36-angry*gr.y*.3), vec2(gr.x*.4, gr.y*.37)*(1.-uEye2.z*.2-angry*.15)));
          ec = mix(ec, vec3(1.), gl); gGlint = gl;` })}
      }
    }
  }`;
}

function skin(sk, S) {
  const comp = sk.shells();
  // Keep the skull rigid and soften the joins at hips and ear roots.
  sk.each((p, w, i) => {
    if (comp[i]) return;
    if (sk.get(i, 'head') + sk.get(i, 'chest') > 0.95) {
      const h = smooth(0.36, 0.48, p.y - Math.max(0, p.z) * 0.12);
      return [['head', h], ['chest', 1 - h]];
    }
    if (sk.get(i, 'hips') + sk.get(i, 'chest') > 0.95) { const c = smooth(0.19, 0.35, p.y); return [['chest', c], ['hips', 1 - c]]; }
  });
  sk.blur(8);
  sk.soften(4, (p, i) => (!comp[i] && p.y > 0.44 && p.y < 0.7 && Math.abs(p.x) < 0.25 ? 1 : 0));
  sk.graft((p, i) => (comp[i] ? 0.6 * (1 - smooth(-0.01, 0.02, S.dist(p, 0))) : 0));
  sk.ao((a, p, i) => (comp[i] ? Math.max(a, 0.72) : p.y > 0.2 && p.y < 0.45 && Math.abs(p.x) > 0.08 ? Math.max(a, 0.8) : a));
}

function extra(G) {
  const P2 = (a) => new THREE.Vector2(a[0], a[1]);
  const st = BOLT.map(([a, b]) => [P2(a), P2(b)]);
  const rows = [];
  for (let i = 0; i < st.length - 1; i++) {
    const L = Math.max(st[i][0].distanceTo(st[i + 1][0]), st[i][1].distanceTo(st[i + 1][1])), n = Math.max(3, Math.round(L / 0.03));
    for (let j = 0; j < n; j++) {
      // ease samples toward the corners so they stay crisp
      const k = 0.5 - 0.5 * Math.cos((Math.PI * j) / n) * 0.5 + (j / n - 0.5) * 0.5;
      rows.push({ a: st[i][0].clone().lerp(st[i + 1][0], k), b: st[i][1].clone().lerp(st[i + 1][1], k), seg: i + k, th: 1 });
    }
  }
  const [la, lb] = st[st.length - 1], c = la.clone().lerp(lb, 0.5), pc = st[st.length - 2][0].clone().lerp(st[st.length - 2][1], 0.5);
  const out = c.clone().sub(pc).normalize();
  rows.push({ a: la, b: lb, seg: NB, th: 1 });
  for (const [o, sh, th] of [[0.007, 0.03, 0.8], [0.012, 0.07, 0.45], [0.0135, 0.1, 0.05]]) rows.push({ a: la.clone().lerp(c, sh).addScaledVector(out, o), b: lb.clone().lerp(c, sh).addScaledVector(out, o), seg: NB, th });
  // cross-section: flat faces with rounded rims
  const sec = [];
  const rim = [[0, 0], [0.15, 0.6], [0.5, 0.92], [1, 1]];
  for (const [u, h] of rim) sec.push([0, u, h]);
  for (const m of [0.3, 0.5, 0.7]) sec.push([m, 0, 1.08]);
  for (const [u, h] of [...rim].reverse()) sec.push([1, u, h]);
  for (const [u, h] of rim.slice(1)) sec.push([1, u, -h]);
  for (const m of [0.7, 0.5, 0.3]) sec.push([m, 0, -1.08]);
  for (const [u, h] of [...rim].reverse().slice(0, 3)) sec.push([0, u, -h]);
  const pts = rows.map((r) => {
    const w = r.a.distanceTo(r.b), bev = Math.min(0.014, w * 0.3) / w, th = lerp(0.017, 0.021, r.seg / NB) * r.th;
    return sec.map(([s, u, h]) => {
      const k = s === 0 ? u * bev : s === 1 ? 1 - u * bev : s;
      const p = r.a.clone().lerp(r.b, k); return tailPt(p.x, p.y, h * th);
    });
  });
  const W = (seg) => { const w0 = 1 - smooth(1.8, 2.8, seg), w2 = smooth(3.8, 5.0, seg); return [['tail0', w0], ['tail1', Math.max(0, 1 - w0 - w2)], ['tail2', w2]]; };
  G.rings(pts, (i, j) => ({ w: W(rows[j].seg), paint: { mask: -1 }, ao: lerp(0.65, 1, smooth(0.3, 1.3, rows[j].seg)) }));
}

// ---------- animation ----------
// up: raise arms, fw: swing arms forward, ear: + perked / - laid back, tLift: raise tail.
const { clip, gen, get, K } = channels(['zap', 'swing', 'flick', 'wink', 'toe', 'free', 'slam']);

const crouch = { hy: -0.035, lean: 0.3, hp: -0.1, sq: 0.1, up: -0.1, fw: 0.3, bend: 0.5, ear: -0.5, tLift: -0.2 };
const shout = { lean: -0.2, hp: -0.25, sq: -0.07, up: 0.75, fw: -0.1, bend: 0.3, mouth: 1.05, angry: 0.7, ear: 0.6, tLift: 0.5, wag: 1, fx: 0.02, zap: 0.8 };
const wind = { hz: -0.06, hy: -0.035, twist: -0.6, lean: 0.15, hyaw: 0.5, sq: 0.1, upR: 0.7, fwR: -0.7, upL: 0.4, fwL: 0.6, bend: 0.4, angry: 1, mouth: 0.3, ear: -0.6, swing: -0.8, tLift: 0.3 };
const strike = { z: 0.05, hz: 0.06, hy: -0.015, y: 0.05, twist: 0.5, lean: 0.4, hyaw: -0.5, hp: -0.3, sq: -0.1, upR: 0.6, fwR: 0.9, upL: 0.3, fwL: -0.8, angry: 1, mouth: 1.05, fzL: 0.07, fyL: 0.04, fzR: -0.03, fyR: 0.03, toe: 0.3, ear: -0.7, swing: 0.9, tLift: 0.2, zap: 0.5 };
const gather = { hy: -0.04, hz: -0.04, lean: 0.25, hp: 0.1, sq: 0.12, up: 0.35, fw: 0.7, bend: 1, angry: 1, blink: 0.35, ear: -0.3, tLift: 0.5, zap: 0.7, glow: 0.3, fx: 0.02 };
const release = { hz: 0.06, hy: -0.02, lean: 0.3, hp: -0.3, sq: -0.08, up: 0.55, fw: -0.75, bend: 0.1, angry: 1, mouth: 1.15, ear: 0.5, tLift: 0.7, zap: 1.2, glow: 0.5, shake: 0.6, fzL: 0.06, fzR: -0.05, fx: 0.02 };
const hit = { z: -0.07, hz: -0.04, lean: -0.35, hp: -0.3, hr: 0.22, twist: 0.25, sq: 0.1, up: 0.8, fw: 0.2, bend: 0.3, hurt: 1, mouth: 0.8, ear: -1, tLift: -0.4, fyL: 0.05, fzL: 0.05, toe: -0.3 };
const joy = { happy: 1, mouth: 0.9, blush: 1, wag: 1.6, tLift: 0.4 };
const air = { ...joy, y: 0.2, sq: -0.1, lean: -0.15, hp: -0.2, up: 1.25, fw: -0.15, bend: 0.1, fy: 0.04, toe: 0.6, ear: 0.3 };
const land = { ...joy, hy: -0.035, sq: 0.14, lean: 0.15, up: 0.5, fw: 0.2, bend: 0.4, ear: -0.5, mouth: 0.7 };
const ko = { down: 1, tilt: 1.42, roll: 0, spin: 0.45, z: -0.05, hp: -0.62, hyaw: 0.0, hr: 0.12, up: 0.75, fw: -0.8, bend: 0.1, fz: -0.05, fy: 0.03, fx: 0.03, toe: 1.2, free: 1, blink: 1, mouth: 0.3, ear: -1.2, slam: 1 };
const guard = { hy: -0.04, hz: -0.03, twist: 0.35, hyaw: -0.3, lean: 0.3, hp: 0.12, sq: 0.08, up: 0.75, fw: 0.85, bend: 1.1, angry: 1, blink: 0.3, ear: -0.9, swing: 1.1, tLift: 0.3, fx: 0.025, fzL: 0.05, fzR: -0.04 };
const cocky = { twist: 0.5, hyaw: -0.45, lean: -0.12, hp: -0.12, hr: 0.2, side: -0.1, upL: 0.9, fwL: 0.6, upR: 0.2, fwR: -0.3, bend: 0.6, wag: 1.8, tLift: 0.5, swing: 0.6, mouth: 0.6, ear: 0.4, zap: 0.35 };

const clips = {
  intro: clip(1.3, [
    [0, { ...crouch, sq: 0.18, blink: 1, ear: -1, mouth: 0 }],
    [0.12, { ...crouch, sq: 0.16, wide: 0.6, ear: -0.6 }],
    [0.27, { y: 0.18, sq: -0.12, lean: -0.15, hp: -0.2, up: 1.1, fw: 0, mouth: 0.9, wide: 0.5, fy: 0.05, toe: 0.6, ear: -0.2, tLift: 0.3 }, 'out'],
    [0.4, { ...crouch, sq: 0.15, angry: 0.7, zap: 0.4, up: 0.3 }, 'in'],
    [0.54, { ...shout, shake: 0.5, zap: 1 }, 'back'],
    [0.82, { ...shout, shake: 0.3, hr: 0.1 }],
    [1, {}],
  ]),
  attack: clip(0.75, [[0, {}], [0.3, wind, 'out'], [0.46, strike, 'snap'], [0.66, { ...strike, y: 0, hy: -0.03, sq: 0.05, fy: 0, toe: 0, mouth: 0.6, zap: 0.2 }, 'out'], [1, {}]]),
  shoot: clip(1.0, [[0, {}], [0.28, gather, 'out'], [0.4, release, 'snap'], [0.78, { ...release, hz: 0.04, shake: 0.4, zap: 1 }], [1, {}]]),
  charge: clip(1.1, [
    [0, {}],
    [0.22, { ...gather, blink: 0.6, glow: 0.4, shake: 0.4, zap: 0.5 }, 'out'],
    [0.6, { ...gather, hy: -0.045, sq: 0.15, blink: 0.8, glow: 0.8, shake: 1, zap: 0.9, mouth: 0.3 }],
    [0.72, { ...shout, glow: 1, shake: 0.9, zap: 1.2, angry: 1, up: 0.6, fw: -0.3 }, 'snap'],
    [0.9, { ...shout, glow: 1, shake: 0.7, zap: 1.1, angry: 1, up: 0.6, fw: -0.3 }],
    [1, {}],
  ]),
  hit: clip(0.6, [[0, { ...hit, z: -0.03, sq: 0.16 }], [0.18, hit, 'snap'], [0.5, { hz: -0.03, hy: -0.03, lean: 0.2, hp: 0.12, hr: -0.1, hurt: 1, mouth: 0.4, up: 0.2, fw: 0.5, bend: 0.7, ear: -0.6 }, 'out'], [0.75, { hz: -0.01, hy: -0.015, angry: 0.8, ear: 0.2 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [
    [0, hit],
    [0.2, { ...hit, z: -0.04, fyL: 0, side: 0.15, hr: 0.3 }, 'out'],
    [0.42, { hy: -0.03, lean: 0.15, hp: 0.2, hr: -0.3, side: -0.18, blink: 0.6, mouth: 0.4, up: -0.2, ear: -0.8, tLift: -0.5 }],
    [0.55, { hy: -0.04, lean: 0.35, tilt: 0.25, hp: 0.2, blink: 1, mouth: 0.3, up: 0.1, fw: 0.3, ear: -1, tLift: -0.5, slam: 0.3 }],
    [0.8, { ...ko, sq: 0.1 }, 'in'],
    [0.9, { ...ko, y: 0.035, tilt: 1.36, up: 0.9 }, 'out'],
    [1, ko, 'in'],
  ], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.08, { lean: -0.1, wide: 0.7, ear: 0.5 }], [0.22, { ...guard, sq: 0.12, glow: 0.3, zap: 0.4 }, 'back'], [0.78, { ...guard, zap: 0.15 }], [1, {}]]),
  happy: clip(1.4, [
    [0, {}], [0.1, land, 'out'],
    [0.26, { ...air, hr: 0.18, spin: 0.25 }, 'out'], [0.41, { ...land, hr: 0.1 }, 'in'],
    [0.57, { ...air, hr: -0.18, spin: -0.25, zap: 0.4 }, 'out'], [0.72, land, 'in'],
    [0.84, { ...joy, hr: 0.25, side: 0.1, up: 0.5, fw: 0.7, bend: 0.9, ear: 0.3 }, 'back'], [1, {}],
  ]),
  taunt: clip(1.2, [
    [0, {}], [0.1, { ...crouch, angry: 0.4 }],
    [0.24, { ...cocky, wink: 1 }, 'back'],
    [0.36, { ...cocky, wink: 1, upL: 1.15, bend: 1, hr: 0.25, mouth: 0.8 }],
    [0.48, { ...cocky, wink: 1 }],
    [0.6, { ...cocky, wink: 1, upL: 1.15, bend: 1, hr: 0.25, mouth: 0.8 }],
    [0.74, { lean: 0.3, hp: -0.3, up: 0.5, fw: -0.4, angry: 0.9, mouth: 1, zap: 0.9, ear: 0.5, tLift: 0.6, shake: 0.4, fx: 0.02 }, 'snap'],
    [0.86, { lean: 0.28, hp: -0.28, up: 0.5, fw: -0.4, angry: 0.9, mouth: 0.9, zap: 0.7, ear: 0.5, tLift: 0.6, fx: 0.02 }],
    [1, {}],
  ]),
};
const fast = {
  attack: clip(0.55, [[0, wind], [0.25, strike, 'snap'], [0.55, { ...strike, y: 0, hy: -0.03, sq: 0.05, fy: 0, toe: 0, mouth: 0.6, zap: 0.2 }, 'out'], [1, {}]]),
  shoot: clip(0.8, [[0, gather], [0.15, release, 'snap'], [0.72, { ...release, hz: 0.04, shake: 0.4, zap: 1 }], [1, {}]]),
};
const env = (k, a = 0.15, b = 0.85) => smooth(0, a, k) * (1 - smooth(b, 1, k));
const fidgets = [
  // curious head tilt with an ear flick
  clip(2.4, [[0, {}], [0.15, { hr: 0.32, side: 0.08, hyaw: 0.15, wide: 0.5, flick: 1, up: 0.1, fw: 0.4, bend: 0.6 }, 'back'], [0.45, { hr: 0.3, side: 0.08, hyaw: 0.15, flick: 0.8, up: 0.1, fw: 0.4, bend: 0.6 }],
    [0.58, { hr: -0.3, side: -0.08, hyaw: -0.15, flick: -1, mouth: 0.5, up: 0.1, fw: 0.4, bend: 0.6 }, 'back'], [0.85, { hr: -0.28, side: -0.08, hyaw: -0.15, flick: -0.8, mouth: 0.4, up: 0.1, fw: 0.4, bend: 0.6 }], [1, {}]]),
  // rub cheeks until they crackle
  gen(2.2, 30, (k) => { const e = env(k, 0.2, 0.8), r = Math.sin(k * 50); return { ...mixPose({ up: 0.95, fw: 0.75, bend: 1.1, hp: 0.12, happy: 1, mouth: 0.5, blush: 1, wag: 1 }, e), upL: (0.95 + r * 0.12) * e, upR: (0.95 - r * 0.12) * e, hr: r * 0.05 * e, zap: smooth(0.45, 0.6, k) * (1 - smooth(0.7, 0.85, k)) * 0.7 }; }),
  // look around alertly
  clip(2.6, [[0, {}], [0.12, { hyaw: 0.7, twist: 0.25, ear: 0.7, sq: -0.04, hp: -0.1 }, 'back'], [0.4, { hyaw: 0.72, twist: 0.25, ear: 0.6, sq: -0.04, hp: -0.12, flick: 0.6 }],
    [0.52, { hyaw: -0.7, twist: -0.25, ear: 0.7, sq: -0.04 }, 'back'], [0.82, { hyaw: -0.68, twist: -0.25, ear: 0.5, sq: -0.03, hr: 0.1 }], [1, {}]]),
  // big stretch and yawn
  clip(2.4, [[0, {}], [0.3, { lean: -0.25, hp: -0.35, up: 1.3, fw: -0.1, sq: -0.1, blink: 1, mouth: 1.1, ear: -0.6, tLift: 0.6 }], [0.6, { lean: -0.27, hp: -0.37, up: 1.35, fw: -0.15, sq: -0.1, blink: 1, mouth: 1, ear: -0.7, tLift: 0.6, shake: 0.25 }], [0.8, { sq: 0.06, blink: 0.5, ear: 0.3 }], [1, {}]]),
  // little hop
  clip(1.0, [[0, {}], [0.2, { ...crouch, happy: 1 }], [0.45, { ...air, y: 0.13, up: 0.9 }, 'out'], [0.68, land, 'in'], [1, {}]]),
];

function rig(ctx) {
  const { B, o, u, pivot } = ctx;
  const sides = [['L', 1], ['R', -1]].map(([s, sg]) => ({
    s, sg, arm: new Arm(B['arm' + s], B['fore' + s], [TIP[0] * sg, TIP[1], TIP[2]], B['hand' + s]),
    leg: new Leg(B['thigh' + s], B['calf' + s], B['paw' + s], [0.3, 0, 1]),
    ear: [0, 1, 2].map((i) => B[`ear${i}${s}`]), ep: new Spring(160, 9, 0.7), er: new Spring(140, 9, 0.6),
  }));
  const tail = [B.tail0, B.tail1, B.tail2], ty = new Spring(90, 7, 0.8), tp = new Spring(110, 8, 0.5);
  const inertia = new Inertia(), flick = new Twitch([2.5, 6], 0.4), crackle = new Twitch([7, 14], 0.5);
  let wagPh = 0, zap = 0, act = 0;
  const hb = B.head.userData.bind, ck = V(CHEEK.at).addScaledVector(CHEEK.N, 0.01).sub(hb);
  const fx = makeFx('spark', [arr(ck), [-ck.x - 2 * hb.x, ck.y, ck.z]], { n: 10, size: 0.06, spread: 1.0, c0: [1.5, 0.62, 0.0], c1: [2.8, 2.5, 1.0] });
  B.head.add(fx.mesh);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  // Fainted: the bolt lies flat behind the body, its face turned toward the back (+up when prone).
  const from = new THREE.Matrix4().makeBasis(TX, TY, TZ);
  const fx_ = new THREE.Vector3(0.75, -0.65, 0.1).normalize(), fz_ = new THREE.Vector3(0, 0.1, -1); fz_.addScaledVector(fx_, -fz_.dot(fx_)).normalize();
  const to = new THREE.Matrix4().makeBasis(fx_, new THREE.Vector3().crossVectors(fz_, fx_), fz_);
  const flat = new THREE.Quaternion().setFromRotationMatrix(to.multiply(from.invert()));

  return {
    pose(c) {
      const { t, dt, gait } = c;
      act = damp(act, c.clip && c.clip !== 'fidget' ? 1 : 0, 14, dt);
      const mv = c.mv * (1 - act), dn = clamp(o.down), vel = inertia.step(o, dt);
      const sh = o.shake * 0.005;
      const s = Math.sin(gait), co = Math.cos(gait), bounce = Math.abs(co);
      spinAbout(pivot, 0.3, o.x + Math.sin(t * 71) * sh, Math.max(o.y, 0) + Math.sin(t * 83) * sh * 0.5 + bounce * 0.025 * mv, o.z, o.tilt, o.spin, o.roll);

      const hy = clamp(o.hy, -0.035, 0.02);
      B.hips.position.set(B.hips.userData.rest.x + o.hx, B.hips.userData.rest.y + hy - 0.012 * mv, B.hips.userData.rest.z + clamp(o.hz, -0.08, 0.1));
      B.hips.rotation.set(o.lean * 0.35 + mv * 0.12, o.twist * 0.4, o.side * 0.4 + co * 0.05 * mv);
      B.chest.rotation.set(o.lean * 0.6, o.twist * 0.6, o.side * 0.6);
      B.chest.scale.setScalar(1); B.head.scale.setScalar(1);
      B.head.rotation.x = clamp(B.head.rotation.x - mv * 0.12, -0.65, 0.4);
      B.head.rotation.y = clamp(B.head.rotation.y, -0.85, 0.85);
      B.head.rotation.z = clamp(B.head.rotation.z, -0.4, 0.4);

      const fl = flick.step(dt) * (1 - act) * (1 - dn), flk = get(o, 'flick'), toe = get(o, 'toe'), free = clamp(get(o, 'free'));
      for (const S of sides) {
        const { sg } = S, sw = -s * sg * mv;
        const el = clamp(o['up' + S.s], -0.3, 1.3) * 0.8 + mv * 0.25, az = clamp(o['fw' + S.s], -1.1, 1.0) * 0.9 + sw * 0.25 - Math.max(0, el - 0.7) * 0.9;
        S.arm.pose(el, az, clamp(o.bend, -0.3, 1.2) * 0.75, 0, -0.15 * clamp(o.bend));
        const fz = clamp(o['fz' + S.s], -0.08, 0.09), fy = clamp(o['fy' + S.s], 0, 0.06);
        S.leg.solve(o.fx, fy, fz, toe + fy * 5 * mv - fz * 2 * mv, 0, free);

        // ears
        S.ep.v += (vel.y * 1.2 - vel.z * 1.0) * dt * 9; S.er.v += (vel.y * 0.8 * sg + vel.x) * dt * 7;
        const ep = S.ep.step(0, dt), er = S.er.step(0, dt);
        const perk = clamp(o.ear, -1.2, 1), back = Math.max(0, -perk), up = Math.max(0, perk);
        const one = Math.max(0, flk * sg) + (flick.side === sg ? fl : 0);
        const idle = Math.sin(t * 2.1 + sg) * 0.025;
        S.ear.forEach((b, i) => {
          const w = [0.55, 0.3, 0.2][i];
          b.rotation.set(((-back * 0.6 - mv * 0.3 + up * 0.12 - ep * 0.6) * (1 - dn) + dn * 0.55) * w + (i ? Math.sin(gait * 2 - i) * 0.05 * mv : 0), 0,
            sg * ((up * 0.22 - back * 0.45 - one * 0.45 + idle) * (1 - dn) - dn * 0.8) * w + er * 0.5 * w * (1 - dn));
        });
      }
      // tail
      wagPh += dt * (2.6 + o.wag * 5 + mv * 4);
      ty.v -= vel.x * dt * 8; tp.v += (vel.y - vel.z * 0.5) * dt * 6;
      const wag = Math.sin(wagPh) * (0.1 + 0.22 * Math.min(o.wag, 2)) * (1 - dn), yaw = ty.step(0, dt), pit = tp.step(0, dt);
      const slam = clamp(get(o, 'slam')), swing = clamp(get(o, 'swing'), -1.2, 1.3);
      const live = 1 - slam;
      tail.forEach((b, i) => {
        const w = [0.6, 0.25, 0.2][i], lag = Math.sin(wagPh - i * 0.8) * (0.1 + 0.22 * Math.min(o.wag, 2));
        qa.setFromAxisAngle(Y, -(wag * 0.5 + lag * 0.5 + swing * 0.7 + yaw * 0.6) * w * 1.4 * live);
        qb.setFromAxisAngle(TZ, (clamp(o.tLift, -0.6, 0.8) * 0.25 + Math.min(pit, 0.15) * 0.5 + Math.min(0, o.lean + o.hp) * 0.7 - 0.06 + mv * 0.1) * w * live);
        b.quaternion.copy(qa).multiply(qb);
      });
      if (slam > 0) tail[0].quaternion.slerp(flat, slam);
      const cr = crackle.step(dt) * (c.bat > 0.5 ? 0.6 : 0.35) * (1 - act);
      zap = damp(zap, Math.max(get(o, 'zap'), cr) * (1 - dn), 18, dt);
      u.uFx.value.set(zap * (0.8 + 0.2 * Math.sin(t * 60)), clamp(zap - 0.5), clamp(get(o, 'wink')), 0);
      fx.set(t, zap);
    },
    flash: (col, v) => fx.flash(col, v),
    dispose: () => fx.dispose(),
  };
}

export default mon({
  id: 'pikachu', size: 1, height: 1.0, radius: 0.4, center: 0.48,
  res: 0.0042, tris: 15000, floor: 0, blend: 0.04, skinSoft: 0.02,
  base: { c: 0xffdc2e, c2: 0xfdc722, lo: 0.05, hi: 0.7 },
  colors: { red: 0xf23c2c, brown: 0x93552a, dark: 0x2a2428, mask: 0xffdc2e },
  shiny: { base: { c: 0xffb02a, c2: 0xf8941c }, red: 0xe8342a, brown: 0x7c3c1c, mask: 0xffb02a },
  face: { iris: [0x2c1c1a, 0x6a4434, 0x150e10] },
  line: 0x4a2410, outline: 0x7a4410, outlineShiny: 0x7a3810, ao: 0xe2aa90, glow: 0xffe040,
  shade: { shade: 0xffe6d0, rim: 0.45 },
  build, skin, extra, rig,
  anim: {
    plan: 'biped', fall: 'custom', cadence: 13, stride: 0.065, lift: 0.045, squash: 0.8, reach: 1,
    battle: K.battle({ hy: -0.02, lean: 0.15, hp: -0.12, up: 0.3, fw: 0.35, bend: 0.6, fzL: 0.04, fzR: -0.04, fx: 0.015, angry: 0.5, tLift: 0.3, wag: 0.4, ear: 0.2 }),
    windup: K.windup({ ...gather, angry: 0.6, zap: 0.6 }),
    strike: K.strike({ ...release, angry: 0.6, zap: 1, shake: 0.3, mouth: 1 }),
    clips, fast, fidgets,
  },
});
