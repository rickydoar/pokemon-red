// Gloom: a drowsy pear-shaped bulb under four speckled buds and four curling orange leaves.
import * as THREE from 'three';
import { mon, clip, V, arr, v3, f, curve, chainW, place, Spring, turn, rot, clamp, smooth, rng, AX, AY, AZ, TAU, enc, tube, blade, GLSL_HEAD, flowerBody, buildFlowerBody, flowerLegs, flowerAnim, flowerRig } from '../families/vileplume.js';

const COL = { bud: 1, spot: 2, leaf: 3, sheen: 4, rib: 5, lip: 6, core: 7, drool: 8 };
const TAG = { skin: 0.2, bud: 0.4, leaf: 0.6, core: 0.8, drool: 1 };

const G = flowerBody({
  y: 0.355, rx: 0.27, ry: 0.225, rz: 0.25, taper: 0.84,
  arm: [[0.24, 0.305, 0.02], [0.305, 0.257, 0.037], [0.365, 0.212, 0.055]], armR: [0.03, 0.035, 0.047],
  hip: [0.1, 0.2, 0], knee: [0.112, 0.125, 0.025], ankle: [0.12, 0.055, 0.01], toe: [0.27, 0.04, 0.08], footR: [0.023, 0.038, 0.048],
});
const CROWN = [0, 0.59, 0];
const EYE = [0.112, 0.44], MOUTH = 0.345, FR = 0.25;

const BUDS = [0, 1, 2, 3].map((i) => {
  const az = (i * TAU) / 4, out = new THREE.Vector3(Math.sin(az), 0, Math.cos(az));
  const c = V(CROWN).addScaledVector(out, 0.148).setY(0.745 + (i === 2 ? 0.015 : i === 0 ? -0.01 : 0));
  return { i, az, out, c, r: [0.142, 0.142, 0.14], bone: 'bud' + i, lift: new THREE.Vector3().crossVectors(out, AY).normalize() };
});

// path: [out, up, sideways] from the crown. face rolls the blade toward the viewer.
const LEAVES = [
  // long leaf on the right that curls under
  { az: -2.05, path: [[0, 0, 0], [0.15, 0.05, 0], [0.32, 0.04, 0.03], [0.46, -0.03, 0.06], [0.54, -0.14, 0.08], [0.54, -0.24, 0.1], [0.48, -0.285, 0.11], [0.425, -0.245, 0.11]], w: 0.12, face: 0.5, tw: 0.5, curl: 1 },
  // long leaf on the left that flicks upward
  { az: 2.1, path: [[0, 0, 0], [0.15, 0.03, 0], [0.32, 0.0, -0.03], [0.45, 0.03, -0.06], [0.53, 0.13, -0.08], [0.54, 0.24, -0.09], [0.5, 0.31, -0.09]], w: 0.12, face: 0.5, tw: -0.5, curl: -1 },
  // two shorter leaves drooping beside the face
  { az: -1.02, path: [[0, 0, 0], [0.14, 0.03, 0], [0.29, -0.005, 0], [0.39, -0.1, -0.01], [0.425, -0.21, -0.03], [0.41, -0.29, -0.05]], w: 0.115, face: 0.35, tw: -0.4, curl: 0.5 },
  { az: 1.02, path: [[0, 0, 0], [0.14, 0.03, 0], [0.29, -0.005, 0], [0.39, -0.1, 0.01], [0.425, -0.21, 0.03], [0.41, -0.29, 0.05]], w: 0.115, face: 0.35, tw: 0.4, curl: 0.5 },
];
const JOINTS = [0.12, 0.4, 0.68];
const leaves = LEAVES.map((L, i) => {
  const out = new THREE.Vector3(Math.sin(L.az), 0, Math.cos(L.az)), side = new THREE.Vector3(out.z, 0, -out.x);
  const root = V(CROWN).setY(0.615);
  const c = curve(L.path.map(([r, y, s]) => root.clone().addScaledVector(out, r + 0.03).addScaledVector(side, s).setY(root.y + y)));
  const up = new THREE.Vector3(out.x * 0.3, 1, out.z * 0.3).lerp(new THREE.Vector3(out.x * 0.3, 0.1, 1), L.face).normalize();
  return { ...L, i, out, c, up, bones: JOINTS.map((_, j) => `lf${i}_${j}`), lift: new THREE.Vector3().crossVectors(out, AY).normalize() };
});
const profile = (t, curl) => {
  const rise = 0.3 + 0.7 * Math.sin(Math.min(1, t / 0.4) * Math.PI / 2);
  const fall = t < 0.4 ? 1 : Math.pow(Math.max(0, 1 - (t - 0.4) / 0.6), curl === 1 ? 1.1 : 0.85);
  return rise * fall;
};

