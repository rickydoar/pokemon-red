import * as THREE from 'three';
import { toon, U, GLSL } from '../../shared.js';
import { rng } from '../../../core.js';

// All banners, pennants and streamers of the arena in one animated mesh.
// aC: x = freedom 0..1, y = phase, z = kind (0 hanging banner, 1 flying flag, 2 pennant), w = amplitude
// aD: xyz = cloth normal, w = emblem style

const WAVE = /* glsl */`
attribute vec4 aC; attribute vec4 aD;
vec3 clothOffset(vec3 p, out float fold){
  float f = aC.x, ph = aC.y * 6.283, g = hdGust(p.xz);
  vec3 N = aD.xyz; vec3 T = normalize(vec3(N.z, 0., -N.x) + 1e-4);
  float amp = aC.w * (.55 + g * .8);
  float w1 = sin(f * 7. - uTime * 4.2 + ph), w2 = sin(f * 12. - uTime * 6.7 + ph * 2.3 + uv.x * 3.);
  fold = w1 * .7 + w2 * .3;
  vec3 wind = vec3(uWind.x, 0., uWind.y);
  if (aC.z < .5) {
    float k = f * f * .6 + f * .4;
    vec3 o = N * (fold * .45 + .35 + g * .6) * amp * k;
    o += wind * amp * .5 * k * (.4 + g);
    o += T * sin(uTime * 1.7 + ph) * amp * .25 * k;
    o.y = amp * .12 * k * (.5 + g);
    return o;
  }
  vec3 o = N * fold * amp * f;
  o.y = (sin(f * 5. - uTime * 3.3 + ph) * .25 - (1. - min(g, 1.)) * .5) * amp * f;
  return o;
}`;

let mat, depth;
function materials() {
  if (mat) return;
  mat = toon({
    vertexColors: true, key: 'riverarena-cloth', side: THREE.DoubleSide, soft: 0.3, trans: 0.8, amb: 1.2,
    vhead: WAVE + 'varying vec2 vUv2; varying vec4 vK;',
    vert: 'float fold; transformed += clothOffset(transformed, fold); vUv2 = uv; vK = vec4(aC.z, aD.w, fold * aC.x, 0.);',
    fhead: /* glsl */`varying vec2 vUv2; varying vec4 vK;
      float ln(float d, float w){ float aa = fwidth(d) + .002; return 1. - smoothstep(w - aa, w + aa, abs(d)); }
      float fill(float d){ float aa = fwidth(d) + .002; return 1. - smoothstep(-aa, aa, d); }`,
    frag: /* glsl */`
      {
        vec2 q = vUv2; vec3 gold = vec3(.95, .58, .12), cream = vec3(.95, .86, .68);
        float kind = floor(vK.x + .5), st = floor(vK.y + .5);
        vec3 c = diffuseColor.rgb; float g = 0.;
        if (kind < .5) {
          // uv: x -0.5..0.5 across, y down from the top in widths
          float x = abs(q.x), y = q.y;
          g = max(ln(x - .42, .018), ln(y - .12, .025));
          g = max(g, ln(y - .2, .01));
          vec2 e = vec2(q.x, y - .72); float r = length(e), a = atan(e.y, e.x + 1e-5);
          g = max(g, ln(r - .3, .022));
          if (st < .5) { // nugget: faceted gem
            float d = abs(e.x) * 1.1 + abs(e.y) * .9 - .2;
            float d2 = max(abs(e.x), abs(e.y)) - .13;
            g = max(g, fill(min(d, d2)) * (1. - ln(e.x + e.y * .4, .012)));
          } else if (st < 1.5) { // blossom
            float k = abs(fract(a / 6.28318 * 5.) - .5) * 2.;
            c = mix(c, cream, fill(r - mix(.24, .1, k)) * (1. - fill(r - .05)));
            g = max(g, fill(r - .05));
          } else { // sun over waves
            g = max(g, fill(max(r - .17, e.y - .04)));
            g = max(g, ln(e.y - .1 - sin(e.x * 30.) * .02, .015) * step(r, .25));
            g = max(g, ln(e.y - .17 - sin(e.x * 30. + 2.) * .02, .015) * step(r, .25));
          }
          // chevrons lower down
          float ch = y - 1.25 + x * .6;
          g = max(g, max(ln(ch, .03), ln(ch - .14, .015)) * step(x, .34));
          c *= mix(1.05, .85, smoothstep(0., 2.5, y));
        } else if (kind < 1.5) {
          g = max(ln(abs(q.y) - .36, .04), fill(abs(q.x - .35) + abs(q.y) - .22));
        } else {
          g = ln(q.y - .12, .05);
        }
        c = mix(c, gold, g);
        diffuseColor.rgb = c * (1. + vK.z * .12);
      }
    `,
  });
  depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.customProgramCacheKey = () => 'riverarena-cloth-depth';
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}\n${WAVE}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fold; transformed += clothOffset(transformed, fold);');
  };
}

