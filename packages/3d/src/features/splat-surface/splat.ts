import { modernGLSL, modernWGSL } from '../light-shaders/modern.ts'
import { retroGLSL, retroWGSL } from '../light-shaders/retro.ts'
import { skinGLSL, skinWGSL, skinInputs, attributes3D } from '../skin-shaders/skin.ts'
import type { Skin3D } from '../gltf-skins/read.ts'
import type { GraphicsBackend3D, ProgramSource3D } from '../backend/backend.ts'
import type { Splats3D } from '../gltf-splats/read.ts'
import { compose3D, multiply3D } from '../maths/matrix.ts'
import { type Surface3D, place3D } from '../surfaces/surfaces.ts'

// Store the shortest axis first. The other two define its facing in the projected image.
function instances({ count, positions, scales, rotations, colours, opacity, matrix }: Splats3D) {
  const vertices = new Float32Array(count * 16)
  for (let index = 0; index < count; index++) {
    const start = index * 16
    const vector = (values: number[], offset = index * 3) => ({
      x: values[offset]!,
      y: values[offset + 1]!,
      z: values[offset + 2]!,
    })
    const { x, y, z } = vector(rotations, index * 4)
    const w = rotations[index * 4 + 3]!
    const magnitude = Math.sqrt(x * x + y * y + z * z + w * w)
    const rotation = magnitude ? { x: x / magnitude, y: y / magnitude, z: z / magnitude, w: w / magnitude } : undefined
    const axes = multiply3D(matrix, compose3D(vector(positions), rotation, vector(scales)))
    const squaredLength = (offset: number) => axes[offset]! ** 2 + axes[offset + 1]! ** 2 + axes[offset + 2]! ** 2
    let shortest = 0
    for (const offset of [4, 8]) if (squaredLength(offset) < squaredLength(shortest)) shortest = offset
    vertices.set(axes.subarray(12, 15), start)
    for (let axis = 0; axis < 3; axis++) {
      const offset = (shortest + 4 * axis) % 12
      vertices.set(axes.subarray(offset, offset + 3), start + 3 + axis * 3)
    }
    vertices.set(colours.slice(index * 3, index * 3 + 3), start + 12)
    vertices[start + 15] = opacity[index]!
  }
  return vertices
}

