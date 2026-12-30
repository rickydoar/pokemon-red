import * as THREE from 'three';
import { shader, QUALITY } from '../../../../hd/shared.js';
import { rgb } from '../../../../hd/town/kit.js';
import { Mesh3 } from '../../../../hd/cave/geo.js';
import { glc, CUT_GLSL } from '../../../../hd/cave/mats.js';

// Atmosphere of the cavern: falling snow, bursts, aurora, openings to the sky.

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const FOGK = 'float cvFogK(vec3 w){ return exp(-length(w-cameraPosition)*uFogDensity*1.1); }';
export const count = (n) => Math.max(1, Math.round(n * QUALITY.k));

function quads(n, fill) {
  const P = new Float32Array(n * 12), C = new Float32Array(n * 12), D = new Float32Array(n * 16), E = new Float32Array(n * 16), I = new Uint32Array(n * 6);
  const K = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < n; i++) {
    const { p, c = [1, 1, 1], d, e = [0, 0, 0, 0] } = fill(i);
    for (let k = 0; k < 4; k++) { const o = i * 4 + k; P.set(p, o * 3); C.set(c, o * 3); D.set([K[k][0], K[k][1], d[0], d[1]], o * 4); E.set(e, o * 4); }
    I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('aD', new THREE.BufferAttribute(D, 4)); g.setAttribute('aE', new THREE.BufferAttribute(E, 4)); g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}
const fxMesh = (g, m, order = 13) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.userData.noReflect = true; return o; };

const FLAKE = /* glsl */`
  varying vec2 vQ; varying vec3 vC; varying float vStar;
  void main(){
    float r = length(vQ);
    float a = smoothstep(1.,.1,r); a *= a;
    if (vStar > .5) { vec2 q = abs(vQ); a = max(1.-r*2.4,0.) + max(1.-q.x*10.-q.y,0.)*.9 + max(1.-q.y*10.-q.x,0.)*.9; a *= step(r,1.); }
    gl_FragColor = vec4(hdDim(vC*a),1.);
  }`;

/**
 * Snow wrapped in a box around the camera. uSnow: x density 0..1, y gust 0..1, z accumulated fall, w accumulated drift.
 */
