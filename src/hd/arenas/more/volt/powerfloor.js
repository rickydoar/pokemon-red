import * as THREE from 'three';
import { shader } from '../../../shared.js';
import { waterMaterial } from '../../../water/material.js';
import { Buf } from '../../water/fx.js';
import { SDF, SPILL, gl, HERO } from './kit.js';

/** Steel deck of the power station court. */
export function powerFloor(R, excite, spill, lamps) {
  const mat = waterMaterial({
    key: 'volt-floor',
    uniforms: { uExcite: excite, ...spill, uLamp: { value: lamps.map((l) => new THREE.Vector4(...l.p, l.r)) }, uLampC: { value: lamps.map((l) => new THREE.Color(l.c).multiplyScalar(l.k)) } },
    fhead: /* glsl */`
      ${SDF} ${SPILL}
      uniform float uExcite; uniform vec4 uLamp[${lamps.length}]; uniform vec3 uLampC[${lamps.length}];
      float fGlow = 0., fGold = 0., fRough = 0.; vec3 fGlowC = vec3(0.);
      vec2 rot(vec2 p, float a){ float c=cos(a), s=sin(a); return vec2(c*p.x-s*p.y, s*p.x+c*p.y); }
      float octo(vec2 p){ p=abs(p); return max(max(p.x,p.y), (p.x+p.y)*.70711); }
      vec3 deck(vec2 p, float r, float a, float w){
        vec3 steel=${gl(0x80848e)}, steel2=${gl(0x70747f)}, dark=${gl(0x3c455c)}, yel=${gl(0xd8a028)}, white=${gl(0xc8ccd4)}, navy=${gl(0x34467a)};
        float n1=texture2D(uNoise,p*.06).r, n2=texture2D(uNoise,p*.31).a;
        // radial plates inside the court, square plates outside
        float ringI=floor(r/2.2), n=8.+ringI*8.;
        vec2 g=vec2((a/6.2832+.5)*n+ringI*.5, r/2.2), f=fract(g);
        float arc=6.2832*max(r,.5)/n;
        float e=min(min(f.x,1.-f.x)*arc, min(f.y,1.-f.y)*2.2);
        float h=hdHash(vec2(mod(floor(g.x),n),ringI));
        vec2 q=rot(p, ${(-HERO).toFixed(4)});
        if (r>11.) { g=q/3.; f=fract(g); vec2 ee=min(f,1.-f)*3.; e=min(ee.x,ee.y); h=hdHash(mod(floor(g),97.)); }
        vec3 c=mix(steel,steel2,h)*(.9+.2*n1)*(.95+.1*n2);
        if (r>11.) c*=.72;
        float fade=1.-smoothstep(.03,.15,w);
        c*=1.-.4*(1.-vAA(.02,e,w))*fade;
        c*=1.+.12*(1.-vAA(.03,abs(e-.07),w))*fade;
        // tread pattern
        vec2 tq=rot(p,.785)*5.; vec2 tc=floor(tq), tf=fract(tq)-.5; if(mod(tc.x+tc.y,2.)>.5) tf=tf.yx;
        float tread=(1.-smoothstep(.08,.16,abs(tf.x)))*(1.-smoothstep(.3,.4,abs(tf.y)));
        float tfade=1.-smoothstep(.01,.04,w);
        c*=1.+tread*.1*tfade*step(.5,h);
        fRough=n1*.6+n2*.4;

        float wear=.75+.25*smoothstep(.3,.6,n2+n1*.3);
        // painted court: octagon outline and halfway chevrons
        float o=octo(p);
        float line=vBand(o,9.3,9.5,w)+vBand(o,8.95,9.03,w);
        c=mix(c,white,clamp(line,0.,1.)*.55*wear);
        float hl=(1.-vAA(.09,abs(p.y),w))*step(3.6,r)*(1.-step(9.,o))*step(.3,fract(abs(p.x)/1.2));
        c=mix(c,white,hl*.5*wear);
        // tick marks around the court
        float tk=(fract(a/6.2832*48.)-.5)*6.2832*r/48.;
        c=mix(c,yel,(1.-vAA(.08,abs(tk),w))*vBand(r,8.2,8.7,w)*.55*wear);

        // hazard ring
        float hz=vBand(r,10.2,11.,w);
        float st=abs(fract(a/6.2832*72.+(r-10.2)*1.1)-.5);
        float sw=w*1.2;
        vec3 hc=mix(dark*.6,yel,mix(vAA(.25,st,sw),.5,smoothstep(.15,.5,sw)));
        c=mix(c,hc,hz*(.7+.3*wear));
        c=mix(c,dark,vBand(r,10.05,10.2,w)+vBand(r,11.,11.2,w));

        // conduits carrying current out from the hub
        float sa=a/6.2832*4.; float sd=(fract(sa)-.5)*6.2832/4.*r;
        float inC=step(3.4,r)*(1.-step(10.,r));
        float trench=(1.-vAA(.2,abs(sd),w))*inC;
        float core=(1.-vAA(.06,abs(sd),w))*inC;
        float sa2=a/6.2832*16.; float sd2=(fract(sa2)-.5)*6.2832/16.*r;
        float inC2=step(11.6,r);
        // grating band around the court
        float gb=vBand(r,16.6,18.2,w);
        float gr=abs(fract(a/6.2832*360.)-.5);
        float gfade=1.-smoothstep(.03,.12,w);
        c=mix(c,mix(dark*.8,mix(dark*.45,steel*.8,vAA(.2,gr,w*2.5)),gfade),gb);
        trench=max(trench,(1.-vAA(.3,abs(sd2),w))*inC2);
        core=max(core,(1.-vAA(.08,abs(sd2),w))*inC2);
        c=mix(c,dark*.7,trench*.85);
        float pulse=fract(r*.09-uTime*.45+floor(r>11.?sa2:sa)*.37);
        pulse=smoothstep(0.,.05,pulse)*(1.-smoothstep(.05,.5,pulse));
        float ringG=vBand(r,11.35,11.47,w)+vBand(r,16.4,16.5,w);
        float run=.5+.5*sin(a*12.-uTime*2.);
        fGlow=core*(.25+1.8*pulse)*(r>11.?1.:.7)+ringG*(.35+.8*run);
        fGlowC=vec3(.15,.6,1.3);

        // hub medallion with the Thunder Badge
        float M=3.1;
        float m=1.-vAA(M,r,w);
        vec3 mc=mix(navy*1.3,navy*.8,smoothstep(.5,M,r));
        float rays=abs(fract(a/6.2832*24.)-.5);
        mc*=1.+.12*step(.25,rays);
        vec2 sp=rot(vec2(p.x,-p.y),0.);
        float s1=vStar(sp,8.,2.75,1.7);
        float facet=step(0.,sin(atan(sp.x,sp.y)*8.));
        vec3 gold=mix(${gl(0xc88a2c)},${gl(0xe8b848)},facet*.7+.15);
        mc=mix(mc,dark*.6,(1.-vAA(.1,s1,w))*.7);
        float sm=1.-vAA(0.,s1,w);
        mc=mix(mc,gold,sm);
        float oc=octo(sp);
        mc=mix(mc,${gl(0xa8601c)},1.-vAA(1.35,oc,w));
        mc=mix(mc,mix(${gl(0xe07a24)},${gl(0xf0a83a)},1.-smoothstep(.2,1.2,r)),1.-vAA(1.15,oc,w));
        mc=mix(mc,${gl(0xf4c860)},(1.-vAA(.04,abs(oc-.8),w))*.8);
        c=mix(c,mc,m);
        float gm=vBand(r,M,M+.16,w);
        c=mix(c,gold,gm); fGold=max(gm,sm*m);
        c=mix(c,dark,vBand(r,M+.16,M+.5,w));
        float hub=vBand(r,M+.28,M+.38,w);
        if(hub>0.){ fGlow=hub*(.6+.6*run); }
        return c;
      }`,
    outc: /* glsl */`
      vec2 p=vHdW.xz; float r=length(p), a=atan(p.y,p.x);
      vec3 toC=cameraPosition-vHdW; float dist=length(toC); vec3 V=toC/max(dist,1e-4);
      float w=max(length(fwidth(p))*.7,.002);
      vec3 alb=deck(p,r,a,w);
      // floodlit court falling off toward the walls
      float spot=1.-smoothstep(8.,19.,r);
      float sh=hdShadow;
      vec3 amb=uAmbSky*1.2;
      vec3 key=uSunCol*mix(.3,1.1,spot);
      vec3 col=alb*(amb+key*sh)+alb*vSpill(vHdW)*(1.+uExcite*.8);
      // soft streaks of the lamps mirrored in the polished deck
      vec2 jit=(texture2D(uNoise,p*.4).rg-.5)*.05+(fRough-.5)*.04;
      vec3 N=normalize(vec3(jit.x,1.,jit.y));
      vec3 Rf=reflect(-V,N);
      float fres=.08+.92*pow(1.-max(V.y,0.),4.);
      vec3 refl=mix(vec3(.08,.10,.2),vec3(.02,.03,.06),smoothstep(0.,.5,Rf.y));
      for(int i=0;i<${lamps.length};i++){
        vec3 d=uLamp[i].xyz-vHdW; float dl=length(d); d/=dl;
        vec3 e=Rf-d; e.y*=.28;
        float s=uLamp[i].w/dl;
        refl+=uLampC[i]*exp(-dot(e,e)/(s*s));
      }
      col+=refl*fres*(.5+.8*fRough)*mix(.5,1.,sh);
      col+=vec3(1.,.7,.3)*fGold*.08*sh;
      col+=fGlowC*fGlow*(1.+uExcite*1.8);
      col+=wExtra*alb*.8;
      outgoingLight=max(col,vec3(0.));`,
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(R, 96).rotateX(-Math.PI / 2), mat);
  m.receiveShadow = true; m.name = 'power-floor'; m.matrixAutoUpdate = false;
  return m;
}

/** Storm sky seen through the hall's windows. */
export class StormGlass {
  constructor() { this.B = new Buf({ position: 3, aUv: 2, aG: 4 }); }
  /** f(u,v) -> world point; (w,h) in meters; pane size in meters. */
  grid(nu, nv, f, w, h, pane = [2, 2.5], gain = 1) {
    this.B.grid(nu, nv, (u, v) => ({ position: f(u, v), aUv: [(u * w) / pane[0], (v * h) / pane[1]], aG: [gain, pane[0] / pane[1], 0, 0] }));
  }
  build(excite) {
    const m = new THREE.Mesh(this.B.geo(), shader({
      side: THREE.DoubleSide, uniforms: { uExcite: excite },
      vertexShader: 'attribute vec2 aUv; attribute vec4 aG; varying vec2 vU; varying vec4 vG; varying vec3 vW; void main(){ vU=aUv; vG=aG; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */`
        uniform float uExcite; varying vec2 vU; varying vec4 vG; varying vec3 vW;
        void main(){
          vec3 D=normalize(vW-cameraPosition);
          float az=atan(D.z,D.x)/6.2832;
          vec2 uv=vec2(az*4., D.y*1.2);
          float c1=texture2D(uNoise,uv*vec2(1.,.8)+vec2(uTime*.006,0.)).r;
          float c2=texture2D(uNoise,uv*vec2(2.,1.6)+vec2(uTime*.011,.3)).g;
          float cl=c1*.65+c2*.35;
          float h=clamp(D.y,0.,1.);
          vec3 sky=mix(${gl(0x5a6ab8)}, ${gl(0x1c2458)}, smoothstep(0.,.6,h));
          sky=mix(sky, ${gl(0xc07a90)}, (1.-smoothstep(-.05,.18,D.y))*.55);
          // lightning inside the clouds
          float t=uTime*.45, cyc=mod(floor(t),61.), k=fract(t);
          float where=hdHash(vec2(cyc,3.1));
          float da=abs(fract(az-where+.5)-.5);
          float fl=(exp(-k*9.)+.6*exp(-abs(k-.18)*30.))*step(.35,hdHash(vec2(cyc,7.7)))*exp(-da*da*60.);
          fl+=uExcite*.5;
          vec3 cloud=mix(${gl(0x232a5c)}, ${gl(0x6a74b8)}, smoothstep(.4,.75,cl)*(1.-h*.6));
          vec3 c=mix(sky,cloud,smoothstep(.3,.6,cl));
          c+=vec3(.5,.65,1.2)*fl*(.3+cl*1.4);
          float bx=(fract(az-where+.5)-.5)*6.2832 + (texture2D(uNoise,vec2(D.y*1.5,cyc*.1)).r-.5)*.12;
          c+=vec3(1.5,1.8,3.)*(1.-smoothstep(.0,.004,abs(bx)))*min(fl*1.5,1.)*step(D.y,.45)*step(.35,hdHash(vec2(cyc,7.7)));
          // distant pylons and stacks
          float cell=floor(az*40.), fx=fract(az*40.)-.5, hh=hdHash(vec2(cell,1.));
          float sil=step(abs(fx),.06+.1*(1.-D.y*5.))*step(D.y,.08+.14*hh)*step(.45,hh);
          sil=max(sil, step(D.y, .03+.03*texture2D(uNoise,vec2(az*6.,.2)).r));
          c=mix(c,${gl(0x1a1e40)},sil*.85);
          // rain on the glass
          vec2 rq=vec2(vU.x*9.+vU.y*1.5, vU.y*1.2+uTime*2.5);
          float rain=step(.93,hdHash(vec2(floor(rq.x),floor(rq.y*.5))))*(1.-smoothstep(.0,.12,abs(fract(rq.x)-.5)));
          c+=vec3(.2,.25,.4)*rain*.5;
          vec2 id=floor(vU), f=fract(vU);
          c*=(.85+.3*hdHash(mod(id,89.)))*vG.x;
          vec2 fw=fwidth(vU), e=min(f,1.-f);
          vec2 bw=vec2(.035,.035*vG.y);
          float bar=max(1.-smoothstep(bw.x,bw.x+fw.x*1.5,e.x),1.-smoothstep(bw.y,bw.y+fw.y*1.5,e.y));
          bar*=1.-smoothstep(.2,.6,max(fw.x,fw.y))*.6;
          c=mix(c,vec3(.03,.035,.06),bar);
          gl_FragColor=vec4(hdDim(mix(c,hdFog(c,vW),.5)),1.);
        }`,
    }));
    m.name = 'storm-glass'; return m;
  }
}
