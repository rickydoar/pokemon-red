import * as THREE from 'three';
import { toon, shader, U, GLSL, QUALITY } from '../../../shared.js';
import { townMat, clothMat, signMat } from '../../../town/mat.js';
import { getAtlas, getBark } from './tex.js';

export const CUT_GLSL = /* glsl */`
// Visibility of a point that may sit between the camera and the player. 1 = solid.
float fCut(vec3 w, float rs){
  if (uCut.w <= 0. || dot(uCut.xyz,uCut.xyz) == 0.) return 1.;
  vec3 ax = uCut.xyz-cameraPosition; float L = length(ax); if (L < .01) return 1.; ax /= L;
  vec3 r = w-cameraPosition; float t = dot(r,ax), d = length(r-ax*t);
  // looking down from high up opens a wider window
  float high = smoothstep(.35,.8,-ax.y)*smoothstep(3.,7.,cameraPosition.y-uCut.y);
  float rad = mix(2.5, 1.7, clamp(t/L,0.,1.))*rs + high*mix(3.5,1.5,clamp(t/L,0.,1.))*min(rs,1.);
  float k = smoothstep(rad*.75, rad*1.8, d);
  k = mix(k, 1., smoothstep(L-1.4, L-.1, t));
  k = min(k, smoothstep(1.*rs, 3.*rs, length(r)));
  return mix(1., k, clamp(uCut.w,0.,1.));
}`;

export const MAP_GLSL = /* glsl */`
uniform sampler2D uFMap; uniform vec3 uFRect; uniform vec3 uFCam;
// Direction the shafts travel in, following the live sun.
vec3 fSun(){ vec3 s = normalize(uSunDir); s.y = max(s.y, .3); return normalize(s); }
// r: open sky, g: enclosure, b: shafts, a: unused
vec4 fMap(vec2 xz){ vec2 q = (xz-uFRect.xy)*uFRect.z; if (q.x<0.||q.y<0.||q.x>1.||q.y>1.) return vec4(1.,0.,0.,0.); return textureLod(uFMap,q,0.); }
vec2 fGround(vec3 w){ vec3 s = fSun(); return w.xz - s.xz*(w.y/s.y); }
// Ambient kept within a range where the forest stays readable whatever mood is active.
vec3 fAmb(vec3 n){
  vec3 a = hdAmbient(n); float l = dot(a, vec3(.3,.59,.11));
  a = mix(a, vec3(l), .2);
  return a*clamp(.3/max(l,.02), .8, 1.8);
}
vec3 fSunC(){ float l = max(uSunCol.r, max(uSunCol.g,uSunCol.b)); return uSunCol*clamp(.8/max(l,.05),.8,1.6); }
`;

const WIND_GLSL = /* glsl */`
vec3 fWind(vec3 w, float sw, float ph){
  if (sw <= 0.) return vec3(0.);
  float g = hdGust(w.xz), ws = clamp(uWind.z,.4,1.5); vec2 d = uWind.xy;
  float o = sin(uTime*1.2+w.x*.21+w.z*.17)*.5 + sin(uTime*2.3+w.z*.3)*.25;
  vec2 off = d*(.3*ws + g + o*(.3*ws+.5*g)) + vec2(-d.y,d.x)*sin(uTime*.9+w.x*.4+ph*3.)*.35*ws;
  return vec3(off.x, -g*.12, off.y)*sw;
}`;

