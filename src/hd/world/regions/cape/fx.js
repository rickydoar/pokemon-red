import * as THREE from 'three';
import { shader } from '../../../shared.js';
import { rng } from '../../../../core.js';
import { Q, TAU } from './kit.js';

/** Foam collars where islets, piers and rocks meet the water. */
export class Foam {
  constructor(wy) { this.wy = wy; this.p = []; this.d = []; this.i = []; }
  /** ring(a) -> [x, z] of the shoreline at angle a. */
  add(cx, cz, ring, width = 1.6, n = 32, k = 1) {
    const base = this.p.length / 3;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU, [x, z] = ring(a), dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1;
      for (const v of [0, 1]) { const o = -0.4 + v * (width + 0.4); this.p.push(x + (dx / l) * o, this.wy + 0.04, z + (dz / l) * o); this.d.push(v, k); }
      if (i) { const k = base + i * 2; this.i.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); }
    }
  }
  ellipse(cx, cz, rx, rz, width, ry = 0, k = 1) {
    const c = Math.cos(ry), s = Math.sin(ry);
    this.add(cx, cz, (a) => { const x = Math.cos(a) * rx, z = Math.sin(a) * rz; return [cx + x * c + z * s, cz - x * s + z * c]; }, width, 24, k);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('aD', new THREE.Float32BufferAttribute(this.d, 2));
    g.setIndex(this.i); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, shader({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec2 aD; varying vec2 vD; varying vec3 vW; void main(){ vD=aD; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vD; varying vec3 vW;
      void main(){
        float v = vD.x, k = vD.y;
        float n = texture2D(uNoise, vW.xz*.09 + vec2(uTime*.015, uTime*.005)).r;
        float n2 = texture2D(uNoise, vW.xz*.35 - uTime*.02).g;
        float n3 = texture2D(uNoise, vW.xz*.8 + uTime*.03).a;
        float br = smoothstep(.3,.6,n*.7+n2*.4);
        float edge = (1.-smoothstep(.2,.32, v + (n-.5)*.4 + (n3-.5)*.12)) * (.25+.75*br);
        float w = fract(v*1.8 + uTime*.18 + n*.8);
        float lap = smoothstep(.0,.08,w)*(1.-smoothstep(.1,.22,w))*(1.-v)*smoothstep(.42,.62,n2*.6+n*.5);
        float a = clamp(max(edge*.7, lap*.65)*k, 0., 1.)*(1.-smoothstep(.75,1.,v));
        // soft turquoise shallows
        float sh = (1.-smoothstep(.1,1.,v))*.3;
        vec3 light = uAmbSky + uSunCol*.7;
        vec3 c = mix(vec3(.2,.72,.72)*light, vec3(.95)*light, clamp(a*1.4,0.,1.));
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), max(a, sh));
      }`,
    }));
    m.renderOrder = 2; m.userData.noReflect = true; m.matrixAutoUpdate = false;
    return m;
  }
}

/** Slowly sweeping lighthouse beams and a halo. */
export function beacon(pos) {
  const g = new THREE.Group(); g.position.copy(pos);
  const L = 46, geo = new THREE.CylinderGeometry(5, 0.6, L, 16, 1, true).translate(0, L / 2, 0).rotateZ(-Math.PI / 2);
  const mat = shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying float vT; varying float vF; void main(){ vT = position.x/${L}.; vec4 mv = modelViewMatrix*vec4(position,1.); vF = abs(dot(normalize(normalMatrix*normal), normalize(-mv.xyz))); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying float vT; varying float vF; void main(){ float a = pow(1.-clamp(vT,0.,1.), 2.)*vF*vF*smoothstep(0.,.05,vT); gl_FragColor = vec4(hdDim(vec3(1.,.82,.5))*a*.22, 1.); }`,
  });
  const spin = new THREE.Group();
  for (const r of [0, Math.PI]) { const b = new THREE.Mesh(geo, mat); b.rotation.y = r; b.renderOrder = 6; spin.add(b); }
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vQ; varying float vK; uniform float uA;
      void main(){ vQ=position.xy; vec4 c = modelMatrix*vec4(0,0,0,1); vec3 V = normalize(cameraPosition-c.xyz);
      vK = pow(abs(dot(normalize(V.xz+1e-4), vec2(cos(uA), -sin(uA)))), 12.);
      vec4 mv = viewMatrix*c; mv.z += 2.5; mv.xy += position.xy*(4.+vK*5.); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vQ; varying float vK; void main(){ float r = length(vQ); float a = pow(max(1.-r,0.),3.)*(.5+vK*1.2) + (1.-smoothstep(0.,.04,abs(vQ.y)))*max(1.-r,0.)*vK*.8; gl_FragColor = vec4(hdDim(vec3(1.,.8,.45))*a, 1.); }`,
    uniforms: { uA: { value: 0 } },
  }));
  halo.frustumCulled = false; halo.renderOrder = 6;
  g.add(spin, halo); g.userData.noReflect = true;
  return { object: g, update(t) { const a = t * 0.5; spin.rotation.y = a; halo.material.uniforms.uA.value = a; } };
}

/** Gulls wheeling over fixed spots: [[x,y,z,radius,count]]. */
export function gulls(spots) {
  const R = rng(88), P = [];
  for (const s of [-1, 1]) P.push(0, 0, 0.2, s * 0.5, 0, 0.25, s * 0.5, 0, -0.12, 0, 0, 0.2, s * 0.5, 0, -0.12, 0, 0, -0.18, s * 0.5, 0, 0.25, s * 1.1, 0, -0.15, s * 0.5, 0, -0.12);
  P.push(0, 0.04, 0.45, 0.09, 0, 0, -0.09, 0, 0, 0.09, 0, 0, 0, 0, -0.45, -0.09, 0, 0, 0, 0.12, -0.4, -0.15, 0.05, -0.5, 0.15, 0.05, -0.5);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const A = [], S = [];
  for (const [x, y, z, r, n] of spots) for (let i = 0; i < Math.max(1, Math.round(n * Q)); i++) { A.push(x, y + (R() - 0.5) * 6, z, r * (0.6 + R() * 0.6)); S.push(R() * TAU, (0.25 + R() * 0.2) * (R() < 0.7 ? 1 : -1), R(), 0.9 + R() * 0.4); }
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(S), 4));
  g.instanceCount = A.length / 4;
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aA; attribute vec4 aB; varying vec3 vC; varying vec3 vW;
    void main(){
      float a = aB.x + uTime*aB.y, dir = sign(aB.y), s = aB.z*40.;
      vec3 c = aA.xyz + vec3(cos(a)*aA.w, sin(uTime*.5+s)*1.2, sin(a)*aA.w);
      vec3 fw = vec3(-sin(a),0.,cos(a))*dir, rt = vec3(fw.z,0.,-fw.x);
      float burst = smoothstep(.3,.7,sin(uTime*.6+s));
      float ph = uTime*8.+s, x = abs(position.x), inner = min(x,.5), outer = max(x-.5,0.);
      float a1 = mix(.3, sin(ph)*.6, burst), a2 = mix(-.35, sin(ph-1.)*.9, burst);
      vec3 l = vec3(sign(position.x)*(inner*cos(a1)+outer*cos(a2)), inner*sin(a1)+outer*sin(a2), position.z)*aB.w;
      l.y += l.x*.3*dir;
      vW = c + rt*l.x + vec3(0,l.y,0) + fw*l.z;
      vC = mix(vec3(1.), vec3(.25,.27,.32), step(.8,x));
      gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
    }`,
    fragmentShader: `varying vec3 vC; varying vec3 vW; void main(){ gl_FragColor = vec4(hdDim(hdFog(vC*(uAmbSky*1.3+uSunCol*.8), vW)),1.); }`,
  }));
  m.frustumCulled = false; m.userData.noReflect = true;
  return m;
}

