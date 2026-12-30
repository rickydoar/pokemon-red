// Gastly: a dark, fanged orb wrapped in a churning cloud of gas.
import * as THREE from 'three';
import { shader, QUALITY } from '../../shared.js';
import { ghost, clip, gen, ch, battle, windup, strike, moves, scalePose, envelope, clamp, lerp, smooth, damp, arr, TAU, f,
  wrap, ghostEye, grin, tongueBones, tongueGeo, poseTongue, bodyRig, cards, FX_BLEND, FX_OUT, FX_LIGHT, wisps } from '../families/gengar.js';

const R = 0.3, C = [0, 0.3, 0], HOVER = 0.34, GAS = 0.5, PUFFS = QUALITY.low ? 8 : 14;
let T = null;

const onOrb = (x, y, r = R) => { const a = x / R, el = Math.asin(clamp(y / R, -0.99, 0.99)); return new THREE.Vector3(Math.sin(a) * Math.cos(el) * r, C[1] + Math.sin(el) * r, Math.cos(a) * Math.cos(el) * r); };
const EX = 0.19, EY = 0.05, TIPB = [0.18, 0.15];

function build(S, def) {
  S.bone('hips', 'root', C);
  S.ball(C, R);
  const mouthAt = arr(onOrb(0, -0.19));
  S.mouth({ at: mouthAt, n: [0, 0, 1], none: true });
  T = tongueBones(S, 'hips', [0, mouthAt[1] - 0.01, mouthAt[2] - 0.015], 0.17, 0.055);

  def.glsl = /* glsl */`
    if (vP0.x < .5) { col = mix(uPal2[1], uPal[1], smoothstep(.0,1.,vAux.x)); col = mix(col, uPal2[1]*.7, cLayer(vP0.y)); gRim = 0.; gSpec = .15; }
    else {
      vec3 n_ = normalize(p-vec3(0.,${f(C[1])},0.));
      float sh = 1.-smoothstep(.0,.6,length(n_-normalize(vec3(.3,.85,.4))));
      col += uPal[0]*sh*.7;
    }`;
  def.glslFace = /* glsl */`
  if (p.z > -.12) {
    vec3 mn_ = normalize(p-vec3(0.,${f(C[1])},0.)); vec3 mf_ = vec3(0.,${f(-Math.sin(0.62))},${f(Math.cos(0.62))}); vec3 mu_ = vec3(0.,mf_.z,-mf_.y); vec2 m = vec2(atan(mn_.x, dot(mn_,mf_)+1e-5), asin(clamp(dot(mn_,mu_),-1.,1.)))*${f(R)};
    if (abs(m.x) < .28 && abs(m.y) < .2) ${grin({
      w: 0.15, rise: 0.045, depth: 0.045, open: 0.04, p: 2.0, q: 2.0, rr: 0.55, lift: 0.2, narrow: 0.1, fangAt: 0.58, line: 0.004, tick: 0.015,
      body: `mc = mix(uTongue, uMouth, smoothstep(.1, 1., v));`,
      after: `
        vec2 fp = vec2(abs(m.x)-fangX, m.y-fangY);
        float fd = max(cTri(fp, vec2(-.022,.03), vec2(.022,.03), vec2(-.003,-.048))-.002, m.y-top-.001);
        col = mix(col, uLine, cFill(fd-.004)); float fk = cFill(fd); col = mix(col, vec3(.97,.96,1.), fk); gIn = max(gIn, fk);`,
    })}
    ${wrap('e', 0, C[1] + EY, R, 'q')}
    e.x -= ${f(EX)};
    if (length(e) < .36) ${ghostEye({
      a: [-0.15, -0.08], b: TIPB, dep: 0.195, skew: 0.8, full: 0.55, sag: 0.015,
      pup: [-0.055, -0.06, 0.012, 0.023], line: 0.004, brow: 0.006, ext: 0.012, expr: 0.085, exprAt: [-0.01, -0.04], look: 0.02, glare: 'uAura',
      fill: `ec = mix(uWhite*vec3(.74,.72,.9), uWhite, smoothstep(.0, .3, gy));`,
    })}
  }`;
}

