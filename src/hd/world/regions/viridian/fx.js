import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { TAU, qn } from './util.js';

// Animated water, spray and fire for the region. Everything moves in the vertex shader from uTime.

function geo(pos, uv, dat, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aD', new THREE.Float32BufferAttribute(dat, 4));
  g.setIndex(idx); g.computeBoundingSphere(); g.boundingSphere.radius += 3;
  return g;
}

/**
 * Fountain water in local space.
 * pools: [{ y, r, hits: [ring radii] }], jets: [{ a, r0, y0, r1, y1, lift, w }], falls: [{ r0, y0, r1, y1 }]
 */
export function fountainWater({ pools, jets, falls }) {
  const P = [], U = [], D = [], I = [];
  const v = (x, y, z, u, w, d) => { P.push(x, y, z); U.push(u, w); D.push(...d); return P.length / 3 - 1; };
  const quad = (a, b, c, d) => I.push(a, b, c, a, c, d);
  // pools: type 0
  for (const p of pools) {
    const seg = 40, d = [0, p.r, p.hits[0] || 0, p.hits[1] || 0], c = v(0, p.y, 0, 0, 0, d);
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * TAU; v(Math.cos(a) * p.r, p.y, Math.sin(a) * p.r, Math.cos(a) * p.r, Math.sin(a) * p.r, d); if (i) I.push(c, c + i + 1, c + i); }
  }
  // jets: type 1, crossed ribbons along a parabola
  jets.forEach((j, n) => {
    const ca = Math.cos(j.a), sa = Math.sin(j.a), seg = 12, d = [1, n * 0.37, 0, 0];
    for (const side of [0, 1]) {
      let prev;
      for (let i = 0; i <= seg; i++) {
        const t = i / seg, r = j.r0 + (j.r1 - j.r0) * t, y = j.y0 + (j.y1 - j.y0) * t + j.lift * 4 * t * (1 - t), w = j.w * (0.7 + t * 0.9);
        const o = side ? [ca * w * 0.8, w * 0.6, sa * w * 0.8] : [-sa * w, 0, ca * w];
        const A = v(ca * r - o[0], y - o[1], sa * r - o[2], -1, t, d), B = v(ca * r + o[0], y + o[1], sa * r + o[2], 1, t, d);
        if (prev) quad(prev[0], prev[1], B, A); prev = [A, B];
      }
    }
  });
  // curtains: type 2
  for (const f of falls) {
    const seg = 36, rows = 6; let prev;
    for (let i = 0; i <= rows; i++) {
      const t = i / rows, r = f.r0 + (f.r1 - f.r0) * Math.sqrt(t), y = f.y0 + (f.y1 - f.y0) * t, row = [];
      for (let k = 0; k <= seg; k++) { const a = (k / seg) * TAU; row.push(v(Math.cos(a) * r, y, Math.sin(a) * r, (k / seg) * Math.round(f.r0 * 6), t, [2, 0, 0, 0])); }
      if (prev) for (let k = 0; k < seg; k++) quad(prev[k], prev[k + 1], row[k + 1], row[k]);
      prev = row;
    }
  }
  const mat = shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`attribute vec4 aD; varying vec2 vU; varying vec4 vD; varying vec3 vW;
      void main(){ vU = uv; vD = aD; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`varying vec2 vU; varying vec4 vD; varying vec3 vW;
      void main(){
        vec3 V = normalize(cameraPosition - vW); vec3 c; float a;
        vec3 light = uAmbSky*1.1 + uSunCol*.75;
        if (vD.x < .5) {
          float r = length(vU);
          vec2 q = vU*.35;
          float n1 = texture2D(uNoise, q + uTime*vec2(.05,.03)).b, n2 = texture2D(uNoise, q*1.3 - uTime*vec2(.04,-.05)).b;
          float caus = smoothstep(.55,.9,(n1+n2)*.5 + .12);
          float rip = 0., foam = 0.;
          for (int i=0;i<2;i++){ float h = i==0 ? vD.z : vD.w; if (h<=0.) continue; float d = abs(r-h);
            rip += smoothstep(.6,1.,sin(d*16.-uTime*7.))*exp(-d*1.8);
            foam = max(foam, (1.-smoothstep(.02,.28,d + (texture2D(uNoise, vU*1.2+uTime*.2).a-.5)*.3))); }
          vec3 base = mix(vec3(.05,.36,.62), vec3(.16,.72,.74), smoothstep(0., vD.y, r));
          c = base*light*.95 + caus*vec3(.25,.4,.4)*light;
          float fr = pow(1.-max(V.y,0.), 3.);
          c = mix(c, hdSky(reflect(-V, vec3(0,1,0))), fr*.55);
          float edge = smoothstep(vD.y-.18, vD.y-.02, r);
          c = mix(c, vec3(1.05,1.12,1.15), clamp(rip*.55 + foam*.85 + edge*.4, 0., 1.));
          a = 1.;
        } else if (vD.x < 1.5) {
          float e = 1.-abs(vU.x);
          float n = texture2D(uNoise, vec2(vU.x*.2+vD.y, vU.y*1.5-uTime*1.6)).r;
          c = mix(vec3(.45,.8,.95), vec3(1.15,1.2,1.25), smoothstep(.2,.8,e*.6+n*.6));
          a = smoothstep(0.,.5,e)*(.55+.45*n)*(1.-smoothstep(.85,1.,vU.y)*.5);
        } else {
          float n = texture2D(uNoise, vec2(vU.x*.8, vU.y*.5-uTime*1.3)).r;
          float s = texture2D(uNoise, vec2(vU.x*1.7, vU.y*.25-uTime*.9)).a;
          c = mix(vec3(.5,.82,.95), vec3(1.1,1.18,1.22), smoothstep(.4,.7,s));
          a = (.25 + .6*smoothstep(.4,.65,n*.6+s*.5)) * smoothstep(0.,.1,vU.y);
        }
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), a);
      }`,
  });
  const m = new THREE.Mesh(geo(P, U, D, I), mat); m.renderOrder = 3; m.userData.noReflect = true;
  return m;
}

/** Ballistic droplets. src: [{ p:[x,y,z], v:[x,y,z], spread, life, n, size }] in world space. */
export function spray(src) {
  const R = rng(77), P = [], U = [], D = [], E = [], I = [];
  for (const s of src) {
    const n = qn(s.n);
    for (let i = 0; i < n; i++) {
      const b = P.length / 3, vel = s.v.map((q) => q + (R() - 0.5) * s.spread), ph = R(), sz = s.size * (0.6 + R() * 0.8);
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(...s.p); U.push(x, y); D.push(...vel, s.life); E.push(ph, sz); }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  const g = geo(P, U, D, I); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 2));
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */`attribute vec4 aD; attribute vec2 aE; varying vec2 vU; varying float vA; varying vec3 vW;
      void main(){ float k = fract(uTime/aD.w + aE.x), t = k*aD.w; vec3 p = position + aD.xyz*t; p.y -= 4.9*t*t;
        vec4 mv = viewMatrix*vec4(p,1.); mv.xy += uv*aE.y; vU = uv; vW = p; vA = smoothstep(0.,.1,k)*(1.-smoothstep(.75,1.,k)); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`varying vec2 vU; varying float vA; varying vec3 vW;
      void main(){ float a = (1.-smoothstep(.3,1.,length(vU)))*vA*.85; gl_FragColor = vec4(hdDim(hdFog(vec3(1.2,1.35,1.45), vW)), a); }`,
  }));
  m.renderOrder = 4; m.userData.noReflect = true;
  return m;
}

