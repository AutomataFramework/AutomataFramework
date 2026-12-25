import type { Vector3D } from '@automataframework/core'
import type { Atmosphere3D } from '../../scene.ts'
export function air3D({ fog, knee = 0.3 }: Atmosphere3D, { x, y, z }: Vector3D) {
  return [x, y, z, knee, ...fog.colour, fog.density]
}
export const gradeGLSL = `
vec3 grade(vec3 lit,vec3 position){
  float distanceToEye=length(d[18].xyz-position);
  float haze=1.-exp(-d[19].w*max(0.,distanceToEye-1.5));
  if(d[9].w>0.){
    float warmth=smoothstep(0.065,0.39,lit.r);
    lit=mix(lit*vec3(0.73,0.86,1.24)+vec3(0.012,0.014,0.06),lit*vec3(1.10,1.045,0.88),warmth);
  }
  vec3 colour=mix(lit,d[19].rgb,haze);
  float peak=max(colour.r,max(colour.g,colour.b));
  float shoulder=max(0.,peak-0.85);
  return colour*(1.-shoulder*shoulder/((0.145+shoulder)*max(peak,0.001)));
}`
export const gradeWGSL = `
fn grade(input:vec3f,position:vec3f)->vec3f{
  let distanceToEye=length(d[18].xyz-position);
  let haze=1.-exp(-d[19].w*max(0.,distanceToEye-1.5));
  var lit=input;
  if(d[9].w>0.){
    let warmth=smoothstep(0.065,0.39,lit.r);
    lit=mix(lit*vec3f(0.73,0.86,1.24)+vec3f(0.012,0.014,0.06),lit*vec3f(1.10,1.045,0.88),warmth);
  }
  let colour=mix(lit,d[19].rgb,haze);
  let peak=max(colour.r,max(colour.g,colour.b));
  let shoulder=max(0.,peak-0.85);
  return colour*(1.-shoulder*shoulder/((0.145+shoulder)*max(peak,0.001)));
}`

export const weatherGLSL = `
vec3 weather(vec4 c,ivec2 p,ivec2 size,uint owner){
  vec3 sky=mix(s[1].rgb,s[2].rgb,smoothstep(-0.025,s[1].w<0.?0.165:0.42,(float(p.y)+0.5)/float(size.y)));
  vec3 base=c.rgb+(owner==0u?sky*c.a:vec3(0.));
  return base;
}`
export const weatherWGSL = `
fn weather(c:vec4f,p:vec2i,size:vec2i,owner:u32)->vec3f{
  let sky=mix(s[1].rgb,s[2].rgb,smoothstep(-0.025,select(0.42,0.165,s[1].w<0.),(f32(p.y)+0.5)/f32(size.y)));
  var base=c.rgb+select(vec3f(0.),sky*c.a,owner==0u);
  return base;
}`

export function emission3D(glow: number, atmosphere: Atmosphere3D) {
  return glow * atmosphere.gains.emission
}
