import * as THREE from 'three';
import { noise, lerp, smooth } from '../../../core.js';
import { shader } from '../../../hd/shared.js';
import { chamferRect, roundRect, sag } from '../../../hd/town/kit.js';
import { waveMesh } from '../../../hd/world/civic/mat.js';
import { Kit, solid, build, lettering, Leaves, leafMesh } from './kit.js';
import { PREMULT } from './fx.js';

// Scaffolding for one portal structure. Everything is authored in a local frame whose +Z faces the approach.

export function makeSite(A, p, x, y, z, ry, seed = 11) {
  const root = new THREE.Group(); root.name = 'anchor:' + p.link;
  const frame = new THREE.Group(); frame.position.set(x, y, z); frame.rotation.y = ry; root.add(frame);
  const c = Math.cos(ry), s = Math.sin(ry), K = new Kit(seed), L = lettering(), F = new Leaves(seed);
  const wx = (a, b) => x + a * c + b * s, wz = (a, b) => z - a * s + b * c;
  const cols = [], ticks = [], states = [];
  const S = {
    A, p, root, frame, K, F, x, y, z, ry, cols, ticks,
    F2: new Kit(seed + 1),
    wx, wz,
    gy: (a, b) => A.ground(wx(a, b), wz(a, b)) - y,
    low(a, b, r) { let h = S.gy(a, b); for (let i = 0; i < 6; i++) h = Math.min(h, S.gy(a + Math.cos(i) * r, b + Math.sin(i) * r)); return h; },
    circ(a, b, r, tall = 0) { const q = { x: wx(a, b), z: wz(a, b), r, tall, cam: tall > 5.5 && !!S.solidCam }; A.addCol(q); cols.push(q); return q; },
    rect(a, b, hw, hd, r = 0, tall = 0) { const q = { x: wx(a, b), z: wz(a, b), hw, hd, ry: ry + r, c: Math.cos(ry + r), s: Math.sin(ry + r), tall, cam: tall > 5.5 && !!S.solidCam }; A.addCol(q); cols.push(q); return q; },
    text: (t, tx, ty, tz, w, h, o, px) => L.add(K, t, tx, ty, tz, w, h, o, px),
    /** Runs fn in a sub-frame standing on the ground. */
    at(a, b, r, fn, lift = 0) { K.push(a, S.gy(a, b) + lift, b, r); fn(K); K.pop(); },
    add(o) { frame.add(o); return o; },
    /** A separate piece shown only while the portal is open (or shut). */
    when(open, o) { frame.add(o); states.push({ open, o }); return o; },
    piece: (fn, o) => build(fn, seed + 5, o),
    tick(fn) { ticks.push(fn); },
    setOpen(open) { for (const q of states) q.o.visible = q.open === open; S.onOpen?.(open); },
    finish() {
      if (K.n) frame.add(solid(K.geometry()));
      K.release();
      const t = L.mesh(); if (t) frame.add(t);
      const w = waveMesh(S.F2); if (w) frame.add(w);
      S.F2.release();
      if (F.L.count) frame.add(leafMesh(F.geo()));
      return S;
    },
  };
  return S;
}

/** Framed sign on the XY plane of the site kit. */
export function plaque(S, text, x, y, z, w, h, o = {}) {
  const K = S.K, d = o.d ?? 0.12, f = o.f ?? 0.1;
  K.mat(o.frame ?? 0x6a4430, o.tex || 'wood', o.fx || 0);
  K.push(x, y, z); K.extrude(roundRect(w + f * 2, h + f * 2, Math.min(0.1, h / 3), 2), -d, d * 0.5, { b: 0.03 }); K.pop();
  S.text(text, x, y, z + d * 0.5 + 0.012, w, h, o, o.px || 96);
  if (o.both) { K.push(x, y, z, Math.PI); S.text(text, 0, 0, d + 0.012, w, h, o, o.px || 96); K.pop(); }
}

