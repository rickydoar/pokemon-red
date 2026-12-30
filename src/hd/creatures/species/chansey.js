// Chansey: a gentle, egg-shaped nurse that cradles, shields and offers its precious egg.
import * as THREE from 'three';
import { mon, TAU, V, arr, sat, env, curve, profile, capEnd, chainSkin, boneChain, decal, eyeRig, mouthRig, channels, scalePose, Spring, Motion, stride, euler, Limb, place, makeFx, clamp, damp, lerp, smooth } from '../families/chansey.js';

// ---------- body shape ----------
const Y0 = 0.045, Y1 = 1.0, CY = (Y0 + Y1) / 2, HY = (Y1 - Y0) / 2, RX = 0.435, ZK = 0.9;
/** Horizontal radius of the body at height y. */
function bodyR(y) {
  const s = clamp((y - CY) / HY, -1, 1);
  // fuller, slightly flattened base and a narrower crown
  const e = s < 0 ? 2.3 : 2.1;
  const base = Math.pow(Math.max(0, 1 - Math.abs(s) ** e), 1 / e);
  return RX * base * (1 - 0.11 * s);
}
const bodyZ = (x, y) => { const r = bodyR(y); return Math.sqrt(Math.max(0, r * r - x * x)) * ZK; };
const onBody = (az, y, off = 0) => { const r = bodyR(y) + off; return V(Math.sin(az) * r, y, Math.cos(az) * r * ZK); };
function bodyN(p) {
  const e = 0.004, r = Math.max(bodyR(p.y), 1e-3), dr = (bodyR(p.y + e) - bodyR(p.y - e)) / (2 * e);
  const hx = p.x / r, hz = p.z / (r * ZK), l = Math.hypot(hx, hz) || 1;
  return V(hx / l, -dr, hz / l / ZK).normalize();
}
const front = (x, y, off = 0) => { const p = V(x, y, bodyZ(x, y)); return off ? p.addScaledVector(bodyN(p), off) : p; };
const headW = (y) => smooth(0.5, 0.78, y);
const bodySkin = (p) => { const w = headW(p.y); return [['hips', 1 - w], ['head', w]]; };

// ---------- egg and pouch ----------
const ER = 0.158, EH = 0.178;
const EC = V(0, 0.37, bodyZ(0, 0.37) - 0.045);
const eggR = (s) => ER * Math.sqrt(Math.max(0, 1 - s * s)) * (1 - 0.13 * s);

// ---------- arms ----------
const SH = front(0.235, 0.585, -0.05);
const GRIP = V(0.112, 0.122, 0.075); // hand target relative to the egg centre
const TIP = EC.clone().add(GRIP);
const EL = SH.clone().lerp(TIP, 0.5).add(V(0.008, 0.0, 0.022));
const SH_AZ = Math.atan2(SH.x, SH.z / ZK);
const ARM_LEN = SH.distanceTo(EL) + EL.distanceTo(TIP);

// ---------- tufts ----------
const TUFTS = [
  // root azimuth and height, reach, sag, lift at the tip, sweep back, half width
  { az: 1.62, y: 0.8, len: 0.27, drop: 0.075, lift: 0.05, back: 0.07, w: 0.05 },
  { az: 1.5, y: 0.765, len: 0.31, drop: 0.13, lift: 0.04, back: 0.04, w: 0.054 },
  { az: 1.38, y: 0.73, len: 0.28, drop: 0.175, lift: 0.03, back: 0.01, w: 0.052 },
].map((T) => {
  const out = V(Math.sin(T.az), 0, Math.cos(T.az) * 0.7).normalize();
  const root = onBody(T.az, T.y, -0.1);
  const at = (d, dy, b = 0) => root.clone().addScaledVector(out, d).add(V(0, dy, -b));
  const L = T.len + 0.1;
  const c = curve([at(0, 0.06), at(0.11, -0.01, T.back * 0.2), at(L * 0.58, -T.drop * 0.85, T.back * 0.6), at(L * 0.83, -T.drop, T.back * 0.9), at(L, -T.drop + T.lift, T.back)]);
  return { ...T, c };
});

const TAIL = curve([[0, 0.25, -0.25], [0, 0.215, -0.39], [0, 0.225, -0.49], [0, 0.275, -0.57]]);
const FOOT = V(0.2, 0.1, 0.05);

const EYE = front(0.098, 0.815), MOUTH = front(0, 0.748), CHEEK = front(0.165, 0.755);
let tuftRig, tailRig;

function build(S, def) {
  S.bone('hips', 'root', [0, 0.32, 0]);
  S.bone('head', 'hips', [0, 0.66, 0.02]);
  S.bone('pouch', 'hips', arr(EC));
  S.bone('egg', 'hips', arr(EC));
  tuftRig = TUFTS.map((T, i) => {
    const c = curve([0.22, 0.5, 0.75, 1].map((t) => T.c.getPointAt(t)));
    let ch; S.both((sg) => { const b = boneChain(S, `tf${i}_`, 'head', c, 2, 'L'); if (sg > 0) ch = b; });
    return ch;
  });
  S.both(() => {
    S.bone('shL', 'hips', arr(SH)); S.bone('elL', 'shL', arr(EL)); S.bone('haL', 'elL', arr(TIP));
    S.bone('ftL', 'root', arr(FOOT));
  });
  tailRig = boneChain(S, 'tl', 'hips', curve([0.2, 0.6, 1].map((t) => TAIL.getPointAt(t))), 2);
  S.mouth({ at: arr(MOUTH), n: arr(bodyN(MOUTH)), none: true, inside: 0xa82a44, tongue: 0xff8c9c });
  def.mouthAt = arr(MOUTH.clone().add(V(0, -0.01, 0.03)));
  def.glslFace = faceGLSL();
}

