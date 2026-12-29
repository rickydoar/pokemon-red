import { glc } from './ground.js';

// Shading for the great massif, spliced into the biome terrain shader.

export const MASSIF_HEAD = /* glsl */`
uniform sampler2D uMassif; uniform vec4 uMassifRect; uniform sampler2D uCliff;
vec4 mData; float mK; vec3 mFill = vec3(0.); float mShade = 1.; float mW = 0.; vec3 mN = vec3(0.,1.,0.);

struct CliffS { vec3 tilt; vec2 t2; float z; float crack; };
// Biplanar lookup with a broad blend, so faces at any heading stay continuous.
CliffS mCliff(vec3 P, vec2 w, vec3 dx, vec3 dy, vec2 s, vec2 off){
  CliffS c; c.tilt = vec3(0.); c.t2 = vec2(0.); c.z = 0.; c.crack = 0.;
  if (w.x > .03) {
    vec4 a = textureGrad(uCliff, P.zy/s+off, dx.zy/s, dy.zy/s);
    vec2 t = a.rg*2.-1.; c.tilt += vec3(0., t.y, t.x)*w.x; c.t2 += t*w.x; c.z += a.b*w.x; c.crack += a.a*w.x;
  }
  if (w.y > .03) {
    vec4 a = textureGrad(uCliff, P.xy/s+off+.37, dx.xy/s, dy.xy/s);
    vec2 t = a.rg*2.-1.; c.tilt += vec3(t.x, t.y, 0.)*w.y; c.t2 += t*w.y; c.z += a.b*w.y; c.crack += a.a*w.y;
  }
  return c;
}
// Biplanar noise on the face of the wall. s is the tile size in meters.
vec4 mNoise(vec3 P, vec2 w, vec2 s, float lod){
  vec4 a = vec4(0.);
  if (w.x > .03) a += textureLod(uNoise, P.zy/s, lod)*w.x;
  if (w.y > .03) a += textureLod(uNoise, P.xy/s+.41, lod)*w.y;
  return a;
}
// Angular fissure running down a face. u across, v up, in meters.
float mFissure(vec2 uv, float cell, float px){
  float c = floor(uv.x/cell); vec3 h = tHash(vec2(c, 5.1));
  float len = cell*2.6, sv = uv.y/len + h.x*7., si = floor(sv), sf = fract(sv);
  vec3 g = tHash(vec2(c, si+17.));
  if (g.x < .45) return 0.;
  float k = sv*5., ki = floor(k);
  float j0 = tHash(vec2(c*3.1, ki)).x, j1 = tHash(vec2(c*3.1, ki+1.)).x;
  float x = (c+.3+.4*g.y)*cell + (mix(j0,j1,fract(k))-.5)*cell*.14 + (sf-.5)*(g.z-.5)*cell*.3;
  float wd = cell*.018*sin(sf*3.14159)*(.6+.8*g.z);
  return (1.-smoothstep(wd, wd+max(px,.03), abs(uv.x-x)))*min(1., wd*2./max(px,1e-3)+.3);
}
`;

export const MASSIF_PRE = /* glsl */`
  mData = textureLod(uMassif, (xz-uMassifRect.xy)/uMassifRect.zw, 0.);
  mK = mData.a;
  if (mK > 0.) {
    vec2 q = mData.rg*2.-1.;
    vec3 sm = normalize(vec3(q.x, sqrt(max(1.-dot(q,q),.02)), q.y));
    N0 = normalize(mix(N0, sm, mK)); tN = N0;
    // steep and high ground is all rock
    float hiK = smoothstep(30., 44., P.y + (textureLod(uNoise, xz/60., 0.).r-.5)*16.);
    float steepK = smoothstep(.86,.8,N0.y + (cov.z-A.b+.5)*.25)*smoothstep(3.,8.,P.y);
    w.z = max(w.z, smoothstep(.3,.7,mK)*max(smoothstep(.4,.6,hiK), steepK));
  }
`;

