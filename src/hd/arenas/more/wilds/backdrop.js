import * as THREE from 'three';
import { smooth, lerp } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { atmosFor } from '../../../sky.js';
import { ATMOS_GLSL } from '../../../sky/atmos.js';
import { TAU, glc } from '../../wild/kit.js';

// Painted distant land for the wilds arenas, drawn in the manner of the shared horizon.

const AIR = ATMOS_GLSL + /* glsl */`
float nz(vec2 p){ return textureLod(uNoise,p,0.).r; }
float nz2(vec2 p){ return textureLod(uNoise,p,0.).g; }
float tri(float x){ return abs(fract(x)-.5)*2.-.5; }
vec3 airAt(vec3 d){ return mix(skyHaze(d), skyBase(normalize(vec3(d.x, max(d.y, .02), d.z))), .5); }
`;
const OVER = { side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

// One painted landform per card. uShape: x kind (0 volcano, 1 mesa, 2 island), y half width, z flat top, w seed.
const FORM_F = AIR + /* glsl */`
uniform vec4 uShape; uniform vec4 uCfg; // haze, light side, snow, mist
uniform vec3 uHi; uniform vec3 uLo; uniform vec3 uGHi; uniform vec3 uGLo;
varying vec2 vQ; varying vec3 vW;
float prof(float x){
  float kind = uShape.x, w = uShape.y, fl = uShape.z, s = uShape.w;
  float t = abs(x)/w;
  if (t >= 1.) return -1.;
  float k = clamp((t-fl)/(1.-fl), 0., 1.);
  float rough = (nz(vec2(x*1.3+s, s))-.5)*.08 + (nz2(vec2(x*4.+s, s+.3))-.5)*.025;
  if (kind < .5) {
    // broad shield volcano with a concave flank and a notched summit
    float p = pow(1.-k, 1.9)*.75 + (1.-k)*.25;
    p -= .05*smoothstep(fl, 0., t)*step(.5, fract(s*7.));
    return p + rough*(.4+k) + tri(x*3.+s)*.02*k;
  } else if (kind < 1.5) {
    // mesa: sheer upper wall over a talus skirt
    float wall = 1.-smoothstep(0., .12, k)*.5;
    float talus = .5*pow(1.-clamp((k-.1)/.9,0.,1.), 1.6);
    return (k < .12 ? max(wall, talus) : talus) + rough*.35 + (nz(vec2(x*6., s))-.5)*.03;
  }
  // island: clustered rounded peaks
  float p = pow(1.-k, 1.3);
  p += .18*sin(x*5.+s*9.)*(1.-k) + .08*sin(x*11.+s*3.)*(1.-k);
  return max(p, 0.)*.9 + rough*1.4*(1.-k*.5);
}
void main(){
  float X = vQ.x, Y = vQ.y, px = max(fwidth(vQ.y), 1e-4), s = uShape.w;
  float top = prof(X);
  float cov = clamp((top-Y)/px+.5, 0., 1.);
  if (cov <= 0. || top < 0.) discard;
  vec3 d = normalize(vW-cameraPosition);
  float tex = nz(vec2(X*1.6, Y*2.2)+s), fine = nz2(vec2(X*5., Y*6.)+s);
  float side = uCfg.y;
  // spurs fanning out from the summit, each with a lit and a shaded face
  float fan = X/(1.4-Y*.8);
  float warp = (nz(vec2(X*.9+s, Y*1.1))-.5)*.9;
  float u = fan*2.6 + warp + s*10.;
  float cell = fract(u), id = floor(u);
  float split = .3+.4*hdHash(vec2(id, s));
  float facet = (cell < split ? -1. : 1.)*(.4+.6*hdHash(vec2(id, s+3.)));
  float u2 = fan*6. + warp*2. + s*3.;
  float g1 = nz(vec2(fan*2.+s, Y*.7)), g2 = nz2(vec2(fan*5.+s, Y*1.6));
  float spur = smoothstep(.35,.65,g1)*smoothstep(.05,.4,Y);
  float slope = clamp((prof(X+.1)-prof(X-.1))*4., -1.5, 1.5);
  float l;
  if (uShape.x > .5 && uShape.x < 1.5) {
    float t = X/uShape.y;
    float ends = sign(t)*smoothstep(uShape.z*.7, uShape.z+.2, abs(t));
    float buttress = (nz(vec2(X*1.6+s, .3))-.5)*1.4;
    float face = smoothstep(-.6,.4,t*side+(g1-.5)*.5);
    l = mix(.35, .7, face) + buttress*.5 + ends*side*.5;
    l = mix(l, .5 - slope*side*.3 + (g1-.5)*.4, 1.-smoothstep(.4,.55,Y));
  } else {
    float ridge = X/uShape.y + (tri(Y*1.7+s*5.)*.1 + (g1-.5)*.12);
    float main_ = ridge*side;
    l = .5 + clamp(main_*4., -.6, .6) + facet*side*.3*spur + (g2-.5)*.25;
    if (uShape.x > 1.5) l = .5 + clamp(main_*2., -.4, .4) - slope*side*.3 + facet*side*.15*spur + (tex-.5)*.5;
  }
  float lit = smoothstep(.3,.6,l);
  vec3 rock = mix(uLo, uHi, lit)*(.92+.16*fine);
  if (uShape.x > .5 && uShape.x < 1.5) rock *= .93+.12*smoothstep(.2,.8,fract(Y*6.+tex*.8));
  vec3 green = mix(uGLo, uGHi, lit)*(.9+.2*fine);
  float line = uShape.x < .5 ? .38 : uShape.x < 1.5 ? .22 : .62;
  float rk = smoothstep(line, line+.04, Y+(tex-.5)*.3+(g1-.5)*.25);
  if (uShape.x > 1.5) rk *= .7;
  vec3 c = mix(green, rock, rk);
  if (uCfg.z > 0.) {
    float sl = 1.-uCfg.z + (tex-.5)*.1 + tri(u)*.16*(.5+g1) + tri(u2)*.05 + (g1-.5)*.15;
    c = mix(c, mix(vec3(.55,.58,.92), vec3(1.5,1.25,1.08), lit), smoothstep(sl, sl+.012, Y));
  }
  float mist = 1.-smoothstep(-.02, uCfg.w, Y + (nz(vec2(X*.5+uTime*.002, s))-.5)*.2);
  c = mix(c, airAt(d), uCfg.x + (1.-uCfg.x)*mist*.75);
  gl_FragColor = vec4(hdDim(c), cov);
}`;

const KINDS = { volcano: 0, mesa: 1, island: 2 };
/**
 * Painted landforms. list: [{ x, z, y, H, kind, w (half width / H), flat, seed, haze, snow, mist }].
 * pal: { hi, lo, ghi, glo } linear triplets. `sun` decides which flank is lit.
 */
export function landforms(scene, list, pal, sun) {
  const grp = new THREE.Group(); grp.name = 'landforms';
  const atmos = atmosFor(scene), C = (a) => ({ value: new THREE.Color(...a) });
  const sorted = [...list].sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z));
  sorted.forEach((f, i) => {
    const w = f.w ?? 2, ry = Math.atan2(-f.x, -f.z);
    const side = clamp1((Math.cos(ry) * sun.x - Math.sin(ry) * sun.z) * 1.5);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, 1.5).translate(0, 0.55, 0), shader({
      ...OVER, fragmentShader: FORM_F,
      vertexShader: 'varying vec2 vQ; varying vec3 vW; void main(){ vQ = position.xy; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      uniforms: { ...atmos, uShape: { value: new THREE.Vector4(KINDS[f.kind], w, f.flat ?? 0.08, f.seed ?? i * 0.37 + 0.11) }, uCfg: { value: new THREE.Vector4(f.haze ?? 0.3, side, f.snow ?? 0, f.mist ?? 0.4) }, uHi: C(pal.hi), uLo: C(pal.lo), uGHi: C(pal.ghi), uGLo: C(pal.glo) },
    }));
    m.scale.setScalar(f.H); m.position.set(f.x, f.y ?? 0, f.z); m.rotation.y = ry; m.renderOrder = 960 + i; m.name = 'landform';
    grp.add(m);
  });
  return grp;
}
const clamp1 = (v) => (Math.abs(v) < 0.5 ? (v < 0 ? -0.5 : 0.5) : Math.max(-1, Math.min(1, v)));

