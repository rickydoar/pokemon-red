import * as THREE from 'three';
import { shader } from '../shared.js';
import { FIELD_GLSL } from '../field.js';
import { rng } from '../../core.js';

// Biome-driven ambient life: falling autumn leaves, fireflies, drifting spores, canopy light shafts and sea air.

export const MOODS = { forest: [1, 0, 0, 0], autumn: [0, 1, 0, 0], meadow: [0, 0, 0, 0], coast: [0, 0, 0, 1] };
// kind -> [leaf type, distance weight, slots]
export const LEAF_SRC = { autumn: [3, 0.6, 2], maple: [4, 0.6, 2], ginkgo: [5, 0.6, 2], ancient: [1, 1, 1], canopy: [1, 1, 1], willow: [1, 1, 1], birch: [1, 1, 1] };

export const BIOME_GLSL = /* glsl */`
uniform vec4 uMood; // forest, autumn, rocky, coast
uniform float uMoodOn;
// forest, autumn, rocky, coast at a point
vec4 ambBiome(vec2 xz){ return uMoodOn > .5 ? uMood : vec4(fieldC(xz).rgb, 0.); }
float ambLum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
`;

const WRAP = `vec2 wrapXZ(vec2 p, vec2 c, float S){ return c + mod(p - c + S*.5, S) - S*.5; }`;
function quads(n, R, seg = 1) {
  const g = new THREE.InstancedBufferGeometry(), p = [], idx = [];
  for (let i = 0; i <= seg; i++) { const y = -1 + (2 * i) / seg; p.push(-1, y, 0, 1, y, 0); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx);
  const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = R();
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g;
}
const mesh = (g, m, order, name) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = name; return o; };
const HEAD = FIELD_GLSL + BIOME_GLSL + WRAP + 'attribute vec4 aS; uniform vec3 uC; uniform float uArena;\n';
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const HIDE = 'if (vis < .01) { gl_Position = vec4(2.,2.,2.,1.); return; }';

