import * as THREE from 'three';
import { rand, clamp } from '../../../core.js';
import { shader } from '../../../hd/shared.js';
import { count } from '../../build/traversal/kit.js';
import { PREMULT } from '../../build/traversal/fx.js';
import { fxMesh } from './common.js';

// Wind streaks, wingtip trails and loose feathers for one flight, in a single draw call.

const VS = `attribute vec4 aC; attribute float aK; varying vec2 vU; varying vec4 vC; varying float vK;
  void main(){ vU = uv; vC = aC; vK = aK; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }`;
const FS = `varying vec2 vU; varying vec4 vC; varying float vK;
  void main(){
    if (vK < .5) {
      // streak: u along, v across
      float a = smoothstep(1., .1, abs(vU.y))*smoothstep(0., .5, vU.x)*smoothstep(1., .85, vU.x)*vC.a;
      gl_FragColor = vec4(vC.rgb*a, a*.45);
    } else if (vK < 1.5) {
      // feather
      vec2 p = vU; p.x += .18*(p.y*p.y) - .08;
      float w = .42*pow(max(0., 1.-p.y*p.y), .7)*(p.x > 0. ? 1. : .75);
      float notch = step(.82, fract(p.y*3. + abs(p.x)*1.5))*.25*step(.2, abs(p.x));
      float a = smoothstep(.06, -.02, abs(p.x) - w*(1.-notch));
      float quill = smoothstep(.05, .02, abs(p.x))*step(-1., p.y)*step(p.y, .9);
      a = max(a, quill)*vC.a;
      vec3 L = clamp(uAmbSky*1.15 + uSunCol*.75, vec3(.5), vec3(1.25));
      vec3 c = vC.rgb*L*(p.x > 0. ? 1.1 : .82);
      c = mix(c, vec3(1.)*L, quill*.5);
      gl_FragColor = vec4(c*a, a);
    } else {
      float r = length(vU), a = pow(max(0., 1.-r), 2.)*vC.a;
      gl_FragColor = vec4(vC.rgb*a*2., 0.);
    }
  }`;

const TRAIL = 18;
const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3();

