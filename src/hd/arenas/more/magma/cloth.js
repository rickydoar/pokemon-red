import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { toon } from '../../../shared.js';
import { FIELD_GLSL } from './mat.js';
import { rgb, metal, yawOf, BADGE_GLSL } from './kit.js';

// Hanging banners and canopy sails, merged into one animated mesh.
// style: 0 flame crest, 1 earth crest, 2 stacked chevrons, 3 canopy sail.

export class Cloth {
  constructor() { this.P = []; this.N = []; this.T = []; this.A = []; this.C = []; this.I = []; this.R = rng(64); }
  sheet(nu, nv, f, n, col, style, asp, amp) {
    const base = this.P.length / 3, ph = this.R() * 6.28, k = rgb(col);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv;
      this.P.push(...f(u, v)); this.N.push(...n); this.T.push(u, v); this.A.push(ph, style, asp, amp); this.C.push(...k);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; this.I.push(a, a + nu + 1, a + nu + 2, a, a + nu + 2, a + 1); }
  }
  /** Banner hanging from its top center, in the kit's current frame, with a gilded bar. */
  hang(K, x, y, z, w, h, col, style = 1, amp = 1, bar = 0xe8b04a) {
    const o = K.world(x, y, z), ry = yawOf(K), c = Math.cos(ry), s = Math.sin(ry);
    this.sheet(6, 12, (u, v) => { const lx = (u - 0.5) * w; return [o.x + lx * c, o.y - v * h, o.z - lx * s]; }, [s, 0, c], col, style, h / w, amp * h * 0.06);
    if (bar === null) return;
    metal(K, bar); const r = Math.max(0.05, w * 0.035);
    K.rod([x - w * 0.6, y, z], [x + w * 0.6, y, z], r, r, 6);
    for (const e of [-1, 1]) K.ball(x + e * w * 0.62, y, z, r * 2.2, r * 2.2, r * 2.2, 6, 4);
  }
  /** Sagging sail between four corners. */
  sail(a, b, c, d, col, drop = 1.5, amp = 0.3) {
    const L = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    this.sheet(6, 8, (u, v) => { const p = L(L(a, b, u), L(d, c, u), v); p[1] -= drop * Math.sin(u * Math.PI) * (0.4 + 0.6 * Math.sin(v * Math.PI)); return p; }, [0, 1, 0], col, 3, 1, amp);
  }
  build(F, { trim = [0.85, 0.52, 0.14], crest = [0.12, 0.5, 0.2], lift = 0.15 } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2)); g.setAttribute('aA', new THREE.Float32BufferAttribute(this.A, 4));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setIndex(this.I); g.computeBoundingSphere();
    const wave = `bool sail = aA.y > 2.5; float wv = sail ? sin(uv.x*3.1416)*sin(uv.y*3.1416) : uv.y*uv.y*.8+uv.y*.2; float ph = uTime*2.1+aA.x-uv.y*4.5+uv.x*1.3; float gust = .6+.4*sin(uTime*.7+aA.x*2.);`;
    const m = toon({
      vertexColors: true, key: 'mg-cloth', side: THREE.DoubleSide, soft: 0.3, trans: 0.4, amb: 1.2,
      uniforms: { ...F, uTrim: { value: new THREE.Color().setRGB(...trim) }, uCrest: { value: new THREE.Color().setRGB(...crest) }, uLiftC: { value: lift } },
      vhead: 'uniform float uExcite; attribute vec4 aA; varying vec4 vA; varying vec2 vUv; varying vec3 vNw;',
      vnorm: `{ ${wave} objectNormal = normalize(objectNormal+vec3(cos(ph)*.35*wv, sin(ph)*.4*wv, sin(ph*.7)*.3*wv)); }`,
      vert: `vA = aA; vUv = uv; vNw = normal; { ${wave}
        float amp = aA.w*wv*gust*(1.+uExcite);
        transformed += normal*amp*(sin(ph)*.8+(sail ? 0. : .5)+sin(ph*2.3+uv.x*3.)*.25);
        if (!sail) { transformed += vec3(normal.z,0.,-normal.x)*amp*.35*sin(ph*.6); transformed.y += amp*.25*(sin(ph)+1.); } }`,
      fhead: FIELD_GLSL + BADGE_GLSL + 'uniform vec3 uTrim; uniform vec3 uCrest; uniform float uLiftC; varying vec4 vA; varying vec2 vUv; varying vec3 vNw;',
      frag: /* glsl */`
        vec2 u = vUv; float asp = vA.z, x = abs(u.x-.5)*2., st = floor(vA.y+.5);
        float aa = max(fwidth(u.x)*2., .004);
        vec3 c = diffuseColor.rgb; float gild = 0., emb = 0.;
        if (st > 2.5) {
          float e = min(1.-x, min(u.y,1.-u.y)*3.);
          gild = mgBand(e-.1,.035,aa)+mgBand(x,.02,aa)*.6;
          c *= .85+.2*sin(u.x*18.+vA.x);
        } else {
          // swallowtail for crests, a single point for chevrons
          float cut = st > 1.5 ? 1.-.16*x/max(asp*.6,.6) : 1.-.14*(1.-x)/max(asp*.6,.6);
          float edge = (cut-u.y)*asp*2.;
          if (edge < 0.) discard;
          c *= (.88+.18*sin(u.x*16.+vA.x+u.y*2.))*(1.1-u.y*.35);
          float d = min(1.-x, edge);
          gild = mgBand(d-.14,.05,aa)+mgBand(d-.27,.015,aa)*.8+mgFill(u.y*asp*2.-.14,aa);
          vec2 p = vec2((u.x-.5)*2., (.38-u.y)*asp*2.);
          if (st < 1.5) {
            vec2 e = p*1.75;
            float sd = (st < .5 ? mgFlame(e) : mgLeaf(e))/1.75;
            emb = mgFill(sd+.03,aa); gild += mgBand(sd,.03,aa);
            gild += mgBand(length(p)-.68,.025,aa);
            if (st > .5) gild += mgBand(e.x,.05,aa*1.75)*step(-.6,e.y)*step(e.y,.8);
            float below = -p.y-.95;
            gild += mgBand(below,.04,aa)*step(x,.4)+mgBand(below-.22,.04,aa)*step(x,.25);
            if (asp > 2.6) { float yy = mod(below-.5,.9)-.45; gild += mgFill(abs(p.x)+abs(yy)-.16,aa)*step(.5,below)*step(.6,edge); }
          } else {
            float ch = fract((u.y*asp-x*.4)*1.5);
            gild += mgBand(ch-.3,.1,aa*.5)*step(x,.6)*step(.15,u.y)*step(.4,edge);
          }
        }
        gild = clamp(gild,0.,1.);
        c = mix(c,uCrest,emb); c = mix(c,uTrim,gild);
        diffuseColor.rgb = c;
      `,
      outc: `vec4 fld = rkField(vHdW); float sk = max(rkSun(vHdW,fld),.5);
        outgoingLight = rkHaze(reflectedLight.indirectDiffuse+reflectedLight.directDiffuse*sk+diffuseColor.rgb*(rkFire(vHdW,fld)+rkExtra(vHdW,normalize(vNw))*.8+uLiftC+(gild+emb)*.3*(1.+uExcite)), vHdW);`,
    });
    const o = new THREE.Mesh(g, m); o.name = 'mg-cloth'; return o;
  }
}
