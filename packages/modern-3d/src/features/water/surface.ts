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
let shore=min(flat.xz-bounds.xy,bounds.zw-flat.xz);
let fade=smoothstep(-.045,.26,min(shore.x,shore.y));
let p=eye+ray*((level+wave.y*fade-eye.y)/ray.y);
let edge=min(p.xz-bounds.xy,bounds.zw-p.xz);
if(min(edge.x,edge.y)<-.09||floorPoint.y>p.y||eye.y<=p.y){return original;}
let slope=vec2f(displacement(source+vec2f(.012,0)).y,displacement(source+vec2f(0,.012)).y)-wave.y;
let n=normalize(vec3f(-slope.x*fade,.012,-slope.y*fade));
let thickness=min(distance(eye,floorPoint)-distance(eye,p),film[13].z);
let sun=lights[1].rgb*sunlight(p,vec3f(0,1,0));
let diffuse=vec3f(.14,.2,.27)+sun*max(0.,lights[0].y);
let offset=n.xz*min(.06,thickness*.22);
let sampleUV=clamp(uv+offset,vec2f(0),vec2f(1));
let bentPixel=min(vec2i(sampleUV*vec2f(textureDimensions(depth))),vec2i(textureDimensions(depth))-1);
let behind=position(sampleUV,textureLoad(depth,bentPixel,0));
var bottom=textureSampleLevel(image,linear,select(uv,sampleUV,behind.y<p.y),0.).rgb;
${
  caustics
    ? `
let cell=behind.xz*17.+wave.xz*28.+film[4].y;
let focus=abs(sin(cell.x+sin(cell.y))+cos(cell.y+.4*sin(cell.x)));
bottom+=sun*vec3f(.36,.94,.83)*exp(-12.*focus-2.*thickness);`
    : ''
}
let foam=1.-smoothstep(.025,.12,thickness+.016*sin(54.*p.x+40.*p.z+film[4].y));
let fresnel=.025+.85*pow(1.-clamp(dot(n,normalize(-ray)),0.,1.),5.);
let tint=mix(vec3f(.09,.57,.53),vec3f(.005,.09,.18),1.-exp(-thickness*5.));
let colour=mix(bottom,tint*diffuse,1.-exp(-thickness*5.));
let gleam=pow(max(0.,dot(reflect(normalize(ray),n),lights[0].xyz)),68.);
let water=mix(colour,vec3f(.46,.71,.94)*diffuse,fresnel)+sun*gleam*5.;
return vec4f(fog(mix(water,diffuse*.92,foam),eye,p),1.);`
}
