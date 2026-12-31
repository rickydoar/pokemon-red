import * as THREE from 'three';
import { shader } from '../../../../../hd/shared.js';
import { ADD, fxMesh } from './fx.js';

// Glowing circles drawn on the floor.

/**
 * A sigil of radius r. uK: overall strength, uP: 0..1 pulse of a flourish.
 * kind 0: healing lotus mandala; kind 1: restless spirit swirl.
 */
export function sigil(r, col, col2, kind = 0) {
  const g = new THREE.PlaneGeometry(r * 2.6, r * 2.6).rotateX(-Math.PI / 2);
  const u = { uK: { value: 1 }, uP: { value: 0 }, uT: { value: 0 }, uA: { value: new THREE.Color(col) }, uB: { value: new THREE.Color(col2) } };
  const m = fxMesh(g, shader({
    uniforms: u, ...ADD, defines: { KIND: kind },
    vertexShader: 'varying vec2 vU; void main(){ vU = (uv*2.-1.)*1.3; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */`
      uniform float uK; uniform float uP; uniform float uT; uniform vec3 uA; uniform vec3 uB; varying vec2 vU;
      float ringL(float r, float R, float w){ return 1.-smoothstep(w, w+.012, abs(r-R)); }
      mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c,-s,s,c); }
      void main(){
        float r = length(vU); if (r > 1.3) discard;
        float t = uT;
        vec3 c;
      #if KIND == 0
        vec2 q = rot(t*.08)*vU; float a = atan(q.y,q.x);
        vec2 q2 = rot(-t*.12)*vU; float a2 = atan(q2.y,q2.x);
        float L = ringL(r,.98,.012)+ringL(r,.93,.005)+ringL(r,.74,.008)+ringL(r,.7,.004)+ringL(r,.2,.008);
        // glyph band
        float n = 32.; float cell = floor((a/6.2832+.5)*n); vec2 g = vec2(fract((a/6.2832+.5)*n)-.5, (r-.835)/.14);
        float h = hdHash(vec2(cell,3.));
        float inb = step(abs(g.y),.5);
        float gl = h < .33 ? ringL(length(g*vec2(1.,1.)),.22,.05) : h < .66 ? (1.-smoothstep(.05,.09,abs(g.x)))*step(abs(g.y),.3)+ (1.-smoothstep(.05,.09,abs(g.y-.1)))*step(abs(g.x),.25) : 1.-smoothstep(.05,.1,abs(abs(g.x)*.9+g.y*.6-.05))*step(abs(g.y),.3);
        L += gl*inb*.8;
        // lotus petals
        float k = 8.; float pa = mod(a2, 6.2832/k)-3.1416/k;
        vec2 pp = vec2(cos(pa), sin(pa))*r;
        float pet = length(vec2((pp.x-.45)/.24, pp.y/.1));
        L += (1.-smoothstep(.06,.14,abs(pet-1.)))*.9;
        float fill = (1.-smoothstep(.8,1.,pet))*.12;
        float pb = mod(a2+3.1416/k, 6.2832/k)-3.1416/k; vec2 pq = vec2(cos(pb), sin(pb))*r;
        float pet2 = length(vec2((pq.x-.55)/.14, pq.y/.06));
        L += (1.-smoothstep(.08,.18,abs(pet2-1.)))*.6;
        // spokes
        L += (1.-smoothstep(.004,.012,abs(sin(a*6.))*r))*step(.2,r)*step(r,.7)*.25;
        float core = exp(-r*r*14.);
        float wave = fract(t*.25); float wv = exp(-(r-wave)*(r-wave)*120.)*(1.-wave)*step(r,1.);
        float base = (1.-smoothstep(.85,1.02,r))*.07 + exp(-max(r-.95,0.)*7.)*step(.9,r)*.25;
        float breathe = .85+.15*sin(uTime*1.8);
        c = mix(uA, uB, clamp(L*.5+core,0.,1.))*(L*1.7+fill+base+core*.9+wv*.4)*breathe;
        c += mix(uA,uB,.4)*uP*(base*1.5+L*.9+core*1.2);
      #else
        float a = atan(vU.y,vU.x);
        vec2 q = rot(t*.5 + r*2.5)*vU;
        float n = texture2D(uNoise, q*.45+vec2(t*.03,0.)).r;
        float n2 = texture2D(uNoise, rot(-t*.3)*vU*.7).g;
        float sw = smoothstep(.45,.75,n*.7+n2*.4)*(1.-smoothstep(.5,1.1,r));
        float edge = ringL(r+(n-.5)*.15,.9,.02)*.6;
        c = mix(uA,uB,n2)*(sw*.9+edge+exp(-r*r*3.)*.35)*(1.+uP*2.);
      #endif
        gl_FragColor = vec4(hdDim(c*uK*(1.-smoothstep(1.15,1.3,r))), 1.);
      }`,
  }), 8);
  m.position.y = 0.03; m.userData.u = u;
  m.userData.spin = (dt) => { u.uT.value += dt * (1 + u.uP.value * 6); };
  return m;
}
