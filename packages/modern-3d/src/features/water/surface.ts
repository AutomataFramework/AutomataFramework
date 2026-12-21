import { worldWGSL } from '../motion-vectors/world.ts'
import { fogWGSL } from '../height-fog/fog.ts'
export function wavesWGSL(count: number) {
  return (
    worldWGSL +
    fogWGSL +
    `
fn displacement(p:vec2f)->vec3f{
 let time=film[4].y;
 let flow=p-film[13].xy*time;
 var result=vec3f(0);
 for(var i=0;i<${count};i++){
 let angle=.64+f32(i)*1.73;
 let direction=vec2f(cos(angle),sin(angle));
 let k=6.+f32(i)*5.;
 let phase=k*dot(direction,flow)-sqrt(9.81*k)*time;
 result+=vec3f(direction.x*cos(phase),sin(phase),direction.y*cos(phase))*(.155/k);
 }
 return result;
}`
  )
}
export function waterWGSL(caustics: boolean) {
  return `
let original=textureLoad(image,pixel,0);
if(film[13].w==0.){return original;}
let eye=film[7].xyz;
let ray=position(uv,.5)-eye;
if(ray.y>=-.00001){return original;}
let floorPoint=position(uv,textureLoad(depth,pixel,0));
let level=film[7].w;
let flat=eye+ray*((level-eye.y)/ray.y);
let bounds=film[12];
if(any(flat.xz<bounds.xy-.3)||any(flat.xz>bounds.zw+.3)){return original;}
let source=flat.xz-displacement(flat.xz).xz;
let wave=displacement(source);
let p=eye+ray*((level+wave.y-eye.y)/ray.y);
let edge=min(p.xz-bounds.xy,bounds.zw-p.xz);
if(min(edge.x,edge.y)<0.||floorPoint.y>p.y||eye.y<=p.y){return original;}
let slope=vec2f(displacement(source+vec2f(.012,0)).y,displacement(source+vec2f(0,.012)).y)-wave.y;
let n=normalize(vec3f(-slope.x,.012,-slope.y));
let shore=min(edge.x,edge.y)+wave.y;
let thickness=min(p.y-floorPoint.y,film[13].z*smoothstep(0.,.48,shore));
let offset=n.xz*min(.06,thickness*.22);
let sampleUV=clamp(uv+offset,vec2f(0),vec2f(1));
let bentPixel=vec2i(sampleUV*vec2f(textureDimensions(depth)));
let behind=position(sampleUV,textureLoad(depth,bentPixel,0));
var bottom=textureSampleLevel(image,linear,select(uv,sampleUV,behind.y<p.y),0.).rgb;
${
  caustics
    ? `
let cell=behind.xz*17.+wave.xz*28.+film[4].y;
let focus=abs(sin(cell.x+sin(cell.y))+cos(cell.y+.4*sin(cell.x)));
bottom+=vec3f(.36,.94,.83)*exp(-12.*focus-2.*thickness);`
    : ''
}
let foam=1.-smoothstep(.012,.07,thickness+.014*sin(72.*p.x+45.*p.z));
let fresnel=.025+.85*pow(1.-clamp(dot(n,normalize(-ray)),0.,1.),5.);
let tint=mix(vec3f(.09,.57,.53),vec3f(.005,.09,.18),1.-exp(-thickness*5.));
let colour=mix(bottom,tint,1.-exp(-thickness*6.));
let gleam=pow(max(0.,dot(reflect(normalize(ray),n),normalize(vec3f(-.5,.8,-.6)))),80.);
let water=mix(colour,vec3f(.46,.71,.94),fresnel)+gleam*4.;
return vec4f(fog(mix(water,vec3f(1.2),foam),eye,p),1.);`
}
