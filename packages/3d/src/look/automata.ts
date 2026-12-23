import type { Look3D } from './look.ts'
import { automata56 } from './automata-56.ts'

const inkIndex = 0
const tuning = Object.freeze([92, 140, 186, 224, 255, 0.05, 0.02, inkIndex])
const values = new Float32Array([...tuning, ...automata56.map((hex) => Number.parseInt(hex.slice(1), 16))])
export const automataLook3D: Look3D = {
  name: 'automata',
  grid: { rowsLeast: 240, rowsMost: 288 },
  uniforms: () => values.slice(),
  glsl: `
 out vec4 result;
 float value(int index){return frame.values[index/4][index%4];}
 ivec3 palette(int index){
   int rgb=int(value(index+8));
   return ivec3(rgb>>16,rgb>>8,rgb)&255;
 }
 float rangeAt(ivec2 p){
   float depth=texelFetch(depthTarget,p,0).r;
   return frame.near*frame.far/(frame.far-depth*(frame.far-frame.near));
 }
 bool stepAt(float a,float b){return a-b>value(5)*b+value(6);}
 bool ink(ivec2 p,ivec2 offset){
   ivec2 q=clamp(p+offset,ivec2(0),frame.size-1);
   float a=rangeAt(p),b=rangeAt(q);
   uint other=texelFetch(ownerTarget,q,0).r;
   return stepAt(a,b)||(!stepAt(b,a)&&other!=0u&&texelFetch(ownerTarget,p,0).r>other);
 }
 int nearest(ivec3 shade){
   int best=1000000, winner=0;
   for(int i=0;i<56;i++){
     ivec3 colour=palette(i),d=shade-colour;
     int mean=(shade.r+colour.r)>>1;
     int score=(((512+mean)*d.r*d.r)>>8)+4*d.g*d.g+(((767-mean)*d.b*d.b)>>8);
     if(score<best){best=score;winner=i;}
   }
   return winner;
 }
 void main(){
   ivec2 p=ivec2(gl_FragCoord.xy);
   int index=int(value(7));
   if(!(ink(p,ivec2(1,0))||ink(p,ivec2(-1,0))||ink(p,ivec2(0,1))||ink(p,ivec2(0,-1)))){
     ivec4 colour=ivec4(round(texelFetch(colourTarget,p,0)*255.));
     index=nearest((colour.rgb*int(value((colour.a*5)>>8))+127)/255);
   }
   result=vec4(vec3(palette(index))/255.,1.);
 }`,
  wgsl: `
 fn value(index:i32)->f32{return frame.values[index/4][index%4];}
 fn palette(index:i32)->vec3i{
   let rgb=i32(value(index+8));
   return vec3i(rgb>>16u,rgb>>8u,rgb)&vec3i(255);
 }
 fn rangeAt(p:vec2i)->f32{
   let depth=textureLoad(depthTarget,p,0);
   return frame.near*frame.far/(frame.far-depth*(frame.far-frame.near));
 }
 fn stepAt(a:f32,b:f32)->bool{return a-b>value(5)*b+value(6);}
 fn ink(p:vec2i,offset:vec2i)->bool{
   let q=clamp(p+offset,vec2i(0),frame.size-1);
   let a=rangeAt(p);
   let b=rangeAt(q);
   let other=textureLoad(ownerTarget,q,0).r;
   return stepAt(a,b)||(!stepAt(b,a)&&other!=0u&&textureLoad(ownerTarget,p,0).r>other);
 }
 fn nearest(shade:vec3i)->i32{
   var best=1000000;
   var winner=0;
   for(var i=0;i<56;i++){
     let colour=palette(i);
     let d=shade-colour;
     let mean=(shade.r+colour.r)>>1u;
     let score=(((512+mean)*d.r*d.r)>>8u)+4*d.g*d.g+(((767-mean)*d.b*d.b)>>8u);
     if(score<best){best=score;winner=i;}
   }
   return winner;
 }
 @fragment fn fragment(@builtin(position) point:vec4f)->@location(0) vec4f{
   let p=vec2i(point.xy);
   var index=i32(value(7));
   if(!(ink(p,vec2i(1,0))||ink(p,vec2i(-1,0))||ink(p,vec2i(0,1))||ink(p,vec2i(0,-1)))){
     let colour=vec4i(round(textureLoad(colourTarget,p,0)*255.));
     index=nearest((colour.rgb*i32(value((colour.a*5)>>8u))+127)/255);
   }
   return vec4f(vec3f(palette(index))/255.,1.);
 }`,
}
