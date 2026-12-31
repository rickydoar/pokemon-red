import * as THREE from 'three';
import { shader } from '../../../../../hd/shared.js';

// A painted dusk sky in place of the daytime dome: violet overhead, a rose band and an amber
// horizon that burns brightest toward the sun, thin streaks of cloud, early stars and a crescent moon.

const glc = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };

export function duskSky(A, o) {
  const sky = A.light?.sky;
  if (!sky?.isMesh || !o) return;
  const moon = new THREE.Vector3(...o.moon).normalize();
  const DUSK = /* glsl */`
    vec3 duskSky(vec3 d){
      float h = max(d.y, 0.);
      float az = dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz + 1e-5)) * .5 + .5;
      float w = az * az;
      vec3 low = mix(mix(${glc(o.rose)}, ${glc(o.amber)}, .55), ${glc(o.amber)}, w);
      float lift = mix(1.5, 2.3, w);
      vec3 c = mix(low, ${glc(o.rose)} * mix(.9, 1., w), smoothstep(.03, .1 * lift, h));
      c = mix(c, ${glc(o.mid)}, smoothstep(.05 * lift, .24 * lift, h));
      c = mix(c, ${glc(o.high)}, smoothstep(.14 * lift, .3 + .25 * lift, h));
      c = mix(c, ${glc(o.top)}, smoothstep(.4, .95, h));
      return c;
    }`;
  sky.material = shader({
    uniforms: { uMoon: { value: moon } }, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: DUSK + /* glsl */`
      uniform vec3 uMoon; varying vec3 vD;
      void main(){
        vec3 d = normalize(vD); float h = max(d.y, 0.);
        vec3 c = duskSky(d);
        vec2 sxz = normalize(uSunDir.xz + 1e-5);
        vec3 sd = normalize(vec3(sxz.x, .07, sxz.y));
        float s = max(dot(d, sd), 0.);
        c += ${glc(o.amber)} * (pow(s, 6.) * .35 + pow(s, 40.) * .5 + pow(s, 400.) * 1.2);
        c += vec3(1., .7, .4) * smoothstep(.9993, .9996, s) * 3.;
        // stars
        if (d.y > .12) {
          vec2 sp = d.xz / (d.y + .4) * 90.; vec2 id = floor(sp); float r = hdHash(id);
          vec2 f = fract(sp) - .5 - (vec2(hdHash(id + 3.1), hdHash(id + 7.7)) - .5) * .6;
          float st = step(.95, r) * smoothstep(.12, 0., length(f)) * (.6 + .4 * sin(uTime * 1.5 + r * 90.));
          c += vec3(.9, .9, 1.2) * st * smoothstep(.25, .55, d.y) * 1.1;
        }
        // crescent moon
        float m = dot(d, uMoon);
        if (m > .8) {
          vec3 mx = normalize(cross(vec3(0., 1., 0.), uMoon)), my = cross(uMoon, mx);
          vec2 q = vec2(dot(d, mx), dot(d, my)) / .036;
          float disc = smoothstep(1., .96, length(q)), cut = smoothstep(.86, .92, length(q - vec2(.42, .25)));
          c += vec3(.35, .3, .6) * pow(m, 60.) * .5;
          c = mix(c, c + vec3(.06, .05, .12), disc * .8);
          c = mix(c, vec3(1.5, 1.4, 1.6), disc * cut);
        }
        // long thin clouds lit from beneath
        if (d.y > 0.) {
          vec2 p = d.xz / (d.y + .12);
          p = mat2(.8, .6, -.6, .8) * p;
          vec2 uv = p * vec2(.05, .16) + vec2(uTime * .0015, 0.);
          float n = texture2D(uNoise, uv).r * .65 + texture2D(uNoise, uv * vec2(2., 3.) + .3).g * .35;
          float cl = smoothstep(.52, .72, n) * smoothstep(.02, .1, d.y) * (1. - smoothstep(.35, .7, d.y));
          float az = dot(normalize(d.xz + 1e-5), sxz) * .5 + .5;
          vec3 lit = mix(${glc(o.rose)} * 1.1, ${glc(o.amber)} * 1.3, az * az);
          vec3 body = mix(lit, ${glc(o.high)} * 1.1, smoothstep(.08, .35, d.y) * .8 + smoothstep(.6, .8, n) * .3);
          c = mix(c, body, cl * .7);
        }
        float hz = 1. - smoothstep(-.02, .05, d.y);
        c = mix(c, uFogCol + uSunCol * pow(max(dot(d, uSunDir), 0.), 6.) * .25, hz * .45);
        gl_FragColor = vec4(hdDim(c), 1.);
      }`,
  });
  const clouds = sky.getObjectByName('clouds');
  if (clouds) clouds.visible = false;

  // settle the distant hills into the same air
  const hz = A.scene.getObjectByName('horizon-layers');
  const tail = 'gl_FragColor = vec4(hdDim(c), cov);';
  if (hz?.material?.fragmentShader?.includes(tail)) {
    hz.material.fragmentShader = hz.material.fragmentShader
      .replace('void main()', DUSK + '\nvoid main()')
      .replace(tail, `float lum = dot(c, vec3(.3, .5, .2));
        vec3 air2 = mix(uFogCol, duskSky(normalize(vec3(d.x, .04, d.z))), .45);
        c = mix(air2 * (.55 + lum * 1.2) * vec3(.85, .8, 1.05), air2, clamp(vL.y * .8 + .15, 0., 1.));
        ${tail}`);
    hz.material.needsUpdate = true;
  }
}
