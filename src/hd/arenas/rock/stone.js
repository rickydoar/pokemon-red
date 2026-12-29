import * as THREE from 'three';
import { clamp, smooth } from '../../../core.js';
import { toon } from '../../shared.js';
import { detailTextures } from '../../terrain/bake.js';

// Shared lighting field and stone material for the Pewter Gym hall and the rock stadium.

export const MAX_BEAMS = 8;

/**
 * Per-scene lighting extras shared by every material in a scene.
 * fires: [{x,y,z,r,i}] baked into a top-down field. pools: [{x,z,r,i}] spots of sunlight on the ground.
 * shade: [base, y0, y1, top] share of sunlight reaching scenery by height.
 * beams: [{a:[x,y,z], b:[x,y,z], w}] shafts that light whatever they cross.
 * back: { pos, col, r } a broad glow source (the breach) that rims nearby stone.
 */
export function makeField({ fires = [], pools = [], beams = [], half = 48, shade = [1, 0, 1, 1], fireCol = [1.0, 0.42, 0.12], haze = [0, 0, 0, 0], hazeCol = [0.5, 0.45, 0.6], yRange = 30, fireH = 7, wobble = 0, back = null, beamCol = [1, 0.8, 0.55] } = {}) {
  const N = 128, data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = ((i + 0.5) / N * 2 - 1) * half, z = ((j + 0.5) / N * 2 - 1) * half;
    let f = 0, wy = 0, w = 0, p = 0;
    for (const L of fires) {
      const dx = x - L.x, dz = z - L.z, d2 = (dx * dx + dz * dz) / (L.r * L.r); if (d2 >= 1) continue;
      const v = (1 - d2) ** 2 * (L.i ?? 1); f += v; wy += L.y * v * v; w += v * v;
    }
    for (const L of pools) { const d = Math.hypot((x - L.x) / (L.sx ?? 1), z - L.z) / L.r; if (d < 1) p = Math.max(p, smooth(1, L.core ?? 0.55, d) * (L.i ?? 1)); }
    const o = (j * N + i) * 4;
    data[o] = clamp(f / 2, 0, 1) * 255; data[o + 1] = clamp(w ? wy / w / yRange : 0, 0, 1) * 255; data[o + 2] = clamp(p, 0, 1) * 255; data[o + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const bA = [], bD = [];
  for (let i = 0; i < MAX_BEAMS; i++) {
    const b = beams[i];
    if (!b) { bA.push(new THREE.Vector4(0, -1e4, 0, 0)); bD.push(new THREE.Vector4(0, 1, 0, 1)); continue; }
    const a = new THREE.Vector3(...b.a), d = new THREE.Vector3(...b.b).sub(a), len = d.length(); d.normalize();
    bA.push(new THREE.Vector4(a.x, a.y, a.z, b.w)); bD.push(new THREE.Vector4(d.x, d.y, d.z, len));
  }
  const col = (c) => ({ value: new THREE.Color().setRGB(...c) });
  return {
    uField: { value: t }, uFieldK: { value: new THREE.Vector4(0.5 / half, yRange, fireH, wobble) },
    uShade: { value: new THREE.Vector4(...shade) }, uFireCol: col(fireCol),
    uHaze: { value: new THREE.Vector4(...haze) }, uHazeC: col(hazeCol),
    uBeamA: { value: bA }, uBeamD: { value: bD }, uBeamC: col(beamCol),
    uBack: { value: back ? new THREE.Vector4(...back.pos, back.r) : new THREE.Vector4(0, 0, 0, 0) }, uBackC: col(back ? back.col : [0, 0, 0]),
    uExcite: { value: 0 },
  };
}

export const FIELD_GLSL = /* glsl */`
uniform sampler2D uField; uniform vec4 uFieldK; uniform vec4 uShade; uniform vec3 uFireCol; uniform vec4 uHaze; uniform vec3 uHazeC; uniform float uExcite;
uniform vec4 uBeamA[${MAX_BEAMS}]; uniform vec4 uBeamD[${MAX_BEAMS}]; uniform vec3 uBeamC; uniform vec4 uBack; uniform vec3 uBackC;
vec4 rkField(vec3 w){ return textureLod(uField, w.xz*uFieldK.x + .5, 0.); }
float rkSun(vec3 w, vec4 f){
  float n = textureLod(uNoise, w.xz*.012 + w.y*.01, 0.).r - .5;
  return max(mix(uShade.x, uShade.w, smoothstep(uShade.y, uShade.z, w.y + n*uFieldK.w)), f.b*(1.-smoothstep(4.,14.,w.y)));
}
vec3 rkFire(vec3 w, vec4 f){
  float dy = (w.y - f.g*uFieldK.y)/uFieldK.z;
  float fl = .85 + .15*sin(uTime*9. + w.x*.7 + w.z*.4)*sin(uTime*5.3 + w.z*.9);
  return uFireCol * f.r*2. * exp(-dy*dy) * fl * (1. + uExcite*.6);
}
vec3 rkExtra(vec3 w, vec3 n){
  vec3 c = vec3(0.);
  for (int i = 0; i < ${MAX_BEAMS}; i++) {
    vec4 A = uBeamA[i]; if (A.w <= 0.) break;
    vec4 D = uBeamD[i]; vec3 q = w - A.xyz; float t = dot(q, D.xyz);
    float d = length(q - D.xyz*t)/A.w;
    float m = (1.-smoothstep(.45,1.15,d)) * step(0.,t) * (1.-smoothstep(D.w, D.w+A.w*2., t));
    c += uBeamC*m*(.25+.75*smoothstep(-.2,.4,dot(n,-D.xyz)));
  }
  if (uBack.w > 0.) {
    vec3 L = uBack.xyz - w; float d = length(L); L /= max(d,1e-3);
    float a = max(1.-d/uBack.w, 0.);
    c += uBackC*a*a*(.12+.88*smoothstep(-.1,.6,dot(n,L)));
  }
  return c;
}
vec3 rkHaze(vec3 c, vec3 w){
  vec3 v = w - cameraPosition; float d = length(v);
  float h = (1.-exp(-max(d-uHaze.x,0.)*uHaze.y)) * (1.-smoothstep(0., max(uHaze.z,1.), w.y)*.5);
  vec3 hc = uHazeC;
  if (uBack.w > 0.) hc += uBackC*.35*pow(max(dot(v/max(d,1e-3), normalize(uBack.xyz-cameraPosition)),0.), 8.);
  return mix(c, hc, min(h, uHaze.w));
}
`;

export function stoneMat(F, { brick = [1.6, 0.8], strata = 1, scale = 1, ring = false, rockScale = 24, moss = 0, lift = 0 } = {}) {
  const T = detailTextures();
  return toon({
    vertexColors: true, key: 'rk-stone2', ramp: 0.04, soft: 0.16, rim: 0.12, shade: 0xd8dcf6, amb: 1.1,
    uniforms: { ...F, uBrick: { value: new THREE.Vector4(brick[0], brick[1], strata, ring ? 1 : 0) }, uSc: { value: new THREE.Vector3(scale, 1 / rockScale, moss) }, uLift: { value: lift }, uRock: { value: T.rock }, uPaint: { value: T.paint } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec3 vNw;',
    vert: 'vS = aS; vNw = normalize(mat3(modelMatrix)*objectNormal);',
    fhead: FIELD_GLSL + 'uniform vec4 uBrick; uniform vec3 uSc; uniform float uLift; uniform sampler2D uRock; uniform sampler2D uPaint; varying vec4 vS; varying vec3 vNw;',
    frag: /* glsl */`
      float kind = floor(vS.x+.5);
      vec3 Nw = normalize(vNw), tN = Nw;
      vec3 q = vHdW*uSc.x;
      vec3 dPx = dFdx(vHdW), dPy = dFdy(vHdW);
      float px = max(length(dPx), length(dPy));
      vec2 uvw = abs(Nw.y) > .75 ? vHdW.xz : abs(Nw.x) > abs(Nw.z) ? vHdW.zy : vHdW.xy;
      vec4 t1 = texture2D(uNoise, uvw*uSc.x*.08 + vS.w);
      vec4 pt = textureGrad(uPaint, uvw*uSc.x*.18 + vS.w, vec2(px,0.)*uSc.x*.18, vec2(0.,px)*uSc.x*.18);
      vec3 alb = diffuseColor.rgb;
      if (kind < 2.5) {
        alb *= .92 + .16*t1.r;
        alb *= .93 + .14*pt.r;
        alb *= mix(vec3(.9,.91,1.06), vec3(1.06,1.02,.96), smoothstep(-.3,.8,Nw.y));
        alb *= 1. + vS.y*.2;
      }
      if (kind == 1.) {
        float top = smoothstep(.6,.8,abs(Nw.y));
        float head = atan(Nw.z, Nw.x+1e-6)/.7853982, k0 = floor(head), kf = head-k0;
        float kb = smoothstep(.4,.6,kf+(t1.g-.5)*.3);
        vec3 tilt = vec3(0.); vec2 t2 = vec2(0.); float val = 0., crack = 0., ws = 0.;
        for (int i = 0; i < 3; i++) {
          float wi = i == 0 ? (1.-kb)*(1.-top) : i == 1 ? kb*(1.-top) : top;
          if (wi < .01) continue;
          float kk = mod(k0+float(i), 4.), an = kk*.7853982; vec2 ax = vec2(-sin(an), cos(an));
          vec2 uv = i < 2 ? vec2(dot(vHdW.xz,ax), vHdW.y)+kk*7.3 : vHdW.xz;
          vec4 r = textureGrad(uRock, uv*uSc.y, vec2(px,0.)*uSc.y, vec2(0.,px)*uSc.y);
          vec2 tl = r.rg*2.-1.;
          tilt += (i < 2 ? vec3(ax.x*tl.x, tl.y, ax.y*tl.x) : vec3(tl.x,0.,tl.y))*wi;
          t2 += tl*wi; val += r.b*wi; crack += r.a*wi; ws += wi;
        }
        ws = 1./max(ws,1e-3); tilt *= ws; t2 *= ws; val *= ws; crack *= ws;
        float det = vS.z;
        // strata wrap around every face
        float warp = textureLod(uNoise, vHdW.xz/70., 0.).r;
        float sy = q.y*.3 + warp*.9 + dot(q.xz, vec2(.02,.012)) + (val-.5)*.12;
        float layer = floor(sy), f = fract(sy), lh = hdHash(vec2(layer,3.7)), lh2 = hdHash(vec2(layer,9.1));
        float side = 1.-top;
        float strat = uBrick.z*side*(.35+.65*lh)*(.4+.6*det);
        vec3 rc = alb*mix(vec3(.93,.95,1.06), vec3(1.08,1.,.9), smoothstep(.2,.8,lh2)*uBrick.z);
        rc *= mix(1., .86+.24*f, strat);
        tilt.y += (smoothstep(.86,.96,f)*.6 - (1.-smoothstep(0.,.12,f))*.5)*strat;
        rc *= mix(1., .78+.44*val, det);
        float seam = (1.-smoothstep(0., .03+px*uSc.x*.3, min(f,1.-f)))*strat;
        rc = mix(rc, rc*vec3(.6,.56,.68), clamp(crack*.7*det + seam*.5, 0., 1.));
        float fs = t2.x*.8 + t2.y*.9;
        float fstep = smoothstep(-.45,-.2,fs)*.5 + smoothstep(.1,.35,fs)*.5;
        rc *= mix(vec3(1.), mix(vec3(.74,.73,.86), vec3(1.12,1.08,1.02), mix(fstep, clamp(fs+.5,0.,1.), .35)), det);
        tN = normalize(Nw + tilt*.6*max(det,.3));
        if (uSc.z > 0.) {
          float mv = (Nw.y-.8)*5. + (t1.g-.5)*1.5 + (val-.5)*1.5 + (uSc.z-.5)*3.;
          float mm = smoothstep(0.,.15,mv)*step(.5,det);
          rc = mix(rc, mix(vec3(.07,.2,.04), vec3(.26,.42,.06), clamp(fstep*.6+pt.r*.5,0.,1.)), mm);
          tN = normalize(mix(tN, Nw+vec3(0.,.6,0.), mm*.7));
        }
        alb = rc;
      } else if (kind == 2.) {
        vec2 b = abs(Nw.y) > .7 ? q.xz : vec2(abs(Nw.x) > abs(Nw.z) ? q.z : q.x, q.y);
        if (uBrick.w > 0. && abs(Nw.y) < .7) b = vec2(atan(vHdW.z, vHdW.x)*30.*uSc.x, q.y);
        b /= uBrick.xy;
        float row = floor(b.y); b.x += mod(row,2.)*.5 + hdHash(vec2(row,3.))*.3;
        vec2 id = floor(b), fr = fract(b);
        vec2 e = min(fr, 1.-fr)*uBrick.xy; float ed = min(e.x,e.y);
        float aa = max(px*uSc.x, 1e-4), fade = 1.-smoothstep(.08,.3,aa);
        alb *= .9 + .2*hdHash(id+7.);
        alb *= 1. + (1.-smoothstep(.03,.14,ed))*.1*fade;
        alb *= 1.-.42*(1.-smoothstep(.03-aa*.5, .03+aa, ed))*fade;
      }
      diffuseColor.rgb = alb;
    `,
    fnorm: 'normal = normalize((viewMatrix*vec4(tN,0.)).xyz);',
    outc: /* glsl */`
      vec4 fld = rkField(vHdW);
      float sunK = max(rkSun(vHdW, fld), uLift);
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 extra = rkFire(vHdW, fld)*(.8+.2*tN.y) + rkExtra(vHdW, tN);
      outgoingLight = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse*sunK + diffuseColor.rgb*extra;
      if (kind == 3.) {
        vec3 H = normalize(Vw + uSunDir);
        float s = pow(max(dot(Nw,H),0.), 28.), fr = 1.-max(dot(Nw,Vw),0.);
        float sheen = smoothstep(-.3,.9,Nw.y + .3*sin(vHdW.y*1.3+vHdW.x));
        outgoingLight = outgoingLight*.8 + diffuseColor.rgb*(.2 + .35*sheen) + (diffuseColor.rgb*.6+.4)*smoothstep(.3,.6,s)*.6*max(sunK,.3) + diffuseColor.rgb*fr*fr*.45;
      } else if (kind == 4.) {
        float c = max(dot(Nw,Vw),0.);
        outgoingLight = diffuseColor.rgb*(1.8+1.2*c*c)*(.92+.08*sin(uTime*5.+vHdW.x*2.+vHdW.z)) * (1.+uExcite*.6);
      } else if (kind == 5.) {
        vec2 lp = (vHdW.xz + vHdW.y*.8)*.35;
        float a = texture2D(uNoise, lp + vec2(0., uTime*.05)).b, b = texture2D(uNoise, lp*1.7 - uTime*.04).r;
        float hot = smoothstep(.3,.8,a*.6+b*.6);
        outgoingLight = mix(vec3(.9,.12,.02), vec3(3.2,1.3,.25), hot)*(.85+.15*sin(uTime*2.+b*6.))*(1.+uExcite*.5);
      } else if (kind == 7.) {
        float c = max(dot(Nw,Vw),0.);
        float pulse = .85+.15*sin(uTime*1.3+vHdW.x*.3+vHdW.z*.2);
        outgoingLight = outgoingLight*.4 + diffuseColor.rgb*(.5+1.1*c*c + vS.y*.9)*pulse*(1.+uExcite*.8);
      }
      outgoingLight = rkHaze(outgoingLight, vHdW);
    `,
  });
}

export function signMesh(tex, w) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, w * 160 / 1024), toon({ map: tex, key: 'rk-sign', outc: 'outgoingLight = max(outgoingLight, diffuseColor.rgb*.9);' }));
}