let drool;
function onFace(S, x, y, off = 0) { const a = x / FR; return S.surf([0, y, 0], [Math.sin(a), 0, Math.cos(a)], off); }

function build(S) {
  buildFlowerBody(S, G);
  S.bone('crown', 'hips', CROWN);
  for (const B of BUDS) S.bone(B.bone, 'crown', arr(V(CROWN).addScaledVector(B.out, 0.06).setY(0.65)));
  for (const L of leaves) L.bones.forEach((b, j) => S.bone(b, j ? L.bones[j - 1] : 'crown', arr(L.c.getPointAt(JOINTS[j]))));
  const top = V(onFace(S, 0.06, MOUTH - 0.004, 0.0));
  drool = [top, V(onFace(S, 0.062, MOUTH - 0.04, 0.007)), V(onFace(S, 0.06, MOUTH - 0.085, 0.008)), V(onFace(S, 0.058, MOUTH - 0.125, 0.01))];
  S.bone('drip', 'hips', arr(top)); S.bone('drip2', 'drip', arr(drool[2]));
  S.eyes({ at: [0, -5, 0], n: [0, 0, 1], w: 0.02, h: 0.025, color: 0xe8323c, color2: 0xff8a70, color3: 0x8a1028 });
  S.mouth({ at: onFace(S, 0, MOUTH), none: true, inside: 0x7a2440, tongue: 0xff9aa6 });
}

function surfaces(X) {
  flowerLegs(X, G, TAG.skin);
  // stalk and the orange heart between the buds
  const M = place([0, 0.54, 0], [0, 1, 0]);
  X.lathe([[0.08, 0], [0.12, 0.05], [0.15, 0.1], [0.13, 0.16], [0.08, 0.2], [0, 0.21]], 16, M, () => ({ w: [['crown', 1]], tag: TAG.leaf, d: [0.5, 0.05, 0, 0], ao: 0.5 }), { nv: 6 });
  X.lathe([[0.1, 0.17], [0.105, 0.23], [0.08, 0.28], [0.04, 0.305], [0, 0.31]], 20, M, (v) => ({ w: [['crown', 1]], tag: TAG.core, d: [v], ao: 0.6 + 0.4 * v }), { nv: 8 });

  for (const B of BUDS) {
    const q = new THREE.Quaternion().setFromAxisAngle(AY, B.az).multiply(new THREE.Quaternion().setFromAxisAngle(AX, 0.35));
    X.ball(B.c, B.r, 24, 16, (d) => ({ w: [['crown', 0.25 * smooth(-0.3, -1, d.y)], [B.bone, 1 - 0.25 * smooth(-0.3, -1, d.y)]], tag: TAG.bud, tag2: B.i / 3, d: [enc(d.x), enc(d.y), enc(d.z)], ao: 0.55 + 0.45 * smooth(-0.8, 0.3, d.z + d.y * 0.5) }), q);
  }

  for (const L of leaves) {
    blade(X, L.c, {
      nu: 5, nv: L.i < 2 ? 28 : 20, up: L.up, twist: (t) => L.tw * t,
      w: (t) => L.w * profile(t, L.curl), th: (t) => (0.016 * (1 - t * 0.7) + 0.003) * Math.min(1, 0.35 + profile(t, L.curl) * 1.5),
      fold: (s, t, w) => -0.38 * w * s * s + 0.08 * w,
      attr: (u, t, top) => ({
        w: t < JOINTS[0] ? [['crown', 1 - t / JOINTS[0]], [L.bones[0], t / JOINTS[0] + 0.002]] : chainW(L.bones, JOINTS, t, 0.12),
        tag: TAG.leaf, d: [enc(u), t, top ? 1 : 0, L.i / 3], ao: 0.45 + 0.55 * smooth(0.05, 0.3, t) - (top ? 0 : 0.06),
      }),
    });
  }

  // drool: one long drip and a shorter one beside it
  const wD = (t) => chainW(['drip', 'drip2'], [0, 0.6], t, 0.25);
  tube(X, curve(drool), 12, 14, [0, 0, 1], (t) => { const r = 0.015 - 0.004 * Math.sin(t * 3.1) + 0.005 * smooth(0.55, 1, t); return [r, r * 0.55]; }, (t) => ({ w: wD(t), tag: TAG.drool, d: [t] }));
  const side = new THREE.Vector3(0.02, 0, -0.008);
  const d2 = [drool[0].clone().add(side.clone().multiplyScalar(0.6)), drool[1].clone().add(side), drool[1].clone().lerp(drool[2], 0.6).add(side)];
  tube(X, curve(d2), 10, 8, [0, 0, 1], (t) => { const r = 0.01 + 0.004 * smooth(0.5, 1, t); return [r, r * 0.7]; }, () => ({ w: [['drip', 1]], tag: TAG.drool, d: [0.3] }));
}

