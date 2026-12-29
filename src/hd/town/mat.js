import * as THREE from 'three';
import { toon, shader, U } from '../shared.js';
import { surfaceArray } from './tex.js';

const WIND = /* glsl */`
if (aS.y > 0.) {
  vec3 wp = (modelMatrix * vec4(transformed, 1.)).xyz;
  float g = hdGust(wp.xz);
  float ph = aS.w * 6.283 + wp.x * .7 + wp.z * .5;
  float fl = sin(uTime * 3.1 + ph) * .5 + sin(uTime * 5.3 + ph * 1.7 + wp.y * 3.) * .25;
  float amp = aS.y * (.35 + g * .9);
  vec2 d = uWind.xy;
  vec3 off = vec3(d.x, 0., d.y) * amp * (.55 + fl * .6 + g * .5);
  off.xz += vec2(-d.y, d.x) * amp * .35 * sin(uTime * 4.1 + ph + wp.y * 4.);
  off.y = amp * (.18 + .15 * fl);
  transformed += (vec4(off, 0.) * modelMatrix).xyz;
}`;

let main, cloth, depth;

function make(key, extra) {
  return toon({
    vertexColors: true, key, soft: 0.16, ramp: 0.02, amb: 1.12, rim: 0.12,
    uniforms: { uSurf: { value: surfaceArray() } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;',
    vert: `vS = aS; vT = uv;\n${WIND}`,
    fhead: 'uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT;',
    frag: /* glsl */`
      vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
      float macro = texture2D(uNoise, vHdW.xz * .045 + vHdW.y * .03).r;
      diffuseColor.rgb *= tx * (.93 + macro * .14);
    `,
    outc: /* glsl */`
      float fx = floor(vS.z + .5);
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      if (fx == 1.) {
        vec3 H = normalize(Vw + uSunDir);
        float s = pow(max(dot(Nw, H), 0.), 36.);
        float fr = 1. - max(dot(Nw, Vw), 0.);
        outgoingLight += (diffuseColor.rgb * .7 + .3) * smoothstep(.3, .6, s) * .55 * hdShadow + diffuseColor.rgb * fr * fr * .35;
      } else if (fx == 2. || fx == 6.) {
        // painted window glass: sky gradient, diagonal glints, warm interior when lit
        vec2 q = vT;
        float fr = 1. - max(dot(Nw, Vw), 0.);
        vec3 sky = mix(vec3(.07, .13, .26), vec3(.30, .52, .78), smoothstep(-.1, 1.1, q.y));
        sky = mix(sky, uSkyHorizon * .8, fr * .5);
        float dgl = q.x * .8 + q.y + (Vw.x + Vw.z) * .25 + floor(vHdW.x * .2 + vHdW.z * .2) * .37;
        float gl = smoothstep(.0, .03, fract(dgl * .9) - .5) * (1. - smoothstep(.62, .65, fract(dgl * .9))) + smoothstep(.70, .72, fract(dgl * .9)) * (1. - smoothstep(.75, .77, fract(dgl * .9)));
        vec3 gcol = sky * (.75 + .4 * hdLit) + gl * vec3(.10, .13, .16) * smoothstep(.1, .6, q.y);
        if (fx == 6.) {
          vec2 c = (q - vec2(.5, .42)) * vec2(1.3, 1.1);
          float w = 1. - smoothstep(.05, .75, length(c));
          vec3 warm = mix(vec3(.55, .26, .10), vec3(1.75, 1.15, .5), w);
          gcol = mix(warm, gcol, .12 + fr * .3) + gl * .12;
        }
        outgoingLight = gcol * mix(vec3(1.), diffuseColor.rgb, .35);
      } else if (fx == 3.) {
        float c = max(dot(Nw, Vw), 0.);
        outgoingLight = diffuseColor.rgb * (1.5 + 1.6 * c * c) * (.95 + .05 * sin(uTime * 7. + vHdW.x * 3.));
      } else if (fx == 5.) {
        outgoingLight += diffuseColor.rgb * uSunCol * .12 * hdShadow * max(dot(Vw, -uSunDir) * .5 + .5, 0.);
      }
    `,
    ...extra,
  });
}

export function townMat() { return (main ||= make('town-main', {})); }
export function clothMat() { return (cloth ||= make('town-cloth', { side: THREE.DoubleSide, trans: 0.7, soft: 0.3, amb: 1.2 })); }
export function windDepth() {
  if (depth) return depth;
  depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.customProgramCacheKey = () => 'town-depth';
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL_WIND}\nattribute vec4 aS;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${WIND}`);
  };
  return depth;
}
const GLSL_WIND = `uniform float uTime; uniform sampler2D uNoise; uniform vec3 uWind;
float hdGust(vec2 xz){ vec2 d = uWind.xy; float a = textureLod(uNoise, (xz - d*uTime*7.)/90., 0.).r; float b = textureLod(uNoise, (xz - d*uTime*11.)/31., 0.).g; return clamp(smoothstep(.35,.85,a*.75+b*.35)*uWind.z, 0., 1.5); }`;

export function signMat(map) {
  return toon({ map, key: 'town-sign', soft: 0.2, amb: 1.25, outc: 'outgoingLight = max(outgoingLight, diffuseColor.rgb * .62);' });
}

export function mesh(kit, mat = townMat(), { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(kit.geometry(), mat); m.castShadow = cast; m.receiveShadow = receive;
  if (mat === cloth) m.customDepthMaterial = windDepth();
  return m;
}

// ---------- chimney smoke ----------
export function makeSmoke(sources, per = 9) {
  const n = sources.length * per, pos = new Float32Array(n * 12), dat = new Float32Array(n * 16), idx = [];
  sources.forEach((s, j) => {
    for (let i = 0; i < per; i++) {
      const q = j * per + i;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], k) => { pos.set([s.x, s.y, s.z], (q * 4 + k) * 3); dat.set([a, b, i / per, j * 1.37 + i * 0.618], (q * 4 + k) * 4); });
      idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.BufferAttribute(dat, 4)); g.setIndex(idx);
  const m = shader({
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec4 aD; varying vec2 vQ; varying float vK; varying float vSeed; varying vec3 vW; varying vec2 vL;
      void main(){
        float k = fract(uTime * .11 + aD.z + floor(aD.w) * .21);
        vec3 c = position;
        c.y += k * 6.5 + .1;
        c.xz += uWind.xy * k * k * 6.5;
        c.x += sin(k * 7. + aD.w * 5.) * .35 * k; c.z += cos(k * 6. + aD.w * 3.) * .35 * k;
        float r = mix(.28, 1.7, pow(k, .8));
        float a = aD.w * 6. + k * 1.5; mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
        vec4 mv = viewMatrix * vec4(c, 1.); mv.xy += aD.xy * r;
        vQ = R * aD.xy; vK = k; vSeed = aD.w; vW = c;
        vec3 sv = (viewMatrix * vec4(uSunDir, 0.)).xyz;
        vL = vec2(dot(aD.xy, normalize(sv.xy + 1e-4)), 0.);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying float vK; varying float vSeed; varying vec3 vW; varying vec2 vL;
      void main(){
        float r = length(vQ);
        float n = texture2D(uNoise, vQ * .22 + vSeed).r;
        float n2 = texture2D(uNoise, vQ * .5 + vSeed * 1.7 + uTime * .01).g;
        float d = r + (n - .5) * .7 + (n2 - .5) * .25;
        float a = smoothstep(1., .35, d) * smoothstep(1., .8, r);
        a *= smoothstep(0., .08, vK) * (1. - smoothstep(.4, 1., vK)) * .75;
        float l = smoothstep(-.7, .7, vL.x + (n - .5));
        vec3 c = mix(vec3(.62, .66, .82), vec3(1.18, 1.1, 1.0), l);
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), a);
      }`,
  });
  const s = new THREE.Mesh(g, m); s.frustumCulled = false; s.renderOrder = 5; return s;
}
