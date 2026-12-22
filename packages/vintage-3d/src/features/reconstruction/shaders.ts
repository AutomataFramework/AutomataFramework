import { toneGLSL3D, toneWGSL3D, sharpenGLSL3D, sharpenWGSL3D } from '@automataframework/3d/scene'
const slot = { uniform: 'grade', group: 0, binding: 4 }
import { edgesGLSL, edgesWGSL } from '../edges/edges.ts'
import { weatherGLSL, weatherWGSL } from '../atmosphere/atmosphere.ts'
export function screenShaders3D(pack: boolean) {
  return {
    vertex: `void main(){
   vec2 uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
   gl_Position=vec4(uv*2.-1.,0.,1.);
 }`,
    fragment: `uniform highp sampler2D image; out vec4 pixel;
 ${
   pack
     ? `void main(){
   uint z=uint(round(texelFetch(image,ivec2(gl_FragCoord.xy),0).r*16777215.));
   pixel=vec4(uvec3(z,z>>8,z>>16)&255u,255u)/255.;
 }`
     : `
 uniform highp usampler2D owners;
 uniform vec4 s[4];
 ${toneGLSL3D('grade')}${sharpenGLSL3D('grade', 'image')}
 ${edgesGLSL}${weatherGLSL}

vec2 transition(vec2 f,float pitch){
  vec2 edge=vec2(.15,.19);
  return mix(f,smoothstep(edge,1.-edge,f),smoothstep(.76,2.55,pitch));
}
vec3 aperture(vec3 base,vec2 grid,vec2 screen,float pitch){
  vec2 phase=6.2831853*fract((pitch<3.?screen/3.:grid)-.5);
  vec2 c=cos(phase);
  float fine=smoothstep(4.35,7.4,pitch);
  vec2 opening=c-.47*fine*(2.*c*c-1.)+.17*smoothstep(6.4,9.1,pitch)*c*(4.*c*c-3.);
  float luma=dot(base,vec3(.25,.65,.10));
  float mask=dot(opening,vec2(.09,.14*(1.52-1.21*smoothstep(.08,.93,luma))));
  float wing=sin(phase.x)*(1.-.45*fine*c.x);
  vec3 stripes=vec3(-.50*c.x-.866*wing,c.x,-.50*c.x+.866*wing);
  vec3 modulation=vec3(mask)+.13*stripes*smoothstep(2.8,6.1,pitch);
  float low=dot(c,vec2(.065,.17));
  return base+mix(vec3(low),modulation,smoothstep(2.15,3.6,pitch))*base*(1.-base);
}
 vec3 nativeAt(ivec2 p){
   ivec2 size=textureSize(image,0);
   p=clamp(p,ivec2(0),size-1);
   ivec2 q=ivec2(p.x,size.y-1-p.y);
   uint id=labelAt(q);
   vec4 c=texelFetch(image,q,0);
   return weather(c,p-ivec2(s[3].zw),size,id)*(outline(q,id,c.a)?0.65:1.);
 }
 vec3 composite(vec2 grid,float pitch){
     ivec2 p=ivec2(floor(grid-0.5));vec2 f=fract(grid-0.5);
     if(s[0].w>0.){f=transition(f,pitch);}
     return mix(mix(nativeAt(p),nativeAt(p+ivec2(1,0)),f.x),
              mix(nativeAt(p+ivec2(0,1)),nativeAt(p+ivec2(1)),f.x),f.y);
 }
 void main(){
   vec2 screen=vec2(gl_FragCoord.x,s[3].y-gl_FragCoord.y);
   vec2 size=vec2(textureSize(image,0));
   vec2 uv=screen/s[3].xy;
   vec2 grid=uv*size;
   vec2 scale=s[3].xy/size;
   float pitch=min(scale.x,scale.y);
   vec3 base;
   if(s[0].z<0.)base=nativeAt(ivec2(grid));
   else{
     base=composite(grid,pitch);
     if(s[0].w>0.){
       vec2 field=abs(uv*2.-1.);
       float rim=.16*smoothstep(.51,1.,max(field.x,field.y))*smoothstep(1.9,4.5,pitch);
       if(rim>0.){
         vec2 shift=vec2(.3,0.);
         base.r=mix(base.r,composite(grid-shift,pitch).r,rim);
         base.b=mix(base.b,composite(grid+shift,pitch).b,rim);
       }
     }
     if(s[0].z>0.){
       vec3 halo=vec3(0.);
       for(int i=0;i<24;i++){
         float ring=float(i/6);
         float angle=float(i)*1.04719755+ring*0.4;
         vec2 delta=vec2(cos(angle),sin(angle))*(1.65+ring*2.85);
         vec2 at=uv+delta/size;
         vec3 c=textureLod(image,vec2(at.x,1.-at.y),0.).rgb;
         halo+=c*(1.-ring*0.21)*smoothstep(0.58,0.89,c.r)*smoothstep(0.16,0.42,c.r-c.b);
       }
       base+=halo*0.051*(1.-base);
     }
   }
   vec2 tap=vec2(uv.x,1.-uv.y);
   if(grade[4].z>0.)base+=sharpen(tap)-textureLod(image,tap,0.).rgb;
   base=tone(base,uv);
   if(s[0].w>0.){
     base=aperture(base,grid,screen,pitch);
   }
   pixel=vec4(base,1.);
 }`
 }`,
    wgsl: `
 @vertex fn vertex(@builtin(vertex_index) index:u32)->@builtin(position) vec4f{
   let uv=vec2f(select(0.,2.,index==1u),select(0.,2.,index==2u));
   return vec4f(uv*2.-1.,0.,1.);
 }
 ${
   pack
     ? `
 @group(0) @binding(0) var image:texture_depth_2d;
 @fragment fn fragment(@builtin(position) pos:vec4f)->@location(0) vec4f{
   let z=u32(round(textureLoad(image,vec2i(pos.xy),0)*16777215.));
   return vec4f(vec3f(vec3u(z,z>>8u,z>>16u)&vec3u(255u))/255.,1.);
 }`
     : `
 @group(0) @binding(0) var image:texture_2d<f32>;
 @group(0) @binding(1) var linear:sampler;
 @group(0) @binding(2) var owners:texture_2d<u32>;
 @group(0) @binding(3) var<uniform> s:array<vec4f,4>;
 ${toneWGSL3D(slot)}${sharpenWGSL3D(slot, 'image')}
 ${edgesWGSL}${weatherWGSL}

fn transition(f:vec2f,pitch:f32)->vec2f{
  var edge=vec2f(.15,.19);
  return mix(f,smoothstep(edge,1.-edge,f),smoothstep(.76,2.55,pitch));
}
fn aperture(base:vec3f,grid:vec2f,screen:vec2f,pitch:f32)->vec3f{
  var phase=6.2831853*fract(select(grid,screen/3.,pitch<3.)-.5);
  var c=cos(phase);
  var fine=smoothstep(4.35,7.4,pitch);
  var opening=c-.47*fine*(2.*c*c-1.)+.17*smoothstep(6.4,9.1,pitch)*c*(4.*c*c-3.);
  var luma=dot(base,vec3f(.25,.65,.10));
  var mask=dot(opening,vec2f(.09,.14*(1.52-1.21*smoothstep(.08,.93,luma))));
  var wing=sin(phase.x)*(1.-.45*fine*c.x);
  var stripes=vec3f(-.50*c.x-.866*wing,c.x,-.50*c.x+.866*wing);
  var modulation=vec3f(mask)+.13*stripes*smoothstep(2.8,6.1,pitch);
  let low=dot(c,vec2f(.065,.17));
  return base+mix(vec3f(low),modulation,smoothstep(2.15,3.6,pitch))*base*(1.-base);
}
 fn nativeAt(position:vec2i)->vec3f{
   let size=vec2i(textureDimensions(image));
   let p=clamp(position,vec2i(0),size-1);
   let id=labelAt(p);
   let c=textureLoad(image,p,0);
   return weather(c,p-vec2i(s[3].zw),size,id)*select(1.,0.65,outline(p,id,c.a));
 }
 fn composite(grid:vec2f,pitch:f32)->vec3f{
     let p=vec2i(floor(grid-0.5));var f=fract(grid-0.5);
     if(s[0].w>0.){f=transition(f,pitch);}
     return mix(mix(nativeAt(p),nativeAt(p+vec2i(1,0)),f.x),
              mix(nativeAt(p+vec2i(0,1)),nativeAt(p+vec2i(1)),f.x),f.y);
 }
 @fragment fn fragment(@builtin(position) pos:vec4f)->@location(0) vec4f{
   let size=vec2f(textureDimensions(image));
   let uv=pos.xy/s[3].xy;
   let grid=uv*size;
   let scale=s[3].xy/size;
   let pitch=min(scale.x,scale.y);
   var base:vec3f;
   if(s[0].z<0.){base=nativeAt(vec2i(grid));}
   else{
     base=composite(grid,pitch);
     if(s[0].w>0.){
       let field=abs(uv*2.-1.);
       let rim=.16*smoothstep(.51,1.,max(field.x,field.y))*smoothstep(1.9,4.5,pitch);
       if(rim>0.){
         let shift=vec2f(.3,0.);
         base.r=mix(base.r,composite(grid-shift,pitch).r,rim);
         base.b=mix(base.b,composite(grid+shift,pitch).b,rim);
       }
     }
     if(s[0].z>0.){
       var halo=vec3f(0.);
       for(var i=0;i<24;i++){
         let ring=f32(i/6);
         let angle=f32(i)*1.04719755+ring*0.4;
         let delta=vec2f(cos(angle),sin(angle))*(1.65+ring*2.85);
         let c=textureSampleLevel(image,linear,uv+delta/size,0.).rgb;
         halo+=c*(1.-ring*0.21)*smoothstep(0.58,0.89,c.r)*smoothstep(0.16,0.42,c.r-c.b);
       }
       base+=halo*0.051*(1.-base);
     }
   }
   if(grade[4].z>0.){base+=sharpen(uv)-textureSampleLevel(image,linear,uv,0.).rgb;}
   base=tone(base,uv);
   if(s[0].w>0.){
     base=aperture(base,grid,pos.xy,pitch);
   }
   return vec4f(base,1.);
 }`
 }`,
  }
}