function budSpots() {
  const R = rng(44); let out = '';
  for (let b = 0; b < 2; b++) {
    out += b ? 'else {' : 'if (vAux.w < .2 || (vAux.w > .5 && vAux.w < .8)) {';
    const pts = [[0.12, 0.3, 0.17], [-0.42, 0.42, 0.11], [0.55, -0.12, 0.12], [-0.3, -0.15, 0.12], [0.15, -0.5, 0.08], [-0.05, 0.8, 0.1], [0.7, 0.5, 0.1], [-0.75, 0.05, 0.09]];
    for (const [x, y, r] of pts) {
      const xx = (b ? -x : x) + (R() - 0.5) * 0.15, yy = y + (R() - 0.5) * 0.12, d = new THREE.Vector3(xx, yy, Math.sqrt(Math.max(0.05, 1 - xx * xx - yy * yy))).normalize();
      out += `sd = min(sd, length(d-${v3(d)})-${f(r * (0.85 + R() * 0.3))});`;
    }
    out += '}\n';
  }
  return out;
}

const glsl = /* glsl */`
  vec3 skin = mix(uPal2[0], uPal[0], smoothstep(uMat[0].z, uMat[0].w, p.y)); col = skin; gGlow = 0.; gSpec = 0.;
  float tag = vAux.z;
  if (tag < .3) {
    col *= mix(1., .72, smoothstep(.48,.62,p.y));
  } else if (tag < .5) {
    vec3 d = normalize(vP0.xyz*2.-1.);
    float sd = 9.;
    ${budSpots()}
    sd += (vNoise(d.xy*9.+d.z*5.)-.5)*.07;
    vec3 bc = mix(uPal2[${COL.bud}], uPal[${COL.bud}], smoothstep(-.8,.6,d.y));
    float sp = cFill(sd*.13);
    col = mix(bc, uPal[${COL.spot}], sp*.95);
    gSpec = .04;
    gGlow = uFace.z*.5*sp;
  } else if (tag < .7) {
    float u = vP0.x*2.-1., v = vP0.y, topS = smoothstep(.3,.7,vP0.z), id = vP0.w, au = abs(u);
    vec3 lc = mix(uPal2[${COL.leaf}], uPal[${COL.leaf}], smoothstep(.1,.7,v));
    lc *= .96 + .07*fract(id*2.3+.2);
    lc *= mix(.92, 1.05, smoothstep(-.06,.06,u));
    float band = smoothstep(.15,.45,u)*(1.-smoothstep(.55,.85,u))*smoothstep(.25,.45,v)*(1.-smoothstep(.65,.85,v));
    lc = mix(lc, uPal[${COL.sheen}], band*.3*topS);
    float mw = mix(.06,.012,smoothstep(.05,.9,v));
    float rib = cFill((au-mw)*.1)*(1.-smoothstep(.8,.95,v));
    lc = mix(lc, uPal[${COL.rib}], rib*.45);
    lc = mix(mix(lc, uPal2[${COL.sheen}], .45), lc, topS);
    gIn = .12*(1.-topS);
    lc *= mix(.72, 1., smoothstep(0.,.3,v));
    col = lc; gSpec = .03*topS;
    gGlow = uFace.z*.3*smoothstep(.2,1.,v)*(.6+.4*sin(v*10.-uFace.w*9.));
  } else if (tag < .9) {
    col = mix(uPal2[${COL.core}], uPal[${COL.core}], smoothstep(.1,.9,vP0.x));
    gGlow = uFace.z*.6; gSpec = .04;
  } else {
    col = mix(uPal[${COL.drool}], uPal2[${COL.drool}], smoothstep(.2,1.,vP0.x)*.6);
    gIn = .6; gSpec = .2;
  }`;

