import * as THREE from 'three';
import { shader, QUALITY } from '../../shared.js';
import { rng } from '../../../core.js';
import { strokeTex, foamTex } from '../../water/textures.js';

// Merged, GPU-animated water effects: cascades, fountain jets, spray, mist, sparkles and light shafts.
const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, forceSinglePass: true };

// Shared choreography for dancing jets: height factor for a jet with phase ph.
const DANCE = /* glsl */`
uniform float uExcite;
float dance(float ph, float amt){
  float w = sin(uTime*.9 - ph)*.5+.5;
  float w2 = sin(uTime*.37 + ph*.5)*.5+.5;
  float k = mix(.45, 1., smoothstep(.1,.9,w*.7+w2*.3));
  return mix(1., k, amt) + uExcite*.25*amt;
}`;

const clampN = (v, a, b) => Math.max(a, Math.min(b, v));

class Buf {
  constructor(attrs) { this.attrs = attrs; this.d = {}; for (const k in attrs) this.d[k] = []; this.i = []; this.n = 0; }
  v(o) { for (const k in this.attrs) this.d[k].push(...o[k]); return this.n++; }
  grid(nu, nv, f) {
    const b = this.n;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) this.v(f(i / nu, j / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; this.i.push(a, a + 1, c, a + 1, c + 1, c); }
  }
  geo() {
    const g = new THREE.BufferGeometry();
    for (const k in this.attrs) g.setAttribute(k, new THREE.Float32BufferAttribute(this.d[k], this.attrs[k]));
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}

export class WaterFX {
  constructor(seed = 5) {
    this.R = rng(seed);
    this.excite = { value: 0 };
    this.sheets = new Buf({ position: 3, aUv: 2, aI: 4 });
    this.jets = new Buf({ position: 3, aB: 3, aC: 4, aD: 4 });
    this.parts = { A: [], B: [], C: [] };
    this.shafts = new Buf({ position: 3, aE: 3, aI: 4 });
    this.churn = [];
  }
  r(a = 0, b = 1) { return a + (b - a) * this.R(); }
  n(k) { return Math.max(1, Math.round(k * QUALITY.k)); }

  /** Falling sheet. (x,top,z) lip center, (dx,dz) flow direction. */
  fall(x, top, z, dx, dz, w, bottom, o = {}) {
    const reach = o.reach ?? (top - bottom) * 0.16, sc = o.scale ?? 1, H = top - bottom, seed = this.r(0, 10);
    const cx = -dz, cz = dx, spread = o.spread ?? 0.08, bow = o.bow ?? w * 0.03;
    const rows = 14, cols = Math.max(4, Math.min(12, Math.round(w / sc)));
    const layer = (kind, off, wk) => this.sheets.grid(cols, rows, (u, v) => {
      const e = u * 2 - 1, t = v * v * 0.6 + v * 0.4;
      const f = reach * Math.sqrt(t) + off + bow * (1 - e * e) * (0.3 + t);
      const a = e * w * 0.5 * wk * (1 + spread * t);
      return { position: [x + dx * f + cx * a, top - H * t - (t >= 1 ? 0.1 : 0), z + dz * f + cz * a], aUv: [a / sc + seed * 7, Math.sqrt(t) * Math.sqrt(H / sc) * 0.62], aI: [e, t, seed, kind] };
    });
    layer(0, 0, 1);
    if (!QUALITY.low && o.veil !== false) layer(1, 0.18 * sc, 0.94);
    const lx = x + dx * reach, lz = z + dz * reach;
    // splash tongues
    if (o.splash !== false) {
      const sh = Math.min(H * 0.22, 2.6 * sc) * (o.splashK ?? 1);
      this.sheets.grid(cols, 3, (u, v) => {
        const e = u * 2 - 1, a = e * w * 0.58, f = 0.5 * sc + v * 0.7 * sc + bow * (1 - e * e);
        return { position: [lx + dx * f + cx * a, bottom - 0.05 + v * sh * (1 - 0.6 * e * e), lz + dz * f + cz * a], aUv: [a / sc + seed * 3, v], aI: [e, v, seed, 2] };
      });
    }
    this.churn.push({ x: lx, z: lz, dx, dz, hw: w * 0.5, r: (o.churn ?? 4) * sc });
    const nm = this.n((o.mist ?? 10) * Math.max(0.6, Math.min(2, w / (5 * sc))));
    for (let i = 0; i < nm; i++) { const a = this.r(-0.5, 0.5) * w; this.mist(lx + cx * a + dx * 0.6 * sc, bottom + 0.3 * sc, lz + cz * a + dz * 0.6 * sc, [dx * 1.6 * sc + cx * a * 0.1, this.r(0.8, 2.2) * sc, dz * 1.6 * sc + cz * a * 0.1], this.r(1.1, 2.0) * sc * (o.mistK ?? 1)); }
    const nd = this.n((o.drops ?? 30) * Math.max(0.5, Math.min(2, w / (5 * sc))));
    for (let i = 0; i < nd; i++) { const a = this.r(-0.5, 0.5) * w, s = this.r(0.5, 2.5) * sc; this.drop(lx + cx * a, bottom, lz + cz * a, [dx * s + cx * this.r(-1, 1) * sc, this.r(2, 5) * Math.sqrt(sc), dz * s + cz * this.r(-1, 1) * sc], 0.07 * sc); }
    return [lx, lz];
  }

