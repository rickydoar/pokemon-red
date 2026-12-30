import * as THREE from 'three';
import { shader } from '../../../shared.js';
import { glc } from './kit.js';

/** Polar twilight beyond the breach: stars, drifting aurora and far peaks. `dir` faces the breach. */
export function polarSky(dir, F) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), shader({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uDir: { value: new THREE.Vector2(dir[0], dir[1]).normalize() }, uExcite: F.uExcite },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`
      uniform vec2 uDir; uniform float uExcite; varying vec3 vD;
      void main(){
        vec3 d = normalize(vD);
        float h = d.y;
        vec2 f = normalize(d.xz+1e-5);
        float az = atan(f.x*uDir.y - f.y*uDir.x, dot(f,uDir));
        vec3 c = mix(${glc(0x3e74b8)}, ${glc(0x142a70)}, smoothstep(0.,.1,h));
        c = mix(c, ${glc(0x0c1448)}, smoothstep(.1,.5,h));
        c += vec3(.1,.2,.35)*exp(-abs(az)*3.)*exp(-max(h,0.)*12.);
        // stars
        vec2 sp = vec2(az, h)*160.; vec2 si = floor(sp); float sh = hdHash(si);
        float star = step(.985,sh)*(1.-smoothstep(.1,.4,length(fract(sp)-.5)))*(.6+.4*sin(uTime*2.+sh*90.));
        c += vec3(.9,.95,1.2)*star*smoothstep(.08,.25,h);
        // aurora curtains
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          float x = az*(1.2+fi*.4) + fi*3.1;
          float base = .16 + fi*.07 + .05*sin(x*2.3+uTime*.08+fi) + .06*(texture2D(uNoise, vec2(x*.15+uTime*.004, fi*.3)).r-.5);
          float y = h-base;
          float rays = texture2D(uNoise, vec2(x*1.6+uTime*.01*(fi+1.), fi*.37)).g;
          float rays2 = texture2D(uNoise, vec2(x*4.-uTime*.015, fi*.71)).a;
          float band = smoothstep(-.01,.015,y)*exp(-max(y,0.)*(9.-fi*2.));
          float span = smoothstep(.3,.6,texture2D(uNoise, vec2(x*.2+fi, .5+uTime*.003)).r);
          vec3 ac = mix(vec3(.15,1.1,.75), vec3(.55,.35,1.2), smoothstep(.0,.16,y+fi*.03));
          c += ac*band*(.3+1.2*rays*rays+.4*rays2)*(.35+.65*span)*(.6+uExcite*.8);
        }
        // far ranges
        for (int i = 0; i < 2; i++) {
          float fi = float(i);
          float n = texture2D(uNoise, vec2(az*.3+fi*.4, .2+fi*.3)).r;
          float u = az*(4.+fi*3.) + fi*.37;
          float pk = .6+.8*hdHash(vec2(floor(u), fi));
          float n2 = abs(fract(u)-.5);
          float jag = texture2D(uNoise, vec2(az*3., fi*.5)).a*.012;
          float top = (.015 + (.5-n2)*.12*pk*(.5+n))*(1.-fi*.35) + jag;
          float m = 1.-smoothstep(top-.002, top+.002, h);
          float side = step(.5, fract(u + (top-h)*1.5));
          vec3 mc = mix(${glc(0x4a78c0)}, ${glc(0x2a4c98)}, fi);
          mc = mix(mc, ${glc(0xc8e4ff)}, side*.45*smoothstep(top-.08, top, h));
          c = mix(c, mc, m);
        }
        c = mix(c, ${glc(0x3a64a8)}, smoothstep(0.,-.05,h));
        gl_FragColor = vec4(hdDim(c), 1.);
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = -10; m.name = 'polar-sky';
  return m;
}
