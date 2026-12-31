import * as THREE from 'three';
import { toon } from '../../../shared.js';
import { detailTextures } from '../../../terrain/bake.js';
import { makeField, FIELD_GLSL } from '../../rock/stone.js';

// Scenery material for both arenas. It reads the same vertex channels and light field as the
// rock kit, and adds uplight from lava, glowing fissures, obsidian and banded earth.

export { makeField, FIELD_GLSL };

export const LAVA_GLSL = /* glsl */`
vec3 mgHeat(float h){
  vec3 c = mix(vec3(.32,.025,.01), vec3(1.05,.16,.015), smoothstep(.05,.35,h));
  c = mix(c, vec3(1.75,.52,.04), smoothstep(.38,.62,h));
  return mix(c, vec3(2.6,1.45,.35), smoothstep(.7,.95,h));
}
`;

const col = (c) => ({ value: new THREE.Color().setRGB(...c) });

/**
 * under: [lavaY, reach, strength] uplight from below. veins: strength of glowing fissures in rock.
 * strata: [c0,c1,c2] band colors for earth. lift: minimum share of key light.
 */
export function sceneryMat(F, { brick = [2.2, 1.1], scale = 0.6, rockScale = 26, ring = 0, under = [0, 1, 0], underCol = [1.6, 0.45, 0.08], veins = 0, strata = [[0.4, 0.2, 0.1], [0.25, 0.12, 0.07], [0.5, 0.32, 0.16]], band = 1.6, lift = 0, amb = 1.1, rim = 0.12, shade = 0xd8dcf6, sheen = 1 } = {}) {
  const T = detailTextures();
  return toon({
    vertexColors: true, key: 'mg-scenery', ramp: 0.04, soft: 0.16, rim, shade, amb,
    uniforms: {
      ...F, uRock: { value: T.rock }, uPaint: { value: T.paint },
      uBrick: { value: new THREE.Vector4(brick[0], brick[1], ring, band) },
      uSc: { value: new THREE.Vector4(scale, 1 / rockScale, veins, lift) },
      uUnder: { value: new THREE.Vector4(...under, sheen) }, uUnderC: col(underCol),
      uSt0: col(strata[0]), uSt1: col(strata[1]), uSt2: col(strata[2]),
    },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec3 vNw;',
    vert: 'vS = aS; vNw = normalize(mat3(modelMatrix)*objectNormal);',
    fhead: FIELD_GLSL + LAVA_GLSL + `uniform vec4 uBrick; uniform vec4 uSc; uniform vec4 uUnder; uniform vec3 uUnderC; uniform vec3 uSt0; uniform vec3 uSt1; uniform vec3 uSt2;
      uniform sampler2D uRock; uniform sampler2D uPaint; varying vec4 vS; varying vec3 vNw;`,
    frag: /* glsl */`
      float kind = floor(vS.x+.5);
      vec3 Nw = normalize(vNw), tN = Nw;
      vec3 q = vHdW*uSc.x;
      float px = max(length(dFdx(vHdW)), length(dFdy(vHdW)));
      bool flat_ = abs(Nw.y) > .72;
      vec2 ax = normalize(vec2(-Nw.z, Nw.x)+1e-5);
      vec2 uvw = flat_ ? vHdW.xz : abs(Nw.x) > abs(Nw.z) ? vHdW.zy : vHdW.xy;
      vec2 gx = vec2(px,0.), gy = vec2(0.,px);
      vec4 t1 = textureGrad(uNoise, uvw*uSc.x*.08+vS.w, gx*uSc.x*.08, gy*uSc.x*.08);
      vec4 pt = textureGrad(uPaint, uvw*uSc.x*.18+vS.w, gx*uSc.x*.18, gy*uSc.x*.18);
      vec3 alb = diffuseColor.rgb;
      float vein = 0.;
      if (kind < 2.5 || kind > 8.5) {
        alb *= (.9+.2*t1.r)*(.92+.16*pt.r)*(1.+vS.y*.22);
        alb *= mix(vec3(.92,.92,1.06), vec3(1.06,1.02,.97), smoothstep(-.3,.8,Nw.y));
      }
      if (kind == 1. || kind == 9.) {
        float det = vS.z;
        // two fixed projections keep the texture from swimming over curved faces
        vec2 wts = abs(Nw.xz); wts = wts*wts; wts = wts*wts; wts /= (wts.x+wts.y+1e-4);
        float top = smoothstep(.6,.8,abs(Nw.y));
        vec4 r;
        if (top > .5) r = textureGrad(uRock, vHdW.xz*uSc.y, gx*uSc.y, gy*uSc.y);
        else {
          r = vec4(0.);
          if (wts.x > .05) r += textureGrad(uRock, vHdW.zy*uSc.y, gx*uSc.y, gy*uSc.y)*wts.x;
          if (wts.y > .05) r += textureGrad(uRock, vHdW.xy*uSc.y+.37, gx*uSc.y, gy*uSc.y)*wts.y;
          r /= max((wts.x > .05 ? wts.x : 0.)+(wts.y > .05 ? wts.y : 0.), 1e-3);
        }
        vec2 tl = r.rg*2.-1.;
        float fs = tl.x*.8+tl.y*.9, fstep = smoothstep(-.45,-.2,fs)*.5+smoothstep(.1,.35,fs)*.5;
        if (kind == 9.) {
          float warp = textureLod(uNoise, vHdW.xz/60., 0.).r + (t1.g-.5)*.12;
          float sy = vHdW.y/uBrick.w + warp*1.6 + (r.b-.5)*.25;
          float layer = floor(sy), f = fract(sy), lh = hdHash(vec2(layer,3.7));
          vec3 sc = lh < .38 ? uSt0 : lh < .72 ? uSt1 : uSt2;
          sc *= .82+.3*f;
          float fine = .5+.5*sin(sy*19.+t1.r*3.);
          sc *= 1.-.08*fine*(1.-smoothstep(.02,.08,px/uBrick.w));
          alb = mix(alb, sc*alb*2.2, 1.-top*.8);
          tl.y += (smoothstep(.85,.97,f)*.7-(1.-smoothstep(0.,.14,f))*.6)*(1.-top);
        }
        alb *= mix(1., .78+.44*r.b, det);
        alb = mix(alb, alb*vec3(.6,.56,.68), clamp(r.a*.7*det,0.,1.));
        alb *= mix(vec3(1.), mix(vec3(.76,.74,.88), vec3(1.12,1.08,1.03), mix(fstep, clamp(fs+.5,0.,1.), .35)), det);
        vec3 tilt = top > .5 ? vec3(tl.x,0.,tl.y) : vec3(ax.x*tl.x, tl.y, ax.y*tl.x);
        tN = normalize(Nw+tilt*.6*max(det,.3));
        if (uSc.z > 0. && kind == 1.) {
          vec2 vu = (flat_ ? vHdW.xz : vec2(vHdW.x*.7+vHdW.z*.7, vHdW.y*.6))*uSc.y*1.3;
          float cr = textureGrad(uPaint, vu, gx*uSc.y*1.3, gy*uSc.y*1.3).b;
          float mask = smoothstep(.58,.72,textureLod(uNoise, vHdW.xz*.02+vHdW.y*.03, 0.).g);
          vein = smoothstep(.75,.97,cr)*mask*uSc.z*step(.2,det);
        }
      } else if (kind == 2.) {
        vec2 b = flat_ ? q.xz : vec2(abs(Nw.x) > abs(Nw.z) ? q.z : q.x, q.y);
        if (uBrick.z > 0. && !flat_) b = vec2(atan(vHdW.z, vHdW.x)*uBrick.z*uSc.x, q.y);
        b /= uBrick.xy;
        float row = floor(b.y); b.x += mod(row,2.)*.5+hdHash(vec2(row,3.))*.3;
        vec2 id = floor(b), fr = fract(b), e = min(fr,1.-fr)*uBrick.xy; float ed = min(e.x,e.y);
        float aa = max(px*uSc.x,1e-4), fade = 1.-smoothstep(.08,.3,aa);
        alb *= .88+.24*hdHash(id+7.);
        alb *= 1.+(1.-smoothstep(.03,.14,ed))*.1*fade;
        alb *= 1.-.42*(1.-smoothstep(.03-aa*.5,.03+aa,ed))*fade;
      }
      diffuseColor.rgb = alb;
    `,
    fnorm: 'normal = normalize((viewMatrix*vec4(tN,0.)).xyz);',
    outc: /* glsl */`
      vec4 fld = rkField(vHdW);
      float sunK = max(rkSun(vHdW,fld), uSc.w);
      vec3 Vw = normalize(cameraPosition-vHdW);
      vec3 extra = rkFire(vHdW,fld)*(.8+.2*tN.y)+rkExtra(vHdW,tN);
      float hy = max(vHdW.y-uUnder.x, 0.);
      if (uUnder.z > 0.) {
        float fl = .8+.2*sin(uTime*1.7+vHdW.x*.4+vHdW.z*.3)+.1*sin(uTime*3.1+vHdW.z*.8);
        float facing = clamp(.75-tN.y*.6, .15, 1.2);
        extra += uUnderC*uUnder.z*exp(-hy/uUnder.y)*facing*fl*(1.+uExcite*.5);
      }
      outgoingLight = reflectedLight.indirectDiffuse+reflectedLight.directDiffuse*sunK+diffuseColor.rgb*extra;
      float ndv = max(dot(Nw,Vw),0.), fr1 = 1.-ndv;
      if (vein > 0.) {
        float reach = exp(-hy/(uUnder.y*2.5));
        outgoingLight += mgHeat(.45+.25*sin(uTime*1.5-vHdW.y*.5+vHdW.x*.2))*vein*(.15+reach)*(1.+uExcite);
      }
      if (kind == 3.) {
        vec3 H = normalize(Vw+uSunDir);
        float s = pow(max(dot(Nw,H),0.), 28.);
        float sh = smoothstep(-.4,.9,Nw.y+.35*sin(vHdW.y*1.3+vHdW.x*.7+vHdW.z*.5));
        outgoingLight = outgoingLight*.75+diffuseColor.rgb*(.22+.4*sh)*uUnder.w+(diffuseColor.rgb*.6+.4)*smoothstep(.3,.6,s)*.6*max(sunK,.4)+diffuseColor.rgb*fr1*fr1*.5*uUnder.w;
      } else if (kind == 4.) {
        outgoingLight = diffuseColor.rgb*(1.8+1.2*ndv*ndv)*(.93+.07*sin(uTime*4.+vHdW.x*2.+vHdW.z))*(1.+uExcite*.6);
      } else if (kind == 5.) {
        vec2 lp = (vHdW.xz+vHdW.y*.8)*.3;
        float a = texture2D(uPaint, lp*.5+vec2(0.,uTime*.03)).b, b = texture2D(uNoise, lp*.6-uTime*.03).r;
        outgoingLight = mgHeat(.35+a*.5+b*.3)*(.9+.1*sin(uTime*2.+b*6.))*(1.+uExcite*.5);
      } else if (kind == 7.) {
        float pulse = .88+.12*sin(uTime*1.6+vHdW.x*.3+vHdW.z*.2);
        outgoingLight = outgoingLight*.35+diffuseColor.rgb*(.75+.7*ndv*ndv+vS.y*.8)*pulse*(1.+uExcite*.7);
      } else if (kind == 8.) {
        vec3 R = reflect(-Vw,Nw);
        float streak = smoothstep(.55,.7,textureLod(uNoise, vec2(R.x*.8+R.z*.6, R.y*.25+vS.w), 0.).r);
        float edge = smoothstep(.45,.8,fr1);
        outgoingLight += (uAmbSky*.5+uSunCol*.12*sunK)*streak*.5*uUnder.w + (uAmbSky+uUnderC*.25*uUnder.z)*edge*.45*uUnder.w;
        outgoingLight += diffuseColor.rgb*vS.y*.6+uAmbSky*vS.y*.25;
      }
      outgoingLight = rkHaze(outgoingLight, vHdW);
    `,
  });
}

/** Floor material. `frag` sets diffuseColor, `sheen` and `glowC`. */
export function floorMat(F, key, frag, { uniforms = {}, head = '', amb = 1.1, shade = 0xd8dcf6 } = {}) {
  const T = detailTextures();
  return toon({
    key, soft: 0.3, amb, shade, uniforms: { ...F, uPaint: { value: T.paint }, uRock: { value: T.rock }, ...uniforms },
    fhead: FIELD_GLSL + LAVA_GLSL + 'uniform sampler2D uPaint; uniform sampler2D uRock;\n' + head, frag,
    outc: /* glsl */`{
      vec4 fld = rkField(vHdW); float sk = rkSun(vHdW,fld);
      vec3 fire = rkFire(vHdW,fld);
      outgoingLight = reflectedLight.indirectDiffuse+reflectedLight.directDiffuse*sk+diffuseColor.rgb*(fire+rkExtra(vHdW,vec3(0.,1.,0.)));
      vec3 Vw = normalize(cameraPosition-vHdW);
      float fr = pow(1.-max(Vw.y,0.), 4.);
      outgoingLight += sheen*fr*(uAmbSky*.3+fire*.5);
      outgoingLight = rkHaze(outgoingLight+glowC, vHdW); }
    `,
  });
}
