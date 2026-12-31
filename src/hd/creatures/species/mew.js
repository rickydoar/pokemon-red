// Mew: a weightless, mischievous little psychic that drifts through the air trailing a long curling tail.
import * as THREE from 'three';
import { mon, channels, mixPose, blendPose, envelope, Turns, clamp, lerp, smooth, damp, V, arr, TAU, curve, profile, f, v3, spot, aim, decal,
  Spring, Twitch, bodyMat, resample, Tail, tailUps, chainW, lowest, makeFx } from '../families/mew.js';

// ---------- proportions (model units, bind pose) ----------
const HOVER = 0.2;
const HC = [0, 0.735, -0.005];
const CY = 0.46; // the body turns about this height
const EAR_A = V([0.112, 0.805, -0.018]), EAR_B = V([0.185, 0.89, -0.035]);
const EAR_D = EAR_B.clone().sub(EAR_A), EAR_L = EAR_D.length(); EAR_D.normalize();
const EAR_N = V([0.35, 0.1, 1]); EAR_N.addScaledVector(EAR_D, -EAR_N.dot(EAR_D)).normalize();
const EAR_X = new THREE.Vector3().crossVectors(EAR_D, EAR_N).normalize();
const earAt = (t, d = 0) => arr(EAR_A.clone().addScaledVector(EAR_D, t * EAR_L).addScaledVector(EAR_N, d));

const SH = [0.052, 0.535, 0.0], EL = [0.115, 0.518, 0.012], WR = [0.172, 0.498, 0.03];
const HIP = [0.078, 0.37, 0.0], ANK = [0.102, 0.262, -0.012], BALL = [0.112, 0.125, 0.01], TOE = [0.116, 0.03, 0.035];

// ---------- tail ----------
const NT = 26, TLEN = 1.9, TIP0 = 0.82;
const T0 = [0, 0.33, -0.07], T1 = [0.02, 0.325, -0.13];
const TB = Array.from({ length: NT }, (_, i) => 'tl' + i);
const TUP = [0.2, 0.6, 1];
const TFACE = { n: V([0.35, 0.25, 1]).normalize(), k: (t) => 0.5 * smooth(0.55, 0.8, t) };
const shape = (pts, keep, stiff = 0.55) => {
  const P = resample([T0, T1, ...pts], NT, TLEN, keep);
  // keep the oval tip gently curved
  const i0 = Math.floor(TIP0 * NT), d = P[i0].clone().sub(P[i0 - 1]).normalize(), e = V([0, 0, 0]), src = P.map(V);
  for (let i = i0 + 1; i <= NT; i++) { e.subVectors(src[i], src[i - 1]); const l = e.length(); d.lerp(e.normalize(), 1 - stiff).normalize(); P[i].copy(P[i - 1]).addScaledVector(d, l); }
  return P;
};
// The resting S: out to the left, back behind the shoulders and up beside the right ear.
const S_PATH = [[0.08, 0.3, -0.22], [0.19, 0.29, -0.28], [0.31, 0.32, -0.27], [0.4, 0.39, -0.2], [0.43, 0.48, -0.12], [0.41, 0.56, -0.12], [0.34, 0.61, -0.2], [0.22, 0.62, -0.3], [0.06, 0.61, -0.36], [-0.12, 0.6, -0.36], [-0.28, 0.61, -0.3], [-0.39, 0.66, -0.21], [-0.44, 0.74, -0.12], [-0.44, 0.83, -0.06], [-0.4, 0.91, -0.03], [-0.34, 0.97, -0.01]];
const vary = (fn) => shape(S_PATH.map((p, i) => fn(p, (i + 1) / S_PATH.length)));
const SHAPES = {
  rest: shape(S_PATH),
  // lifted and opened out
  high: vary(([x, y, z], u) => [x * 0.95, y + 0.12 * smooth(0.1, 0.8, u), z - 0.02]),
  // drooping
  low: vary(([x, y, z], u) => [x, y - 0.12 * smooth(0, 0.3, u) - 0.3 * smooth(0.55, 1, u), z + 0.1 * smooth(0.6, 1, u)]),
  // drawn in close around the body
  coil: shape([[0.08, 0.3, -0.21], [0.18, 0.26, -0.25], [0.28, 0.24, -0.2], [0.34, 0.27, -0.1], [0.35, 0.34, -0.02], [0.34, 0.43, -0.02], [0.31, 0.5, -0.1], [0.24, 0.54, -0.2], [0.12, 0.55, -0.27], [-0.03, 0.54, -0.3], [-0.18, 0.51, -0.27], [-0.29, 0.47, -0.18], [-0.34, 0.43, -0.06], [-0.34, 0.41, 0.07], [-0.3, 0.42, 0.19], [-0.22, 0.45, 0.28], [-0.12, 0.49, 0.33]], 0, 0.3),
  // streaming out behind in flight (authored for a body pitched forward)
  trail: (() => {
    const D = V([0, -0.92, -0.4]).normalize(), X = V([1, 0, 0]), Y = V([0, 0, 0]).crossVectors(D, X), o = V([0.04, 0.27, -0.21]), pts = [arr(o)];
    for (let i = 1; i <= 20; i++) { const u = i / 20, a = u * 9, r = 0.18 * smooth(0, 0.3, u); pts.push(arr(o.clone().addScaledVector(D, u * 1.0).addScaledVector(X, Math.sin(a) * r).addScaledVector(Y, (1 - Math.cos(a)) * r * 0.8))); }
    return shape(pts);
  })(),
  // whipped around to the front
  lash: shape([[0.1, 0.32, -0.21], [0.24, 0.33, -0.22], [0.37, 0.36, -0.14], [0.44, 0.41, 0.02], [0.43, 0.46, 0.2], [0.34, 0.5, 0.36], [0.18, 0.53, 0.47], [-0.02, 0.55, 0.52], [-0.22, 0.57, 0.5], [-0.4, 0.6, 0.42]]),
  // held up in front of the paws to bat at
  play: shape([[0.1, 0.3, -0.22], [0.25, 0.25, -0.3], [0.4, 0.2, -0.28], [0.5, 0.16, -0.16], [0.5, 0.14, 0.0], [0.42, 0.16, 0.15], [0.32, 0.22, 0.27], [0.25, 0.32, 0.34], [0.19, 0.41, 0.37], [0.09, 0.47, 0.37], [-0.04, 0.5, 0.37], [-0.18, 0.5, 0.36]], 4, 0.3),
  // lying slack (body on its back: -Z is down)
  slack: shape([[0.07, 0.32, -0.19], [0.2, 0.32, -0.2], [0.34, 0.38, -0.19], [0.44, 0.52, -0.18], [0.46, 0.7, -0.18], [0.4, 0.88, -0.18], [0.26, 1.02, -0.18], [0.06, 1.1, -0.18], [-0.16, 1.1, -0.18], [-0.34, 1.02, -0.18], [-0.44, 0.88, -0.18]]),
};
const shaftR = profile([[0, 0.032], [0.04, 0.022], [0.1, 0.0145], [0.2, 0.0125], [0.7, 0.0125], [0.8, 0.013]]);
const tipW = (u) => { // leaf-shaped oval
  const a = smooth(0, 0.55, u), b = u < 0.5 ? 1 : Math.sqrt(Math.max(0, 1 - ((u - 0.5) / 0.5) ** 2));
  return 0.062 * (0.15 + 0.85 * a ** 0.75) * b;
};
const tailW = (t) => (t < TIP0 ? shaftR(t) : Math.max(shaftR(t) * (1 - smooth(0.5, 0.9, (t - TIP0) / (1 - TIP0))), tipW((t - TIP0) / (1 - TIP0))));

