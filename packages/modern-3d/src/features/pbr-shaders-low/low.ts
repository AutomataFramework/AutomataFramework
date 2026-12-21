export const headerGLSL = `
uniform highp vec4 d[216];
uniform highp sampler2D offsets;`
export const resultGLSL = `
layout(location=0) out vec4 colour;
layout(location=1) out uint owner;`
export const fragmentGLSL = `
uniform highp sampler2D picture;
uniform highp vec4 drawData[20];
#define d drawData
vec3 tone(vec3 x){return sqrt(clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.));}
vec2 energy(int i){vec4 pair=d[10+i/2];return i%2==1?pair.zw:pair.xy;}
vec3 direct(vec3 base,float m,float r,vec3 n,vec3 p,vec3 l);
vec3 shade(vec3 base,float m,float r,vec3 n,vec3 p,vec3 ambient,float power){
 if(power==0.)return ambient*mix(base,vec3(.04),m);
 return ambient*mix(base,mix(vec3(.04),base,m),m)+power*direct(base,m,r,n,p,normalize(vec3(-.5,.8,.6)));
}
vec3 direct(vec3 base,float m,float r,vec3 n,vec3 p,vec3 l){
 vec3 v=normalize(d[9].xyz-p),h=normalize(v+l);
 float nv=max(.001,dot(n,v)),nl=max(0.,dot(n,l)),nh=max(0.,dot(n,h));
 vec3 f0=mix(vec3(.04),base,m),f=f0+(1.-f0)*pow(1.-clamp(dot(v,h),0.,1.),5.);
 float a=max(.0001,r*r*r*r),k=nh*nh*(a-1.)+1.;
 float visibility=.5/max(.00001,nl*sqrt(nv*nv*(1.-a)+a)+nv*sqrt(nl*nl*(1.-a)+a));
 vec3 single=f*a*visibility/(k*k);
 float index=clamp(nv,0.,1.)*19.;
 vec2 e=mix(energy(int(index)),energy(min(19,int(index)+1)),fract(index));
 float loss=1.-e.x;
 vec3 multiple=f0*f0*loss/(1.-(1.-f0)*loss);
 vec3 reflected=f0*e.x+(1.-f0)*e.y+multiple;
 vec3 diffuse=max(vec3(0),1.-reflected)*(1.-m)*base;
 return nl*(diffuse+single+multiple);
}`
export const sceneVertex = `
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec3 t;
layout(location=3) in vec2 uv0;
layout(location=4) in vec2 lightUV;
layout(location=5) in vec4 attributes;
out vec3 world,axis,tangent;out vec2 uv,uv1;out vec4 sky;
void main(){
 gl_Position=mat4(d[0],d[1],d[2],d[3])*vec4(p,1.);
 world=p;axis=n;tangent=t;uv=uv0;uv1=lightUV;sky=attributes;
}`
export const sceneFragment =
  resultGLSL +
  `
uniform highp sampler2D atlas,bumps;
in vec3 world,axis,tangent;in vec2 uv,uv1;in vec4 sky;
void main(){
 vec2 delta=(texture(bumps,uv).xy*255.-128.)/127.*d[5].y;
 vec3 n=normalize(axis+tangent*delta.x+cross(axis,tangent)*delta.y);
 vec4 lm=texture(atlas,uv1);
 float ao=d[5].w==0.?1.:.09+sky.x*(.55+.12*sky.z);
 vec3 base=d[4].rgb*texture(picture,uv).rgb;
 vec3 rgb=illuminate(base,d[4].w,d[5].x,n,world,lm.rgb*lm.a*8.*ao,d[5].w,sky.x,normalize(n+vec3(sky.yz,0.)*.5))+base*d[5].z;
 colour=vec4(tone(rgb),1.);owner=uint(round(sky.w));
}`
