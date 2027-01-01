import * as THREE from 'three';
import { lerp, smooth, rng } from '../../../../core.js';
import { shader, QUALITY } from '../../../../hd/shared.js';
import { rgb } from '../../../../hd/town/kit.js';
import { Mesh3 } from '../../../../hd/cave/geo.js';
import { LIGHT_GLSL } from '../../../../hd/cave/light.js';
import { glc, CUT_GLSL } from '../../../../hd/cave/mats.js';
import { FOAM } from '../layout/seafoam.js';
import { WATER_Y, FALL_X, OUT_X, PITS, PIT_R, RUNNELS, channelD } from './foam-shape.js';
import { iceTexture } from './foam-tex.js';
import { spike, V } from './foam-forms.js';
import { crystal } from '../../../../hd/cave/forms.js';

// The torrent of Riptide Hollow, the falls and pits that feed it, and the ice crossing that forms once it is dammed.
// uFlow: x turbulence 0..1, y flow phase, z freeze 0..1, w surge.
// uPit: x, y = how frozen each pit is.

const T = FOAM.torrent;
export const FALL_TOP = 10;
export const ROCKS = [[-24, -21, 1.3], [-15, -23.6, 1.0], [-9, -20.8, 0.8], [8.5, -23.4, 1.1], [15, -21.2, 0.9], [22, -23.5, 1.2], [-29, -24, 1]];

const COMMON = /* glsl */`
uniform vec4 uFlow; uniform vec4 uPit; uniform sampler2D uIce;
`;

function waterGeometry(S) {
  const M = new Mesh3(4096), W = [1, 1, 1];
  // channel: aD = (along, across, depth, kind 0)
  const s = QUALITY.low ? 1 : 0.6, x0 = FALL_X - 2, x1 = OUT_X + 2, z0 = T.z - 5.5, z1 = T.z + 5;
  const nx = Math.ceil((x1 - x0) / s), nz = Math.ceil((z1 - z0) / s), map = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
  const dep = (x, z) => WATER_Y - S.floorRaw(x, z);
  const vid = (i, j) => {
    const k = j * (nx + 1) + i;
    if (map[k] < 0) {
      const x = x0 + i * s, z = z0 + j * s;
      let wake = 0; for (const [rx, rz, r] of ROCKS) { const dx = x - rx, dz = Math.abs(z - rz); if (dx > -r - 1 && dx < 9) wake = Math.max(wake, (1 - smooth(r * 0.5, r * 1.6 + Math.max(dx, 0) * 0.15, dz)) * (1 - smooth(0, 9, dx)) * smooth(-r - 1, -r * 0.3, dx)); }
      map[k] = M.v(x, WATER_Y, z, 0, 1, 0, [wake, 0, 0], 1, x, z - T.z, dep(x, z), 0);
    }
    return map[k];
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (channelD(x0 + (i + 0.5) * s, z0 + (j + 0.5) * s) > 0.3) continue;
    const a = vid(i, j), b = vid(i + 1, j), c = vid(i + 1, j + 1), d = vid(i, j + 1); M.tri(a, c, b); M.tri(a, d, c);
  }
  // source falls: kind 1
  for (const [layer, wk, off] of [[0, 1, 0], [1, 0.75, 0.5]]) {
    const nu = 12, nv = 20, v0 = M.n, w = 6.5 * wk;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, out = Math.sqrt(v) * 2.6 + Math.sin(u * Math.PI) * 0.6 + off;
      M.v(FALL_X + out, lerp(FALL_TOP, WATER_Y - 0.2, v), T.z - 0.6 + (u - 0.5) * w * (0.85 + v * 0.3), 1, 0, 0, [layer, 0, 0], 1, v, u, 1, 1);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = v0 + j * (nu + 1) + i; M.quad(q, q + 1, q + nu + 2, q + nu + 1); }
  }
  PITS.forEach(([px, pz], pi) => {
    // whirlpool in the pit: kind 2 + pi
    const n = 32, c = M.v(px, -1.5, pz, 0, 1, 0, W, 1, 0, 0, 1, 2 + pi);
    for (let i = 0; i <= n; i++) { const a = (i / n) * 6.2832, r = PIT_R + 0.3; M.v(px + Math.cos(a) * r, -1.5, pz + Math.sin(a) * r, 0, 1, 0, W, 1, Math.cos(a), Math.sin(a), 1, 2 + pi); if (i) M.tri(c, c + i + 1, c + i); }
    // runnel to the torrent: kind 4 + pi
    const cv = new THREE.CatmullRomCurve3(RUNNELS[pi].map(([x, z]) => new THREE.Vector3(x, 0, z))), len = cv.getLength(), m = Math.ceil(len * 2), v0 = M.n;
    for (let i = 0; i <= m; i++) {
      const t = i / m, p = cv.getPointAt(t), d = cv.getTangentAt(t), w = 0.55 + 0.25 * Math.sin(t * 9 + pi) + t * 0.5;
      for (let k = -2; k <= 2; k++) {
        const x = p.x - d.z * w * k * 0.5, z = p.z + d.x * w * k * 0.5;
        M.v(x, Math.max(S.floor(x, z), WATER_Y + 0.05) + 0.05, z, 0, 1, 0, W, 1, t * len, k * 0.5, t, 4 + pi);
      }
      if (i) for (let k = 0; k < 4; k++) { const q = v0 + i * 5 + k; M.quad(q - 5, q - 4, q + 1, q); }
    }
  });
  return M.geometry();
}

