import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { Kit, M, TAU, seg, gl, f, mat, metal, pulse, surfMat, floorMat, facet, curve } from './kit.js';
import { fxMesh } from './fx.js';

// Surfaces, floating tiles, warp pads and architecture of the psychic hall.

export const C = {
  marble: 0xcfc6ec, marble2: 0xa89cd8, deep: 0x3a2c78, night: 0x241a54, plum: 0x6a3aa8,
  gold: 0xf0a828, violet: 0x9a5cff, pink: 0xff5ac8, cyan: 0x50d8ff,
};
export const gold = (K) => metal(K, C.gold);
export const marble = (K, c = C.marble) => mat(K, c, 'stone');

// ---------- floating tiles ----------
/** Unit tile: 1 x 1 with its top at y=0. */
function tileGeo(simple) {
  const K = new Kit(3);
  mat(K, 0xffffff); K.box(0, -0.11, 0, 0.94, 0.22, 0.94, { b: simple ? 0 : 0.04 });
  if (!simple) {
    mat(K, 0x6a60a0); K.lathe(0, -0.22, 0, [[0.0, -0.3], [0.3, -0.12], [0.56, 0]], 4, { a0: Math.PI / 4, crease: 1.1 });
    pulse(K, 0xffffff, 0.9); K.box(0, -0.13, 0, 0.965, 0.05, 0.965, { b: 0, skip: 'yY' });
  }
  return K.geometry();
}

/**
 * Instanced tiles animated on the GPU.
 * add(x,y,z, {s, ry, rx, rz, c, bob, spin, orbit, ph, sy})
 *   bob: vertical travel, spin: tumble speed, orbit: rad/s around the arena axis.
 */
export class Tiles {
  constructor(seed = 5) { this.list = []; this.R = rng(seed); }
  add(x, y, z, o = {}) { this.list.push({ x, y, z, s: 1.6, ry: 0, rx: 0, rz: 0, c: C.marble, bob: 0.3, spin: 0, orbit: 0, ph: this.R() * TAU, sy: 1, ...o }); }
  build(L, { simple = false, name = 'tiles', reflect = true } = {}) {
    const n = this.list.length, g = tileGeo(simple), A = new Float32Array(n * 4), B = new Float32Array(n * 4);
    const motion = /* glsl */`
      attribute vec4 aM; attribute vec4 aN; // bob, spin, orbit, phase | centre xyz, speed
      varying float vPh;
      mat3 axisRot(vec3 a, float t){ a = normalize(a); float c=cos(t), s=sin(t), k=1.-c; return mat3(c+a.x*a.x*k, a.y*a.x*k+a.z*s, a.z*a.x*k-a.y*s, a.x*a.y*k-a.z*s, c+a.y*a.y*k, a.z*a.y*k+a.x*s, a.x*a.z*k+a.y*s, a.y*a.z*k-a.x*s, c+a.z*a.z*k); }
      mat3 tileRot(){
        float t = aM.y != 0. ? uTime*aM.y + aM.w : sin(uTime*.6*aN.w+aM.w)*.07;
        return axisRot(vec3(0.,1.,0.), -uTime*aM.z)*axisRot(vec3(sin(aM.w*3.), .5, cos(aM.w*5.)), t);
      }`;
    const m = surfMat(L, 'tiles', {
      vhead: motion,
      vnorm: 'mat3 tR = tileRot(); objectNormal = transpose(mat3(instanceMatrix))*(tR*(mat3(instanceMatrix)*objectNormal));',
      vert: `vPh = aM.w;
        vec3 tw = tR*(mat3(instanceMatrix)*transformed);
        float pd = length(aN.xz-uPulse.xy)-uPulse.z*14.;
        float kick = exp(-pd*pd/18.)*uPulse.w*(1.-smoothstep(.8,3.,uPulse.z));
        float oa = uTime*aM.z; mat2 om = mat2(cos(oa),sin(oa),-sin(oa),cos(oa));
        vec3 tc = aN.xyz; tc.xz = om*tc.xz;
        tc.y += sin(uTime*.8*aN.w + aM.w)*aM.x + kick*1.2 + uExcite*.2*sin(uTime*6.+aM.w*3.);
        vec4 tileW = modelMatrix*vec4(tc+tw, 1.);`,
      fhead: 'varying float vPh;',
      // instance colour tints the stone; glowing rims take the hall's violet
      frag: `if (fx == 7.) { diffuseColor.rgb = mix(${gl(C.violet)}, ${gl(C.cyan)}, step(.75, fract(vPh*7.3))); }`,
    });
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      prev(sh, r);
      sh.vertexShader = sh.vertexShader
        .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix*tileW; gl_Position = projectionMatrix*mvPosition;')
        .replace(/\{ vec4 hw = vec4\(transformed,1\.\);[\s\S]*?vHdW = \(modelMatrix\*hw\)\.xyz; \}/, 'vHdW = tileW.xyz;');
    };
    const o = new THREE.InstancedMesh(g, m, n), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
    this.list.forEach((t, i) => {
      e.set(t.rx, t.ry, t.rz, 'YXZ'); q.setFromEuler(e);
      M4.compose(p.set(t.x, t.y, t.z), q, sc.set(t.s, t.s * t.sy, t.s)); o.setMatrixAt(i, M4); o.setColorAt(i, col.set(t.c));
      A.set([t.bob, t.spin, t.orbit, t.ph], i * 4); B.set([t.x, t.y, t.z, 0.7 + ((t.ph * 3.7) % 0.6)], i * 4);
    });
    g.setAttribute('aM', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aN', new THREE.InstancedBufferAttribute(B, 4));
    o.frustumCulled = false; o.name = name; o.receiveShadow = false;
    if (!reflect) o.userData.noReflect = true;
    return o;
  }
}