// Differentiate the perspective divide along each axis. A Cholesky factor of
// the projected covariance maps the unit circle to the screen ellipse.
function source(skinned: boolean): ProgramSource3D {
  return {
    skinned,
    pass: 'splat',
    vertex: `${skinned ? skinGLSL : ''}
 layout(location=0) in vec3 centre;
 layout(location=1) in vec3 rawa;
 layout(location=2) in vec3 rawb;
 layout(location=3) in vec3 rawc;
 layout(location=4) in vec4 tint;
 layout(location=5) in vec2 corner;
 uniform vec4 data[16];
 out vec2 local;out vec4 pigment;out vec3 direction,world;
 vec2 slope(vec4 d,vec4 p){return d.xy-p.xy*(d.w/p.w);}
 void main(){
 ${
   skinned
     ? `mat4 skin=skinMatrix(joints,weights); vec3 a=mat3(skin)*rawa,b=mat3(skin)*rawb,c=mat3(skin)*rawc; vec3 temp;
 if(dot(b,b)<dot(a,a)&&dot(b,b)<=dot(c,c)){temp=a;a=b;b=c;c=temp;}
 else if(dot(c,c)<dot(a,a)){temp=c;c=b;b=a;a=temp;}`
     : 'vec3 a=rawa,b=rawb,c=rawc;'
 }
 mat4 m=mat4(data[0],data[1],data[2],data[3]);
 vec4 p=m*${skinned ? 'skin*' : ''}vec4(centre,1.);
 vec2 u=slope(m*vec4(a,0.),p),v=slope(m*vec4(b,0.),p),w=slope(m*vec4(c,0.),p);
 vec3 x=vec3(u.x,v.x,w.x),y=vec3(u.y,v.y,w.y);
 float l=length(x),k=dot(x,y)/max(l,1e-20);
 local=corner*1.18;
 vec2 delta=vec2(l*local.x,k*local.x+sqrt(max(0.,dot(y,y)-k*k))*local.y);
 gl_Position=p+vec4(delta,0.,0.);
 vec3 axis=dot(a,a)>0.?a:cross(b,c);
 vec3 n=mat3(data[4].xyz,data[5].xyz,data[6].xyz)*axis;
 if(dot(n,n)>0.)n=normalize(n);
 if(v.x*w.y<v.y*w.x)n=-n;
 direction=n;
 world=(mat4(data[10],data[11],data[12],data[13])*${skinned ? 'skin*' : ''}vec4(centre,1.)).xyz;
 pigment=tint;
 }`,
    fragment: `
 uniform vec4 data[16];
 ${retroGLSL}
 ${modernGLSL}
 in vec2 local;in vec4 pigment;in vec3 direction,world;
 layout(location=0) out vec4 colour;layout(location=1) out uint owner;
 void main(){
 if(pigment.a*exp(-0.5*dot(local,local))<0.5)discard;
 vec3 base=pigment.rgb*data[8].rgb;
 if(mode==1)colour=modernLit(direction,world,base);
 else colour=vec4(base,retroLit(direction,data[9],data[7].xy));
 owner=uint(data[8].w);
 }`,
    wgsl: `${skinned ? skinWGSL : ''}
 ${retroWGSL}
 ${modernWGSL}
 struct Vertex{@builtin(position) position:vec4f,@location(0) local:vec2f,@location(1) pigment:vec4f,@location(2) direction:vec3f,@location(3) world:vec3f}
 fn slope(d:vec4f,p:vec4f)->vec2f{return d.xy-p.xy*(d.w/p.w);}
 @vertex fn vertex(${skinned ? skinInputs : ''}@builtin(vertex_index) index:u32,@location(0) centre:vec3f,@location(1) rawa:vec3f,
 @location(2) rawb:vec3f,@location(3) rawc:vec3f,@location(4) tint:vec4f)->Vertex{
 ${
   skinned
     ? `let skin=skinMatrix(joints,weights); var a=(skin*vec4f(rawa,0.)).xyz; var b=(skin*vec4f(rawb,0.)).xyz; var c=(skin*vec4f(rawc,0.)).xyz; var temp:vec3f;
 if(dot(b,b)<dot(a,a)&&dot(b,b)<=dot(c,c)){temp=a;a=b;b=c;c=temp;}
 else if(dot(c,c)<dot(a,a)){temp=c;c=b;b=a;a=temp;}`
     : 'let a=rawa;let b=rawb;let c=rawc;'
 }
 let m=data.transform;
 let p=m*${skinned ? 'skin*' : ''}vec4f(centre,1.);
 let u=slope(m*vec4f(a,0.),p);
 let v=slope(m*vec4f(b,0.),p);
 let w=slope(m*vec4f(c,0.),p);
 let x=vec3f(u.x,v.x,w.x);
 let y=vec3f(u.y,v.y,w.y);
 let l=length(x);
 let k=dot(x,y)/max(l,1e-20);
 let local=vec2f(f32(index&1u),f32(index>>1u))*2.36-vec2f(1.18);
 let delta=vec2f(l*local.x,k*local.x+sqrt(max(0.,dot(y,y)-k*k))*local.y);
 let axis=select(cross(b,c),a,dot(a,a)>0.);
 var n=(data.normals*vec4f(axis,0.)).xyz;
 if(dot(n,n)>0.){n=normalize(n);}
 if(v.x*w.y<v.y*w.x){n=-n;}
 let world=(data.world*${skinned ? 'skin*' : ''}vec4f(centre,1.)).xyz;
 return Vertex(p+vec4f(delta,0.,0.),local,tint,n,world);
 }
 struct Result{@location(0) colour:vec4f,@location(1) owner:u32}
 @fragment fn fragment(point:Vertex)->Result{
 if(point.pigment.a*exp(-0.5*dot(point.local,point.local))<0.5){discard;}
 let base=point.pigment.rgb*data.colour.rgb;
 if(data.mode==1u){return Result(modernLit(point.direction,point.world,base),u32(data.colour.w));}
 return Result(vec4f(base,retroLit(point.direction,data.light,data.normals[3].xy)),u32(data.colour.w));
 }`,
  }
}
const shaders = source(false),
  animated = source(true)
export function splatSurface3D(backend: GraphicsBackend3D) {
  const program = backend.createProgram(shaders)
  const surface: Surface3D = {
    name: 'splat',
    program,
    prepare: (vertices) => backend.createGeometry({ vertices, program }),
    draw: place3D,
  }
  function prepareSkin(points: Splats3D, skin: Skin3D['primitives'][number]) {
    return backend.createGeometry({
      vertices: instances(points),
      program: backend.createProgram(animated),
      skin: attributes3D(skin),
    })
  }
  return { ...surface, prepareSkin, prepareModel: (points: Splats3D) => surface.prepare(instances(points)) }
}
