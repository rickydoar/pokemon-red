import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { toon, QUALITY } from '../../../shared.js';
import { rgb, sag, EMBLEM_GLSL, gl } from './kit.js';

// Every flag, pennant and banner of an arena in one animated mesh.
// aC: freedom, phase, kind, amplitude. aD: cloth normal, style. aB: second color.

const SIGNAL = [[0xe8403a, 0xffffff], [0xffc83a, 0x2456b8], [0x2456b8, 0xffffff], [0xffffff, 0xe8403a], [0x2aa88a, 0xffd84a], [0xff8a3a, 0x2456b8], [0x3aa8e8, 0xffffff], [0xffd84a, 0xe8403a]];

export class Cloth {
  constructor(seed = 31) { Object.assign(this, { P: [], N: [], C: [], B: [], T: [], A: [], D: [], I: [] }); this.R = rng(seed); this.k = 0; }
  sheet(nu, nv, c1, c2, kind, amp, style, n, f) {
    const a = rgb(c1), b = rgb(c2), base = this.P.length / 3, ph = this.R();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const [x, y, z, u, v, fr] = f(i / nu, j / nv);
      this.P.push(x, y, z); this.N.push(n[0] * 0.8, 0.6, n[2] * 0.8); this.C.push(...a); this.B.push(...b); this.T.push(u, v);
      this.A.push(fr, ph, kind, amp); this.D.push(n[0], n[1], n[2], style);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = base + j * (nu + 1) + i; this.I.push(q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1); }
  }
  /** Ensign streaming from its top hoist corner along (dx,dz). */
  flag(p, dx, dz, len, h, c1, c2, amp = h * 0.22) {
    const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    this.sheet(QUALITY.low ? 6 : 12, 4, c1, c2, 1, amp, 6, [-dz, 0, dx], (u, v) => [p[0] + dx * u * len, p[1] - v * h, p[2] + dz * u * len, u, v, u]);
  }
  /** Long tapering streamer. */
  streamer(p, dx, dz, len, h, c1, c2, amp = h * 0.5) {
    const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    this.sheet(QUALITY.low ? 8 : 16, 1, c1, c2, 1, amp, 8, [-dz, 0, dx], (u, v) => [p[0] + dx * u * len, p[1] - h / 2 + (0.5 - v) * h * (1 - u * 0.92), p[2] + dz * u * len, u, v, u]);
  }
  /** Hanging banner bearing the R, from its top centre, facing ry. */
  banner(p, ry, w, h, c1, c2, amp = 0.25) {
    const c = Math.cos(ry), s = Math.sin(ry);
    this.sheet(6, QUALITY.low ? 6 : 12, c1, c2, 0, amp, 7, [s, 0, c], (u, v) => {
      const lx = (u - 0.5) * w, tail = (1 - Math.abs(u - 0.5) * 2) * w * 0.3, ly = v * h - tail * Math.max(0, (v - 0.7) / 0.3);
      return [p[0] + lx * c, p[1] - ly, p[2] - lx * s, u - 0.5, ly / w, v];
    });
  }
  /** A line of maritime signal flags strung between two points. */
  bunting(K, A, B, drop, size, { rope = 0x6a5a50, every = 1.25 } = {}) {
    const len = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
    this.line(K, A, B, drop, rope);
    const hl = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1, ux = (B[0] - A[0]) / hl, uz = (B[2] - A[2]) / hl;
    const n = Math.floor(len / (size * every) * (QUALITY.low ? 0.7 : 1));
    const at = (t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - drop * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t];
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, dt = (size * 0.5) / len, a = at(t - dt), b = at(t + dt), [c1, c2] = SIGNAL[(this.k * 3 + (this.k >> 2)) % 8], st = (this.k++ * 5) % 6;
      const tri = st === 5;
      this.sheet(2, 2, c1, c2, 2, size * 0.3, st, [-uz, 0, ux], (u, v) => {
        const w = tri ? 0.5 + (u - 0.5) * (1 - v * 0.95) : u;
        return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w - v * size * (tri ? 1.3 : 1), a[2] + (b[2] - a[2]) * w, u, v, v];
      });
    }
  }
  /** Rope between two world points, whatever frame K is in. */
  line(K, A, B, drop = 0, col = 0x4a4a55, r = 0.03) {
    K.pushM(new THREE.Matrix4().copy(K.M).invert()); K.mat(col, 0); K.tube(drop ? sag(A, B, drop, 14) : [A, B], r, 3); K.pop();
  }
  build({ lift = 0, trim = 0xf0b84a } = {}) {
    const g = new THREE.BufferGeometry(), at = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    at('position', this.P, 3); at('normal', this.N, 3); at('color', this.C, 3); at('aB', this.B, 3); at('uv', this.T, 2); at('aC', this.A, 4); at('aD', this.D, 4);
    g.setIndex(this.I); g.computeBoundingSphere(); g.boundingSphere.radius += 3;
    const mat = toon({
      vertexColors: true, key: 'deck-cloth' + lift + trim, side: THREE.DoubleSide, soft: 0.3, trans: 0.6, amb: 1.2,
      vhead: 'attribute vec4 aC; attribute vec4 aD; attribute vec3 aB; varying vec2 vT; varying vec3 vK; varying vec3 vB;',
      vert: /* glsl */`{
        float f = aC.x, ph = aC.y*6.283, g = hdGust(transformed.xz), amp = aC.w*(.7+g*.6);
        float sp = aC.z < .5 ? 2.2 : aC.z < 1.5 ? 7. : 5.;
        float w = sin(f*6.-uTime*sp+ph)*.7 + sin(f*11.-uTime*sp*1.6+ph*2.3+uv.y*2.+uv.x*2.)*.3;
        if (aC.z < .5) { transformed += aD.xyz*(w*.6+.5)*amp*f; transformed.x += sin(uTime*1.3+ph)*amp*.3*f; }
        else if (aC.z < 1.5) { transformed += aD.xyz*w*amp*f; transformed.y += sin(f*4.-uTime*4.+ph)*amp*.4*f - amp*.3*f; }
        else { transformed += aD.xyz*(w+.6)*amp*f; transformed.y += amp*.25*f*(w*.5+.5); }
        vT = uv; vK = vec3(aC.z, aD.w, w*f); vB = aB;
      }`,
      fhead: `varying vec2 vT; varying vec3 vK; varying vec3 vB; ${EMBLEM_GLSL}
        float fillD(float d){ float a = fwidth(d)+.002; return 1.-smoothstep(-a,a,d); }
        float anchor(vec2 p){
          float d = dkSeg(p, vec2(0.,-.3), vec2(0.,.26))-.035;
          d = min(d, abs(length(p-vec2(0.,.32))-.065)-.025);
          d = min(d, dkSeg(p, vec2(-.15,.16), vec2(.15,.16))-.03);
          vec2 q = p-vec2(0.,-.04); float arc = max(abs(length(q)-.27)-.035, q.y+.06);
          d = min(d, arc);
          vec2 m = vec2(abs(p.x), p.y)-vec2(.27,-.08); d = min(d, (abs(m.x)*1.4+abs(m.y))-.08);
          return d;
        }`,
      frag: /* glsl */`{
        vec2 q = vT; float kind = floor(vK.x+.5), st = floor(vK.y+.5); vec3 c = diffuseColor.rgb, b = vB; float m = 0.;
        if (kind < .5) {
          float x = abs(q.x);
          float tr = max(fillD(abs(x-.42)-.02), max(fillD(abs(q.y-.1)-.03), fillD(abs(q.y-.18)-.01)));
          vec2 e = vec2(gl_FrontFacing ? -q.x : q.x, .68-q.y);
          c = mix(c, ${gl(trim)}, max(tr, fillD(abs(q.y-1.2+x*.5)-.025)*step(x,.3)));
          m = fillD(dkR(e/.62));
        } else if (st == 8.) { m = step(.5, fract(q.x*3.)); }
        else if (st == 6.) {
          vec2 e = vec2((q.x-.5)*1.5, .5-q.y);
          m = max(fillD(anchor(e*1.25)), fillD(abs(abs(e.y)-.42)-.03));
        } else if (st == 0.) m = step(0., (q.x-.5)*(q.y-.5));
        else if (st == 1.) m = max(step(abs(q.x-.5),.12), step(abs(q.y-.5),.12));
        else if (st == 2.) m = step(q.x, q.y);
        else if (st == 3.) m = step(length(q-.5), .26);
        else if (st == 4.) m = step(.5, fract(q.y*2.5));
        else m = step(q.y, .3);
        diffuseColor.rgb = mix(c, b, m)*(1.+vK.z*.12);
      }`,
      outc: lift ? `outgoingLight += diffuseColor.rgb*${lift.toFixed(3)};` : '',
    });
    const m = new THREE.Mesh(g, mat); m.name = 'deck-cloth'; m.receiveShadow = false;
    return m;
  }
}