export function waterMat(U, srcX = FALL_X) {
  return shader({
    uniforms: { ...U, uIce: { value: iceTexture() } }, vertexColors: true, transparent: true, side: THREE.DoubleSide,
    vertexShader: COMMON + /* glsl */`
      attribute vec4 aD; varying vec3 vW; varying vec4 vD; varying float vK;
      void main(){
        vec3 p = position; vD = aD; vK = color.r;
        if (aD.w < .5) {
          float amp = uFlow.x*smoothstep(0.,1.2,aD.z);
          float w = sin(p.x*1.1-uFlow.y*1.3+p.z*.7)*.5 + sin(p.x*2.3-uFlow.y*2.1-p.z*1.3)*.3 + sin(p.x*.5-uFlow.y*.7)*.4;
          p.y += (w*.14 + color.r*.2 + .06)*amp;
        } else if (aD.w > 1.5 && aD.w < 3.5) {
          float f = aD.w < 2.5 ? uPit.x : uPit.y;
          p.y += f*1.1 - (1.-length(aD.xy))*.5*(1.-f);
        }
        vW = p; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: COMMON + LIGHT_GLSL + CUT_GLSL + /* glsl */`
      uniform sampler2D uRefl; uniform mat4 uReflMat; uniform float uReflOn;
      varying vec3 vW; varying vec4 vD; varying float vK;
      vec3 frozen(vec2 p, vec3 V, vec3 irr){
        vec2 par = -V.xz/max(V.y,.3);
        vec4 t = texture2D(uIce, p/10.), i1 = texture2D(uIce, (p+par*.5)/7.+.3), i2 = texture2D(uIce, (p+par*1.4)/17.);
        vec3 c = mix(${glc(0x1448a0)}, ${glc(0x48a8ec)}, smoothstep(.3,.8,i2.a*.7+i1.a*.3));
        float cr = max(smoothstep(.5,.95,t.r), smoothstep(.35,.9,i1.r)*.5);
        c = mix(c, ${glc(0xc0e8ff)}, cr*.6);
        return c*(.5+min(irr,vec3(1.5))*.5);
      }
      vec3 mirror(vec3 p, vec2 g, vec3 fallback){
        if (uReflOn < .5) return fallback;
        vec4 rc = uReflMat*vec4(p,1.);
        vec3 r = textureLod(uRefl, clamp(rc.xy/max(rc.w,1e-4)+g,.002,.998), 1.5).rgb;
        return r/(1.+max(r.r,max(r.g,r.b))*.3);
      }
      void main(){
        vec3 toC = cameraPosition-vW; float dist = length(toC); vec3 V = toC/max(dist,1e-3);
        vec3 irr = cvIrr(vW+vec3(0.,1.,0.));
        float kind = floor(vD.w+.5);
        vec3 deep = ${glc(0x0a3a8a)}, mid = ${glc(0x1c8ad0)}, lite = ${glc(0x70d8f8)}, foamC = vec3(1.25,1.45,1.6);
        vec3 c; float a = 1.;
        if (kind < .5) {
          vec2 p = vW.xz; float dep = vD.z, tb = uFlow.x, ph = uFlow.y;
          float sp = ph;
          vec2 q = vec2(p.x-sp, p.y);
          float n1 = texture2D(uNoise, vec2(q.x*.03, q.y*.22)).r;
          float n2 = texture2D(uNoise, vec2((p.x-sp*1.35)*.07, q.y*.45+.3)).g;
          float n3 = texture2D(uNoise, vec2((p.x-sp*1.1)*.2, q.y*.45)).a;
          vec4 cl = texture2D(uIce, vec2((p.x-sp*1.2)*.07, q.y*.16));
          float calm1 = texture2D(uNoise, p*.08+uTime*.01).r, calm2 = texture2D(uNoise, p*.17-uTime*.012).g;
          vec2 g = mix(vec2(calm1,calm2)-.5, (vec2(n1,n2)-.5)*2.5+(n3-.5), tb);
          vec3 N = normalize(vec3(g.x*.5, 1., g.y*.5));
          float fres = .06+.94*pow(1.-max(dot(N,V),0.),4.);
          float dk = smoothstep(0.,1.6,dep);
          vec3 body = mix(mid*1.1, mix(deep,mid,.35*tb), dk)*(.6+min(irr,vec3(1.5))*.4);
          body += lite*.18*smoothstep(.45,.7,n1)*tb;
          body = mix(body, mid*.9, smoothstep(.5,.65,n2)*.5*tb);
          vec3 refl = mirror(vW, g*vec2(.03,.06)*(.3+tb), ${glc(0x2a5aa8)}+irr*.3);
          c = mix(body, refl, clamp(fres*.8+.12,0.,.9)*(1.-tb*.5));
          // white water
          float streak = smoothstep(.6,.66,n1*.45+n2*.4+n3*.15);
          float lace = smoothstep(.35,.8,cl.r)*smoothstep(.4,.6,n2);
          float edge = 1.-smoothstep(.05,.2+n2*.45,dep);
          float src = 1.-smoothstep(${(srcX + 2).toFixed(1)}, ${(srcX + 12).toFixed(1)}, p.x+(n1-.5)*6.);
          float wake = smoothstep(.25,.6,vK+(n2-.5)*.8+(n3-.5)*.4);
          float surge = uFlow.w*smoothstep(.4,.6,n2);
          float foam = max(max(streak*.6, lace*.5), max(max(edge, src), max(wake, surge)));
          foam = max(foam*smoothstep(.05,.5,tb), (1.-smoothstep(.03,.1,dep))*.5);
          c = mix(c, foamC*(.7+.3*n3), clamp(foam,0.,1.)*.85);
          float spk = step(.985, hdHash(floor(vec2(p.x-sp,p.y)*6.)))*tb;
          c += vec3(1.)*spk*.6;
          // ice spreads out from the crossing and in from the banks
          vec4 fzT = texture2D(uIce, p/9.);
          float front = abs(p.x)/40.*.7 + smoothstep(.2,1.8,dep)*.2 + (calm1-.5)*.2 + (fzT.g-.5)*.08 + (calm2-.5)*.08;
          float fz = uFlow.z*1.3-.15;
          float ice = 1.-smoothstep(fz-.02,fz+.02,front);
          float lip = (1.-smoothstep(0.,.05,abs(front-fz)))*step(.001,uFlow.z)*(1.-step(.999,uFlow.z));
          if (ice > 0.) {
            vec3 ic = frozen(p, V, irr);
            ic = mix(ic, mirror(vW, vec2(0.), ${glc(0x2a5aa8)}+irr*.3), clamp(fres*.7+.15,0.,.8));
            float rime = (1.-smoothstep(.1,.7,dep+(calm2-.5)*.6)) + smoothstep(.55,.75,texture2D(uNoise,p*vec2(.04,.1)).g)*.5;
            ic = mix(ic, ${glc(0xd8ecff)}*(.35+min(irr,vec3(1.2))*.6), clamp(rime,0.,1.)*.8);
            c = mix(c, ic, ice);
          }
          c += vec3(.5,1.,1.7)*(lip + (1.-smoothstep(0.,.12,abs(front-fz)))*fzT.r*step(.001,uFlow.z)*(1.-step(.999,uFlow.z)))*1.5;
          a = smoothstep(-.02,.06,dep);
        } else if (kind < 1.5) {
          float v = vD.x, u = vD.y, tb = uFlow.x;
          float y = v*10.;
          float s1 = texture2D(uNoise, vec2(u*1.6+vK*.37, y*.04-uFlow.y*.12)).r;
          float s2 = texture2D(uNoise, vec2(u*4.+.3, y*.08-uFlow.y*.2)).g;
          float s = s1*.55+s2*.45;
          float width = mix(.35,1.,tb);
          float edge = abs(u-.5)*2./width+(s1-.5)*.5;
          a = (1.-smoothstep(.7,1.,edge))*smoothstep(0.,.04,v);
          float hi = smoothstep(.48,.58,s), hi2 = smoothstep(.6,.68,s);
          float foot = smoothstep(.8,1.,v+(s2-.5)*.25);
          c = mix(mid*.8, lite*1.3, hi);
          c = mix(c, foamC*1.2, max(hi2*.75, foot*.9));
          a *= vK > .5 ? hi*.6 : .95;
          // the falls seize into ice from the top down
          float fz = uFlow.z*1.3-.15 + (s1-.5)*.3;
          float ice = 1.-smoothstep(fz-.03,fz+.03,v);
          if (uFlow.z > 0.) {
            vec4 t = texture2D(uIce, vec2(u*.8, y*.06));
            float st = texture2D(uNoise, vec2(u*3., y*.03)).r;
            float st2 = texture2D(uNoise, vec2(u*7., y*.05)).g;
            vec3 ic = mix(${glc(0x123a98)}, ${glc(0x58b8f0)}, smoothstep(.4,.7,st*.6+st2*.4))*(.6+.5*t.a)*(1.1-v*.4);
            ic += vec3(.4,.6,.8)*smoothstep(.5,.95,t.r)*.5;
            float e2 = abs(u-.5)*2.+(st-.5)*.4;
            float ia = vK > .5 ? 0. : (1.-smoothstep(.75,.95,e2))*smoothstep(0.,.04,v);
            c = mix(c, ic, ice); a = mix(a, ia, ice);
          }
          a *= cvCut(vW);
          if (a < .02) discard;
        } else {
          float pi = mod(kind, 2.), f = pi < .5 ? uPit.x : uPit.y;
          if (kind < 3.5) {
            float r = length(vD.xy), an = atan(vD.y, vD.x+1e-5);
            float sw = texture2D(uNoise, vec2(an*.32+r*1.2-uTime*.5, r*.6+uTime*.3)).r;
            float sw2 = texture2D(uNoise, vec2(an*.64+r*2.-uTime*.8, r+uTime*.5)).g;
            c = mix(deep*.5, mid*1.2, smoothstep(.1,.9,r));
            c = mix(c, foamC, smoothstep(.55,.65,sw*.6+sw2*.4)*smoothstep(.1,.5,r));
            c += lite*.4*exp(-r*3.);
            c = mix(c, frozen(vW.xz, V, irr)+vec3(.05,.1,.18), f);
          } else {
            float s = vD.x, w = abs(vD.y);
            float n1 = texture2D(uNoise, vec2(s*.12-uTime*.6, vD.y*.2+pi*.5)).r;
            float n2 = texture2D(uNoise, vec2(s*.3-uTime*1.1, vD.y*.4)).g;
            float e = w+(texture2D(uNoise, vec2(s*.25,pi+vD.y*.3)).r-.5)*.7;
            a = (1.-smoothstep(.55,.8,e))*smoothstep(.08,.16,vD.z)*(1.-smoothstep(.9,1.,vD.z));
            c = mix(deep, mid, .3+.6*n1)*(.6+min(irr,vec3(1.2))*.5);
            c = mix(c, foamC*.85, max(smoothstep(.58,.66,n1*.5+n2*.5)*.7, smoothstep(.45,.65,e)*.35));
            float ice = 1.-smoothstep(f*1.3-.15, f*1.3-.1, vD.z);
            c = mix(c, frozen(vW.xz, V, irr)+vec3(.08,.14,.22), ice);
            if (a < .02) discard;
          }
        }
        gl_FragColor = vec4(hdDim(hdFog(c,vW)), a);
      }`,
  });
}

/** Floes that lock together into the crossing. Each vertex carries its floe's centre and delay. */
function crossing(U, mat) {
  const R = rng(77), M = new Mesh3(4096), G = new Mesh3(512), A = [], GA = [];
  const mark = (mesh, arr, cx, cz, delay) => { while (arr.length < mesh.n * 4) arr.push(cx, cz, delay, 0); };
  const top = rgb(0xd8ecff), side = rgb(0x48a0e8);
  const rows = 6, z0 = T.z - T.hd - 0.8, z1 = T.z + T.hd + 0.8;
  for (let j = 0; j < rows; j++) {
    const cz = lerp(z0 + 0.7, z1 - 0.7, j / (rows - 1)), delay = (1 - Math.abs(j / (rows - 1) - 0.5) * 2) * 0.6;
    for (let i = -1; i <= 1; i++) {
      const cx = i * 2.1 + (R() - 0.5) * 0.3, n = 8, rot = R() * 6.28, rad = 1.9;
      const ring = Array.from({ length: n }, (_, k) => { const a = rot + (k / n) * 6.283, q = rad * (0.9 + R() * 0.25); return [cx + Math.cos(a) * q, cz + Math.sin(a) * q * 0.95]; });
      const y = 0.03 + (i === 0 ? 0.012 : 0) - j * 0.003;
      const c = M.v(cx, y, cz, 0, 1, 0, top, 1.1, i === 0 ? 0.85 : 0.35, 1, 1.8, 0);
      const inner = ring.map(([x, z]) => M.v(lerp(cx, x, 0.86), y, lerp(cz, z, 0.86), 0, 1, 0, top, 1.1, i === 0 ? 0.6 : 0.5, 1, 1.8, 0));
      for (let k = 0; k < n; k++) {
        const [ax, az] = ring[k], [bx, bz] = ring[(k + 1) % n], l = (k + 1) % n;
        M.otri(c, inner[k], inner[l]);
        const nx = (ax + bx) / 2 - cx, nz = (az + bz) / 2 - cz, nl = Math.hypot(nx, nz);
        const e = (x, z, yy, col, up, kk = 1) => M.v(x, yy, z, nx / nl, up, nz / nl, col, kk, 0.5, 0, 1.0, 0.3);
        M.quad(e(lerp(cx, ax, 0.86), lerp(cz, az, 0.86), y, top, 1), e(lerp(cx, bx, 0.86), lerp(cz, bz, 0.86), y, top, 1), e(bx, bz, y - 0.12, top, 0.5), e(ax, az, y - 0.12, top, 0.5));
        M.quad(e(ax, az, y - 0.12, side, 0), e(bx, bz, y - 0.12, side, 0), e(bx, bz, -1.4, side, 0, 0.6), e(ax, az, -1.4, side, 0, 0.6));
      }
      mark(M, A, cx, cz, delay + Math.abs(i) * 0.08 + R() * 0.05);
    }
    // guard rails of ice along both edges
    if (j > 0 && j < rows - 1) for (const s of [-1, 1]) {
      const x = s * (3.7 + R() * 0.4), h = 0.7 + R() * 0.9;
      spike(M, x, -0.5, cz, h + 0.5, 0.35, { bend: V(s * 0.3, 0, 0), glow: 0.5 });
      mark(M, A, x, cz, delay + 0.2);
      crystal(G, R, V(x + s * 0.3, -0.5, cz + 0.5), V(s * 0.5, 1, (R() - 0.5) * 0.5), 0.9 + R() * 0.8, 0.2, 0x70d0ff);
      mark(G, GA, x, cz, delay + 0.25);
    }
  }
  const vert = /* glsl */`{ float k = clamp((uRise-aF.z)/.3, 0., 1.); float e = 1.-pow(1.-k,3.);
    transformed.xz = mix(aF.xy, transformed.xz, .3+.7*e); transformed.y -= (1.-e)*1.8; if (k <= 0.) transformed = vec3(aF.x,-5.,aF.y); }`;
  const build = (mesh, arr, m) => {
    const g = mesh.geometry(); g.setAttribute('aF', new THREE.BufferAttribute(new Float32Array(arr), 4));
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
  };
  const ice = mat.ice(vert);
  const gem = new THREE.ShaderMaterial({ uniforms: mat.gem.uniforms, vertexShader: mat.gem.vertexShader, fragmentShader: mat.gem.fragmentShader, vertexColors: true });
  gem.vertexShader = gem.vertexShader.replace('void main(){', 'attribute vec4 aF; uniform float uRise; void main(){').replace('vW = (modelMatrix', `{ vec3 transformed = p; ${vert} p = transformed; } vW = (modelMatrix`);
  const group = new THREE.Group();
  const a = build(M, A, ice); a.receiveShadow = true;
  group.add(a, build(G, GA, gem));
  return group;
}

export function makeTorrent(U, S, mats) {
  Object.assign(U, { uFlow: { value: new THREE.Vector4(1, 0, 0, 0) }, uPit: { value: new THREE.Vector4() }, uRise: { value: 0 } });
  const water = new THREE.Mesh(waterGeometry(S), waterMat(U));
  water.renderOrder = 2; water.userData.noReflect = true;
  const bridge = crossing(U, mats);
  const group = new THREE.Group(); group.add(water, bridge);
  // state: calm 0..1 (how far the damming has gone), pits 0..1
  const st = { t: 0, pits: [0, 0], surge: 0 };
  const DUR = 5;
  const apply = () => {
    const n = st.pits[0] + st.pits[1], k = st.t;
    const calm = smooth(0, 0.4, k);
    const flow = U.uFlow.value;
    flow.x = lerp(1 - n * 0.18, 0, calm);
    flow.z = smooth(0.3, 1, k);
    flow.w = st.surge;
    U.uPit.value.set(st.pits[0], st.pits[1], 0, 0);
    U.uRise.value = smooth(0.3, 0.85, k) * 1.2;
    bridge.visible = U.uRise.value > 0;
  };
  return {
    group, st,
    snap(dammed, pits) { st.t = dammed ? 1 : 0; st.pits = pits.map((p) => (p ? 1 : 0)); st.surge = 0; apply(); },
    update(dt, dammed, pits) {
      const step = (v, to, d) => (to ? Math.min(1, v + dt / d) : 0);
      st.t = step(st.t, dammed, DUR);
      st.pits = st.pits.map((v, i) => step(v, pits[i], 1.5));
      st.surge = Math.max(0, st.surge - dt * 0.5);
      apply();
      U.uFlow.value.y += dt * (0.3 + U.uFlow.value.x * 6.5 + st.surge * 3);
    },
  };
}
