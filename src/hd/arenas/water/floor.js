import * as THREE from 'three';
import { foamTex, waveTex } from '../../water/textures.js';
import { waterMaterial } from '../../water/material.js';
import { AQ_GLSL, gl } from './mat.js';

/**
 * The fighting floor: a mosaic court ringed by a flush, ankle-deep lagoon shelf.
 * Everything is one flat disc at y=0; the shelf's depth is painted in.
 */
export function arenaFloor(R, court, pads, refl) {
  const u = {
    uAqFoam: { value: foamTex() }, uWaveT: { value: waveTex() },
    uPads: { value: pads.map((p) => new THREE.Vector3(...p)) },
    uPulse: { value: new THREE.Vector4(0, 0, 9, 0) },
    ...(refl || { uRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } }),
  };
  const mat = waterMaterial({
    key: 'aqua-floor', uniforms: u,
    fhead: /* glsl */`
      ${AQ_GLSL}
      uniform sampler2D uWaveT; uniform sampler2D uRefl; uniform mat4 uReflMat; uniform float uReflOn;
      uniform vec3 uPads[${pads.length}]; uniform vec4 uPulse;
      const float RC = ${court.toFixed(2)}; const float RR = ${R.toFixed(2)};
      float band(float r, float a, float b, float w){ return aqAA(a,r,w)*(1.-aqAA(b,r,w)); }
      float smin(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
      // signed distance to dry stone (negative inside)
      float dry(vec2 p){
        float r=length(p), a=atan(p.y,p.x);
        float d=r-(RC+.35*cos(a*12.));
        for(int i=0;i<${pads.length};i++) d=smin(d,length(p-uPads[i].xy)-uPads[i].z,1.2);
        return d;
      }
      vec3 court(vec2 p, float r, float a, float w){
        vec3 ivory=${gl(0xd8ccb4)}, sand=${gl(0xc4b49a)}, blue=${gl(0x3a78b8)}, navy=${gl(0x2c5a98)}, aqua=${gl(0x5aa8b8)}, gold=${gl(0xd0a050)}, pale=${gl(0xa8c4cc)};
        // concentric paving
        float ringI=floor(r/1.1); float n=max(6.,floor(ringI*6.));
        vec2 g=vec2((a/6.2832+.5)*n+ringI*.5, r/1.1); vec2 f=fract(g);
        float h=hdHash(vec2(mod(floor(g.x),n),ringI));
        float arc=6.2832*max(r,.5)/n;
        float e=min(min(f.x,1.-f.x)*arc, min(f.y,1.-f.y)*1.1);
        vec3 c=mix(ivory,sand,h*.8);
        c*=.95+.1*texture2D(uNoise,p*.08).r;
        c=mix(c,c*.8,(1.-aqAA(.02,e,w))*(1.-smoothstep(.03,.15,w)));
        // wave compass: soft petals
        float pet=abs(fract(a/6.2832*8.+.5)-.5)*2.;
        float pr=r/RC;
        float petal=1.-aqAA(.55*sin(clamp((pr-.3)/.5,0.,1.)*3.1416), pet, w*1.5);
        c=mix(c,pale,petal*.4);
        // outer frieze with running waves
        float fz=band(r,RC-1.9,RC-.75,w);
        float wv=sin(a*24.)*.22;
        vec3 fr=mix(blue,aqua,aqAA(RC-1.32+wv,r,w));
        fr=mix(fr,ivory,1.-aqAA(.05,abs(r-(RC-1.32+wv)),w));
        c=mix(c,fr,fz);
        c=mix(c,gold,max(band(r,RC-2.02,RC-1.9,w),band(r,RC-.75,RC-.63,w)));
        // halfway line
        float mid=(1.-aqAA(.1,abs(p.y),w))*step(2.6,r)*(1.-step(RC-2.,r));
        c=mix(c,blue,mid*.85);
        // center medallion
        float m=1.-aqAA(2.5,r,w);
        vec3 mc=mix(${gl(0x5a9cc8)},${gl(0x3c74b0)},smoothstep(0.,2.5,r));
        mc=mix(mc,pale,(1.-aqAA(.05,abs(r-2.1),w))*.7);
        vec2 dp=vec2(p.x,-p.y);
        float dd=aqDrop(dp/3.5)*3.5;
        mc=mix(mc,${gl(0xe4e2d8)},1.-aqAA(0.,dd,w));
        mc=mix(mc,${gl(0x7cbcd8)},(1.-aqAA(.0,aqDrop((dp+vec2(-.1,.42))/1.7)*1.7,w)));
        c=mix(c,mc,m);
        c=mix(c,gold,band(r,2.5,2.64,w));
        c=mix(c,navy,band(r,2.64,2.84,w)*.85);
        return c;
      }
    `,
    outc: /* glsl */`
      vec2 p=vHdW.xz; float r=length(p), a=atan(p.y,p.x);
      vec3 toC=cameraPosition-vHdW; float dist=length(toC); vec3 V=toC/max(dist,1e-4);
      float w=max(length(fwidth(p))*.7,.002);
      // soft lattice of shade from the dome ribs
      vec2 lp=p-uSunDir.xz/uSunDir.y*20.;
      float la=atan(lp.y,lp.x), lr=length(lp);
      float rib=abs(fract(la/6.2832*24.)-.5)*lr*.26;
      float lat=min(rib, abs(fract(lr/7.)-.5)*7.);
      float sky=mix(.62,1.,smoothstep(.2,1.1,lat));
      sky=mix(1.,sky,smoothstep(6.,13.,r)*.9+.1);
      float sh=hdShadow*sky;
      vec3 amb=uAmbSky*1.05, sun=uSunCol*.95;
      float d=dry(p);
      vec4 A=texture2D(uWaveT,p/7.+vec2(.02,.013)*uTime), B=texture2D(uWaveT,AQROT*p/3.9+vec2(-.02,.03)*uTime);
      vec2 slope=((A.rg*2.-1.)+((B.rg*2.-1.)*AQROT)*.7);
      float wet=aqAA(0.,d,max(w,.01));

      // dry stone
      vec3 alb=court(p,r,a,w);
      alb=mix(alb, ${gl(0xdccfb8)}, aqAA(RC-.4,r,.3));
      alb=mix(alb, ${gl(0x2f78c4)}, band(d,-.42,-.26,w)*.9);
      vec3 stone=alb*(amb*vec3(.95,.97,1.08)+sun*sh);

      // shallow shelf
      float dep=mix(.08,.55,smoothstep(0.,3.,d));
      vec2 bp=p-V.xz/(V.y+.6)*dep*.6+slope*.05;
      float br=length(bp), ba=atan(bp.y,bp.x);
      vec2 tg=vec2(ba/6.2832*160., br*2.); vec2 tf=abs(fract(tg)-.5);
      float tl=(1.-smoothstep(.0,.06+w*2.,.5-max(tf.x,tf.y)))*(1.-smoothstep(.04,.15,w));
      float spoke=abs(fract(ba/6.2832*24.)-.5);
      vec3 bed=mix(${gl(0xbfeeea)},${gl(0x7fd0e0)},smoothstep(.3,.32,spoke)*.6);
      bed=mix(bed,bed*.8,tl*.6);
      float cs=aqCaustic(bp,4.5);
      vec3 fl=bed*(amb+sun*.8*sh)*.85+uSunCol*vec3(.7,1.,1.)*cs*.55*(.3+.7*sh);
      vec3 tr=exp(-dep*(1.2+.8*(1.-V.y))*vec3(2.6,.7,.4));
      vec3 water=fl*tr+vec3(.02,.42,.62)*(amb+sun*.7*sh)*(1.-tr);

      // pulse from impacts
      float pd=length(p-uPulse.xy), pr=uPulse.z*9.;
      float pulse=exp(-(pd-pr)*(pd-pr)/1.44)*uPulse.w*(1.-smoothstep(.5,2.5,uPulse.z));

      // reflection
      vec3 N=normalize(vec3(-slope.x*.1,1.,-slope.y*.1));
      vec3 Ns=normalize(vec3(-slope.x*.012,1.,-slope.y*.012));
      vec3 Nn=normalize(mix(Ns,N,wet));
      float fres=pow(1.-max(dot(Nn,V),0.),4.);
      vec3 rc;
      if(uReflOn>.5){ vec4 q=uReflMat*vec4(vHdW,1.); vec2 uv=q.xy/max(q.w,1e-4); vec2 off=(viewMatrix*vec4(Nn.x,0.,Nn.z,0.)).xz;
        rc=clamp(textureLod(uRefl,clamp(uv+off*.25,.002,.998),mix(2.5,1.,wet)).rgb,0.,4.)/mix(vec3(1.),vec3(.28,.34,.5),uDim); }
      else rc=mix(vec3(.4,.6,.8),uSkyHorizon,Nn.x*3.+.5);
      float damp=.5+.5*texture2D(uNoise,p*.05).g;
      stone=mix(stone,rc,clamp(fres*.32*damp,0.,.3));
      water=mix(water,rc*vec3(.85,.97,1.05),clamp(.06+fres*.8,0.,.6));
      vec3 H=normalize(V+uSunDir);
      water+=uSunCol*smoothstep(.6,.8,pow(max(dot(N,H),0.),400.))*1.2*sh;
      water+=vec3(.6,.9,1.)*smoothstep(.68,.76,A.b*.55+B.b*.45)*.08;

      // lapping edge
      vec4 fz=texture2D(uAqFoam,p/4.+uTime*.01);
      float lap=.08+.08*sin(uTime*1.5+a*9.)+(fz.g-.5)*.15;
      float foam=(1.-smoothstep(lap,lap+.05+w,d))*.8;
      foam=max(foam,(1.-smoothstep(.02,.06+w,abs(d-.5-.15*sin(uTime*1.5+a*9.))))*smoothstep(.45,.6,fz.b)*.4);
      foam=max(foam,pulse*smoothstep(.3,.7,fz.r)*.8);
      water=mix(water,(amb+sun*.8*mix(.3,1.,sh)),foam);

      vec3 col=mix(stone,water,wet);
      // glowing inlay just inside the rim and around the medallion
      float run=.6+.4*sin(a*6.-uTime*1.5);
      float inl=band(d,-.14,-.06,w)+band(r,2.88,2.95,w)*.6;
      col+=vec3(.2,.9,1.2)*inl*(.5*run+pulse*2.);
      col+=wExtra*mix(alb,vec3(.3,.6,.7),wet)*.8;
      outgoingLight=max(col,vec3(0.));
    `,
  });
  const g = new THREE.CircleGeometry(R, 128).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'aqua-floor'; m.userData.noReflect = true;
  return { mesh: m, u };
}
