import { boneRowsGLSL, boneRowsWGSL } from '@automataframework/3d'
import { cross3D, dot3D, type Vector3D } from '@automataframework/core'
import { resultGLSL } from '../pbr-shaders-low/low.ts'
import { type Shader3D, uniforms3D } from '../pbr-shaders/vertices.ts'
import { type ModernSettings3D, type FigureBatch3D } from '../material-settings/settings.ts'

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
export function figureData3D(
  batch: FigureBatch3D,
  projection: Float32Array,
  root: Vector3D,
  settings: ModernSettings3D,
  opacity: number,
) {
  const data = uniforms3D()
  data.set(batch.uniforms)
  data.set(projection)
  for (const column of [0, 4, 8, 12]) {
    const { x, y, z } = modelColumn(projection, batch.uniforms, column)
    data.set([x, y, z, Number(column === 12)], 80 + column)
  }
  const rim = batch.joints ? (settings.film?.figureRim ?? 0) : 0
  data.set([0.46 * rim, 0.72 * rim, rim, opacity], 40)
  settings.bindProbes?.(root, data)
  return data
}
const jointAttributes = `
layout(location=5) in vec4 indices;
layout(location=6) in vec4 weights;
layout(location=7) in vec4 particles;
layout(location=8) in vec4 influence;`
export const skinGLSL = `${boneRowsGLSL}
mat4 skinMatrix(out vec3 offset,vec4 indices,vec4 weights,vec4 particles,vec4 influence){
 mat4 m=mat4(0.);
 offset=vec3(0.);
 for(int i=0;i<4;i++){
   for(int j=0;j<3;j++) m[j]+=boneRows[int(indices[i])][j]*weights[i];
   offset+=texelFetch(offsets,ivec2(int(particles[i]),0),0).xyz*influence[i];
 }
 m[3].w=1.;
 return transpose(m);
}
out vec3 world; out vec3 axis;`
export const figureGLSL = `
in vec3 world; in vec3 axis;
vec3 lighting(){
 vec3 n=axis/max(length(axis),0.000001);
 vec3 ambient=d[11].rgb*.28209479+.48860251*(d[12].rgb*n.y+d[13].rgb*n.z+d[14].rgb*n.x)
 +1.09254843*(d[15].rgb*n.x*n.y+d[16].rgb*n.y*n.z+d[19].rgb*n.x*n.z)
 +.31539156*d[18].rgb*(3.*n.z*n.z-1.)+.54627422*d[7].rgb*(n.x*n.x-n.y*n.y);
 return .1+.48*max(vec3(0.),ambient);
}`
export const skinWGSL = `
${boneRowsWGSL(0, 10)}
${boneRowsWGSL(0, 11).replace('boneRows', 'priorRows')}
struct Skin { matrix:mat4x4f, delta:vec3f, prior:mat4x4f }
fn skinMatrix(indices:vec4f,weights:vec4f,particles:vec4f,influence:vec4f)->Skin{
 var m:mat4x4f; var last:mat4x4f; var delta:vec3f;
 for(var i=0;i<4;i++){
   let joint=u32(indices[i]);
   for(var j=0;j<3;j++){m[j]+=boneRows[joint][j]*weights[i];last[j]+=priorRows[joint][j]*weights[i];}
   delta+=textureLoad(offsets,vec2i(i32(particles[i]),0),0).xyz*influence[i];
 }
 m[3].w=1.;
 last[3].w=1.;
 return Skin(transpose(m),delta,mat4x4f(d[28],d[29],d[30],d[31])*transpose(last));
}
fn lighting(world:vec3f,axis:vec3f)->vec3f{
 let n=axis/max(length(axis),0.000001);
 let ambient=d[11].rgb*.28209479+.48860251*(d[12].rgb*n.y+d[13].rgb*n.z+d[14].rgb*n.x)
 +1.09254843*(d[15].rgb*n.x*n.y+d[16].rgb*n.y*n.z+d[19].rgb*n.x*n.z)
 +.31539156*d[18].rgb*(3.*n.z*n.z-1.)+.54627422*d[7].rgb*(n.x*n.x-n.y*n.y);
 return .1+.48*max(vec3f(0.),ambient);
}`
const skinInputs3D = `@location(5) indices:vec4f,@location(6) weights:vec4f,@location(7) particles:vec4f,@location(8) influence:vec4f`
export const mesh3D: Shader3D = {
  layout: { widths: [3, 3, 2, 3, 2, 4, 4, 4, 4] },
  vertex: `${jointAttributes}${skinGLSL}
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec2 coordinates;
 layout(location=3) in vec3 tint;
 out vec2 uv; out vec3 pigment;
 void main(){
   vec3 delta;mat4 skin=skinMatrix(delta,indices,weights,particles,influence);
   world=(mat4(d[20],d[21],d[22],d[23])*(skin*vec4(position,1.)+vec4(delta,0.))).xyz;
   gl_Position=mat4(d[0],d[1],d[2],d[3])*vec4(world,1.);
   uv=coordinates;
   axis=mat3(d[4].xyz,d[5].xyz,d[6].xyz)*mat3(skin)*normal; pigment=tint*d[8].rgb;
 }`,
  fragment: `${resultGLSL}${figureGLSL}
 in vec2 uv; in vec3 pigment;
 void main(){colour=vec4(finishColour(illuminate(pigment*texture(picture,uv).rgb,0.,.52,normalize(axis),world,lighting(),-1.,0.,1.,axis),world),d[10].w);owner=uint(d[8].w);}`,
  wgsl: `${skinWGSL}
 struct Point{@builtin(position) position:vec4f,@location(0) uv:vec2f,@location(1) pigment:vec3f,@location(2) world:vec3f,@location(3) axis:vec3f,@location(4) prior:vec3f}
 @vertex fn vertex(@location(0) position:vec3f,@location(1) normal:vec3f,@location(2) uv:vec2f,@location(3) tint:vec3f,${skinInputs3D})->Point{
   let skin=skinMatrix(indices,weights,particles,influence);
   let world=mat4x4f(d[20],d[21],d[22],d[23])*(skin.matrix*vec4f(position,1.)+vec4f(skin.delta,0.));
   let axis=mat3x3f(d[4].xyz,d[5].xyz,d[6].xyz)*(skin.matrix*vec4f(normal,0.)).xyz;
   return Point(projection()*world,uv,tint*d[8].rgb,world.xyz,axis,(skin.prior*vec4f(position,1.)).xyz);
 }
 @fragment fn fragment(point:Point)->Result{
   return surface(illuminate(point.pigment*textureSample(picture,filtering,point.uv).rgb,0.,.52,normalize(point.axis),point.world,lighting(point.world,point.axis),-1.,0.,1.,point.axis),d[10].w,point.world,point.prior,normalize(point.axis),.52,d[8].w);
 }`,
}
