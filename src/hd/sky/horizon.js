import * as THREE from 'three';
import { rng, fbm, smooth, lerp, clamp } from '../../core.js';
import { QUALITY, shader } from '../shared.js';
import { ARENA, arenaHeight } from '../layout.js';
import { ATMOS_GLSL } from './atmos.js';

// Distant scenery as concentric painted layers. Each layer is a cylindrical band whose
// silhouette and facets are evaluated analytically from a small table of peaks, so edges
// stay crisp at any resolution and the whole horizon costs one draw call.

const TAU = Math.PI * 2, BINS = 192, K = 8;
const cache = new Map();

const VERT = /* glsl */`
attribute vec4 aL; // x: table row, y: haze, z: kind, w: aspect
varying vec2 vUv; varying vec3 vW; varying vec4 vL; varying vec3 vT;
void main(){
  vUv = uv; vL = aL;
  vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz;
  vT = normalize(vec3(-position.z, 0., position.x)+1e-5);
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

const FRAG = ATMOS_GLSL + /* glsl */`
uniform highp sampler2D tP; uniform float uSnow; uniform float uAutumn; uniform vec3 uGap; /* center, inner, outer */ uniform vec4 uCfg[8]; // x: floor, y: coast0, z: coast1, w: seed
varying vec2 vUv; varying vec3 vW; varying vec4 vL; varying vec3 vT;
float h11(float n){ return fract(sin(n*127.1)*43758.5453); }
float wrapd(float d){ return d-floor(d+.5); }
float nz(vec2 p){ return textureLod(uNoise,p,0.).r; }
float nz2(vec2 p){ return textureLod(uNoise,p,0.).g; }

float mtnProf(float t, float seed){
  if (t >= 1.) return -1.;
  float k = 1.-t;
  float prof = k*mix(1., k, .2+.7*fract(seed*3.3));
  // ledges and shoulders along the ridge line
  float s1 = abs(fract(t*2.3+seed*7.)-.5)*2.;
  float s2 = abs(fract(t*5.1+seed*3.)-.5)*2.;
  float s3 = abs(fract(t*11.7+seed*5.)-.5)*2.;
  return prof + ((s1-.5)*.16 + (s2-.5)*.07 + (s3-.5)*.025)*smoothstep(0.,.25,t)*k*1.6;
}
float hillProf(float t){ if (t>=1.) return -1.; float k=1.-t*t; return k*k*(3.-2.*k)*.5+k*k*.5; }

// Tree crowns sitting on the ridge line. x: signed coverage, yz: local coords.
vec3 crownRow(float X, float Y, float cells, float asp, float seed, float pine){
  float cw = asp/cells; float u = X/cw; float i0 = floor(u);
  vec3 best = vec3(-9.,0.,0.);
  for (int i=-1;i<=1;i++){
    float id = i0+float(i); float wid = mod(id,cells);
    float a = h11(wid+seed), b = h11(wid*1.7+seed+3.1);
    float r = cw*(.7+.4*b);
    vec2 d = vec2((u-(id+.5+(a-.5)*.5))*cw, Y-(a-.5)*cw*.6)/r;
    float v = pine > .5 ? min((.9+1.3*fract(a*7.3)-d.y)*.5 - abs(d.x), 1.) : 1.-length(vec2(d.x, max(d.y,0.)*1.05));
    if (v > best.x) best = vec3(v, d);
  }
  return best;
}