// ---------- warp pads ----------
/** Glowing warp pads with rising columns of light, all in one draw. */
export class Pads {
  constructor() { this.list = []; this.R = rng(9); }
  add(x, y, z, s = 1.6, { c = C.cyan, c2 = C.violet, h = 9, ry = 0 } = {}) { this.list.push({ x, y, z, s, c, c2, h, ry, ph: this.R() * 10 }); }
  build(L) {
    const P = [], Nn = [], Qd = [], C1 = [], C2 = [], I = [], a = new THREE.Color(), b = new THREE.Color();
    const sq = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const p of this.list) {
      a.set(p.c); b.set(p.c2);
      const cs = Math.cos(p.ry), sn = Math.sin(p.ry), W = (u, y, v) => [p.x + u * cs + v * sn, p.y + y, p.z - u * sn + v * cs];
      const quad = (pts, uvs, kind, extra, ctr) => {
        const o = P.length / 3;
        pts.forEach((v, i) => { P.push(...v); if (ctr) { const dx = v[0] - ctr[0], dz = v[2] - ctr[1], l = Math.hypot(dx, dz) || 1; Nn.push(dx / l, 0, dz / l); } else Nn.push(0, 1, 0); Qd.push(uvs[i][0], uvs[i][1], kind, p.ph); C1.push(a.r, a.g, a.b, extra); C2.push(b.r, b.g, b.b, p.h); });
        I.push(o, o + 1, o + 2, o, o + 2, o + 3);
      };
      const flat = (k) => sq.map(([u, v]) => W(u * k, 0.04, v * k));
      quad(flat(p.s), sq, 0, 0);
      if (p.h <= 0) continue;
      // the column morphs from a rounded square at its foot into a soft cylinder
      const k = p.s * 0.85, NC = 20, rim = (i, y) => { const t = (i / NC) * TAU, cs2 = Math.cos(t), sn2 = Math.sin(t), e = y ? 1 : 0.45; return W(Math.sign(cs2) * Math.abs(cs2) ** e * k, y, Math.sign(sn2) * Math.abs(sn2) ** e * k); };
      for (let i = 0; i < NC; i++) quad([rim(i, 0), rim(i + 1, 0), rim(i + 1, p.h), rim(i, p.h)], [[(i / NC) * 4, 0], [((i + 1) / NC) * 4, 0], [((i + 1) / NC) * 4, 1], [(i / NC) * 4, 1]], 1, 0, [p.x, p.z]);
      for (let j = 0; j < 4; j++) quad(flat(p.s), sq, 2, j / 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Qd, 4));
    g.setAttribute('a1', new THREE.Float32BufferAttribute(C1, 4)); g.setAttribute('a2', new THREE.Float32BufferAttribute(C2, 4)); g.setIndex(I);
    return fxMesh(g, shader({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uExcite: L.uExcite },
      vertexShader: `attribute vec4 aQ; attribute vec4 a1; attribute vec4 a2; varying vec4 vQ; varying vec3 v1; varying vec3 v2; varying float vK;
        void main(){ vQ = aQ; v1 = a1.rgb; v2 = a2.rgb; vec3 p = position; vK = 1.;
          if (aQ.z > 1.5) { float t = fract(uTime*.3 + a1.w + aQ.w); p.y += t*a2.w*.75; vK = sin(t*3.1416); }
          else if (aQ.z > .5) vK = abs(dot(normal, normalize(cameraPosition-p)));
          gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform float uExcite; varying vec4 vQ; varying vec3 v1; varying vec3 v2; varying float vK;
        void main(){
          vec2 q = vQ.xy; float t = uTime + vQ.w; vec3 c;
          float sq = max(abs(q.x),abs(q.y));
          if (vQ.z < .5) {
            float r = length(q), an = atan(q.y,q.x);
            float frameL = smoothstep(.86,.9,sq)*(1.-smoothstep(.96,1.,sq));
            float rings = smoothstep(.75,1.,sin(sq*16.-t*4.))*(1.-smoothstep(.7,.85,sq));
            float sw = .5+.5*sin(an*3.+r*9.-t*3.);
            float core = exp(-r*r*5.);
            c = mix(v2, v1, sw)*(.25+.5*sw*(1.-r*.7)) + v1*rings*.9 + mix(v1,vec3(1.),.5)*frameL*1.8 + mix(v1,vec3(1.),.6)*core*1.4;
          } else if (vQ.z < 1.5) {
            float soft = smoothstep(.1,.9,vK);
            float st = texture2D(uNoise, vec2(q.x*.9+vQ.w, q.y*.3-t*.3)).r;
            float lane = floor(q.x*9.), lh = hdHash(vec2(lane, floor(vQ.w)));
            float lf = abs(fract(q.x*9.)-.5);
            float run = fract(q.y*1.5 - t*(.5+lh*.6) + lh*7.);
            float streak = (1.-smoothstep(.05,.3,lf))*smoothstep(.4,1.,run)*step(.35,lh);
            float fall = pow(clamp(1.-q.y,0.,1.), 1.4);
            c = mix(v1, v2, smoothstep(.1,.9,q.y))*(.22+.4*smoothstep(.4,.8,st))*fall*soft + mix(v1,vec3(1.),.5)*streak*1.2*fall*soft;
            c += v1*exp(-q.y*7.)*.7*soft;
          } else {
            c = mix(v1,vec3(1.),.3)*(smoothstep(.72,.82,sq)*(1.-smoothstep(.86,.96,sq)))*vK*vK*1.1;
          }
          gl_FragColor = vec4(c*(1.+uExcite*.8)*(1.-uDim*.6), 1.);
        }`,
    }), 7, true);
  }
}

