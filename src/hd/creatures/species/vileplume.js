// Vileplume: a small smiling body under an enormous five-petaled, white-spotted bloom.
import * as THREE from 'three';
import { mon, clip, action, stance, arr, f, keys, chainW, Spring, turn, rot, clamp, smooth, lerp, rng, AY, TAU, enc, spots2, poles, GLSL_HEAD, flowerBody, buildFlowerBody, flowerLegs, flowerAnim, flowerRig } from '../families/vileplume.js';

const COL = { petal: 1, blush: 2, spot: 3, under: 4, cup: 5, rim: 6, core: 7 };
const TAG = { skin: 0.2, petal: 0.5, cup: 0.8 };

const G = flowerBody({
  y: 0.335, rx: 0.275, ry: 0.215, rz: 0.258, taper: 0.9,
  arm: [[0.25, 0.29, 0.02], [0.325, 0.272, 0.035], [0.395, 0.268, 0.05]], armR: [0.03, 0.034, 0.044],
  hip: [0.1, 0.19, 0], knee: [0.112, 0.12, 0.025], ankle: [0.12, 0.055, 0.01], toe: [0.265, 0.04, 0.08], footR: [0.023, 0.038, 0.048],
});
const EYE = [0.1, 0.425], MOUTH = 0.374, FR = 0.26;

// The bloom leans a little forward and to one side, as in the classic art.
const CROWN = new THREE.Vector3(0, 0.6, -0.05);
const TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, 0, 0.12, 'ZXY'));
const M = new THREE.Matrix4().compose(CROWN, TILT, new THREE.Vector3(1, 1, 1));
const W = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(M);
const UP = AY.clone().applyQuaternion(TILT);

const R0 = 0.1, R1 = 0.56;
const petals = [0, 1, 2, 3, 4].map((i) => {
  const az = (i / 5) * TAU + TAU / 10;
  const out = new THREE.Vector3(Math.sin(az), 0, Math.cos(az)).applyQuaternion(TILT);
  return { i, az, out, lift: new THREE.Vector3().crossVectors(out, UP).normalize(), bones: [`pt${i}a`, `pt${i}b`], len: 1 + [0.02, -0.01, 0, 0.015, -0.015][i] };
});

// Petal mid-surface height over distance from the bloom's axis.
const midY = (r) => keys([-0.01, 0.04, 0.065, 0.065, 0.045, 0.015], clamp((r - 0.05) / 0.55, 0, 1));
const HALF = TAU / 10, RC = 0.33, TH = 0.105;
// Outline of one petal seen from above: a rounded wedge. Returns the distance from its center
// (0, RC) to the rim in direction `phi`.
function rimDist(phi) {
  const dx = Math.sin(phi), dz = Math.cos(phi);
  // signed distance of the wedge outline
  const sd = (x, z) => {
    const r = Math.hypot(x, z), a = Math.abs(Math.atan2(x, z));
    const side = (a - HALF * 1.2) * r;
    const outer = r - R1, inner = R0 - 0.03 - r;
    const smax = (u, v, k) => { const h = Math.max(k - Math.abs(u - v), 0) / k; return Math.max(u, v) + h * h * k * 0.25; };
    // bulge the outer edge so each petal ends in a round lobe
    const lobe = Math.hypot(x * 0.8, z - (R1 - 0.3)) - 0.3;
    return smax(smax(side, Math.max(outer, lobe), 0.1), inner, 0.05);
  };
  let lo = 0, hi = 0.6;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (sd(dx * m, RC + dz * m) < 0) lo = m; else hi = m; }
  return lo;
}
function toBloom(P, x, y, z) { const c = Math.cos(P.az), s = Math.sin(P.az); return W(x * c + z * s, y, -x * s + z * c); }
// Each petal rides over one neighbour.
const lap = (x, z) => 0.026 * clamp(x / Math.max(z * 0.7, 0.08), -1.2, 1.2);

function onFace(S, x, y) { const a = x / FR; return S.surf([0, y, 0], [Math.sin(a), 0, Math.cos(a)]); }

