import * as THREE from 'three';
import {
  evolved, mixPose, envelope, channels, f, v3, spot, aim, decal, eyeRig, mouthRig, V, arr, curve, Spring, Inertia, Twitch, Leg, Arm, spinAbout, makeFx,
  clamp, lerp, smooth, damp, TAU, plane, stations, ease, blade, cord, slab, arc, joints, layChain, footFrame, pair, SHOOT,
} from '../families/raichu.js';

// ---------- ears ----------
// Local frame: x outward, y up. The brown ridge runs along the upper edge.
const EAR_F = plane([0.135, 0.66, -0.01], [0.95, 0.1, -0.3], [0, 1, 0.1], 1.08);
const [EAR_A, EAR_B] = stations([
  [-0.06, -0.02, 0.0, -0.065],
  [-0.062, 0.03, 0.045, -0.05],
  [-0.05, 0.08, 0.09, -0.025],
  [-0.02, 0.125, 0.135, 0.005],
  [0.015, 0.156, 0.175, 0.032],
  [0.045, 0.177, 0.2, 0.055],
  [0.07, 0.191, 0.185, 0.07],
  [0.095, 0.202, 0.165, 0.09],
  [0.125, 0.213, 0.165, 0.125],
  [0.165, 0.225, 0.188, 0.165],
  [0.22, 0.237, 0.23, 0.21],
  [0.275, 0.245, 0.275, 0.245],
]);
const EAR_MID = (t) => EAR_A(t).lerp(EAR_B(t), 0.4);
const earPt = (t) => { const m = EAR_MID(t); return arr(EAR_F.at(m.x, m.y)); };
const EAR_CURL = (() => {
  const pts = [[0.16, 0.035], [0.195, 0.052]];
  const c = [0.225, 0.022];
  for (let i = 0; i <= 12; i++) { const k = i / 12, a = 1.75 - k * 5.5, r = lerp(0.036, 0.012, k); pts.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); }
  return curve(pts.map(([x, y]) => EAR_F.at(x, y)));
})();
const earThick = ease([[0, 0.034], [0.3, 0.028], [0.6, 0.018], [1, 0.003]]);

// ---------- tail ----------
const TAIL_PTS = [[0, 0.2, -0.1], [-0.02, 0.15, -0.23], [0.0, 0.11, -0.34], [0.1, 0.11, -0.42], [0.22, 0.16, -0.44], [0.3, 0.25, -0.42], [0.33, 0.34, -0.39], [0.37, 0.4, -0.365]];
const TAIL_C = curve(TAIL_PTS);
const NB = 6;
const TAIL_BONES = Array.from({ length: NB }, (_, i) => 'tail' + i);
const BOLT_DIR = new THREE.Vector3(0.68, 0.66, -0.3).normalize();
const BOLT_F = plane(TAIL_PTS[TAIL_PTS.length - 1], BOLT_DIR, new THREE.Vector3().crossVectors(new THREE.Vector3(0.42, 0, 0.9), BOLT_DIR), 0.56);
// Traced in bolt space: x along the bolt, y toward the upper barb.
const BOLT = (() => {
  const P = (x, y) => [(x - 90) / 655, (152 - y) / 655];
  const r0 = P(20, 144), n1 = P(340, 146), b1 = P(255, 30), tip = P(745, 325), n2 = P(430, 238), b2 = P(485, 398), r1 = P(20, 160);
  return [...arc(r0, n1, 0.05), ...arc(n1, b1, -0.04, 4), ...arc(b1, tip, 0.13, 12), ...arc(tip, n2, 0.06, 8), ...arc(n2, b2, 0.03, 5), ...arc(b2, r1, -0.1, 10)];
})();
const BOLT_MID = BOLT_F.at(0.55, -0.08);
const TAIL_J = [...Array.from({ length: NB + 1 }, (_, i) => arr(TAIL_C.getPointAt(i / NB))), arr(BOLT_F.at(1, -0.26))];
// Fainted and prone, body -Z points up: trail the tail out along the ground.
const LAID = (() => {
  const dirs = Array.from({ length: NB }, (_, i) => [0.35 + i * 0.12, -1, i < 2 ? 0.75 : i < 3 ? 0.3 : 0]);
  const { q, acc } = layChain(TAIL_J, dirs);
  const from = new THREE.Matrix4().makeBasis(BOLT_F.X, BOLT_F.Y, BOLT_F.N);
  const x = new THREE.Vector3(0.8, -0.6, 0).normalize(), z = new THREE.Vector3(0, 0, BOLT_F.N.z > 0 ? -1 : 1);
  const to = new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z);
  const w = new THREE.Quaternion().setFromRotationMatrix(to.multiply(from.invert()));
  q.push(acc.clone().invert().multiply(w));
  return q;
})();

