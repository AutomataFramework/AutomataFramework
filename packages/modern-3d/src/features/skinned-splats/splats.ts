import { clamp, length3D } from '@automataframework/core'
import type { DrawList3D } from '@automataframework/3d'
import type { FigureBatch3D, ModernSettings3D } from '../material-settings/settings.ts'
import { still3D } from '../frame-targets/resources.ts'
import { resultGLSL } from '../pbr-shaders-low/low.ts'
import { type Vertices3D, type Shader3D, type Command3D } from '../pbr-surface/vertices.ts'
import { figureGLSL, skinGLSL, skinWGSL, skinInputs3D, mesh3D, origin3D, figureData3D } from '../skinned-pbr/mesh.ts'

// Project the three covariance axes through the perspective divide. A small
// pixel footprint keeps grazing ellipses from disappearing between samples.
const splat3D: Shader3D = {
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
   world=(model*(skin*vec4(position,1.)+vec4(delta,0.))).xyz;
   vec4 p=transform*vec4(world,1.);
   mat4 m=transform*model*skin;
   vec2 a=slope(m*vec4(normal,0.),p);
   vec2 b=slope(m*vec4(major,0.),p);
   vec2 c=slope(m*vec4(minor,0.),p);
   vec3 x=vec3(a.x,b.x,c.x)*d[17].x,y=vec3(a.y,b.y,c.y)*d[17].x;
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
   colour=vec4(tone(shade(pigment.rgb,0.,.52,normalize(axis),world,lighting(),0.)),pigment.a*(0.78+0.22*coverage)*d[10].w);owner=uint(d[8].w);
 }`,
  wgsl: `${skinWGSL}
 struct Point{@builtin(position) position:vec4f,@location(0) local:vec2f,@location(1) pigment:vec4f,@location(2) world:vec3f,@location(3) axis:vec3f,@location(4) prior:vec3f}
 fn slope(v:vec4f,p:vec4f)->vec2f{return v.xy-p.xy*(v.w/p.w);}
 @vertex fn vertex(@builtin(vertex_index) index:u32,@location(0) position:vec3f,@location(1) normal:vec3f,
 @location(2) major:vec3f,@location(3) minor:vec3f,@location(4) tint:vec4f,${skinInputs3D})->Point{
   let skin=skinMatrix(indices,weights,particles,influence);
   let transform=mat4x4f(d[0],d[1],d[2],d[3]);
   let model=mat4x4f(d[212],d[213],d[214],d[215]);
   let world=model*(skin.matrix*vec4f(position,1.)+vec4f(skin.delta,0.));
   let p=transform*world;
   let m=transform*model*skin.matrix;
   let a=slope(m*vec4f(normal,0.),p);
   let b=slope(m*vec4f(major,0.),p);
   let c=slope(m*vec4f(minor,0.),p);
   let x=vec3f(a.x,b.x,c.x)*d[17].x; let y=vec3f(a.y,b.y,c.y)*d[17].x;
   let detail=smoothstep(0.006,0.014,length(major))*d[17].w;
   let pixel=d[17].yz*p.w*(1.-0.4*(d[17].w-detail));
   let l=sqrt(dot(x,x)+pixel.x*pixel.x);let k=dot(x,y)/max(l,1e-8);
   let local=vec2f(f32(index&1u),f32(index>>1u))*2.-1.;
   let ellipse=vec2f(l*local.x,k*local.x+sqrt(max(0.,dot(y,y)+pixel.y*pixel.y-k*k))*local.y);
   var axis=(skin.matrix*vec4f(select(cross(major,minor),normal,dot(normal,normal)>0.),0.)).xyz;
   if(b.x*c.y<b.y*c.x){axis=-axis;}
   axis=mat3x3f(d[4].xyz,d[5].xyz,d[6].xyz)*axis;
   return Point(p+vec4f(ellipse,0.,0.),local,vec4f(tint.rgb*d[8].rgb,tint.a),world.xyz,axis,(skin.prior*vec4f(position,1.)).xyz);
 }
 @fragment fn fragment(point:Point)->Result{
   let coverage=1.-smoothstep(0.5,1.,dot(point.local,point.local));
   if(coverage*point.pigment.a<0.08){discard;}
   return surface(shade(point.pigment.rgb,0.,.52,normalize(point.axis),point.world,lighting(point.world,point.axis),0.),point.pigment.a*(0.78+0.22*coverage)*d[10].w,point.world,point.prior,normalize(point.axis),.52,d[8].w);
 }`,
}
function splatLod3D(pixels: number, count: number, lod: ModernSettings3D['splatLod']) {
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
export function figures3D(settings: ModernSettings3D) {
  const cache = new WeakMap<object, Map<number, Vertices3D>>()
  return (batch: FigureBatch3D, frame: DrawList3D, width: number, height: number, opacity = 1): Command3D => {
    const { geometry } = batch
    const splat = (geometry.program ?? frame.solid.program).pass === 'splat'
    const root = origin3D(frame.projection, batch)
    const data = figureData3D(batch, frame.projection, root, settings, opacity)

    const matrix = frame.projection
    const depth = matrix[3]! * root.x + matrix[7]! * root.y + matrix[11]! * root.z + matrix[15]!
    const pixels = ((height * length3D({ x: matrix[1]!, y: matrix[5]!, z: matrix[9]! })) / Math.max(0.01, depth)) * 0.8
    const { stride, scale } = splat
      ? splatLod3D(pixels, geometry.vertices.length / 16, settings.splatLod)
      : { stride: 1, scale: 1 }
    data.set([scale, 1.7 / width, 1.7 / height, clamp(pixels / settings.splatLod.nearPixels)], 68)
    const cloth = settings.cloth?.(batch)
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
      cloth: cloth ?? still3D,
      blend: opacity < 1,
    }
  }
}
