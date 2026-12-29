import * as THREE from 'three';
import { toon, shader, U, GLSL, QUALITY } from '../../../shared.js';
import { getAtlas } from '../../../nature/atlas.js';
import { townMat, clothMat, signMat } from '../../../town/mat.js';

export const CUT_GLSL = /* glsl */`
// Visibility of a point that may sit between the camera and the player. 1 = solid.
float fCut(vec3 w, float rs){
  if (uCut.w <= 0. || dot(uCut.xyz,uCut.xyz) == 0.) return 1.;
  vec3 ax = uCut.xyz-cameraPosition; float L = length(ax); if (L < .01) return 1.; ax /= L;
  vec3 r = w-cameraPosition; float t = dot(r,ax), d = length(r-ax*t);
  // looking down from high up opens a wider window
  float high = smoothstep(.35,.8,-ax.y)*smoothstep(3.,7.,cameraPosition.y-uCut.y);
  float rad = mix(2.6, 1.7, clamp(t/L,0.,1.))*rs + high*mix(3.5,1.5,clamp(t/L,0.,1.));
  float k = smoothstep(rad*.75, rad*1.8, d);
  k = mix(k, 1., smoothstep(L-1.4, L-.1, t));
  k = min(k, smoothstep(1.*rs, 3.*rs, length(r)));
  return mix(1., k, clamp(uCut.w,0.,1.));
}`;

export const MAP_GLSL = /* glsl */`
uniform sampler2D uFMap; uniform vec3 uFRect;
// Direction the shafts travel in, following the live sun.
vec3 fSun(){ vec3 s = normalize(uSunDir); s.y = max(s.y, .3); return normalize(s); }
vec4 fMap(vec2 xz){ vec2 q = (xz-uFRect.xy)*uFRect.z; if (q.x<0.||q.y<0.||q.x>1.||q.y>1.) return vec4(1.,0.,0.,1.); return textureLod(uFMap,q,0.); }
// Where the ray through w meets the ground.
vec2 fGround(vec3 w){ vec3 s = fSun(); return w.xz - s.xz*(w.y/s.y); }
`;

const WIND_GLSL = /* glsl */`
vec3 fWind(vec3 w, float sw, float ph){
  if (sw <= 0.) return vec3(0.);
  float g = hdGust(w.xz), ws = min(uWind.z,1.5); vec2 d = uWind.xy;
  float o = sin(uTime*1.2+w.x*.21+w.z*.17)*.5 + sin(uTime*2.3+w.z*.3)*.25;
  vec2 off = d*(.3*ws + g + o*(.3*ws+.5*g)) + vec2(-d.y,d.x)*sin(uTime*.9+w.x*.4+ph*3.)*.3*ws;
  return vec3(off.x, -g*.12, off.y)*sw;
}`;

// [deep, shade, mid, light]
const PALS = [
  [0, 0, 0, 0],
  [0x17484e, 0x22694a, 0x4c9238, 0xa8cc4c], // 1 deep canopy
  [0x1a4c58, 0x266c52, 0x4a9446, 0x9ccc58], // 2 cool canopy
  [0x22503f, 0x3a7a3c, 0x74a636, 0xc6d452], // 3 warm canopy
  [0x174a44, 0x2a7a46, 0x5aa844, 0xb0dc5c], // 4 undergrowth
  [0x5a3a48, 0xa85a30, 0xe09a30, 0xffd060], // 5 autumn edge
];

