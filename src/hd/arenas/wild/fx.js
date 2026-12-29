import * as THREE from 'three';
import { rng } from '../../../core.js';
import { shader } from '../../shared.js';
import { FIELD_GLSL } from '../../field.js';
import { quads, fxMesh, ADD } from './kit.js';

/** Shafts of light. list: [{x,y,z,w,len,k}] where x,y,z is the landing point. dir points to the sun. */
export function godRays(list, dir, color = [1, 0.85, 0.5]) {
  // Subdivide along the beam so the ribbon keeps facing the camera over its length.
  const N = 8, pos = [], idx = [];
  for (let i = 0; i <= N; i++) { pos.push(-1, i / N, 0, 1, i / N, 0); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const a = [], b = [], R = rng(31);
  for (const r of list) { a.push(r.x, r.y, r.z, r.w); b.push(r.len || 40, r.k ?? 1, R() * 10, 0); }
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(b), 4)); g.instanceCount = list.length;
  return fxMesh(g, shader({
    ...ADD, side: THREE.DoubleSide, uniforms: { uDir: { value: dir.clone().normalize() }, uCol: { value: new THREE.Color(...color) } },
    vertexShader: `attribute vec4 aP; attribute vec4 aB; uniform vec3 uDir; varying vec2 vUv; varying vec3 vK;
      void main(){
        float t = position.y; vUv = position.xy;
        vec3 c = aP.xyz + uDir*(t*aB.x - 2.);
        vec3 toC = cameraPosition-c; float d = length(toC); toC /= max(d,1e-3);
        vec3 side = cross(uDir, toC); float sl = length(side); side /= max(sl,1e-3);
        float w = aP.w*mix(1.2,.75,t);
        float fwd = .75 + .6*pow(max(dot(-toC,uDir),0.),2.);
        vK = vec3(aB.y*fwd*smoothstep(5.,16.,d)*smoothstep(.1,.5,sl), aB.z, aB.x);
        gl_Position = projectionMatrix*viewMatrix*vec4(c + side*position.x*w, 1.);
      }`,
    fragmentShader: `uniform vec3 uCol; varying vec2 vUv; varying vec3 vK;
      void main(){
        float x = vUv.x, t = vUv.y;
        float body = 1.-smoothstep(.0,1.,abs(x)); body = body*body*(3.-2.*body);
        float s1 = texture2D(uNoise, vec2(x*.3+vK.y, uTime*.01+vK.y*.3)).r;
        float s2 = texture2D(uNoise, vec2(x*.7+vK.y*2., uTime*.015+t*.05)).a;
        float streak = .6 + .7*smoothstep(.3,.8,s1*.75+s2*.25);
        float along = smoothstep(.04,.25,t)*(1.-smoothstep(.45,.95,t));
        float breathe = .8+.2*sin(uTime*.5+vK.y*3.);
        float drift = .8+.4*texture2D(uNoise, vec2(x*.2+t*.6-uTime*.01, t*1.5+vK.y)).g;
        gl_FragColor = vec4(uCol*body*streak*along*breathe*drift*vK.x*(1.-uDim), 1.);
      }`,
  }), 4);
}

/** Additive pools of light lying on the ground. list: [[x,z,r,R,G,B]] */
export function pools(F, list) {
  const N = 6, pos = [], idx = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) pos.push((i / N) * 2 - 1, (j / N) * 2 - 1, 0);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; idx.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const a = [], b = []; list.forEach(([x, z, r, R, G, B], i) => { a.push(x, z, r, i * 1.7); b.push(R, G, B, 0); });
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(b), 4)); g.instanceCount = list.length;
  return fxMesh(g, shader({
    ...ADD, side: THREE.DoubleSide, uniforms: { ...F.uniforms },
    vertexShader: FIELD_GLSL + `attribute vec4 aP; attribute vec4 aC; varying vec2 vUv; varying vec3 vC; varying vec2 vW;
      void main(){ vUv = position.xy; vec2 xz = aP.xy + position.xy*aP.z; vW = xz;
        vec3 w = vec3(xz.x, fieldH(xz)+.12, xz.y); float d = distance(w, cameraPosition);
        vC = aC.rgb*(.9+.1*sin(uTime*.8+aP.w))*exp(-d*uFogDensity*.8)*(1.-uDim);
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vC; varying vec2 vW; void main(){ float r = max(1.-length(vUv),0.); float n = texture2D(uNoise, vW/9.).r; gl_FragColor = vec4(vC*r*r*(.6+.8*n), 1.); }`,
  }), 2);
}