let MOUTH = [0, 0.66, 0.17];

function build(S, def) {
  S.bone('hips', 'root', [0, 0.37, 0]);
  S.bone('spine', 'hips', [0, 0.43, 0]);
  S.bone('chest', 'spine', [0, 0.495, 0]);
  S.bone('neck', 'chest', [0, 0.565, 0]);
  S.bone('head', 'neck', [0, 0.625, 0.0]);

  // torso: narrow chest widening into a soft pear
  S.on('hips');
  S.ball([0, 0.36, 0.012], [0.098, 0.108, 0.1]);
  S.ball([0, 0.345, 0.04], [0.086, 0.094, 0.086], { k: 0.04 });
  S.ball([0, 0.3, 0.0], [0.07, 0.052, 0.076], { k: 0.03 });
  S.limb([0, 0.385, 0.01], [0, 0.525, -0.004], 0.082, 0.05, { bone: 'spine', bone2: 'chest', k: 0.05 });
  S.ball([0, 0.525, -0.002], [0.066, 0.048, 0.054], { bone: 'chest', k: 0.03 });
  S.limb([0, 0.54, -0.004], [0, 0.65, -0.004], 0.047, 0.045, { bone: 'neck', k: 0.03 });
  S.limb([0, 0.335, -0.05], [0.012, 0.327, -0.108], 0.042, 0.026, { bone: 'hips', k: 0.03 });

  // head
  S.with({ bone: 'head', group: 'head' }, () => {
    S.ball(HC, [0.168, 0.145, 0.145], { k: 0.03 });
    S.both(() => {
      S.ball([0.086, 0.708, 0.02], [0.1, 0.09, 0.108], { k: 0.06 });
      S.ball([0.1, 0.775, -0.01], [0.07, 0.06, 0.08], { k: 0.04 });
      S.limb([0.1, 0.7, 0.055], [0.04, 0.675, 0.1], 0.05, 0.046, { k: 0.045 });
    });
    // rounded muzzle
    S.ball([0, 0.66, 0.115], [0.076, 0.068, 0.076], { k: 0.035 });
    S.limb([0, 0.755, 0.105], [0, 0.69, 0.145], 0.036, 0.05, { k: 0.04 });
  });

  const C = [0, 0.722, 0.0];
  const eye = spot(S, C, aim(0.56, -0.03), 0.25);
  const mouth = spot(S, [0, 0.69, 0.04], aim(0, -0.3), 0.55);
  MOUTH = mouth.at;
  S.mouth({ at: mouth.at, n: mouth.n, none: true, inside: 0x9a2c48, tongue: 0xff8aa0 });

  S.both(() => {
    // ears
    S.bone('earL', 'head', earAt(0.3));
    S.with({ group: 'ear' }, () => {
      const o = { flat: 0.62, up: arr(EAR_N) };
      S.limb(earAt(0), earAt(0.5), 0.068, 0.043, { ...o, bone: 'head', bone2: 'earL', k: 0.02 });
      S.limb(earAt(0.5), earAt(1), 0.043, 0.013, { ...o, bone: 'earL', k: 0.01 });
      S.carve(() => S.limb(earAt(0.55, 0.036), earAt(0.85, 0.022), 0.024, 0.008, { flat: 0.6, up: arr(EAR_N) }), 0.012);
    });

    // legs
    S.bone('thighL', 'hips', HIP); S.bone('pawL', 'thighL', ANK); S.bone('toeL', 'pawL', BALL);
    S.with({ group: 'leg' }, () => {
      S.ball([0.095, 0.335, 0.02], [0.074, 0.088, 0.092], { bone: 'thighL', k: 0.014, rot: [0.35, 0, 0.18] });
      S.ball([0.1, 0.29, 0.005], [0.054, 0.056, 0.062], { bone: 'thighL', k: 0.03 });
      const o = { flat: 0.78, up: [0, 0, 1] };
      S.limb([0.1, 0.3, -0.008], ANK, 0.033, 0.029, { ...o, bone: 'thighL', bone2: 'pawL', k: 0.015 });
      S.limb(ANK, BALL, 0.029, 0.044, { ...o, bone: 'pawL', k: 0.01 });
      S.limb(BALL, [0.115, 0.062, 0.026], 0.044, 0.05, { ...o, bone: 'toeL', k: 0.01 });
      S.ball([0.116, 0.055, 0.029], [0.05, 0.053, 0.038], { bone: 'toeL', k: 0.012, rot: [-0.25, 0, 0] });
    });

    // arms
    S.bone('uarmL', 'chest', SH); S.bone('farmL', 'uarmL', EL); S.bone('handL', 'farmL', WR);
    S.shell({ group: 'limb', res: 0.0026, tris: 1700 }, () => {
      S.limb([0.02, 0.54, 0.0], SH, 0.025, 0.027, { bone: 'uarmL' });
      S.limb(SH, EL, 0.027, 0.025, { bone: 'uarmL', k: 0.01 });
      S.limb(EL, WR, 0.025, 0.0235, { bone: 'farmL', k: 0.01 });
      const d = V(WR).sub(V(EL)).normalize(), up = new THREE.Vector3(0, 0.8, -0.6); up.addScaledVector(d, -up.dot(d)).normalize();
      const sd = new THREE.Vector3().crossVectors(d, up).normalize();
      const hc = V(WR).addScaledVector(d, 0.012);
      S.ball(arr(hc), [0.028, 0.021, 0.025], { bone: 'handL', k: 0.012, dir: arr(d), up: arr(up) });
      for (const i of [-1, 0, 1]) {
        const fd = d.clone().addScaledVector(sd, i * 0.7).addScaledVector(up, -0.15).normalize();
        const a = hc.clone().addScaledVector(fd, 0.014), b = a.clone().addScaledVector(fd, i ? 0.022 : 0.026);
        S.limb(arr(a), arr(b), 0.012, 0.0075, { bone: 'handL', k: 0.006 });
      }
    });
  });
  TB.forEach((b, i) => S.bone(b, 'root', arr(SHAPES.rest[i])));

  // toe grooves
  const fa = V(BALL), fd = V(TOE).sub(fa).normalize(), fx = new THREE.Vector3(1, 0, 0); fx.addScaledVector(fd, -fx.dot(fd)).normalize();
  def.glsl = /* glsl */`{
    col = mix(uPal2[0], uPal[0], smoothstep(uMat[0].z, uMat[0].w, p.y)); gSpec = 0.; gGlow = 0.;
    if (vAux.z > .5) {
      float t = vP0.x;
      col = mix(uPal2[0], uPal[0], smoothstep(.0,.9,t)*.8);
      col = mix(col, uPal[1], smoothstep(${f(TIP0)}, 1., t)*.45);
      float pulse = .5+.5*sin(t*18.-uFace.w*14.);
      gGlow = uFx.x*(.12+.3*pulse)*smoothstep(.1,.9,t);
      col = mix(col, uGlowC, uFx.x*.35*smoothstep(.2,1.,t));
    } else {
      // paler belly
      float belly = 1.-smoothstep(.3,1.,length((p-vec3(0.,.37,.1))/vec3(.075,.12,.08)));
      col = mix(col, uPal[2], belly*.55);
      if (p.y < .13) {
        vec3 r = q-${v3(fa)}; vec2 l = vec2(dot(r,${v3(fx)}), dot(r,${v3(fd)}));
        float g = mCap(vec2(abs(l.x), l.y), vec2(.016,.07), vec2(.017,.14), .0006, .0026);
        col = mix(col, uLine, cFill(g)*.6);
        col = mix(col, uPal[1], smoothstep(.0,.1,l.y)*.35);
      }
      if (q.x > .16 && p.y > .44 && p.y < .6) col = mix(col, uPal[1], smoothstep(.16,.21,q.x)*.35);
      if (p.y > .78 && q.x > .07) {
        vec3 r = q-${v3(EAR_A)}; vec3 ef = vec3(dot(r,${v3(EAR_X)}), dot(r,${v3(EAR_D)})/${f(EAR_L)}, dot(r,${v3(EAR_N)}));
        float tri = cTri(vec2(ef.x, ef.y*${f(EAR_L)}), vec2(-.02,${f(EAR_L * 0.45)}), vec2(.02,${f(EAR_L * 0.45)}), vec2(0.,${f(EAR_L * 0.86)}))-.004;
        col = mix(col, uPal[3], (1.-smoothstep(-.012,.008,tri))*smoothstep(.0,.015,ef.z)*.6);
      }
      gGlow = uFx.x*.08;
    }
  }`;
  def.glslFace = faceCode(eye, mouth);
}