export function snowfall(U, R, n) {
  const g = quads(n, () => ({ p: [R(), R(), R()], d: [0.025 + R() * R() * 0.05, R()], e: [R(), R(), R(), R()] }));
  return fxMesh(g, shader({
    uniforms: U, ...ADD,
    vertexShader: /* glsl */`
      attribute vec4 aD; attribute vec4 aE; uniform vec4 uSnow; varying vec2 vQ; varying vec3 vC; varying float vStar;
      void main(){
        vec3 B = vec3(34., 16., 34.);
        float sp = .6+aE.x*.8, ph = aD.w*40.;
        vec3 p = position*B;
        p.y -= uSnow.z*sp;
        p.x += uSnow.w*sp + sin(uTime*.7*sp+ph)*.5;
        p.z += cos(uTime*.5*sp+ph*1.3)*.4 + uSnow.w*.4*sp;
        vec3 o = cameraPosition - B*vec3(.5,.35,.5);
        p = o + mod(p-o, B);
        vec4 mv = viewMatrix*vec4(p,1.); float d = max(-mv.z,.1);
        float s = max(aD.z, d*.0025);
        float on = step(aE.y, uSnow.x);
        float a = on*smoothstep(.8,3.,d)*(1.-smoothstep(11.,17.,d))*smoothstep(-.2,.6,p.y);
        vStar = step(.93, aE.z);
        float tw = mix(1., .4+.8*max(sin(uTime*3.+ph),0.), vStar);
        vC = vec3(.75,.88,1.)*(.5+.7*aE.w)*a*tw*(aD.z/s);
        mv.xy += aD.xy*s*mix(1.,2.4,vStar)*vec2(1.+uSnow.y*1.5, 1.);
        vQ = aD.xy; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: FLAKE,
  }));
}

/** Fixed columns of falling snow or rising spray: [{x,y,z,h,col,s,k,up,star}] */
export function flurry(U, list, R) {
  const g = quads(list.length, (i) => { const m = list[i]; return { p: [m.x, m.y, m.z], c: rgb(m.col).map((v) => v * (m.k ?? 1.5)), d: [m.s ?? 0.04, R()], e: [m.h, m.speed ?? 1, m.star ? 1 : 0, m.gate ?? 0] }; });
  return fxMesh(g, shader({
    uniforms: U, vertexColors: true, ...ADD,
    vertexShader: FOGK + /* glsl */`
      attribute vec4 aD; attribute vec4 aE; uniform vec4 uGate; varying vec2 vQ; varying vec3 vC; varying float vStar;
      void main(){
        float ph = aD.w*50., sp = .7+fract(aD.w*13.7)*.6;
        float life = fract(uTime*aE.y*sp/max(abs(aE.x),.5)+aD.w);
        vec3 p = position; p.y += aE.x > 0. ? (1.-life)*aE.x : -life*aE.x;
        p.x += sin(uTime*.8*sp+ph)*.35; p.z += cos(uTime*.6*sp+ph)*.35;
        vec4 mv = viewMatrix*vec4(p,1.); float d = max(-mv.z,.1);
        float s = max(aD.z, d*.0022);
        float gate = aE.w < .5 ? 1. : aE.w < 1.5 ? uGate.x : aE.w < 2.5 ? uGate.y : aE.w < 3.5 ? uGate.z : uGate.w;
        float a = smoothstep(0.,.15,life)*(1.-smoothstep(.8,1.,life))*smoothstep(1.,3.,d)*gate;
        vStar = aE.z;
        float tw = mix(.8+.2*sin(uTime*2.+ph), pow(.5+.5*sin(uTime*(2.+sp*2.)+ph),3.)*1.8, vStar);
        vC = color*a*tw*cvFogK(p)*(aD.z/s);
        mv.xy += aD.xy*s*mix(1.,2.6,vStar);
        vQ = aD.xy; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: FLAKE,
  }));
}

/** One-shot burst of frost. uBurst: xyz centre, w age in seconds (<0 off). uBurstK: radius, swirl. */
export function burst(U, R, n = 400) {
  const g = quads(n, () => { const a = R() * 6.283, e = R(); return { p: [Math.cos(a), e, Math.sin(a)], d: [0.04 + R() * 0.08, R()], e: [R(), R(), R(), R()] }; });
  return fxMesh(g, shader({
    uniforms: U, ...ADD,
    vertexShader: /* glsl */`
      attribute vec4 aD; attribute vec4 aE; uniform vec4 uBurst; uniform vec4 uBurstK; varying vec2 vQ; varying vec3 vC; varying float vStar;
      void main(){
        float t = uBurst.w - aE.x*.3, life = clamp(t/(1.6+aE.y*1.2), 0., 1.);
        float out_ = (1.-pow(1.-life,3.))*uBurstK.x*(.3+.7*aE.z);
        float an = uBurstK.y*t*(1.5+aE.w);
        vec2 dir = mat2(cos(an),sin(an),-sin(an),cos(an))*position.xz;
        vec3 p = uBurst.xyz + vec3(dir.x*out_, position.y*uBurstK.z*life + sin(life*3.14)*uBurstK.z*.3*aE.w, dir.y*out_);
        vec4 mv = viewMatrix*vec4(p,1.); float d = max(-mv.z,.1);
        float s = max(aD.z, d*.003);
        vStar = step(.7,aE.w);
        vC = mix(vec3(.4,.75,1.4), vec3(1.4,1.6,1.8), aE.y)*(1.-life)*step(0.,t)*step(0.,uBurst.w)*smoothstep(.5,2.,d);
        mv.xy += aD.xy*s*mix(1.,2.5,vStar);
        vQ = aD.xy; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: FLAKE,
  }), 14);
}

/** Expanding ring of frost on the floor, sharing uBurst. */
export function shockRing(U) {
  const g = new THREE.RingGeometry(0.01, 1, 64, 1).rotateX(-Math.PI / 2);
  return fxMesh(g, shader({
    uniforms: U, ...ADD, side: THREE.DoubleSide,
    vertexShader: /* glsl */`uniform vec4 uBurst; uniform vec4 uBurstK; varying vec2 vP;
      void main(){ vP = position.xz; vec3 p = uBurst.xyz + vec3(position.x,0.,position.z)*uBurstK.x*1.3; p.y = .08; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: /* glsl */`uniform vec4 uBurst; varying vec2 vP;
      void main(){ float r = length(vP), t = clamp(uBurst.w/1.4,0.,1.), f = 1.-pow(1.-t,3.);
        float n = texture2D(uNoise, vP*1.5).r;
        float k = exp(-abs(r-f+(n-.5)*.08)*18.) + (1.-smoothstep(0.,f,r))*.15*smoothstep(.4,.8,n);
        gl_FragColor = vec4(hdDim(vec3(.5,.85,1.5)*k*(1.-t)*step(0.,uBurst.w)),1.); }`,
  }), 12);
}

/** Curtains of aurora: [{ pts: [[x,z],...], y, h }] */
export function aurora(U, list) {
  const M = new Mesh3(1024);
  list.forEach((A, ai) => {
    const cv = new THREE.CatmullRomCurve3(A.pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), n = 60, v0 = M.n, len = cv.getLength();
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = cv.getPoint(t), y = A.y + Math.sin(t * 5 + ai) * 0.8;
      M.v(p.x, y, p.z, 0, 0, 1, [1, 1, 1], 1, t, 0, ai * 3.1, len); M.v(p.x, y + A.h, p.z, 0, 0, 1, [1, 1, 1], 1, t, 1, ai * 3.1, len);
      if (i) { const q = v0 + i * 2; M.tri(q - 2, q, q + 1); M.tri(q - 2, q + 1, q - 1); }
    }
  });
  const m = new THREE.Mesh(M.geometry(), shader({
    uniforms: U, ...ADD, side: THREE.DoubleSide,
    vertexShader: /* glsl */`attribute vec4 aD; varying vec4 vD; varying vec3 vW;
      void main(){ vec3 p = position; float s = aD.x*aD.w; p.x += sin(s*.3+uTime*.3+aD.z)*.8*(.5+aD.y); p.z += cos(s*.25+uTime*.25+aD.z)*.8; vD = aD; vW = p; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: /* glsl */`uniform float uAurora; varying vec4 vD; varying vec3 vW;
      void main(){
        float s = vD.x*vD.w, v = clamp(vD.y,0.,1.);
        float r1 = texture2D(uNoise, vec2(s*.06+uTime*.01+vD.z, vD.z*.1)).r;
        float r2 = texture2D(uNoise, vec2(s*.25-uTime*.02, v*.05+vD.z)).g;
        float rays = smoothstep(.3,.8,r1*.6+r2*.5);
        float prof = smoothstep(0.,.12,v)*pow(1.-v,1.6)*(1.+1.5*exp(-abs(v-.14)*10.));
        float ends = smoothstep(0.,.2,vD.x)*(1.-smoothstep(.8,1.,vD.x));
        vec3 c = mix(${glc(0x40ffc8)}, ${glc(0x4890ff)}, smoothstep(.1,.5,v)); c = mix(c, ${glc(0xb070ff)}, smoothstep(.4,.9,v));
        gl_FragColor = vec4(hdDim(c*prof*ends*(.25+rays)*uAurora*.9),1.);
      }`,
  }));
  m.renderOrder = 11; return m;
}

/** Merged sky openings: [{ p: Vector3, look: Vector3, r, col }] */
export function skylights(U, list) {
  const M = new Mesh3(256);
  for (const s of list) {
    const N = s.look.clone().sub(s.p).normalize(), X = new THREE.Vector3(1, 0, 0).cross(N).normalize(), Y = N.clone().cross(X), c = rgb(s.col);
    const id = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const q = s.p.clone().addScaledVector(X, a * s.r).addScaledVector(Y, b * s.r); return M.v(q.x, q.y, q.z, N.x, N.y, N.z, c, 1, a, b); });
    M.quad(...id);
  }
  const m = new THREE.Mesh(M.geometry(), shader({
    uniforms: U, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`attribute vec4 aD; varying vec2 vQ; varying vec3 vC; varying vec3 vW; void main(){ vQ=aD.xy; vC=color; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */`varying vec2 vQ; varying vec3 vC; varying vec3 vW;
      void main(){ float n = texture2D(uNoise, vQ*.6+vW.xz*.05).r; float r = length(vQ)+(n-.5)*.4;
        float a = 1.-smoothstep(.55,.85,r);
        vec3 c = mix(vec3(2.6,3.,3.4), vC*1.6, smoothstep(.1,.8,r));
        gl_FragColor = vec4(hdDim(mix(c, hdFog(c,vW), .4)), a); }`,
  }));
  m.renderOrder = 5; return m;
}

/** Sunlit sea seen through the cave mouth. */
export function seaView(U, w, h) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), shader({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: /* glsl */`varying vec2 vQ; varying vec3 vW; void main(){ vQ=uv*2.-1.; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec3 vW;
      void main(){
        vec3 V = normalize(vW-cameraPosition);
        vec2 q = vec2(-V.x, V.y)/max(abs(V.z),.3)*1.3;
        float hz = .0;
        vec3 sky = mix(${glc(0xfff0d0, 1.9)}, ${glc(0x4aa0f0, 1.5)}, smoothstep(0.,.35,q.y));
        float cl = smoothstep(.55,.72,texture2D(uNoise, q*vec2(.5,1.6)+vec2(uTime*.006,0.)).g)*smoothstep(.05,.2,q.y);
        sky = mix(sky, vec3(2.2), cl*.7);
        vec2 sd = q-vec2(.12,.2); sky += vec3(2.5,2.1,1.6)*exp(-length(sd)*9.);
        // twin peaks across the water
        float pk = max(max(.2-abs(q.x+.3)*.8, .15-abs(q.x+.08)*.8), .08-abs(q.x-.4)*.5) + (texture2D(uNoise, vec2(q.x*3.,.2)).r-.5)*.03;
        vec3 c = mix(sky, mix(${glc(0x7898c8, 1.3)}, vec3(2.), smoothstep(pk-.06,pk-.03,q.y-hz)), 1.-smoothstep(pk-.004,pk+.004,q.y-hz));
        if (q.y < hz) {
          float d = hz-q.y;
          vec2 w = vec2(q.x, .4)/(d+.08)*.06;
          float n = texture2D(uNoise, w*vec2(1.,2.5)+vec2(uTime*.01,uTime*.02)).r*.6+texture2D(uNoise, w*vec2(2.,4.)-uTime*.015).g*.4;
          c = mix(${glc(0x80c8f0, 1.5)}, ${glc(0x2a80c8, 1.2)}, smoothstep(0.,.2,d));
          c += vec3(1.2)*smoothstep(.58,.72,n)*(.25+exp(-abs(q.x-.12)*5.));
          c = mix(c, vec3(2.), (1.-smoothstep(0.,.02,abs(d-.24+(n-.5)*.04)))*.8);
          c = mix(c, ${glc(0xf0e0c0, 1.6)}, smoothstep(.24,.27,d+(n-.5)*.04));
        }
        c = mix(c, ${glc(0xfff0d8, 2.0)}, .12+.4*smoothstep(.4,1.1,length(vQ)));
        gl_FragColor = vec4(hdDim(mix(c, hdFog(c,vW), .35)),1.);
      }`,
  }));
}