export function createBiomeAmbient({ base, NS, k, arena, mood, shafts = 1 }) {
  const R = rng(arena ? 991 : 4242), U2 = { ...base, uArena: { value: arena ? 1 : 0 } };
  const want = (m) => !mood || mood === m;
  const out = {};
  const S = arena ? 34 : 32;

  if (want('autumn')) {
    const n = Math.round((arena ? 160 : 280) * k);
    out.leaves = mesh(quads(n, R), shader({
      uniforms: U2, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: HEAD + `uniform vec4 uSrc[${NS}]; varying vec2 vUv; varying vec3 vCol; varying float vA; varying float vShape;
      void main(){
        vUv = position.xy; vCol = vec3(0.); vA = 0.; vShape = 0.;
        float life = 8. + aS.x*6., tt = uTime/life + aS.y*10., t = fract(tt), cyc = floor(tt);
        float h1 = hdHash(vec2(cyc, aS.z*91.)), h2 = hdHash(vec2(aS.x*57., cyc)), h3 = hdHash(vec2(aS.w*33., cyc+7.));
        vec4 s = uSrc[int(aS.w*${NS}.)];
        vec3 p; float type; float vis;
        if (s.w > 2.5 && aS.z < .4) {
          type = s.w; vis = 1.;
          float ang = h1*6.283, rr = .6+h2*2.8;
          p = s.xyz + vec3(cos(ang)*rr, (h3-.3)*2., sin(ang)*rr);
          p.xz += uWind.xy*t*(2.+aS.x*6.)*(.6+.6*uWind.z);
          p.y = mix(p.y, max(fieldH(p.xz), uWaterY)+.05, t);
        } else {
          vec2 w = vec2(h1,h2)*400. + uWind.xy*uTime*1.2;
          p.xz = wrapXZ(w, uC.xz, ${S}.);
          float gy = max(fieldH(p.xz), uWaterY);
          p.y = gy + mix(4.+aS.z*3.5, .1, t);
          vec4 b = ambBiome(p.xz);
          vis = (1.-smoothstep(${(S * 0.34).toFixed(2)},${(S * 0.5).toFixed(2)},length(p.xz-uC.xz)))*smoothstep(aS.x*.8, aS.x*.8+.2, b.y)*(1.-.3*b.z);
          type = h3 < .5 ? 3. : h3 < .78 ? 4. : 5.;
        }
        ${HIDE}
        float ph = aS.z*40.+aS.w*17.;
        float sw = sin(uTime*1.6+ph);
        p.x += sw*.7; p.z += cos(uTime*1.2+ph*1.3)*.5; p.y += abs(sw)*.18;
        float a1 = uTime*(1.2+aS.x*1.8)+ph, a2 = uTime*(.8+h2*1.6)+ph*2.;
        vec3 ax = normalize(vec3(cos(a1), sin(a2)*.8, sin(a1)));
        vec3 ay = normalize(cross(ax, vec3(sin(a2), cos(a2*.7)+1.2, cos(a1))));
        vec3 n = cross(ax, ay);
        float sz = max(.12, length(cameraPosition-p)*.009)*(.75+fract(aS.w*7.)*.5);
        vec3 w = p + (ax*position.x + ay*position.y)*sz;
        vec3 V = cameraPosition-w; float d = length(V); V /= max(d,1e-3);
        vec3 alb = type < 3.5 ? mix(vec3(.95,.32,.04), vec3(1.,.52,.06), h2) : type < 4.5 ? mix(vec3(.8,.08,.04), vec3(.95,.2,.05), h2) : mix(vec3(1.,.66,.06), vec3(1.,.8,.15), h2);
        float lit = .55+.45*abs(dot(n,uSunDir)), back = pow(max(dot(V,-uSunDir),0.),3.);
        vCol = hdDim(hdFog(alb*(uAmbSky*1.1 + uSunCol*(lit*.8+back*.6)*hdCloud(w.xz)), w));
        vA = vis*smoothstep(0.,.1,t)*(1.-smoothstep(.88,1.,t))*smoothstep(2.5,5.,d)*(1.-smoothstep(28.,40.,d));
        vShape = type;
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vCol; varying float vA; varying float vShape;
      void main(){
        vec2 q = vUv; float a;
        if (vShape > 4.5) { // ginkgo fan
          vec2 f = q-vec2(0.,-.8); float an = atan(f.x, f.y+1e-4), r = length(f);
          a = (1.-smoothstep(1.5,1.6,r))*(1.-smoothstep(.85,.95,abs(an)))*smoothstep(.0,.08,abs(an)+max(1.2-r,0.));
        } else if (vShape > 3.5) { // maple star
          float an = atan(q.x, q.y+1e-4), r = length(q);
          float e = .7+.28*cos(an*5.);
          a = 1.-smoothstep(e-.1,e,r);
        } else {
          float prof = .62*sqrt(max(1.-q.y*q.y,0.))*(1.-.3*q.y);
          a = 1.-smoothstep(prof-.12, prof, abs(q.x));
        }
        a *= vA; if (a < .02) discard;
        gl_FragColor = vec4(vCol*(.88+.2*q.x)*(1.-.15*(1.-smoothstep(0.,.06,abs(q.x)))), a);
      }`,
    }), 5, 'ambient-leaves');
  }

  if (want('forest')) {
    // fireflies
    const nf = Math.round((arena ? 70 : 110) * k);
    out.flies = mesh(quads(nf, R), shader({
      uniforms: U2, ...ADD,
      vertexShader: HEAD + `varying vec2 vUv; varying vec3 vCol;
      void main(){
        vUv = position.xy; vCol = vec3(0.);
        float ph = aS.w*60., t = uTime*(.5+aS.z*.4);
        vec2 home = wrapXZ(aS.xy*500., uC.xz, ${S}.);
        float vis = (1.-smoothstep(${(S * 0.36).toFixed(2)},${(S * 0.5).toFixed(2)},length(home-uC.xz)))*smoothstep(aS.z*.7, aS.z*.7+.3, ambBiome(home).x);
        ${HIDE}
        vec2 xz = home + vec2(sin(t*.7+ph)*1.4+sin(t*1.9+ph*2.)*.25, cos(t*.6+ph*1.3)*1.4+cos(t*1.7+ph)*.25);
        float gy = max(fieldH(xz), uWaterY);
        vec3 p = vec3(xz.x, gy + .4 + fract(aS.w*5.3)*2.6 + sin(t*1.1+ph)*.35, xz.y);
        float blink = smoothstep(.1,.9,.5+.5*sin(uTime*(1.1+aS.x*1.4)+ph*3.));
        vec4 mv = viewMatrix*vec4(p,1.); float d = length(mv.xyz);
        float dim = 1.-smoothstep(.15,.5,ambLum(uAmbSky));
        float I = (.2+blink*1.3)*vis*smoothstep(.6,2.,d)*exp(-d*uFogDensity*.6)*(1.-uDim)*(.8+.5*dim);
        vCol = mix(vec3(.75,1.,.25), vec3(1.,.9,.35), aS.y)*I*2.2;
        mv.xy += position.xy*max(.12, d*.011);
        gl_Position = projectionMatrix*mv;
      }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vCol; void main(){ float r = length(vUv); float core = 1.-smoothstep(.08,.22,r); float h = max(1.-r,0.); gl_FragColor = vec4(vCol*(core*1.6 + h*h*h*.35), 1.); }`,
    }), 6, 'ambient-fireflies');

    // slow drifting spores
    const nm = Math.round((arena ? 160 : 260) * k);
    out.spores = mesh(quads(nm, R), shader({
      uniforms: U2, ...ADD,
      vertexShader: HEAD + `varying vec2 vUv; varying vec3 vCol;
      void main(){
        vUv = position.xy; vCol = vec3(0.);
        float ph = aS.w*50.;
        vec2 w = aS.xy*300. + uWind.xy*uTime*(.12+aS.z*.15) + vec2(sin(uTime*.3+ph), cos(uTime*.27+ph*1.7))*.8;
        vec2 xz = wrapXZ(w, uC.xz, 28.);
        float vis = (1.-smoothstep(9.,14.,length(xz-uC.xz)))*ambBiome(xz).x;
        ${HIDE}
        float rise = fract(aS.z + uTime*(.012+aS.w*.012));
        vec3 p = vec3(xz.x, max(fieldH(xz), uWaterY) + .2 + rise*7. + sin(uTime*.5+ph)*.2, xz.y);
        vec3 V = cameraPosition-p; float d = length(V); V /= max(d,1e-3);
        float back = pow(max(dot(V,-uSunDir),0.),3.);
        float tw = .6+.4*sin(uTime*(.8+aS.x)+ph);
        float I = (.55+back*1.4)*tw*vis*sin(rise*3.1416)*smoothstep(.8,2.5,d)*(1.-uDim);
        vCol = mix(vec3(.8,1.,.7), vec3(1.,.95,.7), aS.y)*(uSunCol*.9+uAmbSky*.8)*I;
        vec4 mv = viewMatrix*vec4(p,1.);
        mv.xy += position.xy*max(.04+aS.w*.05, d*.004);
        gl_Position = projectionMatrix*mv;
      }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vCol; void main(){ float r = max(1.-length(vUv),0.); gl_FragColor = vec4(vCol*(r*r*r + r*r*.2), 1.); }`,
    }), 6, 'ambient-spores');

    // light shafts: world-anchored beams along the sun direction
    const ns = Math.max(1, Math.round((arena ? 12 : 20) * Math.max(0.5, k) * (shafts > 0 ? 1 : 0))), SS = arena ? 44 : 60;
    out.shafts = mesh(quads(ns, R, 4), shader({
      uniforms: { ...U2, uGain: { value: Math.max(0, +shafts || 0) } }, ...ADD, side: THREE.DoubleSide,
      vertexShader: HEAD + `uniform float uGain; varying vec2 vUv; varying vec3 vCol; varying float vSeed;
      void main(){
        vUv = position.xy; vCol = vec3(0.); vSeed = aS.w;
        vec2 xz = wrapXZ(aS.xy*700., uC.xz, ${SS}.);
        float vis = (1.-smoothstep(${(SS * 0.3).toFixed(2)},${(SS * 0.5).toFixed(2)},length(xz-uC.xz)))*smoothstep(.2,.8,ambBiome(xz).x);
        if (uArena > .5) vis *= smoothstep(5.,9.,length(xz));
        ${HIDE}
        // keep beams steep enough to read as falling through a canopy
        vec3 L = normalize(vec3(uSunDir.x, max(uSunDir.y,.75), uSunDir.z));
        float t = position.y*.5+.5, len = 17.;
        vec3 foot = vec3(xz.x, max(fieldH(xz), uWaterY)-.5, xz.y);
        vec3 c = foot + L*len*t;
        vec3 V = cameraPosition-c; float d = length(V); V /= max(d,1e-3);
        vec3 side = cross(L, V); float sl = length(side); side = sl > 1e-3 ? side/sl : vec3(1.,0.,0.);
        float wid = (.6+aS.z*1.1)*mix(1.3,.75,t);
        vec3 w = c + side*position.x*wid;
        float along = abs(dot(L,V));
        float flick = .75+.25*sin(uTime*.4+aS.w*30.);
        float I = vis*flick*smoothstep(6.,16.,d)*(1.-smoothstep(.75,.97,along))*(.75+.5*pow(max(dot(V,-L),0.),2.))*hdCloud(xz)*(1.-uDim);
        vCol = (uSunCol*vec3(1.1,1.05,.8)+uAmbSky*.3)*I*.36*uGain*exp(-d*uFogDensity*.4);
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vCol; varying float vSeed;
      void main(){
        float t = vUv.y*.5+.5;
        float x = max(1.-abs(vUv.x),0.);
        float body = x*x*(3.-2.*x);
        float streak = .3+1.3*smoothstep(.25,.8,texture2D(uNoise, vec2(vUv.x*.45+vSeed*7., vSeed+uTime*.01)).r);
        float ends = smoothstep(0.,.22,t)*(1.-smoothstep(.45,.95,t));
        gl_FragColor = vec4(vCol*body*streak*ends, 1.);
      }`,
    }), 4, 'ambient-shafts');
  }

  if (mood === 'coast') {
    // curling wind streaks
    out.breeze = mesh(quads(Math.round(36 * k), R, 8), shader({
      uniforms: U2, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: HEAD + `varying vec2 vUv; varying vec3 vCol; varying float vA;
      void main(){
        vUv = position.xy;
        float life = 3.+aS.x*2.5, tt = uTime/life+aS.y*10., t = fract(tt), cyc = floor(tt);
        vec2 h = vec2(hdHash(vec2(cyc,aS.z*71.)), hdHash(vec2(aS.w*43.,cyc)));
        vec2 dir = normalize(uWind.xy+1e-4), xz0 = wrapXZ(h*300., uC.xz, 36.);
        float s = position.y*.5+.5, u = t*12. - s*4.5;
        vec2 xz = xz0 + dir*u + vec2(-dir.y,dir.x)*sin(u*.5+aS.w*9.)*.4;
        float y = max(fieldH(xz0), uWaterY) + .8 + aS.z*3.5 + sin(u*.7+aS.w*9.)*.3;
        vec3 c = vec3(xz.x, y, xz.y);
        vec3 V = normalize(cameraPosition-c+1e-4), side = normalize(cross(vec3(dir.x,0.,dir.y), V)+vec3(0.,1e-4,0.));
        vec3 w = c + side*position.x*.035*sin(s*3.1416);
        vCol = hdDim(hdFog(vec3(1.)*(uAmbSky+uSunCol*.8), w));
        vA = sin(t*3.1416)*.4*(1.-smoothstep(12.,18.,length(xz0-uC.xz)))*smoothstep(2.,5.,length(cameraPosition-c));
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vCol; varying float vA; void main(){ float s = vUv.y*.5+.5; gl_FragColor = vec4(vCol, vA*(1.-abs(vUv.x))*sin(s*3.1416)); }`,
    }), 5, 'ambient-breeze');
    // glints twinkling on the water
    out.glints = mesh(quads(Math.round(160 * k), R), shader({
      uniforms: U2, ...ADD,
      vertexShader: HEAD + `varying vec2 vUv; varying vec3 vCol;
      void main(){
        vUv = position.xy; vCol = vec3(0.);
        float life = 1.2+aS.x*1.5, tt = uTime/life+aS.y*10., t = fract(tt), cyc = floor(tt);
        vec2 xz = wrapXZ(vec2(hdHash(vec2(cyc,aS.z*83.)), hdHash(vec2(aS.w*29.,cyc)))*500., uC.xz, 50.);
        float vis = step(fieldH(xz), uWaterY-.05)*(1.-smoothstep(16.,25.,length(xz-uC.xz)));
        ${HIDE}
        vec3 p = vec3(xz.x, uWaterY+.08, xz.y);
        vec4 mv = viewMatrix*vec4(p,1.); float d = length(mv.xyz);
        float tw = sin(t*3.1416);
        vCol = uSunCol*vec3(1.,1.,.95)*tw*tw*2.2*vis*(1.-uDim)*exp(-d*uFogDensity);
        mv.xy += position.xy*max(.12, d*.012)*(.5+tw*.5);
        gl_Position = projectionMatrix*mv;
      }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vCol; void main(){ vec2 q = abs(vUv); float star = max(1.-(q.x*6.+q.y),0.)+max(1.-(q.y*6.+q.x),0.); float r = max(1.-length(vUv)*2.,0.); gl_FragColor = vec4(vCol*(star+r*r), 1.); }`,
    }), 6, 'ambient-glints');
  }
  return out;
}
