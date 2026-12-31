import * as THREE from 'three';
import { shader, QUALITY } from '../../../../hd/shared.js';
import { rng } from '../../../../core.js';
import { G } from '../../../../state.js';
import { SeaKit, SFX } from './sea-mat.js';

// GPU-animated life on the sea: foam, mist, flames, drifting flakes, glows and rings around swimmers.

const TAU = Math.PI * 2, Q = QUALITY.k;

function quads(list, stride = 12) {
  const n = list.length / stride, g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  ['aA', 'aB', 'aC', 'aD'].slice(0, stride / 4).forEach((name, k) => {
    const a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) a[i * 4 + j] = list[i * stride + k * 4 + j];
    g.setAttribute(name, new THREE.InstancedBufferAttribute(a, 4));
  });
  g.instanceCount = n;
  return g;
}
const fxMesh = (g, m, name, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = name; o.userData.noReflect = true; return o; };

export class Effects {
  constructor(wy) {
    this.wy = wy; this.R = rng(404);
    this.fp = []; this.fd = []; this.fc = []; this.fi = [];
    this.mist = []; this.glow = []; this.fires = [];
  }

  /** Foam collar around (cx, cz). */
  foam(cx, cz, rx, rz = rx, width = 1.6, { ry = 0, k = 1, col = [0.2, 0.72, 0.72], y = 0.06 } = {}) {
    const n = rx < 1 ? 12 : rx < 4 ? 20 : 36, base = this.fp.length / 3, c = Math.cos(ry), s = Math.sin(ry);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU, ca = Math.cos(a), sa = Math.sin(a);
      for (const v of [0, 1]) {
        const o = -Math.min(0.4, rx * 0.3) + v * (width + Math.min(0.4, rx * 0.3)), x = ca * (rx + o), z = sa * (rz + o);
        this.fp.push(cx + x * c + z * s, this.wy + y, cz - x * s + z * c); this.fd.push(v, k); this.fc.push(...col);
      }
      if (i) { const q = base + i * 2; this.fi.push(q - 2, q - 1, q + 1, q - 2, q + 1, q); }
    }
  }

  /** A soft puff drifting from (x, y, z) by (dx, dy, dz) over its life. flat squashes it vertically. */
  puff(x, y, z, r, { d = [4, 0.5, 1], a = 0.4, flat = 0.55, speed = 0.08, col = [0.9, 0.97, 1.08], grow = 0.5 } = {}) {
    this.mist.push(x, y, z, r, d[0], d[1], d[2], this.R(), col[0], col[1], col[2], 0, a, flat, speed, grow);
  }

  /** Halo, or with `motes` a cloud of twinkling specks. fall > 0 makes them sink like snow. */
  halo(x, y, z, r, c, motes = 0, { spread = r, fall = 0, size = 0.07 } = {}) {
    if (r > 0) this.glow.push(x, y, z, r, c[0], c[1], c[2], this.R() * 10, 0, 0, 0, 0);
    const n = Math.round(motes * Q);
    for (let i = 0; i < n; i++) {
      const a = this.R() * TAU, d = Math.sqrt(this.R()) * spread;
      this.glow.push(x + Math.cos(a) * d, y + (this.R() - 0.5) * spread * 0.8, z + Math.sin(a) * d, -size * (0.6 + this.R() * 0.8), c[0] * 5, c[1] * 5, c[2] * 5, this.R() * 10, fall, 0.5 + this.R(), 0, 0);
    }
  }

  /** Flickering flame standing on (x, y, z). */
  fire(x, y, z, r, h) { this.fires.push(x, y, z, r, h, this.R() * 10, 0, 0); }

  build() {
    const out = [];
    if (this.fires.length) out.push(this.fireMesh());
    if (this.fi.length) out.push(this.foamMesh());
    if (this.mist.length) out.push(this.mistMesh());
    if (this.glow.length) out.push(this.glowMesh());
    return out;
  }

  foamMesh() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.fp, 3));
    g.setAttribute('aD', new THREE.Float32BufferAttribute(this.fd, 2));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(this.fc, 3));
    g.setIndex(this.fi); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, shader({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec2 aD; attribute vec3 aC; varying vec2 vD; varying vec3 vW; varying vec3 vC;
        void main(){ vD=aD; vW=position; vC=aC; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vD; varying vec3 vW; varying vec3 vC;
        void main(){
          float v = vD.x, k = vD.y;
          float n = texture2D(uNoise, vW.xz*.11 + vec2(uTime*.015, uTime*.005)).r;
          float n2 = texture2D(uNoise, vW.xz*.4 - uTime*.02).g;
          float n3 = texture2D(uNoise, vW.xz*.9 + uTime*.03).a;
          float br = smoothstep(.3,.6,n*.7+n2*.4);
          float edge = (1.-smoothstep(.2,.32, v + (n-.5)*.4 + (n3-.5)*.12)) * (.35+.65*br);
          float w = fract(v*1.8 + uTime*.2 + n*.8);
          float lap = smoothstep(.0,.08,w)*(1.-smoothstep(.1,.22,w))*(1.-v)*smoothstep(.4,.6,n2*.6+n*.5);
          float a = clamp(max(edge*.75, lap*.65)*k, 0., 1.)*(1.-smoothstep(.75,1.,v));
          float sh = (1.-smoothstep(.1,1.,v))*.28;
          vec3 light = uAmbSky + uSunCol*.7;
          vec3 c = mix(vC*light, vec3(.95)*light, clamp(a*1.4,0.,1.));
          float far = 1.-smoothstep(140., 220., distance(vW, cameraPosition));
          gl_FragColor = vec4(hdDim(hdFog(c, vW)), max(a, sh)*far);
        }`,
    }));
    m.renderOrder = 2; m.userData.noReflect = true; m.matrixAutoUpdate = false; m.name = 'sea-foam';
    return m;
  }

  mistMesh() {
    return fxMesh(quads(this.mist, 16), shader({
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */`
        attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; attribute vec4 aD;
        varying vec2 vQ; varying vec3 vC; varying vec3 vW; varying float vA; varying float vS;
        void main(){
          float k = fract(uTime*aD.z + aB.w);
          vec3 c = aA.xyz + aB.xyz*(k-.5);
          c.y += sin(uTime*.4 + aB.w*20.)*.15;
          float r = aA.w*(1. + (k-.5)*aD.w);
          vec4 mv = viewMatrix*vec4(c,1.);
          float dist = -mv.z;
          mv.xy += position.xy*vec2(r, r*aD.y);
          mv.z += r*.25;
          vQ = position.xy; vC = aC.rgb; vW = c; vS = aB.w*13.;
          vA = aD.x*smoothstep(0.,.25,k)*(1.-smoothstep(.6,1.,k))*smoothstep(r*.6, r*2.2+2., dist)*(1.-smoothstep(160., 260., dist));
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vQ; varying vec3 vC; varying vec3 vW; varying float vA; varying float vS;
        void main(){
          float r = length(vQ);
          float n = texture2D(uNoise, vQ*vec2(.3,.2)+vS+vec2(uTime*.01,0.)).r;
          float n2 = texture2D(uNoise, vQ*vec2(.7,.45)+vS*1.7-vec2(uTime*.015,0.)).g;
          float a = smoothstep(1., .15, r + (n-.5)*.8 + (n2-.5)*.3) * smoothstep(1., .65, r);
          vec3 c = mix(uAmbSky*1.4 + uFogCol*.3, uSunCol*.95 + uAmbSky*.6, smoothstep(-.7,.7,vQ.y+(n-.5)))*vC;
          gl_FragColor = vec4(hdDim(hdFog(c, vW)), a*vA);
        }`,
    }), 'sea-mist', 5);
  }

  fireMesh() {
    return fxMesh(quads(this.fires, 8), shader({
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */`
        attribute vec4 aA; attribute vec4 aB; varying vec2 vQ; varying float vS; varying float vF;
        void main(){
          vec3 toC = cameraPosition - aA.xyz; float dist = length(toC);
          vec3 rt = normalize(vec3(toC.z, 0., -toC.x)+1e-4);
          float v = position.y*.5+.5;
          vec3 w = aA.xyz + rt*position.x*aA.w*1.6 + vec3(0., v*aB.x*1.25, 0.) + toC/dist*aA.w*.5;
          vQ = vec2(position.x, v); vS = aB.y; vF = 1.-smoothstep(160., 240., dist);
          gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vQ; varying float vS; varying float vF;
        float tongue(vec2 q, float o, float s){
          float y = q.y/s;
          float n = texture2D(uNoise, vec2(q.x*.18+vS+o, q.y*.22-uTime*.7)).r;
          float x = q.x - o - (n-.5)*.9*y*y - sin(uTime*6.+o*9.+vS)*.08*y;
          float w = .6*s*sqrt(clamp(y*5.+.15,0.,1.))*pow(max(1.-y,0.),.8);
          return 1.-abs(x)/max(w,.001);
        }
        void main(){
          vec2 q = vQ;
          float n2 = texture2D(uNoise, vec2(q.x*.3+vS*.7, q.y*.4-uTime*1.1)).g;
          float f = max(tongue(q,0.,.95), max(tongue(q-vec2(0.,.02),.3,.6), tongue(q-vec2(0.,.02),-.3,.68)));
          f -= (n2-.4)*1.3*q.y;
          float body = smoothstep(.0,.12,f)*smoothstep(0.,.05,q.y);
          vec3 c = mix(vec3(1.9,.32,.04), vec3(2.4,.95,.12), smoothstep(.25,.35,f-q.y*.3));
          c = mix(c, vec3(2.8,2.1,.9), smoothstep(.6,.7,f-q.y*.8));
          gl_FragColor = vec4(hdDim(c), body*vF*.95);
        }`,
    }), 'sea-fire', 6);
  }

  glowMesh() {
    return fxMesh(quads(this.glow), shader({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; varying vec2 vQ; varying vec3 vC; varying float vM;
        void main(){
          vec3 c = aA.xyz; float r = abs(aA.w), s = aB.w, k = .8+.2*sin(uTime*1.6+s);
          vM = aA.w < 0. ? 1. : 0.;
          if (aA.w < 0.) {
            c += vec3(sin(uTime*.5+s*3.), sin(uTime*.7+s*5.), cos(uTime*.4+s))*.6;
            k = .45+.55*sin(uTime*2.5+s*9.);
            if (aC.x != 0.) {
              float t = fract(uTime*.08*aC.y + s);
              c.y -= (t-.5)*aC.x; c.xz += uWind.xy*(t-.5)*abs(aC.x)*.6;
              k *= sin(t*3.1416)*1.4;
            }
          }
          vec4 mv = viewMatrix*vec4(c,1.);
          if (aA.w > 0.) mv.z += r*.35;
          mv.xy += position.xy*max(r, -mv.z*.0016*vM);
          vQ = position.xy; vC = aB.rgb*k*(1.-smoothstep(vM > .5 ? 60. : 160., vM > .5 ? 100. : 260., -mv.z));
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vQ; varying vec3 vC; varying float vM;
        void main(){
          float r = length(vQ), a = max(1.-r,0.);
          float star = max(max(0.,1.-abs(vQ.x)*6.), max(0.,1.-abs(vQ.y)*6.))*a;
          float v = mix(a*a, a*a*a*1.5 + star*.6, vM);
          gl_FragColor = vec4(hdDim(vC*v), 1.);
        }`,
    }), 'sea-glows', 6);
  }
}