function build(S) {
  buildFlowerBody(S, G);
  S.ball([0, 0.49, -0.02], [0.2, 0.12, 0.19], { k: 0.1 });
  S.bone('crown', 'hips', arr(CROWN));
  S.bone('cup', 'crown', arr(W(0, 0.07, 0)));
  for (const P of petals) {
    S.bone(P.bones[0], 'crown', arr(toBloom(P, 0, midY(0.15), 0.15)));
    S.bone(P.bones[1], P.bones[0], arr(toBloom(P, 0, midY(0.36), 0.36)));
  }
  S.eyes({ at: [0, -5, 0], n: [0, 0, 1], w: 0.02, h: 0.02, color: 0xf03a44, color2: 0xff8a78, color3: 0x9a1430 });
  S.mouth({ at: onFace(S, 0, MOUTH), none: true, inside: 0x9a2c48, tongue: 0xff9aa6 });
}

function surfaces(X) {
  flowerLegs(X, G, TAG.skin);
  const nu = 36, nv = 16, rim = [];
  for (let i = 0; i <= nu; i++) rim.push(rimDist((i / nu) * TAU));
  for (const P of petals) {
    X.grid(nu, nv, (u, v, i) => {
      const phi = u * TAU, b = (v - 0.5) * Math.PI; // -pi/2 underneath .. pi/2 on top
      const cb = Math.cos(b), sb = Math.sin(b);
      // squarish section keeps the rim plump
      const q = Math.pow(Math.max(cb, 0), 0.75), h = Math.sign(sb) * Math.pow(Math.abs(sb), 0.8);
      const x = Math.sin(phi) * rim[i] * q, z = RC + Math.cos(phi) * rim[i] * q;
      const r = Math.hypot(x, z), t = clamp((r - R0) / (R1 - R0), 0, 1);
      const th = TH * lerp(0.6, 1, smooth(0.05, 0.4, t));
      const y = midY(r) + lap(x, z) + (h > 0 ? th * h : th * 0.7 * h);
      const w = t < 0.12 ? [['crown', 1 - t / 0.12], [P.bones[0], t / 0.12 + 0.002]] : chainW(P.bones, [0, 0.56], t, 0.22);
      const ao = (0.6 + 0.4 * smooth(0.0, 0.3, t)) * (1 - 0.3 * smooth(0.3, 1, -x / Math.max(z * 0.7, 0.08)) * (1 - smooth(0.6, 0.95, t))) - (h < 0 ? 0.12 : 0);
      return { p: toBloom(P, x * P.len, y, z * P.len), w, tag: TAG.petal, tag2: P.i / 4, d: [enc(x / 0.4), z / 0.6, enc(h), t], ao };
    }, { wrap: true });
    poles(X, nu, nv, UP.clone().negate(), UP);
  }
  // receptacle under the bloom
  X.lathe([[0.1, -0.1], [0.18, -0.075], [0.25, -0.04], [0.29, -0.005], [0.27, 0.03], [0, 0.05]], 24, M, (v) => ({ w: [['crown', 1]], tag: TAG.cup, d: [v, 0, 0, 1], ao: 0.6 }), { nv: 8 });
  // cup: outer wall, rolled lip, inner wall, then the dome in the middle
  const prof = [[0.15, -0.05], [0.172, 0.05], [0.176, 0.1], [0.168, 0.14], [0.152, 0.162], [0.134, 0.164], [0.12, 0.154], [0.112, 0.138], [0.104, 0.128], [0.09, 0.136], [0.064, 0.152], [0.032, 0.16], [0, 0.162]];
  X.lathe(prof, 36, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.02, 0)), (v, a, l) => ({ w: [['cup', 1]], tag: TAG.cup, d: [clamp(l.y / 0.2, 0, 1), Math.hypot(l.x, l.z) / 0.2, v, 0], ao: 0.6 + 0.4 * smooth(0, 0.1, l.y) }), { nv: 30 });
}

