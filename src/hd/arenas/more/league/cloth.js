import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { toon } from '../../../shared.js';
import { FIELD_GLSL, SDF, rgb, gold, Q, gl } from './mat.js';

// Every banner, flag, swag and pennant of an arena in one animated mesh.
// aA: x freedom, y phase, z kind, w amplitude. aB: xyz cloth normal, w style. aC: length in widths, trim index.

const KIND = { banner: 0, flag: 1, pennant: 2, swag: 3 };

export class Cloth {
  constructor() { this.P = []; this.N = []; this.T = []; this.C = []; this.A = []; this.B = []; this.D = []; this.I = []; this.R = rng(321); }
  sheet(nu, nv, col, kind, amp, style, n, len, f, trim = 0) {
    const c = rgb(col), base = this.P.length / 3, ph = this.R() * 6.283;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const [x, y, z, u, v, fr] = f(i / nu, j / nv);
      this.P.push(x, y, z); this.N.push(...n); this.T.push(u, v); this.C.push(...c);
      this.A.push(fr, ph, kind, amp); this.B.push(n[0], n[1], n[2], style); this.D.push(len, trim);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; this.I.push(a, a + nu + 1, a + nu + 2, a, a + nu + 2, a + 1); }
  }
  /**
   * Hanging banner from its top centre. style 0 crest, 1 four stars, 2 crown, 3 chevrons, 4 ball.
   * o.bar adds a gilded crossbar to kit o.K (in world space).
   */
  banner(p, ry, w, h, col, style = 0, o = {}) {
    const [x, y, z] = p, c = Math.cos(ry), s = Math.sin(ry), L = h / w, amp = (o.amp ?? 1) * h * 0.06;
    const nv = Q < 0.6 ? 8 : 14;
    this.sheet(6, nv, col, KIND.banner, amp, style, [s, 0, c], L, (u, v) => {
      const lx = (u - 0.5) * w; return [x + lx * c, y - v * h, z - lx * s, u - 0.5, v * L, v];
    }, o.trim || 0);
    if (o.K) {
      const K = o.K, M = K.M, r = Math.max(0.05, w * 0.035);
      K.pushM(new THREE.Matrix4().copy(M).invert()); K.push(x, y, z, ry); gold(K);
      K.rod([-w * 0.6, 0, 0], [w * 0.6, 0, 0], r, r, 6);
      for (const sd of [-1, 1]) { K.ball(sd * w * 0.63, 0, 0, r * 2.2, r * 2.2, r * 2.2, 6, 4); K.rod([sd * w * 0.63, 0, 0], [sd * w * 0.63, -w * 0.22, 0], r * 0.6, r * 1.6, 5); }
      K.pop(); K.pop();
    }
  }
  /** Flag flying from the top of its hoist at p along yaw ry. */
  flag(p, ry, len, h, col, style = 0, o = {}) {
    const [x, y, z] = p, c = Math.cos(ry), s = Math.sin(ry), L = len / h;
    this.sheet(Q < 0.6 ? 8 : 12, 4, col, KIND.flag, (o.amp ?? 1) * len * 0.09, style, [s, 0, c], L, (u, v) => [x + u * len * c, y - v * h - u * u * len * 0.06, z - u * len * s, u * L, 0.5 - v, u], o.trim || 0);
  }
  /** Draped swag between two points. */
  swag(a, b, drop, col, n) {
    const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz);
    n ||= [-dz / L, 0, dx / L];
    this.sheet(12, 3, col, KIND.swag, drop * 0.06, 0, n, L / drop, (u, v) => {
      const sagk = Math.sin(u * Math.PI), d = drop * (0.25 + 0.75 * Math.pow(sagk, 0.7)) * v;
      return [a[0] + dx * u, a[1] + (b[1] - a[1]) * u - d - drop * 0.25 * sagk, a[2] + dz * u, (u * L) / drop, v, v * sagk];
    });
  }
  /** String of pennants. */
  bunting(a, b, drop, n, size, cols) {
    const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = a[0] + dx * t, y = a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), z = a[2] + dz * t;
      this.sheet(1, 2, cols[i % cols.length], KIND.pennant, size * 0.3, 0, [-uz, 0, ux], 1, (u, v) => {
        const o = (u - 0.5) * size * (1 - v * 0.96); return [x + ux * o, y - v * size * 1.3, z + uz * o, u, v, v];
      });
    }
  }
  build(F, { lift = 0.5, glowK = 0.25, trims = [0xf0b448, 0xf4ead2, 0x3a3aa8] } = {}) {
    const g = new THREE.BufferGeometry();
    const at = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    at('position', this.P, 3); at('normal', this.N, 3); at('uv', this.T, 2); at('color', this.C, 3); at('aA', this.A, 4); at('aB', this.B, 4); at('aD', this.D, 2);
    g.setIndex(this.I); g.computeBoundingSphere(); g.boundingSphere.radius += 3;
    const m = toon({
      vertexColors: true, key: 'lg-cloth', side: THREE.DoubleSide, soft: 0.3, trans: 0.6, amb: 1.15,
      uniforms: { ...F, uLiftC: { value: new THREE.Vector2(lift, glowK) } },
      vhead: 'uniform float uExcite; attribute vec4 aA; attribute vec4 aB; attribute vec2 aD; varying vec4 vK; varying vec2 vU; varying vec3 vNw; varying float vTr;',
      vert: `{
        float f = aA.x, ph = aA.y, kind = aA.z, amp = aA.w*(1.+uExcite*.8);
        vec3 N = aB.xyz, T = vec3(N.z,0.,-N.x);
        float fold;
        if (kind < .5) {
          float w = f*f*.7+f*.3, gust = .65+.35*sin(uTime*.7+ph*2.);
          float q = uTime*2.1 + ph - f*4.5 + uv.x*2.6;
          fold = sin(q)*.8 + sin(q*2.3+uv.x*5.)*.25;
          transformed += N*amp*w*gust*(fold*.8+.6) + T*amp*w*.35*sin(q*.6);
          transformed.y += amp*w*.25*(sin(q)+1.);
          fold *= w;
        } else if (kind < 1.5) {
          float q = f*7. - uTime*5.5 + ph + uv.y*1.5;
          fold = sin(q)*.75 + sin(q*1.9+1.3)*.25;
          transformed += N*amp*f*fold;
          transformed.y += amp*f*.35*sin(f*4.-uTime*3.4+ph);
          fold *= min(1., f*2.);
        } else {
          float q = uTime*3. + ph + uv.x*2.;
          fold = sin(q);
          transformed += N*amp*f*fold;
          fold *= f;
        }
        vK = vec4(kind, aB.w, aD.x, fold); vU = uv; vNw = N; vTr = aD.y;
      }`,
      fhead: FIELD_GLSL + SDF + `varying vec4 vK; varying vec2 vU; varying vec3 vNw; varying float vTr; uniform vec2 uLiftC;
        float lgCrown(vec2 p){
          vec2 q=vec2(abs(p.x),p.y);
          float d=lgBox(q-vec2(0.,-.22),vec2(.5,.08));
          d=min(d,max(q.x-(.24-(q.y+.2)*.36),-(q.y+.2)));
          d=min(d,max(abs(q.x-.42)-(.16-(q.y+.2)*.3),-(q.y+.2)));
          return d;
        }`,
      frag: /* glsl */`
        float kind = floor(vK.x+.5), st = floor(vK.y+.5), L = vK.z;
        vec2 u = vU; float aa = max(fwidth(u.x), .003);
        vec3 trimC = vTr < .5 ? ${gl(trims[0])} : vTr < 1.5 ? ${gl(trims[1])} : ${gl(trims[2])};
        vec3 c = diffuseColor.rgb; float g = 0.;
        if (kind < .5) {
          float x = abs(u.x)*2.;
          float cut = L - (st == 3. || st == 4. ? .32*(1.-x) : .3*x);
          float edge = cut-u.y;
          if (edge < 0.) discard;
          c *= (.9+.12*sin(u.x*30.+u.y*1.5))*(1.1-.3*u.y/L);
          float d = min(.5-abs(u.x), edge);
          g = max(lgBand(d-.055,.018,aa), lgBand(d-.1,.006,aa));
          g = max(g, lgFill(u.y-.07,aa));
          g = max(g, lgBand(u.y-.12,.01,aa));
          float cy = L > 1.8 ? min(L*.42, 1.15) : L*.47;
          vec2 e = vec2(u.x, cy-u.y);
          float sc = L > 1.3 ? .36 : .3;
          vec2 p = e/sc; float pa = aa/sc;
          if (st < .5) g = max(g, lgCrest(p, pa));
          else if (st < 1.5) {
            vec2 q = abs(p);
            float s4 = lgStar(q-vec2(.42,0.), .4, .28); s4 = min(s4, lgStar(q-vec2(0.,.42), .4, .28));
            g = max(g, max(lgFill(s4,pa), lgBand(length(p)-.95,.04,pa)));
          } else if (st < 2.5) {
            g = max(g, lgFill(lgCrown(p*1.05),pa));
            g = max(g, lgFill(lgStar(p-vec2(0.,.62),.2,.3),pa));
          } else if (st < 3.5) {
            float ch = fract((u.y + abs(u.x)*.7)*2.6);
            g = max(g, lgBand(ch-.5,.14,aa*2.6)*step(x,.68)*step(.2,u.y)*step(.16,edge));
          } else {
            vec3 b = lgBall(p,.7,pa); g = max(g, max(b.x*(1.-b.y), b.z));
          }
          if (st != 3. && L > 1.8) {
            float y2 = u.y - cy - .5 + abs(u.x)*.6;
            g = max(g, max(lgBand(y2,.022,aa), lgBand(y2-.1,.01,aa))*step(x,.62));
            g = max(g, max(lgBand(u.y-cy+.5-abs(u.x)*.6,.015,aa), 0.)*step(x,.62));
            float rep = mod(u.y-cy-.75, .55)-.275;
            if (u.y > cy+.75 && edge > .3) g = max(g, lgFill(lgStar(vec2(u.x,rep),.13,.3),aa));
          }
        } else if (kind < 1.5) {
          float tail = L - .35*(1.-abs(u.y)*2.);
          if (st != 1. && u.x > tail) discard;
          float d = min(.5-abs(u.y), (st != 1. ? tail : L)-u.x);
          g = lgBand(d-.06,.025,aa);
          vec2 p = (u-vec2(min(L*.45,.75),0.))/.4;
          if (st < .5) g = max(g, lgCrest(p, aa/.4));
          else if (st < 1.5) { vec3 b = lgBall(p,.8,aa/.4); g = max(g, max(b.x*(1.-b.y), b.z)); g = max(g, lgBand(u.y,.06,aa)*step(.5,abs(p.x)/1.)); }
          else g = max(g, lgFill(lgCrown(p), aa/.4));
        } else if (kind < 2.5) {
          g = lgBand(u.y-.15,.06,.02);
        } else {
          c *= .78+.3*sin(u.y*14.);
          g = max(lgFill(.9-u.y,.02), lgBand(u.y-.78,.02,.02));
        }
        diffuseColor.rgb = mix(c, trimC, g)*(1.+vK.w*.12);
      `,
      outc: `vec4 fld = rkField(vHdW); float sk = max(rkSun(vHdW,fld), uLiftC.x);
        outgoingLight = rkHaze(reflectedLight.indirectDiffuse + reflectedLight.directDiffuse*sk + diffuseColor.rgb*(rkFire(vHdW,fld)+rkExtra(vHdW,normalize(vNw))*.8) + trimC*g*uLiftC.y, vHdW);`,
    });
    const o = new THREE.Mesh(g, m); o.name = 'banners'; return o;
  }
}
