import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { toon, shader } from '../../../../../hd/shared.js';
import { FIELD_GLSL } from '../../../../../hd/arenas/rock/stone.js';
import { DYN_GLSL, P, metal, rgb, count } from './kit.js';

// Banners, ride trails and falling grit for the Viridian Gym.

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

/** Hanging banners in one mesh. style 0: Earth Badge, 1: chevrons, 2: badge that turns to the Rocket R on reveal and falls on disband. */
export class Banners {
  constructor() { this.P = []; this.N = []; this.T = []; this.A = []; this.C = []; this.I = []; this.R = rng(12); }
  hang(K, x, y, z, ry, w, h, col, style = 0, amp = 0.5) {
    const nu = 6, nv = 12, base = this.P.length / 3, c = Math.cos(ry), s = Math.sin(ry), ph = this.R() * 6.28, k = rgb(col);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, lx = (u - 0.5) * w;
      this.P.push(x + lx * c, y - v * h, z - lx * s); this.N.push(s, 0, c); this.T.push(u, v);
      this.A.push(ph, style, h, amp * h * 0.06); this.C.push(...k);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; this.I.push(a, a + nu + 1, a + nu + 2, a, a + nu + 2, a + 1); }
    K.push(x, y, z, ry); metal(K, P.gold);
    const r = Math.max(0.04, w * 0.035);
    K.rod([-w * 0.6, 0, 0], [w * 0.6, 0, 0], r, r, 6);
    for (const e of [-1, 1]) K.ball(e * w * 0.62, 0, 0, r * 2.2, r * 2.2, r * 2.2, 6, 4);
    K.rod([-w * 0.4, 0, 0], [-w * 0.4, 0, -0.5], r * 0.7, r * 0.7, 4); K.rod([w * 0.4, 0, 0], [w * 0.4, 0, -0.5], r * 0.7, r * 0.7, 4);
    K.pop();
  }
  build(F, U) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2)); g.setAttribute('aA', new THREE.Float32BufferAttribute(this.A, 4));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setIndex(this.I); g.computeBoundingSphere();
    const wave = 'float wv = uv.y*uv.y*.8+uv.y*.2; float ph = uTime*2. + aA.x - uv.y*4.5 + uv.x*1.3; float gust = .6+.4*sin(uTime*.7+aA.x*2.);';
    this.uFall = { value: 0 }; this.uShow = { value: 0 };
    const m = toon({
      vertexColors: true, key: 'lg-gym-cloth', side: THREE.DoubleSide, soft: 0.3, trans: 0.4, amb: 1.2, uniforms: { ...F, ...U, uFall: this.uFall, uShow: this.uShow },
      vhead: 'uniform float uExcite; uniform float uFall; attribute vec4 aA; varying vec4 vA; varying vec2 vUv; varying vec3 vNw; varying float vFall;',
      vnorm: `{ ${wave} objectNormal = normalize(objectNormal + vec3(cos(ph)*.35*wv, sin(ph)*.4*wv, sin(ph*.7)*.3*wv)); }`,
      vert: `vA = aA; vUv = uv; vNw = normal; { ${wave}
        float amp = aA.w*wv*gust*(1.+uExcite*2.);
        transformed += normal*amp*(sin(ph)*.8 + .5 + sin(ph*2.3+uv.x*3.)*.25);
        transformed += vec3(normal.z,0.,-normal.x)*amp*.35*sin(ph*.6);
        float fall = aA.y > 1.5 ? clamp(uFall*1.6 - fract(aA.x)*.6, 0., 1.) : 0.;
        vFall = fall;
        float drop = fall*fall*(position.y + uv.y*aA.z + 1.);
        transformed.y = max(transformed.y - drop*(1.2-uv.x*.3), .05 + uv.y*.1);
        transformed += normal*fall*(.4+uv.y*.8); }`,
      fhead: FIELD_GLSL + DYN_GLSL + /* glsl */`uniform float uShow; varying vec4 vA; varying vec2 vUv; varying vec3 vNw; varying float vFall;
        float leaf(vec2 p, float len, float w){ float t = clamp(p.y/len,0.,1.); float ww = pow(max(sin(t*3.14159),0.),.9)*w*(1.15-t*.4); return max(abs(p.x)-ww, max(-p.y, p.y-len)); }
        vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x-s*p.y, s*p.x+c*p.y); }
        float sprig(vec2 p){
  vec2 q = vec2(abs(p.x), p.y);
  float d = leaf(q-vec2(0.,-.72), 1.78, .56);
  // notches between the lobes
  for (int i = 0; i < 3; i++) { vec2 n = rot(q-vec2(.16, -.42+float(i)*.4), .75); d = max(d, -max(abs(n.x)-.035, -n.y)); }
  return min(d, max(q.x-.08, abs(q.y+.8)-.28));
}
        float bx(vec2 p, vec2 c, vec2 h){ vec2 q = abs(p-c)-h; return max(q.x,q.y); }
        float rmark(vec2 p){
          float d = bx(p, vec2(-.21,0.), vec2(.11,.5));
          vec2 b = p-vec2(.08,.22);
          float bowl = min(length(b)-.28, bx(p, vec2(-.02,.22), vec2(.1,.28)));
          float hole = min(length(p-vec2(.06,.22))-.12, bx(p, vec2(-.02,.22), vec2(.08,.12)));
          float ly = clamp(-p.y/.5,0.,1.);
          float leg = max(abs(p.x-mix(.08,.26,ly))-.11, max(p.y, -.5-p.y));
          return max(min(min(d,bowl),leg), -hole);
        }`,
      frag: /* glsl */`
        if (vFall > .97) discard;
        vec2 u = vUv; float x = abs(u.x-.5)*2.;
        float asp = 2.6;
        float cut = vA.y > .5 && vA.y < 1.5 ? .86+.14*x : 1.-.13*x;
        float edge = (cut-u.y)*asp*2.;
        if (edge < 0.) discard;
        vec3 gold = vec3(.85,.52,.14), cream = vec3(.85,.7,.5);
        vec3 c = diffuseColor.rgb*(.9+.14*sin(u.x*16.+vA.x+u.y*2.))*(1.08-u.y*.3);
        float aa = max(fwidth(u.x)*2., .004);
        float d = min(1.-x, edge);
        float trim = smoothstep(.1-aa,.1+aa,d)*(1.-smoothstep(.19-aa,.19+aa,d));
        trim = max(trim, 1.-smoothstep(.12-aa,.12+aa,u.y*asp*2.));
        vec2 p = vec2((u.x-.5)*2., (.36-u.y)*asp*2.);
        vec3 em = vec3(0.);
        float turned = vA.y > 1.5 ? step(u.y + (sin(u.x*20.)*.03), uShow*1.1-.05) : 0.;
        if (vA.y > 1.5 && turned < .5) c = vec3(.30,.035,.04)*(.9+.14*sin(u.x*16.+vA.x+u.y*2.))*(1.08-u.y*.3);
        if (vA.y < .5 || (vA.y > 1.5 && turned < .5)) {
          float r = length(p);
          c = mix(c, gold, 1.-smoothstep(.05-aa,.05+aa,abs(r-.68)));
          float s = sprig(p*2.1)/2.1;
          c = mix(c, gold, 1.-smoothstep(.05-aa,.05+aa,s));
          c = mix(c, vec3(.08,.42,.18)*(p.x > 0. ? .8 : 1.2), 1.-smoothstep(-aa,aa,s));
          float bar = (1.-smoothstep(.05-aa,.05+aa,abs(p.y+1.05)))*step(x,.45) + (1.-smoothstep(.05-aa,.05+aa,abs(p.y+1.3)))*step(x,.28);
          c = mix(c, gold, clamp(bar,0.,1.));
          vec2 dq = p-vec2(0.,-1.8); c = mix(c, gold, 1.-smoothstep(.14-aa,.14+aa,abs(dq.x)+abs(dq.y)));
        } else if (vA.y < 1.5) {
          float ch = fract((u.y*asp - x*.35)*1.5);
          float cv = smoothstep(.0,.03,ch)*(1.-smoothstep(.28,.31,ch))*step(x,.62)*step(.12,u.y)*step(.3,edge);
          c = mix(c, cream*.85, cv);
        } else {
          float s = rmark(p*.95)/.95;
          float k = 1.-smoothstep(-aa,aa,s);
          c = mix(c, vec3(.8,.04,.05), k); em = vec3(.5,.03,.03)*k;
          gold = vec3(.7,.05,.06);
        }
        diffuseColor.rgb = mix(c, gold, trim);
      `,
      outc: `vec4 fld = rkField(vHdW); float sk = max(rkSun(vHdW,fld),.5); vec3 n = normalize(vNw);
        outgoingLight = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse*sk + diffuseColor.rgb*(rkFire(vHdW,fld)+rkExtra(vHdW,n)*.8);
        outgoingLight = rkHaze(vgGrade(outgoingLight, vHdW, diffuseColor.rgb, n)+em, vHdW);`,
    });
    return new THREE.Mesh(g, m);
  }
}