// ---------- limbs ----------
const SH = [0.13, 0.4, 0.02], EL = [0.22, 0.372, 0.05], HA = [0.288, 0.345, 0.09];
const HD = V(HA).sub(V(EL)).normalize();
const TIP = arr(V(HA).addScaledVector(HD, 0.06));
const TH = [0.1, 0.19, 0.0], KN = [0.118, 0.12, 0.05], AN = [0.115, 0.05, 0.0];
const FOOT = footFrame(AN, 0.2);
let CHEEK = null;

function build(S, def) {
  S.bone('hips', 'root', [0, 0.21, 0]);
  S.ball([0, 0.25, 0.0], [0.198, 0.155, 0.175]);
  S.ball([0, 0.26, 0.04], [0.165, 0.14, 0.158], { k: 0.08 });
  S.bone('chest', 'hips', [0, 0.3, 0]);
  S.ball([0, 0.37, 0.005], [0.165, 0.14, 0.152], { k: 0.12 });
  S.limb([0, 0.39, 0.0], [0, 0.5, 0.005], 0.142, 0.148, { k: 0.08 });
  S.bone('head', 'chest', [0, 0.46, 0.01]);
  S.ball([0, 0.6, 0.01], [0.198, 0.168, 0.182], { k: 0.08 });
  S.ball([0, 0.555, 0.02], [0.205, 0.13, 0.176], { k: 0.1 });
  S.ball([0, 0.565, 0.1], [0.125, 0.085, 0.1], { k: 0.09 });
  S.both(() => S.ball([0.105, 0.55, 0.06], [0.102, 0.098, 0.112], { k: 0.09 }));

  const C = [0, 0.595, 0.02];
  const eye = spot(S, C, aim(0.48, 0.27), 0.2);
  const cheek = (CHEEK = spot(S, C, aim(0.85, -0.15), 0.08));
  const nose = spot(S, C, aim(0, 0.14), 0.5);
  const mouth = spot(S, C, aim(0, -0.03), 0.6);
  S.mouth({ at: mouth.at, n: mouth.n, none: true, inside: 0xa32c38, tongue: 0xff8f92 });

  S.both(() => {
    S.chain('ear', 'head', [0.12, 0.4, 0.7, 1].map(earPt), null, { kind: 'custom', sided: true, bare: true });
    S.shell({ group: 'limb', res: 0.0038, tris: 1300 }, () => {
      S.bone('armL', 'chest', SH); S.bone('foreL', 'armL', EL); S.bone('handL', 'foreL', HA);
      S.limb([0.09, 0.41, 0.01], SH, 0.045, 0.052, { bone: 'armL' });
      S.limb(SH, EL, 0.052, 0.05, { bone: 'armL', k: 0.01 });
      S.limb(EL, HA, 0.05, 0.047, { bone: 'foreL', k: 0.012 });
      const palm = new THREE.Vector3(-0.7, -0.6, -0.3); palm.addScaledVector(HD, -palm.dot(HD)).normalize();
      const side = new THREE.Vector3().crossVectors(HD, palm).normalize();
      const hc = V(HA).addScaledVector(HD, 0.012);
      S.ball(arr(hc), [0.047, 0.042, 0.05], { bone: 'handL', k: 0.025, dir: arr(HD), up: arr(palm) });
      for (let i = -1; i <= 1; i++) {
        const p0 = hc.clone().addScaledVector(HD, 0.025).addScaledVector(side, i * 0.024);
        const p1 = p0.clone().addScaledVector(HD, 0.02 - Math.abs(i) * 0.007).addScaledVector(side, i * 0.003).addScaledVector(palm, 0.004);
        S.limb(arr(p0), arr(p1), 0.018, 0.015, { bone: 'handL', k: 0.016 });
      }
    });
    S.with({ group: 'limb' }, () => {
      S.bone('thighL', 'hips', TH); S.bone('calfL', 'thighL', KN); S.bone('pawL', 'calfL', AN);
      S.ball([0.115, 0.17, 0.01], [0.088, 0.09, 0.1], { bone: 'thighL', k: 0.04 });
      S.limb(KN, AN, 0.062, 0.048, { bone: 'calfL', k: 0.025 });
      S.ball(FOOT.at(0.055, 0, 0.036), [0.056, 0.042, 0.105], { bone: 'pawL', k: 0.015, rot: [0, FOOT.yaw, 0] });
      for (let i = -1; i <= 1; i++) S.limb(FOOT.at(0.11, i * 0.027, 0.03), FOOT.at(0.155 - Math.abs(i) * 0.012, i * 0.033, 0.022), 0.025, 0.019, { bone: 'pawL', k: 0.01 });
    });
  });
  S.chain('tail', 'hips', TAIL_J, null, { kind: 'custom', bare: true });

  const HX = new THREE.Vector3().crossVectors(HD, new THREE.Vector3(0, 1, 0)).normalize(), HY = new THREE.Vector3().crossVectors(HX, HD);
  def.glsl = /* glsl */`
    int part = PART;
    if (part == 0) {
      // belly
      if (p.z > 0.) {
        vec2 b = vec2(atan(p.x, p.z)*.17, p.y-.29);
        col = mix(col, fPal(1, p.y), cFill(fEgg(b, vec2(.138,.172), .14)));
      } else if (p.y > .22 && p.y < .5 && vAux.y > .5) {
        float ang = atan(q.x, -p.z);
        for (int i=0;i<2;i++){
          float yc = i==0 ? .395 : .305, L = i==0 ? 1.0 : 1.1;
          float s_ = ang/L, yy = p.y - yc + .025*s_*s_;
          float th = (i==0 ? .021 : .024)*sqrt(max(1.-pow(min(s_,1.),2.5), 0.));
          col = mix(col, uPal[2], cFill(max(abs(yy)-th, (s_-1.)*.1)));
        }
      }
      if (p.y < .14) {
        vec3 r = q - ${v3([AN[0], 0, AN[2]])};
        vec2 fp = vec2(dot(r, ${v3(FOOT.rt)}), dot(r, ${v3(FOOT.fw)}));
        float zz = sin(atan(fp.x, fp.y)*10.)*.005;
        col = mix(col, uPal[2], cFill(p.y-.066+zz-max(0.,fp.y)*.15));
        float sole = max(fEgg(vec2(fp.x, fp.y-.06), vec2(.037,.088), -.1), p.y-.014);
        col = mix(col, uPal2[1], cFill(sole));
        col = mix(col, uPal2[0], cFill(max(cEll(fp-vec2(0.,.02), vec2(.022,.028)), p.y-.014)));
      }
    } else if (part == 1) {
      vec3 r = q - ${v3(HA)};
      float a = atan(dot(r, ${v3(HY)}), dot(r, ${v3(HX)}));
      col = mix(col, uPal[2], cFill(-dot(r, ${v3(HD)}) - .022 + (fTri(a*1.27)-.5)*.016));
    } else if (part == 2) {
      float bk = cLayer(vP0.y);
      float edge = mix(.6, .36, smoothstep(.1,.55,PU)) + .7*smoothstep(.75,1.,PU) + bk*.12;
      float d = (PV-edge)*.12;
      col = mix(uPal[3], uPal[2], cFill(d));
      gGlow = uFx.y*.25*(1.-cFill(d));
    } else if (part == 3) {
      col = uPal[3];
    } else if (part == 4) {
      col = mix(uPal[4], uPal[3], cFill((.96-PU)*.8));
      gGlow = uFx.y*.5*smoothstep(.2,1.,fract(PU*3.-uFace.w*3.));
    } else {
      vec3 r = p - ${v3(BOLT_F.O)}; float x = dot(r, ${v3(BOLT_F.X)})/${f(BOLT_F.s)};
      col = mix(uPal[4], uPal[3], cFill((-.02-x)*.5));
      float pulse = .5+.5*sin(x*14.-uFace.w*24.);
      gGlow = uFx.y*(.15+.3*pulse);
    }`;
  def.glslFace = /* glsl */`
  if (p.z > 0. && p.y > .46) {
    ${decal('ck', cheek)}
    if (abs(ckD) < .09) {
      float d = cEll(cRot(-.12)*ck, vec2(.05,.06));
      float k = cFill(d), zap = clamp(uFx.x,0.,1.);
      vec3 cc = uPal[3]*(1.+.1*smoothstep(-.04,.04,ck.y-ck.x*.3));
      cc = mix(cc, mix(uPal[3], vec3(1.,.95,.7), smoothstep(-.01,-.04,d)), zap*.7);
      col = mix(col, uLine, cFill(d-.002)*.4);
      col = mix(col, cc, k); gGlow = max(gGlow, k*zap*.5);
    }
    ${decal('nz', nose, 'p')}
    if (abs(nzD) < .05) col = mix(col, uLine*.4, cFill(cEll(nz, vec2(.011,.0068))));
    {
      ${decal('m', mouth, 'p')}
      if (abs(mD) < .08 && abs(m.x) < .11 && abs(m.y) < .13) ${mouthRig({
        w: 0.066, open: 0.056, line: 0.0028, narrow: 1.0, lift: 0.1, round: 0.6, lower: 'base_',
        curve: `float sm = 1.-uEye.y*1.5-uEye.w*1.4; float tt = min(t,1.), o_ = clamp(op,0.,1.);
          base_ = -.003 + mix(.006*sm, .014*(1.-uEye.y*.6), o_)*tt*tt + .004*o_;
          curve = base_ + .014*sm*pow(tt, 4.)*(1.-o_*.6) + .0025*(1.-tt*tt)*(1.-o_);`,
      })}
    }
    {
      ${decal('e', eye)}
      if (abs(eD) < .07 && length(e) < .1) {
        vec2 er = vec2(.032,.036)*(1.+uEye2.z*.1);
        e -= vec2(uEye2.x*side, uEye2.y)*.0025;
        float shape = cEll(e, er);
        float wink = side > 0. ? uFx.z : 0.;
        ${eyeRig({ line: 0.0008, lineTop: 0.003, angryK: 0.85, lookK: 0.08, exprR: 0.032, pre: 'if (wink > .5) { happy = 1.; shut = 1.; vis = 0.; inside = 0.; }', inner: `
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
  sk.each((p, w, i) => {
    if (comp[i]) return;
    if (sk.get(i, 'head') + sk.get(i, 'chest') > 0.95) {
      const h = smooth(0.39, 0.51, p.y - Math.max(0, p.z) * 0.12);
      return [['head', h], ['chest', 1 - h]];
    }
    if (sk.get(i, 'hips') + sk.get(i, 'chest') > 0.95) { const c = smooth(0.21, 0.38, p.y); return [['chest', c], ['hips', 1 - c]]; }
  });
  sk.blur(8);
  sk.soften(4, (p, i) => (!comp[i] && p.y > 0.3 ? 1 : 0));
  sk.graft((p, i) => (comp[i] ? 0.6 * (1 - smooth(-0.01, 0.02, S.dist(p, 0))) : 0));
  sk.ao((a, p, i) => (comp[i] ? Math.max(a, 0.75) : p.y > 0.2 && Math.abs(p.x) > 0.08 ? Math.max(a, 0.82) : Math.max(a, 0.6)));
}