function faceCode(eye, mouth) {
  return /* glsl */`
  if (p.z > .02 && p.y > .6) {
    {
      ${decal('m', mouth, 'p')}
      if (abs(mD) < .06 && abs(m.x) < .06 && abs(m.y) < .07) {
        float op = clamp(uFace.x, 0., 1.3), ok = smoothstep(.03,.2,op), blep = uFx.z;
        float sm = 1.-uEye.y*1.8-uEye.w*1.6;
        float MW = mix(.019, .032, smoothstep(0.,.8,op)), MO = .032;
        float t = abs(m.x)/MW, tc = min(t,1.);
        float cat = .0035*(1.-sin(3.14159*pow(tc,.8)));
        float crv = .006*sm*(tc*tc-.3) + (cat-.0015)*(1.-uEye.y)*(1.-ok*.6);
        float s = m.y-crv;
        float prof = sqrt(max(1.-t*t,0.));
        float lo = -MO*op*pow(prof,.8), hi = MO*op*.12*prof;
        float slope = clamp(MO*op/MW*t/max(prof,.25),0.,3.);
        float inD = max(max((lo-s)/sqrt(1.+slope*slope), s-hi), (t-1.)*MW);
        float lineD = max(abs(s)-.0017*(1.-.6*smoothstep(.6,1.,t)), abs(m.x)-MW);
        float v = clamp((s-lo)/max(hi-lo,1e-4),0.,1.);
        vec3 inner = mix(uMouth*1.3, uMouth*.55, smoothstep(.15,1.,v));
        inner = mix(inner, uTongue, cFill(cEll(vec2(m.x, s-lo), vec2(MW*.75, max(MO*op*.55,1e-3)))));
        col = mix(col, uLine, max(cFill(lineD)*.7, cFill(inD-.0018)*ok*.95));
        float inM = cFill(inD)*ok; col = mix(col, inner, inM); gIn = inM;
        if (blep > .02) {
          vec2 b = vec2(m.x-.003, s);
          float td = max(cEll(b-vec2(0.,-.006*blep), vec2(.016,.019*blep+.002)), b.y-.001);
          col = mix(col, uLine, cFill(max(td-.0018, b.y-.0015)));
          float tk = cFill(td); col = mix(col, uTongue*(1.-.25*(1.-smoothstep(0.,.0015,abs(b.x)))*step(-.012*blep,b.y)), tk); gIn = max(gIn, tk);
        }
      }
    }
    {
      ${decal('e', eye)}
      if (abs(eD) < .07 && length(e) < .12) {
        float blink=uEye.x, angry=uEye.y, happy=uEye.z, hurt=uEye.w, wink = side > 0. ? uFx.y : 0., psy = clamp(uFx.x,0.,1.);
        happy = max(happy, wink);
        // blush
        float bl = 1.-smoothstep(0.,1.,length((e-vec2(.02,-.07))/vec2(.034,.018)));
        col = mix(col, uPal[1]*vec3(1.,.8,.85), bl*(.22+.5*uFace.y));
        vec2 er = vec2(.039,.056)*(1.+uEye2.z*.08);
        e = cRot(-.04)*e;
        // tall rounded wedge: straighter inner edge, fuller outer edge, base rising outward
        float yn = e.y/er.y;
        vec2 w = e; w.x += .004*yn;
        float shape = cEll(w, vec2(er.x*(1.-.16*yn), er.y*1.08));
        shape = mSmax(shape, -(w.x + er.x*.93), .014);
        shape = mSmax(shape, -(e.y + er.y*.86 - e.x*.22), .018);
        float ux = clamp(e.x/er.x,-1.2,1.2), bow = max(1.-ux*ux,0.), ob = 1.-blink, closeY = -er.y*.3;
        float top = mix(er.y*1.3, closeY, blink) - angry*(er.y*1.12 - er.y*.75*ux)*ob + bow*er.y*mix(.2,-.14,blink);
        float bot = mix(-er.y*1.3, closeY, blink) + bow*er.y*mix(-.2,-.14,blink) + (angry*.3+happy*.5)*er.y*ob;
        float ap = max(shape, max(e.y-top, bot-e.y));
        float shut = smoothstep(.35,.6,max(happy,hurt));
        float vis = (1.-shut)*(1.-smoothstep(.86,1.,blink));
        float inside = cFill(ap)*vis;
        vec3 ink = uLine*.4;
        // crease beside the inner corner
        vec2 cq = cRot(-1.5708)*(e-vec2(-er.x*1.22, er.y*.55)); float cr = mBow(cq, er.y*.36, .004, .0021);
        col = mix(col, uLine, cFill(cr)*.65*(1.-shut)*(1.-blink)*(1.-angry));
        // psychic halo
        col = mix(col, uIris2, (1.-smoothstep(0.,.02,shape))*psy*.5*vis); gGlow = max(gGlow, (1.-smoothstep(0.,.015,shape))*psy*.4*vis);
        vec3 ec = mix(uWhite, uWhite*vec3(.72,.74,.88), smoothstep(-.02,-.003,max(e.y-top, e.y<0.?-1.:shape))*.5);
        vec2 ip = e - vec2(er.x*.4, -er.y*.04) - vec2(uEye2.x*side, uEye2.y)*er*vec2(.2,.1);
        vec2 ir = er*vec2(.8,1.1)*(1.-uEye2.z*.1);
        float id = cEll(ip, ir), gy = ip.y/ir.y;
        vec3 ic = mix(uIris2, uIris, smoothstep(-.8,-.15,gy)); ic = mix(ic, uIris3, smoothstep(.0,.75,gy));
        ic = mix(ic, uIris3*.6, smoothstep(-.006,-.001,id)*.8);
        float pup = cFill(cEll(ip-vec2(-ir.x*.05, ir.y*.05), ir*vec2(.4,.5)*uEye2.w*(1.-uEye2.z*.3)));
        ic = mix(ic, uIris3*.5, pup*.6);
        ic = mix(ic, mix(uIris*1.3, mix(uIris2, vec3(1.), .5)*1.4, 1.-smoothstep(0.,1.,length(ip/ir))), psy*.85);
        ec = mix(ec, ic, cFill(id));
        float gl = cFill(cEll(ip-vec2(-ir.x*.12, ir.y*.5-angry*ir.y*.3), vec2(ir.x*.36, ir.y*.24)));
        gl = max(gl, cFill(length(ip-vec2(ir.x*.2,-ir.y*.48))-ir.x*.14)*.8);
        ec = mix(ec, vec3(1.), gl);
        float ow = mix(.0022, .0042, smoothstep(-er.y*.3, er.y*.8, e.y));
        float ol = cFill(max(shape-ow, max(e.y-top-.005, bot-e.y-.0022)))*vis;
        col = mix(col, ink, ol);
        col = mix(col, ec, inside); gEye = inside; gGlint = gl*inside + inside*psy*.6*cFill(id);
        float R = .036, T = .0052;
        col = mix(col, ink, cFill(mBow(e-vec2(0.,closeY), .034, -.008, T*.8))*smoothstep(.8,.95,blink)*(1.-shut));
        col = mix(col, ink, cFill(mBow(e+vec2(0.,R*.3), R, R*.65, T))*smoothstep(.35,.6,happy)*(1.-smoothstep(.35,.6,hurt)));
        col = mix(col, ink, cFill(mChevron(e, R, T))*smoothstep(.35,.6,hurt));
      }
    }
  }`;
}

