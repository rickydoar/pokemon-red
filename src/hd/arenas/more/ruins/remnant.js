import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { count, glc } from './kit.js';

/** Lingering psychic charge inside the burst tank: a churning core circled by suspended glass. */
export function remnant(F) {
  const object = new THREE.Group(); object.name = 'remnant';
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 4), shader({
    uniforms: { uExcite: F.uExcite },
    vertexShader: `uniform float uExcite; varying vec3 vN; varying vec3 vP; varying vec3 vW;
      void main(){ vP = position;
        float w = sin(position.x*5.+uTime*2.)*sin(position.y*4.-uTime*1.7)*sin(position.z*5.+uTime*1.3);
        vec3 p = position*(1. + w*(.12+uExcite*.15) + .06*sin(uTime*2.4));
        vN = normalize(mat3(modelMatrix)*normal); vW = (modelMatrix*vec4(p,1.)).xyz;
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `uniform float uExcite; varying vec3 vN; varying vec3 vP; varying vec3 vW;
      void main(){ vec3 V = normalize(cameraPosition-vW); float f = max(dot(normalize(vN),V),0.);
        float n = texture2D(uNoise, vP.xy*.5 + vec2(uTime*.1, vP.z*.3-uTime*.13)).r;
        float n2 = texture2D(uNoise, vP.zy*.8 - uTime*.12).g;
        vec3 c = mix(${glc(0x7020d0)}, ${glc(0xe080ff)}, smoothstep(.2,.8,f+(n-.5)*.6));
        c = mix(c, vec3(1.6,1.3,1.8), smoothstep(.6,1.,f+(n2-.5)*.5));
        c += ${glc(0xc070ff)}*smoothstep(.5,.0,f)*1.2;
        gl_FragColor = vec4(hdDim(c*(1.1+uExcite*.8)), 1.); }`,
  }));
  object.add(core);

  // suspended fragments, animated in the vertex shader
  const R = rng(150), n = count(36, 16), pos = [], orb = [], seed = [];
  for (let i = 0; i < n; i++) {
    const o = [1.6 + R() * 1.6, (R() - 0.5) * 3.2, R() * 6.283, (0.15 + R() * 0.35) * (R() < 0.8 ? 1 : -1)], s = 0.08 + R() * 0.22, ph = R() * 6.28;
    const tri = [[s * 1.6, 0, 0], [-s, s * 0.7, 0.02], [-s * 0.6, -s * 0.8, -0.02]];
    tri.forEach((p, k) => { pos.push(...p); orb.push(...o); seed.push(ph, k === 0 ? 1 : 0.4); });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aO', new THREE.Float32BufferAttribute(orb, 4));
  g.setAttribute('aF', new THREE.Float32BufferAttribute(seed, 2));
  const bits = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide, uniforms: { uExcite: F.uExcite },
    vertexShader: `attribute vec4 aO; attribute vec2 aF; uniform float uExcite; varying float vK;
      void main(){ float a = aO.z + uTime*aO.w, b = uTime*(.8+aF.x*.2)+aF.x;
        vec3 p = position; p.xy = mat2(cos(b),sin(b),-sin(b),cos(b))*p.xy; p.xz = mat2(cos(b*.7),sin(b*.7),-sin(b*.7),cos(b*.7))*p.xz;
        float r = aO.x*(1.+uExcite*.25);
        vec3 c = vec3(cos(a)*r, aO.y + sin(uTime*.8+aF.x)*.3, sin(a)*r);
        vK = aF.y*(.6+.6*max(sin(b*1.3),0.));
        gl_Position = projectionMatrix*modelViewMatrix*vec4(c+p,1.); }`,
    fragmentShader: `varying float vK; void main(){ gl_FragColor = vec4(hdDim(mix(${glc(0x9060e0)}, vec3(1.3,1.1,1.6), vK*.7)), 1.); }`,
  }));
  bits.frustumCulled = false; object.add(bits);
  return { object, update(dt, t) { core.position.y = Math.sin(t * 1.1) * 0.25; core.rotation.y = t * 0.4; } };
}
