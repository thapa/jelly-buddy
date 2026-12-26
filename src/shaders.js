const head = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
`

// Rest shape -> soft body -> squash, lean, spin, hop.
const bodyMath = `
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
`
export const skinVert = head + `
layout(location=0) in vec3 aRest; layout(location=1) in vec3 aRestN;
out vec3 oPos; out vec3 oNrm;` + bodyMath + `
void main(){ skin(aRest,aRestN,oPos,oNrm); gl_Position=vec4(0.,0.,0.,1.); }`
export const nullFrag = head + `out vec4 c; void main(){c=vec4(0.);}`

export const meshVert = head + `
layout(location=0) in vec3 aRest; layout(location=1) in vec3 aRestN;
layout(location=2) in vec3 aPos; layout(location=3) in vec3 aNrm;
uniform mat4 uVP;
out vec3 vP; out vec3 vN; out vec3 vX; out vec3 vXN;
void main(){ vP=aPos; vN=aNrm; vX=aRest; vXN=aRestN; gl_Position=uVP*vec4(aPos,1.); }`

// The little jelly balls: thinking dots, badge, sleep bubble.
export const ballVert = head + `
layout(location=0) in vec3 aRest;
uniform mat4 uVP; uniform vec4 uBall; uniform vec2 uBallSquash;
out vec3 vP; out vec3 vN; out vec3 vX; out vec3 vXN;
void main(){
  vec3 k=vec3(uBallSquash.x,uBallSquash.y,uBallSquash.x);
  vP=uBall.xyz+aRest*uBall.w*k; vN=normalize(aRest/k); vX=vec3(0.,0.,-9.); vXN=vec3(0.,0.,-1.);
  gl_Position=uVP*vec4(vP,1.);
}`

export const thickFrag = head + `
in vec3 vP; uniform vec3 uCam; out vec4 c;
void main(){ float d=distance(vP,uCam)-9.; c=gl_FrontFacing?vec4(-d,d,1.,1.):vec4(d,0.,0.,1.); }`

const faceMath = `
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
`
// Back of the jelly: its shape, and the face when it is seen from behind.
export const backFrag = head + `
in vec3 vP; in vec3 vN; in vec3 vX; in vec3 vXN;
layout(location=0) out vec4 c; layout(location=1) out vec4 inside;` + faceMath + `
void main(){
  vec3 n=normalize(vN); c=vec4(n,1.);
  float m=0.;
  if(vXN.z>0.){ vec2 p=faceAt(vX);
    float d=min(min(eyeD(eyeAt(p,-1.,uEyeL),uEyeL),eyeD(eyeAt(p,1.,uEyeR),uEyeR)),mouthAll(p));
    m=1.-smoothstep(-.012,.012,d); }
  inside=vec4(0.,0.,0.,m);
}`

export const bubbleVert = head + `
layout(location=0) in vec3 aRest; layout(location=4) in vec4 aBubble;
uniform mat4 uVP; out vec3 vN; out vec3 vP;` + bodyMath + `
void main(){ vec3 u; mat3 J; field(aBubble.xyz,u,J);
  vP=body(aBubble.xyz+u)+aRest*aBubble.w*uPose.w; vN=aRest; gl_Position=uVP*vec4(vP,1.); }`
export const bubbleFrag = head + `
in vec3 vN; in vec3 vP; uniform vec3 uCam; uniform vec3 uKey; uniform float uAmount; out vec4 c;
void main(){ vec3 n=normalize(vN), v=normalize(uCam-vP); float f=1.-max(dot(n,v),0.);
  float rim=pow(f,2.5)*.55, dotl=pow(max(dot(reflect(-v,n),uKey),0.),24.)*1.6, low=pow(max(dot(n,-uKey),0.),3.)*.5;
  c=vec4(vec3(rim+dotl+low)*uAmount,0.); }`

const colourMath = `
uniform vec3 uColor; uniform vec3 uBg; uniform float uDark;
uniform vec3 uColorB; uniform vec3 uBlend; // lower colour; foot, height, where they meet
vec3 toS(vec3 c){c=max(c,0.);return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
uniform sampler2D uPaint; uniform vec2 uLogo; // a logo's other colours; is it a logo (.3), with other colours (1); how much deeper thin jelly is dyed
vec3 tint(vec3 X){ float y=X.y, k=1.-smoothstep(uBlend.z-.34,uBlend.z+.34,(y-uBlend.x)/uBlend.y); vec3 c=mix(sqrt(uColor),sqrt(uColorB),k); c*=c;
  if(uLogo.x>.5){ vec4 p=textureLod(uPaint,vec2(X.x,-X.y)/2.5+.5,0.); c=toS(c)*(1.-p.a)+p.rgb; c=mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); }
  return c; }
