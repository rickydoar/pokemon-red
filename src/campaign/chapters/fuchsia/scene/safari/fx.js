import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { shader, QUALITY } from '../../../../../hd/shared.js';
import { FIELD_GLSL } from '../../../../../hd/field.js';
import { makeEnv, mixEnv } from '../../../../../hd/light.js';
import { createShafts } from '../../../../../hd/world/env/shafts.js';
import { eastK, westK, northK, groveK, secretK, HOLES, holeY, holeD } from './look.js';

// Ambient life of the reserve: soaring birds, drifting seeds and dust, watering holes, glints and moods.

const K = Math.max(0.4, Math.min(1.3, QUALITY.k));

function quads(n, attrs) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [k, [a, s]] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, s));
  g.instanceCount = n;
  return g;
}
const fxMesh = (g, m, order = 5) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.userData.noReflect = true; return o; };

// ---------------- birds ----------------
/** flocks: [{ x, y, z, r, n, speed, size, col, tip, flap }] circling fixed points. */
function birds(flocks) {
  const R = rng(31), P = [];
  // x across the wing, z forward
  const tri = (...v) => P.push(...v.flat());
  for (const s of [-1, 1]) {
    tri([0, 0, 0.25], [s * 0.5, 0, 0.2], [s * 0.5, 0, -0.15]); tri([0, 0, 0.25], [s * 0.5, 0, -0.15], [0, 0, -0.2]);
    tri([s * 0.5, 0, 0.2], [s * 1.05, 0, -0.05], [s * 0.5, 0, -0.15]); tri([s * 0.5, 0, -0.15], [s * 1.05, 0, -0.05], [s * 0.85, 0, -0.22]);
  }
  tri([0, 0.05, 0.5], [0.08, 0, 0], [-0.08, 0, 0]); tri([0.08, 0, 0], [0, 0, -0.5], [-0.08, 0, 0]); tri([0, 0, -0.3], [0.14, 0, -0.6], [-0.14, 0, -0.6]);
  const A = [], B = [], Cc = [], D = [];
  for (const f of flocks) {
    const c = new THREE.Color(f.col), t = new THREE.Color(f.tip ?? f.col), ph = R() * 6.28, n = Math.max(1, Math.round(f.n * Math.min(1, K + 0.2)));
    for (let i = 0; i < n; i++) {
      const spread = f.spread ?? 0.5;
      A.push(f.x, f.y + (R() - 0.5) * (f.dy ?? 4), f.z, f.r + (R() - 0.5) * (f.dr ?? 8));
      B.push(ph + i * spread * (0.6 + R() * 0.8) * (8 / f.r), (f.speed / f.r) * (f.dir || 1), f.size * (0.85 + R() * 0.3), R());
      Cc.push(c.r, c.g, c.b, f.flap ?? 0.5); D.push(t.r, t.g, t.b);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4));
  g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(Cc), 4));
  g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(D), 3));
  g.instanceCount = A.length / 4;
  return fxMesh(g, shader({
    side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; attribute vec3 aT; varying vec3 vCol;
      void main(){
        float s = aB.w*50., ang = aB.x + uTime*aB.y, dir = sign(aB.y);
        float r = aA.w + sin(uTime*.3+s)*2.;
        vec3 c = aA.xyz + vec3(cos(ang)*r, sin(uTime*.5+s)*1.2, sin(ang)*r);
        vec3 fw = vec3(-sin(ang),0.,cos(ang))*dir, rt = vec3(-fw.z,0.,fw.x);
        float burst = smoothstep(.6-aC.w, .9-aC.w*.6, sin(uTime*.6+s)*.5+.5);
        float ph = uTime*(9./max(aB.z,.6))+s, x = abs(position.x);
        float inner = min(x,.5), outer = max(x-.5,0.);
        float a1 = mix(.12, sin(ph)*.55, burst), a2 = mix(-.08, sin(ph-1.)*.8, burst);
        vec3 l = vec3(sign(position.x)*(inner*cos(a1)+outer*cos(a2)), inner*sin(a1)+outer*sin(a2)+position.y, position.z);
        l.y += l.x*.25*dir; // bank into the turn
        l *= aB.z;
        vec3 w = c + rt*l.x + vec3(0.,l.y,0.) + fw*l.z;
        vec3 alb = mix(aC.rgb, aT, smoothstep(.55,.8,x));
        vCol = hdDim(hdFog(alb*(uAmbSky*1.1+uSunCol*(.45+.3*sin(a1))), w));
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader: `varying vec3 vCol; void main(){ gl_FragColor = vec4(vCol,1.); }`,
  }), 0);
}

