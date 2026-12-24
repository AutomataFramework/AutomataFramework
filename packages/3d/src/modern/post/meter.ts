import { clamp, length3D, subtract3D, type Vector3D } from '@automataframework/core'
export type ExposureArea3D = { centre: Vector3D; radius: number; lux: number }
export const ev1003D = (lux: number) => Math.log2(Math.max(0.01, lux) / 2.5)
export const referenceEV3D = ev1003D(100000)
export function areaExposure3D(eye: Vector3D, sun: number, areas: ExposureArea3D[] = []) {
  let lux = sun
  for (const { centre, radius, lux: local } of areas) {
    const range = length3D(subtract3D(eye, centre))
    if (range < radius) lux += (local - lux) * (1 - range / radius)
  }
  return 2 ** clamp(referenceEV3D - ev1003D(lux), -4, 4)
}
export const meterWGSL = `
fn meter(rgb:vec3f)->f32{return log2(max(.0001,dot(rgb,vec3f(.2126,.7152,.0722))));}
fn exposure(logMean:f32)->f32{
 let ev100=logMean+3.;
 return exp2(clamp(log2(.18*8.)-ev100,-2.,2.));
}`
export const reductionWGSL = `
var sum=0.;
for(var y=0;y<16;y++){
 for(var x=0;x<16;x++){
 sum+=meter(textureSampleLevel(image,linear,(vec2f(f32(x),f32(y))+.5)/16.,0.).rgb);
 }}
return vec4f(exposure(sum/256.));`
export const histogramWGSL =
  meterWGSL +
  `
@group(0) @binding(10) var<storage,read_write> bins:array<atomic<u32>,65>;
fn resolveHistogram(){
 var total=0.;var count=0.;
 for(var i=0;i<64;i++){
 let n=f32(atomicLoad(&bins[i]));
 total+=n*((f32(i)+.5)*.25-12.);count+=n;
 }
 atomicStore(&bins[64],bitcast<u32>(exposure(total/max(count,1.))));
}`
