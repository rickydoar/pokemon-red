import * as THREE from 'three';
import { G } from '../../state.js';
import { damp, lerp, smooth } from '../../core.js';
import { shader } from '../../hd/shared.js';
import { PREMULT } from '../build/traversal/fx.js';
import { LAND } from './shape.js';

// Gold chevrons on the near bank and a dotted arc over each crossing show where to jump.

const VS = 'attribute float aK; varying vec2 vU; varying vec3 vW; varying float vK; void main(){ vU = uv; vK = aK; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';
const FS = `varying vec2 vU; varying vec3 vW; varying float vK; uniform vec3 uC; uniform float uA; uniform float uHot; uniform float uDir;
void main(){
  float a;
  if (vK < .5) {
    // chevrons running toward the lip
    vec2 p = vU; float y = p.y - abs(p.x)*.7;
    float f = fract(y*1.5 + uTime*.9);
    float chev = smoothstep(.0,.05,f)*smoothstep(.3,.25,f)*smoothstep(.6,.54,abs(p.x))*smoothstep(1.,.55,abs(p.y));
    float edge = smoothstep(.07,.03,abs(p.y+.93))*smoothstep(1.,.7,abs(p.x));
    a = chev*.85 + edge*.7;
  } else {
    // beads along the arc
    float t = uDir > 0. ? vU.x : 1.-vU.x;
    float f = fract(t*vK - uTime*1.6);
    vec2 q = vec2((f-.5)*3., vU.y*1.2);
    a = smoothstep(.75,.35,length(q))*smoothstep(0.,.12,t)*smoothstep(1.,.88,t)*(.55+.45*uHot);
  }
  a *= uA*(.75+.35*uHot);
  float fog = exp(-length(vW-cameraPosition)*uFogDensity*.5);
  gl_FragColor = vec4(hdDim(uC*(1.05+.35*uHot))*a*fog, clamp(a*.55,0.,.8)*fog);
}`;

function geometry(A, S, sg) {
  const pos = [], uv = [], kk = [], idx = [];
  const quad = (b, n) => idx.push(b - n - 1, b - n, b, b - n - 1, b, b - 1);
  // ground pad
  const n = 8, hw = Math.min(1.1, S.w), hl = 1.1, cv = sg * (S.hd + (1.5));
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 - 1, b = (j / n) * 2 - 1, u = a * hw, v = cv + sg * b * hl, x = S.wx(u, v), z = S.wz(u, v);
    pos.push(x, A.ground(x, z) + 0.2, z); uv.push(a, b); kk.push(0);
    if (i && j) quad(j * (n + 1) + i, n + 1);
  }
  // arcs, one per hop, as crossed ribbons
  const pts = [{ u: 0, v: -S.hd - LAND * 0.7 }, ...S.perches, { u: 0, v: S.hd + LAND * 0.7 }];
  const Y = (p) => A.ground(S.wx(p.u, p.v), S.wz(p.u, p.v));
  for (let s = 0; s < pts.length - 1; s++) {
    const p = pts[s], q = pts[s + 1], d = Math.hypot(q.u - p.u, q.v - p.v), y0 = Y(p), y1 = Y(q);
    const top = pts.length > 2 ? 1.0 : Math.min(1.9, 0.9 + d * 0.11), m = 14, beads = Math.max(4, Math.round(d * 1.5));
    for (const cross of [0, 1]) {
      const o = pos.length / 3;
      for (let i = 0; i <= m; i++) {
        const t = i / m, u = lerp(p.u, q.u, t), v = lerp(p.v, q.v, t), y = lerp(y0, y1, t) + 0.25 + 4 * t * (1 - t) * top;
        for (const e of [-1, 1]) {
          const du = cross ? e * 0.14 : 0;
          pos.push(S.wx(u + du, v), y + (cross ? 0 : e * 0.14), S.wz(u + du, v)); uv.push(t, e); kk.push(beads);
        }
        if (i) { const b = o + i * 2; idx.push(b - 2, b - 1, b + 1, b - 2, b + 1, b); }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aK', new THREE.Float32BufferAttribute(kk, 1));
  g.setIndex(idx);
  return g;
}

export function makeMarks(A, sites) {
  const list = sites.map((S) => {
    const mat = shader({ ...PREMULT, vertexShader: VS, fragmentShader: FS, uniforms: { uC: { value: new THREE.Color(S.tint || 0xffcf4a) }, uA: { value: 0 }, uHot: { value: 0 }, uDir: { value: 1 } } });
    const geos = [geometry(A, S, -1), geometry(A, S, 1)];
    const m = new THREE.Mesh(geos[0], mat); m.renderOrder = 4; m.userData.noReflect = true; m.visible = false; m.name = 'jump-mark'; m.frustumCulled = false;
    A.scene.add(m);
    return { S, m, mat, geos, a: 0, hot: 0 };
  });
  A.updaters.push((dt) => {
    const P = G.player; if (!P || G.area !== A) return;
    for (const k of list) {
      const d = Math.hypot(P.x - k.S.x, P.z - k.S.z) - k.S.hd;
      const flying = G.jumps?.site === k.S && G.jumps.state !== 'perch';
      const want = G.busy || flying ? 0 : smooth(34, 20, d);
      k.a = damp(k.a, want, 6, dt); k.hot = damp(k.hot, k.S.hot ? 1 : 0, 8, dt);
      k.m.visible = k.a > 0.02;
      if (!k.m.visible) continue;
      const far = k.S.v(P.x, P.z) > 0;
      k.m.geometry = k.geos[far ? 1 : 0];
      k.mat.uniforms.uDir.value = far ? -1 : 1; k.mat.uniforms.uA.value = k.a; k.mat.uniforms.uHot.value = k.hot;
    }
  });
}