export class Cloth {
  constructor() { this.P = []; this.N = []; this.Col = []; this.T = []; this.A = []; this.D = []; this.I = []; this.R = rng(404); }
  sheet(nu, nv, col, kind, amp, style, n, f) {
    const c = new THREE.Color(col), base = this.P.length / 3, ph = this.R();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const [x, y, z, u, v, fr] = f(i / nu, j / nv);
      this.P.push(x, y, z); this.N.push(n[0] * 0.8, 0.6, n[2] * 0.8); this.Col.push(c.r, c.g, c.b); this.T.push(u, v);
      this.A.push(fr, ph, kind, amp); this.D.push(n[0], 0, n[2], style);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; this.I.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); }
  }
  /** Hanging banner with a swallowtail; (x,y,z) is the top centre, ry turns its face (+Z at 0). */
  banner(x, y, z, ry, w, h, col, style = 0, amp = 0.35) {
    const c = Math.cos(ry), s = Math.sin(ry);
    this.sheet(6, 12, col, 0, amp, style, [s, 0, c], (u, v) => {
      const lx = (u - 0.5) * w, tail = (1 - Math.abs(u - 0.5) * 2) * w * 0.32;
      const ly = v * h - tail * Math.max(0, (v - 0.7) / 0.3);
      return [x + lx * c, y - ly, z - lx * s, u - 0.5, ly / w, v];
    });
  }
  /** Flag streaming from (x,y,z) along direction ry. */
  flag(x, y, z, ry, len, h, col, amp = 0.4) {
    const c = Math.cos(ry), s = Math.sin(ry);
    this.sheet(10, 3, col, 1, amp, 0, [s, 0, c], (u, v) => {
      const k = 1 - u * 0.75, ly = (v - 0.5) * h * k;
      return [x + u * len * c, y + ly, z - u * len * s, (u * len) / h, (v - 0.5) * k, u];
    });
  }
  pennant(x, y, z, ry, w, col) {
    const c = Math.cos(ry), s = Math.sin(ry);
    this.sheet(2, 2, col, 2, 0.25, 0, [s, 0, c], (u, v) => {
      const lx = (u - 0.5) * w * (1 - v * 0.97);
      return [x + lx * c, y - v * w * 1.3, z - lx * s, u, v, v];
    });
  }
  build() {
    materials();
    const g = new THREE.BufferGeometry();
    const at = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    at('position', this.P, 3); at('normal', this.N, 3); at('color', this.Col, 3); at('uv', this.T, 2); at('aC', this.A, 4); at('aD', this.D, 4);
    g.setIndex(this.I); g.computeBoundingSphere(); g.boundingSphere.radius += 2;
    const m = new THREE.Mesh(g, mat); m.customDepthMaterial = depth; m.castShadow = true; m.receiveShadow = true; m.name = 'river-banners';
    return m;
  }
}
