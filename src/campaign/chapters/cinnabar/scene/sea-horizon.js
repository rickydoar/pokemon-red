import * as THREE from 'three';
import { rng, fbm, smooth, lerp } from '../../../../core.js';
import { shader, QUALITY } from '../../../../hd/shared.js';
import { atmosFor } from '../../../../hd/sky.js';
import { ATMOS_GLSL } from '../../../../hd/sky/atmos.js';

// Distant land around the sea route: Cinnabar's smoking volcano in the west, the mainland to the
// north and low islands scattered over the open water. One mesh for land, one for smoke.

const TAU = Math.PI * 2;
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const SAND = lin(0xe8d4a8), GREEN = lin(0x3a7c50), GREEN2 = lin(0x6a9a4c), ROCK = lin(0x9a8c90), ASH = lin(0x6e5c68), ASH2 = lin(0xa08480);

const VOLCANO = { x: -950, z: -170, r: 340, h: 180 };

export function buildHorizon(scene) {
  const R = rng(2024), P = [], C = [], H = [], I = [];
  const q = QUALITY.k < 0.6 ? 0.6 : 1;

  // Radial height patch. prof(f, a) -> height; col(y, f, a, slope) -> rgb
  function land(cx, cz, rx, rz, ry, haze, prof, col, na = 40, nr = 10) {
    na = Math.round(na * q); nr = Math.max(5, Math.round(nr * q));
    const base = P.length / 3, cs = Math.cos(ry), sn = Math.sin(ry);
    const at = (f, a) => { const lx = Math.cos(a) * f * rx, lz = Math.sin(a) * f * rz; return [cx + lx * cs + lz * sn, prof(f, a), cz - lx * sn + lz * cs]; };
    for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) {
      const f = Math.max(0.001, j / nr), a = ((i % na) / na) * TAU, p = at(f, a), o = at(Math.min(1.05, f + 0.05), a);
      const slope = Math.abs(p[1] - o[1]) / (Math.hypot(p[0] - o[0], p[2] - o[2]) || 1);
      P.push(...p); C.push(...col(p[1], f, a, slope)); H.push(haze);
    }
    for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = base + j * (na + 1) + i, b = a + na + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  }

  function isle(cx, cz, rx, rz, h, haze, ry = 0, bumps = 2) {
    const s = R() * 50, ph = R() * 6;
    // a few overlapping domes along the long axis give each island its own skyline
    const domes = Array.from({ length: bumps }, (_, i) => [bumps === 1 ? 0 : lerp(-0.55, 0.55, i / (bumps - 1)) + (R() - 0.5) * 0.15, (R() - 0.5) * 0.3, (i === (bumps >> 1) ? 1 : 0.45 + R() * 0.4), 0.9 / Math.sqrt(bumps) + 0.1]);
    const prof = (f, a) => {
      const e = f * (1 + 0.12 * Math.sin(a * 3 + ph) + 0.06 * Math.sin(a * 7 + ph));
      if (f >= 1 || e > 0.9) return -8 - 20 * Math.max(0, e - 0.9);
      const k = 1 - e / 0.9, u = Math.cos(a) * f, v = Math.sin(a) * f;
      let m = 0;
      for (const [du, dv, dh, dw] of domes) { const t = Math.hypot((u - du) / dw, (v - dv) / 0.8); if (t < 1) m = Math.max(m, dh * Math.pow(1 - t * t, 1.3)); }
      const n = fbm(u * 4 + s, v * 4 + s, 3), ridge = 1 - Math.abs(fbm(u * 3 + s * 2, v * 3, 3) * 2 - 1);
      return -1 + 2.5 * smooth(0, 0.15, k) + h * (0.12 + m * (0.6 + n * 0.5 + ridge * 0.35)) * smooth(0.02, 0.4, k);
    };
    land(cx, cz, rx, rz, ry, haze, prof, (y, f, a, sl) => {
      const n = fbm(Math.cos(a) * f * 5 + s, Math.sin(a) * f * 5, 2);
      const c = mixc(mixc(GREEN, GREEN2, n), ROCK, smooth(0.8, 1.4, sl) * 0.5);
      return mixc(SAND, c, smooth(1.5, 4.5, y));
    }, rx > 200 ? 128 : 72, 14);
  }

  // the volcano
  {
    const { x, z, r, h } = VOLCANO, RIM = 3 / Math.round(26 * q);
    const prof = (f, a) => {
      const e = f * (1 + (0.06 * Math.sin(a * 5) + 0.03 * Math.sin(a * 11)) * smooth(RIM, 0.5, f));
      if (f >= 1 || e > 0.95) return -10;
      if (f < RIM - 0.001) return h * (0.88 + 0.12 * (f / RIM));
      const k = clamp01(1 - (e - RIM) / (0.95 - RIM));
      const gully = Math.sin(a * 14 + fbm(Math.cos(a) * 2, f * 3, 2) * 5) * 0.05 * smooth(0.1, 0.6, k) * smooth(1, 0.8, k);
      const sh = Math.exp(-((a - 1.4) ** 2) * 8) * Math.exp(-((f - 0.55) ** 2) * 40) * 30;
      return h * Math.pow(k, 1.7) * (1 + gully) * (1 + 0.02 * Math.sin(a * 3)) + 4 * smooth(0, 0.15, k) + sh - 1;
    };
    land(x, z, r, r * 1.1, 0, 0.6, prof, (y, f, a) => {
      const n = fbm(Math.cos(a) * 4 + f * 3, Math.sin(a) * 4 + f * 3, 2);
      const c = mixc(mixc(GREEN, GREEN2, n), mixc(ASH, ASH2, n), smooth(20, 55, y + n * 25));
      return mixc(SAND, c, smooth(2, 7, y));
    }, 128, 26);
  }

  // mainland behind Fuchsia
  isle(120, -680, 560, 160, 95, 0.62, 0.1, 6);
  isle(-420, -620, 220, 110, 60, 0.66, 0.5, 3);
  isle(600, -460, 200, 120, 60, 0.64, -0.6, 3);
  // islands
  isle(640, -60, 90, 160, 40, 0.56, 0.2, 3);
  isle(580, 270, 130, 70, 28, 0.6, 0.8, 2);
  isle(270, 580, 170, 80, 46, 0.58, -0.3, 3);
  isle(-40, 660, 90, 60, 22, 0.64, 0, 1);
  isle(-310, 560, 160, 80, 42, 0.6, 0.5, 3);
  isle(-580, 400, 80, 60, 20, 0.62, 0, 1);
  isle(-600, -420, 110, 70, 32, 0.6, -0.5, 2);
  isle(860, 130, 170, 120, 80, 0.72, 0, 3);
  isle(60, 900, 240, 100, 80, 0.72, 0, 4);
  isle(-900, 460, 170, 120, 70, 0.72, 0, 3);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('aH', new THREE.Float32BufferAttribute(H, 1));
  g.setIndex(I); g.computeVertexNormals();
  const atmos = atmosFor(scene);
  const AIR = `vec3 airAt(vec3 d){ vec3 hd = normalize(vec3(d.x, max(d.y,0.), d.z)+vec3(0.,1e-4,0.)); return mix(skyHaze(d), skyBase(hd), .5); }`;
  const m = new THREE.Mesh(g, shader({
    uniforms: { ...atmos, uV: { value: new THREE.Vector4(VOLCANO.x, VOLCANO.h, VOLCANO.z, VOLCANO.r) } }, side: THREE.DoubleSide, vertexColors: true,
    vertexShader: `attribute float aH; varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vH;
      void main(){ vC=color; vN=normal; vW=position; vH=aH; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: ATMOS_GLSL + AIR + `uniform vec4 uV; varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vH;
      void main(){
        vec3 N = normalize(vN); if (N.y < 0.) N = -N;
        vec3 d = normalize(vW-cameraPosition);
        vec2 q = vec2(dot(vW.xz, normalize(vec2(-vW.z, vW.x)+1e-3)), vW.y);
        float n = texture2D(uNoise, vW.xz/160.).r;
        float n3 = texture2D(uNoise, vec2((vW.x+vW.z)/70., vW.y/320.)).g;
        // canopy clumps on wooded slopes
        float wood = smoothstep(.0,.08, vC.g-vC.r);
        float c1 = texture2D(uNoise, q/70.).b, c2 = texture2D(uNoise, q/70.+vec2(.02,.03)).b;
        float relief = (c1-c2)*1.6*wood + (n3-.5)*.6*(1.-wood*.6);
        float lit = smoothstep(-.15,.45, dot(N,uSunDir)+(n-.5)*.4+relief);
        vec3 c = vC*mix(uAmbSky*.95, uAmbSky*.6+uSunCol*.95, lit);
        vec2 rel = vW.xz-uV.xz;
        float vr = length(rel)/uV.w;
        float crater = (1.-smoothstep(.1,.18,vr))*smoothstep(uV.y*.85,uV.y*.98,vW.y+(n-.5)*15.);
        float haze = vH + (1.-vH)*(1.-smoothstep(0., 40., vW.y+(n-.5)*20.))*.5;
        haze += (1.-haze)*uMist*.9;
        vec3 air = mix(skyHaze(d), skyBase(normalize(vec3(d.x,max(d.y,0.),d.z)+vec3(0.,1e-4,0.))), .5)*mix(vec3(.82,.9,1.06), vec3(1.), vH*vH);
        vec3 o = mix(c, air, haze);
        o = mix(o, vec3(1.6,.6,.25), crater*.25*(.8+.2*sin(uTime*.8)));
        gl_FragColor = vec4(hdDim(o), 1.);
      }`,
  }));
  m.frustumCulled = false; m.name = 'sea-horizon'; m.matrixAutoUpdate = false;

  // smoke plume
  const n = Math.round(32 * q), sg = new THREE.InstancedBufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new Float32Array(n * 4); for (let i = 0; i < n; i++) A.set([i / n, R(), R(), R()], i * 4);
  sg.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); sg.instanceCount = n;
  const smoke = new THREE.Mesh(sg, shader({
    uniforms: { ...atmos, uTop: { value: new THREE.Vector3(VOLCANO.x, VOLCANO.h * 0.95, VOLCANO.z) } },
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aA; uniform vec3 uTop; varying vec2 vQ; varying vec2 vS; varying float vK; varying vec3 vW;
      void main(){
        float k = fract(uTime*.012 + aA.x);
        vec3 c = uTop + vec3((aA.y-.5)*20., 5.+k*230., (aA.z-.5)*20.);
        c.z -= k*k*420.; c.x += k*k*60.;
        c.xz += vec2(sin(k*5.+aA.w*6.), cos(k*4.+aA.y*6.))*25.*k;
        float r = mix(38., 115., pow(k,.7))*(.8+.4*aA.w), a = aA.w*6.+k;
        vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*r;
        vS = position.xy; vQ = mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy + aA.yz; vK = k; vW = c;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: ATMOS_GLSL + AIR + `varying vec2 vQ; varying vec2 vS; varying float vK; varying vec3 vW;
      void main(){
        float r = length(vS), n = texture2D(uNoise, vQ*.25).r;
        float a = smoothstep(1., .3, r+(n-.5)*.7)*smoothstep(1.,.75,r)*smoothstep(0.,.06,vK)*(1.-smoothstep(.45,1.,vK))*.6;
        vec3 c = mix(vec3(.30,.28,.36), vec3(.85,.8,.82), smoothstep(-.6,.7,vS.y+(n-.5)));
        c = mix(c, vec3(1.4,.6,.3), (1.-smoothstep(0.,.15,vK))*.5);
        c = mix(c, airAt(normalize(vW-cameraPosition)), .45 + uMist*.4);
        gl_FragColor = vec4(hdDim(c), a);
      }`,
  }));
  smoke.frustumCulled = false; smoke.renderOrder = 4; smoke.userData.noReflect = true; smoke.name = 'sea-plume';
  const grp = new THREE.Group(); grp.add(m, smoke);
  return grp;
}
