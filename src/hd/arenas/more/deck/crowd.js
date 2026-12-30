import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { toon, QUALITY } from '../../../shared.js';
import { Kit, rgb, EMBLEM_GLSL } from './kit.js';

// Instanced onlookers animated in the vertex shader: cruise passengers or Rocket grunts.
// parts: 0 shirt, 1 skin, 2 hair, 3/4 arms, 5 eyes, 6 hat, 7 legs, 8 hands
const SX = 0.21, SY = 0.98;

function figure(grunt) {
  const K = new Kit(3), lo = QUALITY.low, s = lo ? 5 : 7;
  const part = (id) => { K.mat(0xffffff); K.layer = id; };
  part(7); for (const x of [-0.1, 0.1]) K.cyl(x, 0, 0, 0.085, 0.1, 0.62, 5, { top: false, k0: 0.6 });
  part(0); K.lathe(0, 0.55, 0, [[0.2, 0, 0.8], [0.21, 0.12], [0.2, 0.3], [0.21, 0.42], [0.14, 0.5], [0.07, 0.54]], s);
  part(1); K.ball(0, 1.3, 0.01, 0.21, 0.22, 0.2, 8, lo ? 4 : 6, { ao: 0.1 });
  part(2); K.push(0, 1.34, -0.03, 0, -0.5); K.lathe(0, 0, 0, [[0.225, -0.08, 0.8], [0.23, 0.05], [0.17, 0.16], [0, 0.22, 1.1]], 8); K.pop();
  if (!lo) { part(5); for (const x of [-0.075, 0.075]) K.face([[x - 0.022, 1.25, 0.205], [x + 0.022, 1.25, 0.205], [x + 0.022, 1.32, 0.21], [x - 0.022, 1.32, 0.21]], [0, 0, 1]); }
  part(6);
  if (grunt) { K.lathe(0, 1.36, 0, [[0.235, 0], [0.23, 0.1], [0.15, 0.19], [0, 0.21]], 8); K.ball(0, 1.37, 0.22, 0.15, 0.02, 0.12, 6, 2, { ao: 0 }); }
  else { K.lathe(0, 1.42, 0, [[0.36, -0.02], [0.2, 0.03], [0.18, 0.14], [0, 0.17]], 8); K.lathe(0, 1.42, 0, [[0, -0.02], [0.36, -0.02]], 8); }
  for (const [id, g] of [[3, -1], [4, 1]]) {
    part(id); K.rod([g * SX, SY, 0], [g * (SX + 0.05), SY - 0.42, 0], 0.065, 0.055, 5);
    part(id + 5); K.ball(g * (SX + 0.05), SY - 0.47, 0, 0.07, 0.07, 0.07, 5, 3, { ao: 0 });
  }
  return K.geometry();
}

const SKIN = [0xffdcc0, 0xf2c29c, 0xd9a074, 0xa86e4a, 0xffe4cc];
const HAIR = [0x3a2a28, 0x6a4030, 0x2a2c3a, 0xe0b060, 0xc8703a, 0x8a5a3a];
const LOOKS = {
  guests: { shirt: [0xf4f0e6, 0x5aa8e0, 0xf07a6a, 0xf4c860, 0x4ab8a8, 0xe89ab8, 0x2c4c90, 0xfafafa], hat: [0xf0dca0, 0xffffff, 0xe8c888], legs: [0xe8e0d0, 0x34508a, 0xc8b090] },
  grunts: { shirt: [0x34364a, 0x3c3e54, 0x2e3044], hat: [0x2c2e40], legs: [0x262838], hair: [0x3a2a40, 0xc84a8a, 0x4a8a6a, 0x5a6ac8, 0x2a2a34] },
};