/** A notice board on two posts. */
export function board(S, a, b, r, text, o = {}) {
  const w = o.w ?? 2.2, h = o.h ?? 0.8, y = o.y ?? 1.7;
  S.at(a, b, r, (K) => {
    K.mat(o.post ?? 0x7a5034, 'wood'); for (const s of [-1, 1]) K.box(s * (w / 2 + 0.05), (y + h / 2) / 2 - 0.1, -0.05, 0.18, y + h / 2 + 0.8, 0.18, { b: 0.03, ao: 0.3 });
    plaque(S, text, 0, y, 0, w, h, o);
    if (o.roof !== false) { K.mat(o.roof ?? 0x8a4a34, 'shingle'); for (const s of [-1, 1]) K.rbox(0, y + h / 2 + 0.38, s * 0.2, w + 0.7, 0.08, 0.55, s * 0.5, 0, 0, { b: 0.02 }); }
  });
  S.rect(a, b, w / 2 + 0.15, 0.2, r);
}

/** Fingerpost with one arm pointing along world direction (dx, dz). */
export function fingerpost(S, x, z, dx, dz, text) {
  const ox = x - S.x, oz = z - S.z, c = Math.cos(S.ry), s = Math.sin(S.ry), a = ox * c - oz * s, b = ox * s + oz * c;
  S.at(a, b, Math.atan2(-dz, dx) - S.ry, (K) => {
    K.mat(0x8a5a38, 'wood'); K.box(0, 1.2, 0, 0.2, 3.0, 0.2, { ao: 0.3, b: 0.04 });
    K.mat(0xb8553a, 'clay'); K.lathe(0, 2.7, 0, [[0.26, 0], [0.26, 0.06], [0, 0.34]], 4, { a0: 0.785 });
    K.push(0, 2.3, 0);
    K.mat(0xd8a868, 'wood'); K.extrude([[-0.2, -0.26], [1.9, -0.26], [2.2, 0], [1.9, 0.26], [-0.2, 0.26]], 0.1, 0.18, { b: 0.02 });
    const o = { bg: '#e2b478', fg: '#3e2010', shadow: 'rgba(255,235,190,0.5)', size: 0.7 };
    S.text(text, 0.9, 0, 0.19, 1.95, 0.44, o, 80);
    K.push(0.9, 0, 0.09, Math.PI); S.text(text, 0, 0, 0, 1.95, 0.44, o, 80); K.pop();
    K.pop();
  });
  S.circ(a, b, 0.2);
}

/** Rope slung between two points. */
export const rope = (K, a, b, drop = 0.3, r = 0.03) => { K.mat(0xdcc08a, 'rope'); K.tube(sag(a, b, drop, 8), r, 5); };

/** Flat stones laid along a line. */
export function flagstones(S, v0, v1, hw, col = 0xcfc4ae) {
  const K = S.K;
  for (let v = v0; v < v1; v += 0.95) for (let u = -hw + ((Math.round(v) % 2) * 0.4); u <= hw; u += 1.05) {
    const a = u + K.rnd(-0.1, 0.1), b = v + K.rnd(-0.1, 0.1);
    K.mat(K.vary(col, 0.07), 'stone'); K.push(a, S.gy(a, b) - 0.12, b, K.R() * 6);
    K.lathe(0, 0, 0, [[0.5, 0, 0.7], [0.5, 0.15], [0.44, 0.19], [0, 0.2]], 7); K.pop();
  }
}

// ---------- cave mouths ----------
export const archAt = (hw, spring, u, k = 1) => {
  const side = 0.2;
  if (u < side) return [-hw * k, lerp(-0.3, spring, u / side)];
  if (u > 1 - side) return [hw * k, lerp(spring, -0.3, (u - (1 - side)) / side)];
  const a = Math.PI * (1 - (u - side) / (1 - 2 * side));
  return [Math.cos(a) * hw * k, spring + Math.sin(a) * hw * k * 0.9];
};

