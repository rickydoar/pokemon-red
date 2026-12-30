import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader, QUALITY } from '../../../../hd/shared.js';

// Fire, bursts and heat shimmer of the forge hall. Each effect is one draw call.

export const GROUPS = 8; // 0 ambient, 1..4 quiz bursts, 5 arena burst, 6 arena ambient, 7 victory

function quads(n, sizes, fill) {
  const pos = new Float32Array(n * 12), corner = new Float32Array(n * 8), idx = new Uint32Array(n * 6);
  const A = Object.fromEntries(Object.entries(sizes).map(([k, s]) => [k, new Float32Array(n * 4 * s)]));
  for (let q = 0; q < n; q++) {
    const d = fill(q);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((c, k) => {
      const v = q * 4 + k; pos.set(d.p, v * 3); corner.set(c, v * 2);
      for (const a in sizes) A[a].set(d[a], v * sizes[a]);
    });
    idx.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aQ', new THREE.BufferAttribute(corner, 2));
  for (const a in sizes) g.setAttribute(a, new THREE.BufferAttribute(A[a], sizes[a]));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
const fxMesh = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o; };
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
const PRE = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const PICK = `uniform float uG[${GROUPS}]; float grp(float g){ int i = int(g+.5); float v = uG[0]; for (int k = 1; k < ${GROUPS}; k++) if (k == i) v = uG[k]; return v; }`;

export const groups = () => ({ value: Array.from({ length: GROUPS }, (_, i) => (i === 0 || i === 6 ? 1 : 0)) });

/** Layered toon flames. list: [{x,y,z,s,tall,g,pulse}] */
export function flames(list, G, F) {
  const R = rng(91), seeds = list.map(() => R() * 10);
  const g = quads(list.length * 2, { aD: 4, aE: 2 }, (q) => {
    const f = list[q >> 1];
    return { p: [f.x, f.y, f.z], aD: [f.s, seeds[q >> 1] + (q & 1) * 3.1, q & 1, f.s * (f.tall ?? 1)], aE: [f.g ?? 0, f.pulse ?? 0] };
  });
  const m = shader({
    ...PRE, uniforms: { uG: G, uExcite: F.uExcite },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec4 aD; attribute vec2 aE; uniform float uExcite; ${PICK}
      varying vec2 vQ; varying vec3 vD; varying vec3 vW;
      void main(){
        vec3 toC = cameraPosition - position; vec3 rt = normalize(vec3(toC.z, 0., -toC.x) + vec3(1e-5,0.,0.));
        vec3 fw = normalize(vec3(toC.x, 0., toC.z) + vec3(0.,0.,1e-5));
        float k = grp(aE.x);
        if (aE.y > 0.) k *= .35 + .9*smoothstep(.2,.9,sin(uTime*1.3+aE.y*6.28));
        float L = aD.z, s = aD.x*(1.-L*.25)*min(k,1.)*(1.+max(k-1.,0.)*.4);
        float w = s*1.1, h = aD.w*(2.3-L*.8)*k*(1.+uExcite*.45);
        vQ = vec2(aQ.x, aQ.y*.5+.5); vD = vec3(aD.y, L, step(6.5,aE.x));
        // lean back a little so flames keep their height from the high camera
        vec3 c = position + rt*aQ.x*w + fw*((.15+.2*L)*s - vQ.y*h*.25) + vec3(0., vQ.y*h - .06*s, 0.);
        vW = c; gl_Position = k < .01 ? vec4(2.,2.,2.,1.) : projectionMatrix*viewMatrix*vec4(c,1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec3 vD; varying vec3 vW;
      float tongue(vec2 p, float o, float w, float h, float sd){
        float y = clamp(p.y/h, 0., 1.);
        float sway = (sin(uTime*6.+sd*7.-y*6.)*.16 + sin(uTime*3.7+sd*2.-y*3.)*.1)*y;
        float x = p.x - o*(1.-y*.5) - sway;
        float prof = w*pow(max(1.-y,0.),.7)*(.75+.35*smoothstep(0.,.3,y));
        return (prof - abs(x))*3. - step(1.,y);
      }
      void main(){
        float t = uTime, sd = vD.x, y = vQ.y;
        float n1 = texture2D(uNoise, vec2(vQ.x*.2+sd, y*.3 - t*.55)).r;
        float n2 = texture2D(uNoise, vec2(vQ.x*.45+sd*1.7, y*.55 - t*.95)).g;
        vec2 p = vec2(vQ.x + (n1-.5)*.6*y, y);
        float f = tongue(p, 0., .5, .95, sd);
        f = max(f, tongue(p, .36, .3, .6+.12*sin(t*6.1+sd*3.), sd+1.));
        f = max(f, tongue(p, -.36, .3, .55+.12*sin(t*5.7+sd*5.), sd+2.));
        f -= (n2-.4)*1.8*smoothstep(.2,.8,y);
        f -= smoothstep(.85,1.,abs(vQ.x));
        float a = smoothstep(.0,.08,f)*smoothstep(0.,.06,y);
        if (a < .01) discard;
        float heat = f*.9 - y*1.1 + vD.y*.25 + vD.z*.3;
        vec3 c = vec3(1.15,.13,.01);
        c = mix(c, vec3(1.7,.5,.02), smoothstep(.2,.3,heat));
        c = mix(c, vec3(2.3,1.35,.25), smoothstep(.6,.72,heat));
        a *= smoothstep(2.5,5.,length(vW-cameraPosition));
        gl_FragColor = vec4(hdDim(c)*a, a);
      }`,
  });
  return fxMesh(g, m, 6);
}

/** A curtain of roaring fire in the XY plane, for the great forge. */
export function fireWall(w, h, F, S) {
  const m = shader({
    ...PRE, uniforms: { uExcite: F.uExcite, uSurge: S.uSurge, uWon: S.uWon, uAsp: { value: w / h } },
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      uniform float uExcite, uSurge, uWon, uAsp; varying vec2 vU;
      void main(){
        vec2 p = vec2((vU.x-.5)*uAsp, vU.y); float t = uTime;
        float x = abs(vU.x-.5)*2.;
        float env = (.62 + .3*(1.-x*x) + .08*sin(p.x*5.+t*1.3))*(.85+.25*uExcite+.3*uSurge);
        float n1 = texture2D(uNoise, vec2(p.x*.9, p.y*.6-t*.45)).r;
        float n2 = texture2D(uNoise, vec2(p.x*2.1+.3, p.y*1.3-t*.8)).g;
        float n3 = texture2D(uNoise, vec2(p.x*4., p.y*2.5-t*1.2)).a;
        float f = (env - p.y)*1.6 + (n1-.5)*.9 + (n2-.5)*.6 + (n3-.5)*.25;
        f -= smoothstep(.75,1.,x)*1.2 + smoothstep(.85,1.,p.y);
        float a = smoothstep(0.,.05,f);
        if (a < .01) discard;
        f += uWon*.15;
        vec3 c = vec3(.8,.07,.01);
        c = mix(c, vec3(1.25,.28,.02), smoothstep(.2,.26,f));
        c = mix(c, vec3(1.6,.65,.08), smoothstep(.6,.66,f));
        c = mix(c, vec3(1.9,1.1,.3), smoothstep(1.1,1.16,f));
        c *= .8; gl_FragColor = vec4(hdDim(c)*a, a);
      }`,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), m); o.renderOrder = 5; return o;
}

/** One-shot spark fountains. list: [{x,y,z,g,n,r}] fired by uB[g] = (age, r, g, b). */
export function bursts(list) {
  const R = rng(17), items = [];
  for (const b of list) for (let i = 0; i < Math.round((b.n ?? 60) * QUALITY.k); i++) items.push(b);
  const g = quads(items.length, { aV: 4, aG: 2 }, (q) => {
    const b = items[q], a = R() * 6.283, sp = (b.sp ?? 3) * (0.3 + R());
    return { p: [b.x + (R() - 0.5) * (b.w ?? 0.5), b.y, b.z + (R() - 0.5) * (b.d ?? 0.5)], aV: [Math.cos(a) * sp, (b.up ?? 6) * (0.5 + R() * 0.8), Math.sin(a) * sp, R()], aG: [b.g, 0.05 + R() * 0.07] };
  });
  const uB = { value: Array.from({ length: GROUPS }, () => new THREE.Vector4(9, 1, 1, 1)) };
  const m = shader({
    ...ADD, uniforms: { uB },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec4 aV; attribute vec2 aG; uniform vec4 uB[${GROUPS}]; varying vec2 vQ; varying vec3 vC;
      void main(){
        int i = int(aG.x+.5); vec4 B = uB[0]; for (int k = 1; k < ${GROUPS}; k++) if (k == i) B = uB[k];
        float life = .7+aV.w*.8, t = B.x - fract(aV.w*7.3)*.35;
        float k = t/life;
        vec3 c = position + aV.xyz*t; c.y -= 4.5*t*t;
        vec4 mv = viewMatrix*vec4(c,1.);
        mv.xy += aQ*aG.y*(1.-k*.6)*vec2(1.,1.5);
        vQ = aQ; vC = B.yzw*(1.-k)*(1.-k)*3.;
        gl_Position = (t < 0. || k > 1.) ? vec4(2.,2.,2.,1.) : projectionMatrix*mv;
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; void main(){ float r = max(1.-length(vQ),0.); gl_FragColor = vec4(vC*r*r, 1.); }`,
  });
  return { mesh: fxMesh(g, m, 8), uB: uB.value };
}

/** Soft glows driven each frame: [{x,y,z,r}] with settable colour. */
export function glows(list) {
  const g = quads(list.length, { aC: 4 }, (q) => ({ p: [list[q].x, list[q].y, list[q].z], aC: [0, 0, 0, list[q].r] }));
  const attr = g.attributes.aC; attr.setUsage(THREE.DynamicDrawUsage);
  const m = shader({
    ...ADD,
    vertexShader: `attribute vec2 aQ; attribute vec4 aC; varying vec2 vQ; varying vec3 vC;
      void main(){ vec4 mv = viewMatrix*vec4(position,1.); mv.z += min(1., -mv.z*.3); mv.xy += aQ*aC.w; vQ = aQ; vC = aC.rgb;
        gl_Position = dot(aC.rgb, vec3(1.)) < .005 ? vec4(2.,2.,2.,1.) : projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; void main(){ float r = max(1.-length(vQ),0.); gl_FragColor = vec4(vC*r*r*r, 1.); }`,
  });
  return {
    mesh: fxMesh(g, m, 7),
    set(i, r, gg, b) { for (let k = 0; k < 4; k++) attr.setXYZ(i * 4 + k, r, gg, b); attr.needsUpdate = true; },
  };
}

/** Sweeping alarm beams on the floor around each beacon. list: [{x,y,z,i}] */
export function alarmBeams(list, S, n) {
  const g = quads(list.length, { aI: 1 }, (q) => ({ p: [list[q].x, list[q].y, list[q].z], aI: [list[q].i] }));
  const m = shader({
    ...ADD, uniforms: { uQuiz: S.uQuiz },
    vertexShader: `attribute vec2 aQ; attribute float aI; uniform vec4 uQuiz[${n}]; varying vec3 vQ;
      void main(){ int i = int(aI+.5); vec4 s = uQuiz[0]; for (int k = 1; k < ${n}; k++) if (k == i) s = uQuiz[k];
        vQ = vec3(aQ, s.z); vec3 c = position + vec3(aQ.x*6., 0., aQ.y*6.); c.y = .12;
        gl_Position = s.z < .02 ? vec4(2.,2.,2.,1.) : projectionMatrix*viewMatrix*vec4(c,1.); }`,
    fragmentShader: `varying vec3 vQ; void main(){ float r = length(vQ.xy); float a = atan(vQ.y, vQ.x) - uTime*9.;
      float b = pow(abs(cos(a)), 10.)*(1.-smoothstep(.1,1.,r)); gl_FragColor = vec4(vec3(1.6,.08,.04)*b*min(vQ.z*2.,1.), 1.); }`,
  });
  return fxMesh(g, m, 4);
}

/** Rising ribbons of shimmering hot air. list: [{x,y,z,w,h,a}] */
export function shimmer(list) {
  const R = rng(33);
  const g = quads(list.length, { aD: 4 }, (q) => { const s = list[q]; return { p: [s.x, s.y, s.z], aD: [s.w, s.h, s.a ?? 1, R() * 10] }; });
  const m = shader({
    ...ADD,
    vertexShader: `attribute vec2 aQ; attribute vec4 aD; varying vec2 vQ; varying vec3 vD;
      void main(){ float y = aQ.y*.5+.5; vec3 rt = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
        vec3 c = position + rt*aQ.x*aD.x + vec3(0., y*aD.y, -y*aD.y*.35);
        vQ = vec2(aQ.x, y); vD = vec3(aD.z*smoothstep(3.,8.,length(c-cameraPosition)), aD.w, aD.x/aD.y);
        gl_Position = projectionMatrix*viewMatrix*vec4(c,1.); }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec3 vD;
      void main(){
        float y = vQ.y, t = uTime;
        vec2 p = vec2(vQ.x*vD.z*2., y);
        float wob = sin(y*14.-t*5.+vD.y)*.06 + sin(y*23.-t*7.)*.03;
        float n = texture2D(uNoise, vec2(p.x*.35+wob+vD.y, y*.5-t*.35)).r;
        float n2 = texture2D(uNoise, vec2(p.x*.8-wob+vD.y, y*.9-t*.6)).g;
        float wisp = smoothstep(.55,.75,n*.65+n2*.5);
        float ripple = smoothstep(.75,1.,sin((y*9.-t*2.2+n*2.)*3.1416))*.35;
        float mask = (1.-smoothstep(.4,1.,abs(vQ.x)))*smoothstep(0.,.15,y)*(1.-smoothstep(.3,1.,y));
        float a = (wisp*.7+ripple*wisp+.18)*mask*vD.x;
        gl_FragColor = vec4(vec3(1.,.36,.1)*a*.16*(1.-uDim), 1.);
      }`,
  });
  return fxMesh(g, m, 9);
}
