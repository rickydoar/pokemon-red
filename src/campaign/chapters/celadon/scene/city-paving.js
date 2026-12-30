import * as THREE from 'three';
import { toon } from '../../../../hd/shared.js';
import { shapeSet } from '../../../geo.js';

// Cream stone paving laid over the city's streets. One grid follows the terrain; the shader
// cuts the outline from a signed distance and draws slabs, jade borders and mosaic courts.

const MAXC = 16, MAXS = 12;
// court styles
export const COURT = { plaza: 0, round: 1, gravel: 2, terrace: 3, moss: 4, deck: 5 };

const FRAG = /* glsl */`
  vec2 p = vHdW.xz;
  float aa = clamp(length(fwidth(p)), .003, .25);
  float far = smoothstep(.05, .25, aa);
  vec4 nz = texture2D(uNoise, p*.06), nf = texture2D(uNoise, p*.45);
  vec3 ivory = vec3(.74, .66, .53), warm = vec3(.60, .52, .42), jade = vec3(.20, .42, .33), jadeL = vec3(.38, .58, .46), gilt = vec3(.72, .50, .18);
  float sd = vSd;
  vec3 c = ivory; float grout = 1.;
  int ci = -1; vec4 ct = vec4(0.); vec4 cs = vec4(0.);
  for (int i = 0; i < ${MAXC}; i++) {
    if (i >= uNC) break;
    vec4 a = uC[i]; vec2 q = p - a.xy;
    float d = a.w < 0. ? length(q) - a.z : max(abs(q.x) - a.z, abs(q.y) - a.w);
    if (d < 0.) { ci = i; ct = a; cs = uS[i]; sd = min(sd, d); break; }
  }
  if (ci < 0 && sd > 0.) discard;
  int st = ci < 0 ? -1 : int(cs.x + .5);
  vec2 q = p - ct.xy; float r = length(q), ang = atan(q.y, q.x + 1e-5) + 3.14159;
  if (st == 2 || st == 4) {
    // gravel or mossy flags with a soft, ragged edge
    float e = (ct.w < 0. ? r - ct.z : max(abs(q.x) - ct.z, abs(q.y) - ct.w)) + (nf.r - .5)*.7;
    if (e > -.3) discard;
    if (st == 2) {
      float g = texture2D(uNoise, p*2.3).b;
      c = mix(vec3(.62, .55, .44), vec3(.74, .68, .57), g)*(.9 + .15*nz.r);
      c *= mix(.8, 1., smoothstep(-.3, -1., e));
    } else {
      vec2 g = p/1.1; vec2 id = floor(g); float best = 9., sec = 9.; vec2 bid = id;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 o = id + vec2(float(i), float(j)); vec2 f = o + .2 + .6*vec2(hdHash(o), hdHash(o + 7.1));
        float d = length(g - f); if (d < best) { sec = best; best = d; bid = o; } else if (d < sec) sec = d;
      }
      float gap = (sec - best)*.55 + (nf.a - .5)*.08;
      float h = hdHash(bid + 3.);
      c = mix(vec3(.40, .42, .40), vec3(.55, .55, .50), h)*(.9 + .2*nf.r);
      c = mix(vec3(.13, .24, .07)*(.8 + .5*nf.g), c, smoothstep(.04, .09 + aa, gap));
    }
    diffuseColor.rgb = c;
  } else if (st == 5) {
    vec2 g = vec2(q.x/2.4, q.y/.32); g.x += hdHash(vec2(floor(g.y), 1.))*3.;
    float h = hdHash(floor(g)); vec2 f = fract(g);
    c = mix(vec3(.36, .20, .10), vec3(.48, .29, .15), h)*(.9 + .2*texture2D(uNoise, vec2(q.x*.1, q.y*2.)).a);
    grout = smoothstep(.0, .06 + aa*2., min(f.y, 1. - f.y))*smoothstep(0., .006 + aa*.4, min(f.x, 1. - f.x));
    diffuseColor.rgb = c*mix(.55, 1., grout);
  } else {
    vec3 s;
    if (ci >= 0 && ct.w < 0.) {
      float cw = st == 0 ? .75 : .6, row = floor(r/cw), n = max(8., floor((row + .5)*cw*7.));
      vec2 g = vec2(ang/6.2832*n + mod(row, 2.)*.5, r/cw), id = vec2(mod(floor(g.x), n), row), f = fract(g);
      float d = min(min(f.x, 1. - f.x)*(row + .5)*cw*6.2832/n, min(f.y, 1. - f.y)*cw);
      s = vec3(hdHash(id + 3.), d, 0.);
    } else {
      vec2 w = p;
      if (st == 3) w = mat2(.7071, .7071, -.7071, .7071)*q;
      s = celSlabs(w, st == 3 ? vec2(.9) : vec2(1.1, .7), st == 3 ? 0. : .5);
    }
    c = mix(ivory, warm, s.x*.8)*(.93 + .1*nz.r + .05*(nf.a - .5));
    grout = smoothstep(.012, .03 + aa, s.y);
    float inlay = 0.;
    if (st == 0) {
      float r0 = cs.y, R = ct.z;
      // rainbow mosaic around the fountain
      float b = (r - r0 - .25)/1.75;
      if (b > 0. && b < 1.) {
        float k = floor(b*7.);
        vec3 rb = clamp(abs(mod(k/7.*.8*6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
        float tile = hdHash(vec2(floor(ang*r*4.), floor(r*4.)));
        c = mix(ivory, rb*rb*.7 + .1, .4)*(.9 + .16*tile);
        grout = mix(1., smoothstep(0., .12, min(fract(b*7.), 1. - fract(b*7.))), .5*(1. - far));
        inlay = 1.;
      }
      // eight-petal flower
      float k = ang/6.2832*8., cell = abs(fract(k) - .5)*2.;
      float t = (r - r0 - 2.2)/3.6;
      if (t > 0. && t < 1.) {
        float wd = sin(t*3.14159)*.62;
        float m = 1. - smoothstep(wd - .02, wd + .02 + aa*.3, cell);
        float inner = 1. - smoothstep(wd*.5 - .02, wd*.5 + .02 + aa*.3, cell);
        c = mix(c, mix(mix(jade, ivory, .25), mix(jadeL, ivory, .45), inner)*(.92 + .12*s.x), m*.85);
        float t2 = (r - r0 - 2.2)/2.2, w2 = sin(clamp(t2, 0., 1.)*3.14159)*.3;
        c = mix(c, vec3(.82, .55, .52), (1. - smoothstep(w2 - .02, w2 + .02, 1. - cell))*step(t2, 1.)*.7);
        inlay = m;
      }
      float ringA = abs(r - (r0 + 6.1));
      if (ringA < .35) { float wv = sin(ang*72.)*.14; c = mix(jade, jadeL, step(0., r - r0 - 6.1 - wv)); inlay = 1.; }
      float trim = min(abs(r - r0 - .2), min(abs(r - r0 - 2.05), abs(ringA - .4)));
      c = mix(c, gilt, 1. - smoothstep(.04, .06 + aa, trim));
      if (r > R - .7) c = mix(c, ivory*1.08, .8);
    } else if (st == 1) {
      float r0 = cs.y, R = ct.z;
      float k = ang/6.2832*12., cell = abs(fract(k) - .5)*2.;
      float t = clamp((r - r0)/max(R - r0 - .6, .1), 0., 1.);
      float m = (1. - smoothstep(-.03, .03, cell - sin(t*3.14159)*.5))*step(.001, t);
      c = mix(c, mix(jade, jadeL, step(.5, fract(k))), m*.85); inlay = m;
      c = mix(c, gilt, 1. - smoothstep(.04, .06 + aa, abs(r - r0 - .15)));
      if (r > R - .45) c = mix(jade, jadeL, .4);
    } else if (st == 3) {
      vec2 g = floor(mat2(.7071, .7071, -.7071, .7071)*q/.9);
      c = mix(c, mix(jadeL, ivory, .35), mod(g.x + g.y, 2.)*.7);
      float e = max(abs(q.x) - ct.z, abs(q.y) - ct.w);
      if (e > -.5) { c = mix(jade, ivory, .25); inlay = 1.; }
    } else {
      // streets: jade kerb band and a lozenge inlay down the middle of the avenues
      float e = -sd;
      if (e < .32) { c = ivory*1.06; grout = 1.; }
      else if (e < .58) { c = mix(jade, jadeL, .3 + s.x*.5); inlay = 1.; }
      for (int i = 0; i < ${MAXS}; i++) {
        if (i >= uNS) break;
        vec4 sg = uG[i]; vec2 ab = sg.zw - sg.xy; float L = length(ab); vec2 dir = ab/L, rel = p - sg.xy;
        float al = dot(rel, dir), ac = dot(rel, vec2(-dir.y, dir.x));
        if (al < 0. || al > L || abs(ac) > .7) continue;
        float u = (fract(al/2.4) - .5)*2.4, lz = abs(u)/.8 + abs(ac)/.36;
        float m = 1. - smoothstep(.95, 1. + aa*2., lz);
        c = mix(c, mix(jadeL, jade, step(.45, lz)), m*.6);
        c = mix(c, gilt, (1. - smoothstep(.02, .04 + aa, abs(abs(ac) - .55)))*.55);
        inlay = max(inlay, m);
      }
    }
    c *= mix(mix(.76, 1., grout), 1., max(inlay*.7, far*.6));
    c *= mix(.94, 1., smoothstep(0., .12, s.y));
    diffuseColor.rgb = c;
  }
`;