// ---------- floor ----------
/** The fighting floor: a disc of great glossy tiles with light running in the seams. */
export function psyFloor(L, refl, R) {
  return floorMat(L, 'psy-floor', {
    refl,
    fhead: /* glsl */`
      float gGlow = 0., gGold = 0., gSeam = 0.;
      float sqd(vec2 p){ p = abs(p); return max(p.x,p.y); }`,
    outc: /* glsl */`
      vec2 p = vHdW.xz, q = frame(p);
      vec3 toC = cameraPosition-vHdW; float dist = length(toC); vec3 V = toC/max(dist,1e-4);
      float w = max(length(fwidth(p))*.7, .002);
      float r = length(p), an = atan(q.x,q.y);
      const float TS = 2.;
      vec2 g = q/TS + .5, id = floor(g), fq = fract(g)-.5;
      float h = hdHash(id+17.), chk = mod(id.x+id.y, 2.);
      float e = (.5-sqd(fq))*TS;
      float fade = 1.-smoothstep(.08,.4,w);
      vec4 n1 = texture2D(uNoise, p*.06+h*.37);
      // marble tiles in a soft checker
      vec3 alb = mix(${gl(0xa8a4c4)}, ${gl(0x8a86b0)}, chk)*(.95+.1*h);
      float vein = 1.-smoothstep(0.,.03,abs(fract(n1.r*3.+h)-.5));
      alb = alb*(.92+.16*n1.g) + vein*.03;
      alb *= 1.+.10*(1.-smoothstep(.02,.12,e))*fade;
      gSeam = (1.-aa(.025,e,w))*mix(.3,1.,fade);
      // inset diamonds on scattered tiles
      float dia = abs(fq.x)+abs(fq.y);
      float pick = step(.9,h)*step(6.,r);
      alb = mix(alb, ${gl(0x5a50a0)}, (1.-aa(.22,dia,w/TS))*pick*.7);
      gGold = (1.-aa(.01,abs(dia-.25),w/TS))*pick*.8;

      // central sigil
      float M = 4.0, m = 1.-aa(M,r,w);
      if (m > 0.) {
        vec3 mc = mix(${gl(0x5a4ca8)}, ${gl(0x40368a)}, smoothstep(0.,M,r));
        float a2 = an + uTime*.15;
        float pet = abs(fract(a2/6.2832*12.)-.5)*2.;
        float tt = clamp((r-1.7)/1.7,0.,1.);
        float pw = w*12./(3.14*max(r,1.));
        float petal = (1.-aa(.55*sin(tt*3.1416), pet, pw))*step(.001,tt)*step(tt,.999);
        mc = mix(mc, ${gl(0x8070c8)}, petal*.5);
        // the concentric badge
        float b1 = band(r,1.0,1.4,w), b2 = 1.-aa(.68,r,w);
        float gl2 = band(r,3.55,3.62,w);
        float run = .5+.5*sin(an*6.-uTime*1.5);
        float ticks = band(r,3.72,3.9,w)*(1.-aa(.2,abs(fract((an-uTime*.1)/6.2832*48.)-.5),.08));
        alb = mix(alb, mc, m);
        gGold = mix(gGold, max(b1,b2), m);
        gSeam *= 1.-m;
        gGlow = (gl2*(.5+.5*run)+ticks*.6)*m;
      }
      gGold = max(gGold, band(r,M,M+.16,w));
      // rings of light set into the floor
      float wave = .5+.5*sin(r*.7-uTime*1.6);
      float l1 = band(r, 9., 9.1, w), l2 = band(r, 13., 13.12, w), l3 = band(r, ${f(R - 0.7)}, ${f(R - 0.5)}, w);
      float dash = step(.35, fract(an/6.2832*32.+uTime*.02));
      float l4 = band(r, 9.35, 9.42, w)*dash;
      gGold = max(gGold, band(r, 12.8, 12.9, w));
      alb = mix(alb, ${gl(0x3a2e80)}, band(r, ${f(R - 1.4)}, ${f(R + 1)}, w)*.8);
      alb = mix(alb, ${gl(0xd8a048)}, gGold);

      float pu = pulseAt(p);
      float spot = 1.-smoothstep(8.,18.,r);
      float sh = hdShadow*mix(.6,1.,spot);
      vec3 col = alb*(uAmbSky*1.05 + uSunCol*.9*sh + lamps(vHdW)*.8 + wExtra*.8);
      float fres = pow(1.-max(V.y,0.),4.);
      vec2 off = (vec2(h, fract(h*7.7))-.5)*.006*(1.-m);
      vec3 rc = mirror(off, 1.8, mix(uEnvLo,uEnv,.5));
      col = mix(col, rc, clamp(.06+fres*.5,0.,.4));
      col += rc*.04;
      col *= 1.-gSeam*.5;
      vec3 vio = ${gl(C.violet, 1.6)}, cy = ${gl(C.cyan, 1.3)};
      float seamRun = smoothstep(.55,1.,sin(length(id)*1.3-uTime*1.4+h*2.)*.5+.5);
      col += vio*gSeam*(.08+seamRun*.5*smoothstep(5.,12.,r)+pu*3.+uExcite*.4);
      col += mix(vio,cy,.3)*(gGlow*.9 + l1*(.35+.5*wave) + l4*.35 + l2*(.35+.5*wave))*(1.+uExcite+pu*2.);
      col += mix(vio,cy,.5+.5*sin(an*4.+uTime))*l3*1.6;
      col += vio*pu*.25;
      col += vec3(1.,.75,.35)*gGold*(.12+.3*pow(max(dot(reflect(-V,vec3(0.,1.,0.)),uSunDir),0.),6.));
      outgoingLight = hazeAt(max(col,0.), vHdW);`,
  });
}

