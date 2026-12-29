import * as THREE from 'three';
import { smooth, lerp } from '../../../core.js';
import { shader } from '../../shared.js';
import { glc, TAU } from './kit.js';

// Golden-hour dressing for one scene's sky and horizon, plus Mt. Moon itself.

// Used only when the shared sky does not tint itself from the environment.
const SWAPS = [
  ['vec3 mid = mix(uSkyHorizon, uSkyZenith, .62)*vec3(.72,1.0,1.1);', 'vec3 mid = mix(uSkyHorizon, uSkyZenith, .45)*vec3(1.2,.95,1.05); g = pow(h,.6);'],
  ['c += uSunCol*(pow(s,8.)*.16 + pow(s,64.)*.28 + pow(s,400.)*.5);', 'c += uSunCol*(pow(s,3.)*.2 + pow(s,8.)*.16 + pow(s,64.)*.28 + pow(s,400.)*.5);'],
  ['vec3 shade = mix(vec3(.26,.35,.62), vec3(.50,.62,.87), smoothstep(.05,.85,amb));', 'vec3 shade = mix(vec3(.34,.30,.58), vec3(.66,.56,.80), smoothstep(.05,.85,amb));'],
  ['vec3 sun = mix(vec3(1.05,1.0,1.0), vec3(1.42,1.30,1.14), smoothstep(.5,.95,lit));', 'vec3 sun = mix(vec3(1.15,.85,.68), vec3(1.55,1.15,.8), smoothstep(.5,.95,lit));'],
  ['vec3 wood = mix(vec3(.07,.16,.24), vec3(.20,.35,.25), lit);', 'vec3 wood = mix(vec3(.18,.12,.16), vec3(.55,.36,.16), lit);'],
  ['vec3 hi = mix(vec3(.13,.32,.13), vec3(.32,.49,.15), tex);', 'vec3 hi = mix(vec3(.58,.24,.08), vec3(.72,.48,.12), smoothstep(.35,.65,tex));'],
  ['vec3 lo = mix(vec3(.045,.14,.16), vec3(.07,.19,.19), tex);', 'vec3 lo = mix(vec3(.18,.08,.09), vec3(.23,.15,.09), tex);'],
  ['air *= mix(vec3(.80,.90,1.08), vec3(1.), vL.y*vL.y);', 'air *= mix(vec3(1.,.86,.86), vec3(1.), vL.y*vL.y);'],
];
export function gild(...roots) {
  for (const root of roots) root?.traverse((o) => {
    const m = o.material; if (!m?.isShaderMaterial || m.uniforms.uSkyK) return;
    for (const [a, b] of SWAPS) m.fragmentShader = m.fragmentShader.replace(a, b);
    m.needsUpdate = true;
  });
}

/** Eases this scene's tall clouds aside so a landmark at (x,z) stands against open sky. */
export function partClouds(sky, x, z, left = 0.3, right = 0.42) {
  const C = sky?.getObjectByName('clouds')?.geometry?.attributes.aC; // azimuth, elevation, height, nearness
  if (!C || C.itemSize !== 4) return;
  const az = Math.atan2(x, -z);
  for (let i = 0; i < C.count; i++) {
    if (C.getZ(i) < 0.2 || C.getY(i) > 0.3) continue;
    const d = Math.atan2(Math.sin(C.getX(i) - az), Math.cos(C.getX(i) - az)), need = (d < 0 ? left : right) + C.getZ(i) * 0.5;
    if (Math.abs(d) < need) C.setX(i, az + (d < 0 ? -1 : 1) * lerp(need, need * 1.25, Math.abs(d) / need));
  }
  C.needsUpdate = true;
}

const AIR = /* glsl */`
vec3 wildAir(vec3 d){
  float s = max(dot(d,uSunDir),0.);
  vec3 haze = uFogCol + uSunCol*pow(s,6.)*.25;
  vec3 sky = mix(uSkyHorizon, uSkyZenith, pow(max(d.y,0.),.6)) + uSunCol*(pow(s,3.)*.12 + pow(s,8.)*.16);
  return mix(haze, sky, .45)*vec3(.98,.93,.98);
}`;

