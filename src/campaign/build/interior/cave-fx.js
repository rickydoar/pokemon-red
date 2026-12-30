import * as THREE from 'three';
import { clamp } from '../../../core.js';
import { shader, U as GU, QUALITY } from '../../../hd/shared.js';
import { detailTextures } from '../../../hd/terrain/bake.js';
import { rgb } from '../../../hd/town/kit.js';
import { LIGHT_GLSL } from '../../../hd/cave/light.js';
import { Mesh3 } from '../../../hd/cave/geo.js';
import { glc, CUT_GLSL } from '../../../hd/cave/mats.js';
import { LOW_GLSL } from './cave-mat.js';

// Water, snowfall, ground mist and portal openings for the campaign caves.

const FOGK = 'float cvFogK(vec3 w){ return exp(-length(w-cameraPosition)*uFogDensity*1.1); }';

function quads(n, fill) {
  const P = new Float32Array(n * 12), C = new Float32Array(n * 12), D = new Float32Array(n * 16), I = new Uint32Array(n * 6);
  const K = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < n; i++) {
    const { p, c, d } = fill(i);
    for (let k = 0; k < 4; k++) { const o = i * 4 + k; P.set(p, o * 3); C.set(c, o * 3); D.set([K[k][0], K[k][1], d[0], d[1]], o * 4); }
    I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('aD', new THREE.BufferAttribute(D, 4)); g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}

