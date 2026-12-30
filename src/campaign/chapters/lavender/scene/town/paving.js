import * as THREE from 'three';
import { toon } from '../../../../../hd/shared.js';
import { curve } from '../../../../geo.js';
import { TOWN } from '../../layout/town.js';
import { SQUARE_R, COURT, WALKS, paved } from './plan.js';

// Lilac flagstones over the square, the tower approach and its forecourt. One grid follows the
// ground; the shader cuts the outline from a signed distance and lays the stones.

const f = (v) => v.toFixed(2);

export function buildPaving(ground) {
  const [sx, sz] = TOWN.square, [cx, cz, chw, chd] = COURT;
  const [x0, z0, x1, z1] = paved.box.map((v, i) => v + (i < 2 ? -1 : 1)), st = 0.75;
  const nx = Math.ceil((x1 - x0) / st), nz = Math.ceil((z1 - z0) / st);
  const P = [], D = [], I = [], id = new Int32Array((nx + 1) * (nz + 1)).fill(-1), dist = new Float32Array(id.length);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) dist[j * (nx + 1) + i] = paved.d(x0 + i * st, z0 + j * st);
  const vert = (i, j) => {
    const k = j * (nx + 1) + i;
    if (id[k] < 0) { id[k] = D.length; const x = x0 + i * st, z = z0 + j * st; P.push(x, ground(x, z) + 0.04, z); D.push(dist[k]); }
    return id[k];
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * (nx + 1) + i;
    if (Math.min(dist[k], dist[k + 1], dist[k + nx + 1], dist[k + nx + 2]) > 0.3) continue;
    const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1);
    I.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(), N = new Float32Array(P.length);
  for (let i = 1; i < N.length; i += 3) N[i] = 1;
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 1)); g.setIndex(I); g.computeBoundingSphere();

  // centre line of the approach for its inlay
  const line = curve(WALKS[0][0], 1), segs = [];
  let acc = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i], [bx, bz] = line[i + 1];
    segs.push(`seg(p, vec2(${f(ax)}, ${f(az)}), vec2(${f(bx)}, ${f(bz)}), ${f(acc)}, best, al);`);
    acc += Math.hypot(bx - ax, bz - az);
  }
  const mat = toon({
    key: 'lav-paving', soft: 0.2, amb: 1.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vhead: 'attribute float aD; varying float vD;', vert: 'vD = aD;',
    fhead: `varying float vD;
      void seg(vec2 p, vec2 a, vec2 b, float s0, inout float best, inout vec2 al){
        vec2 ab = b - a; float L = length(ab); vec2 t = ab / L; float u = clamp(dot(p - a, t), 0., L);
        float d = length(p - a - t * u);
        if (d < best) { best = d; al = vec2(s0 + u, (p.x - a.x) * -t.y + (p.y - a.y) * t.x); }
      }
      vec3 slabs(vec2 q, vec2 sz){
        vec2 g = q / sz; float row = floor(g.y); g.x += mod(row, 2.) * .5;
        vec2 f = fract(g), e = min(f, 1. - f) * sz;
        return vec3(hdHash(floor(g) + 7.), min(e.x, e.y), hdHash(floor(g) + 19.));
      }`,
    frag: /* glsl */`
      if (vD > 0.) discard;
      vec2 p = vHdW.xz;
      float aa = clamp(length(fwidth(p)), .002, .25);
      vec4 nz = texture2D(uNoise, p * .07), fine = texture2D(uNoise, p * .4);
      vec3 base = vec3(.50, .46, .48), alt = vec3(.41, .38, .42), pale = vec3(.60, .56, .56), deep = vec3(.27, .23, .34), gilt = vec3(.58, .44, .28);
      vec2 q = p - vec2(${f(sx)}, ${f(sz)}); float r = length(q);
      vec3 s; vec3 col; float inlay = 0.;
      if (r < ${f(SQUARE_R)}) {
        float cw = .8, row = floor(r / cw), n = max(8., floor(6.2832 * (row + .5) * cw / 1.15));
        float ang = atan(q.y, q.x + 1e-5) / 6.2832 + .5, a = ang * n + row * .37;
        vec2 fr = vec2(fract(a), fract(r / cw));
        float e = min(min(fr.x, 1. - fr.x) * 6.2832 * r / n, min(fr.y, 1. - fr.y) * cw);
        vec2 cid = vec2(mod(floor(a), n), row);
        s = vec3(hdHash(cid + 3.), e, hdHash(cid + 9.));
        col = mix(base, alt, s.x);
        // eight lotus petals around the memorial
        float k = fract(ang * 8.) - .5, t = (r - 4.4) / 4.6;
        float wdt = .42 * sin(3.1416 * clamp(t, 0., 1.)) * (1. - .35 * t);
        float pet = (1. - smoothstep(wdt - .01, wdt + .01 + aa * .03, abs(k))) * step(0., t) * step(t, 1.);
        float k2 = fract(ang * 8. + .5) - .5, t2 = (r - 4.4) / 3.;
        float pet2 = (1. - smoothstep(.0, .02, abs(k2) - .3 * sin(3.1416 * clamp(t2, 0., 1.)))) * step(0., t2) * step(t2, 1.);
        col = mix(col, pale * (.92 + .12 * s.x), pet2 * .8);
        col = mix(col, deep * (.85 + .35 * s.x), pet * .7);
        float rim = 1. - smoothstep(.06, .1 + aa, min(abs(r - 4.2), abs(r - 9.6)));
        col = mix(col, gilt, rim * .6);
        float band = step(10.4, r) * step(r, 11.2);
        col = mix(col, mix(deep, pale, step(.5, fract(ang * 64.))) * (.9 + .2 * s.x), band * .45);
        inlay = max(pet, rim);
      } else {
        float best = 1e3; vec2 al = vec2(0.);
        ${segs.join('\n        ')}
        vec2 cq = p - vec2(${f(cx)}, ${f(cz)});
        bool court = abs(cq.x) < ${f(chw + 0.2)} && abs(cq.y) < ${f(chd + 0.2)};
        if (court) {
          s = slabs(cq + 40., vec2(1.3, .9)); col = mix(base, alt, s.x);
          float run = 1. - smoothstep(1.3, 1.32 + aa, abs(cq.x));
          col = mix(col, deep * (.9 + .3 * s.x), run * .55);
          col = mix(col, gilt, (1. - smoothstep(.04, .07 + aa, abs(abs(cq.x) - 1.4))) * .55);
          inlay = run;
        } else if (best < 3.6) {
          s = slabs(vec2(al.y + 20., al.x), vec2(1.1, .75)); col = mix(base, alt, s.x);
          float run = 1. - smoothstep(.8, .82 + aa, abs(al.y));
          vec2 dq = vec2(al.y, mod(al.x, 4.) - 2.);
          float dia = 1. - smoothstep(.4, .43 + aa, abs(dq.x) + abs(dq.y) * .6);
          col = mix(col, mix(deep, pale, dia) * (.9 + .25 * s.x), run * .55);
          col = mix(col, gilt, (1. - smoothstep(.04, .07 + aa, abs(abs(al.y) - .9))) * .55);
          inlay = run;
        } else { s = slabs(p, vec2(.9, .65)); col = mix(base, alt, s.x); }
      }
      col = mix(col, pale, step(.86, s.z) * .5 * (1. - inlay));
      float kerb = smoothstep(-.5, -.46, vD);
      col = mix(col, pale * .88, kerb);
      float grout = (1. - smoothstep(.0, .045 + aa, s.y)) * (1. - smoothstep(.08, .25, aa) * .7) * (1. - inlay * .5) * (1. - kerb);
      grout = max(grout, (1. - smoothstep(.02, .05 + aa, abs(vD + .48))) * .8);
      col *= .88 + .2 * nz.r + .06 * fine.a;
      col *= .92 + .08 * smoothstep(.03, .18, s.y);
      col = mix(col, mix(vec3(.16, .13, .2), vec3(.14, .2, .12), smoothstep(.5, .7, nz.g)), grout * .65);
      diffuseColor.rgb = col;`,
  });
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'lav-paving'; m.userData.noReflect = true;
  return m;
}