// ---------- Mt. Moon ----------
// Painted analytically on upright cards, in the manner of the shared horizon layers.
// Each peak: [x, height, half width, seed]. Units are card heights; x = 0 is the card center.
const MASSIF = [
  { z: -200, haze: 0.45, peaks: [[-1.7, 0.55, 1.0, 0.13], [1.6, 0.5, 1.0, 0.71], [-1.1, 0.62, 0.9, 0.37], [1.05, 0.6, 0.9, 0.52]] },
  { z: 0, haze: 0.12, peaks: [[-0.12, 1.0, 1.6, 0.29], [0.7, 0.8, 1.0, 0.83], [-0.95, 0.68, 1.05, 0.61], [1.4, 0.55, 1.0, 0.44], [0.3, 0.52, 0.9, 0.07], [-0.5, 0.45, 0.85, 0.93]] },
];

const CARD_V = 'varying vec2 vQ; varying vec3 vW; void main(){ vQ = position.xy; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';
const OVER = { side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const NZ = `float nz(vec2 p){ return textureLod(uNoise,p,0.).r; }
float nz2(vec2 p){ return textureLod(uNoise,p,0.).g; }
float tri(float x){ return abs(fract(x)-.5)*2.-.5; }`;

const MASSIF_F = AIR + NZ + /* glsl */`
uniform vec4 uPk[6]; uniform vec2 uCfg; uniform float uSide;
varying vec2 vQ; varying vec3 vW;
float prof(float t, float seed){
  if (t >= 1.) return -1.;
  float k = 1.-t;
  float p = mix(k*k*(1.7-.7*k), k, .6+.35*fract(seed*3.3));
  // stepped shoulders
  float st = t*5.+seed*3.; p -= (fract(st)-.5)*.035*smoothstep(.1,.3,t)*k;
  return p + (tri(t*2.4+seed*7.)*.13 + tri(t*5.7+seed*3.)*.05 + tri(t*13.7+seed*5.)*.018)*smoothstep(0.,.2,t)*k*1.5;
}
void main(){
  float X = vQ.x, Y = vQ.y, px = max(fwidth(vQ.y), 1e-4);
  float top = -1., odx = 0.; vec4 P = vec4(0.);
  for (int i=0;i<6;i++){
    vec4 p = uPk[i]; if (p.y <= 0.) break;
    float dx = X-p.x, w = p.z*(dx<0. ? .85+.3*fract(p.w*7.13) : .85+.3*fract(p.w*3.71));
    float pr = prof(abs(dx)/w, p.w+step(0.,dx)*.37);
    if (pr < 0.) continue;
    float h = p.y*pr;
    top = max(top,h);
    if (Y < h+px) { P = p; odx = dx; }
  }
  float cov = clamp((top-Y)/px+.5, 0., 1.);
  if (cov <= 0.) discard;
  vec3 d = normalize(vW-cameraPosition);
  float tex = nz(vec2(X*.9, Y*1.3)+uCfg.y);
  float H = P.y, dep = clamp((H-Y)/H,0.,1.3);
  float lean = (fract(P.w*5.3)-.5)*.5;
  float zig = tri(dep*3.+P.w*9.)*.09 + tri(dep*7.3+P.w*4.)*.035;
  float rx = (odx - (lean*dep + zig*min(dep*4.,1.))*H)/H;
  float e = px/H*1.5+.003;
  float mainF = smoothstep(-e,e,rx)*2.-1.;
  float sgn = rx < 0. ? -1. : 1., ax = abs(rx);
  float f2 = ax - dep*.62*(.8+.4*fract(P.w*2.9+sgn)) + zig*.8;
  float per = .5+.2*fract(P.w*8.1+sgn*.3);
  float ph = fract(f2/per + P.w*3.);
  float sub = smoothstep(.0,.025,ph)*(1.-smoothstep(.3,.34,ph));
  float subOn = smoothstep(.15,.3,ax)*smoothstep(.1,.25,dep);
  float facet = mix(mainF, -mainF*.7, sub*subOn*.75);
  float ch = nz2(vec2((ax-dep*.5)*2.+P.w*7., dep*.6));
  float ch2 = nz(vec2((ax-dep*.5)*5.+P.w*3., dep*1.6));
  facet += (ch-.5)*.55 + (ch2-.5)*.3;
  float streak = tri(f2/per*2.3+P.w)*.3 + (1.-sub)*.06 + (ch-.5)*.3;
  float lit = smoothstep(-.25,.3,facet*uSide*.6 + .1);
  // terraced ledges across the flanks
  float sy = Y*14. + (tex-.5)*1.2 + ax*.8, sf = fract(sy);
  float ledgeOn = smoothstep(.5,.7,nz(vec2(X*2.,floor(sy)*.37+P.w)))*smoothstep(.2,.45,dep);
  vec3 rock = mix(vec3(.16,.17,.40), vec3(.80,.50,.40), lit)*(.9+.2*ch)*(.95+.1*ch2);
  rock *= mix(1., .88+.2*sf, ledgeOn*.7);
  vec3 wood = mix(vec3(.18,.12,.18), mix(vec3(.64,.32,.12), vec3(.72,.48,.15), smoothstep(.4,.6,tex)), lit);
  float rk = smoothstep(.22,.3,Y+(tex-.5)*.25+(ch-.5)*.15);
  vec3 c = mix(wood, rock, rk);
  float snowLine = .74 + (tex-.5)*.1 + streak;
  c = mix(c, mix(vec3(.48,.52,.86), vec3(1.45,1.14,.92), lit), smoothstep(snowLine, snowLine+.012, Y));
  float mist = 1.-smoothstep(-.05, .5, Y + (nz(vec2(X*.4+uTime*.002,uCfg.y))-.5)*.2);
  c = mix(c, wildAir(d), uCfg.x + (1.-uCfg.x)*mist*.6);
  gl_FragColor = vec4(hdDim(c), cov);
}`;

const RIDGE_F = AIR + NZ + /* glsl */`
varying vec2 vQ; varying vec3 vW; varying vec4 vL; varying vec3 vT; // vL: haze, seed, crowns per unit, height scale
float hgt(float X){
  float s = vL.y;
  // broad rounded hills with smaller shoulders
  float w = X + (nz2(vec2(X*.05+s, s+.2))-.5)*3.;
  float a = .5+.5*sin(w*1.9+s*40.+sin(w*.8+s*17.)*1.8), b = .5+.5*sin(w*4.3+s*23.+sin(X*1.7)*1.2);
  return (.4 + .3*a*a*(3.-2.*a)*(.6+.8*nz(vec2(X*.04+s*.5, s+.6))) + .08*b + .3*(nz(vec2(X*.07+s, s))-.5))*vL.w;
}
// Overlapping crowns in one row. Returns (coverage, local x, local y, id hash); lower crowns sit in front.
vec4 crowns(float u, float v, float s, float below){
  float i0 = floor(u); vec4 best = vec4(-9.,0.,0.,0.); float front = 9.;
  for (int i=-1;i<=1;i++){
    float id = i0+float(i), h = hdHash(vec2(mod(id,397.)*.173+s, s*3.1)), h2 = fract(h*17.31);
    float r = .75+.35*h2;
    vec2 o = vec2(u-(id+.5+(h-.5)*.5), v-(h2-.5)*.5)/r;
    float c = 1.-length(vec2(o.x, o.y < 0. ? o.y*below : o.y));
    if (c > 0. ? h2 < front : (front > 8. && c > best.x)) { best = vec4(c, o, h); if (c > 0.) front = h2; }
  }
  return best;
}
void main(){
  float X = vQ.x, Y = vQ.y, s = vL.y, K = vL.z, px = max(fwidth(vQ.y), 1e-4);
  float top = hgt(X), below = top-Y;
  if (below < -2./K) discard;
  float u = X*K;
  vec4 cr = crowns(u, -below*K, s*50., .3);
  if (cr.x < 0. && below*K < .6) discard;
  vec3 d = normalize(vW-cameraPosition);
  float side = clamp(dot(vT, uSunDir)*1.6, -1., 1.);
  float slope = (hgt(X+.6)-hgt(X-.6))*2.2;

  // rows of canopy hanging below the crest, the lower row in front
  float warp = (nz(vec2(X*.4,s+.3))-.5)*5.;
  float ry = Y*K*1.5 + warp, ri = floor(ry), fv = fract(ry);
  vec4 a = crowns(u+ri*7.31, (fv-.3)/1.5, mod(ri,61.)*.37+s*20., .8);
  vec4 b = crowns(u+(ri+1.)*7.31, (fv-1.3)/1.5, mod(ri+1.,61.)*.37+s*20., .8);
  vec4 cc = a.x > 0. ? a : b;
  if (cc.x <= 0.) cc = vec4(0.,0.,-.5,cc.w);
  if (below*K < .9 && cr.x > 0.) cc = cr;
  float det = 1.-smoothstep(.3,.9,px*K);
  float shade = (cc.y*side*.4 + clamp(cc.z,-.8,1.)*.55)*det;

  vec2 cp = vec2(X - cc.y/K, Y - clamp(cc.z,-1.,1.)/K);
  float pick = nz2(cp*vec2(.6,1.2)+s) + (cc.w-.5)*.14*det;
  float fine = nz(vec2(X*1.3,Y*2.)+s);
  float l = -slope*side*.7 + shade*.55 + (fine-.5)*.4 + .45;
  float lit = smoothstep(.1,.8,l);
  vec3 hi = mix(vec3(.64,.22,.09), vec3(.72,.38,.10), smoothstep(.25,.5,pick));
  hi = mix(hi, vec3(.76,.54,.15), smoothstep(.55,.8,pick));
  vec3 lo = mix(vec3(.24,.10,.14), vec3(.30,.19,.12), smoothstep(.3,.7,pick));
  float pine = smoothstep(.76,.82,nz(cp*vec2(.8,1.5)+s*3.)+(cc.w-.5)*.12*det);
  hi = mix(hi, vec3(.30,.38,.15), pine); lo = mix(lo, vec3(.12,.16,.16), pine);
  vec3 c = mix(lo,hi,lit)*mix(1.1,.8,smoothstep(0.,.45,below));
  float mist = smoothstep(.1,.7,below+(nz(vec2(X*.3+uTime*.003,s))-.5)*.35);
  c = mix(c, wildAir(d), vL.x + (1.-vL.x)*mist*.6);
  gl_FragColor = vec4(hdDim(c), 1.);
}`;

/** Mt. Moon, centred at (x,z) and facing the origin. `H` is the summit height above `y`. */
export function mtMoon(x, z, H, { y = 0, side = 1 } = {}) {
  const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = Math.atan2(-x, -z); grp.name = 'mt-moon';
  MASSIF.forEach((L, i) => {
    const pk = Array.from({ length: 6 }, (_, k) => new THREE.Vector4(...(L.peaks[k] || [0, 0, 0, 0])));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.6).translate(0, 0.3, 0), shader({ ...OVER, uniforms: { uPk: { value: pk }, uCfg: { value: new THREE.Vector2(L.haze, i * 0.37 + 0.1) }, uSide: { value: side } }, vertexShader: CARD_V, fragmentShader: MASSIF_F }));
    m.scale.setScalar(H); m.position.z = L.z; m.renderOrder = 960 + i; m.userData.noReflect = true;
    grp.add(m);
  });
  grp.updateMatrixWorld();
  return grp;
}

