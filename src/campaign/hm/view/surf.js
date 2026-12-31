import * as THREE from 'three';
import { clamp, lerp, damp, rand } from '../../../core.js';
import { sfx } from '../../../audio.js';
import { shader, toon, QUALITY } from '../../../hd/shared.js';
import { Kit, CFX, TAU, mul, mix, build, solid, boulder, crystals, limb, seg, count } from '../../build/traversal/kit.js';
import { fxOf, quiet, splash, PREMULT } from '../../build/traversal/fx.js';
import { seaOf } from '../../build/traversal/mount.js';
import { FAR, viewer, headless, seedOf, fxMesh } from './common.js';

// Currents, whirlpools, reefs, buoys and calm pockets on the water.

const LANE = 0, WHIRL = 1, ROCK = 2, CALM = 3, BUOY = 4;

// The open sea's swell (see hd/water/surface-glsl.js), weighted per vertex.
const SWELL = /* glsl */`
uniform float uSeaT;
void hmWave(vec2 p, vec2 dir, float len, float amp, float steep, inout vec3 d){
  float k = 6.2832/len, c = sqrt(9.8/k)*.8, f = k*(dot(dir,p)-c*uSeaT);
  d.xz += dir*(steep/(k*4.)*cos(f)); d.y += amp*sin(f);
}
vec3 hmSwell(vec2 p, float m){
  vec3 d = vec3(0.);
  m *= 1.-smoothstep(60.,130.,length(p-cameraPosition.xz));
  if (m < .002) return d;
  hmWave(p, vec2(-.287,-.958), 23., .26, .6, d);
  hmWave(p, vec2(.371,-.929), 14.3, .15, .55, d);
  hmWave(p, vec2(-.707,-.707), 9.1, .08, .5, d);
  hmWave(p, vec2(.6,-.8), 37., .16, .35, d);
  return d*m;
}`;

const VERT = /* glsl */`${SWELL}
attribute vec4 aK; attribute float aM;
varying vec2 vU; varying vec4 vK; varying vec3 vW;
void main(){
  vU = uv; vK = aK;
  vec3 w = (modelMatrix*vec4(position,1.)).xyz;
  w += hmSwell(w.xz, aM); w.y += .07;
  vW = w; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
}`;