// Parts: 1 body, 2 tufts, 3 arms, 4 egg, 5 pouch, 6 feet, 7 tail.
const glsl = /* glsl */`
  vec3 skin = fPal(0, p.y);
  gSoft = 1.; gSheen = .25;
  if (part > 1.5 && part < 2.5) { // tufts
    float t = dA.x;
    float edge = .64 + .04*dB.y + .025*sin(dB.x*7.+dA.y*7.);
    col = mix(skin, fPal(2, p.y), smoothstep(edge-.09, edge+.09, t));
    col *= mix(.93, 1., smoothstep(-.6,.4,dB.y));
  } else if (part > 3.5 && part < 4.5) { // egg
    vec3 l = dB.xyz;
    col = mix(uPal2[4], uPal[4], smoothstep(-.8,.6,l.y));
    gSpec = .22; gSheen = .5;
    float gl = uFx.x;
    col = mix(col, vec3(1.,.86,.7), gl*.35);
    gAdd += vec3(1.,.7,.5)*gl*(.1+.06*sin(uFace.w*9.))*(.7+.3*l.y);
  } else if (part > 4.5 && part < 5.5) { // pouch
    col = fPal(1, p.y);
    col = mix(col, uPal2[1]*.62, smoothstep(.3,.8,dA.y));
    col = mix(col, uPal[1]*1.08, dA.z*.6);
  } else if (part > 5.5 && part < 6.5) { // feet
    col = fPal(3, p.y);
  }`;

function faceGLSL() {
  const en = bodyN(EYE).lerp(V(0, 0.1, 1), 0.35).normalize(), mn = bodyN(MOUTH).lerp(V(0, 0, 1), 0.4).normalize();
  return /* glsl */`
  if (p.z > .1 && p.y > .6) {
    ${decal('ck', CHEEK, bodyN(CHEEK))}
    if (abs(ckD) < .08) col = mix(col, uPal[5], (1.-smoothstep(-.025,.02,cEll(ck, vec2(.04,.024))))*(.28+.5*uFace.y));
    {
      ${decal('m', MOUTH, mn, 'p')}
      if (abs(mD) < .08 && abs(m.x) < .12 && abs(m.y) < .12) ${mouthRig({
        w: 0.058, open: 0.05, line: 0.0032, narrow: 0.9, lift: 0.14, hide: 'uFx.y',
        curve: `float sm = 1.-uEye.y*1.9-uEye.w*1.7; curve = .02*sm*(tc*tc-.45)*(1.-uFx.y*.8) + .004*clamp(op,0.,1.);`,
        post: `
          // the little crease under the smile
          float cr = fBow(m-vec2(0.,-.03), .016, -.004, .0024);
          col = mix(col, uLine, cFill(cr)*.7*(1.-ok)*(1.-uFx.y));
          if (uFx.y > .01) {
            float od = cEll(m-vec2(0.,-.01), vec2(.02,.025)*(.75+.35*clamp(uFace.x,0.,1.2)));
            col = mix(col, uLine, cFill(od-ML)*uFx.y); float im = cFill(od)*uFx.y;
            col = mix(col, mix(uTongue, uMouth*.7, smoothstep(-.028,-.008,m.y)), im); gIn = max(gIn, im);
          }`,
      })}
    }
    {
      ${decal('e', EYE, en)}
      if (abs(eD) < .07 && length(e) < .1) {
        vec2 er = vec2(.0165,.03)*(1.+uEye2.z*.15);
        e = cRot(.06)*e;
        float shape = cEll(e, er);
        ${eyeRig({ line: 0.0008, lineTop: 0.0025, angryK: 0.75, lookK: 0.2, exprR: 0.03, expr: 1.15, ink: 'uLine*.45', inner: `
          vec2 g = e - ip;
          ec = mix(uIris2, uIris, smoothstep(-.95,-.2,g.y/er.y)); ec = mix(ec, uIris3, smoothstep(0.,.8,g.y/er.y));
          vec2 gp = vec2(g.x*side, g.y);
          float gl = cFill(cEll(gp-vec2(er.x*.2, er.y*.4-angry*er.y*.35), vec2(er.x*.48, er.y*.26)));
          gl = max(gl, cFill(length(gp-vec2(-er.x*.3,-er.y*.45))-er.x*.2));
          ec = mix(ec, vec3(1.), gl); gGlint = gl;`,
          after: `// worried or cross brows
          float bw = smoothstep(.3,.8,uEye.y)*vis;
          vec2 bp = e - vec2(0., er.y*1.25);
          col = mix(col, ink, cFill(fCap(bp, vec2(-.018,-.008), vec2(.018,.01), .0038, .0026))*bw*.85);` })}
      }
    }
  }`;
}