function skin(sk, S) {
  const comp = sk.shells();
  sk.each((p, w, i) => {
    const s = p.x >= 0 ? 'L' : 'R', ax = Math.abs(p.x);
    if (comp[i]) {
      const a = smooth(0.095, 0.135, ax), h = smooth(0.157, 0.182, ax), c = 1 - smooth(0.035, 0.07, ax);
      return [['chest', c * 0.6], ['uarm' + s, (1 - a) * (1 - c * 0.6)], ['farm' + s, a * (1 - h)], ['hand' + s, h]];
    }
    const leg = sk.get(i, 'thigh' + s) + sk.get(i, 'paw' + s) + sk.get(i, 'toe' + s);
    const ear = sk.get(i, 'ear' + s);
    if (p.y > 0.76 && ax > 0.06) {
      const t = ((ax - EAR_A.x) * EAR_D.x + (p.y - EAR_A.y) * EAR_D.y + (p.z - EAR_A.z) * EAR_D.z) / EAR_L;
      const e = ear > 0.01 || t > 0.45 ? smooth(0.3, 0.7, t) : 0;
      return [['head', 1 - e], ['ear' + s, e]];
    }
    // torso column
    const y = p.y;
    const hd = smooth(0.585, 0.65, y + Math.max(0, p.z - 0.04) * 0.6 + Math.max(0, ax - 0.06) * 0.8 * smooth(0.58, 0.62, y));
    const nk = smooth(0.545, 0.6, y), ch = smooth(0.45, 0.53, y), sp = smooth(0.37, 0.46, y);
    const body = [['hips', 1 - sp], ['spine', sp * (1 - ch)], ['chest', ch * (1 - nk)], ['neck', nk * (1 - hd)], ['head', hd]];
    if (leg <= 0.001 && y > 0.28) return body;
    const own = smooth(0.03, 0.075, ax);
    const L = Math.max(leg * smooth(0.44, 0.34, y) * smooth(0.015, 0.06, ax), smooth(0.27, 0.22, y) * own);
    const pw = smooth(0.31, 0.21, y) * own, tw = smooth(0.17, 0.09, y);
    return [...body.map(([b, x]) => [b, x * (1 - L)]), ['thigh' + s, L * (1 - pw)], ['paw' + s, L * pw * (1 - tw)], ['toe' + s, L * pw * tw]];
  });
  sk.blur(8);
  sk.soften(4, (p, i) => (!comp[i] && p.y > 0.62 && p.y < 0.84 ? 1 : 0));
  sk.graft((p, i) => (comp[i] && Math.abs(p.x) < 0.09 ? 0.8 * (1 - smooth(0, 0.02, S.dist(p, 0))) : 0));
  sk.ao((a, p, i) => (comp[i] ? Math.max(a, 0.8) : Math.max(a, p.y > 0.63 ? 0.85 : 0.6)));
  const P = sk.geo.attributes.position;
  for (let i = 0; i < sk.n; i++) if (comp[i]) sk.line[i] = lerp(0.3, 0.8, smooth(0.05, 0.09, Math.abs(P.getX(i))));
}

function extra(G) {
  const B = SHAPES.rest, path = curve(B);
  const ts = [];
  for (let i = 0; i < 88; i++) ts.push((i / 88) * TIP0);
  for (let i = 0; i <= 30; i++) { const u = i / 30; ts.push(TIP0 + (1 - TIP0) * (u < 0.6 ? u : 0.6 + 0.4 * Math.sin(((u - 0.6) / 0.4) * Math.PI / 2))); }
  const nu = 12, rows = [];
  // frames matching Tail's transport
  const ups = tailUps(B, TUP, TFACE);
  for (const t of ts) {
    const C = path.getPoint(t), T = path.getTangent(clamp(t, 0.001, 0.999));
    const x = clamp(t * NT - 0.5, 0, NT - 1.0001), i = Math.floor(x);
    const N = ups[i].clone().lerp(ups[i + 1], x - i); N.addScaledVector(T, -N.dot(T)).normalize();
    const X = new THREE.Vector3().crossVectors(T, N);
    const w = t >= 1 ? 0 : tailW(t), k = smooth(TIP0, TIP0 + 0.1, t), th = lerp(w, Math.max(w * 0.6, Math.min(w, 0.012)), k);
    const row = []; for (let j = 0; j < nu; j++) { const a = (j / nu) * TAU; row.push(C.clone().addScaledVector(X, Math.cos(a) * w).addScaledVector(N, Math.sin(a) * th)); }
    rows.push(row);
  }
  G.rings(rows, (i, j) => { const t = ts[j]; return { w: chainW(TB, t, 'hips', 0.03), ao: lerp(0.7, 1, smooth(0.02, 0.12, t)), tag: 1, line: lerp(0.55, 0.9, smooth(TIP0, TIP0 + 0.1, t)), d: [t] }; });
}

// ---------- animation ----------
// up/fw: raise and swing arms forward. bend: elbows. clasp: paws together at the chest.
// fz: swing a leg forward. fy: fold the foot back. fx: splay. kick: paddle. tuck: curl up.
// tLift: raise the tail. tCurl: wind it around the body. lash, toy: other tail shapes.
// psy: psychic glow, and above 1 rings from the paws. spark: sparkles. bubble: psychic bubble.
const K = channels(['tuck', 'psy', 'spark', 'bubble', 'wink', 'blep', 'lash', 'toy', 'kick', 'clasp']);
const { clip, gen, get } = K;

