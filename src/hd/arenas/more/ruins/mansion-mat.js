import * as THREE from 'three';
import { shader } from '../../../shared.js';
import { surfaceMat, glc, YAW } from './kit.js';
import { PREMUL } from './fx.js';

// aS.x kind, aS.y sway (cloth), aS.z wear (masonry, wood), rust (metal), gain (glow, fluid, screen), aS.w seed.
export const M = { stone: 0, plaster: 1, brick: 2, wood: 3, metal: 4, glow: 5, fluid: 6, cloth: 7, paper: 8, screen: 9, lamp: 10 };

export const C = {
  plaster: 0xc8b49a, plaster2: 0xb4a48e, wall: 0x8a9a86, stone: 0xb8ae9e, stoneDark: 0x8a8078, brick: 0xa8644a,
  wood: 0x7a4a32, woodDark: 0x55342a, woodLight: 0x9a6a44, char: 0x3a3034,
  brass: 0xc89a48, copper: 0xb07050, iron: 0x4e5062, steel: 0x8a94a0, enamel: 0x8e948e,
  red: 0x8e2e3a, redDark: 0x5e2232, paper: 0xe8dcc0,
  fluid: 0xa860ff, fluid2: 0x48c8a8, fluid3: 0xe070c0, amber: 0xffb050,
};

const FLICK = `float flick(float s){ return mix(1., .25+.75*step(.4, hdHash(vec2(floor(uTime*12.), s*31.))), step(.6, sin(uTime*.8+s*20.)*sin(uTime*.37+s*7.)+.3)); }`;