function mesh(G) {
  // body
  G.lathe(56, 44, (v) => {
    const a = (v - 0.5) * Math.PI, y = CY + Math.sin(a) * HY, r = v <= 0 || v >= 1 ? 0 : bodyR(y);
    return [r, y, r * ZK];
  }, (v, ang, p) => {
    // soft contact shade around the egg and under the belly
    const de = Math.hypot(p.x / (ER * 1.15), (p.y - EC.y + 0.02) / (EH * 1.1));
    let ao = lerp(0.72, 1, smooth(0.06, 0.3, p.y));
    if (p.z > 0) ao *= lerp(0.78, 1, smooth(0.95, 1.5, de));
    return { w: bodySkin(p), ao, part: 1, face: 1 };
  });

  // egg
  G.lathe(36, 24, (v) => { const s = Math.sin((v - 0.5) * Math.PI); return [v <= 0 || v >= 1 ? 0 : eggR(s), s * EH]; },
    (v, ang, p, l) => ({ w: 'egg', part: 4, b: [l.x / ER, l.y / EH, l.z / ER], ao: lerp(0.85, 1, smooth(-0.4, 0.3, l.y / EH)) }),
    { m: new THREE.Matrix4().makeTranslation(EC.x, EC.y, EC.z) });

  // pouch: outer wall up to a rolled lip, then down the inside
  const rows = [];
  const rim = (ang) => -0.08 - 0.16 * Math.max(0, Math.cos(ang)) + 0.12 * Math.max(0, -Math.cos(ang));
  for (let i = 0; i <= 12; i++) rows.push({ k: 0, u: i / 12 });
  for (let i = 1; i < 6; i++) rows.push({ k: 1, u: i / 6 });
  for (let i = 0; i <= 8; i++) rows.push({ k: 2, u: i / 8 });
  const TH = 0.026;
  G.grid(40, rows.length - 1, (u, v, i, j) => {
    const ang = u * TAU, R = rows[j], top = rim(ang);
    const wall = (s, off) => { const a = Math.asin(clamp(s, -1, 1)); return [(eggR(s) + off * Math.cos(a)), s * EH + off * Math.sin(a)]; };
    let r, y, inner = 0, lip = 0;
    if (R.k === 0) {
      const a = lerp(-Math.PI / 2, Math.asin(top), R.u), s = Math.sin(a);
      [r, y] = wall(s, TH + 0.006 * Math.sin(R.u * Math.PI)); if (R.u === 0) r = 0;
    } else if (R.k === 1) {
      const [r0, y0] = wall(top, 0.004), [r1, y1] = wall(top, TH), a = R.u * Math.PI;
      const mr = (r0 + r1) / 2, my = (y0 + y1) / 2, h = (TH - 0.004) / 2;
      r = mr + Math.cos(a) * h; y = my + Math.sin(a) * h * 1.1; lip = Math.sin(a); inner = R.u * 0.4;
    } else {
      const a = lerp(Math.asin(top), -Math.PI / 2, R.u), s = Math.sin(a);
      [r, y] = wall(s, 0.004); if (R.u === 1) r = 0; inner = 0.5 + R.u;
    }
    const p = V(Math.sin(ang) * r, EC.y + y, EC.z + Math.cos(ang) * r);
    return { p, w: 'pouch', part: 5, a: [v, sat(inner), lip], ao: R.k === 2 ? 0.7 : lerp(0.85, 1, smooth(0.1, 0.3, p.y)) };
  }, { flip: false });

  G.both(() => {
    // tufts
    TUFTS.forEach((T, i) => {
      const W = profile([[0, 0.7], [0.3, 0.95], [0.65, 1.05], [0.85, 1.0], [1, 0.9]]);
      G.sweep(T.c, 14, 20, (t, a, cs, sn) => {
        const k = W(t) * capEnd(t, 0.84, 2.2) * T.w;
        return [cs * k, sn * k * 0.62];
      }, (t, a, p, cs, sn) => ({
        w: t < 0.3 ? [['head', 1 - smooth(0.12, 0.3, t)], [tuftRig[i].names[0], smooth(0.12, 0.3, t)]] : chainSkin(tuftRig[i].names, ((t - 0.22) / 0.78) * 2),
        part: 2, a: [t, i / 3], b: [cs, sn, 0], ao: lerp(0.85, 1, smooth(0.15, 0.4, t)), line: lerp(0.3, 1, smooth(0.25, 0.45, t)),
      }), { up: [0.2, 0.45, 1], normal: (p, n, q) => { const k = 1 - smooth(0.15, 0.4, q.t); if (k > 0) n.lerp(bodyN(p), k * 0.8).normalize(); } });
    });

    // arm
    const d0 = V().subVectors(EL, SH).normalize(), d1 = V().subVectors(TIP, EL).normalize();
    const ac = curve([SH.clone().addScaledVector(d0, -0.08), SH, EL, TIP, TIP.clone().addScaledVector(d1, 0.035)]);
    const AR = profile([[0, 0.075], [0.25, 0.078], [0.55, 0.064], [0.8, 0.048], [1, 0.034]]);
    G.sweep(ac, 16, 18, (t, a, cs, sn) => { const k = AR(t) * capEnd(t, 0.72, 2); return [cs * k, sn * k * 0.8]; },
      (t) => {
        const x = (t - 0.2) / 0.72;
        const k = smooth(0.3, 0.7, x), h = smooth(0.75, 1.05, x) * 0.6, w = [['shL', 1 - k], ['elL', k * (1 - h)], ['haL', h]];
        return { w, part: 3, a: [t], ao: lerp(0.92, 1, smooth(0.2, 0.5, t)), line: lerp(0.15, 1, smooth(0.3, 0.6, t)) };
      }, { up: [0.3, 0.2, 1], normal: (p, n, q) => { const k = 1 - smooth(0.25, 0.55, q.t); if (k > 0) n.lerp(bodyN(p), k * 0.75).normalize(); } });

    // foot
    const yaw = 0.6, fw = V(Math.sin(yaw), 0, Math.cos(yaw)), sd = V(fw.z, 0, -fw.x);
    const fc = FOOT.clone().addScaledVector(fw, 0.06);
    G.grid(20, 14, (u, v) => {
      const a = u * TAU, b = (v - 0.5) * Math.PI, l = Math.sin(b), r = Math.cos(b);
      const taper = 1 - 0.22 * l, x = Math.cos(a) * r * 0.082 * taper, y = Math.sin(a) * r * 0.058 * taper, z = l * 0.115;
      // the heel rises into the body
      const heel = smooth(0.2, -1, l) * 0.07;
      const p = fc.clone().addScaledVector(fw, z).addScaledVector(sd, x); p.y = Math.max(0.002, 0.046 + y + heel * (0.4 + 0.6 * sat(Math.sin(a) + 0.5)));
      return { p, w: 'ftL', part: 6, a: [v], ao: lerp(0.72, 1, smooth(0.1, 0.6, v)) };
    });
  });

  // tail
  const TR = profile([[0, 0.12], [0.35, 0.1], [0.7, 0.058], [1, 0.022]]);
  G.sweep(TAIL, 16, 16, (t, a, cs, sn) => { const k = TR(t) * capEnd(t, 0.85); return [cs * k, sn * k * 0.85]; },
    (t) => ({ w: t < 0.35 ? [['hips', 1 - smooth(0.15, 0.35, t)], ['tl0', smooth(0.15, 0.35, t)]] : chainSkin(tailRig.names, ((t - 0.2) / 0.8) * 2), part: 7, a: [t], ao: lerp(0.8, 1, smooth(0.2, 0.5, t)) }),
    { up: [0, 1, 0], normal: (p, n, q) => { const k = 1 - smooth(0.2, 0.45, q.t); if (k > 0) n.lerp(bodyN(p), k * 0.7).normalize(); } });
}