function petalSpots() {
  const R = rng(45); let out = '';
  const base = [[0.02, 0.25, 0.022], [-0.09, 0.3, 0.03], [0.12, 0.32, 0.028], [-0.01, 0.38, 0.036], [-0.15, 0.4, 0.026], [0.15, 0.42, 0.03], [-0.08, 0.475, 0.028], [0.07, 0.48, 0.022], [0.2, 0.35, 0.018]];
  for (let k = 0; k < 3; k++) {
    const list = base.map(([x, y, r], j) => {
      const sg = k === 1 ? -1 : 1, rr = r * (0.7 + R() * 0.4);
      return [x * sg + (R() - 0.5) * 0.03, y + (R() - 0.5) * 0.025 + (k === 2 ? 0.01 * ((j % 2) - 0.5) : 0), rr * 1.2, rr * 0.9, (R() - 0.5) * 1.6];
    });
    out += (k === 0 ? 'if (set < .5) {' : k === 1 ? 'else if (set < 1.5) {' : 'else {') + spots2(list) + '}\n';
  }
  return out;
}

const glsl = /* glsl */`
  vec3 skin = mix(uPal2[0], uPal[0], smoothstep(uMat[0].z, uMat[0].w, p.y)); col = skin; gGlow = 0.; gSpec = 0.;
  float tag = vAux.z;
  if (tag < .35) {
    col *= mix(1., .7, smoothstep(.47,.6,p.y));
  } else if (tag < .65) {
    vec2 sp = vec2((vP0.x*2.-1.)*.4, vP0.y*.6); float h = vP0.z*2.-1., t = vP0.w;
    float id = floor(vAux.w*4.+.5), set = mod(id*2., 3.);
    float topS = smoothstep(-.75,-.35,h);
    vec3 pc = mix(uPal2[${COL.petal}], uPal[${COL.petal}], smoothstep(.05,.55,t));
    pc = mix(pc, uPal[${COL.blush}], smoothstep(.55,1.,h)*.35*smoothstep(.2,.6,t));
    // faint radial veins
    float ang = atan(sp.x, sp.y);
    float vein = sin(ang*38. + vNoise(sp*12.+id)*.8*3.);
    pc *= 1. - .06*smoothstep(.5,1.,vein)*(1.-smoothstep(.3,.85,t));
    pc = mix(pc, uPal2[${COL.petal}], (1.-smoothstep(-.4,.4,h))*.45);
    float sd = 9.;
    ${petalSpots()}
    sd += (vNoise(sp*40.+id*3.)-.5)*.006;
    float spot = cFill(sd)*smoothstep(.2,.45,h);
    pc = mix(pc, uPal[${COL.spot}], spot);
    vec3 uc = mix(uPal2[${COL.under}], uPal[${COL.under}], smoothstep(.1,.9,t));
    uc *= 1. - .08*smoothstep(.4,1.,sin(ang*30.));
    col = mix(uc, pc, topS);
    gIn = .15*(1.-topS);
    gSpec = .02*topS;
    gGlow = uFace.z*(.55*spot + .3*(1.-smoothstep(0.,.6,t))*(.6+.4*sin(t*12.-uFace.w*9.)));
  } else {
    float y = vP0.x*.2, r = vP0.y*.2, v = vP0.z;
    if (vP0.w > .5) { col = mix(uPal2[${COL.under}]*.75, uPal2[${COL.under}], smoothstep(0.,.6,vP0.x*.2)); gIn = .15; }
    else {
      vec3 cc = mix(uPal2[${COL.cup}], uPal[${COL.cup}], smoothstep(.04,.17,y));
      float inner = smoothstep(.47,.5,v), core = smoothstep(.665,.69,v);
      vec3 rc = mix(uPal2[${COL.rim}], uPal[${COL.rim}], smoothstep(.12,.16,y));
      vec3 kc = mix(uPal2[${COL.core}], uPal[${COL.core}], smoothstep(.125,.16,y));
      col = mix(mix(cc, rc, inner), kc, core);
      gIn = inner*.35; gSpec = .05*(1.-inner);
      gGlow = uFace.z*(.25 + .6*core);
    }
  }`;