/** A dark passage receding behind an arch. The back wall traces an imagined tunnel. */
export function tunnel({ hw = 2.2, spring = 2, front = 0.5, back = -2, wall = [0.32, 0.28, 0.27], glow = [0.08, 0.22, 0.6], glint = [0.3, 0.5, 1.4] }) {
  const pos = [], dep = [], idx = [], NA = 20, ND = 6;
  for (let j = 0; j <= ND; j++) {
    const t = j / ND, z = lerp(front, back, t);
    for (let i = 0; i <= NA; i++) { const [px, py] = archAt(hw, spring, i / NA, 1.05 - t * 0.05), w = j === ND ? 0 : (noise(i * 0.6, j * 0.7) - 0.5) * 0.3; pos.push(px * (1 + w * 0.2), py + w * smooth(0, 2, py), z); dep.push(t); }
  }
  for (let j = 0; j < ND; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const cy = spring * 0.8, cI = pos.length / 3; pos.push(0, cy, back); dep.push(2);
  for (let i = 0; i <= NA; i++) { const [px, py] = archAt(hw, spring, i / NA, 1.02); pos.push(px, py, back); dep.push(2); }
  for (let i = 0; i <= NA; i++) idx.push(cI, cI + 1 + i, cI + 1 + ((i + 1) % (NA + 1)));
  const fl = pos.length / 3; pos.push(-hw * 1.1, 0.05, front + 1, hw * 1.1, 0.05, front + 1, -hw * 1.1, 0.05, back, hw * 1.1, 0.05, back); dep.push(-0.4, -0.4, 1, 1);
  idx.push(fl, fl + 1, fl + 2, fl + 1, fl + 3, fl + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(idx);
  const f = (v) => v.toFixed(3), v3 = (v) => `vec3(${v.map(f).join(',')})`;
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide, transparent: true, depthWrite: true,
    vertexShader: `attribute float aT; varying float vT; varying vec3 vL; varying vec3 vW; varying vec3 vE;
      void main(){ vT = aT; vL = position; vE = (inverse(modelMatrix)*vec4(cameraPosition, 1.)).xyz; vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying float vT; varying vec3 vL; varying vec3 vW; varying vec3 vE;
      vec3 wallC(float d, vec2 q){
        float n = texture2D(uNoise, q*.25).r, n2 = texture2D(uNoise, q*.7).g;
        vec3 c = mix(${v3(wall)}, vec3(.02, .02, .04), smoothstep(-.8, 4., d)) * (.6 + .8*n);
        vec2 cell = floor(q*1.3); float h = hdHash(cell);
        vec2 o = fract(q*1.3) - .5 - (vec2(hdHash(cell + 3.), hdHash(cell + 7.)) - .5)*.4;
        float gl = step(.88, h)*smoothstep(.2, .03, length(o*vec2(1.8, .7)));
        c += ${v3(glint)}*gl*(.6 + .4*sin(uTime*2. + h*50.))*smoothstep(2., 4., d);
        return c + ${v3(glow)}*.25*smoothstep(3., 16., d)*(.4 + n2);
      }
      void main(){
        float d = ${f(front)} - vL.z; vec3 c; float a = 1.;
        if (vT > 1.5) {
          vec3 D = normalize(vL - vE); D.z = min(D.z, -.05);
          vec2 ctr = vec2(0., ${f(cy)}), p = (vL.xy - ctr)/${f(hw * 1.05)}, dd = D.xy/${f(hw * 1.05)};
          float A = max(dot(dd, dd), 1e-5), B = dot(p, dd), C = min(dot(p, p) - 1., 0.);
          float t = min((-B + sqrt(max(B*B - A*C, 0.)))/A, 60.);
          float tf = D.y < -1e-3 ? vL.y/-D.y : 1e3; bool fl = tf < t; t = min(t, tf);
          vec3 hp = vL + D*t; float depth = d - D.z*t;
          c = wallC(depth, fl ? vec2(hp.x, depth) : vec2(atan(hp.y - ${f(cy)}, hp.x + 1e-4)*${f(hw)}, depth));
          if (fl) c *= .8;
          vec2 far = vL.xy + D.xy*(20./-D.z) - vec2(.5, ${f(cy)});
          c += ${v3(glow)}*exp(-dot(far, far)*.3)*(.85 + .15*sin(uTime*1.2));
        } else {
          c = wallC(d, vL.y < .1 ? vec2(vL.x, d) : vec2(atan(vL.y - ${f(cy)}, vL.x + 1e-4)*${f(hw)}, d));
          if (vT < 0.) a = smoothstep(-.4, 0., vT);
        }
        if (a < .02) discard;
        gl_FragColor = vec4(hdFog(hdDim(c), vW), a);
      }`,
  }));
  m.renderOrder = -2; m.userData.noReflect = true;
  return m;
}

