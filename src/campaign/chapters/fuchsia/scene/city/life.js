import * as THREE from 'three';
import { shader } from '../../../../../hd/shared.js';
import { rng } from '../../../../../core.js';
import { Q } from './kit.js';
import { PEN_POND, GARDEN_POND, POND_Y, pondDist } from './ground.js';

// Garden ponds and ambient motion: blossom petals on the wind and koi circling in the water.

/** Still pond surfaces lying just above the lawn. */
function ponds() {
  const pos = [], dep = [], idx = [], st = 0.5;
  for (const list of [PEN_POND, GARDEN_POND]) {
    const x0 = Math.min(...list.map((o) => o[0] - o[2])) - 1.5, x1 = Math.max(...list.map((o) => o[0] + o[2])) + 1.5;
    const z0 = Math.min(...list.map((o) => o[1] - o[3])) - 1.5, z1 = Math.max(...list.map((o) => o[1] + o[3])) + 1.5;
    const nx = Math.ceil((x1 - x0) / st), nz = Math.ceil((z1 - z0) / st), b = dep.length;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * st, z = z0 + j * st; pos.push(x, POND_Y, z); dep.push(-pondDist(x, z)); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = b + j * (nx + 1) + i, c = a + nx + 1;
      if (Math.max(dep[a], dep[a + 1], dep[c], dep[c + 1]) > -0.1) idx.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(idx); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, shader({
    vertexShader: 'attribute float aD; varying float vD; varying vec3 vW; void main(){ vD = aD; vW = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }',
    fragmentShader: /* glsl */`
      varying float vD; varying vec3 vW;
      void main(){
        if (vD < 0.) discard;
        vec2 p = vW.xz; vec3 V = normalize(cameraPosition - vW);
        float a = texture2D(uNoise, p*.16 + vec2(uTime*.02, uTime*.013)).b, b = texture2D(uNoise, p*.21 - vec2(uTime*.017, -uTime*.02)).b;
        float n = texture2D(uNoise, p*.07 + uTime*.01).r, n2 = texture2D(uNoise, p*.3 - uTime*.02).g;
        vec3 light = uAmbSky*1.05 + uSunCol*.7;
        vec3 c = mix(vec3(.16, .52, .46), vec3(.03, .22, .30), smoothstep(0., 2.6, vD + (n - .5)*.8))*light;
        c += smoothstep(.6, .95, 1. - min(a, b)*1.6)*vec3(.14, .26, .24)*light*(1. - smoothstep(.5, 3., vD)*.6);
        vec3 N = normalize(vec3((n - .5)*.12, 1., (n2 - .5)*.12));
        float fr = pow(1. - max(dot(N, V), 0.), 3.);
        c = mix(c, hdSky(reflect(-V, N)), fr*.55);
        float rip = smoothstep(.8, 1., sin(vD*9. - uTime*1.5 + n*6.))*(1. - smoothstep(.2, 1.4, vD));
        float edge = 1. - smoothstep(.05, .3, vD + (n2 - .5)*.3);
        c = mix(c, vec3(.95, 1.05, 1.08)*light, clamp(edge*.55 + rip*.15, 0., 1.));
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), 1.);
      }`,
  }));
  m.matrixAutoUpdate = false; m.userData.noReflect = true;
  return m;
}

