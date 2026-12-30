import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { gl, dome, TAU } from './kit.js';

/** Night sky beyond the windows. moon is a world direction. */
export function nightDome(moon) {
  return dome(/* glsl */`
    float h = D.y;
    col = mix(${gl(0x6a62c8)}, ${gl(0x1c2268)}, smoothstep(-.05,.3,h));
    col = mix(col, ${gl(0x0a0c2c)}, smoothstep(.25,.8,h));
    float md = acos(clamp(dot(D,uMoon),-1.,1.));
    col += vec3(.25,.32,.9)*exp(-md*3.5)*.7 + vec3(.5,.6,1.2)*exp(-md*11.)*.8;
    vec2 q = spFrame(D.xz); float az = atan(q.x, -q.y);
    vec2 g = vec2(az, h)*90.; vec2 id = floor(g); float hs = hdHash(id);
    vec2 o = fract(g)-.5-(vec2(hdHash(id+1.3),hdHash(id+7.1))-.5)*.6;
    col += vec3(.8,.85,1.)*step(.86,hs)*(1.-smoothstep(.03,.14,length(o)))*(1.2+.8*sin(uTime*2.+hs*90.))*smoothstep(.12,.3,md);
    // moon disc
    vec3 mx = normalize(cross(uMoon, vec3(0.,1.,0.))), my = cross(mx, uMoon);
    vec2 mq = vec2(dot(D,mx), dot(D,my))/.105;
    float r = length(mq);
    if (dot(D,uMoon) > 0.) {
      float mar = texture2D(uNoise, mq*.35+.3).r, mar2 = texture2D(uNoise, mq*.9).b;
      vec3 mc = vec3(1.9,2.0,2.5)*mix(.7,1.05,smoothstep(.38,.6,mar))*(.93+.12*mar2);
      mc *= .82+.22*smoothstep(1.2,-.2,length(mq-vec2(-.3,.3)));
      col = mix(col, mc, 1.-smoothstep(.97,1.,r));
    }
    // drifting cloud
    vec2 cu = vec2(az*.9+uTime*.004, h*3.2);
    float cl = texture2D(uNoise, cu).g*.7 + texture2D(uNoise, cu*2.3+vec2(uTime*.004,.3)).r*.3;
    float cm = smoothstep(.52,.75,cl)*(1.-smoothstep(.1,.5,h))*.7;
    col = mix(col, mix(${gl(0x3a3c90)}, vec3(.9,1.,1.6), exp(-md*5.)), cm);
    // far hills and bare woods
    float r1 = -.04+.07*texture2D(uNoise, vec2(az*.7,.2)).r + .015*sin(az*9.);
    col = mix(col, ${gl(0x4a4aa0)}, 1.-smoothstep(r1-.003,r1+.003,h));
    float r2 = -.07+.05*texture2D(uNoise, vec2(az*1.6,.7)).g + .02*abs(sin(az*70.))*texture2D(uNoise,vec2(az*5.,.4)).r;
    col = mix(col, ${gl(0x262660)}, 1.-smoothstep(r2-.003,r2+.003,h));
  `, { uMoon: { value: moon.clone().normalize() } }, 'uniform vec3 uMoon;');
}

