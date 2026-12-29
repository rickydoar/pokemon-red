import * as THREE from 'three';
import { shader, QUALITY } from '../shared.js';
import { rand } from '../../core.js';
import { count } from './kit.js';

// One instanced pool for every overworld particle. Premultiplied blending lets lit dust,
// leaves and additive sparkles share a single draw call.

export const SHAPE = { dust: 0, leaf: 1, spark: 2, heart: 3, ring: 4, confetti: 5, note: 6, mote: 7, streak: 8 };

const VS = `attribute vec4 iPos; attribute vec4 iCol; attribute vec4 iMisc; attribute vec3 iVel;
varying vec2 vUv; varying vec4 vCol; varying vec4 vMisc; varying vec3 vW;
void main(){
  vUv = position.xy; vCol = iCol; vMisc = iMisc; vW = iPos.xyz;
  vec4 mv = viewMatrix*vec4(iPos.xyz,1.);
  float s = iPos.w, kind = iMisc.y;
  if (kind > 3.5 && kind < 4.5) { // ring lies on the ground
    vec3 w = iPos.xyz + vec3(position.x, 0., position.y)*s; vW = w; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); return;
  }
  vec2 q = position.xy;
  if (kind < .5) { mv.xy += q*s; }
  else if (kind > 7.5) { // streak along velocity
    vec2 d = (viewMatrix*vec4(iVel,0.)).xy; float l = length(d); d = l > 1e-4 ? d/l : vec2(1.,0.);
    mv.xy += d*q.x*s*4. + vec2(-d.y,d.x)*q.y*s*.5;
  } else {
    if ((kind > .5 && kind < 1.5) || (kind > 4.5 && kind < 5.5)) q.x *= .35+.65*abs(cos(iMisc.x*1.7+iMisc.w*9.));
    float c = cos(iMisc.x), n = sin(iMisc.x);
    mv.xy += vec2(c*q.x-n*q.y, n*q.x+c*q.y)*s;
  }
  gl_Position = projectionMatrix*mv;
}`;
const FS = `varying vec2 vUv; varying vec4 vCol; varying vec4 vMisc; varying vec3 vW;
void main(){
  vec2 p = vUv; float r = length(p), k = vMisc.z, kind = vMisc.y, seed = vMisc.w;
  vec3 c = vCol.rgb; float a = 0., add = 0.;
  vec3 light = uAmbSky*1.15 + uSunCol*.75;
  light = clamp(light, vec3(.45), vec3(1.25));
  if (kind < .5) {
    // cluster of round lobes that shrink away, lit from above
    float d = 9.; vec2 lc = vec2(0.);
    for (int i = 0; i < 4; i++) {
      float fi = float(i), an = fi*2.1+seed*6.28;
      vec2 c0 = i == 0 ? vec2(0.) : vec2(cos(an), sin(an))*.36;
      float rr = (i == 0 ? .5 : .36+.08*sin(fi*7.+seed*30.))*(1.-.75*smoothstep(.35,1.,k));
      float e = length(p-c0)-rr; if (e < d) { d = e; lc = (p-c0)/max(rr,.01); }
    }
    a = smoothstep(.14,-.3,d);
    float sh = smoothstep(-.5,.4, lc.y*.4+p.y*.9+lc.x*.2);
    c *= mix(light*vec3(.86,.84,.94), light*1.1, sh);
  } else if (kind < 1.5) {
    float w = .5*(1.-p.y*p.y);
    float d = abs(p.x+.12*p.y*p.y)-w;
    a = smoothstep(.06,-.04,d);
    c *= light*(p.x > 0. ? 1.1 : .78);
    c *= 1.-.25*smoothstep(.06,0.,abs(p.x));
  } else if (kind < 2.5) {
    vec2 q = abs(p); float s = max(0., 1.-(sqrt(q.x)+sqrt(q.y)));
    a = smoothstep(0.,.3,s) + pow(max(1.-r,0.),3.)*.5; add = 1.;
    c = mix(c, vec3(2.), smoothstep(.3,.7,s));
  } else if (kind < 3.5) {
    vec2 h = vec2(abs(p.x), p.y+.75)*1.05;
    float d = h.y+h.x > 1. ? length(h-vec2(.25,.75))-.3536 : sqrt(min(dot(h-vec2(0.,1.),h-vec2(0.,1.)), dot(h-.5*max(h.x+h.y,0.),h-.5*max(h.x+h.y,0.))))*sign(h.x-h.y);
    a = smoothstep(.05,0.,d);
    c = mix(vec3(1.15), c*1.2, smoothstep(-.06,-.1,d));
    c += .5*smoothstep(.14,.08,length(p-vec2(-.35,.15)));
  } else if (kind < 4.5) {
    a = smoothstep(.14,0.,abs(r-.85)); add = 1.;
  } else if (kind < 5.5) {
    a = step(abs(p.x),.6)*step(abs(p.y),.9); c *= 1.25;
  } else if (kind < 6.5) {
    float head = length((p-vec2(-.22,-.5))*vec2(.85,1.1))-.3;
    float stem = max(abs(p.x-.08)-.08, abs(p.y-.1)-.65);
    vec2 f = p-vec2(.1,.7); float flag = max(abs(f.y+f.x*.7)-.12, abs(f.x-.22)-.25);
    float d = min(head,min(stem,flag));
    a = smoothstep(.16,.1,d); c = mix(vec3(1.1), c, smoothstep(.03,-.02,d));
  } else if (kind < 7.5) {
    a = pow(max(1.-r,0.),2.); add = 1.;
  } else {
    a = smoothstep(1.,0.,abs(p.y))*smoothstep(1.,.2,abs(p.x)); add = 1.;
  }
  a *= vCol.a;
  if (a < .004) discard;
  float fog = exp(-length(vW-cameraPosition)*uFogDensity);
  if (add > .5) gl_FragColor = vec4(hdDim(c)*a*fog, 0.);
  else gl_FragColor = vec4(hdDim(hdFog(c, vW))*a, a);
}`;