// ---------- animation ----------
// freeL/freeR: let go of the egg. lift/offer: raise and hold out the egg. hug: wrap the arms over it.
// shine: egg glow. hearts: sparkles. sing: round mouth. jostle: the egg hops. tuck: feet follow the body.
const K = channels({ freeL: 'aux', freeR: 'aux2', lift: 'flap', offer: 'fold', hug: 'beat', shine: 'jaw', hearts: 'bz', sing: 'by', jostle: 'tCurl', tuck: 'puff' });
const { clip, gen, full } = K;
const both = (v) => ({ freeL: v, freeR: v });

const crouch = { sq: 0.12, lean: 0.15, ear: -0.5, hug: 0.5 };
const wind = { hz: -0.06, sq: 0.1, twist: 0.45, hyaw: -0.3, lean: -0.12, freeL: 1, upL: 0.8, fwL: -0.3, angry: 1, mouth: 0.3, ear: -0.4 };
const strike = { hz: 0.1, y: 0.05, sq: -0.08, twist: -0.3, hyaw: 0.2, lean: 0.32, freeL: 1, upL: 0.45, fwL: 0.4, angry: 1, mouth: 1, ear: -0.5, fzR: 0.06, fyR: 0.04 };
const follow = { ...strike, y: 0, sq: 0.07, fyR: 0, upL: 0.15, mouth: 0.6 };
const inhale = { hz: -0.04, sq: -0.05, lean: -0.28, hp: -0.15, hug: 0.6, angry: 0.7, ear: 0.5, glow: 0.35, shine: 1, hearts: 0.6 };
const blow = { hz: 0.06, sq: 0.03, lean: 0.25, hp: -0.2, ...both(1), up: 0.45, fw: 0.5, angry: 1, mouth: 1.15, ear: -0.6, shake: 0.35, glow: 0.4, shine: 0.8, hearts: 0.5 };
const hit = { z: -0.07, sq: 0.12, lean: -0.35, hr: 0.2, hug: 1, hurt: 1, mouth: 0.8, ear: -1, jostle: 1, fyL: 0.05, fzL: 0.05 };
const joy = { happy: 1, mouth: 0.85, blush: 1, hearts: 1, wag: 1.5 };
const air = { ...joy, y: 0.16, sq: -0.09, lean: -0.12, lift: 0.8, offer: 0.4, ear: 0.6, shine: 0.6 };
const land = { ...joy, sq: 0.14, ear: -0.5, mouth: 0.6, lift: 0.2 };
const ko = { down: 1, tilt: -0.38, roll: 0.5, spin: 0.15, sq: 0.06, hug: 0.7, tuck: 1, blink: 1, mouth: 0.35, ear: -1 };
const guard = { sq: 0.1, lean: 0.28, hp: 0.2, twist: 0.45, hyaw: -0.35, hug: 1, angry: 1, blink: 0.35, ear: -1 };
const offer = { lift: 0.75, offer: 1, lean: 0.12, hp: -0.12, happy: 1, mouth: 0.7, blush: 0.8, shine: 0.7, hearts: 0.8, ear: 0.4 };
const focus = { sq: 0.08, lean: 0.15, hp: 0.15, hug: 0.8, angry: 1, blink: 0.3, shine: 1, glow: 0.5, shake: 0.5, ear: 0.6, hearts: 0.8 };
const sway = (k, e, n = 2) => {
  const s = Math.sin(k * TAU * n);
  return { ...scalePose({ happy: 1, mouth: 0.7, blush: 1, wag: 1.5, hearts: 0.6 }, e), side: s * 0.2 * e, hr: s * 0.15 * e, hx: -s * 0.03 * e, twist: s * 0.25 * e,
    fyL: Math.max(0, s) * 0.05 * e, fyR: Math.max(0, -s) * 0.05 * e, sq: -0.04 * Math.abs(s) * e, ear: 0.3 * s * e };
};
const sing = (k, e) => { const s = Math.sin(k * TAU * 1.5); return { ...scalePose({ sing: 1, happy: 1, blush: 1, lean: -0.15, hp: -0.15, hug: 0.3, ear: 0.3 }, e), mouth: (0.6 + 0.35 * Math.sin(k * TAU * 5)) * e, side: s * 0.16 * e, hr: s * 0.15 * e }; };