  /** Curved falling sheet around (x,z): lip radius r, centered on angle a, spanning `arc`. Flows outward. */
  arcFall(x, top, z, r, a, arc, bottom, o = {}) {
    const H = top - bottom, reach = o.reach ?? H * 0.18, sc = o.scale ?? 1, seed = this.r(0, 10), w = r * arc;
    const cols = Math.max(8, Math.min(28, Math.round(w / sc)));
    const layer = (kind, off, wk) => this.sheets.grid(cols, 12, (u, v) => {
      const e = u * 2 - 1, t = v * v * 0.6 + v * 0.4, an = a + e * arc * 0.5 * wk * (1 + 0.04 * t), rr = r + reach * Math.sqrt(t) + off;
      return { position: [x + Math.cos(an) * rr, top - H * t - (t >= 1 ? 0.1 : 0), z + Math.sin(an) * rr], aUv: [(e * w) / 2 / sc + seed * 7, Math.sqrt((t * H) / sc) * 0.62], aI: [e, t, seed, kind] };
    });
    layer(0, 0, 1);
    if (!QUALITY.low) {
      layer(1, 0.18 * sc, 0.94);
      const ns = Math.round(clampN(w / sc / 2, 2, 7));
      for (let i = 0; i < ns; i++) {
        const c0 = a + (((i + 0.2 + this.r(0, 0.6)) / ns) - 0.5) * arc * 0.8, hw = this.r(0.5, 1.1) * sc, off = this.r(0.3, 0.6) * sc, sd = this.r(0, 10);
        this.sheets.grid(2, 10, (u, v) => {
          const e = u * 2 - 1, t = v * v * 0.6 + v * 0.4, an = c0 + (e * hw * (1 + t * 0.3)) / r, rr = r + reach * Math.sqrt(t) + off * (0.3 + t);
          return { position: [x + Math.cos(an) * rr, top - H * t, z + Math.sin(an) * rr], aUv: [(e * hw) / sc + sd * 7, Math.sqrt((t * H) / sc) * 0.62], aI: [e, t, sd, 4] };
        });
      }
    }
    const L = r + reach, sh = Math.min(H * 0.25, 2.4 * sc) * (o.splashK ?? 1);
    this.sheets.grid(cols, 3, (u, v) => {
      const e = u * 2 - 1, an = a + e * arc * 0.56, rr = L + (0.4 + v * 0.6) * sc;
      return { position: [x + Math.cos(an) * rr, bottom - 0.05 + v * sh * (1 - 0.6 * e * e), z + Math.sin(an) * rr], aUv: [(e * w) / 2 / sc + seed * 3, v], aI: [e, v, seed, 2] };
    });
    const at = (e, rr) => [x + Math.cos(a + e * arc * 0.5) * rr, z + Math.sin(a + e * arc * 0.5) * rr];
    const nc = Math.max(2, Math.ceil(w / (2.5 * sc)));
    if (o.churn !== 0) for (let i = 0; i < nc; i++) { const [cx, cz] = at(((i + 0.5) / nc) * 2 - 1, L); this.churn.push({ x: cx, z: cz, r: (o.churn ?? 4) * sc }); }
    for (let i = 0; i < this.n(o.mist ?? 12); i++) { const e = this.r(-1, 1), [cx, cz] = at(e, L + 0.5 * sc), an = a + e * arc * 0.5; this.mist(cx, bottom + 0.3 * sc, cz, [Math.cos(an) * 1.5 * sc, this.r(0.8, 2) * sc, Math.sin(an) * 1.5 * sc], this.r(1.1, 1.9) * sc); }
    for (let i = 0; i < this.n(o.drops ?? 36); i++) { const e = this.r(-1, 1), [cx, cz] = at(e, L), an = a + e * arc * 0.5, s = this.r(0.5, 2.5) * sc; this.drop([cx, bottom, cz], [Math.cos(an) * s, this.r(2, 5) * Math.sqrt(sc), Math.sin(an) * s], 0.07 * sc); }
  }

