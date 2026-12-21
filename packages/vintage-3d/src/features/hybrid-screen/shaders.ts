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
 vec3 nativeAt(ivec2 p){
   ivec2 size=textureSize(image,0);
   p=clamp(p,ivec2(0),size-1);
   ivec2 q=ivec2(p.x,size.y-1-p.y);
   uint id=labelAt(q);
   vec4 c=texelFetch(image,q,0);
   return weather(c,p-ivec2(s[3].zw),size,id)*(silhouette(q,id,c.a)?0.65:1.);
 }
 void main(){
   vec2 screen=vec2(gl_FragCoord.x,s[3].y-gl_FragCoord.y);
   vec2 size=vec2(textureSize(image,0));
   vec2 uv=screen/s[3].xy;
   vec2 grid=uv*size;
   vec3 base;
   if(s[0].z<0.)base=nativeAt(ivec2(grid));
   else{
     ivec2 p=ivec2(floor(grid-0.5));vec2 f=fract(grid-0.5);
     base=mix(mix(nativeAt(p),nativeAt(p+ivec2(1,0)),f.x),
              mix(nativeAt(p+ivec2(0,1)),nativeAt(p+ivec2(1)),f.x),f.y);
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
     float line=cos(6.2831853*(grid.y-0.25));
     vec3 mask=cos(2.0943951*(floor(screen.x)+vec3(0.,1.,2.)));
     base+=(0.16*line+0.11*mask)*base*(1.-base)+sin(s[2].w*37.)*0.003;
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
 fn nativeAt(position:vec2i)->vec3f{
   let size=vec2i(textureDimensions(image));
   let p=clamp(position,vec2i(0),size-1);
   let id=labelAt(p);
   let c=textureLoad(image,p,0);
   return weather(c,p-vec2i(s[3].zw),size,id)*select(1.,0.65,silhouette(p,id,c.a));
 }
 @fragment fn fragment(@builtin(position) pos:vec4f)->@location(0) vec4f{
   let size=vec2f(textureDimensions(image));
   let uv=pos.xy/s[3].xy;
   let grid=uv*size;
   var base:vec3f;
   if(s[0].z<0.){base=nativeAt(vec2i(grid));}
   else{
     let p=vec2i(floor(grid-0.5));let f=fract(grid-0.5);
     base=mix(mix(nativeAt(p),nativeAt(p+vec2i(1,0)),f.x),
              mix(nativeAt(p+vec2i(0,1)),nativeAt(p+vec2i(1)),f.x),f.y);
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
     let line=cos(6.2831853*(grid.y-0.25));
     let mask=cos(2.0943951*(floor(pos.x)+vec3f(0.,1.,2.)));
     base+=(0.16*line+0.11*mask)*base*(1.-base)+sin(s[2].w*37.)*0.003;
   }
   return vec4f(base,1.);
 }`
 }`,
  }
}