/** Petals drifting down around the camera while it is inside the walls. */
function petals() {
  const R = rng(808), n = Math.round(260 * Q), a = new Float32Array(n * 4);
  for (let i = 0; i < a.length; i++) a[i] = R();
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const uC = { value: new THREE.Vector3() };
  const m = new THREE.Mesh(g, shader({
    uniforms: { uC }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 aA; uniform vec3 uC; varying vec2 vQ; varying vec3 vCol;
      void main(){
        vQ = position.xy;
        float S = 40., life = 9. + aA.w*7., tt = uTime/life + aA.x*20., t = fract(tt), cyc = mod(floor(tt), 97.);
        vec2 p = vec2(hdHash(vec2(cyc, aA.y*97.)), hdHash(vec2(aA.z*71., cyc)))*400. + uWind.xy*(uTime*1.4 + t*5.);
        p = uC.xz + mod(p - uC.xz + S*.5, S) - S*.5;
        float ph = aA.y*40.;
        p += vec2(sin(uTime*1.2 + ph), cos(uTime*.9 + ph))*.7;
        vec3 c = vec3(p.x, mix(5. + aA.z*4., .1, t) + sin(uTime*2. + ph)*.15, p.y);
        float a1 = uTime*(1.2 + aA.w*2.5) + ph, a2 = uTime*(1. + aA.x*2.) + ph*1.7;
        vec3 ax = normalize(vec3(cos(a1), sin(a2)*.8, sin(a1)));
        vec3 ay = normalize(cross(ax, vec3(sin(a2), cos(a2*.7) + 1.3, cos(a1))));
        float inside = step(abs(p.x), 64.)*step(-48., p.y)*step(p.y, 44.);
        float vis = inside*smoothstep(0., .08, t)*(1.-smoothstep(.92, 1., t))*smoothstep(2., 4., length(cameraPosition - c))*(1.-smoothstep(14., 20., length(p - uC.xz)));
        vec3 w = c + (ax*position.x + ay*position.y*1.3)*(.05 + aA.w*.035)*vis;
        vec3 alb = mix(vec3(1., .45, .62), vec3(1., .8, .86), aA.z);
        vCol = hdDim(hdFog(alb*(uAmbSky + uSunCol*(.55 + .35*abs(dot(cross(ax, ay), uSunDir)))), w));
        gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec3 vCol;
      void main(){ vec2 q = vQ; float w = .75*sqrt(max(0., 1. - q.y*q.y))*(.75 + .25*q.y);
        if (abs(q.x) > w || (q.y > .6 && abs(q.x) < (q.y - .6)*.8)) discard;
        gl_FragColor = vec4(vCol*(.85 + .25*(q.y*.5 + .5)), 1.); }`,
  }));
  m.frustumCulled = false; m.userData.noReflect = true;
  return { m, uC };
}

/** Koi gliding in loops. spots: [[x, z, rx, rz, count]]. */
function koi(spots, y) {
  const R = rng(31), A = [], B = [];
  for (const [x, z, rx, rz, n] of spots) for (let i = 0; i < Math.max(1, Math.round(n * Math.min(1, Q))); i++) { const k = 0.5 + R() * 0.5; A.push(x, z, rx * k, rz * k); B.push(R() * 6.28, (0.25 + R() * 0.25) * (R() < 0.5 ? 1 : -1), R(), 0.4 + R() * 0.25); }
  const g = new THREE.InstancedBufferGeometry(), pos = [], idx = [];
  for (let i = 0; i <= 6; i++) pos.push(-1, 0, i / 6, 1, 0, i / 6);
  for (let i = 0; i < 6; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4));
  g.instanceCount = A.length / 4;
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec4 aA; attribute vec4 aB; varying vec3 vK; varying vec3 vW;
      void main(){
        float an = aB.x + uTime*aB.y, dir = sign(aB.y);
        vec2 c = aA.xy + vec2(cos(an)*aA.z, sin(an)*aA.w), f = normalize(vec2(-sin(an)*aA.z, cos(an)*aA.w))*dir, r = vec2(-f.y, f.x);
        float t = position.z, wig = sin(uTime*6. + aB.z*20. - t*4.)*.12*t;
        vec2 p = c + (f*(.5 - t)*2. + r*(position.x*.6 + wig))*aB.w;
        vK = vec3(position.x, t, aB.z); vW = vec3(p.x, ${y.toFixed(3)}, p.y);
        gl_Position = projectionMatrix*viewMatrix*vec4(vW, 1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vK; varying vec3 vW;
      void main(){
        float t = vK.y, x = abs(vK.x);
        float body = .42*sin(3.1416*clamp(t*1.15 + .08, 0., 1.))*(1. - t*.5), tail = t > .72 ? (t - .72)*1.8 : 0.;
        float fin = (t > .25 && t < .42) ? .75*sin((t - .25)/.17*3.14) : 0.;
        if (x > max(max(body, tail), fin)) discard;
        float n = texture2D(uNoise, vec2(vK.x*.2, t*.5) + vK.z*7.).r;
        vec3 c = mix(vec3(1., .95, .9), vK.z > .6 ? vec3(1., .6, .1) : vec3(1., .25, .08), smoothstep(.42, .5, n));
        gl_FragColor = vec4(hdDim(hdFog(c*(uAmbSky + uSunCol*.6), vW)), .8);
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 3; m.userData.noReflect = true;
  return m;
}

export function buildLife(X) {
  const { m, uC } = petals(), f = new THREE.Vector3();
  X.obj(m);
  X.anims.push((dt, t, cam) => { if (!cam) return; cam.getWorldDirection(f); uC.value.set(cam.position.x + f.x * 12, 0, cam.position.z + f.z * 12); m.visible = cam.position.z < 70; });
  X.obj(ponds());
  X.obj(koi([[-54.6, -14.6, 2.4, 1.6, 5], [-55, -21, 2.0, 1.4, 4], [33.8, -15.2, 2.6, 1.6, 6]], POND_Y + 0.015));
}
