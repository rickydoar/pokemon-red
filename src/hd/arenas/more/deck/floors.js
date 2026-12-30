import * as THREE from 'three';
import { waterMaterial } from '../../../water/material.js';
import { EMBLEM_GLSL, LIGHT_GLSL, gl, f3 } from './kit.js';

// Painted fighting floors. Both are one flat mesh at y=0.

const HEAD = /* glsl */`${EMBLEM_GLSL}
uniform vec4 uPulse;
float dkPulse(vec2 p){ float d = length(p-uPulse.xy)-uPulse.z*11.; return exp(-d*d/2.5)*uPulse.w*(1.-smoothstep(.3,1.8,uPulse.z)); }
`;

function floorMesh(geo, mat, name) {
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.name = name; m.userData.noReflect = true; m.matrixAutoUpdate = false; return m;
}

/** Teak planking with dark caulking, a margin board and an inlaid compass rose. */
export function teakDeck(geo, F, { mid, beamGlsl, house }) {
  const u = { uPulse: { value: new THREE.Vector4(0, 0, 9, 0) } };
  const mat = waterMaterial({
    key: 'deck-teak', uniforms: u,
    fhead: `${HEAD}${F.glsl}${beamGlsl}
      float gBrass = 0.;
      // one arm of a compass rose: returns coverage and writes the lit/shaded half
      float rose(vec2 p, float n, float len, float wid, float rot, float w, out float side){
        float a = atan(p.y,p.x)-rot, st = 6.2832/n; float k = mod(a+st*.5, st)-st*.5; float r = length(p);
        vec2 q = vec2(cos(k), sin(k))*r; side = step(0., q.y);
        float d = (abs(q.y) - wid*(1.-q.x/len))*.9;
        return 1.-dkAA(0., d, w);
      }`,
    outc: /* glsl */`
      vec2 p = vHdW.xz; vec2 L = toF(p); float r = length(p);
      vec3 toC = cameraPosition-vHdW; float dist = length(toC); vec3 V = toC/max(dist,1e-4);
      vec2 fw = fwidth(L); float w = max(length(fw)*.7, .002);
      float wx = max(fw.x, .002), wy = max(fw.y, .002);

      // planks run fore and aft
      const float PW = .34, PL = 5.2;
      float col = floor(L.x/PW), fx = fract(L.x/PW);
      float off = hdHash(vec2(mod(col,97.), 3.1))*PL + mod(col,3.)*1.3;
      float row = floor((L.y+off)/PL), fy = fract((L.y+off)/PL);
      float h = hdHash(vec2(mod(col,211.), mod(row,113.)));
      float h2 = hdHash(vec2(mod(row,71.)+9., mod(col,151.)));
      vec3 alb = mix(${gl(0xa87650)}, ${gl(0xbe8c62)}, h);
      alb = mix(alb, ${gl(0x9a6a4c)}, step(.8,h2)*.35);
      float grain = textureGrad(uNoise, vec2(L.x*1.7+h*7., L.y*.07+h2*3.), vec2(fw.x*1.7,0.), vec2(0.,fw.y*.07)).r;
      float fine = textureGrad(uNoise, vec2(L.x*5.+h2*5., L.y*.25+h), vec2(fw.x*5.,0.), vec2(0.,fw.y*.25)).a;
      alb *= .9+.16*grain+.08*(fine-.5);
      float macro = texture2D(uNoise, p*.035).g;
      alb *= .92+.16*macro;
      float fade = 1.-smoothstep(.06,.3,wx);
      float ex = min(fx,1.-fx)*PW, ey = min(fy,1.-fy)*PL;
      float seam = max(1.-dkAA(.014, ex, wx*.8), 1.-dkAA(.014, ey, wy*.8));
      alb *= 1.-.12*(1.-smoothstep(0.,.06,ex))*fade;
      alb += .03*dkBand(fx*PW,.03,.07,wx)*fade;
      // treenails near the butt joints
      float nail = (1.-dkAA(.022, length(vec2(abs(fx-.5)*PW-.08, ey-.12)), w))*(1.-smoothstep(.01,.04,w));
      vec3 caulk = ${gl(0x3a2a26)};
      float calm = mix(.6, .9, smoothstep(5.,14.,r));
      alb = mix(alb, caulk, mix(.07, seam*.85, fade)*calm + nail*.4);

      // margin board following the hull
      float edge = halfBeam(L.y)-abs(L.x-${f3(mid)});
      float marg = 1.-dkAA(1.1, edge, w);
      vec3 mc = ${gl(0x9a5e36)}*(.9+.2*grain);
      alb = mix(alb, mc, marg);
      alb = mix(alb, caulk, (1.-dkAA(.02, abs(edge-1.1), w))*.8);
      alb *= mix(.72, 1., smoothstep(0., 1.6, edge));
      alb *= mix(.7, 1., smoothstep(0., 3., ${f3(house)}-L.y + step(12., abs(L.x-${f3(mid)}))*9.));

      // inlaid court: a ring of contrasting woods and a compass rose
      if (r < 11.) {
        vec2 q = L; float a = atan(q.y,q.x);
        vec3 pale = ${gl(0xd8b484)}*(.92+.14*grain), dark = ${gl(0x7c4a30)}*(.9+.2*grain), navy = ${gl(0x3c5484)}*(.9+.2*grain), brassC = ${gl(0xd0a050)};
        // court boundary
        float ringO = dkBand(r, 9.3, 9.9, w);
        float segA = a/6.2832*64.; float sf = fract(segA);
        vec3 rc = mix(dark, pale, (1.-dkAA(.5, abs(sf-.5)*2.+(r-9.6)*1.4, .05))*.4);
        alb = mix(alb, rc, ringO*.7);
        float br = max(dkBand(r, 9.22, 9.3, w), dkBand(r, 9.9, 9.98, w));
        // halfway line
        float hl = (1.-dkAA(.09, abs(p.y), w))*step(4.2,r)*step(r,9.22);
        alb = mix(alb, pale, hl*.55);
        // inner field, slightly paler boards laid radially
        float inner = 1.-dkAA(4.3, r, w);
        float rad = a/6.2832*32.; float rh = hdHash(vec2(floor(rad), 5.));
        vec3 field = mix(${gl(0xb87c48)}, ${gl(0xc48a54)}, rh)*(.92+.14*grain);
        field *= 1.-.25*(1.-dkAA(.012, (.5-abs(fract(rad)-.5))*r*.196, w))*fade;
        alb = mix(alb, field, inner*.8);
        br = max(br, dkBand(r, 4.3, 4.42, w));
        alb = mix(alb, dark, dkBand(r, 4.42, 4.62, w)*.85);
        // tick marks
        float tk = abs(fract(a/6.2832*48.)-.5)*r*.131;
        alb = mix(alb, dark, (1.-dkAA(.03, tk, w))*dkBand(r, 3.85, 4.15, w)*.7);
        alb = mix(alb, dark, dkBand(r, 2.55, 2.68, w)*.8);
        float s1, s2, s3;
        float m3 = rose(q, 8., 2.5, .42, .3927, w, s3);
        alb = mix(alb, mix(dark, ${gl(0x9a6440)}, s3), m3*.75);
        float m2 = rose(q, 4., 3.1, .62, .7854, w, s2);
        alb = mix(alb, mix(navy, ${gl(0x8494b0)}, s2), m2*.8);
        float m1 = rose(q, 4., 4.1, .72, 0., w, s1);
        alb = mix(alb, mix(${gl(0xa8503a)}, pale, s1), m1*.85);
        br = max(br, 1.-dkAA(.32, r, w));
        alb = mix(alb, brassC, br); gBrass = br;
      }

      float sh = hdShadow;
      vec3 amb = uAmbSky*1.02*vec3(.95,.97,1.08), sun = uSunCol*.92;
      vec3 c = alb*(amb + sun*sh);
      // satin varnish
      vec3 N = normalize(vec3((grain-.5)*.03+(h-.5)*.012, 1., (fine-.5)*.03));
      float fres = pow(1.-max(dot(N,V),0.), 5.);
      vec3 R = reflect(-V,N); R.y = abs(R.y);
      c = mix(c, hdSky(R), clamp(fres*.22, 0., .16)*(.5+.5*macro));
      float sp = pow(max(dot(R,uSunDir),0.), 24.);
      c += uSunCol*sp*.22*sh*(.6+.8*grain);
      c += vec3(1.,.75,.35)*gBrass*(.06+.5*pow(max(dot(R,uSunDir),0.),6.)+.25*dkPulse(p))*mix(.4,1.,sh);
      c += wExtra*alb*.8;
      outgoingLight = max(c, vec3(0.));
    `,
  });
  return { mesh: floorMesh(geo, mat, 'deck-floor'), u };
}

