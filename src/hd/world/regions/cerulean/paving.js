import * as THREE from 'three';
import { toon } from '../../../shared.js';

// Dressed stone paving. aP = (along, across, half width, style); the plaza stores its offset from the center.
// style 0: promenade with a wave inlay. 1: radial plaza mosaic. 2: plain flagstone walk.

let mat;
function material() {
  return (mat ||= toon({
    key: 'cerulean-paving', soft: 0.2, amb: 1.12, side: THREE.DoubleSide, keepNormal: true,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vhead: 'attribute vec4 aP; varying vec4 vPv;', vert: 'vPv = aP;',
    fhead: `varying vec4 vPv;
      vec3 slabs(vec2 q, vec2 sz, float aa){
        vec2 g = q/sz; g.x += mod(floor(g.y), 2.)*.5;
        vec2 id = floor(g), f = fract(g);
        vec2 e = min(f, 1.-f)*sz; float d = min(e.x, e.y);
        float h = hdHash(id + 7.);
        return vec3(h, smoothstep(.012, .03 + aa, d), smoothstep(.0, .12, d));
      }`,
    frag: `
      vec2 q = vPv.xy; float hw = vPv.z, st = vPv.w;
      float aa = clamp(length(fwidth(vHdW.xz)), .002, .2);
      vec4 nz = texture2D(uNoise, vHdW.xz*.08);
      vec3 ivory = vec3(.70, .61, .51), warm = vec3(.58, .49, .42), blue = vec3(.14, .30, .55), aqua = vec3(.28, .50, .64), rose = vec3(.78, .50, .52);
      vec3 c;
      if (st > .5 && st < 1.5) {
        float r = length(q), a = atan(q.y, q.x + 1e-5) + 3.1416;
        float row = floor(r/.7), n = floor(r*7.);
        vec2 g = vec2(a/6.2832*n + mod(row, 2.)*.5, r/.7);
        vec2 id = vec2(mod(floor(g.x), n), row), f = fract(g);
        float d = min(min(f.x, 1.-f.x)*r*6.2832/n, min(f.y, 1.-f.y)*.7);
        float h = hdHash(id + 3.);
        c = mix(ivory, warm, h*.7)*(.92 + .1*nz.r);
        // compass rose
        float k = a/6.2832*16., cell = abs(fract(k) - .5)*2.;
        float lng = mod(floor(k), 2.) < .5 ? 9.2 : 7.9;
        float tt = clamp((r - 6.1)/(lng - 6.1), 0., 1.);
        float star = step(cell, (1.-tt)*.85)*step(6.1, r);
        vec3 sc = mix(blue, aqua, step(.5, fract(k)));
        if (mod(floor(k), 2.) > .5) sc = mix(rose, ivory*1.05, step(.5, fract(k)));
        c = mix(c, sc, star*.7);
        float band = smoothstep(5.55, 5.6, r)*(1.-smoothstep(6.05, 6.1, r));
        float wav = .5 + .5*sin(a*48.);
        c = mix(c, mix(blue, aqua, step(5.8 + (wav-.5)*.25, r)), band);
        float outer = smoothstep(9.5, 9.55, r)*(1.-smoothstep(10.1, 10.15, r));
        float wav2 = sin(a*64.)*.12;
        c = mix(c, mix(aqua, blue, smoothstep(-.02, .02, r - 9.82 - wav2)), outer);
        c = mix(c, ivory*1.08, smoothstep(10.3, 10.35, r));
        c *= mix(mix(.74, 1., smoothstep(.01, .03 + aa, d)), 1., max(star, max(band, outer))*.6);
        if (r > hw - .1) discard;
      } else {
        vec3 s = slabs(q, st > 1.5 ? vec2(.8, .6) : vec2(.9, .55), aa);
        c = mix(ivory, warm, s.x*.75)*(.92 + .1*nz.r);
        float e = abs(q.y);
        if (st < .5) {
          float wv = sin(q.x*1.6)*.13;
          float inlay = 1. - smoothstep(.14, .14 + aa, abs(q.y - wv));
          c = mix(c, mix(blue, aqua, smoothstep(-.05, .05, q.y - wv)), inlay*.75);
          c = mix(c, ivory*1.1, smoothstep(hw - .4, hw - .38, e));
        } else if (e > hw - .2 + (nz.g - .5)*.5) discard;
        c *= mix(.8, 1., s.y)*mix(.95, 1., s.z);
      }
      diffuseColor.rgb = c;`,
  }));
}

export class Paving {
  constructor() { this.p = []; this.a = []; this.i = []; }
  grid(nu, nv, f) {
    const b = this.p.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [p, a] = f(i / nu, j / nv, i, j); this.p.push(...p); this.a.push(...a); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; this.i.push(a, c, a + 1, a + 1, c, c + 1); }
  }
  /** Flagstone walk over the terrain along samples. */
  walk(X, S, hw = 1.1, taper = [1, 1], Cc = null) {
    if (Cc) for (let i = 0; i < S.length; i += 2) Cc.mow(S[i].x, S[i].z, hw - 0.3, 1, Math.atan2(S[i].tx, S[i].tz));
    this.grid(4, S.length - 1, (u, v, i, j) => {
      const p = S[j], o = (u * 2 - 1) * (hw + 0.3), x = p.x + p.nx * o, z = p.z + p.nz * o;
      const k = Math.min(1, taper[0] ? 0.4 + p.s / 2.5 : 1, taper[1] ? 0.4 + (S.len - p.s) / 2.5 : 1);
      return [[x, X.h(x, z) + 0.02, z], [p.s, o, hw * k, 2]];
    });
  }
  build() {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry(), n = new Float32Array(this.p.length);
    for (let i = 1; i < n.length; i += 3) n[i] = 1;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    g.setAttribute('aP', new THREE.Float32BufferAttribute(this.a, 4)); g.setIndex(this.i); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material()); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'cerulean-paving'; m.userData.noReflect = true;
    return m;
  }
}