/** seats: [[x,y,z,yaw]] facing local +Z. */
export function crowd(seats, excite, { kind = 'guests', scale = 1.15, lift = 0 } = {}) {
  const grunt = kind === 'grunts', L = LOOKS[kind], R = rng(grunt ? 13 : 21), pick = (a) => rgb(a[Math.floor(R() * a.length)]);
  const mat = toon({
    vertexColors: true, key: 'deck-crowd-' + kind + lift, soft: 0.2, rim: 0.25, amb: 1.05,
    uniforms: { uExcite: excite },
    vhead: 'attribute vec4 aS; attribute vec4 iA; attribute vec3 iShirt; attribute vec3 iSkin; attribute vec3 iHair; attribute vec3 iHat; attribute vec3 iLegs; uniform float uExcite; varying float vPart;',
    vert: /* glsl */`{
      float id = aS.x, seed = iA.x, ang = iA.y;
      float wave = sin(ang*3.-uTime*.9+seed*2.)*.5+.5;
      float ex = clamp(smoothstep(.7,1.,wave+(seed-.5)*.5)*${grunt ? '.5' : '.8'} + uExcite*(.7+.6*seed), 0., 1.);
      float beat = uTime*(7.+seed*3.)+seed*40., hop = abs(sin(beat*.5));
      vec3 p = transformed; vec3 col = iShirt; vPart = id;
      if (id == 1.) col = iSkin; else if (id == 2.) col = iHair; else if (id == 5.) col = vec3(.03,.02,.03);
      else if (id == 6.) { col = iHat; if (iA.z < .5) p = vec3(0.,1.3,0.); }
      else if (id == 7.) col = iLegs;
      else if (id >= 8.) col = ${grunt ? 'vec3(.75)' : 'iSkin'};
      if (id == 3. || id == 4. || id >= 8.) {
        float sg = (id == 3. || id == 8.) ? -1. : 1.;
        float one = (iA.w > .5 && sg < 0.) ? .3 : 1.;
        float a = mix(.12, 2.6+.3*sin(beat+sg), ex*one)*sg;
        vec2 o = vec2(sg*${SX}, ${SY}), q = p.xy-o; float c = cos(a), s = sin(a);
        p.xy = vec2(q.x*c-q.y*s, q.x*s+q.y*c)+o; p.z += .06*ex;
      }
      p.y += hop*${grunt ? '.12' : '.22'}*ex + .015*sin(uTime*2.+seed*20.)*step(.5,p.y);
      p.x += sin(uTime*1.4+seed*30.)*.03*p.y;
      transformed = p; vColor.rgb *= col;
    }`,
    fhead: `varying float vPart; ${grunt ? EMBLEM_GLSL : ''}`,
    frag: grunt ? `if (vPart < .5 && vHdL.z > .05) { float d = dkR((vHdL.xy-vec2(0.,.88))/.22); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9,.03,.05), 1.-smoothstep(-.03,.03,d)); }` : '',
    outc: lift ? `outgoingLight += diffuseColor.rgb*${lift.toFixed(3)};` : '',
  });
  const g = figure(grunt), n = seats.length, mesh = new THREE.InstancedMesh(g, mat, n);
  const A = new Float32Array(n * 4), names = ['iShirt', 'iSkin', 'iHair', 'iHat', 'iLegs'], cols = names.map(() => new Float32Array(n * 3));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), Sc = new THREE.Vector3();
  seats.forEach((s, i) => {
    const k = scale * (0.9 + R() * 0.18);
    mesh.setMatrixAt(i, m4.compose(P.set(s[0], s[1], s[2]), q.setFromAxisAngle(up, s[3] + (R() - 0.5) * 0.5), Sc.setScalar(k)));
    A.set([R(), Math.atan2(s[2], s[0]), R() < (grunt ? 0.75 : 0.35) ? 1 : 0, R()], i * 4);
    [L.shirt, SKIN, L.hair || HAIR, L.hat, L.legs].forEach((pal, j) => cols[j].set(pick(pal), i * 3));
  });
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4));
  names.forEach((k, j) => g.setAttribute(k, new THREE.InstancedBufferAttribute(cols[j], 3)));
  mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 1; mesh.name = 'deck-crowd'; mesh.userData.noReflect = true;
  return mesh;
}
