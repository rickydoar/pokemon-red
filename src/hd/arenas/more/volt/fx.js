import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader, toon } from '../../../shared.js';
import { quads, fxMesh } from '../../wild/kit.js';
import { Buf } from '../../water/fx.js';
import { rgb } from '../../../town/kit.js';
import { createCrowd } from '../../water/crowd.js';
import { SDF, count } from './kit.js';

// GPU-animated ambient effects. Each builder returns one draw call.

const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide, forceSinglePass: true };
const col = (c, k = 1) => { const v = rgb(c); return [v[0] * k, v[1] * k, v[2] * k]; };

/** Halos, motes, falling sparks, steam and petals in a single batch. */
export class Sprites {
  constructor(seed = 7) { this.R = rng(seed); this.A = []; this.B = []; this.C = []; this.D = []; }
  r(a = 0, b = 1) { return a + (b - a) * this.R(); }
  add(kind, p, s, c, v = [0, 0, 0], o = 0, sp = 1, seed = this.R()) { this.A.push(p[0], p[1], p[2], s); this.B.push(v[0], v[1], v[2], kind); this.C.push(c[0], c[1], c[2], o); this.D.push(seed, sp, 0, 0); }
  /** Soft glow. flick: 0 steady .. 1 crackling. */
  halo(p, s, c, k = 0.4, flick = 0.1, push = 0.3) { this.add(0, p, s, col(c, k), [push, 0, 0], flick); }
  /** Drifting mote that travels along v over its life. */
  mote(p, s, c, k = 1.5, v = [0, 4, 0], sp = 0.08) { this.add(1, p, s, col(c, k), v, 0, sp * this.r(0.6, 1.4)); }
  /** Ballistic spark. */
  spark(p, s, c, k, v, sp = 0.8) { this.add(2, p, s, col(c, k), v, 0, sp * this.r(0.7, 1.3)); }
  /** Billowing steam or mist. */
  puff(p, s, c, a, v, sp = 0.2) { this.add(3, p, s, col(c), v, a, sp * this.r(0.8, 1.2)); }
  /** Tumbling petal. */
  petal(p, s, c, v, sp = 0.08) { this.add(4, p, s, col(c), v, 0, sp * this.r(0.7, 1.3)); }
  /** Twinkling star. */
  star(p, s, c, k = 2) { this.add(5, p, s, col(c, k), [0, 0, 0], 0, this.r(0.3, 0.7)); }
  build(excite, name = 'sprites') {
    const n = this.A.length / 4;
    const me = fxMesh(quads(n, { iA: this.A, iB: this.B, iC: this.C, iD: this.D }), shader({
      ...PREMUL, uniforms: { uExcite: excite },
      vertexShader: /* glsl */`
        attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute vec4 iD; uniform float uExcite;
        varying vec2 vQ; varying vec4 vC; varying vec3 vI;
        void main(){
          float kind = iB.w, seed = iD.x, s = iA.w, a = 1.;
          vec3 c = iA.xyz; vec2 st = vec2(1.); float rot = 0.;
          float k = fract(uTime*iD.y + seed);
          if (kind < .5) {
            vec3 toC = cameraPosition-c; float d = length(toC); c += toC/max(d,1e-3)*min(s*iB.x, d*.5);
            float slow = sin(uTime*1.6+seed*40.);
            float fast = hdHash(vec2(floor(uTime*14.), seed*91.))*2.-1.;
            a = 1. + iC.w*mix(slow, fast, step(.3,iC.w))*.6 + uExcite*.6;
          } else if (kind < 1.5) {
            c += iB.xyz*k + vec3(sin(uTime*.8+seed*30.), 0., cos(uTime*.7+seed*20.))*.5;
            a = sin(k*3.1416)*(.6+.4*sin(uTime*2.3+seed*60.))*(1.+uExcite);
          } else if (kind < 2.5) {
            float t = k*1.1; c += iB.xyz*t; c.y -= 4.9*t*t;
            a = (1.-k)*smoothstep(0.,.05,k)*(1.+uExcite);
            st = vec2(.7, 2.2); s *= 1.-k*.5;
          } else if (kind < 3.5) {
            c += iB.xyz*k; s *= .45+k*1.1; a = sin(k*3.1416)*iC.w; rot = seed*6.28+k*1.5;
          } else if (kind < 4.5) {
            c += iB.xyz*k + vec3(sin(uTime*1.3+seed*40.)*.7, sin(uTime*2.+seed*9.)*.15, cos(uTime*1.1+seed*30.)*.7);
            a = smoothstep(0.,.1,k)*(1.-smoothstep(.85,1.,k));
            st = vec2(.35+.65*abs(sin(uTime*2.2+seed*50.)), 1.2); rot = uTime*(seed-.5)*3.+seed*6.;
          } else {
            float l = uTime*iD.y+seed*13.; float on = step(.4, hdHash(vec2(mod(floor(l),97.), seed*50.)));
            a = pow(max(sin(fract(l)*3.1416),0.),3.)*max(on, uExcite*.7); s *= .4+.6*a;
          }
          vec4 mv = viewMatrix*vec4(c,1.); float d = -mv.z;
          a *= smoothstep(1.5, 5., d);
          if (kind > .5 && kind < 2.5) { float ss = max(s, d*.0025); a *= s/ss; s = ss; }
          vec2 q = position.xy*st; q = mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*q;
          mv.xy += q*s;
          float fog = exp(-max(d,0.)*uFogDensity*.7);
          vec3 cc = iC.rgb;
          if (kind > 2.5 && kind < 4.5) cc *= uAmbSky*1.1 + uSunCol*.7;
          vQ = position.xy; vC = vec4(hdDim(cc), a*fog); vI = vec3(kind, seed, fog);
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vQ; varying vec4 vC; varying vec3 vI;
        void main(){
          float kind = vI.x, r = length(vQ), f = max(1.-r, 0.);
          vec3 c = vec3(0.); float a = 0.;
          if (kind < .5) c = vC.rgb*f*f*f*vC.a;
          else if (kind < 1.5) c = vC.rgb*(f*f*.6+smoothstep(.6,.8,f))*vC.a;
          else if (kind < 2.5) c = vC.rgb*f*f*1.5*vC.a;
          else if (kind < 3.5) {
            float n = texture2D(uNoise, vQ*.22+vI.y*7.).r;
            a = smoothstep(1.,.2,r+(n-.5)*.7)*smoothstep(1.,.75,r)*vC.a;
            c = vC.rgb*(.85+.3*n)*a;
          } else if (kind < 4.5) {
            float w = .75*sqrt(max(1.-vQ.y*vQ.y,0.))*(1.-.25*vQ.y);
            a = (1.-smoothstep(w-.15,w,abs(vQ.x)))*vC.a;
            c = vC.rgb*(.85+.25*vQ.y+.1*vQ.x)*a;
          } else {
            vec2 q = abs(vQ); float st = max(0.,1.-(q.x*10.+q.y))+max(0.,1.-(q.y*10.+q.x));
            c = vC.rgb*(st*st*2.+exp(-r*7.))*vC.a;
          }
          gl_FragColor = vec4(c, a);
        }`,
    }), 7);
    me.name = name; return me;
  }
}