const glslFace = /* glsl */`
  if (p.z > .08) {
    vec2 m = vec2(atan(p.x, p.z)*${f(FR)}, p.y);
    float blink=uEye.x, ang=uEye.y, hap=uEye.z, hurt=uEye.w, op=uFace.x;
    vec3 ink = uLine*.6;
    { // eyes
      vec2 e = vec2(abs(m.x)-${f(EYE[0])}, m.y-${f(EYE[1])});
      if (length(e) < .12) {
        float bl = 1.-smoothstep(0.,.045,length((e-vec2(.035,-.04))*vec2(.8,1.3)));
        col = mix(col, vec3(1.,.25,.3), bl*.4*uFace.y);
        float expr = step(.5,max(hap,hurt));
        // drowsy arcs: high at the inner corner, sweeping down and out; anger flips the slope
        float a = smoothstep(.2,.8,ang);
        vec2 A = mix(vec2(-.068,.036), vec2(-.064,-.014), a), C = mix(vec2(-.05,-.036), vec2(0.,-.014), a), Bp = mix(vec2(.072,-.014), vec2(.07,.034), a);
        C.y -= blink*.006;
        float ln = cFill(vArc(e, A, C, Bp, .0068))*(1.-expr);
        // a startled peek
        float pk = smoothstep(.3,.9,uEye2.z)*(1.-expr)*(1.-blink);
        vec2 er = vec2(.026,.03*max(pk,.05));
        float pe = cEll(e-vec2(0.,-.004), er);
        col = mix(col, ink, max(ln*(1.-pk), cFill(pe-.004)*step(.05,pk)));
        vec3 ic = mix(uIris2, uIris, smoothstep(-.03,.0,e.y)); ic = mix(ic, uIris3, smoothstep(.0,.03,e.y));
        float gl = cFill(length(vec2(e.x*side, e.y)-vec2(.008,.008))-.008);
        float ins = cFill(pe)*step(.05,pk);
        col = mix(col, mix(ic, vec3(1.), gl), ins); gEye = ins; gGlint = gl*ins;
        col = mix(col, ink, vExpr(e, .036, .006, hap, hurt));
      }
    }
    { // lips
      vec2 l = vec2(m.x, m.y-${f(MOUTH)});
      if (abs(l.x) < .2 && abs(l.y) < .14) {
        float hp = smoothstep(.3,.7,hap);
        float W = .1 + .01*op - .012*hp;
        float t = clamp(l.x/W, -1., 1.);
        float bend = mix(-.026, .022, hp) - .006*ang*(1.-hp);
        float cy = bend*(t*t) - bend*.4 + .004*sin(t*3.)*(1.-hp)*.6;
        float prof = sqrt(max(1.-t*t, 0.));
        float H = .004 + .036*op;
        float gap = H*pow(prof, .7);
        float yy = l.y - cy;
        // inner opening
        float inD = max(abs(yy + gap*.25) - gap*.75 - .002, abs(l.x)-W);
        inD = max(inD, (abs(l.x)-W*.92));
        // lip ring
        float lipT = .023 - .004*op;
        vec2 lc = vec2(clamp(l.x,-W,W), 0.);
        float tt = lc.x/W; float lcy = bend*(tt*tt) - bend*.4 + .004*sin(tt*3.)*(1.-hp)*.6;
        float lg = H*pow(sqrt(max(1.-tt*tt,0.)), .7);
        float dy = l.y - lcy + lg*.25;
        float ring = length(vec2(l.x-lc.x, max(abs(dy)-lg*.75, 0.))) - lipT;
        vec3 lipC = mix(uPal2[${COL.lip}], uPal[${COL.lip}], smoothstep(-.02,.015,dy));
        lipC = mix(lipC, vec3(1.), (1.-smoothstep(.0,.006,abs(dy-lg*.75-.011)))*(1.-smoothstep(.3,.7,abs(t)))*.3);
        col = mix(col, uPal2[${COL.lip}]*.5, cFill(ring-.004)*.85);
        col = mix(col, lipC, cFill(ring));
        float slit = cFill(length(vec2(l.x-clamp(l.x,-W*.9,W*.9), yy))-.0045);
        float v = clamp((yy+gap)/max(gap*1.5,1e-4),0.,1.);
        vec3 inner = mix(uMouth*1.3, uMouth*.7, smoothstep(.3,1.,v));
        inner = mix(inner, uTongue, cFill((length(vec2(l.x/W*1.3, (v+.05)*1.4))-.8)*.03));
        float inM = cFill(inD)*smoothstep(.03,.15,op);
        col = mix(col, mix(uMouth, uPal2[${COL.lip}], .35)*.8, slit);
        col = mix(col, inner, inM); gIn = inM*.8;
      }
    }
  }`;