/** Blinking fireflies around anchors [[x,y,z,spread,n]]. */
export function fireflies(anchors, color = [1.6, 2.6, 0.5], color2 = [2.6, 2.0, 0.5]) {
  const a = [], b = [], R = rng(57); let n = 0;
  for (const [x, y, z, sp, k] of anchors) for (let i = 0; i < k; i++) { a.push(x + (R() - 0.5) * sp * 2, y + R() * sp * 0.6, z + (R() - 0.5) * sp * 2, R()); b.push(R(), R(), R(), R()); n++; }
  return fxMesh(quads(n, { aP: a, aS: b }), shader({
    ...ADD, uniforms: { uC0: { value: new THREE.Color(...color) }, uC1: { value: new THREE.Color(...color2) } },
    vertexShader: `attribute vec4 aP; attribute vec4 aS; uniform vec3 uC0; uniform vec3 uC1; varying vec2 vUv; varying vec3 vCol;
      void main(){
        vUv = position.xy; float ph = aP.w*60., t = uTime*(.5+aS.x*.5);
        vec3 p = aP.xyz + vec3(sin(t*.7+ph)*1.4+sin(t*1.9+ph*2.)*.3, sin(t*.9+ph*1.3)*.5+sin(t*2.3+ph)*.12, cos(t*.6+ph*1.7)*1.4+cos(t*1.7+ph)*.3);
        float blink = smoothstep(.15,.9,.5+.5*sin(uTime*(.8+aS.y*1.4)+ph));
        float d = distance(cameraPosition,p);
        float fade = smoothstep(4.,9.,d)*exp(-d*uFogDensity*.7);
        vCol = mix(uC0,uC1,aS.z)*(.25+blink*1.3)*fade*(1.-uDim*.5);
        vec4 mv = viewMatrix*vec4(p,1.); mv.xy += position.xy*max(.11+aS.w*.07, d*.009); gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vCol; void main(){ float r = max(1.-length(vUv),0.); float core = smoothstep(.72,.85,r); gl_FragColor = vec4(vCol*(core*1.6 + r*r*r*.35), 1.); }`,
  }), 7);
}

/** Rising spores or drifting motes. anchors [[x,y,z,spread,n,rise]] */
export function motes(anchors, color, { size = 0.06, rise = 5, speed = 1 } = {}) {
  const a = [], b = [], R = rng(91); let n = 0;
  for (const [x, y, z, sp, k] of anchors) for (let i = 0; i < k; i++) { a.push(x + (R() - 0.5) * sp * 2, y, z + (R() - 0.5) * sp * 2, R()); b.push(R(), R(), R(), R()); n++; }
  return fxMesh(quads(n, { aP: a, aS: b }), shader({
    ...ADD, uniforms: { uC: { value: new THREE.Color(...color) } },
    vertexShader: `attribute vec4 aP; attribute vec4 aS; uniform vec3 uC; varying vec2 vUv; varying vec3 vCol;
      void main(){
        vUv = position.xy; float t = fract(uTime*(.07+aS.x*.06)*${speed.toFixed(2)} + aP.w);
        vec3 p = aP.xyz + vec3(sin(t*7.+aS.y*20.)*.5, t*${rise.toFixed(2)}*(.6+aS.z*.8), cos(t*6.+aS.w*20.)*.5);
        float d = distance(cameraPosition,p);
        vCol = uC*sin(t*3.1416)*(.4+.6*aS.w)*smoothstep(1.5,4.,d)*(1.-uDim*.5);
        vec4 mv = viewMatrix*vec4(p,1.); mv.xy += position.xy*max(${size.toFixed(3)}*(.6+aS.y*.8), d*.004); gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vCol; void main(){ float r = max(1.-length(vUv),0.); gl_FragColor = vec4(vCol*r*r, 1.); }`,
  }), 7);
}