/** Crackling lightning between fixed points. */
export class Arcs {
  constructor(seed = 11) { this.R = rng(seed); this.B = new Buf({ position: 3, aE: 3, aT: 4, aC: 4, aO: 4, aR: 4 }); }
  /**
   * o: w width, jag amplitude, duty 0..1 share of time lit, rate re-strikes per second, bow upward bulge,
   * group shared seed so several arcs fire together, rise: Jacob's ladder travel (vec3), free: tapers into the air.
   */
  add(a, b, c, o = {}) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = o.n || Math.max(8, Math.min(28, Math.round(len * 2.2)));
    const seed = o.group ?? this.R() * 50, own = this.R() * 50;
    const cc = col(c, o.k ?? 1);
    const rise = o.rise || [0, 0, 0];
    this.B.grid(1, n, (u, v) => ({ position: a, aE: b, aT: [u * 2 - 1, v, o.w ?? 0.35, o.jag ?? len * 0.09], aC: [...cc, seed], aO: [o.duty ?? 0.5, o.rate ?? 9, o.bow ?? 0, own], aR: [...rise, o.free ? 1 : 0] }));
  }
  build(excite) {
    const g = this.B.geo();
    return fxMesh(g, shader({
      ...PREMUL, uniforms: { uExcite: excite },
      vertexShader: /* glsl */`
        attribute vec3 aE; attribute vec4 aT; attribute vec4 aC; attribute vec4 aO; attribute vec4 aR; uniform float uExcite;
        varying vec2 vQ; varying vec4 vC;
        float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
        vec3 h3(float n){ return vec3(h1(n),h1(n+17.3),h1(n+41.7))*2.-1.; }
        vec3 pt(float t, float fr){
          vec3 c = mix(position, aE, t);
          if (dot(aR.xyz,aR.xyz) > 0.) { float up = fract(uTime*.45+aC.w*.37); vec3 m = (position+aE)*.5; c = m + (c-m)*(1.+up*2.2) + aR.xyz*up; }
          float env = sin(clamp(t,0.,1.)*3.14159);
          float i = floor(t*64.+.5);
          // coarse kinks plus fine jitter
          float ci = t*7., c0 = floor(ci);
          vec3 coarse = mix(h3(c0+fr*7.1+aO.w), h3(c0+1.+fr*7.1+aO.w), fract(ci));
          c += (coarse*1.1 + h3(i*.37+fr*3.3+aO.w*1.7)*.38)*aT.w*pow(max(env,0.),.7);
          c.y += aO.z*env;
          return c;
        }
        void main(){
          float t = aT.y;
          float fr = mod(floor(uTime*aO.y + aO.w), 211.);
          float cyc = uTime*.55 + aC.w*.37;
          float on = step(h1(mod(floor(cyc),97.)+aC.w), aO.x + uExcite*.8);
          float life = fract(cyc);
          on *= aO.x > .95 ? 1. : smoothstep(0.,.05,life)*(1.-smoothstep(.7,.9,life));
          on = max(on, step(.3,uExcite)*min(1.,uExcite*1.5));
          float fl = .65+.35*h1(fr+aO.w);
          vec3 c = pt(t, fr);
          vec3 T = normalize(aE-position);
          vec3 toC = cameraPosition-c; float d = length(toC);
          vec3 S = normalize(cross(T, toC/d)+1e-5);
          float w = max(aT.z, d*.006)*(on > .01 ? 1. : 0.)*mix(1., 1.-t*.85, aR.w);
          vQ = vec2(aT.x, t);
          vC = vec4(aC.rgb, mix(1., 1.-t*t, aR.w)*on*fl*exp(-d*uFogDensity*.4)*(1.-uDim*.5));
          gl_Position = projectionMatrix*viewMatrix*vec4(c+S*aT.x*w, 1.);
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vQ; varying vec4 vC;
        void main(){
          float x = abs(vQ.x);
          float core = 1.-smoothstep(.05,.14,x);
          float g = max(1.-x,0.); g = g*g*g;
          float ends = smoothstep(0.,.04,vQ.y)*(1.-smoothstep(.96,1.,vQ.y));
          vec3 c = (vC.rgb*g*1.5 + mix(vC.rgb, vec3(1.), .75)*core*3.5)*mix(.4,1.,ends);
          gl_FragColor = vec4(c*vC.a, 0.);
        }`,
    }), 8);
  }
}