const rig = flowerRig(G, {
  fall: [-0.55, 0.35, 0.4], slump: 0.09, armMax: 1.05, feetFwd: 0.1,
  bloom(ctx) {
    const { B } = ctx;
    const lf = leaves.map((L) => ({ L, b: L.bones.map((n) => B[n]), sx: new Spring(80 + L.i * 12, 7, 0.5), sz: new Spring(80 + L.i * 10, 7, 0.5), sy: new Spring(90 + L.i * 9, 7, 0.5) }));
    return ({ o, t, dt, mv, gait, vel }, st) => {
      const { dn, live, wig } = st;
      rot(B.crown, o.aux2 * 0.12 + o.fold * 0.08 - mv * 0.08 + st.lz * 0.3, 0, -st.lx * 0.3 - o.tCurl * 0.15 - dn * 0.1);
      for (const D of BUDS) {
        const b = B[D.bone], ph = D.i * 1.6;
        b.quaternion.identity();
        turn(b, D.lift, -st.op * 0.07 + Math.sin(t * 2 + ph) * 0.012 * live + Math.sin(wig + ph) * 0.04 * (o.wag + o.ear));
        const k = 1 + clamp(st.sw, -1, 1.4) * 0.06 + Math.sin(t * 2.2 + ph) * 0.012 * live;
        b.scale.setScalar(k);
      }
      for (const F of lf) {
        const { L, b } = F, ph = L.i * 1.9, front = L.i > 1;
        F.sx.v -= vel.x * dt * 8; F.sz.v -= vel.z * dt * 8; F.sy.v -= vel.y * dt * 8;
        const lx = F.sx.step(0, dt), lz = F.sz.step(0, dt), ly = F.sy.step(0, dt);
        const sway = Math.sin(t * 1.7 + ph) * 0.04 * live + Math.sin(wig + ph) * (0.12 * o.wag + 0.05 * o.ear + 0.06 * mv);
        const bob = Math.sin(t * 2.3 + ph * 1.3) * 0.03 * live + Math.sin(gait * 2 - 1 + ph * 0.3) * 0.07 * mv + Math.sin(wig * 1.3 + ph) * 0.07 * o.ear;
        const arms = clamp(o[L.out.x > 0 ? 'upL' : 'upR'] - 0.3, 0, 1);
        const tuck = dn * (front ? 0.25 : 0.1);
        const spread = clamp(o.flap * 0.22 + st.op * 0.12, -0.2, 0.35) * live + (front ? arms * 0.25 : arms * 0.1);
        for (let j = 0; j < 3; j++) {
          const k = [0.9, 0.6, 0.6][j], bn = b[j]; bn.quaternion.identity();
          const lag = j ? Math.sin(wig + ph - j * 0.9) * (0.1 * o.wag + 0.05 * o.ear) + Math.sin(t * 1.7 + ph - j) * 0.035 * live : sway;
          turn(bn, L.lift, clamp((spread + bob + ly * 0.7) * k, -0.18, 0.4) - (j ? o.fold * 0.08 : 0) + tuck * (j ? 0.5 : 1));
          turn(bn, AY, lag * k - (front ? Math.sign(L.out.x) * o.fold * 0.12 : 0));
          turn(bn, AX, (lz * 0.6 + o.aux2 * (front ? 0.02 : 0.08)) * k);
          turn(bn, AZ, -lx * 0.7 * k);
        }
      }
      // drool sways and stretches
      // the drip slides down with the lower lip and shortens while the mouth is open
      const open = clamp(o.mouth, 0, 1.2), stretch = (1 + Math.sin(t * 1.6) * 0.06 * live) * (1 - 0.45 * Math.min(open, 1)) * (1 - dn * 0.3);
      B.drip.scale.set(1, stretch, 1);
      B.drip.position.y -= open * 0.03; B.drip.position.z += open * 0.004;
      rot(B.drip, -Math.max(0, -st.lz) * 0.4 + open * 0.05, 0, st.lx * 0.5 + Math.sin(t * 2.1) * 0.05 * live);
      rot(B.drip2, 0, 0, st.lx * 0.6 + Math.sin(t * 2.1 - 1) * 0.08 * live);
    };
  },
});