vec3 absorb(vec3 c){return -log(clamp(c,vec3(.012),vec3(.985)));}
`

// Glitter and sprinkles: small solid pieces that ride along with the jelly.
export const bitVert = head + `
layout(location=0) in vec3 aRest; layout(location=4) in vec4 aAt; layout(location=5) in vec4 aTurn;
uniform mat4 uVP; uniform float uKind; out vec3 vP; out vec3 vN; out vec3 vAt; flat out float vPick;` + bodyMath + `
void main(){
  vec3 u; mat3 J; field(aAt.xyz,u,J); vec3 P=aAt.xyz+u, at=body(P), ax=aTurn.xyz;
  vec3 side=normalize(abs(ax.y)<.9?cross(ax,vec3(0.,1.,0.)):cross(ax,vec3(1.,0.,0.)));
  const float e=.01; vec3 a=normalize(body(P+(ax+J*ax)*e)-at), b=body(P+(side+J*side)*e)-at; b=normalize(b-a*dot(a,b));
  mat3 R=mat3(b,a,cross(b,a)); vec3 q=aRest; vN=R*(uKind>1.5?aRest:vec3(0.,1.,0.));
  if(uKind>1.5)q.y+=sign(aRest.y)*2.3;
  vP=at+R*q*aAt.w*uPose.w; vAt=aAt.xyz; vPick=aTurn.w; gl_Position=uVP*vec4(vP,1.);
}`
export const bitFrag = head + `
in vec3 vP; in vec3 vN; in vec3 vAt; flat in float vPick; out vec4 c;
uniform sampler2D uThick; uniform vec2 uRes; uniform vec3 uCam; uniform vec3 uKey; uniform vec3 uSun; uniform float uClear; uniform float uKind;` + colourMath + `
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
}`

// Seen from the light: how much jelly each spot on the floor sits behind.
export const shadeVert = head + `
layout(location=2) in vec3 aPos;
uniform vec3 uSun; uniform float uFloor; out float vT;
void main(){ float h=aPos.y-uFloor; vec2 q=aPos.xz-uSun.xz/uSun.y*h; vT=h/uSun.y; gl_Position=vec4(q/3.2,0.,1.); }`
export const shadeFrag = head + `in float vT; out vec4 c; void main(){ c=vec4(gl_FrontFacing?vT:-vT,0.,0.,1.); }`

// The shadow, softened once on a small map: r is the near part, g the wide one.
export const softVert = head + `
out vec2 vW; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; vW=q*3.2; gl_Position=vec4(q,0.,1.); }`
export const softFrag = head + `
in vec2 vW; out vec4 c; uniform sampler2D uShade; uniform float uHigh;
float thick(vec2 w,float r){
  float s=0.,k=0.;
  for(int i=0;i<16;i++){ float a=float(i)*2.39996, q=sqrt((float(i)+.5)/16.); vec2 o=vec2(cos(a),sin(a))*q*r;
    float g=1.-.6*q; s+=g*abs(textureLod(uShade,(w+o)/6.4+.5,r*9.).r); k+=g; }
  return s/k;
}
void main(){ c=vec4(thick(vW,.13+.25*uHigh),thick(vW,.42+.4*uHigh),0.,1.); }`

export const floorVert = head + `
uniform mat4 uVP; uniform float uFloor; uniform vec4 uBox; out vec2 vW; // only as much floor as the shadow needs
void main(){ vW=mix(uBox.xy,uBox.zw,vec2(gl_VertexID&1,gl_VertexID>>1)); gl_Position=uVP*vec4(vW.x,uFloor,vW.y,1.); }`
export const floorFrag = head + `
in vec2 vW; out vec4 c;
uniform sampler2D uSoft; uniform vec4 uFoot; // radius x, radius z, height above the floor, strength
uniform vec3 uFootAt; uniform float uClear; uniform vec2 uYaw;` + colourMath + `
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
}`

const roomMath = `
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
`

export const jellyFrag = head + `
in vec3 vP; in vec3 vN; in vec3 vX; in vec3 vXN; out vec4 c;
uniform vec3 uCam; uniform mat4 uVP; uniform vec2 uRes; uniform vec4 uCrop; uniform vec3 uKey; uniform vec3 uSun;
uniform sampler2D uThick; uniform sampler2D uBack; uniform sampler2D uInside;
uniform float uClear; uniform float uGloss; uniform float uIsBall; uniform sampler2D uBits; uniform float uHasBits; uniform vec4 uBall; uniform float uFloor; uniform sampler2D uShade;
uniform vec4 uHat; uniform vec4 uRims; // where a hat rests and how wide; how big, wide, high and dark the glasses are
` + colourMath + faceMath + `` + roomMath + `void main(){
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

  // A hat keeps the light off the head under it.
  if(uHat.w>0.&&uIsBall<.5){ float d=length((vP-uHat.xyz)*vec3(1.,1.25,1.))/uHat.w; col*=1.-.52*(1.-smoothstep(.62,1.75,d)); }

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
    // Glasses throw a soft shadow, away from the lamp.
    if(uRims.w>0.){
      vec2 g=p+vec2(uKey.x*.05,.045); g.x=abs(g.x)-uFace.z/uFace.w; float d=pill(g,uRims.xy);
      col*=1.-uRims.w*mix(exp(-abs(d)*22.),1.-smoothstep(-.05,.09,d),uRims.z);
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
}`


// Hats and glasses. The same few lines draw them and, from the lamp's side, their shadow.
export const wearVert = head + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec4 aDye; layout(location=3) in vec4 aUse; // u, v, what it is made of, which eye
uniform mat4 uVP; uniform mat4 uAt; uniform vec4 uForm; // how far apart the eyes are, how bent, how the tip swings
uniform vec3 uSun; uniform float uFloor; uniform float uCast;
out vec3 vP; out vec3 vN; out vec3 vX; out float vT; out vec3 vUse; out vec4 vDye;
void main(){
  vec3 p=aPos, n=aNrm; p.x+=aUse.w*uForm.x; p.z-=uForm.y*p.x*p.x; n.x+=2.*uForm.y*p.x*n.z;
  float h=max(p.y,0.); p.xz+=uForm.zw*h*h; n.y-=2.*h*dot(uForm.zw,n.xz);
  mat3 A=mat3(uAt); vec3 w=(uAt*vec4(p,1.)).xyz;
  vP=w; vN=A*(n/vec3(dot(A[0],A[0]),dot(A[1],A[1]),dot(A[2],A[2]))); vX=p; vUse=aUse.xyz; vDye=aDye; vT=0.;
  if(uCast>.5){ float up=w.y-uFloor; vec2 q=w.xz-uSun.xz/uSun.y*up; vT=up/uSun.y; gl_Position=vec4(q/3.2,0.,1.); }
  else gl_Position=uVP*vec4(w,1.);
}`
export const wearFrag = head + `
in vec3 vP; in vec3 vN; in vec3 vX; in float vT; in vec3 vUse; in vec4 vDye; out vec4 c;
uniform vec3 uCam; uniform vec3 uKey; uniform vec3 uSun; uniform float uCast; uniform vec3 uOwn; uniform vec4 uLens; uniform float uFoot;` + colourMath + roomMath + `
float noise(vec3 p){ return sin(p.x)*sin(p.y+1.3*sin(p.z))*sin(p.z+.7*sin(p.x*.7)); }
void main(){
  if(uCast>.5){ c=vec4((gl_FrontFacing?vT:-vT)*2.2,0.,0.,1.); return; }
  vec3 N=normalize(vN), V=normalize(uCam-vP), C=mix(vDye.rgb,vDye.rgb*uOwn,vDye.a); int kind=int(vUse.z+.5);
  if(kind==8&&dot(N,V)<0.)N=-N;
  float gloss=0., metal=0., fuzz=0., wrap=.35, line=1., dim=mix(1.,.42,uDark);
  if(kind==0)gloss=1.;
  else if(kind==1)fuzz=.5;
  else if(kind==2){
    // Knitted: rows of small V-shaped stitches.
    vec2 q=vUse.xy; float far=max(fwidth(q.x),fwidth(q.y)); q.y+=abs(fract(q.x)-.5)*.9; vec2 g=fract(q)-.5; float x=abs(abs(g.x)-.25);
    float h=1.-smoothstep(.06,.27,x)*.75; h*=1.-.55*smoothstep(.28,.5,abs(g.y)); line=mix(mix(.52,1.14,h),.93,smoothstep(.25,.7,far)); fuzz=.6;
  }
  else if(kind==3){ float r=.5+.5*cos(vUse.x*6.2832); line=mix(.55,1.12,pow(r,.7)); fuzz=.6; }
  else if(kind==4){ metal=1.; gloss=1.; }
  else if(kind==5){
    // Paper with slanted stripes.
    float q=vUse.x+vUse.y*.55, w=max(fwidth(q),.001), s=abs(fract(q)-.5); C=mix(C,vec3(.92,.90,.86),smoothstep(-w,w,s-.27)); gloss=.32;
  }
  else if(kind==6){ float n=noise(vX*62.)*.6+noise(vX*131.+2.)*.4; line=1.+.24*n; N=normalize(N+.38*vec3(noise(vX*88.+1.),noise(vX*88.+4.),noise(vX*88.+7.))); fuzz=1.; wrap=.6; }
  else if(kind==7){ gloss=.42; fuzz=.25; }
  float nv=max(dot(N,V),0.), key=clamp((dot(N,uKey)+wrap)/(1.+wrap),0.,1.), back=max(dot(N,uSun),0.), up=N.y*.5+.5;
  vec3 r=reflect(-V,N), sky=mix(mix(uBg*.42,uBg*.30+.34,up),mix(uBg*.5+.03,uBg*.6+.15,up),uDark);
  vec3 lit=sky+vec3(1.,.985,.96)*(key*mix(.60,.66,uDark)+back*.16);
  // It stands in the jelly's own glow.
  float low=1.-smoothstep(0.,.55,vP.y-uFoot); lit+=pow(uColor,vec3(.8))*low*(1.-up)*.35; lit*=mix(1.,.80,low*(1.-up));
  if(kind==8){
    float F=.04+.96*pow(1.-nv,5.), k=dot(vUse.xy,vec2(.62,.78)), w=fwidth(k); vec3 shine=min(room(r,1.),vec3(2.5));
    float glare=(smoothstep(-w,w,k-.18)*smoothstep(w,-w,k-.42)+smoothstep(-w,w,k-.52)*smoothstep(w,-w,k-.60))*mix(.16,.20,uLens.w);
    vec3 own=uLens.rgb*(uLens.w>.6?vec3(.5+.9*max(-vUse.y,0.)):lit); float a=uLens.w; F*=mix(.8,.45,step(.6,uLens.w)); vec3 col=own*a+shine*F; float b=clamp(a+dot(shine,vec3(.333))*F,0.,1.);
    col/=max(b,.001); b=b+glare*(1.-b); c=vec4(mix(toS(min(col,1.)),vec3(1.),glare)*b,b); return;
  }
  vec3 col=C*lit*line;
  col+=pow(C,vec3(.6))*fuzz*pow(1.-nv,2.4)*(.16+.5*back+.3*key)*mix(1.,.7,uDark);
  if(metal>.5){
    // Polished: a bright sky, a dark horizon, the floor's light from below, and the lamps.
    float y=r.y+.12*r.x; vec3 lamps=min(room(r,1.)-room(r,0.),vec3(6.)); float g=mix(.62,.26,smoothstep(-.7,-.08,y))+.95*smoothstep(-.06,.5,y)*(1.-.35*smoothstep(.55,.95,y));
    col=C*(.10+.30*lit+g*mix(1.,.8,uDark)+lamps*.35)+vec3(1.,.93,.75)*(lamps*.07+pow(1.-nv,4.)*.25);
  }
  else if(gloss>0.){ float F=.045+.955*pow(1.-nv,5.); vec3 calm=room(r,0.), lamps=min(room(r,1.)-calm,vec3(14.)); col=mix(col,calm,(F-.045)*.55*gloss)+lamps*F*gloss*.75; }
  vec3 over=max(col-.78,vec3(0.)); col=min(col,vec3(.78))+.22*(1.-exp(-over*2.6));
  c=vec4(toS(col),1.);
}`
