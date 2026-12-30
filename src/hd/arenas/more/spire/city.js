import * as THREE from 'three';
import { rng, smooth, fbm } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { gl, dome, Wd, TAU, YAW, count } from './kit.js';

// Saffron City at sunset, seen from the top of Silph Co.
export const GROUND = -110;
export const SUN = Wd(0.3, 0.11, -1);

const SKY = /* glsl */`
uniform vec3 uSun;
vec3 cityHaze(vec3 d){
  float s = max(dot(normalize(d.xz+1e-5), normalize(uSun.xz))*.5+.5, 0.);
  return mix(${gl(0x8a78c8)}, ${gl(0xffa070)}, pow(s, 2.5));
}
vec3 citySky(vec3 d){
  float h = max(d.y, 0.);
  float s = max(dot(normalize(d.xz+1e-5), normalize(uSun.xz))*.5+.5, 0.);
  vec3 low = cityHaze(d);
  vec3 mid = mix(${gl(0x5a5ab8)}, ${gl(0xe0709a)}, pow(s, 2.));
  vec3 c = mix(low, mid, smoothstep(0., .16, h));
  c = mix(c, ${gl(0x2a3a98)}, smoothstep(.1, .55, h));
  float sd = max(dot(d, uSun), 0.);
  c += vec3(1.,.55,.25)*(pow(sd,6.)*.35 + pow(sd,40.)*.6);
  return c;
}`;

export function sunsetDome() {
  return dome(/* glsl */`
    col = citySky(D);
    float sd = dot(D, uSun);
    col += vec3(4.,2.4,1.2)*smoothstep(.9990,.9993,sd);
    vec2 q = spFrame(D.xz); float az = atan(q.x, -q.y);
    // long stylized cloud bands
    vec2 uv = D.xz/(max(D.y,0.)+.12);
    vec2 cu = vec2(az*1.1+uTime*.003, D.y*9.);
    float n = texture2D(uNoise, cu*vec2(.6,.5)).r*.65 + texture2D(uNoise, cu*vec2(1.7,1.3)+.3).g*.35;
    float n2 = texture2D(uNoise, (cu+vec2(0.,.12))*vec2(.6,.5)).r*.65 + texture2D(uNoise, (cu+vec2(0.,.12))*vec2(1.7,1.3)+.3).g*.35;
    float cov = smoothstep(.56,.66,n)*smoothstep(.03,.1,D.y)*(1.-smoothstep(.35,.7,D.y));
    float s = max(dot(normalize(D.xz+1e-5), normalize(uSun.xz))*.5+.5, 0.);
    float lit = smoothstep(.66,.5,n2);
    vec3 shade = mix(${gl(0x4a4a9a)}, ${gl(0xa05a9a)}, s*s);
    vec3 glowc = mix(${gl(0xc890c8)}, vec3(1.6,.75,.45), pow(s,3.));
    col = mix(col, mix(shade, glowc, lit*.85), cov*.75);
    float hi = texture2D(uNoise, uv*.25+uTime*.002).g;
    col = mix(col, shade*1.2, smoothstep(.6,.75,hi)*smoothstep(.3,.6,D.y)*.5);
    // stars overhead
    vec2 g = vec2(az, D.y)*80.; vec2 id = floor(g); float hs = hdHash(id);
    col += vec3(1.)*step(.93,hs)*(1.-smoothstep(.05,.15,length(fract(g)-.5)))*smoothstep(.3,.6,D.y)*.8;
    // far mountains
    float r1 = .015+.07*pow(texture2D(uNoise, vec2(az*.8,.3)).r,1.5)+.01*sin(az*13.);
    col = mix(col, mix(cityHaze(D), ${gl(0x5a4a9a)}, .45), 1.-smoothstep(r1-.002,r1+.002,D.y));
    float r2 = .0+.035*texture2D(uNoise, vec2(az*1.9,.8)).g;
    col = mix(col, mix(cityHaze(D), ${gl(0x3e3a80)}, .6), 1.-smoothstep(r2-.002,r2+.002,D.y));
  `, { uSun: { value: SUN } }, SKY);
}