const ball = { tuck: 1, clasp: 1, tCurl: 1, ear: -0.6, sq: 0.06 };
const wind = { z: -0.1, y: 0.05, tilt: -0.3, twist: -0.7, hyaw: 0.55, lean: -0.1, upR: 0.9, fwR: -0.5, upL: 0.4, fwL: 0.9, bend: 0.5, fzL: 0.5, fzR: -0.3, fyR: 0.6, angry: 0.9, mouth: 0.3, ear: -0.5, tLift: 0.6, spark: 0.4 };
const strike = { z: 0.16, y: -0.02, tilt: 0.35, twist: 0.6, hyaw: -0.5, hp: -0.3, lean: 0.2, sq: -0.06, upR: 0.75, fwR: 1.35, upL: 0.5, fwL: -0.7, bend: 0.1, fzL: -0.4, fzR: 0.7, fyL: 0.5, angry: 1, mouth: 1, ear: -0.6, lash: 1, spark: 0.8 };
const follow = { ...strike, z: 0.12, twist: 0.85, hyaw: -0.7, upR: 0.35, fwR: 1.6, mouth: 0.6, tilt: 0.28 };
const gather = { y: 0.05, z: -0.05, tilt: -0.15, lean: 0.15, hp: 0.2, clasp: 1, tuck: 0.45, blink: 1, psy: 0.6, glow: 0.25, spark: 0.8, tCurl: 0.4, ear: -0.3 };
const cast = { y: 0.07, z: 0.06, tilt: 0.12, lean: 0.12, hp: -0.22, up: 0.6, fw: 1.3, bend: 0.0, fz: -0.35, fy: 0.4, fx: 0.2, angry: 0.55, wide: 0.6, mouth: 0.7, psy: 2, glow: 0.45, spark: 1, shake: 0.3, tLift: 1, ear: 0.6 };
const castHold = { ...cast, z: 0.03, tilt: 0.06, shake: 0.15, psy: 1.8, mouth: 0.5 };
const ouch = { z: -0.12, y: 0.03, tilt: -0.3, roll: 0.18, lean: -0.2, hp: 0.05, hr: 0.25, sq: 0.1, up: 0.9, fw: 0.3, bend: 0.4, fzL: 0.8, fzR: 0.4, fx: 0.3, hurt: 1, mouth: 0.8, ear: -1, tLift: 0.3 };
const joy = { happy: 1, mouth: 0.9, blush: 1, wag: 1.5, spark: 0.8, kick: 1 };
const ko = { down: 1, tilt: -1.5, roll: 0.12, spin: 0.5, z: 0.1, hp: 0.12, hr: 0.3, hyaw: 0.35, upL: 0.7, upR: 0.3, fw: -0.15, bend: 0.3, fx: 0.35, fzL: 0.15, fzR: -0.05, fyR: 0.3, blink: 1, mouth: 0.35, ear: -1 };
const guard = { ...ball, y: 0.02, z: -0.04, tilt: 0.15, angry: 0.7, blink: 0.35, bubble: 1, psy: 0.3, glow: 0.2 };
const focus = { y: 0.0, tuck: 0.6, clasp: 1, hp: 0.2, blink: 1, psy: 0.5, glow: 0.2, spark: 0.7, shake: 0.25, tCurl: 0.6, ear: -0.3 };
const surge = { y: 0.04, tilt: -0.12, lean: -0.25, hp: -0.2, up: 0.95, fw: 0.2, bend: 0.2, fz: -0.2, fx: 0.3, angry: 0.6, wide: 0.8, mouth: 0.8, psy: 1, glow: 0.5, spark: 1, shake: 0.5, tLift: 1, ear: 0.8 };
const pose = { y: 0.04, roll: 0.16, hr: 0.28, twist: 0.25, hyaw: -0.2, upL: 1.05, fwL: 0.5, upR: 0.2, fwR: 0.8, bend: 0.5, fzL: 0.6, fyL: 0.7, fzR: -0.2, mouth: 0.9, blush: 0.7, wink: 1, spark: 1, wag: 1.2, ear: 0.6, tLift: 0.3 };
const lounge = { y: 0.05, tilt: -0.3, roll: -0.15, spin: 0.2, hp: 0.32, hyaw: -0.2, hr: -0.2, upL: 0.9, fwL: 0.3, upR: 0.4, fwR: 0.2, bend: 0.5, fzL: 0.7, fzR: 0.2, fyR: 0.6, kick: 0.6, wink: 1, blep: 1, blush: 0.8, wag: 1.5, ear: 0.4 };

const clips = {
  // curled inside a bubble, burst out into a backward loop, then strike a winking pose
  intro: gen(1.6, 64, (k) => {
    const u = clamp((k - 0.14) / 0.46), a = u * u * (3 - 2 * u) * 0.75 + u * 0.25;
    const ang = a * TAU, R = 0.14 * Math.sin(Math.PI * u) ** 0.5;
    const open = smooth(0.1, 0.2, k), curl = smooth(0.2, 0.32, k) * (1 - smooth(0.48, 0.6, k));
    let p = blendPose({ ...ball, y: -0.08, blink: 1, bubble: 1, spark: 0.6, psy: 0.3 }, { y: 0.02, tilt: -0.2, up: 1.1, fw: 0.2, happy: 1, mouth: 1, spark: 1, psy: 0.4, glow: 0.3, tLift: 0.6, fz: -0.3, ear: 0.5, sq: -0.08 }, open);
    p = blendPose(p, { tuck: 0.85, clasp: 0.8, happy: 1, mouth: 0.8, spark: 1, tCurl: 0.6, ear: -0.4 }, curl);
    p.y = (p.y || 0) + R * (1 - Math.cos(ang)) * 0.8;
    p.z = (p.z || 0) - R * Math.sin(ang) * 0.6;
    p.x = -R * Math.sin(ang) * 0.8;
    p.roll = 0.2 * Math.sin(Math.PI * u);
    p.spin = 0.9 * Math.sin(Math.PI * clamp((k - 0.08) / 0.58));
    p = blendPose(p, pose, smooth(0.56, 0.7, k));
    const bob = Math.sin((k - 0.7) * 30) * smooth(0.7, 0.75, k);
    p.upL = (p.upL || 0) + bob * 0.15; p.y += bob * 0.01;
    return p;
  }, { turns: [['x', 0.14, 0.6, -1]] }),
  attack: clip(0.8, [[0, {}], [0.3, wind, 'out'], [0.46, strike, 'snap'], [0.68, follow, 'out'], [1, {}]]),
  shoot: clip(1.1, [[0, {}], [0.28, gather, 'out'], [0.4, cast, 'snap'], [0.8, castHold], [1, {}]]),
  charge: clip(1.1, [[0, {}], [0.25, focus, 'out'], [0.6, { ...focus, y: 0.02, psy: 0.8, glow: 0.35, shake: 0.6, spark: 1 }], [0.74, surge, 'back'], [0.9, surge], [1, {}]]),
  hit: clip(0.65, [[0, { ...ouch, z: -0.04, tilt: -0.2, sq: 0.16 }], [0.2, ouch, 'snap'], [0.5, { z: -0.06, tilt: 0.15, roll: -0.12, hr: -0.15, hp: 0.15, hurt: 1, mouth: 0.4, clasp: 0.7, tuck: 0.4, ear: -0.7 }], [0.75, { z: -0.02, angry: 0.7, ear: 0.2 }], [1, {}]], { scaled: true }),
  faint: clip(1.3, [
    [0, ouch],
    [0.15, { ...ouch, z: -0.08, tilt: -0.3 }, 'out'],
    [0.32, { y: 0.02, roll: -0.35, tilt: -0.1, hr: -0.3, hp: 0.2, blink: 0.6, mouth: 0.4, up: -0.3, ear: -0.8, down: 0.15 }],
    [0.48, { y: 0, roll: 0.3, tilt: -0.4, hr: 0.3, hp: 0.25, blink: 1, mouth: 0.4, up: 0.2, ear: -1, down: 0.4 }],
    [0.78, { ...ko, sq: 0.1 }, 'in'],
    [0.88, { ...ko, y: 0.05, tilt: -1.38, upL: 0.9, upR: 0.5 }, 'out'],
    [1, ko, 'in'],
  ], { hold: true }),
  guard: clip(1.0, [[0, {}], [0.08, { wide: 0.8, ear: 0.6, y: 0.03 }], [0.24, { ...guard, bubble: 1.08, glow: 0.35 }, 'back'], [0.78, guard], [1, {}]]),
  // a twirl upward, then bobbing side to side
  happy: gen(1.6, 48, (k) => {
    const e = envelope(k, 0.12, 0.85), tw = Math.sin(Math.PI * clamp((k - 0.05) / 0.5));
    const s = Math.sin((k - 0.5) * TAU * 3) * smooth(0.5, 0.6, k);
    return { ...mixPose({ ...joy, up: 1.0, fw: 0.3, bend: 0.3, ear: 0.5, hp: -0.15, tLift: 0.4 }, e),
      y: (0.04 + 0.12 * tw + Math.abs(s) * 0.03) * e, roll: s * 0.22 * e, hr: s * 0.25 * e, x: -s * 0.04 * e,
      upL: (1.0 + s * 0.3) * e, upR: (1.0 - s * 0.3) * e, tCurl: 0.4 * tw, fzL: 0.4 * e, fyL: 0.6 * e };
  }, { turns: [['y', 0.08, 0.55, 1]] }),
  // lounge back in midair, wink and stick out the tongue
  taunt: clip(1.4, [
    [0, {}], [0.1, { y: -0.03, tuck: 0.3, clasp: 0.6, wide: 0.5 }],
    [0.26, lounge, 'back'],
    [0.4, { ...lounge, roll: -0.25, hr: -0.3, upL: 1.15, y: 0.07 }],
    [0.54, { ...lounge, roll: -0.08, hr: -0.12, upL: 0.8 }],
    [0.68, { ...lounge, roll: -0.25, hr: -0.3, upL: 1.15, y: 0.07 }],
    [0.84, { ...lounge, roll: -0.12 }],
    [1, {}],
  ]),
};
const fast = {
  attack: clip(0.6, [[0, wind], [0.25, strike, 'snap'], [0.6, follow, 'out'], [1, {}]]),
  shoot: clip(0.85, [[0, { ...gather, y: 0.05 }], [0.15, cast, 'snap'], [0.75, castHold], [1, {}]]),
};