/**
 * Concentric bands of low rolling country dotted with flat-topped trees, in one mesh.
 * layers: [{ r, y, H, haze, seed, lift(x, z) }]
 */
export function plains(scene, layers, { hi, lo, tree, treeLo, seam = 0 }) {
  const pos = [], q = [], l = [], t = [], idx = [], N = 128;
  for (const { r, y, H, haze, seed, lift = () => 1 } of layers) {
    const o = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const a = seam + (i / N) * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r, k = lift(x, z), X = ((a - seam - Math.PI) * r) / H;
      for (const v of [-2, 1.8]) { pos.push(x, y + v * H, z); q.push(X, v); l.push(haze, seed, k, 0); t.push(-Math.sin(a), 0, Math.cos(a)); }
      if (i) { const b = o + (i - 1) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 2));
  g.setAttribute('aL', new THREE.Float32BufferAttribute(l, 4)); g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 3)); g.setIndex(idx);
  const v = (c) => `vec3(${c.map((n) => n.toFixed(3)).join(',')})`;
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide, uniforms: { ...atmosFor(scene) },
    vertexShader: 'attribute vec2 aQ; attribute vec4 aL; attribute vec3 aT; varying vec2 vQ; varying vec3 vW; varying vec4 vL; varying vec3 vT; void main(){ vQ = aQ; vL = aL; vT = aT; vW = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: AIR + `varying vec2 vQ; varying vec3 vW; varying vec4 vL; varying vec3 vT;
      float hgt(float X){ float s = vL.y; return (.35 + .25*sin(X*.7+s*40.+sin(X*.31+s*9.)*1.5) + .5*(nz(vec2(X*.06+s, s))-.5))*vL.z; }
      // flat-topped tree in cell i: returns (inside, shade)
      vec2 tree(float X, float Y, float cell, float s, float dens){
        float i = floor(X/cell); vec2 best = vec2(0.);
        for (int k=-1;k<=1;k++){
          float id = i+float(k), h = hdHash(vec2(mod(id,311.)*.37+s, s*7.1)), h2 = fract(h*13.7);
          if (fract(h*5.3) > dens) continue;
          float cx = (id+.2+h*.6)*cell, base = hgt(cx)-.05, sz = cell*(.35+.35*h2);
          vec2 o = vec2(X-cx, Y-base)/sz;
          float crown = length(vec2(o.x, (o.y-1.)*(o.y > 1. ? 3.2 : 7.))) - 1. + (nz(vec2(X*3., Y*3.))-.5)*.3;
          float trunk = max(abs(o.x - o.y*.1) - .07 - .1*smoothstep(.5,1.,o.y)*step(.0,o.y), o.y-1.);
          float fork = max(abs(abs(o.x)-max(o.y-.45,0.)*.8)-.05, max(o.y-1., .45-o.y));
          if (crown < 0.) best = vec2(1., clamp((o.y-.9)*3.,0.,1.));
          else if ((trunk < 0. || fork < 0.) && o.y > -.2 && best.x < .5) best = vec2(1., 0.);
        }
        return best;
      }
      void main(){
        float X = vQ.x, Y = vQ.y, s = vL.y;
        float top = hgt(X), below = top-Y;
        vec3 d = normalize(vW-cameraPosition);
        float side = clamp(dot(vT, uSunDir)*1.6, -1., 1.);
        vec3 c;
        if (below < 0.) {
          if (below < -.75) discard;
          vec2 tr = tree(X, Y, .55, s, .55);
          if (tr.x < .5) discard;
          c = mix(${v(treeLo)}, ${v(tree)}, tr.y);
        } else {
          float slope = (hgt(X+.5)-hgt(X-.5))*2.;
          float n = nz(vec2(X*.8, Y*3.)+s), n2 = nz2(vec2(X*3., Y*8.)+s);
          float lit = smoothstep(.2,.8, .55 - slope*side*.8 + (n-.5)*.6 - below*.3);
          c = mix(${v(lo)}, ${v(hi)}, lit)*(.93+.14*n2);
          float grove = smoothstep(.62,.66, nz2(vec2(X*.9, Y*4.)+s*3.) + (n2-.5)*.3)*smoothstep(.05,.2,below);
          c = mix(c, mix(${v(treeLo)}, ${v(tree)}, lit*.7), grove*.8);
        }
        float mist = smoothstep(.3, 1.4, below+(nz(vec2(X*.3+uTime*.003,s))-.5)*.4);
        c = mix(c, airAt(d), vL.x + (1.-vL.x)*mist*.5);
        gl_FragColor = vec4(hdDim(c), 1.);
      }`,
  }));
  m.name = 'plains'; m.frustumCulled = false;
  return m;
}

/** Open grassland beyond the terrain grid. */
export function farLand(scene, F, heightFn, { a, b, c, reach = 1400 } = {}) {
  const S = 160, rows = [0, 5, 12, 22, 35, 52, 75, 105, 145, 200, 270, 360, 480, 640, 850, 1100, reach];
  const cx = F.x0 + F.w / 2, cz = F.z0 + F.d / 2, pos = [], idx = [];
  for (let i = 0; i <= S; i++) {
    const an = ((i % S) / S) * TAU, dx = Math.cos(an), dz = Math.sin(an);
    const t = Math.min(F.w / 2 / Math.max(Math.abs(dx), 1e-6), F.d / 2 / Math.max(Math.abs(dz), 1e-6)) - 1.5;
    const h0 = F.height(cx + dx * t, cz + dz * t);
    rows.forEach((r, j) => { const x = cx + dx * (t + r), z = cz + dz * (t + r); pos.push(x, j ? lerp(h0 - 0.3, heightFn(x, z), smooth(0, 60, r)) : h0 - 0.4, z); });
  }
  const n = rows.length;
  for (let i = 0; i < S; i++) for (let j = 0; j < n - 1; j++) { const k = i * n + j, m = k + n; idx.push(k, m, k + 1, m, m + 1, k + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide, uniforms: { ...atmosFor(scene) },
    vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vW = position; vN = normal; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: AIR + `varying vec3 vW; varying vec3 vN; void main(){
      vec3 Vv = vW-cameraPosition; float dist = length(Vv); vec3 d = Vv/dist;
      vec4 p = texture2D(uNoise, vW.xz/380.), q = texture2D(uNoise, vW.xz/90.);
      vec3 alb = mix(${glc(a)}, ${glc(b)}, smoothstep(.3,.7,p.r*.6+q.g*.4));
      alb = mix(alb, ${glc(c)}, smoothstep(.62,.72,p.g*.6+q.r*.4)*.7);
      vec3 N = normalize(vN); if (N.y < 0.) N = -N;
      float lit = smoothstep(-.2,.4,dot(N,uSunDir))*mix(.72,1.,clamp(dot(N,uSunDir)*.6+.4,0.,1.))*hdCloud(vW.xz);
      vec3 col = alb*(hdAmbient(N) + uSunCol*lit);
      float f = 1.-exp(-dist*uFogDensity*1.1);
      gl_FragColor = vec4(hdDim(mix(col, airAt(d), f)),1.); }`,
  }));
  m.name = 'far-land';
  return m;
}