/** Snow drifting down through a box that follows the view. */
export function snowfall(U, R, amount = 1) {
  const n = Math.round(1100 * amount * clamp(QUALITY.k, 0.4, 1.3));
  const g = quads(n, () => ({ p: [R(), R(), R()], c: [0.9 + R() * 0.3, 0.95 + R() * 0.2, 1.1], d: [0.022 + R() * R() * 0.04, R()] }));
  const m = new THREE.Mesh(g, shader({
    uniforms: U, vertexColors: true, transparent: true, depthWrite: false,
    vertexShader: FOGK + /* glsl */`
      uniform vec4 uCvFollow; attribute vec4 aD; varying vec2 vQ; varying vec4 vC;
      void main(){
        vec3 box = vec3(34., 13., 34.);
        float ph = aD.w*6.283, sp = .7+fract(aD.w*7.3)*.7;
        vec3 p = position*box;
        p.y -= uTime*.9*sp; p.x += uTime*.45 + sin(uTime*.8*sp+ph)*.5; p.z += uTime*.2 + cos(uTime*.6*sp+ph*1.3)*.4;
        vec3 o = uCvFollow.xyz - vec3(17., 3.6, 17.);
        vec3 l = mod(p-o, box); p = o+l;
        vec4 mv = viewMatrix*vec4(p,1.); float d = max(-mv.z,.1);
        float s = max(aD.z, d*.0018);
        vec3 e = abs(l/box-.5)*2.;
        float a = (1.-smoothstep(.75,1.,max(e.x,e.z)))*smoothstep(0.,.8,l.y)*(1.-smoothstep(10.,13.,l.y))*smoothstep(3.,7.,d);
        vC = vec4(color*1.15, a*.85*min(1.,aD.z/s*1.3));
        mv.xy += aD.xy*s; vQ = aD.xy; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`varying vec2 vQ; varying vec4 vC;
      void main(){ float a = smoothstep(1.,.2,length(vQ)); gl_FragColor = vec4(hdDim(vC.rgb), a*vC.a); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 13; m.name = 'cave-snow';
  return m;
}

/** Sheets of mist lying over the floor: [{x,y,z,r,col,k}]. */
export function groundMist(U, list, R) {
  const g = quads(list.length, (i) => { const m = list[i]; return { p: [m.x, m.y, m.z], c: rgb(m.col).map((v) => v * m.k), d: [m.r, R() * 10] }; });
  const m = new THREE.Mesh(g, shader({
    uniforms: U, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: FOGK + /* glsl */`
      attribute vec4 aD; varying vec2 vQ; varying vec3 vC; varying vec3 vW; varying float vS;
      void main(){
        vec3 p = position + vec3(aD.x*aD.z + sin(uTime*.07+aD.w)*1.5, 0., aD.y*aD.z);
        vC = color*cvFogK(p)*smoothstep(1.,5.,length(p-cameraPosition)); vQ = aD.xy; vW = p; vS = aD.w;
        gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec3 vC; varying vec3 vW; varying float vS;
      void main(){
        float a = max(1.-length(vQ),0.); a = a*a*(3.-2.*a);
        float n = texture2D(uNoise, vW.xz*.045+vec2(uTime*.012,uTime*.005)+vS).r*.65 + texture2D(uNoise, vW.xz*.11-vec2(uTime*.008,-uTime*.01)+vS*.3).g*.35;
        gl_FragColor = vec4(hdDim(vC*a*smoothstep(.3,.8,n)*1.8),1.);
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 11; m.name = 'cave-mist';
  return m;
}

/**
 * Cave water without a mirror pass. `refl` lights are mirrored analytically; the nearest few are
 * picked as the player moves.
 */
export function caveWater(U, F, L, refl) {
  const { G, wet, level, surfY } = F, st = Math.max(1, Math.round(0.8 / G.s)), W = Math.floor((G.W - 1) / st) + 1, H = Math.floor((G.H - 1) / st) + 1;
  const M = new Mesh3(4096), map = new Int32Array(W * H).fill(-1), dep = new Float32Array(W * H), c = rgb(L.water);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * st * G.W + i * st;
    dep[j * W + i] = wet.a[k] > 1.2 ? -1 : level.a[k] - surfY.a[k];
  }
  const vid = (i, j) => {
    const q = j * W + i; if (map[q] >= 0) return map[q];
    const k = j * st * G.W + i * st;
    return (map[q] = M.v(G.x0 + i * st * G.s, level.a[k], G.z0 + j * st * G.s, 0, 1, 0, c, 1, dep[q], clamp(-wet.a[k], -2, 12)));
  };
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const q = j * W + i;
    if (Math.max(dep[q], dep[q + 1], dep[q + W], dep[q + W + 1]) <= 0) continue;
    const a = vid(i, j), b = vid(i + 1, j), d = vid(i + 1, j + 1), e = vid(i, j + 1);
    if (Math.abs(M.P[a * 3 + 1] - M.P[d * 3 + 1]) > 0.5) continue;
    M.tri(a, d, b); M.tri(a, e, d);
  }
  if (!M.ni) return null;
  const NR = 8, NW = 8, rp = [], rc = [];
  for (let i = 0; i < NR; i++) { rp.push(new THREE.Vector4(0, -999, 0, 1)); rc.push(new THREE.Color(0, 0, 0)); }
  const rip = Array.from({ length: NW }, () => new THREE.Vector4(0, 0, -99, 0));
  const mat = shader({
    uniforms: { ...U, uPaint: { value: detailTextures().paint }, uRP: { value: rp }, uRC: { value: rc }, uRip: { value: rip }, uDeep: { value: new THREE.Color(L.deep) }, uSky: { value: new THREE.Color(L.env.horizon) }, uIce: { value: L.ice ? 1 : 0 } },
    vertexColors: true, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`attribute vec4 aD; varying vec3 vW; varying vec2 vDep; varying vec3 vT; void main(){ vW = position; vDep = aD.xy; vT = color; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: LIGHT_GLSL + /* glsl */`
      uniform sampler2D uPaint; uniform vec4 uRP[${NR}]; uniform vec3 uRC[${NR}]; uniform vec4 uRip[${NW}]; uniform vec3 uDeep; uniform vec3 uSky; uniform float uIce;
      varying vec3 vW; varying vec2 vDep; varying vec3 vT;
      void main(){
        vec2 p = vW.xz; float dep = max(vDep.x,0.); vec3 tint = vT;
        vec3 toC = cameraPosition-vW; float dist = length(toC); vec3 V = toC/max(dist,1e-3);
        vec4 a = texture2D(uNoise, p*.07+uTime*vec2(.01,.007));
        vec4 b = texture2D(uNoise, p*.15-uTime*vec2(.009,.012)+.5);
        vec2 g = (a.rg-.5)+(b.gr-.5)*.6;
        float ring = 0.;
        vec2 cell = floor(p/6.); float h = hdHash(cell+3.1);
        float tt = uTime*.3+h*7.; float cyc = floor(tt), ph = fract(tt);
        vec2 ctr = (cell+.3+.4*vec2(hdHash(cell+cyc), hdHash(cell.yx+cyc*1.7)))*6.;
        vec2 o = p-ctr; float rr = length(o);
        float dr = (sin((rr-ph*1.6)*12.)*.5+.5)*(1.-smoothstep(0.,.4,abs(rr-ph*1.6)))*(1.-ph)*step(.45,h);
        ring += smoothstep(.5,.95,dr)*.45; g += o/max(rr,.01)*dr*.8;
        for (int i = 0; i < ${NW}; i++) {
          vec4 R = uRip[i]; float age = uTime-R.z; if (age < 0. || age > 2.6) continue;
          vec2 q = p-R.xy; float l = length(q); float front = .5+age*2.6;
          float w = (1.-smoothstep(0.,.9,abs(l-front)))*(1.-age/2.6)*R.w;
          float wv = sin((l-front)*7.);
          g += q/max(l,.01)*wv*w*1.5; ring += smoothstep(.4,1.,wv)*w;
        }
        vec3 N = normalize(vec3(g.x*.08, 1., g.y*.08));
        float ndv = max(dot(N,V),0.);
        float fres = .06+.94*pow(1.-ndv,3.5);
        vec3 irr = cvIrr(vW+vec3(0.,.8,0.));
        vec3 fv = uCvFollow.xyz-vW; float ff = clamp(1.-length(fv)/max(uCvFollow.w,1e-3),0.,1.); irr += uCvFollowC*ff*ff;
        vec3 li = min(irr,vec3(1.5));
        float dk = smoothstep(0.,1.6,dep);
        vec3 shallow = tint*mix(.5,.55,uIce), deep = mix(tint*vec3(.1,.25,.6), uDeep, .6);
        vec3 body = mix(shallow, deep, dk)*(.75+li*.35);
        vec2 cp = p - V.xz*min(dep,2.)*.5;
        float c1 = texture2D(uPaint, cp/5.+uTime*vec2(.018,.012)).b, c2 = texture2D(uPaint, mat2(.8,.6,-.6,.8)*cp/6.3-uTime*vec2(.016,.018)).b;
        float cs = smoothstep(.3,1.1,c1*c2*2.+(c1+c2)*.3);
        body += tint*cs*(.4*(1.-dk*.8));
        body += tint*.14*smoothstep(.4,.8,a.g)*dk;
        // soft wave bands keep the surface alive from above
        float wb = texture2D(uNoise, p*vec2(.05,.11)+g*.05+uTime*vec2(.006,.01)).g;
        body += tint*smoothstep(.6,.66,wb)*.07;
        vec3 Rf = reflect(-V, N);
        vec3 refl = uSky*.45 + cvIrr(vW+vec3(Rf.x*6.,2.,Rf.z*6.))*.5 + irr*.15;
        for (int i = 0; i < ${NR}; i++) {
          vec3 Lv = uRP[i].xyz-vW; float l = length(Lv); Lv /= max(l,1e-3);
          vec2 hz = normalize(Lv.xz+1e-4), rz = normalize(Rf.xz+1e-4);
          float side = dot(hz,rz) > 0. ? abs(hz.x*rz.y-hz.y*rz.x) : 1.;
          float wdt = .05*uRP[i].w*(6./(l+4.))+.015;
          float s = (1.-smoothstep(0.,wdt*1.6,side))*(1.-smoothstep(.1,.9,abs(Lv.y-Rf.y)));
          refl += uRC[i]*s*s*(1.-smoothstep(12.,40.,l));
        }
        float rk = clamp(fres*.8+.18, 0., .85)*smoothstep(0.,.4,dep);
        vec3 c = mix(body, refl*mix(vec3(1.),tint*1.5,.2), rk) + body*.3*rk;
        float sp = texture2D(uNoise, p*vec2(.45,1.2)+uTime*vec2(.02,.03)).a*texture2D(uNoise, p*vec2(.6,1.)-uTime*.022).a;
        c += (li+tint*.6)*smoothstep(.52,.64,sp)*1.1;
        float sh = dep+(a.r-.5)*.12;
        float foam = (1.-smoothstep(.02,.08,sh))*(.55+.45*smoothstep(.3,.6,b.r));
        float lap = (1.-smoothstep(0.,.07,abs(fract(sh*2.2-uTime*.2)-.5)))*(1.-smoothstep(.1,.6,sh))*smoothstep(.35,.6,b.g);
        c += mix(tint,vec3(1.),.65)*(foam*.5+lap*.35+ring*.4)*(.7+min(irr,vec3(1.))*.4);
        float alpha = max(mix(.55,.93,dk), max(foam*.8, rk))*smoothstep(0.,.05,vDep.x);
        gl_FragColor = vec4(hdDim(hdFog(c,vW)), clamp(alpha,0.,1.));
      }`,
  });
  const mesh = new THREE.Mesh(M.geometry(), mat); mesh.renderOrder = 2; mesh.name = 'cave-water';
  let ri = 0, lx = 1e9, lz = 1e9;
  const pick = (x, z) => {
    lx = x; lz = z;
    const near = refl.map((r) => [Math.hypot(r.x - x, r.z - z) - (r.size || 1) * 2, r]).sort((a, b) => a[0] - b[0]).slice(0, NR);
    for (let i = 0; i < NR; i++) { const r = near[i]?.[1]; if (r) { rp[i].set(r.x, r.y, r.z, r.size || 1); rc[i].set(r.col).multiplyScalar(r.k ?? 1); } else rc[i].setRGB(0, 0, 0); }
  };
  pick(G.x0 + G.W * G.s / 2, G.z0 + G.H * G.s / 2);
  return {
    mesh, object: mesh,
    y: (x, z) => F.level.at(x, z),
    ripple(x, z, s = 1) {
      if (x && typeof x === 'object') { s = z ?? 1; z = x.z; x = x.x; }
      if (!Number.isFinite(x) || !Number.isFinite(z)) return;
      rip[ri++ % NW].set(x, z, GU.uTime.value, clamp(Number.isFinite(s) ? s : 1, 0.2, 1.5));
    },
    update(x, z) { if (Math.hypot(x - lx, z - lz) > 6) pick(x, z); },
    setReflections() {},
  };
}

/**
 * The far end of a portal. Geometry carries aD = (u, v, kind, seed) with u,v in -1..1.
 * kind 0 dark tunnel, 1 daylight, 2 snowy daylight, 3 glow from below, 4 light from above.
 */
export function portalGlow(U) {
  return shader({
    uniforms: U, vertexColors: true, side: THREE.DoubleSide,
    vertexShader: LOW_GLSL + /* glsl */`attribute vec4 aD; varying vec4 vD; varying vec3 vW; varying vec3 vC; varying vec3 vN;
      void main(){ vD = aD; vC = color; vN = normal; vW = (modelMatrix*vec4(position,1.)).xyz; float lk; vec3 q = vW; q.y = lowY(vW, lk); gl_Position = projectionMatrix*viewMatrix*vec4(q,1.); }`,
    fragmentShader: CUT_GLSL + /* glsl */`
      varying vec4 vD; varying vec3 vW; varying vec3 vC; varying vec3 vN;
      void main(){
        CV_DISSOLVE(vW, .0)
        vec2 q = vD.xy; float kind = vD.z, r = length(vec2(q.x, max(q.y,-.6))*.9); vec3 c;
        vec3 V = normalize(vW-cameraPosition), T = normalize(cross(vec3(0.,1.,0.), vN)+vec3(1e-4,0.,0.));
        vec2 par = vec2(dot(V,T), V.y)*.45;
        if (kind < .5) {
          // a passage winding away into the dark, with a far glimmer
          vec2 w = q + par*.6;
          float n = texture2D(uNoise, w*.6+vD.w).r;
          float rings = .5+.5*sin(length(w)*14.-n*4.);
          float core = 1.-smoothstep(0.,.75,length((w-vec2(.1,-.25))*vec2(1.,1.2)));
          c = vC*(.02+.04*rings*smoothstep(.3,1.,r)) + vC*core*core*.4*(.85+.15*sin(uTime*1.7+vD.w*9.));
          c += vC*.06*smoothstep(.6,1.1,r);
        } else if (kind < 2.5) {
          vec2 w = q*.7 + par;
          float n = texture2D(uNoise, w*.5+vD.w).r;
          bool snowy = kind > 1.5;
          vec3 sky = mix(${glc(0xfff0d0, 2.4)}, ${glc(0x9cd0ff, 2.1)}, smoothstep(-.1,.7,w.y));
          float cl = smoothstep(.55,.7,texture2D(uNoise, w*vec2(.4,1.)+vec2(uTime*.005,0.)).g)*smoothstep(0.,.3,w.y);
          sky = mix(sky, vec3(2.8), cl*.6);
          float h1 = .0+.12*sin(w.x*4.+1.)+.1*n, h2 = -.22+.08*sin(w.x*6.+3.)+.12*texture2D(uNoise, vec2(w.x*1.5,.3)).r;
          c = sky;
          c = mix(c, snowy ? ${glc(0xb8d0ec, 1.9)} : ${glc(0x9ab8d8, 1.8)}, 1.-smoothstep(h1-.015,h1+.015,w.y));
          c = mix(c, snowy ? ${glc(0xe8f2ff, 2.0)} : ${glc(0x8ab070, 1.6)}, 1.-smoothstep(h2-.015,h2+.015,w.y));
          c = mix(c, vC*2.1, .3+.55*smoothstep(.3,1.1,r));
          c *= mix(.45, 1., smoothstep(-1.3,-.7,q.y));
        } else {
          float n = texture2D(uNoise, q*.5+vD.w+uTime*.02).r;
          float core = 1.-smoothstep(.1,1.,length(q)+(n-.5)*.3);
          c = kind < 3.5 ? vC*(.015+core*core*core*.35) : vC*(1.2+core*1.4);
        }
        gl_FragColor = vec4(hdDim(mix(c, hdFog(c,vW), .4)),1.);
      }`,
  });
}

/** Soft additive pools of light on the floor: aD = (u, v, falloff, 0). */
export function floorGlow(U) {
  return shader({
    uniforms: U, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: /* glsl */`attribute vec4 aD; varying vec4 vD; varying vec3 vC; varying vec3 vW;
      void main(){ vD=aD; vC=color; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: FOGK + /* glsl */`varying vec4 vD; varying vec3 vC; varying vec3 vW;
      void main(){
        // a fan of light spilling out of a doorway: v runs 0 at the door to 1 at the far end
        float u = abs(vD.x)/(.55+.45*vD.y);
        float a = (1.-smoothstep(.4,1.,u))*pow(1.-clamp(vD.y,0.,1.),1.6);
        float rays = .7+.6*texture2D(uNoise, vec2(vD.x*.5+vD.w, vD.y*.1-uTime*.01)).r;
        gl_FragColor = vec4(hdDim(vC*a*rays*cvFogK(vW)),1.);
      }`,
  });
}

/** Beams with no roof to come from fade in out of the dark. */
export function softenBeams(mesh) {
  const m = mesh.material;
  m.fragmentShader = m.fragmentShader.replace('float along = smoothstep(0.,.12,vD.y)', 'float along = smoothstep(0.,.55,vD.y)');
  return mesh;
}
