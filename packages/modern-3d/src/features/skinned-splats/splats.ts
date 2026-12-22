import { type Batch3D, isFigureBatch3D, derived3D } from '@automataframework/3d'
import { clamp, length3D } from '@automataframework/core'
import type { DrawList3D, TextureSource3D } from '@automataframework/3d'
import type { ModernSettings3D } from '../material-settings/settings.ts'
import { still3D } from '../frame-targets/resources.ts'
import { resultGLSL } from '../pbr-shaders-low/low.ts'
import { type Vertices3D, type Shader3D, type Command3D } from '../pbr-shaders/vertices.ts'
import { figureGLSL, skinGLSL, skinWGSL, mesh3D, origin3D, figureData3D } from '../skinned-pbr/mesh.ts'

// Project the three covariance axes through the perspective divide. A small
// pixel footprint keeps grazing ellipses from disappearing between samples.
const splat3D: Shader3D = {
  layout: { widths: [3, 3, 3, 3, 4, 4, 4, 4, 4], splats: true },
  vertex: `${skinGLSL}
 uniform highp sampler2D splatData;
 vec4 attributeAt(int offset){
   int slot=(gl_VertexID/6)*8+offset;
   return texelFetch(splatData,ivec2(slot%1024,slot/1024),0);
 }
 out vec2 local; out vec4 pigment;
 vec2 slope(vec4 d,vec2 ndc){return d.xy-ndc*d.w;}
 void main(){
   vec4 first=attributeAt(0),second=attributeAt(1),third=attributeAt(2),tint=attributeAt(3);
   vec3 position=first.xyz,normal=vec3(first.w,second.xy),major=vec3(second.zw,third.x),minor=third.yzw;
   vec3 delta;mat4 skin=skinMatrix(delta,attributeAt(4),attributeAt(5),attributeAt(6),attributeAt(7));
   mat4 transform=mat4(d[0],d[1],d[2],d[3]);
   mat4 model=mat4(d[20],d[21],d[22],d[23]);
   world=(model*(skin*vec4(position,1.)+vec4(delta,0.))).xyz;
   vec4 p=transform*vec4(world,1.);
   uint hash=(uint(gl_VertexID/6))*2654435761u;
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
   int corner=min(gl_VertexID%6,6-gl_VertexID%6);
   local=vec2(corner&1,corner>>1)*2.-1.;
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
   if(dot(local,local)>1.||coverage*pigment.a<0.08) discard;
   vec3 n=normalize(axis);
   vec3 rgb=illuminate(pigment.rgb,0.,.52,n,world,lighting(),-1.,d[11].w,1.,axis,1.);
   vec3 through=pigment.rgb*d[12].w*max(0.,-n.y)*lights[20].w;
   colour=vec4(finishColour(rgb+through,world),d[10].w);owner=uint(d[8].w);
 }`,
  wgsl: `${skinWGSL}
 struct Point{@builtin(position) position:vec4f,@location(0) local:vec2f,@location(1) pigment:vec4f,@location(2) world:vec3f,@location(3) axis:vec3f,@location(4) prior:vec3f}
 fn slope(d:vec4f,ndc:vec2f)->vec2f{return d.xy-ndc*d.w;}
 @group(0) @binding(8) var<storage,read> splatData:array<vec4f>;
 @vertex fn vertex(@builtin(vertex_index) index:u32)->Point{
   let slot=(index/6u)*8u;
   let first=splatData[slot];let second=splatData[slot+1u];let third=splatData[slot+2u];let tint=splatData[slot+3u];
   let position=first.xyz;let normal=vec3f(first.w,second.xy);let major=vec3f(second.zw,third.x);let minor=third.yzw;
   let skin=skinMatrix(splatData[slot+4u],splatData[slot+5u],splatData[slot+6u],splatData[slot+7u]);
   let transform=projection();
   let model=mat4x4f(d[20],d[21],d[22],d[23]);
   let world=model*(skin.matrix*vec4f(position,1.)+vec4f(skin.delta,0.));
   let p=transform*world;
   let hash=(index/6u)*2654435761u;
   if(p.w<=0.12||p.z<0.||any(abs(p.xy)>vec2f(1.35*p.w))||f32(hash>>8u)>=d[17].w*16777216.){return Point(vec4f(2.,2.,2.,1.),vec2f(0.),vec4f(0.),vec3f(0.),vec3f(0.),vec3f(0.));}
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
   let corner=min(index%6u,6u-index%6u);
   let local=vec2f(f32(corner&1u),f32(corner>>1u))*2.-1.;
   let ellipse=vec2f(l*local.x,k*local.x+sqrt(max(0.,yy*gain+pixel.y*pixel.y-k*k))*local.y);
   var axis=(skin.matrix*vec4f(select(cross(major,minor),normal,dot(normal,normal)>0.),0.)).xyz;
   if(b.x*c.y<b.y*c.x){axis=-axis;}
   axis=mat3x3f(d[4].xyz,d[5].xyz,d[6].xyz)*axis;
   return Point(p+vec4f(ellipse,0.,0.),local,vec4f(tint.rgb*d[8].rgb,tint.a),world.xyz,axis,(skin.prior*vec4f(position,1.)).xyz);
 }
 @fragment fn fragment(point:Point)->Result{
   let coverage=1.-smoothstep(0.5,1.,dot(point.local,point.local));
   if(dot(point.local,point.local)>1.||coverage*point.pigment.a<0.08){discard;}
   let n=normalize(point.axis);
   let rgb=illuminate(point.pigment.rgb,0.,.52,n,point.world,lighting(point.world,point.axis),-1.,d[11].w,1.,point.axis,1.);
   // Thin leaves transmit a fraction of the sky on their downward-facing side.
   let through=point.pigment.rgb*d[12].w*max(0.,-n.y)*lights[20].w;
   return surface(rgb+through,d[10].w,point.world,point.prior,n,select(.52,0.,d[12].w>0.),d[8].w);
 }`,
}
function splatLod3D(pixels: number, count: number, lod: ModernSettings3D['splatLod'], regional = false) {
  const distance = clamp((lod.nearPixels - pixels) / Math.max(1, lod.nearPixels - lod.farPixels))
  const keepRatio = 1 / Math.max(1, 1 + distance * (lod.farStride - 1))
  const density = regional ? 1 : clamp(Math.sqrt(20000 / count), 0.8, 1)
  const scale = (regional ? 1 : lod.nearScale) * Math.sqrt(1 / keepRatio) * (1 + 0.14 * distance) * density
  return { keepRatio, scale }
}
// Both glTF base-colour pictures and decoded splats arrive in sRGB. Keep tint and coverage linear.
function linear(channel: number) {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
}
const channels = Uint8Array.from({ length: 256 }, (_, i) => Math.round(255 * linear(i / 255)))
function interleave({ vertices, skin }: Batch3D['geometry'], splat: boolean, cloth?: Float32Array) {
  const width = splat ? 16 : 11,
    step = splat ? 32 : 29
  const result = new Float32Array((vertices.length / width) * step)
  const indices = skin && new Uint32Array(skin.buffer, skin.byteOffset, skin.length)
  for (let index = 0, target = 0; index < vertices.length / width; index++, target += step) {
    result.set(vertices.subarray(index * width, (index + 1) * width), target)
    if (splat) for (let i = target + 12; i < target + 15; i++) result[i] = linear(result[i]!)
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
export function figures3D(settings: ModernSettings3D) {
  const textures = new WeakMap<TextureSource3D, TextureSource3D>()
  function albedo(source?: TextureSource3D) {
    if (!source) return
    if (!textures.has(source)) {
      const bytes = source.bytes.map((value, i) => (i % 4 === 3 ? value : channels[value]!))
      textures.set(source, derived3D(source, { ...source, bytes }))
    }
    return textures.get(source)
  }
  type Bindings = WeakMap<object, Vertices3D>
  const cache = new WeakMap<Vertices3D, Bindings>()
  return (batch: Batch3D, frame: DrawList3D, width: number, height: number, opacity = 1): Command3D => {
    const { geometry } = batch
    const splat = (geometry.program ?? frame.solid.program).pass === 'splat'
    const root = origin3D(frame.projection, batch)
    const data = figureData3D(batch, frame.projection, root, settings, opacity)

    if (splat && !batch.joints) {
      data[47] = settings.splatSky ?? 0
      data[51] = 0.8 * data[47]!
    }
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
      image: albedo(settings.modelTextures?.[data[35]!] ?? geometry.texture),
      cloth: cloth ?? still3D,
      blend: opacity < 1,
    }
  }
}
