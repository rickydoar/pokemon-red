import * as THREE from 'three';
import { shader, QUALITY } from '../../../shared.js';
import { FIELD_GLSL } from '../../../field.js';
import { rng } from '../../../../core.js';

// GPU-animated life for the region: flames and embers, drifting leaves, mountain mist, crystal glints.

function quads(list, stride) {
  const n = list.length / stride, g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(n * 4), b = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { a[i * 4 + k] = list[i * stride + k]; b[i * 4 + k] = list[i * stride + 4 + k]; }
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4));
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4));
  g.instanceCount = n;
  return g;
}
const mesh = (g, m, name, order = 6) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = name; o.userData.noReflect = true; return o; };

/** fires: [{x,y,z,s}] */
export function makeFire(fires) {
  const R = rng(77), L = [];
  const per = QUALITY.low ? 2 : 4;
  for (const f of fires) {
    const seed = R() * 10;
    L.push(f.x, f.y, f.z, f.s, seed, 0, 0, 0); // halo
    L.push(f.x, f.y, f.z, f.s, seed, 1, 0, 0); // flame
    for (let i = 0; i < per; i++) L.push(f.x, f.y, f.z, f.s, R() * 10, 2, i / per, R());
  }
  return mesh(quads(L, 8), shader({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      attribute vec4 aA; attribute vec4 aB; varying vec2 vQ; varying vec4 vB; varying float vK; varying vec3 vW;
      void main(){
        float s = aA.w, kind = aB.y; vec3 c = aA.xyz; vec2 q = position.xy; vQ = q; vB = aB; vK = 0.;
        vec3 toC = cameraPosition - c; float d = length(toC);
        vec3 right = normalize(vec3(toC.z, 0., -toC.x) + vec3(1e-4, 0., 0.));
        vec3 w;
        if (kind < .5) {
          vec4 mv = viewMatrix * vec4(c + vec3(0., .35*s, 0.), 1.);
          mv.xy += q * 1.5 * s; mv.z += .4*s;
          vW = c; gl_Position = projectionMatrix * mv; return;
        } else if (kind < 1.5) {
          w = c + right * q.x * .62 * s + vec3(0., (q.y*.5+.5) * 1.35 * s - .08*s, 0.);
          w += normalize(toC) * .12 * s;
        } else {
          float k = fract(uTime * (.45 + aB.w*.3) + aB.z); vK = k;
          c += vec3(sin(aB.x*7.+k*5.)*.3*k + uWind.x*k*.8, .3 + k*2.2, cos(aB.x*5.+k*4.)*.3*k + uWind.y*k*.8) * s;
          vec4 mv = viewMatrix * vec4(c, 1.); mv.xy += q * .035 * s * (1.-k*.6);
          vW = c; gl_Position = projectionMatrix * mv; return;
        }
        vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
        if (d > 160.) gl_Position = vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec4 vB; varying float vK; varying vec3 vW;
      void main(){
        float kind = vB.y; vec3 col; float a;
        if (kind < .5) {
          float r = length(vQ); float fl = .9 + .1*sin(uTime*9.+vB.x*3.) + .05*sin(uTime*15.+vB.x);
          a = max(1.-r, 0.); a = a*a*.32*fl;
          col = vec3(1., .5, .16) * a; a = 0.;
        } else if (kind < 1.5) {
          float y = vQ.y*.5+.5, x = vQ.x;
          float n = texture2D(uNoise, vec2(x*.3+vB.x, y*.4-uTime*.8)).r;
          float n2 = texture2D(uNoise, vec2(x*.6+vB.x*.7, y*.7-uTime*1.4)).g;
          x += (n-.5)*1.1*y + sin(uTime*5.+vB.x)*.08*y;
          // three licking tongues
          float body = -1.;
          for (int i = 0; i < 3; i++) {
            float fi = float(i) - 1.;
            float hgt = (i == 1 ? 1. : .68) * (.85 + .15*sin(uTime*(7.+fi*2.)+vB.x+fi*3.));
            float yy = y/hgt;
            float cx = fi*.3*(1.-yy*.6);
            float wdt = (i == 1 ? .5 : .34)*sin(3.1416*pow(clamp(yy*.9+.1,0.,1.), .6));
            body = max(body, wdt - abs(x-cx) - step(1., yy));
          }
          body -= (n2-.4)*.6*y + y*.1;
          a = smoothstep(0., .05, body) * smoothstep(0., .05, y);
          float core = smoothstep(.1, .16, body - y*.3);
          float hot = smoothstep(.24, .3, body - y*.6);
          col = mix(vec3(1.7, .3, .03), vec3(2.1, .8, .08), core);
          col = mix(col, vec3(2.5, 1.6, .45), hot) * a;
          a *= .9;
        } else {
          float r = length(vQ); a = smoothstep(1., .2, r) * (1.-vK);
          col = vec3(3., 1.2, .3) * a; a *= .3;
        }
        gl_FragColor = vec4(hdDim(col), a);
      }`,
  }), 'pewter-fire');
}

/** Leaves tumbling around the camera wherever the autumn mask is on. */
export function makeLeaves(F, count = 110, keepOut = [0, 0, 0]) {
  const R = rng(31), n = Math.round(count * QUALITY.k), L = [];
  for (let i = 0; i < n; i++) L.push(R(), R(), R(), R(), R(), R(), R(), R());
  return mesh(quads(L, 8), shader({
    uniforms: { ...F.uniforms, uKeep: { value: new THREE.Vector3(...keepOut) } }, side: THREE.DoubleSide,
    vertexShader: FIELD_GLSL + /* glsl */`
      uniform vec3 uKeep; attribute vec4 aA; attribute vec4 aB; varying vec2 vQ; varying vec3 vC; varying vec3 vW;
      void main(){
        float S = 36.;
        vec3 fw = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
        vec2 ctr = cameraPosition.xz + fw.xz*10.;
        float life = 8. + aA.z*6., tt = uTime/life + aA.w*9., t = fract(tt), cyc = floor(tt);
        vec2 p = vec2(hdHash(vec2(cyc, aA.x*91.)), hdHash(vec2(aA.y*77., cyc)))*500. + uWind.xy*(t*life*1.1);
        p = ctr + mod(p - ctr + S*.5, S) - S*.5;
        float gy = max(fieldH(p), uWaterY);
        float aut = fieldC(p).g;
        float ph = aB.x*40.;
        vec3 w = vec3(p.x + sin(uTime*1.7+ph)*.5, gy + mix(6.+aB.y*3., .05, t), p.y + cos(uTime*1.3+ph)*.5);
        float vis = smoothstep(.5, .9, aut) * (1.-smoothstep(13., 17., length(p-ctr))) * smoothstep(0., .08, t) * (1.-smoothstep(.93, 1., t));
        vis *= smoothstep(1., 2.5, distance(w, cameraPosition)) * step(uKeep.z, distance(w.xz, uKeep.xy));
        float a = uTime*(2.+aB.z*3.)+ph, b = uTime*(1.5+aB.w*2.)+ph*2.;
        vec3 u = vec3(cos(a), sin(a)*.8, sin(b)*.6), v = normalize(cross(u, vec3(sin(b), .3, cos(a))));
        float sz = (.07 + aB.w*.06) * vis;
        w += (u*position.x*.7 + v*position.y) * sz;
        vQ = position.xy; vW = w;
        vec3 c = aB.z < .4 ? vec3(.85,.5,.06) : aB.z < .75 ? vec3(.8,.26,.04) : vec3(.6,.1,.04);
        vC = c * (uAmbSky*.9 + uSunCol*(.55+.35*abs(sin(a))));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec3 vC; varying vec3 vW;
      void main(){ float w = (1.-vQ.y*vQ.y); if (abs(vQ.x) > w) discard; gl_FragColor = vec4(hdDim(hdFog(vC*(vQ.x>0.?1.:.82), vW)), 1.); }`,
  }), 'pewter-leaves');
}

/** Soft drifting cloud banks. list: [{x,y,z,r}] */
export function makeMist(list) {
  const R = rng(12), L = [];
  for (const m of list) L.push(m.x, m.y, m.z, m.r, R() * 10, R(), m.a ?? 0.5, 0);
  return mesh(quads(L, 8), shader({
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec4 aA; attribute vec4 aB; varying vec2 vQ; varying vec4 vB; varying vec3 vW; varying float vF;
      void main(){
        vec3 c = aA.xyz; c.z += sin(uTime*.05 + aB.x)*6.; c.x += cos(uTime*.04 + aB.x)*3.;
        vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*vec2(aA.w*1.8, aA.w*.6);
        vQ = position.xy; vB = aB; vW = c; vF = smoothstep(aA.w*.8, aA.w*3., -mv.z);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec4 vB; varying vec3 vW; varying float vF;
      void main(){
        float r = length(vQ);
        float n = texture2D(uNoise, vQ*vec2(.35,.18)+vB.x+vec2(uTime*.006,0.)).r;
        float n2 = texture2D(uNoise, vQ*vec2(.8,.4)+vB.y*7.-vec2(uTime*.01,0.)).g;
        float a = smoothstep(1., .2, r + (n-.5)*.9 + (n2-.5)*.3) * smoothstep(1., .7, r);
        vec3 c = mix(uAmbSky*1.5 + uFogCol*.25, uSunCol*1.05 + uAmbSky*.5, smoothstep(-.6,.7,vQ.y+(n-.5)));
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), a*vB.z*vF);
      }`,
  }), 'pewter-mist', 4);
}

/** Pulsing glows and floating motes. list: [{x,y,z,r,c:[r,g,b],motes}] */
export function makeGlows(list) {
  const R = rng(5), L = [];
  for (const g of list) {
    L.push(g.x, g.y, g.z, g.r, R() * 10, g.c[0], g.c[1], g.c[2]);
    const n = Math.round((g.motes || 0) * QUALITY.k);
    for (let i = 0; i < n; i++) L.push(g.x + (R() - 0.5) * g.r * 2, g.y + (R() - 0.5) * g.r, g.z + (R() - 0.5) * g.r * 2, -0.06 - R() * 0.04, R() * 10, g.c[0] * 6, g.c[1] * 6, g.c[2] * 6);
  }
  return mesh(quads(L, 8), shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 aA; attribute vec4 aB; varying vec2 vQ; varying vec3 vC;
      void main(){
        vec3 c = aA.xyz; float r = abs(aA.w), k = .8+.2*sin(uTime*1.6+aB.x);
        if (aA.w < 0.) { c += vec3(sin(uTime*.5+aB.x*3.), sin(uTime*.7+aB.x*5.), cos(uTime*.4+aB.x))*.6; k = .5+.5*sin(uTime*2.5+aB.x*9.); }
        vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*r; if (aA.w > 0.) mv.z += r*.3;
        vQ = position.xy; vC = aB.yzw*k*(1.-smoothstep(120., 220., -mv.z));
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec3 vC;
      void main(){ float a = max(1.-length(vQ),0.); gl_FragColor = vec4(hdDim(vC*a*a), 1.); }`,
  }), 'pewter-glows');
}

/** Thin wood smoke. list: [{x,y,z}] */
export function makeSmoke(list) {
  const R = rng(8), L = [], per = Math.round(14 * Math.max(0.6, QUALITY.k));
  for (const m of list) for (let i = 0; i < per; i++) L.push(m.x, m.y, m.z, i / per, R() * 10, R(), 0, 0);
  return mesh(quads(L, 8), shader({
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec4 aA; attribute vec4 aB; varying vec2 vQ; varying vec2 vS; varying float vK; varying vec3 vW;
      void main(){
        float k = fract(uTime*.12 + aA.w);
        vec3 c = aA.xyz; c.y += k*7.; c.xz += uWind.xy*k*k*5.;
        c.x += sin(k*6.+aB.x)*.4*k; c.z += cos(k*5.+aB.x*2.)*.4*k;
        float r = mix(.3, 1.8, k), a = aB.x*6.+k;
        vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*r;
        vS = position.xy; vQ = mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy; vK = k; vW = c;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec2 vS; varying float vK; varying vec3 vW;
      void main(){
        float r = length(vS), n = texture2D(uNoise, vQ*.25+vK).r;
        float a = smoothstep(1., .2, r+(n-.5)*.8)*smoothstep(1., .75, r)*smoothstep(0., .15, vK)*(1.-smoothstep(.3, 1., vK))*.28;
        vec3 c = mix(uAmbSky*1.1, uAmbSky + uSunCol*.5, smoothstep(-.6, .8, vS.y));
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), a);
      }`,
  }), 'pewter-smoke', 5);
}