/**
 * Concentric bands of painted wooded ridges around the origin, merged into one mesh.
 * layers: [{ r, y, H, haze, seed, lift(x, z) -> height scale }]
 */
export function ridges(layers, { seam = 0, crown = 0.016 } = {}) {
  const pos = [], q = [], l = [], t = [], idx = [], N = 128;
  for (const { r, y, H, haze, seed, lift = () => 1 } of layers) {
    const o = pos.length / 3, K = H / Math.max(4, r * crown);
    for (let i = 0; i <= N; i++) {
      const a = seam + (i / N) * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r, k = lift(x, z), X = ((a - seam - Math.PI) * r) / H;
      for (const v of [-1.5, 1.15 * Math.max(k, 1)]) { pos.push(x, y + v * H, z); q.push(X, v); l.push(haze, seed, K, k); t.push(-Math.sin(a), 0, Math.cos(a)); }
      if (i) { const b = o + (i - 1) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 2));
  g.setAttribute('aL', new THREE.Float32BufferAttribute(l, 4)); g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader({ side: THREE.DoubleSide, fragmentShader: RIDGE_F,
    vertexShader: 'attribute vec2 aQ; attribute vec4 aL; attribute vec3 aT; varying vec2 vQ; varying vec3 vW; varying vec4 vL; varying vec3 vT; void main(){ vQ = aQ; vL = aL; vT = aT; vW = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }' }));
  m.name = 'ridges'; m.userData.noReflect = true; m.frustumCulled = false;
  return m;
}