// ---------------- drifting seeds and dust ----------------
function drift(F) {
  const R = rng(77), n = Math.round(170 * K), a = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) a[i] = R();
  const u = { ...F.uniforms, uC: { value: new THREE.Vector3() }, uMix: { value: new THREE.Vector4(1, 0, 0, 0) } };
  const seeds = fxMesh(quads(n, { aS: [a, 4] }), shader({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: FIELD_GLSL + `attribute vec4 aS; uniform vec3 uC; uniform vec4 uMix; varying vec2 vQ; varying vec4 vCol; varying float vKind;
      void main(){
        const float S = 44.;
        float sp = 1.2 + aS.w*1.6;
        vec2 p = aS.xy*S + uWind.xy*uTime*sp*uWind.z + vec2(sin(uTime*.7+aS.z*30.), cos(uTime*.6+aS.w*20.))*.8;
        p = uC.xz + mod(p - uC.xz + S*.5, S) - S*.5;
        float g = max(fieldH(p), uWaterY);
        float h = .4 + aS.z*aS.z*5. + sin(uTime*.8+aS.x*40.)*.4;
        vec3 w = vec3(p.x, g+h, p.y);
        vec4 mv = viewMatrix*vec4(w,1.);
        float d = length(mv.xyz);
        float edge = 1.-smoothstep(S*.3, S*.5, length(p-uC.xz));
        vKind = step(.6, aS.w);
        float sz = mix(.03, .06, vKind)*(.7+aS.x*.6);
        float rot = uTime*(aS.z-.5)*2.; mat2 M = mat2(cos(rot),sin(rot),-sin(rot),cos(rot));
        mv.xy += position.xy*sz; vQ = M*position.xy;
        // uMix: gold, red dust, green, grove glow
        vec3 c = vec3(1.,.9,.7)*uMix.x + vec3(1.,.62,.4)*uMix.y + vec3(.95,1.,.85)*uMix.z + vec3(1.6,1.3,.5)*uMix.w;
        float back = pow(max(dot(normalize(w-cameraPosition),uSunDir),0.),3.);
        c *= mix(uAmbSky*.8+uSunCol*(.7+back*1.2), vec3(1.4), uMix.w);
        float tw = mix(1., .5+.5*sin(uTime*2.+aS.x*60.), uMix.w);
        vCol = vec4(hdDim(c), edge*smoothstep(2.,5.,d)*tw*mix(.6,.8,vKind));
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vCol; varying float vKind;
      void main(){
        float r = length(vQ);
        float mote = smoothstep(1.,.2,r);
        float rays = .8+.2*cos(atan(vQ.y,vQ.x)*11.);
        float fluff = max(smoothstep(1.,.1,r/rays)*.6, smoothstep(.3,.1,r));
        gl_FragColor = vec4(vCol.rgb, vCol.a*mix(mote, fluff, vKind));
      }`,
  }));
  // low veils of dust rolling over the ground
  const m = Math.round(26 * K), b = new Float32Array(m * 4);
  for (let i = 0; i < m * 4; i++) b[i] = R();
  const dust = fxMesh(quads(m, { aS: [b, 4] }), shader({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: FIELD_GLSL + `attribute vec4 aS; uniform vec3 uC; uniform vec4 uMix; varying vec2 vQ; varying vec4 vCol; varying float vSeed;
      void main(){
        const float S = 90.;
        vec2 p = aS.xy*S + uWind.xy*uTime*(2.+aS.w*2.);
        p = uC.xz + mod(p - uC.xz + S*.5, S) - S*.5;
        float g = max(fieldH(p), uWaterY);
        float sz = 4.+aS.z*5.;
        vec3 w = vec3(p.x, g+sz*.35, p.y);
        vec4 mv = viewMatrix*vec4(w,1.);
        float d = length(mv.xyz);
        mv.xy += position.xy*vec2(sz*1.6, sz*.55); vQ = position.xy; vSeed = aS.w*7.;
        float gust = .4+.8*hdGust(p);
        vec3 c = vec3(.95,.78,.55)*uMix.x + vec3(.95,.55,.36)*uMix.y + vec3(.85,.95,.9)*uMix.z + vec3(.7,.9,.8)*uMix.w;
        float amt = .08*uMix.x + .13*uMix.y + .12*uMix.z + .1*uMix.w;
        vCol = vec4(hdDim(hdFog(c*(uAmbSky*.7+uSunCol*.75), w)), amt*gust*(1.-smoothstep(S*.3,S*.5,length(p-uC.xz)))*smoothstep(6.,18.,d));
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vCol; varying float vSeed;
      void main(){
        float n = texture2D(uNoise, vQ*.25+vSeed+vec2(uTime*.02,0.)).r;
        float a = smoothstep(1.,.1,length(vQ)+(n-.5)*.6)*smoothstep(1.,.7,length(vQ));
        gl_FragColor = vec4(vCol.rgb, a*vCol.a);
      }`,
  }), 4);
  return { seeds, dust, u };
}

