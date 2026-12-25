(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,42175,612,a=>{"use strict";var b=a.i(26553),c=a.i(88967),d=a.i(10280),e=a.i(2638);let f=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
`,g=`
const int N=16; const float HALF=1.6, H=3.2/15.;
uniform sampler3D uField;
uniform vec4 uPose;   // squash, lean x, lean z, size
uniform vec4 uBase;   // foot height, body height, floor, unused
uniform vec3 uDims;   // how wide, tall and deep it was made
uniform vec3 uOff;    // where it stands
uniform vec2 uYaw;    // cos, sin
uniform vec4 uTouch;  // touched point, finger width
uniform vec3 uTouchBy; // how far that spot is pushed or pulled
void field(vec3 X,out vec3 u,out mat3 J){
  vec3 g=(X+HALF)/H, b=floor(g), f=g-b, e=1.-f, f2=f*f;
  vec3 w[4]; vec3 d[4];
  w[0]=e*e*e/6.; w[1]=(4.-6.*f2+3.*f2*f)/6.; w[2]=(1.+3.*f+3.*f2-3.*f2*f)/6.; w[3]=f2*f/6.;
  d[0]=-.5*e*e; d[1]=(-4.*f+3.*f2)*.5; d[2]=(1.+2.*f-3.*f2)*.5; d[3]=.5*f2;
  ivec3 o=ivec3(b); u=vec3(0.); J=mat3(0.);
  for(int k=0;k<4;k++)for(int j=0;j<4;j++)for(int i=0;i<4;i++){
    vec3 s=texelFetch(uField,clamp(o+ivec3(i-1,j-1,k-1),ivec3(0),ivec3(N-1)),0).xyz;
    u+=s*(w[i].x*w[j].y*w[k].z);
    J[0]+=s*(d[i].x*w[j].y*w[k].z); J[1]+=s*(w[i].x*d[j].y*w[k].z); J[2]+=s*(w[i].x*w[j].y*d[k].z);
  }
  J/=H;
  // The fingertip itself: a small crater with a raised lip, or a pinched peak.
  vec3 r=(X-uTouch.xyz)/uTouch.w; float q=dot(r,r), fall=exp(-.5*q), lip=.16;
  u+=uTouchBy*(1.-lip*q)*fall; J+=outerProduct(uTouchBy,r/uTouch.w*fall*(-2.*lip-1.+lip*q));
}
vec3 body(vec3 P){
  float h=(P.y-uBase.x)/uBase.y, hc=clamp(h,-.1,1.4), s=uPose.x;
  float wide=1.+(1./sqrt(s)-1.)*(1.3-.6*hc);
  vec3 q=vec3(P.x*wide,(P.y-uBase.x)*s,P.z*wide)*uDims;
  q.x+=uPose.y*hc*hc; q.z+=uPose.z*hc*hc;
  q.y-=.22*(uPose.y*uPose.y+uPose.z*uPose.z)*hc*hc;
  q*=uPose.w;
  q=vec3(uYaw.x*q.x+uYaw.y*q.z,q.y,-uYaw.y*q.x+uYaw.x*q.z)+uOff;
  q.y=.5*(q.y+sqrt(q.y*q.y+.0006));
  q.y+=uBase.z;
  return q;
}
void skin(vec3 X,vec3 Xn,out vec3 W,out vec3 Nn){
  vec3 u; mat3 J; field(X,u,J);
  vec3 a=normalize(abs(Xn.y)<.9?cross(Xn,vec3(0.,1.,0.)):cross(Xn,vec3(1.,0.,0.))), b=cross(Xn,a);
  vec3 P=X+u; W=body(P);
  const float e=.004;
  Nn=normalize(cross(body(P+(a+J*a)*e)-W,body(P+(b+J*b)*e)-W));
}
`,h=f+`
layout(location=0) in vec3 aRest; layout(location=1) in vec3 aRestN;
out vec3 oPos; out vec3 oNrm;`+g+`
void main(){ skin(aRest,aRestN,oPos,oNrm); gl_Position=vec4(0.,0.,0.,1.); }`,i=f+"out vec4 c; void main(){c=vec4(0.);}",j=f+`
layout(location=0) in vec3 aRest; layout(location=1) in vec3 aRestN;
layout(location=2) in vec3 aPos; layout(location=3) in vec3 aNrm;
uniform mat4 uVP;
out vec3 vP; out vec3 vN; out vec3 vX; out vec3 vXN;
void main(){ vP=aPos; vN=aNrm; vX=aRest; vXN=aRestN; gl_Position=uVP*vec4(aPos,1.); }`,k=f+`
layout(location=0) in vec3 aRest;
uniform mat4 uVP; uniform vec4 uBall; uniform vec2 uBallSquash;
out vec3 vP; out vec3 vN; out vec3 vX; out vec3 vXN;
void main(){
  vec3 k=vec3(uBallSquash.x,uBallSquash.y,uBallSquash.x);
  vP=uBall.xyz+aRest*uBall.w*k; vN=normalize(aRest/k); vX=vec3(0.,0.,-9.); vXN=vec3(0.,0.,-1.);
  gl_Position=uVP*vec4(vP,1.);
}`,l=f+`
in vec3 vP; uniform vec3 uCam; out vec4 c;
void main(){ float d=distance(vP,uCam)-9.; c=gl_FrontFacing?vec4(-d,d,1.,1.):vec4(d,0.,0.,1.); }`,m=`
uniform vec4 uFace;   // x, y, eye spacing, size
uniform vec4 uEyeL;   // half width, half height, turn, bend
uniform vec4 uEyeR;
uniform vec4 uMouth;  // half width, opening, bend, drop
uniform vec4 uFaceFx; // cheeks, how closed the eyes are, glance x, glance y
uniform vec3 uDims;
uniform vec2 uKinds;  // eyes: glossy, dots, tall, googly, sparkle, sleepy. mouth: smile, cat, grin, fang, tongue, tiny
float pill(vec2 p,vec2 r){float m=min(r.x,r.y);vec2 q=abs(p)-r+m;return length(max(q,0.))+min(max(q.x,q.y),0.)-m;}
float oval(vec2 p,vec2 r){float a=length(p/r),b=length(p/(r*r));return a<.001?-min(r.x,r.y):a*(a-1.)/max(b,.0001);}
vec2 eyeAt(vec2 p,float side,vec4 e){
  p.x-=side*uFace.z/uFace.w; float c=cos(e.z),s=sin(e.z); p=vec2(c*p.x+s*p.y,-s*p.x+c*p.y);
  p.y-=e.w*(p.x*p.x/(e.x*e.x)-.45); return p;
}
float eyeD(vec2 q,vec4 e){
  float k=1.-smoothstep(.022,.05,e.y), d=mix(oval(q,e.xy),pill(q,vec2(e.x,max(e.y,.02))),k);
  if(uKinds.x>4.5&&k<1.){ vec2 lid=q-vec2(0.,e.y*.24); d=mix(min(max(d,lid.y),pill(lid,vec2(e.x*1.07,.016))),d,k); }
  return d;
}
vec2 mouthAt(vec2 p){p.y+=uMouth.w;p.y-=uMouth.z*(p.x*p.x/(uMouth.x*uMouth.x)-.5);return p;}
float happy(){return smoothstep(.006,.026,uMouth.z);}
float catD(vec2 p){
  float w=max(uMouth.x*.62,.036); p.y+=uMouth.w-.012; float nose=oval(p-vec2(0.,.062),vec2(.026,.017));
  p.x=abs(p.x)-w; p.y-=.036*(p.x*p.x/(w*w)-.35); return min(nose,pill(p,vec2(w+.004,.0145)));
}
float mouthD(vec2 q){
  float h=max(.017,uMouth.y), line=pill(q,vec2(uMouth.x,h));
  if(h<.02)return line;
  vec2 g=q-vec2(0.,h*.8); float grin=max(oval(g,vec2(uMouth.x*1.05,h*1.9)),g.y+.012)-.008;
  float open=mix(oval(q,vec2(uMouth.x,h)),grin,smoothstep(.0,.02,uMouth.z));
  return mix(line,open,smoothstep(.02,.036,h));
}
float mouthAll(vec2 p){
  float d=mouthD(mouthAt(p)), h=happy();
  if(uKinds.y>.5&&uKinds.y<1.5&&h>.5){ float c=catD(p); d=uMouth.y<.03?c:min(c,mouthD(mouthAt(p*vec2(1.5,1.)+vec2(0.,.03)))*.8); }
  return d;
}
vec2 faceAt(vec3 X){return (X.xy-uFace.xy)*uDims.xy/uFace.w;}
`,n=f+`
in vec3 vP; in vec3 vN; in vec3 vX; in vec3 vXN;
layout(location=0) out vec4 c; layout(location=1) out vec4 inside;`+m+`
void main(){
  vec3 n=normalize(vN); c=vec4(n,1.);
  float m=0.;
  if(vXN.z>0.){ vec2 p=faceAt(vX);
    float d=min(min(eyeD(eyeAt(p,-1.,uEyeL),uEyeL),eyeD(eyeAt(p,1.,uEyeR),uEyeR)),mouthAll(p));
    m=1.-smoothstep(-.012,.012,d); }
  inside=vec4(0.,0.,0.,m);
}`,o=f+`
layout(location=0) in vec3 aRest; layout(location=4) in vec4 aBubble;
uniform mat4 uVP; out vec3 vN; out vec3 vP;`+g+`
void main(){ vec3 u; mat3 J; field(aBubble.xyz,u,J);
  vP=body(aBubble.xyz+u)+aRest*aBubble.w*uPose.w; vN=aRest; gl_Position=uVP*vec4(vP,1.); }`,p=f+`
in vec3 vN; in vec3 vP; uniform vec3 uCam; uniform vec3 uKey; uniform float uAmount; out vec4 c;
void main(){ vec3 n=normalize(vN), v=normalize(uCam-vP); float f=1.-max(dot(n,v),0.);
  float rim=pow(f,2.5)*.55, dotl=pow(max(dot(reflect(-v,n),uKey),0.),24.)*1.6, low=pow(max(dot(n,-uKey),0.),3.)*.5;
  c=vec4(vec3(rim+dotl+low)*uAmount,0.); }`,q=`
uniform vec3 uColor; uniform vec3 uBg; uniform float uDark;
uniform vec3 uColorB; uniform vec3 uBlend; // lower colour; foot, height, where they meet
vec3 toS(vec3 c){c=max(c,0.);return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
uniform sampler2D uPaint; uniform vec2 uLogo; // a logo's other colours; is it a logo (.3), with other colours (1); how much deeper thin jelly is dyed
vec3 tint(vec3 X){ float y=X.y, k=1.-smoothstep(uBlend.z-.34,uBlend.z+.34,(y-uBlend.x)/uBlend.y); vec3 c=mix(sqrt(uColor),sqrt(uColorB),k); c*=c;
  if(uLogo.x>.5){ vec4 p=textureLod(uPaint,vec2(X.x,-X.y)/2.5+.5,0.); c=toS(c)*(1.-p.a)+p.rgb; c=mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); }
  return c; }
vec3 absorb(vec3 c){return -log(clamp(c,vec3(.012),vec3(.985)));}
`,r=f+`
layout(location=0) in vec3 aRest; layout(location=4) in vec4 aAt; layout(location=5) in vec4 aTurn;
uniform mat4 uVP; uniform float uKind; out vec3 vP; out vec3 vN; out vec3 vAt; flat out float vPick;`+g+`
void main(){
  vec3 u; mat3 J; field(aAt.xyz,u,J); vec3 P=aAt.xyz+u, at=body(P), ax=aTurn.xyz;
  vec3 side=normalize(abs(ax.y)<.9?cross(ax,vec3(0.,1.,0.)):cross(ax,vec3(1.,0.,0.)));
  const float e=.01; vec3 a=normalize(body(P+(ax+J*ax)*e)-at), b=body(P+(side+J*side)*e)-at; b=normalize(b-a*dot(a,b));
  mat3 R=mat3(b,a,cross(b,a)); vec3 q=aRest; vN=R*(uKind>1.5?aRest:vec3(0.,1.,0.));
  if(uKind>1.5)q.y+=sign(aRest.y)*2.3;
  vP=at+R*q*aAt.w*uPose.w; vAt=aAt.xyz; vPick=aTurn.w; gl_Position=uVP*vec4(vP,1.);
}`,s=f+`
in vec3 vP; in vec3 vN; in vec3 vAt; flat in float vPick; out vec4 c;
uniform sampler2D uThick; uniform vec2 uRes; uniform vec3 uCam; uniform vec3 uKey; uniform vec3 uSun; uniform float uClear; uniform float uKind;`+q+`
void main(){
  vec4 th=texture(uThick,gl_FragCoord.xy/uRes); float d=th.b>.5?max(distance(vP,uCam)-9.-th.g/th.b,0.):0.;
  vec3 V=normalize(uCam-vP), N=normalize(vN); if(dot(N,V)<0.)N=-N;
  vec3 A=absorb(tint(vAt))*uLogo.y, col;
  if(uKind>1.5){
    float k=floor(vPick*6.); vec3 dye=k<1.?vec3(.95,.93,.88):k<2.?vec3(1.,.72,.04):k<3.?vec3(.03,.62,.88):k<4.?vec3(.98,.16,.42):k<5.?vec3(.16,.74,.22):vec3(.50,.20,.92);
    col=dye*(.42+.75*max(dot(N,uKey),0.))+pow(max(dot(reflect(-V,N),uKey),0.),18.)*.5;
    col*=exp(-A*d*.42);
  }else{
    // Foil: mostly quiet, and bright for the moment it faces a lamp.
    vec3 R=reflect(-V,N); float flash=pow(max(dot(R,uKey),0.),26.)*7.+pow(max(dot(R,uSun),0.),20.)*4.+pow(max(dot(R,normalize(vec3(-uKey.x,.35,.8))),0.),30.)*5.;
    vec3 foil=mix(vec3(1.,.93,.78),.5+.5*cos(6.28*(vPick+vec3(0.,.33,.67))+dot(N,V)*5.),.38);
    vec3 own=pow(tint(vAt),vec3(.38));
    col=(mix(own,vec3(1.),.42)*(.74+.45*max(dot(N,uKey),0.))+foil*flash)*exp(-A*d*.24);
  }
  float a=mix(exp(-d*4.5),1.-.18*min(d,1.5),uClear); c=vec4(min(col,vec3(6.))*a,a);
}`,t=f+`
layout(location=2) in vec3 aPos;
uniform vec3 uSun; uniform float uFloor; out float vT;
void main(){ float h=aPos.y-uFloor; vec2 q=aPos.xz-uSun.xz/uSun.y*h; vT=h/uSun.y; gl_Position=vec4(q/3.2,0.,1.); }`,u=f+"in float vT; out vec4 c; void main(){ c=vec4(gl_FrontFacing?vT:-vT,0.,0.,1.); }",v=f+`
out vec2 vW; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; vW=q*3.2; gl_Position=vec4(q,0.,1.); }`,w=f+`
in vec2 vW; out vec4 c; uniform sampler2D uShade; uniform float uHigh;
float thick(vec2 w,float r){
  float s=0.,k=0.;
  for(int i=0;i<16;i++){ float a=float(i)*2.39996, q=sqrt((float(i)+.5)/16.); vec2 o=vec2(cos(a),sin(a))*q*r;
    float g=1.-.6*q; s+=g*abs(textureLod(uShade,(w+o)/6.4+.5,r*9.).r); k+=g; }
  return s/k;
}
void main(){ c=vec4(thick(vW,.13+.25*uHigh),thick(vW,.42+.4*uHigh),0.,1.); }`,x=f+`
uniform mat4 uVP; uniform float uFloor; uniform vec4 uBox; out vec2 vW; // only as much floor as the shadow needs
void main(){ vW=mix(uBox.xy,uBox.zw,vec2(gl_VertexID&1,gl_VertexID>>1)); gl_Position=uVP*vec4(vW.x,uFloor,vW.y,1.); }`,y=f+`
in vec2 vW; out vec4 c;
uniform sampler2D uSoft; uniform vec4 uFoot; // radius x, radius z, height above the floor, strength
uniform vec3 uFootAt; uniform float uClear; uniform vec2 uYaw;`+q+`
void main(){
  vec2 near_far=texture(uSoft,vW/6.4+.5).rg; float near=near_far.x, far=near_far.y;
  float veil=1.-exp(-(near*1.1+far*1.3));
  vec3 through=exp(-absorb(uColor)*(.25+.85*near));
  vec3 lit=mix(vec3(1.),through*mix(.42,.86,uClear)+.03,veil*mix(.62,.72,uClear)*(1.-.35*uFoot.z));
  // Light bends inside the jelly and pools on the floor in its own colour.
  float pool=smoothstep(.35,1.5,near)*uClear;
  float heart=smoothstep(.8,1.9,near)*uClear;
  vec3 glow=(through*.5+uColor*.32)*pool*mix(.36,.30,uDark)+(through*.6+uColor*.5)*heart*mix(.34,.26,uDark);
  vec2 f=vW-uFootAt.xz; f=vec2(uYaw.x*f.x-uYaw.y*f.y,uYaw.y*f.x+uYaw.x*f.y)/uFoot.xy;
  float contact=exp(-dot(f,f)*1.35)*exp(-uFoot.z*5.)*uFoot.w;
  lit*=1.-contact*mix(vec3(.42),vec3(.62,.7,.7)-.35*uColor,.5);
  float edge=(1.-smoothstep(.62,1.,abs(vW.x)/4.6))*(1.-smoothstep(.6,1.,abs(vW.y)/3.4));
  vec3 under=toS(uBg), over=toS(mix(uBg,uBg*lit+glow,edge));
  // Only the change is painted, so the page behind stays visible.
  float a=clamp(1.-min(min(over.r/max(under.r,.02),over.g/max(under.g,.02)),over.b/max(under.b,.02)),0.,1.);
  // A grain too fine to see keeps the soft shadow free of rings.
  float grain=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  c=vec4(max(over-under*(1.-a)+grain*step(.0005,a),0.),clamp(a+grain*step(.0005,a),0.,1.));
}`,z=f+`
in vec3 vP; in vec3 vN; in vec3 vX; in vec3 vXN; out vec4 c;
uniform vec3 uCam; uniform mat4 uVP; uniform vec2 uRes; uniform vec4 uCrop; uniform vec3 uKey; uniform vec3 uSun;
uniform sampler2D uThick; uniform sampler2D uBack; uniform sampler2D uInside;
uniform float uClear; uniform float uGloss; uniform float uIsBall; uniform sampler2D uBits; uniform float uHasBits; uniform vec4 uBall; uniform float uFloor; uniform sampler2D uShade;`+q+m+`
float box(vec3 d,vec3 at,vec2 size,float soft){
  float k=dot(d,at); if(k<=0.)return 0.;
  vec3 r=normalize(cross(vec3(0.,1.,0.),at)), t=cross(at,r);
  vec2 q=abs(vec2(dot(d,r),dot(d,t))/k)-size+.09;
  float e=length(max(q,0.))+min(max(q.x,q.y),0.)-.09;
  return 1.-smoothstep(-soft,soft,e);
}
// A small photo studio: bright sweep, one big soft light, a strip, a back light.
vec3 room(vec3 d,float lamps){
  float up=d.y*.5+.5;
  vec3 low=uBg*mix(.62,.5,uDark), high=mix(uBg*.9+.16,uBg+vec3(.10),uDark);
  vec3 r=mix(low,high,smoothstep(.12,.85,up));
  vec3 side=normalize(vec3(-uKey.x*2.9,.30,.16));
  r+=lamps*vec3(1.,.985,.96)*box(d,uKey,vec2(.36,.25),.03)*(20.+16.*clamp(dot(d,vec3(0.,1.,0.))*2.4-1.2,0.,1.));
  r+=lamps*vec3(.93,.97,1.)*box(d,side,vec2(.10,.62),.05)*8.;
  r+=lamps*vec3(1.)*box(d,uSun,vec2(.7,.3),.16)*3.2;
  return r;
}
void main(){
  vec3 N=normalize(vN), V=normalize(uCam-vP);
  float nv=max(dot(N,V),0.);
  vec2 uv=(gl_FragCoord.xy-uCrop.xy)*uCrop.zw; // place on the jelly's own layers
  vec3 C=uIsBall>.5?uColor:tint(vX), A=absorb(C)*(uIsBall>.5?1.:uLogo.y); vec2 bent=uv;
  float t; vec3 Nb; float seen=0.; vec3 spark=vec3(0.);
  vec3 in1=refract(-V,N,1./1.38);
  if(uIsBall>.5){
    t=2.*uBall.w*max(dot(-in1,N),.02);
    Nb=normalize(vP+in1*t-uBall.xyz);
  }else{
    float t0=max(texture(uThick,uv).r,0.);
    vec4 q=uVP*vec4(vP+in1*t0*.75,1.); vec2 uv2=mix(uv,((q.xy/q.w*.5+.5)*uRes-uCrop.xy)*uCrop.zw,.85);
    vec4 bb=textureLod(uBack,uv2,1.);
    if(bb.a<.5){uv2=mix(uv,uv2,.35);bb=textureLod(uBack,uv2,1.);}
    float t1=max(texture(uThick,uv2).r,0.);
    t=mix(t0,min(t1,t0*1.6+.25),.6);
    vec4 wide=textureLod(uBack,uv2,3.5);
    Nb=normalize(mix(bb.xyz/max(bb.a,.01),wide.xyz/max(wide.a,.01),.45)+vec3(0.,0.,-.0001));
    vec4 ins=texture(uInside,uv2); seen=ins.a; spark=ins.rgb; bent=mix(uv,uv2,.3);
  }
  // Straight through: enter, cross, leave, and see the room.
  vec3 out1=refract(in1,-Nb,1.38); if(dot(out1,out1)<.01)out1=reflect(in1,-Nb);
  vec3 behind=room(normalize(out1),.22);
  // Looking down through it, you see the lit floor.
  vec3 leave=vP+in1*t;
  if(out1.y<-.04&&uIsBall<.5){
    vec2 w=(leave+out1*((uFloor-leave.y)/out1.y)).xz; float k=smoothstep(-.04,-.4,out1.y)*(1.-smoothstep(2.,3.1,max(abs(w.x),abs(w.y))));
    float sh=abs(textureLod(uShade,w/6.4+.5,3.).r);
    vec3 ground=uBg*mix(vec3(1.),exp(-A*sh*.8)*.9,1.-exp(-sh*2.))+C*smoothstep(.3,1.6,sh)*.5;
    behind=mix(behind,ground*.92,k);
  }
  float path=t*(uIsBall>.5?1.6/max(uBall.w*2.,.2):1.)*.78;
  vec3 clear=behind*exp(-A*path);
  // Light that entered on the far side and glows its way out.
  float entry=max(dot(Nb,uSun),0.), floorLight=max(-Nb.y,0.);
  vec3 soft=exp(-A*(.18+path*.62));
  vec3 lamp=vec3(1.,.985,.96);
  float wrap=clamp((dot(N,uKey)+.55)/1.55,0.,1.);
  vec3 milk=pow(C,vec3(.92))*(.26+.62*wrap*wrap)*mix(vec3(1.),vec3(.8),uDark)*lamp;
  vec3 glow=soft*(entry*1.05+floorLight*mix(.42,.16,uDark))*lamp;
  float thin=exp(-t*1.5);
  // The far wall mirrors the lamps back, tinted by the trip.
  vec3 inner=room(reflect(in1,-Nb),1.)-room(reflect(in1,-Nb),0.);
  vec3 echo=min(inner,vec3(9.))*exp(-A*path*1.25)*.075;
  // Light gathers at the end away from the back light.
  vec3 mid=uIsBall>.5?uBall.xyz:vec3(vP.x*.25,uFloor+.85,0.); float reach=uIsBall>.5?uBall.w:1.05;
  float gather=pow(clamp(.5-.5*dot((vP-mid)/reach,uSun),0.,1.),2.6);
  float core=clamp(t/1.7,0.,1.);
  vec3 col=mix(milk+glow*.42+soft*thin*.25,clear*.80+glow*.55+milk*.15,uClear);
  col*=mix(1.08,.80,core*(1.-gather)*mix(.6,1.,uClear));
  col+=pow(C,vec3(.8))*exp(-A*.35)*gather*mix(.16,.46,uClear)*(1.-.35*uDark)+echo*uClear*uGloss;
  col+=spark*soft*(.35+.65*uClear)*1.2;
  col*=1.-seen*.8*exp(-path*.35)*mix(.35,1.,uClear);
  // Glitter or sprinkles, already tinted by the jelly in front of them.
  if(uHasBits>.5&&uIsBall<.5){ vec4 b=texture(uBits,bent); col=col*(1.-b.a)+b.rgb; }
  // Corners near the floor get less light.
  float ground=clamp((vP.y-uFloor)/.55,0.,1.); col*=mix(mix(.74,.9,uClear),1.,ground);

  // Face, set just under the skin. On a flat logo the lamps would shine right across it, so there it stays clear of them.
  float matt=0.;
  if(uIsBall<.5&&vXN.z>-.02){
    vec2 p=faceAt(vX); float px=max(fwidth(p.x)+fwidth(p.y),.0008)*.6;
    float cheek=0.; for(int i=0;i<2;i++){ vec2 k=p-vec2((float(i)*2.-1.)*(uFace.z/uFace.w+.17),-.165); k.y*=1.45; cheek+=exp(-dot(k,k)*95.); }
    vec3 blush=pow(C,vec3(1.35))*vec3(1.,.62,.66)+vec3(.13,.015,.03);
    col=mix(col,blush*(.55+.55*wrap),min(cheek,1.)*uFaceFx.x*.55);
    // On a very dark jelly the face is light instead.
    vec3 own=tint(vec3(uFace.xy,0.)); float night=1.-smoothstep(.012,.035,dot(own,vec3(.21,.72,.07)));
    vec3 ink=mix(C*.018+vec3(.010,.006,.010),vec3(.86,.84,.80),night);
    for(int i=0;i<2;i++){
      float sd=float(i)*2.-1.; vec4 e=i==0?uEyeL:uEyeR; vec2 q=eyeAt(p,sd,e); float d=eyeD(q,e);
      col*=1.-.42*exp(-max(d,0.)*26.);
      matt=max(matt,1.-smoothstep(-.01,.05,d));
      float m=1.-smoothstep(-px,px,d), open=smoothstep(.04,.085,e.y);
      vec3 eye=ink;
      vec2 r=q/e.xy;
      int kind=int(uKinds.x+.5); vec2 look=uFaceFx.zw, g=look*.012;
      float iris=(1.-smoothstep(.35,.95,length(r-vec2(0.,-.5))))*(1.-smoothstep(-.75,.2,r.y))*open;
      if(kind==0||kind==5)eye+=C*.42*iris; else if(kind==4)eye+=(C*.62+.05)*iris;
      float shine=0.;
      if(kind==0){
        shine=max(1.-smoothstep(-px,px,oval(q-vec2(-.26*e.x,.40*e.y)-g,vec2(.36*e.x,.27*e.y))),
          .8*(1.-smoothstep(-px,px,length(q-vec2(.32*e.x,-.38*e.y)-g*.6)-.13*e.x)));
      }else if(kind==2){
        shine=1.-smoothstep(-px,px,oval(q-vec2(0.,.5*e.y)-g,vec2(.46*e.x,.22*e.y)));
      }else if(kind==3){
        // A white ball with a pupil that rolls toward whatever it looks at.
        float roll=min(e.x,e.y); vec2 at=look*vec2(.40,.36)*e.xy; at*=min(1.,.44/max(length(at/e.xy),.001));
        float pupil=1.-smoothstep(-px,px,length(q-at)-roll*.50), glint=1.-smoothstep(-px,px,length(q-at-roll*vec2(-.17,.18))-roll*.15);
        vec3 ball=vec3(.93,.94,.96)*(1.-.22*smoothstep(-.1,.9,r.y))*(1.-.18*dot(r,r));
        ball=mix(ball,ink,pupil); ball=mix(ball,vec3(1.),glint);
        eye=mix(ink,ball,open*(1.-smoothstep(-.014-px,-.014+px,d)));
      }else if(kind==4){
        // A four-point star, a dot and a crescent of light.
        vec2 s=abs(q-vec2(-.22*e.x,.34*e.y)-g)/(.62*e.x); float star=pow(sqrt(s.x)+sqrt(s.y),2.)-1.;
        shine=max(1.-smoothstep(-.12,.12,star),max(1.-smoothstep(-px,px,length(q-vec2(-.22*e.x,.34*e.y)-g)-.17*e.x),
          .9*(1.-smoothstep(-px,px,length(q-vec2(.40*e.x,-.32*e.y)-g*.6)-.15*e.x))));
        shine=max(shine,.7*(1.-smoothstep(-px,px,length(q-vec2(.02*e.x,-.62*e.y)-g*.6)-.08*e.x)));
      }else if(kind==5){
        shine=1.-smoothstep(-px,px,oval(q-vec2(-.28*e.x,-.08*e.y)-g,vec2(.25*e.x,.18*e.y)));
      }
      col=mix(col,eye,m); col=mix(col,kind==3?vec3(1.):mix(vec3(1.),vec3(.03),night),m*open*shine);
    }
    vec2 mq=mouthAt(p); float md=mouthAll(p), glad=happy(); int lips=int(uKinds.y+.5); col*=1.-.26*exp(-max(md,0.)*34.);
    if(lips==4&&glad>0.){ // a bit of tongue, peeking out
      float drop=max(uMouth.y*1.7-.012,0.); vec2 q=mq+vec2(-.008,.030+drop); float td=max(oval(q,vec2(.036,.043)*mix(.7,1.,glad)),q.y-.030);
      vec3 pink=mix(vec3(.86,.15,.20),vec3(.52,.05,.09),(1.-smoothstep(.0,.007,abs(q.x)))*(1.-smoothstep(-.012,.008,-q.y-.012))*.8);
      col=mix(col,pink,(1.-smoothstep(-px,px,td))*glad);
    }
    matt=max(matt,1.-smoothstep(-.01,.04,md));
    float mm=1.-smoothstep(-px,px,md), wideOpen=smoothstep(.03,.07,uMouth.y);
    vec3 mouth=mix(ink,vec3(.10,.008,.016),wideOpen);
    float tongue=1.-smoothstep(-px,px,oval(mq+vec2(0.,uMouth.y*.85),vec2(uMouth.x*.8,uMouth.y*.62)));
    mouth=mix(mouth,vec3(.72,.10,.14),tongue*wideOpen);
    if(lips==2)mouth=mix(mouth,vec3(.95,.95,.93),glad*wideOpen*smoothstep(-px,px,mq.y-uMouth.y*.02)*smoothstep(px,px*3.,-md-.007));
    col=mix(col,mouth,mm);
    if(lips==3&&glad>0.){ // one small fang
      vec2 q=mq-vec2(uMouth.x*.46,uMouth.y<.02?-.006:uMouth.y*.62); float t=clamp(-q.y/.036,0.,1.);
      float fd=max(max(abs(q.x)-.017*(1.-t*t),q.y),-q.y-.036); col=mix(col,vec3(.97,.97,.95),(1.-smoothstep(-px,px,fd))*glad);
    }
  }
  // Wet, glossy skin on top of everything.
  float F=.038+.962*pow(1.-nv,5.);
  vec3 rd=reflect(-V,N), calm=room(rd,0.), lampsOnly=room(rd,1.)-calm;
  if(uLogo.x>.1)lampsOnly*=1.-.94*matt;
  vec3 refl=calm*smoothstep(.0,.35,F-.038)+lampsOnly;
  col=mix(col,calm,(F-.038)*.6*uGloss)+calm*(F-.030)*uGloss*.45+lampsOnly*F*uGloss*.78;
  col+=pow(C,vec3(.7))*pow(1.-nv,2.6)*mix(.10,.22,uDark);
  vec3 over=max(col-.78,vec3(0.)); col=min(col,vec3(.78))+.22*(1.-exp(-over*2.6));
  float a=1.;
  if(uIsBall>1.5){ a=.20+.8*pow(1.-nv,2.2); a=clamp(a+dot(refl,vec3(.333))*F*uGloss*.9,0.,1.); }
  c=vec4(toS(col)*a,a);
}`;function A(a,b,c,d){let e=a.createProgram();for(let[d,f]of[[a.VERTEX_SHADER,b],[a.FRAGMENT_SHADER,c]]){let b=a.createShader(d);a.shaderSource(b,f),a.compileShader(b),a.attachShader(e,b),a.deleteShader(b)}return d&&a.transformFeedbackVaryings(e,d,a.INTERLEAVED_ATTRIBS),a.linkProgram(e),e}class B{constructor(a){this.canvas=a;let b=this.gl=a.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!0,powerPreference:"high-performance"});if(!b)throw Error("This browser cannot draw the jelly (WebGL 2 is missing).");if(!b.getExtension("EXT_color_buffer_float")&&!b.getExtension("EXT_color_buffer_half_float"))throw Error("This graphics card cannot draw the jelly.");for(let a of(this.parallel=b.getExtension("KHR_parallel_shader_compile"),this.started={skin:A(b,h,i,["oPos","oNrm"]),thick:A(b,j,l),back:A(b,j,n),bubble:A(b,o,p),bit:A(b,r,s),shade:A(b,t,u),soft:A(b,v,w),floor:A(b,x,y),jelly:A(b,j,z),ball:A(b,k,z)},this.tf=b.createTransformFeedback(),this.field=b.createTexture(),b.bindTexture(b.TEXTURE_3D,this.field),b.texStorage3D(b.TEXTURE_3D,1,b.RGBA32F,d.N,d.N,d.N),[b.TEXTURE_MIN_FILTER,b.TEXTURE_MAG_FILTER]))b.texParameteri(b.TEXTURE_3D,a,b.NEAREST);this.shapes={},this.paints={},this.empty=b.createVertexArray(),this.sphere=this.makeSphere(),this.shadeTex=this.target(256,256,b.RGBA16F,!0),this.shadeFbo=this.fbo([this.shadeTex]),this.softTex=this.target(192,192,b.RGBA16F),this.softFbo=this.fbo([this.softTex]),this.screen={fbo:null,w:0,h:0},this.fieldAt=null,this.photos=[]}ready(){if(this.p)return!0;let a=this.gl,b=Object.entries(this.started);return!(this.parallel&&!a.isContextLost()&&b.some(([,b])=>!a.getProgramParameter(b,this.parallel.COMPLETION_STATUS_KHR)))&&(this.p=Object.fromEntries(b.map(([b,c])=>[b,function(a,b){if(!a.getProgramParameter(b,a.LINK_STATUS))throw Error((a.getAttachedShaders(b)||[]).map(b=>a.getShaderInfoLog(b)).join("\n")+a.getProgramInfoLog(b));let c={p:b};for(let d=0;d<a.getProgramParameter(b,a.ACTIVE_UNIFORMS);d++){let e=a.getActiveUniform(b,d).name;c[e]=a.getUniformLocation(b,e)}return c}(a,c)])),!0)}buffer(a,b){let c=this.gl,d=c.createBuffer();return c.bindBuffer(c.ARRAY_BUFFER,d),c.bufferData(c.ARRAY_BUFFER,a,b??c.STATIC_DRAW),this.made?.push(d),d}attrib(a,b,c,d=0,e=0,f=0){let g=this.gl;g.bindBuffer(g.ARRAY_BUFFER,a),g.enableVertexAttribArray(b),g.vertexAttribPointer(b,c,g.FLOAT,!1,d,e),f&&g.vertexAttribDivisor(b,f)}index(a){let b=this.gl,c=b.createBuffer();b.bindBuffer(b.ELEMENT_ARRAY_BUFFER,c),b.bufferData(b.ELEMENT_ARRAY_BUFFER,a,b.STATIC_DRAW),this.made?.push(c)}makeSphere(){let a=this.gl,c=(0,b.v)(4),d=(0,b.v)(2),e=a.createVertexArray();a.bindVertexArray(e),this.attrib(this.buffer(c.pos),0,3),this.index(c.idx),a.bindVertexArray(null);let f=[0,0,0],g=[];for(let a=0;a<6;a++)f.push(Math.cos(a*Math.PI/3),0,Math.sin(a*Math.PI/3)),g.push(0,a+1,(a+1)%6+1);return{vao:e,n:c.idx.length,dot:this.buffer(d.pos),dotIdx:d.idx,flake:this.buffer(new Float32Array(f)),flakeIdx:new Uint16Array(g)}}shape(a){if(this.shapes[a])return this.shapes[a];let b=this.gl,d=(0,c.shapeData)(a),f=d.fine;(0,e.I)(a)&&this.tidy(a);let g=this.made=[],h=this.buffer(f.pos),i=this.buffer(f.nrm),j=this.buffer(24*f.count,b.DYNAMIC_COPY),k=b.createVertexArray();b.bindVertexArray(k),this.attrib(h,0,3),this.attrib(i,1,3);let l=b.createVertexArray();b.bindVertexArray(l),this.attrib(h,0,3),this.attrib(i,1,3),this.attrib(j,2,3,24,0),this.attrib(j,3,3,24,12),this.index(f.idx);let m=b.createVertexArray();b.bindVertexArray(m),this.attrib(this.sphere.dot,0,3),this.attrib(this.buffer(d.bubbles),4,4,0,0,1),this.index(this.sphere.dotIdx);let n={};for(let[a,c,e]of[["glitter",this.sphere.flake,this.sphere.flakeIdx],["sprinkles",this.sphere.dot,this.sphere.dotIdx]]){let f=b.createVertexArray(),g=d.bits[a];b.bindVertexArray(f),this.attrib(c,0,3),this.attrib(this.buffer(g.at),4,4,0,0,1),this.attrib(this.buffer(g.turn),5,4,0,0,1),this.index(e),n[a]={vao:f,n:e.length,count:g.count}}return b.bindVertexArray(null),b.bindBuffer(b.ARRAY_BUFFER,null),this.made=null,this.shapes[a]={made:g,dense:d.dense||1,bits:n,src:k,vao:l,out:j,bub:m,count:f.count,n:f.idx.length,bubbles:d.bubbles.length/4}}tidy(){let a=this.gl;for(let b of Object.keys(this.shapes).filter(e.I).slice(0,-3)){let c=this.shapes[b];for(let b of(c.made.forEach(b=>a.deleteBuffer(b)),[c.src,c.vao,c.bub,c.bits.glitter.vao,c.bits.sprinkles.vao]))a.deleteVertexArray(b);delete this.shapes[b]}}paint(a,b){let c=a.slice(10),d=b+c;if(d in this.paints)return this.paints[d];let f=this.gl,g=Object.keys(this.paints);g.length>3&&(f.deleteTexture(this.paints[g[0]]),delete this.paints[g[0]]);let h=(0,e.E)(c,b);if(!h)return this.paints[d]=null;let i=this.target(h.width,h.height,f.RGBA8);return f.pixelStorei(f.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),f.texSubImage2D(f.TEXTURE_2D,0,0,0,h.width,h.height,f.RGBA,f.UNSIGNED_BYTE,h),f.pixelStorei(f.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),this.paints[d]=i}target(a,b,c,d){let e=this.gl,f=e.createTexture();return e.bindTexture(e.TEXTURE_2D,f),e.texStorage2D(e.TEXTURE_2D,d?Math.floor(Math.log2(Math.max(a,b)))+1:1,c,a,b),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,d?e.LINEAR_MIPMAP_LINEAR:e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),f}fbo(a,b){let c=this.gl,d=c.createFramebuffer();if(c.bindFramebuffer(c.FRAMEBUFFER,d),a.forEach((a,b)=>c.framebufferTexture2D(c.FRAMEBUFFER,c.COLOR_ATTACHMENT0+b,c.TEXTURE_2D,a,0)),c.drawBuffers(a.map((a,b)=>c.COLOR_ATTACHMENT0+b)),b&&c.framebufferRenderbuffer(c.FRAMEBUFFER,c.DEPTH_ATTACHMENT,c.RENDERBUFFER,b),c.checkFramebufferStatus(c.FRAMEBUFFER)!==c.FRAMEBUFFER_COMPLETE)throw Error("This graphics card cannot draw the jelly.");return c.bindFramebuffer(c.FRAMEBUFFER,null),d}resize(a,b){(this.canvas.width!==a||this.canvas.height!==b)&&(this.canvas.width=a,this.canvas.height=b),this.screen.w=a,this.screen.h=b}layers(a,[b,c,d,e]){let f=this.gl,{w:g,h}=a,i=(a,b,c)=>(a=Math.max((.5*a+.5)*c,-24),(b=Math.min((.5*b+.5)*c,c+24))-a>8?[a,b]:[0,8]),[j,k]=i(b,d,g),[l,m]=i(c,e,h),n=[k-j,m-l],o=a.size,p=o&&n[0]<.6*o[0]&&n[1]<.6*o[1];if(a.idle=p?(a.idle||0)+1:0,!o||n[0]>o[0]||n[1]>o[1]||a.idle>60){let b=a=>32*Math.ceil(1.08*a/32),c=b(o&&!p?Math.max(n[0],o[0]):n[0]),d=b(o&&!p?Math.max(n[1],o[1]):n[1]);this.drop(a),a.size=[c,d],a.idle=0;let e=Math.ceil(.6*c),g=Math.ceil(.6*d);a.a=e,a.b=g,a.thick=this.target(e,g,f.RGBA16F),a.back=this.target(e,g,f.RGBA16F,!0),a.inside=this.target(e,g,f.RGBA8),a.depth=this.depth(e,g),a.thickFbo=this.fbo([a.thick]),a.backFbo=this.fbo([a.back,a.inside],a.depth),a.insideFbo=this.fbo([a.inside])}let[q,r]=a.size;return[Math.round((j+k-q)/2),Math.round((l+m-r)/2),q,r]}depth(a,b,c=0){let d=this.gl,e=d.createRenderbuffer();return d.bindRenderbuffer(d.RENDERBUFFER,e),c?d.renderbufferStorageMultisample(d.RENDERBUFFER,c,d.DEPTH_COMPONENT24,a,b):d.renderbufferStorage(d.RENDERBUFFER,d.DEPTH_COMPONENT24,a,b),e}drop(a){let b=this.gl;for(let c of["thick","back","inside","bits"])a[c]&&(b.deleteTexture(a[c]),a[c]=null);for(let c of["thickFbo","backFbo","insideFbo","bitFbo"])a[c]&&(b.deleteFramebuffer(a[c]),a[c]=null);for(let c of["depth","bitDepth"])a[c]&&(b.deleteRenderbuffer(a[c]),a[c]=null)}bitTarget(a){if(a.bits)return;let b=this.gl,[c,d]=a.size;b.activeTexture(b.TEXTURE5),a.bits=this.target(c,d,b.RGBA16F),a.bitDepth=this.depth(c,d),a.bitFbo=this.fbo([a.bits],a.bitDepth)}photo(a,b,c,d){let e=this.gl,f=this.camera;if(!f||f.w!==b){f&&(this.drop(f),e.deleteFramebuffer(f.fbo),e.deleteFramebuffer(f.flat),e.deleteRenderbuffer(f.colour),e.deleteRenderbuffer(f.deep)),f=this.camera={w:b,h:b};let a=Math.min(4,e.getParameter(e.MAX_SAMPLES));f.colour=e.createRenderbuffer(),e.bindRenderbuffer(e.RENDERBUFFER,f.colour),e.renderbufferStorageMultisample(e.RENDERBUFFER,a,e.RGBA8,b,b),f.deep=this.depth(b,b,a),f.fbo=e.createFramebuffer(),e.bindFramebuffer(e.FRAMEBUFFER,f.fbo),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.RENDERBUFFER,f.colour),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,f.deep);let c=e.createRenderbuffer();e.bindRenderbuffer(e.RENDERBUFFER,c),e.renderbufferStorage(e.RENDERBUFFER,e.RGBA8,b,b),f.flat=e.createFramebuffer(),e.bindFramebuffer(e.FRAMEBUFFER,f.flat),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.RENDERBUFFER,c)}if(this.draw(a,f),e.bindFramebuffer(e.READ_FRAMEBUFFER,f.fbo),e.bindFramebuffer(e.DRAW_FRAMEBUFFER,f.flat),e.blitFramebuffer(0,0,b,b,0,0,b,b,e.COLOR_BUFFER_BIT,e.NEAREST),e.bindFramebuffer(e.FRAMEBUFFER,f.flat),d){let a=new Uint8Array(b*b*4);e.readPixels(0,0,b,b,e.RGBA,e.UNSIGNED_BYTE,a),this.develop(a,b,c)}else{let a=e.createBuffer();e.bindBuffer(e.PIXEL_PACK_BUFFER,a),e.bufferData(e.PIXEL_PACK_BUFFER,b*b*4,e.STREAM_READ),e.readPixels(0,0,b,b,e.RGBA,e.UNSIGNED_BYTE,0),e.bindBuffer(e.PIXEL_PACK_BUFFER,null),this.photos.push({b:a,size:b,into:c,sync:e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE,0)}),e.flush()}return e.bindFramebuffer(e.FRAMEBUFFER,null),c}collect(){let a=this.gl;for(;this.photos.length;){let b=this.photos[0];if(a.clientWaitSync(b.sync,0,0)===a.TIMEOUT_EXPIRED)return;let c=new Uint8Array(b.size*b.size*4);a.bindBuffer(a.PIXEL_PACK_BUFFER,b.b),a.getBufferSubData(a.PIXEL_PACK_BUFFER,0,c),a.bindBuffer(a.PIXEL_PACK_BUFFER,null),a.deleteBuffer(b.b),a.deleteSync(b.sync),this.photos.shift(),this.develop(c,b.size,b.into)}}develop(a,b,c){let d=c.getContext("2d"),e=d.createImageData(b,b),f=e.data;for(let c=0;c<b;c++)for(let d=(b-1-c)*b*4,e=c*b*4,g=e+4*b;e<g;d+=4,e+=4){let b=a[d+3];if(!b)continue;let c=255/b;f[e]=a[d]*c,f[e+1]=a[d+1]*c,f[e+2]=a[d+2]*c,f[e+3]=b}d.putImageData(e,0,0)}poseUniforms(a,b){let c=this.gl;c.uniform1i(a.uField,0),c.uniform4fv(a.uPose,b.pose),c.uniform4f(a.uBase,b.bottom,b.height,-1,0),c.uniform3fv(a.uDims,b.dims),c.uniform3fv(a.uOff,b.off),c.uniform2f(a.uYaw,Math.cos(b.yaw),Math.sin(b.yaw)),c.uniform4fv(a.uTouch,b.touch),c.uniform3fv(a.uTouchBy,b.touchBy)}faceUniforms(a,b){let c=this.gl;a.uFace&&(c.uniform4fv(a.uFace,b.face),c.uniform4fv(a.uEyeL,b.eyeL),c.uniform4fv(a.uEyeR,b.eyeR),c.uniform4fv(a.uMouth,b.mouth),c.uniform3fv(a.uDims,b.dims),c.uniform2fv(a.uKinds,b.kinds),a.uFaceFx&&c.uniform4fv(a.uFaceFx,b.faceFx))}draw(a,b=this.screen){let c=this.gl,f=this.p,g=this.shape(a.shape),{w:h,h:i}=b,[j,k,l,m]=this.layers(b,a.bounds||[-1,-1,1,1]),{a:n,b:o}=b,p=new Float32Array(a.vp),q=h/l,r=i/m,s=(h-2*j)/l-1,t=(i-2*k)/m-1;for(let b=0;b<16;b+=4)p[b]=a.vp[b]*q+a.vp[b+3]*s,p[b+1]=a.vp[b+1]*r+a.vp[b+3]*t;c.disable(c.BLEND),c.disable(c.DEPTH_TEST),c.disable(c.CULL_FACE),c.activeTexture(c.TEXTURE0),c.bindTexture(c.TEXTURE_3D,this.field),(this.fieldAt!==a.fieldAt||void 0===a.fieldAt)&&(c.texSubImage3D(c.TEXTURE_3D,0,0,0,0,d.N,d.N,d.N,c.RGBA,c.FLOAT,a.fieldData()),this.fieldAt=a.fieldAt),c.useProgram(f.skin.p),this.poseUniforms(f.skin,a),c.bindVertexArray(g.src),c.bindBuffer(c.ARRAY_BUFFER,null),c.enable(c.RASTERIZER_DISCARD),c.bindTransformFeedback(c.TRANSFORM_FEEDBACK,this.tf),c.bindBufferBase(c.TRANSFORM_FEEDBACK_BUFFER,0,g.out),c.beginTransformFeedback(c.POINTS),c.drawArrays(c.POINTS,0,g.count),c.endTransformFeedback(),c.bindBufferBase(c.TRANSFORM_FEEDBACK_BUFFER,0,null),c.bindTransformFeedback(c.TRANSFORM_FEEDBACK,null),c.disable(c.RASTERIZER_DISCARD),c.bindVertexArray(g.vao),c.enable(c.BLEND),c.blendFunc(c.ONE,c.ONE),c.bindFramebuffer(c.FRAMEBUFFER,this.shadeFbo),c.viewport(0,0,256,256),c.clearColor(0,0,0,0),c.clear(c.COLOR_BUFFER_BIT),c.useProgram(f.shade.p),c.uniform3fv(f.shade.uSun,a.sun),c.uniform1f(f.shade.uFloor,-1),c.drawElements(c.TRIANGLES,g.n,c.UNSIGNED_SHORT,0),c.bindFramebuffer(c.FRAMEBUFFER,b.thickFbo),c.viewport(0,0,n,o),c.clear(c.COLOR_BUFFER_BIT),c.useProgram(f.thick.p),c.uniformMatrix4fv(f.thick.uVP,!1,p),c.uniform3fv(f.thick.uCam,a.cam),c.drawElements(c.TRIANGLES,g.n,c.UNSIGNED_SHORT,0),c.disable(c.BLEND),c.enable(c.DEPTH_TEST),c.enable(c.CULL_FACE),c.cullFace(c.FRONT),c.depthFunc(c.GREATER),c.clearDepth(0),c.bindFramebuffer(c.FRAMEBUFFER,b.backFbo),c.clear(c.COLOR_BUFFER_BIT|c.DEPTH_BUFFER_BIT),c.useProgram(f.back.p),c.uniformMatrix4fv(f.back.uVP,!1,p),this.faceUniforms(f.back,a),c.drawElements(c.TRIANGLES,g.n,c.UNSIGNED_SHORT,0),c.disable(c.DEPTH_TEST),c.cullFace(c.BACK),c.depthFunc(c.LEQUAL),c.clearDepth(1),a.bubbles>0&&(c.enable(c.BLEND),c.blendFunc(c.ONE,c.ONE),c.bindFramebuffer(c.FRAMEBUFFER,b.insideFbo),c.useProgram(f.bubble.p),this.poseUniforms(f.bubble,a),c.uniformMatrix4fv(f.bubble.uVP,!1,p),c.uniform3fv(f.bubble.uCam,a.cam),c.uniform3fv(f.bubble.uKey,a.key),c.uniform1f(f.bubble.uAmount,a.bubbles),c.bindVertexArray(g.bub),c.drawElementsInstanced(c.TRIANGLES,this.sphere.dotIdx.length,c.UNSIGNED_SHORT,0,g.bubbles)),c.disable(c.BLEND);let u=(a,b,d)=>{c.activeTexture(c.TEXTURE0+a),c.bindTexture(c.TEXTURE_2D,b),d&&c.generateMipmap(c.TEXTURE_2D)};u(1,b.thick),u(2,b.back,!0),u(3,b.inside),u(4,this.shadeTex,!0),a.floor&&(c.disable(c.CULL_FACE),c.bindFramebuffer(c.FRAMEBUFFER,this.softFbo),c.viewport(0,0,192,192),c.useProgram(f.soft.p),c.uniform1i(f.soft.uShade,4),c.uniform1f(f.soft.uHigh,a.foot[2]),c.bindVertexArray(this.empty),c.drawArrays(c.TRIANGLES,0,3),c.enable(c.CULL_FACE),u(6,this.softTex));let v=null;(0,e.I)(a.shape)&&(c.activeTexture(c.TEXTURE7),v=this.paint(a.shape,a.art.inks),c.bindTexture(c.TEXTURE_2D,v));let w=b=>{c.uniform1i(b.uPaint,7),c.uniform2f(b.uLogo,v?1:.3*!!(0,e.I)(a.shape),g.dense),c.uniform3fv(b.uColor,a.color),c.uniform3fv(b.uColorB,a.colorB),c.uniform3f(b.uBlend,a.bottom,a.height,a.blend),c.uniform3fv(b.uBg,a.bg),c.uniform1f(b.uDark,a.dark),c.uniform1f(b.uClear,a.clear)},x=g.bits[a.fill],y=x?Math.round(x.count*a.amount):0;if(y){let d=f.bit;this.bitTarget(b),c.bindFramebuffer(c.FRAMEBUFFER,b.bitFbo),c.viewport(0,0,l,m),c.clear(c.COLOR_BUFFER_BIT|c.DEPTH_BUFFER_BIT),c.useProgram(d.p),this.poseUniforms(d,a),w(d),c.uniformMatrix4fv(d.uVP,!1,p),c.uniform3fv(d.uCam,a.cam),c.uniform3fv(d.uKey,a.key),c.uniform3fv(d.uSun,a.sun),c.uniform1i(d.uThick,1),c.uniform2f(d.uRes,l,m),c.uniform1f(d.uKind,"sprinkles"===a.fill?2:1),c.enable(c.DEPTH_TEST),c.disable(c.CULL_FACE),c.enable(c.BLEND),c.blendFunc(c.ONE,c.ONE_MINUS_SRC_ALPHA),c.bindVertexArray(x.vao),c.drawElementsInstanced(c.TRIANGLES,x.n,c.UNSIGNED_SHORT,0,y),c.disable(c.DEPTH_TEST),c.enable(c.CULL_FACE),u(5,b.bits)}c.bindFramebuffer(c.FRAMEBUFFER,b.fbo),c.viewport(0,0,h,i),c.clear(c.COLOR_BUFFER_BIT|c.DEPTH_BUFFER_BIT),c.enable(c.BLEND);let z=a.ground??1;if(z<1?(c.blendColor(0,0,0,Math.max(0,z)),c.blendFunc(c.CONSTANT_ALPHA,c.ZERO)):c.blendFunc(c.ONE,c.ONE_MINUS_SRC_ALPHA),a.floor&&z>0){let b=f.floor;c.disable(c.CULL_FACE),c.useProgram(b.p),w(b),c.uniform3fv(b.uColor,a.floorColor),c.uniformMatrix4fv(b.uVP,!1,a.vp),c.uniform1f(b.uFloor,-1),c.uniform1i(b.uSoft,6),c.uniform4fv(b.uBox,a.floorBox||[-4.6,-3.4,4.6,3.4]),c.uniform4fv(b.uFoot,a.foot),c.uniform3fv(b.uFootAt,a.off),c.uniform2f(b.uYaw,Math.cos(a.yaw),Math.sin(a.yaw)),c.bindVertexArray(this.empty),c.drawArrays(c.TRIANGLE_STRIP,0,4),c.enable(c.CULL_FACE)}c.blendFunc(c.ONE,c.ONE_MINUS_SRC_ALPHA),c.enable(c.DEPTH_TEST);let A=b=>{c.useProgram(b.p),w(b),c.uniformMatrix4fv(b.uVP,!1,a.vp),c.uniform3fv(b.uCam,a.cam),c.uniform3fv(b.uKey,a.key),c.uniform3fv(b.uSun,a.sun),c.uniform2f(b.uRes,h,i),c.uniform4f(b.uCrop,j,k,1/l,1/m),c.uniform1i(b.uThick,1),c.uniform1i(b.uBack,2),c.uniform1i(b.uInside,3),c.uniform1i(b.uShade,4),c.uniform1f(b.uGloss,a.gloss),c.uniform1f(b.uFloor,-1),this.faceUniforms(b,a),c.uniform1i(b.uBits,5),c.uniform1f(b.uHasBits,+!!y)};if(A(f.jelly),c.uniform1f(f.jelly.uIsBall,0),c.bindVertexArray(g.vao),c.drawElements(c.TRIANGLES,g.n,c.UNSIGNED_SHORT,0),a.balls.length)for(let b of(A(f.ball),c.bindVertexArray(this.sphere.vao),a.balls))c.uniform4f(f.ball.uBall,...b.at,b.r),c.uniform2f(f.ball.uBallSquash,1/Math.sqrt(b.squash||1),b.squash||1),c.uniform1f(f.ball.uIsBall,b.film?2:1),c.uniform3fv(f.ball.uColor,b.color),c.drawElements(c.TRIANGLES,this.sphere.n,c.UNSIGNED_SHORT,0);c.bindVertexArray(null),c.disable(c.DEPTH_TEST),c.disable(c.CULL_FACE)}destroy(){this.gl.getExtension("WEBGL_lose_context")?.loseContext()}}a.s(["S",0,-1,"V",0,B],612);var C=a.i(15655);let{sin:D,cos:E,min:F,max:G,abs:H,sqrt:I,hypot:J,exp:K,tanh:L,PI:M}=Math,N=(a,b=0,c=1)=>F(c,G(b,a)),O=(a,b,c)=>a+(b-a)*c,P=a=>[1,3,5].map(b=>{let c;return(c=parseInt(a.slice(b,b+2),16)/255)<=.04045?c/12.92:((c+.055)/1.055)**2.4}),Q=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],R=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],S=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],T=a=>{let b=J(...a)||1;return a.map(a=>a/b)},U=[.09,.13,0,0],V=[.1,.016,0,-.06],W=[.1,.016,0,.05],X={idle:{eyes:[U,U],mouth:[.066,0,.042,.155],cheeks:1},wink:{eyes:[U,V],mouth:[.074,.04,.03,.175],cheeks:1.3},wide:{eyes:[[.118,.162,0,0],[.118,.162,0,0]],mouth:[.036,.046,0,.215],cheeks:.7},thinking:{eyes:[[.082,.112,0,0],[.082,.112,0,0]],mouth:[.04,0,-.012,.165],cheeks:.8},notify:{eyes:[[.1,.142,0,0],[.1,.142,0,0]],mouth:[.078,.052,.03,.185],cheeks:1.3},asleep:{eyes:[W,W],mouth:[.03,.022,0,.17],cheeks:1.1},failed:{eyes:[[.082,.056,.42,0],[.082,.056,-.42,0]],mouth:[.062,0,-.05,.185],cheeks:.3},happy:{eyes:[V,V],mouth:[.082,.056,.036,.185],cheeks:1.6},shy:{eyes:[[.098,.016,-.3,.02],[.098,.016,.3,.02]],mouth:[.034,0,-.014,.165],cheeks:2}},Y={eyes:[V,V],mouth:[.082,.056,.036,.185],cheeks:1.6},Z={eyes:[[.108,.15,0,0],[.108,.15,0,0]],mouth:[.04,.05,0,.215],cheeks:.8},$={eyes:[V,V],mouth:[.066,0,.042,.155],cheeks:1.5},_={eyes:[[.084,.112,0,0],[.084,.112,0,0]],mouth:[.034,0,.012,.15],cheeks:1.9},aa=new Float32Array(16384),ab=()=>aa,ac=a=>[...a.eyes[0],...a.eyes[1],...a.mouth,a.cheeks],ad={friendly:{quick:11,lean:1,bounce:1,breath:[.013,2.3]},calm:{quick:3.6,lean:.6,bounce:.5,breath:[.022,1.25]},playful:{quick:17,lean:2.3,bounce:1.3,breath:[.015,3.1]},shy:{quick:9,lean:.8,bounce:.75,breath:[.012,2.6]}},ae={glossy:[1,1],dots:[.56,.46],tall:[.66,1.14],googly:[1.3,.96],sparkle:[1.24,1.16],sleepy:[1.16,1.06]},af=(a,b,c=1)=>{let[d,e]=ae[b.eyes],f=b=>{let f=a.slice(b,b+4),g=N((f[1]-.02)/.03);return f[0]*=O(1,d,g),f[1]*=O(1,e*c,g),f},g=f(0),h=f(4);"sleepy"===b.eyes&&(g[2]+=.29,h[2]-=.29);let i=a.slice(8,12),j=N((i[2]-.006)/.02);return"grin"===b.mouth&&(i[0]=O(i[0],G(i[0],.096),j),i[1]=O(i[1],G(i[1],.052),j),i[3]+=.018*j),"tiny"===b.mouth&&(i[0]*=.55,i[1]*=.7,i[2]*=.6),{eyeL:g,eyeR:h,mouth:i}},ag=a=>[C.L.eyes.choices.indexOf(a.eyes),C.L.mouth.choices.indexOf(a.mouth)],ah=(a,b)=>(0,e.I)(a)&&(0,e.I)(b)&&a.slice(9)===b.slice(9),ai={...C.$,background:"#ffe9ed",dark:!1,shift:[0,0],room:[1,1],above:0,pixels:3e6};a.s(["DEFAULTS",0,ai,"Jelly",0,class{constructor(a,b={}){this.canvas=a,this.r=new B(a),this.body=new d.P,this.opt={...ai},this.calm=matchMedia("(prefers-reduced-motion: reduce)").matches,this.time=0,this.yaw=0,this.yawV=0,this.elev=.17,this.elevRest=.17,this.s=1,this.sV=0,this.lean=[0,0],this.leanV=[0,0],this.at=[0,0,0],this.v=[0,0,0],this.crouch=0,this.jump=0,this.grow=1,this.growV=0,this.gaze=[0,0],this.look=[0,0],this.lookFor=0,this.blinkIn=2,this.blink=0,this.moodName="idle",this.moodTime=0,this.expr=ac(X.idle),this.extra={think:0,notify:0,sleep:0},this.extraV={think:0,notify:0,sleep:0},this.ptr=null,this.grab=null,this.spin=null,this.coast=!1,this.grips=[],this.touch=[0,0,0,.2],this.touchBy=[0,0,0],this.touchV=[0,0,0],this.quality=1,this.slow=0,this.jobs=[],this.ground=1,this.entrance=!0,this.fear=0,this.pet=0,this.itch=3,this.near=0,this.dims=[1,1,1],this.dimsTo=[1,1,1],this.set({...ai,...b},!0),this.listen(),this.last=0,this.loop=a=>{this.raf=requestAnimationFrame(this.loop);let b=this.last?F((a-this.last)/1e3,.05):1/60,c=this.last?a-this.last:16;this.pace(a-this.last),this.last=a,this.r.ready()&&(this.update(b),this.work(c),this.render())},this.raf=requestAnimationFrame(this.loop)}set(a,b){Object.assign(this.opt,a),a.color&&(this.colorTo=P(this.opt.color)),this.colorBTo=P(this.opt.color2||this.opt.color),this.dimsTo=[this.opt.wide,this.opt.tall,this.opt.deep],a.background&&(this.bgTo=P(a.background)),"dark"in a&&(this.darkTo=+!!a.dark),b&&(this.color=[...this.colorTo],this.colorB=[...this.colorBTo],this.dims=[...this.dimsTo],this.bg=[...this.bgTo],this.dark=this.darkTo);let c=(0,e.P)(this.opt);return b?this.become(this.wanted=c):c!==this.wanted&&this.ask(this.wanted=c),this}ask(a){if(this.shape!==a){if((0,e.I)(a)){if(this.busy)return;this.busy=!(0,c.prepareShape)(a)}if((0,c.prepareShape)(a))return this.become(a);(0,c.shapeReady)(a).then(()=>{(0,e.I)(a)&&(this.busy=!1),this.wanted===a?this.shape!==a&&this.become(a):(0,e.I)(a)&&(ah(a,this.wanted)&&ah(a,this.shape)&&this.become(a),this.ask(this.wanted))})}}work(a=16){this.r.collect();let b=performance.now()+N(.3*a,5,60),c=this.jobs;for(let a=0;a<c.length&&performance.now()<b;){let b=c[a];if(!1===b())a++;else{let a=c.indexOf(b);a>=0&&c.splice(a,1)}}}become(a){let b=this.data=(0,c.shapeData)(a),d=this.shape&&ah(this.shape,a);this.shape=a,this.release(!0),this.body.use(b.lattice),this.height=b.fine.top-b.fine.bottom,this.skin=new Float32Array(3*b.coarse.count),this.badge=b.badge||(a=>{let c=0,d=2.4;for(let e=0;e<24;e++){let e=(c+d)/2;0>b.f(...a.map(a=>a*e))?c=e:d=e}return a.map(a=>a*c)})(T([.66,.72,.3]));let e=b.face,f=e.x+.07*e.scale,g=e.y-.17*e.scale,h=0,i=2;for(let a=0;a<24;a++){let a=(h+i)/2;0>b.f(f,g,a)?h=a:i=a}this.nose=[f,g,h],d||(this.calm?(this.at[1]=0,this.v[1]=0):this.entrance?(this.at[1]=1.15,this.v[1]=-1.2,this.s=1.12,this.sV=0,this.grow=.72,this.growV=4):(this.grow=.8,this.growV=5))}mood(a){return X[a]&&(this.moodName=a,this.moodTime=0,"wide"===a?this.hop(.75):"notify"===a?this.hop(1):"failed"===a?this.sV-=2.2:"asleep"!==a&&(this.sV-=1.2)),this}hop(a=1){return this.calm||!(this.at[1]<=0)||this.jump||(this.crouch=.11,this.jump=3.1*I(a)),this}spring(a){!this.calm&&this.at[1]<=0&&(this.v[1]=a,this.at[1]=.001)}place(a,b=[0,0,0]){let c=this.body.sample(a[0],a[1],a[2],b),d=this.data.fine.bottom,e=this.touch,f=this.touchBy,g=((a[0]-e[0])**2+(a[1]-e[1])**2+(a[2]-e[2])**2)/(e[3]*e[3]),h=(1-.16*g)*K(-.5*g),i=a[0]+c[0]+f[0]*h,j=a[1]+c[1]+f[1]*h,k=a[2]+c[2]+f[2]*h,l=N((j-d)/this.height,-.1,1.4),m=1+(1/I(this.s)-1)*(1.3-.6*l),n=this.scale(),o=(i*m*this.dims[0]+this.lean[0]*l*l)*n,p=(k*m*this.dims[2]+this.lean[1]*l*l)*n,q=((j-d)*this.s*this.dims[1]-.22*(this.lean[0]**2+this.lean[1]**2)*l*l)*n+this.at[1],r=E(this.yaw),s=D(this.yaw);return b[0]=r*o+s*p+this.at[0],b[2]=-s*o+r*p+this.at[2],b[1]=.5*(q+I(q*q+6e-4))+-1,b}scale(){return this.opt.size*this.grow}toBody([a,b,c]){let d=E(this.yaw),e=D(this.yaw);return[d*a-e*c,b,e*a+d*c]}ray(a,b){let c=this.box(),d=(a-c.left)/c.width*2-1,e=1-(b-c.top)/c.height*2,f=this.camera(),g=(d-f.shift[0])*f.tan*f.aspect,h=(e-f.shift[1])*f.tan;return{o:f.eye,d:T([0,1,2].map(a=>f.fwd[a]+f.right[a]*g+f.up[a]*h))}}pick(a,c){let d=this.data.coarse,e=this.skin,f=[0,0,0],{o:g,d:h}=this.ray(a,c);for(let a=0;a<d.count;a++)f[0]=d.pos[3*a],f[1]=d.pos[3*a+1],f[2]=d.pos[3*a+2],e.set(this.place(f,[0,0,0]),3*a);let i=1e9,j=null,k=(a,b)=>[a[3*b],a[3*b+1],a[3*b+2]];for(let a=0;a<d.idx.length;a+=3){let b=d.idx[a],c=d.idx[a+1],f=d.idx[a+2],l=k(e,b),m=R(k(e,c),l),n=R(k(e,f),l),o=S(h,n),p=Q(m,o);if(p<1e-9)continue;let q=R(g,l),r=Q(q,o)/p;if(r<0||r>1)continue;let s=S(q,m),t=Q(h,s)/p;if(t<0||r+t>1)continue;let u=Q(n,s)/p;u>0&&u<i&&(i=u,j={i:b,j:c,l:f,u:r,v:t})}if(!j)return null;let l=[1-j.u-j.v,j.u,j.v],m=[j.i,j.j,j.l],n=[0,1,2].map(a=>m.reduce((b,c,e)=>b+d.pos[3*c+a]*l[e],0));return{world:g.map((a,b)=>a+h[b]*i),rest:n,normal:T((0,b.I)(this.data.f,...n))}}onPlane(a,b,c){let{o:d,d:e}=this.ray(a,b),f=this.camera().fwd,g=Q(R(c,d),f)/Q(e,f);return d.map((a,b)=>a+e[b]*g)}listen(){let a=this.canvas,b=(a,b,c,d)=>{a.addEventListener(b,c,d),this.offs.push(()=>a.removeEventListener(b,c,d))};this.offs=[],a.style.touchAction="none",b(window,"pointermove",b=>{let c=this.grab||this.spin;(c?c.pointer===b.pointerId:"mouse"===b.pointerType)&&(this.ptr={x:b.clientX,y:b.clientY,over:c||b.target===a,moved:!0,when:this.time})}),b(a,"pointerdown",b=>{if(!this.grab&&!this.spin&&!b.button){try{a.setPointerCapture(b.pointerId)}catch{}this.ptr={x:b.clientX,y:b.clientY,over:!0,when:this.time},this.press(b.clientX,b.clientY,b.pointerId)}});let c=a=>{let b=this.grab||this.spin;b&&b.pointer===a.pointerId&&(this.release(),"mouse"!==a.pointerType&&(this.ptr=null))};b(a,"pointerup",c),b(a,"pointercancel",c),b(a,"lostpointercapture",c),b(document.documentElement,"pointerleave",()=>{this.grab||this.spin||(this.ptr=null)}),b(document,"visibilitychange",()=>{this.last=0,this.slow=0}),b(window,"resize",()=>{this.rect=null}),b(window,"scroll",()=>{this.rect=null},{passive:!0})}press(a,b,c=-1){let d=this.pick(a,b);if(!d)return this.spin={pointer:c,x:a,y:b,yaw:this.yaw,elev:this.elev},this.coast=!1,!1;let e=this.body.grip(d.rest,.27),f=O(.6,1.25,this.opt.softness);return e.k=5200*this.data.stiff**2,this.grab={pointer:c,x:a,y:b,hit:d,grip:e,mode:"poke",aim:d.normal.map(a=>-(.34*a)*f),tip:d.normal.map(a=>-(.27*a)*f),pull:[0,0,0],age:0},this.grips=[e],this.touch=[...d.rest,.19],this.touchBy=[0,0,0],this.touchV=[0,0,0],!0}release(a){let b=this.grab;if(this.grips=[],this.grab=null,this.spin&&(this.coast=H(this.yawV)>.8,this.spin=null),!b||a)return;let c=ad[this.opt.nature].bounce;if("poke"===b.mode)this.sV+=2.2,this.spring((1.5+1.6*F(.5,b.age))*c);else{let a=J(...b.pull);this.sV+=1.6*a,a>.55&&this.spring((1.1+1.3*a)*c)}}update(a){let b=this.opt,c=this.body,d=this.time+=a,e=b=>1-K(-a*b);this.moodTime+=a;let f=[...this.v],g=this.yawV;for(let a=0;a<3;a++)this.color[a]+=(this.colorTo[a]-this.color[a])*e(9),this.colorB[a]+=(this.colorBTo[a]-this.colorB[a])*e(9),this.dims[a]+=(this.dimsTo[a]-this.dims[a])*e(16),this.bg[a]+=(this.bgTo[a]-this.bg[a])*e(9);this.dark+=(this.darkTo-this.dark)*e(9);let h=this.moodName,i="asleep"===h,j="failed"===h,k=ad[b.nature],l=!i&&!j;"shy"!==h||this.grab||this.spin||(this.ptr=null,this.look=[-.8,-.25],this.lookFor=1);let m=this.ptr,n=m&&!i&&(d-m.when<4||this.grab);if(n){let a=this.onPlane(m.x,m.y,[this.at[0],0,1]);this.look=[N((a[0]-this.at[0])/2.6,-1,1),N((a[1]-this.data.face.y-.05)/1.9,-1,1)],this.lookFor=1.2,this.near=J(a[0]-this.at[0],a[1]+.05)}else(this.lookFor-=a)<0&&(this.look=i||.45>Math.random()?[0,0]:[1.3*Math.random()-.65,.7*Math.random()-.3],this.lookFor=1.2+2.4*Math.random());let o=this.look;i?o=[0,-.45]:n||"thinking"!==h?n||"notify"!==h?j&&(o=[.5*o[0],.4*o[1]-.35]):o=[.55,.6]:o=[-.35+.12*D(.9*d),.75];let p="shy"===b.nature&&l&&n&&!this.grab&&d-m.when<1.1?N((2.5-this.near)/1.1):0;this.fear+=(p-this.fear)*e(p>this.fear?8:1.7);let q=this.look[0]<0?1:-1,r=this.fear;r>.01&&(o=[O(o[0],.85*q,r),O(o[1],-.42,r)]);for(let a=0;a<2;a++)this.gaze[a]+=(o[a]-this.gaze[a])*e(k.quick);let s=X[h],t=0,u=0,v=1,w=[.05*this.gaze[0]*k.lean,-(.07*this.gaze[1])*k.lean];if(l&&(s=r>.45&&"idle"===h?_:this.pet>.5&&"idle"===h?$:s),this.pet=G(0,this.pet-.7*a),this.hover=!1,this.grab){let c=this.grab;if(c.age+=a,"poke"===c.mode&&J(m.x-c.x,m.y-c.y)>7){c.mode="pull";let a=c.grip.k,b=c.grip.target;c.grip=this.body.grip(c.hit.rest,.36),c.grip.k=a,c.grip.target=b,this.grips=[c.grip]}if("pull"===c.mode){let a=this.toBody(R(this.onPlane(m.x,m.y,c.hit.world),c.hit.world)),d=J(...a)||1e-6,f=O(.8,1.6,b.softness),g=f*L(d/f)/d;c.pull=a.map(a=>a*g),c.aim=c.pull.map((a,b)=>1.02*a/this.scale()/this.dims[b]),c.tip=c.pull.map((a,b)=>.34*a/this.scale()/this.dims[b]),this.touch[3]+=(.27-this.touch[3])*e(14);let h=E(this.yaw),i=D(this.yaw),j=a.map(a=>a*(1-g)*.5);t=N(h*j[0]+i*j[2],-1,1),u=N(-i*j[0]+h*j[2],-.5,.5);let k=N((c.hit.rest[1]-this.data.fine.bottom)/this.height);w=[.3*c.pull[0]*k,.3*c.pull[2]*k],v=1+.24*N(c.pull[1],-.8,1),s=Z}else v=c.hit.normal[1]>.6?.8:.94,s=Y;for(let a=0;a<3;a++)c.grip.target[a]+=(c.aim[a]-c.grip.target[a])*e("poke"===c.mode?20:26);for(let b=0;b<3;b++){let d=(c.tip[b]-this.touchBy[b])*24;this.touchBy[b]+=d*a,this.touchV[b]=d}}else if(m?.over&&!this.spin){if(m.moved||d-(this.lastPick||0)>.12){if(this.lastPick=d,this.touching=this.pick(m.x,m.y),this.touching&&m.moved&&this.lastTouch){let d=this.toBody(R(this.touching.world,this.lastTouch)),e=J(...d)/G(a,.004);if(e>.3&&"calm"===b.nature&&(this.pet=F(1.6,this.pet+3.2*a+.05)),e>.6){let a=.17*F(e,9)/J(...d);c.impulse(this.touching.rest,.3,d.map(b=>b*a))}}this.lastTouch=this.touching?.world,m.moved=!1}this.hover=!!this.touching}else this.lastTouch=null;let x=this.grab||this.spin?"grabbing":this.hover?"grab":"";if(x!==this.cursor&&(this.canvas.style.cursor=this.cursor=x),this.spin){let b=this.spin,c=b.yaw+(m.x-b.x)*.0085,d=e(24),f=this.yaw+(c-this.yaw)*d;this.yawV+=((f-this.yaw)/a-this.yawV)*e(30),this.yaw=f,this.elev+=(N(b.elev+(m.y-b.y)*.005,-.03,1.05)-this.elev)*d,b.age=(b.age||0)+a}else{if(this.coast)this.yawV*=K(-(1.5*a)),1.6>H(this.yawV)&&(this.coast=!1);else{let b=2*Math.round(this.yaw/(2*M))*M+(this.grab?.18:.42+.35*r)*this.gaze[0];this.yawV+=((b-this.yaw)*30-8.5*this.yawV)*a}this.yaw+=this.yawV*a,this.elev+=(this.elevRest-this.elev)*e(this.coast?.6:2.4)}!this.grab&&(i?v=.9+.045*D(1.7*d):j?(v=.7,this.calm||(t=.016*D(41*d)*G(0,D(1.9*d)))):"wide"===h&&(v=1.06),l&&(v+=(this.calm?0:k.breath[0])*D(d*k.breath[1])),r>.01&&(v-=.13*r,t+=.24*q*r,w[0]+=.09*q*r),"playful"===b.nature&&l&&!this.calm&&(n&&(t+=.3*this.look[0]),"idle"!==h||this.spin||this.coast||!((this.itch-=a)<0)||(this.itch=1.7+2.8*Math.random(),.24>Math.random()?(this.hop(.5),this.yawV=.5>Math.random()?11:-11,this.coast=!0):this.hop(.25+.45*Math.random()))),"wink"===h&&(w[0]+=.09),"thinking"===h&&(w[0]+=.05*D(1.6*d)),i&&(w[1]+=.1),"notify"===h&&this.moodTime>1.9&&(this.moodTime=.001,this.hop(.3))),{offX:t,offZ:u,sT:v,leanT:w,mood:s}=this.steer({offX:t,offZ:u,sT:v,leanT:w,mood:s},a);let y=this.crouch>0;if(y&&(v=1-.075*this.jump,(this.crouch-=a)<=0&&(this.v[1]=this.jump,this.at[1]=.001,this.jump=0,this.sV+=3.4)),this.at[1]>0&&(v=1+F(.14,.045*H(this.v[1]))),!this.grab)for(let c=0,d=a/4;c<4;c++)for(let a=0;a<3;a++){let c=2*M*O(7,4,b.softness);this.touchV[a]+=(-this.touchBy[a]*c*c-2*this.touchV[a]*c*O(.4,.14,b.wobble))*d,this.touchBy[a]+=this.touchV[a]*d}let z=2*M*O(3.3,2,b.softness),A=O(.34,.1,b.wobble),B=G(1,Math.ceil(240*a)),C=a/B;for(let a=0;a<B;a++){let a=y?6:1,c=y?2:A;this.sV+=((v-this.s)*z*z*a-2*c*z*this.sV)*C,this.s+=this.sV*C,this.s<.46?(this.s=.46,this.sV=G(0,this.sV)):this.s>1.5&&(this.s=1.5,this.sV=F(0,this.sV));for(let a=0;a<2;a++)this.leanV[a]+=((w[a]-this.lean[a])*190-this.leanV[a]*O(16,5,b.wobble))*C,this.lean[a]+=this.leanV[a]*C;for(let[a,b]of(this.move(C,t,u),this.growV+=((1-this.grow)*260-21*this.growV)*C,this.grow+=this.growV*C,[["think","thinking"===h],["notify","notify"===h],["sleep",i]]))this.extraV[a]+=(!!b-this.extra[a])*(b?230:420)*C,this.extraV[a]*=K(-C*(b?13:34)),this.extra[a]+=this.extraV[a]*C}let I=this.toBody(this.v.map((a,b)=>N((a-f[b])*(1===b?.42:.75),-2.6,2.6)));c.inertia(I,N((this.yawV-g)*.62,-2.5,2.5)),c.step(a,{softness:b.softness,wobble:b.wobble,stiff:this.data.stiff},this.more?.length?[...this.grips,...this.more]:this.grips);let P=ac(s),Q=e(this.grab?24:15);for(let a=0;a<P.length;a++)this.expr[a]+=(P[a]-this.expr[a])*Q;(this.blinkIn-=a)<0&&(this.blinkIn=.16>Math.random()?.24:2.2+3*Math.random(),this.blink=1),this.blink=G(0,this.blink-a/.17)}move(a,b,c){if(this.at[1]>0&&(this.v[1]-=15*a,this.at[1]+=this.v[1]*a,this.at[1]<=0)){let a=-this.v[1];this.onland?.(a),this.at[1]=0,this.v[1]=0,this.sV-=1.5*a,a>2.6&&(this.v[1]=.24*a,this.at[1]=.001)}this.v[0]+=((b-this.at[0])*210-15*this.v[0])*a,this.at[0]+=this.v[0]*a,this.v[2]+=((c-this.at[2])*210-15*this.v[2])*a,this.at[2]+=this.v[2]*a}steer(a){return a}box(){return this.rect||=this.canvas.getBoundingClientRect()}camera(a){let b=a?0:this.box(),c=a?1:1+this.opt.above,[d,e]=a?[1,1]:this.opt.room,[f,g]=a?[0,0]:this.opt.shift;a||=b.width/G(1,b.height)*c;let h=.235,i=G(1.92,1.72/(a*d),1.36/e)/h,j=[0,-1+1.02,0],k=this.elev,l=[0,j[1]+D(k)*i,E(k)*i],m=T(R(j,l)),n=[1,0,0],o=S(n,m);return{eye:l,fwd:m,right:n,up:o,tan:h*=c,aspect:a/c,dist:i,shift:[f,(g+1)/c-1]}}matrix(a,[b,c],d=1){let{eye:e,right:f,up:g,fwd:h,tan:i,aspect:j}=a,k=[[...f.map(a=>a/(i*j)),-Q(f,e)/(i*j)],[...g.map(a=>a/i),-Q(g,e)/i],[...h.map(a=>41*a/39),-(41*Q(h,e))/39-80/39],[...h,-Q(h,e)]];for(let a=0;a<4;a++)k[0][a]*=d,k[1][a]*=d,k[0][a]+=b*k[3][a],k[1][a]+=c*k[3][a];let l=new Float32Array(16);for(let a=0;a<4;a++)for(let b=0;b<4;b++)l[4*b+a]=k[a][b];return l}lights(){let a=this.opt.light*M/180,b=(a,b)=>[D(a)*E(b),D(b),E(a)*E(b)];return{key:b(a,.86),sun:b(a-2.15,.98)}}render(){this.onframe?.(this);let a=this.box();if(!a.width||!a.height||!this.r.ready())return;let b=F(devicePixelRatio||1,2,I(this.opt.pixels/(a.width*a.height)))*this.quality,c=this.camera();this.r.resize(Math.round(a.width*b),Math.round(a.height*b)),this.r.draw(this.scene(c,c.shift))}reach(a,b){let c=this.data.coarse,d=[0,0,0],e=[0,0,0],f=[9,9,-9,-9],g=[9,9,-9,-9],h=c=>{let d=a[3]*e[0]+a[7]*e[1]+a[11]*e[2]+a[15],h=(a[0]*e[0]+a[4]*e[1]+a[8]*e[2]+a[12])/d,i=(a[1]*e[0]+a[5]*e[1]+a[9]*e[2]+a[13])/d,j=c*J(a[0],a[4],a[8])/d,k=c*J(a[1],a[5],a[9])/d,l=e[1]- -1,m=e[0]-b[0]/b[1]*l,n=e[2]-b[2]/b[1]*l;f[0]=F(f[0],h-j),f[1]=F(f[1],i-k),f[2]=G(f[2],h+j),f[3]=G(f[3],i+k),g[0]=F(g[0],m),g[1]=F(g[1],n),g[2]=G(g[2],m),g[3]=G(g[3],n)};for(let a=0;a<162;a++)d[0]=c.pos[3*a],d[1]=c.pos[3*a+1],d[2]=c.pos[3*a+2],this.place(d,e),h(.1);this.touch[3]&&J(...this.touchBy)>.01&&(this.place([this.touch[0],this.touch[1],this.touch[2]],e),h(.3));let i=.95+.45*this.at[1];return{bounds:f,floorBox:[G(-4.6,g[0]-i),G(-3.4,g[1]-i),F(4.6,g[2]+i),F(3.4,g[3]+i)]}}scene(a,b,c=1){let d,e,f=this.expr,g=D(M*this.blink)**.7||0,h=this.opt,i=af(f,h,this.s<1?this.s**-.7:1);for(let a of[i.eyeL,i.eyeR])a[1]=O(a[1],.016,g),a[3]-=.012*g;let j=this.matrix(a,b,c),k=this.lights();return{shape:this.shape,art:h,fieldData:()=>this.body.texture(),fieldAt:this.body.version,...this.reach(j,k.sun),ground:this.ground,pose:[this.s,...this.lean,this.scale()],yaw:this.yaw,off:this.at,touch:this.touch,touchBy:this.touchBy,bottom:this.data.fine.bottom,height:this.height,vp:j,cam:a.eye,...k,dims:this.dims,kinds:ag(h),...i,face:this.faceOf(this.data,h,this.gaze),faceFx:[f[12]*h.blush,g,...this.gaze],foot:[this.data.foot[0]/I(this.s)*this.scale()*this.dims[0],this.data.foot[1]/I(this.s)*this.scale()*this.dims[2],this.at[1],.8],color:this.color,colorB:this.colorB,floorColor:(d=this.color,e=this.colorB,d.map((a,b)=>O(I(a),I(e[b]),.6)**2)),blend:h.blend,fill:h.fill,amount:h.amount,bg:this.bg,dark:this.dark,clear:this.opt.clear,gloss:this.opt.gloss,bubbles:this.opt.bubbles,floor:!0,balls:this.balls()}}faceOf(a,b,c=[0,0]){let d=a.face,e=b.faceSize;return"off"===b.face?[0,99,.1,1]:[d.x+(b.faceX+.1*c[0]*F(1,d.scale+.2))/b.wide,d.y+(b.faceY+.085*c[1]*F(1,d.scale+.2))/b.tall,d.eye*b.eyeGap*(.35+.65*e)*(.5+.5*b.wide),d.scale*e]}balls(){let a=[],b=this.extra,c=this.time,d=this.scale(),e=this.place([0,this.data.fine.top,0]);if(b.think>.02)for(let f=0;f<3;f++){let g=G(0,D(5.4*c-.85*f)),h=(.072+.014*g)*b.think*d;a.push({at:[e[0]+(f-1)*.25*d,e[1]+(.2+.13*g)*d,e[2]],r:h,squash:.9+.2*g,color:this.color})}if(b.notify>.02){let e=1+.07*D(6*c)*K(-(1.5*this.moodTime)),f=this.place(this.badge.map(a=>a*(1+.1*b.notify))),g=this.color[0]>.45&&this.color[1]<.35&&this.color[2]<.55;a.push({at:f,r:.165*b.notify*e*d,squash:1,color:g?[.03,.27,.95]:[.95,.03,.09]})}if(b.sleep>.02){let e=this.place([...this.nose]),f=(.05+.15*(.5+.5*D(1.7*c-.5))**1.3)*b.sleep*d;a.push({at:[e[0]+.45*f,e[1]-.1*f,e[2]+.88*f],r:f,squash:1,color:this.color.map(a=>O(a,1,.45)),film:!0})}return a}still(a={},b=150,d=!1,f){let g={...this.opt,...a},h=X[a.mood]||X.idle;d&&(g.face="on","logo"===g.shape&&(g.shape="gumdrop",g.faceX=g.faceY=0,g.faceSize=1));let i=(0,e.P)(g);if(!(0,c.prepareShape)(i)||!this.r.ready())return null;let j=(0,c.shapeData)(i),k=[this.elev,this.rect];this.elev=d?.02:.12;let l=this.camera(1),m=P(g.color),n=P(g.color2||g.color),o=this.faceOf(j,g),p=(j.fine.top-j.fine.bottom)*g.tall,q=l.tan*l.dist,r=d?3.05:F(1.6,1.84*q/G(p,2.3*g.wide)),s=(d?1.07-(o[1]-j.fine.bottom)*g.tall:1.02-p/2)/q*r,t=f||document.createElement("canvas");return(t.width!==b||t.height!==b)&&(t.width=t.height=b),this.r.photo({shape:i,art:g,fieldData:ab,fieldAt:-1,pose:[1,0,0,1],yaw:0,touch:[0,0,0,1],touchBy:[0,0,0],off:[0,0,0],bottom:j.fine.bottom,height:j.fine.top-j.fine.bottom,dims:[g.wide,g.tall,g.deep],kinds:ag(g),vp:this.matrix(l,[0,s],r),cam:l.eye,...this.lights(),face:o,...af(ac(h),g),faceFx:[g.blush*h.cheeks,0,0,0],foot:[1,1,0,0],color:m,colorB:n,floorColor:m,blend:g.blend,fill:d?"none":g.fill,amount:g.amount,bg:this.bgTo,dark:this.darkTo,clear:g.clear,gloss:g.gloss,bubbles:0,floor:!1,balls:[]},b,t),this.elev=k[0],this.rect=k[1],t}picture(a=2048){let b=(a,b,c)=>{let d=document.createElement("canvas");d.width=d.height=a;let e=d.getContext("2d",{willReadFrequently:a<500});return this.r.photo({...this.scene(this.camera(1),b,c),floor:!1,bounds:null},a,d,!0),[d,e]},[,c]=b(256,[0,0],.6),d=c.getImageData(0,0,256,256).data,e=256,f=0,g=256,h=0;for(let a=0;a<256;a++)for(let b=0;b<256;b++)d[(256*a+b)*4+3]>8&&(e=F(e,b),f=G(f,b+1),g=F(g,a),h=G(h,a+1));let i=.92/(G(f-e,h-g)/256),[j]=b(a,[-((e+f)/256-1)*i,-(1-(g+h)/256)*i],.6*i);return j}pace(a){if(a>0&&!(a>200)&&!this.jobs.length){if(this.fps=O(this.fps||60,1e3/a,.05),this.slow=N(this.slow+(a>21?1:-.5),0,50),this.good=a<18.5?(this.good||0)+1:G(0,(this.good||0)-4),this.capped){if(.25>H(this.fps/this.capped-1))return;this.capped=0}this.slow>=50&&this.quality<=.5&&this.from?(this.fps<1.1*this.from.fps&&(this.quality=this.from.quality,this.capped=this.fps),this.from=null,this.slow=0):this.slow>=50&&this.quality>.5?(this.from||={quality:this.quality,fps:this.fps},this.quality=G(.5,.85*this.quality),this.slow=this.good=0,this.raised&&(this.best=this.quality)):this.good>300&&this.quality<(this.best||1)&&(this.quality=F(this.best||1,this.quality/.85),this.good=0,this.raised=!0,this.from=null)}}destroy(){cancelAnimationFrame(this.raf),this.offs.forEach(a=>a()),this.r.destroy()}},"MOODS",0,X,"hexToLinear",0,P],42175)}]);