// ---------- gas ----------
const GAS_VS = /* glsl */`
attribute vec3 aCorner; attribute vec4 aSeed;
uniform vec4 uG;   // time, size, flare, alpha
uniform vec4 uLag; // world-space trail, floor height
varying vec2 vQ; varying vec3 vW; varying vec4 vI; varying vec2 vSun;
void main(){
  float S = length(modelMatrix[0].xyz)*uG.y;
  vec3 o = modelMatrix[3].xyz;
  vec3 toCam = normalize(cameraPosition-o+vec3(0.,0.,1e-5));
  vec3 rt = vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x), up = vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y);
  vec3 L = normalize(uSunDir); vSun = vec2(dot(L,rt), dot(L,up));
  float i = aCorner.z, t = uG.x;
  vec3 c; float sz;
  if (i < .5) { // the main cloud, held behind the orb
    c = o - toCam*.1*S + uLag.xyz*S*.5;
    sz = ${f(GAS * 1.5)};
    vI = vec4(0., 0., 0., 1.);
  } else if (i < ${f(PUFFS + 0.5)}) { // billows spread through depth around the orb
    float k = (i-.5)/${f(PUFFS)};
    float y = 1.-2.*k, rr = sqrt(max(1.-y*y,0.)), a = i*2.39996 + t*.25;
    vec3 d = vec3(cos(a)*rr, y*.9, sin(a)*rr);
    float face = dot(d, toCam);
    c = o + d*${f(GAS * 0.78)}*S*(1.+.06*sin(t*1.5+i)) + uLag.xyz*S*.7;
    sz = (.13+.06*aSeed.x)*(1.+uG.z*.2);
    vI = vec4(1., 0., aSeed.z*10., 1.-smoothstep(-.1,.45,face));
  } else { // loose puffs drifting off the rim
    float ph = t*(.16+aSeed.x*.1)+aSeed.y*7.; float l = fract(ph), cyc = floor(ph);
    float ang = aSeed.z*6.2832+cyc*2.4+l*.7;
    float rad = ${f(GAS)}*(1.+.3*l);
    vec3 d = rt*cos(ang) + up*sin(ang);
    c = o + (d*rad - toCam*(.05+.2*aSeed.x))*S + uLag.xyz*S*(.6+l);
    sz = (.045+.045*aSeed.w)*sin(l*3.14159);
    vI = vec4(2., l, aSeed.z*10., 1.);
  }
  vec3 w = c + (rt*aCorner.x + up*aCorner.y)*sz*S;
  // room below the orb, in card units, so the cloud can flatten onto the floor
  if (i < .5) vI.w = max(o.y-uLag.w, .05)/(sz*S*max(up.y,.3));
  else vI.w *= smoothstep(0., sz*S+1e-3, c.y-uLag.w);
  vQ = aCorner.xy; vW = w;
  gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
}`;
const GAS_FS = /* glsl */`
${FX_LIGHT}
uniform vec4 uG; uniform vec3 uC0, uC1, uC2; uniform vec4 uFl;
varying vec2 vQ; varying vec3 vW; varying vec4 vI; varying vec2 vSun;
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float cloud(vec2 p, float t){
  float d = length(p)-.5;
  for (int i = 0; i < 12; i++) {
    float fi = float(i), h = hdHash(vec2(fi, 1.)), h2 = hdHash(vec2(fi+7., 2.));
    float a = fi*.5236 + (h-.5)*.35 + t*.1;
    float rad = .52 + .06*h2 + .025*sin(t*1.3+fi*2.) + uG.z*.04;
    float r = .1 + .06*h + .02*sin(t*1.7+fi);
    d = smin(d, length(p-vec2(cos(a),sin(a))*rad)-r, .06);
  }
  vec2 q = p*.5 + vec2(.37, -t*.025);
  float n = texture2D(uNoise, q).r-.5, n2 = texture2D(uNoise, q*2.3+vec2(t*.03,0.)).g-.5, n3 = texture2D(uNoise, q*1.8).b-.4;
  return d + n*.14 + n2*.09 - n3*.07;
}
void main(){
  float t = uG.x; vec2 p = vQ; float d; float a; vec3 c;
  float r = length(p);
  if (vI.x < .5) {
    float lim = vI.w*.92;
    if (p.y < 0. && lim < .75) { float k = .75/max(lim,.3); p.y *= k; }
    d = cloud(p, t);
    float aa = max(fwidth(d), .004)+.012;
    a = (1.-smoothstep(-aa, aa+.03, d))*.9;
    float lit = clamp(.5 + dot(p, vSun)*1.3, 0., 1.);
    float sw = texture2D(uNoise, p*.45+vec2(t*.02, .3)).g;
    c = mix(uC0, uC1, smoothstep(.38,.64,r+(sw-.5)*.25));
    c = mix(c, uC2, smoothstep(-.08,-.015,d)*(.15+.45*lit));
    c *= .9+.2*lit;
    a *= 1.-smoothstep(.88,1.,r);
  } else {
    float n = texture2D(uNoise, p*.18+vI.z+t*.01).r;
    d = r - (.62+(n-.5)*.6);
    float lit = clamp(.5 + dot(p, vSun)*.8, 0., 1.);
    if (vI.x < 1.5) { a = (1.-smoothstep(-.35,.3,d))*.55*vI.w; c = mix(uC0, uC1, .55+.45*lit); }
    else { a = (1.-smoothstep(-.12,.15,d))*.75*vI.w; c = mix(uC1, uC2, .25+n*.3); }
    a *= 1.-smoothstep(.8,1.,r);
  }
  c = c*fxLight() + uC1*uG.z*.15;
  c += uFl.rgb*uFl.a*.5;
  c = hdFog(c, vW);
  a *= uG.w;
  if (a < .01) discard;
  gl_FragColor = vec4(c, a);
  ${FX_OUT}
}`;