function extra(G) {
  for (const sg of [1, -1]) {
    const s = sg > 0 ? 'L' : 'R';
    const W = joints(['head', 'ear0' + s, 'ear1' + s, 'ear2' + s], [0, 0.12, 0.4, 0.7], 0.1);
    blade(G, EAR_F, EAR_A, EAR_B, {
      nv: 36, nu: 8, sg, round: 0.55,
      thick: (t, k) => earThick(t) * lerp(1.25, 0.5, smooth(0.1, 0.8, k)),
      bend: (t, k) => -0.022 * Math.sin(Math.PI * k) * (1 - smooth(0.3, 0.9, t)) - 0.03 * t * t,
    }, (t, k, side) => ({ w: W(t), tag: 2, u: t, v: k, paint: { brown: side > 0 ? 0.04 : -0.04 }, ao: lerp(0.8, 1, smooth(0, 0.3, t)) }));
    cord(G, EAR_CURL, (t) => lerp(0.014, 0.005, t), (t) => ({ w: W(0.45), tag: 3, u: t }), { nu: 7, nv: 26, up: arr(EAR_F.N), sg });
  }
  const W = joints(['hips', ...TAIL_BONES, 'tail' + NB], [0, ...TAIL_BONES.map((_, i) => (i === 0 ? 0.06 : i / NB)), 0.95], 0.05);
  cord(G, TAIL_C, (t) => lerp(0.015, 0.0105, t), (t) => ({ w: W(t), tag: 4, u: t }), { nu: 8, nv: 56, end: false });
  slab(G, BOLT_F, BOLT, { thick: (x) => 0.017 * lerp(0.5, 1, smooth(-0.1, 0.3, x)), bev: 0.012, step: 0.035, w: 'tail' + NB }, { tag: 5 });
}

