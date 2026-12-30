import * as THREE from 'three';
import { toon, shader } from '../../../../../hd/shared.js';
import { surfaceArray } from '../../../../../hd/town/tex.js';

// Material of the Underground Path: the town kit's surfaces plus procedural tiles and brick,
// lit by baked lamplight. Extra layers: 20 floor tiles, 21 wall tiles, 22 brick, 23 hub mosaic, 24 flagstones.

export const TILE = { floor: 20, wall: 21, brick: 22, mosaic: 23, flag: 24 };

let mat;
function passageMat() {
  return (mat ||= toon({
    vertexColors: true, key: 'r5-passage', soft: 0.2, ramp: 0.02, amb: 1.0,
    uniforms: { uSurf: { value: surfaceArray() } },
    vhead: 'attribute vec4 aS; attribute vec4 aL; varying vec4 vS; varying vec4 vL; varying vec2 vT;',
    vert: 'vS = aS; vL = aL; vT = uv;',
    fhead: /* glsl */`uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec4 vL; varying vec2 vT;
      float r5gloss = 0.;
      // x: hash, y: grout mask, z: bevel
      vec3 r5cell(vec2 q, vec2 sz, float shift, float aa){
        vec2 g = q/sz; g.x += mod(floor(g.y), 2.)*shift;
        vec2 id = floor(g), f = fract(g), e = min(f, 1.-f)*sz; float d = min(e.x, e.y);
        float fade = 1.-smoothstep(.05, .3, aa);
        return vec3(hdHash(id+3.7), mix(1., smoothstep(.012, .035+aa, d), fade*.9+.1), smoothstep(0., .1, d));
      }`,
    frag: /* glsl */`
      float ly = floor(vS.x+.5);
      vec3 alb = diffuseColor.rgb;
      float aa = clamp(length(fwidth(vT)), .002, .4);
      vec4 nz = texture2D(uNoise, vHdW.xz*.11 + vHdW.y*.07);
      if (ly > 19.5) {
        vec2 q = vT; vec3 col = alb;
        if (ly < 20.5) {
          // q.x along, q.y across
          float e = abs(q.y);
          vec3 t = r5cell(vec2(q.x+q.y, q.x-q.y)*.7071, vec2(.75), 0., aa);
          vec2 g = floor(vec2(q.x+q.y, q.x-q.y)*.7071/.75);
          float chk = mod(g.x+g.y, 2.);
          col = mix(vec3(.56,.46,.35), vec3(.47,.37,.28), chk)*(.92+.16*t.x);
          float mask = t.y;
          if (e < 1.9) {
            vec3 u = r5cell(q, vec2(.95), 0., aa);
            vec2 f = fract(q/.95)-.5;
            float dia = 1.-smoothstep(.24, .26+aa, abs(f.x)+abs(f.y));
            col = mix(vec3(.64,.55,.43)*(.92+.14*u.x), vec3(.52,.24,.15), dia*.7);
            mask = u.y;
          }
          if (e > 1.9 && e < 2.35) { vec3 u = r5cell(q, vec2(.45), 0., aa); col = vec3(.16,.26,.30)*(.85+.3*u.x); mask = u.y; }
          if (e > 4.6) { vec3 u = r5cell(q, vec2(1.1, .55), .5, aa); col = vec3(.40,.33,.27)*(.85+.3*u.x); mask = u.y; }
          col *= mix(.55, 1., mask)*(.9+.16*nz.r);
          r5gloss = mask;
        } else if (ly < 21.5) {
          vec3 t = r5cell(q, vec2(.6, .4), .5, aa);
          col = alb*(.88+.22*t.x)*mix(.6, 1., t.y)*(.92+.08*t.z);
          r5gloss = t.y*.8;
        } else if (ly < 22.5) {
          vec3 t = r5cell(q, vec2(.9, .42), .5, aa);
          col = alb*(.84+.3*t.x)*(.88+.12*t.z)*(.9+.2*nz.g);
          col = mix(alb*.55+vec3(.06,.05,.04), col, t.y);
        } else if (ly < 23.5) {
          float r = length(q), a = atan(q.y, q.x+1e-5);
          float row = floor(r/.8), n = max(8., floor((row+.5)*.8*7.));
          vec2 g = vec2((a/6.2832+.5)*n + mod(row,2.)*.5, r/.8);
          vec2 f = fract(g); float d = min(min(f.x,1.-f.x)*6.2832*(row+.5)*.8/n, min(f.y,1.-f.y)*.8);
          float h = hdHash(vec2(mod(floor(g.x),n), row));
          col = mix(vec3(.66,.55,.40), vec3(.52,.40,.29), h);
          float k = (a/6.2832+.5)*12., st = abs(fract(k)-.5)*2.;
          float star = 1.-smoothstep(-.02, .02, r - mix(5.2, 2.2, st));
          col = mix(col, fract(k)>.5 ? vec3(.75,.48,.12) : vec3(.55,.20,.12), star);
          if (r < 1.5) col = vec3(.80,.55,.15);
          if ((r > 5.6 && r < 6.4) || (r > 8.0 && r < 8.8)) col = vec3(.16,.26,.30)*(.85+.3*h);
          float mask = mix(1., smoothstep(.012,.04+aa,d), (1.-smoothstep(.04,.2,aa))*(1.-star*.8));
          col *= mix(.55,1.,mask)*(.9+.16*nz.r);
          r5gloss = mask;
        } else {
          vec3 t = r5cell(q, vec2(1.2, .8), .5, aa);
          col = alb*(.82+.3*t.x)*mix(.6,1.,t.y)*(.9+.2*nz.r);
        }
        diffuseColor.rgb = col;
      } else {
        diffuseColor.rgb *= texture(uSurf, vec3(vT, ly)).rgb*1.25*(.93+nz.r*.14);
      }
    `,
    outc: /* glsl */`
      float fx = floor(vS.z+.5);
      vec3 Vw = normalize(cameraPosition-vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      float fl = .96 + .04*sin(uTime*5. + vHdW.x*.7 + vHdW.z*.5);
      // vL.a: how enclosed this point is
      outgoingLight = outgoingLight*mix(1., .4, vL.a) + diffuseColor.rgb*vL.rgb*fl;
      if (r5gloss > 0.) {
        float fr = pow(1.-max(dot(Nw,Vw),0.), 3.);
        outgoingLight += vL.rgb*fr*.35*r5gloss;
      }
      if (fx == 1. || fx == 7.) {
        float fr = 1.-max(dot(Nw,Vw),0.);
        outgoingLight += (diffuseColor.rgb*.6+.2)*(fr*fr*.3 + .12)*(vL.rgb + .3);
      } else if (fx == 3.) {
        float c = max(dot(Nw,Vw),0.);
        outgoingLight = diffuseColor.rgb*(1.4+1.6*c*c)*fl;
      } else if (fx == 11.) {
        outgoingLight = diffuseColor.rgb*1.5 + outgoingLight*.2;
      } else if (fx == 2. || fx == 6.) {
        vec2 c = (vT-vec2(.5,.45))*vec2(1.3,1.1);
        outgoingLight = mix(vec3(.5,.25,.1), vec3(1.6,1.05,.5), 1.-smoothstep(.05,.75,length(c)));
      } else if (fx == 8.) {
        float n = texture2D(uNoise, vHdW.xz*.3+uTime*.03).r;
        outgoingLight = diffuseColor.rgb*(.5+.5*n)*(vL.rgb+.5);
      }
    `,
  }));
}