/** Floating rings and ripples that follow swimmers treading water. */
export function swimmerRings(A, wy) {
  const MAX = 12, K = new SeaKit(5);
  const cols = [0xff6a4a, 0xfff6ea];
  for (let i = 0; i < 8; i++) {
    K.mat(cols[i % 2], 'plain', SFX.gloss);
    K.push(0, 0, 0, (i * TAU) / 8, Math.PI / 2); K.torus(0, 0, 0, 0.52, 0.15, 4, 8, TAU / 8); K.pop();
  }
  const src = K.build(undefined, { cast: false });
  const rings = new THREE.InstancedMesh(src.geometry, src.material, MAX);
  rings.count = 0; rings.frustumCulled = false; rings.receiveShadow = true; rings.name = 'sea-swim-rings';

  const g = new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2);
  const ripples = new THREE.InstancedMesh(g, shader({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vQ; varying float vS; void main(){ vQ = uv*2.-1.; vec4 w = modelMatrix*instanceMatrix*vec4(position,1.); vS = instanceMatrix[3].x*.37; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec2 vQ; varying float vS; void main(){
      float r = length(vQ), n = texture2D(uNoise, vQ*.4+vS+uTime*.03).r;
      float w = fract(r*2.2 - uTime*.45 + vS);
      float ring = smoothstep(0.,.08,w)*(1.-smoothstep(.1,.25,w))*smoothstep(.3,.42,r)*(1.-smoothstep(.5,1.,r))*smoothstep(.25,.6,n+.15);
      float collar = (1.-smoothstep(.36,.46,r+(n-.5)*.1))*smoothstep(.28,.33,r);
      gl_FragColor = vec4(hdDim(vec3(.95)*(uAmbSky+uSunCol*.7)), clamp(ring*.7+collar*.6,0.,1.));
    }`,
  }), MAX);
  ripples.count = 0; ripples.frustumCulled = false; ripples.renderOrder = 3; ripples.userData.noReflect = true;

  const object = new THREE.Group(); object.add(rings, ripples);
  const m = new THREE.Matrix4();
  return {
    object,
    update(dt, t, cam) {
      let i = 0;
      if (G.area === A) for (const n of G.npcs) {
        if (i >= MAX) break;
        if (!n.swim || !n.h || n.obj?.visible === false || !A.onWater(n.x, n.z)) continue;
        if (cam && Math.hypot(n.x - cam.position.x, n.z - cam.position.z) > 90) continue;
        const bob = Math.sin(t * 2 + n.x) * 0.05;
        m.makeRotationY(t * 0.15 + n.x).setPosition(n.x, wy + 0.1 + bob, n.z);
        rings.setMatrixAt(i, m);
        ripples.setMatrixAt(i, m.makeTranslation(n.x, wy + 0.12, n.z));
        i++;
      }
      rings.count = ripples.count = i; rings.visible = ripples.visible = i > 0;
      if (i) { rings.instanceMatrix.needsUpdate = ripples.instanceMatrix.needsUpdate = true; }
    },
  };
}
