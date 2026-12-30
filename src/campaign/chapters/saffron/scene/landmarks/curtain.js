import * as THREE from 'three';
import { toon } from '../../../../../hd/shared.js';
import { Kit } from '../../../../../hd/town/kit.js';

// Curtain-wall glazing for the Silph Co. tower: one quad per wall, with floors, mullions, lit
// offices and a reflected sky drawn in the shader. A single draw call that holds up at any range.

let mat;
function material() {
  return (mat ||= toon({
    vertexColors: true, key: 'saff-curtain', soft: 0.2, ramp: 0.02, amb: 1.1,
    vhead: 'attribute vec4 aW; varying vec4 vW; varying vec2 vT;',
    vert: 'vW = aW; vT = uv;',
    fhead: /* glsl */`varying vec4 vW; varying vec2 vT;
      float cwLine(float f, float w, float aa){ float d = abs(f - .5); return smoothstep(.5 - w - aa, .5 - w + aa, d); }`,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec2 cell = floor(vT), f = fract(vT), aa = clamp(fwidth(vT) * .75, .002, .5);
      float seed = vW.x, lod = smoothstep(.12, .4, max(aa.x, aa.y));
      float h1 = hdHash(cell + seed * 17.3), h2 = hdHash(cell * 1.7 + seed * 5.1 + 3.), h3 = hdHash(vec2(floor(cell.x / 3.), cell.y) + seed * 9.7);
      // reflected sky, each pane tilted a little
      vec3 N2 = normalize(Nw + vec3(h1 - .5, h2 - .5, h2 - h1) * .07 * (1. - lod));
      vec3 R = reflect(-Vw, N2);
      float up = clamp(vHdW.y / 80., 0., 1.);
      vec3 deep = diffuseColor.rgb * .4, pale = mix(diffuseColor.rgb * 1.7, uSkyHorizon, .22);
      float g = clamp(.12 + up * .5 + R.y * .35 + (h1 - .5) * .25 * (1. - lod), 0., 1.);
      vec3 col = mix(deep, pale, g);
      vec2 rp = R.xz / (abs(R.y) + .35);
      float cl = smoothstep(.5, .72, texture2D(uNoise, rp * .22 + vHdW.xz * .012 + vHdW.y * .006).r);
      col = mix(col, uSkyHorizon, cl * .22);
      // broad diagonal sheen sweeping the facade
      float sw = (vT.x * .55 + vT.y) * .11 + (Vw.x + Vw.z) * .6 + seed;
      float sheen = smoothstep(.0, .04, fract(sw)) * (1. - smoothstep(.16, .2, fract(sw))) + .6 * smoothstep(.26, .28, fract(sw)) * (1. - smoothstep(.31, .33, fract(sw)));
      col += sheen * vec3(.10, .13, .16);
      float fr = pow(1. - max(dot(Nw, Vw), 0.), 3.);
      col = mix(col, uSkyHorizon, fr * .35) * (.7 + .45 * hdLit);
      col += uSunCol * smoothstep(.965, .985, dot(R, uSunDir)) * .8 * hdShadow;
      // offices
      float lit = step(1. - vW.y, h3 * .65 + h2 * .35);
      float blind = step(1. - (.15 + .5 * h1), f.y) * step(.55, h2);
      vec3 warm = mix(vec3(.95, .55, .22), vec3(1.45, 1.0, .52), smoothstep(.2, .95, f.y));
      warm *= .8 + .3 * h1;
      col = mix(col, col * 1.25 + .05, blind * .5 * (1. - lod));
      col = mix(col, warm, mix(lit * (.7 - fr * .4), vW.y * .3, lod));
      // spandrel and mullions
      vec3 gold = vec3(.9, .5, .1) * (.4 + .7 * hdLit);
      float sp = 1. - smoothstep(vW.z - aa.y, vW.z + aa.y, f.y);
      sp = mix(sp, vW.z, lod);
      vec3 spc = mix(diffuseColor.rgb * .3, gold * .75, vW.w);
      col = mix(col, spc, sp);
      float mu = max(cwLine(f.x, .035, aa.x), cwLine(f.y, .02, aa.y)) * (1. - lod);
      col = mix(col, gold * .85, mu * .85);
      outgoingLight = col;
    `,
  }));
}

/** Collects glazed walls in the frame of a Kit. */
export class Curtain {
  constructor(K) { this.K = K; this.G = new Kit(31); this.W = []; this.seed = 0; }
  /**
   * Wall on the XY plane of K's frame, optionally leaning back by `lean` at the top.
   * o: { col, lit, spandrel, gold, cols, rows, floor, lean, inset }
   */
  wall(x0, x1, y0, y1, z = 0, o = {}) {
    const { K, G } = this, w = x1 - x0, h = y1 - y0;
    G.M.copy(K.M); G.NM.copy(K.NM); G.mat(o.col ?? 0x2f6aa8);
    const nx = o.cols ?? Math.max(1, Math.round(w / 1.5)), ny = o.rows ?? Math.max(1, Math.round(h / (o.floor ?? 3.4)));
    const lean = o.lean || 0, ins = o.inset || 0, seed = (this.seed += 0.137);
    const ids = [[x0, y0, z, 0, 0], [x1, y0, z, nx, 0], [x1 - ins, y1, z - lean, nx, ny], [x0 + ins, y1, z - lean, 0, ny]].map(([x, y, zz, u, v]) => {
      this.W.push(seed, o.lit ?? 0.16, o.spandrel ?? 0.22, o.gold ?? 0.6);
      return G.rawUV(G.v(x, y, zz, 0, lean / h, 1), u, v);
    });
    G.quad(...ids);
  }
  build() {
    const G = this.G;
    if (!G.n) return null;
    const g = G.geometry(); G.release();
    g.deleteAttribute('aS'); // keeps the civic builder from swapping in its own material
    g.setAttribute('aW', new THREE.Float32BufferAttribute(this.W, 4));
    const m = new THREE.Mesh(g, material());
    m.name = 'silph-curtain'; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false;
    return m;
  }
}