/** Riveted steel plating around a painted court bearing the R. */
export function steelFloor(R, F, light, refl, excite) {
  const u = {
    ...light, uExcite: excite, uPulse: { value: new THREE.Vector4(0, 0, 9, 0) },
    ...(refl || { uRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } }),
  };
  const mat = waterMaterial({
    key: 'deck-steel', uniforms: u,
    fhead: `${HEAD}${LIGHT_GLSL}${F.glsl}
      uniform sampler2D uRefl; uniform mat4 uReflMat; uniform float uReflOn;
      float gGlow = 0., gGloss = 1., gSeam = 0., gBrush = .5; vec2 gTilt = vec2(0.);
      float hazard(float s, float w){ return mix(dkAA(.25, abs(fract(s)-.5), w), .5, smoothstep(.2,.6,w)); }
      vec3 steel(vec2 p, vec2 L, float r, float w){
        // staggered plates
        vec2 sz = vec2(3., 2.); vec2 g = L/sz; g.x += mod(floor(g.y),2.)*.5;
        vec2 id = floor(g), f = fract(g); float h = hdHash(mod(id,199.));
        vec2 e = min(f,1.-f)*sz; float ed = min(e.x,e.y);
        float fade = 1.-smoothstep(.05,.25,w);
        float n1 = texture2D(uNoise, p*.06).r, n2 = texture2D(uNoise, p*.21+h).g;
        float brush = texture2D(uNoise, vec2(L.x*.05+h*3., L.y*1.3+h)).a;
        gBrush = brush;
        vec3 base = ${gl(0x6a707e)}*(.8+.36*h)*(.86+.28*n1)*(.9+.2*brush);
        gTilt = (vec2(h, hdHash(id+7.))-.5)*.02 + (vec2(n1,n2)-.5)*.03;
        // diamond tread on some outer plates
        float tread = step(.62, hdHash(mod(id,131.)+3.))*step(12., r);
        vec2 tq = mat2(.707,.707,-.707,.707)*L*5.; vec2 tc = floor(tq), tf = fract(tq)-.5;
        if (mod(tc.x+tc.y,2.) > .5) tf = tf.yx;
        float dia = 1.-smoothstep(.1,.2,length(tf*vec2(.6,2.2)));
        base *= 1.+tread*(dia*.35-.08)*(1.-smoothstep(.015,.06,w));
        gGloss = 1.-tread*.6;
        float seam = (1.-dkAA(.018, ed, w))*fade;
        base *= 1.+.16*dkBand(ed,.03,.07,w)*fade;
        float bolt = (1.-dkAA(.04, length(e-vec2(.16)), w))*(1.-smoothstep(.02,.07,w));
        base *= 1.-bolt*.4;
        gSeam = seam;
        vec3 c = base;

        // painted walkway lanes leading to the gate
        float lane = abs(L.x);
        float walk = step(11., L.y)*(1.-dkAA(3.2, lane, w));
        c = mix(c, c*vec3(.62,.6,.7), walk*.8);
        float wear = smoothstep(.25,.6, n2*.6+n1*.6);
        vec3 red = ${gl(0xc8202e)}, yel = ${gl(0xe0a020)}, wht = ${gl(0xc8ccd8)};
        c = mix(c, red, dkBand(lane, 3.2, 3.5, w)*step(11.,L.y)*(.6+.4*wear));
        float chev = fract((L.y - lane*.8)/3. - uTime*.5);
        gGlow += walk*step(lane,1.8)*step(14.,L.y)*dkBand(chev,.0,.18,w/3.)*.5;

        // court
        float a = atan(L.y, L.x);
        const float RC = 10.;
        if (r < RC+1.6) {
          // octagonal-cut radial plates inside the court
          float ringI = floor(r/2.2); float n = 8.+ringI*8.;
          vec2 pg = vec2((a/6.2832+.5)*n + ringI*.5, r/2.2); vec2 pf = fract(pg);
          float ph = hdHash(vec2(mod(floor(pg.x),n), ringI));
          float arc = 6.2832*max(r,.5)/n;
          float pe = min(min(pf.x,1.-pf.x)*arc, min(pf.y,1.-pf.y)*2.2);
          float inside = 1.-dkAA(RC, r, w);
          vec3 cc = ${gl(0x7a808e)}*(.88+.22*ph)*(.9+.2*n1)*(.96+.08*brush);
          cc *= 1.+.22*dkBand(pe,.03,.08,w)*fade;
          cc = mix(cc, cc*vec3(.8,.8,.9), step(mod(ringI,2.),.5)*.5);
          float ps = (1.-dkAA(.015, pe, w))*fade;
          c = mix(c, cc, inside); gSeam = mix(gSeam, ps*.8, inside);
          gTilt = mix(gTilt, (vec2(ph, fract(ph*7.))-.5)*.012+(vec2(n1,n2)-.5)*.02, inside);
          // hazard ring
          float hz = dkBand(r, RC, RC+.7, w);
          vec3 hc = mix(vec3(.03,.03,.04), yel, hazard(a/6.2832*72.+(r-RC)*1.4, w*1.2));
          c = mix(c, hc, hz*(.65+.35*wear)); gGloss = mix(gGloss, .4, hz);
          c = mix(c, wht, dkBand(r, RC-.45, RC-.3, w)*(.55+.35*wear));
          // halfway line
          float hl = (1.-dkAA(.08, abs(p.y), w))*step(4.,r)*step(r,RC-.45);
          c = mix(c, wht, hl*(.5+.35*wear));
          // quarter ticks
          float tk = abs(fract(a/6.2832*24.)-.5)*r*.2618;
          c = mix(c, wht*.8, (1.-dkAA(.05,tk,w))*dkBand(r, RC-1.1, RC-.6, w)*.6);
          // center medallion
          const float M = 3.6;
          float m = 1.-dkAA(M, r, w);
          vec3 mc = mix(${gl(0x3a3c50)}, ${gl(0x24263a)}, smoothstep(0.,M,r))*(.9+.2*n1);
          c = mix(c, mc, m); gSeam *= 1.-m;
          c = mix(c, wht, dkBand(r, M-.42, M-.3, w)*.8);
          float d = dkR(L/4.6)*4.6;
          float em = 1.-dkAA(0., d, w);
          c = mix(c, red*(.85+.25*n2), em*(.8+.2*wear));
          gGlow += em*.12;
          float run = .55+.45*sin(a*6.-uTime*2.);
          gGlow += dkBand(r, M+.05, M+.17, w)*run;
          float dash = step(.5, fract(a/6.2832*36.));
          gGlow += dkBand(r, RC+.95, RC+1.07, w)*dash*(.4+.6*smoothstep(.6,1.,sin(a*3.+uTime*1.5)));
        }
        c *= 1.-gSeam*.6;
        return c;
      }`,
    outc: /* glsl */`
      vec2 p = vHdW.xz; vec2 L = toF(p); float r = length(p);
      vec3 toC = cameraPosition-vHdW; float dist = length(toC); vec3 V = toC/max(dist,1e-4);
      float w = max(length(fwidth(p))*.7, .002);
      vec3 alb = steel(p, L, r, w);
      float spot = 1.-smoothstep(7., 24., r);
      float key = mix(.22, 1., spot);
      vec3 c = alb*(uAmbSky*mix(.5,.85,spot) + uSunCol*.8*hdShadow*key);
      vec3 lt = dkLight(vHdW);
      c += alb*lt*1.1;
      // polished sheen
      vec3 N = normalize(vec3(gTilt.x, 1., gTilt.y));
      float fres = pow(1.-max(dot(N,V),0.), 4.);
      float smudge = .55+.6*texture2D(uNoise, p*.09+3.).g;
      float gloss = gGloss*(1.-gSeam)*smudge;
      vec3 rc;
      if (uReflOn > .5) {
        vec4 q = uReflMat*vec4(vHdW,1.); vec2 uv = q.xy/max(q.w,1e-4);
        vec2 o = (viewMatrix*vec4(N.x,0.,N.z,0.)).xz;
        rc = clamp(textureLod(uRefl, clamp(uv+o*vec2(.5,1.2), .002, .998), 2.2).rgb, 0., 4.)/mix(vec3(1.),vec3(.28,.34,.5),uDim);
      } else rc = mix(vec3(.05,.05,.1), lt*.5+vec3(.08,.08,.14), .6);
      c += rc*clamp(.16+fres*.8, 0., .7)*gloss*vec3(.85,.9,1.);
      vec3 R = reflect(-V,N);
      c += uSunCol*pow(max(dot(R,uSunDir),0.), 30.)*.25*hdShadow*gloss*key;
      // broad anisotropic sheen from the overhead rig
      vec2 sq = p-vec2(2.,-3.);
      c += vec3(.07,.08,.1)*exp(-dot(sq,sq)/80.)*gloss*(.7+gBrush*.5)*hdShadow;
      float pulse = dkPulse(p);
      c += vec3(1.6,.12,.1)*(gGlow*(1.+uExcite*1.2+pulse*2.) + pulse*.25*(1.-smoothstep(10.,16.,r))*(.4+gSeam*3.));
      c += wExtra*alb*.9;
      outgoingLight = max(c, vec3(0.));
    `,
  });
  return { mesh: floorMesh(new THREE.CircleGeometry(R, 96).rotateX(-Math.PI / 2), mat, 'deck-floor'), u };
}