// ---------- animation ----------
const { clip, gen, get, K } = channels(['zap', 'swing', 'flick', 'wink', 'toe', 'free', 'slam', 'whip']);

const crouch = { hy: -0.04, lean: 0.3, hp: -0.1, sq: 0.1, up: -0.1, fw: 0.3, bend: 0.5, ear: -0.5, tLift: -0.2 };
const shout = { lean: -0.22, hp: -0.25, sq: -0.07, up: 0.8, fw: -0.1, bend: 0.5, mouth: 1.05, angry: 0.8, ear: 0.6, tLift: 0.6, wag: 1, fx: 0.025, zap: 0.9 };
const wind = { hz: -0.06, hy: -0.04, twist: -0.7, lean: 0.15, hyaw: 0.55, sq: 0.1, upR: 0.7, fwR: -0.7, upL: 0.5, fwL: 0.6, bend: 0.5, angry: 1, mouth: 0.3, ear: -0.6, swing: -0.5, tLift: 0.4 };
const strike = { z: 0.06, hz: 0.07, hy: -0.02, y: 0.05, twist: 0.6, lean: 0.4, hyaw: -0.5, hp: -0.3, sq: -0.1, upR: 0.55, fwR: 1.0, upL: 0.3, fwL: -0.8, angry: 1, mouth: 1.05, fzL: 0.08, fyL: 0.04, fzR: -0.04, fyR: 0.03, toe: 0.3, ear: -0.7, swing: 0.5, whip: 0.6, tLift: 0.3, zap: 0.6 };
const settle = { ...strike, y: 0, hy: -0.035, sq: 0.05, fyL: 0, fyR: 0, toe: 0, mouth: 0.6, zap: 0.2, whip: 0.3 };
const gather = { hy: -0.045, hz: -0.04, lean: 0.25, hp: 0.1, sq: 0.12, up: 0.4, fw: 0.7, bend: 1, angry: 1, blink: 0.35, ear: -0.3, tLift: 0.6, zap: 0.7, glow: 0.3, fx: 0.025 };
const release = { hz: 0.06, hy: -0.025, lean: 0.3, hp: -0.3, sq: -0.08, up: 0.55, fw: -0.7, bend: 0.1, angry: 1, mouth: 1.15, ear: 0.5, tLift: 0.8, zap: 1.2, glow: 0.5, shake: 0.6, fzL: 0.07, fzR: -0.06, fx: 0.025 };
const release2 = { ...release, hz: 0.04, shake: 0.4, zap: 1 };
const hit = { z: -0.07, hz: -0.04, lean: -0.35, hp: -0.3, hr: 0.22, twist: 0.25, sq: 0.1, up: 0.8, fw: 0.2, bend: 0.3, hurt: 1, mouth: 0.8, ear: -1, tLift: -0.4, fyL: 0.05, fzL: 0.05, toe: -0.3 };
const joy = { happy: 1, mouth: 0.9, blush: 1, wag: 1.6, tLift: 0.4 };
const air = { ...joy, y: 0.18, sq: -0.1, lean: -0.15, hp: -0.2, up: 1.1, fw: -0.15, bend: 0.1, fy: 0.04, toe: 0.6, ear: 0.3 };
const land = { ...joy, hy: -0.04, sq: 0.14, lean: 0.15, up: 0.5, fw: 0.2, bend: 0.4, ear: -0.5, mouth: 0.7 };
const ko = { down: 1, tilt: 1.42, spin: 0.45, z: -0.05, hp: -0.6, hr: 0.12, up: 0.75, fw: -0.8, bend: 0.1, fz: -0.05, fy: 0.03, fx: 0.03, toe: 1.2, free: 1, blink: 1, mouth: 0.3, ear: -1.2, slam: 1 };
const guard = { hy: -0.045, hz: -0.03, twist: 0.35, hyaw: -0.3, lean: 0.3, hp: 0.12, sq: 0.08, up: 0.75, fw: 0.85, bend: 1.1, angry: 1, blink: 0.3, ear: -0.9, swing: 0.5, tLift: 0.3, fx: 0.03, fzL: 0.05, fzR: -0.04 };
// Chest out, one fist pumping: a brawler's boast.
const flex = { twist: 0.35, hyaw: -0.3, lean: -0.18, hp: -0.15, hr: 0.12, upL: 0.6, fwL: 0.1, upR: 0.6, fwR: 0.1, bend: 1.2, wag: 1.2, tLift: 0.6, mouth: 0.6, angry: 0.6, ear: 0.5, zap: 0.6, fx: 0.03 };
const [attack, attackF] = pair(clip, wind, strike, settle);
const [shoot, shootF] = pair(clip, gather, release, release2, SHOOT);