const _c = new THREE.Color();

export class PlayFX {
  constructor(max = Math.round(260 * Math.max(0.5, QUALITY.k))) {
    this.max = max; this.list = [];
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.A = { pos: at('iPos', 4), col: at('iCol', 4), misc: at('iMisc', 4), vel: at('iVel', 3) };
    g.instanceCount = 0;
    const m = shader({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    this.mesh = new THREE.Mesh(g, m); this.mesh.name = 'play-particles'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.userData.noReflect = true; this.mesh.visible = false;
  }
  attach(scene) { this.clear(); scene.add(this.mesh); }
  /** Let every live particle burn out quickly. */
  fadeOut() { for (const p of this.list) if (p.life - p.t > 0.4) { p.life = Math.max(p.t, 0) + 0.4; p.fout = Math.max(p.fout, 0.4 / p.life); } }
  clear() { this.list.length = 0; this.mesh.geometry.instanceCount = 0; this.mesh.visible = false; }

  spawn(shape, x, y, z, o = {}) {
    if (this.list.length >= this.max) this.list.shift();
    _c.set(o.c ?? 0xffffff).multiplyScalar(o.I ?? 1);
    this.list.push({ k: SHAPE[shape], x, y, z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, r: _c.r, g: _c.g, b: _c.b,
      s0: o.s ?? 0.2, s1: o.s1 ?? o.s ?? 0.2, a: o.a ?? 1, t: -(o.delay || 0), life: o.life ?? 1, grav: o.g || 0, drag: o.drag || 0,
      rot: o.rot ?? rand(0, 6.28), spin: o.spin || 0, flut: o.flut || 0, seed: Math.random(), fin: o.fin ?? 0.08, fout: o.fout ?? 0.5, floor: o.floor ?? -1e9, pop: !!o.pop });
  }

  update(dt) {
    const L = this.list; if (!L.length && !this.mesh.visible) return;
    const P = this.A.pos.array, C = this.A.col.array, M = this.A.misc.array, V = this.A.vel.array;
    let n = 0, w = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.t += dt; if (p.t >= p.life) continue; L[w++] = p; if (p.t < 0) continue;
      const k = p.t / p.life, dr = Math.exp(-p.drag * dt);
      p.vx *= dr; p.vy = p.vy * dr - p.grav * dt; p.vz *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.flut) { p.x += Math.sin(p.t * 6 + p.seed * 20) * p.flut * dt; p.z += Math.cos(p.t * 5 + p.seed * 9) * p.flut * dt; }
      if (p.y < p.floor) { p.y = p.floor; p.vx = p.vy = p.vz = 0; p.spin = 0; p.flut = 0; }
      p.rot += p.spin * dt;
      const e = 1 - (1 - k) ** 2;
      let s = p.s0 + (p.s1 - p.s0) * e;
      if (p.pop) { const u = Math.min(1, p.t / 0.25) - 1; s *= 1 + 2.7 * u * u * u + 1.7 * u * u; }
      const a = p.a * Math.min(1, p.fin > 0 ? k / p.fin : 1) * Math.min(1, (1 - k) / p.fout);
      const j = n * 4;
      P[j] = p.x; P[j + 1] = p.y; P[j + 2] = p.z; P[j + 3] = Math.max(0, s);
      C[j] = p.r; C[j + 1] = p.g; C[j + 2] = p.b; C[j + 3] = a;
      M[j] = p.rot; M[j + 1] = p.k; M[j + 2] = k; M[j + 3] = p.seed;
      V[n * 3] = p.vx; V[n * 3 + 1] = p.vy; V[n * 3 + 2] = p.vz;
      n++;
    }
    L.length = w;
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0;
    if (n) for (const key in this.A) { const at = this.A[key]; at.clearUpdateRanges(); at.addUpdateRange(0, n * at.itemSize); at.needsUpdate = true; }
  }

