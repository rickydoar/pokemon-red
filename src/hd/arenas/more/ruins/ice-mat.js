import * as THREE from 'three';
import { QUALITY } from '../../../shared.js';
import { createReflection, reflecting } from '../../../water/reflect.js';
import { surfaceMat, glc } from './kit.js';

// aS.x surface kind, aS.y facet edge, aS.z snow cover (ice, rock) or glow gain (gem, fall).
export const I = { ice: 0, rock: 1, snow: 2, gem: 3, fall: 4, deep: 5 };

const VHEAD = 'attribute vec4 aS; varying vec4 vS; varying vec3 vNw; varying vec2 vT;';
const VERT = `vS = aS; vT = uv;
  #ifdef USE_INSTANCING
  vNw = normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal);
  #else
  vNw = normalize(mat3(modelMatrix)*objectNormal);
  #endif`;

export function iceMat(F) {
  return surfaceMat(F, {
    vertexColors: true, key: 'ruins-ice', ramp: 0.0, soft: 0.2, shade: 0xc8d8ff, amb: 1.0,
    vhead: VHEAD, vert: VERT,
    fhead: 'varying vec4 vS; varying vec3 vNw; varying vec2 vT;',
    frag: /* glsl */`
      float kind = floor(vS.x+.5);
      vec3 Nw = normalize(vNw), tN = Nw;
      vec3 Vw = normalize(cameraPosition - vHdW);
      float px = max(length(dFdx(vHdW)), length(dFdy(vHdW)));
      vec2 gx = vec2(px, 0.), gy = vec2(0., px);
      // projection that follows the face without smearing on diagonals
      vec2 hz = normalize(vec2(-Nw.z, Nw.x) + 1e-4);
      float head = floor(atan(Nw.z, Nw.x+1e-6)/1.5708+.5)*1.5708;
      vec2 ax = vec2(-sin(head), cos(head));
      vec2 uvw = abs(Nw.y) > .7 ? vHdW.xz : vec2(dot(vHdW.xz, ax), vHdW.y);
      vec4 n1 = textureGrad(uNoise, uvw*.045, gx*.045, gy*.045);
      vec4 n2 = textureGrad(uPaint, uvw*.11 + vS.w, gx*.11, gy*.11);
      vec3 alb = diffuseColor.rgb;
      float snow = 0., crack = 0., inner = 0., streak = 0.;
      float facing = max(dot(Nw, Vw), 0.);
      if (kind == 1.) {
        vec4 rk = textureGrad(uRock, uvw/16., gx/16., gy/16.);
        vec2 tl = rk.rg*2.-1.;
        float fs = tl.x*.8 + tl.y*.9;
        float st = smoothstep(-.45,-.2,fs)*.5 + smoothstep(.1,.35,fs)*.5;
        alb *= (.75+.5*rk.b)*mix(.78,1.12,st);
        alb *= 1.-rk.a*.45;
        tN = normalize(Nw + (abs(Nw.y) > .7 ? vec3(tl.x,0.,tl.y) : vec3(ax.x*tl.x, tl.y, ax.y*tl.x))*.5);
        snow = smoothstep(.0,.12, (Nw.y-.55)*3. + (n1.g-.5)*1.4 + (rk.b-.5) + (vS.z-.5)*2.);
      } else if (kind == 2.) {
        snow = 1.;
      } else {
        // vertical melt streaks and fractures seen through the surface
        vec2 par = (abs(Nw.y) > .7 ? Vw.xz : vec2(dot(Vw.xz, ax), Vw.y));
        vec4 dp = textureGrad(uCrack, (uvw - par*1.2)*vec2(.05,.035) + vS.w*.7, gx*.05, gy*.05);
        vec4 dp2 = textureGrad(uNoise, (uvw - par*3.)*.05, gx*.05, gy*.05);
        streak = textureGrad(uNoise, vec2(uvw.x*.3, uvw.y*.025) + vS.w, gx*.2, gy*.05).r;
        crack = (smoothstep(.2,.7,dp.r) + dp.a*.25)*smoothstep(.4,.6,n1.g)*(1.-smoothstep(.1,.4,px));
        inner = smoothstep(.3,.8,dp2.r*.7+dp.g*.4);
        alb *= .85 + .3*streak;
        if (kind == 0.) snow = smoothstep(.0,.1, (Nw.y-.62)*3.5 + (n1.g-.5)*1.2 + (n2.a-.5)*.6 + (vS.z-.5)*2.4);
        if (kind == 4.) {
          streak = texture2D(uNoise, vec2(vT.x*.5, vT.y*.04)).r*.6 + texture2D(uNoise, vec2(vT.x*1.3, vT.y*.08)).g*.4;
          alb *= .7 + .6*streak;
          crack = smoothstep(.62,.7,streak);
        }
      }
      vec3 snowC = ${glc(0xd4e2f4)}*(.94+.1*n2.r);
      diffuseColor.rgb = mix(alb, snowC, snow);
    `,
    fnorm: 'normal = normalize((viewMatrix*vec4(tN,0.)).xyz);',
    outc: /* glsl */`
      vec4 la = ruA(vHdW), lb = ruB(vHdW);
      float sk = ruSun(vHdW, la);
      vec3 glow = ruGlow(vHdW, la, lb);
      float ao = mix(lb.g, 1., smoothstep(2., 14., vHdW.y));
      vec3 lit = reflectedLight.indirectDiffuse*ao + reflectedLight.directDiffuse*sk + diffuseColor.rgb*glow*(.7+.3*tN.y) + ruLocal;
      float fr = 1.-facing;
      vec3 H = normalize(Vw + uSunDir);
      float sp = smoothstep(.45,.6,pow(max(dot(Nw,H),0.), 60.))*hdShadow*sk;
      vec3 col = lit;
      if (kind != 1. && kind != 2.) {
        vec3 deep = alb*alb*vec3(.5,.8,1.3);
        vec3 core = alb*vec3(.75,1.15,1.3);
        float pulse = .85+.15*sin(uTime*.9 + vHdW.y*.25 + vHdW.x*.1);
        // light caught inside the ice: deeper where it faces us, pale toward the rims
        vec3 body = lit*mix(vec3(.62,.72,.95), vec3(1.05,1.08,1.05), inner);
        body += mix(deep*.3, core*.32, inner)*(.5+.5*facing)*ao;
        body += glow*alb*.6;
        body += vec3(.45,.8,1.1)*crack*.22;
        float rim = smoothstep(.55,.9,fr);
        body += mix(alb, vec3(.6,.9,1.2), .6)*rim*.4*(.6+.4*ao);
        body += vec3(.55,.85,1.1)*vS.y*vS.y*.3;
        // stylized diagonal sheen
        float sh = fract((uvw.x*.7+uvw.y*.5)*.09 + vS.w + Vw.x*.15);
        body += vec3(.5,.75,1.)*(smoothstep(.0,.02,sh)*(1.-smoothstep(.07,.09,sh)) + smoothstep(.13,.14,sh)*(1.-smoothstep(.16,.17,sh)))*.12*(1.-abs(Nw.y));
        body += uSunCol*sp*.7;
        if (kind == 3.) {
          float facet = .55 + .7*fract(dot(Nw, vec3(3.1,5.7,7.3))*.5);
          body = lit*.3 + alb*(.3 + .9*facing*facing + inner*.4)*facet*vS.z*pulse*(1.+uExcite*.8) + mix(alb,vec3(.8,.95,1.2),.6)*(vS.y*vS.y*.6 + rim*.4)*vS.z + vec3(.5,.9,1.2)*crack*.3;
        } else if (kind == 4.) {
          float run = texture2D(uNoise, vec2(vT.x*.3, vT.y*.05 + uTime*.02)).g;
          body = lit*.7*mix(vec3(.6,.75,1.),vec3(1.),facing) + alb*(.1+.6*facing*facing)*(.6+.8*run)*(.6+.8*streak)*vS.z*(1.+uExcite*.5) + vec3(.6,.9,1.2)*(crack*.2+rim*.2) + uSunCol*sp*.6;
        } else if (kind == 5.) {
          body = lit*.75 + deep*.35 + core*inner*.1 + vec3(.3,.6,1.)*rim*.12;
        }
        col = mix(body, lit + glow*.1, snow);
      } else if (kind == 1.) {
        col = lit + vec3(.05,.12,.25)*smoothstep(.6,.9,fr)*(1.-snow);
      }
      if (snow > .5) {
        // cold blue in the shade, faint glitter
        col += vec3(.02,.05,.12)*(1.-hdLit);
        vec2 cell = floor(vHdW.xz*9. + vHdW.y*5.);
        float g = hdHash(cell + floor(Vw.xz*12.));
        col += vec3(1.,1.1,1.3)*step(.996,g)*(1.-smoothstep(.02,.06,px))*.8;
      }
      outgoingLight = ruHaze(col, vHdW);
    `,
  });
}