const clips = {
  intro: clip(1.3, [
    [0, { ...crouch, sq: 0.18, blink: 1, ear: -1, mouth: 0 }],
    [0.12, { ...crouch, sq: 0.16, wide: 0.6, ear: -0.6 }],
    [0.27, { y: 0.16, sq: -0.12, lean: -0.15, hp: -0.2, up: 1.0, fw: 0, mouth: 0.9, angry: 0.6, fy: 0.05, toe: 0.6, ear: -0.2, tLift: 0.4, zap: 0.5 }, 'out'],
    [0.4, { ...crouch, sq: 0.17, angry: 0.8, zap: 0.6, up: 0.3, fx: 0.03 }, 'in'],
    [0.54, { ...shout, shake: 0.6, zap: 1.2, glow: 0.5 }, 'back'],
    [0.82, { ...shout, shake: 0.4, hr: 0.1, zap: 1.1, glow: 0.3 }],
    [1, {}],
  ]),
  attack, shoot,
  charge: clip(1.1, [
    [0, {}],
    [0.22, { ...gather, blink: 0.6, glow: 0.4, shake: 0.4, zap: 0.5 }, 'out'],
    [0.6, { ...gather, hy: -0.05, sq: 0.15, blink: 0.8, glow: 0.8, shake: 1, zap: 0.9, mouth: 0.3 }],
    [0.72, { ...shout, glow: 1, shake: 0.9, zap: 1.2, angry: 1, up: 0.6, fw: -0.3, bend: 1 }, 'snap'],
    [0.9, { ...shout, glow: 1, shake: 0.7, zap: 1.1, angry: 1, up: 0.6, fw: -0.3, bend: 1 }],
    [1, {}],
  ]),
  hit: clip(0.6, [[0, { ...hit, z: -0.03, sq: 0.16 }], [0.18, hit, 'snap'], [0.5, { hz: -0.03, hy: -0.03, lean: 0.2, hp: 0.12, hr: -0.1, hurt: 1, mouth: 0.4, up: 0.2, fw: 0.5, bend: 0.7, ear: -0.6 }, 'out'], [0.75, { hz: -0.01, hy: -0.015, angry: 0.9, ear: 0.2, zap: 0.4 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [
    [0, hit],
    [0.2, { ...hit, z: -0.04, fyL: 0, side: 0.15, hr: 0.3 }, 'out'],
    [0.42, { hy: -0.03, lean: 0.15, hp: 0.2, hr: -0.3, side: -0.18, blink: 0.6, mouth: 0.4, up: -0.2, ear: -0.8, tLift: -0.5 }],
    [0.55, { hy: -0.045, lean: 0.35, tilt: 0.25, hp: 0.2, blink: 1, mouth: 0.3, up: 0.1, fw: 0.3, ear: -1, tLift: -0.5, slam: 0.3 }],
    [0.8, { ...ko, sq: 0.1 }, 'in'],
    [0.9, { ...ko, y: 0.035, tilt: 1.36, up: 0.9 }, 'out'],
    [1, ko, 'in'],
  ], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.08, { lean: -0.1, wide: 0.7, ear: 0.5 }], [0.22, { ...guard, sq: 0.12, glow: 0.3, zap: 0.4 }, 'back'], [0.78, { ...guard, zap: 0.15 }], [1, {}]]),
  happy: clip(1.4, [
    [0, {}], [0.1, land, 'out'],
    [0.26, { ...air, hr: 0.18, spin: 0.25 }, 'out'], [0.41, { ...land, hr: 0.1 }, 'in'],
    [0.57, { ...air, hr: -0.18, spin: -0.25, zap: 0.5 }, 'out'], [0.72, land, 'in'],
    [0.84, { ...joy, hr: 0.2, side: 0.1, upL: 1.2, fwL: 0.2, upR: 0.2, fwR: 0.3, bend: 0.9, ear: 0.3 }, 'back'], [1, {}],
  ]),
  taunt: clip(1.2, [
    [0, {}], [0.1, { ...crouch, angry: 0.5 }],
    [0.25, flex, 'back'],
    [0.4, { ...flex, upL: 0.8, upR: 0.8, sq: -0.05, mouth: 0.9, zap: 1 }],
    [0.55, { ...flex, twist: -0.35, hyaw: 0.3, hr: -0.12 }],
    [0.7, { ...flex, twist: -0.35, hyaw: 0.3, hr: -0.12, upL: 0.8, upR: 0.8, sq: -0.05, mouth: 0.9, zap: 1 }],
    [0.85, { lean: 0.25, hp: -0.25, up: 0.5, fw: 0.3, bend: 0.8, angry: 0.9, mouth: 0.9, zap: 0.9, ear: 0.5, tLift: 0.6, shake: 0.4, fx: 0.025 }],
    [1, {}],
  ]),
};
const fast = { attack: attackF, shoot: shootF };
const fidgets = [
  // pat the belly contentedly
  gen(2.6, 36, (k) => { const e = envelope(k, 0.2, 0.8), r = Math.max(0, Math.sin(k * TAU * 5)); return { ...mixPose({ up: 0.05, fw: 0.9, bend: 0.9, lean: -0.12, hp: -0.1, happy: 1, mouth: 0.4, wag: 0.8 }, e), fwL: (0.95 - r * 0.25) * e, fwR: (0.7 + r * 0.25) * e, sq: r * 0.04 * e }; }),
  // shadow boxing
  gen(2.2, 36, (k) => { const e = envelope(k, 0.15, 0.85), r = Math.sin(k * TAU * 4); return { ...mixPose({ hy: -0.03, lean: 0.2, hp: -0.15, up: 0.55, bend: 0.6, angry: 0.8, mouth: 0.4, fx: 0.02, tLift: 0.4, zap: 0.3 }, e), fwL: (0.5 + r * 0.5) * e, fwR: (0.5 - r * 0.5) * e, twist: -r * 0.35 * e, hyaw: r * 0.3 * e }; }),
  // look around
  clip(2.6, [[0, {}], [0.12, { hyaw: 0.7, twist: 0.25, ear: 0.7, hp: -0.1 }, 'back'], [0.4, { hyaw: 0.72, twist: 0.25, ear: 0.6, hp: -0.12, flick: 0.6 }],
    [0.52, { hyaw: -0.7, twist: -0.25, ear: 0.7 }, 'back'], [0.82, { hyaw: -0.68, twist: -0.25, ear: 0.5, hr: 0.1 }], [1, {}]]),
  // big stretch and yawn
  clip(2.4, [[0, {}], [0.3, { lean: -0.25, hp: -0.35, up: 1.3, fw: -0.1, sq: -0.1, blink: 1, mouth: 1.1, ear: -0.6, tLift: 0.6 }], [0.6, { lean: -0.27, hp: -0.37, up: 1.35, fw: -0.15, sq: -0.1, blink: 1, mouth: 1, ear: -0.7, tLift: 0.6, shake: 0.25 }], [0.8, { sq: 0.06, blink: 0.5, ear: 0.3 }], [1, {}]]),
];

function rig(ctx) {
  const { B, o, u, pivot } = ctx;
  const sides = [['L', 1], ['R', -1]].map(([s, sg]) => ({
    s, sg, arm: new Arm(B['arm' + s], B['fore' + s], [TIP[0] * sg, TIP[1], TIP[2]], B['hand' + s]),
    leg: new Leg(B['thigh' + s], B['calf' + s], B['paw' + s], [0.3, 0, 1]),
    ear: [0, 1, 2].map((i) => B[`ear${i}${s}`]), ep: new Spring(160, 9, 0.7), er: new Spring(140, 9, 0.6),
  }));
  const tail = [...TAIL_BONES, 'tail' + NB].map((n) => B[n]), ty = new Spring(70, 6, 0.8), tp = new Spring(90, 7, 0.5);
  const inertia = new Inertia(), flick = new Twitch([2.5, 6], 0.4), crackle = new Twitch([6, 12], 0.5);
  let wagPh = 0, zap = 0, act = 0;
  const hb = B.head.userData.bind, ck = V(CHEEK.at).addScaledVector(CHEEK.N, 0.01).sub(hb);
  const col = ctx.shiny ? { c0: [1.5, 0.5, 0.1], c1: [2.8, 2.3, 1.4] } : { c0: [1.5, 0.75, 0.0], c1: [2.8, 2.6, 1.2] };
  const fx = makeFx('spark', [arr(ck), [-ck.x - 2 * hb.x, ck.y, ck.z]], { n: 10, size: 0.06, spread: 1.1, ...col });
  B.head.add(fx.mesh);
  const bm = BOLT_MID.clone().sub(tail[NB].userData.bind);
  const tfx = makeFx('spark', [[bm.x + 0.05, bm.y, bm.z], [bm.x - 0.05, bm.y + 0.05, bm.z]], { n: 8, size: 0.06, spread: 1.2, seed: 7, ...col });
  tail[NB].add(tfx.mesh);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);

  return {
    pose(c) {
      const { t, dt, gait } = c;
      act = damp(act, c.clip && c.clip !== 'fidget' ? 1 : 0, 14, dt);
      const mv = c.mv * (1 - act), dn = clamp(o.down), vel = inertia.step(o, dt);
      const sh = o.shake * 0.005;
      const s = Math.sin(gait), co = Math.cos(gait), bounce = Math.abs(co);
      spinAbout(pivot, 0.34, o.x + Math.sin(t * 71) * sh, Math.max(o.y, 0) + Math.sin(t * 83) * sh * 0.5 + bounce * 0.022 * mv, o.z, o.tilt, o.spin, o.roll);

      const hy = clamp(o.hy, -0.045, 0.02), rest = B.hips.userData.rest;
      B.hips.position.set(rest.x + o.hx, rest.y + hy - 0.012 * mv, rest.z + clamp(o.hz, -0.08, 0.1));
      B.hips.rotation.set(o.lean * 0.35 + mv * 0.1, o.twist * 0.4, o.side * 0.4 + co * 0.06 * mv);
      B.chest.rotation.set(o.lean * 0.6, o.twist * 0.6, o.side * 0.6);
      B.chest.scale.setScalar(1); B.head.scale.setScalar(1);
      B.head.rotation.x = clamp(B.head.rotation.x - mv * 0.12, -0.62, 0.4);
      B.head.rotation.y = clamp(B.head.rotation.y, -0.85, 0.85);
      B.head.rotation.z = clamp(B.head.rotation.z, -0.4, 0.4);

      const fl = flick.step(dt) * (1 - act) * (1 - dn), flk = get(o, 'flick'), toe = get(o, 'toe'), free = clamp(get(o, 'free'));
      for (const S of sides) {
        const { sg } = S, sw = -s * sg * mv;
        const el = clamp(o['up' + S.s], -0.4, 1.3) * 0.75 + mv * 0.15, az = clamp(o['fw' + S.s], -1.1, 1.1) * 0.9 + sw * 0.2 - Math.max(0, el - 0.5) * 0.8;
        S.arm.pose(el, az, clamp(o.bend, -0.3, 1.2) * 0.75, 0, -0.15 * clamp(o.bend));
        S.arm.up.position.x += sg * Math.max(0, el) * 0.035;
        const fz = clamp(o['fz' + S.s], -0.09, 0.1), fy = clamp(o['fy' + S.s], 0, 0.07);
        S.leg.solve(o.fx, fy, fz, toe + fy * 5 * mv - fz * 2 * mv, 0, free);

        S.ep.v += (vel.y * 1.2 - vel.z * 1.0) * dt * 9; S.er.v += (vel.y * 0.8 * sg + vel.x) * dt * 7;
        const ep = S.ep.step(0, dt), er = S.er.step(0, dt);
        const perk = clamp(o.ear, -1.2, 1), back = Math.max(0, -perk), up = Math.max(0, perk);
        const one = Math.max(0, flk * sg) + (flick.side === sg ? fl : 0);
        const idle = Math.sin(t * 2.1 + sg) * 0.025;
        S.ear.forEach((b, i) => {
          const w = [0.55, 0.3, 0.2][i];
          b.rotation.set(((-back * 0.5 - mv * 0.25 + up * 0.1 - ep * 0.5) * (1 - dn) + dn * 0.4) * w + (i ? Math.sin(gait * 2 - i) * 0.05 * mv : 0), -sg * back * 0.3 * w * (1 - dn),
            sg * ((up * 0.25 - back * 0.4 - one * 0.4 + idle) * (1 - dn) - dn * 0.5) * w + er * 0.5 * w * (1 - dn));
        });
      }
      wagPh += dt * (2.2 + o.wag * 4.5 + mv * 4);
      ty.v -= vel.x * dt * 8; tp.v += (vel.y - vel.z * 0.5) * dt * 6;
      const amp = 0.05 + 0.07 * Math.min(o.wag, 2), yaw = ty.step(0, dt), pit = tp.step(0, dt);
      const slam = clamp(get(o, 'slam')), swing = clamp(get(o, 'swing'), -1.2, 1.3), whip = clamp(get(o, 'whip'), -1, 1.2);
      const live = 1 - slam, lift = clamp(o.tLift, -0.6, 0.8);
      tail.forEach((b, i) => {
        const lag = Math.sin(wagPh - i * 0.7) * amp;
        const root = i === 0 ? 1 : 0;
        qa.setFromAxisAngle(Y, -(lag + swing * (root ? 0.6 : 0.08) + yaw * 0.12 + whip * 0.06) * live);
        qb.setFromAxisAngle(X, ((root ? lift * 0.12 - o.lean * 0.3 : lift * 0.04) + pit * 0.08 + Math.sin(wagPh * 0.7 - i * 0.6) * 0.03) * live);
        b.quaternion.copy(qa).multiply(qb);
      });
      tail[NB].rotateOnAxis(BOLT_F.N, Math.sin(wagPh - NB * 0.7) * 0.08 * live - whip * 0.4 * live);
      if (slam > 0) tail.forEach((b, i) => b.quaternion.slerp(LAID[i], slam));
      const cr = crackle.step(dt) * (c.bat > 0.5 ? 0.6 : 0.35) * (1 - act);
      zap = damp(zap, Math.max(get(o, 'zap'), cr) * (1 - dn), 18, dt);
      u.uFx.value.set(zap * (0.8 + 0.2 * Math.sin(t * 60)), clamp(zap - 0.5), clamp(get(o, 'wink')), 0);
      fx.set(t, zap);
      tfx.set(t + 3, clamp(zap - 0.45) * 1.4);
    },
    flash: (col, v) => { fx.flash(col, v); tfx.flash(col, v); },
    dispose: () => { fx.dispose(); tfx.dispose(); },
  };
}

