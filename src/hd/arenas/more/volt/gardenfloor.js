import * as THREE from 'three';
import { shader } from '../../../shared.js';
import { waterMaterial } from '../../../water/material.js';
import { Buf } from '../../water/fx.js';
import { SDF, gl, HERO } from './kit.js';
import { RAINBOW } from './topiary.js';

const HUES = `vec3 hue8(float i){ i=mod(i,8.); ${RAINBOW.map((c, i) => `if(i<${i}.5) return ${gl(c)};`).join(' ')} return ${gl(RAINBOW[0])}; }`;

/** Lawn court with mown rings, a stone walk and a mosaic of the Rainbow Badge. */
export function gardenFloor(R, excite) {
  const mat = waterMaterial({
    key: 'volt-garden-floor', uniforms: { uExcite: excite },
    fhead: /* glsl */`
      ${SDF} ${HUES}
      uniform float uExcite; float fStone=0., fGlow=0.;
      vec2 rot(vec2 p, float a){ float c=cos(a), s=sin(a); return vec2(c*p.x-s*p.y, s*p.x+c*p.y); }
      vec3 lawn(vec2 p, float r, float a, float w){
        float n1=texture2D(uNoise,p*.05).r, n2=texture2D(uNoise,p*.4).a, n3=texture2D(uNoise,p*1.7).g;
        vec3 c=mix(${gl(0x558c3c)}, ${gl(0x80a848)}, smoothstep(.25,.75,n1));
        c*=.88+.24*n2; c*=mix(1.,.85+.3*n3,1.-smoothstep(.01,.05,w));
        float rings=vAA(.5,abs(fract(r/4.)-.5)*2.,w/2.);
        c*=mix(1.,mix(.92,1.06,rings),step(12.,r));
        vec2 g=p*1.4, id=floor(g), o=fract(g)-.5; float h=hdHash(mod(id,211.));
        vec2 off=(vec2(hdHash(id+3.1),hdHash(id+7.3))-.5)*.5;
        float fl=(1.-vAA(.1,length(o-off),w*1.4))*step(.8,h)*step(13.5,r)*(1.-smoothstep(.06,.25,w));
        c=mix(c, h>.94?${gl(0xffd860)}:h>.88?${gl(0xff90b8)}:${gl(0xfff8f0)}, fl*.9);
        return c;
      }
      vec3 paving(vec2 p, float r, float a, float w, float s, float moss){
        float row=floor(r/s), n=max(8.,floor(6.2832*(row+.5)*.8));
        vec2 g=vec2((a/6.2832+.5)*n+row*.5, r/s), f=fract(g);
        float h=hdHash(vec2(mod(floor(g.x),n),row));
        float e=min(min(f.x,1.-f.x)*6.2832*max(r,.5)/n, min(f.y,1.-f.y)*s);
        vec3 c=mix(${gl(0xcdbb9a)}, ${gl(0xb8a284)}, h)*(.92+.16*texture2D(uNoise,p*.2+h).r);
        float fade=1.-smoothstep(.03,.15,w);
        c*=1.+.06*(1.-vAA(.05,abs(e-.08),w))*fade;
        return mix(c, mix(${gl(0x8a7a64)},${gl(0x5a7a3a)},moss), (1.-vAA(.02+.03*moss,e,w))*fade*.75);
      }
      vec3 ground(vec2 p, float r, float a, float w){
        vec2 q=rot(p, ${(-HERO).toFixed(4)}); // +x toward the great bloom
        float an=atan(q.y,q.x)/6.2832+.5;
        // lawn court with a mown rosette, framed by a paved promenade
        float edgeR=9.6+.5*abs(cos(an*3.1416*12.));
        float prom=vBand(r,edgeR,13.4,w);
        float hub=1.-vAA(4.1+.3*abs(cos(an*3.1416*8.)),r,w);
        float av=(1.-vAA(2.4,abs(q.y),w))*step(12.,q.x);
        float av2=(1.-vAA(1.8,abs(q.y),w))*step(12.,-q.x);
        float st=max(max(prom,hub),max(av,av2));
        vec3 c=vec3(0.);
        if(st<1.){
          c=lawn(p,r,a,w);
          if(r<10.5){
            float pk=an*8., pu=abs(fract(pk)-.5)*2., pt=clamp((r-4.4)/4.7,0.,1.);
            float wid=.8*sin(pt*3.1416);
            float pw=w*8./(3.14*r);
            float pet=(1.-vAA(wid,pu,pw))*step(.001,wid);
            c=mix(c*vec3(.9,.95,.95), c*vec3(1.15,1.12,1.), pet);
            c=mix(c,${gl(0xe8e4c8)},(1.-vAA(.06,abs(r-9.2),w))*.55);
            c=mix(c,${gl(0xe8e4c8)},(1.-vAA(.06,abs(p.y),w))*step(r,9.2)*.5);
            c*=mix(.8,1.,smoothstep(0.,.6,edgeR-r));
          }
        }
        if(st>0.){
          vec3 s;
          if(prom>.5||hub>.5) s=paving(p,r,a,w,hub>.5?.8:.95,.5);
          else { vec2 g=vec2(q.x/.9,q.y/1.2); g.y+=floor(g.x)*.5; vec2 f=fract(g); float e=min(min(f.x,1.-f.x)*.9,min(f.y,1.-f.y)*1.2);
            s=mix(${gl(0xcdbb9a)},${gl(0xb8a284)},hdHash(mod(floor(g),97.))); s=mix(s,${gl(0x6a7a44)},(1.-vAA(.03,e,w))*(1.-smoothstep(.03,.15,w))*.7); }
          if(prom>0.){
            // inlaid garland of leaves and blossoms
            float k=an*40., u=fract(k)-.5; vec2 d=vec2(u*6.2832*r/40., r-11.75);
            float vine=1.-vAA(.06,abs(d.y-.22*sin(k*6.2832)),w);
            vec2 lq=rot(d-vec2(.55,0.),.6*(mod(floor(k),2.)*2.-1.));
            float lf=1.-vAA(1.,length(lq/vec2(.42,.18)),w*4.);
            float fa=atan(d.y,d.x), fr=length(d);
            float fm=1.-vAA(.36+.12*cos(fa*5.),fr,w);
            vec3 in1=mix(s,${gl(0x5f8a50)},max(vine,lf)*.8);
            in1=mix(in1,mix(hue8(floor(k)),vec3(.75,.7,.6),.3),fm*.9);
            in1=mix(in1,${gl(0xe8b040)},(1.-vAA(.12,fr,w))*.9);
            in1=mix(in1,${gl(0xa86a50)},max(vBand(r,10.9,11.05,w),vBand(r,12.45,12.6,w))*.85);
            in1=mix(in1,${gl(0xe0d2b4)},max(1.-vAA(edgeR+.35,r,w),vAA(13.05,r,w)));
            s=mix(s,in1,prom);
          }
          c=mix(c,s,st);
        }
        fStone=st;
        // mosaic medallion
        float M=3.2, m=1.-vAA(M,r,w);
        if(m>0.){
          vec2 tq=p/.14; float tf=1.-smoothstep(.02,.08,w);
          float tess=1.+(hdHash(mod(floor(tq),251.))-.5)*.14*tf;
          vec3 mc=${gl(0xd8ccb0)}*tess;
          float an=atan(p.x,-p.y)/6.2832+.5;
          float k=an*8., i=floor(k), u=(fract(k)-.5)*2.;
          float t=clamp((r-.7)/2.2,0.,1.);
          float wid=.95*sin(t*3.1416*.92+.12);
          float pw=w*8./(3.14*max(r,.5));
          float pet=(1.-vAA(wid,abs(u),pw))*step(.6,r)*(1.-vAA(2.9,r,w));
          float k2=an*8.+.5, u2=(fract(k2)-.5)*2.;
          float t2=clamp((r-1.2)/1.9,0.,1.);
          float pet2=(1.-vAA(.7*sin(t2*3.1416),abs(u2),pw))*step(1.2,r);
          mc=mix(mc,${gl(0x6a9a58)}*tess,pet2*.8);
          mc=mix(mc,mix(hue8(i)*.85,vec3(.8,.75,.65),.18+.2*t)*tess,pet);
          mc=mix(mc,${gl(0xc89a48)},vBand(r,.72,.86,w));
          mc=mix(mc,${gl(0xf8f0d8)}*tess,1.-vAA(.72,r,w));
          c=mix(c,mc,m); fStone=max(fStone,m);
          fGlow=pet*.5;
        }
        float rim=vBand(r,M,M+.3,w);
        c=mix(c,${gl(0xc89a48)},vBand(r,M,M+.1,w)); c=mix(c,${gl(0xb8705a)},vBand(r,M+.1,M+.3,w)); fStone=max(fStone,rim);
        return c;
      }`,
    outc: /* glsl */`
      vec2 p=vHdW.xz; float r=length(p), a=atan(p.y,p.x);
      float w=max(length(fwidth(p))*.7,.002);
      vec3 alb=ground(p,r,a,w);
      // lattice shade of the glazing bars, opening over the fighters
      vec2 lp=rot(p-uSunDir.xz*6., ${(-HERO).toFixed(4)});
      vec2 gq=abs(fract(lp/vec2(4.,3.))-.5)*vec2(4.,3.);
      float lat=smoothstep(.05,.45,min(gq.x,gq.y));
      float spot=1.-smoothstep(8.,18.,r);
      float sh=hdShadow*mix(mix(.45,1.,lat),1.,spot*.75);
      vec3 col=alb*(uAmbSky*1.0+uSunCol*mix(.85,1.,spot)*sh);
      col+=alb*fGlow*uExcite*.5;
      col+=wExtra*alb*.8;
      outgoingLight=max(col,vec3(0.));`,
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(R, 96).rotateX(-Math.PI / 2), mat);
  m.receiveShadow = true; m.name = 'garden-floor'; m.matrixAutoUpdate = false;
  return m;
}

/**
 * Conservatory glazing. Clear panes show a painted sky and the gardens outside; stained panes glow.
 * aG: x,y panes per uv unit, z style (0 clear, 1 stained border, 2 rose window, 3 lancet), w gain.
 */
export class Glazing {
  constructor() { this.B = new Buf({ position: 3, aUv: 2, aG: 4 }); }
  grid(nu, nv, f, uv, g) { this.B.grid(nu, nv, (u, v) => ({ position: f(u, v), aUv: uv(u, v), aG: g })); }
  rose(Wf, r, gain = 1.2) { this.grid(40, 4, (u, v) => Wf(Math.cos(u * 6.2832) * v * r, Math.sin(u * 6.2832) * v * r), (u, v) => [Math.cos(u * 6.2832) * v, Math.sin(u * 6.2832) * v], [1, 1, 2, gain]); }
  build(excite, { bar = 0xf2ead6, gain = 1 } = {}) {
    const m = new THREE.Mesh(this.B.geo(), shader({
      side: THREE.DoubleSide, uniforms: { uExcite: excite, uBar: { value: new THREE.Color(bar) }, uGain: { value: gain } },
      vertexShader: 'attribute vec2 aUv; attribute vec4 aG; varying vec2 vU; varying vec4 vG; varying vec3 vW; void main(){ vU=aUv; vG=aG; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */`
        uniform float uExcite; uniform vec3 uBar; uniform float uGain; varying vec2 vU; varying vec4 vG; varying vec3 vW;
        ${HUES}
        void main(){
          vec3 D=normalize(vW-cameraPosition);
          float style=floor(vG.z+.5);
          if(style>1.5){
            vec3 c; float lead;
            if(style<2.5){
              float r=length(vU), an=atan(vU.x,vU.y)/6.2832+.5, w=fwidth(r)+.004;
              float k=an*8., i=floor(k), u=(fract(k)-.5)*2.;
              float t=clamp((r-.22)/.62,0.,1.), wid=.92*pow(sin(t*3.1416),.7);
              float d=(abs(u)-wid)*max(r,.2)*.39;
              float k2=an*16., u2=(fract(k2)-.5)*2.;
              c=mix(${gl(0x9ad8c0)}, ${gl(0x4aa8a0)}, smoothstep(.3,1.,r))*(.85+.3*hdHash(vec2(floor(k2),floor(r*6.))));
              lead=1.-smoothstep(.006,.006+w*1.5,(.5-abs(fract(k2)-.5))*r*.39);
              lead=max(lead,1.-smoothstep(.006,.006+w*1.5,abs(r-.9)));
              if(r>.9) c=mix(hue8(floor(an*32.)),vec3(1.),.3);
              float inP=(1.-smoothstep(-w,w,d))*step(.2,r)*step(r,.86);
              vec3 pc=mix(hue8(i)*1.1, mix(hue8(i),vec3(1.,.95,.85),.55), t);
              pc*=.85+.3*sin(t*9.+u*2.)*.5+.15;
              c=mix(c,pc,inP);
              lead=mix(lead, (1.-smoothstep(.005,.005+w*1.5,abs(u)*r*.39))*.7, inP);
              lead=max(lead,(1.-smoothstep(.008,.008+w*1.5,abs(d)))*step(.22,r)*step(r,.86));
              if(r<.22){ c=mix(vec3(1.3,1.15,.8),vec3(1.2,.8,.35),r/.22); lead=0.; }
              lead=max(lead,1.-smoothstep(.012,.012+w*1.5,abs(r-.22)));
              c*=1.+.12*sin(uTime*.8+i*.8)+uExcite*.5;
            } else {
              // lancet: diamond quarries around a climbing flower stem. vU in 0..1 x, 0..aspect y
              vec2 p=vec2(vU.x-.5, vU.y); float w=fwidth(p.x)+.003;
              vec2 dq=vec2(p.x+p.y, p.x-p.y)*5.; vec2 df=abs(fract(dq)-.5);
              float hh=hdHash(floor(dq)+50.);
              c=mix(${gl(0xf8e8b0)}, ${gl(0xc8e8c0)}, hh)*.95;
              lead=1.-smoothstep(.03,.03+w*8.,.5-max(df.x,df.y));
              float sx=.12*sin(p.y*4.);
              float stem=1.-smoothstep(.015,.015+w,abs(p.x-sx));
              c=mix(c,${gl(0x4a9a50)},stem); lead*=1.-stem;
              float cell=floor(p.y/.7); vec2 fc=vec2(.12*sin((cell+.5)*.7*4.), (cell+.5)*.7);
              vec2 fq=p-fc; float fa=atan(fq.y,fq.x), fr=length(fq), pr=.17+.06*cos(fa*6.);
              float fm=1.-smoothstep(pr-w,pr+w,fr);
              c=mix(c, mix(hue8(cell*3.+vG.x),vec3(1.),.15+.3*fr/.2), fm); c=mix(c,vec3(1.2,.9,.4),1.-smoothstep(.05,.05+w,fr));
              lead=mix(lead,0.,fm); lead=max(lead,1.-smoothstep(.008,.008+w,abs(fr-pr)));
              float bd=step(.4,abs(p.x)); c=mix(c,hue8(floor(p.y*5.)+vG.x)*.9+.1,bd); lead=max(lead* (1.-bd), 1.-smoothstep(.008,.008+w,abs(abs(p.x)-.4)));
              c*=1.+uExcite*.4;
            }
            c=mix(c*vG.w, vec3(.16,.12,.1), lead*.8);
            gl_FragColor=vec4(hdDim(mix(c,hdFog(c,vW),.5)),1.); return;
          }
          float h=clamp(D.y,0.,1.);
          vec3 c=mix(vec3(.62,.8,.92), vec3(.10,.36,.85), pow(h,.5));
          vec2 uv=D.xz/(max(D.y,0.)+.25);
          float cl=texture2D(uNoise,uv*.14+vec2(uTime*.004,.2)).r*.7+texture2D(uNoise,uv*.4+uTime*.003).g*.3;
          c=mix(c, mix(vec3(.78,.82,.95),vec3(1.12,1.08,1.0),smoothstep(.55,.75,cl)), smoothstep(.5,.62,cl)*smoothstep(0.,.12,D.y)*.9);
          // gardens beyond the glass
          float az=atan(D.z,D.x)/6.2832;
          float far=texture2D(uNoise,vec2(az*3.,.3)).r*.14+.02;
          c=mix(c, vec3(.42,.62,.62), smoothstep(.005,-.005,D.y-far)*.7);
          float near=texture2D(uNoise,vec2(az*7.,.6)).g*.2+texture2D(uNoise,vec2(az*30.,.1)).b*.03-.02;
          float lf=texture2D(uNoise,vec2(az*40.,D.y*6.)).b;
          float bl=smoothstep(.55,.62,texture2D(uNoise,vec2(az*9.,.8)).r);
          vec3 tc=mix(vec3(.16,.38,.2),vec3(.9,.55,.68),bl)*(.7+.6*lf)*mix(.7,1.2,smoothstep(-.05,.12,D.y));
          c=mix(c, mix(tc,vec3(.6,.78,.88),.22), smoothstep(.006,-.006,D.y-near));
          float s=max(dot(D,uSunDir),0.);
          c+=uSunCol*(pow(s,6.)*.3+pow(s,60.)*1.5);
          vec2 g=vU*vG.xy, id=floor(g), f=fract(g);
          float hh=hdHash(mod(id,97.));
          c*=mix(vec3(.93,1.,1.),vec3(1.05,1.,.93),hh)*(.93+.12*hh);
          float gl2=fract(vU.x*.35+vU.y*.3+D.x*.4);
          c+=vec3(.1,.11,.1)*smoothstep(.5,.53,gl2)*(1.-smoothstep(.6,.63,gl2));
          if(style>.5) c=mix(c, c*mix(hue8(id.x+id.y*3.),vec3(1.),.45)*1.1, .8);
          c*=uGain*vG.w;
          vec2 fw=fwidth(g), e=min(f,1.-f)/vG.xy;
          float bw=.035, px=max(fw.x/vG.x,fw.y/vG.y);
          float b=1.-smoothstep(bw,bw+px*1.5,min(e.x,e.y));
          b*=1.-smoothstep(.15,.5,max(fw.x,fw.y))*.7;
          c=mix(c,uBar*(uAmbSky*1.1+.3),b);
          gl_FragColor=vec4(hdDim(hdFog(c,vW)),1.);
        }`,
    }));
    m.name = 'glazing'; return m;
  }
}