/** Hanging banners with an emblem drawn in the shader. emblem: 'bolt' | 'flower'. */
export class Banners {
  constructor() { this.B = new Buf({ position: 3, normal: 3, color: 3, aC: 4 }); this.k = 0; }
  hang(p, ry, w, h, c) {
    const cs = Math.cos(ry), sn = Math.sin(ry), cc = rgb(c), ph = (this.k++ * 0.37) % 1;
    this.B.grid(4, 8, (u, v) => { const lx = (u - 0.5) * w; return { position: [p[0] + cs * lx, p[1] - v * h, p[2] - sn * lx], normal: [sn, 0, cs], color: cc, aC: [u, v, ph, w / h] }; });
  }
  build(emblem, trim, ink, amp = 0.25) {
    const bolt = emblem === 'bolt';
    const m = toon({
      vertexColors: true, key: 'volt-banner-' + emblem, side: THREE.DoubleSide, trans: 0.5, soft: 0.3, amb: 1.25,
      uniforms: { uAmp: { value: amp }, uTrim: { value: new THREE.Color(trim) }, uInk: { value: new THREE.Color(ink) } },
      vhead: 'attribute vec4 aC; uniform float uAmp; varying vec4 vC; varying float vF;',
      vert: `vC=aC; float w=aC.y*aC.y; float ph=uTime*2.2+aC.z*6.28-aC.y*4.+aC.x*1.5; vF=sin(ph); transformed+=normal*(vF*.7+.5+.3*sin(ph*1.9))*w*uAmp;`,
      fhead: `varying vec4 vC; varying float vF; uniform vec3 uTrim; uniform vec3 uInk; ${SDF}`,
      frag: `
        vec2 q=vec2((vC.x-.5)*vC.w, 1.-vC.y); float aa=fwidth(q.x)+.002;
        float cut=${bolt ? '(.5-abs(q.x)/vC.w)*.3' : 'abs(q.x)/vC.w*.3'}; if(q.y<cut) discard;
        float edge=min(min((.5-abs(vC.x-.5))*vC.w, q.y-cut), vC.y);
        float trim=1.-smoothstep(.012,.012+aa,abs(edge-.035));
        vec2 e=(q-vec2(0.,.6))/vC.w;
        vec3 c=diffuseColor.rgb*(.82+.28*(1.-vC.y)+vF*.06*vC.y);
        ${bolt ? `
        float d=vBolt(e*3.4);
        float ring=1.-smoothstep(.022,.022+aa*3.,abs(length(e)-.38));
        c=mix(c,uInk,1.-smoothstep(0.,aa*10.,d));
        float ch=abs(fract((q.y-abs(q.x)*.8)*14.)-.5);
        float chev=(1.-smoothstep(.22,.22+aa*14.,ch))*step(.2,q.y)*step(q.y,.34)*step(abs(q.x),vC.w*.28);
        c=mix(c,uTrim,max(max(trim,ring),chev));` : `
        float an=atan(e.y,e.x), r=length(e);
        float pet=.3+.1*cos(an*8.);
        vec3 hue=.55+.45*cos(6.2832*(floor(an/6.2832*8.+.5)/8.+vec3(0.,.33,.67)));
        c=mix(c,uTrim,trim);
        c=mix(c,mix(uInk,hue,.55),1.-smoothstep(pet,pet+aa*3.,r));
        c=mix(c,uTrim,1.-smoothstep(.12,.12+aa*3.,r));
        float vine=1.-smoothstep(.012,.012+aa*3.,abs(e.x-.08*sin(e.y*9.)));
        c=mix(c,uTrim,vine*step(e.y,-.4)*step(-1.1,e.y));`}
        diffuseColor.rgb=c;`,
    });
    const me = new THREE.Mesh(this.B.geo(), m); me.name = 'banners'; return me;
  }
}

