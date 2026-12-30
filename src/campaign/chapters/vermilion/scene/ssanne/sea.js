import * as THREE from 'three';
import { shader, QUALITY } from '../../../../../hd/shared.js';
import { SEA_Y, hullDist } from './plan.js';

// Stylized open sea around the hull: drifting swells, sun glitter and foam lapping at the plating.

const BOX = [-64, -128, 128, 224]; // x0, z0, w, d of the baked distance field
const RANGE = 32;

function bake(extra) {
  const W = 128, H = 224, data = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = BOX[0] + ((i + 0.5) / W) * BOX[2], z = BOX[1] + ((j + 0.5) / H) * BOX[3];
    const d = hullDist(x, z), e = extra ? extra(x, z) : 99, k = (j * W + i) * 4;
    data[k] = Math.max(0, Math.min(255, (d / RANGE) * 255));
    data[k + 1] = Math.max(0, Math.min(255, (Math.min(d, e) / RANGE) * 255));
    data[k + 3] = 255;
  }
  const t = new THREE.DataTexture(data, W, H); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export function createSea(extra) {
  const geo = new THREE.PlaneGeometry(2400, 2400, 1, 1).rotateX(-Math.PI / 2);
  const mat = shader({
    defines: QUALITY.low ? { LOWQ: 1 } : {},
    uniforms: { uD: { value: bake(extra) }, uBox: { value: new THREE.Vector4(...BOX) } },
    vertexShader: `varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uD; uniform vec4 uBox; varying vec3 vW;
      float N(vec2 p){ return texture2D(uNoise, p).r; }
      void main(){
        vec2 p = vW.xz; float t = uTime;
        vec2 uv = (p - uBox.xy) / uBox.zw;
        vec2 dd = texture2D(uD, clamp(uv, .002, .998)).rg * ${RANGE}.;
        float inside = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
        dd = mix(vec2(${RANGE}.), dd, inside);
        float d = dd.x, de = dd.y;
        vec3 V = normalize(cameraPosition - vW);

        // broad swells
        vec2 q = p + vec2(t * .5, t * .9);
        float s1 = N(q * .018), s2 = texture2D(uNoise, (p - vec2(t * .7, -t * .3)) * .045).g;
        float swell = sin(p.y * .55 + p.x * .22 + s1 * 7. - t * 1.3) * .5 + .5;
        vec3 deep = vec3(.012, .13, .42), mid = vec3(.02, .27, .62), lite = vec3(.06, .48, .78);
        vec3 c = mix(deep, mid, smoothstep(.25, .75, s1 * .7 + s2 * .4));
        c = mix(c, lite, smoothstep(.55, 1., swell) * .28 * smoothstep(.3, .6, s2));
        // lighter water hugging the hull
        c = mix(c, vec3(.05, .55, .72), (1. - smoothstep(0., 14., de)) * .55);

        // stylized wave crests
        vec2 w1 = vec2(p.x * .05 + t * .012, p.y * .11 + t * .02) + (s1 - .5) * .25;
        float a = texture2D(uNoise, w1).b;
        float b = texture2D(uNoise, vec2(p.x * .07 - t * .015, p.y * .13 - t * .01) + .37).b;
        float web = smoothstep(.07, .0, abs(a - b));
        float crest = smoothstep(.9, .97, swell) * smoothstep(.55, .7, texture2D(uNoise, vec2(p.x * .03 + t * .01, p.y * .12)).g);
        c += vec3(.35, .6, .7) * web * .13;
        c = mix(c, vec3(.8, .92, 1.), crest * .4);

        // sky reflection and glitter
        float fr = pow(1. - max(V.y, 0.), 4.);
        vec3 n = normalize(vec3((s2 - .5) * .5 + (a - .5) * .25, 1., (swell - .5) * .35 + (b - .5) * .25));
        c = mix(c, hdSky(reflect(-V, n)), clamp(fr * .8 + .04, 0., .85));
#ifndef LOWQ
        vec3 R = reflect(-V, n);
        float sp = pow(max(dot(R, uSunDir), 0.), 24.);
        float gl = texture2D(uNoise, p * vec2(.35, .6) + vec2(t * .04, -t * .03)).a * texture2D(uNoise, p * vec2(.3, .5) - vec2(t * .03, t * .02)).a;
        c += uSunCol * (sp * .2 + smoothstep(.62, .7, gl) * (.7 + sp * 3.));
#endif
        // shadow the hull throws to the east
        vec2 su = (p + uSunDir.xz / uSunDir.y * ${(-SEA_Y).toFixed(1)} - uBox.xy) / uBox.zw;
        float sd = texture2D(uD, clamp(su, .002, .998)).r * ${RANGE}.;
        c *= mix(1., mix(.62, 1., smoothstep(0., 1.2, sd)), inside);

        // foam along the plating
        float fn = texture2D(uNoise, p * .09 + vec2(t * .015, t * .02)).r;
        float fn2 = texture2D(uNoise, p * .3 - vec2(t * .02, t * .01)).g;
        float lap = 1.3 + .35 * sin(t * 1.4 + p.y * .3 + p.x * .2);
        float foam = 1. - smoothstep(lap - .15, lap + .15, de + (fn - .5) * 1.6 + (fn2 - .5) * .6);
        float ring = fract(de * .3 - t * .2 + fn * .5);
        foam = max(foam, smoothstep(.8, .9, ring) * (1. - smoothstep(.9, 1., ring)) * (1. - smoothstep(2., 7., de)) * smoothstep(.4, .6, fn2) * .7);
        c = mix(c, vec3(1.05, 1.1, 1.15), foam * .9);

        c *= hdCloud(p);
        float dist = length(vW - cameraPosition);
        c = mix(c, uFogCol, smoothstep(120., 700., dist) * .8);
        gl_FragColor = vec4(hdDim(c), 1.);
      }`,
  });
  const m = new THREE.Mesh(geo, mat); m.position.set(0, SEA_Y, -15); m.renderOrder = 1; m.frustumCulled = false;
  return m;
}
