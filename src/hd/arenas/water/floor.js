import * as THREE from 'three';
import { foamTex, waveTex } from '../../water/textures.js';
import { waterMaterial } from '../../water/material.js';
import { AQ_GLSL, gl } from './mat.js';

/**
 * The fighting floor: a mosaic court ringed by a flush, ankle-deep lagoon shelf.
 * Everything is one flat disc at y=0; the shelf's depth is painted in.
 */
export function arenaFloor(R, court, pads, refl, excite) {
  const u = {
    uAqFoam: { value: foamTex() }, uWaveT: { value: waveTex() }, uExcite: excite,
    uPads: { value: pads.map((p) => new THREE.Vector3(...p)) },
    uPulse: { value: new THREE.Vector4(0, 0, 9, 0) },
    ...(refl || { uRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } }),
  };
  const mat = waterMaterial({
    key: 'aqua-floor', uniforms: u,
    fhead: /* glsl */`
      ${AQ_GLSL}
      uniform sampler2D uWaveT; uniform sampler2D uRefl; uniform mat4 uReflMat; uniform float uReflOn; uniform float uExcite;
      uniform vec3 uPads[${pads.length}]; uniform vec4 uPulse;
      const float RC = ${court.toFixed(2)};
      float fGlow = 0., fGold = 0.;
      float band(float r, float a, float b, float w){ return aqAA(a,r,w)*(1.-aqAA(b,r,w)); }
      float smin(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
      float dry(vec2 p){
        float r=length(p), a=atan(p.y,p.x);
        float d=r-(RC+.18*cos(a*16.));
        for(int i=0;i<${pads.length};i++){ vec2 c=uPads[i].xy, n=normalize(c); vec2 s0=n*(RC-1.); vec2 pa=p-s0, ba=c-s0; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
          d=smin(d,length(pa-ba*h)-mix(1.5,uPads[i].z,h),1.6); }
        return d;
      }
      // polar tesserae
      vec2 polarT(float r, float a, float s, float w){
        float row=floor(r/s), n=max(8.,floor(6.2832*(row+.5)));
        return aqTess(vec2((a/6.2832+.5)*n*s, r), s, w);
      }
      vec3 court(vec2 p, float r, float a, float w){
        vec3 ivory=${gl(0xdccfb6)}, sand=${gl(0xcdbd9f)}, blue=${gl(0x2f6fb4)}, navy=${gl(0x24508e)}, aqua=${gl(0x4aa9b8)}, gold=${gl(0xd8a04a)}, pale=${gl(0xa4c6cc)}, sea=${gl(0x7aa8c4)};
        // large marble slabs laid in rings
        float ringI=floor(r/1.3); float n=max(6.,floor(ringI*5.));
        vec2 g=vec2((a/6.2832+.5)*n+ringI*.5, r/1.3); vec2 f=fract(g);
        float h=hdHash(vec2(mod(floor(g.x),n),ringI));
        float arc=6.2832*max(r,.5)/n;
        float e=min(min(f.x,1.-f.x)*arc, min(f.y,1.-f.y)*1.3);
        vec3 c=mix(ivory,sand,h*.7);
        float vein=texture2D(uNoise,p*.07+h).r;
        c*=.94+.12*vein;
        c*=1.-.05*(1.-smoothstep(0.,.08,abs(fract(vein*5.+h)-.5)));
        c=mix(c,c*.84,(1.-aqAA(.015,e,w))*(1.-smoothstep(.03,.15,w)));

        vec2 T=polarT(r,a,.16,w);
        float mos=1.+T.x*.1-T.y*.06;
        float pr=r/RC;
        // swirling wave rosette inlaid in the marble
        float sw=a/6.2832*12.+pr*1.2;
        float pet=abs(fract(sw)-.5)*2.;
        float tt=clamp((pr-.38)/.36,0.,1.);
        float wid=.5*sin(tt*3.1416);
        float pw=w*12./(3.14*max(r,1.));
        float petal=(1.-aqAA(wid,pet,pw))*step(.001,wid);
        vec3 pc=mix(pale,sea,smoothstep(.0,1.,tt)*.8)*mos;
        c=mix(c,pc,petal*.4);
        c=mix(c,sea*.85,(1.-aqAA(.0,abs(pet-wid)-.025,pw))*step(.02,wid)*.4);

        // outer frieze: interlocking waves
        float f0=RC-1.75, f1=RC-.7;
        float fz=band(r,f0,f1,w);
        float wv=sin(a*24.)*.2+(sin(a*48.+1.)*.05);
        float mid=(f0+f1)*.5;
        vec3 fr=mix(blue,aqua,aqAA(mid+wv,r,w))*mos;
        fr=mix(fr,ivory,(1.-aqAA(.045,abs(r-(mid+wv)),w))*.9);
        float dotA=(fract(a/6.2832*24.+.25)-.5)*6.2832*r/24.;
        fr=mix(fr,gold,1.-aqAA(.09,length(vec2(dotA,r-(mid-.3))),w));
        c=mix(c,fr,fz);
        float gm=max(band(r,f0-.1,f0,w),band(r,f1,f1+.1,w));

        // halfway line, broken into a dashed inlay
        float hl=(1.-aqAA(.07,abs(p.y),w))*step(3.,r)*(1.-step(f0-.1,r));
        c=mix(c,blue*mos,hl*.6);

        // center medallion
        float M=2.7;
        float m=1.-aqAA(M,r,w);
        float q=r/M;
        vec3 mc=mix(${gl(0x4f9ccc)},${gl(0x2a5ea6)},smoothstep(.1,1.,q))*mos;
        float rays=abs(fract(a/6.2832*16.)-.5)*2.;
        mc=mix(mc,${gl(0x8ccbe0)}*mos,(1.-aqAA((1.-q)*1.3-.25,rays,pw))*smoothstep(.4,.6,q)*.55);
        mc=mix(mc,ivory,(1.-aqAA(.035,abs(r-M*.86),w))*.8);
        vec2 dp=vec2(p.x,-p.y);
        float dd=aqDrop(dp/3.3)*3.3;
        mc=mix(mc,navy*.8,(1.-aqAA(.1,dd,w))*.6);
        mc=mix(mc,mix(${gl(0xe8e6dc)},${gl(0xcfe2e6)},smoothstep(-1.5,1.5,dp.x)),1.-aqAA(0.,dd,w));
        float d2=aqDrop((dp-vec2(.12,-.42))/1.6)*1.6;
        mc=mix(mc,${gl(0x6cb4dc)},1.-aqAA(0.,d2,w));
        c=mix(c,mc,m);
        gm=max(gm,band(r,M,M+.13,w));
        c=mix(c,navy*mos,band(r,M+.13,M+.33,w)*.9);
        c=mix(c,gold,gm); fGold=gm;
        fGlow=band(r,M+.37,M+.43,w)*(.5+.5*sin(a*4.-uTime*1.2));
        return c;
      }
    `,
    outc: /* glsl */`
      vec2 p=vHdW.xz; float r=length(p), a=atan(p.y,p.x);
      vec3 toC=cameraPosition-vHdW; float dist=length(toC); vec3 V=toC/max(dist,1e-4);
      float w=max(length(fwidth(p))*.7,.002);
      // soft lattice of shade cast by the dome ribs, leaving the fighters in a pool of sun
      vec2 lp=p+vec2(4.,3.);
      float la=atan(lp.y,lp.x), lr=length(lp);
      float lat=min(abs(fract(la/6.2832*24.)-.5)*lr*.26, abs(fract(lr/6.)-.5)*6.);
      float sky=mix(.55,1.,smoothstep(.15,1.2,lat));
      float spot=1.-smoothstep(8.,17.,r);
      float sh=hdShadow*mix(sky,1.,spot*.85)*mix(.8,1.,spot);
      vec3 amb=uAmbSky*1.08, sun=uSunCol*.95;
      float d=dry(p);
      vec4 A=texture2D(uWaveT,p/7.+vec2(.02,.013)*uTime), B=texture2D(uWaveT,AQROT*p/3.9+vec2(-.02,.03)*uTime);
      vec2 slope=((A.rg*2.-1.)+((B.rg*2.-1.)*AQROT)*.7);
      float wet=aqAA(0.,d,max(w,.01));

      float pd=length(p-uPulse.xy), prr=uPulse.z*10.;
      float pulse=exp(-(pd-prr)*(pd-prr)/2.)*uPulse.w*(1.-smoothstep(.4,2.2,uPulse.z));

      vec3 col=vec3(0.), alb=vec3(.3,.6,.7);
      vec3 N=normalize(vec3(-slope.x*.12,1.,-slope.y*.12));
      vec3 Ns=normalize(vec3(-slope.x*.01,1.,-slope.y*.01));
      vec3 Nn=normalize(mix(Ns,N,wet));
      float fres=pow(1.-max(dot(Nn,V),0.),4.);
      vec3 rc;
      if(uReflOn>.5){ vec4 q=uReflMat*vec4(vHdW,1.); vec2 uv=q.xy/max(q.w,1e-4); vec2 off=(viewMatrix*vec4(Nn.x,0.,Nn.z,0.)).xz;
        rc=clamp(textureLod(uRefl,clamp(uv+off*.25,.002,.998),mix(2.2,1.,wet)).rgb,0.,4.)/mix(vec3(1.),vec3(.28,.34,.5),uDim); }
      else rc=mix(vec3(.4,.6,.8),uSkyHorizon,.5);

      if(wet<1.){
        alb=court(p,r,a,w);
        float out_=aqAA(RC-.5,r,.2);
        alb=mix(alb, ${gl(0xdccfb6)}, out_); fGlow*=1.-out_; fGold*=1.-out_;
        alb=mix(alb, ${gl(0x2f6fb4)}, band(d,-.4,-.24,w)*.9);
        vec3 stone=alb*(amb*vec3(.92,.96,1.1)+sun*sh);
        float damp=.5+.5*texture2D(uNoise,p*.05).g;
        stone=mix(stone,rc,clamp(fres*.3*damp,0.,.28));
        stone+=vec3(1.,.75,.35)*fGold*(.08+.25*pow(max(dot(reflect(-V,Ns),uSunDir),0.),8.))*sh;
        col=stone;
      }
      if(wet>0.){
        float dep=mix(.15,1.5,smoothstep(0.,3.5,d));
        vec2 bp=p-V.xz/(V.y+.6)*dep*.6+slope*.08;
        float br=length(bp), ba=atan(bp.y,bp.x);
        vec2 T=polarT(br,ba,.4,w*1.3);
        float spoke=abs(fract(ba/6.2832*32.)-.5);
        vec3 bed=mix(${gl(0xa8e4e4)},${gl(0x4aa0d0)},smoothstep(.28,.32,spoke)*.7)*(1.+T.x*.2-T.y*.15);
        float cs=aqCaustic(bp,4.5);
        vec3 fl=bed*(amb+sun*.8*sh)*.85+uSunCol*vec3(.7,1.,1.)*cs*.7*(.3+.7*sh);
        vec3 tr=exp(-dep*(1.1+.7*(1.-V.y))*vec3(2.4,.62,.36));
        vec3 water=fl*tr+mix(vec3(.02,.5,.66),vec3(.015,.3,.66),smoothstep(.3,1.5,dep))*(amb+sun*.7*sh)*(1.-tr);
        water=mix(water,rc*vec3(.8,.95,1.08),clamp(.05+fres*.75,0.,.5));
        vec3 H=normalize(V+uSunDir);
        water+=uSunCol*smoothstep(.6,.8,pow(max(dot(N,H),0.),400.))*1.4*sh;
        water+=vec3(.6,.9,1.)*smoothstep(.66,.75,A.b*.55+B.b*.45)*.1;
        water+=vec3(.2,.8,1.)*(1.-smoothstep(0.,1.2,d))*.12;
        vec4 fz=texture2D(uAqFoam,p/4.+uTime*.01);
        float lap=.08+.08*sin(uTime*1.5+a*9.)+(fz.g-.5)*.15;
        float foam=(1.-smoothstep(lap,lap+.05+w,d))*.8;
        foam=max(foam,(1.-smoothstep(.02,.06+w,abs(d-.55-.15*sin(uTime*1.5+a*9.))))*smoothstep(.45,.6,fz.b)*.4);
        foam=max(foam,pulse*smoothstep(.3,.7,fz.r)*.85);
        // soften the seam where the shelf meets the open lagoon
        water=mix(water,vec3(.03,.42,.68)*(amb+sun*.7*sh),smoothstep(12.5,15.3,r)*.6);
        water=mix(water,(amb+sun*.8*mix(.3,1.,sh)),foam);
        col=mix(col,water,wet);
      }
      float run=.55+.45*sin(a*8.-uTime*1.6);
      float inl=band(d,-.15,-.08,w);
      col+=vec3(.2,.9,1.25)*(inl*(.45*run+pulse*2.5+uExcite)+fGlow*(.5+pulse*2.+uExcite)*(1.-wet));
      col+=wExtra*alb*.8;
      outgoingLight=max(col,vec3(0.));
    `,
  });
  const g = new THREE.CircleGeometry(R, 128).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'aqua-floor'; m.userData.noReflect = true;
  return { mesh: m, u };
}
