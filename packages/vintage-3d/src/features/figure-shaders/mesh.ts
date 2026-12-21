import { clothGLSL3D, clothWGSL3D } from '@automataframework/3d'
import { gradeGLSL, gradeWGSL } from '../atmosphere/atmosphere.ts'
import { irradianceAt3D, type LightField3D } from '@automataframework/3d'
import { cross3D, dot3D, type Vector3D } from '@automataframework/core'
import { resultGLSL, type Shader3D, uniforms3D } from '../scene-shaders/scene.ts'
import { daylight3D, type VintageSettings3D, type FigureBatch3D } from '../settings/settings.ts'

// Recover each model column from clip coordinates, including off-centre lenses.
function modelColumn(projection: Float32Array, uniforms: Float32Array, column: number) {
  const row = (i: number) => ({ x: projection[i]!, y: projection[i + 4]!, z: projection[i + 8]! })
  const depth = projection[3] || projection[7] || projection[11] ? 3 : 2
  const a = row(0),
    b = row(1),
    c = row(depth)
  const x = cross3D(b, c),
    y = cross3D(c, a),
    z = cross3D(a, b)
  const delta = (i: number) => uniforms[column + i]! - (column === 12 ? projection[12 + i]! : 0)
  const component = (key: keyof Vector3D) =>
    (x[key] * delta(0) + y[key] * delta(1) + z[key] * delta(depth)) / (dot3D(a, x) || 1)
  return { x: component('x'), y: component('y'), z: component('z') }
}
export function origin3D(projection: Float32Array, { uniforms, joints }: FigureBatch3D) {
  return joints ? { x: joints[3]!, y: joints[7]!, z: joints[11]! } : modelColumn(projection, uniforms, 12)
}
export function probe3D(field: LightField3D | undefined, position: Vector3D, normal: Vector3D, key: string) {
  if (!field) return Array<number>(3).fill(0.62 + normal.y * 0.12)
  return irradianceAt3D(field, position, normal, field.sunKeys.includes(key) ? key : field.sunKeys[0]!).map(
    (value) => 0.31 + 0.32 * Math.sqrt(value),
  )
}
export function figureData3D(
  batch: FigureBatch3D,
  projection: Float32Array,
  root: Vector3D,
  settings: VintageSettings3D,
  opacity: number,
) {
  const data = uniforms3D()
  data.set(batch.uniforms)
  data[37] = Number(settings.bark?.(data[35]!) ?? false)
  data[30] = Number(!!batch.geometry.cutout)
  data.set(projection)
  for (const column of [0, 4, 8, 12]) {
    const { x, y, z } = modelColumn(projection, batch.uniforms, column)
    data.set([x, y, z, Number(column === 12)], 848 + column)
  }
  data.set([...daylight3D[settings.atmosphere], opacity], 40)
  // Sample the SH lobe on each side of the three axes once per draw.
  for (let index = 0; index < 6; index++) {
    const sign = index % 2 ? -1 : 1
    const normal = { x: index < 2 ? sign : 0, y: index >= 2 && index < 4 ? sign : 0, z: index >= 4 ? sign : 0 }
    data.set(probe3D(settings.lightField, root, normal, settings.sun?.sunKey ?? settings.atmosphere), 44 + index * 4)
  }
  data.set(batch.joints ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], 80)
  return data
}
export const skinGLSL = `
layout(location=5) in vec4 indices;
layout(location=6) in vec4 weights;
layout(location=7) in vec4 particles;
layout(location=8) in vec4 influence;
mat4 skinMatrix(out vec3 offset){
 mat4 m=mat4(0.);
 offset=vec3(0.);
 for(int i=0;i<4;i++){
   int first=20+int(indices[i])*3;
   for(int j=0;j<3;j++) m[j]+=d[first+j]*weights[i];
   offset+=${clothGLSL3D};
 }
 m[3].w=1.;
 return transpose(m);
}
out vec3 world; out vec3 axis;`
export const figureGLSL = `${gradeGLSL}
in vec3 world; in vec3 axis;
vec3 lighting(){
 vec3 n=axis/max(length(axis),0.000001);
 vec3 ambient=d[n.x<0.?12:11].rgb*n.x*n.x+d[n.y<0.?14:13].rgb*n.y*n.y+d[n.z<0.?16:15].rgb*n.z*n.z;
 return illuminate(world,n,ambient*d[10].rgb,d[7].x)+d[7].y;
}`
export const skinWGSL = `${gradeWGSL}
struct Skin { matrix:mat4x4f, delta:vec3f }
fn skinMatrix(indices:vec4f,weights:vec4f,particles:vec4f,influence:vec4f)->Skin{
 var m:mat4x4f; var delta:vec3f;
 for(var i=0;i<4;i++){
   let first=20+i32(indices[i])*3;
   for(var j=0;j<3;j++){m[j]+=d[first+j]*weights[i];}
   delta+=${clothWGSL3D};
 }
 m[3].w=1.;
 return Skin(transpose(m),delta);
}
fn lighting(world:vec3f,axis:vec3f)->vec3f{
 let n=axis/max(length(axis),0.000001);
 let ambient=d[select(11,12,n.x<0.)].rgb*n.x*n.x+d[select(13,14,n.y<0.)].rgb*n.y*n.y+d[select(15,16,n.z<0.)].rgb*n.z*n.z;
 return illuminate(world,n,ambient*d[10].rgb,d[7].x)+d[7].y;
}`
export const skinInputs3D = `@location(5) indices:vec4f,@location(6) weights:vec4f,@location(7) particles:vec4f,@location(8) influence:vec4f`
export const mesh3D: Shader3D = {
  layout: { widths: [3, 3, 2, 3, 2, 4, 4, 4, 4] },
  vertex: `${skinGLSL}
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec2 coordinates;
 layout(location=3) in vec3 tint;
 out vec2 uv; out vec3 pigment;
 void main(){
   vec3 delta;mat4 skin=skinMatrix(delta);
   world=(mat4(d[212],d[213],d[214],d[215])*(skin*vec4(position,1.)+vec4(delta,0.))).xyz;
   gl_Position=mat4(d[0],d[1],d[2],d[3])*vec4(world,1.);
   uv=coordinates;
   axis=mat3(d[4].xyz,d[5].xyz,d[6].xyz)*mat3(skin)*normal; pigment=tint*d[8].rgb;
 }`,
  fragment: `${resultGLSL}${figureGLSL}
 in vec2 uv; in vec3 pigment;
 void main(){
   vec4 c=texture(picture,uv);if(faded()||(d[7].z>0.&&c.a<.5))discard;
   vec3 lit=lighting()*pigment*c.rgb;
   if(d[9].y>0.){
     float ridge=world.x*86.+world.z*61.+1.2*sin(world.y*4.+world.x*18.);
     float grain=1.+0.095*sin(ridge)+0.045*sin(ridge*2.3+world.y*9.);
     lit=mix(vec3(dot(lit,vec3(0.25,0.65,0.1))),lit,0.3)*grain;
   }
   colour=vec4(grade(lit,world),d[10].w);owner=uint(d[8].w);
 }`,
  wgsl: `${skinWGSL}
 struct Point{@builtin(position) position:vec4f,@location(0) uv:vec2f,@location(1) pigment:vec3f,@location(2) world:vec3f,@location(3) axis:vec3f}
 @vertex fn vertex(@location(0) position:vec3f,@location(1) normal:vec3f,@location(2) uv:vec2f,@location(3) tint:vec3f,${skinInputs3D})->Point{
   let skin=skinMatrix(indices,weights,particles,influence);
   let world=mat4x4f(d[212],d[213],d[214],d[215])*(skin.matrix*vec4f(position,1.)+vec4f(skin.delta,0.));
   let axis=mat3x3f(d[4].xyz,d[5].xyz,d[6].xyz)*(skin.matrix*vec4f(normal,0.)).xyz;
   return Point(mat4x4f(d[0],d[1],d[2],d[3])*world,uv,tint*d[8].rgb,world.xyz,axis);
 }
 @fragment fn fragment(point:Point)->Result{
   let c=textureSample(picture,filtering,point.uv);if(faded(point.position)||(d[7].z>0.&&c.a<.5)){discard;}
   let world=point.world;
   var lit=lighting(world,point.axis)*point.pigment*c.rgb;
   if(d[9].y>0.){
     let ridge=world.x*86.+world.z*61.+1.2*sin(world.y*4.+world.x*18.);
     let grain=1.+0.095*sin(ridge)+0.045*sin(ridge*2.3+world.y*9.);
     lit=mix(vec3f(dot(lit,vec3f(0.25,0.65,0.1))),lit,0.3)*grain;
   }
   return Result(vec4f(grade(lit,world),d[10].w),u32(d[8].w));
 }`,
}