const FRAG = /* glsl */`
varying vec2 vU; varying vec4 vK; varying vec3 vW;
uniform float uK, uFlow, uIn, uLite;
vec4 acc;
void over(vec3 c, float a){ a = clamp(a,0.,1.); acc = vec4(c*a + acc.rgb*(1.-a), a + acc.a*(1.-a)); }
float band(float d, float w){ float e = max(fwidth(d), .01)*.9; return 1.-smoothstep(w-e, w+e, abs(d)); }

void main(){
  acc = vec4(0.);
  vec3 L = mix(clamp(uAmbSky*1.1 + uSunCol*.8, vec3(.6), vec3(1.25)), vec3(.78,.9,1.), uIn);
  vec3 foam = vec3(.95,.99,1.)*L;
  vec3 deep = mix(vec3(.02,.16,.42), vec3(.02,.07,.2), uIn)*mix(L, vec3(1.), .3);
  vec3 aqua = mix(vec3(.35,.9,1.), vec3(.3,.8,1.), uIn)*L;
  float kind = vK.x, R = vK.y;

  if (kind < .5) {
    // ---- current ----
    float sp = vK.z, len = vK.w, x = vU.x, s = vU.y, ax = abs(x)/R;
    float fast = smoothstep(2., 13., sp);
    float run = s - uFlow*sp;
    float ends = smoothstep(0., min(3., len*.25), s)*smoothstep(len, len-min(4., len*.3), s);
    float n = texture2D(uNoise, vec2(x*.11, run*.035)).r;
    float edge = 1.-smoothstep(.72, 1., ax + (n-.5)*.3);
    // a darker, richer body of moving water
    over(mix(deep, aqua*.6, .25 + n*.3), edge*ends*(.22+.2*fast));
    // long streaks
    float st = texture2D(uNoise, vec2(x*.42, run*(.05-.025*fast))).g;
    float st2 = uLite > .5 ? .5 : texture2D(uNoise, vec2(x*.9+.3, (s-uFlow*sp*1.25)*.07)).a;
    float streak = smoothstep(.74, .79, st*.75 + st2*.35 + fast*.03);
    over(mix(aqua, foam, .6), streak*edge*ends*(.25+.25*fast));
    // foaming banks
    float bn = texture2D(uNoise, vec2(sign(x)*.37, run*.09)).r;
    float bank = band((ax - .86 - (bn-.5)*.18)*R, .05+.07*fast) * smoothstep(.4, .55, bn);
    over(foam, bank*ends*.55);
    // chevrons
    float cols = max(1., floor(R*2./4.2 + .5));
    float cw = R*2./cols;
    float ci = floor((x+R)/cw);
    float cx = (x+R) - (ci+.5)*cw;
    float gap = mix(3.8, 5.2, fast) * clamp(cw/4., .7, 1.3);
    float half_ = min(cw*.3, 1.4);
    float q = (run + abs(cx)*.75 + mod(ci,2.)*gap*.5)/gap;
    float d = (fract(q)-.5)*gap;
    float inside = 1.-smoothstep(half_-.12, half_, abs(cx));
    float th = mix(.11, .18, fast)*clamp(cw/3.5,.75,1.2)*(1.-.45*abs(cx)/half_);
    float chev = band(d, th)*inside;
    float tail = band(d + th*3.4, th*.45)*inside*.6;
    float halo = (1.-smoothstep(th, th*2.6, abs(d)))*inside;
    over(deep, halo*ends*.3);
    over(mix(aqua, foam, .75), max(chev, tail)*ends*(.6+.25*fast));
    acc *= uK;
  } else {
    vec2 p = vU; float r = length(p), an = atan(p.y, p.x), seed = vK.z;
    if (kind < 1.5) {
      // ---- whirlpool ----
      float t = uFlow;
      float lr = log(max(r, .03));
      float n = texture2D(uNoise, p*.7 + seed + vec2(t*.03, -t*.02)).r;
      float body = 1.-smoothstep(.7, 1., r + (n-.5)*.15);
      over(mix(deep*.25, deep*1.1 + aqua*.12, smoothstep(.05, .85, r)), body*(.55+.4*(1.-smoothstep(.1,.7,r))));
      float arms = R > 4. ? 5. : 4.;
      float ph = an*arms/6.2832 + lr*2.3 + t*.55 + (n-.5)*.25;
      float f = fract(ph);
      float arm = smoothstep(.0,.08,f)*(1.-smoothstep(.18,.42,f));
      float fine = fract(ph*2. + .3 + t*.2);
      float arm2 = smoothstep(0.,.06,fine)*(1.-smoothstep(.1,.25,fine));
      float brk = smoothstep(.3,.5, texture2D(uNoise, vec2(an*.6366 + t*.12, lr*.8)).g);
      float reach = smoothstep(.06,.2,r)*(1.-smoothstep(.75,1.,r));
      over(aqua, arm*reach*.45);
      over(foam, (arm*.75 + arm2*.4*(1.-uLite))*reach*(.45+.55*brk));
      float rim = band(r-.84+(n-.5)*.12, .025)*smoothstep(.35,.6,texture2D(uNoise, vec2(an*.95 - t*.08, seed)).r);
      over(foam, rim*.6);
      over(vec3(.0,.02,.08), (1.-smoothstep(.04,.16,r))*.9);
      over(foam, band(r-.15, .018)*.7);
      acc *= uK;
    } else if (kind < 2.5 || kind > 3.5) {
      // ---- foam around rocks and buoys ---- (r = 1 at the outer edge, vK.w = inner radius share)
      float inner = vK.w, k = (r-inner)/(1.-inner);
      float n = texture2D(uNoise, p*1.1 + seed*7. + uTime*.03).r;
      float n2 = texture2D(uNoise, p*2.3 + seed*3. - uTime*.05).b;
      float lace = smoothstep(.2,.5,(1.-n2)*.8 + n*.4);
      float collar = 1.-smoothstep(.05, .4, k + (n-.5)*.5);
      float ph = fract(uTime*.28 + seed);
      float wave = band(k - (.25+ph*.7) + (n-.5)*.2, .05)*(1.-ph)*smoothstep(0.,.15,ph);
      float ph2 = fract(uTime*.28 + seed + .5);
      wave += band(k - (.25+ph2*.7) + (n-.5)*.2, .04)*(1.-ph2)*smoothstep(0.,.15,ph2);
      over(aqua, (1.-smoothstep(-.2,.8,k))*.18);
      over(foam, (collar*(.55+.45*lace)*.85 + wave*.5*lace)*(1.-smoothstep(.85,1.,r)));
    } else {
      // ---- calm pocket ----
      float n = texture2D(uNoise, p*.8 + seed).r;
      float body = 1.-smoothstep(.55, 1., r + (n-.5)*.2);
      vec3 calm = vec3(.55,1.,.9)*L;
      over(calm, body*.22);
      float ph = fract(uTime*.16 + seed);
      over(calm, band(r - ph*.9, .018)*(1.-ph)*smoothstep(0.,.2,ph)*.4);
      float ph2 = fract(uTime*.16 + seed + .5);
      over(calm, band(r - ph2*.9, .014)*(1.-ph2)*smoothstep(0.,.2,ph2)*.3);
      float dash = smoothstep(.35,.5,fract(an*12./6.2832 + uTime*.03))*(1.-smoothstep(.8,.95,fract(an*12./6.2832 + uTime*.03)));
      over(calm, band(r-.9, .02)*dash*.55);
      vec2 g = p*R*.9; vec2 cell = floor(g); float h = hdHash(cell+seed);
      vec2 o = fract(g)-.5-(vec2(h, fract(h*7.1))-.5)*.5;
      float tw = pow(max(0., sin(uTime*1.7 + h*40.)), 6.)*step(.6,h);
      float star = max(0., 1.-(sqrt(abs(o.x))+sqrt(abs(o.y)))*1.9);
      over(vec3(1.4)*L, smoothstep(0.,.3,star)*tw*body*.8);
    }
  }
  if (acc.a < .004) discard;
  float dist = length(vW-cameraPosition);
  acc *= 1.-smoothstep(90., 125., dist);
  vec3 c = acc.rgb/max(acc.a, 1e-3);
  c = hdDim(hdFog(c, vW));
  gl_FragColor = vec4(c*acc.a, acc.a);
}`;