  // ---------- recipes ----------
  dust(x, y, z, vx, vz, c, power = 1) {
    const n = count(power > 0.8 ? 3 : 1);
    for (let i = 0; i < n; i++) this.spawn('dust', x + rand(-0.12, 0.12), y + 0.12 + i * 0.03, z + rand(-0.12, 0.12), {
      vx: -vx * 0.1 + rand(-0.9, 0.9), vy: rand(0.4, 1.1) * power, vz: -vz * 0.1 + rand(-0.9, 0.9), drag: 4,
      c, s: 0.12 + 0.05 * power, s1: (0.28 + 0.14 * power) * rand(0.7, 1.2) * (1 - i * 0.18), a: 0.35 + 0.3 * power, life: rand(0.4, 0.65), delay: i * 0.03, fout: 0.7 });
  }
  dustRing(x, y, z, c, n = 8, sp = 2.2, k = 1) {
    n = count(n, 4);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + rand(0.3); this.spawn('dust', x + Math.cos(a) * 0.25, y + 0.15, z + Math.sin(a) * 0.25, { vx: Math.cos(a) * sp, vy: 0.4, vz: Math.sin(a) * sp, drag: 4, c, s: 0.16 * k, s1: 0.4 * k, a: Math.min(0.75, 0.55 * k), life: rand(0.45, 0.65) * (0.5 + 0.5 * k), fout: 0.5 }); }
  }
  leaves(x, y, z, vx, vz, cols, n = 4, power = 1) {
    n = count(n);
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.28), sp = rand(0.8, 2.2) * power;
      this.spawn('leaf', x + Math.cos(a) * 0.4, y + rand(0.8, 1.15), z + Math.sin(a) * 0.4, {
        vx: Math.cos(a) * sp + vx * 0.3, vy: rand(2.4, 4.4) * (0.6 + 0.4 * power), vz: Math.sin(a) * sp + vz * 0.3, g: 5.5, drag: 2.4, flut: 1.4,
        c: cols[i % cols.length], I: 1.15, s: rand(0.09, 0.15), life: rand(0.9, 1.4), spin: rand(-7, 7), fout: 0.3, floor: y + 0.05 });
    }
  }
  sparkle(x, y, z, c, n = 10, sp = 2.5, o = {}) {
    n = count(n, 3);
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.28), u = rand(-0.3, 1), h = Math.sqrt(1 - u * u), v = sp * rand(0.5, 1.1);
      this.spawn('spark', x, y, z, { vx: Math.cos(a) * h * v, vy: u * v + 0.5, vz: Math.sin(a) * h * v, drag: 3, g: o.g ?? 0.6, c, I: 2.2, s: rand(0.12, 0.24) * (o.s || 1), s1: 0.02, life: rand(0.5, 0.95), rot: rand(-0.3, 0.3), spin: rand(-2, 2), fin: 0.02 });
    }
  }
  ring(x, y, z, c, r = 1.5, life = 0.6) { this.spawn('ring', x, y + 0.08, z, { c, I: 1.8, s: 0.2, s1: r, life, fin: 0, fout: 0.8 }); }
  flash(x, y, z, c, s = 1.2, life = 0.35) { this.spawn('mote', x, y, z, { c, I: 2, s: s * 0.4, s1: s, life, fin: 0, fout: 0.9 }); }
  hearts(x, y, z, n = 4) {
    for (let i = 0; i < n; i++) this.spawn('heart', x + rand(-0.4, 0.4), y + rand(0, 0.2), z + rand(-0.3, 0.3), { vx: rand(-0.3, 0.3), vy: rand(0.7, 1.1), vz: rand(-0.3, 0.3), flut: 0.6, c: i % 2 ? 0xff6f9c : 0xff4f7e, s: rand(0.13, 0.2), life: 1.5, delay: i * 0.16, rot: rand(-0.25, 0.25), pop: true, fout: 0.35 });
  }
  notes(x, y, z, n = 2) {
    for (let i = 0; i < n; i++) this.spawn('note', x + rand(-0.3, 0.3), y, z + rand(-0.2, 0.2), { vx: rand(-0.4, 0.4), vy: 0.7, flut: 0.8, c: i % 2 ? 0x3f8ae8 : 0xf08a2c, s: 0.16, life: 1.6, delay: i * 0.3, rot: rand(-0.2, 0.2), pop: true, fout: 0.35 });
  }
  confetti(x, y, z, cols, n = 40) {
    n = count(n, 12);
    for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = rand(1, 3.5); this.spawn('confetti', x, y, z, { vx: Math.cos(a) * v, vy: rand(2.5, 5.5), vz: Math.sin(a) * v, g: 3.2, drag: 2.4, flut: 1, c: cols[i % cols.length], s: rand(0.05, 0.08), life: rand(1.8, 2.8), spin: rand(-8, 8), fout: 0.25, fin: 0 }); }
  }
  rise(x, y, z, c, r = 0.8, n = 12) {
    n = count(n, 4);
    for (let i = 0; i < n; i++) { const a = rand(0, 6.28); this.spawn('streak', x + Math.cos(a) * r, y + rand(0, 0.6), z + Math.sin(a) * r, { vy: rand(2, 3.5), c, I: 2, s: 0.07, s1: 0.03, life: rand(0.6, 1), delay: rand(0, 0.6), fin: 0.2 }); }
  }
}