const glslFace = /* glsl */`
  if (p.z > .08) {
    vec2 m = vec2(atan(p.x, p.z)*${f(FR)}, p.y);
    float blink=uEye.x, ang=uEye.y, hap=uEye.z, hurt=uEye.w, op=uFace.x;
    vec3 ink = uLine*.55;
    { // eyes
      vec2 e = vec2(abs(m.x)-${f(EYE[0])}, m.y-${f(EYE[1])});
      if (length(e) < .1) {
        float bl = 1.-smoothstep(0.,.04,length((e-vec2(.03,-.035))*vec2(.8,1.3)));
        col = mix(col, vec3(1.,.25,.3), bl*.45*uFace.y);
        vec2 er = vec2(.019,.0205)*(1.+uEye2.z*.2);
        e -= vec2(uEye2.x*side, uEye2.y)*.003;
        float shape = cEll(e, er), ux = e.x/er.x;
        float top = mix(er.y*1.15, -er.y*.25, blink) - ang*(er.y*.55 - er.y*.55*ux)*(1.-blink);
        float bot = mix(-er.y*1.15, -er.y*.25, blink) + ang*er.y*.1*(1.-blink);
        float ap = max(shape, max(e.y-top, bot-e.y));
        float vis = (1.-step(.5,max(hap,hurt)))*(1.-smoothstep(.85,1.,blink));
        float gy = e.y/er.y;
        vec3 ic = mix(uIris2, uIris, smoothstep(-.95,-.2,gy)); ic = mix(ic, uIris3, smoothstep(.2,.95,gy));
        vec2 g = vec2(e.x*side, e.y);
        float gl = cFill(length(g-vec2(er.x*.3, er.y*(.35-ang*.3)))-er.x*.36);
        ic = mix(ic, vec3(1.), gl);
        float inside = cFill(ap)*vis;
        col = mix(col, ink, cFill(ap-.0035)*vis);
        col = mix(col, ic, inside); gEye = inside; gGlint = gl*inside;
        float bow = max(1.-ux*ux*.6, 0.);
        float closed = cFill(max(abs(e.y-(-er.y*.2-bow*.005))-.004*(.4+.6*bow), abs(e.x)-er.x*1.3))*smoothstep(.8,.95,blink)*(1.-step(.5,max(hap,hurt)));
        col = mix(col, ink, max(closed, vExpr(e, .021, .0045, hap, hurt)));
      }
    }
    { // mouth
      vec2 l = vec2(m.x, m.y-${f(MOUTH)});
      if (abs(l.x) < .1 && abs(l.y) < .1) {
        float hp = smoothstep(.3,.7,hap);
        float MW = .046 + .008*op + .006*hp;
        float t = clamp(l.x/MW, -1., 1.);
        float sm = mix(.022, -.012, smoothstep(.3,.9,ang)*(1.-hp));
        float cy = sm*(t*t) - sm*.5;
        float prof = sqrt(max(1.-t*t, 0.));
        float H = .05*op;
        float topY = cy + .006*op*prof, botY = cy - H*pow(prof,.8);
        float d = max(max(l.y-topY, botY-l.y), abs(l.x)-MW);
        float ok = smoothstep(.03,.15,op);
        float ln = cFill(max(abs(l.y-cy)-.0045*(1.-.5*t*t), abs(l.x)-MW));
        float v = clamp((l.y-botY)/max(topY-botY,1e-4),0.,1.);
        vec3 inner = mix(uMouth*1.25, uMouth*.7, smoothstep(.3,1.,v));
        inner = mix(inner, uTongue, cFill((length(vec2(l.x/MW*1.1, (v+.05)*1.35))-.78)*.03));
        col = mix(col, ink, max(ln, cFill(d-.0035)*ok));
        float inM = cFill(d)*ok; col = mix(col, inner, inM); gIn = inM;
      }
    }
  }`;