// ---------------- watering holes ----------------
function pools() {
  const P = [], E = [], I = [];
  for (const h of HOLES) {
    const y = holeY(h) - 0.08, n = 40, b = P.length / 3;
    P.push(h[0], y, h[1]); E.push(1);
    for (let ring = 1; ring <= 3; ring++) for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      // find the rim along this ray
      let r = 0.5; const dx = Math.cos(a), dz = Math.sin(a);
      for (let k = 0; k < 40; k++) { const d = holeD(h[0] + dx * r, h[1] + dz * r); if (Math.abs(d) < 0.02) break; r -= d * 0.8; }
      const f = [0.5, 0.85, 1.08][ring - 1];
      P.push(h[0] + dx * r * f, y, h[1] + dz * r * f); E.push([0.6, 0.15, -0.05][ring - 1]);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n; I.push(b, b + 1 + j, b + 1 + i);
      for (let ring = 0; ring < 2; ring++) { const p = b + 1 + ring * n + i, q = b + 1 + ring * n + j; I.push(p, q, q + n, p, q + n, p + n); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 1)); g.setIndex(I);
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute float aE; varying float vE; varying vec3 vW; void main(){ vE=aE; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying float vE; varying vec3 vW;
      void main(){
        vec2 p = vW.xz;
        float a = texture2D(uNoise, p*.12+vec2(uTime*.02,uTime*.013)).r, b = texture2D(uNoise, p*.21-vec2(uTime*.017,-uTime*.02)).g;
        vec3 N = normalize(vec3((a-.5)*.25, 1., (b-.5)*.25));
        vec3 V = normalize(cameraPosition-vW);
        float fr = .08+.92*pow(1.-max(dot(N,V),0.),4.);
        vec3 body = mix(vec3(.22,.17,.09), vec3(.04,.17,.17), smoothstep(0.,.6,vE));
        body *= uAmbSky*.9+uSunCol*.6;
        vec3 R = reflect(-V,N);
        vec3 c = mix(body, hdSky(R)*vec3(.7,.85,.9), clamp(fr*.7+.06,0.,.5));
        float sp = pow(max(dot(R,uSunDir),0.),120.);
        c += uSunCol*smoothstep(.4,.8,sp)*.8;
        float ring = smoothstep(.44,.48,abs(fract(vE*3.-uTime*.12+a*.4)-.5))*(1.-smoothstep(.1,.6,vE));
        c += ring*.12;
        gl_FragColor = vec4(hdDim(hdFog(c,vW)), smoothstep(-.05,.2,vE)*.92);
      }`,
  }));
  m.renderOrder = 2; m.userData.noReflect = true; m.name = 'safari-pools';
  return m;
}

// ---------------- glows ----------------
/** list: [[x,y,z,size,[r,g,b],kind]] kind 0 soft halo, 1 twinkling star, 2 rising mote. */
function glows(list) {
  const n = list.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4), R = rng(5);
  list.forEach(([x, y, z, s, c, k = 0], i) => { A.set([x, y, z, s], i * 4); B.set([c[0], c[1], c[2], k + R() * 0.99], i * 4); });
  return fxMesh(quads(n, { aA: [A, 4], aB: [B, 4] }), shader({
    uniforms: { uAmt: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aA; attribute vec4 aB; uniform float uAmt; varying vec2 vQ; varying vec3 vC; varying float vK;
      void main(){
        float k = floor(aB.w), s = fract(aB.w)*40.; vec3 c = aA.xyz; float sz = aA.w, amt = .8+.2*sin(uTime*1.7+s);
        if (k > 1.5) { float t = fract(uTime*.12+s); c += vec3(sin(t*6.+s)*.8, t*5., cos(t*5.+s)*.8); amt = sin(t*3.1416); }
        else if (k > .5) { amt = pow(max(sin(uTime*2.3+s),0.),6.)*1.6; sz *= .6+amt*.5; }
        vec4 mv = viewMatrix*vec4(c,1.); float d = length(mv.xyz);
        mv.xyz -= mv.xyz/max(d,1e-3)*min(.4,d*.5);
        mv.xy += position.xy*sz; vQ = position.xy; vK = k;
        vC = aB.rgb*amt*uAmt*exp(-d*uFogDensity)*(1.-uDim)*(1.-smoothstep(90.,140.,d));
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vK;
      void main(){ float r = max(1.-length(vQ),0.); float g = r*r*r;
        if (vK > .5 && vK < 1.5) g = max(g, max(0.,1.-abs(vQ.x)*9.)*max(0.,1.-abs(vQ.y)) + max(0.,1.-abs(vQ.y)*9.)*max(0.,1.-abs(vQ.x)));
        gl_FragColor = vec4(vC*g,1.); }`,
  }), 6);
}