/** Butterflies wandering around anchors [[x,y,z,range]]. */
export function butterflies(anchors, cols, size = 0.28) {
  const R = rng(31), A = [], B = [], C = [];
  const n = Math.min(anchors.length, count(anchors.length, 6));
  for (let i = 0; i < n; i++) { const a = anchors[i]; A.push(...a); B.push(R(), R(), R(), size * (0.8 + R() * 0.5)); C.push(...rgb(cols[i % cols.length]), 1); }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0, 0, -1, 0, -1, -1, 0, -1, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  [['iA', A], ['iB', B], ['iC', C]].forEach(([k, v]) => g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(v), 4)));
  g.instanceCount = n;
  return fxMesh(g, shader({
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; varying vec2 vQ; varying vec3 vC; varying vec3 vW;
      vec3 path(float t){ float s=iB.x*40.; return iA.xyz + vec3(sin(t*.5+s)+.4*sin(t*1.3+s*2.), .35*sin(t*.9+s*3.)+.08*sin(t*7.+s), cos(t*.43+s*1.7)+.4*cos(t*1.1+s))*vec3(iA.w, iA.w*.6, iA.w); }
      void main(){
        float t = uTime*(.7+iB.y*.5);
        vec3 p = path(t), f = path(t+.1)-p; f.y=0.; f=normalize(f+1e-4);
        vec3 sd = vec3(-f.z,0.,f.x);
        float fl = .15+1.1*(.5+.5*sin(uTime*(13.+iB.z*6.)+iB.x*20.));
        float x = position.x;
        vec3 o = sd*x*cos(fl) + vec3(0.,abs(x)*sin(fl),0.) + f*position.y*.8;
        vW = p + o*iB.w*smoothstep(1.,3.,distance(p,cameraPosition));
        vQ = vec2(abs(x), position.y);
        vC = iC.rgb*(uAmbSky*1.2+uSunCol*.8);
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec3 vC; varying vec3 vW;
      void main(){
        float a = length((vQ-vec2(.5,.35))*vec2(1.,1.05))-.5;
        float b = length((vQ-vec2(.36,-.42))*vec2(1.1,1.))-.38;
        float d = min(a,b); if (d>0.) discard;
        vec3 c = mix(vC, vC*.15, smoothstep(-.14,-.08,d));
        c = mix(c, vec3(1.2), (1.-smoothstep(.07,.1,length(vQ-vec2(.62,.45))))*.8);
        if (vQ.x<.06) c = vec3(.05);
        gl_FragColor = vec4(hdDim(hdFog(c,vW)),1.);
      }`,
  }), 0);
}

/** The shared spectator crowd, redressed. teams: [[hex,...],...]; modes: weights for [plain, pom, stick, hat]. */
export function crowd(seats, excite, { teams, acc, modes = [0.6, 0.1, 0.1, 0.2], scale = 1.3 }) {
  const root = createCrowd(seats, excite, scale), R = rng(5), pick = (a) => rgb(a[Math.floor(R() * a.length)]);
  root.name = 'crowd';
  for (const m of root.children) {
    const g = m.geometry.attributes, S = g.iShirt.array, Ac = g.iAcc.array, I = g.iA.array;
    for (let i = 0; i < m.count; i++) {
      const team = teams[Math.floor(((I[i * 4 + 1] + 7) * 2.2)) % teams.length];
      S.set(pick(team), i * 3); Ac.set(pick(acc), i * 3);
      let r = R(), k = 0; while (k < 3 && r > modes[k]) r -= modes[k++];
      I[i * 4 + 2] = k;
    }
  }
  return root;
}
