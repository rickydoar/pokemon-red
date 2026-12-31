import * as THREE from 'three';
import { shader, POST } from '../../../../../hd/shared.js';
import { rng, damp } from '../../../../../core.js';
import { FLICKER } from './mat.js';
import { Q, C } from './kit.js';

// Electricity of the Power Plant: arcs, lamp halos, sparks, steam and the two Zapdos flourishes.

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

// ---------------- arcs ----------------
function makeArcs(cap = 2400) {
  const P = new Float32Array(cap * 12), D = new Float32Array(cap * 12), S = new Float32Array(cap * 16), Cc = new Float32Array(cap * 12), I = new Uint16Array(cap * 6);
  for (let i = 0; i < cap; i++) { const b = i * 4; I.set([b, b + 1, b + 2, b, b + 2, b + 3], i * 6); }
  const g = new THREE.BufferGeometry();
  const attr = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage));
  attr('position', P, 3); attr('aD', D, 3); attr('aS', S, 4); attr('aC', Cc, 3); g.setIndex(new THREE.BufferAttribute(I, 1));
  const m = new THREE.Mesh(g, shader({
    ...ADD, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aD; attribute vec4 aS; attribute vec3 aC; varying vec4 vC; varying float vX;
      void main(){
        vec3 V = cameraPosition - position; float d = length(V);
        vec3 side = normalize(cross(aD, V) + 1e-5);
        float w = max(aS.y, d * .0022) * 3.5;
        vX = aS.x; vC = vec4(aC, aS.z);
        gl_Position = projectionMatrix * viewMatrix * vec4(position + side * aS.x * w, 1.);
      }`,
    fragmentShader: `varying vec4 vC; varying float vX;
      void main(){
        float x = abs(vX), core = 1. - smoothstep(.08, .3, x), halo = (1. - x) * (1. - x);
        gl_FragColor = vec4((vC.rgb * halo * .9 + mix(vC.rgb, vec3(1.), .75) * core * 3.) * vC.a, 1.);
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 8; m.userData.noReflect = true;
  let n = 0;
  const segm = (a, b, w, col, al) => {
    if (n >= cap) return;
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    for (let k = 0; k < 4; k++) {
      const p = k < 2 ? a : b, v = n * 4 + k;
      P[v * 3] = p[0]; P[v * 3 + 1] = p[1]; P[v * 3 + 2] = p[2];
      D[v * 3] = dx; D[v * 3 + 1] = dy; D[v * 3 + 2] = dz;
      S[v * 4] = k % 2 ? 1 : -1; S[v * 4 + 1] = w; S[v * 4 + 2] = al;
      Cc[v * 3] = col[0]; Cc[v * 3 + 1] = col[1]; Cc[v * 3 + 2] = col[2];
    }
    n++;
  };
  return {
    mesh: m,
    begin() { n = 0; },
    bolt(a, b, w, col, al, R, depth = 4, jag = 0.16, branch = 1) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      let pts = [a, b], amp = len * jag;
      for (let d = 0; d < depth; d++, amp *= 0.55) {
        const out = [pts[0]];
        for (let i = 1; i < pts.length; i++) {
          const p = pts[i - 1], q = pts[i];
          out.push([(p[0] + q[0]) / 2 + (R() - 0.5) * 2 * amp, (p[1] + q[1]) / 2 + (R() - 0.5) * 2 * amp, (p[2] + q[2]) / 2 + (R() - 0.5) * 2 * amp], q);
        }
        pts = out;
      }
      for (let i = 1; i < pts.length; i++) segm(pts[i - 1], pts[i], w, col, al);
      for (let k = 0; k < branch; k++) {
        const p = pts[2 + Math.floor(R() * (pts.length - 5))], l = len * (0.2 + R() * 0.2);
        const e = [p[0] + (b[0] - a[0]) * 0.2 + (R() - 0.5) * l * 1.6, p[1] + (b[1] - a[1]) * 0.2 + (R() - 0.5) * l, p[2] + (b[2] - a[2]) * 0.2 + (R() - 0.5) * l * 1.6];
        this.bolt(p, e, w * 0.5, col, al * 0.7, R, 3, 0.2, 0);
      }
    },
    end() {
      g.setDrawRange(0, n * 6); m.visible = n > 0;
      for (const k of ['position', 'aD', 'aS', 'aC']) { const at = g.attributes[k]; at.clearUpdateRanges(); at.addUpdateRange(0, n * 4 * at.itemSize); at.needsUpdate = true; }
    },
  };
}

// ---------------- sprites ----------------
// kind: 0 charged glow, 1 flickering lamp halo, 2 drifting spark, 3 steam, 4 steady glow, 5 burst spark, 6 departing motes
function makeSprites(list, U2) {
  const n = list.length, P = new Float32Array(n * 12), Cc = new Float32Array(n * 12), A = new Float32Array(n * 16), B = new Float32Array(n * 16), I = [];
  list.forEach((s, i) => {
    const c = new THREE.Color(s.col).multiplyScalar(s.k ?? 1);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], k) => { const v = i * 4 + k; P.set(s.p, v * 3); Cc.set([c.r, c.g, c.b], v * 3); A.set([x, y, s.kind, s.size], v * 4); B.set([s.a || 0, s.b || 0, s.seed || 0, 0], v * 4); });
    I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.BufferAttribute(Cc, 3));
  g.setAttribute('aA', new THREE.BufferAttribute(A, 4)); g.setAttribute('aB', new THREE.BufferAttribute(B, 4)); g.setIndex(I);
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uCharge: U2.uCharge, uBurst: U2.uBurst, uGone: U2.uGone, uBoom: U2.uBoom },
    vertexShader: /* glsl */`
      ${FLICKER}
      uniform float uCharge, uBurst, uGone, uBoom;
      attribute vec3 aC; attribute vec4 aA; attribute vec4 aB; varying vec2 vQ; varying vec4 vC; varying vec2 vK;
      void main(){
        float kind = aA.z, size = aA.w, s = aB.z, t = uTime, al = 1.;
        vec3 p = position; vec2 ext = vec2(1.);
        float h1 = fract(s * 91.7), h2 = fract(s * 47.3), h3 = fract(s * 13.1);
        if (kind < .5) { al = uCharge * (.75 + .25 * hdHash(vec2(floor(t * 11.), s * 50.))) + uBurst * .6; size *= 1. + uBurst * .3; p += normalize(cameraPosition - p) * min(size * .4, 1.5); }
        else if (kind < 1.5) { al = plFlick(s) * mix(.55, 1., uCharge) + uBurst; p += normalize(cameraPosition - p) * .4; }
        else if (kind < 2.5) {
          float k = fract(t * (.12 + h1 * .16) + s), an = h2 * 6.283 + t * (.3 + h3 * .5);
          float r = aB.x * (.25 + .75 * h3);
          p += vec3(cos(an) * r + sin(t * 1.3 + s * 40.) * .3, k * aB.y, sin(an) * r + cos(t * 1.1 + s * 30.) * .3);
          p.xz += uWind.xy * k * 1.2;
          al = sin(k * 3.1416) * (.45 + .55 * step(.3, hdHash(vec2(floor(t * 10.), s * 70.))));
          al *= max(step(h1, .12 + .88 * uCharge), uBurst) * mix(.5, 1., uCharge);
          ext = vec2(.7, 1.5);
        }
        else if (kind < 3.5) { float k = fract(t * .22 + s); p += vec3(uWind.x * k * k * 2.5 + sin(s * 30. + k * 4.) * .3, k * 3.5, uWind.y * k * k * 2.5); size *= .4 + k * 1.6; al = smoothstep(0., .15, k) * (1. - k) * .5; }
        else if (kind < 4.5) { al = .9 + .1 * sin(t * 3. + s * 20.); p += normalize(cameraPosition - p) * .3; }
        else if (kind < 5.5) {
          float k = clamp(uBoom * (.7 + h1 * .6), 0., 1.), an = h2 * 6.283, e = 1. - (1. - k) * (1. - k);
          p += vec3(cos(an) * (4. + h3 * 12.) * e, (h1 * 9. - 1.) * e - k * k * 3., sin(an) * (4. + h3 * 12.) * e);
          al = uBoom > 0. && uBoom < 1. ? 1. - k : 0.; size *= 1. - k * .6;
        }
        else {
          float k = clamp(uGone * 1.3 - h1 * .3, 0., 1.), an = h2 * 6.283 + k * 3.;
          float r = (1. + h3 * 5.) * (1. - k * .7);
          p += vec3(cos(an) * r, k * k * 22. + h3 * 2., sin(an) * r);
          al = uGone > 0. && uGone < 1. ? sin(k * 3.1416) : 0.; ext = vec2(.6, 2.2);
        }
        vec4 mv = viewMatrix * vec4(p, 1.);
        if (kind > 1.5 && kind != 3.) size = max(size, -mv.z * .0025);
        mv.xy += aA.xy * size * ext * step(.002, al);
        vQ = aA.xy; vC = vec4(aC, al); vK = vec2(kind, s);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec4 vC; varying vec2 vK;
      void main(){
        float r = length(vQ); if (r > 1.) discard;
        if (vK.x > 2.5 && vK.x < 3.5) {
          float n = texture2D(uNoise, vQ * .3 + vK.y * 7.).r;
          float a = smoothstep(1., .1, r + (n - .5) * .6) * vC.a;
          vec3 c = vC.rgb * (uAmbSky + uSunCol * .6);
          gl_FragColor = vec4(c * a, a * .8); return;
        }
        float a = 1. - r;
        a = (vK.x > 1.5 && vK.x != 4.) ? a * a * 1.5 + (1. - smoothstep(0., .35, r)) * 2. : a * a * a;
        gl_FragColor = vec4(vC.rgb * a * vC.a * (1. - uDim), 0.);
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 9; m.userData.noReflect = true;
  return m;
}

/** Expanding ring on the ground and a column of light, for the flourishes. */
function makeShock(center) {
  const g = new THREE.Group(); g.position.set(...center);
  const u = { uA: { value: 0 }, uR: { value: 0 }, uCol: { value: new THREE.Color(1, 0.8, 0.3) }, uB: { value: 0 } };
  const ringM = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), shader({
    ...ADD, uniforms: u,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uA, uR; uniform vec3 uCol; varying vec2 vP;
      void main(){ float r = length(vP), an = atan(vP.y, vP.x); float n = texture2D(uNoise, vec2(an * 1.5, uTime * .5)).r;
        float d = r - uR + (n - .5) * 2.5; float a = exp(-abs(d) * 1.6) + exp(-max(-d, 0.) * .25) * step(d, 0.) * .25;
        gl_FragColor = vec4(uCol * a * uA * 1.6 * (1. - smoothstep(24., 30., r)), 1.); }`,
  }));
  ringM.position.y = 0.45;
  const colM = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 60, 24, 1, true).translate(0, 30, 0), shader({
    ...ADD, uniforms: u, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU; varying float vF; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vF = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uB; uniform vec3 uCol; varying vec2 vU; varying float vF;
      void main(){ float n = texture2D(uNoise, vec2(vU.x * 3., vU.y * 2. - uTime * 2.)).r; float a = pow(clamp(vF, 0., 1.), 2.) * (.4 + n) * (1. - smoothstep(.3, 1., vU.y)); gl_FragColor = vec4(uCol * a * uB, 1.); }`,
  }));
  for (const m of [ringM, colM]) { m.renderOrder = 8; m.frustumCulled = false; g.add(m); }
  g.userData.noReflect = true; g.visible = false;
  return { g, u };
}

const lin = (c) => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };

export function makeFx(P, U2, here) {
  const R = rng(77), group = new THREE.Group(); group.name = 'plant-vfx';
  U2.uGone = { value: 0 }; U2.uBoom = { value: 0 };
  const [dx, dz, dr] = P.dais, dy = P.floor(dx, dz) + P.daisH, [zx, zz] = P.zapdos;
  const heart = [zx, dy + 2.6, zz];

  const list = [];
  for (const g of P.glows) list.push({ kind: g.steady ? 4 : 0, p: g.p, col: g.col, size: g.size, k: g.k, seed: R() });
  for (const l of P.lamps) list.push({ kind: 1, p: l.p, col: l.col, size: l.size, k: 0.55, seed: l.ph });
  for (const s of P.sparks) for (let i = 0, n = Math.ceil(s.n * Q); i < n; i++) list.push({ kind: 2, p: s.p, col: s.col ?? (i % 4 ? C.volt : 0xfff0b0), size: 0.05 + R() * 0.06, k: 2.2, a: s.r, b: s.rise ?? 2.5, seed: R() });
  // loose sparks wandering over the whole yard
  const [x0, z0, x1, z1] = P.yard;
  for (let i = 0, n = Math.ceil(70 * Q); i < n; i++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); list.push({ kind: 2, p: [x, P.floor(x, z) + 0.2, z], col: i % 3 ? C.volt : C.arc, size: 0.05, k: 2, a: 2.5, b: 3.5, seed: R() }); }
  for (const p of P.steam) for (let i = 0, n = Math.ceil(8 * Q); i < n; i++) list.push({ kind: 3, p, col: 0xffffff, size: 0.8, seed: i / n + R() * 0.05 });
  for (let i = 0, n = Math.ceil(120 * Q); i < n; i++) list.push({ kind: 5, p: heart, col: i % 3 ? C.volt : 0xfff4c0, size: 0.12 + R() * 0.12, k: 2.5, seed: R() });
  for (let i = 0, n = Math.ceil(90 * Q); i < n; i++) list.push({ kind: 6, p: [zx, dy, zz], col: i % 3 ? 0xffd860 : 0xa8d0ff, size: 0.1 + R() * 0.08, k: 2.2, seed: R() });
  const sprites = makeSprites(list, U2); group.add(sprites);

  const arcs = makeArcs(); group.add(arcs.mesh);
  const A = P.arcs.map((a) => ({ ...a, c: lin(a.col), on: 0, seed: 0 }));
  const shock = makeShock([dx, dy, dz]); group.add(shock.g);
  const light = new THREE.PointLight(0xffc860, 0, 26, 1.5); light.position.set(dx, dy + 5, dz + 1); group.add(light);

  const volt = lin(C.volt), pale = lin(0xfff0b0), blue = lin(C.arc);
  let charge = here() ? 1 : 0, burst = 0, gone = 0, hold = 0, tick = 0, strikes = [];
  const BOOM = 2.2, GONE = 3;

  const strike = () => {
    strikes = [];
    for (let i = 0; i < 4; i++) { const a = R() * 6.283, r = i ? 2 + R() * dr : 0; strikes.push([[zx + Math.cos(a) * (r + 6), dy + 55, zz + Math.sin(a) * (r + 6) - 6], i ? [dx + Math.cos(a) * r, dy, dz + Math.sin(a) * r] : heart, i ? 0.16 : 0.28]); }
    for (const m of P.masts) strikes.push([m.top, heart, 0.11]);
    for (let i = 0; i < 5; i++) { const a = R() * 6.283, r = dr * (0.6 + R() * 0.8); strikes.push([heart, [dx + Math.cos(a) * r, dy, dz + Math.sin(a) * r], 0.08]); }
  };

  const api = {
    object: group,
    sync() { charge = here() ? 1 : 0; burst = gone = hold = 0; strikes = []; U2.uCharge.value = charge; U2.uBurst.value = U2.uGone.value = U2.uBoom.value = 0; },
    event(name) {
      if (name === 'zapdos') {
        burst = BOOM; gone = hold = 0; strike(); tick = 0;
        POST.flashColor.setRGB(1, 0.92, 0.6); POST.flash = Math.max(POST.flash, 0.55);
      } else if (name === 'zapdos_gone') {
        // The flag may land a moment after the event; stay calm meanwhile.
        gone = GONE; burst = 0; hold = 8; strikes = [];
      }
    },
    update(dt, t, cam) {
      dt = Math.min(dt || 0, 0.1);
      const live = here();
      if (!live) hold = 0; else hold = Math.max(0, hold - dt);
      const want = live && hold <= 0 ? 1 : 0;
      charge = damp(charge, want, want ? 2 : 1.2, dt);
      if (Math.abs(charge - want) < 0.002) charge = want;
      burst = Math.max(0, burst - dt); gone = Math.max(0, gone - dt);
      const b = burst / BOOM, gk = gone > 0 ? 1 - gone / GONE : 0;
      U2.uCharge.value = charge;
      U2.uBurst.value = b > 0 ? Math.min(1, b * 1.6) * (0.7 + 0.3 * Math.sin(burst * 40)) : 0;
      U2.uBoom.value = burst > 0 ? Math.max(0.001, 1 - b) : 0;
      U2.uGone.value = gone > 0 ? Math.max(0.001, gk) : 0;

      const dist = cam ? Math.hypot(cam.position.x - dx, cam.position.z - dz) : 0;
      light.intensity = dist > 120 ? 0 : charge * (14 + 10 * Math.random()) + U2.uBurst.value * 70 + (gone > 0 ? (1 - gk) * 30 : 0);
      light.distance = 26 + U2.uBurst.value * 20;

      shock.g.visible = burst > 0 || gone > 0;
      if (burst > 0) { const k = 1 - b; shock.u.uCol.value.setRGB(1, 0.8, 0.3); shock.u.uR.value = 2 + 26 * (1 - (1 - Math.min(1, k * 1.8)) ** 2); shock.u.uA.value = Math.max(0, 0.7 - k * 1.1); shock.u.uB.value = b * 0.6; }
      else if (gone > 0) { shock.u.uCol.value.setRGB(0.9, 0.8, 0.5); shock.u.uR.value = 12 * (1 - gk); shock.u.uA.value = Math.sin(gk * Math.PI) * 0.5; shock.u.uB.value = Math.sin(Math.min(1, gk * 1.2) * Math.PI) * 0.7; }

      sprites.visible = dist < 320;
      if (dist > 260) { arcs.mesh.visible = false; return; }
      tick -= dt;
      if (tick > 0) return;
      tick = 0.07;
      arcs.begin();
      const near = dist < 110;
      for (const a of A) {
        if (!near && !a.far) continue;
        if (P.arcRange && cam && Math.hypot(cam.position.x - a.a[0], cam.position.z - a.a[2]) > P.arcRange) continue;
        // Calm: only the odd faint flicker survives.
        const rate = a.rate * (0.03 + 0.97 * charge) + U2.uBurst.value * 0.5;
        if (a.on > 0) a.on -= 0.07; else if (R() < rate * 0.22) a.on = 0.1 + R() * 0.35;
        if (a.on > 0) arcs.bolt(a.a, a.b, a.w * (0.6 + 0.4 * charge), a.c, (0.35 + 0.65 * Math.max(charge, b)) * (0.6 + R() * 0.4), R, a.far ? 5 : 4, 0.13, a.far ? 2 : 1);
      }
      if (burst > 0) {
        if (R() < 0.3) strike();
        for (const [p, q, w] of strikes) if (R() < 0.4 + b) arcs.bolt(p, q, w, R() < 0.7 ? volt : R() < 0.5 ? pale : blue, Math.min(0.85, b * 1.6), R, 5, 0.1, 1);
      } else if (gone > 0 && gk < 0.4) {
        for (const m of P.masts) if (R() < 0.5) arcs.bolt(m.tip, [zx, dy + 3 + gk * 20, zz], 0.06, pale, 1 - gk * 2.5, R, 4, 0.15, 0);
      }
      arcs.end();
    },
  };
  api.sync();
  return api;
}
