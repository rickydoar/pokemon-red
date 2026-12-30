import * as THREE from 'three';
import { clamp, rng } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { detailTextures } from '../../../terrain/bake.js';
import { LAVA_GLSL, floorMat } from './mat.js';
import { BADGE_GLSL } from './kit.js';

// Molten lake, lava falls and the basalt court of the Cinnabar arena.

/** Bakes shore distance (R) and churn (G) for the lake. f(x,z) -> [dist, churn]. */
function bakeShore(half, f) {
  const N = 160, d = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const [s, c] = f(((i + 0.5) / N * 2 - 1) * half, ((j + 0.5) / N * 2 - 1) * half), o = (j * N + i) * 4;
    d[o] = clamp(s / 12, 0, 1) * 255; d[o + 1] = clamp(c, 0, 1) * 255; d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

export function lavaLake({ y, r0, r1, shore, excite, gain = 1 }) {
  const half = r1, T = detailTextures();
  const u = { uShore: { value: bakeShore(half, shore) }, uPaint: { value: T.paint }, uExcite: excite, uCfg: { value: new THREE.Vector2(0.5 / half, gain) }, uPulse: { value: new THREE.Vector4(0, 0, 9, 0) } };
  const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 96, 1).rotateX(-Math.PI / 2), shader({
    uniforms: u,
    vertexShader: 'varying vec3 vW; void main(){ vW = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: LAVA_GLSL + /* glsl */`
      uniform sampler2D uShore; uniform sampler2D uPaint; uniform float uExcite; uniform vec2 uCfg; uniform vec4 uPulse; varying vec3 vW;
      mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
      // x: heat, y: crust
      vec2 flow(vec2 p, float t){
        vec2 w = texture2D(uNoise, p*.018+vec2(t*.01,0.)).rg-.5;
        vec2 q = p+w*7.;
        float big = texture2D(uNoise, q*.022).r;
        float mid = texture2D(uNoise, q*.07+3.1).g;
        float cr = texture2D(uPaint, q*.045).b, cr2 = texture2D(uPaint, q*.11+.4).b;
        float open = smoothstep(.5,.68,big*.75+mid*.35);
        float heat = .18+open*.5+(mid-.5)*.3+smoothstep(.35,.95,cr)*.5*(1.-open*.5)+smoothstep(.6,1.,cr2)*.18;
        return vec2(heat, 1.-open);
      }
      void main(){
        vec2 p = vW.xz; float r = length(p);
        vec2 sh = texture2D(uShore, p*uCfg.x+.5).rg; float sd = sh.r*12., churn = sh.g;
        // the lake turns slowly; two phases keep the swirl from winding up
        float ph = fract(uTime*.04), ph2 = fract(uTime*.04+.5), wgt = abs(ph*2.-1.);
        vec2 f = mix(flow(rot(ph*.25)*p, uTime), flow(rot(ph2*.25)*p+17., uTime), wgt);
        float n = texture2D(uNoise, p*.12+uTime*.02).g;
        float edge = 1.-smoothstep(0., 2.2, sd+(n-.5)*2.2);
        float lap = .5+.5*sin(sd*3.-uTime*1.8+n*4.);
        float h = f.x*.9+edge*(.42+.15*lap)+churn*(.4+.3*n);
        float pr = length(p-uPulse.xy)-uPulse.z*14.;
        h += exp(-pr*pr*.15)*uPulse.w*(1.-smoothstep(0.,2.5,uPulse.z))*.6+uExcite*.12;
        // stepped bands give the painted look
        float hs = mix(h, floor(h*6.+.5)/6., .45);
        vec3 c = mgHeat(hs);
        float crust = (1.-smoothstep(.22,.34,h));
        vec3 rock = vec3(.07,.045,.06)*(.7+.6*n)+vec3(.12,.015,0.)*smoothstep(.1,.3,h);
        c = mix(c, rock, crust*.85)*uCfg.y;
        float d = length(vW-cameraPosition);
        c = mix(c, uFogCol*1.4, (1.-exp(-d*uFogDensity*.7))*.6);
        gl_FragColor = vec4(hdDim(c),1.);
      }`,
  }));
  m.position.y = y; m.name = 'mg-lava';
  return { mesh: m, u, pulse(x, z, s = 1) { if (u.uPulse.value.z > 0.4) u.uPulse.value.set(x, z, 0, Math.min(1.5, s)); }, update(dt) { u.uPulse.value.z = Math.min(9, u.uPulse.value.z + dt); } };
}

/** Collects falling and running lava ribbons into one mesh. */
export class Flows {
  constructor() { this.P = []; this.T = []; this.D = []; this.I = []; this.R = rng(8); }
  grid(nu, nv, f, w, len, kind = 0, gain = 1) {
    const b = this.P.length / 3, sd = this.R() * 10;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; this.P.push(...f(u, v)); this.T.push(u, v); this.D.push(w, len, sd, kind + gain * 0.1); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i; this.I.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); }
  }
  /** Fall from (x,top,z) to `bottom`, pouring toward (dx,dz). */
  fall(x, top, z, bottom, w, dx, dz, reach = 1.5, gain = 1) {
    const H = top - bottom, sx = -dz, sz = dx;
    this.grid(8, 14, (u, v) => {
      const o = Math.sqrt(v) * reach + Math.sin(u * Math.PI) * w * 0.1, ww = w * (0.9 + v * 0.3), l = (u - 0.5) * ww;
      return [x + sx * l + dx * o, top - v * H, z + sz * l + dz * o];
    }, w, H, 0, gain);
  }
  /** Fall spilling around an arc of a drum. Angles in the atan2(z,x) convention. */
  arc(cx, top, cz, r, a0, arc, bottom, reach = 1.2, gain = 1) {
    const H = top - bottom, w = r * arc;
    this.grid(Math.max(6, Math.round(w)), 10, (u, v) => { const a = a0 + u * arc, rr = r + Math.sqrt(v) * reach; return [cx + Math.cos(a) * rr, top - v * H, cz + Math.sin(a) * rr]; }, w, H, 0, gain);
  }
  /** Stream along a path of [x,y,z], `side` giving the sideways direction at t. */
  stream(pts, w, side, gain = 1) {
    const C = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), len = C.getLength();
    this.grid(4, pts.length * 6, (u, v) => {
      const p = C.getPoint(v), s = side(v, p), ww = (typeof w === 'function' ? w(v) : w) * (u - 0.5);
      return [p.x + s[0] * ww, p.y + (s[1] || 0) * ww + Math.sin(u * Math.PI) * 0.1, p.z + s[2] * ww];
    }, typeof w === 'function' ? w(0.5) : w, len, 1, gain);
  }
  build(excite) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2));
    g.setAttribute('aD', new THREE.Float32BufferAttribute(this.D, 4)); g.setIndex(this.I); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, shader({
      side: THREE.DoubleSide, uniforms: { uExcite: excite },
      vertexShader: 'attribute vec4 aD; varying vec2 vU; varying vec4 vD; varying vec3 vW; void main(){ vU=uv; vD=aD; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: LAVA_GLSL + /* glsl */`
        uniform float uExcite; varying vec2 vU; varying vec4 vD; varying vec3 vW;
        void main(){
          float kind = floor(vD.w), gain = fract(vD.w)*10.;
          float sp = kind > .5 ? .12 : .32, sc = kind > .5 ? .5 : 1.;
          vec2 q = vec2(vU.x*vD.x, vU.y*vD.y);
          float s1 = texture2D(uNoise, vec2(q.x*.22*sc+vD.z, q.y*.05*sc-uTime*sp)).r;
          float s2 = texture2D(uNoise, vec2(q.x*.4*sc+vD.z*1.3, q.y*.08*sc-uTime*sp*1.6)).g;
          float s = s1*.6+s2*.4, e = abs(vU.x-.5)*2.;
          if (e+(s1-.5)*.5+(kind < .5 ? (1.-smoothstep(0.,.06,vU.y))*.5 : 0.) > .92) discard;
          float s3 = texture2D(uNoise, vec2(q.x*.9*sc+vD.z*.7, q.y*.12*sc-uTime*sp*2.2)).a;
          float h = .44+(s-.5)*1.3+(s3-.5)*.35-smoothstep(.55,.95,e)*.4;
          if (kind < .5) h += (1.-smoothstep(0.,.1,vU.y))*.3+smoothstep(.8,1.,vU.y+(s2-.5)*.2)*.35;
          h = mix(h, floor(h*6.+.5)/6., .5)+uExcite*.15;
          vec3 c = mgHeat(h)*gain;
          float d = length(vW-cameraPosition);
          c = mix(c, uFogCol*1.4, (1.-exp(-d*uFogDensity*.5))*.5);
          gl_FragColor = vec4(hdDim(c),1.);
        }`,
    }));
    m.name = 'mg-flows'; return m;
  }
}

/** Hexagonal basalt court with molten seams toward the rim. */
export function basaltFloor(F, R, pulse) {
  const m = floorMat(F, 'mg-basalt-floor', /* glsl */`
    vec2 p = vHdW.xz; float r = length(p), aa = max(length(fwidth(p))*.7, .004);
    vec4 n1 = texture2D(uNoise, p*.05), p1 = texture2D(uPaint, p*.11), p2 = texture2D(uPaint, p*.31+.3);
    float ang = atan(p.y,p.x), turn = ang/6.2832+.5;
    // hex tiling
    const float HS = 1.7;
    vec2 hp = p/HS+(n1.rg-.5)*.12;
    vec2 hr = vec2(1.,1.7320508), hh = hr*.5;
    vec2 a = mod(hp,hr)-hh, b = mod(hp-hh,hr)-hh;
    vec2 gv = dot(a,a) < dot(b,b) ? a : b, id = hp-gv;
    vec2 ag = abs(gv); float hd = (.5-max(dot(ag,normalize(hr)),ag.x))*HS;
    float hs = hdHash(floor(id*2.+.5)+40.);
    vec3 c = mix(vec3(.10,.085,.10), vec3(.165,.14,.15), hs);
    c *= (.88+.24*n1.r)*(.9+.2*p1.r)*(.95+.1*p2.a);
    // lighter worn center keeps fighters readable
    c *= mix(1.3,.85,smoothstep(4.,13.,r));
    float fade = 1.-smoothstep(.08,.3,aa);
    c *= 1.+.16*(1.-smoothstep(.04,.16,hd))*fade*(.5+.5*dot(normalize(gv+1e-4),vec2(.6,.8)));
    float seam = 1.-smoothstep(.025-aa*.5,.025+aa,hd);
    float outer = smoothstep(9.5,14.,r+(n1.g-.5)*6.);
    float pulseW = exp(-pow(abs(length(p-uPulse.xy)-uPulse.z*12.),2.)*.3)*uPulse.w*(1.-smoothstep(0.,2.,uPulse.z));
    float breathe = .5+.5*sin(r*.8-uTime*1.6+n1.r*6.);
    float heat = seam*outer*(.35+.5*breathe)+seam*pulseW*.8+seam*uExcite*.35*smoothstep(3.,10.,r);
    c *= 1.-.55*seam*mix(.5,1.,fade);
    float glowA = heat;
    // court markings: an inlaid ring of bronze and a molten channel
    vec3 bronze = vec3(.62,.30,.10);
    float ch = mgBand(r-10.6,.13,aa);
    c = mix(c, vec3(.05,.03,.04), mgBand(r-10.6,.32,aa));
    c = mix(c, bronze, mgBand(abs(r-10.6)-.31,.05,aa));
    float flowN = texture2D(uNoise, vec2(turn*8.+uTime*.01, r*.2)).r;
    glowA = max(glowA*(1.-mgBand(r-10.6,.45,aa)), ch*(.4+.35*flowN));
    // six spokes
    float sa = (fract(turn*6.+.5)-.5)*1.0472, lat = abs(sin(sa))*r;
    float inS = step(3.6,r)*step(r,10.3);
    float spoke = mgBand(lat,.05,aa)*inS;
    c = mix(c, vec3(.05,.03,.04), mgBand(lat,.2,aa)*inS);
    c = mix(c, bronze*.8, mgBand(lat-.2,.03,aa)*inS);
    glowA = max(glowA, spoke*(.15+.4*smoothstep(.3,1.,sin(r*1.2-uTime*2.5))+uExcite*.5+pulseW));
    // rim frieze of flame teeth
    float fz = mgBand(r-13.9,.55,aa);
    c = mix(c, vec3(.06,.045,.06), fz);
    float tk = abs(fract(turn*60.)-.5)*2.;
    float tooth = mgFill((r-13.45)-(.9*(1.-tk)), aa)*step(13.45,r);
    glowA = mix(glowA, tooth*(.4+.3*breathe), fz);
    c = mix(c, bronze, mgBand(abs(r-13.9)-.58,.05,aa));
    // medallion
    float disc = mgFill(r-3.6,aa);
    vec3 mc = vec3(.07,.055,.08)*(.9+.2*p1.r);
    mc = mix(mc, bronze, mgBand(r-3.5,.1,aa)+mgBand(r-3.15,.03,aa));
    float rays = mgFill(abs(fract(turn*24.)-.5)*r*.26-(3.1-r)*.25,aa)*step(2.5,r)*step(r,3.1);
    mc = mix(mc, bronze*.7, rays);
    vec2 e = vec2(p.x,-p.y)/2.2+vec2(0.,.08); float ea = aa/2.2;
    float fd = mgFlame(e), fi = mgTongue((e-vec2(0.,-.5))*2.1, .62, 1.5, .25)/2.1;
    mc = mix(mc, bronze, mgBand(fd-.04,.04,ea));
    float core = mgFill(fd+.02,ea);
    c = mix(c, mc, disc);
    glowA = mix(glowA, core*(.3+.1*clamp(-fd*3.,0.,1.)+.06*sin(uTime*2.)+uExcite*.3)+mgFill(fi,ea)*.3, disc);
    diffuseColor.rgb = c;
    float sheen = (.4+.6*hs)*(.6+.6*p1.g);
    vec3 glowC = mgHeat(glowA)*smoothstep(.02,.2,glowA)*mix(.85,.6,disc);
  `, { uniforms: { uPulse: pulse }, head: BADGE_GLSL + 'uniform vec4 uPulse;' });
  const g = new THREE.Mesh(new THREE.CircleGeometry(R, 96).rotateX(-Math.PI / 2), m); g.receiveShadow = true; g.name = 'mg-floor'; return g;
}