export function createWind(A, kind, cols) {
  const max = count(90, 40), quads = max + TRAIL * 2;
  const pos = new Float32Array(quads * 12), uv = new Float32Array(quads * 8), col = new Float32Array(quads * 16), kk = new Float32Array(quads * 4), idx = [];
  for (let i = 0; i < quads; i++) { const b = i * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(), attr = (n, a, s) => { const b = new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; };
  const attrs = [attr('position', pos, 3), attr('uv', uv, 2), attr('aC', col, 4), attr('aK', kk, 1)];
  g.setIndex(idx); g.setDrawRange(0, 0);
  const mat = shader({ ...PREMULT, vertexShader: VS, fragmentShader: FS });
  const mesh = fxMesh(g, mat, 'hm-wind', 7); mesh.frustumCulled = false; A.scene.add(mesh);
  const palette = cols.map((c) => new THREE.Color(c)), white = new THREE.Color(1.1, 1.15, 1.2);
  const list = [], trails = [[], []];
  let n = 0, trailA = 0;

  const vert = (i, p, u, v, c, a, k) => {
    pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; uv[i * 2] = u; uv[i * 2 + 1] = v;
    col[i * 4] = c.r; col[i * 4 + 1] = c.g; col[i * 4 + 2] = c.b; col[i * 4 + 3] = a; kk[i] = k;
  };
  const quad = (c0, ax, ay, c, a, k, u0 = -1) => {
    if (n >= quads) return;
    const i = n++ * 4;
    vert(i, _p.copy(c0).sub(ax).sub(ay), u0, -1, c, a, k); vert(i + 1, _p.copy(c0).add(ax).sub(ay), 1, -1, c, a, k);
    vert(i + 2, _p.copy(c0).add(ax).add(ay), 1, 1, c, a, k); vert(i + 3, _p.copy(c0).sub(ax).add(ay), u0, 1, c, a, k);
  };
  const add = (o) => { if (list.length >= max) list.shift(); list.push({ t: 0, ...o }); };

  return {
    mesh,
    get alive() { return list.length > 0; },
    streak(p, dir, len = 3, life = 0.45, speed = 6) {
      add({ k: 0, p: p.clone(), v: dir.clone().multiplyScalar(-speed), len: len * rand(0.7, 1.3), w: rand(0.02, 0.04), life, c: white, a: rand(0.35, 0.6) });
    },
    shed(p, v, spread = 1.5, n0 = 1) {
      for (let i = 0; i < n0; i++) {
        const vel = new THREE.Vector3(rand(-1, 1), rand(-0.5, 1), rand(-1, 1)).multiplyScalar(spread);
        if (v) vel.add(v);
        const feather = kind === 'feather';
        add({ k: feather ? 1 : 2, p: p.clone().add(_q.set(rand(-0.4, 0.4), rand(-0.3, 0.3), rand(-0.4, 0.4))), v: vel, s: feather ? rand(0.16, 0.26) : rand(0.1, 0.22), life: feather ? rand(1.2, 2) : rand(0.5, 1), rot: rand(6.28), spin: rand(-5, 5), ph: rand(6.28), c: palette[(Math.random() * palette.length) | 0], a: 1 });
      }
    },
    trail(i, p, on) {
      const T = trails[i];
      if (on) { T.unshift(p.clone()); if (T.length > TRAIL) T.pop(); } else if (T.length) T.pop();
      trailA = 1;
    },
    update(dt, cam) {
      n = 0;
      if (cam) { cam.updateMatrixWorld(); _r.setFromMatrixColumn(cam.matrixWorld, 0); _u.setFromMatrixColumn(cam.matrixWorld, 1); _e.setFromMatrixPosition(cam.matrixWorld); }
      for (let i = list.length - 1; i >= 0; i--) {
        const o = list[i]; o.t += dt;
        if (o.t >= o.life) { list.splice(i, 1); continue; }
        const k = o.t / o.life;
        if (o.k === 0) {
          o.p.addScaledVector(o.v, dt);
          _d.copy(o.v).normalize(); _s.subVectors(_e, o.p).cross(_d).normalize().multiplyScalar(o.w);
          quad(o.p, _d.multiplyScalar(o.len / 2), _s, o.c, o.a * Math.sin(k * Math.PI), 0, 0);
        } else {
          o.v.multiplyScalar(Math.exp(-(o.k === 1 ? 2.5 : 2) * dt));
          if (o.k === 1) { o.v.y -= 1.6 * dt; o.p.x += Math.sin(o.t * 5 + o.ph) * 0.8 * dt; o.p.z += Math.cos(o.t * 4 + o.ph) * 0.8 * dt; }
          else if (kind === 'ember') o.v.y += 1.2 * dt;
          o.p.addScaledVector(o.v, dt); o.rot += o.spin * dt;
          const c = Math.cos(o.rot), s = Math.sin(o.rot), sz = o.k === 1 ? o.s : o.s * (1 - k * 0.7);
          _d.copy(_r).multiplyScalar(c * sz).addScaledVector(_u, s * sz);
          _s.copy(_u).multiplyScalar(c * sz).addScaledVector(_r, -s * sz);
          if (o.k === 1) _d.multiplyScalar(0.45 + 0.55 * Math.abs(Math.cos(o.t * 4 + o.ph)));
          quad(o.p, _d, _s, o.c, clamp((1 - k) * 3, 0, 1) * Math.min(1, k * 10), o.k);
        }
      }
      if (trailA) for (const T of trails) for (let i = 0; i < T.length - 1 && n < quads; i++) {
        const a = T[i], b = T[i + 1];
        _d.subVectors(a, b); if (_d.lengthSq() < 1e-6) continue;
        _s.subVectors(_e, a).cross(_d).normalize();
        const k0 = 1 - i / TRAIL, k1 = 1 - (i + 1) / TRAIL, j = n++ * 4, w0 = 0.05 * k0 + 0.01, w1 = 0.05 * k1 + 0.01;
        vert(j, _p.copy(b).addScaledVector(_s, -w1), 0.6, -1, white, k1 * 0.4, 0); vert(j + 1, _p.copy(a).addScaledVector(_s, -w0), 0.6, -1, white, k0 * 0.4, 0);
        vert(j + 2, _p.copy(a).addScaledVector(_s, w0), 0.6, 1, white, k0 * 0.4, 0); vert(j + 3, _p.copy(b).addScaledVector(_s, w1), 0.6, 1, white, k1 * 0.4, 0);
      }
      g.setDrawRange(0, n * 6);
      for (const a of attrs) a.needsUpdate = true;
    },
    clearTrails() { trails[0].length = trails[1].length = 0; },
    dispose() { mesh.removeFromParent(); g.dispose(); mat.dispose(); },
  };
}