/** Glowing halos that can be switched by group: [{x,y,z,r,col,k,gate}] */
export function glows(U, list) {
  const g = quads(list.length, (i) => { const h = list[i]; return { p: [h.x, h.y, h.z], c: rgb(h.col).map((v) => v * h.k), d: [h.r, i * 1.618], e: [h.gate || 0, h.flat || 1, 0, 0] }; });
  return fxMesh(g, shader({
    uniforms: U, vertexColors: true, ...ADD,
    vertexShader: CUT_GLSL + FOGK + /* glsl */`
      attribute vec4 aD; attribute vec4 aE; uniform vec4 uGate; varying vec2 vQ; varying vec3 vC;
      void main(){
        vec4 mv = viewMatrix*vec4(position,1.); float d = -mv.z;
        mv.z += min(aD.z*.5, max(d-1.,0.)*.5);
        mv.xy += aD.xy*aD.z*vec2(1.,aE.y);
        float gate = aE.x < .5 ? 1. : aE.x < 1.5 ? uGate.x : aE.x < 2.5 ? uGate.y : aE.x < 3.5 ? uGate.z : uGate.w;
        vC = color*gate*(.9+.1*sin(uTime*1.3+aD.w))*cvFogK(position)*smoothstep(1.,4.,d)*cvCut(position);
        vQ = aD.xy; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`varying vec2 vQ; varying vec3 vC;
      void main(){ float a = max(1.-length(vQ),0.); a = a*a*(.6+.4*a); gl_FragColor = vec4(hdDim(vC*a),1.); }`,
  }), 12);
}

/** A single glowing feather, drawn on a card that always faces the camera. */
export function feather(U, size = 1.6) {
  const g = quads(1, () => ({ p: [0, 0, 0], d: [size, 0] }));
  return fxMesh(g, shader({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`attribute vec4 aD; varying vec2 vQ;
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); mv.xy += aD.xy*aD.z; vQ = aD.xy; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`varying vec2 vQ;
      void main(){
        float an = .4+.12*sin(uTime*.9), ca = cos(an), sa = sin(an);
        vec2 q = mat2(ca,-sa,sa,ca)*vQ*1.35;
        float t = q.y*.5+.5, tc = clamp(t,0.,1.);
        float x = q.x - .16*sin(tc*3.14)+.08;
        float v = clamp((tc-.2)/.8,0.,1.);
        float w = .3*pow(sin(3.14159*pow(v,.8)),.7)*(x > 0. ? 1. : .8);
        float barb = (q.y-abs(x)*.9)*9.;
        float notch = step(.72,fract(sin(floor(barb*.5)+sign(x)*7.)*43.7))*smoothstep(.4,1.,abs(x)/max(w,.01));
        w *= 1.-.45*notch;
        float vane = (1.-smoothstep(w-.015,w+.015,abs(x)))*step(.2,t)*step(t,1.);
        float shaft = (1.-smoothstep(.012,.028,abs(x)+tc*.012))*step(0.,t)*step(t,.97);
        float line = .5+.5*sin(barb*6.283);
        vec3 c = mix(vec3(.35,.75,1.7), vec3(1.5,1.8,2.1), smoothstep(.1,1.,abs(x)/max(w,.01))*.8+line*.2);
        c = mix(c, vec3(1.8,2.,2.2), shaft);
        float a = max(vane, shaft);
        float r = length(vQ), halo = max(1.-r,0.); halo *= halo*.7*(.9+.1*sin(uTime*1.7));
        vec3 hc = vec3(.3,.65,1.4);
        gl_FragColor = vec4(hdDim(mix(hc, c, a)), max(a, halo));
      }`,
  }), 12);
}