/** Instanced towers with procedural windows, plus the street grid below. */
export function skyline(B) {
  const R = rng(4242), rnd = (a, b) => a + R() * (b - a);
  const boxes = [], cyls = [];
  const add = (list, x, z, w, d, y0, y1, style, ry = 0, tint = R()) => list.push({ x, z, w, d, y0, y1, style, ry, tint });
  const beacon = (x, y, z, s = 1) => B.halo(x, y, z, 2.2 * s, 0xff4030, 2.2, { mode: 2, push: 0 });

  const tower = (x, z, w, top, near) => {
    const d = w * rnd(0.7, 1.2), ry = (R() < 0.8 ? 0 : rnd(0, 1)) + 0.35, style = Math.floor(R() * 4), tint = R();
    const kind = R();
    if (kind < 0.14) {
      add(cyls, x, z, w * 0.55, w * 0.55, GROUND, top, 1, 0, tint);
      add(cyls, x, z, w * 0.4, w * 0.4, top, top + w * 0.4, 4, 0, tint);
      add(boxes, x, z, 0.8, 0.8, top, top + w * 1.6, 5);
      if (near) beacon(x, top + w * 1.6, z);
    } else if (kind < 0.45) {
      // stepped
      add(boxes, x, z, w, d, GROUND, top - w * 0.9, style, ry, tint);
      add(boxes, x, z, w * 0.75, d * 0.75, top - w * 0.9, top, style, ry, tint);
      add(boxes, x, z, w * 0.45, d * 0.45, top, top + w * 0.45, 4, ry, tint);
      if (R() < 0.6) { add(boxes, x, z, 0.9, 0.9, top, top + w * 1.8, 5); if (near) beacon(x, top + w * 1.8, z); }
    } else if (kind < 0.6) {
      // twin
      const c = Math.cos(ry), s = Math.sin(ry);
      for (const k of [-1, 1]) add(boxes, x + c * k * w * 0.32, z - s * k * w * 0.32, w * 0.45, d, GROUND, top - (k > 0 ? w * 0.6 : 0), style, ry, tint);
      add(boxes, x, z, w * 0.7, d * 0.5, top - w * 1.6, top - w * 1.3, 4, ry, tint);
    } else {
      add(boxes, x, z, w, d, GROUND, top, style, ry, tint);
      add(boxes, x, z, w * 1.03, d * 1.03, top - 2.5, top + 0.5, 4, ry, tint);
      add(boxes, x + w * 0.1, z, w * 0.4, d * 0.4, top, top + w * 0.25, 5, ry, tint);
      if (R() < 0.4) { add(boxes, x - w * 0.2, z, 0.7, 0.7, top, top + w, 5); if (near) beacon(x - w * 0.2, top + w, z); }
    }
  };

  // hand-placed towers framing the view behind the foe
  const hero = [[-120, -200, 28, 40], [-170, -280, 32, 70], [175, -240, 28, 40], [60, -200, 22, -6], [95, -300, 26, 4], [250, -260, 36, 75], [-45, -300, 28, 30], [20, -440, 36, 50], [-75, -420, 30, 25], [150, -420, 34, 50], [-240, -150, 28, 35], [230, -80, 28, 45], [-220, 40, 30, 50], [210, 110, 30, 40], [260, 10, 30, 60], [-60, 240, 30, 50], [100, 280, 32, 55], [-160, 230, 28, 35], [160, 220, 26, 25]];
  for (const [x, z, w, top] of hero) tower(x, z, w, top, true);
  // a broadcast mast
  {
    const x = 200, z = -330;
    add(cyls, x, z, 5, 5, GROUND, 40, 5); add(cyls, x, z, 13, 13, 20, 30, 1); add(cyls, x, z, 14, 14, 30, 32, 4); add(cyls, x, z, 8, 8, 48, 54, 4);
    add(cyls, x, z, 2.5, 2.5, 40, 70, 5); add(boxes, x, z, 1, 1, 70, 100, 5); beacon(x, 100, z, 1.6); beacon(x, 56, z + 8);
  }

  const n = count(520, 260);
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, r = 150 + Math.pow(R(), 0.8) * 1100, x = Math.sin(a) * r, z = -Math.cos(a) * r;
    if (hero.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < 40)) continue;
    const cl = smooth(0.35, 0.7, fbm(x * 0.004 + 3, z * 0.004, 2));
    const w = rnd(16, 30) * (1 + r / 1500);
    let top = GROUND + 50 + rnd(0, 60) + cl * rnd(40, 140) + r * 0.03;
    // keep the corridor behind the foe low so the sunset shows
    const off = Math.abs(Math.atan2(x, -z) - 0.29);
    top -= (1 - smooth(0.05, 0.3, off)) * 40;
    top = Math.min(top, r * 0.2 - 10);
    if (top > -60 || r < 400) tower(x, z, w, top, r < 500 && R() < 0.5);
    else add(boxes, x, z, w * 1.3, w * 1.3, GROUND, top, Math.floor(R() * 4), 0.35);
  }

  const mat = shader({
    uniforms: { uSun: { value: SUN } },
    vertexShader: `attribute vec4 aB; varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec4 vB; varying vec3 vSz;
      void main(){
        vec3 sz = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec4 w = modelMatrix*instanceMatrix*vec4(position,1.);
        vW = w.xyz; vN = normalize(mat3(modelMatrix*instanceMatrix)*normal); vL = position*sz; vSz = sz; vB = aB;
        gl_Position = projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `${SKY} varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec4 vB; varying vec3 vSz;
      void main(){
        vec3 N = normalize(vN), V = normalize(vW-cameraPosition);
        float dist = length(vW-cameraPosition);
        float st = floor(vB.x+.5), tint = vB.y;
        vec3 base = mix(${gl(0x8a90c0)}, ${gl(0xc8a8a0)}, step(.6,tint));
        base = mix(base, ${gl(0x7090b8)}, step(tint,.25));
        float nl = dot(N, normalize(vec3(uSun.x, .35, uSun.z)));
        float lit = smoothstep(-.05,.25,nl);
        vec3 amb = mix(${gl(0x2c2e68)}, ${gl(0x5a5aa8)}, N.y*.5+.5)*.85;
        vec3 sun = vec3(1.25,.62,.38)*lit;
        vec3 c = base*(amb+sun);
        if (N.y < .5 && st < 4.5) {
          float u = vB.z > .5 ? atan(vL.z, vL.x)*vSz.x : (abs(vL.x) > vSz.x*.499 ? vL.z : vL.x);
          vec2 p = vec2(u, vW.y);
          float aa = max(fwidth(p.y), .01);
          if (st > 3.5) {
            vec3 neon = tint < .33 ? vec3(.3,.9,1.4) : tint < .66 ? vec3(1.5,.8,.35) : vec3(1.4,.45,.9);
            c = mix(c*.7, neon, step(.5, fract(vL.y/3.)));
          } else {
            vec2 cell = st < .5 ? vec2(3.,3.6) : st < 1.5 ? vec2(2.2,3.6) : st < 2.5 ? vec2(4.5,3.6) : vec2(2.6,7.2);
            vec2 g = p/cell, id = floor(g), f = fract(g);
            float fade = 1.-smoothstep(.25,.9,aa/cell.y*2.);
            vec2 m = st < .5 ? vec2(.18,.25) : st < 1.5 ? vec2(.06,.12) : st < 2.5 ? vec2(.04,.3) : vec2(.25,.08);
            float win = step(m.x,f.x)*step(f.x,1.-m.x)*step(m.y,f.y)*step(f.y,1.-m.y);
            float h = hdHash(id+tint*91.), fl = hdHash(vec2(id.y, tint*37.));
            float on = step(.62-.25*step(.7,fl), h);
            vec3 lamp = mix(vec3(1.5,1.,.5), vec3(.8,1.1,1.5), step(.8,hdHash(id*1.7+3.)))*(.6+.6*h);
            vec3 refl = citySky(reflect(V,N)*vec3(1.,.6,1.)+vec3(0.,.05,0.))*.55;
            vec3 glass = mix(refl, lamp, on);
            vec3 avg = mix(c, mix(refl, vec3(1.3,.9,.55), .4), .5);
            c = mix(avg, mix(c, glass, win), fade);
          }
        } else if (st > 4.5) c = base*.6*(amb+sun);
        // aerial perspective, thicker toward the streets
        float fog = 1.-exp(-max(dist-120.,0.)*.0011);
        fog = clamp(fog + .3*smoothstep(-30., ${GROUND.toFixed(1)}, vW.y), 0., .9);
        c = mix(c, cityHaze(V)*.8, fog);
        gl_FragColor = vec4(hdDim(c), 1.);
      }`,
  });
  const grp = new THREE.Group(); grp.rotation.y = YAW; grp.name = 'spire-city';
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
  const make = (geo, list, round) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length), a = new Float32Array(list.length * 4);
    list.forEach((b, i) => {
      M.compose(P.set(b.x, b.y0, b.z), q.setFromAxisAngle(up, b.ry), S.set(b.w, b.y1 - b.y0, b.d));
      im.setMatrixAt(i, M); a.set([b.style, b.tint, round, 0], i * 4);
    });
    geo.setAttribute('aB', new THREE.InstancedBufferAttribute(a, 4));
    im.frustumCulled = false; im.name = 'spire-city'; grp.add(im);
  };
  make(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), boxes, 0);
  make(new THREE.CylinderGeometry(1, 1, 1, 16, 1).translate(0, 0.5, 0), cyls, 1);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(2600, 48).rotateX(-Math.PI / 2), shader({
    uniforms: { uSun: { value: SUN } },
    vertexShader: 'varying vec3 vW; varying vec2 vP; void main(){ vP = position.xz; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${SKY} varying vec3 vW; varying vec2 vP;
      void main(){
        vec2 p = mat2(.94,-.34,.34,.94)*vP/60.;
        vec2 f = abs(fract(p)-.5), id = floor(p);
        float road = smoothstep(.42,.46,max(f.x,f.y));
        vec3 c = mix(${gl(0x2c2c58)}, ${gl(0x3c3a68)}, hdHash(id));
        float along = f.x > f.y ? p.y : p.x;
        float car = step(.7, fract(along*6.+uTime*.3*(f.x>f.y?1.:-1.)+hdHash(floor(p+.5))));
        c = mix(c, vec3(.9,.5,.25)*.5 + car*vec3(1.2,.9,.6), road);
        vec3 V = vW-cameraPosition; float d = length(V); V /= d;
        c = mix(c, cityHaze(V)*.85, clamp(1.-exp(-d*.0011)+.3,0.,1.));
        gl_FragColor = vec4(hdDim(c),1.);
      }`,
  }));
  ground.position.y = GROUND; ground.name = 'spire-streets'; grp.add(ground);

  // aircraft crossing the sky
  const lanes = [];
  for (let i = 0; i < count(14, 6); i++) lanes.push([rnd(-500, 500), rnd(30, 120), rnd(-700, 400), 1]);
  const pos = [], qd = [], dd = [], idx = [];
  lanes.forEach((l, i) => {
    const sp = rnd(15, 40) * (R() < 0.5 ? 1 : -1), ph = R();
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(l[0], l[1], l[2]); qd.push(x, y); dd.push(sp, ph, l[3], i % 2); }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('aQ', new THREE.Float32BufferAttribute(qd, 2)); tg.setAttribute('aD', new THREE.Float32BufferAttribute(dd, 4)); tg.setIndex(idx);
  const traffic = new THREE.Mesh(tg, shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: `attribute vec2 aQ; attribute vec4 aD; varying vec2 vQ; varying vec3 vC;
      void main(){
        vec3 p = position; float t = fract(aD.y + uTime*abs(aD.x)/800.);
        float o = (t-.5)*800.*sign(aD.x);
        if (aD.w > .5) p.x += o; else p.z += o;
        vec4 mv = modelViewMatrix*vec4(p,1.); float d = length(mv.xyz);
        float s = max(mix(1.,2.,aD.z), d*.0025);
        mv.xy += aQ*vec2(s*2.5, s);
        vC = (aD.z > .5 ? vec3(1.5,1.4,1.2)*(.4+.6*step(.5,fract(uTime*1.5+aD.y*9.))) : aD.x > 0. ? vec3(1.6,1.2,.7) : vec3(1.6,.3,.2))*sin(t*3.1416)*(1.-uDim);
        vQ = aQ; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main(){ float r = max(1.-length(vQ),0.); gl_FragColor = vec4(vC*r*r,1.); }',
  }));
  traffic.frustumCulled = false; traffic.renderOrder = 2; traffic.userData.noReflect = true; traffic.name = 'spire-traffic';
  grp.add(traffic);
  return grp;
}
