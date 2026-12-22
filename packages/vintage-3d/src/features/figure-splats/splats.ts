import { type Batch3D, isFigureBatch3D, derived3D } from '@automataframework/3d'
import { clamp, length3D } from '@automataframework/core'
import type { DrawList3D } from '@automataframework/3d'
import type { VintageSettings3D } from '../settings/settings.ts'
import { still3D, type Vertices3D } from '../geometry/resources.ts'
import { resultGLSL, type Shader3D, type Command3D } from '../scene-shaders/scene.ts'
import { figureGLSL, skinGLSL, skinWGSL, skinInputs3D, mesh3D, origin3D, figureData3D } from '../figure-shaders/mesh.ts'

// Project the three covariance axes through the perspective divide. A small
// pixel footprint keeps grazing ellipses from disappearing between samples.
export const splat3D: Shader3D = {
  layout: { widths: [3, 3, 3, 3, 4, 4, 4, 4, 4], instances: true },
  vertex: `${skinGLSL}
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec3 major;
 layout(location=3) in vec3 minor;
 layout(location=4) in vec4 tint;
 out vec2 local; out vec4 pigment;
 vec2 slope(vec4 d,vec2 ndc){return d.xy-ndc*d.w;}
 void main(){
   vec3 delta;mat4 skin=skinMatrix(delta);
   mat4 transform=mat4(d[0],d[1],d[2],d[3]);
   mat4 model=mat4(d[20],d[21],d[22],d[23]);
   world=(model*(skin*vec4(position,1.)+vec4(delta,0.))).xyz;
   vec4 p=transform*vec4(world,1.);
   uint hash=(uint(gl_InstanceID))*2654435761u;
   if(p.w<=0.12||p.z< -p.w||any(greaterThan(abs(p.xy),vec2(1.35*p.w)))||float(hash>>8u)>=d[17].w*16777216.){gl_Position=vec4(2.,2.,2.,1.);return;}
   vec2 ndc=clamp(p.xy/p.w,vec2(-1.35),vec2(1.35));
   mat4 m=transform*model*skin;
   vec2 a=slope(m*vec4(normal,0.),ndc);
   vec2 b=slope(m*vec4(major,0.),ndc);
   vec2 c=slope(m*vec4(minor,0.),ndc);
   vec2 aspect=vec2(d[17].z/d[17].y,1.);
   float facing=abs(b.x*c.y-b.y*c.x)*aspect.x/max(dot(b*aspect,b*aspect)+dot(c*aspect,c*aspect),1e-12);
   float radius=abs(d[17].x)*(d[17].x<0.?mix(0.55,1.,smoothstep(0.06,0.35,facing)):1.);
   vec3 x=vec3(a.x,b.x,c.x)*radius,y=vec3(a.y,b.y,c.y)*radius;
   vec2 pixel=min(d[17].yz,vec2(.35))*p.w;
   float xx=dot(x,x); float yy=dot(y,y); float xy=dot(x,y);
   float largest=.5*(xx+yy+length(vec2(xx-yy,2.*xy)));
   float gain=clamp((.35*.35*p.w*p.w-max(pixel.x*pixel.x,pixel.y*pixel.y))/max(largest,1e-20),0.,1.);
   float l=sqrt(xx*gain+pixel.x*pixel.x);
   float k=xy*gain/max(l,1e-8);
   local=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
   vec2 ellipse=vec2(l*local.x,k*local.x+sqrt(max(0.,yy*gain+pixel.y*pixel.y-k*k))*local.y);
   gl_Position=p+vec4(ellipse,0.,0.);
   axis=mat3(skin)*(dot(normal,normal)>0.?normal:cross(major,minor));
   if(b.x*c.y<b.y*c.x)axis=-axis;
   axis=mat3(d[4].xyz,d[5].xyz,d[6].xyz)*axis; pigment=vec4(tint.rgb*d[8].rgb,tint.a);
 }`,
  fragment: `${resultGLSL}${figureGLSL}
 in vec2 local;in vec4 pigment;
 void main(){
   float coverage=1.-smoothstep(0.5,1.,dot(local,local));
   if(faded()||dot(local,local)>1.||coverage*pigment.a<0.08) discard;
   colour=vec4(grade(lighting()*pigment.rgb,world),d[10].w);owner=uint(d[8].w);
 }`,
  wgsl: `${skinWGSL}
 struct Point{@builtin(position) position:vec4f,@location(0) local:vec2f,@location(1) pigment:vec4f,@location(2) world:vec3f,@location(3) axis:vec3f}
 fn slope(d:vec4f,ndc:vec2f)->vec2f{return d.xy-ndc*d.w;}
 @vertex fn vertex(@builtin(vertex_index) index:u32,@builtin(instance_index) instance:u32,@location(0) position:vec3f,@location(1) normal:vec3f,
 @location(2) major:vec3f,@location(3) minor:vec3f,@location(4) tint:vec4f,${skinInputs3D})->Point{
   let skin=skinMatrix(indices,weights,particles,influence);
   let transform=mat4x4f(d[0],d[1],d[2],d[3]);
   let model=mat4x4f(d[20],d[21],d[22],d[23]);
   let world=model*(skin.matrix*vec4f(position,1.)+vec4f(skin.delta,0.));
   let p=transform*world;
   let hash=(instance)*2654435761u;
   if(p.w<=0.12||p.z<0.||any(abs(p.xy)>vec2f(1.35*p.w))||f32(hash>>8u)>=d[17].w*16777216.){return Point(vec4f(2.,2.,2.,1.),vec2f(0.),vec4f(0.),vec3f(0.),vec3f(0.));}
   let ndc=clamp(p.xy/p.w,vec2f(-1.35),vec2f(1.35));
   let m=transform*model*skin.matrix;
   let a=slope(m*vec4f(normal,0.),ndc);
   let b=slope(m*vec4f(major,0.),ndc);
   let c=slope(m*vec4f(minor,0.),ndc);
   let aspect=vec2f(d[17].z/d[17].y,1.);
   let facing=abs(b.x*c.y-b.y*c.x)*aspect.x/max(dot(b*aspect,b*aspect)+dot(c*aspect,c*aspect),1e-12);
   let radius=abs(d[17].x)*select(1.,mix(0.55,1.,smoothstep(0.06,0.35,facing)),d[17].x<0.);
   let x=vec3f(a.x,b.x,c.x)*radius; let y=vec3f(a.y,b.y,c.y)*radius;
   let pixel=min(d[17].yz,vec2f(.35))*p.w;
   let xx=dot(x,x); let yy=dot(y,y); let xy=dot(x,y);
   let largest=.5*(xx+yy+length(vec2f(xx-yy,2.*xy)));
   let gain=clamp((.35*.35*p.w*p.w-max(pixel.x*pixel.x,pixel.y*pixel.y))/max(largest,1e-20),0.,1.);
   let l=sqrt(xx*gain+pixel.x*pixel.x);
   let k=xy*gain/max(l,1e-8);
   let local=vec2f(f32(index&1u),f32(index>>1u))*2.-1.;
   let ellipse=vec2f(l*local.x,k*local.x+sqrt(max(0.,yy*gain+pixel.y*pixel.y-k*k))*local.y);
   var axis=(skin.matrix*vec4f(select(cross(major,minor),normal,dot(normal,normal)>0.),0.)).xyz;
   if(b.x*c.y<b.y*c.x){axis=-axis;}
   axis=mat3x3f(d[4].xyz,d[5].xyz,d[6].xyz)*axis;
   return Point(p+vec4f(ellipse,0.,0.),local,vec4f(tint.rgb*d[8].rgb,tint.a),world.xyz,axis);
 }
 @fragment fn fragment(point:Point)->Result{
   let coverage=1.-smoothstep(0.5,1.,dot(point.local,point.local));
   if(faded(point.position)||dot(point.local,point.local)>1.||coverage*point.pigment.a<0.08){discard;}
   return Result(vec4f(grade(lighting(point.world,point.axis)*point.pigment.rgb,point.world),d[10].w),u32(d[8].w));
 }`,
}
export function splatLod3D(pixels: number, count: number, lod: VintageSettings3D['splatLod'], regional = false) {
  const distance = clamp((lod.nearPixels - pixels) / Math.max(1, lod.nearPixels - lod.farPixels))
  const keepRatio = 1 / Math.max(1, 1 + distance * (lod.farStride - 1))
  const density = regional ? 1 : clamp(Math.sqrt(20000 / count), 0.8, 1)
  const scale = (regional ? 1 : lod.nearScale) * Math.sqrt(1 / keepRatio) * (1 + 0.14 * distance) * density
  return { keepRatio, scale }
}
function interleave({ vertices, skin }: Batch3D['geometry'], splat: boolean, cloth?: Float32Array) {
  const width = splat ? 16 : 11,
    step = splat ? 32 : 29
  const result = new Float32Array((vertices.length / width) * step)
  const indices = skin && new Uint32Array(skin.buffer, skin.byteOffset, skin.length)
  for (let index = 0, target = 0; index < vertices.length / width; index++, target += step) {
    result.set(vertices.subarray(index * width, (index + 1) * width), target)
    const start = target + step - 16
    if (skin && indices) {
      result.set(indices.subarray(index * 8, index * 8 + 4), start)
      result.set(skin.subarray(index * 8 + 4, index * 8 + 8), start + 4)
    } else result[start + 4] = 1
    if (cloth) result.set(cloth.subarray(index * 8, index * 8 + 8), start + 8)
  }
  return result
}
const identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0])
export function figures3D(settings: VintageSettings3D) {
  type Bindings = WeakMap<object, Vertices3D>
  const cache = new WeakMap<Vertices3D, Bindings>()
  return (batch: Batch3D, frame: DrawList3D, width: number, height: number, opacity = 1): Command3D => {
    const { geometry } = batch
    const splat = (geometry.program ?? frame.solid.program).pass === 'splat'
    const root = origin3D(frame.projection, batch)
    const data = figureData3D(batch, frame.projection, root, settings, settings.ditherFades ? 1 : opacity)
    data[38] = settings.ditherFades ? 1 - opacity : 0
    if (batch.joints && opacity === 1 && !splat) data[43] = 0
    const matrix = frame.projection
    const depth = matrix[3]! * root.x + matrix[7]! * root.y + matrix[11]! * root.z + matrix[15]!
    const pixels = ((height * length3D({ x: matrix[1]!, y: matrix[5]!, z: matrix[9]! })) / Math.max(0.01, depth)) * 0.8
    const bakedRegions = !geometry.live && !!geometry.regions
    const { keepRatio, scale } = splat
      ? splatLod3D(pixels, geometry.vertices.length / 16, settings.splatLod, bakedRegions)
      : { keepRatio: 1, scale: 1 }
    data.set([bakedRegions ? -scale : scale, 1.5 / width, 1.5 / height, keepRatio], 68)
    const cloth = isFigureBatch3D(batch) ? settings.cloth?.(batch) : undefined
    const bindings: Bindings = cache.get(geometry.vertices) ?? new WeakMap()
    cache.set(geometry.vertices, bindings)
    const key = cloth?.attributes ?? geometry
    if (!bindings.has(key))
      bindings.set(key, derived3D(geometry.vertices, interleave(geometry, splat, cloth?.attributes)))
    return {
      figure: !!batch.joints,
      rows: batch.joints ?? identity,
      shader: splat ? splat3D : mesh3D,
      vertices: bindings.get(key)!,
      data,
      image: settings.modelTextures?.[data[35]!] ?? geometry.texture,
      cloth: cloth ?? still3D,
      blend: !settings.ditherFades && opacity < 1,
    }
  }
}