  /** Round curtain spilling off a bowl rim. */
  curtain(x, top, z, r, bottom, o = {}) {
    const reach = o.reach ?? 0.5, sc = o.scale ?? 0.6, H = top - bottom, seed = this.r(0, 10), circ = r * 6.283;
    this.sheets.grid(o.seg ?? 28, 8, (u, v) => {
      const t = v * v * 0.5 + v * 0.5, a = u * Math.PI * 2, rr = r + reach * Math.sqrt(t);
      return { position: [x + Math.cos(a) * rr, top - H * t, z + Math.sin(a) * rr], aUv: [(u * circ) / sc + seed, Math.sqrt((t * H) / sc) * 0.62], aI: [0, t, seed, 3] };
    });
    if (o.churn !== 0) this.churn.push({ x, z, r0: r + reach, r: o.churn ?? 1.6 });
  }

  /** Ballistic jet from a to b with apex `lift` above the chord. */
  jet(a, b, lift, rad, o = {}) {
    const ph = o.ph ?? 0, amt = o.amt ?? 0, seed = this.r();
    const rows = o.rows ?? 14, sides = 6;
    this.jets.grid(sides, rows, (u, v) => ({ position: a, aB: b, aC: [v, u * 6.2832, lift, rad], aD: [ph, amt, seed, 0] }));
    if (o.churn !== 0) this.churn.push({ x: b[0], z: b[2], r: o.churn ?? rad * 9 });
    const nd = this.n(o.drops ?? 8);
    for (let i = 0; i < nd; i++) { const an = this.r(0, 6.28), s = this.r(0.3, 1.2) * (0.5 + rad * 5); this.drop(b[0], b[1], b[2], [Math.cos(an) * s, this.r(1.2, 3) * (0.6 + rad * 3), Math.sin(an) * s], rad * 0.45); }
  }
  /** Vertical plume. */
  plume(x, y, z, h, rad, o = {}) {
    const ph = o.ph ?? 0, amt = o.amt ?? 0, seed = this.r();
    this.jets.grid(8, 10, (u, v) => ({ position: [x, y, z], aB: [x, y + h, z], aC: [v, u * 6.2832, 0, rad], aD: [ph, amt, seed, 1] }));
    if (o.churn !== 0) this.churn.push({ x, z, r: o.churn ?? rad * 7 });
    const nd = this.n(o.drops ?? 24);
    for (let i = 0; i < nd; i++) { const an = this.r(0, 6.28), s = this.r(0.4, 1.4) * Math.sqrt(h) * 0.5; this.part([x, y, z], 4, [Math.cos(an) * s, h, Math.sin(an) * s], rad * 0.28, [ph, amt, this.r(), this.r(0.7, 1.1)]); }
    if (o.mist !== 0) for (let i = 0; i < this.n(o.mist ?? 3); i++) this.mist(x, y + rad, z, [this.r(-1, 1) * rad * 3, h * 0.25, this.r(-1, 1) * rad * 3], rad * 4);
  }

  part(p, kind, vel, size, c) { this.parts.A.push(p[0], p[1], p[2], kind); this.parts.B.push(vel[0], vel[1], vel[2], size); this.parts.C.push(...c); }
  drop(p, v, s) { this.part(p, 0, v, s * this.r(0.6, 1.3), [0, 0, this.r(), this.r(0.8, 1.2)]); }
  mist(x, y, z, v, s) { this.part([x, y, z], 1, v, s, [0, 0, this.r(), this.r(0.7, 1.3)]); }
  /** Twinkling star. */
  star(x, y, z, s, tint = 0) { this.part([x, y, z], 2, [0, 0, 0], s, [tint, 0, this.r(), this.r(0.5, 1.2)]); }
  /** Drifting mote or bubble. */
  mote(x, y, z, s, rise = 4, kind = 3) { this.part([x, y, z], kind, [this.r(-1, 1), rise, this.r(-1, 1)], s, [0, 0, this.r(), this.r(0.6, 1.4)]); }
  halo(x, y, z, s, tint = 0, k = 1) { this.part([x, y, z], 6, [k, 0, 0], s, [tint, 0, this.r(), 1]); }
  petal(x, y, z, s, fall = 8) { this.part([x, y, z], 7, [this.r(1, 4), fall, this.r(-1, 3)], s, [0, 0, this.r(), this.r(0.6, 1.2)]); }

  /** Soft light beam from a to b. */
  shaft(a, b, w0, w1, k = 1) {
    const seed = this.r(0, 10);
    this.shafts.grid(1, 1, (u, v) => ({ position: a, aE: b, aI: [u * 2 - 1, v, (w0 + (w1 - w0) * v), k + Math.floor(seed) * 10] }));
  }