export function mansionMat(F) {
  return surfaceMat(F, {
    vertexColors: true, key: 'ruins-mansion', ramp: 0.03, soft: 0.16, rim: 0.08, shade: 0xd8d0f0, amb: 1.1,
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec3 vNw; varying vec2 vT;',
    vert: `vS = aS; vT = uv; vNw = normalize(mat3(modelMatrix)*objectNormal);
      if (aS.x > 6.5 && aS.x < 7.5 && aS.y > 0.) {
        float ph = aS.w*6.28 + transformed.x*.4 + transformed.z*.3;
        float g = .6 + .4*sin(uTime*.7+ph*.3);
        vec3 o = vec3(sin(uTime*1.6+ph+transformed.y*.5), 0., cos(uTime*1.3+ph*1.3+transformed.y*.4))*.35*g;
        o += vec3(uWind.x, 0., uWind.y)*.3*g;
        transformed += o*aS.y;
      }`,
    fhead: 'varying vec4 vS; varying vec3 vNw; varying vec2 vT;\n' + FLICK,
    frag: /* glsl */`
      float kind = floor(vS.x+.5);
      vec3 Nw = normalize(vNw);
      vec3 Vw = normalize(cameraPosition - vHdW);
      float px = max(length(dFdx(vHdW)), length(dFdy(vHdW)));
      vec2 gx = vec2(px,0.), gy = vec2(0.,px);
      vec2 hp = hallXZ(vHdW.xz), hn = hallXZ(Nw.xz);
      bool topF = abs(Nw.y) > .7;
      vec2 uvw = topF ? hp : vec2(abs(hn.x) > abs(hn.y) ? hp.y : hp.x, vHdW.y);
      vec4 n1 = textureGrad(uNoise, uvw*.06, gx*.06, gy*.06);
      vec4 n2 = textureGrad(uPaint, uvw*.16 + vS.w, gx*.16, gy*.16);
      vec4 la = ruA(vHdW), lb = ruB(vHdW);
      vec3 alb = diffuseColor.rgb;
      float wear = vS.z, moss = 0., soot = 0.;
      float fade = 1.-smoothstep(.06,.25,px);
      if (kind < 2.5) {
        alb *= (.88+.24*n1.r)*(.92+.16*n2.r);
        float brickOn = kind == 2. ? 1. : 0.;
        if (kind == 1.) {
          // faded damask stripes, then plaster fallen away to bare brick
          vec2 dm = vec2(uvw.x*.9, uvw.y*.6);
          float stripe = smoothstep(.45,.5,abs(fract(dm.x)-.5)*2.);
          vec2 dq = fract(vec2(dm.x, dm.y + floor(dm.x)*.5))-.5;
          float motif = 1.-smoothstep(.16,.2,abs(dq.x)*1.3+abs(dq.y));
          alb *= 1. - (stripe*.08 + motif*.1)*fade*(topF ? 0. : 1.);
          float peel = textureGrad(uNoise, uvw*.11+.3, gx*.11, gy*.11).g*.75 + n2.g*.35 + (wear-.5)*.6 + (1.-smoothstep(0.,3.,vHdW.y))*.12;
          brickOn = smoothstep(.72,.74,peel);
          alb *= 1. - .3*smoothstep(.69,.72,peel)*(1.-brickOn);
          alb = mix(alb, ${glc(0x9a6a58)}, brickOn);
        }
        if (brickOn > 0.) {
          vec2 sz = vec2(1.1,.5);
          vec2 b = uvw/sz; float row = floor(b.y); b.x += mod(row,2.)*.5;
          vec2 id = floor(b), f = fract(b); vec2 e = min(f,1.-f)*sz; float ed = min(e.x,e.y);
          float aa = max(px,.005);
          vec3 bc = alb*(.8+.4*hdHash(id+7.));
          bc = mix(bc, ${glc(0x8a8070)}*.8, (1.-smoothstep(.03,.03+aa*1.5,ed))*fade*.8);
          alb = mix(alb, bc, brickOn);
        }
        if (kind == 0.) {
          vec4 cr = textureGrad(uCrack, uvw*.07+vS.w, gx*.07, gy*.07);
          alb *= 1.-.45*smoothstep(.3,.8,cr.r)*wear*fade;
        }
        // rain streaks and soot
        float st = textureGrad(uNoise, vec2(uvw.x*.25, uvw.y*.02), gx*.2, gy*.02).r;
        alb *= mix(1., .78+.3*st, topF ? 0. : .8);
        soot = smoothstep(.55,.8,n1.g*.8+n2.g*.3)*wear;
        alb = mix(alb, alb*vec3(.35,.32,.36), soot*.7);
        moss = smoothstep(.55,.62, (topF ? .25 : 0.) + lb.b*.4 + (n1.g-.5)*.6 + (n2.a-.5)*.25 + (1.-smoothstep(0.,2.5,vHdW.y))*.3 - (1.-wear)*.3);
      } else if (kind == 3.) {
        float gr = textureGrad(uNoise, vec2(vT.x*.08, vT.y*1.4)+vS.w, gx*.3, gy*.3).r;
        float gr2 = textureGrad(uPaint, vec2(vT.x*.2, vT.y*.9)+vS.w, gx*.4, gy*.4).r;
        alb *= .8+.3*gr+.15*gr2;
        soot = smoothstep(.5,.75,n1.g*.8+n2.g*.3+(wear-.5)*.5);
        alb = mix(alb, vec3(.05,.04,.045)*(.7+.6*gr2), soot*.85);
        moss = smoothstep(.6,.66, (topF ? .3 : 0.) + lb.b*.4 + (n1.r-.5)*.6 + (n2.a-.5)*.25);
      } else if (kind == 4.) {
        float rust = smoothstep(.6,.8,n2.g*.5+n1.r*.5+n2.a*.2+(wear-.5)*.5);
        alb = mix(alb*(.9+.2*n2.r), ${glc(0x7a5040)}*(.7+.5*n2.a), rust*.55);
        soot = rust;
      } else if (kind == 7.) {
        alb *= .85+.25*n2.r;
        alb *= .9+.1*sin(vT.x*9.);
      } else if (kind == 8.) {
        float ln = step(.55,fract(vT.y*14.))*step(abs(fract(vT.x)-.5),.35);
        alb *= (1.-ln*.18*fade)*(.9+.15*n2.g);
      }
      alb = mix(alb, mix(${glc(0x3c6a2c)}, ${glc(0x7a9a3a)}, n2.a*.7+n1.r*.4), moss);
      diffuseColor.rgb = alb;
    `,
    outc: /* glsl */`
      float sk = ruSun(vHdW, la);
      vec3 glow = ruGlow(vHdW, la, lb);
      float ao = mix(lb.g, 1., smoothstep(3., 12., vHdW.y));
      vec3 col = reflectedLight.indirectDiffuse*ao + reflectedLight.directDiffuse*sk + diffuseColor.rgb*glow*(.75+.25*Nw.y) + ruLocal;
      float facing = abs(dot(Nw,Vw)), fr = 1.-facing;
      if (kind == 4.) {
        vec3 H = normalize(Vw+uSunDir);
        float s = smoothstep(.35,.6,pow(max(dot(Nw,H),0.),30.));
        float sheen = smoothstep(-.2,.9,Nw.y+.35*sin(vHdW.y*2.1+vHdW.x*1.3));
        float clean = 1.-soot*.8;
        col = col*.85 + (diffuseColor.rgb*(.08+.3*sheen) + (diffuseColor.rgb*.6+.4)*s*.6*max(sk,.25)*hdShadow + diffuseColor.rgb*fr*fr*.35 + glow*diffuseColor.rgb*.8)*clean;
      } else if (kind == 5.) {
        col = diffuseColor.rgb*vS.z*(1.2+.8*facing*facing)*(1.+uExcite*.5);
      } else if (kind == 10.) {
        col = diffuseColor.rgb*vS.z*(1.+.8*facing)*flick(vS.w)*(1.+uExcite*.5) + col*.2;
      } else if (kind == 6.) {
        // churning culture fluid with rising bubbles
        vec2 q = topF ? vHdW.xz*.5 : vec2(vT.x, vHdW.y);
        float sw = texture2D(uNoise, q*vec2(.3,.12) + vec2(uTime*.02, -uTime*.05)).r;
        float sw2 = smoothstep(.55,.8,texture2D(uNoise, q*vec2(.6,.15) + vec2(-uTime*.03, -uTime*.08)).g);
        vec2 bq = q*vec2(3.,2.) - vec2(0., uTime*1.2); vec2 bi = floor(bq);
        float bh = hdHash(bi+vS.w*10.);
        vec2 bo = fract(bq)-.5; bo.x += sin(uTime*3.+bh*20.)*.15;
        float bub = topF ? 0. : (1.-smoothstep(.08,.14,length(bo)))*step(.7,bh);
        float depth = topF ? .8 : .3+.9*facing*facing;
        col = diffuseColor.rgb*(.5+.6*sw)*depth*vS.z*(1.+uExcite*.6);
        col += mix(diffuseColor.rgb, vec3(1.), .4)*(sw2*.18*facing + bub*.7)*vS.z;
        col += diffuseColor.rgb*smoothstep(.6,.95,fr)*.5*vS.z;
      } else if (kind == 9.) {
        vec2 q = vT;
        float scan = .8+.2*sin(q.y*80.);
        float wave = 1.-smoothstep(.0,.04,abs(fract(q.y)-.5-sin(q.x*12.+uTime*3.)*.15*sin(q.x*3.+uTime)));
        vec2 cell = floor(q*vec2(10.,8.));
        float txt = step(.55,hdHash(cell+floor(uTime*1.5+vS.w*9.)))*step(.3,fract(q.y*8.))*step(fract(q.y),.3);
        col = diffuseColor.rgb*(.25 + wave*1.6 + txt*.8)*scan*vS.z*flick(vS.w);
      }
      outgoingLight = ruHaze(col, vHdW);
    `,
  });
}