/** Stylized flames with drifting embers. list: [[x,y,z,size]] */
export function flames(list) {
  const R = rng(31), P = [], U = [], D = [], I = [];
  const add = (p, d) => { const b = P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(p[0], p[1], p[2]); U.push(x, y); D.push(...d); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (const f of list) {
    add(f, [0, f[3], R() * 10, 0]);
    for (let i = 0; i < qn(8); i++) add(f, [1, f[3], R() * 10, R()]);
  }
  const m = new THREE.Mesh(geo(P, U, D, I), shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`attribute vec4 aD; varying vec2 vU; varying vec4 vD; varying float vK;
      void main(){ vU = uv; vD = aD; vK = 0.; vec3 p = position; vec2 o;
        if (aD.x < .5) { o = vec2(uv.x*.75, (uv.y*.5+.5)*2.1 - .1)*aD.y; }
        else { vK = fract(uTime*(.35+aD.w*.3) + aD.z); p += vec3(sin(aD.z*7.+vK*5.)*.5, .4+vK*3.2, cos(aD.z*5.+vK*4.)*.5)*aD.y; p.xz += uWind.xy*vK*vK*1.5; o = uv*.045*max(aD.y,.8); }
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = aD.x < .5 ? vec3(0,1,0) : vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        gl_Position = projectionMatrix*viewMatrix*vec4(p + right*o.x + up*o.y, 1.); }`,
    fragmentShader: /* glsl */`varying vec2 vU; varying vec4 vD; varying float vK;
      void main(){ vec3 c;
        if (vD.x < .5) { float y = vU.y*.5+.5;
          float n = texture2D(uNoise, vec2(vU.x*.35+vD.z, y*.6-uTime*.9)).r;
          float n2 = texture2D(uNoise, vec2(vU.x*.7+vD.z*2., y*1.1-uTime*1.5)).g;
          float x = vU.x + (n-.5)*.7*y;
          float body = (1.-abs(x)/(max(.02,(1.-y)*.95))) * smoothstep(0.,.12,y) - y*.35 + (n2-.5)*.9;
          float f1 = smoothstep(.12,.2,body), f2 = smoothstep(.45,.55,body), f3 = smoothstep(.8,.9,body);
          c = f1*vec3(1.6,.35,.05) + f2*vec3(1.2,.7,.1) + f3*vec3(1.,1.1,.6);
          c += vec3(.5,.18,.03)*max(0.,1.-length(vec2(vU.x,vU.y+.4)))*.5;
        } else c = vec3(3.,1.2,.2)*(1.-smoothstep(.2,1.,length(vU)))*(1.-vK);
        gl_FragColor = vec4(hdDim(c), 1.); }`,
  }));
  m.renderOrder = 5; m.userData.noReflect = true;
  return m;
}
