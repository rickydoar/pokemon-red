import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { quads, fxMesh, count, glc, TAU } from '../../wild/kit.js';

// Ambient motion shared by the wilds arenas.

function instanced(pos, idx, attrs, n) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (idx) g.setIndex(idx);
  for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(attrs[k]), 4));
  g.instanceCount = n; return g;
}
const WINGS = (() => {
  const P = [];
  for (const s of [-1, 1]) P.push(0, 0, 0.2, s * 0.5, 0, 0.26, s * 0.5, 0, -0.14, 0, 0, 0.2, s * 0.5, 0, -0.14, 0, 0, -0.2, s * 0.5, 0, 0.26, s * 1.1, 0, -0.12, s * 0.5, 0, -0.14);
  P.push(0, 0.04, 0.5, 0.1, 0, 0, -0.1, 0, 0, 0.1, 0, 0, 0, 0, -0.45, -0.1, 0, 0, 0, 0.12, -0.4, -0.16, 0.05, -0.52, 0.16, 0.05, -0.52);
  return P;
})();

/** Birds soaring around fixed spots [[x,y,z,radius,n]]. `glide` 0..1 trades flapping for soaring. */
export function soarers(spots, { body = 0xffffff, tip = 0x40444c, size = 1, glide = 0.5, speed = 1, flap = 8 } = {}) {
  const R = rng(188), A = [], B = [];
  for (const [x, y, z, r, n] of spots) for (let i = 0; i < count(n); i++) { A.push(x, y + (R() - 0.5) * 5, z, r * (0.65 + R() * 0.6)); B.push(R() * TAU, ((6 + R() * 3) / r) * speed * (R() < 0.75 ? 1 : -1), R(), size * (0.85 + R() * 0.35)); }
  const m = fxMesh(instanced(WINGS, null, { aA: A, aB: B }, A.length / 4), shader({
    side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aA; attribute vec4 aB; varying vec3 vC;
    void main(){
      float a = aB.x + uTime*aB.y, dir = sign(aB.y), s = aB.z*40.;
      vec3 c = aA.xyz + vec3(cos(a)*aA.w, sin(uTime*.4+s)*1.3, sin(a)*aA.w);
      vec3 fw = vec3(-sin(a),0.,cos(a))*dir, rt = vec3(fw.z,0.,-fw.x);
      float burst = smoothstep(${(glide * 1.2 - 0.6).toFixed(2)}, ${(glide * 1.2 - 0.2).toFixed(2)}, sin(uTime*.6+s));
      float ph = uTime*${flap.toFixed(1)}+s, x = abs(position.x), inner = min(x,.5), outer = max(x-.5,0.);
      float a1 = mix(.25, sin(ph)*.6, burst), a2 = mix(-.25, sin(ph-1.)*.9, burst);
      vec3 l = vec3(sign(position.x)*(inner*cos(a1)+outer*cos(a2)), inner*sin(a1)+outer*sin(a2), position.z)*aB.w;
      l.y += l.x*.35*dir;
      vec3 w = c + rt*l.x + vec3(0,l.y,0) + fw*l.z;
      vC = hdDim(hdFog(mix(${glc(body)}, ${glc(tip)}, step(.75,x))*(uAmbSky*1.3+uSunCol*.8), w));
      gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
    }`,
    fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC,1.); }',
  }), 0);
  m.name = 'soarers';
  return m;
}

/** Seed fluff riding the wind low over the arena. */
export function fluff(n, hex = 0xfff0d0, { span = 40, height = 4 } = {}) {
  const R = rng(61), a = []; for (let i = 0; i < n * 4; i++) a.push(R());
  const m = fxMesh(quads(n, { aS: a }), shader({
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aS; varying vec2 vUv; varying vec4 vC;
    void main(){
      vUv = position.xy;
      float life = 9.+aS.x*6., tt = uTime/life+aS.y*10., t = fract(tt), cyc = floor(tt);
      vec2 o = (vec2(hdHash(vec2(cyc,aS.z*91.)), hdHash(vec2(aS.x*57.,cyc)))-.5)*${span.toFixed(1)};
      vec2 xz = o + uWind.xy*(t-.5)*(14.+aS.w*10.);
      float ph = aS.w*40.;
      vec3 p = vec3(xz.x, .4+aS.z*aS.z*${height.toFixed(1)} + sin(uTime*.9+ph)*.4 + sin(t*3.14)*.6, xz.y);
      p.xz += vec2(sin(uTime*1.3+ph), cos(uTime*1.1+ph))*.4;
      vec3 V = cameraPosition-p; float d = length(V);
      float back = pow(max(dot(V/d,-uSunDir),0.),3.);
      vC = vec4(hdDim(${glc(hex)}*(uAmbSky + uSunCol*(.9+back*1.5))), smoothstep(0.,.15,t)*(1.-smoothstep(.85,1.,t))*smoothstep(1.5,4.,d));
      vec4 mv = viewMatrix*vec4(p,1.); mv.xy += position.xy*max(.03+aS.x*.025, d*.003); gl_Position = projectionMatrix*mv;
    }`,
    fragmentShader: `varying vec2 vUv; varying vec4 vC; void main(){
      float r = length(vUv), an = atan(vUv.y, vUv.x+1e-4);
      float rays = .55+.45*cos(an*9.);
      float a = max(1.-smoothstep(.1,.3,r), (1.-smoothstep(.2,1.,r))*rays*.7)*vC.a;
      if (a < .02) discard; gl_FragColor = vec4(vC.rgb, a); }`,
  }), 6);
  m.name = 'fluff';
  return m;
}