const fidgets = [
  // lazy backflip
  gen(2.6, 52, (k) => {
    const u = clamp((k - 0.15) / 0.65), a = (u * u * (3 - 2 * u) * 0.75 + u * 0.25) * TAU, e = envelope(k, 0.2, 0.8), m = Math.sin(Math.PI * u);
    return { ...mixPose({ tuck: 0.7, clasp: 0.7, happy: 1, mouth: 0.7, blush: 0.6, spark: 0.7, tCurl: 0.5 }, e), y: 0.1 * (1 - Math.cos(a)) * 0.8 + 0.03 * m, z: -0.12 * Math.sin(a) * m };
  }, { turns: [['x', 0.15, 0.8, -1]] }),
  // bat at the tail tip
  gen(3.2, 64, (k) => {
    const e = envelope(k, 0.2, 0.8), s = Math.sin(k * TAU * 5), on = envelope((k - 0.2) / 0.6, 0.15, 0.85);
    return { ...mixPose({ toy: 1, hyaw: 0.15, hp: 0.25, twist: 0.1, lean: 0.1, tilt: 0.05, wide: 0.6, mouth: 0.5, ear: 0.6, wag: 0.6, up: 0.6, fw: 1.25, bend: 0.2 }, e),
      upL: (0.6 + 0.35 * s * on) * e, upR: (0.6 - 0.35 * s * on) * e, hr: 0.15 * s * on, kick: 0.6 * e, happy: smooth(0.62, 0.68, k) * e };
  }),
  // drift onto its back and paddle
  gen(4.0, 60, (k) => {
    const e = envelope(k, 0.25, 0.75), s = Math.sin(k * TAU * 2);
    return { ...mixPose({ tilt: -1.15, hp: 0.45, y: 0.06, up: 0.6, fw: 0.3, bend: 0.5, kick: 1, fz: 0.4, happy: 1, mouth: 0.4, blush: 0.6, tLift: -0.6 }, e), roll: s * 0.2 * e, spin: s * 0.3 * e };
  }),
  // curious peek to either side
  clip(2.8, [[0, {}], [0.15, { hr: 0.35, hyaw: 0.5, roll: 0.15, x: -0.06, wide: 0.7, clasp: 0.8, ear: 0.8 }, 'back'], [0.4, { hr: 0.32, hyaw: 0.5, roll: 0.15, x: -0.06, clasp: 0.8, ear: 0.5 }],
    [0.55, { hr: -0.35, hyaw: -0.5, roll: -0.15, x: 0.06, mouth: 0.6, clasp: 0.8, ear: 0.8, tilt: 0.1 }, 'back'], [0.82, { hr: -0.32, hyaw: -0.5, roll: -0.15, x: 0.06, mouth: 0.5, clasp: 0.8, ear: 0.5, tilt: 0.1, wink: 1 }], [1, {}]]),
  // float inside a bubble, then pop it
  gen(3.6, 72, (k) => {
    const e = envelope(k, 0.15, 0.88), b = smooth(0.08, 0.25, k) * (1 - smooth(0.72, 0.76, k)), pop = smooth(0.72, 0.78, k) * (1 - smooth(0.88, 1, k));
    const inside = { tuck: 0.7, clasp: 0.8, happy: 1, mouth: 0.4, blush: 0.8, tCurl: 0.9, y: 0.08, tilt: -0.3 + Math.sin(k * 9) * 0.2, roll: Math.sin(k * 7) * 0.3 };
    const out = { up: 1.1, fw: 0.3, happy: 1, mouth: 1, blush: 1, spark: 1, y: 0.06, fx: 0.3, ear: 0.7, kick: 1 };
    return { ...mixPose(blendPose(inside, out, smooth(0.72, 0.8, k)), Math.max(e, pop)), bubble: b };
  }),
];

// ---------- rig ----------
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const dirOf = (out, el, az, sg) => out.set(Math.cos(el) * Math.cos(az) * sg, Math.sin(el), Math.cos(el) * Math.sin(az));

