import * as THREE from 'three';
import { QUALITY, U } from '../../shared.js';
import { clamp } from '../../../core.js';
import { waveTex, foamTex } from '../../water/textures.js';
import { waterMaterial } from '../../water/material.js';
import { createReflection, reflecting } from '../../water/reflect.js';
import { AQ_GLSL } from './mat.js';

const MAXR = 10;

/** Bake per-texel pool data. fn(x,z,out) fills [edgeDist, depth, churn, glow]. */
export function bakeField(x0, z0, w, d, n, fn) {
  const data = new Uint16Array(n * n * 4), o = [0, 0, 0, 0], h = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    o[0] = o[1] = o[2] = o[3] = 0;
    fn(x0 + ((i + 0.5) / n) * w, z0 + ((j + 0.5) / n) * d, o);
    const k = (j * n + i) * 4;
    data[k] = h(o[0]); data[k + 1] = h(o[1]); data[k + 2] = h(o[2]); data[k + 3] = h(o[3]);
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { tex: t, rect: new THREE.Vector4(x0, z0, 1 / w, 1 / d) };
}

/**
 * Opaque pool surface with an analytically refracted tiled floor.
 * o: { key, y, geo, field, bed (GLSL: vec3 bedCol(vec2 p, float depth, float px)), scale, reflMax, reflMin, sparkle, absorb, caustic, wave, ripScale,
 *      fish: [[x,z,radius,speed]], edgeMask (GLSL), remap(x,z), onRipple(x,z,s) }
 */