/** Bursts of spray where waves strike rock. list [[x,y,z,size]]. */
export function spray(list) {
  const R = rng(23), A = [], B = [], per = count(7, 4);
  for (const [x, y, z, s] of list) { const ph = R(); for (let i = 0; i < per; i++) { A.push(x + (R() - 0.5) * s, y, z + (R() - 0.5) * s, s); B.push(ph + i * 0.025, R(), R(), R()); } }
  const m = fxMesh(quads(A.length / 4, { aP: A, aS: B }), shader({
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aP; attribute vec4 aS; varying vec2 vUv; varying vec4 vC; varying float vS;
    void main(){
      vUv = position.xy; vS = aS.y*10.;
      float t = fract(uTime/6.5 + aS.x), k = clamp(t/.45, 0., 1.);
      float up = 1.-(1.-k)*(1.-k);
      vec3 p = aP.xyz + vec3((aS.z-.5)*aP.w*1.6*up + uWind.x*k*aP.w*.5, up*aP.w*(.8+aS.w*.9) - k*k*k*aP.w*.5, (aS.y-.5)*aP.w*1.6*up + uWind.y*k*aP.w*.5);
      float sz = aP.w*(.25+.6*up);
      vC = vec4(hdDim(hdFog(vec3(.95,.98,1.)*(uAmbSky*1.1+uSunCol*.85), p)), smoothstep(0.,.15,k)*(1.-smoothstep(.3,1.,k))*.5);
      vec4 mv = viewMatrix*vec4(p,1.); mv.xy += position.xy*sz; gl_Position = projectionMatrix*mv;
    }`,
    fragmentShader: `varying vec2 vUv; varying vec4 vC; varying float vS; void main(){
      float n = texture2D(uNoise, vUv*.35+vS).r;
      float m = max(1.-length(vUv),0.); float a = m*m*smoothstep(.25,.75,n+m*.3)*vC.a*1.4;
      gl_FragColor = vec4(vC.rgb*mix(vec3(.8,.9,1.), vec3(1.), smoothstep(-.8,.6,vUv.y)), a); }`,
  }), 4);
  m.name = 'spray';
  return m;
}

/**
 * Small fish leaping in arcs at scattered spots [[x,z]]. Returns a part that also rings the
 * water where each one lands.
 */
export function leapers(spots, waterY, water, { hex = 0x8ac8e8, size = 0.5 } = {}) {
  const R = rng(404), pos = [], idx = [];
  // a slim spindle along +Z
  const prof = [[-0.5, 0.02], [-0.2, 0.12], [0.1, 0.17], [0.35, 0.11], [0.5, 0.01]];
  prof.forEach(([z, r], j) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; pos.push(Math.cos(a) * r * 0.6, Math.sin(a) * r, z); } if (j) for (let i = 0; i < 5; i++) { const a = (j - 1) * 5 + i, b = (j - 1) * 5 + ((i + 1) % 5); idx.push(a, b, b + 5, a, b + 5, a + 5); } });
  const b0 = pos.length / 3; pos.push(0, 0, -0.42, 0, 0.22, -0.75, 0, -0.22, -0.75); idx.push(b0, b0 + 1, b0 + 2);
  const A = [], B = [], list = spots.map(([x, z]) => ({ x, z, per: 5 + R() * 5, ph: R(), a: R() * TAU, s: size * (0.8 + R() * 0.5) }));
  for (const f of list) { A.push(f.x, waterY, f.z, f.s); B.push(f.per, f.ph, f.a, 0); }
  const m = fxMesh(instanced(pos, idx, { aP: A, aS: B }, list.length), shader({
    side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aP; attribute vec4 aS; varying vec3 vC;
    void main(){
      float t = fract(uTime/aS.x + aS.y)*aS.x/1.1;
      if (t > 1.) { gl_Position = vec4(2.,2.,2.,1.); vC = vec3(0.); return; }
      vec3 fw = vec3(cos(aS.z),0.,sin(aS.z)), rt = vec3(-fw.z,0.,fw.x);
      float L = 5.*aP.w, H = 2.6*aP.w;
      vec3 c = aP.xyz + fw*(t-.5)*L + vec3(0., 4.*H*t*(1.-t)-.2, 0.);
      vec3 T = normalize(fw*L + vec3(0., 4.*H*(1.-2.*t), 0.)), U = cross(rt, T);
      vec3 q = position*aP.w*1.6; q.x += sin(uTime*20.+q.z*4.)*.04*aP.w;
      vec3 w = c + rt*q.x + U*q.y + T*q.z;
      vC = hdDim(hdFog(mix(vec3(.9,.95,1.), ${glc(hex)}, smoothstep(-.05,.1,position.y))*(uAmbSky*1.2+uSunCol*.9), w));
      gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
    }`,
    fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC,1.); }',
  }), 0);
  m.name = 'leapers';
  let last = null;
  return { object: m, update(dt, t) {
    if (last !== null && t > last && t - last < 0.5) for (const f of list) {
      const k0 = ((last / f.per + f.ph) % 1) * f.per, k1 = ((t / f.per + f.ph) % 1) * f.per, L = 2.5 * f.s;
      if (k1 < k0) water.ripple(f.x - Math.cos(f.a) * L, f.z - Math.sin(f.a) * L, 0.5);
      else if (k0 < 1.05 && k1 >= 1.05) water.ripple(f.x + Math.cos(f.a) * L, f.z + Math.sin(f.a) * L, 0.7);
    }
    last = t;
  } };
}

/** Occasional rings spreading on still water. */
export function stirrer(spots, water, every = 1.4) {
  const R = rng(7); let wait = 0.3;
  return { object: new THREE.Group(), update(dt) {
    wait -= dt; if (wait > 0) return; wait = every * (0.5 + R());
    const [x, z] = spots[(R() * spots.length) | 0]; water.ripple(x, z, 0.3 + R() * 0.4);
  } };
}
