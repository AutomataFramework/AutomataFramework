import type { Vector3D } from '@automataframework/core'
import type { Atmosphere3D } from '../settings/settings.ts'

export const skies3D = {
  day: { zenith: [0.27, 0.56, 0.86], horizon: [0.88, 0.92, 0.96], haze: 0.006, knee: 0.3 },
  dusk: { zenith: [0.28, 0.24, 0.49], horizon: [1, 0.6, 0.23], haze: 0.025, knee: 0.3 },
  night: { zenith: [0.018, 0.028, 0.09], horizon: [0.09, 0.16, 0.32], haze: 0.04, knee: 0.83 },
  rain: { zenith: [0.2, 0.29, 0.39], horizon: [0.52, 0.61, 0.69], haze: 0.068, knee: 0.55 },
  fog: { zenith: [0.64, 0.7, 0.75], horizon: [0.83, 0.86, 0.86], haze: 0.21, knee: 0.3 },
}

export function air3D(name: Atmosphere3D, { x, y, z }: Vector3D) {
  const { horizon, haze, knee } = skies3D[name]
  return [x, y, z, knee, ...horizon, haze]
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

export const wetGLSL = `
vec3 wet(vec3 lit,vec3 position,vec3 normal){
  if(d[6].w==0.||normal.y<0.7)return lit;
  vec3 view=normalize(d[18].xyz-position);
  float ripple=noiseAt(position.xz*vec2(18.,43.));
  float sheen=pow(1.-abs(view.y),3.)*(0.06+0.39*smoothstep(0.45,0.94,ripple));
  return lit*(.63+.24*smoothstep(1.,2.,lights[101].w))+(d[19].rgb+lit)*sheen;
}`
export const wetWGSL = `
fn wet(lit:vec3f,position:vec3f,normal:vec3f)->vec3f{
  if(d[6].w==0.||normal.y<0.7){return lit;}
  let view=normalize(d[18].xyz-position);
  let ripple=noiseAt(position.xz*vec2f(18.,43.));
  let sheen=pow(1.-abs(view.y),3.)*(0.06+0.39*smoothstep(0.45,0.94,ripple));
  return lit*(.63+.24*smoothstep(1.,2.,lights[101].w))+(d[19].rgb+lit)*sheen;
}`

export const weatherGLSL = `
vec3 weather(vec4 c,ivec2 p,ivec2 size,uint owner){
  vec3 sky=mix(s[1].rgb,s[2].rgb,smoothstep(-0.025,s[1].w<0.?0.165:0.42,(float(p.y)+0.5)/float(size.y)));
  vec3 base=c.rgb+(owner==0u?sky*c.a:vec3(0.));
  if(s[1].w>0.){
    vec2 rain=vec2(float(p.x)+float(p.y)*0.18,float(p.y)-floor(s[2].w*193.));
    vec2 cell=floor(rain/vec2(13.,37.));
    uint seed=(uint(int(cell.x))*1597334677u+uint(int(cell.y))*3812015801u);
    vec2 offset=vec2(seed%12u,(seed>>12)%25u);
    vec2 delta=abs(mod(rain,vec2(13.,37.))-offset-vec2(0.5,6.));
    base+=(1.-base)*vec3(0.13,0.16,0.2)*max(0.,1.-delta.x)*max(0.,1.-delta.y/6.);
  }
  return base;
}`
export const weatherWGSL = `
fn weather(c:vec4f,p:vec2i,size:vec2i,owner:u32)->vec3f{
  let sky=mix(s[1].rgb,s[2].rgb,smoothstep(-0.025,select(0.42,0.165,s[1].w<0.),(f32(p.y)+0.5)/f32(size.y)));
  var base=c.rgb+select(vec3f(0.),sky*c.a,owner==0u);
  if(s[1].w>0.){
    let rain=vec2f(f32(p.x)+f32(p.y)*0.18,f32(p.y)-floor(s[2].w*193.));
    let cell=floor(rain/vec2f(13.,37.));
    let seed=u32(i32(cell.x))*1597334677u+u32(i32(cell.y))*3812015801u;
    let offset=vec2f(f32(seed%12u),f32((seed>>12u)%25u));
    let delta=abs(rain-cell*vec2f(13.,37.)-offset-vec2f(0.5,6.));
    base+=(1.-base)*vec3f(0.13,0.16,0.2)*max(0.,1.-delta.x)*max(0.,1.-delta.y/6.);
  }
  return base;
}`

export function emission3D(glow: number, atmosphere: Atmosphere3D) {
  return atmosphere === 'day' ? glow * 0.42 : glow
}
