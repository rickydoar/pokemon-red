import * as THREE from 'three';
import { toon, QUALITY } from '../../../../../hd/shared.js';
import { RockGeo, lin } from '../../../../../hd/world/regions/pewter/rock.js';
import { massifTexture } from '../../../../../hd/terrain/massif-tex.js';
import { clamp, lerp, smooth, noise } from '../../../../../core.js';

// Layered sandstone and granite for the Route 9 canyon.

export { lin };
const glc = (hex) => `vec3(${lin(hex).map((v) => v.toFixed(4)).join(',')})`;
export const Q = clamp(QUALITY.k, 0.4, 1.3);

// Vertex tints, relative to white-ish 0xc0b0a0.
export const SAND = [0xc8b4a0, 0xc0ae9c, 0xccb8a2, 0xb8aa9e];
export const GRANITE = [0xb8aea8, 0xc0b2a6, 0xb0a8a6];
export const MOSSY = 0xa8a898;

let mat;
/** aR: x occlusion, y turf, z edge light, w granite share (0 sandstone .. 1 granite); negative w is cave darkness. */
export function canyonMat() {
  return (mat ||= toon({
    vertexColors: true, key: 'r9-rock', ramp: 0.0, soft: 0.24, shade: 0xf2ecff, rim: 0.08,
    uniforms: { uCliff: { value: massifTexture() } },
    vhead: 'attribute vec4 aR; varying vec4 vR; varying vec3 vRN;',
    vert: 'vR = aR; vRN = normalize(mat3(modelMatrix) * objectNormal);',
    fhead: /* glsl */`
      uniform sampler2D uCliff; varying vec4 vR; varying vec3 vRN;
      vec3 rN; vec3 rFill; float rW;
      vec3 rHash(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
      vec4 rTri(vec3 P, vec2 w, vec3 dx, vec3 dy, vec2 s, vec2 off, out vec3 tilt){
        vec4 a = textureGrad(uCliff, P.zy/s+off, dx.zy/s, dy.zy/s);
        vec4 b = textureGrad(uCliff, P.xy/s+off+.37, dx.xy/s, dy.xy/s);
        vec2 ta = a.rg*2.-1., tb = b.rg*2.-1.;
        tilt = vec3(0., ta.y, ta.x)*w.x + vec3(tb.x, tb.y, 0.)*w.y;
        return vec4(ta*w.x + tb*w.y, (a.ba*w.x + b.ba*w.y));
      }
      vec3 rBed(vec3 h, float g){
        vec3 sand = mix(${glc(0xb48e70)}, ${glc(0xccaa88)}, smoothstep(.15,.6,h.x));
        sand = mix(sand, ${glc(0x9e7662)}, smoothstep(.62,.85,h.y)*.75);
        sand = mix(sand, ${glc(0xdcc6aa)}, step(.8,h.z)*.7);
        vec3 gran = mix(${glc(0xa09490)}, ${glc(0xb8a898)}, smoothstep(.2,.8,h.x));
        gran = mix(gran, ${glc(0x948a8c)}, smoothstep(.6,.9,h.y)*.6);
        return mix(sand, gran, g);
      }`,
    frag: /* glsl */`
      {
        vec3 P = vHdW; vec3 Nm = normalize(vRN);
        vec3 dPx = dFdx(P), dPy = dFdy(P);
        float px = max(length(dPx), length(dPy));
        float g = clamp(vR.w, 0., 1.), inner = clamp(-vR.w, 0., 1.);
        vec3 tint = diffuseColor.rgb / ${glc(0xc0b0a0)};
        float topK = smoothstep(.7, .9, Nm.y);
        vec2 bw = pow(abs(Nm.xz)+1e-3, vec2(4.)); bw /= bw.x+bw.y;
        float fine = 1.-smoothstep(.08, .4, px);
        float lod = max(log2(px*256./20.), 0.);
        vec3 t1, t2;
        vec4 c1 = rTri(P, bw, dPx, dPy, vec2(46., 40.), vec2(.1,.3), t1);
        vec4 c2 = rTri(P, bw, dPx, dPy, vec2(15., 13.), vec2(.6,.1), t2);
        vec3 tilt = t1*.5 + t2*.35*mix(.4,1.,fine);
        vec2 tt = c1.xy*.7 + c2.xy*.45;
        float z = c1.z*.6 + c2.z*.4;
        float crack = max(c1.w*.55, c2.w*.5*fine);
        vec2 fuv = bw.x > .5 ? P.zy : P.xy;
        vec4 n1 = textureLod(uNoise, fuv/22., lod);
        vec4 n2 = textureLod(uNoise, fuv/6.+.3, lod+1.8);
        vec4 n3 = textureLod(uNoise, P.xz/9., lod+1.);
        n2 = mix(n2, n3, topK);

        // strata run level through every formation
        float warp = textureLod(uNoise, P.xz/110., 0.).r;
        float sy = P.y*.42 + dot(P.xz, vec2(.018,-.01)) + warp*1.6 + (c1.z-.5)*.35 + (n1.r-.5)*.18;
        sy += .25*sin(sy*1.3);
        float layer = floor(sy), f = fract(sy);
        vec3 lh = rHash(vec2(layer, 4.7));
        vec3 rc = mix(rBed(lh, g), rBed(rHash(vec2(layer+1., 4.7)), g), smoothstep(.85,1.,f));
        rc = mix(rc, mix(${glc(0xbc9c82)}, ${glc(0xa89e98)}, g), .3 + topK*.4);
        float side = 1.-topK;
        float brk = .35+.65*smoothstep(.3,.6,textureLod(uNoise, vec2((P.x+P.z*.7)/30., layer*.173), 0.).g);
        float beds = fract(sy*(3.+floor(lh.x*4.)) + lh.y*7. + (n2.r-.5)*.3);
        rc *= 1. + (smoothstep(0.,.8,beds)-.5)*.14*brk*side*fine*(1.-g*.6);
        float lip = smoothstep(.84,.97,f)*side*brk, under = (1.-smoothstep(0.,.13,f))*side*brk;
        tilt.y += lip*.5 - under*.4; tt.y += lip*.4 - under*.3;
        rc *= 1. + lip*.1 - under*.18;
        // granite speckle
        rc *= 1. + (n2.a-.5)*.25*g*fine;

        float curv = (vR.x - .75)*1.4 + vR.z*.4;
        float occ = clamp(.6 + (z-.5)*.9 + curv*.7, 0., 1.);
        rc *= mix(vec3(.7,.66,.76), vec3(1.08,1.06,1.03), smoothstep(.1,.9,occ));
        rc = mix(rc, rc*vec3(.6,.54,.62), clamp(crack*.75, 0., 1.));
        float fs = tt.x*.7 + tt.y*.9;
        float paint = mix(smoothstep(-.5,-.25,fs)*.5 + smoothstep(.1,.35,fs)*.5, smoothstep(-.6,.7,fs), .4);
        rc *= mix(vec3(.8,.78,.86), vec3(1.12,1.09,1.04), paint);
        rc *= .95 + .1*n2.g;
        rc *= 1. + vR.z*.12;
        float streak = textureLod(uNoise, fuv/vec2(8.,50.), lod).a;
        rc *= 1. - .14*smoothstep(.55,.8,streak)*side;
        rc *= tint;
        // wet foot by the reservoir
        rc *= mix(.62, 1., smoothstep(-.8, -.1, P.y + (n2.r-.5)*.4));

        float turfOn = smoothstep(.05, .2, vR.y);
        float mossy = (Nm.y-.72)*4. + (vR.y-.5)*2.4 + max(tt.y,0.)*.5 + (n1.r-.5)*1.1 + (n3.g-.5)*1.3 + (n2.a-.5)*.4;
        float mm = smoothstep(0., .15+px, mossy)*turfOn*(1.-inner);
        rc *= 1.-.22*smoothstep(-.5, 0., mossy)*(1.-mm)*turfOn;
        float gk = clamp(.45+tt.y*.5+paint*.3+(n3.r-.5)*.9+(n2.g-.5)*.4, 0., 1.);
        vec3 gc = mix(${glc(0x56703c)}, ${glc(0x9aa454)}, gk);
        gc = mix(gc, mix(${glc(0x8a7a3a)}, ${glc(0xc4aa58)}, gk), smoothstep(.4,.65,n3.g*.6+n1.g*.4)*.7*(1.-smoothstep(.75,.95,vR.y)));
        rc = mix(rc, gc, mm*.92);

        diffuseColor.rgb = rc * mix(.62, 1., vR.x);
        rN = normalize(mix(Nm + tilt*.6*(1.-topK*.7) + vec3(0.,.15,0.), Nm+vec3(0.,.5,0.), mm*.6));
        float form = dot(normalize(Nm+tilt*.8), normalize(vec3(-.5,.75,.45)));
        vec3 fillC = mix(uAmbSky, vec3(dot(uAmbSky,vec3(.333))), .5)*vec3(1.06,1.,.96);
        rFill = diffuseColor.rgb*fillC*(.12 + smoothstep(-.1,.9,form)*.45 + smoothstep(.2,.9,curv)*.12)*(1.-inner);
        rW = 1.-inner;
      }`,
    fnorm: 'normal = normalize((viewMatrix*vec4(rN, 0.)).xyz);',
    outc: /* glsl */`
      outgoingLight += rFill*(1.-hdLit*.8);
      outgoingLight *= mix(.72, 1., vR.x) * (1. - (1.-rW)*.92);`,
  }));
}