function makeGas(shiny) {
  const g = cards(1 + PUFFS + Math.round(7 * Math.min(1, QUALITY.k)), 11);
  // draw the billows before the main cloud
  const I = g.index.array, tmp = I.slice(0, 6), n = PUFFS * 6; I.copyWithin(0, 6, 6 + n); I.set(tmp, n);
  const pal = shiny ? [0x34448e, 0x6280c8, 0xa4c4ff] : [0x52307e, 0x8e5cbc, 0xc894ee];
  const u = { uG: { value: new THREE.Vector4(0, 1, 0, 1) }, uLag: { value: new THREE.Vector4(0, 0, 0, -1e3) }, uFl: { value: new THREE.Vector4() },
    uC0: { value: new THREE.Color(pal[0]) }, uC1: { value: new THREE.Color(pal[1]) }, uC2: { value: new THREE.Color(pal[2]) } };
  const mat = shader({ uniforms: u, vertexShader: GAS_VS, fragmentShader: GAS_FS, ...FX_BLEND });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 6;
  return { mesh, u, dispose() { g.dispose(); mat.dispose(); } };
}

// ---------- animation ----------
const crouch = { y: -0.08, lean: 0.2, sq: 0.12, flare: -0.6 };
const wind = { z: -0.12, y: 0.04, lean: -0.3, sq: 0.12, angry: 1, mouth: 0.4, flare: -0.4, glare: 0.5 };
const bite = { z: 0.2, lean: 0.2, sq: -0.1, angry: 1, mouth: 1.2, flare: 1, glare: 0.6, lick: 1 };
const inhale = { y: 0.08, z: -0.08, lean: -0.3, grow: 0.08, angry: 0.8, mouth: 0.4, glow: 0.5, glare: 1, fx: 1, flare: -0.5 };
const blow = { y: 0.05, z: 0.1, lean: 0.25, hp: -0.15, grow: -0.04, angry: 1, mouth: 1.3, shake: 0.5, glow: 0.6, glare: 1, fx: 1, flare: 1.2 };
const M = moves({ wind, hit: bite, follow: { ...bite, z: 0.15, sq: 0.05, mouth: 0.7, lick: 0.8 }, inhale, blow, after: { ...blow, z: 0.07, shake: 0.2, grow: 0 } });
const hit = { z: -0.12, sq: 0.16, lean: -0.4, hr: 0.35, hurt: 1, mouth: 0.8, flare: 1 };
const joy = { happy: 1, mouth: 1 };
const air = { ...joy, y: 0.15, sq: -0.1, lean: -0.2, flare: 0.8 };
const land = { ...joy, y: -0.06, sq: 0.14, flare: -0.3 };
const ko = { down: 1, tilt: -0.25, roll: 0.45, sq: 0.1, blink: 1, mouth: 0.6, flare: 0 };
const guard = { y: -0.04, sq: 0.1, grow: -0.08, lean: 0.2, angry: 1, blink: 0.4, flare: -0.8 };
const cackle = (k, e, n = 6) => { const b = Math.abs(Math.sin(k * Math.PI * n)), s = Math.sin(k * TAU * 1.5); return { ...scalePose({ lean: -0.3, angry: 0.6, flare: 0.5 }, e), mouth: (0.5 + 0.7 * b) * e, y: 0.05 * b * e, sq: (0.06 - 0.1 * b) * e, hr: s * 0.25 * e }; };

