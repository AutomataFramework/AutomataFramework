import { clamp, length3D } from '@automataframework/core'
import { sampleCenters3D, figureCloth3D, type DrawList3D } from '@automataframework/3d'
import type { FigureBatch3D, VintageSettings3D } from '../settings/settings.ts'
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
 vec2 slope(vec4 v,vec4 p){return v.xy-p.xy*(v.w/p.w);}
 void main(){
   vec3 delta;mat4 skin=skinMatrix(delta);
   mat4 transform=mat4(d[0],d[1],d[2],d[3]);
   mat4 model=mat4(d[212],d[213],d[214],d[215]);
   vec3 center=(skin*vec4(position,1.)).xyz+delta;
   int point=gl_InstanceID*int(d[16].w);
   if(d[16].w>0.)center=texelFetch(offsets,ivec2(point%256,1+point/256),0).xyz;
   world=(model*vec4(center,1.)).xyz;
   vec4 p=transform*vec4(world,1.);
   mat4 m=transform*model*skin;
   vec2 a=slope(m*vec4(normal,0.),p);
   vec2 b=slope(m*vec4(major,0.),p);
   vec2 c=slope(m*vec4(minor,0.),p);
   vec2 aspect=vec2(d[17].z/d[17].y,1.);
   float facing=abs(b.x*c.y-b.y*c.x)*aspect.x/max(dot(b*aspect,b*aspect)+dot(c*aspect,c*aspect),1e-12);
   float radius=d[17].x*mix(1.,mix(0.3,1.,smoothstep(0.08,0.43,facing)),min(1.,d[16].w));
   vec3 x=vec3(a.x,b.x,c.x)*radius,y=vec3(a.y,b.y,c.y)*radius;
   float detail=smoothstep(0.006,0.014,length(major))*d[17].w;
   vec2 pixel=d[17].yz*p.w*(1.-0.4*(d[17].w-detail));
   float l=sqrt(dot(x,x)+pixel.x*pixel.x),k=dot(x,y)/max(l,1e-8);
   local=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
   vec2 ellipse=vec2(l*local.x,k*local.x+sqrt(max(0.,dot(y,y)+pixel.y*pixel.y-k*k))*local.y);
   gl_Position=p+vec4(ellipse,0.,0.);
   axis=mat3(skin)*(dot(normal,normal)>0.?normal:cross(major,minor));
   if(b.x*c.y<b.y*c.x)axis=-axis;
   axis=mat3(d[4].xyz,d[5].xyz,d[6].xyz)*axis; pigment=vec4(tint.rgb*d[8].rgb,tint.a);
 }`,
  fragment: `${resultGLSL}${figureGLSL}
 in vec2 local;in vec4 pigment;
 void main(){
   float coverage=1.-smoothstep(0.5,1.,dot(local,local));
   if(coverage*pigment.a<0.08) discard;
   float opacity=d[16].w>0.?0.38*exp(-3.*dot(local,local)):0.78+0.22*coverage;
   colour=vec4(grade(lighting()*pigment.rgb,world),pigment.a*opacity*d[10].w);owner=uint(d[8].w);
 }`,
  wgsl: `${skinWGSL}
 struct Point{@builtin(position) position:vec4f,@location(0) local:vec2f,@location(1) pigment:vec4f,@location(2) world:vec3f,@location(3) axis:vec3f}
 fn slope(v:vec4f,p:vec4f)->vec2f{return v.xy-p.xy*(v.w/p.w);}
 @vertex fn vertex(@builtin(vertex_index) index:u32,@builtin(instance_index) instance:u32,@location(0) position:vec3f,@location(1) normal:vec3f,
 @location(2) major:vec3f,@location(3) minor:vec3f,@location(4) tint:vec4f,${skinInputs3D})->Point{
   let skin=skinMatrix(indices,weights,particles,influence);
   let transform=mat4x4f(d[0],d[1],d[2],d[3]);
   let model=mat4x4f(d[212],d[213],d[214],d[215]);
   var center=(skin.matrix*vec4f(position,1.)).xyz+skin.delta;
   let point=i32(instance)*i32(d[16].w);
   if(d[16].w>0.){center=textureLoad(offsets,vec2i(point%256,1+point/256),0).xyz;}
   let world=model*vec4f(center,1.);
   let p=transform*world;
   let m=transform*model*skin.matrix;
   let a=slope(m*vec4f(normal,0.),p);
   let b=slope(m*vec4f(major,0.),p);
   let c=slope(m*vec4f(minor,0.),p);
   let aspect=vec2f(d[17].z/d[17].y,1.);
   let facing=abs(b.x*c.y-b.y*c.x)*aspect.x/max(dot(b*aspect,b*aspect)+dot(c*aspect,c*aspect),1e-12);
   let radius=d[17].x*mix(1.,mix(0.3,1.,smoothstep(0.08,0.43,facing)),min(1.,d[16].w));
   let x=vec3f(a.x,b.x,c.x)*radius; let y=vec3f(a.y,b.y,c.y)*radius;
   let detail=smoothstep(0.006,0.014,length(major))*d[17].w;
   let pixel=d[17].yz*p.w*(1.-0.4*(d[17].w-detail));
   let l=sqrt(dot(x,x)+pixel.x*pixel.x);let k=dot(x,y)/max(l,1e-8);
   let local=vec2f(f32(index&1u),f32(index>>1u))*2.-1.;
   let ellipse=vec2f(l*local.x,k*local.x+sqrt(max(0.,dot(y,y)+pixel.y*pixel.y-k*k))*local.y);
   var axis=(skin.matrix*vec4f(select(cross(major,minor),normal,dot(normal,normal)>0.),0.)).xyz;
   if(b.x*c.y<b.y*c.x){axis=-axis;}
   axis=mat3x3f(d[4].xyz,d[5].xyz,d[6].xyz)*axis;
   return Point(p+vec4f(ellipse,0.,0.),local,vec4f(tint.rgb*d[8].rgb,tint.a),world.xyz,axis);
 }
 @fragment fn fragment(point:Point)->Result{
   let coverage=1.-smoothstep(0.5,1.,dot(point.local,point.local));
   if(coverage*point.pigment.a<0.08){discard;}
   let opacity=select(0.78+0.22*coverage,0.38*exp(-3.*dot(point.local,point.local)),d[16].w>0.);
   return Result(vec4f(grade(lighting(point.world,point.axis)*point.pigment.rgb,point.world),point.pigment.a*opacity*d[10].w),u32(d[8].w));
 }`,
}
export function splatLod3D(pixels: number, count: number, lod: VintageSettings3D['splatLod']) {
  const distance = clamp((lod.nearPixels - pixels) / Math.max(1, lod.nearPixels - lod.farPixels))
  const stride = Math.max(1, Math.round(1 + distance * (lod.farStride - 1)))
  const scale = lod.nearScale * Math.sqrt(stride) * (1 + 0.14 * distance) * clamp(Math.sqrt(20000 / count), 0.8, 1)
  return { stride, scale }
}
function interleave(
  { vertices, skin }: FigureBatch3D['geometry'],
  splat: boolean,
  stride: number,
  cloth?: Float32Array,
) {
  const width = splat ? 16 : 11,
    step = splat ? 32 : 29
  const result = new Float32Array(Math.ceil(vertices.length / width / stride) * step)
  const indices = skin && new Uint32Array(skin.buffer, skin.byteOffset, skin.length)
  for (let index = 0, target = 0; index < vertices.length / width; index += stride, target += step) {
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
export function figures3D(settings: VintageSettings3D) {
  const fittedVertices = new WeakMap<object, Vertices3D>()
  const centers = new WeakMap<object, Map<number, { offsets: Float32Array<ArrayBuffer> }>>()
  let mask = 0
  const cache = new WeakMap<object, Map<number, Vertices3D>>()
  return (batch: FigureBatch3D, frame: DrawList3D, width: number, height: number, opacity = 1): Command3D => {
    const { geometry } = batch
    const splat = (geometry.program ?? frame.solid.program).pass === 'splat'
    const root = origin3D(frame.projection, batch)
    const data = figureData3D(batch, frame.projection, root, settings, opacity)
    if (batch.joints && opacity === 1 && !splat) data[43] = 0
    const matrix = frame.projection
    const depth = matrix[3]! * root.x + matrix[7]! * root.y + matrix[11]! * root.z + matrix[15]!
    const pixels = ((height * length3D({ x: matrix[1]!, y: matrix[5]!, z: matrix[9]! })) / Math.max(0.01, depth)) * 0.8
    const { stride, scale } = splat
      ? splatLod3D(pixels, geometry.vertices.length / 16, settings.splatLod)
      : { stride: 1, scale: 1 }
    data.set([scale, 1.7 / width, 1.7 / height, clamp(pixels / settings.splatLod.nearPixels)], 68)
    const cloth = settings.cloth?.(batch)
    const surface = splat ? figureCloth3D(geometry)?.surface : undefined
    let fitted: Command3D | undefined
    let texture = cloth ?? still3D
    // The fitted shell supplies the coverage and depth of the garment. Paint
    // the visible samples over it, clipping discs at the silhouette.
    if (surface && batch.joints && opacity === 1) {
      mask = (mask % 255) + 1
      const { geometry: mesh, attributes, triangles } = surface
      if (!fittedVertices.has(mesh)) fittedVertices.set(mesh, interleave(mesh, false, 1, attributes))
      fitted = {
        shader: mesh3D,
        vertices: fittedVertices.get(mesh)!,
        data: data.slice(),
        image: mesh.texture,
        cloth: texture,
        blend: false,
        figure: true,
        mask,
      }
      fitted.data[43] = 0
      const instances = centers.get(geometry) ?? new Map<number, { offsets: Float32Array<ArrayBuffer> }>()
      centers.set(geometry, instances)
      const owner = batch.uniforms[35]!
      const size = 1024 * (1 + Math.ceil(triangles.length / 1024))
      const samples = instances.get(owner) ?? { offsets: new Float32Array(size) }
      instances.set(owner, samples)
      samples.offsets.set(texture.offsets)
      sampleCenters3D(
        mesh.vertices,
        mesh.skin!,
        attributes,
        triangles,
        batch.joints,
        texture.offsets,
        samples.offsets.subarray(1024),
      )
      texture = samples
      data[67] = stride
    }
    const key = cloth?.attributes ?? geometry
    const variants = cache.get(key) ?? new Map<number, Vertices3D>()
    cache.set(key, variants)
    if (!variants.has(stride)) variants.set(stride, interleave(geometry, splat, stride, cloth?.attributes))
    return {
      figure: !!batch.joints,
      shader: splat ? splat3D : mesh3D,
      vertices: variants.get(stride)!,
      data,
      image: geometry.texture,
      cloth: texture,
      fitted,
      ...(fitted ? { mask } : {}),
      blend: opacity < 1,
    }
  }
}