function rig(ctx) {
  const { B, o, u, pivot } = ctx, g = (n) => get(o, n);
  const sides = [['L', 1], ['R', -1]].map(([s, sg]) => {
    const up = B['uarm' + s], lo = B['farm' + s], hand = B['hand' + s];
    return { s, sg, up, lo, hand, ph: sg > 0 ? 0 : 2.4,
      d0: lo.userData.bind.clone().sub(up.userData.bind).normalize(), d1: hand.userData.bind.clone().sub(lo.userData.bind).normalize(),
      th: B['thigh' + s], paw: B['paw' + s], toe: B['toe' + s], ear: B['ear' + s],
      lag: new Spring(sg > 0 ? 70 : 60, 7, 0.8), ep: new Spring(150, 9, 0.6), er: new Spring(130, 9, 0.6) };
  });
  const tail = new Tail(ctx, TB.map((n) => B[n]), SHAPES.rest, TUP, { stiff: [200, 30], drag: 0.55, follow: 0.4, radius: (t) => tailW(t) * 0.7 + 0.006, face: TFACE, bend: (t) => lerp(0.8, 0.45, smooth(0.7, TIP0, t)) });
  const col = (bone, at, r) => ({ bone: B[bone], at: V(at).sub(B[bone].userData.bind), c: new THREE.Vector3(), r });
  tail.colliders = [col('head', HC, 0.17), col('chest', [0, 0.52, 0], 0.1), col('hips', [0, 0.36, 0.01], 0.15), col('pawL', [0.11, 0.16, 0.01], 0.065), col('pawR', [-0.11, 0.16, 0.01], 0.065)];
  const fx = ctx.shiny ? makeFx([0.45, 0.95, 1.6], [0.8, 0.75, 1.7]) : makeFx([1.6, 0.6, 1.15], [1.05, 0.7, 1.7]);
  pivot.parent.add(fx.mesh);

  const turns = new Turns(), flick = new Twitch([2.5, 6], 0.4);
  const M = new THREE.Matrix4(), inv = new THREE.Matrix4().makeTranslation(-B.hips.userData.bind.x, -B.hips.userData.bind.y, -B.hips.userData.bind.z);
  const d0 = new THREE.Vector3(), d1 = new THREE.Vector3(), tmp = new THREE.Vector3(), ctr = new THREE.Vector3(), prev = new THREE.Vector3(), vel = new THREE.Vector3();
  const q = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ');
  const wPrev = new THREE.Vector3(), wNow = new THREE.Vector3(), drift = new THREE.Vector3(), wq = new THREE.Quaternion();
  const lagZ = new Spring(60, 7, 0.8), lagX = new Spring(60, 7, 0.8);
  let act = 0, fly = 0, ph = Math.random() * 6, kickPh = 0, psy = 0, spark = 0, bub = 0, cst = 0, fresh = true, wInit = false, lastId = -1, spinK = 0, lash = 0;

  return {
    pose(c) {
      const { t, dt, bat } = c;
      if (c.playId !== lastId) { if (c.clip === 'intro') { fresh = true; tail.fresh = true; } lastId = c.playId; }
      act = damp(act, c.clip && c.clip !== 'fidget' ? 1 : 0, 12, dt);
      fly = damp(fly, c.mv * (1 - act * 0.8), 4, dt);
      const mv = fly, dn = clamp(o.down), live = 1 - dn;
      const tuck = clamp(g('tuck')), clasp = clamp(g('clasp')), kick = clamp(g('kick'), 0, 1.5);

      // drifting hover
      const calm = live * (1 - act * 0.6) * (1 - bat * 0.4);
      const bobY = (Math.sin(t * 1.9) * 0.035 + Math.sin(t * 3.1 + 1) * 0.008) * live;
      const dx = Math.sin(t * 0.83) * 0.035 * calm, dz = Math.sin(t * 0.61 + 2) * 0.025 * calm;
      const sh = o.shake * 0.005;
      const T = turns.step(c, dt);
      const swim = Math.sin(t * 4.2) * mv;
      const tilt = o.tilt + 0.12 * live + Math.sin(t * 1.9 + 0.8) * 0.04 * live + mv * 0.85;
      const roll = o.roll + Math.cos(t * 0.83) * 0.07 * calm + swim * 0.1;
      const yaw = o.spin + Math.sin(t * 0.47) * 0.12 * calm * (1 - bat);
      const sq = clamp(o.sq, -0.2, 0.25) * 0.6;
      pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      pivot.quaternion.setFromEuler(eul.set(tilt, yaw, roll, 'YXZ'));
      if (T.y) pivot.quaternion.premultiply(q.setFromAxisAngle(AY, T.y));
      if (T.x) pivot.quaternion.multiply(q.setFromAxisAngle(AX, T.x));
      if (T.z) pivot.quaternion.multiply(q.setFromAxisAngle(AZ, T.z));
      ctr.set(o.x + dx + Math.sin(t * 71) * sh, HOVER * live + CY + o.y + bobY + Math.sin(t * 5) * 0.012 * mv + Math.sin(t * 83) * sh * 0.5 - dn * 0.3, o.z + dz);
      tmp.set(0, CY, 0).multiply(pivot.scale).applyQuaternion(pivot.quaternion);
      pivot.position.subVectors(ctr, tmp);

      if (fresh) { prev.copy(ctr); vel.set(0, 0, 0); fresh = false; }
      if (dt > 0) { vel.lerp(tmp.subVectors(ctr, prev).divideScalar(dt).clampLength(0, 3), 1 - Math.exp(-20 * dt)); prev.copy(ctr); }
      lagZ.v -= vel.z * dt * 9; lagX.v -= vel.x * dt * 9;
      const lz = lagZ.step(0, dt) * live, lx = lagX.step(0, dt) * live;

      // spine (hx/hy/hz carry other channels)
      B.hips.position.copy(B.hips.userData.rest);
      const br = Math.sin(t * 2.2) * 0.025 * live;
      const lean = clamp(o.lean - 0.3 * c.mv * (1 - act), -0.6, 0.6) + tuck * 0.6 - mv * 0.15;
      const twist = clamp(o.twist, -1.1, 1.1), side = clamp(o.side, -0.5, 0.5) + swim * 0.08;
      B.hips.rotation.set(-tuck * 0.45 + lean * 0.15, twist * 0.25, side * 0.3);
      B.spine.rotation.set(lean * 0.45 + br, twist * 0.4, side * 0.35);
      B.chest.rotation.set(lean * 0.4, twist * 0.35, side * 0.35);
      const hp = clamp(o.hp - mv * 0.75 - 0.1 * live + tuck * 0.1, -0.9, 0.7), hy = clamp(o.hyaw, -1, 1), hr = clamp(o.hr, -0.5, 0.5) - roll * 0.4 * live * (1 - act);
      B.neck.rotation.set(hp * 0.4, hy * 0.4, hr * 0.4);
      B.head.rotation.set(hp * 0.6 + Math.sin(t * 1.9 - 0.6) * 0.03 * live, hy * 0.6, hr * 0.6);

      kickPh += dt * (2 + kick * 7 + mv * 5);
      const fl = flick.step(dt) * (1 - act) * live;
      for (const S of sides) {
        const { sg } = S, idle = Math.sin(t * 1.9 - 0.9 + S.ph * 0.4) * live;
        S.lag.v += (vel.y - vel.z * 0.5) * dt * 10;
        const lg = S.lag.step(0, dt) * live;

        // arms
        const up = clamp(o['up' + S.s], -0.8, 1.5), fw = clamp(o['fw' + S.s], -1, 1.8), bend = clamp(o.bend, -0.3, 1.2);
        let el = -0.38 + up * 0.9 + idle * 0.08 - lg * 0.5 + Math.max(0, fw - 0.6) * 0.25 * (1 - clamp(up));
        let az = 0.35 + fw * 0.85;
        el = lerp(el, -0.75, mv); az = lerp(az, -0.55, mv);
        el = lerp(el, -0.25, clasp); az = lerp(az, 1.25, clasp);
        el = clamp(el, -1.25, 0.62 + clamp(fw - 0.8) * 0.1);
        az = clamp(az, -0.8, 1.75);
        const bd = lerp(0.25 + bend * 0.8, 0.75, clasp);
        dirOf(d0, el - bd * 0.25, az - bd * 0.3, sg);
        dirOf(d1, el + bd * 0.45, az + bd * 0.55, sg);
        q1.setFromUnitVectors(S.d0, d0); S.up.quaternion.copy(q1);
        S.up.position.z += 0.015 * smooth(0.8, 1.6, az); S.up.position.x -= sg * 0.006 * smooth(0.8, 1.6, az);
        q2.setFromUnitVectors(S.d1, d1);
        S.lo.quaternion.copy(q.copy(q1).invert()).multiply(q2);
        S.hand.rotation.set(0, -sg * (0.15 * bd + idle * 0.1), sg * (clamp(g('psy') - 1) * 0.5 - 0.1));

        // legs
        const rest = (sg > 0 ? 0.4 : -0.15) * live * (1 - tuck), restB = (sg > 0 ? 0.6 : 0.2) * live * (1 - tuck);
        const pad = Math.sin(kickPh + (sg > 0 ? 0 : Math.PI)) * (0.08 + kick * 0.4 + mv * 0.2) * live;
        const sw = clamp(o['fz' + S.s] + rest * (1 - mv) + pad + tuck * 1.5 - mv * 0.25 + lz * 0.5, -0.7, 1.7);
        const fold = clamp(o['fy' + S.s] + restB * (1 - mv) + tuck * 1.0 + Math.max(0, -pad) * 0.6 + lg * 0.4, -0.6, 1.4);
        const splay = clamp(o.fx, -0.1, 0.6) + 0.1 + tuck * 0.05;
        const th = clamp(sw, -0.5, 1.5) * 0.55;
        S.th.rotation.set(-th, 0, sg * splay * 0.5 + lx * 0.15);
        S.paw.rotation.set(-(sw - th) + fold * 0.8, 0, sg * splay * 0.5);
        S.toe.rotation.set(fold * 0.25 + Math.sin(kickPh - 1 + (sg > 0 ? 0 : Math.PI)) * 0.12 * live + idle * 0.05, 0, 0);

        // ears
        S.ep.v += (vel.y - vel.z) * dt * 8; S.er.v += vel.x * dt * 7;
        const ep = S.ep.step(0, dt), er = S.er.step(0, dt);
        const perk = clamp(o.ear, -1.2, 1), back = Math.max(0, -perk) + mv * 0.5, one = flick.side === sg ? fl : 0;
        S.ear.rotation.set(-back * 0.35 + Math.max(0, perk) * 0.1 - ep * 0.4, 0, sg * (Math.max(0, perk) * 0.15 - back * 0.3 - one * 0.35 + Math.sin(t * 2 + sg) * 0.02) + er * 0.4);
      }

      // keep the body above the floor
      const lo = lowest(ctx), settle = smooth(0.3, 1, dn);
      const rise = lo < 0.002 ? 0.002 - lo : settle > 0 ? -Math.max(0, lo - 0.002 - Math.max(0, o.y)) * settle : 0;
      pivot.position.y += rise;

      // tail
      const obj = pivot.parent.parent;
      drift.set(0, 0, 0);
      if (dt > 0) {
        obj.getWorldPosition(wNow);
        if (wInit) {
          drift.subVectors(wPrev, wNow);
          const sc = obj.getWorldScale(tmp).x || 1;
          if (drift.lengthSq() > 4 || sc < 0.05) drift.set(0, 0, 0);
          else drift.applyQuaternion(obj.getWorldQuaternion(wq).invert()).divideScalar(sc).clampLength(0, 6 * dt);
        }
        wPrev.copy(wNow); wInit = true;
      }
      // the tail follows the body but only part of the hips' own rotation
      bodyMat(ctx, B.hips, M);
      q.identity().slerp(B.hips.quaternion, 0.4);
      M.compose(tmp.setFromMatrixPosition(M), q2.copy(pivot.quaternion).multiply(q), pivot.scale).multiply(inv);
      for (const C of tail.colliders) C.c.copy(C.at).applyMatrix4(C.bone.userData.pm).y += rise;
      ph += dt * (1.6 + clamp(o.wag, 0, 2) * 3.5 + mv * 4) * (0.2 + 0.8 * live);
      const lift = clamp(o.tLift, -1, 1);
      tail.set(SHAPES.rest);
      tail.mix(SHAPES.high, clamp(lift));
      tail.mix(SHAPES.low, clamp(-lift));
      tail.mix(SHAPES.coil, clamp(o.tCurl));
      tail.mix(SHAPES.play, clamp(g('toy')), 0.5);
      // the long tail whips round at a limited pace
      lash = dt > 0 ? lash + clamp(clamp(g('lash')) - lash, -4.5 * dt, 4.5 * dt) : clamp(g('lash'));
      tail.mix(SHAPES.lash, lash, 0.25);
      tail.mix(SHAPES.trail, clamp(mv));
      tail.mix(SHAPES.slack, dn, 0.5);
      tail.wave(ph, (0.13 + 0.1 * clamp(o.wag, 0, 2) + 0.1 * mv) * live * (1 - clamp(o.tCurl) * 0.7) * (1 - 0.7 * Math.sin(Math.PI * clamp(mv))));
      spinK = damp(spinK, c.cur?.turns ? 1 : 0, 8, dt);
      tmp.copy(drift).multiplyScalar(0.3);
      tail.step(M, dt, { carry: lerp(0.45, 0.85, spinK), drift: tmp, floor: 0.004, settle: smooth(0.5, 1, dn), gain: 1 + lash * 1.5 + spinK });

      // effects
      psy = damp(psy, clamp(g('psy')) * live, 14, dt);
      cst = damp(cst, clamp(g('psy') - 1) * live, 16, dt);
      spark = damp(spark, clamp(0.22 + g('spark') * 0.8 + mv * 0.15) * live, 6, dt);
      bub = damp(bub, Math.max(0, g('bubble')) * live, g('bubble') > bub ? 14 : 22, dt);
      if (dt === 0) { psy = clamp(g('psy')); spark = clamp(0.22 + g('spark') * 0.8); bub = Math.max(0, g('bubble')); }
      fx.emit(tail.P[NT], dt, clamp((spark - 0.4) * 1.6 + mv * 0.5) * live, drift);
      const F = fx.u;
      F.uA.value.set(t, spark, psy, bub);
      ctr.set(0, CY, 0).applyMatrix4(pivot.matrix.compose(pivot.position, pivot.quaternion, pivot.scale));
      F.uB.value.set(ctr.x, ctr.y, ctr.z, (0.35 + psy * 0.9 + (spark - 0.22) * 0.3) * live);
      tmp.set(0, 0.54 - B.chest.userData.bind.y, 0.22).applyMatrix4(B.chest.userData.pm).y += rise;
      F.uC.value.set(tmp.x, tmp.y, tmp.z, cst);
      F.uF.value.set(0, 0, 1).applyQuaternion(pivot.quaternion);
      u.uFx.value.set(psy, clamp(g('wink')), clamp(g('blep')), 0);
    },
    flash: (col, v) => fx.flash(col, v),
    dispose: () => fx.dispose(),
  };
}