/** A pale moon hanging in the evening sky. */
export function moonDisc(pos, size = 110) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size * 6, size * 6), shader({
    depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vUv; void main(){
      vec2 p = vUv*3.; float r = length(p);
      float disc = 1.-smoothstep(.96,1.,r);
      float mare = smoothstep(.45,.7,texture2D(uNoise,p*.35+.2).r)*.16 + smoothstep(.6,.9,texture2D(uNoise,p*.6).b)*.07;
      float shade = smoothstep(-.8,.5,dot(p, normalize(vec2(.8,-.4))));
      vec3 c = mix(vec3(1.1,1.05,1.2), vec3(2.,1.85,1.55), shade)*(1.-mare*1.3);
      float glow = exp(-max(r-1.,0.)*2.4)*(1.-smoothstep(2.,3.,r))*.3;
      gl_FragColor = vec4(hdDim(mix(vec3(1.2,1.05,.95), c, disc)), max(disc*mix(.55,.97,shade), glow));
    }`,
  }));
  m.position.copy(pos); m.lookAt(0, 0, 0); m.renderOrder = 955; m.name = 'moon';
  return m;
}

/** Rolling wooded land beyond the terrain grid. */
export function farLand(F, heightFn, { reach = 1100 } = {}) {
  const S = 192, rows = [0, 6, 14, 24, 36, 50, 68, 90, 115, 145, 180, 220, 270, 330, 400, 490, 600, 750, 900, reach];
  const cx = F.x0 + F.w / 2, cz = F.z0 + F.d / 2, pos = [], idx = [];
  for (let i = 0; i <= S; i++) {
    const a = ((i % S) / S) * TAU, dx = Math.cos(a), dz = Math.sin(a);
    const t = Math.min(F.w / 2 / Math.max(Math.abs(dx), 1e-6), F.d / 2 / Math.max(Math.abs(dz), 1e-6)) - 1.5;
    const h0 = F.height(cx + dx * t, cz + dz * t);
    rows.forEach((r, j) => { const x = cx + dx * (t + r), z = cz + dz * (t + r); pos.push(x, j ? lerp(h0 - 0.4, heightFn(x, z), smooth(0, 50, r)) : h0 - 0.5, z); });
  }
  const n = rows.length;
  for (let i = 0; i < S; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vW = position; vN = normal; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: AIR + `varying vec3 vW; varying vec3 vN; void main(){
      vec3 Vv = vW-cameraPosition; float dist = length(Vv); vec3 d = Vv/dist;
      vec4 a = texture2D(uNoise, vW.xz/420.), b = texture2D(uNoise, vW.xz/110.);
      // a carpet of crowns, each lit on its sunward side
      vec2 cu = vW.xz/64. + (b.rg-.5)*.04, sd = normalize(uSunDir.xz+1e-4)*.035;
      float c0 = texture2D(uNoise, cu).b, c1 = texture2D(uNoise, cu+sd).b;
      float c2 = texture2D(uNoise, cu*2.3+.4).b;
      float det = 1.-smoothstep(250.,700.,dist);
      float pick = a.r+(b.g-.5)*.4+(c2-.5)*.12*det;
      vec3 hi = mix(vec3(.64,.22,.09), vec3(.72,.38,.10), smoothstep(.25,.5,pick));
      hi = mix(hi, vec3(.76,.54,.15), smoothstep(.55,.8,pick));
      vec3 lo = mix(vec3(.24,.10,.14), vec3(.30,.19,.12), smoothstep(.3,.7,pick));
      float pine = smoothstep(.74,.8,a.g+(b.r-.5)*.25);
      hi = mix(hi, vec3(.27,.36,.15), pine); lo = mix(lo, vec3(.10,.15,.15), pine);
      vec3 N0 = normalize(vN); if (N0.y < 0.) N0 = -N0;
      float rk = smoothstep(.75,.55,N0.y+(b.r-.5)*.3);
      hi = mix(hi, ${glc(0xc8a888)}, rk); lo = mix(lo, ${glc(0x5a5068)}, rk);
      vec3 N = normalize(N0 + vec3(b.r-.5,0.,b.g-.5)*.6);
      float l = dot(N,uSunDir)*.8 + ((c0-c1)*2. + (c0-.5)*.4)*det*(1.-rk) + .1;
      vec3 c = mix(lo,hi,smoothstep(.05,.8,l));
      float f = 1.-exp(-dist*uFogDensity*.8);
      f = clamp(f + .2*(1.-smoothstep(-55.,-15.,vW.y))*smoothstep(80.,300.,dist), 0., .9);
      gl_FragColor = vec4(hdDim(mix(c, wildAir(d), f)),1.); }`,
  }));
  m.name = 'far-land';
  return m;
}
