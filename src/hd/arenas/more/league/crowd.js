import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { FIELD_GLSL, rgb } from './mat.js';

// Instanced spectators for the championship, animated on the GPU. Adapted from the rock stadium's crowd
// with team colours, hand flags and a cheaper figure for the upper tiers.

const TEAMS = [[0xd83a40, 0xf06a48, 0xf2e6d8], [0x3a62d0, 0x5a90e8, 0xe8ecf4], [0xf0b030, 0xf08a30, 0xf4e8c8], [0x7a50d8, 0xa070e8, 0xe8e0f4]];
const NEUTRAL = [0xe6dcc8, 0x4aa080, 0x8a8494, 0xe88aa0, 0x40a8b8];
const SKINS = [0xf6d2b4, 0xe8b48e, 0xc98c64, 0x9a6444];
const HAIRS = [0x2e2428, 0x5a3a2a, 0x8a5a34, 0xd8a850, 0x3a3448, 0xb0482e];

// part ids: 0 shirt, 1 skin, 3 left arm, 4 right arm, 5 glow stick, 6 cap, 7 flag
function figure(lo) {
  const P = [], N = [], I = [], K = [];
  const add = (g, part) => {
    const b = P.length / 3, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); K.push(part); }
    for (const i of g.index.array) I.push(b + i);
  };
  const s = lo ? 5 : 7;
  add(new THREE.LatheGeometry((lo ? [[0.2, 0], [0.25, 0.5], [0.1, 0.72]] : [[0.19, 0], [0.24, 0.35], [0.24, 0.55], [0.08, 0.72]]).map((a) => new THREE.Vector2(...a)), s).scale(1, 1, 0.75), 0);
  add(new THREE.SphereGeometry(0.21, s, lo ? 3 : 5).translate(0, 0.92, 0), 1);
  for (const sd of [-1, 1]) add(new THREE.CylinderGeometry(0.06, 0.07, 0.46, lo ? 3 : 4, lo ? 1 : 2, true).translate(sd * 0.26, 0.4, 0), sd < 0 ? 3 : 4);
  add(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 3, 1, true).translate(0.26, -0.05, 0), 5);
  add(new THREE.PlaneGeometry(0.5, 0.34, 2, 1).translate(0.51, -0.3, 0), 7);
  if (!lo) {
    add(new THREE.SphereGeometry(0.23, 8, 3, 0, 6.2832, 0, 1.45).translate(0, 0.96, -0.01), 6);
    add(new THREE.CircleGeometry(0.2, 6, 0, Math.PI).rotateX(Math.PI / 2).translate(0, 1.0, 0.14), 6);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I);
  return g;
}