// ---------- architecture ----------
/** Faceted inverted spire of rock hanging beneath a platform whose top is at y. */
export function underIsle(K, x, y, z, r, depth, n = 9, col = C.deep) {
  const R = K.R, rings = [[1, 0], [0.92, 0.18], [0.62, 0.45], [0.3, 0.75]];
  const jit = Array.from({ length: n }, () => 0.85 + R() * 0.3);
  const P = (i, k) => { const [rr, d] = rings[k], a = ((i % n) / n + k * 0.04) * TAU, j = k ? jit[(i + k * 3) % n] : 1; return [x + Math.cos(a) * r * rr * j, y - d * depth, z + Math.sin(a) * r * rr * j]; };
  const tip = [x + (R() - 0.5) * r * 0.3, y - depth, z + (R() - 0.5) * r * 0.3], ctr = [x, y - depth * 0.2, z];
  for (let i = 0; i < n; i++) for (let k = 0; k < rings.length; k++) {
    mat(K, K.vary(col, 0.15), 'stone');
    const a = P(i, k), b = P(i + 1, k);
    if (k === rings.length - 1) facet(K, a, b, tip, ctr);
    else { const c = P(i + 1, k + 1), d = P(i, k + 1); facet(K, a, b, c, ctr); facet(K, a, c, d, ctr, 0.9); }
  }
}