// ---------------- moods ----------------
// The plains keep the theme's light; the other ranges shift it.
const moods = (ENV) => ({
  base: makeEnv(ENV),
  east: makeEnv({ ...ENV, sunColor: 0xffd0a0, ambGround: [0.48, 0.32, 0.25], horizon: 0xf8d0a8, fog: 0xeec0a0, fogDensity: 0.0022 }),
  north: makeEnv({ ...ENV, sunColor: 0xffd49a, horizon: 0xfad6a0, fog: 0xeed0a4, wind: 1.45 }),
  west: makeEnv({ ...ENV, sunColor: 0xfff0c8, sunPower: 2.6, ambSky: [0.38, 0.48, 0.52], ambGround: [0.3, 0.34, 0.26], zenith: 0x2a70b8, horizon: 0xcfe4d4, fog: 0xb4d0c0, fogDensity: 0.0042, wind: 0.8 }),
  secret: makeEnv({ ...ENV, sunColor: 0xffe8b8, sunPower: 2.4, ambSky: [0.32, 0.42, 0.46], ambGround: [0.26, 0.3, 0.22], zenith: 0x2a6a98, horizon: 0xb8d4c0, fog: 0x8ab0a0, fogDensity: 0.006, wind: 0.6, charFill: [0.08, 0.1, 0.1] }),
  grove: makeEnv({ ...ENV, sunColor: 0xffe6a8, sunPower: 2.4, ambSky: [0.26, 0.38, 0.38], ambGround: [0.2, 0.26, 0.18], zenith: 0x2a6a80, horizon: 0xa8c8a0, fog: 0x5a8a70, fogDensity: 0.009, wind: 0.5, bloom: 1.3, shafts: 1.6, vignette: 0.14, charFill: [0.14, 0.17, 0.15] }),
});

export function createLife(A, F, ENV, { flocks, glow, shafts, teeth }) {
  const root = new THREE.Group(); root.name = 'safari-life';
  const D = drift(F);
  root.add(birds(flocks), D.seeds, D.dust, pools(), glows(glow));
  const tg = glows(teeth.list); root.add(tg);
  const sh = createShafts(shafts, { color: [0.16, 0.14, 0.07], length: 24 }); sh.set(1); root.add(sh.object);
  const MOODS = moods(ENV), env = A.light.env, target = makeEnv(ENV), fwd = new THREE.Vector3();
  let first = true, lx = 0, lz = 0;
  return {
    object: root,
    update(dt, t, cam) {
      tg.visible = teeth.on();
      if (!cam) return;
      const { x, z } = cam.position;
      cam.getWorldDirection(fwd);
      D.u.uC.value.set(x + fwd.x * 12, 0, z + fwd.z * 12);
      const E = eastK(x, z), W = westK(x, z), N = northK(x, z), G = groveK(x, z), S = secretK(x, z);
      mixEnv(target, MOODS.base, MOODS.base, 0);
      if (N > 0) mixEnv(target, target, MOODS.north, N);
      if (E > 0) mixEnv(target, target, MOODS.east, E);
      if (W > 0) mixEnv(target, target, MOODS.west, W);
      if (S > 0) mixEnv(target, target, MOODS.secret, S);
      if (G > 0) mixEnv(target, target, MOODS.grove, G);
      const jump = first || Math.hypot(x - lx, z - lz) > 40;
      mixEnv(env, env, target, jump ? 1 : 1 - Math.exp(-Math.max(dt || 0, 0) * 2));
      first = false; lx = x; lz = z;
      const g = G, w = W * (1 - g), e = E * (1 - g) * (1 - w);
      D.u.uMix.value.set(Math.max(0, 1 - g - w - e), e, w, g);
    },
  };
}