// [deep, shade, mid, light, accent]
export const PAL = { custom: 0, deep: 1, mid: 2, warm: 3, under: 4, moss: 5, ivy: 6, glow: 7, bloom: 8, pale: 9 };
const PALS = [
  [0, 0, 0, 0, 0],
  [0x133f4a, 0x1f604c, 0x3d8444, 0x8cb450, 0x6a9a40],
  [0x17484e, 0x266c4a, 0x4c9040, 0xa2c450, 0x8aae44],
  [0x1f4e44, 0x3a7a3e, 0x6ea03a, 0xc0d054, 0xc8b040],
  [0x164a46, 0x2a7a48, 0x56a446, 0xaadc5c, 0x3a9a70],
  [0x2a5c4c, 0x4c8450, 0x7aa45c, 0xb4cc78, 0x9ab070],
  [0x123e40, 0x1f6444, 0x3c8c44, 0x84c050, 0x5aa040],
  [0x1a4a68, 0x2a7898, 0x48b0c0, 0x90e8e8, 0x80c0ff],
  [0x7a3a78, 0xb85a98, 0xee8cb8, 0xffc8dc, 0xfff0f4],
  [0x5a5aa8, 0x8a8ad8, 0xc0b8f4, 0xf0ecff, 0xfff4c0],
];

const INST = `
#ifdef USE_INSTANCING
mat4 fM = modelMatrix*instanceMatrix;
#else
mat4 fM = modelMatrix;
#endif`;