export class Paving {
  constructor(X) { this.X = X; this.shapes = [...X.D.paving]; this.courts = []; this.inlays = []; }
  /** Round court. r0 is the radius of whatever stands in the middle. */
  round(x, z, r, style = COURT.round, r0 = 0) { this.courts.push([x, z, r, -1, style, r0]); this.X.mow(x, z, r - 0.2); }
  rect(x, z, hw, hd, style = COURT.terrace) { this.courts.push([x, z, hw, hd, style, 0]); this.X.mow(x, z, hw - 0.2, 0, hd - 0.2); }
  /** Extra paved walk. */
  walk(pts, w) { this.shapes.push({ path: pts, w, sharp: true }); this.X.lane(pts, w); }
  inlay(a, b) { this.inlays.push([...a, ...b]); }

  build() {
    const X = this.X, F = X.F, set = shapeSet(this.shapes, 6);
    const courtD = (x, z) => { let b = 9; for (const [cx, cz, a, c] of this.courts) b = Math.min(b, c < 0 ? Math.hypot(x - cx, z - cz) - a : Math.max(Math.abs(x - cx) - a, Math.abs(z - cz) - c)); return b; };
    let [x0, z0, x1, z1] = set.box;
    for (const [cx, cz, a, c] of this.courts) { const e = c < 0 ? a : c; x0 = Math.min(x0, cx - a); x1 = Math.max(x1, cx + a); z0 = Math.min(z0, cz - e); z1 = Math.max(z1, cz + e); }
    x0 = Math.floor(x0) - 1; z0 = Math.floor(z0) - 1; x1 = Math.ceil(x1) + 1; z1 = Math.ceil(z1) + 1;
    // hide the terrain's own paving and grass beneath
    X.cells(x0, z0, x1, z1, (x, z, k) => {
      const d = set.d(x, z, 4);
      if (d < 1.5) { F.C[k + 3] = 0; if (d < 0.6) F.B[k] = Math.min(F.B[k], Math.round(255 * Math.max(0, d / 0.6))); }
    });
    const nx = x1 - x0, nz = z1 - z0, D = new Float32Array((nx + 1) * (nz + 1)), C = new Float32Array(D.length), id = new Int32Array(D.length).fill(-1);
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const k = j * (nx + 1) + i; D[k] = set.d(x0 + i, z0 + j, 3); C[k] = courtD(x0 + i, z0 + j); }
    const P = [], S = [], I = [];
    const v = (i, j) => {
      const k = j * (nx + 1) + i;
      if (id[k] < 0) { id[k] = S.length; const x = x0 + i, z = z0 + j; P.push(x, F.height(x, z) + 0.04, z); S.push(D[k]); }
      return id[k];
    };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * (nx + 1) + i, m = k + nx + 1;
      if (Math.min(D[k], D[k + 1], D[m], D[m + 1], C[k], C[k + 1], C[m], C[m + 1]) > 0.3) continue;
      const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1);
      I.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry(), N = new Float32Array(P.length);
    for (let i = 1; i < N.length; i += 3) N[i] = 1;
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('aSd', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(I); g.computeBoundingSphere();
    const fill = (n, f) => Array.from({ length: n }, (_, i) => new THREE.Vector4(...(f(i) || [0, 0, 1, 0])));
    const mat = toon({
      key: 'celadon-paving', soft: 0.2, amb: 1.12, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      uniforms: {
        uNC: { value: Math.min(MAXC, this.courts.length) }, uNS: { value: Math.min(MAXS, this.inlays.length) },
        uC: { value: fill(MAXC, (i) => this.courts[i]?.slice(0, 4)) }, uS: { value: fill(MAXC, (i) => this.courts[i] && [this.courts[i][4], this.courts[i][5], 0, 0]) },
        uG: { value: fill(MAXS, (i) => this.inlays[i]) },
      },
      vhead: 'attribute float aSd; varying float vSd;', vert: 'vSd = aSd;',
      fhead: `varying float vSd; uniform int uNC; uniform int uNS; uniform vec4 uC[${MAXC}]; uniform vec4 uS[${MAXC}]; uniform vec4 uG[${MAXS}];
        vec3 celSlabs(vec2 q, vec2 sz, float off){ vec2 g = q/sz; g.x += mod(floor(g.y), 2.)*off; vec2 f = fract(g), e = min(f, 1. - f)*sz; return vec3(hdHash(floor(g) + 7.), min(e.x, e.y), 0.); }`,
      frag: FRAG,
    });
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'celadon-paving'; m.userData.noReflect = true;
    return m;
  }
}
