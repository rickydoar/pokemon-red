import * as THREE from 'three';
import { rng, lerp } from '../../../core.js';
import { toon } from '../../shared.js';
import { FIELD_GLSL } from './stone.js';
import { C, KIND, surf, rgb } from './geo.js';

// Hanging banners and pennants, merged into one animated mesh.

export class Banners {
  constructor() { this.P = []; this.N = []; this.T = []; this.A = []; this.Cl = []; this.I = []; this.R = rng(12); }
  /** Banner hanging from top center (x,y,z), facing direction ry. style 0 emblem, 1 chevrons, 2 pennant. */
  add(x, y, z, ry, w, h, col = C.red, style = 0, amp = 1) {
    const nu = style === 2 ? 2 : 6, nv = style === 2 ? 3 : 12, base = this.P.length / 3, c = Math.cos(ry), s = Math.sin(ry), ph = this.R() * 6.28, k = rgb(col);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, lx = (u - 0.5) * w;
      this.P.push(x + lx * c, y - v * h, z - lx * s); this.N.push(s, 0, c); this.T.push(u, v);
      this.A.push(ph, style, h / w, amp * h * 0.07); this.Cl.push(...k);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; this.I.push(a, a + nu + 1, a + nu + 2, a, a + nu + 2, a + 1); }
  }
  /** Banner with a gilded crossbar added to kit K. */
  hang(K, x, y, z, ry, w, h, col, style = 0, amp = 1) {
    this.add(x, y, z, ry, w, h, col, style, amp);
    const M = K.M; K.pushM(new THREE.Matrix4().copy(M).invert()); K.push(x, y, z, ry); surf(K, C.gold, KIND.metal);
    const r = Math.max(0.04, w * 0.035);
    K.rod([-w * 0.6, 0, 0], [w * 0.6, 0, 0], r, r, 6);
    for (const s of [-1, 1]) K.ball(s * w * 0.62, 0, 0, r * 2, r * 2, r * 2, 6, 4);
    K.pop(); K.pop();
  }
  /** String of pennants between two points. */
  bunting(K, a, b, drop, n, size, cols) {
    const at = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - drop * 4 * t * (1 - t), lerp(a[2], b[2], t)];
    surf(K, 0x5a4a48, KIND.plain);
    K.tube(Array.from({ length: 13 }, (_, i) => at(i / 12)), size * 0.03, 4);
    const ry = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
    for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n); this.add(p[0], p[1], p[2], ry, size, size * 1.3, cols[i % cols.length], 2, 2.2); }
  }
  build(F) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2)); g.setAttribute('aA', new THREE.Float32BufferAttribute(this.A, 4));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.Cl, 3)); g.setIndex(this.I); g.computeBoundingSphere();
    const wave = `float wv = uv.y*uv.y*.8+uv.y*.2; float ph = uTime*2.2 + aA.x - uv.y*4.5 + uv.x*1.3; float gust = .6+.4*sin(uTime*.7+aA.x*2.);`;
    const m = toon({
      vertexColors: true, key: 'rk-cloth', side: THREE.DoubleSide, soft: 0.3, trans: 0.5, amb: 1.15, uniforms: { ...F },
      vhead: 'uniform float uExcite; attribute vec4 aA; varying vec4 vA; varying vec2 vUv; varying vec3 vNw;',
      vnorm: `{ ${wave} objectNormal = normalize(objectNormal + vec3(cos(ph)*.35*wv, sin(ph)*.4*wv, sin(ph*.7)*.3*wv)); }`,
      vert: `vA = aA; vUv = uv; vNw = normal; { ${wave}
        float amp = aA.w*wv*gust*(1.+uExcite);
        transformed += normal*amp*(sin(ph)*.8 + .5 + sin(ph*2.3+uv.x*3.)*.25);
        transformed += vec3(normal.z,0.,-normal.x)*amp*.35*sin(ph*.6);
        transformed.y += amp*.25*(sin(ph)+1.); }`,
      fhead: FIELD_GLSL + `varying vec4 vA; varying vec2 vUv; varying vec3 vNw;
        float octd(vec2 p){ p=abs(p); return max(max(p.x,p.y),(p.x+p.y)*.7071); }`,
      frag: /* glsl */`
        vec2 u = vUv; float asp = vA.z; float x = abs(u.x-.5)*2.;
        float cut = vA.y > 1.5 ? 1.-u.y : vA.y > .5 ? .86+.14*x : 1.-.13*x;
        float edge = (cut-u.y)*asp*2.; // in half widths
        if (vA.y > 1.5) edge = ((1.-u.y)-x);
        if (edge < 0.) discard;
        vec3 gold = vec3(.85,.52,.14), cream = vec3(.92,.82,.62);
        vec3 c = diffuseColor.rgb*(.9+.14*sin(u.x*16.+vA.x+u.y*2.))*(1.08-u.y*.3);
        float aa = max(fwidth(u.x)*2., .004);
        if (vA.y < 1.5) {
          float d = min(1.-x, edge);
          float trim = smoothstep(.1-aa,.1+aa,d)*(1.-smoothstep(.19-aa,.19+aa,d));
          trim = max(trim, 1.-smoothstep(.12-aa,.12+aa,u.y*asp*2.));
          vec2 p = vec2((u.x-.5)*2., (u.y-.4)*asp*2.);
          if (vA.y < .5) {
            float o = octd(p);
            float ring = smoothstep(.62+aa,.62-aa,o)*smoothstep(.5-aa,.5+aa,o);
            float core = smoothstep(.4+aa,.4-aa,o);
            float facet = step(0., p.x*.6+p.y)*step(.22,o);
            c = mix(c, gold, ring); c = mix(c, mix(cream, cream*.62, facet), core);
            float bar = (1.-smoothstep(.05-aa,.05+aa,abs(p.y-.95)))*step(x,.45) + (1.-smoothstep(.05-aa,.05+aa,abs(p.y-1.2)))*step(x,.28);
            c = mix(c, gold, clamp(bar,0.,1.));
          } else {
            float ch = fract((u.y*asp - x*.35)*1.6);
            float cv = smoothstep(.0,.03,ch)*(1.-smoothstep(.3,.33,ch))*step(x,.62)*step(.15,u.y)*step(.3,edge);
            c = mix(c, cream*.9, cv);
          }
          c = mix(c, gold, trim);
        }
        diffuseColor.rgb = c;
      `,
      outc: `vec4 fld = rkField(vHdW); float sk = max(rkSun(vHdW,fld),.45);
        outgoingLight = rkHaze(reflectedLight.indirectDiffuse + reflectedLight.directDiffuse*sk + diffuseColor.rgb*(rkFire(vHdW,fld)+rkExtra(vHdW,normalize(vNw))*.8), vHdW);`,
    });
    const o = new THREE.Mesh(g, m); o.receiveShadow = false; return o;
  }
}