/** Floating island platform with a tiled top. */
export function isle(K, x, y, z, r, { depth = r * 1.8, n = 8, top = C.marble2, rim = C.violet } = {}) {
  marble(K, top); K.lathe(x, y - 0.6, z, [[r, 0, 0.8], [r, 0.5], [r - 0.12, 0.6], [0, 0.6]], n, { a0: Math.PI / n });
  gold(K); K.lathe(x, y - 0.75, z, [[r * 0.97, -0.1], [r * 1.03, 0], [r * 1.03, 0.15], [r, 0.2]], n, { a0: Math.PI / n });
  pulse(K, rim, 0.9); K.lathe(x, y - 0.42, z, [[r * 1.01, 0], [r * 1.01, 0.12]], n, { a0: Math.PI / n });
  underIsle(K, x, y - 0.8, z, r * 0.95, depth, n);
}

/** Slender fluted pillar. `broken` leaves a jagged top. */
export function pillar(K, x, y, z, r, h, { broken = false, col = C.marble } = {}) {
  marble(K, C.marble2); K.box(x, y + r * 0.4, z, r * 3, r * 0.8, r * 3, { b: r * 0.1 });
  gold(K); K.cyl(x, y + r * 0.8, z, r * 1.3, r * 1.15, r * 0.4, 12);
  marble(K, col);
  const n = seg(16, 10);
  K.grid(n * 2, 1, (u, v) => { const a = u * TAU, k = Math.round(u * n * 2) % 2 ? 0.9 : 1, rr = r * k * (1 - v * 0.12); return [x + Math.cos(a) * rr, y + r * 1.2 + v * (h - r * 1.2), z + Math.sin(a) * rr, 0.85 + 0.15 * v]; }, { su: 4, sv: h / 2, n: (p) => [p[0] - x, 0, p[2] - z] });
  if (broken) {
    const top = y + h;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, b = ((i + 1) / 8) * TAU, ha = (Math.sin(i * 2.4) * 0.5 + 0.5) * r * 1.6, hb = (Math.sin(((i + 1) % 8) * 2.4) * 0.5 + 0.5) * r * 1.6, rr = r * 0.88;
      const A = [x + Math.cos(a) * rr, top, z + Math.sin(a) * rr], B = [x + Math.cos(b) * rr, top, z + Math.sin(b) * rr], ctr = [x, top - 1, z];
      const A2 = [A[0], top + ha, A[2]], B2 = [B[0], top + hb, B[2]];
      facet(K, A, B, B2, ctr); facet(K, A, B2, A2, ctr); facet(K, A2, B2, [x, top + r * 0.3, z], ctr, 1.1);
    }
  } else {
    gold(K); K.cyl(x, y + h - r * 1.3, z, r * 0.95, r * 1.3, r * 0.6, 12);
    marble(K, C.marble2); K.box(x, y + h - r * 0.35, z, r * 3, r * 0.7, r * 3, { b: r * 0.1 });
  }
  pulse(K, C.violet, 0.8); K.cyl(x, y + h * 0.5, z, r * 0.99, r * 0.99, r * 0.25, 12, { b: 0, top: false });
}

