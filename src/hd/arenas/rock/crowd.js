import * as THREE from 'three';
import { rng } from '../../../core.js';
import { shader } from '../../shared.js';
import { FIELD_GLSL, rgb } from './stone.js';

// Instanced chibi spectators animated entirely on the GPU.

const SHIRTS = [0xd9483b, 0xf0a23a, 0x3f8fd0, 0x4aa86a, 0xf2e6cc, 0x8a5cc0, 0xe86a8a, 0x2f9a9a, 0xe8c84a, 0x5568b8];
const SKINS = [0xf6d2b4, 0xe8b48e, 0xc98c64, 0x9a6444];
const HAIRS = [0x2e2428, 0x5a3a2a, 0x8a5a34, 0xd8a850, 0x3a3448, 0xb0482e];

// part ids: 0 shirt, 1 skin, 2 hair, 3 left arm, 4 right arm, 5 flag, 6 hat
function figure(lo) {
  const P = [], N = [], I = [], K = [];
  const add = (g, part) => {
    const b = P.length / 3, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); K.push(typeof part === 'function' ? part(p.getX(i), p.getY(i), p.getZ(i)) : part); }
    for (const i of g.index.array) I.push(b + i);
  };
  const s = lo ? 5 : 7;
  const body = new THREE.LatheGeometry([[0.2, 0], [0.24, 0.35], [0.22, 0.62], [0.12, 0.74]].map((a) => new THREE.Vector2(...a)), s).scale(1, 1, 0.75);
  add(body, 0);
  const head = new THREE.SphereGeometry(0.2, s + 1, lo ? 3 : 5).translate(0, 0.93, 0);
  add(head, (x, y, z) => (y > 0.99 || z < -0.04 ? 2 : 1));
  for (const sd of [-1, 1]) {
    const arm = new THREE.CylinderGeometry(0.055, 0.065, 0.46, lo ? 3 : 5, 1, true).translate(sd * 0.25, 0.42, 0);
    add(arm, sd < 0 ? 3 : 4);
  }
  if (!lo) {
    const hat = new THREE.SphereGeometry(0.225, 7, 2, 0, 6.2832, 0, 1.4).translate(0, 0.97, -0.01); add(hat, 6);
    const flag = new THREE.PlaneGeometry(0.42, 0.28, 2, 1).translate(0.25 + 0.21, -0.05, 0); add(flag, 5);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I);
  return g;
}

function crowdMat(F) {
  return shader({
    side: THREE.DoubleSide, uniforms: { ...F },
    vertexShader: FIELD_GLSL + /* glsl */`
      attribute float aK; attribute vec4 aP; attribute vec4 aR; attribute vec3 aS; attribute vec3 aH; attribute vec3 aF;
      varying vec3 vC; varying vec3 vW;
      vec2 rot(vec2 p, float a){ float c=cos(a), s=sin(a); return vec2(c*p.x-s*p.y, s*p.x+c*p.y); }
      void main(){
        vec3 p = position, n = normal; float k = floor(aK+.5);
        float seed = aR.x, t = uTime;
        // travelling waves of cheering around the bowl
        float ang = atan(aP.z, aP.x);
        float wave = smoothstep(.55,1.,sin(ang*2.-t*.9)) ;
        float mood = .5+.5*sin(t*.8+seed*40.);
        float ex = clamp(aR.y*.55 + wave*.6 + smoothstep(.6,1.,mood)*.4 + uExcite, 0., 1.3);
        float rate = 6.+aR.z*3.;
        float hop = abs(sin(t*rate*.5+seed*30.));
        vec3 col = aS;
        if (k==1.) col = aF; else if (k==2.) col = aH; else if (k==6.) { col = aS.gbr*1.1; if (aR.w < .6) p = vec3(0.,.9,0.); }
        if (k==3. || k==4. || k==5.) {
          float sd = k==3. ? -1. : 1.;
          bool flag = aR.w > .86;
          float up = smoothstep(.35,.7,ex + (sd>0.?.1:-.05));
          if (flag && sd>0.) up = 1.;
          float a = mix(.12, 2.55 + .35*sin(t*rate+seed*20.+sd), up);
          if (k==5.) { if (!flag) p = vec3(.25,.6,0.); col = mix(vec3(.8,.12,.1), vec3(.95,.65,.15), step(.93,aR.w)); p.z += sin(t*9.+p.x*8.+seed*9.)*.06; }
          else col = p.y < .3 ? aF : aS;
          vec2 piv = vec2(sd*.22, .62);
          p.xy = piv + rot(p.xy-piv, a*sd); n.xy = rot(n.xy, a*sd);
        }
        p.y += hop*.22*smoothstep(.3,1.,ex) + .02*sin(t*2.+seed*50.);
        p.x += sin(t*1.7+seed*20.)*.04*p.y;
        p *= aR.z*.25+.95;
        float c = cos(aP.w), s = sin(aP.w);
        vec3 w = aP.xyz + vec3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z)*1.35;
        vec3 nw = normalize(vec3(c*n.x+s*n.z, n.y, -s*n.x+c*n.z));
        vec4 f = rkField(w);
        float lit = smoothstep(-.1,.3,dot(nw,uSunDir))*max(rkSun(w,f),.35);
        float ao = mix(.55,1.,smoothstep(0.,.8,position.y));
        vC = col*(hdAmbient(nw)*1.15 + uSunCol*lit*.85 + rkFire(w,f))*ao;
        vW = w;
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader: FIELD_GLSL + `varying vec3 vC; varying vec3 vW; void main(){ gl_FragColor = vec4(hdDim(hdFog(rkHaze(vC,vW),vW)),1.); }`,
  });
}

/** seats: [{x,y,z,ry,lo}] */
export function makeCrowd(seats, F) {
  const R = rng(99), pick = (a) => rgb(a[Math.floor(R() * a.length)]);
  const mat = crowdMat(F), root = new THREE.Group(), groups = new Map();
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
      S.set(pick(SHIRTS).map((v) => v * 0.85), i * 3); H.set(pick(HAIRS), i * 3); Fc.set(pick(SKINS), i * 3);
      box.expandByPoint(new THREE.Vector3(s.x, s.y + 1, s.z));
    });
    [['aP', P, 4], ['aR', Rr, 4], ['aS', S, 3], ['aH', H, 3], ['aF', Fc, 3]].forEach(([k, a, w]) => g.setAttribute(k, new THREE.InstancedBufferAttribute(a, w)));
    g.instanceCount = n; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 2.5;
    root.add(new THREE.Mesh(g, mat));
  }
  return root;
}