/**
 * Turns a kit into a mesh with lamplight baked per vertex.
 * lamps: [[x, y, z, power, radius, col?]]. enclose(x, z) -> 0..1.
 */
export function litMesh(K, lamps, enclose, o = {}) {
  const g = K.geometry(), n = K.n, P = K.P, N = K.N, L = new Float32Array(n * 4);
  const amb = o.amb || [0.16, 0.12, 0.12];
  // bucket lamps along z
  const cache = new Map();
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
    const key = Math.round(x) * 1000 + Math.round(z);
    let e = cache.get(key); if (e === undefined) cache.set(key, (e = enclose(x, z)));
    let r = amb[0] * e, gg = amb[1] * e, b = amb[2] * e;
    for (let j = 0; j < lamps.length; j++) {
      const l = lamps[j], dx = l[0] - x, dz = l[2] - z, R = l[4];
      if (dx > R || dx < -R || dz > R || dz < -R) continue;
      const dy = l[1] - y, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > R * R) continue;
      const d = Math.sqrt(d2) || 1e-3, f = 1 - d / R, w = Math.max(0, (dx * nx + dy * ny + dz * nz) / d) * 0.75 + 0.25;
      const k = l[3] * f * f * (1.5 - 0.5 * f) * w, c = l[5];
      if (c) { r += c[0] * k; gg += c[1] * k; b += c[2] * k; } else { r += k; gg += k * 0.62; b += k * 0.3; }
    }
    L[i * 4] = r; L[i * 4 + 1] = gg; L[i * 4 + 2] = b; L[i * 4 + 3] = e;
  }
  g.setAttribute('aL', new THREE.BufferAttribute(L, 4));
  const m = new THREE.Mesh(g, passageMat()); m.castShadow = o.cast ?? true; m.receiveShadow = true; m.userData.noReflect = true;
  return m;
}

/** Soft halos around lamps: [[x, y, z, size]]. */
export function halos(list, col = [1.0, 0.6, 0.25]) {
  const pos = [], q = [], idx = [];
  list.forEach(([x, y, z, s], i) => {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, y, z); q.push(a, b, s, i * 0.37); }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(q, 4)); g.setIndex(idx);
  g.computeBoundingSphere(); g.boundingSphere.radius += 3;
  const m = new THREE.Mesh(g, shader({
    uniforms: { uC: { value: new THREE.Vector3(...col) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aH; varying vec3 vH; void main(){ vec4 mv = viewMatrix*vec4(position,1.); float d = -mv.z; mv.xy += aH.xy*aH.z; mv.z += .4;
      vH = vec3(aH.xy, smoothstep(1.,4.,d)*(1.-smoothstep(50.,80.,d))*(.92+.08*sin(uTime*6.+aH.w*9.))); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uC; varying vec3 vH; void main(){ float r = length(vH.xy); float a = max(0.,1.-r); a = a*a*a*.55 + smoothstep(.5,.0,r)*.12; gl_FragColor = vec4(uC*a*vH.z*(1.-uDim), 1.); }`,
  }));
  m.renderOrder = 6; m.userData.noReflect = true; m.userData.keep = true; m.matrixAutoUpdate = false;
  return m;
}
