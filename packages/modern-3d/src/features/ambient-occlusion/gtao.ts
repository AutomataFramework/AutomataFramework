import { worldWGSL } from '../motion-vectors/world.ts'
import type { ScreenPass3D } from '../render-graph/screen.ts'
import { targetTextures3D, type Resources3D } from '../frame-targets/resources.ts'
const horizons = `
let size=vec2f(textureDimensions(depth));
let coord=vec2i(uv*size);
let z=textureLoad(depth,coord,0);
if(z>=1.){return vec4f(1.,0.,0.,1.);}
let centre=(vec2f(coord)+.5)/size;
let p=position(centre,z);
let surface=textureLoad(normals,coord,0);
let n=normalize(surface.xyz*2.-1.);
let view=normalize(film[7].xyz-p);
let distanceToEye=distance(film[7].xyz,p);
// Static leaf splats already include canopy shading. Their overlapping discs
// are not opaque neighbours. Zero in the roughness channel marks this case.
if(surface.w==0.){return vec4f(1.,distanceToEye,0.,1.);}
let radius=clamp(size.y*.32/distanceToEye,4.,64.);
var visibility=0.;
for(var slice=0;slice<3;slice++){
 let rotation=fract(dot(vec2f(pixel),vec2f(.75487767,.56984029)));
 let angle=1.04719755*(f32(slice)+rotation);
 let dir=vec2f(cos(angle),sin(angle))/size;
 let axis=normalize(cross(view,position(centre+dir,z)-p));
 let tangent=cross(axis,view);
 let projected=n-axis*dot(axis,n);
 let lengthN=max(length(projected),.0001);
 let cosine=clamp(dot(projected,view)/lengthN,-1.,1.);
 let tilt=sign(dot(projected,tangent))*acos(cosine);
 for(var side=-1;side<=1;side+=2){
 var horizon=-1.;
 for(var step=1;step<=4;step++){
 let sampleUV=centre+dir*(f32(side*step*step)*radius/16.);
 if(any(sampleUV<=vec2f(0))||any(sampleUV>=vec2f(1))){continue;}
 let q=vec2i(sampleUV*size);
 let delta=position((vec2f(q)+.5)/size,textureLoad(depth,q,0))-p;
 let range=length(delta);
 if(range>.002&&abs(dot(delta,view))<.68){
 let elevation=dot(delta,view)/range;
 horizon=max(horizon,mix(elevation,-1.,max(smoothstep(.16,.68,range),smoothstep(.42,1.1,f32(step*step)/16.))));
 }}
 let h=f32(side)*min(acos(clamp(horizon,-1.,1.)),f32(side)*tilt+1.570796);
 visibility+=lengthN*(cosine+2.*h*sin(tilt)-cos(2.*h-tilt))*.25;
 }}
return vec4f(clamp(visibility/3.,0.,1.),distanceToEye,0.,1.);`
function blur(axis: string) {
  return `
 let size=vec2i(textureDimensions(image));
 let centre=textureLoad(image,pixel,0);
 var sum=0.;var mass=0.;
 for(var i=-3;i<=3;i++){
 let sample=textureLoad(image,clamp(pixel+vec2i(${axis}),vec2i(0),size-1),0);
 if(abs(sample.y-centre.y)>=.68){continue;}
 let weight=exp(-.24*f32(i*i)-abs(sample.y-centre.y)*18.);
 sum+=weight*sample.x;mass+=weight;
 }
 return vec4f(sum/mass,centre.y,0.,1.);`
}
export function occlusion3D(
  device: GPUDevice,
  resources: Resources3D,
  pass: ScreenPass3D,
  depth: GPUTexture,
  normals: GPUTexture,
  full: boolean,
) {
  const scale = full ? 1 : 2
  const allocate = targetTextures3D(device, resources, Math.ceil(depth.width / scale), Math.ceil(depth.height / scale))
  const raw = allocate('rg16float'),
    horizontal = allocate('rg16float')
  let previous = allocate('rg16float'),
    current = allocate('rg16float')
  function draw(encoder: GPUCommandEncoder) {
    pass(encoder, 'ambient-occlusion', raw, { depth, normals }, horizons, worldWGSL)
    pass(encoder, 'blur-x', horizontal, { image: raw }, blur('i,0'))
    pass(encoder, 'blur-y', current, { image: horizontal }, blur('0,i'))
    ;[previous, current] = [current, previous]
    return current
  }
  return Object.assign(draw, { previous: () => previous })
}
export const reprojectWGSL = `
let prior=uv-textureLoad(velocity,pixel,0).xy;
let sample=textureSampleLevel(occlusion,linear,prior,0.);
let current=textureSampleLevel(occlusion,linear,uv,0.).y;
let valid=abs(current-sample.y)<.68&&film[6].y>0.&&all(prior>=vec2f(0))&&all(prior<=vec2f(1))&&sample.y>0.;
return vec4f(textureLoad(image,pixel,0).rgb*select(1.,sample.x,valid),1.);`