export const MASSIF_ROCK = /* glsl */`
    if (mK > 0.) {
      vec3 Nm = N0;
      float curv = mData.b*2.-1.;
      float topK = smoothstep(.72,.9,Nm.y);
      vec2 bw = pow(abs(Nm.xz)+1e-3, vec2(4.)); bw /= bw.x+bw.y;
      bw = smoothstep(.08,.92,bw); bw /= bw.x+bw.y;
      vec3 Wp = P + vec3(0., (textureLod(uNoise, xz/120., 0.).g-.5)*6., 0.);
      float fine = 1.-smoothstep(.12,.5,px);
      float close = 1.-smoothstep(.04,.14,px);
      float nlod = max(log2(px*256./30.), 0.);
      CliffS huge = mCliff(Wp, bw, dPx, dPy, vec2(230.,190.), vec2(.45,.8));
      CliffS big = mCliff(Wp, bw, dPx, dPy, vec2(96.,88.), vec2(.1,.3));
      CliffS mid = mCliff(Wp, bw, dPx, dPy, vec2(36.,33.), vec2(.6,.1));
      vec3 tilt = huge.tilt*.4 + big.tilt*.55 + mid.tilt*.35*mix(.5,1.,fine);
      vec2 t2 = huge.t2*.45 + big.t2*.65 + mid.t2*.4;
      float z = huge.z*.3 + big.z*.45 + mid.z*.25;
      float crack = max(big.crack*.6, mid.crack*.55*fine);
      if (close > 0.) {
        CliffS sm2 = mCliff(Wp, bw, dPx, dPy, vec2(17.,16.), vec2(.27,.63));
        tilt += sm2.tilt*.18*close; t2 += sm2.t2*.2*close; crack = max(crack, sm2.crack*.35*close);
      }
      vec2 fuv2 = bw.x > .5 ? P.zy : P.xy;
      float fis = max(mFissure(fuv2, 11., px), mFissure(fuv2+7.3, 4.5, px)*.6*fine)*(1.-topK)*smoothstep(.6,.9,max(bw.x,bw.y));
      vec4 n1 = mNoise(P, bw, vec2(34.), nlod);
      vec4 n2 = mNoise(P+11., bw, vec2(9.), nlod+2.);

      // strata of uneven thickness, gently tilted and broken by the relief
      float warp = textureLod(uNoise, xz/160., 0.).r;
      float sy = P.y*.15 + dot(xz, vec2(.008,-.006)) + warp*1.4 + (huge.z-.5)*.4 + (big.z-.5)*.45 + (mid.z-.5)*.12 + (n1.r-.5)*.15;
      sy += .3*sin(sy*1.7) + .12*sin(sy*4.1);
      float layer = floor(sy), f = fract(sy);
      vec3 lh = tHash(vec2(layer, 8.3)), lh2 = tHash(vec2(layer+1., 8.3));
      vec3 slate = ${glc(0x98979c)}, mauve = ${glc(0xa89e9c)}, warm = ${glc(0xbcaa94)}, pale = ${glc(0xccc6c0)};
      vec3 c0 = mix(mix(slate, mauve, smoothstep(.2,.6,lh.x)), warm, smoothstep(.55,.85,lh.y)*.7);
      vec3 c1 = mix(mix(slate, mauve, smoothstep(.2,.6,lh2.x)), warm, smoothstep(.55,.85,lh2.y)*.7);
      c0 = mix(c0, pale, step(.82,lh.z)*.45); c1 = mix(c1, pale, step(.82,lh2.z)*.45);
      vec3 mc2 = mix(mix(c0, c1, smoothstep(.8,1.,f)), ${glc(0xa49e9e)}, .25);
      float brk = smoothstep(.3,.55,textureLod(uNoise, vec2((P.x+P.z*.7)/45., layer*.173), 0.).g);
      float bedN = 3.+floor(lh.x*4.);
      float bed = fract(sy*bedN + lh.y*9. + (n2.r-.5)*.25);
      float bedK = (.4+.6*brk)*(1.-topK)*(1.-smoothstep(.08,.35,px));
      mc2 *= 1. + (smoothstep(.0,.8,bed)-.5)*.1*bedK*step(.25,lh.y);
      float on = step(.35,lh.z)*(1.-topK)*(.2+.8*brk);
      float ledge = smoothstep(.86,.97,f)*on;
      float under = (1.-smoothstep(0.,.14,f))*step(.35,tHash(vec2(layer-1., 8.3)).z)*(1.-topK)*(.2+.8*brk);
      tilt.y += ledge*.45 - under*.3; t2.y += ledge*.35 - under*.25;
      mc2 *= 1. + ledge*.08 - under*.16;
      // cooler and paler toward the summit, warmer at the foot
      float alt = smoothstep(10., 110., P.y);
      mc2 = mix(mc2*vec3(1.06,.98,.92), mc2*vec3(.96,1.,1.1)+.03, alt);

      // relief: proud rock lighter, hollows darker and bluer
      float occ = clamp(.55 + (z-.5)*1.1 + curv*.7, 0., 1.);
      mc2 *= mix(vec3(.68,.68,.78), vec3(1.1,1.07,1.03), smoothstep(.1,.9,occ));
      mc2 = mix(mc2, mc2*vec3(.58,.56,.66), clamp(crack*.7 + fis*.75, 0., 1.));
      // painted form so that faces turned from the sun still read
      float form = dot(normalize(Nm+tilt*.8), normalize(vec3(-.5,.75,.45)));
      float fs2 = t2.x*.7 + t2.y*.9;
      float paint = smoothstep(-.5,-.25,fs2)*.5 + smoothstep(.1,.35,fs2)*.5;
      paint = mix(paint, smoothstep(-.6,.7,fs2), .4);
      mc2 *= mix(vec3(.76,.77,.86), vec3(1.14,1.1,1.05), paint);
      mc2 *= .95 + .1*n2.g;

      // lichen: sparse soft blooms on exposed faces
      float lich = smoothstep(.62,.72, n2.b*.45 + n1.g*.6 + (n2.a-.5)*.1)*(1.-topK)*smoothstep(.35,.7,z)*fine;
      mc2 = mix(mc2, mix(${glc(0xa4b494)}, ${glc(0xc8ae84)}, smoothstep(.4,.6,n1.r))*(.8+.3*paint), lich*.4);
      // streaks of weathering below ledges
      float streak = mNoise(P, bw, vec2(14.,90.), nlod).a;
      mc2 *= 1. - .12*smoothstep(.55,.8,streak)*(1.-topK);

      // moss on ledges and upward faces, thinning with height
      float mossy = (Nm.y-.66)*3. + max(t2.y,0.)*.9 + ledge*.45*smoothstep(.4,.6,n2.r) + (n1.r-.5)*1.4 + (n2.a-.5)*.35 - alt*1.3 - curv*.3;
      mossy -= (1.-smoothstep(.3,1.5,above))*3.;
      float mm2 = smoothstep(.3,.42+px,mossy)*(1.-fis);
      mc2 *= 1.-.15*smoothstep(0.,.3,mossy)*(1.-mm2);
      vec3 mossC = mix(${glc(0x4a6e40)}, ${glc(0x86a050)}, clamp(.45+t2.y*.8+paint*.3+(n2.g-.5)*.6,0.,1.));
      mossC = mix(mossC, ${glc(0x9a8a48)}, gBio.y*.4);
      mc2 = mix(mc2, mossC, mm2*.85);

      vec3 mn3 = normalize(mix(Nm + tilt*.7*(1.-topK*.7) + vec3(0.,.25,0.), Nm+vec3(0.,.5,0.), mm2*.6));
      rc = mix(rc, mc2, mK);
      mN = mn3;
      vec3 fillC = mix(uAmbSky, vec3(dot(uAmbSky,vec3(.333))), .7)*vec3(1.05,1.,.95);
      mFill = mc2*fillC*(.14 + smoothstep(-.1,.9,form)*.6 + smoothstep(.2,.9,curv)*.15)*mK*w.z;
      mW = mK*w.z;
      mShade = mix(1., mix(.7,1.,smoothstep(.1,.7,occ)), mK);
    }
`;
