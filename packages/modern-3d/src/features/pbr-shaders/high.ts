import { toneWGSL3D } from '@automataframework/3d/scene'
import { fogWGSL } from '../height-fog/fog.ts'
import { velocityWGSL } from '../motion-vectors/velocity.ts'
import { pondVertexWGSL, pondWGSL } from '../water-low/pond.ts'
export const headerWGSL = (hdr: boolean, shadow = false) => `
const creaseRadius = ${hdr ? '.06' : '.10'};
@group(0) @binding(0) var<uniform> d:array<vec4f,32>;
@group(0) @binding(1) var picture:texture_2d<f32>;
@group(0) @binding(2) var filtering:sampler;
@group(0) @binding(3) var offsets:texture_2d<f32>;
${toneWGSL3D({ uniform: 'film', group: 0, binding: 9 })}
${fogWGSL}
${velocityWGSL}
${shadow ? '@group(0) @binding(7) var<uniform> lightView:mat4x4f;' : ''}
fn projection()->mat4x4f{return ${shadow ? 'lightView' : 'mat4x4f(d[0],d[1],d[2],d[3])'};}
struct Result{@location(0) colour:vec4f,${hdr ? '@location(1) velocity:vec2f,@location(2) normal:vec4f,' : ''}@location(${hdr ? 3 : 1}) owner:u32}
fn surface(rgb:vec3f,a:f32,world:vec3f,prior:vec3f,n:vec3f,r:f32,id:f32)->Result{
 let colour=fog(rgb,d[9].xyz,world);
 let clip=projection()*vec4f(world,1);
 return Result(vec4f(${hdr ? 'colour' : 'tone(colour,clip.xy/clip.w*.5+.5)'},a),${hdr ? 'velocity(world,prior),vec4f(n*.5+.5,r),' : ''}u32(round(id)));
}
fn energy(i:i32)->vec2f{
 let pair=d[10+i/2];return select(pair.xy,pair.zw,i%2==1);
}
fn shade(base:vec3f,m:f32,r:f32,n:vec3f,p:vec3f,ambient:vec3f,power:f32)->vec3f{
 if(power==0.){return ambient*mix(base,vec3f(.04),m);}
 return ambient*mix(base,mix(vec3f(.04),base,m),m)+power*direct(base,m,r,n,p,normalize(vec3f(-.5,.8,.6)));
}
fn direct(base:vec3f,m:f32,r:f32,n:vec3f,p:vec3f,l:vec3f)->vec3f{
 let v=normalize(d[9].xyz-p);
 let h=normalize(v+l);
 let nv=max(.001,dot(n,v));let nl=max(0.,dot(n,l));let nh=max(0.,dot(n,h));
 let f0=mix(vec3f(.04),base,m);
 let f=f0+(1.-f0)*pow(1.-clamp(dot(v,h),0.,1.),5.);
 let a=max(.0001,r*r*r*r);
 let k=nh*nh*(a-1.)+1.;
 let visibility=.5/max(.00001,nl*sqrt(nv*nv*(1.-a)+a)+nv*sqrt(nl*nl*(1.-a)+a));
 let single=f*a*visibility/(k*k);
 let index=clamp(nv,0.,1.)*19.;
 let e=mix(energy(i32(index)),energy(min(19,i32(index)+1)),fract(index));
 let loss=1.-e.x;
 let multiple=f0*f0*loss/(1.-(1.-f0)*loss);
 let reflected=f0*e.x+(1.-f0)*e.y+multiple;
 let diffuse=max(vec3f(0),1.-reflected)*(1.-m)*base;
 return nl*(diffuse+single+multiple);
}`
export const sceneWGSL = (water = false) => `
${water ? pondVertexWGSL + pondWGSL : ''}
@group(0) @binding(4) var atlas:texture_2d<f32>;
@group(0) @binding(5) var bumps:texture_2d<f32>;
@group(0) @binding(6) var atlasSampler:sampler;
struct Point{@builtin(position) clip:vec4f,@location(0) world:vec3f,@location(1) axis:vec3f,@location(2) tangent:vec3f,@location(3) uv:vec2f,@location(4) uv1:vec2f,@location(5) sky:vec4f}
@vertex fn vertex(@location(0) p:vec3f,@location(1) n:vec3f,@location(2) t:vec3f,@location(3) uv:vec2f,@location(4) uv1:vec2f,@location(5) sky:vec4f)->Point{
 let world=${water ? 'displace(uv)' : 'p'};
 return Point(projection()*vec4f(world,1),world,n,t,uv,uv1,sky);
}
@fragment fn fragment(i:Point)->Result{
 if(d[8].w>0.&&dot(i.axis,d[9].xyz-i.world)<0.){discard;}
 let st=select(i.uv,i.uv*d[6].yz,d[6].y>0.);
 let bump=textureSample(bumps,filtering,st);
 let rough=select(d[5].x,clamp(bump.a+d[6].w,.04,1.),d[6].y>0.);
 let delta=(bump.xy*255.-128.)/127.*d[5].y;
 let n=normalize(i.axis+i.tangent*delta.x+cross(i.axis,i.tangent)*delta.y*(1.-2.*step(.5,d[8].w)*step(.001,i.axis.y)));
 let lm=textureSampleLevel(atlas,atlasSampler,i.uv1,0.);
 let ao=select(1.,.09+i.sky.x*(.55+.12*i.sky.z),d[5].w>0.);
 let texel=textureSample(picture,filtering,st);
 if(d[7].w>0.&&texel.a<.5){discard;}
 let base=d[4].rgb*texel.rgb;
 let baked=select(lm.rgb*lm.a*8.*ao,i.sky.xyz,d[5].w==3.);
 var visibility=1.;
 // Only a crease facing away from the sun can close a shadow bias gap.
 if(d[8].w>0.){
 let sun=lights[0].xz;
 let wall=vec2f(dot(lights[0].xyz,i.tangent),lights[0].y);
 let direction=mix(wall,sun,step(.001,abs(i.axis.y)));
 let edge=min(i.uv-d[7].xy+step(vec2f(0.),direction),d[8].xy-i.uv+step(vec2f(0.),-direction));
 visibility=smoothstep(.026,creaseRadius,min(edge.x,edge.y));
 }
 var rgb=illuminate(base,d[4].w,rough,n,i.world,baked,d[5].w,i.sky.x,ao,normalize(n+vec3f(i.sky.yz,0.)*.5),visibility);
 rgb*=.72+.28*visibility;
 // Studio softbox. Spread the lobe along the perceptual roughness ramp.
 if(d[5].w==2.){
 let eye=normalize(d[9].xyz-i.world);
 let halfVector=normalize(eye+normalize(vec3f(-.5,.8,.6)));
 let progress=sqrt(max(0.,(rough-.05)/.95));
 let width=.145+.32*progress;
 let lobe=exp((dot(halfVector,n)-1.)/(width*width));
 rgb+=vec3f(lobe*(.04-.024*progress)/(width*width)*lights[20].w);
 }
 if(d[5].z>0.){rgb=rgb*.05+base*d[5].z*film[14].z*(.06+.94*pow(max(0.,dot(n,normalize(d[9].xyz-i.world))),3.));}
 return surface(${water ? 'pond(i.uv,i.world)' : 'rgb'},1.,i.world,i.world,n,max(.004,rough),i.sky.w);
}`
const specularOcclusionWGSL = `
fn specularOcclusion(nv:f32,roughness:f32,ao:f32)->f32{
 return saturate(pow(nv+ao,exp2(-16.*roughness-1.))-1.+ao);
}`
export const priorVisibilityWGSL =
  specularOcclusionWGSL +
  `
@group(0) @binding(12) var previousAO:texture_2d<f32>;
fn visibilityAt(p:vec3f,nv:f32,r:f32)->f32{
 let clip=mat4x4f(d[24],d[25],d[26],d[27])*vec4f(p,1);
 let uv=clip.xy/max(.0001,clip.w)*vec2f(.5,-.5)+.5;
 let sample=textureSampleLevel(previousAO,skySampler,uv,0.);
 let valid=film[6].y>0.&&clip.w>0.&&all(uv>=vec2f(0))&&all(uv<=vec2f(1))&&sample.y>0.;
 return specularOcclusion(nv,r,select(1.,sample.x,valid));
}`