/** Share of granite at a point: sandstone in the west, granite toward Rock Tunnel. */
export const graniteAt = (x, z) => clamp(smooth(-30, 25, x + z * 0.6) * 0.85 + (noise(x * 0.05, z * 0.05) - 0.5) * 0.4, 0, 1);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export class Rocks extends RockGeo {
  constructor(seed, o = {}) { super(seed, o); }
  /** Pick the stone for a world point. */
  stone(x, z) {
    if (this.xf) { const t = this.xf; [x, z] = [t.x + x * t.c + z * t.s, t.z - x * t.s + z * t.c]; }
    const w = graniteAt(x, z), L = w > 0.5 ? GRANITE : SAND;
    return { w, col: L[Math.floor(this.R() * L.length)] };
  }
  block(x, y, z, rx, ry, rz, o = {}) { return super.block(x, y, z, rx, ry, rz, { ...this.stone(x, z), turf: 0.3, ...o }); }
  crag(x, y, z, r, h, o = {}) { return super.crag(x, y, z, r, h, { ...this.stone(x, z), turf: 0.4, ...o }); }
  rock(x, y, z, s, o = {}) { return this.chunk(x, y + s * 0.35, z, s * this.rnd(1.05, 1.4), s * this.rnd(0.7, 1), s, { g: y, turf: 0.25, lod: s < 0.45 ? 1 : undefined, ...o }); }

  /**
   * Emits a grid of points with creased normals. rows[j][i] = [x,y,z,ao,turf,edge,k].
   * `hint(p, i, j)` gives the outward direction.
   */
  sheet(rows, closed, col, w, hint, crease = 0.6) {
    const nj = rows.length, ni = rows[0].length, nf = closed ? ni : ni - 1;
    const F = [];
    for (let j = 0; j < nj - 1; j++) {
      const r = [];
      for (let i = 0; i < nf; i++) {
        const a = rows[j][i], b = rows[j][(i + 1) % ni], c = rows[j + 1][(i + 1) % ni], d = rows[j + 1][i];
        let n = cross(sub(c, a), sub(d, b));
        const h = hint(a, i, j);
        if (Math.hypot(n[0], n[1], n[2]) < 1e-8) n = h;
        n = norm(n); if (dot(n, h) < 0) n = [-n[0], -n[1], -n[2]];
        r.push(n);
      }
      F.push(r);
    }
    const face = (i, j) => (j < 0 || j >= nj - 1 ? null : closed ? F[j][(i + nf) % nf] : i < 0 || i >= nf ? null : F[j][i]);
    const vert = (i, j, fn) => {
      const s = [0, 0, 0];
      for (let dj = -1; dj <= 0; dj++) for (let di = -1; di <= 0; di++) { const q = face(i + di, j + dj); if (q && dot(q, fn) > crease) { s[0] += q[0]; s[1] += q[1]; s[2] += q[2]; } }
      const p = rows[j][i % ni], k = p[6] ?? 1;
      return this.v(p[0], p[1], p[2], s[0], s[1], s[2], [col[0] * k, col[1] * k, col[2] * k], p[3], p[4], p[5], p[7] ?? w);
    };
    for (let j = 0; j < nj - 1; j++) for (let i = 0; i < nf; i++) {
      const fn = F[j][i];
      this.quad(vert(i, j, fn), vert(i + 1, j, fn), vert(i + 1, j + 1, fn), vert(i, j + 1, fn));
    }
  }

  /**
   * A stack of faceted beds: the workhorse formation. Stands on (x,y,z).
   * o: { sx, sz, ry, beds, prof(t), lean, turf, sink, sides, lod, step, dome, tilt }
   * Returns [x, y, z] of the crown.
   */
  stack(x, y, z, r, h, o = {}) {
    const R = this.R, st = this.stone(x, z), col = lin(o.col ?? st.col), w = o.w ?? st.w;
    const lod = QUALITY.low || o.lod ? 1 : 0;
    const sides = o.sides || clamp(Math.round(6 + r * 0.8), 6, 11) - lod * 2;
    const beds = o.beds ?? clamp(Math.round(h / 2.4), 1, 6), nb = lod ? Math.min(beds, 3) : beds;
    const sx = o.sx || 1, sz = o.sz || 1, ry = o.ry ?? R() * 6.28, cr = Math.cos(ry), sr = Math.sin(ry);
    const prof = o.prof || ((t) => 1.08 - 0.3 * t), lean = o.lean || [0, 0], turf = o.turf ?? 0.4, sink = o.sink ?? Math.min(2.5, r * 0.6 + 0.5);
    const step = o.step ?? 0.1, tilt = o.tilt ?? 0.08, ta = R() * 6.28, g0 = o.g ?? y, aoH = o.aoH ?? clamp(h * 0.35, 0.8, 6), cap = o.cap ?? 0.75;
    const a0 = R() * 6.28;
    const cols = Array.from({ length: sides }, (_, i) => ({ a: a0 + ((i + this.rnd(-0.25, 0.25)) / sides) * 6.2832, k: this.rnd(0.86, 1.1), lift: this.rnd(-1, 1) }));
    const hs = Array.from({ length: nb }, () => 0.6 + R() * 0.9), sum = hs.reduce((p, q) => p + q);
    const rows = [];
    const bev = clamp(Math.min(r, h / nb) * 0.12, 0.06, 0.5);
    const ring = (yy, t, bed, inset, ao, tf, edge) => rows.push(cols.map((c, i) => {
      const rad = Math.max(0.05, r * prof(clamp(t, 0, 1)) * c.k * bed.k * bed.j[i] - inset);
      const ca = Math.cos(c.a), sa = Math.sin(c.a), lx = ca * rad * sx, lz = sa * rad * sz;
      const X = lx * cr + lz * sr, Z = -lx * sr + lz * cr;
      const dy = (X * Math.cos(ta) + Z * Math.sin(ta)) * tilt + c.lift * Math.min(0.35, (h / nb) * 0.12);
      const py = y + yy + dy;
      return [x + X + bed.ox + lean[0] * t, py, z + Z + bed.oz + lean[1] * t, ao * lerp(0.5, 1, smooth(g0 - 0.3, g0 + aoH, py)), tf * turf, edge, bed.tone];
    }));
    let t0 = 0, bed;
    for (let b = 0; b < nb; b++) {
      const t1 = t0 + hs[b] / sum, last = b === nb - 1, y0 = t0 * h, y1 = t1 * h;
      bed = { k: 1 + this.rnd(-step, step), ox: this.rnd(-1, 1) * step * r * 0.6, oz: this.rnd(-1, 1) * step * r * 0.6, tone: this.rnd(0.93, 1.06), j: cols.map(() => 1 + this.rnd(-step, step) * 0.9) };
      const flare = { ...bed, k: bed.k * (b ? 1.03 : 1.1) }, neck = { ...bed, k: bed.k * 0.95 };
      if (!b) ring(-sink, 0, flare, 0, 0.8, 0, 0);
      else ring(y0 + bev * 0.3, t0, flare, bev * 0.5, 0.62, 0, 0);
      if (!lod) ring(lerp(y0, y1, 0.3), lerp(t0, t1, 0.3), flare, 0, 0.95, 0, 0);
      ring(y1 - bev, t1, neck, 0, 1, 0.1, 0.3);
      ring(y1, t1, neck, last ? bev * 2.2 : bev * 1.3, 1, last ? 1 : 0.7, 0.9);
      t0 = t1;
    }
    const top = rows[rows.length - 1], cx = x + bed.ox + lean[0], cz = z + bed.oz + lean[1];
    const dome = (o.dome ?? 0.12) * r;
    rows.push(top.map((p) => [lerp(cx, p[0], cap * 0.7), p[1] + dome * 0.7, lerp(cz, p[2], cap * 0.7), 1, turf, 0, bed.tone]));
    rows.push(top.map((p) => [cx + (p[0] - cx) * 0.02, y + h + dome, cz + (p[2] - cz) * 0.02, 1, turf, 0, bed.tone]));
    this.sheet(rows, true, col, w, (p, i, j) => (j >= rows.length - 3 ? [0, 1, 0] : [p[0] - x - lean[0] * 0.5, 0.6 * r * 0.3, p[2] - z - lean[1] * 0.5]), 0.55);
    return [cx, y + h + dome * 0.6, cz];
  }

  mesh({ cast = true, receive = true, name = 'r9-rock' } = {}) {
    if (!this.I.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aR', new THREE.Float32BufferAttribute(this.A, 4));
    g.setIndex(this.I); g.computeBoundingSphere(); g.computeBoundingBox();
    const m = new THREE.Mesh(g, canyonMat()); m.castShadow = cast; m.receiveShadow = receive; m.name = name; m.matrixAutoUpdate = false;
    return m;
  }
}
