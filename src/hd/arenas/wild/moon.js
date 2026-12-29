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
uniform vec4 uCfg; // haze, seed, aspect, dip
uniform float uSide;
varying vec2 vQ; varying vec3 vW;
float hgt(float X){
  float s = uCfg.y;
  float t = .55 + .7*(nz(vec2(X*.09+s, s))-.45) + .25*(nz2(vec2(X*.3+s*2., s+.5))-.5);
  t -= uCfg.w*(1.-smoothstep(.2,2.2,abs(X)));
  return t - smoothstep(uCfg.z*.7, uCfg.z, abs(X))*2.;
}
// one row of crowns along x
vec3 row(float X, float K, float s){
  vec3 best = vec3(-9.,0.,0.); float u = X*K, i0 = floor(u);
  for (int i=-1;i<=1;i++){ float id = i0+float(i), h = hdHash(vec2(id,s)); float r = .7+.4*fract(h*7.3); vec2 o = vec2(u-(id+.5+(h-.5)*.5), (fract(h*3.1)-.5)*.5)/r; float v = r-length(o)*r; if (v > best.x) best = vec3(v, o.x, o.y); }
  return best;
}
void main(){
  float X = vQ.x, Y = vQ.y, s = uCfg.y, px = max(fwidth(vQ.y), 1e-4);
  const float K = 22.;
  float top = hgt(X);
  vec3 cr = row(X, K, s*50.);
  float dy = (Y-top)*K + cr.z;
  float edge = max(-dy - .3, abs(cr.y) < 1. ? sqrt(1.-cr.y*cr.y)*.8 - dy : -9.);
  if (edge < 0.) discard;
  vec3 d = normalize(vW-cameraPosition);
  // rows of canopy hanging below the crest
  float warp = (nz(vec2(X*.8,s))-.5)*3.;
  float ry = Y*K*1.3 + warp, ri = floor(ry);
  vec3 a = row(X+ri*.37, K, ri+s*20.), b = row(X+(ri+1.)*.37, K, ri+1.+s*20.);
  float ay = (fract(ry))/1.3 + a.z, by = (fract(ry)-1.)/1.3 + b.z;
  bool inA = length(vec2(a.y, max(ay,0.))) < .85;
  vec2 cc = inA ? vec2(a.y, ay) : vec2(b.y, by);
  float det = 1.-smoothstep(.3,.8,px*K);
  float pick = nz2(vec2(X*.6,Y*1.5)+s), fine = nz(vec2(X*2.5,Y*4.)+s);
  float slope = (hgt(X+.3)-hgt(X-.3))*2.5;
  float l = -slope*uSide*.6 + (cc.x*uSide*.25+cc.y*.35)*det*.8 + (fine-.5)*.5 + .4;
  float lit = smoothstep(.05,.75,l);
  vec3 hi = mix(vec3(.56,.24,.10), vec3(.68,.44,.14), smoothstep(.3,.7,pick+(fine-.5)*.4));
  vec3 lo = mix(vec3(.20,.10,.13), vec3(.25,.16,.11), pick);
  float pine = smoothstep(.68,.76,nz(vec2(X*.45,Y*1.2)+s*3.)+(fine-.5)*.2);
  hi = mix(hi, vec3(.24,.37,.17), pine); lo = mix(lo, vec3(.07,.14,.16), pine);
  vec3 c = mix(lo,hi,lit)*mix(1.08,.75,smoothstep(0.,.6,top-Y));
  float mist = smoothstep(.15,1.,top-Y+(nz(vec2(X*.3+uTime*.003,s))-.5)*.4);
  c = mix(c, wildAir(d), uCfg.x + (1.-uCfg.x)*mist*.6);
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

/** A painted wooded ridge standing at (x,y,z), facing the origin. */
export function ridge(x, y, z, H, { aspect = 5, haze = 0.3, seed = 0.2, dip = 0, order = 0 } = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(aspect * 2, 3).translate(0, -0.4, 0), shader({ side: THREE.DoubleSide, uniforms: { uCfg: { value: new THREE.Vector4(haze, seed, aspect, dip) }, uSide: { value: 1 } }, vertexShader: CARD_V, fragmentShader: RIDGE_F }));
  m.scale.setScalar(H); m.position.set(x, y, z); m.rotation.y = Math.atan2(-x, -z); m.renderOrder = order; m.name = 'ridge'; m.userData.noReflect = true;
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
      vec3 c = mix(vec3(1.0,.95,1.1), vec3(1.8,1.65,1.4), shade)*(1.-mare);
      float glow = exp(-max(r-1.,0.)*2.4)*(1.-smoothstep(2.,3.,r))*.3;
      gl_FragColor = vec4(hdDim(mix(vec3(1.2,1.05,.95), c, disc)), max(disc*mix(.35,.92,shade), glow));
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
      vec4 a = texture2D(uNoise, vW.xz/420.), b = texture2D(uNoise, vW.xz/90.), e = texture2D(uNoise, vW.xz/40.);
      vec3 alb = mix(mix(${glc(0xa8502a)}, ${glc(0xbc8a34)}, smoothstep(.35,.65,a.r+(b.g-.5)*.5)), ${glc(0x4a6a40)}, smoothstep(.55,.7,a.g+(b.r-.5)*.2));
      vec3 N0 = normalize(vN); if (N0.y < 0.) N0 = -N0;
      alb = mix(alb, ${glc(0xa89888)}, smoothstep(.75,.55,N0.y+(b.r-.5)*.3));
      vec3 N = normalize(N0 + vec3(b.r-.5,0.,b.g-.5)*.7 + vec3(e.r-.5,0.,e.g-.5)*.5);
      float lit = smoothstep(-.05,.35,dot(N,uSunDir));
      vec3 c = alb*(uAmbSky*.85 + uSunCol*lit*1.1)*(.7+.5*smoothstep(.2,.8,e.b*.6+b.b*.4));
      float f = 1.-exp(-dist*uFogDensity*.8);
      f = clamp(f + .2*(1.-smoothstep(-55.,-15.,vW.y))*smoothstep(80.,300.,dist), 0., .9);
      gl_FragColor = vec4(hdDim(mix(c, wildAir(d), f)),1.); }`,
  }));
  m.name = 'far-land';
  return m;
}