/** Soft light filling an opening. */
export function veil(w, h, col, { arch = true, power = 1 } = {}) {
  const sh = new THREE.Shape(), r = w / 2;
  sh.moveTo(-r, 0); sh.lineTo(r, 0);
  if (arch) { sh.lineTo(r, h - r); sh.absarc(0, h - r, r, 0, Math.PI, false); } else { sh.lineTo(r, h); sh.lineTo(-r, h); }
  sh.lineTo(-r, 0);
  const g = new THREE.ShapeGeometry(sh, 16), P = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / w + 0.5, P.getY(i) / h);
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(col) }, uP: { value: power } },
    vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec2 vU; varying vec3 vW; uniform vec3 uC; uniform float uP;
      void main(){
        // a corridor in one-point perspective, lit from its far end
        vec2 q = (vU - vec2(.5, .4))*2.;
        float depth = max(abs(q.x), abs(q.y)*(q.y > 0. ? .85 : 1.25));
        float z = 1./max(depth, .05);
        float along = abs(q.x) > abs(q.y)*(q.y > 0. ? .85 : 1.25) ? q.y*z : q.x*z;
        float bay = fract(z*.9), pillar = smoothstep(.0, .12, bay)*smoothstep(.5, .3, bay);
        float far = exp(-depth*3.2);
        float n = texture2D(uNoise, vec2(atan(q.y, q.x)*.4, uTime*.04)).r;
        vec3 wallc = uC*vec3(.5, .42, .45)*(.25 + .5*pillar)*( .4 + far*2.);
        if (q.y < 0. && -q.y*1.25 > abs(q.x)) wallc = mix(vec3(.35, .05, .05), uC*.5, step(.35, abs(along)))*(.5 + far*2.5);
        vec3 c = (wallc + uC*(far*2.2 + n*.25*exp(-depth*1.5)))*uP;
        gl_FragColor = vec4(hdFog(hdDim(c), vW), 1.); }`,
  }));
  return m;
}

/** Shimmering seal across an opening. */
export function seal(w, h, col) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), shader({ ...PREMULT, uniforms: { uC: { value: new THREE.Color(col) } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vU; uniform vec3 uC;
      void main(){ vec2 p = (vU - vec2(.5, .45))*2.; float r = length(p), an = atan(p.y, p.x);
        float mask = smoothstep(1., .8, length(vec2(p.x, max(p.y, 0.)*1.1)));
        float ring = smoothstep(.04, 0., abs(r-.55)) + smoothstep(.03, 0., abs(r-.42))*.7;
        float rune = step(.5, fract(an*1.9099 + uTime*.1))*smoothstep(.06, .02, abs(r-.68));
        float pulse = smoothstep(.1, 0., abs(r - fract(uTime*.35)))*(1.-fract(uTime*.35));
        float n = texture2D(uNoise, vU*1.2 + vec2(uTime*.03, -uTime*.06)).r;
        float a = (ring*.9 + rune*.7 + pulse*.5 + n*.35 + exp(-r*4.)*.5)*mask;
        gl_FragColor = vec4(uC*a*1.5, a*.3); }` }));
  m.renderOrder = 5; m.userData.noReflect = true;
  return m;
}

export { chamferRect };