const rig = flowerRig(G, {
  fall: [-0.3, 0.3, 0.35], slump: 0.08, armMax: 0.75, armFwd: 0.6, k: 0.75, stride: 0.055,
  // a full turn driven by clip time, so it never unwinds as the clip fades out
  twirl: ({ clip: n, k }) => (n === 'intro' ? TAU * smooth(0.08, 0.36, k) : n === 'happy' ? TAU * smooth(0.46, 0.8, k) : 0),
  bloom(ctx) {
    const { B } = ctx;
    const pt = petals.map((P) => ({ P, b: P.bones.map((n) => B[n]), sy: new Spring(90 + P.i * 11, 7, 0.4) }));
    return ({ o, t, dt, mv, gait, vel }, st) => {
      const { dn, live, wig } = st;
      const c = B.crown;
      const shake = Math.sin(wig * 1.2) * (0.05 * o.wag + 0.04 * o.ear);
      rot(c, clamp(o.aux2 * 0.13 + o.fold * 0.12, -0.25, 0.32) + st.lz * 0.2 - mv * 0.05 - dn * 0.1 + Math.sin(t * 1.5) * 0.012 * live,
        Math.sin(wig) * 0.12 * o.wag,
        -st.lx * 0.25 - o.tCurl * 0.14 + shake + Math.sin(gait - 0.8) * 0.05 * mv + Math.sin(t * 1.2) * 0.015 * live + dn * 0.15);
      c.position.y += clamp(st.ly, -0.3, 0.3) * 0.03;
      const sw = clamp(st.sw, -1, 1.5);
      B.cup.scale.set(1 + sw * 0.08, 1 + sw * 0.18, 1 + sw * 0.08);
      B.cup.position.addScaledVector(UP, sw * 0.01);
      for (const F of pt) {
        const { P, b } = F, ph = P.i * 1.7;
        F.sy.v -= vel.y * dt * 6;
        const ly = F.sy.step(0, dt);
        const wave = Math.sin(t * 2 - P.i * 1.256) * 0.018 * live + Math.sin(wig - P.i * 1.256) * (0.06 * o.wag + 0.05 * o.ear) + Math.sin(gait * 2 - P.i) * 0.04 * mv;
        // closing gathers the petals upward like a bud; opening spreads and flattens them
        const close = Math.max(0, -st.op), open = Math.max(0, st.op);
        const front = Math.max(0, P.out.z);
        let lift = close * 0.32 - open * 0.06 + o.flap * 0.12 + wave + ly * 0.5;
        lift += front * Math.max(0, o.aux2) * 0.1 * (1 - clamp(o.fold, 0, 1)); // keep the eyes in view
        lift = Math.max(lift, -0.12 + front * 0.06);
        lift = lerp(lift, P.out.x < -0.3 ? 0.15 : -0.14, dn);
        b[0].quaternion.identity(); b[1].quaternion.identity();
        turn(b[0], P.lift, lift);
        turn(b[1], P.lift, close * 0.18 + open * 0.08 + o.flap * 0.1 + wave * 1.2 + ly * 0.4);
        const k = 1 + open * 0.04 + sw * 0.02;
        b[0].scale.setScalar(k);
      }
    };
  },
});