/** Collects every water decal into one geometry. */
class Decals {
  constructor(y, sea) { this.y = y; this.sea = sea; this.p = []; this.uv = []; this.k = []; this.m = []; this.i = []; this.n = 0; }
  v(x, z, u, w, K) {
    this.p.push(x, this.y, z); this.uv.push(u, w); this.k.push(K[0], K[1], K[2], K[3]);
    this.m.push(this.sea ? this.sea.mask(x, z) : 0);
    return this.n++;
  }
  grid(nu, nv, fn, K) {
    const b = this.n;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [x, z, u, w] = fn(i / nu, j / nv); this.v(x, z, u, w, K); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i; this.i.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); }
  }
  disc(x, z, r, K) {
    const n = this.sea ? clamp(Math.ceil((r * 2) / 2.2), 1, 8) : 1;
    this.grid(n, n, (u, v) => [x + (u * 2 - 1) * r, z + (v * 2 - 1) * r, u * 2 - 1, v * 2 - 1], K);
  }
  lane(pts, w, speed) {
    const P = [];
    for (const [x, z] of pts) if (!P.length || Math.hypot(P[P.length - 1].x - x, P[P.length - 1].z - z) > 0.05) P.push(new THREE.Vector3(x, 0, z));
    if (P.length < 2) return null;
    const C = new THREE.CatmullRomCurve3(P, false, 'centripetal'), len = C.getLength();
    const nv = clamp(Math.ceil(len / (this.sea ? 1.6 : 1.2)), 2, 400), nu = this.sea ? clamp(Math.ceil(w), 2, 10) : 2;
    const S = C.getSpacedPoints(nv);
    const T = S.map((_, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(nv, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / l, (b.z - a.z) / l]; });
    this.grid(nu, nv, (u, v) => {
      const i = Math.round(v * nv), o = (u * 2 - 1) * w, [tx, tz] = T[i];
      return [S[i].x + tz * o, S[i].z - tx * o, o, v * len];
    }, [LANE, w, speed, len]);
    return { S, T, w, speed, len };
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aK', new THREE.Float32BufferAttribute(this.k, 4));
    g.setAttribute('aM', new THREE.Float32BufferAttribute(this.m, 1));
    g.setIndex(this.i); g.computeBoundingSphere(); g.boundingSphere.radius += 1;
    return g;
  }
}