export function makeMaterials(mapU) {
  const pal = PALS.flat().map((h) => new THREE.Color(h));

  // ---------- bark, wood, fungi ----------
  const solid = toon({
    vertexColors: true, key: 'vforest-solid', ramp: 0.0, soft: 0.25, rim: 0.1, shade: 0xd8dcf4, amb: 1.3,
    uniforms: { ...mapU },
    vhead: `attribute vec4 aF; varying vec4 vF; varying vec2 vFuv; varying vec3 vFN; ${WIND_GLSL}`,
    vert: `vF=aF; vFuv=uv; vFN=normal; transformed += fWind(position, aF.w, 0.);`,
    fhead: `${CUT_GLSL}${MAP_GLSL} varying vec4 vF; varying vec2 vFuv; varying vec3 vFN;`,
    frag: `
      float ck = fCut(vHdW, .85);
      if (ck < .999 && hdIGN(gl_FragCoord.xy) >= ck) discard;
      vec3 N = normalize(vFN);
      vec3 bc = diffuseColor.rgb;
      float n1 = texture2D(uNoise, vec2(vFuv.x*.8, vFuv.y*.2)).r;
      float n2 = texture2D(uNoise, vec2(vFuv.x*1.6+.3, vFuv.y*.32)).a;
      if (vF.x > .01) {
        float grain = n1*.7+n2*.3, groove = smoothstep(.36,.47,grain);
        vec3 g = bc*mix(.7,1.1,groove)*(.92+.2*n2)*mix(vec3(.82,.86,1.08), vec3(1.), groove);
        bc = mix(bc, g, vF.x);
      }
      if (vF.y > .01) {
        float mn = texture2D(uNoise, vHdW.xz*.22+vHdW.y*.13).r;
        float moss = smoothstep(.52,.62, vF.y*(.4+max(N.y,0.)*1.2) + (mn-.5)*.8);
        vec3 mc = mix(vec3(.07,.2,.05), vec3(.25,.42,.07), smoothstep(.25,.85,n2*.5+N.y*.5+.25));
        bc = mix(bc, mc, moss);
      }
      diffuseColor.rgb = bc;`,
    outc: `
      if (vF.z > .001) {
        vec3 Vd = normalize(cameraPosition-vHdW);
        float c = max(dot(N,Vd),0.);
        float pulse = .85+.15*sin(uTime*1.4+vHdW.x*.7+vHdW.z*.5);
        outgoingLight = mix(outgoingLight, diffuseColor.rgb*(.8+1.5*c*c)*pulse, min(vF.z,1.)) + diffuseColor.rgb*max(vF.z-1.,0.)*pulse;
      }`,
  });
  const prev = solid.onBeforeCompile;
  solid.onBeforeCompile = (s, r) => {
    prev(s, r);
    // keep form readable in the shade under the canopy
    s.fragmentShader = s.fragmentShader.replace('float lit = ramp * mix(.72, 1., soft) * hdShadow;', 'hdShadow = mix(.32, 1., hdShadow); ramp = mix(ramp, smoothstep(-.6,.6,nl), .6); float lit = ramp * mix(.72, 1., soft) * hdShadow;');
  };

  // ---------- foliage ----------
  const leaf = shader({
    uniforms: { ...mapU, uAtlas: { value: getAtlas() }, uPal: { value: pal } },
    side: THREE.DoubleSide, alphaToCoverage: QUALITY.k >= 1,
    vertexShader: `${CUT_GLSL}${MAP_GLSL}${WIND_GLSL}
      attribute vec4 aQ; attribute vec4 aD; attribute vec3 color;
      varying vec2 vUv; varying vec4 vD; varying vec3 vN; varying vec3 vW; varying vec3 vC; varying vec3 vX;
      void main(){
        vec3 w0 = position; float ph = aQ.z;
        bool card = dot(aQ.xy,aQ.xy) > 0.;
        vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 Up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float fl = sin(uTime*2.1+ph*40.)*.06;
        vec2 q = mat2(cos(fl),sin(fl),-sin(fl),cos(fl))*aQ.xy;
        vec3 off = R*q.x+Up*q.y;
        vec4 m = fMap(fGround(w0));
        float vis = 1.;
        if (card) {
          float ck = fCut(w0, 1.25);
          float e = clamp((ck-ph*.45)/.55,0.,1.); vis = e*e*(3.-2.*e);
          // part the leaves where the shafts come through
          float open = smoothstep(.55,.95,m.b)*step(6.,w0.y);
          vis *= 1.-open*.85;
        }
        off *= vis;
        vec3 w = w0+off+fWind(w0,aQ.w,ph);
        if (!card) for (int i=0;i<4;i++){ vec4 p=uPushers[i]; if(p.w<=0.) continue; vec2 d=w.xz-p.xz; float l=length(d); float k=(1.-smoothstep(p.w*.3,p.w+.4,l))*step(abs(w.y-p.y),2.5)*min(aQ.w*8.,1.); w.xz+=d/max(l,1e-3)*k*.35; w.y-=k*.15; }
        float ol = length(off);
        vN = normalize(normal + off/max(ol,1e-4)*.5*step(1e-4,ol));
        vUv = uv; vD = aD; vW = w; vC = color; vX = vec3(card ? vis : -1., m.b, m.g);
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
        if (card && vis < .02) gl_Position = vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `${CUT_GLSL}
      uniform sampler2D uAtlas; uniform vec3 uPal[${pal.length}];
      varying vec2 vUv; varying vec4 vD; varying vec3 vN; varying vec3 vW; varying vec3 vC; varying vec3 vX;
      void main(){
        vec4 tx = texture2D(uAtlas, vUv);
        float a = tx.a;
        if (vX.x < -.5) { float ck = fCut(vW, 1.); if (ck < .999 && hdIGN(gl_FragCoord.xy) >= ck) discard; }
        else if (vX.x < .999) { a *= mix(.6,1.,vX.x); if (vX.x < .35 && hdIGN(gl_FragCoord.xy) > vX.x/.35) discard; }
        ${QUALITY.k >= 1 ? 'a = clamp((a-.5)/max(fwidth(a),1e-3)+.5,0.,1.); if (a < .02) discard;' : 'if (a < .5) discard; a = 1.;'}
        vec3 N = normalize(vN), Vd = normalize(cameraPosition-vW);
        float nl = dot(N,uSunDir), lv = tx.r-.55;
        float g = clamp(nl*.5+.5 + vD.y + lv*.5 + (tx.g-.5)*.07, 0., 1.2)*mix(.5,1.,vD.x);
        int pi = int(vD.z+.5)*4;
        vec3 c0,c1,c2,c3;
        if (pi==0) { c2=vC; c0=c2*vec3(.5,.58,.85); c1=c2*vec3(.78,.8,.95); c3=c2*vec3(1.12,1.08,1.); }
        else { c0=uPal[pi]*vC; c1=uPal[pi+1]*vC; c2=uPal[pi+2]*vC; c3=uPal[pi+3]*vC; }
        vec3 alb = mix(mix(mix(c0,c1,smoothstep(.12,.42,g)),c2,smoothstep(.36,.66,g)),c3,smoothstep(.66,1.08,g));
        vec3 amb = hdAmbient(N);
        vec3 sun = uSunCol*hdCloud(vW.xz);
        vec3 shadeC = mix(c0,c1,smoothstep(.05,.6,g+lv*.25));
        vec3 shadowCol = shadeC*amb*vec3(1.,1.18,1.32)*mix(.7,1.15,vD.x);
        vec3 litCol = alb*(amb*.55+sun*1.05);
        float lit = smoothstep(.34,.74,g);
        vec3 col = mix(shadowCol, litCol, lit);
        col += alb*sun*.1*smoothstep(.2,.6,g);
        // light passing through the leaves
        float back = max(dot(Vd,-uSunDir),0.), edge = 1.-abs(dot(N,Vd));
        float thin = (.15+1.*edge*edge+.3*smoothstep(-.1,.2,lv))*vD.x*vD.x;
        vec3 trc = pi==0 ? alb : mix(c2,c3,.7)*vec3(1.15,1.1,.75);
        col += trc*sun*(pow(back,4.)*1.2+pow(back,1.5)*.28)*thin*vD.w;
        col += trc*sun*vX.y*(.25+.6*smoothstep(-.15,.2,lv))*vD.w*step(5.,vW.y)*.8;
        // warm bounce from the sunlit floor onto the undersides
        col += c1*vec3(.10,.11,.06)*max(-N.y,0.)*vX.z;
        gl_FragColor = vec4(hdDim(hdFog(col,vW)), a);
      }`,
  });

  // ---------- invisible canopy shadow ----------
  const shade = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  shade.customProgramCacheKey = () => 'vforest-shade';
  shade.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, mapU);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL}\n${MAP_GLSL}\nvarying vec3 vFW;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      {
        vec2 g = fGround(vFW);
        vec4 m = fMap(g);
        if (m.g < .02) discard;
        float n = textureLod(uNoise, g/46., 0.).r, c = textureLod(uNoise, g/17., 1.).b, f = textureLod(uNoise, g/60.+.3, 0.).g;
        // ragged pool edges and scattered flecks of sun
        float open = m.r + (n-.5)*.5 + (c-.4)*.35;
        float fleck = smoothstep(.62,.7,c*.75+(f-.5)*.9);
        if (max(open, fleck*step(.5,f+.12)) > .5) discard;
      }`);
  };

  return { solid, leaf, shade, prop: withCut(townMat(), 'vforest-prop'), cloth: withCut(clothMat(), 'vforest-cloth'), sign: (t) => withCut(signMat(t), 'vforest-sign') };
}

// Copy of a town material that also dissolves between camera and player.
function withCut(src, key) {
  const m = new THREE.MeshLambertMaterial().copy(src);
  m.userData = src.userData;
  const prev = src.onBeforeCompile;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s, r) => {
    prev.call(src, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{ float fck = fCut(vHdW,.8); if (fck < .999 && hdIGN(gl_FragCoord.xy) >= fck) discard; }')
      .replace('varying vec3 vHdW;', `varying vec3 vHdW;${CUT_GLSL}`);
  };
  return m;
}
