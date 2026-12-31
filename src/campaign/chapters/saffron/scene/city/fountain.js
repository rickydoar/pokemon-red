import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { shader } from '../../../../../hd/shared.js';
import { curve } from '../../../../../hd/town/kit.js';
import { disc, hring } from '../../../../../hd/world/civic/common.js';
import { FOUNTAIN } from '../../layout/city.js';
import { uFree } from './facade.js';
import { C, FX, CFX, TAU, LO, seg, count, mul } from './util.js';

// The Sunburst Fountain at the heart of the plaza: three marble tiers, gilded spouts and a
// turning golden sun, with jets that dance once the city is free.

const MARBLE = 0xf4ead8, TEAL = 0x2f8a88;

export function buildFountain(X) {
  const { x: fx, z: fz, r: R } = FOUNTAIN, L = X.base, K = L.K;
  X.circ(fx, fz, R);
  X.circ(fx, fz, 1.6, 7);
  X.take(fx, fz, R + 2);
  const n = seg(48, 24), m = seg(28, 16);

  L.at(fx, fz, 0, () => {
    // basin
    K.mat(C.stone, 'stone'); K.lathe(0, -0.05, 0, [[R + 0.1, 0, 0.7], [R + 0.1, 0.14], [R, 0.2], [R - 0.3, 0.2]], n);
    K.mat(MARBLE, 'stone'); K.lathe(0, 0.1, 0, [[R - 0.15, 0, 0.75], [R - 0.2, 0.15], [R - 0.25, 0.5], [R - 0.05, 0.62], [R - 0.02, 0.78, 1.08], [R - 0.12, 0.85, 1.1], [R - 0.55, 0.85], [R - 0.6, 0.75], [R - 0.6, 0.3, 0.6]], n);
    K.mat(TEAL, 'plain', CFX.enamel); K.lathe(0, 0.32, 0, [[R - 0.2, 0], [R - 0.215, 0.24]], n);
    K.mat(C.gilt, 'plain', FX.gloss);
    K.lathe(0, 0.28, 0, [[R - 0.19, 0], [R - 0.17, 0.03], [R - 0.19, 0.06]], n);
    K.lathe(0, 0.55, 0, [[R - 0.22, 0], [R - 0.19, 0.03], [R - 0.22, 0.06]], n);
    K.lathe(0, 0.955, 0, [[R - 0.28, 0], [R - 0.38, 0]], n);

    // eight piers with gilded urns
    for (let i = 0; i < 8; i++) {
      K.push(0, 0, 0, (i / 8) * TAU + TAU / 16); K.push(0, 0, -0.15);
      K.mat(MARBLE, 'stone'); K.box(0, 0.55, R - 0.3, 0.8, 1.1, 0.75, { b: 0.05, ao: 0.2 });
      K.box(0, 1.14, R - 0.3, 0.95, 0.12, 0.9, { b: 0.03 });
      K.mat(C.gilt, 'plain', FX.gloss); disc(K, 0, 0.62, R + 0.07, 0.24, 0.05, 12);
      K.mat(TEAL, 'plain', CFX.enamel); disc(K, 0, 0.62, R + 0.11, 0.15, 0.04, 10);
      K.mat(C.gilt, 'plain', FX.gloss);
      K.lathe(0, 1.2, R - 0.3, [[0.22, 0], [0.22, 0.06], [0.1, 0.14], [0.12, 0.24], [0.3, 0.45], [0.26, 0.62], [0.12, 0.7], [0.08, 0.8], [0.14, 0.9], [0, 1.15]], seg(12, 8));
      K.pop(); K.pop();
    }

    // central column and tiers
    const tier = (y, r, d) => {
      K.mat(MARBLE, 'stone');
      K.lathe(0, y - d, 0, [[r * 0.25, 0, 0.6], [r * 0.45, d * 0.2, 0.7], [r * 0.75, d * 0.5, 0.85], [r * 0.95, d * 0.8], [r, d * 0.9], [r * 1.02, d, 1.1], [r * 0.94, d], [r * 0.9, d * 0.7, 0.7], [0, d * 0.7, 0.6]], m);
      K.mat(C.gilt, 'plain', FX.gloss); K.lathe(0, y - d * 0.16, 0, [[r * 0.975, 0], [r * 1.035, d * 0.07], [r * 1.02, d * 0.13]], m);
      K.mat(TEAL, 'plain', CFX.enamel); K.lathe(0, y - d * 0.5, 0, [[r * 0.76, 0], [r * 0.87, d * 0.16]], m);
      if (!LO) { K.mat(C.gilt, 'plain', FX.gloss); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.ball(Math.cos(a) * r * 1.02, y - d * 0.1, Math.sin(a) * r * 1.02, 0.09 * r * 0.5 + 0.04, 0.09 * r * 0.5 + 0.04, 0.09 * r * 0.5 + 0.04, 6, 4); } }
    };
    K.mat(MARBLE, 'stone');
    K.lathe(0, 0.4, 0, [[1.5, 0, 0.7], [1.5, 0.6], [1.3, 0.75], [1.0, 0.85], [0.75, 1.3], [0.7, 1.8], [0.85, 2.1]], m);
    K.mat(C.gilt, 'plain', FX.gloss); K.lathe(0, 1.0, 0, [[1.52, 0], [1.52, 0.1], [1.4, 0.14]], m);
    // gilded scrolls bracing the column
    for (let i = 0; i < 6; i++) {
      K.push(0, 0, 0, (i / 6) * TAU);
      K.mat(C.gilt, 'plain', FX.gloss);
      K.tube(curve([[0, 1.1, 1.35], [0, 1.5, 1.4], [0, 1.8, 1.0], [0, 2.3, 1.1], [0, 2.65, 1.7]], seg(10, 6)), (t) => 0.13 - t * 0.05, 6);
      K.ball(0, 1.5, 1.45, 0.18, 0.18, 0.18, 8, 6);
      K.pop();
    }
    tier(3.1, 2.7, 0.9);
    K.mat(MARBLE, 'stone'); K.lathe(0, 2.9, 0, [[0.7, 0, 0.7], [0.6, 0.3], [0.38, 0.6], [0.5, 0.9], [0.36, 1.2], [0.4, 1.6]], 16);
    tier(5.0, 1.6, 0.65);
    K.mat(MARBLE, 'stone'); K.lathe(0, 4.8, 0, [[0.45, 0, 0.7], [0.3, 0.4], [0.24, 0.9], [0.3, 1.2]], 12);
    tier(6.4, 0.85, 0.45);
    K.mat(C.gilt, 'plain', FX.gloss); K.lathe(0, 6.3, 0, [[0.3, 0], [0.2, 0.3], [0.1, 0.6], [0.22, 0.75], [0.1, 0.9], [0.06, 1.3]], 10);
    hring(K, 0, 7.05, 0, 0.3, 0.04, 16, 4);

    // the turning sun
    L.spin(0, 8.5, 0, [0, 1, 0], 0.5, (S) => {
      S.mat(C.gilt, 'plain', FX.gloss);
      S.torus(0, 0, 0, 0.95, 0.08, seg(32, 18), 6);
      S.ball(0, 0, 0, 0.5, 0.5, 0.28, seg(16, 10), 10);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU, len = i % 2 ? 0.45 : 0.8, c = Math.cos(a), s = Math.sin(a);
        S.rod([c * 0.95, s * 0.95, 0], [c * (0.95 + len), s * (0.95 + len), 0], i % 2 ? 0.09 : 0.13, 0, 4);
        if (i % 2 === 0) S.rod([c * 0.45, s * 0.45, 0], [c * 0.95, s * 0.95, 0], 0.04, 0.04, 4, { top: false });
      }
      S.mat(0xffd070, 'plain', CFX.pulse);
      for (const k of [-1, 1]) S.ball(0, 0, k * 0.24, 0.22, 0.22, 0.1, 10, 6);
    });

    // nozzles for the outer jets
    K.mat(C.brass, 'plain', FX.gloss);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.lathe(Math.cos(a) * 4.0, 0.7, Math.sin(a) * 4.0, [[0.16, 0], [0.12, 0.15], [0.06, 0.25], [0, 0.25]], 8); }
    K.mat(mul(TEAL, 0.8)); K.lathe(0, 0.5, 0, [[R - 0.6, 0], [0, 0]], 16);
  });

  const water = fountainWater();
  water.position.set(fx, 0, fz);
  X.root.add(water);
  X.updates.push((dt, t, cam) => { if (cam) water.visible = Math.hypot(cam.position.x - fx, cam.position.z - fz) < 160; });
}