function crowdMat(F, gain) {
  return shader({
    side: THREE.DoubleSide, uniforms: { ...F, uGain: { value: gain } },
    vertexShader: FIELD_GLSL + /* glsl */`
      attribute float aK; attribute vec4 aP; attribute vec4 aR; attribute vec3 aS; attribute vec3 aH; attribute vec3 aF;
      uniform float uGain;
      varying vec3 vC; varying vec3 vW; varying vec3 vL; varying vec3 vH; varying float vK;
      vec2 rot(vec2 p, float a){ float c=cos(a), s=sin(a); return vec2(c*p.x-s*p.y, s*p.x+c*p.y); }
      void main(){
        vec3 p = position, n = normal; float k = floor(aK+.5);
        float seed = aR.x, t = uTime;
        float ang = atan(aP.z, aP.x);
        float wave = smoothstep(.7,1.,sin(ang*2.-t*1.1));
        float mood = .5+.5*sin(t*.8+seed*40.);
        float ex = clamp(aR.y*.5 + wave*.7 + smoothstep(.6,1.,mood)*.4 + uExcite, 0., 1.3);
        float rate = 6.+aR.z*3.;
        float hop = abs(sin(t*rate*.5+seed*30.));
        vec3 col = aS; vL = position; vH = aH; vK = k;
        if (k==1.) col = aF;
        if (k==6.) { col = mix(aS, vec3(.9,.85,.75), .3); if (aR.w > .3) p = vec3(0.,.9,0.); }
        bool stick = aR.w > .78, flag = aR.w > .66 && aR.w <= .78, held = stick || flag;
        if (k==3. || k==4. || k==5. || k==7.) {
          float sd = k==3. ? -1. : 1.;
          float up = smoothstep(.35,.7,ex + (sd>0.?.1:-.05));
          if (held && sd>0.) up = 1.;
          float a = mix(.15, 2.6 + .4*sin(t*rate*(held?.6:1.)+seed*20.+sd), up);
          if (k==5.) { if (!held) p = vec3(.26,.6,0.); else if (flag) p.y = .2-(.2-p.y)*1.4; }
          else if (k==7.) { if (!flag) p = vec3(.26,.6,0.); else { float o = p.x-.26; p.y -= .2; p.z += sin(t*9.+seed*30.+o*8.)*.12*o*2.; col = position.y < -.3 ? vec3(.95,.85,.6) : aS*1.2; } }
          else col = position.y < .3 ? aF : aS;
          vec2 piv = vec2(sd*.22, .6);
          p.xy = piv + rot(p.xy-piv, a*sd); n.xy = rot(n.xy, a*sd);
        }
        float jump = hop*.24*smoothstep(.3,1.,ex);
        p.y = p.y*(1.+.06*jump*4.) + jump + .02*sin(t*2.+seed*50.);
        p.x += sin(t*1.7+seed*20.)*.05*p.y;
        p *= aR.z*.25+.95;
        float c = cos(aP.w), s = sin(aP.w);
        vec3 w = aP.xyz + vec3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z)*1.4;
        vec3 nw = normalize(vec3(c*n.x+s*n.z, n.y, -s*n.x+c*n.z));
        vec4 f = rkField(w);
        float lit = smoothstep(-.2,.4,dot(nw,uSunDir)*.7+.2)*max(rkSun(w,f),.5);
        float ao = mix(.5,1.,smoothstep(0.,.8,position.y));
        vec3 L = (hdAmbient(nw)*1.2 + uSunCol*lit*.8 + rkFire(w,f) + rkExtra(w,nw))*ao*uGain;
        vC = col*L; vH = aH*L;
        if (k==5. && stick) vC = (aS*1.5+.25)*2.2*(1.+uExcite*.5);
        vW = w;
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader: FIELD_GLSL + /* glsl */`varying vec3 vC; varying vec3 vW; varying vec3 vL; varying vec3 vH; varying float vK;
      void main(){
        vec3 c = vC;
        if (vK > .5 && vK < 1.5) {
          vec3 h = vL - vec3(0.,.92,0.);
          float hair = step(.06 - max(-h.z,0.)*1.2 + abs(h.x)*.3, h.y) ;
          hair = max(hair, step(h.z, -.06));
          c = mix(c, vH, hair);
          vec2 e = vec2(abs(h.x)-.075, h.y+.01);
          c *= 1.-.7*(1.-smoothstep(.02,.035,length(e*vec2(1.,.7))))*step(0.,h.z);
        }
        gl_FragColor = vec4(hdDim(hdFog(rkHaze(c,vW),vW)),1.);
      }`,
  });
}

/** seats: [{x,y,z,ry,lo,team}] */
export function makeCrowd(seats, F, gain = 1) {
  const R = rng(99), pick = (a) => rgb(a[Math.floor(R() * a.length)]);
  const mat = crowdMat(F, gain), root = new THREE.Group(), groups = new Map(); root.name = 'crowd'; root.userData.noReflect = true;
  for (const s of seats) {
    const key = (s.lo ? 'l' : 'h') + Math.floor(((Math.atan2(s.z, s.x) + Math.PI) / 6.2832) * 6);
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push(s);
  }
  const protos = [figure(false), figure(true)];
  for (const [key, list] of groups) {
    const pr = protos[key[0] === 'l' ? 1 : 0], g = new THREE.InstancedBufferGeometry();
    for (const a in pr.attributes) g.setAttribute(a, pr.attributes[a]);
    g.setIndex(pr.index);
    const n = list.length, P = new Float32Array(n * 4), Rr = new Float32Array(n * 4), S = new Float32Array(n * 3), H = new Float32Array(n * 3), Fc = new Float32Array(n * 3);
    const box = new THREE.Box3();
    list.forEach((s, i) => {
      P.set([s.x, s.y, s.z, s.ry + (R() - 0.5) * 0.5], i * 4); Rr.set([R(), R(), R(), R()], i * 4);
      const shirt = R() < 0.22 ? pick(NEUTRAL) : pick(TEAMS[(s.team || 0) % TEAMS.length]);
      S.set(shirt, i * 3); H.set(pick(HAIRS), i * 3); Fc.set(pick(SKINS), i * 3);
      box.expandByPoint(new THREE.Vector3(s.x, s.y + 1, s.z));
    });
    [['aP', P, 4], ['aR', Rr, 4], ['aS', S, 3], ['aH', H, 3], ['aF', Fc, 3]].forEach(([k, a, w]) => g.setAttribute(k, new THREE.InstancedBufferAttribute(a, w)));
    g.instanceCount = n; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 2.5;
    const m = new THREE.Mesh(g, mat); m.name = 'crowd'; root.add(m);
  }
  return root;
}