// ---------- rocks ----------
function stoneOf(A, indoor) {
  const D = A.camp || {}, k = `${A.id} ${D.biome} ${D.theme} ${D.style}`;
  if (/ice|seafoam/.test(k)) return { col: 0x9cbcd8, moss: 0xf0f8ff, m: 0.8, gem: 0x7ad0ff };
  if (/volcan|cinnabar/.test(k)) return { col: 0x6e6264, moss: 0x4a3e40, m: 0.3 };
  if (indoor) return { col: 0x8e8aa0, moss: 0x5a7a78, m: 0.25, gem: /cerulean/.test(k) ? 0x9a70ff : null };
  return { col: 0x9a948a, moss: 0x6a9a48, m: 0.45, reef: true };
}

function rock(K, x, y, z, r, S) {
  const h = clamp(r * K.rnd(0.75, 1.15), 0.6, 3.2), o = { moss: S.m, mossCol: S.moss };
  // a broad skirt that fills the collider, and a crown above it
  boulder(K, x, y - 0.25, z, r * 1.02, 0.75 + r * 0.2, r * 0.98, mul(S.col, 0.72), { round: true });
  boulder(K, x + r * 0.08, y + h * 0.35, z - r * 0.05, r * 0.72, h * 0.75, r * 0.68, S.col, { ...o, rz: K.rnd(-0.15, 0.15) });
  const n = clamp(Math.round(r * 2.2), 2, count(6, 3)), a0 = K.R() * TAU;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU + K.rnd(-0.3, 0.3), d = r * K.rnd(0.5, 0.62), s = r * K.rnd(0.3, 0.42);
    boulder(K, x + Math.cos(a) * d, y + s * 0.3, z + Math.sin(a) * d, s, s * K.rnd(0.8, 1.3), s, i % 2 ? mul(S.col, 0.88) : S.col, { ...o, moss: S.m * 0.5 });
  }
  if (r > 1.6) {
    K.push(x - r * 0.25, y + h * 0.4, z + r * 0.15, K.R() * TAU, 0.12, -0.15); K.mat(mul(S.col, 0.95), 'stone');
    const t = h * 0.9, w = r * 0.3;
    K.lathe(0, 0, 0, [[w, -0.4, 0.8], [w * 0.75, t * 0.5], [w * 0.35, t * 0.88], [0, t, 1.1]], 6, { crease: 0.99 }); K.pop();
  }
  if (S.reef && r > 0.8 && !QUALITY.low) {
    // a little coral clinging to the skirt
    const cols = [0xff7a8a, 0xffa850, 0xc080f0];
    for (let i = 0; i < 2; i++) {
      const a = a0 + 1 + i * 2.6, cx = x + Math.cos(a) * r * 0.78, cz = z + Math.sin(a) * r * 0.78;
      K.mat(K.pick(cols), 'plain');
      for (let j = 0; j < 4; j++) { const b = j * 1.7; limb(K, [[cx, y + 0.2, cz], [cx + Math.cos(b) * 0.1, y + 0.45, cz + Math.sin(b) * 0.1], [cx + Math.cos(b) * 0.25, y + 0.6 + j * 0.06, cz + Math.sin(b) * 0.25]], 0.07, 0.035, { n: 3, seg: 5 }); }
    }
  }
  if (S.gem && r > 1.2 && K.R() < 0.6) crystals(K, x + r * 0.45, y + 0.4, z + r * 0.3, clamp(r * 0.35, 0.5, 1.1), S.gem, mix(S.gem, 0xffffff, 0.3));
}