/** Frozen lake floor with mirror reflections, buried fractures and a frost sigil. */
export function iceFloor(F, R) {
  const refl = createReflection(0, () => true, QUALITY.k >= 1);
  const mat = surfaceMat(F, {
    key: 'ruins-ice-floor', soft: 0.3, shade: 0xc8d8ff, uniforms: refl.uniforms,
    fhead: /* glsl */`
      uniform sampler2D uRefl; uniform mat4 uReflMat; uniform float uReflOn;
      float segd(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
      // six-fold snowflake, distance to its strokes
      float flake(vec2 p, float s){
        float a = atan(p.y,p.x), r = length(p);
        float k = 1.0471976; a = mod(a + k*.5, k) - k*.5;
        vec2 q = vec2(cos(a), abs(sin(a)))*r/s;
        float d = segd(q, vec2(0.), vec2(1.,0.));
        d = min(d, segd(q, vec2(.38,0.), vec2(.56,.2)));
        d = min(d, segd(q, vec2(.62,0.), vec2(.78,.17)));
        d = min(d, segd(q, vec2(.82,0.), vec2(.92,.1)));
        d = min(d, segd(q, vec2(.2,0.), vec2(.17,.1)));
        return d*s;
      }
      float hexd(vec2 p){ p=abs(p); return max(p.x*.866+p.y*.5, p.y); }
    `,
    frag: /* glsl */`
      vec2 p = vHdW.xz; vec2 h = hallXZ(p);
      float r = length(p);
      float px = max(length(fwidth(p))*.7, .003);
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec4 la = ruA(vHdW), lb = ruB(vHdW);
      vec4 n1 = texture2D(uNoise, p*.03), n2 = texture2D(uPaint, p*.08), n3 = texture2D(uPaint, p*.31+.4);
      vec2 par = -Vw.xz/max(Vw.y,.25);
      vec2 wob = (n2.rg-.5)*.25;
      vec4 d0 = texture2D(uCrack, (p+wob)*.032);
      vec4 d1 = texture2D(uCrack, (p+wob + par*.35)*.032);
      vec4 d2 = texture2D(uCrack, (p + par*1.2)*.02 + .37);
      vec4 d3 = texture2D(uNoise, (p + par*2.5)*.04 + .1);
      vec3 deep = ${glc(0x23466e)}, mid = ${glc(0x4a84ac)}, pale = ${glc(0xb4dcf0)};
      vec3 c = mix(deep, mid, smoothstep(.25,.8,n1.r*.6+d3.g*.5));
      c *= .92 + .16*d0.g;
      c = mix(c, mid*1.15, smoothstep(.5,.9,d2.g)*.2);
      float fade = 1.-smoothstep(.15,.5,px);
      float zone = .2+.8*smoothstep(.4,.65,n1.g);
      float c1 = smoothstep(.25,.8,d0.r)*zone;
      float c2 = (d1.a*d1.a*1.2 + d2.a*d2.a*.6)*zone;
      float hair = smoothstep(.3,.9,d0.b)*smoothstep(.55,.7,n2.g)*(1.-smoothstep(.03,.1,px));
      c += pale*(c1*.3 + hair*.12)*fade + mid*c2*.3;
      // trapped bubbles
      vec2 bq = (p + par*.8)*2.2; vec2 bi = floor(bq); float bh = hdHash(bi);
      vec2 bo = fract(bq)-.5-(vec2(hdHash(bi+3.),hdHash(bi+7.))-.5)*.5;
      float bub = (1.-smoothstep(.06,.1,length(bo)*(.6+bh)))*step(.8,bh)*smoothstep(.45,.6,d3.g)*(1.-smoothstep(.03,.1,px));
      c += pale*bub*.5;
      // frost sigil etched into the court
      float sig = ruBand(flake(h, 8.5), .05, px);
      float ring = ruBand(hexd(h)-9.6, .06, px) + ruBand(hexd(h)-10.2, .03, px) + ruBand(r-1.6, .05, px);
      float ang = atan(h.y,h.x);
      float tick = ruBand((fract(ang/6.2832*36.)-.5)*r*.1745, .05, px)*step(10.6,r)*step(r,11.4);
      float etch = clamp(sig+ring+tick,0.,1.)*(.45+.55*smoothstep(.3,.7,n2.g*.6+n3.a*.5));
      c = mix(c, pale, etch*.22);
      // wind-blown frost streaks
      vec2 wq = mat2(.8,.6,-.6,.8)*p;
      float frost = smoothstep(.5,.75,texture2D(uNoise, wq*vec2(.02,.09)).r*.7 + n2.g*.4);
      c = mix(c, pale*.85, frost*.3);
      // snow banks
      float sv = lb.b + (n1.g-.5)*.5 + (n2.g-.5)*.3 + (n3.a-.5)*.15;
      float snow = smoothstep(.5,.56,sv);
      float dust = smoothstep(.25,.5,sv)*(1.-snow);
      c = mix(c, ${glc(0xcfe4f8)}, dust*.55*(.6+.4*n3.a));
      vec3 sc = ${glc(0xc8d8ee)}*(.93+.1*n2.r)*mix(.85,1.,smoothstep(.5,.7,sv));
      diffuseColor.rgb = mix(c, sc, snow);
    `,
    outc: /* glsl */`
      float sk = ruSun(vHdW, la);
      vec3 glow = ruGlow(vHdW, la, lb);
      vec3 col = reflectedLight.indirectDiffuse*lb.g + reflectedLight.directDiffuse*sk + diffuseColor.rgb*glow + ruLocal;
      float fr = pow(1.-max(Vw.y,0.), 3.);
      vec3 rc;
      if (uReflOn > .5) {
        vec4 q = uReflMat*vec4(vHdW,1.); vec2 uv = q.xy/max(q.w,1e-4);
        uv += (n2.rg-.5)*.01 + (d0.g-.5)*.008;
        rc = clamp(textureLod(uRefl, clamp(uv,.002,.998), 1.2+frost*2.).rgb, 0., 4.)/mix(vec3(1.),vec3(.28,.34,.5),uDim);
      } else {
        rc = mix(${glc(0x2a5aa8)}, ${glc(0x8cc8f0)}, smoothstep(.3,.8,n1.r))*.8 + glow*.6;
      }
      float gloss = (1.-snow)*(1.-dust*.7)*(1.-frost*.5)*(1.-etch*.6);
      col = mix(col, rc*vec3(.85,.97,1.05), clamp(.1+.55*fr, 0., .5)*gloss);
      col += ${glc(0x60c8ff)}*etch*(.08 + .06*sin(r*.6-uTime*1.5) + uExcite*.9)*(1.-snow);
      col += ${glc(0x40a0ff)}*c2*.06*(1.-snow);
      vec3 H = normalize(Vw+uSunDir);
      col += uSunCol*pow(max(H.y,0.), 80.)*.25*gloss*hdShadow*sk;
      vec2 cell = floor(p*10.);
      col += vec3(1.,1.1,1.3)*step(.997,hdHash(cell+floor(Vw.xz*10.)))*(1.-smoothstep(.02,.05,px))*(snow+dust)*.7;
      outgoingLight = ruHaze(col, vHdW);
    `,
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(R, 72).rotateX(-Math.PI / 2), mat);
  m.receiveShadow = true; m.name = 'ice-floor'; m.userData.noReflect = true;
  m.onBeforeRender = () => { if (!reflecting()) refl.attach(m); };
  return { mesh: m, refl };
}
