import * as THREE from 'three';
import { clamp } from '../../../core.js';
import { shader, QUALITY } from '../../../hd/shared.js';
import { PREMULT } from '../../build/traversal/fx.js';
import { seaOf } from '../../build/traversal/mount.js';
import { FAR, viewer, headless, fxMesh } from './common.js';

// Soft currents and other marks drawn on the water's surface.

export const LANE = 0, FOAM = 1, GLOW = 2, GATE = 3;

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
uniform float uFlow, uIn, uLite;
vec4 acc;
void over(vec3 c, float a){ a = clamp(a,0.,1.); acc = vec4(c*a + acc.rgb*(1.-a), a + acc.a*(1.-a)); }
float band(float d, float w){ float e = max(fwidth(d), .01)*.9; return 1.-smoothstep(w-e, w+e, abs(d)); }

void main(){
  acc = vec4(0.);
  vec3 L = mix(clamp(uAmbSky*1.1 + uSunCol*.8, vec3(.6), vec3(1.25)), vec3(.78,.9,1.), uIn);
  vec3 foam = vec3(.95,.99,1.)*L;
  vec3 aqua = vec3(.45,.92,1.)*L;
  float kind = vK.x, R = vK.y;

  if (kind < .5) {
    // ---- a gentle current: long soft streaks and a few faint ripples ----
    float sp = vK.z, len = vK.w, x = vU.x, s = vU.y, ax = abs(x)/R;
    float run = s - uFlow*sp;
    float ends = smoothstep(0., min(8., len*.3), s)*smoothstep(len, len-min(8., len*.3), s);
    float n = texture2D(uNoise, vec2(x*.09, run*.03)).r;
    float edge = 1.-smoothstep(.25, 1., ax + (n-.5)*.35);
    over(aqua, edge*ends*(.07+.08*n));
    float st = texture2D(uNoise, vec2(x*.38, run*.045)).g;
    float st2 = uLite > .5 ? .5 : texture2D(uNoise, vec2(x*.8+.3, (s-uFlow*sp*1.3)*.06)).a;
    over(mix(aqua, foam, .6), smoothstep(.74, .82, st*.75 + st2*.35)*edge*ends*.32);
    float gap = 7., half_ = min(R*.4, 1.8);
    float q = (run + x*x*.16)/gap;
    float d = (fract(q)-.5)*gap;
    float inside = 1.-smoothstep(half_*.4, half_, abs(x));
    over(foam, band(d, .09)*inside*ends*.3);
  } else {
    vec2 p = vU; float r = length(p), an = atan(p.y, p.x), seed = vK.z;
    if (kind < 1.5) {
      // ---- foam around something afloat ---- (r = 1 at the outer edge, vK.w = inner radius share)
      float inner = vK.w, k = (r-inner)/(1.-inner);
      float n = texture2D(uNoise, p*1.1 + seed*7. + uTime*.03).r;
      float n2 = texture2D(uNoise, p*2.3 + seed*3. - uTime*.05).b;
      float lace = smoothstep(.2,.5,(1.-n2)*.8 + n*.4);
      float collar = 1.-smoothstep(.05, .4, k + (n-.5)*.5);
      float ph = fract(uTime*.28 + seed);
      float wave = band(k - (.25+ph*.7) + (n-.5)*.2, .05)*(1.-ph)*smoothstep(0.,.15,ph);
      float ph2 = fract(uTime*.28 + seed + .5);
      wave += band(k - (.25+ph2*.7) + (n-.5)*.2, .04)*(1.-ph2)*smoothstep(0.,.15,ph2);
      over(aqua, (1.-smoothstep(-.2,.8,k))*.16);
      over(foam, (collar*(.55+.45*lace)*.75 + wave*.45*lace)*(1.-smoothstep(.85,1.,r)));
    } else {
      // ---- a shimmering patch (vK.w picks the tint) or the lit floor of a race gate ----
      bool gate = kind > 2.5;
      vec3 tint = gate ? vec3(1.6,1.05,.25) : vK.w > .5 ? vec3(.5,1.6,1.4) : vec3(1.7,1.35,.6);
      float n = texture2D(uNoise, p*.8 + seed).r;
      float body = 1.-smoothstep(.3, 1., r + (n-.5)*.2);
      over(tint, body*(gate ? .25 : .08));
      for (int i = 0; i < 2; i++) {
        float ph = fract(uTime*(gate ? .7 : .35) + seed + float(i)*.5);
        over(gate ? tint : mix(foam, tint, .5), band(r - ph*.95, gate ? .035 : .02)*(1.-ph)*smoothstep(0.,.2,ph)*(gate ? .7 : .5));
      }
      if (gate) {
        float dash = step(.4, fract(an*16./6.2832 + uTime*.4));
        over(tint, band(r-.92, .04)*dash*.9);
      } else {
        vec2 g = p*R*1.1; vec2 cell = floor(g); float h = hdHash(cell+seed);
        vec2 o = fract(g)-.5-(vec2(h, fract(h*7.1))-.5)*.5;
        float tw = pow(max(0., sin(uTime*2.2 + h*40.)), 4.)*step(.45,h);
        float star = max(0., 1.-(sqrt(abs(o.x))+sqrt(abs(o.y)))*1.7);
        over(tint*1.3, smoothstep(0.,.3,star)*tw*body);
      }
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

/** The swell under an area's water, or null. */
export const swellOf = (A) => (A.indoor ? null : seaOf(A.water || A.slice?.water));

/** Collects marks on the water of area A. `mesh()` turns them into one draw call. */
export function decals(A, y) {
  const sea = swellOf(A), D = new Decals(y, sea);
  D.mesh = (name = 'hm-flow') => {
    if (!D.n) return null;
    const U = { uFlow: { value: 0 }, uIn: { value: A.indoor ? 1 : 0 }, uLite: { value: QUALITY.k < 0.6 ? 1 : 0 }, uSeaT: sea ? sea.u.uT : { value: 0 } };
    return fxMesh(D.geometry(), shader({ ...PREMULT, uniforms: U, vertexShader: VERT, fragmentShader: FRAG }), name, 4);
  };
  return D;
}

/** flow = { id, y, lanes: [{ pts, w, speed }] } */
export function buildCurrents(A, flow = {}) {
  const obj = new THREE.Group(); obj.name = 'hm-currents' + (flow.id ? '-' + flow.id : '');
  A.scene.add(obj);
  if (headless()) return { obj };
  const D = decals(A, flow.y ?? A.field?.waterY ?? -0.9), spots = [];
  for (const L of flow.lanes || []) {
    // even a current that only decorates is drawn moving
    const l = D.lane(L.pts, Math.max(0.5, L.w), Math.max(1.8, L.speed * 1.6));
    if (!l) continue;
    for (let i = 0; i < l.S.length; i += 8) spots.push([l.S[i].x, l.S[i].z, l.w]);
    const e = l.S[l.S.length - 1]; spots.push([e.x, e.z, l.w]);
  }
  const m = D.mesh(); if (!m) return { obj };
  obj.add(m);
  A.updaters.push((dt, t, cam) => {
    const V = viewer(A, cam);
    let near = !V;
    if (V) for (const s of spots) if (Math.abs(s[0] - V.x) - s[2] < FAR && Math.abs(s[1] - V.z) - s[2] < FAR) { near = true; break; }
    obj.visible = near;
    if (near) m.material.uniforms.uFlow.value += dt;
  });
  return { obj };
}