  churnAt(x, z) {
    let c = 0;
    for (const s of this.churn) {
      const ox = x - s.x, oz = z - s.z; let d;
      if (s.hw) { const a = ox * s.dx + oz * s.dz, b = Math.abs(-ox * s.dz + oz * s.dx); d = Math.hypot(a < 0 ? a * 2 : a * 0.8, Math.max(0, b - s.hw * 0.85)); }
      else d = Math.max(0, Math.hypot(ox, oz) - (s.r0 || 0));
      if (d < s.r) c = Math.max(c, 1 - d / s.r);
    }
    return c;
  }

  build(o = {}) {
    const g = new THREE.Group(); g.name = 'aqua-fx';
    const tex = { uStroke: { value: strokeTex() }, uFoam: { value: foamTex() }, uExcite: this.excite, uGain: { value: o.gain ?? 1 } };
    const add = (geo, m, order, refl = true) => { const me = new THREE.Mesh(geo, m); me.frustumCulled = false; me.renderOrder = order; if (!refl) me.userData.noReflect = true; g.add(me); return me; };
    const LIT = `vec3 lit = (uAmbSky*1.05 + uSunCol*.62)*uGain; vec3 foamL = (uAmbSky*1.1 + uSunCol*.8)*uGain;`;

    if (this.sheets.n) add(this.sheets.geo(), shader({
      ...PREMUL, side: THREE.DoubleSide, uniforms: tex,
      vertexShader: `attribute vec2 aUv; attribute vec4 aI; varying vec2 vU; varying vec4 vI; varying vec3 vW;
        void main(){ vU=aUv; vI=aI; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      fragmentShader: `uniform sampler2D uStroke; uniform sampler2D uFoam; varying vec2 vU; varying vec4 vI; varying vec3 vW;
        uniform float uGain; void main(){ ${LIT}
          float e=abs(vI.x), f=vI.y, kind=vI.w, X=vU.x, Y=vU.y;
          vec3 deep=vec3(.015,.17,.60), mid=vec3(.04,.42,.84), light=vec3(.32,.74,1.);
          vec3 c; float a;
          if (kind>1.5 && kind<2.5) {
            vec4 q1=texture2D(uStroke, vec2(X/5., f*.5-uTime*.6)); vec4 q2=texture2D(uFoam, vec2(X/4., f*.4-uTime*.5));
            float m=(1.-f)*1.1+(q1.r*.5+q1.g*.5+q2.b*.5)*.8-.5;
            a=smoothstep(.4,.65,m)*smoothstep(1.,.7,e)*.85;
            c=mix(foamL*vec3(.75,.9,1.),foamL*1.05,smoothstep(.1,.6,f+q2.r*.3));
          } else {
            vec4 colm=texture2D(uStroke, vec2(X/8., Y*.12-uTime*.05));
            float sw=(colm.a-.5)*.06;
            vec4 s1=texture2D(uStroke, vec2(X/8.+sw, Y*.62-uTime*.62));
            vec4 s2=texture2D(uStroke, vec2(X/6.+.41-sw, Y*.75-uTime*.9));
            vec4 s3=texture2D(uStroke, vec2(X/9.+.2, Y*.36-uTime*.33));
            float grad=smoothstep(.05,1.,f);
            if (kind<.5) {
              c=mix(deep,mid,clamp(.2+(colm.a-.5)*1.4+grad*.55,0.,1.));
              c=mix(c,light,clamp(smoothstep(.35,.95,s1.r)*.45+grad*.15,0.,1.));
              float stream=sin(X*1.9+colm.a*2.5)*.5+.5;
              c*=lit*.92*mix(1.08,.8,smoothstep(.55,1.,e))*mix(.78,1.1,stream);
              float w=max(max(smoothstep(.5,.72,s1.g*(.6+grad*.45+stream*.15))*.85, smoothstep(.55,.78,s2.g*(.55+grad*.5))*.5), smoothstep(.45,.75,s2.b)*.5);
              w=max(w, smoothstep(.7,.95,s3.a*.4+grad*.45+s3.r*.2)*.5);
              c=mix(c,foamL,clamp(w,0.,1.));
              c=mix(c,foamL*1.15,(1.-smoothstep(0.,.03,f))*.7);
              c=mix(c,foamL,smoothstep(.84,1.04,f+(colm.a-.5)*.3+s1.g*.08));
              a=(1.-smoothstep(.9,.99,e+(colm.a-.5)*.12+(1.-s1.r)*.05*f))*.97;
            } else if (kind>3.5) {
              float shape=1.-e*e, m=(s1.r*.6+s2.g*.5+s1.a*.3)*shape+shape*.25;
              a=smoothstep(.45,.62,m)*.5*smoothstep(.15,.4,f);
              c=mix(light*lit*1.15,foamL*1.05,smoothstep(.6,.85,m+f*.15));
            } else if (kind<1.5) {
              float m=smoothstep(.3,.8,s1.r), m2=smoothstep(.45,.7,s2.g);
              a=(m*.1+m2*.35)*smoothstep(1.,.6,e)*(.4+.6*f)*smoothstep(0.,.1,f);
              c=mix(light*lit*1.1,foamL*1.05,m2);
            } else {
              vec4 c1=texture2D(uStroke, vec2(X/3., Y*.5-uTime*.7)); vec4 c2=texture2D(uFoam, vec2(X/4., Y*.8-uTime*1.1));
              float m=c1.r*.4+c1.g*.35+c2.b*.5;
              a=clamp(.5+smoothstep(.4,.9,m)*.35+grad*.15,0.,.92);
              c=mix(mix(mid,light,.55+grad*.3)*lit*1.1, foamL*1.05, clamp(smoothstep(.6,1.1,m)*.7+(1.-smoothstep(0.,.06,f))+smoothstep(.8,1.,f),0.,1.));
            }
          }
          if (a<.01) discard;
          gl_FragColor=vec4(hdDim(hdFog(c,vW))*a,a);
        }`,
    }), 2);

    if (this.jets.n) add(this.jets.geo(), shader({
      ...PREMUL, side: THREE.FrontSide, uniforms: tex,
      vertexShader: `${DANCE}
        attribute vec3 aB; attribute vec4 aC; attribute vec4 aD; varying vec4 vI; varying vec3 vN; varying vec3 vW; varying float vL;
        vec3 at(float t, float k){ vec3 p=mix(position,aB,t); if(aD.w>.5) p.y=position.y+(aB.y-position.y)*t*k; else p.y+=aC.z*4.*t*(1.-t)*k; return p; }
        void main(){
          float t=aC.x, k=dance(aD.x,aD.y);
          if(aD.w>1.5){
            float h=(aB.y-position.y)*k, sp=aC.w*2.+h*.16;
            float rr=sp*sqrt(t)+aC.w*.6;
            vec2 d=vec2(cos(aC.y),sin(aC.y));
            vW=position+vec3(d.x*rr, h*(.97-t*t*.97), d.y*rr);
            vN=normalize(vec3(d.x, sp/(2.*max(t,.1)*h+1e-3)*.5, d.y));
            vI=vec4(t,aC.y/6.2832,aD.z,2.); vL=h;
            gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); return;
          }
          vec3 c=at(t,k), T=normalize(at(min(t+.02,1.),k)-at(max(t-.02,0.),k)+vec3(0.,1e-5,0.));
          vec3 ref=abs(T.y)>.95?vec3(1,0,0):vec3(0,1,0);
          vec3 S=normalize(cross(T,ref)), Bv=cross(T,S);
          vec3 n=S*cos(aC.y)+Bv*sin(aC.y);
          float r=aC.w;
          if(aD.w>.5){ r*=mix(1.,2.2,pow(t,1.6))*(1.-smoothstep(.75,1.,t)*.75); c.xz+=vec2(sin(uTime*3.+t*5.+aD.z*9.),cos(uTime*2.6+t*4.))*aC.w*.25*t; }
          else r*=mix(.8,1.7,t);
          r*=1.+.12*sin(t*20.-uTime*9.+aD.z*20.);
          vW=c+n*r; vN=n; vI=vec4(t,aC.y/6.2832,aD.z,aD.w); vL=length(aB-position)+aC.z;
          gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
        }`,
      fragmentShader: `uniform sampler2D uStroke; uniform sampler2D uFoam; varying vec4 vI; varying vec3 vN; varying vec3 vW; varying float vL;
        uniform float uGain; void main(){ ${LIT}
          vec3 N=normalize(vN), V=normalize(cameraPosition-vW);
          float nv=abs(dot(N,V)), t=vI.x;
          float L=clamp(vL/6.,.6,3.);
          vec4 s=texture2D(uStroke, vec2(vI.y+vI.z, t*L*.5-uTime*.9));
          vec4 q=texture2D(uFoam, vec2(vI.y*.5+vI.z, t*L*.8-uTime*1.3));
          float m=s.r*.4+s.g*.5+q.b*.5;
          if(vI.w>1.5){
            vec4 u1=texture2D(uStroke, vec2(vI.y*2.+vI.z, t*.6-uTime*.8));
            float mm=u1.r*.5+u1.g*.6+u1.b*.4+q.b*.3;
            float aa=smoothstep(.35,.8,mm+ (1.-t)*.25)*smoothstep(0.,.08,t)*(1.-smoothstep(.55,1.,t))*.6*smoothstep(0.,.5,nv);
            if(aa<.01) discard;
            vec3 cc=mix(vec3(.35,.78,1.)*lit*1.1, foamL*1.05, smoothstep(.5,1.,mm));
            gl_FragColor=vec4(hdDim(hdFog(cc,vW))*aa,aa); return;
          }
          float body=smoothstep(.05,.6,nv+(m-.5)*.5);
          float a=body*mix(.8,.95,t);
          if(vI.w>.5) a*=(1.-smoothstep(.55,.98,t+(q.r-.5)*.5+(s.g-.3)*.2))*.92;
          else a*=smoothstep(0.,.03,t);
          float l=.75+.35*smoothstep(-.2,.6,dot(N,uSunDir));
          vec3 c=mix(vec3(.12,.62,.95)*lit*1.15, foamL*1.08, clamp(smoothstep(.45,.95,m)*.6+t*.45+(1.-nv)*.35,0.,1.))*l;
          c+=vec3(.1,.35,.45)*(1.-t)*.6;
          if(a<.01) discard;
          gl_FragColor=vec4(hdDim(hdFog(c,vW))*a,a);
        }`,
    }), 3);

    const np = this.parts.A.length / 4;
    if (np) {
      const q = new THREE.PlaneGeometry(2, 2), geo = new THREE.InstancedBufferGeometry();
      geo.index = q.index; geo.setAttribute('position', q.attributes.position);
      for (const k of ['A', 'B', 'C']) geo.setAttribute('i' + k, new THREE.InstancedBufferAttribute(new Float32Array(this.parts[k]), 4));
      geo.instanceCount = np;
      add(geo, shader({
        ...PREMUL, uniforms: { ...tex, uMist: { value: o.mist ?? 0.4 } },
        vertexShader: `${DANCE}
          attribute vec4 iA; attribute vec4 iB; attribute vec4 iC;
          varying vec2 vQ; varying vec4 vI; varying vec3 vW; varying float vA;
          void main(){
            float kind=iA.w, seed=iC.z, sp=iC.w, s=iB.w, a=1.;
            vec3 c=iA.xyz; vec2 st=vec2(1.);
            if(kind<.5){ float T=2.*iB.y/9.8; float k=fract(uTime*sp/max(T*1.3,.3)+seed*7.); float t=k*T; c+=iB.xyz*t; c.y-=4.9*t*t; a=smoothstep(0.,.1,k)*(1.-smoothstep(.8,1.,k)); st=vec2(.8,1.3); }
            else if(kind<1.5){ float k=fract(uTime*.28*sp+seed); c+=iB.xyz*k; s*=.5+k*.9; a=sin(k*3.14159); }
            else if(kind<2.5){ float l=uTime*.45*sp+seed*13.; float k=fract(l); float on=step(.45,fract(sin(floor(l)*12.9+seed*78.)*437.5)); a=pow(max(sin(k*3.14159),0.),3.)*on; s*=.4+.6*a; }
            else if(kind<3.5 || (kind>4.5&&kind<5.5)){ float k=fract(uTime*.06*sp+seed); c.y+=iB.y*k; c.x+=sin(uTime*.7+seed*30.)*.4+iB.x*k; c.z+=cos(uTime*.6+seed*20.)*.4+iB.z*k; a=sin(k*3.14159); if(kind<3.5) a*=.5+.5*sin(uTime*2.+seed*50.); }
            else if(kind<4.5){ float d=dance(iC.x,iC.y); float k=fract(uTime*.8*sp+seed*5.); float h=iB.y*d; float T=sqrt(2.*max(h,.1)/9.8)*.8; float t=k*T; c.y+=h*.92-4.9*t*t; c.xz+=iB.xz*t; a=smoothstep(0.,.1,k)*(1.-smoothstep(.7,1.,k)); st=vec2(.8,1.4); }
            else if(kind<6.5){ a=iB.x*(.85+.15*sin(uTime*1.7+seed*20.)); }
            else { float k=fract(uTime*.07*sp+seed); c+=vec3(iB.x*k+sin(uTime*1.3+seed*40.)*.5,-iB.y*k,iB.z*k); a=sin(k*3.14159); st=vec2(1.,.35+.5*abs(sin(uTime*2.+seed*30.))); }
            vec4 mv=viewMatrix*vec4(c,1.);
            float d=-mv.z;
            a*=smoothstep(1.5,5.,d);
            if(kind<.5||(kind>3.5&&kind<4.5)) s=max(s,d*.0016);
            mv.xy+=position.xy*s*st;
            vQ=position.xy; vI=vec4(kind,seed,iC.x,0.); vW=c; vA=a;
            gl_Position=projectionMatrix*mv;
          }`,
        fragmentShader: `uniform float uMist; varying vec2 vQ; varying vec4 vI; varying vec3 vW; varying float vA;
          uniform float uGain; void main(){ ${LIT}
            float kind=vI.x, r=length(vQ); vec3 c=vec3(0.); float a=0.;
            vec3 tint=vI.z<.5?vec3(.75,.95,1.):vI.z<1.5?vec3(1.,.8,.5):vI.z<2.5?vec3(.3,.85,1.):vec3(1.,.6,.8);
            if(r>1.) discard;
            if(kind<.5||(kind>3.5&&kind<4.5)){ a=smoothstep(1.,.5,r)*vA*.9; c=foamL*1.15*a; }
            else if(kind<1.5){ float n=texture2D(uNoise,vQ*.25+vI.y*3.+uTime*.02).r; a=smoothstep(1.,.1,r+(n-.5)*.6)*smoothstep(1.,.8,r)*vA*uMist; c=mix(foamL*vec3(.8,.92,1.),foamL*1.05,vQ.y*.5+.5)*a; }
            else if(kind<2.5){ vec2 q=abs(vQ); float st=max(0.,1.-(q.x*9.+q.y))+max(0.,1.-(q.y*9.+q.x)); c=tint*(st*st*3.+exp(-r*7.)*1.5)*vA*2.; }
            else if(kind<3.5){ c=vec3(.7,.95,1.)*pow(1.-r,2.)*vA*1.6; }
            else if(kind<5.5){ float rim=smoothstep(.6,.95,r)*smoothstep(1.,.93,r); float hl=smoothstep(.25,.1,length(vQ-vec2(-.35,.4))); a=(rim*.5+.06+hl*.8)*vA; c=mix(vec3(.6,.9,1.),vec3(1.,.8,.95),vQ.y*.5+.5)*a*1.3; a*=.5; }
            else if(kind<6.5){ c=tint*pow(1.-r,2.5)*vA*.5; }
            else { a=smoothstep(1.,.7,r)*min(1.,vA*2.); c=vec3(1.,.55,.7)*lit*1.1*a; }
            float fog=exp(-length(vW-cameraPosition)*uFogDensity);
            gl_FragColor=vec4(hdDim(c)*mix(.5,1.,fog),a);
          }`,
      }), 6, false);
    }

    if (this.shafts.n) add(this.shafts.geo(), shader({
      ...PREMUL, side: THREE.DoubleSide, uniforms: { uCol: { value: new THREE.Color(...(o.shaftCol || [1.0, 0.93, 0.78])) }, uK: { value: o.shaft ?? 0.12 } },
      vertexShader: `attribute vec3 aE; attribute vec4 aI; varying vec3 vI; varying float vK;
        void main(){ vec3 c=mix(position,aE,aI.y); vec3 ax=normalize(aE-position); vec3 V=normalize(cameraPosition-c);
          vec3 S=normalize(cross(ax,V)+1e-5); vec3 w=c+S*aI.x*aI.z;
          float seed=floor(aI.w/10.); vI=vec3(aI.x,aI.y,seed); vK=(aI.w-seed*10.)*(1.-smoothstep(.75,.98,abs(dot(ax,V))))*smoothstep(2.,10.,length(cameraPosition-c));
          gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `uniform vec3 uCol; uniform float uK; varying vec3 vI; varying float vK;
        void main(){ float x=1.-abs(vI.x); float prof=x*x*(3.-2.*x); prof*=prof;
          float st=texture2D(uNoise,vec2(vI.x*.35+vI.z*.37+uTime*.006, vI.z*.11)).r;
          float along=smoothstep(0.,.3,vI.y)*(1.-smoothstep(.5,1.,vI.y));
          float k=prof*along*(.35+1.1*st)*vK*uK*(.85+.15*sin(uTime*.5+vI.z*3.));
          gl_FragColor=vec4(uCol*k*(1.-uDim*.8),0.); }`,
    }), 7, false);
    return g;
  }
}

/** Glazing that shows a painted sky with drifting clouds. uv in pane units; aG = (panes per unit x, y, brightness, 0). */
export function glassMesh(B, o = {}) {
  const m = shader({
    side: THREE.DoubleSide,
    uniforms: { uGain: { value: o.gain ?? 1.15 }, uBar: { value: new THREE.Color(o.bar ?? 0xf2ece0) }, uOut: { value: o.outside ?? 0 } },
    vertexShader: `attribute vec2 aUv; attribute vec4 aG; varying vec2 vU; varying vec4 vG; varying vec3 vW;
      void main(){ vU=aUv; vG=aG; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `uniform float uGain; uniform vec3 uBar; uniform float uOut; varying vec2 vU; varying vec4 vG; varying vec3 vW;
      void main(){
        vec3 D=normalize(vW-cameraPosition);
        float h=clamp(D.y,0.,1.);
        vec3 c=mix(vec3(.62,.86,1.), vec3(.10,.42,.92), pow(h,.6));
        vec2 uv=D.xz/(max(D.y,0.)+.25);
        float cl=texture2D(uNoise,uv*.16+vec2(uTime*.004,0.)).r*.7+texture2D(uNoise,uv*.45+uTime*.003).g*.3;
        float cov=smoothstep(.5,.62,cl)*smoothstep(-.02,.12,D.y);
        c=mix(c, mix(vec3(.75,.82,.98),vec3(1.1,1.08,1.05),smoothstep(.55,.75,cl)), cov*.9);
        if(uOut>0.){ // treetops beyond the windows
          float az=atan(D.z,D.x);
          float tr=texture2D(uNoise,vec2(az*.8,.3)).r*.16+texture2D(uNoise,vec2(az*3.,.7)).g*.05;
          float tree=smoothstep(.01,-.01,D.y-tr+.04);
          float bl=smoothstep(.5,.6,texture2D(uNoise,vec2(az*2.,.1)).g);
          vec3 tc=mix(vec3(.22,.5,.32),vec3(.95,.62,.75),bl)*(.75+.5*texture2D(uNoise,vec2(az*4.,D.y*3.)).b);
          c=mix(c,mix(tc,vec3(.7,.88,1.),.35),tree*uOut);
        }
        float s=max(dot(D,uSunDir),0.);
        c+=uSunCol*(pow(s,6.)*.35+pow(s,60.)*1.5);
        if(vG.z<0.){
          // stained glass rose: vU in -1..1
          float r=length(vU), an=atan(vU.y,vU.x)/6.2832+.5;
          float ring=floor(r*4.), n=8.+ring*4.;
          vec2 g=vec2(an*n+ring*.5, r*4.), f=fract(g);
          float hh=hdHash(vec2(mod(floor(g.x),n),ring));
          float alt=mod(floor(g.x),2.);
          vec3 pal=ring<2.?(alt<.5?vec3(.1,.8,1.):vec3(.1,.5,1.)):ring<3.?(alt<.5?vec3(.08,.3,1.):vec3(1.,.65,.15)):(alt<.5?vec3(.1,.7,.9):vec3(.2,.35,1.));
          if(ring<1.) pal=vec3(1.,.8,.4);
          float pet=abs(f.x-.5)*2.;
          vec3 sc2=pal*(.7+.6*(1.-abs(f.y-.5)*2.))*(.85+.25*sin(uTime*.8+hh*20.));
          sc2+=vec3(1.,.9,.7)*pow(max(0.,1.-r),2.)*.8;
          float w=fwidth(r)*4.+.01;
          float lead=max(1.-smoothstep(.04,.04+w*2.,(.5-abs(f.x-.5))*max(r,.2)*2.5), 1.-smoothstep(.03,.03+w,min(f.y,1.-f.y)));
          lead=max(lead,(1.-smoothstep(.03,.06+w,abs(length((f-.5)*vec2(1.3,1.))-.3)))*.6*step(1.5,pet+1.));
          gl_FragColor=vec4(hdDim(hdFog(mix(sc2*(-vG.z),vec3(.25,.16,.08),lead*.85),vW)),1.); return;
        }
        vec2 g=vU*vG.xy; vec2 id=floor(g), f=fract(g);
        float hh=hdHash(mod(id,97.));
        c*=mix(vec3(.9,1.,1.05),vec3(1.05,1.,.95),hh)*(.92+.14*hh);
        c+=vec3(.12,.14,.15)*smoothstep(.0,.05,fract(vU.x*.7+vU.y*.5+D.x*.3)-.5)*(1.-smoothstep(.6,.65,fract(vU.x*.7+vU.y*.5+D.x*.3)));
        c*=uGain*vG.z;
        vec2 fw=fwidth(g); vec2 e=min(f,1.-f);
        vec2 bw=vec2(vG.w);
        float bar=max(1.-smoothstep(bw.x,bw.x+fw.x*1.5,e.x),1.-smoothstep(bw.y,bw.y+fw.y*1.5,e.y));
        bar*=1.-smoothstep(.15,.5,max(fw.x,fw.y))*.7;
        c=mix(c,uBar*(uAmbSky*1.2+.25),bar);
        gl_FragColor=vec4(hdDim(hdFog(c,vW)),1.);
      }`,
  });
  const me = new THREE.Mesh(B.geo(), m); me.name = 'aqua-glass'; return me;
}
export const glassBuf = () => new Buf({ position: 3, aUv: 2, aG: 4 });
/** Stained-glass rose window. W(x,y) maps local offsets to world. */
export function rose(G, W, r, gain = 1.3, a0 = 0, a1 = Math.PI * 2) {
  G.grid(32, 4, (u, v) => { const a = a0 + (a1 - a0) * u, x = Math.cos(a) * v, y = Math.sin(a) * v; return { position: W(x * r, y * r), aUv: [x, y], aG: [1, 1, -gain, 0] }; });
}
export { Buf, PREMUL };