/** Faint curling wind streaks drifting over the cape. */
export function breeze(x0, z0, x1, z1) {
  const R = rng(31), n = Math.round(18 * Q), seg = 20, P = [], I = [];
  for (let i = 0; i <= seg; i++) { P.push(i / seg, -1, 0, i / seg, 1, 0); if (i) { const k = i * 2; I.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const A = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) A[i] = R();
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, shader({
    uniforms: { uBox: { value: new THREE.Vector4(x0, z0, x1 - x0, z1 - z0) } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aA; uniform vec4 uBox; varying float vA;
    void main(){
      float life = 3.5 + aA.x*2.5, tt = uTime/life + aA.y*7., t = fract(tt), cyc = floor(tt);
      vec2 o = uBox.xy + uBox.zw*vec2(hdHash(vec2(cyc, aA.z*91.)), hdHash(vec2(aA.w*57., cyc)));
      float u = position.x, d = t*22. - u*7.;
      vec2 w = normalize(uWind.xy+1e-4), sd = vec2(-w.y, w.x);
      vec3 c = vec3(o.x, 1.2 + aA.z*3.5, o.y);
      c.xz += w*d + sd*sin(d*.25+aA.w*9.)*1.2;
      c.y += sin(d*.3+aA.x*9.)*.6;
      vec3 V = normalize(cameraPosition-c);
      vec3 up = normalize(cross(V, vec3(w.x,0.,w.y))+1e-4);
      float taper = sin(u*3.1416);
      c += up*position.y*.035*taper;
      vA = taper*sin(t*3.1416)*smoothstep(4.,10.,distance(c,cameraPosition));
      gl_Position = projectionMatrix*viewMatrix*vec4(c,1.);
    }`,
    fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(hdDim(vec3(1.1)), vA*.3); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 5; m.userData.noReflect = true;
  return m;
}

/** Wake trailing behind a moving boat, in the boat's frame. */
let wakeMat;
export function wake(len = 14, w = 1.3) {
  wakeMat ||= shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vQ; varying vec3 vW; void main(){ vQ=uv; vec4 p=modelMatrix*vec4(position,1.); vW=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vW; void main(){
      float x = abs(vQ.x*2.-1.), t = vQ.y;
      float n = texture2D(uNoise, vec2(vQ.x*1.5, t*2.-uTime*.25)).g;
      float arm = 1.-smoothstep(.02,.12, abs(x-.8)+(n-.5)*.15);
      float mid = (1.-smoothstep(.0,.35,x))*(1.-t)*smoothstep(.35,.6,n);
      float a = max(arm*.6, mid*.7)*(1.-t)*smoothstep(0.,.1,t);
      gl_FragColor = vec4(hdDim(hdFog(vec3(.95)*(uAmbSky+uSunCol*.7), vW)), a);
    }`,
  });
  const g = new THREE.BufferGeometry(), P = [], UV = [], I = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6, hw = w + t * len * 0.35;
    P.push(-hw, 0.02, 2 - t * len, hw, 0.02, 2 - t * len); UV.push(0, t, 1, t);
    if (i) { const k = i * 2; I.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, wakeMat); m.renderOrder = 2; m.userData.noReflect = true;
  return m;
}
