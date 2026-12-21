import { edgesGLSL, edgesWGSL } from '../edges/edges.ts'
import { paletteGLSL, paletteWGSL } from '../palette/palette.ts'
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
 uniform vec4 s[68];
 ${edgesGLSL}${paletteGLSL}${weatherGLSL}
 vec3 nativeAt(ivec2 p){
   ivec2 size=textureSize(image,0);
   p=clamp(p,ivec2(0),size-1);
   ivec2 q=ivec2(p.x,size.y-1-p.y);
   uint id=labelAt(q);
   vec4 c=texelFetch(image,q,0);
   return quantise(weather(c,p-ivec2(s[3].zw),size,id),p-ivec2(s[3].zw),silhouette(q,id,c.a));
 }
 void main(){
   vec2 screen=vec2(gl_FragCoord.x,s[3].y-gl_FragCoord.y);
   vec2 size=vec2(textureSize(image,0));
   vec2 uv=screen/s[3].xy;
   vec2 grid=uv*size;
   float scale=floor(min(s[3].x/size.x,s[3].y/size.y));
   if(s[0].x>0.&&scale>=1.){
     grid=(screen-floor((s[3].xy-size*scale)*0.5))/scale;
     if(any(lessThan(grid,vec2(0)))||any(greaterThanEqual(grid,size))){
       pixel=vec4(s[4].rgb/255.,1.);return;
     }
   }
   vec3 base;
   if(s[0].x>0.||s[0].z<0.)base=nativeAt(ivec2(grid));
   else{
     ivec2 p=ivec2(floor(grid-0.5));vec2 f=fract(grid-0.5);
     base=mix(mix(nativeAt(p),nativeAt(p+ivec2(1,0)),f.x),
              mix(nativeAt(p+ivec2(0,1)),nativeAt(p+ivec2(1)),f.x),f.y);
     if(s[0].z>0.){
       vec3 halo=vec3(0.);
       for(int i=0;i<20;i++){
         float angle=float(i)*2.4;
         vec2 delta=vec2(cos(angle),sin(angle))*(1.+0.53*float(i));
         vec2 at=uv+delta/size;
         vec3 c=textureLod(image,vec2(at.x,1.-at.y),0.).rgb;
         halo+=c*smoothstep(0.69,0.94,c.r)*smoothstep(0.12,0.42,c.r-c.b);
       }
       base+=halo*0.032*(1.-base);
     }
   }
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
 @group(0) @binding(1) var filtering:sampler;
 @group(0) @binding(2) var owners:texture_2d<u32>;
 @group(0) @binding(3) var<uniform> s:array<vec4f,68>;
 ${edgesWGSL}${paletteWGSL}${weatherWGSL}
 fn nativeAt(position:vec2i)->vec3f{
   let size=vec2i(textureDimensions(image));
   let p=clamp(position,vec2i(0),size-1);
   let id=labelAt(p);
   let c=textureLoad(image,p,0);
   return quantise(weather(c,p-vec2i(s[3].zw),size,id),p-vec2i(s[3].zw),silhouette(p,id,c.a));
 }
 @fragment fn fragment(@builtin(position) pos:vec4f)->@location(0) vec4f{
   let size=vec2f(textureDimensions(image));
   let uv=pos.xy/s[3].xy;
   var grid=uv*size;
   let scale=floor(min(s[3].x/size.x,s[3].y/size.y));
   if(s[0].x>0.&&scale>=1.){
     grid=(pos.xy-floor((s[3].xy-size*scale)*0.5))/scale;
     if(any(grid<vec2f(0))||any(grid>=size)){return vec4f(s[4].rgb/255.,1.);}
   }
   var base:vec3f;
   if(s[0].x>0.||s[0].z<0.){base=nativeAt(vec2i(grid));}
   else{
     let p=vec2i(floor(grid-0.5));let f=fract(grid-0.5);
     base=mix(mix(nativeAt(p),nativeAt(p+vec2i(1,0)),f.x),
              mix(nativeAt(p+vec2i(0,1)),nativeAt(p+vec2i(1)),f.x),f.y);
     if(s[0].z>0.){
       var halo=vec3f(0.);
       for(var i=0;i<20;i++){
         let angle=f32(i)*2.4;
         let delta=vec2f(cos(angle),sin(angle))*(1.+0.53*f32(i));
         let c=textureSampleLevel(image,filtering,uv+delta/size,0.).rgb;
         halo+=c*smoothstep(0.69,0.94,c.r)*smoothstep(0.12,0.42,c.r-c.b);
       }
       base+=halo*0.032*(1.-base);
     }
   }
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