void main(){
  int row = int(vL.x+.5);
  vec4 cfg = uCfg[row];
  float asp = vL.w, kind = vL.z;
  float x = fract(vUv.x), y = vUv.y;
  float X = x*asp;
  float px = max(fwidth(vUv.y), 1e-4);
  int bin = int(min(floor(x*${BINS}.), ${BINS - 1}.));

  float land = 1.;
  if (cfg.z > 0.) land = smoothstep(cfg.y, cfg.z, abs(wrapd(x-.5)) + (nz(vec2(x*4.,cfg.w))-.5)*.05);
  if (uGap.z > 0. && kind < 1.5) land *= smoothstep(uGap.y, uGap.z, abs(wrapd(x-uGap.x)) + (nz(vec2(x*4.,cfg.w+.2))-.5)*.03);
  if (land <= .001) discard;

  float fl = cfg.x*(.55+.9*nz(vec2(x*5.,cfg.w)));
  float top = fl, odx = 0., ow = 1.;
  vec4 P = vec4(0.);
  bool mtnK = kind > .5;
  for (int i=0;i<${K};i++){
    vec4 p = texelFetch(tP, ivec2(bin*${K}+i,row), 0);
    if (p.y <= 0.) break;
    float dx = wrapd(x-p.x)*asp;
    float w = p.z*(dx<0. ? .75+.5*fract(p.w*7.13) : .75+.5*fract(p.w*3.71));
    float t = abs(dx)/w;
    float pr = mtnK ? mtnProf(t, p.w + step(0.,dx)*.37) : hillProf(t);
    if (kind > 1.5 && pr >= 0.) pr = mix(pr, hillProf(t), .65);
    if (pr < 0.) continue;
    float h = p.y*pr;
    if (mtnK) { top = max(top,h); if (y < h*land+px) { P=p; odx=dx; ow=w; } }
    else { float kk=.12; float m=max(kk-abs(top-h),0.)/kk; if (h>top){P=p;odx=dx;ow=w;} top = max(top,h)+m*m*kk*.25; }
  }
  top *= land;
  if (y > top + .25) discard;

  vec3 V = vW-cameraPosition; float dist = length(V); vec3 d = V/max(dist,1e-3);
  vec3 inward = vec3(-vT.z,0.,vT.x);
  float st = dot(uSunDir, vT);
  float sideK = (st < 0. ? -1. : 1.)*max(abs(st)*1.3, .55); sideK = clamp(sideK,-1.,1.);
  float front = dot(uSunDir, inward);

  vec3 c; float cov; float hLit;
  if (mtnK) {
    cov = clamp((top-y)/px+.5, 0., 1.);
    if (cov <= 0.) discard;
    float facet, gully = 0., streak = 0.;
    if (P.y > 0.) {
      float H = P.y, dep = clamp((H-y)/H,0.,1.2);
      float lean = (fract(P.w*5.3)-.5)*.8;
      // jagged main arete
      float zig = (abs(fract(dep*3.+P.w*9.)-.5)-.25)*.10 + (abs(fract(dep*7.3+P.w*4.)-.5)-.25)*.04;
      float rx = (odx - (lean*dep + zig*min(dep*4.,1.))*H)/H;
      float e = px/H*1.5+.004;
      float mainF = smoothstep(-e,e,rx)*2.-1.;
      // secondary spurs descending from the shoulders, fanning outward
      float sgn = rx < 0. ? -1. : 1.;
      float ax = abs(rx);
      float f2 = ax - dep*.55*(.8+.4*fract(P.w*2.9+sgn)) + zig*.8;
      float per = .42+.2*fract(P.w*8.1+sgn*.3);
      float ph = fract(f2/per + P.w*3.);
      float sub = smoothstep(.0,.03,ph)*(1.-smoothstep(.42,.46,ph));
      float subOn = smoothstep(.12,.3,ax)*smoothstep(.08,.25,dep);
      facet = mix(mainF, -mainF*.8, sub*subOn*(kind > 1.5 ? .2 : .75));
      // fine chisel strokes
      float ch = nz2(vec2((ax-dep*.5)*1.6+P.w*7., dep*.5));
      gully = ch;
      facet += (ch-.5)*.45;
      streak = (abs(fract(f2/per*2.3+P.w)-.5)*2.-.5)*.22 + (1.-sub)*.06 + (ch-.5)*.2;
    } else { facet = (nz(vec2(X*.7,y*2.))-.5)*2.; gully=.5; }
    float l = facet*sideK*.6 + front*.22 + .05;
    float lit = smoothstep(-.25,.3,l); hLit = lit;
    float tex = nz(vec2(X*.9, y*1.3)+cfg.w);
    vec3 rock = mix(vec3(.15,.20,.40), vec3(.60,.53,.58), lit);
    rock *= .92+.16*gully;
    vec3 wood = mix(vec3(.07,.16,.24), vec3(.20,.35,.25), lit);
    float au = max(uAutumn, uSkyK.w);
    if (au > 0.) wood = mix(wood, mix(vec3(.20,.11,.14), vec3(.62,.36,.14), lit), au*.8);
    float rk = smoothstep(.2,.3,y+(tex-.5)*.3+(gully-.5)*.15);
    c = mix(wood, rock, rk*step(kind,1.5));
    if (kind > 1.5) c = mix(wood, rock, rk*.6);
    float snowLine = .6 + (tex-.5)*.12 + streak;
    float sn = smoothstep(snowLine, snowLine+.015, y)*uSnow*step(kind,1.5);
    c = mix(c, mix(vec3(.46,.57,.86), vec3(1.3,1.24,1.18), lit), sn);
  } else {
    float cells = floor(asp*(kind < -.5 ? 9. : 12.));
    float cw = asp/cells;
    float pine = step(.64, nz(vec2(x*6.,cfg.w+.4)));
    float detail = 1.-smoothstep(.25,.6,px/cw);
    vec3 cr = crownRow(X, y-top, cells, asp, cfg.w*50., pine);
    float e = px/cw;
    cov = max(clamp((top-cw*.3-y)/px+.5,0.,1.), clamp(cr.x/e*.8+.5,0.,1.));
    cov = mix(clamp((top+cw*.3-y)/px+.5,0.,1.), cov, detail);
    if (cov <= 0.) discard;
    // overlapping rows of canopy hanging below the ridge, each row in front of the one above
    float warpY = (nz(vec2(X*.4,cfg.w+.1))-.5)*cw*5.;
    float rowH = cw*.9;
    float ry = (y+warpY)/rowH, ri = floor(ry);
    vec3 lo1 = crownRow(X+ri*.37, (fract(ry))*rowH, cells, asp, ri*3.3+cfg.w*20., 0.);
    vec3 hi1 = crownRow(X+(ri+1.)*.37, (fract(ry)-1.)*rowH, cells, asp, (ri+1.)*3.3+cfg.w*20., 0.);
    float inLo = smoothstep(-.05,.15,lo1.x);
    vec2 cc = mix(hi1.yz, lo1.yz, inLo);
    cc = clamp(cc,-1.,1.);
    float mass = nz2(vec2(X*.8,y*1.6)+cfg.w)-nz2(vec2(X*.8,y*1.6+.06)+cfg.w);
    float relief = (cc.x*sideK*.22 + cc.y*.3)*detail*.8 + mass*3.;
    float nearTop = smoothstep(-cw*.3,cw*.5,y-top);
    vec2 cn = clamp(cr.yz,-1.,1.);
    relief = mix(relief, (cn.x*sideK*.3 + cn.y*.35)*detail, nearTop*.8);
    float slope = P.y > 0. ? clamp(odx/ow,-1.,1.) : 0.;
    float l = slope*sideK*.5 + relief + front*.2 + .32;
    float lit = smoothstep(-.05,.75,l); hLit = lit;
    float tex = nz(vec2(X*.35, y*.6)+cfg.w);
    vec3 hi = mix(vec3(.13,.32,.13), vec3(.32,.49,.15), tex);
    vec3 lo = mix(vec3(.045,.14,.16), vec3(.07,.19,.19), tex);
    float au = max(uAutumn, uSkyK.w);
    if (au > 0.) {
      float pick = nz2(vec2(X*1.7, y*2.3)+cfg.w);
      hi = mix(hi, mix(vec3(.62,.22,.06), vec3(.78,.50,.10), smoothstep(.35,.65,pick)), au*.85);
      lo = mix(lo, mix(vec3(.20,.07,.08), vec3(.26,.15,.07), tex), au*.85);
    }
    c = mix(lo, hi, lit);
    c *= mix(1.12,.78,smoothstep(0.,.45,top-y));
  }
  if (uSkyK.y > 0.) c *= mix(mix(vec3(1.), uSkyShade, .8), mix(vec3(1.), uSkyLit, .8), hLit);

  vec3 hd = normalize(vec3(d.x, max(d.y,0.), d.z)+vec3(0.,1e-4,0.));
  vec3 air = mix(skyHaze(d), skyBase(hd), .5);
  air *= mix(mix(vec3(.80,.90,1.08), vec3(1.,.86,.86), uSkyK.x), vec3(1.), vL.y*vL.y);
  float haze = vL.y;
  float mist = 1.-smoothstep(mtnK ? -.1 : -.6, mtnK ? .45 : .35, y + (nz(vec2(X*.15+uTime*.002,cfg.w))-.5)*.2);
  haze += (1.-haze)*mist*.55;
  haze += (1.-haze)*uMist*.9;
  c = mix(c, air, haze);
  // meet the sea softly
  if (kind > 1.5) cov *= smoothstep(-.01,.04,y);
  gl_FragColor = vec4(hdDim(c), cov);
}`;

const APRON_V = `varying vec3 vW; varying float vK; attribute float aK; void main(){ vK=aK; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const APRON_F = ATMOS_GLSL + /* glsl */`
varying vec3 vW; varying float vK; uniform float uAutumn;
void main(){
  vec3 d = normalize(vW-cameraPosition);
  float n = texture2D(uNoise, vW.xz/220.).r, m = texture2D(uNoise, vW.xz/70.).g;
  vec3 c = mix(vec3(.05,.13,.13), vec3(.13,.26,.12), smoothstep(.3,.75,n*.7+m*.3));
  float au = max(uAutumn, uSkyK.w);
  if (au > 0.) c = mix(c, mix(vec3(.2,.1,.06), vec3(.45,.28,.08), smoothstep(.3,.75,n*.7+m*.3)), au*.85);
  if (uSkyK.y > 0.) c *= mix(uSkyShade, uSkyLit, .5);
  vec3 air = mix(skyHaze(d), skyBase(normalize(vec3(d.x,1e-3,d.z))), .5)*mix(vec3(.84,.92,1.06), vec3(1.,.9,.88), uSkyK.x);
  c = mix(c, air, clamp(.2+vK*.45+uMist*.6,0.,1.));
  gl_FragColor = vec4(hdDim(c),1.);
}`;

// Height of the land that world/backdrop.js wraps around the terrain grid.
let overworldGround = () => 0;
export function setOverworldGround(fn) { overworldGround = fn; }

// Optional per-direction land cover for campaign areas: `mask` holds 0..1 around the compass.
const maskAt = (mask, u) => { const n = mask.length, f = (((u % 1) + 1) % 1) * n, i = Math.floor(f) % n; return lerp(mask[i], mask[(i + 1) % n], f - Math.floor(f)); };

function build({ x, z, radius, height, openSouth, gap, mask, seed, isles, volcano, mesa }) {
  const R = rng(seed || (openSouth ? 4242 : 977));
  const world = openSouth && x === 130 && z === -80;
  const arena = !openSouth && x === 0 && z === 0 && radius === 420;
  // `height`/`radius` sets the angular scale; layers use a fraction so the sky stays open.
  const A = Math.min(height / radius, 0.5) * (world ? 1.3 : arena ? 1.45 : 1);

  // u runs clockwise from north; 0.5 is south.
  const layers = [
    { r: 3.2, h: 0.66, kind: 1, haze: 0.72, floor: 0.22 },
    { r: 2.4, h: 0.56, kind: 1, haze: 0.58, floor: 0.2, heroes: [0.05, 0.3, 0.6, 0.78] },
    { r: 1.75, h: 0.4, kind: 1, haze: 0.44, floor: 0.22, heroes: [0.88, 0.17, 0.45, 0.68] },
    { r: 1.3, h: 0.24, kind: 0, haze: 0.36, floor: 0.3 },
    { r: 1.0, h: 0.17, kind: -1, haze: 0.22, floor: 0.3 },
  ];
  if (openSouth) layers.splice(2, 0, { r: 2.2, h: 0.12, kind: 2, haze: 0.6, islands: true, floor: 0 });
  if (mask && isles) layers.splice(2, 0, { r: 2.0, h: 0.13, kind: 2, haze: 0.55, islands: true, floor: 0 });
  if (volcano) layers.splice(1, 0, { r: 2.8, h: 0.62, kind: 3, haze: 0.4, cone: true, floor: 0 });
  if (mesa) for (const L of layers) if (L.kind === 1) { L.kind = 4; L.h *= 0.6; L.floor = 0.12; }
  if (QUALITY.low) layers.splice(layers.length - 2, 1);

  const table = new Float32Array(BINS * K * layers.length * 4), cfg = Array.from({ length: 8 }, () => new THREE.Vector4());
  const P = [], UV = [], AL = [], IDX = [], seg = BINS;
  layers.forEach((L, li) => {
    const r = radius * L.r, H = r * L.h * A, asp = (TAU * r) / H;
    const list = [];
    if (L.cone) {
      list.push([volcano[0], 0.95, 1.9, R()], [volcano[0] + 1.1 / asp, 0.5, 1.0, R()], [volcano[0] - 1.0 / asp, 0.42, 0.9, R()]);
    } else if (L.islands && mask) {
      for (let i = 0; i < 9; i++) {
        const u = (i + R() * 0.7) / 9, h = 0.45 + R() * 0.5;
        if (maskAt(mask, u) > 0.2 || R() < 0.35) continue;
        list.push([u, h, h * 2.6, R()], [u + (h * 1.6) / asp, h * 0.55, h * 1.6, R()]);
      }
      list.sort((p, q) => q[1] - p[1]);
    } else if (L.islands) {
      for (const [u, h, w] of [[0.475, 0.95, 2.6], [0.545, 0.8, 2.8], [0.481, 0.5, 2.8], [0.539, 0.42, 2.8], [0.508, 0.45, 2.6]]) list.push([u, h, h * w, R()]);
      if (gap) for (const [u, h, w] of [[-0.03, 0.8, 2.6], [-0.024, 0.45, 2.8], [0.035, 0.6, 2.8]]) list.push([gap[0] + u, h, h * w, R()]);
    } else {
      const mtn = L.kind > 0;
      for (const u of L.heroes || []) { list.push([u, 0.97, 1.45, R()]); list.push([u + 1.0 / asp, 0.7, 1.15, R()]); list.push([u - 0.9 / asp, 0.55, 1.0, R()]); }
      const n = Math.round(asp / (mtn ? 1.6 : 2.6));
      for (let k = 0; k < n; k++) {
        const u = (k + R() * 0.8) / n, a = u * TAU;
        const env = smooth(0.32, 0.68, fbm(Math.cos(a) * 2 + li * 7, Math.sin(a) * 2, 2));
        const h = mtn ? lerp(0.28, 0.8, env * 0.75 + R() * 0.25) : lerp(0.35, 0.85, env * 0.6 + R() * 0.4);
        if (L.kind === 4) { if (R() < 0.5) list.push([u, h, h * (1.6 + R() * 1.8), R()]); continue; }
        list.push([u, h, h * (mtn ? 1.3 + R() * 1.1 : 2.4 + R() * 1.8), R()]);
      }
      list.sort((p, q) => q[1] - p[1]); // tallest stand behind
    }
    const maxH = new Float32Array(BINS);
    // bin peaks; a peak that would overflow any bin is dropped everywhere to avoid seams
    const bins = Array.from({ length: BINS }, () => []);
    for (const p of list) {
      const hit = [];
      for (let b = 0; b < BINS; b++) { let du = (b + 0.5) / BINS - p[0]; du -= Math.round(du); if (Math.abs(du) * asp < p[2] * 1.25 + (asp / BINS) * 0.5) hit.push(b); }
      if (hit.every((b) => bins[b].length < K)) for (const b of hit) bins[b].push(p);
    }
    for (let b = 0; b < BINS; b++) {
      const keep = bins[b];
      keep.forEach((p, k) => { table.set(p, ((li * BINS + b) * K + k) * 4); maxH[b] = Math.max(maxH[b], p[1]); });
    }
    let c0 = 0, c1 = 0;
    if (openSouth && !L.islands) { c0 = world ? Math.acos(clamp((300 + (layers.length - li) * 40 - z) / r, -1, 1)) / TAU : 0.12; c1 = c0 + 0.08; }
    cfg[li].set(L.floor, c0, c1, R());

    const o = P.length / 3, drop = r * 0.3;
    const topAt = (s) => Math.max(maxH[(s + BINS - 1) % BINS], maxH[s % BINS], L.floor * 1.5 + 0.05) + (L.kind > 0 ? 0.08 : 0.3);
    for (let s = 0; s <= seg; s++) {
      const u = s / seg, a = u * TAU, px = Math.sin(a) * r, pz = -Math.cos(a) * r;
      let base = -1;
      if (world && !L.islands) { let g = 0; for (let k = -3; k <= 3; k++) { const aa = a + k * 0.03; g += overworldGround(x + Math.sin(aa) * r, z - Math.cos(aa) * r); } base = (g / 7) * 0.8 - 1; }
      const t = topAt(s);
      P.push(px, base - drop, pz, px, base + H * t, pz);
      UV.push(u, -drop / H, u, t);
      AL.push(li, L.haze, L.kind, asp, li, L.haze, L.kind, asp);
    }
    for (let s = 0; s < seg; s++) {
      if (L.islands && !maxH[s]) continue;
      if (c1 > 0 && Math.abs((s + 0.5) / seg - 0.5) < c0 - 0.04) continue;
      if (L.cone && !maxH[s]) continue;
      if (mask && !L.islands && !L.cone && maskAt(mask, s / seg) + maskAt(mask, (s + 1) / seg) + maskAt(mask, (s - 6) / seg) + maskAt(mask, (s + 7) / seg) <= 0) continue;
      const k = o + s * 2; IDX.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  });
  const tex = new THREE.DataTexture(table, BINS * K, layers.length, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('aL', new THREE.Float32BufferAttribute(AL, 4));
  g.setIndex(IDX);

  let apron = null;
  if (!openSouth && !mask) {
    const ap = [], ak = [], ai = [], S = 192, Rn = 8, B = ARENA.bounds;
    for (let s = 0; s <= S; s++) {
      const a = ((s % S) / S) * TAU, dx = Math.sin(a), dz = -Math.cos(a);
      let rIn = radius * 0.25, hIn = -1;
      if (arena) {
        const tx = Math.abs(dx) > 1e-6 ? (dx > 0 ? B.x0 + B.w : B.x0) / dx : 1e9, tz = Math.abs(dz) > 1e-6 ? (dz > 0 ? B.z0 + B.d : B.z0) / dz : 1e9;
        rIn = Math.min(tx, tz) - 3; hIn = clamp(arenaHeight(dx * rIn, dz * rIn) - 2, 0, 6);
      }
      for (let j = 0; j <= Rn; j++) { const v = j / Rn, rr = lerp(rIn, radius * 1.01, v); ap.push(dx * rr, lerp(hIn, -1, smooth(0, 0.6, v)), dz * rr); ak.push(v); }
      if (s < S) for (let j = 0; j < Rn; j++) { const k = s * (Rn + 1) + j, b = k + Rn + 1; ai.push(k, b, k + 1, b, b + 1, k + 1); }
    }
    apron = new THREE.BufferGeometry(); apron.setAttribute('position', new THREE.Float32BufferAttribute(ap, 3)); apron.setAttribute('aK', new THREE.Float32BufferAttribute(ak, 1)); apron.setIndex(ai);
  }
  return { g, apron, tex, cfg };
}

export function buildHorizon(scene, atmos, opts) {
  const { autumn = 0, snow = 1, apron = true, tint, ...shape } = opts;
  const key = JSON.stringify(shape);
  let b = cache.get(key); if (!b) cache.set(key, (b = build(shape)));
  const uA = { value: autumn };
  const grp = new THREE.Group(); grp.name = 'horizon'; grp.position.set(opts.x, 0, opts.z);
  if (b.apron && apron) { const m = new THREE.Mesh(b.apron, shader({ uniforms: { ...atmos, uAutumn: uA }, vertexShader: APRON_V, fragmentShader: APRON_F, side: THREE.DoubleSide })); m.name = 'horizon-ground'; grp.add(m); }
  // Blended far to near inside the opaque pass after the sky, so water and effects draw over it.
  const own = shape.mask || tint ? masked(shape.mask, tint) : null;
  const m = new THREE.Mesh(b.g, shader({
    uniforms: { ...atmos, tP: { value: b.tex }, uCfg: { value: b.cfg }, uSnow: { value: snow }, uAutumn: uA, uGap: { value: new THREE.Vector3(...(opts.gap || [0, 0, 0])) }, ...own?.uniforms }, vertexShader: VERT, fragmentShader: own ? own.frag : FRAG,
    side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  }));
  m.name = 'horizon-layers'; m.renderOrder = 950; m.frustumCulled = false;
  grp.add(m); scene.add(grp);
  return grp;
}

// Variant of the horizon shader with a land mask, a tint, volcano cones and mesas.
let MASKED;
function masked(mask, tint) {
  const n = mask ? mask.length : 1, data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) data[i * 4] = Math.round(clamp(mask ? mask[i] : 1, 0, 1) * 255);
  const t = new THREE.DataTexture(data, n, 1); t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  if (!MASKED) {
    const sw = (s, a, b) => { if (!s.includes(a)) throw new Error('horizon: ' + a); return s.replace(a, b); };
    let f = sw(FRAG, 'uniform vec4 uCfg[8];', 'uniform vec4 uCfg[8]; uniform sampler2D tMask; uniform vec3 uHTint;');
    f = sw(f, 'float hillProf(float t){', `float coneProf(float t){ if (t >= 1.) return -1.; float k = 1.-max(t,.13); return pow(k/.87, 1.7) - (1.-smoothstep(0.,.13,t))*.04; }
float mesaProf(float t, float seed){ if (t >= 1.) return -1.; float e = .45+.25*fract(seed*5.1); return t < e ? 1.-.04*t : mix(.25*(1.-t)/(1.-e), 1., 1.-smoothstep(e, e+.14, t)); }
float hillProf(float t){`);
    f = sw(f, 'if (land <= .001) discard;', `if (kind < 1.5 || kind > 3.5) { float mk = textureLod(tMask, vec2(x, .5), 0.).r; land *= smoothstep(.1, .9, mk + (nz(vec2(x*6.,cfg.w))-.5)*.4*mk*(1.-mk)*4.); }
  if (land <= .001) discard;`);
    f = sw(f, 'if (kind > 1.5 && pr >= 0.) pr = mix(pr, hillProf(t), .65);', 'if (kind > 3.5) pr = mesaProf(t, p.w); else if (kind > 2.5) pr = coneProf(t); else if (kind > 1.5 && pr >= 0.) pr = mix(pr, hillProf(t), .65);');
    f = sw(f, 'if (kind > 1.5) c = mix(wood, rock, rk*.6);', `if (kind > 3.5) c = mix(vec3(.30,.16,.14), vec3(.85,.52,.30), lit)*(.9+.15*step(.5,fract(y*9.+tex*.4)));
    else if (kind > 2.5) { c = mix(vec3(.10,.08,.12), vec3(.36,.27,.28), lit); c = mix(c, wood*.7, (1.-smoothstep(.1,.3,y+(tex-.5)*.2))*.7); c += vec3(1.4,.4,.08)*(1.-smoothstep(.0,.12,abs(odx)/max(P.y,.1)))*smoothstep(.7,.93,y)*step(.9,P.y); }
    else if (kind > 1.5) c = mix(wood, rock, rk*.6);`);
    f = sw(f, 'if (uSkyK.y > 0.) c *= mix(', 'if (kind < 2.5) c *= uHTint;\n  if (uSkyK.y > 0.) c *= mix(');
    MASKED = f;
  }
  return { frag: MASKED, uniforms: { tMask: { value: t }, uHTint: { value: new THREE.Vector3(...(tint || [1, 1, 1])) } } };
}