/** Leaded glazing. uv in meters from the bottom center; aG = (half width, height, tint, kind). kind 1 is a rose. */
export class Glazing {
  constructor() { this.P = []; this.T = []; this.G = []; this.I = []; }
  add(K, pts, z, w, h, tint = 0, kind = 0, k = 1) {
    const b = this.P.length / 3;
    for (const [x, y] of pts) { const p = K.world(x, y, z); this.P.push(p.x, p.y, p.z); this.T.push(x, y); this.G.push(w / 2, h, tint + kind * 10, k); }
    for (const t of THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(...p)), [])) this.I.push(b + t[0], b + t[1], b + t[2]);
  }
  build(U0) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2));
    g.setAttribute('aG', new THREE.Float32BufferAttribute(this.G, 4)); g.setIndex(this.I);
    const m = new THREE.Mesh(g, shader({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { uExcite: U0.uExcite },
      vertexShader: 'attribute vec4 aG; varying vec2 vU; varying vec4 vG; void main(){ vU=uv; vG=aG; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float uExcite; varying vec2 vU; varying vec4 vG;
        void main(){
          float kind = floor(vG.z/10.+.01), tint = vG.z-kind*10.;
          vec3 c; float a, lead;
          float aa = max(fwidth(vU.x), .004);
          if (kind > .5 && kind < 1.5) {
            vec2 q = vU/vG.x; float r = length(q), an = atan(q.y,q.x)/6.2832+.5;
            float ring = floor(r*4.), n = 6.+ring*6.;
            vec2 g = vec2(an*n+ring*.5, r*4.), f = fract(g);
            float alt = mod(floor(g.x),2.), hh = hdHash(floor(g));
            c = ring < 1. ? vec3(1.,.85,.6) : ring < 2. ? mix(vec3(.5,.3,1.),vec3(.3,.6,1.),alt) : ring < 3. ? mix(vec3(.9,.3,.8),vec3(.4,.3,1.),alt) : mix(vec3(.2,.5,1.),vec3(.3,.9,.9),alt);
            c *= (.6+.7*(1.-abs(f.y-.5)*2.))*(.85+.2*sin(uTime+hh*20.));
            float w = aa/vG.x*4.;
            lead = max(1.-smoothstep(.04,.04+w*2.,(.5-abs(f.x-.5))*max(r,.2)*2.5), 1.-smoothstep(.03,.03+w,min(f.y,1.-f.y)));
            lead = max(lead, (1.-smoothstep(.03,.06+w,abs(length((f-.5)*vec2(1.3,1.))-.28)))*.7);
            a = .8;
          } else if (kind > 1.5) {
            // the great window: clear in the middle, jewelled lancets at the sides
            float side = abs(vU.x) - 4.6;
            vec2 p2 = vec2(vU.x*1.1+vU.y*.75, vU.y*.75-vU.x*1.1);
            vec2 id = floor(p2), f = fract(p2); float hh = hdHash(mod(id,97.));
            float e = min(min(f.x,1.-f.x),min(f.y,1.-f.y));
            float on = step(0., side);
            float top = step(15.3, vU.y);
            on = max(on, top);
            lead = on*(1.-smoothstep(.03,.03+aa*1.5,e))*(1.-smoothstep(.1,.4,aa));
            c = on*mix(mix(vec3(.35,.3,1.), vec3(.7,.3,1.), hh), vec3(.25,.7,1.), step(.75,hh))*(.5+.6*hh);
            a = on*.55;
          } else {
            // diamond quarries with a jewelled border
            vec2 p2 = vec2(vU.x*.9+vU.y*.6, vU.y*.6-vU.x*.9);
            vec2 id = floor(p2), f = fract(p2);
            float hh = hdHash(mod(id,97.)+tint*7.);
            float e = min(min(f.x,1.-f.x),min(f.y,1.-f.y));
            lead = (1.-smoothstep(.025,.025+aa*1.5,e))*(1.-smoothstep(.1,.4,aa));
            float edge = vG.x-abs(vU.x);
            float border = 1.-step(.45, min(edge, vU.y));
            float gy = vU.y/vG.y;
            vec3 clear = mix(vec3(.55,.7,1.3), vec3(.3,.3,1.), smoothstep(.1,.9,gy))*(.75+.5*hh);
            vec3 jewel = tint > .5 ? mix(vec3(.8,.35,1.), vec3(.45,.4,1.), hh) : mix(vec3(.3,.75,1.), vec3(.5,.45,1.), hh);
            // jewelled band across the lights
            float bd = abs(vU.y-3.9)-.55;
            float j = max(border, 1.-step(0., bd));
            vec3 mcol = hh > .7 ? vec3(1.2,.85,.45) : jewel;
            c = mix(clear*.7, border > .5 ? jewel*.8 : mcol, j);
            a = mix(.25+.15*hh, .65, j);
            lead = max(lead*mix(.55,1.,j), 1.-smoothstep(.03,.03+aa,min(abs(min(edge,vU.y)-.45), abs(bd))));
            c *= vG.w; a *= min(vG.w,1.);
          }
          c *= 1.+uExcite*.5;
          vec3 o = c*mix(1., .0, lead);
          gl_FragColor = vec4(hdDim(o + vec3(.01,.01,.03)*lead), mix(a, .85, lead));
        }`,
    }));
    m.renderOrder = 3; m.name = 'spire-glazing';
    return m;
  }
}

/** Will-o'-wisps wandering on loops around anchors. list [{x,y,z,r,s,c}] */
export function wisps(list, U0) {
  const R = rng(61), TRAIL = 7, P = [], Qd = [], D = [], C = [], I = [];
  let n = 0;
  for (const w of list) {
    const ph = R() * 50, sp = 0.25 + R() * 0.25;
    for (let t = 0; t < TRAIL; t++) {
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(w.x, w.y, w.z); Qd.push(x, y); D.push(w.r, w.s, ph, t / TRAIL); C.push(...w.c, sp); }
      I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Qd, 2));
  g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 4)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I);
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { uExcite: U0.uExcite },
    vertexShader: `attribute vec2 aQ; attribute vec4 aD; attribute vec4 aC; uniform float uExcite; varying vec2 vQ; varying vec3 vC; varying float vT;
      void main(){
        float t = (uTime - aD.w*.9)*aC.w + aD.z;
        vec3 p = position + vec3(sin(t)*aD.x + sin(t*2.3)*.4, sin(t*1.7)*.6 + sin(t*.7)*.4 + aD.w*.25, cos(t*.8)*aD.x);
        vec4 mv = viewMatrix*vec4(p,1.); float d = length(mv.xyz);
        float head = step(aD.w, .01);
        float s = aD.y*mix(1.-aD.w*.8, 2.6, head)*(1.+uExcite*.5);
        mv.xy += aQ*s*vec2(1., mix(1.3,1.,head));
        vQ = aQ; vT = head;
        vC = aC.rgb*(1.-aD.w)*(.75+.25*sin(uTime*3.+aD.z))*smoothstep(3.,8.,d)*(1.-uDim*.6)*(1.+uExcite);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vT;
      void main(){
        float r = length(vQ);
        vec3 c;
        if (vT > .5) { float core = 1.-smoothstep(.22,.32,r); float g = max(1.-r,0.); c = vC*(g*g*g*.6 + core*1.6) + vec3(1.)*core*core*.8*min(vC.b+vC.g,1.); }
        else { float g = max(1.-r,0.); c = vC*g*g*.7; }
        gl_FragColor = vec4(c,1.);
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 8; m.name = 'spire-wisps'; m.userData.noReflect = true;
  return m;
}

/** A ribbon of spirit light coiling around a vertical axis. */
export function coil(x, y, z, r, h, turns, U0, col, n = 3) {
  const P = [], T = [], I = [];
  const N = 96;
  for (let k = 0; k < n; k++) {
    const b = P.length / 3;
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = (k / n) * TAU + t * turns * TAU, rr = r * (1 - t * 0.55) * (0.8 + 0.2 * Math.sin(t * 9 + k));
      const w = 0.5 * Math.sin(t * Math.PI) * (r * 0.35);
      for (const s of [-1, 1]) { P.push(Math.cos(a) * rr, t * h + s * w, Math.sin(a) * rr); T.push(t, s, k); }
      if (i) { const q = b + i * 2; I.push(q - 2, q - 1, q + 1, q - 2, q + 1, q); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { uExcite: U0.uExcite, uC: { value: new THREE.Color(col) } },
    vertexShader: 'attribute vec3 aT; varying vec3 vT; void main(){ vT=aT; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 uC; uniform float uExcite; varying vec3 vT;
      void main(){ float e = 1.-abs(vT.y); float n = texture2D(uNoise, vec2(vT.x*1.5-uTime*.25, vT.y*.15+vT.z*.3)).r;
        float a = e*e*smoothstep(.3,.75,n)*sin(vT.x*3.1416);
        gl_FragColor = vec4(hdDim(uC*a*(1.6+uExcite*2.)),1.); }`,
  }));
  m.position.set(x, y, z); m.renderOrder = 7; m.name = 'spire-coil';
  return m;
}