export function makeMaterials(mapU) {
  const pal = PALS.flatMap((p) => p.slice(0, 4).map((h) => new THREE.Color(h)));
  const accs = PALS.map((p) => new THREE.Color(p[4]));
  const uCam = { value: new THREE.Vector3() };
  const U2 = { ...mapU, uFCam: uCam };

  // ---------- bark, wood, fungi ----------
  const solidMat = (key, cut) => {
    const m = toon({
      vertexColors: true, key: 'vforest-solid-' + key, ramp: 0.0, soft: 0.25, rim: 0.1, shade: 0xd8dcf4, amb: 1.3,
      uniforms: { ...U2, uBark: { value: getBark() }, uFS: { value: cut } },
      vhead: `attribute vec4 aF; varying vec4 vF; varying vec2 vFuv; varying vec3 vFN; varying vec3 vFL; ${WIND_GLSL}${MAP_GLSL}`,
      vert: `${INST}
        vF=aF; vFuv=uv; vFN=normalize(mat3(fM)*normal);
        vec3 fW=(fM*vec4(position,1.)).xyz;
        vec4 fm=fMap(fGround(fW));
        vFL=vec3(fm.r, fm.g, fm.b);
        transformed += fWind(fW, aF.w, 0.);`,
      fhead: `${CUT_GLSL}${MAP_GLSL} uniform sampler2D uBark; uniform float uFS; varying vec4 vF; varying vec2 vFuv; varying vec3 vFN; varying vec3 vFL;`,
      frag: `
        { float ck = fCut(vHdW, uFS); if (ck < .999 && hdIGN(gl_FragCoord.xy) >= ck) discard; }
        vec3 N = normalize(vFN);
        vec3 base = diffuseColor.rgb, bc = base;
        float st = floor(vF.x+.5), glow = vF.z, hgt = .6;
        vec2 bu = vFuv;
        if (st == 1.) {
          vec2 wq = bu + (texture2D(uNoise, bu*.35).rg-.5)*vec2(.12,.1);
          vec3 b = texture2D(uBark, wq).rgb;
          hgt = b.r*.8;
          float macro = texture2D(uNoise, bu*vec2(.5,.18)+.3).r;
          float fine = texture2D(uNoise, vec2(bu.x*1.7+.3, bu.y*.3)).a;
          float plate = smoothstep(.2,.75,b.r*(.8+.4*fine));
          bc = base*mix(.7,1.08,plate)*(.94+.12*b.g)*(.84+.32*macro)*(.94+.12*fine);
          bc *= mix(vec3(.8,.84,1.08), vec3(1.04,1.,.96), plate);
          // pale lichen flecks
          bc = mix(bc, vec3(.36,.42,.3)*(base.r*2.2), smoothstep(.74,.82,texture2D(uNoise,bu*.9+.7).g)*plate*.2);
        } else if (st == 2.) {
          float sp = smoothstep(.7,.75,texture2D(uNoise, bu*vec2(1.3,1.1)).b);
          bc = mix(base, glow>0. ? vec3(.8,1.,1.) : vec3(.95,.88,.74), sp*.9);
          glow *= 1.+sp*.4;
        } else if (st == 3.) {
          bc = base*mix(.72,1.08,smoothstep(-.4,.7,sin(bu.x*6.2832*40.)));
        } else if (st == 4.) {
          // round spots for the giant caps: u counts cells around, v counts cells from the crown
          float row = floor(bu.y), n = 4.+row*6.;
          vec2 q = vec2(bu.x*n+row*.37, bu.y);
          float id = mod(floor(q.x), n)+row*17.;
          vec2 jit = fract(sin(vec2(id*12.9898, id*78.233))*43758.5453)-.5;
          float rad = .14+.2*(jit.x+.5);
          vec2 o = fract(q)-.5-jit.yx*(.95-2.*rad);
          float sp = smoothstep(rad,rad-.04,length(o))*step(-.38, jit.y);
          bc = mix(base, glow>0. ? vec3(.8,1.,1.) : vec3(.95,.88,.74), sp*.9);
          glow *= 1.+sp*.4;
        } else if (st == 5.) {
          hgt = texture2D(uBark, vHdW.xz*.45+vHdW.y*.3).b;
          bc = base*mix(.7,1.2,smoothstep(.2,.9,hgt));
        } else if (st == 6.) {
          float w1 = sin(bu.y*60.+sin(bu.x*12.57)*2.), w2 = sin(bu.y*45.-bu.x*25.);
          bc = base*(.86+.14*smoothstep(-.5,1.,w1)+.08*w2);
        } else if (st == 7.) {
          bc = base*mix(.8,1.12,smoothstep(-.6,.8,sin(bu.y*40.)));
        }
        if (vF.y > .01) {
          vec2 mq = vHdW.xz*.3+vec2(vHdW.y*.21,vHdW.y*.17);
          float mn = texture2D(uNoise, mq*.45).r;
          float cl = texture2D(uBark, mq*.9).b;
          float side = .5+.5*dot(N, normalize(vec3(-.6,.3,-.5)));
          float mv = vF.y*(.25+max(N.y,0.)*.95+side*.3) + (mn-.5)*.9 + (cl-.5)*.35 - (hgt-.6)*.15;
          float moss = smoothstep(.5,.6,mv);
          vec3 mc = mix(vec3(.045,.13,.045), vec3(.17,.31,.06), smoothstep(.2,.95,cl*.7+N.y*.35+.1));
          bc = mix(bc*mix(1.,.75,smoothstep(.4,.5,mv)), mc, moss);
          hgt = mix(hgt, cl, moss);
        }
        diffuseColor.rgb = bc;`,
      fnorm: `
        {
          // relief from the painted height
          vec3 dp1 = dFdx(-vViewPosition), dp2 = dFdy(-vViewPosition);
          float hx = dFdx(hgt), hy = dFdy(hgt);
          if (st == 1. || st == 5.) {
          vec3 r1 = cross(dp2, normal), r2 = cross(normal, dp1);
          float det = dot(dp1, r1);
          vec3 gr = sign(det)*(hx*r1+hy*r2);
          float fade = 1.-smoothstep(15.,45.,length(vViewPosition));
          normal = normalize(abs(det)*normal - gr*.02*fade + normal*1e-12);
          }
        }`,
      outc: `
      #if NUM_SUN_LIGHTS > 0
      {
        vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
        vec3 Vd = normalize(cameraPosition-vHdW);
        vec3 amb = fAmb(Nw);
        // lift out of very dark ambient and give form in the shade
        vec3 a0 = hdAmbient(Nw);
        outgoingLight += diffuseColor.rgb*max(amb-a0, vec3(0.))*1.1;
        float wrap = dot(Nw, normalize(vec3(uSunDir.x,.6,uSunDir.z)))*.5+.5;
        outgoingLight += diffuseColor.rgb*amb*.35*wrap*wrap*vFL.y;
        // soft sky rim
        float fr = 1.-max(dot(Nw,Vd),0.);
        outgoingLight += diffuseColor.rgb*1.1*amb*smoothstep(.55,1.,fr)*.5*vFL.y*(.4+.6*max(Nw.y+.5,0.));
        // light caught inside the shafts
        outgoingLight += diffuseColor.rgb*fSunC()*vFL.z*.35*smoothstep(-.2,.7,dot(Nw,uSunDir))*(1.-hdLit*.7);
      }
      #endif
        if (glow > .001) {
          vec3 Vd = normalize(cameraPosition-vHdW);
          float c = max(dot(N,Vd),0.);
          float pulse = .85+.15*sin(uTime*1.4+vHdW.x*.7+vHdW.z*.5);
          outgoingLight += (base*.85+.06)*glow*pulse*(.7+.5*(1.-c)*(1.-c)+.3*c);
        }`,
    });
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      prev(s, r);
      s.fragmentShader = s.fragmentShader.replace('float lit = ramp * mix(.72, 1., soft) * hdShadow;', 'hdShadow = mix(.3, 1., hdShadow); ramp = mix(ramp, smoothstep(-.6,.6,nl), .65); float lit = ramp * mix(.72, 1., soft) * hdShadow;');
    };
    return m;
  };

  // ---------- foliage ----------
  const atlas = getAtlas(), a2c = QUALITY.k >= 1;
  const leafMat = (cut, fade, ground) => shader({
    uniforms: { ...U2, uAtlas: { value: atlas }, uPal: { value: pal }, uAcc: { value: accs }, uFL: { value: new THREE.Vector4(cut, fade, ground ? 1 : 0, atlas.userData.size) } },
    side: THREE.DoubleSide, alphaToCoverage: a2c,
    vertexShader: `${CUT_GLSL}${MAP_GLSL}${WIND_GLSL}
      attribute vec4 aQ; attribute vec4 aD; attribute vec3 color; uniform vec4 uFL;
      varying vec2 vUv; varying vec4 vD; varying vec3 vN; varying vec3 vW; varying vec3 vC; varying vec4 vX;
      void main(){
        ${INST}
        float sc = length(fM[0].xyz);
        if (uFL.y > 0.) { float f = 1.-smoothstep(uFL.y*.75,uFL.y,distance(fM[3].xyz,uFCam)); sc *= f; }
        vec3 w0 = fM[3].xyz + mat3(fM)*position*(sc/max(length(fM[0].xyz),1e-4));
        float ph = fract(aQ.z + fM[3].x*.137 + fM[3].z*.291);
        bool card = dot(aQ.xy,aQ.xy) > 0., upright = aD.w < 0.;
        vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 Up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 off;
        if (upright) { vec3 Rh = vec3(R.x,0.,R.z); float rl=length(Rh); Rh = rl>1e-3?Rh/rl:vec3(1,0,0); off = (Rh*aQ.x+vec3(0.,aQ.y,0.))*sc; }
        else { float fl = sin(uTime*2.1+ph*40.)*.06; vec2 q = mat2(cos(fl),sin(fl),-sin(fl),cos(fl))*aQ.xy; off = (R*q.x+Up*q.y)*sc; }
        vec4 m = fMap(fGround(w0));
        float vis = 1.;
        if (card) {
          float ck = fCut(w0, uFL.x);
          float e = clamp((ck-ph*.45)/.55,0.,1.); vis = e*e*(3.-2.*e);
          if (uFL.z < .5 && !upright) vis *= 1.-smoothstep(.6,1.,m.b)*smoothstep(6.,9.,w0.y)*.9;
        }
        off *= vis;
        vec3 w = w0+off+fWind(w0,aQ.w,ph);
        if (card && !upright) w += vec3(sin(uTime*3.+ph*20.), sin(uTime*3.7+ph*31.), cos(uTime*2.9+ph*17.))*.03;
        if (uFL.z > .5) for (int i=0;i<4;i++){ vec4 p=uPushers[i]; if(p.w<=0.) continue; vec2 d=w.xz-p.xz; float l=length(d); float k=(1.-smoothstep(p.w*.3,p.w+.4,l))*step(abs(w.y-p.y),2.5)*min(aQ.w*8.,1.); w.xz+=d/max(l,1e-3)*k*.35; w.y-=k*.15; }
        vec3 n0 = normalize(mat3(fM)*normal);
        float ol = length(off);
        vN = normalize(n0 + (upright ? vec3(0.) : off/max(ol,1e-4)*.5*step(1e-4,ol)));
        vUv = uv; vD = vec4(aD.xyz, abs(aD.w)); vW = w; vC = color;
        vX = vec4(card ? vis : -1., m.b, m.g, m.r);
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
        if ((card && vis < .02) || sc < 1e-3) gl_Position = vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `${CUT_GLSL}${MAP_GLSL}
      uniform sampler2D uAtlas; uniform vec3 uPal[${pal.length}]; uniform vec3 uAcc[${accs.length}]; uniform vec4 uFL;
      varying vec2 vUv; varying vec4 vD; varying vec3 vN; varying vec3 vW; varying vec3 vC; varying vec4 vX;
      void main(){
        vec4 tx = texture2D(uAtlas, vUv);
        // keep coverage in the smaller mips
        vec2 dx = dFdx(vUv*uFL.w), dy = dFdy(vUv*uFL.w);
        float lod = max(0., .5*log2(max(max(dot(dx,dx),dot(dy,dy)),1e-6)));
        float a = tx.a*(1.+lod*.28);
        if (vX.x < -.5) { float ck = fCut(vW, uFL.x*.8); if (ck < .999 && hdIGN(gl_FragCoord.xy) >= ck) discard; }
        else if (vX.x < .999) { a *= mix(.6,1.,vX.x); if (vX.x < .35 && hdIGN(gl_FragCoord.xy) > vX.x/.35) discard; }
        ${a2c ? 'a = clamp((a-.5)/max(fwidth(a),1e-3)+.5,0.,1.); if (a < .02) discard;' : 'if (a < .5) discard; a = 1.;'}
        vec3 N = normalize(vN), Vd = normalize(cameraPosition-vW);
        float nl = dot(N,uSunDir), lv = tx.r-.55;
        float g = clamp(nl*.5+.5 + vD.y + lv*.5 + (tx.g-.5)*.08, 0., 1.2)*mix(.5,1.,vD.x);
        int p = int(vD.z+.5), pi = p*4;
        vec3 c0,c1,c2,c3,acc;
        if (p==0) { c2=vC*.85; c0=c2*vec3(.5,.56,.85); c1=c2*vec3(.78,.8,.95); c3=c2*vec3(1.12,1.08,1.); acc=vec3(1.,.7,.15); }
        else { c0=uPal[pi]*vC; c1=uPal[pi+1]*vC; c2=uPal[pi+2]*vC; c3=uPal[pi+3]*vC; acc=uAcc[p]*vC; }
        vec3 alb = mix(mix(mix(c0,c1,smoothstep(.12,.42,g)),c2,smoothstep(.36,.66,g)),c3,smoothstep(.66,1.08,g));
        alb = mix(alb, acc*mix(.5,1.05,smoothstep(.2,.9,g)), tx.b*(p==0?.9:.5));
        vec3 amb = fAmb(N);
        vec3 sun = fSunC()*hdCloud(vW.xz);
        vec3 shadeC = mix(c0,c1,smoothstep(.05,.6,g+lv*.3));
        vec3 shadowCol = shadeC*amb*vec3(1.05,1.15,1.22)*mix(.7,1.2,vD.x);
        vec3 litCol = alb*(amb*.55+sun*1.05);
        float lit = smoothstep(.34,.74,g);
        // under the roof only the openings let full sun through
        float open = mix(1., max(vX.w, vX.y), vX.z);
        float sh = uFL.z > .5 ? mix(.22,1.,open) : mix(.5,1.,max(open, smoothstep(14.,22.,vW.y)));
        vec3 col = mix(shadowCol, litCol, lit*sh);
        col += alb*sun*.1*smoothstep(.2,.6,g)*sh;
        float back = max(dot(Vd,-uSunDir),0.), edge = 1.-abs(dot(N,Vd));
        float thin = p==0 ? .8 : (.15+1.*edge*edge+.35*smoothstep(-.1,.2,lv))*vD.x*vD.x;
        vec3 trc = p==0 ? alb : mix(c2,c3,.7)*vec3(1.15,1.1,.75);
        col += trc*sun*(pow(back,4.)*1.1+pow(back,1.5)*.25)*thin*vD.w*mix(.6,1.,sh);
        if (uFL.z < .5) {
          // leaves around the openings glow from behind
          float halo = smoothstep(.05,.7,vX.y)*step(5.,vW.y);
          col += trc*sun*halo*(.2+.7*smoothstep(-.15,.2,lv))*vD.w*.75;
          col += c1*amb*.5*max(-N.y,0.)*vX.z;
        }
        if (p == ${PAL.glow}) col = mix(col, c3*1.1, .55);
        float pk = max(col.r,max(col.g,col.b)); if (pk > 1.2) col *= (1.2+(pk-1.2)/(1.+(pk-1.2)))/pk;
        gl_FragColor = vec4(hdDim(hdFog(col,vW)), a);
      }`,
  });

  // ---------- invisible canopy shadow ----------
  const shade = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  shade.customProgramCacheKey = () => 'vforest-shade';
  shade.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, U2);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL}\n${MAP_GLSL}\nvarying vec3 vFW;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      {
        vec2 g = fGround(vFW);
        vec4 m = fMap(g);
        if (m.g < .02) discard;
        g += vec2(sin(uTime*.8+g.y*.3), cos(uTime*.6+g.x*.3))*.06;
        float n = textureLod(uNoise, g/30., 0.).r;
        float c1 = textureLod(uNoise, g/11., 0.).b, c2 = textureLod(uNoise, g/6.3+.37, 0.).b;
        float leafy = c1*.6+c2*.5-.45;
        float open = m.r + (n-.5)*.45 + leafy*.9;
        // the ground already carries its own dapple: only thicken the shade between the pools
        float cover = smoothstep(.42,.6,textureLod(uNoise, g/52.+.2, 0.).g)*m.g;
        if (cover < .5) discard;
        if (open > .5) discard;
      }`);
  };

  const qk = Math.min(1.25, Math.max(0.7, 0.5 + 0.5 * QUALITY.k));
  return {
    uCam, U2,
    solid: solidMat('t', 0.85),
    leaf: leafMat(1.25, 0, false), plant: leafMat(0.55, 58 * qk, true),
    shade, prop: withCut(townMat(), 'vforest-prop'), cloth: withCut(clothMat(), 'vforest-cloth'), sign: (t) => withCut(signMat(t), 'vforest-sign'),
  };
}

// Copy of a town material that also dissolves between camera and player.
function withCut(src, key) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: src.vertexColors, map: src.map, side: src.side });
  m.userData = src.userData;
  const prev = src.onBeforeCompile;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s, r) => {
    prev.call(src, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{ float fck = fCut(vHdW,.8); if (fck < .999 && hdIGN(gl_FragCoord.xy) >= fck) discard; }')
      .replace('varying vec3 vHdW;', `varying vec3 vHdW;${CUT_GLSL}`)
      .replace('#include <opaque_fragment>', `{ vec3 fa = uAmbSky; float fl = dot(fa, vec3(.3,.59,.11)); outgoingLight += diffuseColor.rgb*mix(fa,vec3(fl),.5)*max(.42-fl,0.)*2.2; }\n#include <opaque_fragment>`);
  };
  return m;
}