// ---------- buoys ----------
function buoy(K, x, y, z, col, indoor) {
  const s = seg(12, 8);
  K.mat(0x3a4250, 'plain'); K.lathe(x, y, z, [[0.2, -0.4], [0.42, -0.05], [0.44, 0.08]], s);
  K.mat(col, 'plain', CFX.enamel); K.lathe(x, y, z, [[0.44, 0.08], [0.4, 0.3], [0.3, 0.42]], s);
  K.mat(0xf6f2e8, 'plain', CFX.enamel); K.lathe(x, y, z, [[0.3, 0.42], [0.25, 0.62]], s, { crease: 0 });
  K.mat(col, 'plain', CFX.enamel); K.lathe(x, y, z, [[0.25, 0.62], [0.16, 0.98], [0.08, 1.02], [0, 1.02]], s);
  K.mat(0x3a4250, 'plain', CFX.gloss); K.cyl(x, y + 1.0, z, 0.04, 0.035, 0.4, 6);
  K.mat(indoor ? 0x80ffd0 : 0xffd060, 'plain', CFX.pulse); K.phase = K.R(); K.ball(x, y + 1.48, z, 0.13, 0.13, 0.13, 8, 6, { ao: 0 });
  K.mat(0x3a4250, 'plain'); K.cyl(x, y + 1.58, z, 0.12, 0.02, 0.12, 8);
}

function buoyMat(u) {
  return toon({ vertexColors: true, key: 'hm-buoy', soft: 0.14, rim: 0.2, spec: 0.25, gloss: 30, amb: 1.15, uniforms: u,
    vhead: `${SWELL} attribute vec4 aB; varying float vGlow;`,
    vert: `vGlow = aB.w > 1.5 ? 1. : 0.;
      float m = mod(aB.w, 2.)*.99; float ph = aB.x*.7 + aB.z*.4;
      vec3 o = transformed - aB.xyz;
      float tx = sin(uTime*1.7+ph)*.09, tz = cos(uTime*1.3+ph*1.3)*.08;
      o.xz += vec2(tx, tz)*o.y;
      transformed = aB.xyz + o + hmSwell(aB.xz, m);
      transformed.y += sin(uTime*2.+ph)*.06;`,
    fhead: 'varying float vGlow; uniform float uIn;',
    outc: `outgoingLight = max(outgoingLight, diffuseColor.rgb*mix(.0,.42,uIn));
      if (vGlow > .5) outgoingLight = diffuseColor.rgb*(1.6+.8*sin(uTime*3.+vHdW.x));` });
}

// ---------- hit burst ----------
function burstMesh() {
  const g = new THREE.CylinderGeometry(1, 0.7, 1, seg(28, 16), 1, true).translate(0, 0.5, 0);
  const mat = shader({ ...PREMULT, uniforms: { uT: { value: 1 } },
    vertexShader: `uniform float uT; varying vec2 vU; varying vec3 vW;
      void main(){ vU = uv; float e = 1.-(1.-uT)*(1.-uT);
        float h = sin(min(1., uT*1.15)*3.1416)*1.7;
        vec3 p = position; p.xz *= 1. + e*1.1 + uv.y*e*.8; p.y = uv.y*h;
        vec4 w = modelMatrix*vec4(p,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uT; varying vec2 vU; varying vec3 vW;
      void main(){ float n = texture2D(uNoise, vec2(vU.x*3., vU.y*.3 - uT*.6)).r;
        float spikes = .55 + .45*abs(sin(vU.x*6.2832*7. + n*3.));
        float top = spikes*(.7+.6*n);
        float a = (1.-smoothstep(top-.08, top, vU.y))*smoothstep(0.,.15,vU.y);
        a *= smoothstep(uT*.9-.1, uT*.9+.05, n + (1.-vU.y)*.4);
        a *= (1.-smoothstep(.6,1.,uT))*.85;
        vec3 c = mix(vec3(.45,.8,1.), vec3(1.15), smoothstep(.1,.6,vU.y));
        gl_FragColor = vec4(hdFog(c, vW)*a, a); }` });
  const m = fxMesh(g, mat, 'hm-splash', 5); m.frustumCulled = false; m.visible = false;
  return m;
}

