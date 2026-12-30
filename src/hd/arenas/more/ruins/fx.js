import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { count } from './kit.js';

// GPU-animated ambience. Each effect is a single draw call.

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true };
const ALPHA = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true };
export const PREMUL = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

function inst(attrs, rows = 1) {
  const g = new THREE.InstancedBufferGeometry(), pos = [], idx = [];
  for (let i = 0; i <= rows; i++) { const y = (i / rows) * 2 - 1; pos.push(-1, y, 0, 1, y, 0); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  let n = 0;
  for (const k in attrs) { g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(attrs[k]), 4)); n = attrs[k].length / 4; }
  g.instanceCount = n; return g;
}
function fxMesh(g, m, order, name) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = name; o.userData.noReflect = true; return o; }
const col = (c) => ({ value: new THREE.Color().setRGB(c[0], c[1], c[2]) });
const lin = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };

/** Collects the small effects of one arena. Positions are world [x,y,z]. */
export class Ambience {
  constructor(seed = 1) { this.R = rng(seed); this.H = [[], []]; this.M = [[], [], []]; this.S = [[], [], []]; this.F = [[], []]; this.G = [[], []]; }

  /** Soft halo. flick > 0 makes it stutter like failing electrics. */
  halo(p, size, hex, k = 0.3, flick = 0) {
    this.H[0].push(p[0], p[1], p[2], size); this.H[1].push(...lin(hex, k), flick ? -1 - flick : this.R() * 6.28);
  }
  /** Drifting motes around p. rise < 0 falls. */
  motes(p, spread, n, hex, { k = 1.5, size = 0.06, rise = 4, speed = 0.1 } = {}) {
    const c = lin(hex, k), R = this.R;
    for (let i = 0, m = count(n); i < m; i++) {
      const a = R() * 6.283, d = Math.sqrt(R()) * spread;
      this.M[0].push(p[0] + Math.cos(a) * d, p[1], p[2] + Math.sin(a) * d, size * (0.6 + R() * 0.8));
      this.M[1].push(...c, R());
      this.M[2].push(rise * (0.6 + R() * 0.8), speed * (0.7 + R() * 0.6), R() * 6.28, Math.min(0.8, spread * 0.3));
    }
  }
  /** Shaft of light from source a to landing b. */
  shaft(a, b, w0, w1, k = 1) { this.S[0].push(...a, w0); this.S[1].push(...b, w1); this.S[2].push(k, this.R() * 10, 0, 0); }
  /** Drifting mist card. */
  mist(p, w, h, a = 0.2) { this.F[0].push(p[0], p[1], p[2], w); this.F[1].push(h, a, this.R() * 10, 0); }
  /** Four-point twinkle. */
  glint(p, size, hex = 0xffffff, k = 1.5) { this.G[0].push(p[0], p[1], p[2], size); this.G[1].push(...lin(hex, k), this.R()); }