const clips = {
  ...M.clips,
  intro: clip(1.3, [[0, { grow: -0.7, blink: 1, flare: 1.2, whirl: 0 }], [0.3, { grow: 0.05, y: 0.08, whirl: 1, glare: 1, wide: 1, flare: 1, fx: 1 }, 'out'], [0.42, { ...crouch, whirl: 1, angry: 1 }],
    [0.58, { whirl: 1, lean: -0.25, grow: 0.08, mouth: 1.2, angry: 1, glare: 1, fx: 0.8, shake: 0.5, flare: 1 }, 'back'], [0.82, { whirl: 1, lean: -0.2, mouth: 0.9, angry: 1, glare: 0.6, shake: 0.2, flare: 0.5 }], [1, { whirl: 1 }]]),
  charge: gen(1.1, 22, (k) => { const e = smooth(0, 0.25, k); return { angry: e, lean: -0.1 * e, y: 0.08 * e, glow: k, glare: k * 1.2, fx: e, shake: 0.2 + 0.7 * k, mouth: 0.3 + 0.6 * k, grow: 0.08 * k, flare: k }; }),
  hit: clip(0.6, [[0, { ...hit, z: -0.03, sq: 0.2 }], [0.18, hit, 'snap'], [0.5, { z: -0.04, lean: 0.15, hr: -0.25, hurt: 1, mouth: 0.4 }], [0.75, { angry: 0.8 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [[0, hit], [0.2, { ...hit, z: -0.06, hr: 0.45 }, 'out'], [0.42, { hr: -0.4, blink: 0.6, mouth: 0.5, down: 0.2, flare: -0.3 }],
    [0.75, { ...ko, sq: 0.16 }, 'in'], [0.87, { ...ko, y: 0.05 }, 'out'], [1, ko, 'in']], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.08, { wide: 0.8, sq: -0.05 }], [0.22, { ...guard, sq: 0.15, glow: 0.4 }, 'back'], [0.78, guard], [1, {}]]),
  happy: clip(1.4, [[0, {}], [0.1, land, 'out'], [0.3, { ...air, hr: 0.35, x: 0.06 }, 'out'], [0.46, land, 'in'], [0.64, { ...air, hr: -0.35, x: -0.06 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: gen(1.3, 26, (k) => { const e = envelope(k); return { lick: e, mouth: e, wink: e, hr: 0.35 * e, lean: 0.15 * e, x: Math.sin(k * 14) * 0.04 * e, flare: 0.5 * e }; }),
};
const fidgets = [
  gen(2.4, 48, (k) => cackle(k, envelope(k), 10)),
  gen(2.4, 36, (k) => { const e = envelope(k, 0.2, 0.8); return { lick: e, mouth: 0.8 * e, hr: 0.25 * e + Math.sin(k * 12) * 0.1 * e, wink: e }; }),
  // a giddy spin
  clip(1.8, [[0, {}], [0.15, land], [0.6, { ...air, whirl: 1 }], [0.8, { ...land, whirl: 1 }], [1, { whirl: 1 }]]),
  // loop the loop
  gen(3.0, 48, (k) => { const e = envelope(k, 0.2, 0.8), a = smooth(0.1, 0.9, k) * TAU; return { x: Math.sin(a) * 0.2, y: (1 - Math.cos(a)) * 0.1, roll: -Math.sin(a) * 0.4, happy: e, mouth: 0.7 * e, flare: 0.6 * e }; }),
  // vanish into the gas and pop back
  clip(2.6, [[0, {}], [0.25, { grow: -0.6, blink: 1, flare: 0.6 }], [0.45, { grow: -0.65, blink: 1, flare: 0.8, x: 0.1 }], [0.58, { grow: 0.1, x: 0.1, wide: 1, mouth: 1.2, glare: 1, flare: 1.2, lick: 1 }, 'back'], [0.8, { x: 0.08, mouth: 0.8, lick: 0.8, flare: 0.5 }], [1, {}]]),
];

function rig(ctx) {
  const { B, o, pivot } = ctx;
  const st = bodyRig(ctx, { cy: C[1], hover: HOVER, bob: 0.05 });
  const gas = makeGas(ctx.shiny); pivot.add(gas.mesh); gas.mesh.position.set(...C);
  const fx = ctx.shiny ? wisps({ r: 0.55, size: 0.07, c0: [0.8, 0.15, 0.9], c1: [1.6, 0.7, 1.6] }) : wisps({ r: 0.55, size: 0.07 });
  pivot.add(fx.mesh); fx.mesh.position.set(...C);
  const wp = new THREE.Vector3(), last = new THREE.Vector3(), vel = new THREE.Vector3(), lag = new THREE.Vector3(), col = new THREE.Color();
  let init = false, gt = Math.random() * 10, flare = 0;
  return {
    pose(c) {
      st.step(c);
      const { t, dt } = c, { dn, live } = st;
      B.hips.rotation.set(clamp(o.lean * 0.6 + o.hp * 0.5, -0.5, 0.55), clamp(o.twist * 0.8 + o.hyaw * 0.7, -1.1, 1.1), clamp(o.side * 0.8 + o.hr * 0.7, -0.6, 0.6));
      B.hips.position.z += clamp(o.hz, -0.1, 0.14);
      poseTongue(B, st.lick, t, 0.7 * live);
      flare = damp(flare, clamp(ch(o, 'flare'), -1, 1.3), 8, dt);
      gt += dt * (1 + Math.max(0, flare) * 1.5 + st.mv);
      // the cloud keeps its size while the orb shrinks into it
      const grow = Math.max(0.05, 1 + ch(o, 'grow'));
      const size = (1 + flare * 0.15 - dn * 0.15) * lerp(1, grow, grow < 1 ? 0.3 : 1) / grow;
      gas.u.uG.value.set(gt, size, Math.max(0, flare), 1 - dn * 0.35);
      fx.set(t, st.fx);
    },
    after(c) {
      gas.mesh.getWorldPosition(wp);
      const floor = c.c.obj.matrixWorld.elements[13];
      if (c.dt > 0) {
        if (!init) { last.copy(wp); init = true; }
        vel.subVectors(wp, last).divideScalar(c.dt).clampLength(0, 4); last.copy(wp);
        lag.lerp(vel.multiplyScalar(-0.12), 1 - Math.exp(-5 * c.dt)).clampLength(0, 0.2);
      }
      gas.u.uLag.value.set(lag.x, lag.y, lag.z, floor);
    },
    flash(hex, v) { col.set(hex); gas.u.uFl.value.set(col.r, col.g, col.b, v); fx.flash(hex, v); },
    dispose() { gas.dispose(); fx.dispose(); },
  };
}

export default ghost({
  id: 'gastly', size: 1.2, height: 0.8, hover: HOVER, radius: 0.5, center: 0.3, mouthBone: 'hips',
  res: 0.005, tris: 6000, blend: 0.02, skinSoft: 0.01,
  base: { c: 0x34303e, c2: 0x24212c, lo: 0.05, hi: 0.55 },
  colors: { tongue: { c: 0xe8708a, c2: 0xb83a5a }, groove: 0xa02a4a },
  shiny: { base: { c: 0xa040b8, c2: 0x74288e } },
  pal: { mouth: 0xa83050, tongue: 0xf08a9a, ink: 0xf4f0ff, aura: 0xa070e0 },
  palShiny: { mouth: 0x7a1848, tongue: 0xff9ab8, ink: 0x2a0c3a, aura: 0x7090ff, line: 0x2a0c3a, outline: 0x2a0c3a },
  line: 0x0c0a12, outline: 0x0c0a12, ao: 0xc0b8d0, glow: 0xa070e0, rim: 0.45,
  shade: { shade: 0xe8e0ff, rim: 0.3, soft: 0.25, ramp: -0.1, spec: 0 },
  bounds: (b) => { b.min.set(-GAS * 0.9, C[1] - GAS * 0.9, -GAS * 0.9); b.max.set(GAS * 0.9, C[1] + GAS * 0.9, GAS * 0.9); },
  build, extra: (G) => tongueGeo(G, T), rig,
  anim: {
    battle: battle({ lean: 0.1, angry: 0.4, flare: 0.2 }),
    windup: windup({ ...wind, glare: 0.3 }),
    strike: strike({ ...bite, lick: 0.6, glare: 0.3 }),
    clips, fast: M.fast, fidgets,
  },
});