/** A ribbon of light along one ride, revealed up to `head` metres. */
export function makeTrail(paths) {
  const pos = [], dat = [], idx = [];
  paths.forEach(({ pts, bonus }, id) => {
    let s = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 1e-3) continue;
      const dx = (bx - ax) / l, dz = (bz - az) / l, w = 0.75, e = 0.4, b = pos.length / 3;
      for (const [t, side] of [[-e, -1], [-e, 1], [l + e, 1], [l + e, -1]]) {
        pos.push(ax + dx * t - dz * side * w, 0.04, az + dz * t + dx * side * w); dat.push(s + t, side, id, bonus ? 1 : 0);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3); s += l;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(dat, 4)); g.setIndex(idx);
  const u = { value: new THREE.Vector4(-1, 0, 0, 0) };
  const m = new THREE.Mesh(g, shader({
    ...ADD, uniforms: { uT: u },
    vertexShader: 'attribute vec4 aD; uniform vec4 uT; varying vec4 vD; void main(){ vD = aD; gl_Position = abs(aD.z-uT.x) < .5 ? projectionMatrix*viewMatrix*vec4(position,1.) : vec4(2.,2.,2.,1.); }',
    fragmentShader: /* glsl */`uniform vec4 uT; varying vec4 vD;
      void main(){
        float back = uT.y-vD.x; if (back < -.5) discard;
        float tail = exp(-max(back,0.)*.16)*smoothstep(-.5,.2,back);
        float x = abs(vD.y);
        float chev = fract((vD.x + x*.6)*.8 - uTime*6.);
        float ch = smoothstep(.0,.08,chev)*(1.-smoothstep(.3,.4,chev))*(1.-smoothstep(.55,.7,x));
        float rails = 1.-smoothstep(.03,.1,abs(x-.85));
        float body = (1.-x)*(1.-x)*.35;
        vec3 col = mix(vec3(1.,.5,.12), vec3(1.,.12,.12), vD.w);
        gl_FragColor = vec4(col*(ch*1.3+rails*1.2+body)*tail*uT.z, 1.);
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 4; m.visible = false;
  return { mesh: m, u: u.value };
}

/** Trickles of sand sifting down from above. list: [{x,y,z,h}] */
export function makeGrit(list) {
  const R = rng(91), per = count(26, 8), n = list.length * per;
  const pos = new Float32Array(n * 12), dat = new Float32Array(n * 16), q = new Float32Array(n * 8), idx = [];
  list.forEach((s, i) => {
    for (let j = 0; j < per; j++) {
      const k = i * per + j, d = [R(), s.h, i * 1.7, 0.6 + R() * 0.8], ox = (R() - 0.5) * 0.25, oz = (R() - 0.5) * 0.25;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((c, v) => { pos.set([s.x + ox, s.y, s.z + oz], (k * 4 + v) * 3); dat.set(d, (k * 4 + v) * 4); q.set(c, (k * 4 + v) * 2); });
      idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.BufferAttribute(dat, 4)); g.setAttribute('aQ', new THREE.BufferAttribute(q, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */`attribute vec4 aD; attribute vec2 aQ; varying vec2 vQ; varying float vA;
      void main(){
        float k = fract(uTime*.7*aD.w + aD.x);
        vec3 c = position; c.y -= k*k*aD.y; c.x += sin(aD.x*40.)*.08*k;
        vec4 mv = viewMatrix*vec4(c,1.); mv.xy += aQ*vec2(.025,.06+k*.16)*aD.w;
        float on = smoothstep(.2,.6,sin(uTime*.5+aD.z*3.)*.5+.5);
        vQ = aQ; vA = on*smoothstep(0.,.1,k)*(1.-smoothstep(.85,1.,k));
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: 'varying vec2 vQ; varying float vA; void main(){ float a = max(1.-length(vQ),0.); gl_FragColor = vec4(vec3(.75,.52,.3), a*vA*.8); }',
  }));
  m.frustumCulled = false; m.renderOrder = 5; return m;
}

/** Soft additive column of light standing on the floor, for the reveal. */
export function makeColumn(col) {
  const g = new THREE.CylinderGeometry(1, 1.3, 1, 32, 1, true).translate(0, 0.5, 0);
  const u = { uC: { value: new THREE.Color(col) }, uK: { value: 0 } };
  const m = new THREE.Mesh(g, shader({
    ...ADD, uniforms: u,
    vertexShader: 'varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ vU = uv; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalMatrix*normal; vV = -mv.xyz; gl_Position = projectionMatrix*mv; }',
    fragmentShader: /* glsl */`uniform vec3 uC; uniform float uK; varying vec2 vU; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(abs(dot(normalize(vN),normalize(vV))),2.);
        float s = texture2D(uNoise, vec2(vU.x*2., vU.y*.3-uTime*.3)).r;
        float a = f*pow(1.-vU.y,1.5)*smoothstep(0.,.05,vU.y)*(.5+s);
        gl_FragColor = vec4(uC*a*uK,1.); }`,
  }));
  m.renderOrder = 8; m.visible = false;
  return { mesh: m, set(k) { u.uK.value = k; m.visible = k > 0.003; }, col: u.uC.value };
}