/** Low drifting mist cards. list [[x,y,z,w,h,alpha]] */
export function mist(list, color) {
  const a = [], b = [], R = rng(12);
  for (const [x, y, z, w, h, k] of list) { a.push(x, y, z, w); b.push(h, k, R() * 10, 0); }
  return fxMesh(quads(list.length, { aP: a, aB: b }), shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(...color) } },
    vertexShader: `attribute vec4 aP; attribute vec4 aB; uniform vec3 uC; varying vec2 vUv; varying vec4 vC; varying float vS;
      void main(){
        vUv = position.xy; vS = aB.z;
        vec3 toC = cameraPosition-aP.xyz; float d = length(toC);
        vec3 side = normalize(vec3(toC.z, 0., -toC.x)+1e-4);
        vec3 p = aP.xyz + side*position.x*aP.w + vec3(0., position.y*aB.x, 0.);
        float s = pow(max(dot(-toC/max(d,1e-3),uSunDir),0.),4.);
        vC = vec4(hdDim(uC + uSunCol*s*.3), aB.y*smoothstep(aP.w*.6, aP.w*1.8+6., d));
        gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `varying vec2 vUv; varying vec4 vC; varying float vS;
      void main(){
        float m = max(1.-length(vUv),0.); m = m*m*(3.-2.*m);
        float n = texture2D(uNoise, vec2(vUv.x*.5+vS+uTime*.01, vUv.y*.25+vS)).r*.6 + texture2D(uNoise, vec2(vUv.x*1.1-uTime*.015, vUv.y*.5+vS*2.)).g*.4;
        gl_FragColor = vec4(vC.rgb, clamp(m*smoothstep(.2,.8,n)*vC.a*1.6, 0., 1.));
      }`,
  }), 3);
}

/** Tumbling leaves falling through the arena. cols: three hex colors. */
export function fallingLeaves(F, n, cols, { size = 0.11, span = 44, height = 12, drift = 8, maple = true } = {}) {
  const a = [], R = rng(404); for (let i = 0; i < n * 4; i++) a.push(R());
  return fxMesh(quads(n, { aS: a }), shader({
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    uniforms: { ...F.uniforms, uA: { value: new THREE.Color(cols[0]) }, uB: { value: new THREE.Color(cols[1]) }, uCc: { value: new THREE.Color(cols[2]) } },
    vertexShader: FIELD_GLSL + `attribute vec4 aS; uniform vec3 uA; uniform vec3 uB; uniform vec3 uCc; varying vec2 vUv; varying vec4 vCol;
      void main(){
        vUv = position.xy;
        float life = 8.+aS.x*6., tt = uTime/life + aS.y*10., t = fract(tt), cyc = floor(tt);
        float h1 = hdHash(vec2(cyc, aS.z*91.)), h2 = hdHash(vec2(aS.x*57., cyc));
        float ph = aS.w*40.;
        vec2 xz = (vec2(h1,h2)-.5)*${span.toFixed(1)} + uWind.xy*(t-.5)*${drift.toFixed(1)}*(.6+aS.z*.8);
        xz += vec2(sin(uTime*1.4+ph), cos(uTime*1.1+ph*1.3))*.7;
        vec3 p = vec3(xz.x, fieldH(xz) + mix(${height.toFixed(1)}*(.5+aS.z*.6), .1, t) + sin(uTime*2.+ph)*.15, xz.y);
        float a1 = uTime*(1.2+aS.x*2.)+ph, a2 = uTime*(.8+h2*1.6)+ph*2.;
        vec3 ax = normalize(vec3(cos(a1), sin(a2)*.8, sin(a1)));
        vec3 ay = normalize(cross(ax, vec3(sin(a2), cos(a2*.7)+1.2, cos(a1))));
        vec3 nn = cross(ax, ay);
        vec3 w = p + (ax*position.x + ay*position.y)*${size.toFixed(3)}*(.75+aS.x*.6);
        vec3 Vv = cameraPosition-w; float d = length(Vv); Vv /= max(d,1e-3);
        vec3 alb = aS.w < .4 ? uA : aS.w < .75 ? uB : uCc;
        float back = pow(max(dot(Vv,-uSunDir),0.),3.);
        vCol.rgb = hdDim(hdFog(alb*(uAmbSky*.9 + uSunCol*(.6+.35*abs(dot(nn,uSunDir)) + back*.6)), w));
        vCol.a = smoothstep(0.,.1,t)*(1.-smoothstep(.9,1.,t))*smoothstep(1.5,3.5,d);
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader: `varying vec2 vUv; varying vec4 vCol;
      void main(){ ${LEAF_SHAPE(maple)}
        float a = (1.-smoothstep(-.08,.04,sd))*vCol.a; if (a < .03) discard;
        gl_FragColor = vec4(vCol.rgb*(.88+.2*vUv.x), a); }`,
  }), 5);
}
export const LEAF_SHAPE = (maple) => maple
  ? `vec2 q = vUv - vec2(0.,-.15); float an = atan(q.x, q.y+1e-4); float lob = pow(abs(cos(an*2.5)),.7); float rad = (.62+.36*lob)*(1.-.3*smoothstep(.5,2.4,abs(an))); rad *= 1.-.45*smoothstep(2.3,2.9,abs(an)); float sd = length(q)-rad;`
  : `vec2 q = vUv; float sd = abs(q.x) - .6*sqrt(max(1.-q.y*q.y,0.))*(1.-.3*q.y);`;

/** Leaves lying on the ground. list [[x,y,z,size,hex]] */
export function litter(list, maple = true) {
  const a = [], b = [], R = rng(77), c = new THREE.Color();
  for (const [x, y, z, s, hex] of list) { c.set(hex); a.push(x, y, z, s); b.push(c.r, c.g, c.b, R() * 6.283); }
  return fxMesh(quads(list.length, { aP: a, aC: b }), shader({
    side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aP; attribute vec4 aC; varying vec2 vUv; varying vec3 vCol;
      void main(){ vUv = position.xy; float cs = cos(aC.w), sn = sin(aC.w);
        vec2 o = mat2(cs,sn,-sn,cs)*position.xy*aP.w;
        vec3 w = aP.xyz + vec3(o.x, .03 + (position.y*.5+.5)*.03, o.y);
        vCol = hdDim(hdFog(aC.rgb*(hdAmbient(vec3(0.,1.,0.)) + uSunCol*clamp(uSunDir.y*.6+.4,0.,1.)*.9*hdCloud(w.xz)), w));
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vCol; void main(){ ${LEAF_SHAPE(maple)} if (sd > 0.) discard; gl_FragColor = vec4(vCol*(.85+.25*vUv.x), 1.); }`,
  }), 0);
}
