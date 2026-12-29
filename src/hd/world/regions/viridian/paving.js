import * as THREE from 'three';
import { toon } from '../../../shared.js';

// Flagstone paving laid over the terrain. Each patch is a grid that follows the ground;
// the shader cuts the outline and draws the stones.

export class Paving {
  constructor(ground) { this.ground = ground; this.P = []; this.A = []; this.I = []; }

  /** Disc of radius r laid in radial courses. inlay = 1 gives the formal League court. */
  patch(cx, cz, r, { ry = 0, inlay = 0 } = {}) {
    const c = Math.cos(ry), s = Math.sin(ry), h = r + 0.3, n = Math.ceil((h * 2) / 0.75), base = this.P.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const u = -h + (2 * h * i) / n, v = -h + (2 * h * j) / n, x = cx + u * c + v * s, z = cz - u * s + v * c;
      this.P.push(x, this.ground(x, z) + 0.035, z);
      this.A.push(u, v, r, inlay);
      if (i && j) { const a = base + (j - 1) * (n + 1) + i - 1, b = a + n + 1; this.I.push(a, b, a + 1, a + 1, b, b + 1); }
    }
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    const N = new Float32Array(this.P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('aA', new THREE.Float32BufferAttribute(this.A, 4));
    g.setIndex(this.I); g.computeBoundingSphere();
    const mat = toon({
      key: 'viridian-paving', soft: 0.2, amb: 1.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vhead: 'attribute vec4 aA; varying vec4 vA;',
      vert: 'vA = aA;',
      fhead: 'varying vec4 vA;',
      frag: /* glsl */`
        vec2 p = vA.xy; float formal = step(.5, vA.w);
        vec4 wn = texture2D(uNoise, vHdW.xz*.21);
        vec2 w = p + (wn.ra-.5)*mix(.14,.05,formal);
        float r = length(w), r0 = length(p), sd = r0 - vA.z;
        float cw = .72, ring = floor(r/cw);
        float n = max(6., floor(6.2832*(ring+.5)*cw/1.0));
        float ang = atan(w.y, w.x+1e-5);
        float a = (ang/6.2832+.5)*n + ring*.37;
        vec2 cell = vec2(mod(floor(a), n), ring), sz = vec2(6.2832*(ring+.5)*cw/n, cw), f = vec2(fract(a), fract(r/cw));
        float h = hdHash(cell + 17.3), h2 = hdHash(cell+5.1);
        if (sd > 0. || (sd > -.6 && h < .3 && formal < .5)) discard;
        vec2 e = min(f, 1.-f)*sz;
        vec2 cq = max(vec2(.12)-e, 0.); float ed = .12 - length(cq) + max(min(e.x,e.y)-.12, 0.);
        float aa = max(fwidth(p.x), fwidth(p.y));
        float grout = (1.-smoothstep(.0, .05+aa, ed))*(1.-smoothstep(.06,.25,aa)*.75);
        vec3 col = mix(vec3(.62,.47,.31), vec3(.48,.38,.28), h);
        col = mix(col, vec3(.70,.57,.40), step(.78,h2));
        if (formal < .5) { if (mod(ring,5.) == 3.) col = mix(col, vec3(.27,.36,.23), .5); }
        else {
          col = mix(vec3(.60,.52,.42), vec3(.48,.43,.37), h);
          float border = step(-.8, sd);
          col = mix(col, vec3(.30,.28,.32)*(.85+.3*h), border*.85);
          // eight-point star inlay at the center
          float st = abs(fract(atan(p.y,p.x+1e-5)/6.2832*8.)-.5)*2.;
          float star = mix(3.4, 1.3, st);
          float inS = 1.-smoothstep(star-aa, star+aa, r0);
          col = mix(col, (st>.5 ? vec3(.16,.18,.40) : vec3(.42,.13,.11))*(.85+.3*h), inS*.85);
          float trim = max(1.-smoothstep(.05,.1+aa, abs(r0-3.9)), 1.-smoothstep(.05,.1+aa, abs(sd+.85)));
          col = mix(col, vec3(.72,.48,.15), trim);
          grout *= 1.-inS*.6;
        }
        float nz = texture2D(uNoise, vHdW.xz*.07).r;
        col *= .86 + .24*nz + .08*wn.a;
        col *= .9 + .1*smoothstep(.03,.16,ed);
        col = mix(col, mix(vec3(.22,.17,.11), vec3(.16,.22,.08), smoothstep(-1.5,0.,sd)*(1.-formal)), grout*.6);
        diffuseColor.rgb = col;
      `,
    });
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'viridian-paving'; m.userData.noReflect = true;
    return m;
  }
}