function fountainWater() {
  const P = [], U = [], D = [], E = [], I = [], R = rng(8);
  const v = (x, y, z, u, w, d, e = [0, 0, 0, 0]) => { P.push(x, y, z); U.push(u, w); D.push(...d); E.push(...e); return P.length / 3 - 1; };
  const quad = (a, b, c, d) => I.push(a, b, c, a, c, d);

  const pool = (y, r, h1, h2 = 0) => {
    const s = 48, d = [0, r, h1, h2], c = v(0, y, 0, 0, 0, d);
    for (let i = 0; i <= s; i++) { const a = (i / s) * TAU; v(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a) * r, Math.sin(a) * r, d); if (i) I.push(c, c + i + 1, c + i); }
  };
  // jet: position holds the start; the shader walks the arc so its height can dance
  let jn = 0;
  const jet = (a, r0, y0, r1, y1, lift, w, group) => {
    const s = LO ? 8 : 14, ca = Math.cos(a), sa = Math.sin(a), d = [1, (jn++) * 0.37, lift, group], e = [ca * (r1 - r0), y1 - y0, sa * (r1 - r0), w];
    for (const side of [0, 1]) {
      let prev;
      for (let i = 0; i <= s; i++) {
        const t = i / s, A = v(ca * r0, y0, sa * r0, -1 + side * 4, t, d, e), B = v(ca * r0, y0, sa * r0, 1 + side * 4, t, d, e);
        if (prev) quad(prev[0], prev[1], B, A); prev = [A, B];
      }
    }
  };
  const fall = (r0, y0, r1, y1) => {
    const s = 40, rows = 6; let prev;
    for (let i = 0; i <= rows; i++) {
      const t = i / rows, r = r0 + (r1 - r0) * Math.sqrt(t), y = y0 + (y1 - y0) * t, row = [];
      for (let k = 0; k <= s; k++) { const a = (k / s) * TAU; row.push(v(Math.cos(a) * r, y, Math.sin(a) * r, (k / s) * Math.round(r0 * 6), t, [2, r0, 0, 0])); }
      if (prev) for (let k = 0; k < s; k++) quad(prev[k], prev[k + 1], row[k + 1], row[k]);
      prev = row;
    }
  };
  const drops = (p, vel, spread, life, n, size) => {
    for (let i = 0, m = count(n); i < m; i++) {
      const d = [3, vel[0] + (R() - 0.5) * spread, vel[1] + (R() - 0.5) * spread, vel[2] + (R() - 0.5) * spread], e = [life, R(), size * (0.6 + R() * 0.8), 0];
      const b = P.length / 3;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) v(p[0], p[1], p[2], x, y, d, e);
      quad(b, b + 1, b + 2, b + 3);
    }
  };

  pool(0.78, FOUNTAIN.r - 0.58, 2.95, 3.6);
  pool(3.02, 2.55, 1.8);
  pool(4.94, 1.5, 1.0);
  pool(6.36, 0.8, 0.4);
  fall(2.74, 3.1, 2.95, 0.78);
  fall(1.63, 5.0, 1.8, 3.02);
  fall(0.87, 6.4, 1.0, 4.94);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    jet(a, 4.0, 0.9, 2.0, 3.02, 2.2, 0.07, i / 8);
    jet(a + TAU / 16, 1.5, 1.5, 3.6, 0.78, 1.1, 0.08, 1 + i / 8);
    drops([Math.cos(a + TAU / 16) * 3.6, 0.8, Math.sin(a + TAU / 16) * 3.6], [0, 1.8, 0], 1.3, 0.4, 10, 0.035);
  }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; jet(a, 2.3, 3.0, 1.1, 4.94, 1.5, 0.055, 2 + i / 6); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; jet(a, 0.3, 7.0, 1.3, 4.94, 1.6, 0.05, 3 + i / 6); }
  drops([0, 7.1, 0], [0, 4.5, 0], 2.2, 1.3, 90, 0.04);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; drops([Math.cos(a) * 2.95, 0.8, Math.sin(a) * 2.95], [0, 1.3, 0], 1.2, 0.35, 6, 0.03); }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 4));
  g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 4));
  g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4, 0), 8);

  const mat = shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uFree },
    vertexShader: /* glsl */`
      attribute vec4 aD; attribute vec4 aE; uniform float uFree;
      varying vec2 vU; varying vec4 vD; varying vec3 vW; varying float vA;
      void main(){
        vU = uv; vD = aD; vA = 1.;
        vec3 p = position;
        if (aD.x > .5 && aD.x < 1.5) {
          float t = uv.y, side = step(2., uv.x), s = uv.x - side * 4.;
          vU.x = s;
          float grp = floor(aD.w), ph = fract(aD.w);
          float dance = .75 + .45 * sin(uTime * 1.6 - ph * 12.566 + grp * 1.7);
          float k = mix(.45, dance, uFree);
          float lift = aD.z * k;
          p += aE.xyz * t; p.y += lift * 4. * t * (1. - t);
          vec2 dir = normalize(aE.xz + 1e-4);
          float w = aE.w * (.8 + t * .7) * mix(.7, 1.1, uFree);
          p += side > .5 ? vec3(dir.x * .7, .7, dir.y * .7) * w * s : vec3(-dir.y, 0., dir.x) * w * s;
        } else if (aD.x > 2.5) {
          float k = fract(uTime / aE.x + aE.y), t = k * aE.x;
          p += aD.yzw * t * mix(.6, 1., uFree); p.y -= 4.9 * t * t;
          vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz;
          vec4 mv = viewMatrix * w; mv.xy += uv * aE.z;
          vA = smoothstep(0., .1, k) * (1. - smoothstep(.7, 1., k)) * mix(.4, 1., uFree);
          gl_Position = projectionMatrix * mv; return;
        }
        vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uFree; varying vec2 vU; varying vec4 vD; varying vec3 vW; varying float vA;
      void main(){
        vec3 V = normalize(cameraPosition - vW); vec3 c; float a;
        vec3 light = uAmbSky * 1.1 + uSunCol * .75;
        vec3 white = mix(vec3(.85, .9, .95), vec3(1.15, 1.18, 1.2), uFree);
        if (vD.x < .5) {
          float r = length(vU); vec2 q = vU * .3;
          float n1 = texture2D(uNoise, q + uTime * vec2(.04, .025)).b, n2 = texture2D(uNoise, q * 1.37 - uTime * vec2(.03, -.04)).b;
          float caus = smoothstep(.62, .95, (n1 + n2) * .5 + .1);
          float rip = 0., foam = 0., wob = texture2D(uNoise, vU * .9 + uTime * .15).a - .5;
          for (int i = 0; i < 2; i++) { float h = i == 0 ? vD.z : vD.w; if (h <= 0.) continue; float d = abs(r - h);
            rip += smoothstep(.75, 1., sin(d * 13. - uTime * 6. + wob * 2.)) * exp(-d * 2.4);
            foam = max(foam, 1. - smoothstep(0., .16, d + wob * .18)); }
          vec3 base = mix(vec3(.03, .26, .46), vec3(.10, .56, .60), smoothstep(vD.y * .2, vD.y, r));
          c = base * light + caus * vec3(.2, .3, .26) * light;
          float fr = pow(1. - max(V.y, 0.), 3.);
          c = mix(c, hdSky(reflect(-V, vec3(0, 1, 0))), fr * .5);
          c = mix(c, white, clamp(rip * .22 + foam * .75 + smoothstep(vD.y - .12, vD.y, r) * .25, 0., 1.));
          a = 1.;
        } else if (vD.x < 1.5) {
          float e = 1. - abs(vU.x);
          float n = texture2D(uNoise, vec2(vU.x * .15 + vD.y, vU.y * 1.2 - uTime * 1.8)).r;
          c = mix(vec3(.4, .75, .92), white, smoothstep(.3, .9, e * .5 + n * .7));
          a = smoothstep(0., .6, e) * mix(.92, smoothstep(.3, .6, n), smoothstep(.35, 1., vU.y) * .7);
        } else if (vD.x < 2.5) {
          float col = floor(vU.x * 3.), fx = fract(vU.x * 3.) - .5, h = hdHash(vec2(col, vD.y));
          float wdt = (.2 + .22 * h) * (1. - vU.y * .35);
          float s = 1. - smoothstep(wdt * .4, wdt, abs(fx + (h - .5) * .3));
          float n = texture2D(uNoise, vec2(col * .37, vU.y * .7 - uTime * 1.5)).r;
          c = mix(vec3(.42, .76, .92), white, smoothstep(.4, .7, n));
          a = max(s * step(mix(.45, .15, uFree), h) * (.5 + .45 * smoothstep(.3, .7, n)), .14) * smoothstep(0., .08, vU.y);
        } else {
          c = white * 1.15; a = (1. - smoothstep(.3, 1., length(vU))) * vA * .85;
        }
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), a);
      }`,
  });
  const m = new THREE.Mesh(g, mat); m.renderOrder = 3; m.name = 'saffron-fountain'; m.userData.noReflect = true; m.userData.keep = true;
  return m;
}