const def = {
  id: 'mew', size: 1, height: 0.9, hover: HOVER, radius: 0.42, center: 0.46, zoff: 0,
  mouthBone: 'head',
  res: 0.004, tris: 15000, blend: 0.04, skinSoft: 0.02, aoReach: 0.1, faceGroups: ['head'],
  base: { c: 0xffd3e0, c2: 0xf8bcd0, lo: 0.05, hi: 0.8 },
  colors: { blush: 0xf59ab8, pale: 0xffe8ef, ear: 0xe89ab4 },
  shiny: { base: { c: 0xb4e6fa, c2: 0x96d4f2 }, blush: 0x7cc4ee, pale: 0xd8f3ff, ear: 0x6fb4e0 },
  look: { iris: [0x2a86e8, 0x62c0ff, 0x1c3c8c], line: 0x6a3048, ao: 0xdca8c4, glow: 0xff8ad8, shade: 0xffe4f0, outline: 0x9a5470 },
  lookShiny: { iris: [0x2a62d8, 0x58b0ff, 0x14206a], line: 0x24406a, ao: 0xa0b8e0, glow: 0x80d0ff, shade: 0xe0eeff, outline: 0x3e6a9a },
  shade: { rim: 0.5, soft: 0.24, ramp: -0.1, spec: 0.02 },
  noProbe: (n) => n.startsWith('tl'),
  build, skin, extra, rig,
  anim: {
    plan: 'float', fall: 'none', bob: 0, energy: 0.4,
    battle: K.battle({ tilt: 0.08, lean: 0.08, hp: -0.12, up: 0.35, fw: 0.5, bend: 0.5, fzL: 0.15, fzR: -0.15, angry: 0.3, tLift: 0.25, wag: 0.4, ear: 0.3, kick: 0.25 }),
    windup: K.windup({ ...gather, blink: 0.5, y: 0.02 }),
    strike: K.strike({ ...cast, psy: 1.5, shake: 0.1, mouth: 0.8 }),
    clips, fast, fidgets,
  },
};
Object.defineProperty(def, 'mouthAt', { get: () => MOUTH });
export default mon(def);