/** Hall floor: cracked marble checker, a rotted runner, an inlaid medallion and creeping moss. */
export function mansionFloor(F, { w, d, z, spills }) {
  const sp = spills.slice(0, 8).map(([x, zz, r]) => new THREE.Vector3(x, zz, r));
  while (sp.length < 8) sp.push(new THREE.Vector3(999, 999, 1));
  const mat = surfaceMat(F, {
    key: 'ruins-mansion-floor', soft: 0.3, shade: 0xd8d0f0, amb: 1.1, uniforms: { uSpill: { value: sp } },
    fhead: 'uniform vec3 uSpill[8];',
    frag: /* glsl */`
      vec2 p = hallXZ(vHdW.xz);
      float r = length(p);
      float aa = max(length(fwidth(p))*.7, .003);
      float fade = 1.-smoothstep(.08,.35,aa);
      vec4 la = ruA(vHdW), lb = ruB(vHdW);
      vec4 n1 = texture2D(uNoise, p*.035), n2 = texture2D(uPaint, p*.09), n3 = texture2D(uPaint, p*.33+.2);
      vec3 cream = ${glc(0x9a8c7a)}, slate = ${glc(0x6a6268)}, wine = ${glc(0x6a3436)}, gold = ${glc(0x9a7a48)}, dark = ${glc(0x443c46)};
      // diagonal checker
      vec2 g = mat2(.7071,.7071,-.7071,.7071)*p/2.;
      vec2 id = floor(g), f = fract(g);
      float h = hdHash(id+3.1), chk = mod(id.x+id.y,2.);
      float ed = min(min(f.x,1.-f.x),min(f.y,1.-f.y))*2.;
      vec3 c = mix(cream, slate, chk)*(.9+.18*h);
      float vein = texture2D(uNoise, p*.12+h*3.).r;
      c *= 1.-.1*(1.-smoothstep(0.,.03,abs(fract(vein*4.)-.5)));
      // border course
      float bx = abs(p.x);
      float border = ruBand(bx-15., .9, aa);
      c = mix(c, dark*1.3, border);
      c = mix(c, gold*.8, ruBand(abs(bx-15.)-.75,.06,aa)*.8);
      if (bx > 15.9) {
        vec2 g2 = p/vec2(2.4,1.6); g2.x += mod(floor(g2.y),2.)*.5;
        vec2 f2 = fract(g2); h = hdHash(floor(g2));
        ed = min(min(f2.x,1.-f2.x)*2.4, min(f2.y,1.-f2.y)*1.6);
        c = mix(${glc(0x8a7c70)}, ${glc(0x6a6064)}, h);
      }
      // medallion
      float med = ruFill(r-7.5, aa);
      float ang = atan(p.y,p.x), turn = ang/6.2832+.5;
      if (r < 7.8) {
        float ringI = floor(r/1.5), cnt = 8.+ringI*8.;
        float u = turn*cnt + ringI*.5; vec2 mf = vec2(fract(u), fract(r/1.5));
        float mh = hdHash(vec2(mod(floor(u),cnt), ringI));
        vec3 mc = mix(cream*.95, ${glc(0x9a8676)}, mh);
        float pet = abs(fract(turn*12.)-.5)*2.;
        float tt = clamp((r-2.2)/3.6,0.,1.);
        float pw = sin(tt*3.1416)*.75;
        mc = mix(mc, mix(wine*1.1, ${glc(0x56645e)}, mod(floor(turn*12.),2.)), ruFill((pet-pw)*r*.26, aa)*step(.01,pw)*.5);
        mc = mix(mc, dark*1.4, ruBand(r-6.7,.55,aa));
        float zz = abs(fract(turn*48.)-.5)*2.;
        mc = mix(mc, gold*.8, ruBand(r-6.7-(zz-.5)*.6,.06,aa)*.7);
        mc = mix(mc, gold, (ruBand(r-7.4,.08,aa)+ruBand(r-6.1,.05,aa))*.8);
        // eight-point star at the heart
        float core = ruFill(r-2., aa);
        float sa = (fract(turn*8.)-.5); float star = (1.-abs(sa)*2.);
        float sr = mix(.7, 1.8, star*star);
        vec3 cc = mix(dark*1.5, mix(gold*.9, cream, step(0.,sa)), ruFill(r-sr, aa));
        mc = mix(mc, cc, core*.85);
        mc = mix(mc, gold, ruBand(r-2.05,.08,aa)*.8);
        c = mix(c, mc, med);
        float med2 = min(min(mf.x,1.-mf.x)*6.2832*r/cnt, min(mf.y,1.-mf.y)*1.5);
        ed = mix(ed, r < 2. ? 1. : med2, med); h = mix(h, mh, med);
      }
      // missing tiles and grime in the joints
      float dmg = smoothstep(9., 22., r)*.5 + .12;
      float lost = step(1.-dmg*.3, fract(h*7.7))*step(.5,n1.g)*step(8.,r);
      c *= (.8+.34*n1.r)*(.9+.2*n2.r)*(.94+.12*n3.a);
      c = mix(c, ${glc(0x6e6258)}, .25*smoothstep(.4,.7,n2.g));
      c *= 1.+.08*(1.-smoothstep(.03,.12,ed))*fade;
      float joint = (1.-smoothstep(.025,.03+aa,ed))*fade;
      c = mix(c, c*.5, joint*.8);
      vec4 cr = texture2D(uCrack, p*.04 + (n2.rg-.5)*.012 + (n1.rg-.5)*.03);
      float crack = max(smoothstep(.55,.95,cr.r)*smoothstep(.48,.6,n1.g), smoothstep(.5,.95,cr.b)*smoothstep(.6,.75,n2.g)*.6)*fade;
      c = mix(c, c*.5, crack*.6);
      c = mix(c, ${glc(0x5a4c42)}*(.7+.6*n3.a), lost);
      // scorch
      float burn = smoothstep(.55,.8,texture2D(uNoise,p*.02+.6).g + (n2.g-.5)*.3);
      c *= mix(vec3(1.), vec3(.5,.46,.5), burn*.6);
      // runner
      float run = ruFill(bx-2.6, aa)*step(7.6,r);
      float rot = texture2D(uNoise,p*.08+.2).r*.8+n2.g*.3+n3.a*.15;
      run *= (1.-smoothstep(.62,.66,rot))*smoothstep(7.6, 8.5+rot*2., r);
      vec3 rc = wine*(.85+.25*n3.a);
      rc = mix(rc, gold*.8, ruBand(bx-2.25,.08,aa)+ruBand(bx-2.0,.03,aa));
      vec2 rq = vec2(p.x, mod(p.y,3.)-1.5);
      float dia = abs(rq.x)+abs(rq.y);
      rc = mix(rc, gold*.7, (ruBand(dia-.8,.06,aa)+ruFill(dia-.3,aa))*.8);
      rc = mix(rc, vec3(dot(rc,vec3(.33)))*1.1, .25+.3*smoothstep(.3,.7,n1.r));
      c = mix(c, rc, run);
      // moss and soil creeping in
      float mv = lb.b + (n1.g-.5)*.5 + (n2.g-.5)*.35 + (n3.a-.5)*.2;
      float moss = smoothstep(.55,.6,mv);
      float creep = max(joint, crack*.6)*smoothstep(.25,.45,mv);
      creep = max(creep, (1.-smoothstep(.0,.12+(n3.a)*.1,ed))*smoothstep(.3,.5,mv)*fade);
      vec3 mossC = mix(${glc(0x34582a)}, ${glc(0x6e8a36)}, clamp(n2.g*.6+n3.a*.6-.1,0.,1.));
      c = mix(c, mossC*.8, creep*.85);
      c = mix(c, mossC, moss);
      // spilled culture fluid
      float spill = 0.;
      for (int i = 0; i < 8; i++) { vec3 s = uSpill[i]; spill = max(spill, 1.-length(p-s.xy)/s.z); }
      spill = smoothstep(.3,.36, spill + ((n2.g-.5)*.5 + (n1.r-.5)*.3)*step(.001,spill));
      c = mix(c, ${glc(0x2e2040)}, spill*.75);
      diffuseColor.rgb = c;
    `,
    outc: /* glsl */`
      float dap = texture2D(uNoise, p*.07 + vec2(sin(uTime*.3)*.004, 0.)).g*.7 + n2.g*.4;
      float sk = ruSun(vHdW, la)*mix(1., smoothstep(.35,.6,dap), smoothstep(7.,13.,r)*.8);
      vec3 glow = ruGlow(vHdW, la, lb);
      vec3 col = reflectedLight.indirectDiffuse*lb.g + reflectedLight.directDiffuse*sk + diffuseColor.rgb*glow + ruLocal;
      vec3 Vw = normalize(cameraPosition-vHdW);
      float fr = pow(1.-max(Vw.y,0.),4.);
      float polish = (1.-run)*(1.-moss)*(1.-lost)*(.4+.6*h)*(1.-burn*.7);
      col += (uAmbSky*.18 + glow*.5)*fr*polish;
      float sh = .6+.4*texture2D(uNoise,p*.15+uTime*.02).r;
      col += ${glc(C.fluid)}*spill*(.06+.3*smoothstep(.7,.95,sh))*(1.+uExcite*.8) + vec3(.6,.5,.8)*fr*spill*.15;
      outgoingLight = ruHaze(col, vHdW);
    `,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, 0, z).rotateY(YAW), mat);
  m.receiveShadow = true; m.name = 'mansion-floor';
  return m;
}