  build(parent, F, { shaft = [0.3, 0.25, 0.15], mist = [0.5, 0.5, 0.6] } = {}) {
    const ex = { uExcite: F.uExcite };
    if (this.H[0].length) parent.add(fxMesh(inst({ aP: this.H[0], aC: this.H[1] }), shader({
      ...ADD, uniforms: ex,
      vertexShader: `attribute vec4 aP; attribute vec4 aC; uniform float uExcite; varying vec2 vQ; varying vec3 vC;
        void main(){ vQ = position.xy; vec3 toC = cameraPosition-aP.xyz; float d = length(toC);
          vec3 p = aP.xyz + toC/max(d,1e-3)*min(aP.w*.45, d*.5);
          float f = aC.w < 0. ? mix(1., step(.35, hdHash(vec2(floor(uTime*11.), aC.w*7.)))*.8+.2, step(.55, sin(uTime*.9+aC.w*3.))) : .88+.12*sin(uTime*1.3+aC.w);
          vC = aC.rgb*f*(1.+uExcite*.6)*exp(-d*uFogDensity*.5)*(1.-uDim*.7)*smoothstep(1.5,5.,d);
          vec4 mv = viewMatrix*vec4(p,1.); mv.xy += position.xy*aP.w; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec2 vQ; varying vec3 vC; void main(){ float r = max(1.-length(vQ),0.); gl_FragColor = vec4(vC*r*r*r, 1.); }`,
    }), 7, 'halos'));
    if (this.M[0].length) parent.add(fxMesh(inst({ aP: this.M[0], aC: this.M[1], aD: this.M[2] }), shader({
      ...ADD, uniforms: ex,
      vertexShader: `attribute vec4 aP; attribute vec4 aC; attribute vec4 aD; uniform float uExcite; varying vec2 vQ; varying vec3 vC;
        void main(){ vQ = position.xy; float t = fract(uTime*aD.y + aC.w);
          vec3 p = aP.xyz + vec3(sin(t*6.+aD.z)*aD.w + sin(uTime*.7+aD.z*3.)*.2, t*aD.x, cos(t*5.+aD.z*1.7)*aD.w);
          vec4 mv = viewMatrix*vec4(p,1.); float d = max(-mv.z, .01);
          float r = max(aP.w, d*.0022);
          vC = aC.rgb*sin(t*3.1416)*(.65+.35*sin(uTime*3.+aD.z*5.))*smoothstep(1.5,4.,d)*(aP.w/r)*(1.+uExcite)*(1.-uDim*.6)*exp(-d*uFogDensity*.5);
          mv.xy += position.xy*r; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec2 vQ; varying vec3 vC; void main(){ float r = max(1.-length(vQ),0.); gl_FragColor = vec4(vC*(r*r + smoothstep(.6,.8,r)*.6), 1.); }`,
    }), 8, 'motes'));
    if (this.S[0].length) parent.add(fxMesh(inst({ aA: this.S[0], aB: this.S[1], aD: this.S[2] }, 8), shader({
      ...ADD, uniforms: { uC: col(shaft) },
      vertexShader: `attribute vec4 aA; attribute vec4 aB; attribute vec4 aD; varying vec2 vQ; varying vec3 vK; varying vec3 vW;
        void main(){ float t = position.y*.5+.5; vQ = vec2(position.x, t);
          vec3 ax = normalize(aB.xyz-aA.xyz), c = mix(aA.xyz, aB.xyz, t);
          vec3 toC = cameraPosition-c; float d = length(toC); toC /= max(d,1e-3);
          vec3 sd = cross(ax,toC); float sl = length(sd); sd /= max(sl,1e-3);
          vW = c + sd*position.x*mix(aA.w,aB.w,t);
          vK = vec3(aD.x*smoothstep(3.,12.,d)*smoothstep(.08,.4,sl)*(.85+.4*pow(max(dot(toC,ax),0.),2.)), aD.y, 0.);
          gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      fragmentShader: `uniform vec3 uC; varying vec2 vQ; varying vec3 vK; varying vec3 vW;
        void main(){ float x = vQ.x, t = vQ.y;
          float body = 1.-smoothstep(.35,1.,abs(x));
          float s1 = texture2D(uNoise, vec2(x*.35+vK.y, uTime*.008+vK.y*.3)).r;
          float s2 = texture2D(uNoise, vec2(x*.9+vK.y*2., uTime*.012)).g;
          float streak = .45 + .8*smoothstep(.3,.8,s1) + .3*s2*s2;
          float along = smoothstep(0.,.18,t)*(1.-smoothstep(.9,1.,t))*mix(1.15,.85,t);
          float dust = .8+.4*texture2D(uNoise, vec2(x*.25+vK.y, t*1.2-uTime*.02)).g;
          float breathe = .85+.15*sin(uTime*.6+vK.y*3.);
          gl_FragColor = vec4(uC*body*streak*along*dust*breathe*vK.x*smoothstep(-.2,1.,vW.y)*(1.-uDim), 1.); }`,
    }), 6, 'shafts'));
    if (this.F[0].length) parent.add(fxMesh(inst({ aP: this.F[0], aD: this.F[1] }), shader({
      ...ALPHA, uniforms: { uC: col(mist) },
      vertexShader: `attribute vec4 aP; attribute vec4 aD; varying vec2 vQ; varying vec2 vK;
        void main(){ vQ = position.xy; vec3 toC = cameraPosition-aP.xyz; float d = length(toC);
          vec3 sd = normalize(vec3(toC.z, 0., -toC.x)+1e-4);
          vec3 p = aP.xyz + sd*position.x*aP.w + vec3(0., position.y*aD.x, 0.);
          vK = vec2(aD.y*smoothstep(aP.w*.5, aP.w*1.5+6., d), aD.z);
          gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform vec3 uC; varying vec2 vQ; varying vec2 vK;
        void main(){ float m = max(1.-length(vQ),0.); m = m*m*(3.-2.*m);
          float n = texture2D(uNoise, vec2(vQ.x*.5+vK.y+uTime*.012, vQ.y*.25+vK.y)).r*.6 + texture2D(uNoise, vec2(vQ.x*1.1-uTime*.018, vQ.y*.5+vK.y*2.)).g*.4;
          gl_FragColor = vec4(hdDim(uC), clamp(m*smoothstep(.2,.8,n)*vK.x*1.6, 0., 1.)); }`,
    }), 5, 'mist'));
    if (this.G[0].length) parent.add(fxMesh(inst({ aP: this.G[0], aC: this.G[1] }), shader({
      ...ADD, uniforms: ex,
      vertexShader: `attribute vec4 aP; attribute vec4 aC; uniform float uExcite; varying vec2 vQ; varying vec3 vC;
        void main(){ vQ = position.xy; float ph = aC.w*50.;
          float tw = pow(max(sin(uTime*(.8+aC.w*1.2)+ph),0.), 6.);
          vec3 toC = cameraPosition-aP.xyz; float d = length(toC);
          vec4 mv = viewMatrix*vec4(aP.xyz + toC/max(d,1e-3)*.6, 1.);
          vC = aC.rgb*(tw+uExcite*.4)*(1.-uDim*.7)*smoothstep(2.,6.,d);
          mv.xy += position.xy*max(aP.w, d*.006)*(.4+.6*tw+uExcite*.3); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec2 vQ; varying vec3 vC; void main(){ vec2 a = abs(vQ);
          float s = max(max(0.,1.-a.x*9.-a.y), max(0.,1.-a.y*9.-a.x)); float r = max(1.-length(vQ)*1.6,0.);
          gl_FragColor = vec4(vC*(s*s*1.5 + r*r*.5), 1.); }`,
    }), 8, 'glints'));
  }
}

/** Snowfall wrapped around the camera, plus a fixed column of heavier snow. */
export function snowfall(n, { box = 36, top = 18, color = [1.1, 1.2, 1.35], size = 0.05, speed = 1.3, wind = [0.5, 0.2], center = null, clear = 0.5 } = {}) {
  const R = rng(n + 17), a = [], m = count(n, 50);
  for (let i = 0; i < m * 4; i++) a.push(R());
  return fxMesh(inst({ aS: a }), shader({
    ...ALPHA,
    uniforms: { uC: col(color), uB: { value: new THREE.Vector4(box, top, size, speed) }, uWn: { value: new THREE.Vector2(...wind) }, uO: { value: new THREE.Vector4(...(center || [0, 0, 0]), center ? 1 : 0) }, uClr: { value: clear } },
    vertexShader: `attribute vec4 aS; uniform vec4 uB; uniform vec2 uWn; uniform vec4 uO; uniform float uClr; varying vec2 vQ; varying float vA;
      void main(){ vQ = position.xy;
        float sp = uB.w*(.7+aS.w*.6), t = uTime*sp;
        vec3 p = aS.xyz*vec3(uB.x, uB.y, uB.x);
        p.y -= t; p.xz += uWn*t*(.7+aS.x*.6);
        float ph = aS.w*40.;
        p.x += sin(uTime*.9+ph)*.5 + sin(uTime*2.1+ph*2.)*.12; p.z += cos(uTime*.7+ph*1.3)*.5;
        vec3 o = uO.w > .5 ? uO.xyz : cameraPosition;
        p.xz = mod(p.xz - o.xz + uB.x*.5, uB.x) - uB.x*.5;
        float edge = 1.-smoothstep(uB.x*.32, uB.x*.5, length(p.xz));
        p.xz += o.xz; p.y = mod(p.y, uB.y) + (uO.w > .5 ? uO.y : 0.);
        vec4 mv = viewMatrix*vec4(p,1.); float d = max(-mv.z,.01);
        float r0 = uB.z*(.6+fract(aS.w*7.3)*.9), r = max(r0, d*.0018);
        float court = mix(uClr, 1., smoothstep(5., 12., length(p.xz)));
        vA = edge*smoothstep(0.,.6,p.y)*(1.-smoothstep(uB.y*.8,uB.y,p.y-uO.y*uO.w))*smoothstep(2.,6.,d)*min(1., r0/r*1.3)*court*(1.-uDim*.6);
        mv.xy += position.xy*r; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uC; varying vec2 vQ; varying float vA; void main(){ float r = length(vQ); float a = (1.-smoothstep(.35,1.,r))*vA; if (a < .01) discard; gl_FragColor = vec4(hdDim(uC), a*.9); }`,
  }), 8, 'snow');
}

/** Tumbling flakes (leaves or loose pages) carried on the draught. */
export function drift(n, cols, { box = 50, top = 16, size = 0.12, paper = false, wind = [0.8, 0.3] } = {}) {
  const R = rng(paper ? 91 : 404), a = [], c = [], m = count(n, 8);
  for (let i = 0; i < m; i++) { a.push(R(), R(), R(), R()); c.push(...lin(cols[i % cols.length]), R()); }
  return fxMesh(inst({ aS: a, aC: c }), shader({
    side: THREE.DoubleSide, uniforms: { uB: { value: new THREE.Vector4(box, top, size, 0) }, uWn: { value: new THREE.Vector2(...wind) } },
    vertexShader: `attribute vec4 aS; attribute vec4 aC; uniform vec4 uB; uniform vec2 uWn; varying vec2 vQ; varying vec3 vC;
      void main(){ vQ = position.xy; float sp = .6+aS.w*.8, t = uTime*sp, ph = aC.w*40.;
        vec3 p = aS.xyz*vec3(uB.x,uB.y,uB.x);
        p.xz = mod(p.xz + uWn*t*1.6, uB.x) - uB.x*.5; p.y = mod(p.y - t*.8, uB.y);
        p += vec3(sin(t*1.3+ph)*.9, sin(t*1.7+ph)*.3, cos(t*1.1+ph)*.9);
        float a1 = t*2.2+ph, a2 = t*1.6+ph*2.;
        vec3 ax = normalize(vec3(cos(a1), sin(a2)*.8, sin(a1)));
        vec3 ay = normalize(cross(ax, vec3(sin(a2), cos(a2*.7)+1.2, cos(a1))));
        vec3 nn = cross(ax,ay);
        float d = distance(p, cameraPosition);
        float k = smoothstep(0.,1.5,p.y)*(1.-smoothstep(uB.x*.4,uB.x*.5,max(abs(p.x),abs(p.z))))*smoothstep(3.,6.,d)*smoothstep(7.,12.,length(p.xz));
        vec3 w = p + (ax*position.x*${paper ? '.75' : '.8'} + ay*position.y)*uB.z*(.75+aS.x*.5)*k;
        vC = hdDim(hdFog(aC.rgb*(uAmbSky*1.2 + uSunCol*(.45+.4*abs(dot(nn,uSunDir)))), w));
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: paper
      ? `varying vec2 vQ; varying vec3 vC; void main(){ float l = step(.6, fract(vQ.y*5.))*step(abs(vQ.x),.7)*step(abs(vQ.y),.75); gl_FragColor = vec4(vC*(1.-l*.25),1.); }`
      : `varying vec2 vQ; varying vec3 vC; void main(){ if (abs(vQ.x) > .9*(1.-vQ.y*vQ.y)) discard; gl_FragColor = vec4(vC*(.85+.25*vQ.x),1.); }`,
  }), 0, 'drift');
}