export default evolved({
  id: 'raichu', size: 1.5, height: 1.0, radius: 0.4, center: 0.48,
  res: 0.0045, tris: 8000, floor: 0, blend: 0.04, skinSoft: 0.02,
  base: { c: 0xffae2e, c2: 0xf8961f, lo: 0.05, hi: 0.75 },
  colors: { cream: { c: 0xfff6e0, c2: 0xf6e4c0, lo: 0.1, hi: 0.45 }, brown: 0x7a4a2c, yellow: 0xffe14a, cord: 0x3a2e2c },
  shiny: { base: { c: 0xe8643a, c2: 0xc8482c }, cream: { c: 0xfff0dc, c2: 0xf0d8bc }, brown: 0x4e2c26, yellow: 0xf6dca0, cord: 0x2e2428 },
  shinyLook: { line: 0x3a1410, ao: 0xd09090 },
  face: { iris: [0x2c1c1a, 0x6a4434, 0x150e10] },
  line: 0x4a2410, outline: 0x6a3410, outlineShiny: 0x4a1a14, ao: 0xe0a088, glow: 0xffe040,
  shade: { shade: 0xffe6d0, rim: 0.45 },
  build, skin, extra, rig,
  tag: (p, comp) => (comp ? 1 : 0),
  anim: {
    plan: 'biped', fall: 'custom', cadence: 11, stride: 0.075, lift: 0.05, squash: 0.8, reach: 1,
    battle: K.battle({ hy: -0.025, lean: 0.15, hp: -0.12, up: 0.4, fw: 0.4, bend: 0.8, fzL: 0.05, fzR: -0.05, fx: 0.02, angry: 0.6, tLift: 0.3, wag: 0.4, ear: 0.2 }),
    windup: K.windup({ ...gather, angry: 0.6, zap: 0.6 }),
    strike: K.strike({ ...release, angry: 0.6, zap: 1, shake: 0.3, mouth: 1 }),
    clips, fast, fidgets,
  },
});