/** Broken glass. Vertex color tints; aS.y brightens fracture edges; aS.z adds inner glow. */
export function glassMat(F) {
  return shader({
    ...PREMUL, uniforms: { uExcite: F.uExcite },
    vertexShader: `attribute vec4 aS; attribute vec3 color; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vS; varying vec2 vT;
      void main(){ vW = (modelMatrix*vec4(position,1.)).xyz; vN = normalize(mat3(modelMatrix)*normal); vC = color; vS = aS; vT = uv; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `uniform float uExcite; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vS; varying vec2 vT;
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition-vW);
        float f = abs(dot(N,V)), fr = pow(1.-f, 2.5);
        float s = fract(vT.x*.35 + vT.y*.22 + V.x*.2 + vS.w);
        float streak = smoothstep(.0,.03,s)*(1.-smoothstep(.12,.15,s)) + .6*smoothstep(.2,.21,s)*(1.-smoothstep(.24,.25,s));
        float grime = smoothstep(.5,.8,texture2D(uNoise, vT*.25+vS.w).r);
        float edge = smoothstep(.55,.95,vS.y);
        vec3 amb = uAmbSky*1.2 + uSunCol*.25;
        vec3 c = amb*(fr*.55 + streak*.22) + vC*(vS.z*(.25+.5*fr)*(1.+uExcite*.5)) + mix(vec3(.8,.95,1.), vC*1.5, .4)*edge*(.3+vS.z*.4);
        float a = clamp(.08 + fr*.3 + streak*.06 + edge*.3 + grime*.1, 0., .8);
        c += vec3(.25,.22,.18)*amb*grime*.25;
        float d = length(vW-cameraPosition), fog = exp(-d*uFogDensity);
        gl_FragColor = vec4(hdDim(c)*fog, a*fog);
      }`,
  });
}