const anim = flowerAnim({
  cadence: 10, energy: 0.8, slow: 1.05,
  custom({ clips, fidgets, crouch, roar }) {
    // Gloom wakes slowly, then lets out a groggy wail
    clips.intro = clip(1.4, [[0, { ...crouch, sq: 0.18, blink: 1, aux: -1.2 }], [0.15, { ...crouch, side: 0.15 }], [0.3, { y: 0.1, sq: -0.08, aux: 1, flap: 0.7, wide: 1, mouth: 0.6, up: 1, fy: 0.03 }, 'out'], [0.44, { hy: -0.03, sq: 0.12, flap: -0.4, up: 0.2, angry: 0.6 }, 'in'], [0.58, { ...roar, shake: 0.4, side: 0.12 }, 'back'], [0.7, { ...roar, side: -0.12, shake: 0.3 }], [0.84, { ...roar, side: 0.05, mouth: 0.8 }], [1, {}]]);
    // dozes off and jolts awake
    fidgets[3] = clip(3.2, [[0, {}], [0.3, { lean: 0.2, hp: 0.3, side: 0.12, flap: -0.6, up: -0.2, mouth: 0.2 }], [0.6, { lean: 0.3, hp: 0.4, side: 0.18, flap: -0.8, up: -0.3, mouth: 0.4, hy: -0.015 }], [0.68, { y: 0.05, lean: -0.15, wide: 1, up: 0.8, flap: 0.6, mouth: 0.5 }, 'out'], [0.8, { wide: 1, up: 0.5, flap: 0.3 }, 'in'], [1, {}]]);
  },
});

export default mon({
  id: 'gloom', size: 1.38, height: 0.95, radius: 0.42, center: 0.47, res: 0.005, tris: 6000, skinSoft: 0.022, aoReach: 0.1,
  base: { c: 0x5a8cc4, c2: 0x3c5f9e, lo: 0.05, hi: 0.55 },
  colors: {
    bud: { c: 0xb8604a, c2: 0x8a3c34 }, spot: 0xfff2ea, leaf: { c: 0xf58a2c, c2: 0xc8541e }, sheen: { c: 0xffc46a, c2: 0xe89a5a },
    rib: 0xa8401a, lip: { c: 0xc4a8e8, c2: 0x9a7cc8 }, core: { c: 0xffa030, c2: 0xd8601c }, drool: { c: 0xf4fbff, c2: 0xb8d8f0 },
  },
  shiny: {
    base: { c: 0x6cbf4a, c2: 0x3f9a3e }, bud: { c: 0xb88a3c, c2: 0x86602a }, spot: 0xfffbe8, leaf: { c: 0xf8d030, c2: 0xd89a18 },
    sheen: { c: 0xfff09a, c2: 0xf0d070 }, rib: 0xb07a10, lip: { c: 0xff9a50, c2: 0xe0682c }, core: { c: 0xffd83a, c2: 0xe0a020 },
  },
  line: 0x1c1a3a, outline: 0x2a2236, ao: 0xb0a8d0, glow: 0xd8a0ff,
  shade: { trans: 0.25, spec: 0.015 },
  build, surfaces, rig, glsl, glslFace, glslHead: GLSL_HEAD, anim,
});