const clips = {
  // lands in a squash, twirls, then proudly lifts its egg high
  intro: clip(1.5, [
    [0, { ...crouch, sq: 0.2, blink: 1, hug: 1, spin: -1.2 }],
    [0.1, { ...crouch, sq: 0.16, hug: 0.8, spin: -1.0, wide: 0.5 }],
    [0.26, { y: 0.16, sq: -0.1, spin: 0, ...both(1), up: 0.9, fw: 0.2, mouth: 0.8, wide: 0.6, ear: 0.7, tuck: 0.6 }, 'out'],
    [0.38, { ...crouch, sq: 0.15, hug: 0.3 }, 'in'],
    [0.54, { ...offer, lift: 1.1, offer: 0.7, lean: -0.12, sq: -0.06, mouth: 1, shine: 1, hearts: 1, ear: 0.8, hr: 0.15 }, 'back'],
    [0.7, { ...offer, lift: 1.0, offer: 0.8, lean: -0.05, mouth: 0.8, shine: 1, hearts: 1, ear: 0.5, hr: -0.15, side: -0.1 }],
    [0.84, { ...offer, lift: 0.8, offer: 0.8, hr: 0.1 }],
    [1, {}],
  ]),
  attack: clip(0.75, [[0, {}], [0.3, wind, 'out'], [0.46, strike, 'snap'], [0.68, follow, 'out'], [1, {}]]),
  shoot: clip(1.0, [[0, {}], [0.3, inhale, 'out'], [0.42, blow, 'snap'], [0.78, { ...blow, hz: 0.04, shake: 0.2 }], [1, {}]]),
  charge: clip(1.1, [[0, {}], [0.25, { ...focus, glow: 0.3, shake: 0.3, shine: 0.5 }, 'out'], [0.82, { ...focus, sq: -0.04, lean: -0.1, hp: -0.1, hug: 0.3, lift: 0.5, offer: 0.5, glow: 0.8, shake: 0.8, mouth: 0.6, blink: 0, hearts: 1 }], [1, {}]]),
  hit: clip(0.6, [[0, { ...hit, z: -0.03, sq: 0.18 }], [0.18, hit, 'snap'], [0.5, { z: -0.03, sq: 0.07, lean: 0.18, hp: 0.2, hr: -0.1, hurt: 1, mouth: 0.4, ear: -0.6, hug: 1 }], [0.78, { angry: 0.7, hug: 0.4 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [[0, hit], [0.2, { ...hit, z: -0.05, fyL: 0, hr: 0.3, jostle: 0.3 }, 'out'], [0.42, { hr: -0.3, side: -0.2, blink: 0.6, mouth: 0.4, hug: 0.8, ear: -0.8 }],
    [0.75, { ...ko, sq: 0.12 }, 'in'], [0.87, { ...ko, y: 0.04, tilt: -0.33 }, 'out'], [1, ko, 'in']], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.08, { wide: 0.8, sq: -0.05 }], [0.22, { ...guard, sq: 0.15, glow: 0.3 }, 'back'], [0.78, guard], [1, {}]]),
  happy: clip(1.4, [[0, {}], [0.1, land, 'out'], [0.27, { ...air, hr: 0.2, twist: 0.3 }, 'out'], [0.42, land, 'in'], [0.58, { ...air, hr: -0.2, twist: -0.3 }, 'out'], [0.73, land, 'in'], [0.85, { ...joy, ...offer, hr: 0.2 }, 'back'], [1, {}]]),
  // a cheeky side-to-side waddle with a wave
  taunt: gen(1.3, 30, (k) => {
    const e = env(k, 0.15, 0.82), w = Math.sin(k * TAU * 4);
    return { ...sway(k, e, 2), happy: 0, angry: 0.35 * e, mouth: 0.6 * e, hearts: 0, freeL: e, upL: (0.6 + 0.3 * w) * e, fwL: (0.55 + 0.2 * w) * e, lean: -0.1 * e };
  }),
  sing: gen(1.4, 28, (k) => sing(k, env(k))),
};
const fast = {
  attack: clip(0.55, [[0, wind], [0.28, strike, 'snap'], [0.58, follow, 'out'], [1, {}]]),
  shoot: clip(0.8, [[0, inhale], [0.15, blow, 'snap'], [0.72, { ...blow, hz: 0.04, shake: 0.2 }], [1, {}]]),
};
const fidgets = [
  // holds the egg out to share
  clip(3.2, [[0, {}], [0.12, { hp: 0.25, lean: 0.1, hug: 0.3 }], [0.3, { ...offer, hr: 0.15 }], [0.5, { ...offer, hr: -0.15, side: -0.08 }], [0.68, { ...offer, hr: 0.12, side: 0.06, mouth: 0.5 }], [0.85, { hp: 0.2, lean: 0.08, lift: 0.2 }], [1, {}]]),
  // pats the egg fondly
  gen(2.8, 56, (k) => {
    const e = env(k, 0.15, 0.85), pat = Math.max(0, Math.sin(k * TAU * 5));
    return { hp: 0.3 * e, lean: 0.1 * e, hr: 0.12 * e, happy: e * smooth(0.3, 0.4, k), blush: 0.6 * e, mouth: 0.3 * e, freeR: 0.35 * pat * e, upR: 0.1 * e, fwR: 1.1 * e, hug: 0.2 * e, wag: 0.8 * e };
  }),
  // sways to a little tune
  gen(3.2, 56, (k) => ({ ...sway(k, env(k, 0.12, 0.88), 3), hearts: 0.4 * env(k) })),
  // looks around, then gives a small bow
  clip(3.0, [[0, {}], [0.15, { hyaw: 0.6, twist: 0.3, hr: 0.15, wide: 0.5 }], [0.32, { hyaw: 0.6, twist: 0.3, hr: 0.15 }], [0.45, { hyaw: -0.5, twist: -0.25, hr: -0.12 }], [0.58, { hyaw: -0.5, twist: -0.25 }],
    [0.72, { lean: 0.4, hp: 0.25, happy: 1, hug: 0.5, ear: -0.3 }], [0.84, { lean: 0.4, hp: 0.25, happy: 1, hug: 0.5 }], [1, {}]]),
];

// ---------- rig ----------
const _v = V(), _w = V(), _t = V(), _s = V(), _d = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const HUG = V(0.06, 0.05, 0.165), CARRY = V(0.165, -0.02, 0.02);

function rig(r, ctx) {
  const { B, u } = ctx, g = (o, n) => K.get(o, n);
  const hearts = makeFx('hearts', B.root, [0, 0.45, 0], { n: 12, size: 0.075, spread: 0.64, c0: [1.0, 0.28, 0.5], c1: [1.0, 0.75, 0.5] });
  const sides = [['L', 1], ['R', -1]].map(([s, sg]) => {
    const arm = new Limb(r, 'sh' + s, 'el' + s, 'ha' + s, [0.6 * sg, -0.5, 0.6]); arm.min = 0.45;
    const tufts = tuftRig.map((T, i) => ({ b: T.names.map((n) => B[sg > 0 ? n : n.replace(/L$/, 'R')]), sp: new Spring(110 - i * 18, 7, 0.7), sw: new Spring(90 - i * 12, 7, 0.7), i }));
    const d0 = V().subVectors(arm.lo.userData.bind, arm.up.userData.bind).normalize(), d1 = V().subVectors(arm.rest, arm.lo.userData.bind).normalize();
    return { s, sg, arm, d0, d1, foot: B['ft' + s], tufts };
  });
  const mo = new Motion(), last = V(), vel = V(), cur = V(), st = {};
  const jelly = new Spring(160, 10, 0.12), bob = new Spring(180, 12, 0.05), tailS = new Spring(100, 8, 0.6);
  let gait = 0, wag = 0, act = 0, init = false;

  return {
    fx: [hearts],
    pose(c, o) {
      const { t, dt } = c;
      mo.update(c);
      act = damp(act, c.clip && c.clip !== 'fidget' ? 1 : 0, 12, dt);
      const dn = sat(o.down), live = 1 - dn, mv = c.mv * (1 - act * 0.7) * live;
      const idle = (1 - c.mv) * (1 - act) * live;
      gait += dt * lerp(1.7, 2.4, smooth(0.8, 3, mo.speed)) * (mv > 0.01 ? 1 : 0);
      wag += dt * (2.5 + Math.max(0, o.wag) * 6 + mv * 5);
      const gp = gait * TAU, gs = Math.sin(gp), gc = Math.cos(gp);
      // gentle idle sway
      const sw = Math.sin(t * 1.6) * idle * (1 - c.bat * 0.5);

      const lift = Math.max(0, o.y), shk = o.shake * 0.005;
      cur.set(o.x + o.hx + o.twist * 0.12 + o.spin * 0.15 - o.side * 0.15 + gs * 0.04 * mv, lift - o.sq * 0.4 + Math.abs(gs) * 0.04 * mv, o.z + o.hz + o.lean * 0.12);
      if (!init) { last.copy(cur); init = true; }
      if (dt > 0) { vel.subVectors(cur, last).divideScalar(dt).clampLength(0, 3); last.copy(cur); } else vel.set(0, 0, 0);
      jelly.v += vel.y * dt * 2.5; bob.v -= vel.y * dt * 0.6; tailS.v -= vel.x * dt * 8;
      const sq = clamp((o.sq + jelly.step(0, dt) + (0.02 - Math.abs(gs) * 0.04) * mv) * 0.85, -0.18, 0.22);
      place(c.pivot, 0.45, o.x + Math.sin(t * 71) * shk, lift + Math.sin(t * 83) * shk * 0.5, o.z, o.tilt, o.spin, o.roll, sq);

      // body
      const H = B.hips;
      const pitch = clamp(o.lean * 0.6, -0.4, 0.45) + mv * 0.1;
      const yaw = clamp(o.twist * 0.75 + o.hyaw * 0.35, -1, 1) + gs * 0.12 * mv + sw * 0.04;
      const roll = clamp(o.side * 0.8, -0.4, 0.4) + gs * 0.13 * mv + sw * 0.035;
      H.position.x += o.hx - gs * 0.025 * mv - sw * 0.008;
      H.position.y += clamp(o.hy, -0.03, 0.03) + Math.abs(gs) * 0.022 * mv + Math.abs(pitch) * 0.08;
      H.position.z += clamp(o.hz, -0.1, 0.14);
      r.rot(H, pitch, yaw, roll);
      r.rot(B.head, clamp(o.hp * 0.6, -0.25, 0.25), clamp(o.hyaw * 0.35, -0.3, 0.3), clamp(o.hr * 0.6, -0.25, 0.25) + gc * 0.03 * mv);

      // egg
      const up = clamp(g(o, 'lift'), 0, 1.3), out = clamp(g(o, 'offer'), 0, 1.2), hug = sat(g(o, 'hug')), jos = sat(g(o, 'jostle'));
      const held = sat(Math.max(up, out) * 3);
      const E = B.egg, eb = bob.step(0, dt);
      // rise clear of the pouch before moving forward
      const rise = up * 0.13 + out * 0.09 * (1 - up * 0.6);
      E.position.y += Math.min(rise, 0.09 + (rise - 0.09) * 0.3) + Math.abs(eb) * (0.4 + held) + jos * 0.05;
      E.position.z += (out * 0.18 + up * 0.1) * smooth(0.03, 0.12, rise);
      r.rot(E, -0.15 * out + 0.1 * up, 0, Math.sin(t * 30) * 0.2 * jos + Math.sin(t * 2.2) * 0.05 * held + gs * 0.04 * mv);
      r.fk(B.pouch);

      const air = smooth(0.01, 0.08, lift), tuck = Math.max(sat(g(o, 'tuck')), dn, air * 0.8);
      for (const S of sides) {
        const { s, sg, arm } = S;
        const free = sat(g(o, 'free' + s));
        // grip on the egg
        _t.copy(GRIP).lerp(CARRY, held).lerp(HUG, hug * (1 - held));
        _t.x *= sg; _t.applyQuaternion(E.userData.wq).add(E.userData.wp);
        // free reach
        const el = clamp(o['up' + s], -0.6, 1.4), az = clamp(o['fw' + s], -1, 1.5);
        const A = 0.3 + az * 0.85, Ee = clamp(el, -0.6, 1.1) * 0.8 - 0.15;
        _w.set(Math.cos(Ee) * Math.cos(A) * sg, Math.sin(Ee), Math.cos(Ee) * Math.sin(A));
        // shoulder slides around the body toward the reach
        const sa = lerp(SH_AZ, 1.15 - sat(az) * 0.35, free), sy = SH.y + 0.02 * free * sat(el) + 0.03 * up - 0.02 * out;
        const sr = bodyR(sy) - lerp(0.05, 0.035, free) + 0.035 * out;
        _s.set(Math.sin(sa) * sr * sg, sy, Math.cos(sa) * sr * ZK);
        const shoulder = r.at(H, _s, _v);
        r.setP(arm.up, shoulder);
        _w.multiplyScalar(ARM_LEN * 1.25).applyQuaternion(H.userData.wq).add(shoulder);
        arm.t.lerpVectors(_t, _w, free);
        const d = arm.t.distanceTo(shoulder), stretch = clamp(d / (ARM_LEN * 0.97), 1, 1.45);
        arm.solve(H.userData.wq, stretch);
        if (free > 0) {
          // a free arm swings out straight
          _q.copy(H.userData.wq).invert(); _d.subVectors(arm.t, shoulder).applyQuaternion(_q).normalize();
          _q2.setFromUnitVectors(S.d0, _d); arm.up.quaternion.slerp(_q2, free);
          _q2.setFromUnitVectors(S.d1, S.d0); arm.lo.quaternion.slerp(_q2, free * 0.85);
          r.fk(arm.up); r.fk(arm.lo);
        }
        r.setQ(arm.end, _q.copy(arm.lo.userData.wq));

        // feet
        stride(gait + (sg > 0 ? 0 : 0.5), 0.55, st);
        const fz = o['fz' + s] + st.z * 0.07 * mv, fy = Math.max(0, o['fy' + s]) + st.y * 0.05 * mv;
        const F = S.foot, fr = F.userData.bind;
        F.position.set(fr.x + o.fx * sg, fr.y + fy, fr.z + fz);
        euler(F.quaternion, fy * 3 - (st.s > 0 ? (st.s - 0.5) * 0.5 * mv : 0), 0, 0);
        const att = Math.max(tuck, sat(Math.abs(o.hz) * 6) * 0.6);
        if (att > 0) {
          _t.set(fr.x + o.fx * sg, fr.y + fy + air * 0.02 + dn * 0.03, fr.z + fz + dn * 0.04); r.at(H, _t, _w);
          F.position.lerp(_w, att); F.quaternion.premultiply(_q2.identity().slerp(H.userData.wq, att));
        }
        r.fk(F);
        const lo = r.low(F) + lift; if (lo < 0) { F.position.y -= lo; r.fk(F); }

        // tufts
        const perk = clamp(o.ear, -1.2, 1.2);
        for (const T of S.tufts) {
          T.sp.v -= vel.y * dt * 9; T.sw.v -= (vel.z + vel.x * sg * 0.5) * dt * 7;
          const a = T.sp.step(0, dt), b = T.sw.step(0, dt);
          const wave = Math.sin(t * 2.2 - T.i * 0.8 + sg) * 0.03 * live + Math.sin(gp * 2 - T.i * 0.7) * 0.08 * mv;
          const fl = (perk * 0.28 + a * 0.5 + wave) * (1 + T.i * 0.1) * (1 - dn * 0.5) + (sg < 0 ? dn * 0.55 : 0);
          const back = 0.12 * mv + Math.max(0, -perk) * 0.2 + b * 0.4;
          r.rot(T.b[0], 0, sg * back * 0.6, sg * fl * 0.6);
          r.rot(T.b[1], 0, sg * back * 0.5, sg * (fl * 0.7 + Math.sin(t * 2.2 - T.i * 0.8 - 1 + sg) * 0.04 * live));
        }
      }

      const ts = tailS.step(0, dt), wa = (0.08 + 0.25 * Math.min(Math.max(o.wag, 0) + mv * 0.6, 1.5)) * live;
      r.rot(B.tl0, o.tLift * 0.3 + eb * 2 - dn * 0.2, Math.sin(wag) * wa + ts * 0.5, 0);
      r.rot(B.tl1, o.tLift * 0.2, Math.sin(wag - 1) * wa, 0);

      u.uFx.value.set(sat(g(o, 'shine')) * live, sat(g(o, 'sing')), 0, 0);
      hearts.set(t, sat(g(o, 'hearts')) * live, dt);
    },
  };
}

export default mon({
  id: 'chansey', size: 1.25, height: 1.0, radius: 0.48, center: 0.5, mouthBone: 'head',
  base: { c: 0xffbccf, c2: 0xf59cb6, lo: 0.1, hi: 0.85 },
  colors: {
    pouch: { c: 0xec8aa4, c2: 0xd8708e, lo: 0.15, hi: 0.38 },
    tip: { c: 0xf6a0b8, c2: 0xf094ae, lo: 0.5, hi: 0.85 },
    foot: { c: 0xee8ea8, c2: 0xdc7896, lo: 0, hi: 0.12 },
    egg: { c: 0xfffdf8, c2: 0xf1e6e4 },
    blush: 0xff7f9e,
  },
  shiny: {
    base: { c: 0xd2f0c8, c2: 0xb0dcae },
    pouch: { c: 0xf58aa8, c2: 0xe06e92 },
    tip: { c: 0xa8d8a0, c2: 0x96cc92 },
    foot: { c: 0xf08aa8, c2: 0xdc7094 },
    blush: 0xff8aa8,
  },
  eyes: { color: 0x241a24, color2: 0x4a5a78, color3: 0x120c14 },
  shinyEyes: { color: 0x1e2420, color2: 0x3e6a58, color3: 0x0e140f },
  line: 0x5a2436, outline: 0x8a3a54, ao: 0xd8a0bc, glow: 0xffc0d8,
  shinyLook: { line: 0x2e4a2c, outline: 0x4a7a44, ao: 0xa8c8a0, shade: 0xeafbe4 },
  shade: { shade: 0xffe4ee, rim: 0.45, soft: 0.24, ramp: -0.1 },
  glsl, build, mesh, rig,
  anim: {
    energy: 0.8, breath: 2.4,
    battle: full({ lean: 0.08, hug: 0.35, angry: 0.45, ear: 0.2, fzL: 0.03, fzR: -0.03 }),
    windup: full({ ...wind, freeL: 0.8, angry: 0.8 }),
    strike: full({ ...strike, y: 0, fyR: 0, twist: -0.25 }),
    clips, fast, fidgets,
  },
});