/**
 * flow = { id, y, indoor, lanes: [{ pts, w, speed }], whirls: [{ at, r }], rocks: [[x, z, r]],
 *          buoys: [[x, z]], calm: [[x, z, r]] }
 */
export function buildCurrents(A, flow = {}) {
  const obj = new THREE.Group(); obj.name = 'hm-currents' + (flow.id ? '-' + flow.id : '');
  A.scene.add(obj);
  if (headless()) return { obj, set() {}, hit() {} };

  const indoor = flow.indoor ?? !!A.indoor;
  const y = flow.y ?? A.field?.waterY ?? (indoor ? -0.2 : -0.9);
  const sea = indoor ? null : seaOf(A.water || A.slice?.water);
  const seed = seedOf(flow.id);
  const D = new Decals(y, sea);
  const spots = []; // [x, z, r] for culling
  const swell = (x, z) => (sea ? sea.height(x, z) : 0);

  (flow.calm || []).forEach(([x, z, r], i) => { D.disc(x, z, r, [CALM, r, (i * 0.37) % 1, 0]); spots.push([x, z, r]); });
  const lanes = [];
  for (const L of flow.lanes || []) {
    const l = D.lane(L.pts || [], Math.max(0.5, L.w ?? 3), clamp(Math.abs(L.speed ?? 5), 0.5, 20));
    if (!l) continue;
    lanes.push(l);
    for (let i = 0; i < l.S.length; i += 8) spots.push([l.S[i].x, l.S[i].z, l.w]);
    const e = l.S[l.S.length - 1]; spots.push([e.x, e.z, l.w]);
  }
  const whirls = (flow.whirls || []).map((W, i) => {
    const [x, z] = W.at, r = W.r ?? 4;
    D.disc(x, z, r * 1.1, [WHIRL, r, (i * 0.61) % 1, 0]); spots.push([x, z, r]);
    return { x, z, r };
  });

  const rocks = flow.rocks || [];
  if (rocks.length) {
    const S = stoneOf(A, indoor);
    const m = build((K) => {
      rocks.forEach(([x, z, r = 1.5], i) => {
        rock(K, x, y, z, r, S);
        const out = r + clamp(r * 0.8, 1, 2.4);
        D.disc(x, z, out, [ROCK, r, (i * 0.618) % 1, (r * 0.85) / out]); spots.push([x, z, r]);
      });
    }, seed, { cast: !indoor && !QUALITY.low });
    m.name = 'hm-rocks'; obj.add(m);
  }

  const U = { uK: { value: 1 }, uFlow: { value: 0 }, uIn: { value: indoor ? 1 : 0 }, uLite: { value: QUALITY.k < 0.6 ? 1 : 0 }, uSeaT: sea ? sea.u.uT : { value: 0 } };

  const buoys = flow.buoys || [];
  if (buoys.length) {
    const K = new Kit(seed + 3), B = [];
    buoys.forEach(([x, z], i) => {
      const n0 = K.n, m = sea ? sea.mask(x, z) : 0;
      buoy(K, x, y, z, indoor ? 0x2aa88a : i % 2 ? 0xf0a020 : 0xe8483a, indoor);
      for (let v = n0; v < K.n; v++) B.push(x, y, z, m + (K.S[v * 4 + 2] === CFX.pulse ? 2 : 0));
      D.disc(x, z, 1.3, [BUOY, 0.45, (i * 0.43) % 1, 0.3]); spots.push([x, z, 1]);
    });
    const g = K.geometry(); K.release();
    g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); g.boundingSphere.radius += 1;
    const m = solid(g, { cast: false, mat: buoyMat(U) }); m.name = 'hm-buoys'; obj.add(m);
  }

  if (D.n) obj.add(fxMesh(D.geometry(), shader({ ...PREMULT, uniforms: U, vertexShader: VERT, fragmentShader: FRAG }), 'hm-flow', 4));

  let want = 1, emit = 0, burst = null, bt = 1, lastHit = -1, now = 0;

  const spray = (fx, V) => {
    if (lanes.length) {
      const l = lanes[(Math.random() * lanes.length) | 0], i = (Math.random() * l.S.length) | 0, p = l.S[i];
      if (l.speed > 4 && Math.hypot(p.x - V.x, p.z - V.z) < 35) {
        const [tx, tz] = l.T[i], o = rand(-0.8, 0.8) * l.w, x = p.x + tz * o, z = p.z - tx * o, v = l.speed * 0.9;
        fx.spawn('dust', x, y + swell(x, z) + 0.12, z, { vx: tx * v, vy: rand(0.8, 1.8), vz: tz * v, g: 7, c: 0xeaf8ff, I: 1.1, s: rand(0.06, 0.13), s1: 0.04, a: 0.8 * U.uK.value, life: rand(0.35, 0.55), fin: 0.1, fout: 0.4 });
      }
    }
    for (const W of whirls) {
      if (Math.hypot(W.x - V.x, W.z - V.z) > 35 + W.r || Math.random() > 0.5) continue;
      const a = rand(TAU), r = W.r * rand(0.4, 0.8), c = Math.cos(a), s = Math.sin(a), v = 2 + W.r * 0.5;
      fx.spawn('dust', W.x + c * r, y + swell(W.x, W.z) + 0.15, W.z + s * r, { vx: s * v - c * v * 0.4, vy: 0.3, vz: -c * v - s * v * 0.4, drag: 1, c: 0xeaf8ff, I: 1.1, s: 0.12, s1: 0.3, a: 0.45 * U.uK.value, life: 0.7, fin: 0.2, fout: 0.5 });
    }
  };

  A.updaters.push((dt, t, cam) => {
    now += dt;
    if (burst && bt < 1) { bt = Math.min(1, bt + dt / 0.75); burst.material.uniforms.uT.value = bt; burst.visible = bt < 1; }
    const V = viewer(A, cam);
    let near = !V;
    if (V) for (const s of spots) if (Math.abs(s[0] - V.x) - s[2] < FAR && Math.abs(s[1] - V.z) - s[2] < FAR && Math.hypot(s[0] - V.x, s[1] - V.z) - s[2] < FAR) { near = true; break; }
    obj.visible = near;
    if (!near) { U.uK.value = want; return; }
    U.uK.value = Math.abs(want - U.uK.value) < 0.002 ? want : damp(U.uK.value, want, 6, dt);
    U.uFlow.value += dt * lerp(0.25, 1, U.uK.value);
    if (V && U.uK.value > 0.2 && (lanes.length || whirls.length) && (emit -= dt) <= 0) {
      emit = 0.07 / clamp(QUALITY.k, 0.4, 1.4);
      const fx = fxOf(A); if (fx) spray(fx, V);
    }
  });

  return {
    obj,
    set(k) {
      want = clamp(+k || 0, 0, 1);
      if (quiet()) U.uK.value = want;
    },
    hit(x, z) {
      if (quiet()) return;
      const h = y + swell(x, z), fx = fxOf(A);
      splash(fx, x, h, z, 1.5, 1.0);
      for (let i = 0, n = count(14, 6); i < n; i++) {
        const a = rand(TAU), v = rand(0.5, 2);
        fx.spawn('dust', x + Math.cos(a) * 0.5, h + 0.2, z + Math.sin(a) * 0.5, { vx: Math.cos(a) * v, vy: rand(5, 8), vz: Math.sin(a) * v, g: 14, drag: 0.3, c: i % 2 ? 0xffffff : 0xa8e0ff, I: 1.15, s: rand(0.1, 0.2), s1: 0.06, a: 0.95, life: rand(0.6, 0.9), fin: 0, fout: 0.3 });
      }
      if (!burst) obj.add((burst = burstMesh()));
      burst.position.set(x, h, z); bt = 0; burst.material.uniforms.uT.value = 0; burst.visible = true;
      A.water?.ripple?.(x, z, 2.2);
      if (now - lastHit > 0.25) { lastHit = now; sfx('water'); }
    },
  };
}