/** Pointed arch standing in the local XY plane; `h` is the height of the apex. */
export function arch(K, w, h, t = 0.8, d = 1.2, { col = C.marble, trim = C.violet } = {}) {
  const rise = w * 0.8, spring = h - rise;
  // each side is a circular arc centred on the opposite jamb
  const half = (s, o) => {
    const R0 = w + o, end = Math.acos((w / 2) / R0), pts = [[s * (w / 2 + o), 0]];
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * end; pts.push([i === 12 ? 0 : -s * (w / 2) + s * Math.cos(a) * R0, spring + (Math.sin(a) * R0 * rise) / (w * 0.866)]); }
    return pts;
  };
  for (const s of [-1, 1]) {
    marble(K, col); K.extrude([...half(s, 0), ...half(s, t).reverse()], -d / 2, d / 2, { b: 0.06 });
    pulse(K, trim, 0.9); K.tube(half(s, 0.02).map(([x, y]) => [x, y, 0]), 0.1, 5);
    gold(K); K.tube(half(s, t * 0.5).map(([x, y]) => [x, y, d / 2 + 0.02]), 0.08, 5);
    marble(K, C.marble2); K.box(s * (w / 2 + t / 2), 0.4, 0, t * 1.6, 0.8, d * 1.4, { b: 0.08 });
    gold(K); K.box(s * (w / 2 + t / 2), spring, 0, t * 1.4, 0.35, d * 1.25, { b: 0.05 });
  }
}

/** Obelisk shard. */
export function obelisk(K, r, h, col = C.deep, glowC = C.violet) {
  mat(K, col, 'stone'); K.lathe(0, 0, 0, [[r, 0, 0.8], [r * 0.7, h]], 4, { a0: Math.PI / 4, crease: 1.1 });
  K.lathe(0, 0, 0, [[0, -r * 2.5], [r, 0]], 4, { a0: Math.PI / 4, crease: 1.1 });
  gold(K); K.lathe(0, h, 0, [[r * 0.7, 0], [0, r * 2.2]], 4, { a0: Math.PI / 4, crease: 1.1 });
  for (const y of [0.1, 0.55, 0.95]) { const rr = r * (1 - 0.3 * y) * 1.06; K.lathe(0, h * y, 0, [[rr, 0], [rr, r * 0.25]], 4, { a0: Math.PI / 4 }); }
  for (let i = 0; i < 4; i++) {
    K.push(0, 0, 0, (i * Math.PI) / 2);
    pulse(K, glowC, 1); K.beam([0, h * 0.15, r * 0.69], [0, h * 0.9, r * 0.53], r * 0.14, 0.08, { b: 0 });
    K.pop();
  }
}

/** A spoon, bowl up, with an optional bend in the handle. */
export function spoon(K, s = 1, bend = 0.6) {
  K.push(0, 0, 0, 0, 0, 0, s);
  metal(K, 0xd8dcf0);
  const pts = curve([[0, -2, 0], [0, -1, 0], [0.05, -0.3, 0.05], [bend * 0.5, 0.2, 0.3 * bend], [bend, 0.5, 0.5 * bend]], 10);
  K.sweep(pts, [[-0.09, -0.03], [0.09, -0.03], [0.09, 0.03], [-0.09, 0.03]], { up: [0, 0, 1] });
  K.ball(0, -1.9, 0, 0.16, 0.3, 0.05, 8, 6);
  K.push(bend, 0.5, 0.5 * bend, 0, 0.3 * bend, -bend * 1.1);
  K.push(0, 0.55, 0.12, 0, Math.PI / 2, 0, [0.42, 0.2, 0.6]);
  K.lathe(0, 0, 0, [[0, -1], [0.6, -0.8], [0.9, -0.4], [1, 0]], 14);
  K.lathe(0, 0, 0, [[1, 0], [0.88, -0.3], [0.55, -0.65], [0, -0.8]], 14);
  K.pop(); K.pop(); K.pop();
}