const anim = flowerAnim({
  cadence: 9.5, energy: 0.9, slow: 1.1, hop: 0.8,
  custom({ anim, clips, fidgets, wind, strike, inhale, exhale, crouch, roar, cheer, land, guard }) {
    // a twirling entrance worthy of a gym leader's ace
    const bud = { ...crouch, sq: 0.18, blink: 1, aux: -1.4, tLift: -0.8 };
    const show = { ...roar, aux: 1.2, glow: 0.5, tLift: 1.2, up: 0.8 };
    clips.intro = clip(1.6, [[0, bud], [0.08, { ...bud, sq: 0.2 }], [0.22, { y: 0.16, sq: -0.08, aux: -0.6, up: 0.7, fy: 0.03, glow: 0.4 }, 'out'], [0.35, { ...land, happy: 0, blush: 0, angry: 0.6, glow: 0.5, aux: 0.2 }, 'in'], [0.48, { ...show, shake: 0.4 }, 'back'], [0.82, { ...show, glow: 0.2, mouth: 0.7 }], [1, {}]]);
    // headbutt with the bloom
    const w2 = { ...wind, twist: -0.15, aux2: -1.2, aux: -0.6 }, s2 = { ...strike, twist: 0.1, aux2: 0.9, lean: 0.28, aux: 0.2, hz: 0.13 };
    const atk = action(0.8, 0.6, w2, s2, { ...s2, hz: 0.08, y: 0, aux2: 1.1, fyR: 0, mouth: 0.6 });
    // shake pollen loose from the bloom
    const i2 = { ...inhale, aux: -1.2, tLift: -0.8, glow: 0.6 }, e2 = { ...exhale, lean: 0.15, aux: 1.3, aux2: 0.8, tLift: 1.4, wag: 1.5, ear: 1, glow: 0.8 };
    const sht = action(1.1, 0.85, i2, e2, { ...e2, hz: 0.04, shake: 0.3, tLift: 0.8 }, [0.28, 0.4, 0.78]);
    clips.attack = atk.slow; clips.shoot = sht.slow; anim.fast = { attack: atk.fast, shoot: sht.fast };
    anim.battle = stance({ hy: -0.012, lean: 0.04, angry: 0.5, aux: 0.3, aux2: -0.3, flap: 0.2, up: 0.35, fw: 0.2, fzL: 0.03, fzR: -0.03, fx: 0.01 });
    anim.windup = stance(w2); anim.strike = stance({ ...s2, y: 0 });
    // hide under the brim
    const g2 = { ...guard, aux: 0.2, aux2: 1.3, flap: -0.8, lean: 0.1 };
    clips.guard = clip(0.9, [[0, {}], [0.2, { ...g2, glow: 0.3 }, 'back'], [0.75, g2], [1, {}]]);
    // petal dance
    const ch = { ...cheer, up: 0.8, wag: 1.5 };
    clips.happy = clip(1.6, [[0, {}], [0.1, land, 'out'], [0.27, { ...ch, glow: 0.3 }, 'out'], [0.45, land, 'in'], [0.63, { ...ch, hr: 0.3, tCurl: 0.6 }, 'out'], [0.8, land, 'in'], [1, {}]]);
    fidgets[3] = clip(2.6, [[0, {}], [0.15, { side: 0.22, tCurl: 0.8, happy: 1, up: 0.6, wag: 1, fyL: 0.03 }], [0.35, { side: -0.22, tCurl: -0.8, happy: 1, up: 0.6, wag: 1, fyR: 0.03 }], [0.55, { side: 0.22, tCurl: 0.8, happy: 1, up: 0.6, wag: 1, fyL: 0.03 }], [0.75, { side: -0.2, tCurl: -0.7, happy: 1, up: 0.5, wag: 1, fyR: 0.03 }], [1, {}]]);
  },
});

export default mon({
  id: 'vileplume', size: 1.95, height: 0.84, radius: 0.5, center: 0.43, res: 0.005, tris: 6000, skinSoft: 0.022, aoReach: 0.1,
  base: { c: 0x5a8cc4, c2: 0x3c5f9e, lo: 0.05, hi: 0.5 },
  colors: {
    petal: { c: 0xf0405a, c2: 0xb81c40 }, blush: 0xff7a86, spot: 0xfff4f0, under: { c: 0xe04a64, c2: 0xb02a48 },
    cup: { c: 0xf6a03a, c2: 0xc8641e }, rim: { c: 0x5a3a30, c2: 0x2e1c1c }, core: { c: 0xe8b48c, c2: 0xb88058 },
  },
  shiny: {
    base: { c: 0x6cbf4a, c2: 0x3f9a3e }, petal: { c: 0xff9a30, c2: 0xd8601a }, blush: 0xffc060, spot: 0xfff8e8, under: { c: 0xe8802a, c2: 0xb04c18 },
    cup: { c: 0xf0b860, c2: 0xc08030 }, rim: { c: 0x3cae4a, c2: 0x1e6a30 }, core: { c: 0xd8b080, c2: 0xa88050 },
  },
  line: 0x1c1a3a, outline: 0x3a1a2c, ao: 0xb8a0c0, glow: 0xffe080,
  shade: { trans: 0.25, spec: 0.015 },
  build, surfaces, rig, glsl, glslFace, glslHead: GLSL_HEAD, anim,
});