export function createPool(o) {
  const y = o.y, sc = o.scale ?? 1;
  const refl = QUALITY.k >= 1 && o.reflections !== false ? createReflection(y, () => true) : null;
  const rip = Array.from({ length: MAXR }, () => new THREE.Vector4());
  const u = {
    uT: { value: U.uTime.value }, uField: { value: o.field.tex }, uRect: { value: o.field.rect },
    uWaveT: { value: waveTex() }, uAqFoam: { value: foamTex() },
    uRip: { value: rip }, uRipN: { value: 0 },
    uP: { value: new THREE.Vector4(sc, o.reflMax ?? 0.7, o.reflMin ?? 0.06, o.sparkle ?? 0.05) },
    uP2: { value: new THREE.Vector4(o.absorb ?? 0.55, o.caustic ?? 0.7, o.wave ?? 0.13, o.ripScale ?? 1) },
    uFish: { value: Array.from({ length: 12 }, (_, i) => new THREE.Vector4(...(o.fish?.[i] || [0, 0, 0, 0]))) },
    ...(refl ? refl.uniforms : { uRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } }),
  };
  const mat = waterMaterial({
    key: 'aqua-pool-' + o.key, uniforms: u,
    fhead: /* glsl */`
      ${AQ_GLSL}
      uniform float uT; uniform sampler2D uField; uniform vec4 uRect; uniform sampler2D uWaveT;
      uniform sampler2D uRefl; uniform mat4 uReflMat; uniform float uReflOn;
      uniform vec4 uRip[${MAXR}]; uniform int uRipN; uniform vec4 uP; uniform vec4 uP2;
      vec4 fld(vec2 p){ return textureLod(uField, (p-uRect.xy)*uRect.zw, 0.); }
      float lace(float n, float cov, float aa){ float t = mix(1.+aa, -aa, clamp(cov,0.,1.)); return smoothstep(t-aa,t+aa,n)*step(.002,cov); }
      float tileLine(vec2 p, float s, float px){ vec2 f = abs(fract(p/s)-.5); float e = (.5-max(f.x,f.y))*s; return (1.-smoothstep(.0, .02+px, e))*(1.-smoothstep(s*.08,s*.35,px)); }
      float sparkle(vec2 p, float cell, float dens, float px, vec2 rt){
        vec2 g = p/cell, id = mod(floor(g),241.), f = fract(g)-.5;
        float h = hdHash(id), h2 = hdHash(id+17.3);
        float life = uT*(.8+h2*1.6)+h*10., ph = fract(life), cyc = mod(floor(life),89.);
        float on = step(hdHash(id+cyc*1.37), dens);
        vec2 d = (f-(vec2(hdHash(id+cyc+3.1),hdHash(id+cyc+7.7))-.5)*.4)*cell;
        d = vec2(dot(d,rt)*.55, dot(d,vec2(-rt.y,rt.x))*1.3);
        float tw = sin(ph*3.14159); tw*=tw;
        float r = max(cell*(.03+.05*h), px*.7)*(.4+.6*tw);
        return (1.-smoothstep(r*.3,r+px*.6,length(d)))*on*tw*(.5+h2);
      }
      uniform vec4 uFish[12]; // orbit center x,z, radius, speed
      // koi circling under the surface; returns coverage in a
      vec4 koi(vec2 p, float px){
        vec4 o=vec4(0.);
        for(int i=0;i<12;i++){
          vec4 F=uFish[i]; if(F.z<=0.) break;
          float t=uT*F.w+float(i)*2.4, sg=sign(F.w);
          vec2 c=F.xy+F.z*vec2(cos(t),sin(t)*.7);
          vec2 q=p-c; if(dot(q,q)>1.) continue;
          vec2 fw=normalize(vec2(-sin(t),cos(t)*.7))*sg;
          vec2 l=vec2(dot(q,fw), dot(q,vec2(-fw.y,fw.x)))/.8;
          l.y+=sin(l.x*4.-uT*6.+float(i))*.07*(1.-smoothstep(-.8,.6,l.x));
          float u=clamp((l.x+.55)/1.25,0.,1.);
          float bw=.19*sqrt(max(sin(pow(u,1.5)*3.1416),0.));
          float aa=.015+px;
          float body=(1.-smoothstep(bw-aa,bw+aa,abs(l.y)))*step(.001,bw);
          float tx=clamp((-.5-l.x)/.45,0.,1.);
          float tail=(1.-smoothstep(tx*.24-aa,tx*.24+aa,abs(l.y)))*step(l.x,-.5)*(1.-smoothstep(.7,1.,tx+ (1.-abs(l.y)*5.)*.3));
          float fin=(1.-smoothstep(.06,.1,length((vec2(l.x,abs(l.y))-vec2(.22,.2))*vec2(.8,1.2))));
          float sp=sin(l.x*9.+float(i)*3.)+sin(l.y*14.+l.x*5.+float(i));
          vec3 kc=mod(float(i),3.)<1.?vec3(1.,.62,.08):mix(vec3(1.,.96,.92),vec3(1.,.28,.06),smoothstep(.3,.6,sp));
          kc*=.8+.3*(1.-clamp(abs(l.y)/max(bw,.01),0.,1.));
          float a=max(body,max(tail,fin)*.6);
          if(a>o.a) o=vec4(kc,a);
        }
        return o;
      }
      ${o.bed}
    `,
    outc: /* glsl */`
      vec3 P = vHdW; vec2 p = P.xz;
      vec3 toC = cameraPosition-P; float dist = length(toC); vec3 V = toC/max(dist,1e-4);
      float px = max(length(fwidth(p)), 1e-4);
      float nearK = 1.-smoothstep(.08,.6,px);
      vec4 F = fld(p);
      float sd = F.r, depth = max(F.g,.05), churn = F.b, lamp = F.a;
      float sc = uP.x, sh = hdShadow;

      vec4 A = texture2D(uWaveT, p/(9.*sc)+vec2(.022,.014)*uT);
      vec4 B = texture2D(uWaveT, AQROT*p/(4.7*sc)+vec2(-.02,.03)*uT);
      vec2 slope = ((A.rg*2.-1.) + ((B.rg*2.-1.)*AQROT)*.75)*uP2.z;
      float hgt = A.b*.55+B.b*.45;
      vec4 mac = texture2D(uAqFoam, p/(23.*sc));
      vec4 fz = texture2D(uAqFoam, p/(5.*sc)+vec2(sin(uT*.3),cos(uT*.27))*.02);

      // churn around falls and jets
      float ring = sin(churn*16.+uT*3.2+mac.b*5.);
      slope += (fz.bg-.5)*.5*churn + vec2(ring)*.06*smoothstep(.0,.4,churn);

      float ripHi = 0.;
      for (int i=0;i<${MAXR};i++){
        if (i>=uRipN) break;
        vec4 r = uRip[i]; vec2 q = p-r.xy; float d = length(q);
        float sz = (.6+.6*r.w)*uP2.w, age = r.z;
        float R = (.2+5.*(1.-exp(-age*.5)))*sz;
        if (d > R+1.5*sz) continue;
        float x = (d-R)/sz, life = 1.8+r.w*.8;
        float env = (1.-smoothstep(life*.35,life,age))*smoothstep(0.,.08,age);
        float pack = smoothstep(-2.,-.1,x)*(1.-smoothstep(0.,.35,x));
        slope += q/max(d,1e-3)*cos(x*5.5)*pack*env*.4;
        ripHi = max(ripHi, smoothstep(.7,.95,sin(x*5.5))*pack*env*.8);
        ripHi = max(ripHi, lace(fz.r, (1.-smoothstep(0.,1.1*sz,d))*(1.-smoothstep(0.,1.,age))*.9, .06)*step(.7,r.w));
      }
      vec3 N = normalize(vec3(-slope.x,1.,-slope.y));

      // refracted floor
      vec2 refr = -V.xz/(V.y+.6);
      vec2 bp = p + refr*min(depth,4.)*.6 + slope*min(depth+.4,3.)*2.2;
      float bd = max(fld(bp).g, .05);
      float bpx = px*1.3;
      vec3 bed = bedCol(bp, bd, bpx);
      vec3 light = uAmbSky + uSunCol*.75*sh + wExtra*.5;
      vec3 bodyL = mix(vec3(1.), light/1.1, .8);
      float cs = aqCaustic(bp, 5.5*sc);
      float ck = (.35+.65*sh)*(1.-smoothstep(1.5,6.,bd)*.6)*mix(.35,1.,nearK);
      vec3 floorC = bed*light*.9 + uSunCol*vec3(.7,1.,1.)*cs*uP2.y*ck + vec3(.1,.3,.35)*cs*.4;

      ${o.fish ? `vec4 fish=koi(mix(p,bp,.25),px);` : ''}
      float od = mix(depth,bd,.6)*uP2.x*(1.+.5*(1.-V.y));
      vec3 trans = exp(-od*vec3(1.5,.42,.24));
      vec3 scat = mix(vec3(.03,.60,.66), vec3(.012,.30,.70), smoothstep(.3,1.6,od));
      scat = mix(scat, vec3(.008,.12,.50), smoothstep(1.4,3.5,od));
      scat *= .92+.16*mac.b;
      scat = mix(scat, vec3(.2,.75,.85), churn*.5);
      vec3 col = floorC*trans + scat*bodyL*(1.-trans);
      ${o.fish ? 'col=mix(col,fish.rgb*bodyL*vec3(.85,1.,1.),fish.a*.72);' : ''}
      col += vec3(.25,.85,1.)*lamp*(.25+.9*cs)*(.8+.2*sin(uT*1.5+p.x));

      // reflection
      vec3 Nr = normalize(mix(vec3(0.,1.,0.),N,.8));
      vec3 R = reflect(-V,Nr); R.y = abs(R.y)+.01; R = normalize(R);
      float fr = clamp(uP.z + .95*pow(1.-max(dot(Nr,V),0.),4.), 0., uP.y);
      vec3 rc;
      if (uReflOn > .5) {
        vec4 q = uReflMat*vec4(P,1.); vec2 uv = q.xy/max(q.w,1e-4);
        vec2 off = (viewMatrix*vec4(N.x,0.,N.z,0.)).xz;
        uv = clamp(uv+vec2(off.x,off.y*1.6)*.16/(1.+dist*.02), .002,.998);
        rc = clamp(textureLod(uRefl,uv,.8).rgb, 0., 4.)/mix(vec3(1.),vec3(.28,.34,.5),uDim);
      } else {
        rc = mix(vec3(.35,.55,.75), uSkyHorizon*1.05, smoothstep(.05,.5,R.y));
      }
      rc *= vec3(.82,.95,1.04);
      col = mix(col, rc, fr);

      // stylized sheen strokes and glints
      float sheen = smoothstep(.66,.74,hgt);
      col += vec3(.5,.85,1.)*sheen*.09*nearK;
      float crest = smoothstep(.62,.7,A.a*.5+B.a*.5);
      col += vec3(.7,.95,1.)*crest*.10*(.3+.7*nearK);

      vec3 H = normalize(V+uSunDir);
      float nh = max(dot(N,H),0.);
      vec2 rt = normalize(vec2(viewMatrix[0][0],viewMatrix[2][0])+1e-5);
      float dens = uP.w*(.4+1.2*smoothstep(.35,.65,mac.b)) + .3*pow(nh,30.);
      float spk = sparkle(p,.7*sc,dens,px,rt)+sparkle(AQROT*p+3.7,1.1*sc,dens*.7,px,rt);
      vec3 glint = (uSunCol*.8+.3)*(spk*3.2*(.25+.75*nearK) + smoothstep(.5,.8,pow(nh,500.))*1.5 + pow(nh,60.)*.12)*(.3+.7*sh);

      // foam
      float aa = clamp(px*1.2,.03,.25);
      float br = sin(uT*1.4+mac.b*8.)*.5+.5;
      float ew = (.07+.07*br)*sc;
      float foam = (1.-smoothstep(ew-aa*.5, ew+aa*.5+px*.5, sd+(fz.g-.5)*.12*sc))*.75;
      ${o.edgeMask ? `float em = ${o.edgeMask}; foam*=em;` : 'float em=1.;'}
      float rd = (.4+.25*br)*sc;
      foam = max(foam, (1.-smoothstep(.01,.04*sc+px*.6,abs(sd-rd+(mac.b-.5)*.4)))*smoothstep(.45,.6,fz.b)*.45*em);
      if (churn > .01) {
        float ph0 = fract(uT*.4), ph1 = fract(uT*.4+.5);
        float n0 = texture2D(uAqFoam, p/(4.5*sc)+vec2(ph0*.1,ph0*.05)).r, n1 = texture2D(uAqFoam, p/(4.5*sc)+.4-vec2(ph1*.08,ph1*.1)).g;
        float n = clamp((mix(n0,n1,abs(ph0*2.-1.))-.5)*1.5+.5,0.,1.);
        foam = max(foam, lace(n, churn*churn*1.05+ring*.04*churn, aa)*.95);
        foam = max(foam, smoothstep(.93,1.,ring)*smoothstep(.03,.15,churn)*(1.-smoothstep(.3,.6,churn))*.35);
      }
      foam = clamp(max(foam,ripHi),0.,1.);
      col += glint*(1.-foam);
      vec3 foamC = (uAmbSky*1.05+uSunCol*.8*mix(.3,1.,sh)+wExtra*.5)*vec3(.95,1.,1.);
      col = mix(col, foamC, foam);
      outgoingLight = max(col, vec3(0.));
    `,
  });
  const mesh = new THREE.Mesh(o.geo, mat);
  mesh.position.y = y; mesh.receiveShadow = true; mesh.name = 'aqua-pool'; mesh.userData.noReflect = true;
  mesh.onBeforeRender = () => { if (refl && !reflecting()) refl.attach(mesh); };

  const live = [];
  const sync = () => { live.forEach((r, i) => rip[i].set(r.x, r.z, r.age, r.s)); u.uRipN.value = live.length; };
  return {
    object: mesh, uniforms: u,
    ripple(x, z, s = 1) {
      if (x && typeof x === 'object') { s = z ?? 1; z = x.z; x = x.x; }
      if (!Number.isFinite(x) || !Number.isFinite(z)) return;
      s = clamp(Number.isFinite(s) ? s : 1, 0.1, 3);
      if (o.remap) [x, z] = o.remap(x, z);
      if (live.length >= MAXR) live.shift();
      live.push({ x, z, age: 0, s }); sync();
      o.onRipple?.(x, z, s);
    },
    update(dt = 0, t) {
      dt = dt > 0 ? dt : 0;
      u.uT.value = Number.isFinite(t) ? t : u.uT.value + dt;
      for (let i = live.length - 1; i >= 0; i--) { live[i].age += dt; if (live[i].age > 1.8 + live[i].s * 0.8) live.splice(i, 1); }
      sync();
      refl?.attach(mesh);
    },
    setReflections(on) { if (refl) refl.enabled = !!on; },
  };
}
