import * as THREE from 'three';
import { toon, shader } from '../../../../../hd/shared.js';
import { FIELD_GLSL } from '../../../../../hd/field.js';
import { qn } from './lib.js';
import { WALL, lerp } from '../../look/vermilion-plan.js';
import { PLAZA } from '../../layout/vermilion.js';

const glc = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})`; };

/** Billowing puffs. src: [[x,y,z]], o: { rise, drift, r0, r1, speed, alpha, per, col } */
export function puffs(src, o = {}) {
  const per = qn(o.per ?? 12), n = src.length * per, pos = new Float32Array(n * 12), dat = new Float32Array(n * 16), idx = [];
  src.forEach((s, j) => {
    for (let i = 0; i < per; i++) {
      const q = j * per + i;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], k) => { pos.set(s, (q * 4 + k) * 3); dat.set([a, b, i / per, j * 1.37 + i * 0.618], (q * 4 + k) * 4); });
      idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.BufferAttribute(dat, 4)); g.setIndex(idx);
  const col = new THREE.Color(o.col ?? 0xffffff);
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false,
    uniforms: { uA: { value: new THREE.Vector4(o.rise ?? 14, o.drift ?? 30, o.r0 ?? 1.6, o.r1 ?? 6) }, uB: { value: new THREE.Vector4(o.speed ?? 0.08, o.alpha ?? 0.8, o.spread ?? 1, 0) }, uC: { value: col } },
    vertexShader: `attribute vec4 aD; uniform vec4 uA; uniform vec4 uB; varying vec2 vQ; varying float vK; varying float vS; varying vec3 vW; varying float vL;
      void main(){
        float k = fract(uTime*uB.x + aD.z + floor(aD.w)*.21);
        vec3 c = position;
        c.y += pow(k,.7)*uA.x;
        c.xz += uWind.xy*k*k*uA.y + uWind.xy*k*uA.y*.25;
        c.x += sin(k*7.+aD.w*5.)*uB.z*k; c.z += cos(k*6.+aD.w*3.)*uB.z*k;
        float r = mix(uA.z, uA.w, pow(k,.7));
        float a = aD.w*6.+k*1.2; mat2 R = mat2(cos(a),sin(a),-sin(a),cos(a));
        vec4 mv = viewMatrix*vec4(c,1.); mv.xy += aD.xy*r;
        vQ = R*aD.xy; vK = k; vS = aD.w; vW = c; vL = aD.y;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `uniform vec4 uB; uniform vec3 uC; varying vec2 vQ; varying float vK; varying float vS; varying vec3 vW; varying float vL;
      void main(){
        float r = length(vQ), n = texture2D(uNoise, vQ*.22+vS).r, n2 = texture2D(uNoise, vQ*.5+vS*1.7+uTime*.01).g;
        float a = smoothstep(1.,.35,r+(n-.5)*.7+(n2-.5)*.25)*smoothstep(1.,.8,r);
        a *= smoothstep(0.,.08,vK)*(1.-smoothstep(.35,1.,vK))*uB.y;
        vec3 c = mix(uC*vec3(.62,.66,.8), uC*vec3(1.15,1.08,1.), smoothstep(-.7,.7,vL+(n-.5)));
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), a);
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 5; m.userData.noReflect = true;
  return m;
}

/** Crackling arcs between pairs of points. */
export function arcs(pairs) {
  const P = [], A = [], I = [], n = 12;
  pairs.forEach(([a, b, w = 0.12], j) => {
    for (let s = 0; s < 2; s++) {
      const base = P.length / 3;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        for (const e of [-1, 1]) { P.push(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)); A.push(t, e, j * 3.1 + s * 7.7, w); }
        if (i) { const k = base + i * 2; I.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); }
      }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I);
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aA; varying float vE; varying float vOn;
      void main(){
        float f = floor(uTime*14.), env = sin(aA.x*3.1416);
        vec3 j = vec3(hdHash(vec2(aA.x*31.+f, aA.z)), hdHash(vec2(aA.x*17.+f, aA.z+3.)), hdHash(vec2(aA.x*23.+f, aA.z+9.)))-.5;
        vec4 mv = viewMatrix*vec4(position + j*env*aA.w*9., 1.);
        mv.xy += vec2(.4,1.)*aA.y*aA.w;
        vE = aA.y; vOn = step(.35, hdHash(vec2(floor(uTime*3.+aA.z), aA.z)));
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `varying float vE; varying float vOn; void main(){ float k = 1.-abs(vE); gl_FragColor = vec4(hdDim(mix(vec3(1.,.75,.2), vec3(1.6,1.6,1.4), k*k))*k*vOn*1.6, 1.); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 6; m.userData.noReflect = true;
  return m;
}

/**
 * Inlaid paving over the town: a compass rose in the plaza, terracotta brick borders along the
 * streets and broad granite setts on the quay. The outline follows the terrain's paving mask.
 */
export function inlay(F, y) {
  const x0 = -48, x1 = 51, z0 = -80, z1 = WALL.z - 0.6;
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, 1).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y + 0.02, (z0 + z1) / 2);
  const [px, pz, pr] = PLAZA;
  const mat = toon({
    key: 'vermilion-inlay', soft: 0.2, amb: 1.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    uniforms: { ...F.uniforms },
    fhead: FIELD_GLSL + `
      float vEdge(vec2 f, vec2 sz){ vec2 e = min(f, 1.-f)*sz; return min(e.x, e.y); }
      vec3 vStone(vec3 c, float e, float h, float aa){
        c *= .9 + .18*h;
        c *= .88 + .12*smoothstep(.02,.14,e);
        float g = (1.-smoothstep(.015, .04+aa, e))*(1.-smoothstep(.05,.2,aa)*.8);
        return mix(c, ${glc(0x8a6e5a)}, g*.75);
      }`,
    frag: `{
      vec2 p = vHdW.xz;
      float m = fieldC(p).a;
      float aa = max(length(fwidth(p)), .004);
      if (m < .5) discard;
      vec4 nz = texture2D(uNoise, p*.05), nf = texture2D(uNoise, p*.4);
      vec3 cream = ${glc(0xe2ccaa)}, cream2 = ${glc(0xd4b894)}, terra = ${glc(0xc88a66)}, terra2 = ${glc(0xb87858)}, navy = ${glc(0x3c5078)}, gold = ${glc(0xd8a448)};
      vec2 d = p - vec2(${px.toFixed(1)}, ${pz.toFixed(1)});
      float r = length(d), R = ${(pr + 0.8).toFixed(1)};
      vec3 col;
      if (r < R) {
        float ang = atan(d.y, d.x)/6.2832 + .5;
        float cw = .8, ring = floor(r/cw), cnt = max(8., floor(6.2832*(ring+.5)*cw/1.1));
        float a = ang*cnt + ring*.37;
        vec2 f = vec2(fract(a), fract(r/cw)), sz = vec2(6.2832*(ring+.5)*cw/cnt, cw);
        float h = hdHash(vec2(mod(floor(a),cnt), ring));
        vec3 c = mix(cream, cream2, step(.6, hdHash(vec2(floor(a), ring+9.))));
        if (r > R-1.6) c = mix(terra, terra2, h);
        else if (abs(r-8.4) < .4) c = navy*1.15;
        col = vStone(c, vEdge(f, sz), h, aa);
        // compass rose
        float s8 = ang*8.;
        float major = step(mod(floor(s8+.5), 2.), .5);
        float q = abs(fract(s8+.5)-.5)*2.;
        float len = mix(8.6, 11.6, major);
        float star = mix(len, 4.6, pow(q, .8));
        float inS = 1.-smoothstep(star-aa, star+aa, r);
        float half_ = step(.5, fract(s8+.5));
        vec3 sc = major > .5 ? mix(navy, navy*1.7, half_) : mix(terra, terra*1.35, half_);
        col = mix(col, sc*(.92+.14*nf.g), inS);
        float trim = max(1.-smoothstep(.07,.07+aa, abs(r-4.4)), 1.-smoothstep(.06,.06+aa, abs(r-(R-1.65))));
        col = mix(col, gold, trim);
        // tick marks
        float tick = step(.8, fract(ang*64.))*step(R-2.3, r)*step(r, R-1.8);
        col = mix(col, navy*1.3, tick*.8*(1.-smoothstep(.03,.1,aa)));
      } else {
        float quay = step(16.5, p.y);
        float edge = 1.-step(.74, m);
        if (quay > .5) {
          vec2 sz = vec2(1.4, .9), q = p/sz; q.x += mod(floor(q.y),2.)*.5;
          vec2 id = floor(q), f = fract(q); float h = hdHash(id);
          vec3 c = mix(${glc(0xcbb79c)}, ${glc(0xb8a48c)}, hdHash(id+3.1));
          // brick courses across and along the quay
          float band = step(abs(p.y-17.2), .7) + step(abs(p.y-27.6), .45) + step(abs(mod(p.x+6.,12.)-6.), .45)*step(17.9,p.y)*step(p.y,27.1);
          if (band > .5) { sz = vec2(.6,.3); q = p/sz; q.x += mod(floor(q.y),2.)*.5; id = floor(q); f = fract(q); h = hdHash(id); c = mix(terra, terra2, h); }
          col = vStone(c, vEdge(f, sz), h, aa);
        } else {
          // running bond aligned with the streets
          bool ns = abs(p.x+8.) < 6. && p.y < -26.;
          vec2 w = ns ? p : p.yx;
          vec2 sz = edge > .5 ? vec2(.6,.3) : vec2(1.2,.8);
          vec2 q = w/sz; q.x += mod(floor(q.y),2.)*.5;
          vec2 id = floor(q), f = fract(q); float h = hdHash(id+7.);
          vec3 c = edge > .5 ? mix(terra, terra2, h) : mix(cream, cream2, hdHash(id+1.7));
          if (edge < .5 && h > .93) c = mix(c, terra, .45);
          col = vStone(c, vEdge(f, sz), h, aa);
          if (ns) {
            float bx = abs(abs(p.x+8.)-2.6);
            if (bx < .3) { vec2 s2 = vec2(.6,.3), q2 = p/s2; col = vStone(mix(terra,terra2,hdHash(floor(q2))), vEdge(fract(q2), s2), hdHash(floor(q2)), aa); }
          }
        }
      }
      col *= .9 + .16*nz.r + .06*nf.a;
      diffuseColor.rgb = col;
    }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.userData.noReflect = true; mesh.name = 'vermilion-inlay';
  return mesh;
}
