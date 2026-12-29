import * as THREE from 'three';
import { toon } from '../../shared.js';
import { foamTex } from '../../water/textures.js';
import { AQ_GLSL, gl } from './mat.js';

// Walkways described by a signed distance field (negative on the deck).

export const sdBox = (x, z, cx, cz, hw, hd, r = 0) => { const qx = Math.abs(x - cx) - hw + r, qz = Math.abs(z - cz) - hd + r; return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r; };
export const smin = (a, b, k) => { const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k)); return b + (a - b) * h - k * h * (1 - h); };

/** Marching squares: returns closed loops of [x,z]. */
export function contours(f, x0, z0, x1, z1, s) {
  const nx = Math.ceil((x1 - x0) / s), nz = Math.ceil((z1 - z0) / s), V = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) V[j * (nx + 1) + i] = f(x0 + i * s, z0 + j * s) || 1e-6;
  const pts = new Map(), next = new Map();
  const W = nx + 1;
  const edge = (i, j, dir) => {
    const k = (j * W + i) * 2 + dir;
    if (!pts.has(k)) { const a = V[j * W + i], b = dir ? V[(j + 1) * W + i] : V[j * W + i + 1], t = a / (a - b); pts.set(k, [x0 + (i + (dir ? 0 : t)) * s, z0 + (j + (dir ? t : 0)) * s]); }
    return k;
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const c = (V[j * W + i] < 0 ? 1 : 0) | (V[j * W + i + 1] < 0 ? 2 : 0) | (V[(j + 1) * W + i + 1] < 0 ? 4 : 0) | (V[(j + 1) * W + i] < 0 ? 8 : 0);
    if (c === 0 || c === 15) continue;
    const T = () => edge(i, j, 0), B = () => edge(i, j + 1, 0), Lf = () => edge(i, j, 1), Rt = () => edge(i + 1, j, 1);
    const link = (a, b) => next.set(a, b);
    ({ 1: () => link(Lf(), T()), 2: () => link(T(), Rt()), 3: () => link(Lf(), Rt()), 4: () => link(Rt(), B()), 5: () => { link(Lf(), T()); link(Rt(), B()); }, 6: () => link(T(), B()), 7: () => link(Lf(), B()), 8: () => link(B(), Lf()), 9: () => link(B(), T()), 10: () => { link(T(), Rt()); link(B(), Lf()); }, 11: () => link(B(), Rt()), 12: () => link(Rt(), Lf()), 13: () => link(Rt(), T()), 14: () => link(T(), Lf()) })[c]();
  }
  const loops = [];
  while (next.size) {
    let k = next.keys().next().value; const loop = [];
    while (next.has(k)) { loop.push(pts.get(k)); const n = next.get(k); next.delete(k); k = n; }
    if (loop.length > 8) loops.push(loop.filter((_, i) => i % 2 === 0));
  }
  return loops;
}

/** Sweep a rim profile [[out, y, k]] along a loop. */
export function rim(K, f, loop, prof) {
  const n = loop.length, e = 0.05;
  const N = loop.map(([x, z]) => { const gx = f(x + e, z) - f(x - e, z), gz = f(x, z + e) - f(x, z - e), l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; });
  for (let s = 0; s < prof.length - 1; s++) {
    const [o0, y0, k0 = 1] = prof[s], [o1, y1, k1 = 1] = prof[s + 1], l = Math.hypot(o1 - o0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(o1 - o0) / l;
    let pa, pb;
    for (let i = 0; i <= n; i++) {
      const [x, z] = loop[i % n], [nx, nz] = N[i % n];
      const a = K.v(x + nx * o0, y0, z + nz * o0, nx * nr, ny, nz * nr, 0, 0, k0), b = K.v(x + nx * o1, y1, z + nz * o1, nx * nr, ny, nz * nr, 0, 0, k1);
      if (i) K.quad(pa, a, b, pb); pa = a; pb = b;
    }
  }
}

export function deckMesh(loop, y, field, medallions, light) {
  const shape = new THREE.Shape(loop.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0);
  const m = toon({
    key: 'aqua-deck', soft: 0.2, amb: 1.05, shade: 0xe4ecff,
    uniforms: { uAqFoam: { value: foamTex() }, uField: { value: field.tex }, uRect: { value: field.rect }, uMed: { value: medallions.map((q) => new THREE.Vector3(...q)) } },
    fhead: `${AQ_GLSL} uniform sampler2D uField; uniform vec4 uRect; uniform vec3 uMed[${medallions.length}];
      float band(float r,float a,float b,float w){ return aqAA(a,r,w)*(1.-aqAA(b,r,w)); }`,
    frag: /* glsl */`
      vec2 p=vHdW.xz; float w=max(length(fwidth(p))*.7,.002);
      float d=-texture2D(uField,(p-uRect.xy)*uRect.zw).r;
      vec3 ivory=${gl(0xe6dcc8)}, sand=${gl(0xd6c8b0)}, blue=${gl(0x2f7cc8)}, aqua=${gl(0x62bccb)}, gold=${gl(0xe0a848)};
      vec2 g=p/0.75; vec2 id=floor(g), f=fract(g);
      float h=hdHash(mod(id,251.));
      vec3 c=mix(ivory,sand,h);
      c=mix(c,${gl(0xbcd8e0)},step(.5,mod(id.x+id.y,2.))*.35);
      float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y))*.75;
      c=mix(c,c*.82,1.-aqAA(.015,e,w));
      c*=.96+.08*texture2D(uNoise,p*.1).r;
      float glowm=0.;
      for(int i=0;i<${medallions.length};i++){
        vec3 M=uMed[i]; vec2 q=p-M.xy; float r=length(q)/M.z, ww=w/M.z;
        if(r>1.05) continue;
        float a=atan(q.y,q.x);
        vec3 mc=mix(${gl(0x4aa0d8)},${gl(0x2a68b8)},r);
        float wv=.78+.05*sin(a*12.);
        mc=mix(mc,aqua,aqAA(wv,r,ww));
        mc=mix(mc,vec3(.9),(1.-aqAA(.015,abs(r-wv),ww)));
        vec2 dp=vec2(q.x,-q.y)/M.z;
        mc=mix(mc,${gl(0xf2eee4)},1.-aqAA(0.,aqDrop(dp/1.25)*1.25,ww));
        mc=mix(mc,${gl(0x7cc8ec)},1.-aqAA(0.,aqDrop((dp+vec2(-.04,.15))/.6)*.6,ww));
        c=mix(c,mc,1.-aqAA(.94,r,ww));
        c=mix(c,gold,band(r,.94,1.,ww));
        glowm=max(glowm,band(r,1.01,1.04,ww));
      }
      c=mix(c,${gl(0xeee6d6)},1.-aqAA(.62,d,w));
      c=mix(c,blue,band(d,.3,.52,w));
      c=mix(c,gold,band(d,.52,.58,w));
      diffuseColor.rgb=c;`,
    outc: `outgoingLight+=vec3(.2,.9,1.2)*glowm*.6;
      ${light || ''}
      vec3 Vw=normalize(cameraPosition-vHdW); outgoingLight+=uSkyHorizon*pow(1.-max(Vw.y,0.),4.)*.25;`,
  });
  const me = new THREE.Mesh(g, m); me.receiveShadow = true; me.name = 'aqua-deck'; return me;
}
