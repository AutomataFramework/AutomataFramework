import { pondVertexGLSL, pondGLSL } from '../water-low/pond.ts'
import { fogGLSL } from '../height-fog/fog.ts'
import { toneShader3D } from '../tone-map/shader.ts'
export const headerGLSL = `
uniform highp vec4 d[24];
uniform highp sampler2D offsets;`
export const resultGLSL = `
layout(location=0) out vec4 colour;
layout(location=1) out uint owner;`
export const fragmentGLSL = `
uniform highp sampler2D picture;
uniform highp vec4 drawData[20];
#define d drawData
${toneShader3D(true)}
${fogGLSL}
vec3 finishColour(vec3 rgb,vec3 p){return tone(fog(rgb,d[9].xyz,p),gl_FragCoord.xy/film[6].zw);}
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
${pondVertexGLSL}
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec3 t;
layout(location=3) in vec2 uv0;
layout(location=4) in vec2 lightUV;
layout(location=5) in vec4 attributes;
out vec3 world,axis,tangent;out vec2 uv,uv1;out vec4 sky;
void main(){
 world=d[6].x>0.?displace(uv0):p;
 gl_Position=mat4(d[0],d[1],d[2],d[3])*vec4(world,1.);
 axis=n;tangent=t;uv=uv0;uv1=lightUV;sky=attributes;
}`
export const sceneFragment =
  resultGLSL +
  `
${pondGLSL}
uniform highp sampler2D atlas,bumps;
in vec3 world,axis,tangent;in vec2 uv,uv1;in vec4 sky;
void main(){
 if(d[8].w>0.&&dot(axis,d[9].xyz-world)<0.)discard;
 vec2 st=d[6].y>0.?uv*d[6].yz:uv;
 vec4 bump=texture(bumps,st);
 float rough=d[6].y>0.?clamp(bump.a+d[6].w,.04,1.):d[5].x;
 vec2 delta=(bump.xy*255.-128.)/127.*d[5].y;
 vec3 n=normalize(axis+tangent*delta.x+cross(axis,tangent)*delta.y*(1.-2.*step(.5,d[8].w)*step(.001,axis.y)));
 vec4 lm=textureLod(atlas,uv1,0.);
 float ao=d[5].w==0.?1.:.09+sky.x*(.55+.12*sky.z);
 vec4 texel=texture(picture,st);
 if(d[7].w>0.&&texel.a<.5)discard;
 vec3 base=d[4].rgb*texel.rgb;
 float visibility=1.;
 if(d[8].w>0.){
 vec2 edge=min(uv-d[7].xy,d[8].xy-uv);
 visibility=smoothstep(.024,.07,min(edge.x,edge.y));
 }
 vec3 rgb=illuminate(base,d[4].w,rough,n,world,d[5].w==3.?sky.xyz:lm.rgb*lm.a*8.*ao,d[5].w,sky.x,ao,normalize(n+vec3(sky.yz,0.)*.5),visibility);
 rgb*=.55+.45*visibility;
 if(d[5].w==2.){
 float reflection=reflect(normalize(world-d[9].xyz),n).y;
 float spread=.045+.46*sqrt(rough);
 float strip=exp(-pow(abs(reflection-.81)/spread,2.))*(.21*(1.-sqrt(rough))+.015)/spread;
 rgb+=vec3(strip*smoothstep(.12,.28,n.y)*lights[20].w);
 }
 if(d[5].z>0.){rgb=rgb*.05+base*d[5].z*film[14].z*(.06+.94*pow(max(0.,dot(n,normalize(d[9].xyz-world))),3.));}
 if(d[6].x>0.)rgb=pond(uv,world);
 colour=vec4(finishColour(rgb,world),1.);owner=uint(round(sky.w));
}`
